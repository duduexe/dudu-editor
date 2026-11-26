import React from 'react';
import {Img, staticFile} from 'remotion';
import {colors, fonts, hardShadow, outline} from '../brand';

// Shared pieces of the Dudu galleries and carousels (2026-11-11, the builder). Our own design, written from
// scratch: every picture sits in a flat sticker card (retro window, instant photo or plain) with the dark purple
// outline and the hard shadow of the brand, on the light lilac background. Nothing here comes from another library.

export type FrameStyle = 'window' | 'photo' | 'plain';
export type GCtx = {
  t: number; // seconds since the item started
  ts: number; // the same, times the "speed" option
  d: number; // the item's length in seconds
  dir: 1 | -1; // "direction" option: left (1) or right (-1)
  labels: string[];
  images: string[]; // the user's pictures; empty = the drawn demo pictures
  frame: FrameStyle;
  opts: Record<string, unknown>;
};
export type Pose = {x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; s?: number; o?: number; w?: number; h?: number; img?: number; wash?: number; hot?: boolean; zi?: number};

export const D = Math.PI / 180;
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const wrap = (v: number, n: number) => ((v % n) + n) % n;
export const smooth = (x: number) => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};
// goes a little too far, then settles (the brand's bounce)
export const backOut = (x: number) => {
  const c = clamp01(x);
  const s = 1.70158;
  return 1 + (s + 1) * Math.pow(c - 1, 3) + s * Math.pow(c - 1, 2);
};
// Counts 0, 1, 2 ... : holds still, then clicks to the next number with a small bounce.
export const stepper = (t: number, beat = 1.1, move = 0.45) => Math.floor(t / beat) + backOut(((t % beat) - (beat - move)) / move);

export const defaultLabels = ['Plan', 'Script', 'Record', 'Edit', 'Caption', 'Cover', 'Post', 'Review'];
// Silkscreen has no . _ - : ! ? characters: they become spaces.
export const roxbyte = (s: string) => s.replace(/[._\-:!?]/g, ' ').replace(/\s+/g, ' ').trim();
const srcOf = (s: string) => (/^(data:|https?:|\/)/.test(s) ? s : staticFile(s));

const sparkle = 'M50 0 C55 35 65 45 100 50 C65 55 55 65 50 100 C45 65 35 55 0 50 C35 45 45 35 50 0Z';
const demoBg = [colors.lilacNew, colors.lime, colors.orange, colors.lightLilacNew, colors.lilacNew, colors.lightLilacNew, colors.lime, colors.orange];

// Demo pictures, drawn here (no files, no internet): flat brand posters with a number.
const DemoPic: React.FC<{i: number}> = ({i}) => {
  const k = wrap(i, 8);
  const bg = demoBg[k];
  const pop = bg === colors.orange ? colors.lime : colors.orange;
  const soft = bg === colors.lightLilacNew ? colors.lilacNew : colors.lilacMist;
  const ink = colors.darkPurple;
  return (
    <svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" style={{position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block'}}>
      <rect width={300} height={400} fill={bg} />
      {k % 4 === 0 ? (
        <>
          <path d={sparkle} transform="translate(60 70) scale(1.8)" fill={soft} stroke={ink} strokeWidth={2.4} strokeLinejoin="round" />
          <path d={sparkle} transform="translate(206 44) scale(0.5)" fill={pop} stroke={ink} strokeWidth={7} strokeLinejoin="round" />
        </>
      ) : null}
      {k % 4 === 1 ? (
        <>
          <circle cx={196} cy={150} r={74} fill={pop} stroke={ink} strokeWidth={4} />
          <path d="M-10 250 C50 205 100 295 160 250 S270 205 320 250 V410 H-10Z" fill={soft} stroke={ink} strokeWidth={4} />
        </>
      ) : null}
      {k % 4 === 2
        ? [[40, 50, 70], [130, 96, 96], [214, 36, 52], [52, 170, 48], [222, 200, 44]].map(([x, y, s], j) => (
            <rect key={j} x={x} y={y} width={s} height={s} fill={j % 2 ? pop : soft} stroke={ink} strokeWidth={4} />
          ))
        : null}
      {k % 4 === 3 ? (
        <>
          {[0, 1, 2, 3, 4].map((j) => (
            <rect key={j} x={-80} y={20 + j * 62} width={460} height={26} fill={j % 2 ? pop : soft} stroke={ink} strokeWidth={4} transform="rotate(-16 150 200)" />
          ))}
        </>
      ) : null}
      <text x={24} y={372} fontFamily={fonts.title} fontSize={86} fill={ink}>{`0${k + 1}`}</text>
    </svg>
  );
};

// One picture: the user's file when given, else a demo poster.
export const Pic: React.FC<{c: GCtx; i: number}> = ({c, i}) =>
  c.images.length ? (
    <Img src={srcOf(c.images[wrap(i, c.images.length)])} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block'}} />
  ) : (
    <DemoPic i={i} />
  );
