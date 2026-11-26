import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn} from '../brand';
import {clamp, exit, toFrames} from '../anim';
import {Media} from './Media';

// Picture-in-picture: a second clip (or image) in a rounded, very light lilac frame.
export const insetClipSchema = z.object({
  src: z.string().min(1).describe('Video or image inside public/.'),
  trimStart: z.number().min(0).default(0),
  x: z.number().default(560),
  y: z.number().default(300),
  width: z.number().default(400),
  height: z.number().default(520),
  border: z.number().min(0).default(12),
});

export const InsetClip: React.FC<z.infer<typeof insetClipSchema>> = ({src, trimStart, x, y, width, height, border}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const out = exit(frame, durationInFrames - s(0.35), durationInFrames, easeIn);
  const pop = interpolate(frame, [0, s(0.45)], [0, 1], {...clamp, easing: bounceSettle});
  return (
    <AbsoluteFill style={{opacity: out.opacity}}>
      <div
        style={{
          position: 'absolute',
          left: x,
          top: y,
          width,
          height,
          borderRadius: 44,
          overflow: 'hidden',
          boxSizing: 'border-box',
          border: `${border}px solid ${colors.veryLightLilac}`,
          background: colors.veryLightLilac,
          boxShadow: `0 10px 30px ${colors.ink}66`,
          scale: pop,
          transformOrigin: 'top right',
        }}
      >
        <Media src={src} trimStart={trimStart} style={{width: '100%', height: '100%', objectFit: 'cover', borderRadius: 32}} />
      </div>
    </AbsoluteFill>
  );
};
