import React from 'react';
import {AbsoluteFill, Easing, interpolate, random} from 'remotion';
import {bounceSettle, colors, easeIn, easeOut, fonts} from '../brand';
import {clamp} from '../anim';
import {Cut, EffectProps, Sparkle, useProgress} from './common';

// Batch 4 (2026-10-28), made for the video "Claude Projects": Projects widget,
// floating hearts, wiggling question mark, hand-drawn arrow with a note, the coordinator character, jobs
// shared out to the experts, drifting clouds, a laptop closing, the sunset run, linked brains, memory cards,
// pills dropping into a cardboard box, tools connecting, the amazed yellow crowd and the waitlist card.
// All visuals are our own drawings. Positions are px on the 1080 x 1920 video; the item's layout moves them.

const inOut = Easing.bezier(0.65, 0, 0.35, 1);
const pop = (frame: number, a: number, b: number) => interpolate(frame, [a, b], [0, 1], {...clamp, easing: bounceSettle});
const ease = (frame: number, a: number, b: number, e = easeOut) => interpolate(frame, [a, b], [0, 1], {...clamp, easing: e});
// "a,b,c" -> numbers, with defaults for missing ones.
const nums = (s: string, def: number[]) => {
  const v = (s || '').split(',').map((x) => Number(x.trim()));
  return def.map((d, i) => (Number.isFinite(v[i]) && (s || '').split(',')[i]?.trim() !== '' ? v[i] : d));
};
const parts = (s: string, def: string[]) => (s ? s.split('|') : def);

const glass: React.CSSProperties = {
  background: 'linear-gradient(135deg, #FFFFFFB8, #FFFFFF70)',
  backdropFilter: 'blur(26px) saturate(1.5)',
  border: '3px solid #FFFFFFD0',
  boxShadow: `inset 0 3px 0 #FFFFFFCC, 0 24px 60px ${colors.ink}40`,
};
const shadow = `0 18px 40px ${colors.ink}40`;

// Claude-style spark, our own drawing (not the official logo).
const Spark: React.FC<{size: number; color?: string; turn?: number}> = ({size, color = '#D97757', turn = 0}) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{rotate: `${turn}deg`}}>
    {Array.from({length: 8}).map((_, i) => (
      <rect key={i} x={46} y={8} width={8} height={42} rx={4} fill={color} transform={`rotate(${i * 45} 50 50)`} />
    ))}
  </svg>
);

const Heart: React.FC<{size: number; color?: string; style?: React.CSSProperties}> = ({size, color = colors.bubblegum, style}) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={style}>
    <path d="M50 88 C10 60 4 30 26 18 C38 12 48 20 50 30 C52 20 62 12 74 18 C96 30 90 60 50 88Z" fill={color} stroke={colors.ink} strokeWidth={4} />
  </svg>
);

const Hand: React.FC<{text: string; size: number; color?: string; style?: React.CSSProperties}> = ({text, size, color = colors.sunset, style}) => (
  <div style={{position: 'absolute', fontFamily: fonts.handwritten, fontSize: size, color, whiteSpace: 'nowrap', lineHeight: 1, ...style}}>{text}</div>
);

