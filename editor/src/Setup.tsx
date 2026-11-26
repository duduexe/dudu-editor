import React, {useEffect, useState} from 'react';
import {api, set, useStore} from './store';
import {CopyText, getDest, ProjectSteps, reloadRequests, useClaudeProjects, useDest, useRequests} from './AskClaude';
import {RequestStatus} from './Workflow';
import {Info} from './ui';
import {reloadTools, useTools} from './tools';

// Setup tab "0": how the editor works, the choice of where Claude works (Claude Code on the
// Mac, Claude in a Project chat, or both), what to set up for that choice, and the tools. Built so anyone can use it:
// no personal names. Keys typed here are saved in the computer's settings and never shown again.
type Check = {claude: boolean; node: string; transcribe: boolean; preferences: boolean; rules: boolean; choices: boolean; library: boolean; folder: string};

const Tick: React.FC<{ok: boolean | null; children: React.ReactNode}> = ({ok, children}) => (
  <div className={`setup-check ${ok === null ? 'unknown' : ok ? 'ok' : 'no'}`}>
    <span className="mark">{ok === null ? '?' : ok ? '✓' : '✗'}</span>
    <span>{children}</span>
  </div>
);

// Free tools, always there.
const freeTools: {name: string; what: string; how: string}[] = [
  {name: 'Claude (with code)', what: 'Pictures drawn with code, animations, simple sounds', how: 'Free with your Claude plan. Nothing to set up.'},
  {name: 'Your own files', what: 'Your sound effects and music folders, your pictures and clips', how: 'Free. Add them with “Add media”, or link the folders in the editor settings file.'},
];
// Paid tools for additional content: which are active, and how to connect more. The tools this
// copy of the editor starts with come from tools.json (none in a fresh copy); the ones added below from custom_tools.json.
type ApiState = 'connected' | 'not-working' | 'missing';
const stateLabel: Record<ApiState, string> = {connected: '✓ Active', 'not-working': '! Added but not working (sign in again)', missing: 'Not connected'};

type CustomTool = {id: string; name: string; docs: string; env: string; kinds: string[]};
type ApiCheck = {checked: boolean; tools: Record<string, ApiState>; keys?: Record<string, boolean>; scripts?: Record<string, boolean>; custom?: CustomTool[]; added?: {name: string; url: string; ok: boolean}[]};
const post = <T,>(url: string, body: unknown) => api<T>(url, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});

// The key is sent once to this computer's own server and never comes back to the page.
const KeyBox: React.FC<{tool: string; saved: boolean; onChange: () => void}> = ({tool, saved, onChange}) => {
  const [key, setKey] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const run = (body: object, done: string) => {
    setBusy(true);
    setNote('');
    post<{checked?: boolean}>('/api/setup/key', {tool, ...body})
      .then((r) => (setKey(''), setNote(r.checked === false ? `${done} I cannot check this tool’s key from here.` : done), onChange()))
      .catch((e: Error) => setNote(e.message))
      .finally(() => setBusy(false));
  };
  return (
    <div className="setup-key">
      <input type="password" autoComplete="new-password" placeholder={saved ? 'Saved. Paste to replace it' : 'Paste your key'} value={key} onChange={(e) => setKey(e.target.value)} />
      <button disabled={busy || !key.trim()} onClick={() => run({key}, 'Key saved.')}>
        {busy ? 'Saving…' : 'Save key'}
      </button>
      {saved && (
        <button disabled={busy} onClick={() => run({remove: true}, 'Key removed.')}>
          Remove
        </button>
      )}
      {note && <small>{note}</small>}
    </div>
  );
};

