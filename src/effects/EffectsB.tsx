import React from 'react';
import {AbsoluteFill, Easing, interpolate, random} from 'remotion';
import {bounceSettle, colors, easeIn, easeOut, fonts} from '../brand';
import {clamp} from '../anim';
import {Clip, Cut, EffectProps, Lines, Pill, Sparkle, Stage, Still, Window, useFace, useProgress} from './common';

const inOut = Easing.bezier(0.65, 0, 0.35, 1);

// 11 Tile Tunnel: a 3D corridor of white tiles; the camera flies down it to the clip at the end.
export const TileTunnel: React.FC<EffectProps> = ({src, trimStart}) => {
  const {frame, d, sec} = useProgress();
  const L = 6000;
  const cam = interpolate(frame, [sec(0.3), d - sec(0.3)], [0, L], {...clamp, easing: inOut});
  const tiles: React.CSSProperties = {
    position: 'absolute',
    background: '#FFFFFF',
    backgroundImage: `linear-gradient(${colors.lightLilac} 6px, transparent 6px), linear-gradient(90deg, ${colors.lightLilac} 6px, transparent 6px)`,
    backgroundSize: '240px 240px',
  };
  return (
    <AbsoluteFill style={{perspective: 1000, background: colors.veryLightLilac, overflow: 'hidden'}}>
      <div style={{position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transform: `translateZ(${cam}px)`}}>
        <div style={{...tiles, left: 0, top: 0, width: L, height: 1920, transformOrigin: '0 0', transform: 'rotateY(90deg)'}} />
        <div style={{...tiles, left: 1080, top: 0, width: L, height: 1920, transformOrigin: '0 0', transform: 'rotateY(90deg)'}} />
        <div style={{...tiles, left: 0, top: 0, width: 1080, height: L, transformOrigin: '0 0', transform: 'rotateX(-90deg)'}} />
        <div style={{...tiles, left: 0, top: 1920, width: 1080, height: L, transformOrigin: '0 0', transform: 'rotateX(-90deg)'}} />
        <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, transform: `translateZ(${-L}px)`, overflow: 'hidden', boxShadow: `0 0 0 14px ${colors.lilac}`}}>
          <Clip src={src} trimStart={trimStart} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

// 12 Depth UI: app windows float at different depths around the person; one sits behind the head.
export const DepthUI: React.FC<EffectProps> = ({src, cutout, trimStart, text}) => {
  const {frame, fps, sec} = useProgress();
  const t = frame / fps;
  const pop = (at: number) => interpolate(frame, [sec(at), sec(at + 0.4)], [0, 1], {...clamp, easing: bounceSettle});
  const drift = (k: number) => `translate(${Math.sin(t * 1.3 + k) * 10}px, ${Math.cos(t * 1.1 + k) * 12}px)`;
  const bar = interpolate(frame, [sec(1.2), sec(2.4)], [0, 1], clamp);
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      {/* behind the head */}
      <Window title="dudu.exe" width={520} height={300} style={{left: 110, top: 300, transform: `${drift(0)} scale(${pop(0.1)}) rotate(-4deg)`}}>
        <div style={{margin: '22px 26px 0', padding: '10px 20px', borderRadius: 999, background: colors.sunset, color: '#FFFFFF', fontFamily: fonts.ui, fontWeight: 700, fontSize: 28, display: 'inline-block'}}>{text || 'make it pop'}</div>
        <Lines n={3} />
      </Window>
      <Cut src={cutout} trimStart={trimStart} />
      {/* in front */}
      <Window dark width={380} height={250} style={{left: 600, top: 470, transform: `${drift(2)} scale(${pop(0.35)}) rotate(5deg)`}}>
        {[0.7, 0.45, 0.85, 0.55].map((w, i) => (
          <div key={i} style={{margin: '18px 24px 0', height: 22, width: `${w * 100}%`, borderRadius: 6, background: i % 2 ? colors.lilac : colors.lightLilac}} />
        ))}
      </Window>
      <Window dark width={470} height={180} style={{left: 90, top: 1330, transform: `${drift(4)} scale(${pop(0.7)}) rotate(-3deg)`}}>
        <div style={{fontFamily: 'monospace', fontSize: 30, color: colors.veryLightLilac, padding: '16px 24px 8px'}}>$ render reel</div>
        <div style={{margin: '6px 24px', height: 16, borderRadius: 8, background: '#FFFFFF22'}}>
          <div style={{height: 16, borderRadius: 8, width: `${bar * 100}%`, background: colors.sunset}} />
        </div>
      </Window>
      <Pill text="Reel ready ✓" tone="sunset" style={{left: 560, top: 1420, transform: `${drift(6)} scale(${pop(2.4)}) rotate(4deg)`}} />
    </AbsoluteFill>
  );
};

