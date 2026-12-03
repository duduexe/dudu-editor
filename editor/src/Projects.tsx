import React, {useEffect, useState} from 'react';
import {api, openProject, save as saveProject, set, useStore} from './store';

// My projects.
// Every video as a card with a picture of its start, grouped in their own folders. Folders are only names kept in
// projects/_folders.json (GET/PUT /api/folders): the project folders on the Mac never move.
type Folders = {folders: string[]; of: Record<string, string>};
const NONE = '';

const when = (ms: number) => (ms ? new Date(ms).toLocaleDateString(undefined, {day: 'numeric', month: 'short', year: 'numeric'}) : '');

export const ProjectsPage: React.FC<{projects: {name: string; modified?: number}[]}> = ({projects: given}) => {
  const [fresh, setFresh] = useState<{name: string; modified?: number}[] | null>(null);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [done, setDone] = useState('');
  const projects = fresh ?? given;
  const current = useStore((s) => s.name);
  const [data, setData] = useState<Folders | null>(null);
  const [newName, setNewName] = useState('');
  const [renaming, setRenaming] = useState<{from: string; to: string} | null>(null);
  // The ⋯ menu on a video tile.
  const [menu, setMenu] = useState('');
  // Rename a video from its ⋯ menu: the name turns into a box with Save and Cancel.
  const [naming, setNaming] = useState<{from: string; to: string} | null>(null);
  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => {
      if (!(e.target as HTMLElement).closest?.('.tile-menu')) setMenu('');
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setMenu('');
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', esc);
    };
  }, [menu]);
  useEffect(() => {
    void api<Folders>('/api/folders').then(setData);
  }, []);
  const save = async (next: Folders) => {
    setData(next);
    setData(await api<Folders>('/api/folders', {method: 'PUT', body: JSON.stringify(next)}));
  };
  if (!data) return <p className="note">Loading…</p>;
  const addFolder = () => {
    const n = newName.trim().slice(0, 40);
    if (!n || data.folders.includes(n)) return;
    void save({...data, folders: [...data.folders, n]});
    setNewName('');
  };
  const rename = (from: string, to: string) => {
    const n = to.trim().slice(0, 40);
    setRenaming(null);
    if (!n || n === from || data.folders.includes(n)) return;
    const of = Object.fromEntries(Object.entries(data.of).map(([k, v]) => [k, v === from ? n : v]));
    void save({folders: data.folders.map((f) => (f === from ? n : f)), of});
  };
  // Removing a folder never removes a video: its videos go back to "Not in a folder".
  const removeFolder = (f: string) => void save({folders: data.folders.filter((x) => x !== f), of: Object.fromEntries(Object.entries(data.of).filter(([, v]) => v !== f))});
  const move = (project: string, folder: string) => {
    const of = {...data.of};
    if (folder === NONE) delete of[project];
    else of[project] = folder;
    void save({...data, of});
  };
  const open = async (name: string) => {
    await openProject(name);
    set({view: 'plan'});
  };
  // Duplicate: a new project "<name>_v2" (then _v3..., since 2026-12-01) with the same timeline, plan and
  // storyboard. Uses the existing project routes; media files are shared, not copied. The copy lands in the same folder.
  // The name is checked against a fresh list from the Mac (the page's list can be out of date, which made a second
  // Duplicate fail on "already exists").
  const duplicate = async (name: string) => {
    setBusy(name);
    setErr('');
    setDone('');
    try {
      const names = new Set((await api<{name: string}[]>('/api/projects')).map((x) => x.name));
      // the user the original name plus v2, v3... ("261130_reel_video_2" -> "261130_reel_video_2_v2").
      const base = name.replace(/_(v\d+|copy\d*)$/, '');
      let i = 2;
      while (names.has(`${base}_v${i}`)) i++;
      const next = `${base}_v${i}`;
      const {timeline} = await api<{timeline: unknown}>(`/api/project?name=${encodeURIComponent(name)}`);
      const made = await api<{name: string}>('/api/project/new', {method: 'POST', body: JSON.stringify({name: next})});
      await api(`/api/project?name=${encodeURIComponent(made.name)}`, {method: 'PUT', body: JSON.stringify(timeline)});
      const plan = await api<Record<string, unknown>>(`/api/plan?name=${encodeURIComponent(name)}`).catch(() => null);
      if (plan) await api(`/api/plan?name=${encodeURIComponent(made.name)}`, {method: 'PUT', body: JSON.stringify(plan)});
      const sb = await api<{text: string}>(`/api/storyboard?name=${encodeURIComponent(name)}`).catch(() => null);
      if (sb?.text) await api(`/api/storyboard?name=${encodeURIComponent(made.name)}`, {method: 'PUT', body: JSON.stringify({text: sb.text})});
      setFresh(await api<{name: string; modified?: number}[]>('/api/projects'));
      const folder = data.of[name];
      if (folder && data.folders.includes(folder)) void save({...data, of: {...data.of, [made.name]: folder}});
      setDone(made.name);
    } catch (e) {
      setErr(`Could not duplicate ${name.replace(/_/g, ' ')}: ${e instanceof Error ? e.message : String(e)}`);
    }
    setBusy('');
    // The message is at the top of the page: bring it into view.
    document.querySelector('.projects-page')?.scrollIntoView({behavior: 'smooth', block: 'start'});
  };
  const renameVideo = async (from: string, to: string) => {
    const typed = to.trim();
    if (!typed || typed.replace(/\s+/g, '_') === from) return setNaming(null);
    setBusy(from);
    setErr('');
    setDone('');
    try {
      if (from === current) await saveProject();
      const {name} = await api<{name: string}>('/api/project/rename', {method: 'POST', body: JSON.stringify({from, to: typed})});
      setNaming(null);
      setFresh(await api<{name: string; modified?: number}[]>('/api/projects'));
      // The page's folder list changed on the Mac too (the video keeps its folder).
      setData(await api<Folders>('/api/folders'));
      if (from === current) await openProject(name);
    } catch (e) {
      setErr(`Could not rename ${from.replace(/_/g, ' ')}: ${e instanceof Error ? e.message : String(e)}`);
    }
    setBusy('');
  };
  // Delete from the tile: the video goes to "Recently deleted" (🗑 menu at the top), where it can be restored.
  const remove = async (name: string) => {
    setMenu('');
    if (!confirm(`Delete the video "${name.replace(/_/g, ' ')}"?\n\nIt goes to "Recently deleted" (the 🗑 menu at the top), where you can restore it. Your media and the files in your own folders are not touched.`)) return;
    setBusy(name);
    setErr('');
    try {
      if (name === current) await saveProject();
      await api('/api/project/delete', {method: 'POST', body: JSON.stringify({name})});
      const list = await api<{name: string; modified?: number}[]>('/api/projects');
      setFresh(list);
      if (name === current) {
        if (list[0]) await openProject(list[0].name);
        else set({name: null, timeline: null, selected: null});
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not delete');
    }
    setBusy('');
  };
  const groups = [...data.folders, NONE];
  const inGroup = (g: string) => projects.filter((p) => (data.of[p.name] && data.folders.includes(data.of[p.name]) ? data.of[p.name] : NONE) === g);
  return (
    <div className="wf-page wide projects-page">
      <h2>My projects</h2>
      {err ? <p className="note" role="alert" style={{color: 'var(--danger)'}}>{err}</p> : null}
      {done ? (
        <p className="note" role="status">
          Copy made: <b>{done.replace(/_/g, ' ')}</b> (same timeline, plan and storyboard).{' '}
          <button className="link-btn" style={{textDecoration: 'underline', color: 'var(--text)'}} onClick={() => void open(done)}>
            Open it
          </button>
        </p>
      ) : null}
      <div className="projects-new">
        <input placeholder="New folder name, for example: Claude tips" value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addFolder()} />
        <button className="big-btn" disabled={!newName.trim()} onClick={addFolder}>
          ＋ New folder
        </button>
      </div>
      {groups.map((g) => {
        const list = inGroup(g);
        if (g === NONE && !list.length && data.folders.length) return null;
        return (
          <section key={g || '__none'} className="wf-card projects-folder">
            <div className="projects-head">
              {renaming?.from === g && g ? (
                <span className="projects-rename">
                  <input autoFocus value={renaming.to} onChange={(e) => setRenaming({from: g, to: e.target.value})} onKeyDown={(e) => e.key === 'Enter' && rename(g, renaming.to)} />
                  <button onClick={() => rename(g, renaming.to)}>Save</button>
                  <button onClick={() => setRenaming(null)}>Cancel</button>
                </span>
              ) : (
                <h3>
                  {g ? `📁 ${g}` : data.folders.length ? 'Not in a folder' : 'All videos'} <span className="note">{list.length}</span>
                </h3>
              )}
              {g && renaming?.from !== g ? (
                <span className="projects-head-btns">
                  <button className="link-btn" onClick={() => setRenaming({from: g, to: g})}>
                    Rename
                  </button>
                  <button className="link-btn" onClick={() => removeFolder(g)} title="The videos inside go back to “Not in a folder”; no video is deleted">
                    Remove folder
                  </button>
                </span>
              ) : null}
            </div>
            {list.length ? (
              <div className="projects-grid">
                {list.map((p) => (
                  <div key={p.name} className={`project-card${p.name === current ? ' current' : ''}`} style={{position: 'relative'}}>
                    <div className="tile-menu" style={{position: 'absolute', top: 8, right: 8, zIndex: 3}}>
                      <button
                        aria-label={`More for ${p.name}`}
                        title="More: rename, duplicate or delete this video"
                        disabled={busy === p.name}
                        onClick={() => setMenu(menu === p.name ? '' : p.name)}
                        style={{width: 32, height: 32, minHeight: 0, padding: 0, borderRadius: 999, background: 'rgba(20, 15, 27, 0.72)', color: '#f4effb', border: '1px solid rgba(255,255,255,0.18)', fontSize: 18, lineHeight: 1, backdropFilter: 'blur(6px)'}}
                      >
                        {busy === p.name ? '…' : '⋯'}
                      </button>
                      {menu === p.name ? (
                        <div role="menu" style={{position: 'absolute', top: 38, right: 0, minWidth: 170, padding: 6, display: 'flex', flexDirection: 'column', gap: 2, background: 'var(--panel2)', border: '1px solid var(--control)', borderRadius: 12, boxShadow: '0 10px 30px rgba(0,0,0,0.35)'}}>
                          <button role="menuitem" className="link-btn" style={{textAlign: 'left', padding: '8px 10px', color: 'var(--text)'}} onClick={() => void open(p.name)}>
                            Open
                          </button>
                          <button role="menuitem" className="link-btn" style={{textAlign: 'left', padding: '8px 10px', color: 'var(--text)'}} title="Give this video a new name" onClick={() => {
                            setMenu('');
                            setNaming({from: p.name, to: p.name.replace(/_/g, ' ')});
                          }}>
                            Rename
                          </button>
                          <button role="menuitem" className="link-btn" style={{textAlign: 'left', padding: '8px 10px', color: 'var(--text)'}} title="Make a copy of this video to try changes without touching the original" onClick={() => {
                            setMenu('');
                            void duplicate(p.name);
                          }}>
                            Duplicate
                          </button>
                          <button role="menuitem" className="link-btn" style={{textAlign: 'left', padding: '8px 10px', color: 'var(--danger)'}} title="Moves the video to Recently deleted, where you can restore it" onClick={() => void remove(p.name)}>
                            Delete
                          </button>
                        </div>
                      ) : null}
                    </div>
                    <button className="project-pic" onClick={() => void open(p.name)} title="Open this video">
                      <img loading="lazy" alt="" src={`/api/project-cover?name=${encodeURIComponent(p.name)}&m=${p.modified ?? 0}`} onError={(e) => ((e.currentTarget as HTMLImageElement).style.visibility = 'hidden')} />
                    </button>
                    {naming?.from === p.name ? (
                      <span className="projects-rename" style={{display: 'flex', gap: 4, flexWrap: 'wrap'}}>
                        <input
                          autoFocus
                          aria-label="New name"
                          value={naming.to}
                          onFocus={(e) => e.currentTarget.select()}
                          onChange={(e) => setNaming({from: p.name, to: e.target.value})}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void renameVideo(p.name, naming.to);
                            if (e.key === 'Escape') setNaming(null);
                          }}
                          style={{flex: '1 1 100%', minWidth: 0}}
                        />
                        <button disabled={busy === p.name} onClick={() => void renameVideo(p.name, naming.to)}>
                          Save
                        </button>
                        <button onClick={() => setNaming(null)}>Cancel</button>
                      </span>
                    ) : (
                      <div className="project-name" title={p.name} onDoubleClick={() => setNaming({from: p.name, to: p.name.replace(/_/g, ' ')})}>
                        {p.name.replace(/_/g, ' ')}
                      </div>
                    )}
                    <div className="project-meta">{p.name === current ? 'Open now' : when(p.modified ?? 0)}</div>
                    {data.folders.length ? (
                      <select value={data.of[p.name] && data.folders.includes(data.of[p.name]) ? data.of[p.name] : NONE} onChange={(e) => move(p.name, e.target.value)} title="Move to a folder">
                        <option value={NONE}>Not in a folder</option>
                        {data.folders.map((f) => (
                          <option key={f} value={f}>
                            📁 {f}
                          </option>
                        ))}
                      </select>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <p className="note">No videos here yet. Move one in with the menu under a video.</p>
            )}
          </section>
        );
      })}
    </div>
  );
};
