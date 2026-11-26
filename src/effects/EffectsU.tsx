import React from 'react';
import {AbsoluteFill, continueRender, delayRender, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {captionItalicFor, colors} from '../brand';
// 2026-11-23: own copies of mixedLooks and the highlight look (same rules as src/tracks/CaptionsTrack.tsx). Importing that file
// made a loop (schema -> ReelEffect -> EffectsU -> CaptionsTrack -> schema) and the editor page crashed on opening.
type Look = 'bold' | 'serif' | 'small';
const small = new Set(
  ("a an the of to in on at by for with and or but so as is am are was were be it its i i'm my me you your he she her his we our they their " +
    "this that these those from up if not do did just than then " +
    "le la les l' un une des de du d' d'un d'une et ou en au aux à ce ces mon ma mes ton ta tes son sa ses je tu il elle on nous vous ils elles " +
    "que qui ne pas pour par sur dans avec est c'est")
    .split(' '),
);
const bare = (w: string) => w.toLowerCase().replace(/[.,!?;:"“”()]/g, '').replace(/’/g, "'");
const mixedLooks = (words: {text: string; look?: Look}[]): Look[] => {
  const auto: Look[] = words.map((w) => (small.has(bare(w.text)) ? 'small' : 'bold'));
  const content = words.map((_, i) => i).filter((i) => auto[i] !== 'small');
  if (content.length > 1) {
    const anchor = content.reduce((a, b) => (bare(words[b].text).length > bare(words[a].text).length ? b : a));
    const k = content.indexOf(anchor);
    content.forEach((i, j) => (auto[i] = (j - k) % 2 === 0 ? 'bold' : 'serif'));
  }
  return words.map((w, i) => w.look ?? auto[i]);
};
const hlCss: React.CSSProperties = {color: colors.orange, fontSize: '1.47em', display: 'inline-block', fontFamily: '"Fredoka"'};
import type {EffectProps} from './common';
import {eIO, ink, lim, mix, pop} from './DuduRig';

// 2026-11-22, video "Reel Analysis": captions in the middle of the picture sit on Dudu's purple trousers and could not be read.
// Caption Pill: one dark purple glass pill under the captions, in front of the picture. It hugs the line that is said and glides
// to the size of the next line, so it never blinks. It measures the words itself, with the fonts and sizes of the mixed captions.
// text = lines "start>end>dx>top>words" separated by | (seconds of the item; dx and top as in the caption, top empty = the usual
// height; a * after a word = highlighted word). label = "size,bottom" of the captions (default 66,415).

type Line = {a: number; b: number; dx: number; top: number | null; words: {text: string; at: number; until: number; hl: boolean}[]};
type Box = {w: number; h: number};

const parse = (text: string): Line[] =>
  (text || '0>1.2>0>>read every|1.2>2.4>0>>caption|2.4>3.6>0>>on any picture*')
    .split('|')
    .map((l) => l.split('>'))
    .filter((p) => p.length >= 5)
    .map(([a, b, dx, top, ...words]) => ({
      a: Number(a),
      b: Number(b),
      dx: Number(dx) || 0,
      top: top.trim() ? Number(top) : null,
      words: words
        .join('>')
        .trim()
        .split(/\s+/)
        .map((w) => ({text: w.replace(/\*$/, ''), at: 0, until: 9, hl: w.endsWith('*')})),
    }));

export const CaptionPill: React.FC<EffectProps> = ({text, label}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const t = frame / fps;
  const [size, bottom] = [66, 415].map((d, i) => Number((label || '').split(',')[i]) || d);
  const lines = React.useMemo(() => parse(text), [text]);
  const hidden = React.useRef<HTMLDivElement>(null);
  const [boxes, setBoxes] = React.useState<Box[]>([]);
  const [handle] = React.useState(() => delayRender('Caption pill'));
  const waiting = React.useRef(true);

  React.useEffect(() => {
    let off = false;
    const release = () => {
      if (waiting.current) continueRender(handle);
      waiting.current = false;
    };
    Promise.all(['"Noto Sans"', '"Instrument Serif"', '"Fredoka"'].map((f) => document.fonts.load(`66px ${f}`)))
      .catch(() => undefined)
      .then(() => {
        if (off || !hidden.current) return;
        // Layout sizes (not screen sizes), so the zoom of the editing page does not matter.
        setBoxes(
          Array.from(hidden.current.children).map((row) => {
            const r = row as HTMLElement;
            const kids = Array.from(r.children) as HTMLElement[];
            return {w: Math.max(...kids.map((k) => k.offsetLeft + k.offsetWidth)) - Math.min(...kids.map((k) => k.offsetLeft)), h: r.offsetHeight};
          }),
        );
      });
    return () => {
      off = true;
      release();
    };
  }, [lines, size, handle]);
  React.useEffect(() => {
    if (boxes.length && waiting.current) {
      waiting.current = false;
      continueRender(handle);
    }
  }, [boxes, handle]);

  // The pill of one line: its middle and its size.
  const place = (i: number) => {
    const b = boxes[i];
    const l = lines[i];
    const top = l.top ?? 1920 - bottom - b.h;
    return {x: 540 + l.dx, y: top + b.h / 2 - 5, w: b.w + 68, h: Math.max(b.h + 40, 108)};
  };
  let i = 0;
  while (i < lines.length - 1 && t >= lines[i + 1].a - 0.05) i++;
  let pill = null;
  if (boxes.length === lines.length && lines.length) {
    const now = place(i);
    const was = i > 0 ? place(i - 1) : now;
    const k = i > 0 ? eIO(lim((t - lines[i].a + 0.05) / 0.15)) : 1;
    const [x, y, w, h] = (['x', 'y', 'w', 'h'] as const).map((n) => mix(was[n], now[n], k));
    const inn = pop(t, 0, 0.26);
    const out = interpolate(t, [durationInFrames / fps - 0.14, durationInFrames / fps], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
    pill = (
      <div
        style={{
          position: 'absolute',
          left: x - w / 2,
          top: y - h / 2,
          width: w,
          height: h,
          borderRadius: h / 2,
          boxSizing: 'border-box',
          scale: String(mix(0.7, 1, inn)),
          opacity: lim(inn * 2) * out,
          background: 'linear-gradient(180deg, rgba(69,39,133,0.9) 0%, rgba(69,39,133,0.97) 45%, rgba(69,39,133,0.97) 100%)',
          border: `3px solid ${colors.lilacNew}`,
          boxShadow: '0 12px 28px rgba(30,13,66,0.42), inset 0 3px 0 rgba(255,255,255,0.4), inset 0 -10px 22px rgba(30,13,66,0.35)',
        }}
      />
    );
  }

  const sizeOf = {bold: size, serif: size * 1.75, small: size * 1.05};
  return (
    <AbsoluteFill>
      {pill}
      {/* the same words, never shown: only there to be measured */}
      <div ref={hidden} style={{position: 'absolute', left: 170, width: 740, top: 0, visibility: 'hidden'}}>
        {lines.map((l, n) => {
          const looks = mixedLooks(l.words.map((w) => ({text: w.text, at: 0, until: 9, ...(w.hl ? {look: 'bold' as const} : {})})));
          return (
            <div key={n} style={{position: 'relative', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'baseline', columnGap: size * 0.28, lineHeight: 0.95, marginBottom: 20}}>
              {l.words.map((w, j) => (
                <span key={j} style={{display: 'inline-block', whiteSpace: 'pre-wrap', lineHeight: 0.95, fontSize: sizeOf[looks[j]], ...(looks[j] === 'bold' ? {fontFamily: '"Noto Sans"', fontWeight: 800} : {fontFamily: captionItalicFor('Noto Sans'), fontWeight: 400})}}>
                  {w.hl ? <span style={hlCss}>{w.text}</span> : w.text}
                </span>
              ))}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
