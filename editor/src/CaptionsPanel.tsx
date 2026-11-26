import React, {useMemo, useRef, useState} from 'react';
import {highlightCss} from '../../src/tracks/CaptionsTrack';
import {highlightStyles, wordHighlightSchema, type WordHighlight} from '../../src/schema';
import {edit, frameH, frameW, get, seek, set, useFrame, useStore} from './store';
import {round, splitCaptionAt} from './ops';
import {CaptionStyleControls, FontPicker} from './Inspector';
import {measure} from './Preview';
import type {Item, Props, Track} from './types';
import {Color, Row, Seg, Slider, fmt} from './ui';

// The captions panel: every caption line with its words
// as chips. Click words to select them, then highlight them with their own colour, style and size.
type Word = {text: string; at: number; until: number; hl?: WordHighlight};
const key = (capId: string, i: number) => `${capId}:${i}`;
const defaultHl = (): WordHighlight => wordHighlightSchema.parse({});

// Words of a caption; a caption shown as a whole line gets its words spread over its length.
const wordsOf = (c: Item): Word[] => {
  if (c.props.words?.length) return c.props.words;
  const parts = String(c.props.text ?? '').split(/\s+/).filter(Boolean);
  const step = c.duration / Math.max(1, parts.length);
  return parts.map((p, n) => ({text: p, at: round(n * step), until: round((n + 1) * step)}));
};

const stop = new Set('a an and are as at be but by for from had has have he her his i i\'m in is it it\'s its me my of on or our she so that the their them they this to was we were what when which who will with you your just like really very did do does done can could would should about all also not no yes'.split(' '));
const clean = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}']/gu, '');
// Auto-highlight: names (a capital letter mid-sentence), numbers, else the longest meaningful word of a longer line.
const pickWords = (words: Word[]) => {
  const picks = new Set<number>();
  words.forEach((w, i) => {
    const t = w.text.replace(/[^\p{L}\p{N}]/gu, '');
    if (/\d/.test(t)) picks.add(i);
    else if (i > 0 && /^\p{Lu}/u.test(t) && t.length > 2 && !/[.!?]$/.test(words[i - 1].text)) picks.add(i);
  });
  if (!picks.size && words.length >= 4) {
    let best = -1;
    words.forEach((w, i) => {
      const c = clean(w.text);
      if (c.length >= 6 && !stop.has(c) && (best < 0 || c.length > clean(words[best].text).length)) best = i;
    });
    if (best >= 0) picks.add(best);
  }
  return picks;
};