// A tool used with a key needs a small script so Claude can call it the same way each time. Written by Claude Code on
// this computer; with another route the page gives the line to paste in Terminal.
const scriptAsk = (t: {id: string; name: string; docs: string; env: string}) => `Write the script for ${t.name}: id ${t.id}, key setting ${t.env}, documentation ${t.docs}. Follow scripts/tools/README.md.`;
const sendToolScript = async (name: string, t: {id: string; name: string; docs: string; env: string}) => {
  await api('/api/requests', {method: 'POST', body: JSON.stringify({name, kind: 'toolscript', mode: 'auto', start: 0, end: 0, description: scriptAsk(t)})});
  await reloadRequests();
};
const ToolScript: React.FC<{tool: {id: string; name: string; docs: string; env: string}; ready: boolean; onChange: () => void}> = ({tool, ready, onChange}) => {
  const name = useStore((s) => s.name);
  const requests = useRequests();
  const [dest] = useDest();
  const [err, setErr] = useState('');
  const [folder, setFolder] = useState('<your editor folder>');
  useEffect(() => {
    api<{folder: string}>('/api/setup/check').then((c) => setFolder(c.folder), () => undefined);
  }, []);
  const last = [...requests].reverse().find((r) => r.kind === 'toolscript' && r.description.includes(`id ${tool.id},`));
  const status = last?.status;
  useEffect(() => {
    if (status === 'done') onChange();
  }, [status]);
  if (ready) return <span className="how">✓ Claude has a script for this tool.</span>;
  if (dest !== 'mac' || !name)
    return (
      <span className="how">
        Needs a script, which needs Claude Code on this computer. Paste this in Terminal: <CopyText text={`cd "${folder}" && claude "${scriptAsk(tool)}"`} />
      </span>
    );
  return (
    <>
      {status === 'working' || status === 'queued' ? null : (
        <button onClick={() => void sendToolScript(name, tool).catch((e: Error) => setErr(e.message))} title="Claude reads the company’s documentation and writes it. It makes nothing paid.">
          Write its script with Claude
        </button>
      )}
      {last && last.status !== 'done' ? <RequestStatus r={last} /> : null}
      {err ? <small>{err}</small> : null}
    </>
  );
};

// A company that is not in the list: its key, what it makes, and Claude writes the script.
const kindLabels: [string, string][] = [['pictures', 'Pictures'], ['videos', 'Videos'], ['sounds', 'Sound FX'], ['music', 'Music'], ['voice', 'Voice']];
const AddTool: React.FC<{onChange: () => void}> = ({onChange}) => {
  const name = useStore((s) => s.name);
  const [form, setForm] = useState({name: '', docs: '', key: ''});
  const [kinds, setKinds] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState(false);
  const [busy, setBusy] = useState(false);
  // A refused tool (key too short, bad address) shows its reason as a clear warning under the form (2026-11-26:
  // it was small grey text and looked like nothing happened).
  const fail = (text: string) => (setProblem(true), setNote(text || 'This tool could not be added. Check the three boxes and try again.'));
  const add = () => {
    setNote('');
    setProblem(false);
    // Same check as the server, before sending: a key is at least 20 letters, numbers or . _ : -
    if (!/^[A-Za-z0-9_.:-]{20,}$/.test(form.key.trim())) return fail('This does not look like a key: it is too short or has spaces or other signs. Copy it again, whole, from the company’s website.');
    setBusy(true);
    api<CustomTool>('/api/setup/tool', {method: 'POST', body: JSON.stringify({...form, kinds})})
      .then(async (t) => {
        setForm({name: '', docs: '', key: ''});
        setKinds([]);
        await reloadTools();
        // With Claude Code the script is written right away; otherwise the new card gives the line for Terminal.
        if (getDest() === 'mac' && name) await sendToolScript(name, t);
        setNote(`${t.name} added. Its card is above.`);
        onChange();
      })
      .catch((e: Error) => fail(e.message))
      .finally(() => setBusy(false));
  };
  return (
    <>
      <h4>
        Add a tool from another company, with a key <Info>For a company that gives you an API key and no connector. Claude Code on this computer reads the company’s documentation and writes the script by itself. Without Claude Code running here, the tool’s card gives you a line to paste in Terminal, and Claude Code must be installed for that line to work.</Info>
      </h4>
      <div className="setup-key">
        <input placeholder="Company, for example Runway" value={form.name} onChange={(e) => setForm({...form, name: e.target.value})} />
        <input placeholder="https:// address of their API documentation" value={form.docs} onChange={(e) => setForm({...form, docs: e.target.value})} />
        <input type="password" autoComplete="new-password" placeholder="Paste your key" value={form.key} onChange={(e) => setForm({...form, key: e.target.value})} />
      </div>
      <div className="setup-key">
        {kindLabels.map(([k, l]) => (
          <label key={k}>
            <input type="checkbox" checked={kinds.includes(k)} onChange={(e) => setKinds(e.target.checked ? [...kinds, k] : kinds.filter((x) => x !== k))} /> {l}
          </label>
        ))}
        <button disabled={busy || !form.name.trim() || !form.docs.trim() || !form.key.trim() || !kinds.length} onClick={add}>
          {busy ? 'Adding…' : 'Add'}
        </button>
      </div>
      {note ? (
        <p className={problem ? 'note warn-note' : 'setup-sub'} role={problem ? 'alert' : undefined}>
          {note}
        </p>
      ) : null}
    </>
  );
};

