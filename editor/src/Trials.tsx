// Trial versions: "create trial versions where we could auto-generate, or write ourselves,
// different titles at the beginning of the video, to put as different trial reels". The panel finds the opening
// title (the words of the graphics that start in the first seconds), lets their write or ask Claude for other
// versions, and "Make the copies" makes one copy project per trial with only those words changed.
import React, {useState} from 'react';
import {api, edit, useStore} from './store';
import {RequestStatus} from './Workflow';
import {DestPicker, getDest, reloadRequests, useRequests} from './AskClaude';
import type {TL} from './types';

export const TITLE_SECONDS = 3;
// The props that hold words shown on screen. Other string props (colours, files, presets) are never touched.
const WORD_KEYS = ['text', 'title', 'headline', 'heading', 'hook', 'subline', 'word'];
const SKIP_TYPES = new Set(['relight', 'filter', 'videoFx', 'zoom', 'voiceZone', 'transition', 'picture', 'lottie']);

type Item = {id: string; start: number; type?: string; props: Record<string, unknown>};
const openingItems = (tl: TL) =>
  tl.tracks
    .filter((t) => t.kind === 'graphics')
    .flatMap((t) => t.items as unknown as Item[])
    .filter((i) => i.start < TITLE_SECONDS && !SKIP_TYPES.has(i.type ?? ''))
    .sort((a, b) => a.start - b.start);

