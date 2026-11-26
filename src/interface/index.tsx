import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {clamp} from '../anim';
import {colors, easeIn, fonts, hardShadow, outline} from '../brand';
import {backOut, clamp01, roxbyte, smooth, stepper, wrap} from '../galleries/kit';

// Dudu interface pieces (2026-11-11, the builder; the user "can you also redo and include the option wheel,
// the preloader, the magic transform"). Our own versions of three jobs from library section 4.14 (a picker, a
// loading screen, a "before becomes after" piece), written from scratch in the brand look: flat sticker windows
// with a lime title bar, dark purple outlines, hard shadows, light lilac background, moves that click with a bounce.
// No code and no look taken from React Bits, so these may be shown publicly.
//
// They sit in the motion animation slot (type motionAnim, kind = one of interfaceKinds).
// Options (the item's "options" field, as JSON) and text, per animation:
//   optionRoller   text = the options, separated by | ; options: pick (a name or a number from 1: the roller spins
//                  and stops there with a tick; without it, it clicks through the options for ever), title, speed
//   loadingScreen  text = the two words "Loading | Ready"; options: style ("blocks", "ring" or "tube"), title, speed
//   magicMachine   text = the names of the three results; options: label (the word on the machine), speed

export const interfaceKinds = ['optionRoller', 'loadingScreen', 'magicMachine'] as const;
export type InterfaceKind = (typeof interfaceKinds)[number];
export const isInterface = (kind: string): kind is InterfaceKind => (interfaceKinds as readonly string[]).includes(kind);

type ICtx = {
  t: number; // seconds since the item started
  ts: number; // the same, times the "speed" option
  d: number; // the item's length in seconds
  labels: string[];
  opts: Record<string, unknown>;
};
type Def = {render: (c: ICtx) => React.ReactNode; labels: string[]};

const ink = colors.darkPurple;
const BAR = 64; // height of a window's title bar
const sparklePath = 'M50 0 C55 35 65 45 100 50 C65 55 55 65 50 100 C45 65 35 55 0 50 C35 45 45 35 50 0Z';
const str = (v: unknown, fallback: string) => (typeof v === 'string' && v.trim() ? v.trim() : fallback);

const Spark: React.FC<{size: number; fill: string; rot?: number; x?: number; y?: number; s?: number}> = ({size, fill, rot = 0, x = 0, y = 0, s = 1}) => (
  <svg width={size} height={size} viewBox="-8 -8 116 116" style={{position: 'absolute', left: x - size / 2, top: y - size / 2, transform: `rotate(${rot}deg) scale(${Math.max(0.001, s)})`, overflow: 'visible'}}>
    <path d={sparklePath} fill={fill} stroke={ink} strokeWidth={7} strokeLinejoin="round" />
  </svg>
);

// A round sticker with a tick: pops in when something is chosen or finished.
const Tick: React.FC<{x: number; y: number; s: number; size?: number}> = ({x, y, s, size = 120}) => (
  <div style={{position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: '50%', boxSizing: 'border-box', background: colors.lime, border: `${outline}px solid ${ink}`, boxShadow: `${hardShadow - 2}px ${hardShadow - 2}px 0 ${ink}`, transform: `scale(${Math.max(0.001, s)}) rotate(${12 * s}deg)`, opacity: s > 0.02 ? 1 : 0}}>
    <svg viewBox="0 0 100 100" style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}}>
      <path d="M26 53 L44 70 L76 32" fill="none" stroke={ink} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </div>
);

