import React from 'react';
import {AbsoluteFill, Easing, interpolate, random} from 'remotion';
import {bounceSettle, colors, easeIn, easeOut, fonts} from '../brand';
import {clamp} from '../anim';
import {Clip, Cut, EffectProps, Stage, Still, useFace, useProgress} from './common';

const inOut = Easing.bezier(0.65, 0, 0.35, 1);

// 1 Grid Dive: a wall of tiles, the camera dives into the middle one, which is the live clip.
export const GridDive: React.FC<EffectProps> = ({src, trimStart, images}) => {
  const {frame, d, sec} = useProgress();
  const z = interpolate(frame, [sec(0.4), d - sec(0.5)], [0.2, 1], {...clamp, easing: inOut});
  const rot = interpolate(frame, [sec(0.4), d - sec(0.5)], [-8, 0], {...clamp, easing: inOut});
  const cols = 5;
  const rows = 5;
  const gap = 60;
  const tiles = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const centre = r === 2 && c === 2;
      const x = (c - 2) * (1080 + gap);
      const y = (r - 2) * (1920 + gap);
      const img = images[(r * cols + c) % Math.max(1, images.length)];
      tiles.push(
        <div key={`${r}-${c}`} style={{position: 'absolute', left: x, top: y, width: 1080, height: 1920, borderRadius: 60, overflow: 'hidden', background: (r + c) % 3 === 0 ? colors.lightLilac : '#FFFFFF'}}>
          {centre ? <Clip src={src} trimStart={trimStart} /> : img && (r + c) % 3 !== 0 ? <Still src={img} /> : null}
        </div>,
      );
    }
  return (
    <AbsoluteFill>
      <Stage grid={false} />
      <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, transform: `scale(${z}) rotate(${rot}deg)`, transformOrigin: '540px 960px'}}>{tiles}</div>
    </AbsoluteFill>
  );
};

// 2 Title Orbit: a title travels on a ring around the head; the back half passes behind the person.
export const TitleOrbit: React.FC<EffectProps> = ({src, cutout, trimStart, face, text}) => {
  const {frame, fps} = useProgress();
  const f = useFace(face, trimStart);
  const cx = f.x;
  const cy = f.y - f.w * 0.62;
  const rx = f.w * 0.85;
  const ry = f.w * 0.16;
  const grow = interpolate(frame, [0, 12], [0, 1], {...clamp, easing: bounceSettle});
  const letters = (text || 'TITLE ORBIT').toUpperCase().split('');
  const turn = (frame / fps) * 1.6;
  const placed = letters.map((ch, i) => {
    const a = turn + (i / letters.length) * Math.PI * 1.25;
    return {ch, x: cx + rx * grow * Math.cos(a), y: cy + ry * grow * Math.sin(a), front: Math.sin(a) > 0, s: 0.75 + 0.35 * Math.sin(a)};
  });
  const letter = (p: (typeof placed)[number], i: number) => (
    <div key={i} style={{position: 'absolute', left: p.x, top: p.y, translate: '-50% -50%', scale: p.s, fontFamily: fonts.ui, fontWeight: 800, fontSize: 64, color: colors.ink}}>
      {p.ch}
    </div>
  );
  const ring = (half: 'back' | 'front') => (
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
      <path
        d={`M ${cx - rx * grow} ${cy} A ${rx * grow} ${ry * grow} 0 0 ${half === 'front' ? 0 : 1} ${cx + rx * grow} ${cy}`}
        stroke={colors.sunset}
        strokeWidth={10}
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      {ring('back')}
      {placed.map((p, i) => (!p.front ? letter(p, i) : null))}
      <Cut src={cutout} trimStart={trimStart} />
      {ring('front')}
      {placed.map((p, i) => (p.front ? letter(p, i) : null))}
    </AbsoluteFill>
  );
};

