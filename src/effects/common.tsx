import React from 'react';
import {AbsoluteFill, Img, interpolate, random, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {colors, fonts} from '../brand';
import {clamp} from '../anim';
import {FootageLook} from '../footageLook';
import {Media} from '../graphics/Media';
import {Video} from '@remotion/media';

// Shared pieces for the reel effects (2026-10-23). Original Dudu versions of effect names
// listed in @charliehills' Instagram post "20 video effects for Claude".

export type FacePoint = [number, number, number, number]; // [seconds, centre x, centre y, face width] in px on 1080x1920

export type EffectProps = {
  src: string; // the talking clip
  cutout: string; // the same clip with the person cut out (transparent .webm), or '' when not available
  trimStart: number;
  nextSrc: string; // second clip, for effects that move from one shot to the next
  nextTrimStart: number;
  face: FacePoint[]; // from scripts/face_track.py; empty = face assumed at the centre
  text: string;
  label: string;
  images: string[];
  still: string; // a still frame of the clip, used where many copies are needed (shatter, grid)
};

// Face centre and size at the current frame, smoothed over 0.6 s so overlays do not jitter.
export const useFace = (face: FacePoint[], trimStart: number) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = trimStart + frame / fps;
  if (face.length === 0) return {x: 540, y: 820, w: 520};
  const near = face.filter((f) => Math.abs(f[0] - t) <= 0.3);
  const pts = near.length ? near : [face.reduce((a, b) => (Math.abs(b[0] - t) < Math.abs(a[0] - t) ? b : a))];
  const avg = (i: number) => pts.reduce((s, p) => s + p[i], 0) / pts.length;
  return {x: avg(1), y: avg(2), w: avg(3)};
};

export const useProgress = () => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  return {frame, fps, d: durationInFrames, sec: (s: number) => Math.round(s * fps)};
};

const fill: React.CSSProperties = {position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, objectFit: 'cover'};

// The original footage. Only the filters, video effects and zooms the user adds themselves change it, the
// same as on the video layer (FootageLook).
// The copy uses the same video player as the video layer (@remotion/media), so its colours match the footage
// underneath exactly. With OffthreadVideo the copy looked a little different in the preview and the colour
// seemed to change when an effect started.
// Speed of the footage under an effect (2026-11-02, Sort Me video played 5% faster): the copy plays at the
// same speed as the clip on the video layer, so their lips stay in time. Set by ReelEffect from props.speed.
export const SpeedContext = React.createContext(1);

export const Clip: React.FC<{src: string; trimStart: number; style?: React.CSSProperties}> = ({src, trimStart, style}) => {
  const {fps} = useVideoConfig();
  const speed = React.useContext(SpeedContext);
  // No src = draw nothing: the effect then sits over the video layer itself (no second copy).
  if (!src) return null;
  return (
    <FootageLook src={src}>
      {/\.(mp4|mov)$/i.test(src) ? (
        <Video src={staticFile(src)} trimBefore={Math.round(trimStart * fps)} playbackRate={speed} muted objectFit="cover" style={{...fill, ...style}} />
      ) : (
        <Media src={src} trimStart={trimStart} style={{...fill, ...style}} />
      )}
    </FootageLook>
  );
};

// Their cut-out (.webm with a see-through background) also uses the footage's player (2026-11-03, Sort Me: with
// OffthreadVideo the cut-out looked a little more yellow than their footage in the preview).
export const Cut: React.FC<{src: string; trimStart: number; style?: React.CSSProperties}> = ({src, trimStart, style}) => {
  const {fps} = useVideoConfig();
  if (!src) return null;
  return (
    <FootageLook src={src}>
      {/\.webm$/i.test(src) ? (
        <Video src={staticFile(src)} trimBefore={Math.round(trimStart * fps)} muted objectFit="cover" style={{...fill, ...style}} />
      ) : (
        <Media src={src} trimStart={trimStart} transparent style={{...fill, ...style}} />
      )}
    </FootageLook>
  );
};

export const Still: React.FC<{src: string; style?: React.CSSProperties}> = ({src, style}) => <Img src={staticFile(src)} style={{...fill, ...style}} />;

