import React from 'react';
import {z} from 'zod';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, easeIn, easeOut, fonts, hardShadow, outline, safe} from '../brand';

export const promptBoxSchema = z.object({
  label: z.string().default('EXP #01').describe('Pill above the box. Empty string hides it.'),
  prompt: z.string().min(1).describe('The prompt that types in.'),
  highlight: z.string().default('').describe('Part of the prompt that gets a light lilac marker after typing.'),
  charsPerSecond: z.number().positive().default(18),
  typeDelay: z.number().min(0).default(0.6).describe('Seconds after the item starts before typing begins.'),
  sendAt: z.number().min(0).default(4.2).describe('Seconds after the item starts when the send button is pressed.'),
  note: z.string().default('').describe('Handwritten note that pops in after sending. Empty string hides it.'),
  band: z.boolean().default(true).describe('Very light lilac band behind the box, as in the overlay mockup.'),
  tone: z.enum(['light', 'dark']).default('light').describe('dark = a dark purple glass box with light text and a solid orange label, easy to read over a bright screen recording.'),
  fontSize: z.number().positive().default(52).describe('Size of the prompt text in px.'),
});

export type PromptBoxProps = z.infer<typeof promptBoxSchema>;

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const BOX_TOP = 380;
const BOX_WIDTH = 1080 - safe.side * 2;

