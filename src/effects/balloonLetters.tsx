import React from 'react';
import {interpolate, random, useCurrentFrame, useVideoConfig} from 'remotion';
import {bounceSettle, colors, fonts} from '../brand';

// The chrome balloon letters (2026-11-22, first made for the hook title of "Reel Analysis"). In their own small file so
// both the graphic "balloonTitle" and a normal text box (props.letters = "balloonChrome") draw the same letters.
const ink = colors.darkPurple;
const lim = (x: number) => Math.max(0, Math.min(1, x));
const eIn = (x: number) => x * x * x;
const pop = (t: number, at: number, dur: number) => (t < at ? 0 : bounceSettle(lim((t - at) / dur)));

export const Letter: React.FC<{ch: string; size: number; t: number; at: number; i: number; float: number; ready: boolean; font?: string; weight?: number}> = ({ch, size, t, at, i, float, ready, font = fonts.title, weight}) => {
  if (ch === ' ') return <span style={{display: 'inline-block', width: size * 0.24}} />;
  const p = ready ? 1 : pop(t, at, 0.34);
  const puff = ready ? 0 : Math.sin(lim((t - at) / 0.34) * Math.PI) * 0.12;
  const up = t > float ? eIn(lim((t - float - random(`f${i}`) * 0.12) / 0.5)) : 0;
  const rot = (random(`r${i}${ch}`) - 0.5) * 9 + Math.sin(t * 2.4 + i) * 1.6;
  const dy = (random(`y${i}`) - 0.5) * size * 0.05 + Math.sin(t * 2 + i * 0.8) * 3;
  return (
    <span
      style={{
        display: 'inline-block',
        marginLeft: -size * 0.035,
        marginRight: -size * 0.02,
        padding: `0 ${size * 0.06}px`,
        marginInline: `${-size * 0.08}px`,
        transform: `translate(${Math.sin(i * 2.1) * 60 * up}px, ${dy - up * 1100}px) rotate(${rot + up * (i % 2 ? 30 : -30)}deg) scale(${p * (1 + puff)}, ${p * (1 - puff * 0.6)})`,
        transformOrigin: '50% 80%',
        opacity: p > 0 ? 1 : 0,
        filter: 'url(#duduBalloon)',
        fontFamily: font,
        fontWeight: weight,
        fontSize: size,
        lineHeight: 1.16,
        color: 'transparent',
        backgroundImage: `linear-gradient(178deg, #FFFFFF 20%, ${colors.lightLilacNew} 32%, #FFFFFF 42%, ${colors.lilacNew} 52%, ${colors.lightLilacNew} 60%, #9D6BE8 70%, #6C3BC4 80%, ${colors.lilacNew} 90%)`,
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
      }}
    >
      {ch}
    </span>
  );
};

export const BalloonFilter: React.FC<{t: number}> = ({t}) => (
  <svg width={0} height={0} style={{position: 'absolute'}}>
    <defs>
      <filter id="duduBalloon" x="-15%" y="-15%" width="130%" height="135%" colorInterpolationFilters="sRGB">
        <feMorphology in="SourceAlpha" operator="dilate" radius={2} result="fat" />
        <feGaussianBlur in="fat" stdDeviation={6.5} result="bump" />
        <feDiffuseLighting in="bump" surfaceScale={9} diffuseConstant={1.05} lightingColor="#EDE2FF" result="dif">
          <feDistantLight azimuth={250 + Math.sin(t * 1.6) * 30} elevation={52} />
        </feDiffuseLighting>
        <feSpecularLighting in="bump" surfaceScale={10} specularConstant={1.25} specularExponent={26} lightingColor="#FFFFFF" result="spec">
          <feDistantLight azimuth={236 + Math.sin(t * 2) * 46} elevation={44} />
        </feSpecularLighting>
        <feSpecularLighting in="bump" surfaceScale={9} specularConstant={0.7} specularExponent={18} lightingColor="#B98CFF" result="rim">
          <feDistantLight azimuth={70} elevation={26} />
        </feSpecularLighting>
        <feComposite in="dif" in2="SourceGraphic" operator="arithmetic" k1={0.95} k2={0.06} k3={0.12} k4={0} result="vol" />
        <feComposite in="vol" in2="fat" operator="in" result="volIn" />
        <feComposite in="spec" in2="fat" operator="in" result="specIn" />
        <feComposite in="rim" in2="fat" operator="in" result="rimIn" />
        <feBlend in="rimIn" in2="volIn" mode="screen" result="b1" />
        <feBlend in="specIn" in2="b1" mode="screen" result="body" />
        <feMorphology in="SourceAlpha" operator="dilate" radius={6} result="edgeA" />
        <feFlood floodColor={ink} result="ef" />
        <feComposite in="ef" in2="edgeA" operator="in" result="edge" />
        <feGaussianBlur in="edgeA" stdDeviation={7} result="sh" />
        <feOffset in="sh" dy={8} result="sh2" />
        <feFlood floodColor="#1E0D42" floodOpacity={0.55} result="sf" />
        <feComposite in="sf" in2="sh2" operator="in" result="shadow" />
        <feMerge>
          <feMergeNode in="shadow" />
          <feMergeNode in="edge" />
          <feMergeNode in="body" />
        </feMerge>
      </filter>
    </defs>
  </svg>
);

// The words of a normal text box drawn as balloons. Line breaks, long lines that wrap, font, size, line spacing, letter
// spacing and alignment come from the text box. Without an In animation, line 1 is there from the first frame and the
// other lines puff up letter by letter; without an Out animation the letters float up and away in the last 2/3 second.
export const BalloonWords: React.FC<{
  text: string;
  font: string;
  weight: number;
  size: number;
  lineHeight: number;
  align: 'left' | 'center' | 'right';
  lineOne: number;
  ownIn: boolean;
  ownOut: boolean;
  look?: (i: number) => React.CSSProperties;
}> = ({text, font, weight, size, lineHeight, align, lineOne, ownIn, ownOut, look}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const t = frame / fps;
  const float = ownOut ? Math.max(0, durationInFrames / fps - 2 / 3) : Infinity;
  const lines = text.split('\n');
  const first = Array.from(lines[0]).length;
  let k = 0; // counts the letters of all lines (a letter keeps its tilt)
  let c = 0; // place of the letter in the whole text, line breaks included
  return (
    <>
      <BalloonFilter t={t} />
      {lines.map((line, li) => {
        const s = li === 0 && lines.length > 1 ? size * lineOne : size;
        const out: React.ReactNode[] = [];
        line.split(/( )/).forEach((word, wi) => {
          const letters = Array.from(word).map((ch) => {
            const i = k++;
            const l = <Letter key={i} ch={ch} size={s} t={t} i={i} at={li === 0 ? 0 : 0.04 + (i - first) * 0.017} ready={li === 0 || !ownIn} float={float} font={font} weight={weight} />;
            const css = look?.(c);
            c++;
            return css ? <span key={i} style={{display: 'inline-block', ...css}}>{l}</span> : l;
          });
          out.push(
            <div key={wi} style={{display: 'flex', alignItems: 'center', flexShrink: 0, height: s * lineHeight, whiteSpace: 'pre'}}>
              {letters}
            </div>,
          );
        });
        c++;
        return (
          <div key={li} style={{display: 'flex', flexWrap: 'wrap', minHeight: s * lineHeight, justifyContent: align === 'left' ? 'flex-start' : align === 'right' ? 'flex-end' : 'center'}}>
            {out}
          </div>
        );
      })}
    </>
  );
};