// Other companies' connectors for Claude Code on this computer (only those with a web address).
const AddConnector: React.FC<{added: NonNullable<ApiCheck['added']>; onChange: () => void}> = ({added, onChange}) => {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [key, setKey] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const add = () => {
    setBusy(true);
    setNote('');
    post('/api/setup/mcp', {name, url, key})
      .then(() => (setName(''), setUrl(''), setKey(''), setNote('Added. If it says it needs signing in: open Terminal, type claude, then /mcp, and sign in.'), onChange()))
      .catch((e: Error) => setNote(e.message))
      .finally(() => setBusy(false));
  };
  const remove = (n: string) => {
    setBusy(true);
    setNote('');
    post('/api/setup/mcp/remove', {name: n})
      .then(onChange)
      .catch((e: Error) => setNote(e.message))
      .finally(() => setBusy(false));
  };
  return (
    <>
      <h4>
        Add a connector from another company{' '}
        <Info>Paste the MCP address the company gives you. It works with Claude Code on this computer. Only add companies you trust: Claude can then use what the connector gives access to.</Info>
      </h4>
      {added.map((c) => (
        <div key={c.name} className="setup-key">
          <b>{c.name}</b> <span className={`api-state ${c.ok ? 'connected' : 'not-working'}`}>{c.ok ? '✓ Active' : '! Needs signing in or not working'}</span>
          <button disabled={busy} onClick={() => remove(c.name)}>
            Remove
          </button>
        </div>
      ))}
      <div className="setup-key">
        <input placeholder="Name, for example sentry" value={name} onChange={(e) => setName(e.target.value)} />
        <input placeholder="https:// address of the MCP" value={url} onChange={(e) => setUrl(e.target.value)} />
        <input type="password" autoComplete="new-password" placeholder="Key, only if they gave you one" value={key} onChange={(e) => setKey(e.target.value)} />
        <button disabled={busy || !name.trim() || !url.trim()} onClick={add}>
          {busy ? 'Adding…' : 'Add'}
        </button>
      </div>
      {note && <p className="setup-sub">{note}</p>}
    </>
  );
};

