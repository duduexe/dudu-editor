import type React from 'react';
import {useEffect, useRef, useState} from 'react';
import {continueRender, delayRender, staticFile} from 'remotion';
import {z} from 'zod';
import {colors} from './brand';

// Text styling shared by free text items and captions (the user, 2026-10-24: spacing, alignment,
// stroke, glow, shadow with thickness and colour). Colours are any CSS colour; the editing page
// offers the 7 kit colours first.
export const textStyleSchema = z.object({
  font: z.string().default('Poppins').describe('Font family name.'),
  fontFile: z.string().default('').describe('Font file inside public/ for fonts that are not built in (them Fonts folder).'),
  weight: z.number().default(800),
  size: z.number().min(8).default(96),
  color: z.string().default(colors.veryLightLilac),
  align: z.enum(['left', 'center', 'right']).default('center'),
  letterSpacing: z.number().default(0).describe('px between letters, can be negative.'),
  lineHeight: z.number().min(0.6).default(1.15).describe('Line spacing, x the font size.'),
  uppercase: z.boolean().default(false),
  stroke: z.object({on: z.boolean().default(false), width: z.number().min(0).default(6), color: z.string().default(colors.ink)}).prefault({}),
  glow: z.object({on: z.boolean().default(false), color: z.string().default(colors.lilac), size: z.number().min(0).default(24), strength: z.number().min(1).max(4).default(2)}).prefault({}),
  shadow: z
    .object({on: z.boolean().default(false), color: z.string().default('rgba(69,39,133,0.6)'), blur: z.number().min(0).default(20), x: z.number().default(0), y: z.number().default(6)})
    .prefault({}),
  background: z
    .object({on: z.boolean().default(false), color: z.string().default(colors.veryLightLilac), padding: z.number().min(0).default(24), radius: z.number().min(0).default(20)})
    .prefault({}),
});
export type TextStyle = z.infer<typeof textStyleSchema>;

// CSS for a text style. The stroke is drawn behind the fill (paint-order) so letters keep their shape.
export const textStyleCss = (s: TextStyle): React.CSSProperties => {
  const shadows: string[] = [];
  if (s.glow.on) for (let i = 0; i < s.glow.strength; i++) shadows.push(`0 0 ${s.glow.size * (i + 1) * 0.6}px ${s.glow.color}`);
  if (s.shadow.on) shadows.push(`${s.shadow.x}px ${s.shadow.y}px ${s.shadow.blur}px ${s.shadow.color}`);
  return {
    fontFamily: s.font.includes('"') || s.font.includes(',') ? s.font : `"${s.font}"`,
    fontWeight: s.weight,
    fontSize: s.size,
    color: s.color,
    textAlign: s.align,
    letterSpacing: s.letterSpacing,
    lineHeight: s.lineHeight,
    textTransform: s.uppercase ? 'uppercase' : 'none',
    WebkitTextStroke: s.stroke.on && s.stroke.width > 0 ? `${s.stroke.width * 2}px ${s.stroke.color}` : undefined,
    paintOrder: 'stroke fill',
    textShadow: shadows.length ? shadows.join(', ') : undefined,
    background: s.background.on ? s.background.color : undefined,
    padding: s.background.on ? `${s.background.padding * 0.5}px ${s.background.padding}px` : undefined,
    borderRadius: s.background.on ? s.background.radius : undefined,
    whiteSpace: 'pre-wrap',
    boxDecorationBreak: 'clone',
    WebkitBoxDecorationBreak: 'clone',
  };
};

// Loads a font file once (fonts from them Fonts folder are copied to public/assets/fonts/user/).
const loading = new Map<string, Promise<void>>();
export const loadFontFile = (family: string, file: string) => {
  const key = `${family}|${file}`;
  let p = loading.get(key);
  if (!p) {
    const face = new FontFace(family, `url('${staticFile(file)}')`);
    p = face
      .load()
      .then((f) => (document.fonts as unknown as {add: (f: FontFace) => void}).add(f))
      .catch(() => console.log(`Font file not found: ${file}`));
    loading.set(key, p);
  }
  return p;
};

// Waits for a font file before the frame is captured.
export const useFontFile = (family: string, file: string) => {
  const [handle] = useState(() => (file ? delayRender(`Font ${family}`) : null));
  const done = useRef(false);
  useEffect(() => {
    if (!file) {
      if (handle !== null && !done.current) {
        done.current = true;
        continueRender(handle);
      }
      return;
    }
    loadFontFile(family, file).then(() => {
      if (handle !== null && !done.current) {
        done.current = true;
        continueRender(handle);
      }
    });
  }, [family, file, handle]);
};
