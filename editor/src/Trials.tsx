// Trial versions: "create trial versions where we could auto-generate, or write ourselves,
// different titles at the beginning of the video, to put as different trial reels". The panel finds the opening
// title (the words of the graphics that start in the first seconds), lets their write or ask Claude for other
// versions, and "Make the copies" makes one copy project per trial with only those words changed.
import React, {useState} from 'react';
import {api, edit, useStore} from './store';
import {RequestStatus} from './Workflow';
import {DestPicker, getDest, reloadRequests, useRequests} from './AskClaude';
import type {TL} from './types';

// Simpler: "it should just suggest a simple title and subtitle that basically appears all at once
// in replacement of the existing one. It should also be short and catchy." The old way listed every text of the first
// seconds as a line (mouth timings, spoken caption pills), which made 7 confusing boxes. Now only the title text items
// count: the biggest is the title, the next one the subtitle. Each copy shows the new title and subtitle together, for
// the whole time of the old title, with no letter by letter or word by word build.
export const TITLE_SECONDS = 3;
const SHOW_IN = 0.15; // seconds of the quick fade: the whole title is there at once

type Item = {id: string; start: number; duration: number; type?: string; props: Record<string, unknown>};
type Track = {kind: string; items: Item[]};
const sizeOf = (i: Item) => Number((i.props.style as {size?: number} | undefined)?.size ?? 0);

