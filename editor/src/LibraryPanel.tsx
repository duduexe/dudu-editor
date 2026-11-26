import React, {useEffect, useMemo, useState} from 'react';
import {api} from './store';
import {LibraryFull} from './LibraryFull';

// 📚 Library panel: the library of everything (ANIMATION_LIBRARY.md) inside the editor, to find
// ideas while writing the plan or a storyboard change. Click a name: it goes into the box they typed in last (or is
// copied when there is none). Same categories as the file; a search box filters every table.
// cells/head: the whole table row and its header, so the full-screen library can read the Type or Kind column.
export type Row = {name: string; what: string; source: string; cells: string[]; head: string[]};
export type Group = {title: string; level: number; note: string; rows: Row[]};

// A | inside a cell is written \| (text "9 \| 137"), so it does not start a new cell.
const cells = (l: string) =>
  l
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split(/(?<!\\)\|/)
    .map((c) => c.trim().replace(/\\\|/g, '|'));
const plain = (s: string) => s.replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

export const parse = (text: string): Group[] => {
  const out: Group[] = [];
  let cur: Group | null = null;
  let head: string[] | null = null;
  for (const l of text.split('\n')) {
    const h = l.match(/^(#{2,3}) (.*)/);
    const sub = l.match(/^\*\*([^*]+)\*\*\s*(.*)$/);
    if (h || sub) {
      const title = plain(h ? h[2] : sub![1]);
      if (/^(contents|update rule)$/i.test(title)) {
        cur = null;
        continue;
      }
      cur = {title, level: h ? h[1].length : 4, note: '', rows: []};
      out.push(cur);
      head = null;
      continue;
    }
    if (!cur) continue;
    if (/^\s*\|/.test(l)) {
      if (/^\s*\|[\s|:-]+\|\s*$/.test(l)) continue;
      const c = cells(l);
      if (!head) {
        head = c;
        continue;
      }
      const iw = head.findIndex((x) => /what|look|setting|does|description|colours/i.test(x));
      const is = head.findIndex((x) => /source|origin/i.test(x));
      cur.rows.push({name: plain(c[0] ?? ''), what: plain(c[iw > 0 ? iw : 1] ?? ''), source: plain(is > 0 ? c[is] ?? '' : ''), cells: c.map(plain), head});
    } else {
      head = null;
      if (l.trim() && !cur.rows.length && !cur.note) cur.note = plain(l.trim());
    }
  }
  return out.filter((g) => g.rows.length || g.level === 2);
};

// The last text box they typed in (outside this panel), so a click can put a name there.
let lastBox: HTMLTextAreaElement | HTMLInputElement | null = null;
// Boxes they has clicked in: the library writes where their cursor was. In a box they never clicked, it writes at the end.
const touched = new WeakSet<Element>();
if (typeof document !== 'undefined')
  document.addEventListener('focusin', (e) => {
    const el = e.target as HTMLElement;
    if ((el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && el.type === 'text')) && !el.closest('.lib-panel') && !el.closest('.lib-full')) {
      lastBox = el;
      touched.add(el);
    }
  });
export const insert = (name: string): boolean => {
  const el = lastBox;
  if (!el || !document.body.contains(el) || el.readOnly) return false;
  const at = el.selectionStart ?? el.value.length;
  const before = el.value.slice(0, at);
  // Several library items in a row are kept apart with a comma ("Shatter (2.1 AI transitions), Marker Line (…)").
  const sep = !before || /\s$/.test(before) ? '' : /\)$/.test(before) ? ', ' : ' ';
  const next = before + sep + name + el.value.slice(el.selectionEnd ?? at);
  // React listens to the native "input" event, so the box's own onChange saves the new text.
  const setter = Object.getOwnPropertyDescriptor(el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value')!.set!;
  setter.call(el, next);
  el.dispatchEvent(new Event('input', {bubbles: true}));
  el.focus();
  const pos = (before + sep + name).length;
  el.setSelectionRange(pos, pos);
  return true;
};

// "📚 Add from library" next to a box (storyboard change requests and row edits, the user): that box becomes
// the one the library writes into, and the full-screen library opens in "pick" mode (Add … to my request).
export const openLibraryFor = (el: HTMLTextAreaElement | HTMLInputElement | null) => {
  if (el) {
    lastBox = el;
    if (!touched.has(el)) el.setSelectionRange(el.value.length, el.value.length);
  }
  window.dispatchEvent(new Event('dudu-library-pick'));
};

export const LibraryButton: React.FC = () => {
  const [open, setOpen] = useState<false | 'panel' | 'pick'>(false);
  useEffect(() => {
    const on = () => setOpen('pick');
    window.addEventListener('dudu-library-pick', on);
    return () => window.removeEventListener('dudu-library-pick', on);
  }, []);
  return (
    <>
      <button className="lib-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => setOpen(open ? false : 'panel')} title="Ideas: every animation, effect, sound and style the editor has">
        📚 Library
      </button>
      {open ? <LibraryPanel key={open} pickMode={open === 'pick'} onClose={() => setOpen(false)} /> : null}
    </>
  );
};

const LibraryPanel: React.FC<{onClose: () => void; pickMode?: boolean}> = ({onClose, pickMode}) => {
  const [text, setText] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [shut, setShut] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState('');
  const [full, setFull] = useState(!!pickMode);
  useEffect(() => {
    void api<{text: string}>('/api/library').then((j) => setText(j.text));
  }, []);
  const groups = useMemo(() => (text ? parse(text) : []), [text]);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const match = (r: Row) => !words.length || words.every((w) => `${r.name} ${r.what} ${r.source}`.toLowerCase().includes(w));
  const pick = (name: string) => {
    if (insert(name)) setMsg(`“${name}” added to your text`);
    else {
      void navigator.clipboard.writeText(name);
      setMsg(`“${name}” copied: click in a box and paste it`);
    }
    setTimeout(() => setMsg(''), 2500);
  };
  if (full && text) return <LibraryFull groups={groups} onClose={pickMode ? onClose : () => setFull(false)} onCloseAll={onClose} pickMode={pickMode} />;
  if (pickMode) return null;
  return (
    <div className="lib-panel">
      <div className="lib-head">
        <b>📚 Library</b>
        <span className="grow" />
        <button className="lib-expand" onClick={() => setFull(true)} title="Open the whole library on the full screen, with a picture of each item">
          ⤢ Expand
        </button>
        <button className="close" onClick={onClose}>
          ×
        </button>
      </div>
      <input className="lib-search" placeholder="Search: phone, glitch, whoosh, paper…" value={q} onChange={(e) => setQ(e.target.value)} />
      {/* Quick access to a category. */}
      <select
        className="lib-jump"
        value=""
        onChange={(e) => {
          const gi = Number(e.target.value);
          setShut((s) => new Set([...s].filter((x) => x !== groups[gi]?.title)));
          setQ('');
          requestAnimationFrame(() => {
            const g = document.getElementById(`lib-g-${gi}`);
            const body = g?.closest('.lib-body');
            if (g && body) body.scrollTop += g.getBoundingClientRect().top - body.getBoundingClientRect().top;
          });
        }}
      >
        <option value="">Jump to a category…</option>
        {groups.map((g, gi) => (g.level <= 3 ? (
          <option key={gi} value={gi}>
            {g.level === 3 ? '\u00a0\u00a0\u00a0' : ''}
            {g.title}
          </option>
        ) : null))}
      </select>
      <p className="note">Click a name to put it in the box you typed in last.</p>
      {msg ? <div className="lib-msg">{msg}</div> : null}
      <div className="lib-body">
        {text === null ? <p className="note">Loading…</p> : null}
        {text === '' ? <p className="note">The library file ANIMATION_LIBRARY.md is missing.</p> : null}
        {groups.map((g, gi) => {
          const rows = g.rows.filter(match);
          if (words.length && !rows.length) return null;
          const closed = shut.has(g.title) && !words.length;
          return (
            <div key={gi} id={`lib-g-${gi}`} className={`lib-group l${g.level}`}>
              {g.rows.length ? (
                <button className="lib-title" onClick={() => setShut((s) => new Set(s.has(g.title) ? [...s].filter((x) => x !== g.title) : [...s, g.title]))}>
                  {closed ? '▸' : '▾'} {g.title} <span className="note">{rows.length}</span>
                </button>
              ) : (
                <div className="lib-title section">{g.title}</div>
              )}
              {!closed
                ? rows.map((r, ri) => (
                    <div key={ri} className="lib-row" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(r.name)} title={r.source ? `Source: ${r.source}` : ''}>
                      <span className="lib-name">{r.name}</span>
                      <span className="lib-what">{r.what}</span>
                    </div>
                  ))
                : null}
            </div>
          );
        })}
      </div>
    </div>
  );
};
