import React from 'react';
import {AbsoluteFill, Easing, interpolate, random, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, easeOut, fonts} from '../brand';
import {clamp} from '../anim';
import {Clip, Cut, EffectProps, Lines, Sparkle, Stage, Still, Window, useFace, useProgress} from './common';
import {Media} from '../graphics/Media';

// Batch 3 (2026-10-26), made for the video "Claude can edit your videos":
// phone carousel around them, glass followers card, Claude widget, price tags, the six full-screen
// guide steps, the guide phone, sparkles and the kiss ending. All visuals are our own drawings.

const inOut = Easing.bezier(0.65, 0, 0.35, 1);
const pop = (frame: number, a: number, b: number) => interpolate(frame, [a, b], [0, 1], {...clamp, easing: bounceSettle});
const ease = (frame: number, a: number, b: number, e = easeOut) => interpolate(frame, [a, b], [0, 1], {...clamp, easing: e});

// A phone with a picture or a clip on its screen.
const Phone: React.FC<{w: number; children: React.ReactNode; style?: React.CSSProperties}> = ({w, children, style}) => {
  const h = w * 2.05;
  const pad = w * 0.035;
  return (
    <div style={{position: 'absolute', width: w, height: h, borderRadius: w * 0.15, background: colors.ink, padding: pad, boxShadow: `0 ${w * 0.08}px ${w * 0.18}px ${colors.ink}55`, ...style}}>
      <div style={{position: 'relative', width: w - 2 * pad, height: h - 2 * pad, borderRadius: w * 0.12, overflow: 'hidden', background: '#FFFFFF'}}>
        {children}
        <div style={{position: 'absolute', left: '50%', top: w * 0.04, width: w * 0.26, height: w * 0.07, translate: '-50% 0', borderRadius: w * 0.04, background: colors.ink}} />
      </div>
    </div>
  );
};
const Screen: React.FC<{src: string}> = ({src}) => <Media src={src} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover'}} />;

// Phone carousel: the screenshots ride in phones that circle around their like a
// merry-go-round. Phones at the back fade out while they pass behind them, phones at the front go over them.
// No second copy of the video, so the
// footage underneath is the main video itself.
export const PhoneCarousel: React.FC<EffectProps> = ({trimStart, face, images}) => {
  const {frame, fps, d, sec} = useProgress();
  const f = useFace(face, trimStart);
  const grow = pop(frame, 0, sec(0.6));
  const leave = ease(frame, d - sec(0.45), d, easeIn);
  const cx = 540;
  const cy = f.y + f.w * 1.2;
  const rx = 520 * grow * (1 + leave * 0.8);
  const ry = 150 * grow;
  const turn = (frame / fps) * 0.32 * Math.PI * 2 + leave * 2.2;
  const list = images.length ? images : ['', '', '', '', ''];
  const placed = list.map((img, i) => {
    const a = turn + (i / list.length) * Math.PI * 2;
    const depth = Math.sin(a); // -1 back, 1 front
    return {img, i, x: cx + rx * Math.cos(a), y: cy + ry * depth, depth, s: 0.72 + 0.28 * (depth + 1) / 2, rot: Math.cos(a) * -10};
  });
  // A phone at the back disappears while it is behind their body (within about a face width of the middle).
  const behind = (p: (typeof placed)[number]) =>
    p.depth >= 0 ? 1 : interpolate(Math.abs(p.x - f.x), [f.w * 0.55, f.w * 1.05], [0, 1], {...clamp, easing: inOut});
  const phone = (p: (typeof placed)[number]) => (
    <Phone
      key={p.i}
      w={250}
      style={{left: p.x, top: p.y, translate: '-50% -50%', scale: p.s * grow, rotate: `${p.rot}deg`, opacity: (1 - leave) * behind(p), filter: p.depth < 0 ? 'brightness(0.92)' : undefined}}
    >
      {p.img ? <Screen src={p.img} /> : <Lines n={9} />}
    </Phone>
  );
  return (
    <AbsoluteFill>
      {placed.filter((p) => p.depth < 0).sort((a, b) => a.depth - b.depth).map(phone)}
      {placed.filter((p) => p.depth >= 0).sort((a, b) => a.depth - b.depth).map(phone)}
    </AbsoluteFill>
  );
};

// Frosted glass card, used by the followers card and the Claude widget.
const glass: React.CSSProperties = {
  background: 'linear-gradient(135deg, #FFFFFF66, #FFFFFF26)',
  backdropFilter: 'blur(26px) saturate(1.5)',
  border: '3px solid #FFFFFFB0',
  boxShadow: `inset 0 3px 0 #FFFFFFCC, 0 24px 60px ${colors.ink}40`,
};

// A number that rolls from one value to the next (odometer style).
const Roll: React.FC<{from: React.ReactNode; to: React.ReactNode; p: number; size: number}> = ({from, to, p, size}) => (
  <div style={{position: 'relative', height: size * 1.1, overflow: 'hidden'}}>
    <div style={{transform: `translateY(${-p * size * 1.1}px)`}}>
      <div style={{height: size * 1.1}}>{from}</div>
      <div style={{height: size * 1.1, color: colors.sunset}}>{to}</div>
    </div>
  </div>
);

const Heart: React.FC<{size: number; color?: string; style?: React.CSSProperties}> = ({size, color = colors.bubblegum, style}) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={style}>
    <path d="M50 88 C10 60 4 30 26 18 C38 12 48 20 50 30 C52 20 62 12 74 18 C96 30 90 60 50 88Z" fill={color} />
  </svg>
);