// 13 Vertigo: a "dolly zoom": the person stays the same size while the tunnel behind rushes toward us.
export const Vertigo: React.FC<EffectProps> = ({cutout, trimStart}) => {
  const {frame, fps} = useProgress();
  const t = frame / fps;
  const vx = 540;
  const vy = 760;
  const rings = 14;
  const shift = (t * 0.9) % 1;
  const rects = Array.from({length: rings}).map((_, i) => {
    const depth = i + 1 - shift; // 0..rings
    const k = 1 / (depth * 0.35 + 0.08);
    const w = 160 * k;
    const h = 280 * k;
    return {x: vx - w / 2, y: vy - h / 2, w, h, o: Math.min(1, depth / 2)};
  });
  return (
    <AbsoluteFill>
      <Stage grid={false} />
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        {[
          [0, 0],
          [1080, 0],
          [0, 1920],
          [1080, 1920],
          [540, 0],
          [540, 1920],
          [0, 960],
          [1080, 960],
        ].map(([x, y], i) => (
          <line key={i} x1={x} y1={y} x2={vx} y2={vy} stroke={colors.lilac} strokeOpacity={0.7} strokeWidth={4} />
        ))}
        {rects.map((r, i) => (
          <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} rx={12} fill="none" stroke={colors.lilac} strokeOpacity={0.85 * r.o} strokeWidth={6} />
        ))}
        <rect x={vx - 70} y={vy - 120} width={140} height={240} rx={10} fill="#FFFFFF" stroke={colors.lightLilac} strokeWidth={4} />
      </svg>
      <Cut src={cutout} trimStart={trimStart} style={{transform: `scale(${0.82 + 0.03 * Math.sin(t)})`, transformOrigin: '540px 1920px'}} />
    </AbsoluteFill>
  );
};

// 14 Phone Fan: phones fan out from behind the main phone, which plays the clip.
export const PhoneFan: React.FC<EffectProps> = ({src, trimStart, images}) => {
  const {frame, sec} = useProgress();
  const spread = interpolate(frame, [sec(0.35), sec(1.0)], [0, 1], {...clamp, easing: bounceSettle});
  const rise = interpolate(frame, [0, sec(0.4)], [900, 0], {...clamp, easing: easeOut});
  const W = 420;
  const H = 860;
  const phone = (key: string, angle: number, content: React.ReactNode, front: boolean) => (
    <div key={key} style={{position: 'absolute', left: 540 - W / 2, top: 560 + rise, width: W, height: H, transformOrigin: '50% 115%', transform: `rotate(${angle}deg) translateY(${front ? 0 : 30}px)`, borderRadius: 64, background: colors.ink, padding: 14, boxShadow: `0 30px 60px ${colors.ink}44`}}>
      <div style={{position: 'relative', width: W - 28, height: H - 28, borderRadius: 52, overflow: 'hidden', background: '#FFFFFF'}}>
        {content}
        <div style={{position: 'absolute', left: (W - 28) / 2 - 55, top: 16, width: 110, height: 30, borderRadius: 15, background: colors.ink}} />
      </div>
    </div>
  );
  const sides = [-30, -15, 15, 30];
  const s = (H - 28) / 1920;
  return (
    <AbsoluteFill>
      <Stage />
      {sides.map((a, i) =>
        phone(
          `p${i}`,
          a * spread,
          images[i] ? <Still src={images[i]} style={{width: W - 28, height: H - 28}} /> : <Lines n={8} />,
          false,
        ),
      )}
      {phone(
        'main',
        0,
        <div style={{position: 'absolute', left: -(1080 * s - (W - 28)) / 2, top: 0, width: 1080, height: 1920, transform: `scale(${s})`, transformOrigin: '0 0'}}>
          <Clip src={src} trimStart={trimStart} />
        </div>,
        true,
      )}
    </AbsoluteFill>
  );
};

