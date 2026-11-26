import React, {useContext, useEffect, useMemo, useRef, useState} from 'react';
import {Player} from '@remotion/player';
import {AbsoluteFill} from 'remotion';
import {animCombo, animIn, animLongLength, animOut, type Anim} from '../../src/clipAnim';
import {filterPresets} from '../../src/looks';
import {relightPresets} from '../../src/graphics/Relight';
import {videoFxList} from '../../src/graphics/VideoFx';
import {Text, textAnimLabels, textSchema} from '../../src/graphics/Text';
import {LazyThumb, captionLooks} from './Library';
import {AnimPreview, FilterThumb, fxCss} from './LooksTabs';
import {demoStill} from './demo';
import {AutoPlay, CaptionHover, CaptionStill, FxHover} from './hoverPlay';
import {StylePic, VoicePic, captionIdeas} from './StylePreviews';
import {entryForRow} from './libraryEntries';
import {insert, type Group, type Row} from './LibraryPanel';
import type {Props} from './types';

// The whole library on the full screen: a menu of the categories on the left, and every item of
// ANIMATION_LIBRARY.md as a card with a picture of it. The pictures are drawn by the same code as the video where the
// editor has it (graphics, video animations, Lottie, text animations, transitions, effects, filters, lights,
// captions); sounds can be played; the others show a placeholder until a preview is made.

const norm = (s: string) => s.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]/g, '');
const textLabelToId = Object.fromEntries(Object.entries(textAnimLabels).map(([k, v]) => [norm(v), k]));
const animByLabel = (list: readonly (readonly [string, string, ...string[]])[]) => Object.fromEntries(list.map(([k, l]) => [norm(l), k]));
const transIn = animByLabel(animIn);
const transOut = animByLabel(animOut);
const transCombo = animByLabel(animCombo);
const fxByLabel = Object.fromEntries(videoFxList.map(([k, l]) => [norm(l), k]));
const filterByLabel = Object.fromEntries(Object.entries(filterPresets).map(([k, p]) => [norm(p.label), k]));
const lightByLabel = Object.fromEntries(Object.entries(relightPresets).map(([k, p]) => [norm(p.label), k]));
// Read when drawn, not when the file loads (Library.tsx and this file import each other through the app).
const captionByLabel = () => Object.fromEntries(captionLooks.map((c) => [norm(c.label), c]));

// The Type / Kind / Where column of a row, when the table has one.
const col = (r: Row, re: RegExp) => {
  const i = r.head.findIndex((h) => re.test(h));
  return i >= 0 ? r.cells[i] ?? '' : '';
};

// A preview that fails to draw shows the placeholder instead of breaking the page.
class Safe extends React.Component<{children: React.ReactNode}, {bad: boolean}> {
  state = {bad: false};
  static getDerivedStateFromError() {
    return {bad: true};
  }
  render() {
    return this.state.bad ? <Placeholder /> : this.props.children;
  }
}

const Placeholder: React.FC<{icon?: string}> = ({icon = '✦'}) => (
  <div className="lf-pic lf-placeholder">
    <span>{icon}</span>
    <small>Preview coming</small>
  </div>
);

// The sample goes through the text's own settings list first, so the settings it leaves out get their defaults
// (without them the text crashed and the preview stayed empty, the user "text animation is not working").
const TextSample: React.FC<{p: Props}> = ({p}) => (
  <AbsoluteFill style={{background: '#2c2239'}}>
    <Text {...textSchema.parse(p)} />
  </AbsoluteFill>
);

const TextAnimThumb: React.FC<{id: string; where: string}> = ({id, where}) => {
  const auto = useContext(AutoPlay);
  const [hovered, setHover] = useState(false);
  const hover = auto || hovered;
  const part = /out/i.test(where) ? 'out' : /loop/i.test(where) ? 'loop' : 'in';
  const props: Props = {text: 'Hello', style: {font: 'Fredoka', size: 190, align: 'center', color: '#F3EDFF'}, width: 1000, y: 300, animDuration: 0.35, animIn: part === 'in' ? id : 'none', animOut: part === 'out' ? id : 'none', animLoop: part === 'loop' ? id : 'none'};
  return (
    <div className="lf-pic lf-wide" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      {hover ? (
        <Player component={TextSample} inputProps={{p: props}} durationInFrames={60} compositionWidth={1080} compositionHeight={600} fps={30} style={{width: '100%', height: '100%'}} autoPlay loop controls={false} acknowledgeRemotionLicense />
      ) : (
        <span className="lf-text-sample">Hello</span>
      )}
    </div>
  );
};

