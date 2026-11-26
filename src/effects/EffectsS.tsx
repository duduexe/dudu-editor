import React from 'react';
import {AbsoluteFill, Img, Sequence, staticFile, useVideoConfig} from 'remotion';
import {Video} from '@remotion/media';
import {colors, fonts} from '../brand';
import {EffectProps} from './common';
import {LightChrome} from './EffectsK';
import {Cursor, Sheen, Spark, Sparks, Tick, glassM} from './EffectsM';
import {CaptionBar, ChromePhone, eIO, eIn, eOut, ink, kf, lim, mix, pop, ramp, useSceneT} from './DuduRig';
import {ApifyIcon, ApifyMark, ClaudeIcon, FULL, HOME, HomeScreen, InstaGlyph, INSTA_BG, InstaIcon, PHONE_BG} from './EffectsR';

// 2026-11-22, video "Reel Analysis", rows 8 to 22: the five steps, inside Dudu's phone. One scene cut into one item per
// row (trimStart = scene time). Times below are scene times, places are px of the 1080 x 1920 page.
// The Instagram pages are stills and one clip of the person's own export recording (private details covered); the
// Apify and Claude pages are redrawn from their screenshots in the guide.

const DIR = 'media/reel_analysis/';
const FPS = 30;
const ui = (size: number, weight = 400, color = '#16131F', more: React.CSSProperties = {}): React.CSSProperties => ({fontFamily: '"Noto Sans"', fontSize: size, fontWeight: weight, color, lineHeight: 1.25, whiteSpace: 'nowrap', ...more});
const serif = (size: number, more: React.CSSProperties = {}): React.CSSProperties => ({fontFamily: '"Instrument Serif Upright"', fontSize: size, color: '#1F1B16', lineHeight: 1.12, ...more});
const lab = (size: number, more: React.CSSProperties = {}): React.CSSProperties => ({fontFamily: fonts.label, fontSize: size, letterSpacing: 1, color: ink, lineHeight: 1.1, whiteSpace: 'nowrap', ...more});

// The phone's screen: everything is placed in page px and cut at the screen's edge.
// 2026-11-23 (their request "use a bit more of the vertical space inside the phone"): the windows and scenes of rows 11 to 22
// now run from just under the step pill (page y about 410) to just above the captions (page y about 1340), instead of
// 464 to 1180. DOWN was 84, WIN.h was 716.
const DOWN = 30; // the floating windows and scenes of rows 11 to 22 sit this much lower, between the pill and the captions
const SX = FULL.x + FULL.b;
const SY = FULL.y + FULL.b;
const BAR = 356; // the phone's own clean top bar ends here
const Z = 960 / 1206; // recording px to page px
const recY = (y: number) => BAR + (y - 190) * Z;
const recX = (x: number) => SX + x * Z;

// Orange frame that hugs a line: drawn in 0.15 s, stays, fades.
const Frame: React.FC<{t: number; at: number; end: number; x: number; y: number; w: number; h: number; r?: number; bw?: number}> = ({t, at, end, x, y, w, h, r = 24, bw = 7}) => {
  if (t < at || t > end + 0.14) return null;
  const p = ramp(t, at, at + 0.16);
  return <div style={{position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: r, border: `${bw}px solid ${colors.orange}`, boxSizing: 'border-box', clipPath: `inset(-12px ${(1 - p) * 104}% -12px -12px)`, opacity: 1 - ramp(t, end, end + 0.13), boxShadow: '0 0 18px rgba(239,156,84,0.45)'}} />;
};
// White tap ring.
const Tap: React.FC<{t: number; at: number; x: number; y: number}> = ({t, at, x, y}) => {
  const p = ramp(t, at - 0.06, at + 0.3, (v) => v);
  if (p <= 0 || p >= 1) return null;
  const r = 26 + eOut(p) * 60;
  return (
    <>
      <div style={{position: 'absolute', left: x - 30, top: y - 30, width: 60, height: 60, borderRadius: 60, background: 'rgba(69,39,133,0.35)', scale: 1 - p * 0.4, opacity: 1 - p}} />
      <div style={{position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: r, border: '8px solid #FFFFFF', boxSizing: 'border-box', boxShadow: `0 0 0 3px ${ink}, inset 0 0 0 2px rgba(69,39,133,0.5)`, opacity: 1 - p}} />
    </>
  );
};
// A camera inside the screen: scale around a point of the page.
const Cam: React.FC<{z: number; x: number; y: number; dx?: number; dy?: number; children: React.ReactNode}> = ({z, x, y, dx = 0, dy = 0, children}) => <div style={{position: 'absolute', inset: 0, transformOrigin: `${x}px ${y}px`, transform: `translate(${dx}px, ${dy}px) scale(${z})`}}>{children}</div>;

// One page of the recording, glided up by `up` px; overlays in page px move with it.
const Page: React.FC<{src?: string; up: number; x?: number; y?: number; opacity?: number; shadow?: boolean; children?: React.ReactNode; video?: React.ReactNode}> = ({src, up, x = 0, y = 0, opacity = 1, shadow, children, video}) => (
  <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 2300, transform: `translate(${x}px, ${y}px)`, opacity}}>
    <div style={{position: 'absolute', left: SX, top: BAR, width: 960, height: 1960, background: '#FDFDFD', boxShadow: shadow ? '0 0 60px rgba(30,13,66,0.35)' : undefined, overflow: 'hidden'}}>
      {src ? <Img src={staticFile(DIR + src)} style={{position: 'absolute', left: 0, top: -up, width: 960}} /> : null}
      {video ? <div style={{position: 'absolute', left: 0, top: -up, width: 960}}>{video}</div> : null}
    </div>
    <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 2300, clipPath: `inset(${BAR}px 0 0 0)`}}>
      <div style={{position: 'absolute', left: 0, top: -up, width: 1080, height: 3000}}>{children}</div>
    </div>
  </div>
);

// A floating app window inside the phone.
const WIN = {x: 72, y: 380, w: 808, h: 930};
const AppWindow: React.FC<{t: number; kind: 'mac' | 'browser'; url?: string; x?: number; y?: number; w?: number; h?: number; flip?: number; children?: React.ReactNode; style?: React.CSSProperties}> = ({kind, url, x = WIN.x, y = WIN.y, w = WIN.w, h = WIN.h, flip = 0, children, style}) => (
  <div style={{position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 30, background: '#FFFFFF', overflow: 'hidden', boxShadow: '0 24px 60px rgba(69,39,133,0.38), 0 0 0 2px rgba(69,39,133,0.16)', transform: flip ? `perspective(1600px) rotateY(${flip}deg)` : undefined, ...style}}>
    <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 66, background: kind === 'mac' ? '#F4F0EA' : '#EEE9F8', borderBottom: '1.5px solid rgba(69,39,133,0.12)', display: 'flex', alignItems: 'center', gap: 12, padding: '0 26px', boxSizing: 'border-box'}}>
      {['#FF5F57', '#FEBC2E', '#28C840'].map((c) => (
        <div key={c} style={{width: 22, height: 22, borderRadius: 11, background: c}} />
      ))}
      {kind === 'browser' ? (
        <div style={{marginLeft: 20, flex: 1, height: 44, borderRadius: 22, background: '#FFFFFF', display: 'flex', alignItems: 'center', gap: 12, padding: '0 20px'}}>
          <svg width={20} height={24} viewBox="0 0 20 24">
            <rect x={1} y={10} width={18} height={13} rx={3} fill="#6B6480" />
            <path d="M5 10 V7 a5 5 0 0 1 10 0 V10" fill="none" stroke="#6B6480" strokeWidth={3} />
          </svg>
          <div style={ui(30, 500, '#3A3550')}>{url}</div>
        </div>
      ) : (
        <div style={{flex: 1, textAlign: 'center', marginRight: 90, ...ui(30, 600, '#3A352C')}}>{url}</div>
      )}
    </div>
    <div style={{position: 'absolute', left: 0, right: 0, top: 66, bottom: 0}}>{children}</div>
  </div>
);

const own = (i: number) => `${DIR}own_${((i % 9) + 9) % 9 + 1}_v01.jpg`;
const Cover: React.FC<{i: number; w: number; h: number; style?: React.CSSProperties}> = ({i, w, h, style}) => <Img src={staticFile(own(i))} style={{width: w, height: h, objectFit: 'cover', objectPosition: '50% 30%', borderRadius: w * 0.1, display: 'block', ...style}} />;

// The file card "saved_posts.json".
export const JsonCard: React.FC<{w?: number; style?: React.CSSProperties}> = ({w = 468, style}) => (
  <div style={{position: 'absolute', width: w, height: 124, ...glassM(30, 0.86), background: 'linear-gradient(135deg, #FFFFFF, #EFE6FD)', display: 'flex', alignItems: 'center', gap: 20, padding: '0 24px', boxShadow: '0 18px 44px rgba(69,39,133,0.42)', ...style}}>
    <svg width={66} height={82} viewBox="0 0 66 82" style={{flexShrink: 0}}>
      <path d="M4 10 a6 6 0 0 1 6 -6 H44 L62 22 V72 a6 6 0 0 1 -6 6 H10 a6 6 0 0 1 -6 -6 Z" fill={colors.lilacNew} stroke={ink} strokeWidth={4} strokeLinejoin="round" />
      <path d="M44 4 V22 H62" fill="#FFFFFF" stroke={ink} strokeWidth={4} strokeLinejoin="round" />
      <text x={33} y={60} textAnchor="middle" fontFamily="Silkscreen" fontSize={30} fill={ink}>
        {'{ }'}
      </text>
    </svg>
    <div style={{fontFamily: fonts.caption, fontSize: 44, color: ink, whiteSpace: 'nowrap'}}>saved_posts.json</div>
  </div>
);

// ================= the scene =================
export const DuduPhoneSteps: React.FC<EffectProps> = ({trimStart}) => {
  const t = useSceneT(trimStart);
  return (
    <AbsoluteFill style={{overflow: 'hidden', background: colors.lilacMist}}>
      {/* around the phone: the light lilac liquid chrome of rows 4 to 7, still moving (2026-11-22, their request) */}
      <LightChrome t={t} />
      <div style={{position: 'absolute', left: FULL.x, top: FULL.y}}>
        <ChromePhone w={FULL.w} h={FULL.h}>
          <div style={{position: 'absolute', left: -SX + 0, top: -SY, width: 1080, height: 2400}}>
            <div style={{position: 'absolute', left: SX, top: SY}}>
              <HomeScreen press={[lim(1 - Math.abs(t - 18.9) / 0.12), lim(1 - Math.abs(t - 28.15) / 0.12), 0]} opacity={t > 29.2 && t < 38.2 ? 0 : t >= 38.2 ? (t < 39.6 ? 1 : 0) : 1} />
            </div>
            {t < 29.9 ? <Instagram t={t} trimStart={trimStart} /> : null}
            <div style={{position: 'absolute', inset: 0, transform: `translateY(${DOWN}px)`}}>
            {t >= 28.0 && t < 30.4 ? <ApifyAccount t={t} /> : null}
            {t >= 29.9 && t < 32.3 ? <Scanner t={t} /> : null}
            {t >= 32.05 && t < 35.9 ? <FreeUsage t={t} /> : null}
            {t >= 35.7 && t < 38.4 ? <Receipt t={t} /> : null}
            {t >= 38.2 && t < 44.9 ? <ClaudeOpen t={t} /> : null}
            {t >= 44.5 ? <ClaudeAsk t={t} /> : null}
            </div>
          </div>
        </ChromePhone>
      </div>
      {t > 18.9 && t < 27.7 ? <CaptionBar opacity={ramp(t, 19.0, 19.2) * (1 - ramp(t, 27.35, 27.6))} /> : null}
    </AbsoluteFill>
  );
};

