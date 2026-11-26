import React from 'react';
import {AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, fonts} from '../brand';
import {clamp} from '../anim';
import {EffectProps, useProgress} from './common';

// 2026-11-07, made for the Reel Library phone video. Our own drawings, brand colours only.

const inOut = Easing.bezier(0.65, 0, 0.35, 1);
const nums = (label: string, dv: number[]) => {
  const p = (label || '').split(',').map((s) => s.trim());
  return dv.map((d, i) => (p[i] !== undefined && p[i] !== '' && Number.isFinite(Number(p[i])) ? Number(p[i]) : d));
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ---------- Liquid chrome background ----------
// A full-screen liquid chrome surface (brand texture "liquid chrome with orange"): bands of dark purple, neon purple,
// lilac, white shine and a touch of orange, warped like melted metal and slowly flowing. Neon purple only lives
// inside the chrome, as the brand guide asks. A soft dark purple veil keeps light text with a dark edge readable.
// Used by shrinkToFrame (background "chrome") and free to reuse anywhere as a background.
export const LiquidChrome: React.FC<{veil?: number}> = ({veil = 0.28}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const id = React.useId().replace(/:/g, '');
  const shift = t * 170;
  const warp = 430 + 70 * Math.sin(t * 1.1);
  const stops: [number, string][] = [
    [0, colors.darkPurple],
    [0.1, colors.neonPurple],
    [0.2, colors.lilacNew],
    [0.255, '#FFFFFF'],
    [0.3, colors.lightLilacNew],
    [0.4, colors.darkPurple],
    [0.55, colors.darkPurple],
    [0.64, colors.neonPurple],
    [0.73, colors.lilacNew],
    [0.77, colors.lilacMist],
    [0.8, colors.orange],
    [0.86, colors.lilacNew],
    [1, colors.darkPurple],
  ];
  return (
    <AbsoluteFill style={{background: colors.darkPurple, overflow: 'hidden'}}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
        <defs>
          <linearGradient id={`${id}b`} gradientUnits="userSpaceOnUse" x1={0} y1={-shift} x2={620} y2={980 - shift} spreadMethod="repeat">
            {stops.map(([o, c]) => (
              <stop key={o} offset={o} stopColor={c} />
            ))}
          </linearGradient>
          <filter id={`${id}w`} x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.0017 0.0024" numOctaves={2} seed={11} result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale={warp} xChannelSelector="R" yChannelSelector="G" result="d" />
            <feGaussianBlur in="d" stdDeviation={1.5} />
          </filter>
          <radialGradient id={`${id}s`} cx="30%" cy="18%" r="60%">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity={0.35} />
            <stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </radialGradient>
        </defs>
        <rect x={-400} y={-400} width={1880} height={2720} fill={`url(#${id}b)`} filter={`url(#${id}w)`} />
        <rect x={0} y={0} width={1080} height={1920} fill={`url(#${id}s)`} />
        <rect x={0} y={0} width={1080} height={1920} fill={colors.darkPurple} opacity={veil} />
      </svg>
    </AbsoluteFill>
  );
};

// ---------- Light lilac liquid chrome background ----------
// 2026-11-22: their preferred cover background (light lilac with ribbons of liquid chrome, covers/261113_liquid_chrome_
// cover_background_v01.png) made alive: the ribbons wave slowly like liquid, the picture breathes a little and a soft
// white light glides over it. t = seconds (pass the time of the scene, so a scene cut into several items stays smooth).
export const LightChrome: React.FC<{t: number}> = ({t}) => {
  const id = React.useId().replace(/:/g, '');
  const dx = 190 * Math.sin(t * 0.62);
  const dy = 150 * Math.cos(t * 0.5);
  const sheen = ((t * 0.32 + 0.15) % 1.3) * 2200 - 700;
  return (
    <AbsoluteFill style={{background: colors.lightLilacNew, overflow: 'hidden'}}>
      <svg width={0} height={0} style={{position: 'absolute'}}>
        <defs>
          <filter id={`${id}l`} filterUnits="userSpaceOnUse" x={-300} y={-300} width={1840} height={2700} colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.0026 0.0021" numOctaves={1} seed={4} result="n" />
            <feOffset in="n" dx={dx} dy={dy} result="m" />
            <feDisplacementMap in="SourceGraphic" in2="m" scale={150} xChannelSelector="R" yChannelSelector="G" result="d" />
            <feGaussianBlur in="d" stdDeviation={2.2} />
</filter>
        </defs>
      </svg>
      <Img src={staticFile('covers/261113_liquid_chrome_cover_background_v01.png')} style={{position: 'absolute', left: -80, top: -120, width: 1240, height: 2204, maxWidth: 'none', filter: `url(#${id}l)`, transform: `scale(${1.02 + 0.02 * Math.sin(t * 0.9)})`}} />
      <div style={{position: 'absolute', left: -300, top: sheen, width: 1700, height: 260, rotate: '-24deg', background: 'linear-gradient(180deg, rgba(255,255,255,0), rgba(255,255,255,0.3), rgba(255,255,255,0))'}} />
    </AbsoluteFill>
  );
};

// ---------- Button cover (graphics animation) ----------
// Fixes a cut-off or messy button in a screen recording: a plain patch hides the original (cover colour = the page
// colour of the recording, so nothing shows), and a clean drawn button pops in next to it, whole and inside the safe
// zone. At "click" it presses, a lime tick draws itself, the label changes (Copy > Copied) and a few lime sparks fly.
// text = "before|after|coverColour" (default "Copy|Copied|#1A1424"; empty cover colour = no patch).
// label = "x,y,w,h,click,coverX,coverY,coverW,coverH" (button top left and size in px on 1080 x 1920, click in seconds
// from the start, then the patch box; coverW 0 = no patch). Defaults 690,1348,190,82,0.6,890,1336,190,106.
export const ButtonCover: React.FC<EffectProps> = ({text, label}) => {
  const {frame, d, sec} = useProgress();
  const [x, y, w, h, click, cx, cy, cw, ch] = nums(label, [690, 1348, 190, 82, 0.6, 890, 1336, 190, 106]);
  const [before = 'Copy', after = 'Copied', coverRaw = '#1A1424'] = (text || '').split('|').map((s) => s.trim());
  const cover = /^#[0-9a-f]{3,8}$/i.test(coverRaw) ? coverRaw : '';
  const inP = interpolate(frame, [0, sec(0.3)], [0, 1], {...clamp, easing: bounceSettle});
  const out = interpolate(frame, [d - sec(0.15), d], [1, 0], clamp);
  const press = interpolate(frame, [sec(click), sec(click + 0.07), sec(click + 0.22)], [1, 0.9, 1], clamp);
  const done = frame >= sec(click + 0.05);
  const tick = interpolate(frame, [sec(click + 0.05), sec(click + 0.3)], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  const spark = interpolate(frame, [sec(click + 0.05), sec(click + 0.45)], [0, 1], clamp);
  const fs = Math.round(h * 0.4);
  return (
    <AbsoluteFill>
      {cover && cw > 0 ? <div style={{position: 'absolute', left: cx, top: cy, width: cw, height: ch, background: cover}} /> : null}
      <div
        style={{
          position: 'absolute',
          left: x,
          top: y,
          width: w,
          height: h,
          borderRadius: 20,
          background: done && tick < 1 ? colors.neonPurple : colors.darkPurple,
          border: `4px solid ${colors.lilacNew}`,
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 12,
          fontFamily: fonts.ui,
          fontWeight: 700,
          fontSize: fs,
          color: colors.lilacMist,
          scale: (0.6 + 0.4 * inP) * press,
          opacity: Math.min(1, inP * 2) * out,
          boxShadow: `0 10px 26px ${colors.darkPurple}88`,
        }}
      >
        {done ? (
          <svg width={fs * 1.1} height={fs * 1.1} viewBox="0 0 44 44">
            <path d="M8 23 l10 10 l18 -22" fill="none" stroke={colors.lime} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - tick} />
          </svg>
        ) : (
          <svg width={fs} height={fs} viewBox="0 0 40 40">
            <rect x={13} y={4} width={22} height={24} rx={5} fill="none" stroke={colors.lilacMist} strokeWidth={4} />
            <rect x={5} y={12} width={22} height={24} rx={5} fill={colors.darkPurple} stroke={colors.lilacMist} strokeWidth={4} />
          </svg>
        )}
        <span>{done ? after : before}</span>
      </div>
      {spark > 0 && spark < 1
        ? [-150, -110, -70, -30, 200, 160].map((a, i) => {
            const r = (a * Math.PI) / 180;
            const r0 = 30 + spark * 40;
            const ox = x + w / 2 + Math.cos(r) * (w / 2 + 6);
            const oy = y + h / 2 + Math.sin(r) * (h / 2 + 6);
            return (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  left: ox + Math.cos(r) * r0 * 0.5,
                  top: oy + Math.sin(r) * r0 * 0.5,
                  width: 26,
                  height: 7,
                  borderRadius: 4,
                  background: colors.lime,
                  rotate: `${a}deg`,
                  opacity: 1 - spark,
                }}
              />
            );
          })
        : null}
    </AbsoluteFill>
  );
};

