import React from 'react';
import {AbsoluteFill, Easing, interpolate, random} from 'remotion';
import {bounceSettle, colors, easeIn, easeOut, fonts} from '../brand';
import {clamp} from '../anim';
import {Clip, Cut, EffectProps, Lines, Sparkle, Stage, Still, Window, useFace, useProgress} from './common';

// Batch 2 of reel effects (2026-10-24). Names from tenfoldmarc's reel "16 video effects claude can create"
//. Only "headline wall" and "doodle boil" were visible in the
// screenshots; the others are our interpretation of the name. All visuals are our own.

const inOut = Easing.bezier(0.65, 0, 0.35, 1);
const serif = '"DejaVu Serif", Georgia, serif';

// Jagged edge for torn paper, as a CSS polygon (deterministic).
const torn = (seed: string, n = 18) => {
  const top = Array.from({length: n + 1}).map((_, i) => `${(i / n) * 100}% ${random(`${seed}t${i}`) * 7}%`);
  const bottom = Array.from({length: n + 1}).map((_, i) => `${100 - (i / n) * 100}% ${93 + random(`${seed}b${i}`) * 7}%`);
  return `polygon(${[...top, ...bottom].join(', ')})`;
};

const Clipping: React.FC<{seed: string; label: string; text: string; hot?: string; width: number; size: number; style?: React.CSSProperties}> = ({seed, label, text, hot, width, size, style}) => {
  const parts = hot && text.includes(hot) ? text.split(hot) : [text];
  return (
    <div style={{position: 'absolute', width, padding: '34px 34px 40px', background: '#FBF8F2', clipPath: torn(seed), filter: `drop-shadow(0 10px 20px ${colors.ink}55)`, ...style}}>
      <div style={{fontFamily: fonts.ui, fontWeight: 700, fontSize: size * 0.28, letterSpacing: 2, color: `${colors.ink}99`, borderBottom: `2px solid ${colors.ink}55`, paddingBottom: 8, marginBottom: 12}}>{label}</div>
      <div style={{fontFamily: serif, fontWeight: 700, fontSize: size, lineHeight: 1.08, color: colors.ink}}>
        {parts.length > 1 ? (
          <>
            {parts[0]}
            <span style={{background: `linear-gradient(transparent 45%, ${colors.lightLilac} 45%)`}}>{hot}</span>
            {parts[1]}
          </>
        ) : (
          text
        )}
      </div>
    </div>
  );
};

// Headline wall: torn newspaper clippings about your topic pop up around you.
export const HeadlineWall: React.FC<EffectProps> = ({src, cutout, trimStart, text, label}) => {
  const {frame, fps, sec} = useProgress();
  const t = frame / fps;
  const pop = (at: number) => interpolate(frame, [sec(at), sec(at + 0.35)], [0, 1], {...clamp, easing: bounceSettle});
  const main = text || 'AI can now edit your videos';
  const hot = label || 'edit your videos';
  const behind = [
    {x: -40, y: 300, w: 420, r: -6, at: 0.1, l: 'TECH NEWS', s: 'I tried it for a week'},
    {x: 700, y: 260, w: 400, r: 5, at: 0.25, l: 'WEEKLY', s: 'video, edited by AI'},
    {x: 760, y: 900, w: 360, r: 7, at: 0.4, l: 'CREATORS', s: 'no editor needed?'},
  ];
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      {behind.map((b, i) => (
        <Clipping key={i} seed={`h${i}`} label={b.l} text={b.s} width={b.w} size={46} style={{left: b.x, top: b.y + Math.sin(t * 1.4 + i) * 6, transform: `rotate(${b.r}deg) scale(${pop(b.at)})`}} />
      ))}
      <Cut src={cutout} trimStart={trimStart} />
      <Clipping seed="main" label="DUDU NEWS / TODAY" text={main} hot={hot} width={760} size={78} style={{left: 220, top: 1180, transform: `rotate(-3deg) scale(${pop(0.8)})`}} />
    </AbsoluteFill>
  );
};

// Green screen: your room is swapped for a new background (a picture or the lilac stage), you stay in front.
export const GreenScreen: React.FC<EffectProps> = ({src, cutout, trimStart, images}) => {
  const {frame, sec} = useProgress();
  const r = interpolate(frame, [sec(0.4), sec(1.2)], [0, 2300], {...clamp, easing: inOut});
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      <AbsoluteFill style={{clipPath: `circle(${r}px at 540px 960px)`}}>
        {images[0] ? <Still src={images[0]} /> : <Stage />}
      </AbsoluteFill>
      <Cut src={cutout} trimStart={trimStart} />
    </AbsoluteFill>
  );
};

