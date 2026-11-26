import React, {useEffect, useMemo, useRef, useState, useSyncExternalStore} from 'react';
import {Thumbnail} from '@remotion/player';
import {AbsoluteFill} from 'remotion';
import {Clip} from '../../src/effects/common';
import {colors} from '../../src/brand';
import {graphicItemSchema} from '../../src/schema';
import {graphicComponents} from '../../src/graphics/registry';
import {relightPresets} from '../../src/graphics/Relight';
import catalog from './catalog.json';
import {api, edit, frameH, frameW, get, now, refreshMedia, save, seek, set, useStore, type MediaInfo} from './store';
import {dropAt, overDrop} from './TimelinePanel';
import {lightPreview} from './Inspector';
import {HighlightPanel, StandardPanel, TranscriptButton} from './CaptionsPanel';
import {AnimPreview, FiltersTab, ScreenTransitionsList, TransitionsTab, VideoEffectsList} from './LooksTabs';
import {animLongLength, type Anim} from '../../src/clipAnim';
import {textAnimIn, textAnimLabels, textAnimLoop, textAnimOut} from '../../src/graphics/Text';
import {parse as parseLibrary, type Group, type Row} from './LibraryPanel';
import {clipTransitionOf, entryForRow} from './libraryEntries';
import {label, remove} from './ops';
import {Section} from './ui';
import {usePresets} from './presets';
import {useChoices} from './prefs';
import {BackgroundTab} from './BackgroundTab';
import {CoverBox, PostCaptionBox} from './App';
import {MyOwnFiles, LIBRARY_ADDED} from './MyOwn';
import {TrialVersions} from './Trials';
import {DEMO, demoStill, withDemo} from './demo';
import {CaptionHover, HoverPlay, TextHover, ZoomHover} from './hoverPlay';
import {videoAnimEffects} from '../../src/graphics/ReelEffect';
import type {Drop, Props} from './types';
import {fmt} from './ui';

export type Entry = {id: string; group: string; label: string; type: string; duration: number; props: Props};
// The same order as the library of everything: Media first, then Text, Captions, Transitions,
// Effects, Graphics animations, Filters, Lights, Background, Sounds, and Music, Cover and Post caption at the end.
const tabs = [
  {id: 'media', label: 'Media', icon: '🎞'},
  {id: 'text', label: 'Text', icon: 'T'},
  {id: 'captions', label: 'Captions', icon: '💬'},
  {id: 'transitions', label: 'Transitions', icon: '⇄'},
  {id: 'effects', label: 'Effects', icon: '✨'},
  {id: 'graphics', label: 'Graphics', icon: '◆'},
  {id: 'filters', label: 'Filters', icon: '🎨'},
  {id: 'lights', label: 'Lights', icon: '💡'},
  {id: 'background', label: 'Background', icon: '🪄'},
  {id: 'sounds', label: 'Sounds', icon: '🔊'},
  {id: 'music', label: 'Music', icon: '♪'},
  // Cover and post caption also have their own sections here.
  {id: 'cover', label: 'Cover', icon: '🖼'},
  {id: 'postcaption', label: 'Post caption', icon: '✍'},
  // Trial versions: other opening titles, one copy of the video each.
  {id: 'trials', label: 'Trial versions', icon: '🧪'},
] as const;
type Tab = (typeof tabs)[number]['id'];

// One shared player for listening to sounds and music before adding them. The row that is playing
// shows a stop button.
const listen = new Audio();
let playingUrl: string | null = null;
const playListeners = new Set<() => void>();
const setPlaying = (url: string | null) => {
  playingUrl = url;
  playListeners.forEach((l) => l());
};
listen.addEventListener('ended', () => setPlaying(null));
listen.addEventListener('pause', () => setPlaying(null));
const play = (url: string, from = 0) => {
  if (playingUrl === url && !listen.paused) {
    listen.pause();
    return;
  }
  listen.src = url;
  listen.currentTime = from;
  void listen.play().then(() => setPlaying(url));
};
const usePlaying = () =>
  useSyncExternalStore(
    (l) => {
      playListeners.add(l);
      return () => playListeners.delete(l);
    },
    () => playingUrl,
  );
