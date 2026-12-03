import {useSyncExternalStore} from 'react';
import * as cover from './i18n_fr/cover';
import * as app from './i18n_fr/app';
import * as setup from './i18n_fr/setup';
import * as plan from './i18n_fr/plan';
import * as storyboard from './i18n_fr/storyboard';
import * as build from './i18n_fr/build';
// Round 2 (26 Nov 2026): right panel, timeline and preview, Ask Claude, captions and looks, full library.
import * as inspector from './i18n_fr/inspector';
import * as timeline from './i18n_fr/timeline';
import * as ask from './i18n_fr/ask';
import * as looks from './i18n_fr/looks';
import * as library from './i18n_fr/library';

// Language of the editor page (the user "add the option to change the editor to french in the public
// version"). English by default; the choice is kept in this browser. The page code stays written in English: when
// French is on, a watcher swaps each English text on screen (and the title, placeholder, aria-label and alt of each
// element) for its French from the word lists in i18n_fr/, and puts the English back when English is chosen again.
// Only whole texts found in the lists change, so the user's own words (captions, storyboards, project names) stay as
// they are. Text with no French yet stays English. Claude's answers already follow the language of the request.

export type Lang = 'en' | 'fr';
export const languages: [Lang, string][] = [
  ['en', 'English'],
  ['fr', 'Français'],
];
const KEY = 'dudu-lang';
const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

// Round 2 lists come first so their more exact patterns are tried before the general ones of round 1.
const parts = [cover, inspector, timeline, ask, looks, library, app, setup, plan, storyboard, build];
const words = new Map<string, string>();
// A pattern's French is a text with $1, or a small function when a caught part needs French too (round 3).
export type Rep = string | ((...m: string[]) => string);
const patterns: [RegExp, Rep][] = [];
for (const p of parts) {
  for (const [en, fr] of Object.entries(p.words)) words.set(norm(en), fr);
  patterns.push(...p.patterns);
}

// French for one text, or null when there is none. Spaces around the text are kept.
export const toFrench = (s: string): string | null => {
  const n = norm(s);
  if (!n || !/[A-Za-z]/.test(n)) return null;
  let fr = words.get(n);
  if (fr === undefined)
    for (const [re, rep] of patterns)
      if (re.test(n)) {
        fr = typeof rep === 'string' ? n.replace(re, rep) : n.replace(re, rep as (...m: string[]) => string);
        break;
      }
  if (fr === undefined || fr === n) return null;
  const lead = s.match(/^\s*/)![0];
  const trail = s.match(/\s*$/)![0];
  return lead + fr + trail;
};

// The current language, shared by the whole page.
let lang: Lang = 'en';
try {
  const asked = new URLSearchParams(location.search).get('lang');
  if (asked === 'fr' || asked === 'en') localStorage.setItem(KEY, asked);
  lang = localStorage.getItem(KEY) === 'fr' ? 'fr' : 'en';
} catch {
  // no storage: English
}
const listeners = new Set<() => void>();
export const getLang = () => lang;
export const useLang = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => lang,
  );
export const setLang = (next: Lang) => {
  if (next === lang) return;
  lang = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // ignore
  }
  apply();
  listeners.forEach((l) => l());
};
// For code that builds a text itself: t('Save') gives 'Enregistrer' when French is on.
export const t = (en: string) => (lang === 'fr' ? (toFrench(en) ?? en) : en);

// Places whose words belong to the user or to a video, never translated. .__remotion-player is every video drawing
// (preview, caption and text samples): round 2 turned the sample caption "this is how" into "this est how".
const SKIP = 'textarea, script, style, pre, code, [contenteditable="true"], [data-no-translate], [translate="no"], .stage, .__remotion-player, .sb-chip-text';
// Places full of the user's words (the storyboard table, the settings file)...
const USER = '.settings-view, .sb-table, .sb-h, .sb-subtitle';
// ...where the editor's own buttons and tools inside them are still translated (round 3: the storyboard row
// buttons "Edit this row myself", "Add media", "Scene after", "Delete" stayed English).
const TOOLS = 'button, .sb-box, .sb-row-tools, .sb-row-edit-btns, .sb-del-ask, .sb-chip-state';
const ATTRS = ['title', 'placeholder', 'aria-label', 'alt'];
const textDone = new WeakMap<Text, {en: string; fr: string}>();
const attrDone = new WeakMap<Element, Record<string, {en: string; fr: string}>>();
const skipped = (el: Element | null) => {
  if (!el || el.closest(SKIP)) return true;
  const user = el.closest(USER);
  if (!user) return false;
  const tool = el.closest(TOOLS);
  return !(tool && user.contains(tool));
};