const StillPic: React.FC<{still: string | null; style?: React.CSSProperties; children?: React.ReactNode; className?: string}> = ({still, style, children, className}) => (
  <div className={`lf-pic ${className ?? ''}`}>
    {still ? <img src={still} style={style} alt="" /> : <div className="lf-still-missing" />}
    {children}
  </div>
);

const SoundPic: React.FC<{name: string; sounds: Record<string, {src: string; trimStart?: number; volume?: number}> | null; file?: string}> = ({name, sounds, file}) => {
  const s = sounds?.[name] ?? (file ? {src: file} : undefined);
  const audio = useRef<HTMLAudioElement | null>(null);
  const [on, setOn] = useState(false);
  if (!s) return <Placeholder icon="♪" />;
  const play = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (on) {
      audio.current?.pause();
      return;
    }
    const a = new Audio(`/${s.src}`);
    a.currentTime = s.trimStart ?? 0;
    a.volume = Math.min(1, s.volume ?? 1);
    a.onended = a.onpause = () => setOn(false);
    audio.current = a;
    void a.play();
    setOn(true);
  };
  return (
    <div className="lf-pic lf-sound">
      <div className="lf-wave" aria-hidden>
        {Array.from({length: 18}, (_, i) => (
          <i key={i} style={{height: `${20 + Math.abs(Math.sin(i * 1.7 + name.length)) * 70}%`}} />
        ))}
      </div>
      <button className="lf-play" onClick={play} title={on ? 'Stop' : 'Listen'}>
        {on ? '■' : '▶'}
      </button>
    </div>
  );
};

// On phones only the cards near the screen keep their picture; the others hold an empty box of the same size.
// the user "it continues to bring me back up at some point when I scroll down": every picture stayed drawn
// once seen (by the end about 90 drawing surfaces and 255 pictures), iPhone Safari ran out of memory and reloaded the
// page, which starts again at the top.
const NearScreen: React.FC<{root: React.RefObject<HTMLElement | null>; wide: boolean; children: React.ReactNode}> = ({root, wide, children}) => {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const height = useRef(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), {root: root.current, rootMargin: '900px 0px'});
    io.observe(el);
    return () => io.disconnect();
  }, [root]);
  // The empty box keeps the height the picture had, so nothing above the screen changes size (that would move the page).
  useEffect(() => {
    if (near && box.current) height.current = box.current.offsetHeight;
  });
  return (
    <div ref={box} style={!near && height.current ? {height: height.current} : undefined}>
      {near ? children : height.current ? null : <div className={`lf-pic${wide ? ' lf-wide' : ''}`} />}
    </div>
  );
};

