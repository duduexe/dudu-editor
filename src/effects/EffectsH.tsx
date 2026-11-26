import React from 'react';
import {AbsoluteFill, Easing, interpolate, random} from 'remotion';
import {bounceSettle, colors, easeIn, easeOut, fonts} from '../brand';
import {clamp, softShadow} from '../anim';
import {Clip, Cut, EffectProps, Sparkle, Stage, Still, useFace, useProgress} from './common';

// 2026-11-04: the "Idea only" rows of the animation library, built on the demo talking clip
// (media/influencer/261104_influencer_talking_clip_v01.mp4). Most of these names were only seen in other creators'
// lists, so what they do is our own guess from the name. Our own drawings, brand colours only (plus white).
// Times in `label` are seconds after the start of the item. Video animations draw their footage (src) and, where they
// stands in front of something, their cut-out (cutout). Graphics animations draw the footage only when src is set
// (in the library previews); dropped in a video they sit over the video layer.

const pop = (frame: number, a: number, b: number) => interpolate(frame, [a, b], [0, 1], {...clamp, easing: bounceSettle});
const ease = (frame: number, a: number, b: number, e: (t: number) => number = easeOut) => interpolate(frame, [a, b], [0, 1], {...clamp, easing: e});
const nums = (label: string, def: number[]) => {
  const parts = (label || '').split(',');
  return def.map((dv, i) => {
    const v = Number((parts[i] || '').trim());
    return (parts[i] || '').trim() !== '' && Number.isFinite(v) ? v : dv;
  });
};
const words = (text: string, def: string) => (text || def).split('|').map((s) => s.trim()).filter(Boolean);
const shadow = `0 18px 40px ${colors.darkPurple}55`;
const inOut = Easing.bezier(0.65, 0, 0.35, 1);
const useOut = (len = 0.3) => {
  const {frame, d, sec} = useProgress();
  return interpolate(frame, [d - sec(len), d], [1, 0], clamp);
};

// ---------- Chart grow (graphics) ----------
// A bar chart grows out of the bottom left: bars bounce up one after the other (the last one orange), their numbers
// count up, then an orange arrow draws over the tops and a "+N%" pill pops at its tip.
// label = bar values "12,19,27,43"; text = the word under the chart (default "views").
export const ChartGrow: React.FC<EffectProps> = ({src, trimStart, label, text}) => {
  const {frame, sec} = useProgress();
  const out = useOut();
  const vals = nums(label, [12, 19, 27, 43]);
  const max = Math.max(...vals, 1);
  const base = 1440;
  const x0 = 100;
  const bw = 80;
  const gap = 26;
  const tops = vals.map((v, i) => {
    const g = pop(frame, sec(0.1 + i * 0.22), sec(0.6 + i * 0.22));
    return {x: x0 + i * (bw + gap), h: (v / max) * 400 * g, g, v};
  });
  const arrow = ease(frame, sec(1.1), sec(1.7), inOut);
  const pts = tops.map((t) => [t.x + bw / 2, base - (t.v / max) * 400 - 46]);
  const len = pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
  const last = pts[pts.length - 1];
  const tip = pop(frame, sec(1.65), sec(2.05));
  const growth = Math.round(((vals[vals.length - 1] - vals[0]) / Math.max(1, vals[0])) * 100);
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      <div style={{position: 'absolute', inset: 0, opacity: out}}>
        <div style={{position: 'absolute', left: x0 - 30, top: base, width: vals.length * (bw + gap) + 30, height: 8, borderRadius: 4, background: colors.darkPurple, scale: `${ease(frame, 0, sec(0.3))} 1`, transformOrigin: 'left'}} />
        {tops.map((t, i) => (
          <React.Fragment key={i}>
            <div style={{position: 'absolute', left: t.x, top: base - t.h, width: bw, height: t.h, borderRadius: '22px 22px 0 0', background: i === vals.length - 1 ? colors.orange : colors.lilacNew, border: `5px solid ${colors.darkPurple}`, borderBottom: 'none', boxShadow: shadow}} />
            <div style={{position: 'absolute', left: t.x - 20, width: bw + 40, top: base - t.h - 64, textAlign: 'center', fontFamily: fonts.title, fontSize: 44, color: '#FFFFFF', textShadow: softShadow(), opacity: t.g > 0.05 ? 1 : 0}}>{Math.round(t.v * Math.min(1, t.g))}</div>
          </React.Fragment>
        ))}
        <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
          <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={colors.orange} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={len} strokeDashoffset={len * (1 - arrow)} style={{filter: `drop-shadow(0 4px 6px ${colors.darkPurple}66)`}} />
          {arrow > 0.97 ? <path d={`M${last[0] - 30} ${last[1] - 4} L${last[0] + 6} ${last[1] - 30} L${last[0] + 10} ${last[1] + 12}`} fill="none" stroke={colors.orange} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" /> : null}
        </svg>
        <div style={{position: 'absolute', left: last[0] - 40, top: last[1] - 130, scale: tip, padding: '12px 26px', borderRadius: 999, background: colors.lime, border: `4px solid ${colors.darkPurple}`, fontFamily: fonts.title, fontSize: 46, color: colors.darkPurple, boxShadow: shadow, whiteSpace: 'nowrap'}}>+{growth}%</div>
        <div style={{position: 'absolute', left: x0 - 30, top: base + 22, fontFamily: fonts.handwritten, fontSize: 64, color: '#FFFFFF', textShadow: softShadow(), opacity: ease(frame, sec(0.3), sec(0.6))}}>{text || 'views'}</div>
      </div>
    </AbsoluteFill>
  );
};

// ---------- Glass type (video) ----------
// One big word made of frosted glass: inside the letters their footage shows blurred and brighter, with a white rim
// and a shine that sweeps across. The word sits behind their head (cut-out in front). text = the word (default GLASS),
// label "y,size" (baseline and font size, default 640,280).
export const GlassType: React.FC<EffectProps> = ({src, cutout, trimStart, text, label}) => {
  const {frame, sec} = useProgress();
  const out = useOut();
  const word = (text || 'GLASS').toUpperCase();
  const [y, size0] = nums(label, [640, 280]);
  const size = Math.min(size0, Math.floor(1000 / (Math.max(1, word.length) * 0.74)));
  const id = `glasstype-${word.replace(/[^A-Z0-9]/g, '')}-${Math.round(y)}`;
  const g = pop(frame, 0, sec(0.55));
  const s = (0.7 + 0.3 * g) * (0.9 + 0.1 * out);
  const tf = `translate(540 ${y + (1 - g) * 120}) scale(${s}) translate(-540 ${-y})`;
  const shine = interpolate(frame, [sec(0.5), sec(1.4)], [-300, 1300], clamp);
  const t = <text x={540} y={y} textAnchor="middle" fontFamily={fonts.title} fontSize={size} transform={tf} letterSpacing={4}>{word}</text>;
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible', opacity: out}}>
        <defs>
          <clipPath id={id} clipPathUnits="userSpaceOnUse">{t}</clipPath>
        </defs>
        <g style={{filter: `blur(14px)`}} fill={`${colors.darkPurple}55`}>{React.cloneElement(t, {transform: `translate(0 18) ${tf}`})}</g>
      </svg>
      <div style={{position: 'absolute', inset: 0, clipPath: `url(#${id})`, opacity: out}}>
        <Clip src={src} trimStart={trimStart} style={{filter: 'blur(16px) brightness(1.3) saturate(1.15)', transform: 'scale(1.1)'}} />
        <div style={{position: 'absolute', inset: 0, background: `linear-gradient(170deg, #FFFFFF88 0%, ${colors.lilacNew}44 40%, #FFFFFF22 70%, ${colors.lilacNew}55 100%)`}} />
        <div style={{position: 'absolute', top: 0, bottom: 0, left: shine, width: 160, background: 'linear-gradient(90deg, transparent, #FFFFFFCC, transparent)', transform: 'skewX(-22deg)'}} />
      </div>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible', opacity: out}}>
        {React.cloneElement(t, {fill: 'none', stroke: '#FFFFFFDD', strokeWidth: 5})}
        {React.cloneElement(t, {fill: 'none', stroke: `${colors.lilacNew}AA`, strokeWidth: 2, transform: `translate(3 4) ${tf}`})}
      </svg>
      <Cut src={cutout} trimStart={trimStart} />
    </AbsoluteFill>
  );
};

