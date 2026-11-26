import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {colors, easeOut, fonts} from '../brand';
import {clamp, toFrames} from '../anim';
import {Media} from './Media';

// Sort Me, 2026-11-03: a drawn copy of the Dudu editor on its Build tab (top bar, library,
// preview playing their footage, inspector, and the timeline with its tracks and the white line moving).
// Only kit colours: the dark editor is dark purple under a black veil.
export const editorBuildSchema = z.object({
  src: z.string().default('').describe('Their footage shown in the preview (video or picture in public/).'),
  trimStart: z.number().min(0).default(0),
  x: z.number().default(70),
  y: z.number().default(460),
  width: z.number().default(815),
  height: z.number().default(590),
  project: z.string().default('261102_Sort_Me'),
  time: z.number().default(61).describe('Time shown on the timeline at the start, in seconds.'),
});

const dark = (a: number) => `rgba(0,0,0,${a})`;
const panel = {background: `linear-gradient(${dark(0.62)}, ${dark(0.62)}), ${colors.darkPurple}`, borderRadius: 10};
const ui: React.CSSProperties = {fontFamily: fonts.ui, color: colors.lilacMist, whiteSpace: 'nowrap'};

// Track rows: name, colour, blocks as [start, length] in % of the lane.
const rows: {name: string; color: string; ink: string; blocks: [number, number, string?][]}[] = [
  {name: 'Text', color: colors.lightLilacNew, ink: colors.darkPurple, blocks: [[4, 14, 'Here is your guide'], [40, 22, 'dudu editor'], [58, 9, 'FREE']]},
  {name: 'Effects', color: colors.lilacNew, ink: colors.darkPurple, blocks: [[0, 12, 'commentBubble'], [16, 10, 'shush'], [40, 22, 'editor'], [66, 10, 'coming soon'], [80, 12, 'followers']]},
  {name: 'Captions', color: colors.orange, ink: colors.darkPurple, blocks: [[0, 6], [7, 5], [13, 4], [18, 7], [26, 9], [36, 6], [43, 8], [52, 7], [60, 9], [70, 5], [76, 6], [83, 8], [92, 7]]},
  {name: 'Video', color: colors.neonPurple, ink: colors.lilacMist, blocks: [[0, 21, 'video 2'], [21, 79, 'video 2']]},
  {name: 'Sound', color: colors.lime, ink: colors.darkPurple, blocks: [[3, 5], [10, 3], [18, 4], [24, 4], [40, 5], [58, 3], [76, 6], [80, 4]]},
];

