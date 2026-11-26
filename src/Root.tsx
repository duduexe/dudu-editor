import React from 'react';
import {CalculateMetadataFunction, Composition} from 'remotion';
import timeline from '../timeline.json';
import {Timeline, timelineEnd, timelineSchema} from './schema';
import {TimelineComposition} from './Timeline';

// The video of the editor. timeline.json is a small example for Remotion Studio (`npm run studio`); the editor and the
// export pass each project's own timeline with --props, so the size, fps and length always come from that timeline.
const calculateMetadata: CalculateMetadataFunction<Timeline> = ({props}) => {
  const parsed = timelineSchema.parse(props);
  return {
    props: parsed,
    width: parsed.format.width,
    height: parsed.format.height,
    fps: parsed.format.fps,
    durationInFrames: Math.ceil(timelineEnd(parsed) * parsed.format.fps),
  };
};

export const RemotionRoot: React.FC = () => (
  <Composition
    id="Timeline"
    component={TimelineComposition}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={1}
    defaultProps={timeline as Timeline}
    calculateMetadata={calculateMetadata}
  />
);
