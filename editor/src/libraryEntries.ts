import catalog from './catalog.json';
import {graphicComponents} from '../../src/graphics/registry';
import {graphicItemSchema} from '../../src/schema';
import type {Row} from './LibraryPanel';
import type {Entry} from './Library';
// The Carousel Slide Page needs a real slide to draw: the first page of the AI releases video.
import releasePageSample from './releasePageSample.json';

// Which editor item goes with a row of ANIMATION_LIBRARY.md. Shared by the full-screen library and
// the Build tab, so both always show the same thing for the same row.

export const libNorm = (s: string) => s.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]/g, '');
const entries = catalog as Entry[];
export const catalogBy = new Map<string, Entry>();
for (const e of entries) {
  catalogBy.set(libNorm(e.label), e);
  if (e.type === 'reelEffect' && typeof e.props.effect === 'string') catalogBy.set(`fx:${e.props.effect}`, e);
  else catalogBy.set(`type:${e.type}`, e);
}
// Some catalogue items carry a short label ("Flip Board") while their library row has the full name ("Flip Board Title",
// kept in demoLabel). Without this, those rows fell back to the last motionAnim item and all showed the Word Swap Pill
//. Used only for 1.3 and 4.x rows, before that fallback.
const catalogByDemo = new Map<string, Entry>();
for (const e of entries) {
  const d = e.props.demoLabel;
  if (typeof d === 'string' && d && !catalogByDemo.has(libNorm(d))) catalogByDemo.set(libNorm(d), e);
}
const effectTemplate = entries.find((e) => e.type === 'reelEffect');
const lottieTemplate = entries.find((e) => e.type === 'lottie');

// The Type / Kind / Where column of a row, when the table has one.
export const rowCol = (r: Row, re: RegExp) => {
  const i = r.head.findIndex((h) => re.test(h));
  return i >= 0 ? (r.cells[i] ?? '') : '';
};

// A renamed item keeps its old name in the row ("Old name: …"); the editor's own lists still use the old one.
// Only the row's own old name counts, not the old name of a row merged into it ("merged row …").
export const oldNameOf = (r: Row) => r.cells.join(' | ').split('merged row')[0].match(/Old name: ([^|;]+?)\.?\s*(?:[|;]|$)/)?.[1];

// AI transitions that are clip transitions (Start button, Video game on…).
export const clipTransitionOf = (r: Row) => {
  const m = rowCol(r, /type/i).match(/clip transition: (\w+) \((In|Out)\)/);
  return m ? {type: m[1], part: m[2] === 'Out' ? ('out' as const) : ('in' as const)} : null;
};

// The catalogue item for a row of 2.1 AI transitions, 3.1 AI effects, 1.3 Animated titles or 4.x Graphics animations.
export const entryForRow = (sec: string, r: Row): Entry | undefined => {
  const e = baseEntryForRow(sec, r);
  // The example Sticker Outline has no edge (thickness 0, the cut-out alone in front of a screen): the library shows
  // the sticker edge it is named for.
  if (e?.type === 'stickerOutline' && !e.props.thickness) return {...e, props: {...e.props, thickness: 14}};
  return e;
};
const baseEntryForRow = (sec: string, r: Row): Entry | undefined => {
  const type = rowCol(r, /type/i);
  if (sec === '2.1' && /^transition$/i.test(type.trim())) return catalogBy.get('type:transition');
  const graphicSec = sec === '1.3' || sec.startsWith('4');
  let e: Entry | undefined = catalogBy.get(libNorm(oldNameOf(r) ?? r.name));
  const fx = type.match(/reelEffect:\s*(\w+)/)?.[1];
  const lottie = type.match(/lottie:\s*([\w./-]+)/)?.[1];
  if (!e && fx) e = catalogBy.get(`fx:${fx}`) ?? (effectTemplate ? {...effectTemplate, id: `fx-${fx}`, label: r.name, props: {...effectTemplate.props, effect: fx, label: '', text: '', demoLabel: ''}} : undefined);
  if (!e && lottie && lottieTemplate) e = {...lottieTemplate, id: `lottie-${lottie}`, label: r.name, props: {...lottieTemplate.props, src: /robot/i.test(lottie) ? lottieTemplate.props.src : `lottie/${lottie}`}};
  const graphicType = type.trim().split(/\s/)[0];
  if (!e && graphicSec) e = catalogByDemo.get(libNorm(r.name));
  if (!e && graphicSec && type) e = catalogBy.get(`type:${graphicType}`);
  // A graphic the catalogue does not list (Carousel Slide Page): drawn with its default settings. The defaults are
  // written into the item (2026-11-08), so the right panel shows every setting as soon as it is on the timeline.
  if (!e && graphicSec && graphicType in graphicComponents) {
    const parsed = graphicItemSchema.safeParse({id: 'new', type: graphicType, start: 0, duration: 4, props: {}});
    const props = parsed.success ? (parsed.data.props as unknown as Entry['props']) : {};
    e = {id: graphicType, group: 'graphics', label: r.name, type: graphicType, duration: 4, props, ...(graphicType === 'releasePage' ? releasePageSample : {})};
  }
  return e;
};
