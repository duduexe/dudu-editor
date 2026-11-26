import React from 'react';
import {z} from 'zod';

// Green screen: makes the green (or blue) of a backdrop see-through, so the layers
// under the clip (a picture, another video, the background colour) show behind them. Plain colour maths in
// an SVG filter, no AI: alpha = edge + amount × ((other two colours) / 2 − screen colour).
export const keySchema = z.object({
  color: z.enum(['green', 'blue']).default('green'),
  amount: z.number().min(1).max(12).default(5).describe('How strongly the screen colour is removed.'),
  edge: z.number().min(-1).max(2).default(1).describe('Higher keeps more of the edges (hair), lower removes more.'),
  spill: z.number().min(0).max(1).default(0.6).describe('Removes the green (or blue) glow on their skin and hair.'),
});
export type Key = z.infer<typeof keySchema>;

export const KeySvg: React.FC<{id: string; k: Key}> = ({id, k}) => {
  const s = k.amount;
  const green = k.color === 'green';
  // 1. How see-through each pixel is, from the original colours.
  const alpha = green ? [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, s / 2, -s, s / 2, 0, k.edge] : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, s / 2, s / 2, -s, 0, k.edge];
  // 2. Spill: only where the screen colour is above the average of the other two, it is pulled down to it
  //    (the filter clamps below 0, so other colours, like their blue jumper, are untouched).
  //    Stored as 1 − excess so the arithmetic step below leaves the other channels as they are.
  const excess = green ? [0, 0, 0, 0, 1, 0.5, -1, 0.5, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] : [0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0.5, 0.5, -1, 0, 1, 0, 0, 0, 0, 1];
  return (
    <svg width="0" height="0" style={{position: 'absolute'}}>
      <filter id={id} colorInterpolationFilters="sRGB">
        <feColorMatrix in="SourceGraphic" type="matrix" values={alpha.join(' ')} result="a" />
        <feColorMatrix in="SourceGraphic" type="matrix" values={excess.join(' ')} result="ex" />
        <feComposite in="SourceGraphic" in2="ex" operator="arithmetic" k1="0" k2="1" k3={k.spill} k4={-k.spill} result="clean" />
        <feComposite in="clean" in2="a" operator="in" />
      </filter>
    </svg>
  );
};