// 3 Magnifying Lens: a round lens glides in and shows a 2x close-up of what is under it.
export const MagnifyingLens: React.FC<EffectProps> = ({src, trimStart, face}) => {
  const {frame, d, sec} = useProgress();
  const f = useFace(face, trimStart);
  const r = 210;
  const t = interpolate(frame, [sec(0.2), sec(1.3)], [0, 1], {...clamp, easing: easeOut});
  const lx = interpolate(t, [0, 1], [1250, f.x + 40]);
  const ly = interpolate(t, [0, 1], [1500, f.y - f.w * 0.05]);
  const out = interpolate(frame, [d - sec(0.35), d], [0, 1], {...clamp, easing: easeIn});
  const z = 2.1;
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      <div style={{position: 'absolute', left: lx - r, top: ly - r + out * 900, width: r * 2, height: r * 2}}>
        {/* handle */}
        <div style={{position: 'absolute', left: r * 1.62, top: r * 1.62, width: 70, height: 300, borderRadius: 35, background: colors.ink, transform: 'rotate(-45deg)', transformOrigin: '35px 0'}} />
        <div style={{position: 'absolute', inset: 0, borderRadius: '50%', overflow: 'hidden', border: `14px solid #FFFFFF`, boxShadow: `0 0 0 6px ${colors.ink}, 0 30px 60px ${colors.ink}55`}}>
          <div style={{position: 'absolute', left: -(lx - r) - 14, top: -(ly - r) - 14, width: 1080, height: 1920, transform: `scale(${z})`, transformOrigin: `${lx}px ${ly}px`}}>
            <Clip src={src} trimStart={trimStart} />
          </div>
          <div style={{position: 'absolute', inset: 0, borderRadius: '50%', background: 'radial-gradient(circle at 32% 28%, #FFFFFF77 0%, transparent 32%)'}} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

// 4 Portal: a glowing ring opens with spinning spiral lines, the clip shows through it, then the
// portal widens until the clip fills the screen (a way in to a new scene).
export const Portal: React.FC<EffectProps> = ({src, trimStart, face}) => {
  const {frame, fps, d, sec} = useProgress();
  const f = useFace(face, trimStart);
  const open = interpolate(frame, [0, sec(0.7)], [0, 330], {...clamp, easing: bounceSettle});
  const wide = interpolate(frame, [d - sec(0.9), d - sec(0.1)], [0, 1800], {...clamp, easing: easeIn});
  const r = open + wide;
  const spin = (frame / fps) * 220;
  return (
    <AbsoluteFill>
      <Stage />
      <AbsoluteFill style={{clipPath: `circle(${r}px at ${f.x}px ${f.y}px)`}}>
        <Clip src={src} trimStart={trimStart} />
      </AbsoluteFill>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: interpolate(wide, [0, 500], [1, 0], clamp)}}>
        <defs>
          <filter id="portalGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="14" />
          </filter>
        </defs>
        <circle cx={f.x} cy={f.y} r={r} stroke={colors.sunset} strokeWidth={30} fill="none" filter="url(#portalGlow)" />
        <circle cx={f.x} cy={f.y} r={r} stroke="#FFFFFF" strokeWidth={10} fill="none" />
        <g transform={`rotate(${spin} ${f.x} ${f.y})`} opacity={0.75}>
          {[0.55, 0.72, 0.88].map((k, i) => (
            <circle key={i} cx={f.x} cy={f.y} r={r * k} stroke={i === 1 ? colors.lilac : colors.lightLilac} strokeWidth={6} fill="none" strokeDasharray={`${r * k * 2.2} ${r * k * 1.2}`} strokeLinecap="round" />
          ))}
        </g>
      </svg>
    </AbsoluteFill>
  );
};

// 5 Clone Room: copies of the person (from the cut-out) pop in behind them, each a little later in time.
export const CloneRoom: React.FC<EffectProps> = ({src, cutout, trimStart}) => {
  const {frame, sec} = useProgress();
  const spots = [
    {x: -330, y: -260, s: 0.62},
    {x: 330, y: -280, s: 0.6},
    {x: -440, y: 60, s: 0.75},
    {x: 440, y: 40, s: 0.78},
    {x: -150, y: -420, s: 0.5},
    {x: 170, y: -440, s: 0.48},
  ];
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      {spots
        .slice()
        .sort((a, b) => a.s - b.s)
        .map((p, i) => {
          const at = sec(0.15 + i * 0.12);
          const pop = interpolate(frame, [at, at + sec(0.35)], [0, 1], {...clamp, easing: bounceSettle});
          return (
            <div key={i} style={{position: 'absolute', inset: 0, transform: `translate(${p.x}px, ${p.y}px) scale(${p.s * pop})`, transformOrigin: '540px 1300px', opacity: pop > 0 ? 1 : 0}}>
              <Cut src={cutout} trimStart={trimStart + 0.25 * (i + 1)} />
            </div>
          );
        })}
      <Cut src={cutout} trimStart={trimStart} />
    </AbsoluteFill>
  );
};

