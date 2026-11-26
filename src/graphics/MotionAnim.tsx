import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, Easing, interpolate, random, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, easeOut, fonts} from '../brand';
import {clamp} from '../anim';
import {Sparkle} from '../effects/common';
import {Bit, bitKinds, isBit} from '../bits/Bit';
import {Gallery, galleryKinds, isGallery} from '../galleries';
import {InterfacePiece, interfaceKinds, isInterface} from '../interface';
import {DuduTitle, titleKinds, isDuduTitle} from '../titles';

// Motion animations (2026-10-24): our own Dudu versions of the animation names in Charlie Hills'
// "Claude Motion Physics: 16 premium animations you can clone". Light backgrounds
// only (DESIGN.md: no dark backgrounds). "Line draw" and "Words kinetic" already exist as lineChart and
// kineticLine, so they are not repeated here.
export const motionKinds = [
  'particlesLogo', 'gradientFlow', 'glassTilt', 'globeArcs', 'shapeMorph', 'gridWave', 'cardsShuffle',
  'numberRoll', 'ribbonTwist', 'liquidMerge', 'phoneExplode', 'orbit', 'buttonPress', 'confettiBurst',
] as const;

export const motionAnimSchema = z.object({
  // The second list is the React Bits part of the library (2026-11-11, src/bits).
  // The third list is the Dudu galleries and carousels (2026-11-11, src/galleries): our own; options images, frame, speed, direction.
  // The fourth list is the Dudu interface pieces (2026-11-11, src/interface): our own picker, loading screen and magic machine.
  // The fifth list is the Dudu animated titles (2026-11-11, src/titles): our own; text = the title, | starts a new line; options speed, label.
  kind: z.enum([...motionKinds, ...bitKinds, ...galleryKinds, ...interfaceKinds, ...titleKinds]),
  text: z.string().default('').describe('Label or value, depending on the animation.'),
  transparent: z.boolean().default(false).describe('No background, to place over a video.'),
  y: z.number().default(960).describe('Vertical centre of the animation in px.'),
  scale: z.number().default(1),
  demoLabel: z.string().default(''),
  options: z.string().default('').describe('React Bits animations only: their own settings as JSON, for example {"speed": 2}. "cursor" picks the scripted cursor: none, eight, circle, sweep, hover or visit.'),
});
type P = z.infer<typeof motionAnimSchema>;
type OwnKind = (typeof motionKinds)[number];

const grad = `linear-gradient(135deg, ${colors.sunset}, ${colors.bubblegum} 55%, ${colors.lilac})`;
const S = 820; // drawing box

const useT = () => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  return {frame, fps, t: frame / fps, d: durationInFrames, sec: (s: number) => Math.round(s * fps)};
};

// 1 Particles -> logo: a cloud of dots flies together into the Dudu sparkle.
const ParticlesLogo: React.FC = () => {
  const {frame, t, sec} = useT();
  const p = interpolate(frame, [sec(0.3), sec(1.8)], [0, 1], {...clamp, easing: Easing.bezier(0.22, 1, 0.36, 1)});
  const dots = Array.from({length: 520}).map((_, i) => {
    // target: inside the 4-point sparkle |x|^0.5 + |y|^0.5 <= 1
    let tx = 0;
    let ty = 0;
    for (let k = 0; k < 40; k++) {
      const x = random(`px${i}-${k}`) * 2 - 1;
      const y = random(`py${i}-${k}`) * 2 - 1;
      if (Math.sqrt(Math.abs(x)) + Math.sqrt(Math.abs(y)) <= 1) {
        tx = x;
        ty = y;
        break;
      }
    }
    const a = random(`a${i}`) * Math.PI * 2;
    const r = 300 + random(`r${i}`) * 500;
    const sx = Math.cos(a) * r + Math.sin(t * 2 + i) * 20;
    const sy = Math.sin(a) * r + Math.cos(t * 1.7 + i) * 20;
    const x = sx + (tx * 360 - sx) * p;
    const y = sy + (ty * 360 - sy) * p;
    const c = [colors.sunset, colors.bubblegum, colors.lilac][i % 3];
    return <circle key={i} cx={x} cy={y} r={5 + random(`s${i}`) * 4} fill={c} opacity={0.85} />;
  });
  return (
    <svg width={S} height={S} viewBox={`${-S / 2} ${-S / 2} ${S} ${S}`} style={{overflow: 'visible'}}>
      {dots}
    </svg>
  );
};

