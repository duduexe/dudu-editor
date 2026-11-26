import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, easeOut, fonts} from '../brand';
import {clamp, exit, toFrames} from '../anim';

export const calloutSchema = z.object({
  text: z.string().min(1).describe('Handwritten note.'),
  x: z.number().describe('Left of the note in px.'),
  y: z.number().describe('Top of the note in px.'),
  mark: z.enum(['arrow', 'circle', 'underline']).default('arrow'),
  targetX: z.number().describe('Arrow tip, or center of the circle / underline, in px.'),
  targetY: z.number(),
  targetWidth: z.number().default(320).describe('Width of the circle or underline.'),
  targetHeight: z.number().default(160).describe('Height of the circle.'),
});

// Hand-drawn feel: a slightly uneven ellipse that overshoots its start.
const ellipsePath = (cx: number, cy: number, w: number, h: number) => {
  const rx = w / 2;
  const ry = h / 2;
  return `M ${cx - rx * 0.2} ${cy - ry * 1.02}
    C ${cx + rx * 0.7} ${cy - ry * 1.12}, ${cx + rx * 1.08} ${cy - ry * 0.4}, ${cx + rx * 1.02} ${cy + ry * 0.15}
    C ${cx + rx * 0.95} ${cy + ry * 0.9}, ${cx + rx * 0.1} ${cy + ry * 1.08}, ${cx - rx * 0.5} ${cy + ry * 0.95}
    C ${cx - rx * 1.1} ${cy + ry * 0.75}, ${cx - rx * 1.08} ${cy - ry * 0.3}, ${cx - rx * 0.7} ${cy - ry * 0.85}
    C ${cx - rx * 0.4} ${cy - ry * 1.08}, ${cx + rx * 0.1} ${cy - ry * 1.1}, ${cx + rx * 0.35} ${cy - ry * 0.98}`;
};

export const Callout: React.FC<z.infer<typeof calloutSchema>> = ({text, x, y, mark, targetX, targetY, targetWidth, targetHeight}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const out = exit(frame, durationInFrames - s(0.3), durationInFrames, easeIn);
  const draw = interpolate(frame, [s(0.25), s(0.75)], [1, 0], {...clamp, easing: easeOut});

  // Arrow starts under the middle of the note and bends toward the target.
  const sx = x + 140;
  const sy = y + 110;
  const mx = (sx + targetX) / 2 + (targetY > sy ? -90 : 90);
  const my = (sy + targetY) / 2;
  const angle = Math.atan2(targetY - my, targetX - mx);
  const head = (a: number) => `${targetX - 40 * Math.cos(angle + a)} ${targetY - 40 * Math.sin(angle + a)}`;

  let path = '';
  if (mark === 'arrow') path = `M ${sx} ${sy} Q ${mx} ${my} ${targetX} ${targetY} M ${head(0.5)} L ${targetX} ${targetY} L ${head(-0.5)}`;
  if (mark === 'circle') path = ellipsePath(targetX, targetY, targetWidth, targetHeight);
  if (mark === 'underline') path = `M ${targetX - targetWidth / 2} ${targetY} Q ${targetX} ${targetY + 18} ${targetX + targetWidth / 2} ${targetY - 6}`;

  return (
    <AbsoluteFill style={{opacity: out.opacity}}>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <path d={path} pathLength={1} stroke={colors.sunset} strokeWidth={10} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={1} strokeDashoffset={draw} />
      </svg>
      <div
        style={{
          position: 'absolute',
          left: x,
          top: y,
          fontFamily: fonts.handwritten,
          fontSize: 120,
          lineHeight: 1,
          color: colors.sunset,
          whiteSpace: 'nowrap',
          translate: interpolate(frame, [0, s(0.35)], ['0px 40px', '0px 0px'], {...clamp, easing: bounceSettle}),
          opacity: interpolate(frame, [0, s(0.15)], [0, 1], clamp),
        }}
      >
        {text}
      </div>
    </AbsoluteFill>
  );
};
