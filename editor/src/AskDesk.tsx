import React, {useEffect, useState} from 'react';
import {api, get, now} from './store';
import {fmt} from './ui';

// Two more tabs of the Ask Claude window, next to "Change this video":
// - Share a learning: what Claude should do more of or avoid next time. Saved at once (free, no Claude run) as a dated
//   line in the notes of the person's preferences (/api/preferences/add), which every edit reads first; they see and
//   edit them in Settings > Preferences.
// - Ask for an editor change (only when a studio setup vault is set up, see useDeskOn): a change to the editor itself.
//   Send now (one handoff line) or Add to my list, then Send all (editor/server/desk.ts).

// Whether "Ask for an editor change" is set up on this computer (GET /api/desk/status). The tab is hidden when it is not
// (public video editor, 2026-11-20). Asked once per page load.
let deskOn: Promise<boolean> | null = null;
export const useDeskOn = () => {
  const [on, setOn] = useState(false);
  useEffect(() => {
    deskOn ??= api<{on: boolean}>('/api/desk/status').then(
      (r) => !!r.on,
      () => false,
    );
    void deskOn.then(setOn);
  }, []);
  return on;
};

const SECTIONS: [string, string][] = [
  ['look', 'Look, animations and edit'],
  ['captions', 'Captions'],
  ['titles', 'Titles and text'],
  ['sound', 'Sound and music'],
  ['reference', 'Reference video'],
  ['platform', 'Platform and format'],
  ['other', 'Anything else'],
];
const KINDS: [string, string, string][] = [
  ['more', '👍 Do more of this', 'Do more of this: '],
  ['avoid', '🚫 Avoid this', 'Avoid this: '],
  ['note', '📝 Just remember', ''],
];

