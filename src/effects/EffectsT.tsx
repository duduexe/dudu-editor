import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {colors, fonts} from '../brand';
import {EffectProps} from './common';
import {LightChrome} from './EffectsK';
import {Sheen, Spark, Sparks, Star4, Tick, glassM} from './EffectsM';
import {Arm, CaptionShade, Dudu, DuduPose, Eyes, Mouth, blinkAt, eIO, eIn, eOut, ink, kf, lim, mix, mouthAt, parseMouth, phoneRect, pop, ramp, useSceneT} from './DuduRig';
import {DIVE, FULL, HOME} from './EffectsR';
import {PhoneScreenAt} from './EffectsS';

// 2026-11-22, video "Reel Analysis", rows 23 to 28: the camera comes out of Dudu's phone, they shows the guide and the
// skill, asks for the comment and says goodbye. One scene cut into one item per row (trimStart = scene time);
// text = mouth track.

const DIR = 'media/reel_analysis/';
const COVER = 'media/261122_reel_analysis_guide_cover_v01.png';
const ui = (size: number, weight = 400, color = '#16131F', more: React.CSSProperties = {}): React.CSSProperties => ({fontFamily: '"Noto Sans"', fontSize: size, fontWeight: weight, color, lineHeight: 1.25, whiteSpace: 'nowrap', ...more});