// Glass followers card: their profile line from the screenshot as a frosted glass card;
// a "new follower" notification drops in, then the followers count rolls up by one with a heart burst.
// label = "posts|followers|following" (numbers from their screenshot), text = profile name, images[0] = avatar.
// the user the card sits BEHIND their head: their cut-out (cutout, a short clip that starts at
// trimStart seconds before this animation) is drawn over the card; the notification stays on top.
// 2026-11-03: optional 4th label number = click time in seconds ("9|137|96|0.65"): the card gets an
// orange Follow button, a mouse cursor glides in and clicks it, the button turns into "Following",
// and the count, hearts and notification follow the click. Without it the card works as before.
export const GlassFollowers: React.FC<EffectProps> = ({images, text, label, cutout, trimStart}) => {
  const {frame, d, sec} = useProgress();
  const parts = (label || '7|77|86').split('|');
  const [posts, followers, following] = parts.map(Number);
  const clickAt = parts[3] !== undefined && parts[3] !== '' ? Number(parts[3]) : NaN;
  const follow = Number.isFinite(clickAt);
  const inP = pop(frame, 0, sec(0.5));
  const out = ease(frame, d - sec(0.35), d, easeIn);
  const note = follow ? pop(frame, sec(clickAt + 0.08), sec(clickAt + 0.45)) : pop(frame, sec(1.0), sec(1.45));
  const noteOut = follow ? out : ease(frame, sec(2.3), sec(2.6), easeIn);
  const roll = follow ? ease(frame, sec(clickAt + 0.02), sec(clickAt + 0.3), inOut) : ease(frame, sec(1.5), sec(1.8), inOut);
  const burst = follow ? interpolate(frame, [sec(clickAt + 0.05), sec(clickAt + 0.75)], [0, 1], clamp) : interpolate(frame, [sec(1.75), sec(2.6)], [0, 1], clamp);
  // Follow button and cursor (card coordinates). The cursor tip lands on the button's middle.
  const cardH = follow ? 400 : 300;
  // Without a click time there is no cursor (NaN times made the card crash, found 2026-11-04 in the library preview).
  const move = follow ? ease(frame, sec(clickAt - 0.42), sec(clickAt - 0.04), inOut) : 0;
  const down = follow ? interpolate(frame, [sec(clickAt - 0.04), sec(clickAt), sec(clickAt + 0.12)], [0, 1, 0], clamp) : 0;
  const done = follow ? ease(frame, sec(clickAt), sec(clickAt + 0.18), bounceSettle) : 0;
  const cursorIn = follow ? ease(frame, sec(clickAt - 0.5), sec(clickAt - 0.35)) : 0;
  const curX = interpolate(move, [0, 1], [760, 520]);
  const curY = interpolate(move, [0, 1], [470, 300]);
  const stat = (n: React.ReactNode, word: string, hot = false) => (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'flex-start', position: 'relative'}}>
      <div style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: 64, color: colors.ink, lineHeight: 1.1}}>{n}</div>
      <div style={{fontFamily: fonts.ui, fontWeight: 600, fontSize: 32, color: `${colors.ink}CC`}}>{word}</div>
      {hot
        ? Array.from({length: 7}).map((_, i) => {
            const a = -Math.PI / 2 + (i - 3) * 0.42;
            const r = 40 + burst * 170;
            return <Heart key={i} size={44 - i * 2} style={{position: 'absolute', left: 40 + Math.cos(a) * r, top: 10 + Math.sin(a) * r, opacity: burst > 0 ? 1 - burst : 0, rotate: `${(i - 3) * 12}deg`}} />;
          })
        : null}
    </div>
  );
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: 130, top: 300 - out * 80, width: 820, height: cardH, borderRadius: 56, ...glass, opacity: 1 - out, scale: 0.6 + 0.4 * inP, display: 'flex', alignItems: 'center', gap: 40, padding: '0 46px'}}>
        <div style={{position: 'relative', width: 190, height: 190, borderRadius: 95, overflow: 'hidden', flexShrink: 0, border: '5px solid #FFFFFFDD', boxShadow: `0 8px 20px ${colors.ink}33`}}>
          {images[0] ? <Still src={images[0]} style={{width: '100%', height: '100%', borderRadius: '50%'}} /> : null}
        </div>
        <div style={{flex: 1}}>
          <div style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: 44, color: colors.ink, marginBottom: 14}}>{text || 'Dudu.exe'}</div>
          <div style={{display: 'flex', gap: 46}}>
            {stat(posts, 'posts')}
            {stat(<Roll from={followers} to={followers + 1} p={roll} size={64} />, 'followers', true)}
            {stat(following, 'following')}
          </div>
          {follow ? (
            <div style={{position: 'relative', marginTop: 22, height: 78, borderRadius: 22, scale: 1 - down * 0.06 + done * (1 - done) * 0.3}}>
              <div style={{position: 'absolute', inset: 0, borderRadius: 22, background: colors.sunset, opacity: 1 - done, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: fonts.ui, fontWeight: 800, fontSize: 38, color: colors.ink, boxShadow: `0 8px 18px ${colors.ink}33`}}>Follow</div>
              <div style={{position: 'absolute', inset: 0, borderRadius: 22, background: colors.lightLilac, border: `3px solid ${colors.ink}`, opacity: done, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, fontFamily: fonts.ui, fontWeight: 800, fontSize: 38, color: colors.ink}}>Following ✓</div>
            </div>
          ) : null}
        </div>
        {follow ? (
          <svg width={80} height={80} viewBox="0 0 100 100" style={{position: 'absolute', left: curX - 8, top: curY - 5, opacity: cursorIn, scale: 1 - down * 0.18, transformOrigin: '10% 6%', filter: `drop-shadow(0 6px 10px ${colors.ink}55)`}}>
            <path d="M10 6 L10 82 L32 62 L48 96 L62 90 L46 56 L76 56Z" fill="#FFFFFF" stroke={colors.ink} strokeWidth={6} strokeLinejoin="round" />
          </svg>
        ) : null}
      </div>
      {cutout ? <Cut src={cutout} trimStart={trimStart} /> : null}
      <div style={{position: 'absolute', left: 200, top: 170 + (1 - note) * -160 - noteOut * 160, width: 680, height: 110, borderRadius: 55, ...glass, opacity: note * (1 - noteOut), display: 'flex', alignItems: 'center', gap: 22, padding: '0 26px'}}>
        <div style={{width: 70, height: 70, borderRadius: 35, background: colors.sunset, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFFFFF', fontFamily: fonts.ui, fontWeight: 800, fontSize: 48}}>+</div>
        <div style={{fontFamily: fonts.ui, fontWeight: 700, fontSize: 36, color: colors.ink}}>
          <b>new follower</b> started following you
        </div>
      </div>
    </AbsoluteFill>
  );
};

// Generic Claude-style spark, our own drawing (not the official logo).
const Spark: React.FC<{size: number; color?: string}> = ({size, color = '#D97757'}) => (
  <svg width={size} height={size} viewBox="0 0 100 100">
    {Array.from({length: 8}).map((_, i) => (
      <rect key={i} x={46} y={8} width={8} height={42} rx={4} fill={color} transform={`rotate(${i * 45} 50 50)`} />
    ))}
  </svg>
);

// Claude widget: a glass app widget "Claude, your subscription"; on "no additional
// costs" an "extra cost" line rolls to $0 with a stamp.
export const ClaudeWidget: React.FC<EffectProps> = ({text, label}) => {
  const {frame, d, sec} = useProgress();
  const at = Number(label || 1.5);
  const inP = pop(frame, 0, sec(0.5));
  const out = ease(frame, d - sec(0.35), d, easeIn);
  const zero = ease(frame, sec(at), sec(at + 0.4), bounceSettle);
  const stamp = pop(frame, sec(at + 0.35), sec(at + 0.7));
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: 130, top: 230, width: 470, height: 470, borderRadius: 70, ...glass, scale: 0.5 + 0.5 * inP, opacity: inP * (1 - out), translate: `0 ${-out * 60}px`, padding: 44, display: 'flex', flexDirection: 'column'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 20}}>
          <div style={{width: 110, height: 110, borderRadius: 30, background: '#FFFFFFEE', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
            <Spark size={78} />
          </div>
          <div style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: 56, color: colors.ink}}>Claude</div>
        </div>
        <div style={{fontFamily: fonts.ui, fontWeight: 700, fontSize: 34, color: `${colors.ink}CC`, marginTop: 30}}>{text || 'my subscription'}</div>
        <div style={{marginTop: 'auto', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between'}}>
          <div style={{fontFamily: fonts.ui, fontWeight: 700, fontSize: 32, color: `${colors.ink}AA`}}>extra cost</div>
          <div style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: 96, color: colors.ink, lineHeight: 1}}>
            <Roll from="$$" to="$0" p={zero} size={96} />
          </div>
        </div>
      </div>
      <div style={{position: 'absolute', left: 360, top: 160, padding: '12px 26px', borderRadius: 18, border: `6px solid ${colors.sunset}`, color: colors.sunset, fontFamily: fonts.ui, fontWeight: 800, fontSize: 40, rotate: '-10deg', scale: 2 - stamp, opacity: stamp * (1 - out), background: '#FFFFFFCC'}}>
        NO EXTRA COST
      </div>
    </AbsoluteFill>
  );
};

