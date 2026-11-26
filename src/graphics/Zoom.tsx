import {z} from 'zod';
import {Easing, interpolate} from 'remotion';
import {clamp} from '../anim';

// Gradual zoom: over the item's time the footage slowly pushes in towards a point
// (their face), pulls back out, or both. Only the footage moves (applied in VideoTrack), graphics and
// captions stay put. This item draws nothing itself.
export const zoomMoveSchema = z.object({
  direction: z.enum(['in', 'out', 'inOut']).default('in'),
  amount: z.number().min(1).max(3).default(1.3).describe('How close it gets: 1.3 = 130 %.'),
  x: z.number().default(540).describe('Point to zoom towards, in px of the 1080x1920 frame (their face).'),
  y: z.number().default(760),
  ease: z.enum(['smooth', 'linear', 'speedUp']).default('smooth').describe('smooth = slow, fast, slow; linear = steady; speedUp = slow at first and fastest at the end (a dive into a cut, 2026-11-07).'),
  ramp: z.number().min(0).default(0).describe('Seconds the zoom movement takes, then it holds. 0 = the movement lasts the whole item.'),
});
export type ZoomMoveProps = z.infer<typeof zoomMoveSchema>;

export const ZoomMove: React.FC<ZoomMoveProps> = () => null;

const smooth = Easing.inOut(Easing.cubic);
const speedUp = Easing.in(Easing.cubic);
// Scale of the footage `t` seconds into an item of `total` seconds.
// With a ramp: zoom in moves at the start then holds close; zoom out holds close then pulls back at the
// end; in & out moves in at the start and back out at the end.
export const zoomMoveScale = (p: ZoomMoveProps, t: number, total: number) => {
  // speedUp on a zoom out mirrors itself (fast first, then slower), so it still lands softly.
  const e = (x: number) => (p.ease === 'smooth' ? smooth(x) : p.ease === 'speedUp' ? (p.direction === 'out' ? 1 - speedUp(1 - x) : speedUp(x)) : x);
  const r = p.ramp > 0 ? Math.min(p.ramp, p.direction === 'inOut' ? total / 2 : total) : 0;
  let k: number;
  if (!r) {
    const q = interpolate(t / total, [0, 1], [0, 1], clamp);
    k = p.direction === 'in' ? e(q) : p.direction === 'out' ? 1 - e(q) : q < 0.5 ? e(q * 2) : 1 - e((q - 0.5) * 2);
  } else {
    const inK = e(interpolate(t, [0, r], [0, 1], clamp));
    const outK = e(interpolate(t, [total - r, total], [1, 0], clamp));
    k = p.direction === 'in' ? inK : p.direction === 'out' ? outK : Math.min(inK, outK);
  }
  return 1 + (p.amount - 1) * k;
};