// ---------- Orbit around (video) ----------
// Five little objects (orange sparkle, lilac planet, lime star, "AI" chip, small orange dot) circle around their head
// on a tilted ring; the back half passes behind them (cut-out), the front half in front. label "speed,size" (turns
// per second x 6, ring size compared to their face; default 2.2,1.45).
const OrbitThing: React.FC<{k: number; size: number}> = ({k, size}) => {
  if (k === 0) return <Sparkle size={size} color={colors.orange} />;
  if (k === 1)
    return (
      <svg width={size * 1.5} height={size} viewBox="0 0 150 100">
        <circle cx={75} cy={50} r={34} fill={colors.lilacNew} stroke={colors.darkPurple} strokeWidth={5} />
        <ellipse cx={75} cy={54} rx={68} ry={16} fill="none" stroke={colors.orange} strokeWidth={7} transform="rotate(-14 75 54)" />
      </svg>
    );
  if (k === 2)
    return (
      <svg width={size} height={size} viewBox="0 0 100 100">
        <path d="M50 6 L62 38 L96 40 L69 61 L79 94 L50 75 L21 94 L31 61 L4 40 L38 38 Z" fill={colors.lime} stroke={colors.darkPurple} strokeWidth={6} strokeLinejoin="round" />
      </svg>
    );
  if (k === 3)
    return <div style={{padding: `${size * 0.12}px ${size * 0.3}px`, borderRadius: 999, background: '#FFFFFF', border: `4px solid ${colors.darkPurple}`, fontFamily: fonts.title, fontSize: size * 0.45, color: colors.darkPurple}}>AI</div>;
  return <div style={{width: size * 0.5, height: size * 0.5, borderRadius: '50%', background: colors.orange, border: `4px solid ${colors.darkPurple}`}} />;
};
export const OrbitAround: React.FC<EffectProps> = ({src, cutout, trimStart, face, label}) => {
  const {frame, fps, sec} = useProgress();
  const out = useOut();
  const f = useFace(face, trimStart);
  const [speed, ring] = nums(label, [2.2, 1.45]);
  const open = pop(frame, 0, sec(0.6)) * out;
  const cx = f.x;
  const cy = f.y - f.w * 0.15;
  const rx = f.w * ring * open;
  const ry = f.w * 0.3 * open;
  const tilt = (-12 * Math.PI) / 180;
  const n = 5;
  const things = Array.from({length: n}, (_, i) => {
    const a = (frame / fps) * speed + (i * Math.PI * 2) / n;
    const ex = rx * Math.cos(a);
    const ey = ry * Math.sin(a);
    const depth = Math.sin(a);
    return {i, x: cx + ex * Math.cos(tilt) - ey * Math.sin(tilt), y: cy + ex * Math.sin(tilt) + ey * Math.cos(tilt), depth, s: 0.8 + 0.3 * depth};
  });
  const draw = (front: boolean) =>
    things
      .filter((t) => (t.depth >= 0) === front)
      .map((t) => (
        <div key={t.i} style={{position: 'absolute', left: t.x, top: t.y, translate: '-50% -50%', scale: t.s * open, opacity: front ? 1 : 0.85, filter: `drop-shadow(0 8px 12px ${colors.darkPurple}55)`}}>
          <OrbitThing k={t.i} size={130} />
        </div>
      ));
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <ellipse cx={cx} cy={cy} rx={Math.max(1, rx)} ry={Math.max(1, ry)} fill="none" stroke="#FFFFFFAA" strokeWidth={4} strokeDasharray="4 16" strokeLinecap="round" transform={`rotate(-12 ${cx} ${cy})`} />
      </svg>
      {draw(false)}
      <Cut src={cutout} trimStart={trimStart} />
      {draw(true)}
    </AbsoluteFill>
  );
};

