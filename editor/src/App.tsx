import React, {useEffect, useRef, useState} from 'react';
import {api, edit, get, now, openProject, usePlatform, player, redo, refreshMedia, save, seek, set, undo, useFrame, useStore, watchOutside} from './store';
import {Preview} from './Preview';
import {TimelinePanel, actions} from './TimelinePanel';
import {Inspector, useVoiceZoneSources} from './Inspector';
import {PlanPage, StoryboardPage, ViewTabs} from './Workflow';
import {SettingsPage} from './Settings';
import {SetupPage} from './Setup';
import {HelpPage} from './Help';
import {ProjectsPage} from './Projects';
import {CoverAI, RequestStatus} from './Workflow';
import {DestPicker, getDest, reloadRequests, useRequests} from './AskClaude';
import {LibraryButton} from './LibraryPanel';
import {AskPopup} from './AskClaude';
import {Library, loadUserFonts} from './Library';
import type {TL} from './types';

const isTyping = (e: KeyboardEvent) => {
  const el = e.target as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
};

export const App: React.FC = () => {
  useVoiceZoneSources();
  const name = useStore((s) => s.name);
  const notice = useStore((s) => s.notice);
  const view = useStore((s) => s.view);
  const [projects, setProjects] = useState<{name: string}[]>([]);

  useEffect(() => {
    (async () => {
      const list = await api<{name: string}[]>('/api/projects');
      setProjects(list);
      let last: string | null = new URL(location.href).searchParams.get('project');
      try {
        last = last ?? localStorage.getItem('dudu-editor-project');
      } catch {
        // ignore
      }
      // A refresh while editing the Picture Cover stays there (cover projects are not in the list).
      if (last?.endsWith('__cover')) {
        try {
          await openProject(last);
          set({view: 'edit'});
          return;
        } catch {
          last = last.replace(/__cover$/, '');
        }
      }
      const pick = list.find((p) => p.name === last) ?? list[0];
      if (pick) await openProject(pick.name);
    })();
    void refreshMedia();
    void loadUserFonts();
    const id = watchOutside();
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e)) return;
      // Editor shortcuts only in tab 3 (Build). In Plan and Storyboard, and whenever they has selected some
      // text, Cmd+C / Cmd+V copy and paste text as usual.
      if (get().view !== 'edit') return;
      const cmd = e.metaKey || e.ctrlKey;
      if (cmd && ['c', 'v', 'x'].includes(e.key.toLowerCase()) && (window.getSelection()?.toString() ?? '') !== '') return;
      const fps = get().timeline?.format.fps ?? 30;
      if (e.code === 'Space') {
        e.preventDefault();
        player.current?.toggle();
      } else if (cmd && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (cmd && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      } else if ((cmd && e.key.toLowerCase() === 'b') || (!cmd && e.key.toLowerCase() === 's')) {
        e.preventDefault();
        actions.split();
      } else if (cmd && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        actions.duplicate();
      } else if (cmd && (e.key === ']' || e.key === '[')) {
        e.preventDefault();
        actions.layer(e.key === ']' ? 'front' : 'back');
      } else if (cmd && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        actions.copy();
      } else if (cmd && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        actions.paste();
      } else if (cmd && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void save();
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        if (e.shiftKey) actions.ripple();
        else actions.remove();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const f = player.current?.getCurrentFrame() ?? 0;
        const step = e.shiftKey ? fps : 1;
        seek((f + (e.key === 'ArrowLeft' ? -step : step)) / fps);
      } else if (e.key === 'Escape') set({selected: null});
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="app">
      <TopBar projects={projects} refresh={async () => setProjects(await api('/api/projects'))} />
      {notice ? (
        <div className="banner">
          {notice.text}
          {notice.action ? <button onClick={notice.action.run}>{notice.action.label}</button> : null}
          <button onClick={() => set({notice: null})}>OK</button>
        </div>
      ) : null}
      {view === 'projects' ? (
        <div className="main wf">
          <ProjectsPage projects={projects} />
        </div>
      ) : view === 'settings' ? (
        <div className="main wf">
          <SettingsPage />
        </div>
      ) : view === 'setup' ? (
        <div className="main wf">
          <SetupPage />
        </div>
      ) : view === 'help' ? (
        <div className="main wf">
          <HelpPage />
        </div>
      ) : name && view === 'plan' ? (
        <div className="main wf">
          <PlanPage />
        </div>
      ) : name && view === 'storyboard' ? (
        <div className="main wf">
          <StoryboardPage />
        </div>
      ) : name ? (
        <div className="main">
          <Library />
          <Preview />
          <Inspector />
        </div>
      ) : (
        <div className="main empty">
          <NewProject onDone={async (n) => {
            setProjects(await api('/api/projects'));
            await openProject(n);
          }} />
        </div>
      )}
      {name && view === 'edit' ? <TimelinePanel /> : null}
    </div>
  );
};

const NewProject: React.FC<{onDone: (name: string) => void}> = ({onDone}) => {
  const today = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const [n, setN] = useState(`${today}_new_video`);
  return (
    <div className="newproj">
      <h2>New project</h2>
      <p>Give it a name, then use “Add media” to bring in your video.</p>
      <input value={n} onChange={(e) => setN(e.target.value)} />
      <button
        className="big-btn"
        onClick={async () => {
          try {
            const r = await api<{name: string}>('/api/project/new', {method: 'POST', body: JSON.stringify({name: n})});
            onDone(r.name);
          } catch (e) {
            alert(String(e));
          }
        }}
      >
        Create
      </button>
    </div>
  );
};