// ---------- rows 8 to 11: the Instagram export, from the person's own recording ----------
const Instagram: React.FC<{t: number; trimStart: number}> = ({t, trimStart}) => {
  const {fps} = useVideoConfig();
  if (t < 18.9) return <Tap t={t} at={18.9} x={SX + HOME.xs[0] + HOME.size / 2} y={SY + HOME.y + HOME.size / 2} />;
  // the app opens from its icon
  const open = ramp(t, 18.92, 19.16, eIO);
  const ox = SX + HOME.xs[0] + HOME.size / 2;
  const oy = SY + HOME.y + HOME.size / 2;
  // row 11: the page shrinks to a small tile with a loading ring and slides out on the left
  const small = ramp(t, 27.3, 27.62, eIO);
  const slide = ramp(t, 27.86, 28.08, eIn);
  const c8 = {z: kf(t, [[19.08, 1], [19.38, 1.15], [19.68, 1.15], [19.9, 1]]), x: 928, y: 412};
  // pages: when each one slides in
  const sSet = ramp(t, 19.7, 19.92, eIO);
  const sAcc = ramp(t, 22.44, 22.68, eIO);
  const sInf = ramp(t, 23.4, 23.6, eIO);
  const sExp = ramp(t, 24.08, 24.24, eIO);
  const sBox = ramp(t, 24.68, 24.8, eIO);
  const sCon = ramp(t, 25.33, 25.45, eIO);
  const upSet = kf(t, [[19.95, 0], [20.12, 300], [21.56, 300], [21.74, 0]]);
  const upAcc = kf(t, [[22.68, 0], [22.86, 120]]);
  const upInf = kf(t, [[23.6, 0], [23.72, 110]]);
  const upExp = kf(t, [[24.22, 0], [24.34, 170]]);
  const upBox = 560;
  const upCon = kf(t, [[25.42, 480], [25.6, 1300]]);
  const lock = ramp(t, 25.9, 26.02);
  const files = ramp(t, 26.66, 26.82, eIO);
  const zPage = t < 21.6 ? 1 : t < 22.44 ? 1 + 0.15 * ramp(t, 21.76, 22.0, eIO) - 0.15 * ramp(t, 22.44, 22.5) : t < 23.4 ? 1 + 0.15 * ramp(t, 22.82, 23.0, eIO) : t < 24.08 ? 1 + 0.12 * ramp(t, 23.62, 23.8, eIO) : 1;
  const cy = t < 22.44 ? 834 : t < 23.4 ? 905 : t < 24.08 ? 917 : t < 24.7 ? 915 : 832;
  const cut = open < 1 ? `inset(${mix(oy - 113, 0, open)}px ${mix(1080 - ox - 113, 0, open)}px ${mix(2400 - oy - 113, 0, open)}px ${mix(ox - 113, 0, open)}px round ${mix(54, 0, open)}px)` : undefined;
  return (
    <div style={{position: 'absolute', inset: 0, clipPath: cut, filter: small > 0 ? 'drop-shadow(0 0 3px rgba(69,39,133,0.45)) drop-shadow(0 14px 22px rgba(69,39,133,0.3))' : undefined}}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          transformOrigin: '540px 800px',
          transform: small > 0 ? `translate(${mix(0, -270, small) - slide * 700}px, ${mix(0, -60, small)}px) scale(${mix(1, 0.34, small)})` : undefined,
          borderRadius: small > 0 ? 90 * small : 0,
          overflow: small > 0 ? 'hidden' : undefined,
          clipPath: small > 0 ? `inset(${220 * small}px ${60}px ${mix(0, 900, small)}px ${60}px round ${80 * small}px)` : undefined,
        }}
      >
        <div style={{position: 'absolute', left: SX, top: SY, width: 960, height: 2060, background: '#FDFDFD'}} />
        <Cam z={t < 19.92 ? c8.z : zPage} x={t < 19.92 ? c8.x : 96} y={t < 19.92 ? c8.y : cy}>
          {/* their profile */}
          {t < 20 ? (
            <Page src="ex_profile_v01.jpg" up={0} x={-sSet * 260}>
              <Frame t={t} at={19.2} end={19.66} x={928 - 46} y={412 - 46} w={92} h={92} r={30} />
              <Tap t={t} at={19.65} x={928} y={412} />
            </Page>
          ) : null}
          {/* settings */}
          {t >= 19.68 && t < 22.75 ? (
            <Page src="ex_settings_v01.jpg" up={upSet} x={(1 - sSet) * 1000} shadow={sSet < 1}>
              <Frame t={t} at={20.0} end={20.5} x={recX(40)} y={recY(1158) - 52} w={recX(1166) - recX(40)} h={104} />
              <Frame t={t} at={21.78} end={22.4} x={recX(34)} y={recY(672)} w={930 * Z} h={(912 - 672) * Z} />
              <Tap t={t} at={22.4} x={recX(420)} y={recY(740)} />
            </Page>
          ) : null}
          {/* Accounts Centre */}
          {t >= 22.42 && t < 23.65 ? (
            <Page src="ex_accounts_v01.jpg" up={upAcc} y={(1 - sAcc) * 900} x={-sInf * 260} shadow={sAcc < 1}>
              <Frame t={t} at={22.87} end={23.36} x={recX(40)} y={recY(962)} w={900 * Z} h={164 * Z} />
              <Tap t={t} at={23.35} x={recX(470)} y={recY(1044)} />
            </Page>
          ) : null}
          {/* Your information and permissions */}
          {t >= 23.38 && t < 24.3 ? (
            <Page src="ex_info_v01.jpg" up={upInf} x={(1 - sInf) * 1000} shadow={sInf < 1}>
              <Frame t={t} at={23.72} end={24.06} x={recX(42)} y={recY(944)} w={720 * Z} h={178 * Z} />
              <Tap t={t} at={24.05} x={recX(420)} y={recY(1033)} />
            </Page>
          ) : null}
          {/* Export your information */}
          {t >= 24.06 && t < 24.85 ? (
            <Page src="ex_export_v01.jpg" up={upExp} y={(1 - sExp) * 900} shadow={sExp < 1}>
              <Frame t={t} at={24.28} end={24.66} x={recX(46)} y={recY(1026)} w={recX(1160) - recX(46)} h={160 * Z} r={70} />
              <Tap t={t} at={24.65} x={recX(603)} y={recY(1106)} />
            </Page>
          ) : null}
          {/* the boxes: Saved keeps its tick, the lines around it untick */}
          {t >= 24.66 && t < 25.5 ? (
            <Page
              up={upBox}
              x={(1 - sBox) * 1000}
              video={
                <Sequence from={Math.round((24.7 - trimStart) * FPS)} durationInFrames={Math.round(0.9 * FPS)} layout="none">
                  <Video src={staticFile(DIR + 'export_boxes_v01.mp4')} trimBefore={Math.max(0, Math.round((trimStart - 24.7) * fps))} muted style={{width: 960, height: 1936}} />
                </Sequence>
              }
            >
              <Frame t={t} at={24.85} end={25.28} x={recX(46)} y={recY(1414)} w={recX(1160) - recX(46)} h={158 * Z} />
            </Page>
          ) : null}
          {/* the last page */}
          {t >= 25.32 && t < 26.1 ? (
            <Page src="ex_confirm_v01.jpg" up={upCon} x={(1 - sCon) * 1000}>
              <div style={{position: 'absolute', left: recX(268), top: recY(1250), width: 420 * Z, height: 44 * Z, borderRadius: 20, background: colors.lightLilacNew}} />
              <div style={{position: 'absolute', left: recX(267), top: recY(1893), ...ui(38 * Z * 1.06, 400, '#65676B')}}>JSON</div>
              <Frame t={t} at={25.5} end={25.88} x={recX(46)} y={recY(2410)} w={recX(1160) - recX(46)} h={162 * Z} r={70} />
              <Tap t={t} at={25.85} x={recX(603)} y={recY(2490)} />
            </Page>
          ) : null}
        </Cam>
        {/* row 8: the list of saved reels */}
        {t >= 20.1 && t < 21.75 ? <SavedList t={t} /> : null}
        {/* row 10: locked phone, then the notification */}
        {t >= 25.88 && t < 26.9 ? <LockScreen t={t} lock={lock} files={files} /> : null}
        {t >= 26.64 && t < 29.9 ? (
          <div style={{position: 'absolute', inset: 0, opacity: files, transformOrigin: '430px 560px', transform: `scale(${mix(0.6, 1, files)})`}}>
            <Page src="ex_export_v01.jpg" up={904}>
              <div style={{position: 'absolute', left: recX(789), top: recY(1962), ...ui(36 * Z, 400, '#65676B')}}>JSON</div>
              <Frame t={t} at={26.78} end={27.24} x={recX(46)} y={recY(1728)} w={recX(1160) - recX(46)} h={534 * Z} r={40} />
              <Tap t={t} at={27.1} x={recX(347)} y={recY(2156)} />
            </Page>
            {t >= 27.12 && t < 27.45 ? <JsonCard style={{left: 250, top: mix(1010, 640, ramp(t, 27.12, 27.3)), scale: pop(t, 27.12, 0.22), opacity: 1 - ramp(t, 27.34, 27.44)}} /> : null}
          </div>
        ) : null}
        {/* the phone's own clean top bar */}
        <div style={{position: 'absolute', left: SX, top: SY, width: 960, height: BAR - SY, background: t > 25.95 && t < 26.8 ? 'rgba(0,0,0,0)' : PHONE_BG}} />
        {/* loading ring of the small tile */}
        {small > 0.4 ? (
          <svg width={360} height={360} viewBox="0 0 100 100" style={{position: 'absolute', left: 360, top: 640, opacity: ramp(small, 0.5, 1)}}>
            <circle cx={50} cy={50} r={34} fill="rgba(255,255,255,0.86)" stroke="rgba(69,39,133,0.18)" strokeWidth={9} />
            <circle cx={50} cy={50} r={34} fill="none" stroke={colors.orange} strokeWidth={9} strokeLinecap="round" strokeDasharray="70 214" transform={`rotate(${t * 420} 50 50)`} />
          </svg>
        ) : null}
      </div>
    </div>
  );
};

// Row 8: the bookmark lifts off and unrolls into a long paper list that rolls through the months.
const SavedList: React.FC<{t: number}> = ({t}) => {
  const lift = ramp(t, 20.1, 20.34, eIO);
  const roll = ramp(t, 20.3, 20.66, eIO) * (1 - ramp(t, 21.5, 21.64, eIn));
  const scroll = ramp(t, 20.66, 21.1, (v) => v) * 60 + ramp(t, 21.08, 21.48, eIO) * 1500;
  const months = ['NOV', 'OCT', 'SEP', 'AUG', 'JUL'];
  const bx = mix(recX(92), 150, lift);
  const by = mix(recY(1158) - 300, 420, lift);
  const H = 900 * roll;
  return (
    <>
      {roll > 0 ? (
        <div style={{position: 'absolute', left: 190, top: 430, width: 620, height: H, overflow: 'hidden', background: '#FFFFFF', boxShadow: '0 22px 50px rgba(69,39,133,0.4), 0 0 0 2px rgba(69,39,133,0.14)', borderRadius: '10px 10px 18px 18px'}}>
          <div style={{position: 'absolute', left: 0, right: 0, top: 20 - scroll}}>
            {Array.from({length: 24}).map((_, i) => {
              const m = i % 5 === 0 ? months[Math.floor(i / 5)] : null;
              return (
                <React.Fragment key={i}>
                  {m ? <div style={{height: 66, padding: '12px 28px 0', ...lab(40)}}>{m}</div> : null}
                  <div style={{display: 'flex', alignItems: 'center', gap: 24, height: 124, padding: '0 28px'}}>
                    <Cover i={i * 2} w={80} h={104} />
                    <div style={{flex: 1}}>
                      <div style={{height: 20, borderRadius: 10, background: colors.lightLilacNew, width: `${88 - ((i * 23) % 34)}%`}} />
                      <div style={{height: 16, borderRadius: 8, background: colors.lilacMist, width: `${62 - ((i * 13) % 22)}%`, marginTop: 14}} />
                    </div>
                    <svg width={36} height={44} viewBox="0 0 36 44">
                      <path d="M5 4 H31 V40 L18 29 L5 40 Z" fill={ink} />
                    </svg>
                  </div>
                </React.Fragment>
              );
            })}
          </div>
          <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 60, background: 'linear-gradient(180deg, rgba(255,255,255,0), rgba(197,161,244,0.5))'}} />
        </div>
      ) : null}
      {roll > 0 ? <div style={{position: 'absolute', left: 176, top: 408, width: 648, height: 34, borderRadius: 18, background: `linear-gradient(180deg, #FFFFFF, ${colors.lilacNew} 60%, #8E62D6)`, boxShadow: '0 8px 18px rgba(69,39,133,0.4)'}} /> : null}
      {roll > 0 ? <div style={{position: 'absolute', left: 182, top: 418 + H, width: 636, height: 36, borderRadius: 18, background: `linear-gradient(180deg, #FFFFFF, ${colors.lightLilacNew} 45%, ${colors.lilacNew})`, boxShadow: '0 10px 20px rgba(69,39,133,0.4)'}} /> : null}
      {t < 21.64 ? (
        <svg width={92} height={112} viewBox="0 0 36 44" style={{position: 'absolute', left: bx - 46, top: by - 56, scale: mix(0.5, 1, lift), filter: 'drop-shadow(0 8px 14px rgba(69,39,133,0.45))', rotate: `${Math.sin(lift * Math.PI) * -18}deg`}}>
          <path d="M5 4 H31 V40 L18 29 L5 40 Z" fill={colors.orange} stroke={ink} strokeWidth={2.6} strokeLinejoin="round" />
        </svg>
      ) : null}
    </>
  );
};

