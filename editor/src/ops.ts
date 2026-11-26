import {relightPresets} from '../../src/graphics/Relight';
import {filterPresets} from '../../src/looks';
import {videoFxList} from '../../src/graphics/VideoFx';
import {animIn, animOut} from '../../src/clipAnim';
import type {Drop, Item, Kind, Sel, TL, Track} from './types';
import {videoAnimEffects} from '../../src/graphics/ReelEffect';

export const uid = (prefix: string) => `${prefix.replace(/-[a-z0-9]{4}$/, '')}-${Math.random().toString(36).slice(2, 6)}`;
export const round = (n: number) => Math.round(n * 1000) / 1000;
export const end = (t: TL) => Math.max(1, ...t.tracks.flatMap((tr) => tr.items.map((i) => i.start + i.duration)));

export const find = (t: TL | null, sel: Sel) => {
  if (!t || !sel) return null;
  const track = t.tracks.find((tr) => tr.id === sel.trackId);
  const index = track?.items.findIndex((i) => i.id === sel.itemId) ?? -1;
  if (!track || index < 0) return null;
  return {track, item: track.items[index], index};
};

// Name of a screen transition block: "Whip pan out + in", "TV off", "Fade in".
export const screenName = (p: {part?: string; inType?: string; outType?: string}) => {
  const o = animOut.find((a) => a[0] === (p.outType ?? 'fade'))?.[1] ?? 'Fade out';
  const n = animIn.find((a) => a[0] === (p.inType ?? 'fade'))?.[1] ?? 'Fade in';
  if (p.part === 'in') return n;
  if (p.part === 'out') return o;
  return o.endsWith(' out') && n === `${o.slice(0, -4)} in` ? `${o} + in` : `${o} + ${n}`;
};
export const label = (track: Track, item: Item) => {
  const p = item.props ?? {};
  const base = (s: string) => s.split('/').pop()?.replace(/^[a-z0-9]{8}_/, '') ?? s;
  if (track.kind === 'video') return `${base(p.src ?? '')}${p.speed && p.speed !== 1 ? `  ${p.speed}x` : ''}`;
  if (track.kind === 'captions') return p.text ?? '';
  if (track.kind === 'audio') return base(p.src ?? '');
  if (item.type === 'text') return `T  ${p.text ?? ''}`;
  if (item.type === 'relight') return `Light: ${relightPresets[p.preset]?.label ?? p.preset ?? 'custom'}`;
  if (item.type === 'filter') return `Filter: ${filterPresets[p.preset]?.label ?? 'Custom'}`;
  if (item.type === 'screenTransition') return `Screen: ${screenName(p)}`;
  if (item.type === 'videoFx') return `Effect: ${videoFxList.find((f) => f[0] === p.effect)?.[1] ?? p.effect}`;
  if (item.type === 'zoom') return `Zoom ${p.direction === 'out' ? 'out' : p.direction === 'inOut' ? 'in & out' : 'in'} ${Math.round((p.amount ?? 1.3) * 100)}%`;
  if (item.type === 'voiceZone') return `Voice: ${p.effect ?? ''}`;
  if (item.type === 'picture') return `Picture: ${base(p.src ?? '')}`;
  if (item.type === 'reelEffect') return `${videoAnimEffects.has(String(p.effect)) ? 'Video anim' : 'Graphic anim'}: ${p.effect}`;
  if (item.type === 'motionAnim') return `Graphic anim: ${p.kind}`;
  if (item.type === 'bigWord') return `Pop: ${p.word}`;
  return item.type ?? 'graphic';
};

// Layer names used by the page. The track id says what goes in it.
const laneKind: Record<string, Kind> = {video: 'video', 'video-over': 'video', captions: 'captions', text: 'graphics', lights: 'graphics', filters: 'graphics', vfx: 'graphics', zooms: 'graphics', voice: 'graphics', graphics: 'graphics', effects: 'graphics', screen: 'graphics', sfx: 'audio', music: 'audio', clipsound: 'audio'};
// Layers that change the footage sit right above the video, under text and captions.
const footageLanes = ['zooms', 'filters', 'lights', 'vfx'];

