import React from 'react';
import {AbsoluteFill, Freeze, Img, Sequence, interpolate, random, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Video} from '@remotion/media';
import {colors, fonts} from '../brand';
import {EffectProps} from './common';
import {LightChrome} from './EffectsK';
import {Spark, Sheen, glassM} from './EffectsM';
import {SpiderWeb} from './EffectsH';
import {BalloonFilter, Letter} from './balloonLetters';
import {Arm, CaptionShade, ChromePhone, Dudu, Eyes, HOLD, K, Mouth, blinkAt, eIO, eIn, eOut, ink, kf, lim, mix, mouthAt, parseMouth, phoneRect, pop, ramp, useSceneT} from './DuduRig';

// 2026-11-22, made for the video "Reel Analysis" (Claude and Apify read the saved reels). This file: the balloon chrome
// title, the step pill, the app icons, the home screen of Dudu's phone and the opening with Dudu (rows 1 to 7).
// The opening is one scene cut into one item per row: trimStart = the moment of the scene where the item starts.

const DIR = 'media/reel_analysis/';
const FPS = 30;

// ---------- Balloon chrome title ----------
// Fat round letters like foil balloons in lilac chrome, puffing up one by one, a light gliding over them, 3 chrome
// stars around; at "float" seconds the letters float up and away. text = lines, the last one is the orange subtitle:
// "Analyze all|of your saved|Instagram reels|with Claude & Apify". label = "size line 1,size others,subtitle size,float,
// line 1 ready (1 = line 1 is there on the first frame),line spacing (1 = normal, 0.9 = lines closer)". Place: centred, from y 255.
// text = one space: only the 3 stars (the words are then normal text boxes with props.letters "balloonChrome", 2026-11-22).
const ChromeStar: React.FC<{x: number; y: number; size: number; t: number; at: number; five?: boolean; float: number}> = ({x, y, size, t, at, five, float}) => {
  const p = pop(t, at, 0.4);
  const up = t > float ? eIn(lim((t - float) / 0.45)) : 0;
  const d = five
    ? Array.from({length: 10})
        .map((_, i) => {
          const a = -Math.PI / 2 + (i * Math.PI) / 5;
          const r = i % 2 ? 22 : 48;
          return `${i ? 'L' : 'M'}${50 + Math.cos(a) * r} ${52 + Math.sin(a) * r}`;
        })
        .join(' ') + 'Z'
    : 'M50 2 C54 38 62 46 98 50 C62 54 54 62 50 98 C46 62 38 54 2 50 C38 46 46 38 50 2Z';
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{position: 'absolute', left: x - size / 2, top: y - size / 2 - up * 780, scale: p, rotate: `${Math.sin(t * 2 + x) * 14}deg`, overflow: 'visible', filter: 'drop-shadow(0 5px 8px rgba(69,39,133,0.6))'}}>
      <defs>
        <linearGradient id={`cs${x}${y}`} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.35" stopColor={colors.lilacNew} />
          <stop offset="0.5" stopColor="#FFFFFF" />
          <stop offset="0.66" stopColor="#7A4BD0" />
          <stop offset="1" stopColor={colors.lightLilacNew} />
        </linearGradient>
      </defs>
      <path d={d} fill={`url(#cs${x}${y})`} stroke={ink} strokeWidth={5} strokeLinejoin="round" />
      <path d={d} fill="none" stroke="#FFFFFF" strokeWidth={2} strokeLinejoin="round" transform="translate(50 50) scale(0.74) translate(-50 -50)" opacity={0.75} />
    </svg>
  );
};
export const BalloonTitle: React.FC<EffectProps> = ({text, label}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const p = (label || '').split(',').map(Number);
  const [s1, s2, s3, float, ready, gap] = [165, 128, 100, 2.85, 1, 1].map((d, i) => (label && Number.isFinite(p[i]) ? p[i] : d));
  const ls = (text || 'Analyze all|of your saved|Instagram reels|with Claude & Apify').split('|').map((x) => x.trim());
  const sub = ls.length > 1 ? ls[ls.length - 1] : '';
  const big = ls.length > 1 ? ls.slice(0, -1) : ls;
  let n = 0;
  const subP = pop(t, 0.8, 0.4);
  const subUp = t > float ? eIn(lim((t - float) / 0.3)) : 0;
  const tops = [238, 238 + s1 * 0.95 * gap, 238 + (s1 * 0.95 + s2 * 0.97) * gap, 238 + (s1 * 0.95 + s2 * 1.94) * gap];
  return (
    <AbsoluteFill>
      <BalloonFilter t={t} />
      {big.map((line, li) => (
        <div key={li} style={{position: 'absolute', left: 0, right: 0, top: tops[li], textAlign: 'center', whiteSpace: 'nowrap'}}>
          {[...line].map((ch, i) => {
            const k = n++;
            return <Letter key={i} ch={ch} size={li === 0 ? s1 : s2} t={t} i={k} at={li === 0 ? 0 : 0.04 + (k - big[0].length) * 0.017} ready={li === 0 && ready > 0} float={float} />;
          })}
        </div>
      ))}
      <ChromeStar x={122} y={300} size={96} t={t} at={0.3} float={float} />
      <ChromeStar x={968} y={330} size={84} t={t} at={0.4} five float={float} />
      <ChromeStar x={930} y={690} size={70} t={t} at={0.5} float={float} />
      {sub && subP > 0 ? (
        <div style={{position: 'absolute', left: 0, right: 0, top: (tops[big.length] ?? 640) + s2 * 0.97 * (1 - gap) * 0.5, textAlign: 'center', whiteSpace: 'nowrap', fontFamily: fonts.subtitle, fontSize: s3, lineHeight: 1.1, color: colors.orange, WebkitTextStroke: `8px ${ink}`, paintOrder: 'stroke fill', scale: subP * (1 - subUp * 0.6), opacity: 1 - subUp, filter: 'drop-shadow(0 6px 12px rgba(30,13,66,0.7))'}}>{sub}</div>
      ) : null}
    </AbsoluteFill>
  );
};

// ---------- Step pill ----------
// An orange pill that flips over to show the step, then flips away. text = "1 EXPORT", label = "x,y" (top left).
export const StepPillFlip: React.FC<EffectProps> = ({text, label}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const t = frame / fps;
  const p = (label || '').split(',').map(Number);
  const [x, y] = [70, 256].map((d, i) => (label && Number.isFinite(p[i]) ? p[i] : d));
  const inn = pop(t, 0, 0.42);
  const out = interpolate(t, [durationInFrames / fps - 0.14, durationInFrames / fps], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{perspective: 900}}>
      <div style={{position: 'absolute', left: x, top: y, padding: '14px 28px 12px', borderRadius: 999, background: colors.orange, fontFamily: fonts.label, fontSize: 42, letterSpacing: 1, lineHeight: 1.05, color: ink, whiteSpace: 'nowrap', textTransform: 'uppercase', boxShadow: '0 8px 20px rgba(69,39,133,0.35), inset 0 2px 0 rgba(255,255,255,0.5)', transformOrigin: '50% 50%', transform: `rotateX(${(1 - inn) * -95 + out * 90}deg)`}}>{text || '1 EXPORT'}</div>
    </AbsoluteFill>
  );
};