export const PromptBox: React.FC<PromptBoxProps> = ({label, prompt, highlight, charsPerSecond, typeDelay, sendAt, note, band, tone, fontSize}) => {
  const dark = tone === 'dark';
  const textColor = dark ? colors.lilacMist : colors.ink;
  const rim = dark ? colors.lilacNew : colors.ink;
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = (sec: number) => Math.round(sec * fps);

  const typed = Math.max(0, Math.min(prompt.length, Math.floor(((frame - s(typeDelay)) / fps) * charsPerSecond)));
  const typingDone = s(typeDelay) + Math.ceil((prompt.length / charsPerSecond) * fps);
  const isTyping = frame >= s(typeDelay) && frame < typingDone;
  const cursorOn = isTyping || Math.floor(frame / s(0.5)) % 2 === 0;
  const sent = frame >= s(sendAt);

  const hlStart = prompt.indexOf(highlight);
  const hlEnd = highlight && hlStart >= 0 ? hlStart + highlight.length : -1;
  const exitStart = durationInFrames - s(0.45);

  const renderChar = (ch: string, i: number) => {
    const inHl = i >= hlStart && i < hlEnd;
    return (
      <span key={i} style={{color: i < typed ? textColor : 'transparent'}} data-hl={inHl || undefined}>
        {ch}
      </span>
    );
  };

  const before = hlEnd > 0 ? prompt.slice(0, hlStart) : prompt;
  const hlText = hlEnd > 0 ? prompt.slice(hlStart, hlEnd) : '';
  const after = hlEnd > 0 ? prompt.slice(hlEnd) : '';
  const cursor = (
    <span
      style={{
        display: 'inline-block',
        width: 6,
        height: fontSize + 4,
        marginLeft: 2,
        marginRight: -8,
        verticalAlign: '-8px',
        background: cursorOn && !sent ? textColor : 'transparent',
      }}
    />
  );
  // Characters that are not typed yet stay in the layout (transparent) so the box never jumps.
  const chars = (text: string, offset: number) => text.split('').map((ch, i) => renderChar(ch, i + offset));
  const withCursor = (text: string, offset: number) => {
    if (typed < offset || typed > offset + text.length) return chars(text, offset);
    const cut = typed - offset;
    return [...chars(text.slice(0, cut), offset), <React.Fragment key="cursor">{cursor}</React.Fragment>, ...chars(text.slice(cut), offset + cut)];
  };

  return (
    <AbsoluteFill
      style={{
        translate: interpolate(frame, [exitStart, durationInFrames], ['0px 0px', '0px -160px'], {...clamp, easing: easeIn}),
        opacity: interpolate(frame, [exitStart, durationInFrames], [1, 0], clamp),
      }}
    >
      {band ? (
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: 1080,
            height: 760,
            background: colors.veryLightLilac,
            borderBottom: `${outline}px solid ${colors.ink}`,
            translate: interpolate(frame, [0, s(0.4)], ['0px -780px', '0px 0px'], {...clamp, easing: easeOut}),
          }}
        />
      ) : null}

      {label ? (
        <div
          style={{
            position: 'absolute',
            left: safe.side,
            // Dark tone: the solid label sits on the top edge of the box, in front of it.
            top: dark ? 318 : 270,
            marginLeft: dark ? 36 : 0,
            zIndex: dark ? 2 : undefined,
            background: dark ? colors.orange : undefined,
            padding: '10px 30px',
            borderRadius: 999,
            border: `${outline}px solid ${colors.ink}`,
            fontFamily: fonts.ui,
            fontWeight: 800,
            fontSize: 44,
            letterSpacing: 3,
            color: colors.ink,
            translate: interpolate(frame, [s(0.15), s(0.55)], ['0px 60px', '0px 0px'], {...clamp, easing: bounceSettle}),
            scale: interpolate(frame, [s(0.15), s(0.55)], [0.6, 1], {...clamp, easing: bounceSettle}),
            opacity: interpolate(frame, [s(0.15), s(0.25)], [0, 1], clamp),
            transformOrigin: 'left center',
          }}
        >
          {label}
        </div>
      ) : null}

      <div
        style={{
          position: 'absolute',
          left: safe.side,
          top: BOX_TOP,
          width: BOX_WIDTH,
          translate: interpolate(frame, [s(0.25), s(0.65)], ['0px 140px', '0px 0px'], {...clamp, easing: bounceSettle}),
          scale: interpolate(frame, [s(0.25), s(0.65)], [0.85, 1], {...clamp, easing: bounceSettle}),
          opacity: interpolate(frame, [s(0.25), s(0.35)], [0, 1], clamp),
        }}
      >
        <div
          style={{
            position: 'relative',
            boxSizing: 'border-box',
            padding: dark ? '56px 36px 38px 44px' : '34px 140px 34px 40px',
            borderRadius: 40,
            background: dark ? `linear-gradient(160deg, rgba(255,255,255,0.16), rgba(255,255,255,0) 42%), ${colors.darkPurple}` : colors.veryLightLilac,
            border: `${outline}px solid ${rim}`,
            // Secondary layer: the hard Lilac shadow lands after the box.
            boxShadow: dark ? '0 18px 46px rgba(69,39,133,0.45), inset 0 2px 0 rgba(255,255,255,0.35)' : `${interpolate(frame, [s(0.4), s(0.7)], [0, hardShadow + 4], {...clamp, easing: bounceSettle})}px ${interpolate(frame, [s(0.4), s(0.7)], [0, hardShadow + 4], {...clamp, easing: bounceSettle})}px 0 ${colors.lilac}`,
            fontFamily: fonts.ui,
            fontWeight: dark ? 700 : 800,
            fontSize,
            lineHeight: 1.35,
            // Ambient layer: a very slow float.
            translate: `0px ${Math.sin(frame / (fps * 0.8)) * 3}px`,
          }}
        >
          <span>{withCursor(before, 0)}</span>
          {hlText ? (
            <span
              style={{
                borderRadius: 12,
                padding: '0 6px',
                margin: '0 -6px',
                backgroundImage: `linear-gradient(${dark ? colors.neonPurple : colors.lightLilac}, ${dark ? colors.neonPurple : colors.lightLilac})`,
                backgroundRepeat: 'no-repeat',
                backgroundSize: `${interpolate(frame, [typingDone + s(0.15), typingDone + s(0.45)], [0, 100], {...clamp, easing: easeOut})}% 100%`,
                boxDecorationBreak: 'clone',
                WebkitBoxDecorationBreak: 'clone',
              }}
            >
              {withCursor(hlText, before.length)}
            </span>
          ) : null}
          <span>{withCursor(after, before.length + hlText.length)}</span>

          {/* Send button: the one Sunset highlight in the scene. */}
          <div
            style={{
              position: 'absolute',
              right: 28,
              bottom: 26,
              width: 88,
              height: 88,
              borderRadius: 999,
              background: frame >= typingDone ? colors.sunset : colors.lightLilac,
              border: `${outline}px solid ${rim}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              scale: interpolate(frame, [s(sendAt), s(sendAt + 0.1), s(sendAt + 0.35)], [1, 0.8, 1], {...clamp, easing: bounceSettle}),
            }}
          >
            <svg width="40" height="40" viewBox="0 0 24 24">
              <path d="M12 20V5M5 11l7-7 7 7" stroke={colors.ink} strokeWidth={3.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </div>
      </div>

      {note ? (
        <div
          style={{
            position: 'absolute',
            right: safe.side + 10,
            top: 268,
            fontFamily: fonts.handwritten,
            fontSize: 76,
            color: colors.sunset,
            letterSpacing: 2,
            translate: interpolate(frame, [s(sendAt + 0.15), s(sendAt + 0.55)], ['0px 50px', '0px 0px'], {...clamp, easing: bounceSettle}),
            scale: interpolate(frame, [s(sendAt + 0.15), s(sendAt + 0.55)], [0.5, 1], {...clamp, easing: bounceSettle}),
            opacity: interpolate(frame, [s(sendAt + 0.15), s(sendAt + 0.25)], [0, 1], clamp),
          }}
        >
          {note}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
