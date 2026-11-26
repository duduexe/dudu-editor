import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, easeOut, fonts, hardShadow, outline} from '../brand';
import {clamp, exit, toFrames} from '../anim';

// A generic phone in Dudu colors (not a copy of any phone maker's design).
export const phoneMessagesSchema = z.object({
  contact: z.string().default('Claude').describe('Name in the pill at the top of the phone.'),
  messages: z
    .array(z.object({from: z.enum(['me', 'them']), text: z.string().min(1)}))
    .min(1)
    .max(6),
  firstAt: z.number().min(0).default(0.6).describe('Seconds after the item starts when the first bubble appears.'),
  gap: z.number().positive().default(1.1).describe('Seconds between bubbles.'),
  typing: z.number().min(0).default(0.7).describe('Typing dots shown before each "them" bubble, in seconds.'),
  highlight: z.number().int().min(-1).default(-1).describe('Index of the Sunset bubble; -1 = none.'),
  y: z.number().default(300),
});

const PHONE_W = 600;
const PHONE_H = 940;
const SCREEN_PAD = 22;
const HEADER_H = 120;

// One "me" bubble, one "them" bubble, or the typing dots.
const Bubble: React.FC<{mine: boolean; hl: boolean; pop: number; children: React.ReactNode}> = ({mine, hl, pop, children}) => (
  <div style={{display: 'flex', justifyContent: mine ? 'flex-end' : 'flex-start'}}>
    <div
      style={{
        maxWidth: '82%',
        padding: '18px 26px',
        borderRadius: 34,
        borderBottomRightRadius: mine ? 10 : 34,
        borderBottomLeftRadius: mine ? 34 : 10,
        background: hl ? colors.sunset : mine ? colors.lilac : colors.lightLilac,
        fontFamily: fonts.caption,
        // Regular weight in the bubbles; the contact name stays bold.
        fontWeight: 400,
        fontSize: 38,
        letterSpacing: -1,
        lineHeight: '46px',
        color: colors.ink,
        transformOrigin: mine ? 'bottom right' : 'bottom left',
        scale: pop,
        opacity: Math.min(1, pop * 4),
      }}
    >
      {children}
    </div>
  </div>
);

export const PhoneMessages: React.FC<z.infer<typeof phoneMessagesSchema>> = ({contact, messages, firstAt, gap, typing, highlight, y}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = toFrames(fps);
  const out = exit(frame, durationInFrames - s(0.35), durationInFrames, easeIn);
  const shadow = interpolate(frame, [s(0.15), s(0.45)], [0, hardShadow + 4], {...clamp, easing: bounceSettle});

  // "them" bubbles wait for their typing dots first.
  let t = firstAt;
  const times = messages.map((m) => {
    const dotsAt = m.from === 'them' && typing > 0 ? t : -1;
    const at = dotsAt >= 0 ? t + typing : t;
    t = at + gap;
    return {dotsAt, at};
  });

  // Each bubble is about 100 px tall per line; when the list grows past the screen, it scrolls up.
  const listH = PHONE_H - SCREEN_PAD * 2 - HEADER_H - 40;
  const heights = messages.map((m) => 62 + 44 * Math.ceil(m.text.length / 18) + 16);
  const shown = times.filter((x) => frame >= s(x.at)).length;
  const used = heights.slice(0, shown).reduce((a, b) => a + b, 0) + (times.some((x, i) => i >= shown && x.dotsAt >= 0 && frame >= s(x.dotsAt)) ? 100 : 0);
  const lastAt = shown > 0 ? s(times[shown - 1].at) : 0;
  const scroll = Math.max(0, used - listH) * 1;
  const prevScroll = Math.max(0, used - heights[Math.max(0, shown - 1)] - listH);
  const scrollNow = interpolate(frame, [lastAt, lastAt + s(0.3)], [prevScroll, scroll], {...clamp, easing: easeOut});

  return (
    <AbsoluteFill style={{opacity: out.opacity, translate: frame < s(0.4) ? undefined : out.translate}}>
      <div
        style={{
          position: 'absolute',
          left: (1080 - PHONE_W) / 2,
          top: y,
          width: PHONE_W,
          height: PHONE_H,
          boxSizing: 'border-box',
          padding: SCREEN_PAD,
          borderRadius: 86,
          background: colors.ink,
          boxShadow: `${shadow}px ${shadow}px 0 ${colors.lilac}`,
          translate: interpolate(frame, [0, s(0.45)], ['0px 260px', '0px 0px'], {...clamp, easing: bounceSettle}),
          opacity: interpolate(frame, [0, 3], [0, 1], clamp),
        }}
      >
        <div style={{position: 'relative', width: '100%', height: '100%', borderRadius: 66, background: colors.veryLightLilac, overflow: 'hidden'}}>
          {/* Header: speaker notch + contact name, on white */}
          <div style={{height: HEADER_H, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', gap: 10, background: '#FFFFFF', borderBottom: `3px solid ${colors.lightLilac}`}}>
            <div style={{position: 'absolute', top: 18, width: 120, height: 26, borderRadius: 99, background: colors.ink}} />
            <div style={{display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14}}>
              <div style={{width: 40, height: 40, borderRadius: 99, background: colors.lilac}} />
              <div style={{fontFamily: fonts.caption, fontWeight: 700, fontSize: 36, letterSpacing: -1, color: colors.sunset}}>{contact}</div>
            </div>
          </div>
          <div style={{position: 'absolute', left: 24, right: 24, top: HEADER_H + 24, display: 'flex', flexDirection: 'column', gap: 16, translate: `0px ${-scrollNow}px`}}>
            {messages.map((m, i) => {
              const {dotsAt, at} = times[i];
              const showDots = dotsAt >= 0 && frame >= s(dotsAt) && frame < s(at);
              if (showDots) {
                const pop = interpolate(frame, [s(dotsAt), s(dotsAt) + s(0.25)], [0, 1], {...clamp, easing: bounceSettle});
                return (
                  <Bubble key={i} mine={false} hl={false} pop={pop}>
                    <div style={{display: 'flex', gap: 10, padding: '10px 4px'}}>
                      {[0, 1, 2].map((d) => (
                        <div key={d} style={{width: 18, height: 18, borderRadius: 99, background: colors.ink, opacity: 0.35 + 0.65 * Math.max(0, Math.sin(((frame - d * 4) / fps) * Math.PI * 3))}} />
                      ))}
                    </div>
                  </Bubble>
                );
              }
              if (frame < s(at)) return null;
              const pop = interpolate(frame, [s(at), s(at) + s(0.3)], [0.4, 1], {...clamp, easing: bounceSettle});
              return (
                <Bubble key={i} mine={m.from === 'me'} hl={i === highlight} pop={pop}>
                  {m.text}
                </Bubble>
              );
            })}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
