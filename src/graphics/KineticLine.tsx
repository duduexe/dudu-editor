import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, fonts, safe} from '../brand';
import {clamp, exit, softShadow, toFrames} from '../anim';

export const kineticLineSchema = z.object({
  text: z.string().min(1),
  emphasis: z.array(z.string()).default([]).describe('Words shown bigger in Sunset.'),
  secondsPerWord: z.number().positive().default(0.33).describe('About 0.33 s per word (reading time from the motion notes).'),
  y: z.number().default(700).describe('Top of the text block in px.'),
  subline: z.string().default('').describe('Optional handwritten line under the sentence.'),
});

export const KineticLine: React.FC<z.infer<typeof kineticLineSchema>> = ({text, emphasis, secondsPerWord, y, subline}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const words = text.split(/\s+/);
  const emph = new Set(emphasis.map((w) => w.toLowerCase()));
  const out = exit(frame, durationInFrames - s(0.35), durationInFrames, easeIn);

  return (
    <AbsoluteFill style={{translate: out.translate, opacity: out.opacity}}>
      <div
        style={{
          position: 'absolute',
          top: y,
          left: safe.side,
          right: safe.side,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          alignItems: 'baseline',
          columnGap: 26,
          rowGap: 10,
        }}
      >
        {words.map((w, i) => {
          const t0 = s(i * secondsPerWord);
          const big = emph.has(w.toLowerCase().replace(/[^\p{L}\p{N}']/gu, ''));
          return (
            <span
              key={i}
              style={{
                fontFamily: fonts.title,
                fontWeight: 800,
                fontSize: big ? 120 : 88,
                // Same line box for every word so the lines stay evenly spaced.
                lineHeight: '100px',
                textTransform: 'uppercase',
                color: big ? colors.sunset : colors.lightLilac,
                textShadow: softShadow(),
                translate: interpolate(frame, [t0, t0 + s(0.3)], ['0px 60px', '0px 0px'], {...clamp, easing: bounceSettle}),
                scale: interpolate(frame, [t0, t0 + s(0.3)], [0.5, 1], {...clamp, easing: bounceSettle}),
                opacity: interpolate(frame, [t0, t0 + 2], [0, 1], clamp),
              }}
            >
              {w}
            </span>
          );
        })}
        {subline ? (
          <div
            style={{
              width: '100%',
              textAlign: 'center',
              marginTop: -26,
              lineHeight: 1,
              fontFamily: fonts.handwritten,
              fontSize: 104,
              color: colors.veryLightLilac,
                translate: interpolate(frame, [s(words.length * secondsPerWord), s(words.length * secondsPerWord + 0.35)], ['0px 40px', '0px 0px'], {...clamp, easing: bounceSettle}),
              opacity: interpolate(frame, [s(words.length * secondsPerWord), s(words.length * secondsPerWord) + 3], [0, 1], clamp),
            }}
          >
            {subline}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};
