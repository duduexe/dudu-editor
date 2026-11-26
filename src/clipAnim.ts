import type React from 'react';
import {Easing, interpolate, random} from 'remotion';
import {z} from 'zod';
import {bounceSettle} from './brand';
import {clamp} from './anim';

// In / Out / Combo animations: on video clips and on anything laid
// over the video (pictures, animations, graphics). In plays at the start of the item, Out at its end,
// Combo loops for the whole item. Every animation is one "kernel" seen at k = 0 (away) .. 1 (in place).

// Gentler than the brand's expo curves, so a half-second animation is visible all the way through.
const easeOut = Easing.out(Easing.cubic);
const easeIn = Easing.in(Easing.cubic);

// What a TV, signal, start button or video game transition draws on top of a clip (src/animFx.tsx).
// 'svg' = only an SVG filter on the clip (directional blur, ripple warp); 'burn' = the glowing edge of Film burn.
export type LookFx = {
  kind: 'static' | 'software' | 'game' | 'svg' | 'burn';
  black: number;
  noise: number;
  press: number;
  step: number;
  label: string;
  seed: number;
  // SVG filter used by the clip (its id is made from its settings, so two clips with the same id draw the same).
  filter?: {id: string; blurX: number; blurY: number; warp: number; freq: number};
  // Film burn: where the burning edge is along the diagonal (0 = bottom left corner, 1 = top right corner).
  burn?: {front: number};
};
export type Look = {fx?: LookFx; tx: number; ty: number; scale: number; sx: number; rotate: number; rotateY: number; skewX: number; opacity: number; blur: number; brightness: number; hue: number; clip?: string; mask?: string; origin?: string; flash: number};
const base = (): Look => ({tx: 0, ty: 0, scale: 1, sx: 1, rotate: 0, rotateY: 0, skewX: 0, opacity: 1, blur: 0, brightness: 1, hue: 0, flash: 0});
const svgFx = (seed: number, blurX: number, blurY: number, warp: number, freq: number): LookFx => {
  const r = (v: number) => Math.round(v * 10) / 10;
  const filter = {id: `dudu-fx-${seed}-${r(blurX)}-${r(blurY)}-${r(warp)}-${r(freq * 1000)}`.replace(/\./g, '_'), blurX: r(blurX), blurY: r(blurY), warp: r(warp), freq};
  return {kind: 'svg', black: 0, noise: 0, press: 0, step: 0, label: '', seed, filter};
};

