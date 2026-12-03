import React, {useContext} from 'react';
import {Audio, Video as MediaVideo} from '@remotion/media';
import {AbsoluteFill, Img, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {colors, easeOut, fonts} from '../brand';
import {clamp} from '../anim';
import type {VideoItem, Zoom} from '../schema';
import {animCss, animLook, seedOf} from '../clipAnim';
import {AnimFx} from '../animFx';
import {LookContext, startsWithVideo} from '../lookContext';
import {combineGrades, gradeOf, isIdentity} from '../looks';
import {GradeSvg} from '../graphics/Filter';
import {footageFxCss, fxOnVideo, noFootageFx} from '../graphics/VideoFx';
import {zoomMoveScale} from '../graphics/Zoom';
import {maskCss} from '../mask';
import {KeySvg} from '../greenScreen';

// A picture on a video row (the user, feedback: "drag a picture in the video part of the timeline, to have
// pictures as standalone video parts"): drawn as a still that fills the frame like a clip, so zooms, filters,
// transitions and moves work on it the same way. Films go to the normal video player.
export const isPictureSrc = (src: string) => /\.(png|jpe?g|webp|gif|heic|avif)$/i.test(src);
const Video: React.FC<React.ComponentProps<typeof MediaVideo>> = (props) => {
  const src = String(props.src ?? '');
  if (!isPictureSrc(src)) return <MediaVideo {...props} />;
  const fit = (props as {objectFit?: React.CSSProperties['objectFit']}).objectFit ?? 'cover';
  return <Img src={src} style={{width: '100%', height: '100%', objectFit: fit, ...((props as {style?: React.CSSProperties}).style ?? {})}} />;
};

// Height of the horizontal band (16:9 on a 1080 px wide frame).
const BAND = 608;

// Scale of the footage at time t (seconds on the timeline) and the point it zooms on.
export const zoomAt = (t: number, zooms: Zoom[]) => {
  const z = zooms.find((zz) => t >= zz.start && t < zz.end);
  if (!z) return {scale: 1, x: 540, y: 760};
  if (!z.smooth) return {scale: z.scale, x: z.x, y: z.y};
  const glide = 0.2;
  const k = Math.min(
    interpolate(t, [z.start, z.start + glide], [0, 1], {...clamp, easing: easeOut}),
    interpolate(t, [z.end - glide, z.end], [1, 0], clamp),
  );
  return {scale: 1 + (z.scale - 1) * k, x: z.x, y: z.y};
};

// Frame presets around an "Over my video" box (design learning 3, 2026-11-08), in brand colours. `part` = what to
// draw: "back" goes behind the box (paper, page, window), "front" on top of it (the strip of tape).
type Box = {w: number; h: number; left: number; top: number};
const OverFrame: React.FC<{look: string; box: Box; part: 'back' | 'front'}> = ({look, box, part}) => {
  const ink = colors.darkPurple;
  const soft = `0 18px 40px ${ink}55`;
  if (look === 'taped')
    return part === 'back' ? (
      <div style={{position: 'absolute', left: box.left - 24, top: box.top - 24, width: box.w + 48, height: box.h + 96, background: colors.lilacMist, borderRadius: 6, boxShadow: soft}} />
    ) : (
      <div style={{position: 'absolute', left: box.left + box.w / 2 - 110, top: box.top - 54, width: 220, height: 60, background: `${colors.lilacNew}B8`, rotate: '-4deg', boxShadow: `0 4px 10px ${ink}22`}} />
    );
  if (look === 'notebook')
    return part === 'back' ? (
      <div
        style={{
          position: 'absolute',
          left: box.left - 44,
          top: box.top - 120,
          width: box.w + 88,
          height: box.h + 200,
          boxSizing: 'border-box',
          borderRadius: 18,
          border: `4px solid ${ink}`,
          boxShadow: soft,
          background: `linear-gradient(90deg, transparent 30px, ${colors.orange} 30px, ${colors.orange} 33px, transparent 33px), repeating-linear-gradient(180deg, ${colors.lilacMist} 0px, ${colors.lilacMist} 46px, ${colors.lightLilacNew} 46px, ${colors.lightLilacNew} 50px)`,
        }}
      >
        {/* spiral rings along the top */}
        <div style={{position: 'absolute', left: 50, right: 50, top: -22, display: 'flex', justifyContent: 'space-between'}}>
          {Array.from({length: Math.max(4, Math.round(box.w / 90))}, (_, i) => (
            <div key={i} style={{width: 22, height: 44, borderRadius: 11, border: `4px solid ${ink}`, background: colors.lightLilacNew}} />
          ))}
        </div>
      </div>
    ) : null;
  if (look === 'exe')
    return part === 'back' ? (
      <div style={{position: 'absolute', left: box.left - 6, top: box.top - 54, width: box.w + 12, height: box.h + 60, boxSizing: 'border-box', borderRadius: 26, border: `4px solid ${ink}`, background: colors.lilacMist, boxShadow: soft, overflow: 'hidden'}}>
        <div style={{height: 50, background: colors.lime, borderBottom: `4px solid ${ink}`, display: 'flex', alignItems: 'center', gap: 10, padding: '0 18px'}}>
          {[0, 1, 2].map((i) => (
            <div key={i} style={{width: 16, height: 16, borderRadius: 8, background: ink, opacity: 1 - i * 0.25}} />
          ))}
          <div style={{marginLeft: 12, fontFamily: fonts.ui, fontWeight: 800, fontSize: 26, color: ink}}>dudu.exe</div>
        </div>
      </div>
    ) : null;
  return null;
};

// Zoom cuts only move the footage. Graphics and captions are on other tracks and stay put.
// Colour changes only come from filters, lights and effects the user adds themselves (their rule, 2026-10-21;
// filters added 2026-10-24 at their request). The clip's In / Out / Combo animation moves the whole clip.
const ZoomedVideo: React.FC<{item: VideoItem; muted?: boolean; layered?: boolean}> = ({item, muted, layered}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames, width, height} = useVideoConfig();
  const looks = useContext(LookContext);
  const t = item.start + frame / fps;
  const {scale, x, y} = zoomAt(t, item.props.zooms);

  // Filters and video effects active now (their own frame counts from their start).
  const active = looks.filter((l) => t >= l.start && t < l.start + l.duration);
  const grades = active.flatMap((l) => {
    if (l.type !== 'filter') return [];
    const f = Math.max(1, Math.round(l.props.fade * fps));
    const lf = Math.round((t - l.start) * fps);
    const lt = Math.round(l.duration * fps);
    const fadeIn = startsWithVideo(l.start) ? 1 : interpolate(lf, [0, f], [0, 1], clamp);
    return [gradeOf(l.props, Math.min(fadeIn, interpolate(lt - lf, [0, f], [0, 1], clamp)))];
  });
  const grade = combineGrades(grades);
  const graded = grade && !isIdentity(grade);
  const fx = noFootageFx();
  for (const l of active) if (l.type === 'videoFx') fxOnVideo(fx, l.props, Math.round((t - l.start) * fps), Math.round(l.duration * fps), fps, 'fx', startsWithVideo(l.start), width, height);
  const fxCss = footageFxCss(fx);
  const gradeId = `grade-${item.id.replace(/[^\w-]/g, '')}`;
  const keyId = `key-${item.id.replace(/[^\w-]/g, '')}`;
  // The green screen is removed first, then their filters and effects apply to what is left.
  const filter = [item.props.key ? `url(#${keyId})` : '', graded ? `url(#${gradeId})` : '', ...fxCss.filter].filter(Boolean).join(' ');

  // Gradual zooms active now (the last one wins when two overlap).
  const zm = active.filter((l) => l.type === 'zoom').pop();
  const zmScale = zm?.type === 'zoom' ? zoomMoveScale(zm.props, t - zm.start, zm.duration) : 1;

  // Layout of the main video (F5): "horizontal" shows the clip in a 16:9 band, with a colour or a blurred copy around it.
  const wide = item.props.frame?.mode === 'horizontal' && height > width ? item.props.frame : null;
  // "Over my video": the clip shows whole in a see-through 16:9 box; the layers under it show around it.
  const over = item.props.frame?.mode === 'overlay' ? item.props.frame : null;
  const box = over ? {w: over.width, h: Math.round((over.width * 9) / 16), left: over.x - over.width / 2, top: over.y - Math.round((over.width * 9) / 32)} : null;
  const look = animLook(item.anim, frame, durationInFrames, fps, seedOf(item.id), width, height);
  const anim = animCss(look, box ? {x: over!.x, y: over!.y} : {x: width / 2, y: height / 2});
  // Black backing during an in/out animation. For a plain slide on a video layer that has another video layer
  // under it, the black travels with the clip so the layer below shows where the clip has not arrived yet
  // (Sort Me, 2026-11-02: slide into the split screen showed a black band).
  const back = !box && (look || (width > height && !item.props.key)) ? '#000' : undefined;
  const slideOnly = Boolean(layered && look && (look.tx || look.ty) && look.opacity === 1 && look.scale === 1 && !look.rotate && !look.rotateY && !look.skewX && !look.clip && !look.mask);
  const voice = item.props.voiceFx?.src;
  // Voice effect blocks over this clip: their changed voice plays there instead of the clip's own sound.
  const clipEnd = item.start + item.duration;
  const zones = looks.flatMap((l) => {
    if (l.type !== 'voiceZone' || !l.props.sources[item.props.src]) return [];
    const a = Math.max(l.start, item.start);
    const b = Math.min(l.start + l.duration, clipEnd);
    return b - a > 0.02 ? [{a, b, fade: l.props.fade, src: l.props.sources[item.props.src], id: l.id}] : [];
  });
  // 1 inside a block, 0 outside, with a short blend at its edges.
  const inZone = (z: (typeof zones)[number], tt: number) =>
    z.fade > 0 ? Math.min(interpolate(tt, [z.a, z.a + z.fade], [0, 1], clamp), interpolate(tt, [z.b - z.fade, z.b], [1, 0], clamp)) : tt >= z.a && tt < z.b ? 1 : 0;
  const ownVolume = (f: number) => {
    const tt = item.start + f / fps;
    return item.props.volume * (1 - Math.max(0, ...zones.map((z) => inZone(z, tt))));
  };
  // Over my video: blur the layers under the box (fades in and out with the clip), and the frame preset around it.
  const overLook = over && box ? (over.look ?? 'none') : 'none';
  const blurUnder = over && box && over.blurUnder ? Math.min(interpolate(frame, [0, fps * 0.3], [0, 1], clamp), interpolate(frame, [durationInFrames - fps * 0.3, durationInFrames], [1, 0], clamp)) : 0;
  return (
    <AbsoluteFill style={{background: slideOnly ? undefined : back, ...maskCss(item.props.mask, width, height)}}>
      {blurUnder > 0 ? <AbsoluteFill style={{backdropFilter: 'blur(36px)', WebkitBackdropFilter: 'blur(36px)', opacity: blurUnder} as React.CSSProperties} /> : null}
      <AbsoluteFill style={slideOnly ? {...anim, background: back} : anim}>
        {box && overLook !== 'none' ? <OverFrame look={overLook} box={box} part="back" /> : null}
        {item.props.key ? <KeySvg id={keyId} k={item.props.key} /> : null}
        {graded ? <GradeSvg id={gradeId} grade={grade} /> : null}
        <AbsoluteFill style={{transform: fxCss.transform, filter: filter || undefined, WebkitBoxReflect: fxCss.reflect, clipPath: fxCss.clip} as React.CSSProperties}>
          {wide ? (
            <AbsoluteFill style={{background: wide.background}}>
              {wide.blur ? (
                <AbsoluteFill style={{filter: 'blur(40px)', transform: 'scale(1.15)', opacity: 0.85}}>
                  <Video src={staticFile(item.props.src)} trimBefore={Math.round(item.props.trimStart * fps)} volume={0} muted playbackRate={item.props.speed} objectFit="cover" />
                </AbsoluteFill>
              ) : null}
            </AbsoluteFill>
          ) : null}
          <AbsoluteFill
            style={{
              ...(box
                ? {left: box.left, top: box.top, width: box.w, height: box.h, overflow: 'hidden', borderRadius: over!.radius}
                : wide
                  ? {top: wide.y - BAND / 2, height: BAND, overflow: 'hidden'}
                  : item.props.split
                    ? {transform: `translateY(${-item.props.split.shift}px)`}
                    : {}),
              // Mirror: only one half is drawn, the reflection draws the other half.
              clipPath: fxCss.innerClip,
            }}
          >
          <AbsoluteFill style={{transformOrigin: `${box ? x - box.left : x}px ${box ? y - box.top : wide ? y - (wide.y - BAND / 2) : y}px`, transform: `scale(${scale})`}}>
            <AbsoluteFill style={zm?.type === 'zoom' && zmScale !== 1 ? {transformOrigin: `${box ? zm.props.x - box.left : zm.props.x}px ${box ? zm.props.y - box.top : wide ? zm.props.y - (wide.y - BAND / 2) : zm.props.y}px`, transform: `scale(${zmScale})`} : undefined}>
            <Video
              src={staticFile(item.props.src)}
              trimBefore={Math.round(item.props.trimStart * fps)}
              volume={muted || voice ? 0 : zones.length ? ownVolume : item.props.volume}
              playbackRate={item.props.speed}
              objectFit={box ? 'contain' : height > width ? (item.props.frame ? 'cover' : undefined) : 'contain'}
              style={box || height <= width ? {width: '100%', height: '100%'} : undefined}
            />
            </AbsoluteFill>
          </AbsoluteFill>
          </AbsoluteFill>
        </AbsoluteFill>
        {box && overLook !== 'none' ? <OverFrame look={overLook} box={box} part="front" /> : null}
        {/* Split screen: one half is a plain panel (bottom by default, or top); graphics on the tracks above go on it. */}
        {item.props.split ? (
          <AbsoluteFill style={item.props.split.side === 'top' ? {height: item.props.split.top, background: item.props.split.panel} : {top: item.props.split.top, background: item.props.split.panel}} />
        ) : null}
        {look && look.flash > 0 ? <AbsoluteFill style={{background: '#FFFFFF', opacity: look.flash}} /> : null}
      </AbsoluteFill>
      {look?.fx ? <AnimFx fx={look.fx} /> : null}
      {voice ? <Audio src={staticFile(voice)} trimBefore={Math.round(item.props.trimStart * fps)} volume={muted ? 0 : item.props.volume} playbackRate={item.props.speed} /> : null}
      {!voice && !muted
        ? zones.map((z) => (
            // premountFor: the changed voice is loaded 1 s early. Without it the preview paused each time a voice
            // effect block started.
            <Sequence key={z.id} from={Math.round((z.a - item.start) * fps)} durationInFrames={Math.max(1, Math.round((z.b - z.a) * fps))} premountFor={fps}>
              <Audio
                src={staticFile(z.src)}
                trimBefore={Math.round((item.props.trimStart + (z.a - item.start) * item.props.speed) * fps)}
                volume={(f) => item.props.volume * inZone(z, z.a + f / fps)}
                playbackRate={item.props.speed}
              />
            </Sequence>
          ))
        : null}
    </AbsoluteFill>
  );
};

export const VideoTrack: React.FC<{items: VideoItem[]; muted?: boolean; layered?: boolean}> = ({items, muted, layered}) => {
  const {fps} = useVideoConfig();
  return (
    <>
      {items.map((item) => (
        // premountFor: the next piece of footage is loaded 1 s early. Without it the preview showed a white flash at
        // each cut while the new piece loaded.
        // The length is counted from the rounded end, so a clip always ends on the frame where the next one starts.
        // Rounding start and length apart left a one-frame hole at some cuts: a white page (2026-10-29, 01:02).
        <Sequence key={item.id} name={item.id} from={Math.round(item.start * fps)} durationInFrames={Math.max(1, Math.round((item.start + item.duration) * fps) - Math.round(item.start * fps))} premountFor={fps}>
          <ZoomedVideo item={item} muted={muted} layered={layered} />
        </Sequence>
      ))}
    </>
  );
};
