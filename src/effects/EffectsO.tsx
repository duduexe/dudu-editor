import React from 'react';
import {AbsoluteFill, Easing, Img, interpolate, random, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeOut} from '../brand';
import {clamp} from '../anim';
import {useFontFile} from '../textStyle';
import {Clip, EffectProps} from './common';
import {glassM, Sheen} from './EffectsM';

// GTA6 video edits set (2026-11-15, video 261115_Genjutsu): a Vice City sunset poster title, the GTA sunset option
// of Swipe (with the split screen to full screen move), the page behind the split screen, a glass tool tile and a
// small glass title card that tilts in. All our own code. The title uses Anton (Google Fonts, SIL OFL 1.1, free to
// use and to share), never the game's own logo or font.

const ink = colors.darkPurple;
const PINK = '#FF5FA8'; // asked for in this video's plan (title and swipe only), not a brand colour
const ORANGE = colors.orange;
const LILAC_LIGHT = '#E6D5FA';
const ANTON = 'Anton';
const ANTON_FILE = 'assets/fonts/Anton-Regular.ttf';

const useT = () => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  return {frame, fps, t: frame / fps, d: durationInFrames / fps};
};
const E = (t: number, a: number, b: number, easing: (x: number) => number = easeOut) => interpolate(t, [a, Math.max(a + 0.001, b)], [0, 1], {...clamp, easing});
const popK = (t: number, at: number, dur = 0.4) => E(t, at, at + dur, bounceSettle);
const nums = (label: string, dv: number[]) => {
  const p = (label || '').split(',').map((s) => s.trim());
  return dv.map((v, i) => (p[i] !== undefined && p[i] !== '' && Number.isFinite(Number(p[i])) ? Number(p[i]) : v));
};
const lines = (text: string, dv: string) => (text || dv).split('|').map((s) => s.trim());

// The Ocean Drive picture behind the split screen: blurred, darkened about 50 %, slowly pushing in.
const PosterBg: React.FC<{src: string; scale: number}> = ({src, scale}) =>
  src ? (
    <AbsoluteFill style={{overflow: 'hidden', background: ink}}>
      <Img src={staticFile(src)} style={{position: 'absolute', left: -40, top: -70, width: 1160, height: 2060, objectFit: 'cover', filter: 'blur(14px) brightness(0.5)', scale: String(scale)}} />
    </AbsoluteFill>
  ) : (
    <AbsoluteFill style={{background: ink}} />
  );

// ---------- GTA poster page: the background picture and the split-screen clip as a band ----------
// src = the split-screen clip (same as the video layer, which keeps the sound), images[0] = background picture,
// label = "band top y, band height, push-in end scale" (default 590, 960, 1.05).
export const GtaPosterScene: React.FC<EffectProps> = ({src, trimStart, images, label}) => {
  const {t, d} = useT();
  const [top, h, zoomTo] = nums(label, [590, 960, 1.05]);
  const z = interpolate(t, [0, Math.max(0.1, d)], [1, zoomTo], clamp);
  return (
    <AbsoluteFill>
      <PosterBg src={images[0] || ''} scale={z} />
      <div style={{position: 'absolute', left: 0, top, width: 1080, height: h, overflow: 'hidden', boxShadow: '0 0 60px rgba(0,0,0,0.45)'}}>
        <Clip src={src} trimStart={trimStart} style={{left: 0, top: 0, width: 1080, height: h}} />
      </div>
    </AbsoluteFill>
  );
};

