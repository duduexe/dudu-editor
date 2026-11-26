import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, random, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, fonts, safe} from '../brand';
import {clamp, exit, toFrames} from '../anim';
import {HandText} from './HandText';

// Torn sheet of lined paper; handwritten lines write on left to right.
// Text stays straight (DESIGN.md rule).
export const paperNoteSchema = z.object({
  lines: z.array(z.string().min(1)).min(1).max(6),
  lineDuration: z.number().positive().default(0.6).describe('Seconds to write one line.'),
  y: z.number().default(300),
  seed: z.string().default('note').describe('Changes the shape of the torn edges.'),
});

const W = 1080 - safe.side * 2 + 120;
const LINE_H = 120;

// Jagged top and bottom edges, the same on every frame (seeded random).
const tornPath = (w: number, h: number, seed: string) => {
  const step = 24;
  const top: string[] = [];
  const bottom: string[] = [];
  for (let px = 0; px <= w; px += step) top.push(`${px} ${random(`${seed}t${px}`) * 14}`);
  for (let px = w; px >= 0; px -= step) bottom.push(`${px} ${h - random(`${seed}b${px}`) * 14}`);
  return `M ${top.join(' L ')} L ${bottom.join(' L ')} Z`;
};

export const PaperNote: React.FC<z.infer<typeof paperNoteSchema>> = ({lines, lineDuration, y, seed}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const out = exit(frame, durationInFrames - s(0.35), durationInFrames, easeIn);
  const h = lines.length * LINE_H + 120;
  const slide = interpolate(frame, [0, s(0.45)], [-W - 100, 0], {...clamp, easing: bounceSettle});
  return (
    <AbsoluteFill style={{opacity: out.opacity, translate: out.translate}}>
      <div style={{position: 'absolute', left: (1080 - W) / 2, top: y, width: W, height: h, translate: `${slide}px 0px`, filter: `drop-shadow(0 12px 18px ${colors.ink}55)`}}>
        <svg width={W} height={h} style={{position: 'absolute', inset: 0}}>
          <path d={tornPath(W, h, seed)} fill={colors.veryLightLilac} />
          {Array.from({length: lines.length + 1}).map((_, i) => (
            <line key={i} x1={0} x2={W} y1={70 + i * LINE_H} y2={70 + i * LINE_H} stroke={colors.lightLilac} strokeWidth={3} />
          ))}
          <line x1={W - 110} x2={W - 110} y1={10} y2={h - 10} stroke={colors.sunset} strokeWidth={3} opacity={0.6} />
          {[0.25, 0.5, 0.75].map((p) => (
            <circle key={p} cx={W - 60} cy={h * p} r={14} fill={colors.ink} opacity={0.8} />
          ))}
        </svg>
        {lines.map((l, i) => {
          const at = s(0.5 + i * lineDuration);
          const p = interpolate(frame, [at, at + s(lineDuration)], [0, 100], clamp);
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: 60,
                top: 70 + i * LINE_H - 112,
                fontFamily: fonts.handwritten,
                fontSize: 140,
                lineHeight: '140px',
                color: colors.sunset,
                whiteSpace: 'nowrap',
                clipPath: `inset(-20% ${100 - p}% -20% 0)`,
              }}
            >
              <HandText text={l} />
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
