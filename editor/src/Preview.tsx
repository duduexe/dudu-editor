import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {Player} from '@remotion/player';
import {TimelineComposition} from '../../src/Timeline';
import {timelineSchema, type Timeline} from '../../src/schema';
import {edit, frameH, frameW, get, lead, leadOf, now, player, savePref, seek, set, setFrame, useFrame, usePlatform, useStore} from './store';
import {end, find} from './ops';
import type {Item, Layout, Sel, Track} from './types';
import {fmt} from './ui';
import {actions} from './TimelinePanel';

type Box = {x: number; y: number; w: number; h: number};

// Lights, filters and video effects cover the whole picture: they are picked on the timeline, not on the video.
const isLook = (type?: string) => type === 'relight' || type === 'filter' || type === 'videoFx' || type === 'zoom' || type === 'voiceZone' || type === 'screenTransition';

// Union of the visible pieces inside one graphic (full-frame wrappers are skipped).
// Cover layers never move: no entrance, exit or loop.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const coverStill = (i: any) =>
  i.start < 0
    ? (() => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const {anim, ...rest} = i;
        const p = {...rest.props};
        for (const k of ['animIn', 'animOut', 'animLoop']) if (k in p) p[k] = 'none';
        if (rest.type === 'picture' || rest.type === 'text') p.still = true;
        return {...rest, props: p};
      })()
    : i;

export const measure = (root: Element | null, frame: DOMRect): Box | null => {
  if (!root) return null;
  let u: {l: number; t: number; r: number; b: number} | null = null;
  root.querySelectorAll('*').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    if (r.width >= frame.width * 0.97 && r.height >= frame.height * 0.97) return;
    const tag = el.tagName.toLowerCase();
    const visual = ['img', 'svg', 'canvas', 'video', 'span'].includes(tag);
    // Empty spacer boxes (like the gap that puts a caption under the face) are not part of the picture.
    if (!visual && (el.children.length || !el.textContent?.trim())) {
      const cs = getComputedStyle(el);
      const painted = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || cs.backgroundImage !== 'none' || cs.borderTopStyle !== 'none' || cs.boxShadow !== 'none';
      if (!painted) return;
    }
    if (el.closest('svg') && tag !== 'svg') return;
    const l = Math.max(r.left, frame.left);
    const t = Math.max(r.top, frame.top);
    const rr = Math.min(r.right, frame.right);
    const b = Math.min(r.bottom, frame.bottom);
    if (rr <= l || b <= t) return;
    u = u ? {l: Math.min(u.l, l), t: Math.min(u.t, t), r: Math.max(u.r, rr), b: Math.max(u.b, b)} : {l, t, r: rr, b};
  });
  if (!u) return null;
  const v = u as {l: number; t: number; r: number; b: number};
  return {x: v.l - frame.left, y: v.t - frame.top, w: v.r - v.l, h: v.b - v.t};
};

const sameBox = (a: Box | null, b: Box | null) => (!a && !b) || (!!a && !!b && Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && Math.abs(a.w - b.w) < 0.5 && Math.abs(a.h - b.h) < 0.5);

// Gives the captions layer its own style the first time it is moved, keeping the current size.
const ensureCaptionStyle = (track: Track) => {
  if (!track.style) track.style = {size: track.items[0]?.props.fontSize ?? 64};
  return track.style;
};

