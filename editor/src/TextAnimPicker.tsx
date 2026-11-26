import React, {useState} from 'react';
import {Player} from '@remotion/player';
import {AbsoluteFill} from 'remotion';
import {Text, textAnimIn, textAnimLabels, textAnimLoop, textAnimOut, textSchema} from '../../src/graphics/Text';
import type {Props} from './types';

// Text animations as tiles (like CapCut's In / Out / Loop). Hovering a tile plays it with the
// text's own look, through the same code that renders the video.
const Sample: React.FC<{props: Props}> = ({props}) => (
  <AbsoluteFill style={{background: '#2c2239'}}>
    <Text {...textSchema.parse(props)} />
  </AbsoluteFill>
);

const Tile: React.FC<{name: string; on: boolean; onPick: () => void; sample: Props}> = ({name, on, onPick, sample}) => {
  const [hover, setHover] = useState(false);
  return (
    <div className={`tile clickable ta-tile${on ? ' on' : ''}`} onClick={onPick} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <div className="ta-thumb">
        {hover && name !== 'none' ? (
          <Player component={Sample} inputProps={{props: sample}} durationInFrames={60} compositionWidth={1080} compositionHeight={600} fps={30} style={{width: '100%', height: '100%'}} autoPlay loop controls={false} acknowledgeRemotionLicense />
        ) : (
          <span className="ta-static">{name === 'none' ? '⦸' : 'ABC'}</span>
        )}
      </div>
      <div className="tile-label">{textAnimLabels[name] ?? name}</div>
    </div>
  );
};

export const TextAnimPicker: React.FC<{p: Props; up: (fn: (p: Props) => void, key: string) => void}> = ({p, up}) => {
  const [part, setPart] = useState<'in' | 'out' | 'loop'>('in');
  const list: readonly string[] = part === 'in' ? textAnimIn : part === 'out' ? textAnimOut : textAnimLoop;
  const key = part === 'in' ? 'animIn' : part === 'out' ? 'animOut' : 'animLoop';
  const cur = p[key] ?? (part === 'in' ? 'pop' : part === 'out' ? 'fade' : 'none');
  // The sample shows only the animation being looked at, on the same style, in a 2 s loop.
  const sample = (name: string): Props => ({
    text: 'ABC123',
    style: {...(p.style ?? {}), size: 190, align: 'center'},
    width: 1000,
    y: 300,
    animDuration: p.animDuration ?? 0.35,
    animIn: part === 'in' ? name : 'none',
    animOut: part === 'out' ? name : 'none',
    animLoop: part === 'loop' ? name : 'none',
  });
  return (
    <div>
      <div className="seg wide">
        {(['in', 'out', 'loop'] as const).map((x) => (
          <button key={x} className={part === x ? 'on' : ''} onClick={() => setPart(x)}>
            {x === 'in' ? 'In' : x === 'out' ? 'Out' : 'Loop'}
          </button>
        ))}
      </div>
      <div className="tiles ta-grid">
        {list.map((name) => (
          <Tile key={name} name={name} on={cur === name} sample={sample(name)} onPick={() => up((x) => void (x[key] = name), key)} />
        ))}
      </div>
    </div>
  );
};
