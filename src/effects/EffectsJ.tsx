import React from 'react';
import {AbsoluteFill, Easing, interpolate} from 'remotion';
import {bounceSettle, colors, fonts} from '../brand';
import {clamp} from '../anim';
import {Clip, EffectProps, useProgress} from './common';
import {LiquidChrome} from './EffectsK';

// 2026-11-04. Our own drawing, brand colours only (idea: the user's screenshot of a reel by zeemagede, a full
// screen video that shrinks into a framed window on a coloured screen; no branding or text copied).

const inOut = Easing.bezier(0.65, 0, 0.35, 1);
const snapEase = Easing.bezier(0.2, 0.9, 0.3, 1);

// ---------- Shrink to frame (video animation) ----------
// The clip plays full screen. At "shrinkAt" it shrinks (or snaps) into a rounded window with a thin light
// border on a plain coloured screen, and an optional headline appears above the window, line by line.
// text = the headline lines "on a mission|to turn" (first line big, the others smaller). Put *stars* around
//        a word to colour it orange. Leave empty for no headline.
// label = "shrinkAt,y,width,height,background,x,style,faceY" (default 1.2,900,780,540,lilac,70,smooth):
//   shrinkAt = seconds after the item starts, y = top of the window and x = left of the window in px on
//   1080 x 1920, width/height = window size, background = a colour name (lilac, lightLilac, lilacMist,
//   orange, lime, darkPurple), chrome (2026-11-07: a flowing liquid chrome surface in the brand colours, LiquidChrome in EffectsK.tsx) or a #hex colour, style = smooth (about 0.6 s glide) or snap (a quick cut-down, about 0.15 s),
//   faceY = how far down their face is in the footage, 0 to 1 (default 0.42; raise it if they leans in and the window shows only their forehead, lower it if it shows too much ceiling).
//   fadeAt (optional, 9th number, 2026-11-07) = seconds after the item starts when the window and headline fade away
//   (0.3 s), leaving only the plain coloured screen: an ending that fades to the brand colour. Missing = no fade.
// Safe zones: the window sits on the left side (x 70 to 850), clear of the app buttons on the right
// (they start at x 887 below y 860), and well above the caption area at the bottom.
const BG: Record<string, string> = {
  lilac: colors.lilacNew,
  lightlilac: colors.lightLilacNew,
  lilacmist: colors.lilacMist,
  orange: colors.orange,
  lime: colors.lime,
  darkpurple: colors.darkPurple,
};
const parse = (label: string) => {
  const p = (label || '').split(',').map((s) => s.trim());
  const num = (i: number, dv: number) => (p[i] !== undefined && p[i] !== '' && Number.isFinite(Number(p[i])) ? Number(p[i]) : dv);
  const bgRaw = (p[4] || 'lilac').toLowerCase();
  const chrome = bgRaw === 'chrome';
  const bg = chrome ? colors.darkPurple : BG[bgRaw] ?? (/^#[0-9a-f]{3,8}$/i.test(bgRaw) ? bgRaw : colors.lilacNew);
  return {shrinkAt: num(0, 1.2), y: num(1, 900), w: num(2, 780), h: num(3, 540), bg, x: num(5, 70), snap: (p[6] || '').toLowerCase() === 'snap', faceY: num(7, 0.42), fadeAt: num(8, -1), chrome};
};
// Dark backgrounds get light text, every other background gets dark purple text.
const isDark = (hex: string) => {
  const m = hex.replace('#', '');
  const f = m.length === 3 ? m.split('').map((c) => c + c).join('') : m.slice(0, 6);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b < 110;
};

export const ShrinkToFrame: React.FC<EffectProps> = ({src, trimStart, text, label}) => {
  const {frame, sec} = useProgress();
  const {shrinkAt, y, w, h, bg, x, snap, faceY, fadeAt, chrome} = parse(label);
  const dur = snap ? 0.15 : 0.6;
  const gone = fadeAt >= 0 ? interpolate(frame, [sec(fadeAt), sec(fadeAt + 0.3)], [1, 0], clamp) : 1;
  const p = interpolate(frame, [sec(shrinkAt), sec(shrinkAt + dur)], [0, 1], {...clamp, easing: snap ? snapEase : bounceSettle});
  const pc = Math.min(1, Math.max(0, p));
  const fw = 1080 + (w - 1080) * p;
  const fh = 1920 + (h - 1920) * p;
  const fx = x * p;
  const fy = y * p;
  // The clip fills the window like "cover"; their face stays near the middle of the window.
  const s = Math.max(fw / 1080, fh / 1920);
  const ix = (fw - 1080 * s) / 2;
  const iy = Math.min(0, Math.max(fh - 1920 * s, fh / 2 - faceY * 1920 * s));
  const radius = 44 * pc;
  const lines = (text || '').split('|').map((l) => l.trim()).filter(Boolean);
  const ink = isDark(bg) ? colors.lilacMist : colors.darkPurple;
  const renderLine = (l: string, i: number) =>
    l.split('*').map((part, k) => (
      <span key={`${i}-${k}`} style={{color: k % 2 === 1 ? colors.orange : ink}}>
        {part}
      </span>
    ));
  return (
    <AbsoluteFill style={{background: bg}}>
      {chrome ? <LiquidChrome /> : null}
      <div style={{position: 'absolute', left: fx, top: fy, width: fw, height: fh, borderRadius: radius, overflow: 'hidden', boxShadow: `0 22px 50px ${colors.darkPurple}55`, opacity: gone}}>
        <div style={{position: 'absolute', left: ix, top: iy, width: 1080, height: 1920, transformOrigin: '0 0', scale: s}}>
          <Clip src={src} trimStart={trimStart} />
        </div>
        <div style={{position: 'absolute', inset: 0, borderRadius: radius, border: `${8 * pc}px solid ${colors.lilacMist}`, boxSizing: 'border-box'}} />
      </div>
      {lines.length ? (
        <div style={{position: 'absolute', left: x, bottom: 1920 - y + 60, width: 887 - x, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 10, opacity: gone}}>
          {lines.map((l, i) => {
            const t0 = shrinkAt + dur * 0.6 + i * 0.35;
            const t = interpolate(frame, [sec(t0), sec(t0 + 0.4)], [0, 1], {...clamp, easing: bounceSettle});
            return (
              <div
                key={i}
                style={{
                  fontFamily: fonts.title,
                  fontSize: i === 0 ? 128 : 92,
                  lineHeight: 1.02,
                  whiteSpace: 'nowrap',
                  opacity: Math.min(1, t * 1.6),
                  translate: `0px ${(1 - t) * 40}px`,
                }}
              >
                {renderLine(l, i)}
              </div>
            );
          })}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
