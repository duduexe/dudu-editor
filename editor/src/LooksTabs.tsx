import React, {useContext, useEffect, useRef, useState} from 'react';
import {animCombo, animCss, animIn, animLongLength, animLook, animOut, type Anim} from '../../src/clipAnim';
import {AnimFx} from '../../src/animFx';
import {filterGroups, filterPresets, gradeOf} from '../../src/looks';
import {GradeSvg} from '../../src/graphics/Filter';
import {videoFxList} from '../../src/graphics/VideoFx';
import {edit, get, now, set, useStore} from './store';
import {find, label, screenName, videoAt} from './ops';
import {inFor} from '../../src/graphics/ScreenTransition';
import {dropAt} from './TimelinePanel';
import type {Drop, Item, Sel} from './types';
import {removePreset, usePresets} from './presets';
import {demoStill} from './demo';
import {videoAnimEffects} from '../../src/graphics/ReelEffect';
import {fmt} from './ui';
import {AutoPlay, FxHover} from './hoverPlay';

// A small still of the project's video (1.5 s in), used as the picture on filter and effect tiles.
let stillCache: {src: string; url: string} | null = null;
export const useStill = () => {
  const src = useStore((s) => s.timeline?.tracks.find((t) => t.kind === 'video')?.items[0]?.props.src as string | undefined);
  const [url, setUrl] = useState<string | null>(stillCache && stillCache.src === src ? stillCache.url : null);
  useEffect(() => {
    if (!src || (stillCache && stillCache.src === src)) return;
    const v = document.createElement('video');
    v.muted = true;
    v.preload = 'auto';
    v.src = `/${src}`;
    const grab = () => {
      const c = document.createElement('canvas');
      c.width = 216;
      c.height = 384;
      c.getContext('2d')?.drawImage(v, 0, 0, c.width, c.height);
      stillCache = {src, url: c.toDataURL('image/jpeg', 0.85)};
      setUrl(stillCache.url);
      v.removeAttribute('src');
    };
    v.addEventListener('loadeddata', () => (v.currentTime = Math.min(1.5, (v.duration || 2) / 2)), {once: true});
    v.addEventListener('seeked', grab, {once: true});
  }, [src]);
  return url;
};

// `at` = where + puts it (default: at the white line).
const Tile: React.FC<{drop: Drop; children: React.ReactNode; title?: string; at?: () => number}> = ({drop, children, title, at}) => (
  <div
    className="tile"
    draggable
    title={title ?? `${drop.label}: drag onto the timeline, or click + to add it at the white line`}
    onDragStart={(e) => {
      e.dataTransfer.setData('application/x-dudu', JSON.stringify(drop));
      e.dataTransfer.effectAllowed = 'copy';
    }}
  >
    {children}
    <button
      className="add"
      title="Add at the white line"
      onClick={(e) => {
        e.stopPropagation();
        dropAt(drop, at ? at() : now()).catch((err) => alert(String(err)));
      }}
    >
      +
    </button>
  </div>
);

// ---------- Filters ----------

export const filterDrop = (preset: string, labelText: string): Drop => ({
  kind: 'graphics',
  lane: 'filters',
  label: labelText,
  item: {type: 'filter', duration: 9999, props: {preset, intensity: 80, adjust: {}, fade: 0.2}},
});

export const FilterThumb: React.FC<{preset: string; still: string | null; adjust?: Record<string, number>}> = ({preset, still, adjust}) => {
  const id = `thumb-${preset}`;
  const grade = gradeOf({preset, intensity: 100, adjust: (adjust ?? {}) as never});
  return (
    <div className="thumb filter-thumb">
      <GradeSvg id={id} grade={grade} />
      {still ? <img src={still} style={{filter: `url(#${id})`}} /> : null}
      {grade.vignette > 0 ? <div className="thumb-vignette" style={{opacity: grade.vignette}} /> : null}
    </div>
  );
};