export const DuduOutro: React.FC<EffectProps> = ({text, trimStart}) => {
  const t = useSceneT(trimStart);
  const track = React.useMemo(() => parseMouth(text), [text]);

  // ---- their place ----
  const P0 = DIVE;
  const bye = ramp(t, 77.5, 77.95, eIn);
  const x = kf(t, [[61.35, P0.x], [61.75, 704], [63.5, 704], [63.85, 694], [67.5, 694], [67.9, 560], [73.2, 560], [73.5, 540]]);
  const y = kf(t, [[61.35, P0.y], [61.75, 1105], [63.5, 1105], [63.85, 1100], [67.5, 1100], [67.9, 1115], [73.1, 1115], [73.4, 1135], [75.1, 1135], [75.35, 1115]]) + bye * 1400;
  const s = kf(t, [[61.35, P0.s], [61.75, 0.47], [63.5, 0.47], [63.85, 0.48], [67.5, 0.48], [67.9, 0.55], [73.1, 0.55], [73.4, 0.47], [75.1, 0.47], [75.35, 0.55]]);

  // ---- camera out of the phone ----
  const out = ramp(t, 60.5, 61.0, eIO);
  const target = phoneRect({...P0, armL: {a: 0, b: -13}});
  const Z = FULL.w / target.w;
  const zoom = Math.exp(Math.log(Z) * (1 - out));
  const fx = (FULL.x - target.x * Z) / (1 - Z);
  const fy = (FULL.y - target.y * Z) / (1 - Z);
  const punch = 1 + 0.1 * ramp(t, 61.0, 61.12) - 0.1 * ramp(t, 61.3, 61.5) + 0.08 * ramp(t, 69.8, 69.95) - 0.08 * ramp(t, 70.7, 70.95) + (t > 75.2 ? 0.06 * (1 - ramp(t, 75.2, 76.6)) : 0);

  // ---- face ----
  let eyes: Eyes = blinkAt(t) ? 'closed' : 'open';
  let mouth: Mouth = mouthAt(track, t);
  if (t >= 60.75 && t < 61.4) {
    eyes = 'wide';
    if (mouth === 'M' || mouth === 'E') mouth = 'shock';
  }
  if (t >= 62.9 && t < 63.4) eyes = 'smile';
  if (t >= 70.5 && t < 71.2) eyes = 'smile';
  if (t >= 73.6 && t < 74.9) eyes = blinkAt(t) ? 'closed' : 'look';
  if (t >= 76.0) {
    eyes = blinkAt(t) ? 'closed' : 'smile';
    mouth = 'smile';
  }

  // ---- arms, phone ----
  const phoneDown = ramp(t, 63.7, 63.95, eIn);
  const hasPhone = t < 63.95;
  const wave = t >= 76.0 ? Math.sin((t - 76) * 13) * 12 : 0;
  const armL: Arm = {a: 0, b: kf(t, [[60.5, -13], [61.3, -13], [61.6, -6]]) + phoneDown * -100 + (t >= 63.95 ? 106 * ramp(t, 64.0, 64.3) - 6 : 0) + wave};
  const showR = ramp(t, 63.3, 63.45) - ramp(t, 63.6, 63.75);
  const upR = ramp(t, 73.7, 73.95) - ramp(t, 75.0, 75.15);
  const armR: 'hip' | Arm = showR > 0.02 ? {a: 10 * showR, b: -14 * showR} : upR > 0.02 ? {a: 52 * upR, b: -44 * upR} : 'hip';

  // ---- whole poses (short accents) ----
  const poses: {n: 'point' | 'peace' | 'jump' | 'kiss'; a: number; b: number}[] = [
    {n: 'point', a: 64.5, b: 65.75},
    {n: 'peace', a: 67.75, b: 68.85},
    {n: 'jump', a: 72.2, b: 73.15},
    {n: 'kiss', a: 75.25, b: 76.05},
  ];
  const pose = poses.find((p) => t >= p.a && t < p.b);
  const rigOn = !pose;
  const pk = pose ? pop(t, pose.a, 0.26) : 0;
  const jump = pose?.n === 'jump' ? Math.abs(Math.sin((t - 72.2) * 6.6)) * 70 : 0;
  const swapPop = [63.95, 65.75, 68.85, 73.15, 76.05].reduce((m, a) => (t >= a && t < a + 0.22 ? Math.sin(((t - a) / 0.22) * Math.PI) * 0.04 : m), 0);

  return (
    <AbsoluteFill style={{overflow: 'hidden', background: ink}}>
      <AbsoluteFill style={{transformOrigin: `${fx}px ${fy}px`, transform: out < 1 ? `scale(${zoom})` : undefined}}>
        {/* rows 23 to 28: the light lilac liquid chrome of rows 1 to 22 all the way to the end (2026-11-23, their request;
            replaces the dark chrome that melted into light lilac only at row 28) */}
        <AbsoluteFill style={{overflow: 'hidden'}}>
          <LightChrome t={t} />
        </AbsoluteFill>

        <CaptionShade opacity={ramp(t, 60.8, 61.0) * (1 - ramp(t, 75.9, 76.2))} />

        {/* row 25: the paper plane flies behind them */}
        {t >= 67.5 && t < 68.95 ? <Plane t={t} /> : null}

        {/* ---- Dudu ---- */}
        <div style={{position: 'absolute', inset: 0, transformOrigin: `${x}px ${y - 60}px`, transform: `scale(${punch})`}}>
          {rigOn ? (
            <Dudu
              x={x}
              y={y}
              s={s}
              t={t}
              idle={ramp(t, 61.0, 61.3)}
              eyes={eyes}
              mouth={mouth}
              squash={swapPop}
              tilt={kf(t, [[60.5, 4], [61.3, 4], [61.6, -3], [63.4, -4], [63.9, 0], [66, -4], [67.5, 0], [73.5, 0], [73.9, -4], [75.0, 0], [76.0, -4]])}
              armL={armL}
              armR={armR}
              phone={
                hasPhone
                  ? {
                      side: 'front',
                      scale: Math.max(0.001, 1 - phoneDown),
                      fingers: ramp(t, 60.6, 60.82) * (1 - phoneDown),
                      rot: kf(t, [[61.3, 0], [61.6, -8]]),
                      screen: (
                        <div style={{position: 'absolute', left: 0, top: 0, transformOrigin: '0 0', transform: `scale(${(316 * 0.96) / HOME.w})`}}>
                          {/* 2026-11-23 (their request "use a bit more of the vertical space inside the phone"): once the camera
                              is out (61.0 s), the report stretches over the whole small screen and a third reel card pops
                              into each column; at 60.5 s it still matches the big phone of row 22 exactly */}
                          <PhoneScreenAt t={60.45} grow={ramp(t, 60.95, 61.6)} />
                          {t > 61.9 ? <AbsoluteFill style={{width: 960, height: 2060, background: '#150A30', opacity: ramp(t, 61.9, 62.1)}} /> : null}
                        </div>
                      ),
                    }
                  : null
              }
            />
          ) : null}
          {pose ? <DuduPose name={pose.n} x={x + (pose.n === 'kiss' ? 10 : 0)} y={y - jump} s={s} sx={mix(0.86, 1, pk)} sy={mix(1.12, 1, pk)} rot={pose.n === 'jump' ? Math.sin((t - 72.2) * 9) * 3 : Math.sin((t - pose.a) * 5) * 1.2} /> : null}
        </div>

        {/* row 23: the real guide */}
        {t >= 61.75 && t < 64.35 ? <Guide t={t} /> : null}
        {/* row 24: the skill card */}
        {t >= 63.75 && t < 67.8 ? <Skill t={t} /> : null}
        {/* row 26: comment, then direct message */}
        {t >= 68.85 && t < 73.4 ? <CommentDm t={t} /> : null}
      </AbsoluteFill>
      <AbsoluteFill style={{background: '#271253', opacity: ramp(t, 77.72, 77.98, (v) => v)}} />
    </AbsoluteFill>
  );
};

