import {z} from 'zod';

// Filters and Adjust: opt-in colour looks on their footage.
// They are items on a "filters" layer, so they only change the footage where and when they adds them
// (their rule stays: never a colour change unless they adds one). Only the footage is changed;
// graphics, text and captions on top keep their colours. Our own approximations of the looks.

export const adjustKeys = ['exposure', 'contrast', 'saturation', 'temperature', 'tint', 'highlights', 'shadows', 'fade', 'vignette', 'grain', 'sharpen'] as const;
export type AdjustKey = (typeof adjustKeys)[number];
export const adjustInfo: Record<AdjustKey, {label: string; min: number; max: number; hint?: string}> = {
  exposure: {label: 'Exposure', min: -100, max: 100},
  contrast: {label: 'Contrast', min: -100, max: 100},
  saturation: {label: 'Saturation', min: -100, max: 100},
  temperature: {label: 'Temperature', min: -100, max: 100, hint: 'Warmer (orange) or cooler (blue)'},
  tint: {label: 'Tint', min: -100, max: 100, hint: 'Pinker or greener'},
  highlights: {label: 'Highlights', min: -100, max: 100},
  shadows: {label: 'Shadows', min: -100, max: 100},
  fade: {label: 'Fade', min: 0, max: 100, hint: 'Lifts the blacks for a washed film look'},
  vignette: {label: 'Vignette', min: 0, max: 100, hint: 'Darker corners'},
  grain: {label: 'Grain', min: 0, max: 100},
  sharpen: {label: 'Sharpness', min: 0, max: 100},
};
export const adjustSchema = z.object(Object.fromEntries(adjustKeys.map((k) => [k, z.number().default(0)])) as Record<AdjustKey, z.ZodDefault<z.ZodNumber>>);
export type Adjust = z.infer<typeof adjustSchema>;

