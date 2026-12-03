import React, {useEffect, useRef, useState} from 'react';
import {api, edit, frameH, frameW, get, lead, leadOf, mediaDuration, now, redo, refreshMedia, seek, set, undo, useFrame, useStore, type MediaInfo} from './store';
import {addDrop, canLayer, closeGapAt, duplicate, end, find, gapAt, label, leavesGap, moveLayer, remove, rippleRemove, round, split, uid, videoAt} from './ops';
import type {Drop, Item, Sel, TL, Track} from './types';
import {fmt} from './ui';
import {AskClaudeForm, RequestsList, routeB, useOpenCount, useReloadOnProject, useRequests} from './AskClaude';
import {EngineerDesk, ShareLearning, useDeskOn} from './AskDesk';
import {ANIM_DRAG, dropAnim, type AnimDrag} from './LooksTabs';
import {t as inLang} from './i18n';

// Beats of the music. projects/<name>/beats.json holds, for each music file,
// its beats, bar starts and drops in music-file seconds (scripts/beats.mjs). They are placed live on the music item
// (its start, trim and loop), so the marks follow when they moves or trims it, and items snap to them.
type BeatInfo = {src: string; itemId?: string; duration?: number; beats?: number[]; downbeats?: number[]; drops?: {time: number}[]; error?: string};
type BeatMark = {t: number; kind: 'beat' | 'bar' | 'drop'};
const isMusicTrack = (tr: Track) => tr.kind === 'audio' && (/music/i.test(tr.id) || tr.items.some((it) => /^music\//i.test(String(it.props?.src ?? '')) || !!it.props?.music));
const beatsFor = (list: BeatInfo[], it: Item) => list.find((b) => !b.error && b.itemId === it.id) ?? list.find((b) => !b.error && b.src === it.props?.src);
const beatMarks = (b: BeatInfo, it: Item): BeatMark[] => {
  const trim = Number(it.props?.trimStart ?? 0);
  const len = Math.max(0.5, (b.duration ?? it.duration + trim) - trim);
  const bars = new Set((b.downbeats ?? []).map((x) => x.toFixed(2)));
  const drops = new Set((b.drops ?? []).map((d) => d.time.toFixed(2)));
  const out: BeatMark[] = [];
  for (let rep = 0; rep < 200; rep++) {
    const base = it.start + rep * len;
    if (base >= it.start + it.duration) break;
    for (const s of b.beats ?? []) {
      if (s < trim) continue;
      const t = base + (s - trim);
      if (t > it.start + it.duration) break;
      const k = s.toFixed(2);
      out.push({t, kind: drops.has(k) ? 'drop' : bars.has(k) ? 'bar' : 'beat'});
    }
    if (!it.props?.loop) break;
  }
  return out;
};

// The marks inside a music item. Single beats hide when they would be closer than 4 px (zoomed far out).
const BeatTicks: React.FC<{b: BeatInfo | undefined; it: Item; pps: number}> = ({b, it, pps}) => {
  if (!b) return null;
  const marks = beatMarks(b, it);
  const gap = marks.length > 1 ? ((marks[marks.length - 1].t - marks[0].t) / (marks.length - 1)) * pps : 99;
  return (
    <span className="beat-ticks" aria-hidden>
      {marks.map((m, i) => (m.kind === 'beat' && gap < 4 ? null : <i key={i} className={`bt-${m.kind}`} style={{left: (m.t - it.start) * pps}} />))}
    </span>
  );
};

const HEAD = 132;
const ROW: Record<string, number> = {video: 64, captions: 34, graphics: 34, audio: 38};
const kindIcon: Record<string, string> = {video: '🎬', captions: '💬', graphics: '✨', audio: '🔊'};
const laneName = (tr: Track) => {
  if (tr.id.startsWith('video-over')) return `Over my video${/-\d+$/.test(tr.id) ? ` ${tr.id.split('-').pop()}` : ''}`;
  const base = tr.id.split('-')[0];
  const names: Record<string, string> = {audio: 'Audio', video: 'Video', captions: 'Captions', text: 'Text', lights: 'Lights', filters: 'Filters', zooms: 'Zooms', voice: 'Voice effects', vfx: 'Effects', sfx: 'Sound FX', music: 'Music', clipsound: 'Clip sound', effects: 'AI animations', screen: 'Screen transitions', graphics: 'Graphics'};
  return names[base] ? `${names[base]}${/-\d+$/.test(tr.id) ? ` ${tr.id.split('-').pop()}` : ''}` : tr.id;
};

export const ticksFor = (pps: number) => [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60].find((s) => s * pps >= 70) ?? 60;

// Copied items. Kept with the layer they
// came from; a paste puts them at the white line, keeping their spacing.
let clipboard: {trackId: string; item: Item}[] = [];
const picked = () => {
  const s = get();
  if (!s.timeline) return [];
  const ids = new Set([...s.multi, ...(s.selected ? [s.selected.itemId] : [])]);
  return s.timeline.tracks.flatMap((tr) => tr.items.filter((i) => ids.has(i.id)).map((item) => ({trackId: tr.id, item})));
};
export const canPaste = () => clipboard.length > 0;
const groupMembers = (t: TL | null, g: string) => (t ? t.tracks.flatMap((tr) => tr.items.filter((i) => i.group === g).map((i) => i.id)) : []);

// Opens the "Delete only / Delete and move everything up" choice (set by the timeline panel).
let askGap: ((sel: Sel) => void) | null = null;

// Actions shared by the buttons and the keyboard shortcuts.
export const actions = {
  // Cmd+G: the picked items become one group (click one and the whole group is picked and moves together).
  // Cmd+G again on a group takes it apart.
  group: () => {
    const p = picked();
    if (!p.length) return;
    const same = p[0].item.group && p.every((c) => c.item.group === p[0].item.group);
    const ids = new Set(p.map((c) => c.item.id));
    if (same) {
      edit((t) => void t.tracks.forEach((tr) => tr.items.forEach((i) => ids.has(i.id) && delete i.group)));
      set({notice: {text: `Ungrouped ${p.length} items.`}});
      return;
    }
    if (p.length < 2) {
      set({notice: {text: 'Pick two or more items first (Cmd-click them on the timeline), then press Cmd+G to group them.'}});
      return;
    }
    const gid = `g${Date.now().toString(36)}`;
    edit((t) => void t.tracks.forEach((tr) => tr.items.forEach((i) => ids.has(i.id) && (i.group = gid))));
    set({multi: [...ids], notice: {text: `Grouped ${p.length} items. Click one and they all move together. Cmd+G again to ungroup.`}});
  },
  copy: () => {
    const p = picked();
    if (!p.length) return;
    clipboard = structuredClone(p);
    // Leave a mark on the Mac clipboard: a later Cmd+V then knows the editor items are the newest copy
    // (a picture copied after this replaces the mark, and Cmd+V adds the picture instead).
    void navigator.clipboard?.writeText(EDITOR_COPY_MARK).catch(() => undefined);
    set({notice: {text: `Copied ${p.length} item${p.length > 1 ? 's' : ''}. Move the white line and press Paste (Cmd+V).`}});
  },
  paste: () => {
    if (!clipboard.length) return;
    const at = now();
    const first = Math.min(...clipboard.map((c) => c.item.start));
    const made: string[] = [];
    let last: Sel = null;
    edit((t) => {
      for (const c of clipboard) {
        const tr = t.tracks.find((x) => x.id === c.trackId) ?? t.tracks.find((x) => x.kind === t.tracks.find((y) => y.id === c.trackId)?.kind);
        if (!tr) continue;
        const it: Item = structuredClone(c.item);
        it.id = uid(c.item.id);
        delete it.group;
        it.start = round(at + (c.item.start - first));
        tr.items.push(it);
        tr.items.sort((a, b) => a.start - b.start);
        made.push(it.id);
        last = {trackId: tr.id, itemId: it.id};
      }
    });
    set({selected: last, multi: made.length > 1 ? made : []});
  },
  split: () => {
    const s = get();
    if (!s.timeline) return;
    const sel = s.selected && find(s.timeline, s.selected) ? s.selected : videoAt(s.timeline, now());
    if (!sel) return;
    let next: Sel = null;
    edit((t) => {
      next = split(t, sel, now());
    });
    if (next) set({selected: next});
  },
  remove: () => {
    const {selected, timeline} = get();
    if (!selected) return;
    // the user deleting a piece of video in the middle left a hole. Now they chooses.
    if (timeline && askGap && leavesGap(timeline, selected)) {
      askGap(selected);
      return;
    }
    edit((t) => remove(t, selected));
    set({selected: null});
  },
  removeOnly: (sel: Sel) => {
    if (!sel) return;
    edit((t) => remove(t, sel));
    set({selected: null});
  },
  closeGap: () => {
    edit((t) => {
      closeGapAt(t, now());
    });
  },
  ripple: () => {
    const {selected} = get();
    if (!selected) return;
    edit((t) => rippleRemove(t, selected));
    set({selected: null});
  },
  layer: (where: 'front' | 'back') => {
    const {selected, timeline} = get();
    if (!selected || !canLayer(timeline, selected)) return;
    let next: Sel = null;
    edit((t) => {
      next = moveLayer(t, selected, where);
    });
    if (next) set({selected: next});
  },
  duplicate: () => {
    const {selected} = get();
    if (!selected) return;
    let next: Sel = null;
    edit((t) => {
      next = duplicate(t, selected);
    });
    if (next) set({selected: next});
  },
};

// Builds the item for a drop, copying a file in from their folders first when needed.
export const resolveDrop = async (d: Drop): Promise<Drop> => {
  if (!d.importFrom) return d;
  const m = await api<{src: string; duration: number}>('/api/import', {method: 'POST', body: JSON.stringify({path: d.importFrom.path, kind: d.importFrom.kind})});
  const duration = d.importFrom.kind === 'music' ? d.item.duration : Math.max(0.2, Math.round(m.duration * 100) / 100 || d.item.duration);
  return {...d, importFrom: undefined, item: {...d.item, duration, props: {...d.item.props, src: m.src}}};
};

// "Over my video": a horizontal clip shown whole in a see-through box over their main video,
// full width in a vertical video (two thirds of the width in a YouTube video), silent at first so their voice stays clear.
export const overFrame = () => {
  const W = frameW();
  const H = frameH();
  return {mode: 'overlay', x: W / 2, y: H / 2, width: H > W ? W : Math.round((W * 2) / 3), radius: 0, background: '#452785', blur: false};
};
export const overDrop = (m: MediaInfo): Drop => {
  const W = frameW();
  const H = frameH();
  if (m.kind === 'image')
    return {kind: 'graphics', lane: 'graphics', label: m.name, item: {type: 'picture', duration: 3, anim: {in: {type: 'fade', duration: 0.3}, out: {type: 'fade', duration: 0.3}}, props: {src: m.src, width: overFrame().width, y: H / 2, radius: 0, border: 0, shadow: false, animIn: 'none'}}};
  return {kind: 'video', lane: 'video-over', label: m.name, item: {duration: Math.round(m.duration * 100) / 100 || 5, props: {src: m.src, trimStart: 0, volume: 0, speed: 1, zooms: [], frame: overFrame()}}};
};

export const dropAt = async (raw: Drop, time: number, trackId?: string) => {
  let d = await resolveDrop(raw);
  // A picture dropped on a video row becomes a video part of its own, 3 s,
  // like a clip (src/tracks/VideoTrack.tsx draws it). Dropped on any other row it stays a picture over the video.
  const target = get().timeline?.tracks.find((tr) => tr.id === trackId);
  if (target?.kind === 'video' && d.kind === 'graphics' && d.item.type === 'picture' && d.item.props.src) {
    const over = target.id.startsWith('video-over');
    d = {kind: 'video', lane: over ? 'video-over' : 'video', label: d.label, item: {duration: 3, props: {src: d.item.props.src, trimStart: 0, volume: 0, speed: 1, zooms: [], ...(over ? {frame: overFrame()} : {})}}} as Drop;
  }
  // A horizontal clip added in a vertical video where their main video already plays goes over it, not into it
  //.
  if (d.kind === 'video' && d.lane === 'video' && !d.item.props.frame && frameH() > frameW()) {
    const m = get().media.find((x) => x.src === d.item.props.src);
    const tl = get().timeline;
    const main = tl?.tracks.filter((tr) => tr.kind === 'video' && !tr.id.startsWith('video-over')) ?? [];
    const playing = main.some((tr) => tr.items.some((i) => time < i.start + i.duration - 0.01 && i.start < time + d.item.duration - 0.01));
    if (m && m.width > m.height && playing) {
      d = {...overDrop(m), item: {...overDrop(m).item, duration: d.item.duration, props: {...d.item.props, volume: 0, frame: overFrame()}}};
      trackId = tl?.tracks.find((tr) => tr.id === trackId)?.id.startsWith('video-over') ? trackId : undefined;
    }
  }
  // Dropped on an "Over my video" layer: shown whole in its box.
  if (d.kind === 'video' && trackId?.startsWith('video-over') && !d.item.props.frame) d = {...d, item: {...d.item, props: {...d.item.props, volume: 0, frame: overFrame()}}};
  let sel: Sel = null;
  edit((t) => {
    // Music runs to the end of the video unless it is shorter.
    if (d.lane === 'music') d.item.duration = Math.max(1, Math.min(d.item.duration || 9999, end(t) - time));
    // Lights and filters run to the end of the video unless they are made shorter.
    if (d.lane === 'lights' || d.lane === 'filters') d.item.duration = Math.max(1, Math.min(d.item.duration, end(t) - time));
    d.item.duration = round(d.item.duration);
    // A full-screen animation made with their video plays the footage from the moment it is dropped on
    // (not from the start of the file), and its "next shot" is what comes right after.
    if (d.item.type === 'reelEffect') {
      const v = t.tracks.find((tr) => tr.kind === 'video')?.items.find((i) => time >= i.start && time < i.start + i.duration);
      if (v) {
        const at = round((v.props.trimStart ?? 0) + (time - v.start) * (v.props.speed ?? 1));
        d.item.props = {...d.item.props, src: v.props.src, trimStart: at, nextSrc: v.props.src, nextTrimStart: round(at + d.item.duration)};
      }
    }
    sel = addDrop(t, d, time * get().pps < 10 ? 0 : time, trackId);
  });
  set({selected: sel});
  // New text starts on the first frame of its pop, where it is still invisible and tiny.
  // Move the white line just inside it so it shows right away.
  if (d.item.type === 'text' && sel) {
    const added = find(get().timeline, sel);
    if (added) seek(added.item.start + Math.min(0.5, added.item.duration / 2));
  }
};

// Cmd+V with a picture (or video) on the Mac clipboard: it is added to My media and put
// over the video at the white line, as a picture overlay, picked so they can move and resize it straight away.
const EDITOR_COPY_MARK = 'dudu-editor-items';
const typingIn = (el: EventTarget | null) => {
  const x = el as HTMLElement | null;
  return !!x && (x.tagName === 'INPUT' || x.tagName === 'TEXTAREA' || x.tagName === 'SELECT' || x.isContentEditable);
};
export const pasteFiles = async (files: File[]) => {
  for (const [n, file] of files.entries()) {
    const ext = (file.type.split('/')[1] || 'png').replace('jpeg', 'jpg').replace('quicktime', 'mov');
    const stamp = new Date().toISOString().slice(2, 16).replace(/[-:T]/g, '');
    const name = file.name && file.name !== 'image.png' ? file.name : `pasted_picture_${stamp}${files.length > 1 ? `_${n + 1}` : ''}.${ext}`;
    set({notice: {text: `Adding the pasted ${file.type.startsWith('video') ? 'video' : 'picture'}…`}});
    try {
      const r = await fetch(`/api/upload?filename=${encodeURIComponent(name)}`, {method: 'POST', body: file});
      if (!r.ok) throw new Error(await r.text());
      const info = (await r.json()) as MediaInfo;
      await refreshMedia();
      const m = get().media.find((x) => x.src === info.src) ?? {...info, name};
      await dropAt(overDrop(m), now());
      set({notice: {text: `Pasted ${name} over the video at the white line. Drag it or its corners to place it. It is also in My media.`}});
    } catch (e) {
      set({notice: {text: `Could not paste the picture: ${String(e)}`}});
    }
  }
};

type Gesture = {mode: 'move' | 'left' | 'right'; sel: NonNullable<Sel>; sx: number; sy: number; item0: Item; moved: boolean; gid: string; others: Record<string, number>};

export const TimelinePanel: React.FC = () => {
  const timeline = useStore((s) => s.timeline);
  const selected = useStore((s) => s.selected);
  const multi = useStore((s) => s.multi);
  const multiMode = useStore((s) => s.multiMode);
  const pps = useStore((s) => s.pps);
  const snap = useStore((s) => s.snap);
  const playing = useStore((s) => s.playing);
  const frame = useFrame();
  const scroller = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [animOver, setAnimOver] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState<'form' | 'list' | null>(null);
  // Tabs of the Ask Claude window: change this video, share a learning, ask the person who builds your editor.
  const [deskTab, setDeskTab] = useState<'video' | 'learn' | 'engineer'>('video');
  // "Ask for an editor change" only shows when a studio setup vault is set up (editor.config.json).
  const deskOn = useDeskOn();
  // "+" on an AI item in the Build tab opens this window with the request written (store askPrefill).
  const askPrefill = useStore((s) => s.askPrefill);
  useEffect(() => {
    if (askPrefill) {
      setDeskTab('video');
      setAsk('form');
    }
  }, [askPrefill]);
  const closeAsk = () => {
    setAsk(null);
    set({askPrefill: null});
  };
  const [gapSel, setGapSel] = useState<Sel>(null);
  useEffect(() => {
    askGap = setGapSel;
    return () => {
      askGap = null;
    };
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'g' || get().view !== 'edit') return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
      e.preventDefault();
      actions.group();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  // Cmd+V in Build: let the browser's own paste happen (it carries a copied picture, with no permission question),
  // then add the picture, or paste the copied editor items as before.
  useEffect(() => {
    let waiting: ReturnType<typeof setTimeout> | null = null;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'v' || e.shiftKey || get().view !== 'edit' || typingIn(e.target)) return;
      if ((window.getSelection()?.toString() ?? '') !== '') return;
      e.stopImmediatePropagation(); // the general Cmd+V shortcut would block the paste
      if (waiting) clearTimeout(waiting);
      // If the browser sends no paste at all, paste the editor items anyway.
      waiting = setTimeout(() => {
        waiting = null;
        actions.paste();
      }, 250);
    };
    const onPaste = (e: ClipboardEvent) => {
      if (get().view !== 'edit' || typingIn(e.target)) return;
      if (waiting) clearTimeout(waiting);
      waiting = null;
      const d = e.clipboardData;
      const files = d ? Array.from(d.files).filter((f) => f.type.startsWith('image/') || f.type.startsWith('video/')) : [];
      e.preventDefault();
      if (files.length && d?.getData('text/plain') !== EDITOR_COPY_MARK) void pasteFiles(files);
      else if (canPaste()) actions.paste();
      else if (d?.types.length) set({notice: {text: 'Nothing to paste here: copy a picture (or an item on the timeline) first.'}});
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('paste', onPaste);
      if (waiting) clearTimeout(waiting);
    };
  }, []);
  useReloadOnProject();
  const asks = useRequests();
  const open = useOpenCount();

  const fps = timeline?.format.fps ?? 30;
  const t = frame / fps;
  // The cover block in front of 0:00: everything is drawn LD seconds to the right.
  const LD = leadOf(timeline);
  const total = timeline ? end(timeline) + LD : 10;
  const width = Math.max(total + 8, 30) * pps;

  // Keep the white line in view while playing.
  useEffect(() => {
    const el = scroller.current;
    if (!el || !playing) return;
    const x = HEAD + (t + LD) * pps;
    if (x > el.scrollLeft + el.clientWidth - 40 || x < el.scrollLeft + HEAD) el.scrollLeft = x - HEAD - 40;
  }, [t, playing, pps]);

  // Fit the whole video in view when a project opens.
  const fit = () => {
    const el = scroller.current;
    const tl = get().timeline;
    if (!el || !tl) return;
    set({pps: Math.max(4, Math.min(400, (el.clientWidth - HEAD - 40) / (end(tl) + leadOf(tl))))});
  };
  const name = useStore((s) => s.name);
  useEffect(() => {
    const id = setTimeout(fit, 50);
    return () => clearTimeout(id);
  }, [name]);
  const [beats, setBeats] = useState<BeatInfo[]>([]);
  const [beatBusy, setBeatBusy] = useState(false);
  useEffect(() => {
    setBeats([]);
    if (name) api<{music?: BeatInfo[]}>(`/api/beats?name=${encodeURIComponent(name)}`).then((j) => setBeats(j.music ?? [])).catch(() => undefined);
  }, [name]);
  const findBeats = async () => {
    if (!name) return;
    setBeatBusy(true);
    try {
      const j = await api<{music?: BeatInfo[]}>(`/api/beats?name=${encodeURIComponent(name)}`, {method: 'POST'});
      setBeats(j.music ?? []);
      const ok = (j.music ?? []).filter((m) => !m.error);
      if (!ok.length) alert((j.music ?? []).length ? `${inLang('The beat finder could not read the music:')} ${(j.music ?? []).map((m) => m.error).join(', ')}` : inLang('No music found on the timeline.'));
    } catch (e) {
      alert(inLang(String(e).replace(/^Error: /, '')));
    }
    setBeatBusy(false);
  };

  if (!timeline) return <div className="timeline" />;
  const rows = [...timeline.tracks].reverse();

  const snapPoints = (tl: TL, skip: string) => {
    const pts = [0, now()];
    for (const tr of tl.tracks) for (const i of tr.items) if (i.id !== skip) pts.push(i.start, i.start + i.duration);
    // Items also snap to the beats of the music (cut on the beat by hand).
    if (beats.length)
      for (const tr of tl.tracks)
        if (tr.kind === 'audio')
          for (const i of tr.items) {
            const b = i.id !== skip ? beatsFor(beats, i) : undefined;
            if (b) for (const m of beatMarks(b, i)) pts.push(m.t);
          }
    return pts;
  };
  const snapTo = (x: number, pts: number[]) => {
    let best = x;
    let dist = 9 / get().pps;
    for (const p of pts) if (Math.abs(p - x) < dist) {
      dist = Math.abs(p - x);
      best = p;
    }
    return best;
  };

  const onItemDown = (e: React.PointerEvent, tr: Track, it: Item, mode: Gesture['mode']) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    // Cmd/Ctrl-click, or any click while "Select multiple" is on, adds or removes the item from the group;
    // a plain click starts a new group. Captions and graphics can be grouped (each kind with its own kind).
    const add = e.metaKey || e.ctrlKey || e.shiftKey || get().multiMode;
    const m = get().multi;
    if (add) set({multi: m.includes(it.id) ? m.filter((x) => x !== it.id) : [...(m.length ? m : get().selected ? [get().selected!.itemId] : []), it.id].filter((x, i, a) => a.indexOf(x) === i)});
    else if (it.group) set({multi: groupMembers(get().timeline, it.group)});
    else if (!m.includes(it.id) || m.length < 2) set({multi: [it.id]});
    set({selected: {trackId: tr.id, itemId: it.id}});
    // A grouped set moves together: remember where the other members started.
    const others: Record<string, number> = {};
    if (mode === 'move' && it.group && get().timeline) for (const t2 of get().timeline!.tracks) for (const o of t2.items) if (o.id !== it.id && o.group === it.group) others[o.id] = o.start;
    gesture.current = {mode, sel: {trackId: tr.id, itemId: it.id}, sx: e.clientX, sy: e.clientY, item0: structuredClone(it), moved: false, gid: `${mode}-${Date.now()}`, others};
    // Window listeners: the item can change layer (and element) during the drag.
    const up = () => {
      window.removeEventListener('pointermove', onItemMove);
      window.removeEventListener('pointerup', up);
      onItemUp();
    };
    window.addEventListener('pointermove', onItemMove);
    window.addEventListener('pointerup', up);
  };

  const onItemMove = (e: PointerEvent) => {
    const g = gesture.current;
    if (!g) return;
    const dxPx = e.clientX - g.sx;
    if (!g.moved && Math.abs(dxPx) < 3 && Math.abs(e.clientY - g.sy) < 3) return;
    g.moved = true;
    const p = get().pps;
    const dx = dxPx / p;
    const tl = get().timeline!;
    const pts = get().snap && !e.altKey ? snapPoints(tl, g.item0.id) : [];
    const i0 = g.item0;
    // Moving into another layer of the same kind.
    const lane = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest('[data-track]') as HTMLElement | null;
    const targetId = lane?.dataset.track;
    edit((t2) => {
      const f = find(t2, g.sel);
      if (!f) return;
      const {item, track} = f;
      const speed = track.kind === 'video' || track.kind === 'audio' ? item.props.speed ?? 1 : 1;
      if (g.mode === 'move') {
        // A cover layer stays inside the cover block, a video layer after 0:00.
        const cov = i0.start < 0;
        const lo = cov ? -leadOf(tl) : 0;
        const hi = cov ? -i0.duration : Infinity;
        let s = Math.min(hi, Math.max(lo, i0.start + dx));
        if (pts.length) {
          const a = snapTo(s, pts);
          const b = snapTo(s + i0.duration, pts) - i0.duration;
          s = Math.abs(a - s) <= Math.abs(b - s) ? a : b;
        }
        item.start = round(Math.min(hi, Math.max(lo, s)));
        const shift = item.start - i0.start;
        for (const t3 of t2.tracks) for (const o of t3.items) if (g.others[o.id] !== undefined) o.start = round(Math.max(0, g.others[o.id] + shift));
        const target = t2.tracks.find((x) => x.id === targetId);
        if (target && target !== track && target.kind === track.kind) {
          track.items.splice(f.index, 1);
          target.items.push(item);
          g.sel = {trackId: target.id, itemId: item.id};
        }
      } else if (g.mode === 'left') {
        let s = i0.start + dx;
        if (pts.length) s = snapTo(s, pts);
        let d = s - i0.start;
        const minD = track.kind === 'video' || track.kind === 'audio' ? -(i0.props.trimStart ?? 0) / speed : -i0.start;
        const lo = i0.start < 0 ? -leadOf(tl) : 0;
        d = Math.max(d, i0.start < 0 && track.kind === 'graphics' ? lo - i0.start : minD, lo - i0.start);
        d = Math.min(d, i0.duration - 0.1);
        item.start = round(i0.start + d);
        item.duration = round(i0.duration - d);
        if (track.kind === 'video' || track.kind === 'audio') item.props.trimStart = round((i0.props.trimStart ?? 0) + d * speed);
        if (track.kind === 'captions' && i0.props.words?.length) {
          item.props.words = i0.props.words
            .map((w: {text: string; at: number; until: number}) => ({...w, at: round(w.at - d), until: round(w.until - d)}))
            .filter((w: {until: number}) => w.until > 0)
            .map((w: {at: number}) => ({...w, at: Math.max(0, w.at)}));
        }
      } else {
        let e2 = i0.start + i0.duration + dx;
        if (pts.length) e2 = snapTo(e2, pts);
        let dur = Math.max(0.1, e2 - i0.start);
        if (i0.start < 0) dur = Math.min(dur, -i0.start); // a cover layer ends at 0:00
        if (track.kind === 'video' || (track.kind === 'audio' && !item.props.loop)) {
          const src = mediaDuration(item.props.src);
          if (src > 0) dur = Math.min(dur, (src - (item.props.trimStart ?? 0)) / speed);
        }
        item.duration = round(dur);
      }
    }, g.gid);
    if (g.sel.trackId !== get().selected?.trackId) set({selected: g.sel});
  };

  const onItemUp = () => {
    const g = gesture.current;
    gesture.current = null;
    if (g && !g.moved) {
      // A plain click: bring the white line onto the item so it shows in the preview.
      const it = g.item0;
      if (now() < it.start || now() >= it.start + it.duration) seek(it.start + Math.min(0.5, it.duration / 2));
    }
  };

  // Clicking or dragging on the ruler or empty space moves the white line.
  const seekFromEvent = (e: React.PointerEvent | PointerEvent) => {
    const el = scroller.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = e.clientX - r.left + el.scrollLeft - HEAD;
    seek(Math.max(-lead(), x / get().pps - lead()));
  };
  const onSeekDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('.clip, .head')) return;
    seekFromEvent(e);
    if (!(e.target as HTMLElement).closest('.ruler, .ph-handle')) set({selected: null, multi: []});
    const move = (ev: PointerEvent) => seekFromEvent(ev);
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const timeAt = (e: React.DragEvent) => {
    const el = scroller.current!;
    const r = el.getBoundingClientRect();
    return Math.max(0, (e.clientX - r.left + el.scrollLeft - HEAD) / get().pps - lead());
  };
  const onDragOver = (e: React.DragEvent, id: string) => {
    const anim = e.dataTransfer.types.includes(ANIM_DRAG);
    if (!e.dataTransfer.types.includes('application/x-dudu') && !anim) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (over !== id) setOver(id);
    // A transition tile: the piece under the mouse lights up.
    const hit = anim ? ((e.target as HTMLElement).closest<HTMLElement>('[data-item]')?.dataset.item ?? null) : null;
    if (hit !== animOver) setAnimOver(hit);
  };
  const onDrop = async (e: React.DragEvent, trackId?: string) => {
    // A transition tile (Transitions panel): it goes on the clip or animation it is dropped on, or becomes a screen
    // transition on an empty spot.
    const animRaw = e.dataTransfer.getData(ANIM_DRAG);
    if (animRaw) {
      setOver(null);
      setAnimOver(null);
      e.preventDefault();
      const hit = (e.target as HTMLElement).closest<HTMLElement>('[data-item]')?.dataset.item;
      const sel = hit && trackId ? {trackId, itemId: hit} : null;
      try {
        await dropAnim(JSON.parse(animRaw) as AnimDrag, timeAt(e), sel);
      } catch (err) {
        alert(`Could not add it: ${String(err)}`);
      }
      return;
    }
    const raw = e.dataTransfer.getData('application/x-dudu');
    setOver(null);
    if (!raw) return;
    e.preventDefault();
    const time = timeAt(e);
    setBusy(true);
    try {
      await dropAt(JSON.parse(raw) as Drop, time, trackId);
    } catch (err) {
      alert(`Could not add it: ${String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const step = ticksFor(pps);
  const ticks: number[] = [];
  for (let s = 0; s * pps < width; s += step) ticks.push(round(s));

  const selF = find(timeline, selected);
  const inGap = !!timeline && !!gapAt(timeline, now());

  return (
    <div className="timeline">
      {gapSel ? (
        <div className="modal-bg" onClick={() => setGapSel(null)}>
          <div className="modal" style={{width: 'min(440px, 92vw)'}} onClick={(e) => e.stopPropagation()}>
            <h2>Delete this piece of video?</h2>
            <p className="note">Something comes after it, so deleting it alone leaves an empty gap.</p>
            <div style={{display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 12}}>
              <button
                className="primary"
                autoFocus
                onClick={() => {
                  edit((t) => rippleRemove(t, gapSel));
                  set({selected: null});
                  setGapSel(null);
                }}
              >
                ⇤ Delete and move everything up
              </button>
              <button
                onClick={() => {
                  actions.removeOnly(gapSel);
                  setGapSel(null);
                }}
              >
                🗑 Delete only (keep the gap)
              </button>
              <button onClick={() => setGapSel(null)}>Cancel</button>
            </div>
          </div>
        </div>
      ) : null}
      <div className="tl-toolbar">
        <button className="tl-icon" onClick={undo} disabled={!get().past.length} title="Undo (Cmd+Z)">
          ↶
        </button>
        <button className="tl-icon" onClick={redo} disabled={!get().future.length} title="Redo (Shift+Cmd+Z)">
          ↷
        </button>
        <span className="sep" />
        <button onClick={actions.split} title="Split at the white line (Cmd+B or S). Splits the selected item, or the video under the white line.">
          ✂ Split
        </button>
        <button onClick={actions.remove} disabled={!selF} title="Delete (Backspace)">
          🗑 Delete
        </button>
        <button onClick={actions.ripple} disabled={!selF} title="Delete and close the gap: everything after moves back (Shift+Backspace)">
          ⇤ Delete + close
        </button>
        {inGap ? (
          <button onClick={actions.closeGap} title="The white line is on an empty stretch of video: move everything after it back to close the hole">
            ⇤ Close this gap
          </button>
        ) : null}
        <button onClick={actions.duplicate} disabled={!selF} title="Duplicate (Cmd+D)">
          ⧉ Duplicate
        </button>
        <button onClick={() => actions.layer('front')} disabled={!canLayer(timeline, selected)} title="Bring to front: the selected text, graphic or picture goes above everything (Cmd+])">
          ⬆ Front
        </button>
        <button onClick={() => actions.layer('back')} disabled={!canLayer(timeline, selected)} title="Send to back: the selected text, graphic or picture goes just above your video, under the other graphics (Cmd+[)">
          ⬇ Back
        </button>
        <button onClick={actions.copy} disabled={!selF && !multi.length} title="Copy the selected item(s) (Cmd+C)">
          ⎘ Copy
        </button>
        <button onClick={actions.paste} disabled={!canPaste()} title="Paste at the white line (Cmd+V)">
          📋 Paste
        </button>
        <button
          className={multiMode ? 'on' : ''}
          onClick={() => set(multiMode ? {multiMode: false, multi: get().selected ? [get().selected!.itemId] : []} : {multiMode: true})}
          title="On: each click on the timeline adds an item to the selection (or removes it). Then style or drag them together. (Shortcut: Cmd-click or Shift-click)"
        >
          {multiMode ? `☑ Selecting (${multi.length})` : '☐ Select'}
        </button>
        <span className="sep" />
        <button className="ask-btn" onClick={() => setAsk('form')} title="Ask Claude for a new or changed animation at the white line (or for the selected one)">
          ✨ Ask Claude
        </button>
        <button onClick={() => setAsk('list')} title="Your requests to Claude">
          Requests
          {open.working ? <span className="tl-badge busy" title="Claude is working on these">{open.working}</span> : null}
          {open.waiting ? <span className="tl-badge" title={`Waiting for ${routeB().where}`}>{open.waiting}</span> : null}
          {open.drafts ? <span className="tl-badge list" title="In your list, not sent yet">{open.drafts}</span> : null}
        </button>
        <span className="sep" />
        {/* Export lives in Build, on the line of Ask Claude. Picture Cover and Video Caption open
            from the Export window and from the Cover and Post caption sections on the left. */}
        <button className="export-btn" onClick={() => set({showExport: true})} disabled={!get().name || get().name!.endsWith('__cover')} title="Save the finished video (and its cover) for Instagram or TikTok">
          Export
        </button>
        {ask ? (
          <div className="modal-bg" onClick={closeAsk}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
              <button className="close" onClick={closeAsk}>
                ×
              </button>
              {ask === 'form' ? (
                <div className="desk-tabs">
                  {(
                    [
                      ['video', '✨ Change this video'],
                      ['learn', '💡 Share a learning'],
                      ['engineer', '🛠 Ask for an editor change'],
                    ] as const
                  ).filter(([k]) => k !== 'engineer' || deskOn).map(([k, l]) => (
                    <button key={k} className={deskTab === k ? 'on' : ''} onClick={() => setDeskTab(k)}>
                      {l}
                    </button>
                  ))}
                </div>
              ) : null}
              {ask === 'form' && deskTab === 'learn' ? (
                <ShareLearning />
              ) : ask === 'form' && deskTab === 'engineer' && deskOn ? (
                <EngineerDesk />
              ) : ask === 'form' ? (
                <AskClaudeForm
                  key={askPrefill ? `${askPrefill.template}-${askPrefill.start}` : 'blank'}
                  prefill={askPrefill}
                  onClose={() => {
                    set({askPrefill: null});
                    setAsk('list');
                  }}
                />
              ) : (
                <RequestsList />
              )}
            </div>
          </div>
        ) : null}
        <span className="grow" />
        {/* Snap and zoom stay together on the right, also when the toolbar wraps on a smaller screen. */}
        <span className="tl-right">
        {busy ? <span className="busy">Adding…</span> : null}
        <label className="check" title="Items snap to the white line and to other items' edges. Hold Alt to drag freely.">
          <input type="checkbox" checked={snap} onChange={(e) => set({snap: e.target.checked})} /> Snap
        </label>
        <span className="zoom">
          <button onClick={() => set({pps: Math.max(4, pps / 1.4)})} title="Zoom out">
            −
          </button>
          <input type="range" min={Math.log(4)} max={Math.log(400)} step={0.01} value={Math.log(pps)} onChange={(e) => set({pps: Math.exp(Number(e.target.value))})} />
          <button onClick={() => set({pps: Math.min(400, pps * 1.4)})} title="Zoom in">
            +
          </button>
          <button onClick={fit} title="Show the whole video">
            Fit
          </button>
        </span>
        </span>
      </div>
      <div className="tl-scroll" ref={scroller} onPointerDown={onSeekDown}>
        <div className="tl-content" style={{width: width + HEAD}}>
          {/* The cover block: its own purple band from top to bottom, before 0:00. */}
          {LD ? <div className="cover-band" style={{left: HEAD, width: LD * pps}} /> : null}
          <div className="tl-row ruler-row">
            <div className="head ruler-head">{fmt(t)}</div>
            <div className="ruler" style={{width}}>
              {LD ? <span className="cover-zone-tick" style={{width: LD * pps}} title="The cover: not part of the video. Saved as your cover picture when you export.">Cover</span> : null}
              {ticks.map((s) => (
                <span key={s} className="tick" style={{left: s * pps}}>
                  {s - LD < 0 ? '' : (s - LD) % 1 === 0 || step < 1 ? fmt(s - LD).replace(/\.0$/, '') : ''}
                </span>
              ))}
            </div>
          </div>
          <div
            className={`tl-row newlane${over === '__new' ? ' over' : ''}`}
            onDragOver={(e) => onDragOver(e, '__new')}
            onDragLeave={() => setOver(null)}
            onDrop={(e) => onDrop(e)}
          >
            <div className="head" />
            <div className="lane hintlane" style={{width}}>
              Drag items from the left panel onto a layer below
              {asks
                .filter((r) => r.status !== 'done')
                .map((r) => (
                  <div
                    key={r.id}
                    className={`ask-ph s-${r.status}`}
                    style={{left: (r.start + LD) * pps, width: Math.max(24, (r.end - r.start) * pps)}}
                    title={`${r.description}\n${r.status}`}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => setAsk('list')}
                  >
                    {r.status === 'working' ? '✨ Claude is working…' : r.status === 'queued' ? '✨ next' : r.status === 'draft' ? '✎ in your list' : '✨ for the chat'}
                  </div>
                ))}
            </div>
          </div>
          {rows.map((tr) => (
            <div key={tr.id} className={`tl-row kind-${tr.kind}${tr.hidden ? ' hidden' : ''}`} style={{height: ROW[tr.kind]}}>
              <div className="head">
                <span className="lane-name" title={tr.id}>
                  {kindIcon[tr.kind]} {laneName(tr)}
                </span>
                <span className="lane-btns">
                  <button title={tr.hidden ? 'Show this layer' : 'Hide this layer'} onClick={() => edit((t2) => void (t2.tracks.find((x) => x.id === tr.id)!.hidden = !tr.hidden))}>
                    {tr.hidden ? '◌' : '👁'}
                  </button>
                  {tr.kind === 'video' || tr.kind === 'audio' ? (
                    <button title={tr.muted ? 'Unmute' : 'Mute'} onClick={() => edit((t2) => void (t2.tracks.find((x) => x.id === tr.id)!.muted = !tr.muted))}>
                      {tr.muted ? '🔇' : '🔈'}
                    </button>
                  ) : null}
                  {isMusicTrack(tr) && tr.items.length ? (
                    <button className={beatBusy ? 'busy' : ''} disabled={beatBusy} title="Find the beats of this music: marks show under it (bigger at the start of each bar, pink on drops) and items snap to them" onClick={() => void findBeats()}>
                      {beatBusy ? '…' : '♪'}
                    </button>
                  ) : null}
                  {tr.items.length === 0 ? (
                    <button title="Remove this empty layer" onClick={() => edit((t2) => void (t2.tracks = t2.tracks.filter((x) => x.id !== tr.id)))}>
                      ×
                    </button>
                  ) : null}
                </span>
              </div>
              <div
                className={`lane${over === tr.id ? ' over' : ''}`}
                data-track={tr.id}
                style={{width}}
                onDragOver={(e) => onDragOver(e, tr.id)}
                onDragLeave={() => {
                  setOver(null);
                  setAnimOver(null);
                }}
                onDrop={(e) => onDrop(e, tr.id)}
              >
                {tr.items.map((it) => (
                  <div
                    key={it.id}
                    data-item={it.id}
                    className={`clip t-${it.type ?? tr.kind}${it.start < 0 ? ' cover-clip' : ''}${selected?.itemId === it.id ? ' sel' : ''}${multi.includes(it.id) ? ' multi' : ''}`}
                    style={{left: (it.start + LD) * pps, width: Math.max(4, it.duration * pps), ...(animOver === it.id ? {outline: '3px solid var(--lilac)', outlineOffset: 1, zIndex: 3} : null)}}
                    title={`${label(tr, it)}\n${fmt(it.start)} → ${fmt(it.start + it.duration)} (${it.duration.toFixed(2)} s)`}
                    onPointerDown={(e) => onItemDown(e, tr, it, 'move')}
                  >
                    {tr.kind === 'audio' && beats.length ? <BeatTicks b={beatsFor(beats, it)} it={it} pps={pps} /> : null}
                    <span className="clip-label">{label(tr, it)}</span>
                    <span className="edge l" onPointerDown={(e) => onItemDown(e, tr, it, 'left')} />
                    <span className="edge r" onPointerDown={(e) => onItemDown(e, tr, it, 'right')} />
                  </div>
                ))}
              </div>
            </div>
          ))}
          <div className="playhead" style={{left: HEAD + (t + LD) * pps}}>
            <span className="ph-handle" />
          </div>
        </div>
      </div>
    </div>
  );
};