const PageCard: React.FC<{src: string; w: number; rot: number; x: number; y: number; opacity?: number}> = ({src, w, rot, x, y, opacity = 1}) => <Img src={staticFile(src)} style={{position: 'absolute', left: x, top: y, width: w, borderRadius: 16, rotate: `${rot}deg`, transformOrigin: '50% 100%', boxShadow: '0 14px 36px rgba(30,13,66,0.45)', opacity}} />;

const Guide: React.FC<{t: number}> = ({t}) => {
  const fly = ramp(t, 61.78, 62.14, eOut);
  const back = ramp(t, 62.8, 63.1, eIO);
  const fan = ramp(t, 62.95, 63.3, eOut) * (1 - ramp(t, 63.6, 63.85, eIO));
  const close = ramp(t, 63.85, 64.15, eIn);
  const shown = {x: mix(80, 90, back), y: mix(262, 300, back), w: mix(800, 440, back), h: mix(263, 622, back), iw: mix(1122, 440, back), ix: mix(-276, 0, back), iy: mix(-52, 0, back)};
  const X = mix(470, shown.x, fly);
  const Y = mix(860, shown.y, fly) - Math.sin(fly * Math.PI) * 60;
  const k = mix(0.12, 1, fly);
  const flip = close * 90;
  return (
    <div style={{position: 'absolute', inset: 0, perspective: 1600}}>
      <div style={{position: 'absolute', inset: 0, transformOrigin: '270px 560px', transform: close > 0 ? `rotateY(${flip}deg) scale(${1 - close * 0.1})` : undefined, opacity: close >= 1 ? 0 : 1}}>
        {fan > 0.01
          ? ['p8', 'p5', 'p4', 'p3'].map((p, i) => {
              const r = [13, 9.5, 6, 2.5][i];
              return <PageCard key={p} src={`${DIR}guide_${p}_v01.jpg`} w={mix(410, 440, fan)} rot={-3 + (r + 3) * fan} x={90 + [64, 46, 30, 14][i] * fan} y={mix(312, 300, fan)} />;
            })
          : null}
        <div style={{position: 'absolute', left: X, top: Y, width: shown.w, height: shown.h, borderRadius: mix(30, 16, back), overflow: 'hidden', transformOrigin: '0 0', transform: `scale(${k}) rotate(${-3 * back + (1 - fly) * 20}deg)`, boxShadow: '0 18px 46px rgba(30,13,66,0.5)', background: colors.lilacMist, opacity: lim(fly * 4)}}>
          <Img src={staticFile(COVER)} style={{position: 'absolute', left: shown.ix, top: shown.iy, width: shown.iw, maxWidth: 'none'}} />
          <Sheen p={ramp(t, 63.36, 63.75, (v) => v)} strength={0.85} />
          <Sheen p={ramp(t, 62.2, 62.7, (v) => v)} strength={0.5} />
        </div>
      </div>
    </div>
  );
};

