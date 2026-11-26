// Loose shapes of the project file as the page edits it. The full rules are in ../../src/schema.ts;
// the page checks the whole file against them before showing the preview.
export type Layout = {x: number; y: number; scale: number; rotation: number; ox: number; oy: number};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Props = Record<string, any>;
export type Item = {id: string; start: number; duration: number; type?: string; props: Props; layout?: Layout; anim?: Props; group?: string};
export type Kind = 'video' | 'graphics' | 'captions' | 'audio';
export type Track = {id: string; kind: Kind; items: Item[]; style?: Props; hidden?: boolean; muted?: boolean};
export type TL = {version: 1; format: {width: number; height: number; fps: number}; tracks: Track[]; [k: string]: unknown};
export type Sel = {trackId: string; itemId: string} | null;

// What is dragged from the left panel onto the timeline.
export type Drop = {
  kind: Kind;
  // Which layer it prefers when dropped outside a matching one: text, lights, sfx, music, graphics, video.
  lane: string;
  item: Omit<Item, 'id' | 'start'> & {start?: number};
  // A file in them phone folders to copy in first (music, sound effects).
  importFrom?: {path: string; kind: 'music' | 'sound'};
  label: string;
};
