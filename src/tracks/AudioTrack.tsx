import React from 'react';
import {Audio} from '@remotion/media';
import {Sequence, interpolate, staticFile, useVideoConfig} from 'remotion';
import {clamp} from '../anim';
import type {AudioItem} from '../schema';

// [start, end] in seconds on the timeline where the user is speaking (from the caption words).
export type SpeechRange = [number, number];

// 1 while they speaks, 0 in a pause. Smooth fades: the music
// fades down just before they starts and fades back up more slowly after they stops; pauses shorter than
// GAP between words are ignored so the music does not pump up and down.
const GAP = 0.7;
const merge = (speech: SpeechRange[]) => {
  const out: SpeechRange[] = [];
  for (const [a, b] of [...speech].sort((x, y) => x[0] - y[0])) {
    const last = out[out.length - 1];
    if (last && a - last[1] < GAP) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
};
const smooth = (x: number) => x * x * (3 - 2 * x);
const talking = (t: number, speech: SpeechRange[], fade: number) => {
  const down = Math.max(0.05, fade * 0.4);
  const up = Math.max(0.05, fade);
  let best = 0;
  for (const [a, b] of speech) {
    if (t >= a && t <= b) return 1;
    const k = t < a ? 1 - (a - t) / down : 1 - (t - b) / up;
    best = Math.max(best, k);
  }
  return smooth(Math.max(0, best));
};

export const AudioTrack: React.FC<{items: AudioItem[]; speech: SpeechRange[]}> = ({items, speech: raw}) => {
  const {fps} = useVideoConfig();
  const speech = merge(raw);
  return (
    <>
      {items.map((item) => {
        const {volume, trimStart, fadeIn, fadeOut, loop, duckTo, duck} = item.props;
        const src = item.props.voiceFx?.src ?? item.props.src;
        const frames = Math.round(item.duration * fps);
        const volumeAt = (f: number) => {
          let v = volume;
          if (duck !== undefined) {
            // Relative: lowered to a share of its own volume while they speaks.
            v = volume * (1 - talking(item.start + f / fps, speech, item.props.duckFade) * (1 - duck));
          } else if (duckTo !== undefined) {
            const k = talking(item.start + f / fps, speech, item.props.duckFade);
            v = volume * (1 - k) + duckTo * k;
          }
          if (fadeIn > 0) v *= interpolate(f, [0, fadeIn * fps], [0, 1], clamp);
          if (fadeOut > 0) v *= interpolate(f, [frames - fadeOut * fps, frames], [1, 0], clamp);
          return v;
        };
        return (
          // premountFor: the sound is loaded 1 s early. Without it the preview paused for a moment each time a
          // sound started.
          <Sequence key={item.id} name={`sound: ${item.id}`} from={Math.round(item.start * fps)} durationInFrames={frames} premountFor={fps}>
            <Audio src={staticFile(src)} trimBefore={Math.round(trimStart * fps)} volume={volumeAt} loop={loop} playbackRate={item.props.speed ?? 1} />
          </Sequence>
        );
      })}
    </>
  );
};
