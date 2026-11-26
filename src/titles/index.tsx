import React from 'react';
import {AbsoluteFill, continueRender, delayRender, interpolate, random, useCurrentFrame, useVideoConfig} from 'remotion';
import {clamp} from '../anim';
import {colors, easeIn, fonts, hardShadow, outline} from '../brand';

// Dudu animated titles (2026-11-11, the builder; the user "get some of the animated titles redone and added to
// the reel library (take a good selection of 10)"). Our own set of 10 titles for the jobs of the React Bits rows in
// library section 1.3, written from scratch in the brand look: sticker letters (white or lime, dark purple outline,
// hard shadow), retro windows, flat tiles, moves that land with a bounce. No code and no look taken from React Bits,
// so these may be shown publicly.
//
// They sit in the motion animation slot (type motionAnim, kind = one of titleKinds).
// Text: the title; a bar | or a new line starts the next line (for wordSwap: the fixed words, then the words that
// swap).
// Options (the item's "options" field, as JSON):
//   speed   1 = normal, 2 = twice as fast
//   label   the small name in the window bar (flipBoard)

export const titleKinds = [
  'flipBoard', 'pixelDecode', 'slotReels', 'dominoLetters', 'wordSwap',
  'spotlightTitle', 'echoStack', 'letterTiles', 'tapeTicker', 'outlineDraw',
] as const;
export type TitleKind = (typeof titleKinds)[number];
export const isDuduTitle = (kind: string): kind is TitleKind => (titleKinds as readonly string[]).includes(kind);

type TCtx = {
  t: number; // seconds since the item started
  ts: number; // the same, times the "speed" option
  lines: string[];
  label: string; // "label" option, or ''
  uid: string;
};
type Def = {text: string[]; render: (c: TCtx) => React.ReactNode};

const ink = colors.darkPurple;
const W = 840; // safe width (1080 minus 120 px each side)
const sparklePath = 'M50 0 C55 35 65 45 100 50 C65 55 55 65 50 100 C45 65 35 55 0 50 C35 45 45 35 50 0Z';
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const rnd = (s: string | number) => random(`dudu-title-${s}`);
const glyph = (s: string | number) => GLYPHS[Math.floor(rnd(s) * GLYPHS.length)];
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};
const outCubic = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
// goes a little too far, then settles (the brand's bounce)
const backOut = (x: number, s = 1.70158) => {
  const c = clamp01(x);
  return 1 + (s + 1) * Math.pow(c - 1, 3) + s * Math.pow(c - 1, 2);
};
// Silkscreen has no . _ - : ! ? characters: they become spaces.
const roxbyte = (s: string) => s.replace(/[._\-:!?]/g, ' ').replace(/\s+/g, ' ').trim();

// Real text widths, measured with the loaded fonts (falls back to a rough guess outside a browser).
let pen: CanvasRenderingContext2D | null | undefined;
const measure = (text: string, family: string, size: number) => {
  if (pen === undefined) pen = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
  if (!pen) return text.length * size * 0.62;
  pen.font = `${size}px ${family}`;
  return pen.measureText(text).width;
};
const fit = (lines: string[], family: string, max: number, width = W) => {
  const widest = Math.max(1, ...lines.map((l) => measure(l, family, 100)));
  return Math.min(max, Math.floor((width / widest) * 100));
};
// The widths are only right once the brand fonts are in: wait for them (at most 1.5 s), then draw again.
const fontsIn = () => ['"Fredoka"', 'Silkscreen', '"Poppins"'].every((f) => measure('Dudu 123', `${f}, monospace`, 100) !== measure('Dudu 123', 'monospace', 100));
const useBrandFonts = () => {
  const [, setReady] = React.useState(false);
  const [handle] = React.useState(() => delayRender('Dudu titles: waiting for the brand fonts'));
  React.useEffect(() => {
    let tries = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = () => {
      if (fontsIn() || tries++ > 30) {
        setReady(true);
        continueRender(handle);
        return;
      }
      timer = setTimeout(check, 50);
    };
    check();
    return () => {
      if (timer) clearTimeout(timer);
      continueRender(handle);
    };
  }, [handle]);
};