// Editing the Picture Cover by hand (its own small project, opened from the Plan tab).
const CoverEditBar: React.FC<{name: string}> = ({name}) => {
  const [busy, setBusy] = useState(false);
  const back = async (main: string) => {
    await openProject(main);
    set({view: 'plan'});
  };
  const main = name.replace(/__cover$/, '');
  const apply = async () => {
    setBusy(true);
    try {
      await save();
      await api('/api/cover/apply', {method: 'POST', body: JSON.stringify({name, time: now()})});
      await back(main);
    } catch (e) {
      alert(String((e as Error).message));
    }
    setBusy(false);
  };
  return (
    <>
      <b className="cover-edit-title">Editing your Picture Cover</b>
      <span className="note">The cover is what you see at the white line.</span>
      <button className="primary" disabled={busy} onClick={() => void apply()}>
        {busy ? 'Saving…' : 'Save as my cover'}
      </button>
      <button disabled={busy} onClick={() => void save().then(() => back(main))}>
        Back without changing the cover
      </button>
    </>
  );
};

// Projects of the menu in their folders (folders first, then the ones in no folder), from My projects.
type FolderData = {folders: string[]; of: Record<string, string>};
const folderGroups = <P extends {name: string}>(projects: P[], data: FolderData | null): [string, P[]][] => {
  if (!data?.folders.length) return [['', projects]];
  const groups: [string, P[]][] = data.folders.map((f) => [f, projects.filter((p) => data.of[p.name] === f)]);
  groups.push(['', projects.filter((p) => !data.folders.includes(data.of[p.name] ?? ''))]);
  return groups.filter(([, l]) => l.length);
};

const TopBar: React.FC<{projects: {name: string}[]; refresh: () => void}> = ({projects, refresh}) => {
  const view = useStore((s) => s.view);
  // Their folders, read again each time they leaves My projects, so the menu follows their changes.
  const [folders, setFolders] = useState<FolderData | null>(null);
  useEffect(() => {
    if (view !== 'projects') void api<FolderData>('/api/folders').then(setFolders).catch(() => undefined);
  }, [view]);
  const name = useStore((s) => s.name);
  const saved = useStore((s) => s.saved);
  const [showNew, setShowNew] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  const showCover = useStore((s) => s.showCover);
  const showPostCaption = useStore((s) => s.showPostCaption);
  const showExport = useStore((s) => s.showExport);
  const [showTrash, setShowTrash] = useState(false);
  // Deleting moves the project to "Recently deleted"; the next project opens (or the new-project screen).
  const del = async () => {
    if (!name || !confirm(`Delete the project "${name}"?\n\nIt goes to "Recently deleted" (in this menu), where you can restore it. Your media and the files in your own folders are not touched.`)) return;
    await save();
    await api('/api/project/delete', {method: 'POST', body: JSON.stringify({name})});
    const list = await api<{name: string}[]>('/api/projects');
    refresh();
    if (list[0]) await openProject(list[0].name);
    else set({name: null, timeline: null, selected: null});
  };
  return (
    <div className="topbar">
      <span className="logo" style={{display: 'inline-flex', alignItems: 'center', gap: 6}}><img src="/assets/brand/261031_dudu_logo_v04.png" alt="Dudu.exe" style={{height: 30, display: 'block'}} />editor</span>
      {name?.endsWith('__cover') ? null : <>
      <button className={`projects-btn${view === 'projects' ? ' on' : ''}`} onClick={() => set({view: view === 'projects' ? 'plan' : 'projects'})} title="All your videos, in your own folders">
        📁 My projects
      </button>
      <select
        value={name ?? ''}
        onChange={(e) => {
          if (e.target.value === '__new') setShowNew(true);
          else if (e.target.value === '__trash') setShowTrash(true);
          else void openProject(e.target.value);
        }}
      >
        {/* Grouped by their folders from My projects. */}
        {folderGroups(projects, folders).map(([f, list]) =>
          f ? (
            <optgroup key={f} label={`📁 ${f}`}>
              {list.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.name}
                </option>
              ))}
            </optgroup>
          ) : (
            list.map((p) => (
              <option key={p.name} value={p.name}>
                {p.name}
              </option>
            ))
          ),
        )}
        <option value="__new">+ New project…</option>
        <option value="__trash">↺ Recently deleted…</option>
      </select>
      <button className="icon-btn" onClick={del} disabled={!name} title="Delete this project (you can restore it from Recently deleted)">
        🗑
      </button>
      </>}
      {name?.endsWith('__cover') ? <CoverEditBar name={name} /> : <ViewTabs />}
      <span className={`saved s-${saved}`}>{{saved: 'Saved', saving: 'Saving…', unsaved: 'Not saved yet', error: 'Could not save!'}[saved]}</span>
      <span className="grow" />
      <LibraryButton />
      <button onClick={() => setShowVersions(true)} disabled={!name}>
        Versions
      </button>
      <HistoryButton />
      <button className={view === 'settings' ? 'on' : ''} onClick={() => set({view: view === 'settings' ? 'plan' : 'settings'})} title="Your personal preferences and the editor rules">
        ⚙ Settings
      </button>
      <button className={view === 'help' ? 'on' : ''} onClick={() => set({view: view === 'help' ? 'plan' : 'help'})} title="Ask Claude a question about the editor or your video">
        ? Help
      </button>
      <ThemeButton />
      {showNew ? (
        <Modal onClose={() => setShowNew(false)}>
          <NewProject
            onDone={async (n) => {
              setShowNew(false);
              refresh();
              await openProject(n);
            }}
          />
        </Modal>
      ) : null}
      {showVersions && name ? <Versions name={name} onClose={() => setShowVersions(false)} /> : null}
      <AskPopup />
      {showCover && name ? <CoverBox name={name} onClose={() => set({showCover: false, backToExport: false})} /> : null}
      {showPostCaption && name ? <PostCaptionBox name={name} onClose={() => set({showPostCaption: false, backToExport: false})} /> : null}
      {showTrash ? (
        <Trash
          onClose={() => setShowTrash(false)}
          onRestore={async (n) => {
            setShowTrash(false);
            refresh();
            await openProject(n);
          }}
        />
      ) : null}
      {showExport && name ? <ExportBox name={name} onClose={() => set({showExport: false})} /> : null}
    </div>
  );
};

