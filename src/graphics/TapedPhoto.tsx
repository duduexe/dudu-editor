import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn} from '../brand';
import {clamp, exit, toFrames} from '../anim';
import {Media} from './Media';

// A photo or clip in a light paper frame that drops in, then a strip of tape lands on top
//.
export const tapedPhotoSchema = z.object({
  src: z.string().min(1).describe('Image or video inside public/.'),
  trimStart: z.number().min(0).default(0),
  x: z.number().default(110),
  y: z.number().default(820),
  width: z.number().default(560),
  height: z.number().default(440),
  tilt: z.number().min(-8).max(8).default(-3).describe('Small tilt of the photo in degrees (no text on it).'),
});

export const TapedPhoto: React.FC<z.infer<typeof tapedPhotoSchema>> = ({src, trimStart, x, y, width, height, tilt}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const out = exit(frame, durationInFrames - s(0.35), durationInFrames, easeIn);
  const drop = interpolate(frame, [0, s(0.45)], [-260, 0], {...clamp, easing: bounceSettle});
  const tape = interpolate(frame, [s(0.35), s(0.6)], [0, 1], {...clamp, easing: bounceSettle});
  const border = 22;
  return (
    <AbsoluteFill style={{opacity: out.opacity, translate: out.translate}}>
      <div
        style={{
          position: 'absolute',
          left: x,
          top: y,
          width,
          height,
          boxSizing: 'border-box',
          padding: border,
          background: colors.veryLightLilac,
          boxShadow: `0 14px 30px ${colors.ink}55`,
          rotate: `${tilt}deg`,
          translate: `0px ${drop}px`,
          opacity: interpolate(frame, [0, 4], [0, 1], clamp),
        }}
      >
        <Media src={src} trimStart={trimStart} style={{width: '100%', height: '100%', objectFit: 'cover', display: 'block'}} />
        {/* Tape strip: semi-transparent with zigzag ends. */}
        <svg
          width={200}
          height={70}
          viewBox="0 0 200 70"
          style={{position: 'absolute', left: width / 2 - 100, top: -34, rotate: '4deg', scale: `${tape} 1`, opacity: tape > 0 ? 1 : 0}}
        >
          <path d="M 6 4 L 0 12 L 6 20 L 0 28 L 6 36 L 0 44 L 6 52 L 0 60 L 6 66 L 194 66 L 200 58 L 194 50 L 200 42 L 194 34 L 200 26 L 194 18 L 200 10 L 194 4 Z" fill={colors.lightLilac} opacity={0.85} />
        </svg>
      </div>
    </AbsoluteFill>
  );
};