// Very light lilac stage with a soft lilac floor grid in perspective (our own take on a "studio" backdrop).
export const Stage: React.FC<{grid?: boolean}> = ({grid = true}) => (
  <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 30%, #FFFFFF 0%, ${colors.veryLightLilac} 55%, ${colors.lightLilac} 130%)`}}>
    {grid ? (
      <div style={{position: 'absolute', left: -1080, right: -1080, top: 1100, height: 1400, perspective: 600, perspectiveOrigin: '50% 0%'}}>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            transform: 'rotateX(70deg)',
            transformOrigin: '50% 0%',
            backgroundImage: `linear-gradient(${colors.lilac}55 2px, transparent 2px), linear-gradient(90deg, ${colors.lilac}55 2px, transparent 2px)`,
            backgroundSize: '140px 140px',
            maskImage: 'linear-gradient(to bottom, transparent, black 40%)',
          }}
        />
      </div>
    ) : null}
  </AbsoluteFill>
);

// Small rounded pill label, kit colours.
export const Pill: React.FC<{text: string; tone?: 'sunset' | 'light'; style?: React.CSSProperties}> = ({text, tone = 'light', style}) => (
  <div
    style={{
      position: 'absolute',
      padding: '14px 30px',
      borderRadius: 999,
      fontFamily: fonts.ui,
      fontWeight: 700,
      fontSize: 40,
      color: tone === 'sunset' ? '#FFFFFF' : colors.ink,
      background: tone === 'sunset' ? colors.sunset : '#FFFFFFEE',
      boxShadow: `0 8px 24px ${colors.ink}33`,
      whiteSpace: 'nowrap',
      ...style,
    }}
  >
    {text}
  </div>
);

// Window chrome used by several effects (Dudu .exe window style: Ink outline, three dots).
export const Window: React.FC<{title?: string; dark?: boolean; width: number; height: number; style?: React.CSSProperties; children?: React.ReactNode}> = ({
  title,
  dark,
  width,
  height,
  style,
  children,
}) => (
  <div
    style={{
      position: 'absolute',
      width,
      height,
      borderRadius: 26,
      background: dark ? colors.ink : '#FFFFFF',
      border: `4px solid ${colors.ink}`,
      boxShadow: `0 24px 60px ${colors.ink}40`,
      overflow: 'hidden',
      ...style,
    }}
  >
    <div style={{height: 54, display: 'flex', alignItems: 'center', gap: 12, padding: '0 22px', borderBottom: `3px solid ${dark ? '#FFFFFF22' : colors.lightLilac}`}}>
      {[colors.sunset, colors.lilac, colors.lightLilac].map((c) => (
        <div key={c} style={{width: 16, height: 16, borderRadius: 8, background: c}} />
      ))}
      {title ? <div style={{marginLeft: 'auto', fontFamily: fonts.ui, fontWeight: 700, fontSize: 26, color: dark ? colors.lightLilac : colors.ink}}>{title}</div> : null}
    </div>
    {children}
  </div>
);

// Grey-lilac placeholder lines, like text in a UI card.
export const Lines: React.FC<{n: number; dark?: boolean; reveal?: number}> = ({n, dark, reveal = 1}) => (
  <div style={{padding: 26, display: 'flex', flexDirection: 'column', gap: 18}}>
    {Array.from({length: n}).map((_, i) => (
      <div
        key={i}
        style={{
          height: 16,
          borderRadius: 8,
          width: `${(0.55 + random(`l${i}`) * 0.4) * 100 * Math.min(1, Math.max(0, reveal * n - i))}%`,
          background: dark ? '#FFFFFF33' : colors.lightLilac,
        }}
      />
    ))}
  </div>
);

// Generic four-point sparkle, our stand-in icon (no third-party logos).
export const Sparkle: React.FC<{size: number; color?: string; style?: React.CSSProperties}> = ({size, color = colors.sunset, style}) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={style}>
    <path d="M50 0 C55 35 65 45 100 50 C65 55 55 65 50 100 C45 65 35 55 0 50 C35 45 45 35 50 0Z" fill={color} />
  </svg>
);

export const fadeIn = (frame: number, a: number, b: number) => interpolate(frame, [a, b], [0, 1], clamp);
