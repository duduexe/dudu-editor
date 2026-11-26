import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {animCss, animIn, animLook, animOut, seedOf, type Anim, type Look} from '../clipAnim';
import {AnimFx} from '../animFx';

// Screen transition (the user "a transition on the overall screen, including animations, working like
// an effect"). A block on its own "Screen transitions" layer. While it plays, everything drawn under it (video,
// animations, text, captions) moves as one picture with one of the clip transitions:
// - in: the screen comes in over the block's length,
// - out: the screen goes out over the block's length (it is back as soon as the block ends),
// - outIn: the first half goes out, the second half comes in; put its middle on a cut.
// The block itself draws nothing; TimelineComposition (src/Timeline.tsx) wraps the picture with ScreenWrap.
const inNames = animIn.map((a) => a[0]) as unknown as [string, ...string[]];
const outNames = animOut.map((a) => a[0]) as unknown as [string, ...string[]];
export const screenTransitionSchema = z.object({
  part: z.enum(['in', 'out', 'outIn']).default('outIn'),
  inType: z.enum(inNames).default('fade'),
  outType: z.enum(outNames).default('fade'),
});
export type ScreenTransitionProps = z.infer<typeof screenTransitionSchema>;

export const ScreenTransition: React.FC<ScreenTransitionProps> = () => null;

// The matching In for each Out, for "Out + In" (most share the same name).
export const pairedIn: Record<string, string> = {tvOff: 'tvOn', softwareOff: 'softwareOn', gameOff: 'gameOn', signalOff: 'signalOn', brightenOut: 'brightenIn', blurOut: 'blurIn', clickClose: 'clickOpen', darken: 'fade'};
export const inFor = (out: string) => pairedIn[out] ?? (inNames.includes(out) ? out : 'fade');

// The look of the whole picture at `frame` of a block `total` frames long.
export const screenLook = (p: ScreenTransitionProps, frame: number, total: number, fps: number, seed: number, W: number, H: number): Look | null => {
  const look = (anim: Record<string, unknown>, f: number, d: number) => animLook(anim as Anim, f, d, fps, seed, W, H);
  if (p.part === 'in') return look({in: {type: p.inType, duration: total / fps}}, frame, total);
  if (p.part === 'out') return look({out: {type: p.outType, duration: total / fps}}, frame, total);
  const half = Math.max(1, Math.floor(total / 2));
  if (frame < half) return look({out: {type: p.outType, duration: half / fps}}, frame, half);
  return look({in: {type: p.inType, duration: Math.max(1, total - half) / fps}}, frame - half, Math.max(1, total - half));
};

type Block = {id: string; start: number; duration: number; props: ScreenTransitionProps};

// Wraps the whole picture. With no screen transition in the video it adds nothing, so older videos render the same.
export const ScreenWrap: React.FC<{blocks: Block[]; children: React.ReactNode}> = ({blocks, children}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  if (!blocks.length) return <>{children}</>;
  const t = frame / fps;
  const b = blocks.find((x) => t >= x.start && t < x.start + x.duration);
  const from = b ? Math.round(b.start * fps) : 0;
  const total = b ? Math.max(1, Math.round((b.start + b.duration) * fps) - from) : 1;
  const look = b ? screenLook(b.props, frame - from, total, fps, seedOf(b.id), width, height) : null;
  return (
    <AbsoluteFill style={{background: look ? '#000' : undefined}}>
      <AbsoluteFill style={animCss(look, {x: width / 2, y: height / 2})}>
        {children}
        {look && look.flash > 0 ? <AbsoluteFill style={{background: '#FFFFFF', opacity: look.flash}} /> : null}
      </AbsoluteFill>
      {look?.fx ? <AnimFx fx={look.fx} /> : null}
    </AbsoluteFill>
  );
};
