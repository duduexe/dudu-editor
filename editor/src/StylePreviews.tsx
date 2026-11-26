import React, {useRef, useState} from 'react';
import {staticFile} from 'remotion';
import {api} from './store';
import {DEMO, demoStill} from './demo';
import type {Props} from './types';

// Previews for the rows of the full library that had none (the user "do all the previews of the stuff
// missing including videography"): the caption ideas, every videography style and the voice effects.
// The styles are small drawn samples of the look on the demo clip, our own interpretation of each description.

const norm = (s: string) => s.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]/g, '');

// Caption looks that were ideas only: drawn with the same caption code, styles chosen from each description.
const yellow = '#FFE14D';
export const captionIdeas: Record<string, Props> = {
  [norm('One-word yellow uppercase tall captions')]: {template: 'word', font: '"Noto Sans"', weight: 900, size: 92, color: yellow, uppercase: true, letterSpacing: -3, softShadow: false, stroke: {on: true, width: 4, color: '#1A1A1A'}},
  [norm('White uppercase captions on the split line')]: {template: 'sentence', font: 'Poppins', weight: 800, size: 54, color: '#FFFFFF', uppercase: true, softShadow: true},
  [norm('Big word captions with a yellow second word')]: {template: 'sentence', font: 'Poppins', weight: 800, size: 84, color: '#FFFFFF', highlightCurrent: true, highlightColor: yellow},
  [norm('Small purple glowing captions')]: {template: 'sentence', font: 'Poppins', weight: 700, size: 46, color: '#E6D5FA', glow: {on: true, color: '#9B30FF', size: 22, strength: 2}, softShadow: false},
  [norm('Yellow serif pop words with small subtitles')]: {template: 'mixed', size: 62, color: yellow},
  [norm('Italic serif plus bold sans, 1 to 3 words at chest height')]: {template: 'mixed', size: 66},
};

const Still: React.FC<{style?: React.CSSProperties; className?: string}> = ({style, className}) => <img className={`sp-still ${className ?? ''}`} src={demoStill} alt="" style={style} />;
const Word: React.FC<{children: React.ReactNode; style?: React.CSSProperties; className?: string}> = ({children, style, className}) => (
  <div className={`sp-word ${className ?? ''}`} style={style}>
    {children}
  </div>
);