// ---------- GTA6 sunset poster title ----------
// text = "BIG|SECOND LINE|subtitle"; label = "slam start, slam end, subtitle at, shine at, exit at, line" (seconds from
// the item start; exit default = 0.2 s before the end). line (optional, 2026-11-15): 0 = the whole stack; 1, 2 or 3 =
// only that line (big, second, subtitle), so each line can be its own item, moved and sized on its own; text is then
// just that line, slam start and end time only its own letters, and it sits at the same place as in the full stack.
// streak (optional 7th value, 2026-11-15): 1 = the pink streak on the exit (default), 0 = no streak (for a short
// word or a number moved off centre, for example the numbers "1." to "4." of the Genjutsu video). Letters slam in one by one from 1.3x with a neon flicker,
// the subtitle fades up, a shine sweeps over the letters and repeats, then the title slides up with a pink streak.
const Letter: React.FC<{ch: string; size: number; on: number; t: number; seed: string; layer: (ch: string) => React.ReactNode}> = ({ch, size, on, t, seed, layer}) => {
  if (ch === ' ') return <span style={{display: 'inline-block', width: size * 0.22}} />;
  const k = E(t, on, on + 0.16, Easing.out(Easing.cubic));
  // neon flicker: a few random dark frames just after the letter lands
  const f = Math.floor((t - on) * 30);
  const flick = t < on ? 0 : f >= 0 && f < 6 ? (random(`${seed}-${f}`) > 0.45 ? 1 : 0.25) : 1;
  return (
    <span style={{display: 'inline-block', position: 'relative', opacity: t < on ? 0 : flick, scale: String(1.3 - 0.3 * k), transformOrigin: '50% 60%'}}>
      {layer(ch)}
    </span>
  );
};