const ApiTools: React.FC<{project: boolean}> = ({project}) => {
  const [a, setA] = useState<ApiCheck | null>(null);
  const [busy, setBusy] = useState(false);
  const {paid} = useTools();
  const apiTools = paid.filter((t) => !t.custom);
  const check = () => {
    setBusy(true);
    api<ApiCheck>('/api/setup/apis')
      .then(setA, () => setA(null))
      .finally(() => setBusy(false));
  };
  useEffect(check, []);
  return (
    <section className="wf-card">
      <h3>
        Your active APIs for additional content generation{' '}
        <Info>Paid tools Claude can use for pictures, videos, sounds and voices, on top of the free ones. Claude only uses the ones you tick in a video’s Plan tab, and always tells you the price first.</Info>
      </h3>
      <div className="setup-tools">
        {apiTools.map((t) => {
          const st = a?.tools[t.id];
          return (
            <div key={t.id} className={`setup-tool${st === 'connected' ? ' active' : ''}`}>
              <b>
                {t.name} <span className={`api-state ${st ?? 'unknown'}`}>{busy ? 'Checking…' : st ? stateLabel[st] : '? Not checked'}</span>
              </b>
              <span>{t.what}</span>
              <span className="cost">{t.cost}</span>
              <span className="how">Needs: {t.how}</span>
              <KeyBox tool={t.id} saved={!!a?.keys?.[t.id]} onChange={check} />
              {t.docs && t.env && a?.keys?.[t.id] ? <ToolScript tool={{id: t.id, name: t.name, docs: t.docs, env: t.env}} ready={!!a?.scripts?.[t.id]} onChange={check} /> : null}
            </div>
          );
        })}
        {(a?.custom ?? []).map((t) => (
          <div key={t.id} className={`setup-tool${a?.keys?.[t.id] ? ' active' : ''}`}>
            <b>
              {t.name} <span className={`api-state ${a?.keys?.[t.id] ? 'connected' : 'missing'}`}>{a?.keys?.[t.id] ? '✓ Key saved' : 'No key'}</span>
            </b>
            <span>{t.kinds.join(', ')}</span>
            <KeyBox tool={t.id} saved={!!a?.keys?.[t.id]} onChange={check} />
            <ToolScript tool={t} ready={!!a?.scripts?.[t.id]} onChange={check} />
            <button onClick={() => void api('/api/setup/tool/remove', {method: 'POST', body: JSON.stringify({id: t.id})}).then(() => (check(), reloadTools()))}>Remove this tool</button>
          </div>
        ))}
      </div>
      <p className="setup-sub">
        {a?.checked
          ? 'Checked with Claude Code on this computer (its list of connectors) and this computer’s settings.'
          : 'Could not ask Claude Code on this computer, so the states above may be wrong.'}{' '}
        {project ? 'A Claude Project uses the connectors of your Claude account, which this page cannot see.' : ''}{' '}
        <button onClick={check} disabled={busy}>
          Check again
        </button>
      </p>
      <AddConnector added={a?.added ?? []} onChange={check} />
      <AddTool onChange={check} />
      <h4>How to connect more tools</h4>
      <ol className="setup-steps">
        <li>
          In Claude (claude.ai or the desktop app), open <b>Settings › Connectors</b> and add the tool’s connector (for example ElevenLabs). Sign in to the tool when Claude asks.{' '}
          <b>If you use Claude Code in the Terminal, Claude Code also needs to be connected on this computer:</b> open Terminal, type claude, then /mcp, and sign in to any tool that asks.
        </li>
        <li>Tools that use a key: paste the key in the tool’s box above. It is saved on this computer only and is never shown again. Do not paste a key in a chat. A connector needs nothing more; a key also needs a small script, which Claude writes for you.</li>
        <li>Then press “Check again”, and tick the tool in a video’s Plan tab when you want Claude to use it.</li>
      </ol>
    </section>
  );
};

