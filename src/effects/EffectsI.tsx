import React from 'react';
import {AbsoluteFill, Easing, interpolate} from 'remotion';
import {bounceSettle, colors, easeIn, easeOut, fonts} from '../brand';
import {clamp} from '../anim';
import {Clip, EffectProps, Sparkle, useProgress} from './common';

// 2026-11-04. Our own drawings, brand colours only. Times are seconds after the start of the item.

const ease = (frame: number, a: number, b: number, e: (t: number) => number = easeOut) => interpolate(frame, [a, b], [0, 1], {...clamp, easing: e});
const nums = (label: string, def: number[]) => {
  const parts = (label || '').split(',');
  return def.map((dv, i) => {
    const v = Number((parts[i] || '').trim());
    return (parts[i] || '').trim() !== '' && Number.isFinite(v) ? v : dv;
  });
};
const inOut = Easing.bezier(0.65, 0, 0.35, 1);

// ---------- Dealer cards (graphics) ----------
// A row of overlapping cards is dealt in from the left, all face down (dark purple back with a circled number).
// Then, one by one like a dealer, each card turns over (a 3D flip with a small lift) and shows its light face:
// a small orange number pill, a big title and a small caption at the bottom.
// text = the cards "Title>small caption|Title>small caption" (2 to 6 cards, caption is optional).
// label = "firstFlip,flipEvery,x,y,cardWidth" in seconds and px on 1080 x 1920 (default 0.9,0.7,70,1090,300):
// x, y = top left of the first card. The row is squeezed to fit between the left safe zone edge and the
// app buttons on the right (x 70 to 887), so the cards never sit under the buttons.
const DEFAULT_CARDS = 'Hook>Stop the scroll|Script>30 seconds|Voice>Cloned voice|Edit>Auto montage|Post>Instagram first';

export const DealerCards: React.FC<EffectProps> = ({src, trimStart, text, label}) => {
  const {frame, fps, d, sec} = useProgress();
  const [firstFlip, every, x0, y0, cw, spread] = nums(label, [0.9, 0.7, 70, 1090, 300, 0.62]);
  const cards = (text || DEFAULT_CARDS)
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 6)
    .map((s) => {
      const [title, ...rest] = s.split('>');
      return {title: title.trim(), caption: rest.join('>').trim()};
    });
  const n = cards.length;
  const ch = Math.round(cw * 1.4);
  const right = 887; // 1080 minus the Instagram right margin below the step (193)
  // spread (6th label number, 2026-11-12): how far apart the cards sit, as a share of the card width (0.62 = overlapping, 1.08 = side by side).
  const step = n > 1 ? Math.min(cw * spread, (right - x0 - cw) / (n - 1)) : 0;
  const t = frame / fps;
  // 2026-11-13: short fade that stays solid longer (a 0.35 s fade showed the background through the cards).
  const out = interpolate(frame, [d - sec(0.2), d], [1, 0], {...clamp, easing: easeIn});
  const t0 = (i: number) => firstFlip + i * every;
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      <AbsoluteFill style={{opacity: out}}>
        {cards.map((c, i) => {
          // Dealt in from the left, one after the other, each with a small spin.
          const dealStart = sec(i * 0.1);
          const dealt = ease(frame, dealStart, dealStart + sec(0.5), bounceSettle);
          const flipStart = sec(t0(i));
          const p = ease(frame, flipStart, flipStart + sec(0.6), inOut);
          const flipping = p > 0 && p < 1;
          const angle = 180 * p;
          // Lift and tilt while turning, then settle back with a small bounce.
          const lift = Math.sin(p * Math.PI) * 46;
          const grow = 1 + Math.sin(p * Math.PI) * 0.09;
          const settle = frame > flipStart + sec(0.6) ? Math.exp(-7 * (t - t0(i) - 0.6)) * Math.cos((t - t0(i) - 0.6) * 20) * 5 : 0;
          const mid = (n - 1) / 2;
          const tilt = (i - mid) * 2.4;
          const arc = Math.pow((i - mid) / Math.max(1, mid), 2) * 26;
          const x = x0 + i * step - (1 - dealt) * 900;
          const y = y0 + arc - lift + settle + Math.sin(t * 1.6 + i) * 3;
          const flipped = p >= 0.5;
          const num = String(i + 1).padStart(2, '0');
          const titleSize = Math.max(26, Math.min(66, Math.floor((cw - 56) / (Math.max(3, c.title.length) * 0.58))));
          const doneAt = flipStart + sec(0.6);
          const spark = ease(frame, doneAt - sec(0.1), doneAt + sec(0.25)) * (1 - ease(frame, doneAt + sec(0.25), doneAt + sec(0.6), easeIn));
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: x,
                top: y,
                width: cw,
                height: ch,
                zIndex: flipping ? 20 : i,
                perspective: 1400,
                rotate: `${tilt + (1 - dealt) * -24}deg`,
                scale: grow,
                opacity: ease(frame, dealStart, dealStart + sec(0.12)),
              }}
            >
              <div style={{position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transform: `rotateY(${angle}deg)`}}>
                {/* Back: dark purple with a circled number */}
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    borderRadius: 30,
                    backfaceVisibility: 'hidden',
                    background: `linear-gradient(160deg, ${colors.darkPurple} 0%, #2A1A3C 100%)`,
                    border: `3px solid ${colors.lilacNew}55`,
                    boxShadow: `0 22px 48px ${colors.darkPurple}66`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <div
                    style={{
                      width: cw * 0.3,
                      height: cw * 0.3,
                      borderRadius: '50%',
                      border: `3px solid ${colors.lilacNew}`,
                      color: colors.lightLilacNew,
                      fontFamily: fonts.label,
                      fontSize: cw * 0.1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {num}
                  </div>
                </div>
                {/* Front: light card with number pill, title and caption */}
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    borderRadius: 30,
                    backfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg)',
                    background: colors.lilacMist,
                    border: `4px solid ${colors.darkPurple}`,
                    boxShadow: `0 22px 48px ${colors.darkPurple}55`,
                    boxSizing: 'border-box',
                    padding: 24,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <div
                    style={{
                      alignSelf: 'flex-start',
                      padding: '6px 16px',
                      borderRadius: 999,
                      background: colors.orange,
                      color: colors.darkPurple,
                      fontFamily: fonts.label,
                      fontSize: cw * 0.08,
                    }}
                  >
                    {num}
                  </div>
                  <div style={{fontFamily: fonts.title, fontSize: titleSize, color: colors.darkPurple, lineHeight: 1.05, whiteSpace: 'nowrap'}}>{flipped ? c.title : ''}</div>
                  <div style={{fontFamily: fonts.label, fontSize: Math.round(cw * 0.065), color: colors.darkPurple, opacity: 0.75, letterSpacing: 1, minHeight: 28, textTransform: 'uppercase'}}>{c.caption}</div>
                </div>
              </div>
              {spark > 0 ? <Sparkle size={56} color={colors.lime} style={{position: 'absolute', right: -14, top: -22, scale: spark, rotate: `${spark * 30}deg`, opacity: spark}} /> : null}
            </div>
          );
        })}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------- Day schedule card (graphics) ----------
