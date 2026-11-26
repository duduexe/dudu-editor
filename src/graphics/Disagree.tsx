import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, fonts} from '../brand';
import {clamp, exit, toFrames} from '../anim';

// Two flat sticker characters arguing: they lean in and out of a back and forth, speech
// bubbles pop one after the other, a lightning bolt flickers between them.
// Drawn from scratch in Dudu colors (a generic cartoon, no one's character).
export const disagreeSchema = z.object({
  left: z.string().default('NO!').describe('What the left character says.'),
  right: z.string().default('YES!').describe('What the right character says.'),
  x: z.number().default(540).describe('Horizontal center in px.'),
  y: z.number().default(560).describe('Vertical center in px.'),
  width: z.number().min(200).default(380).describe('Total width in px.'),
  beat: z.number().positive().default(0.55).describe('Seconds each character speaks before the other answers.'),
});

const W = 380;
const H = 340;
// Sticker look: a thick very light lilac halo around every shape.
const halo = {stroke: colors.veryLightLilac, strokeWidth: 14, strokeLinejoin: 'round', paintOrder: 'stroke'} as const;
const HEAD_Y = 205;

const Figure: React.FC<{cx: number; body: string; speaking: boolean; mirror: boolean; lean: number; appear: number; mouth: number}> = ({cx, body, speaking, mirror, lean, appear, mouth}) => {
  const dir = mirror ? -1 : 1;
  return (
    <g transform={`translate(${cx} 340) rotate(${lean * dir} 0 0) scale(${appear}) translate(${-cx} -340)`}>
      <rect x={cx - 56} y={HEAD_Y + 52} width={112} height={130} rx={52} fill={body} {...halo} />
      <circle cx={cx} cy={HEAD_Y} r={52} fill={colors.veryLightPink} {...halo} />
      {/* Angry eyebrows slanting down toward the nose, eyes, open mouth. */}
      <path d={`M${cx - 32} ${HEAD_Y - 22} L${cx - 8} ${HEAD_Y - 12}`} stroke={colors.ink} strokeWidth={7} strokeLinecap="round" />
      <path d={`M${cx + 32} ${HEAD_Y - 22} L${cx + 8} ${HEAD_Y - 12}`} stroke={colors.ink} strokeWidth={7} strokeLinecap="round" />
      <circle cx={cx - 18} cy={HEAD_Y} r={6} fill={colors.ink} />
      <circle cx={cx + 18} cy={HEAD_Y} r={6} fill={colors.ink} />
      <ellipse cx={cx} cy={HEAD_Y + 30} rx={13} ry={speaking ? 4 + 10 * mouth : 3.5} fill={colors.ink} />
    </g>
  );
};

// Speech bubble above a head: a rounded box plus a small tail pointing at the head.
const Bubble: React.FC<{x: number; text: string; pop: number; tailLeft: boolean}> = ({x, text, pop, tailLeft}) => {
  const bw = 150, bh = 78, top = 22;
  const tail = `M${x + (tailLeft ? -14 : 14)} ${top + bh - 4} L${x + (tailLeft ? -40 : 40)} ${top + bh + 36} L${x + (tailLeft ? 16 : -16)} ${top + bh - 4} Z`;
  return (
    <g transform={`translate(${x} ${top + bh + 30}) scale(${pop}) translate(${-x} ${-(top + bh + 30)})`} opacity={Math.min(1, pop * 3)}>
      {/* Halo layer first, so the box and the tail merge without a seam. */}
      <rect x={x - bw / 2} y={top} width={bw} height={bh} rx={34} fill={colors.veryLightLilac} stroke={colors.veryLightLilac} strokeWidth={12} strokeLinejoin="round" />
      <path d={tail} fill={colors.veryLightLilac} stroke={colors.veryLightLilac} strokeWidth={12} strokeLinejoin="round" />
      <rect x={x - bw / 2} y={top} width={bw} height={bh} rx={34} fill={colors.veryLightLilac} />
      <path d={tail} fill={colors.veryLightLilac} />
      <text x={x} y={top + bh / 2 + 17} textAnchor="middle" fontFamily={fonts.title} fontWeight={800} fontSize={46} fill={colors.ink} letterSpacing={-1}>
        {text}
      </text>
    </g>
  );
};

export const Disagree: React.FC<z.infer<typeof disagreeSchema>> = ({left, right, x, y, width, beat}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const t = frame / fps;
  const out = exit(frame, durationInFrames - s(0.35), durationInFrames, easeIn);
  const appear = interpolate(frame, [0, s(0.4)], [0.2, 1], {...clamp, easing: bounceSettle});
  const turn = Math.floor(Math.max(0, t - 0.35) / beat);
  const phase = (Math.max(0, t - 0.35) % beat) / beat;
  const leftSpeaks = turn % 2 === 0;
  const popOf = (mine: boolean) => {
    // The bubble of whoever speaks pops in with a bounce; the other one shrinks away.
    const f = Math.max(0, frame - s(0.35));
    const sinceTurn = (f / fps) % beat;
    const active = mine ? leftSpeaks : !leftSpeaks;
    return active
      ? interpolate(sinceTurn, [0, 0.18], [0.3, 1], {...clamp, easing: bounceSettle})
      : interpolate(sinceTurn, [0, 0.15], [1, 0], clamp);
  };
  const shake = Math.sin(t * 38) * 2.2;
  const bolt = 0.55 + 0.45 * Math.abs(Math.sin(t * 14));
  const scale = width / W;

  return (
    <AbsoluteFill style={{translate: out.translate, opacity: out.opacity}}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width={width}
        height={H * scale}
        style={{position: 'absolute', left: x - width / 2, top: y - (H * scale) / 2, overflow: 'visible'}}
      >
        <Figure cx={100} body={colors.lilac} speaking={leftSpeaks} mirror={false} lean={leftSpeaks ? 6 + shake : -2} appear={appear} mouth={Math.abs(Math.sin(phase * Math.PI * 4))} />
        <Figure cx={280} body={colors.sunset} speaking={!leftSpeaks} mirror={true} lean={!leftSpeaks ? 6 + shake : -2} appear={appear} mouth={Math.abs(Math.sin(phase * Math.PI * 4))} />
        <g opacity={interpolate(frame, [s(0.3), s(0.5)], [0, bolt], clamp)} transform="translate(190 235) scale(0.8)">
          <path d="M-14 -62 L12 -62 L-2 -18 L24 -18 L-16 52 L-6 6 L-30 6 Z" fill={colors.sunset} stroke={colors.veryLightLilac} strokeWidth={10} strokeLinejoin="round" paintOrder="stroke" />
        </g>
        <Bubble x={100} text={left} pop={popOf(true)} tailLeft={false} />
        <Bubble x={280} text={right} pop={popOf(false)} tailLeft={true} />
      </svg>
    </AbsoluteFill>
  );
};
