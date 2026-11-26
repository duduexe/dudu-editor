import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, fonts, safe} from '../brand';
import {clamp, enter, softShadow, toFrames} from '../anim';

export const shrinkToDotSchema = z.object({
  text: z.string().min(1),
  shrinkAt: z.number().min(0).default(1.2).describe('Seconds after the item starts when the text shrinks.'),
  y: z.number().default(760).describe('Vertical center in px.'),
});

export const ShrinkToDot: React.FC<z.infer<typeof shrinkToDotSchema>> = ({text, shrinkAt, y}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = toFrames(fps);
  const inn = enter(frame, 0, s(0.4), bounceSettle);
  const shrink0 = s(shrinkAt);
  const shrink1 = s(shrinkAt + 0.35);
  // The dot appears as the text disappears, holds, then pops away.
  const dotScale = interpolate(frame, [shrink1 - 3, shrink1 + s(0.15), shrink1 + s(0.55), shrink1 + s(0.7)], [0, 1, 1, 0], {...clamp, easing: bounceSettle});

  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'flex-start'}}>
      <div style={{position: 'absolute', top: y, left: safe.side, right: safe.side, display: 'flex', justifyContent: 'center', translate: '0px -50%'}}>
        <span
          style={{
            fontFamily: fonts.title,
            fontWeight: 800,
            fontSize: 110,
            lineHeight: 1.1,
            textTransform: 'uppercase',
            color: colors.lightLilac,
            textShadow: softShadow(),
            textAlign: 'center',
            translate: inn.translate,
            opacity: frame < shrink0 ? inn.opacity : interpolate(frame, [shrink1 - 4, shrink1], [1, 0], clamp),
            scale: frame < shrink0 ? inn.scale : interpolate(frame, [shrink0, shrink1], [1, 0.03], {...clamp, easing: easeIn}),
          }}
        >
          {text}
        </span>
        <div style={{position: 'absolute', top: '50%', left: '50%', width: 44, height: 44, margin: '-22px 0 0 -22px', borderRadius: 999, background: colors.sunset, border: `4px solid ${colors.veryLightLilac}`, scale: dotScale}} />
      </div>
    </AbsoluteFill>
  );
};
