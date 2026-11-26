import React from 'react';
import {AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, easeOut, fonts} from '../brand';
import {clamp} from '../anim';
import {EffectProps} from './common';
import {CardMedia, Cursor, Sheen, Spark, Sparks, Star4, Tick} from './EffectsM';

// Split steps (2026-11-13, made for the video "Reel Library 2"). Feedback: "from 0:34 to 0:46 just split the screen
// in two parts, with at the top the animations that explain the steps, redo all the animations and make them look
// better". Three steps drawn for the TOP half of a split screen (the video clip under it has split {side: "top",
// top: 960}): the same dotted purple panel, a step pill at the top left (number, name, three dots for the steps) and
// one big neat window per step from y 340 to 810, x 70 to 1010. Each step slides in from the right and leaves to the
// left, so the three items placed back to back read as one explainer. Captions go at the bottom of the panel
// (under about 835). Times in "label" are seconds after the item starts. Every piece is our own code.

const ink = colors.darkPurple;
const inOut = Easing.inOut(Easing.cubic);
const useT = () => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  return {frame, fps, t: frame / fps, d: durationInFrames / fps};
};
const E = (t: number, a: number, b: number, easing: (x: number) => number = easeOut) => interpolate(t, [a, Math.max(a + 0.001, b)], [0, 1], {...clamp, easing});
const pop = (t: number, at: number, dur = 0.4) => E(t, at, at + dur, bounceSettle);
const nums = (label: string, dv: number[]) => {
  const p = (label || '').split(',').map((s) => s.trim());
  return dv.map((v, i) => (p[i] !== undefined && p[i] !== '' && Number.isFinite(Number(p[i])) ? Number(p[i]) : v));
};
const lines = (text: string, dv: string) => {
  const own = (text || '').split('|').map((s) => s.trim());
  return dv.split('|').map((v, i) => (own[i] ? own[i] : v));
};
const ui = (size: number, weight = 400, op = 1, color: string = ink): React.CSSProperties => ({fontFamily: '"Noto Sans", Poppins', fontSize: size, fontWeight: weight, color, opacity: op, lineHeight: 1.25, whiteSpace: 'nowrap'});
const serif = (size: number): React.CSSProperties => ({fontFamily: '"Instrument Serif Upright", "Instrument Serif", serif', fontSize: size, color: ink, lineHeight: 1.15, whiteSpace: 'nowrap'});
const rox = (size: number, color: string = ink): React.CSSProperties => ({fontFamily: fonts.label, fontSize: size, color, letterSpacing: 1, textTransform: 'uppercase', lineHeight: 1, whiteSpace: 'nowrap'});
const pirage = (size: number, color: string = ink): React.CSSProperties => ({fontFamily: fonts.caption, fontSize: size, color, lineHeight: 1.15, whiteSpace: 'nowrap'});

// The window of every step (page px).
const P = {x: 70, y: 340, w: 940, h: 470};
const winLook: React.CSSProperties = {
  borderRadius: 34,
  background: colors.lilacMist,
  border: '2px solid rgba(255,255,255,0.95)',
  boxSizing: 'border-box',
  overflow: 'hidden',
  boxShadow: '0 34px 80px rgba(0,0,0,0.38), 0 0 0 9px rgba(197,161,244,0.18), inset 0 2px 0 #FFFFFF',
};
// In: slides in from the right with a small bounce. Out: slides away to the left.
const winMove = (t: number, d: number): React.CSSProperties => {
  const inP = E(t, 0, 0.45, bounceSettle);
  const out = E(t, d - 0.26, d, easeIn);
  return {translate: `${(1 - inP) * 190 - out * 220}px 0px`, scale: 0.93 + 0.07 * Math.min(1, inP) - out * 0.04, opacity: E(t, 0, 0.2) * (1 - out)};
};

// The purple panel of the top half: dots and two soft lights (no line at the split). Static, so the three
// steps placed back to back look like one panel.
const PanelBg: React.FC = () => (
  <AbsoluteFill style={{height: 960, overflow: 'hidden'}}>
    <div style={{position: 'absolute', inset: 0, background: ink}} />
    <div
      style={{
        position: 'absolute',
        inset: 0,
        backgroundImage: 'radial-gradient(rgba(197,161,244,0.26) 2.4px, transparent 2.9px)',
        backgroundSize: '36px 36px',
        backgroundPosition: '18px 18px',
        WebkitMaskImage: 'linear-gradient(180deg, #000 0%, #000 72%, transparent 92%)',
        maskImage: 'linear-gradient(180deg, #000 0%, #000 72%, transparent 92%)',
      }}
    />
    <div style={{position: 'absolute', left: -260, top: 150, width: 980, height: 760, background: 'radial-gradient(ellipse at 50% 50%, rgba(197,161,244,0.4), rgba(197,161,244,0) 64%)'}} />
    <div style={{position: 'absolute', right: -300, top: 360, width: 860, height: 700, background: 'radial-gradient(ellipse at 50% 50%, rgba(155,48,255,0.3), rgba(155,48,255,0) 64%)'}} />
    {/* 2026-11-13: the thin light line at the split was removed on request (all three step panels). */}
  </AbsoluteFill>
);