// 7.1 Visual style: how the video looks. The demo person is part of each look (the user "making the
// subject part of it rather than just overlaying"): their cut-out (a see-through still) is graded, drawn or framed in
// the style; a flat style is shown as a drawing without them.
const CUT = staticFile('media/influencer/stills/261104_influencer_cutout_still_v01.png');
const Cut: React.FC<{style?: React.CSSProperties; className?: string; src?: string}> = ({style, className, src = CUT}) => <img className={`sp-still ${className ?? ''}`} src={src} alt="" style={style} />;
// A pattern that only shows inside their outline (their cut-out is its mask).
const InHer: React.FC<{background: string; style?: React.CSSProperties}> = ({background, style}) => (
  <div className="sp-fill" style={{background, WebkitMaskImage: `url(${CUT})`, maskImage: `url(${CUT})`, WebkitMaskSize: 'cover', maskSize: 'cover', WebkitMaskPosition: 'center', maskPosition: 'center', ...style}} />
);
const sticker = 'drop-shadow(3px 0 0 #fff) drop-shadow(-3px 0 0 #fff) drop-shadow(0 3px 0 #fff) drop-shadow(0 -3px 0 #fff)';
const visual: Record<string, () => React.ReactElement> = {
  dudulook: () => (
    <div className="sp" style={{background: 'radial-gradient(circle at 50% 30%, #fff, #F3EDFF 55%, #C5A1F4)'}}>
      <div className="sp-fill sp-floor" />
      <div className="sp-card" style={{left: '6%', top: '14%', rotate: '-6deg'}}>
        <i />
        <b />
        <b style={{width: '60%'}} />
      </div>
      <div className="sp-pill" style={{right: '6%', top: '20%', background: '#EF9C54', color: '#452785'}}>NEW</div>
      <Cut style={{filter: 'drop-shadow(0 8px 10px rgba(69,39,133,.35))'}} />
      <Word style={{bottom: '9%', color: '#E6D5FA', fontFamily: 'Poppins', fontWeight: 800, textShadow: '0 2px 6px #452785'}}>
        this is <i style={{fontFamily: '"Instrument Serif"', color: '#EF9C54'}}>how</i>
      </Word>
    </div>
  ),
  // The same studio stage as Dudu look, in neutral greys.
  reelstalkinghead: () => (
    <div className="sp" style={{background: 'radial-gradient(circle at 50% 32%, #ffffff, #efebe6 50%, #cfc8bf 120%)'}}>
      <div className="sp-fill sp-floor sp-floor-neutral" />
      <div className="sp-shape" style={{left: '14%', top: '20%', width: '72%', aspectRatio: '1', borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,255,255,.9), transparent 70%)'}} />
      <Cut style={{filter: 'drop-shadow(0 8px 10px rgba(60,50,40,.3))'}} />
      <div className="sp-hook">3 things nobody tells you</div>
      <Word style={{top: '58%', color: '#fff', fontFamily: 'Poppins', fontWeight: 800, fontSize: 'max(12px, 13cqw)', WebkitTextStroke: '1.5px #000', paintOrder: 'stroke fill', textShadow: '0 2px 0 #000'}}>
        this is <span style={{color: '#FFE14D'}}>HOW</span>
      </Word>
      <div className="sp-emoji">👀</div>
      <div className="sp-progress">
        <i />
      </div>
    </div>
  ),
  tealandorangecinematicgrade: () => (
    <div className="sp" style={{background: '#000'}}>
      <Still style={{filter: 'contrast(1.2) saturate(0.7) hue-rotate(160deg) brightness(0.8)'}} />
      <Cut style={{filter: 'sepia(0.35) saturate(1.5) contrast(1.15) hue-rotate(-8deg)'}} />
      <div className="sp-bars" />
    </div>
  ),
  flatdesign: () => (
    <div className="sp sp-flat" style={{background: '#C5A1F4'}}>
      <div className="sp-shape" style={{left: '20%', top: '18%', width: '60%', aspectRatio: '1', borderRadius: '50%', background: '#EF9C54'}} />
      <div className="sp-shape" style={{left: 0, right: 0, bottom: 0, height: '38%', background: '#452785'}} />
      <div className="sp-shape sp-flat-person" style={{left: '36%', bottom: '30%', width: '28%', height: '34%'}}>
        <i />
        <b />
      </div>
      <Word style={{top: '6%', color: '#452785', fontFamily: 'Poppins', fontWeight: 800}}>FLAT</Word>
    </div>
  ),
  papercraftcollage: () => (
    <div className="sp sp-collage">
      {/* Torn paper layers in brand colours, each with a white fibrous edge under it. */}
      <div className="sp-tornpaper" style={{left: '-6%', top: '8%', width: '70%', height: '34%', rotate: '-7deg', background: '#C5A1F4'}} />
      <div className="sp-tornpaper" style={{left: '38%', top: '30%', width: '72%', height: '36%', rotate: '5deg', background: '#EF9C54'}} />
      <div className="sp-tornpaper sp-halfpaper" style={{left: '-4%', top: '58%', width: '64%', height: '30%', rotate: '-3deg'}} />
      <Cut style={{filter: `${sticker.replace(/3px/g, '4px')} drop-shadow(2px 6px 6px rgba(40,25,10,.45))`, rotate: '-3deg', scale: '0.92'}} />
      <div className="sp-tape" style={{left: '30%', top: '24%', rotate: '-24deg'}} />
      <div className="sp-tape" style={{right: '12%', top: '62%', rotate: '18deg'}} />
      <div className="sp-ransom">
        {['P', 'A', 'P', 'E', 'R'].map((l, i) => (
          <span key={i} className={`r${i}`}>
            {l}
          </span>
        ))}
      </div>
      <svg className="sp-fill" viewBox="0 0 90 160">
        <path d="M70 18 l2 5 l5 0.5 l-4 3 l1.5 5 l-4.5 -3 l-4.5 3 l1.5 -5 l-4 -3 l5 -0.5 z" fill="#E7EE65" stroke="#452785" strokeWidth="1" />
      </svg>
    </div>
  ),
  vintageplateandengraving: () => (
    <div className="sp" style={{background: '#F1E8D3'}}>
      <Word style={{top: '6%', color: '#2E4B36', fontFamily: '"DejaVu Serif", serif', letterSpacing: 2}}>PLATE VII</Word>
      <Cut style={{filter: 'grayscale(1) sepia(0.7) contrast(1.6) brightness(1.05)', mixBlendMode: 'multiply'}} />
      <InHer background="repeating-linear-gradient(115deg, rgba(46,75,54,.35) 0 1px, transparent 1px 3px)" style={{mixBlendMode: 'multiply'}} />
      <div className="sp-stamp">SEE MORE</div>
    </div>
  ),
  retrohalftone: () => (
    <div className="sp" style={{background: '#F4E27A'}}>
      <div className="sp-fill" style={{background: 'radial-gradient(circle, rgba(0,0,0,.12) 30%, transparent 32%) 0 0/8px 8px'}} />
      <Cut style={{filter: 'grayscale(1) contrast(1.9) brightness(1.1)'}} />
      <InHer background="radial-gradient(rgba(0,0,0,.6) 30%, transparent 34%) 0 0/5px 5px" style={{mixBlendMode: 'multiply'}} />
      <div className="sp-pill" style={{left: '8%', bottom: '12%', background: '#111', color: '#F4E27A', borderRadius: 4, fontFamily: '"DejaVu Serif", serif'}}>The real reason</div>
    </div>
  ),
  handdrawncrayon: () => (
    <div className="sp" style={{background: '#FFF8EC'}}>
      <svg className="sp-fill" viewBox="0 0 90 160" preserveAspectRatio="none">
        <path d="M6 92 Q45 22 84 92" fill="none" stroke="#EF9C54" strokeWidth="6" strokeLinecap="round" opacity="0.9" />
        <path d="M12 92 Q45 34 78 92" fill="none" stroke="#E7EE65" strokeWidth="5" strokeLinecap="round" />
        <path d="M18 92 Q45 46 72 92" fill="none" stroke="#C5A1F4" strokeWidth="5" strokeLinecap="round" />
        <circle cx="14" cy="22" r="7" fill="#EF9C54" />
      </svg>
      <Cut style={{filter: 'saturate(1.2) drop-shadow(2px 0 0 #9B30FF) drop-shadow(-2px 0 0 #9B30FF) drop-shadow(0 -2px 0 #9B30FF)'}} />
      <svg className="sp-fill" viewBox="0 0 90 160" preserveAspectRatio="none">
        <path d="M0 158 l6 -10 l4 10 l5 -12 l4 12 l6 -9 l4 9 l6 -11 l5 11 l6 -10 l4 10 l6 -12 l5 12 l6 -9 l4 9 l6 -10 l3 10" fill="none" stroke="#9FD356" strokeWidth="3" />
      </svg>
      <Word style={{bottom: '14%', color: '#E6D5FA', fontSize: 11, textShadow: '0 0 6px #9B30FF, 0 0 12px #9B30FF'}}>this is how</Word>
    </div>
  ),
  animeandmanga: () => (
    <div className="sp" style={{background: '#fff'}}>
      <div className="sp-fill sp-speedlines" />
      <Cut style={{filter: 'grayscale(1) contrast(3) brightness(1.15) drop-shadow(2px 0 0 #000) drop-shadow(-2px 0 0 #000) drop-shadow(0 -2px 0 #000)'}} />
      <div className="sp-bubble">!!</div>
    </div>
  ),
  cyberpunkandsynthwave: () => (
    <div className="sp" style={{background: 'linear-gradient(#120326, #3a0b5c 60%, #120326)'}}>
      <div className="sp-shape" style={{left: '18%', top: '10%', width: '64%', aspectRatio: '1', borderRadius: '50%', background: 'linear-gradient(#FFE14D, #EF5C9C)'}} />
      <div className="sp-fill sp-neongrid" />
      <Cut style={{filter: 'hue-rotate(250deg) saturate(1.6) contrast(1.15) brightness(0.85) drop-shadow(3px 0 0 #00F0FF) drop-shadow(-3px 0 0 #ff3fd1)'}} />
      <Word style={{bottom: '8%', color: '#00F0FF', fontFamily: 'Silkscreen, monospace', textShadow: '0 0 8px #00F0FF'}}>NEON</Word>
    </div>
  ),
  // Art Deco as a moving poster, without the person:
  // a gold sun rises over a stepped skyline, the sunburst turns slowly, windows twinkle, the title shines.
  artdecoandartnouveau: () => (
    <div className="sp sp-deco2" style={{background: 'linear-gradient(#0b0b0d, #14151c 60%, #0b0b0d)'}}>
      <svg className="sp-fill" viewBox="0 0 90 160" preserveAspectRatio="none">
        <defs>
          <linearGradient id="spdeco-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#F6E3A1" />
            <stop offset="0.5" stopColor="#D4AF37" />
            <stop offset="1" stopColor="#8C6A1C" />
          </linearGradient>
          <clipPath id="spdeco-in">
            <path d="M9 151 V37 H15 V29 H23 V21 H67 V29 H75 V37 H81 V151 Z" />
          </clipPath>
        </defs>
        <g clipPath="url(#spdeco-in)">
          {/* Sunburst rays turning slowly around the sun. */}
          <g className="sp-rays">
            {Array.from({length: 24}, (_, i) => {
              const a = (Math.PI * 2 * i) / 24;
              return <line key={i} x1="45" y1="104" x2={45 + Math.cos(a) * 110} y2={104 + Math.sin(a) * 110} stroke="url(#spdeco-gold)" strokeWidth={i % 2 ? 0.5 : 1.3} opacity="0.5" />;
            })}
          </g>
          {/* The sun rises behind the skyline. */}
          <g className="sp-decosun">
            <circle cx="45" cy="104" r="22" fill="url(#spdeco-gold)" />
            {[0, 1, 2, 3].map((k) => (
              <rect key={k} x="20" y={98 + k * 5} width="50" height="1.6" fill="#14151c" />
            ))}
          </g>
          {/* Stepped skyline: a tall spire in the middle, lower towers on each side. */}
          <path
            d="M9 151 V118 H16 V108 H20 V100 H26 V112 H31 V92 H35 V84 H38 V70 H41 V58 L45 44 L49 58 V70 H52 V84 H55 V92 H59 V112 H64 V100 H70 V108 H74 V118 H81 V151 Z"
            fill="#0b0b0d"
            stroke="url(#spdeco-gold)"
            strokeWidth="1"
            strokeLinejoin="miter"
          />
          <path d="M45 44 V151 M41 70 H49 M38 84 H52" stroke="url(#spdeco-gold)" strokeWidth="0.5" opacity="0.7" />
          {[
            [43, 76], [46.5, 76], [43, 90], [46.5, 90], [33, 98], [56, 98], [22, 106], [66, 106], [28, 118], [61, 118], [43, 104], [46.5, 104], [13, 124], [76, 124], [43, 118], [46.5, 118],
          ].map(([x, y], k) => (
            <rect key={k} className={`sp-win w${k % 4}`} x={x} y={y} width="1.6" height="2.4" fill="#F6E3A1" />
          ))}
          {/* Chevrons on the ground. */}
          {[0, 1, 2].map((k) => (
            <path key={k} d={`M14 ${134 + k * 5} L45 ${128 + k * 5} L76 ${134 + k * 5}`} fill="none" stroke="url(#spdeco-gold)" strokeWidth="0.8" opacity="0.8" />
          ))}
        </g>
        {/* Stepped (ziggurat) frame with a double gold line and a fan at the top. */}
        <path d="M6 154 V34 H12 V26 H20 V18 H70 V26 H78 V34 H84 V154 Z" fill="none" stroke="url(#spdeco-gold)" strokeWidth="1.6" />
        <path d="M9 151 V37 H15 V29 H23 V21 H67 V29 H75 V37 H81 V151 Z" fill="none" stroke="url(#spdeco-gold)" strokeWidth="0.6" />
        <g transform="translate(45 21)">
          {[-60, -30, 0, 30, 60].map((d) => (
            <line key={d} x1="0" y1="0" x2="0" y2="-9" stroke="url(#spdeco-gold)" strokeWidth="1" transform={`rotate(${d})`} />
          ))}
          <path d="M-8 0 A8 8 0 0 1 8 0" fill="none" stroke="url(#spdeco-gold)" strokeWidth="1" />
        </g>
      </svg>
      <div className="sp-decotitle">
        <b>THE</b>
        <span>GOLDEN</span>
        <b>AGE</b>
      </div>
    </div>
  ),
  brutalismandneobrutalism: () => (
    <div className="sp" style={{background: '#fff'}}>
      <Word style={{top: '10%', left: '4%', right: 'auto', color: '#000', fontFamily: 'Poppins', fontWeight: 800, fontSize: 34, lineHeight: 0.85, textAlign: 'left'}}>
        RAW
        <br />
        TRUTH
      </Word>
      <Cut style={{filter: 'grayscale(1) contrast(1.6) drop-shadow(6px 6px 0 #000)'}} />
      <div className="sp-pill" style={{left: '8%', bottom: '10%', background: '#E7EE65', color: '#000', border: '3px solid #000', borderRadius: 0, boxShadow: '3px 3px 0 #000'}}>CLICK</div>
    </div>
  ),
  pixelartandretrocartoon: () => (
    <div className="sp" style={{background: '#5fb8f2'}}>
      <div className="sp-shape sp-pixelhills" />
      <Cut src={staticFile('media/influencer/stills/261104_influencer_cutout_pixel_v01.png')} style={{imageRendering: 'pixelated'}} />
      <Word style={{top: '8%', color: '#E7EE65', fontFamily: 'Silkscreen, monospace', textShadow: '2px 2px 0 #452785'}}>LEVEL 1</Word>
    </div>
  ),
  frutigeraeroandy2k: () => (
    <div className="sp" style={{background: 'linear-gradient(180deg, #bfe9ff, #5fb8f2 60%, #a6e3a1)'}}>
      <div className="sp-bubble2" style={{left: '6%', top: '12%'}} />
      <div className="sp-bubble2" style={{left: '70%', top: '30%', width: '18%'}} />
      <Cut style={{filter: 'drop-shadow(0 0 8px rgba(255,255,255,.95)) saturate(1.1) brightness(1.05)'}} />
      <div className="sp-bubble2" style={{left: '56%', top: '58%', width: '20%'}} />
      <div className="sp-pill sp-gloss" style={{left: '22%', right: '22%', bottom: '8%'}}>Start</div>
    </div>
  ),
};

