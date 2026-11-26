import React from 'react';
import {AbsoluteFill, Easing, interpolate, random, Sequence, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, easeOut, fonts} from '../brand';
import {clamp} from '../anim';
import {Clip, EffectProps, Sparkle, Stage, Still, useProgress} from './common';

// Batch 5 (2026-11-02), drawn for the video "Sort Me" (storyboard rows 2, 4, 5, 6-7, 8, 9, 11, 15, 16, 17).
// All drawings are our own, in the 7 brand colours only (plus white). Times in `label` are seconds after
// the start of the item.

const inOut = Easing.bezier(0.65, 0, 0.35, 1);
const pop = (frame: number, a: number, b: number) => interpolate(frame, [a, b], [0, 1], {...clamp, easing: bounceSettle});
const ease = (frame: number, a: number, b: number, e = easeOut) => interpolate(frame, [a, b], [0, 1], {...clamp, easing: e});
const nums = (label: string, def: number[]) => {
  const v = (label || '').split(',').map((x) => Number(x.trim()));
  return def.map((d, i) => (Number.isFinite(v[i]) && (label || '').split(',')[i]?.trim() !== '' ? v[i] : d));
};
// Text with the brand edge drawn behind the letters (same as the text styles: width x 2, paint-order).
const edge = (w: number, c: string = colors.darkPurple): React.CSSProperties => ({WebkitTextStroke: `${w * 2}px ${c}`, paintOrder: 'stroke fill'});
const shadow = `0 18px 40px ${colors.darkPurple}55`;

// Our own Claude-style spark (not the official logo), in orange.
const Spark: React.FC<{size: number; color?: string; style?: React.CSSProperties}> = ({size, color = colors.orange, style}) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={style}>
    {Array.from({length: 8}).map((_, i) => (
      <rect key={i} x={45} y={6} width={10} height={44} rx={5} fill={color} transform={`rotate(${i * 45} 50 50)`} />
    ))}
  </svg>
);

// A window with a lime title bar (brand: lime = window bars).
const Win: React.FC<{x: number; y: number; w: number; h: number; title?: string; body?: string; style?: React.CSSProperties; children?: React.ReactNode}> = ({x, y, w, h, title, body = colors.lilacMist, style, children}) => (
  <div style={{position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 26, background: body, border: `4px solid ${colors.darkPurple}`, boxShadow: shadow, overflow: 'hidden', ...style}}>
    <div style={{height: 44, background: colors.lime, display: 'flex', alignItems: 'center', gap: 10, padding: '0 18px', borderBottom: `3px solid ${colors.darkPurple}`}}>
      {[0, 1, 2].map((i) => (
        <div key={i} style={{width: 14, height: 14, borderRadius: 7, background: colors.darkPurple, opacity: 1 - i * 0.25}} />
      ))}
      {title ? <div style={{marginLeft: 12, fontFamily: fonts.ui, fontWeight: 700, fontSize: 24, color: colors.darkPurple}}>{title}</div> : null}
    </div>
    <div style={{position: 'relative', width: '100%', height: h - 52}}>{children}</div>
  </div>
);

// Damped swing after a kick at frame k (degrees).
const swing = (frame: number, k: number, fps: number, amp = 9) => {
  if (frame < k) return 0;
  const t = (frame - k) / fps;
  return amp * Math.exp(-3.2 * t) * Math.sin(t * 11);
};

// ---------- 1. Price tag (rows 2 and 4) ----------
// An orange price tag on a string swings in. text = "20 EUR|SORTING TOOL".
// label "count,land": the price counts up from 0 and lands at `land` (the tag swings when it lands).
// label "free,cross,flip": the price is already there, an orange marker crosses it out at `cross`, then the
// tag flips over like a card at `flip` and the back says FREE (lime tag, soft white glow, sparkles).
export const PriceTag: React.FC<EffectProps> = ({text, label}) => {
  const {frame, fps, d, sec} = useProgress();
  const parts = (label || 'count,1.6').split(',');
  const mode = parts[0] === 'free' ? 'free' : 'count';
  const [a, b] = nums(parts.slice(1).join(','), mode === 'free' ? [0.4, 0.9] : [1.6, 0]);
  const [price, small] = (text || '20 EUR|SORTING TOOL').split('|');
  const m = /(\d+)/.exec(price);
  const target = m ? Number(m[1]) : 20;
  const shown = mode === 'count' ? price.replace(/\d+/, String(Math.round(interpolate(frame, [sec(0.25), sec(a)], [0, target], {...clamp, easing: Easing.out(Easing.quad)})))) : price;
  const drop = ease(frame, 0, sec(0.45), bounceSettle);
  const out = ease(frame, d - sec(0.3), d, easeIn);
  const kick = mode === 'count' ? sec(a) : sec(b + 0.45);
  const rot = (1 - drop) * -24 + swing(frame, sec(0.3), fps, 7) + swing(frame, kick, fps, 10);
  const cross = mode === 'free' ? ease(frame, sec(a), sec(a + 0.3)) : 0;
  const flip = mode === 'free' ? interpolate(frame, [sec(b), sec(b + 0.45)], [0, 180], {...clamp, easing: inOut}) : 0;
  const glow = mode === 'free' ? ease(frame, sec(b + 0.3), sec(b + 0.6)) : 0;
  const X = 380;
  const Y = 300;
  const W = 400;
  const H = 240;
  const face: React.CSSProperties = {position: 'absolute', inset: 0, borderRadius: '30px 30px 30px 30px', backfaceVisibility: 'hidden', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', paddingLeft: 50, border: `5px solid ${colors.darkPurple}`};
  const hole = <div style={{position: 'absolute', left: 26, top: H / 2 - 18, width: 36, height: 36, borderRadius: 18, background: colors.lilacMist, border: `5px solid ${colors.darkPurple}`}} />;
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      {/* the string, from above the frame edge of the safe zone down to the hole */}
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
        <path d={`M ${X + 44} ${Y + H / 2 - 400 * (1 - drop)} Q ${X - 20} ${Y + 20} ${X + 20} ${Y - 30 - 400 * (1 - drop)}`} stroke={colors.darkPurple} strokeWidth={5} fill="none" opacity={0.85} />
      </svg>
      <div style={{position: 'absolute', left: X, top: Y - 400 * (1 - drop), width: W, height: H, transformOrigin: `44px ${H / 2}px`, rotate: `${rot}deg`, scale: 1 - out * 0.4, perspective: 1200}}>
        {/* No filter on this 3D box: a filter flattens it and the back of the tag would show through. */}
        <div style={{position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transform: `rotateY(${flip}deg)`}}>
          <div style={{...face, background: colors.orange, boxShadow: shadow}}>
            {hole}
            <div style={{position: 'relative', fontFamily: fonts.title, fontSize: 96, lineHeight: 1, color: colors.darkPurple, whiteSpace: 'nowrap'}}>
              {shown}
              <div style={{position: 'absolute', left: -14, top: '46%', height: 18, width: `calc(${cross * 100}% + ${cross * 28}px)`, borderRadius: 999, background: colors.orange, border: `5px solid ${colors.darkPurple}`, rotate: '-4deg'}} />
            </div>
            <div style={{fontFamily: fonts.label, fontSize: 34, letterSpacing: 1, color: colors.darkPurple, marginTop: 12, whiteSpace: 'nowrap'}}>{(small || '').toUpperCase()}</div>
          </div>
          {mode === 'free' ? (
            <div style={{...face, background: colors.lime, transform: 'rotateY(180deg)', boxShadow: `${shadow}, 0 0 ${40 * glow}px ${16 * glow}px #FFFFFFCC`}}>
              {hole}
              <div style={{fontFamily: fonts.title, fontSize: 110, lineHeight: 1, color: colors.lightLilacNew, ...edge(9)}}>FREE</div>
            </div>
          ) : null}
        </div>
      </div>
      {mode === 'free'
        ? Array.from({length: 7}).map((_, i) => {
            const at = sec(b + 0.4 + i * 0.06);
            const p = pop(frame, at, at + sec(0.3));
            const ang = (i / 7) * Math.PI * 2 + 0.4;
            const tw = 0.7 + 0.3 * Math.sin(frame / 3 + i);
            return (
              <div key={i} style={{position: 'absolute', left: X + W / 2 + Math.cos(ang) * (W * 0.62), top: Y + H / 2 + Math.sin(ang) * (H * 0.75), translate: '-50% -50%', scale: p * tw, rotate: `${frame * 3 + i * 40}deg`}}>
                <Sparkle size={34 + (i % 3) * 14} color={i % 2 ? colors.lime : '#FFFFFF'} />
              </div>
            );
          })
        : null}
    </AbsoluteFill>
  );
};

