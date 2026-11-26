import {continueRender, delayRender, staticFile} from 'remotion';

// Fonts of the shared library site (stands in for src/fonts.ts there, see vite.config.ts). Only fonts that may be
// shared: SIL Open Font License, plus DejaVu (free licence). The personal brand fonts are swapped for these by
// name when the site is built (fontSwap in vite.config.ts), so the previews keep the same kind of letters.
const files = [
  {family: 'Poppins', file: 'Poppins-ExtraBold.ttf', weight: '800'},
  {family: 'Poppins', file: 'Poppins-Bold.ttf', weight: '700'},
  {family: 'Fredoka', file: 'Fredoka-Variable.ttf', weight: '300 700'},
  {family: 'Kristi', file: 'Kristi-Regular.ttf', weight: '400'},
  {family: 'Gochi Hand', file: 'GochiHand-Regular.ttf', weight: '400'},
  {family: 'Noto Sans', file: 'NotoSans-Variable.ttf', weight: '100 900'},
  {family: 'Instrument Serif', file: 'InstrumentSerif-Italic.ttf', weight: '400'},
  {family: 'Silkscreen', file: 'Silkscreen-Regular.ttf', weight: '400'},
  {family: 'DejaVu Serif', file: 'DejaVuSerif-Bold.ttf', weight: '700'},
];

let loaded = false;

export const loadFonts = () => {
  if (loaded) return;
  loaded = true;
  const handle = delayRender('Loading fonts');
  Promise.all(
    files.map((f) => {
      const face = new FontFace(f.family, `url('${staticFile(`assets/fonts/${f.file}`)}')`, {weight: f.weight});
      return face
        .load()
        .then(() => (document.fonts as unknown as {add: (f: FontFace) => void}).add(face))
        .catch(() => console.log(`Font not found: ${f.family}`));
    }),
  ).finally(() => continueRender(handle));
};

export const fontFiles = files.map((f) => f.file);
