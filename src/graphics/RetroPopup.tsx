import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, easeOut, fonts, hardShadow, outline} from '../brand';
import {clamp, toFrames} from '../anim';

// Retro pop-up (design learning 1, 2026-11-08): retro computer props in brand colours that tell a story.
// One shared .exe look (lime title bar with a square close button, dark purple edge, lilac hard shadow).
// notepad = a little text file whose lines type in one after the other;
// error = an error box that shakes in, a cursor glides to OK and clicks it, then the box closes.
export const retroPopupSchema = z.object({
  kind: z.enum(['notepad', 'error']).default('notepad').describe('notepad = a text file that types in; error = an error box with an OK button that gets clicked.'),
  title: z.string().default('').describe('Title bar text. Empty = notes.txt or error.exe.'),
  text: z.string().default('').describe('Notepad: lines split by |. Error: the message. Empty = a sample.'),
  button: z.string().default('OK').describe('Error: the button text.'),
  clickAt: z.number().default(1.8).describe('Error: seconds when the cursor clicks the button (the box closes right after); -1 = no click, the box stays.'),
  x: z.number().default(540).describe('Middle of the window, px from the left.'),
  y: z.number().default(720).describe('Middle of the window, px from the top.'),
  width: z.number().min(300).max(1000).default(780),
});

const BAR = 64;
const ink = colors.darkPurple;

