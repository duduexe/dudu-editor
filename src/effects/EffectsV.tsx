import React from 'react';
import {AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, easeOut, fonts} from '../brand';
import {clamp} from '../anim';
import {EffectProps} from './common';
import {Cursor, glassM, Sheen, Spark, Sparks, Tick} from './EffectsM';
import {LightChrome} from './EffectsK';
import {RecordingPanel} from './EffectsP';

// Set made for the video "Free Video Editor with Claude" (261130_reel_video_2, 2026-11-30). Glass style, brand
// colours and fonts only, every piece is our own code. Times in "label" are seconds after the item starts.
// Effects for the TOP half of a split screen (dotted dark purple panel, y 0 to 960, window from y about 255 to
// 800 so the captions fit at the bottom of the panel): chatNoEdit, videoChatSwap, recPuff, editingBar, countUp,
// previewWall. Over their footage, on the left: tagTrio, fanCovers, pillStack. Full screen: getEditor.

const ink = colors.darkPurple;
const useT = () => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  return {t: frame / fps, d: durationInFrames / fps};
};
const E = (t: number, a: number, b: number, easing: (x: number) => number = easeOut) => interpolate(t, [a, Math.max(a + 0.001, b)], [0, 1], {...clamp, easing});
const pop = (t: number, at: number, dur = 0.4) => E(t, at, at + dur, bounceSettle);
const nums = (label: string, dv: number[]) => {
  const p = (label || '').split(',').map((s) => s.trim());
  return dv.map((v, i) => (p[i] !== undefined && p[i] !== '' && Number.isFinite(Number(p[i])) ? Number(p[i]) : v));
};
const parts = (text: string, dv: string) => (text || dv).split('|').map((s) => s.trim());
const typed = (s: string, t: number, a: number, b: number) => s.slice(0, Math.round(s.length * E(t, a, b, (x) => x)));
const rox = (size: number, color: string = ink): React.CSSProperties => ({fontFamily: fonts.label, fontSize: size, color, letterSpacing: 1, textTransform: 'uppercase', lineHeight: 1, whiteSpace: 'nowrap'});
const ui = (size: number, color: string = ink): React.CSSProperties => ({fontFamily: fonts.ui, fontSize: size, color, lineHeight: 1.3});
const edged = (size: number, color: string, edge: number): React.CSSProperties => ({fontFamily: fonts.title, fontSize: size, color, WebkitTextStroke: `${edge * 2}px ${ink}`, paintOrder: 'stroke fill', lineHeight: 1, whiteSpace: 'nowrap'});

// The dotted dark purple panel of the top half (same look as the screen recording panel). slide 0 = above the frame.
export const DotPanel: React.FC<{slide?: number}> = ({slide = 1}) => (
  <AbsoluteFill style={{height: 960, overflow: 'hidden', translate: `0px ${(slide - 1) * 960}px`}}>
    <div style={{position: 'absolute', inset: 0, background: ink}} />
    <div
      style={{
        position: 'absolute',
        inset: 0,
        backgroundImage: 'radial-gradient(rgba(197,161,244,0.26) 2.4px, transparent 2.9px)',
        backgroundSize: '36px 36px',
        backgroundPosition: '18px 18px',
        WebkitMaskImage: 'linear-gradient(180deg, #000 0%, #000 74%, transparent 94%)',
        maskImage: 'linear-gradient(180deg, #000 0%, #000 74%, transparent 94%)',
      }}
    />
    <div style={{position: 'absolute', left: -260, top: 150, width: 980, height: 760, background: 'radial-gradient(ellipse at 50% 50%, rgba(197,161,244,0.4), rgba(197,161,244,0) 64%)'}} />
    <div style={{position: 'absolute', right: -300, top: 360, width: 860, height: 700, background: 'radial-gradient(ellipse at 50% 50%, rgba(155,48,255,0.3), rgba(155,48,255,0) 64%)'}} />
  </AbsoluteFill>
);

