import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, fonts, hardShadow, outline, safe} from '../brand';
import {clamp, enter, exit, toFrames} from '../anim';

export const searchBarSchema = z.object({
  query: z.string().min(1).describe('Text that types into the search bar.'),
  buttonLabel: z.string().default('Search'),
  charsPerSecond: z.number().positive().default(16),
  typeDelay: z.number().min(0).default(0.5),
  pressAt: z.number().min(0).default(2.4).describe('Seconds after the item starts when the button is pressed.'),
  y: z.number().default(420).describe('Top of the bar in px (safe zone starts at 240).'),
});

export const SearchBar: React.FC<z.infer<typeof searchBarSchema>> = ({query, buttonLabel, charsPerSecond, typeDelay, pressAt, y}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const typed = Math.max(0, Math.min(query.length, Math.floor(((frame - s(typeDelay)) / fps) * charsPerSecond)));
  const pressed = frame >= s(pressAt);
  const cursorOn = !pressed && (typed < query.length || Math.floor(frame / s(0.5)) % 2 === 0);
  const exitStart = durationInFrames - s(0.4);
  // Rough fit: about 0.6 em per character in about 500 px of free width.
  const fitSize = Math.min(46, Math.floor(500 / (query.length * 0.6)));
  const inn = enter(frame, 0, s(0.4), bounceSettle);
  const out = exit(frame, exitStart, durationInFrames, easeIn);

  return (
    <AbsoluteFill style={{translate: out.translate, opacity: out.opacity}}>
      <div
        style={{
          position: 'absolute',
          left: safe.side,
          top: y,
          width: 1080 - safe.side * 2,
          height: 128,
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          gap: 22,
          padding: '0 18px 0 34px',
          borderRadius: 999,
          background: colors.veryLightLilac,
          border: `${outline}px solid ${colors.ink}`,
          boxShadow: `${interpolate(frame, [s(0.15), s(0.45)], [0, hardShadow + 4], {...clamp, easing: bounceSettle})}px ${interpolate(frame, [s(0.15), s(0.45)], [0, hardShadow + 4], {...clamp, easing: bounceSettle})}px 0 ${colors.lilac}`,
          translate: inn.translate,
          scale: interpolate(frame, [s(pressAt), s(pressAt + 0.12), s(pressAt + 0.4)], [1, 0.97, 1], {...clamp, easing: bounceSettle}) * (frame < s(0.4) ? Number(inn.scale) : 1),
          opacity: inn.opacity,
        }}
      >
        <svg width="52" height="52" viewBox="0 0 24 24" style={{flexShrink: 0}}>
          <circle cx="10.5" cy="10.5" r="6.5" stroke={colors.ink} strokeWidth={2.8} fill="none" />
          <path d="M15.5 15.5L21 21" stroke={colors.ink} strokeWidth={2.8} strokeLinecap="round" />
        </svg>
        <div style={{flex: 1, fontFamily: fonts.ui, fontWeight: 800, fontSize: fitSize, color: colors.ink, whiteSpace: 'nowrap', overflow: 'hidden'}}>
          {query.slice(0, typed)}
          <span style={{display: 'inline-block', width: 5, height: 50, marginLeft: 3, verticalAlign: '-8px', background: cursorOn ? colors.ink : 'transparent'}} />
        </div>
        <div
          style={{
            flexShrink: 0,
            padding: '18px 30px',
            borderRadius: 999,
            border: `${outline}px solid ${colors.ink}`,
            background: typed >= query.length ? colors.sunset : colors.lightLilac,
            fontFamily: fonts.ui,
            fontWeight: 800,
            fontSize: 36,
            color: colors.ink,
            scale: interpolate(frame, [s(pressAt), s(pressAt + 0.1), s(pressAt + 0.35)], [1, 0.82, 1], {...clamp, easing: bounceSettle}),
          }}
        >
          {buttonLabel}
        </div>
      </div>

      {/* Loading dots after the press. */}
      <div style={{position: 'absolute', top: y + 168, width: '100%', display: 'flex', justifyContent: 'center', gap: 22}}>
        {[0, 1, 2].map((i) => {
          const t0 = s(pressAt + 0.25) + i * 3;
          const bob = pressed ? Math.max(0, Math.sin(((frame - t0) / fps) * Math.PI * 3)) : 0;
          return (
            <div
              key={i}
              style={{
                width: 30,
                height: 30,
                borderRadius: 999,
                background: i === 1 ? colors.sunset : colors.lightLilac,
                border: `${outline}px solid ${colors.ink}`,
                scale: interpolate(frame, [t0, t0 + s(0.25)], [0, 1], {...clamp, easing: bounceSettle}),
                translate: `0px ${-bob * 18}px`,
              }}
            />
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
