import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, fonts} from '../brand';
import {clamp, toFrames} from '../anim';
import {ChartCard} from './ChartCard';

export const barChartSchema = z.object({
  title: z.string().default(''),
  bars: z.array(z.object({label: z.string(), value: z.number().min(0)})).min(1).max(6),
  highlight: z.number().int().min(-1).default(-1).describe('Index of the Sunset bar; -1 = none.'),
  unit: z.string().default(''),
  y: z.number().default(420),
});

const CHART_H = 640;

export const BarChart: React.FC<z.infer<typeof barChartSchema>> = ({title, bars, highlight, unit, y}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = toFrames(fps);
  const max = Math.max(...bars.map((b) => b.value), 1);
  const area = CHART_H - 130;

  return (
    <AbsoluteFill>
      <ChartCard title={title} y={y} height={CHART_H + (title ? 80 : 0)}>
        <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around', gap: 18}}>
          {bars.map((b, i) => {
            const t0 = s(0.45) + i * s(0.12);
            const grow = interpolate(frame, [t0, t0 + s(0.5)], [0, 1], {...clamp, easing: bounceSettle});
            const isHl = i === highlight;
            return (
              <div key={i} style={{flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: '100%'}}>
                <div style={{fontFamily: isHl ? fonts.handwritten : fonts.ui, fontWeight: isHl ? 400 : 800, fontSize: isHl ? 150 : 34, lineHeight: 1, color: isHl ? colors.sunset : colors.ink, marginBottom: isHl ? -6 : 10, opacity: interpolate(frame, [t0 + s(0.35), t0 + s(0.5)], [0, 1], clamp)}}>
                  {b.value}
                  {unit}
                </div>
                <div
                  style={{
                    width: '100%',
                    maxWidth: 120,
                    height: Math.max(0, (b.value / max) * area * grow, 18 * grow),
                    borderRadius: 26,
                    background: isHl ? colors.sunset : i % 2 ? colors.lightLilac : colors.lilac,
                  }}
                />
                <div style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: 30, color: colors.ink, marginTop: 12, whiteSpace: 'nowrap'}}>{b.label}</div>
              </div>
            );
          })}
        </div>
      </ChartCard>
    </AbsoluteFill>
  );
};
