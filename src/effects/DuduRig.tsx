import React from 'react';
import {AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors} from '../brand';
import {ItemStartContext} from '../lookContext';
import {EffectProps} from './common';

// Dudu, the user's avatar (2026-11-22, first built for the video "Reel Analysis"): the doll sheets of 19 Nov cut into
// layers with code (projects/261122_Reel_Analysis/build/montage/rig1.mjs and rig2.mjs), all skin in one fair tone.
// Layers: head, 6 eye patches, 12 mouths, torso, an arm in two pieces (shoulder and elbow turn), an arm on the hip and
// 4 whole poses (point, peace, jump, kiss). They has their legs too (build/montage/rig3.mjs: the legs layer, and the point,
// peace and kiss poses down to the shoes, pose_*_full.png). Files: public/media/dudu_avatar (positions in layers.json, copied below).
// Their phone is a separate layer in lilac chrome, held in the hand, seen from the back or from the front.

export const ink = colors.darkPurple;
export const SKIN = '#F6DCCB';
export const SKIN2 = '#E9BBA6';
export const LINE = '#4A1163';
const DIR = 'media/dudu_avatar/';
const L: Record<string, [number, number, number, number]> = {
  head: [55, 58, 876, 987],
  torso: [376, 971, 448, 659],
  arm_hip: [667, 1025, 368, 494],
  arm_fore: [62, 820, 315, 560],
  arm_upper: [270, 1020, 189, 360],
  legs: [228, 1352, 786, 1423],
  pose_point: [13, 35, 1057, 2713],
  pose_peace: [29, 31, 963, 2729],
  pose_jump: [19, 110, 1179, 2568],
  pose_kiss: [16, 46, 933, 2716],
};
// Face patches, in px of the head drawing.
const EYES: [number, number, number, number] = [228, 408, 530, 262];
const LOOK: [number, number, number, number] = [228, 500, 530, 172]; // eyes only, their own brows stay
const MOUTH: [number, number, number, number] = [372, 712, 248, 164];
export type Eyes = 'open' | 'smile' | 'laugh' | 'wide' | 'up' | 'look' | 'wink' | 'closed';
export type Mouth = 'M' | 'E' | 'A' | 'O' | 'L' | 'F' | 'smile' | 'laugh' | 'shock' | 'pout' | 'smirk' | 'calm';

// ---------- small maths ----------
export const lim = (x: number) => Math.max(0, Math.min(1, x));
export const eOut = Easing.out(Easing.cubic);
export const eIn = Easing.in(Easing.cubic);
export const eIO = Easing.inOut(Easing.cubic);
export const ramp = (t: number, a: number, b: number, e: (x: number) => number = eOut) => e(lim((t - a) / Math.max(0.001, b - a)));
export const pop = (t: number, at: number, dur = 0.4) => (t < at ? 0 : bounceSettle(lim((t - at) / dur)));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
// A value that moves from key to key: [[time, value], ...]; it arrives on each key, eased.
export const kf = (t: number, keys: [number, number][], e: (x: number) => number = eIO) => {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) return mix(keys[i - 1][1], keys[i][1], e(lim((t - keys[i - 1][0]) / Math.max(0.001, keys[i][0] - keys[i - 1][0]))));
  return keys[keys.length - 1][1];
};
// Local time of the item + the scene time it starts at (trimStart), so one long scene can be cut into several items.
export const useSceneT = (trimStart: number) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return trimStart + frame / fps;
};

// Mouth track: "0:M,0.08:E,0.2:A..." = the mouth shape from that moment on, in seconds of the scene.
export const parseMouth = (s: string): [number, Mouth][] =>
  (s || '')
    .split(',')
    .map((x) => x.split(':'))
    .filter((x) => x.length === 2)
    .map(([a, b]) => [Number(a), b as Mouth]);
export const mouthAt = (track: [number, Mouth][], t: number): Mouth => {
  let m: Mouth = 'M';
  for (const [a, b] of track) {
    if (a > t) break;
    m = b;
  }
  return m;
};
// Blinks every 2.6 to 3.4 s, 0.13 s long.
export const blinkAt = (t: number) => {
  const slot = Math.floor(t / 3);
  const at = slot * 3 + 0.9 + ((slot * 7919) % 10) / 10;
  return t >= at && t < at + 0.13;
};