const newTrack = (t: TL, lane: string): Track => {
  let id = lane;
  let n = 2;
  while (t.tracks.some((tr) => tr.id === id)) id = `${lane}-${n++}`;
  const track: Track = {id, kind: laneKind[lane] ?? 'graphics', items: []};
  let lastVideo = -1;
  t.tracks.forEach((tr, i) => tr.kind === 'video' && (lastVideo = i));
  if (lane === 'video') t.tracks.unshift(track);
  // Clips over their main video: right above the last video layer, under filters, text and captions.
  else if (lane === 'video-over') t.tracks.splice(lastVideo + 1, 0, track);
  else if (footageLanes.includes(lane) && lastVideo >= 0) {
    // Above the video and the other footage layers in the order filters, lights, effects.
    let at = lastVideo + 1;
    while (at < t.tracks.length && footageLanes.indexOf(t.tracks[at].id.split('-')[0]) >= 0 && footageLanes.indexOf(t.tracks[at].id.split('-')[0]) <= footageLanes.indexOf(lane)) at++;
    t.tracks.splice(at, 0, track);
  } else t.tracks.push(track);
  return track;
};

const overlaps = (track: Track, start: number, duration: number) => track.items.some((i) => start < i.start + i.duration - 0.01 && i.start < start + duration - 0.01);

// Adds a dropped item at `time`, in `targetId` when it is the right kind of layer, else in its usual layer.
export const addDrop = (t: TL, drop: Drop, time: number, targetId?: string): Sel => {
  let track = t.tracks.find((tr) => tr.id === targetId && tr.kind === drop.kind);
  const item: Item = {...structuredClone(drop.item), id: uid(drop.kind === 'video' ? 'clip' : drop.lane), start: round(Math.max(0, time))} as Item;
  if (!track) {
    // Usual layer for this kind of item, or a new one. Audio and video do not stack on each other in the same layer.
    // "video-over" layers only take clips meant to go over their video, not their main clips.
    const candidates = t.tracks.filter((tr) => tr.kind === drop.kind && (tr.id === drop.lane || tr.id.startsWith(`${drop.lane}-`)) && (drop.lane === 'video-over' || !tr.id.startsWith('video-over')));
    track = candidates.find((tr) => drop.kind === 'graphics' || drop.kind === 'captions' || !overlaps(tr, item.start, item.duration)) ?? newTrack(t, drop.lane);
  }
  track.items.push(item);
  track.items.sort((a, b) => a.start - b.start);
  return {trackId: track.id, itemId: item.id};
};

// Cuts an item in two at `time` (seconds on the timeline). Returns the second part.
// Sound of video clips in its own layer: each clip's sound becomes a sound piece on a
// "Clip sound" layer, at the same place, speed and volume, and the clip itself goes silent. The sound can then be
// cut, moved, faded or turned down on its own. Clips already silent or already done are skipped. Returns how many.
export const extractSound = (t: TL, trackId: string, itemIds: string[]) => {
  const track = t.tracks.find((tr) => tr.id === trackId);
  if (!track || track.kind !== 'video') return 0;
  const done = new Set(t.tracks.flatMap((tr) => (tr.kind === 'audio' ? tr.items.map((i) => (i.props as {fromClip?: string}).fromClip) : [])));
  let n = 0;
  for (const c of track.items) {
    const p = c.props as {src: string; trimStart?: number; volume?: number; speed?: number};
    if (!itemIds.includes(c.id) || done.has(c.id) || (p.volume ?? 1) <= 0 || !/\.(mp4|mov|m4v|webm)$/i.test(p.src)) continue;
    addDrop(t, {kind: 'audio', lane: 'clipsound', label: 'Clip sound', item: {duration: c.duration, props: {src: p.src, trimStart: p.trimStart ?? 0, volume: p.volume ?? 1, speed: p.speed ?? 1, fadeIn: 0, fadeOut: 0, loop: false, fromClip: c.id}}} as Drop, c.start);
    p.volume = 0;
    n++;
  }
  return n;
};

export const split = (t: TL, sel: Sel, time: number): Sel => {
  const f = find(t, sel);
  if (!f) return null;
  const {track, item, index} = f;
  const cut = round(time - item.start);
  if (cut <= 0.05 || cut >= item.duration - 0.05) return null;
  const b: Item = structuredClone(item);
  b.id = uid(item.id);
  b.start = round(time);
  b.duration = round(item.duration - cut);
  item.duration = cut;
  if (track.kind === 'video' || track.kind === 'audio') {
    b.props.trimStart = round((item.props.trimStart ?? 0) + cut * (item.props.speed ?? 1));
    if (track.kind === 'audio') {
      item.props.fadeOut = 0;
      b.props.fadeIn = 0;
    }
  }
  if (track.kind === 'captions') {
    const words: {text: string; at: number; until: number}[] = item.props.words ?? [];
    item.props.words = words.filter((w) => w.at < cut).map((w) => ({...w, until: Math.min(w.until, cut)}));
    // Each word goes to one side only: the side where it starts.
    b.props.words = words.filter((w) => w.at >= cut).map((w) => ({...w, at: round(Math.max(0, w.at - cut)), until: round(Math.max(0.05, w.until - cut))}));
    if (item.props.words.length) item.props.text = item.props.words.map((w: {text: string}) => w.text).join(' ');
    if (b.props.words.length) b.props.text = b.props.words.map((w: {text: string}) => w.text).join(' ');
  }
  track.items.splice(index + 1, 0, b);
  return {trackId: track.id, itemId: b.id};
};

