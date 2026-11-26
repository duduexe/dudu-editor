import React, {useLayoutEffect, useRef, useState} from 'react';
import {z} from 'zod';
import {AbsoluteFill, continueRender, delayRender, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, easeOut, fonts} from '../brand';
import {clamp, exit, toFrames} from '../anim';

// One carousel slide turned into a video page: a header pill, an optional big title,
// an ".exe" window (logos, headline, rows, labelled sections, numbered shifts, stat cards),
// a "why it matters" card, a handwritten line and a source line, stacked from the top.
// Everything appears one element at a time. Elements with more words get more reading
// time before the next one comes in. Text with **two stars** is bold.
// Handwritten lines use Gochi Hand like the carousel: Kristi draws logos for '/', ':' and digits.

const countSchema = z.object({
  from: z.number().default(0),
  to: z.number(),
  decimals: z.number().int().min(0).default(0),
  prefix: z.string().default(''),
  suffix: z.string().default(''),
});

export const releasePageSchema = z.object({
  pill: z.string().min(1).describe('Text in the pill top left, e.g. "#1".'),
  pillDate: z.string().default('').describe('Lighter text after the pill text, e.g. "19 OCT 2026".'),
  corner: z.string().default('').describe('Handwritten text top right, e.g. "1/5".'),
  title: z.object({big: z.string(), script: z.string(), bigSize: z.number().default(104), scriptSize: z.number().default(124)}).optional(),
  hand: z.string().default('').describe('Handwritten line under the title.'),
  window: z
    .object({
      title: z.string().describe('File name in the title bar, e.g. "beam.exe".'),
      logos: z.array(z.object({src: z.string().default(''), text: z.string().default(''), height: z.number().default(70)})).default([]),
      headline: z.string().default(''),
      rows: z
        .array(z.object({no: z.string(), hot: z.boolean().default(true), logo: z.string().default(''), logoText: z.string().default(''), logoHeight: z.number().default(56), bold: z.string(), sub: z.string()}))
        .default([]),
      sections: z.array(z.object({label: z.string(), text: z.string()})).default([]),
      shifts: z.array(z.object({no: z.string(), title: z.string(), text: z.string(), note: z.string().default('')})).default([]),
      stats: z.array(z.object({n: z.string(), l: z.string(), hot: z.boolean().default(false), count: countSchema.optional()})).default([]),
    })
    .optional(),
  why: z.object({label: z.string(), text: z.string()}).optional(),
  footer: z.string().default('').describe('Handwritten line at the end, e.g. a question for the comments.'),
  source: z.string().default(''),
  wordmark: z.boolean().default(true),
  revealUntil: z.number().min(0.1).max(0.9).default(0.3).describe('Share of the page time during which elements keep appearing.'),
  maxReveal: z.number().positive().default(2.5).describe('Seconds after which every element is on screen, whatever the page length.'),
  // Area the page is centered in. Measured on the user's iPhone screenshot of a posted draft (2026-10-22):
  // TikTok fills the taller screen and crops about 52 px on each side, the search bar covers the top
  // ~246 px, the like/comment/share buttons sit right of x ~900 from y ~955 down, and the caption
  // starts ~1665 px down. Sides kept equal (170) so the page sits in the middle and text stays left of the buttons.
  box: z
    .object({top: z.number().default(250), bottom: z.number().default(300), left: z.number().default(170), right: z.number().default(170)})
    .prefault({}),
  maxZoom: z.number().default(1.3).describe('The page is zoomed to fill the box height; this caps how much it may grow.'),
  exitOut: z.boolean().default(true).describe('false keeps the last page on screen until the end.'),
});

type Props = z.infer<typeof releasePageSchema>;

const words = (t: string) => t.replace(/\*\*/g, '').split(/\s+/).filter(Boolean).length;

