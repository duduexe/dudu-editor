import React from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, fonts, hardShadow, outline, safe} from '../brand';
import {clamp, exit, toFrames} from '../anim';

// Shared card for the charts: very light lilac, Ink outline, Lilac hard shadow (UI object style).
export const ChartCard: React.FC<{title: string; y: number; height: number; children: React.ReactNode}> = ({title, y, height, children}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const out = exit(frame, durationInFrames - s(0.35), durationInFrames, easeIn);
  const shadow = interpolate(frame, [s(0.15), s(0.45)], [0, hardShadow + 4], {...clamp, easing: bounceSettle});
  return (
    <div
      style={{
        position: 'absolute',
        left: safe.side,
        top: y,
        width: 1080 - safe.side * 2,
        height,
        boxSizing: 'border-box',
        padding: '34px 40px',
        borderRadius: 40,
        background: colors.veryLightLilac,
        border: `${outline}px solid ${colors.ink}`,
        boxShadow: `${shadow}px ${shadow}px 0 ${colors.lilac}`,
        translate: frame < s(0.4) ? interpolate(frame, [0, s(0.4)], ['0px 140px', '0px 0px'], {...clamp, easing: bounceSettle}) : out.translate,
        scale: interpolate(frame, [0, s(0.4)], [0.85, 1], {...clamp, easing: bounceSettle}),
        opacity: Math.min(interpolate(frame, [0, 3], [0, 1], clamp), Number(out.opacity)),
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {title ? (
        <div style={{fontFamily: fonts.title, fontWeight: 800, fontSize: 56, lineHeight: '60px', textTransform: 'uppercase', color: colors.ink, marginBottom: 20}}>{title}</div>
      ) : null}
      <div style={{position: 'relative', flex: 1}}>{children}</div>
    </div>
  );
};
