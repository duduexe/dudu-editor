import React, {createContext, useContext} from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {clamp} from './anim';
import type {VideoItem} from './schema';
import {ItemStartContext, LookContext, startsWithVideo} from './lookContext';
import {combineGrades, gradeOf, isIdentity} from './looks';
import {GradeOverlay, GradeSvg} from './graphics/Filter';
import {footageFxCss, fxOnVideo, noFootageFx, ramp} from './graphics/VideoFx';
import {zoomMoveScale} from './graphics/Zoom';
import {zoomAt} from './tracks/VideoTrack';

// the user "for all filter, effect, zoom and so on edits apply it to the original video even if
// there are animations". Copies of their footage inside animations (cut-outs of them, the video in a window)
// get the same filter, video effect and zoom as the footage at that moment; the animation itself keeps
// its own colours.
export const FootageContext = createContext<VideoItem[]>([]);

// Their footage: a clip of the video layer, or a cut-out of them (public/cutouts/).
export const isFootage = (src: string, videos: VideoItem[]) => src.startsWith('cutouts/') || videos.some((v) => v.props.src === src);

export const FootageLook: React.FC<{src: string; children: React.ReactNode}> = ({src, children}) => {
  const frame = useCurrentFrame();
  const {fps, width: W, height: H} = useVideoConfig();
  const looks = useContext(LookContext);
  const videos = useContext(FootageContext);
  const start = useContext(ItemStartContext);
  if (!isFootage(src, videos)) return <>{children}</>;
  const t = start + frame / fps;
  const active = looks.filter((l) => t >= l.start && t < l.start + l.duration);
  const grade = combineGrades(
    active.flatMap((l) => {
      if (l.type !== 'filter') return [];
      const f = Math.max(1, Math.round(l.props.fade * fps));
      const lf = Math.round((t - l.start) * fps);
      const lt = Math.round(l.duration * fps);
      const fadeIn = startsWithVideo(l.start) ? 1 : interpolate(lf, [0, f], [0, 1], clamp);
      return [gradeOf(l.props, Math.min(fadeIn, interpolate(lt - lf, [0, f], [0, 1], clamp)))];
    }),
  );
  const graded = grade && !isIdentity(grade);
  const fx = noFootageFx();
  for (const l of active) if (l.type === 'videoFx') fxOnVideo(fx, l.props, Math.round((t - l.start) * fps), Math.round(l.duration * fps), fps, 'fx', startsWithVideo(l.start), W, H);
  const fxCss = footageFxCss(fx);
  const id = `grade-copy-${src.replace(/[^\w-]/g, '')}`;
  const filter = [graded ? `url(#${id})` : '', ...fxCss.filter].filter(Boolean).join(' ');
  const clip = videos.find((v) => t >= v.start && t < v.start + v.duration);
  const {scale, x, y} = clip ? zoomAt(t, clip.props.zooms) : {scale: 1, x: 540, y: 760};
  const zm = active.filter((l) => l.type === 'zoom').pop();
  const zmScale = zm?.type === 'zoom' ? zoomMoveScale(zm.props, t - zm.start, zm.duration) : 1;
  // A full-frame copy (not a cut-out) covers the filter's and effects' darker corners drawn on the layers
  // below, so they are drawn again on top of it; otherwise the picture gets brighter during the animation.
  const vignetteFx = src.startsWith('cutouts/')
    ? 0
    : Math.max(0, ...active.map((l) => (l.type === 'videoFx' && l.props.effect === 'vignette' ? (l.props.intensity / 100) * ramp(Math.round((t - l.start) * fps), Math.round(l.duration * fps), l.props.fade, fps, startsWithVideo(l.start)) : 0)));
  const overlay = !src.startsWith('cutouts/') && graded ? <GradeOverlay grade={grade} frame={frame} /> : null;
  const extra = (
    <>
      {overlay}
      {vignetteFx > 0 ? <AbsoluteFill style={{pointerEvents: 'none', background: `radial-gradient(ellipse 72% 58% at 50% 46%, rgba(0,0,0,0) 38%, rgba(8,4,14,${0.9 * vignetteFx}) 100%)`}} /> : null}
    </>
  );
  if (!filter && !fxCss.transform && !fxCss.reflect && !fxCss.clip && scale === 1 && zmScale === 1) return overlay || vignetteFx > 0 ? <AbsoluteFill>{children}{extra}</AbsoluteFill> : <>{children}</>;
  return (
    <AbsoluteFill>
      {graded ? <GradeSvg id={id} grade={grade} /> : null}
      <AbsoluteFill style={{transform: fxCss.transform, filter: filter || undefined, WebkitBoxReflect: fxCss.reflect, clipPath: fxCss.clip} as React.CSSProperties}>
        <AbsoluteFill style={{transformOrigin: `${x}px ${y}px`, transform: `scale(${scale})`, clipPath: fxCss.innerClip}}>
          <AbsoluteFill style={zm?.type === 'zoom' && zmScale !== 1 ? {transformOrigin: `${zm.props.x}px ${zm.props.y}px`, transform: `scale(${zmScale})`} : undefined}>
            {children}
          </AbsoluteFill>
        </AbsoluteFill>
      </AbsoluteFill>
      {extra}
    </AbsoluteFill>
  );
};
