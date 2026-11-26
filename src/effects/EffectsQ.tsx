import React from 'react';
import {AbsoluteFill, Easing, Img, interpolate, random, spring, staticFile} from 'remotion';
import {bounceSettle, colors, easeIn, easeOut, fonts} from '../brand';
import {clamp} from '../anim';
import {EffectProps, useProgress} from './common';
import {LiquidChrome} from './EffectsK';

// 2026-11-20, made for the video "Claude Whiteboard crash test" (projects/261120_Whiteboard). Our own drawings,
// brand colours only.

const nums = (label: string, dv: number[]) => {
  const p = (label || '').split(',').map((s) => s.trim());
  return dv.map((d, i) => (p[i] !== undefined && p[i] !== '' && Number.isFinite(Number(p[i])) ? Number(p[i]) : d));
};
// Light lilac text with a dark purple edge drawn outside the letters (the edge never eats the letter).
const edged = (w: number, fill: string = colors.lightLilacNew): React.CSSProperties => ({
  color: fill,
  WebkitTextStroke: `${w * 2}px ${colors.darkPurple}`,
  paintOrder: 'stroke fill',
});

// ---------- Crash test jingle (full screen) ----------
// A full-screen show opener: liquid chrome background, their photo cut out along its white sticker edge flies in from
// the left and crashes into the middle (the whole picture shakes, an orange impact star bursts behind it), the title
// stamps in letter by letter, the subtitle bounces in under it, two crash-test target marks spin in the top corners,
// then everything zooms into the camera to open on the next shot. About 2.8 s.
// text = "TITLE|subtitle" (default "CRASH TEST|with Dudu"); images[0] = the cut-out photo (see-through png);
// label = "impact,zoomOut" in seconds from the start (defaults 0.7, 2.4).
const TARGET = ({size, spin}: {size: number; spin: number}) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{rotate: `${spin}deg`, filter: `drop-shadow(0 6px 12px ${colors.darkPurple}66)`}}>
    <circle cx={50} cy={50} r={47} fill={colors.lilacMist} stroke={colors.darkPurple} strokeWidth={5} />
    <path d="M50 50 L50 5 A45 45 0 0 1 95 50 Z" fill={colors.orange} />
    <path d="M50 50 L50 95 A45 45 0 0 1 5 50 Z" fill={colors.orange} />
    <path d="M50 50 L95 50 A45 45 0 0 1 50 95 Z" fill={colors.darkPurple} />
    <path d="M50 50 L5 50 A45 45 0 0 1 50 5 Z" fill={colors.darkPurple} />
    <circle cx={50} cy={50} r={47} fill="none" stroke={colors.darkPurple} strokeWidth={5} />
    <circle cx={50} cy={50} r={9} fill={colors.lilacMist} stroke={colors.darkPurple} strokeWidth={4} />
  </svg>
);

const starPath = (n: number, r1: number, r2: number, seed: string) => {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 ? r2 * (0.8 + random(`${seed}-${i}`) * 0.35) : r1 * (0.85 + random(`${seed}-${i}`) * 0.3);
    pts.push(`${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`);
  }
  return `M${pts.join(' L')} Z`;
};

// ---------- Crash test jingle v2 (full screen), 2026-11-20 ----------
// Remade after "I don't like the animation design, please improve significantly and make more dynamic".
// A TV-on line opens on the liquid chrome (the face shot before ends with TV off); their sticker photo rockets in from
// the left (stretched, with a ghost trail and speed streaks) and crashes in the middle: soft white flash, camera punch
// and shake, the screen cracks, debris flies, two shockwave rings, a spinning sunburst and the orange impact star, a
// jelly wobble on the photo. Two crash tapes slide across their waist (hazard stripes, and a dark purple tape with
// "CRASH TEST" scrolling). "CRASH" and "TEST" drop in letter by letter with a spring bounce, each line shaking the
// screen; "with Dudu" springs in with a lime swoosh and sparkles; two target stickers slap on. Nothing stands still
// (sway, letter wave, scrolling tape) until a warp zoom into the camera with focus lines opens on the next shot.
// Same props as v1: text = "TITLE|subtitle" (one title line per word), images[0] = the cut-out photo,
// label = "impact,zoomOut" in seconds (defaults 0.7, 2.4; the jingle sounds are timed on 0.05, 0.7 and 1.57 s).
const JX = 490; // centre column, a little left of the middle (away from the app buttons)
const JY = 620; // impact point (middle of the photo)

const crackPath = (i: number, n: number) => {
  let a = (i / n) * Math.PI * 2 + (random(`ck-a-${i}`) - 0.5) * 0.5;
  const len = 560 + random(`ck-l-${i}`) * 520;
  let r = 150;
  const pts: string[] = [`${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`];
  let k = 0;
  while (r < len) {
    r += 70 + random(`ck-s-${i}-${k}`) * 70;
    a += (random(`ck-j-${i}-${k}`) - 0.5) * 0.32;
    pts.push(`${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`);
    k++;
  }
  return `M${pts.join(' L')}`;
};
const CRACKS = Array.from({length: 11}, (_, i) => crackPath(i, 11));

const DEBRIS = Array.from({length: 30}, (_, i) => ({
  a: random(`db-a-${i}`) * Math.PI * 2,
  v: 850 + random(`db-v-${i}`) * 1400,
  size: 16 + random(`db-s-${i}`) * 34,
  spin: (random(`db-r-${i}`) - 0.5) * 1500,
  kind: i % 3,
  col: [colors.orange, colors.lime, colors.lilacNew, colors.lilacMist][i % 4],
}));

const sparkle = (r: number) => `M0 ${-r} Q${r * 0.18} ${-r * 0.18} ${r} 0 Q${r * 0.18} ${r * 0.18} 0 ${r} Q${-r * 0.18} ${r * 0.18} ${-r} 0 Q${-r * 0.18} ${-r * 0.18} 0 ${-r} Z`;