type Kernel = (l: Look, k: number, f: {W: number; H: number; seed: number; frame: number; out: boolean}) => void;
const kernels: Record<string, Kernel> = {
  fade: (l, k) => void (l.opacity *= k),
  zoomSmall: (l, k) => {
    l.scale *= 0.55 + 0.45 * k;
    l.opacity *= Math.min(1, k * 3);
  },
  zoomBig: (l, k) => {
    l.scale *= 1.6 - 0.6 * k;
    l.opacity *= Math.min(1, k * 3);
  },
  pop: (l, k) => {
    l.scale *= Math.max(0, 0.2 + 0.8 * k);
    l.opacity *= Math.min(1, k * 4);
  },
  fromBelow: (l, k, f) => void (l.ty += (1 - k) * f.H * 0.6),
  fromAbove: (l, k, f) => void (l.ty -= (1 - k) * f.H * 0.6),
  fromRight: (l, k, f) => void (l.tx += (1 - k) * f.W),
  fromLeft: (l, k, f) => void (l.tx -= (1 - k) * f.W),
  spin: (l, k) => {
    l.rotate -= (1 - k) * 360;
    l.scale *= 0.2 + 0.8 * k;
    l.opacity *= Math.min(1, k * 2);
  },
  swivel: (l, k) => {
    l.rotateY += (1 - k) * 90;
    l.opacity *= Math.min(1, k * 2);
  },
  steady: (l, k) => {
    l.scale *= 1.08 - 0.08 * k;
    l.ty += (1 - k) * 30;
    l.opacity *= Math.min(1, 0.4 + k);
  },
  blur: (l, k) => {
    l.blur += (1 - k) * 40;
    l.opacity *= Math.min(1, k * 2);
  },
  brighten: (l, k) => void (l.brightness *= 1 + (1 - k) * 3),
  darken: (l, k) => void (l.brightness *= k),
  flash: (l, k) => void (l.flash = Math.max(l.flash, 1 - k)),
  glitch: (l, k, f) => {
    if (k >= 1) return;
    const n = Math.floor(f.frame / 2);
    const r = (s: string) => random(`${f.seed}-${s}-${n}`) * 2 - 1;
    const a = 1 - k;
    l.tx += r('x') * 60 * a;
    l.ty += r('y') * 14 * a;
    l.skewX += r('s') * 12 * a;
    l.hue += r('h') * 120 * a;
    l.opacity *= random(`${f.seed}-o-${n}`) < a * 0.35 ? 0.35 : 1;
  },
  clickOpen: (l, k, f) => {
    if (k >= 1) return;
    const i = 1 - k;
    l.clip = `inset(${i * f.H * 0.44}px ${i * f.W * 0.44}px round ${40 + i * 160}px)`;
    l.brightness *= 1 + i * 0.6;
  },
  softMask: (l, k, f) => {
    if (k >= 1) return;
    const r = k * Math.hypot(f.W, f.H) * 0.6;
    l.mask = `radial-gradient(circle at 50% 50%, black ${r}px, transparent ${r + 260}px)`;
  },
  // the user an old TV. A bright line opens from the middle, then the picture opens from that line.
  tv: (l, k, f) => {
    if (k >= 1) return;
    const lineY = f.H / 2 - 5;
    if (k < 0.3) {
      l.clip = `inset(${lineY}px ${(1 - k / 0.3) * f.W * 0.5}px)`;
      l.brightness *= 5;
    } else {
      const p = (k - 0.3) / 0.7;
      l.clip = `inset(${(1 - p) * lineY}px 0px)`;
      l.brightness *= 1 + (1 - p) * 3;
    }
  },
  // the user finding the frequency. Black, then static, then the picture gets clearer.
  frequency: (l, k, f) => {
    if (k >= 1) return;
    const n = Math.floor(f.frame / 2);
    const a = 1 - k;
    l.tx += (random(`${f.seed}-fx-${n}`) * 2 - 1) * 46 * a;
    l.skewX += (random(`${f.seed}-fs-${n}`) * 2 - 1) * 5 * a;
    l.opacity *= k;
    l.fx = {kind: 'static', black: k < 0.2 ? 1 - k / 0.2 : 0, noise: k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8, press: 0, step: 0, label: '', seed: (f.seed % 900) + f.frame};
  },
  // the user software. An arrow presses a button, then the picture opens like a window.
  software: (l, k, f) => {
    if (k >= 1) return;
    const open = k < 0.5 ? 0 : (k - 0.5) / 0.5;
    if (k < 0.5) l.opacity = 0;
    else {
      const i = 1 - open;
      l.clip = `inset(${i * f.H * 0.44}px ${i * f.W * 0.44}px round ${40 + i * 160}px)`;
    }
    const s = k / 0.5;
    l.fx = {kind: 'software', black: k < 0.5 ? 1 : 0, noise: 0, press: s > 0.4 && s < 0.85 ? 1 : 0, step: s, label: f.out ? 'STOP' : 'START', seed: f.seed};
  },
  // 2026-11-04 montage additions (standard transitions, our own versions of common montage moves).
  // Whip pan: a very fast sideways move with a strong horizontal motion blur that peaks in the middle of the move.
  whip: (l, k, f) => {
    const a = 1 - k;
    l.tx += (f.out ? -1 : 1) * a * f.W * 1.15;
    l.sx *= 1 + 0.18 * a;
    if (a > 0.001) l.fx = svgFx(f.seed, 70 * Math.sin(Math.min(1, a) * Math.PI) + 30 * a, 0, 0, 0);
  },
  // Zoom blur: a hard zoom with a blur, and a slight turn.
  zoomBlur: (l, k, f) => {
    const a = 1 - k;
    l.scale *= 1 + 1.3 * a;
    l.blur += 26 * a;
    l.rotate += (f.out ? 1 : -1) * 7 * a;
    l.opacity *= Math.min(1, k * 2 + 0.25);
  },
  // Film burn: an uneven, glowing orange and white edge eats across the clip from one corner (the glow is drawn by
  // AnimFx; the footage keeps its colours).
  burn: (l, k, f) => {
    if (k >= 1) return;
    // The edge runs from the bottom left corner to the top right one; the flame drawn on it makes it uneven.
    const front = k * 1.15 - 0.05;
    const p = front * 100;
    l.mask = `linear-gradient(to top right, #000 ${p - 1}%, transparent ${p + 1}%)`;
    l.fx = {kind: 'burn', black: 0, noise: 0, press: 0, step: k, label: '', seed: f.seed, burn: {front}};
  },
  // Clock wipe: a wedge sweeps round the middle like a clock hand.
  clock: (l, k) => {
    if (k >= 1) return;
    const d = k * 360;
    l.mask = `conic-gradient(from 0deg at 50% 50%, #000 ${d}deg, transparent ${d + 0.6}deg)`;
  },
  // Venetian blinds: horizontal slats open one after the other.
  blinds: (l, k) => {
    if (k >= 1) return;
    const n = 10;
    const h = 100 / n;
    const stops = Array.from({length: n}, (_, i) => {
      const p = Math.min(1, Math.max(0, k * 1.45 - i * 0.045));
      const top = i * h;
      return `#000 ${top}%, #000 ${top + p * h}%, transparent ${top + p * h}%, transparent ${top + h}%`;
    });
    l.mask = `linear-gradient(to bottom, ${stops.join(', ')})`;
  },
  // Book flip: the clip turns like a page around its left edge, the fold side darker.
  book: (l, k) => {
    const a = 1 - k;
    l.origin = 'left center';
    l.rotateY += 96 * a;
    l.brightness *= 1 - 0.45 * a;
    if (a > 0.001) l.mask = `linear-gradient(to right, #000 ${100 - 55 * a}%, rgba(0,0,0,${1 - 0.65 * a}))`;
    if (a > 0.96) l.opacity *= (1 - a) / 0.04;
  },
  // Ripple warp: the picture wobbles in waves that grow, while it blends in or out.
  ripple: (l, k, f) => {
    const a = 1 - k;
    l.opacity *= Math.min(1, k * 1.8);
    l.blur += 2 * a;
    if (a > 0.001) l.fx = svgFx(f.seed, 0, 0, 120 * a, 0.012 + 0.004 * Math.sin(f.frame * 0.35));
  },
  // the user a video game. Black screen with blinking words, then the picture comes in big square pixels.
  game: (l, k, f) => {
    if (k >= 1) return;
    if (k < 0.5) l.opacity = 0;
    l.fx = {kind: 'game', black: k < 0.5 ? 1 : 0, noise: 0, press: Math.floor(f.frame / 6) % 2 === 0 ? 1 : 0.15, step: k < 0.5 ? 0 : (k - 0.5) / 0.5, label: f.out ? 'GAME OVER' : 'PRESS START', seed: f.seed};
  },
};

