// Your personal preferences: one master file, preferences/<user>_choices.json, edited in
// Settings › Your personal preferences as sections of choices, each with a small text box for what does not fit a choice.
// preferences/<user>.md is a readable copy made from it after every change, so Claude Code and a Claude Project read the
// same thing. There is no separate feedback list: new feedback goes into the notes of the matching section.
import fs from 'node:fs';
import path from 'node:path';

export type Style = Record<string, unknown>;
export const noteSections = ['reference', 'platform', 'captions', 'titles', 'look', 'sound', 'other'] as const;
export type NoteSection = (typeof noteSections)[number];
export type Choices = {
  platform?: 'instagram' | 'tiktok' | 'youtube';
  // Caption look for a video's plan ("preferences" = the caption style below). Older files only.
  captionStyle?: string;
  music?: 'ask' | 'fits';
  toolsDefault?: 'free' | 'all';
  reference?: string;
  // Several reference videos; "reference" is the older single one.
  references?: string[];
  caption?: Style;
  captionWords?: '1' | '2-3' | '4-6';
  captionFavourites?: {id: string; name: string; style: Style}[];
  titles?: {id: string; name: string; props: Style}[];
  colors?: {name: string; hex: string}[];
  keepFootage?: boolean;
  sfx?: 'every' | 'key' | 'none';
  sfxVolume?: number;
  notes?: Partial<Record<NoteSection, string>>;
};

export const refsOf = (c: Choices) => (c.references?.length ? c.references : c.reference ? [c.reference] : []);

// No "user" in editor.config.json: "me" (2026-11-20, public copy of the editor; no personal default).
export const DEFAULT_USER = 'me';
export const userOf = (root: string) => {
  try {
    return String(JSON.parse(fs.readFileSync(path.join(root, 'editor.config.json'), 'utf8')).user || DEFAULT_USER).replace(/[^a-z0-9_-]/gi, '') || DEFAULT_USER;
  } catch {
    return DEFAULT_USER;
  }
};
export const choicesFile = (root: string) => path.join(root, 'preferences', `${userOf(root)}_choices.json`);
export const prefsMdFile = (root: string) => path.join(root, 'preferences', `${userOf(root)}.md`);
// First start: no preferences/<user>_choices.json yet, so the neutral template is used until the first change saves
// the user's own file.
export const defaultChoicesFile = (root: string) => path.join(root, 'preferences', '_default_choices.json');
export const readChoices = (root: string): Choices => {
  for (const f of [choicesFile(root), defaultChoicesFile(root)]) {
    try {
      return JSON.parse(fs.readFileSync(f, 'utf8'));
    } catch {
      // next one
    }
  }
  return {};
};
const backup = (root: string, f: string) => {
  if (!fs.existsSync(f)) return;
  const b = path.join(root, '_backups', 'settings');
  fs.mkdirSync(b, {recursive: true});
  const ext = path.extname(f);
  fs.copyFileSync(f, path.join(b, `${path.basename(f, ext)}_${new Date().toISOString().replace(/[:.]/g, '-')}${ext}`));
};
export const writeChoices = (root: string, c: Choices) => {
  const f = choicesFile(root);
  fs.mkdirSync(path.dirname(f), {recursive: true});
  backup(root, f);
  // "Where elements go" is no longer a choice: elements follow the safe zones of the platform.
  const {side: _side, ...rest} = c as Choices & {side?: string};
  fs.writeFileSync(f, JSON.stringify(rest, null, 1));
  writePrefsMd(root);
};

// Adds one dated line to the notes of a section ("Save as my preference", or Claude's feedback).
export const addNote = (root: string, section: NoteSection, text: string) => {
  const c = readChoices(root);
  const line = `- ${new Date().toISOString().slice(0, 10)}: ${text.trim().replace(/\s*\n\s*/g, ' ')}`;
  const notes = {...(c.notes ?? {})};
  notes[section] = `${(notes[section] ?? '').replace(/\s*$/, '')}\n${line}`.trim();
  writeChoices(root, {...c, notes});
  return line;
};
// Removes a line from the notes (undo of "What Claude learned"). True when found.
export const removeNote = (root: string, line: string) => {
  const c = readChoices(root);
  const want = line.trim();
  let found = false;
  const notes = Object.fromEntries(
    Object.entries(c.notes ?? {}).map(([k, v]) => {
      const lines = String(v ?? '').split('\n');
      const i = lines.findIndex((l) => l.trim() === want);
      if (i >= 0) {
        found = true;
        lines.splice(i, 1);
      }
      return [k, lines.join('\n')];
    }),
  );
  if (found) writeChoices(root, {...c, notes});
  return found;
};