// ---------- 2. Code vs App (row 5) ----------
// A dark Claude Code terminal slides in on the left ("claude", then "> sort my media" typing), a light desktop
// app window slides in next to it at `label` seconds, an orange VS pops between them, a label pill under each.
export const CodeVsApp: React.FC<EffectProps> = ({label}) => {
  const {frame, d, sec} = useProgress();
  const [tApp] = nums(label, [1.0]);
  const out = ease(frame, d - sec(0.3), d, easeIn);
  const t1 = ease(frame, 0, sec(0.4));
  const t2 = ease(frame, sec(tApp), sec(tApp + 0.4));
  const vs = pop(frame, sec(tApp + 0.3), sec(tApp + 0.6));
  const line1 = 'claude';
  const line2 = '> sort my media';
  const n1 = Math.floor(interpolate(frame, [sec(0.35), sec(0.6)], [0, line1.length], clamp));
  const n2 = Math.floor(interpolate(frame, [sec(0.7), sec(Math.max(0.9, tApp + 0.6))], [0, line2.length], clamp));
  const caret = Math.floor(frame / 8) % 2 === 0 ? 1 : 0;
  const pill = (txt: string, x: number, y: number, rot: number, p: number) => (
    <div style={{position: 'absolute', left: x, top: y, padding: '14px 26px', borderRadius: 999, background: colors.lilacMist, border: `3px solid ${colors.darkPurple}`, fontFamily: fonts.label, fontSize: 34, letterSpacing: 1, color: colors.darkPurple, rotate: `${rot}deg`, scale: p, whiteSpace: 'nowrap', boxShadow: shadow}}>{txt}</div>
  );
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      <Win x={70 - (1 - t1) * 700} y={262} w={440} h={232} body={colors.darkPurple} title="Terminal">
        <div style={{padding: '22px 24px', fontFamily: fonts.label, fontSize: 30, letterSpacing: 1, color: colors.lightLilacNew, lineHeight: 1.6}}>
          <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
            <Spark size={34} />
            <span>{line1.slice(0, n1)}</span>
          </div>
          <div>
            {line2.slice(0, n2)}
            <span style={{opacity: caret, color: colors.lime}}>▌</span>
          </div>
        </div>
      </Win>
      <Win x={560 + (1 - t2) * 700} y={300} w={420} h={240} title="Claude">
        <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: 86, background: colors.lightLilacNew, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, paddingTop: 18}}>
          <Spark size={32} />
          {[0, 1, 2].map((i) => (
            <div key={i} style={{width: 44, height: 10, borderRadius: 5, background: colors.lilacNew}} />
          ))}
        </div>
        <div style={{position: 'absolute', left: 104, right: 18, top: 20, display: 'flex', alignItems: 'center', gap: 12}}>
          <Spark size={34} />
          <div style={{fontFamily: fonts.caption, fontSize: 34, lineHeight: 1.05, color: colors.darkPurple}}>How can I help you today?</div>
        </div>
        <div style={{position: 'absolute', left: 104, right: 18, bottom: 18, height: 52, borderRadius: 16, background: '#FFFFFF', border: `3px solid ${colors.lilacNew}`}}>
          <div style={{position: 'absolute', right: 8, top: 7, width: 32, height: 32, borderRadius: 10, background: colors.orange}} />
        </div>
      </Win>
      <div style={{position: 'absolute', left: 514, top: 330, translate: '-50% 0', fontFamily: fonts.title, fontSize: 70, color: colors.orange, ...edge(4), scale: vs, rotate: '-6deg'}}>VS</div>
      {pill('CLAUDE CODE', 110, 515, -4, pop(frame, sec(0.35), sec(0.7)))}
      {pill('DESKTOP APP', 600, 560, 4, pop(frame, sec(tApp + 0.35), sec(tApp + 0.7)))}
    </AbsoluteFill>
  );
};

