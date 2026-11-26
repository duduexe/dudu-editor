import React from 'react';
import {AbsoluteFill, Easing, Freeze, interpolate, random, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Video} from '@remotion/media';
import {bounceSettle, colors, fonts} from '../brand';
import {Clip, Cut, EffectProps, Sparkle, Stage} from './common';

// 2026-11-12, made for the video "Reel Library 2" (the free library of 352 templates). The glass look the user asked
// for: frosted glass cards, pills and windows with a thin light rim and a soft sheen, brand colours and fonts only,
// dark purple text on a lilac mist tint, orange as the only highlight. Our own drawings, no licence needed.
// Times in every label are seconds after the start of the item; positions are px on the 1080 x 1920 video.

// ---------- shared pieces (also used by EffectsM.tsx) ----------
export const useT = () => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  return {frame, fps, t: frame / fps, d: durationInFrames / fps};
};
export const lim = (x: number) => Math.max(0, Math.min(1, x));
export const eo = Easing.out(Easing.cubic);
export const ein = Easing.in(Easing.cubic);
export const eio = Easing.inOut(Easing.cubic);
// 0 to 1 between two moments, eased.
export const ramp = (t: number, a: number, b: number, e: (x: number) => number = eo) => e(lim((t - a) / Math.max(0.001, b - a)));
// 0 to 1 with a small bounce at the end.
export const popK = (t: number, at: number, dur = 0.4) => (t < at ? 0 : bounceSettle(lim((t - at) / dur)));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const nums = (label: string, dv: number[]) => {
  const p = (label || '').split(',').map((s) => s.trim());
  return dv.map((d, i) => (p[i] !== undefined && p[i] !== '' && Number.isFinite(Number(p[i])) ? Number(p[i]) : d));
};
export const parts = (text: string, dv: string[]) => {
  const p = (text || '').split('|').map((s) => s.trim());
  return dv.map((d, i) => (p[i] ? p[i] : d));
};

// Frosted glass: the video softly blurred behind it, a lilac mist tint, a thin light rim and a soft shadow.
export const glassCss = (radius = 36, tint = 0.66): React.CSSProperties => ({
  borderRadius: radius,
  background: `linear-gradient(150deg, rgba(250,247,255,${Math.min(1, tint + 0.16)}) 0%, rgba(243,237,255,${tint}) 50%, rgba(230,213,250,${tint}) 100%)`,
  backdropFilter: 'blur(18px) saturate(1.2)',
  WebkitBackdropFilter: 'blur(18px) saturate(1.2)',
  border: '2px solid rgba(255,255,255,0.8)',
  boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.85), inset 0 -1px 0 rgba(197,161,244,0.45), 0 18px 44px rgba(69,39,133,0.26)',
  boxSizing: 'border-box',
});
// A line of light that slides over a glass piece. p = 0 (left, outside) to 1 (right, outside).
export const Sheen: React.FC<{p: number; radius?: number; strength?: number}> = ({p, radius = 36, strength = 0.7}) =>
  p <= 0 || p >= 1 ? null : (
    <div style={{position: 'absolute', inset: 0, borderRadius: radius, overflow: 'hidden', pointerEvents: 'none'}}>
      <div style={{position: 'absolute', top: '-30%', bottom: '-30%', left: `${-45 + p * 190}%`, width: '34%', background: `linear-gradient(90deg, transparent, rgba(255,255,255,${strength}), transparent)`, transform: 'skewX(-20deg)'}} />
    </div>
  );
// Text with a dark purple edge of `w` px that stays outside the letters.
export const edge = (w: number, color: string = colors.darkPurple): React.CSSProperties => ({WebkitTextStroke: `${w * 2}px ${color}`, paintOrder: 'stroke fill'});

// The Claude spark, drawn with code in orange (there is no logo file in the editor).
export const ClaudeSpark: React.FC<{size: number; color?: string; style?: React.CSSProperties}> = ({size, color = colors.orange, style}) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={style}>
    {Array.from({length: 12}).map((_, i) => {
      const len = [40, 31, 37, 29, 39, 33, 36, 30, 40, 32, 35, 28][i];
      return <path key={i} d={`M50 50 L${50 - 4.6} ${50 - len * 0.55} L50 ${50 - len} L${50 + 4.6} ${50 - len * 0.55} Z`} fill={color} stroke={color} strokeWidth={2.4} strokeLinejoin="round" transform={`rotate(${i * 30 + (i % 2) * 4} 50 50)`} />;
    })}
  </svg>
);
// A mouse cursor; (x, y) is its tip.
export const Cursor: React.FC<{x: number; y: number; press?: number; opacity?: number}> = ({x, y, press = 0, opacity = 1}) => (
  <svg width={64} height={64} viewBox="0 0 100 100" style={{position: 'absolute', left: x - 6, top: y - 4, opacity, scale: 1 - press * 0.16, transformOrigin: '10% 6%', filter: 'drop-shadow(0 6px 10px rgba(69,39,133,0.45))'}}>
    <path d="M10 6 L10 82 L32 62 L48 96 L62 90 L46 56 L76 56Z" fill="#FFFFFF" stroke={colors.darkPurple} strokeWidth={6} strokeLinejoin="round" />
  </svg>
);
// Click Spark: a few small orange sparks that fly out from a click. p = 0 to 1.
export const ClickSpark: React.FC<{x: number; y: number; p: number; size?: number}> = ({x, y, p, size = 1}) =>
  p <= 0 || p >= 1 ? null : (
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
      {Array.from({length: 8}).map((_, i) => {
        const a = (i / 8) * Math.PI * 2 + 0.3;
        const r0 = (16 + eo(p) * 46) * size;
        const r1 = r0 + 20 * size * (1 - p);
        return <line key={i} x1={x + Math.cos(a) * r0} y1={y + Math.sin(a) * r0} x2={x + Math.cos(a) * r1} y2={y + Math.sin(a) * r1} stroke={colors.orange} strokeWidth={7 * size} strokeLinecap="round" opacity={1 - p * p} />;
      })}
    </svg>
  );
