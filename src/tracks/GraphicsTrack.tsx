import React from 'react';
import {AbsoluteFill, Sequence, useCurrentFrame, useVideoConfig} from 'remotion';
import type {GraphicItem} from '../schema';
import {graphicComponents} from '../graphics/registry';
import {animCss, animLook, seedOf} from '../clipAnim';
import {ItemStartContext} from '../lookContext';

// In / Out / Combo animation around one graphic, centred on the graphic (its layout centre, or for a
// picture its own centre line).
const Animated: React.FC<{item: GraphicItem; children: React.ReactNode}> = ({item, children}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames, width, height} = useVideoConfig();
  const look = animLook(item.anim, frame, durationInFrames, fps, seedOf(item.id), width, height);
  if (!look) return <>{children}</>;
  const origin = item.layout ? {x: item.layout.ox, y: item.layout.oy} : item.type === 'picture' ? {x: width / 2, y: (item.props.y * height) / 1920} : {x: width / 2, y: height / 2};
  return (
    <AbsoluteFill style={animCss(look, origin)}>
      {children}
      {look.flash > 0 ? <AbsoluteFill style={{background: '#FFFFFF', opacity: look.flash * 0.8, mixBlendMode: 'screen'}} /> : null}
    </AbsoluteFill>
  );
};

// The graphics are drawn on a tall 1080 x 1920 page. In a wide video (YouTube, the user) that page is
// shrunk to the height of the video and centred, so nothing is cut off. Text keeps its size and is only moved to
// the same place. What covers the whole picture is left alone.
const coversAll = ['filter', 'videoFx', 'zoom', 'voiceZone', 'relight', 'transition', 'screenTransition'];
const FitToVideo: React.FC<{item: GraphicItem; children: React.ReactNode}> = ({item, children}) => {
  const {width, height} = useVideoConfig();
  if (height >= width || coversAll.includes(item.type)) return <>{children}</>;
  const k = height / 1920;
  if (item.type === 'text') return <AbsoluteFill style={{transform: `translate(${(width - 1080) / 2}px, ${item.props.y * (k - 1)}px)`}}>{children}</AbsoluteFill>;
  return <div style={{position: 'absolute', left: (width - 1080 * k) / 2, top: 0, width: 1080, height: 1920, transformOrigin: '0 0', transform: `scale(${k})`}}>{children}</div>;
};

// Each graphic sits in its own layer, tagged with its id so the editing page can find and drag it.
// A layout (set by moving or resizing on the editing page) moves and scales the whole graphic.
export const GraphicsTrack: React.FC<{items: GraphicItem[]}> = ({items}) => {
  const {fps} = useVideoConfig();
  return (
    <>
      {items.map((item) => {
        const Component = graphicComponents[item.type] as React.FC<typeof item.props>;
        const l = item.layout;
        const moved = l && (l.x !== 0 || l.y !== 0 || l.scale !== 1 || l.rotation !== 0);
        return (
          <Sequence key={item.id} name={`${item.type}: ${item.id}`} from={Math.round(item.start * fps)} durationInFrames={Math.round(item.duration * fps)} premountFor={fps}>
            <AbsoluteFill
              data-item-id={item.id}
              style={
                moved
                  ? {transformOrigin: `${l.ox}px ${l.oy}px`, transform: `translate(${l.x}px, ${l.y}px) rotate(${l.rotation}deg) scale(${l.scale})`}
                  : undefined
              }
            >
              <ItemStartContext.Provider value={item.start}>
                <Animated item={item}>
                  <FitToVideo item={item}>
                    <Component {...item.props} />
                  </FitToVideo>
                </Animated>
              </ItemStartContext.Provider>
            </AbsoluteFill>
          </Sequence>
        );
      })}
    </>
  );
};