export const Preview: React.FC = () => {
  const timeline = useStore((s) => s.timeline);
  const showSafe = useStore((s) => s.showSafe);
  const safeBoth = useStore((s) => s.safeBoth);
  const platform = usePlatform();
  const W = useStore((s) => s.timeline?.format.width ?? 1080);
  const H = useStore((s) => s.timeline?.format.height ?? 1920);
  const wideVideo = W > H;
  const playing = useStore((s) => s.playing);
  const frame = useFrame();
  const wrap = useRef<HTMLDivElement>(null);
  const [fit, setSize] = useState({w: 300, h: 533});
  // Zoom on the video area.
  // Buttons under the video, or pinch on the trackpad / Cmd+scroll over the video; the area scrolls when zoomed.
  const [zoom, setZoom] = useState(1);
  const size = {w: fit.w * zoom, h: fit.h * zoom};
  const anchor = useRef<{rx: number; ry: number; cx: number; cy: number} | null>(null);
  const zoomTo = (z: number, at?: {x: number; y: number}) => {
    const next = Math.round(Math.min(6, Math.max(1, z)) * 100) / 100;
    const pl = wrap.current?.querySelector('.player')?.getBoundingClientRect();
    const st = wrap.current?.getBoundingClientRect();
    if (pl && st) {
      const cx = at?.x ?? st.left + st.width / 2;
      const cy = at?.y ?? st.top + st.height / 2;
      anchor.current = {rx: (cx - pl.left) / pl.width, ry: (cy - pl.top) / pl.height, cx, cy};
    }
    setZoom(next);
  };
  // Keep the spot under the pointer (or the middle) in place while zooming.
  useLayoutEffect(() => {
    const a = anchor.current;
    const el = wrap.current;
    const pl = el?.querySelector('.player')?.getBoundingClientRect();
    anchor.current = null;
    if (!a || !el || !pl) return;
    el.scrollLeft += pl.left + a.rx * pl.width - a.cx;
    el.scrollTop += pl.top + a.ry * pl.height - a.cy;
  }, [zoom]);
  const zoomRef = useRef(zoomTo);
  zoomRef.current = zoomTo;
  const zoomNow = useRef(zoom);
  zoomNow.current = zoom;
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      zoomRef.current(zoomNow.current * Math.exp(-Math.max(-50, Math.min(50, e.deltaY)) * 0.005), {x: e.clientX, y: e.clientY});
    };
    el.addEventListener('wheel', onWheel, {passive: false});
    return () => el.removeEventListener('wheel', onWheel);
  }, [timeline !== null]);
  const lastGood = useRef<Timeline | null>(null);

  const parsed = useMemo(() => {
    if (!timeline) return {ok: null, error: null};
    // The cover block: everything is drawn COVER_LEAD s later so the cover layers (below 0 s) play first.
    const ld = leadOf(timeline);
    const shown = ld ? {...timeline, tracks: timeline.tracks.map((tr) => ({...tr, items: tr.items.map(coverStill).map((i) => ({...i, start: Math.round((i.start + ld) * 1000) / 1000}))}))} : timeline;
    const r = timelineSchema.safeParse({...shown, showSafeZones: showSafe, safeZonesBoth: safeBoth && !wideVideo, platform});
    if (r.success) {
      lastGood.current = r.data;
      return {ok: r.data, error: null};
    }
    const i = r.error.issues[0];
    return {ok: lastGood.current, error: `${i.path.join(' > ')}: ${i.message}`};
  }, [timeline, showSafe, safeBoth, platform]);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      const h = Math.max(200, Math.min(r.height - 8, ((r.width - 8) * H) / W));
      setSize({w: (h * W) / H, h});
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [W, H]);

  const duration = timeline ? Math.max(1, Math.ceil((end(timeline) + leadOf(timeline)) * timeline.format.fps)) : 1;
  const fpsV = timeline?.format.fps ?? 30;

  useEffect(() => {
    const p = player.current;
    if (!p) return;
    const onFrame = (e: {detail: {frame: number}}) => setFrame(e.detail.frame);
    const onPlay = () => set({playing: true});
    const onPause = () => set({playing: false});
    p.addEventListener('frameupdate', onFrame);
    p.addEventListener('play', onPlay);
    p.addEventListener('pause', onPause);
    return () => {
      p.removeEventListener('frameupdate', onFrame);
      p.removeEventListener('play', onPlay);
      p.removeEventListener('pause', onPause);
    };
  }, [parsed.ok !== null]);

  if (!timeline) return <div className="preview" />;
  return (
    <div className="preview">
      {parsed.error ? <div className="banner error">This change is not valid yet, the preview shows the last good version. {parsed.error}</div> : null}
      <div className="stage" ref={wrap} style={{overflow: zoom > 1 ? 'auto' : 'hidden'}}>
        {parsed.ok ? (
          <div className="player" style={{width: size.w, height: size.h, margin: 'auto', flexShrink: 0}}>
            <Player
              ref={player}
              component={TimelineComposition}
              inputProps={parsed.ok}
              durationInFrames={duration}
              compositionWidth={W}
              compositionHeight={H}
              fps={fpsV}
              style={{width: size.w, height: size.h}}
              controls={false}
              clickToPlay={false}
              doubleClickToFullscreen={false}
              spaceKeyToPlayOrPause={false}
              acknowledgeRemotionLicense
            />
            <Overlay k={size.w / W} />
          </div>
        ) : null}
      </div>
      <div className="transport">
        <button title="Back 1 second" onClick={() => seek(now() - 1)}>
          «
        </button>
        <button className="play" title="Play / pause (space)" onClick={() => player.current?.toggle()}>
          {playing ? '❚❚' : '▶'}
        </button>
        <button title="Forward 1 second" onClick={() => seek(Math.min(now() + 1, (duration - 1) / fpsV - lead()))}>
          »
        </button>
        <span className="time">
          {fmt(frame / fpsV)} / {fmt(duration / fpsV - lead())}
        </span>
        <span className="grow" />
        {/* One pill: − 100% + share one rounded frame. */}
        <span
          className="zoom-ctl"
          role="group"
          aria-label="Zoom on the video"
          title="Zoom in on the video to see it from closer. You can also pinch on the trackpad, or hold Cmd and scroll, over the video. Nothing changes in the export."
          style={{display: 'inline-flex', alignItems: 'center', height: 30, padding: 2, gap: 0, borderRadius: 999, background: 'var(--panel2)', border: '1px solid var(--control)'}}
        >
          {[
            {label: '−', title: 'Zoom out', off: zoom <= 1, go: () => zoomTo(zoom / 1.5)},
            {label: `${Math.round(zoom * 100)}%`, title: zoom > 1 ? 'Back to the whole video' : 'Whole video', off: zoom <= 1, go: () => zoomTo(1), wide: true},
            {label: '+', title: 'Zoom in', off: zoom >= 6, go: () => zoomTo(zoom * 1.5)},
          ].map((b) => (
            <button
              key={b.title}
              title={b.title}
              aria-label={b.title}
              disabled={b.off}
              onClick={b.go}
              style={{
                height: 24,
                minHeight: 0,
                minWidth: b.wide ? 48 : 26,
                padding: b.wide ? '0 6px' : 0,
                border: 'none',
                borderRadius: 999,
                background: 'transparent',
                color: 'var(--text)',
                opacity: b.off && !b.wide ? 0.3 : 1,
                fontSize: b.wide ? 12 : 16,
                fontWeight: b.wide ? 600 : 500,
                fontVariantNumeric: 'tabular-nums',
                lineHeight: 1,
                cursor: b.off ? 'default' : 'pointer',
              }}
            >
              {b.label}
            </button>
          ))}
        </span>
        <label className="check" title="A guide only (never exported): shows where the app's buttons and texts cover the video">
          <input type="checkbox" checked={showSafe} onChange={(e) => set({showSafe: e.target.checked})} /> Safe zones
        </label>
        {wideVideo ? <span className="note">YouTube</span> : <select
          value={safeBoth ? 'both' : platform}
          onChange={(e) => {
            const v = e.target.value;
            if (v === 'both') set({safeBoth: true, showSafe: true});
            else set({safeBoth: false, platform: v as 'tiktok' | 'instagram'});
            savePref('dudu-editor-safe-both', v === 'both' ? '1' : '0');
            if (v !== 'both') savePref('dudu-editor-platform', v);
          }}
          title="Which app's safe zones to show (captions you have not moved by hand stay above this app's bottom zone)"
        >
          <option value="instagram">Instagram</option>
          <option value="tiktok">TikTok</option>
        </select>}
      </div>
    </div>
  );
};

