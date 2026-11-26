import React from 'react';
import {AbsoluteFill, Easing, Img, Sequence, interpolate, random, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Video} from '@remotion/media';
import {bounceSettle, colors, easeIn, easeOut, fonts} from '../brand';
import {clamp} from '../anim';
import {Clip, Cut, EffectProps, SpeedContext, Stage, useFace} from './common';
import {ItemStartContext, LookContext} from '../lookContext';
import {FootageContext} from '../footageLook';
import {zoomAt} from '../tracks/VideoTrack';
import {zoomMoveScale} from '../graphics/Zoom';

// Glass set (2026-11-12, made for the video "Reel Library 2"). the user's wish of 12 Nov: graphics in a glass
// style (frosted glass cards, pills and windows with a thin light rim and a soft sheen, no thick outlines, no
// hard sticker shadows). Every piece here is our own code. Times in "label" are seconds after the item starts.
// Text on glass is always dark purple on a lilac mist tint; orange is the only highlight.

const ink = colors.darkPurple;
const inOut = Easing.inOut(Easing.cubic);
const useT = () => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  return {frame, fps, t: frame / fps, d: durationInFrames / fps};
};
const E = (t: number, a: number, b: number, easing: (x: number) => number = easeOut) => interpolate(t, [a, Math.max(a + 0.001, b)], [0, 1], {...clamp, easing});
const pop = (t: number, at: number, dur = 0.4) => E(t, at, at + dur, bounceSettle);
const nums = (label: string, dv: number[]) => {
  const p = (label || '').split(',').map((s) => s.trim());
  return dv.map((v, i) => (p[i] !== undefined && p[i] !== '' && Number.isFinite(Number(p[i])) ? Number(p[i]) : v));
};
const lines = (text: string, dv: string) => (text || dv).split('|').map((s) => s.trim());

// Frosted lilac mist glass: the video softly blurred behind, a light tint, a thin light rim, a soft shadow.
export const glassM = (radius: number, tint = 0.7): React.CSSProperties => ({
  borderRadius: radius,
  background: `linear-gradient(135deg, rgba(243,237,255,${tint + 0.12}), rgba(230,213,250,${tint - 0.12}))`,
  backdropFilter: 'blur(22px) saturate(1.25)',
  WebkitBackdropFilter: 'blur(22px) saturate(1.25)',
  border: '1.5px solid rgba(255,255,255,0.85)',
  boxShadow: `0 18px 44px rgba(69,39,133,0.26), inset 0 1.5px 0 rgba(255,255,255,0.8)`,
  boxSizing: 'border-box',
  overflow: 'hidden',
});
// A line of light that slides over a glass piece. p = 0 (left, outside) .. 1 (right, outside).
export const Sheen: React.FC<{p: number; strength?: number}> = ({p, strength = 0.7}) =>
  p <= 0 || p >= 1 ? null : (
    <div style={{position: 'absolute', top: '-30%', bottom: '-30%', left: `${-40 + p * 160}%`, width: '34%', background: `linear-gradient(90deg, transparent, rgba(255,255,255,${strength}), transparent)`, transform: 'skewX(-18deg)', pointerEvents: 'none'}} />
  );
const roxbyte = (size: number, color: string = ink): React.CSSProperties => ({fontFamily: fonts.label, fontSize: size, color, letterSpacing: 1, textTransform: 'uppercase', lineHeight: 1.1});
const pirage = (size: number, color: string = ink): React.CSSProperties => ({fontFamily: fonts.caption, fontSize: size, color, lineHeight: 1.2});
const edged = (font: string, size: number, color: string, edge: number): React.CSSProperties => ({fontFamily: font, fontSize: size, color, WebkitTextStroke: `${edge * 2}px ${ink}`, paintOrder: 'stroke fill', lineHeight: 1.05, whiteSpace: 'nowrap'});

// The Claude spark, drawn with code in orange (no logo file in the editor): uneven rounded rays around a centre.
export const Spark: React.FC<{size: number; color?: string; style?: React.CSSProperties}> = ({size, color = colors.orange, style}) => (
  <svg width={size} height={size} viewBox="-50 -50 100 100" style={style}>
    {Array.from({length: 12}).map((_, i) => {
      const a = (i / 12) * Math.PI * 2 + 0.2;
      const r = 30 + (i % 3 === 0 ? 16 : i % 2 ? 6 : 11);
      return <line key={i} x1={Math.cos(a) * 7} y1={Math.sin(a) * 7} x2={Math.cos(a) * r} y2={Math.sin(a) * r} stroke={color} strokeWidth={8.5} strokeLinecap="round" />;
    })}
  </svg>
);
export const Star4: React.FC<{size: number; color?: string; style?: React.CSSProperties}> = ({size, color = ink, style}) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={style}>
    <path d="M50 4 C55 36 64 45 96 50 C64 55 55 64 50 96 C45 64 36 55 4 50 C36 45 45 36 50 4Z" fill={color} />
  </svg>
);
const Heart: React.FC<{size: number; color?: string; style?: React.CSSProperties}> = ({size, color = colors.orange, style}) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={style}>
    <path d="M50 88 C10 58 6 34 22 20 C34 10 46 16 50 28 C54 16 66 10 78 20 C94 34 90 58 50 88Z" fill={color} />
  </svg>
);
// A tick that draws itself. p = 0..1.
export const Tick: React.FC<{size: number; p: number; color?: string; style?: React.CSSProperties}> = ({size, p, color = colors.orange, style}) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={style}>
    <path d="M18 54 L40 76 L84 26" stroke={color} strokeWidth={15} fill="none" strokeLinecap="round" strokeLinejoin="round" pathLength={100} strokeDasharray={100} strokeDashoffset={100 * (1 - p)} />
  </svg>
);
// A plain mouse cursor (white with a thin dark purple line).
export const Cursor: React.FC<{x: number; y: number; down?: number; opacity?: number}> = ({x, y, down = 0, opacity = 1}) => (
  <svg width={64} height={64} viewBox="0 0 100 100" style={{position: 'absolute', left: x - 6, top: y - 4, opacity, scale: 1 - down * 0.16, transformOrigin: '10% 6%', filter: 'drop-shadow(0 6px 10px rgba(69,39,133,0.4))'}}>
    <path d="M10 6 L10 82 L32 62 L48 96 L62 90 L46 56 L76 56Z" fill="#FFFFFF" stroke={ink} strokeWidth={4} strokeLinejoin="round" />
  </svg>
);
// Click Spark: a few small orange sparks burst from a point. p = 0..1.
export const Sparks: React.FC<{x: number; y: number; p: number; size?: number; n?: number}> = ({x, y, p, size = 1, n = 8}) =>
  p <= 0 || p >= 1 ? null : (
    <svg width={300} height={300} viewBox="-150 -150 300 300" style={{position: 'absolute', left: x - 150 * size, top: y - 150 * size, width: 300 * size, height: 300 * size, overflow: 'visible'}}>
      {Array.from({length: n}).map((_, i) => {
        const a = (i / n) * Math.PI * 2 + 0.3;
        const r0 = 26 + easeOut(p) * 70;
        const len = 30 * (1 - p);
        return <line key={i} x1={Math.cos(a) * r0} y1={Math.sin(a) * r0} x2={Math.cos(a) * (r0 + len)} y2={Math.sin(a) * (r0 + len)} stroke={colors.orange} strokeWidth={9} strokeLinecap="round" opacity={1 - p * p} />;
      })}
    </svg>
  );
// A hand-drawn orange circle that draws itself (same hand as Draw Mark). p = 0..1.
const loopPath = (x: number, y: number, w: number, h: number) =>
  Array.from({length: 61})
    .map((_, i) => {
      const a = -Math.PI * 0.6 + (i / 60) * Math.PI * 2.25;
      const r = 1 + 0.06 * Math.sin(i * 0.7);
      return `${i ? 'L' : 'M'} ${(x + Math.cos(a) * (w / 2) * r).toFixed(1)} ${(y + Math.sin(a) * (h / 2) * r).toFixed(1)}`;
    })
    .join(' ');