// ---------- pieces ----------
const Piece: React.FC<{name: string; box: [number, number, number, number]; style?: React.CSSProperties}> = ({name, box, style}) => (
  <Img src={staticFile(`${DIR}${name}.png`)} style={{position: 'absolute', left: box[0], top: box[1], width: box[2], height: box[3], maxWidth: 'none', ...style}} />
);

export const Head: React.FC<{eyes: Eyes; mouth: Mouth}> = ({eyes, mouth}) => (
  <>
    <Piece name="head" box={L.head} />
    {eyes !== 'open' ? <Piece name={`eyes_${eyes}`} box={eyes === 'look' ? LOOK : EYES} /> : null}
    {mouth !== 'M' ? <Piece name={`mouth_${mouth}`} box={MOUTH} /> : null}
  </>
);

// The phone of Dudu: slim lilac chrome, (w, h) in px, back = its back (camera and a little star), else its screen.
export const ChromePhone: React.FC<{w: number; h: number; back?: boolean; border?: number; radius?: number; glow?: number; children?: React.ReactNode; style?: React.CSSProperties}> = ({w, h, back, border, radius, glow = 0, children, style}) => {
  const b = border ?? w * 0.02;
  const r = radius ?? w * 0.1;
  return (
    <div
      style={{
        position: 'absolute',
        width: w,
        height: h,
        borderRadius: r,
        boxSizing: 'border-box',
        padding: b,
        background: `linear-gradient(125deg, #FFFFFF 0%, ${colors.lilacNew} 18%, ${colors.neonPurple} 34%, ${colors.lightLilacNew} 50%, ${colors.lilacNew} 66%, ${ink} 82%, ${colors.lightLilacNew} 100%)`,
        boxShadow: `0 ${w * 0.05}px ${w * 0.16}px rgba(69,39,133,0.5), 0 0 0 ${Math.max(1.5, w * 0.01)}px ${ink}${glow ? `, 0 0 ${80 * glow}px ${30 * glow}px rgba(230,213,250,0.8)` : ''}`,
        ...style,
      }}
    >
      <div style={{position: 'relative', width: '100%', height: '100%', borderRadius: r - b, overflow: 'hidden', background: back ? `linear-gradient(140deg, ${colors.lightLilacNew} 0%, ${colors.lilacNew} 26%, #FFFFFF 40%, ${colors.lilacNew} 52%, #8E62D6 78%, ${colors.lilacNew} 100%)` : colors.lilacMist}}>
        {back ? (
          <>
            <div style={{position: 'absolute', left: '10%', top: '5%', width: '42%', aspectRatio: '1', borderRadius: '30%', background: 'rgba(69,39,133,0.3)', border: `${w * 0.012}px solid rgba(255,255,255,0.7)`, boxSizing: 'border-box'}}>
              {[
                [12, 12],
                [52, 12],
                [12, 52],
              ].map(([x, y], i) => (
                <div key={i} style={{position: 'absolute', left: `${x}%`, top: `${y}%`, width: '36%', height: '36%', borderRadius: '50%', background: `radial-gradient(circle at 35% 30%, #FFFFFF 0%, ${ink} 30%, #1E0F45 100%)`}} />
              ))}
            </div>
            <svg viewBox="0 0 100 100" style={{position: 'absolute', left: '34%', top: '34%', width: '32%'}}>
              <path d="M50 4 C55 36 64 45 96 50 C64 55 55 64 50 96 C45 64 36 55 4 50 C36 45 45 36 50 4Z" fill={colors.lime} stroke={ink} strokeWidth={5} strokeLinejoin="round" />
            </svg>
          </>
        ) : (
          children
        )}
      </div>
    </div>
  );
};

