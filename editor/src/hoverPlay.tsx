import React, {createContext, useContext, useState} from 'react';
import {Player, Thumbnail} from '@remotion/player';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {Text, textSchema} from '../../src/graphics/Text';
import {VideoFx} from '../../src/graphics/VideoFx';
import {Clip} from '../../src/effects/common';
import {FootageContext} from '../../src/footageLook';
import {LookContext, type FootageLook} from '../../src/lookContext';
import {CaptionsTrack} from '../../src/tracks/CaptionsTrack';
import {captionItemSchema, captionStyleSchema, graphicItemSchema, type CaptionItem, type VideoItem} from '../../src/schema';
import {DEMO, demoStill} from './demo';
import type {Props} from './types';

// Everything in the library that moves plays when you hover it (the user "for all elements in the
// library that move, I want to be able to see the animation by hovering on it"). The still stays underneath, a
// small player with the same code as the video plays on top while the mouse is on it.
// Inside the details panel of the full library a preview plays by itself, without hovering (phones have no hover,
// the user "on phone they should tap to see the animation").
export const AutoPlay = createContext(false);

export const HoverPlay: React.FC<{
  component: React.ComponentType<Record<string, unknown>>;
  inputProps: Record<string, unknown>;
  frames: number;
  width?: number;
  height?: number;
  className?: string;
  children?: React.ReactNode;
}> = ({component, inputProps, frames, width = 1080, height = 1920, className, children}) => {
  const auto = useContext(AutoPlay);
  const [hover, setOn] = useState(false);
  const on = auto || hover;
  return (
    <div className={`hover-play ${className ?? ''}`} onMouseEnter={() => setOn(true)} onMouseLeave={() => setOn(false)}>
      {children}
      {on ? (
        <Player
          component={component}
          inputProps={inputProps}
          durationInFrames={Math.max(2, frames)}
          compositionWidth={width}
          compositionHeight={height}
          fps={30}
          className="hover-player"
          style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}}
          autoPlay
          loop
          initiallyMuted
          controls={false}
          acknowledgeRemotionLicense
        />
      ) : null}
    </div>
  );
};

// A video effect (glitch, shake, light leak…) on the demo clip: the effects that move the footage itself go
// through the footage look, the others are drawn on top, exactly as on the timeline.
const demoVideo = [{id: 'demo', start: 0, duration: 999, props: {src: DEMO.src, zooms: []}}] as unknown as VideoItem[];
const FxSample: React.FC<Record<string, unknown>> = ({effect}) => {
  const item = graphicItemSchema.parse({id: 'fx', type: 'videoFx', start: 0, duration: 999, props: {effect, intensity: 70, speed: 1, fade: 0}});
  return (
    <FootageContext.Provider value={demoVideo}>
      <LookContext.Provider value={[item as FootageLook]}>
        <AbsoluteFill style={{background: '#000'}}>
          <Clip src={DEMO.src} trimStart={0.5} />
          <VideoFx {...(item.props as React.ComponentProps<typeof VideoFx>)} />
        </AbsoluteFill>
      </LookContext.Provider>
    </FootageContext.Provider>
  );
};
export const FxHover: React.FC<{effect: string; children?: React.ReactNode; className?: string}> = ({effect, children, className}) => (
  <HoverPlay component={FxSample} inputProps={{effect}} frames={90} className={className}>
    {children}
  </HoverPlay>
);

// A text with its In and Out animation, on the dark purple of the text tiles. The small frame (720 x 540) shows the
// text a bit bigger than on the video, so it reads in a tile.
const TextSample: React.FC<Record<string, unknown>> = ({p}) => (
  <AbsoluteFill style={{background: 'linear-gradient(160deg, #6b5a8e, #3a2f4a)'}}>
    <Text {...textSchema.parse(p)} />
  </AbsoluteFill>
);
export const TextHover: React.FC<{props: Props; children?: React.ReactNode; className?: string}> = ({props, children, className}) => (
  <HoverPlay component={TextSample} inputProps={{p: {width: 680, y: 270, animDuration: 0.35, ...props}}} frames={75} width={720} height={540} className={className}>
    {children}
  </HoverPlay>
);

// "this is how" spoken word by word in a caption look, on the demo still (tall cards) or the dark tile (wide ones).
const capWords = [
  ['this', 0, 0.45],
  ['is', 0.45, 0.8],
  ['how', 0.8, 1.7],
] as const;
const capItem = captionItemSchema.parse({
  id: 'cap',
  start: 0.1,
  duration: 1.7,
  props: {text: 'this is how', pop: ['how'], words: capWords.map(([text, at, until]) => ({text, at, until}))},
}) as CaptionItem;
const CaptionSample: React.FC<Record<string, unknown>> = ({style, still}) => {
  // A saved look can carry its own height on the video (bottom): the wide tiles put it in their middle instead.
  const parsed = captionStyleSchema.safeParse(still ? (style ?? {}) : {...(style as object), bottom: 150, free: true});
  return (
    <AbsoluteFill style={{background: 'linear-gradient(160deg, #6b5a8e, #3a2f4a)'}}>
      {still ? <Img src={staticFile(DEMO.stills[1])} style={{width: '100%', height: '100%', objectFit: 'cover'}} /> : null}
      {/* On the small tall cards the caption is drawn bigger than on a real video, around where it sits, so its look reads. */}
      <AbsoluteFill style={still ? {transform: 'scale(1.8)', transformOrigin: '50% 62%'} : undefined}>
        <CaptionsTrack items={[capItem]} style={parsed.success ? parsed.data : undefined} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
// The picture of a caption look on a tall card: the same drawing as the hover, at the moment "how" is spoken
// (it was a hand-made copy before and did not match the look, the user "captions are not all working properly").
export const CaptionStill: React.FC<{style: Props}> = ({style}) => (
  <Thumbnail
    component={CaptionSample}
    inputProps={{style, still: true}}
    compositionWidth={1080}
    compositionHeight={1920}
    durationInFrames={60}
    frameToDisplay={42}
    fps={30}
    style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}}
  />
);
export const CaptionHover: React.FC<{style: Props; tall?: boolean; children?: React.ReactNode; className?: string}> = ({style, tall, children, className}) => (
  <HoverPlay component={CaptionSample} inputProps={{style, still: !!tall}} frames={60} width={tall ? 1080 : 540} height={tall ? 1920 : 405} className={className}>
    {children}
  </HoverPlay>
);

// The slow zooms: the demo still moves closer, away, or in and out while hovered (CSS, like the full library).
export const ZoomHover: React.FC<{direction: string}> = ({direction}) => (
  <div className={`thumb lf-zoom lf-zoom-${direction === 'inOut' ? 'inout' : direction}`}>
    <img src={demoStill} alt="" />
  </div>
);