// Two price tags pop next to them ("another tool", "the guide"). text = "tag 1|tag 2", label = seconds of tag 2.
export const PriceTags: React.FC<EffectProps> = ({text, label}) => {
  const {frame, d, sec} = useProgress();
  const [a, b] = (text || 'another tool|the guide').split('|');
  const second = Number(label || 1.4);
  const out = ease(frame, d - sec(0.3), d, easeIn);
  const tag = (t: string, p: number, style: React.CSSProperties, tilt: number) => (
    <div style={{position: 'absolute', display: 'flex', alignItems: 'center', background: '#FFFFFF', borderRadius: '18px 70px 70px 18px', padding: '18px 40px 18px 30px', boxShadow: `0 16px 40px ${colors.ink}44`, scale: p, rotate: `${tilt}deg`, opacity: 1 - out, gap: 22, ...style}}>
      <div style={{width: 26, height: 26, borderRadius: 13, border: `5px solid ${colors.ink}`}} />
      <div style={{fontFamily: fonts.ui, fontWeight: 700, fontSize: 38, color: colors.ink}}>{t}</div>
      <div style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: 52, color: colors.sunset}}>$$</div>
    </div>
  );
  return (
    <AbsoluteFill>
      {tag(a, pop(frame, 0, sec(0.4)), {left: 140, top: 300}, -6)}
      {tag(b, pop(frame, sec(second), sec(second + 0.4)), {left: 420, top: 470}, 5)}
    </AbsoluteFill>
  );
};

// ---------- The six guide steps ----------

// setup = the "One-time setup" chip next to the step number.
// still = no entrance (1b carries on from step 1).
const Headline: React.FC<{step: string; text: string; frame: number; fps: number; setup?: boolean; still?: boolean}> = ({step, text, frame, fps, setup, still}) => {
  const p = still ? 1 : pop(frame, 0, Math.round(0.45 * fps));
  return (
    <div style={{position: 'absolute', left: 130, right: 130, top: 200, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22}}>
      {step ? (
        <div style={{display: 'flex', alignItems: 'center', gap: 14, scale: p}}>
          <div style={{padding: '12px 30px', borderRadius: 999, background: colors.sunset, color: '#FFFFFF', fontFamily: fonts.ui, fontWeight: 800, fontSize: 34}}>{step}</div>
          {setup ? (
            <div style={{padding: '10px 26px', borderRadius: 999, background: '#FFFFFF', border: `3px solid ${colors.sunset}`, color: colors.sunset, fontFamily: fonts.ui, fontWeight: 800, fontSize: 30}}>One-time setup</div>
          ) : null}
        </div>
      ) : null}
      <div style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: 62, lineHeight: 1.1, color: colors.ink, textAlign: 'center', opacity: p, translate: `0 ${(1 - p) * 40}px`}}>{text}</div>
    </div>
  );
};

const Cursor: React.FC<{x: number; y: number; down: number}> = ({x, y, down}) => (
  <svg width={70} height={70} viewBox="0 0 100 100" style={{position: 'absolute', left: x, top: y, scale: 1 - down * 0.15, filter: `drop-shadow(0 6px 10px ${colors.ink}55)`}}>
    <path d="M10 6 L10 82 L32 62 L48 96 L62 90 L46 56 L76 56Z" fill="#FFFFFF" stroke={colors.ink} strokeWidth={6} strokeLinejoin="round" />
  </svg>
);

const Toggle: React.FC<{on: number}> = ({on}) => (
  <div style={{width: 110, height: 60, borderRadius: 30, background: on > 0.5 ? colors.sunset : colors.lightLilac, position: 'relative'}}>
    <div style={{position: 'absolute', top: 6, left: 6 + on * 50, width: 48, height: 48, borderRadius: 24, background: '#FFFFFF', boxShadow: `0 3px 8px ${colors.ink}33`}} />
  </div>
);

const Chip: React.FC<{text: string; style?: React.CSSProperties; tone?: 'ink' | 'sunset' | 'white'}> = ({text, style, tone = 'white'}) => (
  <div
    style={{
      position: 'absolute',
      padding: '16px 30px',
      borderRadius: 999,
      fontFamily: fonts.ui,
      fontWeight: 800,
      fontSize: 38,
      whiteSpace: 'nowrap',
      color: tone === 'white' ? colors.ink : '#FFFFFF',
      background: tone === 'white' ? '#FFFFFF' : tone === 'ink' ? colors.ink : colors.sunset,
      boxShadow: `0 12px 30px ${colors.ink}33`,
      ...style,
    }}
  >
    {text}
  </div>
);

// Mixed caption look for the little phone in step 6 (bold sans + italic serif).
const MiniCaption: React.FC<{words: string[]; shown: number}> = ({words, shown}) => (
  <div style={{display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'baseline', gap: 10, padding: '0 24px'}}>
    {words.map((w, i) => (
      <span
        key={i}
        style={{
          opacity: i < shown ? 1 : 0,
          fontFamily: i % 2 ? fonts.serifItalic : fonts.caption,
          fontStyle: i % 2 ? 'italic' : 'normal',
          fontWeight: i % 2 ? 400 : 800,
          fontSize: i % 2 ? 58 : 40,
          color: colors.veryLightLilac,
          textShadow: `0 4px 12px ${colors.ink}99`,
        }}
      >
        {w}
      </span>
    ))}
  </div>
);

// Remotion-style mark: our own drawing of
// a rounded blue play shape with two lighter layers behind it, not the official logo file.
const RemotionMark: React.FC<{size: number}> = ({size}) => (
  <svg width={size} height={size} viewBox="0 0 100 100">
    {[['#BFE0FF', 0], ['#6BB6FF', 9], ['#0B84F3', 18]].map(([c, dx]) => (
      <path key={String(c)} d="M22 14 C22 6 30 2 37 6 L84 38 C90 42 90 52 84 56 L37 88 C30 92 22 88 22 80 Z" fill={String(c)} transform={`translate(${Number(dx) - 12} 3) scale(0.95)`} />
    ))}
  </svg>
);

const scenes: Record<string, {step: string; title: string}> = {
  title: {step: '', title: ''},
  '1': {step: 'STEP 1 / 6', title: 'Add the Remotion plugin'},
  '1b': {step: 'STEP 1 / 6', title: 'Open a cloud project'},
  '2': {step: 'STEP 2 / 6', title: 'Pick your colours, fonts + caption style'},
  '3': {step: 'STEP 3 / 6', title: 'Set up your video editor + its rules'},
  '4': {step: 'STEP 4 / 6', title: 'Build the graphics you want to reuse'},
  '5': {step: 'STEP 5 / 6', title: 'Transcribe every word with its timing'},
  '6': {step: 'STEP 6 / 6', title: 'Word-by-word captions + graphics'},
};