// ---------- Hand sign-off (graphics animation) ----------
// A drawn hand holding an orange pen comes in and writes the lines one after the other (the ink follows the pen tip,
// which bobs like real handwriting), then underlines the last line with an orange swoosh, a little heart pops at its
// end and the hand leaves. Lines are centred on x.
// text = "line 1|line 2|..." (default "xoxo|the projects folder"); the first line is orange, the others light lilac,
// all with a dark purple edge so they read on any background.
// label = "x,y1,size1,y2,size2,gap" (centre x, middle of line 1 and its size, middle of line 2 and the size of the
// other lines, gap between further lines). Defaults 480,800,280,1060,120,150.
const measure = (() => {
  let ctx: CanvasRenderingContext2D | null = null;
  return (txt: string, size: number) => {
    if (typeof document === 'undefined') return txt.length * size * 0.45;
    if (!ctx) ctx = document.createElement('canvas').getContext('2d');
    if (!ctx) return txt.length * size * 0.45;
    ctx.font = `400 ${size}px "Kristi", "Gochi Hand"`;
    return ctx.measureText(txt).width;
  };
})();

const PenHand: React.FC<{x: number; y: number; tilt: number}> = ({x, y, tilt}) => (
  // The pen tip is at (0, 0) of this drawing; the hand and arm go up and to the right, off the page.
  <svg width={420} height={420} viewBox="0 0 420 420" style={{position: 'absolute', left: x - 20, top: y - 400, overflow: 'visible', rotate: `${tilt}deg`, scale: 0.72, transformOrigin: '20px 400px', filter: `drop-shadow(0 14px 18px ${colors.darkPurple}66)`}}>
    <g transform="translate(20,400) rotate(-28)" stroke={colors.darkPurple} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round">
      {/* sleeve and cuff, going off the page */}
      <path d="M268 -118 L560 -190 L600 10 L300 40 Z" fill={colors.lilacNew} />
      <path d="M262 -112 C250 -60 262 0 292 36 L318 30 C290 -6 280 -60 290 -116 Z" fill={colors.lightLilacNew} />
      {/* pen: lilac mist nib, long orange body, dark purple cap behind the hand */}
      <path d="M0 0 L36 -12 L36 12 Z" fill={colors.lilacMist} />
      <rect x={36} y={-15} width={250} height={30} rx={9} fill={colors.orange} />
      <rect x={262} y={-15} width={44} height={30} rx={9} fill={colors.darkPurple} />
      {/* palm, round and big, above the pen */}
      <path d="M150 -40 C150 -120 230 -150 282 -116 C318 -92 318 -24 290 10 C262 40 196 40 168 18 C152 6 150 -14 150 -40 Z" fill={colors.lilacMist} />
      {/* three curled fingers in front of the pen */}
      <path d="M118 -2 C112 -26 136 -38 158 -30 C176 -24 178 2 162 12 C146 20 124 16 118 -2 Z" fill={colors.lilacMist} />
      <path d="M150 20 C146 0 170 -10 190 -2 C206 6 206 30 190 38 C174 44 154 38 150 20 Z" fill={colors.lilacMist} />
      <path d="M186 36 C184 18 206 8 224 16 C240 24 238 46 222 52 C206 58 188 52 186 36 Z" fill={colors.lilacMist} />
      {/* thumb lying along the top of the pen */}
      <path d="M96 -20 C100 -36 130 -44 170 -46 C196 -48 210 -36 200 -24 C186 -12 140 -10 108 -8 C98 -8 94 -14 96 -20 Z" fill={colors.lilacMist} />
      {/* nail and knuckle lines */}
      <path d="M108 -22 C112 -30 122 -32 128 -28" fill="none" strokeWidth={4} />
      <path d="M236 -86 C252 -78 262 -64 264 -48" fill="none" strokeWidth={4} />
    </g>
  </svg>
);

