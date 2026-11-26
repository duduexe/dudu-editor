import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, easeOut, fonts, safe} from '../brand';
import {clamp, exit, fitFont, softShadow, toFrames} from '../anim';

// From the user's cover reference (2026-10-21): bold headline, then a handwritten phrase
// on a light lilac brush stroke, orange dash rays and an orange underline.
export const brushHighlightSchema = z.object({
  lines: z.array(z.string()).default([]).describe('Bold headline lines above the highlight (can be empty).'),
  text: z.string().min(1).describe('Handwritten phrase on the brush stroke.'),
  rays: z.boolean().default(true),
  underline: z.boolean().default(true),
  y: z.number().default(300),
});

export const BrushHighlight: React.FC<z.infer<typeof brushHighlightSchema>> = ({lines, text, rays, underline, y}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const out = exit(frame, durationInFrames - s(0.35), durationInFrames, easeIn);
  const brushStart = lines.length ? s(0.15) + lines.length * s(0.12) + s(0.2) : 0;
  const wipe = interpolate(frame, [brushStart, brushStart + s(0.35)], [0, 1], {...clamp, easing: easeOut});
  const textIn = brushStart + s(0.2);
  const decoIn = textIn + s(0.35);
  // Kristi is narrow, about 0.28 em per character.
  const textSize = fitFont(text, 230, 680, 0.28);

  return (
    <AbsoluteFill style={{translate: out.translate, opacity: out.opacity}}>
      <div style={{position: 'absolute', top: y, left: safe.side, right: safe.side, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
        {lines.map((line, i) => {
          // Same size for every line, set by the longest one.
          const size = Math.min(...lines.map((l) => fitFont(l, 130)));
          const t0 = s(0.15) + i * s(0.12);
          return (
            <div
              key={i}
              style={{
                fontFamily: fonts.title,
                fontWeight: 800,
                fontSize: size,
                lineHeight: `${size * 0.95}px`,
                textTransform: 'uppercase',
                color: colors.lightLilac,
                textShadow: softShadow(),
                whiteSpace: 'nowrap',
                translate: interpolate(frame, [t0, t0 + s(0.35)], ['0px 60px', '0px 0px'], {...clamp, easing: bounceSettle}),
                opacity: interpolate(frame, [t0, t0 + 3], [0, 1], clamp),
              }}
            >
              {line}
            </div>
          );
        })}
        {/* The wrapper is sized by the text, so the brush only covers the words. */}
        <div style={{position: 'relative', display: 'inline-block', marginTop: lines.length ? 30 : 0, padding: '0px 44px 16px'}}>
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            style={{position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible', opacity: 0.6}}
          >
            <defs>
              {/* Rough, natural brush edges: noise displaces the outline of a soft rounded shape. */}
              <filter id="brush-edge" x="-10%" y="-20%" width="120%" height="140%">
                <feTurbulence type="fractalNoise" baseFrequency="0.09 0.5" numOctaves={3} seed={4} result="n" />
                <feDisplacementMap in="SourceGraphic" in2="n" scale={7} xChannelSelector="R" yChannelSelector="G" />
              </filter>
              <clipPath id="brush-wipe">
                <rect x={-10} y={-20} width={120 * wipe} height={140} />
              </clipPath>
            </defs>
            {/* Filter outside the clip so the leading edge of the wipe is rough too. */}
            <g filter="url(#brush-edge)">
              <g clipPath="url(#brush-wipe)">
                <path d="M 3 14 Q 30 6 60 10 T 97 8 Q 100 50 98 90 Q 70 96 40 92 T 2 94 Q 0 50 3 14 Z" fill={colors.lightLilac} />
              </g>
            </g>
          </svg>
          <div
            style={{
              position: 'relative',
              fontFamily: fonts.handwritten,
              fontSize: textSize,
              lineHeight: 0.78,
              color: colors.ink,
              whiteSpace: 'nowrap',
              textAlign: 'center',
              scale: interpolate(frame, [textIn, textIn + s(0.35)], [0.7, 1], {...clamp, easing: bounceSettle}),
              opacity: interpolate(frame, [textIn, textIn + 3], [0, 1], clamp),
            }}
          >
            {text}
          </div>
          {rays
            ? [-1, 1].map((side) => (
                <svg
                  key={side}
                  width={90}
                  height={160}
                  viewBox="0 0 90 160"
                  style={{position: 'absolute', top: '50%', marginTop: -80, [side < 0 ? 'left' : 'right']: -110, scale: side < 0 ? '1 1' : '-1 1', overflow: 'visible'}}
                >
                  {/* Two dashes per side, like the reference. */}
                  {[
                    {x1: 80, y1: 45, x2: 30, y2: 15},
                    {x1: 80, y1: 115, x2: 30, y2: 140},
                  ].map((r, i) => {
                    const t = decoIn + (i + (side > 0 ? 2 : 0)) * 2;
                    return (
                      <line
                        key={i}
                        {...r}
                        pathLength={1}
                        stroke={colors.sunset}
                        strokeWidth={16}
                        strokeLinecap="round"
                        strokeDasharray={1}
                        strokeDashoffset={interpolate(frame, [t, t + s(0.2)], [1, 0], {...clamp, easing: easeOut})}
                      />
                    );
                  })}
                </svg>
              ))
            : null}
          {underline ? (
            <svg width={460} height={30} viewBox="0 0 460 30" style={{position: 'absolute', right: 0, bottom: -40, overflow: 'visible'}}>
              <path
                d="M 0 24 Q 230 4 460 10"
                pathLength={1}
                fill="none"
                stroke={colors.sunset}
                strokeWidth={16}
                strokeLinecap="round"
                strokeDasharray={1}
                strokeDashoffset={interpolate(frame, [decoIn + s(0.1), decoIn + s(0.4)], [1, 0], {...clamp, easing: easeOut})}
              />
            </svg>
          ) : null}
        </div>
      </div>
    </AbsoluteFill>
  );
};
