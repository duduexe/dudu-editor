import React from 'react';
import {AbsoluteFill, Easing, interpolate, random, useCurrentFrame, useVideoConfig} from 'remotion';
import {clamp} from '../anim';
import {colors, easeIn, fonts, hardShadow, outline} from '../brand';
import {Card, D, GCtx, FrameStyle, Pic, Pose, Stage, backOut, clamp01, defaultLabels, labelOf, roxbyte, smooth, stepper, wrap} from './kit';

// Dudu galleries and carousels (2026-11-11, the builder; the user "remake (not exactly the same) the gallery and
// carousel cards animations in the dudu editor"). Our own set for the job of library section 4.12 (many pictures
// moving together), written from scratch in the brand look: flat sticker cards, hard shadows, light lilac background,
// moves that click into place with a bounce. No code and no look taken from React Bits, so these may be shown publicly.
//
// They sit in the motion animation slot (type motionAnim, kind = one of galleryKinds).
// Options (the item's "options" field, as JSON):
//   images     list of picture files (in public/), replaces the demo posters
//   frame      "window" (retro window, default), "photo" (instant photo with a handwritten name) or "plain"
//   speed      1 = normal, 2 = twice as fast
//   direction  "left" (default) or "right": which way it turns or runs
// Text: the names on the cards, separated by | (default: Plan | Script | Record ...).

export const galleryKinds = [
  'windowCarousel', 'carouselRing', 'photoWheel', 'curvedWall', 'spiralStairs', 'flyThrough',
  'tiltedWall', 'cardFan', 'filmStrip', 'spotlightGrid', 'stickerMarquee', 'photoDrop',
] as const;
export type GalleryKind = (typeof galleryKinds)[number];
export const isGallery = (kind: string): kind is GalleryKind => (galleryKinds as readonly string[]).includes(kind);

type Def = {render: (c: GCtx) => React.ReactNode; frame?: FrameStyle};
const rnd = (s: string | number) => random(`dudu-gallery-${s}`);
const ink = colors.darkPurple;

