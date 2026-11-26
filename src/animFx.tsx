import React from 'react';
import {random} from 'remotion';
import {colors} from './brand';
import type {LookFx} from './clipAnim';

// What the TV, signal, start button and video game transitions draw over a video clip.
// Full frame, tall or wide: the button and the words are drawn on a 1080 x 1920 page kept in the middle. No Remotion hooks, so the Transitions tiles can show it too.

// Grainy static, drawn small and stretched: chunky like an old TV, and light on the preview.
const Static: React.FC<{seed: number; opacity: number}> = ({seed, opacity}) => {
  const id = `static-${seed}`;
  return (
    <svg viewBox="0 0 270 480" preserveAspectRatio="none" width="100%" height="100%" style={{position: 'absolute', left: 0, top: 0, opacity}}>
      <filter id={id} x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={1} seed={seed} />
        <feColorMatrix values="0.33 0.33 0.33 0 0 0.33 0.33 0.33 0 0 0.33 0.33 0.33 0 0 0 0 0 0 1" />
        <feComponentTransfer>
          <feFuncR type="linear" slope={3.2} intercept={-1.1} />
          <feFuncG type="linear" slope={3.2} intercept={-1.1} />
          <feFuncB type="linear" slope={3.2} intercept={-1.1} />
        </feComponentTransfer>
      </filter>
      <rect width="270" height="480" filter={`url(#${id})`} />
    </svg>
  );
};

const fill: React.CSSProperties = {position: 'absolute', left: 0, top: 0, width: '100%', height: '100%'};
const page: React.CSSProperties = {position: 'absolute', left: '50%', top: '50%', marginLeft: -540, marginTop: -960, width: 1080, height: 1920};
const scanLines: React.CSSProperties = {...fill, background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.28) 0 3px, transparent 3px 9px)'};

const StartButton: React.FC<{fx: LookFx}> = ({fx}) => {
  const y = 860;
  // The arrow glides to the button, then the button sinks while it is pressed.
  const glide = Math.min(1, fx.step / 0.35);
  return (
    <div style={{...fill, background: colors.ink, overflow: 'hidden'}}>
      <div style={page}>
      <div
        style={{
          position: 'absolute',
          left: 240,
          top: y,
          width: 600,
          height: 190,
          borderRadius: 999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: colors.lilac,
          color: colors.ink,
          fontFamily: '"Poppins"',
          fontWeight: 800,
          fontSize: 84,
          letterSpacing: 4,
          transform: `scale(${1 - 0.1 * fx.press})`,
          boxShadow: `0 ${18 * (1 - fx.press)}px 0 ${colors.lightLilac}`,
        }}
      >
        {fx.label}
      </div>
      <svg width={110} height={110} viewBox="0 0 24 24" style={{position: 'absolute', left: 620 + (1 - glide) * 220, top: y + 110 + (1 - glide) * 340}}>
        <path d="M4 2 L4 20 L9 15.5 L12.5 22.5 L15.5 21 L12 14.5 L19 14 Z" fill="#FFFFFF" stroke={colors.ink} strokeWidth={1.2} />
      </svg>
      </div>
    </div>
  );
};

const Blocks: React.FC<{fx: LookFx}> = ({fx}) => {
  // Big square pixels vanish one after another, in the same order at every render.
  const rects: React.ReactNode[] = [];
  for (let c = 0; c < 18; c++)
    for (let r = 0; r < 32; r++) if (random(`${fx.seed}-${c}-${r}`) >= fx.step) rects.push(<rect key={`${c}-${r}`} x={c * 60} y={r * 60} width={61} height={61} fill="#000" />);
  return (
    <svg viewBox="0 0 1080 1920" preserveAspectRatio="none" width="100%" height="100%" style={{position: 'absolute', left: 0, top: 0}}>
      {rects}
    </svg>
  );
};

