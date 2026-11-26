import React from 'react';
import {AbsoluteFill, Easing, interpolate} from 'remotion';
import {bounceSettle, colors, easeIn, easeOut, fonts} from '../brand';
import {clamp} from '../anim';
import {Clip, Cut, EffectProps, Sparkle, Still, useProgress} from './common';

// 2026-11-02, made for the video "Sort Me". Our own drawings, brand colours only (plus white).
// Times in `label` are seconds after the start of the item.

const pop = (frame: number, a: number, b: number) => interpolate(frame, [a, b], [0, 1], {...clamp, easing: bounceSettle});
const ease = (frame: number, a: number, b: number, e: (t: number) => number = easeOut) => interpolate(frame, [a, b], [0, 1], {...clamp, easing: e});
const nums = (label: string, def: number[]) => {
  const parts = (label || '').split(',');
  return def.map((dv, i) => {
    const v = Number((parts[i] || '').trim());
    return (parts[i] || '').trim() !== '' && Number.isFinite(v) ? v : dv;
  });
};
const shadow = `0 18px 40px ${colors.darkPurple}55`;
const inOut = Easing.bezier(0.65, 0, 0.35, 1);

// ---------- Files back out (the reverse of Cards to folder) ----------
// The sorted folder (name = text, default SORT ME) pops in, shakes, its front tips open at `burst` and the file
// cards (pictures from their clips = images, a photo icon, sound waves) shoot back out on curves, spinning, and
// land scattered around their head where they keep wobbling. label "burst,x,y" (x, y = middle of the folder,
// default 0.45,780,370).
type CardKind = 'img' | 'photo' | 'wave';
export const FilesOut: React.FC<EffectProps> = ({images, label, text}) => {
  const {frame, fps, d, sec} = useProgress();
  const [burst, fx, fy] = nums(label, [0.45, 780, 370]);
  const t = frame / fps;
  const FW = 300;
  const FH = 215;
  const fp = pop(frame, 0, sec(0.3));
  const out = ease(frame, d - sec(0.3), d, easeIn);
  const b = sec(burst);
  const shake = frame < b && frame > b - sec(0.22) ? Math.sin(frame * 2.4) * 6 : 0;
  const recoil = frame >= b ? 1 + 0.14 * Math.exp(-7 * ((frame - b) / fps)) * Math.cos(((frame - b) / fps) * 22) : 1;
  const flap = ease(frame, b - sec(0.05), b + sec(0.15));
  const kinds: CardKind[] = ['img', 'photo', 'img', 'wave', 'img', 'img', 'wave', 'photo', 'img'];
  // Landing spots: around (not on) their face, inside the Instagram safe zone.
  const spots = [
    [170, 390, -16], [420, 370, 12], [600, 350, -8], [160, 700, 14], [290, 900, -10], [870, 640, 16], [790, 950, -13], [190, 1090, 8], [930, 380, -6],
  ];
  const name = (text || 'SORT ME').toUpperCase();
  let imgI = 0;
  const cards = kinds.map((k, i) => {
    const src = k === 'img' ? images[imgI++ % Math.max(1, images.length)] : '';
    const [tx, ty, tilt] = spots[i];
    const start = b + sec(i * 0.035);
    const fl = ease(frame, start, start + sec(0.55), inOut);
    const sx = fx;
    const sy = fy;
    const x = sx + (tx - sx) * fl + Math.sin(t * 1.7 + i) * 12 * fl;
    const y = sy + (ty - sy) * fl - Math.sin(fl * Math.PI) * (160 + (i % 3) * 50) + Math.cos(t * 1.4 + i * 2) * 10 * fl;
    const spin = (1 - fl) * (i % 2 ? 260 : -260);
    return {k, src, i, x, y, s: 0.3 + 0.7 * fl, rot: tilt + spin + Math.sin(t * 2.2 + i) * 5 * fl, op: frame >= start ? 1 : 0};
  });
  const sp = ease(frame, b, b + sec(0.6));
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      {/* folder back */}
      <div style={{position: 'absolute', left: fx - FW / 2 + shake, top: fy - FH / 2, width: FW, height: FH, scale: fp * recoil, opacity: fp, transformOrigin: '50% 100%'}}>
        <div style={{position: 'absolute', left: 0, top: 0, width: 130, height: 58, borderRadius: '22px 22px 0 0', background: colors.lilacNew, border: `4px solid ${colors.darkPurple}`}} />
        <div style={{position: 'absolute', left: 0, top: 38, width: FW, height: FH - 38, borderRadius: '0 26px 26px 26px', background: colors.lilacNew, border: `4px solid ${colors.darkPurple}`}} />
      </div>
      {/* puff of sparkles at the burst */}
      {frame >= b && sp < 1
        ? Array.from({length: 6}).map((_, i) => {
            const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
            const size = 40 * (1 - sp) + 8;
            return (
              <Sparkle key={i} size={size} color={i % 2 ? colors.lime : colors.orange} style={{position: 'absolute', left: fx + Math.cos(a) * (70 + 150 * sp) - size / 2, top: fy - 30 + Math.sin(a) * (50 + 110 * sp) - size / 2}} />
            );
          })
        : null}
      {cards.map((c) => (
        <div key={c.i} style={{position: 'absolute', left: c.x, top: c.y, width: 150, height: 190, translate: '-50% -50%', scale: c.s, rotate: `${c.rot}deg`, opacity: c.op, borderRadius: 18, background: '#FFFFFF', border: `4px solid ${colors.darkPurple}`, boxShadow: shadow, overflow: 'hidden', padding: 8}}>
          {c.k === 'img' && c.src ? <Still src={c.src} style={{position: 'absolute', left: 8, top: 8, width: 126, height: 166, borderRadius: 10, objectFit: 'cover'}} /> : null}
          {c.k === 'photo' ? (
            <svg viewBox="0 0 100 120" width={126} height={166}>
              <rect x="4" y="10" width="92" height="100" rx="10" fill={colors.lightLilacNew} />
              <circle cx="70" cy="36" r="12" fill={colors.orange} />
              <path d="M8 96 L38 56 L58 80 L70 66 L94 96 Z" fill={colors.lilacNew} />
            </svg>
          ) : null}
          {c.k === 'wave' ? (
            <div style={{position: 'absolute', inset: 8, borderRadius: 10, background: colors.darkPurple, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6}}>
              {Array.from({length: 9}).map((_, bb) => (
                <div key={bb} style={{width: 7, height: 20 + 60 * Math.abs(Math.sin(t * 5 + bb * 0.9)), borderRadius: 4, background: bb % 3 === 1 ? colors.orange : colors.lilacNew}} />
              ))}
            </div>
          ) : null}
        </div>
      ))}
      {/* folder front with the name; it tips forward as it opens */}
      <div style={{position: 'absolute', left: fx - FW / 2 + shake, top: fy - FH / 2, width: FW, height: FH, scale: fp * recoil, opacity: fp, transformOrigin: '50% 100%'}}>
        <div style={{position: 'absolute', left: -6, right: -6, top: 86, bottom: 0, borderRadius: 26, background: colors.lightLilacNew, border: `4px solid ${colors.darkPurple}`, boxShadow: shadow, display: 'flex', alignItems: 'center', justifyContent: 'center', transformOrigin: '50% 100%', transform: `perspective(700px) rotateX(${flap * 38}deg)`}}>
          <div style={{fontFamily: fonts.label, fontSize: 42, letterSpacing: 1, color: colors.darkPurple, whiteSpace: 'nowrap'}}>{name}</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------- Brand kiss (2026-11-03, "less kitsch, more in my brand") ----------
// Replaces the pink lipstick + rising hearts of kissOut with two flat doodle kiss stamps in the kit:
// lilac lips with a dark purple outline that draws itself, a lilac mist shine, short lime "smack"
// lines and one small orange sparkle. label = "x1,y1,x2,y2" (top left of the two kisses, same as kissOut).
const LIPS_UP = 'M14 82 C40 44 78 26 104 34 C116 38 124 46 130 52 C136 46 144 38 156 34 C182 26 220 44 246 82 C210 92 168 86 130 94 C92 86 50 92 14 82Z';
const LIPS_DOWN = 'M14 82 C50 92 92 86 130 94 C168 86 210 92 246 82 C214 122 176 150 130 152 C84 150 46 122 14 82Z';
const LIPS_MID = 'M30 84 C70 92 100 92 130 98 C160 92 190 92 230 84';
export const KissBrand: React.FC<EffectProps> = ({label}) => {
  const {frame, sec} = useProgress();
  const [ax, ay, bx, by] = nums(label, [110, 170, 700, 250]);
  const dash = 900;
  const kiss = (x: number, y: number, at: number, rot: number) => {
    if (frame < sec(at)) return null;
    const p = pop(frame, sec(at), sec(at + 0.24));
    const draw = ease(frame, sec(at), sec(at + 0.16));
    const fill = ease(frame, sec(at + 0.06), sec(at + 0.2));
    const lines = ease(frame, sec(at + 0.1), sec(at + 0.3));
    const spark = pop(frame, sec(at + 0.14), sec(at + 0.36));
    const off = dash * (1 - draw);
    return (
      <div style={{position: 'absolute', left: x, top: y, width: 260, height: 170, rotate: `${rot}deg`, scale: 1.25 - p * 0.25, opacity: Math.min(1, p * 1.6), filter: `drop-shadow(0 10px 18px ${colors.darkPurple}40)`}}>
        <svg width={260} height={170} viewBox="0 0 260 170" style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
          {lines > 0.02 ? [0, 1, 2].map((i) => {
            const a = (-125 + i * 35) * (Math.PI / 180);
            const r1 = 112 + lines * 8;
            const r2 = r1 + 30 * lines;
            return <line key={i} x1={130 + Math.cos(a) * r1} y1={92 + Math.sin(a) * r1 * 0.75} x2={130 + Math.cos(a) * r2} y2={92 + Math.sin(a) * r2 * 0.75} stroke={colors.lime} strokeWidth={9} strokeLinecap="round" />;
          }) : null}
          <g opacity={fill}>
            <path d={LIPS_UP} fill={colors.lilac} />
            <path d={LIPS_DOWN} fill={colors.lilac} />
            <path d="M74 118 C98 132 124 136 150 132" stroke={colors.lilacMist} strokeWidth={9} strokeLinecap="round" fill="none" opacity={0.9} />
          </g>
          <path d={LIPS_UP} fill="none" stroke={colors.darkPurple} strokeWidth={7} strokeLinejoin="round" strokeDasharray={dash} strokeDashoffset={off} />
          <path d={LIPS_DOWN} fill="none" stroke={colors.darkPurple} strokeWidth={7} strokeLinejoin="round" strokeDasharray={dash} strokeDashoffset={off} />
          <path d={LIPS_MID} fill="none" stroke={colors.darkPurple} strokeWidth={5} strokeLinecap="round" strokeDasharray={dash} strokeDashoffset={off} />
        </svg>
        <div style={{position: 'absolute', left: 236, top: 128, translate: '-50% -50%', scale: spark, rotate: `${frame * 3}deg`}}>
          <Sparkle size={44} color={colors.orange} />
        </div>
      </div>
    );
  };
  return (
    <AbsoluteFill>
      {kiss(ax, ay, 0.02, -12)}
      {kiss(bx, by, 0.26, 10)}
    </AbsoluteFill>
  );
};

// ---------- Plan card (2026-11-03, "Sort Me": "shows you the classification plan before moving a single file") ----------
// A lilac mist card pops in above their head: "The plan" with an orange marker underline and a "0 files moved" chip.
// Each row writes in: a file kind (icon + name), an arrow that draws itself, then the folder it goes to.
// At `ok` seconds every row gets an orange tick one after the other, the chip turns lime ("READY"), lime sparkles
// pop and the card does a small happy bump. text = rows "Videos>Talking heads|Sounds>Music" (kinds with their own
// icon: videos, sounds, pictures). label "ok,x,y,w" (default 2.2,90,240,820: top-left corner and width of the card).
const PlanIcon: React.FC<{kind: string}> = ({kind}) => {
  const k = kind.toLowerCase();
  const c = colors.darkPurple;
  return (
    <svg width={46} height={46} viewBox="0 0 46 46" style={{flexShrink: 0}}>
      <rect x={2} y={2} width={42} height={42} rx={12} fill={k.startsWith('sound') ? colors.lilacNew : k.startsWith('pic') ? colors.lime : colors.orange} stroke={c} strokeWidth={3} />
      {k.startsWith('sound') ? (
        <g fill={c}>
          <rect x={20} y={11} width={4} height={20} rx={2} />
          <rect x={20} y={11} width={12} height={5} rx={2} />
          <ellipse cx={17} cy={31} rx={6} ry={5} />
        </g>
      ) : k.startsWith('pic') ? (
        <g>
          <circle cx={30} cy={15} r={4} fill={c} />
          <path d="M9 34 L19 21 L26 29 L30 25 L37 34 Z" fill={c} />
        </g>
      ) : (
        <path d="M17 12 L33 23 L17 34 Z" fill="#FFFFFF" stroke={c} strokeWidth={3} strokeLinejoin="round" />
      )}
    </svg>
  );
};

const PlanFolder: React.FC<{size: number}> = ({size}) => (
  <svg width={size} height={size * 0.8} viewBox="0 0 50 40" style={{flexShrink: 0}}>
    <path d="M3 8 Q3 4 7 4 L18 4 L22 9 L43 9 Q47 9 47 13 L47 33 Q47 37 43 37 L7 37 Q3 37 3 33 Z" fill={colors.lilacNew} stroke={colors.darkPurple} strokeWidth={3} strokeLinejoin="round" />
    <path d="M3 16 L47 16" stroke={colors.darkPurple} strokeWidth={3} />
  </svg>
);

export const PlanCard: React.FC<EffectProps> = ({label, text}) => {
  const {frame, fps, d, sec} = useProgress();
  const [ok, X, Y, W] = nums(label, [2.2, 90, 240, 820]);
  const rows = (text || 'Videos>Talking heads|Sounds>Music')
    .split('|')
    .map((r) => r.split('>').map((s) => s.trim()))
    .filter((r) => r[0])
    .slice(0, 4);
  const t = frame / fps;
  const inP = pop(frame, 0, sec(0.4));
  const out = ease(frame, d - sec(0.3), d, easeIn);
  const under = ease(frame, sec(0.3), sec(0.6));
  const okF = sec(ok);
  const lastTick = okF + sec((rows.length - 1) * 0.12) + sec(0.2);
  const since = (frame - lastTick) / fps;
  const moved = frame >= lastTick;
  const bump = moved ? 1 + 0.045 * Math.exp(-6 * since) * Math.sin(since * 18) : 1;
  const float = Math.sin(t * 1.6) * 0.8;
  const sp = ease(frame, lastTick, lastTick + sec(0.6));
  const labelStyle: React.CSSProperties = {fontFamily: fonts.label, letterSpacing: 1, color: colors.darkPurple, textTransform: 'uppercase', whiteSpace: 'nowrap'};
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      <div
        style={{
          position: 'absolute',
          left: X,
          top: Y,
          width: W,
          boxSizing: 'border-box',
          padding: '18px 28px 14px',
          borderRadius: 30,
          background: colors.lilacMist,
          border: `4px solid ${colors.darkPurple}`,
          boxShadow: `0 10px 0 ${colors.darkPurple}, ${shadow}`,
          transformOrigin: '20% 0%',
          scale: (0.55 + 0.45 * inP) * bump * (1 - 0.06 * out),
          rotate: `${-2 + float + (1 - inP) * -6}deg`,
          opacity: Math.min(1, inP * 1.5),
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 16, marginBottom: 14}}>
          <div style={{position: 'relative', fontFamily: fonts.title, fontSize: 60, lineHeight: '70px', color: colors.darkPurple, whiteSpace: 'nowrap'}}>
            The plan
            <svg width={250} height={22} viewBox="0 0 250 22" style={{position: 'absolute', left: -4, bottom: -12}}>
              <path d="M4 14 Q70 4 130 12 T246 8" stroke={colors.orange} strokeWidth={9} fill="none" strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - under} />
            </svg>
          </div>
          <div
            style={{
              ...labelStyle,
              marginLeft: 'auto',
              padding: '8px 18px',
              borderRadius: 999,
              background: moved ? colors.lime : colors.lightLilacNew,
              border: `3px solid ${colors.darkPurple}`,
              fontSize: 26,
              opacity: ease(frame, sec(0.35), sec(0.6)),
              scale: moved ? 1 + 0.12 * Math.exp(-8 * since) : 1,
            }}
          >
            {moved ? 'READY' : '0 FILES MOVED'}
          </div>
        </div>
        {rows.map(([from, to], i) => {
          const at = sec(0.55 + i * 0.45);
          const rowIn = ease(frame, at, at + sec(0.3));
          const arrow = ease(frame, at + sec(0.15), at + sec(0.45));
          const dest = pop(frame, at + sec(0.35), at + sec(0.7));
          const tickAt = okF + sec(i * 0.12);
          const tick = pop(frame, tickAt, tickAt + sec(0.3));
          const tickDraw = ease(frame, tickAt + sec(0.05), tickAt + sec(0.3));
          return (
            <div key={i} style={{display: 'flex', alignItems: 'center', gap: 12, height: 68, borderTop: `3px dashed ${colors.lightLilacNew}`}}>
              <div style={{display: 'flex', alignItems: 'center', gap: 12, width: 210, flexShrink: 0, opacity: rowIn, translate: `${(1 - rowIn) * -40}px 0`}}>
                <PlanIcon kind={from} />
                <div style={{...labelStyle, fontSize: 32}}>{from}</div>
              </div>
              <svg width={76} height={30} viewBox="0 0 80 30" style={{flexShrink: 0}}>
                <path d="M4 17 Q40 5 70 15" stroke={colors.darkPurple} strokeWidth={5} fill="none" strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - arrow} />
                <path d="M60 6 L72 15 L60 24" stroke={colors.darkPurple} strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={arrow > 0.85 ? 1 : 0} />
              </svg>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '4px 16px 4px 8px',
                  borderRadius: 16,
                  background: '#FFFFFF',
                  border: `3px solid ${colors.darkPurple}`,
                  scale: dest,
                  opacity: Math.min(1, dest * 1.5),
                  transformOrigin: '0% 50%',
                }}
              >
                <PlanFolder size={44} />
                <div style={{...labelStyle, fontSize: 30}}>{to || ''}</div>
              </div>
              <svg width={52} height={52} viewBox="0 0 100 100" style={{marginLeft: 'auto', flexShrink: 0, overflow: 'visible'}}>
                <circle cx={50} cy={50} r={42} fill="none" stroke={colors.lilacNew} strokeWidth={7} strokeDasharray="10 9" opacity={rowIn * (1 - Math.min(1, tick))} />
                <g style={{scale: tick, transformOrigin: '50px 50px', rotate: `${(1 - tick) * -40}deg`}}>
                  <circle cx={50} cy={50} r={44} fill={colors.orange} stroke={colors.darkPurple} strokeWidth={7} />
                  <path d="M28 52 L44 68 L74 34" stroke="#FFFFFF" strokeWidth={12} fill="none" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - tickDraw} />
                </g>
              </svg>
            </div>
          );
        })}
      </div>
      {sp > 0 && sp < 1
        ? [
            [X + W - 6, Y - 12, 50, 0],
            [X + W + 18, Y + 74, 32, 1],
            [X - 12, Y + 16, 36, 2],
          ].map(([sx, sy, s, k]) => (
            <Sparkle
              key={k}
              size={s * (0.4 + Math.sin(sp * Math.PI) * 0.9)}
              color={k === 1 ? colors.orange : colors.lime}
              style={{position: 'absolute', left: sx - s / 2, top: sy - s / 2 - sp * 30, rotate: `${sp * 90}deg`, opacity: 1 - sp * sp}}
            />
          ))
        : null}
    </AbsoluteFill>
  );
};