// The retro window: lime title bar with three small squares and a name, white body. Centred on the point it is placed at.
const Win: React.FC<{w: number; h: number; title: string; hot?: boolean; body?: string; children?: React.ReactNode}> = ({w, h, title, hot = false, body = '#FFFFFF', children}) => (
  <div style={{position: 'absolute', left: -w / 2, top: -h / 2, width: w, height: h, boxSizing: 'border-box', overflow: 'hidden', borderRadius: 22, border: `${outline}px solid ${ink}`, boxShadow: `${hardShadow + 2}px ${hardShadow + 2}px 0 ${hot ? colors.orange : ink}`, background: body}}>
    <div style={{position: 'absolute', left: 0, top: 0, right: 0, height: BAR, background: colors.lime, borderBottom: `${outline}px solid ${ink}`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 10, padding: '0 18px'}}>
      {[colors.orange, '#FFFFFF', '#FFFFFF'].map((f, j) => (
        <div key={j} style={{width: 20, height: 20, background: f, border: `3px solid ${ink}`, boxSizing: 'border-box', flex: 'none'}} />
      ))}
      <div style={{marginLeft: 10, fontFamily: fonts.label, fontSize: 30, color: ink, textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden'}}>{roxbyte(title)}</div>
    </div>
    <div style={{position: 'absolute', left: 0, right: 0, top: BAR, bottom: 0, overflow: 'hidden'}}>{children}</div>
  </div>
);

// ---------- 1 Option Roller ----------
// A window with a paper roll of option stickers. It clicks from one option to the next; the one in the middle
// turns orange between two arrows. With the option "pick" it spins like a prize wheel, slows down, stops on that
// option and a tick sticker pops on.
const renderOptionRoller = (c: ICtx) => {
  const W = 700;
  const H = 880;
  const ROW = 150;
  const base = c.labels;
  const m = Math.ceil(8 / base.length) * base.length; // enough rows to fill the roll, also with two options
  const raw = c.opts.pick;
  let pick = -1;
  if (typeof raw === 'number' && Number.isFinite(raw)) pick = wrap(Math.round(raw) - 1, base.length);
  else if (typeof raw === 'string') pick = base.findIndex((l) => l.toLowerCase() === raw.trim().toLowerCase());
  const born = backOut((c.t - 0.05) / 0.45);
  let pos = 0;
  let done = 0;
  if (pick >= 0) {
    const spin = Math.min(2.4, Math.max(1.2, c.d * 0.5));
    const u = clamp01((c.ts - 0.45) / spin);
    const since = c.ts - 0.45 - spin;
    // slows down to the pick, then rocks back a little as it catches
    pos = (m * 2 + pick) * (1 - Math.pow(1 - u, 3)) + (since > 0 ? 0.16 * Math.sin(Math.PI * clamp01(since / 0.3)) * (1 - clamp01(since / 0.3)) : 0);
    done = since > 0.15 ? backOut((since - 0.15) / 0.4) : 0;
  } else {
    pos = stepper(Math.max(0, c.ts - 0.5), 1.0);
  }
  const nudge = Math.abs(pos - Math.round(pos)); // 0 when an option sits in the middle, 0.5 between two
  const rows: React.ReactNode[] = [];
  for (let j = 0; j < m; j++) {
    const k = wrap(j - pos + m / 2, m) - m / 2;
    if (Math.abs(k) > 3.3) continue;
    const near = clamp01(1 - Math.abs(k));
    const on = near > 0.5;
    const label = roxbyte(base[j % base.length]);
    rows.push(
      <div key={j} style={{position: 'absolute', left: '50%', top: '50%', zIndex: on ? 2 : 1, opacity: 1 - Math.min(0.72, Math.max(0, Math.abs(k) - 0.5) * 0.32), transform: `translate(0px, ${k * ROW}px) scale(${0.84 + 0.2 * near + (on ? 0.05 * done * Math.sin(Math.PI * clamp01(done)) : 0)})`}}>
        <div style={{position: 'absolute', left: -235, top: -56, width: 470, height: 112, boxSizing: 'border-box', borderRadius: 999, background: on ? colors.orange : '#FFFFFF', border: `${outline}px solid ${ink}`, boxShadow: `${hardShadow - 2}px ${hardShadow - 2}px 0 ${ink}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: fonts.label, fontSize: Math.min(58, Math.floor(400 / (Math.max(1, label.length) * 0.62))), color: ink, textTransform: 'uppercase', whiteSpace: 'nowrap'}}>{label}</div>
      </div>,
    );
  }
  const arrow = (side: 1 | -1) => (
    <svg width={44} height={56} viewBox="0 0 44 56" style={{position: 'absolute', left: '50%', top: '50%', marginLeft: side * (292 + nudge * 26) - 22, marginTop: -28, transform: `scaleX(${-side})`, zIndex: 3, opacity: side === 1 && done > 0.02 ? 0 : 1}}>
      <path d="M6 6 L38 28 L6 50Z" fill={ink} stroke={ink} strokeWidth={6} strokeLinejoin="round" />
    </svg>
  );
  return (
    <div style={{position: 'absolute', left: 540, top: 900, transform: `scale(${Math.max(0.001, born)})`}}>
      <Win w={W} h={H} title={str(c.opts.title, 'Pick one')} hot={done > 0.3}>
        {rows}
        {arrow(-1)}
        {arrow(1)}
        <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 150, background: 'linear-gradient(#FFFFFF, #FFFFFF00)', zIndex: 4}} />
        <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 150, background: 'linear-gradient(#FFFFFF00, #FFFFFF)', zIndex: 4}} />
      </Win>
      <Tick x={284} y={BAR / 2} s={done} size={100} />
    </div>
  );
};

// ---------- 2 Loading Screen ----------
// A loading window that counts to 100 the way real ones do (fast start, a short stall, then the rest), in three
// styles: blocks (ten squares fill one by one), ring (squares light up round the number) or tube (a tube fills
// with lilac and a sparkle rides the front). At 100 the word changes to "Ready", a tick pops on.
const renderLoadingScreen = (c: ICtx) => {
  const style = c.opts.style === 'ring' || c.opts.style === 'tube' ? c.opts.style : 'blocks';
  const W = 700;
  const H = style === 'ring' ? 760 : 620;
  const fill = Math.max(1.2, Math.min(3.2, c.d - 1.5));
  const u = clamp01((c.ts - 0.5) / fill);
  const p = u < 0.55 ? 0.66 * smooth(u / 0.55) : u < 0.7 ? 0.66 + 0.02 * ((u - 0.55) / 0.15) : 0.68 + 0.32 * smooth((u - 0.7) / 0.3);
  const pct = Math.round(p * 100);
  const since = c.ts - 0.5 - fill;
  const done = since > 0 ? backOut(since / 0.4) : 0;
  const word = roxbyte(since > 0 ? (c.labels[1] ?? 'Ready') : c.labels[0]);
  const born = backOut((c.t - 0.05) / 0.45);
  const dots = since > 0 ? 0 : Math.floor(c.ts * 3) % 4;
  const number = (size: number) => (
    <div style={{display: 'flex', alignItems: 'baseline', justifyContent: 'center', color: ink, lineHeight: 1}}>
      <span style={{fontFamily: fonts.title, fontSize: size}}>{pct}</span>
      <span style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: size * 0.4, marginLeft: 10}}>%</span>
    </div>
  );
  const wordRow = (
    <div style={{display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, height: 60, fontFamily: fonts.label, fontSize: 46, color: ink, textTransform: 'uppercase', whiteSpace: 'nowrap'}}>
      <span>{word}</span>
      {since > 0 ? null : [0, 1, 2].map((j) => <div key={j} style={{width: 14, height: 14, background: ink, opacity: j < dots ? 1 : 0.15}} />)}
    </div>
  );
  let inner: React.ReactNode;
  if (style === 'ring') {
    const n = 12;
    const R = 210;
    inner = (
      <>
        <div style={{position: 'absolute', left: '50%', top: 290}}>
          {Array.from({length: n}, (_, i) => {
            const f = clamp01(p * n - i);
            const a = (i / n) * 2 * Math.PI;
            const lead = since <= 0 && i === Math.min(n - 1, Math.floor(p * n - 0.001)) && p > 0;
            return <div key={i} style={{position: 'absolute', left: Math.sin(a) * R - 28, top: -Math.cos(a) * R - 28, width: 56, height: 56, boxSizing: 'border-box', border: `${outline}px solid ${ink}`, background: f > 0 ? (lead ? colors.orange : colors.lime) : '#FFFFFF', transform: `rotate(${(i / n) * 360}deg) scale(${f > 0 ? 0.7 + 0.3 * backOut(f) : 0.7})`}} />;
          })}
        </div>
        <div style={{position: 'absolute', left: 0, right: 0, top: 232}}>{number(118)}</div>
        <div style={{position: 'absolute', left: 0, right: 0, top: 578}}>{wordRow}</div>
      </>
    );
  } else {
    const BW = 580;
    inner = (
      <>
        <div style={{position: 'absolute', left: 0, right: 0, top: 54}}>{number(190)}</div>
        {style === 'tube' ? (
          <div style={{position: 'absolute', left: '50%', top: 290, marginLeft: -BW / 2, width: BW, height: 100}}>
            <div style={{position: 'absolute', inset: 0, boxSizing: 'border-box', borderRadius: 999, border: `${outline}px solid ${ink}`, background: '#FFFFFF', boxShadow: `${hardShadow - 2}px ${hardShadow - 2}px 0 ${ink}`, overflow: 'hidden'}}>
              <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: `${p * 100}%`, background: colors.lilacNew, borderRight: p > 0.01 && p < 0.995 ? `${outline}px solid ${ink}` : undefined, boxSizing: 'border-box'}} />
            </div>
            <Spark size={84} fill={since > 0 ? colors.lime : colors.orange} x={20 + p * (BW - 40)} y={50} rot={c.ts * 200} s={since > 0 ? 1 + 0.25 * Math.sin(Math.PI * clamp01(since / 0.4)) : 1} />
          </div>
        ) : (
          <div style={{position: 'absolute', left: '50%', top: 290, marginLeft: -BW / 2, width: BW, height: 100, display: 'flex', justifyContent: 'space-between'}}>
            {Array.from({length: 10}, (_, i) => {
              const f = clamp01(p * 10 - i);
              const lead = since <= 0 && i === Math.min(9, Math.floor(p * 10 - 0.001)) && p > 0;
              const hop = since > 0 ? -16 * Math.sin(Math.PI * clamp01((since - i * 0.04) / 0.3)) : 0;
              return <div key={i} style={{width: 48, height: 100, boxSizing: 'border-box', border: `${outline}px solid ${ink}`, background: f > 0 ? (lead ? colors.orange : colors.lime) : '#FFFFFF', transform: `translateY(${hop}px) scale(${f > 0 ? 0.6 + 0.4 * backOut(f) : 1})`}} />;
            })}
          </div>
        )}
        <div style={{position: 'absolute', left: 0, right: 0, top: 430}}>{wordRow}</div>
      </>
    );
  }
  return (
    <div style={{position: 'absolute', left: 540, top: 900, transform: `scale(${Math.max(0.001, born)})`}}>
      <Win w={W} h={H} title={str(c.opts.title, 'Loading')} hot={done > 0.3}>{inner}</Win>
      <Tick x={W / 2 - 30} y={-H / 2 + 20} s={done} size={130} />
    </div>
  );
};

// ---------- 3 Magic Machine ----------
// Plain white pages drop into a small machine one by one; it shakes, sparkles pop, and each page comes out below
// as a colourful result card (a chart, a picture, a checklist). The three results line up as a fan.
const ResultArt: React.FC<{i: number}> = ({i}) => {
  const bg = [colors.lime, colors.lilacNew, colors.orange][i % 3];
  return (
    <svg viewBox="0 0 220 210" style={{position: 'absolute', left: 0, top: 0, width: '100%', height: 210, display: 'block'}}>
      <rect width={220} height={210} fill={bg} />
      {i % 3 === 0 ? (
        <>
          {[[34, 120, 60], [86, 84, 96], [138, 46, 134]].map(([x, y, h], j) => (
            <rect key={j} x={x} y={y} width={40} height={h} fill={j === 2 ? colors.orange : '#FFFFFF'} stroke={ink} strokeWidth={4} />
          ))}
          <path d="M22 182 H198" stroke={ink} strokeWidth={5} strokeLinecap="round" />
        </>
      ) : null}
      {i % 3 === 1 ? (
        <>
          <circle cx={148} cy={74} r={38} fill={colors.orange} stroke={ink} strokeWidth={4} />
          <path d="M-10 150 C30 118 70 178 110 150 S190 118 230 150 V220 H-10Z" fill="#FFFFFF" stroke={ink} strokeWidth={4} />
        </>
      ) : null}
      {i % 3 === 2
        ? [0, 1, 2].map((j) => (
            <React.Fragment key={j}>
              <rect x={28} y={34 + j * 54} width={34} height={34} fill={colors.lime} stroke={ink} strokeWidth={4} />
              <path d={`M35 ${51 + j * 54} L43 ${59 + j * 54} L56 ${43 + j * 54}`} fill="none" stroke={ink} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
              <rect x={78} y={42 + j * 54} width={j === 1 ? 86 : 112} height={18} rx={9} fill="#FFFFFF" stroke={ink} strokeWidth={4} />
            </React.Fragment>
          ))
        : null}
    </svg>
  );
};

const renderMagicMachine = (c: ICtx) => {
  const n = 3;
  const beat = 0.9;
  const start = 0.4;
  const MY = -230; // the machine's centre, measured from the middle of the frame
  const MW = 540;
  const MH = 360;
  const outX = [-246, 0, 246];
  const outRot = [-5, 0, 5];
  const outY = 300;
  const born = backOut((c.t - 0.05) / 0.45);
  const end = start + (n - 1) * beat + 1.0;
  const hop = -22 * Math.sin(Math.PI * clamp01((c.ts - end) / 0.4));
  let work = 0; // 0 to 1 while the machine is busy with a page
  let finished = 0;
  const tau = (i: number) => c.ts - start - i * beat;
  for (let i = 0; i < n; i++) {
    const x = tau(i);
    if (x > 0.38 && x < 0.8) work = Math.sin(Math.PI * ((x - 0.38) / 0.42));
    if (x > 0.6) finished = i + 1;
  }
  const spin = c.ts * 90 + work * 200;
  return (
    <div style={{position: 'absolute', left: 540, top: 960}}>
      {/* the pages going in (drawn first: they pass behind the funnel and the machine) */}
      {Array.from({length: n}, (_, i) => {
        const x = tau(i);
        if (x <= 0 || x > 0.6) return null;
        const f = Math.pow(clamp01(x / 0.45), 2);
        const side = i % 2 ? 1 : -1;
        return (
          <div key={`in${i}`} style={{position: 'absolute', transform: `translate(${side * 70 * (1 - f)}px, ${MY - 820 + f * 820}px) rotate(${side * 14 * (1 - f)}deg)`}}>
            <div style={{position: 'absolute', left: -100, top: -125, width: 200, height: 250, boxSizing: 'border-box', borderRadius: 10, background: '#FFFFFF', border: `${outline}px solid ${ink}`, boxShadow: `${hardShadow - 2}px ${hardShadow - 2}px 0 ${ink}`}}>
              {[0, 1, 2, 3, 4].map((j) => (
                <div key={j} style={{position: 'absolute', left: 24, top: 34 + j * 38, width: j === 4 ? 84 : 144, height: 14, borderRadius: 7, background: colors.lightLilacNew}} />
              ))}
            </div>
          </div>
        );
      })}
      {/* the results coming out (also behind the machine until they slide below it) */}
      {Array.from({length: n}, (_, i) => {
        const x = tau(i) - 0.55;
        if (x <= 0) return null;
        const f = backOut(x / 0.5);
        const g = smooth(x / 0.5);
        const label = roxbyte(c.labels[i % c.labels.length]);
        return (
          <div key={`out${i}`} style={{position: 'absolute', zIndex: 1, transform: `translate(${outX[i] * g}px, ${MY + 20 + (outY - MY - 20) * f + hop}px) rotate(${outRot[i] * g}deg)`}}>
            <div style={{position: 'absolute', left: -110, top: -135, width: 220, height: 270, boxSizing: 'border-box', overflow: 'hidden', borderRadius: 14, background: '#FFFFFF', border: `${outline}px solid ${ink}`, boxShadow: `${hardShadow}px ${hardShadow}px 0 ${ink}`}}>
              <ResultArt i={i} />
              <div style={{position: 'absolute', left: 0, right: 0, top: 206, bottom: 0, borderTop: `${outline}px solid ${ink}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: fonts.label, fontSize: Math.min(30, Math.floor(190 / (Math.max(1, label.length) * 0.62))), color: ink, textTransform: 'uppercase', whiteSpace: 'nowrap'}}>{label}</div>
            </div>
          </div>
        );
      })}
      {/* the machine */}
      <div style={{position: 'absolute', zIndex: 2, transform: `translate(0px, ${MY}px) scale(${Math.max(0.001, born)}) rotate(${work * 1.6 * Math.sin(c.ts * 42)}deg) scale(${1 + work * 0.05}, ${1 - work * 0.06})`}}>
        {/* funnel on top */}
        <div style={{position: 'absolute', left: -170, top: -MH / 2 - 54, width: 340, height: 70, boxSizing: 'border-box', borderRadius: '18px 18px 0 0', background: colors.lilacNew, border: `${outline}px solid ${ink}`}}>
          <div style={{position: 'absolute', left: 34, right: 34, top: 16, height: 14, borderRadius: 7, background: ink}} />
        </div>
        {/* chute below */}
        <div style={{position: 'absolute', left: -150, top: MH / 2 - 8, width: 300, height: 34, boxSizing: 'border-box', borderRadius: '0 0 14px 14px', background: colors.lilacNew, border: `${outline}px solid ${ink}`, boxShadow: `${hardShadow}px ${hardShadow}px 0 ${ink}`}} />
        <Win w={MW} h={MH} title={str(c.opts.label, 'Magic')} body={colors.lilacMist}>
          {/* three lamps: one lights up for every finished result */}
          <div style={{position: 'absolute', left: 44, top: 62, display: 'flex', flexDirection: 'column', gap: 22}}>
            {[0, 1, 2].map((j) => (
              <div key={j} style={{width: 40, height: 40, boxSizing: 'border-box', border: `${outline}px solid ${ink}`, background: j < finished ? colors.lime : '#FFFFFF'}} />
            ))}
          </div>
          {/* the lens with the sparkle that spins faster while it works */}
          <div style={{position: 'absolute', left: '50%', top: 148, marginLeft: -105, marginTop: -105, width: 210, height: 210, borderRadius: '50%', boxSizing: 'border-box', background: '#FFFFFF', border: `${outline}px solid ${ink}`, boxShadow: `${hardShadow - 2}px ${hardShadow - 2}px 0 ${ink}`}}>
            <Spark size={130} fill={colors.orange} x={101} y={101} rot={spin} s={1 + work * 0.2} />
          </div>
          {/* a small gauge that jumps while it works */}
          <div style={{position: 'absolute', right: 40, top: 62, width: 46, height: 164, boxSizing: 'border-box', border: `${outline}px solid ${ink}`, background: '#FFFFFF'}}>
            <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: `${18 + work * 74}%`, background: colors.lilacNew, borderTop: `${outline}px solid ${ink}`, boxSizing: 'border-box'}} />
          </div>
        </Win>
        {/* sparkles that pop around the machine while it works */}
        {[[-330, -150, 70, colors.lime], [335, -90, 54, colors.orange], [-315, 120, 48, colors.orange], [330, 150, 64, colors.lime]].map(([x, y, size, fill], j) => (
          <Spark key={j} size={size as number} fill={fill as string} x={x as number} y={y as number} rot={j * 20 + work * 60} s={work * (j % 2 ? 0.9 : 1.1)} />
        ))}
      </div>
    </div>
  );
};