// 7.2 Realisation style: how the video is made.
const realisation: Record<string, () => React.ReactElement> = {
  talkingheadandinterview: () => (
    <div className="sp">
      <Still />
      <Word style={{bottom: '18%', color: '#fff', fontFamily: 'Poppins', fontWeight: 800, textShadow: '0 2px 6px #000'}}>one take</Word>
    </div>
  ),
  rawpremium: () => (
    <div className="sp sp-hand">
      <Still style={{filter: 'saturate(0.9) brightness(1.05)'}} />
    </div>
  ),
  movietrailer: () => (
    <div className="sp" style={{background: '#000'}}>
      <Still style={{top: '34%', height: '32%', filter: 'contrast(1.2) saturate(0.85)'}} />
      <Word style={{bottom: '14%', color: '#fff', fontFamily: '"DejaVu Serif", serif', letterSpacing: 3, fontSize: 11}}>COMING SOON</Word>
    </div>
  ),
  stockfootagebased: () => (
    <div className="sp sp-grid" style={{background: '#2c2239'}}>
      {[0, 1, 2, 3].map((i) => (
        <img key={i} src={staticFile(DEMO.stills[i + 1])} alt="" />
      ))}
      <div className="sp-pill" style={{left: '18%', right: '18%', bottom: '8%', background: '#EF9C54', color: '#452785'}}>+ graphics</div>
    </div>
  ),
  "360degreeandvrvideo": () => (
    <div className="sp" style={{background: '#2c2239'}}>
      <Still className="sp-fisheye" style={{left: '6%', top: '22%', width: '88%', height: '56%'}} />
      <Word style={{bottom: '10%', color: '#E6D5FA', fontFamily: 'Poppins', fontWeight: 800}}>⟲ 360°</Word>
    </div>
  ),
  livevideoandbroadcast: () => (
    <div className="sp">
      <Still />
      <div className="sp-pill" style={{left: '8%', top: '8%', background: '#EF9C54', color: '#fff'}}>● LIVE</div>
      <div className="sp-pill" style={{right: '8%', top: '8%', background: 'rgba(0,0,0,0.5)', color: '#fff'}}>👁 1.2k</div>
      <div className="sp-chat">
        <span>love this</span>
        <span>hi from Paris</span>
      </div>
    </div>
  ),
  videoessay: () => (
    <div className="sp">
      <Still style={{filter: 'grayscale(0.7) contrast(1.1)'}} />
      <div className="sp-lower">
        <b>1998</b> the first idea
      </div>
    </div>
  ),
  layeredorsplitscreen: () => (
    <div className="sp" style={{background: '#2A1A3C'}}>
      <div className="sp-shape" style={{left: '10%', right: '10%', top: '6%', height: '36%', borderRadius: 10, background: '#C5A1F4'}} />
      <Still style={{top: '50%', height: '50%'}} />
      <Word style={{top: '44%', color: '#fff', fontFamily: 'Poppins', fontWeight: 800}}>ON THE LINE</Word>
    </div>
  ),
  "2danimation": () => (
    <div className="sp sp-2d">
      <svg className="sp-fill" viewBox="0 0 90 160" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="sp2d-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#F3EDFF" />
            <stop offset="1" stopColor="#E6D5FA" />
          </linearGradient>
        </defs>
        <rect width="90" height="160" fill="url(#sp2d-sky)" />
        <g className="sp-sun">
          <circle cx="70" cy="26" r="9" fill="#EF9C54" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <line key={a} x1="70" y1="12" x2="70" y2="8" stroke="#EF9C54" strokeWidth="2" strokeLinecap="round" transform={`rotate(${a} 70 26)`} />
          ))}
        </g>
        <g className="sp-cloud">
          <path d="M14 40 q0 -7 7 -7 q3 -6 10 -3 q7 -3 9 4 q6 0 6 6 z" fill="#fff" />
        </g>
        <path d="M0 112 Q22 96 46 108 T90 100 V160 H0 Z" fill="#C5A1F4" />
        <path d="M0 126 Q30 112 60 124 T90 120 V160 H0 Z" fill="#B08AE8" />
        <rect x="70" y="92" width="3" height="16" fill="#452785" />
        <circle cx="71.5" cy="88" r="8" fill="#E7EE65" stroke="#452785" strokeWidth="1.5" />
        <g transform="translate(36 76)">
          <line x1="6" y1="38" x2="4" y2="50" stroke="#452785" strokeWidth="3" strokeLinecap="round" />
          <line x1="12" y1="38" x2="14" y2="50" stroke="#452785" strokeWidth="3" strokeLinecap="round" />
          <rect x="1" y="20" width="16" height="20" rx="7" fill="#EF9C54" stroke="#452785" strokeWidth="1.8" />
          <line x1="2" y1="25" x2="-4" y2="34" stroke="#452785" strokeWidth="2.6" strokeLinecap="round" />
          <g className="sp-wave">
            <line x1="16" y1="24" x2="23" y2="14" stroke="#452785" strokeWidth="2.6" strokeLinecap="round" />
          </g>
          <circle cx="9" cy="11" r="9" fill="#F7D9C4" stroke="#452785" strokeWidth="1.8" />
          <path d="M0.5 9 Q2 0 9 1 Q17 0 17.5 9 Q12 4 0.5 9 Z" fill="#452785" />
          <circle cx="6" cy="12" r="1.1" fill="#452785" />
          <circle cx="12" cy="12" r="1.1" fill="#452785" />
          <path d="M6 15.5 Q9 18 12 15.5" stroke="#452785" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        </g>
      </svg>
    </div>
  ),
  "3danimationandcgi": () => (
    <div className="sp sp-3d" style={{background: 'radial-gradient(circle at 50% 35%, #6b5a8e, #241a33 75%)'}}>
      <div className="sp-floor3d" />
      <div className="sp-shadow3d" style={{left: '18%', top: '66%', width: '40%'}} />
      <div className="sp-shadow3d" style={{left: '58%', top: '74%', width: '26%'}} />
      <div className="sp-cube3">
        <i className="f1" />
        <i className="f2" />
        <i className="f3" />
        <i className="f4" />
        <i className="f5" />
        <i className="f6" />
      </div>
      <div className="sp-sphere" />
      <Word style={{bottom: '7%', color: '#E6D5FA', fontFamily: 'Poppins', fontWeight: 800, fontSize: 10, letterSpacing: 2}}>RENDER</Word>
    </div>
  ),
  kinetictypography: () => (
    <div className="sp sp-kin" style={{background: 'repeating-linear-gradient(135deg, #452785 0 10px, #3d2277 10px 20px)'}}>
      <div className="sp-kw k1">words</div>
      <div className="sp-kw k2">THAT</div>
      <div className="sp-kw k3">
        <span>MOVE</span>
      </div>
      <div className="sp-kw k4">with every beat</div>
      <div className="sp-streak s1" />
      <div className="sp-streak s2" />
    </div>
  ),
  whiteboardanimation: () => (
    <div className="sp sp-wb" style={{background: '#d9d4e4'}}>
      <div className="sp-board">
        <svg className="sp-fill sp-draw2" viewBox="0 0 80 130">
          <text x="40" y="18" textAnchor="middle" fontSize="10" fontFamily="'Gochi Hand', cursive" fill="#2a2a35">How it works</text>
          <path pathLength={1} d="M18 21 Q40 25 62 21" stroke="#EF9C54" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <circle pathLength={1} cx="20" cy="46" r="8" fill="none" stroke="#2a2a35" strokeWidth="1.6" />
          <path pathLength={1} d="M17 55 h6 M17.5 58 h5" stroke="#2a2a35" strokeWidth="1.6" strokeLinecap="round" />
          <path pathLength={1} d="M30 46 Q40 40 48 46" stroke="#2a2a35" strokeWidth="1.6" fill="none" />
          <path pathLength={1} d="M45 43 L48 46 L44.5 48.5" stroke="#2a2a35" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          <rect pathLength={1} x="50" y="37" width="20" height="17" rx="3" fill="none" stroke="#7B4FD0" strokeWidth="1.6" />
          <text x="60" y="49" textAnchor="middle" fontSize="8" fontFamily="'Gochi Hand', cursive" fill="#7B4FD0">AI</text>
          <path pathLength={1} d="M60 57 Q62 70 50 76" stroke="#2a2a35" strokeWidth="1.6" fill="none" />
          <path pathLength={1} d="M53 73 L50 76 L54 78" stroke="#2a2a35" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          <path pathLength={1} d="M40 72 l3 7 l7 1 l-5 5 l1.5 7 l-6.5 -3.5 l-6.5 3.5 l1.5 -7 l-5 -5 l7 -1 z" fill="none" stroke="#EF9C54" strokeWidth="1.6" strokeLinejoin="round" />
          <text x="40" y="108" textAnchor="middle" fontSize="8" fontFamily="'Gochi Hand', cursive" fill="#2a2a35">a great video</text>
        </svg>
        <div className="sp-marker" />
      </div>
      <div className="sp-tray" />
    </div>
  ),
  stopmotionandclaymation: () => (
    <div className="sp sp-stop" style={{background: '#E9DCC4'}}>
      <div className="sp-shape sp-clay" style={{left: '22%', top: '40%', width: '24%', height: '22%', background: '#EF9C54'}} />
      <div className="sp-shape sp-clay" style={{left: '50%', top: '46%', width: '28%', height: '24%', background: '#C5A1F4'}} />
      <div className="sp-shape" style={{left: 0, right: 0, bottom: 0, height: '24%', background: '#B89B72'}} />
    </div>
  ),
  isometricanimation: () => (
    <div className="sp" style={{background: '#F3EDFF'}}>
      <svg className="sp-fill" viewBox="0 0 90 160">
        {[
          [45, 70, '#C5A1F4'],
          [30, 92, '#EF9C54'],
          [60, 92, '#E7EE65'],
        ].map(([x, y, c], i) => (
          <g key={i} transform={`translate(${x} ${y})`}>
            <path d="M0 -12 L14 -4 L0 4 L-14 -4 Z" fill={c as string} stroke="#452785" strokeWidth="1.5" />
            <path d="M-14 -4 L0 4 L0 18 L-14 10 Z" fill="#452785" opacity="0.55" />
            <path d="M14 -4 L0 4 L0 18 L14 10 Z" fill="#452785" opacity="0.8" />
          </g>
        ))}
      </svg>
    </div>
  ),
  mixedmedia: () => (
    <div className="sp" style={{background: '#EFE4CF'}}>
      <Still className="sp-torn" style={{left: '8%', top: '14%', width: '84%', height: '40%', rotate: '-4deg', filter: 'grayscale(0.6)'}} />
      <Cut style={{filter: `${sticker} drop-shadow(0 6px 8px rgba(0,0,0,.3))`, top: '12%'}} />
      <div className="sp-shape" style={{left: '58%', top: '12%', width: '28%', aspectRatio: '1', borderRadius: '50%', background: '#EF9C54', mixBlendMode: 'multiply'}} />
      <svg className="sp-fill" viewBox="0 0 90 160">
        <path d="M12 132 q10 -14 20 0 t20 0 t20 0" stroke="#452785" strokeWidth="2.5" fill="none" />
      </svg>
    </div>
  ),
  screencastanduianimation: () => (
    <div className="sp" style={{background: '#C5A1F4'}}>
      <div className="sp-window">
        <i />
        <b />
        <b style={{width: '60%'}} />
        <b style={{width: '75%'}} />
      </div>
      <div className="sp-cursor">➤</div>
      <img className="sp-facebubble" src={demoStill} alt="" />
    </div>
  ),
};

