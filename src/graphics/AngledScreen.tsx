import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn} from '../brand';
import {clamp, exit, toFrames} from '../anim';
import {Media} from './Media';

// A screen recording (or screenshot) on a tilted, see-through panel beside the speaker.
// It sits over the video; putting it truly behind the speaker needs a person cut-out (not built yet).
export const angledScreenSchema = z.object({
  src: z.string().min(1).describe('Video or image inside public/.'),
  trimStart: z.number().min(0).default(0),
  side: z.enum(['left', 'right']).default('left').describe('Side of the frame the panel sits on.'),
  y: z.number().default(380),
  width: z.number().default(640),
  height: z.number().default(820),
  angle: z.number().min(0).max(45).default(22).describe('Tilt in degrees.'),
  opacity: z.number().min(0.3).max(1).default(0.85),
  // Sort Me, 2026-11-02: angle 0 = a flat panel (no drift), and a zoom on one part of the recording.
  zoom: z.number().min(1).max(6).default(1).describe('Zoom into the recording (1 = all of it).'),
  focusX: z.number().min(0).max(100).default(0).describe('Point of the panel (% from the left) that stays in place while zoomed.'),
  focusY: z.number().min(0).max(100).default(0).describe('Point of the panel (% from the top) that stays in place while zoomed.'),
});

export const AngledScreen: React.FC<z.infer<typeof angledScreenSchema>> = ({src, trimStart, side, y, width, height, angle, opacity, zoom, focusX, focusY}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const out = exit(frame, durationInFrames - s(0.35), durationInFrames, easeIn);
  const inn = interpolate(frame, [0, s(0.55)], [0, 1], {...clamp, easing: bounceSettle});
  const dir = side === 'left' ? 1 : -1;
  // Slow ambient drift so the panel never looks frozen.
  const drift = angle === 0 ? 0 : Math.sin(frame / fps) * 1.5;
  return (
    <AbsoluteFill style={{opacity: out.opacity, perspective: 1400}}>
      <div
        style={{
          position: 'absolute',
          top: y,
          [side]: 40,
          width,
          height,
          borderRadius: 36,
          overflow: 'hidden',
          boxSizing: 'border-box',
          border: `8px solid ${colors.veryLightLilac}`,
          opacity: opacity * Math.min(1, inn * 2),
          transformOrigin: side === 'left' ? 'left center' : 'right center',
          transform: `translateX(${(1 - inn) * -dir * 500}px) rotateY(${dir * (angle + drift)}deg)`,
          boxShadow: `0 20px 50px ${colors.ink}80`,
        }}
      >
        <Media src={src} trimStart={trimStart} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top left', transform: zoom > 1 ? `scale(${zoom})` : undefined, transformOrigin: `${focusX}% ${focusY}%`}} />
      </div>
    </AbsoluteFill>
  );
};