// ---------- Price tags x3 (rows 2 to 4) ----------
// Three frosted glass price tags hang from small pins on the left of their head and swing in one per beat; an orange
// marker line crosses out each price, all three flip to their lime side with FREE, then drop away.
// text = "price>small line|..." (3 tags), label = "in 1,in 2,in 3,strike,flip,drop".
export const TagTrio: React.FC<EffectProps> = ({text, label}) => {
  const {t} = useT();
  const [i1, i2, i3, strike, flip, drop] = nums(label, [0, 0.39, 0.83, 4.67, 5.47, 5.97]);
  const tags = parts(text, '49 €>ONCE|99 €>PER MONTH|199 €>PER YEAR').slice(0, 3);
  const spots = [
    {x: 82, y: 330, ins: i1},
    {x: 128, y: 540, ins: i2},
    {x: 82, y: 750, ins: i3},
  ];
  const W = 250;
  const H = 150;
  return (
    <AbsoluteFill>
      {tags.map((tg, i) => {
        const [price, small = ''] = tg.split('>');
        const s = spots[i];
        const p = pop(t, s.ins, 0.45);
        if (p <= 0) return null;
        const age = t - s.ins;
        const swing = 16 * Math.exp(-age * 2.1) * Math.sin(age * 7.5) + 2.4 * Math.sin(t * 2.1 + i * 1.7);
        const st = E(t, strike + i * 0.15, strike + i * 0.15 + 0.28, (x) => x);
        const fl = E(t, flip + i * 0.08, flip + i * 0.08 + 0.38);
        const dr = E(t, drop + i * 0.06, drop + i * 0.06 + 0.45, easeIn);
        const back = fl > 0.5;
        return (
          <div key={i} style={{position: 'absolute', left: s.x, top: s.y - 70, width: W, height: H + 70, transformOrigin: `${W / 2}px 0px`, rotate: `${swing + dr * (i % 2 ? 40 : -35)}deg`, translate: `0px ${dr * 1100}px`, scale: String(p), opacity: 1 - dr * 0.4}}>
            {/* pin and string */}
            <svg width={W} height={80} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
              <line x1={W / 2} y1={6} x2={W / 2} y2={76} stroke={colors.lightLilacNew} strokeWidth={4} />
              <circle cx={W / 2} cy={6} r={9} fill={colors.orange} stroke={ink} strokeWidth={3} />
            </svg>
            <div style={{position: 'absolute', left: 0, top: 70, width: W, height: H, transform: `perspective(700px) rotateY(${fl * 180}deg)`, transformStyle: 'preserve-3d'}}>
              {!back ? (
                <div style={{position: 'absolute', inset: 0, ...glassM(30, 0.86), display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8}}>
                  <div style={{position: 'absolute', left: W / 2 - 10, top: 10, width: 20, height: 20, borderRadius: 10, background: ink, opacity: 0.85}} />
                  <div style={{fontFamily: fonts.title, fontSize: 70, color: ink, lineHeight: 1, marginTop: 18, whiteSpace: 'nowrap', position: 'relative'}}>
                    {price}
                    {st > 0 ? (
                      <svg width={300} height={90} style={{position: 'absolute', left: -20, top: -6, overflow: 'visible'}}>
                        <line x1={0} y1={56} x2={(price.length * 36 + 40) * st} y2={30 - 4 * st} stroke={colors.orange} strokeWidth={11} strokeLinecap="round" />
                      </svg>
                    ) : null}
                  </div>
                  {small ? <div style={rox(26)}>{small}</div> : null}
                  <Sheen p={E(t, s.ins + 0.25, s.ins + 0.9, (x) => x)} strength={0.6} />
                </div>
              ) : (
                <div style={{position: 'absolute', inset: 0, borderRadius: 30, background: colors.lime, border: `4px solid ${ink}`, boxShadow: '0 18px 44px rgba(69,39,133,0.3)', transform: 'scaleX(-1)', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
                  <div style={{position: 'absolute', left: W / 2 - 10, top: 10, width: 20, height: 20, borderRadius: 10, background: ink}} />
                  <div style={{fontFamily: fonts.title, fontSize: 86, color: ink, lineHeight: 1, marginTop: 16}}>FREE</div>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// ---------- Covers fan (row 5) ----------
// Their past covers fan out one by one like a hand of cards at the left of their head (away from their face), glow on a
// word, then slide back into a pile at the end. images = covers, label = "first,gap,glow".
export const FanCovers: React.FC<EffectProps> = ({images, label}) => {
  const {t, d} = useT();
  const [first, gap, glow] = nums(label, [0.13, 0.42, 1.75]);
  const angles = [-22, -13, -4, 4, 12];
  const px = 285;
  const py = 990;
  const R = 300;
  const out = E(t, d - 0.4, d, easeIn);
  const g = E(t, glow, glow + 0.25) * (1 - E(t, glow + 0.7, glow + 1.2));
  return (
    <AbsoluteFill>
      {angles.map((a, i) => {
        const img = images[i % Math.max(1, images.length)];
        const p = pop(t, first + i * gap, 0.5);
        if (p <= 0) return null;
        const ang = a * p * (1 - out);
        const rad = (ang * Math.PI) / 180;
        const cx = px + Math.sin(rad) * R;
        const cy = py - Math.cos(rad) * R + out * 260 + Math.sin(t * 1.6 + i) * 5;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: cx - 75,
              top: cy - 133,
              width: 150,
              height: 267,
              borderRadius: 16,
              overflow: 'hidden',
              border: '5px solid #FFFFFF',
              boxSizing: 'border-box',
              background: colors.lilacMist,
              rotate: `${ang}deg`,
              scale: String(0.5 + 0.5 * p),
              opacity: Math.min(1, p * 2) * (1 - out),
              boxShadow: `0 16px 36px rgba(69,39,133,0.35)${g > 0 ? `, 0 0 ${40 * g}px ${14 * g}px rgba(239,156,84,${0.75 * g})` : ''}`,
            }}
          >
            {img ? <Img src={staticFile(img)} style={{width: '100%', height: '100%', objectFit: 'cover'}} /> : null}
            <Sheen p={E(t, glow + i * 0.06, glow + i * 0.06 + 0.6, (x) => x)} strength={0.55} />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// ---------- A neat copy of the Claude app window (shared by chatNoEdit and getEditor) ----------
const WinBar: React.FC<{title: string; dark?: boolean}> = ({title, dark}) => (
  <div style={{height: 50, display: 'flex', alignItems: 'center', gap: 10, padding: '0 20px', background: dark ? colors.lime : '#FFFFFF', borderBottom: dark ? 'none' : `1.5px solid ${colors.lightLilacNew}`, flexShrink: 0}}>
    {[0, 1, 2].map((k) => (
      <div key={k} style={{width: 15, height: 15, borderRadius: 8, background: dark ? ink : colors.lightLilacNew}} />
    ))}
    <div style={{...rox(24, ink), marginLeft: 14}}>{title}</div>
  </div>
);
const SendBtn: React.FC<{press?: number; size?: number}> = ({press = 0, size = 54}) => (
  <div style={{width: size, height: size, borderRadius: 14, background: colors.orange, display: 'flex', alignItems: 'center', justifyContent: 'center', scale: String(1 - press * 0.15), flexShrink: 0}}>
    <svg width={size * 0.5} height={size * 0.5} viewBox="0 0 100 100">
      <path d="M50 82 L50 20 M24 44 L50 18 L76 44" stroke="#FFFFFF" strokeWidth={13} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </div>
);
const Bubble: React.FC<{text: string; jump: number; size?: number; maxWidth?: number}> = ({text, jump, size = 30, maxWidth = 560}) => (
  <div style={{alignSelf: 'flex-end', maxWidth, padding: '14px 24px', borderRadius: 22, background: colors.lilacMist, border: `1.5px solid ${colors.lightLilacNew}`, ...ui(size), translate: `0px ${(1 - jump) * 160}px`, scale: String(0.8 + 0.2 * jump), opacity: jump > 0 ? 1 : 0, transformOrigin: '100% 100%'}}>{text}</div>
);
// Claude thinking: its spark turns; while `think` is between 0 and 1 three dots bounce.
const ClaudeLine: React.FC<{t: number; text: string; show: number; dots: boolean; size?: number}> = ({t, text, show, dots, size = 30}) => (
  <div style={{display: 'flex', gap: 16, alignItems: 'flex-start', opacity: show > 0 ? 1 : 0}}>
    <Spark size={46} style={{flexShrink: 0, rotate: `${t * 50}deg`, marginTop: 2}} />
    {dots ? (
      <div style={{display: 'flex', gap: 10, paddingTop: 16}}>
        {[0, 1, 2].map((i) => (
          <div key={i} style={{width: 14, height: 14, borderRadius: 7, background: colors.lilacNew, translate: `0 ${Math.sin(t * 11 + i) * 6}px`}} />
        ))}
      </div>
    ) : (
      <div style={ui(size)}>{text}</div>
    )}
  </div>
);

// ---------- Claude chat with no edit button (rows 6 and 7) ----------
// The panel slides down; a big neat Claude window: greeting and message box, their message types in and is sent;
// Claude answers with a block of text and a file card; a glass "Edit it myself" button shakes and an orange
// marker line crosses it out (it cannot be clicked). text = "message|answer|file|greeting",
// label = "type,send,answer,shake".
export const ChatNoEdit: React.FC<EffectProps> = ({text, label}) => {
  const {t, d} = useT();
  const [tType, tSend, tAns, tShake] = nums(label, [0.5, 2.62, 3.0, 5.31]);
  const [msg, ans, file, greet] = parts(text, 'edit my video for me please|Here is your edited video! I cut the pauses, added captions and a few effects.|my_video_edited.mp4|How can I help you today?');
  const slide = E(t, 0, 0.4);
  const win = pop(t, 0.22, 0.45);
  const out = E(t, d - 0.3, d, easeIn);
  const sent = t >= tSend;
  const press = interpolate(t, [tSend - 0.08, tSend, tSend + 0.1], [0, 1, 0], clamp);
  const jump = E(t, tSend, tSend + 0.35, bounceSettle);
  const ansText = typed(ans, t, tAns + 0.45, tAns + 1.6);
  const card = pop(t, tAns + 1.55, 0.4);
  const btn = pop(t, tAns + 1.9, 0.4);
  const shake = t > tShake && t < tShake + 0.45 ? Math.sin((t - tShake) * 60) * 10 * (1 - (t - tShake) / 0.45) : 0;
  const cross = E(t, tShake + 0.15, tShake + 0.45, (x) => x);
  const X = 70;
  const Y = 255;
  const W = 940;
  const H = 545;
  return (
    <AbsoluteFill>
      <DotPanel slide={slide} />
      <div style={{position: 'absolute', left: X, top: Y, width: W, height: H, borderRadius: 26, overflow: 'hidden', background: '#FFFFFF', boxShadow: '0 30px 70px rgba(0,0,0,0.4), 0 0 0 8px rgba(197,161,244,0.22)', display: 'flex', flexDirection: 'column', scale: String((0.85 + 0.15 * win) * (1 - out * 0.1)), opacity: Math.min(1, win * 1.8) * (1 - out), translate: `${-out * 300}px 0px`}}>
        <WinBar title="Claude" />
        {!sent ? (
          <div style={{flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 34}}>
            <div style={{display: 'flex', alignItems: 'center', gap: 18}}>
              <Spark size={58} />
              <div style={{fontFamily: fonts.subtitleSerifItalic, fontSize: 52, color: ink}}>{greet}</div>
            </div>
            <div style={{width: 800, minHeight: 130, borderRadius: 26, border: `2px solid ${colors.lightLilacNew}`, boxShadow: '0 8px 24px rgba(69,39,133,0.12)', padding: '22px 26px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16}}>
              <div style={ui(32, t < tType ? colors.lilacNew : ink)}>
                {t < tType ? 'Reply to Claude…' : typed(msg, t, tType, tSend - 0.25)}
                {t >= tType && t < tSend && Math.floor(t * 3) % 2 === 0 ? <span style={{color: colors.orange}}>|</span> : null}
              </div>
              <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                <div style={{width: 46, height: 46, borderRadius: 23, border: `2px solid ${colors.lightLilacNew}`, ...ui(32, ink), display: 'flex', alignItems: 'center', justifyContent: 'center'}}>+</div>
                <SendBtn press={press} />
              </div>
            </div>
          </div>
        ) : (
          <div style={{flex: 1, display: 'flex', flexDirection: 'column', padding: '26px 34px', gap: 22}}>
            <Bubble text={msg} jump={jump} />
            <ClaudeLine t={t} text={ansText} show={1} dots={t < tAns + 0.45} />
            {card > 0 ? (
              <div style={{display: 'flex', gap: 22, alignItems: 'center', marginLeft: 62}}>
                <div style={{display: 'flex', alignItems: 'center', gap: 16, padding: '14px 20px', borderRadius: 18, border: `2px solid ${colors.lightLilacNew}`, background: '#FFFFFF', boxShadow: '0 8px 20px rgba(69,39,133,0.14)', scale: String(card), transformOrigin: '0% 50%'}}>
                  <div style={{width: 52, height: 52, borderRadius: 12, background: colors.orange, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
                    <svg width={26} height={26} viewBox="0 0 100 100">
                      <path d="M30 18 L84 50 L30 82 Z" fill="#FFFFFF" />
                    </svg>
                  </div>
                  <div style={{display: 'flex', flexDirection: 'column', gap: 4}}>
                    <div style={ui(26)}>{file}</div>
                    <div style={rox(20, colors.lilacNew)}>DOWNLOAD</div>
                  </div>
                </div>
                {btn > 0 ? (
                  <div style={{position: 'relative', scale: String(btn), translate: `${shake}px 0px`}}>
                    <div style={{padding: '0 26px', height: 64, display: 'flex', alignItems: 'center', ...glassM(32, 0.9), border: `2px solid ${colors.lilacNew}`, opacity: 1 - cross * 0.35}}>
                      <div style={rox(30)}>EDIT IT MYSELF</div>
                    </div>
                    {cross > 0 ? (
                      <svg width={100} height={100} viewBox="0 0 100 100" preserveAspectRatio="none" style={{position: 'absolute', left: -14, top: -6, width: 'calc(100% + 28px)', height: 76, overflow: 'visible'}}>
                        <line x1={0} y1={72} x2={100 * cross} y2={72 - 44 * cross} stroke={colors.orange} strokeWidth={11} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                      </svg>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};

// ---------- Video window and Claude chat ping-pong (row 8) ----------
// A video player window and a Claude chat window overlap in the top panel; the one they names jumps to the front
// and the other slides back, a little faster each time. images = [video still], label = "jump 1,jump 2,jump 3"
// (the first jump brings the video to the front).
export const VideoChatSwap: React.FC<EffectProps> = ({images, label}) => {
  const {t, d} = useT();
  const jumps = nums(label, [1.77, 2.52, 3.53]);
  const inP = pop(t, 0, 0.45);
  const out = E(t, d - 0.25, d, easeIn);
  // k = how far the video is "in front" (0 = chat in front, 1 = video in front), eased around each jump.
  let k = 0;
  jumps.forEach((j, i) => {
    const dur = 0.36 - i * 0.05;
    const e = E(t, j - dur / 2, j + dur / 2);
    k = i % 2 === 0 ? k + (1 - k) * e : k * (1 - e);
  });
  const front = {x: 90, y: 330, s: 1};
  const backP = {x: 330, y: 270, s: 0.84};
  const place = (f: number) => ({x: backP.x + (front.x - backP.x) * f, y: backP.y + (front.y - backP.y) * f, s: backP.s + (front.s - backP.s) * f, lift: Math.sin(f * Math.PI) * 70});
  const vid = place(k);
  const chat = place(1 - k);
  const W = 660;
  const H = 440;
  const still = images[0];
  const Video = (
    <div key="v" style={{position: 'absolute', left: vid.x, top: vid.y + vid.lift * (k < 0.5 ? 1 : -1) * 0.4, width: W, height: H, scale: String(vid.s * inP), transformOrigin: '0% 0%', zIndex: k >= 0.5 ? 2 : 1, borderRadius: 24, overflow: 'hidden', background: '#000000', boxShadow: '0 30px 70px rgba(0,0,0,0.45)', border: '2px solid rgba(255,255,255,0.85)', filter: k < 0.5 ? `brightness(${0.75 + 0.25 * k * 2})` : undefined, display: 'flex', flexDirection: 'column'}}>
      <WinBar title="MY VIDEO" dark />
      <div style={{flex: 1, position: 'relative', background: ink, display: 'flex', justifyContent: 'center'}}>
        {still ? <Img src={staticFile(still)} style={{height: '100%', objectFit: 'cover'}} /> : null}
        <div style={{position: 'absolute', left: W / 2 - 40, top: (H - 50) / 2 - 40, width: 80, height: 80, borderRadius: 40, background: 'rgba(255,255,255,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
          <svg width={34} height={34} viewBox="0 0 100 100">
            <path d="M30 16 L86 50 L30 84 Z" fill={ink} />
          </svg>
        </div>
        <div style={{position: 'absolute', left: 24, right: 24, bottom: 18, height: 8, borderRadius: 4, background: 'rgba(255,255,255,0.35)'}}>
          <div style={{width: `${30 + t * 8}%`, height: '100%', borderRadius: 4, background: colors.orange}} />
        </div>
      </div>
    </div>
  );
  const Chat = (
    <div key="c" style={{position: 'absolute', left: chat.x, top: chat.y + chat.lift * (k >= 0.5 ? 1 : -1) * 0.4, width: W, height: H, scale: String(chat.s * inP), transformOrigin: '0% 0%', zIndex: k < 0.5 ? 2 : 1, borderRadius: 24, overflow: 'hidden', background: '#FFFFFF', boxShadow: '0 30px 70px rgba(0,0,0,0.45)', filter: k >= 0.5 ? `brightness(${0.75 + 0.25 * (1 - k) * 2})` : undefined, display: 'flex', flexDirection: 'column'}}>
      <WinBar title="Claude" />
      <div style={{flex: 1, padding: '22px 26px', display: 'flex', flexDirection: 'column', gap: 18}}>
        <Bubble text="make the title bigger please" jump={1} />
        <ClaudeLine t={t} text="Done! Download the new version." show={1} dots={false} size={28} />
        <div style={{marginTop: 'auto', height: 64, borderRadius: 20, border: `2px solid ${colors.lightLilacNew}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 10px 0 20px'}}>
          <div style={ui(26, colors.lilacNew)}>Reply to Claude…</div>
          <SendBtn size={44} />
        </div>
      </div>
    </div>
  );
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      <DotPanel />
      {k >= 0.5 ? [Chat, Video] : [Video, Chat]}
    </AbsoluteFill>
  );
};

// ---------- Screen recording that puffs up (row 9) ----------
// The screen recording panel, but its window starts small and puffs up in three puffs like a balloon until it
// fills its place. text = the recordingPanel settings (JSON), label = "start,puff 1,puff 2,puff 3".
export const RecPuff: React.FC<EffectProps> = (props) => {
  const {t} = useT();
  const [start, p1, p2, p3] = nums(props.label, [0.05, 0.59, 0.75, 0.91]);
  let cfg: {win?: number[]; radius?: number} = {};
  try {
    cfg = JSON.parse(props.text || '{}');
  } catch {
    cfg = {};
  }
  const [wx, wy, ww, wh] = cfg.win ?? [70, 300, 940, 502];
  const r = cfg.radius ?? 26;
  const s =
    0.32 * pop(t, start, 0.3) +
    0.22 * E(t, p1, p1 + 0.16, bounceSettle) +
    0.2 * E(t, p2, p2 + 0.16, bounceSettle) +
    0.26 * E(t, p3, p3 + 0.22, bounceSettle);
  const wob = 1 + 0.03 * Math.sin((t - p3) * 18) * Math.exp(-Math.max(0, t - p3) * 5) * (t > p3 ? 1 : 0);
  return (
    <AbsoluteFill>
      <DotPanel />
      <AbsoluteFill style={{clipPath: `inset(${wy}px ${1080 - wx - ww}px ${1920 - wy - wh}px ${wx}px round ${r}px)`, transformOrigin: `${wx + ww / 2}px ${wy + wh / 2}px`, transform: `scale(${s * wob}, ${s / wob})`, opacity: s > 0 ? 1 : 0}}>
        <RecordingPanel {...props} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------- Pills that pop in one per word and stay (row 16) ----------
// text = "A|B|C", label = "t1,t2,t3,x,y" (top left of the row of pills). Orange pills, Silkscreen, tilted.
export const PillStack: React.FC<EffectProps> = ({text, label}) => {
  const {t, d} = useT();
  const words = parts(text, 'CUTS|ANIMATIONS|SOUND FX');
  const v = nums(label, [0.5, 2.4, 3.9, 90, 690]);
  const x = v[3];
  const y = v[4];
  const out = E(t, d - 0.3, d, easeIn);
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      <div style={{position: 'absolute', left: x, top: y, display: 'flex', gap: 18, alignItems: 'center'}}>
        {words.map((w, i) => {
          const p = pop(t, v[i] ?? 0, 0.4);
          return (
            <div key={i} style={{height: 74, padding: '0 26px', borderRadius: 37, background: colors.orange, border: '2px solid rgba(255,255,255,0.8)', boxShadow: '0 14px 30px rgba(0,0,0,0.35)', display: 'flex', alignItems: 'center', rotate: `${i % 2 ? 3 : -4}deg`, scale: String(p), opacity: p > 0 ? 1 : 0, position: 'relative', overflow: 'hidden'}}>
              <div style={rox(40)}>{w}</div>
              <Sheen p={E(t, (v[i] ?? 0) + 0.2, (v[i] ?? 0) + 0.8, (z) => z)} strength={0.6} />
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ---------- Claude is editing: progress card (row 15) ----------
// A frosted glass card in the top panel: the Claude spark turns, a pill says what happens, a bar fills in orange
// and three small chips tick on as it passes them. text = "pill|chip|chip|chip", label = "fill start,fill end".
export const EditingBar: React.FC<EffectProps> = ({text, label}) => {
  const {t, d} = useT();
  const [a, b] = nums(label, [0.57, 3.6]);
  const [pill, ...chips] = parts(text, 'CLAUDE IS EDITING|CUTS|CAPTIONS|SOUND FX');
  const inP = pop(t, 0.05, 0.45);
  const out = E(t, d - 0.3, d, easeIn);
  const f = E(t, a, b, (x) => x * x * (3 - 2 * x));
  return (
    <AbsoluteFill>
      <DotPanel />
      <div style={{position: 'absolute', left: 100, top: 300, width: 880, height: 470, ...glassM(40, 0.8), scale: String((0.85 + 0.15 * inP) * (1 - out * 0.1)), opacity: Math.min(1, inP * 2) * (1 - out), padding: '50px 60px', display: 'flex', flexDirection: 'column', gap: 40}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 26}}>
          <Spark size={96} style={{rotate: `${t * 120}deg`}} />
          <div style={{height: 70, padding: '0 28px', borderRadius: 35, background: colors.lilacMist, border: '2px solid #FFFFFF', display: 'flex', alignItems: 'center'}}>
            <div style={rox(38)}>{pill}</div>
          </div>
        </div>
        <div style={{display: 'flex', alignItems: 'center', gap: 26}}>
          <div style={{flex: 1, height: 40, borderRadius: 20, background: 'rgba(69,39,133,0.14)', border: `2px solid rgba(255,255,255,0.9)`, overflow: 'hidden', position: 'relative'}}>
            <div style={{width: `${f * 100}%`, height: '100%', borderRadius: 20, background: `linear-gradient(90deg, ${colors.orange}, #F6B67E)`}} />
            <div style={{position: 'absolute', top: 0, bottom: 0, left: `${f * 100 - 14}%`, width: '12%', background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.7), transparent)', opacity: f > 0 && f < 1 ? 1 : 0}} />
          </div>
          <div style={{...edged(64, colors.orange, 3), width: 150, textAlign: 'right'}}>{Math.round(f * 100)}%</div>
        </div>
        <div style={{display: 'flex', gap: 20}}>
          {chips.map((c, i) => {
            const at = a + ((b - a) * (i + 1)) / chips.length - 0.1;
            const p = pop(t, at, 0.35);
            return (
              <div key={i} style={{height: 64, padding: '0 22px 0 14px', borderRadius: 32, background: '#FFFFFF', boxShadow: '0 8px 20px rgba(69,39,133,0.18)', display: 'flex', alignItems: 'center', gap: 8, scale: String(0.6 + 0.4 * Math.max(0, p)), opacity: Math.min(1, 0.35 + p)}}>
                <Tick size={44} p={E(t, at, at + 0.3)} />
                <div style={rox(30)}>{c}</div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------- 350+ count (row 21) ----------
// The top panel turns into the light lilac liquid chrome; a big orange number rolls up digit by digit like a slot
// machine and lands on a word, then the + pops and a glass pill names it. text = "number|pill", label = "start,land".
export const CountUp: React.FC<EffectProps> = ({text, label}) => {
  const {t, d} = useT();
  const [start, land] = nums(label, [1.22, 2.52]);
  const [numRaw, pill] = parts(text, '350+|FX IN MY LIBRARY');
  const digits = numRaw.replace(/[^0-9]/g, '').split('').map(Number);
  const plus = numRaw.includes('+');
  const inP = pop(t, 0, 0.4);
  const out = E(t, d - 0.25, d, easeIn);
  const size = 230;
  const lh = size * 1.02;
  const pl = pop(t, land + 0.05, 0.4);
  const pp = pop(t, land + 0.25, 0.4);
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      <AbsoluteFill style={{height: 960, overflow: 'hidden'}}>
        <LightChrome t={t + 3} />
      </AbsoluteFill>
      <div style={{position: 'absolute', left: 0, right: 0, top: 300, display: 'flex', justifyContent: 'center', alignItems: 'center', scale: String(0.8 + 0.2 * inP)}}>
        {digits.map((dg, i) => {
          const end = land - (digits.length - 1 - i) * 0.14;
          const spins = 2 + i;
          const total = spins * 10 + dg;
          const p = E(t, start, end, (x) => 1 - Math.pow(1 - x, 3));
          const pos = total * p;
          const bounce = t > end ? Math.sin((t - end) * 22) * 10 * Math.exp(-(t - end) * 9) : 0;
          return (
            <div key={i} style={{position: 'relative', width: size * 0.6, height: lh, overflow: 'hidden'}}>
              <div style={{position: 'absolute', left: 0, right: 0, top: -(pos % 10) * lh + bounce, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
                {Array.from({length: 11}).map((_, k) => (
                  <div key={k} style={{...edged(size, colors.orange, 6), height: lh, display: 'flex', alignItems: 'center'}}>{k % 10}</div>
                ))}
              </div>
            </div>
          );
        })}
        {plus ? <div style={{...edged(size, colors.orange, 6), scale: String(pl), opacity: pl > 0 ? 1 : 0, marginLeft: 6}}>+</div> : null}
      </div>
      <Sparks x={540} y={420} p={E(t, land, land + 0.6, (x) => x)} size={2.2} n={10} />
      <div style={{position: 'absolute', left: 0, right: 0, top: 600, display: 'flex', justifyContent: 'center'}}>
        <div style={{height: 82, padding: '0 34px', display: 'flex', alignItems: 'center', ...glassM(41, 0.88), rotate: '-3deg', scale: String(pp), opacity: pp > 0 ? 1 : 0}}>
          <div style={rox(42)}>{pill}</div>
          <Sheen p={E(t, land + 0.45, land + 1.1, (x) => x)} strength={0.6} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------- Wall of previews (row 22) ----------
// A slow tilted wall of preview tiles (their covers and library pictures) drifts by in the top panel.
// images = the pictures, label = "speed px per second".
export const PreviewWall: React.FC<EffectProps> = ({images, label}) => {
  const {t, d} = useT();
  const [speed] = nums(label, [140]);
  const inP = E(t, 0, 0.35);
  const out = E(t, d - 0.25, d, easeIn);
  const cols = 5;
  const rows = 6;
  const TW = 200;
  const TH = 300;
  const G = 26;
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      <DotPanel />
      <AbsoluteFill style={{height: 960, overflow: 'hidden'}}>
        <div style={{position: 'absolute', left: 540, top: 520, width: 0, height: 0, perspective: 1400}}>
          <div style={{position: 'absolute', left: -((TW + G) * cols) / 2, top: -((TH + G) * rows) / 2 - t * speed + 300, width: (TW + G) * cols, transform: 'rotateX(28deg) rotateZ(-14deg)', transformOrigin: '50% 50%', display: 'flex', flexWrap: 'wrap', gap: G, opacity: inP, scale: String(0.9 + 0.1 * inP)}}>
            {Array.from({length: cols * rows}).map((_, i) => {
              const img = images.length ? images[(i * 7) % images.length] : '';
              return (
                <div key={i} style={{width: TW, height: TH, borderRadius: 18, overflow: 'hidden', border: '3px solid rgba(255,255,255,0.85)', boxSizing: 'border-box', background: i % 3 ? colors.lilacNew : colors.lightLilacNew, boxShadow: '0 18px 40px rgba(0,0,0,0.35)', translate: `0px ${Math.sin(t * 2 + i) * 8}px`}}>
                  {img ? <Img src={staticFile(img)} style={{width: '100%', height: '100%', objectFit: 'cover'}} /> : null}
                </div>
              );
            })}
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------- How to get it: full-screen scene (rows 24 to 27) ----------
// On the light lilac liquid chrome (it opens from the middle like a zoom-through out of their face):
// A. a big glass DOWNLOAD button drops in and is pressed, a ring fills and a tick pops;
// B. a glass browser types their link, the page opens on a prompt box, Copy is pressed and turns to Copied;
// C. a dark Claude Code terminal slides in, the prompt is pasted, the answer line comes in with an orange tick;
// D. the terminal slides out and the Claude desktop app slides in, the prompt is pasted and sent, Claude says Done.
// At the end three chrome panels wipe across and reveal them again.
// text = "link|prompt|terminal answer|app answer", label = "B,C,D,press,link,copy,terminal tick,done,bar top,
// scroll,copy x,copy y,copy w,copy h,page width". Everything stays between y 290 and 1150 (captions go under it
// on their glass pill; "bar top" = top of that slim bar, 120 high, default 1206: put it where the captions sit).
// 2026-12-01: images[0] = a real screenshot of the download page (full page): then B shows that page in the
// browser instead of the drawn one, at x 70 to 880 (left of the app buttons), scrolls down by "scroll" (page px)
// to its prompt box, and the cursor presses its real Copy button (copy x, y, w, h in page px), a COPIED pill pops
// beside it, in the empty bottom row of the prompt box.
// 2026-12-01 (2): text parts 5 and up = the setup steps that tick in one by one in the terminal (C) and are listed
// under Claude's answer in the app (D), so neither window has a big empty space.
// 2026-12-01 (3): 16th label value "full at" (seconds, default 0). Before it, their footage stays full screen and only
// the glass DOWNLOAD button floats over it, low on the left over their chest (centre 510, 1105, 90 %, under the chin,
// above the captions, left of the app buttons); at "full at" the light lilac scene opens behind the button, which
// keeps its place until it is pressed. The slim caption bar comes in with the scene.
export const GetEditor: React.FC<EffectProps> = ({text, label, images}) => {
  const {t, d} = useT();
  const [B, C, D, tPress, tLink, tCopy, tTerm, tDone, barTop, scrollTo, cpX, cpY, cpW, cpH, pageW, fullAt] = nums(label, [3.93, 7.71, 10.04, 2.84, 5.24, 6.26, 9.46, 11.46, 1206, 620, 596, 1329, 74, 34, 720, 0]);
  const over = fullAt > 0; // the button starts over their footage
  const btnX = over ? 510 : 540; // button centre
  const btnY = over ? 1105 : 655;
  const btnS = over ? 0.9 : 1;
  const shot = images && images.length ? images[0] : '';
  const [link, prompt, termAns, appAns, ...stepsRaw] = parts(text, 'github.com/duduexe/dudu-editor|Set up the free Dudu video editor on my Mac and open it for me|Dudu editor installed|Done! Your editor is ready.');
  const steps = stepsRaw.filter(Boolean).length ? stepsRaw.filter(Boolean) : ['Downloading Dudu Editor from GitHub', 'Setting it up with SETUP.md', 'Opening the editor'];
  const open = E(t, fullAt, fullAt + 0.42, (x) => 1 - Math.pow(1 - x, 2));
  const flash = t < fullAt ? 0 : interpolate(t, [fullAt, fullAt + 0.12, fullAt + 0.4], [0.9, 0.6, 0], clamp);
  const wipe = E(t, d - 0.5, d, (x) => x);
  const hide = t > d - 0.25;
  // phase visibility helpers
  const phase = (a: number, b: number) => ({inP: E(t, a, a + 0.45, bounceSettle), outP: E(t, b - 0.3, b, easeIn)});
  const A = phase(0.15, B);
  const Bp = phase(B, C);
  const Cp = phase(C, D + 0.1);
  const Dp = phase(D, d + 1);
  // A
  const press = interpolate(t, [tPress - 0.06, tPress, tPress + 0.16], [0, 1, 0], clamp);
  const ring = E(t, tPress, tPress + 0.75, (x) => x);
  const tickA = pop(t, tPress + 0.75, 0.4);
  const curA = E(t, tPress - 1.0, tPress - 0.1);
  // B
  const linkTyped = typed(link, t, B + 0.35, tLink - 0.15);
  const loaded = E(t, tLink, tLink + 0.4);
  const pressC = interpolate(t, [tCopy - 0.06, tCopy, tCopy + 0.16], [0, 1, 0], clamp);
  const copied = t >= tCopy;
  const curB = E(t, tCopy - 0.7, tCopy - 0.08);
  // C
  const pasted = t >= C + 0.45;
  const w0 = C + 0.6;
  const stepLen = Math.max(0.15, (tTerm - w0) / Math.max(1, steps.length));
  const tickC = pop(t, tTerm, 0.4);
  // D
  const pastedD = t >= D + 0.4;
  const sentD = t >= D + 0.85;
  const jumpD = E(t, D + 0.85, D + 1.2, bounceSettle);
  const doneD = pop(t, tDone, 0.4);
  if (hide && wipe >= 1) return null;
  // A: download button (drawn inside the scene, or on top of their footage first when "full at" is set)
  const aBlock =
    t < B ? (
      <div style={{position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, translate: `0px ${(1 - A.inP) * -500 - A.outP * 200}px`, opacity: Math.min(1, A.inP * 2) * (1 - A.outP)}}>
        <div style={{position: 'absolute', left: btnX - 350, top: btnY - 95, width: 700, height: 190, scale: String(btnS * (1 - press * 0.07))}}>
                <svg width={760} height={250} style={{position: 'absolute', left: -30, top: -30, overflow: 'visible'}}>
                  <rect x={8} y={8} width={744} height={234} rx={117} fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth={10} />
                  <rect x={8} y={8} width={744} height={234} rx={117} fill="none" stroke={colors.orange} strokeWidth={10} strokeLinecap="round" pathLength={100} strokeDasharray={100} strokeDashoffset={100 * (1 - ring)} />
                </svg>
                <div style={{position: 'absolute', inset: 0, ...glassM(95, 0.9), border: '3px solid #FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 28}}>
                  {tickA > 0 ? (
                    <div style={{width: 96, height: 96, borderRadius: 48, background: colors.lime, border: `4px solid ${ink}`, display: 'flex', alignItems: 'center', justifyContent: 'center', scale: String(tickA)}}>
                      <Tick size={70} p={E(t, tPress + 0.8, tPress + 1.1)} color={ink} />
                    </div>
                  ) : (
                    <svg width={80} height={80} viewBox="0 0 100 100">
                      <path d="M50 12 L50 66 M26 44 L50 68 L74 44 M18 86 L82 86" stroke={ink} strokeWidth={11} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                  <div style={{...rox(64), fontWeight: 700}}>{tickA > 0 ? 'DOWNLOADED' : 'DOWNLOAD'}</div>
                  <Sheen p={E(t, 0.6, 1.4, (x) => x)} strength={0.6} />
                </div>
              </div>
              <Sparks x={btnX} y={btnY} p={E(t, tPress + 0.8, tPress + 1.3, (x) => x)} size={2.6 * btnS} n={12} />
              <Cursor x={(over ? 840 : 900) + (btnX + 80 * btnS - (over ? 840 : 900)) * curA} y={(over ? 1485 : 1080) + (btnY + 45 * btnS - (over ? 1485 : 1080)) * curA} down={press} opacity={curA > 0 && t < tPress + 0.5 ? 1 : 0} />
            </div>
    ) : null;
  return (
    <AbsoluteFill>
      {!hide && t >= fullAt ? (
        <AbsoluteFill style={{clipPath: `circle(${220 + open * 1300}px at 540px 760px)`}}>
          <LightChrome t={t} />
          {over ? null : aBlock}
          {/* B (real page): browser with the screenshot of the real download page, scroll, copy */}
          {shot && t >= B && t < C ? (() => {
            const k = 810 / pageW;
            const sc = scrollTo * E(t, tLink + 0.4, tCopy - 0.3, (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2));
            const bx = cpX * k;
            const by = 102 + (cpY - sc) * k;
            const bw = cpW * k;
            const bh = cpH * k;
            const cp = pop(t, tCopy + 0.05, 0.4);
            return (
              <div style={{position: 'absolute', left: 70, top: 290, width: 810, height: 1040, ...glassM(34, 0.86), border: '2px solid #FFFFFF', overflow: 'hidden', display: 'flex', flexDirection: 'column', translate: `${(1 - Bp.inP) * 900 - Bp.outP * 900}px 0px`, opacity: 1 - Bp.outP}}>
                <div style={{height: 96, display: 'flex', alignItems: 'center', gap: 12, padding: '0 26px', borderBottom: '1.5px solid rgba(255,255,255,0.9)', flexShrink: 0}}>
                  {[0, 1, 2].map((k2) => (
                    <div key={k2} style={{width: 16, height: 16, borderRadius: 8, background: colors.lilacNew}} />
                  ))}
                  <div style={{flex: 1, marginLeft: 16, height: 60, borderRadius: 30, background: '#FFFFFF', display: 'flex', alignItems: 'center', padding: '0 24px', ...ui(30), whiteSpace: 'nowrap', overflow: 'hidden'}}>
                    <svg width={26} height={26} viewBox="0 0 100 100" style={{marginRight: 14, flexShrink: 0}}>
                      <circle cx={42} cy={42} r={28} stroke={colors.lilacNew} strokeWidth={10} fill="none" />
                      <line x1={64} y1={64} x2={88} y2={88} stroke={colors.lilacNew} strokeWidth={10} strokeLinecap="round" />
                    </svg>
                    {linkTyped}
                    {t < tLink && Math.floor(t * 3) % 2 === 0 ? <span style={{color: colors.orange}}>|</span> : null}
                  </div>
                </div>
                <div style={{height: 6, width: `${loaded * 100}%`, background: colors.orange, opacity: loaded < 1 ? 1 : 0, flexShrink: 0}} />
                <div style={{position: 'relative', flex: 1, overflow: 'hidden', background: colors.lilacMist}}>
                  <Img src={staticFile(shot)} style={{position: 'absolute', left: 0, top: -sc * k + (1 - loaded) * 40, width: 810, opacity: loaded}} />
                </div>
                {/* the real Copy button turns to Copied when pressed, a COPIED pill pops above it */}
                {copied ? (
                  <div style={{position: 'absolute', left: bx, top: by, width: bw, height: bh, borderRadius: 11, background: colors.orange, border: `2px solid ${ink}`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: fonts.ui, fontWeight: 800, fontSize: 15 * k, color: ink, scale: String(1 - pressC * 0.1)}}>Copied</div>
                ) : pressC > 0 ? (
                  <div style={{position: 'absolute', left: bx, top: by, width: bw, height: bh, borderRadius: 11, background: 'rgba(69,39,133,0.15)', scale: String(1 - pressC * 0.1)}} />
                ) : null}
                {cp > 0 ? (
                  <div style={{position: 'absolute', right: 810 - bx + 16, top: by + bh / 2 - 36, height: 72, padding: '0 26px', borderRadius: 36, background: colors.orange, border: `3px solid ${ink}`, display: 'flex', alignItems: 'center', gap: 12, rotate: '-3deg', scale: String(cp), transformOrigin: '80% 100%'}}>
                    <Tick size={38} p={E(t, tCopy + 0.1, tCopy + 0.4)} color={ink} />
                    <div style={rox(38)}>COPIED</div>
                  </div>
                ) : null}
                <Cursor x={300 + (bx + bw / 2 - 300) * curB} y={760 + (by + bh / 2 - 760) * curB} down={pressC} opacity={curB > 0 && t < tCopy + 0.5 ? 1 : 0} />
              </div>
            );
          })() : null}
          {/* B: browser, prompt, copy (drawn page, when there is no screenshot) */}
          {!shot && t >= B && t < C ? (
            <div style={{position: 'absolute', left: 80, top: 300, width: 920, height: 820, ...glassM(34, 0.86), border: '2px solid #FFFFFF', display: 'flex', flexDirection: 'column', translate: `${(1 - Bp.inP) * 900 - Bp.outP * 900}px 0px`, opacity: 1 - Bp.outP}}>
              <div style={{height: 96, display: 'flex', alignItems: 'center', gap: 12, padding: '0 26px', borderBottom: '1.5px solid rgba(255,255,255,0.9)'}}>
                {[0, 1, 2].map((k) => (
                  <div key={k} style={{width: 16, height: 16, borderRadius: 8, background: colors.lilacNew}} />
                ))}
                <div style={{flex: 1, marginLeft: 16, height: 60, borderRadius: 30, background: '#FFFFFF', display: 'flex', alignItems: 'center', padding: '0 24px', ...ui(32)}}>
                  <svg width={26} height={26} viewBox="0 0 100 100" style={{marginRight: 14}}>
                    <circle cx={42} cy={42} r={28} stroke={colors.lilacNew} strokeWidth={10} fill="none" />
                    <line x1={64} y1={64} x2={88} y2={88} stroke={colors.lilacNew} strokeWidth={10} strokeLinecap="round" />
                  </svg>
                  {linkTyped}
                  {t < tLink && Math.floor(t * 3) % 2 === 0 ? <span style={{color: colors.orange}}>|</span> : null}
                </div>
              </div>
              <div style={{height: 6, width: `${loaded * 100}%`, background: colors.orange, opacity: loaded < 1 ? 1 : 0}} />
              <div style={{flex: 1, padding: '40px 50px', display: 'flex', flexDirection: 'column', gap: 30, opacity: loaded, translate: `0px ${(1 - loaded) * 40}px`}}>
                <div style={{fontFamily: fonts.title, fontSize: 70, color: ink, lineHeight: 1}}>Free Video Editor</div>
                <div style={{position: 'relative', borderRadius: 28, background: ink, padding: '50px 40px 40px', boxShadow: '0 18px 40px rgba(69,39,133,0.35)'}}>
                  <div style={{position: 'absolute', left: 30, top: -24, height: 48, padding: '0 20px', borderRadius: 24, background: colors.orange, display: 'flex', alignItems: 'center'}}>
                    <div style={rox(26)}>SETUP PROMPT</div>
                  </div>
                  <div style={{...ui(36, colors.lilacMist), lineHeight: 1.35}}>{prompt}</div>
                </div>
                <div style={{display: 'flex', alignItems: 'center', gap: 20}}>
                  <div style={{height: 84, padding: '0 34px', borderRadius: 42, background: copied ? colors.lime : colors.orange, border: `3px solid ${ink}`, display: 'flex', alignItems: 'center', gap: 14, scale: String(1 - pressC * 0.1)}}>
                    {copied ? <Tick size={46} p={E(t, tCopy, tCopy + 0.3)} color={ink} /> : null}
                    <div style={rox(40)}>{copied ? 'COPIED' : 'COPY'}</div>
                  </div>
                </div>
              </div>
              <Cursor x={700 - 420 * curB} y={760 + 60 * curB} down={pressC} opacity={curB > 0 && t < tCopy + 0.5 ? 1 : 0} />
            </div>
          ) : null}
          {/* C: terminal */}
          {t >= C && t < D + 0.1 ? (
            <div style={{position: 'absolute', left: 80, top: 330, width: 920, height: 650, borderRadius: 30, overflow: 'hidden', background: ink, boxShadow: '0 34px 80px rgba(69,39,133,0.45)', border: '2px solid rgba(255,255,255,0.8)', display: 'flex', flexDirection: 'column', translate: `${(1 - Cp.inP) * 900 - Cp.outP * 1000}px 0px`}}>
              <WinBar title="CLAUDE CODE IN TERMINAL" dark />
              <div style={{flex: 1, background: 'rgba(0,0,0,0.38)', padding: '30px 36px', display: 'flex', flexDirection: 'column', gap: 22, fontFamily: '"JetBrains Mono", Menlo, monospace', fontSize: 31, color: colors.lightLilacNew, lineHeight: 1.35}}>
                <div style={{display: 'flex', gap: 14, alignItems: 'center'}}>
                  <Spark size={40} />
                  <span style={{color: colors.lilacNew}}>Claude Code</span>
                </div>
                <div>
                  <span style={{color: colors.orange}}>{'> '}</span>
                  {pasted ? <span style={{background: t < C + 0.75 ? 'rgba(197,161,244,0.35)' : 'transparent'}}>{prompt}</span> : Math.floor(t * 3) % 2 === 0 ? '|' : ''}
                </div>
                {/* the setup steps come in one by one: dots while working, then a lilac tick */}
                <div style={{display: 'flex', flexDirection: 'column', gap: 12}}>
                  {steps.map((s, i) => {
                    const at = w0 + i * stepLen;
                    const inS = E(t, at, at + 0.2);
                    if (inS <= 0) return null;
                    const doneAt = at + stepLen * 0.85;
                    const ok = t >= doneAt;
                    return (
                      <div key={i} style={{display: 'flex', alignItems: 'center', gap: 16, opacity: inS, translate: `${(1 - inS) * -30}px 0px`}}>
                        <div style={{width: 40, height: 40, borderRadius: 20, border: `3px solid ${colors.lilacNew}`, background: ok ? colors.lilacNew : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxSizing: 'border-box'}}>
                          {ok ? <Tick size={28} p={E(t, doneAt, doneAt + 0.2)} color={ink} /> : null}
                        </div>
                        <span style={{color: ok ? colors.lightLilacNew : colors.lilacNew}}>{s + (ok ? '' : '.'.repeat(1 + (Math.floor(t * 6) % 3)))}</span>
                      </div>
                    );
                  })}
                </div>
                {tickC > 0 ? (
                  <div style={{display: 'flex', alignItems: 'center', gap: 18, scale: String(0.8 + 0.2 * tickC), transformOrigin: '0% 50%'}}>
                    <div style={{width: 54, height: 54, borderRadius: 27, background: colors.orange, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
                      <Tick size={40} p={E(t, tTerm, tTerm + 0.3)} color="#FFFFFF" />
                    </div>
                    <span style={{color: '#FFFFFF'}}>{termAns}</span>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}
          {/* D: Claude desktop app */}
          {t >= D ? (
            <div style={{position: 'absolute', left: 80, top: 330, width: 920, height: 700, borderRadius: 30, overflow: 'hidden', background: '#FFFFFF', boxShadow: '0 34px 80px rgba(69,39,133,0.4)', display: 'flex', flexDirection: 'column', translate: `${(1 - Dp.inP) * 1000}px 0px`}}>
              <WinBar title="CLAUDE CODE DESKTOP APP" />
              <div style={{flex: 1, display: 'flex'}}>
                <div style={{width: 170, background: colors.lilacMist, borderRight: `1.5px solid ${colors.lightLilacNew}`, padding: '26px 18px', display: 'flex', flexDirection: 'column', gap: 18}}>
                  <Spark size={46} />
                  {[0, 1, 2, 3].map((k) => (
                    <div key={k} style={{height: 16, borderRadius: 8, background: colors.lightLilacNew, width: `${90 - k * 14}%`}} />
                  ))}
                </div>
                <div style={{flex: 1, padding: '26px 28px', display: 'flex', flexDirection: 'column', gap: 20}}>
                  {sentD ? <Bubble text={prompt} jump={jumpD} size={25} maxWidth={620} /> : <div style={{flex: 1}} />}
                  {sentD && doneD <= 0 ? <ClaudeLine t={t} text="" show={1} dots /> : null}
                  {doneD > 0 ? (
                    <div style={{display: 'flex', flexDirection: 'column', gap: 14, scale: String(0.85 + 0.15 * doneD), transformOrigin: '0% 0%'}}>
                      <div style={{display: 'flex', alignItems: 'center', gap: 16}}>
                        <Spark size={46} style={{flexShrink: 0, rotate: `${t * 50}deg`}} />
                        <div style={{...ui(32), fontWeight: 700}}>{appAns}</div>
                        <div style={{width: 48, height: 48, borderRadius: 24, background: colors.orange, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0}}>
                          <Tick size={34} p={E(t, tDone, tDone + 0.3)} color="#FFFFFF" />
                        </div>
                      </div>
                      {/* what Claude did, ticking in one by one under its answer */}
                      <div style={{marginLeft: 62, display: 'flex', flexDirection: 'column', gap: 10}}>
                        {steps.map((s, i) => {
                          const p = pop(t, tDone + 0.1 + i * 0.1, 0.3);
                          return (
                            <div key={i} style={{display: 'flex', alignItems: 'center', gap: 12, opacity: p > 0 ? 1 : 0, scale: String(0.8 + 0.2 * p), transformOrigin: '0% 50%'}}>
                              <div style={{width: 34, height: 34, borderRadius: 17, background: colors.lime, border: `2.5px solid ${ink}`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0}}>
                                <Tick size={22} p={E(t, tDone + 0.15 + i * 0.1, tDone + 0.35 + i * 0.1)} color={ink} />
                              </div>
                              <div style={ui(26)}>{s.replace(/^Downloading/, 'Downloaded').replace(/^Setting/, 'Set').replace(/^Opening/, 'Opened')}</div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                  <div style={{marginTop: 'auto', minHeight: 96, borderRadius: 24, border: `2px solid ${colors.lightLilacNew}`, padding: '16px 16px 14px 24px', display: 'flex', alignItems: 'flex-end', gap: 16, boxShadow: '0 8px 22px rgba(69,39,133,0.12)', flexShrink: 0}}>
                    <div style={{flex: 1, ...ui(pastedD && !sentD ? 22 : 28, pastedD && !sentD ? ink : colors.lilacNew)}}>{pastedD && !sentD ? prompt : 'Reply to Claude…'}</div>
                    <SendBtn press={interpolate(t, [D + 0.78, D + 0.85, D + 0.95], [0, 1, 0], clamp)} />
                  </div>
                </div>
              </div>
            </div>
          ) : null}
          {/* slim dark glass bar one line high under the captions (y barTop to barTop + 120) */}
          <div style={{position: 'absolute', left: 193, right: 193, top: barTop, height: 120, borderRadius: 60, background: 'rgba(69,39,133,0.88)', border: '1.5px solid rgba(255,255,255,0.35)', boxShadow: '0 16px 40px rgba(69,39,133,0.35)', opacity: E(t, fullAt + 0.3, fullAt + 0.6)}} />
        </AbsoluteFill>
      ) : null}
      {over ? aBlock : null}
      {flash > 0 ? <AbsoluteFill style={{background: '#FFFFFF', opacity: flash}} /> : null}
      {/* chrome wipe back to them */}
      {wipe > 0 && wipe < 1
        ? [colors.lilacNew, colors.lightLilacNew, ink].map((c, i) => (
            <div key={i} style={{position: 'absolute', top: -400, height: 2800, width: 1200, left: -1500 + (wipe - i * 0.1) * 3600, rotate: '14deg', background: `linear-gradient(90deg, ${c}, ${i === 2 ? colors.neonPurple : '#FFFFFF'} 50%, ${c})`, opacity: 0.97}} />
          ))
        : null}
    </AbsoluteFill>
  );
};

// ---------- Claude cuts the clips (row 16, "replace with animation of claude cutting the videos", 2026-12-01) ----------
// Top half of a split screen. A frosted glass editor card: the Claude spark turns next to a pill; below it a film
// strip of their clips with their orange sound waves, and between them dead pauses (dimmed, striped, pause sign, flat
// line). Glass scissors with the Claude spark on the pivot glide along the strip and snip both sides of each pause;
// the pause drops out of the card and the clips slide together, the strip re-centres as it gets shorter. Then the
// pill turns to the done text with a tick and an orange play line runs over the clean strip.
// images = the strip pictures in order (pauses at the 2nd, 4th, 6th place), text = "pill|done pill",
// label = "pause 1 first snip,pause 2 first snip,pause 3 first snip,play,pace" (seconds after the item starts; pace
// optional, 1 by default, smaller = quicker snips; snips must be at least 0.72 x pace s apart).
export const ClaudeCuts: React.FC<EffectProps> = ({images, text, label}) => {
  const {t, d} = useT();
  // 5th label value = pace (1 = normal; 0.75 = every snip, drop and close 25% quicker, for a shorter item)
  const [c1, c2, c3, play, pace] = nums(label, [0.55, 1.45, 2.35, 3.4, 1]);
  const [pill, donePill] = parts(text, 'CLAUDE IS CUTTING|ALL CUT');
  const snipGap = 0.3 * pace;
  const cuts = [c1, c2, c3];
  // card place (page px) and inner layout (card px)
  const CX = 60;
  const CY = 145;
  const CW = 960;
  const CH = 510;
  const IN_L = 30;
  const IN_W = 900;
  const STRIP_Y = 170;
  const STRIP_H = 230;
  const WAVE_H = 60;
  const GAP = 10;
  const KEEP_W = 136;
  const PAUSE_W = 96;
  const SC = 1.3; // scissors size
  const pics = images.length ? images : [''];
  const segs = Array.from({length: 7}).map((_, i) => ({pause: i % 2 === 1, w: i % 2 === 1 ? PAUSE_W : KEEP_W, img: pics[i % pics.length], k: (i - 1) / 2}));
  const smooth = (x: number) => x * x * (3 - 2 * x);
  const closeOf = (k: number) => E(t, cuts[k] + snipGap + 0.2 * pace, cuts[k] + snipGap + 0.6 * pace, smooth);
  const fallOf = (k: number) => E(t, cuts[k] + snipGap + 0.04, cuts[k] + snipGap + 0.5 * pace, easeIn);
  const slot = (s: (typeof segs)[number]) => (s.w + GAP) * (s.pause ? 1 - closeOf(s.k) : 1);
  const total = segs.reduce((a, s) => a + slot(s), 0) - GAP;
  const startX = IN_L + (IN_W - total) / 2;
  const xs: number[] = [];
  segs.reduce((x, s) => {
    xs.push(x);
    return x + slot(s);
  }, startX);
  const leftEdge = (idx: number) => xs[idx] - GAP / 2;
  const rightEdge = (idx: number) => (idx + 1 < xs.length ? xs[idx + 1] - GAP / 2 : xs[idx] + segs[idx].w + GAP / 2);
  // scissors path: keyframes [time, where it is at that moment]
  const keys: [number, () => number][] = [[0.3, () => leftEdge(1) - 130]];
  cuts.forEach((c, k) => {
    const idx = 2 * k + 1;
    if (k > 0) keys.push([c - 0.42 * pace, () => rightEdge(idx - 2)]);
    keys.push([c, () => leftEdge(idx)]);
    keys.push([c + snipGap, () => rightEdge(idx)]);
  });
  keys.push([play - 0.15, () => rightEdge(5)]);
  let sx = keys[0][1]();
  for (let i = 0; i < keys.length - 1; i++) {
    const [ta, pa] = keys[i];
    const [tb, pb] = keys[i + 1];
    if (t >= ta && t < tb) {
      const e = E(t, ta + 0.04, tb - 0.04, smooth);
      sx = pa() + (pb() - pa()) * e;
    } else if (t >= tb) sx = pb();
  }
  const snips = cuts.flatMap((c, k) => [{at: c, pos: () => leftEdge(2 * k + 1)}, {at: c + snipGap, pos: () => rightEdge(2 * k + 1)}]);
  const snipAmt = Math.max(0, ...snips.map((s) => interpolate(t, [s.at - 0.07, s.at, s.at + 0.16], [0, 1, 0], clamp)));
  const openA = 28 * (1 - snipAmt);
  const scIn = pop(t, 0.3, 0.4);
  const scOut = E(t, play - 0.1, play + 0.25, easeIn);
  const done = t >= play;
  const playP = E(t, play + 0.15, Math.min(d - 0.4, play + 1.5), (x) => x);
  const playX = startX + playP * total;
  const inP = pop(t, 0.12, 0.45);
  const out = E(t, d - 0.3, d, easeIn);
  const bars = (seed: number, n: number) => Array.from({length: n}).map((_, j) => 0.25 + 0.75 * Math.abs(Math.sin(seed * 12.9898 + j * 4.1414) * Math.cos(j * 1.7 + seed)));
  return (
    <AbsoluteFill>
      {/* the panel fades in over the same panel of the effect before, so nothing jumps */}
      <AbsoluteFill style={{opacity: E(t, 0, 0.25)}}>
        <DotPanel />
      </AbsoluteFill>
      <div style={{position: 'absolute', left: CX, top: CY, width: CW, height: CH, ...glassM(36, 0.8), scale: String((0.85 + 0.15 * inP) * (1 - out * 0.08)), opacity: Math.min(1, inP * 2) * (1 - out)}}>
        {/* header: spark and pill */}
        <div style={{position: 'absolute', left: IN_L, top: 22, display: 'flex', alignItems: 'center', gap: 20}}>
          <Spark size={70} style={{rotate: `${t * 120}deg`}} />
          <div style={{height: 64, padding: '0 26px', borderRadius: 32, background: done ? colors.orange : colors.lilacMist, border: '2px solid #FFFFFF', display: 'flex', alignItems: 'center', gap: 10, scale: String(done ? 0.9 + 0.1 * pop(t, play, 0.35) : 1)}}>
            {done ? <Tick size={38} p={E(t, play + 0.05, play + 0.35)} color={ink} /> : null}
            <div style={rox(36)}>{done ? donePill : pill}</div>
          </div>
        </div>
        {/* film strip and sound waves */}
        {segs.map((s, n) => {
          const fall = s.pause ? fallOf(s.k) : 0;
          if (fall >= 1) return null;
          const x = xs[n];
          const glow = done && playP > 0 ? interpolate(playX - (x + s.w / 2), [-10, 30, 160], [0, 1, 0], clamp) : 0;
          return (
            <div key={n} style={{position: 'absolute', left: x, top: STRIP_Y, width: s.w, height: STRIP_H + 12 + WAVE_H, translate: `0px ${fall * 420}px`, rotate: `${fall * (s.k % 2 ? 14 : -12)}deg`, opacity: 1 - fall * 0.6}}>
              <div style={{position: 'absolute', left: 0, top: 0, width: s.w, height: STRIP_H, borderRadius: 14, overflow: 'hidden', background: ink, border: s.pause ? `3px dashed ${colors.lilacNew}` : '3px solid #FFFFFF', boxSizing: 'border-box', boxShadow: `0 10px 24px rgba(69,39,133,0.28)${glow > 0 ? `, 0 0 ${28 * glow}px ${8 * glow}px rgba(239,156,84,${0.8 * glow})` : ''}`}}>
                {s.img ? <Img src={staticFile(s.img)} style={{width: '100%', height: '100%', objectFit: 'cover', opacity: s.pause ? 0.3 : 1}} /> : null}
                {s.pause ? (
                  <>
                    <div style={{position: 'absolute', inset: 0, backgroundImage: 'repeating-linear-gradient(135deg, rgba(69,39,133,0.55) 0px, rgba(69,39,133,0.55) 10px, transparent 10px, transparent 20px)'}} />
                    <div style={{position: 'absolute', left: s.w / 2 - 30 - 3, top: STRIP_H / 2 - 30 - 3, width: 60, height: 60, borderRadius: 30, background: colors.lilacMist, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8}}>
                      <div style={{width: 9, height: 26, borderRadius: 3, background: ink}} />
                      <div style={{width: 9, height: 26, borderRadius: 3, background: ink}} />
                    </div>
                  </>
                ) : (
                  <Sheen p={done ? E(playX - x, 0, s.w + 40, (z) => z) : E(t, 0.3 + n * 0.05, 1 + n * 0.05, (z) => z)} strength={0.5} />
                )}
              </div>
              {/* sound wave under the piece */}
              <div style={{position: 'absolute', left: 0, top: STRIP_H + 12, width: s.w, height: WAVE_H, borderRadius: 12, background: 'rgba(69,39,133,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, padding: '0 8px', boxSizing: 'border-box'}}>
                {s.pause ? (
                  <div style={{flex: 1, height: 4, borderRadius: 2, background: colors.lilacNew}} />
                ) : (
                  bars(n + 1, 12).map((h, j) => <div key={j} style={{width: 5, height: 6 + h * (WAVE_H - 16), borderRadius: 3, background: colors.orange}} />)
                )}
              </div>
            </div>
          );
        })}
        {/* lime snip slash and sparks at each cut */}
        {snips.map((s, j) => {
          const p = E(t, s.at, s.at + 0.4, (x) => x);
          if (p <= 0 || p >= 1) return null;
          const at = s.pos();
          return (
            <React.Fragment key={j}>
              <div style={{position: 'absolute', left: at - 4, top: STRIP_Y - 8, width: 8, height: STRIP_H + 16, borderRadius: 4, background: colors.lime, opacity: 1 - p, boxShadow: `0 0 18px ${colors.lime}`}} />
              <Sparks x={at} y={STRIP_Y + STRIP_H / 2} p={p} size={0.75} />
            </React.Fragment>
          );
        })}
        {/* the orange play line over the clean strip */}
        {done && playP > 0 && playP < 1 ? (
          <div style={{position: 'absolute', left: playX - 4, top: STRIP_Y - 16, width: 8, height: STRIP_H + 12 + WAVE_H + 26, borderRadius: 4, background: colors.orange, boxShadow: '0 0 14px rgba(239,156,84,0.9)'}}>
            <div style={{position: 'absolute', left: -12, top: -14, width: 32, height: 22, borderRadius: 6, background: colors.orange}} />
          </div>
        ) : null}
        {/* glass scissors with the Claude spark on the pivot, blades pointing down into the strip */}
        {scIn > 0 && scOut < 1 ? (
          <svg width={240} height={240} viewBox="-120 -120 240 240" style={{position: 'absolute', left: sx - 120, top: STRIP_Y + 30 - 120, overflow: 'visible', scale: String(SC * scIn * (1 - scOut)), translate: `0px ${-scOut * 60}px`, filter: 'drop-shadow(0 10px 14px rgba(69,39,133,0.45))'}}>
            {[1, -1].map((m) => (
              <g key={m} transform={`scale(${m} 1) rotate(${openA / 2})`}>
                <path d="M -9 -4 L 9 -4 L 3 92 Q 0 98 -3 92 Z" fill={colors.lilacMist} stroke={ink} strokeWidth={4} strokeLinejoin="round" />
                <line x1={4} y1={-6} x2={20} y2={-34} stroke={ink} strokeWidth={14} strokeLinecap="round" />
                <circle cx={28} cy={-52} r={19} fill="none" stroke={ink} strokeWidth={16} />
                <circle cx={28} cy={-52} r={19} fill="none" stroke={colors.orange} strokeWidth={9} />
              </g>
            ))}
            <circle cx={0} cy={0} r={15} fill="#FFFFFF" stroke={ink} strokeWidth={3} />
            <g transform={`rotate(${t * 140}) translate(-13 -13)`}>
              <Spark size={26} />
            </g>
          </svg>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

// ---------- Claude builds the animations (row 16, "replace with animation of claude builing animations", 2026-12-01) ----------
// Top half of a split screen. A frosted glass card: the Claude spark turns next to a pill. On the left a dark code
// window (lime bar) where Claude types four short lines of animation code; each time a line is done, an orange spark
// flies from the end of the line into the preview on the right, and what the line says appears there: the title
// word pops, a lime star spins in, an orange sound wave grows under it (and keeps playing), sparkles burst round the
// title. Then the pill turns orange with a tick, the title wiggles and an orange play line runs under the preview.
// The whole panel fades out at the end so it can sit over the next panel. text = "pill|done pill|line 1|line 2|line 3|
// line 4|title word", label = "line 1 start,line 2 start,line 3 start,line 4 start,done" (seconds after the start).
const STAR_PATH = Array.from({length: 10})
  .map((_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? 19 : 46;
    return `${i ? 'L' : 'M'} ${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
  })
  .join(' ') + ' Z';
const CodeLine: React.FC<{s: string}> = ({s}) => {
  const m = /^(\w*)(\.?\w*)(\(?)([^)]*)(\)?)$/.exec(s);
  if (!m) return <span style={{color: colors.lilacMist}}>{s}</span>;
  const [, obj, method, open, arg, close] = m;
  return (
    <>
      <span style={{color: colors.lilacMist}}>{obj}</span>
      <span style={{color: colors.orange}}>{method}</span>
      <span style={{color: colors.lightLilacNew}}>{open}</span>
      <span style={{color: arg.startsWith('"') ? colors.lime : colors.lilacNew}}>{arg}</span>
      <span style={{color: colors.lightLilacNew}}>{close}</span>
    </>
  );
};
export const ClaudeAnimates: React.FC<EffectProps> = ({text, label}) => {
  const {t, d} = useT();
  const starts = nums(label, [0.25, 0.5, 0.75, 1.1, 1.85]);
  const doneAt = starts[4];
  const dv = ['CLAUDE IS ANIMATING', 'ANIMATIONS READY', 'title.pop("WOW")', 'star.spin(360)', 'sound.add("whoosh")', 'sparkles.burst()', 'WOW'];
  const tp = (text || '').split('|');
  const [pill, donePill, ...rest] = dv.map((v, i) => (tp[i] !== undefined && tp[i].trim() !== '' ? tp[i].trim() : v));
  const lines = rest.slice(0, 4);
  const word = rest[4];
  const TYPE = 0.25; // seconds to type one line
  const FLY = 0.18; // seconds for the spark to fly into the preview
  const appear = starts.slice(0, 4).map((s) => s + TYPE + FLY);
  // card (page px) and inner layout (card px)
  const CX = 60;
  const CY = 145;
  const CW = 960;
  const CH = 510;
  const CODE = {x: 30, y: 112, w: 450, h: 368};
  const PREV = {x: 500, y: 112, w: 430, h: 368};
  const LINE_Y0 = 44 + 30;
  const LINE_H = 70;
  const CHAR_W = 15.1; // Menlo at 25 px
  const inP = pop(t, 0.08, 0.45);
  const out = E(t, d - 0.3, d, easeIn);
  const done = t >= doneAt;
  // where each line sends its spark (preview px)
  const targets: [number, number][] = [
    [215, 165],
    [345, 72],
    [215, 312],
    [215, 165],
  ];
  const typing = lines.findIndex((_, i) => t >= starts[i] && t < starts[i] + TYPE);
  const lastStarted = lines.reduce((a, _, i) => (t >= starts[i] ? i : a), -1);
  const caretLine = typing >= 0 ? typing : Math.max(0, lastStarted);
  const caretOn = typing >= 0 || Math.floor(t * 3) % 2 === 0;
  const titleP = pop(t, appear[0], 0.45);
  const starP = E(t, appear[1], appear[1] + 0.5, bounceSettle);
  const waveP = (j: number) => E(t, appear[2] + j * 0.025, appear[2] + j * 0.025 + 0.3, bounceSettle);
  const burst = E(t, appear[3], appear[3] + 0.6, (x) => x);
  const twinkle = (j: number) => pop(t, appear[3] + 0.1 + j * 0.08, 0.35);
  const wiggle = done ? Math.sin((t - doneAt) * 14) * 5 * (1 - E(t, doneAt, doneAt + 0.8)) : 0;
  const playP = E(t, doneAt + 0.1, Math.max(doneAt + 0.2, d - 0.35), (x) => x);
  const bars = Array.from({length: 16}).map((_, j) => 0.3 + 0.7 * Math.abs(Math.sin(j * 1.9 + 0.7) * Math.cos(j * 0.8)));
  const playing = t >= appear[2];
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      {/* the panel fades in over the same panel of the effect before, so nothing jumps */}
      <AbsoluteFill style={{opacity: E(t, 0, 0.25)}}>
        <DotPanel />
      </AbsoluteFill>
      <div style={{position: 'absolute', left: CX, top: CY, width: CW, height: CH, ...glassM(36, 0.8), scale: String(0.85 + 0.15 * inP), opacity: Math.min(1, inP * 2)}}>
        {/* header: spark and pill */}
        <div style={{position: 'absolute', left: 30, top: 22, display: 'flex', alignItems: 'center', gap: 20}}>
          <Spark size={70} style={{rotate: `${t * 120}deg`}} />
          <div style={{height: 64, padding: '0 26px', borderRadius: 32, background: done ? colors.orange : colors.lilacMist, border: '2px solid #FFFFFF', display: 'flex', alignItems: 'center', gap: 10, scale: String(done ? 0.9 + 0.1 * pop(t, doneAt, 0.35) : 1)}}>
            {done ? <Tick size={38} p={E(t, doneAt + 0.05, doneAt + 0.35)} color={ink} /> : null}
            <div style={rox(36)}>{done ? donePill : pill}</div>
          </div>
        </div>
        {/* code window */}
        <div style={{position: 'absolute', left: CODE.x, top: CODE.y, width: CODE.w, height: CODE.h, borderRadius: 22, overflow: 'hidden', background: `linear-gradient(rgba(0,0,0,0.38), rgba(0,0,0,0.38)), ${ink}`, border: '2px solid rgba(255,255,255,0.7)', boxSizing: 'border-box', boxShadow: '0 14px 30px rgba(69,39,133,0.3)'}}>
          <div style={{height: 44, display: 'flex', alignItems: 'center', gap: 9, padding: '0 16px', background: colors.lime}}>
            {[0, 1, 2].map((k) => (
              <div key={k} style={{width: 13, height: 13, borderRadius: 7, background: ink}} />
            ))}
            <div style={{...rox(20), marginLeft: 10}}>CODE</div>
          </div>
          {lines.map((ln, i) => {
            const shown = typed(ln, t, starts[i], starts[i] + TYPE);
            const y = LINE_Y0 - 44 + i * LINE_H;
            const active = i === typing;
            return (
              <div key={i} style={{position: 'absolute', left: 0, right: 0, top: 44 + y - LINE_H / 2 + 6, height: LINE_H - 12, background: active ? 'rgba(197,161,244,0.16)' : 'transparent', display: 'flex', alignItems: 'center', fontFamily: 'Menlo, Monaco, monospace', fontSize: 25, whiteSpace: 'nowrap'}}>
                <div style={{width: 46, textAlign: 'right', color: colors.lilacNew, opacity: 0.55, marginRight: 16}}>{i + 1}</div>
                <CodeLine s={shown} />
                {i === caretLine && caretOn && !done ? <div style={{width: 3, height: 30, marginLeft: 2, background: colors.lime}} /> : null}
              </div>
            );
          })}
        </div>
        {/* preview of the animation being built */}
        <div style={{position: 'absolute', left: PREV.x, top: PREV.y, width: PREV.w, height: PREV.h, borderRadius: 22, overflow: 'hidden', background: `linear-gradient(160deg, ${colors.lilacMist}, ${colors.lightLilacNew})`, border: '3px solid #FFFFFF', boxSizing: 'border-box', boxShadow: '0 14px 30px rgba(69,39,133,0.25)'}}>
          {/* soft lilac shapes behind */}
          <div style={{position: 'absolute', left: -80, top: 140, width: 300, height: 300, borderRadius: 150, background: 'radial-gradient(circle, rgba(197,161,244,0.55), rgba(197,161,244,0) 70%)'}} />
          {/* star */}
          {starP > 0 ? (
            <svg width={120} height={120} viewBox="-60 -60 120 120" style={{position: 'absolute', left: 345 - 60, top: 72 - 60, overflow: 'visible', scale: String(starP), rotate: `${(1 - starP) * -300 + (t - appear[1]) * 40}deg`, filter: 'drop-shadow(0 6px 8px rgba(69,39,133,0.35))'}}>
              <path d={STAR_PATH} fill={colors.lime} stroke={ink} strokeWidth={5} strokeLinejoin="round" />
            </svg>
          ) : null}
          {/* title word */}
          {titleP > 0 ? (
            <div style={{position: 'absolute', left: 0, right: 0, top: 165 - 62, textAlign: 'center', ...edged(124, colors.orange, 3.5), scale: String(titleP), rotate: `${wiggle}deg`, filter: 'drop-shadow(0 6px 10px rgba(69,39,133,0.35))'}}>{word}</div>
          ) : null}
          {/* sparkles round the title */}
          <Sparks x={215} y={165} p={burst} size={1.25} n={10} />
          {[
            [70, 95, 34],
            [362, 205, 28],
            [96, 238, 22],
          ].map(([x, y, s], j) => {
            const p = twinkle(j);
            if (p <= 0) return null;
            return (
              <svg key={j} width={s * 2} height={s * 2} viewBox="-50 -50 100 100" style={{position: 'absolute', left: x - s, top: y - s, scale: String(p * (0.85 + 0.15 * Math.sin(t * 9 + j * 2))), rotate: `${t * 30}deg`}}>
                <path d="M0 -48 Q6 -6 48 0 Q6 6 0 48 Q-6 6 -48 0 Q-6 -6 0 -48 Z" fill={colors.lime} stroke={ink} strokeWidth={6} strokeLinejoin="round" />
              </svg>
            );
          })}
          {/* sound wave with a speaker */}
          <div style={{position: 'absolute', left: 40, top: 312 - 26, width: 350, height: 52, display: 'flex', alignItems: 'center', gap: 6, opacity: waveP(0) > 0 ? 1 : 0}}>
            <svg width={44} height={44} viewBox="0 0 100 100" style={{flexShrink: 0, scale: String(waveP(0)), marginRight: 8}}>
              <path d="M14 38 L34 38 L58 16 L58 84 L34 62 L14 62 Z" fill={ink} strokeLinejoin="round" stroke={ink} strokeWidth={6} />
              <path d="M70 34 Q82 50 70 66" stroke={colors.orange} strokeWidth={8} fill="none" strokeLinecap="round" />
              <path d="M78 22 Q98 50 78 78" stroke={colors.orange} strokeWidth={8} fill="none" strokeLinecap="round" />
            </svg>
            {bars.map((h, j) => {
              const live = playing ? 0.55 + 0.45 * Math.abs(Math.sin(t * 9 + j * 0.9)) : 1;
              return <div key={j} style={{width: 11, height: Math.max(4, (8 + h * 40) * live * waveP(j)), borderRadius: 6, background: colors.orange, border: `2px solid ${ink}`, boxSizing: 'border-box'}} />;
            })}
          </div>
          {/* play line under the preview once it is ready */}
          {done ? (
            <div style={{position: 'absolute', left: 24, right: 24, bottom: 14, height: 10, borderRadius: 5, background: 'rgba(69,39,133,0.15)'}}>
              <div style={{width: `${playP * 100}%`, height: '100%', borderRadius: 5, background: colors.orange}} />
            </div>
          ) : null}
        </div>
        {/* sparks flying from each finished line into the preview */}
        {lines.map((ln, i) => {
          const a = starts[i] + TYPE;
          const p = E(t, a, a + FLY, (x) => x * x * (3 - 2 * x));
          if (t < a || t > a + FLY + 0.02) return null;
          const fx = CODE.x + 62 + ln.length * CHAR_W + 14;
          const fy = CODE.y + LINE_Y0 + i * LINE_H;
          const [tx, ty] = targets[i];
          const x = fx + (PREV.x + tx - fx) * p;
          const y = fy + (PREV.y + ty - fy) * p - Math.sin(p * Math.PI) * 70;
          return <div key={i} style={{position: 'absolute', left: x - 13, top: y - 13, width: 26, height: 26, borderRadius: 13, background: colors.orange, border: '3px solid #FFFFFF', boxShadow: '0 0 18px 6px rgba(239,156,84,0.8)'}} />;
        })}
      </div>
    </AbsoluteFill>
  );
};
