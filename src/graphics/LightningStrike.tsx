import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, random, useCurrentFrame, useVideoConfig} from 'remotion';
import {colors} from '../brand';

// Lightning Strike (made by Claude with code, 2026-12-01, video 261130_reel_video_2, "an effect that looks like a
// lightning strike"). A jagged bolt with forks cracks down out of the sky (it fades in from the top of the safe zone),
// the whole picture flashes, the bolt flickers two more times like real lightning, sparks and a ring burst where it
// lands, then small electric crackles fade out. Several strikes can be set, each with its own time and place.
// Colours: white core, light lilac and lilac glow, orange and lime sparks. Pair it with a thunder sound.

const strikeSchema = z.object({
  at: z.number().min(0).default(0.15).describe('Seconds after the item start when this bolt hits.'),
  x1: z.number().default(330).describe('Where the bolt comes from (top), px on the 1080 x 1920 frame.'),
  y1: z.number().default(250),
  x2: z.number().default(230).describe('Where the bolt lands, px.'),
  y2: z.number().default(1110),
  size: z.number().min(0.2).max(2).default(1).describe('Thickness and strength: 1 = main strike, 0.6 = a smaller one far away.'),
  forks: z.number().int().min(0).max(6).default(3).describe('Number of side branches.'),
});

export const lightningStrikeSchema = z.object({
  strikes: z.array(strikeSchema).default([{at: 0.15, x1: 330, y1: 250, x2: 230, y2: 1110, size: 1, forks: 3}]),
  flash: z.number().min(0).max(1).default(0.5).describe('Strength of the white flash over the whole picture (0 = none).'),
  sparks: z.boolean().default(true).describe('Sparks and a ring where the bolt lands.'),
  crackle: z.boolean().default(true).describe('Small electric crackles after the strike.'),
  seed: z.number().default(7).describe('Change it for another bolt shape.'),
});

type Pt = [number, number];

// Midpoint displacement: a straight line broken again and again into a jagged lightning path.
const boltPath = (a: Pt, b: Pt, seed: string, rough = 0.2, levels = 6): Pt[] => {
  let pts: Pt[] = [a, b];
  let amp = Math.hypot(b[0] - a[0], b[1] - a[1]) * rough;
  for (let l = 0; l < levels; l++) {
    const next: Pt[] = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[i + 1];
      const len = Math.hypot(x2 - x1, y2 - y1) || 1;
      const nx = -(y2 - y1) / len;
      const ny = (x2 - x1) / len;
      const off = (random(`${seed}-${l}-${i}`) - 0.5) * 2 * amp;
      next.push([(x1 + x2) / 2 + nx * off, (y1 + y2) / 2 + ny * off], pts[i + 1]);
    }
    pts = next;
    amp *= 0.52;
  }
  return pts;
};

// Every point stays inside the Instagram safe zone sideways (left 70, right 55).
const toD = (pts: Pt[]) => pts.map((p, i) => `${i ? 'L' : 'M'} ${Math.min(1022, Math.max(76, p[0])).toFixed(1)} ${p[1].toFixed(1)}`).join(' ');

// How bright a bolt is u seconds after it hits: the main hit, two re-flashes, then a fading afterglow.
const PEAKS: [number, number, number][] = [
  [0, 1, 0.1],
  [0.18, 0.85, 0.08],
  [0.4, 0.6, 0.12],
];
const brightness = (u: number) => {
  if (u < 0) return 0;
  let v = 0;
  for (const [at, amp, tau] of PEAKS) if (u >= at) v = Math.max(v, amp * Math.exp(-(u - at) / tau));
  // a soft afterglow so the bolt does not vanish in one frame
  v = Math.max(v, 0.35 * Math.max(0, 1 - u / 0.85));
  return v;
};

