import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, random, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, easeIn, easeOut} from '../brand';
import {clamp} from '../anim';
import {textStyleCss, textStyleSchema, useFontFile} from '../textStyle';
import {BalloonWords} from '../effects/balloonLetters';

// Free text added from the editing page. Position and size come from the item's layout
// (dragged on the preview); the text itself is centred on (540, y).
// Text animations: In, Out and Loop. Some move the
// whole text, the letter ones animate each letter a little after the one before.
export const textAnimIn = ['none', 'pop', 'fade', 'slideUp', 'zoom', 'typewriter', 'typing', 'blurIn', 'fadeReveal', 'letterPop', 'wave', 'drop', 'textFill', 'shine', 'cloud', 'crawl', 'balloon'] as const;
export const textAnimOut = ['none', 'fade', 'pop', 'slideDown', 'blurOut', 'backspace', 'fadeLetters', 'wipe', 'cloud', 'melt'] as const;
export const textAnimLoop = ['none', 'wave', 'pulse', 'shine', 'flicker', 'float', 'cloud'] as const;
export const textAnimLabels: Record<string, string> = {
  none: 'None',
  pop: 'Pop',
  fade: 'Fade',
  slideUp: 'Slide up',
  zoom: 'Zoom',
  typewriter: 'Typewriter',
  typing: 'Typing + cursor',
  blurIn: 'Blur in',
  fadeReveal: 'Fade reveal',
  letterPop: 'Letter pop',
  wave: 'Wave',
  drop: 'Drop',
  textFill: 'Text fill',
  shine: 'Shine',
  slideDown: 'Slide down',
  blurOut: 'Blur out',
  backspace: 'Backspace',
  fadeLetters: 'Letters fade',
  wipe: 'Wipe away',
  pulse: 'Pulse',
  flicker: 'Flicker',
  float: 'Float',
  // the user ("in the cloud"): letters form out of white mist, float with a fluffy white glow, drift away as mist.
  cloud: 'Cloud',
  // 2026-11-04 montage additions: a text block that scrolls up and away toward a vanishing point (like an opening
  // crawl), and letters that stretch down and drip away.
  crawl: 'Scrolling typography',
  melt: 'Fluid typography melt',
  // the user ("looks like a balloon that is inflating"): the text box fills up from its bottom in three
  // puffs of air, stretches like rubber, rounds out, gets a soft shine and wobbles into place.
  balloon: 'Balloon inflate',
};

export const textSchema = z.object({
  text: z.string().default('Your text'),
  style: textStyleSchema.prefault({}),
  width: z.number().min(100).default(880).describe('Width of the text box in px. Long text wraps inside it.'),
  y: z.number().default(960).describe('Vertical centre of the text before it is moved.'),
  animIn: z.enum(textAnimIn).default('pop'),
  animOut: z.enum(textAnimOut).default('fade'),
  animLoop: z.enum(textAnimLoop).default('none'),
  animDuration: z.number().min(0.05).default(0.35),
  letters: z.enum(['plain', 'balloonChrome']).default('plain').describe('balloonChrome = fat lilac chrome balloon letters (their own colours, edge and shadow; the text style still sets the rest).'),
  lineOne: z.number().min(0.2).max(3).default(1).describe('balloonChrome only: size of the first line compared to the others.'),
  still: z.boolean().default(false).describe('No movement at all, not even the balloon letters inflating (the cover block, the user).'),
});