const TitleBar: React.FC<{title: string}> = ({title}) => (
  <div style={{height: BAR, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 12, padding: '0 14px 0 22px', background: colors.lime, borderBottom: `${outline}px solid ${ink}`}}>
    <div style={{flex: 1, fontFamily: fonts.ui, fontWeight: 800, fontSize: 30, color: ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{title}</div>
    {/* minimise, maximise and close, drawn (no font needed) */}
    {[0, 1, 2].map((k) => (
      <div key={k} style={{width: 40, height: 40, boxSizing: 'border-box', border: `3px solid ${ink}`, borderRadius: 8, background: k === 2 ? colors.orange : colors.lilacMist, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        <svg width={20} height={20} viewBox="0 0 20 20">
          {k === 0 ? <path d="M4 15 H16" stroke={ink} strokeWidth={3.5} strokeLinecap="round" /> : null}
          {k === 1 ? <rect x={4} y={4} width={12} height={12} rx={2} fill="none" stroke={ink} strokeWidth={3} /> : null}
          {k === 2 ? <path d="M5 5 L15 15 M15 5 L5 15" stroke={ink} strokeWidth={3.5} strokeLinecap="round" /> : null}
        </svg>
      </div>
    ))}
  </div>
);

export const RetroPopup: React.FC<z.infer<typeof retroPopupSchema>> = ({kind, title, text, button, clickAt, x, y, width}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const error = kind === 'error';
  const inP = interpolate(frame, [0, s(0.35)], [0, 1], {...clamp, easing: bounceSettle});
  // The error box shakes as it lands.
  const shake = error ? Math.sin(frame * 1.9) * 14 * interpolate(frame, [s(0.2), s(0.7)], [1, 0], clamp) : 0;
  const clicks = error && clickAt >= 0;
  const clickF = s(Math.max(0.6, clickAt));
  // Closing: after the click (error) or at the end of the item.
  const closeStart = clicks ? clickF + s(0.25) : durationInFrames - s(0.3);
  const close = interpolate(frame, [closeStart, closeStart + s(0.25)], [0, 1], {...clamp, easing: easeIn});
  const shadow = interpolate(frame, [s(0.15), s(0.4)], [0, hardShadow + 4], {...clamp, easing: bounceSettle});

  const name = title || (error ? 'error.exe' : 'notes.txt');
  const lines = (text || (error ? 'Too many tabs open. Close one to keep going.' : 'film the reel|cut it in the editor|post on Friday'))
    .split('|')
    .map((l) => l.trim())
    .filter(Boolean);

  // Notepad: each line types in, one after the other.
  const perLine = 0.55;
  const typed = (i: number) => {
    const a = s(0.45 + i * perLine);
    return Math.floor(interpolate(frame, [a, a + s(perLine - 0.1)], [0, lines[i].length], clamp));
  };
  const typingLine = lines.findIndex((l, i) => typed(i) < l.length);

  // Error: the cursor glides in to the button, presses it.
  const cursorFrom = clickF - s(0.6);
  // (inside the window, which cuts off anything outside it)
  const cx = interpolate(frame, [cursorFrom, clickF], [width * 0.85, width / 2 + 20], {...clamp, easing: easeOut});
  const cy = interpolate(frame, [cursorFrom, clickF], [60, 0], {...clamp, easing: easeOut});
  const press = interpolate(frame, [clickF, clickF + s(0.08), clickF + s(0.22)], [0, 1, 0], clamp);

  return (
    <AbsoluteFill style={{opacity: 1 - close}}>
      <div
        style={{
          position: 'absolute',
          left: x - width / 2,
          top: y,
          width,
          translate: `${shake}px -50%`,
          scale: (0.8 + 0.2 * inP) * (1 - close * 0.25),
          opacity: Math.min(1, inP * 3),
          boxSizing: 'border-box',
          border: `${outline}px solid ${ink}`,
          borderRadius: 18,
          overflow: 'hidden',
          background: colors.lilacMist,
          boxShadow: `${shadow}px ${shadow}px 0 ${colors.lilac}`,
        }}
      >
        <TitleBar title={name} />
        {error ? (
          <div style={{padding: '40px 40px 34px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 34}}>
            <div style={{display: 'flex', alignItems: 'center', gap: 30}}>
              <svg width={110} height={100} viewBox="0 0 110 100" style={{flexShrink: 0}}>
                <path d="M55 6 L104 92 L6 92 Z" fill={colors.orange} stroke={ink} strokeWidth={6} strokeLinejoin="round" />
                <rect x={50} y={34} width={10} height={32} rx={5} fill={ink} />
                <circle cx={55} cy={78} r={6} fill={ink} />
              </svg>
              <div style={{fontFamily: fonts.ui, fontWeight: 700, fontSize: 40, lineHeight: 1.2, color: ink}}>{lines.join(' ')}</div>
            </div>
            <div style={{position: 'relative'}}>
              <div style={{minWidth: 200, padding: '14px 40px', boxSizing: 'border-box', textAlign: 'center', border: `${outline}px solid ${ink}`, borderRadius: 14, background: press > 0 ? colors.lilac : colors.lightLilac, boxShadow: `${6 * (1 - press)}px ${6 * (1 - press)}px 0 ${ink}`, translate: `${6 * press}px ${6 * press}px`, fontFamily: fonts.ui, fontWeight: 800, fontSize: 38, color: ink}}>
                {button}
              </div>
              {clicks && frame >= cursorFrom ? (
                <svg width={64} height={78} viewBox="0 0 24 29" style={{position: 'absolute', left: cx - width / 2 + 100, top: 30 + cy, scale: 1 - press * 0.15, transformOrigin: 'top left'}}>
                  <path d="M2 2 L2 23 L8 17.5 L12 26 L15.5 24.5 L11.5 16 L19.5 16 Z" fill={ink} stroke={colors.lilacMist} strokeWidth={1.6} strokeLinejoin="round" />
                </svg>
              ) : null}
            </div>
          </div>
        ) : (
          <>
            <div style={{display: 'flex', gap: 28, padding: '10px 24px', borderBottom: `3px solid ${colors.lightLilacNew}`, fontFamily: fonts.ui, fontWeight: 600, fontSize: 24, color: ink, opacity: 0.7}}>
              <span>File</span>
              <span>Edit</span>
              <span>View</span>
            </div>
            <div style={{padding: '24px 34px 34px', minHeight: 200, display: 'flex', flexDirection: 'column', gap: 14}}>
              {lines.map((l, i) => (
                <div key={i} style={{fontFamily: fonts.ui, fontWeight: 600, fontSize: 42, lineHeight: 1.25, color: ink, minHeight: 52}}>
                  {l.slice(0, typed(i))}
                  {i === (typingLine < 0 ? lines.length - 1 : typingLine) ? <span style={{opacity: Math.floor(frame / 8) % 2 ? 1 : 0, color: colors.orange}}>|</span> : null}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </AbsoluteFill>
  );
};