// The step pill: an orange number, the step name in Silkscreen, three dots (the current step in orange).
const StepTag: React.FC<{n: number; label: string; t: number; d: number}> = ({n, label, t, d}) => {
  const inP = E(t, 0.04, 0.46, bounceSettle);
  const out = E(t, d - 0.24, d, easeIn);
  return (
    <div
      style={{
        position: 'absolute',
        left: P.x,
        top: 262,
        height: 60,
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        padding: '0 24px 0 9px',
        borderRadius: 30,
        background: 'rgba(243,237,255,0.95)',
        border: '1.5px solid #FFFFFF',
        boxSizing: 'border-box',
        boxShadow: '0 12px 28px rgba(0,0,0,0.28)',
        translate: `${(1 - inP) * -70 - out * 50}px 0px`,
        opacity: Math.min(1, inP * 2) * (1 - out),
      }}
    >
      <div style={{width: 44, height: 44, borderRadius: 22, background: colors.orange, display: 'flex', alignItems: 'center', justifyContent: 'center', ...rox(26)}}>{n}</div>
      <div style={rox(30)}>{label}</div>
      <div style={{display: 'flex', gap: 7, marginLeft: 4}}>
        {[1, 2, 3].map((i) => (
          <div key={i} style={{width: i === n ? 24 : 10, height: 10, borderRadius: 5, background: i === n ? colors.orange : 'rgba(69,39,133,0.22)'}} />
        ))}
      </div>
    </div>
  );
};

// A file with a zip down the middle (lilac mist, dark purple line, orange pull tab).
const ZipIcon: React.FC<{w: number; style?: React.CSSProperties}> = ({w, style}) => (
  <svg width={w} height={w * 1.2} viewBox="0 0 100 120" style={style}>
    <path d="M8 6 H66 L92 32 V114 H8Z" fill="#FFFFFF" stroke={ink} strokeWidth={4.5} strokeLinejoin="round" />
    <path d="M66 6 V32 H92" fill={colors.lightLilacNew} stroke={ink} strokeWidth={4.5} strokeLinejoin="round" />
    {Array.from({length: 7}).map((_, i) => (
      <rect key={i} x={i % 2 ? 44 : 38} y={10 + i * 9} width={12} height={5} rx={2} fill={ink} />
    ))}
    <rect x={36} y={76} width={22} height={26} rx={6} fill={colors.orange} stroke={ink} strokeWidth={3.5} />
    <rect x={43} y={84} width={8} height={9} rx={2} fill="#FFFFFF" />
  </svg>
);
// An orange round badge with a white tick that draws itself.
const TickBadge: React.FC<{size: number; p: number; style?: React.CSSProperties}> = ({size, p, style}) => (
  <div style={{width: size, height: size, borderRadius: size / 2, background: colors.orange, border: '3px solid #FFFFFF', boxSizing: 'border-box', boxShadow: '0 6px 14px rgba(69,39,133,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', scale: Math.max(0, pop(p, 0, 0.6)), ...style}}>
    <Tick size={size * 0.7} p={E(p, 0.15, 0.7)} color="#FFFFFF" />
  </div>
);