// Settings saved as text (for example a screen recording's camera moves: {"rec":[1880,1004],...}) are not words on
// screen.
const looksLikeWords = (v: string) => !/^\s*[[{]/.test(v) && !/"\s*:/.test(v) && !/^[\w.-]+\.(png|jpe?g|gif|mp4|mov|webm|json|svg)$/i.test(v.trim());

// The text items of the opening title: plain text graphics that start in the first seconds, biggest first.
const titleItems = (tl: TL): Item[] =>
  (tl.tracks as unknown as Track[])
    .filter((t) => t.kind === 'graphics')
    .flatMap((t) => t.items)
    .filter((i) => i.type === 'text' && i.start < TITLE_SECONDS && typeof i.props.text === 'string' && i.props.text.trim() !== '' && looksLikeWords(i.props.text))
    .sort((a, b) => sizeOf(b) - sizeOf(a) || a.start - b.start);

const oneLine = (s: string) => s.replace(/\s*\n\s*/g, ' ').trim();
export const openingTitle = (tl: TL): {title: string; subtitle: string} => {
  const [t, s] = titleItems(tl);
  return {title: t ? oneLine(String(t.props.text)) : '', subtitle: s ? oneLine(String(s.props.text)) : ''};
};

// A title that was on two lines stays on two lines (it was sized for that): the words are split where the halves are
// closest in length.
const likeOriginal = (next: string, original: string) => {
  const words = next.trim().split(/\s+/);
  if (!original.includes('\n') || next.includes('\n') || words.length < 2) return next.trim();
  let best = 1;
  let gap = Infinity;
  for (let k = 1; k < words.length; k++) {
    const d = Math.abs(words.slice(0, k).join(' ').length - words.slice(k).join(' ').length);
    if (d < gap) [gap, best] = [d, k];
  }
  return `${words.slice(0, best).join(' ')}\n${words.slice(best).join(' ')}`;
};

// A copy of the timeline with the opening title replaced: the new title and subtitle appear together, for the whole
// time of the old title. An empty box keeps the words of the title now (still shown all at once). Other parts of the
// old title (a third text) are taken out; captions, effects and everything else stay as they are.
export const withTrial = (tl: TL, title: string, subtitle: string): TL => {
  const copy = structuredClone(tl);
  const items = titleItems(copy);
  if (!items.length) return copy;
  const start = Math.min(...items.map((i) => i.start));
  const end = Math.max(...items.map((i) => i.start + i.duration));
  const showAll = (i: Item, text: string) => {
    i.props.text = likeOriginal(text || String(i.props.text), String(i.props.text));
    i.start = start;
    i.duration = Math.round((end - start) * 1000) / 1000;
    i.props.animIn = 'fade'; // not 'none': balloon letters then build in by themselves, letter by letter
    i.props.animDuration = SHOW_IN;
  };
  const [main, sub, ...rest] = items;
  showAll(main, title.trim());
  const tracks = copy.tracks as unknown as Track[];
  if (sub) showAll(sub, subtitle.trim());
  else if (subtitle.trim()) {
    // No subtitle yet: one under the title, half its size, plain letters, same colour and font.
    const st = (main.props.style ?? {}) as {size?: number; lineHeight?: number};
    const size = Number(st.size ?? 120);
    const subSize = Math.round(size * 0.5);
    const lines = String(main.props.text).split('\n').length;
    const extra: Item = structuredClone(main);
    extra.id = `${main.id}-sub`;
    extra.props.text = subtitle.trim();
    extra.props.letters = 'plain';
    delete extra.props.lineOne;
    extra.props.style = {...(extra.props.style as object), size: subSize};
    extra.props.y = Number(main.props.y ?? 960) + (size * Number(st.lineHeight ?? 1) * lines) / 2 + subSize * 0.8;
    tracks.find((t) => t.items.includes(main))?.items.push(extra);
  }
  const drop = new Set(rest.map((i) => i.id));
  for (const t of tracks) if (t.kind === 'graphics') t.items = t.items.filter((i) => !drop.has(i.id));
  return copy;
};

// "lines" = a trial made the old way (one text per line); it shows with empty boxes and its copy stays as it is.
type Trial = {id: string; title?: string; subtitle?: string; lines?: string[]; made?: string};
const hasWords = (t: Trial) => !!(t.title?.trim() || t.subtitle?.trim());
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
  const now = openingTitle(tl);
  const isCopy = typeof tl.trialOf === 'string';

  const setTrials = (fn: (list: Trial[]) => Trial[]) =>
    edit((t) => {
      t.trialTitles = fn(((t.trialTitles as Trial[] | undefined) ?? []).map((x) => ({...x})));
    });
  const add = () => setTrials((l) => [...l, {id: newId(), title: '', subtitle: ''}]);
  // Changing a trial that was already made means a new copy next time (the old copy stays as it is).
  const change = (id: string, key: 'title' | 'subtitle', v: string) =>
    setTrials((l) => l.map((x) => (x.id !== id ? x : {id: x.id, title: x.title ?? '', subtitle: x.subtitle ?? '', [key]: v})));
  const remove = (id: string) => setTrials((l) => l.filter((x) => x.id !== id));

  const suggest = async () => {
    await api('/api/requests', {
      method: 'POST',
      body: JSON.stringify({name, kind: 'postcaption', mode: getDest() === 'project' ? 'manual' : 'auto', start: 0, end: 0, description: `TRIAL TITLES. Count: ${count}. Title now: "${now.title}". Subtitle now: "${now.subtitle || '(none)'}". Wish: ${wish.trim() || '(no special wish)'}`}),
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
        if (!hasWords(t)) continue;
        while (names.has(`${name}_trial${n}`)) n++;
        const copyName = `${name}_trial${n}`;
        names.add(copyName);
        const copy = withTrial(tl, t.title ?? '', t.subtitle ?? '');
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

  const toMake = trials.filter((t) => hasWords(t) && !t.made).length;
  const shown: [string, string][] = [
    ['Title', now.title],
    ['Subtitle', now.subtitle || '(none)'],
  ];
  return (
    <div style={{minWidth: 0, maxWidth: '100%', boxSizing: 'border-box', overflowWrap: 'anywhere'}}>
      <h2 style={{marginTop: 24}}>Trial versions</h2>
      {isCopy ? <p className="note">This video is a trial copy of {String(tl.trialOf).replace(/_/g, ' ')}. Make new trials from the original.</p> : null}
      <p className="note">Test other titles at the start of the video as trial reels. Each trial is a short title and a subtitle that replace the title now and appear all at once. Each trial becomes its own copy of the video.</p>
      {!now.title ? (
        <p className="note">No title found in the first {TITLE_SECONDS} seconds. Add a title at the start of the video first.</p>
      ) : (
        <>
          <label className="row-label">The title now</label>
          <div style={{display: 'flex', flexDirection: 'column', gap: 6, padding: 10, borderRadius: 12, background: 'var(--panel2)', border: '1px solid var(--control)', marginBottom: 12, boxSizing: 'border-box'}}>
            {shown.map(([k, l]) => (
              <div key={k} style={{display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0}}>
                <span style={{flex: '0 0 auto', fontSize: 11, opacity: 0.6, width: 56}}>{k}</span>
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
              <input title="Title: short and catchy" placeholder={`Title: ${now.title}`} value={t.title ?? ''} onChange={(e) => change(t.id, 'title', e.target.value)} style={{width: '100%', minWidth: 0, boxSizing: 'border-box', fontWeight: 600}} />
              <input title="Subtitle" placeholder={`Subtitle: ${now.subtitle || 'a few words under the title'}`} value={t.subtitle ?? ''} onChange={(e) => change(t.id, 'subtitle', e.target.value)} style={{width: '100%', minWidth: 0, boxSizing: 'border-box'}} />
            </div>
          ))}
          <button onClick={add}>+ Add a trial I write myself</button>
          <p className="note">An empty box keeps the words of the title now. Keep it short: a few words each.</p>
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
          <button className="cover-ai-btn" onClick={() => void suggest()} title="Claude writes short, catchy titles and subtitles from what is said in the video">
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