// [name, label, kernel] for each list. Labels are what the editing page shows.
export const animIn = [
  ['fade', 'Fade in', 'fade'],
  ['steadyIn', 'Settle in', 'steady'],
  ['zoomIn', 'Grow in', 'zoomSmall'],
  ['zoomOut', 'Shrink in', 'zoomBig'],
  ['pop', 'Pop in', 'pop'],
  ['clickOpen', 'Snap open', 'clickOpen'],
  ['brightenIn', 'Light up in', 'brighten'],
  ['flash', 'Flash in', 'flash'],
  ['glitch', 'Glitch in', 'glitch'],
  ['blurIn', 'Blur fade in', 'blur'],
  ['spin', 'Spin in', 'spin'],
  ['swivel', 'Swivel in', 'swivel'],
  ['softMask', 'Round reveal in', 'softMask'],
  ['slideUp', 'Slide up in', 'fromBelow'],
  ['slideDown', 'Slide down in', 'fromAbove'],
  ['slideLeft', 'Slide left in', 'fromRight'],
  ['slideRight', 'Slide right in', 'fromLeft'],
  ['tvOn', 'TV on', 'tv'],
  ['softwareOn', 'Start button', 'software'],
  ['gameOn', 'Video game on', 'game'],
  ['signalOn', 'Find the signal', 'frequency'],
  ['whipPan', 'Whip pan in', 'whip'],
  ['zoomBlur', 'Zoom blur in', 'zoomBlur'],
  ['filmBurn', 'Film burn in', 'burn'],
  ['clockWipe', 'Clock wipe in', 'clock'],
  ['blinds', 'Venetian blinds in', 'blinds'],
  ['bookFlip', 'Book flip in', 'book'],
  ['rippleWarp', 'Ripple warp in', 'ripple'],
] as const;
export const animOut = [
  ['fade', 'Fade out', 'fade'],
  ['zoomIn', 'Grow out', 'zoomBig'],
  ['zoomOut', 'Shrink out', 'zoomSmall'],
  ['pop', 'Pop out', 'pop'],
  ['clickClose', 'Snap close', 'clickOpen'],
  ['brightenOut', 'Light up out', 'brighten'],
  ['darken', 'Fade to black', 'darken'],
  ['flash', 'Flash out', 'flash'],
  ['glitch', 'Glitch out', 'glitch'],
  ['blurOut', 'Blur out', 'blur'],
  ['spin', 'Spin out', 'spin'],
  ['swivel', 'Swivel out', 'swivel'],
  ['softMask', 'Round reveal out', 'softMask'],
  ['slideUp', 'Slide up out', 'fromAbove'],
  ['slideDown', 'Slide down out', 'fromBelow'],
  ['slideLeft', 'Slide left out', 'fromLeft'],
  ['slideRight', 'Slide right out', 'fromRight'],
  ['tvOff', 'TV off', 'tv'],
  ['softwareOff', 'Stop button', 'software'],
  ['gameOff', 'Video game off', 'game'],
  ['signalOff', 'Lose the signal', 'frequency'],
  ['whipPan', 'Whip pan out', 'whip'],
  ['zoomBlur', 'Zoom blur out', 'zoomBlur'],
  ['filmBurn', 'Film burn out', 'burn'],
  ['clockWipe', 'Clock wipe out', 'clock'],
  ['blinds', 'Venetian blinds out', 'blinds'],
  ['bookFlip', 'Book flip out', 'book'],
  ['rippleWarp', 'Ripple warp out', 'ripple'],
] as const;
// These tell a little story, so they start longer than the usual half second (seconds).
export const animLongLength: Record<string, number> = {tvOn: 0.8, tvOff: 0.7, softwareOn: 1.4, softwareOff: 1.4, gameOn: 1.4, gameOff: 1.4, signalOn: 1.2, signalOff: 1.2, filmBurn: 0.8, clockWipe: 0.7, blinds: 0.7, bookFlip: 0.7, rippleWarp: 0.8};
// Played at an even pace, so each stage of the story is seen.
const evenPace = ['tv', 'frequency', 'software', 'game', 'burn', 'clock', 'blinds'];
export const animCombo = [
  ['pulse', 'Pulse'],
  ['bounce', 'Bounce'],
  ['flashPulse', 'Flash beat'],
  ['heartbeat', 'Heart beat'],
  ['shake', 'Shake'],
  ['swing', 'Swing'],
  ['float', 'Float'],
  ['slowZoom', 'Slow zoom in'],
  ['glitchBursts', 'Glitch hiccups'],
  ['wobble', 'Wobble'],
] as const;

