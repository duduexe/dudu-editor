import React, {useEffect, useState} from 'react';
import {highlightStyles} from '../../src/schema';
import {api, get, useStore} from './store';
import {builtInFonts, CaptionStyleControls, FontPicker, TextStyleEditor} from './Inspector';

const highlightNames: Record<string, string> = {colour: 'Colour only', box: 'Box behind', stroke: 'Outline', glow: 'Glow', underline: 'Underline', shadow: 'Shadow'};
import {DestPicker, getDest, reloadRequests, useRequests} from './AskClaude';
import {RequestStatus} from './Workflow';
import {kitColorList, putChoices, reloadChoices, useChoices, type Choices, type NoteSection, type TitlePart} from './prefs';
import {usePresets} from './presets';
import type {Props} from './types';
import {Color, Info, Seg, Slider} from './ui';

// Settings › Your personal preferences: one card per section, choices first, then a
// small text box for what does not fit a choice. Everything is saved in preferences/<user>_choices.json; Claude reads
// the readable copy preferences/<user>.md made from it. No separate feedback list: feedback goes into these notes.

const css = (f?: string) => (!f ? '"Classic", "Noto Sans"' : f.includes(',') || f.includes('"') ? f : `"${f}"`);
const shadowCss = (s: Props, scale: number) => {
  const out: string[] = [];
  if (s.shadow?.on) out.push(`${(s.shadow.x ?? 0) * scale}px ${(s.shadow.y ?? 6) * scale}px ${(s.shadow.blur ?? 20) * scale}px ${s.shadow.color ?? 'rgba(42,26,60,0.6)'}`);
  if (s.glow?.on) out.push(`0 0 ${(s.glow.size ?? 24) * scale}px ${s.glow.color ?? '#C5A1F4'}`);
  return out.join(', ') || undefined;
};
// How a text style looks, at a smaller scale (the video is 1080 px wide).
export const textLook = (s: Props, scale = 0.42): React.CSSProperties => ({
  fontFamily: css(s.font),
  fontWeight: s.weight ?? 700,
  fontSize: (s.size ?? 64) * scale,
  color: s.color ?? '#F3EDFF',
  letterSpacing: (s.letterSpacing ?? 0) * scale,
  lineHeight: s.lineHeight ?? 1.15,
  textTransform: s.uppercase ? 'uppercase' : undefined,
  WebkitTextStroke: s.stroke?.on ? `${Math.max(1, (s.stroke.width ?? 6) * scale)}px ${s.stroke.color ?? '#452785'}` : undefined,
  paintOrder: 'stroke fill',
  textShadow: shadowCss(s, scale),
  background: s.background?.on ? s.background.color : undefined,
  padding: s.background?.on ? `${(s.background.padding ?? 24) * scale * 0.6}px ${(s.background.padding ?? 24) * scale}px` : undefined,
  borderRadius: s.background?.on ? Math.min(999, (s.background.radius ?? 20) * scale) : undefined,
  display: 'inline-block',
});

const NotesBox: React.FC<{section: NoteSection; label: string; placeholder: string}> = ({section, label, placeholder}) => {
  const c = useChoices();
  const saved = c.notes?.[section] ?? '';
  const [text, setText] = useState(saved);
  useEffect(() => setText(saved), [saved]);
  return (
    <div className="pref-notes">
      <h4>{label}</h4>
      <textarea
        className="wf-text"
        rows={Math.min(8, Math.max(2, text.split('\n').length + 1))}
        placeholder={placeholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => text !== saved && putChoices({notes: {...(c.notes ?? {}), [section]: text}})}
      />
    </div>
  );
};

const Choice = <T extends string>({value, options, onChange}: {value: T; options: [T, string][]; onChange: (v: T) => void}) => (
  <Seg value={value} options={options.map(([v, label]) => ({v, label}))} onChange={onChange} />
);