// 2 Gradient -> flow: soft colour bands flowing like silk.
const GradientFlow: React.FC = () => {
  const {t} = useT();
  const band = (k: number, c: string) => {
    const pts = Array.from({length: 41}).map((_, i) => {
      const x = (i / 40) * S;
      const y = 300 + k * 70 + Math.sin(i / 6 + t * 1.6 + k * 0.7) * 70 + Math.sin(i / 13 - t) * 40;
      return `${x},${y}`;
    });
    return <polygon key={k} points={`0,${S} ${pts.join(' ')} ${S},${S}`} fill={c} />;
  };
  return (
    <div style={{width: S, height: S, borderRadius: 60, overflow: 'hidden', background: '#FFFFFF', boxShadow: `0 30px 70px ${colors.ink}22`, position: 'relative'}}>
      <svg width={S} height={S} style={{filter: 'blur(26px)'}}>
        {band(0, colors.lilac)}
        {band(1, colors.bubblegum)}
        {band(2, colors.sunset)}
        {band(3, colors.lightLilac)}
      </svg>
      <div style={{position: 'absolute', left: 50, top: 40, fontFamily: fonts.ui, fontWeight: 700, fontSize: 40, color: colors.ink}}>Flow</div>
    </div>
  );
};

// 3 Glass -> tilt: a frosted glass card tilts in 3D with a light sheen sliding over it.
const GlassTilt: React.FC<{text: string}> = ({text}) => {
  const {t} = useT();
  const rx = Math.sin(t * 1.3) * 14;
  const ry = Math.cos(t * 1.1) * 20;
  const sheen = ((t * 0.6) % 1) * 160 - 30;
  return (
    <div style={{position: 'relative', width: S, height: S, perspective: 1600}}>
      <div style={{position: 'absolute', left: 120, top: 180, width: 360, height: 360, borderRadius: '50%', background: colors.bubblegum, filter: 'blur(60px)', opacity: 0.8}} />
      <div style={{position: 'absolute', left: 380, top: 380, width: 340, height: 340, borderRadius: '50%', background: colors.sunset, filter: 'blur(60px)', opacity: 0.8}} />
      <div style={{position: 'absolute', left: 70, top: 230, width: 680, height: 420, borderRadius: 44, background: `linear-gradient(${110 + ry}deg, #FFFFFF66, #FFFFFF22)`, border: '3px solid #FFFFFFAA', backdropFilter: 'blur(24px)', transform: `rotateX(${rx}deg) rotateY(${ry}deg)`, overflow: 'hidden', boxShadow: `0 40px 80px ${colors.ink}33`}}>
        <div style={{position: 'absolute', left: 50, top: 50, width: 90, height: 66, borderRadius: 14, background: colors.sunset, opacity: 0.9}} />
        <div style={{position: 'absolute', left: 50, bottom: 50, fontFamily: fonts.ui, fontWeight: 700, fontSize: 48, color: colors.ink, letterSpacing: 4}}>{text || 'dudu.exe'}</div>
        <div style={{position: 'absolute', right: 50, top: 50}}>
          <Sparkle size={70} color={colors.ink} />
        </div>
        <div style={{position: 'absolute', top: -100, left: `${sheen}%`, width: 120, height: 700, background: 'linear-gradient(90deg, transparent, #FFFFFFAA, transparent)', transform: 'rotate(20deg)'}} />
      </div>
    </div>
  );
};