type Drag =
  | {mode: 'move'; sel: Sel; sx: number; sy: number; l0: Layout; c0: {x: number; y: number}; others: {sel: Sel; l0: Layout}[]; gid: string}
  | {mode: 'scale'; sel: Sel; cx: number; cy: number; d0: number; l0: Layout; gid: string; px?: number; py?: number; c0?: {x: number; y: number}; others?: {sel: Sel; l0: Layout; c0: {x: number; y: number}}[]}
  | {mode: 'rotate'; sel: Sel; cx: number; cy: number; a0: number; l0: Layout; gid: string}
  | {mode: 'caption'; trackId: string; ids: string[]; one: boolean; sx: number; sy: number; b0: number; top0: number; u0: Record<string, number>; s0: Record<string, number>; x0: Record<string, number>; c0: {x: number; y: number} | null; gid: string}
  | {mode: 'light'; sel: Sel; i: number; sx: number; sy: number; x0: number; y0: number; gid: string}
  | {mode: 'focus'; sel: Sel; sx: number; sy: number; x0: number; y0: number; gid: string}
  | {mode: 'maskpos'; sel: Sel; sx: number; sy: number; x0: number; y0: number; gid: string}
  | {mode: 'masksize' | 'maskrotate'; sel: Sel; gid: string}
  | {mode: 'overmove'; sel: Sel; sx: number; sy: number; x0: number; y0: number; gid: string}
  | {mode: 'overscale'; sel: Sel; cx: number; cy: number; d0: number; w0: number; gid: string};

// Box of a clip shown "Over my video" (props.frame mode overlay), in preview pixels.
const overBox = (item: Item, k: number): Box | null => {
  const fr = item.props.frame;
  if (fr?.mode !== 'overlay') return null;
  const w = fr.width ?? frameW();
  const h = (w * 9) / 16;
  return {x: ((fr.x ?? frameW() / 2) - w / 2) * k, y: ((fr.y ?? frameH() / 2) - h / 2) * k, w: w * k, h: h * k};
};