// ---------- App icons ----------
export const APIFY = {
  green: 'M90 22 H236 L16 350 V96 Q16 22 90 22 Z',
  blue: 'M422 22 H276 L496 350 V96 Q496 22 422 22 Z',
  orange: 'M244 278 Q256 266 268 278 L464 474 Q474 486 468 496 Q460 510 442 510 H70 Q52 510 44 496 Q38 486 48 474 Z',
};
export const ApifyMark: React.FC<{size: number; style?: React.CSSProperties}> = ({size, style}) => (
  <svg width={size} height={size} viewBox="0 0 512 512" style={style}>
    <path d={APIFY.green} fill="#20A34E" />
    <path d={APIFY.blue} fill="#246DFF" />
    <path d={APIFY.orange} fill="#F86606" />
  </svg>
);
export const ApifyIcon: React.FC<{size: number}> = ({size}) => (
  <div style={{width: size, height: size, borderRadius: size * 0.24, background: '#FBFBFB', border: `${size * 0.02}px solid #E6E3EC`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 ${size * 0.06}px ${size * 0.16}px rgba(69,39,133,0.3)`}}>
    <ApifyMark size={size * 0.62} />
  </div>
);
export const InstaGlyph: React.FC<{size: number; color?: string}> = ({size, color = '#FFFFFF'}) => (
  <svg width={size} height={size} viewBox="0 0 100 100">
    <rect x={8} y={8} width={84} height={84} rx={25} fill="none" stroke={color} strokeWidth={9} />
    <circle cx={50} cy={50} r={20} fill="none" stroke={color} strokeWidth={9} />
    <circle cx={74} cy={26} r={6} fill={color} />
  </svg>
);
export const INSTA_BG = 'radial-gradient(circle at 28% 106%, #FDF497 0%, #FDC455 8%, #FD5949 42%, #D6249F 62%, #8A3AB9 82%, #5B51D8 100%)';
export const InstaIcon: React.FC<{size: number}> = ({size}) => (
  <div style={{width: size, height: size, borderRadius: size * 0.24, background: INSTA_BG, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 ${size * 0.06}px ${size * 0.16}px rgba(69,39,133,0.35)`}}>
    <InstaGlyph size={size * 0.6} />
  </div>
);
export const ClaudeIcon: React.FC<{size: number; turn?: number}> = ({size, turn = 0}) => (
  <div style={{width: size, height: size, borderRadius: size * 0.24, background: '#FBF8F3', border: `${size * 0.02}px solid #E9E2D8`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 ${size * 0.06}px ${size * 0.16}px rgba(69,39,133,0.3)`}}>
    <Spark size={size * 0.78} color="#D97757" style={{rotate: `${turn}deg`}} />
  </div>
);

// ---------- The home screen of Dudu's phone (960 x 2060 px) ----------
export const HOME = {size: 226, xs: [67, 367, 667], y: 370, w: 960, h: 2060};
// Where Dudu stands when the camera dives into their phone (row 7) and comes back out of it (row 23).
export const DIVE = {x: 550, y: 1000, s: 0.72};
export const Wallpaper: React.FC = () => (
  <div style={{position: 'absolute', inset: 0, background: `radial-gradient(circle, ${colors.lilacNew} 3px, transparent 3.6px) 0 0 / 46px 46px, radial-gradient(ellipse at 30% 10%, #FFFFFF 0%, ${colors.lilacMist} 46%, ${colors.lightLilacNew} 100%)`}} />
);
// Inside the phone: plain white (2026-11-22, their request; it was light lilac), so it stands apart from the lilac chrome around it.
export const PHONE_BG = '#FFFFFF';
export const HomeScreen: React.FC<{show?: [number, number, number]; press?: [number, number, number]; opacity?: number}> = ({show = [1, 1, 1], press = [0, 0, 0], opacity = 1}) => (
  <div style={{position: 'absolute', left: 0, top: 0, width: HOME.w, height: HOME.h}}>
    <div style={{position: 'absolute', inset: 0, background: PHONE_BG}} />
    <div style={{opacity}}>
      {[<InstaIcon key="i" size={HOME.size} />, <ApifyIcon key="a" size={HOME.size} />, <ClaudeIcon key="c" size={HOME.size} />].map((icon, i) => (
        <div key={i} style={{position: 'absolute', left: HOME.xs[i], top: HOME.y, width: HOME.size, scale: show[i] * (1 - press[i] * 0.12), opacity: lim(show[i] * 2)}}>
          {icon}
          <div style={{marginTop: 18, textAlign: 'center', fontFamily: '"Noto Sans"', fontWeight: 600, fontSize: 38, color: ink}}>{['Instagram', 'Apify', 'Claude'][i]}</div>
        </div>
      ))}
    </div>
  </div>
);
// The full-picture rectangle of the phone in rows 8 to 22.
export const FULL = {x: 40, y: 200, w: 1000, h: 2100, b: 20};

// A tile cut out of a still grid picture.
const GridTile: React.FC<{src: string; bw: number; x: number; y: number; w: number; h: number; tw: number; th: number}> = ({src, bw, x, y, w, h, tw, th}) => (
  <div style={{width: tw, height: th, overflow: 'hidden', position: 'relative', borderRadius: tw * 0.07, boxShadow: '0 6px 16px rgba(30,13,66,0.45)'}}>
    <Img src={staticFile(src)} style={{position: 'absolute', width: (bw * tw) / w, left: (-x * tw) / w, top: (-y * th) / h, maxWidth: 'none'}} />
  </div>
);

const Folder: React.FC<{name: string; w: number; lit: number}> = ({name, w, lit}) => (
  <div style={{position: 'relative', width: w, height: w * 0.82}}>
    <div style={{position: 'absolute', left: 0, top: 0, width: w * 0.46, height: w * 0.3, borderRadius: `${w * 0.09}px ${w * 0.09}px 0 0`, background: lit > 0.1 ? colors.orange : colors.lilacNew, border: `3px solid ${ink}`}} />
    <div style={{position: 'absolute', left: 0, right: 0, top: w * 0.14, bottom: 0, borderRadius: `0 ${w * 0.1}px ${w * 0.1}px ${w * 0.1}px`, background: colors.lilacNew, border: `3px solid ${ink}`}} />
    <div style={{position: 'absolute', left: -4, right: -4, top: w * 0.3, bottom: -2, borderRadius: w * 0.1, background: `linear-gradient(150deg, rgba(255,255,255,0.96), ${colors.lightLilacNew})`, border: `3px solid ${ink}`, boxShadow: `0 10px 24px rgba(69,39,133,0.4), 0 0 ${50 * lit}px ${18 * lit}px rgba(239,156,84,${0.75 * lit})`, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: '34%', background: 'linear-gradient(180deg, rgba(255,255,255,0.9), rgba(255,255,255,0))'}} />
      <div style={{position: 'relative', fontFamily: fonts.label, fontSize: 36, letterSpacing: 1, color: ink}}>{name}</div>
    </div>
  </div>
);

// ---------- Opening scene (rows 1 to 7) ----------
// text = mouth track (seconds of the scene), trimStart = where the item starts in the scene.
// label (rows 1 and 2) = the second of the scene when the saved reels arrive: before it the background is the light
// lilac liquid chrome, then the chrome lifts away like a curtain with a liquid edge and their reels rush by behind it and
// stop (no scan, no veil behind the title). Empty or 0 = the reels from the first frame, with the scan and the veil.
// label "0,0.3" (rows 1 to 3) = see-through reels: they rush by from the first frame at that strength (0 to 1) over the
// light lilac liquid chrome, with no scan and no veil, stay pale in row 2, and get their full colours at 4.0 s (row 3),
// when the page around them melts into the chrome and all 12 reels fly into the folders.
const WALL_Y = 130;
const WALL_SCROLL = {from: 2.3, stop: 2.93, gap: 92}; // seconds of the recording; gap = px between its last frame and the still
const liquidEdge = (y: number, t: number) => {
  const p = (x: number) => y + Math.sin(x / 150 + t * 7) * 52 + Math.sin(x / 67 - t * 9) * 16;
  return Array.from({length: 41}, (_, i) => `${i ? 'L' : 'M'}${i * 30 - 60} ${p(i * 30 - 60).toFixed(1)}`).join(' ');
};
export const DuduIntro: React.FC<EffectProps> = ({text, label, trimStart}) => {
  const t = useSceneT(trimStart);
  const {fps} = useVideoConfig();
  const track = React.useMemo(() => parseMouth(text), [text]);

  // ---- Dudu's place ----
  const dive = ramp(t, 17.3, 18.0, eIO);
  const x = kf(t, [[2.85, 540], [3.15, 640], [4.0, 640], [4.3, 540], [6.05, 540], [6.4, 728], [12.0, 728], [12.25, 540], [17.06, 540], [17.3, DIVE.x]]);
  const y = kf(t, [[0, 1330], [0.34, 1000], [0.5, 1000], [0.86, 1135], [2.85, 1135], [3.15, 790], [4.0, 790], [4.3, 1115], [6.05, 1115], [6.4, 1090], [12.0, 1090], [12.25, 1115], [17.06, 1115], [17.3, DIVE.y]]);
  const s = kf(t, [[2.85, 0.425], [3.15, 0.66], [4.0, 0.66], [4.3, 0.56], [6.05, 0.56], [6.4, 0.48], [12.0, 0.48], [12.25, 0.54], [17.06, 0.54], [17.3, DIVE.s]]);
  const jump = Math.sin(lim((t - 2.85) / 0.4) * Math.PI) * 0.05 - Math.sin(lim((t - 12.0) / 0.35) * Math.PI) * 0.06;
  const punch = t < 3 ? 1 + 0.06 * lim(t / 3) : t < 4 ? 1 + 0.1 * ramp(t, 3.7, 3.82) - 0.1 * ramp(t, 3.94, 4.02) : 1;

  // ---- their face ----
  let eyes: Eyes = blinkAt(t) ? 'closed' : 'open';
  let mouth: Mouth = mouthAt(track, t);
  if (t < 0.75) eyes = 'closed'; // looks down at their phone
  if (t >= 0.75 && t < 1.6) eyes = t < 1.3 ? 'smile' : 'open';
  if (t >= 3.66 && t < 4.05) eyes = 'wink';
  if (t >= 4.4 && t < 5.6) eyes = 'look';
  if (t >= 6.5 && t < 7.0) eyes = 'smile';
  if (t >= 9.15 && t < 12.0) eyes = blinkAt(t) ? 'closed' : 'up';
  if (t >= 9.15 && t < 12.0 && mouth === 'M') mouth = 'pout';
  if (t >= 12.15 && t < 12.7) eyes = 'smile';
  if (t >= 14.5 && t < 15.6) eyes = 'look';
  if (t >= 16.4 && t < 17.0) eyes = 'look';
  if (t < 0.12) mouth = 'smile';
  const tilt = kf(t, [[0, -6], [0.8, 0], [4.2, 0], [4.5, -3], [5.4, 4], [5.8, 0], [9.0, 0], [9.5, 6], [11.9, 6], [12.2, 0], [17.06, 0], [17.3, 4]]);

  // ---- arms and phone ----
  const liftUp = 1 - ramp(t, 0.6, 0.95, eIO);
  const armR: 'hip' | Arm = t < 0.96 ? {a: mix(-16, 108, liftUp), b: mix(0, -94, liftUp)} : t >= 16.5 && t < 17.15 ? {a: 46 * ramp(t, 16.5, 16.72) - 46 * ramp(t, 17.0, 17.15), b: -40 * ramp(t, 16.5, 16.72) + 40 * ramp(t, 16.98, 17.15)} : 'hip';
  const flick = t < 3 ? Math.max(0, Math.sin(t * 9)) * 3 : 0;
  const swipe = Math.sin(lim((t - 12.05) / 0.4) * Math.PI) * 22;
  const armL: Arm = {a: kf(t, [[2.85, 0], [3.0, -34], [3.95, -34], [4.1, 0]]), b: kf(t, [[0, -25], [2.85, -25], [3.0, -118], [3.95, -118], [4.1, -25], [6.05, -25], [6.4, -4], [9.0, -4], [9.3, -25], [17.06, -25], [17.3, -13]]) + flick * 0.5 + swipe};
  const hidden = t >= 2.98 && t < 4.05; // row 2: the phone waits behind the desk
  const front = t >= 17.12;
  const turn = t >= 17.02 && t < 17.28 ? (t < 17.12 ? 900 * (t - 17.02) : 90 - 560 * Math.min(0.16, t - 17.12)) : 0;
  const big = ramp(t, 6.05, 6.4, eIO) * (1 - ramp(t, 9.0, 9.3, eIO)); // row 4: the phone grows on the left
  const showInHand = !hidden && !(t >= 6.05 && t < 9.3);
  const homeShow = (i: number) => pop(t, 17.2 + i * 0.03, 0.2);
  const screenSmall = (
    <div style={{position: 'absolute', left: 0, top: 0, transformOrigin: '0 0', transform: `scale(${(316 * 0.96) / HOME.w})`}}>
      <HomeScreen show={[homeShow(0), homeShow(1), homeShow(2)]} />
    </div>
  );
  const pr = phoneRect({x, y, s, armL, ...(front ? {} : HOLD)});

  // ---- camera into the phone ----
  const target = phoneRect({...DIVE, armL: {a: 0, b: -13}});
  const Z = FULL.w / target.w;
  const zoom = Math.exp(Math.log(Z) * dive);
  const fx = (FULL.x - target.x * Z) / (1 - Z);
  const fy = (FULL.y - target.y * Z) / (1 - Z);

  // ---- wall ----
  // row 3 (2026-11-22): the wall melts into the light lilac chrome of row 4 and only its reels stay, as loose tiles
  const loose = t >= 4.0;
  const melt = ramp(t, 4.0, 4.3);
  const wallOn = t < 4.3;
  const [wallAt, seeSet] = (label || '').split(',').map((v) => Number(v) || 0);
  const soft = seeSet > 0 && seeSet < 1;
  const see = (soft ? seeSet : 1) * (1 - melt);
  const dark = t < 3 || soft ? 0 : 0.55 * ramp(t, 3.0, 3.2);
  const lift = wallAt > 0 ? ramp(t, wallAt, wallAt + 0.5, eIO) : 1;
  const edge = liquidEdge(mix(2010, -180, lift), t);
  const wallStop = soft && !wallAt ? WALL_SCROLL.stop : wallAt + WALL_SCROLL.stop - WALL_SCROLL.from;
  const glide = wallAt > 0 || soft; // the recording glides into its still instead of switching to it
  const settle = glide ? WALL_SCROLL.gap * (1 - ramp(t, wallStop, wallStop + 0.28)) : 0;
  const wallSrc = glide ? t < wallStop + 0.28 : t < 3.0;
  const wallStill = glide ? t >= wallStop : !wallSrc;
  const wallTrim = wallAt > 0 ? WALL_SCROLL.from + Math.max(0, trimStart - wallAt) : trimStart;
  const tiles = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => ({x: [0, 361, 722][i % 3], y: [0, 462, 942, 1422][Math.floor(i / 3)], w: 358, h: [459, 477, 477, 368][Math.floor(i / 3)]}));
  const order = [4, 2, 0, 5, 1, 3, 8, 6, 9, 11, 7, 10]; // all 12; the last two wait behind Dudu and swing out on their right
  const flyAt = (n: number) => 4.06 + n * 0.115;
  const still = 0.95; // a waiting tile is a little smaller, so the chrome shows all around it
  const folderX = [75, 312, 549, 786];
  const folderPop = (i: number) => pop(t, 4.0 + i * 0.07, 0.35);
  const folderLit = (i: number) => Math.max(0, 1 - Math.abs(t - (4.5 + i * 0.33)) / 0.28) + (t > 4.5 + i * 0.33 ? 0.18 : 0);
  const folderDrop = (i: number) => ramp(t, 5.66 + i * 0.07, 5.92 + i * 0.07, eIn);

  return (
    <AbsoluteFill style={{overflow: 'hidden', background: ink}}>
      <AbsoluteFill style={{transformOrigin: `${fx}px ${fy}px`, transform: dive > 0 ? `scale(${zoom})` : undefined}}>
        {/* ---- the liquid chrome background ---- */}
        {/* rows 3 to 7 play on the light lilac chrome (2026-11-22, their requests), until the camera is inside the phone */}
        {loose ? (
          <AbsoluteFill style={{overflow: 'hidden'}}>
            <LightChrome t={t} />
          </AbsoluteFill>
        ) : null}
        {/* ---- the big screen: their saved reels ---- */}
        {!loose && (lift < 1 || see < 1) ? <LightChrome t={t} /> : null}
        {wallOn ? (
          <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, overflow: 'hidden', background: '#FFFFFF', opacity: see, clipPath: lift < 1 ? `path('${edge} L1140 1980 L-60 1980 Z')` : undefined}}>
            {wallSrc ? (
              <Sequence from={wallAt > 0 ? Math.max(0, Math.round((wallAt - trimStart) * FPS)) : 0} premountFor={FPS}>
                <Video src={staticFile(DIR + 'saved_wall_v02.mp4')} trimBefore={Math.round(wallTrim * fps)} muted style={{position: 'absolute', left: 0, top: WALL_Y, width: 1080, height: 1790}} />
              </Sequence>
            ) : null}
            {wallStill ? <Img src={staticFile(DIR + 'saved_wall_last_v02.jpg')} style={{position: 'absolute', left: 0, top: WALL_Y + settle, width: 1080, height: 1790}} /> : null}
            <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: WALL_Y, overflow: 'hidden', background: '#FDFDFD'}}>
              <Img src={staticFile(DIR + 'saved_head_v01.jpg')} style={{position: 'absolute', left: 0, top: -8, width: 1080}} />
            </div>
            <AbsoluteFill style={{background: '#1E0D42', opacity: dark}} />
            {/* veil behind the title only */}
            {t < 3.3 && !wallAt && !soft ? <div style={{position: 'absolute', left: 0, top: 120, width: 1080, height: 760, background: 'linear-gradient(180deg, rgba(48,24,104,0) 0%, rgba(48,24,104,0.74) 16%, rgba(48,24,104,0.72) 70%, rgba(48,24,104,0) 100%)', opacity: 1 - ramp(t, 2.9, 3.3)}} /> : null}
            {/* row 1: the spark scans the reels once */}
            {t > 1.1 && t < 2.5 && !wallAt && !soft ? (
              <>
                <div style={{position: 'absolute', left: 0, width: 1080, top: mix(130, 1120, ramp(t, 1.2, 2.4, (v) => v)) - 190, height: 190, background: 'linear-gradient(180deg, rgba(239,156,84,0), rgba(239,156,84,0.5))', opacity: ramp(t, 1.15, 1.3) * (1 - ramp(t, 2.3, 2.45))}} />
                <div style={{position: 'absolute', left: 0, width: 1080, top: mix(130, 1120, ramp(t, 1.2, 2.4, (v) => v)) - 4, height: 8, background: '#FFF4E6', boxShadow: `0 0 34px 12px ${colors.orange}`, opacity: ramp(t, 1.15, 1.3) * (1 - ramp(t, 2.3, 2.45))}} />
                <div style={{position: 'absolute', left: 74, top: mix(130, 1120, ramp(t, 1.2, 2.4, (v) => v)) - 58, opacity: ramp(t, 1.15, 1.3) * (1 - ramp(t, 2.3, 2.45))}}>
                  <Spark size={116} style={{rotate: `${t * 160}deg`, filter: 'drop-shadow(0 0 16px rgba(255,240,220,0.95))'}} />
                </div>
              </>
            ) : null}
          </div>
        ) : null}

        {/* ---- the liquid edge of the chrome curtain, when it lifts off the reels ---- */}
        {lift > 0 && lift < 1 ? (
          <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', left: 0, top: 0}}>
            <g fill="none" strokeLinejoin="round" strokeLinecap="round">
              <path d={edge} stroke={ink} strokeOpacity={0.3} strokeWidth={84} transform="translate(0 14)" />
              <path d={edge} stroke="#9D6BE8" strokeWidth={78} />
              <path d={edge} stroke={colors.lilacNew} strokeWidth={64} />
              <path d={edge} stroke={colors.lightLilacNew} strokeWidth={34} transform="translate(0 -8)" />
              <path d={edge} stroke="#FFFFFF" strokeWidth={10} transform="translate(0 -14)" />
              <path d={edge} stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={4} transform="translate(0 24)" />
            </g>
          </svg>
        ) : null}
        {/* ---- row 3: the reels that wait, loose on the chrome, then the folders ---- */}
        {loose && t < 6.0
          ? order.map((ti, n) => {
              if (t >= flyAt(n)) return null;
              const T = tiles[ti];
              const w = T.w * mix(1, still, melt);
              const h = (w * T.h) / T.w;
              return (
                <div key={ti} style={{position: 'absolute', left: T.x + T.w / 2 - w / 2, top: WALL_Y + T.y + T.h / 2 - h / 2, opacity: melt}}>
                  <GridTile src={DIR + 'saved_wall_last_v02.jpg'} bw={1080} {...T} tw={w} th={h} />
                </div>
              );
            })
          : null}
        {t >= 3.95 && t < 6.3
          ? ['DESIGN', 'HOOKS', 'TOPICS', 'TIPS'].map((n, i) => {
              const d = folderDrop(i);
              return (
                <div key={n} style={{position: 'absolute', left: mix(folderX[i], pr.x + pr.w / 2 - 108, d), top: mix(272, pr.y + 20, d) - Math.sin(d * Math.PI) * 60 + Math.sin(t * 2 + i) * 4, scale: folderPop(i) * (1 - d * 0.86) * (1 + 0.06 * lim(folderLit(i))), opacity: d > 0.96 ? 0 : 1, transformOrigin: '50% 50%'}}>
                  <Folder name={n} w={216} lit={lim(folderLit(i)) * (1 - d)} />
                </div>
              );
            })
          : null}
        {/* ---- row 3: the reels fly into the folders, behind Dudu so their face stays clear ---- */}
        {loose && t < 6.0
          ? order.map((ti, n) => {
              const at = flyAt(n);
              if (t < at) return null;
              const k = ramp(t, at, at + 0.5, eIO);
              if (k >= 1) return null;
              const T = tiles[ti];
              const f = n % 4;
              const swing = ti === 7 ? 235 : ti === 10 ? 175 : f < 2 ? -70 : 70;
              const cx = mix(T.x + T.w / 2, folderX[f] + 108, k) + Math.sin(k * Math.PI) * swing;
              const cy = mix(WALL_Y + T.y + T.h / 2, 330, k) - Math.sin(k * Math.PI) * 130;
              const w = mix(T.w * mix(1, still, ramp(at, 4.0, 4.3)), 70, k);
              return (
                <div key={ti} style={{position: 'absolute', left: cx - w / 2, top: cy - (w * T.h) / T.w / 2, rotate: `${Math.sin(k * Math.PI) * (n % 2 ? 24 : -24)}deg`, opacity: Math.max(melt, ramp(k, 0, 0.08)) * (1 - ramp(k, 0.86, 1))}}>
                  <GridTile src={DIR + 'saved_wall_last_v02.jpg'} bw={1080} {...T} tw={w} th={(w * T.h) / T.w} />
                </div>
              );
            })
          : null}
        {/* ---- row 5: calendar and webs behind the pile ---- */}
        {t >= 9.0 && t < 12.5 ? <Calendar t={t} /> : null}

        {/* ---- rows 6 and 7: the two apps and the tool between them ---- */}
        {t >= 12.6 ? <Connect t={t} pr={pr} /> : null}

        {/* ---- row 2: the price tag on its string ---- */}
        {t >= 3.0 && t < 4.35 ? <Tag t={t} /> : null}

        {/* ---- a soft light glow behind the captions (big words in row 2) ---- */}
        {t < 3.0 || t >= 4.05 ? <CaptionShade opacity={t < 3.0 ? 1 : ramp(t, 4.05, 4.2) * (1 - ramp(t, 17.5, 17.7))} /> : <CaptionShade y={1215} w={1160} h={760} opacity={ramp(t, 3.0, 3.12) * (1 - ramp(t, 3.95, 4.05))} />}

        {/* ---- Dudu ---- */}
        <div style={{position: 'absolute', inset: 0, transformOrigin: `${x}px ${y - 60}px`, transform: `scale(${punch})`}}>
          <Dudu
            x={x}
            y={y}
            s={s}
            t={t}
            idle={1 - ramp(t, 17.0, 17.25)}
            eyes={eyes}
            mouth={mouth}
            tilt={tilt}
            squash={jump}
            armL={armL}
            armR={armR}
            phone={showInHand ? {side: front ? 'front' : 'back', ...(front ? {} : HOLD), rot: kf(t, [[0, -9], [17.06, -9], [17.3, 0]]), turn: turn || undefined, fingers: 1 - ramp(t, 17.55, 17.74), screen: screenSmall} : big > GRAB ? {side: 'front', grab: <GrabHand />} : null}
            armIdle={1 - ramp(t, 6.05, 6.36, eIO) * (1 - ramp(t, 9.04, 9.3, eIO))}
          />
        </div>

        {/* ---- row 4: the phone shows them Saved page, the reels pile up ---- */}
        {t >= 6.05 && t < 9.3 ? <BigPhone t={t} k={big} from={pr} trimStart={trimStart} /> : null}
        {t >= 8.45 && t < 12.5 ? <Pile t={t} /> : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// Row 2: the price tag swings in on a string, the price is crossed out, then it flips to FREE.
const Tag: React.FC<{t: number}> = ({t}) => {
  const drop = pop(t, 3.02, 0.4);
  const flip = ramp(t, 3.66, 3.86, eIO) * 180;
  const out = ramp(t, 4.0, 4.25, eIn);
  const rot = (1 - drop) * -26 + Math.sin((t - 3.1) * 11) * 8 * Math.exp(-(t - 3.1) * 3) + (t > 3.86 ? Math.sin((t - 3.86) * 16) * 7 * Math.exp(-(t - 3.86) * 5) : 0);
  const cross = ramp(t, 3.38, 3.56);
  const face: React.CSSProperties = {position: 'absolute', inset: 0, borderRadius: 30, backfaceVisibility: 'hidden', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', paddingTop: 34, border: `5px solid ${ink}`, boxSizing: 'border-box', clipPath: 'polygon(50% 0%, 84% 18%, 100% 18%, 100% 100%, 0% 100%, 0% 18%, 16% 18%)'};
  return (
    <div style={{position: 'absolute', left: 90, top: 250 - (1 - drop) * 420 - out * 620, width: 290, height: 380, transformOrigin: '145px -200px', rotate: `${rot}deg`, perspective: 1200}}>
      <div style={{position: 'absolute', left: 142, top: -420, width: 6, height: 470, background: ink}} />
      <div style={{position: 'absolute', left: 0, top: 36, width: 290, height: 320, transformStyle: 'preserve-3d', transform: `rotateY(${flip}deg)`}}>
        <div style={{...face, background: colors.orange}}>
          <div style={{position: 'absolute', left: 127, top: 26, width: 36, height: 36, borderRadius: 18, background: colors.lilacMist, border: `5px solid ${ink}`, boxSizing: 'border-box'}} />
          <div style={{position: 'relative', fontFamily: fonts.title, fontSize: 110, lineHeight: 1, color: ink, whiteSpace: 'nowrap'}}>
            $$$
            <div style={{position: 'absolute', left: -16, top: '44%', height: 20, width: `${cross * 122}%`, borderRadius: 99, background: colors.lilacMist, border: `5px solid ${ink}`, rotate: '-6deg', boxSizing: 'border-box'}} />
          </div>
        </div>
        <div style={{...face, background: colors.lime, transform: 'rotateY(180deg)'}}>
          <div style={{position: 'absolute', left: 127, top: 26, width: 36, height: 36, borderRadius: 18, background: colors.lilacMist, border: `5px solid ${ink}`, boxSizing: 'border-box'}} />
          <div style={{fontFamily: fonts.title, fontSize: 110, lineHeight: 1, color: ink}}>FREE</div>
        </div>
      </div>
    </div>
  );
};

// Row 4: the back of their hand on the big phone, drawn behind the cuff of their sleeve so their wrist goes into it (2026-11-22).
// Its px are the px of the page while they stands at 728, 1090, size 0.48, arm at -4 degrees (the fingers are in BigPhone).
const GRAB = 0.99; // the hand closes on the phone when the phone has arrived
const GrabHand: React.FC = () => (
  <svg width={1206} height={1400} viewBox="0 0 1206 1400" style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
    <g transform={`rotate(4 334 1300) translate(603 985) scale(${1 / (K * 0.48)}) translate(-728 -1092)`}>
      <path d="M520 908 L546 908 C572 906 586 942 587 990 C588 1036 584 1064 576 1088 C569 1106 563 1118 562 1156 L533 1156 C533 1143 524 1136 520 1126 C515 1112 506 1092 504 1056 Z" fill="#F6DCCB" stroke="#4A1163" strokeWidth={5} strokeLinejoin="round" />
      <path d="M528 1134 C538 1140 552 1138 560 1128 L560 1156 L535 1156 C535 1146 533 1140 528 1134 Z" fill="#E9BBA6" opacity={0.75} />
      <path d="M574 985 C576 1030 573 1058 565 1082" fill="none" stroke="#E9BBA6" strokeWidth={7} strokeLinecap="round" />
    </g>
  </svg>
);

// Row 4: the big phone with their own recording.
const BigPhone: React.FC<{t: number; k: number; from: {x: number; y: number; w: number; h: number}; trimStart: number}> = ({t, k, from, trimStart}) => {
  const {fps} = useVideoConfig();
  const W = mix(from.w, 418, k);
  const X = mix(from.x, 70, k);
  const Y = mix(from.y, 262, k) + Math.sin(k * Math.PI) * -30;
  const H = W * 2.1;
  const turn = t < 8 ? (k < 0.5 ? k * 180 : 180 + k * 180) : k > 0.5 ? 0 : 0;
  const isBack = t < 8 && k < 0.5;
  const fr = ramp(t, 7.1, 7.28) * (1 - ramp(t, 7.7, 7.85));
  const innerW = 430 - 2 * 8.6;
  const off = ramp(t, 9.0, 9.12);
  const z = W / 430;
  return (
    <div style={{position: 'absolute', left: X, top: Y, width: W, height: H, perspective: 1600}}>
      <div style={{position: 'absolute', left: 0, top: 0, width: 430, height: 430 * 2.1, transformOrigin: '0 0', transform: `scale(${z})`}}>
        <div style={{position: 'absolute', inset: 0, transform: `perspective(1600px) rotateY(${turn}deg)`}}>
          <ChromePhone w={430} h={903} back={isBack}>
            <div style={{position: 'absolute', inset: 0, background: '#FDFDFD'}}>
              <div style={{position: 'absolute', left: 0, right: 0, top: 46, height: 900}}>
                <Video src={staticFile(DIR + 'saved_phone_v01.mp4')} trimBefore={Math.max(0, Math.round((trimStart - 6.05) * fps))} muted style={{position: 'absolute', left: 0, top: 0, width: innerW, height: (innerW * 1614) / 804}} />
                <div style={{position: 'absolute', left: innerW / 2 - 46, top: 4, width: 92, height: 36, borderRadius: 12, border: `5px solid ${colors.orange}`, clipPath: `inset(-6px ${(1 - ramp(t, 7.1, 7.28)) * 100}% -6px -6px)`, opacity: fr > 0 ? Math.min(1, fr * 3) : 0}} />
              </div>
              <div style={{position: 'absolute', left: '36%', top: 14, width: '28%', height: 22, borderRadius: 20, background: '#150A30'}} />
              <AbsoluteFill style={{background: '#150A30', opacity: off}} />
            </div>
          </ChromePhone>
        </div>
      </div>
      {/* their fingers on its right edge (the back of their hand and their wrist are in GrabHand, behind the cuff of their sleeve) */}
      {k > GRAB ? (
        <svg width={120} height={260} viewBox="0 0 120 260" style={{position: 'absolute', left: 364, top: 636, overflow: 'visible'}}>
          {[0, 1, 2, 3].map((i) => (
            <g key={i} transform={`rotate(${-8 + i * 5} 90 ${30 + i * 46})`}>
              <rect x={[34, 26, 28, 40][i]} y={8 + i * 46} width={80} height={42} rx={21} fill="#F6DCCB" stroke="#4A1163" strokeWidth={5} />
              <ellipse cx={[50, 42, 44, 56][i]} cy={28 + i * 46} rx={9} ry={11} fill={colors.lilacNew} stroke="#4A1163" strokeWidth={3.5} />
            </g>
          ))}
        </svg>
      ) : null}
    </div>
  );
};

// Rows 4 and 5: the saved reels drop into a leaning pile that gets grey, dusty and covered in webs.
// At the end of row 5 a gust blows the webs, the spider and the dust off the pile, up and out on the left (GUST seconds).
const PILE = [0, 1, 2, 3, 4, 5, 6];
const GUST = {from: 11.5, to: 11.9};
// a dark purple edge, so the white webs read on the light lilac chrome
const WEB_EDGE = `drop-shadow(0 0 1.5px ${ink})`;
const gustK = (t: number, late = 0) => ramp(t, GUST.from + 0.09 + late, GUST.to + late, (v) => v * v);
const Blown: React.FC<{t: number; ox: number; oy: number; late?: number; children: React.ReactNode}> = ({t, ox, oy, late = 0, children}) => {
  if (t < GUST.from) return <>{children}</>;
  // a short pull to the right first (the web stretches), then it tears off; 2 fainter copies trail behind it
  const pull = Math.sin(lim((t - GUST.from) / 0.2) * Math.PI);
  return (
    <>
      {[0.1, 0.05, 0].map((lag) => {
        const k = gustK(t, late + lag);
        if (k >= 1 || (lag > 0 && gustK(t, late) < 0.06)) return null;
        return (
          <div key={lag} style={{position: 'absolute', inset: 0, opacity: (lag === 0 ? 1 : 0.5 - lag * 3) * (1 - ramp(k, 0.86, 1)), transformOrigin: `${ox}px ${oy}px`, transform: `translate(${pull * 22 - k * 640}px, ${-Math.sin(k * 1.2) * 560}px) rotate(${pull * 3 - k * 48}deg) skewX(${pull * 5 + Math.sin(k * Math.PI) * 18}deg) scale(${1 + pull * 0.07 + k * 0.45}, ${1 - pull * 0.04 - k * 0.2})`}}>
            {children}
          </div>
        );
      })}
    </>
  );
};
// The gust itself: white wind lines that sweep over the pile to the left, one of them with a curl.
const Wind: React.FC<{t: number}> = ({t}) => {
  const lines: [string, number, number, number][] = [
    ['M560 1010 C430 985 300 1030 170 985 C90 958 20 880 -90 800', 0, 11, 0.5],
    ['M540 930 C420 905 330 950 220 915 C110 880 50 800 -80 690', 0.05, 8, 0.45],
    ['M520 850 C420 830 340 872 250 846 C165 820 178 744 236 752 C284 760 268 822 206 812 C110 796 40 720 -80 590', 0.02, 9, 0.4],
    ['M500 775 C400 755 320 790 230 755 C130 716 60 640 -80 500', 0.08, 7, 0.45],
  ];
  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0, overflow: 'visible', filter: 'drop-shadow(0 0 2px rgba(69,39,133,0.85)) drop-shadow(0 2px 6px rgba(69,39,133,0.6))'}}>
      {lines.map(([d, late, w, len], i) => {
        const k = ramp(t, GUST.from + 0.04 + late, GUST.to + 0.02 + late, (v) => v);
        if (k <= 0 || k >= 1) return null;
        return <path key={i} d={d} fill="none" stroke="#FFFFFF" strokeOpacity={0.9} strokeWidth={w} strokeLinecap="round" pathLength={1} strokeDasharray={`${len} 3`} strokeDashoffset={mix(len, -1, k)} />;
      })}
    </svg>
  );
};
const Pile: React.FC<{t: number}> = ({t}) => {
  const grey = ramp(t, 9.3, 11.6, (v) => v);
  const zoom = 1 + 0.08 * ramp(t, 9.0, 12.0, (v) => v);
  const away = ramp(t, 12.05, 12.38, eIn);
  const gx = [0, 268.5, 537];
  return (
    <div style={{position: 'absolute', inset: 0, transformOrigin: '265px 1000px', transform: `translate(${-away * 260 - 40}px, ${-away * 1500}px) rotate(${-away * 24}deg) scale(${zoom})`}}>
      {/* the little glass shelf the pile stands on */}
      <div style={{position: 'absolute', left: 112, top: 1062, width: 320, height: 44, ...glassM(22, 0.8), scale: String(Math.max(0.001, pop(t, 9.0, 0.36))), boxShadow: '0 16px 34px rgba(30,13,66,0.5), inset 0 2px 0 rgba(255,255,255,0.9)'}} />
      <div style={{position: 'absolute', inset: 0, filter: `grayscale(${grey * 0.92}) brightness(${1 - grey * 0.14})`}}>
        {PILE.map((i) => {
          const at = 8.46 + i * 0.07;
          const k = ramp(t, at, at + 0.24, eIn);
          if (t < at) return null;
          const last = i === PILE.length - 1;
          const settle = t > at + 0.24 ? Math.sin((t - at - 0.24) * 22) * 8 * Math.exp(-(t - at - 0.24) * 9) : 0;
          const tx = 285 + (random(`px${i}`) - 0.5) * 70 + (i - 3) * 5;
          const ty = 968 - i * 15;
          const sx = 85 + gx[i % 3] * 0.514 + 66;
          const sy = 470 + Math.floor(i / 3) * 180;
          const w = mix(132, 178, k);
          const h = w * 1.3;
          const rot = mix(0, (random(`pr${i}`) - 0.5) * 26 + (last ? 4 : 0), k);
          return (
            <div key={i} style={{position: 'absolute', left: mix(sx, tx, k) - w / 2, top: mix(sy, ty, k) - h / 2 - settle - Math.sin(k * Math.PI) * 70, rotate: `${rot}deg`, zIndex: i}}>
              {last ? (
                <Img src={staticFile(DIR + 'own_media_sorter_v01.jpg')} style={{width: w, height: h, objectFit: 'cover', objectPosition: '50% 40%', borderRadius: 14, boxShadow: '0 6px 16px rgba(30,13,66,0.5)', border: '4px solid #FFFFFF', boxSizing: 'border-box'}} />
              ) : (
                <div style={{border: '4px solid #FFFFFF', borderRadius: 16}}>
                  <GridTile src={DIR + 'saved_phone_last_v01.jpg'} bw={804} x={gx[i % 3]} y={300 + Math.floor(i / 3) * 358} w={264} h={343} tw={w - 8} th={h - 8} />
                </div>
              )}
            </div>
          );
        })}
      </div>
      {/* dust */}
      {grey > 0.1 && t < GUST.to + 0.08
        ? Array.from({length: 34}).map((_, i) => (
            <div key={i} style={{position: 'absolute', left: 150 + random(`dx${i}`) * 290, top: 740 + random(`dy${i}`) * 290 + Math.sin(t * 1.4 + i) * 6, translate: `${-gustK(t, random(`dg${i}`) * 0.06) * 700}px ${-gustK(t, random(`dg${i}`) * 0.06) * (180 + random(`dh${i}`) * 320)}px`, width: 5 + random(`ds${i}`) * 9, height: 5 + random(`ds${i}`) * 9, borderRadius: 20, background: '#E9E3F2', boxShadow: '0 0 4px rgba(69,39,133,0.8)', opacity: 0.75 * lim(grey * 1.6 - random(`do${i}`) * 0.7)}} />
          ))
        : null}
      {t >= 9.2 && t < GUST.to + 0.12 ? (
        <Blown t={t} ox={330} oy={960}>
          <div style={{position: 'absolute', inset: 0, transformOrigin: '150px 830px', transform: 'translateY(-70px) scale(0.62)', filter: WEB_EDGE}}>
            <Seq at={9.2} t={t}>
              <Freeze frame={Math.round((GUST.from - 9.2) * FPS)} active={t >= GUST.from}>
                <SpiderWeb src="" trimStart={0} cutout="" nextSrc="" nextTrimStart={0} face={[]} text="" images={[]} still="" label="150,830,560" />
              </Freeze>
            </Seq>
          </div>
        </Blown>
      ) : null}
      {/* the second web, on "ever": drawn faster, so it is there before the gust (no second spider) */}
      {t >= 11.1 && t < GUST.to + 0.12 ? (
        <Blown t={t} ox={330} oy={900} late={0.03}>
          <div style={{position: 'absolute', inset: 0, transformOrigin: '440px 840px', transform: 'translate(-30px, -50px) scale(-0.46, 0.46)', filter: WEB_EDGE}}>
            <Seq at={11.1} t={t}>
              <Freeze frame={Math.min(27, Math.round((t - 11.1) * FPS * 2.2))}>
                <SpiderWeb src="" trimStart={0} cutout="" nextSrc="" nextTrimStart={0} face={[]} text="" images={[]} still="" label="440,840,520" />
              </Freeze>
            </Seq>
          </div>
        </Blown>
      ) : null}
      {t >= GUST.from && t < GUST.to + 0.15 ? <Wind t={t} /> : null}
    </div>
  );
};
// Plays a library effect inside the scene, starting at scene time `at`, whatever part of the scene the item shows.
export const Seq: React.FC<{at: number; t: number; dur?: number; children: React.ReactNode}> = ({at, t, dur = 30, children}) => {
  const frame = useCurrentFrame();
  const from = frame - Math.round((t - at) * FPS);
  return (
    <Sequence from={from} durationInFrames={Math.round(dur * FPS)} layout="none">
      {children}
    </Sequence>
  );
};
const Calendar: React.FC<{t: number}> = ({t}) => {
  const months = ['JAN', 'APR', 'AUG', 'NOV'];
  const ats = [9.05, 9.75, 10.35, 10.95];
  const inn = pop(t, 9.0, 0.4);
  const away = ramp(t, 12.05, 12.35, eIn);
  const cur = ats.filter((a) => t >= a).length - 1;
  const page = (m: string, flip: number) => (
    <div style={{position: 'absolute', inset: 0, borderRadius: 26, background: '#FFFFFF', border: `4px solid ${ink}`, boxSizing: 'border-box', overflow: 'hidden', transformOrigin: '50% 0%', transform: `perspective(900px) rotateX(${flip}deg)`, backfaceVisibility: 'hidden', boxShadow: '0 14px 30px rgba(69,39,133,0.35)'}}>
      <div style={{height: 58, background: colors.lime, borderBottom: `4px solid ${ink}`}} />
      <div style={{textAlign: 'center', fontFamily: fonts.label, fontSize: 60, letterSpacing: 1, color: ink, marginTop: 12}}>{m}</div>
      <div style={{display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 9, padding: '8px 26px'}}>
        {Array.from({length: 18}).map((_, i) => (
          <div key={i} style={{height: 22, borderRadius: 7, background: (i * 7 + m.length) % 5 === 0 ? colors.lilacNew : colors.lightLilacNew}} />
        ))}
      </div>
    </div>
  );
  return (
    <div style={{position: 'absolute', left: 100, top: 360, width: 330, height: 300, scale: inn, translate: `${-away * 300}px ${-away * 1400}px`, rotate: '-4deg'}}>
      {cur < 3 ? page(months[Math.min(3, cur + 1)], 0) : page('NOV', 0)}
      {cur >= 0 && cur < 3 ? page(months[cur], ramp(t, ats[cur + 1] - 0.22, ats[cur + 1], eIn) * 92) : null}
      {[70, 130, 200, 260].map((x) => (
        <div key={x} style={{position: 'absolute', left: x, top: -16, width: 12, height: 40, borderRadius: 8, background: colors.lilacNew, border: `3px solid ${ink}`}} />
      ))}
    </div>
  );
};