// 4 Globe -> arcs: a dotted globe spins and arcs draw between places.
const GlobeArcs: React.FC = () => {
  const {t, frame, sec} = useT();
  const R = 340;
  const rot = t * 0.6;
  const dots: React.ReactNode[] = [];
  for (let la = -80; la <= 80; la += 8)
    for (let lo = 0; lo < 360; lo += 8) {
      const land = Math.sin((lo * Math.PI) / 50) + Math.cos((la * Math.PI) / 40) * 0.8 + Math.sin(((lo + la) * Math.PI) / 70) > 0.9;
      if (!land) continue;
      const a = (lo * Math.PI) / 180 + rot;
      const b = (la * Math.PI) / 180;
      const z = Math.cos(b) * Math.cos(a);
      if (z < 0) continue;
      dots.push(<circle key={`${la}-${lo}`} cx={R * Math.cos(b) * Math.sin(a)} cy={-R * Math.sin(b)} r={4 + z * 3} fill={colors.lilac} opacity={0.4 + z * 0.6} />);
    }
  const arc = (k: number, x1: number, y1: number, x2: number, y2: number, at: number) => {
    const p = interpolate(frame, [sec(at), sec(at + 0.8)], [0, 1], {...clamp, easing: easeOut});
    const len = 900;
    return (
      <g key={k}>
        <path d={`M${x1} ${y1} Q ${(x1 + x2) / 2} ${Math.min(y1, y2) - 220} ${x2} ${y2}`} stroke={colors.sunset} strokeWidth={6} fill="none" strokeDasharray={len} strokeDashoffset={len * (1 - p)} strokeLinecap="round" />
        <circle cx={x1} cy={y1} r={12} fill={colors.sunset} opacity={p > 0 ? 1 : 0} />
        <circle cx={x2} cy={y2} r={12} fill={colors.bubblegum} opacity={p > 0.95 ? 1 : 0} />
      </g>
    );
  };
  return (
    <svg width={S} height={S} viewBox={`${-S / 2} ${-S / 2} ${S} ${S}`} style={{overflow: 'visible'}}>
      <circle r={R} fill="#FFFFFF" stroke={colors.lightLilac} strokeWidth={4} />
      {dots}
      {arc(0, -200, 40, 150, -120, 0.4)}
      {arc(1, -60, 180, 220, 60, 1.0)}
      {arc(2, -240, -100, 40, -260, 1.6)}
    </svg>
  );
};

// blob path with n points, radius wobbling over time
const blob = (cx: number, cy: number, r: number, t: number, seed: string, amp = 0.18, n = 8) => {
  const pts = Array.from({length: n}).map((_, i) => {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (1 + amp * Math.sin(t * 1.8 + random(`${seed}${i}`) * 6) + amp * 0.6 * Math.sin(t * 1.1 + i * 2));
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
  });
  let d = '';
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    if (i === 0) d += `M${p1[0]} ${p1[1]} `;
    d += `C${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]} ${p2[1]} `;
  }
  return d + 'Z';
};

// 6 Shape -> morph: a soft blob keeps changing shape and bounces.
const ShapeMorph: React.FC = () => {
  const {t} = useT();
  const hop = Math.abs(Math.sin(t * 2.2)) * 40;
  return (
    <svg width={S} height={S}>
      <defs>
        <linearGradient id="mg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={colors.sunset} />
          <stop offset="0.6" stopColor={colors.bubblegum} />
          <stop offset="1" stopColor={colors.lilac} />
        </linearGradient>
      </defs>
      <ellipse cx={S / 2} cy={680} rx={170 - hop} ry={22} fill={colors.ink} opacity={0.12} />
      <path d={blob(S / 2, 400 - hop, 210, t, 'm', 0.22, 7)} fill="url(#mg)" />
    </svg>
  );
};

// 7 Grid -> wave: a grid of dots in perspective with a wave rolling through.
const GridWave: React.FC = () => {
  const {t} = useT();
  const dots: React.ReactNode[] = [];
  for (let r = 0; r < 18; r++)
    for (let c = 0; c < 24; c++) {
      const x = (c - 11.5) * 34;
      const zd = r * 34;
      const h = Math.sin(c / 3 + t * 3 - r / 4) * 40 + Math.sin(r / 2 + t * 2) * 20;
      const k = 900 / (900 + zd);
      dots.push(<circle key={`${r}-${c}`} cx={S / 2 + x * k * 1.4} cy={560 - zd * 0.9 * k - h * k} r={6 * k} fill={c % 3 === 0 ? colors.bubblegum : colors.lilac} opacity={0.4 + 0.6 * k} />);
    }
  return <svg width={S} height={S}>{dots}</svg>;
};