// Their hand around the back of the phone (four fingers with lilac nails), in px of a 316 x 660 phone.
// cuff = the opening of their sleeve in px of this drawing: the wrist is drawn down into it, whatever the angle of the arm
// (it is drawn behind the sleeve), so the hand always joins the sleeve (2026-11-22).
type Pt = [number, number];
const BackHand: React.FC<{cuff: {l: Pt; r: Pt}}> = ({cuff: {l, r}}) => {
  const len = Math.hypot(r[0] - l[0], r[1] - l[1]);
  const u: Pt = [(r[0] - l[0]) / len, (r[1] - l[1]) / len]; // along the opening
  const n: Pt = [u[1], -u[0]]; // out of the sleeve, towards the hand
  const at = (side: number, out: number) => {
    const c = [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2];
    return `${(c[0] + u[0] * side + n[0] * out).toFixed(1)} ${(c[1] + u[1] * side + n[1] * out).toFixed(1)}`;
  };
  const W = 38; // half the wrist
  const heel = lim((parseFloat(at(-W, 4)) - 130) / 40); // no heel of the hand when the arm stands straight under it
  return (
  <svg width={420} height={400} viewBox="0 0 420 400" style={{position: 'absolute', left: -70, top: 320, overflow: 'visible'}}>
    <path d={`M${at(-W, -34)} L${at(-W, 4)} C${at(-W, mix(60, 34, heel))} ${mix(60, 104, heel)} ${mix(352, 386, heel)} ${mix(52, 72, heel)} ${mix(304, 350, heel)} C${mix(45, 46, heel)} ${mix(282, 318, heel)} 40 280 44 240 C48 190 70 160 104 150 L170 150 C230 170 262 240 252 296 C249 322 ${at(W, 34)} ${at(W, 4)} L${at(W, -34)} Z`} fill={SKIN} stroke={LINE} strokeWidth={11} strokeLinejoin="round" />
    <path d={`M70 ${mix(290, 320, heel)} C${mix(80, 86, heel)} ${mix(326, 352, heel)} ${at(-W + 14, 36)} ${at(-W + 14, 8)}`} stroke={SKIN2} strokeWidth={14} fill="none" strokeLinecap="round" />
    <path d={`M${at(-W + 8, -20)} L${at(-W + 8, 14)} Q${at(0, 4)} ${at(W - 8, 14)} L${at(W - 8, -20)} Z`} fill={SKIN2} opacity={0.75} />
    {[0, 1, 2, 3].map((i) => {
      const y = 96 + i * 62;
      const len = [226, 248, 240, 206][i];
      return (
        <g key={i} transform={`rotate(${-13 + i * 3.5} 60 ${y})`}>
          <rect x={48} y={y - 30} width={len} height={62} rx={31} fill={SKIN} stroke={LINE} strokeWidth={10} />
          <path d={`M78 ${y + 14} L${48 + len - 60} ${y + 14}`} stroke={SKIN2} strokeWidth={9} strokeLinecap="round" opacity={0.8} />
          <path d={`M${48 + len * 0.45} ${y - 12} q6 12 0 24`} stroke={SKIN2} strokeWidth={6} fill="none" strokeLinecap="round" />
          <ellipse cx={48 + len - 24} cy={y - 2} rx={19} ry={15} fill={colors.lilacNew} stroke={LINE} strokeWidth={5} />
          <ellipse cx={48 + len - 28} cy={y - 7} rx={7} ry={4} fill="#FFFFFF" opacity={0.9} />
        </g>
      );
    })}
  </svg>
  );
};
// Their thumb and finger tips over the edges of the phone when its screen faces us.
const FrontFingers: React.FC = () => (
  <svg width={440} height={420} viewBox="0 0 440 420" style={{position: 'absolute', left: -62, top: 300, overflow: 'visible'}}>
    {[0, 1, 2, 3].map((i) => (
      <g key={i} transform={`rotate(${10 - i * 4} 60 ${70 + i * 70})`}>
        <rect x={22} y={42 + i * 70} width={[70, 76, 72, 62][i]} height={58} rx={29} fill={SKIN} stroke={LINE} strokeWidth={10} />
        <ellipse cx={[72, 78, 74, 64][i]} cy={70 + i * 70} rx={13} ry={15} fill={colors.lilacNew} stroke={LINE} strokeWidth={5} />
      </g>
    ))}
    <path d="M400 380 C408 330 396 280 372 236 C358 210 322 214 318 246 C314 282 336 300 338 340 C338 370 350 396 372 402 Z" fill={SKIN} stroke={LINE} strokeWidth={11} strokeLinejoin="round" />
    <path d="M384 372 C388 330 378 292 360 258" stroke={SKIN2} strokeWidth={12} fill="none" strokeLinecap="round" />
    <ellipse cx={341} cy={246} rx={15} ry={20} fill={colors.lilacNew} stroke={LINE} strokeWidth={5} transform="rotate(-14 341 246)" />
  </svg>
);

