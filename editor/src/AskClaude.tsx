import React, {useEffect, useRef, useState, useSyncExternalStore} from 'react';
import catalog from './catalog.json';
import {api, get, now, seek, useStore, type AskPrefill} from './store';
import {videoAnimEffects} from '../../src/graphics/ReelEffect';
import {find, label} from './ops';
import {fmt} from './ui';

// "Ask Claude": ask for a new or changed AI animation at a moment of the video.
// Automatic requests are done by Claude Code on them Mac (editor/server/requests.ts); manual ones,
// and automatic ones that could not run, wait in the list for the Claude chat ("do my requests").
// the user (2026-10-28): each request can be sent right away, or added to their list and sent with
// the others in one go ("Send all together": one Claude run for all of them).
export type AskRequest = {
  id: string;
  created: string;
  mode: 'auto' | 'manual';
  status: 'queued' | 'working' | 'done' | 'failed' | 'waiting' | 'draft';
  start: number;
  end: number;
  kind: 'graphic' | 'video' | 'change' | 'other' | 'storyboard' | 'montage' | 'background' | 'batch' | 'question' | 'cover' | 'brandkit' | 'postcaption' | 'toolscript';
  parts?: string[];
  update?: boolean;
  learned?: {file: 'preferences' | 'rules'; line: string}[];
  items?: AskRequest[];
  image?: string;
  targetId?: string;
  targetLabel?: string;
  template?: string;
  description: string;
  result?: string;
};

// The list of requests of the open project, refreshed every 3 seconds.
let requests: AskRequest[] = [];
const listeners = new Set<() => void>();
const load = async () => {
  const name = get().name;
  if (!name) return;
  try {
    const next = await api<AskRequest[]>(`/api/requests?name=${encodeURIComponent(name)}`);
    if (JSON.stringify(next) !== JSON.stringify(requests)) {
      requests = next;
      listeners.forEach((l) => l());
    }
  } catch {
    // page server restarting
  }
};
setInterval(load, 3000);
export const reloadRequests = () => load();
export const useRequests = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      void load();
      return () => listeners.delete(l);
    },
    () => requests,
  );
// Where a request goes: "mac" = Claude Code on them Mac does it by itself,
// "project" = it waits in the list for them Claude Project chat ("do my requests"). Remembered in the browser.
export type Dest = 'mac' | 'project';
const destListeners = new Set<() => void>();
export const getDest = (): Dest => {
  try {
    return localStorage.getItem('dudu-send-dest') === 'project' ? 'project' : 'mac';
  } catch {
    return 'mac';
  }
};
export const useDest = () =>
  [
    useSyncExternalStore(
      (l) => {
        destListeners.add(l);
        return () => destListeners.delete(l);
      },
      getDest,
    ),
    (d: Dest) => {
      try {
        localStorage.setItem('dudu-send-dest', d);
      } catch {
        // private window: the choice is not remembered
      }
      destListeners.forEach((l) => l());
    },
  ] as const;
// A bar that keeps moving while Claude works on them Mac, with the minutes since the request was sent
//. Claude Code does not say how far along it is, so the bar shows activity, not a percentage.
export const WorkingBar: React.FC<{since?: string; label?: string}> = ({since, label}) => {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 15000);
    return () => clearInterval(t);
  }, []);
  const min = since ? Math.max(0, Math.floor((Date.now() - new Date(since).getTime()) / 60000)) : null;
  return (
    <div className="working">
      <div className="working-top">
        <span>{label ?? 'Claude is working on it…'}</span>
        {min !== null && !Number.isNaN(min) ? <span className="note">{min < 1 ? 'just started' : `${min} min so far`}</span> : null}
      </div>
      <div className="working-bar">
        <div />
      </div>
    </div>
  );
};