// ---------- 3. Cards to folder (rows 6 and 7) ----------
// Lots of small messy cards (stills from their clips = images, a photo icon, a sound wave) fan out around them
// head and float in a jumble. label "fly1,fly2,name": at fly1 the photo and video cards fly into one folder on
// the left, at fly2 the sound cards; at `name` the folder name types in (text, default SORT ME).
type CardKind = 'img' | 'photo' | 'wave';
export const CardsToFolder: React.FC<EffectProps> = ({images, label, text}) => {
  const {frame, fps, d, sec} = useProgress();
  const [fly1, fly2, nameAt] = nums(label, [3.1, 3.8, 4.4]);
  const out = ease(frame, d - sec(0.3), d, easeIn);
  const t = frame / fps;
  const kinds: CardKind[] = ['img', 'photo', 'img', 'wave', 'img', 'img', 'wave', 'photo', 'img'];
  // Around their head (head middle about x 600, y 760): upper half circle, inside the safe zone.
  const slots = [
    [190, 420, -12], [400, 330, 8], [640, 300, -6], [860, 380, 10], [940, 600, -8], [150, 650, 7], [790, 560, -14], [300, 560, 12], [520, 470, -4],
  ];
  // 2026-11-17 (Sort my Media): text "PICTURES|VIDEOS|SOUNDS" = three folders side by side instead of one; the photo
  // cards fly into the first, the video stills (images) into the second, the sound cards into the third. One name =
  // the single folder, as before.
  const names3 = (text || '').includes('|') ? (text || '').split('|').map((s) => s.trim().toUpperCase()).slice(0, 3) : null;
  const three = Boolean(names3 && names3.length === 3);
  const folderX = 100;
  const folderY = three ? 560 : 600;
  const FW = three ? 270 : 320;
  const FH = three ? 200 : 230;
  const folderXs = three ? [90, 405, 720] : [folderX];
  const folderOf = (k: CardKind) => (three ? (k === 'photo' ? 0 : k === 'img' ? 1 : 2) : 0);
  const fp = pop(frame, sec(fly1 - 0.35), sec(fly1));
  const land1 = sec(fly1 + 0.5);
  const land2 = sec(fly2 + 0.5);
  const bounce = 1 + 0.08 * Math.exp(-6 * Math.max(0, (frame - land1) / fps)) * (frame > land1 ? Math.sin(((frame - land1) / fps) * 18) : 0) + 0.08 * Math.exp(-6 * Math.max(0, (frame - land2) / fps)) * (frame > land2 ? Math.sin(((frame - land2) / fps) * 18) : 0);
  const name = (text || 'SORT ME').toUpperCase();
  const typedOf = (n: string) => Math.floor(interpolate(frame, [sec(nameAt), sec(nameAt + 0.45)], [0, n.length], clamp));
  const typed = typedOf(name);
  let imgI = 0;
  // Three folders: the messy cards float in a band just above the folders (not around the head), smaller, so the
  // whole piece is wide and low and fits under the captions.
  const slots3 = [
    [150, 430, -12], [265, 500, 8], [380, 420, -6], [495, 495, 10], [610, 430, -8], [725, 500, 7], [840, 425, -14], [945, 495, 12], [540, 455, -4],
  ];
  const cards = kinds.map((k, i) => {
    const src = k === 'img' ? images[imgI++ % Math.max(1, images.length)] : '';
    const group = k === 'wave' ? fly2 : fly1;
    const [sx, sy, tilt] = three ? slots3[i] : slots[i];
    const fan = pop(frame, sec(i * 0.05), sec(0.45 + i * 0.05));
    const fl = ease(frame, sec(group + i * 0.03), sec(group + 0.5 + i * 0.03), inOut);
    const fx = sx + Math.sin(t * 1.6 + i) * 14;
    const fy = sy + Math.cos(t * 1.3 + i * 2) * (three ? 8 : 12);
    const tx = folderXs[folderOf(k)] + FW / 2;
    const ty = folderY + FH * 0.45;
    // Fly on a curve: up a little first, then into the folder.
    const x = fx + (tx - fx) * fl;
    const y = fy + (ty - fy) * fl - Math.sin(fl * Math.PI) * (three ? 70 : 140);
    const ox0 = 540;
    const oy0 = three ? 470 : 760;
    const cx = ox0 + (sx - ox0) * fan;
    const cy = oy0 + (sy - oy0) * fan;
    return {k, src, i, x: fl > 0 ? x : cx + (fx - sx) * fan, y: fl > 0 ? y : cy + (fy - sy) * fan, s: (three ? 0.62 : 1) * (0.4 + 0.6 * fan) * (1 - fl * 0.75), rot: tilt + Math.sin(t * 2 + i) * 4 + fl * 30, op: fan * (fl < 0.95 ? 1 : 0)};
  });
  const card = (c: (typeof cards)[number]) => (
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
          {Array.from({length: 9}).map((_, b) => (
            <div key={b} style={{width: 7, height: 20 + 60 * Math.abs(Math.sin(t * 5 + b * 0.9)), borderRadius: 4, background: b % 3 === 1 ? colors.orange : colors.lilacNew}} />
          ))}
        </div>
      ) : null}
    </div>
  );
  if (three && names3) {
    return (
      <AbsoluteFill style={{opacity: 1 - out}}>
        {folderXs.map((fx, n) => (
          <div key={`b${n}`} style={{position: 'absolute', left: fx, top: folderY, width: FW, height: FH, scale: fp * bounce, opacity: fp, transformOrigin: '50% 100%'}}>
            <div style={{position: 'absolute', left: 0, top: 0, width: 120, height: 56, borderRadius: '20px 20px 0 0', background: colors.lilacNew, border: `4px solid ${colors.darkPurple}`}} />
            <div style={{position: 'absolute', left: 0, top: 36, width: FW, height: FH - 36, borderRadius: '0 24px 24px 24px', background: colors.lilacNew, border: `4px solid ${colors.darkPurple}`}} />
          </div>
        ))}
        {cards.map(card)}
        {folderXs.map((fx, n) => (
          <div key={`f${n}`} style={{position: 'absolute', left: fx, top: folderY, width: FW, height: FH, scale: fp * bounce, opacity: fp, transformOrigin: '50% 100%'}}>
            <div style={{position: 'absolute', left: -6, right: -6, top: 80, bottom: 0, borderRadius: 24, background: 'rgba(243,237,255,0.92)', border: `4px solid ${colors.darkPurple}`, boxShadow: shadow, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden'}}>
              <div style={{fontFamily: fonts.label, fontSize: 38, letterSpacing: 1, color: colors.darkPurple, whiteSpace: 'nowrap'}}>{names3[n].slice(0, typedOf(names3[n]))}</div>
              <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 26, background: 'linear-gradient(180deg, rgba(255,255,255,0.7), rgba(255,255,255,0))'}} />
            </div>
          </div>
        ))}
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      {/* folder back */}
      <div style={{position: 'absolute', left: folderX, top: folderY, width: FW, height: FH, scale: fp * bounce, opacity: fp, transformOrigin: '50% 100%'}}>
        <div style={{position: 'absolute', left: 0, top: 0, width: 140, height: 60, borderRadius: '22px 22px 0 0', background: colors.lilacNew, border: `4px solid ${colors.darkPurple}`}} />
        <div style={{position: 'absolute', left: 0, top: 40, width: FW, height: FH - 40, borderRadius: '0 26px 26px 26px', background: colors.lilacNew, border: `4px solid ${colors.darkPurple}`}} />
      </div>
      {cards.map(card)}
      {/* folder front with the name */}
      <div style={{position: 'absolute', left: folderX, top: folderY, width: FW, height: FH, scale: fp * bounce, opacity: fp, transformOrigin: '50% 100%'}}>
        <div style={{position: 'absolute', left: -6, right: -6, top: 92, bottom: 0, borderRadius: 26, background: colors.lightLilacNew, border: `4px solid ${colors.darkPurple}`, boxShadow: shadow, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
          <div style={{fontFamily: fonts.label, fontSize: 44, letterSpacing: 1, color: colors.darkPurple, whiteSpace: 'nowrap'}}>
            {name.slice(0, typed)}
            <span style={{opacity: typed > 0 && typed < name.length ? 1 : 0}}>|</span>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------- 4. sort_me.exe window (row 8, in the purple panel of the split screen) ----------
// A file list, a loading bar that fills from `load` to `loadEnd` (each file gets a tick as it passes), and
// at `pill` a sound wave pill "LISTENING TO THE AUDIO" pops in the window. label "load,loadEnd,pill,typeEnd".
// typeEnd (optional, seconds; 0 or missing = no intro): first part where the command "/sort ..." is typed into a
// prompt box (starts at 0.3 s, ends at typeEnd), then it is sent and the file list below takes over.
const SORT_COMMAND = 'Claude how you want your media to get organized and it gets it all done for you.';
// label "scan,scanStart,scanEnd,pill" (2026-11-03): no prompt box; a scanner beam stops on each file in turn,
// analyses it (shimmer, then a type chip and a tick), the bar follows the scan, then the same audio pill.
export const SortMeExe: React.FC<EffectProps> = (props) => {
  if ((props.label || '').trim().startsWith('scan')) return <SortMeScan {...props} />;
  return <SortMeExeList {...props} />;
};
const SORT_FILES: [string, string, string][] = [
  ['▶', 'IMG_2041.mov', 'TALKING HEAD'],
  ['◼', 'photo_beach.jpg', 'PICTURE'],
  ['♪', 'voice_memo.m4a', 'VOICE'],
  ['▶', 'b_roll_03.mov', 'B ROLL'],
  ['♪', 'song_draft.mp3', 'MUSIC'],
];
const AudioPill: React.FC<{scale: number; t: number}> = ({scale, t}) => (
  <div style={{position: 'absolute', left: 540, top: 600, translate: '-50% 0', scale, display: 'flex', alignItems: 'center', gap: 18, padding: '16px 30px', borderRadius: 999, background: colors.lilacMist, border: `4px solid ${colors.darkPurple}`, boxShadow: shadow, whiteSpace: 'nowrap'}}>
    <div style={{display: 'flex', alignItems: 'center', gap: 5, height: 44}}>
      {Array.from({length: 9}).map((_, b) => (
        <div key={b} style={{width: 7, height: 12 + 30 * Math.abs(Math.sin(t * 7 + b * 0.8)), borderRadius: 4, background: b % 3 === 1 ? colors.orange : colors.darkPurple}} />
      ))}
    </div>
    <div style={{fontFamily: fonts.label, fontSize: 38, letterSpacing: 1, color: colors.darkPurple}}>LISTENING TO THE AUDIO</div>
  </div>
);
const SortMeScan: React.FC<EffectProps> = ({label, text}) => {
  const {frame, fps, d, sec} = useProgress();
  const [s0, s1, pillAt] = nums(label.replace(/^\s*scan\s*,?/, ''), [0.5, 2.6, 2.85]);
  const t = frame / fps;
  const inP = pop(frame, sec(0.25), sec(0.65));
  const out = ease(frame, d - sec(0.3), d, easeIn);
  const pill = pop(frame, sec(pillAt), sec(pillAt + 0.35));
  const n = SORT_FILES.length;
  const seg = (s1 - s0) / n;
  const ROW = 64; // row height + gap
  const top0 = 18;
  // Beam: moves to file i in the first 35% of its slot, then holds and scans it.
  const now = t;
  const iRaw = (now - s0) / seg;
  const cur = clamp01(Math.floor(iRaw), 0, n - 1);
  const inSlot = iRaw - Math.floor(iRaw);
  const prevY = cur === 0 ? -0.6 : cur - 1;
  const move = now < s0 ? 0 : iRaw >= n ? 1 : interpolate(inSlot, [0, 0.35], [0, 1], {...clamp, easing: inOut});
  const beamRow = now < s0 ? -0.6 : iRaw >= n ? n - 1 + interpolate(now, [s1, s1 + 0.3], [0, 1.6], clamp) : prevY + (cur - prevY) * move;
  const scanning = now >= s0 && now < s1 && inSlot >= 0.35;
  // While scanning a file, the beam sweeps up and down over it.
  const sweep = scanning ? -Math.cos(((inSlot - 0.35) / 0.65) * Math.PI * 2) * 20 + 20 : 0;
  const beamY = top0 + 26 + beamRow * ROW + (scanning ? sweep - 20 : 0);
  const beamOn = ease(frame, sec(s0 - 0.15), sec(s0)) * (1 - ease(frame, sec(s1 + 0.1), sec(s1 + 0.35)));
  const doneCount = clamp01(Math.floor(iRaw), 0, n) + (now >= s1 ? 0 : 0);
  const bar = interpolate(now, [s0, s1], [0, 1], clamp);
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      <Win x={90} y={270} w={900} h={540} title={text || 'sort_me.exe'} style={{scale: 0.6 + 0.4 * inP, opacity: inP}}>
        <div style={{position: 'absolute', left: 30, right: 30, top: top0, display: 'flex', flexDirection: 'column', gap: 12}}>
          {SORT_FILES.map(([icon, name, kind], i) => {
            const doneAt = s0 + (i + 1) * seg;
            const done = now >= doneAt;
            const chip = pop(frame, sec(doneAt), sec(doneAt + 0.25));
            const active = scanning && cur === i;
            const shimmer = active ? (Math.sin(t * 26) * 0.5 + 0.5) : 0;
            return (
              <div key={name} style={{position: 'relative', display: 'flex', alignItems: 'center', gap: 18, height: 52, padding: '0 18px', borderRadius: 14, background: done ? colors.lightLilacNew : '#FFFFFF', border: `3px solid ${active ? colors.orange : colors.lightLilacNew}`, overflow: 'hidden'}}>
                <div style={{width: 36, height: 36, borderRadius: 10, background: icon === '♪' ? colors.darkPurple : colors.lilacNew, color: '#FFFFFF', fontFamily: fonts.ui, fontWeight: 800, fontSize: 20, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>{icon}</div>
                <div style={{fontFamily: fonts.ui, fontWeight: 700, fontSize: 28, color: colors.darkPurple, flex: 1}}>{name}</div>
                {active ? (
                  <div style={{display: 'flex', alignItems: 'center', gap: 4, height: 34}}>
                    {Array.from({length: 7}).map((_, b) => (
                      <div key={b} style={{width: 6, height: 8 + 24 * Math.abs(Math.sin(t * 9 + b * 0.9)), borderRadius: 3, background: b % 2 ? colors.orange : colors.lilacNew}} />
                    ))}
                  </div>
                ) : null}
                <div style={{fontFamily: fonts.label, fontSize: 24, letterSpacing: 1, color: colors.darkPurple, background: colors.orange, borderRadius: 999, padding: '6px 16px', scale: chip, opacity: chip, whiteSpace: 'nowrap'}}>{kind}</div>
                <div style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: 30, color: colors.orange, opacity: done ? 1 : 0, scale: done ? 1 : 0.4}}>✓</div>
                <div style={{position: 'absolute', inset: 0, background: `linear-gradient(90deg, transparent ${shimmer * 80}%, ${colors.orange}33 ${shimmer * 80 + 10}%, transparent ${shimmer * 80 + 20}%)`, opacity: active ? 1 : 0}} />
              </div>
            );
          })}
          <div style={{marginTop: 10, height: 30, borderRadius: 15, background: '#FFFFFF', border: `3px solid ${colors.darkPurple}`, overflow: 'hidden'}}>
            <div style={{width: `${bar * 100}%`, height: '100%', background: colors.orange}} />
          </div>
          <div style={{fontFamily: fonts.ui, fontWeight: 700, fontSize: 22, color: colors.darkPurple, opacity: 0.8}}>scanning every file {Math.min(doneCount, n)}/{n}</div>
        </div>
        {/* scanner beam with a soft glow trail */}
        <div style={{position: 'absolute', left: 14, right: 14, top: beamY - 40, height: 80, opacity: beamOn, pointerEvents: 'none'}}>
          <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 40, background: `linear-gradient(180deg, transparent, ${colors.orange}40)`}} />
          <div style={{position: 'absolute', left: 0, right: 0, top: 36, height: 8, borderRadius: 4, background: colors.orange, boxShadow: `0 0 24px 6px ${colors.orange}AA`}} />
          <div style={{position: 'absolute', left: 0, right: 0, top: 44, height: 36, background: `linear-gradient(0deg, transparent, ${colors.orange}40)`}} />
          {[0, 1].map((k) => (
            <div key={k} style={{position: 'absolute', top: 26, [k ? 'right' : 'left']: -6, width: 22, height: 28, borderRadius: 6, background: colors.darkPurple, border: `3px solid ${colors.lime}`}} />
          ))}
        </div>
      </Win>
      <AudioPill scale={pill} t={t} />
    </AbsoluteFill>
  );
};
const clamp01 = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const SortMeExeList: React.FC<EffectProps> = ({label, text}) => {
  const {frame, fps, d, sec} = useProgress();
  const [load, loadEnd, pillAt, typeEnd] = nums(label, [1.1, 2.3, 2.5, 0]);
  const hasIntro = typeEnd > 0.4;
  const typeStart = 0.3;
  const full = '/sort ' + SORT_COMMAND;
  const typedN = hasIntro ? Math.round(interpolate(frame, [sec(typeStart), sec(typeEnd)], [0, full.length], clamp)) : 0;
  const sentAt = typeEnd + 0.12; // send pressed, the prompt box jumps away
  const promptOut = hasIntro ? ease(frame, sec(sentAt), sec(sentAt + 0.3), easeIn) : 1;
  const listIn = hasIntro ? ease(frame, sec(sentAt + 0.15), sec(sentAt + 0.45)) : 1;
  const sendPress = hasIntro ? pop(frame, sec(typeEnd), sec(typeEnd + 0.1)) : 0;
  const inP = pop(frame, sec(0.25), sec(0.65));
  const out = ease(frame, d - sec(0.3), d, easeIn);
  const bar = ease(frame, sec(load), sec(loadEnd), (x) => x);
  const pill = pop(frame, sec(pillAt), sec(pillAt + 0.35));
  const t = frame / fps;
  const files = [
    ['▶', 'IMG_2041.mov'],
    ['◼', 'photo_beach.jpg'],
    ['♪', 'voice_memo.m4a'],
    ['▶', 'b_roll_03.mov'],
    ['♪', 'song_draft.mp3'],
  ];
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      <Win x={90} y={270} w={900} h={540} title={text || 'sort_me.exe'} style={{scale: 0.6 + 0.4 * inP, opacity: inP}}>
        {hasIntro && promptOut < 1 ? (
          <div style={{position: 'absolute', left: 30, right: 30, top: 60, opacity: 1 - promptOut, translate: `0 ${-40 * promptOut}px`, scale: 1 - 0.1 * promptOut, transformOrigin: '50% 0%'}}>
            <div style={{minHeight: 250, padding: '26px 30px 84px', borderRadius: 26, background: '#FFFFFF', border: `4px solid ${colors.darkPurple}`, boxShadow: shadow, position: 'relative', fontFamily: fonts.ui, fontWeight: 600, fontSize: 38, lineHeight: 1.35, color: colors.darkPurple}}>
              <span style={{color: colors.orange, fontWeight: 800}}>{full.slice(0, Math.min(typedN, 5))}</span>
              {typedN > 5 ? full.slice(5, typedN) : null}
              <span style={{opacity: typedN < full.length && Math.floor(frame / 8) % 2 === 0 ? 1 : 0}}>|</span>
              <div style={{position: 'absolute', right: 22, bottom: 20, width: 58, height: 58, borderRadius: 29, background: colors.orange, display: 'flex', alignItems: 'center', justifyContent: 'center', scale: 1 - 0.2 * (sendPress > 0.5 && promptOut < 0.1 ? 1 : 0), color: '#FFFFFF', fontFamily: fonts.ui, fontWeight: 800, fontSize: 34}}>↑</div>
            </div>
          </div>
        ) : null}
        <div style={{padding: '18px 30px', display: 'flex', flexDirection: 'column', gap: 12, opacity: listIn}}>
          {files.map(([icon, name], i) => {
            const done = bar > (i + 1) / (files.length + 0.5);
            return (
              <div key={name} style={{display: 'flex', alignItems: 'center', gap: 18, height: 52, padding: '0 18px', borderRadius: 14, background: done ? colors.lightLilacNew : '#FFFFFF', border: `3px solid ${colors.lightLilacNew}`}}>
                <div style={{width: 36, height: 36, borderRadius: 10, background: icon === '♪' ? colors.darkPurple : colors.lilacNew, color: '#FFFFFF', fontFamily: fonts.ui, fontWeight: 800, fontSize: 20, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>{icon}</div>
                <div style={{fontFamily: fonts.ui, fontWeight: 700, fontSize: 28, color: colors.darkPurple, flex: 1}}>{name}</div>
                <div style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: 30, color: colors.orange, opacity: done ? 1 : 0, scale: done ? 1 : 0.4}}>✓</div>
              </div>
            );
          })}
          <div style={{marginTop: 10, height: 30, borderRadius: 15, background: '#FFFFFF', border: `3px solid ${colors.darkPurple}`, overflow: 'hidden'}}>
            <div style={{width: `${bar * 100}%`, height: '100%', background: colors.orange}} />
          </div>
          <div style={{fontFamily: fonts.ui, fontWeight: 700, fontSize: 22, color: colors.darkPurple, opacity: 0.8}}>checking every file {Math.round(bar * 100)}%</div>
        </div>
      </Win>
      <div style={{position: 'absolute', left: 540, top: 600, translate: '-50% 0', scale: pill, display: 'flex', alignItems: 'center', gap: 18, padding: '16px 30px', borderRadius: 999, background: colors.lilacMist, border: `4px solid ${colors.darkPurple}`, boxShadow: shadow, whiteSpace: 'nowrap'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 5, height: 44}}>
          {Array.from({length: 9}).map((_, b) => (
            <div key={b} style={{width: 7, height: 12 + 30 * Math.abs(Math.sin(t * 7 + b * 0.8)), borderRadius: 4, background: b % 3 === 1 ? colors.orange : colors.darkPurple}} />
          ))}
        </div>
        <div style={{fontFamily: fonts.label, fontSize: 38, letterSpacing: 1, color: colors.darkPurple}}>LISTENING TO THE AUDIO</div>
      </div>
    </AbsoluteFill>
  );
};