export const FiltersTab: React.FC = () => {
  const still = demoStill;
  const mine = usePresets().filters;
  const [group, setGroup] = useState(mine.length ? 'Mine' : 'Movies');
  const list = Object.entries(filterPresets).filter(([, p]) => p.group === group);
  return (
    <div>
      <p className="note">Filters change the colours of your footage only where you put them (they go on a Filters layer, like CapCut). Click one to set its intensity and fine-tune it on the right, or start from Custom filter to set every slider yourself.</p>
      <div className="chips">
        {mine.length ? (
          <button className={group === 'Mine' ? 'on' : ''} onClick={() => setGroup('Mine')}>
            My filters
          </button>
        ) : null}
        {filterGroups.map((g) => (
          <button key={g} className={g === group ? 'on' : ''} onClick={() => setGroup(g)}>
            {g}
          </button>
        ))}
      </div>
      {group === 'Mine' ? (
        <div className="tiles small">
          {mine.map((m) => (
            <Tile key={m.id} drop={{...filterDrop(m.props.preset, m.name), item: {type: 'filter', duration: 9999, props: {...structuredClone(m.props), fade: 0.2}}}}>
              <FilterThumb preset={m.props.preset} still={still} adjust={m.props.adjust} />
              <div className="tile-label">{m.name}</div>
              <button className="del" title="Remove from my filters" onClick={(e) => (e.stopPropagation(), confirm(`Remove "${m.name}" from your filters?`) && removePreset('filters', m.id))}>
                ×
              </button>
            </Tile>
          ))}
        </div>
      ) : null}
      <p className="note">To save a filter you adjusted, select it on the timeline and press “Save as my filter…” on the right.</p>
      <div className="tiles small" style={group === 'Mine' ? {display: 'none'} : undefined}>
        {/* Custom filter: no preset, they sets contrast, exposure, highlights... themselves on the right. */}
        <Tile drop={{...filterDrop('none', 'Custom filter'), label: 'Custom filter'}} title="Your own filter: set exposure, contrast, saturation, temperature, highlights, shadows... on the right">
          <div className="thumb filter-thumb custom-thumb">
            {still ? <img src={still} /> : null}
            <span className="fx-ico">🎚</span>
          </div>
          <div className="tile-label">Custom filter</div>
        </Tile>
        {list.map(([k, p]) => (
          <Tile key={k} drop={filterDrop(k, p.label)}>
            <FilterThumb preset={k} still={still} />
            <div className="tile-label">{p.label}</div>
          </Tile>
        ))}
      </div>
    </div>
  );
};

// ---------- Effects and animations ----------

export const fxCss: Record<string, React.CSSProperties> = {
  blackWhite: {filter: 'grayscale(1) contrast(1.1)'},
  oldFilm: {filter: 'sepia(0.7)'},
  vhs: {filter: 'saturate(0.75) contrast(0.9)'},
  blur: {filter: 'blur(3px)'},
  colorShift: {filter: 'hue-rotate(90deg) saturate(1.3)'},
  dreamyGlow: {filter: 'brightness(1.1) contrast(0.9) blur(0.5px)'},
};

// Video features > Effects: things that play on top of the video, which stays visible.
export const VideoEffectsList: React.FC = () => {
  const still = demoStill;
  return (
    <>
      <p className="note">Effects play on top of your video, which stays visible (glitch, flash, grain…). Drag one onto the timeline and stretch it to the moment you want.</p>
      <div className="tiles small">
        {videoFxList.map(([k, l, ico]) => (
          <Tile key={k} drop={{kind: 'graphics', lane: 'vfx', label: l, item: {type: 'videoFx', duration: 2, props: {effect: k, intensity: 70, speed: 1, fade: 0.2}}}}>
            <FxHover effect={k} className="thumb fx-thumb">
              {still ? <img src={still} style={fxCss[k]} /> : null}
              <span className="fx-ico">{ico}</span>
            </FxHover>
            <div className="tile-label">{l}</div>
          </Tile>
        ))}
      </div>
    </>
  );
};