// 8 Cards -> shuffle: a stack of cards; the back card swoops to the front, over and over.
const CardsShuffle: React.FC = () => {
  const {t} = useT();
  const cycle = 0.9;
  const step = Math.floor(t / cycle);
  const p = Easing.bezier(0.65, 0, 0.35, 1)((t % cycle) / cycle);
  const fills = [grad, colors.ink, colors.lightLilac];
  return (
    <div style={{position: 'relative', width: S, height: S}}>
      {[0, 1, 2].map((i) => {
        // order 0 = front
        const order = (i + step) % 3;
        const moving = order === 2;
        const pos = moving ? 2 - 2 * p : order + p;
        const lift = moving ? Math.sin(p * Math.PI) * -260 : 0;
        return (
          <div key={i} style={{position: 'absolute', left: 160 + pos * 50, top: 260 + pos * -40 + lift, width: 500, height: 310, borderRadius: 36, background: fills[i], transform: `rotate(${-6 + pos * 6}deg)`, zIndex: moving && p > 0.5 ? 10 : 5 - Math.round(pos), boxShadow: `0 24px 50px ${colors.ink}33`, border: '3px solid #FFFFFF'}}>
            <div style={{position: 'absolute', left: 40, top: 40, width: 80, height: 56, borderRadius: 12, background: '#FFFFFFAA'}} />
            <div style={{position: 'absolute', left: 40, bottom: 36, fontFamily: fonts.ui, fontWeight: 700, fontSize: 34, color: i === 2 ? colors.ink : '#FFFFFF'}}>{['idea', 'prompt', 'result'][i]}</div>
          </div>
        );
      })}
    </div>
  );
};

// 9 Number -> roll: digits roll like a slot machine to the value; bars grow underneath.
const NumberRoll: React.FC<{text: string}> = ({text}) => {
  const {frame, sec} = useT();
  const value = text || '1,284,920';
  const chars = value.split('');
  let digitIndex = 0;
  return (
    <div style={{width: S, padding: 60, borderRadius: 50, background: '#FFFFFF', boxShadow: `0 30px 70px ${colors.ink}22`}}>
      <div style={{fontFamily: fonts.ui, fontWeight: 700, fontSize: 34, color: `${colors.ink}99`}}>Views this year</div>
      <div style={{display: 'flex', fontFamily: fonts.ui, fontWeight: 800, fontSize: 110, color: colors.ink, height: 140, overflow: 'hidden', marginTop: 10}}>
        {chars.map((ch, i) => {
          if (!/\d/.test(ch)) return <span key={i}>{ch}</span>;
          const k = digitIndex++;
          const target = Number(ch);
          const p = interpolate(frame, [sec(0.2), sec(1.2 + k * 0.12)], [0, 1], {...clamp, easing: Easing.bezier(0.2, 0.9, 0.3, 1.05)});
          const pos = (10 * 2 + target) * p; // spins two full rounds
          return (
            <span key={i} style={{display: 'inline-block', width: '0.62em', position: 'relative'}}>
              <span style={{position: 'absolute', left: 0, top: -(pos % 10) * 140 + 0, display: 'flex', flexDirection: 'column', lineHeight: '140px'}}>
                {Array.from({length: 11}).map((_, n) => (
                  <span key={n}>{n % 10}</span>
                ))}
              </span>
            </span>
          );
        })}
      </div>
      <div style={{display: 'flex', alignItems: 'flex-end', gap: 14, height: 220, marginTop: 30}}>
        {Array.from({length: 11}).map((_, i) => {
          const h = interpolate(frame, [sec(0.4 + i * 0.07), sec(1.0 + i * 0.07)], [0, 50 + i * 15], {...clamp, easing: bounceSettle});
          return <div key={i} style={{flex: 1, height: h, borderRadius: 10, background: i === 10 ? grad : colors.lightLilac}} />;
        })}
      </div>
    </div>
  );
};