const Modal: React.FC<{onClose: () => void; children: React.ReactNode}> = ({onClose, children}) => (
  <div className="modal-bg" onClick={onClose}>
    <div className="modal" onClick={(e) => e.stopPropagation()}>
      <button className="close" onClick={onClose}>
        ×
      </button>
      {children}
    </div>
  </div>
);

const Trash: React.FC<{onClose: () => void; onRestore: (name: string) => void}> = ({onClose, onRestore}) => {
  const [list, setList] = useState<{entry: string; name: string; deleted: string}[] | null>(null);
  useEffect(() => {
    api<typeof list>('/api/trash').then(setList);
  }, []);
  const when = (d: string) => `${d.slice(6, 8)}/${d.slice(4, 6)}/${d.slice(0, 4)} ${d.slice(8, 10)}:${d.slice(10, 12)}`;
  return (
    <Modal onClose={onClose}>
      <h2>Recently deleted</h2>
      <p>Deleted projects stay here so you can bring them back.</p>
      <div className="list">
        {(list ?? []).map((t) => (
          <div key={t.entry} className="version-row">
            <span>
              {t.name} <span className="note">(deleted {when(t.deleted)})</span>
            </span>
            <button
              onClick={async () => {
                const r = await api<{name: string}>('/api/project/restore', {method: 'POST', body: JSON.stringify({entry: t.entry})});
                onRestore(r.name);
              }}
            >
              Restore
            </button>
          </div>
        ))}
        {list && !list.length ? <p className="note">Nothing deleted.</p> : null}
      </div>
    </Modal>
  );
};

// The whole editor's history: saved by itself every 30 minutes, or now with this button.
// Light or dark look of the editor. Remembered in this browser; main.tsx sets it at start.
const ThemeButton: React.FC = () => {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme ?? 'dark');
  const choose = (next: 'light' | 'dark') => {
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('dudu-theme', next);
    } catch {
      // no storage: the look still changes for now
    }
    setTheme(next);
  };
  // Both choices always show, the one in use is lit.
  return (
    <span className="seg theme-seg">
      <button className={theme === 'light' ? 'on' : ''} onClick={() => choose('light')} title="Light look" aria-label="Light look">
        ☀
      </button>
      <button className={theme === 'dark' ? 'on' : ''} onClick={() => choose('dark')} title="Dark look" aria-label="Dark look">
        ☾
      </button>
    </span>
  );
};

const HistoryButton: React.FC = () => {
  const [last, setLast] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'same'>('idle');
  const [err, setErr] = useState('');
  useEffect(() => {
    api<{last: string}>('/api/history').then((r) => setLast(r.last), () => undefined);
  }, [state]);
  const save = () => {
    setState('busy');
    setErr('');
    api<{changed?: boolean}>('/api/history/save', {method: 'POST'})
      .then((r) => setState(r.changed ? 'done' : 'same'))
      .catch((e: Error) => (setErr(e.message), setState('idle')));
  };
  const when = last ? new Date(last).toLocaleString() : 'never';
  return (
    <button onClick={save} disabled={state === 'busy'} title={err || `Keeps a copy of the whole editor and your project files on this computer. It also saves by itself every 30 minutes. Last save: ${when}.`}>
      {err ? '! Not saved' : state === 'busy' ? 'Saving…' : state === 'done' ? '✓ History saved' : state === 'same' ? '✓ Nothing new' : 'Save history'}
    </button>
  );
};

const Versions: React.FC<{name: string; onClose: () => void}> = ({name, onClose}) => {
  const [list, setList] = useState<string[]>([]);
  const load = () => api<string[]>(`/api/versions?name=${encodeURIComponent(name)}`).then(setList);
  useEffect(() => {
    void load();
  }, []);
  return (
    <Modal onClose={onClose}>
      <h2>Versions</h2>
      <p>A version is a saved copy you can go back to. The project itself is saved all the time.</p>
      <button
        className="big-btn"
        onClick={async () => {
          await save();
          await api(`/api/version?name=${encodeURIComponent(name)}`, {method: 'POST'});
          await load();
        }}
      >
        Save a new version now
      </button>
      <div className="list">
        {[...list].reverse().map((f) => (
          <div key={f} className="version-row">
            <span>{f}</span>
            <button
              onClick={async () => {
                const t = await api<TL>(`/api/version?name=${encodeURIComponent(name)}&file=${encodeURIComponent(f)}`);
                const s = get();
                set({timeline: t, past: s.timeline ? [...s.past, s.timeline] : s.past, future: [], saved: 'unsaved'});
                await save();
                onClose();
              }}
            >
              Go back to this one
            </button>
          </div>
        ))}
        {!list.length ? <p className="note">No versions yet.</p> : null}
      </div>
    </Modal>
  );
};