// Bold parts of "a **b** c".
const Rich: React.FC<{text: string}> = ({text}) => {
  const parts = text.split('**');
  return (
    <>
      {parts.map((p, i) => {
        if (i % 2 === 0) return <React.Fragment key={i}>{p}</React.Fragment>;
        return (
          <span key={i} style={{fontWeight: 800}}>
            {p}
          </span>
        );
      })}
    </>
  );
};

const Sparkle: React.FC<{x: number; y: number; size: number; color: string; frame: number; delay: number}> = ({x, y, size, color, frame, delay}) => {
  const pop = interpolate(frame, [delay, delay + 12], [0, 1], {...clamp, easing: bounceSettle});
  const breathe = 1 + 0.06 * Math.sin((frame - delay) / 14);
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{position: 'absolute', left: x, top: y, scale: pop * breathe}}>
      <path d="M50 0C54 38 62 46 100 50C62 54 54 62 50 100C46 62 38 54 0 50C38 46 46 38 50 0Z" fill={color} />
    </svg>
  );
};

const Dots = () => (
  <>
    {[colors.bubblegum, colors.sunset, colors.veryLightLilac].map((c, i) => (
      <span key={i} style={{width: 24, height: 24, borderRadius: 99, border: `4px solid ${colors.ink}`, background: c, boxSizing: 'border-box'}} />
    ))}
  </>
);

const Num: React.FC<{no: string; hot: boolean; size: number}> = ({no, hot, size}) => (
  <span
    style={{
      flex: 'none',
      width: size,
      height: size,
      borderRadius: 99,
      boxSizing: 'border-box',
      background: hot ? colors.sunset : colors.lightLilac,
      border: `4px solid ${colors.ink}`,
      font: `800 ${size * 0.48}px/${size - 8}px ${fonts.ui}`,
      textAlign: 'center',
      color: colors.ink,
    }}
  >
    {no}
  </span>
);