export const LightningStrike: React.FC<z.infer<typeof lightningStrikeSchema>> = ({strikes, flash, sparks, crackle, seed}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const t = frame / fps;

  // Whole-picture flash: the strongest strike right now, scaled by its size.
  const flashNow = Math.min(1, Math.max(0, ...strikes.map((s) => brightness(t - s.at) * Math.min(1, s.size) * (t - s.at < 0.02 ? 1 : 0.8))));

  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      {flash > 0 && flashNow > 0.01 ? (
        <AbsoluteFill style={{background: '#FFFFFF', opacity: flash * Math.pow(flashNow, 1.6)}} />
      ) : null}
      <svg width={width} height={height} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
        <defs>
          <filter id="ls-glow-wide" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="22" />
          </filter>
          <filter id="ls-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="7" />
          </filter>
          <radialGradient id="ls-land">
            <stop offset="0" stopColor={colors.lightLilacNew} stopOpacity="0.9" />
            <stop offset="0.45" stopColor={colors.lilacNew} stopOpacity="0.45" />
            <stop offset="1" stopColor={colors.lilacNew} stopOpacity="0" />
          </radialGradient>
        </defs>
        {strikes.map((s, si) => {
          const u = t - s.at;
          const b = brightness(u);
          // A faint leader flicker just before the hit.
          const lead = u < 0 && u > -0.1 ? 0.25 * random(`lead-${seed}-${si}-${frame}`) : 0;
          if (b < 0.02 && lead === 0 && !(crackle && u > 0 && u < 1.6)) return null;
          const key = `${seed}-${si}`;
          const main = boltPath([s.x1, s.y1], [s.x2, s.y2], `m-${key}`);
          const forks: {pts: Pt[]; from: number}[] = [];
          for (let f = 0; f < s.forks; f++) {
            const from = Math.floor(main.length * (0.22 + 0.55 * random(`fi-${key}-${f}`)));
            const p = main[from];
            const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1) * (0.18 + 0.2 * random(`fl-${key}-${f}`));
            const side = f % 2 === 0 ? -1 : 1;
            const ang = Math.atan2(s.y2 - s.y1, s.x2 - s.x1) + side * (0.45 + 0.4 * random(`fa-${key}-${f}`));
            // fork ends stay inside the Instagram safe zone (left 70, right 55)
            const ex = Math.min(1000, Math.max(100, p[0] + Math.cos(ang) * len));
            forks.push({pts: boltPath(p, [ex, p[1] + Math.sin(ang) * len], `f-${key}-${f}`, 0.24, 5), from: from / main.length});
          }
          // The bolt draws from the top down in about 2 frames.
          const reveal = Math.min(1, Math.max(0, u / 0.07));
          const op = Math.min(1, b * 1.5) + lead;
          const w = s.size;
          const maskId = `ls-fade-${si}`;
          const strokes = (d: string, k: number, rv: number, id = 'b') => (
            <g key={id}>
              <path d={d} pathLength={1} strokeDasharray={`${rv} 1`} fill="none" stroke={colors.lilacNew} strokeWidth={46 * w * k} strokeLinecap="round" strokeLinejoin="round" opacity={0.55} filter="url(#ls-glow-wide)" />
              <path d={d} pathLength={1} strokeDasharray={`${rv} 1`} fill="none" stroke={colors.lightLilacNew} strokeWidth={16 * w * k} strokeLinecap="round" strokeLinejoin="round" opacity={0.85} filter="url(#ls-glow)" />
              <path d={d} pathLength={1} strokeDasharray={`${rv} 1`} fill="none" stroke="#FFFFFF" strokeWidth={Math.max(1.5, 5.5 * w * k)} strokeLinecap="round" strokeLinejoin="round" />
            </g>
          );
          // Sparks and ring where it lands.
          const sp: React.ReactNode[] = [];
          if (sparks && u >= 0.03 && u < 0.75) {
            const su = u - 0.03;
            for (let i = 0; i < 16; i++) {
              const a = -Math.PI * (0.05 + 0.9 * random(`sa-${key}-${i}`));
              const v = (180 + 300 * random(`sv-${key}-${i}`)) * w;
              const x = s.x2 + Math.cos(a) * v * su;
              const y = s.y2 + Math.sin(a) * v * su + 900 * su * su;
              const vx = Math.cos(a) * v;
              const vy = Math.sin(a) * v + 1800 * su;
              const vl = Math.hypot(vx, vy) || 1;
              const tail = 26 * w;
              const life = Math.max(0, 1 - su / (0.45 + 0.25 * random(`sl-${key}-${i}`)));
              if (life <= 0) continue;
              const col = i % 3 === 0 ? colors.lime : i % 3 === 1 ? colors.orange : '#FFFFFF';
              sp.push(<line key={`s${i}`} x1={x} y1={y} x2={x - (vx / vl) * tail} y2={y - (vy / vl) * tail} stroke={col} strokeWidth={5 * w} strokeLinecap="round" opacity={life} />);
            }
            const ring = Math.min(1, su / 0.4);
            sp.push(<circle key="ring" cx={s.x2} cy={s.y2} r={24 + 110 * w * (1 - Math.pow(1 - ring, 3))} fill="none" stroke={colors.lightLilacNew} strokeWidth={8 * w * (1 - ring) + 1} opacity={0.8 * (1 - ring)} />);
          }
          // Little electric crackles near the landing point and along the bolt after the hit.
          const cr: React.ReactNode[] = [];
          if (crackle && u > 0.45 && u < 1.6) {
            const env = Math.max(0, 1 - (u - 0.45) / 1.15);
            const slot = Math.floor(u * 12);
            for (let c = 0; c < 2; c++) {
              if (random(`cs-${key}-${slot}-${c}`) > 0.55) continue;
              const anchor = main[Math.floor(main.length * (0.45 + 0.55 * random(`cp-${key}-${slot}-${c}`)))];
              const ang = random(`ca-${key}-${slot}-${c}`) * Math.PI * 2;
              const len = (50 + 80 * random(`cl-${key}-${slot}-${c}`)) * w;
              const arc = boltPath(anchor, [anchor[0] + Math.cos(ang) * len, anchor[1] + Math.sin(ang) * len], `c-${key}-${slot}-${c}`, 0.3, 4);
              cr.push(<g key={`c${c}`} opacity={env}>{strokes(toD(arc), 0.32, 1)}</g>);
            }
          }
          const landGlow = Math.min(1, b * 1.3);
          return (
            <g key={si}>
              <defs>
                <linearGradient id={`${maskId}-g`} gradientUnits="userSpaceOnUse" x1="0" y1={s.y1} x2="0" y2={s.y1 + 120}>
                  <stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
                  <stop offset="1" stopColor="#FFFFFF" stopOpacity="1" />
                </linearGradient>
                <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="1080" height="1920">
                  <rect x="0" y="0" width="1080" height="1920" fill={`url(#${maskId}-g)`} />
                </mask>
              </defs>
              {landGlow > 0.02 && reveal >= 1 ? (
                <ellipse cx={s.x2} cy={s.y2} rx={190 * w} ry={120 * w} fill="url(#ls-land)" opacity={landGlow} />
              ) : null}
              <g mask={`url(#${maskId})`} opacity={op}>
                {strokes(toD(main), 1, reveal)}
                {forks.map((f, fi) => strokes(toD(f.pts), 0.55, Math.min(1, Math.max(0, (reveal - f.from) / Math.max(0.05, 1 - f.from))), `f${fi}`))}
              </g>
              {sp}
              {cr}
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};