// Digital zoom: quick punch-in zooms on your face to stress a word (crop only, no filter).
export const DigitalZoom: React.FC<EffectProps> = ({src, trimStart, face}) => {
  const {frame, sec} = useProgress();
  const f = useFace(face, trimStart);
  const z = interpolate(frame, [sec(0.5), sec(0.62), sec(1.6), sec(1.7), sec(2.5), sec(2.6)], [1, 1.45, 1.45, 1.2, 1.2, 1], {...clamp, easing: easeOut});
  return (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      <AbsoluteFill style={{transform: `scale(${z})`, transformOrigin: `${f.x}px ${f.y}px`}}>
        <Clip src={src} trimStart={trimStart} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// Paper cut [our guess]: the shot tears apart like paper and the next shot is underneath.
export const PaperCut: React.FC<EffectProps> = ({src, trimStart, nextSrc, nextTrimStart}) => {
  const {frame, sec} = useProgress();
  const p = interpolate(frame, [sec(0.8), sec(1.8)], [0, 1], {...clamp, easing: Easing.bezier(0.5, 0, 0.75, 0)});
  const n = 16;
  const edge = Array.from({length: n + 1}).map((_, i) => ({x: (i / n) * 1080, y: 960 + (random(`pc${i}`) - 0.5) * 140}));
  const topPoly = `polygon(0 0, 1080px 0, ${edge.slice().reverse().map((e) => `${e.x}px ${e.y}px`).join(', ')})`;
  const botPoly = `polygon(${edge.map((e) => `${e.x}px ${e.y}px`).join(', ')}, 1080px 1920px, 0 1920px)`;
  const half = (poly: string, dy: number, rot: number) => (
    <AbsoluteFill style={{transform: `translateY(${dy}px) rotate(${rot}deg)`, transformOrigin: '50% 50%'}}>
      <AbsoluteFill style={{filter: `drop-shadow(0 14px 18px ${colors.ink}55)`}}>
        <AbsoluteFill style={{clipPath: poly}}>
          <Clip src={src} trimStart={trimStart} />
        </AbsoluteFill>
      </AbsoluteFill>
    </AbsoluteFill>
  );
  return (
    <AbsoluteFill>
      <Clip src={nextSrc || src} trimStart={nextTrimStart} />
      {p < 1 ? (
        <>
          {/* white paper fibres along the tear */}
          <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, transform: `translateY(${-p * 1300}px) rotate(${-p * 6}deg)`}}>
            <polyline points={edge.map((e) => `${e.x},${e.y}`).join(' ')} fill="none" stroke="#FBF8F2" strokeWidth={22} strokeLinejoin="round" />
          </svg>
          {half(topPoly, -p * 1300, -p * 6)}
          {half(botPoly, p * 1300, p * 5)}
        </>
      ) : null}
    </AbsoluteFill>
  );
};

// UI world [our guess]: you stand inside a giant app screen that slowly drifts past behind you.
export const UiWorld: React.FC<EffectProps> = ({src, cutout, trimStart}) => {
  const {frame, fps, sec} = useProgress();
  const t = frame / fps;
  const show = interpolate(frame, [sec(0.2), sec(0.8)], [0, 1], {...clamp, easing: easeOut});
  const pan = t * 40;
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      <AbsoluteFill style={{opacity: show, background: colors.veryLightLilac, transform: `scale(${1.2 - 0.2 * show})`}}>
        <div style={{position: 'absolute', left: -pan, top: 120, width: 1400}}>
          {/* sidebar + search + cards: a made-up app, not a real one */}
          <div style={{position: 'absolute', left: 40, top: 0, width: 240, height: 1600, borderRadius: 40, background: '#FFFFFF', border: `4px solid ${colors.lightLilac}`}}>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} style={{margin: '40px 30px 0', height: 40, borderRadius: 20, background: i === 1 ? colors.sunset : colors.lightLilac}} />
            ))}
          </div>
          <div style={{position: 'absolute', left: 320, top: 0, width: 1000, height: 110, borderRadius: 55, background: '#FFFFFF', border: `4px solid ${colors.lightLilac}`, display: 'flex', alignItems: 'center', paddingLeft: 40, gap: 20}}>
            <Sparkle size={50} />
            <div style={{fontFamily: fonts.ui, fontWeight: 700, fontSize: 40, color: `${colors.ink}88`}}>ask dudu.exe anything</div>
          </div>
          {Array.from({length: 6}).map((_, i) => (
            <Window key={i} title={['notes.md', 'plan', 'ideas', 'chart', 'reel', 'to do'][i]} width={470} height={360} style={{left: 320 + (i % 2) * 510, top: 170 + Math.floor(i / 2) * 420, boxShadow: 'none', borderColor: colors.lightLilac}}>
              <Lines n={4} />
            </Window>
          ))}
        </div>
      </AbsoluteFill>
      <Cut src={cutout} trimStart={trimStart} style={{opacity: show > 0 ? 1 : 0}} />
    </AbsoluteFill>
  );
};