export const ReleasePage: React.FC<Props> = (p) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const win = p.window;
  const W = 1080 - p.box.left - p.box.right;
  const H = 1920 - p.box.top - p.box.bottom;

  // Fill the box: zoom the whole stack until its height matches the free height. The width
  // is divided by the zoom so the stack always spans the full free width. Measured once fonts are ready.
  const ref = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState(0);
  const [handle] = useState(() => delayRender('Fitting release page'));
  useLayoutEffect(() => {
    let done = false;
    document.fonts.ready.then(() => {
      if (done || !ref.current) return;
      const el = ref.current;
      const heightAt = (k: number) => {
        el.style.zoom = String(k);
        el.style.width = `${W / k}px`;
        return el.getBoundingClientRect().height;
      };
      let k = 1;
      for (let i = 0; i < 6; i++) k = Math.min(p.maxZoom, (k * H) / heightAt(k));
      // Text rewraps as the zoom changes, so step down until it really fits.
      while (k > 0.5 && heightAt(k) > H) k *= 0.99;
      k = Math.floor(k * 1000) / 1000;
      // Center vertically when the zoom cap leaves free height.
      setOffset(Math.max(0, (H - heightAt(k)) / 2));
      setZoom(k);
      continueRender(handle);
    });
    return () => {
      done = true;
    };
  }, [W, H, handle, p.maxZoom]);

  // Reading order. Each entry gets a start frame from the words that come before it.
  const order: {key: string; w: number}[] = [{key: 'head', w: 2}];
  if (p.title) order.push({key: 'title', w: words(p.title.big + ' ' + p.title.script)});
  if (p.hand) order.push({key: 'hand', w: words(p.hand)});
  if (win) {
    order.push({key: 'win', w: 1});
    if (win.logos.length) order.push({key: 'logos', w: 1});
    if (win.headline) order.push({key: 'headline', w: words(win.headline)});
    win.rows.forEach((r, i) => order.push({key: `row${i}`, w: words(r.bold + ' ' + r.sub)}));
    win.sections.forEach((x, i) => order.push({key: `sec${i}`, w: words(x.label + ' ' + x.text)}));
    win.shifts.forEach((x, i) => order.push({key: `shift${i}`, w: words(x.title + ' ' + x.text)}));
    win.stats.forEach((x, i) => order.push({key: `stat${i}`, w: words(x.n + ' ' + x.l)}));
  }
  if (p.why) order.push({key: 'why', w: words(p.why.label + ' ' + p.why.text)});
  if (p.footer) order.push({key: 'footer', w: words(p.footer)});
  if (p.source || p.wordmark) order.push({key: 'source', w: 1});

  const revealEnd = Math.max(order.length * 4, Math.round(Math.min(durationInFrames * p.revealUntil, s(p.maxReveal))));
  const total = order.reduce((a, o) => a + o.w, 0) - order[order.length - 1].w;
  const startOf: Record<string, number> = {};
  let acc = 0;
  order.forEach((o) => {
    startOf[o.key] = Math.round(4 + (total > 0 ? (acc / total) : 0) * (revealEnd - 4));
    acc += o.w;
  });

  // Bounce up from below; the hard Ink shadow of cards lands a moment later (second motion layer).
  const rise = (key: string) => {
    const at = startOf[key] ?? 0;
    const t = interpolate(frame, [at, at + s(0.4)], [0, 1], {...clamp, easing: bounceSettle});
    return {translate: `0px ${(1 - t) * 60}px`, opacity: interpolate(frame, [at, at + 4], [0, 1], clamp)} as React.CSSProperties;
  };
  const shadowOf = (key: string, max: number) => interpolate(frame, [(startOf[key] ?? 0) + 4, (startOf[key] ?? 0) + s(0.45)], [0, max], {...clamp, easing: bounceSettle});

  const out = p.exitOut ? exit(frame, durationInFrames - s(0.35), durationInFrames, easeIn) : {translate: '0px 0px', opacity: 1};

  const statValue = (st: NonNullable<Props['window']>['stats'][number], key: string) => {
    if (!st.count) return st.n;
    const at = (startOf[key] ?? 0) + 4;
    const t = interpolate(frame, [at, at + s(0.9)], [0, 1], {...clamp, easing: easeOut});
    if (t >= 1) return st.n;
    const v = st.count.from + (st.count.to - st.count.from) * t;
    return `${st.count.prefix}${v.toFixed(st.count.decimals)}${st.count.suffix}`;
  };

  return (
    <AbsoluteFill>
      {/* Ambient layer: soft color pools and two sparkles that breathe slowly. */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 92% 88%, ${colors.lightLilac} 0, transparent 42%), radial-gradient(circle at 6% 8%, ${colors.veryLightPink} 0, transparent 40%), ${colors.veryLightLilac}`,
        }}
      />
      <Sparkle x={905} y={150} size={80} color={p.title ? colors.sunset : colors.lilac} frame={frame} delay={6} />
      <Sparkle x={60} y={1600} size={60} color={colors.lightLilac} frame={frame} delay={10} />

      <AbsoluteFill style={{opacity: out.opacity, translate: out.translate}}>
        <div ref={ref} style={{position: 'absolute', left: p.box.left / zoom, top: (p.box.top + offset) / zoom, zoom, width: W / zoom, display: 'flex', flexDirection: 'column', gap: 26, color: colors.ink}}>
          {/* Header */}
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', ...rise('head')}}>
            <div
              style={{
                height: 62,
                padding: '0 28px',
                borderRadius: 40,
                background: colors.lightLilac,
                border: `4px solid ${colors.ink}`,
                font: `800 30px ${fonts.ui}`,
                letterSpacing: 2,
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                boxSizing: 'border-box',
              }}
            >
              {p.pill}
              {p.pillDate ? <span style={{fontWeight: 700, opacity: 0.75}}>· {p.pillDate}</span> : null}
            </div>
            {p.corner ? <div style={{font: `400 46px "Gochi Hand"`, letterSpacing: 2}}>{p.corner}</div> : null}
          </div>

          {p.title ? (
            <div style={{...rise('title'), marginTop: 6}}>
              <div style={{font: `800 ${p.title.bigSize}px/1 ${fonts.ui}`, textTransform: 'uppercase', letterSpacing: -1}}>{p.title.big}</div>
              <div style={{font: `400 ${p.title.scriptSize}px/1.05 Kristi`, color: colors.sunset, marginLeft: 70, marginTop: 4}}>{p.title.script}</div>
            </div>
          ) : null}

          {p.hand ? <div style={{...rise('hand'), font: `400 44px/1.15 "Gochi Hand"`, letterSpacing: 1}}>{p.hand}</div> : null}

          {win ? (
            <div
              style={{
                ...rise('win'),
                border: `5px solid ${colors.ink}`,
                borderRadius: 34,
                background: colors.veryLightPink,
                boxShadow: `${shadowOf('win', 10)}px ${shadowOf('win', 10)}px 0 ${colors.ink}`,
                overflow: 'hidden',
              }}
            >
              <div style={{height: 72, background: colors.lilac, borderBottom: `5px solid ${colors.ink}`, display: 'flex', alignItems: 'center', padding: '0 28px', gap: 12}}>
                <Dots />
                <b style={{marginLeft: 'auto', font: `700 30px ${fonts.ui}`}}>{win.title}</b>
              </div>
              <div style={{padding: '26px 38px 34px', display: 'flex', flexDirection: 'column'}}>
                {win.logos.length ? (
                  <div style={{...rise('logos'), display: 'flex', alignItems: 'center', gap: 22, height: 90}}>
                    {win.logos.map((l, i) =>
                      l.src ? (
                        <Img key={i} src={staticFile(l.src)} style={{height: l.height}} />
                      ) : (
                        <span key={i} style={{font: `800 ${l.height}px ${fonts.ui}`, letterSpacing: -0.5, opacity: l.text === '×' ? 0.5 : 1}}>
                          {l.text}
                        </span>
                      ),
                    )}
                  </div>
                ) : null}
                {win.headline ? (
                  <div style={{...rise('headline'), font: `800 54px/1.06 ${fonts.ui}`, textTransform: 'uppercase', letterSpacing: -0.5, margin: '14px 0 6px'}}>{win.headline}</div>
                ) : null}

                {win.rows.map((r, i) => (
                  <div
                    key={i}
                    style={{
                      ...rise(`row${i}`),
                      display: 'flex',
                      alignItems: 'center',
                      gap: 20,
                      padding: '26px 0',
                      borderBottom: i < win.rows.length - 1 ? `3px dashed ${colors.lilac}` : 'none',
                    }}
                  >
                    <Num no={r.no} hot={r.hot} size={60} />
                    {r.logo ? <Img src={staticFile(r.logo)} style={{height: r.logoHeight, flex: 'none'}} /> : null}
                    {r.logoText ? <span style={{font: `800 36px ${fonts.ui}`, letterSpacing: -0.5, flex: 'none'}}>{r.logoText}</span> : null}
                    <div style={{marginLeft: 'auto', textAlign: 'right', maxWidth: 380, font: `500 30px/1.25 "Noto Sans"`}}>
                      <div style={{font: `800 33px/1.15 ${fonts.ui}`}}>{r.bold}</div>
                      {r.sub}
                    </div>
                  </div>
                ))}

                {win.sections.map((x, i) => (
                  <div key={i} style={{...rise(`sec${i}`), marginTop: 22}}>
                    <span style={{display: 'inline-block', font: `800 25px ${fonts.ui}`, letterSpacing: 2, background: colors.ink, color: colors.veryLightLilac, borderRadius: 10, padding: '5px 14px'}}>
                      {x.label}
                    </span>
                    <div style={{font: `500 38px/1.3 "Noto Sans"`, marginTop: 10}}>
                      <Rich text={x.text} />
                    </div>
                  </div>
                ))}

                {win.shifts.map((x, i) => (
                  <div
                    key={i}
                    style={{
                      ...rise(`shift${i}`),
                      display: 'flex',
                      gap: 22,
                      alignItems: 'flex-start',
                      padding: '24px 0',
                      borderBottom: i < win.shifts.length - 1 ? `3px dashed ${colors.lilac}` : 'none',
                    }}
                  >
                    <Num no={x.no} hot size={64} />
                    <div>
                      <div style={{font: `800 40px/1.1 ${fonts.ui}`, textTransform: 'uppercase'}}>{x.title}</div>
                      <div style={{font: `500 34px/1.3 "Noto Sans"`, marginTop: 8}}>
                        <Rich text={x.text} />
                        {x.note ? <i style={{opacity: 0.7}}> {x.note}</i> : null}
                      </div>
                    </div>
                  </div>
                ))}

                {win.stats.length ? (
                  <div style={{display: 'flex', gap: 16, marginTop: win.sections.length ? 30 : 6}}>
                    {win.stats.map((st, i) => (
                      <div
                        key={i}
                        style={{
                          ...rise(`stat${i}`),
                          flex: 1,
                          background: st.hot ? colors.sunset : colors.lightLilac,
                          border: `4px solid ${colors.ink}`,
                          borderRadius: 24,
                          padding: '20px 20px 22px',
                          boxShadow: `${shadowOf(`stat${i}`, 6)}px ${shadowOf(`stat${i}`, 6)}px 0 ${colors.ink}`,
                        }}
                      >
                        <div style={{font: `800 ${st.n.length > 9 ? 50 : 62}px/1 ${fonts.ui}`, whiteSpace: 'nowrap'}}>{statValue(st, `stat${i}`)}</div>
                        <div style={{font: `700 29px/1.25 "Noto Sans"`, marginTop: 10}}>{st.l}</div>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {p.why ? (
            <div
              style={{
                ...rise('why'),
                marginTop: 8,
                background: colors.lightLilac,
                border: `5px solid ${colors.ink}`,
                borderRadius: 30,
                padding: '24px 36px 30px',
                boxShadow: `${shadowOf('why', 8)}px ${shadowOf('why', 8)}px 0 ${colors.ink}`,
              }}
            >
              <div style={{font: `400 44px "Gochi Hand"`, letterSpacing: 2, opacity: 0.85}}>{p.why.label}</div>
              <div style={{font: `700 38px/1.3 "Noto Sans"`, marginTop: 6}}>{p.why.text}</div>
            </div>
          ) : null}

          {p.footer ? (
            <div style={{...rise('footer'), font: `400 46px/1.2 "Gochi Hand"`, letterSpacing: 1.5, textAlign: 'center', marginTop: 10}}>{p.footer}</div>
          ) : null}

          {p.source || p.wordmark ? (
            <div style={{...rise('source'), display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 4}}>
              <div style={{font: `500 25px/1.3 "Noto Sans"`, opacity: 0.7, maxWidth: 560}}>{p.source}</div>
              {p.wordmark ? (
                <div
                  style={{
                    position: 'relative',
                    font: `700 50px/1 ${fonts.wordmark}`,
                    color: colors.veryLightLilac,
                    WebkitTextStroke: `7px ${colors.ink}`,
                    paintOrder: 'stroke fill',
                    filter: `drop-shadow(3px 4px 0 ${colors.sunset}) drop-shadow(2px 2px 0 ${colors.bubblegum})`,
                  }}
                >
                  dudu<span style={{fontSize: 26}}>.exe</span>
                  <div style={{position: 'absolute', left: 4, right: 6, bottom: -12, height: 8, borderRadius: 6, background: colors.lilac}} />
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