// ---------- 1. Projects widget (hook): a glass Claude widget "Projects" with a NEW chip and threads ticking in.
// label = "x,y" (top left), text = the line under Claude.
export const ProjectsWidget: React.FC<EffectProps> = ({text, label}) => {
  const {frame, d, sec} = useProgress();
  const [x, y] = nums(label, [690, 880]);
  const inP = pop(frame, 0, sec(0.5));
  const out = ease(frame, d - sec(0.3), d, easeIn);
  const chip = pop(frame, sec(0.45), sec(0.8));
  const bob = Math.sin(frame / 14) * 8;
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: x, top: y + bob - out * 60, width: 330, borderRadius: 54, ...glass, padding: 30, rotate: `${4 - inP * 2}deg`, scale: 0.4 + 0.6 * inP, opacity: Math.min(1, inP * 1.4) * (1 - out)}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 16}}>
          <div style={{width: 84, height: 84, borderRadius: 24, background: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 6px 14px ${colors.ink}22`}}>
            <Spark size={60} turn={frame * 1.5} />
          </div>
          <div style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: 46, color: colors.ink}}>Claude</div>
        </div>
        <div style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: 40, color: colors.ink, marginTop: 18}}>{text || 'Projects'}</div>
        {[0, 1, 2].map((i) => {
          const p = ease(frame, sec(0.8 + i * 0.35), sec(1.1 + i * 0.35));
          return (
            <div key={i} style={{display: 'flex', alignItems: 'center', gap: 12, marginTop: 14, opacity: p, translate: `${(1 - p) * 40}px 0`}}>
              <div style={{width: 22, height: 22, borderRadius: 11, background: i === 0 ? colors.sunset : colors.lilac}} />
              <div style={{height: 16, width: 170 - i * 30, borderRadius: 8, background: `${colors.ink}30`}} />
            </div>
          );
        })}
      </div>
      <div style={{position: 'absolute', left: x + 220, top: y - 40 + bob, padding: '10px 24px', borderRadius: 999, background: colors.sunset, color: '#FFFFFF', fontFamily: fonts.ui, fontWeight: 800, fontSize: 36, letterSpacing: 1, rotate: '8deg', scale: chip * (1 - out), boxShadow: shadow}}>NEW</div>
    </AbsoluteFill>
  );
};

// ---------- 2. Hearts floating up from a point. label = "x,y".
export const HeartsUp: React.FC<EffectProps> = ({label}) => {
  const {frame, fps} = useProgress();
  const [x, y] = nums(label, [860, 900]);
  return (
    <AbsoluteFill>
      {Array.from({length: 5}).map((_, i) => {
        const t = frame / fps - i * 0.18;
        if (t < 0) return null;
        const p = pop(t * fps, 0, 8);
        return (
          <Heart key={i} size={56 + (i % 3) * 14} color={i % 2 ? colors.bubblegum : colors.sunset}
            style={{position: 'absolute', left: x - 30 + Math.sin(t * 5 + i) * 40 + (i - 2) * 30, top: y - t * 420, opacity: Math.max(0, 1 - t * 0.8), scale: p, rotate: `${Math.sin(t * 4 + i) * 18}deg`}} />
        );
      })}
    </AbsoluteFill>
  );
};

// ---------- 3. Big handwritten question mark that wiggles. label = "x,y", text = the mark.
export const QuestionWiggle: React.FC<EffectProps> = ({text, label}) => {
  const {frame, d, sec} = useProgress();
  const [x, y] = nums(label, [860, 330]);
  const inP = pop(frame, 0, sec(0.4));
  const out = ease(frame, d - sec(0.25), d, easeIn);
  return (
    <AbsoluteFill>
      <Hand text={text || '?'} size={190} style={{left: x, top: y, rotate: `${12 + Math.sin(frame / 3) * 10}deg`, scale: inP * (1 - out), transformOrigin: '50% 90%', textShadow: `0 6px 18px ${colors.ink}55`}} />
    </AbsoluteFill>
  );
};

// ---------- 4. Hand-drawn arrow that draws itself, with a handwritten note at its tail.
// label = "x1,y1,x2,y2,bend,blink" (tail to tip, bend = how much it curves, blink = blinks per second once drawn, 0 = none), text = the note.
export const ArrowNote: React.FC<EffectProps> = ({text, label}) => {
  const {frame, d, sec} = useProgress();
  const [x1, y1, x2, y2, bend, blink] = nums(label, [820, 1060, 560, 1250, 120, 0]);
  const blinks = blink > 0;
  // A blinking arrow draws faster, so there is time left to blink: on 60% of each blink, off 40%.
  const draw = blinks ? ease(frame, 0, sec(0.35), inOut) : ease(frame, sec(0.1), sec(0.55), inOut);
  const head = blinks ? pop(frame, sec(0.27), sec(0.47)) : pop(frame, sec(0.5), sec(0.75));
  const beat = blinks ? ((Math.max(0, frame - sec(0.4)) / sec(1)) * blink) % 1 : 0;
  const lit = beat < 0.6 ? 1 : 0.06;
  const note = pop(frame, sec(0.35), sec(0.75));
  const out = ease(frame, d - sec(0.25), d, easeIn);
  const nudge = Math.sin(frame / 5) * 5;
  const mx = (x1 + x2) / 2 - ((y2 - y1) / Math.hypot(x2 - x1, y2 - y1)) * bend;
  const my = (y1 + y2) / 2 + ((x2 - x1) / Math.hypot(x2 - x1, y2 - y1)) * bend;
  const len = Math.hypot(x2 - x1, y2 - y1) * 1.25;
  const ang = Math.atan2(y2 - my, x2 - mx);
  const hl = 44;
  const h1 = [x2 - hl * Math.cos(ang - 0.5), y2 - hl * Math.sin(ang - 0.5)];
  const h2 = [x2 - hl * Math.cos(ang + 0.5), y2 - hl * Math.sin(ang + 0.5)];
  const left = x1 > 540;
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', opacity: lit, translate: `${nudge}px ${nudge * 0.5}px`, filter: `drop-shadow(0 4px 6px ${colors.ink}55)`}}>
        <path d={`M${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`} fill="none" stroke={colors.sunset} strokeWidth={13} strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - draw)} />
        <path d={`M${h1[0]} ${h1[1]} L${x2} ${y2} L${h2[0]} ${h2[1]}`} fill="none" stroke={colors.sunset} strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" opacity={head} />
      </svg>
      {text ? (
        <Hand text={text} size={84} color={colors.sunset} style={{left: left ? undefined : x1 - 20, right: left ? 1080 - x1 - 60 : undefined, top: y1 - 100, rotate: '-6deg', scale: note, transformOrigin: left ? '100% 100%' : '0% 100%', textShadow: `0 4px 10px ${colors.ink}66`}} />
      ) : null}
    </AbsoluteFill>
  );
};

// ---------- 5. The coordinator: a friendly manager character with a crown and a clipboard.
const Coordinator: React.FC<{size: number; wave?: number}> = ({size, wave = 0}) => (
  <svg width={size} height={size * 1.25} viewBox="0 0 200 250" style={{overflow: 'visible'}}>
    {/* body */}
    <path d="M40 240 C40 170 60 140 100 140 C140 140 160 170 160 240 Z" fill={colors.lilac} stroke={colors.ink} strokeWidth={6} />
    <path d="M100 150 L88 175 L100 200 L112 175 Z" fill={colors.sunset} stroke={colors.ink} strokeWidth={4} />
    {/* head */}
    <circle cx={100} cy={95} r={52} fill="#FFE7D6" stroke={colors.ink} strokeWidth={6} />
    <path d="M52 86 C55 50 80 40 100 40 C125 40 148 52 148 86 C135 70 110 66 95 70 C80 74 62 78 52 86Z" fill={colors.ink} />
    <circle cx={82} cy={98} r={6} fill={colors.ink} />
    <circle cx={118} cy={98} r={6} fill={colors.ink} />
    <path d="M84 118 C92 128 108 128 116 118" fill="none" stroke={colors.ink} strokeWidth={5} strokeLinecap="round" />
    <circle cx={70} cy={112} r={7} fill={colors.bubblegum} opacity={0.5} />
    <circle cx={130} cy={112} r={7} fill={colors.bubblegum} opacity={0.5} />
    {/* crown */}
    <path d="M66 46 L72 14 L88 32 L100 6 L112 32 L128 14 L134 46 Z" fill="#FFD54A" stroke={colors.ink} strokeWidth={5} strokeLinejoin="round" />
    {/* clipboard + arm */}
    <g transform={`rotate(${wave} 150 190)`}>
      <rect x={128} y={150} width={56} height={74} rx={8} fill="#FFFFFF" stroke={colors.ink} strokeWidth={5} />
      <rect x={144} y={144} width={24} height={12} rx={4} fill={colors.sunset} stroke={colors.ink} strokeWidth={4} />
      <path d="M138 172 H174 M138 186 H170 M138 200 H166" stroke={colors.ink} strokeWidth={4} strokeLinecap="round" />
      <path d="M140 205 l6 6 l12 -14" fill="none" stroke={colors.sunset} strokeWidth={5} strokeLinecap="round" />
    </g>
  </svg>
);

// label = "x,y,size" (top left), text = optional name tag under it.
export const CoordinatorPop: React.FC<EffectProps> = ({text, label}) => {
  const {frame, d, sec} = useProgress();
  const [x, y, size] = nums(label, [760, 1150, 220]);
  const inP = pop(frame, 0, sec(0.45));
  const out = ease(frame, d - sec(0.25), d, easeIn);
  const bob = Math.sin(frame / 8) * 6;
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: x, top: y + bob, scale: inP * (1 - out), transformOrigin: '50% 100%', filter: `drop-shadow(${shadow})`}}>
        <Coordinator size={size} wave={Math.sin(frame / 6) * 6} />
        {text ? (
          <div style={{position: 'absolute', left: '50%', top: size * 1.22, translate: '-50% 0', padding: '8px 20px', borderRadius: 999, background: colors.ink, color: '#FFFFFF', fontFamily: fonts.ui, fontWeight: 800, fontSize: 30, letterSpacing: 1, whiteSpace: 'nowrap'}}>{text}</div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

// ---------- 6. Jobs shared out: the coordinator at the top sends 3 job cards down 3 lines to 3 experts.
// Drawn on its own dark card in the bottom half. text = "Writer|Designer|Editor", label = "top y".
const ExpertIcon: React.FC<{kind: number; size: number}> = ({kind, size}) => (
  <svg width={size} height={size} viewBox="0 0 100 100">
    <circle cx={50} cy={50} r={46} fill={colors.lightLilac} stroke={colors.ink} strokeWidth={5} />
    {kind === 0 ? (
      <g transform="rotate(-35 50 50)">
        <rect x={42} y={18} width={16} height={52} rx={3} fill={colors.sunset} stroke={colors.ink} strokeWidth={4} />
        <path d="M42 70 L50 86 L58 70 Z" fill="#FFE7D6" stroke={colors.ink} strokeWidth={4} strokeLinejoin="round" />
      </g>
    ) : kind === 1 ? (
      <g transform="rotate(35 50 50)">
        <rect x={45} y={14} width={10} height={44} rx={4} fill={colors.ink} />
        <path d="M40 58 H60 V70 C60 84 50 90 50 90 C50 90 40 84 40 70 Z" fill={colors.bubblegum} stroke={colors.ink} strokeWidth={4} />
      </g>
    ) : (
      <g>
        <rect x={22} y={44} width={56} height={36} rx={4} fill={colors.ink} />
        <path d="M22 34 L78 22 L80 34 L24 46 Z" fill="#FFFFFF" stroke={colors.ink} strokeWidth={4} />
        <path d="M34 31 L40 41 M50 28 L56 38 M66 25 L72 35" stroke={colors.ink} strokeWidth={4} />
      </g>
    )}
  </svg>
);
export const JobSplit: React.FC<EffectProps> = ({text, label}) => {
  const {frame, d, sec} = useProgress();
  const [top] = nums(label, [1000]);
  const names = parts(text, ['Writer', 'Designer', 'Editor']);
  const inP = ease(frame, 0, sec(0.35));
  const out = ease(frame, d - sec(0.3), d, easeIn);
  const boss = pop(frame, sec(0.15), sec(0.55));
  const sx = 540;
  const sy = top + 125;
  const ends = [240, 540, 840].map((x) => [x, top + 320]);
  return (
    <AbsoluteFill style={{opacity: inP * (1 - out)}}>
      <div style={{position: 'absolute', left: 50, top, width: 980, height: 440, borderRadius: 44, background: '#3A2752', border: `4px solid ${colors.lilac}66`}} />
      <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
        {ends.map(([ex, ey], i) => {
          const draw = ease(frame, sec(0.5 + i * 0.15), sec(0.9 + i * 0.15), inOut);
          const len = 320;
          return <path key={i} d={`M${sx} ${sy + 40} C ${sx} ${sy + 110}, ${ex} ${ey - 140}, ${ex} ${ey - 56}`} fill="none" stroke={colors.lightLilac} strokeWidth={6} strokeDasharray="14 14" strokeDashoffset={len * (1 - draw)} opacity={draw} />;
        })}
      </svg>
      <div style={{position: 'absolute', left: sx - 55, top: sy - 112, scale: boss}}>
        <Coordinator size={110} />
      </div>
      {ends.map(([ex, ey], i) => {
        const p = pop(frame, sec(0.6 + i * 0.15), sec(1.0 + i * 0.15));
        const icon = 104;
        const travel = ease(frame, sec(1.1 + i * 0.4), sec(1.7 + i * 0.4), inOut);
        const arrived = pop(frame, sec(1.7 + i * 0.4), sec(1.95 + i * 0.4));
        // the job card rides the curve (cubic Bezier at travel)
        const t = travel;
        const bx = (1 - t) ** 3 * sx + 3 * (1 - t) ** 2 * t * sx + 3 * (1 - t) * t ** 2 * ex + t ** 3 * ex;
        const by = (1 - t) ** 3 * (sy + 40) + 3 * (1 - t) ** 2 * t * (sy + 110) + 3 * (1 - t) * t ** 2 * (ey - 140) + t ** 3 * (ey - 56);
        return (
          <React.Fragment key={i}>
            <div style={{position: 'absolute', left: ex - icon / 2, top: ey - icon / 2, scale: p * (1 + arrived * 0.12 * Math.sin(Math.PI * arrived))}}>
              <ExpertIcon kind={i} size={icon} />
            </div>
            <div style={{position: 'absolute', left: ex, top: ey + 58, translate: '-50% 0', fontFamily: fonts.ui, fontWeight: 800, fontSize: 32, color: '#FFFFFF', opacity: p}}>{names[i]}</div>
            {travel > 0 && arrived < 1 ? (
              <div style={{position: 'absolute', left: bx - 34, top: by - 24, width: 68, height: 48, borderRadius: 8, background: '#FFFFFF', border: `4px solid ${colors.ink}`, rotate: `${(i - 1) * 12 * (1 - t)}deg`, scale: 1 - arrived * 0.8, boxShadow: shadow}}>
                <div style={{margin: '9px 8px 0', height: 6, borderRadius: 3, background: colors.sunset}} />
                <div style={{margin: '6px 8px 0', height: 6, width: 30, borderRadius: 3, background: `${colors.ink}55`}} />
              </div>
            ) : null}
            {arrived > 0 ? (
              <svg width={60} height={60} viewBox="0 0 60 60" style={{position: 'absolute', left: ex + 30, top: ey - 80, scale: arrived}}>
                <circle cx={30} cy={30} r={26} fill={colors.sunset} stroke={colors.ink} strokeWidth={4} />
                <path d="M18 31 l8 8 l16 -18" fill="none" stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            ) : null}
          </React.Fragment>
        );
      })}
    </AbsoluteFill>
  );
};

// ---------- 7. Two drawn clouds drifting. label = "x,y" of the first cloud.
const Cloud: React.FC<{w: number; style?: React.CSSProperties}> = ({w, style}) => (
  <svg width={w} height={w * 0.6} viewBox="0 0 200 120" style={{position: 'absolute', ...style}}>
    <path d="M40 100 C10 100 8 64 36 58 C34 30 70 20 86 40 C96 14 140 14 146 46 C176 42 192 70 176 92 C172 98 166 100 160 100 Z" fill="#FFFFFF" stroke={colors.ink} strokeWidth={5} strokeLinejoin="round" />
    <path d="M60 80 C70 86 84 86 92 80" fill="none" stroke={colors.lightLilac} strokeWidth={5} strokeLinecap="round" />
  </svg>
);
export const CloudsDrift: React.FC<EffectProps> = ({label}) => {
  const {frame, d, sec} = useProgress();
  const [x, y] = nums(label, [90, 250]);
  const inP = pop(frame, 0, sec(0.45));
  const out = ease(frame, d - sec(0.3), d, easeIn);
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      <Cloud w={220} style={{left: x + frame * 0.8, top: y + Math.sin(frame / 12) * 8, scale: inP}} />
      <Cloud w={170} style={{left: x + 700 - frame * 0.6, top: y + 90 + Math.sin(frame / 10 + 1) * 8, scale: pop(frame, sec(0.15), sec(0.6))}} />
    </AbsoluteFill>
  );
};

// ---------- 8. A laptop whose lid snaps shut, then "zzz". label = "x,y,at" (at = seconds of the snap).
export const LaptopClose: React.FC<EffectProps> = ({label}) => {
  const {frame, d, sec} = useProgress();
  const [x, y, at] = nums(label, [740, 360, 0.6]);
  const inP = pop(frame, 0, sec(0.35));
  const shut = ease(frame, sec(at), sec(at + 0.25), easeIn);
  const out = ease(frame, d - sec(0.25), d, easeIn);
  const z = ease(frame, sec(at + 0.3), sec(at + 1.2));
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: x, top: y, width: 260, height: 220, scale: inP * (1 - out), rotate: '-6deg', filter: `drop-shadow(${shadow})`}}>
        <div style={{position: 'absolute', left: 20, top: 30, width: 220, height: 150, transformOrigin: '50% 100%', transform: `perspective(600px) rotateX(${shut * 88}deg)`, borderRadius: 14, background: colors.ink, padding: 10}}>
          <div style={{width: '100%', height: '100%', borderRadius: 6, background: `linear-gradient(135deg, ${colors.lightLilac}, ${colors.veryLightLilac})`, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
            <Spark size={60} />
          </div>
        </div>
        <div style={{position: 'absolute', left: 0, top: 178, width: 260, height: 22, borderRadius: '6px 6px 14px 14px', background: colors.lilac, border: `4px solid ${colors.ink}`}} />
      </div>
      {['z', 'z', 'Z'].map((c, i) => (
        <Hand key={i} text={c} size={60 + i * 16} color={colors.lightLilac} style={{left: x + 220 + i * 34, top: y - 10 - z * (60 + i * 40), opacity: Math.max(0, z * 2 - i * 0.4) * (1 - out), textShadow: `0 3px 8px ${colors.ink}88`}} />
      ))}
    </AbsoluteFill>
  );
};

// ---------- 9. Full-screen drawing: someone runs into the sunset, laptop left closed behind.
export const SunsetRun: React.FC<EffectProps> = () => {
  const {frame, fps, d, sec} = useProgress();
  const t = frame / fps;
  const inP = ease(frame, 0, sec(0.35));
  const out = ease(frame, d - sec(0.3), d, easeIn);
  const zoom = 1 + t * 0.04;
  const run = t * 90;
  const step = Math.sin(t * 14);
  return (
    <AbsoluteFill style={{opacity: inP * (1 - out), clipPath: `circle(${30 + inP * 120}% at 50% 50%)`}}>
      <AbsoluteFill style={{scale: zoom}}>
        <AbsoluteFill style={{background: `linear-gradient(180deg, #8F6BE8 0%, ${colors.lilac} 22%, ${colors.bubblegum} 48%, ${colors.sunset} 66%, #FFD08A 78%)`}} />
        <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
          {Array.from({length: 14}).map((_, i) => {
            const a = Math.PI + (i / 13) * Math.PI;
            return <line key={i} x1={540 + Math.cos(a) * 270} y1={1180 + Math.sin(a) * 270} x2={540 + Math.cos(a) * (380 + 30 * Math.sin(t * 3 + i))} y2={1180 + Math.sin(a) * (380 + 30 * Math.sin(t * 3 + i))} stroke="#FFE7A8" strokeWidth={10} strokeLinecap="round" opacity={0.8} />;
          })}
          <circle cx={540} cy={1180} r={240} fill="#FFE07A" stroke="#FFF3C4" strokeWidth={12} />
          <path d="M0 1240 C 200 1150, 380 1210, 560 1180 C 760 1150, 900 1210, 1080 1170 L1080 1920 L0 1920 Z" fill={colors.lilac} stroke={colors.ink} strokeWidth={6} />
          <path d="M0 1400 C 260 1330, 520 1420, 760 1370 C 900 1340, 1000 1360, 1080 1350 L1080 1920 L0 1920 Z" fill="#7A57C9" stroke={colors.ink} strokeWidth={6} />
          <path d="M0 1600 C 300 1540, 700 1620, 1080 1560 L1080 1920 L0 1920 Z" fill={colors.ink} />
          {/* path to the sun */}
          <path d="M470 1920 C 500 1700, 530 1500, 540 1290 C 550 1500, 600 1700, 660 1920 Z" fill="#FFD08A" opacity={0.55} />
          {/* little desk with the closed laptop, foreground left */}
          <rect x={90} y={1610} width={260} height={18} rx={6} fill={colors.lightLilac} stroke={colors.ink} strokeWidth={5} />
          <path d="M120 1628 V1760 M320 1628 V1760" stroke={colors.ink} strokeWidth={8} strokeLinecap="round" />
          <rect x={140} y={1590} width={170} height={20} rx={6} fill={colors.ink} />
        </svg>
        {/* runner seen from behind, getting smaller as they runs towards the sun */}
        <div style={{position: 'absolute', left: 540, top: 1560 - run, translate: '-50% -100%', scale: Math.max(0.35, 1 - t * 0.14), transformOrigin: '50% 100%'}}>
          <svg width={220} height={320} viewBox="0 0 220 320" style={{overflow: 'visible'}}>
            <path d={`M110 190 L${80 - step * 30} 300`} stroke={colors.ink} strokeWidth={20} strokeLinecap="round" />
            <path d={`M110 190 L${140 + step * 30} 300`} stroke={colors.ink} strokeWidth={20} strokeLinecap="round" />
            <path d="M70 110 C70 80 150 80 150 110 L146 200 L74 200 Z" fill={colors.sunset} stroke={colors.ink} strokeWidth={6} />
            <path d={`M78 110 L${30} ${40 + step * 10}`} stroke={colors.ink} strokeWidth={16} strokeLinecap="round" />
            <path d={`M142 110 L${190} ${40 - step * 10}`} stroke={colors.ink} strokeWidth={16} strokeLinecap="round" />
            <circle cx={110} cy={60} r={40} fill="#4A2E2A" stroke={colors.ink} strokeWidth={6} />
            <path d="M110 22 C 130 10, 150 30, 140 50" fill="none" stroke="#4A2E2A" strokeWidth={14} strokeLinecap="round" />
          </svg>
        </div>
        {Array.from({length: 6}).map((_, i) => (
          <div key={i} style={{position: 'absolute', left: 150 + i * 150, top: 300 + (i % 2) * 160 + Math.sin(t * 2 + i) * 20, scale: 0.6 + 0.4 * Math.sin(frame / 5 + i)}}>
            <Sparkle size={50} color="#FFF3C4" />
          </div>
        ))}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------- 10. Three brains joined by lines that light up one after the other. label = "y,size".
const Brain: React.FC<{size: number; glow: number}> = ({size, glow}) => (
  <svg width={size} height={size * 0.85} viewBox="0 0 200 170" style={{overflow: 'visible', filter: glow > 0 ? `drop-shadow(0 0 ${20 * glow}px ${colors.sunset})` : undefined}}>
    <path d="M100 20 C 80 0, 40 6, 36 34 C 10 38, 4 70, 22 86 C 6 104, 20 138, 48 136 C 56 160, 92 162, 100 144 C 108 162, 144 160, 152 136 C 180 138, 194 104, 178 86 C 196 70, 190 38, 164 34 C 160 6, 120 0, 100 20 Z" fill={glow > 0.5 ? '#FFC7E6' : colors.lightLilac} stroke={colors.ink} strokeWidth={7} strokeLinejoin="round" />
    <path d="M100 22 V142 M58 52 C 70 60, 70 76, 56 86 M142 52 C 130 60, 130 76, 144 86 M60 110 C 74 104, 84 116, 82 128 M140 110 C 126 104, 116 116, 118 128" fill="none" stroke={colors.ink} strokeWidth={6} strokeLinecap="round" />
  </svg>
);
export const BrainsLink: React.FC<EffectProps> = ({label}) => {
  const {frame, d, sec} = useProgress();
  const [y, size] = nums(label, [280, 170]);
  const xs = [220, 540, 860];
  const out = ease(frame, d - sec(0.25), d, easeIn);
  const link = [0, 1].map((i) => ease(frame, sec(0.6 + i * 0.35), sec(0.95 + i * 0.35), inOut));
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
        {[0, 1].map((i) => (
          <React.Fragment key={i}>
            <line x1={xs[i] + size * 0.45} y1={y + size * 0.42} x2={xs[i + 1] - size * 0.45} y2={y + size * 0.42} stroke={colors.ink} strokeWidth={14} strokeLinecap="round" opacity={0.6} />
            <line x1={xs[i] + size * 0.45} y1={y + size * 0.42} x2={xs[i] + size * 0.45 + (xs[i + 1] - xs[i] - size * 0.9) * link[i]} y2={y + size * 0.42} stroke={colors.sunset} strokeWidth={10} strokeLinecap="round" />
          </React.Fragment>
        ))}
      </svg>
      {xs.map((x, i) => {
        const p = pop(frame, sec(i * 0.12), sec(0.4 + i * 0.12));
        const glow = i === 0 ? link[0] : i === 1 ? Math.max(link[0] > 0.95 ? 1 : 0, link[1]) : link[1] > 0.95 ? 1 : 0;
        return (
          <div key={i} style={{position: 'absolute', left: x - size / 2, top: y + Math.sin(frame / 9 + i) * 6, scale: p}}>
            <Brain size={size} glow={glow} />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// ---------- 11. Memory cards dropping in one by one on the words. text = "title|title|title",
// label = "t1,t2,t3,top" (seconds from the start, top y of the cards).
export const MemoryCards: React.FC<EffectProps> = ({text, label}) => {
  const {frame, d, sec} = useProgress();
  const titles = parts(text, ['My rules', 'Brand style', 'My animations']);
  const [t1, t2, t3, top] = nums(label, [0.3, 1.6, 3.2, 1030]);
  const at = [t1, t2, t3];
  const out = ease(frame, d - sec(0.3), d, easeIn);
  const icon = (i: number) =>
    i === 0 ? (
      <svg width={70} height={70} viewBox="0 0 70 70">
        {[0, 1, 2].map((k) => (
          <g key={k}>
            <rect x={4} y={6 + k * 22} width={16} height={16} rx={4} fill="#FFFFFF" stroke={colors.ink} strokeWidth={3} />
            <path d={`M7 ${14 + k * 22} l4 4 l7 -9`} fill="none" stroke={colors.sunset} strokeWidth={4} strokeLinecap="round" />
            <rect x={28} y={10 + k * 22} width={36 - k * 6} height={8} rx={4} fill={`${colors.ink}55`} />
          </g>
        ))}
      </svg>
    ) : i === 1 ? (
      <svg width={70} height={70} viewBox="0 0 70 70">
        {[colors.sunset, colors.lilac, colors.bubblegum, colors.ink].map((c, k) => (
          <circle key={c} cx={18 + (k % 2) * 34} cy={18 + Math.floor(k / 2) * 34} r={14} fill={c} stroke={colors.ink} strokeWidth={3} />
        ))}
      </svg>
    ) : (
      <div style={{width: 70, height: 70, display: 'flex', alignItems: 'center', justifyContent: 'center', rotate: `${frame * 4}deg`}}>
        <Sparkle size={64} color={colors.sunset} />
      </div>
    );
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      {titles.slice(0, 3).map((title, i) => {
        const p = pop(frame, sec(at[i]), sec(at[i] + 0.45));
        const x = [70, 390, 710][i];
        const tilt = [-5, 3, -3][i];
        return (
          <div key={i} style={{position: 'absolute', left: x, top: top + (i % 2) * 70 + Math.sin(frame / 12 + i * 2) * 8 - (1 - p) * 200, width: 300, height: 330, borderRadius: 36, background: colors.lightLilac, border: `5px solid ${colors.ink}`, boxShadow: shadow, rotate: `${tilt}deg`, scale: p, opacity: Math.min(1, p * 2), display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 26, padding: 20}}>
            {icon(i)}
            <div style={{fontFamily: fonts.ui, fontWeight: 700, fontSize: 44, color: colors.ink, textAlign: 'center', lineHeight: 1.1}}>{title}</div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// ---------- 12. Pills wobble ("confusing"), then fly in arcs into a cardboard box that closes and hops.
// text = "pill|pill|pill", label = "drop,top" (seconds when they start flying, top y of the scene), images unused.
const kraft = '#C99A6B';
const kraftDark = '#A9784A';
export const PillsToBox: React.FC<EffectProps> = ({text, label}) => {
  const {frame, d, sec} = useProgress();
  const pills = parts(text, ['CLAUDE', 'COWORK', 'CODE']);
  const [drop, top] = nums(label, [2.0, 1000]);
  const out = ease(frame, d - sec(0.3), d, easeIn);
  const boxIn = pop(frame, sec(drop - 0.6), sec(drop - 0.2));
  const bx = 540;
  const by = top + 250;
  const allIn = drop + 0.55 + 2 * 0.18;
  const flaps = ease(frame, sec(allIn), sec(allIn + 0.3), easeIn);
  const hop = interpolate(frame, [sec(allIn + 0.3), sec(allIn + 0.5), sec(allIn + 0.75)], [0, -60, 0], clamp);
  const word = pop(frame, sec(allIn + 0.35), sec(allIn + 0.7));
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      {/* box back */}
      <div style={{position: 'absolute', left: bx - 210, top: by + hop, width: 420, height: 260, scale: boxIn, transformOrigin: '50% 100%'}}>
        <div style={{position: 'absolute', left: 0, top: 0, width: 420, height: 60, background: kraftDark, border: `5px solid ${colors.ink}`, borderRadius: 6}} />
        {/* flaps: open = standing up, closed = folded flat on top */}
        <div style={{position: 'absolute', left: 0, top: 0, width: 210, height: 110, background: kraft, border: `5px solid ${colors.ink}`, transformOrigin: '0% 0%', transform: `rotate(${-120 + flaps * 120}deg)`}} />
        <div style={{position: 'absolute', right: 0, top: 0, width: 210, height: 110, background: kraft, border: `5px solid ${colors.ink}`, transformOrigin: '100% 0%', transform: `rotate(${120 - flaps * 120}deg)`}} />
      </div>
      {pills.map((p, i) => {
        const appear = pop(frame, sec(0.1 + i * 0.15), sec(0.45 + i * 0.15));
        const fly = ease(frame, sec(drop + i * 0.18), sec(drop + 0.55 + i * 0.18), inOut);
        const sx = 200 + i * 340;
        const sy = top + 60;
        const wob = fly > 0 ? 0 : Math.sin(frame / 2.5 + i * 2) * 7 * ease(frame, sec(0.6), sec(0.9));
        const x = sx + (bx - sx) * fly;
        const y = sy + (by + 40 - sy) * fly - Math.sin(Math.PI * fly) * 260;
        if (fly >= 1) return null;
        return (
          <div key={i} style={{position: 'absolute', left: x, top: y, translate: '-50% -50%', padding: '18px 34px', borderRadius: 999, background: i === 1 ? colors.sunset : '#FFFFFF', color: i === 1 ? '#FFFFFF' : colors.ink, fontFamily: fonts.ui, fontWeight: 800, fontSize: 40, letterSpacing: 1, whiteSpace: 'nowrap', border: `4px solid ${colors.ink}`, boxShadow: shadow, scale: appear * (1 - fly * 0.6), rotate: `${wob + fly * 200 * (i - 1)}deg`}}>
            {p}
          </div>
        );
      })}
      {/* box front */}
      <div style={{position: 'absolute', left: bx - 210, top: by + 50 + hop, width: 420, height: 210, background: kraft, border: `5px solid ${colors.ink}`, borderRadius: 8, scale: boxIn, transformOrigin: '50% 100%', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: shadow}}>
        <div style={{position: 'absolute', left: 190, top: 0, width: 40, height: 210, background: '#E3C89A', opacity: 0.7}} />
        <div style={{fontFamily: fonts.handwritten, fontSize: 84, color: colors.ink, textAlign: 'center', lineHeight: 0.95, rotate: '-4deg', padding: '0 20px', scale: 0.6 + 0.4 * word, position: 'relative'}}>Your Claude Project</div>
      </div>
      {flaps > 0.95
        ? Array.from({length: 6}).map((_, i) => {
            const k = ease(frame, sec(allIn + 0.3), sec(allIn + 1.0));
            const a = -Math.PI / 2 + (i - 2.5) * 0.45;
            return (
              <div key={i} style={{position: 'absolute', left: bx + Math.cos(a) * (150 + k * 160), top: by + 20 + Math.sin(a) * (80 + k * 140) + hop, opacity: 1 - k, scale: 0.7}}>
                <Sparkle size={44} color={i % 2 ? colors.sunset : colors.lightLilac} />
              </div>
            );
          })
        : null}
    </AbsoluteFill>
  );
};

// ---------- 13. Tools connect: a folder opens, then tool pills pop on the words, linked to the folder.
// text = "folder|pill|pill|pill", label = "t1,t2,t3,t4,top" (seconds of each pop, top y).
export const ToolsConnect: React.FC<EffectProps> = ({text, label}) => {
  const {frame, d, sec} = useProgress();
  const names = parts(text, ['Your files', 'Plugins', 'Skills', 'APIs']);
  const [t1, t2, t3, t4, top] = nums(label, [0.2, 1.4, 2.0, 2.6, 1030]);
  const at = [t1, t2, t3, t4];
  const out = ease(frame, d - sec(0.3), d, easeIn);
  const open = ease(frame, sec(t1 + 0.2), sec(t1 + 0.55), bounceSettle);
  const fp = pop(frame, sec(t1), sec(t1 + 0.4));
  const cx = 540;
  const cy = top + 250;
  const spots = [[220, top + 80], [860, top + 80], [220, top + 430], [860, top + 430]];
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
        {names.slice(1).map((_, i) => {
          const p = ease(frame, sec(at[i + 1]), sec(at[i + 1] + 0.3));
          const [x, y] = spots[i];
          return <line key={i} x1={cx} y1={cy} x2={cx + (x - cx) * p} y2={cy + (y - cy) * p} stroke={colors.sunset} strokeWidth={8} strokeDasharray="4 16" strokeLinecap="round" />;
        })}
      </svg>
      <div style={{position: 'absolute', left: cx - 140, top: cy - 110, width: 280, height: 210, scale: fp}}>
        <div style={{position: 'absolute', left: 0, top: 0, width: 120, height: 50, borderRadius: '18px 18px 0 0', background: colors.lilac, border: `5px solid ${colors.ink}`}} />
        <div style={{position: 'absolute', left: 30, top: 30 - open * 30, width: 220, height: 120, borderRadius: 10, background: '#FFFFFF', border: `4px solid ${colors.ink}`, rotate: `${-open * 8}deg`}} />
        <div style={{position: 'absolute', left: 50, top: 40 - open * 50, width: 200, height: 110, borderRadius: 10, background: colors.veryLightLilac, border: `4px solid ${colors.ink}`, rotate: `${open * 6}deg`}} />
        <div style={{position: 'absolute', left: 0, top: 40, width: 280, height: 170, borderRadius: 18, background: colors.lightLilac, border: `5px solid ${colors.ink}`, transformOrigin: '50% 100%', transform: `perspective(500px) rotateX(${open * 28}deg)`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: fonts.ui, fontWeight: 800, fontSize: 32, color: colors.ink}}>{names[0]}</div>
      </div>
      {names.slice(1).map((n, i) => {
        const p = pop(frame, sec(at[i + 1]), sec(at[i + 1] + 0.4));
        const [x, y] = spots[i];
        return (
          <div key={i} style={{position: 'absolute', left: x, top: y + Math.sin(frame / 10 + i) * 6, translate: '-50% -50%', padding: '18px 34px', borderRadius: 999, background: i === 0 ? colors.sunset : '#FFFFFF', color: i === 0 ? '#FFFFFF' : colors.ink, fontFamily: fonts.ui, fontWeight: 800, fontSize: 40, letterSpacing: 1, whiteSpace: 'nowrap', border: `4px solid ${colors.ink}`, boxShadow: shadow, scale: p, rotate: `${[-4, 4, 3, -3][i]}deg`}}>
            {n.toUpperCase()}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// ---------- 14. Full-screen meme: little yellow cartoon characters looking up, amazed. text = the meme line.
const Buddy: React.FC<{h: number; tall?: boolean; seed: number; frame: number}> = ({h, tall, seed, frame}) => {
  const w = h * 0.62;
  const jump = Math.max(0, Math.sin(frame / 4 + seed * 1.7)) * 16;
  return (
    <svg width={w} height={h} viewBox="0 0 124 200" style={{overflow: 'visible', translate: `0 ${-jump}px`}}>
      <path d="M62 4 C 100 4, 116 30, 116 70 L116 180 C116 194, 104 198, 62 198 C 20 198, 8 194, 8 180 L8 70 C8 30, 24 4, 62 4 Z" fill="#FFD94A" stroke={colors.ink} strokeWidth={6} />
      {/* arms up */}
      <path d={`M10 120 C -10 100, -16 70, -6 ${44 - (seed % 2) * 10}`} fill="none" stroke="#FFD94A" strokeWidth={14} strokeLinecap="round" />
      <path d={`M114 120 C 134 100, 140 70, 130 ${44 - ((seed + 1) % 2) * 10}`} fill="none" stroke="#FFD94A" strokeWidth={14} strokeLinecap="round" />
      {/* big round eyes looking up */}
      {(tall ? [62] : [42, 82]).map((x) => (
        <g key={x}>
          <circle cx={x} cy={tall ? 66 : 70} r={tall ? 30 : 20} fill="#FFFFFF" stroke={colors.ink} strokeWidth={5} />
          <circle cx={x + 2} cy={(tall ? 66 : 70) - (tall ? 14 : 9)} r={tall ? 11 : 8} fill={colors.ink} />
          <circle cx={x + 6} cy={(tall ? 66 : 70) - (tall ? 18 : 12)} r={3} fill="#FFFFFF" />
        </g>
      ))}
      {/* open "wow" mouth */}
      <ellipse cx={62} cy={tall ? 122 : 116} rx={14} ry={18} fill={colors.ink} />
      <ellipse cx={62} cy={tall ? 130 : 124} rx={8} ry={6} fill={colors.bubblegum} />
      {/* lilac overalls-free shirt band, so they are not anyone's characters */}
      <path d="M8 150 C 40 160, 84 160, 116 150 L116 180 C116 194, 104 198, 62 198 C 20 198, 8 194, 8 180 Z" fill={colors.lilac} stroke={colors.ink} strokeWidth={6} />
    </svg>
  );
};
// cutout = their cut-out (transparent .webm) starting at this animation's start (the user full screen with
// them in the middle of the crowd). With a cut-out the crowd is a bit smaller, the WOOOOW line sits under it, and them
// cut-out fades out below their chin so their shirt disappears behind the crowd. label = "fadeFrom,fadeTo,crowdDown" (y in
// px; crowdDown moves the crowd down). The cut-out is drawn twice so its soft edges around their face are not see-through.
export const WowCrowd: React.FC<EffectProps> = ({text, cutout, label}) => {
  const [fadeFrom, fadeTo, crowdDown] = nums(label, [900, 1180, 0]);
  const {frame, d, sec} = useProgress();
  const inP = ease(frame, 0, sec(0.25));
  const out = ease(frame, d - sec(0.25), d, easeIn);
  const zoom = 1 + frame * 0.002;
  const crowd = [
    {x: 60, h: 360, tall: false},
    {x: 250, h: 470, tall: true},
    {x: 470, h: 400, tall: false},
    {x: 690, h: 440, tall: true},
    {x: 880, h: 340, tall: false},
  ];
  const meme = pop(frame, sec(0.15), sec(0.5));
  return (
    <AbsoluteFill style={{opacity: inP * (1 - out)}}>
      <AbsoluteFill style={{scale: zoom}}>
        <AbsoluteFill style={{background: `radial-gradient(circle at 50% 18%, #FFF3C4 0%, ${colors.lightLilac} 38%, ${colors.lilac} 100%)`}} />
        {Array.from({length: 16}).map((_, i) => {
          const a = (i / 16) * Math.PI * 2 + frame / 60;
          return <div key={i} style={{position: 'absolute', left: 540, top: 330, width: 1600, height: 60, translate: '0 -50%', transformOrigin: '0 50%', rotate: `${(a * 180) / Math.PI}deg`, background: 'linear-gradient(90deg, #FFFFFF88, #FFFFFF00)'}} />;
        })}
        {Array.from({length: 7}).map((_, i) => (
          <div key={i} style={{position: 'absolute', left: 120 + i * 140, top: 220 + (i % 3) * 90, scale: 0.6 + 0.4 * Math.sin(frame / 4 + i)}}>
            <Sparkle size={60} color={i % 2 ? '#FFFFFF' : colors.sunset} />
          </div>
        ))}
        {cutout ? (
          <AbsoluteFill style={{maskImage: `linear-gradient(to bottom, black ${fadeFrom}px, transparent ${fadeTo}px)`, WebkitMaskImage: `linear-gradient(to bottom, black ${fadeFrom}px, transparent ${fadeTo}px)`}}>
            <Cut src={cutout} trimStart={0} />
            <Cut src={cutout} trimStart={0} />
          </AbsoluteFill>
        ) : null}
        {crowd.map((c, i) => (
          <div key={i} style={{position: 'absolute', left: c.x, top: (cutout ? 1500 : 1560) + crowdDown - c.h, scale: cutout ? 0.8 : 1, transformOrigin: '50% 100%', translate: `0 ${(1 - pop(frame, sec(i * 0.05), sec(0.35 + i * 0.05))) * 500}px`}}>
            <Buddy h={c.h} tall={c.tall} seed={i} frame={frame} />
          </div>
        ))}
      </AbsoluteFill>
      <div style={{position: 'absolute', left: 0, right: 0, top: cutout ? 1495 : 1580, textAlign: 'center', fontFamily: fonts.ui, fontWeight: 900, fontSize: 120, color: '#FFFFFF', letterSpacing: 2, WebkitTextStroke: `10px ${colors.ink}`, paintOrder: 'stroke fill', scale: meme * (1 - out), rotate: `${Math.sin(frame / 3) * 2}deg`}}>
        {text || 'WOOOOW'}
      </div>
    </AbsoluteFill>
  );
};

// ---------- 15. Waitlist card: a cursor clicks "Join the waitlist", the button turns into a tick.
// label = "x,y,click,noteSize" (top left of the card, seconds of the click, size of the handwritten line, default 100),
// text = optional handwritten line after the click. Option (2026-11-07, a Follow button): text "line|title|button|done"
// sets the card's own words, for example "for more free AI tools|the projects folder|Follow|Following"; the icon is
// then orange (brand) instead of the Claude-style spark colour.
export const WaitlistCard: React.FC<EffectProps> = ({text, label}) => {
  const {frame, d, sec} = useProgress();
  const [x, y, click, noteSize] = nums(label, [600, 330, 1.6, 100]);
  const custom = (text || '').includes('|');
  const [line, title, button, doneLabel] = custom ? [...text.split('|').map((s) => s.trim()), '', '', '', ''] : [text, '', '', ''];
  const titleWords = (title || 'Claude Projects').split(' ');
  const inP = pop(frame, 0, sec(0.45));
  const out = ease(frame, d - sec(0.3), d, easeIn);
  const move = ease(frame, sec(click - 0.7), sec(click), inOut);
  const press = interpolate(frame, [sec(click), sec(click + 0.08), sec(click + 0.2)], [1, 0.9, 1], clamp);
  const done = pop(frame, sec(click + 0.1), sec(click + 0.45));
  const note = pop(frame, sec(click + 0.4), sec(click + 0.8));
  const bob = Math.sin(frame / 13) * 6;
  const cw = 420;
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      <div style={{position: 'absolute', left: x, top: y + bob, width: cw, borderRadius: 44, background: colors.lightLilac, border: `5px solid ${colors.ink}`, boxShadow: shadow, padding: 30, scale: 0.4 + 0.6 * inP, opacity: Math.min(1, inP * 1.5), rotate: '3deg'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
          <div style={{width: 64, height: 64, borderRadius: 18, background: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
            <Spark size={46} color={custom ? colors.orange : undefined} />
          </div>
          <div style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: 36, color: colors.ink, lineHeight: 1.05}}>{titleWords[0]}<br />{titleWords.slice(1).join(' ')}</div>
        </div>
        <div style={{marginTop: 18, height: 12, width: 300, borderRadius: 6, background: `${colors.ink}30`}} />
        <div style={{marginTop: 10, height: 12, width: 220, borderRadius: 6, background: `${colors.ink}30`}} />
        <div style={{marginTop: 24, height: 90, borderRadius: 999, background: done > 0.5 ? colors.sunset : colors.ink, color: '#FFFFFF', fontFamily: fonts.ui, fontWeight: 800, fontSize: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, scale: press}}>
          {done > 0.5 ? (
            <>
              <svg width={44} height={44} viewBox="0 0 44 44" style={{scale: done}}>
                <path d="M8 23 l10 10 l18 -22" fill="none" stroke="#FFFFFF" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {doneLabel || 'Joined'}
            </>
          ) : (
            button || 'Join the waitlist'
          )}
        </div>
      </div>
      {/* cursor */}
      {/* the tip (6, 4) ends on the centre of the button */}
      <svg width={70} height={90} viewBox="0 0 70 90" style={{position: 'absolute', left: x + cw + 60 - move * 276, top: y + 480 - move * 269 + bob, scale: press * inP, filter: `drop-shadow(0 6px 8px ${colors.ink}55)`}}>
        <path d="M6 4 L6 70 L22 56 L34 84 L46 78 L34 52 L56 52 Z" fill="#FFFFFF" stroke={colors.ink} strokeWidth={5} strokeLinejoin="round" />
      </svg>
      {line ? <Hand text={line} size={noteSize} color={colors.sunset} style={{left: x - 20, top: y + 440 + bob, rotate: '-5deg', scale: note, transformOrigin: '0% 50%', textShadow: `0 4px 10px ${colors.ink}66`}} /> : null}
    </AbsoluteFill>
  );
};

// ---------- 16. Claude Projects demo. A drawn window in
// Claude's style: click Projects in the sidebar, then New project; a message is typed to the coordinator; threads
// appear on the side and a job card flies to each one. Arrows with handwritten notes point at the coordinator and
// at the threads, and the coordinator character pops in. All drawn by us (not a screenshot).
// label = "top,tProjects,tNew,tType,tSend,tArrow1,tMascot,tThreads" (top y of the window, then seconds from the start).
// text = "message|thread 1|thread 2|thread 3|note 1|note 2".
const ui = {bg: '#FAF9F5', side: '#F0EEE6', line: '#1F1E1D22', ink: '#1F1E1D', grey: '#73716B', accent: '#D97757'};
const Cursor: React.FC<{x: number; y: number; o: number}> = ({x, y, o}) => (
  <svg width={46} height={56} viewBox="0 0 46 56" style={{position: 'absolute', left: x - 6, top: y - 4, opacity: o, filter: `drop-shadow(0 4px 6px ${colors.ink}55)`}}>
    <path d="M6 4 L6 44 L16 34 L24 52 L32 48 L24 31 L38 31 Z" fill="#FFFFFF" stroke={ui.ink} strokeWidth={4} strokeLinejoin="round" />
  </svg>
);
const Crown: React.FC<{size: number}> = ({size}) => (
  <svg width={size} height={size} viewBox="0 0 60 60">
    <circle cx={30} cy={30} r={28} fill="#FFE7D6" stroke={ui.ink} strokeWidth={3} />
    <path d="M14 38 L17 20 L25 28 L30 16 L35 28 L43 20 L46 38 Z" fill="#FFD54A" stroke={ui.ink} strokeWidth={3} strokeLinejoin="round" />
  </svg>
);
export const ProjectsDemo: React.FC<EffectProps> = ({text, label}) => {
  const {frame, fps, d, sec} = useProgress();
  const t = frame / fps;
  const [top, tProj, tNew, tType, tSend, tArrow1, tMascot, tThreads] = nums(label, [350, 0.9, 1.6, 2.1, 3.75, 2.4, 4.2, 5.2]);
  const [msg, th1, th2, th3, note1, note2] = parts(text, ['Edit my reel about Claude Projects', 'Thread 1 · Script', 'Thread 2 · Captions', 'Thread 3 · Animations', 'your manager!', 'the experts']);
  const threads = [th1, th2, th3];
  const X = 50;
  const W = 980;
  const H = 460;
  const SW = 220; // sidebar
  const MX = X + SW; // main area left
  const CW = 440; // coordinator chat width
  const TX = MX + CW; // threads panel left
  const inP = pop(frame, 0, sec(0.4));
  const out = ease(frame, d - sec(0.3), d, easeIn);
  const tOpen = tNew + 0.25;
  const page = t < tProj + 0.1 ? 'home' : t < tOpen ? 'projects' : 'project';
  // cursor path: centre -> Projects -> New project -> message box, then it fades
  const pts: [number, number, number][] = [
    [0, X + 640, top + 330],
    [tProj - 0.05, X + 92, top + 205],
    [tNew - 0.05, X + W - 120, top + 92],
    [tType - 0.1, MX + 200, top + H - 50],
  ];
  let cx = pts[0][1];
  let cy = pts[0][2];
  for (let i = 1; i < pts.length; i++) {
    const k = interpolate(t, [pts[i - 1][0] + 0.15, pts[i][0]], [0, 1], {...clamp, easing: inOut});
    if (t >= pts[i - 1][0]) {
      cx = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k;
      cy = pts[i - 1][2] + (pts[i][2] - pts[i - 1][2]) * k;
    }
  }
  const cursorO = Math.min(inP, 1 - ease(frame, sec(tType + 0.1), sec(tType + 0.4)));
  const ripple = (at: number, x: number, y: number) => {
    const p = interpolate(t, [at, at + 0.45], [0, 1], clamp);
    return p > 0 && p < 1 ? <div style={{position: 'absolute', left: x - 40 * p, top: y - 40 * p, width: 80 * p, height: 80 * p, borderRadius: '50%', border: `5px solid ${colors.sunset}`, opacity: 1 - p}} /> : null;
  };
  const typed = msg.slice(0, Math.max(0, Math.floor(interpolate(t, [tType, tSend - 0.15], [0, msg.length], clamp))));
  const sent = t >= tSend;
  const reply = pop(frame, sec(tSend + 0.5), sec(tSend + 0.8));
  const a1 = ease(frame, sec(tArrow1), sec(tArrow1 + 0.45), inOut);
  const a1out = ease(frame, sec(tMascot - 0.2), sec(tMascot), easeIn);
  const mascot = pop(frame, sec(tMascot), sec(tMascot + 0.45));
  const a2 = ease(frame, sec(tThreads), sec(tThreads + 0.45), inOut);
  const sideItem = (txt: string, y: number, on = false) => (
    <div style={{position: 'absolute', left: X + 18, top: top + y, width: SW - 36, padding: '8px 14px', borderRadius: 12, background: on ? '#E4E0D5' : 'transparent', fontFamily: fonts.ui, fontWeight: on ? 700 : 500, fontSize: 24, color: ui.ink}}>{txt}</div>
  );
  // arrow helper (orange, hand-drawn look)
  const arrow = (x1: number, y1: number, x2: number, y2: number, bend: number, p: number) => {
    const mx = (x1 + x2) / 2 - ((y2 - y1) / Math.hypot(x2 - x1, y2 - y1)) * bend;
    const my = (y1 + y2) / 2 + ((x2 - x1) / Math.hypot(x2 - x1, y2 - y1)) * bend;
    const len = Math.hypot(x2 - x1, y2 - y1) * 1.3;
    const ang = Math.atan2(y2 - my, x2 - mx);
    const h1 = [x2 - 36 * Math.cos(ang - 0.5), y2 - 36 * Math.sin(ang - 0.5)];
    const h2 = [x2 - 36 * Math.cos(ang + 0.5), y2 - 36 * Math.sin(ang + 0.5)];
    return (
      <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', filter: `drop-shadow(0 3px 5px ${colors.ink}55)`}}>
        <path d={`M${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`} fill="none" stroke={colors.sunset} strokeWidth={11} strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - p)} />
        <path d={`M${h1[0]} ${h1[1]} L${x2} ${y2} L${h2[0]} ${h2[1]}`} fill="none" stroke={colors.sunset} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" opacity={p > 0.85 ? 1 : 0} />
      </svg>
    );
  };
  const rowY = (i: number) => top + 120 + i * 92;
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      <div style={{position: 'absolute', left: X, top, width: W, height: H, borderRadius: 28, background: ui.bg, overflow: 'hidden', boxShadow: `0 24px 60px #00000066`, border: '3px solid #FFFFFF', scale: 0.85 + 0.15 * inP, opacity: Math.min(1, inP * 1.5)}}>
        {/* sidebar */}
        <div style={{position: 'absolute', left: 0, top: 0, width: SW, height: H, background: ui.side, borderRight: `2px solid ${ui.line}`}} />
        {/* window dots */}
        {[0, 1, 2].map((i) => <div key={i} style={{position: 'absolute', left: 20 + i * 22, top: 18, width: 13, height: 13, borderRadius: 7, background: ['#FF5F57', '#FEBC2E', '#28C840'][i]}} />)}
      </div>
      <div style={{position: 'absolute', left: X, top, width: W, height: H, scale: 0.85 + 0.15 * inP, opacity: Math.min(1, inP * 1.5)}}>
        <div style={{position: 'absolute', left: 20, top: 48, display: 'flex', alignItems: 'center', gap: 10}}>
          <Spark size={34} />
          <div style={{fontFamily: 'Georgia, "DejaVu Serif", serif', fontSize: 30, color: ui.ink}}>Claude</div>
        </div>
      </div>
      <div style={{position: 'absolute', inset: 0, scale: 0.85 + 0.15 * inP, transformOrigin: `${X + W / 2}px ${top + H / 2}px`, opacity: Math.min(1, inP * 1.5)}}>
        {sideItem('+  New chat', 100)}
        {sideItem('Chats', 150)}
        {sideItem('Projects', 200, page !== 'home')}
        <div style={{position: 'absolute', left: X + 32, top: top + 268, fontFamily: fonts.ui, fontWeight: 600, fontSize: 18, color: ui.grey}}>Recents</div>
        {[0, 1, 2].map((i) => <div key={i} style={{position: 'absolute', left: X + 32, top: top + 304 + i * 34, width: 150 - i * 24, height: 14, borderRadius: 7, background: '#1F1E1D1C'}} />)}

        {page === 'home' ? (
          <div style={{position: 'absolute', left: MX, top: top + 120, width: W - SW, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 34}}>
            <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
              <Spark size={44} />
              <div style={{fontFamily: 'Georgia, "DejaVu Serif", serif', fontSize: 40, color: ui.ink}}>How can I help you today?</div>
            </div>
            <div style={{width: 600, height: 90, borderRadius: 22, background: '#FFFFFF', border: `2px solid ${ui.line}`}} />
          </div>
        ) : null}

        {page === 'projects' ? (
          <>
            <div style={{position: 'absolute', left: MX + 40, top: top + 66, fontFamily: 'Georgia, "DejaVu Serif", serif', fontSize: 40, color: ui.ink}}>Projects</div>
            <div style={{position: 'absolute', left: X + W - 230, top: top + 66, padding: '10px 20px', borderRadius: 12, background: ui.ink, color: '#FFFFFF', fontFamily: fonts.ui, fontWeight: 700, fontSize: 24, scale: t > tNew && t < tNew + 0.15 ? 0.94 : 1}}>+ New project</div>
            {['Weekly carousel', 'Video editor', 'Brand kit', 'Ideas'].map((n, i) => (
              <div key={n} style={{position: 'absolute', left: MX + 40 + (i % 2) * 360, top: top + 160 + Math.floor(i / 2) * 140, width: 330, height: 116, borderRadius: 18, background: '#FFFFFF', border: `2px solid ${ui.line}`, padding: '18px 22px', fontFamily: fonts.ui, fontWeight: 700, fontSize: 24, color: ui.ink}}>
                {n}
                <div style={{marginTop: 14, height: 12, width: 180, borderRadius: 6, background: '#1F1E1D1C'}} />
              </div>
            ))}
          </>
        ) : null}

        {page === 'project' ? (
          <>
            {/* project title bar */}
            <div style={{position: 'absolute', left: MX + 28, top: top + 22, display: 'flex', alignItems: 'center', gap: 12, fontFamily: fonts.ui, fontWeight: 700, fontSize: 26, color: ui.ink}}>
              <svg width={34} height={28} viewBox="0 0 34 28"><path d="M2 6 C2 3 4 2 6 2 L13 2 L16 6 L28 6 C30 6 32 7 32 10 L32 24 C32 26 30 26 28 26 L6 26 C4 26 2 26 2 24 Z" fill={colors.lilac} stroke={ui.ink} strokeWidth={2.5} /></svg>
              Instagram reel
            </div>
            <div style={{position: 'absolute', left: MX, top: top + 70, width: W - SW, height: 2, background: ui.line}} />
            {/* coordinator chat */}
            <div style={{position: 'absolute', left: MX + 24, top: top + 86, display: 'flex', alignItems: 'center', gap: 12}}>
              <Crown size={46} />
              <div style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: 24, color: ui.ink}}>Coordinator</div>
            </div>
            {sent ? (
              <div style={{position: 'absolute', right: 1080 - TX + 24, top: top + 150, maxWidth: 330, padding: '12px 18px', borderRadius: 18, background: '#E8E4DA', fontFamily: fonts.ui, fontWeight: 600, fontSize: 22, lineHeight: 1.3, color: ui.ink, scale: pop(frame, sec(tSend), sec(tSend + 0.3)), transformOrigin: '100% 100%'}}>{msg}</div>
            ) : null}
            {reply > 0 ? (
              <div style={{position: 'absolute', left: MX + 24, top: top + 262, display: 'flex', gap: 10, alignItems: 'flex-start', scale: reply, transformOrigin: '0% 0%'}}>
                <Crown size={36} />
                <div style={{maxWidth: 320, padding: '12px 18px', borderRadius: 18, background: '#FFFFFF', border: `2px solid ${ui.line}`, fontFamily: fonts.ui, fontWeight: 600, fontSize: 22, lineHeight: 1.3, color: ui.ink}}>On it! I split this into 3 jobs.</div>
              </div>
            ) : null}
            {/* message box */}
            <div style={{position: 'absolute', left: MX + 20, top: top + H - 84, width: CW - 40, height: 64, borderRadius: 18, background: '#FFFFFF', border: `2px solid ${t >= tType && !sent ? ui.accent : ui.line}`, display: 'flex', alignItems: 'center', padding: '0 18px', fontFamily: fonts.ui, fontWeight: 500, fontSize: 22, color: typed && !sent ? ui.ink : ui.grey, whiteSpace: 'nowrap', overflow: 'hidden'}}>
              {sent ? 'Reply…' : typed ? `${typed}${frame % 16 < 8 ? '|' : ''}` : 'Message the coordinator…'}
            </div>
            <div style={{position: 'absolute', left: MX + CW - 70, top: top + H - 74, width: 44, height: 44, borderRadius: 12, background: ui.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFFFFF', fontSize: 26, fontWeight: 800, fontFamily: fonts.ui}}>↑</div>
            {/* threads panel */}
            <div style={{position: 'absolute', left: TX, top: top + 72, width: X + W - TX, height: H - 72, background: '#F4F2EC', borderLeft: `2px solid ${ui.line}`}} />
            <div style={{position: 'absolute', left: TX + 22, top: top + 86, fontFamily: fonts.ui, fontWeight: 800, fontSize: 24, color: ui.ink}}>Threads</div>
            {threads.map((name, i) => {
              const at = tThreads + 0.25 + i * 0.35;
              const p = pop(frame, sec(at + 0.35), sec(at + 0.65));
              const fly = interpolate(t, [at, at + 0.4], [0, 1], {...clamp, easing: inOut});
              const done = t > at + 1.1;
              const [sx, sy] = [MX + 300, top + 290];
              const [ex, ey] = [TX + 40, rowY(i) + 30];
              const bx = sx + (ex - sx) * fly;
              const by = sy + (ey - sy) * fly - Math.sin(Math.PI * fly) * 90;
              return (
                <React.Fragment key={i}>
                  <div style={{position: 'absolute', left: TX + 16, top: rowY(i), width: X + W - TX - 32, height: 74, borderRadius: 16, background: '#FFFFFF', border: `2px solid ${ui.line}`, display: 'flex', alignItems: 'center', gap: 12, padding: '0 14px', scale: p, opacity: Math.min(1, p * 2), transformOrigin: '0% 50%', fontFamily: fonts.ui, fontWeight: 700, fontSize: 21, color: ui.ink, whiteSpace: 'nowrap'}}>
                    <div style={{width: 26, height: 26, borderRadius: 13, flexShrink: 0, background: done ? '#3BB273' : 'transparent', border: done ? 'none' : `4px solid ${ui.accent}`, borderTopColor: done ? undefined : 'transparent', rotate: `${frame * 12}deg`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFFFFF', fontSize: 18}}>{done ? '✓' : ''}</div>
                    {name}
                  </div>
                  {fly > 0 && fly < 1 ? (
                    <div style={{position: 'absolute', left: bx - 30, top: by - 22, width: 60, height: 44, borderRadius: 8, background: '#FFFFFF', border: `4px solid ${colors.ink}`, rotate: `${(fly - 0.5) * 30}deg`, boxShadow: shadow}}>
                      <div style={{margin: '8px 7px 0', height: 6, borderRadius: 3, background: colors.sunset}} />
                      <div style={{margin: '5px 7px 0', height: 6, width: 26, borderRadius: 3, background: `${colors.ink}55`}} />
                    </div>
                  ) : null}
                </React.Fragment>
              );
            })}
          </>
        ) : null}
        {ripple(tProj, X + 92, top + 222)}
        {ripple(tNew, X + W - 120, top + 92)}
        <Cursor x={cx} y={cy} o={cursorO} />
      </div>
      {/* arrow 1: "your manager!" at the coordinator */}
      {a1 > 0 && a1out < 1 ? (
        <div style={{position: 'absolute', inset: 0, opacity: 1 - a1out}}>
          {arrow(MX + 130, top + 250, MX + 60, top + 140, 40, a1)}
          <Hand text={note1} size={96} color={colors.sunset} style={{left: MX + 60, top: top + 250, rotate: '-6deg', scale: pop(frame, sec(tArrow1 + 0.2), sec(tArrow1 + 0.55)), transformOrigin: '0% 0%', textShadow: `0 3px 8px ${colors.ink}55`}} />
        </div>
      ) : null}
      {/* the coordinator character pops in at the bottom left */}
      <div style={{position: 'absolute', left: X - 10, top: top + 250, scale: mascot, transformOrigin: '50% 100%', filter: `drop-shadow(${shadow})`}}>
        <Coordinator size={150} wave={Math.sin(frame / 6) * 6} />
      </div>
      {/* arrow 2: "the experts" at the threads */}
      {a2 > 0 ? (
        <div style={{position: 'absolute', inset: 0}}>
          {arrow(TX + 40, top + H + 10, TX + 24, rowY(0) + 20, -70, a2)}
          <Hand text={note2} size={92} color={colors.sunset} style={{left: TX + 60, top: top + H - 70, rotate: '-5deg', scale: pop(frame, sec(tThreads + 0.2), sec(tThreads + 0.55)), transformOrigin: '0% 100%', textShadow: `0 3px 8px ${colors.ink}55`}} />
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

// ---------- 17. Question marks (2026-10-29): several handwritten question marks pop in one after the other
// around their head, wiggle and float up a little, then shrink away. label = "x,y" (middle of their head), text = the mark.
export const QuestionMarks: React.FC<EffectProps> = ({text, label}) => {
  const {frame, d, sec} = useProgress();
  const [x, y] = nums(label, [440, 780]);
  const out = ease(frame, d - sec(0.25), d, easeIn);
  const marks = [
    {dx: -370, dy: -330, size: 400, color: colors.sunset, rot: -14},
    {dx: 320, dy: -480, size: 300, color: colors.lilac, rot: 14},
    {dx: -40, dy: -520, size: 240, color: '#E6D5FA', rot: -6},
    {dx: 360, dy: -220, size: 230, color: colors.sunset, rot: 18},
    {dx: -360, dy: 120, size: 200, color: colors.lilac, rot: -20},
  ];
  return (
    <AbsoluteFill>
      {marks.map((m, i) => {
        const at = sec(i * 0.14);
        if (frame < at) return null;
        const t = frame - at;
        return (
          <Hand key={i} text={text || '?'} size={m.size} color={m.color}
            style={{left: x + m.dx, top: y + m.dy - t * 0.8 + Math.sin(t / 6 + i) * 8, rotate: `${m.rot + Math.sin(t / 3.2 + i * 1.7) * 9}deg`,
              scale: pop(frame, at, at + sec(0.3)) * (1 - out), transformOrigin: '50% 90%', textShadow: `0 6px 18px ${colors.ink}66`}} />
        );
      })}
    </AbsoluteFill>
  );
};
