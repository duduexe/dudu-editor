import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors} from '../brand';
import {clamp} from '../anim';

// A picture added with the "Add media" button. Position and size come from the item's layout.
export const pictureSchema = z.object({
  src: z.string().min(1).describe('Image inside public/, e.g. media/photo.png'),
  width: z.number().min(40).default(640),
  y: z.number().default(820).describe('Vertical centre before it is moved.'),
  radius: z.number().min(0).default(24),
  border: z.number().min(0).default(0),
  borderColor: z.string().default(colors.veryLightLilac),
  shadow: z.boolean().default(true),
  animIn: z.enum(['none', 'pop', 'fade']).default('pop'),
});

export const Picture: React.FC<z.infer<typeof pictureSchema>> = ({src, width, y, radius, border, borderColor, shadow, animIn}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const d = Math.round(0.35 * fps);
  const scale = animIn === 'pop' ? interpolate(frame, [0, d], [0.5, 1], {...clamp, easing: bounceSettle}) : 1;
  const opacity =
    (animIn === 'none' ? 1 : interpolate(frame, [0, animIn === 'fade' ? d : 3], [0, 1], clamp)) *
    interpolate(durationInFrames - frame, [0, Math.round(0.25 * fps)], [0, 1], clamp);
  return (
    <AbsoluteFill>
      <Img
        src={staticFile(src)}
        style={{
          position: 'absolute',
          left: 540 - width / 2,
          top: y,
          width,
          transform: `translateY(-50%) scale(${scale})`,
          opacity,
          borderRadius: radius,
          border: border > 0 ? `${border}px solid ${borderColor}` : undefined,
          boxShadow: shadow ? '0 12px 36px rgba(69,39,133,0.35)' : undefined,
        }}
      />
    </AbsoluteFill>
  );
};