// Screen transitions: the clip transitions on the whole picture, as a block on its own
// "Screen transitions" layer, like an effect. Out + In is put with its middle on the white line (a cut).
export const ScreenTransitionsList: React.FC = () => {
  const still = demoStill;
  const [part, setPart] = useState<'outIn' | 'in' | 'out'>('outIn');
  const rows =
    part === 'in'
      ? animIn.map(([k, l]) => ({key: k, label: l, inType: k, outType: 'fade', anim: {in: {type: k, duration: animLongLength[k] ?? 0.6}}}))
      : animOut.map(([k, l]) => {
          const inType = inFor(k);
          const name = part === 'out' ? l : screenName({part: 'outIn', inType, outType: k});
          return {key: k, label: name, inType, outType: k, anim: {out: {type: k, duration: animLongLength[k] ?? 0.6}}};
        });
  return (
    <>
      <p className="note">Moves everything on the screen at once: your video, animations, text and captions. Drag one onto the timeline, or click + to add it at the white line. Out + In goes out, then comes back in: its middle sits on the white line, so put the white line on a cut.</p>
      <div className="seg wide">
        {([['outIn', 'Out + In'], ['in', 'In'], ['out', 'Out']] as const).map(([v, l]) => (
          <button key={v} className={part === v ? 'on' : ''} onClick={() => setPart(v)}>
            {l}
          </button>
        ))}
      </div>
      <div className="tiles small">
        {rows.map((r) => {
          const one = animLongLength[part === 'in' ? r.inType : r.outType] ?? 0.5;
          const duration = Math.round((part === 'outIn' ? one + (animLongLength[r.inType] ?? 0.5) : one) * 100) / 100;
          const drop: Drop = {kind: 'graphics', lane: 'screen', label: `Screen: ${r.label}`, item: {type: 'screenTransition', duration, props: {part, inType: r.inType, outType: r.outType}}};
          return (
            <Tile key={r.key} drop={drop} at={part === 'outIn' ? () => Math.max(0, now() - duration / 2) : undefined}>
              <AnimPreview anim={r.anim as Anim} still={still} />
              <div className="tile-label">{r.label}</div>
            </Tile>
          );
        })}
      </div>
    </>
  );
};

// Can this item get an In / Out / Combo transition? Video clips, pictures and animations yes; text has its own text
// animations, and looks (filter, light, zoom, effect, voice, screen transition) cover the whole picture.
const noAnim = ['text', 'relight', 'filter', 'videoFx', 'zoom', 'voiceZone', 'screenTransition'];
export const canAnim = (track: {kind: string}, item: {type?: string}) => track.kind === 'video' || (track.kind === 'graphics' && !noAnim.includes(item.type ?? ''));

// The top animation, picture or overlay under the white line (top layer first), else the video clip there
//.
export const animTargetAt = (t: ReturnType<typeof get>['timeline'], time: number): Sel => {
  if (!t) return null;
  for (let i = t.tracks.length - 1; i >= 0; i--) {
    const tr = t.tracks[i];
    if (tr.kind !== 'graphics' || tr.hidden) continue;
    const it = (tr.items as Item[]).find((x) => canAnim(tr, x) && x.start <= time && time < x.start + x.duration);
    if (it) return {trackId: tr.id, itemId: it.id};
  }
  return videoAt(t, time);
};

// What an animation would apply to: the selected clip or overlay, else the top animation (or video) under the white line.
const animTarget = (): Sel => {
  const s = get();
  const f = find(s.timeline, s.selected);
  if (f && canAnim(f.track, f.item)) return s.selected;
  return animTargetAt(s.timeline, now());
};

// Dragging a transition tile onto a clip or animation in the timeline gives it that transition (TimelinePanel).
export const ANIM_DRAG = 'application/x-dudu-anim';
export type AnimDrag = {part: 'in' | 'out' | 'combo'; type: string};

// A transition tile dropped in the timeline (approved by the user). `hit` = the piece under the mouse.
// On a clip, picture or animation: it gets the transition. On a screen transition block: the block takes that In or
// Out style. On an empty spot: an In or Out becomes a screen transition block there (it moves everything, animations
// too); a Combo goes on the video clip at that time. Text and looks (filter, light, effect…) are left alone.
export const dropAnim = async (d: AnimDrag, time: number, hit: Sel) => {
  const t = get().timeline;
  if (!t) return;
  const f = find(t, hit);
  if (f && hit) {
    if (f.item.type === 'screenTransition') {
      if (d.part === 'combo') return;
      edit((t2) => {
        const g = find(t2, hit);
        if (!g) return;
        const p = g.item.props;
        if (d.part === 'in') p.inType = d.type;
        else p.outType = d.type;
        // An In block given an Out (or the other way round) becomes that kind of block; Out + In keeps both.
        if (p.part !== 'outIn') p.part = d.part;
      }, `screen-${hit.itemId}`);
      set({selected: hit});
      return;
    }
    if (!canAnim(f.track, f.item)) return;
    setAnim(hit, d.part, d.type);
    set({selected: hit});
    return;
  }
  if (d.part === 'combo') {
    const v = videoAt(t, time);
    if (v) {
      setAnim(v, 'combo', d.type);
      set({selected: v});
    }
    return;
  }
  const props = {part: d.part, inType: d.part === 'in' ? d.type : inFor(d.type), outType: d.part === 'out' ? d.type : 'fade'};
  const duration = Math.round((animLongLength[d.type] ?? 0.5) * 100) / 100;
  await dropAt({kind: 'graphics', lane: 'screen', label: `Screen: ${screenName(props)}`, item: {type: 'screenTransition', duration, props}}, time);
};