export const ShareLearning: React.FC = () => {
  const [kind, setKind] = useState('avoid');
  const [section, setSection] = useState('look');
  const [text, setText] = useState('');
  const name = get().name;
  const at = now();
  const [link, setLink] = useState(false);
  const [saved, setSaved] = useState<{line: string; undone?: boolean}[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const save = async () => {
    setBusy(true);
    setErr('');
    try {
      const prefix = KINDS.find((k) => k[0] === kind)?.[2] ?? '';
      const where = link && name ? ` (seen in the video "${name}" at ${fmt(at)})` : '';
      const r = await api<{line: string}>('/api/preferences/add', {method: 'POST', body: JSON.stringify({section, text: `${prefix}${text.trim()}${where}`})});
      setSaved((s) => [{line: r.line}, ...s]);
      setText('');
    } catch (e) {
      setErr(String((e as Error).message));
    }
    setBusy(false);
  };
  const undo = async (line: string) => {
    try {
      await api('/api/learned/undo', {method: 'POST', body: JSON.stringify({name: name ?? '', id: '', line, file: 'preferences'})});
      setSaved((s) => s.map((x) => (x.line === line ? {...x, undone: true} : x)));
    } catch (e) {
      setErr(String((e as Error).message));
    }
  };
  return (
    <div className="ask">
      <h2>💡 Share a learning</h2>
      <p className="note">Tell Claude what to remember for your next videos. It is saved in your preferences straight away (free, no Claude run), and every edit reads them first. See or change them any time in Settings, Preferences.</p>
      <div className="seg wide">
        {KINDS.map(([k, l]) => (
          <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>
            {l}
          </button>
        ))}
      </div>
      <div className="row">
        <span className="row-label">About</span>
        <div className="row-ctl">
          <select value={section} onChange={(e) => setSection(e.target.value)}>
            {SECTIONS.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </div>
      </div>
      <textarea
        className="bigtext"
        rows={4}
        placeholder={kind === 'more' ? 'What worked? e.g. “the quick zoom-in when I say the tool name”' : kind === 'avoid' ? 'What should not happen again? e.g. “never put text over my face”' : 'What should Claude always know? e.g. “my videos are for beginners”'}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {name ? (
        <label className="check" title="Adds the video name and the white line time, so Claude can look at the example">
          <input type="checkbox" checked={link} onChange={(e) => setLink(e.target.checked)} /> Link it to this moment ({name} at {fmt(at)})
        </label>
      ) : null}
      <div className="export-btns">
        <button disabled={busy || !text.trim()} onClick={() => void save()}>
          {busy ? 'Saving…' : 'Save the learning'}
        </button>
      </div>
      {err ? <p className="note" style={{color: 'var(--error-text)'}}>{err}</p> : null}
      {saved.length ? (
        <div className="desk-list">
          <b>Saved just now</b>
          {saved.map((s) => (
            <div key={s.line} className={`desk-item${s.undone ? ' gone' : ''}`}>
              <span>{s.line.replace(/^- \d{4}-\d{2}-\d{2}: /, '')}</span>
              {s.undone ? <span className="note">undone</span> : <button onClick={() => void undo(s.line)}>Undo</button>}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
};

type Item = {id: string; text: string; pictures: string[]; project?: string; created: string; status: 'draft' | 'sent'; sent?: string; state?: 'sent' | 'open' | 'done'; result?: string};

// Big screenshots are shrunk to 2000 px on their longest side before sending (they stay sharp enough to read).
const shrink = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const rd = new FileReader();
    rd.onerror = reject;
    rd.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const big = Math.max(img.naturalWidth, img.naturalHeight);
        if (big <= 2000 && file.size <= 3_000_000 && /^image\/(png|jpeg|webp|gif)$/.test(file.type)) return resolve(String(rd.result));
        const k = Math.min(1, 2000 / big);
        const c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * k);
        c.height = Math.round(img.naturalHeight * k);
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.9));
      };
      img.src = String(rd.result);
    };
    rd.readAsDataURL(file);
  });

export const EngineerDesk: React.FC = () => {
  const [text, setText] = useState('');
  const [pics, setPics] = useState<string[]>([]);
  const [list, setList] = useState<Item[]>([]);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState<{ok: boolean; text: string} | null>(null);
  const load = async () => {
    try {
      setList(await api<Item[]>('/api/desk/engineer'));
    } catch {
      // page server restarting
    }
  };
  // Off when the editor has no vault link (editor.config.json, 2026-11-20).
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    api<{on: boolean}>('/api/desk/status')
      .then((r) => setOn(r.on))
      .catch(() => setOn(null));
    void load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, []);
  const addPics = (files: File[]) => {
    const imgs = files.filter((f) => f.type.startsWith('image/')).slice(0, Math.max(0, 6 - pics.length));
    imgs.forEach((f) =>
      void shrink(f)
        .then((d) => setPics((p) => [...p, d]))
        .catch(() => setMsg({ok: false, text: `${f.name || 'This picture'} could not be read.`})),
    );
  };
  const picsOf = (dt: DataTransfer | null) => Array.from(dt?.files ?? []).filter((f) => f.type.startsWith('image/'));
  const post = async (action: 'send' | 'add' | 'sendAll') => {
    setBusy(action === 'add' ? 'Adding…' : 'Sending…');
    setMsg(null);
    try {
      if (action === 'sendAll') {
        const r = await api<{sent: number}>('/api/desk/engineer', {method: 'POST', body: JSON.stringify({action})});
        setMsg({ok: true, text: `Sent ${r.sent} request${r.sent === 1 ? '' : 's'} to the person who builds your editor. It starts by itself in a minute or two.`});
      } else {
        await api('/api/desk/engineer', {method: 'POST', body: JSON.stringify({action, text, pictures: pics, project: get().name ?? undefined})});
        setMsg({ok: true, text: action === 'send' ? 'Sent to the person who builds your editor. It starts by itself in a minute or two; the answer shows below when it is done.' : 'Added to your list. Send them all together when you are ready.'});
        setText('');
        setPics([]);
      }
      await load();
    } catch (e) {
      setMsg({ok: false, text: String((e as Error).message)});
    }
    setBusy('');
  };
  const remove = async (id: string) => {
    await api('/api/desk/engineer', {method: 'POST', body: JSON.stringify({action: 'remove', id})}).catch(() => null);
    await load();
  };
  const drafts = list.filter((x) => x.status === 'draft');
  const sent = list.filter((x) => x.status === 'sent').slice(-8).reverse();
  if (on === false)
    return (
      <div className="ask">
        <h2>🛠 Ask for an editor change</h2>
        <p className="note">This tab sends requests to an Obsidian vault with a control tower. It is not set up on this computer. To use it, add "vaultFolder" and "controlTowerScripts" in editor.config.json.</p>
      </div>
    );
  return (
    <div className="ask">
      <h2>🛠 Ask for an editor change</h2>
      <p className="note">For changes to the editor itself: a button that does not work, a new feature, something to fix in the page. (Changes to your video go in “Change this video”.) Your request goes to the person who builds your editor, who starts on it by itself.</p>
      <textarea
        className="bigtext"
        rows={4}
        placeholder="What should change in the editor? e.g. “the zoom slider jumps back when I let go”. Paste a screenshot here (Cmd V) to show it."
        value={text}
        onChange={(e) => setText(e.target.value)}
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
        {pics.map((p, i) => (
          <span key={i} className="ask-pic">
            <img src={p} alt="" />
            <button className="ask-pic-x" title="Remove this screenshot" onClick={() => setPics((l) => l.filter((_, j) => j !== i))}>
              ×
            </button>
          </span>
        ))}
        {pics.length < 6 ? (
          <label className="ask-pic-add" title="Add screenshots from your Mac">
            ＋ Screenshot
            <input type="file" accept="image/*" multiple hidden onChange={(e) => (addPics(Array.from(e.target.files ?? [])), (e.target.value = ''))} />
          </label>
        ) : null}
      </div>
      <div className="export-btns">
        <button disabled={!!busy || !text.trim()} onClick={() => void post('send')} title="Sends it to the person who builds your editor straight away">
          Send now
        </button>
        <button disabled={!!busy || !text.trim()} onClick={() => void post('add')} title="Keep it in your list and send it later with the others">
          ＋ Add to my list
        </button>
        {drafts.length ? (
          <button className="primary" disabled={!!busy} onClick={() => void post('sendAll')}>
            Send all {drafts.length} together
          </button>
        ) : null}
        {busy ? <span className="note">{busy}</span> : null}
      </div>
      {msg ? <p className="note" style={msg.ok ? undefined : {color: 'var(--error-text)'}}>{msg.text}</p> : null}
      {drafts.length ? (
        <div className="desk-list">
          <b>In your list (not sent yet)</b>
          {drafts.map((x) => (
            <div key={x.id} className="desk-item">
              <span>
                {x.text}
                {x.pictures.length ? <span className="note"> · {x.pictures.length} screenshot{x.pictures.length === 1 ? '' : 's'}</span> : null}
              </span>
              <button title="Take it out of the list" onClick={() => void remove(x.id)}>
                ×
              </button>
            </div>
          ))}
        </div>
      ) : null}
      {sent.length ? (
        <div className="desk-list">
          <b>Sent</b>
          {sent.map((x) => (
            <div key={x.id} className="desk-item">
              <span>
                {x.text}
                {x.state === 'done' && x.result ? <span className="note"> · {x.result}</span> : null}
              </span>
              <span className={`desk-chip ${x.state ?? 'sent'}`}>{x.state === 'done' ? '✓ Done' : 'Waiting'}</span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
};
