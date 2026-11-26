import React, {useState} from 'react';
import {api, edit, frameH, frameW, get, now, refreshMedia, set, useFrame, useStore} from './store';
import {find, label, videoAt} from './ops';
import {DestPicker, getDest, reloadRequests, useRequests} from './AskClaude';
import {RequestStatus} from './Workflow';
import {upload} from './Library';
import {Row, Slider, Toggle, fmt} from './ui';
import type {Item, Props, Sel} from './types';

// Background tools in one place: green screen, shapes (masks), drawing by hand,
// and asking Claude to remove or replace the background with AI (with a picture they uploads).
// All of them act on one video clip: the selected one, else the one under the white line.
const useTarget = (): {sel: Sel; item: Item | null} => {
  const timeline = useStore((s) => s.timeline);
  const selected = useStore((s) => s.selected);
  useFrame();
  const f = find(timeline, selected);
  const t = now() + 0.001;
  const sel = f && f.track.kind === 'video' ? selected : timeline ? videoAt(timeline, t) : null;
  const ff = find(timeline, sel);
  return {sel, item: ff ? (ff.item as Item) : null};
};

const upClip = (sel: Sel, fn: (p: Props) => void, key: string) =>
  edit((t) => {
    const f = find(t, sel);
    if (f) fn(f.item.props);
  }, `bg-${key}-${sel?.itemId}`);

const shapes: [string, string][] = [
  ['circle', '◯ Circle'],
  ['rect', '▭ Rectangle'],
  ['linear', '⟋ Split'],
  ['band', '☰ Band'],
  ['heart', '♡ Heart'],
  ['star', '☆ Star'],
];