export type Arm = {a: number; b: number};
export type PhoneState = {side: 'back' | 'front'; rot?: number; screen?: React.ReactNode; scale?: number; dx?: number; dy?: number; glow?: number; hide?: boolean; turn?: number; fingers?: number; grab?: React.ReactNode};
// The sleeve without its open hand, cut exactly along the top edge of the cuff (px of the arm_fore drawing).
const CUFF_CLIP = 'polygon(0px 560px, 0px 275px, 110px 275px, 119px 270px, 132px 274px, 149px 274px, 167px 271.6px, 186px 264.6px, 195px 259.5px, 199px 251px, 206px 248px, 315px 248px, 315px 560px)';
// The two ends of the opening of the cuff (px of the body drawing).
const CUFF_L: Pt = [174, 1095];
const CUFF_R: Pt = [266, 1069];
// An arm made of two pieces; the phone (if any) sits in the hand. phone.grab = another hand, drawn behind the cuff of the
// sleeve (px of the body drawing), for a phone that is drawn outside of Dudu: its wrist goes into the sleeve.
const ArmLR: React.FC<{arm: Arm; phone?: PhoneState | null; mirror?: boolean}> = ({arm, phone, mirror}) => {
  const grab = phone?.grab;
  const grip = phone && !phone.hide && !grab;
  const PW = 316;
  const PH = 664;
  const rel = phone ? (phone.rot ?? 0) - arm.a - arm.b : 0;
  const back = grip && phone?.side === 'back'; // the phone and the hand are drawn behind the cuff
  // a point of the sleeve in px of the hand drawing (the phone turns in the hand, so this follows its angle)
  const toHand = (px: number, py: number): Pt => {
    const q = (-rel * Math.PI) / 180;
    const k = 1 / (phone?.scale || 1);
    const dx = (px - 206 - (phone?.dx ?? 0)) * k;
    const dy = (py - 1112 - (phone?.dy ?? 0)) * k;
    return [dx * Math.cos(q) - dy * Math.sin(q) + PW / 2 + 70, dx * Math.sin(q) + dy * Math.cos(q) + PH * 0.84 - 320];
  };
  const held =
    grip && phone ? (
      <div style={{position: 'absolute', left: 206 + (phone.dx ?? 0), top: 1112 + (phone.dy ?? 0), transformOrigin: '0 0', transform: `rotate(${rel}deg) scale(${phone.scale ?? 1})`}}>
        <div style={{position: 'absolute', left: -PW / 2, top: -PH * 0.84, width: PW, height: PH}}>
          {phone.side === 'front' ? <div style={{position: 'absolute', left: PW * 0.2, top: PH * 0.72, width: PW * 0.6, height: PH * 0.2, borderRadius: 70, background: SKIN, border: `11px solid ${LINE}`}} /> : null}
          <div style={{position: 'absolute', left: 0, top: 0, width: PW, height: PH, transform: phone.turn !== undefined ? `perspective(1600px) rotateY(${phone.turn}deg)` : undefined}}>
            <ChromePhone w={PW} h={PH} back={phone.side === 'back'} glow={phone.glow}>
              {phone.screen}
            </ChromePhone>
          </div>
          {phone.side === 'back' ? <BackHand cuff={{l: toHand(...CUFF_L), r: toHand(...CUFF_R)}} /> : <div style={{opacity: phone.fingers ?? 1}}><FrontFingers /></div>}
        </div>
      </div>
    ) : null;
  return (
    <div style={{position: 'absolute', left: 0, top: 0, width: 1206, height: 1, transformOrigin: '603px 0', transform: mirror ? 'scaleX(-1)' : undefined}}>
      <div style={{position: 'absolute', left: 0, top: 0, transformOrigin: '428px 1072px', transform: `rotate(${arm.a}deg)`}}>
        <Piece name="arm_upper" box={L.arm_upper} />
        <div style={{position: 'absolute', left: 0, top: 0, transformOrigin: '334px 1300px', transform: `rotate(${arm.b}deg)`}}>
          {grab}
          {back ? held : null}
          <Piece name="arm_fore" box={L.arm_fore} style={grab || back ? {clipPath: CUFF_CLIP} : grip ? {clipPath: 'polygon(0px 292px, 108px 284px, 214px 270px, 315px 250px, 315px 560px, 0px 560px)'} : undefined} />
          {back ? null : held}
        </div>
      </div>
    </div>
  );
};