type Preset = {label: string; group: string; adjust: Partial<Adjust>; mono?: number; gain?: [number, number, number]; lift?: [number, number, number]};
export const filterPresets: Record<string, Preset> = {
  // The overall mood the Warm cinematic and Cosy lamp lights used to add, now as filters.
  warmCinematic: {label: 'Warm Movie', group: 'Movies', adjust: {exposure: -18, contrast: 10, temperature: 32, vignette: 55, shadows: -10}, gain: [1.04, 1, 0.94]},
  cosyLamp: {label: 'Warm Living Room', group: 'Portrait', adjust: {exposure: -24, contrast: 6, temperature: 40, vignette: 60, highlights: 8, fade: 8}, gain: [1.06, 0.99, 0.9], lift: [0.02, 0.01, 0]},
  retroFilm: {label: 'Old Reel', group: 'Retro', adjust: {temperature: 25, fade: 30, saturation: -10, contrast: -5, grain: 25}, lift: [0.04, 0.02, 0]},
  eightK: {label: 'Ultra Sharp', group: 'Clean and vivid', adjust: {contrast: 14, saturation: 10, sharpen: 55, highlights: -10}},
  clear: {label: 'Crisp', group: 'Clean and vivid', adjust: {exposure: 6, contrast: 10, saturation: 15, sharpen: 35, shadows: 10}},
  blueGrey: {label: 'Steel Blue', group: 'Movies', adjust: {saturation: -35, temperature: -20, contrast: 10}, lift: [0, 0.01, 0.04]},
  velvetSkin: {label: 'Soft Skin', group: 'Portrait', adjust: {exposure: 6, fade: 10, tint: 8, saturation: -5, highlights: -12}},
  coquettePink: {label: 'Blush Bow', group: 'Portrait', adjust: {tint: 25, exposure: 8, saturation: -5, fade: 15}, lift: [0.05, 0, 0.03]},
  sunnyCoast: {label: 'Seaside Sun', group: 'Portrait', adjust: {exposure: 10, saturation: 25, temperature: 10, contrast: 5}},
  dimLight: {label: 'Low Lamp', group: 'Movies', adjust: {exposure: -15, contrast: 10, saturation: -15, temperature: 10, vignette: 35}},
  chillyFilm: {label: 'Cold Film', group: 'Movies', adjust: {temperature: -30, saturation: -15, fade: 20, tint: 5}},
  summerTale: {label: 'Summer Story', group: 'Movies', adjust: {temperature: 30, saturation: 20, tint: 5, contrast: 5}, lift: [0.03, 0.01, 0]},
  oppenheimer: {label: 'Atomic Drama', group: 'Movies', adjust: {saturation: -40, contrast: 25, temperature: 15, fade: 10, vignette: 30, grain: 20}},
  greenOrange: {label: 'Green and Ember', group: 'Movies', adjust: {saturation: 15, contrast: 15}, gain: [1.06, 1, 0.92], lift: [0, 0.04, 0.07]},
  highSaturation: {label: 'Full Colour', group: 'Clean and vivid', adjust: {saturation: 50, contrast: 10}},
  wongKarWai: {label: 'Neon Night Romance', group: 'Movies', adjust: {saturation: 25, contrast: 20, temperature: 10, tint: -15, vignette: 30, grain: 15}},
  cyanGold: {label: 'Sea and Sun', group: 'Retro', adjust: {temperature: 10, tint: -5, saturation: 10, contrast: 10}, gain: [1.05, 1, 0.95], lift: [0, 0.04, 0.06]},
  oldPolaroid: {label: 'Instant Photo', group: 'Retro', adjust: {fade: 40, saturation: -25, temperature: 15, vignette: 25, contrast: -10}, lift: [0.05, 0.04, 0.06]},
  miami: {label: 'Beach Neon', group: 'Retro', adjust: {saturation: 30, contrast: 10, temperature: -5, tint: 10}, gain: [1.05, 0.98, 1.05]},
  oliveGold: {label: 'Olive Glow', group: 'Retro', adjust: {temperature: 20, tint: -20, saturation: -10, vignette: 30, fade: 15}, lift: [0.02, 0.04, 0]},
  vhs: {label: 'VHS', group: 'Retro', adjust: {saturation: -20, contrast: -15, fade: 25, grain: 40}, lift: [0.03, 0, 0.05]},
  goldenGrain: {label: 'Honey Grain', group: 'Retro', adjust: {temperature: 35, saturation: 5, grain: 35, contrast: 5}},
  hollywoodPast: {label: 'Golden Age Cinema', group: 'Retro', adjust: {saturation: -60, temperature: 30, fade: 20, grain: 30}},
  mono: {label: 'Black & White', group: 'Mono', adjust: {contrast: 15}, mono: 1},
  noir: {label: 'Noir', group: 'Mono', adjust: {contrast: 40, vignette: 40, exposure: -5, grain: 15}, mono: 1},
  silver: {label: 'Silver Print', group: 'Mono', adjust: {contrast: 5, fade: 20, exposure: 5}, mono: 1},
};
export const filterGroups = ['Movies', 'Retro', 'Portrait', 'Clean and vivid', 'Mono'];

export const filterSchema = z.object({
  preset: z.string().default('none').describe('A key of filterPresets, or none (Adjust only).'),
  intensity: z.number().min(0).max(100).default(80),
  adjust: adjustSchema.prefault({}),
  fade: z.number().min(0).default(0.2).describe('Seconds to blend the filter in and out.'),
});
export type FilterProps = z.infer<typeof filterSchema>;

// The look as numbers: a colour matrix (4x5, rows R G B A), a tone curve, sharpening, grain, vignette.
export type Grade = {matrix: number[]; curve: number[] | null; sharpen: number; grain: number; vignette: number};