// Settings saved as text (for example a screen recording's camera moves: {"rec":[1880,1004],...}) are not words on
// screen.
const looksLikeWords = (v: string) => !/^\s*[[{]/.test(v) && !/"\s*:/.test(v) && !/^[\w.-]+\.(png|jpe?g|gif|mp4|mov|webm|json|svg)$/i.test(v.trim());

// The lines of the opening title, in the order they appear, each once (a title drawn on several layers counts once;
// "352|Video Templates|for Claude" style texts are split into their lines).
export const openingLines = (tl: TL): string[] => {
  const out: string[] = [];
  for (const i of openingItems(tl))
    for (const k of WORD_KEYS) {
      const v = i.props[k];
      if (typeof v !== 'string' || !looksLikeWords(v)) continue;
      for (const part of v.split('|').map((x) => x.trim())) if (part && !out.includes(part)) out.push(part);
    }
  return out;
};

// A copy of the timeline with the opening lines swapped. An empty new line keeps the original words.
export const withTrial = (tl: TL, original: string[], next: string[]): TL => {
  const copy = structuredClone(tl);
  const ids = new Set(openingItems(tl).map((i) => i.id));
  for (const t of copy.tracks) {
    if (t.kind !== 'graphics') continue;
    for (const i of t.items as unknown as Item[]) {
      if (!ids.has(i.id)) continue;
      for (const k of WORD_KEYS) {
        const v = i.props[k];
        if (typeof v !== 'string' || !v.trim() || !looksLikeWords(v)) continue;
        i.props[k] = v
          .split('|')
          .map((part) => {
            const n = original.indexOf(part.trim());
            return n >= 0 && next[n]?.trim() ? next[n].trim() : part;
          })
          .join('|');
      }
    }
  }
  return copy;
};

type Trial = {id: string; lines: string[]; made?: string};
const newId = () => Math.random().toString(36).slice(2, 8);

export const TrialVersions: React.FC<{name: string}> = ({name}) => {
  const tl = useStore((s) => s.timeline);
  const trials = ((tl?.trialTitles as Trial[] | undefined) ?? []) as Trial[];
  const [count, setCount] = useState(4);
  const [wish, setWish] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const requests = useRequests();
  const last = [...requests].reverse().find((r) => r.kind === 'postcaption' && r.description.startsWith('TRIAL TITLES'));
  if (!tl) return null;
  const lines = openingLines(tl);
  const isCopy = typeof tl.trialOf === 'string';

  const setTrials = (fn: (list: Trial[]) => Trial[]) =>
    edit((t) => {
      t.trialTitles = fn(((t.trialTitles as Trial[] | undefined) ?? []).map((x) => ({...x, lines: [...x.lines]})));
    });
  const add = () => setTrials((l) => [...l, {id: newId(), lines: lines.map(() => '')}]);
  // Changing a trial that was already made means a new copy next time (the old copy stays as it is).
  const change = (id: string, n: number, v: string) =>
    setTrials((l) =>
      l.map((x) => {
        if (x.id !== id) return x;
        const ls = [...x.lines];
        ls[n] = v;
        return {id: x.id, lines: ls};
      }),
    );
  const remove = (id: string) => setTrials((l) => l.filter((x) => x.id !== id));

  const suggest = async () => {
    const quoted = lines.map((l, n) => `${n + 1}. "${l}"`).join(' ');
    await api('/api/requests', {
      method: 'POST',
      body: JSON.stringify({name, kind: 'postcaption', mode: getDest() === 'project' ? 'manual' : 'auto', start: 0, end: 0, description: `TRIAL TITLES. Count: ${count}. Opening title lines: ${quoted}. Wish: ${wish.trim() || '(no special wish)'}`}),
    });
    await reloadRequests();
  };

  const make = async () => {
    setBusy(true);
    setMsg('');
    const made: string[] = [];
    try {
      const names = new Set((await api<{name: string}[]>('/api/projects')).map((x) => x.name));
      const plan = await api<Record<string, unknown>>(`/api/plan?name=${encodeURIComponent(name)}`).catch(() => null);
      const sb = await api<{text: string}>(`/api/storyboard?name=${encodeURIComponent(name)}`).catch(() => null);
      const folders = await api<{folders: string[]; of: Record<string, string>}>('/api/folders').catch(() => null);
      const madeAs: Record<string, string> = {};
      let n = 1;
      for (const t of trials) {
        if (t.made && names.has(t.made)) continue;
        if (!t.lines.some((x) => x.trim())) continue;
        while (names.has(`${name}_trial${n}`)) n++;
        const copyName = `${name}_trial${n}`;
        names.add(copyName);
        const copy = withTrial(tl, lines, t.lines);
        delete copy.trialTitles;
        copy.trialOf = name;
        const res = await api<{name: string}>('/api/project/new', {method: 'POST', body: JSON.stringify({name: copyName})});
        await api(`/api/project?name=${encodeURIComponent(res.name)}`, {method: 'PUT', body: JSON.stringify(copy, null, 1)});
        if (plan) await api(`/api/plan?name=${encodeURIComponent(res.name)}`, {method: 'PUT', body: JSON.stringify(plan)});
        if (sb?.text) await api(`/api/storyboard?name=${encodeURIComponent(res.name)}`, {method: 'PUT', body: JSON.stringify({text: sb.text})});
        madeAs[t.id] = res.name;
        made.push(res.name);
      }
      if (folders && folders.of[name] && made.length) {
        const of = {...folders.of};
        for (const m of made) of[m] = folders.of[name];
        await api('/api/folders', {method: 'PUT', body: JSON.stringify({...folders, of})});
      }
      if (made.length) setTrials((l) => l.map((x) => (madeAs[x.id] ? {...x, made: madeAs[x.id]} : x)));
      setMsg(made.length ? `Made ${made.length} ${made.length === 1 ? 'copy' : 'copies'}: ${made.map((m) => m.replace(/_/g, ' ')).join(', ')}. They are in My projects.` : 'Nothing new to make: every trial with words already has its copy.');
    } catch (e) {
      setMsg(`Could not make the copies${made.length ? ` (made ${made.join(', ')} first)` : ''}: ${e instanceof Error ? e.message : String(e)}`);
    }
    setBusy(false);
  };

  const toMake = trials.filter((t) => t.lines.some((x) => x.trim()) && !t.made).length;
  return (
    <div style={{minWidth: 0, maxWidth: '100%', boxSizing: 'border-box', overflowWrap: 'anywhere'}}>
      <h2 style={{marginTop: 24}}>Trial versions</h2>
      {isCopy ? <p className="note">This video is a trial copy of {String(tl.trialOf).replace(/_/g, ' ')}. Make new trials from the original.</p> : null}
      <p className="note">Test other titles at the start of the video as trial reels. Each trial becomes its own copy of the video with only the title words changed.</p>
      {lines.length === 0 ? (
        <p className="note">No title found in the first {TITLE_SECONDS} seconds. Add a title at the start of the video first.</p>
      ) : (
        <>
          <label className="row-label">The title now</label>
          <div style={{display: 'flex', flexDirection: 'column', gap: 6, padding: 10, borderRadius: 12, background: 'var(--panel2)', border: '1px solid var(--control)', marginBottom: 12, boxSizing: 'border-box'}}>
            {lines.map((l, n) => (
              <div key={n} style={{display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0}}>
                <span style={{flex: '0 0 auto', fontSize: 11, opacity: 0.6, width: 44}}>Line {n + 1}</span>
                <b style={{minWidth: 0, overflowWrap: 'anywhere'}}>{l}</b>
              </div>
            ))}
          </div>
          {trials.map((t, k) => (
            <div key={t.id} style={{display: 'flex', flexDirection: 'column', gap: 6, padding: 10, borderRadius: 12, border: '1px solid var(--control)', marginBottom: 10, boxSizing: 'border-box', minWidth: 0}}>
              <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
                <b>Trial {k + 1}</b>
                {t.made ? <span className="note" style={{margin: 0}}>Copy: {t.made.replace(/_/g, ' ')}</span> : null}
                <button style={{marginLeft: 'auto', padding: '0 8px'}} title="Remove this trial (a copy already made stays in My projects)" onClick={() => remove(t.id)}>
                  ×
                </button>
              </div>
              {lines.map((l, n) => (
                <input key={n} title={`Line ${n + 1}: ${l}`} placeholder={`Line ${n + 1}: ${l}`} value={t.lines[n] ?? ''} onChange={(e) => change(t.id, n, e.target.value)} style={{width: '100%', minWidth: 0, boxSizing: 'border-box'}} />
              ))}
            </div>
          ))}
          <button onClick={add}>+ Add a trial I write myself</button>
          <p className="note">An empty line keeps the words of the title now.</p>
          <h3 style={{marginTop: 14}}>Or let Claude write them</h3>
          <label className="row-label">
            How many trials{' '}
            <select value={count} onChange={(e) => setCount(Number(e.target.value))}>
              {[1, 2, 3, 4, 5, 6].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <textarea className="wf-text" rows={2} placeholder="Optional wish, for example: one with a question, one with a number" value={wish} onChange={(e) => setWish(e.target.value)} />
          <DestPicker />
          <button className="cover-ai-btn" onClick={() => void suggest()} title="Claude writes other titles of about the same length, from what is said in the video">
            Write the titles with Claude
          </button>
          {last ? <RequestStatus r={last} /> : null}
          <button className="cover-ai-btn" style={{marginTop: 14}} disabled={busy || !toMake} onClick={() => void make()}>
            {busy ? 'Making the copies…' : `Make the ${toMake || ''} ${toMake === 1 ? 'copy' : 'copies'}`.replace('  ', ' ')}
          </button>
          {msg ? <p className="note">{msg}</p> : null}
          <p className="note">The cover picture is not changed: if your cover shows the title, make a new cover in each copy.</p>
        </>
      )}
    </div>
  );
};