const names = <T extends readonly (readonly [string, ...string[]])[]>(list: T) => list.map((x) => x[0]) as unknown as [T[number][0], ...T[number][0][]];

export const animSchema = z.object({
  in: z.object({type: z.enum(names(animIn)), duration: z.number().min(0.05).default(0.5)}).optional(),
  out: z.object({type: z.enum(names(animOut)), duration: z.number().min(0.05).default(0.5)}).optional(),
  combo: z.object({type: z.enum(names(animCombo)), speed: z.number().min(0.1).max(5).default(1)}).optional(),
});
export type Anim = z.infer<typeof animSchema>;

const combo = (l: Look, type: string, t: number, total: number, speed: number, f: {seed: number; frame: number}) => {
  const w = t * speed * Math.PI * 2;
  if (type === 'pulse') l.scale *= 1 + 0.04 * Math.sin(w * 1.2);
  else if (type === 'flashPulse') l.brightness *= 1 + 0.45 * Math.pow(Math.max(0, Math.sin(w * 1.5)), 6);
  else if (type === 'heartbeat') {
    const p = (t * speed * 1.2) % 1;
    l.scale *= 1 + 0.06 * (Math.exp(-((p - 0.1) ** 2) / 0.002) + 0.6 * Math.exp(-((p - 0.3) ** 2) / 0.002));
  } else if (type === 'shake') {
    const n = Math.floor(f.frame / 2);
    l.tx += (random(`${f.seed}-sx-${n}`) * 2 - 1) * 10;
    l.ty += (random(`${f.seed}-sy-${n}`) * 2 - 1) * 10;
    l.rotate += (random(`${f.seed}-sr-${n}`) * 2 - 1) * 0.6;
  } else if (type === 'bounce') {
    const p = (t * speed * 1.6) % 1;
    l.ty -= Math.abs(Math.sin(p * Math.PI)) * 26;
    l.scale *= 1 + 0.025 * Math.abs(Math.sin(p * Math.PI));
  } else if (type === 'swing') l.rotate += 4 * Math.sin(w * 0.8);
  else if (type === 'float') l.ty += 18 * Math.sin(w * 0.6);
  else if (type === 'slowZoom') l.scale *= 1 + 0.12 * Math.min(1, t / Math.max(0.1, total));
  else if (type === 'wobble') l.skewX += 3 * Math.sin(w);
  else if (type === 'glitchBursts') {
    const beat = Math.floor(t * speed * 1.5);
    const inBurst = (t * speed * 1.5) % 1 < 0.12 && random(`${f.seed}-b-${beat}`) < 0.7;
    if (inBurst) kernels.glitch(l, 0.2, {W: 1080, H: 1920, out: false, ...f});
  }
};

