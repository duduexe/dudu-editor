import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, fonts, hardShadow, safe} from '../brand';
import {clamp, exit, toFrames} from '../anim';

// .md notes card (claragig_ reference): file name pill, dashed lilac border, lilac headings, lines that type in.
export const fileCardSchema = z.object({
  fileName: z.string().default('notes.md'),
  lines: z
    .array(z.object({kind: z.enum(['heading', 'text', 'bullet']).default('text'), text: z.string().min(1)}))
    .min(1)
    .max(8),
  charsPerSecond: z.number().positive().default(30),
  typeDelay: z.number().min(0).default(0.5),
  y: z.number().default(380),
});

export const FileCard: React.FC<z.infer<typeof fileCardSchema>> = ({fileName, lines, charsPerSecond, typeDelay, y}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const out = exit(frame, durationInFrames - s(0.35), durationInFrames, easeIn);
  const shadow = interpolate(frame, [s(0.15), s(0.45)], [0, hardShadow + 4], {...clamp, easing: bounceSettle});
  const typedTotal = Math.max(0, Math.floor(((frame - s(typeDelay)) / fps) * charsPerSecond));

  let used = 0;
  return (
    <AbsoluteFill style={{opacity: out.opacity, translate: frame < s(0.4) ? undefined : out.translate}}>
      <div
        style={{
          position: 'absolute',
          left: safe.side,
          top: y,
          width: 1080 - safe.side * 2,
          boxSizing: 'border-box',
          padding: '86px 44px 40px',
          borderRadius: 40,
          background: colors.veryLightLilac,
          border: `4px dashed ${colors.lilac}`,
          boxShadow: `${shadow}px ${shadow}px 0 ${colors.lightLilac}`,
          translate: interpolate(frame, [0, s(0.4)], ['0px 140px', '0px 0px'], {...clamp, easing: bounceSettle}),
          scale: interpolate(frame, [0, s(0.4)], [0.85, 1], {...clamp, easing: bounceSettle}),
          opacity: interpolate(frame, [0, 3], [0, 1], clamp),
        }}
      >
        <div style={{position: 'absolute', top: 24, left: 36, padding: '8px 24px', borderRadius: 99, background: colors.lightLilac, fontFamily: fonts.ui, fontWeight: 800, fontSize: 30, color: colors.ink}}>
          {fileName}
        </div>
        {lines.map((l, i) => {
          const start = used;
          used += l.text.length;
          const shown = Math.max(0, Math.min(l.text.length, typedTotal - start));
          const active = shown > 0 && shown < l.text.length;
          const isHead = l.kind === 'heading';
          return (
            <div
              key={i}
              style={{
                display: 'flex',
                gap: 16,
                marginTop: isHead && i ? 22 : 8,
                fontFamily: isHead ? fonts.ui : 'ui-monospace, "DejaVu Sans Mono", monospace',
                fontWeight: isHead ? 800 : 700,
                fontSize: isHead ? 44 : 36,
                lineHeight: isHead ? '56px' : '50px',
                color: isHead ? colors.lilac : colors.ink,
              }}
            >
              {l.kind === 'bullet' ? <span style={{color: colors.sunset, opacity: shown > 0 ? 1 : 0}}>-</span> : null}
              <span>
                {/* Untyped characters stay in the layout so the card does not jump. */}
                <span>{l.text.slice(0, shown)}</span>
                {active ? <span style={{display: 'inline-block', width: 4, height: 40, marginRight: -4, verticalAlign: '-6px', background: colors.ink}} /> : null}
                <span style={{color: 'transparent'}}>{l.text.slice(shown)}</span>
              </span>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
