import {useSyncExternalStore} from 'react';
import {api} from './store';

// The tools that can make generated media, for every picker in the page (Plan, Settings, cover maker).
// The code only knows the free ones (Claude, your own files); every paid tool comes from the editor's data
// (tools.json and the tools added in the Setup tab, GET /api/setup/tools). Public video editor, 2026-11-20.
// Adding or removing a tool in Setup calls reloadTools(), and every picker shows the new list at once.
export type ToolInfo = {id: string; name: string; kinds: string[]; labels?: Record<string, string>; what?: string; cost?: string; how?: string; docs?: string; coverPrice?: string; coverApproved?: string; coverButton?: string; coverDefault?: boolean; custom?: boolean; script?: string; env?: string};
type Kind = {want: string; label: string; tools: [string, string][]};

const base: Record<string, Kind> = {
  pictures: {want: 'Generated pictures', label: 'Pictures', tools: [['claude', 'Claude (drawn with code, free)']]},
  videos: {want: 'Generated videos', label: 'Videos', tools: [['claude', 'Claude (animated with code, free)']]},
  sounds: {want: 'Sound FX', label: 'Sound FX', tools: [['library', 'My sound library (free)'], ['claude', 'Claude (made with code, free)']]},
  music: {want: 'Music', label: 'Music', tools: [['library', 'My music folder (free)']]},
  voice: {want: '', label: 'AI voice', tools: []},
};
export const freeToolIds = ['claude', 'library'];

// One object for the whole page, changed in place so code outside React (tickedTools...) reads the same lists.
export const providerOptions: Record<string, Kind> = Object.fromEntries(Object.entries(base).map(([k, v]) => [k, {...v, tools: [...v.tools]}]));
let paid: ToolInfo[] = [];
let version = 0;
const listeners = new Set<() => void>();

export const setTools = (tools: ToolInfo[], order: Record<string, string[]> = {}) => {
  paid = tools;
  for (const [k, v] of Object.entries(base)) {
    const list: [string, string][] = [...v.tools];
    for (const t of tools) if ((t.kinds ?? []).includes(k) && !list.some(([id]) => id === t.id)) list.push([t.id, t.labels?.[k] ?? t.name]);
    const rank = order[k] ?? [];
    const first = new Map(list.map(([id], i) => [id, i]));
    const pos = (id: string) => (rank.includes(id) ? rank.indexOf(id) : rank.length + (first.get(id) ?? 0));
    providerOptions[k].tools = [...list].sort((a, b) => pos(a[0]) - pos(b[0]));
  }
  version++;
  listeners.forEach((l) => l());
};
export const paidTools = () => paid;
export const reloadTools = () =>
  api<{tools: ToolInfo[]; order?: Record<string, string[]>} | ToolInfo[]>('/api/setup/tools').then(
    (r) => (Array.isArray(r) ? setTools(r) : setTools(r.tools ?? [], r.order ?? {})),
    () => undefined,
  );
void reloadTools();

// Re-renders a component when the list of tools changes.
export const useTools = () => {
  useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    () => version,
  );
  return {providerOptions, paid};
};