// The cover of the post: a frame of the video (the white line on the timeline) or their own picture.
// It is saved in the project and exported next to the video (…_cover_vNN.png).
// Also shown inside the Build sidebar ("Cover" section, inline: no window frame, no close button).
export const CoverBox: React.FC<{name: string; onClose: () => void; inline?: boolean}> = ({name, onClose, inline}) => {
  const cover = useStore((s) => s.timeline?.cover as {time?: number; image?: string} | undefined);
  const platform = usePlatform();
  const wideCover = platform === 'youtube';
  useFrame(); // the button shows where the white line is, live
  const [pic, setPic] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [aiOpen, setAiOpen] = useState(false);
  // the user under "A moment of the video", ask Claude to change the chosen frame (for example take the captions off).
  const [frameWish, setFrameWish] = useState('');
  const [frameSent, setFrameSent] = useState(false);
  const requests = useRequests();
  const lastFrame = [...requests].reverse().find((r) => r.kind === 'cover' && r.description.startsWith('FRAME CHANGE'));
  const askFrame = async () => {
    const wish = frameWish.trim();
    if (!wish) return;
    // The frame already chosen as cover, else the one at the white line (chosen now, so the cover and the request match).
    const t = cover?.time ?? Math.round(now() * 100) / 100;
    if (cover?.time === undefined)
      edit((tl) => {
        tl.cover = {...((tl.cover as object) ?? {}), time: t};
      });
    setErr('');
    try {
      await save();
      await api('/api/requests', {
        method: 'POST',
        body: JSON.stringify({
          name,
          kind: 'cover',
          mode: getDest() === 'project' ? 'manual' : 'auto',
          start: t,
          end: t,
          description: [
            `FRAME CHANGE. Tool: claude (free). Start from the frame of the video at ${t} s (the chosen cover frame), at the full size of the video.`,
            `Change only this, nothing else (no new title, text or colours): "${wish}".`,
            'If the wish takes away something the editor draws on top of the footage (captions, titles, graphics, stickers, emojis), render that frame again with `npx remotion still` from a temporary copy of the project props with only that part switched off for this still: never change project.json for it and never paint over it.',
            'Otherwise change the picture itself with code (for example crop, brightness, a blur), free.',
          ].join(' '),
        }),
      });
      setFrameSent(true);
      setFrameWish('');
      await reloadRequests();
    } catch (e) {
      setErr(String((e as Error).message));
    }
  };
  const show = async (time: number) => {
    setBusy(true);
    setErr('');
    try {
      await save();
      const j = await api<{file: string}>('/api/cover/preview', {method: 'POST', body: JSON.stringify({name, time, platform})});
      setPic(`/api/download?file=${encodeURIComponent(j.file)}&v=${Date.now()}`);
    } catch (e) {
      setErr(String((e as Error).message));
    }
    setBusy(false);
  };
  useEffect(() => {
    if (!cover?.image) void show(cover?.time ?? 0.5);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const pickFrame = () => {
    const t = Math.round(now() * 100) / 100;
    edit((tl) => {
      tl.cover = {time: t};
    });
    void show(t);
  };
  const upload = async (file: File) => {
    setBusy(true);
    try {
      const r = await fetch(`/api/upload?filename=${encodeURIComponent(file.name)}`, {method: 'POST', body: file});
      const m = await r.json();
      if (!r.ok) throw new Error(m.error);
      edit((tl) => {
        tl.cover = {...((tl.cover as object) ?? {}), image: m.src};
      });
      void refreshMedia();
    } catch (e) {
      setErr(String((e as Error).message));
    }
    setBusy(false);
  };
  // the user download the cover. Their own picture as it is; a frame of the video at full size.
  const download = async () => {
    setErr('');
    let href = cover?.image ? `/${cover.image}` : '';
    if (!href) {
      setBusy(true);
      try {
        await save();
        const j = await api<{file: string}>('/api/cover/preview', {method: 'POST', body: JSON.stringify({name, time: cover?.time ?? 0.5, platform, full: true})});
        href = `/api/download?file=${encodeURIComponent(j.file)}`;
      } catch (e) {
        setErr(String((e as Error).message));
      }
      setBusy(false);
    }
    if (!href) return;
    const a = document.createElement('a');
    a.href = href;
    a.download = href.split('/').pop() ?? 'cover.png';
    a.click();
  };
  const fmt = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
  return (
    // Not a full-page window: they can still move the white line on the timeline and watch the preview.
    <div className={inline ? 'side-panel' : 'float-panel'}>
      {inline ? null : (
        <button className="close" onClick={onClose}>
          ×
        </button>
      )}
      {inline ? null : <BackToExport />}
      <h2>Picture Cover</h2>
      <div className="cover-box">
        {/* Download sits under the picture. */}
        <div className="cover-col" style={{width: wideCover ? 280 : 150}}>
          <div className="cover-pic" style={wideCover ? {width: 280, aspectRatio: '16 / 9'} : undefined}>
            {cover?.image ? <img src={`/${cover.image}`} /> : pic ? <img src={pic} /> : null}
            {busy ? <div className="cover-busy">Making the picture…</div> : null}
          </div>
          <button className="cover-download" disabled={busy} onClick={() => void download()}>
            Download the Picture Cover
          </button>
        </div>
        <div className="cover-side">
          <p className="note">
            {cover?.image
              ? 'Your own picture is the cover.'
              : cover?.time === undefined
                ? `No frame chosen yet: for now the cover is the frame at ${fmt(0.5)}.`
                : `The cover is the frame at ${fmt(cover.time)}.`}{' '}
            It is
            exported next to your video, ready to add when you post.
          </p>
          {/* the user the same steps as the Plan tab. A moment of the video, your own picture, or make it with AI. */}
          <h3 style={{marginTop: 14}}>1. A moment of the video</h3>
          <p className="note">Move the white line on the timeline to the moment you like, then:</p>
          <button className="big-btn" style={{whiteSpace: 'normal', width: '100%'}} disabled={busy} onClick={pickFrame}>
            Use the frame at the white line ({fmt(now())})
          </button>
          <p className="note" style={{marginTop: 10, marginBottom: 4}}>Want to change this frame? Ask Claude (free):</p>
          <textarea
            className="wf-text"
            rows={2}
            style={{width: '100%', boxSizing: 'border-box', margin: 0}}
            placeholder="For example: remove the captions from this frame"
            value={frameWish}
            onChange={(e) => setFrameWish(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void askFrame();
            }}
          />
          <button style={{marginTop: 6, width: '100%', whiteSpace: 'normal'}} disabled={busy || !frameWish.trim()} onClick={() => void askFrame()}>
            Ask Claude to change the frame{cover?.time === undefined ? ` at ${fmt(now())}` : ` at ${fmt(cover.time)}`}
          </button>
          {frameSent && !lastFrame ? <p className="note">Sent. Claude is changing the frame.</p> : null}
          {lastFrame ? <RequestStatus r={lastFrame} /> : null}
          <h3 style={{marginTop: 14}}>2. Or your own picture</h3>
          <div className="cover-ai-row" style={{flexWrap: 'wrap'}}>
            <label className="upload-btn">
              Upload a picture
              <input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
            </label>
            {cover?.image ? (
              <button
                onClick={() => {
                  edit((tl) => {
                    tl.cover = {time: cover.time};
                  });
                  void show(cover.time ?? 0.5);
                }}
              >
                Use the video frame instead
              </button>
            ) : null}
          </div>
          <p className="note">Best size: {wideCover ? '1920 × 1080 (horizontal, like the video)' : '1080 × 1920 (tall, like the video)'}.</p>
          <h3 style={{marginTop: 14}}>3. Or make it with AI</h3>
          <button className={aiOpen ? 'on' : ''} onClick={() => setAiOpen(!aiOpen)}>
            {aiOpen ? 'Hide Make with AI' : 'Make with AI'}
          </button>
          {err ? <p className="note">Something went wrong: {err}</p> : null}
        </div>
      </div>
      {/* Full width under the picture, so the text boxes never get squeezed. */}
      {aiOpen ? <CoverAI name={name} hasImage={!!cover?.image} /> : null}
    </div>
  );
};

// Video Caption: the short text with emojis and hashtags for the post. Written by hand or by Claude
// from what is said in the video. Kept in the project (postCaption); it is not drawn on the video.
const captionEmojis = ['✨', '🎬', '🤖', '💜', '🧡', '🔥', '😂', '💡', '🚀', '👇', '✅', '🙌'];
// Also shown inside the Build sidebar ("Post caption" section).
export const PostCaptionBox: React.FC<{name: string; onClose: () => void; inline?: boolean}> = ({name, onClose, inline}) => {
  const text = String(useStore((s) => s.timeline?.postCaption) ?? '');
  const [comment, setComment] = useState('');
  const [copied, setCopied] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const requests = useRequests();
  const last = [...requests].reverse().find((r) => r.kind === 'postcaption' && !r.description.startsWith('COMMENT DM') && !r.description.startsWith('TRIAL TITLES'));
  // The DM people get when they comment.
  const dm = String(useStore((s) => s.timeline?.commentDm) ?? '');
  const keyword = String(useStore((s) => s.timeline?.commentKeyword) ?? '');
  const [dmWish, setDmWish] = useState('');
  const [dmCopied, setDmCopied] = useState(false);
  const lastDm = [...requests].reverse().find((r) => r.kind === 'postcaption' && r.description.startsWith('COMMENT DM'));
  const writeDm = (v: string) =>
    edit((tl) => {
      tl.commentDm = v;
    });
  const writeKeyword = (v: string) =>
    edit((tl) => {
      tl.commentKeyword = v.toUpperCase().replace(/\s+/g, '');
    });
  const generateDm = async () => {
    await api('/api/requests', {
      method: 'POST',
      body: JSON.stringify({name, kind: 'postcaption', mode: getDest() === 'project' ? 'manual' : 'auto', start: 0, end: 0, description: `COMMENT DM. Keyword: ${keyword || '(pick one short word that fits the video)'}. Wish: ${dmWish.trim() || '(no special wish)'}`}),
    });
    await reloadRequests();
  };
  const write = (v: string) =>
    edit((tl) => {
      tl.postCaption = v;
    });
  const addEmoji = (emoji: string) => {
    const a = box.current?.selectionStart ?? text.length;
    const b = box.current?.selectionEnd ?? text.length;
    write(text.slice(0, a) + emoji + text.slice(b));
    requestAnimationFrame(() => {
      box.current?.focus();
      box.current?.setSelectionRange(a + emoji.length, a + emoji.length);
    });
  };
  const generate = async () => {
    await api('/api/requests', {
      method: 'POST',
      body: JSON.stringify({name, kind: 'postcaption', mode: getDest() === 'project' ? 'manual' : 'auto', start: 0, end: 0, description: comment.trim() || '(no special wish)'}),
    });
    await reloadRequests();
  };
  return (
    <div className={inline ? 'side-panel' : 'float-panel'}>
      {inline ? null : (
        <button className="close" onClick={onClose}>
          ×
        </button>
      )}
      {inline ? null : <BackToExport />}
      <h2>Video Caption</h2>
      <p className="note">The text you paste under your post. It is not shown on the video.</p>
      <textarea ref={box} className="wf-text" rows={7} placeholder="Write your caption here, or let Claude write it below" value={text} onChange={(e) => write(e.target.value)} />
      <div className="caption-emojis">
        {captionEmojis.map((e) => (
          <button key={e} title="Add this emoji" onClick={() => addEmoji(e)}>
            {e}
          </button>
        ))}
      </div>
      <p className="note">More emojis: press Control + Command + Space while typing.</p>
      <button
        disabled={!text}
        onClick={async () => {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
      >
        {copied ? 'Copied ✓' : 'Copy the caption'}
      </button>
      <h3 style={{marginTop: 16}}>Or let Claude write it</h3>
      <textarea className="wf-text" rows={2} placeholder="Optional wish, for example: funny tone, ask a question at the end" value={comment} onChange={(e) => setComment(e.target.value)} />
      <DestPicker />
      <button className="cover-ai-btn" onClick={() => void generate()} title="Claude reads what you say in the video and writes a short caption with emojis and hashtags">
        Write it with Claude
      </button>
      <p className="note">Claude adds its caption under your text, so nothing you wrote is lost.</p>
      {last ? <RequestStatus r={last} /> : null}
      <h2 style={{marginTop: 24}}>Reply message</h2>
      <p className="note">The message people get in their DMs when they comment your keyword (for example with ManyChat). Paste it in your comment-to-DM tool.</p>
      <label className="row-label">Keyword people comment</label>
      <input placeholder="For example: GUIDE" value={keyword} onChange={(e) => writeKeyword(e.target.value)} style={{width: '100%', boxSizing: 'border-box'}} />
      <textarea className="wf-text" rows={6} placeholder="Write the message here, or let Claude write it below" value={dm} onChange={(e) => writeDm(e.target.value)} />
      <button
        disabled={!dm}
        onClick={async () => {
          await navigator.clipboard.writeText(dm);
          setDmCopied(true);
          setTimeout(() => setDmCopied(false), 1500);
        }}
      >
        {dmCopied ? 'Copied ✓' : 'Copy the message'}
      </button>
      <textarea className="wf-text" rows={2} placeholder="Optional wish, for example: give the link to the guide, thank them, ask them to follow" value={dmWish} onChange={(e) => setDmWish(e.target.value)} />
      <button className="cover-ai-btn" onClick={() => void generateDm()} title="Claude reads the video and the caption and writes the message people get when they comment">
        Write the message with Claude
      </button>
      <p className="note">Claude adds its message under yours, so nothing you wrote is lost. Use [link] where your link goes if it is not known yet.</p>
      {lastDm ? <RequestStatus r={lastDm} /> : null}
    </div>
  );
};

type Job = {
  running: boolean;
  log: string;
  files: string[];
  out: string;
  saved: string;
  savedList?: string[];
  progress?: {pct: number; stage: 'prepare' | 'render' | 'encode' | 'cover' | 'done'; step: number; steps: number; remaining: string};
  phone?: PhoneCopy;
};
type PhoneCopy = {state: 'none' | 'copying' | 'done' | 'ask' | 'failed'; name: string; project: string; folder: string; created: boolean; copied: string[]; error: string; choices: string[]; pending: string[]; label?: string};

// Every export is also copied to their phone: iCloud phone > Video Files > <project> > Output.
// When the editor cannot tell the project, they picks it here once; the video remembers it (plan.json phoneProject).
const PhoneCopyLine: React.FC<{name: string; phone: PhoneCopy}> = ({name, phone}) => {
  const [pick, setPick] = useState('');
  const [typed, setTyped] = useState('');
  const [changing, setChanging] = useState(false);
  const [err, setErr] = useState('');
  const choose = async (again: boolean) => {
    const project = pick === '__new' ? typed.trim() : pick;
    if (!project) return setErr('Pick a folder first.');
    setErr('');
    try {
      await api('/api/export/phone', {method: 'POST', body: JSON.stringify({name, project, again})});
      setChanging(false);
    } catch (e) {
      setErr(String((e as Error).message ?? e));
    }
  };
  const picker = (label: string, again: boolean) => (
    <div className="phone-pick">
      <select value={pick} onChange={(e) => setPick(e.target.value)}>
        <option value="">Choose a folder…</option>
        {phone.choices.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
        <option value="__new">A new folder…</option>
      </select>
      {pick === '__new' ? <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Folder name, for example Travel Planning" /> : null}
      <button className="big-btn" onClick={() => choose(again)}>
        {label}
      </button>
      {err ? <span className="note"> {err}</span> : null}
    </div>
  );
  if (phone.state === 'none') return null;
  if (phone.state === 'ask')
    return (
      <div className="phone-copy">
        <p>
          <b>📱 Which project folder is this video for?</b> The export is copied to {phone.label || 'your phone folder'} › Video Files › (that folder) › Output, so you find it on your phone. The editor remembers your choice for this video.
        </p>
        {picker('Copy to my phone', false)}
      </div>
    );
  const where = `${phone.label || 'Phone folder'} › Video Files › ${phone.project} › Output`;
  return (
    <div className="phone-copy">
      {phone.state === 'copying' ? <p>📱 Copying to your phone ({where})…</p> : null}
      {phone.state === 'failed' ? (
        <p>
          <b>📱 Could not copy to your phone.</b> {phone.error} Your video is safe in the exports folder.{' '}
          <button onClick={() => api('/api/export/phone', {method: 'POST', body: JSON.stringify({name, project: phone.project})})}>Try again</button>
        </p>
      ) : null}
      {phone.state === 'done' ? (
        <p>
          📱 Copied to your phone: <b>{where}</b>
          {phone.created ? ' (new Output folder made)' : ''}: {phone.copied.join(', ')}.{' '}
          {!changing ? (
            <button className="link-btn" onClick={() => setChanging(true)}>
              Wrong folder?
            </button>
          ) : null}
        </p>
      ) : null}
      {changing ? picker('Use this folder (copies it there too)', true) : null}
    </div>
  );
};

// Little comments shown one after the other while the video is being made.
const exportQuips = [
  'Putting every frame in its place…',
  'Asking the pixels to stand up straight…',
  'Polishing your captions…',
  'Teaching the animations their moves…',
  'Making your best angle even better…',
  'Counting frames so you don’t have to…',
  'Adding a sprinkle of Dudu magic…',
  'Checking nobody blinked at the wrong time…',
  'Almost famous…',
  'Warming up the algorithm (just kidding)…',
  'Good time for a sip of coffee…',
  'Your future followers are going to love this…',
];
type SaveWindow = Window & {showSaveFilePicker?: (o: {suggestedName: string; types?: {description: string; accept: Record<string, string[]>}[]}) => Promise<{createWritable: () => Promise<WritableStream>}>};

// Saves an exported file where they chooses (Chrome's save window), else as a normal download.
const saveToComputer = async (rel: string) => {
  const url = `/api/download?file=${encodeURIComponent(rel)}`;
  const fileName = rel.split('/').pop() ?? 'video.mp4';
  const w = window as SaveWindow;
  if (w.showSaveFilePicker) {
    try {
      const ext = fileName.split('.').pop() ?? 'mp4';
      const mime: Record<string, string> = {mov: 'video/quicktime', mp4: 'video/mp4', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', txt: 'text/plain'};
      const isImage = /^(png|jpe?g|webp)$/.test(ext);
      const handle = await w.showSaveFilePicker({suggestedName: fileName, types: [{description: isImage ? 'Picture' : ext === 'txt' ? 'Text' : 'Video', accept: {[mime[ext] ?? 'video/mp4']: [`.${ext}`]}}]});
      const r = await fetch(url);
      if (!r.body) throw new Error('No file');
      await r.body.pipeTo(await handle.createWritable());
      return 'saved';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
    }
  }
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  return 'downloaded';
};

type ExportTarget = 'instagram' | 'tiktok' | 'both' | 'youtube';
const targetLabel: Record<ExportTarget, string> = {instagram: 'Instagram', tiktok: 'TikTok', both: 'Instagram + TikTok', youtube: 'YouTube'};

// Export: one click per app. Each video is their edit at full size; only captions they never moved by hand
// are kept above that app's buttons. "Both" makes the same edit twice (Instagram, then TikTok).
// "← Back to Export" on the cover and caption windows when they were opened from Export.
const BackToExport: React.FC = () =>
  useStore((s) => s.backToExport) ? (
    <button className="back-export" onClick={() => set({showCover: false, showPostCaption: false, backToExport: false, showExport: true})}>
      ← Back to Export
    </button>
  ) : null;

// Before exporting: the cover picture and the post caption are edited from here.
const BeforeExport: React.FC = () => {
  const cover = useStore((s) => s.timeline?.cover as {time?: number; image?: string} | undefined);
  const caption = String(useStore((s) => s.timeline?.postCaption) ?? '').trim();
  const open = (which: 'showCover' | 'showPostCaption') => set({showExport: false, [which]: true, backToExport: true});
  return (
    <div className="export-card before-export">
      <h3>Before you export</h3>
      <div className="before-export-btns">
        <button onClick={() => open('showCover')} title="The picture shown before your video plays">
          <b>🖼 Edit the cover picture</b>
          <span>{cover?.image ? 'Your own picture' : cover?.time !== undefined ? `Frame at ${cover.time.toFixed(1)} s` : 'Not chosen yet'}</span>
        </button>
        <button onClick={() => open('showPostCaption')} title="The text and hashtags you paste under your post">
          <b>✍ Edit the caption</b>
          <span>{caption ? `${caption.slice(0, 48)}${caption.length > 48 ? '…' : ''}` : 'Not written yet'}</span>
        </button>
      </div>
    </div>
  );
};

const ExportBox: React.FC<{name: string; onClose: () => void}> = ({name, onClose}) => {
  const [job, setJob] = useState<Job | null>(null);
  const [codec, setCodec] = useState<'h264' | 'h265' | 'prores'>('h264');
  // 1080 is the size to post (Instagram's posting tools accept at most 1920 px wide). A size above the footage's own is bigger, not sharper.
  const [size, setSizeChoice] = useState<'4k' | '2k' | '1080' | '720' | 'original'>('1080');
  const [savedMsg, setSavedMsg] = useState('');
  const [started, setStarted] = useState<ExportTarget | null>(null);
  const [quip, setQuip] = useState(0);
  const [showLog, setShowLog] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const media = useStore((s) => s.media);
  const timeline = useStore((s) => s.timeline);
  // The app chosen above the preview gets the main button.
  const platform = usePlatform();
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      if (!alive) return;
      try {
        setJob(await api('/api/export'));
      } catch {
        // ignore
      }
      setTimeout(tick, 1000);
    };
    void tick();
    return () => {
      alive = false;
    };
  }, []);
  const start = async (target: ExportTarget) => {
    await save();
    setSavedMsg('');
    setStarted(target);
    await api('/api/export', {method: 'POST', body: JSON.stringify({name, mode: 'save', codec, platform: target, size})});
  };
  useEffect(() => {
    if (!job?.running) setCancelling(false);
  }, [job?.running]);
  useEffect(() => {
    if (!job?.running) return;
    const t = setInterval(() => setQuip((q) => q + 1), 6000);
    return () => clearInterval(t);
  }, [job?.running]);
  const pr = job?.progress;
  const pct = Math.round((pr?.pct ?? 0) * 100);
  const stageText =
    pr?.stage === 'cover'
      ? 'Making the cover picture'
      : pr?.stage === 'encode'
      ? 'Putting the video file together'
      : pr?.stage === 'render' && pr.steps > 1
        ? `Making video ${pr.step} of ${pr.steps}`
        : pr?.stage === 'render'
          ? 'Making your video'
          : 'Getting ready (the first time can take a minute or two)';
  const done = job && !job.running;
  const failed = !!job && !job.running && /error/i.test(job.log.slice(-400));
  const files = (job?.savedList?.length ? job.savedList : job?.saved ? [job.saved] : []).filter((f) => f.startsWith(`${name}/`));
  const order: ExportTarget[] = platform === 'youtube' ? ['youtube'] : platform === 'tiktok' ? ['tiktok', 'instagram', 'both'] : ['instagram', 'tiktok', 'both'];
  const appOf = (f: string) => (/_cover_/.test(f) ? 'Cover' : /_caption_v\d+\.txt$/.test(f) ? 'Caption' : /_tiktok_/.test(f) ? 'TikTok' : /_instagram_/.test(f) ? 'Instagram' : /_youtube_/.test(f) ? 'YouTube' : 'Video');
  return (
    <Modal onClose={onClose}>
      <h2>Export</h2>
      <BeforeExport />
      <div className="export-card">
        <p className="note">
          Your video exactly as you edited it. Captions you moved by hand stay where you put them; the others are kept above
          the buttons of the app you pick.
        </p>
        <div className="row">
          <span className="row-label">Size</span>
          <div className="row-ctl">
            <select value={size} onChange={(e) => setSizeChoice(e.target.value as typeof size)}>
              <option value="4k">4K: slowest export, to keep or edit elsewhere</option>
              <option value="2k">2K</option>
              <option value="1080">1080: best for posting</option>
              <option value="720">720: small file</option>
              <option value="original">Original size</option>
            </select>
          </div>
        </div>
        <div className="row">
          <span className="row-label">File type</span>
          <div className="row-ctl">
            <select value={codec} onChange={(e) => setCodec(e.target.value as typeof codec)}>
              <option value="h264">MP4 (H.264): plays everywhere, best for posting</option>
              <option value="h265">MP4 (HEVC / H.265): like your iPhone, smaller file</option>
              <option value="prores">MOV (ProRes): very large, for other editing apps</option>
            </select>
          </div>
        </div>
        <h3 style={{marginTop: 14}}>Export for</h3>
        <div className="export-targets">
          {order.map((t, i) => (
            <button key={t} className={i === 0 ? 'big-btn' : undefined} disabled={job?.running} onClick={() => start(t)}>
              {targetLabel[t]}
            </button>
          ))}
        </div>
        <p className="note">
          The video is saved in your editor folder (exports, then {name}). Claude can open it there, so to show it to Claude just say so in the chat.
        </p>
        {done && files.length && !failed ? (
          <div className="export-done">
            <p>{started ? `Ready for ${targetLabel[started]}` : 'Last export'}:</p>
            {files.map((f) => (
              <p key={f}>
                <b>{appOf(f)}</b>: {f.split('/').pop()}{' '}
                <button
                  onClick={async () => {
                    const r = await saveToComputer(f);
                    setSavedMsg(r === 'saved' ? 'Saved.' : r === 'downloaded' ? 'Sent to your Downloads folder.' : '');
                  }}
                >
                  Save to my computer…
                </button>
              </p>
            ))}
            {files.length > 1 ? (
              <button
                className="big-btn"
                onClick={() => {
                  for (const f of files) {
                    const a = document.createElement('a');
                    a.href = `/api/download?file=${encodeURIComponent(f)}`;
                    a.download = f.split('/').pop() ?? 'video.mp4';
                    a.click();
                  }
                  setSavedMsg('All sent to your Downloads folder.');
                }}
              >
                Download all
              </button>
            ) : null}
            <button onClick={() => api('/api/reveal', {method: 'POST', body: JSON.stringify({dir: job.out})})}>Show in Finder</button>
            {savedMsg ? <span className="note"> {savedMsg}</span> : null}
            {job.phone && job.phone.name === name ? <PhoneCopyLine name={name} phone={job.phone} /> : null}
          </div>
        ) : null}
      </div>
      {job?.running ? (
        <div className="export-progress">
          <div className="export-progress-top">
            <b>
              {stageText}
              {started ? ` for ${targetLabel[started]}` : ''}
            </b>
            <span>
              {pct}%{pr?.remaining ? `, about ${pr.remaining} left` : ''}
            </span>
          </div>
          <div className="export-bar">
            <div style={{width: `${Math.max(pct, 2)}%`}} />
          </div>
          <p key={quip} className="export-quip">{exportQuips[quip % exportQuips.length]}</p>
          <p className="note">You can keep this window open or close it: the export keeps going.</p>
          <button
            disabled={cancelling}
            onClick={async () => {
              setCancelling(true);
              await api('/api/export/cancel', {method: 'POST', body: '{}'});
            }}
          >
            {cancelling ? 'Cancelling…' : 'Cancel export'}
          </button>
        </div>
      ) : null}
      {done && files.length && !failed ? (
        <p className="note">
          Your video is in your editor folder, then exports, then {name}. “Show in Finder” opens it; “Save to my computer…” lets you put a copy anywhere you like.
        </p>
      ) : null}
      {failed ? (
        <div className="export-failed">
          <p>
            <b>The export stopped with an error.</b> Ask Claude in the chat to look at it: the details are saved next to your videos (last_export_log.txt).
          </p>
          <button onClick={() => setShowLog((v) => !v)}>{showLog ? 'Hide the details' : 'Show the details'}</button>
          {showLog ? <pre className="log">{job!.log.slice(-3000)}</pre> : null}
        </div>
      ) : null}
    </Modal>
  );
};
