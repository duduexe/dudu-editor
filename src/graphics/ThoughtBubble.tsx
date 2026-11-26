import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, fonts} from '../brand';
import {clamp, exit, toFrames} from '../anim';
import {HandText} from './HandText';

// Cloud-shaped thought bubble: three small bubbles rise from the speaker's head, then the
// cloud pops in and small stickers land inside it.
export const thoughtBubbleSchema = z.object({
  text: z.string().default('').describe('Handwritten thought in the middle of the cloud.'),
  tag: z.string().default('').describe('Small label sticker (top left), e.g. "Dream".'),
  star: z.string().default('').describe('Text on the Sunset star sticker (top right), e.g. "3".'),
  burst: z.string().default('').describe('Text on the lilac burst sticker (bottom right), e.g. "1".'),
  y: z.number().default(250).describe('Top of the cloud in px.'),
  tailX: z.number().default(330).describe('Where the small bubbles start (above the head), in px.'),
  tailY: z.number().default(1000),
});

const W = 860;
const H = 560;
// A lumpy cloud: circles around an ellipse, merged into one outline.
const CLOUD = 'M 140 420 C 40 430, 10 320, 90 280 C 20 220, 70 110, 170 130 C 190 40, 320 20, 380 90 C 430 10, 580 20, 600 110 C 700 60, 820 140, 770 240 C 860 290, 830 420, 720 420 C 720 510, 590 540, 540 470 C 480 550, 330 540, 300 470 C 240 530, 120 500, 140 420 Z';

export const ThoughtBubble: React.FC<z.infer<typeof thoughtBubbleSchema>> = ({text, tag, star, burst, y, tailX, tailY}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const out = exit(frame, durationInFrames - s(0.35), durationInFrames, easeIn);
  const left = (1080 - W) / 2;
  const cloudAt = s(0.45);
  const cloud = interpolate(frame, [cloudAt, cloudAt + s(0.4)], [0, 1], {...clamp, easing: bounceSettle});
  const sticker = (i: number) => interpolate(frame, [cloudAt + s(0.3 + i * 0.15), cloudAt + s(0.6 + i * 0.15)], [0, 1], {...clamp, easing: bounceSettle});
  // Small bubbles go from the head up toward the cloud's bottom-left.
  const dots = [0, 1, 2].map((i) => {
    const t = (i + 1) / 4;
    return {
      x: tailX + (left + 220 - tailX) * t,
      y: tailY + (y + H - 40 - tailY) * t,
      r: 22 + i * 12,
      pop: interpolate(frame, [s(i * 0.12), s(i * 0.12 + 0.3)], [0, 1], {...clamp, easing: bounceSettle}),
    };
  });

  return (
    <AbsoluteFill style={{opacity: out.opacity, translate: out.translate}}>
      {dots.map((d, i) => (
        <div key={i} style={{position: 'absolute', left: d.x - d.r, top: d.y - d.r, width: d.r * 2, height: d.r * 2, borderRadius: 99, boxSizing: 'border-box', background: colors.veryLightLilac, border: `8px solid ${colors.ink}`, scale: d.pop}} />
      ))}
      <div style={{position: 'absolute', left, top: y, width: W, height: H, scale: cloud, transformOrigin: '25% 90%'}}>
        <svg width={W} height={H} viewBox="0 0 860 560" style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
          <path d={CLOUD} fill={colors.lightLilac} stroke={colors.ink} strokeWidth={14} strokeLinejoin="round" />
        </svg>
        {text ? (
          <div style={{position: 'absolute', left: 0, right: 0, top: 210, textAlign: 'center', fontFamily: fonts.handwritten, fontSize: 120, lineHeight: 1, color: colors.ink}}>
            <HandText text={text} />
          </div>
        ) : null}
        {tag ? (
          <div style={{position: 'absolute', left: 150, top: 150, padding: '8px 26px', background: colors.veryLightLilac, fontFamily: fonts.handwritten, fontSize: 70, lineHeight: 1, color: colors.sunset, scale: sticker(0)}}>
            {tag}
          </div>
        ) : null}
        {star ? (
          <div style={{position: 'absolute', left: 600, top: 90, width: 150, height: 150, scale: sticker(1)}}>
            <svg width={150} height={150} viewBox="-50 -50 100 100" style={{position: 'absolute'}}>
              <path d="M 0 -46 L 13 -15 L 46 -12 L 21 10 L 28 43 L 0 26 L -28 43 L -21 10 L -46 -12 L -13 -15 Z" fill={colors.sunset} strokeLinejoin="round" />
            </svg>
            <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', paddingTop: 14, fontFamily: fonts.handwritten, fontSize: 80, color: colors.ink}}>{star}</div>
          </div>
        ) : null}
        {burst ? (
          <div style={{position: 'absolute', left: 590, top: 300, width: 140, height: 140, scale: sticker(2)}}>
            <svg width={140} height={140} viewBox="-50 -50 100 100" style={{position: 'absolute'}}>
              <path d={Array.from({length: 24}).map((_, i) => { const a = (i / 24) * Math.PI * 2; const r = i % 2 ? 30 : 48; return `${i ? 'L' : 'M'} ${Math.sin(a) * r} ${-Math.cos(a) * r}`; }).join(' ') + ' Z'} fill={colors.lilac} />
            </svg>
            <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: fonts.handwritten, fontSize: 76, color: colors.ink}}>{burst}</div>
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};