const identity = () => [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];
// a then b (both 4x5)
const mul = (b: number[], a: number[]) => {
  const out: number[] = [];
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 5; c++) {
      let s = c === 4 ? b[r * 5 + 4] : 0;
      for (let k = 0; k < 4; k++) s += b[r * 5 + k] * (c === 4 ? a[k * 5 + 4] : a[k * 5 + c]);
      out.push(s);
    }
  return out;
};
const sat = (s: number) => {
  const r = 0.2126, g = 0.7152, b = 0.0722;
  return [r + (1 - r) * s, g - g * s, b - b * s, 0, 0, r - r * s, g + (1 - g) * s, b - b * s, 0, 0, r - r * s, g - g * s, b + (1 - b) * s, 0, 0, 0, 0, 0, 1, 0];
};
const scaleOffset = (m: [number, number, number], o: [number, number, number]) => [m[0], 0, 0, 0, o[0], 0, m[1], 0, 0, o[1], 0, 0, m[2], 0, o[2], 0, 0, 0, 1, 0];

export const gradeOf = (p: Pick<FilterProps, 'preset' | 'intensity' | 'adjust'>, strength = 1): Grade => {
  const pr = filterPresets[p.preset];
  const k = pr ? (p.intensity / 100) * strength : 0;
  const a = {} as Adjust;
  for (const key of adjustKeys) a[key] = (pr?.adjust[key] ?? 0) * k + (p.adjust?.[key] ?? 0) * strength;
  let m = identity();
  if (pr?.mono) m = mul(sat(1 - pr.mono * k), m);
  const e = Math.pow(2, a.exposure / 100);
  m = mul(scaleOffset([e, e, e], [0, 0, 0]), m);
  const c = 1 + a.contrast / 100;
  m = mul(scaleOffset([c, c, c], [0.5 * (1 - c), 0.5 * (1 - c), 0.5 * (1 - c)]), m);
  m = mul(sat(Math.max(0, 1 + a.saturation / 100)), m);
  const t = a.temperature / 100;
  const ti = a.tint / 100;
  m = mul(scaleOffset([1 + 0.14 * t + 0.04 * ti, 1 - 0.1 * ti, 1 - 0.16 * t + 0.06 * ti], [0, 0, 0]), m);
  if (pr?.gain) m = mul(scaleOffset([1 + (pr.gain[0] - 1) * k, 1 + (pr.gain[1] - 1) * k, 1 + (pr.gain[2] - 1) * k], [0, 0, 0]), m);
  const lift = pr?.lift ? pr.lift.map((v) => v * k) : [0, 0, 0];
  const fd = a.fade / 100;
  m = mul(scaleOffset([1 - 0.22 * fd, 1 - 0.22 * fd, 1 - 0.22 * fd], [0.16 * fd + lift[0], 0.16 * fd + lift[1], 0.16 * fd + lift[2]]), m);
  // Tone curve for highlights and shadows, sampled at 0, .25, .5, .75, 1.
  const hs = a.shadows / 100;
  const hh = a.highlights / 100;
  const curve = hs || hh ? [0, 0.25, 0.5, 0.75, 1].map((x, i) => Math.min(1, Math.max(0, x + hs * 0.14 * [0.3, 1, 0.4, 0, 0][i] + hh * 0.14 * [0, 0, 0.4, 1, 0.3][i]))) : null;
  return {matrix: m, curve, sharpen: a.sharpen / 100, grain: a.grain / 100, vignette: a.vignette / 100};
};

export const combineGrades = (grades: Grade[]): Grade | null => {
  if (!grades.length) return null;
  return grades.reduce((acc, g) => ({
    matrix: mul(g.matrix, acc.matrix),
    curve: acc.curve ?? g.curve,
    sharpen: Math.min(1, acc.sharpen + g.sharpen),
    grain: Math.min(1, acc.grain + g.grain),
    vignette: Math.min(1, acc.vignette + g.vignette),
  }));
};

export const isIdentity = (g: Grade) => !g.curve && g.sharpen === 0 && g.matrix.every((v, i) => Math.abs(v - identity()[i]) < 1e-4);
