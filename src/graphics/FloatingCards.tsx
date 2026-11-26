import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn} from '../brand';
import {clamp, toFrames} from '../anim';
import {Media} from './Media';

// Cards (screenshots or clips) fan out from the middle and keep floating gently around the
// speaker. Put one item behind the person cut-out and one in front
// for depth.
export const floatingCardsSchema = z.object({
  cards: z
    .array(
      z.object({
        src: z.string().min(1),
        x: z.number().describe('Center of the card in px.'),
        y: z.number(),
        width: z.number().default(260),
        height: z.number().default(440),
        tilt: z.number().min(-15).max(15).default(0),
      }),
    )
    .min(1)
    .max(8),
  stagger: z.number().min(0).default(0.08),
});

export const FloatingCards: React.FC<z.infer<typeof floatingCardsSchema>> = ({cards, stagger}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const outStart = durationInFrames - s(0.4);
  return (
    <AbsoluteFill>
      {cards.map((c, i) => {
        const at = s(i * stagger);
        const p = interpolate(frame, [at, at + s(0.55)], [0, 1], {...clamp, easing: bounceSettle});
        const q = interpolate(frame, [outStart, durationInFrames], [0, 1], {...clamp, easing: easeIn});
        // Fly out from the center of the frame, back in on exit.
        const cx = 540 + (c.x - 540) * (p * (1 - q));
        const cy = 1100 + (c.y - 1100) * (p * (1 - q));
        // Ambient float: each card bobs on its own phase.
        const bob = Math.sin(frame / fps * 1.6 + i * 1.3) * 12;
        const sway = Math.sin(frame / fps * 1.1 + i * 2.1) * 2;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: cx - c.width / 2,
              top: cy - c.height / 2 + bob,
              width: c.width,
              height: c.height,
              borderRadius: 26,
              overflow: 'hidden',
              boxSizing: 'border-box',
              border: `8px solid ${colors.veryLightLilac}`,
              boxShadow: `0 16px 30px ${colors.ink}66`,
              rotate: `${c.tilt + sway}deg`,
              scale: Math.max(0.01, p * (1 - q)),
            }}
          >
            <Media src={c.src} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top'}} />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