// Splits a caption line just before one of its words (captions panel, "Split before this word").
export const splitCaptionAt = (t: TL, trackId: string, itemId: string, wordIndex: number): Sel => {
  const f = find(t, {trackId, itemId});
  const w = f?.item.props.words?.[wordIndex];
  if (!f || !w || wordIndex === 0) return null;
  return split(t, {trackId, itemId}, f.item.start + w.at);
};

export const remove = (t: TL, sel: Sel) => {
  const f = find(t, sel);
  if (f) f.track.items.splice(f.index, 1);
};

// Delete and close the gap: everything after the removed piece moves back, and captions,
// text and sounds that sat entirely inside the removed piece go too (they belonged to it).
export const rippleRemove = (t: TL, sel: Sel) => {
  const f = find(t, sel);
  if (!f) return;
  const a = f.item.start;
  const b = f.item.start + f.item.duration;
  f.track.items.splice(f.index, 1);
  for (const tr of t.tracks) {
    tr.items = tr.items.filter((i) => tr === f.track || !(i.start >= a - 0.01 && i.start + i.duration <= b + 0.01));
    for (const i of tr.items) if (i.start >= b - 0.01) i.start = round(i.start - (b - a));
    if (tr.kind === 'video') for (const i of tr.items) for (const z of i.props.zooms ?? []) if (z.start >= b - 0.01) {
      z.start = round(z.start - (b - a));
      z.end = round(z.end - (b - a));
    }
  }
};

// Moves everything that starts at or after `from` back by `by` seconds (zoom cuts inside video pieces too).
const shiftFrom = (t: TL, from: number, by: number) => {
  for (const tr of t.tracks) {
    for (const i of tr.items) if (i.start >= from - 0.01) i.start = round(i.start - by);
    if (tr.kind === 'video') for (const i of tr.items) for (const z of i.props.zooms ?? []) if (z.start >= from - 0.01) {
      z.start = round(z.start - by);
      z.end = round(z.end - by);
    }
  }
};

// True when deleting this video piece would leave a hole (another piece comes after it in the same layer).
export const leavesGap = (t: TL, sel: Sel) => {
  const f = find(t, sel);
  return !!f && f.track.kind === 'video' && f.track.items.some((i) => i.id !== f.item.id && i.start >= f.item.start + f.item.duration - 0.01);
};

// The empty stretch in the first video layer at `time`, if the white line is in one.
export const gapAt = (t: TL, time: number) => {
  const tr = t.tracks.find((x) => x.kind === 'video');
  if (!tr) return null;
  const items = [...tr.items].sort((a, b) => a.start - b.start);
  let prevEnd = 0;
  for (const i of items) {
    if (time >= prevEnd - 0.001 && time < i.start && i.start - prevEnd > 0.02) return {from: prevEnd, to: i.start};
    prevEnd = Math.max(prevEnd, i.start + i.duration);
  }
  return null;
};

// Closes the empty stretch under the white line: everything after it moves back.
export const closeGapAt = (t: TL, time: number) => {
  const g = gapAt(t, time);
  if (g) shiftFrom(t, g.to, g.to - g.from);
  return !!g;
};

export const duplicate = (t: TL, sel: Sel): Sel => {
  const f = find(t, sel);
  if (!f) return null;
  const c: Item = structuredClone(f.item);
  c.id = uid(f.item.id);
  c.start = round(f.item.start + f.item.duration);
  f.track.items.splice(f.index + 1, 0, c);
  return {trackId: f.track.id, itemId: c.id};
};

// The item under the playhead in the first video layer (Split with nothing selected).
export const videoAt = (t: TL, time: number): Sel => {
  for (const tr of t.tracks) {
    if (tr.kind !== 'video') continue;
    const i = tr.items.find((it) => time > it.start && time < it.start + it.duration);
    if (i) return {trackId: tr.id, itemId: i.id};
  }
  return null;
};

