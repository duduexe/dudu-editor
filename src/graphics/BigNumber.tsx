import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, easeOut, fonts, safe} from '../brand';
import {clamp, colorOf, exit, fitFont, softShadow, textColor, toFrames} from '../anim';
import {HandText} from './HandText';

export const bigNumberSchema = z.object({
  value: z.number(),
  from: z.number().default(0).describe('Count starts here.'),
  decimals: z.number().int().min(0).max(2).default(0),
  prefix: z.string().default(''),
  suffix: z.string().default(''),
  countDuration: z.number().positive().default(1).describe('Seconds to count up.'),
  color: textColor.default('sunset'),
  label: z.string().default('').describe('Bold line under the number.'),
  subline: z.string().default('').describe('Handwritten line under the label.'),
  y: z.number().default(560).describe('Top of the block in px.'),
  // 2026-11-07 (Reel Library phone video): the number can use the title font at a set size with a dark purple edge.
  font: z.enum(['handwritten', 'title']).default('handwritten').describe('handwritten = Kristi (as before), title = Fredoka.'),
  size: z.number().min(0).default(0).describe('Size of the number in px; 0 = as big as fits (as before).'),
  outline: z.number().min(0).default(0).describe('Dark purple edge around the number in px; 0 = none.'),
});

export const BigNumber: React.FC<z.infer<typeof bigNumberSchema>> = ({value, from, decimals, prefix, suffix, countDuration, color, label, subline, y, font = 'handwritten', size = 0, outline = 0}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const out = exit(frame, durationInFrames - s(0.35), durationInFrames, easeIn);
  // Handwritten number: narrower font, about 0.32 em per character (measured on renders).
  const numberSize = size > 0 ? size : fitFont(`${prefix}${value.toFixed(decimals)}${suffix}`, 600, 840, 0.32);
  const current = interpolate(frame, [s(0.15), s(0.15 + countDuration)], [from, value], {...clamp, easing: easeOut});
  const countDone = s(0.15 + countDuration);
  // Small pop when the count lands.
  const landPop = interpolate(frame, [countDone, countDone + s(0.12), countDone + s(0.35)], [1, 1.08, 1], {...clamp, easing: bounceSettle});

  return (
    <AbsoluteFill style={{translate: out.translate, opacity: out.opacity}}>
      <div style={{position: 'absolute', top: y, left: safe.side, right: safe.side, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
        <div
          style={{
            fontFamily: font === 'title' ? fonts.title : fonts.handwritten,
            fontSize: numberSize,
            lineHeight: `${numberSize * (font === 'title' ? 1.05 : 0.85)}px`,
            color: colorOf(color),
            ...(outline > 0 ? {WebkitTextStroke: `${outline * 2}px ${colors.ink}`, paintOrder: 'stroke fill', textShadow: '0 5px 18px rgba(69,39,133,0.45)'} : {}),
            fontVariantNumeric: 'tabular-nums',
            whiteSpace: 'nowrap',
            scale: interpolate(frame, [0, s(0.4)], [0.4, 1], {...clamp, easing: bounceSettle}) * landPop,
            opacity: interpolate(frame, [0, 3], [0, 1], clamp),
          }}
        >
          <HandText text={prefix} />
          {current.toFixed(decimals)}
          <HandText text={suffix} />
        </div>
        {label ? (
          <div
            style={{
              fontFamily: fonts.title,
              fontWeight: 800,
              fontSize: 92,
              lineHeight: '96px',
              textTransform: 'uppercase',
              textAlign: 'center',
              color: colors.lightLilac,
              textShadow: softShadow(),
              translate: interpolate(frame, [s(0.3), s(0.65)], ['0px 50px', '0px 0px'], {...clamp, easing: bounceSettle}),
              opacity: interpolate(frame, [s(0.3), s(0.4)], [0, 1], clamp),
            }}
          >
            {label}
          </div>
        ) : null}
        {subline ? (
          <div
            style={{
              fontFamily: fonts.handwritten,
              fontSize: 120,
              lineHeight: 1,
              color: colors.veryLightLilac,
              marginTop: 4,
              translate: interpolate(frame, [countDone, countDone + s(0.3)], ['0px 30px', '0px 0px'], {...clamp, easing: easeOut}),
              opacity: interpolate(frame, [countDone, countDone + s(0.15)], [0, 1], clamp),
            }}
          >
            {subline}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};