const defs: Record<GalleryKind, Def> = {
  // 1 A row of windows; each beat the next one clicks into the middle, bigger, with an orange shadow. Pager squares below.
  windowCarousel: {
    render: (c) => {
      const n = 7;
      const pos = stepper(c.ts, 1.2) * c.dir;
      const active = wrap(Math.round(pos), n);
      return (
        <Stage
          c={c} n={n} w={380} h={500} flat
          pose={(i) => {
            const k = wrap(i - pos + n / 2, n) - n / 2;
            const a = Math.min(1, Math.abs(k));
            return {x: k * 335, y: -40 + a * 70 + Math.max(0, Math.abs(k) - 1) * 30, s: 1.18 - a * 0.4, rz: Math.max(-12, Math.min(12, k * 5)), zi: 100 - Math.abs(k) * 10, wash: a * 0.35, hot: Math.abs(k) < 0.5};
          }}
          over={
            <div style={{position: 'absolute', left: -((n * 44) / 2), top: 330, width: n * 44, display: 'flex', justifyContent: 'space-between', opacity: smooth((c.t - 0.5) / 0.3)}}>
              {Array.from({length: n}, (_, i) => (
                <div key={i} style={{width: 26, height: 26, boxSizing: 'border-box', border: `${outline}px solid ${ink}`, background: i === active ? colors.orange : '#FFFFFF', transform: `scale(${i === active ? 1.25 : 1})`}} />
              ))}
            </div>
          }
        />
      );
    },
  },
  // 2 Windows riding a turntable seen a little from above; they always face you and the ring clicks round one place per beat.
  carouselRing: {
    render: (c) => {
      const n = 7;
      const R = 470;
      const pos = stepper(c.ts, 1.0) * c.dir;
      return (
        <Stage
          c={c} n={n} w={320} h={420} persp={1300} world="translateY(-120px) rotateX(-17deg)"
          under={<div style={{position: 'absolute', left: -R - 60, top: -R - 60, width: 2 * R + 120, height: 2 * R + 120, borderRadius: '50%', boxSizing: 'border-box', background: colors.lightLilacNew, border: `${outline + 2}px solid ${ink}`, transform: `translateY(250px) translateZ(${-R}px) rotateX(90deg)`, opacity: smooth(c.t / 0.4)}} />}
          pose={(i) => {
            const a = (i - pos) * (360 / n) * D;
            const depth = (1 - Math.cos(a)) / 2;
            return {x: Math.sin(a) * R, z: Math.cos(a) * R - R, ry: -Math.sin(a) * 16, wash: depth * 0.6, hot: depth < 0.02};
          }}
        />
      );
    },
  },
  // 3 A big wheel of upright pictures, like a fairground wheel: spokes, a lime hub, the top picture is the one in focus.
  photoWheel: {
    render: (c) => {
      const n = 10;
      const R = 560;
      const cy = 470;
      const pos = stepper(c.ts, 1.0) * c.dir;
      const show = smooth(c.t / 0.5);
      return (
        <Stage
          c={c} n={n} w={250} h={320} flat
          under={
            <div style={{position: 'absolute', left: 0, top: cy, opacity: show}}>
              <div style={{position: 'absolute', left: -R, top: -R, width: 2 * R, height: 2 * R, borderRadius: '50%', boxSizing: 'border-box', border: `6px solid ${ink}`}} />
              {Array.from({length: n}, (_, i) => (
                <div key={i} style={{position: 'absolute', left: 0, top: -3, width: R, height: 6, background: ink, transformOrigin: '0 3px', transform: `rotate(${(i - pos) * (360 / n) - 90}deg)`}} />
              ))}
              <div style={{position: 'absolute', left: -85, top: -85, width: 170, height: 170, borderRadius: '50%', boxSizing: 'border-box', background: colors.lime, border: `6px solid ${ink}`, boxShadow: `${hardShadow}px ${hardShadow}px 0 ${ink}`}} />
              <svg width={90} height={90} viewBox="-6 -6 112 112" style={{position: 'absolute', left: -45, top: -45, transform: `rotate(${-pos * (360 / n)}deg)`}}>
                <path d="M50 0 C55 35 65 45 100 50 C65 55 55 65 50 100 C45 65 35 55 0 50 C35 45 45 35 50 0Z" fill={colors.orange} stroke={ink} strokeWidth={7} strokeLinejoin="round" />
              </svg>
            </div>
          }
          pose={(i) => {
            const a = (i - pos) * (360 / n) * D;
            const top = Math.max(0, Math.cos(a));
            return {x: Math.sin(a) * R, y: cy - Math.cos(a) * R, s: 0.8 + 0.45 * Math.pow(top, 4), rz: Math.sin(a) * 8, zi: top * 100, wash: (1 - top) * 0.3, hot: top > 0.985};
          }}
        />
      );
    },
  },
  // 4 Two rows of pictures on a wall that curves around you; the rows glide in opposite directions.
  curvedWall: {
    render: (c) => {
      const cols = 8;
      const R = 900;
      return (
        <Stage
          c={c} n={cols * 2} w={300} h={380} persp={1100}
          pose={(i) => {
            const col = Math.floor(i / 2);
            const r = i % 2;
            const k = wrap(col - (c.ts * 0.35 * (r ? 1 : -1) * c.dir + r * 0.5) + cols / 2, cols) - cols / 2;
            const a = k * 22 * D;
            return {x: Math.sin(a) * R, z: (1 - Math.cos(a)) * R - 420, ry: -k * 22, y: (r ? 1 : -1) * 222, o: clamp01((3.95 - Math.abs(k)) / 0.4), img: col + r * 4, wash: Math.abs(k) < 0.6 ? 0 : 0.12};
          }}
        />
      );
    },
  },
  // 5 Pictures climbing a spiral staircase around a pole, always facing you; the ones behind the pole are paler.
  spiralStairs: {
    render: (c) => {
      const n = 14;
      const gap = 170;
      return (
        <Stage
          c={c} n={n} w={250} h={320} persp={1400}
          under={<div style={{position: 'absolute', left: -9, top: -1100, width: 18, height: 2200, background: ink, borderRadius: 9, transform: 'translateZ(-110px)', opacity: smooth(c.t / 0.4)}} />}
          pose={(i) => {
            const u = wrap(i - c.ts * 0.9 * c.dir + n / 2, n) - n / 2;
            const a = u * 50 * D;
            const depth = (1 - Math.cos(a)) / 2;
            return {x: Math.sin(a) * 300, z: Math.cos(a) * 300 - 110, y: -u * gap, ry: -Math.sin(a) * 18, wash: depth * 0.55, img: i};
          }}
        />
      );
    },
  },
  // 6 You fly forward through pictures hanging left and right, each a little crooked; far ones are pale, near ones pass by.
  flyThrough: {
    render: (c) => {
      const n = 12;
      return (
        <Stage
          c={c} n={n} w={340} h={440} persp={900} pop={false}
          pose={(i) => {
            const k = wrap(i - c.ts * 0.9, n);
            const side = (i % 2 ? 1 : -1) * c.dir;
            return {x: side * (235 + 55 * (i % 3)), y: (((i * 5) % 3) - 1) * 290, z: 500 - k * 400, rz: (rnd(`fr${i}`) - 0.5) * 14, o: Math.min(1, k < 0.5 ? k * 2 : k > n - 2 ? (n - k) / 2 : 1) * smooth(c.t / 0.4), wash: clamp01((k - 1) / (n - 2)) * 0.6};
          }}
        />
      );
    },
  },
  // 7 A slanted wall of pictures: the columns run up and down in turn, like conveyor belts.
  tiltedWall: {
    render: (c) => {
      const cols = 4;
      const rows = 6;
      const P = rows * 400;
      return (
        <Stage
          c={c} n={cols * rows} w={290} h={370} flat world="rotate(-10deg) scale(1.06)"
          pose={(i) => {
            const col = i % cols;
            const row = Math.floor(i / cols);
            return {x: (col - 1.5) * 325, y: wrap(row * 400 + (col % 2 ? 1 : -1) * c.ts * 110 * c.dir + P / 2, P) - P / 2, img: row * 3 + col * 5};
          }}
        />
      );
    },
  },
  // 8 A hand of cards: the deck pops in, fans open, then one card after the other is pulled up and shown.
  cardFan: {
    render: (c) => {
      const n = 5;
      const R = 1000;
      const open = backOut((c.t - 0.45) / 0.6);
      const beat = 0.8;
      const since = c.ts - 1.3;
      const active = since > 0 ? Math.floor(since / beat) % n : -1;
      const lift = since > 0 ? Math.sin(Math.PI * smooth(((since % beat) / beat) * 1.15)) : 0;
      return (
        <Stage
          c={c} n={n} w={330} h={440} flat
          pose={(i) => {
            const k = i - (n - 1) / 2;
            const l = i === active ? lift : 0;
            const ang = k * 10.5 * open * (1 - l * 0.6);
            return {x: Math.sin(ang * D) * R, y: (1 - Math.cos(ang * D)) * R + 60 - l * 120, rz: ang, s: 1 + l * 0.12, zi: i, hot: l > 0.3};
          }}
        />
      );
    },
  },
  // 9 A dark purple film strip with sprocket holes runs through the frame and sways like a ribbon.
  filmStrip: {
    render: (c) => {
      const n = 7;
      const H = 420;
      const P = n * H;
      return (
        <div style={{position: 'absolute', inset: 0, overflow: 'hidden'}}>
          <div style={{position: 'absolute', left: 540, top: 960, transform: 'rotate(-5deg)'}}>
            {Array.from({length: n}, (_, i) => {
              const y = wrap(i * H - c.ts * 170 * c.dir + P / 2, P) - P / 2;
              const ph = y / 520 + c.ts * 1.2;
              return (
                <div key={i} style={{position: 'absolute', left: -270, top: -H / 2 - 12, width: 540, height: H + 24, background: ink, transform: `translate(${Math.sin(ph) * 50}px, ${y}px) rotate(${-Math.cos(ph) * 5.5}deg)`}}>
                  {[0, 1, 2, 3, 4].map((hh) => (
                    <React.Fragment key={hh}>
                      <div style={{position: 'absolute', left: 16, top: 32 + hh * 84, width: 28, height: 40, borderRadius: 7, background: colors.lilacMist}} />
                      <div style={{position: 'absolute', right: 16, top: 32 + hh * 84, width: 28, height: 40, borderRadius: 7, background: colors.lilacMist}} />
                    </React.Fragment>
                  ))}
                  <div style={{position: 'absolute', left: 64, top: 30, width: 412, height: 320, borderRadius: 12, overflow: 'hidden', boxSizing: 'border-box', border: `${outline}px solid ${colors.lightLilacNew}`}}>
                    <Pic c={c} i={i} />
                  </div>
                  <div style={{position: 'absolute', left: 64, right: 64, top: 362, display: 'flex', justifyContent: 'space-between', fontFamily: fonts.label, fontSize: 26, color: colors.lightLilacNew, textTransform: 'uppercase', whiteSpace: 'nowrap'}}>
                    <span>{roxbyte(labelOf(c, i))}</span>
                    <span style={{color: colors.lime}}>{`0${(i % 9) + 1}`}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    },
  },
  // 10 A grid of pale pictures; one after the other jumps forward in full colour with an orange shadow.
  spotlightGrid: {
    render: (c) => {
      const order = [5, 0, 10, 7, 2, 9, 4, 11, 1, 6, 8, 3];
      const beat = 0.75;
      const since = c.ts - 0.7;
      const active = since > 0 ? order[Math.floor(since / beat) % 12] : -1;
      const f = since > 0 ? (since % beat) / beat : 0;
      const up = backOut(f / 0.35) * (1 - smooth((f - 0.8) / 0.2));
      return (
        <Stage
          c={c} n={12} w={290} h={350} flat
          pose={(i) => {
            const p = i === active ? up : 0;
            return {x: ((i % 3) - 1) * 325, y: (Math.floor(i / 3) - 1.5) * 385, s: 0.94 + p * 0.3, wash: 0.6 * (1 - p), rz: p * (i % 2 ? 3 : -3), zi: i === active ? 50 : 0, hot: p > 0.3};
          }}
        />
      );
    },
  },
  // 11 Slanted rows of name stickers and small pictures run past each other, left and right in turn.
  stickerMarquee: {
    render: (c) => {
      const rows = 6;
      const per = 8;
      const slot = 370;
      const P = per * slot;
      const fills = [colors.lime, '#FFFFFF', colors.lilacNew, colors.orange];
      return (
        <div style={{position: 'absolute', inset: 0, overflow: 'hidden'}}>
          <div style={{position: 'absolute', left: 540, top: 960, transform: 'rotate(-8deg)'}}>
            {Array.from({length: rows * per}, (_, q) => {
              const r = Math.floor(q / per);
              const j = q % per;
              const x = wrap(j * slot + c.ts * (120 + r * 18) * (r % 2 ? 1 : -1) * c.dir + r * 90 + P / 2, P) - P / 2;
              const y = (r - (rows - 1) / 2) * 235;
              const born = backOut((c.t - 0.05 - r * 0.07) / 0.4);
              const label = roxbyte(labelOf(c, j + r * 3));
              const chip = (j + r) % 2 === 1;
              return (
                <div key={q} style={{position: 'absolute', transform: `translate(${x}px, ${y}px) scale(${Math.max(0.001, born)})`}}>
                  {chip ? (
                    <Card c={{...c, frame: 'plain'}} i={j + r * 3} w={170} h={170} />
                  ) : (
                    <div style={{position: 'absolute', left: -165, top: -55, width: 330, height: 110, boxSizing: 'border-box', borderRadius: 999, background: fills[(j / 2 + r) % 4 | 0], border: `${outline}px solid ${ink}`, boxShadow: `${hardShadow - 2}px ${hardShadow - 2}px 0 ${ink}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: fonts.label, fontSize: Math.min(46, Math.floor(280 / (Math.max(1, label.length) * 0.62))), color: ink, textTransform: 'uppercase', whiteSpace: 'nowrap'}}>{label}</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      );
    },
  },
  // 12 Instant photos drop from the top one by one and land in a loose pile; the newest one has the orange shadow.
  photoDrop: {
    frame: 'photo',
    render: (c) => {
      const n = 8;
      const last = Math.min(n - 1, Math.floor((c.ts - 0.25) / 0.3));
      return (
        <Stage
          c={c} n={n} w={380} h={460} flat pop={false}
          pose={(i) => {
            const p = clamp01((c.ts - 0.25 - i * 0.3) / 0.55);
            const fall = Easing.bounce(p);
            const rest = (rnd(`pr${i}`) - 0.5) * 34;
            const [sx, sy] = [[-150, -270], [150, -180], [-70, 10], [170, 130], [-170, 220], [40, -340], [110, 310], [-20, 40]][i];
            return {x: sx, y: sy - 40 - (1 - fall) * 1500, rz: rest + (1 - smooth(p)) * (i % 2 ? 40 : -40), zi: i, o: p > 0 ? 1 : 0, hot: i === last};
          }}
        />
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

export const Gallery: React.FC<{kind: GalleryKind; text: string; transparent: boolean; options: string; y: number; scale: number; demoLabel: string}> = ({kind, text, transparent, options, y, scale, demoLabel}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const def = defs[kind];
  const opts = parse(options);
  const t = frame / fps;
  const speed = typeof opts.speed === 'number' && opts.speed > 0 ? opts.speed : 1;
  const out = interpolate(frame, [durationInFrames - fps * 0.3, durationInFrames], [0, 1], {...clamp, easing: easeIn});
  const labels = text.split(/[|\n]/).map((s) => s.trim()).filter(Boolean);
  const images = Array.isArray(opts.images) ? (opts.images as unknown[]).filter((x): x is string => typeof x === 'string' && x.length > 0) : [];
  const frameStyle: FrameStyle = opts.frame === 'window' || opts.frame === 'photo' || opts.frame === 'plain' ? opts.frame : (def.frame ?? 'window');
  const c: GCtx = {t, ts: t * speed, d: durationInFrames / fps, dir: opts.direction === 'right' ? -1 : 1, labels: labels.length ? labels : defaultLabels, images, frame: frameStyle, opts};
  return (
    <AbsoluteFill style={{background: transparent ? 'transparent' : `radial-gradient(ellipse at 50% 40%, #FFFFFF, ${colors.lilacMist} 70%)`}}>
      <AbsoluteFill style={{transform: `translateY(${y - 960}px) scale(${scale * (1 - out * 0.12)})`, opacity: 1 - out}}>{def.render(c)}</AbsoluteFill>
      {demoLabel ? (
        <div style={{position: 'absolute', left: 60, top: 150, padding: '12px 28px', borderRadius: 999, background: '#FFFFFF', fontFamily: fonts.ui, fontWeight: 700, fontSize: 34, color: ink, boxShadow: `0 8px 24px ${ink}22`}}>{demoLabel}</div>
      ) : null}
    </AbsoluteFill>
  );
};