const CrashTape: React.FC<{y: number; rot: number; slide: number; t: number; kind: 'hazard' | 'text'; dir: number}> = ({y, rot, slide, t, kind, dir}) => {
  const h = kind === 'hazard' ? 62 : 96;
  return (
    <div style={{position: 'absolute', left: -320, top: y - h / 2, width: 1720, height: h, rotate: `${rot}deg`, transform: `translateX(${slide}px)`, boxShadow: `0 14px 26px ${colors.darkPurple}77`}}>
      {kind === 'hazard' ? (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: `repeating-linear-gradient(-45deg, ${colors.orange} 0px, ${colors.orange} 30px, ${colors.darkPurple} 30px, ${colors.darkPurple} 60px)`,
            backgroundPosition: `${dir * t * 320}px 0px`,
            borderTop: `6px solid ${colors.darkPurple}`,
            borderBottom: `6px solid ${colors.darkPurple}`,
          }}
        />
      ) : (
        <div style={{position: 'absolute', inset: 0, background: colors.darkPurple, borderTop: `6px solid ${colors.orange}`, borderBottom: `6px solid ${colors.orange}`, overflow: 'hidden'}}>
          <div style={{position: 'absolute', top: 0, bottom: 0, left: -((t * 340) % 460) * dir - 460, display: 'flex', alignItems: 'center'}}>
            {Array.from({length: 6}, (_, i) => (
              <div key={i} style={{width: 460, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 34}}>
                <span style={{fontFamily: fonts.label, fontSize: 50, letterSpacing: 2, color: colors.lilacMist, whiteSpace: 'nowrap', lineHeight: 1}}>CRASH TEST</span>
                <span style={{width: 20, height: 20, background: colors.orange, rotate: '45deg', flexShrink: 0}} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export const CrashTestJingle: React.FC<EffectProps> = ({text, label, images}) => {
  const {frame, fps} = useProgress();
  const t = frame / fps;
  const [impact, zoomAt] = nums(label, [0.7, 2.4]);
  const [title = 'CRASH TEST', sub = 'with Dudu'] = (text || '').split('|').map((s) => s.trim());
  const lines = (title || 'CRASH TEST').split(/\s+/).filter(Boolean);
  const photo = images?.[0] || 'media/261120_whiteboard/261120_dudu_profile_cutout_v01.png';
  const after = t - impact;
  const hit = after >= 0;
  const spr = (at: number, config = {damping: 9, stiffness: 170, mass: 0.7}) => (t < at ? 0 : spring({frame: frame - Math.round(at * fps), fps, config}));
  const decay = (t0: number, dur: number) => (t >= t0 && t < t0 + dur ? 1 - (t - t0) / dur : 0);

  // TV-on opening: a bright line that opens up into the picture
  const open = interpolate(t, [0.02, 0.18], [0, 1], {...clamp, easing: easeOut});
  const lineW = interpolate(t, [0, 0.07], [0, 1080], {...clamp, easing: easeOut});
  const lineOp = interpolate(t, [0.12, 0.26], [1, 0], clamp);

  // photo flight
  // quad ease-in from just off screen, so they is seen speeding up for most of the flight
  const flyAt = (tt: number) => interpolate(tt, [0.06, impact], [0, 1], {...clamp, easing: Easing.in(Easing.quad)});
  const fly = flyAt(t);
  const flying = fly > 0 && fly < 1;
  const posX = (f: number) => interpolate(f, [0, 1], [-860, 0]);
  const posY = (f: number) => -Math.sin(f * Math.PI) * 110;
  const photoH = 680;
  const photoW = Math.round(photoH * (1036 / 1230));
  const wob = hit && after < 0.9 ? Math.sin(after * 24) * Math.exp(-after * 6) : 0;
  const idle = hit ? Math.min(1, after * 3) : 0;
  const prot = hit ? -4 + Math.sin(after * 3) * 2.6 * idle : interpolate(fly, [0, 1], [-42, -4]);
  const psx = hit ? 1 + 0.2 * wob : 1 + 0.3 * fly;
  const psy = hit ? 1 - 0.16 * wob : 1 - 0.1 * fly;
  const bob = hit ? Math.sin(after * 3.6) * 8 * idle : 0;

  // title timing
  const tStart = impact + 0.2;
  const lineAt = (li: number) => tStart + li * 0.22;
  const step = 0.04;
  const lands = lines.map((w, li) => lineAt(li) + (w.length - 1) * step + 0.14);
  const subAt = Math.max(impact + 0.66, lands[lands.length - 1] - 0.02);

  // camera: punch, shake (impact and each title line), warp zoom at the end
  const punch = hit ? interpolate(after, [0, 0.04, 0.38], [1, 1.13, 1], {...clamp, easing: easeOut}) : 1;
  let amp = 30 * Math.pow(decay(impact, 0.5), 1.5);
  lands.forEach((l) => (amp += 11 * decay(l, 0.18)));
  amp += 6 * decay(subAt + 0.18, 0.15);
  const shx = amp * Math.sin(frame * 2.7);
  const shy = amp * Math.cos(frame * 3.9);
  const shr = amp * 0.07 * Math.sin(frame * 1.9);
  const z = interpolate(t, [zoomAt, zoomAt + 0.4], [0, 1], {...clamp, easing: easeIn});
  const sceneScale = punch * (1 + z * 3.6);
  const sceneFade = interpolate(t, [zoomAt + 0.24, zoomAt + 0.4], [1, 0], clamp);

  // impact pieces
  const burst = hit ? interpolate(after, [0, 0.12, 0.3], [0, 1.22, 1], {...clamp, easing: easeOut}) : 0;
  const pulse = 1 + 0.035 * Math.sin(after * 11);
  const crackDraw = hit ? interpolate(after, [0, 0.14], [0, 1], {...clamp, easing: easeOut}) : 0;
  const crackOp = interpolate(after, [0.9, 1.35], [1, 0], clamp);
  const flash = hit ? interpolate(after, [0, 0.13], [0.6, 0], clamp) : 0;
  const streaks = flying ? 1 : hit ? interpolate(after, [0, 0.18], [1, 0], clamp) : 0;
  const focusImpact = hit ? interpolate(after, [0, 0.05, 0.3], [0, 0.7, 0], clamp) : 0;
  const focus = Math.max(focusImpact, z * 0.9);

  // tapes
  const tapeA = hit ? interpolate(after, [0.04, 0.34], [-1900, 0], {...clamp, easing: easeOut}) : -1900;
  const tapeB = hit ? interpolate(after, [0.12, 0.42], [1900, 0], {...clamp, easing: easeOut}) : 1900;

  // stickers
  const tg1 = spr(impact + 0.14, {damping: 11, stiffness: 220, mass: 0.6});
  const tg2 = spr(impact + 0.26, {damping: 11, stiffness: 220, mass: 0.6});

  // subtitle
  const subK = spr(subAt, {damping: 8, stiffness: 160, mass: 0.7});
  const swoosh = interpolate(t, [subAt + 0.16, subAt + 0.42], [0, 1], {...clamp, easing: easeOut});
  const spk = spr(subAt + 0.2, {damping: 7, stiffness: 200, mass: 0.5});

  const photoAt = (f: number, extra: React.CSSProperties = {}) => ({
    position: 'absolute' as const,
    left: JX - photoW / 2 + posX(f),
    top: JY - photoH / 2 + posY(f),
    width: photoW,
    height: photoH,
    WebkitMaskImage: 'linear-gradient(180deg, #000 80%, transparent 100%)',
    ...extra,
  });

  return (
    <AbsoluteFill style={{background: colors.darkPurple, overflow: 'hidden'}}>
      <AbsoluteFill style={{clipPath: `inset(${(1 - open) * 50}% 0% ${(1 - open) * 50}% 0%)`}}>
        <AbsoluteFill
          style={{
            opacity: sceneFade,
            transform: `translate(${shx}px, ${shy}px) rotate(${shr}deg) scale(${sceneScale})`,
            transformOrigin: `${JX}px 520px`,
            filter: z > 0.05 ? `blur(${z * 12}px)` : undefined,
          }}
        >
          {/* background, drifting */}
          <AbsoluteFill style={{transform: `scale(${1.2 - 0.12 * Math.min(1, t / 1.2)}) translateX(${(1 - fly) * -70}px)`}}>
            <LiquidChrome veil={0.2} />
          </AbsoluteFill>

          {/* sunburst behind everything after the crash */}
          {burst > 0 ? (
            <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
              <g transform={`translate(${JX} ${JY}) rotate(${after * 22}) scale(${Math.min(1, burst)})`}>
                {Array.from({length: 18}, (_, i) => {
                  const a1 = (i / 18) * Math.PI * 2;
                  const a2 = a1 + Math.PI / 18;
                  const R = 1600;
                  return <path key={i} d={`M0 0 L${Math.cos(a1) * R} ${Math.sin(a1) * R} L${Math.cos(a2) * R} ${Math.sin(a2) * R} Z`} fill={i % 2 ? colors.lilacNew : colors.lilacMist} opacity={i % 2 ? 0.3 : 0.16} />;
                })}
              </g>
            </svg>
          ) : null}

          {/* speed streaks across the screen while they flies */}
          {streaks > 0
            ? Array.from({length: 13}, (_, i) => {
                const y = 220 + i * 118 + random(`ss-${i}`) * 50;
                const len = 280 + random(`ssl-${i}`) * 440;
                const x = ((t * 3800 + random(`ssx-${i}`) * 2600) % 2700) - 1000;
                return <div key={`s${i}`} style={{position: 'absolute', left: x, top: y, width: len, height: 7 + random(`ssh-${i}`) * 9, borderRadius: 8, background: i % 3 === 0 ? colors.orange : colors.lilacMist, opacity: 0.7 * streaks}} />;
              })
            : null}

          {/* impact star, rings, cracks */}
          {burst > 0 ? (
            <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
              <g transform={`translate(${JX} ${JY}) scale(${burst * pulse}) rotate(${after * 30})`}>
                <path d={starPath(14, 500, 320, 'st-v2')} fill={colors.orange} stroke={colors.darkPurple} strokeWidth={12} strokeLinejoin="round" />
                <path d={starPath(14, 360, 240, 'st2-v2')} fill={colors.lime} stroke={colors.darkPurple} strokeWidth={6} strokeLinejoin="round" />
              </g>
              {[0, 0.09].map((d, k) => {
                const r = interpolate(after - d, [0, 0.5], [0, 1], {...clamp, easing: easeOut});
                return after - d >= 0 && r < 1 ? <circle key={k} cx={JX} cy={JY} r={180 + r * 760} fill="none" stroke={k ? colors.orange : colors.lilacMist} strokeWidth={30 * (1 - r)} opacity={1 - r} /> : null;
              })}
              <g transform={`translate(${JX} ${JY})`} opacity={crackOp}>
                {CRACKS.map((d, i) => (
                  <g key={i}>
                    <path d={d} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - crackDraw} fill="none" stroke={colors.darkPurple} strokeWidth={15} strokeLinejoin="round" strokeLinecap="round" />
                    <path d={d} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - crackDraw} fill="none" stroke="#FFFFFF" strokeWidth={6} strokeLinejoin="round" strokeLinecap="round" />
                  </g>
                ))}
              </g>
            </svg>
          ) : null}

          {/* trail lines and ghost copies behind the flying photo */}
          {streaks > 0
            ? Array.from({length: 8}, (_, i) => {
                const y = JY - 260 + i * 70 + posY(fly) + random(`tl-${i}`) * 30;
                const len = 300 + random(`tll-${i}`) * 360;
                const x = JX + posX(fly) - photoW / 2 - len + 40 - random(`tlx-${i}`) * 100;
                return <div key={`t${i}`} style={{position: 'absolute', left: x, top: y, width: len, height: 12, borderRadius: 6, background: i % 2 ? colors.lilacMist : colors.lime, opacity: 0.9 * streaks}} />;
              })
            : null}
          {flying
            ? [3, 2, 1].map((k) => {
                const f = flyAt(t - k * 0.035);
                return f > 0 ? (
                  <div key={`g${k}`} style={photoAt(f, {opacity: 0.4 - k * 0.1, rotate: `${interpolate(f, [0, 1], [-42, -4])}deg`, transform: `scale(${1 + 0.3 * f}, ${1 - 0.1 * f})`})}>
                    <Img src={staticFile(photo)} style={{width: '100%', height: '100%', objectFit: 'contain'}} />
                  </div>
                ) : null;
              })
            : null}

          {/* the photo */}
          {fly > 0 ? (
            <div
              style={photoAt(fly, {
                top: JY - photoH / 2 + posY(fly) + bob,
                rotate: `${prot}deg`,
                transform: `scale(${psx}, ${psy})`,
                transformOrigin: '50% 60%',
                filter: `drop-shadow(0 20px 32px ${colors.darkPurple}AA)`,
              })}
            >
              <Img src={staticFile(photo)} style={{width: '100%', height: '100%', objectFit: 'contain'}} />
            </div>
          ) : null}

          {/* crash tapes across their waist */}
          {hit ? (
            <>
              <CrashTape y={862} rot={-6} slide={tapeA} t={t} kind="hazard" dir={1} />
              <CrashTape y={942} rot={3} slide={tapeB} t={t} kind="text" dir={-1} />
            </>
          ) : null}

          {/* target stickers slap on */}
          {tg1 > 0 ? (
            <div style={{position: 'absolute', left: 105, top: 285, scale: 2.4 - 1.4 * tg1, opacity: Math.min(1, tg1 * 3)}}>
              <TARGET size={150} spin={t * 220} />
            </div>
          ) : null}
          {tg2 > 0 ? (
            <div style={{position: 'absolute', left: 800, top: 330, scale: 2.4 - 1.4 * tg2, opacity: Math.min(1, tg2 * 3)}}>
              <TARGET size={125} spin={-t * 280 + 40} />
            </div>
          ) : null}

          {/* debris */}
          {hit && after < 1.4 ? (
            <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
              {DEBRIS.map((p, i) => {
                // they start on a ring around the photo, so nothing covers their face
                const x = JX + Math.cos(p.a) * (300 + p.v * after);
                const y = JY + Math.sin(p.a) * (330 + p.v * after * 0.9) + 0.5 * 2600 * after * after;
                const op = interpolate(after, [0.85, 1.3], [1, 0], clamp);
                const s = p.size;
                const shape = p.kind === 0 ? <rect x={-s / 2} y={-s / 3} width={s} height={(s * 2) / 3} rx={4} /> : p.kind === 1 ? <path d={`M0 ${-s / 2} L${s / 2} ${s / 2} L${-s / 2} ${s / 2} Z`} /> : <path d={sparkle(s / 2)} />;
                return (
                  <g key={i} transform={`translate(${x} ${y}) rotate(${p.spin * after})`} opacity={op} fill={p.col} stroke={colors.darkPurple} strokeWidth={4} strokeLinejoin="round">
                    {shape}
                  </g>
                );
              })}
            </svg>
          ) : null}

          {/* title, one word per line, letters drop in with a bounce */}
          {lines.map((w, li) => {
            const size = Math.min(230, 800 / (w.length * 0.56));
            const top = 990 + li * size * 0.86;
            return (
              <div key={li} style={{position: 'absolute', left: JX - 520, width: 1040, top, textAlign: 'center', whiteSpace: 'nowrap', fontFamily: fonts.title, fontSize: size, lineHeight: 1}}>
                {[...w].map((ch, i) => {
                  const at = lineAt(li) + i * step;
                  const s = spr(at);
                  const settle = Math.max(0, Math.min(1, (t - at - 0.35) * 3));
                  const wave = Math.sin(t * 7 - i * 0.7 - li * 1.3) * 8 * settle;
                  const over = s - 1; // > 0 while it squashes on landing
                  return (
                    <span
                      key={i}
                      style={{
                        display: 'inline-block',
                        // stamps in from the camera with a short drop (a long drop crossed their face)
                        opacity: t < at ? 0 : Math.min(1, (t - at) * 20),
                        transformOrigin: '50% 70%',
                        transform: `translateY(${(1 - s) * -130 + wave}px) rotate(${(1 - s) * (i % 2 ? 24 : -20)}deg) scale(${(1 + Math.max(0, 1 - s) * 1.3) * (1 + Math.max(0, over) * 0.6)}, ${(1 + Math.max(0, 1 - s) * 1.3) * (1 - Math.max(0, over) * 0.9)})`,
                        ...edged(10),
                        textShadow: `0 10px 0 ${colors.darkPurple}, 0 22px 28px ${colors.darkPurple}99`,
                      }}
                    >
                      {ch}
                    </span>
                  );
                })}
              </div>
            );
          })}

          {/* lime swoosh under the subtitle */}
          {swoosh > 0 ? (
            <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, transform: 'translateY(10px)'}}>
              <path d={`M${JX - 210} 1508 C ${JX - 60} 1490, ${JX + 140} 1478, ${JX + 300} 1462`} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - swoosh} fill="none" stroke={colors.darkPurple} strokeWidth={22} strokeLinecap="round" />
              <path d={`M${JX - 210} 1508 C ${JX - 60} 1490, ${JX + 140} 1478, ${JX + 300} 1462`} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - swoosh} fill="none" stroke={colors.lime} strokeWidth={11} strokeLinecap="round" />
            </svg>
          ) : null}

          {/* subtitle springs in */}
          {subK > 0 ? (
            <div
              style={{
                position: 'absolute',
                left: JX + 40 - 450,
                width: 900,
                top: 1342,
                textAlign: 'center',
                whiteSpace: 'nowrap',
                fontFamily: fonts.subtitle,
                fontSize: 148,
                lineHeight: 1,
                transform: `scale(${subK}) rotate(${-6 + (1 - subK) * -30 + Math.sin(t * 5) * 1.5 * Math.min(1, Math.max(0, (t - subAt - 0.4) * 3))}deg)`,
                ...edged(4.5, colors.orange),
                textShadow: `0 7px 0 ${colors.darkPurple}`,
              }}
            >
              {sub}
            </div>
          ) : null}

          {/* sparkles around the subtitle */}
          {spk > 0 ? (
            <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
              {[
                [JX + 330, 1340, 34, 0],
                [JX + 362, 1436, 22, 1],
                [JX - 300, 1368, 26, 2],
              ].map(([x, y, r, k]) => (
                <path key={k} d={sparkle(r)} transform={`translate(${x} ${y}) scale(${spk * (1 + 0.18 * Math.sin(t * 9 + k * 2))}) rotate(${t * 90 + k * 30})`} fill={colors.lime} stroke={colors.darkPurple} strokeWidth={4} strokeLinejoin="round" />
              ))}
            </svg>
          ) : null}
        </AbsoluteFill>

        {/* soft white flash on the crash */}
        {flash > 0 ? <AbsoluteFill style={{background: '#FFFFFF', opacity: flash}} /> : null}

        {/* focus lines: a quick burst on the crash, then the warp into the next shot */}
        {focus > 0 ? (
          <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
            {Array.from({length: 44}, (_, i) => {
              const a = (i / 44) * Math.PI * 2 + random(`fl-${i}`) * 0.1;
              const rin = (z > 0 ? 980 - 520 * z : 820) + random(`flr-${i}`) * 160;
              const R = 1500;
              const w = 0.012 + random(`flw-${i}`) * 0.014;
              const cy = z > 0 ? 520 : JY;
              return (
                <path
                  key={i}
                  d={`M${JX + Math.cos(a) * rin} ${cy + Math.sin(a) * rin} L${JX + Math.cos(a - w) * R} ${cy + Math.sin(a - w) * R} L${JX + Math.cos(a + w) * R} ${cy + Math.sin(a + w) * R} Z`}
                  fill={i % 4 === 0 ? colors.orange : colors.lilacMist}
                  opacity={focus}
                />
              );
            })}
          </svg>
        ) : null}

        {/* TV-on line */}
        {lineOp > 0 ? <div style={{position: 'absolute', left: 540 - lineW / 2, width: lineW, top: 954, height: 12, borderRadius: 6, background: '#FFFFFF', boxShadow: `0 0 30px 10px ${colors.lilacNew}`, opacity: lineOp}} /> : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// v1 of the jingle (kept, not used by the video any more).
export const CrashTestJingleV1: React.FC<EffectProps> = ({text, label, images}) => {
  const {frame, fps} = useProgress();
  const t = frame / fps;
  const [impact, zoomAt] = nums(label, [0.7, 2.4]);
  const [title = 'CRASH TEST', sub = 'with Dudu'] = (text || '').split('|').map((s) => s.trim());
  const photo = images?.[0] || 'media/261120_whiteboard/261120_dudu_profile_cutout_v01.png';

  // whole-scene shake after the impact, fading out
  const sh = t >= impact && t < impact + 0.4 ? (1 - (t - impact) / 0.4) * 22 : 0;
  const shx = sh * Math.sin(frame * 2.7);
  const shy = sh * Math.cos(frame * 3.9);
  // final zoom into the camera
  const z = interpolate(t, [zoomAt, zoomAt + 0.4], [0, 1], {...clamp, easing: easeIn});
  const sceneScale = 1 + z * 3.2;
  const sceneFade = interpolate(t, [zoomAt + 0.22, zoomAt + 0.4], [1, 0], clamp);
  const bgIn = interpolate(t, [0, 0.25], [0, 1], {...clamp, easing: easeOut});

  // photo flight: from far left, tilted, to the middle; squash on impact
  const fly = interpolate(t, [0.12, impact], [0, 1], {...clamp, easing: easeIn});
  const px = interpolate(fly, [0, 1], [-1150, 0]);
  const prot = interpolate(fly, [0, 1], [-28, -4]);
  const after = t - impact;
  const squash = after >= 0 && after < 0.35 ? Math.sin((after / 0.35) * Math.PI) * Math.exp(-after * 6) : 0;
  const photoH = 760;
  const photoW = Math.round(photoH * (1036 / 1230));

  // impact star and ring
  const star = after < 0 ? 0 : interpolate(after, [0, 0.12, 0.3], [0, 1.18, 1], {...clamp, easing: easeOut});
  const ring = after < 0 ? 0 : interpolate(after, [0, 0.45], [0, 1], clamp);

  // title letters stamp one by one
  const letters = [...title];
  const tStart = impact + 0.25;
  const step = 0.055;
  const subK = interpolate(t, [tStart + letters.length * step + 0.12, tStart + letters.length * step + 0.52], [0, 1], {...clamp, easing: bounceSettle});

  // speed lines behind the flying photo
  const lines = fly > 0 && fly < 1 ? 1 : after >= 0 && after < 0.15 ? 1 - after / 0.15 : 0;

  // target marks
  const tg = interpolate(t, [0.1, 0.5], [0, 1], {...clamp, easing: bounceSettle});

  return (
    <AbsoluteFill style={{background: colors.darkPurple, overflow: 'hidden'}}>
      <AbsoluteFill style={{opacity: sceneFade, transform: `translate(${shx}px, ${shy}px) scale(${sceneScale})`, transformOrigin: '540px 760px', filter: z > 0.05 ? `blur(${z * 10}px)` : undefined}}>
        <AbsoluteFill style={{opacity: bgIn, transform: `scale(${1.15 - 0.15 * bgIn})`}}>
          <LiquidChrome veil={0.22} />
        </AbsoluteFill>

        {/* speed lines */}
        {lines > 0
          ? Array.from({length: 9}, (_, i) => {
              const y = 380 + i * 80 + random(`sl-${i}`) * 40;
              const len = 260 + random(`sll-${i}`) * 320;
              const x = 540 + px - photoW / 2 - len - 40 - random(`slx-${i}`) * 120;
              return <div key={i} style={{position: 'absolute', left: x, top: y, width: len, height: 10, borderRadius: 5, background: i % 3 === 0 ? colors.orange : colors.lilacMist, opacity: 0.85 * lines}} />;
            })
          : null}

        {/* impact star + ring behind the photo */}
        {star > 0 ? (
          <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
            <g transform={`translate(540 720) scale(${star}) rotate(${after * 25})`}>
              <path d={starPath(12, 470, 300, 'st')} fill={colors.orange} stroke={colors.darkPurple} strokeWidth={10} strokeLinejoin="round" />
              <path d={starPath(12, 330, 220, 'st2')} fill={colors.lime} opacity={0.9} />
            </g>
            <circle cx={540} cy={720} r={200 + ring * 420} fill="none" stroke={colors.lilacMist} strokeWidth={26 * (1 - ring)} opacity={1 - ring} />
          </svg>
        ) : null}

        {/* the photo */}
        <div
          style={{
            position: 'absolute',
            left: 540 - photoW / 2 + px,
            top: 1090 - photoH,
            width: photoW,
            height: photoH,
            rotate: `${prot}deg`,
            transform: `scale(${1 + squash * 0.14}, ${1 - squash * 0.12})`,
            transformOrigin: '50% 100%',
            filter: `drop-shadow(0 18px 30px ${colors.darkPurple}AA)`,
            WebkitMaskImage: 'linear-gradient(180deg, #000 82%, transparent 100%)',
          }}
        >
          <Img src={staticFile(photo)} style={{width: '100%', height: '100%', objectFit: 'contain'}} />
        </div>

        {/* target marks, top corners inside the safe zone */}
        {tg > 0 ? (
          <>
            <div style={{position: 'absolute', left: 95, top: 290, scale: tg}}>
              <TARGET size={150} spin={t * 240} />
            </div>
            <div style={{position: 'absolute', left: 820, top: 300, scale: tg}}>
              <TARGET size={130} spin={-t * 300 + 40} />
            </div>
          </>
        ) : null}

        {/* title, letter by letter */}
        <div style={{position: 'absolute', left: 0, right: 0, top: 1105, textAlign: 'center', whiteSpace: 'nowrap', fontFamily: fonts.title, fontSize: 150, lineHeight: 1}}>
          {letters.map((ch, i) => {
            const at = tStart + i * step;
            const k = interpolate(t, [at, at + 0.16], [0, 1], {...clamp, easing: easeOut});
            const op = t < at ? 0 : 1;
            return (
              <span
                key={i}
                style={{
                  display: 'inline-block',
                  minWidth: ch === ' ' ? 40 : undefined,
                  opacity: op,
                  transform: `scale(${2.3 - 1.3 * k}) rotate(${(1 - k) * (i % 2 ? 14 : -14)}deg)`,
                  ...edged(9),
                  textShadow: `0 6px 16px ${colors.darkPurple}66`,
                }}
              >
                {ch === ' ' ? ' ' : ch}
              </span>
            );
          })}
        </div>

        {/* subtitle bounces in */}
        {subK > 0 ? (
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: 1290,
              textAlign: 'center',
              fontFamily: fonts.subtitle,
              fontSize: 120,
              lineHeight: 1,
              rotate: '-3deg',
              transform: `translateY(${(1 - subK) * 140}px) scale(${0.4 + 0.6 * subK})`,
              opacity: Math.min(1, subK * 2),
              ...edged(4, colors.orange),
            }}
          >
            {sub}
          </div>
        ) : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------- TV fast-forward (over the footage) ----------
// Old TV look over sped-up footage: thin scan lines, a soft rolling band, grain, a tracking line, and a
// "▶▶ x21" counter on a dark purple pill at the top left inside the safe zone. The counter can change during the
// item (one long fast-forward over several speeds): text = "seconds:factor|seconds:factor..." from the item start
// (for example "0:14|1.2:4|1.66:13"; one number alone = one speed, default 21). When it goes up, it counts up.
// label = "x,y" of the pill (default 90,300). The lines come in fast and clear off in the last 0.2 s.
export const TvFastForward: React.FC<EffectProps> = ({text, label}) => {
  const {frame, fps, d} = useProgress();
  const t = frame / fps;
  const total = d / fps;
  const [x, y] = nums(label, [90, 300]);
  const steps = (text || '21')
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => (s.includes(':') ? s.split(':').map(Number) : [0, Number(s)]))
    .filter((p) => p.every(Number.isFinite)) as number[][];
  if (!steps.length) steps.push([0, 21]);
  // current counter value (counts up over 0.3 s when the speed rises)
  let value = steps[0][1];
  let bump = 0;
  for (let i = 0; i < steps.length; i++) {
    const [at, v] = steps[i];
    if (t < at) break;
    const prev = i > 0 ? steps[i - 1][1] : v;
    const k = interpolate(t, [at, at + 0.3], [0, 1], clamp);
    value = v > prev ? Math.round(prev + (v - prev) * k) : v;
    if (i > 0) bump = Math.max(bump, interpolate(t - at, [0, 0.08, 0.25], [0, 1, 0], clamp));
  }
  const inK = interpolate(t, [0, 0.12], [0, 1], clamp);
  const outK = interpolate(t, [total - 0.2, total], [1, 0], clamp);
  const k = Math.min(inK, outK);
  const pillIn = interpolate(t, [0, 0.25], [0, 1], {...clamp, easing: bounceSettle});
  const band = ((t * 2.4) % 1) * 2300 - 300;
  const track = ((t * 1.3 + 0.4) % 1) * 1920;
  const seed = frame % 7;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <AbsoluteFill style={{opacity: k}}>
        {/* scan lines */}
        <AbsoluteFill style={{background: `repeating-linear-gradient(180deg, ${colors.darkPurple}3A 0px, ${colors.darkPurple}3A 2px, transparent 2px, transparent 7px)`}} />
        {/* rolling band */}
        <div style={{position: 'absolute', left: 0, right: 0, top: band, height: 170, background: `linear-gradient(180deg, transparent, ${colors.lilacMist}40 45%, ${colors.lilacMist}55 50%, ${colors.lilacMist}40 55%, transparent)`, filter: 'blur(6px)'}} />
        {/* tracking line */}
        <div style={{position: 'absolute', left: 0, right: 0, top: track, height: 7, background: colors.lilacMist, opacity: 0.45, filter: 'blur(1px)'}} />
        <div style={{position: 'absolute', left: 0, right: 0, top: track + 14, height: 3, background: colors.lilacNew, opacity: 0.35}} />
        {/* grain */}
        <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: 0.22, mixBlendMode: 'overlay'}}>
          <filter id={`tvff-grain-${seed}`}>
            <feTurbulence type="fractalNoise" baseFrequency={0.85} numOctaves={2} seed={seed} />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <rect width={1080} height={1920} filter={`url(#tvff-grain-${seed})`} />
        </svg>
        {/* soft dark purple edges, like an old screen */}
        <AbsoluteFill style={{background: `radial-gradient(ellipse 75% 60% at 50% 50%, transparent 60%, ${colors.darkPurple}88 100%)`}} />
      </AbsoluteFill>
      {/* counter pill */}
      <div
        style={{
          position: 'absolute',
          left: x,
          top: y,
          display: 'flex',
          alignItems: 'center',
          gap: 16,
          padding: '16px 28px 16px 24px',
          borderRadius: 999,
          background: colors.darkPurple,
          border: `3px solid ${colors.lilacNew}`,
          boxShadow: `0 10px 24px ${colors.darkPurple}88`,
          transformOrigin: '0% 50%',
          transform: `scale(${(0.5 + 0.5 * pillIn) * (1 + bump * 0.12)})`,
          opacity: Math.min(1, pillIn * 2) * outK,
        }}
      >
        <svg width={58} height={36} viewBox="0 0 58 36" style={{opacity: frame % 16 < 11 ? 1 : 0.55}}>
          <path d="M2 2 L28 18 L2 34 Z" fill={colors.lightLilacNew} />
          <path d="M28 2 L54 18 L28 34 Z" fill={colors.lightLilacNew} />
        </svg>
        <div style={{fontFamily: fonts.label, fontSize: 44, letterSpacing: 1, color: colors.lightLilacNew, lineHeight: 1}}>X{value}</div>
      </div>
    </AbsoluteFill>
  );
};