// 6 Infinite Zoom: a small framed copy of the video sits inside the video; the camera keeps diving into it.
export const InfiniteZoom: React.FC<EffectProps> = ({src, trimStart}) => {
  const {frame, d, sec} = useProgress();
  const s = 0.26;
  const o = {x: 720, y: 330}; // where the inset sits
  const c = {x: o.x / (1 - s), y: o.y / (1 - s)}; // the point that stays still while zooming
  const p = interpolate(frame, [sec(0.6), d], [0, 1.6], {...clamp, easing: Easing.bezier(0.45, 0, 0.55, 1)});
  const step = Math.floor(p);
  const z = Math.pow(1 / s, p - step);
  const level = (n: number): React.ReactNode => (
    <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, overflow: 'hidden', borderRadius: n === 0 ? 0 : 40}}>
      <Clip src={src} trimStart={trimStart} />
      {n < 3 ? (
        <div style={{position: 'absolute', left: o.x, top: o.y, width: 1080, height: 1920, transform: `scale(${s})`, transformOrigin: '0 0', outline: `18px solid #FFFFFF`, borderRadius: 40, boxShadow: `0 20px 60px ${colors.ink}66`}}>
          {level(n + 1)}
        </div>
      ) : null}
    </div>
  );
  return (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      <div style={{position: 'absolute', inset: 0, transform: `scale(${z})`, transformOrigin: `${c.x}px ${c.y}px`}}>{level(0)}</div>
    </AbsoluteFill>
  );
};

