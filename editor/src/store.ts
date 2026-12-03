import {useSyncExternalStore} from 'react';
import type {PlayerRef} from '@remotion/player';
import type {Sel, TL} from './types';

// One small store for the whole page. Every change to the project goes through edit(),
// which keeps undo history and saves the file a moment later.
export type AskPrefill = {kind: 'graphic' | 'video'; start: number; end: number; template: string; description: string};
export type MediaInfo = {src: string; kind: string; duration: number; width: number; height: number; name: string};
type State = {
  name: string | null;
  timeline: TL | null;
  selected: Sel;
  past: TL[];
  future: TL[];
  saved: 'saved' | 'saving' | 'unsaved' | 'error';
  stamp: number;
  notice: {text: string; action?: {label: string; run: () => void}} | null;
  outside: TL | null;
  media: MediaInfo[];
  pps: number;
  snap: boolean;
  showSafe: boolean;
  captionScope: 'all' | 'one';
  // "Select multiple" button: plain clicks on the timeline add items to the group.
  multiMode: boolean;
  safeBoth: boolean;
  // Captions picked together (Cmd/Ctrl-click on the timeline): style changes and moves can go to just these.
  multi: string[];
  platform: 'tiktok' | 'instagram' | 'youtube';
  userFonts: {family: string; file: string; group?: string}[];
  playing: boolean;
  // Top tabs: 1 Plan, 2 Storyboard, 3 Edit (the editor).
  view: 'setup' | 'plan' | 'storyboard' | 'edit' | 'settings' | 'help' | 'projects';
  // Background tab: drawing a mask by hand on the video.
  drawMask: boolean;
  // A request written for their by the Build tab.
  askPrefill: AskPrefill | null;
  // The Picture Cover window: opened from the Build tab or from the Plan tab.
  showCover: boolean;
  // The Video Caption window (text and hashtags for the post), opened from the Build tab.
  showPostCaption: boolean;
  // The Export window, opened from the Build toolbar.
  showExport: boolean;
  // The cover or caption window was opened from Export: it shows "← Back to Export".
  backToExport: boolean;
};

const savedPref = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
export const savePref = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* private window: not remembered */
  }
};

let state: State = {
  name: null,
  timeline: null,
  selected: null,
  past: [],
  future: [],
  saved: 'saved',
  stamp: 0,
  notice: null,
  outside: null,
  media: [],
  pps: 40,
  snap: true,
  showSafe: false,
  captionScope: 'all',
  multiMode: false,
  // The "TikTok + Instagram" safe zones view was removed from the menu.
  safeBoth: false,
  multi: [],
  // Instagram by default; the last choice is remembered.
  platform: savedPref('dudu-editor-platform') === 'tiktok' ? 'tiktok' : 'instagram',
  userFonts: [],
  playing: false,
  view: 'setup',
  drawMask: false,
  askPrefill: null,
  showCover: false,
  showPostCaption: false,
  showExport: false,
  backToExport: false,
};
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const get = () => state;
// A page can hold back a change of tab (the Storyboard warns when sent changes are not in the video yet, the user
// 2026-11-05). The guard returns false to stay; it then shows its own pop-up.
let viewGuard: ((next: string) => boolean) | null = null;
export const setViewGuard = (g: ((next: string) => boolean) | null) => {
  viewGuard = g;
};
export const set = (patch: Partial<State>) => {
  if (patch.view && patch.view !== state.view && viewGuard && !viewGuard(patch.view)) {
    const {view: _held, ...rest} = patch;
    if (!Object.keys(rest).length) return;
    patch = rest;
  }
  state = {...state, ...patch};
  // The tab is kept for this browser tab only: a refresh comes back to it, a closed and reopened page opens on Plan
  //.
  if (patch.view)
    try {
      sessionStorage.setItem('dudu-view', patch.view);
    } catch {
      // private window: a refresh opens on Plan
    }
  listeners.forEach((l) => l());
};
// True until the page has opened its first project (it then shows tab 0 Setup).
let firstOpen = true;
// The tab before a refresh, used once when the page opens its project again.
let viewAfterRefresh: State['view'] | null = (() => {
  try {
    return (sessionStorage.getItem('dudu-view') as State['view'] | null) ?? null;
  } catch {
    return null;
  }
})();
export const useStore = <T,>(pick: (s: State) => T) => useSyncExternalStore(subscribe, () => pick(state));

// The current frame changes 30 times a second, so it has its own tiny store.
let frame = 0;
const frameListeners = new Set<() => void>();
export const setFrame = (f: number) => {
  frame = f;
  frameListeners.forEach((l) => l());
};
// The cover block:
// cover layers sit on the normal rows at negative times (-1 to 0 s). The editor shows them in a block in front of
// 0:00: the player plays COVER_LEAD seconds more and everything is drawn that much later. Video times never move,
// so captions, storyboard and montage runs are unchanged; renders of the video never draw them (they end at 0).
export const COVER_LEAD = 1;
export const leadOf = (tl: TL | null | undefined) => (tl?.tracks.some((tr) => tr.items.some((i) => i.start < 0)) ? COVER_LEAD : 0);
export const lead = () => leadOf(state.timeline);
const leadFrames = () => Math.round(lead() * (state.timeline?.format.fps ?? 30));
// Frames here are VIDEO frames (negative inside the cover block); the player's own frame is that + the lead.
export const getFrame = () => frame - leadFrames();
export const useFrame = () =>
  useSyncExternalStore(
    (l) => {
      frameListeners.add(l);
      return () => frameListeners.delete(l);
    },
    () => frame - leadFrames(),
  );