const defs: Record<InterfaceKind, Def> = {
  optionRoller: {render: renderOptionRoller, labels: ['Write', 'Design', 'Code', 'Plan', 'Research', 'Edit']},
  loadingScreen: {render: renderLoadingScreen, labels: ['Loading', 'Ready']},
  magicMachine: {render: renderMagicMachine, labels: ['Chart', 'Picture', 'Plan']},
};

const parse = (s: string): Record<string, unknown> => {
  if (!s.trim()) return {};
  try {
    const v = JSON.parse(s);
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
};

export const InterfacePiece: React.FC<{kind: InterfaceKind; text: string; transparent: boolean; options: string; y: number; scale: number; demoLabel: string}> = ({kind, text, transparent, options, y, scale, demoLabel}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const def = defs[kind];
  const opts = parse(options);
  const t = frame / fps;
  const speed = typeof opts.speed === 'number' && opts.speed > 0 ? opts.speed : 1;
  const out = interpolate(frame, [durationInFrames - fps * 0.3, durationInFrames], [0, 1], {...clamp, easing: easeIn});
  const labels = text.split(/[|\n]/).map((s) => s.trim()).filter(Boolean);
  const c: ICtx = {t, ts: t * speed, d: durationInFrames / fps, labels: labels.length ? labels : def.labels, opts};
  return (
    <AbsoluteFill style={{background: transparent ? 'transparent' : `radial-gradient(ellipse at 50% 40%, #FFFFFF, ${colors.lilacMist} 70%)`}}>
      <AbsoluteFill style={{transform: `translateY(${y - 960}px) scale(${scale * (1 - out * 0.12)})`, opacity: 1 - out}}>{def.render(c)}</AbsoluteFill>
      {demoLabel ? (
        <div style={{position: 'absolute', left: 60, top: 150, padding: '12px 28px', borderRadius: 999, background: '#FFFFFF', fontFamily: fonts.ui, fontWeight: 700, fontSize: 34, color: ink, boxShadow: `0 8px 24px ${ink}22`}}>{demoLabel}</div>
      ) : null}
    </AbsoluteFill>
  );
};
