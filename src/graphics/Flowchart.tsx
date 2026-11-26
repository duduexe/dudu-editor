import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, easeOut, fonts, outline, safe} from '../brand';
import {clamp, exit, toFrames} from '../anim';

// Steps stacked top to bottom (fits 9:16): a box pops in, then the arrow to the next box draws.
export const flowchartSchema = z.object({
  steps: z.array(z.string().min(1)).min(2).max(4),
  highlight: z.number().int().min(-1).default(-1).describe('Index of the Sunset box; -1 = none.'),
  stepDuration: z.number().positive().default(0.7).describe('Seconds per step.'),
  y: z.number().default(320),
});

const BOX_H = 150;
const ARROW_H = 90;
const W = 1080 - safe.side * 2;

export const Flowchart: React.FC<z.infer<typeof flowchartSchema>> = ({steps, highlight, stepDuration, y}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const out = exit(frame, durationInFrames - s(0.35), durationInFrames, easeIn);

  return (
    <AbsoluteFill style={{opacity: out.opacity, translate: out.translate}}>
      {steps.map((text, i) => {
        const at = s(0.2 + i * stepDuration);
        const pop = interpolate(frame, [at, at + s(0.35)], [0, 1], {...clamp, easing: bounceSettle});
        const shadow = interpolate(frame, [at + s(0.1), at + s(0.4)], [0, 12], {...clamp, easing: bounceSettle});
        const top = y + i * (BOX_H + ARROW_H);
        const hl = i === highlight;
        const arrowAt = at + s(0.35);
        const draw = interpolate(frame, [arrowAt, arrowAt + s(0.3)], [1, 0], {...clamp, easing: easeOut});
        const headIn = interpolate(frame, [arrowAt + s(0.2), arrowAt + s(0.35)], [0, 1], {...clamp, easing: bounceSettle});
        return (
          <React.Fragment key={i}>
            <div
              style={{
                position: 'absolute',
                left: safe.side + 40,
                width: W - 80,
                top,
                height: BOX_H,
                boxSizing: 'border-box',
                display: 'flex',
                alignItems: 'center',
                gap: 26,
                padding: '0 34px',
                borderRadius: 36,
                border: `${outline}px solid ${colors.ink}`,
                background: hl ? colors.sunset : colors.veryLightLilac,
                boxShadow: `${shadow}px ${shadow}px 0 ${colors.lilac}`,
                scale: pop,
                opacity: Math.min(1, pop * 4),
              }}
            >
              <div style={{width: 76, height: 76, flexShrink: 0, borderRadius: 99, background: hl ? colors.veryLightLilac : colors.lightLilac, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: fonts.ui, fontWeight: 800, fontSize: 40, color: colors.ink}}>
                {i + 1}
              </div>
              <div style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: 46, lineHeight: '54px', color: colors.ink}}>{text}</div>
            </div>
            {i < steps.length - 1 ? (
              <svg width={80} height={ARROW_H} viewBox={`0 0 80 ${ARROW_H}`} style={{position: 'absolute', left: 540 - 40, top: top + BOX_H, overflow: 'visible'}}>
                <path d={`M 40 12 L 40 ${ARROW_H - 14}`} pathLength={1} stroke={colors.lightLilac} strokeWidth={10} strokeLinecap="round" fill="none" strokeDasharray={1} strokeDashoffset={draw} />
                <path d={`M 22 ${ARROW_H - 32} L 40 ${ARROW_H - 12} L 58 ${ARROW_H - 32}`} stroke={colors.lightLilac} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={headIn} />
              </svg>
            ) : null}
          </React.Fragment>
        );
      })}
    </AbsoluteFill>
  );
};