export const player: {current: PlayerRef | null} = {current: null};
// Size of the video being edited: 1080 x 1920 (tall) or 1920 x 1080 (YouTube).
export const frameW = () => state.timeline?.format.width ?? 1080;
export const frameH = () => state.timeline?.format.height ?? 1920;
// A wide video is always for YouTube, a tall one is for Instagram or TikTok, whatever was chosen last.
export const usePlatform = () => {
  const stored = useStore((s) => s.platform);
  const wide = useStore((s) => (s.timeline ? s.timeline.format.width > s.timeline.format.height : false));
  return wide ? ('youtube' as const) : stored === 'tiktok' ? ('tiktok' as const) : ('instagram' as const);
};
export const fps = () => state.timeline?.format.fps ?? 30;
export const seek = (seconds: number) => {
  const f = Math.max(0, Math.round((seconds + lead()) * fps()));
  player.current?.seekTo(f);
  setFrame(f);
};
export const now = () => getFrame() / fps();

// ---- editing with undo ----
let lastMerge = {key: '', time: 0};
export const edit = (fn: (t: TL) => void, merge?: string) => {
  const cur = state.timeline;
  if (!cur) return;
  const next = structuredClone(cur);
  fn(next);
  const t = Date.now();
  const merging = !!merge && lastMerge.key === merge && t - lastMerge.time < 2000;
  lastMerge = {key: merge ?? '', time: t};
  set({timeline: next, past: merging ? state.past : [...state.past.slice(-150), cur], future: [], saved: 'unsaved'});
  scheduleSave();
};
export const undo = () => {
  const {past, timeline, future} = state;
  if (!past.length || !timeline) return;
  set({timeline: past[past.length - 1], past: past.slice(0, -1), future: [timeline, ...future], saved: 'unsaved'});
  lastMerge = {key: '', time: 0};
  scheduleSave();
};
export const redo = () => {
  const {past, timeline, future} = state;
  if (!future.length || !timeline) return;
  set({timeline: future[0], future: future.slice(1), past: [...past, timeline], saved: 'unsaved'});
  scheduleSave();
};

// ---- saving and loading ----
let saveTimer: ReturnType<typeof setTimeout> | null = null;
const scheduleSave = () => {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 700);
};
export const save = async () => {
  const {name, timeline} = state;
  if (!name || !timeline) return;
  set({saved: 'saving'});
  try {
    const r = await fetch(`/api/project?name=${encodeURIComponent(name)}`, {method: 'PUT', body: JSON.stringify(timeline, null, 1)});
    const j = await r.json();
    if (!r.ok) throw new Error(j.error);
    set({stamp: j.stamp, saved: state.timeline === timeline ? 'saved' : 'unsaved'});
  } catch {
    set({saved: 'error'});
  }
};

export const api = async <T,>(url: string, init?: RequestInit): Promise<T> => {
  const r = await fetch(url, init);
  const j = await r.json();
  if (!r.ok) throw new Error(j.error ?? r.statusText);
  return j as T;
};

export const openProject = async (name: string) => {
  const j = await api<{timeline: TL; stamp: number}>(`/api/project?name=${encodeURIComponent(name)}`);
  // When the page opens it lands on tab 0 Setup; after a refresh, on the tab they was on;
  // opening another project later goes to Plan.
  set({name, timeline: j.timeline, stamp: j.stamp, past: [], future: [], selected: null, saved: 'saved', outside: null, notice: null, view: viewAfterRefresh ?? (firstOpen ? 'setup' : 'plan')});
  viewAfterRefresh = null;
  firstOpen = false;
  try {
    localStorage.setItem('dudu-editor-project', name);
  } catch {
    // private window: the page still works, it just will not remember the last project
  }
  const u = new URL(location.href);
  u.searchParams.set('project', name);
  history.replaceState(null, '', u);
  setFrame(0);
};

export const refreshMedia = async () => set({media: await api<MediaInfo[]>('/api/media')});
export const mediaDuration = (src: string) => state.media.find((m) => m.src === src)?.duration ?? 0;

// Every 2 seconds: did someone else (Claude) change the project file?
export const watchOutside = () =>
  setInterval(async () => {
    const {name, stamp, saved} = state;
    if (!name || saved === 'saving') return;
    try {
      const j = await api<{stamp: number}>(`/api/stamp?name=${encodeURIComponent(name)}`);
      if (j.stamp <= stamp + 1) return;
      const p = await api<{timeline: TL; stamp: number}>(`/api/project?name=${encodeURIComponent(name)}`);
      if (state.saved === 'saved') {
        set({timeline: p.timeline, stamp: p.stamp, past: state.timeline ? [...state.past, state.timeline] : state.past, future: [], notice: {text: 'The project was updated from outside the page (for example by Claude). Undo brings back your version.'}});
      } else {
        set({
          stamp: p.stamp,
          outside: p.timeline,
          notice: {
            text: 'The project file was changed outside the page while you were editing. Your edits are kept.',
            action: {label: 'Load the other version', run: () => set({timeline: p.timeline, past: state.timeline ? [...state.past, state.timeline] : state.past, outside: null, notice: null, saved: 'saved'})},
          },
        });
      }
    } catch {
      // the page server stopped; nothing to do until it is back
    }
  }, 2000);
