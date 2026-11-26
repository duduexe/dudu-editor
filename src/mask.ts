import type React from 'react';
import {z} from 'zod';

// Masks on a video clip: only the part of the clip inside the shape
// shows; outside it, the layers below (or the background) show through. Coordinates are px of the
// 1080x1920 frame. Drawn as an SVG picture used as a CSS mask, so the edge can be soft (feather).
// draw: areas they drew by hand on the video (paths of [x, y] points), kept (or hidden with invert).
export const maskShapes = ['circle', 'rect', 'linear', 'band', 'heart', 'star', 'draw'] as const;
export const maskSchema = z.object({
  shape: z.enum(maskShapes),
  x: z.number().default(540).describe('Centre of the shape.'),
  y: z.number().default(960),
  w: z.number().min(1).default(700).describe('Width (for line split and band: unused / band thickness is h).'),
  h: z.number().min(1).default(700),
  rotation: z.number().default(0).describe('Degrees.'),
  radius: z.number().min(0).default(0).describe('Round corners of the rectangle, px.'),
  feather: z.number().min(0).default(0).describe('Soft edge, px.'),
  invert: z.boolean().default(false).describe('true = hide the inside of the shape instead.'),
  paths: z.array(z.array(z.tuple([z.number(), z.number()]))).default([]).describe('Shape draw: the areas drawn by hand, each a list of [x, y] points.'),
});
export type Mask = z.infer<typeof maskSchema>;

const star = (cx: number, cy: number, rx: number, ry: number) =>
  Array.from({length: 10}, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const k = i % 2 ? 0.45 : 1;
    return `${(cx + Math.cos(a) * rx * k).toFixed(1)},${(cy + Math.sin(a) * ry * k).toFixed(1)}`;
  }).join(' ');

// The shape in SVG, in the colour `fill`.
const shapeSvg = (m: Mask, fill: string) => {
  const {x, y, w, h} = m;
  const rot = `transform="rotate(${m.rotation} ${x} ${y})"`;
  switch (m.shape) {
    case 'circle':
      return `<ellipse cx="${x}" cy="${y}" rx="${w / 2}" ry="${h / 2}" fill="${fill}" ${rot}/>`;
    case 'rect':
      return `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${Math.min(m.radius, w / 2, h / 2)}" fill="${fill}" ${rot}/>`;
    case 'linear':
      // Everything below a line through (x, y); rotate to tilt the line.
      return `<rect x="${x - 5000}" y="${y}" width="10000" height="10000" fill="${fill}" ${rot}/>`;
    case 'band':
      return `<rect x="${x - 5000}" y="${y - h / 2}" width="10000" height="${h}" fill="${fill}" ${rot}/>`;
    case 'heart': {
      // A heart drawn in a 100 x 100 box, scaled to w x h.
      const sx = w / 100;
      const sy = h / 100;
      return `<path d="M50 92 C20 70 0 52 0 30 C0 13 13 2 27 2 C38 2 46 9 50 18 C54 9 62 2 73 2 C87 2 100 13 100 30 C100 52 80 70 50 92 Z" fill="${fill}" transform="rotate(${m.rotation} ${x} ${y}) translate(${x - w / 2} ${y - h / 2}) scale(${sx} ${sy})"/>`;
    }
    case 'star':
      return `<polygon points="${star(x, y, w / 2, h / 2)}" fill="${fill}" ${rot}/>`;
    case 'draw':
      return m.paths
        .filter((p) => p.length > 2)
        .map((p) => `<path d="M${p.map(([px, py]) => `${Math.round(px)} ${Math.round(py)}`).join(' L')} Z" fill="${fill}"/>`)
        .join('');
  }
};

export const maskCss = (m: Mask | undefined, W = 1080, H = 1920): React.CSSProperties => {
  if (!m) return {};
  const inside = m.invert ? 'black' : 'white';
  const outside = m.invert ? 'white' : 'black';
  const blur = m.feather > 0 ? `<filter id="f" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${m.feather / 2}"/></filter>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${blur}</defs><rect width="${W}" height="${H}" fill="${outside}"/><g ${m.feather > 0 ? 'filter="url(#f)"' : ''}>${shapeSvg(m, inside)}</g></svg>`;
  const url = `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
  return {maskImage: url, WebkitMaskImage: url, maskSize: '100% 100%', WebkitMaskSize: '100% 100%', maskMode: 'luminance', maskRepeat: 'no-repeat', WebkitMaskRepeat: 'no-repeat'} as React.CSSProperties;
};