type CharLook = {opacity: number; ty: number; scale: number; sy: number; blur: number; bright: number; dim: boolean};
const letterIn = ['fadeReveal', 'letterPop', 'wave', 'drop', 'blurIn', 'textFill', 'shine', 'cloud'];
const letterOut = ['fadeLetters', 'cloud', 'melt'];
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export const Text: React.FC<z.infer<typeof textSchema>> = ({text, style, width, y, animIn, animOut, animLoop = 'none', animDuration, letters = 'plain', lineOne = 1, still = false}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  useFontFile(style.font, style.fontFile);
  const d = Math.max(1, Math.round(animDuration * fps));
  const left = durationInFrames - frame;
  const chars = Array.from(text);
  const n = Math.max(1, chars.length);

  let opacity = 1;
  let scale = 1;
  let dy = 0;
  let dx = 0;
  let blur = 0;
  let clip: string | undefined;
  let shown = chars.length;
  let cursor = false;
  if (animIn === 'pop') {
    scale = interpolate(frame, [0, d], [0.4, 1], {...clamp, easing: bounceSettle});
    opacity = interpolate(frame, [0, 2], [0, 1], clamp);
  } else if (animIn === 'fade') {
    opacity = interpolate(frame, [0, d], [0, 1], clamp);
  } else if (animIn === 'slideUp') {
    dy = interpolate(frame, [0, d], [80, 0], {...clamp, easing: easeOut});
    opacity = interpolate(frame, [0, d * 0.6], [0, 1], clamp);
  } else if (animIn === 'zoom') {
    scale = interpolate(frame, [0, d], [1.8, 1], {...clamp, easing: easeOut});
    opacity = interpolate(frame, [0, d * 0.6], [0, 1], clamp);
  } else if (animIn === 'crawl') {
    // Scrolling typography: the block rises from below the frame through the whole item, tilted back, so it shrinks
    // toward a vanishing point at the top and fades there (the item length sets the speed).
    dy = interpolate(frame, [0, durationInFrames], [1050, -2600], clamp);
    opacity = interpolate(frame, [0, 6, durationInFrames - d * 2, durationInFrames], [0, 1, 1, 0], clamp);
  } else if (animIn === 'typewriter' || animIn === 'typing') {
    shown = Math.round(interpolate(frame, [0, d * 3], [0, chars.length], clamp));
    // The cursor blinks while typing and for a moment after.
    cursor = animIn === 'typing' && frame < d * 3 + fps && Math.floor(frame / Math.max(1, Math.round(fps / 4))) % 2 === 0;
  }

  // Balloon inflate: drawn on the text box itself (its own bottom middle stays put, like the knot of a balloon).
  let balloonCss: React.CSSProperties = {};
  if (animIn === 'balloon') {
    const len = Math.max(Math.round(fps * 0.7), Math.round(d * 2.8));
    const t = clamp01(frame / len);
    // three puffs of air, each with a tiny breath in between, the last one a little too big
    let s = interpolate(t, [0, 0.26, 0.33, 0.56, 0.63, 0.86, 1], [0.06, 0.42, 0.39, 0.72, 0.69, 1.1, 1], {...clamp, easing: easeOut});
    // rubber stretch while it fills: taller then wider, calming down as it gets full
    let wob = Math.sin(t * Math.PI * 6) * 0.07 * (1 - t);
    let rot = Math.sin(frame / 4) * 6 * (1 - t);
    if (frame > len) {
      // full: a short jelly wobble that dies out
      const k = frame - len;
      const damp = Math.exp(-k / 7);
      wob = Math.sin(k * 0.9) * 0.05 * damp;
      rot = Math.sin(k * 0.6) * 1.5 * damp;
      s = 1;
    }
    const sx = s * (1 - wob);
    const sy = s * (1 + wob);
    opacity *= interpolate(frame, [0, 3], [0, 1], clamp);
    if (style.background.on) {
      // round like a balloon while small, the box's own corners come back once it is full; a soft white shine on top
      const r = interpolate(t, [0, 0.86], [600, style.background.radius], clamp);
      const shine = frame > len ? 0.16 + 0.16 * Math.exp(-(frame - len) / 10) : 0.32 * Math.min(1, t * 3);
      balloonCss = {
        borderRadius: r,
        background: `radial-gradient(ellipse 34% 30% at 28% 24%, rgba(255,255,255,${shine.toFixed(3)}), rgba(255,255,255,0) 100%), ${style.background.color}`,
      };
    }
    balloonCss = {...balloonCss, transform: `rotate(${rot.toFixed(2)}deg) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`, transformOrigin: '50% 100%'};
  }

  // Letter by letter: each letter starts a little after the one before, over 2.5 x the speed setting.
  const span = d * 2.5;
  const win = Math.max(3, span * 0.4);
  const local = (i: number, t: number) => {
    const a = (i / n) * (span - win);
    return interpolate(t, [a, a + win], [0, 1], clamp);
  };
  const charLook = (i: number): CharLook => {
    const c: CharLook = {opacity: 1, ty: 0, scale: 1, sy: 1, blur: 0, bright: 1, dim: false};
    if (letterIn.includes(animIn)) {
      const p = local(i, frame);
      if (animIn === 'fadeReveal') c.opacity = p;
      else if (animIn === 'letterPop') {
        c.scale = bounceSettle(p);
        c.opacity = Math.min(1, p * 3);
      } else if (animIn === 'wave') {
        c.ty = (1 - bounceSettle(p)) * 60;
        c.opacity = Math.min(1, p * 2);
      } else if (animIn === 'drop') {
        c.ty = -(1 - bounceSettle(p)) * 140;
        c.opacity = Math.min(1, p * 3);
      } else if (animIn === 'blurIn') {
        c.blur = (1 - p) * 18;
        c.opacity = p;
      } else if (animIn === 'textFill') c.dim = p < 1;
      else if (animIn === 'shine') {
        c.opacity = Math.min(1, frame / Math.max(1, d * 0.6));
        c.bright = 1 + 1.4 * Math.sin(Math.PI * p) ** 2;
      } else if (animIn === 'cloud') {
        // a white, blurry puff that condenses into the letter
        const e = easeOut(p);
        c.blur = (1 - e) * 22;
        c.scale = 1.6 - 0.6 * e;
        c.ty = (1 - e) * 24;
        c.opacity = Math.min(1, p * 1.6);
        c.bright = 1 + 2.2 * (1 - e);
      }
    }
    if (animOut === 'melt') {
      // Each letter stretches down from its top, slides down and blurs a little, at its own speed, like a drip.
      const q = local(i, Math.max(0, span - left));
      const drip = 0.7 + random(`melt-${i}`) * 0.6;
      const e = q * q;
      c.sy = 1 + 2.4 * e * drip;
      c.ty += 90 * e * drip;
      c.blur += 6 * e;
      c.opacity *= 1 - Math.max(0, (q - 0.55) / 0.45);
    } else if (animOut === 'cloud') {
      // the letter turns back into mist and drifts up
      const q = local(i, Math.max(0, span - left));
      c.blur += q * 22;
      c.ty -= q * 50;
      c.scale *= 1 + 0.5 * q;
      c.bright *= 1 + 2 * q;
      c.opacity *= 1 - q;
    } else if (letterOut.includes(animOut)) c.opacity *= 1 - local(i, Math.max(0, span - left));
    if (animLoop === 'cloud') c.ty += Math.sin(frame / 9 - i * 0.5) * 5;
    if (animLoop === 'wave') c.ty += Math.sin(frame / 4 - i * 0.6) * 10;
    if (animLoop === 'shine') {
      const pos = ((frame % (fps * 2)) / (fps * 2)) * (n + 6) - 3;
      c.bright *= 1 + 1.2 * Math.max(0, 1 - Math.abs(i - pos) / 2.5);
    }
    return c;
  };

  if (animOut === 'fade') opacity *= interpolate(left, [0, d * 0.7], [0, 1], clamp);
  else if (animOut === 'pop') {
    scale *= interpolate(left, [0, d * 0.7], [0.3, 1], {...clamp, easing: easeIn});
    opacity *= interpolate(left, [0, 2], [0, 1], clamp);
  } else if (animOut === 'slideDown') {
    dy += interpolate(left, [0, d], [80, 0], {...clamp, easing: easeIn});
    opacity *= interpolate(left, [0, d * 0.6], [0, 1], clamp);
  } else if (animOut === 'blurOut') {
    blur += interpolate(left, [0, d], [24, 0], clamp);
    dx -= interpolate(left, [0, d], [70, 0], {...clamp, easing: easeIn});
    opacity *= interpolate(left, [0, d], [0, 1], clamp);
  } else if (animOut === 'backspace') {
    shown = Math.min(shown, Math.round(interpolate(left, [0, d * 2], [0, chars.length], clamp)));
  } else if (animOut === 'wipe') {
    const w = interpolate(left, [0, d], [100, 0], {...clamp, easing: easeIn});
    clip = `inset(-20% -10% -20% ${w}%)`;
  }

  if (animLoop === 'pulse') scale *= 1 + 0.05 * Math.sin((frame / fps) * Math.PI * 2);
  else if (animLoop === 'float' || animLoop === 'cloud') dy += Math.sin((frame / fps) * Math.PI * (animLoop === 'cloud' ? 0.7 : 1.2)) * 14;
  else if (animLoop === 'flicker') opacity *= random(`flk-${Math.floor(frame / 2)}`) < 0.12 ? 0.35 : 1;

  const perLetter = letterIn.includes(animIn) || letterOut.includes(animOut) || animLoop === 'wave' || animLoop === 'shine' || animLoop === 'cloud';
  // Cloud loop: a soft, fluffy white glow around the letters (several white blurs, like the edge of a cloud).
  const cloudGlow = animLoop === 'cloud' ? '0 0 10px #FFFFFF, 0 0 24px #FFFFFFE6, 0 0 44px #FFFFFFB3, 0 6px 60px #E6D5FA99' : '';
  const visible = chars.slice(0, shown);
  return (
    <AbsoluteFill>
      <div
        style={{
          position: 'absolute',
          left: 540 - width / 2,
          width,
          top: y,
          display: 'flex',
          justifyContent: style.align === 'left' ? 'flex-start' : style.align === 'right' ? 'flex-end' : 'center',
          transform: animIn === 'crawl' ? `perspective(1000px) rotateX(22deg) translateY(-50%) translate(${dx}px, ${dy}px) scale(${scale})` : `translateY(-50%) translate(${dx}px, ${dy}px) scale(${scale})`,
          transformOrigin: animIn === 'crawl' ? '50% 100%' : undefined,
          opacity,
          filter: blur > 0.05 ? `blur(${blur}px)` : undefined,
          clipPath: clip,
        }}
      >
        <span style={{...textStyleCss(style), display: 'inline-block', maxWidth: width, ...(cloudGlow ? {textShadow: cloudGlow} : {}), ...(letters === 'balloonChrome' ? {WebkitTextStroke: '0px transparent', textShadow: 'none'} : {}), ...balloonCss}}>
          {letters === 'balloonChrome' ? (
            <BalloonWords
              text={visible.join('') || ' '}
              font={style.font.includes('"') || style.font.includes(',') ? style.font : `"${style.font}"`}
              weight={style.weight}
              size={style.size}
              lineHeight={style.lineHeight}
              align={style.align}
              lineOne={lineOne}
              ownIn={animIn === 'none' && !still}
              ownOut={animOut === 'none' && !still}
              look={
                perLetter
                  ? (i) => {
                      const c = charLook(i);
                      const f = [c.blur > 0.05 ? `blur(${c.blur.toFixed(1)}px)` : '', c.bright !== 1 ? `brightness(${c.bright.toFixed(2)})` : ''].filter(Boolean).join(' ');
                      return {opacity: c.dim ? 0.25 : c.opacity, transform: `translateY(${c.ty}px) scale(${c.scale}) scaleY(${c.sy})`, transformOrigin: c.sy !== 1 ? '50% 0%' : undefined, filter: f || undefined};
                    }
                  : undefined
              }
            />
          ) : perLetter
            ? visible.map((ch, i) => {
                if (ch === '\n') return <br key={i} />;
                const c = charLook(i);
                const filter = [c.blur > 0.05 ? `blur(${c.blur.toFixed(1)}px)` : '', c.bright !== 1 ? `brightness(${c.bright.toFixed(2)})` : ''].filter(Boolean).join(' ');
                return (
                  <span
                    key={i}
                    style={{
                      display: 'inline-block',
                      whiteSpace: 'pre',
                      opacity: c.opacity,
                      transform: c.ty || c.scale !== 1 || c.sy !== 1 ? `translateY(${c.ty}px) scale(${c.scale}) scaleY(${c.sy})` : undefined,
                      transformOrigin: c.sy !== 1 ? '50% 0%' : undefined,
                      filter: filter || undefined,
                      color: c.dim ? 'transparent' : undefined,
                      WebkitTextStroke: c.dim ? `2px ${style.color}` : undefined,
                    }}
                  >
                    {ch}
                  </span>
                );
              })
            : visible.join('') || ' '}
          {cursor ? <span style={{opacity: 0.9}}>|</span> : null}
        </span>
      </div>
    </AbsoluteFill>
  );
};
