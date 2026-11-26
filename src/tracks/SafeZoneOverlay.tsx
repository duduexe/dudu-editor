import React from 'react';
import {AbsoluteFill} from 'remotion';
import {safeZones, type Platform} from '../brand';

// Draft check only (showSafeZones: true): the areas covered by the app's buttons and text.
// One app: see-through red. Both: TikTok in red,
// Instagram in blue, each with a dashed line around the free area.
const Zone: React.FC<{platform: Platform; color: string; fill: boolean; labelTop: number}> = ({platform, color, fill, labelTop}) => {
  const z = safeZones[platform];
  const shade = `${color}47`;
  const box = (style: React.CSSProperties) => (fill ? <div style={{position: 'absolute', background: shade, ...style}} /> : null);
  const edge = `4px dashed ${color}`;
  return (
    <AbsoluteFill>
      {box({left: 0, right: 0, top: 0, height: z.top})}
      {box({left: 0, right: 0, bottom: 0, height: z.bottom})}
      {box({left: 0, top: z.top, bottom: z.bottom, width: z.left})}
      {box({right: 0, top: z.top, height: z.stepY - z.top, width: z.right})}
      {box({right: 0, top: z.stepY, bottom: z.bottom, width: z.rightBelowStep})}
      <div style={{position: 'absolute', left: z.left, top: z.top, right: z.right, height: z.stepY - z.top, borderTop: edge, borderLeft: edge, borderRight: edge}} />
      <div style={{position: 'absolute', left: z.left, top: z.stepY, right: z.rightBelowStep, bottom: z.bottom, borderLeft: edge, borderRight: edge, borderBottom: edge}} />
      <div style={{position: 'absolute', right: z.right, top: z.stepY, width: z.rightBelowStep - z.right, borderTop: edge}} />
      <div style={{position: 'absolute', top: labelTop, left: z.left + 14, font: '700 34px Poppins', color}}>{platform === 'tiktok' ? 'TikTok' : platform === 'youtube' ? 'YouTube' : 'Instagram'} safe zone</div>
    </AbsoluteFill>
  );
};

export const SafeZoneOverlay: React.FC<{platform: Platform; both?: boolean}> = ({platform, both}) =>
  both ? (
    <AbsoluteFill>
      <Zone platform="tiktok" color="#FF2D2D" fill labelTop={safeZones.tiktok.top + 10} />
      <Zone platform="instagram" color="#2D7BFF" fill={false} labelTop={safeZones.instagram.top + 14} />
    </AbsoluteFill>
  ) : (
    <Zone platform={platform} color={platform === 'instagram' ? '#2D7BFF' : '#FF2D2D'} fill labelTop={safeZones[platform].top + 10} />
  );