const LockScreen: React.FC<{t: number; lock: number; files: number}> = ({t, lock, files}) => {
  const h = (14 + Math.floor(ramp(t, 25.94, 26.14, (v) => v) * 6)) % 24;
  const m = t < 26.14 ? Math.floor((t * 4000) % 60) : 12;
  const n = pop(t, 26.15, 0.36);
  const shake = t > 26.15 && t < 26.62 ? Math.sin(t * 150) * 9 * (1 - ramp(t, 26.15, 26.62, (v) => v)) : 0;
  const punch = 1 + 0.1 * ramp(t, 26.15, 26.3) - 0.1 * ramp(t, 26.56, 26.68);
  return (
    <div style={{position: 'absolute', left: SX, top: SY, width: 960, height: 2060, opacity: lock * (1 - files), background: `radial-gradient(ellipse at 30% 10%, #6C43C0 0%, ${ink} 40%, #1E0D42 100%)`}}>
      <div style={{position: 'absolute', left: 0, right: 0, top: 170, textAlign: 'center', ...ui(40, 500, colors.lightLilacNew)}}>Sunday 22 November</div>
      <div style={{position: 'absolute', left: 0, right: 0, top: 212, textAlign: 'center', ...ui(170, 600, '#FFFFFF', {lineHeight: 1.1, letterSpacing: -4})}}>
        {String(h).padStart(2, '0')}:{String(m).padStart(2, '0')}
      </div>
      <div style={{position: 'absolute', left: 36, width: 770, top: mix(260, 470, n), opacity: lim(n * 2), transform: `translateX(${shake}px) scale(${punch})`, borderRadius: 44, background: 'rgba(255,255,255,0.93)', boxShadow: '0 22px 60px rgba(0,0,0,0.4)', padding: '28px 30px', boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 26}}>
        <InstaIcon size={104} />
        <div style={{flex: 1}}>
          <div style={{display: 'flex', justifyContent: 'space-between'}}>
            <div style={ui(36, 700)}>Instagram</div>
            <div style={ui(30, 400, '#7B748C')}>now</div>
          </div>
          <div style={ui(36, 400, '#2A2438', {whiteSpace: 'normal', marginTop: 4})}>Your export is ready to download</div>
        </div>
      </div>
      <Tap t={t} at={26.66} x={300} y={560} />
    </div>
  );
};

