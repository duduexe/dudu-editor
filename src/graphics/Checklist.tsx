import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeOut, fonts, outline} from '../brand';
import {clamp, toFrames} from '../anim';
import {ChartCard} from './ChartCard';

// Items appear, then get ticked one by one. A "crossed" item gets a strike line instead of a tick.
export const checklistSchema = z.object({
  title: z.string().default(''),
  items: z
    .array(z.object({text: z.string().min(1), state: z.enum(['done', 'crossed', 'open']).default('done')}))
    .min(1)
    .max(6),
  firstAt: z.number().min(0).default(0.8).describe('Seconds after the item starts when the first tick lands.'),
  gap: z.number().positive().default(0.5),
  y: z.number().default(420),
  // Numbered list (design learning 7, 2026-11-08): orange number badges instead of tick boxes, and the rows fill in
  // one by one from 1 to N (row i lands at firstAt + i x gap). A small series label can sit above the card.
  numbered: z.boolean().default(false).describe('Numbered list: an orange number badge per row instead of a tick box; rows fill in from 1 to N.'),
  series: z.string().default('').describe('Small series label above the list, for example "part 1 of 3". Empty = none.'),
});

const ROW_H = 120;
const BOX = 72;

export const Checklist: React.FC<z.infer<typeof checklistSchema>> = ({title, items, firstAt, gap, y, numbered, series}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = toFrames(fps);
  const seriesIn = interpolate(frame, [s(0.2), s(0.5)], [0, 1], {...clamp, easing: bounceSettle});

  return (
    <AbsoluteFill>
      {series ? (
        <div style={{position: 'absolute', left: 0, right: 0, top: y - 86, display: 'flex', justifyContent: 'center'}}>
          <div style={{padding: '10px 28px', borderRadius: 999, background: colors.ink, color: colors.veryLightLilac, fontFamily: fonts.label, fontSize: 34, letterSpacing: 1, scale: 0.6 + 0.4 * seriesIn, opacity: Math.min(1, seriesIn * 2)}}>{series}</div>
        </div>
      ) : null}
      <ChartCard title={title} y={y} height={items.length * ROW_H + 80 + (title ? 80 : 0)}>
        {items.map((it, i) => {
          const at = s(firstAt + i * gap);
          if (numbered) {
            // The row slides in just before its badge pops (fills in from 1 to N on the beat).
            const rowN = interpolate(frame, [at - s(0.15), at + s(0.15)], [0, 1], {...clamp, easing: bounceSettle});
            const badge = interpolate(frame, [at, at + s(0.3)], [0, 1], {...clamp, easing: bounceSettle});
            const strike = interpolate(frame, [at + s(0.35), at + s(0.6)], [0, 1], {...clamp, easing: easeOut});
            return (
              <div key={i} style={{height: ROW_H, display: 'flex', alignItems: 'center', gap: 30, translate: `${(1 - rowN) * 60}px 0px`, opacity: Math.min(1, rowN * 3)}}>
                <div style={{width: BOX, height: BOX, flexShrink: 0, borderRadius: BOX, background: colors.sunset, border: `${outline}px solid ${colors.ink}`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: fonts.title, fontWeight: 800, fontSize: 40, color: '#FFFFFF', scale: 0.4 + 0.6 * badge}}>
                  {i + 1}
                </div>
                <div style={{position: 'relative', fontFamily: fonts.ui, fontWeight: 800, fontSize: 46, color: colors.ink, opacity: it.state === 'crossed' && strike > 0 ? 0.5 : 1}}>
                  {it.text}
                  {it.state === 'crossed' ? <div style={{position: 'absolute', left: -6, right: -6, top: '52%', height: 9, borderRadius: 9, background: colors.sunset, transformOrigin: 'left', scale: `${strike} 1`}} /> : null}
                </div>
              </div>
            );
          }
          const rowIn = interpolate(frame, [s(0.3) + i * 3, s(0.6) + i * 3], [0, 1], {...clamp, easing: bounceSettle});
          const mark = interpolate(frame, [at, at + s(0.3)], [1, 0], {...clamp, easing: easeOut});
          const fill = interpolate(frame, [at, at + s(0.2)], [0, 1], {...clamp, easing: bounceSettle});
          const done = it.state === 'done';
          const crossed = it.state === 'crossed';
          return (
            <div key={i} style={{height: ROW_H, display: 'flex', alignItems: 'center', gap: 30, translate: `0px ${(1 - rowIn) * 40}px`, opacity: Math.min(1, rowIn * 3)}}>
              <div style={{position: 'relative', width: BOX, height: BOX, flexShrink: 0, borderRadius: 22, border: `${outline}px solid ${colors.ink}`, boxSizing: 'border-box', background: colors.veryLightLilac}}>
                {done ? <div style={{position: 'absolute', inset: -outline, borderRadius: 22, background: colors.lilac, scale: fill}} /> : null}
                {done ? (
                  <svg width={BOX} height={BOX} viewBox="0 0 72 72" style={{position: 'absolute', left: -outline, top: -outline}}>
                    <path d="M 16 38 L 30 52 L 58 20" pathLength={1} stroke={colors.ink} strokeWidth={9} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={1} strokeDashoffset={mark} />
                  </svg>
                ) : null}
              </div>
              <div style={{position: 'relative', fontFamily: fonts.ui, fontWeight: 800, fontSize: 46, color: colors.ink, opacity: crossed && mark < 1 ? 0.5 : 1}}>
                {it.text}
                {crossed ? (
                  <div style={{position: 'absolute', left: -6, right: -6, top: '52%', height: 9, borderRadius: 9, background: colors.sunset, transformOrigin: 'left', scale: `${1 - mark} 1`}} />
                ) : null}
              </div>
            </div>
          );
        })}
      </ChartCard>
    </AbsoluteFill>
  );
};