// 15 Shatter: the picture cracks, then breaks into flying pieces that reveal the next shot.
// Pieces use a still frame taken at the moment of the break (props.still).
export const Shatter: React.FC<EffectProps> = ({src, trimStart, nextSrc, nextTrimStart, still, face}) => {
  const {frame, fps, sec} = useProgress();
  const f = useFace(face, trimStart);
  const hit = sec(1.0);
  const cols = 4;
  const rows = 6;
  const pts: {x: number; y: number}[][] = [];
  for (let r = 0; r <= rows; r++) {
    pts.push([]);
    for (let c = 0; c <= cols; c++) {
      const edgeX = c === 0 || c === cols;
      const edgeY = r === 0 || r === rows;
      pts[r].push({
        x: (c / cols) * 1080 + (edgeX ? 0 : (random(`x${r}${c}`) - 0.5) * 180),
        y: (r / rows) * 1920 + (edgeY ? 0 : (random(`y${r}${c}`) - 0.5) * 220),
      });
    }
  }
  const tris: {x: number; y: number}[][] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const a = pts[r][c];
      const b = pts[r][c + 1];
      const cc = pts[r + 1][c + 1];
      const dd = pts[r + 1][c];
      if ((r + c) % 2) {
        tris.push([a, b, cc], [a, cc, dd]);
      } else {
        tris.push([a, b, dd], [b, cc, dd]);
      }
    }
  const broken = frame >= hit + sec(0.2);
  const t = Math.max(0, (frame - hit - sec(0.2)) / fps);
  const crack = interpolate(frame, [hit, hit + sec(0.2)], [0, 1], clamp);
  return (
    <AbsoluteFill>
      <Clip src={nextSrc || src} trimStart={nextTrimStart} />
      {!broken ? <Clip src={src} trimStart={trimStart} /> : null}
      {broken
        ? tris.map((tri, i) => {
            const cx = (tri[0].x + tri[1].x + tri[2].x) / 3;
            const cy = (tri[0].y + tri[1].y + tri[2].y) / 3;
            const dx = cx - f.x;
            const dy = cy - f.y;
            const len = Math.hypot(dx, dy) || 1;
            const v = 900 + random(`v${i}`) * 900;
            const x = (dx / len) * v * t;
            const y = (dy / len) * v * t + 2600 * t * t;
            const rot = (random(`r${i}`) - 0.5) * 720 * t;
            const poly = tri.map((p) => `${p.x}px ${p.y}px`).join(', ');
            return (
              <div key={i} style={{position: 'absolute', inset: 0, clipPath: `polygon(${poly})`, transform: `translate(${x}px, ${y}px) rotate(${rot}deg) scale(${1 - t * 0.3})`, transformOrigin: `${cx}px ${cy}px`}}>
                <Still src={still} />
              </div>
            );
          })
        : null}
      {crack > 0 && !broken ? (
        <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
          {tris.slice(0, 48).map((tri, i) => (
            <polygon key={i} points={tri.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#FFFFFF" strokeWidth={4} strokeOpacity={crack} />
          ))}
        </svg>
      ) : null}
    </AbsoluteFill>
  );
};

