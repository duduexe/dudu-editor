import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, easeOut, fonts, hardShadow, outline, safe} from '../brand';
import {clamp, exit, toFrames} from '../anim';

// ".exe" window with a screenshot of what the AI made. A loading bar fills, the screenshot
// wipes in from the top, then a cursor glides in and clicks.
export const exeWindowSchema = z.object({
  title: z.string().default('dudu.exe').describe('Text in the title bar.'),
  src: z.string().min(1).describe('Screenshot path inside public/, e.g. screens/app.png'),
  imageHeight: z.number().default(640).describe('Height of the screenshot area in px.'),
  loading: z.number().min(0).default(0.6).describe('Seconds the loading bar runs; 0 = no loading bar.'),
  clickX: z.number().min(0).max(1).default(0.7).describe('Where the cursor clicks, 0..1 across the screenshot; -1 hides the cursor.'),
  clickY: z.number().min(0).max(1).default(0.55),
  note: z.string().default('').describe('Handwritten note under the window.'),
  y: z.number().default(380),
});

const W = 1080 - safe.side * 2 + 40;
const BAR_H = 76;

export const ExeWindow: React.FC<z.infer<typeof exeWindowSchema>> = ({title, src, imageHeight, loading, clickX, clickY, note, y}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const out = exit(frame, durationInFrames - s(0.35), durationInFrames, easeIn);
  const shadow = interpolate(frame, [s(0.15), s(0.45)], [0, hardShadow + 4], {...clamp, easing: bounceSettle});

  const loadStart = s(0.4);
  const loadEnd = loadStart + s(loading);
  const load = interpolate(frame, [loadStart, loadEnd], [0, 1], {...clamp, easing: easeOut});
  const reveal = interpolate(frame, [loadEnd, loadEnd + s(0.5)], [0, 100], {...clamp, easing: easeOut});

  const cursorStart = loadEnd + s(0.5);
  const clickAt = cursorStart + s(0.6);
  const cx = interpolate(frame, [cursorStart, clickAt], [W + 60, clickX * W], {...clamp, easing: easeOut});
  const cy = interpolate(frame, [cursorStart, clickAt], [imageHeight + 120, clickY * imageHeight], {...clamp, easing: easeOut});
  const press = interpolate(frame, [clickAt, clickAt + s(0.08), clickAt + s(0.3)], [1, 0.8, 1], {...clamp, easing: bounceSettle});
  const ring = interpolate(frame, [clickAt, clickAt + s(0.4)], [0, 1], clamp);
  const noteIn = interpolate(frame, [clickAt + s(0.2), clickAt + s(0.5)], [0, 1], {...clamp, easing: bounceSettle});

  return (
    <AbsoluteFill style={{opacity: out.opacity, translate: frame < s(0.4) ? undefined : out.translate}}>
      <div
        style={{
          position: 'absolute',
          left: (1080 - W) / 2,
          top: y,
          width: W,
          borderRadius: 34,
          overflow: 'hidden',
          boxSizing: 'border-box',
          border: `${outline}px solid ${colors.ink}`,
          background: colors.veryLightLilac,
          boxShadow: `${shadow}px ${shadow}px 0 ${colors.lilac}`,
          translate: interpolate(frame, [0, s(0.4)], ['0px 160px', '0px 0px'], {...clamp, easing: bounceSettle}),
          scale: interpolate(frame, [0, s(0.4)], [0.85, 1], {...clamp, easing: bounceSettle}),
          opacity: interpolate(frame, [0, 3], [0, 1], clamp),
        }}
      >
        {/* Title bar */}
        <div style={{height: BAR_H, display: 'flex', alignItems: 'center', gap: 14, padding: '0 26px', background: colors.lightLilac, borderBottom: `${outline}px solid ${colors.ink}`}}>
          {[colors.sunset, colors.lilac, colors.veryLightLilac].map((c, i) => (
            <div key={i} style={{width: 26, height: 26, borderRadius: 99, background: c, border: `3px solid ${colors.ink}`}} />
          ))}
          <div style={{flex: 1, textAlign: 'center', marginRight: 110, fontFamily: fonts.ui, fontWeight: 800, fontSize: 34, color: colors.ink}}>{title}</div>
        </div>
        {/* Body: loading bar, then the screenshot wipes down */}
        <div style={{position: 'relative', height: imageHeight}}>
          {loading > 0 ? (
            <div style={{position: 'absolute', left: 120, right: 120, top: imageHeight / 2 - 22, height: 44, borderRadius: 99, border: `${outline}px solid ${colors.ink}`, overflow: 'hidden', opacity: reveal > 0 ? 0 : 1}}>
              <div style={{width: `${load * 100}%`, height: '100%', background: colors.sunset}} />
            </div>
          ) : null}
          <Img
            src={staticFile(src)}
            style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top', clipPath: `inset(0 0 ${100 - reveal}% 0)`}}
          />
        </div>
      </div>

      {clickX >= 0 && frame >= cursorStart ? (
        <div style={{position: 'absolute', left: (1080 - W) / 2 + cx, top: y + BAR_H + cy}}>
          <div style={{position: 'absolute', left: -50, top: -50, width: 100, height: 100, borderRadius: 99, border: `6px solid ${colors.sunset}`, scale: ring, opacity: ring > 0 ? 1 - ring : 0}} />
          <svg width={70} height={84} viewBox="0 0 24 29" style={{scale: press, transformOrigin: 'top left'}}>
            <path d="M2 2 L2 23 L8 17.5 L12 26 L15.5 24.5 L11.5 16 L19.5 16 Z" fill={colors.ink} stroke={colors.veryLightLilac} strokeWidth={1.6} strokeLinejoin="round" />
          </svg>
        </div>
      ) : null}

      {note ? (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: y + BAR_H + imageHeight + 50,
            textAlign: 'center',
            fontFamily: fonts.handwritten,
            fontSize: 120,
            lineHeight: 1,
            color: colors.sunset,
            opacity: Math.min(1, noteIn * 3),
            translate: `0px ${(1 - noteIn) * 30}px`,
          }}
        >
          {note}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