// The SVG filter a clip uses for a directional blur (Whip pan) or a wave (Ripple warp). Drawn once per id.
const SvgFilter: React.FC<{f: NonNullable<LookFx['filter']>}> = ({f}) => (
  <svg width="0" height="0" style={{position: 'absolute'}}>
    <filter id={f.id} x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
      {f.warp > 0 ? (
        <>
          <feTurbulence type="fractalNoise" baseFrequency={`${f.freq * 0.5} ${f.freq}`} numOctaves={1} seed={3} result="wave" />
          <feDisplacementMap in="SourceGraphic" in2="wave" scale={f.warp} xChannelSelector="R" yChannelSelector="G" result="warped" />
        </>
      ) : null}
      {f.blurX > 0 || f.blurY > 0 ? <feGaussianBlur stdDeviation={`${f.blurX} ${f.blurY}`} /> : null}
    </filter>
  </svg>
);

// Film burn: a flickering orange and white flame edge along the burning line, with a dark scorched band just behind
// it (the burnt-through part shows the next clip; the footage itself keeps its colours).
const Burn: React.FC<{fx: LookFx}> = ({fx}) => {
  const b = fx.burn!;
  const id = `burn-${fx.seed}`;
  // The edge in a 1080 x 1920 page, the same line as the mask: x / 1080 + 1 - y / 1920 = 2 * front.
  // d moves it sideways (negative = into the part that still shows).
  const xAt = (y: number) => 1080 * (2 * b.front - 1 + y / 1920);
  const line = (d: number) => `M ${xAt(-400) + d} -400 L ${xAt(2320) + d} 2320`;
  return (
    <svg viewBox="0 0 1080 1920" preserveAspectRatio="none" style={{...fill, pointerEvents: 'none'}}>
      <defs>
        <filter id={id} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.012 0.02" numOctaves={2} seed={(fx.seed % 50) + Math.floor(fx.step * 40)} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale={110} xChannelSelector="R" yChannelSelector="G" result="d" />
          <feGaussianBlur in="d" stdDeviation="7" />
        </filter>
      </defs>
      <g filter={`url(#${id})`} style={{mixBlendMode: 'multiply'}}>
        <path d={line(-70)} stroke="#5a2a10" strokeWidth={80} opacity={0.55} />
      </g>
      <g filter={`url(#${id})`} style={{mixBlendMode: 'screen'}}>
        <path d={line(-10)} stroke={colors.sunset} strokeWidth={60} />
        <path d={line(0)} stroke="#FFF6D2" strokeWidth={22} />
      </g>
    </svg>
  );
};

export const AnimFx: React.FC<{fx: LookFx}> = ({fx}) => {
  if (fx.kind === 'svg') return fx.filter ? <SvgFilter f={fx.filter} /> : null;
  if (fx.kind === 'burn') return <Burn fx={fx} />;
  if (fx.kind === 'static')
    return (
      <div style={{...fill, overflow: 'hidden'}}>
        <Static seed={fx.seed} opacity={fx.noise} />
        {fx.noise > 0.02 ? <div style={{...scanLines, opacity: fx.noise}} /> : null}
        {fx.black > 0 ? <div style={{...fill, background: '#000', opacity: fx.black}} /> : null}
      </div>
    );
  if (fx.kind === 'software') return fx.black > 0 ? <StartButton fx={fx} /> : null;
  // Video game: a black screen with blinking words, then the picture appears block by block.
  return fx.black > 0 ? (
    <div style={{...fill, background: '#000'}}>
      <div style={{position: 'absolute', left: 0, width: '100%', top: '46%', textAlign: 'center', fontFamily: 'Menlo, "Courier New", monospace', fontWeight: 700, fontSize: 92, letterSpacing: 2, color: colors.sunset, opacity: fx.press}}>{fx.label}</div>
      <div style={scanLines} />
    </div>
  ) : (
    <Blocks fx={fx} />
  );
};