export const StylePic: React.FC<{sec: string; name: string; fallback: React.ReactElement}> = ({sec, name, fallback}) => {
  const n = norm(name);
  const table = sec === '7.1' ? visual : realisation;
  const make = table[n] ?? Object.entries(table).find(([k]) => n.startsWith(k) || k.startsWith(n))?.[1];
  return make ? <div className="lf-pic">{make()}</div> : fallback;
};

// Voice effects: the editor server makes the changed voice from the demo clip once (POST /api/voicefx, like on the
// timeline), then it plays. The row says which effect it is: Voice effect "echo".
export const VoicePic: React.FC<{effect: string}> = ({effect}) => {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [state, setState] = useState<'idle' | 'making' | 'on'>('idle');
  const play = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (state === 'on') {
      audio.current?.pause();
      return;
    }
    setState('making');
    try {
      const {src} = await api<{src: string}>('/api/voicefx', {method: 'POST', body: JSON.stringify({src: DEMO.src, effect})});
      const a = new Audio(`/${src}`);
      a.onended = a.onpause = () => setState('idle');
      audio.current = a;
      await a.play();
      setState('on');
    } catch {
      setState('idle');
    }
  };
  return (
    <div className="lf-pic lf-sound lf-voice">
      <img src={demoStill} alt="" />
      <button className="lf-play" onClick={play} title={state === 'on' ? 'Stop' : 'Listen on the demo clip'}>
        {state === 'on' ? '■' : state === 'making' ? '…' : '▶'}
      </button>
    </div>
  );
};