// Sticker letters: light fill, dark purple outline, hard shadow. Reads on the lilac background and over a video.
const sticker = (size: number, fill: string = '#FFFFFF', shadow: string | null = ink): React.CSSProperties => {
  const sh = Math.max(4, Math.round(size * 0.055));
  return {
    fontFamily: fonts.title, fontSize: size, lineHeight: 1.08, color: fill, whiteSpace: 'pre',
    WebkitTextStroke: `${Math.max(6, Math.round(size * 0.085))}px ${ink}`, paintOrder: 'stroke fill',
    textShadow: shadow ? `${sh}px ${sh}px 0 ${shadow}` : undefined,
  };
};
const SparkleMark: React.FC<{size: number; fill?: string; style?: React.CSSProperties}> = ({size, fill = colors.orange, style}) => (
  <svg width={size} height={size} viewBox="-8 -8 116 116" style={{flex: 'none', ...style}}>
    <path d={sparklePath} fill={fill} stroke={ink} strokeWidth={8} strokeLinejoin="round" />
  </svg>
);
// A retro window: lime bar with three squares and a small name, the content below.
const Win: React.FC<{c: TCtx; width: number; label: string; body?: string; children: React.ReactNode}> = ({c, width, label, body = '#FFFFFF', children}) => (
  <div style={{width, boxSizing: 'border-box', border: `${outline}px solid ${ink}`, borderRadius: 18, overflow: 'hidden', background: body, boxShadow: `${hardShadow}px ${hardShadow}px 0 ${ink}`, transform: `scale(${Math.max(0.001, backOut(c.t / 0.4))})`}}>
    <div style={{height: 56, background: colors.lime, borderBottom: `${outline}px solid ${ink}`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 9, padding: '0 16px'}}>
      {[colors.orange, '#FFFFFF', '#FFFFFF'].map((f, j) => (
        <div key={j} style={{width: 18, height: 18, background: f, border: `3px solid ${ink}`, boxSizing: 'border-box', flex: 'none'}} />
      ))}
      <div style={{marginLeft: 10, fontFamily: fonts.label, fontSize: 28, color: ink, textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden'}}>{roxbyte(label)}</div>
    </div>
    {children}
  </div>
);
const column: React.CSSProperties = {display: 'flex', flexDirection: 'column', alignItems: 'center'};
// The place of every letter that is not a space, counted through all lines (for "one after the other").
const orderOf = (rows: string[]) => {
  let n = 0;
  const at = rows.map((row) => [...row].map((ch) => (ch === ' ' ? -1 : n++)));
  return {at, n};
};

const defs: Record<TitleKind, Def> = {
  // 1 A departure board in a retro window: every tile flips through letters and locks, left to right; the last line turns orange.
  flipBoard: {
    text: ['NEW', 'VIDEO', 'TODAY'],
    render: (c) => {
      const rows = c.lines.slice(0, 4).map((l) => l.toUpperCase());
      const cols = Math.max(1, ...rows.map((r) => r.length));
      const gap = 8;
      const pad = 28;
      const w = Math.min(150, Math.floor((W - pad * 2 - outline * 2 - gap * (cols - 1)) / cols));
      const h = Math.round(w * 1.34);
      const flip = 0.085;
      const face: React.CSSProperties = {position: 'absolute', left: 0, width: w, height: h, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: fonts.title, fontSize: Math.round(h * 0.66), lineHeight: 1, color: ink};
      const half = (ch: string, top: boolean, bg: string, extra?: React.CSSProperties) => (
        <div style={{position: 'absolute', left: 0, top: top ? 0 : h / 2, width: w, height: h / 2, overflow: 'hidden', background: bg, ...extra}}>
          <div style={{...face, top: top ? 0 : -h / 2}}>{ch}</div>
        </div>
      );
      return (
        <Win c={c} width={cols * w + (cols - 1) * gap + pad * 2 + outline * 2} label={c.label || 'Now showing'} body={colors.lightLilacNew}>
          <div style={{padding: pad, display: 'flex', flexDirection: 'column', gap: gap + 6}}>
            {rows.map((row, r) => {
              const padL = Math.floor((cols - row.length) / 2);
              return (
                <div key={r} style={{display: 'flex', gap}}>
                  {Array.from({length: cols}, (_, col) => {
                    const ch = row[col - padL] ?? ' ';
                    const n = ch === ' ' ? 0 : 4 + col + r * 3;
                    const u = (c.ts - 0.45) / flip;
                    const k = Math.floor(u);
                    const p = u - k;
                    const locked = k >= n;
                    const seq = (j: number) => (j <= 0 ? ' ' : j >= n ? ch : glyph(`fb${r}-${col}-${j}`));
                    const bump = locked && n ? 1 + 0.14 * Math.sin(Math.PI * clamp01(((u - n) * flip) / 0.22)) : 1;
                    const bg = locked && n && rows.length > 1 && r === rows.length - 1 ? colors.orange : '#FFFFFF';
                    return (
                      <div key={col} style={{position: 'relative', width: w, height: h, flex: 'none', perspective: 500, transform: `scale(${bump})`}}>
                        <div style={{position: 'absolute', inset: 0, borderRadius: 10, overflow: 'hidden', background: bg}}>
                          {locked || u < 0 ? (
                            <div style={{...face, top: 0}}>{locked ? ch : ' '}</div>
                          ) : (
                            <>
                              {half(seq(k + 1), true, bg)}
                              {half(seq(k), false, bg)}
                            </>
                          )}
                        </div>
                        {!locked && u >= 0
                          ? p < 0.5
                            ? half(seq(k), true, colors.lilacMist, {transformOrigin: '50% 100%', transform: `rotateX(${-p * 180}deg)`, borderRadius: '10px 10px 0 0'})
                            : half(seq(k + 1), false, colors.lilacMist, {transformOrigin: '50% 0%', transform: `rotateX(${(1 - p) * 180}deg)`, borderRadius: '0 0 10px 10px'})
                          : null}
                        <div style={{position: 'absolute', inset: 0, borderRadius: 10, boxSizing: 'border-box', border: `3px solid ${ink}`}} />
                        <div style={{position: 'absolute', left: 0, right: 0, top: h / 2 - 1.5, height: 3, background: ink, opacity: 0.55}} />
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </Win>
      );
    },
  },
  // 2 Every letter starts as a blinking pixel block with a wrong sign on it, then pops into the real sticker letter; a pixel line builds underneath.
  pixelDecode: {
    text: ['AI DID', 'THIS'],
    render: (c) => {
      const rows = c.lines.slice(0, 3).map((l) => l.toUpperCase());
      const cols = Math.max(1, ...rows.map((r) => r.length));
      const w = Math.min(132, Math.floor(W / cols));
      const {at, n} = orderOf(rows);
      const lockAt = (o: number) => 0.6 + o * 0.11;
      const fills = [colors.lime, colors.lilacNew, '#FFFFFF'];
      const done = lockAt(n - 1) + 0.25;
      const dots = Math.min(16, Math.max(4, cols * 2));
      return (
        <div style={column}>
          {rows.map((row, r) => (
            <div key={r} style={{display: 'flex', height: w * 1.4, alignItems: 'center'}}>
              {[...row].map((ch, i) => {
                const o = at[r][i];
                if (o < 0) return <div key={i} style={{width: w * 0.6}} />;
                const since = c.ts - lockAt(o);
                const block = backOut((c.t - o * 0.03) / 0.3) * (1 - smooth(since / 0.12));
                const b = w * 0.8;
                return (
                  <div key={i} style={{position: 'relative', width: w, height: w, flex: 'none'}}>
                    {since < 0.12 ? (
                      <div style={{position: 'absolute', left: (w - b) / 2, top: (w - b) / 2, width: b, height: b, boxSizing: 'border-box', background: fills[(Math.floor(c.ts * 9) + o) % 3], border: `${outline}px solid ${ink}`, boxShadow: `5px 5px 0 ${ink}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: fonts.label, fontSize: b * 0.56, color: ink, transform: `scale(${Math.max(0.001, block)})`}}>
                        {glyph(`pd${o}-${Math.floor(c.ts * 11)}`)}
                      </div>
                    ) : null}
                    {since > 0 ? (
                      <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${0.5 + 0.5 * backOut(since / 0.3, 3)})`}}>
                        <span style={sticker(w * 1.32, r === rows.length - 1 && rows.length > 1 ? colors.lime : '#FFFFFF')}>{ch}</span>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ))}
          <div style={{display: 'flex', gap: 8, marginTop: 26, height: 30}}>
            {Array.from({length: dots}, (_, j) => (
              <div key={j} style={{width: 30, height: 30, boxSizing: 'border-box', background: colors.orange, border: `${outline}px solid ${ink}`, transform: `scale(${Math.max(0.001, backOut((c.ts - done - j * 0.035) / 0.2))})`}} />
            ))}
          </div>
        </div>
      );
    },
  },
  // 3 A row of little windows; in each one a strip of letters runs down, slows and lands on the right letter with a bounce, left to right.
  slotReels: {
    text: ['JACKPOT'],
    render: (c) => {
      const rows = c.lines.slice(0, 3).map((l) => l.toUpperCase());
      const cols = Math.max(1, ...rows.map((r) => r.length));
      const gap = 12;
      const w = Math.min(150, Math.floor((W - gap * (cols - 1)) / cols));
      const h = Math.round(w * 1.3);
      const {at, n} = orderOf(rows);
      const endAt = (o: number) => 1.0 + o * 0.2;
      const all = c.ts - endAt(n - 1);
      return (
        <div style={{...column, gap: gap + 8, position: 'relative'}}>
          {rows.map((row, r) => (
            <div key={r} style={{display: 'flex', gap}}>
              {[...row].map((ch, i) => {
                const o = at[r][i];
                if (o < 0) return <div key={i} style={{width: w * 0.5}} />;
                const p = clamp01(c.ts / endAt(o));
                const turns = 10 + o * 3;
                const off = turns * (1 - backOut(p, 1.1));
                const base = Math.floor(off);
                const landed = c.ts - endAt(o);
                const bump = landed > 0 ? 1 + 0.1 * Math.sin(Math.PI * clamp01(landed / 0.25)) : 1;
                return (
                  <div key={i} style={{position: 'relative', width: w, height: h, flex: 'none', boxSizing: 'border-box', border: `${outline}px solid ${ink}`, borderRadius: 16, overflow: 'hidden', background: landed > 0 ? '#FFFFFF' : colors.lightLilacNew, boxShadow: `6px 6px 0 ${all > 0 ? colors.orange : ink}`, transform: `scale(${Math.max(0.001, backOut((c.t - o * 0.04) / 0.35) * bump)})`}}>
                    {[base - 1, base, base + 1, base + 2].map((k) => (
                      <div key={k} style={{position: 'absolute', left: 0, right: 0, top: 0, height: h - outline * 2, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: fonts.title, fontSize: Math.round(h * 0.62), lineHeight: 1, color: ink, opacity: k === 0 ? 1 : 0.55, transform: `translateY(${(off - k) * -h}px)`}}>
                        {k === 0 ? ch : glyph(`sr${o}-${k}`)}
                      </div>
                    ))}
                    <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 14, background: `linear-gradient(${ink}33, transparent)`}} />
                    <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 14, background: `linear-gradient(transparent, ${ink}33)`}} />
                  </div>
                );
              })}
            </div>
          ))}
          <SparkleMark size={96} style={{position: 'absolute', right: -34, top: -70, transform: `scale(${Math.max(0.001, backOut(all / 0.3))}) rotate(${c.ts * 40}deg)`}} />
          <SparkleMark size={62} fill={colors.lime} style={{position: 'absolute', left: -22, bottom: -52, transform: `scale(${Math.max(0.001, backOut((all - 0.12) / 0.3))}) rotate(${-c.ts * 40}deg)`}} />
        </div>
      );
    },
  },
  // 4 Sticker letters stand in a row, then fall onto each other like dominoes; the last (lime) letter holds and they get back up one by one.
  dominoLetters: {
    text: ['ONE BY ONE'],
    render: (c) => {
      const row = c.lines.join(' ');
      const size = fit([row], fonts.title, 190, W - 60);
      const {at, n} = orderOf([row]);
      const fall0 = 1.0;
      const rise0 = fall0 + n * 0.1 + 0.85;
      const cycle = rise0 + n * 0.08 + 0.4 + 1.2;
      const tc = c.ts % cycle;
      return (
        <div style={{display: 'flex', alignItems: 'flex-end'}}>
          {[...row].map((ch, i) => {
            const o = at[0][i];
            if (o < 0) return <div key={i} style={{width: size * 0.3}} />;
            const fall = Math.pow(clamp01((tc - fall0 - o * 0.1) / 0.34), 2);
            const rise = backOut((tc - rise0 - (n - 1 - o) * 0.08) / 0.4, 2.4);
            // the last letter does not fall: it only gets a knock, then the row stands up again from that end
            const lean = o === n - 1 ? 13 : 52;
            return (
              <span key={i} style={{...sticker(size, o === n - 1 ? colors.lime : '#FFFFFF'), display: 'inline-block', transformOrigin: '100% 92%', transform: `rotate(${lean * (fall - rise)}deg) scale(${Math.max(0.001, backOut((c.t - o * 0.05) / 0.35))})`, zIndex: n - o, position: 'relative'}}>
                {ch}
              </span>
            );
          })}
        </div>
      );
    },
  },
  // 5 A fixed line, and under it a sticker pill whose word rolls over to the next one; the pill stretches to fit and the last word is orange.
  wordSwap: {
    text: ['Make it', 'faster', 'smarter', 'yours'],
    render: (c) => {
      const lead = c.lines[0] ?? '';
      const words = c.lines.length > 1 ? c.lines.slice(1) : [''];
      const leadSize = fit([lead], fonts.title, 150, W - 40);
      const size = fit(words, fonts.title, 150, W - 130);
      const beat = 1.15;
      const u = Math.max(0, c.ts - 0.6) / beat;
      const idx = Math.min(words.length - 1, Math.floor(u));
      const f = idx === 0 ? 1 : (u - idx) * beat;
      const roll = idx === 0 ? 1 : backOut(f / 0.4);
      const wOf = (s: string) => measure(s, fonts.title, size) + 110;
      const prev = words[Math.max(0, idx - 1)];
      const width = wOf(prev) + (wOf(words[idx]) - wOf(prev)) * backOut(f / 0.35);
      const h = Math.round(size * 1.42);
      const last = idx === words.length - 1 && words.length > 1;
      const word: React.CSSProperties = {position: 'absolute', left: 0, right: 0, top: 0, height: h - outline * 2, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: fonts.title, fontSize: size, lineHeight: 1, color: ink, whiteSpace: 'pre'};
      return (
        <div style={{...column, gap: 34}}>
          <div style={{...sticker(leadSize), transform: `scale(${Math.max(0.001, backOut(c.t / 0.4))})`}}>{lead}</div>
          <div style={{width, height: h, boxSizing: 'border-box', border: `${outline}px solid ${ink}`, borderRadius: 30, overflow: 'hidden', position: 'relative', background: last ? colors.orange : colors.lime, boxShadow: `${hardShadow}px ${hardShadow}px 0 ${ink}`, transform: `rotate(${-2.5 + (idx === 0 ? 0 : Math.sin(Math.PI * clamp01(f / 0.4)) * 2.5)}deg) scale(${Math.max(0.001, backOut((c.t - 0.25) / 0.4))})`}}>
            {idx > 0 && roll < 1 ? <div style={{...word, transform: `translateY(${-roll * h}px)`}}>{prev}</div> : null}
            <div style={{...word, transform: `translateY(${(1 - roll) * h}px)`}}>{words[idx]}</div>
          </div>
        </div>
      );
    },
  },
  // 6 The title is only a pale outline; a round lime spot wanders over it and shows the words in full inside it, then grows until the whole title is lit.
  spotlightTitle: {
    text: ['LOOK', 'CLOSER'],
    render: (c) => {
      const rows = c.lines.slice(0, 3);
      const size = fit(rows, fonts.title, 210, W - 80);
      const bw = 1000;
      const bh = Math.round(rows.length * size * 1.14 + 240);
      const u = clamp01((c.ts - 0.35) / 2.5);
      const grow = outCubic((c.ts - 2.95) / 0.6);
      const x = bw / 2 + Math.sin(u * Math.PI * 2 - 1.2) * (bw / 2 - 210);
      const y = bh / 2 + Math.sin(u * Math.PI * 4 + 0.5) * (bh / 2 - 150);
      const R = 165 * backOut((c.ts - 0.15) / 0.4) + grow * 1100;
      const fade = 1 - smooth((c.ts - 2.95) / 0.26);
      const layer = (bright: boolean) => (
        <div style={{position: 'absolute', inset: 0, ...column, justifyContent: 'center'}}>
          {rows.map((row, r) => (
            <div key={r} style={bright ? sticker(size, rows.length > 1 && r === rows.length - 1 ? colors.orange : '#FFFFFF') : {...sticker(size, '#FFFFFF66', null), WebkitTextStroke: `${Math.max(6, Math.round(size * 0.085))}px ${colors.lilacNew}`}}>
              {row}
            </div>
          ))}
        </div>
      );
      return (
        <div style={{position: 'relative', width: bw, height: bh, flex: 'none'}}>
          <div style={{position: 'absolute', inset: 0, opacity: smooth(c.t / 0.3)}}>{layer(false)}</div>
          <div style={{position: 'absolute', left: x - R, top: y - R, width: 2 * R, height: 2 * R, borderRadius: '50%', background: colors.lime, boxShadow: `${hardShadow}px ${hardShadow}px 0 ${ink}`, opacity: fade}} />
          <div style={{position: 'absolute', inset: 0, clipPath: `circle(${R}px at ${x}px ${y}px)`}}>{layer(true)}</div>
          <div style={{position: 'absolute', left: x - R, top: y - R, width: 2 * R, height: 2 * R, borderRadius: '50%', boxSizing: 'border-box', border: `${outline + 2}px solid ${ink}`, opacity: fade}} />
        </div>
      );
    },
  },
  // 7 The word slides in with coloured copies trailing behind it; they settle as a thick stack of layers that breathes.
  echoStack: {
    text: ['LOUD', 'AND CLEAR'],
    render: (c) => {
      const rows = c.lines.slice(0, 3);
      const size = fit(rows, fonts.title, 210, W - 80);
      const step = Math.max(7, size * 0.062);
      const fills = ['#FFFFFF', colors.lime, colors.lilacNew, colors.orange, ink];
      return (
        <div style={{...column, gap: step * 3.2}}>
          {rows.map((row, r) => {
            const t = c.ts - r * 0.18;
            return (
              <div key={r} style={{position: 'relative'}}>
                {[4, 3, 2, 1, 0].map((j) => {
                  const x = (r % 2 ? 1 : -1) * 1150 * (1 - outCubic((t - j * 0.055) / 0.5));
                  const fan = backOut((t - 0.55 - j * 0.08) / 0.4) * (1 + 0.2 * Math.sin(c.ts * 2.6 - j * 0.6) * smooth((t - 1.4) / 0.5));
                  return (
                    <div key={j} style={{...sticker(size, fills[j], null), position: j ? 'absolute' : 'relative', left: 0, top: 0, transform: `translate(${x + j * step * fan}px, ${j * step * fan}px)`}}>
                      {row}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      );
    },
  },
  // 8 Cut-out letters: every letter is its own crooked sticker tile in mixed colours and fonts, slapped on one after the other.
  letterTiles: {
    text: ['CUT', 'AND', 'PASTE'],
    render: (c) => {
      const rows = c.lines.slice(0, 4).map((l) => l.toUpperCase());
      const cols = Math.max(1, ...rows.map((r) => r.length));
      const gap = 10;
      const w = Math.min(170, Math.floor((W - gap * (cols - 1)) / cols));
      const {at, n} = orderOf(rows);
      const fills = ['#FFFFFF', colors.lime, colors.lightLilacNew, colors.lilacNew];
      const hop = Math.floor(Math.max(0, c.ts - 0.6 - n * 0.07) / 0.45);
      const hopF = (Math.max(0, c.ts - 0.6 - n * 0.07) % 0.45) / 0.45;
      return (
        <div style={{...column, gap: gap + 8}}>
          {rows.map((row, r) => (
            <div key={r} style={{display: 'flex', gap}}>
              {[...row].map((ch, i) => {
                const o = at[r][i];
                if (o < 0) return <div key={i} style={{width: w * 0.45}} />;
                const p = clamp01((c.ts - 0.2 - o * 0.07) / 0.2);
                const after = clamp01((c.ts - 0.4 - o * 0.07) / 0.18);
                const rest = (rnd(`lt-r${o}`) - 0.5) * 15;
                const active = c.ts > 0.6 + n * 0.07 && Math.floor(rnd(`lt-h${hop}`) * n) === o;
                const jump = active ? Math.sin(Math.PI * hopF) : 0;
                const fam = [fonts.title, fonts.subtitle, /[A-Z0-9]/.test(ch) ? fonts.label : fonts.title][o % 3];
                const accent = rows.length > 1 && r === rows.length - 1;
                return (
                  <div key={i} style={{width: w, height: w * 1.12, flex: 'none', boxSizing: 'border-box', border: `${outline}px solid ${ink}`, borderRadius: [6, 16, 10][o % 3], background: accent ? colors.orange : fills[Math.floor(rnd(`lt-f${o}`) * 4 + o) % 4], boxShadow: `6px 6px 0 ${ink}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: fam, fontSize: w * (fam === fonts.label ? 0.62 : 0.74), lineHeight: 1, color: ink, opacity: p > 0 ? 1 : 0, transform: `translateY(${(rnd(`lt-y${o}`) - 0.5) * 18 - jump * 26}px) rotate(${rest + (1 - p) * (o % 2 ? 26 : -26) + jump * (o % 2 ? 6 : -6)}deg) scale(${(1 + 1.3 * (1 - outCubic(p))) * (1 - 0.09 * Math.sin(Math.PI * after))})`}}>
                    {ch}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      );
    },
  },
  // 9 Two crossed sticker tapes shoot across the frame; the title runs along them in opposite directions with sparkles in between.
  tapeTicker: {
    text: ['NEW RELEASE', 'JUST DROPPED'],
    render: (c) => {
      const size = 92;
      const tape = (text: string, k: number) => {
        const label = text.toUpperCase();
        const item = measure(label, fonts.title, size) + 70 + 2 * 44;
        const count = Math.ceil(1500 / item) + 2;
        const shift = ((c.ts * (150 + k * 30)) % item) * (k ? 1 : -1) - (k ? item : 0);
        const open = outCubic((c.t - 0.1 - k * 0.18) / 0.45);
        return (
          <div key={k} style={{position: 'absolute', left: -750, top: (k ? 100 : -100) - 80, width: 1500, height: 160, transform: `rotate(${k ? 5 : -6}deg)`}}>
            <div style={{position: 'absolute', inset: 0, boxSizing: 'border-box', overflow: 'hidden', background: k ? colors.lilacNew : colors.lime, borderTop: `${outline + 1}px solid ${ink}`, borderBottom: `${outline + 1}px solid ${ink}`, boxShadow: `0 ${hardShadow}px 0 ${ink}`, clipPath: k ? `inset(0 0 -20px ${(1 - open) * 100}%)` : `inset(0 ${(1 - open) * 100}% -20px 0)`}}>
              <div style={{position: 'absolute', left: 0, top: 0, height: 150, display: 'flex', alignItems: 'center', transform: `translateX(${shift}px)`}}>
                {Array.from({length: count}, (_, j) => (
                  <div key={j} style={{width: item, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between', boxSizing: 'border-box', padding: '0 44px 0 0', gap: 44}}>
                    <span style={{fontFamily: fonts.title, fontSize: size, lineHeight: 1, color: ink, whiteSpace: 'pre'}}>{label}</span>
                    <SparkleMark size={70} fill={k ? '#FFFFFF' : colors.orange} style={{transform: `rotate(${c.ts * 60}deg)`}} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        );
      };
      return (
        <div style={{position: 'relative', width: 0, height: 0}}>
          {tape(c.lines[1] ?? c.lines[0] ?? '', 1)}
          {tape(c.lines[0] ?? '', 0)}
        </div>
      );
    },
  },
  // 10 The title is first a dashed plan, then a pen draws its outline, colour fills it from the left and a hard shadow pops out.
  outlineDraw: {
    text: ['DRAWN', 'BY CODE'],
    render: (c) => {
      const rows = c.lines.slice(0, 3);
      const size = fit(rows, fonts.title, 220, W - 60);
      const lh = size * 1.16;
      const H = rows.length * lh + 60;
      const sw = Math.max(7, Math.round(size * 0.05));
      const L = size * 7;
      return (
        <svg width={1080} height={H} viewBox={`0 0 1080 ${H}`} style={{overflow: 'visible', flex: 'none'}}>
          {rows.map((row, r) => {
            const t = c.ts - r * 0.3;
            const draw = smooth((t - 0.35) / 1.3);
            const fill = outCubic((t - 1.45) / 0.55);
            const pop = backOut((t - 1.95) / 0.35, 2.6);
            const y = 30 + r * lh + size * 0.86;
            const base = {x: 540, y, textAnchor: 'middle' as const, fontFamily: fonts.title, fontSize: size, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const};
            const accent = rows.length > 1 && r === rows.length - 1;
            return (
              <g key={r}>
                <clipPath id={`${c.uid}-${r}`}>
                  <rect x={0} y={y - size * 1.1} width={1080 * fill} height={size * 1.5} />
                </clipPath>
                <text {...base} fill={ink} stroke={ink} strokeWidth={sw} opacity={pop > 0 ? 1 : 0} transform={`translate(${pop * sw * 1.5} ${pop * sw * 1.5})`}>{row}</text>
                <text {...base} fill={accent ? colors.orange : '#FFFFFF'} clipPath={`url(#${c.uid}-${r})`}>{row}</text>
                <text {...base} fill="none" stroke={colors.lilacNew} strokeWidth={4} strokeDasharray="16 12" strokeDashoffset={-c.ts * 46} opacity={smooth(t / 0.3) * (1 - smooth((t - 1.2) / 0.5))}>{row}</text>
                <text {...base} fill="none" stroke={ink} strokeWidth={sw} strokeDasharray={`${L} ${L}`} strokeDashoffset={L * (1 - draw)} opacity={draw > 0 ? 1 : 0}>{row}</text>
              </g>
            );
          })}
        </svg>
      );
    },
  },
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

export const DuduTitle: React.FC<{kind: TitleKind; text: string; transparent: boolean; options: string; y: number; scale: number; demoLabel: string}> = ({kind, text, transparent, options, y, scale, demoLabel}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, '');
  useBrandFonts();
  const def = defs[kind];
  const opts = parse(options);
  const t = frame / fps;
  const speed = typeof opts.speed === 'number' && opts.speed > 0 ? opts.speed : 1;
  const out = interpolate(frame, [durationInFrames - fps * 0.3, durationInFrames], [0, 1], {...clamp, easing: easeIn});
  const lines = text.split(/[|\n]/).map((s) => s.trim()).filter(Boolean);
  const c: TCtx = {t, ts: t * speed, lines: lines.length ? lines : def.text, label: typeof opts.label === 'string' ? opts.label : '', uid: `dt${uid}`};
  return (
    <AbsoluteFill style={{background: transparent ? 'transparent' : `radial-gradient(ellipse at 50% 40%, #FFFFFF, ${colors.lilacMist} 70%)`, overflow: 'hidden'}}>
      <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', transform: `translateY(${y - 960}px) scale(${scale * (1 - out * 0.12)})`, opacity: 1 - out}}>{def.render(c)}</AbsoluteFill>
      {demoLabel ? (
        <div style={{position: 'absolute', left: 60, top: 150, padding: '12px 28px', borderRadius: 999, background: '#FFFFFF', fontFamily: fonts.ui, fontWeight: 700, fontSize: 34, color: ink, boxShadow: `0 8px 24px ${ink}22`}}>{demoLabel}</div>
      ) : null}
    </AbsoluteFill>
  );
};
