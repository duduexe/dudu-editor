import React, {useEffect, useState} from 'react';
import {api} from './store';
import {Markdown} from './Workflow';
import {useTools} from './tools';
import {PreferenceSections} from './PrefsSections';
import {Info} from './ui';
import {putChoices, useChoices} from './prefs';
import {hasClaudeProjects} from './AskClaude';
import {LanguageChoice} from './LanguageChoice';

// Settings tab: two parts.
// - My preferences: preferences/<user>.md, the person's own style and wishes (captions, fonts, platform, feedback).
// - Editor learning & context: EDITOR_RULES.md, how the editor must work for anyone (best practice, not personal).
// One copy of each, on the Mac: Claude Code reads both before every request, and a Claude Project thread reads the
// same files through folder access, so there is never an old copy somewhere else. The old text is kept in
// _backups/settings/ each time they saves.
type Settings = {user: string; preferences: string; rules: string; preferencesPath: string; rulesPath: string};
type Part = 'preferences' | 'rules';

const about: Record<Part, {title: string; text: string}> = {
  preferences: {
    title: 'Your personal preferences',
    text: 'Your own style and wishes: captions, fonts, colours, platform, music, paid tools, and your dated feedback. Claude follows them in every video.',
  },
  rules: {
    title: 'Editor learning & context',
    text: 'How the editor must work for anyone who uses it (best practice, not personal taste). Claude adds a dated line when it learns something new.',
  },
};

