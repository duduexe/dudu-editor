import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, fonts, outline, safe} from '../brand';
import {clamp, exit, softShadow, toFrames} from '../anim';

// "Which tools I used": a small heading, pills that pop in one by one, optional
// "hello my name is" tag from the overlay toolbox. Pills stay straight (no tilt).
export const toolPillsSchema = z.object({
  heading: z.string().default('Tools I used'),
  tools: z.array(z.string().min(1)).min(1).max(6),
  highlight: z.number().int().min(-1).default(-1).describe('Index of the Sunset pill; -1 = none.'),
  nameTag: z.string().default('').describe('Name on the "hello my name is" tag; empty hides it.'),
  gap: z.number().positive().default(0.25).describe('Seconds between pills.'),
  y: z.number().default(420),
});

export const ToolPills: React.FC<z.infer<typeof toolPillsSchema>> = ({heading, tools, highlight, nameTag, gap, y}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const out = exit(frame, durationInFrames - s(0.35), durationInFrames, easeIn);
  const headIn = interpolate(frame, [0, s(0.35)], [0, 1], {...clamp, easing: bounceSettle});
  const tagAt = s(0.5 + tools.length * gap + 0.2);
  const tagIn = interpolate(frame, [tagAt, tagAt + s(0.4)], [0, 1], {...clamp, easing: bounceSettle});

  return (
    <AbsoluteFill style={{opacity: out.opacity, translate: out.translate}}>
      <div style={{position: 'absolute', left: safe.side, right: safe.side, top: y, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 34}}>
        {heading ? (
          <div
            style={{
              fontFamily: '"Poppins", Poppins',
              fontSize: 76,
              lineHeight: 1,
              textTransform: 'uppercase',
              color: colors.lightLilac,
              textShadow: softShadow(headIn),
              textAlign: 'center',
              translate: `0px ${(1 - headIn) * 60}px`,
              opacity: Math.min(1, headIn * 3),
            }}
          >
            {heading}
          </div>
        ) : null}
        <div style={{display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 22}}>
          {tools.map((t, i) => {
            const at = s(0.5 + i * gap);
            const pop = interpolate(frame, [at, at + s(0.35)], [0, 1], {...clamp, easing: bounceSettle});
            const hl = i === highlight;
            return (
              <div
                key={i}
                style={{
                  padding: '18px 38px',
                  borderRadius: 99,
                  border: `${outline}px solid ${colors.ink}`,
                  background: hl ? colors.sunset : i % 2 ? colors.lightLilac : colors.veryLightLilac,
                  fontFamily: fonts.ui,
                  fontWeight: 800,
                  fontSize: 46,
                  color: colors.ink,
                  scale: pop,
                  opacity: Math.min(1, pop * 4),
                }}
              >
                {t}
              </div>
            );
          })}
        </div>
        {nameTag ? (
          <div
            style={{
              marginTop: 20,
              width: 520,
              borderRadius: 30,
              overflow: 'hidden',
              border: `${outline}px solid ${colors.ink}`,
              background: colors.veryLightLilac,
              scale: tagIn,
              opacity: Math.min(1, tagIn * 4),
            }}
          >
            <div style={{background: colors.sunset, padding: '14px 0 10px', textAlign: 'center', fontFamily: fonts.ui, fontWeight: 800, color: colors.ink}}>
              <div style={{fontSize: 48, lineHeight: 1}}>HELLO</div>
              <div style={{fontSize: 26}}>my name is</div>
            </div>
            <div style={{padding: '18px 0 26px', textAlign: 'center', fontFamily: fonts.handwritten, fontSize: 130, lineHeight: 1, color: colors.ink}}>{nameTag}</div>
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};