export const setAnim = (sel: Sel, part: 'in' | 'out' | 'combo', type: string | null, extra?: Record<string, number>) => {
  if (!sel) return;
  edit((t) => {
    const f = find(t, sel);
    if (!f) return;
    const a: Anim = {...(f.item.anim as Anim | undefined)};
    if (!type) delete a[part];
    else if (part === 'combo') a.combo = {type: type as never, speed: a.combo?.speed ?? 1, ...extra};
    else a[part] = {type: type as never, duration: (a[part]?.type !== type && animLongLength[type]) || (a[part]?.duration ?? (part === 'in' ? 0.5 : 0.4)), ...extra};
    // A combo plays for the whole item, so it replaces in and out (as in CapCut), and the other way round.
    if (type && part === 'combo') {
      delete a.in;
      delete a.out;
    }
    if (type && part !== 'combo') delete a.combo;
    if (f.item.type === 'picture' && type) f.item.props.animIn = 'none';
    f.item.anim = a.in || a.out || a.combo ? a : undefined;
    if (!f.item.anim) delete f.item.anim;
  }, `anim-${sel.itemId}-${part}`);
};

// A tiny live preview of one animation on the video still (same code as the render), played on hover.
export const AnimPreview: React.FC<{anim: Anim; still: string | null}> = ({anim, still}) => {
  const [frame, setFrame] = useState<number | null>(null);
  const raf = useRef(0);
  const total = 45;
  const play = () => {
    const t0 = performance.now();
    const tick = () => {
      setFrame(Math.floor(((performance.now() - t0) / 1000) * 30) % (total + 15));
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };
  const stop = () => {
    cancelAnimationFrame(raf.current);
    setFrame(null);
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  // In the details panel of the full library it plays by itself (AutoPlay).
  const auto = useContext(AutoPlay);
  useEffect(() => {
    if (!auto) return;
    play();
    return stop;
  }, [auto]);
  // Shown: In at the start, Out at the end of a 1.5 s item; still image = middle of the item.
  const f = frame === null ? (anim.out ? total - 6 : anim.in ? 6 : 20) : Math.min(frame, total - 1);
  const look = animLook(anim, f, total, 30, 1);
  const box = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(0.08);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setK(el.clientWidth / 1080));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div className="thumb anim-thumb" ref={box} onMouseEnter={auto ? undefined : play} onMouseLeave={auto ? undefined : stop}>
      <div className="anim-stage" style={{transform: `scale(${k})`}}>
        <div className="anim-frame" style={animCss(look, {x: 540, y: 960})}>
          {still ? <img src={still} /> : <div className="anim-box" />}
          {look && look.flash > 0 ? <div className="anim-flash" style={{opacity: look.flash}} /> : null}
        </div>
        {look?.fx ? <AnimFx fx={look.fx} /> : null}
      </div>
    </div>
  );
};