// One full-screen guide step. label = 'title' or '1'..'6'; text = a new headline (optional).
// The title step opens with their video shrinking into a window and sliding away; step 6 ends with the
// card zooming out so their video is seen again ("and voilà").
export const GuideStep: React.FC<EffectProps> = ({src, trimStart, label, text, images}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames: d} = useVideoConfig();
  const sec = (s: number) => Math.round(s * fps);
  const key = label || '1';
  const sc = scenes[key] ?? scenes['1'];
  // 1b carries on from step 1 (same title and window), so it does not slide in again.
  const slide = key === 'title' || key === '1b' ? 0 : interpolate(frame, [0, sec(0.35)], [1080, 0], {...clamp, easing: easeOut});
  const last = key === '6' ? ease(frame, d - sec(0.45), d, easeIn) : 0;
  const body = (() => {
    if (key === 'title') {
      const t = pop(frame, sec(0.4), sec(0.8));
      return (
        <>
          <div style={{position: 'absolute', left: 0, right: 0, top: 640, textAlign: 'center', scale: t, opacity: t}}>
            <div style={{fontFamily: fonts.title, fontSize: 150, color: colors.sunset, lineHeight: 1, whiteSpace: 'nowrap'}}>6 steps</div>
            <div style={{fontFamily: fonts.handwritten, fontSize: 104, color: colors.ink, marginTop: 10, lineHeight: 1}}>with your Claude subscription</div>
          </div>
        </>
      );
    }
    if (key === '1') {
      const cx = interpolate(frame, [sec(0.8), sec(1.8), sec(2.2), sec(2.6)], [820, 260, 260, 870], {...clamp, easing: inOut});
      const cy = interpolate(frame, [sec(0.8), sec(1.8), sec(2.2), sec(2.6)], [1100, 780, 780, 700], {...clamp, easing: inOut});
      const click1 = interpolate(frame, [sec(1.9), sec(2.0), sec(2.1)], [0, 1, 0], clamp);
      const panel = pop(frame, sec(2.0), sec(2.35));
      const on = ease(frame, sec(2.7), sec(2.95));
      const done = pop(frame, sec(3.05), sec(3.4));
      return (
        <>
          <Window title="Claude" width={840} height={640} style={{left: 120, top: 540}}>
            <div style={{display: 'flex', height: 582}}>
              <div style={{width: 230, background: colors.veryLightLilac, padding: 22, display: 'flex', flexDirection: 'column', gap: 18}}>
                <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
                  <Spark size={44} />
                  <div style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: 30, color: colors.ink}}>Claude</div>
                </div>
                <div style={{marginTop: 40, padding: '12px 16px', borderRadius: 14, background: click1 > 0 || panel > 0.5 ? colors.lightLilac : '#FFFFFF', fontFamily: fonts.ui, fontWeight: 700, fontSize: 28, color: colors.ink}}>Plugins</div>
                <div style={{padding: '12px 16px', fontFamily: fonts.ui, fontWeight: 600, fontSize: 28, color: `${colors.ink}AA`}}>Projects</div>
              </div>
              <div style={{flex: 1, position: 'relative'}}>
                <div style={{position: 'absolute', left: 30, right: 30, top: 40, padding: 28, borderRadius: 22, border: `3px solid ${colors.lightLilac}`, display: 'flex', alignItems: 'center', gap: 22, scale: panel, opacity: panel}}>
                  <div style={{width: 80, height: 80, borderRadius: 20, background: '#FFFFFF', border: `2px solid ${colors.lightLilac}`, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
                    <RemotionMark size={64} />
                  </div>
                  <div style={{flex: 1}}>
                    <div style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: 36, color: colors.ink}}>Remotion</div>
                    <div style={{fontFamily: fonts.ui, fontWeight: 600, fontSize: 24, color: `${colors.ink}99`}}>make videos with code</div>
                  </div>
                  <Toggle on={on} />
                </div>
                <div style={{position: 'absolute', left: 30, right: 30, bottom: 60, textAlign: 'center', fontFamily: fonts.ui, fontWeight: 800, fontSize: 34, color: colors.sunset, opacity: done, scale: 0.8 + 0.2 * done}}>Plugin added ✓</div>
              </div>
            </div>
          </Window>
          <Cursor x={cx} y={cy} down={click1} />
        </>
      );
    }
    if (key === '1b') {
      // Step 1, second half:
      // a New project window, the name is typed, Create is clicked. Our own approximation of the screen.
      const name = 'My video editor';
      // the user "animation is off, text is not fitting the text box": the window stays put, the
      // modal glides up (no bounce), the name fits inside its box, then Create is clicked.
      const modal = ease(frame, 0, sec(0.22));
      const typed = Math.floor(interpolate(frame, [sec(0.2), sec(0.62)], [0, name.length], clamp));
      const click = interpolate(frame, [sec(0.78), sec(0.84), sec(0.9)], [0, 1, 0], clamp);
      const ready = ease(frame, sec(0.86), sec(1.0));
      const cx = interpolate(frame, [0, sec(0.7)], [870, 830], {...clamp, easing: inOut});
      const cy = interpolate(frame, [0, sec(0.7)], [700, 1010], {...clamp, easing: inOut});
      return (
        <>
          <Window title="Claude" width={840} height={640} style={{left: 120, top: 540}}>
            <div style={{display: 'flex', height: 582}}>
              <div style={{width: 230, background: colors.veryLightLilac, padding: 22, display: 'flex', flexDirection: 'column', gap: 18}}>
                <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
                  <Spark size={44} />
                  <div style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: 30, color: colors.ink}}>Claude</div>
                </div>
                <div style={{marginTop: 40, padding: '12px 16px', fontFamily: fonts.ui, fontWeight: 600, fontSize: 28, color: `${colors.ink}AA`}}>Plugins</div>
                <div style={{padding: '12px 16px', borderRadius: 14, background: colors.lightLilac, fontFamily: fonts.ui, fontWeight: 700, fontSize: 28, color: colors.ink}}>Projects</div>
              </div>
              <div style={{flex: 1, position: 'relative', background: `${colors.ink}10`}}>
                <div style={{position: 'absolute', left: 30, right: 30, top: 60, padding: 30, borderRadius: 24, background: '#FFFFFF', boxShadow: `0 16px 40px ${colors.ink}33`, opacity: modal, translate: `0px ${(1 - modal) * 60}px`}}>
                  <div style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: 36, color: colors.ink}}>New project</div>
                  <div style={{fontFamily: fonts.ui, fontWeight: 600, fontSize: 22, color: `${colors.ink}99`, marginTop: 22}}>Project name</div>
                  <div style={{marginTop: 8, padding: '14px 18px', borderRadius: 14, border: `3px solid ${colors.lilac}`, fontFamily: fonts.ui, fontWeight: 700, fontSize: 28, lineHeight: 1, color: colors.ink, height: 64, boxSizing: 'border-box', display: 'flex', alignItems: 'center', whiteSpace: 'nowrap', overflow: 'hidden'}}>
                    {name.slice(0, typed)}
                    <span style={{opacity: typed < name.length ? 1 : 0}}>|</span>
                  </div>
                  <div style={{display: 'flex', alignItems: 'center', gap: 12, marginTop: 22}}>
                    <div style={{padding: '8px 16px', borderRadius: 999, background: colors.veryLightLilac, border: `2px solid ${colors.lightLilac}`, fontFamily: fonts.ui, fontWeight: 700, fontSize: 22, color: colors.ink}}>☁ Cloud</div>
                    <div style={{padding: '8px 16px', borderRadius: 999, background: colors.veryLightLilac, border: `2px solid ${colors.lightLilac}`, fontFamily: fonts.ui, fontWeight: 700, fontSize: 22, color: colors.ink, display: 'flex', alignItems: 'center', gap: 6}}>
                      <RemotionMark size={26} /> Remotion
                    </div>
                  </div>
                  <div style={{marginTop: 28, marginLeft: 'auto', width: 260, height: 74, borderRadius: 37, background: ready > 0.5 ? colors.sunset : colors.ink, color: '#FFFFFF', fontFamily: fonts.ui, fontWeight: 800, fontSize: 28, display: 'flex', alignItems: 'center', justifyContent: 'center', scale: 1 - click * 0.06}}>
                    {ready > 0.5 ? 'Ready ✓' : 'Create project'}
                  </div>
                </div>
              </div>
            </div>
          </Window>
          <Cursor x={cx} y={cy} down={click} />
        </>
      );
    }
    if (key === '2') {
      const typed = Math.floor(interpolate(frame, [sec(0.4), sec(2.4)], [0, 1], clamp) * 44);
      const ask = 'Help me pick my colours, fonts and captions';
      const sw = [colors.lilac, colors.sunset, colors.bubblegum, colors.ink];
      const font = pop(frame, sec(3.1), sec(3.5));
      const cap = pop(frame, sec(3.6), sec(4.0));
      return (
        <>
          <div style={{position: 'absolute', right: 130, top: 520, maxWidth: 700, padding: '24px 32px', borderRadius: '36px 36px 8px 36px', background: colors.ink, color: '#FFFFFF', fontFamily: fonts.ui, fontWeight: 700, fontSize: 38, lineHeight: 1.25}}>
            {ask.slice(0, typed)}
            <span style={{opacity: typed < ask.length ? 1 : 0}}>|</span>
          </div>
          {sw.map((c, i) => {
            const p = pop(frame, sec(2.6 + i * 0.12), sec(3.0 + i * 0.12));
            return <div key={c} style={{position: 'absolute', left: 150 + i * 200, top: 740 - (1 - p) * 300, width: 170, height: 170, borderRadius: 40, background: c, opacity: p, boxShadow: `0 14px 30px ${colors.ink}33`, rotate: `${(i - 1.5) * 4}deg`}} />;
          })}
          <div style={{position: 'absolute', left: 150, top: 960, width: 330, height: 220, borderRadius: 34, background: '#FFFFFF', boxShadow: `0 14px 30px ${colors.ink}33`, display: 'flex', alignItems: 'baseline', justifyContent: 'center', paddingTop: 40, gap: 8, transform: `perspective(800px) rotateY(${(1 - font) * 90}deg)`}}>
            <span style={{fontFamily: fonts.title, fontSize: 120, color: colors.ink}}>A</span>
            <span style={{fontFamily: fonts.serifItalic, fontStyle: 'italic', fontSize: 130, color: colors.sunset}}>a</span>
          </div>
          <div style={{position: 'absolute', left: 520, top: 960, width: 410, height: 220, borderRadius: 34, background: colors.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', scale: cap, opacity: cap}}>
            <MiniCaption words={['your', 'captions', 'look']} shown={3} />
          </div>
        </>
      );
    }
    if (key === '3') {
      const tracks = [colors.lilac, colors.sunset, colors.lightLilac, colors.bubblegum];
      const rule1 = pop(frame, sec(5.3), sec(5.7));
      const rule2 = pop(frame, sec(6.5), sec(6.9));
      const dim = ease(frame, sec(4.4), sec(4.8));
      return (
        <>
          <Window title="My video editor" width={840} height={500} style={{left: 120, top: 520, opacity: 1 - dim * 0.75, scale: 1 - dim * 0.1}}>
            <div style={{display: 'flex', gap: 20, padding: 24}}>
              <div style={{width: 180, height: 300, borderRadius: 20, background: colors.ink, opacity: pop(frame, sec(0.6), sec(1.0))}} />
              <div style={{flex: 1, display: 'flex', flexDirection: 'column', gap: 18, paddingTop: 20}}>
                {tracks.map((c, i) => {
                  const w = ease(frame, sec(1.2 + i * 0.35), sec(1.9 + i * 0.35));
                  return <div key={i} style={{height: 46, width: `${(40 + random(`t${i}`) * 55) * w}%`, marginLeft: `${random(`o${i}`) * 20}%`, borderRadius: 14, background: c}} />;
                })}
              </div>
            </div>
          </Window>
          <div style={{position: 'absolute', left: 860, top: 470, width: 130, height: 130, borderRadius: 34, background: '#FFFFFF', boxShadow: `0 12px 28px ${colors.ink}33`, display: 'flex', alignItems: 'center', justifyContent: 'center', scale: pop(frame, sec(0.3), sec(0.7)) * (1 - dim * 0.3), opacity: 1 - dim * 0.75}}>
            <RemotionMark size={96} />
          </div>
          <Chip text="THE RULES" tone="ink" style={{left: 400, top: 540, scale: pop(frame, sec(4.4), sec(4.8))}} />
          <div style={{position: 'absolute', left: 140, top: 680, width: 380, height: 500, borderRadius: 40, background: '#FFFFFF', boxShadow: `0 20px 40px ${colors.ink}33`, scale: rule1, opacity: rule1, display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 40}}>
            <svg width={200} height={236} viewBox="0 0 220 260">
              <ellipse cx="110" cy="120" rx="80" ry="100" fill={colors.veryLightPink} stroke={colors.ink} strokeWidth="6" />
              <text x="110" y="135" textAnchor="middle" fontFamily="Poppins" fontWeight="800" fontSize="40" fill={colors.ink}>TEXT</text>
              <path d="M30 40 L190 200 M190 40 L30 200" stroke={colors.sunset} strokeWidth="14" strokeLinecap="round" />
            </svg>
            <div style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: 34, color: colors.ink, textAlign: 'center', marginTop: 30}}>no text on<br />your face</div>
          </div>
          <div style={{position: 'absolute', left: 560, top: 680, width: 380, height: 500, borderRadius: 40, background: '#FFFFFF', boxShadow: `0 20px 40px ${colors.ink}33`, scale: rule2, opacity: rule2, display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 30}}>
            <div style={{position: 'relative', width: 140, height: 250, borderRadius: 26, border: `6px solid ${colors.ink}`, overflow: 'hidden'}}>
              <div style={{position: 'absolute', right: 0, top: 110, width: 42, bottom: 0, background: `repeating-linear-gradient(45deg, ${colors.sunset}, ${colors.sunset} 6px, transparent 6px, transparent 14px)`}} />
              <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 60, background: `repeating-linear-gradient(45deg, ${colors.sunset}, ${colors.sunset} 6px, transparent 6px, transparent 14px)`}} />
            </div>
            <div style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: 34, color: colors.ink, textAlign: 'center', marginTop: 34}}>nothing on the<br />app buttons</div>
          </div>
        </>
      );
    }
    if (key === '4') {
      const save = ease(frame, sec(7.3), sec(8.0), easeIn);
      const folder = pop(frame, sec(6.9), sec(7.3));
      const label4 = pop(frame, sec(8.0), sec(8.4));
      const build = ease(frame, sec(5.0), sec(7.0), (t) => t);
      const kinds = ['bars', 'ring', 'pill', 'spark', 'phone', 'dots', 'wave', 'heart', 'num'];
      return (
        <>
          {kinds.map((k, i) => {
            const p = pop(frame, sec(1.6 + i * 0.22), sec(2.0 + i * 0.22));
            const gx = 150 + (i % 3) * 270;
            const gy = 540 + Math.floor(i / 3) * 225;
            const x = gx + (540 - 110 - gx) * save;
            const y = gy + (1000 - gy) * save;
            const t = frame / fps + i;
            return (
              <div key={k} style={{position: 'absolute', left: x, top: y, width: 230, height: 200, borderRadius: 34, background: '#FFFFFF', boxShadow: `0 12px 26px ${colors.ink}2E`, scale: p * (1 - save * 0.7), opacity: 1 - save * 0.9, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden'}}>
                {k === 'bars' ? <div style={{display: 'flex', alignItems: 'flex-end', gap: 12, height: 120}}>{[0, 1, 2].map((b) => <div key={b} style={{width: 34, height: 40 + 70 * (0.5 + 0.5 * Math.sin(t * 3 + b)), borderRadius: 10, background: [colors.lilac, colors.sunset, colors.bubblegum][b]}} />)}</div> : null}
                {k === 'ring' ? <div style={{width: 120, height: 120, borderRadius: 60, border: `14px solid ${colors.lightLilac}`, borderTopColor: colors.sunset, rotate: `${t * 200}deg`}} /> : null}
                {k === 'pill' ? <div style={{padding: '14px 26px', borderRadius: 999, background: colors.sunset, color: '#FFF', fontFamily: fonts.ui, fontWeight: 800, fontSize: 34, scale: 1 + 0.08 * Math.sin(t * 5)}}>WOW</div> : null}
                {k === 'spark' ? <div style={{rotate: `${t * 90}deg`}}><Sparkle size={120} /></div> : null}
                {k === 'phone' ? <div style={{width: 80, height: 150, borderRadius: 18, background: colors.ink, translate: `0 ${Math.sin(t * 3) * 10}px`}} /> : null}
                {k === 'dots' ? <div style={{display: 'flex', gap: 14}}>{[0, 1, 2].map((b) => <div key={b} style={{width: 34, height: 34, borderRadius: 17, background: colors.lilac, translate: `0 ${Math.sin(t * 5 + b) * 18}px`}} />)}</div> : null}
                {k === 'wave' ? <svg width={170} height={100}><path d={`M0 50 ${Array.from({length: 18}).map((_, s) => `L${s * 10} ${50 + Math.sin(t * 4 + s * 0.6) * 30}`).join(' ')}`} stroke={colors.sunset} strokeWidth={8} fill="none" strokeLinecap="round" /></svg> : null}
                {k === 'heart' ? <Heart size={120} style={{scale: 1 + 0.1 * Math.sin(t * 6)}} /> : null}
                {k === 'num' ? <div style={{fontFamily: fonts.title, fontSize: 110, color: colors.ink}}>{Math.floor((t * 7) % 100)}</div> : null}
              </div>
            );
          })}
          <div style={{position: 'absolute', left: 150, right: 150, top: 1215, height: 20, borderRadius: 10, background: colors.lightLilac, opacity: (1 - folder) * pop(frame, sec(4.8), sec(5.1))}}>
            <div style={{width: `${build * 100}%`, height: 20, borderRadius: 10, background: colors.lilac}} />
          </div>
          <div style={{position: 'absolute', left: 340, top: 900, width: 400, height: 280, scale: folder, opacity: folder}}>
            <div style={{position: 'absolute', left: 0, top: 0, width: 170, height: 70, borderRadius: '24px 24px 0 0', background: colors.lilac}} />
            <div style={{position: 'absolute', left: 0, top: 46, width: 400, height: 234, borderRadius: '0 30px 30px 30px', background: colors.lilac, boxShadow: `0 16px 34px ${colors.ink}33`}} />
          </div>
          <Chip text="saved for next time ✓" tone="sunset" style={{left: 280, top: 810, scale: label4, opacity: label4}} />
        </>
      );
    }
    if (key === '5') {
      const drop = pop(frame, sec(0.8), sec(1.3));
      const wave = ease(frame, sec(1.6), sec(2.6));
      const words: [string, string][] = [['0.24', 'Did'], ['0.40', 'you'], ['0.56', 'also'], ['0.88', 'fall']];
      const w1 = pop(frame, sec(6.2), sec(6.6));
      const w2 = pop(frame, sec(6.6), sec(7.0));
      const merge = ease(frame, sec(7.4), sec(7.9), inOut);
      const res = pop(frame, sec(7.8), sec(8.2));
      return (
        <>
          <Window title="Claude" width={840} height={560} style={{left: 120, top: 520}}>
            <div style={{position: 'relative', height: 500}}>
              <div style={{position: 'absolute', right: 30, top: 30 - (1 - drop) * 300, opacity: drop, width: 330, height: 120, borderRadius: 22, background: colors.ink, display: 'flex', alignItems: 'center', gap: 18, padding: '0 22px'}}>
                <div style={{width: 0, height: 0, borderTop: '20px solid transparent', borderBottom: '20px solid transparent', borderLeft: `32px solid ${colors.sunset}`}} />
                <div style={{fontFamily: fonts.ui, fontWeight: 700, fontSize: 30, color: '#FFFFFF'}}>my_video.mov</div>
              </div>
              <div style={{position: 'absolute', left: 30, right: 30, top: 190, height: 110, display: 'flex', alignItems: 'center', gap: 6}}>
                {Array.from({length: 60}).map((_, i) => (
                  <div key={i} style={{flex: 1, height: `${(15 + 85 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.4))) * (i / 60 < wave ? 1 : 0)}%`, borderRadius: 4, background: colors.lilac}} />
                ))}
              </div>
              <div style={{position: 'absolute', left: 30, top: 330, display: 'flex', flexWrap: 'wrap', gap: 14, width: 780}}>
                {words.map(([t, w], i) => {
                  const p = pop(frame, sec(2.8 + i * 0.4), sec(3.1 + i * 0.4));
                  return (
                    <div key={i} style={{padding: '10px 18px', borderRadius: 16, background: colors.veryLightLilac, border: `3px solid ${colors.lightLilac}`, scale: p, opacity: p, fontFamily: fonts.ui}}>
                      <span style={{fontWeight: 600, fontSize: 24, color: colors.sunset}}>{t}s </span>
                      <span style={{fontWeight: 800, fontSize: 34, color: colors.ink}}>{w}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </Window>
          <Chip text="Whisper" tone="ink" style={{left: 140 + merge * 160, top: 1100, scale: w1 * (1 - merge * 0.4), opacity: 1 - merge}} />
          <Chip text="Parakeet" tone="ink" style={{left: 640 - merge * 160, top: 1100, scale: w2 * (1 - merge * 0.4), opacity: 1 - merge}} />
          <Chip text="words + timings ✓" tone="sunset" style={{left: 330, top: 1100, scale: res, opacity: res}} />
        </>
      );
    }
    // step 6: a phone with captions popping in word by word + markers dropping on a timeline
    const words = ['captions', 'pop', 'in', 'word', 'by', 'word'];
    const shown = Math.floor(interpolate(frame, [sec(2.4), sec(4.0)], [0, words.length], clamp));
    const marks = [0.15, 0.42, 0.7];
    return (
      <>
        <Phone w={310} style={{left: 150, top: 520}}>
          <div style={{position: 'absolute', inset: 0, background: `linear-gradient(${colors.lightLilac}, ${colors.lilac})`}} />
          <div style={{position: 'absolute', left: '50%', top: 150, width: 150, height: 150, borderRadius: 75, translate: '-50% 0', background: colors.veryLightPink}} />
          <div style={{position: 'absolute', left: 0, right: 0, top: 360}}>
            <MiniCaption words={words} shown={shown} />
          </div>
        </Phone>
        <div style={{position: 'absolute', left: 520, top: 640, width: 420, height: 420, borderRadius: 30, background: '#FFFFFF', boxShadow: `0 16px 34px ${colors.ink}2E`, padding: 26}}>
          {[colors.lilac, colors.lightLilac, colors.sunset].map((c, i) => (
            <div key={i} style={{height: 40, marginTop: i ? 22 : 90, borderRadius: 12, background: c, width: `${90 - i * 15}%`}} />
          ))}
          {marks.map((m, i) => {
            const p = pop(frame, sec(4.4 + i * 0.25), sec(4.75 + i * 0.25));
            return (
              <div key={i} style={{position: 'absolute', left: 26 + m * 340, top: 20 + (1 - p) * -60, opacity: p}}>
                <Sparkle size={52} />
              </div>
            );
          })}
          <div style={{position: 'absolute', left: 26, top: 330, fontFamily: fonts.ui, fontWeight: 700, fontSize: 28, color: `${colors.ink}AA`}}>graphics go here</div>
        </div>
      </>
    );
  })();
  // The title screen opens as a growing circle over their video (no copy of the video, so no lag in the editor).
  const wipe = key === 'title' ? interpolate(frame, [0, sec(0.45)], [0, 1200], {...clamp, easing: inOut}) : 0;
  return (
    <AbsoluteFill style={{scale: 1 - last * 0.7, opacity: 1 - last, borderRadius: last * 80, overflow: 'hidden', clipPath: key === 'title' ? `circle(${wipe}px at 50% 45%)` : undefined}}>
      <Stage />
      <div style={{position: 'absolute', inset: 0, translate: `${slide}px 0`}}>
        {key !== 'title' ? <Headline step={sc.step} text={text || sc.title} frame={frame} fps={fps} setup={['1', '1b', '2', '3', '4'].includes(key)} still={key === '1b'} /> : null}
        {body}
      </div>
    </AbsoluteFill>
  );
};

// Guide phone: their video stays, a phone floats in on the left and plays the guide
// screen recording (nextSrc, already sped up).
export const GuidePhone: React.FC<EffectProps> = ({nextSrc, nextTrimStart, text}) => {
  const {frame, fps, d, sec} = useProgress();
  const inP = pop(frame, 0, sec(0.55));
  const out = ease(frame, d - sec(0.4), d, easeIn);
  const t = frame / fps;
  return (
    <AbsoluteFill>
      <Phone w={290} style={{left: 60 - (1 - inP) * 600 - out * 600, top: 600, rotate: `${-6 + Math.sin(t * 1.3) * 1.5}deg`, translate: `0 ${Math.sin(t * 1.7) * 10}px`}}>
        {nextSrc ? <Media src={nextSrc} trimStart={nextTrimStart} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover'}} /> : <Lines n={12} />}
      </Phone>
      {text ? <Chip text={text} tone="sunset" style={{left: 130, top: 470, scale: pop(frame, sec(0.3), sec(0.7)) * (1 - out)}} /> : null}
    </AbsoluteFill>
  );
};

// Sparkles that twinkle around their face ("beautiful video").
export const SparkleBurst: React.FC<EffectProps> = ({face, trimStart}) => {
  const {frame, d, sec} = useProgress();
  const f = useFace(face, trimStart);
  const out = ease(frame, d - sec(0.3), d, easeIn);
  return (
    <AbsoluteFill>
      {Array.from({length: 9}).map((_, i) => {
        const a = (i / 9) * Math.PI * 2 + 0.3;
        const r = f.w * (0.75 + random(`r${i}`) * 0.35);
        const p = pop(frame, sec(i * 0.07), sec(0.35 + i * 0.07));
        const tw = 0.75 + 0.25 * Math.sin(frame / 3 + i * 2);
        return (
          <div key={i} style={{position: 'absolute', left: f.x + Math.cos(a) * r, top: f.y + Math.sin(a) * r * 1.1, translate: '-50% -50%', scale: p * tw * (1 - out), rotate: `${frame * 2 + i * 30}deg`}}>
            <Sparkle size={40 + random(`s${i}`) * 50} color={i % 3 === 0 ? colors.veryLightLilac : i % 3 === 1 ? colors.sunset : colors.lightLilac} />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// Lipstick kiss marks + floating hearts for "bisous bisous".
// label = "x1,y1,x2,y2" (top left of the two kiss marks), empty = the first layout.
export const KissOut: React.FC<EffectProps> = ({label}) => {
  const {frame, fps, sec} = useProgress();
  // label "x1,y1,x2,y2" places the two kisses. Optional (2026-11-15, GTA6 video): ",heart left x,hearts width,heart
  // start y,second kiss at (s)" keeps the floating hearts on one side (default 160, 760, 1300, 0.55).
  const [ax, ay, bx, by, hx = 160, hw = 760, hy = 1300, second = 0.55] = (label || '110,170,700,250').split(',').map(Number);
  const lips = (x: number, y: number, at: number, rot: number) => {
    const p = pop(frame, sec(at), sec(at + 0.3));
    return (
      <svg width={260} height={170} viewBox="0 0 260 170" style={{position: 'absolute', left: x, top: y, scale: 1.6 - p * 0.6, opacity: p, rotate: `${rot}deg`}}>
        <path d="M10 80 C50 20 100 10 130 40 C160 10 210 20 250 80 C200 90 160 80 130 88 C100 80 60 90 10 80Z" fill={colors.bubblegum} />
        <path d="M10 80 C60 100 100 160 130 160 C160 160 200 100 250 80 C200 96 160 92 130 96 C100 92 60 96 10 80Z" fill={colors.bubblegum} />
        <path d="M30 82 C80 88 180 88 230 82" stroke="#FFFFFF88" strokeWidth="5" fill="none" />
      </svg>
    );
  };
  return (
    <AbsoluteFill>
      {lips(ax, ay, 0.05, -14)}
      {lips(bx, by, second, 12)}
      {Array.from({length: 8}).map((_, i) => {
        const t = frame / fps - i * 0.12;
        if (t < 0) return null;
        return <Heart key={i} size={50 + (i % 3) * 16} color={i % 2 ? colors.bubblegum : colors.sunset} style={{position: 'absolute', left: hx + ((i * 113) % Math.max(1, hw)), top: hy - t * 520, opacity: Math.max(0, 1 - t * 0.7), rotate: `${Math.sin(t * 4 + i) * 15}deg`}} />;
      })}
    </AbsoluteFill>
  );
};

// A real angel halo: a glowing golden ring floating
// just above their head, gently bobbing, with a few twinkles. Follows their face, no cut-out needed.
// the user "make it follow my head better". With one point per frame (their head traced from
// the cut-out) the halo follows each frame exactly instead of the smoothed face average.
const exactFace = (face: EffectProps['face'], t: number) => {
  if (face.length < 2 || face[1][0] - face[0][0] > 0.05) return null;
  const i = Math.max(0, Math.min(face.length - 2, face.findIndex((p) => p[0] > t) - 1));
  const [a, b] = [face[i], face[i + 1]];
  const k = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0])));
  return {x: a[1] + (b[1] - a[1]) * k, y: a[2] + (b[2] - a[2]) * k, w: a[3] + (b[3] - a[3]) * k};
};

export const AngelHalo: React.FC<EffectProps> = ({face, trimStart}) => {
  const {frame, fps, d, sec} = useProgress();
  const avg = useFace(face, trimStart);
  const f = exactFace(face, trimStart + frame / fps) ?? avg;
  const inP = pop(frame, 0, sec(0.45));
  const out = ease(frame, d - sec(0.3), d, easeIn);
  const w = f.w * 1.05;
  const h = w * 0.3;
  const bob = Math.sin(frame / 7) * 8;
  const cy = f.y - f.w * 0.98 + bob - (1 - inP) * 160;
  const glow = 0.8 + 0.2 * Math.sin(frame / 5);
  return (
    <AbsoluteFill style={{opacity: Math.min(1, inP * 1.5) * (1 - out)}}>
      <svg width={w + 120} height={h + 120} viewBox={`${-60} ${-60} ${w + 120} ${h + 120}`} style={{position: 'absolute', left: f.x - w / 2 - 60, top: cy - h / 2 - 60, rotate: '-5deg', overflow: 'visible', filter: `drop-shadow(0 0 ${18 * glow}px #FFD95AE6) drop-shadow(0 0 ${44 * glow}px #FFC53D99)`}}>
        <defs>
          <linearGradient id="haloGold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFF6C8" />
            <stop offset="0.45" stopColor="#FFD54A" />
            <stop offset="1" stopColor="#E9A21E" />
          </linearGradient>
        </defs>
        <ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} fill="none" stroke="url(#haloGold)" strokeWidth={w * 0.075} />
        <ellipse cx={w / 2} cy={h / 2 - w * 0.012} rx={w / 2 - w * 0.01} ry={h / 2 - w * 0.012} fill="none" stroke="#FFFBEA" strokeOpacity={0.85} strokeWidth={w * 0.014} />
      </svg>
      {Array.from({length: 5}).map((_, i) => {
        const a = (i / 5) * Math.PI * 2 + frame / 40;
        const tw = Math.max(0, Math.sin(frame / 4 + i * 1.7));
        return (
          <div key={i} style={{position: 'absolute', left: f.x + Math.cos(a) * w * 0.62, top: cy + Math.sin(a) * h * 0.9, translate: '-50% -50%', scale: tw * inP}}>
            <Sparkle size={26 + (i % 2) * 16} color={i % 2 ? '#FFF6C8' : '#FFD54A'} />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// A short example from another video playing inside a phone next to them (the user "a very short
// example of the animation we had made for the voice cloning video (inside a smartphone)").
// nextSrc = the example clip, label = "left" to put the phone on the left side.
export const PhoneExample: React.FC<EffectProps> = ({nextSrc, nextTrimStart, label}) => {
  const {frame, d, sec} = useProgress();
  const left = label === 'left';
  const w = 330;
  const inP = pop(frame, 0, sec(0.4));
  const out = ease(frame, d - sec(0.25), d, easeIn);
  const tilt = (left ? -6 : 6) + Math.sin(frame / 18) * 1.5;
  return (
    <AbsoluteFill>
      <Phone w={w} style={{left: left ? 70 : 1080 - 70 - w, top: 560 + Math.sin(frame / 14) * 8, rotate: `${tilt}deg`, scale: inP * (1 - out), opacity: 1 - out, transformOrigin: '50% 100%'}}>
        {nextSrc ? <Media src={nextSrc} trimStart={nextTrimStart} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover'}} /> : null}
      </Phone>
    </AbsoluteFill>
  );
};

// Their screen recording of the way to the guide (Instagram link in bio, then "Guide (PDF)" under project 04)
// in a card next to them, with arrows on where to tap. nextSrc = the recording, sped
// up to end with "no comments needed on my video" once the PDF is open (v02: taps at 0.57 s and 1.99 s).
// Tap points are fractions of the recording's width and height.
const githubTaps = [
  {from: 0, tap: 0.57, x: 0.27, y: 0.614, label: 'Link in bio'},
  {from: 1.25, tap: 1.99, x: 0.235, y: 0.928, label: 'PDF guide'},
];
export const GithubGuide: React.FC<EffectProps> = ({nextSrc, nextTrimStart}) => {
  const {frame, fps, d, sec} = useProgress();
  const t = frame / fps;
  const W = 440;
  const H = Math.round((W * 1594) / 1206);
  const inP = ease(frame, 0, sec(0.3), easeOut);
  const out = ease(frame, d - sec(0.25), d, easeIn);
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: 40 - (1 - inP) * 600 - out * 600, top: 540, width: W, height: H, rotate: `${-3 + Math.sin(t * 1.3)}deg`}}>
        <div style={{position: 'absolute', inset: 0, borderRadius: 34, overflow: 'hidden', background: '#FFFFFF', border: `8px solid ${colors.ink}`, boxShadow: `0 30px 60px ${colors.ink}55`}}>
          {nextSrc ? <Media src={nextSrc} trimStart={nextTrimStart} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover'}} /> : <Lines n={12} />}
        </div>
        {githubTaps.map((g) => {
          const show = ease(frame, sec(g.from), sec(g.from + 0.25)) * (1 - ease(frame, sec(g.tap + 0.15), sec(g.tap + 0.35)));
          if (show <= 0) return null;
          const tx = g.x * W;
          const ty = g.y * H;
          const ring = (t - g.from) % 0.8;
          const nudge = Math.sin(t * 9) * 6;
          return (
            <React.Fragment key={g.label}>
              <div style={{position: 'absolute', left: tx, top: ty, width: 70, height: 70, translate: '-50% -50%', borderRadius: 999, border: `6px solid ${colors.sunset}`, scale: 0.6 + ring, opacity: show * (1 - ring / 0.8)}} />
              <svg width={170} height={110} viewBox="0 0 170 110" style={{position: 'absolute', left: tx + 30 + nudge, top: ty - 100 + nudge * 0.5, opacity: show, overflow: 'visible'}}>
                <path d="M160 10 C 120 10, 60 20, 18 92" fill="none" stroke={colors.sunset} strokeWidth={12} strokeLinecap="round" />
                <path d="M6 64 L18 98 L48 80" fill="none" stroke={colors.sunset} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <div style={{position: 'absolute', left: tx + 150, top: ty - 140, padding: '12px 24px', borderRadius: 999, background: colors.sunset, color: '#FFFFFF', fontFamily: fonts.ui, fontWeight: 800, fontSize: 34, whiteSpace: 'nowrap', opacity: show, scale: 0.85 + 0.15 * show, boxShadow: `0 10px 24px ${colors.ink}44`}}>
                {g.label}
              </div>
            </React.Fragment>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
