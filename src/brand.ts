import {Easing} from 'remotion';

// Final "Liquid Pop" brand colours (brand guide 2026-10-31, preferences/brand_kit/261031_dudu_design_v06.md).
// The old names are kept so every graphic keeps working; they now point to the new colours.
export const colors = {
  darkPurple: '#452785', // all text, outlines, shadows
  lilacMist: '#F3EDFF', // background
  lightLilacNew: '#E6D5FA', // background, caption text
  lilacNew: '#C5A1F4', // waves, shapes, gradients
  orange: '#EF9C54', // the ONLY highlight
  lime: '#E7EE65', // window title bars, sparkles, pixel blocks
  neonPurple: '#9B30FF', // depth inside chrome and gradients only, never text
  // Old names (brand kit v07) mapped to the new palette:
  veryLightLilac: '#F3EDFF',
  veryLightPink: '#E6D5FA', // pink is gone
  lightLilac: '#E6D5FA',
  lilac: '#C5A1F4',
  sunset: '#EF9C54',
  bubblegum: '#EF9C54', // pink is gone: orange is the only accent
  ink: '#452785',
} as const;

// Brand fonts (final guide). Files are in public/assets/fonts and public/assets/fonts/user (see fonts.ts).
export const fonts = {
  title: '"Fredoka", Poppins',
  subtitle: '"Poppins", "Kristi", Poppins',
  // Secondary subtitle (script).
  handwritten: '"Kristi", "Gochi Hand"',
  // Other secondary subtitle options (italic serif, condensed grotesque). Not defaults.
  subtitleSerifItalic: '"Instrument Serif Italic", "Instrument Serif", "DejaVu Serif"',
  subtitleCondensed: '"TeX Gyre Heros Condensed", "Noto Sans"',
  // Labels, pills and tech text. Silkscreen has no . _ - : ! ? characters.
  label: 'Silkscreen, Poppins',
  wordmark: '"Fredoka", Fredoka',
  // Text typed into UI objects (search bar, prompt box): a plain sans reads like real typing.
  ui: 'Poppins',
  // Captions: Noto Sans (main), Classic / Noto Sans as the second option.
  caption: 'Noto Sans, "Classic", "Noto Sans"',
  // Italic words in the "mixed" caption template. Noto Sans captions use Instrument Serif (see captionItalicFor).
  serifItalic: '"Instrument Serif", "DejaVu Serif"',
  pirageItalic: '"Instrument Serif", "Instrument Serif"',
} as const;

// Italic font for the "mixed" captions: Instrument Serif when the caption font is Noto Sans, else Instrument Serif.
export const captionItalicFor = (font?: string) => (font && /pirage/i.test(font) ? fonts.pirageItalic : fonts.serifItalic);

// Reel safe zones on a 1080x1920 frame, from the user's reference images
// (brand/261024_reel_safe_zones_v01.png). Margins in px from each edge.
// Below `stepY` (px from the top of the frame) the right margin grows to
// `rightBelowStep` to clear the like / comment / share buttons.
export const safeZones = {
  tiktok: {top: 160, bottom: 480, left: 120, right: 120, stepY: 840, rightBelowStep: 300},
  instagram: {top: 250, bottom: 385, left: 70, right: 55, stepY: 860, rightBelowStep: 193},
  // YouTube has no buttons over the video: only a 5% margin all round, on a 1920x1080 frame.
  youtube: {top: 54, bottom: 54, left: 96, right: 96, stepY: 540, rightBelowStep: 96},
} as const;
export type Platform = keyof typeof safeZones;

// Older shorthand used by the graphics (only `side` is read). Matches TikTok.
export const safe = {top: safeZones.tiktok.top, bottom: safeZones.tiktok.bottom, side: 120} as const;

// Signature "bounce settle" curve from the design file.
export const bounceSettle = Easing.bezier(0.175, 0.885, 0.32, 1.275);
export const easeOut = Easing.bezier(0.16, 1, 0.3, 1);
export const easeIn = Easing.bezier(0.7, 0, 0.84, 0);

export const outline = 4;
export const hardShadow = 8;
