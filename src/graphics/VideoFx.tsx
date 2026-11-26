import React, {useContext} from 'react';
import {ItemStartContext, startsWithVideo} from '../lookContext';
import {z} from 'zod';
import {AbsoluteFill, interpolate, random, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {clamp} from '../anim';
import {Grain} from './Filter';

// Video effects: effects on top of their video where the video stays visible.
// Some move or change the footage itself (shake, blur, black & white: applied in VideoTrack through
// fxOnVideo), some draw on top of it (flash, light leak, grain, sparkles: drawn by VideoFx below).
export const videoFxList = [
  ['flashPulse', 'Flash beat', '⚡'],
  ['strobe', 'Strobe', '💥'],
  ['glitch', 'Glitch', '📺'],
  ['handheld', 'Handheld', '🤳'],
  ['shake', 'Shake', '🫨'],
  ['zoomPulse', 'Zoom beat', '🔍'],
  ['blur', 'Blur', '🌫'],
  ['dreamyGlow', 'Soft dream glow', '✨'],
  ['lightLeak', 'Light leak', '🌅'],
  ['filmGrain', 'Film grain', '🎞'],
  ['oldFilm', 'Old film', '📽'],
  ['vhs', 'VHS', '📼'],
  ['blackWhite', 'Black & white', '◐'],
  ['colorShift', 'Colour shift', '🌈'],
  ['sparkles', 'Sparkles', '⭐'],
  ['bokeh', 'Bokeh', '🫧'],
  ['vignette', 'Vignette', '⬭'],
  // 2026-11-04 montage additions (our own versions of common montage effects).
  ['chromatic', 'Chromatic aberration', '🟥'],
  ['lensDistort', 'Lens distortion', '🥽'],
  ['mirror', 'Mirror', '🪞'],
  ['mirrorDown', 'Mirror reflection', '💧'],
  ['halftone', 'Halftone dots', '⚫'],
  ['pixelate', 'Pixelate', '👾'],
  ['rain', 'Weather', '🌧'],
  ['snow', 'Weather snow', '❄'],
  ['regionBlur', 'Region blur', '🔲'],
  ['regionBlurBand', 'Region blur band', '〰'],
  ['sphereWrap', 'Sphere wrap', '🌐'],
  ['cylinderWrap', 'Cylinder wrap', '🛢'],
] as const;
type FxName = (typeof videoFxList)[number][0];

export const videoFxSchema = z.object({
  effect: z.enum(videoFxList.map((x) => x[0]) as [FxName, ...FxName[]]),
  intensity: z.number().min(0).max(100).default(70),
  speed: z.number().min(0.2).max(4).default(1),
  fade: z.number().min(0).default(0.2).describe('Seconds to blend the effect in and out.'),
  // Region blur: the box (middle x, y, width, height and corner radius in px) or, for the band, y and height.
  x: z.number().default(540),
  y: z.number().default(760),
  width: z.number().min(10).default(600),
  height: z.number().min(10).default(360),
  radius: z.number().min(0).default(40),
  pinch: z.boolean().default(false).describe('Lens distortion: pinch instead of a fisheye bulge.'),
  size: z.number().min(4).max(80).default(14).describe('Halftone dots: dot spacing in px.'),
  mono: z.boolean().default(false).describe('Halftone dots: black dots instead of their own colours.'),
  onBlack: z.boolean().default(false).describe('Halftone dots: light dots on plain black (for B-roll and screenshots, design learning 12, 2026-11-08). Bright parts get the big dots.'),
});
export type VideoFxProps = z.infer<typeof videoFxSchema>;

export const ramp = (frame: number, total: number, fade: number, fps: number, atStart = false) => {
  const f = Math.max(1, Math.round(fade * fps));
  return Math.min(atStart ? 1 : interpolate(frame, [0, f], [0, 1], clamp), interpolate(total - frame, [0, f], [0, 1], clamp));
};

// svg = id of an SVG filter drawn by VideoFx (lens, halftone…); reflect / innerClip = Mirror (a reflection of one
// clipped half, no second copy of the video); clip = the shape for Sphere and Cylinder wrap.
export type FootageFx = {tx: number; ty: number; scale: number; rotate: number; blur: number; brightness: number; saturate: number; contrast: number; grayscale: number; sepia: number; hue: number; svg?: string; reflect?: string; innerClip?: string; clip?: string};
export const noFootageFx = (): FootageFx => ({tx: 0, ty: 0, scale: 1, rotate: 0, blur: 0, brightness: 1, saturate: 1, contrast: 1, grayscale: 0, sepia: 0, hue: 0});

// The SVG filter an effect puts on the footage (2026-11-04). The footage gets filter: url(#id) and VideoFx draws the
// <filter> with the same id, made from the settings so both always agree.
export type FxFilter = {id: string; kind: 'chromatic' | 'lens' | 'halftone' | 'pixelate' | 'wrap'; amount: number; size: number; scroll: number; map: string; mono: boolean; black?: boolean};
export const fxFilterOf = (p: VideoFxProps, k: number, t: number): FxFilter | null => {
  const r = (v: number) => Math.round(v * 10) / 10;
  const make = (kind: FxFilter['kind'], key: string, o: Partial<FxFilter>): FxFilter => ({id: `vfx-${p.effect}-${key}`.replace(/[^\w-]/g, '_'), kind, amount: 0, size: 0, scroll: 0, map: '', mono: false, ...o});
  switch (p.effect) {
    case 'chromatic': {
      const a = r(3 + 13 * k);
      return make('chromatic', `${a}`, {amount: a});
    }
    case 'lensDistort': {
      const a = r((p.pinch ? -1 : 1) * 220 * k);
      return make('lens', `${a}`, {amount: a, map: 'effects/maps/261104_lens_map_v01.png'});
    }
    case 'halftone':
      return make('halftone', `${Math.round(p.size)}-${r(k)}-${p.mono ? 1 : 0}-${p.onBlack ? 1 : 0}`, {amount: r(k), size: Math.round(p.size), mono: p.mono, black: !!p.onBlack});
    case 'pixelate': {
      const s = Math.max(4, Math.round(6 + 50 * k));
      return make('pixelate', `${s}`, {size: s});
    }
    case 'sphereWrap':
    case 'cylinderWrap': {
      const sphere = p.effect === 'sphereWrap';
      const a = r((sphere ? 517 : 542) * Math.min(1, k * 1.2));
      const scroll = Math.round(t * 140);
      return make('wrap', `${a}-${scroll}`, {amount: a, scroll, map: sphere ? 'effects/maps/261104_sphere_map_v01.png' : 'effects/maps/261104_cylinder_map_v01.png'});
    }
    default:
      return null;
  }
};

// What an effect does to the footage at `frame` of the effect item (frames counted from its start).
export const fxOnVideo = (fx: FootageFx, p: VideoFxProps, frame: number, total: number, fps: number, seed: string, atStart = false, W = 1080, H = 1920) => {
  const k = (p.intensity / 100) * ramp(frame, total, p.fade, fps, atStart);
  if (k <= 0) return;
  const svg = fxFilterOf(p, k, (frame / fps) * p.speed);
  if (svg) fx.svg = svg.id;
  // Chromatic aberration shifts colours sideways: a tiny zoom keeps the coloured strips off the frame edges.
  if (p.effect === 'chromatic') fx.scale *= 1 + 0.035 * k;
  const t = (frame / fps) * p.speed;
  const n = Math.floor((frame * p.speed) / 2);
  const r = (s: string) => random(`${seed}-${s}-${n}`) * 2 - 1;
  switch (p.effect) {
    case 'flashPulse':
      fx.brightness *= 1 + 0.6 * k * Math.pow(Math.max(0, Math.sin(t * Math.PI * 2)), 8);
      break;
    case 'glitch': {
      const burst = random(`${seed}-g-${Math.floor(t * 4)}`) < 0.6;
      if (burst) {
        fx.tx += r('x') * 40 * k;
        fx.hue += r('h') * 90 * k;
        fx.saturate *= 1 + 0.6 * k;
      }
      break;
    }
    case 'shake':
      fx.tx += r('x') * 22 * k;
      fx.ty += r('y') * 22 * k;
      fx.rotate += r('r') * 1.2 * k;
      fx.scale *= 1 + 0.04 * k;
      break;
    case 'handheld': {
      // A slow, smooth camera sway, like filming by hand.
      const s = Number(seed.length) % 7;
      fx.tx += (Math.sin(t * 1.3 + s) * 9 + Math.sin(t * 2.9) * 4) * k;
      fx.ty += (Math.cos(t * 1.1 + s) * 8 + Math.sin(t * 3.7) * 3) * k;
      fx.rotate += Math.sin(t * 0.9) * 0.5 * k;
      fx.scale *= 1 + 0.035 * k;
      break;
    }
    case 'zoomPulse':
      fx.scale *= 1 + 0.08 * k * Math.pow(Math.max(0, Math.sin(t * Math.PI * 2)), 4);
      break;
    case 'blur':
      fx.blur += 22 * k;
      break;
    case 'dreamyGlow':
      fx.brightness *= 1 + 0.08 * k;
      fx.contrast *= 1 - 0.1 * k;
      break;
    case 'oldFilm':
      fx.sepia += 0.7 * k;
      fx.brightness *= 1 + r('f') * 0.06 * k;
      fx.ty += r('j') * 3 * k;
      break;
    case 'vhs':
      fx.saturate *= 1 - 0.25 * k;
      fx.contrast *= 1 - 0.1 * k;
      fx.tx += (random(`${seed}-v-${Math.floor(t * 3)}`) < 0.15 ? r('vx') * 12 : 0) * k;
      break;
    case 'blackWhite':
      fx.grayscale += k;
      fx.contrast *= 1 + 0.1 * k;
      break;
    case 'colorShift':
      fx.hue += t * 120 * k;
      fx.saturate *= 1 + 0.3 * k;
      break;
    // Mirror: the left half is reflected onto the right half; Mirror reflection: the top half onto the bottom half,
    // fading out like a reflection in water.
    case 'mirror':
      fx.reflect = `right -${W}px`;
      fx.innerClip = 'inset(0 50% 0 0)';
      break;
    case 'mirrorDown':
      // The fade is given in the picture's own direction: strong next to the middle line, fading towards the bottom.
      fx.reflect = `below -${H}px linear-gradient(to bottom, rgba(0,0,0,0.12) 0%, rgba(0,0,0,0.8) 50%, transparent 50%)`;
      fx.innerClip = 'inset(0 0 50% 0)';
      break;
    // The ball or the tube the picture wraps around (tall frame: ball in the middle of the upper part).
    case 'sphereWrap':
      fx.clip = `circle(${Math.round(W * 0.42)}px at ${W / 2}px ${Math.round(H * 0.448)}px)`;
      break;
    case 'cylinderWrap':
      fx.clip = `inset(0 ${Math.round(W * 0.06)}px)`;
      break;
    default:
      break;
  }
};

export const footageFxCss = (fx: FootageFx): {transform?: string; filter: string[]; reflect?: string; innerClip?: string; clip?: string} => {
  const filter: string[] = [];
  if (fx.svg) filter.push(`url(#${fx.svg})`);
  if (fx.blur > 0.05) filter.push(`blur(${fx.blur.toFixed(2)}px)`);
  if (fx.brightness !== 1) filter.push(`brightness(${fx.brightness.toFixed(3)})`);
  if (fx.contrast !== 1) filter.push(`contrast(${fx.contrast.toFixed(3)})`);
  if (fx.saturate !== 1) filter.push(`saturate(${fx.saturate.toFixed(3)})`);
  if (fx.grayscale > 0) filter.push(`grayscale(${Math.min(1, fx.grayscale).toFixed(3)})`);
  if (fx.sepia > 0) filter.push(`sepia(${Math.min(1, fx.sepia).toFixed(3)})`);
  if (fx.hue) filter.push(`hue-rotate(${fx.hue.toFixed(1)}deg)`);
  const moved = fx.tx || fx.ty || fx.scale !== 1 || fx.rotate;
  return {transform: moved ? `translate(${fx.tx}px, ${fx.ty}px) rotate(${fx.rotate}deg) scale(${fx.scale})` : undefined, filter, reflect: fx.reflect, innerClip: fx.innerClip, clip: fx.clip};
};

// The <filter> for fxFilterOf. Coordinates are px of the frame (W x H).
const FxFilterDefs: React.FC<{f: FxFilter; W: number; H: number}> = ({f, W, H}) => {
  const region = {x: 0, y: 0, width: W, height: H, filterUnits: 'userSpaceOnUse' as const, colorInterpolationFilters: 'sRGB' as const};
  const map = f.map ? <feImage href={staticFile(f.map)} x={0} y={0} width={W} height={H} preserveAspectRatio="none" result="map" /> : null;
  let body: React.ReactNode = null;
  if (f.kind === 'chromatic')
    body = (
      <>
        <feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r" />
        <feOffset in="r" dx={f.amount} dy={f.amount * 0.2} result="ro" />
        <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g" />
        <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b" />
        <feOffset in="b" dx={-f.amount} dy={-f.amount * 0.2} result="bo" />
        <feBlend in="ro" in2="g" mode="screen" result="rg" />
        <feBlend in="rg" in2="bo" mode="screen" />
      </>
    );
  else if (f.kind === 'lens')
    body = (
      <>
        {map}
        <feDisplacementMap in="SourceGraphic" in2="map" scale={f.amount} xChannelSelector="R" yChannelSelector="G" />
      </>
    );
  else if (f.kind === 'pixelate')
    body = (
      <>
        <feFlood x={Math.floor(f.size / 2)} y={Math.floor(f.size / 2)} width={1} height={1} floodColor="#fff" result="dot" />
        <feComposite in="dot" in2="dot" operator="over" x={0} y={0} width={f.size} height={f.size} result="cell" />
        <feTile in="cell" result="grid" />
        <feComposite in="SourceGraphic" in2="grid" operator="in" result="samples" />
        <feMorphology in="samples" operator="dilate" radius={Math.floor(f.size / 2)} />
      </>
    );
  else if (f.kind === 'halftone')
    // Dots whose size follows how dark the picture is: dot where the dot pattern is brighter than the picture.
    body = (
      <>
        <feColorMatrix in="SourceGraphic" type="matrix" values="0.3 0.59 0.11 0 0  0.3 0.59 0.11 0 0  0.3 0.59 0.11 0 0  0 0 0 1 0" result="lum" />
        <feImage href={staticFile('effects/maps/261104_halftone_dot_v01.png')} x={0} y={0} width={f.size} height={f.size} preserveAspectRatio="none" result="dot" />
        <feTile in="dot" result="dots" />
        {/* On black (2026-11-08): the other way round, a dot where the picture is bright, so light dots sit on black. */}
        <feComposite in="dots" in2="lum" operator="arithmetic" k1={0} k2={1} k3={f.black ? 1 : -1} k4={f.black ? -0.5 : 0.5} result="diff" />
        <feComponentTransfer in="diff" result="mask">
          <feFuncR type="discrete" tableValues="0 1" />
          <feFuncG type="discrete" tableValues="0 1" />
          <feFuncB type="discrete" tableValues="0 1" />
          <feFuncA type="table" tableValues="1 1" />
        </feComponentTransfer>
        <feColorMatrix in="mask" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0" result="alpha" />
        {f.mono ? <feFlood floodColor={f.black ? '#F3EDFF' : '#1d1a22'} result="ink" /> : null}
        <feComposite in={f.mono ? 'ink' : 'SourceGraphic'} in2="alpha" operator="in" result="inked" />
        <feFlood floodColor={f.black ? '#000000' : '#F7F3EC'} result="paper" />
        <feMerge result="ht">
          <feMergeNode in="paper" />
          <feMergeNode in="inked" />
        </feMerge>
        <feComposite in="ht" in2="SourceGraphic" operator="arithmetic" k1={0} k2={f.amount} k3={1 - f.amount} k4={0} />
      </>
    );
  else if (f.kind === 'wrap')
    // The picture keeps scrolling round (two copies side by side), then is bent onto the ball or the tube.
    body = (
      <>
        <feOffset in="SourceGraphic" dx={f.scroll % W} result="a" />
        <feOffset in="SourceGraphic" dx={(f.scroll % W) - W} result="b" />
        <feMerge result="m">
          <feMergeNode in="a" />
          <feMergeNode in="b" />
        </feMerge>
        {map}
        <feDisplacementMap in="m" in2="map" scale={f.amount} xChannelSelector="R" yChannelSelector="G" />
      </>
    );
  return (
    <svg width={0} height={0} style={{position: 'absolute'}}>
      <defs>
        <filter id={f.id} {...region}>
          {body}
        </filter>
      </defs>
    </svg>
  );
};

// What sits on top of the footage.
export const VideoFx: React.FC<VideoFxProps> = (p) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames, width: W, height: H} = useVideoConfig();
  const k = (p.intensity / 100) * ramp(frame, durationInFrames, p.fade, fps, startsWithVideo(useContext(ItemStartContext)));
  const t = (frame / fps) * p.speed;
  const seed = 'fx';
  const fill = (style: React.CSSProperties) => <AbsoluteFill style={{pointerEvents: 'none', ...style}} />;
  if (k <= 0) return null;
  switch (p.effect) {
    case 'flashPulse':
      return fill({background: '#FFFFFF', opacity: 0.55 * k * Math.pow(Math.max(0, Math.sin(t * Math.PI * 2)), 8)});
    case 'strobe':
      return fill({background: '#FFFFFF', opacity: Math.floor(frame * p.speed / 3) % 2 === 0 ? 0.5 * k : 0});
    case 'glitch': {
      const burst = random(`${seed}-g-${Math.floor(t * 4)}`) < 0.6;
      if (!burst) return null;
      const n = Math.floor(frame / 2);
      return (
        <AbsoluteFill style={{pointerEvents: 'none', mixBlendMode: 'screen'}}>
          {Array.from({length: 7}, (_, i) => {
            const y = random(`gy-${i}-${n}`) * H;
            const h = 8 + random(`gh-${i}-${n}`) * 70;
            const c = i % 2 ? 'rgba(255,0,170,0.55)' : 'rgba(0,240,255,0.5)';
            return <div key={i} style={{position: 'absolute', left: (random(`gx-${i}-${n}`) - 0.5) * 200, top: y, width: 1280, height: h, background: c, opacity: k}} />;
          })}
        </AbsoluteFill>
      );
    }
    case 'dreamyGlow':
      return fill({backdropFilter: `blur(${18 * k}px) brightness(1.15)`, opacity: 0.55 * k, mixBlendMode: 'screen'});
    case 'lightLeak': {
      const a = t * 0.35;
      return (
        <AbsoluteFill style={{pointerEvents: 'none', mixBlendMode: 'screen', opacity: k}}>
          <AbsoluteFill style={{background: `radial-gradient(circle 900px at ${-100 + 300 * Math.sin(a)}px ${500 + 400 * Math.cos(a * 0.7)}px, rgba(255,120,40,0.75), rgba(255,60,90,0) 70%)`}} />
          <AbsoluteFill style={{background: `radial-gradient(circle 700px at ${1180 - 260 * Math.cos(a * 0.8)}px ${1300 + 300 * Math.sin(a)}px, rgba(255,200,90,0.6), rgba(255,200,90,0) 70%)`}} />
        </AbsoluteFill>
      );
    }
    case 'filmGrain':
      return <Grain amount={k} frame={frame} />;
    case 'oldFilm': {
      const n = Math.floor(frame / 2);
      return (
        <AbsoluteFill style={{pointerEvents: 'none'}}>
          <Grain amount={k * 0.8} frame={frame} />
          {Array.from({length: 3}, (_, i) =>
            random(`sc-${i}-${n}`) < 0.5 ? (
              <div key={i} style={{position: 'absolute', left: random(`sx-${i}-${n}`) * W, top: 0, width: 2, height: H, background: 'rgba(30,20,10,0.5)', opacity: k}} />
            ) : null,
          )}
          <AbsoluteFill style={{background: 'radial-gradient(ellipse 75% 60% at 50% 46%, rgba(0,0,0,0) 45%, rgba(20,10,0,0.7) 100%)', opacity: k}} />
        </AbsoluteFill>
      );
    }
    case 'vhs': {
      const band = ((t * 0.4) % 1.3) * H - 200;
      return (
        <AbsoluteFill style={{pointerEvents: 'none'}}>
          <AbsoluteFill style={{background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.18) 0 2px, rgba(0,0,0,0) 2px 5px)', opacity: k}} />
          <div style={{position: 'absolute', left: 0, right: 0, top: band, height: 90, background: 'linear-gradient(rgba(255,255,255,0), rgba(255,255,255,0.14), rgba(255,255,255,0))', opacity: k}} />
          <Grain amount={k * 0.5} frame={frame} />
          <div style={{position: 'absolute', left: 70, top: 200, color: 'white', font: '700 44px/1.2 Poppins, monospace', textShadow: '2px 0 rgba(255,0,100,.7), -2px 0 rgba(0,220,255,.7)', opacity: k}}>
            PLAY ▶
            <br />
            {`00:${String(Math.floor(frame / fps / 60)).padStart(2, '0')}:${String(Math.floor(frame / fps) % 60).padStart(2, '0')}`}
          </div>
        </AbsoluteFill>
      );
    }
    case 'sparkles':
      return (
        <AbsoluteFill style={{pointerEvents: 'none'}}>
          {Array.from({length: 26}, (_, i) => {
            const life = 1.6;
            const ph = random(`sp-${i}`) * life;
            const cyc = Math.floor((t + ph) / life);
            const q = ((t + ph) % life) / life;
            const x = random(`spx-${i}-${cyc}`) * W;
            const y = random(`spy-${i}-${cyc}`) * H;
            const s = (18 + random(`sps-${i}`) * 34) * Math.sin(q * Math.PI);
            return (
              <svg key={i} viewBox="-10 -10 20 20" style={{position: 'absolute', left: x - s, top: y - s, width: s * 2, height: s * 2, opacity: k, filter: 'drop-shadow(0 0 6px rgba(255,255,255,0.9))'}}>
                <path d="M0 -10 Q1.2 -1.2 10 0 Q1.2 1.2 0 10 Q-1.2 1.2 -10 0 Q-1.2 -1.2 0 -10Z" fill="#FFF8E0" />
              </svg>
            );
          })}
        </AbsoluteFill>
      );
    case 'bokeh':
      return (
        <AbsoluteFill style={{pointerEvents: 'none', mixBlendMode: 'screen'}}>
          {Array.from({length: 14}, (_, i) => {
            const x = (random(`bx-${i}`) * 1300 - 110 + t * 30 * (random(`bv-${i}`) - 0.5) * 4) % 1300;
            const y = (random(`by-${i}`) * 2100 - t * (20 + random(`bs-${i}`) * 40) + 4000) % 2100 - 90;
            const s = 60 + random(`bz-${i}`) * 150;
            const hue = ['255,200,140', '255,150,200', '200,170,255', '255,240,200'][i % 4];
            return <div key={i} style={{position: 'absolute', left: x - s / 2, top: y - s / 2, width: s, height: s, borderRadius: '50%', background: `radial-gradient(circle, rgba(${hue},0.55), rgba(${hue},0.2) 60%, rgba(${hue},0) 72%)`, opacity: k, filter: 'blur(3px)'}} />;
          })}
        </AbsoluteFill>
      );
    case 'vignette':
      return fill({background: `radial-gradient(ellipse 72% 58% at 50% 46%, rgba(0,0,0,0) 38%, rgba(8,4,14,${0.9 * k}) 100%)`});
    case 'chromatic':
    case 'lensDistort':
    case 'halftone':
    case 'pixelate': {
      const f = fxFilterOf(p, k, t);
      return f ? <FxFilterDefs f={f} W={W} H={H} /> : null;
    }

    case 'sphereWrap':
    case 'cylinderWrap': {
      const f = fxFilterOf(p, k, t);
      const sphere = p.effect === 'sphereWrap';
      const R = Math.round(W * 0.42);
      const cy = Math.round(H * 0.448);
      const inset = Math.round(W * 0.06);
      // Shading that makes it read as round, and the dark purple stage around it (not on the footage).
      const shade = sphere
        ? `radial-gradient(circle ${R * 0.55}px at ${W / 2 - R * 0.32}px ${cy - R * 0.35}px, rgba(255,255,255,${0.4 * k}), transparent), radial-gradient(circle ${R}px at ${W / 2}px ${cy}px, transparent 55%, rgba(20,10,30,${0.75 * k}) 99%, #2A1A3C 100%)`
        : `linear-gradient(90deg, #2A1A3C ${inset}px, rgba(20,10,30,${0.6 * k}) ${inset}px, transparent ${W * 0.22}px, rgba(255,255,255,${0.14 * k}) ${W * 0.36}px, transparent ${W * 0.5}px, transparent ${W * 0.78}px, rgba(20,10,30,${0.6 * k}) ${W - inset}px, #2A1A3C ${W - inset}px)`;
      return (
        <>
          {f ? <FxFilterDefs f={f} W={W} H={H} /> : null}
          {fill({background: shade})}
        </>
      );
    }
    case 'rain':
      return (
        <AbsoluteFill style={{pointerEvents: 'none'}}>
          {Array.from({length: 110}, (_, i) => {
            const depth = 0.35 + random(`rd-${i}`) * 0.65;
            const len = 40 + depth * 70;
            const v = (1400 + depth * 1600) * p.speed;
            const y = ((random(`ry-${i}`) * (H + 300) + (frame / fps) * v) % (H + 300)) - 150;
            const x = (random(`rx-${i}`) * (W + 300) - 150 + y * 0.18) % (W + 150);
            return <div key={i} style={{position: 'absolute', left: x, top: y, width: 1.5 + depth * 2, height: len, borderRadius: 2, background: i % 3 ? 'rgba(255,255,255,0.75)' : 'rgba(230,213,250,0.8)', rotate: '-10deg', opacity: k * (0.35 + depth * 0.5)}} />;
          })}
        </AbsoluteFill>
      );
    case 'snow':
      return (
        <AbsoluteFill style={{pointerEvents: 'none'}}>
          {Array.from({length: 80}, (_, i) => {
            const depth = 0.3 + random(`sd-${i}`) * 0.7;
            const s = 5 + depth * 13;
            const v = (60 + depth * 140) * p.speed;
            const y = ((random(`sy-${i}`) * (H + 100) + (frame / fps) * v) % (H + 100)) - 50;
            const x = random(`sx-${i}`) * W + Math.sin((frame / fps) * (0.8 + depth) + i) * 30 * depth + (frame / fps) * 18;
            return <div key={i} style={{position: 'absolute', left: x % W, top: y, width: s, height: s, borderRadius: '50%', background: i % 4 ? '#FFFFFF' : '#E6D5FA', opacity: k * (0.45 + depth * 0.5), filter: depth < 0.5 ? 'blur(1.5px)' : undefined}} />;
          })}
        </AbsoluteFill>
      );
    // Region blur: only a chosen box (or a band across the frame) is blurred, for private details or a tilt look.
    case 'regionBlur':
      return (
        <AbsoluteFill style={{pointerEvents: 'none'}}>
          <div style={{position: 'absolute', left: p.x - p.width / 2, top: p.y - p.height / 2, width: p.width, height: p.height, borderRadius: p.radius, backdropFilter: `blur(${30 * k}px)`, WebkitBackdropFilter: `blur(${30 * k}px)`}} />
        </AbsoluteFill>
      );
    case 'regionBlurBand':
      return (
        <AbsoluteFill style={{pointerEvents: 'none'}}>
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: p.y - p.height / 2,
              height: p.height,
              backdropFilter: `blur(${26 * k}px)`,
              WebkitBackdropFilter: `blur(${26 * k}px)`,
              WebkitMaskImage: 'linear-gradient(transparent, #000 30%, #000 70%, transparent)',
              maskImage: 'linear-gradient(transparent, #000 30%, #000 70%, transparent)',
            }}
          />
        </AbsoluteFill>
      );
    default:
      return null;
  }
};
