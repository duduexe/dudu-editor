// Your own files in every Build tab (the user "across each of the build tabs, give the option to upload
// manually (e.g., a new font, a sound effect, etc.) in the library"). One button per tab, the right kind of file for
// that tab, and (for animations, lights, filters...) a "My own" list to drag from. Server: POST /api/library/add.
import React, {useEffect, useRef, useState} from 'react';
import {api, frameH, frameW} from './store';
import {loadUserFonts} from './fonts';
import {overDrop} from './TimelinePanel';
import type {Drop} from './types';
import type {MediaInfo} from './store';

export type OwnTab = 'text' | 'captions' | 'transitions' | 'effects' | 'graphics' | 'filters' | 'lights' | 'sounds' | 'music';
const what: Record<OwnTab, {label: string; accept: string; note: string}> = {
  text: {label: 'font', accept: '.ttf,.otf,.woff,.woff2', note: 'A font file (.ttf, .otf, .woff). It is then in every font list.'},
  captions: {label: 'font', accept: '.ttf,.otf,.woff,.woff2', note: 'A font file (.ttf, .otf, .woff) for your captions. It is then in every font list.'},
  transitions: {label: 'transition', accept: 'video/*,image/gif,.json', note: 'A transition video (a transparent .webm or .mov works best), a GIF or a Lottie .json. It goes over your video.'},
  effects: {label: 'effect', accept: 'video/*,image/*,.json', note: 'An effect video (transparent .webm or .mov), a GIF, a picture or a Lottie .json. It goes over your video.'},
  graphics: {label: 'animation', accept: 'video/*,image/*,.json', note: 'A Lottie .json, a GIF, a sticker picture (transparent PNG) or a video. It goes over your video.'},
  filters: {label: 'texture or overlay', accept: 'video/*,image/*', note: 'A texture, grain or colour overlay (picture or video). It goes over your video; lower its opacity on the right.'},
  lights: {label: 'light leak', accept: 'video/*,image/*', note: 'A light leak or flare video (or picture). It goes over your video.'},
  sounds: {label: 'sound effect', accept: 'audio/*,.mp3,.wav,.m4a,.aac,.aif,.aiff', note: 'Saved in "My uploads" inside your Sound Effects folder, so every video can use it.'},
  music: {label: 'song', accept: 'audio/*,.mp3,.wav,.m4a,.aac,.aif,.aiff', note: 'Saved in "My uploads" inside your Music folder, so every video can use it. Check you may use the song.'},
};

type Mine = MediaInfo & {tab?: string};
// The sound and music lists listen for this to show a new file straight away.
export const LIBRARY_ADDED = 'dudu-library-added';

const ownDrop = (m: Mine): Drop => {
  if (m.kind === 'lottie') {
    const w = Math.round(frameW() * 0.6);
    const h = Math.round((w * (m.height || 600)) / (m.width || 600));
    return {kind: 'graphics', lane: 'graphics', label: m.name, item: {type: 'lottie', duration: Math.max(1, Math.min(m.duration || 3, 10)), props: {src: m.src, x: Math.round((frameW() - w) / 2), y: Math.round((frameH() - h) / 2), width: w, height: h, loop: true, speed: 1, pop: false}}};
  }
  return overDrop(m);
};

export const MyOwnFiles: React.FC<{tab: OwnTab}> = ({tab}) => {
  const input = useRef<HTMLInputElement>(null);
  const [mine, setMine] = useState<Mine[]>([]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');
  const listed = !['text', 'captions', 'sounds', 'music'].includes(tab);
  const reload = () => {
    if (listed) void api<Mine[]>(`/api/library/mine?tab=${tab}`).then(setMine).catch(() => undefined);
  };
  useEffect(reload, [tab]);
  const add = async (files: FileList | null) => {
    if (!files) return;
    const done: string[] = [];
    setMsg('');
    for (const f of Array.from(files)) {
      setBusy(f.name);
      try {
        const r = await fetch(`/api/library/add?tab=${tab}&filename=${encodeURIComponent(f.name)}`, {method: 'POST', body: f});
        const j = await r.json();
        if (!r.ok) throw new Error(j.error ?? r.statusText);
        done.push(j.family ? `${j.family} (font)` : (j.name ?? f.name));
      } catch (e) {
        setMsg(`Could not add ${f.name}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    setBusy('');
    if (tab === 'text' || tab === 'captions') await loadUserFonts();
    window.dispatchEvent(new Event(LIBRARY_ADDED));
    reload();
    if (done.length) setMsg(`Added: ${done.join(', ')}.${listed ? ' Drag it onto the timeline, or click + to add it at the white line.' : ''}`);
  };
  const w = what[tab];
  return (
    <div className="my-own">
      <button onClick={() => input.current?.click()} disabled={!!busy} title={w.note}>
        {busy ? `Adding ${busy}…` : `＋ Add my own ${w.label}`}
      </button>
      <input ref={input} type="file" multiple accept={w.accept} hidden onChange={(e) => void add(e.target.files).then(() => (e.target.value = ''))} />
      <p className="note" style={{marginTop: 4}}>{w.note}</p>
      {msg ? <p className="note">{msg}</p> : null}
      {listed && mine.length ? <MineTiles mine={mine} /> : null}
    </div>
  );
};

// Late import breaks the Library <-> MyOwn circle: Tile lives in Library.tsx.
const MineTiles: React.FC<{mine: Mine[]}> = ({mine}) => {
  const [Tile, setTile] = useState<React.FC<{drop?: Drop; children: React.ReactNode; title?: string}> | null>(null);
  useEffect(() => {
    void import('./Library').then((m) => setTile(() => m.Tile as React.FC<{drop?: Drop; children: React.ReactNode; title?: string}>));
  }, []);
  if (!Tile) return null;
  return (
    <>
      <div className="list-head">My own · {mine.length}</div>
      <div className="tiles small">
        {mine.map((m) => (
          <Tile key={m.src} drop={ownDrop(m)} title={`${m.name}: drag onto the timeline, or click + to add it at the white line`}>
            {m.kind === 'image' ? <img src={`/${m.src}`} alt="" style={{width: '100%', height: 70, objectFit: 'contain'}} /> : m.kind === 'video' ? <video src={`/${m.src}#t=0.5`} muted preload="metadata" style={{width: '100%', height: 70, objectFit: 'contain'}} /> : <div style={{height: 70, display: 'grid', placeItems: 'center', fontSize: 28}}>✨</div>}
            <div className="tile-label">{m.name}</div>
          </Tile>
        ))}
      </div>
    </>
  );
};