// ---------- Cover story (video) ----------
// Their shot becomes a magazine cover: a flash, the page settles, a big masthead behind their head (cut-out in front),
// an issue line, cover lines that slide in on the left and a barcode. text "DUDU|The AI issue|5 tools that edit for
// you|My week with Claude" (masthead, then the lines).
export const CoverStory: React.FC<EffectProps> = ({src, cutout, trimStart, text, face}) => {
  const {frame, sec} = useProgress();
  const out = useOut();
  const f = useFace(face, trimStart);
  const [mast, ...lines] = words(text, 'DUDU|The AI issue|5 tools that edit for you|My week with Claude');
  const settle = ease(frame, 0, sec(0.6));
  const flash = interpolate(frame, [0, sec(0.25)], [1, 0], clamp);
  const mastY = Math.min(560, f.y - f.w * 0.35);
  const mastSize = Math.min(360, Math.floor(980 / (Math.max(1, mast.length) * 0.78)));
  const m = pop(frame, sec(0.15), sec(0.6));
  return (
    <AbsoluteFill style={{scale: 1.06 - 0.06 * settle}}>
      <Clip src={src} trimStart={trimStart} />
      <div style={{position: 'absolute', inset: 0, opacity: out}}>
        <div style={{position: 'absolute', left: 0, right: 0, top: mastY - mastSize * 0.82, textAlign: 'center', fontFamily: fonts.title, fontSize: mastSize, lineHeight: 1, color: colors.orange, WebkitTextStroke: `10px ${colors.darkPurple}`, paintOrder: 'stroke fill', letterSpacing: 6, scale: 0.85 + 0.15 * m, opacity: m}}>
          {mast}
        </div>
        <div style={{position: 'absolute', left: 80, right: 80, top: mastY + 14, display: 'flex', justifyContent: 'space-between', fontFamily: fonts.ui, fontWeight: 800, fontSize: 30, color: colors.darkPurple, opacity: ease(frame, sec(0.4), sec(0.7))}}>
          <span style={{background: colors.lilacMist, padding: '4px 14px', borderRadius: 8}}>NO 07</span>
          <span style={{background: colors.lilacMist, padding: '4px 14px', borderRadius: 8}}>NOVEMBER 2026</span>
        </div>
      </div>
      <Cut src={cutout} trimStart={trimStart} />
      <div style={{position: 'absolute', inset: 0, opacity: out}}>
        <div style={{position: 'absolute', inset: 22, border: '6px solid #FFFFFF', borderRadius: 6, boxShadow: `inset 0 0 0 2px ${colors.darkPurple}22`}} />
        {lines.map((l, i) => {
          const p = ease(frame, sec(0.55 + i * 0.18), sec(0.9 + i * 0.18));
          const first = i === 0;
          return (
            <div key={i} style={{position: 'absolute', left: 70, top: 900 + i * 150, maxWidth: 360, translate: `${(1 - p) * -260}px 0`, opacity: p}}>
              <div style={{display: 'inline', fontFamily: first ? fonts.title : fonts.ui, fontWeight: 800, fontSize: first ? 46 : 40, lineHeight: 1.25, color: first ? '#FFFFFF' : colors.darkPurple, background: first ? colors.orange : colors.lilacMist, padding: '4px 12px', boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone', borderRadius: 8}}>
                {first ? l.toUpperCase() : l}
              </div>
            </div>
          );
        })}
        <div style={{position: 'absolute', left: 70, top: 1400, width: 190, padding: 10, background: '#FFFFFF', borderRadius: 6, opacity: ease(frame, sec(1), sec(1.3)), boxShadow: shadow}}>
          <div style={{display: 'flex', gap: 3, height: 70}}>
            {Array.from({length: 26}, (_, i) => (
              <div key={i} style={{width: 2 + Math.floor(random(`bar${i}`) * 4), background: colors.darkPurple}} />
            ))}
          </div>
          <div style={{fontFamily: fonts.ui, fontSize: 18, color: colors.darkPurple, textAlign: 'center', marginTop: 4}}>0 26110 4</div>
        </div>
      </div>
      <AbsoluteFill style={{background: '#FFFFFF', opacity: flash}} />
    </AbsoluteFill>
  );
};

// ---------- Couch wall (video) ----------
// Things appear on the wall behind them (cut-out in front): three frames swing in on their nails and a neon "hello"
// sign on a dark board flickers on. images = pictures for the frames (empty = drawn brand art); text = the neon word.
const FrameArt: React.FC<{k: number}> = ({k}) =>
  k === 0 ? (
    <svg viewBox="0 0 100 120" width="100%" height="100%" preserveAspectRatio="none">
      <rect width={100} height={120} fill={colors.lilacMist} />
      <circle cx={68} cy={38} r={18} fill={colors.orange} />
      <path d="M0 90 Q25 62 50 84 T100 76 L100 120 L0 120 Z" fill={colors.lilacNew} />
    </svg>
  ) : k === 1 ? (
    <svg viewBox="0 0 100 100" width="100%" height="100%" preserveAspectRatio="none">
      <rect width={100} height={100} fill={colors.lime} />
      <path d="M50 14 C54 40 60 46 86 50 C60 54 54 60 50 86 C46 60 40 54 14 50 C40 46 46 40 50 14Z" fill={colors.darkPurple} />
    </svg>
  ) : (
    <svg viewBox="0 0 100 130" width="100%" height="100%" preserveAspectRatio="none">
      <rect width={100} height={130} fill={colors.darkPurple} />
      <path d="M20 100 L50 30 L80 100" fill="none" stroke={colors.lilacNew} strokeWidth={8} strokeLinejoin="round" />
      <circle cx={50} cy={30} r={8} fill={colors.orange} />
    </svg>
  );
export const CouchWall: React.FC<EffectProps> = ({src, cutout, trimStart, images, text}) => {
  const {frame, fps, sec} = useProgress();
  const out = useOut();
  const frames = [
    {x: 70, y: 300, w: 250, h: 300, at: 0.1, tilt: -4},
    {x: 760, y: 260, w: 220, h: 220, at: 0.35, tilt: 5},
    {x: 110, y: 700, w: 190, h: 240, at: 0.6, tilt: 3},
  ];
  const neonOn = frame >= sec(0.95) && !(frame >= sec(1.05) && frame < sec(1.12)) && !(frame >= sec(1.2) && frame < sec(1.24));
  const neon = text || 'hello';
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      <div style={{position: 'absolute', inset: 0, opacity: out}}>
        {frames.map((fr, i) => {
          const p = pop(frame, sec(fr.at), sec(fr.at + 0.5));
          const swing = Math.sin(((frame - sec(fr.at)) / fps) * 7) * 9 * Math.exp(-Math.max(0, (frame - sec(fr.at)) / fps) * 2.4);
          const img = images[i];
          return (
            <div key={i} style={{position: 'absolute', left: fr.x, top: fr.y - (1 - p) * 300, width: fr.w, height: fr.h, opacity: Math.min(1, p * 2), rotate: `${fr.tilt + (p > 0.02 ? swing : 0)}deg`, transformOrigin: '50% -30px'}}>
              <svg width={fr.w} height={60} style={{position: 'absolute', left: 0, top: -50, overflow: 'visible'}}>
                <path d={`M${fr.w * 0.18} 50 L${fr.w / 2} 14 L${fr.w * 0.82} 50`} fill="none" stroke={colors.darkPurple} strokeWidth={3} />
                <circle cx={fr.w / 2} cy={12} r={7} fill={colors.darkPurple} />
              </svg>
              <div style={{position: 'absolute', inset: 0, border: `14px solid ${i === 1 ? '#FFFFFF' : colors.darkPurple}`, borderRadius: 6, background: '#FFFFFF', overflow: 'hidden', boxShadow: `0 22px 40px ${colors.darkPurple}55`}}>
                {img ? <Still src={img} style={{width: '100%', height: '100%', objectFit: 'cover'}} /> : <FrameArt k={i} />}
              </div>
            </div>
          );
        })}
        <div
          style={{
            position: 'absolute',
            left: 700,
            top: 600,
            padding: '6px 34px 22px',
            borderRadius: 28,
            background: colors.darkPurple,
            boxShadow: `0 20px 40px ${colors.darkPurple}66`,
            fontFamily: fonts.handwritten,
            fontSize: 120,
            color: neonOn ? '#FFFFFF' : `${colors.lilacNew}66`,
            textShadow: neonOn ? `0 0 8px ${colors.orange}, 0 0 24px ${colors.orange}, 0 0 48px ${colors.orange}AA` : 'none',
            rotate: '-5deg',
            scale: pop(frame, sec(0.75), sec(1.1)),
          }}
        >
          {neon}
        </div>
      </div>
      <Cut src={cutout} trimStart={trimStart} />
    </AbsoluteFill>
  );
};

// ---------- Flash effect (graphics) ----------
// A camera viewfinder (four corners and an orange REC dot) with white flashes and a lilac light leak at the
// times in label (seconds, default "0.15,1.4").
// HUD option (design learning 11, 2026-11-08): the word "hud" in label keeps the viewfinder on with no flash
// (add times to flash too, "hud,1.2"), plus a running REC time, the format (9:16) and the frame rate. The word
// "track" adds a box with corner marks that follows their face (needs the face positions, face prop).
export const FlashEffect: React.FC<EffectProps> = ({src, trimStart, label, face}) => {
  const {frame, fps, sec} = useProgress();
  const out = useOut(0.25);
  const parts = (label || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
  const hud = parts.includes('hud');
  const track = parts.includes('track');
  const given = parts.filter((x) => x !== '' && Number.isFinite(Number(x))).map(Number);
  // No times at all: the old default (two flashes), except in HUD mode where no time means no flash.
  const times = given.length || hud || track ? given : [0.15, 1.4];
  const flash = Math.max(0, ...times.map((t) => interpolate(frame, [sec(t), sec(t) + 2, sec(t + 0.4)], [0, 1, 0], clamp)));
  const leak = Math.max(0, ...times.map((t) => interpolate(frame, [sec(t), sec(t + 0.15), sec(t + 0.9)], [0, 0.85, 0], clamp)));
  const corners = ease(frame, 0, sec(0.3));
  const fb = useFace(face, trimStart);
  const secs = Math.floor(frame / fps);
  const recTime = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
  const c = (l: boolean, t: boolean): React.CSSProperties => ({
    position: 'absolute',
    [l ? 'left' : 'right']: 70 + (1 - corners) * 40,
    [t ? 'top' : 'bottom']: 250 + (1 - corners) * 40,
    width: 110,
    height: 110,
    borderColor: '#FFFFFF',
    borderStyle: 'solid',
    borderWidth: `${t ? 8 : 0}px ${l ? 0 : 8}px ${t ? 0 : 8}px ${l ? 8 : 0}px`,
    borderRadius: 10,
    filter: `drop-shadow(0 2px 4px ${colors.darkPurple}88)`,
  });
  // Smaller corner marks for the face box, at the box's own corners.
  const faceCorner = (l: boolean, t: boolean): React.CSSProperties => ({
    position: 'absolute',
    [l ? 'left' : 'right']: 0,
    [t ? 'top' : 'bottom']: 0,
    width: 60,
    height: 60,
    borderColor: '#FFFFFF',
    borderStyle: 'solid',
    borderWidth: `${t ? 6 : 0}px ${l ? 0 : 6}px ${t ? 0 : 6}px ${l ? 6 : 0}px`,
    borderRadius: 8,
    filter: `drop-shadow(0 2px 4px ${colors.darkPurple}88)`,
  });
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      <div style={{position: 'absolute', inset: 0, opacity: out * corners}}>
        <div style={c(true, true)} />
        <div style={c(false, true)} />
        <div style={c(true, false)} />
        <div style={c(false, false)} />
        <div style={{position: 'absolute', left: 110, top: 290, display: 'flex', alignItems: 'center', gap: 12, fontFamily: fonts.ui, fontWeight: 800, fontSize: 34, color: '#FFFFFF', textShadow: softShadow()}}>
          <div style={{width: 22, height: 22, borderRadius: 11, background: colors.orange, opacity: Math.floor(frame / (fps * 0.5)) % 2 ? 0.3 : 1}} />
          REC
          {hud ? <span style={{marginLeft: 8, fontVariantNumeric: 'tabular-nums'}}>{recTime}</span> : null}
        </div>
        {hud ? (
          <div style={{position: 'absolute', right: 110, top: 290, display: 'flex', gap: 14, fontFamily: fonts.ui, fontWeight: 800, fontSize: 30, color: '#FFFFFF', textShadow: softShadow()}}>
            <span style={{padding: '2px 12px', border: '3px solid #FFFFFF', borderRadius: 8}}>9:16</span>
            <span style={{padding: '2px 12px', border: '3px solid #FFFFFF', borderRadius: 8}}>{Math.round(fps)} FPS</span>
          </div>
        ) : null}
      </div>
      {track && face.length ? (
        // Face box: four white corner marks around their face and a small orange tag, following the face positions.
        <div style={{position: 'absolute', left: fb.x - fb.w * 0.6, top: fb.y - fb.w * 0.72, width: fb.w * 1.2, height: fb.w * 1.44, opacity: out * corners}}>
          {(
            [
              [true, true],
              [false, true],
              [true, false],
              [false, false],
            ] as const
          ).map(([l, tp], i) => (
            <div key={i} style={faceCorner(l, tp)} />
          ))}
          <div style={{position: 'absolute', left: 0, top: -50, padding: '2px 12px', borderRadius: 8, background: colors.orange, fontFamily: fonts.ui, fontWeight: 800, fontSize: 24, color: '#FFFFFF'}}>TRACKING</div>
        </div>
      ) : null}
      <AbsoluteFill style={{background: `radial-gradient(circle at 92% 12%, ${colors.orange}CC, transparent 45%), radial-gradient(circle at 5% 88%, ${colors.lilacNew}DD, transparent 50%)`, opacity: leak, mixBlendMode: 'screen'}} />
      <AbsoluteFill style={{background: '#FFFFFF', opacity: flash}} />
    </AbsoluteFill>
  );
};

// ---------- Float (video, "make yourself float") ----------
// Their room melts into a lilac sky with drifting clouds, they lifts off and bobs in the air (a bank of clouds in front
// hides where their cut-out ends), sparkles twinkle; at the end they comes back down into their room. Needs the cut-out.
// label "lift" (px, default 240).
const Cloud: React.FC<{x: number; y: number; s: number; o?: number}> = ({x, y, s, o = 1}) => (
  <svg width={360 * s} height={170 * s} viewBox="0 0 360 170" style={{position: 'absolute', left: x, top: y, opacity: o, overflow: 'visible'}}>
    <path d="M40 150 C0 150 0 95 45 92 C40 45 105 30 130 65 C150 10 240 10 250 70 C300 50 350 90 320 130 C350 150 320 165 300 160 Z" fill="#FFFFFF" />
    <path d="M60 150 C120 140 250 140 305 150" stroke={colors.lilacNew} strokeWidth={10} strokeLinecap="round" fill="none" opacity={0.6} />
  </svg>
);
export const FloatUp: React.FC<EffectProps> = ({src, cutout, trimStart, label}) => {
  const {frame, fps, d, sec} = useProgress();
  const [lift] = nums(label, [240]);
  const sky = ease(frame, 0, sec(0.45)) * interpolate(frame, [d - sec(0.45), d], [1, 0], clamp);
  const up = ease(frame, sec(0.25), sec(1.2), inOut) * interpolate(frame, [d - sec(0.55), d - sec(0.05)], [1, 0], {...clamp, easing: inOut});
  const t = frame / fps;
  const bob = Math.sin(t * 3.2) * 18 * up;
  const sway = Math.sin(t * 1.7) * 2 * up;
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      <AbsoluteFill style={{opacity: sky, background: `linear-gradient(180deg, ${colors.lilacMist} 0%, ${colors.lightLilacNew} 45%, ${colors.lilacNew} 100%)`}}>
        <Cloud x={-80 + t * 30} y={300} s={1.2} o={0.9} />
        <Cloud x={700 - t * 24} y={520} s={0.9} o={0.8} />
        <Cloud x={420 + t * 18} y={180} s={0.6} o={0.7} />
      </AbsoluteFill>
      {cutout ? (
        <div style={{position: 'absolute', inset: 0, translate: `0 ${-lift * up + bob}px`, rotate: `${sway}deg`}}>
          <Cut src={cutout} trimStart={trimStart} />
        </div>
      ) : null}
      <div style={{position: 'absolute', inset: 0, opacity: sky}}>
        {[0, 1, 2, 3, 4].map((i) => (
          <Cloud key={i} x={-180 + i * 260 + Math.sin(t + i) * 14} y={1560 + (i % 2) * 70 + (1 - sky) * 300} s={1.3} />
        ))}
        {[0, 1, 2].map((i) => {
          const tw = 0.6 + 0.4 * Math.sin(t * 5 + i * 2);
          return (
            <div key={i} style={{position: 'absolute', left: [150, 860, 230][i], top: [520, 760, 1100][i], scale: tw * up}}>
              <Sparkle size={[70, 54, 44][i]} color={i === 1 ? colors.lime : colors.orange} />
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ---------- Speed effect (video) ----------
// Fast-forward feel: their room gets a motion blur, white speed lines rush past, two lilac ghosts of their trail behind
// them and the shot shakes a little; a ">> 2x" chip on the left. text = the chip (default "2x").
export const SpeedEffect: React.FC<EffectProps> = ({src, cutout, trimStart, text}) => {
  const {frame, fps, sec} = useProgress();
  const out = useOut(0.25);
  const on = ease(frame, 0, sec(0.2)) * out;
  const shake = (k: string) => (random(`${k}${Math.floor(frame / 2)}`) - 0.5) * 10 * on;
  const lines = Array.from({length: 22}, (_, i) => {
    const y = 120 + random(`sy${i}`) * 1680;
    const len = 220 + random(`sl${i}`) * 420;
    const v = 2600 + random(`sv${i}`) * 2200;
    const x = 1300 - (((frame / fps) * v + random(`sx${i}`) * 2400) % 2600);
    return {i, x, y, len, w: 3 + random(`sw${i}`) * 6};
  });
  return (
    <AbsoluteFill style={{translate: `${shake('x')}px ${shake('y')}px`, scale: 1 + 0.02 * on}}>
      <Clip src={src} trimStart={trimStart} />
      <div style={{position: 'absolute', inset: 0, opacity: 0.5 * on}}>
        <Clip src={src} trimStart={trimStart} style={{filter: 'blur(10px)', transform: 'scaleX(1.12)'}} />
      </div>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: on}}>
        {lines.map((l) => (
          <line key={l.i} x1={l.x} y1={l.y} x2={l.x + l.len} y2={l.y} stroke="#FFFFFF" strokeWidth={l.w} strokeLinecap="round" opacity={0.75} />
        ))}
      </svg>
      {cutout ? (
        <>
          <div style={{position: 'absolute', inset: 0, translate: `${90 * on}px 0`, opacity: 0.22 * on, filter: 'sepia(1) hue-rotate(215deg) saturate(3) brightness(1.1)'}}>
            <Cut src={cutout} trimStart={trimStart} />
          </div>
          <div style={{position: 'absolute', inset: 0, translate: `${45 * on}px 0`, opacity: 0.4 * on, filter: 'sepia(1) hue-rotate(215deg) saturate(3) brightness(1.1)'}}>
            <Cut src={cutout} trimStart={trimStart} />
          </div>
          <Cut src={cutout} trimStart={trimStart} />
        </>
      ) : null}
      <div style={{position: 'absolute', left: 80, top: 300, scale: pop(frame, 0, sec(0.35)) * out, padding: '14px 30px', borderRadius: 999, background: colors.orange, border: `5px solid ${colors.darkPurple}`, fontFamily: fonts.title, fontSize: 60, color: colors.darkPurple, boxShadow: shadow}}>
        {'>> '}
        {text || '2x'}
      </div>
    </AbsoluteFill>
  );
};

// ---------- Spider web (graphics) ----------
// A web draws itself in the top left corner (spokes, then the spiral), a cute dark purple spider drops down on its
// thread, bounces and dangles. label "x,y,size" (corner of the web and its size, default 60,240,560).
export const SpiderWeb: React.FC<EffectProps> = ({src, trimStart, label}) => {
  const {frame, fps, sec} = useProgress();
  const out = useOut();
  const [X, Y, R] = nums(label, [60, 240, 560]);
  const spokes = 7;
  const angle = (i: number) => (i / (spokes - 1)) * (Math.PI / 2);
  const sp = ease(frame, 0, sec(0.5));
  const ring = ease(frame, sec(0.35), sec(1.1), inOut);
  const rings = 6;
  const drop = interpolate(frame, [sec(0.9), sec(1.4)], [0, 1], {...clamp, easing: bounceSettle});
  const t = frame / fps;
  const hang = (i: number) => {
    const a = angle(3);
    return [X + Math.cos(a) * R * 0.42 * i, Y + Math.sin(a) * R * 0.42 * i];
  };
  const [ax, ay] = hang(1);
  const thread = 380 * drop;
  const swing = Math.sin(t * 2.4) * 6 * drop;
  const sx = ax + Math.sin((swing * Math.PI) / 180) * thread;
  const sy = ay + Math.cos((swing * Math.PI) / 180) * thread;
  const legs = [-1, 1].flatMap((side) => [0, 1, 2, 3].map((k) => ({side, k})));
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: out, filter: `drop-shadow(0 2px 3px ${colors.darkPurple}AA)`}}>
        {Array.from({length: spokes}, (_, i) => (
          <line key={i} x1={X} y1={Y} x2={X + Math.cos(angle(i)) * R * sp} y2={Y + Math.sin(angle(i)) * R * sp} stroke="#FFFFFF" strokeWidth={3.5} strokeLinecap="round" />
        ))}
        {Array.from({length: rings}, (_, r) => {
          const rr = R * (0.16 + r * 0.15);
          const pts = Array.from({length: spokes}, (_, i) => [X + Math.cos(angle(i)) * rr, Y + Math.sin(angle(i)) * rr]);
          const dpath = pts.map((p, i) => (i === 0 ? `M${p[0]} ${p[1]}` : `Q${(pts[i - 1][0] + p[0]) / 2 - (p[0] - X) * 0.06} ${(pts[i - 1][1] + p[1]) / 2 - (p[1] - Y) * 0.06} ${p[0]} ${p[1]}`)).join(' ');
          const g = Math.max(0, Math.min(1, ring * rings - r));
          return <path key={r} d={dpath} fill="none" stroke="#FFFFFF" strokeWidth={3} strokeDasharray={1400} strokeDashoffset={1400 * (1 - g)} pathLength={1400} />;
        })}
        {drop > 0 ? <line x1={ax} y1={ay} x2={sx} y2={sy} stroke="#FFFFFF" strokeWidth={2.5} /> : null}
      </svg>
      {drop > 0 ? (
        <svg width={200} height={200} viewBox="-100 -100 200 200" style={{position: 'absolute', left: sx - 100, top: sy - 70, opacity: out, rotate: `${-swing}deg`, overflow: 'visible', filter: `drop-shadow(0 8px 10px ${colors.darkPurple}66)`}}>
          {legs.map(({side, k}) => {
            const wig = Math.sin(t * 9 + k) * 5;
            const a = (-40 + k * 26) * (Math.PI / 180);
            return <path key={`${side}${k}`} d={`M${side * 20} ${8} Q${side * (60 + wig)} ${-20 + Math.sin(a) * 50} ${side * 74} ${10 + k * 18}`} fill="none" stroke={colors.darkPurple} strokeWidth={8} strokeLinecap="round" />;
          })}
          <ellipse cx={0} cy={14} rx={38} ry={44} fill={colors.darkPurple} />
          <circle cx={0} cy={-26} r={26} fill={colors.darkPurple} />
          <circle cx={-10} cy={-28} r={9} fill="#FFFFFF" />
          <circle cx={10} cy={-28} r={9} fill="#FFFFFF" />
          <circle cx={-9} cy={-26} r={4} fill={colors.darkPurple} />
          <circle cx={11} cy={-26} r={4} fill={colors.darkPurple} />
          <path d="M-8 -12 Q0 -6 8 -12" stroke={colors.orange} strokeWidth={4} fill="none" strokeLinecap="round" />
          <circle cx={0} cy={20} r={10} fill={colors.orange} />
        </svg>
      ) : null}
    </AbsoluteFill>
  );
};

// ---------- Scrunch intro (video) ----------
// Their shot starts scrunched into a paper ball on the lilac stage, bounces in, then unfolds with a spring to the
// full screen; the paper creases fade away. label "unfold" (seconds, default 0.45).
export const ScrunchIntro: React.FC<EffectProps> = ({src, trimStart, label}) => {
  const {frame, sec} = useProgress();
  const [at] = nums(label, [0.45]);
  const inP = pop(frame, 0, sec(0.3));
  const c = 1 - interpolate(frame, [sec(at), sec(at + 0.7)], [0, 1], {...clamp, easing: bounceSettle});
  const crease = Math.max(0, c);
  const N = 28;
  const per = 2 * (1080 + 1920);
  const pts = Array.from({length: N}, (_, i) => {
    let u = (i / N) * per;
    let rx: number;
    let ry: number;
    if (u < 1080) [rx, ry] = [u, 0];
    else if ((u -= 1080) < 1920) [rx, ry] = [1080, u];
    else if ((u -= 1920) < 1080) [rx, ry] = [1080 - u, 1920];
    else [rx, ry] = [0, 1920 - (u - 1080)];
    const a = Math.atan2(ry - 960, rx - 540);
    const r = 250 * (0.78 + random(`cr${i}`) * 0.32);
    const bx = 540 + Math.cos(a) * r;
    const by = 900 + Math.sin(a) * r;
    return `${bx + (rx - bx) * (1 - crease)}px ${by + (ry - by) * (1 - crease)}px`;
  });
  const wob = Math.sin(frame * 0.5) * 8 * crease;
  return (
    <AbsoluteFill>
      <Stage />
      <div style={{position: 'absolute', inset: 0, scale: crease > 0.98 ? inP : 1, rotate: `${wob + crease * 20}deg`, filter: crease > 0.01 ? `drop-shadow(0 20px 30px ${colors.darkPurple}66)` : 'none'}}>
        <div style={{position: 'absolute', inset: 0, clipPath: crease > 0.001 ? `polygon(${pts.join(',')})` : 'none'}}>
          <Clip src={src} trimStart={trimStart} />
          <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: crease * 0.9}}>
            {Array.from({length: 14}, (_, i) => {
              const x1 = random(`cx${i}`) * 1080;
              const y1 = 500 + random(`cy${i}`) * 900;
              const a = random(`ca${i}`) * Math.PI;
              const l = 160 + random(`cl${i}`) * 260;
              return <line key={i} x1={x1} y1={y1} x2={x1 + Math.cos(a) * l} y2={y1 + Math.sin(a) * l} stroke={i % 2 ? '#FFFFFF' : colors.darkPurple} strokeWidth={i % 2 ? 4 : 3} opacity={0.5} />;
            })}
          </svg>
          <AbsoluteFill style={{background: `radial-gradient(circle at 40% 40%, transparent 30%, ${colors.darkPurple}66)`, opacity: crease}} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------- Shoe kick (video, a transition) ----------
// A cartoon sneaker swings in from the bottom left and kicks their shot away: the shot spins off to the top right and
// the next shot is underneath (nextSrc, or the same clip from nextTrimStart). A burst at the kick. label "kick"
// (seconds, default 0.7).
const Sneaker: React.FC = () => (
  <svg width={420} height={240} viewBox="0 0 420 240" style={{overflow: 'visible'}}>
    <path d="M40 60 Q60 20 120 30 L190 40 Q230 90 300 110 Q390 125 400 175 L400 190 L30 190 Q10 120 40 60 Z" fill={colors.orange} stroke={colors.darkPurple} strokeWidth={8} strokeLinejoin="round" />
    <path d="M22 190 L405 190 Q410 220 380 225 L40 225 Q15 222 22 190 Z" fill="#FFFFFF" stroke={colors.darkPurple} strokeWidth={8} strokeLinejoin="round" />
    <path d="M120 110 L250 140 M110 140 L270 165" stroke={colors.lilacNew} strokeWidth={14} strokeLinecap="round" />
    {[0, 1, 2].map((i) => (
      <path key={i} d={`M${160 + i * 26} ${52 + i * 16} l26 -14`} stroke={colors.darkPurple} strokeWidth={7} strokeLinecap="round" />
    ))}
  </svg>
);
export const ShoeKick: React.FC<EffectProps> = ({src, trimStart, nextSrc, nextTrimStart, label}) => {
  const {frame, fps, sec} = useProgress();
  const [kick] = nums(label, [0.7]);
  const k = sec(kick);
  const swingIn = interpolate(frame, [k - sec(0.4), k], [0, 1], {...clamp, easing: easeIn});
  const swingOut = ease(frame, k + sec(0.1), k + sec(0.5));
  const fly = interpolate(frame, [k, k + sec(0.55)], [0, 1], {...clamp, easing: easeIn});
  const burst = interpolate(frame, [k, k + sec(0.35)], [0, 1], clamp);
  const next = nextSrc || src;
  const nextT = nextSrc ? nextTrimStart : nextTrimStart || trimStart + kick + 1.5;
  const shake = frame >= k && frame < k + sec(0.2) ? (random(`k${frame}`) - 0.5) * 24 : 0;
  return (
    <AbsoluteFill style={{translate: `${shake}px ${-shake}px`}}>
      {fly > 0 ? <Clip src={next} trimStart={nextT + (frame - k) / fps} /> : null}
      {fly < 1 ? (
        <div style={{position: 'absolute', inset: 0, translate: `${fly * 1500}px ${fly * -1700}px`, rotate: `${fly * 55}deg`, scale: 1 - fly * 0.35, transformOrigin: '20% 80%', borderRadius: fly > 0 ? 40 : 0, overflow: 'hidden', boxShadow: fly > 0 ? `0 30px 60px ${colors.darkPurple}88` : 'none'}}>
          <Clip src={src} trimStart={trimStart} />
        </div>
      ) : null}
      <div style={{position: 'absolute', left: -60, top: 1380, transformOrigin: '-200px -400px', rotate: `${-70 + 70 * swingIn - 50 * swingOut}deg`, opacity: frame < k + sec(0.6) ? 1 : 0}}>
        <Sneaker />
      </div>
      {burst > 0 && burst < 1 ? (
        <svg width={600} height={600} viewBox="-300 -300 600 600" style={{position: 'absolute', left: 330 - 300, top: 1440 - 300, opacity: 1 - burst, scale: 0.6 + burst * 0.8}}>
          {Array.from({length: 10}, (_, i) => {
            const a = (i / 10) * Math.PI * 2;
            return <line key={i} x1={Math.cos(a) * 80} y1={Math.sin(a) * 80} x2={Math.cos(a) * 210} y2={Math.sin(a) * 210} stroke={i % 2 ? colors.lime : colors.orange} strokeWidth={18} strokeLinecap="round" />;
          })}
          <path d="M0 -90 L24 -26 L90 -26 L36 12 L56 80 L0 40 L-56 80 L-36 12 L-90 -26 L-24 -26 Z" fill="#FFFFFF" stroke={colors.darkPurple} strokeWidth={8} strokeLinejoin="round" />
        </svg>
      ) : null}
    </AbsoluteFill>
  );
};

// ---------- Scene building (video) ----------
// They stands on the lilac stage (cut-out) and their room builds itself behind them, tile by tile from the bottom up,
// each tile landing with a white edge flash. label "cols,rows,build" (default 5,8,1.4 seconds).
export const SceneBuild: React.FC<EffectProps> = ({src, cutout, trimStart, label}) => {
  const {frame, sec} = useProgress();
  const [cols, rows, build] = nums(label, [5, 8, 1.4]).map((v, i) => (i < 2 ? Math.max(1, Math.round(v)) : v));
  const w = 1080 / cols;
  const h = 1920 / rows;
  const id = `scenebuild-${cols}-${rows}`;
  const tiles = Array.from({length: cols * rows}, (_, i) => {
    const c = i % cols;
    const r = Math.floor(i / cols);
    const order = (rows - 1 - r) / rows + random(`sb${i}`) * 0.25;
    const at = 0.1 + order * build * 0.8;
    const p = ease(frame, sec(at), sec(at + 0.28), easeOut);
    const flash = interpolate(frame, [sec(at + 0.2), sec(at + 0.5)], [1, 0], clamp);
    return {i, x: c * w, y: r * h, p, flash};
  });
  return (
    <AbsoluteFill>
      <Stage />
      <svg width={0} height={0} style={{position: 'absolute'}}>
        <defs>
          <clipPath id={id} clipPathUnits="userSpaceOnUse">
            {tiles.map((t) => (t.p > 0 ? <rect key={t.i} x={t.x + (w * (1 - t.p)) / 2} y={t.y - (1 - t.p) * 140 + (h * (1 - t.p)) / 2} width={w * t.p + 1} height={h * t.p + 1} /> : null))}
          </clipPath>
        </defs>
      </svg>
      <div style={{position: 'absolute', inset: 0, clipPath: `url(#${id})`}}>
        <Clip src={src} trimStart={trimStart} />
      </div>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        {tiles.map((t) => (t.p > 0.6 && t.flash > 0 ? <rect key={t.i} x={t.x + 3} y={t.y + 3} width={w - 6} height={h - 6} rx={10} fill="none" stroke="#FFFFFF" strokeWidth={5} opacity={t.flash} /> : null))}
      </svg>
      {cutout ? <Cut src={cutout} trimStart={trimStart} /> : null}
    </AbsoluteFill>
  );
};

// ---------- Blend text (video) ----------
// Big words slide across them in a blend mode, so the letters change colour over them and the room. label = the mode
// ("difference" white, "overlay" orange, "screen" lilac, "multiply" dark purple; default difference), text = words
// "BLEND|MODE" shown one after the other.
export const BlendText: React.FC<EffectProps> = ({src, trimStart, label, text}) => {
  const {frame, d, sec} = useProgress();
  const mode = (['difference', 'overlay', 'screen', 'multiply'].includes((label || '').trim()) ? label.trim() : 'difference') as React.CSSProperties['mixBlendMode'];
  const color = {difference: '#FFFFFF', overlay: colors.orange, screen: colors.lilacNew, multiply: colors.darkPurple}[mode as string] ?? '#FFFFFF';
  const list = words(text, 'BLEND|MODE');
  const step = d / list.length;
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      {list.map((wd, i) => {
        const a = i * step;
        const p = interpolate(frame, [a, a + step], [0, 1], clamp);
        if (frame < a || frame > a + step) return null;
        const size = Math.min(380, Math.floor(1700 / (Math.max(1, wd.length) * 0.75)));
        const x = interpolate(p, [0, 0.2, 0.8, 1], [900, 80, -80, -900], {easing: inOut});
        return (
          <div key={i} style={{position: 'absolute', left: 0, right: 0, top: i % 2 ? 1050 : 650, textAlign: 'center', fontFamily: fonts.title, fontSize: size, lineHeight: 1, color, mixBlendMode: mode, translate: `${x}px 0`, whiteSpace: 'nowrap', opacity: interpolate(frame, [d - sec(0.2), d], [1, 0], clamp)}}>
            {wd.toUpperCase()}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// ---------- Effect list card (video) ----------
// Two see-through glass cards at the top keep a numbered list of effect names; the current one lights up orange
// while a phone on the left plays their clip with that effect's look. text = the names "Grid Dive|Portal|..." (up to 8).
const looks: React.CSSProperties[] = [
  {},
  {filter: 'hue-rotate(60deg) saturate(1.4)'},
  {filter: 'grayscale(1) contrast(1.2)'},
  {transform: 'scale(1.5)', transformOrigin: '50% 40%'},
  {filter: 'sepia(0.8)'},
  {filter: 'brightness(1.25) blur(2px)'},
  {transform: 'scaleX(-1)'},
  {filter: 'invert(1) hue-rotate(180deg)'},
];
export const EffectListCard: React.FC<EffectProps> = ({src, trimStart, text}) => {
  const {frame, d, sec} = useProgress();
  const out = useOut();
  const list = words(text, 'Grid Dive|Portal|Cube Spin|Halo|Shatter|Orbit').slice(0, 8);
  const step = d / list.length;
  const cur = Math.min(list.length - 1, Math.floor(frame / step));
  const half = Math.ceil(list.length / 2);
  const flash = interpolate(frame - cur * step, [0, sec(0.15)], [1, 0], clamp);
  const card = (from: number, to: number, left: number, at: number) => (
    <div style={{position: 'absolute', left, top: 250, width: 440, padding: '18px 16px', borderRadius: 30, background: '#FFFFFF44', border: '3px solid #FFFFFFAA', backdropFilter: 'blur(18px)', WebkitBackdropFilter: 'blur(18px)', boxShadow: `0 20px 40px ${colors.darkPurple}33`, scale: pop(frame, sec(at), sec(at + 0.45)), display: 'flex', flexDirection: 'column', gap: 8}}>
      {list.slice(from, to).map((n, j) => {
        const i = from + j;
        const on = i === cur;
        return (
          <div key={i} style={{display: 'flex', gap: 14, alignItems: 'center', padding: '8px 16px', borderRadius: 18, background: on ? colors.orange : 'transparent', fontFamily: fonts.ui, fontWeight: 800, fontSize: 36, color: on ? colors.darkPurple : '#FFFFFF', textShadow: on ? 'none' : softShadow(0.8)}}>
            <span style={{opacity: 0.7, fontSize: 28}}>{String(i + 1).padStart(2, '0')}</span>
            {n}
          </div>
        );
      })}
    </div>
  );
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      <div style={{position: 'absolute', inset: 0, opacity: out}}>
        {card(0, half, 70, 0)}
        {card(half, list.length, 570, 0.12)}
        <div style={{position: 'absolute', left: 70, top: 1060, width: 300, height: 600, borderRadius: 52, border: `12px solid ${colors.darkPurple}`, background: colors.darkPurple, overflow: 'hidden', boxShadow: shadow, rotate: '-6deg', scale: pop(frame, sec(0.2), sec(0.65))}}>
          <div style={{position: 'absolute', inset: 0, overflow: 'hidden', borderRadius: 40}}>
            <Clip src={src} trimStart={trimStart} style={{width: '100%', height: '100%', ...looks[cur % looks.length]}} />
            <AbsoluteFill style={{background: '#FFFFFF', opacity: flash}} />
          </div>
          <div style={{position: 'absolute', left: '50%', top: 10, translate: '-50% 0', width: 90, height: 22, borderRadius: 11, background: colors.darkPurple}} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------- Photo wall 3D (video, "UI-kit pieces and floating 3D photo wall") ----------
// A wall of photos floats in 3D behind them (cut-out in front) and drifts slowly; a toggle flips on and a notification
// drops in; one big white word at a time in front. images = the photos (empty = drawn cards), text = the words.
export const PhotoWall3D: React.FC<EffectProps> = ({src, cutout, trimStart, images, text}) => {
  const {frame, fps, d, sec} = useProgress();
  const out = useOut();
  const t = frame / fps;
  const list = words(text, 'ONE|WORD|AT|A TIME');
  const step = (d - sec(0.4)) / list.length;
  const wi = Math.min(list.length - 1, Math.max(0, Math.floor((frame - sec(0.4)) / step)));
  const wp = pop(frame - sec(0.4) - wi * step, 0, sec(0.25));
  const toggle = ease(frame, sec(1), sec(1.25));
  const note = pop(frame, sec(0.6), sec(1.05));
  const fill = [colors.lilacNew, colors.orange, colors.lime, colors.lightLilacNew];
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      <div style={{position: 'absolute', left: -200, top: 120, width: 1480, height: 1000, perspective: 1400, opacity: out}}>
        <div style={{position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transform: `rotateY(${-24 + Math.sin(t * 0.8) * 4}deg) rotateX(8deg) translateX(${-t * 40}px)`}}>
          {Array.from({length: 15}, (_, i) => {
            const c = i % 5;
            const r = Math.floor(i / 5);
            const p = pop(frame, sec(0.05 + i * 0.04), sec(0.45 + i * 0.04));
            const img = images.length ? images[i % images.length] : '';
            return (
              <div key={i} style={{position: 'absolute', left: c * 300, top: r * 330, width: 270, height: 300, borderRadius: 18, border: '8px solid #FFFFFF', background: fill[i % fill.length], overflow: 'hidden', scale: p, boxShadow: `0 20px 40px ${colors.darkPurple}55`, transform: `translateZ(${Math.sin(i * 1.7) * 60}px)`}}>
                {img ? <Still src={img} style={{width: '100%', height: '100%', objectFit: 'cover'}} /> : null}
              </div>
            );
          })}
        </div>
      </div>
      <Cut src={cutout} trimStart={trimStart} />
      <div style={{position: 'absolute', inset: 0, opacity: out}}>
        <div style={{position: 'absolute', left: 70, top: 1240, width: 170, height: 92, borderRadius: 46, background: toggle > 0.5 ? colors.orange : '#FFFFFFCC', border: `5px solid ${colors.darkPurple}`, scale: pop(frame, sec(0.5), sec(0.9)), boxShadow: shadow}}>
          <div style={{position: 'absolute', top: 8, left: 8 + toggle * 78, width: 66, height: 66, borderRadius: 33, background: '#FFFFFF', border: `4px solid ${colors.darkPurple}`}} />
        </div>
        <div style={{position: 'absolute', left: 70, top: 1370 - (1 - note) * 80, width: 460, padding: '20px 24px', borderRadius: 26, background: '#FFFFFFEE', border: `4px solid ${colors.darkPurple}`, opacity: Math.min(1, note * 2), boxShadow: shadow, display: 'flex', alignItems: 'center', gap: 16, fontFamily: fonts.ui, fontWeight: 800, fontSize: 32, color: colors.darkPurple}}>
          <div style={{width: 26, height: 26, borderRadius: 13, background: colors.lime, border: `3px solid ${colors.darkPurple}`, flexShrink: 0}} />
          New follower
        </div>
        {frame >= sec(0.4) ? (
          <div style={{position: 'absolute', left: 0, right: 0, top: 1000, textAlign: 'center', fontFamily: fonts.title, fontSize: 170, color: '#FFFFFF', textShadow: softShadow(), scale: 0.7 + 0.3 * wp, opacity: wp}}>
            {list[wi]}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

// ---------- Crayon world (video) ----------
// A hand-drawn crayon world appears around them: a rainbow arcs behind their head and a sun spins in the corner (behind
// their cut-out), two bees loop around them with dotted trails, a doodle dog peeks in at the bottom left and grass
// grows along the bottom. The lines wobble like real crayon (redrawn every 4 frames).
export const CrayonWorld: React.FC<EffectProps> = ({src, cutout, trimStart, face}) => {
  const {frame, fps, sec} = useProgress();
  const out = useOut();
  const f = useFace(face, trimStart);
  const t = frame / fps;
  const seed = Math.floor(frame / 4) % 3;
  const draw = (a: number, b: number) => ease(frame, sec(a), sec(b), inOut);
  const crayon = (
    <filter id={`crayon-${seed}`} x="-10%" y="-10%" width="120%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves={2} seed={seed + 1} result="w" />
      <feDisplacementMap in="SourceGraphic" in2="w" scale={8} xChannelSelector="R" yChannelSelector="G" result="d" />
      <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves={1} seed={7} result="g" />
      <feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.5 1.8" result="gm" />
      <feComposite in="d" in2="gm" operator="in" />
    </filter>
  );
  const filt = `url(#crayon-${seed})`;
  const stroke = {fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const};
  const cx = f.x;
  const cy = f.y + f.w * 0.2;
  const rb = draw(0.1, 0.9);
  const bands = [colors.orange, colors.lime, colors.lilacNew, colors.neonPurple];
  const bee = (k: number) => {
    const a = t * (k ? 2.1 : 1.6) + k * 2.5;
    return {x: cx + Math.cos(a) * f.w * (0.95 + k * 0.15), y: cy - f.w * 0.2 + Math.sin(a * 2) * f.w * 0.3 + k * 160};
  };
  const Bee: React.FC<{x: number; y: number}> = ({x, y}) => (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx={-6} cy={-26} rx={18} ry={14} fill="#FFFFFF" stroke={colors.darkPurple} strokeWidth={4} opacity={0.9} transform={`rotate(${Math.sin(t * 40) * 20})`} />
      <ellipse cx={0} cy={0} rx={34} ry={24} fill={colors.lime} stroke={colors.darkPurple} strokeWidth={5} />
      <path d="M-8 -22 L-8 22 M8 -22 L8 22" stroke={colors.darkPurple} strokeWidth={7} />
      <circle cx={24} cy={-4} r={4} fill={colors.darkPurple} />
    </g>
  );
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: out}}>
        <defs>{crayon}</defs>
        <g filter={filt}>
          {bands.map((c, i) => {
            const r = f.w * 1.15 - i * 34;
            return <path key={i} d={`M${cx - r} ${cy} A${r} ${r} 0 0 1 ${cx + r} ${cy}`} stroke={c} strokeWidth={34} {...stroke} pathLength={100} strokeDasharray={100} strokeDashoffset={100 * (1 - rb)} />;
          })}
          <g transform={`translate(190 360) rotate(${t * 30})`} opacity={draw(0.3, 0.6)}>
            <circle r={70} fill={colors.orange} stroke={colors.darkPurple} strokeWidth={6} />
            {Array.from({length: 9}, (_, i) => {
              const a = (i / 9) * Math.PI * 2;
              return <line key={i} x1={Math.cos(a) * 95} y1={Math.sin(a) * 95} x2={Math.cos(a) * 135} y2={Math.sin(a) * 135} stroke={colors.orange} strokeWidth={14} strokeLinecap="round" />;
            })}
          </g>
        </g>
      </svg>
      <Cut src={cutout} trimStart={trimStart} />
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: out, overflow: 'visible'}}>
        <defs>{crayon}</defs>
        <g filter={filt}>
          {Array.from({length: 22}, (_, i) => {
            const x = i * 52 - 10;
            const g = draw(0.3 + i * 0.015, 0.7 + i * 0.015);
            const hgt = (40 + random(`gr${i}`) * 50) * g;
            return <path key={i} d={`M${x} 1920 Q${x + 8} ${1920 - hgt * 0.6} ${x + 18 + Math.sin(t * 3 + i) * 6} ${1920 - hgt}`} stroke={colors.lime} strokeWidth={12} {...stroke} />;
          })}
          {[0, 1].map((k) => {
            const trail = Array.from({length: 8}, (_, j) => {
              const a = (t - (j + 1) * 0.06) * (k ? 2.1 : 1.6) + k * 2.5;
              return [cx + Math.cos(a) * f.w * (0.95 + k * 0.15), cy - f.w * 0.2 + Math.sin(a * 2) * f.w * 0.3 + k * 160];
            });
            return (
              <g key={k} opacity={draw(0.5 + k * 0.2, 0.8 + k * 0.2)}>
                {trail.map(([x, y], j) => (
                  <circle key={j} cx={x} cy={y} r={5} fill="#FFFFFF" opacity={1 - j / 8} />
                ))}
                <Bee {...bee(k)} />
              </g>
            );
          })}
          <g transform={`translate(70 ${1760 - draw(0.6, 1.1) * 260 + Math.sin(t * 4) * 6})`}>
            <path d="M0 0 C0 -90 170 -90 170 0 L170 120 L0 120 Z" fill={colors.lightLilacNew} stroke={colors.darkPurple} strokeWidth={7} />
            <path d="M8 -20 C-40 0 -30 90 10 70" fill={colors.lilacNew} stroke={colors.darkPurple} strokeWidth={7} transform={`rotate(${Math.sin(t * 5) * 8} 10 -20)`} />
            <path d="M162 -20 C210 0 200 90 160 70" fill={colors.lilacNew} stroke={colors.darkPurple} strokeWidth={7} transform={`rotate(${-Math.sin(t * 5) * 8} 160 -20)`} />
            <circle cx={58} cy={-6} r={10} fill={colors.darkPurple} />
            <circle cx={112} cy={-6} r={10} fill={colors.darkPurple} />
            <ellipse cx={85} cy={22} rx={18} ry={12} fill={colors.darkPurple} />
            <path d="M85 34 Q85 60 100 64" stroke={colors.orange} strokeWidth={8} {...stroke} />
          </g>
        </g>
      </svg>
    </AbsoluteFill>
  );
};

// ---------- Brackets (graphics, 2026-11-04 montage additions) ----------
// A hand-drawn orange bracket draws itself on one or both sides of a box (a paragraph, a list, part of a screen),
// slightly uneven like the hand-drawn circle. label "side,x,y,w,h,at,shape": side left, right or both (default
// both), the box top-left x, y and its width, height (default 150,640,780,520), at = seconds before it draws
// (0.15), shape curly or square (default curly).
export const Brackets: React.FC<EffectProps> = ({src, trimStart, label}) => {
  const {frame, sec} = useProgress();
  const out = useOut();
  const parts = (label || '').split(',').map((x) => x.trim());
  const side = ['left', 'right', 'both'].includes(parts[0]) ? parts[0] : 'both';
  const [X, Y, Wb, Hb, at] = nums(parts.slice(1, 6).join(','), [150, 640, 780, 520, 0.15]);
  const square = parts[6] === 'square';
  const draw = ease(frame, sec(at), sec(at + 0.55), inOut);
  const w = (i: number) => (random(`brk-${i}`) - 0.5) * 8;
  const bracket = (x: number, dir: 1 | -1, i: number) => {
    const t = 30 * dir;
    return square
      ? `M ${x + t + w(i)} ${Y + w(i + 1)} L ${x + w(i + 2)} ${Y + 4} L ${x + w(i + 3)} ${Y + Hb - 4} L ${x + t + w(i + 4)} ${Y + Hb + w(i + 5)}`
      : `M ${x + t} ${Y} C ${x - 4 * dir} ${Y + 6}, ${x + 16 * dir} ${Y + Hb * 0.42}, ${x - 18 * dir + w(i)} ${Y + Hb / 2} C ${x + 16 * dir} ${Y + Hb * 0.58}, ${x - 4 * dir} ${Y + Hb - 6}, ${x + t + w(i + 1)} ${Y + Hb}`;
  };
  const sides = side === 'both' ? [0, 1] : side === 'left' ? [0] : [1];
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: out, overflow: 'visible', filter: `drop-shadow(0 3px 4px ${colors.darkPurple}55)`}}>
        {sides.map((s) => {
          const d = bracket(s === 0 ? X : X + Wb, s === 0 ? 1 : -1, s * 10);
          return (
            <g key={s}>
              <path d={d} pathLength={1} fill="none" stroke={colors.orange} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={1} strokeDashoffset={1 - draw} />
              {/* a thinner second pass, like a marker drawn twice */}
              <path d={d} pathLength={1} fill="none" stroke={colors.orange} strokeWidth={4} strokeLinecap="round" opacity={0.6} transform={`translate(${s === 0 ? 4 : -4} 3)`} strokeDasharray={1} strokeDashoffset={1 - ease(frame, sec(at + 0.2), sec(at + 0.7), inOut)} />
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};

// ---------- Progress bar with pills (graphics) ----------
// A thin line along the bottom of the safe zone with a dot that moves through the video, and one pill per part above
// it: the part being talked about fills orange, finished parts stay lilac, coming parts are outlined.
// text = the part names "Big goal|Tiny step|Repeat|Win"; label = the start of each part in seconds "0,2,4,6"
// (default: the parts share the time equally); the bar stays for the whole item.
export const ProgressPills: React.FC<EffectProps> = ({src, trimStart, text, label}) => {
  const {frame, fps, d, sec} = useProgress();
  const names = words(text, 'Big goal|Tiny step|Repeat|Win');
  const total = d / fps;
  const given = (label || '').split(',').map((x) => Number(x.trim())).filter((v) => Number.isFinite(v));
  const starts = names.map((_, i) => (given[i] !== undefined ? given[i] : (i * total) / names.length));
  const t = frame / fps;
  const cur = Math.max(0, starts.filter((s) => s <= t).length - 1);
  const inP = ease(frame, 0, sec(0.4));
  const out = useOut();
  const x0 = 70;
  const x1 = 880;
  const y = 1430;
  const dotX = x0 + (x1 - x0) * Math.min(1, t / total);
  const pillW = (x1 - x0 - (names.length - 1) * 12) / names.length;
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      <div style={{position: 'absolute', inset: 0, opacity: inP * out, translate: `0 ${(1 - inP) * 30}px`}}>
        {names.map((n, i) => {
          const done = i < cur;
          const now = i === cur;
          const fill = now ? ease(frame, sec(starts[i]), sec(starts[i] + 0.35)) : done ? 1 : 0;
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: x0 + i * (pillW + 12),
                top: y - 78,
                width: pillW,
                height: 52,
                borderRadius: 26,
                border: `3px solid ${now ? colors.orange : colors.lilacNew}`,
                background: now ? `linear-gradient(90deg, ${colors.orange} ${fill * 100}%, ${colors.darkPurple}cc ${fill * 100}%)` : done ? colors.lilacNew : `${colors.darkPurple}cc`,
                color: now ? colors.darkPurple : done ? colors.darkPurple : colors.lightLilacNew,
                fontFamily: fonts.ui,
                fontWeight: 800,
                fontSize: Math.min(26, Math.floor((pillW - 16) / (n.length * 0.62))),
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                whiteSpace: 'nowrap',
                scale: now ? 1 + 0.06 * (1 - ease(frame, sec(starts[i]), sec(starts[i] + 0.3))) : 1,
                boxShadow: now ? shadow : 'none',
              }}
            >
              {n}
            </div>
          );
        })}
        <div style={{position: 'absolute', left: x0, top: y - 3, width: x1 - x0, height: 6, borderRadius: 3, background: `${colors.lightLilacNew}aa`}} />
        <div style={{position: 'absolute', left: x0, top: y - 3, width: dotX - x0, height: 6, borderRadius: 3, background: colors.orange}} />
        <div style={{position: 'absolute', left: dotX - 13, top: y - 13, width: 26, height: 26, borderRadius: 13, background: colors.orange, border: `4px solid ${colors.lilacMist}`, boxShadow: shadow}} />
      </div>
    </AbsoluteFill>
  );
};

// ---------- Item delivery prop (graphics) ----------
// One graphic that delivers pictures or lines in four ways (label = the prop): "conveyor" (framed photos ride along a
// belt), "clothesline" (photos hang on pegs and slide in), "receipt" (paper feeds out of a printer and lines of text
// appear one at a time) or "envelope" (an envelope drops in above the head, opens, and photo cards pour out and stack).
// images = the pictures (empty = drawn brand cards); text = the receipt lines "Idea|Script|Film|Edit|TOTAL: 1 reel".
const DeliveryCard: React.FC<{img?: string; i: number; w: number; h: number}> = ({img, i, w, h}) => {
  const fills = [colors.lilacNew, colors.orange, colors.lime, colors.lightLilacNew];
  return (
    <div style={{width: w, height: h, padding: 10, background: '#FFFFFF', borderRadius: 10, boxShadow: shadow, boxSizing: 'border-box'}}>
      <div style={{width: '100%', height: '100%', borderRadius: 6, background: fills[i % fills.length], overflow: 'hidden', position: 'relative'}}>
        {img ? (
          <Still src={img} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
        ) : (
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}}>
            <circle cx="70" cy="30" r="12" fill="#FFFFFF" opacity="0.8" />
            <path d="M0 80 L30 50 L52 70 L70 55 L100 80 L100 100 L0 100 Z" fill={colors.darkPurple} opacity="0.55" />
          </svg>
        )}
      </div>
    </div>
  );
};
export const DeliveryProp: React.FC<EffectProps> = ({src, trimStart, images, label, text}) => {
  const {frame, fps, sec} = useProgress();
  const out = useOut();
  const kind = ['conveyor', 'clothesline', 'receipt', 'envelope'].includes((label || '').trim()) ? label.trim() : 'conveyor';
  const t = frame / fps;
  const inP = ease(frame, 0, sec(0.4));
  const pic = (i: number) => (images.length ? images[i % images.length] : undefined);
  let body: React.ReactNode = null;
  if (kind === 'conveyor') {
    const y = 1180;
    const speed = 220;
    body = (
      <>
        {Array.from({length: 6}, (_, i) => {
          const x = ((t * speed + i * 330) % 1980) - 450;
          return (
            <div key={i} style={{position: 'absolute', left: x, top: y - 300, rotate: `${(random(`cv${i}`) - 0.5) * 6}deg`}}>
              <DeliveryCard img={pic(i)} i={i} w={240} h={290} />
            </div>
          );
        })}
        <div style={{position: 'absolute', left: -40, right: -40, top: y, height: 70, borderRadius: 35, background: colors.darkPurple, boxShadow: shadow}} />
        <div style={{position: 'absolute', left: -40, right: -40, top: y + 8, height: 10, background: `repeating-linear-gradient(90deg, ${colors.lilacNew} 0 30px, transparent 30px 60px)`, backgroundPositionX: `${t * speed}px`, opacity: 0.7}} />
        {Array.from({length: 8}, (_, i) => (
          <div key={i} style={{position: 'absolute', left: 20 + i * 150, top: y + 22, width: 36, height: 36, borderRadius: 18, border: `5px solid ${colors.lilacNew}`, rotate: `${t * 360}deg`, background: `conic-gradient(${colors.lilacNew} 0 25%, transparent 25% 50%, ${colors.lilacNew} 50% 75%, transparent 75%)`}} />
        ))}
      </>
    );
  } else if (kind === 'clothesline') {
    const y0 = 360;
    const sag = (x: number) => y0 + Math.sin((x / 1080) * Math.PI) * 70;
    body = (
      <>
        <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
          <path d={`M -20 ${y0} Q 540 ${y0 + 140} 1100 ${y0}`} fill="none" stroke={colors.lightLilacNew} strokeWidth={5} />
        </svg>
        {Array.from({length: 4}, (_, i) => {
          const land = 120 + i * 230;
          const p = ease(frame, sec(0.2 + i * 0.35), sec(0.8 + i * 0.35), bounceSettle);
          const x = -300 + (land + 300) * p;
          const swing = Math.sin(t * 3 + i) * 3 * p;
          return (
            <div key={i} style={{position: 'absolute', left: x, top: sag(x + 100) - 6, transformOrigin: '50% 0%', rotate: `${swing + (random(`cl${i}`) - 0.5) * 6}deg`}}>
              <div style={{position: 'absolute', left: 88, top: -18, width: 22, height: 54, borderRadius: 5, background: colors.lime, border: `3px solid ${colors.darkPurple}`, zIndex: 2}} />
              <div style={{paddingTop: 14}}>
                <DeliveryCard img={pic(i)} i={i} w={200} h={250} />
              </div>
            </div>
          );
        })}
      </>
    );
  } else if (kind === 'receipt') {
    const lines = words(text, 'Idea|Script|Film|Edit|TOTAL: 1 reel');
    const feed = ease(frame, sec(0.25), sec(0.25 + 0.4 * lines.length + 0.4), (v) => v);
    const paperH = 80 + feed * (lines.length * 64 + 60);
    const x = 120;
    const w = 460;
    body = (
      <>
        <div style={{position: 'absolute', left: x, top: 330, width: w, height: paperH, background: '#FFFDF7', boxShadow: shadow, clipPath: 'polygon(0 0, 100% 0, 100% calc(100% - 14px), 95% 100%, 90% calc(100% - 14px), 85% 100%, 80% calc(100% - 14px), 75% 100%, 70% calc(100% - 14px), 65% 100%, 60% calc(100% - 14px), 55% 100%, 50% calc(100% - 14px), 45% 100%, 40% calc(100% - 14px), 35% 100%, 30% calc(100% - 14px), 25% 100%, 20% calc(100% - 14px), 15% 100%, 10% calc(100% - 14px), 5% 100%, 0 calc(100% - 14px))'}}>
          {lines.map((ln, i) => {
            const show = ease(frame, sec(0.55 + i * 0.4), sec(0.75 + i * 0.4));
            const last = i === lines.length - 1;
            return (
              <div key={i} style={{position: 'absolute', left: 30, right: 30, top: 50 + i * 64, fontFamily: '"Courier New", monospace', fontWeight: 700, fontSize: last ? 36 : 32, color: last ? colors.orange : colors.darkPurple, opacity: show, borderTop: last ? `3px dashed ${colors.lilacNew}` : 'none', paddingTop: last ? 10 : 0, display: 'flex', justifyContent: 'space-between'}}>
                <span>{ln}</span>
                {!last ? <span>✓</span> : null}
              </div>
            );
          })}
        </div>
        <div style={{position: 'absolute', left: x - 40, top: 270, width: w + 80, height: 80, borderRadius: 22, background: colors.darkPurple, boxShadow: shadow}}>
          <div style={{position: 'absolute', left: 40, right: 40, bottom: 14, height: 10, borderRadius: 5, background: '#120a1e'}} />
          <div style={{position: 'absolute', right: 24, top: 18, width: 16, height: 16, borderRadius: 8, background: Math.floor(t * 4) % 2 ? colors.lime : colors.orange}} />
        </div>
      </>
    );
  } else {
    // envelope: drops in above the head, the flap opens, cards pour out and stack in a fan
    const drop = ease(frame, 0, sec(0.5), bounceSettle);
    const open = ease(frame, sec(0.55), sec(0.85));
    const ex = 300;
    const ey = 260 + (1 - drop) * -500;
    body = (
      <>
        {Array.from({length: 4}, (_, i) => {
          const p = ease(frame, sec(0.9 + i * 0.25), sec(1.4 + i * 0.25), bounceSettle);
          const tx = ex + 140 + (-260 + i * 150) * p;
          const ty = ey + 60 + 520 * p;
          return (
            <div key={i} style={{position: 'absolute', left: tx - 100, top: ty, rotate: `${(-12 + i * 8) * p}deg`, opacity: p > 0.02 ? 1 : 0, zIndex: 1}}>
              <DeliveryCard img={pic(i)} i={i} w={200} h={240} />
            </div>
          );
        })}
        <div style={{position: 'absolute', left: ex, top: ey, width: 480, height: 300, zIndex: 2}}>
          <svg width={480} height={300} viewBox="0 0 480 300" style={{overflow: 'visible'}}>
            <rect x="0" y="40" width="480" height="260" rx="22" fill={colors.lilacNew} stroke={colors.darkPurple} strokeWidth="6" />
            <path d="M6 60 L240 200 L474 60" fill="none" stroke={colors.darkPurple} strokeWidth="5" />
            <g style={{transformOrigin: '240px 46px', transform: `scaleY(${1 - 2 * open})`}}>
              <path d="M0 46 L240 190 L480 46 Z" fill={colors.lightLilacNew} stroke={colors.darkPurple} strokeWidth="6" strokeLinejoin="round" />
            </g>
            <circle cx="240" cy="180" r="22" fill={colors.orange} opacity={1 - open} />
          </svg>
        </div>
      </>
    );
  }
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      <div style={{position: 'absolute', inset: 0, opacity: inP * out}}>{body}</div>
    </AbsoluteFill>
  );
};