export const DestPicker: React.FC = () => {
  const [dest, setDest] = useDest();
  const b = routeB(useClaudeProjects());
  return (
    <div className="dest">
      <span className="dest-label">Send to</span>
      <div className="seg">
        <button className={dest === 'mac' ? 'on' : ''} onClick={() => setDest('mac')} title="Claude Code on your Mac does it by itself (uses your Claude usage)">
          Claude Code on my Mac
        </button>
        <button className={dest === 'project' ? 'on' : ''} onClick={() => setDest('project')} title={`It waits in the list. Then paste “do my requests” in ${b.where}`}>
          {b.short}
        </button>
      </div>
      {dest === 'project' ? <ProjectPrompt /> : null}
    </div>
  );
};

// The short ready-made prompt for the Claude Project chat (the user "get a short pre-made standard
// prompt"). The Project's Claude reads the waiting requests in the project folder on the Mac (folder access).
// The editor's real folder (public video editor, 2026-11-20): asked once from the page server (GET /api/setup/check,
// "~/..." form), so a copy called dudu-editor, or anywhere else, sends Claude to the right place. Until it is known,
// the texts say "my editor folder".
let editorFolder = '';
// Claude Projects on or off (editor.config.json "claudeProjects", public video editor 2026-11-26: off in the public copy,
// which offers only Claude Code in the Terminal or Claude Code Desktop). Asked with the folder; on until known.
let claudeProjects = true;
const folderListeners = new Set<() => void>();
let folderAsked = false;
const askFolder = () => {
  if (folderAsked) return;
  folderAsked = true;
  void api<{folder?: string; claudeProjects?: boolean}>('/api/setup/check').then(
    (c) => {
      if (c.folder) editorFolder = c.folder;
      claudeProjects = c.claudeProjects !== false;
      folderListeners.forEach((l) => l());
    },
    () => {
      folderAsked = false;
    },
  );
};
export const useEditorFolder = () =>
  useSyncExternalStore(
    (l) => {
      folderListeners.add(l);
      askFolder();
      return () => folderListeners.delete(l);
    },
    () => editorFolder,
  );
export const useClaudeProjects = () =>
  useSyncExternalStore(
    (l) => {
      folderListeners.add(l);
      askFolder();
      return () => folderListeners.delete(l);
    },
    () => claudeProjects,
  );
export const hasClaudeProjects = () => claudeProjects;
// The names of the second way to work ("project" in the code): with or without Claude Projects.
export const routeB = (on = claudeProjects) => ({
  short: on ? 'Claude Project or Code Desktop' : 'Claude Code Desktop',
  long: on ? 'Claude Project or Claude Code Desktop' : 'Claude Code Desktop',
  where: on ? 'your Claude Project chat or Claude Code Desktop' : 'the Code tab of the Claude desktop app',
});
askFolder();
const myFolder = () => {
  askFolder();
  return editorFolder ? `my editor folder ${editorFolder}` : 'my editor folder';
};
export const projectPrompt = (name: string | null) => `Do my Dudu editor requests for the project "${name ?? ''}" (${myFolder()}, projects/${name ?? ''}).`;
// The text to paste once in the Claude Project's instructions.
export const projectInstructions = () => `This project works with my Dudu video editor on my computer, in ${myFolder()}. When I say "Do my Dudu editor requests for the project <name>", open that folder, read README.md, EDITOR_RULES.md, the Change log in CLAUDE.md and the preferences folder first, then do every request waiting in projects/<name>/requests.json, one after the other, and mark each one done. If a storyboard needs transcripts that are missing, transcribe the clips in the cloud with scripts/transcribe_cloud.py. Always tell me the price and wait for my OK before anything paid.`;