// 10 Ribbon -> twist: many thin lines form a ribbon that twists like a DNA strand.
const RibbonTwist: React.FC = () => {
  const {t} = useT();
  const lines = Array.from({length: 26}).map((_, k) => {
    const off = (k / 25 - 0.5) * 2;
    const pts = Array.from({length: 61}).map((_, i) => {
      const x = (i / 60) * S;
      const tw = Math.cos(i / 9 - t * 2);
      return `${x},${S / 2 + Math.sin(i / 12 + t) * 90 + off * 120 * tw}`;
    });
    const c = k < 9 ? colors.sunset : k < 18 ? colors.bubblegum : colors.lilac;
    return <polyline key={k} points={pts.join(' ')} fill="none" stroke={c} strokeWidth={3} opacity={0.8} />;
  });
  return <svg width={S} height={S}>{lines}</svg>;
};

// 11 Liquid -> merge: two drops drift together and melt into one (goo effect).
const LiquidMerge: React.FC = () => {
  const {t} = useT();
  const gap = 170 * Math.abs(Math.cos(t * 1.1));
  return (
    <svg width={S} height={S}>
      <defs>
        <filter id="goo">
          <feGaussianBlur in="SourceGraphic" stdDeviation="24" result="b" />
          <feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 30 -12" />
        </filter>
        <radialGradient id="lg" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor={colors.lightLilac} />
          <stop offset="0.5" stopColor={colors.lilac} />
          <stop offset="1" stopColor="#7A5BE0" />
        </radialGradient>
      </defs>
      <ellipse cx={S / 2} cy={640} rx={220} ry={24} fill={colors.ink} opacity={0.1} />
      <g filter="url(#goo)" fill="url(#lg)">
        <circle cx={S / 2 - gap} cy={400} r={130} />
        <circle cx={S / 2 + gap} cy={410 + Math.sin(t * 2) * 20} r={110} />
      </g>
    </svg>
  );
};

// 12 Phone -> explode: a phone's layers lift apart (exploded view), then click back together.
const PhoneExplode: React.FC = () => {
  const {frame, sec, d} = useT();
  const p = interpolate(frame, [sec(0.4), sec(1.2), d - sec(0.9), d - sec(0.2)], [0, 1, 1, 0], {...clamp, easing: Easing.bezier(0.65, 0, 0.35, 1)});
  const layers = [
    {bg: colors.ink, h: 0},
    {bg: '#FFFFFF', h: 1},
    {bg: colors.lightLilac, h: 2},
    {bg: grad, h: 3},
  ];
  return (
    <div style={{position: 'relative', width: S, height: S, perspective: 2000}}>
      <div style={{position: 'absolute', left: 210, top: 140, width: 400, height: 540, transformStyle: 'preserve-3d', transform: 'rotateX(58deg) rotateZ(-38deg)'}}>
        {layers.map((l, i) => (
          <div key={i} style={{position: 'absolute', inset: i === 0 ? 0 : 26, borderRadius: 50, background: l.bg, transform: `translateZ(${l.h * (12 + p * 110)}px)`, boxShadow: `0 10px 30px ${colors.ink}33`, opacity: i === 3 ? 0.95 : 1}}>
            {i === 2 ? [0, 1, 2].map((k) => <div key={k} style={{margin: '40px 30px 0', height: 70, borderRadius: 20, background: '#FFFFFF'}} />) : null}
            {i === 3 ? <div style={{position: 'absolute', left: 30, right: 30, top: 380, height: 60, borderRadius: 30, background: '#FFFFFFAA'}} /> : null}
          </div>
        ))}
      </div>
    </div>
  );
};