// ---------- 5. File tree (row 9, in the purple panel) ----------
// A folder tree: SORT ME > VIDEOS (TALKING HEADS, B ROLLS), SOUNDS (MUSIC) and PICTURES. A messy pile of file cards
// waits on the right; at each time of label "t1,t2,t3,t4" one group flies along a curve into its folder, which lights
// up orange, bounces and shows a small count (t4 = the picture cards going into PICTURES).
export const FileTree: React.FC<EffectProps> = ({label, images}) => {
  const {frame, fps, d, sec} = useProgress();
  const [t1, t2, t3, t4] = nums(label, [2.5, 3.4, 4.2, 1.75]);
  const inP = ease(frame, 0, sec(0.4));
  const out = ease(frame, d - sec(0.3), d, easeIn);
  const t = frame / fps;
  type Node = {name: string; x: number; y: number; parent?: number; target?: number; count?: string};
  const nodes: Node[] = [
    {name: 'SORT ME', x: 110, y: 262},
    {name: 'VIDEOS', x: 170, y: 336, parent: 0},
    {name: 'TALKING HEADS', x: 240, y: 410, parent: 1, target: t1, count: '+12'},
    {name: 'B ROLLS', x: 240, y: 484, parent: 1, target: t2, count: '+9'},
    {name: 'SOUNDS', x: 170, y: 558, parent: 0},
    {name: 'MUSIC', x: 240, y: 632, parent: 4, target: t3, count: '+5'},
    {name: 'PICTURES', x: 170, y: 706, parent: 0, target: t4, count: '+7'},
  ];
  const groups: {at: number; node: number; kind: 'face' | 'film' | 'wave' | 'photo'}[] = [
    {at: t1, node: 2, kind: 'face'},
    {at: t2, node: 3, kind: 'film'},
    {at: t3, node: 5, kind: 'wave'},
    {at: t4, node: 6, kind: 'photo'},
  ];
  const lineC = colors.lilacMist;
  const folder = (n: Node, i: number) => {
    const appear = pop(frame, sec(0.1 + i * 0.08), sec(0.45 + i * 0.08));
    const land = n.target !== undefined ? sec(n.target + 0.5) : -1;
    const lit = land > 0 && frame >= land;
    const b = lit ? 1 + 0.18 * Math.exp(-7 * ((frame - land) / fps)) * Math.cos(((frame - land) / fps) * 20) : 1;
    const cnt = land > 0 ? pop(frame, land, land + sec(0.3)) : 0;
    return (
      <div key={n.name} style={{position: 'absolute', left: n.x, top: n.y, display: 'flex', alignItems: 'center', gap: 16, opacity: appear, scale: appear * b, transformOrigin: '0% 50%'}}>
        <svg width={64} height={50} viewBox="0 0 64 50">
          <path d="M2 8 Q2 2 8 2 L24 2 L30 9 L56 9 Q62 9 62 15 L62 44 Q62 48 58 48 L6 48 Q2 48 2 44 Z" fill={lit ? colors.orange : colors.lilacNew} stroke={colors.lilacMist} strokeWidth={3} />
        </svg>
        <div style={{fontFamily: fonts.label, fontSize: 36, letterSpacing: 1, color: lit ? colors.orange : colors.lilacMist, whiteSpace: 'nowrap'}}>{n.name}</div>
        {n.count ? <div style={{fontFamily: fonts.label, fontSize: 30, color: colors.orange, scale: cnt, opacity: cnt}}>{n.count}</div> : null}
      </div>
    );
  };
  // Pile on the right of the panel: 4 cards per group.
  const pile = groups.flatMap((g, gi) =>
    Array.from({length: 4}).map((_, j) => {
      const k = gi * 4 + j;
      const px = 730 + (random(`px${k}`) - 0.5) * 220;
      const py = 470 + (random(`py${k}`) - 0.5) * 300 + gi * 30;
      const rot = (random(`pr${k}`) - 0.5) * 40;
      const n = nodes[g.node];
      const fl = ease(frame, sec(g.at + j * 0.05), sec(g.at + 0.5 + j * 0.05), inOut);
      const tx = n.x + 30;
      const ty = n.y + 24;
      const x = px + (tx - px) * fl;
      const y = py + (ty - py) * fl - Math.sin(fl * Math.PI) * 160;
      const appear = pop(frame, sec(0.3 + k * 0.03), sec(0.6 + k * 0.03));
      return {k, g, x: x + Math.sin(t * 2 + k) * 4 * (1 - fl), y, rot: rot * (1 - fl), s: appear * (1 - fl * 0.7), op: fl < 0.97 ? 1 : 0, img: images[(gi * 2 + j) % Math.max(1, images.length)]};
    }),
  );
  return (
    <AbsoluteFill style={{opacity: inP * (1 - out)}}>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        {nodes.map((n, i) => {
          if (n.parent === undefined) return null;
          const p = nodes[n.parent];
          const draw = ease(frame, sec(0.15 + i * 0.08), sec(0.5 + i * 0.08));
          const x0 = p.x + 32;
          const y0 = p.y + 50;
          const len = n.y + 25 - y0 + (n.x - x0);
          return <path key={i} d={`M ${x0} ${y0} L ${x0} ${n.y + 25} L ${n.x - 6} ${n.y + 25}`} stroke={lineC} strokeWidth={4} fill="none" strokeDasharray={len} strokeDashoffset={len * (1 - draw)} strokeLinecap="round" opacity={0.7} />;
        })}
      </svg>
      {nodes.map(folder)}
      {pile.map((c) => (
        <div key={c.k} style={{position: 'absolute', left: c.x, top: c.y, width: 110, height: 140, translate: '-50% -50%', rotate: `${c.rot}deg`, scale: c.s, opacity: c.op, borderRadius: 14, background: '#FFFFFF', border: `4px solid ${colors.darkPurple}`, boxShadow: shadow, overflow: 'hidden'}}>
          {c.g.kind !== 'wave' && c.img ? <Still src={c.img} style={{position: 'absolute', left: 6, top: 6, width: 90, height: 100, borderRadius: 8, objectFit: 'cover'}} /> : null}
          {c.g.kind === 'photo' ? (
            <svg width={44} height={34} viewBox="0 0 44 34" style={{position: 'absolute', right: 10, top: 10}}>
              <rect x={2} y={2} width={40} height={30} rx={6} fill={colors.lilacMist} stroke={colors.darkPurple} strokeWidth={3} />
              <path d="M6 28 L16 16 L23 23 L29 17 L38 28 Z" fill={colors.darkPurple} />
              <circle cx={31} cy={10} r={4} fill={colors.orange} />
            </svg>
          ) : null}
          {c.g.kind === 'wave' ? (
            <div style={{position: 'absolute', left: 6, top: 6, width: 90, height: 100, borderRadius: 8, background: colors.darkPurple, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4}}>
              {Array.from({length: 7}).map((_, b) => (
                <div key={b} style={{width: 6, height: 14 + 40 * Math.abs(Math.sin(t * 5 + b + c.k)), borderRadius: 3, background: b % 3 === 1 ? colors.orange : colors.lilacNew}} />
              ))}
            </div>
          ) : null}
          <div style={{position: 'absolute', left: 6, right: 6, bottom: 6, height: 20, borderRadius: 6, background: c.g.kind === 'face' ? colors.orange : c.g.kind === 'film' ? colors.lilacNew : c.g.kind === 'photo' ? colors.darkPurple : colors.lime}} />
        </div>
      ))}
    </AbsoluteFill>
  );
};