// ---------- Step 1. Upload to Claude: the downloaded video is dragged into a neat copy of the Claude app ----------
// images[0] = the example video, text "file|prompt|Claude's answer card|greeting|step name", label "drag starts, paste, send".
export const SplitStepChat: React.FC<EffectProps> = ({images, text, label}) => {
  const {t, d} = useT();
  const [upAt, pasteAt, sendAt] = nums(label, [0.12, 0.85, 1.385]);
  const [, prompt, card, hello, tag] = lines(text, 'Shatter.mp4|Recreate this Shatter transition in code|Shatter transition|What shall we make today?|Upload to Claude');
  const WW = P.w;
  const land = upAt + 0.42;
  const drag = E(t, upAt, land, inOut);
  const ring = E(t, land, pasteAt - 0.03, (v) => v);
  const upDone = E(t, pasteAt - 0.05, pasteAt + 0.05);
  const over = E(t, upAt + 0.12, upAt + 0.24) * (1 - E(t, land - 0.02, land + 0.1));
  const paste = E(t, pasteAt, pasteAt + 0.1);
  const pasteGlow = 1 - E(t, pasteAt + 0.12, pasteAt + 0.45);
  const press = E(t, sendAt - 0.07, sendAt) * (1 - E(t, sendAt, sendAt + 0.12));
  const s = E(t, sendAt, sendAt + 0.4, inOut);
  const think = E(t, sendAt + 0.3, sendAt + 0.42);
  const cardAt = sendAt + 0.62;
  const cardP = E(t, cardAt, cardAt + 0.38, bounceSettle);
  // message box (window px): big on the new chat page, small at the bottom once the chat starts
  const BX = 40;
  const BW = WW - 80;
  const BY0 = 168;
  const BH0 = 272;
  const BY = BY0 + (376 - BY0) * s;
  const BH = BH0 + (74 - BH0) * s;
  // the video tile: dragged in from the left edge of the screen, then up on the right with their message
  const TW = 90 - 10 * s;
  const TH = 118 - 14 * s;
  const slotX = BX + 22;
  const slotY = BY0 + 22;
  const msgX = WW - 40 - 80;
  const msgY = 80;
  const fromX = -280;
  const fromY = 250;
  const before = t < sendAt;
  const tileX = before ? fromX + (slotX - fromX) * drag : slotX + (msgX - slotX) * s;
  const tileY = before ? fromY + (slotY - fromY) * drag - Math.sin(drag * Math.PI) * 70 : slotY + (msgY - slotY) * s;
  const tileK = before ? 1.3 - 0.3 * drag : 1;
  const tileR = before ? -10 * (1 - drag) : 0;
  // cursor (window px): carries the tile, then goes to the send button and clicks
  const sendX = BX + BW - 20 - 30;
  const sendY = BY0 + BH0 - 16 - 30;
  const goSend = E(t, pasteAt + 0.08, sendAt - 0.08, inOut);
  const grabX = tileX + TW * 0.62;
  const grabY = tileY + TH * 0.58;
  const curX = t < land ? grabX : grabX + (sendX - grabX) * goSend;
  const curY = t < land ? grabY : grabY + (sendY - grabY) * goSend;
  const curOp = E(t, upAt, upAt + 0.05) * (1 - E(t, sendAt + 0.15, sendAt + 0.4));
  return (
    <AbsoluteFill>
      <PanelBg />
      <StepTag n={1} label={tag} t={t} d={d} />
      <div style={{position: 'absolute', left: P.x, top: P.y, width: P.w, height: P.h, ...winMove(t, d)}}>
        <div style={{position: 'absolute', inset: 0, ...winLook}}>
          {/* top bar, like the app */}
          <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 64, display: 'flex', alignItems: 'center', gap: 12, padding: '0 28px', borderBottom: '1.5px solid rgba(69,39,133,0.1)', boxSizing: 'border-box'}}>
            <Spark size={32} />
            <div style={ui(26, 600)}>Claude</div>
            <div style={{flex: 1}} />
            <div style={ui(22, 500, 0.55 * s)}>{card}</div>
          </div>
          {/* new chat page: the greeting */}
          <div style={{position: 'absolute', left: 0, right: 0, top: 86 - s * 30, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 18, opacity: 1 - E(t, sendAt, sendAt + 0.18)}}>
            <Spark size={50} />
            <div style={serif(54)}>{hello}</div>
          </div>
          {/* their sent message on the right, under the video */}
          {s > 0 ? <div style={{position: 'absolute', right: 40, top: 196 + (1 - s) * 140, padding: '10px 24px', borderRadius: 24, background: colors.lightLilacNew, ...ui(28), opacity: E(t, sendAt + 0.1, sendAt + 0.3)}}>{prompt}</div> : null}
          {/* Claude answers: the spark thinks, then the result card pops in with the video playing */}
          {think > 0 ? (
            <div style={{position: 'absolute', left: 40, top: 270, opacity: think}}>
              <Spark size={44} style={{rotate: `${t * (t < cardAt ? 300 : 60)}deg`, scale: 1 + (t < cardAt ? Math.sin(t * 14) * 0.12 : 0)}} />
            </div>
          ) : null}
          {cardP > 0 ? (
            <div style={{position: 'absolute', left: 100, top: 252, width: 470, height: 104, borderRadius: 20, background: '#FFFFFF', border: '1.5px solid rgba(69,39,133,0.14)', boxSizing: 'border-box', boxShadow: '0 10px 26px rgba(69,39,133,0.16)', display: 'flex', alignItems: 'center', gap: 18, padding: '0 14px', scale: cardP, transformOrigin: '0% 50%', opacity: Math.min(1, cardP * 2)}}>
              <div style={{width: 64, height: 84, borderRadius: 12, overflow: 'hidden', background: colors.lilacNew, flexShrink: 0}}>{images[0] ? <CardMedia src={images[0]} w={64} h={84} /> : null}</div>
              <div style={{flex: 1}}>
                <div style={ui(27, 600)}>{card}</div>
                <div style={ui(21, 400, 0.55)}>Animation, made in code</div>
              </div>
              <div style={{width: 46, height: 46, borderRadius: 23, background: colors.orange, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
                <svg width={20} height={20} viewBox="0 0 20 20">
                  <path d="M6 3 L17 10 L6 17Z" fill="#FFFFFF" />
                </svg>
              </div>
            </div>
          ) : null}
          {/* the message box */}
          <div style={{position: 'absolute', left: BX, top: BY, width: BW, height: BH, borderRadius: 30, background: '#FFFFFF', border: '1.5px solid rgba(69,39,133,0.14)', boxSizing: 'border-box', boxShadow: '0 8px 24px rgba(69,39,133,0.1)'}}>
            <div style={{position: 'absolute', inset: 6, borderRadius: 25, border: `4px dashed ${colors.orange}`, background: 'rgba(239,156,84,0.08)', opacity: over}} />
            {before ? (
              <>
                <div style={{position: 'absolute', left: 24, top: 34, ...ui(32, 400, 0.45 * (1 - drag))}}>How can I help you today?</div>
                <div style={{position: 'absolute', left: 16, top: 152, padding: '0 8px', borderRadius: 8, background: `rgba(239,156,84,${0.4 * pasteGlow})`, ...ui(32), opacity: paste}}>{prompt}</div>
              </>
            ) : (
              <div style={{position: 'absolute', left: 84, bottom: 20, ...ui(28, 400, 0.45 * E(t, sendAt + 0.25, sendAt + 0.45))}}>Reply to Claude</div>
            )}
            <div style={{position: 'absolute', left: 16, bottom: 11, width: 52, height: 52, borderRadius: 26, border: '1.5px solid rgba(69,39,133,0.2)', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
              <svg width={24} height={24} viewBox="0 0 24 24">
                <path d="M12 3 V21 M3 12 H21" stroke={ink} strokeWidth={2.6} strokeLinecap="round" />
              </svg>
            </div>
            <div style={{position: 'absolute', right: 18, bottom: 9, width: 58, height: 58, borderRadius: 16, background: colors.orange, opacity: before ? 0.35 + 0.65 * paste : 0.35, scale: 1 - press * 0.18, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: paste > 0 && before ? '0 6px 14px rgba(239,156,84,0.45)' : undefined}}>
              <svg width={28} height={28} viewBox="0 0 100 100">
                <path d="M50 84 L50 18 M22 46 L50 16 L78 46" stroke="#FFFFFF" strokeWidth={12} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          </div>
          <Sheen p={E(t, 0.1, 0.8, (v) => v)} strength={0.35} />
        </div>
        {/* the video tile (outside the window's clip, so it can come in from the edge of the screen) */}
        <div style={{position: 'absolute', left: tileX, top: tileY, width: TW, height: TH, borderRadius: 16, overflow: 'hidden', background: colors.lilacNew, scale: tileK, rotate: `${tileR}deg`, border: '2.5px solid #FFFFFF', boxSizing: 'border-box', boxShadow: drag < 1 ? `0 ${22 * (1 - drag) + 4}px ${34 * (1 - drag) + 10}px rgba(0,0,0,${0.2 + 0.2 * (1 - drag)})` : '0 4px 12px rgba(69,39,133,0.18)'}}>
          {images[0] ? <CardMedia src={images[0]} w={TW} h={TH} /> : null}
          {t >= land && upDone < 1 ? (
            <svg width={TW} height={TH} viewBox={`0 0 ${TW} ${TH}`} style={{position: 'absolute', inset: 0, background: `rgba(69,39,133,${0.45 * (1 - upDone)})`}}>
              <circle cx={TW / 2} cy={TH / 2} r={22} fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth={6} opacity={1 - upDone} />
              <circle cx={TW / 2} cy={TH / 2} r={22} fill="none" stroke={colors.orange} strokeWidth={6} strokeLinecap="round" pathLength={100} strokeDasharray={100} strokeDashoffset={100 * (1 - ring)} transform={`rotate(-90 ${TW / 2} ${TH / 2})`} opacity={1 - upDone} />
            </svg>
          ) : null}
        </div>
        <Sparks x={sendX} y={sendY} p={E(t, sendAt, sendAt + 0.35, (v) => v)} size={0.8} />
        <Cursor x={curX} y={curY} down={press + (t >= upAt && t < land ? 0.6 : 0)} opacity={curOp} />
      </div>
    </AbsoluteFill>
  );
};

// ---------- Step 2. Download them all: the library page fills with templates, "Download all", they fly into a zip ----------
// images = template pictures for the grid, text "site|page title|number|button|zip name|step name",
// label "tiles start, button shines, click, saved".
export const SplitStepDownloadAll: React.FC<EffectProps> = ({images, text, label}) => {
  const {t, d} = useT();
  const [tilesAt, shineAt, clickAt, doneAt] = nums(label, [0.35, 1.23, 2.29, 2.75]);
  const [site, title, count, button, file, tag] = lines(text, 'duduexe.github.io|Reel Library|352|Download all|reel-library.zip|Or get them all');
  const total = Number(count) || 352;
  const WW = P.w;
  const COLS = 8;
  const N = 16;
  const TW = 100;
  const TH = 128;
  const GX = 40;
  const GY = 176;
  const GAP = (WW - 2 * GX - COLS * TW) / (COLS - 1);
  const counter = Math.round(total * E(t, tilesAt, tilesAt + 0.75, Easing.out(Easing.quad)));
  const shine = E(t, shineAt, shineAt + 0.55, (v) => v);
  const glow = E(t, shineAt, shineAt + 0.15) * (1 - E(t, shineAt + 0.5, shineAt + 0.9));
  const press = E(t, clickAt - 0.06, clickAt) * (1 - E(t, clickAt, clickAt + 0.13));
  const zipP = E(t, clickAt + 0.04, clickAt + 0.42, bounceSettle);
  const veil = E(t, clickAt + 0.04, clickAt + 0.3);
  const fill = E(t, clickAt + 0.12, doneAt - 0.02, (v) => v);
  const done = E(t, doneAt, doneAt + 0.5, (v) => v);
  // the button (window px)
  const BTW = 250;
  const BTH = 60;
  const BTX = WW - 40 - BTW;
  const BTY = 82;
  // the zip card, centred over the grid
  const ZW = 330;
  const ZH = 290;
  const ZX = WW / 2;
  const ZY = 300;
  // cursor (window px): comes in from the bottom right and clicks the button
  const enter = E(t, shineAt + 0.25, clickAt - 0.06, inOut);
  const c0x = WW - 60;
  const c0y = P.h + 30;
  const bx = BTX + BTW * 0.56;
  const by = BTY + BTH * 0.62;
  const curX = c0x + (bx - c0x) * enter;
  const curY = c0y + (by - c0y) * enter;
  const curOp = E(t, shineAt + 0.25, shineAt + 0.35) * (1 - E(t, clickAt + 0.2, clickAt + 0.4));
  const squash = t > clickAt + 0.3 && t < clickAt + 0.62 ? Math.sin((t - clickAt) * 48) * 0.035 : 0;
  const pics = images.length ? images : [''];
  return (
    <AbsoluteFill>
      <PanelBg />
      <StepTag n={2} label={tag} t={t} d={d} />
      <div style={{position: 'absolute', left: P.x, top: P.y, width: P.w, height: P.h, ...winMove(t, d)}}>
        <div style={{position: 'absolute', inset: 0, ...winLook}}>
          {/* browser bar */}
          <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 58, display: 'flex', alignItems: 'center', padding: '0 24px', gap: 10, borderBottom: '1.5px solid rgba(69,39,133,0.1)', boxSizing: 'border-box', background: 'rgba(230,213,250,0.55)'}}>
            {[0, 1, 2].map((i) => (
              <div key={i} style={{width: 16, height: 16, borderRadius: 8, background: colors.lilacNew}} />
            ))}
            <div style={{flex: 1, display: 'flex', justifyContent: 'center'}}>
              <div style={{height: 36, padding: '0 26px', borderRadius: 18, background: '#FFFFFF', display: 'flex', alignItems: 'center', gap: 10, ...ui(21, 500, 0.65)}}>
                <svg width={16} height={18} viewBox="0 0 16 18">
                  <rect x={1.5} y={8} width={13} height={9} rx={2} fill={ink} />
                  <path d="M4.5 8 V5.5 a3.5 3.5 0 0 1 7 0 V8" stroke={ink} strokeWidth={2} fill="none" />
                </svg>
                {site}
              </div>
            </div>
            <div style={{width: 74}} />
          </div>
          {/* page title and the counter */}
          <div style={{position: 'absolute', left: GX, top: 74, fontFamily: fonts.title, fontSize: 50, color: ink, lineHeight: 1.1, whiteSpace: 'nowrap'}}>{title}</div>
          <div style={{position: 'absolute', left: GX + 2, top: 132, ...ui(23, 500, 0.6)}}>
            <span style={{color: colors.orange, fontWeight: 700, opacity: 1}}>{counter}</span> free video templates
          </div>
          {/* the Download all button: it catches the light, then it is clicked */}
          <div style={{position: 'absolute', left: BTX, top: BTY, width: BTW, height: BTH, borderRadius: 30, background: ink, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, overflow: 'hidden', scale: 1 - press * 0.08, boxShadow: `0 8px 18px rgba(69,39,133,0.3), 0 0 0 ${6 * glow}px rgba(239,156,84,0.9), 0 0 ${36 * glow}px ${colors.orange}`}}>
            <svg width={26} height={26} viewBox="0 0 100 100">
              <path d="M50 14 V66 M26 44 L50 68 L74 44 M20 86 H80" stroke={colors.lilacMist} strokeWidth={11} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <div style={ui(26, 600, 1, colors.lilacMist)}>{button}</div>
            <Sheen p={shine} strength={0.55} />
          </div>
          {/* the templates: pop in one by one, then fly behind the zip card, into the zip */}
          {Array.from({length: N}).map((_, i) => {
            const col = i % COLS;
            const row = Math.floor(i / COLS);
            const x = GX + col * (TW + GAP);
            const y = GY + row * (TH + 12);
            const ap = E(t, tilesAt + i * 0.04, tilesAt + i * 0.04 + 0.32, bounceSettle);
            const order = (i * 7) % N;
            const f0 = clickAt + 0.08 + order * 0.015;
            const k = E(t, f0, f0 + 0.26, Easing.in(Easing.quad));
            const tx = ZX - TW / 2;
            const ty = ZY - ZH / 2 + 26 + 66 - TH / 2; // the middle of the zip icon
            const px = x + (tx - x) * k;
            const py = y + (ty - y) * k - Math.sin(k * Math.PI) * 60;
            if (k >= 1 || ap <= 0) return null;
            return (
              <div key={i} style={{position: 'absolute', left: px, top: py, width: TW, height: TH, borderRadius: 14, overflow: 'hidden', background: colors.lilacNew, border: '2px solid #FFFFFF', boxSizing: 'border-box', boxShadow: '0 6px 14px rgba(69,39,133,0.18)', scale: ap * (1 - 0.86 * k), rotate: `${(order % 3 - 1) * 14 * k}deg`, opacity: 1 - E(k, 0.55, 1, (v) => v), zIndex: k > 0 ? 3 : 1}}>
                {pics[i % pics.length] ? <Img src={staticFile(pics[i % pics.length])} style={{width: '100%', height: '100%', objectFit: 'cover'}} /> : null}
              </div>
            );
          })}
          {/* after the click: the page dims softly and the zip card comes up */}
          <div style={{position: 'absolute', left: 0, right: 0, top: 160, bottom: 0, background: `rgba(243,237,255,${0.72 * veil})`, zIndex: 2}} />
          {zipP > 0 ? (
            <div style={{position: 'absolute', left: ZX - ZW / 2, top: ZY - ZH / 2, width: ZW, height: ZH, borderRadius: 30, background: '#FFFFFF', border: '1.5px solid rgba(69,39,133,0.12)', boxSizing: 'border-box', boxShadow: '0 22px 50px rgba(69,39,133,0.25)', display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 26, scale: zipP, opacity: Math.min(1, zipP * 2), zIndex: 4}}>
              <div style={{position: 'relative'}}>
                <ZipIcon w={110} style={{scale: `${1 + squash} ${1 - squash}`, transformOrigin: '50% 100%'}} />
                {done > 0 ? <TickBadge size={56} p={done} style={{position: 'absolute', right: -30, top: -14}} /> : null}
              </div>
              <div style={{...ui(28, 600), marginTop: 14}}>{file}</div>
              {done < 0.2 ? (
                <div style={{position: 'relative', width: 220, height: 12, borderRadius: 6, background: colors.lightLilacNew, overflow: 'hidden', marginTop: 14}}>
                  <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: `${fill * 100}%`, background: colors.orange, borderRadius: 6}} />
                </div>
              ) : (
                <div style={{...ui(22, 500, 0.6), marginTop: 8}}>{total} videos saved</div>
              )}
            </div>
          ) : null}
          <Sheen p={E(t, 0.1, 0.8, (v) => v)} strength={0.3} />
        </div>
        <Sparks x={bx} y={by} p={E(t, clickAt, clickAt + 0.36, (v) => v)} size={0.85} />
        <Cursor x={curX} y={curY} down={press} opacity={curOp} />
      </div>
    </AbsoluteFill>
  );
};