// Boxes and handles drawn over the video: drag to move, corner to resize, top dot to rotate.
const Overlay: React.FC<{k: number}> = ({k}) => {
  const W = frameW();
  const H = frameH();
  const timeline = useStore((s) => s.timeline);
  const selected = useStore((s) => s.selected);
  const captionScope = useStore((s) => s.captionScope);
  const multiCount = useStore((s) => s.multi.length);
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [guides, setGuides] = useState<{v: boolean; h: boolean}>({v: false, h: false});
  const drag = useRef<Drag | null>(null);
  const f = find(timeline, selected);
  // Action menu on a picked element: hidden while dragging, a second click hides or shows it.
  const [menuOff, setMenuOff] = useState(false);
  const [dragging, setDragging] = useState(false);
  const press = useRef<{x: number; y: number; again: boolean} | null>(null);
  useEffect(() => setMenuOff(false), [selected?.itemId]);

  // Re-measure the selected item on every animation frame (it moves while the video plays).
  useEffect(() => {
    let raf = 0;
    let last: Box | null = null;
    const tick = () => {
      const o = ref.current;
      const s = get().selected;
      const tl = get().timeline;
      const ff = find(tl, s);
      let b: Box | null = null;
      if (o && ff) {
        const fr = o.getBoundingClientRect();
        const playerEl = o.parentElement;
        if (ff.track.kind === 'graphics' && !isLook(ff.item.type)) b = measure(playerEl?.querySelector(`[data-item-id="${CSS.escape(ff.item.id)}"]`) ?? null, fr);
        if (ff.track.kind === 'captions') b = measure(playerEl?.querySelector(`[data-caption-track="${CSS.escape(ff.track.id)}"]`) ?? null, fr);
        if (ff.track.kind === 'video') b = overBox(ff.item, fr.width / frameW());
      }
      if (!sameBox(b, last)) {
        last = b;
        setBox(b);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const layoutOf = (item: Item, b: Box): Layout =>
    item.layout ?? {x: 0, y: 0, scale: 1, rotation: 0, ox: Math.round((b.x + b.w / 2) / k), oy: Math.round((b.y + b.h / 2) / k)};

  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (press.current && !dragging && Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > 3) setDragging(true);
    if (d.mode === 'move') {
      let dx = (e.clientX - d.sx) / k;
      let dy = (e.clientY - d.sy) / k;
      let v = false;
      let h = false;
      if (get().snap && !e.altKey) {
        const cx = d.c0.x + dx;
        const cy = d.c0.y + dy;
        if (Math.abs(cx - W / 2) < 14) {
          dx += W / 2 - cx;
          v = true;
        }
        if (Math.abs(cy - H / 2) < 14) {
          dy += H / 2 - cy;
          h = true;
        }
      }
      setGuides({v, h});
      edit((t) => {
        const ff = find(t, d.sel);
        if (ff) ff.item.layout = {...d.l0, x: Math.round(d.l0.x + dx), y: Math.round(d.l0.y + dy)};
        // The other selected graphics (Select multiple) move by the same amount.
        for (const o of d.others) {
          const fo = find(t, o.sel);
          if (fo) fo.item.layout = {...o.l0, x: Math.round(o.l0.x + dx), y: Math.round(o.l0.y + dy)};
        }
      }, d.gid);
    } else if (d.mode === 'scale') {
      const dist = Math.hypot(e.clientX - d.cx, e.clientY - d.cy);
      const s = Math.min(8, Math.max(0.1, (d.l0.scale * dist) / d.d0));
      if (d.others?.length && d.c0 && d.px !== undefined && d.py !== undefined) {
        // Grouped or picked items: all grow or shrink together around the middle of the whole group.
        const all = [{sel: d.sel, l0: d.l0, c0: d.c0}, ...d.others];
        const lo = Math.max(...all.map((a) => 0.1 / a.l0.scale));
        const hi = Math.min(...all.map((a) => 8 / a.l0.scale));
        const r = Math.min(hi, Math.max(lo, s / d.l0.scale));
        edit((t) => {
          for (const a of all) {
            const fa = find(t, a.sel);
            if (fa) fa.item.layout = {...a.l0, scale: Math.round(a.l0.scale * r * 1000) / 1000, x: Math.round(a.l0.x + (a.c0.x - d.px!) * (r - 1)), y: Math.round(a.l0.y + (a.c0.y - d.py!) * (r - 1))};
          }
        }, d.gid);
        return;
      }
      edit((t) => {
        const ff = find(t, d.sel);
        if (ff) ff.item.layout = {...d.l0, scale: Math.round(s * 1000) / 1000};
      }, d.gid);
    } else if (d.mode === 'rotate') {
      let a = d.l0.rotation + ((Math.atan2(e.clientY - d.cy, e.clientX - d.cx) - d.a0) * 180) / Math.PI;
      if (!e.altKey) for (const snapA of [-180, -90, 0, 90, 180]) if (Math.abs(a - snapA) < 4) a = snapA;
      edit((t) => {
        const ff = find(t, d.sel);
        if (ff) ff.item.layout = {...d.l0, rotation: Math.round(a * 10) / 10};
      }, d.gid);
    } else if (d.mode === 'caption') {
      // Captions placed under the face carry their own height (`under`), so those move with it;
      // the others follow the layer's bottom. "This caption only" moves just the selected one.
      let dy = (e.clientY - d.sy) / k;
      let dxs = Math.round((e.clientX - d.sx) / k);
      // Help to center the captions: near the middle of the video they snap to it and a guide line shows.
      let v = false;
      let h = false;
      if (d.c0 && get().snap && !e.altKey) {
        const cx = d.c0.x + dxs;
        const cy = d.c0.y + dy;
        if (Math.abs(cx - W / 2) < 18) {
          dxs = Math.round(dxs + W / 2 - cx);
          v = true;
        }
        if (Math.abs(cy - H / 2) < 18) {
          dy += H / 2 - cy;
          h = true;
        }
      }
      setGuides({v, h});
      const clampU = (u: number) => Math.round(Math.max(0, Math.min(H - 200, u)));
      edit((t) => {
        const tr = t.tracks.find((x) => x.id === d.trackId);
        if (!tr) return;
        if (d.one) {
          for (const it of tr.items)
            if (d.ids.includes(it.id)) {
              it.props.under = clampU((d.u0[it.id] ?? d.top0) + dy);
              it.props.free = true;
              it.props.dx = (d.x0[it.id] ?? 0) + dxs;
            }
          return;
        }
        for (const it of tr.items) {
          it.props.dx = (d.x0[it.id] ?? 0) + dxs;
          if (d.u0[it.id] !== undefined) it.props.under = clampU(d.u0[it.id] + dy);
          if (d.s0[it.id] !== undefined) it.props.style.bottom = Math.round(Math.max(0, Math.min(H - 100, d.s0[it.id] - dy)));
        }
        ensureCaptionStyle(tr).bottom = Math.round(Math.max(0, Math.min(H - 100, d.b0 - dy)));
        // Moved by hand: allowed below the app's safe zone (the safe zone guide shows where it is).
        tr.style!.free = true;
        for (const it of tr.items) if (it.props.style) it.props.style.free = true;
      }, d.gid);
    } else if (d.mode === 'overmove') {
      // "Over my video" clip: moves its box; snaps to the middle like graphics.
      let x = d.x0 + (e.clientX - d.sx) / k;
      let y = d.y0 + (e.clientY - d.sy) / k;
      const v = get().snap && !e.altKey && Math.abs(x - W / 2) < 14;
      const h = get().snap && !e.altKey && Math.abs(y - H / 2) < 14;
      if (v) x = W / 2;
      if (h) y = H / 2;
      setGuides({v, h});
      edit((t) => {
        const ff = find(t, d.sel);
        if (ff?.item.props.frame) Object.assign(ff.item.props.frame, {x: Math.round(x), y: Math.round(y)});
      }, d.gid);
    } else if (d.mode === 'overscale') {
      const dist = Math.hypot(e.clientX - d.cx, e.clientY - d.cy);
      edit((t) => {
        const ff = find(t, d.sel);
        if (ff?.item.props.frame) ff.item.props.frame.width = Math.round(Math.min(W * 3, Math.max(120, (d.w0 * dist) / d.d0)));
      }, d.gid);
    } else if (d.mode === 'maskpos') {
      edit((t) => {
        const ff = find(t, d.sel);
        if (!ff?.item.props.mask) return;
        ff.item.props.mask.x = Math.round(d.x0 + (e.clientX - d.sx) / k);
        ff.item.props.mask.y = Math.round(d.y0 + (e.clientY - d.sy) / k);
      }, d.gid);
    } else if (d.mode === 'masksize' || d.mode === 'maskrotate') {
      // The mask stays centred: its corners set the size, the top dot the angle.
      const fr = ref.current!.getBoundingClientRect();
      const px = (e.clientX - fr.left) / k;
      const py = (e.clientY - fr.top) / k;
      edit((t) => {
        const ff = find(t, d.sel);
        const m = ff?.item.props.mask;
        if (!m) return;
        const dx = px - m.x;
        const dy = py - m.y;
        if (d.mode === 'maskrotate') {
          let a = (Math.atan2(dx, -dy) * 180) / Math.PI;
          if (!e.altKey) for (const snapA of [-180, -90, 0, 90, 180]) if (Math.abs(a - snapA) < 4) a = snapA;
          m.rotation = Math.round(a);
          return;
        }
        const r = ((m.rotation ?? 0) * Math.PI) / 180;
        m.w = Math.max(20, Math.round(2 * Math.abs(dx * Math.cos(r) + dy * Math.sin(r))));
        m.h = Math.max(20, Math.round(2 * Math.abs(-dx * Math.sin(r) + dy * Math.cos(r))));
      }, d.gid);
    } else if (d.mode === 'focus') {
      edit((t) => {
        const ff = find(t, d.sel);
        if (!ff) return;
        ff.item.props.x = Math.round(Math.max(0, Math.min(W, d.x0 + (e.clientX - d.sx) / k)));
        ff.item.props.y = Math.round(Math.max(0, Math.min(H, d.y0 + (e.clientY - d.sy) / k)));
      }, d.gid);
    } else if (d.mode === 'light') {
      edit((t) => {
        const ff = find(t, d.sel);
        const l = ff?.item.props.lights?.[d.i];
        if (l) {
          l.x = Math.round(d.x0 + (e.clientX - d.sx) / k);
          l.y = Math.round(d.y0 + (e.clientY - d.sy) / k);
        }
      }, d.gid);
    }
  };
  const onUp = (e: React.PointerEvent) => {
    const p = press.current;
    if (p?.again && Math.hypot(e.clientX - p.x, e.clientY - p.y) <= 3) setMenuOff((v) => !v);
    press.current = null;
    setDragging(false);
    drag.current = null;
    setGuides({v: false, h: false});
  };

  const startCaption = (e: React.PointerEvent, tr: Track, it: Item, b: Box | null) => {
    const u0: Record<string, number> = {};
    const s0: Record<string, number> = {};
    const x0: Record<string, number> = {};
    for (const x of tr.items) {
      x0[x.id] = x.props.dx ?? 0;
      if (typeof x.props.under === 'number') u0[x.id] = x.props.under;
      if (typeof x.props.style?.bottom === 'number') s0[x.id] = x.props.style.bottom;
    }
    const b0 = tr.style?.bottom ?? it.props.bottom ?? 680;
    const ids = [...new Set([it.id, ...get().multi.filter((id) => tr.items.some((x) => x.id === id))])];
    // Several captions selected (Select multiple / Cmd-click): the drag moves just those.
    drag.current = {mode: 'caption', trackId: tr.id, ids, one: get().captionScope === 'one' || ids.length > 1, sx: e.clientX, sy: e.clientY, b0, top0: b ? b.y / k : H / 2, u0, s0, x0, c0: b ? {x: (b.x + b.w / 2) / k, y: (b.y + b.h / 2) / k} : null, gid: `cap-${Date.now()}`};
    ref.current?.setPointerCapture(e.pointerId);
  };

  const startMove = (e: React.PointerEvent, sel: Sel, item: Item, b: Box) => {
    const l0 = layoutOf(item, b);
    const others: {sel: Sel; l0: Layout}[] = [];
    const tl = get().timeline;
    const o = ref.current;
    if (tl && o && get().multi.includes(item.id))
      for (const tr of tl.tracks)
        for (const it of tr.items) {
          if (it.id === item.id || !get().multi.includes(it.id) || tr.kind !== 'graphics') continue;
          const bb = measure(o.parentElement?.querySelector(`[data-item-id="${CSS.escape(it.id)}"]`) ?? null, o.getBoundingClientRect());
          others.push({sel: {trackId: tr.id, itemId: it.id}, l0: it.layout ?? (bb ? layoutOf(it, bb) : {x: 0, y: 0, scale: 1, rotation: 0, ox: frameW() / 2, oy: frameH() / 2})});
        }
    drag.current = {mode: 'move', sel, sx: e.clientX, sy: e.clientY, l0, c0: {x: (b.x + b.w / 2) / k, y: (b.y + b.h / 2) / k}, others, gid: `move-${Date.now()}`};
    ref.current?.setPointerCapture(e.pointerId);
  };

  const startOver = (e: React.PointerEvent, sel: Sel, item: Item) => {
    const fr = item.props.frame;
    drag.current = {mode: 'overmove', sel, sx: e.clientX, sy: e.clientY, x0: fr.x ?? W / 2, y0: fr.y ?? H / 2, gid: `over-${Date.now()}`};
    ref.current?.setPointerCapture(e.pointerId);
  };

  // Click on the video: pick the top graphic under the pointer, else the captions, else nothing.
  const onDown = (e: React.PointerEvent) => {
    const o = ref.current;
    const tl = get().timeline;
    if (!o || !tl || e.button !== 0) return;
    const fr = o.getBoundingClientRect();
    const px = e.clientX - fr.left;
    const py = e.clientY - fr.top;
    const t = now();
    const inside = (b: Box | null) => b && px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h;
    for (const tr of [...tl.tracks].reverse()) {
      if (tr.hidden) continue;
      if (tr.kind === 'captions') {
        const b = measure(o.parentElement?.querySelector(`[data-caption-track="${CSS.escape(tr.id)}"]`) ?? null, fr);
        const it = tr.items.find((i) => t >= i.start && t < i.start + i.duration);
        if (it && inside(b)) {
          set({selected: {trackId: tr.id, itemId: it.id}, multi: get().multi.includes(it.id) ? get().multi : [it.id]});
          startCaption(e, tr, it, b);
          return;
        }
      }
      if (tr.kind === 'video') {
        const it = [...tr.items].reverse().find((i) => t >= i.start && t < i.start + i.duration && i.props.frame?.mode === 'overlay');
        const b = it ? overBox(it, k) : null;
        if (it && b && inside(b)) {
          const sel = {trackId: tr.id, itemId: it.id};
          set({selected: sel});
          startOver(e, sel, it);
          return;
        }
        continue;
      }
      if (tr.kind !== 'graphics') continue;
      for (const it of [...tr.items].reverse()) {
        if (isLook(it.type) || t < it.start || t >= it.start + it.duration) continue;
        const b = measure(o.parentElement?.querySelector(`[data-item-id="${CSS.escape(it.id)}"]`) ?? null, fr);
        if (inside(b) && b) {
          const sel = {trackId: tr.id, itemId: it.id};
          // A grouped item picks its whole group, so moving and resizing work on all of it.
          const gm = it.group ? tl.tracks.flatMap((x) => x.items.filter((i) => i.group === it.group).map((i) => i.id)) : null;
          // Cmd/Ctrl/Shift-click adds the item (and its group) to the picked set, or takes it out again.
          if (e.metaKey || e.ctrlKey || e.shiftKey) {
            const cur = get().multi.length ? get().multi : get().selected ? [get().selected!.itemId] : [];
            const ids = gm ?? [it.id];
            const next = cur.includes(it.id) ? cur.filter((x) => !ids.includes(x)) : [...cur, ...ids.filter((x) => !cur.includes(x))];
            set({selected: sel, multi: next});
            return;
          }
          set({selected: sel, ...(gm ? {multi: gm} : {})});
          startMove(e, sel, it, b);
          return;
        }
      }
    }
    set({selected: null});
  };

  const isOver = f?.track.kind === 'video' && f.item.props.frame?.mode === 'overlay';
  const showBox = f && box && (f.track.kind === 'graphics' || f.track.kind === 'captions' || isOver);
  const isCaption = f?.track.kind === 'captions';
  // Background tab: drawing the areas to keep (or hide) by hand, and the dot that moves a shape mask.
  const drawMask = useStore((s) => s.drawMask);
  const [stroke, setStroke] = useState<[number, number][] | null>(null);
  const clipMask = f?.track.kind === 'video' ? (f.item.props.mask as {shape: string; x: number; y: number; w: number; h: number; rotation?: number; paths?: [number, number][][]} | undefined) : undefined;
  const drawingOn = drawMask && f?.track.kind === 'video';
  const at = (e: React.PointerEvent): [number, number] => {
    const fr = ref.current!.getBoundingClientRect();
    return [Math.round((e.clientX - fr.left) / k), Math.round((e.clientY - fr.top) / k)];
  };
  const lights = f?.item.type === 'relight' ? (f.item.props.lights as {x: number; y: number; color: string; radius: number}[]) ?? [] : [];

  return (
    <div
      className="overlay"
      ref={ref}
      onPointerDown={(e) => {
        press.current = {x: e.clientX, y: e.clientY, again: false};
        onDown(e);
      }}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      {showBox && f && !isCaption && !menuOff && !dragging ? (
        <div className="el-menu" style={{left: Math.max(0, box.x - 4), top: box.y > 44 ? box.y - 40 : box.y + box.h + 8}} onPointerDown={(e) => e.stopPropagation()}>
          <button title="Copy (then Paste at the white line)" onClick={actions.copy}>
            Copy
          </button>
          <button title="Duplicate" onClick={actions.duplicate}>
            Duplicate
          </button>
          {isOver ? null : (
            <>
              <button title="Bring to front" onClick={() => actions.layer('front')}>
                Front
              </button>
              <button title="Send to back" onClick={() => actions.layer('back')}>
                Back
              </button>
            </>
          )}
          <button className="danger" title="Delete" onClick={actions.remove}>
            Delete
          </button>
        </div>
      ) : null}
      {guides.v ? <div className="guide v" style={{left: (W / 2) * k}} /> : null}
      {guides.h ? <div className="guide h" style={{top: (H / 2) * k}} /> : null}
      {showBox && f ? (
        <div
          className={`selbox${isCaption ? ' caption' : ''}`}
          style={{left: box.x - 4, top: box.y - 4, width: box.w + 8, height: box.h + 8, transform: !isCaption && f.item.layout?.rotation ? undefined : undefined}}
          onPointerDown={(e) => {
            e.stopPropagation();
            press.current = {x: e.clientX, y: e.clientY, again: true};
            if (isCaption) startCaption(e, f.track, f.item, box);
            else if (isOver) startOver(e, selected, f.item);
            else startMove(e, selected, f.item, box);
          }}
        >
          {isCaption ? (
            <span className="tag scope" onPointerDown={(e) => e.stopPropagation()}>
              Drag to move:
              <button className={captionScope === 'all' ? 'on' : ''} onClick={() => set({captionScope: 'all'})}>All captions</button>
              <button className={captionScope === 'one' ? 'on' : ''} onClick={() => set({captionScope: 'one'})}>{multiCount > 1 ? `Selected captions (${multiCount})` : 'This caption only'}</button>
            </span>
          ) : (
            <>
              {(['nw', 'ne', 'sw', 'se'] as const).map((c) => (
                <span
                  key={c}
                  className={`handle ${c}`}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const fr = ref.current!.getBoundingClientRect();
                    const cx = fr.left + box.x + box.w / 2;
                    const cy = fr.top + box.y + box.h / 2;
                    const d0 = Math.max(4, Math.hypot(e.clientX - cx, e.clientY - cy));
                    if (isOver) {
                      drag.current = {mode: 'overscale', sel: selected, cx, cy, d0, w0: f.item.props.frame.width ?? W, gid: `overscale-${Date.now()}`};
                    } else {
                      // Several graphics picked (Select multiple or a Cmd+G group): the corner resizes them all together.
                      const tl = get().timeline;
                      const members: {sel: Sel; l0: Layout; c0: {x: number; y: number}; b: Box}[] = [];
                      if (tl && get().multi.includes(f.item.id))
                        for (const tr of tl.tracks)
                          for (const it of tr.items) {
                            if (it.id === f.item.id || !get().multi.includes(it.id) || tr.kind !== 'graphics') continue;
                            const bb = measure(ref.current!.parentElement?.querySelector(`[data-item-id="${CSS.escape(it.id)}"]`) ?? null, fr);
                            if (bb) members.push({sel: {trackId: tr.id, itemId: it.id}, l0: layoutOf(it, bb), c0: {x: (bb.x + bb.w / 2) / k, y: (bb.y + bb.h / 2) / k}, b: bb});
                          }
                      const base = {mode: 'scale' as const, sel: selected, cx, cy, d0, l0: layoutOf(f.item, box), gid: `scale-${Date.now()}`};
                      if (members.length) {
                        const boxes = [box, ...members.map((m) => m.b)];
                        const px = (Math.min(...boxes.map((b) => b.x)) + Math.max(...boxes.map((b) => b.x + b.w))) / 2 / k;
                        const py = (Math.min(...boxes.map((b) => b.y)) + Math.max(...boxes.map((b) => b.y + b.h))) / 2 / k;
                        const pcx = fr.left + px * k;
                        const pcy = fr.top + py * k;
                        drag.current = {...base, cx: pcx, cy: pcy, d0: Math.max(4, Math.hypot(e.clientX - pcx, e.clientY - pcy)), px, py, c0: {x: (box.x + box.w / 2) / k, y: (box.y + box.h / 2) / k}, others: members.map(({sel, l0, c0}) => ({sel, l0, c0}))};
                      } else drag.current = base;
                    }
                    ref.current?.setPointerCapture(e.pointerId);
                  }}
                />
              ))}
              {isOver ? null : <span
                className="handle rot"
                title="Rotate"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  const fr = ref.current!.getBoundingClientRect();
                  const cx = fr.left + box.x + box.w / 2;
                  const cy = fr.top + box.y + box.h / 2;
                  drag.current = {mode: 'rotate', sel: selected, cx, cy, a0: Math.atan2(e.clientY - cy, e.clientX - cx), l0: layoutOf(f.item, box), gid: `rot-${Date.now()}`};
                  ref.current?.setPointerCapture(e.pointerId);
                }}
              />}
            </>
          )}
        </div>
      ) : null}
      {lights.map((l, i) => (
        <React.Fragment key={i}>
          <div className="light-ring" style={{left: l.x * k - l.radius * k, top: l.y * k - l.radius * k, width: l.radius * 2 * k, height: l.radius * 2 * k}} />
          <div
            className="light-dot"
            title="Drag to move this light"
            style={{left: l.x * k - 14, top: l.y * k - 14, background: l.color}}
            onPointerDown={(e) => {
              e.stopPropagation();
              drag.current = {mode: 'light', sel: selected, i, sx: e.clientX, sy: e.clientY, x0: l.x, y0: l.y, gid: `light-${Date.now()}`};
              ref.current?.setPointerCapture(e.pointerId);
            }}
          >
            {i + 1}
          </div>
        </React.Fragment>
      ))}
      {f?.item.type === 'zoom' ? (
        <div
          className="zoom-dot"
          title="Drag onto your face: the zoom goes towards this point"
          style={{left: (f.item.props.x ?? frameW() / 2) * k - 16, top: (f.item.props.y ?? 760) * k - 16}}
          onPointerDown={(e) => {
            e.stopPropagation();
            drag.current = {mode: 'focus', sel: selected, sx: e.clientX, sy: e.clientY, x0: f.item.props.x ?? frameW() / 2, y0: f.item.props.y ?? 760, gid: `focus-${Date.now()}`};
            ref.current?.setPointerCapture(e.pointerId);
          }}
        >
          ⊕
        </div>
      ) : null}
      {clipMask && clipMask.shape !== 'draw' && !drawingOn ? (
        <>
          {/* the user handles on the video. A line or band runs across the whole frame, so it only gets what applies. */}
          {['circle', 'rect', 'heart', 'star'].includes(clipMask.shape) ? (
            <div
              className="mask-frame"
              style={{left: (clipMask.x - clipMask.w / 2) * k, top: (clipMask.y - clipMask.h / 2) * k, width: clipMask.w * k, height: clipMask.h * k, transform: `rotate(${clipMask.rotation ?? 0}deg)`}}
            >
              {['nw', 'ne', 'sw', 'se'].map((c) => (
                <span
                  key={c}
                  className={`mask-handle ${c}`}
                  title="Drag to change the size of the mask"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    drag.current = {mode: 'masksize', sel: selected, gid: `mask-${Date.now()}`};
                    ref.current?.setPointerCapture(e.pointerId);
                  }}
                />
              ))}
            </div>
          ) : null}
          {(() => {
            const r = ((clipMask.rotation ?? 0) * Math.PI) / 180;
            const reach = (clipMask.shape === 'linear' ? 0 : clipMask.h / 2) * k + 34;
            return (
              <span
                className="mask-handle rotate"
                title="Drag to turn the mask"
                style={{left: clipMask.x * k + Math.sin(r) * reach, top: clipMask.y * k - Math.cos(r) * reach}}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  drag.current = {mode: 'maskrotate', sel: selected, gid: `mask-${Date.now()}`};
                  ref.current?.setPointerCapture(e.pointerId);
                }}
              />
            );
          })()}
        <div
          className="zoom-dot mask-dot"
          title="Drag to move the mask"
          style={{left: clipMask.x * k - 16, top: clipMask.y * k - 16}}
          onPointerDown={(e) => {
            e.stopPropagation();
            drag.current = {mode: 'maskpos', sel: selected, sx: e.clientX, sy: e.clientY, x0: clipMask.x, y0: clipMask.y, gid: `mask-${Date.now()}`};
            ref.current?.setPointerCapture(e.pointerId);
          }}
        >
          ✥
        </div>
        </>
      ) : null}
      {drawingOn ? (
        <svg
          className="draw-layer"
          viewBox={`0 0 ${W} ${H}`}
          onPointerDown={(e) => {
            e.stopPropagation();
            (e.target as Element).setPointerCapture(e.pointerId);
            setStroke([at(e)]);
          }}
          onPointerMove={(e) => {
            if (!stroke) return;
            const p = at(e);
            const q = stroke[stroke.length - 1];
            if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 8) setStroke([...stroke, p]);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            if (stroke && stroke.length > 2)
              edit((t) => {
                const ff = find(t, selected);
                if (!ff) return;
                const m = ff.item.props.mask ?? {shape: 'draw', x: frameW() / 2, y: frameH() / 2, w: 700, h: 700, rotation: 0, radius: 0, feather: 8, invert: false, paths: []};
                ff.item.props.mask = {...m, shape: 'draw', paths: [...(m.paths ?? []), stroke]};
              });
            setStroke(null);
          }}
        >
          {(clipMask?.shape === 'draw' ? clipMask.paths ?? [] : []).map((p, i) => (
            <path key={i} d={`M${p.map((x) => x.join(' ')).join(' L')} Z`} className="draw-area" />
          ))}
          {stroke ? <path d={`M${stroke.map((x) => x.join(' ')).join(' L')}`} className="draw-stroke" /> : null}
        </svg>
      ) : null}
      {drawingOn ? <div className="hint">Draw around what you want to keep: press, drag all the way round, release. Draw again to add another area.</div> : null}
      {f && f.track.kind === 'graphics' && !isLook(f.item.type) && !box ? <div className="hint">Move the white line over this item to drag it on the video.</div> : null}
    </div>
  );
};