// The file name of a card's picture in posters/ ("2.2-whip-pan-in").
const posterKey = (sec: string, name: string) => `${sec}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;

// True on the shared library site (editor/share/), false in the editor.
const SiteMode = React.createContext(false);

// Picks the picture for one row from the section it is in.
const Pic: React.FC<{sec: string; r: Row; still: string | null; sounds: Record<string, {src: string}> | null}> = ({sec, r, still, sounds}) => {
  const site = useContext(SiteMode);
  // A renamed item keeps its old name in the row ("Old name: …"); the editor's own lists still use the old one.
  // Only the row's own old name counts, not the old name of a row merged into it ("merged row …").
  const old = r.cells.join(' | ').split('merged row')[0].match(/Old name: ([^|;]+?)\.?\s*(?:[|;]|$)/)?.[1];
  const n = norm(old ?? r.name);
  // The editor's lists may use the current name or the old one: try the current name first.
  const pick = <T,>(m: Record<string, T>): T | undefined => m[norm(r.name)] ?? m[n];
  if (sec === '1.1') {
    // "Pop in", "Cloud loop": the text's own list names them without the In / Out / Loop part.
    const id = pick(textLabelToId) ?? textLabelToId[norm(r.name.replace(/\s+(in|out|loop)$/i, ''))] ?? Object.entries(textLabelToId).find(([k]) => k.startsWith(n))?.[1];
    return id ? <TextAnimThumb id={id} where={col(r, /where/i)} /> : <Placeholder icon="T" />;
  }
  if (sec === '1.2') {
    const caps = captionByLabel();
    const c = caps[n] ?? Object.entries(caps).find(([k]) => n.startsWith(k) || k.startsWith(n))?.[1] ?? (captionIdeas[n] ? {style: captionIdeas[n]} : undefined);
    if (!c) return <Placeholder icon="💬" />;
    return (
      <CaptionHover style={c.style} tall className="lf-pic">
        <CaptionStill style={c.style} />
      </CaptionHover>
    );
  }
  if (sec === '2.2') {
    const kind = col(r, /kind/i);
    const part: 'in' | 'out' | 'combo' = /out/i.test(kind) ? 'out' : /combo|loop|whole/i.test(kind) ? 'combo' : 'in';
    const k = pick(part === 'in' ? transIn : part === 'out' ? transOut : transCombo) ?? pick(transIn) ?? pick(transOut) ?? pick(transCombo);
    if (!k) return <Placeholder icon="⇄" />;
    const anim = {[part]: part === 'combo' ? {type: k, speed: 1} : {type: k, duration: animLongLength[k] ?? 0.6}} as Anim;
    return (
      <div className="lf-pic">
        <AnimPreview anim={anim} still={still} />
      </div>
    );
  }
  if (sec === '3.3') {
    const way = /out/i.test(r.name) && !/in/i.test(r.name) ? 'out' : /in.*out|&/i.test(r.name) ? 'inout' : 'in';
    return <StillPic still={still} className={`lf-zoom lf-zoom-${way}`} />;
  }
  if (sec === '3.2') {
    const k = pick(fxByLabel);
    return k ? (
      <FxHover effect={k} className="lf-pic">
        <StillPic still={still} style={fxCss[k]} />
      </FxHover>
    ) : (
      <Placeholder icon="✨" />
    );
  }
  if (sec.startsWith('5')) {
    const k = pick(filterByLabel);
    return k ? (
      <div className="lf-pic">
        <FilterThumb preset={k} still={still} />
      </div>
    ) : (
      <Placeholder icon="🎨" />
    );
  }
  if (sec === '6') {
    const k = pick(lightByLabel);
    if (!k) return <Placeholder icon="💡" />;
    const p = relightPresets[k];
    const glow = p.lights.map((l) => `radial-gradient(circle at ${(l.x / 1080) * 100}% ${(l.y / 1920) * 100}%, ${l.color}, transparent 65%)`).join(', ');
    return (
      <StillPic still={still}>
        <div className="lf-light" style={{background: glow}} />
      </StillPic>
    );
  }
  // AI transitions that are clip transitions (Start button, Video game on…): the same live preview as the others.
  const clipT = sec === '2.1' ? col(r, /type/i).match(/clip transition: (\w+) \((In|Out)\)/) : null;
  if (clipT) {
    const part = clipT[2] === 'Out' ? 'out' : 'in';
    const anim = {[part]: {type: clipT[1], duration: animLongLength[clipT[1]] ?? 0.6}} as Anim;
    return (
      <div className="lf-pic">
        <AnimPreview anim={anim} still={still} />
      </div>
    );
  }
  // AI transitions, AI effects, animated titles and graphics animations: the catalogue item for the row
  // (libraryEntries.ts, shared with the Build tab). Swipe is shown over the demo clip;
  // graphics animations go over any video, so they are shown on the purple background without the demo person.
  const graphicSec = sec === '1.3' || sec.startsWith('4');
  if (sec === '2.1' || sec === '3.1' || graphicSec) {
    const e = entryForRow(sec, r);
    return e ? (
      <div className="lf-pic">
        <Safe>
          <LazyThumb entry={e} noFootage={graphicSec} footage={e.type === 'transition'} />
        </Safe>
      </div>
    ) : (
      <Placeholder icon={sec === '2.1' ? '⇄' : '◆'} />
    );
  }
  // Videography styles: a style the editor can make (a catalogue item of the same name, for example Paper craft collage,
  // reelEffect:paperCollage) plays that live item in the editor.
  // The shared site keeps the drawn sample under its filmed video (reels/, see editor/share/reels.js): the live item
  // plays the user's own clip from media/, which the site does not carry.
  if (sec.startsWith('7')) {
    const e = site ? undefined : entryForRow(sec, r);
    return e ? (
      <div className="lf-pic">
        <Safe>
          <LazyThumb entry={e} footage={false} />
        </Safe>
      </div>
    ) : (
      <StylePic sec={sec} name={r.name} fallback={<Placeholder icon="🎬" />} />
    );
  }
  if (sec.startsWith('8')) {
    const voice = r.cells.join(' ').match(/Voice effect "(\w+)"/)?.[1];
    if (voice) return <VoicePic effect={voice} />;
    // Sounds that are not in the Sounds tab yet name their file in the row (public/sounds/…).
    const file = r.cells.join(' ').match(/public\/(sounds\/[^\s,|]+\.(?:wav|mp3))/)?.[1];
    return <SoundPic name={r.name} sounds={sounds} file={file} />;
  }
  return <Placeholder icon="✦" />;
};

// standalone: the shareable library site (editor/share/): no editor buttons, no Type line, its own buttons in the top bar.
// pickMode: opened from "📚 Add from library" next to a box: "Add … to my request" writes the item into that box (with its
// category, so Claude finds the right row) and the library closes.
export const LibraryFull: React.FC<{groups: Group[]; onClose?: () => void; onCloseAll?: () => void; pickMode?: boolean; standalone?: {title?: React.ReactNode; top: React.ReactNode; intro?: React.ReactNode; footer?: React.ReactNode}}> = ({groups, onClose, onCloseAll, pickMode, standalone}) => {
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');
  const [active, setActive] = useState(0);
  // The card that is open in the details panel.
  const [open, setOpen] = useState<{r: Row; sec: string} | null>(null);
  const openRef = useRef(open);
  openRef.current = open;
  const [sounds, setSounds] = useState<Record<string, {src: string}> | null>(null);
  const still = demoStill;
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!standalone)
      void fetch('/sounds/library.json')
        .then((r) => r.json())
        .then(setSounds)
        .catch(() => setSounds({}));
    // Escape closes the details panel first, then the library.
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && (openRef.current ? setOpen(null) : onClose?.());
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose, standalone]);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const match = (r: Row) => !words.length || words.every((w) => r.cells.join(' ').toLowerCase().includes(w));
  // Sub-tables (bold titles like "Whooshes & movement") belong to the section above them in the menu.
  const menu = useMemo(() => groups.map((g, i) => ({g, i})).filter(({g}) => g.level <= 3), [groups]);
  const jump = (i: number) => {
    const el = document.getElementById(`lf-g-${i}`);
    if (el && body.current) body.current.scrollTop += el.getBoundingClientRect().top - body.current.getBoundingClientRect().top - 8;
  };
  // Phones have no hover: when the scrolling stops, the row of cards in
  // the middle of the screen plays by itself. One row at a time, so the phone stays fast.
  const touch = useMemo(() => typeof matchMedia === 'function' && matchMedia('(hover: none)').matches, []);
  const [playing, setPlaying] = useState<Set<string>>(new Set());
  // Touch screens on the shared site: a card shows a small
  // picture of its preview (posters/, made from the computer version, see build.mjs) and only the cards that play draw
  // the real preview. A live preview is a whole 1080 x 1920 scene; Safari closed the page when too many were drawn.
  const [posters, setPosters] = useState<Set<string> | null>(null);
  useEffect(() => {
    if (!standalone || !touch) return;
    void fetch('posters/index.json')
      .then((r) => (r.ok ? r.json() : []))
      .then((keys: string[]) => setPosters(new Set(keys)))
      .catch(() => setPosters(new Set()));
  }, [!standalone, touch]);
  // Phones, on the shared site only (the user "on phones only, go inside specific sections through a menu,
  // keep the computer version as it was"): first a list of the sections, then one section at a time, so the phone
  // never holds the whole library (iPhone Safari ran out of memory and reloaded the page at the top).
  const phone = useMemo(() => !!standalone && touch && matchMedia('(max-width: 760px)').matches, [standalone, touch]);
  // Phones, shared site only (the user "the page keeps refreshing" when they opened some cards to copy the
  // prompt or download): the details panel shows the card's filmed video (reels/, made by record_reels.mjs) instead of
  // the live preview, which is a whole 1080 x 1920 scene and made iPhone Safari run out of memory and reload the page.
  // null while the list loads; a card without a video keeps its live preview.
  const [reelFiles, setReelFiles] = useState<Map<string, string> | null>(null);
  useEffect(() => {
    if (!phone) return;
    void fetch('reels/index.json')
      .then((r) => (r.ok ? r.json() : []))
      .then((list: {key: string; file: string}[]) => setReelFiles(new Map(list.map((c) => [c.key, c.file]))))
      .catch(() => setReelFiles(new Map()));
  }, [phone]);
  // A section = a numbered title with the bold sub-tables under it; category titles without cards are only headings.
  const sections = useMemo(() => {
    const out: {start: number; end: number; title: string; cat: string; count: number}[] = [];
    let cat = '';
    groups.forEach((g, i) => {
      if (g.level <= 3) {
        if (g.level <= 2) cat = g.title;
        out.push({start: i, end: i + 1, title: g.title, cat, count: g.rows.length});
      } else if (out.length) {
        out[out.length - 1].end = i + 1;
        out[out.length - 1].count += g.rows.length;
      }
    });
    return out.filter((s) => s.count > 0);
  }, [groups]);
  // The open section is kept in the browser history: the phone's back gesture goes back to the list, and a reload
  // reopens the same section.
  const [section, setSection] = useState<number | null>(() => {
    const s = (history.state as {lfSec?: number} | null)?.lfSec;
    return phone && typeof s === 'number' ? s : null;
  });
  useEffect(() => {
    if (!phone) return;
    const pop = (e: PopStateEvent) => setSection(typeof e.state?.lfSec === 'number' ? e.state.lfSec : null);
    window.addEventListener('popstate', pop);
    return () => window.removeEventListener('popstate', pop);
  }, [phone]);
  const openSection = (si: number) => {
    if (section === null) history.pushState({lfSec: si}, '');
    else history.replaceState({lfSec: si}, '');
    setSection(si);
  };
  const backToList = () => ((history.state as {lfSec?: number} | null)?.lfSec !== undefined ? history.back() : setSection(null));
  const firstView = useRef(true);
  useEffect(() => {
    if (!phone) return;
    const b = body.current;
    if (!b) return;
    // After a reload, back to where they was; otherwise a new section starts at its top.
    let y = 0;
    if (firstView.current) {
      try {
        const saved = JSON.parse(sessionStorage.getItem('lf-pos') ?? 'null') as {s: number | null; y: number} | null;
        // Not twice within a minute: if the page went straight back to the same place and was closed again, it would
        // keep reopening there.
        const last = Number(sessionStorage.getItem('lf-restored') ?? 0);
        if (saved && saved.s === section && Date.now() - last > 60000) {
          y = saved.y;
          sessionStorage.setItem('lf-restored', String(Date.now()));
        }
      } catch {
        /* no saved place */
      }
      firstView.current = false;
    }
    b.scrollTop = y;
    const t = setTimeout(afterScroll, 300);
    return () => clearTimeout(t);
  }, [section, phone]);
  const menuBox = useRef<HTMLElement>(null);
  const settle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const afterScroll = () => {
    // The lit menu item slides into view (on a phone the menu is one row that scrolls sideways). Only the menu moves:
    // scrollIntoView moved the whole page too and made it jump back up on iPhones.
    const m = menuBox.current;
    const on = m?.querySelector<HTMLElement>('.lf-menu-item.on');
    if (m && on) {
      const mr = m.getBoundingClientRect();
      const r = on.getBoundingClientRect();
      const dx = r.left < mr.left ? r.left - mr.left - 16 : r.right > mr.right ? r.right - mr.right + 16 : 0;
      const dy = r.top < mr.top ? r.top - mr.top - 8 : r.bottom > mr.bottom ? r.bottom - mr.bottom + 8 : 0;
      if (dx || dy) m.scrollTo({left: m.scrollLeft + dx, top: m.scrollTop + dy, behavior: 'smooth'});
    }
    const b = body.current;
    if (!touch || !b) return;
    if (phone)
      try {
        sessionStorage.setItem('lf-pos', JSON.stringify({s: section, y: b.scrollTop}));
      } catch {
        /* private browsing: nothing saved */
      }
    // iPhones: nothing plays by itself, a preview plays when the card is tapped open (the user AI effects and
    // AI transitions still closed the page on their iPhone with two live previews; their iPad is fine with two).
    if (phone) return setPlaying((old) => (old.size ? new Set() : old));
    const box = b.getBoundingClientRect();
    const mid = box.top + box.height / 2;
    const midX = box.left + box.width / 2;
    let best = Infinity;
    let row: {k: string; dx: number}[] = [];
    for (const el of Array.from(b.querySelectorAll<HTMLElement>('.lf-card'))) {
      const r = el.getBoundingClientRect();
      if (r.bottom < box.top || r.top > box.bottom) continue;
      const d = Math.abs(r.top + r.height / 2 - mid);
      const c = {k: el.dataset.k ?? '', dx: Math.abs(r.left + r.width / 2 - midX)};
      if (d < best - 4) (best = d), (row = [c]);
      else if (d <= best + 4) row.push(c);
    }
    // At most two play at once (an iPad row has five or more cards): the two nearest the middle.
    const two = row.sort((a, b2) => a.dx - b2.dx).slice(0, 2).map((c) => c.k);
    setPlaying((old) => (old.size === two.length && two.every((k) => old.has(k)) ? old : new Set(two)));
  };
  // Also after a search or when the page opens.
  useEffect(() => {
    const t = setTimeout(afterScroll, 400);
    return () => clearTimeout(t);
  }, [q, groups]);
  useEffect(() => () => clearTimeout(settle.current), []);
  // The menu lights the section being looked at.
  const onScroll = () => {
    const top = body.current?.getBoundingClientRect().top ?? 0;
    let cur = 0;
    for (const {i} of menu) {
      const el = document.getElementById(`lf-g-${i}`);
      if (el && el.getBoundingClientRect().top - top < 120) cur = i;
    }
    setActive(cur);
    clearTimeout(settle.current);
    settle.current = setTimeout(afterScroll, 180);
  };
  const pick = (name: string) => {
    if (insert(name)) setMsg(`“${name}” added to your text`);
    else {
      void navigator.clipboard.writeText(name);
      setMsg(`“${name}” copied: click in a box and paste it`);
    }
    setTimeout(() => setMsg(''), 2500);
  };
  // "+" on a card, and "Add … to my request" in the details: the item and its category go into the
  // box they is working in. From a card the library stays open (they can add several, each card gets a ✓).
  const [added, setAdded] = useState<Set<Row>>(new Set());
  const addItem = (r: Row, sec: string) => {
    const cat = groups.find((g) => g.title.startsWith(`${sec} `))?.title;
    const text = cat ? `${r.name} (${cat})` : r.name;
    if (!insert(text)) return pick(r.name), false;
    setAdded((a) => new Set(a).add(r));
    setMsg(`“${r.name}” added to your ${pickMode ? 'request' : 'text'}`);
    setTimeout(() => setMsg(''), 2500);
    return true;
  };
  const total = groups.reduce((n, g) => n + g.rows.length, 0);
  // Section number of each table ("4", "2.1", "8.3"); a table without a number takes the one above it.
  const secs = useMemo(() => {
    let last = '';
    return groups.map((g) => {
      const m = g.title.match(/^(\d+(?:\.\d+)*)\.?\s/)?.[1];
      if (m) last = m;
      return m ?? last;
    });
  }, [groups]);
  return (
    <SiteMode.Provider value={!!standalone}>
    <div className="lib-full">
      <div className="lf-top">
        <h2>{standalone?.title ?? '📚 Library'}</h2>
        <span className="note">{total} items</span>
        <input className="lib-search lf-search" placeholder={standalone ? 'Search: phone, glitch, zoom, paper…' : 'Search: phone, glitch, whoosh, paper…'} value={q} onChange={(e) => setQ(e.target.value)} autoFocus={!standalone} />
        {msg ? (
          <span className="lib-msg">{msg}</span>
        ) : (
          <span className="note">{pickMode ? 'Press + on a card to add it to your request (as many as you like), or click a card to see it first.' : 'Click a card to see when to use it, its prompt and its source.'}</span>
        )}
        <span className="grow" />
        {standalone ? (
          standalone.top
        ) : (
          <>
            {pickMode ? null : (
              <button onClick={onClose} title="Back to the small library panel">
                ⤡ Smaller
              </button>
            )}
            <button className="close" onClick={onCloseAll} title="Close the library">
              ×
            </button>
          </>
        )}
      </div>
      <div className="lf-main">
        <nav className="lf-menu" ref={menuBox}>
          {phone
            ? sections.map((s, si) => (
                <button key={s.start} className={`lf-menu-item l3${section === si && !words.length ? ' on' : ''}`} onClick={() => (setQ(''), openSection(si))}>
                  {s.title.replace(/\s*\(.*\)\s*$/, '')}
                </button>
              ))
            : menu.map(({g, i}) => (
                <button key={i} className={`lf-menu-item l${g.level}${active === i ? ' on' : ''}`} onClick={() => jump(i)}>
                  {g.title.replace(/\s*\(.*\)\s*$/, '')}
                </button>
              ))}
        </nav>
        <div className="lf-body" ref={body} onScroll={onScroll}>
          {standalone?.intro && !words.length && !(phone && section !== null) ? standalone.intro : null}
          {phone && !words.length && section === null ? (
            <div className="lf-sections">
              <p className="lf-sections-help">Choose a section to see its elements.</p>
              {sections.map((s, si) => (
                <React.Fragment key={s.start}>
                  {si === 0 || sections[si - 1].cat !== s.cat ? <h3 className="lf-sections-cat">{s.cat}</h3> : null}
                  <button className="lf-section-btn" onClick={() => openSection(si)}>
                    <span>{s.title === s.cat ? s.title.replace(/^\d+\.\s*/, '') : s.title}</span>
                    <small>{s.count}</small>
                    <b aria-hidden>›</b>
                  </button>
                </React.Fragment>
              ))}
            </div>
          ) : null}
          {phone && !words.length && section !== null ? (
            <button className="lf-back" onClick={backToList}>
              ← All sections
            </button>
          ) : null}
          {groups.map((g, gi) => {
            const rows = g.rows.filter(match);
            if (words.length && !rows.length) return null;
            if (phone && !words.length && (section === null || gi < sections[section].start || gi >= sections[section].end)) return null;
            return (
              <section key={gi} id={`lf-g-${gi}`} className={`lf-group l${g.level}`}>
                {g.level === 2 ? <h2>{g.title}</h2> : g.level === 3 ? <h3>{g.title}</h3> : <h4>{g.title}</h4>}
                {g.note ? <p className="lf-def">{g.note}</p> : null}
                {rows.length ? (
                  <div className="lf-grid">
                    {rows.map((r, ri) => {
                      const k = `${gi}-${ri}`;
                      const live = playing.has(k) && !open;
                      return (
                      <div key={ri} data-k={k} data-poster={posterKey(secs[gi], r.name)} className={`lf-card${open?.r === r ? ' on' : ''}${live ? ' lf-playing' : ''}`} role="button" tabIndex={0} onClick={() => setOpen({r, sec: secs[gi]})} onKeyDown={(e) => e.key === 'Enter' && setOpen({r, sec: secs[gi]})}>
                        {standalone ? null : (
                          <button
                            className={`lf-add${added.has(r) ? ' done' : ''}`}
                            title={added.has(r) ? `“${r.name}” is added` : `Add “${r.name}” to ${pickMode ? 'your request' : 'the box you typed in last'}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              addItem(r, secs[gi]);
                            }}
                          >
                            {added.has(r) ? '✓' : '+'}
                          </button>
                        )}
                        {touch ? (
                          <NearScreen root={body} wide={secs[gi] === '1.1'}>
                            {live || !posters?.has(posterKey(secs[gi], r.name)) ? (
                              <AutoPlay.Provider value={live}>
                                <Safe>
                                  <Pic sec={secs[gi]} r={r} still={still} sounds={sounds} />
                                </Safe>
                              </AutoPlay.Provider>
                            ) : (
                              <div className={`lf-pic${secs[gi] === '1.1' ? ' lf-wide' : ''}`}>
                                <img src={`posters/${posterKey(secs[gi], r.name)}.jpg`} alt="" decoding="async" />
                              </div>
                            )}
                          </NearScreen>
                        ) : (
                          <Safe>
                            <Pic sec={secs[gi]} r={r} still={still} sounds={sounds} />
                          </Safe>
                        )}
                        <div className="lf-name">{r.name}</div>
                        <div className="lf-what">{r.what}</div>
                      </div>
                      );
                    })}
                  </div>
                ) : null}
              </section>
            );
          })}
          {phone && !words.length && section !== null ? (
            <div className="lf-section-nav">
              <button className="lf-back" onClick={backToList}>
                ← All sections
              </button>
              {section + 1 < sections.length ? (
                <button className="lf-section-btn lf-next" onClick={() => openSection(section + 1)}>
                  <span>Next: {sections[section + 1].title}</span>
                  <b aria-hidden>›</b>
                </button>
              ) : null}
            </div>
          ) : null}
          {standalone?.footer}
        </div>
        {open ? (
          <Details
            r={open.r}
            sec={open.sec}
            still={still}
            sounds={sounds}
            phone={phone ? {video: reelFiles ? reelFiles.get(posterKey(open.sec, open.r.name)) ?? null : undefined, poster: posters?.has(posterKey(open.sec, open.r.name)) ? `posters/${posterKey(open.sec, open.r.name)}.jpg` : undefined} : undefined}
            useLabel={pickMode ? `Add “${open.r.name}” to my request` : undefined}
            onUse={
              standalone
                ? undefined
                : pickMode
                  ? () => addItem(open.r, open.sec) && onCloseAll?.()
                  : () => addItem(open.r, open.sec)
            }
            onClose={() => setOpen(null)}
          />
        ) : null}
      </div>
    </div>
    </SiteMode.Provider>
  );
};