// Rows 6 and 7: Claude, Apify and Instagram, their cables and the light that runs through.
const Connect: React.FC<{t: number; pr: {x: number; y: number; w: number; h: number}}> = ({t, pr}) => {
  const S = 220;
  const src = {x: pr.x + pr.w / 2, y: pr.y + pr.h * 0.3};
  const cl = {x: 78, y: 290};
  const ig = {x: 782, y: 290};
  const ap = {x: 430, y: 290};
  const fly = (at: number, to: {x: number; y: number}) => {
    const k = ramp(t, at, at + 0.5, eOut);
    const back = ramp(t, 17.06, 17.24, eIn);
    const cx = mix(mix(src.x, to.x + S / 2, k), src.x, back);
    const cy = mix(mix(src.y, to.y + S / 2, k) - Math.sin(k * Math.PI) * 90, src.y, back);
    return {left: cx - S / 2, top: cy - S / 2 + Math.sin(t * 2 + to.x) * 5 * (1 - back), scale: String(Math.max(0.001, pop(t, at, 0.5) * (1 - back * 0.86))), opacity: t < at || back > 0.97 ? 0 : 1};
  };
  const flip = (at: number) => ramp(t, at, at + 0.34, eIO);
  const tile = (at: number, showAt: number, to: {x: number; y: number}, icon: React.ReactNode, name: string) => {
    const f = flip(showAt);
    return (
      <div style={{position: 'absolute', width: S, height: S, ...fly(at, to)}}>
        <div style={{position: 'absolute', inset: 0, transform: `perspective(900px) rotateY(${(f < 0.5 ? f : 1 - f) * 180}deg)`}}>
          {/* a thin dark purple edge, so the empty glass tile reads on the light lilac chrome */}
          {f < 0.5 ? <div style={{position: 'absolute', inset: 0, ...glassM(54, 0.62), boxShadow: '0 0 0 3px rgba(69,39,133,0.6), 0 18px 44px rgba(69,39,133,0.3), inset 0 1.5px 0 rgba(255,255,255,0.8)'}} /> : icon}
        </div>
        <div style={{position: 'absolute', left: -40, right: -40, top: S + 12, textAlign: 'center', opacity: ramp(f, 0.6, 1)}}>
          <span style={{display: 'inline-block', padding: '6px 22px 8px', borderRadius: 99, background: 'rgba(255,255,255,0.92)', fontFamily: '"Noto Sans"', fontWeight: 700, fontSize: 36, color: ink, whiteSpace: 'nowrap'}}>{name}</span>
        </div>
      </div>
    );
  };
  // cables: they hang, then reach for each other, then plug into the tile in the middle
  const reach = ramp(t, 14.0, 15.6, eIO);
  const plug = ramp(t, 16.72, 16.86, eOut);
  const cabOn = ramp(t, 13.9, 14.2) * (1 - ramp(t, 17.1, 17.18));
  const wob = Math.sin(t * 5) * 8 * (1 - plug);
  const la = {x: cl.x + S - 12, y: cl.y + S * 0.5};
  const ra = {x: ig.x + 12, y: ig.y + S * 0.5};
  const lt = {x: mix(mix(la.x + 36, 470, reach), ap.x + 6, plug), y: mix(mix(la.y + 230, la.y + 30 + wob, reach), la.y, plug)};
  const rt = {x: mix(mix(ra.x - 36, 610, reach), ap.x + S - 6, plug), y: mix(mix(ra.y + 230, ra.y + 30 - wob, reach), ra.y, plug)};
  const sag = mix(120, 46, plug);
  const curve = (a: {x: number; y: number}, b: {x: number; y: number}) => `M${a.x} ${a.y} Q${(a.x + b.x) / 2} ${Math.max(a.y, b.y) + sag} ${b.x} ${b.y}`;
  const onCurve = (a: {x: number; y: number}, b: {x: number; y: number}, q: number) => {
    const c = {x: (a.x + b.x) / 2, y: Math.max(a.y, b.y) + sag};
    return {x: (1 - q) * (1 - q) * a.x + 2 * (1 - q) * q * c.x + q * q * b.x, y: (1 - q) * (1 - q) * a.y + 2 * (1 - q) * q * c.y + q * q * b.y};
  };
  const run = ramp(t, 16.84, 17.06, (v) => v);
  const light = run > 0 && run < 1 ? (run < 0.5 ? onCurve(ra, rt, run * 2) : onCurve(lt, la, run * 2 - 1)) : null;
  const plugHead = (p: {x: number; y: number}, dir: number) => (
    <g transform={`translate(${p.x} ${p.y})`}>
      <rect x={dir > 0 ? -34 : 0} y={-19} width={34} height={38} rx={10} fill={colors.lightLilacNew} stroke={ink} strokeWidth={5} />
      <rect x={dir > 0 ? 0 : -18} y={-12} width={18} height={7} rx={2} fill="#FFFFFF" stroke={ink} strokeWidth={3} />
      <rect x={dir > 0 ? 0 : -18} y={5} width={18} height={7} rx={2} fill="#FFFFFF" stroke={ink} strokeWidth={3} />
    </g>
  );
  const pieces = [
    {d: APIFY.green, c: '#20A34E', at: 16.4, r: -200},
    {d: APIFY.blue, c: '#246DFF', at: 16.5, r: 180},
    {d: APIFY.orange, c: '#F86606', at: 16.6, r: 240},
  ];
  const tileP = pop(t, 16.7, 0.3);
  const back = ramp(t, 17.06, 17.24, eIn);
  return (
    <>
      <svg width={1080} height={1200} style={{position: 'absolute', inset: 0, overflow: 'visible', opacity: cabOn}}>
        {[[la, lt, 1], [ra, rt, -1]].map(([a, b, dir], i) => (
          <React.Fragment key={i}>
            <path d={curve(a as typeof la, b as typeof la)} fill="none" stroke={ink} strokeWidth={20} strokeLinecap="round" />
            <path d={curve(a as typeof la, b as typeof la)} fill="none" stroke={plug >= 1 ? colors.lime : colors.lilacNew} strokeWidth={11} strokeLinecap="round" />
            {plug < 1 ? plugHead(b as typeof la, dir as number) : null}
          </React.Fragment>
        ))}
        {light ? <circle cx={light.x} cy={light.y} r={20} fill="#FFFFFF" style={{filter: `drop-shadow(0 0 16px ${colors.orange})`}} /> : null}
      </svg>
      {tile(13.0, 14.5, cl, <ClaudeIcon size={S} turn={Math.sin(t) * 10} />, 'Claude')}
      {tile(13.3, 15.2, ig, <InstaIcon size={S} />, 'Instagram')}
      {/* the Apify logo snaps together in the gap */}
      {t >= 16.35 ? (
        <div style={{position: 'absolute', left: mix(ap.x, src.x - S / 2, back), top: mix(ap.y, src.y - S / 2, back), width: S, height: S, scale: 1 - back * 0.86, opacity: back > 0.97 ? 0 : 1}}>
          <div style={{position: 'absolute', inset: 0, borderRadius: 54, background: '#FBFBFB', border: '5px solid #E6E3EC', boxSizing: 'border-box', overflow: 'hidden', scale: tileP, boxShadow: '0 16px 40px rgba(69,39,133,0.45)'}}>
            <Sheen p={ramp(t, 16.8, 17.1, (v) => v)} />
          </div>
          <svg width={S * 0.62} height={S * 0.62} viewBox="0 0 512 512" style={{position: 'absolute', left: S * 0.19, top: S * 0.19, overflow: 'visible'}}>
            {pieces.map((p, i) => {
              const k = ramp(t, p.at, p.at + 0.2, eOut);
              if (t < p.at) return null;
              const z = 512 / (S * 0.62);
              const dx = (src.x - (ap.x + S / 2)) * z * (1 - k);
              const dy = (src.y - (ap.y + S / 2)) * z * (1 - k) - Math.sin(k * Math.PI) * 160;
              return <path key={i} d={p.d} fill={p.c} transform={`translate(${dx} ${dy}) rotate(${p.r * (1 - k)} 256 256)`} />;
            })}
          </svg>
          {t >= 16.8 ? (
            <div style={{position: 'absolute', left: -60, right: -60, top: S + 10, textAlign: 'center', scale: pop(t, 16.8, 0.3)}}>
              <span style={{display: 'inline-block', padding: '6px 28px 4px', borderRadius: 99, background: '#FFFFFF', fontFamily: 'Poppins', fontWeight: 800, fontSize: 64, lineHeight: 1.2, color: '#111111', boxShadow: '0 8px 24px rgba(69,39,133,0.4)'}}>Apify</span>
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );
};