// 16 Spotlight: the room goes dark and a round light opens on the face and follows it.
export const Spotlight: React.FC<EffectProps> = ({src, trimStart, face}) => {
  const {frame, d, sec} = useProgress();
  const f = useFace(face, trimStart);
  const r = interpolate(frame, [sec(0.2), sec(0.8)], [0, f.w * 0.78], {...clamp, easing: bounceSettle});
  const off = interpolate(frame, [d - sec(0.4), d], [0, 1], clamp);
  const dark = interpolate(frame, [0, sec(0.2)], [0, 0.86], clamp) * (1 - off);
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      <AbsoluteFill style={{background: `radial-gradient(circle at ${f.x}px ${f.y}px, transparent ${r}px, rgba(69,39,133,${dark}) ${r + 90}px)`}} />
    </AbsoluteFill>
  );
};

// 17 Pull-Back Reveal: the camera pulls back to show the video inside a (made-up) editing app.
export const PullBackReveal: React.FC<EffectProps> = ({src, trimStart, label}) => {
  const {frame, fps, d, sec} = useProgress();
  const k = 0.52;
  const vw = 1080 * k;
  const vh = 1920 * k;
  const vx = (1080 - vw) / 2;
  const vy = 330;
  const z0 = 1 / k;
  const z = interpolate(frame, [sec(0.3), sec(1.4)], [z0, 1], {...clamp, easing: inOut});
  const play = interpolate(frame, [0, d], [0.18, 0.62], clamp);
  const cx = vx + vw / 2;
  const cy = vy + vh / 2;
  // keep the video centred on screen while zooming
  const tx = (540 - cx) * (z - 1) / (z0 - 1);
  const ty = (960 - cy) * (z - 1) / (z0 - 1);
  return (
    <AbsoluteFill style={{background: colors.veryLightLilac}}>
      <div style={{position: 'absolute', inset: 0, transform: `translate(${tx * z}px, ${ty * z}px) scale(${z})`, transformOrigin: `${cx}px ${cy}px`}}>
        <Window title="" width={980} height={1500} style={{left: 50, top: 250}}>
          <div style={{position: 'absolute', left: 0, right: 0, top: 6, textAlign: 'center', fontFamily: fonts.ui, fontWeight: 700, fontSize: 28, color: colors.ink}}>Reel edit</div>
          <div style={{position: 'absolute', right: 20, top: 8, padding: '4px 20px', borderRadius: 12, background: colors.sunset, color: '#FFFFFF', fontFamily: fonts.ui, fontWeight: 700, fontSize: 24}}>Export</div>
        </Window>
        <div style={{position: 'absolute', left: vx, top: vy, width: vw, height: vh, overflow: 'hidden', borderRadius: 16}}>
          <div style={{width: 1080, height: 1920, transform: `scale(${k})`, transformOrigin: '0 0', position: 'relative'}}>
            <Clip src={src} trimStart={trimStart} />
          </div>
        </div>
        {/* timeline */}
        <div style={{position: 'absolute', left: 80, top: vy + vh + 40, width: 920, height: 300}}>
          <div style={{fontFamily: fonts.ui, fontWeight: 700, fontSize: 26, color: colors.ink}}>▶ 00:{String(Math.floor(12 + frame / fps)).padStart(2, '0')}</div>
          {[0, 1].map((row) => (
            <div key={row} style={{position: 'absolute', top: 60 + row * 90, left: 0, right: 0, height: 70}}>
              {[0, 1, 2].map((n) => {
                const hot = row === 0 && n === 1;
                return (
                  <div key={n} style={{position: 'absolute', left: n * 310, width: 290, height: 70, borderRadius: 12, background: hot ? colors.sunset : row ? colors.lightLilac : '#FFFFFF', border: `3px solid ${hot ? colors.sunset : colors.lightLilac}`, color: hot ? '#FFFFFF' : colors.ink, fontFamily: fonts.ui, fontWeight: 700, fontSize: 24, padding: '18px 16px'}}>
                    {hot ? label || 'Pull-back' : ''}
                  </div>
                );
              })}
            </div>
          ))}
          <div style={{position: 'absolute', top: 250, left: 0, right: 0, height: 40, display: 'flex', gap: 6, alignItems: 'center'}}>
            {Array.from({length: 70}).map((_, i) => (
              <div key={i} style={{width: 7, height: 8 + random(`w${i}`) * 32, background: colors.lilac, borderRadius: 3}} />
            ))}
          </div>
          <div style={{position: 'absolute', top: 44, left: play * 920, width: 5, height: 260, background: colors.ink}} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

// 18 Ribbon Wrap [our interpretation, no demo seen]: two text ribbons wrap around the person,
// one behind the head and one across the front.
export const RibbonWrap: React.FC<EffectProps> = ({src, cutout, trimStart, face, text}) => {
  const {frame, fps, sec} = useProgress();
  const f = useFace(face, trimStart);
  const words = `${(text || 'AI EXPERIMENTS').toUpperCase()}  ✦  `.repeat(8);
  const wipe = (at: number) => interpolate(frame, [sec(at), sec(at + 0.5)], [0, 1], {...clamp, easing: easeOut});
  const scroll = (frame / fps) * 160;
  const band = (y: number, angle: number, bg: string, color: string, dir: number, w: number) => (
    <div style={{position: 'absolute', left: -300, top: y, width: 1680, height: 120, background: bg, transform: `rotate(${angle}deg) scaleX(${w})`, transformOrigin: dir > 0 ? '0 50%' : '100% 50%', overflow: 'hidden', boxShadow: `0 12px 30px ${colors.ink}33`}}>
      <div style={{whiteSpace: 'nowrap', fontFamily: fonts.ui, fontWeight: 800, fontSize: 62, lineHeight: '120px', color, transform: `translateX(${dir * scroll - 800}px)`}}>{words}</div>
    </div>
  );
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      {band(f.y - f.w * 0.75, -9, colors.lightLilac, colors.ink, -1, wipe(0.1))}
      <Cut src={cutout} trimStart={trimStart} />
      {band(f.y + f.w * 0.95, 8, colors.sunset, '#FFFFFF', 1, wipe(0.4))}
    </AbsoluteFill>
  );
};

// 19 Zoom-Through [our interpretation, no demo seen]: the camera rushes into the face and comes out in the next shot.
export const ZoomThrough: React.FC<EffectProps> = ({src, trimStart, nextSrc, nextTrimStart, face}) => {
  const {frame, sec} = useProgress();
  const f = useFace(face, trimStart);
  const a = sec(0.5);
  const b = sec(1.2);
  const zA = interpolate(frame, [a, b], [1, 9], {...clamp, easing: easeIn});
  const fadeA = interpolate(frame, [b - sec(0.25), b], [1, 0], clamp);
  const zB = interpolate(frame, [b - sec(0.25), b + sec(0.5)], [0.3, 1], {...clamp, easing: easeOut});
  const lines = interpolate(frame, [a, b - sec(0.1), b + sec(0.3)], [0, 1, 0], clamp);
  return (
    <AbsoluteFill style={{background: colors.ink}}>
      {frame >= b - sec(0.25) ? (
        <AbsoluteFill style={{transform: `scale(${zB})`}}>
          <Clip src={nextSrc || src} trimStart={nextTrimStart} />
        </AbsoluteFill>
      ) : null}
      {fadeA > 0 ? (
        <AbsoluteFill style={{transform: `scale(${zA})`, transformOrigin: `${f.x}px ${f.y}px`, opacity: fadeA}}>
          <Clip src={src} trimStart={trimStart} />
        </AbsoluteFill>
      ) : null}
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: lines}}>
        {Array.from({length: 28}).map((_, i) => {
          const ang = (i / 28) * Math.PI * 2 + random(`a${i}`) * 0.2;
          const r1 = 380 + random(`r${i}`) * 200;
          return <line key={i} x1={540 + Math.cos(ang) * r1} y1={960 + Math.sin(ang) * r1} x2={540 + Math.cos(ang) * 1400} y2={960 + Math.sin(ang) * 1400} stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" />;
        })}
      </svg>
    </AbsoluteFill>
  );
};