export const GtaSunsetTitle: React.FC<EffectProps> = ({text, label}) => {
  useFontFile(ANTON, ANTON_FILE);
  const {t, d} = useT();
  const [s0, s1, subAt, shineAt, exitAtRaw, partRaw, streakOn] = nums(label, [0.15, 0.9, 1.3, 1.6, -1, 0, 1]);
  const part = [1, 2, 3].includes(partRaw) ? partRaw : 0;
  const all = lines(text, 'MY VIDEO|BIG IDEA|Made with Dudu Editor');
  const one = all.join(' ');
  const [big, second, sub] = part === 1 ? [one, '', ''] : part === 2 ? ['', one, ''] : part === 3 ? ['', '', one] : all;
  const exitAt = exitAtRaw >= 0 ? exitAtRaw : d - 0.2;
  const letters = [...big, ...second];
  const n = letters.filter((c) => c !== ' ').length;
  const onOf = (() => {
    let i = 0;
    return letters.map((c) => (c === ' ' ? 0 : s0 + ((s1 - s0 - 0.16) * i++) / Math.max(1, n - 1)));
  })();
  // shine: in at shineAt, then a loop every 1.1 s while the title stays
  const shineCycle = t < shineAt ? -1 : ((t - shineAt) % 1.1) / 0.55;
  const shineX = shineCycle < 0 || shineCycle > 1 ? -100 : -60 + shineCycle * 220; // % position of the light band
  const ex = E(t, exitAt, exitAt + 0.2, Easing.in(Easing.cubic));
  const subK = E(t, subAt, subAt + 0.4);

  // Anton capitals are about 0.91 of the font size tall: 190 px gives letters about 173 px high, so the whole
  // stack fits between the Instagram top zone (y 250) and the split screen (y 590).
  const bigSize = 190;
  const secSize = 84;
  const gradLayer = (size: number, edge: number, fill: string, glow: boolean) => (ch: string) => (
    <>
      {/* edge and neon glow underneath */}
      <span style={{fontFamily: ANTON, fontSize: size, lineHeight: 1, color: ink, WebkitTextStroke: `${edge * 2}px ${ink}`, paintOrder: 'stroke fill', textShadow: glow ? `0 0 22px ${PINK}, 0 0 48px rgba(255,95,168,0.65)` : '0 6px 18px rgba(69,39,133,0.5)'}}>{ch}</span>
      {/* fill on top */}
      <span style={{position: 'absolute', left: 0, top: 0, fontFamily: ANTON, fontSize: size, lineHeight: 1, background: fill, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent'}}>{ch}</span>
      {/* shine */}
      <span style={{position: 'absolute', left: 0, top: 0, fontFamily: ANTON, fontSize: size, lineHeight: 1, backgroundImage: `linear-gradient(105deg, transparent ${shineX - 12}%, rgba(255,255,255,0.95) ${shineX}%, transparent ${shineX + 12}%)`, backgroundSize: '100% 100%', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent'}}>{ch}</span>
    </>
  );
  let li = 0;
  const row = (word: string, size: number, spacing: number, layer: (ch: string) => React.ReactNode) => (
    <div style={{display: 'flex', justifyContent: 'center', letterSpacing: spacing, gap: spacing < 0 ? 0 : spacing}}>
      {[...word].map((ch, i) => {
        const on = onOf[li++];
        return <Letter key={i} ch={ch} size={size} on={on} t={t} seed={`gta${li}`} layer={layer} />;
      })}
    </div>
  );
  return (
    <AbsoluteFill>
      {/* pink streak left behind when the title slides up */}
      {ex > 0 && ex < 1 && part <= 1 && streakOn !== 0 ? (
        <div style={{position: 'absolute', left: 120, width: 840, top: 260 - ex * 300, height: 340 + ex * 420, background: `linear-gradient(0deg, rgba(255,95,168,0) 0%, rgba(255,95,168,${0.7 * (1 - ex)}) 55%, rgba(239,156,84,${0.5 * (1 - ex)}) 100%)`, filter: 'blur(26px)', borderRadius: 200}} />
      ) : null}
      <div style={{position: 'absolute', left: 0, right: 0, top: 260, translate: `0 ${-ex * 420}px`, opacity: 1 - ex * 0.9}}>
        <div style={{height: 182}}>{big ? row(big, bigSize, -2, gradLayer(bigSize, 9, `linear-gradient(180deg, ${PINK} 12%, ${ORANGE} 88%)`, true)) : null}</div>
        <div style={{height: 82, marginTop: 8}}>{second ? row(second, secSize, 2, gradLayer(secSize, 7, `linear-gradient(180deg, ${LILAC_LIGHT}, ${LILAC_LIGHT})`, false)) : null}</div>
        {sub ? (
          <div style={{marginTop: 0, textAlign: 'center', opacity: subK, translate: `0 ${(1 - subK) * 24}px`}}>
            <span style={{fontFamily: '"Poppins", Poppins', fontSize: 60, color: ORANGE, WebkitTextStroke: `8px ${ink}`, paintOrder: 'stroke fill', lineHeight: 1.05, whiteSpace: 'nowrap'}}>{sub}</span>
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

// ---------- Swipe, option GTA sunset ----------
// Three colour panels (sunset pink, orange, dark purple) cross the screen. label = "direction, cover" (ltr or rtl;
// cover 1 = the panels together hide the whole frame in the middle of the item, so a cut there is never seen).
// text "split" = the split-screen opening: images[0] = page picture, src = the split-screen clip (its left half
// whips away to the left with motion blur), nextSrc = the full-screen clip of the right half (it grows from the
// right half of the band to the full frame); label then also gives "band top, band height" (3rd and 4th values).
const SVG_BLUR_ID = 'gtaWhipBlur';
export const GtaSwipe: React.FC<EffectProps> = ({src, trimStart, nextSrc, nextTrimStart, images, text, label}) => {
  const {t, d} = useT();
  const parts = (label || '').split(',').map((s) => s.trim());
  const dir = parts[0] === 'rtl' ? -1 : 1;
  const cover = parts[1] === '1';
  const top = Number(parts[2]) || 590;
  const h = Number(parts[3]) || 960;
  const split = /split/i.test(text);
  const p = E(t, 0, d, Easing.inOut(Easing.cubic));
  // panel group: three slanted panels, leading colour first
  const W = cover ? 1120 : 300;
  const gap = cover ? 260 : 330;
  const skew = 14;
  const span = W + gap * 2 + 600;
  const x0 = interpolate(p, [0, 1], [-span, 1080 + 600]);
  const order = [PINK, ORANGE, ink];
  const panels = order.map((c, i) => {
    const xl = x0 + (2 - i) * gap; // the first colour leads
    const x = dir > 0 ? xl : 1080 - xl - W;
    return <div key={i} style={{position: 'absolute', top: -200, height: 2320, left: x, width: W, background: c, transform: `skewX(${-skew * dir}deg)`, boxShadow: `0 0 40px rgba(0,0,0,0.25)`}} />;
  });
  // split opening
  let splitLayer: React.ReactNode = null;
  if (split) {
    const wk = E(t, 0, 0.3, Easing.in(Easing.cubic));
    const blur = Math.sin(Math.min(1, wk) * Math.PI) * 38;
    const g = E(t, 0.05, 0.4, Easing.inOut(Easing.cubic));
    const bx = interpolate(g, [0, 1], [540, 0]);
    const by = interpolate(g, [0, 1], [top, 0]);
    const bw = interpolate(g, [0, 1], [540, 1080]);
    const bh = interpolate(g, [0, 1], [h, 1920]);
    splitLayer = (
      <>
        <PosterBg src={images[0] || ''} scale={1.05} />
        <svg width={0} height={0} style={{position: 'absolute'}}>
          <filter id={SVG_BLUR_ID} x="-20%" y="0" width="140%" height="100%">
            <feGaussianBlur stdDeviation={`${blur.toFixed(1)} 0`} />
          </filter>
        </svg>
        {/* left half (real them) whips away to the left */}
        <div style={{position: 'absolute', left: 0, top, width: 540, height: h, overflow: 'visible', translate: `${-wk * 1150}px 0`, filter: blur > 0.5 ? `url(#${SVG_BLUR_ID})` : undefined}}>
          <div style={{position: 'absolute', left: 0, top: 0, width: 540, height: h, overflow: 'hidden'}}>
            <Clip src={src} trimStart={trimStart} style={{left: 0, top: 0, width: 1080, height: h}} />
          </div>
        </div>
        {/* right half (the character) grows to the full frame */}
        <div style={{position: 'absolute', left: bx, top: by, width: bw, height: bh, overflow: 'hidden', boxShadow: g < 1 ? '0 0 50px rgba(0,0,0,0.4)' : undefined}}>
          <Clip src={nextSrc} trimStart={nextTrimStart} style={{left: 0, top: 0, width: bw, height: bh}} />
        </div>
      </>
    );
  }
  return (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      {splitLayer}
      {panels}
    </AbsoluteFill>
  );
};

// ---------- Glass tool tile ----------
// A small frosted lilac mist pill with a thin white rim naming a tool, tilted a little. text = the words;
// label = "left x, top y, tilt degrees, font size" (default 80, 290, -3, 46). Pops in, fades out in the last 0.3 s.
export const GlassToolTile: React.FC<EffectProps> = ({text, label}) => {
  const {t, d} = useT();
  const [x, y, tilt, size] = nums(label, [80, 290, -3, 46]);
  const k = popK(t, 0, 0.4);
  const out = E(t, d - 0.3, d);
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      <div style={{position: 'absolute', left: x, top: y, ...glassM(999, 0.86), padding: `${Math.round(size * 0.24)}px 24px ${Math.round(size * 0.2)}px`, rotate: `${tilt}deg`, scale: String(0.6 + 0.4 * k), opacity: Math.min(1, k * 3), transformOrigin: '20% 50%'}}>
        <div style={{fontFamily: '"Poppins", Poppins', fontSize: size, color: ink, lineHeight: 1.1, whiteSpace: 'nowrap'}}>{text || 'Genjutsu Motion Mode'}</div>
        <Sheen p={E(t, 0.3, 1.0, (v) => v)} strength={0.5} />
      </div>
    </AbsoluteFill>
  );
};

// ---------- Glass Tilt, option small title card ----------
// A frosted glass card tilts in in 3D with a sheen sliding over it, then sways gently. text = the title (| = new
// line); label = "left x, top y, width, height, font size" (default 80, 820, 340, 260, 88). Fades out at the end.
export const GlassTiltCard: React.FC<EffectProps> = ({text, label}) => {
  const {t, d} = useT();
  const [x, y, w, h, size] = nums(label, [80, 820, 340, 260, 88]);
  const k = E(t, 0, 0.55, bounceSettle);
  const out = E(t, d - 0.3, d);
  const ry = -75 * (1 - k) + Math.sin(t * 2.2) * 7 * k;
  const rx = 12 * (1 - k) + Math.cos(t * 1.7) * 4 * k;
  const rows = lines(text, 'THE|GUIDE');
  return (
    <AbsoluteFill style={{opacity: 1 - out, perspective: 1400}}>
      <div style={{position: 'absolute', left: x, top: y, width: w, height: h, ...glassM(34, 0.78), transform: `rotateY(${ry}deg) rotateX(${rx}deg)`, transformOrigin: '0% 50%', opacity: Math.min(1, k * 2.5), display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'}}>
        {rows.map((r, i) => (
          <div key={i} style={{fontFamily: '"Fredoka", Poppins', fontSize: size, color: ink, lineHeight: 1.0, whiteSpace: 'nowrap'}}>{r}</div>
        ))}
        <Sheen p={((t - 0.25) % 1.6) / 0.8} strength={0.6} />
      </div>
    </AbsoluteFill>
  );
};