// A hand-drawn orange circle that draws itself (the Draw Mark look), centred on (x, y).
export const DrawnCircle: React.FC<{x: number; y: number; w: number; h: number; p: number; opacity?: number; width?: number}> = ({x, y, w, h, p, opacity = 1, width = 9}) => {
  if (p <= 0 || opacity <= 0) return null;
  const pts = Array.from({length: 61}).map((_, i) => {
    const a = -Math.PI * 0.6 + (i / 60) * Math.PI * 2.25;
    const r = 1 + 0.05 * Math.sin(i * 0.7);
    return `${i ? 'L' : 'M'} ${(x + Math.cos(a) * (w / 2) * r).toFixed(1)} ${(y + Math.sin(a) * (h / 2) * r).toFixed(1)}`;
  });
  return (
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity, pointerEvents: 'none', overflow: 'visible'}}>
      <path d={pts.join(' ')} stroke={colors.orange} strokeWidth={width} fill="none" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} />
    </svg>
  );
};
// An orange tick that draws itself.
export const DrawnTick: React.FC<{size: number; p: number; style?: React.CSSProperties; color?: string}> = ({size, p, style, color = colors.orange}) => (
  <svg width={size} height={size} viewBox="0 0 44 44" style={style}>
    <path d="M8 23 l10 10 l18 -22" fill="none" stroke={color} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} opacity={p > 0 ? 1 : 0} />
  </svg>
);

