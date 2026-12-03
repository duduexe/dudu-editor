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
  // Cover editor: a drawn line around a cut-out (a see-through PNG), any colour.
  outline: z.number().min(0).max(60).default(0).describe('Line around the shape of a see-through picture, in px (0 = none).'),
  outlineColor: z.string().default('#FFFFFF'),
  still: z.boolean().default(false).describe('No movement at all, no fade in or out (the cover block, the user).'),
});

export const Picture: React.FC<z.infer<typeof pictureSchema>> = ({src, width, y, radius, border, borderColor, shadow, animIn, outline = 0, outlineColor = '#FFFFFF', still = false}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const d = Math.round(0.35 * fps);
  const scale = !still && animIn === 'pop' ? interpolate(frame, [0, d], [0.5, 1], {...clamp, easing: bounceSettle}) : 1;
  const opacity = still ? 1 :
    (animIn === 'none' ? 1 : interpolate(frame, [0, animIn === 'fade' ? d : 3], [0, 1], clamp)) *
    interpolate(durationInFrames - frame, [0, Math.round(0.25 * fps)], [0, 1], clamp);
  // The line follows the shape: the see-through edge grown by `outline` px (SVG dilate), filled with the colour, behind the picture.
  const fid = `pic-outline-${src.replace(/[^a-z0-9]/gi, '')}-${outline}`;
  const line = outline > 0;
  return (
    <AbsoluteFill>
      {line ? (
        <svg width={0} height={0} style={{position: 'absolute'}}>
          <filter id={fid} x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
            <feMorphology in="SourceAlpha" operator="dilate" radius={outline} result="grown" />
            <feGaussianBlur in="grown" stdDeviation={Math.max(0.6, outline / 10)} result="soft" />
            <feComponentTransfer in="soft" result="edge">
              <feFuncA type="linear" slope={4} intercept={-1.2} />
            </feComponentTransfer>
            <feFlood floodColor={outlineColor} />
            <feComposite in2="edge" operator="in" result="ring" />
            <feMerge>
              <feMergeNode in="ring" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </svg>
      ) : null}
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
          boxShadow: shadow && !line ? '0 12px 36px rgba(69,39,133,0.35)' : undefined,
          filter: line ? `url(#${fid})${shadow ? ' drop-shadow(0 12px 30px rgba(69,39,133,0.35))' : ''}` : undefined,
        }}
      />
    </AbsoluteFill>
  );
};