// Video features > Transitions: how a clip or an overlay comes in, goes out, or moves the whole time.
// A video clip whose start (In) or end (Out) sits under a video animation that copies their footage (Shrink To Frame,
// Phone Fan…) on a visible layer above: its transition plays underneath and never shows (the user Out on
// the last clip of Reel Library Phone, hidden by the chrome ending). Returns that animation so they can pick it instead.
const coveredBy = (t: ReturnType<typeof get>['timeline'], sel: Sel, part: 'in' | 'out') => {
  const f = find(t, sel);
  if (!t || !f || f.track.kind !== 'video') return null;
  const at = part === 'in' ? f.item.start + 0.05 : f.item.start + f.item.duration - 0.05;
  const from = t.tracks.findIndex((tr) => tr.id === f.track.id);
  for (let i = t.tracks.length - 1; i > from; i--) {
    const tr = t.tracks[i];
    if (tr.kind !== 'graphics' || tr.hidden) continue;
    const it = (tr.items as Item[]).find((x) => x.type === 'reelEffect' && videoAnimEffects.has(String(x.props?.effect)) && x.start <= at && at < x.start + x.duration);
    if (it) {
      const name = String(it.props.effect).replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
      return {name, start: it.start, end: it.start + it.duration, sel: {trackId: tr.id, itemId: it.id} as Sel};
    }
  }
  return null;
};

export const TransitionsTab: React.FC = () => {
  const still = demoStill;
  useStore((s) => s.selected);
  const timeline = useStore((s) => s.timeline);
  useStore((s) => s.playing);
  const [part, setPart] = useState<'in' | 'out' | 'combo'>('in');
  const target = animTarget();
  const f = find(timeline, target);
  const cur = (f?.item.anim as Anim | undefined)?.[part]?.type;
  const list: readonly (readonly [string, string, ...string[]])[] = part === 'in' ? animIn : part === 'out' ? animOut : animCombo;
  const cover = part === 'combo' ? null : coveredBy(timeline, target, part);
  return (
    <div>
      {cover ? (
        <p className="note warn-note">
          ⚠️ The {part === 'in' ? 'start' : 'end'} of this clip is hidden under the video animation <b>{cover.name}</b> ({fmt(cover.start)} to {fmt(cover.end)}), which draws its own copy of your footage on top. Its {part === 'in' ? 'In' : 'Out'} transition plays underneath, so you will not see it.{' '}
          <button className="small" onClick={() => set({selected: cover.sel})}>
            Give the {part === 'in' ? 'In' : 'Out'} to {cover.name} instead
          </button>
        </p>
      ) : null}
      <p className="note">
        {f ? (
          <>
            Transitions of <b>{label(f.track, f.item as Item)}</b>: how it comes in (In), goes out (Out) or moves the whole time (Combo). Hover a tile to preview it, click it or press + to use it here. Or drag a tile onto any clip or animation in the timeline (on an empty spot, an In or Out becomes a screen transition that moves everything). Text has its own In and Out in Text animations. The length is on the right.
          </>
        ) : (
          'Select a video clip, picture or animation (or put the white line over one) to give it a transition, or drag a tile onto it in the timeline. Text has its own In and Out in Text animations.'
        )}
      </p>
      <div className="seg wide">
        {(['in', 'out', 'combo'] as const).map((p) => (
          <button key={p} className={part === p ? 'on' : ''} onClick={() => setPart(p)}>
            {p === 'in' ? 'In' : p === 'out' ? 'Out' : 'Combo'}
          </button>
        ))}
      </div>
      <div className="tiles small">
        <div className={`tile clickable${!cur ? ' on' : ''}`} onClick={() => setAnim(target, part, null)}>
          <div className="thumb anim-thumb none">⦸</div>
          <div className="tile-label">None</div>
        </div>
        {list.map(([k, l]) => (
          <div
            key={k}
            className={`tile clickable${cur === k ? ' on' : ''}`}
            draggable
            title={`${l}: click or + to use it on ${f ? label(f.track, f.item as Item) : 'the selected item'}, or drag it onto a clip or animation in the timeline`}
            onDragStart={(e) => {
              e.dataTransfer.setData(ANIM_DRAG, JSON.stringify({part, type: k} satisfies AnimDrag));
              e.dataTransfer.effectAllowed = 'copy';
            }}
            onClick={() => {
              setAnim(target, part, k);
              if (target) set({selected: target});
            }}
          >
            <AnimPreview anim={{[part]: part === 'combo' ? {type: k, speed: 1} : {type: k, duration: animLongLength[k] ?? 0.6}} as Anim} still={still} />
            <div className="tile-label">{l}</div>
            <button
              className="add"
              title={f ? `Use on ${label(f.track, f.item as Item)}` : 'Select an item or put the white line over one first'}
              onClick={(e) => {
                e.stopPropagation();
                setAnim(target, part, k);
                if (target) set({selected: target});
              }}
            >
              +
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