// --- The readable copy -------------------------------------------------------------------------------------------
const fontName = (f: unknown) => String(f ?? '').replace(/"/g, '').split(',')[0].trim();
const onOff = (o: unknown) => !!(o && typeof o === 'object' && (o as {on?: boolean}).on);
export const describeText = (s: Style) => {
  const parts = [`${fontName(s.font) || 'Poppins'}${s.weight ? ` ${s.weight}` : ''}`, s.size ? `size ${s.size}` : '', s.color ? `colour ${s.color}` : ''];
  if (s.letterSpacing) parts.push(`letter spacing ${s.letterSpacing}`);
  if (s.uppercase) parts.push('capitals');
  if (onOff(s.shadow)) parts.push('shadow');
  if (onOff(s.stroke)) parts.push(`outline ${(s.stroke as Style).color ?? ''}`.trim());
  if (onOff(s.glow)) parts.push(`glow ${(s.glow as Style).color ?? ''}`.trim());
  if (onOff(s.background)) parts.push(`box ${(s.background as Style).color ?? ''}`.trim());
  return parts.filter(Boolean).join(', ');
};
const templates: Record<string, string> = {word: 'One word pops', sentence: 'Whole sentence pops', mixed: 'Mixed fonts'};
const lines = (t?: string) => (t ?? '').split('\n').map((l) => l.trimEnd()).filter((l) => l.trim()).map((l) => (/^\s*[-*]/.test(l) ? l : `- ${l}`));
const json = (s: unknown) => '`' + JSON.stringify(s) + '`';

export const renderPrefsMd = (root: string) => {
  const c = readChoices(root);
  const n = c.notes ?? {};
  let tools: {notes?: string} = {};
  try {
    tools = JSON.parse(fs.readFileSync(path.join(root, 'tool_rules.json'), 'utf8'));
  } catch {
    // no tool rules yet
  }
  const out: string[] = [
    '# Your personal preferences',
    '',
    `Readable copy made by the editor from Settings › Your personal preferences. The master is preferences/${userOf(root)}_choices.json: do not edit this copy, it is rewritten after every change. To save new feedback, add one dated line ("- YYYY-MM-DD: ...") to the "notes" field of the matching section in that file (reference, platform, captions, titles, look, sound, other). These are defaults: what a video asks for wins.`,
    '',
    '## Reference videos (quality bar)',
    ...(refsOf(c).length ? refsOf(c).map((r) => `- projects/${r}: new videos should be at least this rich.`) : ['- None chosen.']),
    ...lines(n.reference),
    '',
    '## Platform',
    `- Main platform: ${c.platform === 'tiktok' ? 'TikTok' : c.platform === 'youtube' ? 'YouTube (horizontal, 1920 x 1080)' : 'Instagram'}. Elements always stay inside the safe zones of the video's platform (src/brand.ts safeZones), mostly on the left side, away from the app buttons on the right.`,
    ...lines(n.platform),
    '',
    '## Captions (default for every video)',
  ];
  if (c.caption) {
    const s = c.caption;
    const hl = s.wordHighlight as Style | undefined;
    out.push(`- ${templates[String(s.template ?? 'word')] ?? s.template} template, ${describeText(s)}${s.softShadow === false ? '' : ', soft shadow'}${s.bottom !== undefined ? `, ${s.bottom} px from the bottom` : ''}.`);
    if (hl) out.push(`- Highlighted words: ${hl.style ?? 'colour'} ${hl.color ?? ''}, ${hl.scale ?? 1}x the size${hl.font ? `, font ${fontName(hl.font)}` : ''}.`);
    out.push(`- Exact style (copy it into the captions track "style"): ${json(s)}`);
  } else out.push('- No caption style chosen yet.');
  if (c.captionWords) out.push(`- Words per line: ${c.captionWords === '1' ? 'one word at a time' : c.captionWords}.`);
  for (const f of c.captionFavourites ?? []) out.push(`- Favourite caption style "${f.name}" (only when a video asks for it): ${json(f.style)}`);
  out.push(...lines(n.captions), '', '## Titles and pop words');
  for (const t of c.titles ?? []) out.push(`- ${t.name}: ${describeText(t.props)}. Exact style: ${json(t.props)}`);
  if (!c.titles?.length) out.push('- No title styles chosen yet.');
  out.push(...lines(n.titles), '', '## Colours and look');
  if (c.colors?.length) out.push(`- Brand colours: ${c.colors.map((x) => `${x.name} ${x.hex}`).join(', ')}. Use only these (plus white and black).`);
  if (c.keepFootage !== false) out.push('- Never change the colours of the footage; filters only when asked.');
  out.push(...lines(n.look), '', '## Sound and music');
  out.push(`- Music: ${c.music === 'fits' ? 'when it fits the video, always very low' : 'only when asked, always very low'}.`);
  const vol = Math.round((c.sfxVolume ?? 0.5) * 100);
  out.push(`- Sound effects: ${c.sfx === 'none' ? 'none unless asked' : c.sfx === 'key' ? `only on key moments, about ${vol}% volume` : `on every movement, about ${vol}% volume`}.`);
  out.push(...lines(n.sound), '', '## Tools');
  out.push(`- New videos tick: ${c.toolsDefault === 'all' ? 'all tools' : 'the free tools and own files (paid tools only when ticked)'}.`);
  out.push('- Order of tools and what to do when one fails: tool_rules.json.');
  out.push(...lines(tools.notes), '');
  if (lines(n.other).length) out.push('## Other', ...lines(n.other), '');
  return out.join('\n');
};
export const writePrefsMd = (root: string) => {
  if (!fs.existsSync(choicesFile(root))) return;
  const f = prefsMdFile(root);
  const text = renderPrefsMd(root);
  if (fs.existsSync(f) && fs.readFileSync(f, 'utf8') === text) return;
  fs.writeFileSync(f, text);
};
// Rewrites the copy when the master changed outside the editor (for example by Claude).
export const syncPrefsMd = (root: string) => {
  const j = choicesFile(root);
  const m = prefsMdFile(root);
  if (!fs.existsSync(j)) return;
  if (!fs.existsSync(m) || fs.statSync(j).mtimeMs > fs.statSync(m).mtimeMs) writePrefsMd(root);
};
