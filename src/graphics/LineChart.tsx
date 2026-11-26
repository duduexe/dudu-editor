import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeOut, fonts} from '../brand';
import {clamp, toFrames} from '../anim';
import {ChartCard} from './ChartCard';

export const lineChartSchema = z.object({
  title: z.string().default(''),
  points: z.array(z.object({label: z.string(), value: z.number()})).min(2).max(10),
  unit: z.string().default(''),
  y: z.number().default(420),
});

const W = 760;
const H = 470;

export const LineChart: React.FC<z.infer<typeof lineChartSchema>> = ({title, points, unit, y}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = toFrames(fps);
  const vals = points.map((p) => p.value);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const range = max - min || 1;
  const xy = points.map((p, i) => ({x: 20 + (i / (points.length - 1)) * (W - 40), y: 30 + (1 - (p.value - min) / range) * (H - 60)}));
  const d = xy.map((p, i) => `${i ? 'L' : 'M'} ${p.x} ${p.y}`).join(' ');
  const drawStart = s(0.45);
  const drawEnd = drawStart + s(1.2);
  const draw = interpolate(frame, [drawStart, drawEnd], [1, 0], {...clamp, easing: easeOut});
  const last = xy[xy.length - 1];

  return (
    <AbsoluteFill>
      <ChartCard title={title} y={y} height={H + 190 + (title ? 80 : 0)}>
        <svg width={W} height={H} style={{overflow: 'visible'}}>
          {[0.25, 0.5, 0.75].map((g) => (
            <line key={g} x1={0} x2={W} y1={H * g} y2={H * g} stroke={colors.lightLilac} strokeWidth={3} />
          ))}
          <path d={d} pathLength={1} stroke={colors.lilac} strokeWidth={14} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={1} strokeDashoffset={draw} />
          {xy.map((p, i) => {
            const t = drawStart + (i / (xy.length - 1)) * (drawEnd - drawStart);
            const isLast = i === xy.length - 1;
            return (
              <circle
                key={i}
                cx={p.x}
                cy={p.y}
                r={isLast ? 22 : 12}
                fill={isLast ? colors.sunset : colors.lilac}
                style={{scale: interpolate(frame, [t, t + s(0.25)], [0, 1], {...clamp, easing: bounceSettle}), transformOrigin: `${p.x}px ${p.y}px`, transformBox: 'view-box'}}
              />
            );
          })}
        </svg>
        <div style={{display: 'flex', justifyContent: 'space-between', width: W, marginTop: 14}}>
          {points.map((p, i) => (
            <span key={i} style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: 28, color: colors.ink}}>
              {p.label}
            </span>
          ))}
        </div>
        <div
          style={{
            position: 'absolute',
            left: Math.min(last.x - 120, W - 240),
            top: last.y - 150,
            fontFamily: fonts.handwritten,
            fontSize: 190,
            color: colors.sunset,
            whiteSpace: 'nowrap',
            opacity: interpolate(frame, [drawEnd, drawEnd + s(0.2)], [0, 1], clamp),
            translate: interpolate(frame, [drawEnd, drawEnd + s(0.3)], ['0px 20px', '0px 0px'], {...clamp, easing: bounceSettle}),
          }}
        >
          {points[points.length - 1].value}
          {unit}
        </div>
      </ChartCard>
    </AbsoluteFill>
  );
};
