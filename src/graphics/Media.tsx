import React from 'react';
import {Img, OffthreadVideo, staticFile, useVideoConfig} from 'remotion';

// Shows an image or a muted video from public/, picked by file extension.
// `transparent` keeps the alpha channel of a cut-out video (.webm VP9 with alpha).
export const Media: React.FC<{src: string; trimStart?: number; transparent?: boolean; style?: React.CSSProperties}> = ({src, trimStart = 0, transparent = false, style}) => {
  const {fps} = useVideoConfig();
  const isVideo = /\.(mp4|mov|webm)$/i.test(src);
  return isVideo ? (
    // OffthreadVideo respects objectFit (the @remotion/media Video did not fill the frame).
    <OffthreadVideo src={staticFile(src)} trimBefore={Math.round(trimStart * fps)} muted transparent={transparent} style={style} />
  ) : (
    <Img src={staticFile(src)} style={style} />
  );
};