export const labelOf = (c: GCtx, i: number) => c.labels[wrap(i, c.labels.length)] ?? '';

// The sticker card around a picture. "hot" = the card in focus (orange shadow, the only highlight colour).
export const Card: React.FC<{c: GCtx; i: number; w: number; h: number; wash?: number; hot?: boolean}> = ({c, i, w, h, wash = 0, hot = false}) => {
  const ink = colors.darkPurple;
  const small = Math.min(1, w / 300);
  const bar = Math.round(46 * small);
  const label = labelOf(c, i);
  const shell: React.CSSProperties = {
    position: 'absolute', left: -w / 2, top: -h / 2, width: w, height: h, boxSizing: 'border-box', overflow: 'hidden',
    border: `${outline}px solid ${ink}`, boxShadow: `${hardShadow}px ${hardShadow}px 0 ${hot ? colors.orange : ink}`, background: '#FFFFFF',
  };
  const veil = wash > 0.01 ? <div style={{position: 'absolute', inset: 0, background: colors.lilacMist, opacity: wash}} /> : null;
  if (c.frame === 'photo') {
    const pad = Math.round(16 * small);
    const foot = Math.round(64 * small);
    return (
      <div style={{...shell, borderRadius: 8}}>
        <div style={{position: 'absolute', left: pad, top: pad, right: pad, bottom: foot, overflow: 'hidden', border: `3px solid ${ink}`, boxSizing: 'border-box'}}>
          <Pic c={c} i={i} />
        </div>
        <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: foot, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: fonts.handwritten, fontSize: Math.round(52 * small), color: ink, whiteSpace: 'nowrap'}}>{label}</div>
        {veil}
      </div>
    );
  }
  if (c.frame === 'plain') {
    return (
      <div style={{...shell, borderRadius: 22}}>
        <Pic c={c} i={i} />
        {veil}
      </div>
    );
  }
  return (
    <div style={{...shell, borderRadius: 18}}>
      <div style={{position: 'absolute', left: 0, top: 0, right: 0, height: bar, background: colors.lime, borderBottom: `${outline}px solid ${ink}`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: Math.round(7 * small), padding: `0 ${Math.round(12 * small)}px`}}>
        {[colors.orange, '#FFFFFF', '#FFFFFF'].map((f, j) => (
          <div key={j} style={{width: Math.round(14 * small), height: Math.round(14 * small), background: f, border: `3px solid ${ink}`, boxSizing: 'border-box', flex: 'none'}} />
        ))}
        <div style={{marginLeft: Math.round(8 * small), fontFamily: fonts.label, fontSize: Math.round(22 * small), color: ink, textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden'}}>{roxbyte(label)}</div>
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, top: bar, bottom: 0, overflow: 'hidden'}}>
        <Pic c={c} i={i} />
      </div>
      {veil}
    </div>
  );
};

// Places n cards from one small rule (where is card i now). flat = no 3D, the order comes from "zi".
export const Stage: React.FC<{
  c: GCtx; n: number; w?: number; h?: number; persp?: number; flat?: boolean; pop?: boolean;
  pose: (i: number, n: number) => Pose; world?: string; under?: React.ReactNode; over?: React.ReactNode;
}> = ({c, n, w = 300, h = 400, persp = 1400, flat = false, pop = true, pose, world, under, over}) => (
  <div style={{position: 'absolute', inset: 0, perspective: flat ? undefined : persp, overflow: 'hidden'}}>
    <div style={{position: 'absolute', left: 540, top: 960, transformStyle: flat ? undefined : 'preserve-3d', transform: world}}>
      {under}
      {Array.from({length: n}, (_, i) => {
        const p = pose(i, n);
        // each card pops in, one after the other
        const born = pop ? backOut((c.t - 0.05 - i * (0.5 / n)) / 0.4) : 1;
        const cw = p.w ?? w;
        const ch = p.h ?? h;
        return (
          <div
            key={i}
            style={{
              position: 'absolute', transformStyle: flat ? undefined : 'preserve-3d', opacity: (p.o ?? 1) * (born > 0.02 ? 1 : 0), zIndex: Math.round(p.zi ?? 0),
              transform: `translate3d(${p.x ?? 0}px, ${p.y ?? 0}px, ${flat ? 0 : (p.z ?? 0)}px) rotateY(${p.ry ?? 0}deg) rotateX(${p.rx ?? 0}deg) rotateZ(${p.rz ?? 0}deg) scale(${(p.s ?? 1) * Math.max(0.001, born)})`,
            }}
          >
            <Card c={c} i={p.img ?? i} w={cw} h={ch} wash={p.wash} hot={p.hot} />
          </div>
        );
      })}
      {over}
    </div>
  </div>
);