// 13 Orbit: a glowing planet with rings and a small moon going round it.
const Orbit: React.FC = () => {
  const {t} = useT();
  const a = t * 1.6;
  const mx = Math.cos(a) * 300;
  const my = Math.sin(a) * 90;
  const front = Math.sin(a) > 0;
  const moon = <circle cx={S / 2 + mx} cy={S / 2 + my} r={22} fill={colors.sunset} />;
  return (
    <svg width={S} height={S}>
      <defs>
        <radialGradient id="pl" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.35" stopColor={colors.bubblegum} />
          <stop offset="1" stopColor={colors.lilac} />
        </radialGradient>
      </defs>
      {[220, 300, 370].map((r, i) => (
        <ellipse key={i} cx={S / 2} cy={S / 2} rx={r} ry={r * 0.3} fill="none" stroke={colors.lilac} strokeWidth={3} opacity={0.7} transform={`rotate(-12 ${S / 2} ${S / 2})`} />
      ))}
      {!front ? moon : null}
      <circle cx={S / 2} cy={S / 2} r={130} fill="url(#pl)" />
      {front ? moon : null}
    </svg>
  );
};

// 15 Button -> press (his "Button -> pay"): a cursor presses a button, it fills and turns into "Posted ✓".
const ButtonPress: React.FC<{text: string}> = ({text}) => {
  const {frame, sec} = useT();
  const cur = interpolate(frame, [sec(0.2), sec(0.9)], [0, 1], {...clamp, easing: easeOut});
  const press = interpolate(frame, [sec(0.9), sec(1.0), sec(1.15)], [1, 0.92, 1], clamp);
  const done = interpolate(frame, [sec(1.0), sec(1.4)], [0, 1], {...clamp, easing: bounceSettle});
  const shine = interpolate(frame, [sec(1.4), sec(2.2)], [-40, 140], clamp);
  return (
    <div style={{position: 'relative', width: S, height: S}}>
      <div style={{position: 'absolute', left: 130, top: 330, width: 560, height: 150, borderRadius: 75, background: done > 0.01 ? colors.sunset : '#FFFFFF', border: `4px solid ${done > 0.01 ? colors.sunset : colors.ink}`, transform: `scale(${press})`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: fonts.ui, fontWeight: 800, fontSize: 60, color: done > 0.01 ? '#FFFFFF' : colors.ink, overflow: 'hidden', boxShadow: `0 ${10 + done * 20}px ${30 + done * 30}px ${done > 0.01 ? colors.sunset : colors.ink}44`}}>
        <span style={{transform: `scale(${0.6 + 0.4 * Math.max(done, done > 0 ? 0 : 1)})`}}>{done > 0.01 ? `✓ ${text || 'Posted'}` : 'Publish'}</span>
        <div style={{position: 'absolute', top: -50, left: `${shine}%`, width: 80, height: 260, background: 'linear-gradient(90deg, transparent, #FFFFFF88, transparent)', transform: 'rotate(20deg)'}} />
      </div>
      <svg width={70} height={90} viewBox="0 0 70 90" style={{position: 'absolute', left: 700 - cur * 220, top: 640 - cur * 220, transform: `scale(${press})`}}>
        <path d="M5 5 L5 70 L22 55 L34 82 L46 76 L34 50 L58 50 Z" fill="#FFFFFF" stroke={colors.ink} strokeWidth={5} strokeLinejoin="round" />
      </svg>
    </div>
  );
};