// ---------- Row 1: hook title built with Shatter Type, and the "100% FREE" glass pill with Shiny Text ----------
// text = "352|Video Templates|for Claude|100% FREE". label = "pillAt" (default 0.7).
// Glass shards fly together into the letters in the first 0.75 s. The item should end on the frame where the
// Shatter transition breaks the picture (the pieces of that transition carry the title away).
const TITLE = {x: 50, y: 236, w: 990, h: 212};
export const GlassHookTitle: React.FC<EffectProps> = ({text, label}) => {
  const {t} = useT();
  const [pillAt] = nums(label, [0.7]);
  const [big, line1, line2, pill] = parts(text, ['352', 'Video Templates', 'for Claude', '100% FREE']);
  const block = (
    <div style={{position: 'absolute', left: 0, top: 0, width: TITLE.w, height: TITLE.h}}>
      <div style={{position: 'absolute', left: 20, top: 18, fontFamily: fonts.title, fontSize: 150, lineHeight: 1.1, color: colors.orange, whiteSpace: 'nowrap', ...edge(6), filter: 'drop-shadow(0 5px 14px rgba(69,39,133,0.45))'}}>{big}</div>
      <div style={{position: 'absolute', left: 352, top: 34, fontFamily: fonts.title, fontSize: 66, lineHeight: 1.1, color: colors.lightLilacNew, whiteSpace: 'nowrap', ...edge(9), filter: 'drop-shadow(0 5px 14px rgba(69,39,133,0.45))'}}>{line1}</div>
      <div style={{position: 'absolute', left: 354, top: 112, fontFamily: fonts.subtitle, fontSize: 64, lineHeight: 1.1, color: colors.orange, whiteSpace: 'nowrap', ...edge(4)}}>{line2}</div>
    </div>
  );
  // Shards: a jittered grid cut into triangles.
  const cols = 8;
  const rows = 2;
  const P: {x: number; y: number}[][] = [];
  for (let r = 0; r <= rows; r++) {
    P.push([]);
    for (let c = 0; c <= cols; c++) {
      const ex = c === 0 || c === cols;
      const ey = r === 0 || r === rows;
      P[r].push({x: (c / cols) * TITLE.w + (ex ? 0 : (random(`tx${r}${c}`) - 0.5) * 70), y: (r / rows) * TITLE.h + (ey ? 0 : (random(`ty${r}${c}`) - 0.5) * 60)});
    }
  }
  const tris: {x: number; y: number}[][] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const [a, b, cc, dd] = [P[r][c], P[r][c + 1], P[r + 1][c + 1], P[r + 1][c]];
      if ((r + c) % 2) tris.push([a, b, cc], [a, cc, dd]);
      else tris.push([a, b, dd], [b, cc, dd]);
    }
  const built = t >= 0.8;
  const pp = popK(t, pillAt, 0.4);
  const shine = ((t - pillAt - 0.3) % 1) / 0.55;
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: TITLE.x, top: TITLE.y, width: TITLE.w, height: TITLE.h}}>
        {built
          ? block
          : tris.map((tri, i) => {
              const delay = random(`td${i}`) * 0.28;
              const k = ramp(t, delay, delay + 0.48);
              const a = random(`ta${i}`) * Math.PI * 2;
              const dist = (260 + random(`tr${i}`) * 520) * (1 - k);
              const cx = (tri[0].x + tri[1].x + tri[2].x) / 3;
              const cy = (tri[0].y + tri[1].y + tri[2].y) / 3;
              const poly = tri.map((p) => `${p.x.toFixed(1)}px ${p.y.toFixed(1)}px`).join(', ');
              return (
                <div key={i} style={{position: 'absolute', inset: 0, transformOrigin: `${cx}px ${cy}px`, transform: `translate(${Math.cos(a) * dist}px, ${Math.sin(a) * dist * 0.8 - (1 - k) * 120}px) rotate(${(random(`ts${i}`) - 0.5) * 300 * (1 - k)}deg) scale(${1 + (1 - k) * 0.6})`, opacity: Math.min(1, k * 2.4), filter: k < 1 ? `brightness(${1 + (1 - k) * 0.8}) drop-shadow(0 0 ${8 * (1 - k)}px rgba(255,255,255,0.9))` : undefined}}>
                  <div style={{position: 'absolute', inset: 0, clipPath: `polygon(${poly})`}}>
                    {block}
                    <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(120deg, rgba(255,255,255,0.55), rgba(243,237,255,0.12) 60%)', opacity: (1 - k) * 0.9}} />
                  </div>
                </div>
              );
            })}
      </div>
      {pp > 0 ? (
        <div style={{position: 'absolute', left: 700, top: 444, width: 300, height: 76, rotate: '4deg', scale: pp, ...glassCss(38, 0.74), display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: fonts.label, fontSize: 42, letterSpacing: 1, color: colors.darkPurple, whiteSpace: 'nowrap'}}>
          {pill}
          <Sheen p={shine} radius={38} strength={0.85} />
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

// ---------- Row 1: Price Tags in frosted glass, crossed out with Strike Through, then they drop away ----------
// text = "TEMPLATE PACK>$49|EFFECTS PACK>$29". label = "strikeAt,dropAt,x,y" (default 0.9,1.8,70,640).
export const GlassPriceTags: React.FC<EffectProps> = ({text, label}) => {
  const {t} = useT();
  const [strikeAt, dropAt, x0, y0] = nums(label, [0.9, 1.8, 70, 640]);
  const tags = (text || 'TEMPLATE PACK>$49|EFFECTS PACK>$29').split('|').slice(0, 2).map((s) => s.split('>').map((q) => q.trim()));
  return (
    <AbsoluteFill>
      {tags.map(([name, price], i) => {
        const at = i * 0.18;
        const p = popK(t, at, 0.4);
        if (p <= 0) return null;
        const tt = Math.max(0, t - dropAt - i * 0.08);
        const strike = ramp(t, strikeAt + i * 0.16, strikeAt + i * 0.16 + 0.22);
        const sway = Math.sin(t * 2.2 + i * 1.7) * 1.6;
        return (
          <div key={i} style={{position: 'absolute', left: x0 + i * 16, top: y0 + i * 132 + tt * tt * 2600, width: 276, height: 118, rotate: `${(i ? 4 : -5) + sway + tt * (i ? 70 : -60)}deg`, scale: p, opacity: 1 - lim(tt / 0.5), transformOrigin: '12% 50%', ...glassCss(26, 0.72), display: 'flex', flexDirection: 'column', justifyContent: 'center', paddingLeft: 54}}>
            <div style={{position: 'absolute', left: 18, top: 47, width: 22, height: 22, borderRadius: 11, border: `3px solid ${colors.darkPurple}`, boxSizing: 'border-box', background: 'rgba(255,255,255,0.6)'}} />
            <div style={{fontFamily: fonts.label, fontSize: 25, letterSpacing: 1, color: colors.darkPurple, whiteSpace: 'nowrap'}}>{name}</div>
            <div style={{fontFamily: fonts.title, fontSize: 50, lineHeight: 1.05, color: colors.darkPurple}}>{price}</div>
            <Sheen p={ramp(t, at + 0.25, at + 0.8, (v) => v)} radius={26} />
            {strike > 0 ? (
              <svg width={276} height={118} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
                <path d={`M 34 86 L ${34 + 216 * strike} ${86 - 52 * strike}`} stroke={colors.darkPurple} strokeWidth={17} strokeLinecap="round" />
                <path d={`M 34 86 L ${34 + 216 * strike} ${86 - 52 * strike}`} stroke={colors.orange} strokeWidth={10} strokeLinecap="round" />
              </svg>
            ) : null}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// ---------- Rows 2 to 4: Center Flow, glass cards that flow sideways, each playing its own example video ----------
// images = the example videos (mp4 in public/). label = "y,dimAt,undimAt,every" (centre line of the cards, when the
// cards dim and blur for the counter and when they come back, seconds between two cards; default 425,-1,-1,1.2).
// The card in the middle is the biggest and sharp (250 x 333); the side cards are smaller and softly blurred.
// Put the head cut-out (effect headFront) on a layer above so the cards pass behind the head.
const wrapK = (v: number, n: number) => ((((v + n / 2) % n) + n) % n) - n / 2;
export const CenterFlow: React.FC<EffectProps> = ({images, label}) => {
  const {t, fps} = useT();
  const [cy, dimAt, undimAt, every] = nums(label, [425, -1, -1, 1.2]);
  const n = Math.max(1, images.length);
  const u = t / every;
  const pos = Math.floor(u) + eio(lim((u - Math.floor(u)) / 0.7));
  const enter = ramp(t, 0, 0.6);
  const dim = dimAt >= 0 ? Math.min(ramp(t, dimAt, dimAt + 0.3), 1 - ramp(t, undimAt, undimAt + 0.3)) : 0;
  const W = 250;
  const H = 333;
  return (
    <AbsoluteFill style={{maskImage: 'linear-gradient(90deg, transparent 0%, #000 10%, #000 90%, transparent 100%)', WebkitMaskImage: 'linear-gradient(90deg, transparent 0%, #000 10%, #000 90%, transparent 100%)'}}>
      <AbsoluteFill style={{transform: `translateX(${(1 - enter) * 700}px)`, opacity: Math.min(1, enter * 2), filter: dim > 0 ? `brightness(${1 - dim * 0.28}) blur(${dim * 5}px)` : undefined}}>
        {images.map((src, i) => {
          const k = wrapK(i - pos, n);
          const a = Math.abs(k);
          if (a > 2.6) return null;
          const s = 1 - 0.3 * Math.min(1, a) - 0.1 * Math.max(0, a - 1);
          const x = 540 + k * 262 * (1 - 0.05 * a);
          const o = 1 - lim((a - 1.8) / 0.8);
          return (
            <div key={i} style={{position: 'absolute', left: x - W / 2, top: cy - H / 2, width: W, height: H, scale: s, zIndex: 20 - Math.round(a * 4), opacity: o, filter: a > 0.15 ? `blur(${Math.min(a, 2) * 2.2}px)` : undefined, borderRadius: 28, overflow: 'hidden', border: '3px solid rgba(255,255,255,0.85)', boxSizing: 'border-box', boxShadow: `0 ${16 - a * 4}px ${36 - a * 8}px rgba(69,39,133,${0.4 - a * 0.1})`, background: colors.lightLilacNew}}>
              <Video src={staticFile(src)} loop muted trimBefore={Math.round(((i * 0.7) % 2) * fps)} objectFit="cover" style={{position: 'absolute', left: 0, top: 0, width: W - 6, height: H - 6}} />
              <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(150deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 38%)'}} />
            </div>
          );
        })}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------- Head in front: the head cut-out drawn over the layers below, with no shadow or shape around it ----------
// cutout = a cut-out .webm in public/cutouts that starts when this item starts. label = "fadeIn,fadeOut" (default 0.15,0.15).
export const HeadFront: React.FC<EffectProps> = ({cutout, label}) => {
  const {t, d} = useT();
  const [fin, fout] = nums(label, [0.15, 0.15]);
  if (!cutout) return null;
  const o = Math.min(fin > 0 ? lim(t / fin) : 1, fout > 0 ? lim((d - t) / fout) : 1);
  return (
    <AbsoluteFill style={{opacity: o}}>
      <Cut src={cutout} trimStart={0} />
    </AbsoluteFill>
  );
};

// ---------- Rows 2 and 3: Phone Screen Recording in a slim phone with a glass edge ----------
// nextSrc = the screen recording, nextTrimStart = where it starts; the item's "speed" is the speed of the recording.
// label = "x,y,w,h" (default 70,640,270,590). It slides in from the left; give the item an out animation.
export const GlassPhone: React.FC<EffectProps> = ({nextSrc, nextTrimStart, label}) => {
  const {t} = useT();
  const [x, y, w, h] = nums(label, [70, 640, 270, 590]);
  const p = ramp(t, 0, 0.5);
  const pad = 8;
  const bob = Math.sin(t * 1.4) * 4;
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: x - (1 - p) * (x + w + 40), top: y + bob, width: w, height: h, rotate: `${(1 - p) * -8 - 2}deg`, ...glassCss(w * 0.16, 0.5), boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.9), 0 22px 50px rgba(69,39,133,0.4)'}}>
        <div style={{position: 'absolute', left: pad, top: pad, width: w - pad * 2 - 4, height: h - pad * 2 - 4, borderRadius: w * 0.13, overflow: 'hidden', background: colors.darkPurple}}>
          <Clip src={nextSrc} trimStart={nextTrimStart} style={{width: w - pad * 2 - 4, height: h - pad * 2 - 4}} />
          <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(140deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 34%)'}} />
        </div>
        <Sheen p={ramp(t, 0.45, 1.1, (v) => v)} radius={w * 0.16} strength={0.5} />
      </div>
    </AbsoluteFill>
  );
};

// ---------- Row 3: Preloader with Counter on a frosted glass plate ----------
// text = "352|free templates". label = "x,y,w,h,loadStart,landAt,labelAt" (default 240,270,600,320,0.1,1.2,1.3).
// A thin loading line fills from lilac to orange and the digits roll like a meter from 000, each one locking after
// the other; the number is complete at landAt and one line of light sweeps over it.
export const PreloaderCounter: React.FC<EffectProps> = ({text, label}) => {
  const {t} = useT();
  const [x, y, w, h, loadStart, landAt, labelAt] = nums(label, [240, 270, 600, 320, 0.1, 1.2, 1.3]);
  const [value, sub] = parts(text, ['352', 'free templates']);
  const p = popK(t, 0, 0.4);
  const load = ramp(t, loadStart, landAt, (v) => v);
  const digits = value.split('');
  const size = 170;
  const lh = size * 1.06;
  const lab = ramp(t, labelAt, labelAt + 0.35);
  const land = popK(t, landAt, 0.35);
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: x, top: y, width: w, height: h, scale: 0.7 + 0.3 * p, opacity: Math.min(1, p * 2), ...glassCss(44, 0.5)}}>
        <div style={{position: 'absolute', left: 70, right: 70, top: 30, height: 10, borderRadius: 5, background: 'rgba(69,39,133,0.22)', overflow: 'hidden'}}>
          <div style={{width: `${load * 100}%`, height: '100%', borderRadius: 5, background: `linear-gradient(90deg, ${colors.lilacNew}, ${colors.orange})`}} />
        </div>
        <div style={{position: 'absolute', left: 0, right: 0, top: 46, height: lh, display: 'flex', justifyContent: 'center', overflow: 'hidden', scale: 1 + land * (1 - land) * 0.5}}>
          {digits.map((ch, i) => {
            const lock = loadStart + (landAt - loadStart) * [0.5, 0.76, 1][Math.min(2, i + 3 - digits.length < 0 ? 0 : i + 3 - digits.length)];
            const k = ramp(t, loadStart, lock, Easing.out(Easing.quad));
            const target = Number(ch) || 0;
            const turns = 2 + i;
            const posD = (turns * 10 + target) * k;
            const frac = posD - Math.floor(posD);
            const cur = Math.floor(posD) % 10;
            const nxt = (cur + 1) % 10;
            const st: React.CSSProperties = {position: 'absolute', left: 0, right: 0, textAlign: 'center', fontFamily: fonts.title, fontSize: size, lineHeight: `${lh}px`, color: colors.orange, ...edge(6)};
            return (
              <div key={i} style={{position: 'relative', width: size * 0.66, height: lh, filter: k < 1 ? `blur(${(1 - k) * 2.5}px)` : undefined}}>
                <div style={{...st, top: -frac * lh}}>{cur}</div>
                <div style={{...st, top: (1 - frac) * lh}}>{nxt}</div>
              </div>
            );
          })}
        </div>
        <div style={{position: 'absolute', left: 0, right: 0, top: 46 + lh - 6, textAlign: 'center', fontFamily: fonts.subtitle, fontSize: 64, lineHeight: 1.1, color: colors.lightLilacNew, whiteSpace: 'nowrap', opacity: lab, translate: `0 ${(1 - lab) * 16}px`, ...edge(4)}}>{sub}</div>
        <Sheen p={ramp(t, landAt, landAt + 0.55, (v) => v)} radius={44} strength={0.9} />
      </div>
    </AbsoluteFill>
  );
};

// ---------- Row 4: Glass Icons, a frosted glass app tile with the Claude spark, then two smaller tiles ----------
// label = "x,y,second,third,dotAt,toX,toY" (default 70,660,0.9,1.2,1.9,540,425): the big tile pops at 0, the two small
// ones (a plain sparkle and a small robot face, no brand logos) at second and third, and at dotAt a dot of light
// travels from the tiles to (toX, toY).
const Robot: React.FC<{size: number}> = ({size}) => (
  <svg width={size} height={size} viewBox="0 0 100 100">
    <line x1={50} y1={20} x2={50} y2={8} stroke={colors.darkPurple} strokeWidth={6} strokeLinecap="round" />
    <circle cx={50} cy={8} r={6} fill={colors.orange} />
    <rect x={16} y={22} width={68} height={56} rx={18} fill={colors.lilacMist} stroke={colors.darkPurple} strokeWidth={6} />
    <circle cx={37} cy={48} r={7.5} fill={colors.darkPurple} />
    <circle cx={63} cy={48} r={7.5} fill={colors.darkPurple} />
    <path d="M38 64 Q50 71 62 64" stroke={colors.darkPurple} strokeWidth={5} fill="none" strokeLinecap="round" />
  </svg>
);
export const GlassIcons: React.FC<EffectProps> = ({label}) => {
  const {t} = useT();
  const [x, y, t2, t3, dotAt, toX, toY] = nums(label, [70, 660, 0.9, 1.2, 1.9, 540, 425]);
  const B = 230;
  const S = 106;
  const p1 = popK(t, 0, 0.45);
  const p2 = popK(t, t2, 0.4);
  const p3 = popK(t, t3, 0.4);
  const dot = ramp(t, dotAt, dotAt + 0.65, eio);
  const from = {x: x + B * 0.62, y: y + B * 0.5};
  const q = (k: number) => {
    const cx = lerp(from.x, toX, 0.2) - 60;
    const cyy = Math.min(from.y, toY) - 40;
    const a = (1 - k) * (1 - k);
    const b = 2 * (1 - k) * k;
    return {x: a * from.x + b * cx + k * k * toX, y: a * from.y + b * cyy + k * k * toY};
  };
  const float = (ph: number) => Math.sin(t * 1.5 + ph) * 5;
  const ring = ramp(t, dotAt + 0.6, dotAt + 1.1);
  return (
    <AbsoluteFill>
      {p1 > 0 ? (
        <div style={{position: 'absolute', left: x, top: y + float(0), width: B, height: B, scale: p1, ...glassCss(56, 0.6), display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
          <ClaudeSpark size={150} style={{rotate: `${Math.sin(t * 0.9) * 8}deg`, scale: 1 + 0.05 * Math.sin(t * 3), filter: 'drop-shadow(0 6px 12px rgba(239,156,84,0.45))'}} />
          <Sheen p={((t - 0.4) % 2.2) / 0.7} radius={56} />
        </div>
      ) : null}
      {p2 > 0 ? (
        <div style={{position: 'absolute', left: x, top: y + B + 18 + float(1.4), width: S, height: S, scale: p2, ...glassCss(30, 0.64), display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
          <Sparkle size={62} color={colors.darkPurple} style={{rotate: `${t * 30}deg`}} />
        </div>
      ) : null}
      {p3 > 0 ? (
        <div style={{position: 'absolute', left: x + S + 18, top: y + B + 18 + float(2.6), width: S, height: S, scale: p3, ...glassCss(30, 0.64), display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
          <Robot size={76} />
        </div>
      ) : null}
      {dot > 0 && dot < 1
        ? Array.from({length: 9}).map((_, i) => {
            const k = Math.max(0, dot - i * 0.035);
            const pt = q(k);
            const r = 15 - i * 1.4;
            return <div key={i} style={{position: 'absolute', left: pt.x - r, top: pt.y - r, width: r * 2, height: r * 2, borderRadius: r, background: i === 0 ? '#FFFFFF' : colors.orange, opacity: i === 0 ? 1 : 0.55 - i * 0.055, boxShadow: i === 0 ? `0 0 22px 8px rgba(255,255,255,0.85), 0 0 44px 14px ${colors.orange}` : undefined}} />;
          })
        : null}
      {ring > 0 && ring < 1 ? <div style={{position: 'absolute', left: toX - 150, top: toY - 190, width: 300, height: 380, borderRadius: 40, border: '5px solid #FFFFFF', boxShadow: `0 0 30px 6px ${colors.orange}`, opacity: 1 - ring, scale: 0.9 + ring * 0.22, boxSizing: 'border-box'}} /> : null}
    </AbsoluteFill>
  );
};

// ---------- Rows 5 to 8: Option Wheel, a curved wheel of names in frosted glass ----------
// text = the names "A|B|C|D". label = "x,y,w,h,step2,step3,step4,..." (box of the wheel, then the moments the wheel
// turns one step; default box 70,1300,490,220). The name of the moment sits in the middle on a glass pill with an
// orange dot; the others tilt away above and below it, smaller and half see-through.
export const OptionWheel: React.FC<EffectProps> = ({text, label}) => {
  const {t} = useT();
  const names = (text || 'ONE|TWO|THREE').split('|').map((s) => s.trim()).filter(Boolean);
  const raw = (label || '').split(',').map((s) => Number(s.trim())).filter((v) => Number.isFinite(v));
  const [x, y, w, h] = [raw[0] ?? 70, raw[1] ?? 1300, raw[2] ?? 490, raw[3] ?? 220];
  const steps = raw.slice(4);
  let a = 0;
  steps.forEach((s) => (a += ramp(t, s, s + 0.38, Easing.bezier(0.3, 1.4, 0.5, 1))));
  const cy = y + h / 2;
  const p = popK(t, 0, 0.45);
  const widthOf = (s: string) => Math.min(w, 96 + s.length * 20.5);
  const i0 = Math.max(0, Math.min(names.length - 1, Math.floor(a)));
  const i1 = Math.min(names.length - 1, i0 + 1);
  const pillW = lerp(widthOf(names[i0]), widthOf(names[i1]), lim(a - i0));
  const tick = steps.reduce((m, s) => Math.max(m, t >= s && t < s + 0.3 ? 1 - (t - s) / 0.3 : 0), 0);
  return (
    <AbsoluteFill style={{transformOrigin: `${x + 120}px ${cy}px`, transform: `scale(${0.6 + 0.4 * p})`, opacity: Math.min(1, p * 2)}}>
      <div style={{position: 'absolute', left: x, top: cy - 36, width: pillW, height: 72, ...glassCss(36, 0.74), scale: 1 + tick * 0.06, transformOrigin: '0 50%'}}>
        <div style={{position: 'absolute', left: 22, top: 24, width: 20, height: 20, borderRadius: 10, background: colors.orange, boxShadow: `0 0 ${8 + tick * 14}px ${colors.orange}`}} />
        <Sheen p={tick > 0 ? 1 - tick : 0} radius={36} />
      </div>
      <div style={{position: 'absolute', left: x, top: y - 40, width: w, height: h + 80, perspective: 700, perspectiveOrigin: '0% 50%'}}>
        {names.map((nm, i) => {
          const o = i - a;
          const ao = Math.abs(o);
          if (ao > 2.4) return null;
          const act = lim(1 - ao);
          const yy = h / 2 + 40 + Math.sign(o) * (62 * ao - 7 * ao * ao);
          const fs = lerp(26, 32, act);
          return (
            <div key={i} style={{position: 'absolute', left: 56 + ao * ao * 10, top: yy - 30, height: 60, display: 'flex', alignItems: 'center', whiteSpace: 'nowrap', fontFamily: fonts.label, fontSize: fs, letterSpacing: 1, transformOrigin: '0 50%', transform: `rotateX(${-o * 34}deg) rotateZ(${o * 2.5}deg)`, opacity: lim(1 - (ao - 1.3) / 0.9) * lerp(0.62, 1, act)}}>
              <span style={{position: 'absolute', left: 0, color: colors.lightLilacNew, textShadow: '0 2px 10px rgba(69,39,133,0.85), 0 0 3px rgba(69,39,133,0.9)', opacity: 1 - act}}>{nm}</span>
              <span style={{color: colors.darkPurple, opacity: act}}>{nm}</span>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ---------- Row 6: Video on a Laptop, glass look ----------
// The camera pulls back from the full picture and the clip is playing on a slim laptop on the lilac stage; at the
// end it pushes back into the screen. It starts and ends exactly on the full picture, so there is no jump.
// src = the clip, trimStart = where it is at the start of the item. label = "holdAt,pushAt" (default 0.65,1.65).
export const GlassLaptop: React.FC<EffectProps> = ({src, trimStart, label}) => {
  const {t, d} = useT();
  const [holdAt, pushAt] = nums(label, [0.65, 1.65]);
  const sw = 760;
  const sh = 500;
  const top = 610;
  const k = sw / 1080;
  const cxo = (1080 - sw) / 2;
  const cyo = top - (1920 * k - sh) / 2;
  const z0 = 1 / k;
  const ox = cxo / (1 - k);
  const oy = cyo / (1 - k);
  const g = Math.min(ramp(t, 0, holdAt, eio), 1 - ramp(t, pushAt, d, eio));
  const z = lerp(z0, 1, g);
  const tilt = Math.sin(t * 1.3) * 0.6 * g;
  return (
    <AbsoluteFill>
      <Stage />
      <div style={{position: 'absolute', inset: 0, transform: `scale(${z}) rotate(${tilt}deg)`, transformOrigin: `${ox}px ${oy}px`}}>
        {/* soft reflection of the laptop on the stage */}
        <div style={{position: 'absolute', left: 150, top: top + sh + 64, width: 780, height: 70, borderRadius: '50%', background: 'rgba(69,39,133,0.28)', filter: 'blur(26px)', opacity: g}} />
        <div style={{position: 'absolute', left: cxo - 14, top: top - 14, width: sw + 28, height: sh + 30, borderRadius: 26, background: `linear-gradient(160deg, #5a3a9c, ${colors.darkPurple})`, boxShadow: '0 30px 70px rgba(69,39,133,0.35)', opacity: lim(g * 4)}} />
        <div style={{position: 'absolute', left: cxo, top, width: sw, height: sh, borderRadius: lerp(0, 14, lim(g * 3)), overflow: 'hidden'}}>
          <div style={{position: 'absolute', left: 0, top: cyo - top, width: 1080, height: 1920, transform: `scale(${k})`, transformOrigin: '0 0'}}>
            <Clip src={src} trimStart={trimStart} />
          </div>
          <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(125deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.04) 30%, rgba(255,255,255,0) 31%)', opacity: g}} />
        </div>
        {/* slim base */}
        <div style={{position: 'absolute', left: 90, top: top + sh + 16, width: 900, height: 24, borderRadius: '6px 6px 22px 22px', background: `linear-gradient(180deg, #FFFFFF, ${colors.lightLilacNew})`, boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.9), 0 14px 30px rgba(69,39,133,0.3)', opacity: lim(g * 4)}} />
        <div style={{position: 'absolute', left: 470, top: top + sh + 16, width: 140, height: 9, borderRadius: '0 0 9px 9px', background: colors.lilacNew, opacity: lim(g * 4)}} />
      </div>
    </AbsoluteFill>
  );
};

// ---------- Row 8: Paper craft collage, brand version (lilac paper, no cream) ----------
// The picture tears open like a sheet of paper. Behind it: layers of torn paper in lilac mist and light lilac with
// grain and their own shadows, an orange paper sun in halftone dots, torn strips that slide in, two pieces of tape,
// their picture torn out with a white paper edge and moving in small steps (12 pictures a second), then four cut-out
// paper shapes that land around their head. At the end the paper peels away.
// src = the clip, trimStart = where it is at the start of the item. label = "peelAt" (default: 0.35 s before the end).
// Without a full body cut-out their picture is torn out by a paper outline around their head and shoulders (the points of
// BUST below, placed for this video); with a body cut-out in "cutout" the paper outline follows their exactly.
const BUST: [number, number][] = [[70, 1920], [96, 1330], [250, 1150], [282, 930], [262, 660], [338, 492], [470, 404], [610, 384], [752, 412], [866, 540], [906, 760], [872, 1010], [1010, 1130], [1080, 1290], [1080, 1920]];
const torn = (pts: [number, number][], seed: string, amp = 12, closed = true) => {
  const out: string[] = [];
  const n = pts.length;
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.max(1, Math.round(len / 26));
    for (let s = 0; s < steps; s++) {
      const k = s / steps;
      const nx = -(b[1] - a[1]) / (len || 1);
      const ny = (b[0] - a[0]) / (len || 1);
      const j = s === 0 ? 0 : (random(`${seed}${i}-${s}`) - 0.5) * amp * 2;
      out.push(`${(lerp(a[0], b[0], k) + nx * j).toFixed(1)},${(lerp(a[1], b[1], k) + ny * j).toFixed(1)}`);
    }
  }
  if (!closed) out.push(`${pts[n - 1][0]},${pts[n - 1][1]}`);
  return out;
};
const Paper: React.FC<{pts: [number, number][]; seed: string; fill: string; grain: string; dx?: number; dy?: number; rot?: number; origin?: string; rim?: number; opacity?: number}> = ({pts, seed, fill, grain, dx = 0, dy = 0, rot = 0, origin = '540px 960px', rim = 0, opacity = 1}) => {
  const p = torn(pts, seed).join(' ');
  return (
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible', transformOrigin: origin, transform: `translate(${dx}px, ${dy}px) rotate(${rot}deg)`, filter: 'drop-shadow(0 10px 14px rgba(69,39,133,0.32))', opacity}}>
      {rim > 0 ? <polygon points={p} fill="#FFFFFF" stroke="#FFFFFF" strokeWidth={rim * 2} strokeLinejoin="round" /> : null}
      <polygon points={p} fill={fill} />
      <polygon points={p} fill="#FFFFFF" filter={`url(#${grain})`} opacity={0.5} />
    </svg>
  );
};
export const PaperCollage: React.FC<EffectProps> = ({src, trimStart, cutout, label}) => {
  const {frame, fps, t, d} = useT();
  const [peelAt] = nums(label, [-1]);
  const peelT = peelAt >= 0 ? peelAt : d - 0.38;
  const id = React.useId().replace(/:/g, '');
  const grain = `${id}g`;
  // 12 pictures a second: everything made of paper moves in small steps
  const stepFrame = Math.floor(frame / 2.5) * 2.5;
  const ts = stepFrame / fps;
  const tear = ramp(t, 0, 0.5, eio);
  const peel = ramp(t, peelT, d, ein);
  const jig = (s: string, amp = 0.7) => (random(`${s}${Math.floor(ts * 12)}`) - 0.5) * 2 * amp;
  const inK = (at: number, dur = 0.38) => ramp(ts, at, at + dur, eo);
  // the jagged line where the picture tears
  const cut: [number, number][] = [[560, -20], [520, 300], [585, 640], [505, 980], [570, 1320], [515, 1640], [560, 1940]];
  const cutPts = torn(cut, 'cut', 16, false);
  const leftPoly = `polygon(0px -20px, ${cutPts.map((s) => s.split(',').map((v) => `${v}px`).join(' ')).join(', ')}, 0px 1940px)`;
  const rightPoly = `polygon(1080px -20px, ${cutPts.map((s) => s.split(',').map((v) => `${v}px`).join(' ')).join(', ')}, 1080px 1940px)`;
  const bust = torn(BUST, 'bust', 9).join(' ');
  const bustCss = `polygon(${torn(BUST, 'bust', 9).map((s) => s.split(',').map((v) => `${v}px`).join(' ')).join(', ')})`;
  const sun = inK(0.3, 0.6);
  const shapes: {x: number; y: number; at: number; el: React.ReactNode}[] = [
    {x: 150, y: 520, at: 1.15, el: <path d="M0 -62 L16 -20 L62 -18 L26 10 L40 56 L0 28 L-40 56 L-26 10 L-62 -18 L-16 -20 Z" fill={colors.lime} />},
    {x: 930, y: 610, at: 1.4, el: <path d="M-58 -16 L10 -16 L10 -44 L62 4 L10 52 L10 22 L-58 22 Z" fill={colors.darkPurple} transform="rotate(200)" />},
    {x: 160, y: 1060, at: 1.65, el: <g><circle r={58} fill={colors.lilacNew} /><path d="M-18 -30 L34 0 L-18 30 Z" fill={colors.lilacMist} /></g>},
    {x: 800, y: 1150, at: 1.9, el: <path d="M-60 10 C-40 -40 -20 40 0 -10 C20 -50 34 40 60 -6" fill="none" stroke={colors.darkPurple} strokeWidth={15} strokeLinecap="round" />},
  ];
  return (
    <AbsoluteFill>
      <svg width={0} height={0} style={{position: 'absolute'}}>
        <defs>
          <filter id={grain} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={4} result="n" />
            <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.27  0 0 0 0 0.15  0 0 0 0 0.52  0.5 0.5 0.5 0 -0.52" />
            <feComposite in2="SourceGraphic" operator="in" />
          </filter>
        </defs>
      </svg>
      <AbsoluteFill style={{transformOrigin: '0px 0px', transform: `translateY(${peel * 2300}px) rotate(${peel * 16}deg)`}}>
        {/* the stack of paper that replaces the room */}
        <Paper pts={[[-30, -30], [1110, -30], [1110, 1950], [-30, 1950]]} seed="bg" fill={colors.lilacMist} grain={grain} />
        <Paper pts={[[-30, 150], [420, 110], [1110, 190], [1110, 900], [-30, 980]]} seed="l1" fill={colors.lightLilacNew} grain={grain} rim={5} dy={(1 - inK(0.1)) * -900} rot={jig('l1', 0.35)} />
        <Paper pts={[[-30, 1180], [500, 1090], [1110, 1160], [1110, 1950], [-30, 1950]]} seed="l2" fill={colors.lilacNew} grain={grain} rim={5} dy={(1 - inK(0.2)) * 900} rot={jig('l2', 0.35)} />
        {/* orange paper sun printed in halftone dots */}
        <div style={{position: 'absolute', left: 600 - 330, top: 700 - 330 + (1 - sun) * 620, width: 660, height: 660, borderRadius: '50%', background: colors.orange, boxShadow: '0 10px 14px rgba(69,39,133,0.3)', rotate: `${jig('sun', 0.6)}deg`, overflow: 'hidden', border: '7px solid #FFFFFF', boxSizing: 'border-box'}}>
          <div style={{position: 'absolute', inset: 0, backgroundImage: `radial-gradient(circle, ${colors.lilacMist} 34%, transparent 36%)`, backgroundSize: '26px 26px', opacity: 0.55, maskImage: 'linear-gradient(200deg, #000 5%, transparent 75%)', WebkitMaskImage: 'linear-gradient(200deg, #000 5%, transparent 75%)'}} />
        </div>
        {/* torn strips from the left and the right */}
        <Paper pts={[[-40, 300], [470, 262], [480, 372], [-40, 420]]} seed="s1" fill={colors.lilacNew} grain={grain} rim={4} dx={(1 - inK(0.5)) * -620} rot={jig('s1', 0.5)} origin="200px 340px" />
        <Paper pts={[[640, 1338], [1120, 1290], [1120, 1420], [650, 1452]]} seed="s2" fill={colors.lightLilacNew} grain={grain} rim={4} dx={(1 - inK(0.7)) * 620} rot={jig('s2', 0.5)} origin="880px 1370px" />
        <Paper pts={[[-40, 1500], [380, 1470], [390, 1560], [-40, 1600]]} seed="s3" fill={colors.lilacMist} grain={grain} rim={4} dx={(1 - inK(0.85)) * -620} rot={jig('s3', 0.5)} origin="180px 1530px" />
        {/* their picture, torn out with a white paper edge, moving in small steps */}
        <AbsoluteFill style={{transformOrigin: '560px 1300px', transform: `rotate(${jig('her', 0.45)}deg) translate(${jig('herx', 1.6)}px, ${jig('hery', 1.6)}px)`, filter: 'drop-shadow(0 14px 16px rgba(69,39,133,0.4))'}}>
          {cutout ? null : (
            <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
              <polygon points={bust} fill="#FFFFFF" stroke="#FFFFFF" strokeWidth={30} strokeLinejoin="round" />
            </svg>
          )}
          <AbsoluteFill style={cutout ? {filter: 'drop-shadow(8px 0 0 #fff) drop-shadow(-8px 0 0 #fff) drop-shadow(0 -8px 0 #fff) drop-shadow(0 8px 0 #fff)'} : {clipPath: bustCss}}>
            <Freeze frame={stepFrame}>{cutout ? <Cut src={cutout} trimStart={0} /> : <Clip src={src} trimStart={trimStart} />}</Freeze>
          </AbsoluteFill>
        </AbsoluteFill>
        {/* two pieces of tape on the top corners */}
        {[
          {x: 96, y: 270, r: -38, at: 0.95},
          {x: 800, y: 268, r: 36, at: 1.05},
        ].map((tp, i) => {
          const k = popK(ts, tp.at, 0.3);
          return k > 0 ? <div key={i} style={{position: 'absolute', left: tp.x, top: tp.y, width: 190, height: 58, rotate: `${tp.r + jig(`tp${i}`, 0.8)}deg`, scale: 1.5 - 0.5 * k, opacity: 0.86 * lim(k * 2), background: `linear-gradient(180deg, ${colors.lilacMist}, ${colors.lightLilacNew})`, boxShadow: '0 5px 8px rgba(69,39,133,0.28)', clipPath: 'polygon(0% 8%, 4% 0%, 8% 10%, 12% 0%, 96% 0%, 100% 12%, 97% 30%, 100% 52%, 96% 76%, 100% 100%, 5% 100%, 0% 88%, 3% 66%, 0% 44%, 3% 24%)'}} /> : null;
        })}
        {/* four cut-out paper shapes land around their head */}
        {shapes.map((s, i) => {
          const k = popK(ts, s.at, 0.3);
          if (k <= 0) return null;
          const wob = Math.exp(-6 * Math.max(0, ts - s.at - 0.3)) * Math.sin((ts - s.at) * 22) * 9;
          return (
            <svg key={i} width={170} height={170} viewBox="-85 -85 170 170" style={{position: 'absolute', left: s.x - 85, top: s.y - 85, overflow: 'visible', scale: 1.7 - 0.7 * k, opacity: lim(k * 2.5), rotate: `${wob + jig(`sh${i}`, 1.2) + (i - 1.5) * 7}deg`, filter: 'drop-shadow(0 7px 8px rgba(69,39,133,0.38))'}}>
              <g stroke="#FFFFFF" strokeWidth={15} strokeLinejoin="round" strokeLinecap="round">{s.el}</g>
              {s.el}
            </svg>
          );
        })}
      </AbsoluteFill>
      {/* the picture tears open: the two halves of the live picture slide apart */}
      {tear < 1 ? (
        <>
          <AbsoluteFill style={{transform: `translateX(${-tear * 720}px) rotate(${-tear * 7}deg)`, transformOrigin: '0px 1920px', filter: 'drop-shadow(10px 0 0 #FFFFFF) drop-shadow(0 0 18px rgba(69,39,133,0.45))'}}>
            <AbsoluteFill style={{clipPath: leftPoly}}>
              <Clip src={src} trimStart={trimStart} />
            </AbsoluteFill>
          </AbsoluteFill>
          <AbsoluteFill style={{transform: `translateX(${tear * 720}px) rotate(${tear * 7}deg)`, transformOrigin: '1080px 1920px', filter: 'drop-shadow(-10px 0 0 #FFFFFF) drop-shadow(0 0 18px rgba(69,39,133,0.45))'}}>
            <AbsoluteFill style={{clipPath: rightPoly}}>
              <Clip src={src} trimStart={trimStart} />
            </AbsoluteFill>
          </AbsoluteFill>
        </>
      ) : null}
    </AbsoluteFill>
  );
};

// ---------- Row 9: Thought Bubble in frosted glass, with Vapor Type inside ----------
// text = the word (default DREAMT). label = "wordIn,wordFull,wordOut,popAt,x,y,w,h" (default 1.2,1.6,2.0,2.1,70,250,450,330).
// Three small bubbles rise from the head, then the big bubble grows; the word forms out of drifting vapor, is fully
// there at wordFull and drifts away at wordOut; the bubble pops away at popAt.
export const GlassThought: React.FC<EffectProps> = ({text, label}) => {
  const {t} = useT();
  const [wordIn, wordFull, wordOut, popAt, x, y, w, h] = nums(label, [1.2, 1.6, 2.0, 2.1, 70, 250, 450, 330]);
  const word = (text || 'DREAMT').trim();
  const gone = ramp(t, popAt, popAt + 0.22, ein);
  const big = popK(t, 0.22, 0.5);
  const s = big * (1 + gone * 0.18) * (gone >= 1 ? 0 : 1);
  const g = Math.max(1 - ramp(t, wordIn, wordFull, eo), ramp(t, wordOut, wordOut + 0.4, ein));
  const up = ramp(t, wordOut, wordOut + 0.4, ein);
  const small = [
    {cx: x + w + 62, cy: y + h - 148, r: 13, at: 0},
    {cx: x + w + 40, cy: y + h - 178, r: 19, at: 0.08},
    {cx: x + w + 12, cy: y + h - 214, r: 26, at: 0.16},
  ];
  return (
    <AbsoluteFill>
      {small.map((b, i) => {
        const k = popK(t, b.at, 0.3) * (1 - gone);
        return k > 0 ? <div key={i} style={{position: 'absolute', left: b.cx - b.r, top: b.cy - b.r + Math.sin(t * 2 + i) * 3, width: b.r * 2, height: b.r * 2, scale: k, ...glassCss(b.r, 0.6)}} /> : null;
      })}
      {s > 0 ? (
        <div style={{position: 'absolute', left: x, top: y + Math.sin(t * 1.6) * 4, width: w, height: h, scale: s, opacity: 1 - gone, transformOrigin: '100% 70%', ...glassCss(0, 0.5), borderRadius: '46% 54% 52% 48% / 56% 52% 48% 44%'}}>
          <div style={{position: 'absolute', left: '12%', top: '10%', width: '34%', height: '16%', borderRadius: '50%', background: 'rgba(255,255,255,0.6)', filter: 'blur(10px)'}} />
          <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
            <div style={{fontFamily: fonts.title, fontSize: 100, lineHeight: 1.1, color: colors.orange, whiteSpace: 'nowrap', letterSpacing: `${g * 0.42}em`, marginRight: `${-g * 0.42}em`, filter: `blur(${g * 15}px)`, opacity: 1 - g * 0.92, transform: `translateY(${-up * 46 + (1 - up) * g * 18}px) scaleY(${1 + g * 0.45})`, ...edge(5)}}>{word}</div>
          </div>
          {[0, 1, 2].map((i) => {
            const vv = Math.max(g, 0) * (1 - Math.abs(g - 0.5) * 2 < 0 ? 0 : 1 - Math.abs(g - 0.5) * 2);
            return <div key={i} style={{position: 'absolute', left: `${22 + i * 22}%`, top: `${40 + Math.sin(t * 3 + i * 2) * 8}%`, width: 120, height: 60, borderRadius: '50%', background: 'rgba(255,255,255,0.75)', filter: 'blur(18px)', opacity: vv * 0.8, translate: `${Math.sin(t * 2 + i) * 20}px ${-up * 30}px`}} />;
          })}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