// A small text with a Copy button.
export const CopyText: React.FC<{text: string; label?: string}> = ({text, label}) => {
  const [copied, setCopied] = useState(false);
  return (
    <span className="copy-text">
      <code>{text}</code>
      <button
        onClick={() => {
          void navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
      >
        {copied ? 'Copied ✓' : (label ?? 'Copy')}
      </button>
    </span>
  );
};

// How to set up and use a Claude Project, or Claude Code Desktop (the user "would this also apply to
// claude code on desktop?"), with the editor, step by step.
export const ProjectSteps: React.FC<{name?: string | null}> = ({name}) => {
  const folder = useEditorFolder();
  const projects = useClaudeProjects();
  if (!projects)
    return (
      <ol className="setup-steps">
        <li>
          <b>Once:</b> install the Claude desktop app, open its <b>Code</b> tab and choose your <b>editor folder</b>{folder ? <> (<code>{folder}</code>)</> : null} as the folder to work in. No instructions to paste: Claude Code reads the editor’s own notes in that folder by itself.
        </li>
        <li>
          <b>Each time</b> a request waits here: start a session on that folder and paste this short prompt (or just say “do my requests”).
          <CopyText text={projectPrompt(name ?? '<your video project>')} />
        </li>
      </ol>
    );
  return (
  <>
  <h4 style={{margin: '4px 0'}}>In a Claude Project</h4>
  <ol className="setup-steps">
    <li>
      <b>Once:</b> in Claude (claude.ai or the desktop app), open <b>Projects</b> and make a new project, for example “Dudu video editor”.
    </li>
    <li>
      <b>Once:</b> paste this in the project’s <b>instructions</b>:
      <CopyText text={projectInstructions()} />
    </li>
    <li>
      <b>Once:</b> keep the Claude desktop app open on this computer. The first time, Claude asks your OK to open your editor folder{folder ? <> (<code>{folder}</code>)</> : null}: say yes. That is how it reads your clips, plan and preferences.
    </li>
    <li>
      <b>Each time</b> a request waits here: start a chat in that project and paste only this short prompt. Nothing else to share, Claude finds the rest in the folder.
      <CopyText text={projectPrompt(name ?? '<your video project>')} />
    </li>
  </ol>
  <h4 style={{margin: '14px 0 4px'}}>Or in Claude Code Desktop</h4>
  <ol className="setup-steps">
    <li>
      <b>Once:</b> in the Claude desktop app, open the <b>Code</b> tab and choose your <b>editor folder</b>{folder ? <> (<code>{folder}</code>)</> : null} as the folder to work in. No instructions to paste: Claude Code reads the editor’s own notes in that folder by itself.
    </li>
    <li>
      <b>Each time</b> a request waits here: start a session on that folder and paste the same short prompt.
      <CopyText text={projectPrompt(name ?? '<your video project>')} />
    </li>
  </ol>
  </>
  );
};

export const ProjectPrompt: React.FC = () => {
  const name = useStore((s) => s.name);
  useEditorFolder();
  const b = routeB(useClaudeProjects());
  const [copied, setCopied] = useState(false);
  const text = projectPrompt(name);
  return (
    <span className="dest-prompt">
      <span className="note">It waits in Requests. Then paste this in {b.where}:</span>
      <code>{text}</code>
      <button
        onClick={() => {
          void navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
      >
        {copied ? 'Copied ✓' : 'Copy'}
      </button>
    </span>
  );
};

export const act = async (id: string, action: 'retry' | 'delete' | 'undo' | 'manual' | 'done' | 'send' | 'sendAll') => {
  try {
    await api('/api/requests/action', {method: 'POST', body: JSON.stringify({name: get().name, id, action, dest: getDest()})});
  } catch (e) {
    alert(String(e).replace(/^Error: /, ''));
  }
  await load();
};

const kindLabel = {graphic: 'Graphic animation', video: 'Video animation', change: 'Change', other: 'Other video change', storyboard: 'Storyboard', montage: 'First montage', background: 'AI background', batch: 'Several requests together', question: 'Question (Help)', cover: 'Picture Cover with AI', brandkit: 'Brand kit to preferences', postcaption: 'Video Caption', toolscript: 'Script for a paid tool'};
export const statusLabel: Record<AskRequest['status'], string> = {queued: 'Waiting its turn', working: 'Claude is working on it…', done: 'Done', failed: 'Could not do it', get waiting() {
  return claudeProjects ? 'Waiting: paste the prompt in your Project chat or Code Desktop' : 'Waiting: paste the prompt in Claude Code Desktop';
}, draft: 'In your list, not sent yet'};

// Sends every request of their list ("Add to my list") together, in one Claude run.
export const sendAll = () => act('', 'sendAll');

export const chatText = (r: AskRequest): string =>
  r.kind === 'batch'
    ? (r.items ?? []).map((it, i) => `${i + 1}) ${chatText(it)}`).join('\n')
    : `Request ${r.id}: ${kindLabel[r.kind]} from ${fmt(r.start)} to ${fmt(r.end)}${r.targetId ? ` (change "${r.targetLabel}", id ${r.targetId})` : ''}${r.template ? `, starting from template ${r.template}` : ''}: ${r.description || '(no description)'}`;

// What they pastes in a Claude chat when Claude Code on them Mac cannot do the request itself.
export const pastePrompt = (r: AskRequest) =>
  [
    `Please make this edit in my Dudu video editor on my Mac: ${myFolder()}, project file projects/${get().name}/project.json.`,
    'Change only what I ask here and keep every other edit I made as it is.',
    '',
    chatText(r),
  ].join('\n');

type Entry = {id: string; group: string; label: string; type: string; props: {effect?: unknown}};

type AskPic = {id: string; name: string; preview: string; src?: string};

// prefill: a request written by the Build tab when "+" is pressed on an AI transition, AI effect or graphics animation.
export const AskClaudeForm: React.FC<{onClose: () => void; prefill?: AskPrefill | null}> = ({onClose, prefill}) => {
  const s = get();
  const sel = find(s.timeline, s.selected);
  // the user three choices only: Selected element(s) (any kind, all of them when several are selected),
  // Other video change, Cover picture (the cover block in front of 0:00). New animations come from Build's "+".
  const selItems = (() => {
    const ids = s.multi.length > 1 ? s.multi : sel ? [sel.item.id] : [];
    return (s.timeline?.tracks ?? []).flatMap((tr) => tr.items.filter((i) => ids.includes(i.id)).map((i) => ({track: tr, item: i})));
  })();
  const canChange = selItems.length > 0;
  const [cover, setCover] = useState(!prefill && now() < 0);
  const isVideoAnim = (t?: string) => ['reelEffect', 'motionAnim', 'lottie', 'transition'].includes(t ?? '');
  const [kind, setKind] = useState<AskRequest['kind']>(prefill ? prefill.kind : canChange ? 'change' : 'other');
  const selStart = selItems.length ? Math.min(...selItems.map((x) => x.item.start)) : now();
  const selEnd = selItems.length ? Math.max(...selItems.map((x) => x.item.start + x.item.duration)) : now() + 3;
  const [start, setStart] = useState(Math.round((prefill ? prefill.start : canChange ? selStart : Math.max(0, now())) * 10) / 10);
  const [end, setEnd] = useState(Math.round((prefill ? prefill.end : canChange ? selEnd : Math.max(0, now()) + 3) * 10) / 10);
  const [template, setTemplate] = useState(prefill?.template ?? '');
  const [description, setDescription] = useState(prefill?.description ?? '');
  const [busy, setBusy] = useState(false);
  // Example pictures.
  // Pasted (Cmd V), dropped or picked; each is added like any media (public/media, so it also shows in Media) and the
  // request text tells Claude to look at them first. No server change: the paths travel inside their words.
  const [pics, setPics] = useState<AskPic[]>([]);
  const [picErr, setPicErr] = useState('');
  const addPics = (files: File[]) => {
    setPicErr('');
    const imgs = files.filter((f) => f.type.startsWith('image/'));
    if (!imgs.length) return;
    imgs.slice(0, Math.max(0, 6 - pics.length)).forEach((f, i) => {
      const id = `${Date.now()}_${i}`;
      const ext = (f.type.split('/')[1] || 'png').replace('jpeg', 'jpg').replace('svg+xml', 'svg');
      // a pasted screenshot is called "image.png": give it a name they recognises in Media
      const name = !f.name || /^image\.\w+$/i.test(f.name) ? `example_${new Date().toISOString().slice(2, 10).replace(/-/g, '')}_${id.slice(-5)}.${ext}` : f.name;
      setPics((list) => [...list, {id, name, preview: URL.createObjectURL(f)}]);
      void fetch(`/api/upload?filename=${encodeURIComponent(name)}`, {method: 'POST', body: f})
        .then(async (r) => {
          const m = await r.json();
          if (!r.ok || !m.src) throw new Error(m.error || 'upload failed');
          setPics((list) => list.map((x) => (x.id === id ? {...x, src: m.src as string} : x)));
        })
        .catch((e) => {
          setPics((list) => list.filter((x) => x.id !== id));
          setPicErr(`${name} could not be added (${String((e as Error).message)}).`);
        });
    });
    if (pics.length + imgs.length > 6) setPicErr('At most 6 pictures in one request.');
  };
  const picsOf = (dt: DataTransfer | null) => Array.from(dt?.files ?? []).filter((f) => f.type.startsWith('image/'));
  const withPics = (text: string) => {
    const ready = pics.filter((x) => x.src);
    if (!ready.length) return text;
    return `${text.trim()}\n\nExample pictures I pasted (open each one with the Read tool and look at it before you start; they show what I want, so copy their look, layout or idea; do not put them in the video unless I said so): ${ready.map((x) => `public/${x.src}`).join(', ')}`;
  };
  const group = kind === 'video' || (kind === 'change' && isVideoAnim(sel?.item.type)) ? 'effects' : 'graphics';
  // Video animations need their face or body; every other reel effect, motion animation and Lottie file is a graphic.
  const groupOf = (e: Entry) => (e.type === 'reelEffect' ? (videoAnimEffects.has(String(e.props.effect)) ? 'effects' : 'graphics') : e.type === 'motionAnim' || e.type === 'lottie' ? 'graphics' : e.group);
  const templates = (catalog as Entry[]).filter((e) => groupOf(e) === group);
  const [added, setAdded] = useState(0);
  const drafts = useRequests().filter((r) => r.status === 'draft').length;
  const projects = useClaudeProjects();
  const send = async (mode: 'auto' | 'manual' | 'draft') => {
    if (mode === 'auto' && getDest() === 'project') mode = 'manual';
    if (pics.some((x) => !x.src)) {
      setPicErr('A picture is still being added. Try again in a second.');
      return;
    }
    setBusy(true);
    try {
      await api('/api/requests', {
        method: 'POST',
        body: JSON.stringify({
          name: get().name,
          mode,
          kind: cover ? 'other' : kind,
          start: cover ? -1 : start,
          end: cover ? 0 : Math.max(end, start + 0.2),
          template: cover ? '' : template,
          description: withPics(cover ? `[Cover picture] Change the cover block (the layers from -1 to 0 s), not the video: ${description}` : description),
          targetId: !cover && kind === 'change' && selItems.length ? selItems.map((x) => x.item.id).join(',') : undefined,
          targetLabel: !cover && kind === 'change' && selItems.length ? selItems.map((x) => label(x.track, x.item)).join(', ') : undefined,
        }),
      });
      await load();
      if (mode === 'draft') {
        // Stays open so they can add the next one.
        setDescription('');
        setPics([]);
        setAdded((n) => n + 1);
        setBusy(false);
      } else onClose();
    } catch (e) {
      alert(String(e));
      setBusy(false);
    }
  };
  return (
    <div className="ask">
      <h2>✨ Ask Claude</h2>
      <div className="seg wide">
        <button className={!cover && kind === 'change' ? 'on' : ''} disabled={!canChange} onClick={() => (setCover(false), setKind('change'))} title={canChange ? 'Change what is selected on the timeline (all of it when several are selected)' : 'Select one or more things on the timeline first'}>
          Selected element{selItems.length > 1 ? `s (${selItems.length})` : '(s)'}
        </button>
        <button className={!cover && kind !== 'change' ? 'on' : ''} onClick={() => (setCover(false), setKind(kind === 'change' ? 'other' : kind))} title="Anything else: cuts, captions, sounds, zooms, timing, a new animation...">
          Other video change
        </button>
        <button className={cover ? 'on' : ''} onClick={() => setCover(true)} title="The cover block in front of 0:00 (not part of the video)">
          Cover picture
        </button>
      </div>
      {!cover && kind === 'change' && selItems.length ? <p className="note">Changing: {selItems.map((x) => label(x.track, x.item)).join(', ')}</p> : null}
      {cover ? <p className="note">Claude changes the cover block in front of 0:00 (title, picture, background, line around you), never the video.</p> : null}
      {cover ? null : (
        <>
      <div className="row">
        <span className="row-label">From</span>
        <div className="row-ctl">
          <input className="num wide" type="number" step={0.1} value={start} onChange={(e) => setStart(Number(e.target.value))} /> s
          <button onClick={() => setStart(Math.round(now() * 10) / 10)} title="Use the white line">
            ⇤ white line
          </button>
        </div>
      </div>
      <div className="row">
        <span className="row-label">To</span>
        <div className="row-ctl">
          <input className="num wide" type="number" step={0.1} value={end} onChange={(e) => setEnd(Number(e.target.value))} /> s
          <span className="note"> ({Math.max(0, end - start).toFixed(1)} s)</span>
        </div>
      </div>
        </>
      )}
      {!cover && (kind === 'graphic' || kind === 'video') ? (
        <>
      <div className="row">
        <span className="row-label">Template</span>
        <div className="row-ctl">
          <select value={template} onChange={(e) => setTemplate(e.target.value)}>
            <option value="">None: Claude chooses</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
      </div>
        </>
      ) : null}
      <textarea
        className="bigtext"
        rows={4}
        placeholder="What do you want? e.g. “a checklist of the 3 tools I mention, ticking as I say them”, or “make the text bigger and use my handwritten font”"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        onPaste={(e) => {
          const files = picsOf(e.clipboardData);
          if (!files.length) return;
          if (!e.clipboardData.getData('text')) e.preventDefault();
          addPics(files);
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          const files = picsOf(e.dataTransfer);
          if (!files.length) return;
          e.preventDefault();
          addPics(files);
        }}
      />
      <div className="ask-pics">
        {pics.map((x) => (
          <span key={x.id} className={`ask-pic${x.src ? '' : ' wait'}`} title={x.src ? x.name : `Adding ${x.name}…`}>
            <img src={x.preview} alt={x.name} />
            <button className="ask-pic-x" title="Remove this picture from the request" onClick={() => setPics((list) => list.filter((y) => y.id !== x.id))}>
              ×
            </button>
          </span>
        ))}
        {pics.length < 6 ? (
          <label className="ask-pic-add" title="Add example pictures from your Mac">
            ＋ Example picture
            <input type="file" accept="image/*" multiple hidden onChange={(e) => (addPics(Array.from(e.target.files ?? [])), (e.target.value = ''))} />
          </label>
        ) : null}
        <span className="note">{pics.length ? `${pics.length === 1 ? '1 picture goes' : `${pics.length} pictures go`} with this request, as examples of what you want.` : 'Paste a screenshot in the box (Cmd V) or drop a picture on it to show Claude an example.'}</span>
      </div>
      {picErr ? <p className="note" style={{color: 'var(--error-text)'}}>{picErr}</p> : null}
      <DestPicker />
      <div className="export-btns">
        <button disabled={busy} onClick={() => send('auto')} title="Claude Code on your Mac does it now; the result shows on the timeline">
          Send now
        </button>
        <button disabled={busy || !description.trim()} onClick={() => send('draft')} title="Keep it in your list and send it later with the others, in one go">
          ＋ Add to my list
        </button>
        {drafts ? (
          <button
            onClick={async () => {
              await sendAll();
              onClose();
            }}
          >
            Send all together ({drafts})
          </button>
        ) : null}
      </div>
      {added ? <p className="note ok">Added to your list ✓ Add the next one, or press “Send all together”.</p> : null}
      <p className="note">
        “Send now” sends this one straight away. “Add to my list” keeps it, so you can write several and send them all together (one Claude run, often quicker). Claude works by itself on your Mac (it uses your Claude usage and takes a few minutes); a dashed box shows where it is working. {projects
          ? 'If Claude can’t run on your Mac, the request waits in Requests: go back to your Claude Project video editor chat and say “do my requests”, or copy the prompt there into any Claude chat.'
          : 'If Claude can’t run on your Mac by itself, the request waits in Requests: open the Code tab of the Claude desktop app on your editor folder and say “do my requests”.'}
      </p>
    </div>
  );
};

export const RequestsList: React.FC = () => {
  const list = useRequests();
  const b = routeB(useClaudeProjects());
  const [copied, setCopied] = useState('');
  return (
    <div className="ask">
      <h2>Requests to Claude</h2>
      {!list.length ? <p className="note">No requests yet. Use “✨ Ask Claude” on the timeline.</p> : null}
      {list.some((r) => r.status === 'draft') ? (
        <div className="req-drafts">
          <span>
            {list.filter((r) => r.status === 'draft').length} in your list, not sent yet
          </span>
          <button className="big-btn" onClick={() => void sendAll()}>
            Send all together
          </button>
        </div>
      ) : null}
      {[...list].reverse().map((r) => (
        <div key={r.id} className={`req req-${r.status}`}>
          <div className="req-head">
            <b>{kindLabel[r.kind]}</b>
            <span className="note">
              {fmt(r.start)} → {fmt(r.end)}
            </span>
            <span className="grow" />
            <span className={`req-status s-${r.status}`}>{statusLabel[r.status]}</span>
          </div>
          {r.targetLabel ? <div className="note">Changing: {r.targetLabel}</div> : null}
          <div className="req-desc">{r.description || <i>no description</i>}</div>
          {r.status === 'working' ? <WorkingBar since={r.created} /> : null}
          {r.result ? <div className="req-result">{r.result}</div> : null}
          <Learned r={r} />
          {r.status === 'waiting' || r.status === 'failed' ? (
            <div className="req-paste">
              <p>{r.status === 'waiting' && r.mode === 'manual' && !r.result ? `This one waits for ${b.where}. Paste this there:` : `Claude could not do this on your Mac. Paste this in ${b.where}:`}</p>
              <ProjectPrompt />
              <p className="note">Or, for any other Claude chat, copy the full prompt:</p>
              <textarea readOnly rows={5} value={pastePrompt(r)} onFocus={(e) => e.target.select()} />
              <button
                className="big-btn"
                onClick={() => {
                  void navigator.clipboard.writeText(pastePrompt(r));
                  setCopied(r.id);
                }}
              >
                {copied === r.id ? 'Copied ✓' : 'Copy the full prompt'}
              </button>
            </div>
          ) : null}
          <div className="req-btns">
            <button onClick={() => seek(r.start + 0.01)}>Go there</button>
            {r.status === 'done' ? <button onClick={() => confirm('Undo this change? The project goes back to how it was before it.') && act(r.id, 'undo')}>Undo</button> : null}
            {r.status === 'waiting' || r.status === 'failed' ? <button onClick={() => act(r.id, 'retry')}>Try again on my Mac</button> : null}
            {r.status === 'waiting' ? <button onClick={() => act(r.id, 'done')}>Mark as done</button> : null}
            {r.status === 'draft' ? <button onClick={() => act(r.id, 'send')}>Send this one now</button> : null}
            {r.status !== 'working' ? <button onClick={() => act(r.id, 'delete')}>Remove</button> : null}
          </div>
        </div>
      ))}
    </div>
  );
};

// Small status next to the button: how many requests are open.
export const useOpenCount = () => {
  const list = useRequests();
  return {
    working: list.filter((r) => r.status === 'working' || r.status === 'queued').length,
    waiting: list.filter((r) => r.status === 'waiting').length,
    drafts: list.filter((r) => r.status === 'draft').length,
  };
};

// Keeps the request list fresh when the project changes.
export const useReloadOnProject = () => {
  const name = useStore((s) => s.name);
  useEffect(() => {
    requests = [];
    void load();
  }, [name]);
};

// Claude's question at the end of a request: when their preferred tool did not work, or before a paid
// run, Claude ends with a line "ASK: …". It shows here as a pop-up; Yes sends the go-ahead as a new request.
export const AskPopup: React.FC = () => {
  const name = useStore((s) => s.name);
  const requests = useRequests();
  const [, redraw] = useState(0);
  const sending = useRef(false);
  const answered = (id: string) => {
    try {
      return localStorage.getItem(`dudu-asked-${id}`) === '1';
    } catch {
      return false;
    }
  };
  const r = [...requests].reverse().find((x) => (x.status === 'done' || x.status === 'waiting') && /^\s*ASK:/m.test(x.result ?? '') && !answered(x.id));
  if (!r || !name) return null;
  const question = (r.result ?? '').split('\n').find((l) => /^\s*ASK:/.test(l))!.replace(/^\s*ASK:\s*/, '');
  const close = () => {
    try {
      localStorage.setItem(`dudu-asked-${r.id}`, '1');
    } catch {
      // private window: asked again after a reload
    }
    redraw((n) => n + 1);
  };
  // Yes is sent once only (2026-11-13 bug: clicked while the editor was busy, it sent about 20 copies and the
  // copies sharing an id ran again and again). The question is marked answered before the request is sent.
  const yes = async () => {
    if (sending.current) return;
    sending.current = true;
    close();
    await api('/api/requests', {
      method: 'POST',
      body: JSON.stringify({
        name,
        kind: r.kind === 'storyboard' ? 'storyboard' : 'other',
        mode: getDest() === 'project' ? 'manual' : 'auto',
        start: r.start,
        end: r.end,
        description: `The user said YES to your question "${question}" (price approved). Now finish the earlier request with that tool. The earlier request was: ${r.description || r.kind}`,
      }),
    }).finally(() => (sending.current = false));
    await load();
  };
  return (
    <div className="modal-bg">
      <div className="modal ask-popup">
        <h2>{/price|\$|€|usd|credit/i.test(question) ? 'Approve this cost?' : 'Claude asks'}</h2>
        <p>{question}</p>
        <div className="sb-row-edit-btns">
          <button className="big-btn" onClick={() => void yes()}>
            {/price|\$|€|usd|credit/i.test(question) ? 'Approve and go ahead' : 'Yes, go ahead'}
          </button>
          <button onClick={close}>No, spend nothing</button>
        </div>
      </div>
    </div>
  );
};

// "What Claude learned": the lines Claude added to their preferences or the editor rules during a
// request, each with an Undo that takes the line out of the file again.
export const Learned: React.FC<{r: AskRequest}> = ({r}) => {
  const name = useStore((s) => s.name);
  if (!r.learned?.length) return null;
  return (
    <div className="learned">
      <b>What Claude learned</b>
      {r.learned.map((l, i) => (
        <div key={i} className="learned-row">
          <span className="learned-where">{l.file === 'rules' ? 'Editor rules' : 'Your personal preferences'}</span>
          <span className="learned-line">{l.line.replace(/^\s*[-*]\s*/, '')}</span>
          <button
            onClick={async () => {
              await api('/api/learned/undo', {method: 'POST', body: JSON.stringify({name, id: r.id, line: l.line, file: l.file})});
              await load();
            }}
          >
            Undo
          </button>
        </div>
      ))}
    </div>
  );
};