// A dark phone card with a week strip on top and a day view with hour rows slides in at a small tilt. One event
// block pops in on its hour, then an orange hand-drawn circle draws itself round it (like a pen), overshooting
// its start. Everything is drawn, so nothing real is shown.
// text = "Event title>time line>month" (default "Filming day>09:00 to 15:00>October").
// label = "x,y,width,circleAt,selectedDay,firstDate" (px on 1080 x 1920, seconds after the start, selectedDay 1 to 7
// = Monday to Sunday, firstDate = the date of the Monday). Default 70,620,400,1.5,7,12 = top left at x 70, y 620,
// and the circle starts at 1.5 s. x + width must stay under 887 so the card clears the app buttons.
const DAYS_FULL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DAYS_SHORT = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const HOURS = ['08:00', '09:00', '10:00', '11:00', '12:00'];

export const DayScheduleCard: React.FC<EffectProps> = ({src, trimStart, text, label}) => {
  const {frame, fps, d, sec} = useProgress();
  const [x, y, w, circleAt, selRaw, firstDate] = nums(label, [70, 620, 400, 1.5, 7, 12]);
  const sel = Math.min(7, Math.max(1, Math.round(selRaw)));
  const [title, timeLine, month] = (text || 'Filming day>09:00 to 15:00>October').split('>').map((s) => s.trim());
  const W = 400;
  const k = w / W;
  const H = 690;
  const inP = ease(frame, 0, sec(0.55), bounceSettle);
  const out = interpolate(frame, [d - sec(0.35), d], [1, 0], clamp);
  const t = frame / fps;
  const evP = ease(frame, sec(0.55), sec(0.95), bounceSettle);
  const draw = ease(frame, sec(circleAt), sec(circleAt + 0.55), inOut);
  const rowTop = 300;
  const rowH = 82;
  const evTop = rowTop + rowH * 1 - 40 + 4; // starts on the line of the 09:00 row
  // Pen circle round the event block (card coordinates), goes round a bit more than once.
  const cx = 245;
  const cy = evTop + 75;
  const rw = 205;
  const rh = 98;
  const pts = Array.from({length: 71}).map((_, i) => {
    const a = -Math.PI * 0.62 + (i / 70) * Math.PI * 2.3;
    const r = 1 + 0.045 * Math.sin(i * 0.55) + (i / 70) * 0.05;
    return `${i ? 'L' : 'M'} ${(cx + Math.cos(a) * rw * r).toFixed(1)} ${(cy + Math.sin(a) * rh * r).toFixed(1)}`;
  });
  const len = Math.PI * (rw + rh) * 1.15;
  return (
    <AbsoluteFill>
      <Clip src={src} trimStart={trimStart} />
      <AbsoluteFill style={{opacity: out}}>
        <div
          style={{
            position: 'absolute',
            left: x + (1 - inP) * 700,
            top: y + Math.sin(t * 1.5) * 4,
            width: W,
            height: H,
            scale: k,
            transformOrigin: '0 0',
            rotate: `${-3 + (1 - inP) * 10}deg`,
            borderRadius: 38,
            background: 'linear-gradient(170deg, #2A1A3C 0%, #1B1128 100%)',
            border: `3px solid ${colors.lilacNew}55`,
            boxShadow: `0 28px 60px ${colors.darkPurple}77`,
            boxSizing: 'border-box',
            overflow: 'visible',
            fontFamily: fonts.ui,
          }}
        >
          {/* Week strip */}
          <div style={{display: 'flex', justifyContent: 'space-between', padding: '26px 24px 0'}}>
            {DAYS_SHORT.map((l, i) => (
              <div key={i} style={{width: 46, textAlign: 'center', color: colors.lightLilacNew, opacity: 0.7, fontWeight: 700, fontSize: 17}}>{l}</div>
            ))}
          </div>
          <div style={{display: 'flex', justifyContent: 'space-between', padding: '8px 24px 0'}}>
            {DAYS_SHORT.map((_, i) => {
              const on = i + 1 === sel;
              return (
                <div
                  key={i}
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: 23,
                    background: on ? colors.orange : 'transparent',
                    color: on ? colors.darkPurple : '#FFFFFF',
                    fontWeight: 800,
                    fontSize: 24,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {firstDate + i}
                </div>
              );
            })}
          </div>
          <div style={{margin: '22px 0 0', textAlign: 'center', color: '#FFFFFF', fontWeight: 700, fontSize: 24}}>
            {DAYS_FULL[sel - 1]} {firstDate + sel - 1} {month}
          </div>
          <div style={{position: 'absolute', left: 0, right: 0, top: 120, height: 2, background: '#FFFFFF22'}} />
          {/* Hour rows */}
          {HOURS.map((h, i) => (
            <div key={h} style={{position: 'absolute', left: 0, right: 0, top: rowTop + i * rowH - 40, opacity: ease(frame, sec(0.25 + i * 0.05), sec(0.55 + i * 0.05))}}>
              <div style={{position: 'absolute', left: 22, top: 12, color: colors.lightLilacNew, opacity: 0.75, fontFamily: fonts.label, fontSize: 20}}>{h}</div>
              <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 2, background: '#FFFFFF1F'}} />
            </div>
          ))}
          {/* Event block */}
          <div
            style={{
              position: 'absolute',
              left: 112,
              top: evTop,
              width: 262,
              height: 150,
              borderRadius: 18,
              background: colors.lilacNew,
              borderLeft: `8px solid ${colors.orange}`,
              boxSizing: 'border-box',
              padding: '18px 18px',
              scale: evP,
              transformOrigin: '0 50%',
              opacity: evP,
            }}
          >
            <div style={{color: colors.darkPurple, fontWeight: 800, fontSize: Math.min(30, Math.floor(210 / (Math.max(5, title.length) * 0.56)))}}>{title}</div>
            <div style={{color: colors.darkPurple, fontWeight: 700, fontSize: 22, marginTop: 8, opacity: 0.85}}>{timeLine}</div>
          </div>
          {/* Hand-drawn circle */}
          <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
            <path d={pts.join(' ')} stroke={colors.orange} strokeWidth={8} fill="none" strokeLinecap="round" strokeLinejoin="round" pathLength={len} strokeDasharray={len} strokeDashoffset={len * (1 - draw)} />
          </svg>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