const doText = (n: Text) => {
  const v = n.nodeValue ?? '';
  const rec = textDone.get(n);
  if (rec && v === rec.fr) return;
  if (skipped(n.parentElement)) return;
  const fr = toFrench(v);
  if (fr === null) return void textDone.delete(n);
  textDone.set(n, {en: v, fr});
  n.nodeValue = fr;
};
const doAttrs = (el: Element) => {
  let recs = attrDone.get(el);
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (v === null || (recs?.[a] && recs[a].fr === v)) continue;
    if (a !== 'title' && a !== 'alt' && skipped(el.parentElement) && el.tagName !== 'TEXTAREA') continue;
    const fr = toFrench(v);
    if (fr === null) continue;
    recs = recs ?? {};
    recs[a] = {en: v, fr};
    attrDone.set(el, recs);
    el.setAttribute(a, fr);
  }
};
const walk = (root: Node, onText: (t: Text) => void, onEl: (e: Element) => void) => {
  if (root.nodeType === Node.TEXT_NODE) return onText(root as Text);
  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return;
  if (root.nodeType === Node.ELEMENT_NODE) onEl(root as Element);
  const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = it.nextNode(); n; n = it.nextNode()) n.nodeType === Node.TEXT_NODE ? onText(n as Text) : onEl(n as Element);
};
const toFr = (root: Node) => walk(root, doText, doAttrs);
const toEn = (root: Node) =>
  walk(
    root,
    (n) => {
      const rec = textDone.get(n);
      if (rec && n.nodeValue === rec.fr) n.nodeValue = rec.en;
      textDone.delete(n);
    },
    (el) => {
      const recs = attrDone.get(el);
      if (!recs) return;
      for (const [a, rec] of Object.entries(recs)) if (el.getAttribute(a) === rec.fr) el.setAttribute(a, rec.en);
      attrDone.delete(el);
    },
  );

// French words are longer: at 1440 px the top bar wrapped onto two lines (round 2, 26 Nov 2026). Slightly tighter
// spacing in the top bar, only while French is on (the English page is not touched).
const FR_CSS = `html[lang="fr"] .topbar select { min-width: 150px; }
html[lang="fr"] .topbar .view-tabs button { padding: 5px 10px; }
html[lang="fr"] .topbar > button, html[lang="fr"] .topbar .lib-btn { padding-left: 8px; padding-right: 8px; }
html[lang="fr"] .topbar .logo { margin-right: 4px; }`;
const addFrenchStyle = () => {
  if (document.getElementById('dudu-fr-css')) return;
  const s = document.createElement('style');
  s.id = 'dudu-fr-css';
  s.textContent = FR_CSS;
  document.head.appendChild(s);
};

let observer: MutationObserver | null = null;
const apply = () => {
  document.documentElement.lang = lang;
  addFrenchStyle();
  if (lang === 'fr') {
    toFr(document.body);
    if (!observer) {
      observer = new MutationObserver((list) => {
        for (const m of list) {
          if (m.type === 'characterData') doText(m.target as Text);
          else if (m.type === 'attributes') doAttrs(m.target as Element);
          else m.addedNodes.forEach((n) => toFr(n));
        }
      });
      observer.observe(document.body, {childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS});
    }
  } else {
    observer?.disconnect();
    observer = null;
    toEn(document.body);
  }
};

// Pop-up questions (confirm, alert, prompt) are translated line by line.
const frMessage = (msg: unknown) =>
  lang === 'fr' && typeof msg === 'string'
    ? msg
        .split('\n')
        .map((l) => toFrench(l) ?? l)
        .join('\n')
    : msg;
let started = false;
export const startLanguage = () => {
  if (started) return;
  started = true;
  const {confirm, alert, prompt} = window;
  window.confirm = (m?: string) => confirm.call(window, frMessage(m) as string);
  window.alert = (m?: unknown) => alert.call(window, frMessage(m));
  window.prompt = (m?: string, d?: string) => prompt.call(window, frMessage(m) as string, d);
  apply();
};
