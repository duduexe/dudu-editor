import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {colors} from '../brand';
import {clamp} from '../anim';

// Quick swipe between parts: two rounded kit-color panels sweep across the frame.
// Place it so its middle lands on the cut between two clips.
export const transitionSchema = z.object({
  direction: z.enum(['left', 'right', 'up']).default('left'),
  color: z.enum(['lightLilac', 'lilac', 'sunset', 'veryLightLilac']).default('lightLilac'),
});

const smooth = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export const Transition: React.FC<z.infer<typeof transitionSchema>> = ({direction, color}) => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  // The second panel follows 4 frames later; less when the transition is very short (a few frames).
  const lag = Math.min(4, Math.max(0, Math.floor((durationInFrames - 2) / 2)));
  const panel = (delay: number, fill: string) => {
    // Panel travels from fully off one side to fully off the other side.
    const t = interpolate(frame, [delay, Math.max(delay + 1, durationInFrames - 1 - (lag - delay))], [0, 1], clamp);
    const p = smooth(t) * 2 - 1; // -1 .. 1
    const offset = -p * 130; // percent
    const translate = direction === 'up' ? `0% ${-offset}%` : `${direction === 'left' ? offset : -offset}%  0%`;
    return <div style={{position: 'absolute', inset: direction === 'up' ? '-10% -10%' : '-10% -20%', background: fill, borderRadius: 400, translate}} />;
  };
  return (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      {panel(0, colors.lilac)}
      {panel(lag, colors[color])}
    </AbsoluteFill>
  );
};
