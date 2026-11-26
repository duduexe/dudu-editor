import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, easeOut} from '../brand';
import {clamp, exit, toFrames} from '../anim';
import {Media} from './Media';
import {FootageLook} from '../footageLook';

// Very light lilac sticker outline around a cut-out. The object pops in,
// then the outline is traced around it in a circle sweep. Needs an image or video with a transparent
// background (objects, logos, or a person cut-out .webm). Thickness 0 shows the cut-out alone,
// e.g. to put the person in front of an angled screen.
export const stickerOutlineSchema = z.object({
  src: z.string().min(1).describe('Transparent PNG or cut-out .webm inside public/.'),
  trimStart: z.number().min(0).default(0),
  pop: z.boolean().default(true).describe('Pop-in entrance; turn off for a person cut-out that sits on the original video.'),
  x: z.number().default(240).describe('Left of the object in px.'),
  y: z.number().default(520).describe('Top of the object in px.'),
  width: z.number().default(600),
  height: z.number().default(600),
  thickness: z.number().min(0).max(40).default(16).describe('Outline width in px.'),
  traceAt: z.number().min(0).default(0.4).describe('Seconds after the start when the outline starts tracing.'),
  traceDuration: z.number().positive().default(0.7),
  // Sticker corner (design learning 4, 2026-11-08): a small sticker of their cut-out in one corner, inside the
  // Instagram safe zone, the same in every part of a series. Overrides x, y, width and height; shows the upper
  // body (head and shoulders) of a full-frame cut-out.
  corner: z.enum(['none', 'bottomLeft', 'bottomRight', 'topLeft', 'topRight']).default('none').describe('Sticker corner: put a small sticker of the cut-out in this corner. none = use x, y, width, height.'),
  cornerSize: z.number().min(120).max(600).default(300).describe('Sticker corner: width of the sticker in px.'),
});

// Where the sticker corner sits (Instagram safe zone: left 70, top 250, bottom 385; right 55 at the top, 193 lower down).
const cornerBox = (corner: string, size: number) => {
  const w = size;
  const h = Math.round(size * 1.15);
  const left = corner === 'bottomLeft' || corner === 'topLeft';
  const top = corner === 'topLeft' || corner === 'topRight';
  return {x: left ? 70 : 1080 - (top ? 55 : 193) - w, y: top ? 250 : 1920 - 385 - h, w, h, tilt: left ? -4 : 4};
};

export const StickerOutline: React.FC<z.infer<typeof stickerOutlineSchema>> = (props) => {
  const cb = props.corner && props.corner !== 'none' ? cornerBox(props.corner, props.cornerSize ?? 300) : null;
  return cb ? <StickerBody {...props} x={cb.x} y={cb.y} width={cb.w} height={cb.h} tilt={cb.tilt} upper /> : <StickerBody {...props} tilt={0} upper={false} />;
};

const StickerBody: React.FC<z.infer<typeof stickerOutlineSchema> & {tilt: number; upper: boolean}> = ({src, trimStart, pop: popIn, x, y, width, height, thickness, traceAt, traceDuration, tilt, upper}) => {
  // Upper body of a full-frame cut-out: fill the box from the top part of the frame (head and shoulders).
  const fit: React.CSSProperties = upper ? {objectFit: 'cover', objectPosition: '50% 28%'} : {objectFit: 'contain'};
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const out = popIn ? exit(frame, durationInFrames - s(0.35), durationInFrames, easeIn) : {opacity: 1, translate: '0px 0px'};
  const pop = popIn ? interpolate(frame, [0, s(0.4)], [0.6, 1], {...clamp, easing: bounceSettle}) : 1;
  const sweep = interpolate(frame, [s(traceAt), s(traceAt + traceDuration)], [0, 360], {...clamp, easing: easeOut});
  const id = `sticker-${src.replace(/[^a-z0-9]/gi, '')}`;
  // Conic mask: the outline appears clockwise from the top, like a pen going around.
  const mask = `conic-gradient(from 0deg, black ${sweep}deg, transparent ${sweep}deg)`;

  return (
    <FootageLook src={src}>
    <AbsoluteFill style={{opacity: out.opacity, translate: out.translate}}>
      <svg width={0} height={0} style={{position: 'absolute'}}>
        <filter id={id} x="-20%" y="-20%" width="140%" height="140%">
          <feMorphology in="SourceAlpha" operator="dilate" radius={thickness} result="grown" />
          <feFlood floodColor={colors.veryLightLilac} />
          <feComposite in2="grown" operator="in" />
        </filter>
      </svg>
      <div style={{position: 'absolute', left: x, top: y, width, height, scale: pop, rotate: tilt ? `${tilt}deg` : undefined, opacity: popIn ? interpolate(frame, [0, 3], [0, 1], clamp) : 1}}>
        {thickness > 0 ? (
          <div style={{position: 'absolute', inset: -thickness * 2, padding: thickness * 2, maskImage: mask, WebkitMaskImage: mask}}>
            <Media src={src} trimStart={trimStart} transparent style={{width, height, ...fit, filter: `url(#${id})`}} />
          </div>
        ) : null}
        <Media src={src} trimStart={trimStart} transparent style={{position: 'absolute', inset: 0, width, height, ...fit}} />
      </div>
    </AbsoluteFill>
    </FootageLook>
  );
};