// ---------- 6. Marker line (row 11) ----------
// An orange marker line drawn across a title. label "x1,y1,x2,y2,at,thickness".
export const MarkerLine: React.FC<EffectProps> = ({label}) => {
  const {frame, d, sec} = useProgress();
  const [x1, y1, x2, y2, at, th] = nums(label, [300, 400, 780, 390, 0.3, 22]);
  const p = ease(frame, sec(at), sec(at + 0.3));
  const out = ease(frame, d - sec(0.3), d, easeIn);
  const x = x1 + (x2 - x1) * p;
  const y = y1 + (y2 - y1) * p;
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        {p > 0 ? <path d={`M ${x1} ${y1} L ${x} ${y}`} stroke={colors.darkPurple} strokeWidth={th + 8} strokeLinecap="round" /> : null}
        {p > 0 ? <path d={`M ${x1} ${y1} L ${x} ${y}`} stroke={colors.orange} strokeWidth={th} strokeLinecap="round" /> : null}
      </svg>
    </AbsoluteFill>
  );
};

// ---------- 6b. Hand-drawn mark (rows 12 and 18) ----------
// label "circle,x,y,w,h,at": an orange hand-drawn circle around a spot (middle x, y), drawn in 0.4 s.
// label "tick,x,y,size,at": an orange round tick that pops in.
export const DrawMark: React.FC<EffectProps> = ({label}) => {
  const {frame, d, sec} = useProgress();
  const parts = (label || 'circle').split(',');
  const out = ease(frame, d - sec(0.25), d, easeIn);
  if (parts[0] === 'tick') {
    const [x, y, size, at] = nums(parts.slice(1).join(','), [300, 900, 110, 0.2]);
    const p = pop(frame, sec(at), sec(at + 0.35));
    const draw = ease(frame, sec(at + 0.1), sec(at + 0.4));
    return (
      <AbsoluteFill style={{opacity: 1 - out}}>
        <svg width={size} height={size} viewBox="0 0 100 100" style={{position: 'absolute', left: x - size / 2, top: y - size / 2, scale: p, rotate: '-8deg', filter: `drop-shadow(${shadow})`}}>
          <circle cx={50} cy={50} r={44} fill={colors.orange} stroke={colors.darkPurple} strokeWidth={6} />
          <path d="M28 52 L44 68 L74 34" stroke="#FFFFFF" strokeWidth={11} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={80} strokeDashoffset={80 * (1 - draw)} />
        </svg>
      </AbsoluteFill>
    );
  }
  const [x, y, w, h, at] = nums(parts.slice(1).join(','), [540, 900, 260, 90, 0.1]);
  const draw = ease(frame, sec(at), sec(at + 0.4));
  // A loop that goes round a bit more than once, like a pen circle.
  const pts = Array.from({length: 61}).map((_, i) => {
    const a = -Math.PI * 0.6 + (i / 60) * Math.PI * 2.25;
    const r = 1 + 0.06 * Math.sin(i * 0.7);
    return `${i ? 'L' : 'M'} ${(x + Math.cos(a) * (w / 2) * r).toFixed(1)} ${(y + Math.sin(a) * (h / 2) * r).toFixed(1)}`;
  });
  const len = Math.PI * (w + h) * 0.6;
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <path d={pts.join(' ')} stroke={colors.orange} strokeWidth={9} fill="none" strokeLinecap="round" strokeLinejoin="round" pathLength={len} strokeDasharray={len} strokeDashoffset={len * (1 - draw)} />
      </svg>
    </AbsoluteFill>
  );
};