// ---------- Row 1. Hook title: Shatter Type (glass shards fly together into the letters) + a shiny glass pill ----------
// text "352|Video Templates|for Claude|100% FREE", label "start of the build, pill time".
const Shards: React.FC<{p: number; seed: string; children: React.ReactNode; style?: React.CSSProperties}> = ({p, seed, children, style}) => {
  const n = 9;
  const cut = Array.from({length: n + 1}).map((_, i) => ((i + (i === 0 || i === n ? 0 : (random(`${seed}c${i}`) - 0.5) * 0.5)) / n) * Math.PI * 2);
  // 2026-11-13: once every shard has landed, show the whole text in one piece, so no thin seam lines stay
  // across the letters ("remove the stroke line").
  if (p >= 1) return <div style={{position: 'relative', ...style}}>{children}</div>;
  return (
    <div style={{position: 'relative', ...style}}>
      <div style={{visibility: 'hidden'}}>{children}</div>
      {Array.from({length: n}).map((_, i) => {
        const q = E(p, random(`${seed}d${i}`) * 0.35, 0.65 + random(`${seed}d${i}`) * 0.35, Easing.out(Easing.cubic));
        const a = random(`${seed}a${i}`) * Math.PI * 2;
        const dist = (260 + random(`${seed}r${i}`) * 520) * (1 - q);
        const pt = (ang: number) => `${50 + Math.cos(ang) * 300}% ${50 + Math.sin(ang) * 300}%`;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              inset: -30,
              padding: 30,
              clipPath: `polygon(50% 50%, ${pt(cut[i])}, ${pt((cut[i] + cut[i + 1]) / 2)}, ${pt(cut[i + 1])})`,
              transform: `translate(${Math.cos(a) * dist}px, ${Math.sin(a) * dist}px) rotate(${(random(`${seed}s${i}`) - 0.5) * 220 * (1 - q)}deg) scale(${0.55 + 0.45 * q})`,
              opacity: Math.min(1, q * 2.2),
              filter: q < 1 ? `brightness(${1 + (1 - q) * 0.8})` : undefined,
            }}
          >
            {children}
          </div>
        );
      })}
    </div>
  );
};
// 2026-11-12 (Reel Library 2 feedback "too small, not centered"): one centred stack, much bigger. The big number
// on top, the title line under it, then the subtitle with the glass pill beside it, all centred on x 540.
// 2026-11-13 (Reel Library 2, "break down this graphic so I can resize and adjust each word individually"):
// label "start, pill time, top, word". word 0 (or missing) = the whole title, as before. word 1, 2, 3... = only
// that one word (counted over the text lines, the pill counts as one), drawn exactly where the whole title puts
// it. Give each word its own item with the same text, so each one can be moved and resized on its own.
// The other words still take their place but stay invisible: they are drawn by CSS (::before), so the editing
// page's selection box only wraps the shown word.
const ghostCss = '.dudu-hook-ghost::before{content:attr(data-w)}';
const Ghost: React.FC<{w: string}> = ({w}) => <i className="dudu-hook-ghost" data-w={w} style={{visibility: 'hidden', fontStyle: 'inherit', fontWeight: 'inherit'}} />;
export const GlassHookTitle: React.FC<EffectProps> = ({text, label}) => {
  const {t} = useT();
  // 2026-11-13 (Reel Library 2, "remove purple line around the text"): 5th label number "edge". 1 (or missing) =
  // the dark purple outline around the letters, as before. 0 = no outline (the soft shadow stays).
  // 2026-11-18 (Sort my Media, "add a handwritten subtitle with Claude"): 6th label number "hand". 0 (or missing) =
  // line 3 in orange Poppins with shards, as before. 1 = line 3 is handwritten (Kristi, orange with the
  // dark purple edge, tilted), it writes itself on from left to right, and it counts as ONE word.
  // 2026-11-18 (Sort my Media, "reduce the width of the pill"): 7th label number "pill side padding" in px.
  // 36 (or missing) = as before; smaller = a narrower pill around the same text.
  const [at, pillAt, top, only, edge, hand, pillPad] = nums(label, [0.3, 1.0, 250, 0, 1, 0, 36]);
  const ed = (font: string, size: number, color: string, w: number) => edged(font, size, color, w * Math.max(0, edge));
  const [big, l1, l2, pill] = lines(text, '352|Video Templates|for Claude|100% FREE');
  const glint = E(t, at + 0.65, at + 0.8) * (1 - E(t, at + 0.8, at + 1.15));
  const pp = pop(t, pillAt, 0.4);
  const shadow = 'drop-shadow(0 6px 20px rgba(69,39,133,0.5))';
  // Number every word: line 0 words first, then line 1, line 2, then the pill as one piece.
  const words = (s: string) => (s || '').split(/\s+/).filter(Boolean);
  const rows = [words(big), words(l1), hand > 0 && (l2 || '').trim() ? [l2.trim()] : words(l2)];
  const firstOf = rows.map((_, r) => 1 + rows.slice(0, r).reduce((n, w) => n + w.length, 0));
  const pillNo = 1 + rows.reduce((n, w) => n + w.length, 0);
  const hasRow = (r: number) => !only || (only >= firstOf[r] && only < firstOf[r] + rows[r].length);
  const lineOf = (r: number, whole: string) =>
    !only
      ? whole
      : rows[r].map((w, i) => (
          <React.Fragment key={i}>
            {i ? ' ' : null}
            {firstOf[r] + i === only ? <span>{w}</span> : <Ghost w={w} />}
          </React.Fragment>
        ));
  const row = (r: number, p: number, seed: string, style: React.CSSProperties, look: React.CSSProperties, whole: string) => {
    const body = <div style={look}>{lineOf(r, whole)}</div>;
    if (!hasRow(r)) return <div style={style}>{body}</div>;
    if (r === 2 && hand > 0) {
      // Written on: a soft edge sweeps from left to right, with a small pop of the line as it starts.
      const w = E(t, at + 0.45, at + 1.15, inOut);
      const m = `linear-gradient(100deg, black ${w * 125 - 14}%, transparent ${w * 125}%)`;
      return (
        <div style={{...style, rotate: '-4deg', scale: 0.9 + 0.1 * E(t, at + 0.45, at + 0.8, bounceSettle), maskImage: m, WebkitMaskImage: m, padding: '0 24px'}}>
          {body}
        </div>
      );
    }
    return (
      <Shards p={p} seed={only ? `${seed}w${only}` : seed} style={style}>
        {body}
      </Shards>
    );
  };
  return (
    <AbsoluteFill>
      {only ? <style>{ghostCss}</style> : null}
      <div style={{position: 'absolute', left: 70, right: 70, top, display: 'flex', flexDirection: 'column', alignItems: 'center', filter: `${shadow} brightness(${1 + glint * 0.5})`}}>
        {row(0, E(t, at, at + 0.75, (x) => x), 'big', {}, {...ed(fonts.title, 220, colors.orange, 8), lineHeight: 0.92}, big)}
        {row(1, E(t, at + 0.1, at + 0.85, (x) => x), 'l1', {marginTop: 4}, {...ed(fonts.title, 96, colors.lightLilacNew, 9), lineHeight: 1}, l1)}
        {hand > 0
          ? row(2, 1, 'l2', {marginTop: 6}, {...ed(fonts.handwritten, 120, colors.orange, 5), lineHeight: 1.1}, l2)
          : row(2, E(t, at + 0.2, at + 0.95, (x) => x), 'l2', {marginTop: 6}, {...ed(fonts.subtitle, 84, colors.orange, 4), lineHeight: 1}, l2)}
        {/* 2026-11-13: the pill sits straight, centred on its own row under the stack (it was tilted beside "for Claude"). */}
        {!only || only === pillNo ? (
          <div style={{marginTop: 22, height: 92, padding: `0 ${Math.max(0, pillPad)}px`, display: 'flex', alignItems: 'center', ...glassM(46, 0.78), scale: pp, opacity: t >= pillAt ? Math.min(1, pp * 3) : 0, transformOrigin: '50% 50%'}}>
            <div style={{...roxbyte(50), whiteSpace: 'nowrap'}}>{pill}</div>
            <Sheen p={((t - pillAt + 0.6) % 1) / 0.55} />
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

// ---------- Row 1. Price Tags in frosted glass, crossed out, then they drop away ----------
// text "NAME>price|NAME>price", label "strike time, drop time".
export const GlassPriceTags: React.FC<EffectProps> = ({text, label}) => {
  const {t} = useT();
  const [strikeAt, dropAt] = nums(label, [0.9, 1.8]);
  const tags = lines(text, 'TEMPLATE PACK>$49|EFFECTS PACK>$29').map((s) => s.split('>'));
  return (
    <AbsoluteFill>
      {tags.map(([name, price], i) => {
        const p = pop(t, i * 0.14, 0.4);
        const strike = E(t, strikeAt + i * 0.16, strikeAt + i * 0.16 + 0.22);
        const fall = Math.max(0, t - dropAt - i * 0.08);
        const top = 645 + i * 132 + fall * fall * 2600;
        return (
          <div key={i} style={{position: 'absolute', left: 70, top, width: 290, height: 118, ...glassM(26, 0.74), rotate: `${(i ? 3 : -4) + fall * (i ? 60 : -50)}deg`, scale: p, opacity: Math.min(1, p * 3) * (1 - E(fall, 0.25, 0.5)), transformOrigin: '12% 50%', display: 'flex', alignItems: 'center', padding: '0 14px 0 40px', gap: 8}}>
            <div style={{position: 'absolute', left: 14, top: 48, width: 20, height: 20, borderRadius: 10, border: `2px solid ${ink}66`, boxSizing: 'border-box'}} />
            <div style={{...roxbyte(30), flex: 1}}>{name}</div>
            <div style={{...roxbyte(34), whiteSpace: 'nowrap'}}>{price}</div>
            <svg width={290} height={118} style={{position: 'absolute', left: 0, top: 0}}>
              <path d="M 24 74 C 90 52, 170 78, 268 44" stroke={colors.orange} strokeWidth={10} fill="none" strokeLinecap="round" pathLength={100} strokeDasharray={100} strokeDashoffset={100 * (1 - strike)} />
            </svg>
            <Sheen p={E(t, 0.3 + i * 0.14, 0.9 + i * 0.14, (x) => x)} strength={0.5} />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// ---------- Rows 2 to 4. Center Flow: glass cards flow sideways, the middle one is the biggest and sharp ----------
// images = the example videos (or pictures), label "seconds per card, y of the middle, dim from, dim to, soft".
// soft (default 1) = the old look: side cards and the dim are blurred, with a wide soft shadow. soft 0 = clean
// (2026-11-13, "cards behind my head still look a bit blurry"): every card stays sharp, the dim only darkens, and
// the shadow is short and tight so no haze shows around the cards or the head.
export const CardMedia: React.FC<{src: string; w: number; h: number}> = ({src, w, h}) =>
  /\.(mp4|mov|webm)$/i.test(src) ? (
    <Video src={staticFile(src)} muted loop objectFit="cover" style={{width: w, height: h}} />
  ) : (
    <Img src={staticFile(src)} style={{width: w, height: h, objectFit: 'cover'}} />
  );
export const CenterFlow: React.FC<EffectProps> = ({images, label}) => {
  const {t, d} = useT();
  const [every, cy, dimFrom, dimTo, soft] = nums(label, [1.2, 425, -1, -1, 1]);
  const n = Math.max(1, images.length);
  const W = 250;
  const H = 333;
  const show = E(t, 0, 0.45) * (1 - E(t, d - 0.35, d, easeIn));
  const dim = dimFrom >= 0 ? E(t, dimFrom, dimFrom + 0.3) * (1 - E(t, dimTo - 0.3, dimTo)) : 0;
  const pos = t / every;
  return (
    <AbsoluteFill style={{opacity: show, filter: dim > 0 ? `brightness(${1 - dim * 0.4})${soft > 0 ? ` blur(${dim * 5 * soft}px)` : ''}` : undefined}}>
      {images.map((src, i) => {
        let u = (((i - pos) % n) + n) % n;
        if (u > n / 2) u -= n;
        const a = Math.abs(u);
        if (a > 2.7) return null;
        const s = Math.max(0.5, 1 - 0.2 * a);
        const x = 540 + u * 236 * (1 - 0.06 * a);
        const o = interpolate(a, [2.0, 2.6], [1, 0], clamp);
        return (
          <div key={i} style={{position: 'absolute', left: x - W / 2, top: cy - H / 2 + a * a * 7, width: W, height: H, scale: s, zIndex: 10 - Math.round(a * 3), opacity: o, filter: soft > 0 && a > 0.25 ? `blur(${Math.min(5, (a - 0.25) * 3) * soft}px)` : undefined, borderRadius: 30, overflow: 'hidden', border: soft > 0 ? '2px solid rgba(255,255,255,0.8)' : `3px solid ${colors.lilacMist}`, boxShadow: soft > 0 ? '0 16px 36px rgba(69,39,133,0.34)' : '0 5px 10px rgba(69,39,133,0.30)', boxSizing: 'border-box', background: colors.lightLilacNew}}>
            <CardMedia src={src} w={W} h={H} />
            <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(135deg, rgba(255,255,255,0.28), transparent 38%)'}} />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// Their head in front of the things that pass behind it. cutout = a see-through clip that starts with this item
// and already plays at the clip's speed. Only the part above "label" px is drawn (default 660), with a soft end.
// 2026-11-13 (Reel Library 2, "a small bug here when I speak"): the head follows the same zooms as the footage
// (zoom items and clip zooms), so a zoom cut no longer leaves a second, unzoomed head on top of their real one.
// The cut-out file is not on the video layer, so the shared footage look did not zoom it.
const useFootageZoom = () => {
  const {t: local} = useT();
  const start = React.useContext(ItemStartContext);
  const looks = React.useContext(LookContext);
  const videos = React.useContext(FootageContext);
  const t = start + local;
  const clip = videos.find((v) => t >= v.start && t < v.start + v.duration);
  const cz = clip ? zoomAt(t, clip.props.zooms) : {scale: 1, x: 540, y: 760};
  const zm = looks.filter((l) => t >= l.start && t < l.start + l.duration && l.type === 'zoom').pop();
  const z = zm?.type === 'zoom' ? {scale: zoomMoveScale(zm.props, t - zm.start, zm.duration), x: zm.props.x, y: zm.props.y} : {scale: 1, x: 540, y: 760};
  return {cz, z};
};
export const HeadOver: React.FC<EffectProps> = ({cutout, label}) => {
  const {t, d} = useT();
  const {cz, z} = useFootageZoom();
  const [bottom] = nums(label, [660]);
  if (!cutout) return null;
  const m = `linear-gradient(to bottom, black ${bottom - 50}px, transparent ${bottom}px)`;
  return (
    <AbsoluteFill style={{opacity: E(t, 0, 0.1) * (1 - E(t, d - 0.1, d)), maskImage: m, WebkitMaskImage: m}}>
      <AbsoluteFill style={cz.scale !== 1 ? {transformOrigin: `${cz.x}px ${cz.y}px`, transform: `scale(${cz.scale})`} : undefined}>
        <AbsoluteFill style={z.scale !== 1 ? {transformOrigin: `${z.x}px ${z.y}px`, transform: `scale(${z.scale})`} : undefined}>
          <Cut src={cutout} trimStart={0} />
        </AbsoluteFill>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------- Rows 2 and 3. Phone Screen Recording: a slim phone with a glass edge plays a screen recording ----------
// src = the recording (speed = how fast it plays), label "x,y,width,height".
export const GlassPhone: React.FC<EffectProps> = ({src, trimStart, label}) => {
  const {t, d, fps} = useT();
  const speed = React.useContext(SpeedContext);
  const [x, y, w, h] = nums(label, [70, 640, 270, 590]);
  const slide = E(t, 0, 0.45, bounceSettle);
  const out = E(t, d - 0.3, d, easeIn);
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: x - (1 - slide) * 420, top: y + Math.sin(t * 1.5) * 5, width: w, height: h, padding: 7, ...glassM(46, 0.5), rotate: `${-3 + Math.sin(t * 1.1) * 1}deg`, scale: 1 - out * 0.8, opacity: 1 - out}}>
        <div style={{position: 'relative', width: w - 17, height: h - 17, borderRadius: 38, overflow: 'hidden', background: ink}}>
          {src ? <Video src={staticFile(src)} trimBefore={Math.round(trimStart * fps)} playbackRate={speed} muted objectFit="cover" style={{width: w - 17, height: h - 17}} /> : null}
          <div style={{position: 'absolute', left: '50%', top: 10, width: 76, height: 20, marginLeft: -38, borderRadius: 10, background: '#000000'}} />
          <Sheen p={E(t, 0.5, 1.3, (v) => v)} strength={0.35} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------- Row 3. Preloader with Counter: a glass loading plate, the digits roll like a meter and lock ----------
// text "352|free templates", label "the moment the number lands, the moment the label fades in, label text size (64)".
export const LoaderCounter: React.FC<EffectProps> = ({text, label}) => {
  const {t, d} = useT();
  const [landAt, labelAt, capSize] = nums(label, [0.9, 1.1, 64]);
  const [value, caption] = lines(text, '352|free templates');
  const digits = value.split('');
  const inP = pop(t, 0, 0.35);
  const out = E(t, d - 0.3, d);
  const fill = E(t, 0.1, landAt, (x) => x);
  const DH = 176;
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: 540, top: 270, minWidth: 600, height: 256 + capSize, padding: '0 44px', boxSizing: 'border-box', translate: '-50% 0', ...glassM(48, 0.6), scale: 0.7 + 0.3 * inP, opacity: Math.min(1, inP * 3) * (1 - out), display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'}}>
        <div style={{position: 'absolute', left: 60, right: 60, top: 26, height: 8, borderRadius: 4, background: 'rgba(69,39,133,0.16)', overflow: 'hidden'}}>
          <div style={{width: `${fill * 100}%`, height: '100%', borderRadius: 4, background: `linear-gradient(90deg, ${colors.lilacNew}, ${colors.orange})`}} />
        </div>
        <div style={{display: 'flex', height: DH, overflow: 'hidden', marginTop: 22, filter: 'drop-shadow(0 5px 14px rgba(69,39,133,0.35))'}}>
          {digits.map((dg, i) => {
            const lock = landAt - (digits.length - 1 - i) * 0.16;
            const k = E(t, 0.05, lock, Easing.out(Easing.quad));
            const turns = 2 + i;
            const v = Number(dg) + turns * 10 * (k - 1) + 10 * turns; // ends on the digit
            const base = Math.floor(v);
            const frac = v - base;
            const bump = t >= lock ? Math.exp(-9 * (t - lock)) * Math.sin((t - lock) * 26) * 10 : 0;
            return (
              <div key={i} style={{position: 'relative', width: 122, height: DH}}>
                {[0, 1].map((j) => (
                  <div key={j} style={{position: 'absolute', left: 0, right: 0, top: (j - frac) * DH - bump, height: DH, textAlign: 'center', ...edged(fonts.title, 170, colors.orange, 6), lineHeight: `${DH}px`, filter: k < 1 ? `blur(${(1 - k) * 3}px)` : undefined}}>
                    {(((base + j) % 10) + 10) % 10}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
        <div style={{...edged(fonts.subtitle, capSize, colors.lightLilacNew, Math.max(4, capSize / 16)), whiteSpace: 'nowrap', opacity: E(t, labelAt, labelAt + 0.3), translate: `0 ${(1 - E(t, labelAt, labelAt + 0.3)) * 14}px`, marginTop: -6}}>{caption}</div>
        <Sheen p={E(t, landAt, landAt + 0.5, (x) => x)} strength={0.8} />
      </div>
    </AbsoluteFill>
  );
};

// ---------- Row 4. Glass Icons: glass app tiles (Claude spark, sparkle, robot), then a dot of light flies up ----------
// label "second tile, third tile, dot of light, dot target x, dot target y".
export const GlassIconTiles: React.FC<EffectProps> = ({label}) => {
  const {t, d} = useT();
  const [t2, t3, dotAt, tx, ty] = nums(label, [0.9, 1.2, 2.4, 540, 425]);
  const out = E(t, d - 0.25, d);
  const tile = (x: number, y: number, s: number, at: number, child: React.ReactNode) => {
    const p = pop(t, at, 0.4);
    return t < at ? null : (
      <div style={{position: 'absolute', left: x, top: y, width: s, height: s, ...glassM(s * 0.24, 0.62), scale: p, opacity: Math.min(1, p * 3), display: 'flex', alignItems: 'center', justifyContent: 'center', rotate: `${Math.sin(t * 1.4 + x) * 1.5}deg`}}>
        {child}
        <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: '46%', background: 'linear-gradient(180deg, rgba(255,255,255,0.5), transparent)'}} />
        <Sheen p={E(t, at + 0.25, at + 0.85, (v) => v)} strength={0.6} />
      </div>
    );
  };
  const dp = E(t, dotAt, dotAt + 0.6, inOut);
  const bx = (a: number, b: number, c: number) => (1 - dp) * (1 - dp) * a + 2 * (1 - dp) * dp * b + dp * dp * c;
  const dx = bx(190, 250, tx);
  const dy = bx(800, 420, ty);
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      {tile(70, 660, 230, 0, <Spark size={150} style={{scale: 1 + Math.sin(t * 5) * 0.03}} />)}
      {tile(70, 906, 108, t2, <Star4 size={64} />)}
      {tile(192, 906, 108, t3, (
        <svg width={70} height={70} viewBox="0 0 100 100">
          <line x1={50} y1={8} x2={50} y2={24} stroke={ink} strokeWidth={6} strokeLinecap="round" />
          <circle cx={50} cy={8} r={6} fill={colors.orange} />
          <rect x={14} y={24} width={72} height={58} rx={18} fill="none" stroke={ink} strokeWidth={7} />
          <circle cx={37} cy={50} r={7} fill={ink} />
          <circle cx={63} cy={50} r={7} fill={ink} />
          <path d="M38 66 Q50 74 62 66" stroke={ink} strokeWidth={6} fill="none" strokeLinecap="round" />
        </svg>
      ))}
      {dp > 0 && dp < 1 ? (
        <>
          {[0, 1, 2, 3, 4].map((k) => {
            const q = Math.max(0, dp - k * 0.035);
            const qx = (1 - q) * (1 - q) * 190 + 2 * (1 - q) * q * 250 + q * q * tx;
            const qy = (1 - q) * (1 - q) * 800 + 2 * (1 - q) * q * 420 + q * q * ty;
            return <div key={k} style={{position: 'absolute', left: qx - 14, top: qy - 14, width: 28, height: 28, borderRadius: 14, background: '#FFFFFF', opacity: 0.5 - k * 0.1, filter: 'blur(3px)'}} />;
          })}
          <div style={{position: 'absolute', left: dx - 17, top: dy - 17, width: 34, height: 34, borderRadius: 17, background: '#FFFFFF', boxShadow: `0 0 26px 10px ${colors.orange}`}} />
        </>
      ) : null}
      <Sparks x={tx} y={ty} p={E(t, dotAt + 0.6, dotAt + 1.0, (v) => v)} size={1.2} />
    </AbsoluteFill>
  );
};

// ---------- Rows 5 to 8. Option Wheel: a curved wheel of names, the name of the moment on a glass pill ----------
// text = the names, label = the moments the wheel turns one step.
export const OptionWheelGlass: React.FC<EffectProps> = ({text, label}) => {
  const {t, d} = useT();
  const names = lines(text, 'ONE|TWO|THREE|FOUR');
  const steps = (label || '').split(',').map(Number).filter((v) => Number.isFinite(v));
  const pos = steps.reduce((s, at) => s + E(t, at, at + 0.32, bounceSettle), 0);
  const inP = pop(t, 0, 0.35);
  const out = E(t, d - 0.25, d, easeIn);
  const cy = 1412;
  return (
    <AbsoluteFill style={{scale: (0.3 + 0.7 * inP) * (1 - out * 0.7), opacity: Math.min(1, inP * 3) * (1 - out), transformOrigin: `300px ${cy}px`}}>
      <div style={{position: 'absolute', left: 70, top: cy - 38, height: 76, width: 44 + Math.max(...names.map((s) => s.length)) * 25.5 + 40, ...glassM(38, 0.74)}}>
        <div style={{position: 'absolute', left: 22, top: 29, width: 18, height: 18, borderRadius: 9, background: colors.orange}} />
        <Sheen p={((t + 0.3) % 2.2) / 0.7} strength={0.5} />
      </div>
      {names.map((nm, i) => {
        const k = i - pos;
        const a = Math.abs(k);
        if (a > 1.7) return null;
        const mid = Math.max(0, 1 - a);
        return (
          <div key={i} style={{position: 'absolute', left: 124 - a * a * 22, top: cy + k * 66 - 20, height: 40, display: 'flex', alignItems: 'center', rotate: `${k * 7}deg`, transformOrigin: '-260px 50%', opacity: interpolate(a, [0, 1, 1.6], [1, 0.8, 0], clamp), ...roxbyte(26 + 8 * mid, mid > 0.5 ? ink : colors.lightLilacNew), textShadow: mid > 0.5 ? undefined : '0 3px 10px rgba(69,39,133,0.85)', whiteSpace: 'nowrap'}}>
            {nm}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// ---------- Row 6. Video on a Laptop, glass look: the camera pulls back, their video plays on a slim laptop ----------
// label "seconds of the pull back, seconds of the push back in, face y, look" (look 1 = bold: dark purple body
// with a neon purple edge and a lime glow under it, so the laptop stands out on the light stage; 0 = light, the default).
export const LaptopGlass: React.FC<EffectProps> = ({src, trimStart, label}) => {
  const {t, d} = useT();
  const [back, push, faceY, look] = nums(label, [0.45, 0.4, 800, 0]);
  const bold = look >= 1;
  const p = E(t, 0, back, inOut) * (1 - E(t, d - push, d, inOut));
  const L = 110 * p;
  const T = 560 * p;
  const W = 1080 + (860 - 1080) * p;
  const H = 1920 + (540 - 1920) * p;
  const k = Math.max(W / 1080, H / 1920);
  const ix = (W - 1080 * k) / 2;
  const iy = Math.min(0, Math.max(H - 1920 * k, H / 2 - faceY * k));
  const s = W / 860;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{opacity: Math.min(1, p * 2.5)}}>
        <Stage />
        {/* soft reflection on the table */}
        <div style={{position: 'absolute', left: L + W * 0.08, top: T + H + 60 * s, width: W * 0.84, height: 150 * s, background: `linear-gradient(180deg, ${bold ? colors.darkPurple : colors.lilacNew}66, transparent)`, filter: 'blur(18px)', borderRadius: '50%'}} />
        {bold ? (
          // soft lime glow behind the laptop so its outline pops off the white stage
          <div style={{position: 'absolute', left: L - 60 * s, top: T - 50 * s, width: W + 120 * s, height: H + 140 * s, borderRadius: 60 * s, background: `radial-gradient(ellipse at 50% 55%, ${colors.lime}AA, ${colors.lilacNew}55 55%, transparent 75%)`, filter: 'blur(30px)'}} />
        ) : null}
        {/* lid */}
        <div style={{position: 'absolute', left: L - (bold ? 22 : 12) * s, top: T - (bold ? 22 : 12) * s, width: W + (bold ? 44 : 24) * s, height: H + (bold ? 44 : 24) * s, borderRadius: (bold ? 34 : 26) * s, background: bold ? `linear-gradient(160deg, ${colors.neonPurple}, ${colors.darkPurple} 55%)` : `linear-gradient(160deg, #5B3BA0, ${ink})`, boxShadow: bold ? `0 ${34 * s}px ${80 * s}px rgba(69,39,133,0.55), inset 0 0 0 ${3 * s}px ${colors.neonPurple}, inset 0 2px 0 rgba(255,255,255,0.5)` : `0 ${30 * s}px ${70 * s}px rgba(69,39,133,0.35), inset 0 1px 0 rgba(255,255,255,0.4)`}} />
        {/* base */}
        <div style={{position: 'absolute', left: L - 70 * s, top: T + H + (bold ? 22 : 12) * s, width: W + 140 * s, height: (bold ? 36 : 30) * s, borderRadius: `${4 * s}px ${4 * s}px ${22 * s}px ${22 * s}px`, background: bold ? `linear-gradient(180deg, ${colors.lilacNew}, ${colors.darkPurple} 45%)` : `linear-gradient(180deg, #FFFFFF, ${colors.lightLilacNew})`, boxShadow: `0 ${14 * s}px ${30 * s}px rgba(69,39,133,${bold ? 0.45 : 0.25})`}} />
        <div style={{position: 'absolute', left: L + W / 2 - 70 * s, top: T + H + (bold ? 22 : 12) * s, width: 140 * s, height: 10 * s, borderRadius: `0 0 ${10 * s}px ${10 * s}px`, background: bold ? colors.lime : colors.lilacNew}} />
      </AbsoluteFill>
      <div style={{position: 'absolute', left: L, top: T, width: W, height: H, borderRadius: 14 * p, overflow: 'hidden'}}>
        <div style={{position: 'absolute', left: ix, top: iy, width: 1080, height: 1920, transformOrigin: '0 0', scale: k}}>
          <Clip src={src} trimStart={trimStart} />
        </div>
        <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(125deg, rgba(255,255,255,0.22), transparent 32%)', opacity: p}} />
      </div>
    </AbsoluteFill>
  );
};

// ---------- Row 8. Paper craft collage, brand version (lilac paper, no cream) ----------
// src = their clip (for the tear at the start), cutout = their cut-out in small steps (12 pictures a second),
// images[0] = the white torn paper edge around them (a see-through clip), label "seconds of the tear, seconds of the peel".
// No cutout = photo print mode: their live picture in a torn white paper print, taped, front paper strip dark purple
// so the captions stay readable (Reel Library 2, 12 Nov: the rough hand-made cut-out "looked really bad").
const torn = (seed: string, y0: number, amp: number, n = 22) =>
  Array.from({length: n + 1})
    .map((_, i) => `${((i / n) * 100).toFixed(1)}% ${(y0 + (random(`${seed}${i}`) - 0.5) * amp).toFixed(1)}%`)
    .join(', ');
const Grain: React.FC<{id: string; opacity?: number}> = ({id, opacity = 0.5}) => (
  <svg width="100%" height="100%" style={{position: 'absolute', inset: 0, mixBlendMode: 'multiply', opacity}}>
    <filter id={id}>
      <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves={2} seed={7} />
      <feColorMatrix values="0 0 0 0 0.6  0 0 0 0 0.5  0 0 0 0 0.8  0 0 0 -1.4 1.1" />
    </filter>
    <rect width="100%" height="100%" filter={`url(#${id})`} />
  </svg>
);
// ---------- Photo print collage v3 (2026-11-13, Reel Library 2: "it still looks bad, please do something that looks better") ----------
// Real torn paper: every torn edge shows the white paper core, coarse + fine tearing, grain on every sheet.
// Lilac dotted page, an orange halftone scrap and a lined lilac scrap behind, their live picture in a white photo print
// that is placed on the page (big to small, like put down by hand), held by two pieces of see-through tape,
// two lime paper sparkles, all moving in stop motion (12 steps a second, with a small handmade jitter).
// Bottom: a lilac and a dark purple torn strip (captions and the name wheel stay readable on the dark one).
// Ending: the papers fly off and the print turns straight and grows until their picture matches the full video,
// then the collage fades, so it goes back to the footage without a cut.
const tearOff = (seed: string, n: number, coarse: number, fine: number) => {
  const K = 9;
  const ctrl = Array.from({length: K + 1}, (_, i) => (random(`${seed}c${i}`) - 0.5) * coarse);
  return Array.from({length: n + 1}, (_, i) => {
    const u = (i / n) * K;
    const a = Math.min(K - 1, Math.floor(u));
    const f = u - a;
    const s = f * f * (3 - 2 * f);
    return ctrl[a] + (ctrl[a + 1] - ctrl[a]) * s + (random(`${seed}f${i}`) - 0.5) * fine;
  });
};
// A sheet torn on all four sides (box w x h); inset pulls the edge in (the coloured layer sits inside the white core).
const ragRect = (seed: string, w: number, h: number, amp: number, inset: number) => {
  const nx = Math.max(12, Math.round(w / 14));
  const ny = Math.max(12, Math.round(h / 14));
  const o = (k: string, n: number) => tearOff(`${seed}${k}`, n, amp, amp * 0.45).map((v) => inset + amp / 2 + v);
  const top = o('t', nx);
  const right = o('r', ny);
  const bot = o('b', nx);
  const left = o('l', ny);
  const pts: string[] = [];
  for (let i = 0; i <= nx; i++) pts.push(`${(i / nx) * w}px ${top[i]}px`);
  for (let i = 0; i <= ny; i++) pts.push(`${w - right[i]}px ${(i / ny) * h}px`);
  for (let i = nx; i >= 0; i--) pts.push(`${(i / nx) * w}px ${h - bot[i]}px`);
  for (let i = ny; i >= 0; i--) pts.push(`${left[i]}px ${(i / ny) * h}px`);
  return `polygon(${pts.join(', ')})`;
};
// A full-width strip torn along its top edge only.
const stripPoly = (seed: string, w: number, h: number, lift: number) => {
  const n = 110;
  const off = tearOff(seed, n, 46, 9);
  const core = tearOff(`${seed}w`, n, 4, 7);
  const pts = off.map((v, i) => `${(i / n) * w}px ${30 + v - (lift ? lift + Math.abs(core[i]) : 0)}px`);
  return `polygon(${pts.join(', ')}, ${w}px ${h}px, 0 ${h}px)`;
};
const PaperPrintCollage: React.FC<EffectProps> = ({src, trimStart, label}) => {
  const {t, d} = useT();
  const [tear] = nums(label, [0.3]);
  const si = Math.floor(t * 12);
  const step = si / 12; // stop motion: things move 12 times a second
  const outA = d - 0.34; // the ending starts
  const o = E(t, outA, d - 0.05, Easing.inOut(Easing.cubic)); // smooth, it leads back into the video
  const away = E(t, outA, outA + 0.22, Easing.in(Easing.quad));
  const boil = (id: string, px = 2, deg = 0.35): [number, number, number] => {
    const k = 1 - o;
    return [(random(`${id}x${si}`) - 0.5) * 2 * px * k, (random(`${id}y${si}`) - 0.5) * 2 * px * k, (random(`${id}r${si}`) - 0.5) * 2 * deg * k];
  };
  const land = (at: number, len = 0.25) => E(step, at, at + len, easeOut);
  const popIn = (at: number) => E(step, at, at + 0.17, bounceSettle);
  const life = 1 + 0.025 * E(t, 0.6, outA, (v) => v); // a slow push in while it holds

  // Tear at the start: their picture splits along a torn line (white paper core on both halves).
  const tp = E(t, 0, tear, Easing.in(Easing.quad));
  const edge = Array.from({length: 23}).map((_, i) => ({x: (i / 22) * 1080, y: 880 + (random(`pv${i}`) - 0.5) * 140}));
  const topPoly = `polygon(0 0, 1080px 0, ${edge.slice().reverse().map((e) => `${e.x}px ${e.y}px`).join(', ')})`;
  const botPoly = `polygon(${edge.map((e) => `${e.x}px ${e.y}px`).join(', ')}, 1080px 1920px, 0 1920px)`;

  // A torn sheet: white core, coloured paper inside it, grain on top.
  const sheet = (seed: string, w: number, h: number, color: string, bg?: string, size?: string) => (
    <>
      <div style={{position: 'absolute', inset: 0, background: '#FFFFFF', clipPath: ragRect(`${seed}w`, w, h, 14, 0)}} />
      <div style={{position: 'absolute', inset: 0, background: color, backgroundImage: bg, backgroundSize: size, clipPath: ragRect(`${seed}c`, w, h, 14, 8)}}>
        <Grain id={`pp-${seed}`} opacity={0.3} />
      </div>
    </>
  );
  const scrap = (seed: string, x: number, y: number, w: number, h: number, rot: number, at: number, fromX: number, color: string, bg?: string, size?: string) => {
    const p = land(at);
    const [bx, by, br] = boil(seed);
    return (
      <div key={seed} style={{position: 'absolute', left: x, top: y, width: w, height: h, translate: `${(1 - p) * fromX + bx + away * fromX * 0.9}px ${by - away * 120}px`, rotate: `${rot + br + (1 - p) * 8}deg`, opacity: p > 0 ? 1 : 0, filter: 'drop-shadow(0 10px 14px rgba(69,39,133,0.28))'}}>
        {sheet(seed, w, h, color, bg, size)}
      </div>
    );
  };
  const strip = (seed: string, top: number, color: string, at: number, fromX: number, rot: number) => {
    const p = land(at, 0.25);
    const [bx, by, br] = boil(seed, 1.5, 0.2);
    const W = 1260;
    const H = 1920 - top + 160;
    return (
      <div key={seed} style={{position: 'absolute', left: -90, top, width: W, height: H, translate: `${(1 - p) * fromX + bx}px ${by + away * 820}px`, rotate: `${rot + br}deg`, filter: 'drop-shadow(0 -10px 16px rgba(69,39,133,0.32))'}}>
        <div style={{position: 'absolute', inset: 0, background: '#FFFFFF', clipPath: stripPoly(seed, W, H, 7)}} />
        <div style={{position: 'absolute', inset: 0, background: color, clipPath: stripPoly(seed, W, H, 0)}}>
          <Grain id={`ps-${seed}`} opacity={color === ink ? 0.22 : 0.32} />
        </div>
      </div>
    );
  };

  // The photo print: white paper (torn outside, clean cut picture inside), their live picture at 80% size.
  const PX = 110;
  const PY = 280;
  const PW = 770;
  const PH = 930;
  const B = 26;
  const kS = 0.8;
  const IX = -95; // where their picture sits inside the print (their face in the upper middle)
  const IY = -290;
  const pl = land(0.3, 0.25); // placed on the page
  const [pbx, pby, pbr] = boil('print', 1.5, 0.3);
  const placedS = 1.22 - 0.22 * pl;
  const placedR = -10 + 6.5 * pl + pbr;
  const placedX = PX + pbx;
  const placedY = PY - (1 - pl) * 60 + pby;
  // end state: straight, 1 / kS bigger, their picture exactly over the full video
  const endS = 1 / kS;
  const endX = -PW / 2 - endS * (B + IX - PW / 2);
  const endY = -PH / 2 - endS * (B + IY - PH / 2);
  const S = (placedS * life) + (endS - placedS * life) * o;
  const R = placedR * (1 - o);
  const X = placedX + (endX - placedX) * o;
  const Y = placedY + (endY - placedY) * o;
  const tape = (i: number) => {
    const p = popIn(0.6 + i * 0.1) * (1 - away);
    const zz = Array.from({length: 7}).map((_, k) => `${k % 2 ? 9 : 0}px ${(k / 6) * 64}px`);
    const zzR = Array.from({length: 7}).map((_, k) => `${k % 2 ? 211 : 220}px ${64 - (k / 6) * 64}px`);
    return (
      <div key={i} style={{position: 'absolute', left: i ? PW - 150 : -70, top: i ? -14 : -30, width: 220, height: 64, rotate: `${i ? 36 : -38}deg`, scale: p, clipPath: `polygon(${zz.join(', ')}, ${zzR.join(', ')})`, background: `linear-gradient(180deg, rgba(255,255,255,0.55), ${colors.lightLilacNew}B0 40%, ${colors.lilacNew}99)`, backgroundImage: `repeating-linear-gradient(90deg, rgba(255,255,255,0.18) 0 3px, transparent 3px 11px), linear-gradient(180deg, rgba(255,255,255,0.55), ${colors.lightLilacNew}B0 40%, ${colors.lilacNew}99)`, boxShadow: '0 3px 6px rgba(69,39,133,0.18)'}} />
    );
  };
  const print = (
    <div style={{position: 'absolute', left: 0, top: 0, width: PW, height: PH, transformOrigin: '0 0', transform: `translate(${X}px, ${Y}px) translate(${PW / 2}px, ${PH / 2}px) rotate(${R}deg) scale(${S}) translate(${-PW / 2}px, ${-PH / 2}px)`, opacity: pl > 0 ? 1 : 0}}>
      {/* shadow: big and soft while it is lifted, tight once it lies on the page */}
      <div style={{position: 'absolute', inset: 0, filter: `drop-shadow(0 ${14 + (1 - pl) * 40}px ${18 + (1 - pl) * 30}px rgba(69,39,133,${0.4 * (1 - o)}))`}}>
        <div style={{position: 'absolute', inset: 0, background: '#FFFFFF', clipPath: ragRect('print', PW, PH, 12, 0), opacity: 1 - o}}>
          <Grain id="pp-print" opacity={0.1} />
          {/* the paper is a little curled: light top left, a soft shade bottom right */}
          <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(135deg, rgba(255,255,255,0.9), transparent 35%, transparent 70%, rgba(197,161,244,0.35))'}} />
        </div>
      </div>
      <div style={{position: 'absolute', left: B, top: B, width: PW - 2 * B, height: PH - 2 * B, overflow: 'hidden', background: ink}}>
        <div style={{position: 'absolute', left: IX, top: IY, width: 1080, height: 1920, transformOrigin: '0 0', scale: kS}}>
          <Clip src={src} trimStart={trimStart} />
        </div>
        {/* photo gloss */}
        <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(115deg, rgba(255,255,255,0.22), transparent 28%, transparent 80%, rgba(255,255,255,0.08))', opacity: 1 - o}} />
      </div>
      {tape(0)}
      {tape(1)}
    </div>
  );
  const sparkle = (i: number, x: number, y: number, size: number, at: number) => {
    const p = popIn(at) * (1 - away);
    const [bx, by, br] = boil(`sp${i}`, 2, 3);
    const twinkle = 1 + Math.sin(step * 7 + i * 2) * 0.06;
    return (
      <svg key={i} width={size} height={size} viewBox="0 0 100 100" style={{position: 'absolute', left: x - size / 2 + bx, top: y - size / 2 + by, scale: p * twinkle, rotate: `${(i ? 14 : -10) + br}deg`, overflow: 'visible', filter: 'drop-shadow(3px 0 0 #FFFFFF) drop-shadow(-3px 0 0 #FFFFFF) drop-shadow(0 3px 0 #FFFFFF) drop-shadow(0 -3px 0 #FFFFFF) drop-shadow(0 7px 8px rgba(69,39,133,0.3))'}}>
        <path d="M50 0 C54 34 66 46 100 50 C66 54 54 66 50 100 C46 66 34 54 0 50 C34 46 46 34 50 0Z" fill={colors.lime} />
      </svg>
    );
  };
  const fadeAll = 1 - E(t, d - 0.16, d);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{opacity: fadeAll}}>
        {/* the page: lilac mist paper, dotted like a notebook, with grain */}
        <AbsoluteFill style={{background: colors.lilacMist, backgroundImage: `radial-gradient(${colors.lilacNew} 2.2px, transparent 2.8px)`, backgroundSize: '44px 44px', backgroundPosition: '22px 22px', opacity: 1 - o * 0.6}}>
          <Grain id="pp-base" opacity={0.38} />
        </AbsoluteFill>
        <AbsoluteFill style={{scale: life, transformOrigin: '50% 40%'}}>
          {scrap('orange', 500, 200, 470, 420, 7, 0.18, 900, colors.orange, `radial-gradient(${colors.lilacMist} 24%, transparent 27%)`, '24px 24px')}
          {scrap('lined', 40, 175, 430, 300, -7, 0.24, -900, colors.lightLilacNew, `repeating-linear-gradient(180deg, transparent 0 40px, ${colors.lilacNew} 40px 43px)`)}
          {strip('lilac', 1040, colors.lilacNew, 0.12, -1400, -1.6)}
        </AbsoluteFill>
        {print}
        <AbsoluteFill style={{scale: life, transformOrigin: '50% 40%'}}>
          {strip('dark', 1165, ink, 0.22, 1400, 1.2)}
          {sparkle(0, 130, 300, 120, 0.8)}
          {sparkle(1, 845, 1135, 78, 0.92)}
        </AbsoluteFill>
        <Grain id="pp-top" opacity={0.12} />
      </AbsoluteFill>
      {/* the picture tears open like a sheet of paper */}
      {tp < 1 ? (
        <>
          {[topPoly, botPoly].map((poly, i) => (
            <AbsoluteFill key={i} style={{transform: `translateY(${(i ? 1 : -1) * tp * 1250}px) rotate(${(i ? 4 : -5) * tp}deg)`, filter: 'drop-shadow(0 12px 16px rgba(69,39,133,0.4))'}}>
              <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
                <polyline points={edge.map((e) => `${e.x},${e.y + (i ? -6 : 6)}`).join(' ')} fill="none" stroke="#FFFFFF" strokeWidth={22} strokeLinejoin="round" />
              </svg>
              <AbsoluteFill style={{clipPath: poly}}>
                <Clip src={src} trimStart={trimStart} />
              </AbsoluteFill>
            </AbsoluteFill>
          ))}
        </>
      ) : null}
    </AbsoluteFill>
  );
};

// ---------- Paper collage, star cameo look (2026-11-13, Reel Library 2: "more similar to this example, with my face
// moving and still speaking in the middle, and different paper collage objects appearing all around me") ----------
// label "seconds of the tear, 2" (style 2 = this look), text = the cut-paper word above their head (default "collage"),
// face = their face track (scripts or build/face_track_skin.py) so their face stays in the middle of the cut-out.
// A lilac gingham page with lime paper sparkles, a big lilac paper star burst behind them, their live talking picture
// cut out with scissors (a torn oval with a white paper edge, their face kept in its middle), a ransom-note word made of
// paper letters, and eight paper stickers (clapperboard, film strip, heart, phone, play button, scissors, camera, star)
// that pop in one after the other around them, all in stop motion (12 steps a second, small handmade jitter).
// A dark purple torn strip low down (behind the captions, y 1400 to 1660) keeps them readable. Ending: the stickers pop off and the cut-out
// opens up into the full video, so it goes back to the footage without a cut.
const ragOval = (seed: string, cx: number, cy: number, rx: number, ry: number, amp: number, n = 72) => {
  const off = tearOff(seed, n, amp, amp * 0.5);
  return `polygon(${off
    .slice(0, n)
    .map((v, i) => {
      const a = (i / n) * Math.PI * 2;
      return `${(cx + Math.cos(a) * (rx + v)).toFixed(1)}px ${(cy + Math.sin(a) * (ry + v)).toFixed(1)}px`;
    })
    .join(', ')})`;
};
const starPts = (cx: number, cy: number, rOut: number, rIn: number, k: number, seed: string, amp: number) =>
  Array.from({length: k * 2}, (_, i) => {
    const a = (i / (k * 2)) * Math.PI * 2 - Math.PI / 2;
    const r = (i % 2 ? rIn : rOut) + (random(`${seed}${i}`) - 0.5) * amp;
    return `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`;
  }).join(' ');
const sticker = 'drop-shadow(3px 0 0 #FFFFFF) drop-shadow(-3px 0 0 #FFFFFF) drop-shadow(0 3px 0 #FFFFFF) drop-shadow(0 -3px 0 #FFFFFF) drop-shadow(0 9px 9px rgba(69,39,133,0.32))';
const sparklePath = 'M50 0 C54 34 66 46 100 50 C66 54 54 66 50 100 C46 66 34 54 0 50 C34 46 46 34 50 0Z';
const PaperStarCameo: React.FC<EffectProps> = ({src, trimStart, label, text, face}) => {
  const {t, d} = useT();
  const [tear] = nums(label, [0.3]);
  const si = Math.floor(t * 12);
  const step = si / 12;
  const outA = d - 0.34;
  const o = E(t, outA, d - 0.03, Easing.inOut(Easing.cubic));
  const away = E(t, outA, outA + 0.2, Easing.in(Easing.quad));
  const boil = (id: string, px = 2.5, deg = 0.6): [number, number, number] => {
    const k = 1 - o;
    return [(random(`${id}x${si}`) - 0.5) * 2 * px * k, (random(`${id}y${si}`) - 0.5) * 2 * px * k, (random(`${id}r${si}`) - 0.5) * 2 * deg * k];
  };
  const popIn = (at: number) => E(step, at, at + 0.17, bounceSettle);

  // tear at the start (same torn line as the photo print look)
  const tp = E(t, 0, tear, Easing.in(Easing.quad));
  const edge = Array.from({length: 23}).map((_, i) => ({x: (i / 22) * 1080, y: 880 + (random(`pv${i}`) - 0.5) * 140}));
  const topPoly = `polygon(0 0, 1080px 0, ${edge.slice().reverse().map((e) => `${e.x}px ${e.y}px`).join(', ')})`;
  const botPoly = `polygon(${edge.map((e) => `${e.x}px ${e.y}px`).join(', ')}, 1080px 1920px, 0 1920px)`;

  // their cut-out: a torn oval, their face kept in its middle, opening into the full video at the end
  const CX = 540;
  const CY = 835;
  const RX = 245;
  const RY = 315;
  const f = useFace(face, trimStart);
  const kS = 0.84;
  const placed = E(step, 0.18, 0.43, bounceSettle);
  const [cbx, cby, cbr] = boil('cameo', 2, 0.4);
  // ending: first their picture lines up with the full video (0.18 s), then the cut-out opens up around it
  const o2 = E(t, outA, outA + 0.18, Easing.inOut(Easing.cubic));
  const grow = 1 + 4.2 * E(t, outA + 0.1, d - 0.03, Easing.in(Easing.cubic));
  const s = kS + (1 - kS) * o2;
  const tx = (CX - f.x * kS) * (1 - o2);
  const ty = (CY + 40 - f.y * kS) * (1 - o2);
  const camRot = (-3 + (1 - placed) * -7 + cbr) * (1 - o2);
  const camScale = (1.25 - 0.25 * placed) * (1 - o2) + o2;
  const cameo = (
    <AbsoluteFill style={{transformOrigin: `${CX}px ${CY}px`, transform: `translate(${cbx * (1 - o2)}px, ${cby * (1 - o2) + (1 - placed) * 40}px) rotate(${camRot}deg) scale(${camScale})`, opacity: placed > 0 ? 1 : 0}}>
      <AbsoluteFill style={{filter: `drop-shadow(0 16px 20px rgba(69,39,133,${0.38 * (1 - o)}))`}}>
        <AbsoluteFill style={{background: '#FFFFFF', clipPath: ragOval('cw', CX, CY, (RX + 20) * grow, (RY + 20) * grow, 16), opacity: 1 - o}}>
          <Grain id="psc-white" opacity={0.1} />
        </AbsoluteFill>
      </AbsoluteFill>
      <AbsoluteFill style={{clipPath: ragOval('ci', CX, CY, RX * grow, RY * grow, 7), background: ink}}>
        <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, transformOrigin: '0 0', transform: `translate(${tx}px, ${ty}px) scale(${s})`}}>
          <Clip src={src} trimStart={trimStart} />
        </div>
        <AbsoluteFill style={{background: 'linear-gradient(120deg, rgba(255,255,255,0.18), transparent 30%, transparent 78%, rgba(255,255,255,0.08))', opacity: 1 - o}} />
      </AbsoluteFill>
    </AbsoluteFill>
  );

  // the big paper star burst behind them
  const starIn = popIn(0.1);
  const [sbx, sby, sbr] = boil('star', 2, 0.5);
  const starRot = -16 * (1 - starIn) + step * 3 + sbr;
  const star = (
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, transformOrigin: `${CX}px ${CY + 20}px`, transform: `translate(${sbx}px, ${sby}px) rotate(${starRot}deg) scale(${starIn * (1 - away * 0.9)})`, overflow: 'visible', filter: 'drop-shadow(0 12px 16px rgba(69,39,133,0.3))'}}>
      <defs>
        <filter id="psc-star-grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={3} />
          <feColorMatrix values="0 0 0 0 0.27  0 0 0 0 0.15  0 0 0 0 0.52  0 0 0 -1.6 1.05" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
        <radialGradient id="psc-star-fill" cx="50%" cy="45%" r="60%">
          <stop offset="0%" stopColor={colors.lilacNew} />
          <stop offset="100%" stopColor={colors.lilacNew} />
        </radialGradient>
      </defs>
      <polygon points={starPts(CX, CY + 20, 470, 250, 8, 'pscw', 16)} fill="#FFFFFF" />
      <polygon points={starPts(CX, CY + 20, 452, 238, 8, 'pscc', 16)} fill="url(#psc-star-fill)" />
      <polygon points={starPts(CX, CY + 20, 452, 238, 8, 'pscc', 16)} fill={ink} filter="url(#psc-star-grain)" />
    </svg>
  );

  // lime paper sparkles on the page
  const sparkles: [number, number, number, number][] = [
    [150, 330, 70, 0.05], [905, 300, 90, 0.1], [95, 1180, 60, 0.15], [960, 1080, 66, 0.08], [300, 1420, 54, 0.2],
    [820, 1460, 72, 0.12], [985, 640, 50, 0.18], [85, 820, 46, 0.22], [560, 300, 44, 0.25], [690, 1560, 50, 0.16],
  ];

  // the cut-paper word (ransom note letters)
  const word = (text || 'collage').trim().slice(0, 9);
  const letterFonts = [fonts.title, fonts.subtitle, fonts.label, fonts.subtitleSerifItalic, fonts.title, fonts.subtitleCondensed, fonts.subtitle, fonts.label, fonts.title];
  const letterBg = ['#FFFFFF', colors.lightLilacNew, ink, '#FFFFFF', colors.orange, colors.lilacMist, '#FFFFFF', colors.lightLilacNew, ink];
  const LW = Math.min(92, 640 / word.length);
  const wordX = 540 - (word.length * LW) / 2;
  const letters = word.split('').map((ch, i) => {
    const p = popIn(0.42 + i * 0.05) * (1 - away);
    const [bx, by, br] = boil(`lt${i}`, 2, 1.5);
    const bg = letterBg[i % letterBg.length];
    const fg = bg === ink ? colors.lightLilacNew : bg === colors.orange ? ink : i % 3 === 1 ? colors.orange : ink;
    const h = 112 + (random(`lh${i}`) - 0.5) * 22;
    return (
      <div key={i} style={{position: 'absolute', left: wordX + i * LW - 6, top: 395 - h / 2 + (random(`ly${i}`) - 0.5) * 22, width: LW + 8, height: h, translate: `${bx}px ${by - away * 160}px`, rotate: `${(random(`lr${i}`) - 0.5) * 16 + br}deg`, scale: p, opacity: 1 - away, filter: 'drop-shadow(0 6px 8px rgba(69,39,133,0.3))'}}>
        <div style={{position: 'absolute', inset: 0, background: '#FFFFFF', clipPath: ragRect(`lw${i}`, LW + 8, h, 8, 0)}} />
        <div style={{position: 'absolute', inset: 0, background: bg, clipPath: ragRect(`lc${i}`, LW + 8, h, 8, 4), display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
          <Grain id={`psc-l${i}`} opacity={0.25} />
          <span style={{position: 'relative', fontFamily: letterFonts[i % letterFonts.length], fontSize: 84, lineHeight: 1, color: fg, textTransform: i % 2 ? 'uppercase' : 'none'}}>{ch}</span>
        </div>
      </div>
    );
  });

  // paper stickers around them: [x, y, width, height, rotation, appears at, drawing (viewBox w h)]
  const objs: [number, number, number, number, number, number, string, React.ReactNode][] = [
    [845, 575, 170, 160, 10, 0.5, '0 0 100 94', (
      <g key="clap">
        <rect x={8} y={38} width={84} height={52} rx={5} fill={ink} />
        <rect x={16} y={52} width={68} height={6} rx={3} fill={colors.lilacNew} />
        <rect x={16} y={66} width={44} height={6} rx={3} fill={colors.lilacNew} />
        <g transform="rotate(-16 8 36)">
          <rect x={8} y={20} width={84} height={16} rx={3} fill="#FFFFFF" stroke={ink} strokeWidth={3} />
          {[0, 1, 2, 3].map((k) => <polygon key={k} points={`${16 + k * 20},21 ${28 + k * 20},21 ${20 + k * 20},35 ${8 + k * 20},35`} fill={ink} />)}
        </g>
      </g>
    )],
    [195, 690, 240, 120, -12, 0.62, '0 0 200 100', (
      <g key="film">
        <rect x={0} y={8} width={200} height={84} rx={6} fill={ink} />
        {Array.from({length: 9}).map((_, k) => <rect key={`a${k}`} x={8 + k * 22} y={15} width={11} height={9} rx={2} fill={colors.lilacMist} />)}
        {Array.from({length: 9}).map((_, k) => <rect key={`b${k}`} x={8 + k * 22} y={76} width={11} height={9} rx={2} fill={colors.lilacMist} />)}
        {[0, 1, 2].map((k) => <rect key={`f${k}`} x={10 + k * 63} y={30} width={54} height={40} rx={4} fill={k === 1 ? colors.lightLilacNew : colors.lilacNew} />)}
        <polygon points="93,40 111,50 93,60" fill={colors.orange} />
      </g>
    )],
    [880, 790, 112, 100, 12, 0.74, '0 0 100 92', <path key="heart" d="M50 88 C20 66 6 50 6 32 C6 18 17 8 30 8 C40 8 46 14 50 22 C54 14 60 8 70 8 C83 8 94 18 94 32 C94 50 80 66 50 88Z" fill={colors.orange} />],
    [178, 975, 112, 186, 8, 0.86, '0 0 60 100', (
      <g key="phone">
        <rect x={2} y={2} width={56} height={96} rx={10} fill={ink} />
        <rect x={7} y={10} width={46} height={80} rx={6} fill={colors.lightLilacNew} />
        <rect x={22} y={5} width={16} height={3} rx={1.5} fill={colors.lilacNew} />
        <circle cx={30} cy={46} r={12} fill="#FFFFFF" />
        <polygon points="26,39 37,46 26,53" fill={colors.orange} />
        <rect x={12} y={70} width={26} height={4} rx={2} fill={colors.lilacNew} />
        <rect x={12} y={78} width={18} height={4} rx={2} fill={colors.lilacNew} />
      </g>
    )],
    [812, 1000, 124, 124, -8, 0.98, '0 0 100 100', (
      <g key="play">
        <circle cx={50} cy={50} r={46} fill={colors.orange} />
        <polygon points="40,30 72,50 40,70" fill="#FFFFFF" />
      </g>
    )],
    [205, 1255, 160, 160, 14, 1.1, '0 0 100 100', (
      <g key="scissors">
        <polygon points="30,58 96,74 30,66" fill="#FFFFFF" stroke={ink} strokeWidth={2.5} strokeLinejoin="round" />
        <polygon points="40,72 94,30 46,79" fill="#FFFFFF" stroke={ink} strokeWidth={2.5} strokeLinejoin="round" />
        <circle cx={22} cy={57} r={12} fill="none" stroke={colors.orange} strokeWidth={8} />
        <circle cx={35} cy={83} r={12} fill="none" stroke={colors.orange} strokeWidth={8} />
        <circle cx={52} cy={66} r={4} fill={ink} />
      </g>
    )],
    [808, 1268, 150, 120, -10, 1.22, '0 0 100 80', (
      <g key="camera">
        <rect x={30} y={6} width={26} height={16} rx={4} fill={colors.lilacNew} />
        <rect x={4} y={16} width={92} height={58} rx={11} fill={colors.lilacNew} />
        <rect x={74} y={24} width={13} height={8} rx={2} fill={colors.lime} />
        <circle cx={50} cy={45} r={22} fill={ink} />
        <circle cx={50} cy={45} r={12} fill={colors.lightLilacNew} />
        <circle cx={45} cy={40} r={4} fill="#FFFFFF" />
      </g>
    )],
    [140, 478, 104, 104, -14, 1.34, '0 0 100 100', <path key="star5" d="M50 4 L61 36 L96 38 L68 58 L78 92 L50 72 L22 92 L32 58 L4 38 L39 36Z" fill={colors.orange} />],
  ];
  const objects = objs.map(([x, y, w, h, rot, at, vb, node], i) => {
    const p = popIn(at) * (1 - away);
    const [bx, by, br] = boil(`ob${i}`, 2.5, 1.5);
    const wob = step >= at ? Math.exp(-6 * (step - at)) * Math.sin((step - at) * 30) * 10 : 0;
    return (
      <svg key={i} width={w} height={h} viewBox={vb} style={{position: 'absolute', left: x - w / 2 + bx, top: y - h / 2 + by, scale: p, opacity: 1 - away, rotate: `${rot + wob + br}deg`, overflow: 'visible', filter: sticker}}>
        {node}
      </svg>
    );
  });

  // two pieces of see-through tape holding the cut-out
  const tape = (i: number) => {
    const p = popIn(0.32 + i * 0.08) * (1 - away);
    const zz = Array.from({length: 7}).map((_, k) => `${k % 2 ? 9 : 0}px ${(k / 6) * 58}px`);
    const zzR = Array.from({length: 7}).map((_, k) => `${k % 2 ? 191 : 200}px ${58 - (k / 6) * 58}px`);
    return (
      <div key={`tp${i}`} style={{position: 'absolute', left: i ? CX + RX - 120 : CX - RX - 70, top: i ? CY + RY - 110 : CY - RY + 10, width: 200, height: 58, rotate: `${i ? -34 : -40}deg`, scale: p, clipPath: `polygon(${zz.join(', ')}, ${zzR.join(', ')})`, backgroundImage: `repeating-linear-gradient(90deg, rgba(255,255,255,0.2) 0 3px, transparent 3px 11px), linear-gradient(180deg, rgba(255,255,255,0.6), ${colors.lightLilacNew}B0 40%, ${colors.lilacNew}99)`}} />
    );
  };

  // the bottom strip under the captions
  const stripIn = E(step, 0.2, 0.45, easeOut);
  const SW = 1260;
  const SH = 260;
  const fadeAll = 1 - o;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{opacity: fadeAll}}>
        {/* the page: lilac gingham paper with grain */}
        <AbsoluteFill style={{background: colors.lilacMist, backgroundImage: `linear-gradient(90deg, rgba(197,161,244,0.24) 50%, transparent 50%), linear-gradient(0deg, rgba(197,161,244,0.24) 50%, transparent 50%)`, backgroundSize: '128px 128px'}}>
          <Grain id="psc-base" opacity={0.42} />
        </AbsoluteFill>
        {sparkles.map(([x, y, size, at], i) => {
          const p = popIn(at) * (1 - away);
          const [bx, by, br] = boil(`sk${i}`, 2, 4);
          return (
            <svg key={`sk${i}`} width={size} height={size} viewBox="0 0 100 100" style={{position: 'absolute', left: x - size / 2 + bx, top: y - size / 2 + by, scale: p * (1 + Math.sin(step * 7 + i * 1.7) * 0.08), rotate: `${(i % 2 ? 12 : -9) + br}deg`, overflow: 'visible', filter: 'drop-shadow(0 4px 4px rgba(69,39,133,0.22))'}}>
              <path d={sparklePath} fill={colors.lime} />
            </svg>
          );
        })}
        {star}
        {/* dark purple torn strip behind the captions */}
        <div style={{position: 'absolute', left: -90, top: 1400, width: SW, height: SH, translate: `${(1 - stripIn) * 1400 + boil('strip', 1.5, 0.2)[0]}px ${away * 500}px`, rotate: '-1.8deg', filter: 'drop-shadow(0 -8px 14px rgba(69,39,133,0.3))'}}>
          <div style={{position: 'absolute', inset: 0, background: '#FFFFFF', clipPath: ragRect('pscs-w', SW, SH, 26, 0)}} />
          <div style={{position: 'absolute', inset: 0, background: ink, clipPath: ragRect('pscs-c', SW, SH, 26, 9)}}>
            <Grain id="psc-strip" opacity={0.2} />
          </div>
        </div>
      </AbsoluteFill>
      {cameo}
      <AbsoluteFill style={{opacity: fadeAll}}>
        {tape(0)}
        {tape(1)}
        {letters}
        {[0, 1].map((i) => {
          const p = popIn(0.8 + i * 0.1) * (1 - away);
          const x = i ? wordX + word.length * LW + 10 : wordX - 30;
          const y = i ? 335 : 450;
          return (
            <svg key={`ls${i}`} width={70} height={70} viewBox="0 0 100 100" style={{position: 'absolute', left: x - 35, top: y - 35, scale: p, rotate: `${i ? 18 : -12}deg`, overflow: 'visible', filter: sticker}}>
              <path d={sparklePath} fill={colors.lime} />
            </svg>
          );
        })}
        {objects}
        <Grain id="psc-top" opacity={0.1} />
      </AbsoluteFill>
      {tp < 1 ? (
        <>
          {[topPoly, botPoly].map((poly, i) => (
            <AbsoluteFill key={i} style={{transform: `translateY(${(i ? 1 : -1) * tp * 1250}px) rotate(${(i ? 4 : -5) * tp}deg)`, filter: 'drop-shadow(0 12px 16px rgba(69,39,133,0.4))'}}>
              <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
                <polyline points={edge.map((e) => `${e.x},${e.y + (i ? -6 : 6)}`).join(' ')} fill="none" stroke="#FFFFFF" strokeWidth={22} strokeLinejoin="round" />
              </svg>
              <AbsoluteFill style={{clipPath: poly}}>
                <Clip src={src} trimStart={trimStart} />
              </AbsoluteFill>
            </AbsoluteFill>
          ))}
        </>
      ) : null}
    </AbsoluteFill>
  );
};

export const PaperCollage: React.FC<EffectProps> = (props) =>
  props.cutout ? <PaperCollageCut {...props} /> : nums(props.label, [0.3, 0])[1] === 2 ? <PaperStarCameo {...props} /> : <PaperPrintCollage {...props} />;
const PaperCollageCut: React.FC<EffectProps> = ({src, trimStart, cutout, images, label}) => {
  const {t, d, frame, fps} = useT();
  const [tear, peel] = nums(label, [0.35, 0.3]);
  const step = Math.floor(t * 12) / 12; // stop motion: things move 12 times a second
  const tp = E(t, 0, tear, Easing.in(Easing.quad));
  const out = E(t, d - peel, d, Easing.in(Easing.quad));
  const edge = Array.from({length: 17}).map((_, i) => ({x: (i / 16) * 1080, y: 900 + (random(`pc${i}`) - 0.5) * 150}));
  const topPoly = `polygon(0 0, 1080px 0, ${edge.slice().reverse().map((e) => `${e.x}px ${e.y}px`).join(', ')})`;
  const botPoly = `polygon(${edge.map((e) => `${e.x}px ${e.y}px`).join(', ')}, 1080px 1920px, 0 1920px)`;
  const flutter = (i: number) => Math.sin(step * 9 + i * 2.1) * 0.6;
  const layer = (i: number, color: string, top: number, from: number, at: number, rot: number) => {
    const p = E(step, at, at + 0.25, bounceSettle) * (1 - out);
    return (
      <div key={i} style={{position: 'absolute', left: -60, top, width: 1200, height: 1920 - top + 80, translate: `${(1 - p) * from}px ${out * 500}px`, rotate: `${rot + flutter(i)}deg`, filter: 'drop-shadow(0 -10px 14px rgba(69,39,133,0.28))'}}>
        <div style={{position: 'absolute', inset: 0, background: color, clipPath: `polygon(${torn(`ly${i}`, 5, 7)}, 100% 100%, 0 100%)`}}>
          <Grain id={`pg${i}`} opacity={0.35} />
        </div>
      </div>
    );
  };
  const sun = E(step, 0.3, 0.7, bounceSettle) * (1 - out);
  // Photo print mode (no cut-out, 2026-11-12): their live picture as a torn paper print taped on the collage.
  // Used when no clean cut-out can be made: it never shows a rough outline around them.
  const photo = !cutout;
  const shapes: [number, number, number, React.ReactNode][] = [
    [photo ? 150 : 150, photo ? 300 : 470, 0.75, <path key="s" d="M50 4 L61 36 L96 38 L68 58 L78 92 L50 72 L22 92 L32 58 L4 38 L39 36Z" fill={colors.orange} />],
    [photo ? 930 : 860, photo ? 560 : 430, 1.0, <path key="a" d="M8 60 L60 60 L60 82 L96 48 L60 14 L60 36 L8 36Z" fill={colors.lilacNew} />],
    [photo ? 175 : 130, photo ? 1150 : 1010, 1.25, <g key="p"><circle cx={50} cy={50} r={46} fill="#FFFFFF" /><path d="M38 26 L76 50 L38 74Z" fill={ink} /></g>],
    [photo ? 810 : 900, photo ? 1190 : 960, 1.5, <path key="q" d="M10 60 Q22 20 34 60 T58 60 T82 60 T94 40" stroke={ink} strokeWidth={9} fill="none" strokeLinecap="round" />],
  ];
  // The print: white paper with torn edges (box 120..860 x 300..1200), the picture inside, tilted, coming in by steps.
  const PX = 120;
  const PY = 300;
  const PW = 740;
  const PH = 900;
  const B = 24; // white paper border
  const rag = (seed: string, w: number, h: number, a: number) => {
    const n = 26;
    const m = 30;
    const j = (k: string) => (random(`${seed}${k}`) - 0.5) * a;
    const pts: string[] = [];
    for (let i = 0; i <= n; i++) pts.push(`${(i / n) * w}px ${Math.max(0, a / 2 + j(`t${i}`))}px`);
    for (let i = 0; i <= m; i++) pts.push(`${w - Math.max(0, a / 2 + j(`r${i}`))}px ${(i / m) * h}px`);
    for (let i = n; i >= 0; i--) pts.push(`${(i / n) * w}px ${h - Math.max(0, a / 2 + j(`b${i}`))}px`);
    for (let i = m; i >= 0; i--) pts.push(`${Math.max(0, a / 2 + j(`l${i}`))}px ${(i / m) * h}px`);
    return `polygon(${pts.join(', ')})`;
  };
  const printIn = E(step, 0.12, 0.5, bounceSettle);
  const printRot = -6 + 3.2 * printIn + flutter(5) * 0.6;
  const kS = 0.8; // their picture inside the print: 80% size, their face near the top middle of the print
  const print = photo ? (
    <div style={{position: 'absolute', left: PX, top: PY, width: PW, height: PH, translate: `0 ${(1 - printIn) * 1100 + out * 700}px`, rotate: `${printRot + out * 8}deg`, filter: 'drop-shadow(0 18px 22px rgba(69,39,133,0.38))'}}>
      <div style={{position: 'absolute', inset: 0, background: '#FFFFFF', clipPath: rag('pw', PW, PH, 16)}}>
        <Grain id="pg-print" opacity={0.12} />
      </div>
      <div style={{position: 'absolute', left: B, top: B, width: PW - 2 * B, height: PH - 2 * B, overflow: 'hidden', clipPath: rag('pi', PW - 2 * B, PH - 2 * B, 6), background: ink}}>
        <div style={{position: 'absolute', left: -134, top: -264, width: 1080, height: 1920, transformOrigin: '0 0', scale: kS}}>
          <Clip src={src} trimStart={trimStart} />
        </div>
      </div>
    </div>
  ) : null;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{opacity: 1 - E(t, d - 0.12, d)}}>
        {/* the paper room */}
        <AbsoluteFill style={{background: colors.lilacMist}}>
          <Grain id="pg-base" opacity={0.4} />
        </AbsoluteFill>
        <div style={{position: 'absolute', left: photo ? 470 : 270, top: (photo ? 190 : 260) + (1 - sun) * 700, width: photo ? 540 : 620, height: photo ? 540 : 620, borderRadius: '50%', background: colors.orange, backgroundImage: `radial-gradient(${colors.lilacMist} 26%, transparent 28%)`, backgroundSize: '22px 22px', rotate: `${flutter(9)}deg`, filter: 'drop-shadow(0 8px 12px rgba(69,39,133,0.25))'}} />
        {layer(0, colors.lightLilacNew, 760, -1300, 0.2, -3)}
        {layer(1, colors.lilacNew, 1040, 1300, 0.38, 2.5)}
        {photo ? (
          print
        ) : (
          // them, cut out with a white torn paper edge
          <AbsoluteFill style={{rotate: `${flutter(3) * 0.5}deg`, translate: `0 ${out * 300}px`, filter: 'drop-shadow(0 14px 16px rgba(69,39,133,0.35))'}}>
            {images[0] ? <Cut src={images[0]} trimStart={0} /> : null}
            <Cut src={cutout} trimStart={0} />
          </AbsoluteFill>
        )}
        {layer(2, photo ? ink : colors.lilacMist, photo ? 1150 : 1390, -1300, 0.55, 2)}
        {/* tape: on the top corners of the page, or holding the print */}
        {[0, 1].map((i) => {
          const p = E(step, 0.6 + i * 0.12, 0.8 + i * 0.12, bounceSettle) * (1 - out);
          const tx = photo ? (i ? PX + PW - 130 : PX - 60) : i ? 850 : 60;
          const ty = photo ? PY - 10 + (i ? 26 : -18) + (1 - printIn) * 1100 + out * 700 : 250;
          return <div key={i} style={{position: 'absolute', left: tx, top: ty, width: 190, height: 56, background: `${colors.lilacNew}CC`, rotate: `${i ? 38 : -38}deg`, scale: p, boxShadow: '0 4px 8px rgba(69,39,133,0.2)'}} />;
        })}
        {shapes.map(([x, y, at, shape], i) => {
          const p = E(step, at, at + 0.17, bounceSettle) * (1 - out);
          const wob = step >= at ? Math.exp(-6 * (step - at)) * Math.sin((step - at) * 30) * 12 : 0;
          return (
            <svg key={i} width={130} height={130} viewBox="0 0 100 100" style={{position: 'absolute', left: x - 65, top: y - 65, scale: p, rotate: `${(i % 2 ? 10 : -12) + wob + flutter(i)}deg`, filter: 'drop-shadow(0 0 0 #FFFFFF) drop-shadow(3px 0 0 #FFFFFF) drop-shadow(-3px 0 0 #FFFFFF) drop-shadow(0 3px 0 #FFFFFF) drop-shadow(0 -3px 0 #FFFFFF) drop-shadow(0 8px 8px rgba(69,39,133,0.3))', overflow: 'visible'}}>
              {shape}
            </svg>
          );
        })}
        <Grain id="pg-top" opacity={0.18} />
      </AbsoluteFill>
      {/* the picture tears open like a sheet of paper */}
      {tp < 1 ? (
        <>
          <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, transform: `translateY(${-tp * 1250}px) rotate(${-tp * 5}deg)`}}>
            <polyline points={edge.map((e) => `${e.x},${e.y}`).join(' ')} fill="none" stroke="#FFFFFF" strokeWidth={24} strokeLinejoin="round" />
          </svg>
          {[topPoly, botPoly].map((poly, i) => (
            <AbsoluteFill key={i} style={{transform: `translateY(${(i ? 1 : -1) * tp * 1250}px) rotate(${(i ? 4 : -5) * tp}deg)`, filter: 'drop-shadow(0 12px 16px rgba(69,39,133,0.4))'}}>
              <AbsoluteFill style={{clipPath: poly}}>
                <Clip src={src} trimStart={trimStart} />
              </AbsoluteFill>
            </AbsoluteFill>
          ))}
        </>
      ) : null}
      {/* Flash out back to the normal picture */}
      <AbsoluteFill style={{background: '#FFFFFF', opacity: interpolate(frame, [(d - 0.14) * fps, (d - 0.04) * fps, d * fps], [0, 0.85, 0], clamp)}} />
    </AbsoluteFill>
  );
};

// ---------- Row 9. Thought Bubble in frosted glass with Vapor Type inside ----------
// text = the word, label "word starts to form, word fully there, word drifts away, cloud".
// cloud (default 0) = the glass bubble with its little dots. cloud 1 (2026-11-13, "remove the bubble, just keep the
// text, and make the text look more like clouds"): no bubble and no dots, the word itself is a white cloud (puffy
// lumpy edge, lilac shade underneath, soft dark purple shadow so it reads on footage). Mist gathers, the cloud word
// forms from it, floats gently, then drifts up and melts back into mist. Same place as the bubble (centre 295, 368).
const CloudWord: React.FC<{word: string; formAt: number; fullAt: number; awayAt: number}> = ({word, formAt, fullAt, awayAt}) => {
  const {t, d} = useT();
  const form = E(t, formAt, fullAt, Easing.out(Easing.cubic));
  const away = E(t, awayAt, Math.min(d, awayAt + 0.9), Easing.in(Easing.quad));
  const end = E(t, d - 0.2, d);
  const g = Math.min(1, 1 - form + away);
  const size = word.length > 7 ? Math.max(80, Math.round(900 / word.length)) : 132;
  const cx = 295;
  const cy = 368;
  // gathering mist: soft white puffs drift in from 0.3 s, thicken while the word forms, thin out once it is there
  const mistIn = E(t, 0.3, formAt, Easing.inOut(Easing.quad));
  const mist = mistIn * (1 - 0.75 * form) + away * 0.9;
  return (
    <AbsoluteFill style={{opacity: 1 - end}}>
      {Array.from({length: 9}).map((_, i) => {
        const fx = (i / 8 - 0.5) * 2;
        const x = cx + fx * 250 + Math.sin(t * 1.3 + i * 1.7) * 18 - (1 - mistIn) * fx * 60;
        const y = cy + Math.cos(t * 1.1 + i * 2.3) * 22 + (i % 2 ? 18 : -14) - away * 70;
        const r = 54 + (i % 3) * 16;
        return <div key={i} style={{position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: '50%', background: '#FFFFFF', filter: `blur(${20 + away * 12}px)`, opacity: mist * 0.55}} />;
      })}
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
        <defs>
          <filter id="cloud-word" x="-20%" y="-60%" width="140%" height="220%" colorInterpolationFilters="sRGB">
            {/* fatten the letters, make the edge lumpy like a cumulus, then soften it a little */}
            <feMorphology in="SourceAlpha" operator="dilate" radius={size * 0.008} result="fat" />
            <feTurbulence type="fractalNoise" baseFrequency={0.075} numOctaves={2} seed={7} result="noise" />
            <feDisplacementMap in="fat" in2="noise" scale={size * 0.09} xChannelSelector="R" yChannelSelector="G" result="lumpy" />
            <feGaussianBlur in="lumpy" stdDeviation={size * 0.018} result="soft" />
            <feComponentTransfer in="soft" result="shape">
              <feFuncA type="linear" slope={1.8} intercept={-0.35} />
            </feComponentTransfer>
            {/* lilac shade on the underside of every puff */}
            <feOffset in="shape" dy={-size * 0.11} result="up" />
            <feComposite in="shape" in2="up" operator="out" result="under" />
            <feGaussianBlur in="under" stdDeviation={size * 0.045} result="underSoft" />
            <feFlood floodColor={colors.lilacNew} floodOpacity={0.95} />
            <feComposite in2="underSoft" operator="in" result="lilac" />
            <feComposite in="lilac" in2="shape" operator="in" result="shade" />
            {/* white light on the top of every puff */}
            <feOffset in="shape" dy={size * 0.07} result="down" />
            <feComposite in="shape" in2="down" operator="out" result="top" />
            <feGaussianBlur in="top" stdDeviation={size * 0.03} result="topSoft" />
            <feFlood floodColor="#FFFFFF" />
            <feComposite in2="shape" operator="in" result="body" />
            <feFlood floodColor={colors.lilacMist} />
            <feComposite in2="shape" operator="in" result="mistBody" />
            <feFlood floodColor="#FFFFFF" />
            <feComposite in2="topSoft" operator="in" result="shine" />
            {/* soft dark purple shadow below, so the white cloud reads on the footage */}
            <feGaussianBlur in="shape" stdDeviation={size * 0.09} result="sb" />
            <feOffset in="sb" dy={size * 0.07} result="so" />
            <feFlood floodColor={colors.darkPurple} floodOpacity={0.42} />
            <feComposite in2="so" operator="in" result="shadow" />
            <feMerge>
              <feMergeNode in="shadow" />
              <feMergeNode in="mistBody" />
              <feMergeNode in="body" />
              <feMergeNode in="shade" />
              <feMergeNode in="shine" />
            </feMerge>
          </filter>
        </defs>
        <g
          style={{
            filter: `blur(${g * 14}px)`,
            opacity: Math.max(0, 1 - g * 1.05),
            transform: `translate(0px, ${Math.sin(t * 2.2) * 6 - away * 60 + (1 - form) * 20}px) scale(${1 + away * 0.12 + (1 - form) * 0.06})`,
            transformOrigin: `${cx}px ${cy}px`,
          }}
        >
          <text
            x={cx}
            y={cy}
            textAnchor="middle"
            dominantBaseline="central"
            filter="url(#cloud-word)"
            style={{fontFamily: fonts.title, fontSize: size, letterSpacing: `${0.11 + g * 0.4}em`, fill: '#FFFFFF'}}
          >
            {word}
          </text>
        </g>
      </svg>
    </AbsoluteFill>
  );
};
export const GlassThought: React.FC<EffectProps> = ({text, label}) => {
  const {t, d} = useT();
  const [formAt, fullAt, awayAt, cloud] = nums(label, [1.3, 1.7, 2.05, 0]);
  const word = text || 'DREAMT';
  if (cloud > 0) return <CloudWord word={word} formAt={formAt} fullAt={fullAt} awayAt={awayAt} />;
  const burst = E(t, d - 0.15, d);
  const dot = (x: number, y: number, r: number, at: number) => {
    const p = pop(t, at, 0.25);
    return <div style={{position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, ...glassM(r, 0.62), scale: p * (1 + burst * 0.5), opacity: Math.min(1, p * 3) * (1 - burst)}} />;
  };
  const main = pop(t, 0.3, 0.45);
  const form = E(t, formAt, fullAt, Easing.out(Easing.cubic));
  const away = E(t, awayAt, awayAt + 0.45, Easing.in(Easing.quad));
  const g = 1 - form + away;
  return (
    <AbsoluteFill>
      {dot(506, 574, 12, 0)}
      {dot(462, 546, 19, 0.1)}
      {dot(404, 512, 27, 0.2)}
      <div style={{position: 'absolute', left: 70, top: 250, width: 450, height: 236, ...glassM(118, 0.62), scale: main * (1 + burst * 0.25), opacity: Math.min(1, main * 3) * (1 - burst), transformOrigin: '80% 100%', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        <div style={{...edged(fonts.title, 100, colors.orange, 5), letterSpacing: `${g * 0.5}em`, marginRight: `${-g * 0.5}em`, filter: `blur(${g * 16}px) drop-shadow(0 4px 12px rgba(69,39,133,0.3))`, opacity: Math.max(0, 1 - g * 0.95), translate: `0 ${-away * 46 + (1 - form) * 18}px`}}>{word}</div>
        {/* drifting vapor */}
        {Array.from({length: 7}).map((_, i) => {
          const v = Math.max(1 - form, away);
          return <div key={i} style={{position: 'absolute', left: 60 + i * 50 + Math.sin(t * 2 + i) * 16, top: 86 + Math.cos(t * 1.6 + i * 2) * 26 - away * 50, width: 70, height: 70, borderRadius: 35, background: '#FFFFFF', filter: 'blur(18px)', opacity: v * 0.55 * E(t, formAt - 0.2, formAt + 0.1)}} />;
        })}
        <Sheen p={E(t, 0.5, 1.2, (v) => v)} strength={0.5} />
      </div>
    </AbsoluteFill>
  );
};

// ---------- Rows 10 to 12. The library recording: inflates like a balloon to the full screen, then plays with a
// camera that glides to each button, hand-drawn circles, click sparks and a tick. Everything is set in "text" (JSON):
// segs [[from, to, recording from, recording to]...]  the recording plays between these moments (seconds of the item)
// cam  [[time, zoom, x, y]...]                         where the camera looks (px of the recording, 1080 wide)
// marks [["circle", from, to, x, y, w, h] | ["spark", at, x, y] | ["tick", at, x, y, size]...]
// look "hand": the phone in a hand on the dotted page; photo {src, w, h, gx, gy, gw, gh}: a real hand photo instead of the drawn hand
// balloon {pop, puffs [..], swell, full, x, y, k}      the small window (middle x, y; k = its size, 1 = full screen)
// still {scale, oy, band} (2026-11-13, Reel Library 2: "avoid moving the hand ... fit my captions so we can read them"):
// the hand and phone stay still (scaled by "scale" around x 540, y "oy"), the camera zooms the recording INSIDE the
// screen instead, and a dark purple band rises from y "band" to the bottom so the light captions sit on a calm background.
type Demo = {segs: number[][]; cam: number[][]; marks: (string | number)[][]; balloon: {pop: number; puffs: number[]; swell: number; full: number; x: number; y: number; k: number}; height: number; look?: string; barGap?: number[]; photo?: HandPhoto; still?: {scale: number; oy: number; band: number}};
const demoDefault: Demo = {segs: [[0, 4, 0, 4]], cam: [[0, 1.055, 540, 1070]], marks: [], balloon: {pop: 0, puffs: [0.4, 1.1, 1.8], swell: 2.2, full: 2.65, x: 210, y: 945, k: 0.26}, height: 2348};

// ---------- Hand holding a phone (2026-11-12, Reel Library 2: "a hand holding a phone that shows the recording
// inside", from the picture in their vault). Drawn with code in the brand lilacs (a soft clay look, no skin colour),
// on a 1080 x 1920 page: the phone is x 170..770, y 290..1552, the screen x 186..754, y 306..1536 (568 x 1230).
// The thumb lies on the left edge, four finger tips wrap round the right edge, the wrist goes out at the bottom.
export const HP = {x: 170, y: 290, w: 600, h: 1262, sx: 186, sy: 306, sw: 568, sh: 1230};
const skin = (id: string, down = false) => (
  <>
    <linearGradient id={`${id}-g`} x1="0" y1="0" x2={down ? '0.25' : '1'} y2="1">
      <stop offset="0" stopColor={colors.lilacMist} />
      <stop offset="0.45" stopColor={colors.lightLilacNew} />
      <stop offset="1" stopColor={colors.lilacNew} />
    </linearGradient>
    <linearGradient id={`${id}-n`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#FFFFFF" />
      <stop offset="1" stopColor={colors.lilacMist} />
    </linearGradient>
  </>
);
const HandBack: React.FC = () => (
  <svg width={1080} height={2700} viewBox="0 0 1080 2700" style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', filter: 'drop-shadow(0 26px 40px rgba(69,39,133,0.35))'}}>
    <defs>{skin('hb')}</defs>
    {/* palm and wrist behind the phone (the wrist goes far down, so a smaller hand still leaves the frame) */}
    <path d="M 70 2700 C 80 2200, 92 1700, 118 1520 C 130 1450, 150 1400, 196 1378 L 760 1290 C 848 1300, 884 1366, 866 1452 C 846 1560, 790 1700, 720 1900 C 690 2100, 680 2400, 676 2700 Z" fill="url(#hb-g)" />
    <path d="M 118 1530 C 130 1450, 150 1405, 196 1380" stroke="#FFFFFF" strokeOpacity={0.7} strokeWidth={10} fill="none" strokeLinecap="round" style={{filter: 'blur(4px)'}} />
    <path d="M 760 1700 C 730 1800, 712 1880, 700 1990" stroke={ink} strokeOpacity={0.12} strokeWidth={26} fill="none" strokeLinecap="round" style={{filter: 'blur(10px)'}} />
  </svg>
);
const HandFront: React.FC = () => {
  // fingers: centre y, left (tip) x, right (knuckle) x, height
  const fingers: [number, number, number, number][] = [
    [1012, 738, 880, 94],
    [1110, 734, 884, 96],
    [1204, 740, 876, 90],
    [1290, 752, 858, 78],
  ];
  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
      <defs>{skin('hf')}{skin('hd', true)}</defs>
      {fingers
        .slice()
        .reverse()
        .map(([cy, x0, x1, h], i) => {
          const r = h / 2;
          return (
            <g key={i} transform={`rotate(-9 ${x0} ${cy})`} style={{filter: 'drop-shadow(0 8px 10px rgba(69,39,133,0.32))'}}>
              <rect x={x0} y={cy - r} width={x1 - x0} height={h} rx={r} fill="url(#hd-g)" />
              {/* the nail at the tip, on the phone's edge */}
              <rect x={x0 + 8} y={cy - r + 12} width={46} height={h - 24} rx={(h - 24) / 2} fill="url(#hf-n)" opacity={0.95} />
              <rect x={x0 + 16} y={cy - r + 18} width={20} height={8} rx={4} fill="#FFFFFF" opacity={0.9} />
              {/* knuckle line and a soft top light */}
              <path d={`M ${x0 + 92} ${cy - r + 16} q 8 ${r - 16} 0 ${2 * r - 32}`} stroke={ink} strokeOpacity={0.16} strokeWidth={4} fill="none" strokeLinecap="round" />
              <rect x={x0 + 60} y={cy - r + 8} width={x1 - x0 - 84} height={10} rx={5} fill="#FFFFFF" opacity={0.55} />
            </g>
          );
        })}
      {/* thumb on the left edge, slightly over the screen */}
      <g transform="translate(150 1470) rotate(13)" style={{filter: 'drop-shadow(10px 14px 16px rgba(69,39,133,0.38))'}}>
        <path d="M -78 60 C -80 -120, -64 -290, -56 -370 A 56 56 0 0 1 56 -376 C 66 -290, 80 -130, 84 60 Z" fill="url(#hf-g)" />
        <rect x={-38} y={-410} width={76} height={98} rx={36} fill="url(#hf-n)" />
        <rect x={-24} y={-398} width={18} height={40} rx={9} fill="#FFFFFF" opacity={0.9} />
        <path d="M -40 -205 q 40 14 80 0" stroke={ink} strokeOpacity={0.18} strokeWidth={5} fill="none" strokeLinecap="round" />
        <path d="M -60 -40 C -62 -150, -52 -260, -44 -330" stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={9} fill="none" strokeLinecap="round" style={{filter: 'blur(3px)'}} />
      </g>
    </svg>
  );
};
// A real photo of a hand and phone instead of the drawn one (2026-11-13, Reel Library 2: "ask Gemini to generate a
// proper picture of the hand and phone"). src = a PNG whose screen and background are see-through (made from a green
// screen photo with projects/261112_ReelLibary2/build/hand_photo_key.py); w, h = photo size; gx, gy, gw, gh = the
// screen box in photo px. The photo is scaled so its screen lands on the drawn phone's screen (HP), same width, so
// everything placed on the recording (frames, taps, tick) stays where it was. The recording plays behind the photo.
export type HandPhoto = {src: string; w: number; h: number; gx: number; gy: number; gw: number; gh: number};
// The phone with its screen; children are drawn inside the screen (568 x 1230 px, top-left = 0, 0).
export const HandPhone: React.FC<{children: React.ReactNode; style?: React.CSSProperties; photo?: HandPhoto}> = ({children, style, photo}) => {
  if (photo) {
    const k = HP.sw / photo.gw;
    return (
      <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, transformOrigin: '0 0', ...style}}>
        <div style={{position: 'absolute', left: HP.sx, top: HP.sy, width: HP.sw, height: photo.gh * k, borderRadius: 64, overflow: 'hidden', background: '#000000'}}>
          {children}
          {/* a soft glass reflection over the screen */}
          <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(120deg, rgba(255,255,255,0.12), transparent 30%, transparent 75%, rgba(255,255,255,0.05))', pointerEvents: 'none'}} />
        </div>
        <Img src={staticFile(photo.src)} style={{position: 'absolute', left: HP.sx - photo.gx * k, top: HP.sy - photo.gy * k, width: photo.w * k, height: photo.h * k, filter: 'drop-shadow(0 26px 40px rgba(69,39,133,0.35))'}} />
      </div>
    );
  }
  return (
  <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, transformOrigin: '0 0', ...style}}>
    <HandBack />
    <div style={{position: 'absolute', left: HP.x, top: HP.y, width: HP.w, height: HP.h, borderRadius: 86, background: `linear-gradient(135deg, ${colors.lilacNew}, ${colors.neonPurple} 18%, #000000 40%, #000000 70%, ${colors.darkPurple} 88%, ${colors.lilacNew})`, boxShadow: '0 40px 70px rgba(69,39,133,0.45), inset 0 0 0 3px rgba(255,255,255,0.35)'}}>
      {/* side buttons */}
      {[[170, 70], [270, 110], [400, 110]].map(([y, h], i) => (
        <div key={i} style={{position: 'absolute', left: -7, top: y, width: 8, height: h, borderRadius: 4, background: colors.darkPurple}} />
      ))}
      <div style={{position: 'absolute', left: HP.sx - HP.x, top: HP.sy - HP.y, width: HP.sw, height: HP.sh, borderRadius: 72, overflow: 'hidden', background: '#000000'}}>
        {children}
        {/* glass reflection over the screen */}
        <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(120deg, rgba(255,255,255,0.16), transparent 30%, transparent 75%, rgba(255,255,255,0.06))', pointerEvents: 'none'}} />
      </div>
    </div>
    <HandFront />
  </div>
  );
};
// Dotted page behind the hand (like a halftone print): lilac mist, dark purple dots, denser at the edges.
const Halftone: React.FC<{opacity?: number}> = ({opacity = 1}) => (
  <AbsoluteFill style={{opacity, background: colors.lilacMist}}>
    <AbsoluteFill style={{backgroundImage: `radial-gradient(${colors.darkPurple} 34%, transparent 37%)`, backgroundSize: '30px 30px', opacity: 0.5, maskImage: 'radial-gradient(ellipse 60% 55% at 50% 48%, transparent 25%, black 95%)', WebkitMaskImage: 'radial-gradient(ellipse 60% 55% at 50% 48%, transparent 25%, black 95%)'}} />
    <AbsoluteFill style={{background: `radial-gradient(ellipse 55% 45% at 50% 45%, rgba(255,255,255,0.7), transparent 70%)`}} />
  </AbsoluteFill>
);
// A neat highlight frame that draws itself (rounded rectangle, starts top left, clockwise). Recording px.
const FocusFrame: React.FC<{x: number; y: number; w: number; h: number; p: number; fade: number; stroke: number}> = ({x, y, w, h, p, fade, stroke}) => {
  const r = Math.min(h / 2, w / 2, 44);
  const L = 2 * (w + h) - (8 - 2 * Math.PI) * r;
  const x0 = x - w / 2;
  const y0 = y - h / 2;
  const d = `M ${x0 + r} ${y0} H ${x0 + w - r} A ${r} ${r} 0 0 1 ${x0 + w} ${y0 + r} V ${y0 + h - r} A ${r} ${r} 0 0 1 ${x0 + w - r} ${y0 + h} H ${x0 + r} A ${r} ${r} 0 0 1 ${x0} ${y0 + h - r} V ${y0 + r} A ${r} ${r} 0 0 1 ${x0 + r} ${y0} Z`;
  return (
    <g opacity={1 - fade}>
      <path d={d} stroke={colors.orange} strokeOpacity={0.35} strokeWidth={stroke * 3.2} fill="none" strokeLinecap="round" strokeDasharray={L} strokeDashoffset={L * (1 - p)} style={{filter: `blur(${stroke * 0.9}px)`}} />
      <path d={d} stroke={colors.orange} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={L} strokeDashoffset={L * (1 - p)} />
    </g>
  );
};
// A finger tap: a soft white ring that grows and fades, with a few short orange sparks. Recording px.
const Tap: React.FC<{x: number; y: number; p: number; size: number}> = ({x, y, p, size}) =>
  p <= 0 || p >= 1 ? null : (
    <>
      <div style={{position: 'absolute', left: x - size, top: y - size, width: size * 2, height: size * 2, borderRadius: '50%', border: `${size * 0.09}px solid rgba(255,255,255,${0.9 * (1 - p)})`, background: `rgba(255,255,255,${0.25 * (1 - p)})`, boxSizing: 'border-box', scale: 0.35 + 0.85 * easeOut(p)}} />
      <Sparks x={x} y={y} p={p} size={size / 75} n={8} />
    </>
  );

// Hand look of the library demo: the phone in a hand on the dotted page, the recording playing inside; the camera
// pushes in on the moments of "cam"; the marks are neat frames that draw themselves, taps and a tick.
const LibraryDemoHand: React.FC<{src: string; cfg: Demo}> = ({src, cfg}) => {
  const {t, d, fps} = useT();
  const s = HP.sw / 1080; // recording px -> screen px
  const cam = cfg.cam;
  let ci = 0;
  while (ci < cam.length - 1 && t >= cam[ci + 1][0]) ci++;
  const c0 = cam[ci];
  const c1 = cam[Math.min(cam.length - 1, ci + 1)];
  const glide = c1[4] ?? 0.4;
  const q = ci === cam.length - 1 ? 1 : E(t, c1[0] - glide, c1[0], inOut);
  const z = c0[1] + (c1[1] - c0[1]) * q;
  const zs = 1 + Math.max(0, z - 1.055) * 2.6; // camera push on the whole hand and phone
  const fx = HP.sx + (c0[2] + (c1[2] - c0[2]) * q) * s;
  const fy = HP.sy + (c0[3] + (c1[3] - c0[3]) * q) * s;
  const a = Math.min(1, (zs - 1) / 0.3);
  const rise = E(t, 0, 0.45, bounceSettle);
  const out = E(t, d - 0.35, d, Easing.in(Easing.quad));
  const bg = E(t, 0, 0.22) * (1 - E(t, d - 0.18, d));
  const stroke = 6.5 / s;
  // barGap [from, to]: while the phone's own download sheet is up, the page scrolls up a little so the sheet sits above the home bar
  const shift = cfg.barGap ? 280 * E(t, cfg.barGap[0], cfg.barGap[0] + 0.25, inOut) * (1 - E(t, cfg.barGap[1], cfg.barGap[1] + 0.25, inOut)) : 0;
  const scroll: React.CSSProperties = {position: 'absolute', left: 0, top: 0, width: 1080, height: cfg.height, transform: `translateY(${-shift}px)`};
  if (cfg.still) return <LibraryDemoStill src={src} cfg={cfg} still={cfg.still} zoom={z} cx={c0[2] + (c1[2] - c0[2]) * q} cy={c0[3] + (c1[3] - c0[3]) * q} shift={shift} />;
  return (
    <AbsoluteFill>
      <Halftone opacity={bg} />
      <AbsoluteFill style={{transformOrigin: `${fx}px ${fy}px`, transform: `translate(${(540 - fx) * a}px, ${(900 - fy) * a}px) scale(${zs})`}}>
        <HandPhone photo={cfg.photo} style={{translate: `${-(1 - rise) * 120}px ${(1 - rise) * 1500 + out * 1700}px`, rotate: `${-6 * (1 - rise) + Math.sin(t * 1.3) * 0.6 + out * 8}deg`, transformOrigin: '540px 1600px'}}>
          <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: cfg.height, transformOrigin: '0 0', scale: s}}>
            <div style={scroll}>
            {cfg.segs.map(([a0, b0, s0, s1], i) => (
              <Sequence key={i} from={Math.round(a0 * fps)} durationInFrames={Math.max(1, Math.round(b0 * fps) - Math.round(a0 * fps))} premountFor={fps}>
                <Video src={staticFile(src)} trimBefore={Math.round(s0 * fps)} playbackRate={Math.max(0.1, (s1 - s0) / (b0 - a0))} muted style={{position: 'absolute', left: 0, top: 0, width: 1080, height: cfg.height}} />
              </Sequence>
            ))}
            <svg width={1080} height={cfg.height} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
              {cfg.marks.map((m, i) => {
                if (m[0] !== 'circle') return null;
                const [, a1, b1, x, y, w, h] = m as [string, number, number, number, number, number, number];
                if (t < a1 || t > b1) return null;
                return <FocusFrame key={i} x={x} y={y} w={w} h={h} p={E(t, a1, a1 + 0.45, inOut)} fade={E(t, b1 - 0.25, b1)} stroke={stroke} />;
              })}
            </svg>
            </div>
            {/* the browser bar of the recording stays outside the picture: a dark home bar instead (and captions stay readable) */}
            <div style={{position: 'absolute', left: 0, top: 1985, width: 1080, height: cfg.height - 1985, background: `linear-gradient(180deg, #000000, ${colors.darkPurple})`}}>
              <div style={{position: 'absolute', left: 390, bottom: 34, width: 300, height: 12, borderRadius: 6, background: 'rgba(255,255,255,0.75)'}} />
            </div>
            <div style={scroll}>
            {cfg.marks.map((m, i) => {
              if (m[0] === 'spark') {
                const [, at, x, y] = m as [string, number, number, number];
                return <Tap key={i} x={x} y={y} p={E(t, at, at + 0.45, (v) => v)} size={90} />;
              }
              if (m[0] === 'tick') {
                const [, at, x, y, size] = m as [string, number, number, number, number];
                const k = size * 1.5;
                return t < at ? null : (
                  <div key={i} style={{position: 'absolute', left: x - k / 2, top: y - k / 2, width: k, height: k, borderRadius: '50%', background: colors.orange, scale: pop(t, at, 0.35), boxShadow: '0 6px 16px rgba(0,0,0,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
                    <Tick size={k * 0.8} p={E(t, at + 0.08, at + 0.38)} color="#FFFFFF" />
                  </div>
                );
              }
              return null;
            })}
            </div>
          </div>
        </HandPhone>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// Still look of the hand demo (see "still" in Demo): the hand never moves; the recording zooms inside the screen.
const LibraryDemoStill: React.FC<{src: string; cfg: Demo; still: {scale: number; oy: number; band: number}; zoom: number; cx: number; cy: number; shift: number}> = ({src, cfg, still, zoom, cx, cy, shift}) => {
  const {t, d, fps} = useT();
  const s = HP.sw / 1080; // recording px -> screen px
  const zi = 1 + Math.max(0, zoom - 1.055) * 2.6; // zoom of the recording inside the screen
  const a = Math.min(1, (zi - 1) / 0.3);
  const vh = 1985; // visible height of the recording above the home bar (recording px)
  const px = cx + (540 - cx) * a;
  const py = cy + (vh * 0.5 - cy) * a;
  const tx = Math.min(0, Math.max(1080 - 1080 * zi, px - cx * zi));
  const ty = Math.min(0, Math.max(vh - vh * zi, py - cy * zi));
  const inner: React.CSSProperties = {position: 'absolute', left: 0, top: 0, width: 1080, height: cfg.height, transformOrigin: '0 0', transform: `translate(${tx}px, ${ty - shift}px) scale(${zi})`};
  const show = E(t, 0, 0.35, easeOut) * (1 - E(t, d - 0.3, d, Easing.in(Easing.quad)));
  const bg = E(t, 0, 0.22) * (1 - E(t, d - 0.18, d));
  const stroke = 6.5 / s / zi;
  return (
    <AbsoluteFill>
      <Halftone opacity={bg} />
      <AbsoluteFill style={{opacity: show, transformOrigin: `540px ${still.oy}px`, scale: still.scale * (0.94 + 0.06 * show)}}>
        <HandPhone photo={cfg.photo}>
          <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: cfg.height, transformOrigin: '0 0', scale: s}}>
            <div style={inner}>
              {cfg.segs.map(([a0, b0, s0, s1], i) => (
                <Sequence key={i} from={Math.round(a0 * fps)} durationInFrames={Math.max(1, Math.round(b0 * fps) - Math.round(a0 * fps))} premountFor={fps}>
                  <Video src={staticFile(src)} trimBefore={Math.round(s0 * fps)} playbackRate={Math.max(0.1, (s1 - s0) / (b0 - a0))} muted style={{position: 'absolute', left: 0, top: 0, width: 1080, height: cfg.height}} />
                </Sequence>
              ))}
              <svg width={1080} height={cfg.height} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
                {cfg.marks.map((m, i) => {
                  if (m[0] !== 'circle') return null;
                  const [, a1, b1, x, y, w, h] = m as [string, number, number, number, number, number, number];
                  if (t < a1 || t > b1) return null;
                  return <FocusFrame key={i} x={x} y={y} w={w} h={h} p={E(t, a1, a1 + 0.45, inOut)} fade={E(t, b1 - 0.25, b1)} stroke={stroke} />;
                })}
              </svg>
            </div>
            {/* the browser bar of the recording stays outside the picture: a dark home bar instead */}
            <div style={{position: 'absolute', left: 0, top: 1985, width: 1080, height: cfg.height - 1985, background: `linear-gradient(180deg, #000000, ${colors.darkPurple})`}}>
              <div style={{position: 'absolute', left: 390, bottom: 34, width: 300, height: 12, borderRadius: 6, background: 'rgba(255,255,255,0.75)'}} />
            </div>
            <div style={inner}>
              {cfg.marks.map((m, i) => {
                if (m[0] === 'spark') {
                  const [, at, x, y] = m as [string, number, number, number];
                  return <Tap key={i} x={x} y={y} p={E(t, at, at + 0.45, (v) => v)} size={90 / zi} />;
                }
                if (m[0] === 'tick') {
                  const [, at, x, y, size] = m as [string, number, number, number, number];
                  const k = size * 1.5;
                  return t < at ? null : (
                    <div key={i} style={{position: 'absolute', left: x - k / 2, top: y - k / 2, width: k, height: k, borderRadius: '50%', background: colors.orange, scale: pop(t, at, 0.35), boxShadow: '0 6px 16px rgba(0,0,0,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
                      <Tick size={k * 0.8} p={E(t, at + 0.08, at + 0.38)} color="#FFFFFF" />
                    </div>
                  );
                }
                return null;
              })}
            </div>
          </div>
        </HandPhone>
      </AbsoluteFill>
      {/* the caption band: dark purple from "band" down, over the wrist, so the light captions read cleanly */}
      <div style={{position: 'absolute', left: 0, right: 0, top: still.band, bottom: 0, opacity: bg, background: `linear-gradient(180deg, rgba(69,39,133,0) 0px, rgba(69,39,133,0.92) 120px, ${colors.darkPurple} 170px)`}} />
    </AbsoluteFill>
  );
};

export const LibraryDemo: React.FC<EffectProps> = ({src, text}) => {
  const {t, d, fps} = useT();
  let cfg = demoDefault;
  try {
    if (text.trim()) cfg = {...demoDefault, ...JSON.parse(text)};
  } catch {
    // keep the default
  }
  if (cfg.look === 'hand') return <LibraryDemoHand src={src} cfg={cfg} />;
  const b = cfg.balloon;
  // camera: smooth glide between the keyframes
  const cam = cfg.cam;
  let ci = 0;
  while (ci < cam.length - 1 && t >= cam[ci + 1][0]) ci++;
  const c0 = cam[ci];
  const c1 = cam[Math.min(cam.length - 1, ci + 1)];
  // a keyframe [time, zoom, x, y, glide]: the camera starts to move "glide" seconds before the keyframe's time
  const glide = c1[4] ?? 0.4;
  const q = ci === cam.length - 1 ? 1 : E(t, c1[0] - glide, c1[0], inOut);
  const z = c0[1] + (c1[1] - c0[1]) * q;
  const cx = c0[2] + (c1[2] - c0[2]) * q;
  const cy = c0[3] + (c1[3] - c0[3]) * q;
  // balloon: the size of the window, a wobble after each puff
  const sizes = [b.k, b.k * 1.3, b.k * 1.66, b.k * 2.1];
  let k = b.k * pop(t, b.pop, 0.35);
  let wob = 0;
  b.puffs.forEach((at, i) => {
    k += (sizes[i + 1] - sizes[i]) * E(t, at, at + 0.3, bounceSettle);
    if (t >= at) wob += Math.exp(-7 * (t - at)) * Math.sin((t - at) * 22) * 0.07;
  });
  const sw = E(t, b.swell, b.full, Easing.inOut(Easing.quad));
  k += (1 - sizes[3]) * sw;
  if (t >= b.full) wob += Math.exp(-8 * (t - b.full)) * Math.sin((t - b.full) * 24) * 0.018;
  const air = E(t, b.pop, b.swell, (x) => x) * (1 - sw);
  const wx = b.x + (540 - b.x) * sw;
  const wy = b.y + (960 - b.y) * sw;
  const full = t >= b.full + 0.5;
  const out = E(t, d - 0.3, d, Easing.in(Easing.quad));
  if (t < b.pop) return null;
  return (
    <AbsoluteFill style={{scale: 1 + out * 0.35, opacity: 1 - out, filter: out > 0 ? `blur(${out * 16}px)` : undefined}}>
      <div style={{position: 'absolute', left: wx - 540, top: wy - 960, width: 1080, height: 1920, transform: full ? undefined : `scale(${k * (1 + wob)}, ${k * (1 - wob)})`, borderRadius: full ? 0 : 150 * (1 - sw) + air * 60, overflow: 'hidden', boxShadow: full ? undefined : '0 60px 140px rgba(69,39,133,0.45)', background: '#1B1230'}}>
        <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: cfg.height, transformOrigin: '0 0', transform: `translate(${540 - cx * z}px, ${960 - cy * z}px) scale(${z})`}}>
          {cfg.segs.map(([a, bb, s0, s1], i) => (
            <Sequence key={i} from={Math.round(a * fps)} durationInFrames={Math.max(1, Math.round(bb * fps) - Math.round(a * fps))} premountFor={fps}>
              <Video src={staticFile(src)} trimBefore={Math.round(s0 * fps)} playbackRate={Math.max(0.1, (s1 - s0) / (bb - a))} muted style={{position: 'absolute', left: 0, top: 0, width: 1080, height: cfg.height}} />
            </Sequence>
          ))}
          <svg width={1080} height={cfg.height} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
            {cfg.marks.map((m, i) => {
              if (m[0] !== 'circle') return null;
              const [, a, bb, x, y, w, h] = m as [string, number, number, number, number, number, number];
              if (t < a || t > bb) return null;
              const len = Math.PI * (w + h) * 0.6;
              return <path key={i} d={loopPath(x, y, w, h)} stroke={colors.orange} strokeWidth={9 / z} fill="none" strokeLinecap="round" strokeLinejoin="round" pathLength={len} strokeDasharray={len} strokeDashoffset={len * (1 - E(t, a, a + 0.4))} opacity={1 - E(t, bb - 0.22, bb)} />;
            })}
          </svg>
          {cfg.marks.map((m, i) => {
            if (m[0] === 'spark') {
              const [, at, x, y] = m as [string, number, number, number];
              return <Sparks key={i} x={x} y={y} p={E(t, at, at + 0.4, (v) => v)} size={1.1 / z} />;
            }
            if (m[0] === 'tick') {
              const [, at, x, y, size] = m as [string, number, number, number, number];
              return t < at ? null : <Tick key={i} size={size} p={E(t, at, at + 0.3)} style={{position: 'absolute', left: x - size / 2, top: y - size / 2, scale: pop(t, at, 0.3), filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.4))'}} />;
            }
            return null;
          })}
        </div>
        {/* the balloon's soft white shine and thin glass rim */}
        {full ? null : (
          <>
            <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 28% 18%, rgba(255,255,255,0.75), transparent 46%)', opacity: air * 0.8}} />
            <div style={{position: 'absolute', inset: 0, borderRadius: 150 * (1 - sw) + air * 60, border: `${Math.min(14, 3 / Math.max(0.05, k))}px solid rgba(255,255,255,0.85)`, boxSizing: 'border-box', opacity: 1 - sw}} />
          </>
        )}
      </div>
    </AbsoluteFill>
  );
};

// ---------- Row 13. Claude Chat: the example video is dropped in, the prompt pasted, then sent ----------
// 2026-11-13 (Reel Library 2 feedback "still looks horrendous and not like the claude chat, split the screen in two to
// properly show the chat animation"): rebuilt as a big, neat copy of the real Claude app for the TOP half of a split
// screen (their footage below, video clip split {side: "top"}). Window from y 250 to 800, left 70 to right 1010.
// One thing at a time, like the real app: the new chat page (spark and greeting in a serif, white message box with
// "+" and the orange send button), the video is dragged in (the box shows an orange dashed drop line), it uploads
// (ring), the prompt is pasted, the cursor presses send, the page turns into the chat: the video and the message go
// up on the right as their message, the box slides down ("Reply to Claude"), Claude's spark thinks and the answer types.
// images[0] = the example video, text "file name|prompt|Claude's answer|greeting", label "drop, paste, send".
const uiF = (size: number, weight = 400, op = 1): React.CSSProperties => ({fontFamily: '"Noto Sans", Poppins', fontSize: size, fontWeight: weight, color: ink, opacity: op, lineHeight: 1.3, whiteSpace: 'nowrap'});
const serifF = (size: number): React.CSSProperties => ({fontFamily: '"Instrument Serif Upright", "Instrument Serif", serif', fontSize: size, color: ink, lineHeight: 1.2, whiteSpace: 'nowrap'});
export const GlassChatUpload: React.FC<EffectProps> = ({images, text, label}) => {
  const {t, d} = useT();
  const [upAt, pasteAt, sendAt] = nums(label, [0.15, 0.76, 1.41]);
  const [file, prompt, reply, hello] = lines(text, 'Shatter.mp4|Recreate this Shatter transition in code|Here is your Shatter transition, made in code:|What shall we make today?');
  // window (page px)
  const WX = 70;
  const WY = 250;
  const WW = 940;
  const WH = 550;
  const inP = pop(t, 0, 0.36);
  const out = E(t, d - 0.22, d, easeIn);
  // the drag: from the top right of the window into the message box
  const land = upAt + 0.38;
  const drag = E(t, upAt, land, inOut);
  const ring = E(t, land, pasteAt - 0.04, (v) => v);
  const upDone = E(t, pasteAt - 0.06, pasteAt + 0.06);
  const drop = E(t, upAt - 0.05, upAt + 0.08) * (1 - E(t, land - 0.02, land + 0.1));
  const paste = E(t, pasteAt, pasteAt + 0.1);
  const pasteGlow = 1 - E(t, pasteAt + 0.12, pasteAt + 0.45);
  const press = E(t, sendAt - 0.07, sendAt) * (1 - E(t, sendAt, sendAt + 0.12));
  // after send: the page turns into the chat
  const s = E(t, sendAt, sendAt + 0.42, inOut);
  const think = E(t, sendAt + 0.32, sendAt + 0.45);
  const typeAt = sendAt + 0.45;
  const typed = Math.floor(reply.length * E(t, typeAt, Math.max(typeAt + 0.2, d - 0.32), (v) => v));
  // message box (window px): big in the middle on the new chat page, small at the bottom in the chat
  const BX = 40;
  const BW = WW - 80;
  const BY0 = 196;
  const BH0 = 296;
  const BY = BY0 + (430 - BY0) * s;
  const BH = BH0 + (100 - BH0) * s;
  // the video tile (window px): dragged in, then it goes up on the right with their message
  const tw = 104 + 6 * s;
  const th = 136 + 10 * s;
  const slotX = BX + 22;
  const slotY = BY0 + 20;
  const startX = WW - 190;
  const startY = 70;
  const tileX = t < sendAt ? startX + (slotX - startX) * drag : slotX + (WW - 40 - 110 - slotX) * s;
  const tileY = t < sendAt ? startY + (slotY - startY) * drag - Math.sin(drag * Math.PI) * 30 : slotY + (84 - slotY) * s;
  const tileK = t < sendAt ? 1.22 - 0.22 * drag : 1;
  const tileR = t < sendAt ? 7 * (1 - drag) : 0;
  // cursor (page px): carries the tile, waits, goes to the send button, clicks, then leaves
  const sendX = WX + BX + BW - 20 - 30;
  const sendY = WY + BY0 + BH0 - 18 - 30;
  const goSend = E(t, pasteAt + 0.12, sendAt - 0.08, inOut);
  const grabX = WX + tileX + tw * 0.62;
  const grabY = WY + tileY + th * 0.55;
  const enter = E(t, 0, upAt, easeOut);
  const curX = t < upAt ? 1060 + (grabX - 1060) * enter : t < sendAt ? grabX + (sendX - grabX) * goSend : sendX;
  const curY = t < upAt ? 420 + (grabY - 420) * enter : t < sendAt ? grabY + (sendY - grabY) * goSend : sendY;
  const curOp = Math.min(1, t / 0.08) * (1 - E(t, sendAt + 0.15, sendAt + 0.4));
  const tile = (
    <div style={{position: 'absolute', left: tileX, top: tileY, width: tw, height: th, borderRadius: 16, overflow: 'hidden', background: colors.lilacNew, scale: tileK, rotate: `${tileR}deg`, transformOrigin: '50% 50%', boxShadow: drag < 1 ? `0 ${18 * (1 - drag) + 4}px ${30 * (1 - drag) + 10}px rgba(69,39,133,${0.18 + 0.2 * (1 - drag)})` : '0 4px 12px rgba(69,39,133,0.18)', border: '2px solid #FFFFFF', boxSizing: 'border-box'}}>
      {images[0] ? <CardMedia src={images[0]} w={tw} h={th} /> : null}
      {/* uploading: the tile is dimmed with an orange ring that fills up */}
      {t >= land && upDone < 1 ? (
        <svg width={tw} height={th} viewBox={`0 0 ${tw} ${th}`} style={{position: 'absolute', inset: 0, background: `rgba(69,39,133,${0.45 * (1 - upDone)})`}}>
          <circle cx={tw / 2} cy={th / 2} r={22} fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth={6} opacity={1 - upDone} />
          <circle cx={tw / 2} cy={th / 2} r={22} fill="none" stroke={colors.orange} strokeWidth={6} strokeLinecap="round" pathLength={100} strokeDasharray={100} strokeDashoffset={100 * (1 - ring)} transform={`rotate(-90 ${tw / 2} ${th / 2})`} opacity={1 - upDone} />
        </svg>
      ) : null}
    </div>
  );
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      {/* a soft lilac light on the purple panel, behind the window */}
      <div style={{position: 'absolute', left: WX - 120, top: WY - 160, width: WW + 240, height: WH + 320, background: 'radial-gradient(ellipse at 50% 50%, rgba(197,161,244,0.45), rgba(197,161,244,0) 62%)', opacity: inP}} />
      <div style={{position: 'absolute', left: WX, top: WY, width: WW, height: WH, borderRadius: 34, background: colors.lilacMist, border: '2px solid rgba(255,255,255,0.9)', boxSizing: 'border-box', overflow: 'hidden', boxShadow: '0 30px 70px rgba(0,0,0,0.35), inset 0 2px 0 rgba(255,255,255,0.9)', scale: 0.86 + 0.14 * inP, opacity: Math.min(1, inP * 2.5), transformOrigin: '50% 60%'}}>
        {/* top bar, like the app: the spark and "Claude" on the left, the chat's name on the right once sent */}
        <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 66, display: 'flex', alignItems: 'center', gap: 12, padding: '0 28px', borderBottom: '1.5px solid rgba(69,39,133,0.1)'}}>
          <Spark size={34} />
          <div style={uiF(26, 600)}>Claude</div>
          <div style={{flex: 1}} />
          <div style={{...uiF(22, 500), opacity: 0.55 * s}}>{file.replace(/\.[a-z0-9]+$/i, '')} transition</div>
        </div>
        {/* new chat page: the greeting */}
        <div style={{position: 'absolute', left: 0, right: 0, top: 104 - s * 40, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 18, opacity: 1 - E(t, sendAt, sendAt + 0.18)}}>
          <Spark size={58} />
          <div style={serifF(58)}>{hello}</div>
        </div>
        {/* their sent message on the right: the video (tile below) above a light lilac bubble */}
        {s > 0 ? (
          <div style={{position: 'absolute', right: 40, top: 242 + (1 - s) * 150, padding: '12px 26px', borderRadius: 26, background: colors.lightLilacNew, ...uiF(33, 400), opacity: E(t, sendAt + 0.08, sendAt + 0.3)}}>{prompt}</div>
        ) : null}
        {/* Claude's answer: the spark thinks, then the words type in */}
        {think > 0 ? (
          <>
            <div style={{position: 'absolute', left: 40, top: 318, ...serifF(46), opacity: think}}>{reply.slice(0, typed)}</div>
            <div style={{position: 'absolute', left: 40, top: typed > 0 ? 376 : 328, opacity: think}}>
              <Spark size={typed > 0 ? 40 : 48} style={{rotate: `${t * 220}deg`, scale: 1 + Math.sin(t * 11) * 0.1}} />
            </div>
          </>
        ) : null}
        {/* the message box */}
        <div style={{position: 'absolute', left: BX, top: BY, width: BW, height: BH, borderRadius: 30, background: '#FFFFFF', border: '1.5px solid rgba(69,39,133,0.14)', boxSizing: 'border-box', boxShadow: '0 8px 24px rgba(69,39,133,0.1)'}}>
          {/* orange dashed line while the video is dragged over it */}
          <div style={{position: 'absolute', inset: 6, borderRadius: 25, border: `4px dashed ${colors.orange}`, background: 'rgba(239,156,84,0.08)', opacity: drop}} />
          {/* placeholder, then the pasted prompt (it glows orange for a moment, like a paste) */}
          {t < sendAt ? (
            <>
              <div style={{position: 'absolute', left: 24, top: 36, ...uiF(32, 400), opacity: 0.45 * (1 - drag)}}>How can I help you today?</div>
              <div style={{position: 'absolute', left: 16, top: 164, padding: '0 8px', borderRadius: 8, background: `rgba(239,156,84,${0.4 * pasteGlow})`, ...uiF(33, 400), opacity: paste}}>{prompt}</div>
            </>
          ) : (
            <div style={{position: 'absolute', left: 84, bottom: 30, ...uiF(30, 400), opacity: 0.45 * E(t, sendAt + 0.25, sendAt + 0.45)}}>Reply to Claude</div>
          )}
          {/* the + button */}
          <div style={{position: 'absolute', left: 18, bottom: 22, width: 52, height: 52, borderRadius: 26, border: '1.5px solid rgba(69,39,133,0.2)', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
            <svg width={24} height={24} viewBox="0 0 24 24">
              <path d="M12 3 V21 M3 12 H21" stroke={ink} strokeWidth={2.6} strokeLinecap="round" />
            </svg>
          </div>
          {/* the send button: pale until there is a message, orange when it can be sent */}
          <div style={{position: 'absolute', right: 20, bottom: 18, width: 60, height: 60, borderRadius: 16, background: colors.orange, opacity: t < sendAt ? 0.35 + 0.65 * paste : 0.35, scale: 1 - press * 0.18, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: paste > 0 && t < sendAt ? '0 6px 14px rgba(239,156,84,0.45)' : undefined}}>
            <svg width={30} height={30} viewBox="0 0 100 100">
              <path d="M50 84 L50 18 M22 46 L50 16 L78 46" stroke="#FFFFFF" strokeWidth={12} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </div>
        {tile}
        <Sheen p={E(t, 0.15, 0.85, (v) => v)} strength={0.35} />
      </div>
      <Sparks x={sendX} y={sendY} p={E(t, sendAt, sendAt + 0.35, (v) => v)} size={0.8} />
      <Cursor x={curX} y={curY} down={press + (t >= upAt && t < land ? 0.6 : 0)} opacity={curOp} />
    </AbsoluteFill>
  );
};

// ---------- Row 14. Download all, on the phone in the hand (same phone as the library demo, 2026-11-12) ----------
// Reel Library 2 feedback "integrate with the previous one where you see a file getting downloaded": the hand with
// the phone comes back on the left, the library page is on the screen, "Download all" is tapped, the phone's
// download sheet comes up like the one of the Shatter video, it is tapped, fills up, and the file is saved.
// images[0] = the library page (a still of the recording, 1080 wide), text "file name|site|button",
// label "tap Download all, tap the sheet, saved, size of the hand (0.62), x of the phone, y of the phone".
export const GlassDownloadAll: React.FC<EffectProps> = ({images, text, label}) => {
  const {t, d} = useT();
  const [tapA, tapB, doneAt, k, px, py] = nums(label, [0.9, 2.15, 2.45, 0.62, 70, 520]);
  const [file, site, button] = lines(text, 'reel-library.zip|duduexe.github.io|Download (352 videos)');
  const s = HP.sw / 1080;
  const rise = E(t, 0, 0.45, bounceSettle);
  const out = E(t, d - 0.26, d, Easing.in(Easing.quad));
  const sheet = E(t, tapA + 0.12, tapA + 0.45, Easing.out(Easing.cubic)) * (1 - E(t, doneAt, doneAt + 0.15, Easing.in(Easing.quad)));
  const pressB = E(t, tapB - 0.05, tapB) * (1 - E(t, tapB, tapB + 0.14));
  const fill = E(t, tapB + 0.05, doneAt - 0.02, (v) => v);
  const bar = E(t, doneAt + 0.12, doneAt + 0.32, Easing.out(Easing.cubic));
  const glowA = E(t, tapA - 0.05, tapA + 0.05) * (1 - E(t, tapA + 0.3, tapA + 0.6));
  const ui = (size: number, weight = 400, color: string = '#000000', op = 1): React.CSSProperties => ({fontFamily: fonts.ui, fontSize: size, fontWeight: weight, color, opacity: op, lineHeight: 1.2, whiteSpace: 'nowrap'});
  return (
    <AbsoluteFill>
      <HandPhone style={{scale: k, translate: `${px - HP.x * k + (1 - rise) * -60}px ${py - HP.y * k + (1 - rise) * 1300 + out * 1300}px`, rotate: `${-5 * (1 - rise) + Math.sin(t * 1.4) * 0.5 - out * 6}deg`}}>
        <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 2348, transformOrigin: '0 0', scale: s}}>
          {images[0] ? <Img src={staticFile(images[0])} style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 2348}} /> : <div style={{position: 'absolute', inset: 0, background: ink}} />}
          {/* "Download all" lights up when it is tapped */}
          <div style={{position: 'absolute', left: 360, top: 300, width: 390, height: 100, borderRadius: 22, boxShadow: `0 0 0 ${10 * glowA}px ${colors.orange}, 0 0 ${50 * glowA}px ${colors.orange}`, opacity: glowA}} />
          <div style={{position: 'absolute', left: 0, top: 1985, width: 1080, height: 363, background: `linear-gradient(180deg, #000000, ${colors.darkPurple})`}}>
            <div style={{position: 'absolute', left: 390, bottom: 34, width: 300, height: 12, borderRadius: 6, background: 'rgba(255,255,255,0.75)'}} />
          </div>
          {/* dim behind the sheet */}
          <div style={{position: 'absolute', inset: 0, background: `rgba(0,0,0,${0.35 * sheet})`}} />
          {/* the phone's download sheet */}
          <div style={{position: 'absolute', left: 50, right: 50, top: 1400 + (1 - sheet) * 1000, height: 560, borderRadius: 64, background: 'rgba(255,255,255,0.97)', boxShadow: '0 -10px 50px rgba(0,0,0,0.3)', padding: '56px 60px', boxSizing: 'border-box', opacity: sheet > 0 ? 1 : 0}}>
            <div style={{display: 'flex', alignItems: 'center', gap: 36}}>
              <svg width={110} height={130} viewBox="0 0 56 66">
                <path d="M4 4 H38 L52 18 V62 H4Z" fill={colors.lilacMist} stroke={ink} strokeWidth={3} strokeLinejoin="round" />
                <path d="M24 6 V40 M20 12 H28 M20 20 H28 M20 28 H28 M20 36 H28" stroke={ink} strokeWidth={3} />
                <rect x={19} y={42} width={10} height={12} rx={2} fill={colors.orange} />
              </svg>
              <div>
                <div style={ui(76, 600)}>{file}</div>
                <div style={ui(58, 400, '#000000', 0.55)}>{site}</div>
              </div>
            </div>
            <div style={{position: 'relative', marginTop: 54, height: 150, borderRadius: 75, background: '#E4E1EA', overflow: 'hidden', scale: 1 - pressB * 0.05, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
              <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: `${fill * 100}%`, background: colors.orange}} />
              <div style={{...ui(64, 600), position: 'relative'}}>{button}</div>
            </div>
          </div>
          {/* saved: a bar like the phone's own, in dark purple with an orange tick */}
          <div style={{position: 'absolute', left: 0, right: 0, top: 1830, height: 150, background: colors.darkPurple, opacity: bar, translate: `0 ${(1 - bar) * 60}px`, display: 'flex', alignItems: 'center', gap: 34, padding: '0 50px', boxSizing: 'border-box'}}>
            <Tick size={86} p={E(t, doneAt + 0.15, doneAt + 0.4)} />
            <div style={{...ui(64, 600, '#FFFFFF'), flex: 1}}>{file}</div>
            <div style={{...ui(54, 500, '#FFFFFF'), padding: '14px 30px', border: '3px solid #FFFFFF', borderRadius: 18}}>Downloads</div>
          </div>
          <Tap x={555} y={350} p={E(t, tapA, tapA + 0.45, (v) => v)} size={110} />
          <Tap x={540} y={1715} p={E(t, tapB, tapB + 0.45, (v) => v)} size={110} />
        </div>
      </HandPhone>
    </AbsoluteFill>
  );
};

// ---------- Rows 15 and 16. Glass Tilt skill card with Border Glow, that turns over into a Checklist ----------
// text "CLAUDE SKILL|SKILL.md|line|line|line|line", label "glow, turn over, tick 1, tick 2, tick 3, tick 4, sweep of light".
export const GlassSkillCard: React.FC<EffectProps> = ({text, label}) => {
  const {t, d} = useT();
  const [glowAt, flipAt, ...rest] = nums(label, [1.1, 2.2, 2.8, 3.6, 4.4, 5.2, 5.9]);
  const sweepAt = rest[rest.length - 1];
  const [title, file, ...items] = lines(text, 'CLAUDE SKILL|SKILL.md|All 352 templates|One prompt for each|How to pick one|Rules to build it');
  const inP = pop(t, 0, 0.4);
  const out = E(t, d - 0.3, d, easeIn);
  const flip = E(t, flipAt, flipAt + 0.5, inOut);
  const back = flip >= 0.5;
  const sx = Math.abs(Math.cos(flip * Math.PI));
  const X = 70;
  const Yv = 580 + (560 - 580) * flip;
  const W = 350 + (380 - 350) * flip;
  const H = 420 + (570 - 420) * flip;
  const tilt = flip > 0 ? 0 : 1;
  const ry = Math.sin(t * 1.7) * 13 * tilt;
  const rx = Math.cos(t * 1.3) * 6 * tilt;
  const glow = E(t, glowAt, glowAt + 0.9, (v) => v);
  const lit = E(t, glowAt, glowAt + 0.2) * (1 - E(t, glowAt + 0.5, glowAt + 1.0));
  const per = 2 * (W + H);
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: X, top: Yv, width: W, height: H, transform: `perspective(1100px) rotateY(${ry}deg) rotateX(${rx}deg) scaleX(${Math.max(0.02, sx)})`, scale: (0.5 + 0.5 * inP) * (1 - out * 0.7), opacity: Math.min(1, inP * 3) * (1 - out), transformOrigin: '50% 50%'}}>
        <div style={{position: 'absolute', inset: 0, ...glassM(40, 0.68)}}>
          {!back ? (
            <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16}}>
              <Spark size={150} style={{scale: 1 + lit * 0.22, filter: `drop-shadow(0 0 ${lit * 26}px ${colors.orange})`}} />
              <div style={{...roxbyte(38), textAlign: 'center', whiteSpace: 'nowrap'}}>{title}</div>
              <div style={{...pirage(28), padding: '4px 18px', borderRadius: 20, background: 'rgba(255,255,255,0.6)'}}>{file}</div>
            </div>
          ) : (
            <div style={{position: 'absolute', inset: 0, padding: '30px 24px'}}>
              <div style={{...roxbyte(30), marginBottom: 22, display: 'flex', alignItems: 'center', gap: 12}}>
                <Spark size={44} />
                {title}
              </div>
              {items.slice(0, 4).map((it, i) => {
                const at = rest[i] ?? flipAt + 0.6 + i * 0.8;
                const show = E(t, flipAt + 0.45 + i * 0.07, flipAt + 0.7 + i * 0.07);
                const tk = E(t, at, at + 0.28);
                return (
                  <div key={i} style={{display: 'flex', alignItems: 'center', gap: 14, height: 104, opacity: show, translate: `${(1 - show) * 20}px 0`, borderTop: i ? '1.5px solid rgba(69,39,133,0.14)' : undefined}}>
                    <div style={{position: 'relative', width: 46, height: 46, borderRadius: 14, background: 'rgba(255,255,255,0.7)', border: `2px solid rgba(69,39,133,0.3)`, boxSizing: 'border-box', flexShrink: 0, scale: 1 + Math.sin(Math.min(1, tk) * Math.PI) * 0.2}}>
                      <Tick size={44} p={tk} style={{position: 'absolute', left: 2, top: -4}} />
                    </div>
                    <div style={{...pirage(32)}}>{it}</div>
                  </div>
                );
              })}
            </div>
          )}
          <Sheen p={back ? E(t, sweepAt, sweepAt + 0.6, (v) => v) : ((t + 0.4) % 1.6) / 0.7} strength={back ? 0.8 : 0.5} />
        </div>
        {/* Border Glow: a glow runs once all around the edge */}
        {glow > 0 && glow < 1 && !back ? (
          <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', filter: `drop-shadow(0 0 10px ${colors.orange}) drop-shadow(0 0 4px #FFFFFF)`}}>
            <rect x={1} y={1} width={W - 2} height={H - 2} rx={40} fill="none" stroke={colors.orange} strokeWidth={6} strokeLinecap="round" pathLength={per} strokeDasharray={`${per * 0.22} ${per}`} strokeDashoffset={-glow * per * 1.0} opacity={Math.min(1, (1 - glow) * 4)} />
          </svg>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

// ---------- Row 16b, option "full profile" (2026-11-13, Reel Library 2: "show someone clicking on the link in my
// bio", from their profile screenshot). A big frosted glass copy of them Instagram profile, laid out like the real app:
// picture, name, posts / followers / following, category, bio, place, then the link line. A mouse cursor glides in
// and clicks the link: the line presses in, a clean orange frame hugs it, sparks, and an orange loading line runs
// under it (the page opens). Nobody follows here: that is the Followers card.
// Used when text has 3 parts or more: "name|link|category|bio|place" (place may be empty),
// label "tap, posts, followers, following, frame" (tap = seconds after the start; frame = when the frame hugs the link,
// default: with the tap).
// 2026-11-13 v2 ("It needs to have my real profile picture and look better"): their real profile photo in a big
// circle with a story ring in brand colours (orange to lilac to dark purple) that draws itself, a top bar with
// the handle like the real app, numbers that count up, each row sliding in one after the other, and a lilac
// mist chip around the link before the click. images[0] = profile picture (square), images[1] unused.
// Optional 6th text part = handle for the top bar (default: dudu.experiments).
const GlassBioProfile: React.FC<EffectProps> = ({images, text, label}) => {
  const {t, d} = useT();
  const [tapAt, posts, followers, following, frameIn] = nums(label, [1.95, 15, 288, 104, -1]);
  const frameAt = frameIn >= 0 ? frameIn : tapAt; // 5th number (2026-11-22): the frame hugs the link earlier than the tap
  const [name, link, category, bio, place, handleIn] = lines(text, '');
  const handle = handleIn || 'dudu.experiments';
  const inP = pop(t, 0, 0.5);
  const out = E(t, d - 0.3, d, easeIn);
  const move = E(t, tapAt - 0.5, tapAt - 0.05, Easing.inOut(Easing.cubic));
  const down = E(t, tapAt - 0.06, tapAt) * (1 - E(t, tapAt, tapAt + 0.16));
  const frameP = E(t, frameAt, frameAt + 0.25);
  const load = E(t, tapAt + 0.1, Math.max(tapAt + 0.4, d - 0.35), (v) => v);
  const ringP = E(t, 0.12, 0.75, inOut);
  const photoP = pop(t, 0.08, 0.5);
  const count = E(t, 0.3, 1.1, easeOut);
  // rows slide up one after the other
  const row = (i: number): React.CSSProperties => {
    const p = E(t, 0.22 + i * 0.09, 0.62 + i * 0.09);
    return {opacity: p, translate: `0 ${(1 - p) * 22}px`};
  };
  // Fixed layout (frame px) so the cursor, which sits outside the glass, lands on the link.
  const L = 84, TOP = 252, W = 912, PAD = 36, PADT = 22;
  const BAR = 48, LINE = 1.5, HEAD = 160, GAP = 14, CAT = 40, BIO = 78, PRE = 10;
  const linkY = TOP + PADT + BAR + LINE + HEAD + GAP + CAT + BIO + PRE; // top of the link line
  const tipX = L + PAD + 270, tipY = linkY + 22;
  const ui = (size: number, extra: React.CSSProperties = {}): React.CSSProperties => ({fontFamily: fonts.ui, fontSize: size, color: ink, lineHeight: 1.3, ...extra});
  const stat = (n: number, word: string, i: number) => (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'flex-start', ...row(i)}}>
      <div style={ui(48, {fontWeight: 700, lineHeight: 1.05, fontVariantNumeric: 'tabular-nums'})}>{Math.round(n * count)}</div>
      <div style={ui(27, {opacity: 0.72, lineHeight: 1.25})}>{word}</div>
    </div>
  );
  const R = HEAD; // avatar box incl. ring
  const ringLen = Math.PI * (R - 8);
  return (
    <AbsoluteFill style={{opacity: 1 - out, translate: `0 ${-out * 60}px`}}>
      <div style={{position: 'absolute', left: L, top: TOP, width: W, padding: `${PADT}px ${PAD}px ${PAD - 6}px`, ...glassM(52, 0.8), scale: 0.6 + 0.4 * inP, opacity: Math.min(1, inP * 3), transformOrigin: '50% 30%'}}>
        {/* top bar like the app: lock, handle, small chevron; three dots on the right */}
        <div style={{display: 'flex', alignItems: 'center', gap: 12, height: BAR, ...row(0)}}>
          <svg width={22} height={26} viewBox="0 0 22 26"><rect x={2} y={11} width={18} height={13} rx={3.5} fill={ink} /><path d="M6 11 V7.5 A5 5 0 0 1 16 7.5 V11" stroke={ink} strokeWidth={2.6} fill="none" /></svg>
          <div style={ui(32, {fontWeight: 700, letterSpacing: -0.3})}>{handle}</div>
          <svg width={20} height={20} viewBox="0 0 20 20"><path d="M4 7 L10 13 L16 7" stroke={ink} strokeWidth={2.8} fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <div style={{flex: 1}} />
          {[0, 1, 2].map((i) => <div key={i} style={{width: 8, height: 8, borderRadius: 4, background: ink, marginLeft: 6}} />)}
        </div>
        <div style={{height: LINE, background: 'rgba(69,39,133,0.12)', marginLeft: -PAD, marginRight: -PAD, ...row(0)}} />
        <div style={{display: 'flex', alignItems: 'center', gap: 40, height: HEAD}}>
          {/* their real photo with a story ring that draws itself */}
          <div style={{position: 'relative', width: R - 16, height: R - 16, flexShrink: 0, marginTop: 8}}>
            <svg width={R - 16} height={R - 16} viewBox={`0 0 ${R - 16} ${R - 16}`} style={{position: 'absolute', inset: 0, rotate: '-90deg', overflow: 'visible'}}>
              <defs>
                <linearGradient id="bioRing" x1="0" y1="1" x2="1" y2="0">
                  <stop offset="0" stopColor={colors.orange} />
                  <stop offset="0.55" stopColor={colors.lilac} />
                  <stop offset="1" stopColor={ink} />
                </linearGradient>
              </defs>
              <circle cx={(R - 16) / 2} cy={(R - 16) / 2} r={(R - 16) / 2 - 3.5} fill="none" stroke="url(#bioRing)" strokeWidth={7} strokeLinecap="round" pathLength={100} strokeDasharray={100} strokeDashoffset={100 * (1 - ringP)} />
            </svg>
            <div style={{position: 'absolute', inset: 12, borderRadius: '50%', overflow: 'hidden', background: colors.lightLilacNew, boxShadow: '0 8px 22px rgba(69,39,133,0.28)', scale: 0.7 + 0.3 * photoP, opacity: Math.min(1, photoP * 2)}}>
              {images[0] ? <Img src={staticFile(images[0])} style={{width: '100%', height: '100%', objectFit: 'cover', scale: 1.25, transformOrigin: '52% 36%'}} /> : null}
            </div>
          </div>
          <div style={{display: 'flex', flexDirection: 'column', gap: 10, marginTop: 6}}>
            <div style={ui(40, {fontWeight: 700, ...row(1)})}>{name}</div>
            <div style={{display: 'flex', gap: 58}}>
              {stat(posts, 'posts', 1)}
              {stat(followers, 'followers', 2)}
              {stat(following, 'following', 3)}
            </div>
          </div>
        </div>
        <div style={{height: GAP}} />
        <div style={{height: CAT, display: 'flex', alignItems: 'center', gap: 18, ...row(3)}}>
          <div style={ui(26, {fontWeight: 600, padding: '3px 16px', borderRadius: 999, background: 'rgba(255,255,255,0.6)', border: '1.5px solid rgba(69,39,133,0.14)', opacity: 0.85})}>{category}</div>
          {place ? <div style={ui(27, {opacity: 0.75})}>📍 {place}</div> : null}
        </div>
        <div style={ui(30, {height: BIO, lineHeight: '38px', overflow: 'hidden', paddingTop: 2, boxSizing: 'border-box', ...row(4)})}>{bio}</div>
        <div style={{height: PRE}} />
        <div style={{...row(6)}}>
          <div style={{position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 12, height: 56, padding: '0 20px 0 14px', marginLeft: -6, borderRadius: 999, scale: 1 - down * 0.05, background: frameP > 0 ? `rgba(239,156,84,${0.12 + 0.12 * frameP})` : 'rgba(255,255,255,0.62)', border: '1.5px solid rgba(255,255,255,0.9)', boxShadow: '0 4px 12px rgba(69,39,133,0.12)'}}>
            <div style={{width: 38, height: 38, borderRadius: 19, background: ink, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
              <svg width={24} height={24} viewBox="0 0 100 100">
                <path d="M42 58 L58 42 M36 46 L24 58 A16 16 0 0 0 46 80 L56 70 M64 54 L76 42 A16 16 0 0 0 54 20 L44 30" stroke={colors.lilacMist} strokeWidth={11} fill="none" strokeLinecap="round" />
              </svg>
            </div>
            <div style={ui(32, {fontWeight: 600, whiteSpace: 'nowrap', lineHeight: 1})}>{link}</div>
            {/* clean frame that hugs the link, drawn left to right, then stays */}
            <div style={{position: 'absolute', inset: -7, borderRadius: 999, border: `5px solid ${colors.orange}`, clipPath: `inset(-10px ${(1 - frameP) * 100}% -10px -10px)`, opacity: frameP > 0 ? 1 : 0}} />
            {/* loading line: the page opens */}
            <div style={{position: 'absolute', left: 24, bottom: -18, height: 5, borderRadius: 3, width: `${load * 88}%`, background: colors.orange, opacity: load > 0 ? 1 : 0}} />
          </div>
        </div>
        <Sheen p={E(t, 0.45, 1.2, (v) => v)} strength={0.5} />
      </div>
      <Sparks x={tipX} y={tipY} p={E(t, tapAt, tapAt + 0.45, (v) => v)} />
      {t >= tapAt - 0.6 ? <Cursor x={tipX + 300 * (1 - move)} y={tipY + 260 * (1 - move)} down={down} opacity={E(t, tapAt - 0.6, tapAt - 0.45)} /> : null}
    </AbsoluteFill>
  );
};

// ---------- Row 16b, part 1. Glass profile card with the link line, a hand-drawn circle and a cursor tap ----------
// images[0] = profile picture, text "name|link line", label "circle, tap".
// With 3 text parts or more it shows the full profile option (GlassBioProfile, above).
export const GlassBioCard: React.FC<EffectProps> = (props) => (lines(props.text, '').length >= 3 ? <GlassBioProfile {...props} /> : <GlassBioCardSmall {...props} />);
const GlassBioCardSmall: React.FC<EffectProps> = ({images, text, label}) => {
  const {t, d} = useT();
  const [circleAt, tapAt] = nums(label, [1.6, 1.85]);
  const [name, link] = lines(text, 'dudu.experiments|Free Reel Library');
  const inP = pop(t, 0, 0.4);
  const out = E(t, d - 0.3, d, easeIn);
  const move = E(t, tapAt - 0.4, tapAt - 0.04, Easing.out(Easing.cubic));
  const down = E(t, tapAt - 0.05, tapAt) * (1 - E(t, tapAt, tapAt + 0.14));
  const len = Math.PI * (350 + 96) * 0.6;
  return (
    <AbsoluteFill style={{translate: `${-out * 520}px 0`}}>
      <div style={{position: 'absolute', left: 70, top: 580, width: 380, height: 320, ...glassM(40, 0.7), scale: 0.5 + 0.5 * inP, opacity: Math.min(1, inP * 3), display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12}}>
        <div style={{width: 116, height: 116, borderRadius: 58, overflow: 'hidden', background: colors.lightLilacNew, border: '3px solid rgba(255,255,255,0.95)', boxShadow: '0 8px 18px rgba(69,39,133,0.25)', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
          {images[0] ? <Img src={staticFile(images[0])} style={{width: '86%', height: '86%', objectFit: 'contain'}} /> : null}
        </div>
        <div style={{...pirage(32)}}>{name}</div>
        <div style={{display: 'flex', alignItems: 'center', gap: 10, padding: '8px 18px', borderRadius: 24, background: 'rgba(255,255,255,0.62)', scale: 1 - down * 0.06}}>
          <svg width={30} height={30} viewBox="0 0 100 100">
            <path d="M42 58 L58 42 M36 46 L24 58 A16 16 0 0 0 46 80 L56 70 M64 54 L76 42 A16 16 0 0 0 54 20 L44 30" stroke={ink} strokeWidth={10} fill="none" strokeLinecap="round" />
          </svg>
          <div style={{...pirage(30), whiteSpace: 'nowrap'}}>{link}</div>
        </div>
        <Sheen p={E(t, 0.35, 1.0, (v) => v)} strength={0.5} />
      </div>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <path d={loopPath(260, 838, 350, 96)} stroke={colors.orange} strokeWidth={8} fill="none" strokeLinecap="round" pathLength={len} strokeDasharray={len} strokeDashoffset={len * (1 - E(t, circleAt, circleAt + 0.4))} />
      </svg>
      <Sparks x={300} y={838} p={E(t, tapAt, tapAt + 0.4, (v) => v)} />
      {t >= tapAt - 0.5 ? <Cursor x={520 + (300 - 520) * move} y={1080 + (840 - 1080) * move} down={down} opacity={E(t, tapAt - 0.5, tapAt - 0.38)} /> : null}
    </AbsoluteFill>
  );
};

// ---------- Row 16b, part 2. Instagram comment in glass: a viewer comments the word, it gets a heart, their answer ----------
// 2026-11-12 (Reel Library 2 feedback "does not look like a comment box on instagram"): laid out like the comments of
// an Instagram reel: round picture, user name and time, the comment, "Reply", the heart and its count on the right,
// lined up with the comment; their answer comes under it, indented, with their picture and a small link card.
// images[0] = small picture in the answer, images[1] = their profile picture,
// text "word|answer|viewer name|their name", label "typing starts, heart, answer".
const IgHeart: React.FC<{size: number; filled: number}> = ({size, filled}) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{overflow: 'visible'}}>
    <path d="M50 86 C14 60 8 38 20 24 C31 12 45 16 50 29 C55 16 69 12 80 24 C92 38 86 60 50 86Z" fill={colors.orange} fillOpacity={filled} stroke={filled > 0.5 ? colors.orange : ink} strokeWidth={7} strokeLinejoin="round" />
  </svg>
);
const igText = (size: number, weight = 400, op = 1): React.CSSProperties => ({fontFamily: fonts.ui, fontSize: size, fontWeight: weight, color: ink, opacity: op, lineHeight: 1.2, whiteSpace: 'nowrap'});
const IgAvatar: React.FC<{size: number; src?: string}> = ({size, src}) => (
  <div style={{width: size, height: size, borderRadius: size / 2, overflow: 'hidden', flexShrink: 0, background: `linear-gradient(135deg, ${colors.lilacNew}, ${colors.lightLilacNew})`, border: '2px solid rgba(255,255,255,0.95)', boxSizing: 'border-box', position: 'relative'}}>
    {src ? (
      <Img src={staticFile(src)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
    ) : (
      <>
        <div style={{position: 'absolute', left: '33%', top: '18%', width: '34%', height: '34%', borderRadius: '50%', background: 'rgba(69,39,133,0.5)'}} />
        <div style={{position: 'absolute', left: '14%', top: '58%', width: '72%', height: '60%', borderRadius: '50%', background: 'rgba(69,39,133,0.5)'}} />
      </>
    )}
  </div>
);
export const GlassCommentReply: React.FC<EffectProps> = ({images, text, label}) => {
  const {t, d} = useT();
  const [typeAt, heartAt, replyAt] = nums(label, [0.25, 1.1, 1.6]);
  const [word, answer, viewer, me] = lines(text, 'REEL|Here is your link|creative.viewer|dudu.experiments');
  const inP = pop(t, 0, 0.4);
  const out = E(t, d - 0.3, d);
  const typed = Math.min(word.length, Math.floor(Math.max(0, t - typeAt) / 0.12) + (t >= typeAt ? 1 : 0));
  const hp = E(t, heartAt, heartAt + 0.12);
  const hb = t >= heartAt ? 1 + Math.exp(-7 * (t - heartAt)) * Math.sin((t - heartAt) * 16) * 0.35 : 1;
  const rp = E(t, replyAt, replyAt + 0.45, Easing.out(Easing.cubic));
  // 2026-11-13 (feedback "the heart is not aligned with the comment, a bit too wide versus its length"): the card
  // is as wide as its content (it was a fixed 640 px, which left a big gap before the heart), and the heart sits on
  // the comment's own line, centred on it, with its count just under it.
  // 2026-11-13 (feedback "do not add the part with the message reply"): an empty answer ("REEL||viewer|me")
  // leaves their answer out, so the card shows only the viewer's comment and its heart.
  const hasAnswer = answer !== undefined && answer !== '';
  const answerW = hasAnswer ? 94 + 58 + 16 + Math.max(answer.length * 17.5, 250) + 52 : 0;
  const commentW = 94 + Math.max(word.length * 26, (viewer || 'creative.viewer').length * 15 + 40) + 24 + 48 + 52;
  const W = Math.round(Math.min(660, Math.max(480, answerW, commentW)));
  const pad = 26;
  const heartX = 70 + W - pad - 24;
  const heartY = 580 + pad + 32 + 4 + 24;
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      <div style={{position: 'absolute', left: 70, top: 580, width: W, ...glassM(34, 0.8), scale: 0.6 + 0.4 * inP, opacity: Math.min(1, inP * 3), transformOrigin: '15% 0%', padding: `${pad}px ${pad}px 22px ${pad}px`, boxSizing: 'border-box'}}>
        {/* the viewer's comment */}
        <div style={{display: 'flex', gap: 18, alignItems: 'flex-start'}}>
          <IgAvatar size={76} />
          <div style={{flex: 1, minWidth: 0}}>
            <div style={{display: 'flex', alignItems: 'baseline', gap: 10, height: 32}}>
              <div style={igText(27, 600)}>{viewer || 'creative.viewer'}</div>
              <div style={igText(25, 400, 0.55)}>1m</div>
            </div>
            {/* the comment and its heart on the same line */}
            <div style={{display: 'flex', alignItems: 'center', gap: 24, marginTop: 4, height: 48}}>
              <div style={{...igText(40, 500), flex: 1}}>
                {word.slice(0, typed)}
                <span style={{opacity: typed < word.length && Math.floor(t * 4) % 2 ? 1 : 0}}>|</span>
              </div>
              <div style={{width: 48, height: 48, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0}}>
                <div style={{scale: hb, display: 'flex'}}>
                  <IgHeart size={40} filled={hp} />
                </div>
                <div style={{...igText(22, 500, 0.7), position: 'absolute', left: 0, right: 0, top: 46, textAlign: 'center'}}>{t >= heartAt ? '1' : ''}</div>
              </div>
            </div>
            <div style={{...igText(24, 600, 0.55), marginTop: 6}}>Reply</div>
          </div>
        </div>
        {/* their answer, indented under the comment */}
        {hasAnswer ? <div style={{height: 196 * rp, overflow: 'hidden'}}>
          <div style={{display: 'flex', gap: 16, alignItems: 'flex-start', marginLeft: 94, marginTop: 22, opacity: rp, translate: `0 ${(1 - rp) * 30}px`}}>
            <IgAvatar size={58} src={images[1]} />
            <div style={{flex: 1}}>
              <div style={{display: 'flex', alignItems: 'baseline', gap: 10}}>
                <div style={igText(25, 600)}>{me || 'dudu.experiments'}</div>
                <div style={igText(23, 400, 0.55)}>now</div>
              </div>
              <div style={{...igText(32, 500), marginTop: 4}}>{answer}</div>
              <div style={{display: 'flex', alignItems: 'center', gap: 12, marginTop: 10, padding: 8, paddingRight: 18, borderRadius: 16, background: 'rgba(255,255,255,0.7)', width: 'fit-content'}}>
                <div style={{width: 44, height: 58, borderRadius: 8, overflow: 'hidden', background: ink}}>{images[0] ? <Img src={staticFile(images[0])} style={{width: '100%', height: '100%', objectFit: 'cover'}} /> : null}</div>
                <div style={igText(24, 600)}>Free Reel Library</div>
              </div>
            </div>
          </div>
        </div> : null}
        <Sheen p={E(t, 0.35, 1.0, (v) => v)} strength={0.45} />
      </div>
      <Sparks x={heartX} y={heartY} p={E(t, heartAt, heartAt + 0.4, (v) => v)} size={0.6} />
    </AbsoluteFill>
  );
};

// ---------- Row 18. Coming Soon Sign in frosted glass on its strings ----------
// text = the sign. 2026-11-12 (Reel Library 2 feedback "I don't understand what the + are"): the small gift boxes
// are gone and the text is bigger (Silkscreen 64, on two lines when it is long).
export const GlassSign: React.FC<EffectProps> = ({text}) => {
  const {t, d} = useT();
  const out = E(t, d - 0.3, d);
  const drop = E(t, 0, 0.5, Easing.out(Easing.cubic));
  const swing = Math.exp(-2.6 * t) * Math.sin(t * 7.5) * 13;
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      <div style={{position: 'absolute', left: 70, top: -40, width: 470, height: 560, transformOrigin: '50% 0%', rotate: `${swing}deg`, translate: `0 ${-(1 - drop) * 560}px`}}>
        <svg width={470} height={560} style={{position: 'absolute', left: 0, top: 0}}>
          <line x1={235} y1={0} x2={72} y2={300} stroke="rgba(255,255,255,0.9)" strokeWidth={4} />
          <line x1={235} y1={0} x2={398} y2={300} stroke="rgba(255,255,255,0.9)" strokeWidth={4} />
        </svg>
        <div style={{position: 'absolute', left: 0, top: 290, width: 470, height: 230, ...glassM(38, 0.76), display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '0 28px'}}>
          <div style={{...roxbyte(64), lineHeight: 1.12}}>{text || 'MORE FREE TOOLS'}</div>
          <Sheen p={((t + 0.2) % 1.8) / 0.7} strength={0.55} />
        </div>
        {[72, 398].map((x) => (
          <div key={x} style={{position: 'absolute', left: x - 9, top: 298, width: 18, height: 18, borderRadius: 9, background: colors.orange}} />
        ))}
      </div>
    </AbsoluteFill>
  );
};

// ---------- Row 19. Followers Card Behind You with its Follow button, glass look and brand fonts ----------
// images[0] = profile picture, text = name, label "posts|followers|following|click time", cutout = their head in front.
export const GlassFollowCard: React.FC<EffectProps> = ({images, text, label, cutout, trimStart}) => {
  const {t, d} = useT();
  const parts = (label || '12|480|96|0.75').split('|').map(Number);
  const [posts, followers, following, clickAt] = parts;
  const inP = pop(t, 0, 0.45);
  const out = E(t, d - 0.3, d, easeIn);
  const move = E(t, clickAt - 0.42, clickAt - 0.04, Easing.out(Easing.cubic));
  const down = E(t, clickAt - 0.05, clickAt) * (1 - E(t, clickAt, clickAt + 0.14));
  const done = E(t, clickAt, clickAt + 0.2);
  const roll = E(t, clickAt + 0.05, clickAt + 0.35, inOut);
  const note = pop(t, clickAt + 0.28, 0.4);
  const stat = (n: React.ReactNode, word: string) => (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
      <div style={{fontFamily: fonts.title, fontSize: 54, color: ink, lineHeight: '60px', height: 60, overflow: 'hidden'}}>{n}</div>
      <div style={{...pirage(26), opacity: 0.85, lineHeight: 1, marginTop: -4}}>{word}</div>
    </div>
  );
  const m = 'linear-gradient(to bottom, black 630px, transparent 690px)';
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: 70, top: 250, width: 940, height: 370, ...glassM(50, 0.62), scale: (0.6 + 0.4 * inP) * (1 - out * 0.7), opacity: Math.min(1, inP * 3) * (1 - out)}}>
        <div style={{position: 'absolute', left: 30, top: 34, width: 150, height: 150, borderRadius: 75, overflow: 'hidden', background: colors.lightLilacNew, border: '3px solid rgba(255,255,255,0.95)', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
          {images[0] ? <Img src={staticFile(images[0])} style={{width: '86%', height: '86%', objectFit: 'contain'}} /> : null}
        </div>
        <div style={{position: 'absolute', left: 30, top: 196, ...pirage(30)}}>{text || 'dudu.experiments'}</div>
        <div style={{position: 'absolute', left: 30, top: 262, width: 250, height: 76, borderRadius: 24, scale: 1 - down * 0.08 + Math.sin(done * Math.PI) * 0.08}}>
          <div style={{position: 'absolute', inset: 0, borderRadius: 24, background: colors.orange, opacity: 1 - done, display: 'flex', alignItems: 'center', justifyContent: 'center', ...roxbyte(36)}}>FOLLOW</div>
          <div style={{position: 'absolute', inset: 0, borderRadius: 24, background: 'rgba(255,255,255,0.7)', border: '1.5px solid rgba(255,255,255,0.95)', boxSizing: 'border-box', opacity: done, display: 'flex', alignItems: 'center', justifyContent: 'center', ...roxbyte(30)}}>FOLLOWING</div>
        </div>
        {/* the numbers sit on the right, beside their head */}
        <div style={{position: 'absolute', right: 26, top: 22, display: 'flex', flexDirection: 'column', gap: 22, alignItems: 'center'}}>
          {stat(posts, 'posts')}
          {stat(
            <div style={{translate: `0 ${-roll * 60}px`}}>
              <div style={{height: 60}}>{followers}</div>
              <div style={{height: 60}}>{followers + 1}</div>
            </div>,
            'followers',
          )}
          {stat(following, 'following')}
        </div>
        <Sheen p={E(t, 0.3, 1.0, (v) => v)} strength={0.4} />
      </div>
      {cutout ? (
        <AbsoluteFill style={{maskImage: m, WebkitMaskImage: m, opacity: 1 - out}}>
          <Cut src={cutout} trimStart={trimStart} />
        </AbsoluteFill>
      ) : null}
      {t >= clickAt + 0.28 ? (
        <div style={{position: 'absolute', left: 70, top: 262 - 96 * 0 + (1 - note) * -120, translate: '0 -8px', height: 76, padding: '0 26px 0 20px', ...glassM(38, 0.82), opacity: Math.min(1, note * 3) * (1 - out), display: 'flex', alignItems: 'center', gap: 12, marginTop: -92}}>
          <Heart size={40} />
          <div style={{...pirage(28), whiteSpace: 'nowrap'}}>New follower</div>
        </div>
      ) : null}
      <Sparks x={225} y={550} p={E(t, clickAt, clickAt + 0.4, (v) => v)} />
      <Cursor x={560 + (235 - 560) * move} y={780 + (556 - 780) * move} down={down} opacity={E(t, clickAt - 0.5, clickAt - 0.38) * (1 - E(t, clickAt + 0.5, clickAt + 0.7))} />
    </AbsoluteFill>
  );
};

// ---------- Row 21. Fade to a colour (the "Fade to black" ending in dark purple). label = the colour.
export const ColorFade: React.FC<EffectProps> = ({label}) => {
  const {t, d} = useT();
  return <AbsoluteFill style={{background: /^#[0-9a-f]{3,8}$/i.test(label) ? label : ink, opacity: E(t, 0, d - 0.05, (v) => v)}} />;
};

// ---------- Row 7 (2026-11-13). Chart Grow, glass option: a frosted glass panel above the head ----------
// the user asked for "another AI graphic that is not cards" in place of Dealer Cards. A wide frosted glass panel
// pops in at the top: a small title with an orange dot, a big orange "+N%" that counts up, and glass bars that grow
// one after the other (the last one orange); then an orange line draws over the tops, ends in an arrow and a few
// sparks, and a sheen slides over the glass. text "title|bar values|small line under the number"
// (default "VIEWS|12,19,16,27,35,43|THIS WEEK"), label "bars start, line start, top y" (default 0.12,0.7,255); the panel pops in 0.12 s before the bars.
export const GlassChartGrow: React.FC<EffectProps> = ({text, label}) => {
  const {t} = useT();
  const [growAt, lineAt, top] = nums(label, [0.12, 0.7, 255]);
  const [title, valText, sub] = lines(text, 'VIEWS|12,19,16,27,35,43|THIS WEEK');
  const vals0 = (valText || '').split(',').map(Number).filter((v) => Number.isFinite(v) && v > 0);
  const vals = vals0.length > 1 ? vals0 : [12, 19, 16, 27, 35, 43];
  const max = Math.max(...vals, 1);
  const growth = Math.round(((vals[vals.length - 1] - vals[0]) / Math.max(1, vals[0])) * 100);
  const W = 880;
  const H = 265;
  const popAt = Math.max(0, growAt - 0.12);
  const inP = pop(t, popAt, 0.36);
  // bars area inside the panel
  const bx0 = 390;
  const bx1 = 845;
  const base = 232;
  const maxH = 160;
  const n = vals.length;
  const bw = 50;
  const gap = (bx1 - bx0 - n * bw) / (n - 1);
  const bars = vals.map((v, i) => {
    const g = E(t, growAt + i * 0.05, growAt + i * 0.05 + 0.3, bounceSettle);
    return {x: bx0 + i * (bw + gap), h: (v / max) * maxH * g, full: (v / max) * maxH, g};
  });
  const pts = bars.map((b) => [b.x + bw / 2, base - b.full - 24]);
  const len = pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
  const draw = E(t, lineAt, lineAt + 0.3, inOut);
  const last = pts[n - 1];
  const prev = pts[n - 2];
  const ang = Math.atan2(last[1] - prev[1], last[0] - prev[0]);
  const head = E(t, lineAt + 0.27, lineAt + 0.38, bounceSettle);
  const count = Math.round(growth * E(t, growAt, lineAt + 0.3, Easing.out(Easing.quad)));
  const arrowPt = (da: number, r: number) => `${last[0] + Math.cos(ang + da) * r},${last[1] + Math.sin(ang + da) * r}`;
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: 100, top: top + Math.sin(t * 1.6) * 3, width: W, height: H, ...glassM(40, 0.62), scale: 0.6 + 0.4 * inP, opacity: Math.min(1, inP * 3), transformOrigin: '20% 60%'}}>
        <div style={{position: 'absolute', left: 34, top: 34, width: 16, height: 16, borderRadius: 8, background: colors.orange}} />
        <div style={{position: 'absolute', left: 62, top: 27, ...roxbyte(28)}}>{title}</div>
        <div style={{position: 'absolute', left: 30, top: 76, ...edged(fonts.title, 104, colors.orange, 6), filter: 'drop-shadow(0 5px 14px rgba(69,39,133,0.35))'}}>+{count}%</div>
        {sub ? <div style={{position: 'absolute', left: 36, top: 200, ...roxbyte(22, `${ink}BB`), opacity: E(t, lineAt, lineAt + 0.3)}}>{sub}</div> : null}
        <div style={{position: 'absolute', left: bx0 - 14, top: base, width: (bx1 - bx0) * E(t, popAt + 0.05, popAt + 0.35) + 28, height: 3, borderRadius: 2, background: 'rgba(69,39,133,0.22)'}} />
        {bars.map((b, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: b.x,
              top: base - b.h,
              width: bw,
              height: b.h,
              borderRadius: '16px 16px 4px 4px',
              background: i === n - 1 ? `linear-gradient(180deg, rgba(255,255,255,0.45), ${colors.orange} 38%)` : 'linear-gradient(180deg, rgba(255,255,255,0.9), rgba(197,161,244,0.7))',
              border: '1.5px solid rgba(255,255,255,0.9)',
              borderBottom: 'none',
              boxShadow: '0 10px 22px rgba(69,39,133,0.22), inset 0 1.5px 0 rgba(255,255,255,0.9)',
              boxSizing: 'border-box',
              opacity: b.g > 0.02 ? 1 : 0,
            }}
          />
        ))}
        <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
          <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={colors.orange} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={len} strokeDashoffset={len * (1 - draw)} style={{filter: 'drop-shadow(0 3px 5px rgba(69,39,133,0.4))'}} />
          {pts.map((p, i) => (draw * (n - 1) >= i - 0.02 ? <circle key={i} cx={p[0]} cy={p[1]} r={7} fill="#FFFFFF" stroke={colors.orange} strokeWidth={4} /> : null))}
          {head > 0 ? <polyline points={`${arrowPt(Math.PI - 0.55, 30 * head)} ${last[0]},${last[1]} ${arrowPt(Math.PI + 0.55, 30 * head)}`} fill="none" stroke={colors.orange} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" /> : null}
        </svg>
        <Sparks x={last[0]} y={last[1]} p={E(t, lineAt + 0.3, lineAt + 0.6, (v) => v)} size={0.8} />
        <Sheen p={E(t, lineAt + 0.2, lineAt + 0.6, (v) => v)} strength={0.6} />
      </div>
    </AbsoluteFill>
  );
};