export type DuduProps = {
  x: number; // their neck on the page
  y: number;
  s: number; // size (0.6 = head about 525 px wide)
  t: number; // seconds, for the small idle moves
  eyes?: Eyes;
  mouth?: Mouth;
  tilt?: number; // head tilt in degrees
  armL?: Arm;
  armR?: 'hip' | Arm;
  phone?: PhoneState | null;
  squash?: number; // -0.1 .. 0.1
  lean?: number;
  shadow?: boolean;
  idle?: number; // 0 = stands perfectly still (camera moves into their phone)
  armIdle?: number; // 0 = only their left arm stays still (it holds something that does not move with them)
};
// the torso drawing stops in the bare waist, where the legs layer takes over
const TORSO_FADE = 'linear-gradient(180deg, #000 57.4%, transparent 60%)';
export const K = 0.96; // body size compared to the head
export const PHONE = {w: 316, h: 664, grip: 0.84};
// Where their phone is on the page (left, top, width), with no idle movement, for camera moves into it.
// The phone seen from the back: these shifts put the wrist of the hand on the cuff of the sleeve (with armL.b about -25).
export const HOLD = {dx: 66, dy: -148};
export const phoneRect = (d: {x: number; y: number; s: number; armL: Arm; scale?: number; dx?: number; dy?: number}) => {
  const rot = (px: number, py: number, cx: number, cy: number, deg: number) => {
    const r = (deg * Math.PI) / 180;
    return [cx + (px - cx) * Math.cos(r) - (py - cy) * Math.sin(r), cy + (px - cx) * Math.sin(r) + (py - cy) * Math.cos(r)];
  };
  let [hx, hy] = rot(206 + (d.dx ?? 0), 1112 + (d.dy ?? 0), 334, 1300, d.armL.b);
  [hx, hy] = rot(hx, hy, 428, 1072, d.armL.a);
  const k = K * d.s;
  const cx = d.x + (hx - 603) * k;
  const cy = d.y + (hy - 985) * k + 4 * d.s;
  const w = PHONE.w * k * (d.scale ?? 1);
  const h = PHONE.h * k * (d.scale ?? 1);
  return {x: cx - w / 2, y: cy - h * PHONE.grip, w, h};
};
export const Dudu: React.FC<DuduProps> = ({x, y, s, t, eyes = 'open', mouth = 'M', tilt = 0, armL = {a: 0, b: 0}, armR = 'hip', phone, squash = 0, lean = 0, shadow = true, idle = 1, armIdle = 1}) => {
  const bob = Math.sin(t * 2.2) * 5 * idle;
  const ht = tilt + Math.sin(t * 1.3) * 1.2 * idle;
  return (
    <div style={{position: 'absolute', left: x, top: y, width: 0, height: 0, transform: `rotate(${lean}deg) scale(${s * (1 + squash)}, ${s * (1 - squash)})`, transformOrigin: '0 0', filter: shadow ? 'drop-shadow(0 12px 26px rgba(30,12,70,0.45))' : undefined}}>
      {/* head, behind the collar */}
      <div style={{position: 'absolute', left: -500, top: -905 + bob, transformOrigin: '500px 880px', transform: `rotate(${ht}deg)`}}>
        <Head eyes={eyes} mouth={mouth} />
      </div>
      {/* body, in px of the waving figure */}
      <div style={{position: 'absolute', left: -603 * K, top: -985 * K + 4 + bob * 0.4, transformOrigin: '0 0', transform: `scale(${K})`}}>
        {armR === 'hip' ? null : <ArmLR arm={armR} mirror />}
        <Piece name="legs" box={L.legs} />
        <Piece name="torso" box={L.torso} style={{WebkitMaskImage: TORSO_FADE, maskImage: TORSO_FADE}} />
        {armR === 'hip' ? <Piece name="arm_hip" box={L.arm_hip} style={{transformOrigin: '60px 60px', transform: `rotate(${Math.sin(t * 2.2 + 1) * 0.8}deg)`}} /> : null}
        <ArmLR arm={{a: armL.a, b: armL.b + Math.sin(t * 2.2 + 0.6) * 1.4 * idle * armIdle}} phone={phone} />
      </div>
    </div>
  );
};