export const HighlightPanel: React.FC<{track: Track}> = ({track}) => {
  const frame = useFrame();
  const fps = useStore((s) => s.timeline?.format.fps ?? 30);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [more, setMore] = useState(false);
  // Ticked: a style change goes to every highlighted word. Unticked: only to the selected words.
  const [all, setAll] = useState(true);
  const last = useRef<string | null>(null);
  const caps = useMemo(() => [...track.items].sort((a, b) => a.start - b.start), [track.items]);
  const order = useMemo(() => caps.flatMap((c) => wordsOf(c).map((_, i) => key(c.id, i))), [caps]);
  const style: WordHighlight = {...defaultHl(), ...(track.style?.wordHighlight ?? {})};
  const t = frame / fps;

  // Applies a change to the selected words (or to `only`), creating the word list if needed.
  const changeWords = (fn: (w: Word) => void, only?: Set<string>, mergeKey?: string) => {
    const targets = only ?? sel;
    edit((tl) => {
      const tr = tl.tracks.find((x) => x.id === track.id);
      if (!tr) return;
      for (const c of tr.items) {
        const words = wordsOf(c);
        let touched = false;
        words.forEach((w, i) => {
          if (targets.has(key(c.id, i))) {
            fn(w);
            touched = true;
          }
        });
        if (touched) c.props.words = words;
      }
    }, mergeKey);
  };
  const setStyle = (patch: Partial<WordHighlight>, mk: string) => {
    const next = {...style, ...patch};
    edit((tl) => {
      const tr = tl.tracks.find((x) => x.id === track.id);
      if (!tr) return;
      tr.style = {...(tr.style ?? {size: tr.items[0]?.props.fontSize ?? 64}), wordHighlight: next};
      // The selected words (and with "all" ticked every highlighted word) follow the style straight away.
      for (const c of tr.items) {
        const words = wordsOf(c);
        let touched = false;
        words.forEach((w, i) => {
          if (sel.has(key(c.id, i)) || (all && w.hl)) {
            w.hl = {...next};
            touched = true;
          }
        });
        if (touched) c.props.words = words;
      }
    }, `hlstyle-${mk}`);
  };

  const click = (e: React.MouseEvent, k: string) => {
    const next = new Set(sel);
    if (e.shiftKey && last.current) {
      const a = order.indexOf(last.current);
      const b = order.indexOf(k);
      for (let i = Math.min(a, b); i <= Math.max(a, b); i++) next.add(order[i]);
    } else if (next.has(k)) next.delete(k);
    else next.add(k);
    last.current = k;
    setSel(next);
  };

  const highlighted = caps.reduce((n, c) => n + wordsOf(c).filter((w) => w.hl).length, 0);
  const capLook: React.CSSProperties = {fontWeight: 700};

  return (
    <div className="cap-panel">
      <div className="cap-tools">
        <button
          title="Highlights names, numbers and key words in every caption, with the style below"
          onClick={() => {
            const picks = new Set<string>();
            for (const c of caps) for (const i of pickWords(wordsOf(c))) picks.add(key(c.id, i));
            changeWords((w) => void (w.hl = w.hl ?? {...style}), picks);
          }}
        >
          ✨ Auto-highlight
        </button>
        <button
          disabled={!highlighted}
          onClick={() => {
            if (confirm(`Remove all ${highlighted} highlights?`)) changeWords((w) => void delete w.hl, new Set(order));
          }}
        >
          ↺ Remove all
        </button>
        <span className="grow" />
        <span className="note">{highlighted} highlighted</span>
      </div>
      <p className="note">Click words to select them (Shift-click: a run of words), then Highlight. Double-click a word to fix it.</p>
      <div className="cap-list">
        {caps.map((c) => {
          const words = wordsOf(c);
          const live = t >= c.start && t < c.start + c.duration;
          return (
            <div key={c.id} className={`cap-line${live ? ' live' : ''}`}>
              <button className="cap-time" onClick={() => seek(c.start + 0.01)} title="Jump here">
                {fmt(c.start).replace(/\.\d$/, '')}
              </button>
              <div className="cap-words">
                {words.map((w, i) => {
                  const k = key(c.id, i);
                  const on = sel.has(k);
                  const speaking = live && t - c.start >= w.at && t - c.start < w.until;
                  return (
                    <span
                      key={i}
                      className={`wchip${on ? ' sel' : ''}${w.hl ? ' hl' : ''}${speaking ? ' now' : ''}`}
                      style={w.hl ? {borderColor: w.hl.color, background: `${w.hl.color}33`} : undefined}
                      onClick={(e) => click(e, k)}
                      onDoubleClick={() => {
                        const v = prompt('Word', w.text);
                        if (v === null || !v.trim()) return;
                        edit((tl) => {
                          const cc = tl.tracks.find((x) => x.id === track.id)?.items.find((x) => x.id === c.id);
                          if (!cc) return;
                          const ws = wordsOf(cc);
                          ws[i].text = v.trim();
                          cc.props.words = ws;
                          cc.props.text = ws.map((x) => x.text).join(' ');
                        });
                      }}
                    >
                      <span style={w.hl ? {...capLook, color: w.hl.color} : capLook}>{w.text}</span>
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}
        {!caps.length ? <p className="note">No captions in this layer yet.</p> : null}
      </div>
      <div className="hl-bar">
        <div className="hl-head">
          <b>{sel.size ? `${sel.size} selected` : 'Style'}</b>
          <span className="hl-sample-text small">
            <span style={highlightCss(style)}>word</span>
          </span>
          <span className="grow" />
          <button className="primary" disabled={!sel.size} onClick={() => changeWords((w) => void (w.hl = {...style}))}>
            Highlight
          </button>
          <button disabled={!sel.size} onClick={() => changeWords((w) => void delete w.hl)}>
            Remove
          </button>
          <button
            disabled={sel.size !== 1 || [...sel][0].endsWith(':0')}
            title="Select one word (not the first of its line), then split the caption so this word starts a new caption"
            onClick={() => {
              const [k] = [...sel];
              const i = k.lastIndexOf(':');
              const capId = k.slice(0, i);
              const n = Number(k.slice(i + 1));
              edit((tl) => {
                const c = tl.tracks.find((x) => x.id === track.id)?.items.find((x) => x.id === capId);
                if (c && !c.props.words?.length) c.props.words = wordsOf(c);
                splitCaptionAt(tl, track.id, capId, n);
              });
              setSel(new Set());
            }}
          >
            ✂ Split before
          </button>
          <button disabled={!sel.size} onClick={() => setSel(new Set())} title="Clear the selection">
            ✕
          </button>
        </div>
        <label className="check apply-tick">
          <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> Apply to all highlighted words
          {!all ? <span className="note"> (only the selected words change)</span> : null}
        </label>
        <Row label="Colour">
          <Color value={style.color} onChange={(v) => setStyle({color: v}, 'color')} />
        </Row>
        <Row label="Style">
          <Seg
            value={style.style}
            options={highlightStyles.map((s) => ({v: s, label: {colour: 'Colour', box: 'Box', stroke: 'Stroke', glow: 'Glow', underline: 'Line', shadow: 'Shadow'}[s]}))}
            onChange={(v) => setStyle({style: v}, 'style')}
          />
        </Row>
        {style.style !== 'colour' ? (
          <Row label={style.style === 'box' ? 'Box colour' : style.style === 'underline' ? 'Line colour' : `${style.style[0].toUpperCase()}${style.style.slice(1)} colour`}>
            <Color value={style.effectColor} onChange={(v) => setStyle({effectColor: v}, 'ecolor')} />
          </Row>
        ) : null}
        <Row label="Size">
          <Slider value={Math.round(style.scale * 100)} min={60} max={250} onChange={(v) => setStyle({scale: v / 100}, 'scale')} unit="%" />
        </Row>
        <button className="link-btn" onClick={() => setMore(!more)}>
          {more ? '▾ Less' : '▸ Font and weight'}
        </button>
        {more ? (
          <>
        <Row label="Font">
          <FontPicker up value={style.font || '"Classic", "Noto Sans"'} onPick={(family, file) => setStyle({font: family === '"Classic", "Noto Sans"' ? '' : family, fontFile: file}, 'font')} />
        </Row>
        <Row label="Weight">
          <select value={style.weight ?? ''} onChange={(e) => setStyle({weight: e.target.value ? Number(e.target.value) : undefined}, 'weight')}>
            <option value="">Same as captions</option>
            {[400, 500, 600, 700, 800, 900].map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>
        </Row>
          </>
        ) : null}
      </div>
    </div>
  );
};

// Standard captions: the look of every word that is not highlighted. Ticked, a change goes to all
// standard captions; unticked, only to the lines picked in the list (each gets its own look).
export const StandardPanel: React.FC<{track: Track}> = ({track}) => {
  const frame = useFrame();
  const fps = useStore((s) => s.timeline?.format.fps ?? 30);
  const [all, setAll] = useState(true);
  // The picked lines are the captions selected on the timeline (Cmd/Ctrl-click to pick several).
  const multi = useStore((s) => s.multi);
  const lines = useMemo(() => new Set(multi.filter((id) => track.items.some((x) => x.id === id))), [multi, track.items]);
  const setLines = (n: Set<string>) => set({multi: [...n]});
  const caps = useMemo(() => [...track.items].sort((a, b) => a.start - b.start), [track.items]);
  const t = frame / fps;
  const trackStyle = track.style ?? {size: caps[0]?.props.fontSize ?? 64};
  const first = caps.find((c) => lines.has(c.id));
  const shown = all ? trackStyle : first ? first.props.style ?? trackStyle : trackStyle;
  const own = caps.filter((c) => c.props.style).length;

  const change = (fn: (s: Props) => void, k: string) =>
    edit((tl) => {
      const tr = tl.tracks.find((x) => x.id === track.id);
      if (!tr) return;
      if (all) {
        if (!tr.style) tr.style = {size: tr.items[0]?.props.fontSize ?? 64};
        fn(tr.style);
        // Lines with their own look get the same change, so "all" really means all.
        for (const c of tr.items) if (c.props.style) fn(c.props.style);
      } else {
        for (const c of tr.items) {
          if (!lines.has(c.id)) continue;
          if (!c.props.style) c.props.style = structuredClone(tr.style ?? {size: c.props.fontSize ?? 64});
          fn(c.props.style);
        }
      }
    }, `std-${k}`);

  return (
    <div className="cap-panel">
      <Row label="Change">
        <Seg
          value={all ? 'all' : 'picked'}
          options={[
            {v: 'all', label: 'All captions'},
            {v: 'picked', label: `Selected only (${lines.size})`},
          ]}
          onChange={(v) => setAll(v === 'all')}
        />
      </Row>
      {!all ? (
        <>
          <p className="note">Selected captions: {lines.size}. Cmd-click captions on the timeline (Ctrl on Windows) to pick several, or click lines below.</p>
          <div className="cap-list lines">
            {caps.map((c) => (
              <div
                key={c.id}
                className={`cap-line clickable${lines.has(c.id) ? ' picked' : ''}${t >= c.start && t < c.start + c.duration ? ' live' : ''}`}
                onClick={() => {
                  const n = new Set(lines);
                  if (n.has(c.id)) n.delete(c.id);
                  else n.add(c.id);
                  setLines(n);
                }}
              >
                <span className="cap-time">{fmt(c.start).replace(/\.\d$/, '')}</span>
                <span className="cap-text">{c.props.text}</span>
                {c.props.style ? <span className="own" title="Has its own look">●</span> : null}
              </div>
            ))}
          </div>
        </>
      ) : own ? (
        <p className="note">
          {own} line{own > 1 ? 's have' : ' has'} its own look; changes here reach them too.{' '}
          <button
            className="link-btn"
            onClick={() =>
              edit((tl) => {
                const tr = tl.tracks.find((x) => x.id === track.id);
                for (const c of tr?.items ?? []) delete c.props.style;
              })
            }
          >
            Give them the common look again
          </button>
        </p>
      ) : null}
      <Row label="Center" hint="Puts the captions in the middle of the video. When you drag them, they also snap to the middle (hold Alt to stop it).">
        <div className="cap-center">
          <button onClick={() => centerCaptions(track.id, all ? null : [...lines], 'x')}>↔ Middle left-right</button>
          <button onClick={() => centerCaptions(track.id, all ? null : [...lines], 'y')}>↕ Middle of the screen</button>
        </div>
      </Row>
      {all || first ? (
        <CaptionStyleControls
          style={shown}
          change={change}
          bottom={caps[0]?.props.bottom ?? (frameH() < 1920 ? 120 : 680)}
          onReset={
            all && track.style
              ? () =>
                  edit((tl) => {
                    const tr = tl.tracks.find((x) => x.id === track.id);
                    if (tr) tr.style = tr.style?.wordHighlight ? {wordHighlight: tr.style.wordHighlight} : undefined;
                    if (tr && !tr.style) delete tr.style;
                  })
              : undefined
          }
        />
      ) : null}
    </div>
  );
};

// Center buttons. Left-right: no side shift (dx).
// Up-down: the caption on screen now is measured and the captions move so its middle is the video's middle.
const centerCaptions = (trackId: string, ids: string[] | null, how: 'x' | 'y', tried = false): void => {
  let dy = 0;
  if (how === 'y') {
    const o = document.querySelector('.overlay');
    const fr = o?.getBoundingClientRect();
    const b = fr ? measure(document.querySelector(`[data-caption-track="${CSS.escape(trackId)}"]`), fr) : null;
    if (!fr || !b) {
      // No caption on screen at the white line: jump to the first one, then measure it.
      const first = get().timeline?.tracks.find((x) => x.id === trackId)?.items.find((it) => !ids || ids.includes(it.id));
      if (!tried && first) {
        seek(first.start + 0.05);
        setTimeout(() => centerCaptions(trackId, ids, how, true), 450);
        return;
      }
      return alert('Move the white line over a caption first, so the editor can see it.');
    }
    const k = fr.width / frameW();
    dy = frameH() / 2 - (b.y + b.h / 2) / k;
    if (Math.abs(dy) < 1) return;
  }
  edit((tl) => {
    const tr = tl.tracks.find((x) => x.id === trackId);
    if (!tr) return;
    const items = tr.items.filter((it) => !ids || ids.includes(it.id));
    if (how === 'x') {
      for (const it of items) delete it.props.dx;
      return;
    }
    for (const it of items) {
      if (typeof it.props.under === 'number') it.props.under = Math.round(Math.max(0, it.props.under + dy));
      if (typeof it.props.style?.bottom === 'number') it.props.style.bottom = Math.round(Math.max(0, it.props.style.bottom - dy));
    }
    if (!ids) {
      if (!tr.style) tr.style = {size: tr.items[0]?.props.fontSize ?? 64};
      tr.style.bottom = Math.round(Math.max(0, (tr.style.bottom ?? tr.items[0]?.props.bottom ?? (frameH() < 1920 ? 120 : 680)) - dy));
      tr.style.free = true;
    } else
      for (const it of items)
        if (typeof it.props.under !== 'number') {
          it.props.style = {...(it.props.style ?? {}), bottom: Math.round(Math.max(0, (it.props.style?.bottom ?? tr.style?.bottom ?? it.props.bottom ?? 680) - dy)), free: true};
        }
  });
};

// New text for a caption line (the user "open the whole caption transcript and make changes to
// text"). Same number of words: each word keeps its timing and highlight. Otherwise the new words share the
// line's speaking time by length, and highlights stay on the same word positions.
export const retextCaption = (c: Item, text: string) => {
  const parts = text.split(/\s+/).filter(Boolean);
  if (!parts.length) return;
  const old = wordsOf(c);
  if (parts.length === old.length) {
    c.props.words = old.map((w, i) => ({...w, text: parts[i]}));
  } else {
    const a = old[0]?.at ?? 0;
    const b = old[old.length - 1]?.until ?? c.duration;
    const total = parts.reduce((s, p) => s + p.length + 1, 0);
    let pos = 0;
    c.props.words = parts.map((p, i) => {
      const at = round(a + ((b - a) * pos) / total);
      pos += p.length + 1;
      const w: Word = {text: p, at, until: round(b)};
      if (old[i]?.hl) w.hl = old[i].hl;
      return w;
    });
  }
  c.props.text = parts.join(' ');
};

const TranscriptLine: React.FC<{c: Item; live: boolean; onSave: (text: string) => void}> = ({c, live, onSave}) => {
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? String(c.props.text ?? '');
  const commit = () => {
    if (draft !== null && draft.trim() && draft.trim() !== c.props.text) onSave(draft.trim());
    setDraft(null);
  };
  return (
    <div className={`cap-line tr-line${live ? ' live' : ''}`}>
      <button className="cap-time link-btn" title="Go to this line" onClick={() => seek(c.start + 0.01)}>
        {fmt(c.start).replace(/\.\d$/, '')}
      </button>
      <input
        value={value}
        onChange={(e) => setDraft(e.target.value)}
        onFocus={() => seek(c.start + 0.01)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          if (e.key === 'Escape') {
            setDraft(null);
            (e.target as HTMLInputElement).blur();
          }
        }}
      />
    </div>
  );
};

// The whole transcript in one window: every caption line can be retyped, plus find and replace.
export const TranscriptButton: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [find, setFind] = useState('');
  const [repl, setRepl] = useState('');
  const frame = useFrame();
  const fps = useStore((s) => s.timeline?.format.fps ?? 30);
  const timeline = useStore((s) => s.timeline);
  const caps = useMemo(
    () =>
      (timeline?.tracks ?? [])
        .filter((tr) => tr.kind === 'captions')
        .flatMap((tr) => tr.items.map((c) => ({tr, c})))
        .sort((a, b) => a.c.start - b.c.start),
    [timeline],
  );
  const t = frame / fps;
  const re = find ? new RegExp(`\\b${find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi') : null;
  const hits = re ? caps.filter(({c}) => re.test(String(c.props.text ?? ''))).length : 0;
  const save = (trackId: string, id: string, text: string) =>
    edit((tl) => {
      const c = tl.tracks.find((x) => x.id === trackId)?.items.find((x) => x.id === id);
      if (c) retextCaption(c, text);
    });
  const replaceAll = () => {
    if (!re) return;
    edit((tl) => {
      for (const tr of tl.tracks) {
        if (tr.kind !== 'captions') continue;
        for (const c of tr.items) {
          const before = String(c.props.text ?? '');
          const after = before.replace(re, repl);
          if (after !== before) retextCaption(c, after);
        }
      }
    });
  };
  if (!caps.length) return null;
  return (
    <>
      <button className="big-btn tr-open" onClick={() => setOpen(true)}>
        📝 Full transcript (edit the text)
      </button>
      {open ? (
        <div className="modal-bg" onClick={() => setOpen(false)}>
          <div className="modal tr-modal" onClick={(e) => e.stopPropagation()}>
            <button className="close" onClick={() => setOpen(false)}>
              ×
            </button>
            <h2>Transcript</h2>
            <p className="note">Click a line to change its words, then press Enter. Timings stay, so the captions keep following your voice. Click a time to jump there.</p>
            <div className="tr-find">
              <input placeholder="Find (e.g. remotion)" value={find} onChange={(e) => setFind(e.target.value)} />
              <input placeholder="Replace with (e.g. Remotion)" value={repl} onChange={(e) => setRepl(e.target.value)} />
              <button disabled={!hits} onClick={replaceAll}>
                Replace {hits ? `in ${hits} line${hits > 1 ? 's' : ''}` : ''}
              </button>
            </div>
            <div className="cap-list tr-list">
              {caps.map(({tr, c}) => (
                <TranscriptLine key={c.id} c={c} live={t >= c.start && t < c.start + c.duration} onSave={(text) => save(tr.id, c.id, text)} />
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
};
