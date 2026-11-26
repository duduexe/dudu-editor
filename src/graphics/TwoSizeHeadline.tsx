import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, easeOut, fonts} from '../brand';
import {clamp, exit, softShadow, toFrames} from '../anim';

// Two-size headline (design learning 2, 2026-11-08): tiny italic words next to big bold key words in one headline,
// for hooks and titles (the captions have their own "Mixed fonts" template). Put the big words between stars:
// "the *one* tool I *use* every *day*". The words pop in one after the other; the last big word can be orange.
export const twoSizeHeadlineSchema = z.object({
  text: z.string().default('the *one* tool I *use* every *day*').describe('The headline. Words between *stars* are big and bold, the others small and italic.'),
  bigFont: z.enum(['title', 'subtitle']).default('title').describe('Big words: title = Fredoka, subtitle = Poppins.'),
  bigSize: z.number().min(40).max(260).default(150),
  smallSize: z.number().min(20).max(140).default(62),
  accentLast: z.boolean().default(true).describe('The last big word in orange.'),
  y: z.number().default(330).describe('Top of the headline in px (Instagram safe zone starts at 250).'),
  gap: z.number().min(0.02).max(0.6).default(0.09).describe('Seconds between two words popping in.'),
});

type Word = {text: string; big: boolean};

// "a *b c* d" -> a (small), b (big), c (big), d (small). A star can open and close around several words.
export const splitTwoSize = (text: string): Word[] => {
  const out: Word[] = [];
  text.split(/(\*[^*]+\*)/).forEach((chunk) => {
    const big = /^\*[^*]+\*$/.test(chunk);
    chunk
      .replace(/\*/g, '')
      .split(/\s+/)
      .filter(Boolean)
      .forEach((w) => out.push({text: w, big}));
  });
  return out;
};

export const TwoSizeHeadline: React.FC<z.infer<typeof twoSizeHeadlineSchema>> = ({text, bigFont, bigSize, smallSize, accentLast, y, gap}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const out = exit(frame, durationInFrames - s(0.35), durationInFrames, easeIn);
  const words = splitTwoSize(text);
  const lastBig = words.map((w) => w.big).lastIndexOf(true);
  return (
    <AbsoluteFill style={{opacity: out.opacity, translate: out.translate}}>
      <div style={{position: 'absolute', top: y, left: 90, right: 90, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'baseline', columnGap: 22, rowGap: 0}}>
        {words.map((w, i) => {
          const t0 = s(i * gap);
          const p = interpolate(frame, [t0, t0 + s(0.35)], [0, 1], {...clamp, easing: w.big ? bounceSettle : easeOut});
          return (
            <span
              key={i}
              style={{
                display: 'inline-block',
                fontFamily: w.big ? (bigFont === 'title' ? fonts.title : fonts.subtitle) : fonts.pirageItalic,
                fontWeight: w.big ? 800 : 400,
                fontStyle: w.big ? 'normal' : 'italic',
                fontSize: w.big ? bigSize : smallSize,
                lineHeight: 1.02,
                textTransform: w.big ? 'uppercase' : 'none',
                color: w.big ? (accentLast && i === lastBig ? colors.orange : colors.lightLilac) : colors.lilacMist,
                textShadow: softShadow(),
                translate: `0px ${(1 - p) * (w.big ? 70 : 30)}px`,
                scale: w.big ? 0.6 + 0.4 * p : 1,
                opacity: Math.min(1, p * 3),
              }}
            >
              {w.text}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