// The details of one item, on the right of the full library: a bigger preview, what it does, when it is best used,
// the prompt to make it again from scratch (with Copy) and where it comes from.
// Without onUse (the shared library site) there is no "Use in my text" button and no Type line (an editor name).
// phone (shared site on a phone only): video = the card's filmed video, null = it has none (live preview as before),
// undefined = the list of videos is still loading (the still picture meanwhile, so no live preview is drawn for nothing).
const Details: React.FC<{r: Row; sec: string; still: string | null; sounds: Record<string, {src: string}> | null; phone?: {video: string | null | undefined; poster?: string}; onUse?: () => void; useLabel?: string; onClose: () => void}> = ({r, sec, still, sounds, phone, onUse, useLabel, onClose}) => {
  const [copied, setCopied] = useState(false);
  const best = col(r, /best used/i);
  const prompt = col(r, /prompt/i);
  const source = col(r, /source|origin/i);
  const kind = col(r, onUse ? /^(type|kind|where)$/i : /^(kind|where)$/i);
  // Videography styles describe themselves over several columns (colours, text, format…): each one gets its label.
  const styleCols = /^(colours|text|graphic language|format|how it is made and paced|status in our editor)$/i;
  const what: [string, string][] = r.head.some((h) => styleCols.test(h))
    ? r.head.map((h, i): [string, string] => [h, r.cells[i] ?? '']).filter(([h, t]) => styleCols.test(h) && t && !/^not in the sources?$/i.test(t))
    : r.what
      ? [['', r.what]]
      : [];
  const copy = () => {
    void navigator.clipboard.writeText(prompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  return (
    <aside className="lf-detail" aria-label={`Details of ${r.name}`}>
      <div className="lf-detail-head">
        <h3>{r.name}</h3>
        <button className="close" onClick={onClose} title="Close the details (Esc)">
          ×
        </button>
      </div>
      <div className="lf-detail-pic">
        {phone && phone.video !== null && (phone.video || phone.poster) ? (
          <div className={`lf-pic${sec === '1.1' ? ' lf-wide' : ''}`}>
            {phone.video ? (
              <video key={phone.video} src={phone.video} poster={phone.poster} autoPlay muted loop playsInline preload="auto" style={{width: '100%', height: '100%', objectFit: 'cover', display: 'block'}} />
            ) : (
              <img src={phone.poster} alt="" decoding="async" />
            )}
          </div>
        ) : (
          <AutoPlay.Provider value>
            <Safe>
              <Pic sec={sec} r={r} still={still} sounds={sounds} />
            </Safe>
          </AutoPlay.Provider>
        )}
      </div>
      {what.length ? (
        <section>
          <h4>What it does</h4>
          {what.map(([label, text]) => (
            <p key={label}>{label ? <b>{label}: </b> : null}{text}</p>
          ))}
        </section>
      ) : null}
      {best ? (
        <section>
          <h4>Best used when…</h4>
          <p>{best}</p>
        </section>
      ) : null}
      {prompt ? (
        <section>
          <h4>
            Prompt to make it from scratch
            <button className="lf-copy" onClick={copy}>
              {copied ? '✓ Copied' : 'Copy'}
            </button>
          </h4>
          <p className="lf-prompt">{prompt}</p>
        </section>
      ) : null}
      {source ? (
        <section>
          <h4>Source</h4>
          <p>{source}</p>
        </section>
      ) : null}
      {kind ? <p className="note">Type: {kind}</p> : null}
      {onUse ? (
        <button className={`lf-use${useLabel ? ' primary' : ''}`} onClick={onUse} title="Put the name in the box you typed in last">
          {useLabel ?? `Use “${r.name}” in my text`}
        </button>
      ) : null}
    </aside>
  );
};