// 16 Confetti -> burst: a check badge pops and confetti bursts out; "You're live".
const ConfettiBurst: React.FC<{text: string}> = ({text}) => {
  const {frame, fps, sec} = useT();
  const pop = interpolate(frame, [sec(0.2), sec(0.6)], [0, 1], {...clamp, easing: bounceSettle});
  const tb = Math.max(0, (frame - sec(0.45)) / fps);
  const bits = Array.from({length: 120}).map((_, i) => {
    const a = random(`ca${i}`) * Math.PI * 2;
    const v = 500 + random(`cv${i}`) * 700;
    const x = Math.cos(a) * v * tb;
    const y = Math.sin(a) * v * tb + 900 * tb * tb;
    const c = [colors.sunset, colors.bubblegum, colors.lilac, colors.lightLilac][i % 4];
    return <rect key={i} x={S / 2 + x - 14} y={360 + y - 9} width={28} height={18} rx={4} fill={c} transform={`rotate(${tb * 600 * (random(`cr${i}`) - 0.5)} ${S / 2 + x} ${360 + y})`} opacity={tb > 0 ? Math.max(0, 1 - tb / 2.2) : 0} />;
  });
  return (
    <div style={{position: 'relative', width: S, height: S}}>
      <svg width={S} height={S} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
        {bits}
      </svg>
      <div style={{position: 'absolute', left: S / 2 - 110, top: 250, width: 220, height: 220, borderRadius: 110, background: grad, transform: `scale(${pop})`, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 20px 50px ${colors.bubblegum}55`}}>
        <svg width={110} height={110} viewBox="0 0 100 100">
          <path d="M22 52 L42 72 L80 30" stroke="#FFFFFF" strokeWidth={14} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, top: 520, textAlign: 'center', fontFamily: fonts.ui, fontWeight: 700, fontSize: 52, color: colors.ink, opacity: pop}}>{text || "You're live"}</div>
    </div>
  );
};

export const MotionAnim: React.FC<P> = (p) => (isDuduTitle(p.kind) ? <DuduTitle kind={p.kind} text={p.text} transparent={p.transparent} options={p.options} y={p.y} scale={p.scale} demoLabel={p.demoLabel} /> : isInterface(p.kind) ? <InterfacePiece kind={p.kind} text={p.text} transparent={p.transparent} options={p.options} y={p.y} scale={p.scale} demoLabel={p.demoLabel} /> : isGallery(p.kind) ?<Gallery kind={p.kind} text={p.text} transparent={p.transparent} options={p.options} y={p.y} scale={p.scale} demoLabel={p.demoLabel} /> : isBit(p.kind) ? <Bit kind={p.kind} text={p.text} transparent={p.transparent} options={p.options} y={p.y} scale={p.scale} /> : <OwnMotionAnim {...p} kind={p.kind as OwnKind} />);

const OwnMotionAnim: React.FC<Omit<P, 'kind'> & {kind: OwnKind}> = ({kind, text, transparent, y, scale, demoLabel}) => {
  const {frame, d, sec} = useT();
  const inn = interpolate(frame, [0, sec(0.35)], [0.7, 1], {...clamp, easing: bounceSettle});
  const out = interpolate(frame, [d - sec(0.3), d], [0, 1], {...clamp, easing: easeIn});
  const body: Record<OwnKind, React.ReactNode> = {
    particlesLogo: <ParticlesLogo />,
    gradientFlow: <GradientFlow />,
    glassTilt: <GlassTilt text={text} />,
    globeArcs: <GlobeArcs />,
    shapeMorph: <ShapeMorph />,
    gridWave: <GridWave />,
    cardsShuffle: <CardsShuffle />,
    numberRoll: <NumberRoll text={text} />,
    ribbonTwist: <RibbonTwist />,
    liquidMerge: <LiquidMerge />,
    phoneExplode: <PhoneExplode />,
    orbit: <Orbit />,
    buttonPress: <ButtonPress text={text} />,
    confettiBurst: <ConfettiBurst text={text} />,
  };
  return (
    <AbsoluteFill style={{background: transparent ? 'transparent' : `radial-gradient(ellipse at 50% 40%, #FFFFFF, ${colors.veryLightLilac} 70%)`}}>
      <div style={{position: 'absolute', left: (1080 - S) / 2, top: y - S / 2, width: S, height: S, transform: `scale(${inn * scale * (1 - out * 0.3)})`, opacity: 1 - out, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>{body[kind]}</div>
      {demoLabel ? (
        <div style={{position: 'absolute', left: 60, top: 150, padding: '12px 28px', borderRadius: 999, background: '#FFFFFF', fontFamily: fonts.ui, fontWeight: 700, fontSize: 34, color: colors.ink, boxShadow: `0 8px 24px ${colors.ink}22`}}>{demoLabel}</div>
      ) : null}
    </AbsoluteFill>
  );
};
