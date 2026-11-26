import React from 'react';
import {AbsoluteFill, Easing, Img, interpolate, random, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Video} from '@remotion/media';
import {bounceSettle, colors, easeIn, easeOut, fonts} from '../brand';
import {clamp} from '../anim';
import {EffectProps, SpeedContext} from './common';
import {glassM, Sheen, Sparks} from './EffectsM';

// Screen recording panel (2026-11-17, made for the video "Sort my Media"). For the TOP half of a split screen (the
// video clip under it has split {side: "top", top: 960}): a dotted dark purple panel and one big glass window that
// plays a screen recording, with a camera that glides and zooms inside the recording (so the viewer sees the part
// they talks about), clean orange frames that hug a button or a card (they draw themselves, stay fully drawn, then
// fade, and can slide from one place to the next), and a step pill on the window's top left corner that flips to
// the next step. src = the recording, already cut and timed to their words (it plays at speed 1 from the item's
// start). text = settings as JSON, times in seconds after the item starts, places in px of the recording:
//   rec   [width, height] of the recording file (default 1880 x 1004)
//   win   [x, y, width, height] of the window on the 1080 x 1920 page (default 70, 300, 940, 502)
//   cam   [[t, cx, cy, zoom], ...] camera keys: the point of the recording at the window centre and the zoom
//         (1 = the whole recording); it eases from key to key and never shows past the recording's edges
//   marks [{k: [[t, x, y, w, h], ...], end: t}, ...] orange frames: drawn at the first key, they slide to each
//         next key and fade at "end"
//   pills [[t0, t1, "TEXT"], ...] step pill (Silkscreen 38 on lilac mist, tilted 3 degrees); back to back pills flip
//   intro "pop" (default: the panel slides down and the window pops in) or "none" (already there, for a scene
//         that opens with a transition); outro = the time the window pops out (default: 0.25 s before the end,
//         -1 = stays to the end)
//   radius corner radius of the window (default 26; 0 for a window that fills the panel edge to edge)
//   rim   false = no white edge and no lilac ring (for a window that fills the panel), default true
//   pillAt [x, y] top left of the step pill on the page (default: on the window's top left corner);
//         [x, y, "right"] = x is the pill's right edge (the pill grows to the left)
// The item's "speed" plays the recording faster (it has no sound), so it stays in time when the talking clips
// under it are a faster copy. The camera zoom never goes below the zoom that fills the window, so the window
// never shows past the recording's edges, whatever its shape (2026-11-17: windows filling the top half).
// Every piece is our own code; the recording itself is the person's own screen recording.

const ink = colors.darkPurple;
const inOut = Easing.inOut(Easing.cubic);
const E = (t: number, a: number, b: number, easing: (x: number) => number = easeOut) => interpolate(t, [a, Math.max(a + 0.001, b)], [0, 1], {...clamp, easing});

type Cfg = {
  rec: [number, number];
  win: [number, number, number, number];
  cam: [number, number, number, number][];
  marks: {k: [number, number, number, number, number][]; end: number}[];
  pills: [number, number, string][];
  intro: string;
  outro: number;
  radius: number;
  rim: boolean;
  pillAt: [number, number, string?] | null;
};
const defaults: Cfg = {rec: [1880, 1004], win: [70, 300, 940, 502], cam: [], marks: [], pills: [], intro: 'pop', outro: -2, radius: 26, rim: true, pillAt: null};

// The camera at time t: eased between keys, zoom eased in log space so it feels even.
const camAt = (keys: Cfg['cam'], t: number, rec: [number, number]) => {
  if (!keys.length) return {cx: rec[0] / 2, cy: rec[1] / 2, z: 1};
  if (t <= keys[0][0]) return {cx: keys[0][1], cy: keys[0][2], z: keys[0][3]};
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (t < b[0]) {
      const p = inOut(Math.min(1, Math.max(0, (t - a[0]) / Math.max(0.001, b[0] - a[0]))));
      return {cx: a[1] + (b[1] - a[1]) * p, cy: a[2] + (b[2] - a[2]) * p, z: Math.exp(Math.log(a[3]) + (Math.log(b[3]) - Math.log(a[3])) * p)};
    }
  }
  const l = keys[keys.length - 1];
  return {cx: l[1], cy: l[2], z: l[3]};
};

