import React, {useEffect, useRef, useState} from 'react';
import {openLibraryFor} from './LibraryPanel';
import {api, edit, get, openProject, refreshMedia, save, set, setViewGuard, useStore} from './store';
import {act, CopyText, DestPicker, getDest, projectPrompt, Learned, ProjectPrompt, reloadRequests, routeB, statusLabel, useClaudeProjects, useDest, useRequests, WorkingBar, type AskRequest, type Dest} from './AskClaude';
import {captionLooks, upload} from './Library';
import {usePresets} from './presets';
import {Info} from './ui';
import {getChoices, useChoices} from './prefs';
import {freeToolIds, paidTools, providerOptions, useTools} from './tools';

// The steps before editing: "1 Plan" (what the video is, the clips, the
// animations they wants), "2 Storyboard" (Claude's proposal, their changes, then "Start video montage"),
// "3 Build" (the editor, where the first montage lands). Plan: projects/<name>/plan.json;
// storyboard: projects/<name>/storyboard.md, written by Claude (editor/server/requests.ts).
type Plan = {
  format: 'instagram' | 'tiktok' | 'youtube' | 'original';
  footageFolder: string;
  // Several media folders for one video; footageFolder stays the first one for older code.
  footageFolders?: string[];
  footage: string[];
  graphics: string;
  instructions: string;
  wants?: string[];
  providers?: Record<string, string[]>;
  captionStyle?: string;
  transcribe?: 'mac' | 'cloud';
  layout?: 'full' | 'horizontal';
  // the user the storyboard starts from what is already in the Build tab.
  fromBuild?: boolean;
};

// What is already in the Build tab, in a few words ("3 video clips, 40 captions, 6 other pieces"); '' when it is empty.
const buildSummary = (tl: {tracks: {kind: string; items: unknown[]}[]} | null): string => {
  if (!tl) return '';
  const n = (k: string) => tl.tracks.filter((t) => t.kind === k).reduce((s, t) => s + t.items.length, 0);
  const clips = n('video');
  const caps = n('captions');
  const other = n('graphics') + n('audio');
  const part = (c: number, one: string, many: string) => (c ? `${c} ${c === 1 ? one : many}` : '');
  return [part(clips, 'video clip', 'video clips'), part(caps, 'caption', 'captions'), part(other, 'other piece (text, animation, sound…)', 'other pieces (text, animations, sounds…)')].filter(Boolean).join(', ');
};
// Set by the Storyboard tab's "Make a storyboard from what is already in Build" button: the Plan tab scrolls to the tick and lights it.
let focusFromBuild = false;

// Caption style for this video: their default from the preferences, a ready-made look, or one of them
// saved text styles. Shown in Plan and in Storyboard; the same value (plan.json captionStyle).
export const CaptionStylePicker: React.FC<{value?: string; onChange: (v: string) => void}> = ({value, onChange}) => {
  const presets = usePresets();
  const favs = useChoices().captionFavourites ?? [];
  return (
    <select className="cap-style-pick" value={value ?? 'preferences'} onChange={(e) => onChange(e.target.value)}>
      <option value="preferences">Your caption style (from your preferences)</option>
      <optgroup label="Ready-made looks">
        {captionLooks.map((c) => (
          <option key={c.label} value={c.label}>
            {c.label}
          </option>
        ))}
      </optgroup>
      {favs.length ? (
        <optgroup label="Your favourite caption styles">
          {favs.map((f) => (
            <option key={f.id} value={`Favourite caption style: ${f.name}`}>
              {f.name}
            </option>
          ))}
        </optgroup>
      ) : null}
      {presets.textStyles.length ? (
        <optgroup label="My text styles">
          {presets.textStyles.map((p) => (
            <option key={p.id} value={`My text style: ${p.name}`}>
              {p.name}
            </option>
          ))}
        </optgroup>
      ) : null}
    </select>
  );
};

// Where the clips are transcribed: on the Mac (needs the speech-to-text tool) or in the cloud.
const TranscribePicker: React.FC<{value?: 'mac' | 'cloud'; onChange: (v: 'mac' | 'cloud') => void}> = ({value, onChange}) => {
  const name = useStore((s) => s.name);
  const [mac, setMac] = useState<boolean | null>(null);
  useEffect(() => {
    api<{mac: boolean}>('/api/transcribe/check').then((j) => setMac(j.mac), () => setMac(false));
  }, []);
  // Public copy without Claude Projects (2026-11-26): no cloud choice, the clips are transcribed on this computer.
  const projects = useClaudeProjects();
  if (!projects)
    return (
      <p className="note">
        Claude transcribes your clips on this computer, free.{' '}
        {mac === null ? '' : mac ? '✓ The speech-to-text tool is set up.' : '✗ The speech-to-text tool is not set up yet (about 1 GB). Ask Claude to set it up; it asks you before installing anything.'}
      </p>
    );
  const v = value ?? 'cloud';
  return (
    <>
      <div className="seg wide">
        <button className={v === 'cloud' ? 'on' : ''} onClick={() => onChange('cloud')}>
          In the cloud (with my Claude Project)
        </button>
        <button className={v === 'mac' ? 'on' : ''} onClick={() => onChange('mac')}>
          On my Mac
        </button>
      </div>
      <p className="note">
        {v === 'cloud'
          ? 'Claude transcribes your clips in the cloud, in a chat of your Claude Project. Free, nothing to install.'
          : mac
            ? '✓ The speech-to-text tool is set up on this Mac.'
            : '✗ The speech-to-text tool is not set up on this Mac yet (about 1 GB). Ask Claude to set it up; it asks you before installing anything. Until then, use the cloud.'}
        {v === 'cloud' ? (
          <Info>
            <b>How it works:</b> send the storyboard with “Claude in a Project chat”. Then start a chat in your Claude Project and paste this prompt: Claude copies your clips to the cloud, transcribes them and writes the storyboard.
            <CopyText text={projectPrompt(name)} />
            First time? 0 Setup › Claude in a Project chat shows how to make the project.
          </Info>
        ) : null}
      </p>
    </>
  );
};

export const ViewTabs: React.FC = () => {
  const view = useStore((s) => s.view);
  const name = useStore((s) => s.name);
  const tabs = [
    ['setup', '0  Setup'],
    ['plan', '1  Plan'],
    ['storyboard', '2  Storyboard'],
    ['edit', '3  Build'],
  ] as const;
  return (
    <div className="view-tabs">
      {tabs.map(([k, l]) => (
        <button key={k} className={view === k ? 'on' : ''} disabled={!name && k !== 'setup'} onClick={() => set({view: k})}>
          {l}
        </button>
      ))}
    </div>
  );
};