// Doodle boil: chalky hand-drawn outlines trace around you and "boil" (wiggle like hand-drawn animation), plus doodles.
export const DoodleBoil: React.FC<EffectProps> = ({src, cutout, trimStart}) => {
  const {frame, sec} = useProgress();
  const boil = Math.floor(frame / 3); // new wobble every 3 frames, like hand-drawn animation at 10 fps
  const on = interpolate(frame, [sec(0.2), sec(0.6)], [0, 1], clamp);
  const outline = (id: string, grow: number, color: string, w: number) => (
    <filter id={id} x="-10%" y="-10%" width="120%" height="120%">
      <feMorphology in="SourceAlpha" operator="dilate" radius={grow + w} result="outer" />
      <feMorphology in="SourceAlpha" operator="dilate" radius={grow} result="inner" />
      <feComposite in="outer" in2="inner" operator="out" result="ring" />
      <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={2} seed={boil} result="n" />
      <feDisplacementMap in="ring" in2="n" scale={26} xChannelSelector="R" yChannelSelector="G" result="wob" />
      <feTurbulence type="fractalNoise" baseFrequency="0.9" seed={boil + 7} result="grain" />
      <feComposite in="wob" in2="grain" operator="arithmetic" k1={0} k2={1} k3={-0.35} k4={0} result="chalk" />
      <feFlood floodColor={color} />
      <feComposite in2="chalk" operator="in" />
    </filter>
  );
  const squiggle = (x: number, y: number, c: string, k: number) => {
    const j = (i: number) => (random(`q${boil}-${k}-${i}`) - 0.5) * 8;
    return <path d={`M${x} ${y} q 30 ${-40 + j(1)} 60 ${0 + j(2)} t 60 ${j(3)} t 60 ${j(4)}`} stroke={c} strokeWidth={12} strokeLinecap="round" fill="none" opacity={on} transform={`rotate(${-60 + k * 20} ${x} ${y})`} />;
  };
  const circle = (x: number, y: number, c: string, k: number) => (
    <ellipse cx={x + (random(`c${boil}${k}`) - 0.5) * 6} cy={y} rx={34 + random(`r${boil}${k}`) * 6} ry={30} stroke={c} strokeWidth={9} fill="none" strokeDasharray="190 30" opacity={on} />
  );
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      <svg width={0} height={0} style={{position: 'absolute'}}>
        {outline('boilA', 20, colors.lightLilac, 14)}
        {outline('boilB', 52, colors.sunset, 12)}
      </svg>
      <div style={{position: 'absolute', inset: 0, opacity: on, clipPath: `inset(${interpolate(on, [0, 1], [1920, 0])}px 0 0 0)`}}>
        <Cut src={cutout} trimStart={trimStart} style={{filter: 'url(#boilB)'}} />
        <Cut src={cutout} trimStart={trimStart} style={{filter: 'url(#boilA)'}} />
      </div>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        {squiggle(90, 860, colors.bubblegum, 0)}
        {squiggle(120, 900, colors.lilac, 1)}
        {squiggle(900, 820, colors.lilac, 2)}
        {squiggle(930, 860, colors.bubblegum, 3)}
        {circle(420, 1500, '#FFFFFF', 0)}
        {circle(610, 1560, colors.lilac, 1)}
      </svg>
    </AbsoluteFill>
  );
};

