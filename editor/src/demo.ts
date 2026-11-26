import {staticFile} from 'remotion';
import face from '../../public/media/influencer/261104_influencer_face_v01.json';
import type {Props} from './types';

// The library previews play a demo talking clip instead of the user themselves: animations,
// transitions, filters and effects are all shown on this clip. Only the previews change: what is dropped into a
// video still uses that video's own footage (withProjectVideo in Library.tsx).
// Cut-out and face positions made on the Mac with scripts/mac_vision_cutout.swift (Apple Vision, nothing installed).
export const DEMO = {
  src: 'media/influencer/261104_influencer_talking_clip_v01.mp4',
  cutout: 'cutouts/261104_influencer_cutout_v01.webm',
  face: face as [number, number, number, number][],
  length: 6,
  stills: ['0_5', '1_5', '2_5', '3_5', '4_5', '5_5'].map((t) => `media/influencer/stills/261104_influencer_still_${t}_v01.jpg`),
};
// The still shown under filters, transitions, zooms, lights and captions in the library. staticFile so the shared
// library site also finds it when it is not at the top of its website.
export const demoStill = staticFile(DEMO.stills[1]);

// Their test clip and its stills (media/influencer/261104_influencer_talking_clip_v01.mp4, effects/still_*.jpg) become the demo clip in a preview.
const isHers = (s: unknown) => typeof s === 'string' && s.startsWith('raw/');
const isHerCutout = (s: unknown) => typeof s === 'string' && s.startsWith('cutouts/sample_test');
export const withDemo = (props: Props, duration: number): Props => {
  const p: Props = {...props};
  // A graphic built on their cut-out alone (Sticker Outline) gets the demo cut-out.
  if (isHerCutout(p.src)) p.src = DEMO.cutout;
  if (isHers(p.src)) p.src = DEMO.src;
  if (p.src === DEMO.src) {
    p.face = DEMO.face;
    p.trimStart = Math.min(Number(p.trimStart) || 0, Math.max(0, DEMO.length - duration - 0.1));
    if ('cutout' in p) p.cutout = DEMO.cutout;
  } else if (isHerCutout(p.cutout)) p.cutout = DEMO.cutout;
  const still = (s: unknown, i: number) => (typeof s === 'string' && s.startsWith('effects/still_') ? DEMO.stills[i % DEMO.stills.length] : s);
  if (Array.isArray(p.images)) p.images = (p.images as unknown[]).map(still);
  if (p.still) p.still = still(p.still, 3);
  return p;
};
