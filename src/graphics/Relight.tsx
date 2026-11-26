import React, {useContext} from 'react';
import {ItemStartContext, startsWithVideo} from '../lookContext';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {clamp} from '../anim';

// Relight: soft coloured lights drawn over the footage
// to change the lighting feel (warm, cinematic, backlight...). It is an approximation: the lights are
// glows blended over the picture, not an AI that reads the face. Opt-in only, because it changes how the
// footage looks (their rule: never change the colour of their footage unless they switches this on).
// Put relight items on a graphics track right above the video, below text and captions.
export const lightSchema = z.object({
  x: z.number().default(540).describe('Light centre in px of the 1080x1920 frame.'),
  y: z.number().default(700),
  color: z.string().default('#FFB070'),
  intensity: z.number().min(0).max(1).default(0.5),
  radius: z.number().min(50).default(700),
});

export const relightSchema = z.object({
  preset: z.string().default('custom').describe('Name of the preset it started from (label only).'),
  lights: z.array(lightSchema).max(4).default([]),
  darken: z.number().min(0).max(1).default(0).describe('Dims the whole picture so the lights stand out.'),
  vignette: z.number().min(0).max(1).default(0).describe('Darker corners.'),
  warmth: z.number().min(-1).max(1).default(0).describe('Overall tint: above 0 warmer (orange), below 0 cooler (blue).'),
  fade: z.number().min(0).default(0.3).describe('Seconds to fade the light in and out.'),
});
export type RelightProps = z.infer<typeof relightSchema>;

// Presets only add light.
// Dim, dark corners and warm/cool stay available as optional sliders, at 0 by default.
type Preset = Omit<RelightProps, 'fade' | 'preset'> & {label: string};
export const relightPresets: Record<string, Preset> = {
  warmCinematic: {label: 'Warm movie light', darken: 0, vignette: 0, warmth: 0, lights: [{x: 280, y: 620, color: '#FFB070', intensity: 0.55, radius: 760}]},
  goldenHour: {label: 'Golden hour', darken: 0, vignette: 0, warmth: 0, lights: [{x: 920, y: 320, color: '#FFC46B', intensity: 0.7, radius: 950}]},
  softFace: {label: 'Soft face light', darken: 0, vignette: 0, warmth: 0, lights: [{x: 540, y: 820, color: '#FFF4E8', intensity: 0.45, radius: 620}]},
  cosyLamp: {label: 'Warm lamp', darken: 0, vignette: 0, warmth: 0, lights: [{x: 120, y: 420, color: '#FF9A4D', intensity: 0.7, radius: 700}]},
  blueBacklight: {label: 'Blue backlight', darken: 0, vignette: 0, warmth: 0, lights: [{x: 540, y: 260, color: '#4D8BFF', intensity: 0.7, radius: 760}]},
  redPurple: {label: 'Berry rim light', darken: 0, vignette: 0, warmth: 0, lights: [{x: 140, y: 980, color: '#FF3D6E', intensity: 0.6, radius: 650}, {x: 960, y: 520, color: '#B04DFF', intensity: 0.6, radius: 650}]},
  neonSides: {label: 'Neon rim lights', darken: 0, vignette: 0, warmth: 0, lights: [{x: 40, y: 900, color: '#FF5AB6', intensity: 0.7, radius: 600}, {x: 1040, y: 900, color: '#3DE0FF', intensity: 0.6, radius: 600}]},
  mysterious: {label: 'Violet mystery', darken: 0, vignette: 0, warmth: 0, lights: [{x: 860, y: 700, color: '#7A5CFF', intensity: 0.5, radius: 600}]},
  darkNight: {label: 'Moonlight', darken: 0, vignette: 0, warmth: 0, lights: [{x: 540, y: 720, color: '#9FB8FF', intensity: 0.35, radius: 520}]},
};

const hexToRgb = (c: string) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(c.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const withAlpha = (c: string, a: number) => {
  const rgb = hexToRgb(c);
  return rgb ? `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})` : c;
};

export const Relight: React.FC<RelightProps> = ({lights, darken, vignette, warmth, fade}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames, width, height} = useVideoConfig();
  // Light positions are saved on the tall 1080 x 1920 page.
  const atX = (x: number) => (x * width) / 1080;
  const atY = (y: number) => (y * height) / 1920;
  const f = Math.max(1, Math.round(fade * fps));
  const fadeIn = startsWithVideo(useContext(ItemStartContext)) ? 1 : interpolate(frame, [0, f], [0, 1], clamp);
  const k = Math.min(fadeIn, interpolate(durationInFrames - frame, [0, f], [0, 1], clamp));
  const tint = warmth >= 0 ? '#FF8A3D' : '#3D7BFF';
  return (
    <AbsoluteFill style={{opacity: k, pointerEvents: 'none'}}>
      {darken > 0 ? <AbsoluteFill style={{background: `rgba(20,10,30,${darken * 0.55})`, mixBlendMode: 'multiply'}} /> : null}
      {warmth !== 0 ? <AbsoluteFill style={{background: tint, opacity: Math.abs(warmth) * 0.35, mixBlendMode: 'soft-light'}} /> : null}
      {lights.map((l, i) => (
        <React.Fragment key={i}>
          <AbsoluteFill
            style={{
              background: `radial-gradient(circle ${l.radius}px at ${atX(l.x)}px ${atY(l.y)}px, ${withAlpha(l.color, l.intensity)}, ${withAlpha(l.color, 0)})`,
              mixBlendMode: 'soft-light',
            }}
          />
          <AbsoluteFill
            style={{
              background: `radial-gradient(circle ${l.radius}px at ${atX(l.x)}px ${atY(l.y)}px, ${withAlpha(l.color, l.intensity * 0.55)}, ${withAlpha(l.color, 0)})`,
              mixBlendMode: 'screen',
            }}
          />
        </React.Fragment>
      ))}
      {vignette > 0 ? (
        <AbsoluteFill style={{background: `radial-gradient(ellipse 75% 60% at 50% 45%, rgba(0,0,0,0) 45%, rgba(10,5,20,${vignette * 0.8}) 100%)`}} />
      ) : null}
    </AbsoluteFill>
  );
};