// Sticky text [our guess]: a label sticks next to your head and follows you as you move.
export const StickyText: React.FC<EffectProps> = ({src, trimStart, face, text}) => {
  const {frame, sec} = useProgress();
  const f = useFace(face, trimStart);
  const pop = interpolate(frame, [sec(0.2), sec(0.6)], [0, 1], {...clamp, easing: bounceSettle});
  const x = Math.min(800, f.x + f.w * 0.55);
  const y = f.y - f.w * 0.75;
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: pop}}>
        <path d={`M ${x + 40} ${y + 90} Q ${x + 10} ${y + 160} ${f.x + f.w * 0.3} ${f.y - f.w * 0.3}`} stroke="#FFFFFF" strokeWidth={8} fill="none" strokeLinecap="round" />
      </svg>
      <div style={{position: 'absolute', left: x, top: y, translate: '-20% 0', transform: `scale(${pop}) rotate(-4deg)`, transformOrigin: '0 100%', padding: '18px 34px', borderRadius: 999, background: colors.sunset, color: '#FFFFFF', fontFamily: fonts.ui, fontWeight: 800, fontSize: 52, whiteSpace: 'nowrap', boxShadow: `0 10px 30px ${colors.ink}44`}}>
        {text || 'me, 2 a.m.'}
      </div>
    </AbsoluteFill>
  );
};

// Comment bubble: a viewer-style comment card pops in, like replying to a comment.
export const CommentBubble: React.FC<EffectProps> = ({src, trimStart, text, label}) => {
  const {frame, d, sec} = useProgress();
  const pop = interpolate(frame, [sec(0.2), sec(0.6)], [0, 1], {...clamp, easing: bounceSettle});
  const out = interpolate(frame, [d - sec(0.3), d], [0, 1], {...clamp, easing: easeIn});
  const heart = interpolate(frame, [sec(1.2), sec(1.5)], [0, 1], {...clamp, easing: bounceSettle});
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      <div style={{position: 'absolute', left: 120, top: 330 - out * 300, width: 760, padding: '30px 34px', borderRadius: 34, background: '#FFFFFF', boxShadow: `0 20px 50px ${colors.ink}44`, transform: `scale(${pop}) rotate(-2deg)`, transformOrigin: '10% 100%', opacity: 1 - out, display: 'flex', gap: 24}}>
        <div style={{width: 84, height: 84, borderRadius: 42, background: colors.lightLilac, flexShrink: 0}} />
        <div style={{flex: 1}}>
          <div style={{fontFamily: fonts.ui, fontWeight: 700, fontSize: 28, color: `${colors.ink}88`}}>Reply to {label || '@curious.viewer'}</div>
          <div style={{fontFamily: fonts.ui, fontWeight: 700, fontSize: 46, lineHeight: 1.2, color: colors.ink, marginTop: 6}}>{text || 'wait, how did you make this?'}</div>
        </div>
        <svg viewBox="0 0 100 100" width={56} height={56} style={{alignSelf: 'center', transform: `scale(${0.8 + 0.4 * heart})`}}>
          <path d="M50 86 C10 58 6 30 26 20 C38 14 48 22 50 30 C52 22 62 14 74 20 C94 30 90 58 50 86Z" fill={heart > 0.5 ? colors.bubblegum : 'none'} stroke={colors.ink} strokeWidth={6} />
        </svg>
      </div>
    </AbsoluteFill>
  );
};

// Phone mockup: your video plays inside one phone that floats on the lilac stage.
export const PhoneMockup: React.FC<EffectProps> = ({src, trimStart}) => {
  const {frame, fps, sec} = useProgress();
  const t = frame / fps;
  const z = interpolate(frame, [0, sec(0.8)], [2.6, 1], {...clamp, easing: inOut});
  const W = 560;
  const H = 1140;
  const s = (H - 32) / 1920;
  return (
    <AbsoluteFill>
      <Stage />
      <div style={{position: 'absolute', left: 540 - W / 2, top: 360, width: W, height: H, borderRadius: 84, background: colors.ink, padding: 16, boxShadow: `0 40px 80px ${colors.ink}55`, transform: `scale(${z}) rotate(${Math.sin(t * 1.2) * 2}deg) translateY(${Math.sin(t * 1.6) * 10}px)`}}>
        <div style={{position: 'relative', width: W - 32, height: H - 32, borderRadius: 70, overflow: 'hidden'}}>
          <div style={{position: 'absolute', left: -(1080 * s - (W - 32)) / 2, top: 0, width: 1080, height: 1920, transform: `scale(${s})`, transformOrigin: '0 0'}}>
            <Clip src={src} trimStart={trimStart} />
          </div>
          <div style={{position: 'absolute', left: (W - 32) / 2 - 70, top: 20, width: 140, height: 38, borderRadius: 19, background: colors.ink}} />
        </div>
      </div>
    </AbsoluteFill>
  );
};
