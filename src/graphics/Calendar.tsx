import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeOut, fonts} from '../brand';
import {clamp, toFrames} from '../anim';
import {ChartCard} from './ChartCard';

// Month grid: days get ticked one after another, one day can get a hand-drawn circle and a handwritten note.
export const calendarSchema = z.object({
  title: z.string().default('October').describe('Month name shown as the card title.'),
  days: z.number().int().min(28).max(31).default(31),
  firstWeekday: z.number().int().min(0).max(6).default(2).describe('Column of day 1: 0 = Monday ... 6 = Sunday.'),
  ticked: z.array(z.number().int().min(1).max(31)).default([]).describe('Days that get a tick, in this order.'),
  circled: z.number().int().min(0).max(31).default(0).describe('Day that gets a Sunset circle; 0 = none.'),
  note: z.string().default('').describe('Handwritten note under the grid, next to the circled day.'),
  firstAt: z.number().min(0).default(0.7),
  gap: z.number().positive().default(0.18).describe('Seconds between ticks.'),
  y: z.number().default(360),
});

const CELL = 104;
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export const Calendar: React.FC<z.infer<typeof calendarSchema>> = ({title, days, firstWeekday, ticked, circled, note, firstAt, gap, y}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = toFrames(fps);
  const rows = Math.ceil((firstWeekday + days) / 7);
  const circleAt = s(firstAt + ticked.length * gap + 0.2);
  const draw = interpolate(frame, [circleAt, circleAt + s(0.5)], [1, 0], {...clamp, easing: easeOut});
  const noteIn = interpolate(frame, [circleAt + s(0.3), circleAt + s(0.6)], [0, 1], {...clamp, easing: bounceSettle});

  return (
    <AbsoluteFill>
      <ChartCard title={title} y={y} height={rows * CELL + CELL * 0.6 + 90 + (title ? 80 : 0) + (note ? 110 : 0)}>
        <div style={{display: 'grid', gridTemplateColumns: `repeat(7, ${CELL}px)`, justifyContent: 'center'}}>
          {WEEKDAYS.map((d, i) => (
            <div key={`w${i}`} style={{height: CELL * 0.6, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: fonts.ui, fontWeight: 800, fontSize: 30, color: colors.lilac}}>
              {d}
            </div>
          ))}
          {Array.from({length: firstWeekday}).map((_, i) => (
            <div key={`e${i}`} />
          ))}
          {Array.from({length: days}).map((_, i) => {
            const day = i + 1;
            const order = ticked.indexOf(day);
            const at = s(firstAt + order * gap);
            const pop = order < 0 ? 0 : interpolate(frame, [at, at + s(0.3)], [0, 1], {...clamp, easing: bounceSettle});
            const isCircled = day === circled;
            return (
              <div key={day} style={{position: 'relative', height: CELL, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
                {/* Tick: a Lilac dot pops in behind the number. */}
                <div style={{position: 'absolute', width: CELL - 22, height: CELL - 22, borderRadius: 99, background: colors.lilac, scale: pop}} />
                <div style={{position: 'relative', fontFamily: fonts.ui, fontWeight: 800, fontSize: 40, color: colors.ink}}>{day}</div>
                {isCircled ? (
                  <svg width={CELL + 40} height={CELL + 20} viewBox="0 0 152 132" style={{position: 'absolute', left: -20, top: -10, overflow: 'visible'}}>
                    <path
                      d="M 70 8 C 120 4, 148 36, 144 68 C 140 104, 100 126, 66 122 C 26 118, 4 92, 8 60 C 12 28, 44 6, 88 12"
                      pathLength={1}
                      stroke={colors.sunset}
                      strokeWidth={8}
                      fill="none"
                      strokeLinecap="round"
                      strokeDasharray={1}
                      strokeDashoffset={draw}
                    />
                  </svg>
                ) : null}
              </div>
            );
          })}
        </div>
        {note ? (
          <div
            style={{
              textAlign: 'center',
              marginTop: 6,
              fontFamily: fonts.handwritten,
              fontSize: 110,
              lineHeight: 1,
              color: colors.sunset,
              opacity: Math.min(1, noteIn * 3),
              translate: `0px ${(1 - noteIn) * 30}px`,
            }}
          >
            {note}
          </div>
        ) : null}
      </ChartCard>
    </AbsoluteFill>
  );
};