// A frame between keys: holds at each key, slides 0.3 s into the next one.
const rectAt = (k: Cfg['marks'][number]['k'], t: number) => {
  let r = k[0];
  for (let i = 1; i < k.length; i++) {
    const p = inOut(E(t, k[i][0], k[i][0] + 0.3, (x) => x));
    if (p <= 0) break;
    r = [k[i][0], r[1] + (k[i][1] - r[1]) * p, r[2] + (k[i][2] - r[2]) * p, r[3] + (k[i][3] - r[3]) * p, r[4] + (k[i][4] - r[4]) * p];
  }
  return r;
};

const PanelDots: React.FC<{slide: number}> = ({slide}) => (
  <AbsoluteFill style={{height: 960, overflow: 'hidden', translate: `0px ${(slide - 1) * 960}px`}}>
    <div style={{position: 'absolute', inset: 0, background: ink}} />
    <div
      style={{
        position: 'absolute',
        inset: 0,
        backgroundImage: 'radial-gradient(rgba(197,161,244,0.26) 2.4px, transparent 2.9px)',
        backgroundSize: '36px 36px',
        backgroundPosition: '18px 18px',
        WebkitMaskImage: 'linear-gradient(180deg, #000 0%, #000 74%, transparent 94%)',
        maskImage: 'linear-gradient(180deg, #000 0%, #000 74%, transparent 94%)',
      }}
    />
    <div style={{position: 'absolute', left: -260, top: 150, width: 980, height: 760, background: 'radial-gradient(ellipse at 50% 50%, rgba(197,161,244,0.4), rgba(197,161,244,0) 64%)'}} />
    <div style={{position: 'absolute', right: -300, top: 360, width: 860, height: 700, background: 'radial-gradient(ellipse at 50% 50%, rgba(155,48,255,0.3), rgba(155,48,255,0) 64%)'}} />
  </AbsoluteFill>
);

