import {interpolate} from 'remotion';
import {z} from 'zod';
import {colors} from './brand';

// Poppins is very wide: about 0.9 em per character (measured by eye on renders).
// Shrinks a font size so one line fits inside the safe width (1080 - 2 x 120 px).
export const fitFont = (text: string, max: number, width = 840, emPerChar = 0.9) =>
  Math.min(max, Math.floor(width / (Math.max(1, text.length) * emPerChar)));

export const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

// Seconds to frames.
export const toFrames = (fps: number) => (sec: number) => Math.round(sec * fps);

// Kit color names usable in timeline.json. Ink and the backgrounds are left out on purpose for text on video.
export const textColor = z.enum(['lightLilac', 'veryLightLilac', 'sunset', 'lilac']);
export type TextColor = z.infer<typeof textColor>;
export const colorOf = (c: TextColor) => colors[c];

// Entrance used by most graphics: bounce up from below with a small scale.
export const enter = (frame: number, start: number, end: number, easing: (t: number) => number) => ({
  translate: interpolate(frame, [start, end], ['0px 80px', '0px 0px'], {...clamp, easing}),
  scale: interpolate(frame, [start, end], [0.6, 1], {...clamp, easing}),
  opacity: interpolate(frame, [start, start + 3], [0, 1], clamp),
});

// Exit used by most graphics: lift up and fade over the last frames.
export const exit = (frame: number, start: number, end: number, easing: (t: number) => number) => ({
  translate: interpolate(frame, [start, end], ['0px 0px', '0px -120px'], {...clamp, easing}),
  opacity: interpolate(frame, [start, end], [1, 0], clamp),
});

// Soft dark purple (Ink) shadow under bold text: no hard edge,
// no outline. Handwritten text gets no shadow at all.
// `strength` 0..1 lets the shadow fade in as a secondary motion layer.
export const softShadow = (strength = 1) => {
  const a = (x: number) => Math.round(x * strength * 255).toString(16).padStart(2, '0');
  return `0 6px 20px ${colors.ink}${a(0.6)}, 0 2px 6px ${colors.ink}${a(0.35)}`;
};