export const EditorBuild: React.FC<z.infer<typeof editorBuildSchema>> = ({src, trimStart, x, y, width, height, project, time}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const k = width / 815; // everything is drawn for a 815 px wide window, then scaled
  const W = 815;
  const H = height / k;
  const top = 46;
  const tlH = H * 0.42;
  const midH = H - top - tlH - 18;
  const play = interpolate(frame, [0, durationInFrames], [0.38, 0.62], clamp);
  const secs = time + frame / fps;
  const tc = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${(secs % 60).toFixed(1).padStart(4, '0')}`;
  const grow = (i: number) => interpolate(frame, [s(0.15 + i * 0.07), s(0.55 + i * 0.07)], [0, 1], {...clamp, easing: easeOut});
  const pulse = 0.5 + 0.5 * Math.sin((frame / fps) * Math.PI * 2);
  const phoneH = midH - 24;
  const phoneW = (phoneH * 9) / 16;
  const tabs = ['0 Setup', '1 Plan', '2 Storyboard', '3 Build'];
  return (
    <AbsoluteFill>
      <div
        style={{
          position: 'absolute',
          left: x,
          top: y,
          width: W,
          height: H,
          transform: `scale(${k})`,
          transformOrigin: '0 0',
          borderRadius: 26,
          overflow: 'hidden',
          border: `6px solid ${colors.lilacMist}`,
          boxSizing: 'border-box',
          background: `linear-gradient(${dark(0.78)}, ${dark(0.78)}), ${colors.darkPurple}`,
          boxShadow: `0 24px 60px ${colors.darkPurple}99`,
        }}
      >
        {/* top bar */}
        <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: top, display: 'flex', alignItems: 'center', gap: 8, padding: '0 12px', borderBottom: `1px solid ${colors.darkPurple}`}}>
          <Img src={staticFile('assets/brand/261031_dudu_logo_v04.png')} style={{height: 24}} />
          <span style={{...ui, fontWeight: 700, fontSize: 14}}>editor</span>
          <span style={{...ui, ...panel, fontSize: 12, padding: '4px 10px', border: `1px solid ${colors.darkPurple}`}}>{project} ▾</span>
          {tabs.map((t) => {
            const on = t.startsWith('3');
            return (
              <span key={t} style={{...ui, fontSize: 12, fontWeight: 600, padding: '4px 9px', borderRadius: 7, background: on ? colors.lilacNew : 'transparent', color: on ? colors.darkPurple : colors.lightLilacNew}}>{t}</span>
            );
          })}
          <span style={{flex: 1}} />
          <span style={{...ui, fontSize: 12, fontWeight: 700, padding: '4px 11px', borderRadius: 7, background: colors.lilacNew, color: colors.darkPurple}}>Export</span>
        </div>

        {/* middle: library, preview, inspector */}
        <div style={{position: 'absolute', left: 10, top: top + 8, width: 190, height: midH, ...panel, padding: 10, boxSizing: 'border-box'}}>
          <div style={{...ui, fontSize: 11, fontWeight: 700, marginBottom: 8}}>Library</div>
          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7}}>
            {['Text', 'Effects', 'Graphics', 'Sound', 'Zooms', 'Filters'].map((n, i) => (
              <div key={n} style={{height: (midH - 70) / 3 - 7, borderRadius: 8, background: [colors.lilacNew, colors.orange, colors.lightLilacNew, colors.lime, colors.lilacNew, colors.lightLilacNew][i], opacity: 0.9, display: 'flex', alignItems: 'flex-end', padding: 5, boxSizing: 'border-box'}}>
                <span style={{...ui, fontSize: 10, fontWeight: 700, color: colors.darkPurple}}>{n}</span>
              </div>
            ))}
          </div>
        </div>
        <div style={{position: 'absolute', left: 210, top: top + 8, width: W - 210 - 210, height: midH, ...panel, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
          <div style={{width: phoneW, height: phoneH, borderRadius: 8, overflow: 'hidden', background: colors.darkPurple, position: 'relative'}}>
            {src ? <Media src={src} trimStart={trimStart} style={{width: '100%', height: '100%', objectFit: 'cover'}} /> : null}
            <div style={{position: 'absolute', left: 0, right: 0, bottom: '30%', textAlign: 'center', fontFamily: fonts.caption, fontSize: 11, color: colors.lightLilacNew, textShadow: `0 1px 4px ${colors.darkPurple}`}}>my <span style={{color: colors.orange, fontFamily: fonts.title, fontSize: 15}}>free editor</span></div>
          </div>
        </div>
        <div style={{position: 'absolute', right: 10, top: top + 8, width: 190, height: midH, ...panel, padding: 10, boxSizing: 'border-box'}}>
          <div style={{...ui, fontSize: 11, fontWeight: 700, marginBottom: 10}}>Selected: dudu editor</div>
          {['Size', 'Colour', 'Outline', 'Shadow', 'Pop in'].map((n, i) => (
            <div key={n} style={{marginBottom: 11}}>
              <div style={{...ui, fontSize: 10, color: colors.lightLilacNew, marginBottom: 4}}>{n}</div>
              <div style={{height: 5, borderRadius: 3, background: dark(0.5), position: 'relative'}}>
                <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: `${[62, 40, 75, 50, 30][i]}%`, borderRadius: 3, background: i === 1 ? colors.orange : colors.lilacNew}} />
              </div>
            </div>
          ))}
        </div>

        {/* timeline */}
        <div style={{position: 'absolute', left: 10, right: 10, bottom: 10, height: tlH, ...panel, overflow: 'hidden'}}>
          <div style={{position: 'absolute', left: 10, right: 10, top: 6, height: 22, display: 'flex', alignItems: 'center', gap: 8}}>
            <span style={{...ui, fontSize: 12, fontWeight: 700}}>▶ {tc}</span>
            {['✂ Split', 'Delete', 'To front', '＋ Text'].map((b) => (
              <span key={b} style={{...ui, fontSize: 10, padding: '2px 7px', borderRadius: 5, border: `1px solid ${colors.darkPurple}`, background: dark(0.3)}}>{b}</span>
            ))}
          </div>
          {(() => {
            const laneL = 78;
            const rowsTop = 34;
            const rowH = (tlH - rowsTop - 8) / rows.length;
            return (
              <>
                {rows.map((r, i) => (
                  <div key={r.name} style={{position: 'absolute', left: 0, right: 0, top: rowsTop + i * rowH, height: rowH, borderTop: `1px solid ${dark(0.35)}`}}>
                    <span style={{...ui, position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', fontSize: 10, color: colors.lightLilacNew}}>{r.name}</span>
                    <div style={{position: 'absolute', left: laneL, right: 8, top: 3, bottom: 3}}>
                      {r.blocks.map(([b, l, label], j) => {
                        const g = grow(i);
                        const sel = label === 'dudu editor' || label === 'editor';
                        return (
                          <div
                            key={j}
                            style={{
                              position: 'absolute',
                              left: `${b}%`,
                              width: `calc(${l * g}% - 2px)`,
                              top: 0,
                              bottom: 0,
                              borderRadius: 4,
                              background: r.color,
                              overflow: 'hidden',
                              outline: sel ? `2px solid rgba(255,255,255,${0.6 + 0.4 * pulse})` : 'none',
                              display: 'flex',
                              alignItems: 'center',
                            }}
                          >
                            {label ? <span style={{...ui, fontSize: 9, fontWeight: 700, color: r.ink, padding: '0 5px', overflow: 'hidden'}}>{label}</span> : null}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
                {/* the white line */}
                <div style={{position: 'absolute', top: 30, bottom: 0, left: `calc(${laneL}px + (100% - ${laneL + 8}px) * ${play})`, width: 2, background: '#FFFFFF', boxShadow: `0 0 6px #FFFFFF`}}>
                  <div style={{position: 'absolute', top: -2, left: -5, width: 12, height: 8, borderRadius: 2, background: '#FFFFFF'}} />
                </div>
              </>
            );
          })()}
        </div>
      </div>
    </AbsoluteFill>
  );
};
