import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, fonts, outline} from '../brand';
import {clamp, toFrames} from '../anim';
import {ChartCard} from './ChartCard';

// Settings-style switches that flip one after another.
export const togglesSchema = z.object({
  title: z.string().default(''),
  items: z
    .array(z.object({label: z.string().min(1), from: z.boolean().default(false), to: z.boolean().default(true)}))
    .min(1)
    .max(5),
  firstAt: z.number().min(0).default(0.8).describe('Seconds after the item starts when the first switch flips.'),
  gap: z.number().positive().default(0.6).describe('Seconds between flips.'),
  highlight: z.number().int().min(-1).default(-1).describe('Index of the row whose "on" color is Sunset; -1 = none.'),
  y: z.number().default(420),
});

const ROW_H = 130;
const TRACK_W = 150;
const TRACK_H = 84;
const KNOB = 66;

export const Toggles: React.FC<z.infer<typeof togglesSchema>> = ({title, items, firstAt, gap, highlight, y}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = toFrames(fps);

  return (
    <AbsoluteFill>
      <ChartCard title={title} y={y} height={items.length * ROW_H + 80 + (title ? 80 : 0)}>
        <div style={{display: 'flex', flexDirection: 'column'}}>
          {items.map((it, i) => {
            const at = s(firstAt + i * gap);
            const flip = it.from === it.to ? 0 : interpolate(frame, [at, at + s(0.35)], [0, 1], {...clamp, easing: bounceSettle});
            const on = it.from ? 1 - flip : flip;
            const onColor = i === highlight ? colors.sunset : colors.lilac;
            // Track fill switches at the halfway point of the knob's travel.
            const filled = it.from === it.to ? it.to : (it.from ? flip < 0.5 : flip >= 0.5);
            const squash = interpolate(frame, [at, at + s(0.12), at + s(0.3)], [1, 1.18, 1], clamp);
            return (
              <div key={i} style={{height: ROW_H, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: i ? `3px solid ${colors.lightLilac}` : 'none'}}>
                <div style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: 44, color: colors.ink, opacity: filled ? 1 : 0.55}}>{it.label}</div>
                <div
                  style={{
                    position: 'relative',
                    width: TRACK_W,
                    height: TRACK_H,
                    borderRadius: 99,
                    boxSizing: 'border-box',
                    border: `${outline}px solid ${colors.ink}`,
                    background: filled ? onColor : colors.lightLilac,
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      top: (TRACK_H - outline * 2 - KNOB) / 2,
                      left: 4 + on * (TRACK_W - outline * 2 - KNOB - 8),
                      width: KNOB * squash,
                      height: KNOB,
                      borderRadius: 99,
                      background: colors.veryLightLilac,
                      border: `3px solid ${colors.ink}`,
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </ChartCard>
    </AbsoluteFill>
  );
};
