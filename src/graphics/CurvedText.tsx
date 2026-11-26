import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, fonts} from '../brand';
import {clamp, exit, toFrames} from '../anim';

// Curved text (design learning 5, 2026-11-08): text that bends along an arch or runs round a circle. The letters
// appear one after the other along the curve. To make it pass behind their head, put their cut-out on a layer above
// it (Sticker Outline with thickness 0); bending around the outline of their body is not built yet (planned).
export const curvedTextSchema = z.object({
  text: z.string().default('made with Claude').describe('The words on the curve.'),
  shape: z.enum(['arch', 'circle']).default('arch').describe('arch = a bow over the middle point; circle = all the way round it.'),
  x: z.number().default(540).describe('Middle of the curve, px from the left (for example the middle of their head).'),
  y: z.number().default(820).describe('Middle of the curve, px from the top.'),
  radius: z.number().min(80).max(900).default(360),
  bend: z.number().min(30).max(300).default(150).describe('Arch only: how far round the arch goes, in degrees (180 = a half circle).'),
  font: z.enum(['subtitle', 'title', 'handwritten', 'label']).default('subtitle').describe('Poppins, Fredoka, Kristi or Silkscreen.'),
  size: z.number().min(20).max(200).default(78),
  color: z.string().default('#F3EDFF'),
  spin: z.number().min(-90).max(90).default(0).describe('Turns the text round the middle point, in degrees per second (0 = still). Nice on a circle.'),
  reveal: z.number().min(0).max(4).default(0.7).describe('Seconds for all the letters to appear (0 = all at once).'),
});

const fontOf = (f: string) => (f === 'title' ? fonts.title : f === 'handwritten' ? fonts.handwritten : f === 'label' ? fonts.label : fonts.subtitle);

export const CurvedText: React.FC<z.infer<typeof curvedTextSchema>> = ({text, shape, x, y, radius, bend, font, size, color, spin, reveal}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const out = exit(frame, durationInFrames - s(0.35), durationInFrames, easeIn);
  const grow = interpolate(frame, [0, s(0.4)], [0.85, 1], {...clamp, easing: bounceSettle});
  const r = radius;
  // Arch: from the left end to the right end over the top. Circle: from the bottom, clockwise, so the
  // middle of the path (where the text is centred) is the top of the circle.
  const a = ((Math.min(bend, 300) / 2) * Math.PI) / 180;
  const d =
    shape === 'circle'
      ? `M ${x} ${y + r} A ${r} ${r} 0 1 1 ${x} ${y - r} A ${r} ${r} 0 1 1 ${x} ${y + r}`
      : `M ${x - r * Math.sin(a)} ${y - r * Math.cos(a)} A ${r} ${r} 0 ${bend > 180 ? 1 : 0} 1 ${x + r * Math.sin(a)} ${y - r * Math.cos(a)}`;
  const id = `curve-${Math.round(x)}-${Math.round(y)}-${Math.round(r)}-${shape}`;
  const chars = Array.from(text);
  const per = chars.length > 1 && reveal > 0 ? s(reveal) / chars.length : 0;
  const rot = (spin * frame) / fps;
  return (
    <AbsoluteFill style={{opacity: out.opacity, translate: out.translate}}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
        <defs>
          <path id={id} d={d} fill="none" />
        </defs>
        <g transform={`rotate(${rot} ${x} ${y}) translate(${x} ${y}) scale(${grow}) translate(${-x} ${-y})`}>
          <text
            fontFamily={fontOf(font)}
            fontSize={size}
            fontWeight={font === 'title' ? 800 : 400}
            fill={color}
            style={{whiteSpace: 'pre', filter: `drop-shadow(0 4px 10px ${colors.darkPurple}99)`}}
          >
            <textPath href={`#${id}`} startOffset="50%" textAnchor="middle">
              {chars.map((ch, i) => (
                <tspan key={i} opacity={per ? interpolate(frame, [i * per, i * per + s(0.12)], [0, 1], clamp) : 1}>
                  {ch}
                </tspan>
              ))}
            </textPath>
          </text>
        </g>
      </svg>
    </AbsoluteFill>
  );
};