// 7 Cube Spin: the shot turns like a cube to show the next shot on its side.
export const CubeSpin: React.FC<EffectProps> = ({src, trimStart, nextSrc, nextTrimStart}) => {
  const {frame, d, sec} = useProgress();
  const a = interpolate(frame, [sec(0.6), d - sec(0.6)], [0, -90], {...clamp, easing: inOut});
  const shrink = 1 - 0.22 * Math.sin((Math.abs(a) / 90) * Math.PI);
  const face: React.CSSProperties = {position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, backfaceVisibility: 'hidden', overflow: 'hidden', borderRadius: 30 * (1 - shrink) * 4};
  return (
    <AbsoluteFill style={{perspective: 2600}}>
      <Stage />
      <div style={{position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transform: `scale(${shrink}) translateZ(-540px) rotateY(${a}deg)`}}>
        <div style={{...face, transform: 'translateZ(540px)'}}>
          <Clip src={src} trimStart={trimStart} />
        </div>
        <div style={{...face, transform: 'rotateY(90deg) translateZ(540px)'}}>
          <Clip src={nextSrc || src} trimStart={nextTrimStart} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

// 8 Liquid Glass: a frosted glass bar of icons slides up; a glass bubble hops from icon to icon.
export const LiquidGlass: React.FC<EffectProps> = ({src, trimStart}) => {
  const {frame, d, sec} = useProgress();
  const up = interpolate(frame, [0, sec(0.5)], [400, 0], {...clamp, easing: bounceSettle});
  const down = interpolate(frame, [d - sec(0.35), d], [0, 400], {...clamp, easing: easeIn});
  const hops = [0, 1, 2, 3, 1];
  const t = interpolate(frame, [sec(0.7), d - sec(0.5)], [0, hops.length - 1], clamp);
  const i = Math.floor(t);
  const k = Easing.bezier(0.34, 1.4, 0.64, 1)(Math.min(1, (t - i) * 2.2));
  const pos = hops[i] + (hops[Math.min(hops.length - 1, i + 1)] - hops[i]) * k;
  const w = 700;
  const slot = w / 4;
  const icons = [
    // home, search, play, person: simple generic shapes in Ink
    <path key="h" d="M20 48 L50 22 L80 48 V82 H20Z" />,
    <g key="s"><circle cx="45" cy="45" r="22" fill="none" stroke={colors.ink} strokeWidth="10" /><path d="M62 62 L82 82" stroke={colors.ink} strokeWidth="12" strokeLinecap="round" /></g>,
    <path key="p" d="M34 22 L80 50 L34 78Z" />,
    <g key="u"><circle cx="50" cy="36" r="16" /><path d="M20 84 C24 60 76 60 80 84Z" /></g>,
  ];
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      <div style={{position: 'absolute', left: (1080 - w) / 2, top: 1160 + up + down, width: w, height: 150, borderRadius: 75, background: '#FFFFFF38', backdropFilter: 'blur(22px) saturate(1.6)', border: '3px solid #FFFFFFAA', boxShadow: `inset 0 2px 0 #FFFFFF, 0 20px 50px ${colors.ink}33`}}>
        <div style={{position: 'absolute', top: 12, left: 12 + pos * slot, width: slot - 24, height: 126, borderRadius: 63, background: '#FFFFFF66', border: '3px solid #FFFFFFDD', backdropFilter: 'blur(6px) brightness(1.1)'}} />
        {icons.map((ic, n) => (
          <svg key={n} viewBox="0 0 100 100" width={70} height={70} style={{position: 'absolute', top: 40, left: n * slot + slot / 2 - 35}} fill={Math.round(pos) === n ? colors.sunset : colors.ink}>
            {ic}
          </svg>
        ))}
      </div>
    </AbsoluteFill>
  );
};

// 9 Screen in Screen: the camera pulls back and the video is playing on a laptop.
export const ScreenInScreen: React.FC<EffectProps> = ({src, trimStart}) => {
  const {frame, sec} = useProgress();
  const z = interpolate(frame, [sec(0.2), sec(1.3)], [3.1, 1], {...clamp, easing: inOut});
  const sw = 860;
  const sh = 560;
  const top = 560;
  return (
    <AbsoluteFill>
      <Stage />
      <div style={{position: 'absolute', inset: 0, transform: `scale(${z})`, transformOrigin: `540px ${top + sh / 2}px`}}>
        <div style={{position: 'absolute', left: (1080 - sw) / 2 - 24, top: top - 24, width: sw + 48, height: sh + 48, borderRadius: 34, background: colors.ink}} />
        <div style={{position: 'absolute', left: (1080 - sw) / 2, top, width: sw, height: sh, borderRadius: 12, overflow: 'hidden'}}>
          <div style={{position: 'absolute', left: 0, top: -(1920 * (sw / 1080) - sh) / 2, width: 1080, height: 1920, transform: `scale(${sw / 1080})`, transformOrigin: '0 0'}}>
            <Clip src={src} trimStart={trimStart} />
          </div>
        </div>
        {/* keyboard base */}
        <div style={{position: 'absolute', left: 60, top: top + sh + 24, width: 960, height: 46, borderRadius: '0 0 40px 40px', background: colors.lightLilac, border: `4px solid ${colors.ink}`}} />
        <div style={{position: 'absolute', left: 470, top: top + sh + 24, width: 140, height: 16, borderRadius: '0 0 12px 12px', background: colors.lilac}} />
      </div>
    </AbsoluteFill>
  );
};

// 10 Frame Break / 20 Head Pop Out: the clip sits in a frame and the head comes out over its top edge.
// `tilt` rotates the frame (Frame Break), 0 keeps it straight (Head Pop Out).
export const OutOfFrame: React.FC<EffectProps & {tilt: number; polaroid: boolean; cutAt: number; maxH: number}> = ({src, cutout, trimStart, face, tilt, polaroid, cutAt, maxH}) => {
  const {frame, sec} = useProgress();
  const f = useFace(face, trimStart);
  // The frame window shows the clip from just above the eyes downward.
  const winTop = Math.max(200, f.y + f.w * cutAt);
  const scale = 0.82;
  const drop = interpolate(frame, [0, sec(0.45)], [-1400, 0], {...clamp, easing: bounceSettle});
  const pop = interpolate(frame, [sec(0.6), sec(1.0)], [winTop, 0], {...clamp, easing: easeOut});
  const shake = frame > sec(0.6) && frame < sec(0.9) ? (random(`s${frame}`) - 0.5) * 14 : 0;
  const winH = Math.min(1920 - winTop - 60, maxH);
  const pad = polaroid ? 34 : 0;
  return (
    <AbsoluteFill>
      <Stage />
      <div style={{position: 'absolute', inset: 0, transform: `translate(${shake}px, ${drop + 860 - winTop}px) rotate(${tilt}deg) scale(${scale})`, transformOrigin: `540px ${winTop}px`}}>
        <div style={{position: 'absolute', left: 60 - pad, top: winTop - pad, width: 960 + pad * 2, height: winH + pad * (polaroid ? 4 : 2), background: '#FFFFFF', borderRadius: polaroid ? 10 : 56, boxShadow: `0 30px 70px ${colors.ink}44`}} />
        <div style={{position: 'absolute', left: 60, top: winTop, width: 960, height: winH, overflow: 'hidden', borderRadius: polaroid ? 4 : 48}}>
          <div style={{position: 'absolute', left: -60, top: -winTop}}>
            <Clip src={src} trimStart={trimStart} />
          </div>
        </div>
        {/* the head above the frame's top edge, from the cut-out */}
        <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, clipPath: `inset(${pop}px 60px ${1920 - winTop}px 60px)`}}>
          <Cut src={cutout} trimStart={trimStart} />
        </div>
      </div>
    </AbsoluteFill>
  );
};
