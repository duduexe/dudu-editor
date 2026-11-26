import React, {useContext} from 'react';
import {ItemStartContext, startsWithVideo} from '../lookContext';
import {AbsoluteFill, interpolate, random, useCurrentFrame, useVideoConfig} from 'remotion';
import {clamp} from '../anim';
import {type FilterProps, type Grade, filterSchema, gradeOf} from '../looks';

export {filterSchema};

// The colour part of a filter is applied to the footage itself (see VideoTrack); this layer only draws
// what sits on top of the picture: grain and darker corners.
export const Filter: React.FC<FilterProps> = (p) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const f = Math.max(1, Math.round(p.fade * fps));
  const fadeIn = startsWithVideo(useContext(ItemStartContext)) ? 1 : interpolate(frame, [0, f], [0, 1], clamp);
  const k = Math.min(fadeIn, interpolate(durationInFrames - frame, [0, f], [0, 1], clamp));
  const g = gradeOf(p, k);
  return <GradeOverlay grade={g} frame={frame} />;
};

export const GradeOverlay: React.FC<{grade: Grade; frame: number}> = ({grade, frame}) => (
  <AbsoluteFill style={{pointerEvents: 'none'}}>
    {grade.vignette > 0 ? (
      <AbsoluteFill style={{background: `radial-gradient(ellipse 78% 62% at 50% 46%, rgba(0,0,0,0) 40%, rgba(8,4,14,${grade.vignette * 0.85}) 100%)`}} />
    ) : null}
    {grade.grain > 0 ? <Grain amount={grade.grain} frame={frame} /> : null}
  </AbsoluteFill>
);

// A tile of film grain made once (seeded, so every render gets the same tile), shifted every frame.
let tile: string | null = null;
export const grainTile = () => {
  if (tile || typeof document === 'undefined') return tile;
  const c = document.createElement('canvas');
  c.width = c.height = 192;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const img = ctx.createImageData(192, 192);
  for (let i = 0; i < 192 * 192; i++) {
    const v = Math.round(random(`grain-${i}`) * 255);
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  tile = c.toDataURL('image/png');
  return tile;
};

export const Grain: React.FC<{amount: number; frame: number}> = ({amount, frame}) => {
  const url = grainTile();
  if (!url) return null;
  const x = Math.round(random(`gx-${frame}`) * 192);
  const y = Math.round(random(`gy-${frame}`) * 192);
  return (
    <AbsoluteFill
      style={{
        backgroundImage: `url(${url})`,
        backgroundSize: '192px 192px',
        backgroundPosition: `${x}px ${y}px`,
        mixBlendMode: 'overlay',
        opacity: amount * 0.55,
        imageRendering: 'pixelated',
      }}
    />
  );
};

// The SVG filter that changes the footage's colours. Used as `filter: url(#id)` on the video.
export const GradeSvg: React.FC<{id: string; grade: Grade}> = ({id, grade}) => {
  const s = grade.sharpen;
  return (
    <svg width="0" height="0" style={{position: 'absolute'}} aria-hidden>
      <filter id={id} colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%">
        <feColorMatrix type="matrix" values={grade.matrix.map((v) => Math.round(v * 10000) / 10000).join(' ')} />
        {grade.curve ? (
          <feComponentTransfer>
            {(['feFuncR', 'feFuncG', 'feFuncB'] as const).map((F) => React.createElement(F, {key: F, type: 'table', tableValues: grade.curve!.map((v) => v.toFixed(4)).join(' ')}))}
          </feComponentTransfer>
        ) : null}
        {s > 0 ? <feConvolveMatrix order="3" preserveAlpha="true" kernelMatrix={`0 ${-s} 0 ${-s} ${1 + 4 * s} ${-s} 0 ${-s} 0`} /> : null}
      </filter>
    </svg>
  );
};