// How Claude chooses tools: their preferred tool for each kind of generated media, and what happens when
// it does not work. Saved in tool_rules.json on the Mac; every request reads it. A video's own choice (Plan tab) wins.
type ToolRules = {preferred?: Record<string, string>; mode?: 'preferred-then-best' | 'preferred-only'; notes?: string};
const ToolRulesCard: React.FC = () => {
  const [r, setR] = useState<ToolRules | null>(null);
  const [saved, setSaved] = useState('');
  const c = useChoices();
  const {providerOptions} = useTools();
  useEffect(() => {
    void api<ToolRules>('/api/toolrules').then(setR);
  }, []);
  if (!r) return <p className="note">Loading…</p>;
  const save = async (next: ToolRules) => {
    setR(next);
    await api('/api/toolrules', {method: 'PUT', body: JSON.stringify(next)});
    setSaved('Saved ✓');
    setTimeout(() => setSaved(''), 2000);
  };
  const mode = r.mode ?? 'preferred-then-best';
  return (
    <section className="wf-card tool-rules">
      <h3>
        How Claude chooses tools{' '}
        <Info>
          In each video, Claude only uses the tools you ticked in its Plan tab. Your preferred tool here only sets the order: among the ticked tools, Claude starts with your preferred one. If your preferred tool is not ticked for a video, it is
          not used there. If none of them works, Claude tells you. Claude always tells you the price and waits for your OK before a paid run.
        </Info>{' '}
        <span className="note">{saved}</span>
      </h3>
      <h4>Tools ticked in a new video</h4>
      <div className="seg">
        {(
          [
            ['free', 'Free ones and my own files'],
            ['all', 'All tools'],
          ] as const
        ).map(([v, l]) => (
          <button key={v} className={(c.toolsDefault ?? 'free') === v ? 'on' : ''} onClick={() => putChoices({toolsDefault: v})}>
            {l}
          </button>
        ))}
      </div>
      <h4>My preferred tool (tried first when it is ticked)</h4>
      <div className="wf-providers">
        {Object.entries(providerOptions).map(([k, o]) => (
          <label key={k}>
            <span>{o.label}</span>
            <select value={r.preferred?.[k] ?? 'best'} onChange={(e) => void save({...r, preferred: {...(r.preferred ?? {}), [k]: e.target.value}})}>
              <option value="best">No preference: the best ticked one for the task</option>
              {o.tools.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <h4>If my preferred tool does not work</h4>
      <div className="choices">
        <button className={`choice${mode === 'preferred-then-best' ? ' on' : ''}`} onClick={() => void save({...r, mode: 'preferred-then-best'})}>
          <b>Use the best other ticked tool</b>
          <span>Claude switches by itself to the best other tool you ticked for the video (still asking the price first). If none of them works, it tells you</span>
        </button>
        <button className={`choice${mode === 'preferred-only' ? ' on' : ''}`} onClick={() => void save({...r, mode: 'preferred-only'})}>
          <b>Ask me first</b>
          <span>A pop-up says what did not work and suggests the next ticked tool: Yes or No. If no tool works, it says so</span>
        </button>
      </div>
      <h4>Other tool preferences (optional)</h4>
      <textarea
        className="wf-text"
        rows={3}
        placeholder="For example: use the tool with the most credits left; never spend more than 2 CHF per video; for sounds, try my library first"
        value={r.notes ?? ''}
        onChange={(e) => setR({...r, notes: e.target.value})}
        onBlur={() => void save(r)}
      />
    </section>
  );
};

export const SettingsPage: React.FC = () => {
  const [s, setS] = useState<Settings | null>(null);
  const [part, setPart] = useState<Part>('preferences');
  const [draft, setDraft] = useState<string | null>(null);
  const [saved, setSaved] = useState('');
  const load = () => api<Settings>('/api/settings').then(setS);
  useEffect(() => {
    void load();
  }, []);
  if (!s) return <div className="wf-page">Loading…</div>;
  const text = s[part];
  const switchTo = (p: Part) => {
    if (draft !== null && draft !== text && !confirm('You have changes that are not saved. Leave without saving?')) return;
    setDraft(null);
    setPart(p);
  };
  const save = async () => {
    if (draft === null) return;
    await api('/api/settings', {method: 'PUT', body: JSON.stringify({part, text: draft})});
    await load();
    setDraft(null);
    setSaved('Saved ✓');
    setTimeout(() => setSaved(''), 2500);
  };
  return (
    <div className="wf-page wide settings">
      <h2>⚙ Settings</h2>
      {/* the user the language choice lives in Your personal preferences; this marker stops the page-wide
          placer in LanguageChoice.tsx from also putting it at the top of the page. */}
      <span data-language-host hidden />
      {/* the user "make it easier to see that the preferences and the editor learning are the main two tabs". */}
      <div className="settings-tabs main-tabs" role="tablist">
        {(['preferences', 'rules'] as Part[]).map((p) => (
          <button key={p} role="tab" aria-selected={part === p} className={part === p ? 'on' : ''} onClick={() => switchTo(p)}>
            <span className="main-tab-ico">{p === 'preferences' ? '🎨' : '📘'}</span>
            <span className="main-tab-text">
              <b>{about[p].title}</b>
              <small>{p === 'preferences' ? 'Your style, tools and language' : 'How the editor works for everyone'}</small>
            </span>
          </button>
        ))}
      </div>
      {/* the user how Claude chooses tools is part of My preferences, first. Since batch 8 the
          preferences are only sections of choices, each with a text box; the text below is for the editor rules. */}
      {part === 'preferences' ? (
        <>
          <LanguageChoice />
          <PreferenceSections toolRules={<ToolRulesCard />} />
        </>
      ) : null}
      {part === 'rules' ? (
      <section className="wf-card">
        <div className="settings-head">
          <div>
            <h3>
              {about[part].title}{' '}
              <Info>
                {about[part].text} Saved on your Mac in your editor folder (EDITOR_RULES.md). This is the only copy: Claude Code reads it before every request
                {hasClaudeProjects() ? ', and your Claude Project reads the same file when it has access to your editor folder.' : ', on this computer or in Claude Code Desktop.'}
              </Info>
            </h3>
          </div>
          {draft === null ? (
            <button onClick={() => setDraft(text)}>✎ Edit</button>
          ) : (
            <div className="settings-btns">
              <button className="big-btn" onClick={() => void save()}>
                Save
              </button>
              <button onClick={() => (draft === text || confirm('Forget your changes?')) && setDraft(null)}>Cancel</button>
            </div>
          )}
          {saved ? <span className="note">{saved}</span> : null}
        </div>
        {draft === null ? (
          <div className="settings-view">{text ? <Markdown text={text} /> : <p className="note">Empty for now. Press Edit to write it.</p>}</div>
        ) : (
          <textarea className="settings-edit" value={draft} onChange={(e) => setDraft(e.target.value)} rows={28} />
        )}
      </section>
      ) : null}
    </div>
  );
};