// ---------- Whiteboard title (hook title, over any video) ----------
// 2026-11-20, made for the hook of "Claude Whiteboard crash test" ("Add a proper cool animation" on the title).
// A two-line title that behaves like a whiteboard: line 1 drops in letter by letter with a bounce, a whiteboard
// marker writes line 2 from left to right, draws an orange swoosh under it and flicks away with sparkles, a light
// glint runs over the title, it floats gently, and at the end a whiteboard eraser wipes it off from left to right.
// Title look: Fredoka, light lilac with a dark purple edge and a soft shadow (title on video).
// text = "line 1|line 2" (default "Claude|Whiteboard"); label = "x,y,size" = centre of the stack and letter size
// in px (defaults 508, 406, 114). The eraser starts 0.42 s before the end.
const WbMarker = ({tilt}: {tilt: number}) => (
  <svg width={250} height={70} viewBox="0 0 250 70" style={{position: 'absolute', left: 0, top: 0, transformOrigin: '6px 35px', rotate: `${tilt}deg`, filter: `drop-shadow(0 10px 14px ${colors.darkPurple}66)`}}>
    {/* nib, collar, lilac mist body with a light rim, orange cap and clip */}
    <path d="M2 35 L22 26 L22 44 Z" fill={colors.orange} stroke={colors.darkPurple} strokeWidth={3} strokeLinejoin="round" />
    <rect x={20} y={22} width={22} height={26} rx={4} fill={colors.darkPurple} />
    <rect x={40} y={16} width={150} height={38} rx={12} fill={colors.lilacMist} stroke={colors.darkPurple} strokeWidth={3.5} />
    <rect x={50} y={21} width={128} height={7} rx={3.5} fill="#FFFFFF" opacity={0.9} />
    <rect x={182} y={13} width={64} height={44} rx={14} fill={colors.orange} stroke={colors.darkPurple} strokeWidth={3.5} />
    <rect x={196} y={6} width={44} height={10} rx={5} fill={colors.orange} stroke={colors.darkPurple} strokeWidth={3} />
  </svg>
);
const WbEraser = () => (
  <svg width={250} height={130} viewBox="0 0 250 130" style={{filter: `drop-shadow(0 14px 18px ${colors.darkPurple}70)`}}>
    <rect x={6} y={6} width={238} height={78} rx={22} fill={colors.lilacMist} stroke={colors.darkPurple} strokeWidth={4} />
    <rect x={20} y={14} width={210} height={12} rx={6} fill="#FFFFFF" opacity={0.95} />
    <rect x={10} y={80} width={230} height={42} rx={12} fill={colors.darkPurple} />
    <path d="M24 98 H226 M24 110 H226" stroke={colors.lilacNew} strokeWidth={3} strokeDasharray="10 8" opacity={0.6} />
  </svg>
);
const WbSpark = ({size, color}: {size: number; color: string}) => (
  <svg width={size} height={size} viewBox="0 0 100 100">
    <path d="M50 2 C55 38 62 45 98 50 C62 55 55 62 50 98 C45 62 38 55 2 50 C38 45 45 38 50 2Z" fill={color} stroke={colors.darkPurple} strokeWidth={5} />
  </svg>
);
export const WhiteboardTitle: React.FC<EffectProps> = ({text, label}) => {
  const {frame, fps, d} = useProgress();
  const t = frame / fps;
  const T = d / fps;
  const [cx, cy, size] = nums(label, [508, 406, 114]);
  const [l1, l2] = (text || 'Claude|Whiteboard').split('|').map((s) => s.trim());
  const E = (a: number, b: number, easing: (x: number) => number = easeOut) => interpolate(t, [a, Math.max(a + 0.001, b)], [0, 1], {...clamp, easing});
  const inOut = Easing.inOut(Easing.cubic);
  const letter: React.CSSProperties = {fontFamily: fonts.title, fontSize: size, lineHeight: 0.85, whiteSpace: 'nowrap', ...edged(4.5)};

  // Line 1: letters drop in one by one (0 to 0.5 s).
  const chars = Array.from(l1 || '');
  // Line 2: written by the marker (0.22 to 0.95 s), then the orange swoosh under it (0.9 to 1.22 s).
  const write = E(0.22, 0.95, inOut);
  const swoosh = E(0.9, 1.22, inOut);
  const flick = E(1.22, 1.5, easeIn);
  // Marker position in % of the line 2 box: rides the writing edge, then runs along the swoosh, then flicks away.
  const markerOn = t >= 0.1 && flick < 1;
  const enter = E(0.1, 0.24);
  const writing = t < 0.95;
  const mx = writing ? write * 100 : 4 + swoosh * 96;
  const my = writing ? 52 + Math.sin(t * 46) * 9 : 118 + Math.sin(swoosh * Math.PI * 2) * 4;
  // Glint, float, eraser.
  const glint = E(1.3, 1.45) * (1 - E(1.45, 1.75));
  const float = Math.sin(Math.max(0, t - 1.2) * 3.2) * 5 * E(1.2, 1.5);
  const eraseA = T - 0.42;
  const erase = E(eraseA, T - 0.04, inOut);
  const eraserIn = E(eraseA - 0.12, eraseA);
  const ex = -12 + erase * 124; // % of the stack box
  const stackW = 940;
  const m2 = `linear-gradient(90deg, black ${write * 112 - 9}%, transparent ${write * 112}%)`;
  const mErase = erase > 0 ? `linear-gradient(100deg, transparent ${ex - 2}%, black ${ex + 6}%)` : undefined;
  const sparkles = [
    {x: 102, y: 108, s: 66, at: 1.2, c: colors.lime},
    {x: 95, y: 150, s: 38, at: 1.27, c: colors.orange},
    {x: 16, y: -118, s: 50, at: 1.32, c: colors.lime},
  ];

  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: cx - stackW / 2, top: cy, width: stackW, translate: `0 calc(-50% + ${float}px)`, display: 'flex', flexDirection: 'column', alignItems: 'center', filter: `drop-shadow(0 5px 18px rgba(69,39,133,0.45)) brightness(${1 + glint * 0.45})`, maskImage: mErase, WebkitMaskImage: mErase}}>
        {/* line 1 */}
        <div style={{display: 'flex', ...letter}}>
          {chars.map((c, i) => {
            const at = i * 0.045;
            const p = E(at, at + 0.42, bounceSettle);
            const r = (random(`wbt-${i}`) - 0.5) * 30;
            return (
              <span key={i} style={{display: 'inline-block', whiteSpace: 'pre', opacity: Math.min(1, E(at, at + 0.08) * 1.2), translate: `0 ${(1 - p) * -90}px`, scale: 0.4 + 0.6 * p, rotate: `${r * (1 - p)}deg`}}>
                {c}
              </span>
            );
          })}
        </div>
        {/* line 2, its swoosh, the marker and the sparkles share one box */}
        <div style={{position: 'relative', display: 'inline-block'}}>
          <div style={{...letter, maskImage: m2, WebkitMaskImage: m2, padding: '0 14px'}}>{l2}</div>
          <svg viewBox="0 0 600 60" preserveAspectRatio="none" style={{position: 'absolute', left: '3%', width: '94%', top: '100%', height: size * 0.42, overflow: 'visible', marginTop: -size * 0.08}}>
            <path d="M8 38 C120 14 260 52 380 30 S540 18 592 26" fill="none" stroke={colors.darkPurple} strokeWidth={24} strokeLinecap="round" pathLength={100} strokeDasharray={100} strokeDashoffset={100 * (1 - swoosh)} opacity={swoosh > 0 ? 1 : 0} />
            <path d="M8 38 C120 14 260 52 380 30 S540 18 592 26" fill="none" stroke={colors.orange} strokeWidth={13} strokeLinecap="round" pathLength={100} strokeDasharray={100} strokeDashoffset={100 * (1 - swoosh)} opacity={swoosh > 0 ? 1 : 0} />
          </svg>
          {sparkles.map((s, i) => {
            const p = E(s.at, s.at + 0.35, bounceSettle);
            const tw = 1 + 0.12 * Math.sin((t - s.at) * 14 + i);
            return p <= 0 ? null : (
              <div key={i} style={{position: 'absolute', left: `${s.x}%`, top: `${s.y}%`, translate: '-50% -50%', scale: p * tw, rotate: `${(1 - p) * 90 + i * 12}deg`, opacity: Math.min(1, p * 2)}}>
                <WbSpark size={s.s} color={s.c} />
              </div>
            );
          })}
          {markerOn ? (
            <div style={{position: 'absolute', left: `${mx}%`, top: `${my}%`, width: 0, height: 0, opacity: enter * (1 - flick), translate: `${flick * 260}px ${flick * -220}px`}}>
              <div style={{position: 'absolute', left: -6, top: -35, scale: 0.6 + 0.4 * enter}}>
                <WbMarker tilt={-38 - flick * 50 + (writing ? Math.sin(t * 23) * 4 : 0)} />
              </div>
            </div>
          ) : null}
        </div>
      </div>
      {/* the eraser wipes the title off from left to right */}
      {t >= eraseA - 0.12 && erase < 1 ? (
        <div style={{position: 'absolute', left: cx - stackW / 2 + (ex / 100) * stackW, top: cy + float, translate: '-50% -50%', rotate: `${-10 + Math.sin(t * 30) * 3}deg`, scale: 0.7 + 0.3 * eraserIn, opacity: eraserIn * (1 - E(T - 0.12, T - 0.02))}}>
          <WbEraser />
        </div>
      ) : null}
      {/* light lilac dust behind the eraser */}
      {erase > 0 && erase < 1
        ? Array.from({length: 9}).map((_, i) => {
            const at = eraseA + (i / 9) * 0.34;
            const p = E(at, at + 0.3);
            if (p <= 0 || p >= 1) return null;
            const x0 = cx - stackW / 2 + ((-12 + ((at - eraseA) / 0.38) * 124) / 100) * stackW;
            const yy = cy + (random(`wbd-${i}`) - 0.5) * 150 + float;
            return <div key={i} style={{position: 'absolute', left: x0 - 30 * p, top: yy - 40 * p, width: 22 + 26 * p, height: 22 + 26 * p, borderRadius: '50%', background: colors.lightLilacNew, opacity: 0.85 * (1 - p), translate: '-50% -50%'}} />;
          })
        : null}
    </AbsoluteFill>
  );
};