export const RecordingPanel: React.FC<EffectProps> = ({src, text}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const t = frame / fps;
  const d = durationInFrames / fps;
  let cfg = defaults;
  try {
    if (text.trim()) cfg = {...defaults, ...JSON.parse(text)};
  } catch {
    cfg = defaults;
  }
  const [RW, RH] = cfg.rec;
  const [wx, wy, ww, wh] = cfg.win;
  const intro = cfg.intro !== 'none';
  const outAt = cfg.outro === -2 ? d - 0.25 : cfg.outro;
  const slide = intro ? E(t, 0, 0.35) : 1;
  const inP = intro ? E(t, 0.12, 0.55, bounceSettle) : 1;
  const out = outAt >= 0 ? E(t, outAt, outAt + 0.25, easeIn) : 0;

  const speed = React.useContext(SpeedContext) || 1;
  const c = camAt(cfg.cam, t, cfg.rec);
  const z = Math.max(1, (RW * wh) / (ww * RH), c.z);
  const vw = RW / z;
  const vh = (vw * wh) / ww;
  const cx = Math.min(Math.max(c.cx, vw / 2), RW - vw / 2);
  const cy = Math.min(Math.max(c.cy, vh / 2), RH - vh / 2);
  const s = (ww / RW) * z;

  // The step pill: pops in, flips (turns over) when the next pill follows straight after, pops out at its end.
  const pillRight = !!cfg.pillAt && cfg.pillAt[2] === 'right';
  const pill = cfg.pills.find((p) => t >= p[0] && t < p[1]);
  const pillIdx = pill ? cfg.pills.indexOf(pill) : -1;
  const prev = pillIdx > 0 && Math.abs(cfg.pills[pillIdx - 1][1] - pill![0]) < 0.05;
  const next = pill && pillIdx < cfg.pills.length - 1 && Math.abs(cfg.pills[pillIdx + 1][0] - pill[1]) < 0.05;
  const pIn = pill ? (prev ? E(t, pill[0], pill[0] + 0.22) : E(t, pill[0], pill[0] + 0.4, bounceSettle)) : 0;
  const pOut = pill && !next ? E(t, pill[1] - 0.22, pill[1], easeIn) : 0;
  const flipIn = prev && pill ? 90 * (1 - E(t, pill[0], pill[0] + 0.22)) : 0;
  const flipOut = next && pill ? 90 * E(t, pill[1] - 0.18, pill[1], easeIn) : 0;

  return (
    <AbsoluteFill>
      <PanelDots slide={slide} />
      <div
        style={{
          position: 'absolute',
          left: wx,
          top: wy,
          width: ww,
          height: wh,
          borderRadius: cfg.radius,
          overflow: 'hidden',
          background: '#0B0716',
          border: cfg.rim ? '2px solid rgba(255,255,255,0.92)' : 'none',
          boxSizing: 'border-box',
          boxShadow: cfg.rim ? '0 34px 80px rgba(0,0,0,0.42), 0 0 0 9px rgba(197,161,244,0.2)' : '0 18px 44px rgba(0,0,0,0.38)',
          scale: String((0.9 + 0.1 * inP) * (1 - out * 0.08)),
          opacity: Math.min(1, inP * 1.6) * (1 - out),
          transformOrigin: '50% 50%',
        }}
      >
        <div style={{position: 'absolute', left: 0, top: 0, width: RW, height: RH, transformOrigin: '0 0', transform: `translate(${ww / 2 - cx * s}px, ${wh / 2 - cy * s}px) scale(${s})`}}>
          {src ? <Video src={staticFile(src)} muted playbackRate={speed} objectFit="fill" style={{position: 'absolute', left: 0, top: 0, width: RW, height: RH}} /> : null}
          <svg width={RW} height={RH} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
            {cfg.marks.map((m, i) => {
              if (!m.k.length || t < m.k[0][0] || t > m.end + 0.25) return null;
              const [, x, y, w, h] = rectAt(m.k, t);
              const draw = E(t, m.k[0][0], m.k[0][0] + 0.3, (v) => v);
              const fade = 1 - E(t, m.end, m.end + 0.25);
              const sw = 5.5 / s;
              const r = Math.min(18, h / 3);
              return (
                <g key={i} opacity={fade}>
                  <rect x={x} y={y} width={w} height={h} rx={r} fill="none" stroke="rgba(0,0,0,0.35)" strokeWidth={sw * 2.2} pathLength={100} strokeDasharray={100} strokeDashoffset={100 * (1 - draw)} />
                  <rect x={x} y={y} width={w} height={h} rx={r} fill="none" stroke={colors.orange} strokeWidth={sw} strokeLinecap="round" pathLength={100} strokeDasharray={100} strokeDashoffset={100 * (1 - draw)} />
                </g>
              );
            })}
          </svg>
        </div>
        {/* a thin light line along the top edge: the glass rim catching the light */}
        <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 60, background: 'linear-gradient(180deg, rgba(255,255,255,0.16), rgba(255,255,255,0))', pointerEvents: 'none'}} />
      </div>
      {pill ? (
        <div
          style={{
            position: 'absolute',
            ...(pillRight ? {right: 1080 - cfg.pillAt![0]} : {left: cfg.pillAt ? cfg.pillAt[0] : wx - 14}),
            top: cfg.pillAt ? cfg.pillAt[1] : wy - 40,
            height: 70,
            padding: '0 26px',
            display: 'flex',
            alignItems: 'center',
            ...glassM(35, 0.86),
            rotate: '-3deg',
            transform: `perspective(600px) rotateX(${flipIn + flipOut}deg)`,
            scale: String(Math.max(0, pIn) * (1 - pOut)),
            opacity: Math.min(1, pIn * 2) * (1 - pOut) * (1 - out),
            transformOrigin: pillRight ? '70% 50%' : '30% 50%',
          }}
        >
          <div style={{fontFamily: fonts.label, fontSize: 38, color: ink, letterSpacing: 1, textTransform: 'uppercase', lineHeight: 1, whiteSpace: 'nowrap'}}>{pill[2]}</div>
          <Sheen p={E(t, pill[0] + 0.2, pill[0] + 0.8, (x) => x)} strength={0.55} />
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

// ---------- Small glass pieces for the low left strip under the captions (Sort my Media, 2026-11-17) ----------
// All three are drawn for x 70 to 760, y 1250 to 1530 of the 1080 x 1920 page (under the captions, away from the
// app buttons on the right). Move or resize them with the item's layout. Times in "label" are seconds after the
// item starts.
const useTd = () => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  return {t: frame / fps, d: durationInFrames / fps};
};
const nums = (label: string, dv: number[]) => {
  const p = (label || '').split(',').map((s) => s.trim());
  return dv.map((v, i) => (p[i] !== undefined && p[i] !== '' && Number.isFinite(Number(p[i])) ? Number(p[i]) : v));
};
const popK = (t: number, at: number, dur = 0.4) => E(t, at, at + dur, bounceSettle);
const roxP = (size: number, color: string = ink): React.CSSProperties => ({fontFamily: fonts.label, fontSize: size, color, letterSpacing: 1, textTransform: 'uppercase', lineHeight: 1, whiteSpace: 'nowrap'});

// Glass shredder: file cards marked COPY slide one by one into a frosted glass shredder and come out at the bottom
// as curling lilac strips. text = the file names ("a|b|c"), label = "first card time, gap between cards".
export const GlassShredder: React.FC<EffectProps> = ({text, label}) => {
  const {t, d} = useTd();
  const [first, gap] = nums(label, [0.35, 0.5]);
  const names = (text || 'video_copy.mov|photo_copy.jpg|sound_copy.wav').split('|').map((s) => s.trim());
  const show = popK(t, 0, 0.45);
  const out = E(t, d - 0.3, d, easeIn);
  const BX = 130;
  const BY = 1395;
  const BW = 420;
  const BH = 92;
  const slot = BY + 8;
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      {names.map((n, i) => {
        const at = first + i * gap;
        const p = E(t, at, at + 0.55, Easing.inOut(Easing.quad));
        if (t < at - 0.25) return null;
        const appear = popK(t, at - 0.25, 0.3);
        const y = 1262 + p * 190; // the card's top: from above the shredder down through the slot
        const cardH = 118;
        const x = BX + 70 + i * 22;
        // strips that come out under the shredder once this card has gone in
        const shredT = t - (at + 0.25);
        return (
          <React.Fragment key={i}>
            <div style={{position: 'absolute', left: x, top: 0, width: 280, height: slot, overflow: 'hidden'}}>
              <div style={{position: 'absolute', left: 0, top: y, width: 280, height: cardH, rotate: `${(1 - p) * (i % 2 ? 6 : -6)}deg`, scale: String(appear), ...glassM(18, 0.9), background: 'rgba(255,255,255,0.95)', display: 'flex', alignItems: 'center', gap: 14, padding: '0 18px'}}>
                <div style={{width: 62, height: 78, borderRadius: 10, background: i % 3 === 2 ? colors.darkPurple : colors.lightLilacNew, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
                  <div style={{width: 26, height: 26, borderRadius: 13, background: colors.orange}} />
                </div>
                <div style={{display: 'flex', flexDirection: 'column', gap: 8}}>
                  <div style={{...roxP(22, colors.darkPurple), padding: '5px 10px', borderRadius: 999, background: colors.orange, alignSelf: 'flex-start'}}>COPY</div>
                  <div style={{fontFamily: fonts.ui, fontSize: 22, fontWeight: 600, color: ink, whiteSpace: 'nowrap'}}>{n}</div>
                </div>
              </div>
            </div>
            {shredT > 0
              ? Array.from({length: 7}).map((_, k) => {
                  const st = shredT - k * 0.03;
                  if (st < 0) return null;
                  const len = Math.min(70, st * 260);
                  const fall = Math.max(0, st - 0.35);
                  const op = 1 - E(fall, 0.2, 0.55);
                  return (
                    <div
                      key={k}
                      style={{
                        position: 'absolute',
                        left: x + 16 + k * 36,
                        top: BY + BH - 4 + fall * fall * 900,
                        width: 22,
                        height: len,
                        borderRadius: 6,
                        background: k % 2 ? colors.lilacNew : colors.lightLilacNew,
                        border: `2px solid ${ink}`,
                        boxSizing: 'border-box',
                        rotate: `${(random(`s${i}${k}`) - 0.5) * 30 * Math.min(1, fall * 4)}deg`,
                        transformOrigin: '50% 0%',
                        opacity: op,
                      }}
                    />
                  );
                })
              : null}
          </React.Fragment>
        );
      })}
      {/* the shredder: a frosted glass box with a dark slot and an orange light */}
      <div style={{position: 'absolute', left: BX, top: BY, width: BW, height: BH, ...glassM(26, 0.82), scale: String(show), transformOrigin: '50% 100%'}}>
        <div style={{position: 'absolute', left: 60, right: 60, top: 6, height: 8, borderRadius: 4, background: ink}} />
        <div style={{position: 'absolute', right: 28, bottom: 22, width: 18, height: 18, borderRadius: 9, background: colors.orange, boxShadow: `0 0 ${10 + 6 * Math.sin(t * 9)}px ${colors.orange}`}} />
        <div style={{position: 'absolute', left: 28, bottom: 18, ...roxP(26)}}>SHREDDER</div>
        <Sheen p={E(t, 0.2, 0.9, (x) => x)} strength={0.5} />
      </div>
    </AbsoluteFill>
  );
};

// Space gauge: a frosted glass storage bar whose lilac liquid drops from `from` to `to` (in %) and wobbles as it
// settles, the % counting down at its end, then the pill (text, default SPACE SAVED) pops in above it.
// label = "drop time, from, to, pill time".
export const SpaceGauge: React.FC<EffectProps> = ({text, label}) => {
  const {t, d} = useTd();
  const [dropAt, from, to, pillAt] = nums(label, [0.45, 92, 58, 1.3]);
  const show = popK(t, 0, 0.45);
  const out = E(t, d - 0.3, d, easeIn);
  const k = E(t, dropAt, dropAt + 0.8, Easing.out(Easing.cubic));
  const wob = t > dropAt ? Math.exp(-4 * (t - dropAt)) * Math.sin((t - dropAt) * 16) * 3.5 : 0;
  const level = from + (to - from) * k + wob * k;
  const X = 90;
  const Y = 1360;
  const W = 560;
  const H = 96;
  const inner = W - 16;
  const fillW = (inner * Math.max(0, Math.min(100, level))) / 100;
  const pp = popK(t, pillAt, 0.4);
  const wavePath = (() => {
    const pts: string[] = [];
    for (let i = 0; i <= 12; i++) {
      const y = (i / 12) * (H - 16);
      const x = fillW + Math.sin(i * 0.9 + t * 7) * (4 + Math.abs(wob) * 2);
      pts.push(`${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return `M 0 0 L ${pts.join(' L ')} L 0 ${H - 16} Z`;
  })();
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      <div style={{position: 'absolute', left: X, top: Y - 62, ...roxP(30, colors.lightLilacNew), textShadow: '0 3px 12px rgba(69,39,133,0.85)', opacity: show}}>MAC STORAGE</div>
      <div style={{position: 'absolute', left: X, top: Y, width: W, height: H, ...glassM(H / 2, 0.55), scale: String(show), transformOrigin: '0% 50%'}}>
        <svg width={inner} height={H - 16} style={{position: 'absolute', left: 8, top: 8, borderRadius: (H - 16) / 2, overflow: 'hidden'}}>
          <defs>
            <linearGradient id="spaceLiquid" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={colors.lilacNew} />
              <stop offset="1" stopColor={colors.neonPurple} />
            </linearGradient>
            <clipPath id="spaceClip">
              <rect x={0} y={0} width={inner} height={H - 16} rx={(H - 16) / 2} />
            </clipPath>
          </defs>
          <g clipPath="url(#spaceClip)">
            <path d={wavePath} fill="url(#spaceLiquid)" />
            <rect x={0} y={4} width={inner} height={10} rx={5} fill="rgba(255,255,255,0.35)" />
          </g>
        </svg>
        <div style={{position: 'absolute', right: 26, top: 0, bottom: 0, display: 'flex', alignItems: 'center', ...roxP(40)}}>{`${Math.round(level)}%`}</div>
      </div>
      <div style={{position: 'absolute', left: X + 10, top: Y + H + 22, height: 64, padding: '0 24px', display: 'flex', alignItems: 'center', ...glassM(32, 0.88), rotate: '-3deg', scale: String(pp), opacity: Math.min(1, pp * 2), transformOrigin: '20% 50%'}}>
        <div style={roxP(38)}>{text || 'SPACE SAVED'}</div>
        <Sheen p={E(t, pillAt + 0.2, pillAt + 0.8, (x) => x)} strength={0.55} />
      </div>
    </AbsoluteFill>
  );
};

// Mac dock: a frosted glass dock rises from below with a few app tiles; the app (images[0], its own icon) bounces
// in it like an app that opens, a dot lights up under it and its name shows above it. images = [the app icon,
// other icons...], text = the name, label = "bounce start, number of bounces".
export const MacDock: React.FC<EffectProps> = ({images, text, label}) => {
  const {t, d} = useTd();
  const [bAt, nB] = nums(label, [0.45, 3]);
  const rise = E(t, 0, 0.45, bounceSettle);
  const out = E(t, d - 0.3, d, easeIn);
  const X = 80;
  const Y = 1392;
  const S = 92;
  const GAP = 18;
  const app = images[0] || '';
  const others = images.slice(1);
  // the row: plain brand tiles, the other icons, the app in the middle
  const row: {kind: 'tile' | 'img' | 'app'; src?: string; c?: string}[] = [
    {kind: 'tile', c: colors.lightLilacNew},
    ...others.map((s) => ({kind: 'img' as const, src: s})),
    {kind: 'app', src: app},
    {kind: 'tile', c: colors.darkPurple},
    {kind: 'tile', c: colors.orange},
  ];
  const W = row.length * S + (row.length + 1) * GAP;
  const bt = t - bAt;
  const bounce = bt > 0 && bt < nB * 0.42 ? Math.abs(Math.sin((bt / 0.42) * Math.PI)) * 56 * (1 - (bt / (nB * 0.42)) * 0.5) : 0;
  const lit = E(t, bAt + 0.1, bAt + 0.3);
  const tip = popK(t, bAt + nB * 0.42 - 0.1, 0.35);
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      <div style={{position: 'absolute', left: X, top: Y + (1 - rise) * 220, width: W, height: S + 2 * GAP, ...glassM(30, 0.5), overflow: 'visible', opacity: Math.min(1, rise * 2)}}>
        {row.map((r, i) => {
          const left = GAP + i * (S + GAP);
          const isApp = r.kind === 'app';
          return (
            <React.Fragment key={i}>
              <div style={{position: 'absolute', left, top: GAP - (isApp ? bounce : 0), width: S, height: S, borderRadius: 22, overflow: 'hidden', boxShadow: '0 8px 18px rgba(69,39,133,0.35)', background: r.kind === 'tile' ? r.c : '#FFFFFF', border: r.kind === 'tile' ? '2px solid rgba(255,255,255,0.8)' : undefined, boxSizing: 'border-box'}}>
                {r.src ? <Img src={staticFile(r.src)} style={{width: S, height: S, objectFit: 'cover'}} /> : null}
                {r.kind === 'tile' ? <div style={{position: 'absolute', left: 22, top: 22, width: 48, height: 48, borderRadius: 12, border: `4px solid ${r.c === colors.darkPurple ? colors.lightLilacNew : ink}`, boxSizing: 'border-box', opacity: 0.6}} /> : null}
              </div>
              {isApp ? (
                <>
                  <div style={{position: 'absolute', left: left + S / 2 - 5, top: S + GAP + 6, width: 10, height: 10, borderRadius: 5, background: colors.orange, opacity: lit}} />
                  <div style={{position: 'absolute', left: left + S / 2, top: -62, translate: '-50% 0', height: 48, padding: '0 18px', display: 'flex', alignItems: 'center', borderRadius: 14, background: ink, ...roxP(26, colors.lightLilacNew), scale: String(tip), opacity: Math.min(1, tip * 2), transformOrigin: '50% 100%'}}>{text || 'SORT MY MEDIA'}</div>
                </>
              ) : null}
            </React.Fragment>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// Logo tile (2026-11-18, made for "Sort my Media", "Add the apple logo here"): one frosted glass app tile pops in
// with a bounce, the logo grows in it (body dark purple), its small top part (the leaf of the Apple logo) drops in
// orange with a little wobble and a few orange sparks, a sheen passes once, the tile floats gently, then shrinks
// away. text = which logo is drawn with code ("apple"), or images[0] = any logo picture instead (shown in the
// tile). label = "x, y, size, tilt" (top left corner of the tile on the 1080 x 1920 page, size in px, tilt in
// degrees). Default: top left, over the background beside the head, inside the Instagram safe zone.
// The Apple logo shape follows the Simple Icons drawing (CC0); the logo itself is an Apple trademark, shown only to
// say "works on Mac".
const APPLE_BODY = 'M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09z';
const APPLE_LEAF = 'M15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701';
export const GlassLogoTile: React.FC<EffectProps> = ({images, text, label}) => {
  const {t, d} = useTd();
  const [X, Y, S, tilt] = nums(label, [90, 290, 210, -6]);
  const inP = popK(t, 0, 0.45);
  const out = E(t, d - 0.3, d, easeIn);
  const logoP = popK(t, 0.12, 0.45);
  const leafP = E(t, 0.32, 0.62, bounceSettle);
  const wob = t > 0.62 ? Math.exp(-6 * (t - 0.62)) * Math.sin((t - 0.62) * 18) * 10 : 0;
  const float = Math.sin(t * 2.2) * 6;
  const L = S * 0.62; // logo box
  const pic = images[0] || '';
  const which = (text || 'apple').trim().toLowerCase();
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      {/* soft orange glow behind the tile */}
      <div style={{position: 'absolute', left: X - S * 0.15, top: Y - S * 0.15 + float, width: S * 1.3, height: S * 1.3, borderRadius: '50%', background: `radial-gradient(circle, rgba(239,156,84,${0.32 * inP}) 0%, rgba(239,156,84,0) 65%)`, scale: String(0.8 + 0.2 * inP)}} />
      <div style={{position: 'absolute', left: X, top: Y + float, width: S, height: S, ...glassM(S * 0.24, 0.62), rotate: `${tilt + (1 - inP) * -10}deg`, scale: String((0.5 + 0.5 * inP) * (1 - out * 0.4)), opacity: Math.min(1, inP * 3), display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        {pic ? (
          <Img src={staticFile(pic)} style={{width: L, height: L, objectFit: 'contain', scale: String(logoP), opacity: Math.min(1, logoP * 2)}} />
        ) : which === 'apple' ? (
          <svg width={L} height={L} viewBox="0 0 24 24" style={{overflow: 'visible', filter: 'drop-shadow(0 4px 8px rgba(69,39,133,0.25))'}}>
            <g transform={`translate(12 15) scale(${logoP}) translate(-12 -15)`}>
              <path d={APPLE_BODY} fill={ink} opacity={Math.min(1, logoP * 2)} />
            </g>
            <g transform={`translate(0 ${(1 - leafP) * -6}) rotate(${wob} 13 5.5)`}>
              <path d={APPLE_LEAF} fill={colors.orange} opacity={leafP > 0 ? Math.min(1, leafP * 2.5) : 0} />
            </g>
          </svg>
        ) : (
          <div style={roxP(Math.round(S * 0.16))}>{text}</div>
        )}
        <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: '46%', background: 'linear-gradient(180deg, rgba(255,255,255,0.5), transparent)', pointerEvents: 'none'}} />
        <Sheen p={E(t, 0.5, 1.1, (v) => v)} strength={0.6} />
      </div>
      <Sparks x={X + S * 0.58} y={Y + S * 0.22 + float} p={E(t, 0.6, 1.0, (v) => v)} size={0.9} />
    </AbsoluteFill>
  );
};