export const HandSign: React.FC<EffectProps> = ({text, label}) => {
  const {frame, fps, d} = useProgress();
  // 7th number of the label (2026-11-22) = speed of the writing (1 = as before, 1.6 = fits in about 2 s).
  const [cx, y1, size1, y2, size2, gap, speed] = nums(label, [480, 800, 280, 1060, 120, 150, 1]);
  const t = (frame / fps) * speed;
  const total = (d / fps) * speed;
  const lines = (text || 'xoxo|My video').split('|').map((s) => s.trim()).filter(Boolean);
  // Line boxes and writing times.
  let at = 0.28;
  const L = lines.map((txt, i) => {
    const size = i === 0 ? size1 : size2;
    const cy = i === 0 ? y1 : y2 + (i - 1) * gap;
    const w = measure(txt, size);
    const dur = 0.3 + txt.length * 0.04 + size / 1000;
    const start = i === 0 ? at : at + 0.2;
    at = start + dur;
    return {txt, size, cy, w, left: cx - w / 2, start, dur};
  });
  const last = L[L.length - 1];
  // Underline swoosh under the last line (quadratic curve), drawn by the pen.
  const uS = at + 0.08;
  const uD = 0.3;
  const ux0 = last.left + last.w * 0.04;
  const ux1 = last.left + last.w * 0.98;
  const uy = last.cy + last.size * 0.5;
  const bez = (q: number) => {
    const p0 = [ux0, uy + 6];
    const p1 = [(ux0 + ux1) / 2, uy + 34];
    const p2 = [ux1, uy - 14];
    const a = (1 - q) * (1 - q);
    const b = 2 * (1 - q) * q;
    const c = q * q;
    return [a * p0[0] + b * p1[0] + c * p2[0], a * p0[1] + b * p1[1] + c * p2[1]];
  };
  const uP = interpolate(t, [uS, uS + uD], [0, 1], {...clamp, easing: inOut});
  const exitS = uS + uD + 0.05;
  const heart = interpolate(t, [uS + uD - 0.05, uS + uD + 0.3], [0, 1], {...clamp, easing: bounceSettle});
  const fadeAll = interpolate(t, [total - 0.2, total], [1, 0], clamp);
  // Pen tip position.
  const tipOnLine = (l: (typeof L)[number], p: number) => {
    const wob = Math.sin(p * Math.max(3, l.txt.length) * Math.PI * 1.6) * l.size * 0.13;
    return [l.left + l.w * p, l.cy + l.size * 0.08 + wob];
  };
  let tip: number[] = [1240, 1700];
  const enter = interpolate(t, [0, L[0].start], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  tip = [lerp(1240, L[0].left, enter), lerp(1700, L[0].cy, enter)];
  L.forEach((l, i) => {
    if (t >= l.start) tip = tipOnLine(l, Math.min(1, (t - l.start) / l.dur));
    const next = L[i + 1];
    const hopS = l.start + l.dur;
    const hopE = next ? next.start : uS;
    if (t > hopS && t < hopE) {
      const q = interpolate(t, [hopS, hopE], [0, 1], {...clamp, easing: inOut});
      const a = tipOnLine(l, 1);
      const b = next ? tipOnLine(next, 0) : bez(0);
      tip = [lerp(a[0], b[0], q), lerp(a[1], b[1], q) - Math.sin(q * Math.PI) * 60];
    }
  });
  if (t >= uS) tip = bez(uP);
  const exit = interpolate(t, [exitS, exitS + 0.35], [0, 1], {...clamp, easing: Easing.in(Easing.cubic)});
  if (t >= exitS) {
    const e = bez(1);
    tip = [lerp(e[0], 1300, exit), lerp(e[1], 2150, exit)];
  }
  const handIn = t < exitS + 0.35;
  const tilt = Math.sin(t * 9) * 2.5;
  const pts = Array.from({length: 25}, (_, i) => bez((i / 24) * uP));
  return (
    <AbsoluteFill style={{opacity: fadeAll}}>
      {L.map((l, i) => {
        const p = interpolate(t, [l.start, l.start + l.dur], [0, 1], clamp);
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: l.left - 40,
              top: l.cy - l.size * 0.62,
              width: l.w + 80,
              textAlign: 'center',
              fontFamily: fonts.handwritten,
              fontSize: l.size,
              lineHeight: 1.2,
              whiteSpace: 'nowrap',
              color: i === 0 ? colors.orange : colors.lightLilacNew,
              WebkitTextStroke: `${Math.max(5, l.size * 0.035)}px ${colors.darkPurple}`,
              paintOrder: 'stroke fill',
              clipPath: `inset(-20% ${(1 - p) * (l.w / (l.w + 80)) * 100 + (40 / (l.w + 80)) * 100}% -20% 0%)`,
              opacity: p > 0 ? 1 : 0,
              rotate: i === 0 ? '-4deg' : '0deg',
            }}
          >
            {l.txt}
          </div>
        );
      })}
      {uP > 0 ? (
        <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
          <polyline points={pts.map((q) => q.join(',')).join(' ')} fill="none" stroke={colors.darkPurple} strokeWidth={20} strokeLinecap="round" strokeLinejoin="round" />
          <polyline points={pts.map((q) => q.join(',')).join(' ')} fill="none" stroke={colors.orange} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : null}
      {heart > 0 ? (
        <svg width={90} height={90} viewBox="0 0 60 60" style={{position: 'absolute', left: Math.min(ux1 + 4, 887 - 90), top: uy - 80, scale: heart, rotate: '12deg'}}>
          <path d="M30 52 C10 38 4 26 8 16 C12 6 26 6 30 18 C34 6 48 6 52 16 C56 26 50 38 30 52 Z" fill={colors.orange} stroke={colors.darkPurple} strokeWidth={4} strokeLinejoin="round" />
        </svg>
      ) : null}
      {handIn ? <PenHand x={tip[0]} y={tip[1]} tilt={tilt} /> : null}
    </AbsoluteFill>
  );
};
