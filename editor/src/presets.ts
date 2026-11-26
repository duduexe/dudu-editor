import {useSyncExternalStore} from 'react';
import {api} from './store';
import type {Props} from './types';

// Their saved looks, shared by every project (file presets.json in the DuduEditor folder):
// filters they adjusted ("My filters") and text styles they made ("My text styles").
export type Preset = {id: string; name: string; props: Props};
export type Presets = {filters: Preset[]; textStyles: Preset[]};

let presets: Presets = {filters: [], textStyles: []};
let loaded = false;
const listeners = new Set<() => void>();
const setPresets = (p: Presets) => {
  presets = p;
  listeners.forEach((l) => l());
};
const load = () => {
  if (loaded) return;
  loaded = true;
  api<Presets>('/api/presets').then(setPresets, () => (loaded = false));
};
export const usePresets = () => {
  load();
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => presets,
  );
};

export const addPreset = async (kind: keyof Presets, name: string, props: Props) =>
  setPresets(await api<Presets>('/api/presets', {method: 'POST', body: JSON.stringify({kind, name, props})}));
export const removePreset = async (kind: keyof Presets, id: string) =>
  setPresets(await api<Presets>('/api/presets/remove', {method: 'POST', body: JSON.stringify({kind, id})}));

// The parts of a text or caption style that make its look (not where the captions sit or how they pop).
export const textStyleKeys = ['font', 'fontFile', 'weight', 'size', 'color', 'align', 'letterSpacing', 'lineHeight', 'uppercase', 'stroke', 'glow', 'shadow', 'background'];
export const pickTextStyle = (s: Props) => Object.fromEntries(textStyleKeys.filter((k) => s[k] !== undefined).map((k) => [k, structuredClone(s[k])]));
// What they saves from a filter: which filter, how strong and their adjustments.
export const pickFilter = (p: Props) => ({preset: p.preset ?? 'none', intensity: p.intensity ?? 80, adjust: structuredClone(p.adjust ?? {})});

// Asks for a name, with a suggestion.
export const askName = (what: string, suggestion: string) => {
  const n = window.prompt(`Name of your ${what}:`, suggestion);
  return n && n.trim() ? n.trim().slice(0, 40) : null;
};