export const BackgroundTab: React.FC = () => {
  const {sel, item} = useTarget();
  const drawing = useStore((s) => s.drawMask);
  const requests = useRequests();
  const [pic, setPic] = useState('');
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const [whole, setWhole] = useState(true);
  if (!item || !sel)
    return (
      <div>
        <h3 className="lib-h">Background</h3>
        <p className="note">Select a video clip on the timeline (or put the white line over your video) to change its background.</p>
      </div>
    );
  const p = item.props;
  const key = p.key;
  const mask = p.mask;
  const lastAi = [...requests].reverse().find((r) => r.kind === 'background' && r.targetId === item.id);
  const setMask = (patch: Props) => upClip(sel, (x) => void (x.mask = {x: frameW() / 2, y: (860 * frameH()) / 1920, w: 760, h: 760, rotation: 0, radius: 40, feather: 20, invert: false, paths: [], ...x.mask, ...patch}), 'mask');
  return (
    <div className="bg-tab">

      <h3 className="lib-h">1. Green screen</h3>
      <p className="note">Filmed in front of a green (or blue) screen? This removes it perfectly, with no AI. Best quality.</p>
      <Row label="Remove it">
        <Toggle value={!!key} onChange={(v) => upClip(sel, (x) => (v ? (x.key = {color: 'green', amount: 5, edge: 1, spill: 0.6}) : delete x.key), 'key')} />
      </Row>
      {key ? (
        <>
          <div className="seg wide">
            {(['green', 'blue'] as const).map((c) => (
              <button key={c} className={key.color === c ? 'on' : ''} onClick={() => upClip(sel, (x) => void (x.key.color = c), 'kc')}>
                {c === 'green' ? 'Green screen' : 'Blue screen'}
              </button>
            ))}
          </div>
          <Row label="Strength" hint="Raise it if some of the screen is still visible">
            <Slider value={key.amount} min={1} max={12} step={0.5} onChange={(v) => upClip(sel, (x) => void (x.key.amount = v), 'ka')} />
          </Row>
          <Row label="Keep edges" hint="Higher keeps more hair; lower removes more screen">
            <Slider value={key.edge} min={-1} max={2} step={0.05} onChange={(v) => upClip(sel, (x) => void (x.key.edge = v), 'ke')} />
          </Row>
          <Row label="Remove green glow" hint="Takes away the green reflection on skin and hair, other colours stay as they are">
            <Slider value={key.spill} min={0} max={1} step={0.05} onChange={(v) => upClip(sel, (x) => void (x.key.spill = v), 'ks')} />
          </Row>
        </>
      ) : null}

      <h3 className="lib-h">2. Shapes (masks)</h3>
      <p className="note">Show only the part of the clip inside a shape. Fine-tune size, position and soft edge on the right.</p>
      <div className="chips">
        <button className={!mask ? 'on' : ''} onClick={() => upClip(sel, (x) => void delete x.mask, 'mask')}>
          None
        </button>
        {shapes.map(([k, l]) => (
          <button
            key={k}
            className={mask?.shape === k ? 'on' : ''}
            onClick={() => {
              setMask({shape: k, h: k === 'band' ? 600 : (mask?.h ?? 760)});
              set({selected: sel});
            }}
          >
            {l}
          </button>
        ))}
      </div>

      <h3 className="lib-h">3. Draw by hand</h3>
      <p className="note">Draw around what you want to keep (you, an object…) directly on the video. You can draw several areas. Everything outside disappears.</p>
      <div className="req-btns">
        <button
          className={drawing ? 'big-btn' : ''}
          onClick={() => {
            if (mask?.shape !== 'draw') setMask({shape: 'draw', paths: mask?.shape === 'draw' ? mask.paths : [], feather: 8});
            set({drawMask: !drawing, selected: sel});
          }}
        >
          {drawing ? '✓ Done drawing' : '✎ Draw on the video'}
        </button>
        {mask?.shape === 'draw' && mask.paths?.length ? (
          <>
            <button onClick={() => upClip(sel, (x) => void x.mask.paths.pop(), 'undo-draw')}>Remove last area</button>
            <button onClick={() => upClip(sel, (x) => void (x.mask.paths = []), 'clear-draw')}>Clear</button>
          </>
        ) : null}
      </div>
      {mask?.shape === 'draw' ? (
        <>
          <Row label="Hide instead" hint="Hide what you draw and keep the rest">
            <Toggle value={!!mask.invert} onChange={(v) => setMask({invert: v})} />
          </Row>
          <Row label="Soft edge">
            <Slider value={mask.feather ?? 8} min={0} max={120} onChange={(v) => setMask({feather: v})} unit="px" />
          </Row>
          <p className="note">The drawing stays in the same place for the whole clip, so it works best when you don’t move much.</p>
        </>
      ) : null}

      <h3 className="lib-h">4. AI: remove or replace the background</h3>
      <p className="note">Claude cuts you out of the video with AI and puts your picture behind you (or nothing, to keep the layers below). Works without a green screen, but edges are less clean.</p>
      <label className="upload-btn">
        {busy || (pic ? '✓ Picture added: change it' : '+ New background picture (optional)')}
        <input
          type="file"
          accept="image/*,video/*"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            setBusy(`Adding ${f.name}…`);
            try {
              const m = await upload(f, () => undefined);
              setPic(m.src);
              await refreshMedia();
            } catch (err) {
              alert(String(err));
            }
            setBusy('');
          }}
        />
      </label>
      {pic ? <img className="bg-pic" src={`/${pic}`} /> : null}
      <Row label="Whole clip">
        <Toggle value={whole} onChange={setWhole} label={whole ? 'Yes' : `Only ${fmt(item.start)} → ${fmt(Math.min(item.start + item.duration, now() + 3))}`} />
      </Row>
      <textarea className="wf-text" rows={2} placeholder="Anything else? (for example: keep my desk, blur the picture a little)" value={note} onChange={(e) => setNote(e.target.value)} />
      <DestPicker />
      <button
        className="big-btn"
        disabled={!!busy}
        onClick={async () => {
          const start = whole ? item.start : Math.max(item.start, now());
          const end = whole ? item.start + item.duration : Math.min(item.start + item.duration, now() + 3);
          await api('/api/requests', {
            method: 'POST',
            body: JSON.stringify({name: get().name, kind: 'background', mode: getDest() === 'project' ? 'manual' : 'auto', start, end, targetId: item.id, targetLabel: label({id: '', kind: 'video', items: []}, item), image: pic, description: note}),
          });
          await reloadRequests();
          setNote('');
        }}
      >
        ✨ Send to Claude
      </button>
      <RequestStatus r={lastAi} />
    </div>
  );
};