export const SetupPage: React.FC = () => {
  const [c, setC] = useState<Check | null>(null);
  const [dest, setDest] = useDest();
  // "Both" is remembered in this browser; the pop-up then asks each time (it always does), starting from the last choice.
  const [both, setBothState] = useState(() => {
    try {
      return localStorage.getItem('dudu-setup-both') === '1';
    } catch {
      return false;
    }
  });
  const setBoth = (v: boolean) => {
    setBothState(v);
    try {
      localStorage.setItem('dudu-setup-both', v ? '1' : '0');
    } catch {
      // private window: not remembered
    }
  };
  const name = useStore((s) => s.name);
  useEffect(() => {
    api<Check>('/api/setup/check').then(setC, () => setC(null));
  }, []);
  const mac = both || dest === 'mac';
  const project = both || dest === 'project';
  // Public copy (editor.config.json claudeProjects false): the second way is only Claude Code Desktop.
  const projects = useClaudeProjects();
  return (
    <div className="wf-page setup">
      <h2>
        0. Set up <Info>Do this once. You can come back any time; nothing here changes your videos.</Info>
      </h2>

      <section className="wf-card">
        <h3>How the editor works</h3>
        <ol className="setup-steps">
          <li>
            <b>Plan</b>: you add your clips and say what the video is about.
          </li>
          <li>
            <b>Storyboard</b>: Claude proposes the video scene by scene; you change what you want.
          </li>
          <li>
            <b>Build</b>: Claude builds the video; you fine-tune it here and export it.
          </li>
        </ol>
        <p className="setup-sub">Claude does the work either by itself on your computer (Claude Code started by the editor), or when you ask it in {projects ? 'a Claude Project chat or Claude Code Desktop' : 'Claude Code Desktop (the Code tab of the Claude desktop app)'}. We advise picking one and staying with it, to avoid confusion. Pick one below.</p>
      </section>

      <section className="wf-card">
        <h3>
          Where does Claude work? <Info>Pick one to keep things simple. “Both” is for people who switch between the two; everything is saved in one place on your computer either way.</Info>
        </h3>
        <div className="choices">
          <button className={`choice${!both && dest === 'mac' ? ' on' : ''}`} onClick={() => (setBoth(false), setDest('mac'))}>
            <b>Claude Code on my computer</b>
            <span>Claude Code does it all by itself, no need to make chat requests.</span>
          </button>
          <button className={`choice${!both && dest === 'project' ? ' on' : ''}`} onClick={() => (setBoth(false), setDest('project'))}>
            <b>{projects ? 'Claude Project or Claude Code Desktop' : 'Claude Code Desktop'}</b>
            <span>{projects ? 'Requests wait here; you paste “do my requests” in a Claude Project chat or a Claude Code Desktop session. Nothing to install.' : 'It waits here; then say “do my requests” in the Code tab of the Claude desktop app.'}</span>
          </button>
          <button className={`choice${both ? ' on' : ''}`} onClick={() => setBoth(true)}>
            <b>Both</b>
            <span>Each time, the editor asks which one to use.</span>
          </button>
        </div>
      </section>

      {mac ? (
        <section className="wf-card">
          <h3>Claude Code on your computer</h3>
          <Tick ok={c ? c.claude : null}>
            Claude Code is installed{c && !c.claude ? ': install it from claude.com/claude-code, then open Terminal, type claude, press Enter and sign in with /login.' : '. If a request says it needs you to sign in: open Terminal, type claude, then /login.'}
          </Tick>
          <Tick ok={c ? true : null}>The editor runs (Node {c?.node ?? '…'}), in {c?.folder ?? 'your editor folder'}.</Tick>
          <Tick ok={c ? c.transcribe : null}>
            Speech-to-text on this computer{c && !c.transcribe ? ': not set up (about 1 GB). Optional: ask Claude to set it up; it asks before installing anything.' + (projects ? ' Until then, transcribe in the cloud.' : ' Claude needs it to hear what you say in your clips.') : ''}
          </Tick>
        </section>
      ) : null}

      {project ? (
        <section className="wf-card">
          <h3>
            {projects ? (
              <>
                Claude Project or Claude Code Desktop <Info>Both work on the same files as this page, in your editor folder. A Claude Project is a space in Claude with its own instructions; Claude Code Desktop is the Code tab of the Claude desktop app, opened on your editor folder.</Info>
              </>
            ) : (
              <>
                Claude Code Desktop <Info>The Code tab of the Claude desktop app, opened on your editor folder. It works on the same files as this page.</Info>
              </>
            )}
          </h3>
          <ProjectSteps name={name} />
        </section>
      ) : null}

      <section className="wf-card">
        <h3>
          Your preferences <Info>Your style and wishes (platform, captions, titles, colours, sound, tools). Claude reads them before every request. They are in Settings.</Info>
        </h3>
        <Tick ok={c ? c.choices : null}>Your personal preferences are set{c && !c.choices ? ': not yet (Settings › Your personal preferences)' : ''}</Tick>
        <Tick ok={c ? c.rules : null}>The editor rules for anyone are there</Tick>
        <Tick ok={c ? c.library : null}>The library of everything (📚 Library) is there</Tick>
        <button onClick={() => set({view: 'settings'})}>Open Settings</button>
      </section>

      <section className="wf-card">
        <h3>
          Free tools <Info>Always there, no cost beyond your Claude plan.</Info>
        </h3>
        <div className="setup-tools">
          {freeTools.map((t) => (
            <div key={t.name} className="setup-tool active">
              <b>{t.name}</b>
              <span>{t.what}</span>
              <span className="how">{t.how}</span>
            </div>
          ))}
        </div>
      </section>
      <ApiTools project={project && projects} />
    </div>
  );
};