// ---------- Body over (2026-11-03, Sort Me: "no elements, just me naturally overlaid, the full body") ----------
// Their whole body, cut out (transparent .webm in public/cutouts, made with scripts/cutout_person_sharp.py), drawn
// exactly where they is in their footage, so they stands in front of whatever covers their footage (for example a
// screen recording on the "Over my video" layer). No ring, no shapes: only a soft shadow so they sits naturally
// on top. The cut-out must start at this animation's start and already play at the clip's speed.
// label "in,out" = fade in and fade out in seconds (default 0.2,0.2).
// Label "in,out,scale,hx,hy,hw,hh,hideAt" (2026-11-03): scale > 1 draws them a little bigger (from the bottom
// middle) so the real their behind does not peek out at the edges; hx,hy,hw,hh = a box (video px) covered by a
// plain dark purple panel BEHIND their cut-out, for example the editor preview inside a screen recording that
// shows a second, smaller their talking. The panel fades in from hideAt seconds (after the recording has popped in).
export const BodyOver: React.FC<EffectProps> = ({cutout, label}) => {
  const {frame, d, sec} = useProgress();
  const [fin, fout, scale, hx, hy, hw, hh, hideAt] = nums(label, [0.2, 0.2, 1, 0, 0, 0, 0, 0.3]);
  const lim = (v: number) => Math.max(0, Math.min(1, v));
  const o = Math.min(lim(frame / Math.max(1, sec(fin))), lim((d - frame) / Math.max(1, sec(fout))));
  const hideO = Math.min(lim((frame - sec(hideAt)) / Math.max(1, sec(0.15))), lim((d - frame) / Math.max(1, sec(fout))));
  if (!cutout) return null;
  // 2026-11-03: the size change eases in and out over 0.3 s, so with in/out 0 they stays solid with no jump.
  const g = Math.min(lim(frame / sec(0.3)), lim((d - frame) / sec(0.3)));
  const grow = {transformOrigin: '540px 1920px', transform: `scale(${1 + ((scale || 1) - 1) * g})`};
  return (
    <AbsoluteFill>
      {hw > 0 && hh > 0 ? (
        <div style={{position: 'absolute', left: hx, top: hy, width: hw, height: hh, opacity: hideO, borderRadius: 12, backgroundColor: colors.darkPurple, backgroundImage: `radial-gradient(ellipse at 50% 85%, ${colors.neonPurple}55 0%, transparent 70%)`}} />
      ) : null}
      <AbsoluteFill style={{opacity: o, filter: 'drop-shadow(0 12px 28px rgba(69,39,133,0.35))', ...grow}}>
        {/* Drawn twice so the soft edges around their face are not see-through. */}
        <Cut src={cutout} trimStart={0} />
        <Cut src={cutout} trimStart={0} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------- Face bubble (2026-11-03, Sort Me: "overlay my face (only my face) over the editor video") ----------
// Only their face, in a round bubble, pops in over whatever sits above their footage (for example a screen
// recording on the "Over my video" layer). The footage copy stays at its own place, so the face is exactly
// where it is in the clip underneath. Lilac ring with a dark purple edge, soft shadow, a small lime sparkle;
// it bobs a little and pops out at the end. label "x,y,size" = middle of the face and the bubble width in px
// (default 410,800,480).
export const FaceBubble: React.FC<EffectProps> = ({src, trimStart, label}) => {
  const {frame, d, sec} = useProgress();
  const [x, y, size] = nums(label, [410, 800, 480]);
  const r = size / 2;
  const ring = 14;
  const inP = pop(frame, 0, sec(0.4));
  const outP = ease(frame, d - sec(0.3), d, easeIn);
  const s = Math.max(0, inP * (1 - outP));
  const bob = Math.sin(frame / 9) * 0.012;
  const spark = pop(frame, sec(0.25), sec(0.55)) * (1 - outP);
  return (
    <AbsoluteFill style={{transformOrigin: `${x}px ${y}px`, transform: `scale(${s * (1 + bob)})`}}>
      <div style={{position: 'absolute', left: x - r - ring, top: y - r - ring, width: size + ring * 2, height: size + ring * 2, borderRadius: '50%', background: colors.lilacNew, border: `5px solid ${colors.darkPurple}`, boxSizing: 'border-box', boxShadow: shadow}} />
      <AbsoluteFill style={{clipPath: `circle(${r}px at ${x}px ${y}px)`}}>
        <Clip src={src} trimStart={trimStart} />
      </AbsoluteFill>
      <div style={{position: 'absolute', left: x - r - 2, top: y - r - 2, width: size + 4, height: size + 4, borderRadius: '50%', border: `4px solid ${colors.darkPurple}`, boxSizing: 'border-box'}} />
      <Sparkle size={70} color={colors.lime} style={{position: 'absolute', left: x + r * 0.62, top: y - r * 0.95, transform: `scale(${spark}) rotate(${frame * 2}deg)`}} />
    </AbsoluteFill>
  );
};