// The raw clips folder. A path pasted from Terminal
// ("Mobile\\ Documents") is cleaned, then the editor checks that the folder exists and counts the videos.
// The full, clean path is what Claude reads in plan.json.
// "3 videos, 12 pictures", "12 pictures" or "0 videos" when the folder has neither.
const folderCount = (v: number, p: number): string => {
  const vs = `${v} video${v === 1 ? '' : 's'}`;
  const ps = `${p} picture${p === 1 ? '' : 's'}`;
  return v && p ? `${vs}, ${ps}` : p ? ps : vs;
};
const FolderInput: React.FC<{value: string; onChange: (v: string) => void}> = ({value, onChange}) => {
  const [check, setCheck] = useState<{ok: boolean; full: string; videos?: string[]; pictures?: string[]; error?: string} | null>(null);
  useEffect(() => {
    if (!value.trim()) return setCheck(null);
    const t = setTimeout(async () => {
      const r = await api<{ok: boolean; clean: string; full: string; videos?: string[]; pictures?: string[]; error?: string}>('/api/folder/check', {method: 'POST', body: JSON.stringify({path: value})});
      setCheck(r);
      if (r.ok && r.full !== value) onChange(r.full);
    }, 600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <>
      <input className="wf-input" placeholder="For example: Movies/My new video" value={value} onChange={(e) => onChange(e.target.value)} />
      {check ? (
        <p className="note">
          {check.ok
            ? `✓ Folder found: ${folderCount(check.videos?.length ?? 0, check.pictures?.length ?? 0)} inside.`
            : check.error
              ? `✗ ${check.error}`
              : '✗ Folder not found. Tip: in Finder, right-click the folder, hold Option, choose "Copy … as Pathname", and paste it here.'}
        </p>
      ) : null}
    </>
  );
};

// The kinds of things they can ask for in the Plan tab, in the library's categories.
const wantOptions: [string, string][] = [
  ['Text: titles and pop words', 'Big titles, pop words, handwritten notes, pills'],
  ['Captions', 'Your caption style from Settings'],
  ['Transitions', 'How clips and items come in and go out'],
  ['Zooms', 'Slow zooms and zoom cuts on your face'],
  ['Effects', 'Effects on top of the video (glitch, grain...)'],
  ['Filters', 'Colour looks on your footage'],
  ['Lights', 'Added coloured light'],
  ['AI graphics animations', 'Cards, phones, charts, arrows beside you'],
  ['AI video animations', 'Full-screen animations (portal, paper cut, split screen...)'],
  ['Sound FX', 'Soft sounds on movements'],
  ['Music', 'Very low background music (only when you want it)'],
  ['Generated pictures', 'Pictures made with AI (the tool is chosen below; a price is always asked first)'],
  ['Generated videos', 'Video clips made with AI (the tool is chosen below; a price is always asked first)'],
];
// Everything is ticked for a new video; they unticks what they does not want.
const defaultWants = wantOptions.map(([k]) => k);
const wantsOf = (p: Plan) => (p.wants ?? defaultWants).map((w) => (w === 'Generated pictures (paid)' ? 'Generated pictures' : w));

// Who can make the generated media: tick boxes with every possible tool, Claude included. In a
// video only the ticked tools are used; the preferred tool (Settings › Your personal preferences) only sets which ticked one
// comes first. The lists come from src/tools.ts: the free tools plus the paid ones in the editor's data (tools.json and
// the tools added in Setup), updated in every picker as soon as a tool is added or removed.
export {providerOptions} from './tools';
// One dropdown per kind of media with a tick box for each tool (the user "a dropdown for each category
// where you can tick and untick"). Closes when they clicks elsewhere.
const ToolDropdown: React.FC<{tools: [string, string][]; ticked: string[]; onChange: (list: string[]) => void}> = ({tools, ticked, onChange}) => {
  const [open, setOpen] = useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);
  const names = tools.filter(([v]) => ticked.includes(v)).map(([, l]) => l.replace(/\s*\(.*\)$/, ''));
  return (
    <div className="tool-dd" ref={ref}>
      <button className="tool-dd-btn" onClick={() => setOpen(!open)}>
        <span className="tool-dd-sum">{names.length === tools.length && tools.length > 1 ? `All ${tools.length} tools` : names.length ? names.join(', ') : 'None: not made in this video'}</span>
        <span className="tool-dd-arrow">▾</span>
      </button>
      {open ? (
        <div className="tool-dd-menu">
          {tools.map(([v, l]) => (
            <label key={v}>
              <input type="checkbox" checked={ticked.includes(v)} onChange={(e) => onChange(e.target.checked ? [...ticked, v] : ticked.filter((x) => x !== v))} />
              {l}
            </label>
          ))}
        </div>
      ) : null}
    </div>
  );
};

// Their personal preferences (Settings), shared with the rest of the page: src/prefs.ts.
export {setChoices, useChoices, type Choices} from './prefs';
// Free tools, and the ones already in the person's folders: the default for a new video.
const freeTools = freeToolIds;
// The tools ticked for one kind of media in this video. Nothing saved yet = the default of their personal preferences: the free
// ones (default) or all of them. (Older plans kept one tool name.)
const tickedTools = (p: Plan, k: string): string[] => {
  const v = p.providers?.[k] as unknown;
  if (Array.isArray(v)) return v as string[];
  if (typeof v === 'string' && v !== 'rules') return [v];
  const all = providerOptions[k].tools.map(([t]) => t);
  return getChoices().toolsDefault === 'all' ? all : all.filter((t) => freeTools.includes(t));
};

// The pop-up before Claude works: where Claude works, and for a
// montage what to build. The last choice of place is remembered.
// the user separate ticks, every part of the storyboard in exactly one of them.
const montageParts: [string, string, string][] = [
  ['cut', 'Cutting', 'Your clips cut as in the storyboard'],
  ['captions', 'Captions', 'What you say, in your caption style'],
  ['text', 'Text', 'Titles, pop words and other on-screen text'],
  ['animations', 'Animations', 'Graphics, full-screen animations, generated pictures or videos, transitions'],
  ['zooms', 'Look of the footage', 'Zooms, video effects, filters, lights'],
  ['sound', 'Sound', 'Sound effects and music'],
];
const allParts = montageParts.map(([k]) => k);
type Choice = {dest: Dest; parts: string[]};
// the user says up front when this video allows paid tools; Claude then asks to approve the price in a pop-up before spending.
const PaidNote: React.FC = () => {
  const [plan] = usePlan();
  useTools();
  const free = new Set(freeToolIds);
  // A tool removed in Setup can still be ticked in an older plan: only tools the editor still knows are named (2026-11-26).
  const paid = [...new Set(Object.entries(plan?.providers ?? {}).flatMap(([k, list]) => list.filter((t) => !free.has(t)).flatMap((t) => providerOptions[k]?.tools.find(([id]) => id === t)?.[1] ?? [])))];
  if (!paid.length) return null;
  return <p className="note">Paid tools ticked for this video: {paid.join(', ')}. Nothing is spent until you approve the total price in a pop-up.</p>;
};

// check: says why there is nothing to send (shown in the pop-up instead of sending), or null.
const SendChoice: React.FC<{title: string; withParts?: boolean; cutRequired?: boolean; note?: string; okLabel: string; check?: (c: Choice) => string | null; onOk: (c: Choice) => void; onClose: () => void}> = ({title, withParts, cutRequired, note, okLabel, check, onOk, onClose}) => {
  const [dest, setDest] = useDest();
  const projects = useClaudeProjects();
  const [parts, setParts] = useState<string[]>(allParts);
  const [nothing, setNothing] = useState<string | null>(null);
  const opt = (on: boolean, pick: () => void, head: string, sub: string) => (
    <button className={`choice${on ? ' on' : ''}`} onClick={pick}>
      <b>{head}</b>
      <span>{sub}</span>
    </button>
  );
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal send-choice" onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose}>
          ×
        </button>
        <h2>{title}</h2>
        {note ? <p className="note">{note}</p> : null}
        {withParts ? (
          <>
            <h4>What should Claude build? <Info>Untick what you want to leave for later. Add it afterwards with “Update the video montage”.{cutRequired ? ' A new montage always includes the cutting, because everything else sits on your clips.' : ''}</Info></h4>
            <div className="part-ticks">
              {montageParts.map(([k, head, sub]) => (
                <label key={k} className={cutRequired && k === 'cut' ? 'locked' : ''}>
                  <input
                    type="checkbox"
                    checked={parts.includes(k)}
                    disabled={cutRequired && k === 'cut'}
                    onChange={(e) => {
                      setNothing(null);
                      setParts(allParts.filter((p) => (p === k ? e.target.checked : parts.includes(p))));
                    }}
                  />
                  <span>
                    <b>{head}</b> {sub}
                  </span>
                </label>
              ))}
            </div>
          </>
        ) : null}
        <PaidNote />
        <h4>Where should Claude do it?</h4>
        <div className="choices">
          {opt(dest === 'mac', () => setDest('mac'), 'Claude Code on my Mac', 'Claude does it by itself, you follow it here')}
          {projects
            ? opt(dest === 'project', () => setDest('project'), 'Claude in my Project chat', 'It waits here; then say “do my requests” in your Claude Project chat')
            : opt(dest === 'project', () => setDest('project'), 'Claude Code Desktop', 'It waits here; then say “do my requests” in the Code tab of the Claude desktop app')}
        </div>
        {nothing ? <p className="send-nothing">{nothing}</p> : null}
        <div className="sb-row-edit-btns">
          <button
            className="big-btn"
            disabled={withParts && !parts.length}
            onClick={() => {
              const why = check?.({dest, parts}) ?? null;
              if (why) setNothing(why);
              else onOk({dest, parts});
            }}
          >
            {okLabel}
          </button>
          <button onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
};

const usePlan = () => {
  const name = useStore((s) => s.name);
  const [plan, setPlan] = useState<Plan | null>(null);
  useEffect(() => {
    if (name) api<Plan>(`/api/plan?name=${encodeURIComponent(name)}`).then(setPlan);
  }, [name]);
  // Saved a moment after each change.
  useEffect(() => {
    if (!plan || !name) return;
    const t = setTimeout(() => void api(`/api/plan?name=${encodeURIComponent(name)}`, {method: 'PUT', body: JSON.stringify(plan)}), 500);
    return () => clearTimeout(t);
  }, [plan, name]);
  return [plan, setPlan] as const;
};

const sendRequest = async (kind: 'storyboard' | 'montage', description: string, o: {dest?: Dest; parts?: string[]; update?: boolean} = {}) => {
  const r = await api<AskRequest>('/api/requests', {
    method: 'POST',
    body: JSON.stringify({name: get().name, kind, description, mode: (o.dest ?? getDest()) === 'project' ? 'manual' : 'auto', start: 0, end: 0, parts: o.parts, update: o.update}),
  });
  await reloadRequests();
  return r;
};

// The title of a request's status card. Every kind has its own (the user the brand kit card said
// "Storyboard"); a kind added later shows a neutral "Claude request", never another job's name.
const requestTitles: Record<string, string> = {
  storyboard: 'Storyboard',
  montage: 'Video montage',
  background: 'AI background',
  cover: 'Picture Cover with AI',
  toolscript: 'Script for a paid tool',
  postcaption: 'Video Caption',
  question: 'Your question',
  brandkit: 'Brand kit: filling your preferences',
  graphic: 'Graphic animation',
  video: 'Video animation',
  change: 'Change to an animation',
  other: 'Other video change',
  batch: 'Several requests together',
};
const requestTitle = (r: AskRequest): string =>
  r.kind === 'montage' && r.update ? 'Update the video montage' : requestTitles[r.kind] ?? 'Claude request';

// The last storyboard or montage request, with its status, and the prompt to paste in a Claude chat
// when Claude Code could not run on them Mac.
export const RequestStatus: React.FC<{r: AskRequest | undefined}> = ({r}) => {
  const name = useStore((s) => s.name);
  const [prompt, setPrompt] = useState('');
  const [copied, setCopied] = useState(false);
  const b = routeB(useClaudeProjects());
  const stuck = r && (r.status === 'waiting' || r.status === 'failed');
  useEffect(() => {
    setPrompt('');
    if (stuck && name) api<{text: string}>(`/api/requests/prompt?name=${encodeURIComponent(name)}&id=${r.id}`).then((j) => setPrompt(j.text));
  }, [r?.id, stuck, name]);
  if (!r) return null;
  return (
    <div className={`req req-${r.status}`}>
      <div className="req-head">
        <b>{requestTitle(r)}</b>
        <span className="grow" />
        <span className={`req-status s-${r.status}`}>
          {statusLabel[r.status]}
          {r.status === 'done' && r.result ? <Info>{r.result}</Info> : null}
        </span>
      </div>
      {r.status === 'working' || r.status === 'queued' ? (
        <>
          <WorkingBar since={r.created} label={r.status === 'queued' ? 'Waiting its turn…' : 'Claude is working on your Mac…'} />
          <p className="note">This can take several minutes; you can keep using the editor meanwhile.</p>
        </>
      ) : null}
      {/* Done: Claude's message is in the ⓘ next to "Done"; other states keep it visible. */}
      {r.result && r.status !== 'done' ? <div className="req-result">{r.result}</div> : null}
      <Learned r={r} />
      {stuck ? (
        <div className="req-paste">
          <p>{r.mode === 'manual' && !r.result ? `Waiting for ${b.where}. Paste this there:` : `Claude could not do this on your Mac. Paste this in ${b.where}:`}</p>
          <ProjectPrompt />
          <p className="note">Or, for any other Claude chat, copy the full prompt:</p>
          <textarea readOnly rows={6} value={prompt} onFocus={(e) => e.target.select()} />
          <div className="req-btns">
            <button
              className="big-btn"
              onClick={() => {
                void navigator.clipboard.writeText(prompt);
                setCopied(true);
              }}
            >
              {copied ? 'Copied ✓' : 'Copy the full prompt'}
            </button>
            <button onClick={() => act(r.id, 'retry')}>Try again on my Mac</button>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export const PlanPage: React.FC = () => {
  const [plan, setPlan] = usePlan();
  useChoices();
  useTools();
  const media = useStore((s) => s.media);
  const requests = useRequests();
  const [uploading, setUploading] = useState('');
  const [asking, setAsking] = useState(false);
  // The folder line whose Finder window is open (Plan > Your clips).
  const [picking, setPicking] = useState<number | null>(null);
  const inBuild = buildSummary(useStore((s) => s.timeline));
  const fromBuildRef = useRef<HTMLElement>(null);
  const [lit, setLit] = useState(false);
  // Coming from the Storyboard tab's button: show the tick, already ticked, and light it for a moment.
  useEffect(() => {
    if (!plan || !focusFromBuild) return;
    focusFromBuild = false;
    fromBuildRef.current?.scrollIntoView({behavior: 'smooth', block: 'center'});
    setLit(true);
    const t = setTimeout(() => setLit(false), 2500);
    return () => clearTimeout(t);
  }, [plan !== null]);
  if (!plan) return <div className="wf-page">Loading…</div>;
  const up = (patch: Partial<Plan>) => setPlan({...plan, ...patch});
  const folders = plan.footageFolders?.length ? plan.footageFolders : [plan.footageFolder];
  const setFolders = (list: string[]) => up({footageFolders: list, footageFolder: list.find((f) => f.trim()) ?? ''});
  // Videos, and the pictures added as clips for this video (a montage of pictures only, the user).
  const clips = media.filter((m) => m.kind === 'video' || (m.kind === 'image' && plan.footage.includes(m.src)));
  const last = [...requests].reverse().find((r) => r.kind === 'storyboard');
  const addClips = async (files: FileList) => {
    const added: string[] = [];
    for (const f of Array.from(files)) {
      setUploading(f.name);
      try {
        const m = await upload(f, () => undefined);
        added.push(m.src);
      } catch (e) {
        alert(`Could not add ${f.name}: ${String(e)}`);
      }
    }
    setUploading('');
    await refreshMedia();
    up({footage: [...plan.footage, ...added]});
  };
  return (
    <div className="wf-page">
      <h2>1. Plan your video <Info>Tell Claude what this video is. Claude then proposes a storyboard (tab 2), and after your OK makes the first montage in tab 3, Build.</Info></h2>

      {inBuild || plan.fromBuild ? (
        <section ref={fromBuildRef} className={`wf-card wf-from-build${plan.fromBuild ? ' on' : ''}${lit ? ' lit' : ''}`}>
          <label className="wf-from-build-tick">
            <input type="checkbox" checked={!!plan.fromBuild} onChange={(e) => up({fromBuild: e.target.checked})} />
            <span>
              <b>Start from what is already in the Build tab</b>
              <span className="note">{inBuild ? ` Build has ${inBuild}.` : ' The Build tab is empty right now.'}</span>
            </span>
            <Info>Claude writes the storyboard from the video you already have in Build: your cuts, captions, texts, animations and sounds stay, scene by scene. Anything new that Claude suggests (from your ticks and instructions below) is marked “New:” so you see what would change. When you then press “Start video montage”, Claude builds on your video instead of starting it again.</Info>
          </label>
        </section>
      ) : null}

      <section className="wf-card">
        <h3>
          Format <Info>Instagram and TikTok: tall, 1080 × 1920, captions kept above that app’s buttons. You can still export for the other app later. YouTube: horizontal, 1920 × 1080. You can change the format later; your edits stay, and you may want to move things by hand.</Info>
        </h3>
        <div className="seg wide">
          {(
            [
              ['instagram', 'Instagram Reel'],
              ['tiktok', 'TikTok'],
              ['youtube', 'YouTube (horizontal)'],
              ['original', 'Original video size'],
            ] as const
          ).map(([k, l]) => (
            <button
              key={k}
              className={plan.format === k ? 'on' : ''}
              onClick={() => {
                up({format: k});
                if (k !== 'original') set({platform: k});
                // The video itself changes shape; nothing on the timeline is removed.
                const size = k === 'youtube' ? {width: 1920, height: 1080} : {width: 1080, height: 1920};
                if (get().timeline?.format.width !== size.width)
                  edit((t) => {
                    t.format = {...t.format, ...size};
                  });
              }}
            >
              {l}
            </button>
          ))}
        </div>
        {plan.format === 'youtube' ? null : <>
        <h4 className="wf-sub">
          Main video layout <Info>How your filmed clips fill the vertical video. Horizontal shows a wide clip whole, in a 16:9 band, with a colour or a blurred copy above and below. You can change it per clip in the Build tab (Layout).</Info>
        </h4>
        <div className="seg wide">
          {(
            [
              ['full', 'Full screen (vertical)'],
              ['horizontal', 'Horizontal band'],
            ] as const
          ).map(([k, l]) => (
            <button key={k} className={(plan.layout ?? 'full') === k ? 'on' : ''} onClick={() => up({layout: k})}>
              {l}
            </button>
          ))}
        </div>
        </>}
      </section>

      <section className="wf-card">
        <h3>Your clips</h3>
        <label className="row-label">Folders with your clips and media on your Mac (optional) <Info>Add as many folders as you like (talking heads, screen recordings, pictures, sounds…). Claude can read them all, and Build &gt; Media shows what is inside each one, by subfolder.</Info></label>
        {folders.map((f, i) => (
          <div key={i} className="wf-folder">
            <div className="wf-folder-in">
              <FolderInput value={f} onChange={(v) => setFolders(folders.map((x, j) => (j === i ? v : x)))} />
            </div>
            <button
              className="wf-folder-pick"
              disabled={picking === i}
              title="Opens the Mac's folder window: pick the folder and its full path goes in the box"
              onClick={async () => {
                setPicking(i);
                try {
                  const r = await api<{path?: string; cancelled?: boolean; error?: string}>('/api/folder/choose', {method: 'POST', body: JSON.stringify({start: f})});
                  if (r.path) setFolders(folders.map((x, j) => (j === i ? r.path! : x)));
                  else if (r.error) alert(r.error);
                } finally {
                  setPicking(null);
                }
              }}
            >
              {picking === i ? 'Choose in the window…' : '📁 Choose in Finder…'}
            </button>
            {folders.length > 1 || f ? (
              <button className="wf-folder-del" title="Remove this folder from the video (nothing in it is deleted)" onClick={() => setFolders(folders.filter((_, j) => j !== i))}>
                ×
              </button>
            ) : null}
          </div>
        ))}
        <button className="wf-folder-add" onClick={() => setFolders([...folders, ''])}>
          ＋ Add another folder
        </button>
        <p className="note">Or add the clips here and tick the ones for this video:</p>
        <label className="upload-btn">
          {uploading ? `Adding ${uploading}…` : '+ Add clips'}
          <input type="file" accept="video/*,image/*" multiple hidden onChange={(e) => e.target.files?.length && addClips(e.target.files)} />
        </label>
        <div className="wf-clips">
          {clips.map((m) => (
            <label key={m.src} className={`wf-clip${plan.footage.includes(m.src) ? ' on' : ''}`}>
              <input
                type="checkbox"
                checked={plan.footage.includes(m.src)}
                onChange={(e) => up({footage: e.target.checked ? [...plan.footage, m.src] : plan.footage.filter((x) => x !== m.src)})}
              />
              {m.kind === 'image' ? <img src={`/${m.src}`} alt="" loading="lazy" /> : <video src={`/${m.src}#t=0.5`} muted preload="metadata" />}
              <span>{m.kind === 'image' ? `${m.name} · picture` : `${m.name} · ${Math.round(m.duration)} s`}</span>
            </label>
          ))}
          {!clips.length ? <p className="note">No clips yet.</p> : null}
        </div>
      </section>

      <section className="wf-card">
        <h3>Transcription <Info>Where Claude writes down what you say, word by word (for the cuts and the captions).</Info></h3>
        <TranscribePicker value={plan.transcribe} onChange={(v) => up({transcribe: v})} />
      </section>

      <section className="wf-card">
        <h3>Picture Cover (optional) <Info>The picture shown before the video plays: your own picture, or a moment of the video once it is made. You can also change it later in Build: Export, then “Edit the cover picture”.</Info></h3>
        <PlanCover />
      </section>

      <section className="wf-card">
        <h3>What do you want in this video? <Info>Tick the kinds of things Claude should use. The storyboard picks them from the library (📚 Library) and names each one.</Info></h3>
        <div className="wf-wants">
          {wantOptions.map(([k, hint]) => {
            const on = wantsOf(plan).includes(k);
            return (
              <label key={k} className={`wf-want${on ? ' on' : ''}`} title={hint}>
                <input type="checkbox" checked={on} onChange={(e) => up({wants: e.target.checked ? [...wantsOf(plan), k] : wantsOf(plan).filter((x) => x !== k)})} />
                {k}
              </label>
            );
          })}
        </div>
      </section>

      {wantsOf(plan).includes('Captions') ? (
        <section className="wf-card">
          <h3>Caption style <Info>The look of your captions in this video. You can change it later in the Storyboard tab.</Info></h3>
          <CaptionStylePicker value={plan.captionStyle} onChange={(v) => up({captionStyle: v})} />
        </section>
      ) : null}

      <section className="wf-card">
        <h3>Which tools may make the generated media? <Info>Claude only uses the tools you tick here for this video. Among the ticked ones it starts with your preferred tool (Settings › Your personal preferences); if your preferred tool is not ticked, it is not used. If none of the ticked tools works, Claude tells you. Claude always tells you the price and waits for your OK before a paid run.</Info></h3>
        <div className="wf-tools">
          {Object.entries(providerOptions)
            .filter(([, o]) => !o.want || wantsOf(plan).includes(o.want))
            .map(([k, o]) => (
              <React.Fragment key={k}>
                <span className="wf-tool-label">{o.label}</span>
                <ToolDropdown tools={o.tools} ticked={tickedTools(plan, k)} onChange={(list) => up({providers: {...(plan.providers ?? {}), [k]: list}})} />
              </React.Fragment>
            ))}
        </div>
      </section>

      <section className="wf-card">
        <h3>Your instructions for the storyboard</h3>
        <textarea
          className="wf-text"
          rows={8}
          placeholder="What the video is about, the hook, what to cut, the tone, the length you want, and the animations you would like (for example: a phone screen when I talk about the app, a big number for the price, my logo at the end)…"
          value={[plan.instructions, plan.graphics].filter(Boolean).join('\n\n')}
          onChange={(e) => up({instructions: e.target.value, graphics: ''})}
        />
      </section>

      <div className="wf-actions">
        <button className="big-btn" disabled={!plan.footage.length && !folders.some((f) => f.trim()) && !(plan.fromBuild && inBuild)} onClick={() => setAsking(true)}>
          {plan.fromBuild && inBuild ? 'Make the storyboard from my Build video' : 'Make the storyboard'}
        </button>
        {asking ? (
          <SendChoice
            title="Make the storyboard"
            okLabel="Make the storyboard"
            onClose={() => setAsking(false)}
            onOk={async (c) => {
              setAsking(false);
              const providers = Object.fromEntries(Object.keys(providerOptions).map((k) => [k, tickedTools(plan, k)]));
              await api(`/api/plan?name=${encodeURIComponent(get().name ?? '')}`, {method: 'PUT', body: JSON.stringify({...plan, wants: wantsOf(plan), providers})});
              await sendRequest('storyboard', '', {dest: c.dest});
              set({view: 'storyboard'});
            }}
          />
        ) : null}
        {!plan.footage.length && !folders.some((f) => f.trim()) && !(plan.fromBuild && inBuild) ? <span className="note">Add your clips or their folder first{inBuild ? ', or tick “Start from what is already in the Build tab” at the top' : ''}.</span> : null}
      </div>
      <RequestStatus r={last} />
    </div>
  );
};

// The storyboard is Markdown written by Claude: headings, tables, lists, quotes and **bold** are shown
// formatted. No HTML from the file is ever inserted.
const inline = (t: string): React.ReactNode[] =>
  t.split(/(\*\*[^*]+\*\*)/g).map((part, i) => (part.startsWith('**') && part.endsWith('**') && part.length > 4 ? <b key={i}>{part.slice(2, -2)}</b> : part));
const cells = (line: string) =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
// Fixed column widths by column name, so short columns (number, time, clip) don't wrap and the
// long ones (what they says, animation) share the rest.
const colWidth = (h: string) => {
  const t = h.replace(/\*\*/g, '').trim();
  // the user "What you say" was too wide for its short text; the animation column gets the room.
  if (t === '#') return '40px';
  if (/^time/i.test(t)) return '108px';
  if (/^clip|media/i.test(t)) return '150px';
  if (/what you say/i.test(t)) return '21%';
  if (/^sound/i.test(t)) return '17%';
  return undefined;
};
// rowTool: what goes on a full-width line under each table row (their change box).
type RowTool = (head: string[], row: string[], line: number) => React.ReactNode;
const shortCell = (t: string) => (t.length > 70 ? `${t.slice(0, 67).trim()}…` : t);
// cellExtra: something drawn under a table cell (the scene picture under "Time in the reel").
type CellExtra = (head: string[], row: string[], col: number) => React.ReactNode;
// titleExtra: drawn next to the main title (the "Send all storyline changes" button).
export const Markdown: React.FC<{text: string; rowTool?: RowTool; cellExtra?: CellExtra; titleExtra?: React.ReactNode}> = ({text, rowTool, cellExtra, titleExtra}) => {
  const lines = text.split('\n');
  const out: React.ReactNode[] = [];
  let i = 0;
  let titled = false;
  const title = (node: React.ReactElement) => {
    if (titled || !titleExtra) return node;
    titled = true;
    return (
      <div key={out.length} className="sb-title-row">
        {node}
        {titleExtra}
      </div>
    );
  };
  while (i < lines.length) {
    const l = lines[i];
    if (/^\s*\|/.test(l)) {
      const rows: string[][] = [];
      const at: number[] = []; // line of each row in storyboard.md, so a row edited by hand replaces the right line
      while (i < lines.length && /^\s*\|/.test(lines[i])) {
        if (!/^\s*\|[\s|:-]+\|\s*$/.test(lines[i])) {
          rows.push(cells(lines[i]));
          at.push(i);
        }
        i++;
      }
      const [head, ...body] = rows;
      out.push(
        <div className="sb-table-wrap" key={out.length}>
          <table className="sb-table">
            <colgroup>
              {head.map((h, j) => (
                <col key={j} style={{width: colWidth(h)}} />
              ))}
            </colgroup>
            <thead>
              <tr>{head.map((c, j) => <th key={j}>{inline(c)}</th>)}</tr>
            </thead>
            <tbody>
              {body.map((r, k) => (
                <React.Fragment key={k}>
                  <tr className={rowTool ? 'sb-row has-box' : 'sb-row'}>{r.map((c, j) => (
                      <td key={j}>
                        {inline(c)}
                        {cellExtra?.(head, r, j)}
                      </td>
                    ))}</tr>
                  {rowTool ? (
                    <tr className="sb-edit-row">
                      <td colSpan={head.length}>{rowTool(head, r, at[k + 1])}</td>
                    </tr>
                  ) : null}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }
    if (/^\s*[-*] /.test(l)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*] /.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*] /, ''));
      out.push(
        <ul key={out.length}>
          {items.map((t, j) => (
            <li key={j}>{inline(t)}</li>
          ))}
        </ul>,
      );
      continue;
    }
    const h = l.match(/^(#{1,3}) (.*)/);
    // A note in brackets at the end of the main title ("(approved by the user)") shows as a subtitle.
    const sub = h && h[1].length === 1 ? h[2].match(/^(.*?)\s*\(([^()]+)\)\s*$/) : null;
    if (h && sub) {
      out.push(title(React.createElement('h2', {key: out.length, className: 'sb-h'}, inline(sub[1]))));
      out.push(<p key={out.length} className="sb-subtitle">{inline(sub[2].charAt(0).toUpperCase() + sub[2].slice(1))}</p>);
    } else if (h) out.push(h[1].length === 1 ? title(React.createElement('h2', {key: out.length, className: 'sb-h'}, inline(h[2]))) : React.createElement(`h${h[1].length + 1}`, {key: out.length, className: 'sb-h'}, inline(h[2])));
    else if (l.startsWith('> ')) out.push(<blockquote key={out.length}>{inline(l.slice(2))}</blockquote>);
    else if (l.trim()) out.push(<p key={out.length}>{inline(l)}</p>);
    i++;
  }
  return <>{out}</>;
};

// Their changes to the storyboard: one box under each line of the tables plus
// overall comments. Each change is sent straight away or kept in their list ("list") until "Send all
// together"; sent ones show Claude's progress. Kept in this browser, per project.
type Change = {id: string; key: string; row?: string; text: string; status: 'list' | 'sent'; reqId?: string};
const sentLabel = (r: AskRequest | undefined) =>
  !r ? 'Sent ✓' : r.status === 'done' ? 'Done ✓' : r.status === 'working' ? 'Claude is working on it…' : r.status === 'queued' ? 'Sent, waiting its turn' : 'Not done: see the note at the top';

const ChangeBox: React.FC<{
  items: Change[];
  requests: AskRequest[];
  placeholder: string;
  onList: (text: string) => void;
  onSendNow: (text: string) => void;
  onRemove: (id: string) => void;
  onEdit: (id: string, text: string) => void;
  draftKey: string;
}> = ({items, requests, placeholder, onList, onSendNow, onRemove, onEdit, draftKey}) => {
  // What they typed but did not send yet stays when they changes tab. Kept in this browser.
  const [text, setTextState] = useState(() => {
    try {
      return localStorage.getItem(draftKey) ?? '';
    } catch {
      return '';
    }
  });
  const setText = (v: string) => {
    setTextState(v);
    try {
      if (v) localStorage.setItem(draftKey, v);
      else localStorage.removeItem(draftKey);
    } catch {
      // private window: the draft just lives until the tab changes
    }
  };
  // A change in their list can be edited before it is sent.
  const [editing, setEditing] = useState<{id: string; text: string} | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  return (
    <div className="sb-box">
      {/* The library opens from here; the item picked is written in the box below. */}
      <button className="sb-lib-btn" title="Open the library and add an animation, effect, graphic, sound or style to this request" onClick={() => openLibraryFor(input.current)}>
        📚 Add from library
      </button>
      <div className="sb-box-input">
        <textarea ref={input} rows={1} placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)} />
        {/* Collect it with the others ("Send all storyline changes to Claude" by the title), or send it on its own now. */}
        <button
          disabled={!text.trim()}
          onClick={() => {
            onList(text.trim());
            setText('');
          }}
        >
          ＋ Add change request
        </button>
        <button
          className="big-btn"
          disabled={!text.trim()}
          title="Sends only this change to Claude now"
          onClick={() => {
            onSendNow(text.trim());
            setText('');
          }}
        >
          ✉ Send change request directly
        </button>
      </div>
      {items.map((c) => {
        const r = requests.find((x) => x.id === c.reqId);
        return (
          <div key={c.id} className={`sb-chip ${c.status === 'list' ? 'is-list' : r?.status === 'done' ? 'is-done' : 'is-sent'}`}>
            <span className="sb-chip-state">{c.status === 'list' ? 'In your list' : sentLabel(r)}</span>
            {editing?.id === c.id ? (
              <span className="sb-chip-edit">
                <textarea rows={2} autoFocus value={editing.text} onChange={(e) => setEditing({id: c.id, text: e.target.value})} />
                <button
                  className="big-btn"
                  disabled={!editing.text.trim()}
                  onClick={() => {
                    onEdit(c.id, editing.text.trim());
                    setEditing(null);
                  }}
                >
                  Save
                </button>
                <button onClick={() => setEditing(null)}>Cancel</button>
              </span>
            ) : (
              <span className="sb-chip-text">
                {c.text}
                {r?.status === 'working' ? <WorkingBar since={r.created} label="Claude is changing the storyboard…" /> : null}
              </span>
            )}
            {c.status === 'list' && editing?.id !== c.id ? (
              <button className="sb-chip-x" title="Edit this change" onClick={() => setEditing({id: c.id, text: c.text})}>
                ✎
              </button>
            ) : null}
            {c.status === 'list' || r?.status === 'done' || !r ? (
              <button className="sb-chip-x" title={c.status === 'list' ? 'Remove from your list' : 'Hide'} onClick={() => onRemove(c.id)}>
                ×
              </button>
            ) : null}
          </div>
        );
      })}
    </div>
  );
};

// The "Scenes" table of the storyboard (first table whose first column is "#" and that has a time column).
// Used to add a scene and to move scenes up or down; times are then counted again from the first scene
//.
type Scenes = {head: string[]; headLine: number; rows: {line: number; cells: string[]}[]};
const findScenes = (text: string): Scenes | null => {
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (!/^\s*\|/.test(lines[i])) continue;
    const head = cells(lines[i]);
    const rows: Scenes['rows'] = [];
    let j = i + 1;
    while (j < lines.length && /^\s*\|/.test(lines[j])) {
      if (!/^\s*\|[\s|:-]+\|\s*$/.test(lines[j])) rows.push({line: j, cells: cells(lines[j])});
      j++;
    }
    if (head[0]?.trim() === '#' && head.some((h) => /time/i.test(h))) return {head, headLine: i, rows};
    i = j - 1;
  }
  return null;
};
// "0:03.5" or plain seconds "15.8".
const toSec = (s: string) => {
  const m = s.match(/(\d+):(\d+(?:\.\d+)?)/);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  const p = s.match(/(\d+(?:\.\d+)?)/);
  return p ? Number(p[1]) : NaN;
};
// A small picture of the video where each scene starts (the user "a little vignette of the given start of
// the sequence"), under "Time in the reel". The server takes the frame from their footage at that moment and keeps it.
// Before the video is built, the picture comes from the clip named in the media column ("Video 1, 16.3 to 18.4").
const SceneThumb: React.FC<{name: string; t: number; clip?: string}> = ({name, t, clip}) => {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return <img className="sb-thumb" loading="lazy" alt="" src={`/api/scene-frame?name=${encodeURIComponent(name)}&t=${t.toFixed(2)}${clip ? `&clip=${encodeURIComponent(clip)}` : ''}`} onError={() => setFailed(true)} />;
};

const timeRange = (cell: string): [number, number] | null => {
  const m = cell.match(/(\d+:\d+(?:\.\d+)?)\s*[–-]\s*(\d+:\d+(?:\.\d+)?)/);
  return m ? [toSec(m[1]), toSec(m[2])] : null;
};
const mmss = (s: number) => {
  const r = Math.round(s * 10) / 10;
  const m = Math.floor(r / 60);
  const sec = Math.round((r - m * 60) * 10) / 10;
  return `${m}:${Number.isInteger(sec) ? String(sec).padStart(2, '0') : sec.toFixed(1).padStart(4, '0')}`;
};
const sceneLength = (sc: Scenes, c: string[]) => {
  const r = timeRange(c[sc.head.findIndex((h) => /time/i.test(h))] ?? '');
  return r ? Math.max(0.1, r[1] - r[0]) : 3;
};
// Writes the scenes back in the new order: # numbered again, times counted again from the first scene's start.
const rebuildScenes = (text: string, sc: Scenes, rows: string[][]): string => {
  const ti = sc.head.findIndex((h) => /time/i.test(h));
  let at = (sc.rows[0] && timeRange(sc.rows[0].cells[ti] ?? '')?.[0]) || 0;
  const out = rows.map((c, k) => {
    const d = sceneLength(sc, c);
    const n = sc.head.map((_, j) => (c[j] ?? '').replace(/\|/g, '/'));
    n[0] = String(k + 1);
    n[ti] = `${mmss(at)} – ${mmss(at + d)}`;
    at += d;
    return `| ${n.join(' | ')} |`;
  });
  const lines = text.split('\n');
  if (sc.rows.length) lines.splice(sc.rows[0].line, sc.rows[sc.rows.length - 1].line - sc.rows[0].line + 1, ...out);
  else lines.splice(sc.headLine + 2, 0, ...out);
  return lines.join('\n');
};
type NewScene = {after: number; length: string; say: string; media: string; anim: string; sound: string};

export const StoryboardPage: React.FC = () => {
  const name = useStore((s) => s.name);
  const requests = useRequests();
  const [plan, setPlan] = usePlan();
  const inBuild = buildSummary(useStore((s) => s.timeline));
  const [text, setText] = useState<string | null>(null);
  const [changes, setChanges] = useState<Change[]>([]);
  const storeKey = `dudu-storyboard-changes-${name}`;
  useEffect(() => {
    try {
      setChanges(JSON.parse(localStorage.getItem(storeKey) ?? '[]'));
    } catch {
      setChanges([]);
    }
  }, [storeKey]);
  const save = (next: Change[]) => {
    setChanges(next);
    try {
      localStorage.setItem(storeKey, JSON.stringify(next));
    } catch {
      // private window: the changes just live until reload
    }
  };
  const describe = (c: Change) => (c.row ? `${c.row}: ${c.text}` : `Overall: ${c.text}`);
  // the user anything that goes to Claude first asks where, Claude Code or the Project.
  const [askWhere, setAskWhere] = useState<{title: string; okLabel: string; go: (dest: Dest) => Promise<void>} | null>(null);
  // Changes sent from this page that the video does not have yet: leaving the tab warns first.
  const [sentHere, setSentHere] = useState(false);
  const [leaving, setLeaving] = useState<string | null>(null);
  useEffect(() => {
    setViewGuard(sentHere ? (next) => (setLeaving(next), false) : null);
    return () => setViewGuard(null);
  }, [sentHere]);
  const add = async (key: string, row: string | undefined, t: string, now: boolean) => {
    const c: Change = {id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), key, row, text: t, status: 'list'};
    if (!now) return save([...changes, c]);
    setAskWhere({
      title: 'Send this change to Claude',
      okLabel: 'Send now',
      go: async (dest) => {
        const r = await sendRequest('storyboard', describe(c), {dest});
        save([...changes, {...c, status: 'sent', reqId: r.id}]);
        setSentHere(true);
      },
    });
  };
  const remove = (id: string) => save(changes.filter((c) => c.id !== id));
  const editChange = (id: string, t: string) => save(changes.map((c) => (c.id === id && c.status === 'list' ? {...c, text: t} : c)));
  const inList = changes.filter((c) => c.status === 'list');
  const sendAll = () =>
    setAskWhere({
      title: 'Send all storyline changes to Claude',
      okLabel: 'Send all changes',
      go: async (dest) => {
        const r = await sendRequest('storyboard', inList.map((c, i) => `${i + 1}. ${describe(c)}`).join('\n'), {dest});
        save(changes.map((c) => (c.status === 'list' ? {...c, status: 'sent', reqId: r.id} : c)));
        setSentHere(true);
      },
    });
  const box = (key: string, row: string | undefined, placeholder: string) => (
    <ChangeBox
      items={changes.filter((c) => c.key === key)}
      requests={requests}
      placeholder={placeholder}
      onList={(t) => void add(key, row, t, false)}
      onSendNow={(t) => void add(key, row, t, true)}
      onRemove={remove}
      onEdit={editChange}
      draftKey={`dudu-storyboard-draft-${name}-${key}`}
    />
  );
  // Their own edits: a row, or the whole storyboard as text, edited by hand and saved.
  // The saved storyboard is the source of truth; the old one is kept in the project's versions folder.
  const [editRow, setEditRow] = useState<{line: number; head: string[]; cells: string[]; old: string[]} | null>(null);
  // The box of the row editor they was writing in last, for "📚 Add from library".
  const rowBox = useRef<HTMLTextAreaElement | null>(null);
  const [editAll, setEditAll] = useState<string | null>(null);
  const saveText = async (next: string) => {
    await api(`/api/storyboard?name=${encodeURIComponent(name ?? '')}`, {method: 'PUT', body: JSON.stringify({text: next})});
    setText(next);
  };
  const cleanCell = (c: string) => c.replace(/\|/g, '/').replace(/\s*\n\s*/g, ' ').trim();
  const saveRow = async () => {
    if (!editRow || text === null) return;
    const lines = text.split('\n');
    const now = editRow.cells.map(cleanCell);
    lines[editRow.line] = `| ${now.join(' | ')} |`;
    await saveText(lines.join('\n'));
    setEditRow(null);
    // Captions and video follow with "Update the video montage".
  };
  // Add a scene / move scenes. When the video is already made, they can ask Claude to follow.
  const scenes = text ? findScenes(text) : null;
  const [newScene, setNewScene] = useState<NewScene | null>(null);
  const newSceneAnim = useRef<HTMLTextAreaElement>(null);
  const moveScene = async (line: number, dir: -1 | 1) => {
    if (!scenes || !text) return;
    const i = scenes.rows.findIndex((r) => r.line === line);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= scenes.rows.length) return;
    const rows = scenes.rows.map((r) => r.cells);
    [rows[i], rows[j]] = [rows[j], rows[i]];
    await saveText(rebuildScenes(text, scenes, rows));
  };
  // Delete a scene: asks once in the row ("Delete? Yes / No"), then times are counted again.
  const [deleting, setDeleting] = useState<number | null>(null);
  const deleteScene = async (line: number) => {
    if (!scenes || !text) return;
    const rows = scenes.rows.filter((r) => r.line !== line).map((r) => r.cells);
    setDeleting(null);
    await saveText(rebuildScenes(text, scenes, rows));
  };
  const addScene = async () => {
    if (!scenes || !text || !newScene) return;
    const col = (re: RegExp) => scenes.head.findIndex((h) => re.test(h));
    const c = scenes.head.map(() => '');
    const len = Math.max(0.5, Number(newScene.length.replace(',', '.')) || 3);
    c[col(/time/i)] = `0:00 – ${mmss(len)}`;
    const put = (re: RegExp, v: string) => {
      const k = col(re);
      if (k > 0 && v.trim()) c[k] = v.trim().replace(/\s*\n\s*/g, ' ');
    };
    put(/media|clip/i, newScene.media);
    put(/say/i, newScene.say ? `"${newScene.say.replace(/^"|"$/g, '')}"` : '');
    put(/anim|graphic/i, newScene.anim);
    put(/sound|zoom/i, newScene.sound);
    const rows = scenes.rows.map((r) => r.cells);
    rows.splice(newScene.after + 1, 0, c);
    await saveText(rebuildScenes(text, scenes, rows));
    setNewScene(null);
  };
  // "Add media" on a scene: the file is added to the editor's media and named in the scene's
  // "Uploaded media used" cell; they then says in the scene's box how to use it.
  const [mediaNote, setMediaNote] = useState<{line: number; text: string} | null>(null);
  const addMedia = async (line: number, file: File) => {
    if (!scenes || !text) return;
    setMediaNote({line, text: `Adding ${file.name}…`});
    try {
      const m = await upload(file, () => undefined);
      await refreshMedia();
      const col = scenes.head.findIndex((h) => /media|clip/i.test(h));
      const lines = text.split('\n');
      const c = cells(lines[line]);
      const label = `${m.name} (new ${m.kind === 'video' ? 'video' : m.kind === 'image' ? 'picture' : m.kind})`;
      if (col > 0) c[col] = c[col] ? `${c[col]} + ${label}` : label;
      lines[line] = `| ${c.map((x) => x.replace(/\|/g, '/')).join(' | ')} |`;
      await saveText(lines.join('\n'));
      setMediaNote({line, text: `✓ ${m.name} added to this scene. Now say in the box below how to use it (for example: show it big in a phone when I talk about the app).`});
    } catch (e) {
      setMediaNote({line, text: `Could not add ${file.name}: ${String(e)}`});
    }
  };
  const sceneTools = (line: number) => {
    if (!scenes) return null;
    const i = scenes.rows.findIndex((r) => r.line === line);
    if (i < 0) return null;
    return (
      <>
        <label className={`sb-edit-btn upload-mini${busy || editRow ? ' off' : ''}`} title="Add a picture or video for this scene">
          📎 Add media
          <input type="file" accept="video/*,image/*" hidden disabled={busy || !!editRow} onChange={(e) => e.target.files?.[0] && void addMedia(line, e.target.files[0])} />
        </label>
        <button className="sb-edit-btn" disabled={busy || !!editRow || i === 0} title="Move this scene up (times are counted again)" onClick={() => void moveScene(line, -1)}>
          ↑
        </button>
        <button className="sb-edit-btn" disabled={busy || !!editRow || i === scenes.rows.length - 1} title="Move this scene down (times are counted again)" onClick={() => void moveScene(line, 1)}>
          ↓
        </button>
        <button className="sb-edit-btn" disabled={busy || !!editRow} title="Add a new scene after this one" onClick={() => setNewScene({after: i, length: '3', say: '', media: '', anim: '', sound: ''})}>
          ＋ Scene after
        </button>
        {deleting === line ? (
          <span className="sb-del-ask">
            Delete scene {scenes.rows[i].cells[0]}?
            <button className="sb-edit-btn danger" onClick={() => void deleteScene(line)}>
              Yes, delete
            </button>
            <button className="sb-edit-btn" onClick={() => setDeleting(null)}>
              No
            </button>
          </span>
        ) : (
          <button className="sb-edit-btn" disabled={busy || !!editRow} title="Delete this scene (times are counted again)" onClick={() => setDeleting(line)}>
            🗑 Delete
          </button>
        )}
      </>
    );
  };
  const rowEditor = () =>
    editRow ? (
      <div className="sb-row-edit">
        {editRow.head.map((h, j) => (
          <label key={j} className={j === 0 ? 'narrow' : ''}>
            <span>{h}</span>
            <textarea
              data-col={h}
              onFocus={(e) => (rowBox.current = e.target)}
              rows={j === 0 ? 1 : 3}
              value={editRow.cells[j] ?? ''}
              onChange={(e) => setEditRow({...editRow, cells: editRow.cells.map((c, k) => (k === j ? e.target.value : c))})}
            />
          </label>
        ))}
        <div className="sb-row-edit-btns">
          <button className="big-btn" onClick={() => void saveRow()}>
            Save this row
          </button>
          <button
            className="sb-lib-btn"
            title="Open the library: the item you pick goes in the box you were writing in (or the animations column)"
            onClick={(e) => {
              const boxes = Array.from(e.currentTarget.closest('.sb-row-edit')?.querySelectorAll('textarea') ?? []);
              const pickBox = rowBox.current && boxes.includes(rowBox.current) ? rowBox.current : (boxes.find((b) => /anim|graphic|screen|effect|happens|visual/i.test(b.dataset.col ?? '')) ?? boxes[boxes.length - 1]);
              openLibraryFor(pickBox ?? null);
            }}
          >
            📚 Add from library
          </button>
          <button onClick={() => setEditRow(null)}>Cancel</button>
        </div>
      </div>
    ) : null;
  // Scene picture under the time of each scene, once the video exists (there is footage on the timeline).
  const hasVideo = useStore((st) => !!st.timeline?.tracks.some((tr) => tr.kind === 'video' && tr.items.length));
  const sceneThumb: CellExtra = (head, row, col) => {
    if (!name || !/time/i.test(head[col] ?? '') || head[0]?.trim() !== '#') return null;
    // The start is the first time in the cell ("0:03.0 to 0:05.6", "0:03.0–0:05.6" or "15.8 to 17.9").
    const start = toSec(row[col] ?? '');
    if (hasVideo) return Number.isFinite(start) ? <SceneThumb name={name} t={start} /> : null;
    // No video yet: the first clip of the media column and its start time.
    const mc = head.findIndex((h) => /media|clip|footage/i.test(h));
    const m = mc >= 0 ? (row[mc] ?? '').match(/^\s*([^,;(]+?)\s*,\s*(\d+(?::\d+)?(?:\.\d+)?)/) : null;
    return m ? <SceneThumb name={name} t={toSec(m[2])} clip={m[1]} /> : null;
  };
  const rowTool: RowTool = (head, row, line) =>
    editRow?.line === line ? (
      rowEditor()
    ) : (
      <>
        <div className="sb-row-tools">
          <button className="sb-edit-btn" disabled={busy || !!editRow} title="Change the text of this row yourself. Your version is saved as the storyboard." onClick={() => setEditRow({line, head, cells: [...row], old: [...row]})}>
            ✎ Edit this row myself
          </button>
          {sceneTools(line)}
        </div>
        {mediaNote?.line === line ? <p className="note sb-media-note">{mediaNote.text}</p> : null}
        {/* Only a short label for the row goes to Claude (scene number, time and the start of what they says): Claude reads
            the full row in storyboard.md. Sending the whole row made long lists too long (2026-10-28 bug). */}
        {box(`${head[0]}|${head[1]}#${row[0]}`, `Row ${row[0]} (${head.slice(1, 2).concat(head.slice(3, 4)).map((h) => `${h}: ${shortCell(row[head.indexOf(h)] ?? '')}`).join(' / ')})`, `✎ Write change request to Claude (${head[0] === '#' ? `scene ${row[0]}` : row[0]})…`)}
      </>
    );
  // The storyboard of the last montage (server copy), to light up "Update the video montage" when they differ.
  const [lastMontage, setLastMontage] = useState<string | null>(null);
  const [montageState, setMontageState] = useState<{parts: string[]; captionStyle?: string} | null>(null);
  useEffect(() => {
    if (!name) return;
    const load = () =>
      api<{text: string; lastMontage: string | null; montage: {parts: string[]; captionStyle?: string} | null}>(`/api/storyboard?name=${encodeURIComponent(name)}`).then(
        (j) => {
          setText(j.text);
          setLastMontage(j.lastMontage ?? null);
          setMontageState(j.montage ?? null);
        },
        () => undefined,
      );
    void load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [name]);
  const last = [...requests].reverse().find((r) => r.kind === 'storyboard' || r.kind === 'montage');
  const busy = !!last && (last.status === 'queued' || last.status === 'working');
  // "Start video montage" and "Update the video montage" are at the top and at the bottom of the storyboard; the status and the
  // prompt to copy show next to the button they pressed. Once a montage exists, Start can no longer be
  // pressed and "Update the video montage" turns purple when the storyboard changed or parts are not built yet.
  const [pressed, setPressed] = useState<'top' | 'bottom'>('top');
  const [asking, setAsking] = useState<null | {where: 'top' | 'bottom'; update: boolean}>(null);
  const statusAt = (where: 'top' | 'bottom') => {
    const here = last?.kind === 'montage' ? pressed === where : where === 'top';
    return here ? <RequestStatus r={last} /> : null;
  };
  const made = lastMontage !== null || requests.some((r) => r.kind === 'montage' && r.status === 'done');
  const styleChanged = !!montageState && !!plan && (montageState.captionStyle ?? 'preferences') !== (plan.captionStyle ?? 'preferences');
  const changed = (lastMontage !== null && text !== null && text.trim() !== lastMontage.trim()) || styleChanged;
  const partial = montageState && montageState.parts.length < allParts.length;
  const montageActions = (where: 'top' | 'bottom') => (
    <div className="wf-actions">
      {/* Once the montage is made, it is only updated: Start can no longer be pressed. */}
      <button
        className={made ? 'quiet-btn' : 'big-btn'}
        disabled={busy || made}
        onClick={() => setAsking({where, update: false})}
        title={made ? 'The montage is made: use “Update the video montage” for changes and for the parts not built yet' : undefined}
      >
        🎬 Start video montage
      </button>
      {made ? (
        <button
          className={changed || partial ? 'big-btn' : 'quiet-btn'}
          disabled={busy}
          onClick={() => setAsking({where, update: true})}
          title={changed ? 'The storyboard changed since the last montage: Claude changes the video to match' : 'Choose what Claude should build or update (captions, text, animations…)'}
        >
          ⟳ Update the video montage{changed ? ' •' : ''}
        </button>
      ) : null}
      {made ? (
        <span className="note">
          {changed ? (styleChanged && text?.trim() === lastMontage?.trim() ? 'The caption style changed since the last montage.' : 'The storyboard changed since the last montage.') : 'The video follows this storyboard.'}
          {partial ? ` Built so far: ${montageParts.filter(([k]) => montageState?.parts.includes(k)).map(([, head]) => head.toLowerCase()).join(', ')}.` : ''}
        </span>
      ) : null}
    </div>
  );
  const choice = asking ? (
    <SendChoice
      title={asking.update ? 'Update the video montage' : 'Start the video montage'}
      withParts
      cutRequired={!asking.update}
      note={
        asking.update
          ? `Claude changes the video where the storyboard changed since the last montage, builds the ticked parts that are not built yet, and keeps your own edits.${montageState ? ` Built so far: ${montageParts.filter(([k]) => montageState.parts.includes(k)).map(([, head]) => head.toLowerCase()).join(', ')}.` : ''}`
          : undefined
      }
      okLabel={asking.update ? 'Update the video montage' : 'Start the montage'}
      // Nothing to do: the same storyboard and caption style as the last montage, and every ticked part is already built.
      check={asking.update ? (c) => (!changed && montageState && c.parts.every((p) => montageState.parts.includes(p)) ? 'No new changes or additions have been recorded: the storyboard and caption style are the same as at the last montage, and the parts you ticked are already built. Tick a part that is not built yet, or change the storyboard first.' : null) : undefined}
      onClose={() => setAsking(null)}
      onOk={async (c) => {
        const a = asking;
        setAsking(null);
        setPressed(a.where);
        await sendRequest('montage', '', {dest: c.dest, parts: c.parts, update: a.update});
        setSentHere(false);
      }}
    />
  ) : null;
  return (
    <div className="wf-page wide">
      <h2>2. Storyboard</h2>
      {text ? montageActions('top') : null}
      {text && plan ? (
        <div className="sb-capstyle">
          <span>Caption style</span>
          <CaptionStylePicker value={plan.captionStyle} onChange={(v) => setPlan({...plan, captionStyle: v})} />
          <span className="note">Used at the next montage or “Update the video montage”.</span>
        </div>
      ) : null}
      {choice}
      {leaving ? (
        <div className="modal-bg" onClick={() => setLeaving(null)}>
          <div className="modal send-choice" onClick={(e) => e.stopPropagation()}>
            <h2>Your changes are not in the video yet</h2>
            <p>
              You sent storyline changes to Claude. For them to be in the video, press {made ? '“⟳ Update the video montage”' : '“🎬 Start video montage”'} at the top of the storyboard once Claude has finished changing it.
            </p>
            <div className="sb-row-edit-btns">
              <button className="big-btn" onClick={() => setLeaving(null)}>
                Stay on the storyboard
              </button>
              <button
                onClick={() => {
                  const next = leaving;
                  setLeaving(null);
                  setSentHere(false);
                  setViewGuard(null);
                  set({view: next as never});
                }}
              >
                Leave anyway
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {askWhere ? (
        <SendChoice
          title={askWhere.title}
          okLabel={askWhere.okLabel}
          onClose={() => setAskWhere(null)}
          onOk={(c) => {
            const a = askWhere;
            setAskWhere(null);
            void a.go(c.dest);
          }}
        />
      ) : null}
      {statusAt('top')}
      {text ? (
        <div className="wf-card storyboard">
          <div className="sb-top">
            <span className="sb-howto">
              How to change it{' '}
              <Info>
                Under each line: “✎ Edit this row myself” to change the text yourself (your version is saved as the storyboard), or write a change request to Claude and press “＋ Add change request”. When you have written them all, press
                “Send all storyline changes to Claude” next to the title: Claude gets them all in one go (or send one at once with “Send change request directly”). Then press “Update the video montage” to bring the changes into the video.
              </Info>
            </span>
            {editAll === null ? (
              <div className="sb-top-btns">
                {scenes ? (
                  <button disabled={busy || !!editRow} onClick={() => setNewScene({after: scenes.rows.length - 1, length: '3', say: '', media: '', anim: '', sound: ''})} title="Add a new scene (for example music before you start talking)">
                    ＋ Add a scene
                  </button>
                ) : null}
                <button disabled={busy || !!editRow} onClick={() => setEditAll(text)} title="Edit the whole storyboard as plain text">
                  ✎ Edit everything as text
                </button>
              </div>
            ) : null}
          </div>
          {newScene && scenes ? (
            <div className="modal-bg" onClick={() => setNewScene(null)}>
              <div className="modal sb-new-scene" onClick={(e) => e.stopPropagation()}>
                <button className="close" onClick={() => setNewScene(null)}>
                  ×
                </button>
                <h2>Add a scene</h2>
                <label>
                  <span>Where</span>
                  <select value={newScene.after} onChange={(e) => setNewScene({...newScene, after: Number(e.target.value)})}>
                    <option value={-1}>At the very start</option>
                    {scenes.rows.map((r, k) => (
                      <option key={k} value={k}>
                        After scene {r.cells[0]} ({shortCell(r.cells[scenes.head.findIndex((h) => /say/i.test(h))] ?? '').slice(0, 40)})
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>How long (seconds)</span>
                  <input type="text" inputMode="decimal" value={newScene.length} onChange={(e) => setNewScene({...newScene, length: e.target.value})} />
                </label>
                <label>
                  <span>What you say (leave empty if nobody talks)</span>
                  <textarea rows={2} value={newScene.say} onChange={(e) => setNewScene({...newScene, say: e.target.value})} />
                </label>
                <label>
                  <span>What happens on screen</span>
                  <textarea ref={newSceneAnim} rows={2} placeholder="For example: music only, the title comes in, a phone with my screen recording…" value={newScene.anim} onChange={(e) => setNewScene({...newScene, anim: e.target.value})} />
                  <button className="sb-lib-btn" type="button" onClick={() => openLibraryFor(newSceneAnim.current)}>
                    📚 Add from library
                  </button>
                </label>
                <label>
                  <span>Media used (optional)</span>
                  <input type="text" placeholder="For example: Video 3, Screen recording, Picture of my desk" value={newScene.media} onChange={(e) => setNewScene({...newScene, media: e.target.value})} />
                </label>
                <label>
                  <span>Sound FX or music (optional)</span>
                  <input type="text" placeholder="For example: soft whoosh, my music Jazz 2 very low" value={newScene.sound} onChange={(e) => setNewScene({...newScene, sound: e.target.value})} />
                </label>
                <p className="note">The scenes after it move later and every time is counted again.</p>
                <div className="sb-row-edit-btns">
                  <button className="big-btn" onClick={() => void addScene()}>
                    Add the scene
                  </button>
                  <button onClick={() => setNewScene(null)}>Cancel</button>
                </div>
              </div>
            </div>
          ) : null}
          {editAll !== null ? (
            <div className="sb-all-edit">
              <p className="note">The whole storyboard as plain text. Tables are lines starting with “|”, one cell between each “|”. Saving replaces the storyboard (the old one is kept as a version).</p>
              <textarea value={editAll} onChange={(e) => setEditAll(e.target.value)} rows={24} />
              <div className="sb-row-edit-btns">
                <button
                  className="big-btn"
                  onClick={async () => {
                    await saveText(editAll);
                    setEditAll(null);
                  }}
                >
                  Save the storyboard
                </button>
                <button onClick={() => setEditAll(null)}>Cancel</button>
              </div>
            </div>
          ) : (
            <Markdown
              text={text}
              rowTool={rowTool}
              cellExtra={sceneThumb}
              titleExtra={
                <button
                  className={`sb-send-all ${inList.length ? 'big-btn lit' : 'quiet-btn'}`}
                  disabled={!inList.length}
                  onClick={sendAll}
                  title={inList.length ? 'Sends all your change requests to Claude in one go: Claude rewrites the storyboard' : 'Write a change under a scene or in Overall comments and press “＋ Add change request” first'}
                >
                  ✉ Send all storyline changes to Claude{inList.length ? ` (${inList.length})` : ''}
                </button>
              }
            />
          )}
        </div>
      ) : (
        <>
          <p className="note">{busy ? 'Claude is writing the storyboard…' : 'No storyboard yet. Fill in the plan (tab 1) and send it to Claude.'}</p>
          {/* the user when Build already has a video, one button opens the Plan tab with "Start from what is already in the Build tab" ticked. */}
          {!busy && inBuild && plan ? (
            <div className="sb-from-build">
              <button
                className="big-btn"
                onClick={async () => {
                  const next = {...plan, fromBuild: true};
                  setPlan(next);
                  // Saved right away: the Plan tab reads plan.json when it opens.
                  await api(`/api/plan?name=${encodeURIComponent(name ?? '')}`, {method: 'PUT', body: JSON.stringify(next)});
                  focusFromBuild = true;
                  set({view: 'plan'});
                }}
              >
                🎬 Storyboard what is already in Build
              </button>
              <span className="note">Build has {inBuild}. Opens the Plan tab with “Start from what is already in the Build tab” ticked.</span>
            </div>
          ) : null}
          {/* the user a run that stopped without a storyboard said why only in the request, the tab just said "Done". */}
          {!busy && last?.kind === 'storyboard' && last.result ? (
            <div className="wf-card">
              <h3>Claude's answer</h3>
              <p style={{whiteSpace: 'pre-wrap'}}>{last.result.replace(/^ASK:.*$/m, '').trim()}</p>
            </div>
          ) : null}
        </>
      )}
      {text ? (
        <>
          <section className="wf-card">
            <h3>Overall comments</h3>
            {box('overall', undefined, 'For example: start with the funny part, make the ending shorter…')}
            <div className="sb-sendall">
              <span>{inList.length ? `${inList.length} change request${inList.length > 1 ? 's' : ''} not sent yet: press “Send updates” below.` : 'No change requests waiting.'}</span>
            </div>
            {busy ? <p className="note">Claude is working on an earlier change; new ones wait their turn.</p> : null}
          </section>
          {montageActions('bottom')}
          {statusAt('bottom')}
        </>
      ) : null}
    </div>
  );
};

// Picture Cover with AI: ONE box. Their cover style
// every time (editor/server/requests.ts STYLE_COVER_RECIPE, example public/covers/style/): their photo (remembered),
// the title, a small orange line, the icon topic, more wishes and supporting pictures (add or paste), and who makes it.
// Shown in the Plan tab and in Build's Picture Cover window. A tool with its own cover steps in tools.json ("coverRun",
// button text "coverButton") goes ahead on the click; other paid tools tell the price first; Claude draws it for free.
const remember = (k: string, v?: string) => {
  try {
    if (v === undefined) return localStorage.getItem(k) ?? '';
    localStorage.setItem(k, v);
  } catch {
    /* private window: nothing remembered */
  }
  return '';
};
// Price line per tool: "coverPrice" in the editor's tools data; Claude is free.
const coverPriceOf = (tool: string) => (tool === 'claude' ? 'free, drawn with code (simpler look)' : paidTools().find((t) => t.id === tool)?.coverPrice ?? 'tells you the price first');
// the user no remembered photo from another video. The AI works from the pictures they uploads for THIS cover
// and/or the video's own picture (their cover picture, the frame they chose, or the first frame before the video is made).
// Then the title, the small orange line and the icon. One column that never overflows a narrow panel.
export const CoverAI: React.FC<{name: string; hasImage: boolean}> = ({name}) => {
  useTools();
  const cover = useStore((s) => s.timeline?.cover as {time?: number; image?: string} | undefined);
  const [useVideo, setUseVideo] = useState(true);
  const [title, setTitle] = useState('');
  const [small, setSmall] = useState('');
  const [topic, setTopic] = useState('');
  const [more, setMore] = useState('');
  const [refs, setRefs] = useState<{src: string; name: string}[]>([]);
  const [toolPicked, setTool] = useState(() => remember('dudu-style-cover-tool'));
  // The remembered tool when it is still in the list, else the tool marked coverDefault in the data, else Claude.
  const pictureTools = providerOptions.pictures.tools.map(([v]) => v);
  const tool = pictureTools.includes(toolPicked) ? toolPicked : (paidTools().find((t) => t.coverDefault && pictureTools.includes(t.id))?.id ?? 'claude');
  const [busy, setBusy] = useState('');
  const [sent, setSent] = useState(false);
  const requests = useRequests();
  const last = [...requests].reverse().find((r) => r.kind === 'cover');
  const uploadOne = async (f: File) => {
    const r = await fetch(`/api/upload?filename=${encodeURIComponent(f.name || 'pasted_picture.png')}`, {method: 'POST', body: f});
    return r.ok ? ((await r.json()) as {src: string}).src : '';
  };
  const addRefs = async (files: File[]) => {
    const pics = files.filter((f) => f.type.startsWith('image/'));
    if (!pics.length) return;
    setBusy('refs');
    try {
      const added: {src: string; name: string}[] = [];
      for (const f of pics) {
        const src = await uploadOne(f);
        if (src) added.push({src, name: f.name || 'pasted picture'});
      }
      setRefs((x) => [...x, ...added]);
      void refreshMedia();
    } finally {
      setBusy('');
    }
  };
  // Cmd+V of a picture (a screenshot, a logo) in the "More" box adds it as a supporting picture; text pastes as text.
  const onPaste = (e: React.ClipboardEvent) => {
    const fromItems = Array.from(e.clipboardData.items ?? []).flatMap((i) => (i.kind === 'file' ? [i.getAsFile()] : [])).filter((f): f is File => !!f);
    const files = (fromItems.length ? fromItems : Array.from(e.clipboardData.files ?? [])).filter((f) => f.type.startsWith('image/'));
    if (!files.length) return;
    e.preventDefault();
    e.stopPropagation();
    void addRefs(files);
  };
  const toolName = providerOptions.pictures.tools.find(([v]) => v === tool)?.[1] ?? tool;
  const coverButton = paidTools().find((t) => t.id === tool)?.coverButton ?? '';
  const videoPic = cover?.image
    ? `the current cover picture ${cover.image} (inside public/)`
    : `the frame of the video at ${cover?.time ?? 0.5} s (render it with npx remotion still; if the video has no footage yet, use its first frame)`;
  const videoLabel = cover?.image ? 'Use my current cover picture' : cover?.time !== undefined ? 'Use the video frame I chose' : 'Use the first frame of the video';
  const noPicture = !useVideo && !refs.length;
  const go = async () => {
    remember('dudu-style-cover-tool', tool);
    const price = paidTools().find((t) => t.id === tool)?.coverApproved ?? `${tool} (${toolName})`;
    await api('/api/requests', {
      method: 'POST',
      body: JSON.stringify({
        name,
        kind: 'cover',
        mode: getDest() === 'project' ? 'manual' : 'auto',
        start: 0,
        end: 0,
        description: [
          // the user "do not put pre-saved design in there": only what they types and the pictures they gives.
          `STYLE COVER. NO SAVED STYLE. Tool: ${price}. Tool id: ${tool}.`,
          useVideo ? `Picture of the person: ${videoPic}.` : '',
          refs.length
            ? `Pictures uploaded for this cover (inside public/; look at each one: the person to cut out, or a logo or screenshot to show small): ${refs.map((r) => r.src).join(', ')}.`
            : '',
          `Title, big lines: "${title.trim()}".`,
          `Subtitle: "${small.trim() || '(none)'}".`,
          `Topic of the little icon: ${topic.trim() || 'pick one that fits the title'}.`,
          more.trim() ? `Other requests: ${more.trim()}` : '',
        ]
          .filter(Boolean)
          .join(' '),
      }),
    });
    setSent(true);
    await reloadRequests();
  };
  const field = {width: '100%', minWidth: 0, boxSizing: 'border-box' as const, margin: 0};
  return (
    <div className="wf-card" style={{marginTop: 12, padding: 14, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 10, width: '100%', boxSizing: 'border-box'}}>
      <h3 style={{margin: 0}}>Make my cover with AI</h3>
      <label className="row-label" style={{marginBottom: -4}}>
        1. Pictures for the AI
      </label>
      <label style={{display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer'}}>
        <input type="checkbox" checked={useVideo} onChange={(e) => setUseVideo(e.target.checked)} />
        {videoLabel}
      </label>
      <div className="cover-refs">
        <label className="cover-ref-add" style={{whiteSpace: 'normal'}}>
          {busy === 'refs' ? 'Adding…' : '+ Upload pictures (you, a logo, a screenshot)'}
          <input type="file" accept="image/*" multiple hidden onChange={(e) => void addRefs(Array.from(e.target.files ?? []))} />
        </label>
        {/* the user paste pictures as well as upload them. */}
        <textarea className="wf-text cover-ref-paste" rows={1} placeholder="Or click here and paste pictures (Cmd+V)" value="" onChange={() => undefined} onPaste={onPaste} />
        {refs.map((r) => (
          <span key={r.src} className="cover-ref">
            <img src={`/${r.src}`} alt="" />
            <button className="x" title="Remove" onClick={() => setRefs(refs.filter((x) => x.src !== r.src))}>
              ×
            </button>
          </span>
        ))}
      </div>
      <label className="row-label" style={{marginBottom: -4}}>
        2. Text on the cover
      </label>
      <input style={field} placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
      <input style={field} placeholder="Subtitle (optional)" value={small} onChange={(e) => setSmall(e.target.value)} />
      <input style={field} placeholder="Little icon (optional)" value={topic} onChange={(e) => setTopic(e.target.value)} />
      <textarea
        className="wf-text"
        rows={2}
        style={field}
        placeholder="Other requests (optional). You can paste pictures here too (Cmd+V)."
        value={more}
        onChange={(e) => setMore(e.target.value)}
        onPaste={onPaste}
      />
      <label className="row-label" style={{marginBottom: -4}}>
        3. Made by
      </label>
      <select className="cover-ai-tool" style={field} value={tool} onChange={(e) => setTool(e.target.value)}>
        {providerOptions.pictures.tools.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      <p className="note" style={{margin: 0}}>Price: {coverPriceOf(tool)}. The new picture becomes your cover when it is done.</p>
      <DestPicker />
      <div className="cover-ai-row">
        <button className="cover-ai-btn" style={{whiteSpace: 'normal'}} disabled={noPicture || !title.trim() || !!busy} onClick={() => void go()} title={noPicture ? 'Tick the video picture or upload a picture first' : !title.trim() ? 'Type the title first' : 'Make the cover'}>
          Make my cover{coverButton ? ` (${coverButton})` : ''}
        </button>
      </div>
      {sent && !last ? <p className="note">Sent. Claude is making it.</p> : null}
      {last ? <RequestStatus r={last} /> : null}
    </div>
  );
};

// Plan tab: two ways only, the same as in Build: upload a picture as the cover, or make it with AI.
// Until then the cover is the first frame of the video. ("Edit it myself" removed on their word.)
const PlanCover: React.FC = () => {
  const name = useStore((s) => s.name);
  const image = useStore((s) => (s.timeline?.cover as {image?: string} | undefined)?.image);
  const wide = useStore((s) => (s.timeline ? s.timeline.format.width > s.timeline.format.height : false));
  const [ai, setAi] = useState(false);
  const [busy, setBusy] = useState(false);
  const uploadCover = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    try {
      const r = await fetch(`/api/upload?filename=${encodeURIComponent(f.name || 'cover.png')}`, {method: 'POST', body: f});
      const m = (await r.json()) as {src?: string; error?: string};
      if (!r.ok || !m.src) throw new Error(m.error ?? 'The upload did not work');
      edit((tl) => {
        tl.cover = {...((tl.cover as object) ?? {}), image: m.src};
      });
      void refreshMedia();
    } catch (e) {
      alert(String((e as Error).message));
    }
    setBusy(false);
  };
  const backToFrame = () =>
    edit((tl) => {
      const t = (tl.cover as {time?: number} | undefined)?.time;
      tl.cover = t === undefined ? undefined : {time: t};
    });
  return (
    <>
      {image ? (
        <img className="plan-cover-pic" src={`/${image}`} style={wide ? {width: 280, aspectRatio: '16 / 9'} : undefined} />
      ) : (
        <p className="note" style={{margin: '0 0 8px'}}>
          For now the cover is the first frame of the video. You can pick another moment later in Build.
        </p>
      )}
      <div className="cover-ai-row">
        <label className="upload-btn" style={{cursor: 'pointer'}}>
          {busy ? 'Adding…' : image ? 'Upload another picture' : 'Upload a picture'}
          <input type="file" accept="image/*" hidden onChange={(e) => void uploadCover(e.target.files?.[0])} />
        </label>
        <button className={ai ? 'on' : ''} onClick={() => setAi(!ai)}>
          Make with AI
        </button>
        {image ? <button onClick={backToFrame}>Use the video frame instead</button> : null}
      </div>
      {ai && name ? <CoverAI name={name} hasImage={!!image} /> : null}
    </>
  );
};