// ---------- Step 3. The Claude skill: the SKILL.md card glows, opens into its checklist, Claude reads it and makes the animations ----------
// images = three example animations (videos) that come out, text "title|file|line 1|line 2|line 3|line 4|step name",
// label "glow, open, tick 1, tick 2, tick 3, tick 4, Claude appears, animations pop out, for you (ticks and sparkles)".
export const SplitStepSkill: React.FC<EffectProps> = ({images, text, label}) => {
  const {t, d} = useT();
  const [glowAt, openAt, t1, t2, t3, t4, nodeAt, popAt, youAt] = nums(label, [1.22, 2.3, 2.75, 3.25, 3.75, 4.25, 3.96, 5.41, 6.17]);
  const [title, file, i1, i2, i3, i4, tag] = lines(text, 'CLAUDE SKILL|SKILL.md|All 352 templates|One prompt for each|How to pick one|Rules to build it|Claude skill');
  const items = [i1, i2, i3, i4];
  const ticks = [t1, t2, t3, t4];
  const inP = pop(t, 0, 0.45);
  const out = E(t, d - 0.3, d, easeIn);
  // the card: centred and tilting, then it slides to the left and opens into the checklist
  const o = E(t, openAt, openAt + 0.5, inOut);
  const W = 380 + 60 * o;
  const H = 430 + 40 * o;
  const X = 350 + (P.x - 350) * o;
  const Y = 360 + (P.y - 360) * o;
  const ry = Math.sin(t * 1.7) * 12 * (1 - o);
  const rx = Math.cos(t * 1.3) * 5 * (1 - o);
  const glow = E(t, glowAt, glowAt + 0.9, (v) => v);
  const lit = E(t, glowAt, glowAt + 0.2) * (1 - E(t, glowAt + 0.5, glowAt + 1.0));
  const per = 2 * (W + H);
  const front = 1 - E(t, openAt, openAt + 0.2);
  const back = E(t, openAt + 0.25, openAt + 0.5);
  // Claude, on the right: reads the skill (light runs along the line), then the animations pop out
  const NX = 790;
  const NY = 430;
  const nodeP = pop(t, nodeAt, 0.45);
  const reading = E(t, nodeAt + 0.2, nodeAt + 0.4) * (1 - E(t, popAt, popAt + 0.3));
  const line = E(t, nodeAt + 0.1, nodeAt + 0.45);
  const p0 = [X + W + 6, 600];
  const p1 = [640, 600];
  const p2 = [640, NY];
  const p3 = [NX - 80, NY];
  const bez = (u: number) => {
    const a = (1 - u) ** 3;
    const b = 3 * (1 - u) ** 2 * u;
    const c = 3 * (1 - u) * u * u;
    const e = u ** 3;
    return [a * p0[0] + b * p1[0] + c * p2[0] + e * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + e * p3[1]];
  };
  const path = `M ${p0[0]} ${p0[1]} C ${p1[0]} ${p1[1]}, ${p2[0]} ${p2[1]}, ${p3[0]} ${p3[1]}`;
  const tiles = [0, 1, 2].map((i) => ({x: 560 + i * 148, y: 548, w: 136, h: 242, r: (i - 1) * 6, src: images[i] ?? images[0] ?? ''}));
  return (
    <AbsoluteFill>
      <PanelBg />
      <StepTag n={3} label={tag} t={t} d={d} />
      <AbsoluteFill style={{opacity: 1 - out, scale: 1 - out * 0.05, transformOrigin: '540px 575px'}}>
        {/* the line from the skill to Claude, with small lines of text travelling along it */}
        {nodeP > 0 ? (
          <svg width={1080} height={960} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
            <path d={path} stroke="rgba(230,213,250,0.65)" strokeWidth={5} strokeDasharray="2 14" strokeLinecap="round" fill="none" opacity={line} />
          </svg>
        ) : null}
        {reading > 0
          ? Array.from({length: 5}).map((_, i) => {
              const u = (t * 0.9 + i / 5) % 1;
              const [x, y] = bez(u);
              return <div key={i} style={{position: 'absolute', left: x - 22, top: y - 7, width: 44, height: 14, borderRadius: 7, background: i % 2 ? colors.lilacMist : colors.orange, opacity: reading * Math.min(1, Math.sin(u * Math.PI) * 2.5), boxShadow: '0 0 12px rgba(243,237,255,0.8)'}} />;
            })
          : null}
        {/* Claude: a glass circle with the spark, spinning while it reads */}
        {nodeP > 0 ? (
          <div style={{position: 'absolute', left: NX - 78, top: NY - 78, width: 156, height: 156, borderRadius: 78, background: 'linear-gradient(135deg, rgba(255,255,255,0.95), rgba(230,213,250,0.85))', border: '2px solid #FFFFFF', boxSizing: 'border-box', boxShadow: `0 20px 44px rgba(0,0,0,0.35), 0 0 0 ${8 + reading * 10 * (0.5 + 0.5 * Math.sin(t * 9))}px rgba(239,156,84,${0.18 + 0.2 * reading})`, display: 'flex', alignItems: 'center', justifyContent: 'center', scale: nodeP}}>
            <Spark size={96} style={{rotate: `${t * (40 + 260 * reading)}deg`}} />
          </div>
        ) : null}
        {/* the animations Claude makes: three example videos pop out of the spark */}
        {tiles.map((tl, i) => {
          const p = E(t, popAt + i * 0.12, popAt + i * 0.12 + 0.5, bounceSettle);
          const yp = E(t, youAt + i * 0.08, youAt + i * 0.08 + 0.6, (v) => v);
          const sx = NX + (tl.x + tl.w / 2 - NX) * Math.min(1, p);
          const sy = NY + (tl.y + tl.h / 2 - NY) * Math.min(1, p);
          return (
            <div key={i} style={{position: 'absolute', left: sx - tl.w / 2, top: sy - tl.h / 2, width: tl.w, height: tl.h, scale: 0.2 + 0.8 * p, rotate: `${tl.r * p}deg`, opacity: p > 0 ? Math.min(1, p * 3) : 0}}>
              <div style={{position: 'absolute', inset: 0, borderRadius: 20, overflow: 'hidden', background: colors.lilacNew, border: '3px solid #FFFFFF', boxSizing: 'border-box', boxShadow: '0 18px 36px rgba(0,0,0,0.35)'}}>
                {tl.src ? <CardMedia src={tl.src} w={tl.w - 6} h={tl.h - 6} /> : null}
              </div>
              {yp > 0 ? <TickBadge size={52} p={yp} style={{position: 'absolute', right: -14, top: -14}} /> : null}
            </div>
          );
        })}
        {/* "for you": lime sparkles around the animations */}
        {[
          [560, 520, 34],
          [1000, 530, 28],
          [700, 812, 30],
          [930, 808, 24],
          [612, 690, 20],
          [860, 500, 22],
        ].map(([x, y, sz], i) => {
          const sp = E(t, youAt + 0.05 + i * 0.05, youAt + 0.85 + i * 0.05, (v) => v);
          if (sp <= 0 || sp >= 1) return null;
          return <Star4 key={i} size={sz} color={colors.lime} style={{position: 'absolute', left: x - sz / 2, top: y - sz / 2, scale: Math.sin(sp * Math.PI) * 1.3, rotate: `${sp * 90}deg`, filter: 'drop-shadow(0 0 6px rgba(231,238,101,0.8))'}} />;
        })}
        {/* the skill card */}
        <div style={{position: 'absolute', left: X, top: Y, width: W, height: H, transform: `perspective(1100px) rotateY(${ry}deg) rotateX(${rx}deg)`, scale: 0.5 + 0.5 * inP, opacity: Math.min(1, inP * 3), transformOrigin: '50% 50%'}}>
          <div style={{position: 'absolute', inset: 0, ...winLook, borderRadius: 38, background: 'linear-gradient(150deg, #FFFFFF, rgba(243,237,255,0.96) 45%, rgba(230,213,250,0.94))'}}>
            {front > 0 ? (
              <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 18, opacity: front}}>
                <Spark size={150} style={{scale: 1 + lit * 0.22, filter: `drop-shadow(0 0 ${lit * 26}px ${colors.orange})`, rotate: `${Math.sin(t * 1.5) * 8}deg`}} />
                <div style={{...rox(40), textAlign: 'center'}}>{title}</div>
                <div style={{...pirage(32), padding: '6px 22px', borderRadius: 22, background: '#FFFFFF', border: '1.5px solid rgba(69,39,133,0.14)'}}>{file}</div>
              </div>
            ) : null}
            {back > 0 ? (
              <div style={{position: 'absolute', inset: 0, opacity: back}}>
                <div style={{height: 84, display: 'flex', alignItems: 'center', gap: 14, padding: '0 26px', borderBottom: '1.5px solid rgba(69,39,133,0.12)', background: 'rgba(230,213,250,0.5)'}}>
                  <Spark size={40} />
                  <div style={ui(28, 600)}>{file}</div>
                  <div style={{flex: 1}} />
                  <div style={{...rox(18), padding: '8px 12px', borderRadius: 14, background: colors.orange}}>{title.split(' ').pop()}</div>
                </div>
                <div style={{padding: '8px 26px'}}>
                  {items.map((it, i) => {
                    const show = E(t, openAt + 0.4 + i * 0.07, openAt + 0.65 + i * 0.07);
                    const tk = E(t, ticks[i], ticks[i] + 0.28);
                    const flash = E(t, ticks[i], ticks[i] + 0.1) * (1 - E(t, ticks[i] + 0.25, ticks[i] + 0.6));
                    return (
                      <div key={i} style={{display: 'flex', alignItems: 'center', gap: 18, height: 92, opacity: show, translate: `${(1 - show) * 24}px 0`, borderTop: i ? '1.5px solid rgba(69,39,133,0.1)' : undefined, background: `rgba(239,156,84,${0.14 * flash})`, margin: '0 -26px', padding: '0 26px'}}>
                        <div style={{position: 'relative', width: 48, height: 48, borderRadius: 14, background: tk > 0.3 ? 'rgba(239,156,84,0.18)' : '#FFFFFF', border: `2px solid ${tk > 0.3 ? colors.orange : 'rgba(69,39,133,0.28)'}`, boxSizing: 'border-box', flexShrink: 0, scale: 1 + Math.sin(Math.min(1, tk) * Math.PI) * 0.22}}>
                          <Tick size={46} p={tk} style={{position: 'absolute', left: 0, top: -4}} />
                        </div>
                        <div style={pirage(34)}>{it}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}
            <Sheen p={o < 1 ? ((t + 0.4) % 1.8) / 0.8 : E(t, nodeAt, nodeAt + 0.6, (v) => v)} strength={0.55} />
          </div>
          {/* Border Glow: a glow runs once all around the edge when they says "Claude" */}
          {glow > 0 && glow < 1 && o === 0 ? (
            <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', filter: `drop-shadow(0 0 10px ${colors.orange}) drop-shadow(0 0 4px #FFFFFF)`}}>
              <rect x={1} y={1} width={W - 2} height={H - 2} rx={38} fill="none" stroke={colors.orange} strokeWidth={6} strokeLinecap="round" pathLength={per} strokeDasharray={`${per * 0.24} ${per}`} strokeDashoffset={-glow * per} opacity={Math.min(1, (1 - glow) * 4)} />
            </svg>
          ) : null}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
