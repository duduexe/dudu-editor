import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeOut, fonts, outline} from '../brand';
import {clamp, toFrames} from '../anim';
import {Media} from './Media';

// Command to grid (design learning 6, 2026-11-08, "show the command, then the result, then a grid"): a dark
// terminal types a command, the result line comes in with an orange tick, then the terminal moves up and a grid
// of named thumbnails pops in tile by tile. For example "my animation library in one video".
export const commandGridSchema = z.object({
  command: z.string().default('/animation-library').describe('The command that types in.'),
  result: z.string().default('120 animations found in 8 styles').describe('The answer line under the command.'),
  names: z.string().default('Captions|Titles|Transitions|Effects|Graphics|Filters|Lights|Styles|Sounds').describe('One name per tile, split by |.'),
  images: z.array(z.string()).default([]).describe('Thumbnails inside public/ (pictures or short clips), in the order of the names. Missing = a coloured tile.'),
  columns: z.number().int().min(2).max(4).default(3),
  typeAt: z.number().min(0).default(0.3).describe('Seconds when the command starts typing.'),
  resultAt: z.number().min(0).default(1.5).describe('Seconds when the result line comes in.'),
  gridAt: z.number().min(0).default(2.3).describe('Seconds when the grid starts.'),
});

const ink = colors.darkPurple;
const tileColours = [colors.lilacNew, colors.lightLilacNew, colors.orange, colors.lime, colors.lilacMist];

export const CommandGrid: React.FC<z.infer<typeof commandGridSchema>> = ({command, result, names, images, columns, typeAt, resultAt, gridAt}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const out = interpolate(frame, [durationInFrames - s(0.3), durationInFrames], [1, 0], clamp);
  const inP = interpolate(frame, [0, s(0.35)], [0, 1], {...clamp, easing: bounceSettle});
  const typeEnd = Math.max(typeAt + 0.2, resultAt - 0.25);
  const typed = Math.floor(interpolate(frame, [s(typeAt), s(typeEnd)], [0, command.length], clamp));
  const res = interpolate(frame, [s(resultAt), s(resultAt + 0.3)], [0, 1], {...clamp, easing: bounceSettle});
  // The terminal moves up to make room for the grid.
  const lift = interpolate(frame, [s(gridAt), s(gridAt + 0.4)], [0, 1], {...clamp, easing: easeOut});
  const list = names
    .split('|')
    .map((n) => n.trim())
    .filter(Boolean)
    .slice(0, columns * 4);
  // 70 to 887 px: inside the Instagram safe zone (193 px kept free for the buttons on the right).
  const W = 817;
  const left = 70;
  const termTop = interpolate(lift, [0, 1], [700, 270]);
  const cell = (W - (columns - 1) * 22) / columns;
  const tileH = Math.round(cell * 1.05);
  const gridTop = 560;
  return (
    <AbsoluteFill style={{opacity: out}}>
      {/* terminal */}
      <div style={{position: 'absolute', left, top: termTop, width: W, scale: 0.85 + 0.15 * inP, opacity: Math.min(1, inP * 3), boxSizing: 'border-box', border: `${outline}px solid ${ink}`, borderRadius: 24, overflow: 'hidden', background: ink, boxShadow: `0 20px 50px ${ink}66`}}>
        <div style={{height: 50, background: colors.lime, borderBottom: `${outline}px solid ${ink}`, display: 'flex', alignItems: 'center', gap: 10, padding: '0 18px'}}>
          {[0, 1, 2].map((i) => (
            <div key={i} style={{width: 16, height: 16, borderRadius: 8, background: ink, opacity: 1 - i * 0.25}} />
          ))}
          <div style={{marginLeft: 12, fontFamily: fonts.ui, fontWeight: 800, fontSize: 26, color: ink}}>terminal</div>
        </div>
        <div style={{padding: '26px 30px 30px', display: 'flex', flexDirection: 'column', gap: 16, fontFamily: fonts.ui, fontWeight: 600, fontSize: 42, color: colors.lilacMist}}>
          <div style={{whiteSpace: 'nowrap', overflow: 'hidden'}}>
            <span style={{color: colors.orange}}>&gt; </span>
            {command.slice(0, typed)}
            {res <= 0 ? <span style={{opacity: Math.floor(frame / 8) % 2 ? 1 : 0}}>|</span> : null}
          </div>
          <div style={{display: 'flex', alignItems: 'center', gap: 16, minHeight: 50, opacity: Math.min(1, res * 2), translate: `0px ${(1 - res) * 20}px`, color: colors.lightLilacNew, fontSize: 38}}>
            {res > 0 ? (
              <>
                <div style={{width: 44, height: 44, flexShrink: 0, borderRadius: 22, background: colors.orange, color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 28}}>✓</div>
                <span>{result}</span>
              </>
            ) : null}
          </div>
        </div>
      </div>
      {/* grid of named thumbnails */}
      <div style={{position: 'absolute', left, top: gridTop, width: W, display: 'grid', gridTemplateColumns: `repeat(${columns}, 1fr)`, gap: 22}}>
        {list.map((n, i) => {
          const t0 = s(gridAt + 0.25) + i * Math.max(1, Math.round(fps * 0.06));
          const p = interpolate(frame, [t0, t0 + s(0.3)], [0, 1], {...clamp, easing: bounceSettle});
          const img = images[i];
          return (
            <div key={i} style={{height: tileH, boxSizing: 'border-box', border: `${outline}px solid ${ink}`, borderRadius: 20, overflow: 'hidden', position: 'relative', background: tileColours[i % tileColours.length], scale: 0.5 + 0.5 * p, opacity: Math.min(1, p * 3)}}>
              {img ? <Media src={img} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover'}} /> : null}
              <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, padding: '8px 10px', background: `${ink}D9`, fontFamily: fonts.ui, fontWeight: 800, fontSize: Math.round(cell / 8.5), color: colors.lilacMist, textAlign: 'center', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{n}</div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
