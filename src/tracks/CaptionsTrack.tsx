import React from 'react';
import {AbsoluteFill, Sequence, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, captionItalicFor, colors, fonts, safeZones, type Platform} from '../brand';
import {clamp, softShadow} from '../anim';
import {captionStyleSchema, type CaptionItem, type CaptionStyle, type WordHighlight} from '../schema';
import {textStyleCss, useFontFile} from '../textStyle';

type Word = CaptionItem['props']['words'][number];
type Look = NonNullable<Word['look']>;

// Little linking words (English and French) are shown small in italic serif in the mixed template.
const small = new Set(
  ("a an the of to in on at by for with and or but so as is am are was were be it its i i'm my me you your he she her his we our they their " +
    "this that these those from up if not do did just than then " +
    "le la les l' un une des de du d' d'un d'une et ou en au aux à ce ces mon ma mes ton ta tes son sa ses je tu il elle on nous vous ils elles " +
    "que qui ne pas pour par sur dans avec est c'est")
    .split(' '),
);
const bare = (w: string) => w.toLowerCase().replace(/[.,!?;:"“”()]/g, '').replace(/’/g, "'");

// Mixed template: linking words small in italic serif, the
// other words alternate between bold sans and a bigger italic serif, with the longest word always bold
// so each line keeps one strong anchor. A word's own `look` wins over this automatic choice.
export const mixedLooks = (words: Word[]): Look[] => {
  const auto: Look[] = words.map((w) => (small.has(bare(w.text)) ? 'small' : 'bold'));
  const content = words.map((_, i) => i).filter((i) => auto[i] !== 'small');
  if (content.length > 1) {
    const anchor = content.reduce((a, b) => (bare(words[b].text).length > bare(words[a].text).length ? b : a));
    const k = content.indexOf(anchor);
    content.forEach((i, j) => (auto[i] = (j - k) % 2 === 0 ? 'bold' : 'serif'));
  }
  return words.map((w, i) => w.look ?? auto[i]);
};

// A highlighted word's look (captions panel). Sizes are in em, so they follow the caption size.
export const highlightCss = (h: WordHighlight): React.CSSProperties => {
  const css: React.CSSProperties = {color: h.color, fontSize: `${h.scale}em`, display: 'inline-block'};
  if (h.font) css.fontFamily = h.font.includes('"') || h.font.includes(',') ? h.font : `"${h.font}"`;
  if (h.weight) css.fontWeight = h.weight;
  if (h.style === 'box') Object.assign(css, {background: h.effectColor, padding: '0.02em 0.22em', borderRadius: '0.22em', textShadow: 'none'});
  if (h.style === 'stroke') Object.assign(css, {WebkitTextStroke: `0.12em ${h.effectColor}`, paintOrder: 'stroke fill'});
  if (h.style === 'glow') css.textShadow = `0 0 0.25em ${h.effectColor}, 0 0 0.6em ${h.effectColor}`;
  if (h.style === 'underline') Object.assign(css, {textDecoration: 'underline', textDecorationColor: h.effectColor, textDecorationThickness: '0.12em', textUnderlineOffset: '0.14em'});
  if (h.style === 'shadow') css.textShadow = `0.06em 0.08em 0 ${h.effectColor}`;
  return css;
};

const FontLoad: React.FC<{family: string; file: string}> = ({family, file}) => {
  useFontFile(family, file);
  return null;
};

// Always-on caption at the bottom: Classic bold (Noto Sans stand-in),
// letter spacing -1, very light lilac, soft Ink shadow. One word at a time:
// each word pops in when it is spoken and disappears again, the full sentence is never shown.
// The big highlighted words are a separate graphics layer (bigWord), so nothing here is orange.
// A track style (editing page, 2026-10-24) changes the look of all captions, and its "sentence"
// template shows the whole line popping in instead of one word.
// With `under` the caption's top sits just
// under the face, at that y in px. A long caption moves up just enough to stay above `bottom`.
const Place: React.FC<{under?: number; bottom: number; children: React.ReactNode}> = ({under, bottom, children}) =>
  under === undefined ? (
    <AbsoluteFill>{children}</AbsoluteFill>
  ) : (
    <AbsoluteFill style={{bottom, height: 'auto', display: 'flex', flexDirection: 'column'}}>
      <div style={{height: under, flexShrink: 1, minHeight: 0}} />
      {children}
    </AbsoluteFill>
  );

const Caption: React.FC<{text: string; words: Word[]; fontSize: number; bottom: number; under?: number; style?: CaptionStyle}> = ({
  text,
  words,
  fontSize,
  bottom,
  under,
  style,
}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  useFontFile(style?.font ?? '', style?.fontFile ?? '');
  const list = words.length ? words : [{text, at: 0, until: 999}];
  const look: React.CSSProperties = style
    ? {...textStyleCss(style), ...(style.softShadow ? {textShadow: [softShadow(), textStyleCss(style).textShadow].filter(Boolean).join(', ')} : {})}
    : {
        fontFamily: fonts.caption,
        fontWeight: 700,
        fontSize,
        lineHeight: `${Math.round(fontSize * 1.2)}px`,
        letterSpacing: -1,
        color: colors.veryLightLilac,
        textShadow: softShadow(),
      };
  const box: React.CSSProperties =
    under === undefined
      ? {position: 'absolute', left: 0, right: 0, marginLeft: 120, marginRight: 120, bottom, textAlign: style?.align ?? 'center'}
      : {position: 'relative', flexShrink: 0, marginLeft: 120, marginRight: 120, textAlign: style?.align ?? 'center'};

  if (style?.template === 'mixed' && words.length) {
    // The line builds up word by word (each word pops in when spoken and stays) and fades at its end.
    // Words not spoken yet already take their space, so the line never jumps.
    const left = durationInFrames - frame;
    const looks = mixedLooks(words);
    const base = style.size;
    const sizeOf = {bold: base, serif: base * 1.75, small: base * 1.05};
    // Lines of 3+ words stack on two rows, split near the middle (as in the references).
    const total = words.reduce((n, w) => n + w.text.length + 1, 0);
    let split = words.length;
    if (words.length >= 3 && total > 12) {
      let n = 0;
      split = words.findIndex((w) => (n += w.text.length + 1) >= total / 2) + 1;
      split = Math.min(Math.max(split, 1), words.length - 1);
    }
    return (
      <Place under={under} bottom={bottom}>
        <div
          data-caption="1"
          style={{
            ...box,
            // A narrower box than the other templates so longer lines stack on two rows, like the references.
            marginLeft: 170,
            marginRight: 170,
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: style.align === 'left' ? 'flex-start' : style.align === 'right' ? 'flex-end' : 'center',
            alignItems: 'baseline',
            columnGap: base * 0.28,
            rowGap: 0,
            lineHeight: 0.95,
            opacity: interpolate(left, [0, 3], [0, 1], clamp),
          }}
        >
          {words.map((w, i) => {
            const rowBreak = i === split ? <span key={`br${i}`} style={{flexBasis: '100%', height: 0}} /> : null;
            const t = frame - Math.round(w.at * fps);
            const bold = looks[i] === 'bold';
            return [
              rowBreak,
              <span
                key={i}
                style={{
                  ...look,
                  display: 'inline-block',
                  ...(bold
                    ? {fontWeight: 800}
                    : // Without the soft shadow, italic words keep the style's own shadow (Sort Me, 2026-11-02: no stroke look).
                      {fontFamily: captionItalicFor(style.font), fontWeight: 400, letterSpacing: 0, ...(style.softShadow ? {textShadow: softShadow(0.8)} : {})}),
                  fontSize: sizeOf[looks[i]],
                  lineHeight: 0.95,
                  opacity: interpolate(t, [0, 2], [0, 1], clamp),
                  scale: interpolate(t, [0, 6], [0.5, 1], {...clamp, easing: bounceSettle}),
                  translate: interpolate(t, [0, 6], ['0px 18px', '0px 0px'], {...clamp, easing: bounceSettle}),
                }}
              >
                {/* Highlighted words keep the mixed look and get their own colour, size, style and font. */}
                {w.hl ? <span style={highlightCss(w.hl)}>{w.text}</span> : w.text}
              </span>,
            ];
          })}
        </div>
      </Place>
    );
  }

  if (style?.template === 'sentence') {
    // The whole line pops in at its start and fades at its end.
    const left = durationInFrames - frame;
    const now = frame / fps;
    return (
      <Place under={under} bottom={bottom}>
        <div
          data-caption="1"
          style={{
            ...box,
            opacity: Math.min(interpolate(frame, [0, 2], [0, 1], clamp), interpolate(left, [0, 3], [0, 1], clamp)),
            scale: interpolate(frame, [0, 7], [0.6, 1], {...clamp, easing: bounceSettle}),
            translate: interpolate(frame, [0, 7], ['0px 24px', '0px 0px'], {...clamp, easing: bounceSettle}),
          }}
        >
          <span style={{...look, display: 'inline'}}>
            {words.length
              ? words.map((w, i) => (
                  <React.Fragment key={i}>
                    <span style={{...(w.hl ? highlightCss(w.hl) : {}), ...(style.highlightCurrent && now >= w.at && now < w.until ? {color: style.highlightColor} : {})}}>{w.text}</span>
                    {i < words.length - 1 ? ' ' : ''}
                  </React.Fragment>
                ))
              : text}
          </span>
        </div>
      </Place>
    );
  }

  // The word that is being spoken right now (none during a pause).
  const current = list.find((w) => frame >= Math.round(w.at * fps) && frame < Math.round(w.until * fps));
  if (!current) return null;
  const t = frame - Math.round(current.at * fps);
  const left = Math.round(current.until * fps) - frame;
  return (
    <Place under={under} bottom={bottom}>
      <div
        data-caption="1"
        style={{
          ...box,
          ...(style ? {} : look),
          opacity: Math.min(interpolate(t, [0, 2], [0, 1], clamp), interpolate(left, [0, 3], [0, 1], clamp)),
          scale: interpolate(t, [0, 6], [0.5, 1], {...clamp, easing: bounceSettle}) * interpolate(left, [0, 3], [0.9, 1], clamp),
          translate: interpolate(t, [0, 6], ['0px 18px', '0px 0px'], {...clamp, easing: bounceSettle}),
        }}
      >
        {style ? (
          <span style={{...look, display: 'inline-block'}}>{current.hl ? <span style={highlightCss(current.hl)}>{current.text}</span> : current.text}</span>
        ) : current.hl ? (
          <span style={highlightCss(current.hl)}>{current.text}</span>
        ) : (
          current.text
        )}
      </div>
    </Place>
  );
};

// Captions never go lower than the app's bottom safe zone (+40 px), so the app's own text never covers them.
export const CaptionsTrack: React.FC<{items: CaptionItem[]; platform?: Platform; style?: CaptionStyle; trackId?: string}> = ({items, platform = 'tiktok', style, trackId}) => {
  const {fps} = useVideoConfig();
  const minBottom = safeZones[platform].bottom + 40;
  const hlFonts = new Map<string, string>();
  for (const it of items) for (const w of it.props.words) if (w.hl?.font && w.hl.fontFile) hlFonts.set(w.hl.font, w.hl.fontFile);
  return (
    <AbsoluteFill data-caption-track={trackId}>
      {[...hlFonts].map(([family, file]) => (
        <FontLoad key={family} family={family} file={file} />
      ))}
      {items.map((item) => (
        <Sequence key={item.id} name={`caption: ${item.props.text}`} from={Math.round(item.start * fps)} durationInFrames={Math.round(item.duration * fps)} style={item.props.dx ? {translate: `${item.props.dx}px 0`} : undefined}>
          <Caption
            text={item.props.text}
            words={item.props.words}
            fontSize={item.props.fontSize}
            bottom={(() => {
              // Captions placed by hand (free) may sit below the app's safe zone; the others stay above it.
              const lim = (item.props.free ?? item.props.style?.free ?? style?.free) ? 0 : minBottom;
              return item.props.under === undefined ? Math.max((item.props.style?.bottom as number | undefined) ?? style?.bottom ?? item.props.bottom, lim) : lim;
            })()}
            under={item.props.under}
            style={item.props.style ? captionStyleSchema.parse({size: item.props.fontSize, ...item.props.style}) : style}
          />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