// File names made readable: "1877_peer-gynt-suite-no-1-op-46-iii-anitras-dance" -> "Peer Gynt Suite No 1 Op 46 III Anitras Dance".
const prettyName = (file: string) => {
  const base = file.replace(/\.[^.]+$/, '');
  if (/\s/.test(base) && !/_/.test(base)) return base;
  return base
    .replace(/[_-]?[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/gi, '')
    .replace(/^\d+[_-]+/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\b([ivx]{1,4})\b/gi, (m) => m.toUpperCase())
    .replace(/\b([a-z])/g, (m) => m.toUpperCase())
    .trim();
};

// onAdd replaces what "+" does (AI items open Ask Claude with the request written); a tile without drop is not dragged.
export const Tile: React.FC<{drop?: Drop; children: React.ReactNode; className?: string; title?: string; style?: React.CSSProperties; onAdd?: () => void; addTitle?: string}> = ({drop, children, className, title, style, onAdd, addTitle}) => (
  <div
    className={`tile ${className ?? ''}`}
    draggable={!!drop}
    title={title ?? (drop ? `${drop.label}: drag onto the timeline, or click + to add it at the white line` : undefined)}
    style={style}
    onDragStart={(e) => {
      if (!drop) return;
      e.dataTransfer.setData('application/x-dudu', JSON.stringify(drop));
      e.dataTransfer.effectAllowed = 'copy';
    }}
  >
    {children}
    <button
      className="add"
      title={addTitle ?? 'Add at the white line'}
      onClick={(e) => {
        e.stopPropagation();
        if (onAdd) onAdd();
        else if (drop) dropAt(drop, now()).catch((err) => alert(String(err)));
      }}
    >
      +
    </button>
  </div>
);

// A still of a graphic, drawn by the same code that renders the video. Only drawn when visible.
// The props go through the same schema as the timeline, so settings the catalogue leaves out get their defaults
// (without them Calendar, Clock, Checklist, Exe Window and hand-written text showed a ⚠️ instead of a preview).
// Effects that only draw around them (sparkles, halo, the cards behind their head) do not copy the footage themselves:
// in a preview the demo clip plays under them, so the face they go with is there.
const footageUnder = new Set(['sparkleBurst', 'angelHalo', 'phoneCarousel', 'glassFollowers', 'bodyOver']);
// Graphics animations without footage sit on a mid purple, so white, lilac and dark purple drawings all show.
const graphicBg = 'linear-gradient(160deg, #A58BD6, #6B5A8E)';
const GraphicStill: React.FC<{type: string; props: Props; under?: string; bare?: boolean}> = ({type, props, under, bare}) => {
  const C = graphicComponents[type as keyof typeof graphicComponents] as React.FC<Props>;
  const parsed = graphicItemSchema.safeParse({id: 'preview', type, start: 0, duration: 3, props});
  const full = parsed.success ? (parsed.data.props as Props) : props;
  return (
    <AbsoluteFill style={{background: bare ? graphicBg : colors.lightLilac}}>
      {under ? <Clip src={under} trimStart={Number(props.trimStart) || 0} /> : null}
      <C {...full} />
    </AbsoluteFill>
  );
};
// Graphics animations are shown without any footage: no
// copy of the clip, no cut-out, no stills of them. The screen recordings and sample footage of a graphic stay.
const withoutFootage = (props: Props): Props =>
  typeof props.effect === 'string'
    ? {...props, src: '', cutout: '', face: [], images: Array.isArray(props.images) ? props.images.filter((s) => !/^(effects\/still_|media\/influencer\/)/.test(String(s))) : props.images}
    : props;
export const LazyThumb: React.FC<{entry: Entry; noFootage?: boolean; footage?: boolean}> = ({entry, noFootage, footage}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver((es) => es.some((x) => x.isIntersecting) && setSeen(true), {rootMargin: '100px'});
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  const frames = Math.max(2, Math.round(entry.duration * 30));
  const shown = noFootage ? withoutFootage(entry.props) : withDemo(entry.props, entry.duration);
  // The numbered name tag of the effects demo ("2 Title Orbit") means nothing in a library card.
  const props = 'demoLabel' in shown ? {...shown, demoLabel: ''} : shown;
  const inputProps = {type: entry.type, props, bare: !!noFootage, under: footage || (!noFootage && (footageUnder.has(String(entry.props.effect)) || entry.type === 'stickerOutline')) ? DEMO.src : ''};
  // Hover = the whole animation plays.
  return (
    <div className="thumb" ref={ref}>
      {seen ? (
        <HoverPlay component={GraphicStill as unknown as React.ComponentType<Record<string, unknown>>} inputProps={inputProps} frames={frames}>
          <Thumbnail
            component={GraphicStill}
            inputProps={inputProps}
            compositionWidth={1080}
            compositionHeight={1920}
            durationInFrames={frames}
            frameToDisplay={Math.round(frames * (footage ? 0.15 : 0.6))}
            fps={30}
            style={{width: '100%', height: '100%'}}
          />
        </HoverPlay>
      ) : null}
    </div>
  );
};

const textPresets: {label: string; text: string; style: Props; animIn?: string; animOut?: string}[] = [
  // the user a basic text box with no formatting and no animation.
  {label: 'Plain text', text: 'Your text', style: {font: 'Poppins', weight: 400, size: 72, color: '#FFFFFF'}, animIn: 'none', animOut: 'none'},
  {label: 'Default text', text: 'Your text', style: {font: 'Poppins', weight: 800, size: 96, color: colors.veryLightLilac, shadow: {on: true}}},
  {label: 'Title', text: 'BIG TITLE', style: {font: 'Poppins', weight: 800, size: 130, color: colors.veryLightLilac, uppercase: true, stroke: {on: true, width: 6, color: colors.ink}}},
  {label: 'Pop word', text: 'WOW', style: {font: 'Poppins', weight: 800, size: 200, color: colors.sunset, shadow: {on: true, blur: 24, y: 8}}},
  {label: 'Handwritten', text: 'a little note', style: {font: 'Kristi', weight: 400, size: 150, color: colors.veryLightLilac}, animIn: 'fade'},
  {label: 'Label box', text: 'Step 1', style: {font: 'Poppins', weight: 800, size: 72, color: colors.ink, background: {on: true, color: colors.veryLightLilac, padding: 30, radius: 24}}},
  {label: 'Neon glow', text: 'glow', style: {font: 'Fredoka', weight: 700, size: 140, color: colors.veryLightPink, glow: {on: true, color: colors.bubblegum, size: 26, strength: 3}}},
  {label: 'Typewriter', text: 'typing this...', style: {font: 'Poppins', weight: 700, size: 76, color: colors.veryLightLilac, shadow: {on: true}}, animIn: 'typewriter'},
];

export const captionLooks: {label: string; style: Props}[] = [
  {label: 'Bold one word', style: {template: 'word'}},
  {label: 'Sentence with highlight', style: {template: 'sentence', highlightCurrent: true, highlightColor: colors.sunset}},
  {label: 'Mixed fonts', style: {template: 'mixed', size: 66}},
  {label: 'White + stroke', style: {template: 'word', font: 'Poppins', weight: 800, color: '#FFFFFF', size: 80, stroke: {on: true, width: 6, color: '#000000'}, softShadow: false}},
  {label: 'Label box sentence', style: {template: 'sentence', font: 'Poppins', weight: 700, size: 56, color: colors.ink, background: {on: true, color: colors.veryLightLilac, padding: 22, radius: 18}, softShadow: false}},
];

const firstVideo = () => get().timeline?.tracks.find((t) => t.kind === 'video')?.items[0]?.props.src as string | undefined;
// Effects in the list were made with a test clip; they use the project's own video instead.
// The library's demo name tag ("10 Frame Break") only belongs in the library previews.
// The demo clip's face positions belong to the demo clip, so they go too (the animation then uses the middle of the frame).
// Graphics animations sit over the video layer itself (no copy of the footage), and the demo clip's pictures stay out.
const withProjectVideo = (props: Props) => {
  const v = firstVideo();
  let p = 'demoLabel' in props ? {...props, demoLabel: ''} : props;
  if (Array.isArray(p.images) && p.images.some((s) => String(s).startsWith('media/influencer/'))) p = {...p, images: []};
  if (typeof p.effect === 'string' && !videoAnimEffects.has(p.effect) && typeof p.src === 'string') return {...p, src: '', cutout: '', face: []};
  if (!v || typeof p.src !== 'string') return p;
  if (p.src === DEMO.src) return {...p, src: v, cutout: '', face: [], trimStart: 0};
  return p.src.startsWith('raw/') ? {...p, src: v, cutout: ''} : p;
};
// Which half of AI animations a library item belongs to: Video animations need their face or body,
// Graphics animations go over any video. Motion animations and Lottie files are graphics; Sticker Outline needs their cut-out.
export const aiGroup = (e: {type: string; group: string; props: Props}): 'graphics' | 'effects' =>
  e.type === 'reelEffect'
    ? videoAnimEffects.has(String(e.props.effect))
      ? 'effects'
      : 'graphics'
    : e.type === 'stickerOutline'
      ? 'effects'
      : e.type === 'motionAnim' || e.type === 'lottie'
        ? 'graphics'
        : (e.group as 'graphics' | 'effects');

export const Library: React.FC = () => {
  const [tab, setTab] = useState<Tab>('media');
  const name = useStore((s) => s.name);
  return (
    <div className={`library${tab === 'captions' ? ' wide' : ''}`}>
      <div className="lib-tabs">
        {tabs.map((t) => (
          <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
            <span className="ico">{t.icon}</span>
            {t.label}
          </button>
        ))}
      </div>
      <div className={`lib-body${tab === 'captions' ? ' cap-mode' : ''}`}>
        {tab === 'media' ? <MediaTab /> : null}
        {tab === 'text' ? <TextTab /> : null}
        {tab === 'captions' ? <CaptionsTab /> : null}
        {tab === 'transitions' ? <TransitionsSideTab /> : null}
        {tab === 'effects' ? <EffectsSideTab /> : null}
        {tab === 'graphics' ? <GraphicsSideTab /> : null}
        {tab === 'filters' ? (
          <>
            <MyOwnFiles tab="filters" />
            <FiltersTab />
          </>
        ) : null}
        {tab === 'sounds' ? <SoundsTab /> : null}
        {tab === 'music' ? <MusicTab /> : null}
        {tab === 'lights' ? <LightsTab /> : null}
        {tab === 'background' ? <BackgroundTab /> : null}
        {tab === 'cover' && name ? <CoverBox name={name} onClose={() => setTab('media')} inline /> : null}
        {tab === 'postcaption' && name ? <PostCaptionBox name={name} onClose={() => setTab('media')} inline /> : null}
        {tab === 'trials' && name ? <div className="side-panel"><TrialVersions name={name} /></div> : null}
      </div>
    </div>
  );
};

const mediaDrop = (m: MediaInfo): Drop => {
  if (m.kind === 'video') return {kind: 'video', lane: 'video', label: m.name, item: {duration: Math.round(m.duration * 100) / 100 || 5, props: {src: m.src, trimStart: 0, volume: 1, speed: 1, zooms: []}}};
  if (m.kind === 'image')
    return {kind: 'graphics', lane: 'graphics', label: m.name, item: {type: 'picture', duration: 3, anim: {in: {type: 'pop', duration: 0.4}, out: {type: 'fade', duration: 0.3}}, props: {src: m.src, width: 640, y: 820, radius: 24, border: 0, shadow: true, animIn: 'none'}}};
  return {kind: 'audio', lane: 'sfx', label: m.name, item: {duration: Math.round(Math.min(m.duration || 3, 60) * 100) / 100, props: {src: m.src, volume: 1, trimStart: 0, fadeIn: 0, fadeOut: 0, loop: false}}};
};

// Removes a media file: first from this project's timeline (after asking), then the file itself.
const removeMedia = async (m: MediaInfo) => {
  const tl = get().timeline;
  const uses = (tl?.tracks ?? []).flatMap((t) => t.items.filter((i) => i.props?.src === m.src)).length;
  const ask = uses
    ? `"${m.name}" is used ${uses} time${uses > 1 ? 's' : ''} in this video. Remove it from the video and from your media?`
    : `Remove "${m.name}" from your media? (Your original file on your computer is not touched.)`;
  try {
    await api('/api/media/remove', {method: 'POST', body: JSON.stringify({src: m.src, project: get().name, dry: true})});
  } catch (e) {
    return alert(String(e).replace(/^Error: /, ''));
  }
  if (!confirm(ask)) return;
  if (uses) {
    edit((t) => {
      for (const tr of t.tracks) tr.items = tr.items.filter((i) => i.props?.src !== m.src);
    });
    set({selected: null});
    await save();
  }
  try {
    await api('/api/media/remove', {method: 'POST', body: JSON.stringify({src: m.src, project: get().name})});
  } catch (e) {
    alert(String(e).replace(/^Error: /, ''));
  }
  await refreshMedia();
};

// Sends a file to the page server with a progress bar.
export const upload = (file: File, onProgress: (p: number) => void) =>
  new Promise<MediaInfo>((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('POST', `/api/upload?filename=${encodeURIComponent(file.name)}`);
    x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    x.upload.onload = () => onProgress(1);
    x.onload = () => (x.status === 200 ? resolve(JSON.parse(x.responseText)) : reject(new Error(x.responseText)));
    x.onerror = () => reject(new Error('Upload failed'));
    x.send(file);
  });

const MediaTab: React.FC = () => {
  const media = useStore((s) => s.media);
  const input = useRef<HTMLInputElement>(null);
  const [jobs, setJobs] = useState<{name: string; p: number; video: boolean}[]>([]);
  useEffect(() => {
    void refreshMedia();
  }, []);
  const add = async (files: FileList | null) => {
    if (!files) return;
    for (const file of Array.from(files)) {
      const video = file.type.startsWith('video');
      setJobs((j) => [...j, {name: file.name, p: 0, video}]);
      try {
        const m = await upload(file, (p) => setJobs((j) => j.map((x) => (x.name === file.name ? {...x, p} : x))));
        await refreshMedia();
        // First video of an empty project goes straight onto the timeline.
        const tl = get().timeline;
        const vt = tl?.tracks.find((t) => t.kind === 'video');
        if (m.kind === 'video' && vt && vt.items.length === 0) await dropAt(mediaDrop(m), 0, vt.id);
      } catch (e) {
        alert(`Could not add ${file.name}: ${String(e)}`);
      }
      setJobs((j) => j.filter((x) => x.name !== file.name));
    }
  };
  return (
    <div>
      <button className="big-btn" onClick={() => input.current?.click()}>
        ＋ Add media
      </button>
      <input ref={input} type="file" multiple accept="video/*,audio/*,image/*" hidden onChange={(e) => add(e.target.files).then(() => (e.target.value = ''))} />
      <p className="note">Videos, sounds and pictures from your computer. Phone videos are turned into a lighter 1080p copy (colours untouched), which can take a minute.</p>
      {jobs.map((j) => (
        <div key={j.name} className="job">
          {j.name}: {j.p < 1 ? `sending ${Math.round(j.p * 100)}%` : j.video ? 'preparing the video…' : 'finishing…'}
          <div className="bar">
            <div style={{width: `${Math.round(j.p * 100)}%`}} />
          </div>
        </div>
      ))}
      <h4 className="media-head">In my media</h4>
      <div className="tiles">
        {media.map((m) => (
          <Tile key={m.src} drop={mediaDrop(m)} title={`${m.name} (${m.duration ? fmt(m.duration) : ''})`}>
            <button className="del" title="Remove this from your media" onClick={(e) => (e.stopPropagation(), void removeMedia(m))}>
              🗑
            </button>
            {/* The preview keeps the shape of the file: a horizontal video or picture shows wide, not cropped tall. */}
            <div className="thumb" style={m.width > m.height ? {aspectRatio: `${m.width} / ${m.height}`} : undefined}>
              {m.kind === 'image' ? <img src={`/${m.src}`} /> : m.kind === 'video' ? <video src={`/${m.src}#t=0.5`} muted preload="metadata" /> : <span className="big-ico">🔊</span>}
            </div>
            <div className="tile-label">{m.name}</div>
            {m.duration ? <div className="tile-sub">{fmt(m.duration)}</div> : null}
            {(m.kind === 'video' || m.kind === 'image') && m.width > m.height ? (
              <button
                className="over-btn"
                title="Add it at the white line, shown whole over your main video (you can move and resize it in the panel on the right)"
                onClick={(e) => {
                  e.stopPropagation();
                  dropAt(overDrop(m), now()).catch((err) => alert(String(err)));
                }}
              >
                ⤒ Over my video
              </button>
            ) : null}
          </Tile>
        ))}
      </div>
      <FolderMedia />
    </div>
  );
};

// The video's media folders from Plan > Your clips, each with its subfolders. A file there is
// brought into the editor (copied to public/media, the file in their folder is not changed) with + (at the white
// line) or "To my media"; once in, it can be dragged like the other media.
type FolderFile = {path: string; name: string; group: string; kind: string; added: string | null};
type MediaFolder = {folder: string; name: string; ok: boolean; error?: string; files: FolderFile[]; notDownloaded: number};
const LazyFile: React.FC<{url: string; kind: string}> = ({url, kind}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver((es) => es.some((x) => x.isIntersecting) && setSeen(true), {rootMargin: '200px'});
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  return (
    <div className="thumb" ref={ref}>
      {!seen ? null : kind === 'image' ? <img src={url} loading="lazy" /> : kind === 'video' ? <video src={`${url}#t=0.5`} muted preload="metadata" /> : <span className="big-ico">🔊</span>}
    </div>
  );
};
const FolderMedia: React.FC = () => {
  const name = useStore((s) => s.name);
  const media = useStore((s) => s.media);
  const [folders, setFolders] = useState<MediaFolder[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const load = () => {
    if (name) void api<MediaFolder[]>(`/api/folder/media?name=${encodeURIComponent(name)}`).then(setFolders, () => setFolders([]));
  };
  useEffect(load, [name]);
  if (!folders?.length) return <p className="note media-folders-none">Add your media folders in 1 Plan (Your clips) to see them here, by subfolder.</p>;
  const bringIn = async (f: FolderFile, place: boolean) => {
    setBusy(f.path);
    try {
      const m = await api<MediaInfo>('/api/folder/import', {method: 'POST', body: JSON.stringify({name, path: f.path})});
      await refreshMedia();
      load();
      if (place) await dropAt(mediaDrop(m), now());
    } catch (e) {
      alert(`Could not add ${f.name}: ${String(e).replace(/^Error: /, '')}`);
    }
    setBusy(null);
  };
  const fileUrl = (f: FolderFile) => `/api/folder/file?name=${encodeURIComponent(name ?? '')}&path=${encodeURIComponent(f.path)}`;
  return (
    <div className="media-folders">
      <div className="media-head-row">
        <h4 className="media-head">My folders</h4>
        <button className="link-btn" onClick={load} title="Look in the folders again (new files)">
          ↻ Refresh
        </button>
      </div>
      {folders.map((fo) => {
        const groups = [...new Set(fo.files.map((f) => f.group))];
        return (
          <details key={fo.folder} className="media-folder" open>
            <summary title={fo.folder}>
              📁 {fo.name} <span className="note">{fo.ok ? `${fo.files.length} file${fo.files.length === 1 ? '' : 's'}` : fo.error}</span>
            </summary>
            {fo.notDownloaded ? <p className="note">{fo.notDownloaded} file{fo.notDownloaded === 1 ? ' is' : 's are'} still in iCloud only: open the folder in Finder to download {fo.notDownloaded === 1 ? 'it' : 'them'}.</p> : null}
            {fo.ok && !fo.files.length ? <p className="note">No videos, pictures or sounds in this folder.</p> : null}
            {groups.map((g) => {
              const files = fo.files.filter((f) => f.group === g);
              const tiles = (
                <div className="tiles">
                  {files.map((f) => {
                    const m = f.added ? media.find((x) => x.src === f.added) : undefined;
                    return m ? (
                      <Tile key={f.path} drop={mediaDrop(m)} title={`${f.name}: in your media, drag it onto the timeline or click + to add it at the white line`}>
                        <div className="thumb" style={m.width > m.height ? {aspectRatio: `${m.width} / ${m.height}`} : undefined}>
                          {m.kind === 'image' ? <img src={`/${m.src}`} /> : m.kind === 'video' ? <video src={`/${m.src}#t=0.5`} muted preload="metadata" /> : <span className="big-ico">🔊</span>}
                        </div>
                        <div className="tile-label">{f.name}</div>
                        <div className="tile-sub">✓ In my media{m.duration ? ` · ${fmt(m.duration)}` : ''}</div>
                      </Tile>
                    ) : (
                      <Tile key={f.path} title={`${f.name}: + brings it into the editor and adds it at the white line`} onAdd={() => void bringIn(f, true)} addTitle="Bring it into the editor and add it at the white line">
                        <LazyFile url={fileUrl(f)} kind={f.kind} />
                        <div className="tile-label">{f.name}</div>
                        <button className="over-btn" disabled={busy === f.path} onClick={(e) => (e.stopPropagation(), void bringIn(f, false))}>
                          {busy === f.path ? 'Adding…' : '＋ To my media'}
                        </button>
                      </Tile>
                    );
                  })}
                </div>
              );
              return g ? (
                <details key={g} className="media-sub" open>
                  <summary>
                    📁 {g.split('/').join(' / ')} <span className="note">{files.length}</span>
                  </summary>
                  {tiles}
                </details>
              ) : (
                <React.Fragment key="_top">{tiles}</React.Fragment>
              );
            })}
          </details>
        );
      })}
    </div>
  );
};

const TextStylesList: React.FC = () => {
  const mine = usePresets().textStyles;
  return (
    <>
      {mine.length ? (
        <>
          <h3 className="lib-h">My text styles</h3>
          <div className="tiles">
            {mine.map((m) => (
              <Tile
                key={m.id}
                drop={{kind: 'graphics', lane: 'text', label: m.name, item: {type: 'text', duration: 3, props: {text: 'Your text', style: structuredClone(m.props), width: 880, y: 760, animIn: 'pop', animOut: 'fade', animDuration: 0.35}}}}
              >
                <TextHover className="thumb text-sample" props={{text: m.name, style: structuredClone(m.props), animIn: 'pop', animOut: 'fade'}}>
                  <span
                    style={{
                      fontFamily: m.props.font?.includes(',') ? m.props.font : `"${m.props.font ?? 'Poppins'}"`,
                      fontWeight: m.props.weight,
                      color: m.props.color,
                      textTransform: m.props.uppercase ? 'uppercase' : undefined,
                      WebkitTextStroke: m.props.stroke?.on ? `2px ${m.props.stroke.color}` : undefined,
                      paintOrder: 'stroke fill',
                      background: m.props.background?.on ? m.props.background.color : undefined,
                      padding: m.props.background?.on ? '2px 8px' : undefined,
                      borderRadius: 6,
                    }}
                  >
                    {m.name}
                  </span>
                </TextHover>
                <div className="tile-label">{m.name}</div>
              </Tile>
            ))}
          </div>
          <h3 className="lib-h">Ready-made</h3>
        </>
      ) : (
        <p className="note">Tip: style a text (font, colour, outline…), then press “Save this style…” on the right to reuse it in every project.</p>
      )}
      <div className="tiles">
        {textPresets.map((p) => (
          <Tile
            key={p.label}
            drop={{kind: 'graphics', lane: 'text', label: p.label, item: {type: 'text', duration: 3, props: {text: p.text, style: p.style, width: 880, y: 760, animIn: p.animIn ?? 'pop', animOut: p.animOut ?? 'fade', animDuration: 0.35}}}}
          >
            <TextHover className="thumb text-sample" props={{text: p.text, style: p.style, animIn: p.animIn ?? 'pop', animOut: p.animOut ?? 'fade'}}>
              <span
                style={{
                  fontFamily: p.style.font.includes(',') ? p.style.font : `"${p.style.font}"`,
                  fontWeight: p.style.weight,
                  color: p.style.color,
                  textTransform: p.style.uppercase ? 'uppercase' : undefined,
                  WebkitTextStroke: p.style.stroke?.on ? `2px ${p.style.stroke.color}` : undefined,
                  paintOrder: 'stroke fill',
                  textShadow: p.style.glow?.on ? `0 0 10px ${p.style.glow.color}` : p.style.shadow?.on ? '0 3px 8px rgba(42,26,60,.6)' : undefined,
                  background: p.style.background?.on ? p.style.background.color : undefined,
                  padding: p.style.background?.on ? '2px 8px' : undefined,
                  borderRadius: 6,
                }}
              >
                {p.text}
              </span>
            </TextHover>
            <div className="tile-label">{p.label}</div>
          </Tile>
        ))}
      </div>
    </>
  );
};

// Text: three sections, like the library: my text styles (saved and ready-made), text
// animations (In, Out, Loop) and animated titles.
const TextTab: React.FC = () => (
  <>
    <MyOwnFiles tab="text" />
    <Section title="My text styles">
      <TextStylesList />
    </Section>
    <Section title="Text animations" open={false}>
      <TextAnimTiles />
    </Section>
    <Section title="Animated titles" open={false}>
      <LibraryTiles sec="1.3" ai={false} />
    </Section>
  </>
);

// A text animation tile: "+" gives the selected text this animation, or adds a new text with it at the white line.
const textAnimParts = [
  ['In', 'animIn', textAnimIn],
  ['Out', 'animOut', textAnimOut],
  ['Loop', 'animLoop', textAnimLoop],
] as const;
const TextAnimTiles: React.FC = () => {
  const selected = useStore((s) => s.selected);
  const timeline = useStore((s) => s.timeline);
  const sel = selected ? timeline?.tracks.find((t) => t.id === selected.trackId)?.items.find((i) => i.id === selected.itemId) : undefined;
  const textSel = sel?.type === 'text' ? sel : undefined;
  return (
    <div>
      <p className="note">{textSel ? 'Press + to give the selected text this animation.' : 'Press + to add a text with this animation at the white line, or select a text first to change its animation.'}</p>
      {textAnimParts.map(([part, key, list]) => (
        <div key={part}>
          <div className="list-head">{part}</div>
          <div className="tiles small">
            {list
              .filter((a) => a !== 'none')
              .map((a) => {
                const props = {text: 'Hello', style: {font: 'Fredoka', size: 120, color: colors.veryLightLilac, align: 'center'}, animIn: key === 'animIn' ? a : 'none', animOut: key === 'animOut' ? a : 'none', animLoop: key === 'animLoop' ? a : 'none'};
                const drop: Drop = {kind: 'graphics', lane: 'text', label: textAnimLabels[a] ?? a, item: {type: 'text', duration: 3, props: {text: 'Your text', style: {font: 'Poppins', weight: 800, size: 96, color: colors.veryLightLilac, shadow: {on: true}}, width: 880, y: 760, animIn: 'pop', animOut: 'fade', animDuration: 0.35, [key]: a}}};
                return (
                  <Tile
                    key={a}
                    drop={drop}
                    onAdd={() => {
                      const s = get();
                      if (textSel && s.selected) edit((t) => void (t.tracks.find((tr) => tr.id === s.selected!.trackId)!.items.find((i) => i.id === s.selected!.itemId)!.props[key] = a));
                      else dropAt(drop, now()).catch((err) => alert(String(err)));
                    }}
                    addTitle={textSel ? 'Give the selected text this animation' : 'Add a text with this animation at the white line'}
                  >
                    <TextHover className="thumb text-sample" props={props}>
                      <span style={{fontFamily: '"Fredoka"', color: colors.veryLightLilac}}>Aa</span>
                    </TextHover>
                    <div className="tile-label">{textAnimLabels[a] ?? a}</div>
                  </Tile>
                );
              })}
          </div>
        </div>
      ))}
    </div>
  );
};

const CaptionsTab: React.FC = () => {
  const prefs = useChoices();
  const timeline = useStore((s) => s.timeline);
  const capTracks = timeline?.tracks.filter((t) => t.kind === 'captions') ?? [];
  const count = capTracks.reduce((n, t) => n + t.items.length, 0);
  const [part, setPart] = useState<'standard' | 'highlighted'>('standard');
  return (
    <div className="cap-tab">
      <MyOwnFiles tab="captions" />
      <div className="seg wide">
        <button className={part === 'standard' ? 'on' : ''} onClick={() => setPart('standard')}>
          Standard captions
        </button>
        <button className={part === 'highlighted' ? 'on' : ''} onClick={() => setPart('highlighted')}>
          Highlighted words
        </button>
      </div>
      {part === 'standard' ? (
      <>
      <Section title="Ready-made looks" open={!count}>
        <p className="note">
          {count
            ? `${count} caption lines in this project. Pick a look for all of them, then fine-tune it on the right after clicking a caption.`
            : 'No captions yet. Captions come from the transcription: ask Claude in the chat to transcribe this project, and they appear here a few seconds after the file is updated.'}
        </p>
        <div className="tiles">
          {[...(prefs.caption ? [{label: '★ Your preferred style', style: prefs.caption}] : []), ...(prefs.captionFavourites ?? []).map((f) => ({label: `♡ ${f.name}`, style: f.style})), ...captionLooks].map((c) => (
            <div
              key={c.label}
              className="tile clickable"
              onClick={() =>
                edit((t) => {
                  for (const tr of t.tracks) if (tr.kind === 'captions') tr.style = {size: tr.items[0]?.props.fontSize ?? 64, ...structuredClone(c.style), ...(tr.style?.wordHighlight ? {wordHighlight: tr.style.wordHighlight} : {})};
                })
              }
              title="Click to use this look for all captions"
            >
              <CaptionHover className="thumb text-sample cap-sample" style={c.style}>
                <CaptionSample style={c.style} />
              </CaptionHover>
              <div className="tile-label">{c.label}</div>
            </div>
          ))}
        </div>
      </Section>
      <TranscriptButton />
      {capTracks.map((tr) => (
        <StandardPanel key={tr.id} track={tr} />
      ))}
      </>
      ) : (
        <>
          <TranscriptButton />
          {capTracks.map((tr) => <HighlightPanel key={tr.id} track={tr} />)}
        </>
      )}
    </div>
  );
};
const CaptionSample: React.FC<{style: Props}> = ({style}) => {
  const words = ['this', 'is', 'how'];
  const look: React.CSSProperties = {
    fontFamily: style.font ? (style.font.includes(',') ? style.font : `"${style.font}"`) : '"Classic", "Noto Sans"',
    fontWeight: style.weight ?? 700,
    color: style.color ?? colors.veryLightLilac,
    WebkitTextStroke: style.stroke?.on ? `2px ${style.stroke.color}` : undefined,
    paintOrder: 'stroke fill',
    textShadow: style.softShadow === false ? undefined : '0 3px 8px rgba(42,26,60,.6)',
    background: style.background?.on ? style.background.color : undefined,
    padding: style.background?.on ? '2px 8px' : undefined,
    borderRadius: 6,
  };
  if (style.template === 'mixed')
    return (
      <span style={{...look, fontWeight: 800}}>
        <span style={{fontFamily: '"Instrument Serif"', fontStyle: 'italic', fontWeight: 400, fontSize: '1.6em'}}>this</span> is{' '}
        <span style={{fontFamily: '"Instrument Serif"', fontStyle: 'italic', fontWeight: 400}}>how</span>
      </span>
    );
  return style.template === 'sentence' ? (
    <span style={look}>
      {words.map((w, i) => (
        <span key={w} style={i === 1 && style.highlightCurrent ? {color: style.highlightColor} : undefined}>
          {w}{' '}
        </span>
      ))}
    </span>
  ) : (
    <span style={look}>is</span>
  );
};

// AI animations: Claude makes the graphics and the video animations for each
// video, so this tab lists the ones in the video, to find, move or remove them. The ready-made
// libraries are folded away (they are made for earlier topics and need Claude to adapt them).
const lookTypes = ['relight', 'filter', 'videoFx', 'zoom', 'voiceZone'];
const videoAnimTypes = ['reelEffect', 'motionAnim', 'lottie', 'transition'];
const InVideoList: React.FC<{match: (item: {type?: string; props: Props}) => boolean; intro: string; empty: string}> = ({match, intro, empty}) => {
  const timeline = useStore((s) => s.timeline);
  const selected = useStore((s) => s.selected);
  const rows = (timeline?.tracks ?? [])
    .filter((tr) => tr.kind === 'graphics')
    .flatMap((tr) => tr.items.filter((i) => match(i)).map((it) => ({tr, it})))
    .sort((a, b) => a.it.start - b.it.start);
  return (
    <div>
      <p className="note">{intro}</p>
      <div className="list">
        {rows.map(({tr, it}) => (
          <div
            key={it.id}
            className={`tile row-tile clickable${selected?.itemId === it.id ? ' on' : ''}`}
            onClick={() => {
              set({selected: {trackId: tr.id, itemId: it.id}});
              seek(it.start + Math.min(0.5, it.duration / 2));
            }}
          >
            <div className="row-text">
              <div className="tile-label">{label(tr, it)}</div>
              <div className="tile-sub">
                {fmt(it.start)} → {fmt(it.start + it.duration)}
              </div>
            </div>
            <button
              className="row-del"
              title="Remove from the video"
              onClick={(e) => {
                e.stopPropagation();
                edit((t) => remove(t, {trackId: tr.id, itemId: it.id}));
                if (selected?.itemId === it.id) set({selected: null});
              }}
            >
              🗑
            </button>
          </div>
        ))}
        {!rows.length ? <p className="note">{empty}</p> : null}
      </div>
    </div>
  );
};

// The library of everything (ANIMATION_LIBRARY.md), loaded once and shared by the tabs below (the user
// "use the same organizing logic in the build tab"). Each table keeps its section number ("2.1", "4.3").
let libCache: {sec: string; g: Group}[] | null = null;
const libListeners = new Set<() => void>();
const loadLib = () => {
  if (libCache) return;
  libCache = [];
  void api<{text: string}>('/api/library').then((j) => {
    let last = '';
    libCache = parseLibrary(j.text).map((g) => {
      const m = g.title.match(/^(\d+(?:\.\d+)*)\.?\s/)?.[1];
      if (m) last = m;
      return {sec: m ?? last, g};
    });
    libListeners.forEach((l) => l());
  });
};
const useLibrary = () => {
  const [, tick] = useState(0);
  useEffect(() => {
    const l = () => tick((n) => n + 1);
    libListeners.add(l);
    loadLib();
    return () => void libListeners.delete(l);
  }, []);
  return libCache ?? [];
};

// "+" on an AI transition, AI effect or graphics animation: Ask Claude opens with the request written for this item, at
// the white line. Claude adapts it to the video; dragging the tile still adds it as it is.
const askFor = (sec: string, r: Row, e?: Entry) => {
  const t = Math.round(now() * 10) / 10;
  const d = Math.max(1, Math.round((e?.duration ?? 3) * 10) / 10);
  // The library's plain description, without the technical notes in brackets (types, label settings).
  const plain = r.what.replace(/\s*\((?:[^()]*\b(?:reelEffect|videoFx|label|Combo|callout|lottie|motionAnim)\b[^()]*)\)/g, '').trim();
  const what = plain ? ` Like the library item: ${plain}` : '';
  const description =
    sec === '2.1'
      ? `Add the AI transition "${r.name}" at ${fmt(t)} (the white line), on the cut there. Make it with my footage, my words and my brand look.${what}`
      : sec === '3.1'
        ? `Add the AI effect "${r.name}" from ${fmt(t)} to ${fmt(t + d)} (from the white line), on what I say there. Make it with my footage, with my face position and cut-out if it needs them.${what}`
        : `Add the graphics animation "${r.name}" from ${fmt(t)} to ${fmt(t + d)} (from the white line), about what I say there. Adapt its words, numbers and pictures to this part of the video.${what}`;
  set({askPrefill: {kind: sec.startsWith('4') ? 'graphic' : 'video', start: t, end: Math.round((t + d) * 10) / 10, template: e && (catalog as Entry[]).some((c) => c.id === e.id) ? e.id : '', description}});
};

// The tiles of one library section, with the same pictures as the full library. ai = "+" opens Ask Claude.
const LibraryTiles: React.FC<{sec: string; ai: boolean}> = ({sec, ai}) => {
  const lib = useLibrary();
  const rows = lib.filter((x) => x.sec === sec).flatMap((x) => x.g.rows);
  if (!lib.length) return <p className="note">Loading…</p>;
  const graphic = sec === '1.3' || sec.startsWith('4');
  return (
    <div className="tiles small">
      {rows.map((r) => {
        const clip = sec === '2.1' ? clipTransitionOf(r) : null;
        if (clip)
          return (
            <Tile key={r.name} onAdd={() => askFor(sec, r)} addTitle="Ask Claude to add it here, made for this video" title={`${r.name}: press + to ask Claude for it at the white line`}>
              <AnimPreview anim={{[clip.part]: {type: clip.type, duration: animLongLength[clip.type] ?? 0.6}} as Anim} still={demoStill} />
              <div className="tile-label">{r.name}</div>
            </Tile>
          );
        const e = entryForRow(sec, r);
        // A row with no picture yet still shows: a plain tile with
        // its name, and "+" still asks Claude for it.
        if (!e)
          return (
            <Tile key={r.name} onAdd={ai ? () => askFor(sec, r) : undefined} addTitle={ai ? 'Ask Claude to add it here, made for this video' : undefined} title={`${r.name}: no preview picture yet`}>
              <div className="thumb" style={{position: 'relative'}}>
                <div className="lf-still-missing" />
              </div>
              <div className="tile-label">{r.name}</div>
            </Tile>
          );
        const drop: Drop = {kind: 'graphics', lane: videoAnimTypes.includes(e.type) ? 'effects' : 'graphics', label: r.name, item: {type: e.type, duration: e.duration, props: withProjectVideo(e.props)}};
        return (
          <Tile
            key={r.name}
            drop={drop}
            onAdd={ai ? () => askFor(sec, r, e) : undefined}
            addTitle={ai ? 'Ask Claude to add it here, made for this video' : undefined}
            title={ai ? `${r.name}: press + to ask Claude for it at the white line, or drag it onto the timeline as it is` : undefined}
          >
            <LazyThumb entry={e} noFootage={graphic} footage={e.type === 'transition'} />
            <div className="tile-label">{r.name}</div>
          </Tile>
        );
      })}
    </div>
  );
};

// One collapsible section per sub-category of a library category ("4" = 4.1 to 4.9), with its definition.
const LibrarySections: React.FC<{cat: string; ai: boolean}> = ({cat, ai}) => {
  const lib = useLibrary();
  const subs = lib.filter((x) => x.sec.startsWith(`${cat}.`) && x.g.level === 3);
  return (
    <>
      {subs.map((x) => (
        <Section key={x.sec} title={x.g.title.replace(/^\d+(?:\.\d+)*\.?\s+/, '')} open={false}>
          {x.g.note ? <p className="note">{x.g.note}</p> : null}
          <LibraryTiles sec={x.sec} ai={ai} />
        </Section>
      ))}
    </>
  );
};

const inVideoAnim = (i: {type?: string; props: Props}) => i.type === 'transition' || (videoAnimTypes.includes(i.type ?? '') && aiGroup({type: i.type ?? '', group: 'effects', props: i.props}) === 'effects');
const inVideoGraphic = (i: {type?: string; props: Props}) => i.type !== 'text' && !lookTypes.includes(i.type ?? '') && i.type !== 'transition' && aiGroup({type: i.type ?? '', group: 'graphics', props: i.props}) === 'graphics';

// Transitions (library 2): the standard In / Out / Combo moves, then the AI transitions made for the video by Claude
//.
const TransitionsSideTab: React.FC = () => (
  <>
    <MyOwnFiles tab="transitions" />
    <Section title="Standard transitions">
      <TransitionsTab />
    </Section>
    <Section title="Screen transitions (everything moves)" open={false}>
      <ScreenTransitionsList />
    </Section>
    <Section title="AI transitions" open={false}>
      <p className="note">Made with code for your video. Press + to ask Claude for one at the white line, or drag it onto the timeline as it is.</p>
      <LibraryTiles sec="2.1" ai />
    </Section>
  </>
);

// Effects (library 3): standard effects and zooms first, then the AI effects,
// with the AI effects already in this video at the very end.
const EffectsSideTab: React.FC = () => (
  <>
    <MyOwnFiles tab="effects" />
    <Section title="Standard effects">
      <VideoEffectsList />
    </Section>
    <Section title="Zoom" open={false}>
      <ZoomList />
    </Section>
    <Section title="AI effects" open={false}>
      <p className="note">They need your face or body. Press + to ask Claude for one at the white line, made with your footage.</p>
      <LibraryTiles sec="3.1" ai />
    </Section>
    <Section title="AI effects in this video" open={false}>
      <InVideoList match={inVideoAnim} intro="The AI effects and transitions in this video. Select one to change its timing or delete it here." empty="No AI effects in this video yet." />
    </Section>
  </>
);

// Graphics animations (library 4): the graphics in this video, then the nine groups of the library.
const GraphicsSideTab: React.FC = () => (
  <>
    <MyOwnFiles tab="graphics" />
    <Section title="In this video" open={false}>
      <InVideoList match={inVideoGraphic} intro="The graphics in this video. Click one to select it, then drag it on the video to move it, pull a corner to resize it, or delete it here." empty="No graphics in this video yet." />
    </Section>
    <p className="note">They work over any video. Press + to ask Claude for one at the white line, with your words and numbers.</p>
    <LibrarySections cat="4" ai />
  </>
);

// Gradual zooms on the footage: placed on a "Zooms" layer for any stretch of time.
const zoomKinds: {direction: string; label: string; ico: string; hint: string}[] = [
  {direction: 'in', label: 'Zoom in', ico: '🔍➕', hint: 'Slowly moves closer to your face'},
  {direction: 'out', label: 'Zoom out', ico: '🔍➖', hint: 'Starts close and slowly pulls back'},
  {direction: 'inOut', label: 'In & out', ico: '↔', hint: 'Moves closer, then back out'},
];
const ZoomList: React.FC = () => (
  <div>
    <p className="note">A slow zoom towards your face (or away from it) for the time you choose. Drop it on the timeline, stretch it to the length you want, then drag the ⊕ dot onto your face on the video. The amount is on the right.</p>
    <div className="tiles small">
      {zoomKinds.map((z) => (
        <Tile key={z.direction} title={`${z.hint}: drag onto the timeline, or click + to add it at the white line`} drop={{kind: 'graphics', lane: 'zooms', label: z.label, item: {type: 'zoom', duration: 3, props: {direction: z.direction, amount: 1.3, x: frameW() / 2, y: (760 * frameH()) / 1920, ease: 'smooth', ramp: 2}}}}>
          <ZoomHover direction={z.direction} />
          <div className="tile-label">{z.label}</div>
        </Tile>
      ))}
    </div>
  </div>
);

type LibSound = {src: string; trimStart: number; volume: number; length?: number; category: string; source: string; file?: string};
// Voice effects on part of the video: a block on a "Voice effects" layer, no need to split the clip.
const voiceZoneKinds: [string, string, string][] = [
  ['echo', 'Echo', '🔁'],
  ['room', 'Big room', '🏛'],
  ['cathedral', 'Cathedral', '⛪'],
  ['robot', 'Robot', '🤖'],
  ['telephone', 'Telephone', '📞'],
  ['radio', 'Old radio', '📻'],
  ['megaphone', 'Megaphone', '📣'],
  ['underwater', 'Underwater', '🌊'],
  ['child', 'Child', '🧒'],
  ['chipmunk', 'Chipmunk', '🐿'],
  ['deep', 'Deep voice', '🎙'],
  ['monster', 'Monster', '👹'],
  ['alien', 'Alien', '👽'],
];
const VoiceZoneTiles: React.FC = () => (
  <>
    <p className="note">Changes your voice only where you put the block: drag one onto the timeline over the moment you want, then stretch it. Your video is not cut.</p>
    <div className="tiles small voice-tiles">
      {voiceZoneKinds.map(([k, l, ico]) => (
        <Tile key={k} drop={{kind: 'graphics', lane: 'voice', label: l, item: {type: 'voiceZone', duration: 2, props: {effect: k, fade: 0.05, sources: {}}}}}>
          <div className="tile-label">
            {ico} {l}
          </div>
        </Tile>
      ))}
    </div>
  </>
);

// Sounds: two tabs, like Video features: sound effects, or voice effect blocks.
const SoundsTab: React.FC = () => {
  const [sub, setSub] = useState<'sfx' | 'voice'>('sfx');
  return (
    <div>
      <div className="seg wide">
        <button className={sub === 'sfx' ? 'on' : ''} onClick={() => setSub('sfx')}>
          Sound effects
        </button>
        <button className={sub === 'voice' ? 'on' : ''} onClick={() => setSub('voice')}>
          Voice effects
        </button>
      </div>
      {sub === 'voice' ? <VoiceZoneTiles /> : (
        <>
          <MyOwnFiles tab="sounds" />
          <SoundEffectsList />
        </>
      )}
    </div>
  );
};

const SoundEffectsList: React.FC = () => {
  const [data, setData] = useState<{library: Record<string, LibSound>; folder: {name: string; path: string; group: string}[]; folderPath: string} | null>(null);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  useEffect(() => {
    const load = () => void api<typeof data>('/api/sounds').then(setData).catch(() => setData({library: {}, folder: [], folderPath: ''}));
    load();
    window.addEventListener(LIBRARY_ADDED, load);
    return () => window.removeEventListener(LIBRARY_ADDED, load);
  }, []);
  if (!data) return <p className="note">Loading sounds…</p>;
  const entries = Object.entries(data.library);
  // Groups by emotion first, then the practical ones; unknown groups go last.
  const order = ['Praise & wow', 'Laughing', 'Problem', 'Kisses', 'Surprise & shock', 'Fail', 'Sad', 'Drama & tension', 'Reveals & highlights', 'Whooshes & movement', 'Paper & craft', 'Click & interface', 'Time', 'Typing & writing', 'Animals'];
  const rank = (c: string) => (order.includes(c) ? order.indexOf(c) : 99);
  const cats = ['All', ...Array.from(new Set(entries.map(([, s]) => s.category))).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))];
  const shown = entries.filter(([k, s]) => (cat === 'All' || s.category === cat) && k.toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <input className="search" placeholder="Search sounds" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="chips">
        {cats.map((c) => (
          <button key={c} className={c === cat ? 'on' : ''} onClick={() => setCat(c)}>
            {c}
          </button>
        ))}
      </div>
      <div className="list">
        {shown.map(([k, s]) => (
          <SoundRow
            key={k}
            name={k.replace(/_/g, ' ')}
            sub={`${s.category} · ${(s.length ?? 1).toFixed(1)} s`}
            url={`/${s.src}`}
            from={s.trimStart}
            drop={{kind: 'audio', lane: 'sfx', label: k, item: {duration: Math.max(0.2, Math.round((s.length ?? 1) * 100) / 100), props: {src: s.src, volume: s.volume, trimStart: s.trimStart, fadeIn: 0, fadeOut: 0, loop: false}}}}
          />
        ))}
        {data.folder.length ? <div className="list-head">New in your Sound Effects folder</div> : null}
        {data.folder
          .filter((f) => f.name.toLowerCase().includes(q.toLowerCase()))
          .map((f) => (
            <SoundRow
              key={f.path}
              name={f.name}
              sub={f.group || 'Sound Effects folder'}
              url={`/api/userfile?path=${encodeURIComponent(f.path)}`}
              drop={{kind: 'audio', lane: 'sfx', label: f.name, importFrom: {path: f.path, kind: 'sound'}, item: {duration: 1, props: {src: '', volume: 1, trimStart: 0, fadeIn: 0, fadeOut: 0, loop: false}}}}
            />
          ))}
      </div>
    </div>
  );
};

