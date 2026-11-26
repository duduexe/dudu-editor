import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, easeOut, fonts} from '../brand';
import {clamp, enter, exit, softShadow, toFrames} from '../anim';

export const strikeThroughSchema = z.object({
  text: z.string().min(1).describe('Text that gets crossed out.'),
  replacement: z.string().default('').describe('Optional text that appears after the strike.'),
  strikeAt: z.number().min(0).default(0.9),
  y: z.number().default(700),
});

export const StrikeThrough: React.FC<z.infer<typeof strikeThroughSchema>> = ({text, replacement, strikeAt, y}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const inn = enter(frame, 0, s(0.4), bounceSettle);
  const out = exit(frame, durationInFrames - s(0.35), durationInFrames, easeIn);
  const strike = interpolate(frame, [s(strikeAt), s(strikeAt + 0.3)], [0, 100], {...clamp, easing: easeOut});
  const repStart = s(strikeAt + 0.35);
  const textStyle: React.CSSProperties = {fontFamily: fonts.title, fontWeight: 800, fontSize: 104, lineHeight: 1.1, textTransform: 'uppercase', whiteSpace: 'nowrap'};

  return (
    <AbsoluteFill style={{alignItems: 'center', translate: out.translate, opacity: out.opacity}}>
      <div style={{position: 'absolute', top: y, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10}}>
        <div style={{position: 'relative', ...inn}}>
          <span style={{...textStyle, color: colors.veryLightLilac, textShadow: softShadow(), opacity: interpolate(frame, [s(strikeAt + 0.2), s(strikeAt + 0.5)], [1, 0.6], clamp)}}>{text}</span>
          {/* Marker line: drawn left to right, slightly tilted. */}
          <div style={{position: 'absolute', left: -14, top: '50%', height: 16, width: `calc(${strike}% + 28px * ${strike / 100})`, borderRadius: 999, background: colors.sunset, translate: '0px -6px'}} />
        </div>
        {replacement ? (
          <span
            style={{
              ...textStyle,
              color: colors.sunset,
              textShadow: softShadow(),
              fontSize: 128,
              translate: interpolate(frame, [repStart, repStart + s(0.35)], ['0px 70px', '0px 0px'], {...clamp, easing: bounceSettle}),
              scale: interpolate(frame, [repStart, repStart + s(0.35)], [0.5, 1], {...clamp, easing: bounceSettle}),
              opacity: interpolate(frame, [repStart, repStart + 2], [0, 1], clamp),
            }}
          >
            {replacement}
          </span>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};
