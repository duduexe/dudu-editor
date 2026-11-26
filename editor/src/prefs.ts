import {useSyncExternalStore} from 'react';
import {colors} from '../../src/brand';
import {api} from './store';
import type {Props} from './types';

// Your personal preferences (Settings, C35/C38): one shared copy on the page, saved to
// preferences/<user>_choices.json a moment after the last change (sliders send many changes).
export type NoteSection = 'reference' | 'platform' | 'captions' | 'titles' | 'look' | 'sound' | 'other';
export type TitlePart = {id: string; name: string; props: Props};
export type Choices = {
  platform?: 'instagram' | 'tiktok' | 'youtube';
  captionStyle?: string;
  music?: 'ask' | 'fits';
  toolsDefault?: 'free' | 'all';
  reference?: string;
  references?: string[];
  caption?: Props;
  captionWords?: '1' | '2-3' | '4-6';
  captionFavourites?: {id: string; name: string; style: Props}[];
  titles?: TitlePart[];
  colors?: {name: string; hex: string}[];
  keepFootage?: boolean;
  sfx?: 'every' | 'key' | 'none';
  sfxVolume?: number;
  notes?: Partial<Record<NoteSection, string>>;
};

let choices: Choices = {};
let loaded = false;
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const load = () => {
  if (loaded) return;
  loaded = true;
  api<Choices>('/api/choices').then(
    (c) => {
      choices = c;
      emit();
    },
    () => (loaded = false),
  );
};
export const reloadChoices = () => {
  loaded = false;
  load();
};
export const getChoices = () => choices;
export const setChoices = (c: Choices) => {
  choices = c;
  emit();
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void api('/api/choices', {method: 'PUT', body: JSON.stringify(choices)}), 400);
};
export const putChoices = (patch: Partial<Choices>) => setChoices({...choices, ...patch});
export const useChoices = () => {
  load();
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => choices,
  );
};

// The swatches of every colour picker: their brand colours (Colours and look), else the Dudu kit, plus white and black.
export const kitColorList = [
  {name: 'Very light lilac', hex: colors.veryLightLilac},
  // 'Very light pink' (colors.veryLightPink) taken out 2026-11-26: same hex as Light lilac (#E6D5FA), and no pink name in the kit (Brand Guardian).
  {name: 'Light lilac', hex: colors.lightLilac},
  {name: 'Lilac', hex: colors.lilac},
  // 'Pink' (colors.bubblegum) taken out 2026-11-26: it is the same orange since pink left the kit, and showed as "Pink".
  {name: 'Orange', hex: colors.sunset},
  {name: 'Dark purple', hex: colors.ink},
];
export const useSwatches = () => {
  const c = useChoices();
  const brand = c.colors?.length ? c.colors : kitColorList;
  const list = [...brand.map((x) => x.hex.toUpperCase()), '#FFFFFF', '#000000'];
  return list.filter((x, i) => list.indexOf(x) === i);
};