const SoundRow: React.FC<{name: string; sub: string; url: string; from?: number; drop: Drop}> = ({name, sub, url, from = 0, drop}) => {
  const on = usePlaying() === url;
  return (
  <Tile drop={drop} className="row-tile">
    <button className={`playbtn${on ? ' playing' : ''}`} onClick={(e) => (e.stopPropagation(), play(url, from))} title={on ? 'Stop' : 'Listen'}>
      {on ? '■' : '▶'}
    </button>
    <div className="row-text">
      <div className="tile-label">{name}</div>
      <div className="tile-sub">{sub}</div>
    </div>
  </Tile>
  );
};

const MusicTab: React.FC = () => {
  const [data, setData] = useState<{folder: {name: string; path: string; group: string; imported: boolean}[]; folderPath: string; imported: string[]} | null>(null);
  const media = useStore((s) => s.media);
  const [genre, setGenre] = useState('All');
  useEffect(() => {
    const load = () => void api<typeof data>('/api/music').then(setData).catch(() => setData({folder: [], folderPath: '', imported: []}));
    load();
    window.addEventListener(LIBRARY_ADDED, load);
    return () => window.removeEventListener(LIBRARY_ADDED, load);
  }, []);
  if (!data) return <p className="note">Loading music…</p>;
  const musicProps = {volume: 0.12, duck: 0.4, fadeIn: 1, fadeOut: 2, loop: true, trimStart: 0};
  // Genres are their subfolders of the music folder (editor.config.json musicFolder, DuduEditor/Audio/Music since 2026-11-07).
  const genres = Array.from(new Set(data.folder.map((f) => f.group || 'Other'))).sort();
  return (
    <div>
      <MyOwnFiles tab="music" />
      <p className="note">Music is added very low and gets even lower while you speak (your rule). Change it on the right after adding.</p>
      <div className="chips">
        {['All', ...genres].map((g) => (
          <button key={g} className={g === genre ? 'on' : ''} onClick={() => setGenre(g)}>
            {g}
          </button>
        ))}
      </div>
      {genres
        .filter((g) => genre === 'All' || g === genre)
        .map((g) => (
          <div key={g}>
            <div className="list-head">
              {g} · {data.folder.filter((f) => (f.group || 'Other') === g).length}
            </div>
            <div className="list">
              {data.folder
                .filter((f) => (f.group || 'Other') === g)
                .map((f) => {
                  const imp = media.find((m) => m.src.startsWith('music/') && m.name === f.name);
                  return (
                    <SoundRow
                      key={f.path}
                      name={prettyName(f.name)}
                      sub={[g, imp?.duration ? fmt(imp.duration) : ''].filter(Boolean).join('  ·  ')}
                      url={`/api/userfile?path=${encodeURIComponent(f.path)}`}
                      drop={{kind: 'audio', lane: 'music', label: f.name, importFrom: {path: f.path, kind: 'music'}, item: {duration: 0, props: {src: '', ...musicProps}}}}
                    />
                  );
                })}
            </div>
          </div>
        ))}
      {!data.folder.length ? <p className="note">No songs found in {data.folderPath || 'your Music folder'}.</p> : null}
    </div>
  );
};

const LightsTab: React.FC = () => (
  <div>
    <MyOwnFiles tab="lights" />
    <p className="note">Relight changes how your footage looks, so it only appears where you add it. Drop it on the timeline, then drag the numbered dots on the video.</p>
    <div className="tiles">
      {Object.entries(relightPresets).map(([k, p]) => (
        <Tile key={k} drop={{kind: 'graphics', lane: 'lights', label: p.label, item: {type: 'relight', duration: 9999, props: {preset: k, lights: p.lights, darken: p.darken, vignette: p.vignette, warmth: p.warmth, fade: 0.3}}}}>
          <div className="thumb" style={{background: lightPreview(p.lights, p.darken)}} />
          <div className="tile-label">{p.label}</div>
        </Tile>
      ))}
    </div>
  </div>
);

export {loadUserFonts} from './fonts';