// One of the 4 whole poses. (x, y) = middle of their belt, w = width of their head area scale; s = size (same scale as Dudu).
export const DuduPose: React.FC<{name: 'point' | 'peace' | 'jump' | 'kiss'; x: number; y: number; s: number; rot?: number; sx?: number; sy?: number; opacity?: number}> = ({name, x, y, s, rot = 0, sx = 1, sy = 1, opacity = 1}) => {
  const b = L[`pose_${name}`];
  // neck of each pose, in px of its cut-out, and its size so the heads match
  const neck: Record<string, [number, number, number]> = {point: [585, 900, 0.98], peace: [480, 920, 0.94], jump: [560, 900, 1.0], kiss: [405, 900, 0.96]};
  const [nx, ny, k] = neck[name];
  return (
    <div style={{position: 'absolute', left: x, top: y, width: 0, height: 0, transform: `rotate(${rot}deg) scale(${s * k * sx}, ${s * k * sy})`, transformOrigin: '0 0', filter: 'drop-shadow(0 12px 26px rgba(30,12,70,0.45))', opacity}}>
      <Img src={staticFile(`${DIR}pose_${name}_full.png`)} style={{position: 'absolute', left: -nx, top: -ny, width: b[2], height: b[3], maxWidth: 'none'}} />
    </div>
  );
};

// Behind the (dark purple) captions of the Dudu rows: a soft light glow, drawn behind Dudu, no box (no desk since 2026-11-22).
export const CaptionShade: React.FC<{opacity?: number; y?: number; w?: number; h?: number}> = ({opacity = 1, y = 1465, w = 1000, h = 320}) => (
  <div style={{position: 'absolute', left: 556 - w / 2, top: y - h / 2, width: w, height: h, opacity, background: 'radial-gradient(ellipse at 50% 50%, rgba(243,237,255,0.92) 0%, rgba(243,237,255,0.8) 34%, rgba(243,237,255,0.3) 56%, rgba(243,237,255,0) 71%)'}} />
);
// Behind the captions over a screen recording: a slim frosted bar, only as high as the caption line.
export const CaptionBar: React.FC<{opacity?: number}> = ({opacity = 1}) => (
  <div style={{position: 'absolute', left: 206, top: 1390, width: 700, height: 150, borderRadius: 75, opacity, background: 'linear-gradient(180deg, rgba(255,255,255,0.97), rgba(230,213,250,0.97))', boxShadow: '0 14px 34px rgba(69,39,133,0.28), inset 0 2px 0 #FFFFFF, inset 0 0 0 2px rgba(197,161,244,0.7)'}} />
);

// ---------- Dudu Presenter (library item) ----------
// Dudu on their own over any video: they springs up, talks (mouth follows the track), blinks and bobs.
// text = mouth track "0:M,0.1:E..." (seconds of the item), label = "x,y,size,phone" (neck place, size, phone 0 or 1).
export const DuduPresenter: React.FC<EffectProps> = ({text, label}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const start = React.useContext(ItemStartContext) ?? 0;
  const t = frame / fps;
  const p = (label || '').split(',').map(Number);
  const [x, y, s, ph] = [540, 1250, 0.6, 0].map((d, i) => (Number.isFinite(p[i]) && label ? p[i] : d));
  const track = React.useMemo(() => parseMouth(text), [text]);
  const inn = pop(t, 0, 0.5);
  const out = interpolate(t, [durationInFrames / fps - 0.3, durationInFrames / fps], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: eIn});
  const abs = start + t;
  return (
    <AbsoluteFill>
      <Dudu x={x} y={y + (1 - inn) * 700 + out * 900} s={s} t={abs} eyes={blinkAt(abs) ? 'closed' : 'open'} mouth={mouthAt(track, t)} armL={ph ? {a: 0, b: -25} : undefined} phone={ph ? {side: 'back', rot: -6, ...HOLD} : null} />
    </AbsoluteFill>
  );
};