// Bring to front / Send to back for text, graphics and pictures. Track order is
// layer order (first track at the bottom). "Front" = above everything, captions included (their answer F4);
// "back" = just above the first video layer, under every other graphic. The item moves to a graphics layer
// at that place where nothing else overlaps it in time, or to a new layer made there.
// Filters, effects, zooms, lights and voice effects change the footage itself, so they have no front or back.
const looksTypes = ['filter', 'videoFx', 'zoom', 'voiceZone', 'relight'];
export const canLayer = (t: TL | null, sel: Sel) => {
  const f = find(t, sel);
  return !!f && f.track.kind === 'graphics' && !looksTypes.includes(String(f.item.type));
};
export const moveLayer = (t: TL, sel: Sel, where: 'front' | 'back'): Sel => {
  const f = find(t, sel);
  if (!f || !canLayer(t, sel)) return null;
  const it = f.item;
  // A layer it can go to: graphics, visible, not a Filters / Zooms / Effects / Lights / Voice effects lane,
  // and nothing else there at the same time.
  const free = (tr: Track | undefined) =>
    !!tr &&
    tr.kind === 'graphics' &&
    !tr.hidden &&
    !['zooms', 'filters', 'vfx', 'lights', 'voice'].includes(tr.id.split('-')[0]) &&
    tr.items.every((o) => !looksTypes.includes(String(o.type))) &&
    tr.items.every((o) => o.id === it.id || o.start + o.duration <= it.start || o.start >= it.start + it.duration);
  const firstVideo = t.tracks.findIndex((tr) => tr.kind === 'video');
  let at = where === 'front' ? t.tracks.length - 1 : firstVideo + 1;
  let target = t.tracks[at];
  if (target === f.track && f.track.items.length === 1) return sel; // already alone there
  f.track.items.splice(f.index, 1);
  if (!free(target)) {
    let n = 2;
    while (t.tracks.some((tr) => tr.id === `graphics-${n}`)) n++;
    target = {id: `graphics-${n}`, kind: 'graphics', items: []};
    at = where === 'front' ? t.tracks.length : firstVideo + 1;
    t.tracks.splice(at, 0, target);
  }
  target.items.push(it);
  target.items.sort((a, b) => a.start - b.start);
  // A layer made by an earlier move that is now empty is removed.
  if (!f.track.items.length && /^graphics-\d+$/.test(f.track.id)) t.tracks.splice(t.tracks.indexOf(f.track), 1);
  return {trackId: target.id, itemId: it.id};
};

// Speed of a video clip. The clip gets shorter or longer; what follows depends on `mode`:
// 'clip' = nothing else moves; 'captions' = the clips after it on its track and the captions follow (captions inside the
// clip are stretched with it); 'all' = every item on every track follows. Returns the new length.
export type SpeedMode = 'clip' | 'captions' | 'all';
export const applySpeed = (t: TL, trackId: string, itemId: string, speed: number, mode: SpeedMode, srcDuration = 0) => {
  const tr = t.tracks.find((x) => x.id === trackId);
  const it = tr?.items.find((x) => x.id === itemId);
  if (!tr || !it) return;
  const old = it.props.speed ?? 1;
  const nv = Math.max(0.1, Math.min(10, speed));
  let dur = (it.duration * old) / nv;
  if (srcDuration > 0) dur = Math.min(dur, (srcDuration - (it.props.trimStart ?? 0)) / nv);
  const s = it.start;
  const e = it.start + it.duration;
  const ratio = dur / it.duration;
  const delta = dur - it.duration;
  it.props.speed = round(nv);
  it.duration = round(dur);
  if (mode === 'clip' || Math.abs(delta) < 0.0005) return;
  for (const x of t.tracks) {
    const follows = x === tr || x.kind === 'captions' || mode === 'all';
    if (!follows) continue;
    for (const o of x.items) {
      if (o === it) continue;
      if (o.start >= e - 0.0005) o.start = round(o.start + delta);
      else if (o.start >= s && x !== tr) {
        // Inside the clip: stretched with it, so the words stay on the voice.
        o.start = round(s + (o.start - s) * ratio);
        if (o.start + o.duration <= e + 0.0005) o.duration = round(o.duration * ratio);
        if (Array.isArray(o.props.words))
          for (const w of o.props.words as {at?: number; until?: number}[]) {
            if (typeof w.at === 'number') w.at = round(w.at * ratio);
            if (typeof w.until === 'number') w.until = round(w.until * ratio);
          }
      }
    }
  }
};