const ReferenceCard: React.FC = () => {
  const c = useChoices();
  const [projects, setProjects] = useState<{name: string}[]>([]);
  useEffect(() => {
    api<{name: string}[]>('/api/projects').then(setProjects, () => setProjects([]));
  }, []);
  const refs = c.references?.length ? c.references : c.reference ? [c.reference] : [];
  const setRefs = (list: string[]) => putChoices({references: list, reference: undefined});
  return (
    <section className="wf-card">
      <h3>
        Reference videos <Info>The videos that set your quality bar. Claude makes new videos at least this rich and reuses their effects where they fit. You can add several.</Info>
      </h3>
      <div className="ref-videos">
        {refs.map((r, i) => (
          <div key={i} className="ref-video">
            <select value={r} onChange={(e) => setRefs(refs.map((x, k) => (k === i ? e.target.value : x)))}>
              {projects.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
            <button className="x" title="Remove" onClick={() => setRefs(refs.filter((_, k) => k !== i))}>
              ×
            </button>
          </div>
        ))}
        <button disabled={!projects.length} onClick={() => setRefs([...refs, projects.find((p) => !refs.includes(p.name))?.name ?? projects[0].name])}>
          + Add a reference video
        </button>
      </div>
      <NotesBox section="reference" label="What to copy from them (and links to other videos you like)" placeholder="For example: an effect in nearly every scene, mixed-font titles with tilted pills" />
    </section>
  );
};

const PlatformCard: React.FC = () => {
  const c = useChoices();
  return (
    <section className="wf-card">
      <h3>
        Platform{' '}
        <Info>
          New videos start in this format: tall for Instagram and TikTok, horizontal for YouTube. Where things go on screen is not a preference: Claude always keeps elements inside the safe zones of the video’s platform (mostly on the left, away from the app buttons on the right).
        </Info>
      </h3>
      <div className="choices-grid">
        <span>Main platform</span>
        <Choice value={c.platform ?? 'instagram'} options={[['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['youtube', 'YouTube (horizontal)']]} onChange={(v) => putChoices({platform: v})} />
      </div>
      <NotesBox section="platform" label="Other platform preferences" placeholder="For example: TikTok carousels in 3:4" />
    </section>
  );
};

// The default caption look: the same controls as in the editor, with a preview.
const CaptionPreview: React.FC<{style: Props}> = ({style: s}) => {
  const hl = s.wordHighlight ?? {color: '#EF9C54', scale: 1.15, style: 'colour'};
  const look = textLook({...s, shadow: s.shadow ?? {}, font: s.font ?? '"Classic", "Noto Sans"'}, 0.42);
  if (s.softShadow !== false) look.textShadow = [look.textShadow, '0 3px 8px rgba(42,26,60,.6)'].filter(Boolean).join(', ');
  const hlLook: React.CSSProperties = {fontSize: `${hl.scale ?? 1}em`};
  if (hl.style === 'box') Object.assign(hlLook, {background: hl.effectColor, color: hl.color, padding: '0 6px', borderRadius: 6});
  else if (hl.style === 'underline') Object.assign(hlLook, {color: hl.color, textDecoration: `underline ${hl.effectColor}`});
  else if (hl.style === 'glow') Object.assign(hlLook, {color: hl.color, textShadow: `0 0 12px ${hl.effectColor}`});
  else if (hl.style === 'stroke') Object.assign(hlLook, {color: hl.color, WebkitTextStroke: `2px ${hl.effectColor}`});
  else Object.assign(hlLook, {color: hl.color});
  if (hl.font) hlLook.fontFamily = css(hl.font);
  if (hl.weight) hlLook.fontWeight = hl.weight;
  const mixed = s.template === 'mixed';
  return (
    <div className="pref-preview cap">
      <span style={look}>
        {mixed ? <span style={{fontFamily: '"Instrument Serif"', fontStyle: 'italic', fontWeight: 400}}>this </span> : 'this '}
        is <span style={hlLook}>how</span>
      </span>
    </div>
  );
};

const CaptionsCard: React.FC = () => {
  const c = useChoices();
  const style: Props = c.caption ?? {};
  const change = (fn: (s: Props) => void) => {
    const next = structuredClone(style);
    fn(next);
    putChoices({caption: next});
  };
  const hl = {color: '#EF9C54', scale: 1.15, style: 'colour', effectColor: '#452785', ...(style.wordHighlight ?? {})};
  const setHl = (patch: Props) => change((s) => void (s.wordHighlight = {...hl, ...patch}));
  const favs = c.captionFavourites ?? [];
  const [capPart, setCapPart] = useState<'normal' | 'highlight'>('normal');
  return (
    <section className="wf-card">
      <h3>
        Captions{' '}
        <Info>
          Your caption style for every new video, unless a video asks for another one. The same controls as in the editor. You can also style captions in the Build tab and press “★ Add as preferred style” there.
        </Info>
      </h3>
      {/* the user the normal words and the highlighted words each get their own font and style. */}
      <div className="pref-style">
        <div>
          <CaptionPreview style={style} />
          <p className="note pref-legend">
            “this is” = normal words · <b style={{color: hl.color}}>“how”</b> = highlighted word
          </p>
        </div>
        <div className="pref-controls">
          <div className="seg wide pref-cap-tabs">
            <button className={capPart === 'normal' ? 'on' : ''} onClick={() => setCapPart('normal')}>
              Normal words
            </button>
            <button className={capPart === 'highlight' ? 'on' : ''} onClick={() => setCapPart('highlight')}>
              Highlighted words
            </button>
          </div>
          {capPart === 'normal' ? (
            <>
              <div className="choices-grid">
                <span>Words per line</span>
                <Choice value={c.captionWords ?? '2-3'} options={[['1', 'One at a time'], ['2-3', '2 to 3'], ['4-6', '4 to 6']]} onChange={(v) => putChoices({captionWords: v})} />
              </div>
              <CaptionStyleControls style={style} change={(fn) => change(fn)} bottom={680} noPresets />
            </>
          ) : (
            <div className="choices-grid">
              <span>Font</span>
              <div className="pref-inline">
                <FontPicker value={hl.font || String(style.font ?? '"Classic", "Noto Sans"')} onPick={(family, file) => setHl({font: family, fontFile: file})} />
                {hl.font ? <button onClick={() => setHl({font: '', fontFile: ''})}>Same as normal words</button> : <span className="note">Same as normal words</span>}
              </div>
              <span>Weight</span>
              <select value={hl.weight ?? style.weight ?? 700} onChange={(e) => setHl({weight: Number(e.target.value)})}>
                {[300, 400, 500, 600, 700, 800, 900].map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
              <span>Colour</span>
              <Color value={hl.color} onChange={(v) => setHl({color: v})} />
              <span>Size</span>
              <Slider value={hl.scale} min={0.5} max={3} step={0.05} onChange={(v) => setHl({scale: v})} unit="x" />
              <span>Effect</span>
              <select value={hl.style} onChange={(e) => setHl({style: e.target.value})}>
                {highlightStyles.map((h) => (
                  <option key={h} value={h}>
                    {highlightNames[h] ?? h}
                  </option>
                ))}
              </select>
              {hl.style !== 'colour' ? (
                <>
                  <span>Effect colour</span>
                  <Color value={hl.effectColor} onChange={(v) => setHl({effectColor: v})} />
                </>
              ) : null}
            </div>
          )}
        </div>
      </div>
      {favs.length ? (
        <>
          <h4>Your favourite caption styles</h4>
          <div className="pref-favs">
            {favs.map((f) => (
              <span key={f.id} className="my-preset">
                <button title="Make it your preferred caption style" onClick={() => confirm(`Make “${f.name}” your preferred caption style?`) && putChoices({caption: structuredClone(f.style)})}>
                  {f.name}
                </button>
                <button className="x" title="Remove from favourites" onClick={() => confirm(`Remove “${f.name}” from your favourites?`) && putChoices({captionFavourites: favs.filter((x) => x.id !== f.id)})}>
                  ×
                </button>
              </span>
            ))}
          </div>
        </>
      ) : null}
      <NotesBox section="captions" label="Other caption preferences" placeholder="For example: one fixed height under my chin; in split screen, at the bottom of the purple panel" />
    </section>
  );
};

// Title parts (top line, big word, pills, pop words...): each with the editor's text controls.
const TitlesCard: React.FC = () => {
  const c = useChoices();
  const parts = c.titles ?? [];
  const presets = usePresets();
  const [sel, setSel] = useState('');
  const cur = parts.find((p) => p.id === sel) ?? parts[0];
  const setParts = (next: TitlePart[]) => putChoices({titles: next});
  const change = (fn: (s: Props) => void) => {
    if (!cur) return;
    const props = structuredClone(cur.props);
    fn(props);
    setParts(parts.map((p) => (p.id === cur.id ? {...p, props} : p)));
  };
  const add = () => {
    const n = window.prompt('Name of the new part (for example: Pop words, Price pill):', 'Pop words');
    if (!n?.trim()) return;
    const p = {id: Date.now().toString(36), name: n.trim().slice(0, 40), props: {font: 'Poppins', weight: 800, size: 96, color: '#F3EDFF'}};
    setParts([...parts, p]);
    setSel(p.id);
  };
  const fromPresets = () =>
    setParts([...parts, ...presets.textStyles.filter((t) => !parts.some((p) => p.name === t.name)).map((t) => ({id: `${Date.now().toString(36)}${t.id}`, name: t.name, props: structuredClone(t.props)}))]);
  return (
    <section className="wf-card">
      <h3>
        Titles and pop words{' '}
        <Info>
          Your styles for the parts of a title (top line, big word, handwritten line, pills) and for pop words. Claude uses them unless a video asks otherwise. In the Build tab, a text’s “★ Add as preferred style for…” sets one of these parts.
        </Info>
      </h3>
      <div className="pref-tabs">
        {parts.map((p) => (
          <button key={p.id} className={cur?.id === p.id ? 'on' : ''} onClick={() => setSel(p.id)}>
            {p.name}
          </button>
        ))}
        <button className="add" onClick={add}>
          + Add a part
        </button>
        {presets.textStyles.length && !parts.length ? <button onClick={fromPresets}>Start from My text styles</button> : null}
      </div>
      {cur ? (
        <div className="pref-style">
          <div className="pref-preview">
            <span style={textLook(cur.props, 0.4)}>{cur.name}</span>
          </div>
          <div className="pref-controls">
            <div className="pref-part-btns">
              <button
                onClick={() => {
                  const n = window.prompt('New name:', cur.name);
                  if (n?.trim()) setParts(parts.map((p) => (p.id === cur.id ? {...p, name: n.trim().slice(0, 40)} : p)));
                }}
              >
                Rename
              </button>
              <button onClick={() => confirm(`Remove “${cur.name}”?`) && setParts(parts.filter((p) => p.id !== cur.id))}>Remove</button>
            </div>
            <TextStyleEditor style={cur.props} change={(fn) => change(fn)} />
          </div>
        </div>
      ) : (
        <p className="note">No title parts yet. Add one, or start from your saved text styles.</p>
      )}
      <NotesBox section="titles" label="Other title preferences" placeholder="For example: pills tilted about 4 degrees, below the title on the right" />
    </section>
  );
};

const ColoursCard: React.FC = () => {
  const c = useChoices();
  const list = c.colors ?? kitColorList;
  const set = (next: NonNullable<Choices['colors']>) => putChoices({colors: next});
  return (
    <section className="wf-card">
      <h3>
        Colours and look <Info>Your brand colours. They are the colour buttons of every colour picker in the editor, and Claude only uses these (plus white and black).</Info>
      </h3>
      <div className="brand-colours">
        {list.map((col, i) => (
          <div key={i} className="brand-colour">
            <input type="color" value={/^#[0-9a-f]{6}$/i.test(col.hex) ? col.hex : '#ffffff'} onChange={(e) => set(list.map((x, k) => (k === i ? {...x, hex: e.target.value.toUpperCase()} : x)))} />
            <input value={col.name} onChange={(e) => set(list.map((x, k) => (k === i ? {...x, name: e.target.value} : x)))} />
            <code>{col.hex}</code>
            <button className="x" title="Remove" onClick={() => set(list.filter((_, k) => k !== i))}>
              ×
            </button>
          </div>
        ))}
        <button onClick={() => set([...list, {name: 'New colour', hex: '#FFFFFF'}])}>+ Add a colour</button>
      </div>
      <div className="choices-grid">
        <span>My footage</span>
        <Choice
          value={c.keepFootage === false ? 'free' : 'keep'}
          options={[
            ['keep', 'Never change its colours (filters only when I ask)'],
            ['free', 'Claude may add filters'],
          ]}
          onChange={(v) => putChoices({keepFootage: v === 'keep'})}
        />
      </div>
      <NotesBox section="look" label="Other look preferences" placeholder="For example: split screen = purple panel on top, my face below, two equal halves" />
    </section>
  );
};

const SoundCard: React.FC = () => {
  const c = useChoices();
  const sfx = c.sfx ?? 'every';
  return (
    <section className="wf-card">
      <h3>
        Sound and music <Info>Claude adds sound effects and music this way, unless a video asks otherwise. Music is always kept very low.</Info>
      </h3>
      <div className="choices-grid">
        <span>Music</span>
        <Choice value={c.music ?? 'ask'} options={[['ask', 'Only when I ask'], ['fits', 'When it fits (very low)']]} onChange={(v) => putChoices({music: v})} />
        <span>Sound effects</span>
        <Choice value={sfx} options={[['every', 'On every movement'], ['key', 'Only key moments'], ['none', 'None']]} onChange={(v) => putChoices({sfx: v})} />
        {sfx !== 'none' ? (
          <>
            <span>Their volume</span>
            <Slider value={Math.round((c.sfxVolume ?? 0.5) * 100)} min={5} max={100} onChange={(v) => putChoices({sfxVolume: v / 100})} unit="%" />
          </>
        ) : null}
      </div>
      <NotesBox section="sound" label="Other sound preferences" placeholder="For example: try my sound library first" />
    </section>
  );
};

// Fonts used in the preferences that this editor does not have: a font file needs to be added.
const useMissingFonts = () => {
  const c = useChoices();
  const userFonts = useStore((s) => s.userFonts);
  const have = new Set([...builtInFonts.map((f) => f.family.replace(/"/g, '').split(',')[0].trim()), 'Classic', 'Instrument Serif', ...userFonts.map((f) => f.family)]);
  const used = [c.caption?.font, c.caption?.wordHighlight?.font, ...(c.titles ?? []).map((t) => t.props.font)]
    .map((f) => String(f ?? '').replace(/"/g, '').split(',')[0].trim())
    .filter(Boolean);
  return [...new Set(used)].filter((f) => !have.has(f));
};

// "Add a brand kit": files or pasted text go to preferences/brand_kit/, then Claude fills the
// sections below from them and lists the fonts that are missing.
const BrandKitCard: React.FC = () => {
  const name = useStore((s) => s.name);
  const requests = useRequests();
  const [files, setFiles] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const missing = useMissingFonts();
  const last = [...requests].reverse().find((r) => r.kind === 'brandkit');
  const loadFiles = () => api<string[]>('/api/brandkit').then(setFiles, () => setFiles([]));
  useEffect(() => {
    void loadFiles();
  }, []);
  // When Claude has filled the preferences, show them.
  useEffect(() => {
    if (last?.status === 'done') reloadChoices();
  }, [last?.status]);
  const upload = async (list: FileList | null) => {
    if (!list) return;
    setBusy(true);
    for (const f of Array.from(list)) await fetch(`/api/brandkit/upload?filename=${encodeURIComponent(f.name)}`, {method: 'POST', body: f});
    setBusy(false);
    await loadFiles();
  };
  const fill = async () => {
    if (text.trim()) await api('/api/brandkit/text', {method: 'POST', body: JSON.stringify({text})});
    await api('/api/requests', {
      method: 'POST',
      body: JSON.stringify({name: get().name, kind: 'brandkit', mode: getDest() === 'project' ? 'manual' : 'auto', start: 0, end: 0, description: text.trim() ? 'See the pasted notes in the brand kit folder.' : ''}),
    });
    setText('');
    await loadFiles();
    await reloadRequests();
  };
  const fontLines = (last?.status === 'done' ? String(last.result ?? '') : '').split('\n').filter((l) => /MISSING FONT/i.test(l));
  return (
    <section className="wf-card">
      <h3>
        Add a brand kit{' '}
        <Info>
          Add your brand kit (PDF, pictures, text, or a link written below). Claude reads it and fills in the sections below: colours, caption and title fonts and styles. It keeps what the kit does not mention and tells you which
          fonts are missing.
        </Info>
      </h3>
      <div className="brandkit-row">
        <label className="brandkit-file">
          {busy ? 'Adding…' : '+ Add brand kit files'}
          <input type="file" multiple hidden accept=".pdf,.png,.jpg,.jpeg,.webp,.svg,.md,.txt,.html,.json" onChange={(e) => void upload(e.target.files)} />
        </label>
        {files.map((f) => (
          <span key={f} className="my-preset">
            <span className="brandkit-name">{f}</span>
            <button className="x" title="Remove (kept in _backups/brand_kit)" onClick={() => void api('/api/brandkit/remove', {method: 'POST', body: JSON.stringify({file: f})}).then(loadFiles)}>
              ×
            </button>
          </span>
        ))}
      </div>
      <textarea className="wf-text" rows={2} placeholder="Or paste your brand rules or a link to your brand kit here" value={text} onChange={(e) => setText(e.target.value)} />
      <div className="wf-actions">
        <DestPicker />
        <button className="big-btn" disabled={!name || (!files.length && !text.trim())} onClick={() => void fill()}>
          Fill my preferences from it
        </button>
        {!name ? <span className="note">Open a video project first (top left): the request waits in its list.</span> : null}
      </div>
      {last ? <RequestStatus r={last} /> : null}
      {missing.length || fontLines.length ? (
        <div className="missing-fonts">
          <b>⚠ Missing fonts</b>
          {missing.map((f) => (
            <span key={f}>{f}: not on this computer. Add its file with “+ Add a font file…” at the bottom of any font list.</span>
          ))}
          {fontLines.map((l, i) => (
            <span key={i}>{l.replace(/^\s*[-*]\s*/, '')}</span>
          ))}
        </div>
      ) : null}
    </section>
  );
};

export const PreferenceSections: React.FC<{toolRules: React.ReactNode}> = ({toolRules}) => (
  <>
    <BrandKitCard />
    <ColoursCard />
    {toolRules}
    <ReferenceCard />
    <PlatformCard />
    <CaptionsCard />
    <TitlesCard />
    <SoundCard />
    <section className="wf-card">
      <h3>
        Other <Info>Anything that fits none of the sections above.</Info>
      </h3>
      <NotesBox section="other" label="Other preferences" placeholder="Anything else Claude should know about your style" />
    </section>
  </>
);