// ---------- Whiteboard thumbnail card ----------
// 2026-11-20, made for "Claude Whiteboard crash test" ("Add an animation in the claude whiteboard thumbnail style").
// Copies the look of the Whiteboard tile and board thumbnails in Claude's Artifacts page, in brand colours (lilac in
// place of Claude's pink): the rounded Whiteboard tile (circle and square icon, three dots, pin) pops in, opens into a
// thumbnail card (lilac backdrop, white grid page, white name strip "Whiteboard / Claude · now"), and a "Claude"
// cursor draws on the page like Claude does: a circle, an arrow, a box, then an orange and a lime sticky note slap on
// with sparkles. The card floats gently and pops out in the last 0.3 s. About 3 s.
// text = "name|meta" (default "Whiteboard|Claude · now"); label = "x,y,width" = centre of the card and its width in px
// (defaults 470, 1390, 540; the card is 0.54 x its width tall).
const WbTileIcon = ({size}: {size: number}) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{filter: `drop-shadow(0 10px 16px ${colors.darkPurple}66)`}}>
    <rect x={3} y={3} width={94} height={94} rx={20} fill={colors.lilacNew} stroke="#FFFFFF" strokeWidth={3} />
    <rect x={10} y={8} width={80} height={10} rx={5} fill="#FFFFFF" opacity={0.45} />
    <circle cx={42} cy={44} r={17} fill="none" stroke={colors.darkPurple} strokeWidth={5} />
    <rect x={44} y={46} width={26} height={26} rx={5} fill={colors.lilacNew} stroke={colors.darkPurple} strokeWidth={5} />
    <path d="M14 16 h3 M21 16 h3 M28 16 h3" stroke={colors.darkPurple} strokeWidth={3.5} strokeLinecap="round" />
    <path d="M80 12 l6 6 M83 15 l-6 6 M78 19 l-4 4" stroke={colors.darkPurple} strokeWidth={3} strokeLinecap="round" />
  </svg>
);
const WbCursor = () => (
  <div style={{position: 'absolute', left: 0, top: 0}}>
    <svg width={34} height={40} viewBox="0 0 34 40" style={{position: 'absolute', left: -3, top: -2, filter: `drop-shadow(0 4px 6px ${colors.darkPurple}66)`}}>
      <path d="M3 2 L31 20 L18 22 L11 36 Z" fill={colors.orange} stroke={colors.darkPurple} strokeWidth={3} strokeLinejoin="round" />
    </svg>
    <div style={{position: 'absolute', left: 24, top: 30, padding: '5px 12px 4px', borderRadius: 999, background: colors.darkPurple, color: colors.lilacMist, fontFamily: fonts.label, fontSize: 19, letterSpacing: 1, whiteSpace: 'nowrap', boxShadow: `0 4px 10px ${colors.darkPurple}55`}}>
      CLAUDE
    </div>
  </div>
);
export const WhiteboardThumb: React.FC<EffectProps> = ({text, label}) => {
  const {frame, fps, d} = useProgress();
  const t = frame / fps;
  const T = d / fps;
  const [cx, cy, w] = nums(label, [470, 1390, 540]);
  const [name, meta] = (text || 'Whiteboard|Claude · now').split('|').map((s) => s.trim());
  const E = (a: number, b: number, easing: (x: number) => number = easeOut) => interpolate(t, [a, Math.max(a + 0.001, b)], [0, 1], {...clamp, easing});
  const inOut = Easing.inOut(Easing.cubic);
  const W = 540;
  const H = 292;
  const s = w / W;

  // 1. Tile pops in (0 to 0.32 s), 2. opens into the card (0.32 to 0.7 s).
  const tileIn = E(0, 0.32, bounceSettle);
  const open = E(0.3, 0.72, bounceSettle);
  const tileOut = E(0.34, 0.56);
  // 3. Drawing on the page: circle, arrow, box, then the sticky notes.
  const circ = E(0.78, 1.08, inOut);
  const arrow = E(1.08, 1.32, inOut);
  const box = E(1.32, 1.62, inOut);
  const fillIn = E(1.0, 1.25) ;
  const boxFill = E(1.55, 1.75);
  const noteA = E(1.7, 2.0, bounceSettle);
  const noteB = E(1.86, 2.16, bounceSettle);
  // 4. Float, then pop out, gone 0.1 s before the end (so it clears before the next big caption word).
  const float = Math.sin(Math.max(0, t - 0.7) * 3) * 5 * E(0.7, 1);
  const out = E(T - 0.4, T - 0.11, easeIn);

  // Page shapes (card coordinates).
  const C = {x: 168, y: 120, r: 34};
  const A = {x1: 210, x2: 296, y: 120};
  const B = {x: 314, y: 88, w: 66, h: 64};
  const boxLen = 2 * (B.w + B.h);
  // Cursor rides the drawing tip.
  let cur: {x: number; y: number} | null = null;
  if (t >= 0.62 && t < 0.78) {
    const p = E(0.62, 0.78, inOut);
    cur = {x: 470 - (470 - C.x) * p, y: 250 - (250 - (C.y - C.r)) * p};
  } else if (t >= 0.78 && t < 1.08) {
    const a = -Math.PI / 2 + circ * Math.PI * 2;
    cur = {x: C.x + Math.cos(a) * C.r, y: C.y + Math.sin(a) * C.r};
  } else if (t >= 1.08 && t < 1.32) {
    cur = {x: A.x1 + (A.x2 - A.x1) * arrow, y: A.y};
  } else if (t >= 1.32 && t < 1.62) {
    let l = box * boxLen;
    const pts: [number, number][] = [];
    if (l <= B.w) pts.push([B.x + l, B.y]);
    else if ((l -= B.w) <= B.h) pts.push([B.x + B.w, B.y + l]);
    else if ((l -= B.h) <= B.w) pts.push([B.x + B.w - l, B.y + B.h]);
    else pts.push([B.x, B.y + B.h - (l - B.w)]);
    cur = {x: pts[0][0], y: pts[0][1]};
  } else if (t >= 1.62 && t < 2.5) {
    const p = E(1.62, 1.78, inOut);
    const q = E(2.2, 2.5, easeIn);
    cur = {x: B.x + (430 - B.x) * p + q * 160, y: B.y + B.h + (70 - B.y - B.h) * p - q * 120};
  }
  const curOn = E(0.62, 0.7) * (1 - E(2.35, 2.5));

  const grid: React.ReactNode[] = [];
  for (let x = 66; x < 474; x += 20) grid.push(<path key={`gx${x}`} d={`M${x} 36 V214`} stroke={colors.lightLilacNew} strokeWidth={1.4} />);
  for (let y = 46; y < 214; y += 20) grid.push(<path key={`gy${y}`} d={`M56 ${y} H484`} stroke={colors.lightLilacNew} strokeWidth={1.4} />);

  const sparks = [
    {x: 462, y: 30, s: 40, at: 1.95, c: colors.lime},
    {x: 70, y: 220, s: 30, at: 2.08, c: colors.orange},
    {x: 500, y: 196, s: 26, at: 2.15, c: colors.lime},
  ];

  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: cx, top: cy + float + out * 40, width: 0, height: 0, scale: s * (1 - out * 0.45), opacity: 1 - out}}>
        {/* the card, opening out of the tile */}
        <div style={{position: 'absolute', left: -W / 2, top: -H / 2, width: W, height: H, scale: 0.26 + 0.74 * open, opacity: Math.min(1, open * 3), rotate: `${(1 - open) * -6}deg`}}>
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{overflow: 'visible', filter: `drop-shadow(0 16px 26px ${colors.darkPurple}66)`}}>
            <defs>
              <clipPath id="wbthumb-card">
                <rect x={0} y={0} width={W} height={H} rx={26} />
              </clipPath>
            </defs>
            <g clipPath="url(#wbthumb-card)">
              {/* lilac backdrop (Claude's pink), white page with a grid, white name strip */}
              <rect x={0} y={0} width={W} height={H} fill={colors.lilacNew} />
              <rect x={14} y={8} width={W - 28} height={14} rx={7} fill="#FFFFFF" opacity={0.35} />
              <rect x={56} y={30} width={428} height={190} rx={12} fill="#FFFFFF" />
              {grid}
              <rect x={0} y={214} width={W} height={H - 214} fill="#FFFFFF" />
              <path d={`M0 214 H${W}`} stroke={colors.lightLilacNew} strokeWidth={2} />
              {/* circle */}
              <circle cx={C.x} cy={C.y} r={C.r} fill={colors.lightLilacNew} opacity={fillIn} />
              <circle cx={C.x} cy={C.y} r={C.r} fill="none" stroke={colors.darkPurple} strokeWidth={5} pathLength={100} strokeDasharray={100} strokeDashoffset={100 * (1 - circ)} transform={`rotate(-90 ${C.x} ${C.y})`} opacity={circ > 0 ? 1 : 0} />
              {/* arrow */}
              <path d={`M${A.x1} ${A.y} H${A.x2}`} stroke={colors.darkPurple} strokeWidth={5} strokeLinecap="round" pathLength={100} strokeDasharray={100} strokeDashoffset={100 * (1 - arrow)} opacity={arrow > 0 ? 1 : 0} />
              <path d={`M${A.x2 - 14} ${A.y - 12} L${A.x2} ${A.y} L${A.x2 - 14} ${A.y + 12}`} fill="none" stroke={colors.darkPurple} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" opacity={E(1.26, 1.34)} />
              {/* box */}
              <rect x={B.x} y={B.y} width={B.w} height={B.h} rx={6} fill={colors.lightLilacNew} opacity={boxFill} />
              <rect x={B.x} y={B.y} width={B.w} height={B.h} rx={6} fill="none" stroke={colors.darkPurple} strokeWidth={5} pathLength={100} strokeDasharray={100} strokeDashoffset={100 * (1 - box)} opacity={box > 0 ? 1 : 0} />
              {/* name strip */}
              <text x={30} y={252} fontFamily={fonts.subtitle} fontSize={38} fill={colors.darkPurple}>{name}</text>
              <text x={31} y={279} fontFamily={fonts.ui} fontSize={19} fontWeight={500} fill={colors.darkPurple} opacity={0.7}>{meta}</text>
            </g>
            <rect x={1.5} y={1.5} width={W - 3} height={H - 3} rx={25} fill="none" stroke="#FFFFFF" strokeWidth={3} opacity={0.9} />
          </svg>
          {/* small tile icon in the name strip */}
          <div style={{position: 'absolute', left: W - 78, top: 226, opacity: E(0.6, 0.8)}}>
            <WbTileIcon size={52} />
          </div>
          {/* sticky notes slap on */}
          {[
            {p: noteA, x: 398, y: 40, sz: 64, c: colors.orange, r: 8, k: 'a'},
            {p: noteB, x: 76, y: 140, sz: 56, c: colors.lime, r: -7, k: 'b'},
          ].map((n) =>
            n.p <= 0 ? null : (
              <div key={n.k} style={{position: 'absolute', left: n.x, top: n.y, width: n.sz, height: n.sz, scale: 1.8 - 0.8 * n.p, rotate: `${n.r + (1 - n.p) * 20}deg`, opacity: Math.min(1, n.p * 2.5), background: n.c, border: `3px solid ${colors.darkPurple}`, borderRadius: 6, boxShadow: `0 6px 12px ${colors.darkPurple}55`}}>
                <div style={{position: 'absolute', left: 9, right: 9, top: n.sz * 0.36, height: 4, borderRadius: 2, background: colors.darkPurple, opacity: 0.55}} />
                <div style={{position: 'absolute', left: 9, right: n.sz * 0.35, top: n.sz * 0.58, height: 4, borderRadius: 2, background: colors.darkPurple, opacity: 0.55}} />
              </div>
            ),
          )}
          {sparks.map((sp, i) => {
            const p = E(sp.at, sp.at + 0.35, bounceSettle);
            const tw = 1 + 0.12 * Math.sin((t - sp.at) * 14 + i);
            return p <= 0 ? null : (
              <div key={i} style={{position: 'absolute', left: sp.x, top: sp.y, translate: '-50% -50%', scale: p * tw, rotate: `${(1 - p) * 90 + i * 15}deg`, opacity: Math.min(1, p * 2)}}>
                <WbSpark size={sp.s} color={sp.c} />
              </div>
            );
          })}
          {/* the Claude cursor drawing */}
          {cur && curOn > 0 ? (
            <div style={{position: 'absolute', left: cur.x, top: cur.y, opacity: curOn}}>
              <WbCursor />
            </div>
          ) : null}
        </div>
        {/* the Whiteboard tile, popping in first */}
        {tileOut < 1 ? (
          <div style={{position: 'absolute', left: 0, top: 0, translate: '-50% -50%', scale: (0.3 + 0.7 * tileIn) * (1 + tileOut * 0.6), rotate: `${(1 - tileIn) * 14}deg`, opacity: Math.min(1, tileIn * 3) * (1 - tileOut)}}>
            <WbTileIcon size={170} />
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

// ---------- Paper crash jingle (full screen), 2026-11-20 ----------
// Remade after "send this to Gemini to significantly improve the flow, design and dynamic (more crash test, no ugly
// banners), paper cut style in my colours, for the length of the jingle". Two Gemini Nano Banana pictures (a paper
// crash test lab before and after the crash) are cut into paper pieces (projects/261120_Whiteboard/build/
// paper_pieces.py) and moved here in a stop-motion rhythm (pieces move on 15 drawings a second, with a tiny boil):
// their paper car races in from the left and speeds up, CRASH into the wall at the impact time (camera shake, white
// flash, an orange paper impact star, paper scraps bursting), the page tears in two and flies apart, the "after"
// lab is under it, they slams onto the page (big to normal), "CRASH" and "TEST" slam down one after the other,
// "with" and "Dudu" fold in like paper, lime sparkles twinkle, and a push-in opens on the next shot. No banners.
// images = [start background, car, end background, them, CRASH, TEST, with, Dudu] (see-through pngs, all 1536 x 2752,
// laid on top of each other); label = "impact,zoomOut" in seconds (defaults 0.7, 2.4).
// Option (2026-11-22): a third part of text ("CRASH TEST|with Dudu|Follow for more!") adds that line as big paper
// letters low on the left (first word on its own line, the rest under it), popping out of the crash and staying to the
// end, so it can be read. No third part = no line.
const PJ_IMG: React.CSSProperties = {position: 'absolute', left: 0, top: -7.6, width: 1080, height: 1935, objectFit: 'cover'};
const PJ_DEFAULT = ['start_bg', 'car', 'end_bg', 'her', 'w_crash', 'w_test', 'w_with', 'w_dudu'].map(
  // them and the car are v14: shoulder-length hair (2026-11-22)
  (n) => `media/261120_whiteboard/261120_crash_jingle_paper_${n}_${n === 'her' || n === 'car' ? 'v14' : 'v13'}.png`,
);
const PJ_TY = 120; // the title sits 120 px lower than in the Gemini picture, inside the top safe zone
// tear line from the left edge (y 1450) to the right edge (y 650), with a torn wobble
const PJ_TEAR = Array.from({length: 19}, (_, i) => {
  const f = i / 18;
  const off = i === 0 || i === 18 ? 0 : (random(`pj-tear-${i}`) - 0.5) * 46;
  return [f * 1080 + off * 0.55, 1450 - f * 800 + off] as const;
});
const pjPoly = (pts: readonly (readonly [number, number])[]) => `polygon(${pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(', ')})`;
const PJ_TOP = pjPoly([[-400, -400], [1480, -400], [1480, 650], ...[...PJ_TEAR].reverse(), [-400, 1450]]);
const PJ_BOT = pjPoly([[-400, 1450], ...PJ_TEAR, [1480, 650], [1480, 2320], [-400, 2320]]);
const PJ_SCRAPS = Array.from({length: 28}, (_, i) => ({
  a: -Math.PI * (0.15 + random(`pj-sa-${i}`) * 0.95),
  v: 700 + random(`pj-sv-${i}`) * 1300,
  w: 22 + random(`pj-sw-${i}`) * 46,
  h: 14 + random(`pj-sh-${i}`) * 30,
  spin: (random(`pj-sr-${i}`) - 0.5) * 1100,
  tri: i % 3 === 0,
  col: [colors.orange, colors.lilacNew, colors.lightLilacNew, colors.lime, colors.darkPurple, colors.lilacMist][i % 6],
}));
const pj01 = (v: number) => Math.min(1, Math.max(0, v));
const PJ_SPARKS = [
  [120, 300, 34, 1.75], [985, 250, 26, 1.85], [930, 720, 30, 1.95], [205, 770, 22, 2.05], [590, 205, 20, 2.15],
] as const;

// One line of hand-cut paper letters: white sticker edge, thick dark purple paper, then the coloured letters.
const PjPaperLine: React.FC<{line: string; size: number; fill: string; cx: number; cy: number}> = ({line, size, fill, cx, cy}) => (
  <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', left: 0, top: 0, filter: `drop-shadow(0 10px 8px ${colors.darkPurple}77)`}}>
    {[
      {stroke: '#FFFFFF', w: 52},
      {stroke: colors.darkPurple, w: 32},
      {stroke: 'none', w: 0},
    ].map((l, k) => (
      <text
        key={k}
        x={cx}
        y={cy}
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily={fonts.title}
        fontSize={size}
        fill={l.w ? l.stroke : fill}
        stroke={l.stroke}
        strokeWidth={l.w}
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {line}
      </text>
    ))}
  </svg>
);

export const PaperCrashJingle: React.FC<EffectProps> = ({text, label, images}) => {
  const {frame, fps} = useProgress();
  const t = frame / fps;
  const tq = Math.floor(t * 15) / 15; // stop-motion time: pieces move on 15 drawings a second
  const [impact, zoomAt] = nums(label, [0.7, 2.4]);
  const img = (i: number) => staticFile(images?.[i] || PJ_DEFAULT[i]);
  const boil = (seed: string) => {
    const k = Math.floor(t * 15);
    return `translate(${((random(`${seed}-x-${k}`) - 0.5) * 3).toFixed(1)}px, ${((random(`${seed}-y-${k}`) - 0.5) * 3).toFixed(1)}px)`;
  };
  const after = t - impact;
  const decay = (t0: number, dur: number) => (t >= t0 && t < t0 + dur ? 1 - (t - t0) / dur : 0);
  const springAt = (at: number, config = {damping: 10, stiffness: 190, mass: 0.7}) =>
    tq < at ? 0 : spring({frame: Math.round((tq - at) * fps), fps, config});

  // camera shake: the crash, then each word landing
  const hits: [number, number, number][] = [[impact, 0.4, 30], [impact + 0.53, 0.14, 9], [impact + 0.73, 0.14, 9], [impact + 1.0, 0.12, 6]];
  let shx = 0;
  let shy = 0;
  hits.forEach(([at, dur, amp], h) => {
    const k = decay(at, dur);
    if (k > 0) {
      shx += (random(`pj-shx-${h}-${frame}`) - 0.5) * 2 * amp * k;
      shy += (random(`pj-shy-${h}-${frame}`) - 0.5) * 2 * amp * k;
    }
  });

  // 1) the race: the car speeds up toward the wall (ease in), with a little bounce on its wheels
  const p = pj01(tq / impact);
  const carX = after < 0 ? -640 + 640 * Math.pow(p, 1.8) : 0;
  const carBob = after < 0 ? Math.abs(Math.sin(tq * 26)) * -10 : 0;
  const squash = after < 0 ? 0 : 0.17 * Math.exp(-after * 7) * Math.cos(after * 26);
  const push = 1 + 0.07 * Math.min(1, t / impact);
  const streaks = after < 0 ? Math.pow(p, 1.2) : Math.max(0, 1 - after * 6);

  // 2) the impact star and the scraps
  const star = springAt(impact, {damping: 9, stiffness: 240, mass: 0.6});
  const flash = decay(impact, 0.12) * 0.85;

  // 3) the tear: the page rips in two and flies apart
  const tearAt = impact + 0.2;
  const q = pj01((t - tearAt) / 0.32);
  const qe = q * q * q;
  const gap = t >= tearAt - 0.06 ? 7 : 0;

  // 4) the "after" page: they slams on, then the words
  const endIn = springAt(tearAt - 0.02, {damping: 14, stiffness: 120, mass: 0.9});
  const herS = springAt(impact + 0.28, {damping: 8, stiffness: 210, mass: 0.7});
  const herScale = Math.max(0.995, 1.32 - 0.32 * herS);
  const herOn = tq >= impact + 0.28;
  const words = [
    {i: 4, at: impact + 0.42, cx: 295, cy: 260, rot: -9, fold: false},
    {i: 5, at: impact + 0.62, cx: 745, cy: 274, rot: 8, fold: false},
    {i: 6, at: impact + 0.86, cx: 323, cy: 478, rot: 0, fold: true},
    {i: 7, at: impact + 0.96, cx: 717, cy: 471, rot: 0, fold: true},
  ];
  const sway = t > impact + 1.2 ? Math.sin((t - impact - 1.2) * 4) * 0.9 : 0;

  // optional follow line (third part of text), thrown out by the crash
  const follow = ((text || '').split('|')[2] || '').trim();
  const fSplit = follow.indexOf(' ');
  const followLines = (fSplit < 0 ? [follow] : [follow.slice(0, fSplit), follow.slice(fSplit + 1)]).filter(Boolean).map((line, k) => ({
    line,
    at: impact + 0.14 + k * 0.14,
    size: Math.min(150, 800 / (line.length * 0.6)),
    fill: k === 0 ? colors.orange : colors.lightLilacNew,
    cx: k === 0 ? 400 : 455,
    cy: k === 0 ? 1322 : 1446,
    rot: k === 0 ? -5 : -3,
  }));

  // 5) push-in to the next shot
  const z = pj01((t - zoomAt) / 0.457);
  const zoom = 1 + 0.45 * z * z;

  const scraps =
    after >= 0 && after < 2.2 ? (
      <AbsoluteFill style={{pointerEvents: 'none'}}>
        {PJ_SCRAPS.map((s, i) => {
          const d = Math.floor(after * 15) / 15;
          const x = 760 + Math.cos(s.a) * s.v * d;
          const y = 1170 + Math.sin(s.a) * s.v * d + 1500 * d * d;
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: x,
                top: y,
                width: s.w,
                height: s.h,
                background: s.col,
                rotate: `${s.spin * d}deg`,
                clipPath: s.tri ? 'polygon(0 100%, 50% 0, 100% 100%)' : 'polygon(4% 0, 100% 8%, 94% 100%, 0 90%)',
                filter: `drop-shadow(0 5px 4px ${colors.darkPurple}66)`,
                opacity: after > 1.8 ? 1 - (after - 1.8) / 0.4 : 1,
              }}
            />
          );
        })}
      </AbsoluteFill>
    ) : null;

  const startScene = (
    <AbsoluteFill style={{background: colors.lightLilacNew}}>
      <AbsoluteFill style={{scale: push, transformOrigin: '700px 1150px'}}>
        <Img src={img(0)} style={PJ_IMG} />
        {/* paper speed strips behind the car */}
        {streaks > 0
          ? [0, 1, 2, 3, 4].map((k) => (
              <div
                key={k}
                style={{
                  position: 'absolute',
                  left: carX - 60 - k * 40 - 520 * streaks,
                  top: 930 + k * 62,
                  width: 420 * streaks + k * 30,
                  height: 16 + (k % 2) * 8,
                  background: k % 2 ? colors.orange : colors.darkPurple,
                  clipPath: 'polygon(0 45%, 100% 0, 100% 100%)',
                  filter: `drop-shadow(0 4px 3px ${colors.darkPurple}55)`,
                }}
              />
            ))
          : null}
        <AbsoluteFill
          style={{
            transform: `translate(${carX}px, ${carBob}px) ${boil('pj-car')}`,
            scale: `${1 - squash} ${1 + squash * 0.45}`,
            transformOrigin: '785px 1205px',
            filter: `drop-shadow(0 16px 14px ${colors.darkPurple}55)`,
          }}
        >
          <Img src={img(1)} style={PJ_IMG} />
        </AbsoluteFill>
        {/* the orange paper impact star */}
        {star > 0 ? (
          <svg
            width={620}
            height={620}
            viewBox="-310 -310 620 620"
            style={{position: 'absolute', left: 790 - 310, top: 1150 - 310, scale: `${star}`, rotate: `${-12 + star * 12}deg`, filter: `drop-shadow(0 12px 10px ${colors.darkPurple}66)`}}
          >
            <path d={starPath(11, 290, 150, 'pj-star')} fill={colors.darkPurple} />
            <path d={starPath(11, 262, 128, 'pj-star')} fill={colors.orange} />
            <path d={starPath(9, 120, 70, 'pj-star-in')} fill={colors.lime} opacity={0.9} />
          </svg>
        ) : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );

  return (
    <AbsoluteFill style={{background: colors.lightLilacNew, overflow: 'hidden'}}>
      <AbsoluteFill style={{transform: `translate(${shx}px, ${shy}px)`, scale: zoom, transformOrigin: '540px 520px'}}>
        {/* the "after" page, under the torn start page */}
        {t >= tearAt - 0.1 ? (
          <AbsoluteFill style={{scale: 1.1 - 0.1 * endIn, transformOrigin: '540px 960px'}}>
            <Img src={img(2)} style={PJ_IMG} />
            {herOn ? (
              <AbsoluteFill
                style={{scale: herScale, rotate: `${(1 - herS) * -5}deg`, transformOrigin: '373px 1930px', transform: boil('pj-her'), filter: `drop-shadow(0 18px 16px ${colors.darkPurple}55)`}}
              >
                <Img src={img(3)} style={PJ_IMG} />
              </AbsoluteFill>
            ) : null}
            <AbsoluteFill style={{translate: `0px ${PJ_TY}px`, rotate: `${sway}deg`, transformOrigin: '540px 380px'}}>
              {words.map((w) => {
                if (tq < w.at) return null;
                const s = springAt(w.at, w.fold ? {damping: 11, stiffness: 230, mass: 0.6} : {damping: 9, stiffness: 260, mass: 0.6});
                const style: React.CSSProperties = w.fold
                  ? {transform: `perspective(900px) rotateX(${(1 - s) * 95}deg) ${boil(`pj-w${w.i}`)}`, transformOrigin: `${w.cx}px ${w.cy - 70}px`}
                  : {scale: 2.3 - 1.3 * s, rotate: `${w.rot * (1 - s)}deg`, transformOrigin: `${w.cx}px ${w.cy}px`, transform: boil(`pj-w${w.i}`)};
                return (
                  <AbsoluteFill key={w.i} style={{...style, filter: `drop-shadow(0 10px 8px ${colors.darkPurple}55)`}}>
                    <Img src={img(w.i)} style={PJ_IMG} />
                  </AbsoluteFill>
                );
              })}
            </AbsoluteFill>
            {/* lime sparkles */}
            {PJ_SPARKS.map(([x, y, r, at], k) => {
              const a = t - at;
              if (a < 0) return null;
              const tw = 0.6 + 0.4 * Math.abs(Math.sin(a * 9 + k));
              return (
                <svg
                  key={k}
                  width={r * 2}
                  height={r * 2}
                  viewBox={`${-r} ${-r} ${r * 2} ${r * 2}`}
                  style={{position: 'absolute', left: x - r, top: y - r + PJ_TY, scale: `${Math.min(1, a * 8) * tw}`, rotate: `${a * 90}deg`}}
                >
                  <path d={sparkle(r)} fill={colors.lime} stroke={colors.darkPurple} strokeWidth={3} />
                </svg>
              );
            })}
          </AbsoluteFill>
        ) : null}
        {/* the start page, torn in two halves that fly apart */}
        {gap === 0 ? startScene : null}
        {gap > 0 && q < 1
          ? [
              {clip: PJ_TOP, dx: -760, dy: -1150, rot: -9, n: -gap},
              {clip: PJ_BOT, dx: 820, dy: 1250, rot: 8, n: gap},
            ].map((half, h) => (
              <AbsoluteFill key={h} style={{transform: `translate(${half.dx * qe + half.n}px, ${half.dy * qe + half.n}px) rotate(${half.rot * qe}deg)`, transformOrigin: '540px 1050px'}}>
                {/* white paper fibre along the torn edge */}
                {gap > 0 ? <AbsoluteFill style={{background: '#FFFFFF', clipPath: half.clip, translate: `${-half.n * 1.4}px ${-half.n * 1.4}px`}} /> : null}
                <AbsoluteFill style={{clipPath: half.clip}}>{startScene}</AbsoluteFill>
              </AbsoluteFill>
            ))
          : null}
        {/* the follow line, on top of both pages */}
        {followLines.map((f, k) => {
          if (tq < f.at) return null;
          const s = springAt(f.at, {damping: 10, stiffness: 240, mass: 0.6});
          const beat = t > impact + 0.8 ? 1 + 0.03 * Math.abs(Math.sin((t - impact - 0.8) * 7 + k)) : 1;
          return (
            <AbsoluteFill
              key={`f${k}`}
              style={{scale: (2 - s) * beat, rotate: `${f.rot + (1 - s) * (k ? 10 : -12)}deg`, transformOrigin: `${f.cx}px ${f.cy}px`, transform: boil(`pj-f${k}`), opacity: pj01(s * 3 + 0.3)}}
            >
              <PjPaperLine line={f.line} size={f.size} fill={f.fill} cx={f.cx} cy={f.cy} />
            </AbsoluteFill>
          );
        })}
        {scraps}
      </AbsoluteFill>
      {flash > 0 ? <AbsoluteFill style={{background: '#FFFFFF', opacity: flash}} /> : null}
    </AbsoluteFill>
  );
};