// Extra A (from the second reel, "/claude-beside-me"): an assistant window floats behind your head and says "Done."
export const AssistantBeside: React.FC<EffectProps> = ({src, cutout, trimStart, text, label}) => {
  const {frame, sec} = useProgress();
  const pop = (at: number) => interpolate(frame, [sec(at), sec(at + 0.4)], [0, 1], {...clamp, easing: bounceSettle});
  const lines = interpolate(frame, [sec(0.9), sec(1.6)], [0, 1], clamp);
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      <Window title={label || 'dudu.exe'} width={560} height={500} style={{left: 440, top: 260, transform: `scale(${pop(0.1)}) rotate(2deg)`, transformOrigin: '30% 100%'}}>
        <div style={{display: 'flex', justifyContent: 'flex-end', padding: '24px 24px 0'}}>
          <div style={{padding: '10px 22px', borderRadius: 18, background: colors.veryLightLilac, fontFamily: fonts.ui, fontWeight: 700, fontSize: 28, color: colors.ink}}>{text || '/make-it-pop'}</div>
        </div>
        <div style={{display: 'flex', alignItems: 'center', gap: 12, padding: '24px 26px 0', opacity: pop(0.6)}}>
          <Sparkle size={34} />
          <div style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: 32, color: colors.ink}}>Done.</div>
        </div>
        <Lines n={4} reveal={lines} />
      </Window>
      <Cut src={cutout} trimStart={trimStart} />
      <div style={{position: 'absolute', left: 820, top: 820, width: 130, height: 130, borderRadius: 32, background: '#FFFFFF', boxShadow: `0 16px 40px ${colors.ink}44`, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${pop(1.0)}) rotate(-6deg)`}}>
        <Sparkle size={80} />
      </div>
    </AbsoluteFill>
  );
};

// Extra B ("/typewriter-cut"): the background becomes a wall of big words typing in, one word boxed in orange.
export const TypewriterWall: React.FC<EffectProps> = ({cutout, trimStart, text, label}) => {
  const {frame, d} = useProgress();
  const body = text || 'this is what one prompt can do when you hand the boring parts of editing to an AI and keep the fun parts for yourself';
  const hot = (label || 'AI').toLowerCase();
  const words = (body + ' ' + body).split(' ');
  const shown = interpolate(frame, [0, d * 0.8], [0, words.length], clamp);
  return (
    <AbsoluteFill style={{background: colors.veryLightLilac}}>
      <div style={{position: 'absolute', left: 70, top: 200, width: 940, display: 'flex', flexWrap: 'wrap', columnGap: 26, rowGap: 10, fontFamily: fonts.ui, fontWeight: 700, fontSize: 80, lineHeight: '110px', color: colors.ink}}>
        {words.map((w, i) =>
          i < shown ? (
            <span key={i} style={w.toLowerCase().replace(/[^a-z]/g, '') === hot.replace(/[^a-z]/g, '') ? {background: colors.sunset, color: '#FFFFFF', padding: '0 18px', borderRadius: 10} : {opacity: 0.85}}>
              {w}
            </span>
          ) : null,
        )}
      </div>
      <Cut src={cutout} trimStart={trimStart} />
    </AbsoluteFill>
  );
};

// Extra C ("/reel-fan"): your past reel covers fan out behind you.
export const ReelFan: React.FC<EffectProps> = ({src, cutout, trimStart, images}) => {
  const {frame, fps, sec} = useProgress();
  const t = frame / fps;
  const spots = [
    {x: 60, y: 420, r: -10},
    {x: 300, y: 300, r: -3},
    {x: 560, y: 290, r: 4},
    {x: 800, y: 400, r: 10},
  ];
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      {spots.map((s, i) => {
        const p = interpolate(frame, [sec(0.15 + i * 0.12), sec(0.65 + i * 0.12)], [0, 1], {...clamp, easing: bounceSettle});
        const img = images[i % Math.max(1, images.length)];
        return (
          <div key={i} style={{position: 'absolute', left: 540 + (s.x - 540) * p - 110, top: 960 + (s.y - 960) * p + Math.sin(t * 1.5 + i) * 10, width: 220, height: 390, borderRadius: 18, overflow: 'hidden', background: '#FFFFFF', border: '6px solid #FFFFFF', boxShadow: `0 18px 40px ${colors.ink}44`, transform: `rotate(${s.r * p}deg) scale(${0.3 + 0.7 * p})`, opacity: p > 0 ? 1 : 0}}>
            {img ? <Still src={img} style={{width: 208, height: 378}} /> : null}
          </div>
        );
      })}
      <Cut src={cutout} trimStart={trimStart} />
    </AbsoluteFill>
  );
};

// Extra D ("/shutter-strike"): camera-flash snapshots of earlier moments snap onto the top of the video.
export const ShutterStrike: React.FC<EffectProps> = ({src, trimStart, images}) => {
  const {frame, sec} = useProgress();
  const shots = [
    {x: 70, y: 260, r: -7, at: 0.3},
    {x: 390, y: 220, r: 3, at: 0.75},
    {x: 710, y: 270, r: 8, at: 1.2},
  ];
  const flash = Math.max(...shots.map((s) => interpolate(frame, [sec(s.at), sec(s.at) + 2, sec(s.at) + 5], [0, 0.85, 0], clamp)));
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      {shots.map((s, i) => {
        const p = interpolate(frame, [sec(s.at), sec(s.at + 0.35)], [0, 1], {...clamp, easing: bounceSettle});
        return (
          <div key={i} style={{position: 'absolute', left: s.x, top: s.y, width: 300, height: 370, background: '#FFFFFF', padding: '16px 16px 60px', boxShadow: `0 16px 40px ${colors.ink}44`, transform: `rotate(${s.r}deg) scale(${p ? 1.5 - 0.5 * p : 0})`, opacity: p}}>
            <div style={{width: 268, height: 294, overflow: 'hidden', position: 'relative'}}>
              {images[i] ? <Still src={images[i]} style={{width: 268, height: 476, top: -60}} /> : null}
            </div>
          </div>
        );
      })}
      <AbsoluteFill style={{background: '#FFFFFF', opacity: flash}} />
    </AbsoluteFill>
  );
};

// Extra E ("/before-after"): a wipe swaps the room behind you for a new background, with Before / After labels.
export const BeforeAfter: React.FC<EffectProps> = ({src, cutout, trimStart}) => {
  const {frame, sec} = useProgress();
  const x = interpolate(frame, [sec(0.3), sec(1.1)], [1080, 540], {...clamp, easing: inOut});
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      <AbsoluteFill style={{clipPath: `inset(0 0 0 ${x}px)`}}>
        <Stage />
        <AbsoluteFill style={{backgroundImage: `linear-gradient(${colors.lightLilac} 2px, transparent 2px), linear-gradient(90deg, ${colors.lightLilac} 2px, transparent 2px)`, backgroundSize: '60px 60px'}} />
      </AbsoluteFill>
      <div style={{position: 'absolute', left: x - 3, top: 0, width: 6, height: 1920, background: '#FFFFFF'}} />
      <Cut src={cutout} trimStart={trimStart} />
      <Pill text="Before" style={{left: 150, top: 420, opacity: interpolate(frame, [sec(0.2), sec(0.4)], [0, 1], clamp)}} />
      <Pill text="After" tone="sunset" style={{left: 720, top: 420, opacity: interpolate(frame, [sec(1.0), sec(1.2)], [0, 1], clamp)}} />
    </AbsoluteFill>
  );
};