const Skill: React.FC<{t: number}> = ({t}) => {
  const inn = ramp(t, 64.1, 64.4, eOut);
  const turn = ramp(t, 66.0, 66.4, eIO) * 180;
  const out = ramp(t, 67.45, 67.65, eIn);
  const glow = t < 64.8 ? 0 : Math.max(0.35, 1 - (t - 64.8) / 1.0);
  const tiltY = Math.sin(t * 2.2) * 6;
  const lines = ['Checks Apify', 'Asks what to learn', 'Shows the price', 'Writes the report'];
  const W = 400;
  const H = 520;
  const face: React.CSSProperties = {position: 'absolute', inset: 0, ...glassM(44, 0.84), backfaceVisibility: 'hidden', boxShadow: `0 22px 54px rgba(30,13,66,0.45), inset 0 2px 0 rgba(255,255,255,0.9), 0 0 ${44 * glow}px ${12 * glow}px rgba(239,156,84,${0.8 * glow})`};
  const ang = t > 64.8 ? (t - 64.8) * 300 : 0;
  if (t < 64.1) return null;
  return (
    <div style={{position: 'absolute', left: 78, top: 320, width: W, height: H, perspective: 1500}}>
      <div style={{position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transform: `rotateY(${-90 + 90 * inn + turn + tiltY * inn + out * 90}deg) rotateX(${Math.cos(t * 1.7) * 4}deg)`, opacity: out >= 1 ? 0 : 1}}>
        <div style={face}>
          <div style={{position: 'absolute', inset: 8, borderRadius: 38, border: '5px solid transparent', background: t > 64.8 ? `conic-gradient(from ${ang}deg, rgba(239,156,84,0) 0deg, rgba(239,156,84,0) 250deg, ${colors.orange} 330deg, #FFFFFF 350deg, rgba(239,156,84,0) 360deg) border-box` : undefined, WebkitMask: 'linear-gradient(#000 0 0) padding-box, linear-gradient(#000 0 0)', WebkitMaskComposite: 'xor', maskComposite: 'exclude'}} />
          <div style={{position: 'absolute', left: 0, right: 0, top: 74, display: 'flex', justifyContent: 'center'}}>
            <div style={{width: 190, height: 190, borderRadius: 48, background: '#FBF8F3', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 12px 28px rgba(69,39,133,0.25)'}}>
              <Spark size={146} color="#D97757" style={{rotate: `${t * 40}deg`}} />
            </div>
          </div>
          <div style={{position: 'absolute', left: 0, right: 0, top: 296, textAlign: 'center', fontFamily: fonts.label, fontSize: 38, letterSpacing: 1, lineHeight: 1.25, color: ink}}>
            SAVED REELS
            <br />
            ANALYSER
          </div>
          <div style={{position: 'absolute', left: 0, right: 0, top: 420, textAlign: 'center'}}>
            <span style={{padding: '8px 28px', borderRadius: 99, background: colors.orange, fontFamily: fonts.label, fontSize: 34, letterSpacing: 1, color: ink}}>CLAUDE SKILL</span>
          </div>
          <Sheen p={ramp(t, 64.5, 65.2, (v) => v)} strength={0.8} />
        </div>
        <div style={{...face, transform: 'rotateY(180deg)'}}>
          <div style={{position: 'absolute', left: 26, top: 34, display: 'flex', alignItems: 'center', gap: 12, fontFamily: fonts.label, fontSize: 34, letterSpacing: 1, color: ink}}>
            <Spark size={44} color="#D97757" />
            BY ITSELF
          </div>
          {lines.map((l, i) => (
            <div key={l} style={{position: 'absolute', left: 22, right: 4, top: 112 + i * 96, height: 78, display: 'flex', alignItems: 'center', gap: 12}}>
              <div style={{width: 50, height: 50, borderRadius: 16, flexShrink: 0, background: t > 66.4 + i * 0.22 ? colors.orange : 'rgba(255,255,255,0.8)', border: `3px solid ${ink}`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', scale: 1 + Math.sin(lim((t - 66.4 - i * 0.22) / 0.25) * Math.PI) * 0.22}}>
                <Tick size={32} p={ramp(t, 66.4 + i * 0.22, 66.6 + i * 0.22)} color="#FFFFFF" />
              </div>
              <div style={{fontFamily: fonts.caption, fontSize: 34, color: ink, whiteSpace: 'nowrap'}}>{l}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// Row 25: the guide page folds into a paper plane and flies off behind them.
const Plane: React.FC<{t: number}> = ({t}) => {
  const inn = ramp(t, 67.6, 67.8, eOut);
  const fold = ramp(t, 67.82, 68.12, eIO);
  const go = ramp(t, 68.12, 68.85, eIn);
  // loops once behind their head, then off to the left
  const px = go < 0.5 ? mix(260, 820, eOut(go * 2)) : mix(820, -260, eIO((go - 0.5) * 2));
  const py = go < 0.5 ? mix(560, 400, go * 2) : mix(400, 330, (go - 0.5) * 2);
  const dir = go < 0.45 ? 1 : -1;
  return (
    <div style={{position: 'absolute', left: px, top: py, width: 0, height: 0}}>
      {fold < 1 ? (
        <div style={{position: 'absolute', left: -150, top: -205, width: 300, height: 424, transform: `perspective(1200px) rotateY(${(1 - inn) * 90}deg) rotateX(${fold * 58}deg) scale(${1 - fold * 0.35})`, opacity: 1 - ramp(fold, 0.7, 1), clipPath: `polygon(${mix(0, 50, fold)}% 0%, ${mix(100, 50, fold)}% 0%, 100% ${mix(0, 70, fold)}%, 100% 100%, 0% 100%, 0% ${mix(0, 70, fold)}%)`}}>
          <Img src={staticFile(COVER)} style={{width: 300, borderRadius: 14}} />
        </div>
      ) : null}
      {fold > 0.55 ? (
        <svg width={280} height={180} viewBox="0 0 280 180" style={{position: 'absolute', left: -140, top: -90, overflow: 'visible', opacity: ramp(fold, 0.6, 0.95), transform: `scaleX(${dir}) rotate(${go > 0 ? -12 + Math.sin(t * 20) * 5 : 0}deg) scale(${mix(0.7, 1, ramp(fold, 0.6, 1))})`, filter: 'drop-shadow(0 14px 20px rgba(30,13,66,0.45))'}}>
          <path d="M10 92 L270 14 L120 112 Z" fill="#FFFFFF" stroke={ink} strokeWidth={5} strokeLinejoin="round" />
          <path d="M120 112 L270 14 L150 166 Z" fill={colors.lilacNew} stroke={ink} strokeWidth={5} strokeLinejoin="round" />
          <path d="M120 112 L112 160 L148 136 Z" fill="#8E62D6" stroke={ink} strokeWidth={5} strokeLinejoin="round" />
          <path d="M70 92 L190 52 M92 100 L200 58" stroke={colors.lilacNew} strokeWidth={4} strokeLinecap="round" />
        </svg>
      ) : null}
      {go > 0.05 ? [0, 1, 2].map((i) => <div key={i} style={{position: 'absolute', left: dir > 0 ? -190 - i * 46 : 140 + i * 46, top: -6 + i * 16 - 16, width: 60, height: 7, borderRadius: 4, background: 'rgba(255,255,255,0.75)'}} />) : null}
    </div>
  );
};

// Row 26: the comment, then the message with the two attachments.
const CommentDm: React.FC<{t: number}> = ({t}) => {
  const inn = pop(t, 69.2, 0.4);
  const typed = 'ANALYSIS'.slice(0, Math.floor(ramp(t, 69.76, 70.22, (v) => v) * 8.01));
  const heart = pop(t, 70.45, 0.36);
  const turn = ramp(t, 71.1, 71.45, eIO) * 180;
  const out = ramp(t, 73.1, 73.35, eIn);
  const g = pop(t, 72.15, 0.36);
  const k = pop(t, 72.78, 0.36);
  const photo = 'assets/brand/261113_dudu_profile_picture_v01.jpg';
  const face: React.CSSProperties = {position: 'absolute', left: 0, top: 0, width: 800, height: 270, borderRadius: 40, background: 'rgba(255,255,255,0.97)', boxShadow: '0 20px 50px rgba(30,13,66,0.45)', backfaceVisibility: 'hidden', boxSizing: 'border-box'};
  return (
    <div style={{position: 'absolute', left: 80, top: 270 - out * 120, width: 800, height: 270, perspective: 1600, scale: String(Math.max(0.001, inn)), opacity: lim(inn * 2) * (1 - out)}}>
      <div style={{position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transform: `rotateX(${turn}deg)`}}>
        <div style={{...face, padding: '34px 34px'}}>
          <div style={{display: 'flex', gap: 24, alignItems: 'flex-start'}}>
            <div style={{width: 104, height: 104, borderRadius: 52, flexShrink: 0, background: `linear-gradient(135deg, ${colors.lilacNew}, ${colors.lightLilacNew})`, position: 'relative', overflow: 'hidden'}}>
              <div style={{position: 'absolute', left: 34, top: 18, width: 36, height: 36, borderRadius: 18, background: 'rgba(69,39,133,0.5)'}} />
              <div style={{position: 'absolute', left: 14, top: 62, width: 76, height: 60, borderRadius: 38, background: 'rgba(69,39,133,0.5)'}} />
            </div>
            <div style={{flex: 1}}>
              <div style={{display: 'flex', gap: 16, alignItems: 'baseline'}}>
                <div style={ui(36, 700)}>you</div>
                <div style={ui(30, 400, '#8A8894')}>now</div>
              </div>
              <div style={{height: 92, display: 'flex', alignItems: 'center', fontFamily: fonts.title, fontSize: 76, lineHeight: 1, color: colors.orange, WebkitTextStroke: `10px ${ink}`, paintOrder: 'stroke fill', scale: String(1 + Math.sin(lim((t - 70.22) / 0.3) * Math.PI) * 0.06), transformOrigin: '0% 50%'}}>
                {typed || <span style={{...ui(38, 400, '#8A8894'), WebkitTextStroke: '0'}}>Add a comment</span>}
                {typed.length < 8 && t > 69.3 ? <span style={{width: 5, height: 64, background: ink, marginLeft: 12, opacity: Math.sin(t * 16) > 0 ? 1 : 0}} /> : null}
              </div>
              <div style={ui(30, 600, '#8A8894')}>Reply</div>
            </div>
            <div style={{width: 76, textAlign: 'center', marginTop: 26}}>
              <svg width={72} height={72} viewBox="0 0 100 100" style={{overflow: 'visible', scale: String(heart > 0 ? 0.6 + 0.4 * heart : 1)}}>
                <path d="M50 86 C14 60 8 38 20 24 C31 12 45 16 50 29 C55 16 69 12 80 24 C92 38 86 60 50 86Z" fill={heart > 0 ? '#FF3040' : 'none'} stroke={heart > 0 ? '#FF3040' : '#16131F'} strokeWidth={7} strokeLinejoin="round" />
              </svg>
              <div style={ui(30, 500, '#8A8894')}>{heart > 0 ? '1' : ''}</div>
            </div>
          </div>
        </div>
        <div style={{...face, transform: 'rotateX(180deg)', padding: '22px 28px'}}>
          <div style={{display: 'flex', gap: 18, alignItems: 'center'}}>
            <div style={{width: 76, height: 76, borderRadius: 38, overflow: 'hidden', flexShrink: 0}}>
              <Img src={staticFile(photo)} style={{width: '100%', height: '100%', objectFit: 'cover', scale: '1.25', transformOrigin: '52% 36%'}} />
            </div>
            <div>
              <div style={ui(36, 700)}>dudu.experiments</div>
              <div style={ui(30, 400, '#8A8894')}>Here you go!</div>
            </div>
          </div>
          <div style={{display: 'flex', gap: 20, marginTop: 20}}>
            <Attach k={g} title="The guide" sub="PDF" icon={<Img src={staticFile(COVER)} style={{width: 66, height: 92, objectFit: 'cover', objectPosition: '0% 0%', borderRadius: 8}} />} />
            <Attach k={k} title="The skill" sub="for Claude" icon={<Spark size={72} color="#D97757" />} />
          </div>
        </div>
      </div>
      <Sparks x={722} y={96} p={ramp(t, 70.45, 70.85, (v) => v)} size={1.2} />
      {g > 0 && k > 0
        ? [0, 1, 2, 3].map((i) => {
            const p = ramp(t, 72.8 + i * 0.05, 73.1 + i * 0.05);
            return p > 0 && p < 1 ? <Star4 key={i} size={60} color={colors.lime} style={{position: 'absolute', left: [-30, 200, 560, 770][i], top: [250, -40, -30, 230][i] - p * 60, scale: String(Math.sin(p * Math.PI))}} /> : null;
          })
        : null}
    </div>
  );
};
const Attach: React.FC<{k: number; title: string; sub: string; icon: React.ReactNode}> = ({k, title, sub, icon}) => (
  <div style={{width: 362, height: 122, borderRadius: 26, background: colors.lightLilacNew, display: 'flex', alignItems: 'center', gap: 20, padding: '0 20px', boxSizing: 'border-box', scale: String(Math.max(0.001, k)), opacity: lim(k * 2)}}>
    <div style={{width: 80, display: 'flex', justifyContent: 'center'}}>{icon}</div>
    <div>
      <div style={ui(38, 700, ink)}>{title}</div>
      <div style={ui(30, 400, ink, {opacity: 0.75})}>{sub}</div>
    </div>
  </div>
);
