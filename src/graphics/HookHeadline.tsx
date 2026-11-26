import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, easeOut, fonts, safe} from '../brand';
import {clamp, exit, fitFont, softShadow, toFrames} from '../anim';

export const hookHeadlineSchema = z.object({
  hook: z.string().default('').describe('Handwritten line above the headline.'),
  lines: z.array(z.string().min(1)).min(1).describe('Headline lines, stacked.'),
  accentLine: z.number().int().min(-1).default(-1).describe('Index of the line shown in Sunset; -1 = none.'),
  cursor: z.boolean().default(true).describe('Blinking Lilac block cursor after the last line.'),
  y: z.number().default(300).describe('Top of the block in px (safe zone starts at 240).'),
});

export const HookHeadline: React.FC<z.infer<typeof hookHeadlineSchema>> = ({hook, lines, accentLine, cursor, y}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const out = exit(frame, durationInFrames - s(0.35), durationInFrames, easeIn);
  const linesStart = hook ? s(0.25) : 0;
  const lastLineIn = linesStart + (lines.length - 1) * s(0.12) + s(0.35);

  return (
    <AbsoluteFill style={{translate: out.translate, opacity: out.opacity}}>
      <div style={{position: 'absolute', top: y, left: safe.side, right: safe.side, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
        {hook ? (
          <div
            style={{
              fontFamily: fonts.handwritten,
              fontSize: 120,
              lineHeight: 1,
              color: colors.veryLightLilac,
              marginBottom: 6,
              translate: interpolate(frame, [0, s(0.3)], ['0px 30px', '0px 0px'], {...clamp, easing: easeOut}),
              opacity: interpolate(frame, [0, s(0.2)], [0, 1], clamp),
            }}
          >
            {hook}
          </div>
        ) : null}
        {lines.map((line, i) => {
          const t0 = linesStart + i * s(0.12);
          const isLast = i === lines.length - 1;
          return (
            <div
              key={i}
              style={{
                fontFamily: fonts.title,
                fontWeight: 800,
                fontSize: fitFont(line, 150),
                lineHeight: `${fitFont(line, 150) * 0.93}px`,
                textTransform: 'uppercase',
                whiteSpace: 'nowrap',
                color: i === accentLine ? colors.sunset : colors.lightLilac,
                textShadow: softShadow(),
                translate: interpolate(frame, [t0, t0 + s(0.35)], ['0px 90px', '0px 0px'], {...clamp, easing: bounceSettle}),
                scale: interpolate(frame, [t0, t0 + s(0.35)], [0.7, 1], {...clamp, easing: bounceSettle}),
                opacity: interpolate(frame, [t0, t0 + 3], [0, 1], clamp),
              }}
            >
              {line}
              {cursor && isLast ? (
                <span
                  style={{
                    display: 'inline-block',
                    width: 34,
                    height: 112,
                    marginLeft: 14,
                    verticalAlign: '-6px',
                    background: colors.lilac,
                    borderRadius: 6,
                    opacity: frame < lastLineIn ? 0 : Math.floor((frame - lastLineIn) / s(0.45)) % 2 === 0 ? 1 : 0,
                  }}
                />
              ) : null}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
