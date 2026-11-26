import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeOut, fonts} from '../brand';
import {clamp, toFrames} from '../anim';
import {ChartCard} from './ChartCard';

// A simple drawn map (not a real map): pins pop in, a dashed Sunset route travels from pin to pin
// with a dot leading it. Pin positions are 0..1 across and down the map area.
export const mapRouteSchema = z.object({
  title: z.string().default(''),
  pins: z
    .array(z.object({label: z.string(), x: z.number().min(0).max(1), y: z.number().min(0).max(1)}))
    .min(2)
    .max(6),
  legDuration: z.number().positive().default(0.7).describe('Seconds per leg of the route.'),
  y: z.number().default(380),
});

const MAP_W = 760;
const MAP_H = 700;

// Gently curved leg between two points (bends to one side).
const leg = (a: {x: number; y: number}, b: {x: number; y: number}) => {
  const mx = (a.x + b.x) / 2 - (b.y - a.y) * 0.25;
  const my = (a.y + b.y) / 2 + (b.x - a.x) * 0.25;
  return `M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`;
};

export const MapRoute: React.FC<z.infer<typeof mapRouteSchema>> = ({title, pins, legDuration, y}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = toFrames(fps);
  const pts = pins.map((p) => ({x: p.x * MAP_W, y: p.y * MAP_H}));
  const routeStart = s(0.5 + pins.length * 0.12 + 0.2);

  return (
    <AbsoluteFill>
      <ChartCard title={title} y={y} height={MAP_H + 68 + (title ? 80 : 0)}>
        <svg width={MAP_W} height={MAP_H} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
          {/* Soft land shapes so it reads as a map. */}
          <path d="M 40 120 C 160 40, 330 90, 380 200 C 430 310, 300 380, 200 360 C 90 340, -20 220, 40 120 Z" fill={colors.lightLilac} />
          <path d="M 420 380 C 520 300, 700 330, 730 450 C 760 580, 620 680, 500 640 C 380 600, 330 450, 420 380 Z" fill={colors.lightLilac} />
          <path d="M 520 60 C 600 30, 720 70, 710 170 C 700 250, 590 250, 550 200 C 510 150, 470 80, 520 60 Z" fill={colors.lightLilac} />
          {pts.slice(1).map((b, i) => {
            const at = routeStart + i * s(legDuration);
            const p = interpolate(frame, [at, at + s(legDuration)], [0, 1], {...clamp, easing: easeOut});
            const id = `leg${i}`;
            return (
              <g key={i}>
                <mask id={id}>
                  <path d={leg(pts[i], b)} pathLength={1} stroke="white" strokeWidth={20} fill="none" strokeDasharray={1} strokeDashoffset={1 - p} />
                </mask>
                <path d={leg(pts[i], b)} stroke={colors.sunset} strokeWidth={8} strokeLinecap="round" strokeDasharray="4 20" fill="none" mask={`url(#${id})`} />
              </g>
            );
          })}
        </svg>
        {pins.map((pin, i) => {
          const at = s(0.5 + i * 0.12);
          const pop = interpolate(frame, [at, at + s(0.35)], [0, 1], {...clamp, easing: bounceSettle});
          const reached = i === 0 || frame >= routeStart + i * s(legDuration);
          const bump = i === 0 ? 1 : interpolate(frame, [routeStart + i * s(legDuration), routeStart + i * s(legDuration) + s(0.3)], [1.35, 1], {...clamp, easing: bounceSettle});
          return (
            <div key={i} style={{position: 'absolute', left: pts[i].x, top: pts[i].y, width: 0, height: 0}}>
              <div
                style={{
                  position: 'absolute',
                  left: -26,
                  top: -26,
                  width: 52,
                  height: 52,
                  borderRadius: 99,
                  boxSizing: 'border-box',
                  border: `6px solid ${colors.ink}`,
                  background: reached ? colors.sunset : colors.veryLightLilac,
                  scale: pop * (reached ? bump : 1),
                }}
              />
              {pin.label ? (
                <div style={{position: 'absolute', left: -150, width: 300, top: 32, textAlign: 'center', fontFamily: fonts.ui, fontWeight: 800, fontSize: 36, color: colors.ink, opacity: pop}}>{pin.label}</div>
              ) : null}
            </div>
          );
        })}
      </ChartCard>
    </AbsoluteFill>
  );
};