// ---------- 7. Cluttered app (row 15) ----------
// A made-up app window full of buttons and menus pops in above their head; at `label` seconds an orange cross is
// drawn over it. Put "Click close" as the item's out animation so it closes.
export const ClutteredApp: React.FC<EffectProps> = ({label, text}) => {
  const {frame, sec} = useProgress();
  const [crossAt] = nums(label, [0.9]);
  const inP = pop(frame, 0, sec(0.4));
  const c1 = ease(frame, sec(crossAt), sec(crossAt + 0.2));
  const c2 = ease(frame, sec(crossAt + 0.18), sec(crossAt + 0.38));
  const menus = ['File', 'Edit', 'View', 'Tags', 'Rules', 'Help'];
  const buttons = ['Import', 'Scan', 'Tag', 'Filter', 'Rename', 'Export', 'Sync', 'Upgrade', 'Rules', 'Merge', 'Backup', 'Settings'];
  const X = 170;
  const Y = 262;
  const W = 740;
  const H = 250;
  return (
    <AbsoluteFill>
      <Win x={X} y={Y} w={W} h={H} title={text || 'super_sorter_pro.exe'} body="#FFFFFF" style={{scale: 0.5 + 0.5 * inP, opacity: Math.min(1, inP * 1.4)}}>
        <div style={{display: 'flex', gap: 22, padding: '8px 18px', borderBottom: `2px solid ${colors.lightLilacNew}`}}>
          {menus.map((m) => (
            <div key={m} style={{fontFamily: fonts.ui, fontWeight: 700, fontSize: 18, color: colors.darkPurple}}>{m}</div>
          ))}
          <div style={{marginLeft: 'auto', padding: '2px 12px', borderRadius: 8, background: colors.orange, fontFamily: fonts.ui, fontWeight: 800, fontSize: 16, color: '#FFFFFF'}}>PRO 29 EUR</div>
        </div>
        <div style={{display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 10, padding: 14}}>
          {buttons.map((b, i) => (
            <div key={b} style={{height: 40, borderRadius: 10, background: [colors.lightLilacNew, colors.lilacNew, colors.lilacMist][i % 3], border: `2px solid ${colors.darkPurple}33`, fontFamily: fonts.ui, fontWeight: 700, fontSize: 16, color: colors.darkPurple, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>{b}</div>
          ))}
          {Array.from({length: 6}).map((_, i) => (
            <div key={i} style={{height: 18, borderRadius: 6, background: colors.lightLilacNew}} />
          ))}
        </div>
      </Win>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        {c1 > 0 ? <path d={`M ${X + 80} ${Y + 40} L ${X + 80 + (W - 160) * c1} ${Y + 40 + (H - 60) * c1}`} stroke={colors.orange} strokeWidth={26} strokeLinecap="round" /> : null}
        {c2 > 0 ? <path d={`M ${X + W - 80} ${Y + 40} L ${X + W - 80 - (W - 160) * c2} ${Y + 40 + (H - 60) * c2}`} stroke={colors.orange} strokeWidth={26} strokeLinecap="round" /> : null}
      </svg>
    </AbsoluteFill>
  );
};

// ---------- 8. Claude chat (row 16) ----------
// A light lilac chat window with a lime bar and the chat box at the bottom. label "type,send,think,done":
// their message types into the chat box from `type`, the send arrow is pressed at `send` and it jumps up as them
// bubble on the right (dark purple). Claude answers on the left with an orange star: three thinking dots from
// `think`, then "Sorting 312 files..." with a small progress bar, then at `done` the last line with an orange tick.
// Dark option (design learning 9, 2026-11-08): a 5th number 1 in label ("0.3,1.4,1.7,3.2,1") = a clean dark
// full-screen chat screen instead of the light window, their prompt big in the middle, in our fonts.
export const ClaudeChat: React.FC<EffectProps> = ({label, text}) => {
  const {frame, fps, d, sec} = useProgress();
  const [tType, tSend, tThink, tDone, darkFlag] = nums(label, [0.3, 1.4, 1.7, 3.2, 0]);
  const dark = darkFlag === 1;
  // Colours of the two looks: light window (default) or dark full screen.
  const ink = dark ? colors.lilacMist : colors.darkPurple;
  const boxBg = dark ? '#FFFFFF14' : '#FFFFFF';
  const msg = text || 'Organize my media';
  const inP = pop(frame, 0, sec(0.4));
  const out = ease(frame, d - sec(0.3), d, easeIn);
  const typed = Math.floor(interpolate(frame, [sec(tType), sec(tSend - 0.15)], [0, msg.length], clamp));
  const press = interpolate(frame, [sec(tSend), sec(tSend + 0.06), sec(tSend + 0.14)], [0, 1, 0], clamp);
  const sent = frame >= sec(tSend);
  const jump = ease(frame, sec(tSend), sec(tSend + 0.35), bounceSettle);
  const dots = frame >= sec(tThink) && frame < sec(tThink + 0.6);
  const sorting = ease(frame, sec(tThink + 0.6), sec(tThink + 0.85));
  const bar = ease(frame, sec(tThink + 0.7), sec(tDone - 0.1), (x) => x);
  const done = pop(frame, sec(tDone), sec(tDone + 0.35));
  const X = 90;
  const Y = 255;
  const W = 900;
  const H = 400;
  const t = frame / fps;
  const body = (
    <>
        {/* their bubble */}
        <div style={{position: 'absolute', right: 26, top: 18 + (1 - jump) * 220, opacity: sent ? 1 : 0, scale: 0.7 + 0.3 * jump, transformOrigin: '100% 100%', padding: '12px 24px', borderRadius: '26px 26px 6px 26px', background: dark ? colors.lilacNew : colors.darkPurple, fontFamily: fonts.caption, fontSize: 38, color: dark ? colors.darkPurple : colors.lightLilacNew, whiteSpace: 'nowrap'}}>{msg}</div>
        {/* Claude's answer */}
        <div style={{position: 'absolute', left: 26, top: 92, right: 26, display: 'flex', gap: 16, opacity: frame >= sec(tThink) ? 1 : 0}}>
          <Spark size={44} style={{flexShrink: 0, rotate: `${t * 40}deg`}} />
          <div style={{display: 'flex', flexDirection: 'column', gap: 8, fontFamily: fonts.caption, fontSize: 36, color: ink, lineHeight: 1.1}}>
            {dots ? (
              <div style={{display: 'flex', gap: 10, paddingTop: 14}}>
                {[0, 1, 2].map((i) => (
                  <div key={i} style={{width: 16, height: 16, borderRadius: 8, background: colors.lilacNew, translate: `0 ${Math.sin(t * 10 + i) * 6}px`}} />
                ))}
              </div>
            ) : null}
            {sorting > 0 ? (
              <div style={{opacity: sorting, display: 'flex', alignItems: 'center', gap: 16}}>
                <span>Sorting 312 files...</span>
                <div style={{width: 200, height: 18, borderRadius: 9, background: boxBg, border: `3px solid ${dark ? colors.lilacNew : colors.darkPurple}`, overflow: 'hidden'}}>
                  <div style={{width: `${bar * 100}%`, height: '100%', background: colors.orange}} />
                </div>
              </div>
            ) : null}
            {done > 0 ? (
              <div style={{display: 'flex', alignItems: 'center', gap: 12, opacity: Math.min(1, done * 1.5), scale: 0.85 + 0.15 * done, transformOrigin: '0% 50%'}}>
                <span>Done. Everything is sorted into your folders.</span>
                <div style={{width: 40, height: 40, borderRadius: 20, background: colors.orange, color: '#FFFFFF', fontFamily: fonts.ui, fontWeight: 800, fontSize: 26, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0}}>✓</div>
              </div>
            ) : null}
          </div>
        </div>
        {/* chat box */}
        <div style={{position: 'absolute', left: 22, right: 22, bottom: 18, height: 70, borderRadius: 20, background: boxBg, border: `3px solid ${colors.lilacNew}`, display: 'flex', alignItems: 'center', padding: '0 20px', fontFamily: fonts.caption, fontSize: 36, color: ink}}>
          {sent ? <span style={{opacity: 0.45}}>Reply to Claude...</span> : <span>{msg.slice(0, typed)}<span style={{opacity: Math.floor(frame / 8) % 2 ? 1 : 0}}>|</span></span>}
          <div style={{marginLeft: 'auto', width: 50, height: 50, borderRadius: 14, background: colors.orange, scale: 1 - press * 0.2, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
            <svg width={26} height={26} viewBox="0 0 24 24">
              <path d="M12 20 V5 M5 11 L12 4 L19 11" stroke="#FFFFFF" strokeWidth={3.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </div>
    </>
  );
  if (dark)
    // Clean dark full screen: no window, a small "Claude" name at the top, the chat 25% bigger in the middle.
    return (
      <AbsoluteFill style={{opacity: (1 - out) * Math.min(1, inP * 1.4), background: `radial-gradient(ellipse at 50% 35%, #5a3a9c 0%, ${colors.darkPurple} 55%, #2a1752 100%)`}}>
        <div style={{position: 'absolute', left: 70, width: 812, top: 380, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 16, fontFamily: fonts.subtitle, fontSize: 52, color: colors.lilacMist}}>
          <Spark size={52} style={{rotate: `${t * 40}deg`}} />
          Claude
        </div>
        {/* 650 x 1.25 = 812 px wide from x 70: clear of the app buttons on the right (Instagram 193 px). */}
        <div style={{position: 'absolute', left: 70, top: 620, width: 650, height: 440, scale: 1.25 * (0.85 + 0.15 * inP), transformOrigin: '0% 0%'}}>{body}</div>
      </AbsoluteFill>
    );
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      <Win x={X} y={Y} w={W} h={H} title="Claude" style={{scale: 0.6 + 0.4 * inP, opacity: Math.min(1, inP * 1.4), transformOrigin: '50% 0%'}}>
        {body}
      </Win>
    </AbsoluteFill>
  );
};

// ---------- 9. Cube spin at a cut (row 17) ----------
// Like Cube Spin, but the turn starts exactly at the cut (label = seconds into the item) and the next clip only
// starts playing then, so both clips stay in time with their voice. src/trimStart = clip before the cut (from the
// start of the item), nextSrc/nextTrimStart = clip after the cut (from the cut). label "cut,turn".
export const CubeSpinCut: React.FC<EffectProps> = ({src, trimStart, nextSrc, nextTrimStart, label}) => {
  const {frame, fps, d, sec} = useProgress();
  const [cut, turn] = nums(label, [0.4, 0.55]);
  const a = interpolate(frame, [sec(cut), sec(cut + turn)], [0, -90], {...clamp, easing: inOut});
  const shrink = 1 - 0.22 * Math.sin((Math.abs(a) / 90) * Math.PI);
  const faceStyle: React.CSSProperties = {position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, backfaceVisibility: 'hidden', overflow: 'hidden', borderRadius: 120 * (1 - shrink)};
  const cutF = sec(cut);
  return (
    <AbsoluteFill style={{perspective: 2600}}>
      <Stage />
      <div style={{position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transform: `scale(${shrink}) translateZ(-540px) rotateY(${a}deg)`}}>
        <div style={{...faceStyle, transform: 'translateZ(540px)', opacity: frame < sec(cut + turn) ? 1 : 0}}>
          <Clip src={src} trimStart={trimStart} />
        </div>
        <div style={{...faceStyle, transform: 'rotateY(90deg) translateZ(540px)'}}>
          <Sequence from={cutF} durationInFrames={Math.max(1, d - cutF)} premountFor={Math.round(fps)}>
            <Clip src={nextSrc || src} trimStart={nextTrimStart} />
          </Sequence>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------- 10. Shh, a little secret (2026-11-02, Sort Me "little secret") ----------
// Our own round lilac face: it pops in, a hand rises and puts one finger on its lips, the eyes close in a wink
// and an orange "shh" puffs out beside it. label "x,y,size" = middle of the face and its width (default 300,470,300).
export const ShushSecret: React.FC<EffectProps> = ({label, text}) => {
  const {frame, fps, d, sec} = useProgress();
  const [x, y, size] = nums(label, [300, 470, 300]);
  const t = frame / fps;
  const inP = pop(frame, 0, sec(0.4));
  const out = ease(frame, d - sec(0.3), d, easeIn);
  const hand = ease(frame, sec(0.3), sec(0.7), easeOut);
  const wink = ease(frame, sec(0.7), sec(0.85));
  const shh = pop(frame, sec(0.75), sec(1.05));
  const wob = Math.sin(t * 5) * 2.5 * hand;
  const eye = (cx: number) =>
    wink < 0.5 ? (
      <ellipse cx={cx} cy={118} rx={11} ry={17 * (1 - wink * 1.6)} fill={colors.darkPurple} />
    ) : (
      <path d={`M${cx - 17} 120 Q${cx} 104 ${cx + 17} 120`} stroke={colors.darkPurple} strokeWidth={8} strokeLinecap="round" fill="none" />
    );
  const word = (text || 'shh').split('');
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      <div style={{position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size, scale: (0.2 + 0.8 * inP) * (1 - out * 0.3), opacity: Math.min(1, inP * 3), rotate: `${wob}deg`}}>
        <svg viewBox="0 0 300 300" width={size} height={size} style={{overflow: 'visible', filter: `drop-shadow(0 16px 30px ${colors.darkPurple}55)`}}>
          <circle cx={150} cy={145} r={112} fill={colors.lightLilacNew} stroke={colors.darkPurple} strokeWidth={8} />
          <path d="M88 86 Q108 74 128 84" stroke={colors.darkPurple} strokeWidth={7} strokeLinecap="round" fill="none" />
          <path d="M172 84 Q192 74 212 86" stroke={colors.darkPurple} strokeWidth={7} strokeLinecap="round" fill="none" />
          {eye(108)}
          {eye(192)}
          <ellipse cx={88} cy={168} rx={20} ry={11} fill={colors.orange} opacity={0.55} />
          <ellipse cx={212} cy={168} rx={20} ry={11} fill={colors.orange} opacity={0.55} />
          <ellipse cx={150} cy={198} rx={17} ry={12} fill={colors.darkPurple} />
          <g transform={`translate(0 ${(1 - hand) * 190})`} opacity={Math.min(1, hand * 2)}>
            {/* finger on the lips, then the fist under it */}
            <rect x={139} y={150} width={24} height={96} rx={12} fill={colors.lilacNew} stroke={colors.darkPurple} strokeWidth={7} />
            <rect x={110} y={222} width={84} height={82} rx={30} fill={colors.lilacNew} stroke={colors.darkPurple} strokeWidth={7} />
            <path d="M124 250 Q140 244 156 250 M124 274 Q140 268 156 274" stroke={colors.darkPurple} strokeWidth={5} strokeLinecap="round" fill="none" />
            <path d="M146 160 Q151 155 156 160" stroke={colors.lilacMist} strokeWidth={4} strokeLinecap="round" fill="none" />
          </g>
        </svg>
      </div>
      {/* "shh" letters puff out one after another, with three little air lines */}
      <div style={{position: 'absolute', left: x + size * 0.48, top: y - size * 0.32, display: 'flex', alignItems: 'baseline', opacity: Math.min(1, shh * 3), translate: `${Math.sin(t * 3) * 6}px 0`}}>
        {word.map((ch, i) => {
          const p = pop(frame, sec(0.75 + i * 0.09), sec(1.05 + i * 0.09));
          return (
            <span key={i} style={{display: 'inline-block', fontFamily: fonts.handwritten, fontSize: size * 0.42, color: colors.orange, ...edge(4), scale: p, rotate: `${-8 + i * 6}deg`, translate: `0 ${(1 - p) * 30}px`}}>
              {ch}
            </span>
          );
        })}
      </div>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        {[0, 1, 2].map((i) => {
          const p = ease(frame, sec(0.8 + i * 0.07), sec(1.1 + i * 0.07));
          const ax = x + size * 0.25;
          const ay = y + size * 0.12 + (i - 1) * 26;
          return <line key={i} x1={ax} y1={ay} x2={ax + 50 * p} y2={ay + (i - 1) * 14 * p} stroke={colors.lilacMist} strokeWidth={8} strokeLinecap="round" opacity={p * (0.6 + 0.4 * Math.sin(t * 8 + i))} />;
        })}
      </svg>
    </AbsoluteFill>
  );
};

// ---------- 11. Coming soon shop sign (2026-11-02, Sort Me "coming soon") ----------
// A shop door sign hanging on a string from a little nail: it drops in, swings and settles, a lime sparkle
// twinkles, and it swings away at the end. text = "small|BIG" (default "COMING|soon").
// label "x,y,width" = the nail and the sign's width (default 400,300,520).
export const ComingSoonSign: React.FC<EffectProps> = ({label, text}) => {
  const {frame, fps, d, sec} = useProgress();
  const [x, y, w] = nums(label, [400, 300, 520]);
  const h = w * 0.5;
  const [small, big] = (text || 'COMING|soon').split('|');
  const t = frame / fps;
  const drop = ease(frame, 0, sec(0.35), easeOut);
  const out = ease(frame, d - sec(0.35), d, easeIn);
  // Swing: a damped pendulum after the drop, then a push out at the end.
  const swing = 16 * Math.exp(-2.6 * Math.max(0, t - 0.3)) * Math.cos(Math.max(0, t - 0.3) * 7) + out * 35;
  const sp = pop(frame, sec(0.6), sec(0.9));
  const hang = h * 0.6;
  return (
    <AbsoluteFill style={{opacity: 1 - out}}>
      <div style={{position: 'absolute', left: x, top: y - (1 - drop) * 700 - out * 200, width: 0, height: 0, rotate: `${swing}deg`, transformOrigin: '0 0'}}>
        <svg width={w} height={hang} viewBox={`0 0 ${w} ${hang}`} style={{position: 'absolute', left: -w / 2, top: 0, overflow: 'visible'}}>
          <path d={`M${w * 0.2} ${hang} L${w / 2} 0 L${w * 0.8} ${hang}`} stroke={colors.darkPurple} strokeWidth={6} fill="none" strokeLinejoin="round" />
          <circle cx={w / 2} cy={0} r={14} fill={colors.orange} stroke={colors.darkPurple} strokeWidth={5} />
        </svg>
        <div style={{position: 'absolute', left: -w / 2, top: hang - 14, width: w, height: h, borderRadius: 34, background: colors.lilacMist, border: `7px solid ${colors.darkPurple}`, boxShadow: shadow, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', overflow: 'hidden'}}>
          <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: h * 0.16, background: colors.lime, borderBottom: `5px solid ${colors.darkPurple}`}} />
          {[0.2, 0.8].map((k) => (
            <div key={k} style={{position: 'absolute', left: w * k - 11, top: 8, width: 22, height: 22, borderRadius: 11, background: colors.darkPurple}} />
          ))}
          <div style={{marginTop: h * 0.12, fontFamily: fonts.label, fontSize: w * 0.085, letterSpacing: 4, color: colors.darkPurple}}>{(small || '').toUpperCase()}</div>
          <div style={{fontFamily: fonts.title, fontSize: w * 0.2, lineHeight: 1, color: colors.orange, ...edge(5)}}>{big}</div>
        </div>
        <div style={{position: 'absolute', left: w * 0.36, top: hang + h * 0.55, scale: sp * (0.8 + 0.2 * Math.sin(t * 9)), rotate: `${t * 90}deg`}}>
          <Sparkle size={70} color={colors.lime} />
        </div>
      </div>
    </AbsoluteFill>
  );
};
