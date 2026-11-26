import React, {useEffect, useState} from 'react';
import {z} from 'zod';
import {AbsoluteFill, cancelRender, continueRender, delayRender, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Lottie, LottieAnimationData} from '@remotion/lottie';
import {bounceSettle, easeIn} from '../brand';
import {clamp, exit, toFrames} from '../anim';

// A Lottie animation (Lottie JSON from LottieFiles etc.) placed on the video.
// Put the .json in public/lottie/ and log its source and licence in
// animations/lottie/261024_lottie_sources_licences_v01.md.
export const lottieAnimSchema = z.object({
  src: z.string().min(1).describe('Lottie JSON inside public/, e.g. lottie/robot_says_hello.json'),
  x: z.number().default(240).describe('Left of the animation in px.'),
  y: z.number().default(560).describe('Top of the animation in px.'),
  width: z.number().default(600),
  height: z.number().default(600),
  loop: z.boolean().default(true).describe('Repeat while on screen; false plays once and holds the last frame.'),
  speed: z.number().positive().default(1),
  pop: z.boolean().default(true).describe('Pop-in entrance and lift-up exit like the other graphics.'),
});

export const LottieAnim: React.FC<z.infer<typeof lottieAnimSchema>> = ({src, x, y, width, height, loop, speed, pop: popIn}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const [data, setData] = useState<LottieAnimationData | null>(null);
  const [handle] = useState(() => delayRender(`Loading Lottie ${src}`));

  useEffect(() => {
    fetch(staticFile(src))
      .then((r) => r.json())
      .then((json) => {
        setData(json);
        continueRender(handle);
      })
      .catch((err) => cancelRender(err));
  }, [handle, src]);

  const out = popIn ? exit(frame, durationInFrames - s(0.35), durationInFrames, easeIn) : {opacity: 1, translate: '0px 0px'};
  const scale = popIn ? interpolate(frame, [0, s(0.4)], [0.6, 1], {...clamp, easing: bounceSettle}) : 1;
  const fadeIn = popIn ? interpolate(frame, [0, 3], [0, 1], clamp) : 1;

  return (
    <AbsoluteFill style={{opacity: out.opacity, translate: out.translate}}>
      <div style={{position: 'absolute', left: x, top: y, width, height, scale, opacity: fadeIn}}>
        {data ? <Lottie animationData={data} loop={loop} playbackRate={speed} style={{width, height}} /> : null}
      </div>
    </AbsoluteFill>
  );
};
