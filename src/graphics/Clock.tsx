import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, easeOut, fonts} from '../brand';
import {clamp, exit, toFrames} from '../anim';
import {HandText} from './HandText';

// Clock whose hand sweeps round, filling a Sunset wedge, with a handwritten time label
//.
export const clockSchema = z.object({
  label: z.string().default('5 min').describe('Handwritten label under the clock; empty hides it.'),
  fill: z.number().min(0).max(1).default(0.5).describe('How far round the hand goes (0..1 of a full turn).'),
  sweepDuration: z.number().positive().default(1.4),
  x: z.number().default(120).describe('Left of the clock in px.'),
  y: z.number().default(560).describe('Top of the clock in px.'),
  size: z.number().default(300),
});

export const Clock: React.FC<z.infer<typeof clockSchema>> = ({label, fill, sweepDuration, x, y, size}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const out = exit(frame, durationInFrames - s(0.35), durationInFrames, easeIn);
  const pop = interpolate(frame, [0, s(0.4)], [0, 1], {...clamp, easing: bounceSettle});
  const turn = interpolate(frame, [s(0.35), s(0.35 + sweepDuration)], [0, fill], {...clamp, easing: easeOut});
  const labelIn = interpolate(frame, [s(0.35 + sweepDuration * 0.6), s(0.35 + sweepDuration * 0.6 + 0.35)], [0, 1], {...clamp, easing: bounceSettle});
  const r = 100;
  const a = turn * Math.PI * 2;
  const end = {x: Math.sin(a) * 86, y: -Math.cos(a) * 86};
  // Wedge from 12 o'clock to the hand.
  const wedge = turn <= 0 ? '' : turn >= 0.999 ? `M 0 -86 A 86 86 0 1 1 -0.01 -86 Z` : `M 0 0 L 0 -86 A 86 86 0 ${turn > 0.5 ? 1 : 0} 1 ${end.x} ${end.y} Z`;

  return (
    <AbsoluteFill style={{opacity: out.opacity, translate: out.translate}}>
      <div style={{position: 'absolute', left: x, top: y, width: size, scale: pop, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
        <svg width={size} height={size} viewBox="-110 -110 220 220">
          <circle r={r} fill={colors.veryLightLilac} stroke={colors.ink} strokeWidth={12} />
          <path d={wedge} fill={colors.sunset} />
          {Array.from({length: 12}).map((_, i) => {
            const t = (i / 12) * Math.PI * 2;
            return <line key={i} x1={Math.sin(t) * 72} y1={-Math.cos(t) * 72} x2={Math.sin(t) * 84} y2={-Math.cos(t) * 84} stroke={colors.ink} strokeWidth={6} strokeLinecap="round" />;
          })}
          <line x1={0} y1={0} x2={0} y2={-58} stroke={colors.ink} strokeWidth={9} strokeLinecap="round" />
          <line x1={0} y1={0} x2={end.x * 0.95} y2={end.y * 0.95} stroke={colors.ink} strokeWidth={7} strokeLinecap="round" />
          <circle r={9} fill={colors.ink} />
        </svg>
        {label ? (
          <div style={{marginTop: 4, fontFamily: fonts.handwritten, fontSize: 170, lineHeight: 1, color: colors.sunset, whiteSpace: 'nowrap', opacity: Math.min(1, labelIn * 3), translate: `0px ${(1 - labelIn) * 30}px`}}>
            <HandText text={label} />
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};
