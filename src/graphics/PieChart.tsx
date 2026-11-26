import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeOut, fonts} from '../brand';
import {clamp, toFrames} from '../anim';
import {ChartCard} from './ChartCard';
import {HandText} from './HandText';

export const pieChartSchema = z.object({
  title: z.string().default(''),
  slices: z.array(z.object({label: z.string(), value: z.number().positive()})).min(2).max(5),
  highlight: z.number().int().min(-1).default(0).describe('Index of the Sunset slice; -1 = none.'),
  y: z.number().default(420),
});

const R = 220;
const palette = [colors.lilac, colors.lightLilac, colors.veryLightPink, colors.bubblegum];

const arc = (a0: number, a1: number) => {
  const p = (a: number) => `${R + R * Math.cos(a - Math.PI / 2)} ${R + R * Math.sin(a - Math.PI / 2)}`;
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M ${R} ${R} L ${p(a0)} A ${R} ${R} 0 ${large} 1 ${p(a1)} Z`;
};

export const PieChart: React.FC<z.infer<typeof pieChartSchema>> = ({title, slices, highlight, y}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = toFrames(fps);
  const total = slices.reduce((a, b) => a + b.value, 0);
  // The whole pie sweeps open clockwise, then the highlighted slice pops out.
  const sweep = interpolate(frame, [s(0.45), s(1.25)], [0, Math.PI * 2], {...clamp, easing: easeOut});
  const pop = interpolate(frame, [s(1.3), s(1.6)], [0, 26], {...clamp, easing: bounceSettle});
  let acc = 0;
  let paletteIdx = 0;

  return (
    <AbsoluteFill>
      <ChartCard title={title} y={y} height={R * 2 + 170 + (title ? 80 : 0)}>
        <div style={{display: 'flex', alignItems: 'center', gap: 36, height: '100%'}}>
          <svg width={R * 2} height={R * 2} style={{overflow: 'visible', flexShrink: 0}}>
            {slices.map((sl, i) => {
              const a0 = acc;
              const a1 = acc + (sl.value / total) * Math.PI * 2;
              acc = a1;
              const v0 = Math.min(a0, sweep);
              const v1 = Math.min(a1, sweep);
              if (v1 <= v0) return null;
              const isHl = i === highlight;
              const fill = isHl ? colors.sunset : palette[paletteIdx++ % palette.length];
              const mid = (a0 + a1) / 2 - Math.PI / 2;
              return (
                <path
                  key={i}
                  d={arc(v0, v1)}
                  fill={fill}
                  style={{translate: isHl ? `${Math.cos(mid) * pop}px ${Math.sin(mid) * pop}px` : undefined}}
                />
              );
            })}
          </svg>
          <div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
            {(() => {
              let pi = 0;
              return slices.map((sl, i) => {
                const isHl = i === highlight;
                const fill = isHl ? colors.sunset : palette[pi++ % palette.length];
                const t0 = s(1.2) + i * s(0.1);
                return (
                  <div key={i} style={{display: 'flex', alignItems: 'center', gap: 14, opacity: interpolate(frame, [t0, t0 + s(0.2)], [0, 1], clamp)}}>
                    <span style={{width: 30, height: 30, borderRadius: 999, background: fill, flexShrink: 0}} />
                    {isHl ? (
                      <span style={{display: 'flex', flexDirection: 'column', color: colors.sunset}}>
                        <span style={{fontFamily: fonts.handwritten, fontSize: 130, lineHeight: 0.8}}>
                          <HandText text={`${Math.round((sl.value / total) * 100)}%`} />
                        </span>
                        <span style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: 30}}>{sl.label}</span>
                      </span>
                    ) : (
                      <span style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: 30, color: colors.ink, lineHeight: 1.1}}>
                        {Math.round((sl.value / total) * 100)}% {sl.label}
                      </span>
                    )}
                  </div>
                );
              });
            })()}
          </div>
        </div>
      </ChartCard>
    </AbsoluteFill>
  );
};