// ---------- row 11: the free Apify account ----------
const MENU = ['Apify Store', 'Dashboard', 'Actors', 'Runs', 'Tasks', 'Integrations', 'Schedules', 'Billing', 'Settings'];
const ApifyMenu: React.FC<{on: string; usage?: string; w?: number}> = ({on, usage = '$0.00', w = 216}) => (
  <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: w, background: '#FAFAFA', borderRight: '1.5px solid #E7E6EA'}}>
    <div style={{display: 'flex', alignItems: 'center', gap: 12, padding: '20px 18px 12px'}}>
      <ApifyMark size={34} />
      <div style={ui(28, 700)}>You</div>
    </div>
    {MENU.map((m) => (
      <div key={m} style={{margin: '0 10px', padding: '6px 10px', borderRadius: 10, background: m === on ? '#EBEAEE' : 'transparent', display: 'flex', alignItems: 'center', gap: 12}}>
        <div style={{width: 18, height: 18, borderRadius: m === 'Actors' ? 4 : 9, border: '2.5px solid #6B6A72', boxSizing: 'border-box'}} />
        <div style={ui(26, m === on ? 600 : 400, '#2B2A30')}>{m}</div>
      </div>
    ))}
    <div style={{position: 'absolute', left: 18, right: 14, bottom: 14}}>
      <div style={{display: 'flex', justifyContent: 'space-between', ...ui(22, 400, '#6B6A72')}}>
        <span>Usage</span>
        <span>
          <b style={{color: '#2B2A30'}}>{usage}</b>/$5
        </span>
      </div>
      <div style={{marginTop: 8, height: 38, borderRadius: 8, background: '#246DFF', display: 'flex', alignItems: 'center', padding: '0 12px', ...ui(22, 600, '#FFFFFF')}}>Upgrade</div>
    </div>
  </div>
);
const ActorRow: React.FC<{name: string; sub: string; icon?: React.ReactNode; style?: React.CSSProperties}> = ({name, sub, icon, style}) => (
  <div style={{display: 'flex', alignItems: 'center', gap: 16, ...style}}>
    {icon ?? (
      <div style={{width: 50, height: 50, borderRadius: 14, background: INSTA_BG, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0}}>
        <InstaGlyph size={30} />
      </div>
    )}
    <div>
      <div style={ui(26, 600)}>{name}</div>
      <div style={ui(20, 400, '#8A8894')}>{sub}</div>
    </div>
  </div>
);
// Where the Apify window sits (rows 11 and 13, 2026-11-22): its centre is on the centre of the phone, half way between the
// pill and the captions, and it is as wide as it can be there without going under the app buttons (x 193 to 887).
// 2026-11-23: the window is taller (APH, its own px), so it fills page y 411 to 1339.
const APH = 1080;
const AP = {s: 0.859, x: 540, y: 845};
const WC = {x: WIN.x + WIN.w / 2, y: WIN.y + APH / 2};
const ApifyPlace: React.FC<{children: React.ReactNode}> = ({children}) => <div style={{position: 'absolute', inset: 0, transformOrigin: `${WC.x}px ${WC.y}px`, transform: `translate(${AP.x - WC.x}px, ${AP.y - WC.y}px) scale(${AP.s})`}}>{children}</div>;
const ApifyAccount: React.FC<{t: number}> = ({t}) => {
  const icon = {x: SX + HOME.xs[1] + 113, y: SY + HOME.y + 113 - DOWN};
  const from = {x: WC.x + (icon.x - AP.x) / AP.s, y: WC.y + (icon.y - AP.y) / AP.s}; // the icon, in the window's own px
  const open = ramp(t, 28.18, 28.42, eIO);
  const typed = 'you@email.com'.slice(0, Math.floor(ramp(t, 28.45, 28.85, (v) => v) * 13));
  const press = lim(1 - Math.abs(t - 29.0) / 0.09);
  const dash = ramp(t, 29.08, 29.28, eIO);
  const z = kf(t, [[28.4, 1], [28.7, 1.18], [29.02, 1.18], [29.28, 1], [29.9, 1.035]]);
  const close = ramp(t, 29.96, 30.2, eIn);
  // 2026-11-23: window 1080 px tall (own px); the sign up button centre sits at window px (476, 1068)
  const cur = {x: mix(820, 486, ramp(t, 28.5, 28.94, eIO)), y: mix(1300, 1070, ramp(t, 28.5, 28.94, eIO))};
  const lift = ramp(t, 29.86, 30.1);
  return (
    <>
      <Tap t={t} at={28.15} x={icon.x} y={icon.y} />
      {t >= 28.18 ? (
        <ApifyPlace>
        <Cam z={z} x={476} y={1200}>
          <div style={{position: 'absolute', inset: 0, transformOrigin: `${from.x}px ${from.y}px`, transform: `scale(${mix(0.2, 1, open) * (1 - close * 0.12)})`, opacity: lim(open * 2) * (1 - close)}}>
            <AppWindow t={t} kind="browser" h={APH} url={dash > 0.5 ? 'console.apify.com' : 'apify.com/sign-up'}>
              {/* sign up */}
              <div style={{position: 'absolute', inset: 0, opacity: 1 - dash, background: '#FFFFFF'}}>
                <div style={{display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 20, marginTop: 110}}>
                  <ApifyMark size={80} />
                  <div style={{fontFamily: 'Poppins', fontWeight: 800, fontSize: 76, color: '#111'}}>apify</div>
                </div>
                <div style={{textAlign: 'center', marginTop: 34, ...ui(46, 700)}}>Create your free account</div>
                <div style={{textAlign: 'center', marginTop: 10, ...ui(34, 400, '#6B6A72')}}>No credit card required</div>
                <div style={{position: 'absolute', left: 120, right: 120, top: 440, height: 100, borderRadius: 18, border: `3px solid ${typed ? '#246DFF' : '#D8D6DE'}`, display: 'flex', alignItems: 'center', padding: '0 28px', ...ui(40, 400, typed ? '#16131F' : '#A5A2AE')}}>
                  {typed || 'Email'}
                  {typed.length < 13 && typed ? <span style={{width: 3, height: 44, background: '#246DFF', marginLeft: 4, opacity: Math.sin(t * 20) > 0 ? 1 : 0}} /> : null}
                </div>
                <div style={{position: 'absolute', left: 120, right: 120, top: 572, height: 104, borderRadius: 18, background: '#246DFF', display: 'flex', alignItems: 'center', justifyContent: 'center', scale: 1 - press * 0.05, ...ui(44, 700, '#FFFFFF')}}>Sign up for free</div>
                <div style={{position: 'absolute', left: 120, right: 120, top: 712, display: 'flex', alignItems: 'center', gap: 20, ...ui(30, 400, '#8A8894')}}>
                  <div style={{flex: 1, height: 2, background: '#E7E6EA'}} />
                  or
                  <div style={{flex: 1, height: 2, background: '#E7E6EA'}} />
                </div>
                <div style={{position: 'absolute', left: 120, right: 120, top: 776, height: 92, borderRadius: 18, border: '2.5px solid #D8D6DE', display: 'flex', alignItems: 'center', justifyContent: 'center', ...ui(36, 500, '#2B2A30')}}>Continue with Google</div>
                <div style={{position: 'absolute', left: 0, right: 0, top: 920, textAlign: 'center', ...ui(30, 400, '#6B6A72')}}>
                  Already have an account? <b style={{color: '#246DFF'}}>Sign in</b>
                </div>
              </div>
              {/* dashboard */}
              <div style={{position: 'absolute', inset: 0, opacity: dash, translate: `0px ${(1 - dash) * 40}px`, background: '#FFFFFF'}}>
                <ApifyMenu on="Dashboard" />
                <div style={{position: 'absolute', left: 240, top: 30, ...ui(44, 700)}}>Dashboard</div>
                <div style={{position: 'absolute', left: 240, top: 110, width: 300, height: 140, borderRadius: 16, border: '2px solid #E7E6EA', padding: '18px 20px', boxSizing: 'border-box', ...ui(28, 400, '#A5A2AE')}}>Ask Apify AI</div>
                <div style={{position: 'absolute', left: 556, top: 110, width: 228, height: 140, borderRadius: 16, border: '2px solid #E7E6EA', padding: '18px 20px', boxSizing: 'border-box'}}>
                  <div style={ui(26, 600)}>Usage</div>
                  <div style={ui(44, 700)}>$0.00</div>
                </div>
                <div style={{position: 'absolute', left: 240, top: 290, ...ui(30, 600)}}>Recently viewed</div>
                <div style={{position: 'absolute', left: 240, top: 340, width: 544, height: 200, borderRadius: 16, border: '2px solid #E7E6EA', padding: '28px 20px', boxSizing: 'border-box'}}>
                  <ActorRow name="Instagram Scraper" sub="apify/instagram-scraper" />
                  <ActorRow name="Instagram Profile Scraper" sub="apify/instagram-profile-scraper" style={{marginTop: 28}} />
                </div>
                <div style={{position: 'absolute', left: 240, top: 580, ...ui(30, 600)}}>Actor runs</div>
                <div style={{position: 'absolute', left: 240, top: 630, width: 544, height: 104, borderRadius: 16, border: `2px solid ${lift > 0 ? colors.orange : '#E7E6EA'}`, padding: '24px 20px', boxSizing: 'border-box', opacity: 1 - lift, background: '#FFFFFF'}}>
                  <ActorRow name="Instagram Reel Scraper" sub="apify/instagram-reel-scraper" />
                </div>
                <div style={{position: 'absolute', left: 240, top: 774, ...ui(30, 600)}}>Apify Store</div>
                <div style={{position: 'absolute', left: 240, top: 824, width: 544, height: 150, borderRadius: 16, border: '2px solid #E7E6EA', padding: '0 20px', boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 16}}>
                  <div style={{width: 50, height: 50, borderRadius: 14, background: '#EBEAEE', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
                    <ApifyMark size={30} />
                  </div>
                  <div>
                    <div style={ui(26, 600)}>Find a ready made Actor</div>
                    <div style={ui(20, 400, '#8A8894')}>Thousands of scrapers and tools</div>
                  </div>
                </div>
              </div>
            </AppWindow>
          </div>
          {t > 28.45 && t < 29.4 ? <Cursor x={cur.x} y={cur.y} down={press} opacity={ramp(t, 28.45, 28.55) * (1 - ramp(t, 29.15, 29.3))} /> : null}
          <Sparks x={486} y={1074} p={ramp(t, 29.0, 29.36, (v) => v)} />
          <Frame t={t} at={29.42} end={29.86} x={304} y={1068} w={560} h={120} r={22} />
        </Cam>
        </ApifyPlace>
      ) : null}
    </>
  );
};

// ---------- row 12: the scanner with the belt ----------
const Scanner: React.FC<{t: number}> = ({t}) => {
  const inn = ramp(t, 29.9, 30.25, eIO);
  const out = ramp(t, 32.02, 32.2, eIn);
  const arch = pop(t, 30.05, 0.4);
  const lift = ramp(t, 29.9, 30.25, eIO);
  const belt = (t - 30.0) * 250;
  const slide = mix(20, -24, ramp(t, 29.9, 32.1, (v) => v));
  const pulse = [0, 1, 2, 3].reduce((m, i) => Math.max(m, Math.max(0, 1 - Math.abs(t - (30.95 + i * 0.42)) / 0.16)), 0);
  const items = [0, 1, 2, 3, 4, 5];
  // 2026-11-23: taller scene. Belt top BY (page y = BY + DOWN), arch from the sign down to the belt, bigger reels and cards,
  // the spark kept left of the app buttons, and a reel counter in the space right of the arch.
  const BY = 1100;
  const AH = BY - 470 + 4;
  const SK = {x: 700, y: BY - 200, size: 150};
  const counted = Math.round(ramp(t, 30.7, 32.0, (v) => v) * 25);
  const cardLines = [
    ['Plays', '1.2M'],
    ['Likes', '48K'],
    ['Comments', '912'],
    ['Length', '0:34'],
  ];
  return (
    <div style={{position: 'absolute', inset: 0, opacity: 1 - out, transform: `translateX(${slide}px)`}}>
      {/* the row lifts out of the dashboard and becomes the sign of the arch */}
      <div style={{position: 'absolute', left: mix(399, 128, lift), top: mix(979, 400, lift), width: 470, height: 100, borderRadius: 26, background: '#FFFFFF', boxShadow: '0 18px 44px rgba(69,39,133,0.4)', border: `4px solid ${colors.orange}`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', padding: '0 22px', zIndex: 8, scale: 1 + Math.sin(lift * Math.PI) * 0.08}}>
        <ActorRow name="Instagram Reel Scraper" sub="apify/instagram-reel-scraper" icon={<ApifyIcon size={62} />} />
      </div>
      {/* arch, back leg */}
      <div style={{position: 'absolute', left: 168, top: 470, width: 390, height: AH, scale: arch, transformOrigin: '50% 100%', zIndex: 1}}>
        <div style={{position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: '60px 60px 0 0', background: `linear-gradient(180deg, ${ink}, #2C1660)`, border: `10px solid ${colors.lilacNew}`, borderBottom: 'none', boxSizing: 'border-box', overflow: 'hidden'}}>
          <div style={{position: 'absolute', left: 0, right: 0, top: 40 + ((t * 520) % (AH - 90)), height: 60, background: `linear-gradient(180deg, rgba(239,156,84,0), rgba(239,156,84,0.75))`}} />
        </div>
      </div>
      {/* the reel counter, right of the arch */}
      <div style={{position: 'absolute', left: 600, top: 560, width: 270, height: 196, ...glassM(36, 0.88), display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, scale: String(pop(t, 30.35, 0.4)), opacity: lim(inn * 2), zIndex: 6, boxShadow: '0 18px 40px rgba(69,39,133,0.3)'}}>
        <div style={lab(30)}>REELS READ</div>
        <div style={{fontFamily: fonts.title, fontSize: 112, lineHeight: 1, color: colors.orange, WebkitTextStroke: `10px ${ink}`, paintOrder: 'stroke fill', scale: String(1 + pulse * 0.08)}}>{counted}</div>
      </div>
      {/* belt */}
      <div style={{position: 'absolute', left: -60, top: BY, width: 1240, height: 92, borderRadius: 46, background: `linear-gradient(180deg, #5A36A6, ${ink})`, border: `5px solid ${colors.lilacNew}`, boxSizing: 'border-box', overflow: 'hidden', translate: `0px ${(1 - inn) * 300}px`, zIndex: 2}}>
        {Array.from({length: 18}).map((_, i) => (
          <div key={i} style={{position: 'absolute', left: ((i * 80 + belt) % 1440) - 100, top: 0, width: 26, height: 92, background: 'rgba(230,213,250,0.35)', transform: 'skewX(-18deg)'}} />
        ))}
      </div>
      <div style={{position: 'absolute', left: 70, top: BY + 116, width: 800, display: 'flex', justifyContent: 'space-between', zIndex: 2, opacity: inn}}>
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} style={{width: 46, height: 46, borderRadius: 23, background: colors.lightLilacNew, border: `6px solid ${ink}`, boxSizing: 'border-box', rotate: `${t * 300}deg`}}>
            <div style={{width: 6, height: 16, background: ink, margin: '2px auto'}} />
          </div>
        ))}
      </div>
      {/* reels in, data cards out, the spark takes them */}
      {items.map((i) => {
        const x = -160 + (t - 29.62 - i * 0.42) * 640;
        const p = ramp(x, 330, 400, (v) => v);
        const gone = ramp(x, SK.x - 20, SK.x + 110, eIn);
        if (x < -240 || gone >= 1) return null;
        const y = BY - 246;
        return (
          <div key={i} style={{position: 'absolute', left: x - 90, top: y - gone * 20, zIndex: 4, scale: 1 - gone * 0.85, opacity: 1 - gone * 0.4}}>
            {p < 0.5 ? (
              <div style={{border: '6px solid #FFFFFF', borderRadius: 24, boxShadow: '0 10px 22px rgba(69,39,133,0.4)'}}>
                <Cover i={i + 1} w={176} h={226} />
              </div>
            ) : (
              <div style={{width: 210, height: 238, borderRadius: 26, background: '#FFFFFF', border: `4px solid ${colors.lilacNew}`, boxSizing: 'border-box', padding: 16, boxShadow: '0 10px 22px rgba(69,39,133,0.4)'}}>
                <div style={{height: 12, borderRadius: 6, background: colors.lilacNew, width: '86%'}} />
                <div style={{height: 12, borderRadius: 6, background: colors.lightLilacNew, width: '64%', marginTop: 10}} />
                <div style={{marginTop: 16, ...ui(32, 700, ink)}}>{cardLines[i % 4][0]}</div>
                <div style={ui(36, 500, ink)}>{cardLines[i % 4][1]}</div>
                <div style={{display: 'flex', gap: 8, marginTop: 14, alignItems: 'flex-end'}}>
                  {[20, 32, 24, 42].map((h, k) => (
                    <div key={k} style={{width: 26, height: h, borderRadius: 6, background: k === 3 ? colors.orange : colors.lilacNew}} />
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })}
      {/* front leg of the arch */}
      <div style={{position: 'absolute', left: 168, top: 470, width: 390, height: AH, scale: arch, transformOrigin: '50% 100%', zIndex: 5, pointerEvents: 'none'}}>
        <div style={{position: 'absolute', right: 0, top: 60, bottom: 0, width: 74, background: `linear-gradient(90deg, rgba(197,161,244,0.95), ${colors.lightLilacNew} 60%, #8E62D6)`, borderRadius: '0 40px 0 0'}} />
        <div style={{position: 'absolute', left: 0, top: 60, bottom: 0, width: 74, background: `linear-gradient(90deg, #8E62D6, ${colors.lightLilacNew} 40%, rgba(197,161,244,0.95))`, borderRadius: '40px 0 0 0'}} />
      </div>
      <div style={{position: 'absolute', left: SK.x, top: SK.y, width: SK.size, height: SK.size, zIndex: 7, scale: pop(t, 30.2, 0.4) * (1 + pulse * 0.16), borderRadius: 75, boxShadow: `0 0 ${50 * pulse}px ${18 * pulse}px rgba(239,156,84,0.7)`}}>
        <Spark size={150} color="#D97757" style={{rotate: `${t * 70}deg`}} />
      </div>
    </div>
  );
};

// ---------- row 13: 5 dollars of free usage every month ----------
const FreeUsage: React.FC<{t: number}> = ({t}) => {
  const inn = pop(t, 32.1, 0.4);
  const out = ramp(t, 35.66, 35.84, eIn);
  const z = kf(t, [[32.4, 1], [32.9, 1.18], [33.5, 1.18], [33.8, 1]]);
  const monthAts = [35.05, 35.3, 35.52];
  const mi = monthAts.filter((a) => t >= a).length;
  const fill0 = ramp(t, 32.5, 33.4, eIO);
  const refill = t < 35.05 ? fill0 : ramp(t, monthAts[Math.max(0, mi - 1)], monthAts[Math.max(0, mi - 1)] + 0.2);
  const up = ramp(t, 33.6, 34.0, eOut);
  const roll = ramp(t, 33.55, 34.0, eOut);
  const digit = Math.round(roll * 25) % 10;
  const shown = roll >= 1 ? 5 : digit;
  const dim = ramp(t, 33.6, 33.9) * 0.84;
  return (
    <div style={{position: 'absolute', inset: 0, opacity: 1 - out}}>
      <ApifyPlace>
      <Cam z={z} x={WC.x} y={1200}>
        <div style={{position: 'absolute', inset: 0, transformOrigin: `${WC.x}px ${WC.y}px`, scale: mix(0.7, 1, inn), opacity: lim(inn * 2)}}>
          <AppWindow t={t} kind="browser" h={APH} url="console.apify.com/billing">
            <ApifyMenu on="Billing" />
            <div style={{position: 'absolute', left: 240, top: 30, ...ui(44, 700)}}>Billing</div>
            <div style={{position: 'absolute', left: 240, top: 104, display: 'flex', gap: 14}}>
              {['Current period', 'Pricing', 'Invoices'].map((x, i) => (
                <div key={x} style={{padding: '10px 16px', borderRadius: 12, border: i === 0 ? '2px solid #D8D6DE' : '2px solid transparent', ...ui(26, i === 0 ? 600 : 400, '#2B2A30')}}>{x}</div>
              ))}
            </div>
            <div style={{position: 'absolute', left: 240, top: 194, ...ui(30, 600)}}>Platform usage: $0.00</div>
            <div style={{position: 'absolute', left: 240, top: 252, width: 544, height: 236, borderRadius: 18, border: '2px solid #E7E6EA', padding: '24px 24px', boxSizing: 'border-box'}}>
              <div style={ui(34, 600)}>Plan consumption</div>
              <div style={{marginTop: 22, height: 44, borderRadius: 22, background: '#C9C9CE', overflow: 'hidden'}}>
                <div style={{width: `${refill * 100}%`, height: '100%', background: '#5B7FDB', borderRadius: 22}} />
              </div>
              <div style={{marginTop: 22, ...ui(30, 400, '#4B4A52')}}>
                Free usage <b>$0.00 / {up > 0 ? '' : '$5.00'}</b>
              </div>
            </div>
            <div style={{position: 'absolute', left: 240, top: 518, width: 544, height: 214, borderRadius: 18, border: '2px solid #E7E6EA', padding: '22px 24px', boxSizing: 'border-box'}}>
              <div style={ui(32, 600)}>Usage by services</div>
              {['Actors', 'Storage', 'Data transfer'].map((n, i) => (
                <div key={n} style={{display: 'flex', justifyContent: 'space-between', marginTop: 14, ...ui(26, 400, '#4B4A52')}}>
                  <span>
                    <span style={{display: 'inline-block', width: 18, height: 18, borderRadius: 9, background: ['#3F9A6C', '#8A8FD8', '#E0A24A'][i], marginRight: 12}} />
                    {n}
                  </span>
                  <span>$0.00</span>
                </div>
              ))}
            </div>
            <div style={{position: 'absolute', left: 240, top: 762, width: 544, height: 220, borderRadius: 18, border: '2px solid #E7E6EA', padding: '22px 24px', boxSizing: 'border-box'}}>
              <div style={ui(32, 600)}>Daily usage</div>
              <div style={{position: 'absolute', left: 24, right: 24, bottom: 52, height: 104, borderBottom: '2px solid #D8D6DE', display: 'flex', alignItems: 'flex-end', gap: 10}}>
                {Array.from({length: 14}).map((_, k) => (
                  <div key={k} style={{flex: 1, height: 4, borderRadius: 2, background: '#5B7FDB', opacity: 0.6}} />
                ))}
              </div>
              <div style={{position: 'absolute', left: 24, right: 24, bottom: 14, display: 'flex', justifyContent: 'space-between', ...ui(20, 400, '#8A8894')}}>
                <span>1</span>
                <span>7</span>
                <span>14</span>
              </div>
            </div>
            <AbsoluteFill style={{background: '#FFFFFF', opacity: dim}} />
          </AppWindow>
        </div>
      </Cam>
      </ApifyPlace>
      {/* three calendar pages flip behind the amount, the bar refills on each flip; all centred on the window */}
      <div style={{position: 'absolute', left: 0, top: 0, width: 952, height: 1200, transform: `translate(${AP.x - WC.x}px, 84px)`}}>
      {t >= 35.0 ? (
        <div style={{position: 'absolute', left: 256, top: 440, width: 440, height: 500, perspective: 1200, scale: pop(t, 34.98, 0.3), opacity: 0.96}}>
          {['JAN', 'DEC', 'NOV'].map((m, k) => {
            const idx = 2 - k;
            const f = idx < 2 ? ramp(t, monthAts[idx + 1] - 0.12, monthAts[idx + 1] + 0.06, eIn) : 0;
            return (
              <div key={m} style={{position: 'absolute', inset: 0, borderRadius: 34, background: '#FFFFFF', border: `5px solid ${ink}`, boxSizing: 'border-box', overflow: 'hidden', transformOrigin: '50% 0%', transform: `rotateX(${f * 100}deg)`, backfaceVisibility: 'hidden', boxShadow: '0 18px 40px rgba(69,39,133,0.35)'}}>
                <div style={{height: 118, background: colors.lime, borderBottom: `5px solid ${ink}`, display: 'flex', alignItems: 'center', justifyContent: 'center', ...lab(66)}}>{m}</div>
              </div>
            );
          })}
        </div>
      ) : null}
      {up > 0 ? (
        <div style={{position: 'absolute', left: 0, width: 952, top: mix(700, 560, up), textAlign: 'center', scale: mix(0.2, 1, up) * (1 + Math.sin(lim((t - 33.6) / 0.6) * Math.PI) * 0.12), fontFamily: fonts.title, fontSize: 260, lineHeight: 1, color: colors.orange, WebkitTextStroke: `18px ${ink}`, paintOrder: 'stroke fill', filter: 'drop-shadow(0 12px 22px rgba(69,39,133,0.45))'}}>
          $<span style={{display: 'inline-block', transform: roll < 1 ? `translateY(${Math.sin(t * 60) * 12}px)` : undefined}}>{shown}</span>
        </div>
      ) : null}
      {t >= 34.3 ? (
        <div style={{position: 'absolute', left: 0, width: 952, top: 876, textAlign: 'center', scale: pop(t, 34.3, 0.36)}}>
          <span style={{display: 'inline-block', padding: '8px 34px 14px', borderRadius: 999, background: colors.lilacMist, boxShadow: '0 12px 30px rgba(69,39,133,0.35)', fontFamily: fonts.subtitle, fontSize: 80, lineHeight: 1.1, color: ink, whiteSpace: 'nowrap'}}>free every month</span>
        </div>
      ) : null}
      {t >= 34.9 ? (
        <div style={{position: 'absolute', left: 226, top: 1040, width: 500, height: 44, borderRadius: 20, background: '#FFFFFF', border: `4px solid ${ink}`, boxSizing: 'border-box', overflow: 'hidden', opacity: ramp(t, 34.95, 35.05)}}>
          <div style={{width: `${refill * 100}%`, height: '100%', background: colors.lime}} />
        </div>
      ) : null}
      </div>
    </div>
  );
};

// ---------- row 14: the receipt ----------
const Receipt: React.FC<{t: number}> = ({t}) => {
  const rows: [string, string, number][] = [
    ['25 reels read', '0.07 USD', 36.1],
    ['Free usage', 'minus 0.07 USD', 36.65],
    ['You pay', '0.00 USD', 37.2],
  ];
  const printed = ramp(t, 35.8, 37.3, (v) => v);
  const PH = 820; // 2026-11-23: longer paper (was 560), page y about 468 to 1288
  const H = mix(120, PH, printed);
  const stamp = ramp(t, 37.68, 37.82, eIn);
  const shake = t > 37.8 && t < 38.1 ? Math.sin((t - 37.8) * 90) * 12 * (1 - (t - 37.8) / 0.3) : 0;
  const out = ramp(t, 38.16, 38.34, eIn);
  const dots = (s: string) => s.replace('0.07', '0·07').replace('0.00', '0·00');
  return (
    <div style={{position: 'absolute', inset: 0, transform: `translate(${AP.x - 480 + shake}px, ${-14 + shake * 0.5 - out * 60}px)`, opacity: 1 - out}}>
      <div style={{position: 'absolute', left: 130, top: 404, width: 700, height: 70, borderRadius: 24, background: `linear-gradient(180deg, #5A36A6, ${ink})`, boxShadow: '0 16px 34px rgba(69,39,133,0.45)', scale: pop(t, 35.72, 0.3), zIndex: 3}}>
        <div style={{position: 'absolute', left: 30, right: 30, bottom: 14, height: 14, borderRadius: 7, background: '#150A30'}} />
      </div>
      <div style={{position: 'absolute', left: 166, top: 452, width: 628, height: H, overflow: 'hidden', zIndex: 2, filter: 'drop-shadow(0 0 3px rgba(69,39,133,0.45)) drop-shadow(0 14px 22px rgba(69,39,133,0.3))'}}>
        <div style={{position: 'absolute', left: 0, right: 0, top: H - PH < -40 ? -40 + 0 * H : H - PH, height: H + (H - PH < -40 ? 40 : PH - H), background: '#FFFFFF', boxShadow: '0 20px 40px rgba(69,39,133,0.35)', clipPath: 'polygon(0 0, 100% 0, 100% 97%, 95% 100%, 90% 97%, 85% 100%, 80% 97%, 75% 100%, 70% 97%, 65% 100%, 60% 97%, 55% 100%, 50% 97%, 45% 100%, 40% 97%, 35% 100%, 30% 97%, 25% 100%, 20% 97%, 15% 100%, 10% 97%, 5% 100%, 0 97%)'}}>
          <div style={{display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 18, marginTop: 104}}>
            <ApifyMark size={54} />
            <div style={lab(52)}>RECEIPT</div>
          </div>
          <div style={{borderTop: `4px dashed ${colors.lilacNew}`, margin: '30px 40px 16px'}} />
          {rows.map(([a, b], i) => (
            <div key={a} style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '26px 40px', borderTop: i === 2 ? `4px dashed ${colors.lilacNew}` : undefined, marginTop: i === 2 ? 18 : 0, opacity: ramp(t, rows[i][2], rows[i][2] + 0.15)}}>
              <span style={lab(i === 2 ? 50 : 42)}>{a.toUpperCase()}</span>
              <span style={lab(i === 2 ? 50 : 38)}>{dots(b).toUpperCase()}</span>
            </div>
          ))}
          {/* a barcode at the bottom of the paper */}
          <div style={{position: 'absolute', left: 90, right: 90, bottom: 76, height: 96, display: 'flex', alignItems: 'stretch', gap: 5, opacity: ramp(t, 37.25, 37.4)}}>
            {Array.from({length: 46}).map((_, k) => (
              <div key={k} style={{width: [4, 8, 4, 12, 4, 6][k % 6], background: ink, opacity: k % 7 === 3 ? 0 : 1}} />
            ))}
          </div>
        </div>
      </div>
      {t >= 37.66 ? (
        <div style={{position: 'absolute', left: 250, top: 900, zIndex: 5, rotate: '-9deg', scale: mix(2.6, 1, stamp), opacity: lim(stamp * 1.6)}}>
          <div style={{padding: '4px 46px 10px', borderRadius: 34, border: `12px solid ${ink}`, background: 'rgba(243,237,255,0.92)', boxShadow: `inset 0 0 0 8px ${colors.orange}`, fontFamily: fonts.title, fontSize: 150, lineHeight: 1.08, color: colors.orange, WebkitTextStroke: `12px ${ink}`, paintOrder: 'stroke fill'}}>FREE</div>
        </div>
      ) : null}
      <Sparks x={470} y={990} p={ramp(t, 37.82, 38.2, (v) => v)} size={2.4} n={12} />
    </div>
  );
};

// ---------- rows 15 to 17: the Claude app, Customize, the Apify plugin ----------
const ClaudeMenu: React.FC<{on?: string; press?: number; w?: number}> = ({on, press = 0, w = 216}) => (
  <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: w, background: '#F6F2EC', borderRight: '1.5px solid #E6DFD4'}}>
    <div style={{padding: '24px 18px 14px', ...serif(44)}}>Claude</div>
    {['New chat', 'Chats', 'Projects', 'Artifacts', 'Customize'].map((m) => (
      <div key={m} style={{margin: '4px 10px', padding: '12px 12px', borderRadius: 12, background: m === on ? '#E5DDD0' : 'transparent', display: 'flex', alignItems: 'center', gap: 12, scale: m === 'Customize' ? 1 - press * 0.06 : 1}}>
        <div style={{width: 20, height: 20, borderRadius: m === 'New chat' ? 10 : 5, border: '2.5px solid #6B6357', boxSizing: 'border-box', background: m === 'New chat' ? '#D97757' : 'transparent', borderColor: m === 'New chat' ? '#D97757' : '#6B6357'}} />
        <div style={ui(30, m === on ? 600 : 400, '#2A2620')}>{m}</div>
      </div>
    ))}
    <div style={{position: 'absolute', left: 18, bottom: 16, display: 'flex', alignItems: 'center', gap: 12}}>
      <div style={{width: 42, height: 42, borderRadius: 21, background: ink}} />
      <div style={ui(26, 500, '#2A2620')}>You</div>
    </div>
  </div>
);
const ClaudeOpen: React.FC<{t: number}> = ({t}) => {
  // the dock of row 15
  const dockUp = pop(t, 38.3, 0.4);
  const dockOut = ramp(t, 39.42, 39.66, eIn);
  const drop = ramp(t, 38.62, 38.86, eIn);
  const bounce = t > 38.86 ? Math.abs(Math.sin((t - 38.86) * 11)) * 44 * Math.exp(-(t - 38.86) * 5) : 0;
  const hop = t > 39.3 ? Math.abs(Math.sin((t - 39.3) * 9)) * 40 * Math.exp(-(t - 39.3) * 3) : 0;
  const press = lim(1 - Math.abs(t - 39.3) / 0.08);
  const open = ramp(t, 39.4, 39.7, eIO);
  const flipK = ramp(t, 40.42, 40.72, (v) => v);
  const flip = flipK < 0.5 ? flipK * 180 : flipK < 1 ? -180 + flipK * 180 : 0;
  const web = flipK >= 0.5;
  const custom = ramp(t, 41.54, 41.74, eIO);
  const pressC = lim(1 - Math.abs(t - 41.5) / 0.08);
  const typed = 'apify'.slice(0, Math.floor(ramp(t, 42.2, 42.76, (v) => v) * 5.01));
  const results = ramp(t, 42.72, 42.96, eOut);
  const addPress = lim(1 - Math.abs(t - 43.24) / 0.08);
  const conn = t >= 43.8;
  const cPress = lim(1 - Math.abs(t - 44.1) / 0.08);
  const ok = t >= 44.22;
  // camera: search box, then the Add button, then out
  // 2026-11-23: taller window (WIN.h 930): search box centre at y 624, Apify result card 914 to 1074, Customize in the menu at
  // y 838, dock 1110 to 1258 (its Claude icon at 490, 1184).
  const z = kf(t, [[41.74, 1], [42.15, 1.3], [44.3, 1.3], [44.56, 1]]);
  const fx = kf(t, [[42.8, 620], [43.0, 862]]);
  const fy = 1180; // low centre: the zoomed window stays above the captions
  const out = ramp(t, 44.56, 44.8, eIn);
  const cur = {
    x: kf(t, [[39.0, 700], [39.28, 480], [40.9, 480], [41.46, 190], [41.8, 190], [42.14, 620], [42.9, 620], [43.2, 786]]),
    y: kf(t, [[39.0, 1300], [39.28, 1196], [40.9, 1000], [41.46, 838], [41.8, 838], [42.14, 630], [42.9, 650], [43.2, 1000]]),
  };
  const cable = ramp(t, 44.18, 44.32, eOut);
  const AX = 786;
  const AY = 994;
  const icons: [string, React.ReactNode][] = [
    ['a', <div key="f" style={{width: 92, height: 92, borderRadius: 22, background: 'linear-gradient(180deg, #7BC6FF, #2E7BE6)'}} />],
    ['b', <div key="s" style={{width: 92, height: 92, borderRadius: 22, background: 'linear-gradient(180deg, #FFFFFF, #D8E7FF)', display: 'flex', alignItems: 'center', justifyContent: 'center'}}><div style={{width: 60, height: 60, borderRadius: 30, background: 'conic-gradient(#FF5F57, #FEBC2E, #28C840, #246DFF, #9B30FF, #FF5F57)'}} /></div>],
    ['c', null],
    ['d', <InstaIcon key="i" size={92} />],
    ['e', <div key="n" style={{width: 92, height: 92, borderRadius: 22, background: 'linear-gradient(180deg, #FFE27A, #FFFFFF 26%)'}} />],
  ];
  return (
    <>
      {/* the dock */}
      {t < 39.8 ? (
        <div style={{position: 'absolute', left: 170, top: 1110 + (1 - dockUp) * 260 + dockOut * 300, width: 640, height: 148, ...glassM(46, 0.62), overflow: 'visible', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 26}}>
          {icons.map(([k, ic], i) =>
            i === 2 ? (
              <div key={k} style={{width: 100, height: 100, position: 'relative'}}>
                {t >= 38.6 ? (
                  <div style={{position: 'absolute', left: -4, top: mix(-760, 0, drop) - bounce - hop, scale: 1 - press * 0.12}}>
                    <ClaudeIcon size={108} />
                  </div>
                ) : null}
                {t > 39.3 ? <div style={{position: 'absolute', left: 44, bottom: -16, width: 12, height: 12, borderRadius: 6, background: ink}} /> : null}
              </div>
            ) : (
              <div key={k}>{ic}</div>
            ),
          )}
        </div>
      ) : null}
      {t >= 39.38 ? (
        <Cam z={z} x={fx} y={fy} dx={0} dy={0}>
          <div style={{position: 'absolute', inset: 0, transformOrigin: '490px 1184px', transform: `scale(${mix(0.12, 1, open)})`, opacity: lim(open * 3) * (1 - out)}}>
            <AppWindow t={t} kind={web ? 'browser' : 'mac'} url={web ? 'claude.ai' : 'Claude'} flip={flip}>
              <ClaudeMenu on={custom > 0.5 ? 'Customize' : 'New chat'} press={pressC} />
              {/* greeting page */}
              <div style={{position: 'absolute', left: 216, right: 0, top: 0, bottom: 0, background: '#FCFAF6', opacity: 1 - custom}}>
                <div style={{display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 18, marginTop: 250}}>
                  <Spark size={70} color="#D97757" style={{rotate: `${t * 30}deg`}} />
                  <div style={serif(72)}>Good morning</div>
                </div>
                <div style={{position: 'absolute', left: 30, right: 30, top: 400, height: 220, borderRadius: 32, background: '#FFFFFF', border: '2px solid #E6DFD4', boxShadow: '0 10px 26px rgba(69,39,133,0.1)'}}>
                  <div style={{padding: '28px 30px', ...ui(36, 400, '#9A9284')}}>How can I help you today?</div>
                  <div style={{position: 'absolute', right: 22, bottom: 20, width: 64, height: 64, borderRadius: 20, background: '#D97757', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
                    <svg width={30} height={30} viewBox="0 0 28 28">
                      <path d="M14 25 V4 M5 12 L14 3 L23 12" fill="none" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                </div>
                <div style={{position: 'absolute', left: 30, right: 30, top: 652, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12}}>
                  {['Write', 'Learn', 'Code', 'Life stuff'].map((x) => (
                    <div key={x} style={{padding: '10px 20px', borderRadius: 16, border: '2px solid #E6DFD4', background: '#FFFFFF', ...ui(28, 500, '#4A443B')}}>{x}</div>
                  ))}
                </div>
              </div>
              {/* Customize */}
              <div style={{position: 'absolute', left: 216, right: 0, top: 0, bottom: 0, background: '#FDFCFA', opacity: custom, translate: `${(1 - custom) * 60}px 0px`}}>
                <div style={{position: 'absolute', left: 28, top: 30, ...serif(78)}}>Customize</div>
                <div style={{position: 'absolute', right: 24, top: 48, height: 62, borderRadius: 16, background: '#16131F', padding: '0 20px', display: 'flex', alignItems: 'center', ...ui(30, 600, '#FFFFFF')}}>+ Add</div>
                <div style={{position: 'absolute', left: 28, top: 140, right: 24, height: 76, borderRadius: 20, background: '#F0EDE7', border: `3px solid ${t > 42.1 && t < 43 ? '#D97757' : 'transparent'}`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 14, padding: '0 22px'}}>
                  <svg width={32} height={32} viewBox="0 0 30 30">
                    <circle cx={12} cy={12} r={9} fill="none" stroke="#6B6357" strokeWidth={3.4} />
                    <path d="M19 19 L27 27" stroke="#6B6357" strokeWidth={3.4} strokeLinecap="round" />
                  </svg>
                  <div style={ui(38, 400, typed ? '#16131F' : '#9A9284')}>{typed || 'Search'}</div>
                  {t > 42.1 && t < 42.9 ? <div style={{width: 3, height: 40, background: '#D97757', opacity: Math.sin(t * 18) > 0 ? 1 : 0, marginLeft: -8}} /> : null}
                </div>
                <div style={{position: 'absolute', left: 28, top: 240, display: 'flex', gap: 5}}>
                  {['Skills', 'Connectors', 'Plugins', 'Yours', 'Discover'].map((x, i) => (
                    <div key={x} style={{padding: '8px 10px', borderRadius: 12, background: i === 1 || i === 4 ? '#E8E2D8' : 'transparent', ...ui(24, i === 1 || i === 4 ? 600 : 400, '#2A2620')}}>{x}</div>
                  ))}
                </div>
                {/* before the search: the Data card of the real page */}
                <div style={{position: 'absolute', left: 28, right: 24, top: 330, height: 300, borderRadius: 24, background: '#CFD5C2', padding: '30px 30px', boxSizing: 'border-box', opacity: 1 - results}}>
                  <div style={ui(26, 400, '#5A5F50')}>From Anthropic</div>
                  <div style={serif(54)}>Data</div>
                  <div style={ui(28, 400, '#3F4338', {whiteSpace: 'normal', marginTop: 8})}>Query, chart and explain your data</div>
                  <div style={{marginTop: 22, display: 'inline-block', padding: '10px 26px', borderRadius: 14, background: '#16131F', ...ui(28, 600, '#FFFFFF')}}>Add</div>
                </div>
                {/* the result */}
                <div style={{position: 'absolute', left: 28, right: 24, top: 340, opacity: results, translate: `0px ${(1 - results) * 90}px`}}>
                  <div style={ui(32, 600, '#2A2620')}>More you can add</div>
                  <div style={{marginTop: 88, height: 160, borderRadius: 26, background: '#FFFFFF', border: '2px solid #E9E4DA', display: 'flex', alignItems: 'center', gap: 20, padding: '0 20px', boxSizing: 'border-box'}}>
                    <ApifyIcon size={84} />
                    <div style={{flex: 1}}>
                      <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
                        <div style={ui(40, 700)}>Apify</div>
                        <svg width={32} height={32} viewBox="0 0 32 32">
                          <circle cx={16} cy={16} r={13} fill="none" stroke="#6B6357" strokeWidth={3} />
                          <path d="M10 16 L15 21 L23 12" fill="none" stroke="#6B6357" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </div>
                      <div style={ui(30, 400, '#6B6357')}>Plugin</div>
                    </div>
                    <div style={{width: ok ? 232 : conn ? 178 : 118, height: 68, borderRadius: 18, background: ok ? '#E6F4EA' : conn ? '#16131F' : '#F0EDE7', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, scale: 1 - Math.max(addPress, cPress) * 0.1, ...ui(34, 600, ok ? '#1E7B3C' : conn ? '#FFFFFF' : '#16131F')}}>
                      {ok ? <Tick size={34} p={ramp(t, 44.22, 44.36)} color="#1E9E4A" /> : null}
                      {ok ? 'Connected' : conn ? 'Connect' : 'Add'}
                    </div>
                  </div>
                </div>
              </div>
            </AppWindow>
            <Frame t={t} at={42.98} end={43.7} x={306} y={904} w={560} h={180} r={34} />
          </div>
          {/* the cable of row 7 comes back and plugs into the window */}
          {t >= 44.1 && t < 44.8 ? (
            <svg width={1080} height={1400} style={{position: 'absolute', inset: 0, overflow: 'visible', opacity: 1 - ramp(t, 44.56, 44.72)}}>
              <path d={`M1080 640 Q980 860 ${mix(1010, 884, cable)} ${mix(950, 994, cable)}`} fill="none" stroke={ink} strokeWidth={22} strokeLinecap="round" />
              <path d={`M1080 640 Q980 860 ${mix(1010, 884, cable)} ${mix(950, 994, cable)}`} fill="none" stroke={cable >= 1 ? colors.lime : colors.lilacNew} strokeWidth={12} strokeLinecap="round" style={{filter: cable >= 1 ? `drop-shadow(0 0 14px ${colors.lime})` : undefined}} />
              <rect x={mix(1010, 876, cable) - 22} y={mix(950, 994, cable) - 22} width={40} height={44} rx={11} fill={colors.lightLilacNew} stroke={ink} strokeWidth={5} />
            </svg>
          ) : null}
          <Sparks x={AX} y={AY} p={ramp(t, 43.24, 43.6, (v) => v)} />
          <Sparks x={AX} y={AY} p={ramp(t, 44.12, 44.5, (v) => v)} size={1.2} />
          <Sparks x={190} y={838} p={ramp(t, 41.5, 41.86, (v) => v)} />
          {(t > 39.0 && t < 39.5) || (t > 40.9 && t < 44.4) ? <Cursor x={cur.x} y={cur.y} down={Math.max(press, pressC, addPress, cPress)} opacity={t < 40 ? ramp(t, 39.0, 39.1) * (1 - ramp(t, 39.36, 39.48)) : ramp(t, 40.9, 41.05) * (1 - ramp(t, 44.25, 44.4))} /> : null}
        </Cam>
      ) : t > 39.0 ? (
        <Cursor x={cur.x} y={cur.y} down={press} opacity={ramp(t, 39.0, 39.1)} />
      ) : null}
    </>
  );
};

// ---------- rows 18 to 22: the chat, the request, the report ----------
const MSG = 'Analyse my saved reels. I want to learn:';
const FileChip: React.FC<{ring: number; style?: React.CSSProperties}> = ({ring, style}) => (
  <div style={{display: 'flex', alignItems: 'center', gap: 16, height: 92, width: 430, borderRadius: 20, background: '#F6F2EC', border: '2px solid #E6DFD4', padding: '0 18px', boxSizing: 'border-box', ...style}}>
    <div style={{position: 'relative', width: 58, height: 58}}>
      <svg width={58} height={58} viewBox="0 0 58 58">
        <rect x={8} y={4} width={42} height={50} rx={8} fill={colors.lilacNew} stroke={ink} strokeWidth={3} />
        <text x={29} y={38} textAnchor="middle" fontFamily="Silkscreen" fontSize={22} fill={ink}>
          {'{ }'}
        </text>
      </svg>
      {ring < 1 ? (
        <svg width={58} height={58} viewBox="0 0 58 58" style={{position: 'absolute', inset: 0, rotate: '-90deg'}}>
          <circle cx={29} cy={29} r={22} fill="rgba(255,255,255,0.75)" stroke="rgba(69,39,133,0.15)" strokeWidth={6} />
          <circle cx={29} cy={29} r={22} fill="none" stroke={colors.orange} strokeWidth={6} pathLength={100} strokeDasharray={100} strokeDashoffset={100 * (1 - ring)} strokeLinecap="round" />
        </svg>
      ) : null}
    </div>
    <div style={ui(34, 600, '#2A2620')}>saved_posts.json</div>
  </div>
);
const ClaudeAsk: React.FC<{t: number; grow?: number}> = ({t, grow = 0}) => {
  const inn = pop(t, 44.62, 0.4);
  // row 18
  const cardIn = ramp(t, 44.95, 45.25, eOut);
  const cardOut = ramp(t, 46.1, 46.34, eIn);
  const dl = lim(1 - Math.abs(t - 45.7) / 0.08);
  const jIn = pop(t, 45.74, 0.34);
  const drag = ramp(t, 46.44, 47.36, eIO);
  const landed = t >= 47.4;
  const over = ramp(t, 46.7, 46.85) * (1 - ramp(t, 47.4, 47.5));
  const ring = ramp(t, 47.42, 47.9, (v) => v);
  // row 19 and 20: the message
  const typedN = Math.floor(ramp(t, 48.05, 50.2, (v) => v) * MSG.split(' ').length + 0.001);
  const typed = MSG.split(' ').slice(0, typedN).join(' ');
  const l1 = pop(t, 51.5, 0.3);
  const l2 = pop(t, 52.74, 0.3);
  const l3 = pop(t, 54.3, 0.3);
  const sendPress = lim(1 - Math.abs(t - 54.62) / 0.09);
  const sent = ramp(t, 54.66, 55.1, eIO);
  // camera
  // 2026-11-23: taller window (WIN.h 930): the box sits lower in each step (drop 400, typing 300, list 470, reply bar 770)
  // and the camera centres follow it.
  const z = kf(t, [[46.6, 1], [47.1, 1.16], [47.9, 1.16], [48.3, 1.2], [50.3, 1.2], [50.6, 1], [54.6, 1.05], [55.2, 1], [55.5, 1.05], [56.8, 1.05], [57.1, 1]]);
  const cy = kf(t, [[47.9, 1100], [48.3, 1270], [50.4, 1270], [50.7, 1210], [55, 1210], [55.4, 600]]);
  // row 22
  const doc = ramp(t, 57.12, 57.5, eIO);
  const BOX = {x: 40, y: kf(t, [[47.9, 400], [48.2, 300], [50.35, 300], [50.6, 470], [54.66, 470], [55.1, 770]]), w: 728, h: kf(t, [[47.35, 220], [47.5, 270], [47.9, 270], [48.2, 310], [51.4, 310], [51.6, 360], [54.62, 360], [55.1, 76]])};
  const winX = WIN.x - doc * 330;
  const cur = {x: kf(t, [[45.2, 620], [45.64, 300], [46.1, 300], [46.4, 330]])};
  const jx = mix(120, 214, drag);
  const jy = mix(910, 850, drag) - Math.sin(drag * Math.PI) * 130;
  return (
    <div style={{position: 'absolute', inset: 0, scale: mix(0.8, 1, inn), opacity: lim(inn * 2), transformOrigin: '476px 845px'}}>
      <Cam z={z} x={kf(t, [[46.6, 250], [50.3, 250], [50.7, 400], [54.6, 400], [55.2, 100]])} y={cy}>
        {/* grow (small phone of row 23): the Claude window behind the report fades away so no sliver of it peeks out */}
        <AppWindow t={t} kind="mac" url="Claude" x={winX} style={grow > 0 ? {opacity: 1 - ramp(grow, 0, 0.4)} : undefined}>
          <div style={{position: 'absolute', inset: 0, background: '#FCFAF6'}}>
            {/* greeting */}
            <div style={{position: 'absolute', left: 0, right: 0, top: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 18, opacity: 1 - ramp(t, 47.9, 48.1)}}>
              <Spark size={66} color="#D97757" style={{rotate: `${t * 30}deg`}} />
              <div style={serif(66)}>What shall we learn today?</div>
            </div>
            {/* their sent message, then Claude's answer */}
            {sent > 0 ? (
              <div style={{position: 'absolute', right: 34, top: mix(470, 30, sent), width: 620, borderRadius: 30, background: '#EFE8DC', padding: '18px 26px', boxSizing: 'border-box', opacity: ramp(t, 54.7, 54.85)}}>
                <div style={ui(28, 600, '#6B6357')}>saved_posts.json</div>
                <div style={ui(32, 400, '#2A2620', {whiteSpace: 'normal'})}>{MSG} design inspiration, topic ideas, hooks.</div>
              </div>
            ) : null}
            {t >= 55.15 ? <Answer t={t} /> : null}
            {/* the message box */}
            <div style={{position: 'absolute', left: BOX.x, top: BOX.y, width: BOX.w, height: BOX.h, borderRadius: 32, background: '#FFFFFF', border: '2px solid #E6DFD4', boxSizing: 'border-box', boxShadow: '0 12px 30px rgba(69,39,133,0.12)'}}>
              <div style={{position: 'absolute', inset: 8, borderRadius: 25, border: `5px dashed ${colors.orange}`, background: 'rgba(239,156,84,0.1)', opacity: over, display: 'flex', alignItems: 'center', justifyContent: 'center', ...ui(34, 600, '#B86A22')}}>Drop files here</div>
              {t < 54.7 ? (
                <>
                  {landed ? <FileChip ring={ring} style={{position: 'absolute', left: 22, top: 20, scale: String(pop(t, 47.4, 0.3))}} /> : null}
                  {!landed && over < 0.3 ? <div style={{padding: '28px 30px', ...ui(36, 400, '#9A9284')}}>How can I help you today?</div> : null}
                  {t >= 48 ? (
                    <div style={{position: 'absolute', left: 28, right: 28, top: 134, ...ui(40, 400, '#16131F', {whiteSpace: 'normal'})}}>
                      {t < 51.4 ? typed : 'I want to learn:'}
                      {t < 50.6 || (t > 51 && t < 54.5) ? <span style={{display: 'inline-block', width: 4, height: 40, background: '#D97757', marginLeft: 8, verticalAlign: 'middle', opacity: Math.sin(t * 9) > -0.2 ? 1 : 0}} /> : null}
                    </div>
                  ) : null}
                  {l1 > 0 ? <LineChip text="design inspiration" k={l1} x={28} y={200} /> : null}
                  {l2 > 0 ? <LineChip text="topic ideas" k={l2} x={446} y={200} /> : null}
                  {l3 > 0 ? <LineChip text="hooks" k={l3} x={28} y={272} /> : null}
                </>
              ) : (
                <div style={{padding: '14px 26px', ...ui(30, 400, '#9A9284', {opacity: sent})}}>Reply to Claude</div>
              )}
              <div style={{position: 'absolute', right: 18, bottom: mix(18, 8, sent), width: 60, height: 60, borderRadius: 18, background: '#D97757', opacity: t > 48.2 ? 1 : 0.45, display: 'flex', alignItems: 'center', justifyContent: 'center', scale: (1 - sendPress * 0.14) * mix(1, 0.86, sent)}}>
                <svg width={30} height={30} viewBox="0 0 28 28">
                  <path d="M14 25 V4 M5 12 L14 3 L23 12" fill="none" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            </div>
          </div>
        </AppWindow>
        {/* row 20: the three little demonstrations above the box */}
        {t >= 50.5 && t < 51.75 ? <DemoDesign t={t} /> : null}
        {t >= 51.75 && t < 52.95 ? <DemoTopics t={t} /> : null}
        {t >= 52.95 && t < 54.6 ? <DemoRoller t={t} /> : null}
        <Sparks x={WIN.x + 40 + 728 - 48} y={WIN.y + 66 + 470 + 360 - 48} p={ramp(t, 54.62, 55.0, (v) => v)} />
        {/* row 18: the real download card and the file */}
        {t >= 44.9 && t < 46.4 ? (
          <div style={{position: 'absolute', left: mix(-700, 84, cardIn) - cardOut * 800, top: 580, width: 560, height: 264, borderRadius: 28, overflow: 'hidden', background: '#FFFFFF', boxShadow: '0 22px 54px rgba(69,39,133,0.42), 0 0 0 3px #FFFFFF', scale: 1}}>
            <Img src={staticFile(DIR + 'ex_download_card_v01.jpg')} style={{position: 'absolute', left: 0, top: 0, width: 560}} />
            <div style={{position: 'absolute', left: 371, top: 115, ...ui(18.5, 400, '#65676B')}}>JSON</div>
            <div style={{position: 'absolute', left: 33, top: 181, width: 240, height: 60, borderRadius: 30, background: 'rgba(69,39,133,0.25)', opacity: dl}} />
            <Frame t={t} at={45.3} end={45.74} x={28} y={178} w={250} h={64} r={34} bw={6} />
          </div>
        ) : null}
        {t >= 45.72 && !landed ? <JsonCard style={{left: jx, top: jy, scale: String(jIn * mix(1, 0.8, drag)), rotate: `${Math.sin(drag * Math.PI) * -7}deg`, zIndex: 5}} /> : null}
        {t > 45.2 && t < 47.6 ? <Cursor x={t < 46.44 ? cur.x : jx + 250} y={t < 46.44 ? (t < 45.9 ? 792 + (1 - ramp(t, 45.2, 45.64)) * 260 : mix(792, 990, ramp(t, 45.95, 46.35, eIO))) : jy + 80} down={Math.max(dl, t > 46.4 && t < 47.4 ? 1 : 0)} opacity={ramp(t, 45.2, 45.35) * (1 - ramp(t, 47.45, 47.6))} /> : null}
        <Sparks x={400} y={910} p={ramp(t, 47.4, 47.8, (v) => v)} size={1.4} />
        {/* row 22: the report */}
        {doc > 0 ? <Report t={t} k={doc} grow={grow} /> : null}
      </Cam>
    </div>
  );
};
const LineChip: React.FC<{text: string; k: number; x: number; y: number}> = ({text, k, x, y}) => (
  <div style={{position: 'absolute', left: x, top: y, scale: k, transformOrigin: '0% 50%', display: 'flex', alignItems: 'center', gap: 14}}>
    <div style={{width: 18, height: 18, borderRadius: 9, background: colors.orange}} />
    <div style={ui(38, 500, '#16131F')}>{text}</div>
  </div>
);
const DemoBack: React.FC<{t: number; a: number; b: number; children: React.ReactNode}> = ({t, a, b, children}) => {
  const inn = pop(t, a, 0.34);
  const out = ramp(t, b - 0.24, b, eIn);
  return <div style={{position: 'absolute', left: 112, top: 610 + out * 280, width: 728, height: 266, ...glassM(36, 0.9), overflow: 'visible', scale: String(mix(0.6, 1, inn) * (1 - out * 0.8)), opacity: lim(inn * 2) * (1 - ramp(t, b - 0.06, b)), boxShadow: '0 18px 40px rgba(69,39,133,0.3)'}}>{children}</div>;
};
const DemoDesign: React.FC<{t: number}> = ({t}) => {
  const apart = ramp(t, 50.75, 51.1, eOut);
  const sw = ['#452785', '#C5A1F4', '#EF9C54', '#E7EE65', '#E6D5FA'];
  return (
    <DemoBack t={t} a={50.5} b={51.75}>
      <div style={{position: 'absolute', left: 40, top: 28, rotate: `${-4 * apart}deg`, border: '5px solid #FFFFFF', borderRadius: 22, boxShadow: '0 10px 24px rgba(69,39,133,0.35)'}}>
        <Cover i={1} w={150} h={198} />
      </div>
      {sw.map((c, i) => {
        const k = ramp(t, 50.8 + i * 0.07, 51.1 + i * 0.07, eOut);
        return <div key={c} style={{position: 'absolute', left: mix(100, 250 + i * 92, k), top: mix(110, 46, k) - Math.sin(k * Math.PI) * 50, width: 76, height: 76, borderRadius: 24, background: c, border: '4px solid #FFFFFF', boxSizing: 'border-box', boxShadow: '0 8px 18px rgba(69,39,133,0.35)', scale: String(Math.max(0.01, k))}} />;
      })}
      <div style={{position: 'absolute', left: 250, top: 152, display: 'flex', alignItems: 'center', gap: 18, opacity: ramp(t, 51.1, 51.25), translate: `${(1 - ramp(t, 51.1, 51.3)) * -40}px 0px`}}>
        <div style={{fontFamily: fonts.title, fontSize: 64, color: ink, lineHeight: 1}}>Aa</div>
        <div style={{padding: '8px 22px', borderRadius: 99, background: colors.orange, ...lab(34)}}>BIG ROUND TITLE</div>
      </div>
    </DemoBack>
  );
};
const DemoTopics: React.FC<{t: number}> = ({t}) => (
  <DemoBack t={t} a={51.75} b={52.95}>
    <div style={{position: 'absolute', left: 40, top: 28, border: '5px solid #FFFFFF', borderRadius: 22, boxShadow: '0 10px 24px rgba(69,39,133,0.35)'}}>
      <Cover i={4} w={150} h={198} />
    </div>
    {['AI bloopers', 'Free AI tools', 'Claude tips'].map((x, i) => {
      const k = ramp(t, 51.95 + i * 0.16, 52.25 + i * 0.16, eOut);
      return (
        <div key={x} style={{position: 'absolute', left: mix(60, 232 + i * 162, k), top: mix(60, 62 + (i % 2) * 18, k) - Math.sin(k * Math.PI) * 60, width: 152, height: 150, background: [colors.lime, colors.lightLilacNew, '#FFD9B8'][i], borderRadius: 8, boxShadow: '0 12px 22px rgba(69,39,133,0.32)', rotate: `${[-5, 3, -3][i] * k}deg`, scale: String(Math.max(0.01, k)), display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontFamily: fonts.caption, fontSize: 40, lineHeight: 1.05, color: ink}}>
          {x}
        </div>
      );
    })}
  </DemoBack>
);
const DemoRoller: React.FC<{t: number}> = ({t}) => {
  const names = ['HOOKS', 'EDITING', 'CAPTIONS', 'TIPS'];
  const pos = ramp(t, 53.1, 54.1, eOut) * 8;
  return (
    <DemoBack t={t} a={52.95} b={54.55}>
      <div style={{position: 'absolute', left: 150, top: 20, width: 430, height: 226, overflow: 'hidden', borderRadius: 30}}>
        <div style={{position: 'absolute', left: 0, right: 0, top: 70, height: 86, borderRadius: 43, background: '#FFFFFF', boxShadow: '0 8px 22px rgba(69,39,133,0.25)', border: `5px solid ${t > 54.05 ? colors.orange : colors.lilacNew}`, boxSizing: 'border-box'}} />
        {Array.from({length: 14}).map((_, i) => {
          const d = i - pos - 0;
          if (Math.abs(d) > 2.2) return null;
          return (
            <div key={i} style={{position: 'absolute', left: 0, right: 0, top: 113 - 26 + d * 78, textAlign: 'center', ...lab(44), opacity: 1 - Math.min(0.75, Math.abs(d) * 0.55), scale: String(1 - Math.min(0.3, Math.abs(d) * 0.18)), transform: `perspective(500px) rotateX(${-d * 34}deg)`}}>
              {names[((i % 4) + 4) % 4]}
            </div>
          );
        })}
      </div>
      <Sparks x={364} y={128} p={ramp(t, 54.1, 54.5, (v) => v)} size={1.6} />
    </DemoBack>
  );
};
const Answer: React.FC<{t: number}> = ({t}) => {
  const think = t < 55.62;
  const list = [0, 1, 2];
  const yes = pop(t, 56.5, 0.32);
  return (
    <>
      {/* 2026-11-23: spread over the taller window (the reply bar now sits at 770) */}
      <div style={{position: 'absolute', left: 34, top: 290, opacity: ramp(t, 55.15, 55.3)}}>
        <Spark size={70} color="#D97757" style={{rotate: `${t * (think ? 320 : 40)}deg`, scale: String(1 + (think ? Math.sin(t * 14) * 0.12 : 0))}} />
      </div>
      {list.map((i) => {
        const k = pop(t, 55.5 + i * 0.1, 0.3);
        return k > 0 ? (
          <div key={i} style={{position: 'absolute', left: 124 + i * 140, top: 250, scale: String(k), border: '4px solid #FFFFFF', borderRadius: 18, boxShadow: '0 8px 18px rgba(69,39,133,0.28)'}}>
            <Cover i={i + 5} w={118} h={150} />
          </div>
        ) : null;
      })}
      <div style={{position: 'absolute', left: 560, top: 300, opacity: ramp(t, 55.75, 55.9), ...ui(40, 600, '#6B6357')}}>+ 22 more</div>
      <div style={{position: 'absolute', left: 124, right: 40, top: 446, opacity: ramp(t, 55.85, 56.05), translate: `0px ${(1 - ramp(t, 55.85, 56.05)) * 20}px`, ...serif(56)}}>
        25 reels, about 0.07 USD.
        <br />
        Shall I start?
      </div>
      {yes > 0 ? (
        <div style={{position: 'absolute', right: 34, top: 630, scale: String(yes), transformOrigin: '100% 50%', display: 'flex', alignItems: 'center', gap: 16, padding: '14px 26px', borderRadius: 30, background: colors.lightLilacNew, ...ui(40, 600, ink)}}>
          Yes, go
          <div style={{width: 46, height: 46, borderRadius: 23, background: colors.orange, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
            <Tick size={30} p={ramp(t, 56.6, 56.8)} color="#FFFFFF" />
          </div>
        </div>
      ) : null}
    </>
  );
};
// grow (0 to 1): only in the small phone Dudu holds in row 23 (2026-11-23, their request "use a bit more of the vertical
// space inside the phone"). The big phone of rows 11 to 22 shows the screen only down to the captions, the small one shows
// all of it, so there the report stretches from just under the top of the screen to just above its bottom (page y 330 to
// 2130 = screen y 140 to 1940), gets wider and centred, and a third reel card pops into each column.
const Report: React.FC<{t: number; k: number; grow?: number}> = ({t, k, grow = 0}) => {
  const sort = ramp(t, 59.36, 59.95, eIO);
  const out = ramp(t, 60.4, 60.5);
  const g = eIO(ramp(grow, 0, 0.55));
  const rows = [
    {c: 1, n: '8K plays', col: 0},
    {c: 4, n: '3 tips', col: 2},
    {c: 5, n: 'Story', col: 1},
    {c: 7, n: '699 plays', col: 0},
    {c: 8, n: 'Question', col: 2},
    {c: 3, n: 'How to', col: 1},
  ];
  // the extra card of each column in the small phone
  const more = [
    {c: 0, n: '12K plays', col: 0},
    {c: 2, n: 'AI news', col: 1},
    {c: 6, n: 'Hot take', col: 2},
  ];
  const cols = ['DESIGN', 'TOPICS', 'HOOKS'];
  // 2026-11-23: taller report (930, was 712): taller columns and bigger reel cards.
  const W = mix(720, 880, g);
  const X = mix(mix(1000, 128, k), 540 - 880 / 2, g);
  const TOP = mix(WIN.y, 330, g);
  const H = mix(WIN.h, 1800, g);
  const zoom = mix(1.12, 1, ramp(t, 57.4, 60.2, (v) => v));
  // columns and the sorted cards
  const CW = mix(212, 264, g);
  const colX = (i: number) => 30 + i * (CW + 12);
  const colTop = mix(148, 160, g);
  const colH = H - colTop - 30;
  const slotH = mix(334, (colH - 88) / 3, g);
  const card = {w: CW - 24, h: slotH - 20};
  const coverW = card.w - 32;
  const coverH = mix(196, card.h - 150, g);
  const cardAt = (col: number, slot: number) => ({x: colX(col) + 12, y: colTop + 74 + slot * slotH});
  const Inside: React.FC<{c: number; n: string}> = ({c, n}) => (
    <>
      <div style={{position: 'absolute', left: 14, top: 12}}>
        <Cover i={c} w={coverW} h={coverH} />
      </div>
      <div style={{position: 'absolute', left: 14, top: coverH + 26, width: card.w - 38}}>
        <div style={{height: 14, borderRadius: 7, background: colors.lilacNew, width: '90%'}} />
        <div style={{height: 12, borderRadius: 6, background: colors.lightLilacNew, width: '62%', marginTop: 10}} />
      </div>
      <div style={{position: 'absolute', left: 14, top: coverH + 64, ...ui(mix(32, 34, g), 600, ink)}}>{n}</div>
    </>
  );
  return (
    <div style={{position: 'absolute', left: X, top: TOP, width: W, height: H, borderRadius: 30, background: '#FFFFFF', boxShadow: '0 26px 64px rgba(69,39,133,0.45), 0 0 0 2px rgba(69,39,133,0.14)', overflow: 'hidden', opacity: 1 - out * 0, scale: String(zoom), transformOrigin: '40% 70%'}}>
      <div style={{position: 'absolute', left: 36, top: 30, display: 'flex', alignItems: 'center', gap: 16}}>
        <Spark size={mix(56, 64, g)} color="#D97757" />
        <div style={serif(mix(70, 78, g))}>Your saved reels</div>
      </div>
      <div style={{position: 'absolute', left: 36, right: 36, top: mix(126, 138, g), height: 3, background: '#EEE8F7'}} />
      {cols.map((c, i) => (
        <div key={c} style={{position: 'absolute', left: colX(i), top: colTop, width: CW, height: colH, borderRadius: 24, background: [colors.lilacMist, '#F8F6D8', '#FDEBDC'][i], opacity: sort, scale: String(mix(0.9, 1, sort))}}>
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 16px 0'}}>
            <div style={lab(32)}>{c}</div>
            <div style={{minWidth: 44, height: 44, borderRadius: 22, background: colors.orange, display: 'flex', alignItems: 'center', justifyContent: 'center', scale: String(Math.max(0.01, pop(t, 60.0 + i * 0.06, 0.25))), ...ui(28, 700, ink)}}>{[9, 8, 8][i]}</div>
          </div>
        </div>
      ))}
      {rows.map((r, i) => {
        const at = 57.6 + i * 0.16;
        const inn = ramp(t, at, at + 0.22, eOut);
        const s = ramp(t, 59.36 + i * 0.05, 59.85 + i * 0.05, eIO);
        if (inn <= 0) return null;
        const slot = rows.slice(0, i).filter((q) => q.col === r.col).length;
        if (s >= 1) {
          const p = cardAt(r.col, slot);
          return (
            <div key={i} style={{position: 'absolute', left: p.x, top: p.y, width: card.w, height: card.h, borderRadius: 18, background: '#FFFFFF', border: '2px solid #EEE8F7', boxSizing: 'border-box', boxShadow: '0 8px 18px rgba(69,39,133,0.2)', overflow: 'hidden'}}>
              <Inside c={r.c} n={r.n} />
            </div>
          );
        }
        const x = mix(36, 42 + r.col * 224, s);
        const y = mix(150 + i * 120, 222 + slot * 334, s) - Math.sin(s * Math.PI) * 40;
        const w = mix(648, 188, s);
        const h = mix(100, 314, s);
        return (
          <div key={i} style={{position: 'absolute', left: x + (1 - inn) * 60, top: y, width: w, height: h, opacity: inn, borderRadius: 18, background: '#FFFFFF', border: '2px solid #EEE8F7', boxSizing: 'border-box', boxShadow: s > 0 ? '0 8px 18px rgba(69,39,133,0.2)' : undefined, overflow: 'hidden'}}>
            <div style={{position: 'absolute', left: mix(10, 14, s), top: mix(10, 12, s)}}>
              <Cover i={r.c} w={mix(62, 156, s)} h={mix(76, 196, s)} />
            </div>
            <div style={{position: 'absolute', left: mix(92, 14, s), top: mix(20, 222, s), width: mix(320, 150, s)}}>
              <div style={{height: 14, borderRadius: 7, background: colors.lilacNew, width: '90%'}} />
              <div style={{height: 12, borderRadius: 6, background: colors.lightLilacNew, width: '62%', marginTop: 10}} />
            </div>
            <div style={{position: 'absolute', left: mix(430, 14, s), top: mix(28, 260, s), ...ui(32, 600, ink)}}>{r.n}</div>
            <div style={{position: 'absolute', right: 16, top: mix(28, 252, s), width: 42, height: 42, borderRadius: 21, background: colors.orange, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 1 - s, scale: String(Math.max(0.01, pop(t, 58.3 + i * 0.12, 0.25)))}}>
              <Tick size={28} p={ramp(t, 58.35 + i * 0.12, 58.55 + i * 0.12)} color="#FFFFFF" />
            </div>
          </div>
        );
      })}
      {/* the third card of each column, only in the small phone */}
      {more.map((r, i) => {
        const k2 = ramp(grow, 0.45 + i * 0.12, 0.75 + i * 0.12, eOut);
        if (k2 <= 0) return null;
        const p = cardAt(r.col, 2);
        return (
          <div key={`m${i}`} style={{position: 'absolute', left: p.x, top: p.y + (1 - k2) * 70, width: card.w, height: card.h, opacity: k2, borderRadius: 18, background: '#FFFFFF', border: '2px solid #EEE8F7', boxSizing: 'border-box', boxShadow: '0 8px 18px rgba(69,39,133,0.2)', overflow: 'hidden'}}>
            <Inside c={r.c} n={r.n} />
          </div>
        );
      })}
      <Sheen p={ramp(t, 60.0, 60.5, (v) => v)} strength={0.8} />
    </div>
  );
};
// What the phone shows at scene time t, in px of its own screen (960 x 2060), for the camera that comes back out of it.
// grow (0 to 1): the report stretches over the whole screen of the small phone (row 23, see Report).
export const PhoneScreenAt: React.FC<{t: number; grow?: number}> = ({t, grow = 0}) => (
  <div style={{position: 'absolute', left: 0, top: 0, width: 960, height: 2060, overflow: 'hidden'}}>
    <div style={{position: 'absolute', inset: 0, background: PHONE_BG}} />
    <div style={{position: 'absolute', left: -SX, top: -SY + DOWN, width: 1080, height: 2400}}>
      <ClaudeAsk t={t} grow={grow} />
    </div>
  </div>
);
