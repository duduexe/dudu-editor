import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, easeOut, fonts} from '../brand';
import {clamp, exit, toFrames} from '../anim';

// A folder; documents slide down into it one by one, then the folder name types in
//.
export const folderFilesSchema = z.object({
  name: z.string().default('my_graphics'),
  files: z.number().int().min(1).max(5).default(3).describe('How many documents drop in.'),
  x: z.number().default(600),
  y: z.number().default(980),
  width: z.number().default(340),
  gap: z.number().positive().default(0.35),
});

export const FolderFiles: React.FC<z.infer<typeof folderFilesSchema>> = ({name, files, x, y, width, gap}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const out = exit(frame, durationInFrames - s(0.35), durationInFrames, easeIn);
  const h = width * 0.72;
  const pop = interpolate(frame, [0, s(0.4)], [0, 1], {...clamp, easing: bounceSettle});
  const typeAt = s(0.5 + files * gap + 0.2);
  const typed = Math.max(0, Math.min(name.length, Math.floor(((frame - typeAt) / fps) * 18)));
  const lastIn = s(0.5 + (files - 1) * gap + 0.45);
  const bump = interpolate(frame, [lastIn, lastIn + s(0.12), lastIn + s(0.3)], [1, 1.05, 1], clamp);
  return (
    <AbsoluteFill style={{opacity: out.opacity, translate: out.translate}}>
      <div style={{position: 'absolute', left: x, top: y, width, height: h, scale: pop * bump, transformOrigin: 'bottom center'}}>
        {/* Back of the folder with its tab. */}
        <svg width={width} height={h} viewBox="0 0 100 72" preserveAspectRatio="none" style={{position: 'absolute', inset: 0}}>
          <path d="M 4 6 Q 4 2 8 2 L 34 2 Q 38 2 40 6 L 42 10 L 92 10 Q 96 10 96 14 L 96 68 Q 96 70 94 70 L 6 70 Q 4 70 4 68 Z" fill={colors.lilac} />
        </svg>
        {/* Documents: drop from above and disappear behind the front flap. */}
        {Array.from({length: files}).map((_, i) => {
          const at = s(0.5 + i * gap);
          const dy = interpolate(frame, [at, at + s(0.45)], [-h * 1.4, h * 0.18 + i * 4], {...clamp, easing: easeOut});
          const seen = frame >= at;
          return (
            <div key={i} style={{position: 'absolute', left: width * (0.16 + i * 0.04), top: 0, width: width * 0.62, height: h * 0.78, translate: `0px ${dy}px`, opacity: seen ? 1 : 0, background: colors.veryLightLilac, borderRadius: 10, boxShadow: `0 4px 10px ${colors.ink}40`, padding: '18px 20px', boxSizing: 'border-box'}}>
              {[0.9, 0.7, 0.8, 0.5].map((w, j) => (
                <div key={j} style={{height: 10, width: `${w * 100}%`, borderRadius: 9, background: j === 0 ? colors.sunset : colors.lightLilac, marginBottom: 14}} />
              ))}
            </div>
          );
        })}
        {/* Front flap. */}
        <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: h * 0.62, borderRadius: 18, background: colors.lightLilac, boxShadow: `0 -2px 0 ${colors.lilac}`}} />
      </div>
      {name ? (
        <div style={{position: 'absolute', left: x - 40, width: width + 80, top: y + h + 18, textAlign: 'center', fontFamily: 'ui-monospace, "DejaVu Sans Mono", monospace', fontWeight: 700, fontSize: 44, color: colors.veryLightLilac, textShadow: `0 4px 14px ${colors.ink}99`}}>
          {name.slice(0, typed)}
          <span style={{opacity: 0}}>{name.slice(typed)}</span>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
