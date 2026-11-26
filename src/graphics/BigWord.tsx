import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, fonts} from '../brand';
import {clamp, colorOf, exit, fitFont, textColor, softShadow, toFrames} from '../anim';

export const bigWordSchema = z.object({
  word: z.string().min(1),
  color: textColor.default('lightLilac'),
  font: z.enum(['title', 'fun']).default('title').describe('title = Poppins ExtraBold caps, fun = Fredoka Bold'),
  size: z.number().min(84).default(220),
  y: z.number().default(760).describe('Vertical center in px.'),
  strikeAt: z.number().default(-1).describe('Seconds after the start when a marker line crosses the word out; -1 = never.'),
  subline: z.string().default('').describe('Optional handwritten line under the word.'),
});

export const BigWord: React.FC<z.infer<typeof bigWordSchema>> = ({word, color, font, size, y, subline, strikeAt}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const out = exit(frame, durationInFrames - s(0.35), durationInFrames, easeIn);
  // Secondary layer: the glow fades in after the word lands.
  const glow = interpolate(frame, [s(0.15), s(0.5)], [0, 1], clamp);

  return (
    <AbsoluteFill style={{alignItems: 'center', translate: out.translate, opacity: out.opacity}}>
      <div
        style={{
          position: 'absolute',
          top: y - size * 0.6,
          fontFamily: font === 'fun' ? fonts.wordmark : fonts.title,
          fontWeight: font === 'fun' ? 700 : 800,
          fontSize: font === 'title' ? fitFont(word, size) : size,
          lineHeight: 1.1,
          textTransform: font === 'title' ? 'uppercase' : 'none',
          color: colorOf(color),
          textShadow: softShadow(glow),
          whiteSpace: 'nowrap',
          scale: interpolate(frame, [0, s(0.4)], [0.2, 1], {...clamp, easing: bounceSettle}),
          translate: interpolate(frame, [0, s(0.4)], ['0px 120px', '0px 0px'], {...clamp, easing: bounceSettle}),
          opacity: interpolate(frame, [0, 3], [0, 1], clamp),
        }}
      >
        {word}
        {strikeAt >= 0 ? (
          <div style={{position: 'absolute', left: -10, top: '52%', height: Math.max(10, size * 0.07), borderRadius: 999, background: colors.ink, rotate: '-3deg', width: `calc(${interpolate(frame, [s(strikeAt), s(strikeAt + 0.25)], [0, 100], clamp)}% + 20px)`}} />
        ) : null}
      </div>
      {subline ? (
        <div
          style={{
            position: 'absolute',
            // Handwritten line sits close under the big word.
            top: y + size * 0.36,
            lineHeight: 1,
            fontFamily: fonts.handwritten,
            fontSize: 110,
            color: colors.veryLightLilac,
            translate: interpolate(frame, [s(0.3), s(0.65)], ['0px 40px', '0px 0px'], {...clamp, easing: bounceSettle}),
            opacity: interpolate(frame, [s(0.3), s(0.4)], [0, 1], clamp),
          }}
        >
          {subline}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