// The look of an animated item at `frame` of its `durationInFrames`.
export const animLook = (anim: Anim | undefined, frame: number, durationInFrames: number, fps: number, seed: number, W = 1080, H = 1920): Look | null => {
  if (!anim || (!anim.in && !anim.out && !anim.combo)) return null;
  const l = base();
  const f = {W, H, seed, frame, out: false};
  if (anim.combo) combo(l, anim.combo.type, frame / fps, durationInFrames / fps, anim.combo.speed, f);
  if (anim.in) {
    const d = Math.max(1, Math.round(anim.in.duration * fps));
    const p = interpolate(frame, [0, d], [0, 1], clamp);
    const kernel = animIn.find((a) => a[0] === anim.in!.type)?.[2] ?? 'fade';
    if (p < 1) kernels[kernel](l, kernel === 'pop' ? bounceSettle(p) : evenPace.includes(kernel) ? p : easeOut(p), f);
  }
  if (anim.out) {
    const d = Math.max(1, Math.round(anim.out.duration * fps));
    const p = interpolate(durationInFrames - frame, [0, d], [0, 1], clamp);
    const kernel = animOut.find((a) => a[0] === anim.out!.type)?.[2] ?? 'fade';
    if (p < 1) kernels[kernel](l, evenPace.includes(kernel) ? p : 1 - easeIn(1 - p), {...f, out: true});
  }
  return l;
};

export const animCss = (l: Look | null, origin: {x: number; y: number}): React.CSSProperties => {
  if (!l) return {};
  const filters = [l.fx?.filter ? `url(#${l.fx.filter.id})` : '', l.blur > 0.05 ? `blur(${l.blur}px)` : '', l.brightness !== 1 ? `brightness(${l.brightness})` : '', l.hue ? `hue-rotate(${l.hue}deg)` : ''].filter(Boolean);
  return {
    transformOrigin: l.origin ?? `${origin.x}px ${origin.y}px`,
    transform: `perspective(1600px) translate(${l.tx}px, ${l.ty}px) rotate(${l.rotate}deg) rotateY(${l.rotateY}deg) skewX(${l.skewX}deg) scale(${l.scale * l.sx}, ${l.scale})`,
    opacity: l.opacity,
    filter: filters.length ? filters.join(' ') : undefined,
    clipPath: l.clip,
    WebkitMaskImage: l.mask,
    maskImage: l.mask,
  };
};

// A stable number from an item id, so random-looking animations do not change between renders.
export const seedOf = (id: string) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
