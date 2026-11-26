import React from 'react';
import {AbsoluteFill, Img, staticFile, useCurrentFrame} from 'remotion';
import {colors} from './brand';
import {loadFonts} from './fonts';
import type {Timeline} from './schema';
import {GraphicsTrack} from './tracks/GraphicsTrack';
import {VideoTrack} from './tracks/VideoTrack';
import {CaptionsTrack} from './tracks/CaptionsTrack';
import {AudioTrack, type SpeechRange} from './tracks/AudioTrack';
import {SafeZoneOverlay} from './tracks/SafeZoneOverlay';
import {LookContext, type FootageLook} from './lookContext';
import {FootageContext} from './footageLook';
import {ScreenWrap} from './graphics/ScreenTransition';

loadFonts();

// When the user is speaking, from the caption words. Used to lower music under their voice.
const speechRanges = (tracks: Timeline['tracks']): SpeechRange[] =>
  tracks.flatMap((tr) =>
    tr.kind !== 'captions' || tr.hidden
      ? []
      : tr.items.flatMap((c): SpeechRange[] =>
          c.props.words.length ? c.props.words.map((w): SpeechRange => [c.start + w.at, c.start + w.until]) : [[c.start, c.start + c.duration]],
        ),
  );

// Renders timeline.json. Track order = layer order (first track is at the bottom).
export const TimelineComposition: React.FC<Timeline> = ({tracks, transparent, platform, hideCaptions, showSafeZones, safeZonesBoth, coverFirstFrame}) => {
  const frame = useCurrentFrame();
  const speech = speechRanges(tracks);
  const looks = tracks.flatMap((tr) => (tr.kind === 'graphics' && !tr.hidden ? tr.items.filter((i): i is FootageLook => i.type === 'filter' || i.type === 'videoFx' || i.type === 'zoom' || i.type === 'voiceZone') : []));
  const videos = tracks.flatMap((tr) => (tr.kind === 'video' && !tr.hidden ? tr.items : []));
  // Screen transitions move the whole picture (video, animations, text, captions), not the safe zone guide.
  const screen = tracks.flatMap((tr) => (tr.kind === 'graphics' && !tr.hidden ? tr.items.flatMap((i) => (i.type === 'screenTransition' ? [i] : [])) : []));
  return (
    <LookContext.Provider value={looks}>
    <FootageContext.Provider value={videos}>
    <AbsoluteFill style={{background: transparent ? 'transparent' : colors.veryLightLilac}}>
      <ScreenWrap blocks={screen}>
      {tracks.map((track, ti) => {
        if (track.hidden) return null;
        if (track.kind === 'video') return <VideoTrack key={track.id} items={track.items} muted={track.muted} layered={tracks.slice(0, ti).some((tr) => tr.kind === 'video' && !tr.hidden && tr.items.length > 0)} />;
        if (track.kind === 'graphics') return <GraphicsTrack key={track.id} items={track.items} />;
        if (track.kind === 'captions') return hideCaptions ? null : <CaptionsTrack key={track.id} trackId={track.id} items={track.items} platform={platform} style={track.style} />;
        if (track.kind === 'audio') return track.muted ? null : <AudioTrack key={track.id} items={track.items} speech={speech} />;
        return null;
      })}
      </ScreenWrap>
      {showSafeZones ? <SafeZoneOverlay platform={platform} both={safeZonesBoth} /> : null}
      {/* Exports only: the cover on frame 0 (1/30 s), the frame Finder, Photos and the Files app use as the video picture. */}
      {coverFirstFrame && frame === 0 ? <Img src={staticFile(coverFirstFrame)} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover'}} /> : null}
    </AbsoluteFill>
    </FootageContext.Provider>
    </LookContext.Provider>
  );
};
