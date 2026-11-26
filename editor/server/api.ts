// The editing page's small local server (runs inside `npm run editor` on this computer).
// It reads and writes project files, takes in media, lists the sounds, music and fonts from
// the folders in editor.config.json, and runs the export. Nothing leaves the computer.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execSync, spawn, spawnSync, type ChildProcess} from 'node:child_process';
import type {IncomingMessage, ServerResponse} from 'node:http';
import type {Plugin} from 'vite';
import {makeVoiceFx, voiceEffects, type VoiceEffect} from './voicefx';
import {montageParts, partsBuilt, promptFor, readCoverStyle, readPlan, readRequests, runNext, writeRequests, type Req as AskReq} from './requests';
import {addNote, choicesFile, noteSections, readChoices, removeNote, syncPrefsMd, userOf, writeChoices, type NoteSection} from './prefs';
import {claudeProjectsOn, readEditorConfig} from './config';
import {saveHistory, startAutoSave} from './history';
import {pipeline} from 'node:stream';

type Req = IncomingMessage & {url: string};
type Config = {duduFolder: string; fontsFolder: string; musicFolder: string; soundsFolder: string};

const AUDIO = ['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.aiff', '.aif'];
const VIDEO = ['.mp4', '.mov', '.m4v', '.webm'];
const IMAGE = ['.png', '.jpg', '.jpeg', '.webp', '.gif'];
const FONT = ['.ttf', '.otf', '.woff', '.woff2'];

const kindOf = (file: string) => {
  const e = path.extname(file).toLowerCase();
  return VIDEO.includes(e) ? 'video' : AUDIO.includes(e) ? 'audio' : IMAGE.includes(e) ? 'image' : FONT.includes(e) ? 'font' : 'other';
};
const safeName = (s: string) => s.normalize('NFKD').replace(/[^\w.\- ]+/g, '').replace(/\s+/g, '_').slice(0, 120) || 'file';
// All audio files in a folder and its subfolders. `group` is the subfolder name ('' at the top).
const audioIn = (dir: string) => {
  const walk = (d: string): string[] => fs.readdirSync(d, {withFileTypes: true}).flatMap((e) => (e.name.startsWith('.') ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  return fs.existsSync(dir) ? walk(dir).filter((f) => kindOf(f) === 'audio').map((f) => ({name: path.basename(f), path: f, group: path.relative(dir, path.dirname(f)).replace(/:/g, '/').trim()})) : [];
};
const home = (p: string) => (p.startsWith('~') ? path.join(os.homedir(), p.slice(1)) : p);
// Who uses the editor ("user" in editor.config.json): their preferences are preferences/<user>.md. Not set = "me" (prefs.ts).
const settingsUser = (root: string) => userOf(root);
// A folder path pasted from Terminal or Finder: no quotes, no backslash escapes ("My\\ Videos" -> "My Videos").
const cleanFolderPath = (p: string) => p.trim().replace(/^['"]|['"]$/g, '').replace(/\\(.)/g, '$1').replace(/\/+$/, '');

// Folders from editor.config.json. duduFolder = an optional phone folder (for example an iCloud Drive folder): exports
// are copied to its "Video Files/<project>/Output". Not set = no phone copy. Fonts, music and sounds default to folders
// inside the editor (Audio/Music, Audio/Sound Effects, Fonts).
const readConfig = (root: string): Config => {
  const c = readEditorConfig(root) as Record<string, string | undefined>;
  const set = (v: unknown) => (typeof v === 'string' && v.trim() ? home(v.trim()) : '');
  return {
    duduFolder: set(c.duduFolder),
    fontsFolder: set(c.fontsFolder) || path.join(root, 'Fonts'),
    musicFolder: set(c.musicFolder) || path.join(root, 'Audio', 'Music'),
    soundsFolder: set(c.soundsFolder) || path.join(root, 'Audio', 'Sound Effects'),
  };
};
// The phone folder's name for the page ("phone"), or '' when there is no phone copy.
const phoneFolderName = (root: string) => {
  const d = readConfig(root).duduFolder;
  return d && fs.existsSync(d) ? path.basename(d) : '';
};

const TYPES: Record<string, string> = {
  '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4',
  '.aac': 'audio/aac', '.ogg': 'audio/ogg', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.svg': 'image/svg+xml', '.json': 'application/json', '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff': 'font/woff', '.woff2': 'font/woff2',
};
// Streams a file, with byte ranges so videos can be scrubbed.
const serveFile = (p: string, req: IncomingMessage, res: ServerResponse) => {
  const size = fs.statSync(p).size;
  const range = /bytes=(\d*)-(\d*)/.exec(req.headers.range ?? '');
  res.setHeader('Content-Type', TYPES[path.extname(p).toLowerCase()] ?? 'application/octet-stream');
  res.setHeader('Accept-Ranges', 'bytes');
  if (range) {
    const a = range[1] ? Number(range[1]) : 0;
    const b = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    res.statusCode = 206;
    res.setHeader('Content-Range', `bytes ${a}-${b}/${size}`);
    res.setHeader('Content-Length', b - a + 1);
    sendStream(fs.createReadStream(p, {start: a, end: b}), res);
  } else {
    res.setHeader('Content-Length', size);
    sendStream(fs.createReadStream(p), res);
  }
};
// pipeline closes the file when the page stops the request (it does that all the time while scrubbing a video).
// With .pipe the file stayed open: after 10 days the server had about 11,000 open files and could no longer start
// ffmpeg (voice effects and storyboard pictures failed with EBADF, found 2026-11-04).
const sendStream = (file: fs.ReadStream, res: ServerResponse) => pipeline(file, res, () => undefined);

// Setup tab: keys typed on the page go in ~/.zshenv (only this user can read it).
const saveKey = (name: string, value: string | null) => {
  const file = path.join(os.homedir(), '.zshenv');
  const old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter((l) => l && !l.startsWith(`export ${name}=`)) : [];
  fs.writeFileSync(file, [...old, ...(value ? [`export ${name}='${value}'`] : [])].join('\n') + '\n', {mode: 0o600});
  fs.chmodSync(file, 0o600);
  if (value) process.env[name] = value;
  else delete process.env[name];
};
// Tools someone adds in the Setup tab: {id, name, docs, env, kinds} in custom_tools.json. Their script is scripts/tools/<id>.mjs.
type CustomTool = {id: string; name: string; docs: string; env: string; kinds: string[]};
const readCustomTools = (root: string): CustomTool[] => {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, 'custom_tools.json'), 'utf8'));
  } catch {
    return [];
  }
};
// The editor's paid tools come from data (public video editor, 2026-11-20): tools.json (the tools this copy of the editor
// starts with; none in a fresh copy) plus custom_tools.json (added in the Setup tab). The code itself only knows the free
// ones (claude, library). Each tool joins the pickers of the kinds it makes (Plan, Settings, cover maker).
type DataTool = {
  id: string; name: string; labels?: Record<string, string>; kinds?: string[]; what?: string; cost?: string; how?: string; docs?: string;
  env: string | string[]; mcp?: string; script?: string; keyCheck?: {url: string; header: string; company?: string}; keyFormat?: {contains: string; error: string};
  coverPrice?: string; coverApproved?: string; coverButton?: string; coverDefault?: boolean; custom?: boolean;
  coverRun?: {allowedTools?: string[]; steps?: string[]}; // read by requests.ts for Picture Cover runs, not sent to the page
};
const readToolsFile = (root: string): {tools: DataTool[]; order: Record<string, string[]>} => {
  try {
    const j = JSON.parse(fs.readFileSync(path.join(root, 'tools.json'), 'utf8'));
    return {tools: Array.isArray(j.tools) ? j.tools : [], order: j.order ?? {}};
  } catch {
    return {tools: [], order: {}};
  }
};
const allTools = (root: string): DataTool[] => {
  const base = readToolsFile(root).tools;
  return [...base, ...readCustomTools(root).filter((t) => !base.some((b) => b.id === t.id)).map((t) => ({...t, custom: true}))];
};
const envNames = (t: DataTool) => (Array.isArray(t.env) ? t.env : [t.env]).filter(Boolean);
const keyNameOf = (root: string, tool: string) => {
  const t = allTools(root).find((x) => x.id === tool);
  return t ? envNames(t)[0] : undefined;
};
// Editor history: saveHistory and the 30 minute timer live in ./history (2026-11-20, editor slow).
// A copy of the editor started before a key was saved still finds it.
const loadSavedKeys = () => {
  try {
    for (const m of fs.readFileSync(path.join(os.homedir(), '.zshenv'), 'utf8').matchAll(/^export ([A-Z][A-Z0-9_]*)='([^']*)'$/gm)) process.env[m[1]] = m[2];
  } catch {
    // no saved keys yet
  }
};
// Keys and connectors change this computer's settings, so only the editor's own page may ask, never another website.
const fromEditorPage = (req: IncomingMessage) => {
  try {
    const o = new URL(req.headers.origin ?? '');
    return ['localhost', '127.0.0.1', '[::1]'].includes(o.hostname) && o.host === req.headers.host;
  } catch {
    return false;
  }
};
const runClaude = (args: string[], cwd: string) =>
  new Promise<{ok: boolean; out: string}>((resolve) => {
    const env = {...process.env, PATH: `${process.env.HOME}/.local/bin:/opt/homebrew/bin:/usr/local/bin:${process.env.PATH}`};
    const p = spawn('claude', args, {cwd, env});
    let out = '';
    const t = setTimeout(() => p.kill('SIGTERM'), 30000);
    p.stdout.on('data', (b: Buffer) => (out += b.toString()));
    p.stderr.on('data', (b: Buffer) => (out += b.toString()));
    p.on('error', () => (clearTimeout(t), resolve({ok: false, out: ''})));
    p.on('close', (code) => (clearTimeout(t), resolve({ok: code === 0, out})));
  });

const send = (res: ServerResponse, status: number, body: unknown) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
};
const readBody = (req: IncomingMessage) =>
  new Promise<string>((resolve, reject) => {
    let data = '';
    req.setEncoding('utf8');
    req.on('data', (c) => (data += c));
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });

// Media info with Remotion's own ffprobe (no separate install needed).
const probe = (root: string, file: string) => {
  const r = spawnSync('npx', ['remotion', 'ffprobe', '-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file], {cwd: root, encoding: 'utf8', maxBuffer: 1 << 24});
  const text = r.stdout ?? '';
  const start = text.indexOf('{');
  if (start < 0) return null;
  try {
    const j = JSON.parse(text.slice(start));
    const v = (j.streams ?? []).find((s: {codec_type: string}) => s.codec_type === 'video');
    const rot = Number(v?.side_data_list?.find((d: {rotation?: number}) => d.rotation !== undefined)?.rotation ?? v?.tags?.rotate ?? 0);
    const turned = Math.abs(rot) === 90 || Math.abs(rot) === 270;
    return {
      duration: Number(j.format?.duration ?? 0),
      width: v ? (turned ? v.height : v.width) : 0,
      height: v ? (turned ? v.width : v.height) : 0,
      codec: v?.codec_name ?? '',
      transfer: v?.color_transfer ?? '',
      fps: v?.avg_frame_rate ?? '',
    };
  } catch {
    return null;
  }
};

// Phone videos (4K, HEVC, HDR) are turned into a 1080 wide H.264 copy that plays smoothly in the
// page and renders reliably. Pixel colours are not changed: HDR (HLG) clips only get their colour
// labels set to standard.
// A tracked run (the export's helper steps) lives in its own process group so "Cancel export" can stop all of it.
const run = (cmd: string, args: string[], cwd: string, track?: Set<ChildProcess>) =>
  new Promise<{code: number; err: string}>((resolve) => {
    const p = spawn(cmd, args, {cwd, detached: !!track});
    if (track) {
      track.add(p);
      p.on('close', () => track.delete(p));
    }
    let err = '';
    p.stderr.on('data', (b: Buffer) => (err = (err + b.toString()).slice(-4000)));
    p.on('close', (code) => resolve({code: code ?? 1, err}));
  });

const prepareVideo = async (root: string, file: string, info: NonNullable<ReturnType<typeof probe>>) => {
  const needs = info.codec !== 'h264' || info.width > 1080 || info.transfer === 'arib-std-b67';
  if (!needs) return file;
  const out = file.replace(/\.[^.]+$/, '') + '_1080.mp4';
  const filters = [`scale=${info.width >= info.height ? -2 : 1080}:${info.width >= info.height ? 1080 : -2}`];
  if (info.transfer === 'arib-std-b67' || info.transfer === 'smpte2084') filters.push('setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709');
  const r = await run(
    'npx',
    ['remotion', 'ffmpeg', '-y', '-i', file, '-vf', filters.join(','), '-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out],
    root,
  );
  if (r.code !== 0 || !fs.existsSync(out)) {
    console.error('[editor] video conversion failed', r.err);
    return file;
  }
  // The original is kept (media/originals/) so "Save video" can export at its full size.
  const keep = path.join(path.dirname(file), 'originals', path.basename(file));
  fs.mkdirSync(path.dirname(keep), {recursive: true});
  fs.renameSync(file, keep);
  return out;
};

type Original = {original: string; origWidth: number; origHeight: number};

// Font files in them Fonts folder, also the ones inside .zip files (read with macOS's unzip, the zip
// itself is left as it is). `group` is the subfolder (Handwritten, Titles...).
const fontFamily = (file: string) =>
  path
    .basename(file)
    .replace(/\.[^.]+$/, '')
    .replace(/-[A-Za-z0-9]{3,6}$/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim();
const collectFonts = (fontsFolder: string, userDir: string) => {
  const out: {family: string; file: string; group: string}[] = [];
  if (!fs.existsSync(fontsFolder)) return out;
  const walk = (d: string): string[] => fs.readdirSync(d, {withFileTypes: true}).flatMap((e) => (e.name.startsWith('.') ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  const add = (family: string, name: string, group: string) => {
    if (out.some((f) => f.family === family)) return;
    out.push({family, file: `assets/fonts/user/${name}`, group});
  };
  const files = walk(fontsFolder);
  // Finder shows a ":" in a folder name as "/".
  const groupOf = (f: string) => path.relative(fontsFolder, path.dirname(f)).split(path.sep)[0].replace(/:/g, '/').trim();
  // .ttf before .otf when a font comes in both
  const order = (f: string) => (f.toLowerCase().endsWith('.ttf') ? 0 : 1);
  for (const f of files.filter((x) => kindOf(x) === 'font').sort((a, b) => order(a) - order(b))) {
    const name = safeName(path.basename(f));
    if (!fs.existsSync(path.join(userDir, name))) fs.copyFileSync(f, path.join(userDir, name));
    // Loose font files keep their full file name as family (projects already use them by that name).
    add(path.basename(f).replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '), name, groupOf(f));
  }
  for (const z of files.filter((x) => x.toLowerCase().endsWith('.zip'))) {
    const group = groupOf(z);
    const list = spawnSync('unzip', ['-Z1', z], {encoding: 'utf8'});
    const entries = (list.stdout ?? '')
      .split('\n')
      .map((e) => e.trim())
      .filter((e) => e && !e.startsWith('__MACOSX') && !path.basename(e).startsWith('.') && kindOf(e) === 'font')
      .sort((a, b) => order(a) - order(b));
    for (const e of entries) {
      const name = safeName(path.basename(e));
      const target = path.join(userDir, name);
      if (!fs.existsSync(target)) {
        const r = spawnSync('unzip', ['-p', z, e], {maxBuffer: 64 << 20});
        if (r.status !== 0 || !r.stdout?.length) continue;
        fs.writeFileSync(target, r.stdout);
      }
      add(fontFamily(e), name, group);
    }
  }
  return out;
};

export const apiPlugin = (root: string): Plugin => {
  const pub = path.join(root, 'public');
  const projects = path.join(root, 'projects');
  const mediaDir = path.join(pub, 'media');
  const indexFile = path.join(mediaDir, 'index.json');
  fs.mkdirSync(projects, {recursive: true});
  fs.mkdirSync(mediaDir, {recursive: true});

  const mediaIndex = (): Record<string, {kind: string; duration: number; width: number; height: number; name: string; added: string; tab?: string; from?: string; [k: string]: unknown}> =>
    fs.existsSync(indexFile) ? JSON.parse(fs.readFileSync(indexFile, 'utf8')) : {};
  const saveIndex = (idx: object) => fs.writeFileSync(indexFile, JSON.stringify(idx, null, 1));
  // Registers a file inside public/ (any folder) with its kind and length.
  const register = (rel: string, name: string) => {
    const idx = mediaIndex();
    if (!idx[rel]) {
      const info = probe(root, path.join(pub, rel));
      idx[rel] = {kind: kindOf(rel), duration: info?.duration ?? 0, width: info?.width ?? 0, height: info?.height ?? 0, name, added: new Date().toISOString()};
      saveIndex(idx);
    }
    return {src: rel, ...idx[rel]};
  };

  // A new file in public/media/: a phone video gets its lighter 1080p copy (colours untouched), then it is listed.
  // `from` = the file it was copied from in one of their plan folders (Build > Media shows it as added).
  const takeIn = async (target: string, rel: string, name: string, from?: string) => {
    let original: Original | null = null;
    if (kindOf(rel) === 'video') {
      const info = probe(root, target);
      if (info) {
        const made = path.relative(pub, await prepareVideo(root, target, info)).split(path.sep).join('/');
        if (made !== rel) original = {original: path.join(path.dirname(target), 'originals', path.basename(target)), origWidth: info.width, origHeight: info.height};
        rel = made;
      }
    }
    const m = register(rel, name);
    if (original || from) {
      const idx = mediaIndex();
      Object.assign(idx[rel], original ?? {}, from ? {from} : {});
      saveIndex(idx);
    }
    return {...m, ...(original ?? {}), ...(from ? {from} : {})};
  };
  // Their media folders of a video (Plan > Your clips, the user several folders). Older plans have one.
  const planFolders = (projectName: string) => {
    const plan = readPlan(path.join(projects, safeName(projectName))) as {footageFolder?: string; footageFolders?: string[]};
    const list = plan.footageFolders?.length ? plan.footageFolders : plan.footageFolder ? [plan.footageFolder] : [];
    return [...new Set(list.map((f) => path.resolve(home(f))))];
  };
  // Only files inside one of the video's folders can be read by the page.
  const inPlanFolder = (projectName: string, file: string) => {
    const p = path.resolve(file);
    return planFolders(projectName).some((f) => p.startsWith(f + path.sep)) && fs.existsSync(p) && fs.statSync(p).isFile() ? p : null;
  };

  const projectFile = (name: string) => path.join(projects, safeName(name), 'project.json');
  const stamp = (f: string) => (fs.existsSync(f) ? fs.statSync(f).mtimeMs : 0);

  // progress: how far the export is (0 to 1), what it is doing and the time left Remotion estimates.
  type ExportProgress = {pct: number; stage: 'prepare' | 'render' | 'encode' | 'cover' | 'done'; step: number; steps: number; remaining: string};
  type Preset = {id: string; name: string; props: Record<string, unknown>};
  const presetsFile = path.join(root, 'presets.json');
  const readPresets = (): {filters: Preset[]; textStyles: Preset[]} => {
    try {
      const j = JSON.parse(fs.readFileSync(presetsFile, 'utf8'));
      return {filters: j.filters ?? [], textStyles: j.textStyles ?? []};
    } catch {
      return {filters: [], textStyles: []};
    }
  };
  const writePresets = (p: object) => fs.writeFileSync(presetsFile, JSON.stringify(p, null, 1));
  // Copy of the last export on their phone (see copyToPhone below).
  // label = the phone folder's name shown in the Export window (for example "phone").
  type PhoneCopy = {state: 'none' | 'copying' | 'done' | 'ask' | 'failed'; name: string; project: string; folder: string; created: boolean; copied: string[]; error: string; choices: string[]; pending: string[]; label: string};
  const noPhoneCopy = (): PhoneCopy => ({state: 'none', name: '', project: '', folder: '', created: false, copied: [], error: '', choices: [], pending: [], label: ''});
  const exportJob: {running: boolean; log: string; files: string[]; out: string; saved: string; savedList: string[]; progress: ExportProgress; phone: PhoneCopy} = {
    running: false,
    log: '',
    files: [],
    out: '',
    saved: '',
    savedList: [],
    progress: {pct: 0, stage: 'prepare', step: 0, steps: 1, remaining: ''},
    phone: noPhoneCopy(),
  };

  // Every export is also copied to the phone folder when duduFolder is set (the user, Rules for every agent
  // rule 6 since 2026-11-08): <duduFolder>/Video Files/<project>/Output, as a new YYMMDD_name_vNN file. The master stays
  // in exports/. Never overwrites (next version number), never deletes. Quick drafts are not copied. No duduFolder = off.
  // DUDU_TEST_VIDEO_FILES = another folder for tests, so a test never writes in the real phone folder.
  const videoFilesDir = () => process.env.DUDU_TEST_VIDEO_FILES || (phoneFolderName(root) ? path.join(readConfig(root).duduFolder, 'Video Files') : '');
  const phoneProjects = () => {
    const d = videoFilesDir();
    return fs.existsSync(d) ? fs.readdirSync(d, {withFileTypes: true}).filter((e) => e.isDirectory() && !/^[._]/.test(e.name)).map((e) => e.name).sort() : [];
  };
  // A project folder name they picks or types: one plain folder name, nothing hidden.
  const cleanPhoneProject = (s: unknown) => {
    const t = String(s ?? '').trim();
    return t && t.length <= 80 && !/[/\\:]/.test(t) && !/^[._]/.test(t) ? t : '';
  };
  // Which iCloud project a video belongs to: their choice (plan.json phoneProject), else the Video Files folder its
  // clips come from (Plan > Your clips, for example "Video Files/Reel Library/Input"), else the same name
  // ("261102_Sort_Me" = "Sort Me"). '' = unknown: the Export window asks them.
  const phoneProjectOf = (name: string) => {
    const chosen = cleanPhoneProject((readPlan(path.join(projects, safeName(name))) as {phoneProject?: string}).phoneProject);
    if (chosen) return chosen;
    if (!videoFilesDir()) return '';
    const base = path.resolve(videoFilesDir());
    for (const f of planFolders(name)) if (f.startsWith(base + path.sep)) return path.relative(base, f).split(path.sep)[0];
    const words = (s: string) => s.toLowerCase().replace(/^\d{6}_/, '').replace(/[_\s-]+/g, ' ').trim();
    return phoneProjects().find((p) => words(p) === words(name)) ?? '';
  };
  // 261106_Reel_Library_Phone_instagram_1080x1920_v03.mp4 exported on 8 Nov -> 261108_Reel_Library_Phone_instagram_1080x1920_v01.mp4
  // (v02, v03... when that name is already there, also as a file iCloud has not downloaded: ".<name>.icloud").
  const phoneName = (file: string, dir: string) => {
    const ext = path.extname(file);
    const stem = path.basename(file, ext).replace(/^\d{6}_/, '').replace(/_v\d+$/, '');
    const d = new Date();
    const today = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const taken = (n: string) => fs.existsSync(path.join(dir, n)) || fs.existsSync(path.join(dir, `.${n}.icloud`));
    let v = 1;
    const at = () => `${today}_${stem}_v${String(v).padStart(2, '0')}${ext}`;
    while (taken(at())) v++;
    return at();
  };
  const copyToPhone = async (name: string, files: string[]) => {
    if (!videoFilesDir()) return void (exportJob.phone = noPhoneCopy());
    const project = phoneProjectOf(name);
    exportJob.phone = {...noPhoneCopy(), name, project, choices: phoneProjects(), pending: files, label: process.env.DUDU_TEST_VIDEO_FILES ? 'test folder' : phoneFolderName(root)};
    if (!files.length) return void (exportJob.phone.state = 'none');
    if (!project) return void (exportJob.phone.state = 'ask');
    const folder = path.join(videoFilesDir(), project, 'Output');
    Object.assign(exportJob.phone, {state: 'copying', folder, created: !fs.existsSync(folder)});
    try {
      fs.mkdirSync(folder, {recursive: true});
      for (const f of files) {
        const target = path.join(folder, phoneName(f, folder));
        // COPYFILE_EXCL: refuses to replace a file that appeared in the meantime.
        await fs.promises.copyFile(f, target, fs.constants.COPYFILE_EXCL);
        exportJob.phone.copied.push(path.basename(target));
      }
      exportJob.phone.state = 'done';
      exportJob.phone.pending = [];
    } catch (e) {
      Object.assign(exportJob.phone, {state: 'failed', error: String((e as Error).message ?? e).slice(0, 300)});
      // What was already copied is not copied twice when they tries again.
      exportJob.phone.pending = files.slice(exportJob.phone.copied.length);
    }
  };

  // Cancel export: everything the running export started (its steps and the render with its browser) is stopped together.
  const exportProcs = new Set<ChildProcess>();
  let exportCancelled = false;
  const killExport = (sig: NodeJS.Signals) => {
    for (const p of exportProcs) {
      try {
        if (p.pid) process.kill(-p.pid, sig);
      } catch {
        try {
          p.kill(sig);
        } catch {
          // already gone
        }
      }
    }
  };

  const routes: Record<string, (req: Req, res: ServerResponse, q: URLSearchParams) => Promise<void> | void> = {
    'GET /api/projects': (_req, res) => {
      const list = fs
        .readdirSync(projects)
        .filter((d) => !d.endsWith('__cover') && fs.existsSync(path.join(projects, d, 'project.json')))
        .map((d) => ({name: d, modified: stamp(path.join(projects, d, 'project.json'))}))
        .sort((a, b) => b.modified - a.modified);
      send(res, 200, list);
    },
    // My projects: their folders and which project is in which, in projects/_folders.json.
    // Only names are stored; the project folders themselves never move.
    'GET /api/folders': (_req, res) => {
      const f = path.join(projects, '_folders.json');
      send(res, 200, fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {folders: [], of: {}});
    },
    'PUT /api/folders': async (req, res) => {
      const j = JSON.parse(await readBody(req));
      const clean = (x: unknown) => String(x ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 40);
      const folders = [...new Set((Array.isArray(j.folders) ? j.folders : []).map(clean).filter(Boolean))] as string[];
      const of: Record<string, string> = {};
      for (const [k, v] of Object.entries(j.of ?? {})) if (folders.includes(clean(v)) && fs.existsSync(path.join(projects, safeName(k)))) of[safeName(k)] = clean(v);
      fs.writeFileSync(path.join(projects, '_folders.json'), JSON.stringify({folders, of}, null, 1));
      send(res, 200, {folders, of});
    },
    'GET /api/project': (_req, res, q) => {
      const f = projectFile(q.get('name') ?? '');
      if (!fs.existsSync(f)) return send(res, 404, {error: 'No such project'});
      send(res, 200, {timeline: JSON.parse(fs.readFileSync(f, 'utf8')), stamp: stamp(f)});
    },
    'GET /api/stamp': (_req, res, q) => send(res, 200, {stamp: stamp(projectFile(q.get('name') ?? ''))}),
    'PUT /api/project': async (req, res, q) => {
      const f = projectFile(q.get('name') ?? '');
      const body = await readBody(req);
      JSON.parse(body); // refuse broken files
      fs.mkdirSync(path.dirname(f), {recursive: true});
      fs.writeFileSync(f, body);
      send(res, 200, {stamp: stamp(f)});
    },
    'POST /api/project/new': async (req, res) => {
      const {name, video} = JSON.parse(await readBody(req));
      const f = projectFile(name);
      if (fs.existsSync(f)) return send(res, 409, {error: 'A project with this name already exists'});
      const tracks: object[] = [];
      if (video) tracks.push({id: 'video', kind: 'video', items: [{id: 'clip-1', start: 0, duration: video.duration, props: {src: video.src, trimStart: 0, volume: 1, speed: 1, zooms: []}}]});
      else tracks.push({id: 'video', kind: 'video', items: []});
      tracks.push({id: 'captions', kind: 'captions', items: []}, {id: 'text', kind: 'graphics', items: []}, {id: 'sfx', kind: 'audio', items: []});
      fs.mkdirSync(path.dirname(f), {recursive: true});
      fs.writeFileSync(f, JSON.stringify({version: 1, format: {...(readChoices(root).platform === 'youtube' ? {width: 1920, height: 1080} : {width: 1080, height: 1920}), fps: 30}, tracks}, null, 1));
      send(res, 200, {name: safeName(name)});
    },
    // Delete a project: the folder moves to projects/.trash/ (never erased), so it can be restored.
    'POST /api/project/delete': async (req, res) => {
      const name = safeName(JSON.parse(await readBody(req)).name ?? '');
      const dir = path.join(projects, name);
      if (!name || !fs.existsSync(path.join(dir, 'project.json'))) return send(res, 404, {error: 'No such project'});
      const trash = path.join(projects, '.trash');
      fs.mkdirSync(trash, {recursive: true});
      const stampName = `${name}__${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}`;
      fs.renameSync(dir, path.join(trash, stampName));
      send(res, 200, {ok: true});
    },
    // Rename a project. Moves projects/<old> to projects/<new> and
    // keeps what hangs on the name: its My projects folder, its exports folder, and its phone folder (written into
    // plan.json when it was only guessed from the name). Refused while Claude or an export works on it.
    'POST /api/project/rename': async (req, res) => {
      const body = JSON.parse(await readBody(req));
      const from = safeName(body.from ?? '');
      const to = safeName(String(body.to ?? '').trim());
      const dir = path.join(projects, from);
      if (!from || !fs.existsSync(path.join(dir, 'project.json'))) return send(res, 404, {error: 'No such project'});
      if (!String(body.to ?? '').trim() || to === 'file' || to.startsWith('.') || to.startsWith('_')) return send(res, 400, {error: 'Please type a name'});
      if (to === from) return send(res, 200, {name: to});
      if (fs.existsSync(path.join(projects, to)) && to.toLowerCase() !== from.toLowerCase()) return send(res, 409, {error: 'A video with this name already exists'});
      if (readRequests(dir).some((r) => r.status === 'working' || r.status === 'queued')) return send(res, 409, {error: 'Claude is working on this video. Rename it when the request is done.'});
      if (exportJob.running && exportJob.out && path.basename(exportJob.out) === from) return send(res, 409, {error: 'This video is exporting. Rename it when the export is done.'});
      const phone = phoneProjectOf(from);
      const plan = readPlan(dir) as {phoneProject?: string};
      if (phone && !cleanPhoneProject(plan.phoneProject)) fs.writeFileSync(path.join(dir, 'plan.json'), JSON.stringify({...plan, phoneProject: phone}, null, 1));
      // Two steps so a change of capitals only (sort_me -> Sort_Me) also works on the Mac's disk.
      const tmp = path.join(projects, `.renaming_${process.pid}_${from}`);
      fs.renameSync(dir, tmp);
      fs.renameSync(tmp, path.join(projects, to));
      const exp = path.join(root, 'exports', from);
      const expTo = path.join(root, 'exports', to);
      if (fs.existsSync(exp) && (!fs.existsSync(expTo) || to.toLowerCase() === from.toLowerCase())) {
        const t2 = path.join(root, 'exports', `.renaming_${process.pid}_${from}`);
        fs.renameSync(exp, t2);
        fs.renameSync(t2, expTo);
      }
      const ff = path.join(projects, '_folders.json');
      if (fs.existsSync(ff)) {
        const d = JSON.parse(fs.readFileSync(ff, 'utf8')) as {folders: string[]; of: Record<string, string>};
        if (d.of?.[from]) {
          d.of[to] = d.of[from];
          delete d.of[from];
          fs.writeFileSync(ff, JSON.stringify(d, null, 1));
        }
      }
      send(res, 200, {name: to});
    },
    'GET /api/trash': (_req, res) => {
      const trash = path.join(projects, '.trash');
      const list = fs.existsSync(trash) ? fs.readdirSync(trash).filter((d) => fs.existsSync(path.join(trash, d, 'project.json'))) : [];
      send(res, 200, list.sort().reverse().map((d) => ({entry: d, name: d.replace(/__\d+$/, ''), deleted: d.split('__').pop()})));
    },
    'POST /api/project/restore': async (req, res) => {
      const entry = path.basename(JSON.parse(await readBody(req)).entry ?? '');
      const from = path.join(projects, '.trash', entry);
      if (!entry || !fs.existsSync(from)) return send(res, 404, {error: 'Not found'});
      let name = entry.replace(/__\d+$/, '');
      if (fs.existsSync(path.join(projects, name))) name = `${name}_restored`;
      let n = 2;
      while (fs.existsSync(path.join(projects, name))) name = `${entry.replace(/__\d+$/, '')}_restored${n++}`;
      fs.renameSync(from, path.join(projects, name));
      send(res, 200, {name});
    },
    // Versions: a copy of the project file, numbered v01, v02...
    'GET /api/versions': (_req, res, q) => {
      const dir = path.join(projects, safeName(q.get('name') ?? ''), 'versions');
      send(res, 200, fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort() : []);
    },
    'POST /api/version': (_req, res, q) => {
      const name = safeName(q.get('name') ?? '');
      const dir = path.join(projects, name, 'versions');
      fs.mkdirSync(dir, {recursive: true});
      const n = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).length + 1;
      const file = `${name}_v${String(n).padStart(2, '0')}.json`;
      fs.copyFileSync(projectFile(name), path.join(dir, file));
      send(res, 200, {file});
    },
    'GET /api/version': (_req, res, q) => {
      const f = path.join(projects, safeName(q.get('name') ?? ''), 'versions', path.basename(q.get('file') ?? ''));
      if (!fs.existsSync(f)) return send(res, 404, {error: 'No such version'});
      send(res, 200, JSON.parse(fs.readFileSync(f, 'utf8')));
    },
    // Add media: the file is streamed into public/media/.
    'POST /api/upload': async (req, res, q) => {
      const name = q.get('filename') ?? 'file';
      let rel = `media/${Date.now().toString(36)}_${safeName(name)}`;
      const target = path.join(pub, rel);
      await new Promise<void>((resolve, reject) => {
        const w = fs.createWriteStream(target);
        req.pipe(w);
        w.on('finish', () => resolve());
        w.on('error', reject);
      });
      send(res, 200, await takeIn(target, rel, name));
    },
    'GET /api/media': (_req, res) => {
      const idx = mediaIndex();
      send(res, 200, Object.entries(idx).map(([src, m]) => ({src, ...m})).filter((m) => m.src.startsWith('media/') && fs.existsSync(path.join(pub, m.src))).sort((a, b) => b.added.localeCompare(a.added)));
    },
    // Removes a media file the page took in (public/media/ only, with the copies made from it).
    // Files in them phone folders are never touched. Refused while another project still uses it.
    'POST /api/media/remove': async (req, res) => {
      const {src, project, dry} = JSON.parse(await readBody(req));
      if (typeof src !== 'string' || !src.startsWith('media/') || src.includes('..')) return send(res, 400, {error: 'Not a media file'});
      const others = fs
        .readdirSync(projects)
        .filter((d) => d !== safeName(project ?? '') && fs.existsSync(path.join(projects, d, 'project.json')))
        .filter((d) => fs.readFileSync(path.join(projects, d, 'project.json'), 'utf8').includes(`"${src}"`));
      if (others.length) return send(res, 409, {error: `Still used in ${others.join(', ')}. Remove it there first.`});
      if (dry) return send(res, 200, {ok: true});
      const idx = mediaIndex() as Record<string, {original?: string}>;
      const entry = idx[src];
      const gone = (rel: string) => {
        const f = path.join(pub, rel);
        if (f.startsWith(path.join(pub, 'media') + path.sep) && fs.existsSync(f)) fs.rmSync(f);
      };
      gone(src);
      const base = path.basename(src).replace(/_1080\.mp4$/, '').replace(/\.[^.]+$/, '');
      // Its own kept original (only inside public/media/originals, never a phone file), full-size copy and voice effects.
      if (entry?.original && path.resolve(entry.original).startsWith(path.join(mediaDir, 'originals') + path.sep) && fs.existsSync(entry.original)) fs.rmSync(entry.original);
      gone(`media/hd/${base}_full.mp4`);
      const voiceDir = path.join(mediaDir, 'voice');
      if (fs.existsSync(voiceDir)) for (const v of fs.readdirSync(voiceDir)) if (v.startsWith(`${path.basename(src).replace(/\.[^.]+$/, '')}_`)) fs.rmSync(path.join(voiceDir, v));
      delete idx[src];
      saveIndex(idx);
      send(res, 200, {ok: true});
    },
    'POST /api/media/info': async (req, res) => {
      const {src} = JSON.parse(await readBody(req));
      if (!fs.existsSync(path.join(pub, src))) return send(res, 404, {error: 'File not found'});
      send(res, 200, register(src, path.basename(src)));
    },
    // Sounds: our library (public/sounds/library.json) plus them Sound Effects folder.
    'GET /api/sounds': (_req, res) => {
      const libFile = path.join(pub, 'sounds', 'library.json');
      const lib: Record<string, {src: string; length?: number; file?: string}> = fs.existsSync(libFile) ? JSON.parse(fs.readFileSync(libFile, 'utf8')) : {};
      // Our own kit sounds have no length in the library: measure them once (kept in media/index.json).
      for (const s of Object.values(lib)) if (s.length === undefined && fs.existsSync(path.join(pub, s.src))) s.length = register(s.src, path.basename(s.src)).duration;
      const inLib = new Set(Object.values(lib).map((s) => (s as {file?: string}).file));
      const cfg = readConfig(root);
      const folder = audioIn(cfg.soundsFolder).filter((f) => !inLib.has(f.name));
      send(res, 200, {library: lib, folder, folderPath: cfg.soundsFolder});
    },
    // Build > Media: the videos, pictures and sounds in each of the video's folders, by subfolder.
    // Nothing in the folders is changed. Files iCloud has not downloaded yet are only counted.
    'GET /api/folder/media': (_req, res, q) => {
      const idx = mediaIndex() as Record<string, {from?: string; name: string}>;
      const live = Object.entries(idx).filter(([src]) => src.startsWith('media/') && fs.existsSync(path.join(pub, src)));
      const added = new Map(live.filter(([, m]) => m.from).map(([src, m]) => [m.from as string, src]));
      // Media brought in before 2026-11-05 does not say where it came from: the same file name counts as added.
      const byName = new Map(live.filter(([, m]) => !m.from).map(([src, m]) => [m.name, src]));
      const out = planFolders(q.get('name') ?? '').map((folder) => {
        const files: {path: string; name: string; group: string; kind: string; added: string | null}[] = [];
        let notDownloaded = 0;
        const walk = (d: string, depth: number) => {
          for (const e of fs.readdirSync(d, {withFileTypes: true}).sort((a, b) => a.name.localeCompare(b.name))) {
            if (files.length >= 800) return;
            const p = path.join(d, e.name);
            if (e.name.startsWith('.')) {
              if (e.name.endsWith('.icloud')) notDownloaded++;
              continue;
            }
            if (e.isDirectory()) {
              if (depth < 4) walk(p, depth + 1);
            } else {
              const kind = kindOf(p);
              if (kind === 'video' || kind === 'image' || kind === 'audio') files.push({path: p, name: e.name, group: path.relative(folder, d), kind, added: added.get(p) ?? byName.get(e.name) ?? null});
            }
          }
        };
        try {
          if (!fs.existsSync(folder)) return {folder, name: path.basename(folder), ok: false, error: 'Folder not found', files, notDownloaded};
          walk(folder, 0);
        } catch (e) {
          return {folder, name: path.basename(folder), ok: false, error: `The editor is not allowed to read this folder (${String((e as Error).message).slice(0, 120)})`, files, notDownloaded};
        }
        return {folder, name: path.basename(folder), ok: true, files, notDownloaded};
      });
      send(res, 200, out);
    },
    'GET /api/folder/file': (req, res, q) => {
      const p = inPlanFolder(q.get('name') ?? '', q.get('path') ?? '');
      if (!p) return send(res, 404, {error: 'Not a file of this video\'s folders'});
      serveFile(p, req, res);
    },
    // "+ Add" on a file of a folder: copied into public/media/ like an upload (the file in their folder is not changed).
    'POST /api/folder/import': async (req, res) => {
      const {name, path: file} = JSON.parse(await readBody(req));
      const p = inPlanFolder(String(name ?? ''), String(file ?? ''));
      if (!p) return send(res, 404, {error: 'Not a file of this video\'s folders'});
      const idx = mediaIndex() as Record<string, {from?: string}>;
      const done = Object.entries(idx).find(([src, m]) => m.from === p && fs.existsSync(path.join(pub, src)));
      if (done) return send(res, 200, {src: done[0], ...done[1]});
      const rel = `media/${Date.now().toString(36)}_${safeName(path.basename(p))}`;
      await fs.promises.copyFile(p, path.join(pub, rel));
      send(res, 200, await takeIn(path.join(pub, rel), rel, path.basename(p), p));
    },
    // Plan > Your clips, "Choose in Finder…": the Mac's own folder window opens and its full path
    // comes back to the box (a web page alone cannot see the path of a folder it is given). Only the editor's page may ask.
    'POST /api/folder/choose': async (req, res) => {
      if (!fromEditorPage(req)) return send(res, 403, {error: 'Only the editor page can do this.'});
      const {start} = JSON.parse((await readBody(req)) || '{}');
      const cfg = readConfig(root);
      const from = [home(String(start ?? '').trim()), cfg.duduFolder].find((p) => p && fs.existsSync(p) && fs.statSync(p).isDirectory());
      const lines = ['activate', `set f to choose folder with prompt "Choose a folder with media for this video"${from ? ` default location (POSIX file ${JSON.stringify(from)})` : ''}`, 'POSIX path of f'];
      const p = spawn('osascript', lines.flatMap((l) => ['-e', l]));
      let out = '';
      let err = '';
      p.stdout.on('data', (d) => (out += d));
      p.stderr.on('data', (d) => (err += d));
      p.on('close', (code) => {
        if (code === 0 && out.trim()) return send(res, 200, {path: out.trim().replace(/\/+$/, '')});
        // -128 = they pressed Cancel
        send(res, 200, /-128/.test(err) ? {cancelled: true} : {error: err.trim().slice(0, 200) || 'The folder window could not open'});
      });
    },
    // Checks the raw clips folder typed in the Plan tab.
    // A path copied from Terminal has backslashes ("Mobile\\ Documents"): they are removed here and in the page.
    // "<phone folder name>/..." (for example "phone/...") is read from the phone folder's parent; another short path
    // from the phone folder, or from the home folder when there is none. Nothing in the folder is changed.
    'POST /api/folder/check': async (req, res) => {
      const cfg = readConfig(root);
      const raw = String(JSON.parse(await readBody(req)).path ?? '');
      const clean = cleanFolderPath(raw);
      let p = home(clean);
      const phone = phoneFolderName(root).toLowerCase();
      const underPhone = !!phone && (p.toLowerCase() === phone || p.toLowerCase().startsWith(phone + '/'));
      if (p && !path.isAbsolute(p)) p = underPhone ? path.join(path.dirname(cfg.duduFolder), p) : path.join(phone ? cfg.duduFolder : os.homedir(), p);
      if (!p || !fs.existsSync(p) || !fs.statSync(p).isDirectory()) return send(res, 200, {ok: false, clean, full: p});
      let videos: string[] = [];
      try {
        videos = fs.readdirSync(p).filter((x) => /\.(mov|mp4|m4v|hevc|avi|mkv|webm)$/i.test(x));
      } catch (e) {
        return send(res, 200, {ok: false, clean, full: p, error: `The editor is not allowed to read this folder (${String((e as Error).message).slice(0, 120)})`});
      }
      send(res, 200, {ok: true, clean, full: p, videos});
    },
    'GET /api/music': (_req, res) => {
      const cfg = readConfig(root);
      const imported = fs.existsSync(path.join(pub, 'music')) ? fs.readdirSync(path.join(pub, 'music')).filter((f) => kindOf(f) === 'audio') : [];
      const folder = audioIn(cfg.musicFolder).map((f) => ({...f, imported: imported.includes(safeName(f.name))}));
      send(res, 200, {folder, folderPath: cfg.musicFolder, imported});
    },
    // Copies a file from the music, sound or font folder into public/ so it can be used in a video.
    'POST /api/import': async (req, res) => {
      const {path: from, kind} = JSON.parse(await readBody(req));
      const cfg = readConfig(root);
      const allowed = [cfg.musicFolder, cfg.soundsFolder, cfg.fontsFolder].some((d) => path.resolve(from).startsWith(path.resolve(d) + path.sep));
      if (!allowed || !fs.existsSync(from)) return send(res, 400, {error: 'Not a file from your music, sound or font folders'});
      const dir = kind === 'music' ? 'music' : 'sounds/user';
      fs.mkdirSync(path.join(pub, dir), {recursive: true});
      const rel = `${dir}/${safeName(path.basename(from))}`;
      if (!fs.existsSync(path.join(pub, rel))) fs.copyFileSync(from, path.join(pub, rel));
      send(res, 200, register(rel, path.basename(from)));
    },
    // Plays a file from their folders before it is imported.
    'GET /api/userfile': (req, res, q) => {
      const p = q.get('path') ?? '';
      const cfg = readConfig(root);
      const ok = [cfg.musicFolder, cfg.soundsFolder, cfg.fontsFolder].some((d) => path.resolve(p).startsWith(path.resolve(d) + path.sep));
      if (!ok || !fs.existsSync(p)) return send(res, 404, {error: 'Not found'});
      serveFile(p, req, res);
    },
    // Fonts: built-in ones (public/assets/fonts) plus them Fonts folder, copied to public/assets/fonts/user/.
    'GET /api/fonts': (_req, res) => {
      const cfg = readConfig(root);
      const userDir = path.join(pub, 'assets', 'fonts', 'user');
      fs.mkdirSync(userDir, {recursive: true});
      const user = collectFonts(cfg.fontsFolder, userDir);
      // Fonts added from the editor ("+ Add a font", C35) live only in public/assets/fonts/user/added/.
      const added = path.join(userDir, 'added');
      if (fs.existsSync(added))
        for (const f of fs.readdirSync(added).filter((x) => kindOf(x) === 'font')) {
          const family = fontFamily(f);
          if (!user.some((u) => u.family === family)) user.push({family, file: `assets/fonts/user/added/${f}`, group: 'Added in the editor'});
        }
      // Free fonts: Google Fonts, free for any use,
      // listed in public/assets/fonts/free/fonts.json (licences in licences/, sources in SOURCES.md).
      try {
        const free: {family: string; file: string; group: string}[] = JSON.parse(fs.readFileSync(path.join(pub, 'assets', 'fonts', 'free', 'fonts.json'), 'utf8'));
        for (const f of free) if (!user.some((u) => u.family === f.family) && fs.existsSync(path.join(pub, f.file))) user.push({...f, group: `Free fonts: ${f.group}`});
      } catch {
        // no free fonts folder
      }
      send(res, 200, {user, folderPath: cfg.fontsFolder});
    },
    // Your own files in every Build tab (the user "across each of the build tabs, give the option to upload
    // manually (e.g., a new font, a sound effect, etc.) in the library"). Text and Captions take a font (same place as
    // "+ Add a font file"); Sounds and Music take audio, saved in "My uploads" inside them Sound Effects or Music folder;
    // the other tabs take a picture, GIF, video (transparent .webm or .mov too) or Lottie .json, kept in the editor and
    // listed in that tab ("tab" in media/index.json). Nothing is overwritten: a second file of the same name gets _2.
    'POST /api/library/add': async (req, res, q) => {
      const tab = safeName(q.get('tab') ?? '');
      const original = path.basename(q.get('filename') ?? 'file');
      const name = safeName(original);
      const kind = kindOf(name);
      const ext = path.extname(name).toLowerCase();
      const free = (dir: string) => {
        fs.mkdirSync(dir, {recursive: true});
        let f = path.join(dir, name);
        for (let n = 2; fs.existsSync(f); n++) f = path.join(dir, name.replace(/(\.[^.]+)?$/, `_${n}$1`));
        return f;
      };
      const pipeTo = (f: string) =>
        new Promise<void>((resolve, reject) => {
          const w = fs.createWriteStream(f);
          req.pipe(w);
          w.on('finish', () => resolve());
          w.on('error', reject);
        });
      if (tab === 'text' || tab === 'captions') {
        if (kind !== 'font') return send(res, 400, {error: 'Only font files here (.ttf, .otf, .woff or .woff2)'});
        const f = free(path.join(pub, 'assets', 'fonts', 'user', 'added'));
        await pipeTo(f);
        return send(res, 200, {kind: 'font', family: fontFamily(path.basename(f)), file: `assets/fonts/user/added/${path.basename(f)}`});
      }
      if (tab === 'sounds' || tab === 'music') {
        if (kind !== 'audio') return send(res, 400, {error: 'Only sound files here (.mp3, .wav, .m4a, .aac…)'});
        const cfg = readConfig(root);
        const f = free(path.join(tab === 'music' ? cfg.musicFolder : cfg.soundsFolder, 'My uploads'));
        await pipeTo(f);
        return send(res, 200, {kind: 'audio', path: f, name: path.basename(f)});
      }
      const idx0 = mediaIndex();
      if (ext === '.json') {
        const text = await readBody(req);
        let j: {layers?: unknown; w?: number; h?: number; ip?: number; op?: number; fr?: number};
        try {
          j = JSON.parse(text);
        } catch {
          return send(res, 400, {error: 'This .json file is not a Lottie animation'});
        }
        if (!Array.isArray(j.layers)) return send(res, 400, {error: 'This .json file is not a Lottie animation'});
        const f = free(path.join(pub, 'lottie', 'user'));
        fs.writeFileSync(f, text);
        const rel = `lottie/user/${path.basename(f)}`;
        const fr = j.fr || 30;
        idx0[rel] = {kind: 'lottie', duration: Math.round((((j.op ?? 90) - (j.ip ?? 0)) / fr) * 100) / 100, width: j.w ?? 600, height: j.h ?? 600, name: original, added: new Date().toISOString(), tab};
        saveIndex(idx0);
        return send(res, 200, {src: rel, ...idx0[rel]});
      }
      if (kind !== 'video' && kind !== 'image') return send(res, 400, {error: 'Only pictures, GIFs, videos or Lottie .json files here'});
      const target = free(path.join(pub, 'media'));
      const stamped = path.join(path.dirname(target), `${Date.now().toString(36)}_${path.basename(target)}`);
      await pipeTo(stamped);
      const m = await takeIn(stamped, `media/${path.basename(stamped)}`, original);
      const idx = mediaIndex();
      if (idx[m.src]) {
        idx[m.src].tab = tab;
        saveIndex(idx);
      }
      send(res, 200, {...m, tab});
    },
    'GET /api/library/mine': (_req, res, q) => {
      const tab = safeName(q.get('tab') ?? '');
      const idx = mediaIndex();
      send(res, 200, Object.entries(idx).map(([src, m]) => ({src, ...m})).filter((m) => m.tab === tab && fs.existsSync(path.join(pub, m.src))).sort((a, b) => b.added.localeCompare(a.added)));
    },
    'POST /api/fonts/add': async (req, res, q) => {
      const name = safeName(path.basename(q.get('filename') ?? ''));
      if (kindOf(name) !== 'font') return send(res, 400, {error: 'Only .ttf, .otf, .woff or .woff2 font files'});
      const dir = path.join(pub, 'assets', 'fonts', 'user', 'added');
      fs.mkdirSync(dir, {recursive: true});
      await new Promise<void>((resolve, reject) => {
        const w = fs.createWriteStream(path.join(dir, name));
        req.pipe(w);
        w.on('finish', () => resolve());
        w.on('error', reject);
      });
      send(res, 200, {family: fontFamily(name), file: `assets/fonts/user/added/${name}`});
    },
    // Their saved filters and text styles, shared by every project.
    'GET /api/presets': (_req, res) => send(res, 200, readPresets()),
    'POST /api/presets': async (req, res) => {
      const {kind, name, props} = JSON.parse(await readBody(req));
      if (kind !== 'filters' && kind !== 'textStyles') return send(res, 400, {error: 'Unknown kind'});
      const p = readPresets();
      p[kind as 'filters'] = [...p[kind as 'filters'].filter((x) => x.name !== name), {id: Date.now().toString(36), name: String(name).slice(0, 40), props}];
      writePresets(p);
      send(res, 200, p);
    },
    'POST /api/presets/remove': async (req, res) => {
      const {kind, id} = JSON.parse(await readBody(req));
      const p = readPresets();
      if (kind === 'filters' || kind === 'textStyles') p[kind as 'filters'] = p[kind as 'filters'].filter((x) => x.id !== id);
      writePresets(p);
      send(res, 200, p);
    },
    // The plan and storyboard of a new video (tabs "1 Plan" and "2 Storyboard").
    'GET /api/plan': (_req, res, q) => send(res, 200, readPlan(path.join(projects, safeName(q.get('name') ?? '')))),
    'PUT /api/plan': async (req, res, q) => {
      const dir = path.join(projects, safeName(q.get('name') ?? ''));
      if (!fs.existsSync(dir)) return send(res, 404, {error: 'No such project'});
      fs.writeFileSync(path.join(dir, 'plan.json'), JSON.stringify({...readPlan(dir), ...JSON.parse(await readBody(req))}, null, 1));
      send(res, 200, {ok: true});
    },
    'GET /api/storyboard': (_req, res, q) => {
      const dir = path.join(projects, safeName(q.get('name') ?? ''));
      const f = path.join(dir, 'storyboard.md');
      const last = path.join(dir, 'storyboard_last_montage.md');
      const state = path.join(dir, 'montage_state.json');
      send(res, 200, {
        text: fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '',
        // The storyboard of the last montage and the parts it built, for "Update the video montage".
        lastMontage: fs.existsSync(last) ? fs.readFileSync(last, 'utf8') : null,
        montage: fs.existsSync(state) ? (() => {
          const m = JSON.parse(fs.readFileSync(state, 'utf8'));
          return {...m, parts: partsBuilt(m)};
        })() : null,
      });
    },
    // Your personal preferences (Settings), L3 2026-10-28.
    // Since batch 8 they are all their personal preferences, in sections; the readable .md copy follows each save.
    'GET /api/choices': (_req, res) => {
      syncPrefsMd(root);
      send(res, 200, readChoices(root));
    },
    'PUT /api/choices': async (req, res) => {
      writeChoices(root, JSON.parse(await readBody(req)));
      send(res, 200, {ok: true});
    },
    // How Claude chooses tools: preferred tool per kind of generated media and the priority rule.
    // One file, tool_rules.json, read by every request (requests.ts rulesFirst).
    'GET /api/toolrules': (_req, res) => {
      const f = path.join(root, 'tool_rules.json');
      send(res, 200, fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {});
    },
    'PUT /api/toolrules': async (req, res) => {
      const f = path.join(root, 'tool_rules.json');
      if (fs.existsSync(f)) {
        fs.mkdirSync(path.join(root, '_backups', 'settings'), {recursive: true});
        fs.copyFileSync(f, path.join(root, '_backups', 'settings', `tool_rules_${new Date().toISOString().replace(/[:.]/g, '-')}.json`));
      }
      fs.writeFileSync(f, JSON.stringify(JSON.parse(await readBody(req)), null, 1));
      if (fs.existsSync(choicesFile(root))) writeChoices(root, readChoices(root));
      send(res, 200, {ok: true});
    },
    // The library of everything (ANIMATION_LIBRARY.md), shown in the editor's 📚 Library panel.
    'GET /api/library': (_req, res) => {
      const f = path.join(root, 'ANIMATION_LIBRARY.md');
      send(res, 200, {text: fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''});
    },
    // Their own edits to the storyboard. The old text is kept in
    // projects/<name>/versions/storyboard_<time>.md first.
    'PUT /api/storyboard': async (req, res, q) => {
      const dir = path.join(projects, safeName(q.get('name') ?? ''));
      if (!fs.existsSync(path.join(dir, 'project.json'))) return send(res, 404, {error: 'No such project'});
      const {text} = JSON.parse(await readBody(req));
      if (typeof text !== 'string') return send(res, 400, {error: 'No text'});
      const f = path.join(dir, 'storyboard.md');
      if (fs.existsSync(f)) {
        fs.mkdirSync(path.join(dir, 'versions'), {recursive: true});
        fs.copyFileSync(f, path.join(dir, 'versions', `storyboard_${new Date().toISOString().replace(/[:.]/g, '-')}.md`));
      }
      fs.writeFileSync(f, text);
      send(res, 200, {ok: true});
    },
    // Settings tab: their preferences (preferences/<user>.md) and the editor rules for anyone (EDITOR_RULES.md).
    // One copy on the Mac: Claude Code reads it before every request, and a Claude Project thread reads the same
    // file through folder access. The old text is kept in _backups/settings/ before each save.
    'GET /api/settings': (_req, res) => {
      const user = settingsUser(root);
      const shownRoot = root.replace(process.env.HOME ?? '', '~');
      const read = (p: string) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '');
      send(res, 200, {
        user,
        preferences: read(path.join(root, 'preferences', `${user}.md`)),
        rules: read(path.join(root, 'EDITOR_RULES.md')),
        preferencesPath: `${shownRoot}/preferences/${user}.md`,
        rulesPath: `${shownRoot}/EDITOR_RULES.md`,
      });
    },
    'PUT /api/settings': async (req, res) => {
      const {part, text} = JSON.parse(await readBody(req));
      if ((part !== 'preferences' && part !== 'rules') || typeof text !== 'string') return send(res, 400, {error: 'Nothing to save'});
      const user = settingsUser(root);
      const f = part === 'rules' ? path.join(root, 'EDITOR_RULES.md') : path.join(root, 'preferences', `${user}.md`);
      fs.mkdirSync(path.dirname(f), {recursive: true});
      if (fs.existsSync(f)) {
        const b = path.join(root, '_backups', 'settings');
        fs.mkdirSync(b, {recursive: true});
        fs.copyFileSync(f, path.join(b, `${path.basename(f, '.md')}_${new Date().toISOString().replace(/[:.]/g, '-')}.md`));
      }
      fs.writeFileSync(f, text);
      send(res, 200, {ok: true});
    },
    // "Save as my preference": a dated line in the notes of the matching section of their preferences
    // (captions, titles, other...). Older setups without the preferences file get it under "## Saved from the editor".
    'POST /api/preferences/add': async (req, res) => {
      const {text, section} = JSON.parse(await readBody(req));
      if (typeof text !== 'string' || !text.trim()) return send(res, 400, {error: 'Nothing to save'});
      if (fs.existsSync(choicesFile(root))) {
        const sec: NoteSection = noteSections.includes(section) ? section : 'other';
        return send(res, 200, {ok: true, line: addNote(root, sec, text)});
      }
      const f = path.join(root, 'preferences', `${settingsUser(root)}.md`);
      fs.mkdirSync(path.dirname(f), {recursive: true});
      let body = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
      if (body) {
        fs.mkdirSync(path.join(root, '_backups', 'settings'), {recursive: true});
        fs.copyFileSync(f, path.join(root, '_backups', 'settings', `${path.basename(f, '.md')}_${new Date().toISOString().replace(/[:.]/g, '-')}.md`));
      }
      const line = `- ${new Date().toISOString().slice(0, 10)}: ${text.trim().replace(/\s*\n\s*/g, ' ')}`;
      const head = '## Saved from the editor (dated, newest last)';
      if (!body.includes(head)) body = `${body.replace(/\s*$/, '')}\n\n${head}\n`;
      const i = body.indexOf(head) + head.length;
      const nextHead = body.indexOf('\n## ', i);
      const end = nextHead < 0 ? body.length : nextHead;
      body = `${body.slice(0, end).replace(/\s*$/, '')}\n${line}\n${body.slice(end)}`;
      fs.writeFileSync(f, body);
      send(res, 200, {ok: true, line});
    },
    // Undo one line Claude added during a request ("What Claude learned").
    'POST /api/learned/undo': async (req, res) => {
      const {name: n, id, line, file} = JSON.parse(await readBody(req));
      const f = file === 'rules' ? path.join(root, 'EDITOR_RULES.md') : path.join(root, 'preferences', `${settingsUser(root)}.md`);
      if (!fs.existsSync(f)) return send(res, 404, {error: 'File not found'});
      // A preference line lives in the master file (its notes); the readable copy is rewritten from it.
      const fromMaster = file !== 'rules' && fs.existsSync(choicesFile(root)) && removeNote(root, line);
      const lines = fs.readFileSync(f, 'utf8').split('\n');
      const k = fromMaster ? -1 : lines.indexOf(line);
      if (k >= 0) {
        fs.mkdirSync(path.join(root, '_backups', 'settings'), {recursive: true});
        fs.copyFileSync(f, path.join(root, '_backups', 'settings', `${path.basename(f, '.md')}_${new Date().toISOString().replace(/[:.]/g, '-')}.md`));
        lines.splice(k, 1);
        fs.writeFileSync(f, lines.join('\n'));
      }
      const dir = path.join(projects, safeName(n ?? ''));
      const list = readRequests(dir);
      const r = list.find((x) => x.id === id);
      if (r?.learned) r.learned = r.learned.filter((x) => !(x.line === line && x.file === file));
      writeRequests(dir, list);
      send(res, 200, {ok: true, removed: fromMaster || k >= 0});
    },
    // Setup tab: what is ready on this Mac. Nothing secret is read (keys are never checked here).
    'GET /api/setup/check': (_req, res) => {
      const has = (cmd: string) => {
        try {
          execSync(`command -v ${cmd}`, {stdio: 'ignore', shell: '/bin/bash', env: {...process.env, PATH: `${process.env.HOME}/.local/bin:/opt/homebrew/bin:/usr/local/bin:${process.env.PATH}`}});
          return true;
        } catch {
          return false;
        }
      };
      const user = settingsUser(root);
      const models = fs.existsSync(path.join(root, 'models')) ? fs.readdirSync(path.join(root, 'models')) : [];
      send(res, 200, {
        claude: has('claude'),
        node: process.version,
        transcribe: models.some((m) => /parakeet|whisper/i.test(m)) || fs.existsSync(path.join(root, 'tools', 'transcribe_mac')),
        preferences: fs.existsSync(path.join(root, 'preferences', `${user}.md`)),
        rules: fs.existsSync(path.join(root, 'EDITOR_RULES.md')),
        choices: fs.existsSync(path.join(root, 'preferences', `${user}_choices.json`)),
        library: fs.existsSync(path.join(root, 'ANIMATION_LIBRARY.md')),
        folder: root.replace(process.env.HOME ?? '', '~'),
        claudeProjects: claudeProjectsOn(root),
      });
    },
    // Is speech-to-text set up on this Mac (Plan tab, "Transcription")? Looks for the Parakeet model or the Whisper tool.
    // Brand kit: files and pasted text kept in preferences/brand_kit/ for Claude to read.
    'GET /api/brandkit': (_req, res) => {
      const d = path.join(root, 'preferences', 'brand_kit');
      send(res, 200, fs.existsSync(d) ? fs.readdirSync(d).filter((f) => !f.startsWith('.')) : []);
    },
    'POST /api/brandkit/upload': async (req, res, q) => {
      const d = path.join(root, 'preferences', 'brand_kit');
      fs.mkdirSync(d, {recursive: true});
      const name = `${new Date().toISOString().slice(2, 10).replace(/-/g, '')}_${safeName(path.basename(q.get('filename') ?? 'brand_kit'))}`;
      await new Promise<void>((resolve, reject) => {
        const w = fs.createWriteStream(path.join(d, name));
        req.pipe(w);
        w.on('finish', () => resolve());
        w.on('error', reject);
      });
      send(res, 200, {file: name});
    },
    'POST /api/brandkit/text': async (req, res) => {
      const {text} = JSON.parse(await readBody(req));
      if (typeof text !== 'string' || !text.trim()) return send(res, 400, {error: 'Nothing to save'});
      const d = path.join(root, 'preferences', 'brand_kit');
      fs.mkdirSync(d, {recursive: true});
      const name = `${new Date().toISOString().slice(2, 10).replace(/-/g, '')}_brand_kit_notes_${Date.now().toString(36)}.md`;
      fs.writeFileSync(path.join(d, name), text);
      send(res, 200, {file: name});
    },
    'POST /api/brandkit/remove': async (req, res) => {
      const {file} = JSON.parse(await readBody(req));
      const f = path.join(root, 'preferences', 'brand_kit', path.basename(String(file)));
      if (fs.existsSync(f)) {
        const b = path.join(root, '_backups', 'brand_kit');
        fs.mkdirSync(b, {recursive: true});
        fs.renameSync(f, path.join(b, path.basename(f)));
      }
      send(res, 200, {ok: true});
    },
    // Setup tab: which paid content tools are active. Claude Code's own list of connectors
    // (`claude mcp list`) and whether a key name is set in this computer's settings. Key values are never read or shown.
    'GET /api/setup/apis': async (_req, res) => {
      loadSavedKeys();
      const r = await runClaude(['mcp', 'list'], root);
      const lines = r.out.split('\n');
      const mcp = (re: RegExp) => {
        const l = lines.find((x) => re.test(x));
        if (!l) return 'missing';
        return /✓|connected/i.test(l) && !/fail|✗|needs? auth/i.test(l) ? 'connected' : 'not-working';
      };
      const hasEnv = (names: string[]) => names.some((n) => !!process.env[n]);
      const base = readToolsFile(root).tools;
      const mcpRe = (s: string) => {
        try {
          return new RegExp(s, 'i');
        } catch {
          return null;
        }
      };
      send(res, 200, {
        checked: r.ok,
        tools: Object.fromEntries(
          base.map((t) => {
            const re = t.mcp ? mcpRe(t.mcp) : null;
            return [t.id, hasEnv(envNames(t)) ? 'connected' : re ? mcp(re) : 'missing'];
          }),
        ),
        keys: Object.fromEntries(allTools(root).map((t) => [t.id, !!process.env[envNames(t)[0] ?? '']])),
        scripts: Object.fromEntries(allTools(root).map((t) => [t.id, fs.existsSync(path.join(root, t.script ?? path.join('scripts', 'tools', `${t.id}.mjs`)))])),
        custom: readCustomTools(root),
        // Connectors added on this computer ("name: address - state"). Those from a Claude account or a plugin cannot be removed here.
        added: lines.flatMap((l) => {
          const m = l.match(/^([\w-]+): (\S+).* - (.*)$/);
          return m ? [{name: m[1], url: m[2], ok: /✓|connected/i.test(m[3]) && !/fail|✗|needs? auth/i.test(m[3])}] : [];
        }),
      });
    },
    'POST /api/setup/key': async (req, res) => {
      if (!fromEditorPage(req)) return send(res, 403, {error: 'Only the editor page can do this.'});
      const b = JSON.parse(await readBody(req));
      const name = keyNameOf(root, b.tool);
      if (!name) return send(res, 400, {error: 'Unknown tool'});
      if (b.remove) return saveKey(name, null), send(res, 200, {ok: true});
      const value = String(b.key ?? '').trim();
      if (!/^[A-Za-z0-9_.:-]{20,}$/.test(value)) return send(res, 400, {error: 'This does not look like a key. Copy it again, whole.'});
      const t = allTools(root).find((x) => x.id === b.tool);
      if (t?.keyFormat && !value.includes(t.keyFormat.contains)) return send(res, 400, {error: t.keyFormat.error});
      // A free check of the key when the tool has one in tools.json (for example listing Google's models makes nothing).
      if (t?.keyCheck && /^https:\/\//.test(t.keyCheck.url)) {
        const who = t.keyCheck.company || t.name;
        const r = await fetch(t.keyCheck.url, {headers: {[t.keyCheck.header]: value}}).catch(() => null);
        if (!r) return send(res, 502, {error: `Could not reach ${who} to check the key. Nothing was saved.`});
        if (!r.ok) return send(res, 400, {error: `${who} refused this key (code ${r.status}). Nothing was saved.`});
      }
      saveKey(name, value);
      send(res, 200, {ok: true, checked: !!t?.keyCheck});
    },
    // The cover maker's one-line description of the person's cover style (preferences/<user>_cover_style.md).
    'GET /api/cover-style': (_req, res) => {
      const st = readCoverStyle(root);
      send(res, 200, {summary: st.summary, own: st.own});
    },
    // Every paid tool for the pickers: [{id, name, kinds, labels, ...}] plus the order of each picker.
    'GET /api/setup/tools': (_req, res) =>
      send(res, 200, {
        tools: allTools(root).map((t) => ({...t, kinds: t.kinds ?? Object.keys(t.labels ?? {}), env: envNames(t)[0] ?? '', keyCheck: undefined, coverRun: undefined})),
        order: readToolsFile(root).order,
      }),
    'POST /api/setup/tool': async (req, res) => {
      if (!fromEditorPage(req)) return send(res, 403, {error: 'Only the editor page can do this.'});
      const b = JSON.parse(await readBody(req));
      const name = String(b.name ?? '').trim();
      const docs = String(b.docs ?? '').trim();
      const key = String(b.key ?? '').trim();
      const kinds = ['pictures', 'videos', 'sounds', 'music', 'voice'].filter((k) => (b.kinds ?? []).includes(k));
      const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
      if (!/^[A-Za-z0-9][\w .-]{1,39}$/.test(name) || !id) return send(res, 400, {error: 'Name: use letters and numbers.'});
      if (!/^https:\/\/[^\s"'`$\\]+$/.test(docs)) return send(res, 400, {error: 'Paste the address of the company’s API documentation, starting with https://'});
      if (!/^[A-Za-z0-9_.:-]{20,}$/.test(key)) return send(res, 400, {error: 'This does not look like a key. Copy it again, whole.'});
      if (!kinds.length) return send(res, 400, {error: 'Tick what this tool makes.'});
      const list = readCustomTools(root);
      if (['claude', 'library'].includes(id) || allTools(root).some((t) => t.id === id)) return send(res, 400, {error: `${name} is already in the list.`});
      const tool = {id, name, docs, env: `DUDU_${id.toUpperCase()}_KEY`, kinds};
      saveKey(tool.env, key);
      fs.writeFileSync(path.join(root, 'custom_tools.json'), JSON.stringify([...list, tool], null, 2) + '\n');
      send(res, 200, tool);
    },
    'POST /api/setup/tool/remove': async (req, res) => {
      if (!fromEditorPage(req)) return send(res, 403, {error: 'Only the editor page can do this.'});
      const id = String(JSON.parse(await readBody(req)).id ?? '');
      const list = readCustomTools(root);
      const t = list.find((x) => x.id === id);
      if (!t) return send(res, 400, {error: 'Unknown tool'});
      saveKey(t.env, null);
      fs.writeFileSync(path.join(root, 'custom_tools.json'), JSON.stringify(list.filter((x) => x.id !== id), null, 2) + '\n');
      // Gone everywhere: a preferred tool in tool_rules.json that was this one goes back to "no preference".
      try {
        const rf = path.join(root, 'tool_rules.json');
        const rules = JSON.parse(fs.readFileSync(rf, 'utf8'));
        const pref = rules.preferred ?? {};
        if (Object.values(pref).includes(id)) {
          for (const k of Object.keys(pref)) if (pref[k] === id) pref[k] = 'best';
          fs.writeFileSync(rf, JSON.stringify(rules, null, 1) + '\n');
        }
      } catch {
        // no tool rules yet
      }
      send(res, 200, {ok: true});
    },
    'GET /api/history': (_req, res) => {
      const r = spawnSync('git', ['log', '-1', '--format=%cI'], {cwd: root, encoding: 'utf8'});
      send(res, 200, {last: r.stdout?.trim() ?? ''});
    },
    'POST /api/history/save': async (req, res) => {
      if (!fromEditorPage(req)) return send(res, 403, {error: 'Only the editor page can do this.'});
      const r = await saveHistory(root);
      send(res, r.ok ? 200 : 500, r);
    },
    // Only connectors with a web address: a connector that runs a program on this computer is not added from a page.
    'POST /api/setup/mcp': async (req, res) => {
      if (!fromEditorPage(req)) return send(res, 403, {error: 'Only the editor page can do this.'});
      const b = JSON.parse(await readBody(req));
      const name = String(b.name ?? '').trim();
      const url = String(b.url ?? '').trim();
      const key = String(b.key ?? '').trim();
      if (!/^[A-Za-z0-9][\w-]{0,50}$/.test(name)) return send(res, 400, {error: 'Name: use only letters, numbers and dashes, no spaces.'});
      if (!URL.canParse(url) || new URL(url).protocol !== 'https:') return send(res, 400, {error: 'The address must start with https://'});
      if (key && !/^[A-Za-z0-9_.:-]{8,}$/.test(key)) return send(res, 400, {error: 'This does not look like a key. Copy it again, whole.'});
      const r = await runClaude(['mcp', 'add', '--transport', 'http', '--scope', 'user', ...(key ? ['--header', `Authorization: Bearer ${key}`] : []), name, url], root);
      if (!r.ok) return send(res, 400, {error: /already exists/i.test(r.out) ? `A connector called ${name} already exists.` : 'Claude Code could not add this connector.'});
      send(res, 200, {ok: true});
    },
    'POST /api/setup/mcp/remove': async (req, res) => {
      if (!fromEditorPage(req)) return send(res, 403, {error: 'Only the editor page can do this.'});
      const name = String(JSON.parse(await readBody(req)).name ?? '');
      if (!/^[A-Za-z0-9][\w-]{0,50}$/.test(name)) return send(res, 400, {error: 'Unknown connector'});
      const r = await runClaude(['mcp', 'remove', name], root);
      send(res, r.ok ? 200 : 400, r.ok ? {ok: true} : {error: 'Claude Code could not remove this connector.'});
    },
    'GET /api/transcribe/check': (_req, res) => {
      const models = fs.existsSync(path.join(root, 'models')) ? fs.readdirSync(path.join(root, 'models')) : [];
      const ok = models.some((m) => /parakeet|whisper/i.test(m)) || fs.existsSync(path.join(root, 'tools', 'transcribe_mac'));
      send(res, 200, {mac: ok});
    },
    // The full prompt of a request, to paste in a Claude chat when Claude Code cannot run on the Mac.
    'GET /api/requests/prompt': (_req, res, q) => {
      const name = safeName(q.get('name') ?? '');
      const r = readRequests(path.join(projects, name)).find((x) => x.id === q.get('id'));
      if (!r) return send(res, 404, {error: 'Not found'});
      send(res, 200, {text: promptFor(root.replace(process.env.HOME ?? '', '~'), name, r)});
    },
    // "Ask Claude" requests (editor/server/requests.ts).
    'GET /api/requests': (_req, res, q) => send(res, 200, readRequests(path.join(projects, safeName(q.get('name') ?? '')))),
    'POST /api/requests': async (req, res) => {
      const b = JSON.parse(await readBody(req));
      const name = safeName(b.name ?? '');
      const dir = path.join(projects, name);
      if (!fs.existsSync(path.join(dir, 'project.json'))) return send(res, 404, {error: 'No such project'});
      const r: AskReq = {
        id: Date.now().toString(36),
        created: new Date().toISOString(),
        mode: b.mode === 'manual' ? 'manual' : 'auto',
        status: b.mode === 'manual' ? 'waiting' : b.mode === 'draft' ? 'draft' : 'queued',
        start: Number(b.start) || 0,
        end: Number(b.end) || 0,
        kind: ['graphic', 'video', 'change', 'other', 'storyboard', 'montage', 'background', 'question', 'cover', 'brandkit', 'postcaption', 'toolscript'].includes(b.kind) ? b.kind : 'graphic',
        image: typeof b.image === 'string' && b.image ? b.image : undefined,
        targetId: b.targetId || undefined,
        targetLabel: b.targetLabel || undefined,
        template: b.template || undefined,
        description: String(b.description ?? ''),
        parts: Array.isArray(b.parts) ? montageParts.filter((p) => b.parts.includes(p)) : undefined,
        update: b.update ? true : undefined,
      };
      // Montage: the storyboard used is kept as storyboard_last_montage.md, so the Storyboard tab
      // can show when it changed since ("Update the video montage"). For an update, Claude gets the storyboard of the montage before.
      if (r.kind === 'montage') {
        const sb = path.join(dir, 'storyboard.md');
        const last = path.join(dir, 'storyboard_last_montage.md');
        const stateFile = path.join(dir, 'montage_state.json');
        const prev = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, 'utf8')) : null;
        if (r.update && fs.existsSync(last)) {
          fs.mkdirSync(path.join(dir, 'versions'), {recursive: true});
          const p = path.join('versions', `storyboard_before_update_${r.id}.md`);
          fs.copyFileSync(last, path.join(dir, p));
          r.prevStoryboard = `projects/${name}/${p}`;
          r.prevParts = partsBuilt(prev);
        }
        if (fs.existsSync(sb)) fs.copyFileSync(sb, last);
        // The parts built so far: an update adds to what was there.
        const asked = r.parts ?? [...montageParts];
        const parts = r.update ? montageParts.filter((p) => asked.includes(p) || partsBuilt(prev).includes(p)) : asked;
        fs.writeFileSync(stateFile, JSON.stringify({parts, at: r.created, id: r.id, captionStyle: readPlan(dir).captionStyle ?? 'preferences'}, null, 1));
      }
      // Never cut a request: a cut list loses their changes without anyone noticing (2026-10-28 bug, it used to stop at 4,000 characters).
      if (r.description.length > 60000) return send(res, 413, {error: 'This request is too long. Please send it in two parts.'});
      writeRequests(dir, [...readRequests(dir), r]);
      runNext(root, projects, name, () => undefined);
      send(res, 200, r);
    },
    'POST /api/requests/action': async (req, res) => {
      const {name: n, id, action, dest} = JSON.parse(await readBody(req));
      // dest "project": the request is not run on them Mac, it waits for "do my requests" in the Project chat.
      const manual = dest === 'project';
      const name = safeName(n ?? '');
      const dir = path.join(projects, name);
      const list = readRequests(dir);
      // "Send all together": the drafts of their list become one request, done in one Claude run.
      if (action === 'sendAll') {
        const drafts = list.filter((x) => x.status === 'draft');
        if (!drafts.length) return send(res, 200, {ok: true});
        const items = drafts.map((x) => ({...x, mode: manual ? ('manual' as const) : ('auto' as const), status: manual ? ('waiting' as const) : ('queued' as const)}));
        const one: AskReq =
          items.length === 1
            ? items[0]
            : {
                id: Date.now().toString(36),
                created: new Date().toISOString(),
                mode: manual ? 'manual' : 'auto',
                status: manual ? 'waiting' : 'queued',
                start: Math.min(...items.map((x) => x.start)),
                end: Math.max(...items.map((x) => x.end)),
                kind: 'batch',
                items,
                description: items.map((x, i) => `${i + 1}. ${x.description || '(no description)'}`).join('\n'),
              };
        writeRequests(dir, [...list.filter((x) => x.status !== 'draft'), one]);
        runNext(root, projects, name, () => undefined);
        return send(res, 200, {ok: true});
      }
      const r = list.find((x) => x.id === id);
      if (!r) return send(res, 404, {error: 'No such request'});
      if (r.status === 'working') return send(res, 409, {error: 'Claude is working on it right now'});
      if (action === 'undo' && r.backup && fs.existsSync(path.join(root, r.backup))) fs.copyFileSync(path.join(root, r.backup), path.join(dir, 'project.json'));
      if (action === 'delete' || action === 'undo') writeRequests(dir, list.filter((x) => x !== r));
      else {
        if (action === 'send' && manual) Object.assign(r, {mode: 'manual', status: 'waiting', result: undefined});
        else if (action === 'retry' || action === 'send') Object.assign(r, {mode: 'auto', status: 'queued', result: undefined});
        if (action === 'manual') Object.assign(r, {mode: 'manual', status: 'waiting'});
        if (action === 'done') Object.assign(r, {status: 'done'});
        writeRequests(dir, list);
        runNext(root, projects, name, () => undefined);
      }
      send(res, 200, {ok: true});
    },
    // Voice effects: makes the changed sound once (editor/server/voicefx.ts).
    'GET /api/voicefx': (_req, res) => send(res, 200, voiceEffects),
    'POST /api/voicefx': async (req, res) => {
      const {src, effect} = JSON.parse(await readBody(req));
      const rel = await makeVoiceFx(root, pub, src, effect as VoiceEffect);
      send(res, 200, {src: rel});
    },
    // Export: runs scripts/export.mjs on the project file.
    //   mode "save":   one video at the original video's full size, for their computer (Save video)
    //   mode "social": the TikTok + Instagram versions, cover and captions file
    //   mode "draft":  quick half-size check with the safe zones in red
    'POST /api/export': async (req, res) => {
      if (exportJob.running) return send(res, 409, {error: 'An export is already running'});
      const body = JSON.parse(await readBody(req));
      const name: string = body.name;
      const mode: 'save' | 'social' | 'draft' = body.mode ?? (body.draft ? 'draft' : 'social');
      const codec: 'h264' | 'h265' | 'prores' = ['h264', 'h265', 'prores'].includes(body.codec) ? body.codec : 'h264';
      const platform: 'tiktok' | 'instagram' | 'both' | 'youtube' = body.platform === 'tiktok' || body.platform === 'both' || body.platform === 'youtube' ? body.platform : 'instagram';
      const f = projectFile(name);
      const out = path.join('exports', safeName(name));
      // Number of videos this export renders, one after the other.
      const steps = mode === 'save' ? (platform === 'both' ? 2 : 1) : mode === 'draft' ? 1 : body.noCaptions ? 3 : 2;
      Object.assign(exportJob, {running: true, log: '', files: [], out: path.join(root, out), saved: '', savedList: [], progress: {pct: 0, stage: 'prepare', step: 0, steps, remaining: ''}, phone: noPhoneCopy()});
      exportCancelled = false;
      const startedAt = Date.now() - 2000;
      send(res, 200, {ok: true});
      const log = (t: string) => (exportJob.log = (exportJob.log + t).slice(-20000));
      const args = ['scripts/export.mjs', path.relative(root, f), '--name', safeName(name), '--out', out];
      let tmpProject = '';
      try {
        if (mode === 'draft') args.push('--draft');
        if (mode === 'save') {
          // Full size: each clip plays from a full-size H.264 copy of its original (made once, colours untouched).
          const t = JSON.parse(fs.readFileSync(f, 'utf8'));
          const idx = mediaIndex() as Record<string, Partial<Original> & {width: number; height: number}>;
          let scale = 1;
          // A chosen size renders from the full-size copies, so it stays sharp.
          for (const tr of t.tracks ?? []) {
            if (tr.kind !== 'video') continue;
            for (const it of tr.items) {
              const m = idx[it.props?.src];
              if (!m?.original || !m.origWidth || m.origWidth <= (m.width || 1080) || !fs.existsSync(m.original)) continue;
              const hdRel = `media/hd/${path.basename(it.props.src).replace(/_1080\.mp4$/, '').replace(/\.[^.]+$/, '')}_full.mp4`;
              const hd = path.join(pub, hdRel);
              if (!fs.existsSync(hd)) {
                log(`Preparing the full-size copy of ${m.original.split(path.sep).pop()} (once, takes a minute or two)…\n`);
                fs.mkdirSync(path.dirname(hd), {recursive: true});
                const info = probe(root, m.original);
                const filters = info && (info.transfer === 'arib-std-b67' || info.transfer === 'smpte2084') ? ['-vf', 'setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709'] : [];
                const r = await run('npx', ['remotion', 'ffmpeg', '-y', '-i', m.original, ...filters, '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', hd + '.part.mp4'], root, exportProcs);
                if (r.code !== 0) throw new Error(`Could not prepare the full-size video: ${r.err.slice(-500)}`);
                fs.renameSync(hd + '.part.mp4', hd);
              }
              it.props.src = hdRel;
              if (body.size === 'original') scale = Math.max(scale, m.origWidth / (t.format?.width ?? 1080));
            }
          }
          const shortSide = ({'4k': 2160, '2k': 1440, '1080': 1080, '720': 720} as Record<string, number>)[String(body.size)];
          if (shortSide) scale = shortSide / Math.min(t.format?.width ?? 1080, t.format?.height ?? 1920);
          tmpProject = path.join(root, out, '.save_project.json');
          fs.mkdirSync(path.dirname(tmpProject), {recursive: true});
          fs.writeFileSync(tmpProject, JSON.stringify(t));
          args[1] = path.relative(root, tmpProject);
          // Full precision: 1440 / 1080 must stay exactly 4/3 so the size comes out in whole pixels.
          args.push('--save', '--codec', codec, '--scale', String(scale), '--platform', platform);
          // Sizes for posting keep the bitrate under Instagram's limit.
          if (body.size === '1080' || body.size === '720') args.push('--post');
        }
      } catch (e) {
        exportJob.running = false;
        log(exportCancelled ? '\nExport cancelled.' : `\n${String(e)}\nStopped with an error.`);
        return;
      }
      if (exportCancelled) {
        exportJob.running = false;
        log('\nExport cancelled.');
        return;
      }
      const p = spawn('node', args, {cwd: root, env: process.env, detached: true});
      exportProcs.add(p);
      const add = (b: Buffer) => {
        const text = b.toString();
        log(text);
        // Remotion prints "Rendered 12/900, time remaining: 2m" then "Encoded 450/900" for each video.
        const pr = exportJob.progress;
        for (const line of text.split(/\r?\n/)) {
          if (/^> .*_cover_/.test(line)) Object.assign(pr, {stage: 'cover', pct: Math.max(pr.pct, 0.98), remaining: ''});
          else if (/^> /.test(line)) Object.assign(pr, {step: Math.min(pr.step + 1, pr.steps), stage: 'render', remaining: ''});
          const r = line.match(/Rendered (\d+)\/(\d+)(?:, time remaining: (.+))?/);
          const e = line.match(/Encoded (\d+)\/(\d+)/);
          const frac = r ? (0.9 * +r[1]) / +r[2] : e ? 0.9 + (0.1 * +e[1]) / +e[2] : -1;
          if (frac < 0) continue;
          if (r) Object.assign(pr, {stage: 'render', remaining: r[3]?.trim() ?? ''});
          if (e) Object.assign(pr, {stage: 'encode', remaining: ''});
          pr.pct = Math.min(1, (Math.max(pr.step, 1) - 1 + frac) / pr.steps);
        }
        for (const m of text.matchAll(/^SAVED (.+)$/gm)) {
          exportJob.saved = m[1].trim();
          exportJob.savedList.push(exportJob.saved);
        }
      };
      p.stdout.on('data', add);
      p.stderr.on('data', add);
      p.on('close', (code) => {
        exportProcs.delete(p);
        exportJob.running = false;
        if (code === 0) Object.assign(exportJob.progress, {pct: 1, stage: 'done', remaining: ''});
        if (tmpProject && fs.existsSync(tmpProject)) fs.rmSync(tmpProject);
        log(code === 0 ? '\nDone.' : exportCancelled ? '\nExport cancelled.' : `\nStopped with an error (code ${code}).`);
        if (exportCancelled) {
          // Half-made videos from this export are removed; finished ones (already saved) stay.
          try {
            const dir = path.join(root, out);
            const finished = new Set(exportJob.savedList.map((f) => path.join(root, 'exports', f)));
            for (const x of fs.readdirSync(dir)) {
              const f = path.join(dir, x);
              if (x.startsWith('.') || finished.has(f) || x === 'last_export_log.txt') continue;
              if (fs.statSync(f).isFile() && fs.statSync(f).mtimeMs >= startedAt) fs.rmSync(f);
            }
          } catch {
            // not important
          }
        }
        // The whole log is kept next to the videos, so Claude can read it when an export fails.
        try {
          fs.mkdirSync(path.join(root, out), {recursive: true});
          fs.writeFileSync(path.join(root, out, 'last_export_log.txt'), exportJob.log);
        } catch {
          // not important
        }
        const dir = path.join(root, out);
        exportJob.files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((x) => !x.startsWith('.')) : [];
        // A copy on their phone (iCloud): the videos, cover and captions file of this export, not quick drafts.
        if (code === 0 && !exportCancelled && mode !== 'draft') {
          const made =
            mode === 'save'
              ? exportJob.savedList.map((f) => path.join(root, 'exports', f))
              : exportJob.files.map((x) => path.join(dir, x)).filter((f) => /\.(mp4|mov|png|jpe?g|srt)$/i.test(f) && fs.statSync(f).mtimeMs >= startedAt);
          void copyToPhone(name, made.filter((f) => fs.existsSync(f)));
        }
      });
    },
    // Edit the cover by hand: the picture becomes a still clip in its own small project
    // (<name>__cover, not in the project list), so text, filters, lights and masks work as for a video.
    'POST /api/cover/edit': async (req, res) => {
      const name = safeName(JSON.parse(await readBody(req)).name ?? '');
      if (!fs.existsSync(projectFile(name))) return send(res, 404, {error: 'No such project'});
      const t = JSON.parse(fs.readFileSync(projectFile(name), 'utf8'));
      const coverName = `${name}__cover`;
      const cf = projectFile(coverName);
      const old = fs.existsSync(cf) ? JSON.parse(fs.readFileSync(cf, 'utf8')) : null;
      // Same picture and same shape as last time (or the one saved from here): carry on with their layers.
      if (old && old.format.width === t.format.width && t.cover?.image && (t.cover.image === old.coverBase || t.cover.image === old.coverSaved)) return send(res, 200, {name: coverName});
      const {width, height, fps} = t.format;
      const editDir = path.join(pub, 'covers', 'edit');
      fs.mkdirSync(editDir, {recursive: true});
      let base = t.cover?.image as string | undefined;
      let input = base ? path.join(pub, base) : '';
      if (!base) {
        // No picture yet: start from the chosen frame of the video.
        const ends = (t.tracks ?? []).flatMap((tr: {items?: {start: number; duration: number}[]}) => (tr.items ?? []).map((i) => i.start + i.duration));
        if (!ends.length) return send(res, 400, {error: 'There is no cover yet. Choose a picture first, or add your video.'});
        const lastFrame = Math.max(0, Math.ceil(Math.max(...ends) * fps) - 1);
        input = path.join(editDir, `${name}_frame.png`);
        const props = path.join(editDir, `.${name}_props.json`);
        fs.writeFileSync(props, JSON.stringify(t));
        const browser = process.env.BROWSER && process.env.BROWSER !== 'none' && fs.existsSync(process.env.BROWSER) ? [`--browser-executable=${process.env.BROWSER}`] : [];
        const r = await run('npx', ['remotion', 'still', 'src/index.ts', 'Timeline', input, `--props=${props}`, `--frame=${Math.min(lastFrame, Math.round((t.cover?.time ?? 0.5) * fps))}`, ...browser], root);
        fs.rmSync(props, {force: true});
        if (r.code !== 0) return send(res, 500, {error: `Could not take the frame of the video. ${r.err.slice(-300)}`});
        base = path.relative(pub, input);
      }
      if (!fs.existsSync(input)) return send(res, 404, {error: 'The cover picture is no longer in the editor. Choose it again.'});
      const clip = path.join(editDir, `${name}_${Date.now()}.mp4`);
      const r = await run('npx', ['remotion', 'ffmpeg', '-y', '-loop', '1', '-i', input, '-t', '10', '-r', String(fps), '-vf', `scale=${width}:${height}:force_original_aspect_ratio=increase:out_color_matrix=bt709,crop=${width}:${height},format=yuv420p`, '-c:v', 'libx264', '-preset', 'fast', '-crf', '12', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', clip], root);
      if (r.code !== 0) return send(res, 500, {error: `Could not open the picture. ${r.err.slice(-300)}`});
      // A new picture (from AI or a new upload) already holds any earlier text: start clean, keeping the old layers in versions.
      if (old) {
        const versions = path.join(path.dirname(cf), 'versions');
        fs.mkdirSync(versions, {recursive: true});
        fs.copyFileSync(cf, path.join(versions, `project_${Date.now()}.json`));
      }
      fs.mkdirSync(path.dirname(cf), {recursive: true});
      fs.writeFileSync(cf, JSON.stringify({
        version: 1,
        format: t.format,
        coverOf: name,
        coverBase: base,
        tracks: [
          {id: 'video', kind: 'video', items: [{id: 'cover-picture', start: 0, duration: 10, props: {src: path.relative(pub, clip), trimStart: 0, volume: 1, speed: 1, zooms: []}}]},
          {id: 'captions', kind: 'captions', items: []},
          {id: 'text', kind: 'graphics', items: []},
          {id: 'sfx', kind: 'audio', items: []},
        ],
      }, null, 1));
      send(res, 200, {name: coverName});
    },
    // Saves what shows at the white line as the cover of the video; older pictures are kept.
    'POST /api/cover/apply': async (req, res) => {
      const {name: raw, time} = JSON.parse(await readBody(req));
      const coverName = safeName(raw ?? '');
      const cf = projectFile(coverName);
      const c = fs.existsSync(cf) ? JSON.parse(fs.readFileSync(cf, 'utf8')) : null;
      if (!c?.coverOf || !fs.existsSync(projectFile(c.coverOf))) return send(res, 404, {error: 'No such cover'});
      const day = new Date();
      const yymmdd = `${String(day.getFullYear()).slice(2)}${String(day.getMonth() + 1).padStart(2, '0')}${String(day.getDate()).padStart(2, '0')}`;
      let n = 1;
      const fileFor = () => `covers/${yymmdd}_${c.coverOf}_cover_edit_v${String(n).padStart(2, '0')}.png`;
      while (fs.existsSync(path.join(pub, fileFor()))) n++;
      const png = path.join(pub, fileFor());
      fs.mkdirSync(path.dirname(png), {recursive: true});
      const props = path.join(path.dirname(cf), '.apply_props.json');
      fs.writeFileSync(props, JSON.stringify(c));
      const browser = process.env.BROWSER && process.env.BROWSER !== 'none' && fs.existsSync(process.env.BROWSER) ? [`--browser-executable=${process.env.BROWSER}`] : [];
      const r = await run('npx', ['remotion', 'still', 'src/index.ts', 'Timeline', png, `--props=${props}`, `--frame=${Math.max(0, Math.min(Math.round(c.format.fps * 10) - 1, Math.round(Number(time) * c.format.fps)))}`, ...browser], root);
      fs.rmSync(props, {force: true});
      if (r.code !== 0) return send(res, 500, {error: `Could not make the picture. ${r.err.slice(-300)}`});
      const main = JSON.parse(fs.readFileSync(projectFile(c.coverOf), 'utf8'));
      main.cover = {...(main.cover ?? {}), image: fileFor()};
      fs.writeFileSync(projectFile(c.coverOf), JSON.stringify(main, null, 1));
      fs.writeFileSync(cf, JSON.stringify({...c, coverSaved: fileFor()}, null, 1));
      send(res, 200, {name: c.coverOf, image: fileFor()});
    },
    // Cover preview: one frame of the project as a picture (half size), so they sees the cover before exporting.
    'POST /api/cover/preview': async (req, res) => {
      const {name, time, platform, full} = JSON.parse(await readBody(req));
      const t = JSON.parse(fs.readFileSync(projectFile(name), 'utf8'));
      const dir = path.join(root, 'exports', safeName(name));
      fs.mkdirSync(dir, {recursive: true});
      const props = path.join(dir, '.cover_props.json');
      fs.writeFileSync(props, JSON.stringify({...t, platform: platform === 'tiktok' || platform === 'youtube' ? platform : 'instagram'}));
      // full: the picture to download, at the video's size.
      const png = path.join(dir, full ? `${safeName(name)}_cover.png` : '.cover_preview.png');
      const browser = process.env.BROWSER && process.env.BROWSER !== 'none' && fs.existsSync(process.env.BROWSER) ? [`--browser-executable=${process.env.BROWSER}`] : [];
      // The frame must be inside the video: an empty or short project made Remotion stop with
      // "Cannot use frame …". Same end as timelineEnd() in src/schema.ts.
      const fps = t.format?.fps ?? 30;
      const ends = (t.tracks ?? []).flatMap((tr: {items?: {start: number; duration: number}[]}) => (tr.items ?? []).map((i) => i.start + i.duration));
      const lastFrame = Math.max(0, Math.ceil(Math.max(1 / fps, ...ends) * fps) - 1);
      if (!ends.length) {
        fs.rmSync(props, {force: true});
        return send(res, 400, {error: 'Your timeline is still empty. Add your video first: the cover is a frame of the video (or choose your own picture).'});
      }
      const frame = Math.min(lastFrame, Math.max(0, Math.round(Number(time) * fps)));
      const r = await run('npx', ['remotion', 'still', 'src/index.ts', 'Timeline', png, `--props=${props}`, `--frame=${frame}`, `--scale=${full ? 1 : 0.5}`, ...browser], root);
      fs.rmSync(props, {force: true});
      if (r.code !== 0) {
        // The full message goes to a log; the window shows the first useful line, not the end of the stack.
        fs.writeFileSync(path.join(dir, '.cover_error.log'), r.err);
        const line = r.err.split('\n').map((l) => l.trim()).find((l) => /error/i.test(l) && !/^at /.test(l)) ?? r.err.split('\n').find((l) => l.trim()) ?? '';
        return send(res, 500, {error: `Could not make the picture. ${line.slice(0, 240)} (full details: exports/${safeName(name)}/.cover_error.log)`});
      }
      fs.rmSync(path.join(dir, '.cover_error.log'), {force: true});
      send(res, 200, {file: `${safeName(name)}/${path.basename(png)}`});
    },
    // Sends an exported file to the browser, which saves it where they chooses.
    // Storyboard scene picture: the frame of their footage at time t of the video (main video layer),
    // 320 px wide, kept in projects/<name>/thumbs/ so each picture is made once.
    'GET /api/scene-frame': async (req, res, q) => {
      const name = safeName(q.get('name') ?? '');
      const t = Number(q.get('t'));
      if (!fs.existsSync(projectFile(name)) || !Number.isFinite(t)) return send(res, 404, {error: 'Not found'});
      const tl = JSON.parse(fs.readFileSync(projectFile(name), 'utf8'));
      type Clip = {start: number; duration: number; props: {src?: string; trimStart?: number; speed?: number}};
      const main = (tl.tracks ?? []).filter((tr: {id: string; kind: string}) => tr.kind === 'video' && !tr.id.startsWith('video-over') && !tr.id.startsWith('video-under'));
      const clips: Clip[] = main.flatMap((tr: {items: Clip[]}) => tr.items).filter((c: Clip) => c.props.src && /\.(mp4|mov|m4v|webm)$/i.test(c.props.src));
      const c = clips.find((x) => t >= x.start - 0.01 && t < x.start + x.duration) ?? [...clips].sort((a, b) => Math.abs(a.start - t) - Math.abs(b.start - t))[0];
      // Before the video is built: the clip named in the
      // storyboard ("Video 1") at time t of that clip, found in the plan's footage folders or its media list.
      const clipName = (q.get('clip') ?? '').trim().toLowerCase();
      if (!c && clipName) {
        let plan: {footageFolders?: string[]; footageFolder?: string; footage?: string[]} = {};
        try {
          plan = JSON.parse(fs.readFileSync(path.join(projects, name, 'plan.json'), 'utf8'));
        } catch {
          // no plan yet
        }
        const isVideo = (f: string) => /\.(mp4|mov|m4v|webm)$/i.test(f);
        const stem = (f: string) => path.basename(f).replace(/\.[^.]+$/, '').toLowerCase();
        const cands: string[] = (plan.footage ?? []).map((f) => path.join(root, 'public', f));
        for (const d of [...(plan.footageFolders ?? []), plan.footageFolder ?? ''].filter(Boolean))
          try {
            for (const f of fs.readdirSync(d)) cands.push(path.join(d, f));
          } catch {
            // folder not there (iCloud not downloaded or moved)
          }
        // "Video 2" (the name the storyboard uses, 2026-11-26) = the 2nd video of the plan when no file has that name.
        const nth = /^video\s*(\d+)$/.exec(clipName);
        const videos = cands.filter((f) => isVideo(f) && fs.existsSync(f));
        const hit = videos.find((f) => stem(f) === clipName) ?? (nth ? videos[Number(nth[1]) - 1] : undefined);
        // No picture is not an error (2026-11-26: a 404 showed in the console for every scene): 204, the page hides it.
        if (!hit) return void ((res.statusCode = 204), res.end());
        const dir = path.join(projects, name, 'thumbs');
        fs.mkdirSync(dir, {recursive: true});
        const out = path.join(dir, `${safeName(path.basename(hit))}_${t.toFixed(2)}.jpg`);
        if (!fs.existsSync(out)) {
          const r = await run('npx', ['remotion', 'ffmpeg', '-v', 'error', '-y', '-ss', Math.max(0, t + 0.05).toFixed(3), '-i', hit, '-frames:v', '1', '-vf', 'scale=320:-2', '-q:v', '4', out], root);
          if (r.code !== 0 || !fs.existsSync(out)) return send(res, 500, {error: 'Could not take the picture'});
        }
        res.setHeader('Cache-Control', 'max-age=3600');
        return serveFile(out, req, res);
      }
      if (!c) return void ((res.statusCode = 204), res.end());
      // A scene after the end of the timeline uses the last frame of the nearest clip (it gave no picture before).
      const inClip = Math.min(Math.max(0, t - c.start), Math.max(0, c.duration - 0.1));
      const at = Math.max(0, (c.props.trimStart ?? 0) + inClip * (c.props.speed ?? 1) + 0.05);
      const src = path.join(root, 'public', c.props.src!);
      if (!fs.existsSync(src)) return void ((res.statusCode = 204), res.end());
      const dir = path.join(projects, name, 'thumbs');
      fs.mkdirSync(dir, {recursive: true});
      const out = path.join(dir, `${safeName(path.basename(c.props.src!))}_${at.toFixed(2)}.jpg`);
      if (!fs.existsSync(out)) {
        const r = await run('npx', ['remotion', 'ffmpeg', '-v', 'error', '-y', '-ss', at.toFixed(3), '-i', src, '-frames:v', '1', '-vf', 'scale=320:-2', '-q:v', '4', out], root);
        if (r.code !== 0 || !fs.existsSync(out)) return send(res, 500, {error: 'Could not take the picture'});
      }
      res.setHeader('Cache-Control', 'max-age=3600');
      serveFile(out, req, res);
    },
    'GET /api/download': (req, res, q) => {
      const file = path.resolve(root, 'exports', q.get('file') ?? '');
      if (!file.startsWith(path.join(root, 'exports') + path.sep) || !fs.existsSync(file)) return send(res, 404, {error: 'Not found'});
      res.setHeader('Content-Disposition', `attachment; filename="${path.basename(file).replace(/"/g, '')}"`);
      serveFile(file, req, res);
    },
    'GET /api/export': (_req, res) => send(res, 200, exportJob),
    // Cancel export: stops the render and the browser it uses, then frees the export so they can start again.
    'POST /api/export/cancel': (_req, res) => {
      if (!exportJob.running) return send(res, 200, {ok: true, running: false});
      exportCancelled = true;
      exportJob.log += '\nCancelling the export…';
      killExport('SIGTERM');
      setTimeout(() => killExport('SIGKILL'), 4000);
      // If nothing was running yet (still getting ready), the export frees itself as soon as that step ends.
      if (!exportProcs.size) exportJob.running = false;
      send(res, 200, {ok: true, running: exportJob.running});
    },
    // Their answer to "Which iCloud project folder is this video for?" (or "Use another folder"): saved in the video's
    // plan.json (phoneProject) for its next exports, then the last export is copied there.
    'POST /api/export/phone': async (req, res) => {
      if (!fromEditorPage(req)) return send(res, 403, {error: 'Only the editor page can do this'});
      const body = JSON.parse(await readBody(req));
      const name = safeName(body.name ?? '');
      const project = cleanPhoneProject(body.project);
      const dir = path.join(projects, name);
      if (!fs.existsSync(dir)) return send(res, 404, {error: 'No such video'});
      if (!project) return send(res, 400, {error: 'Pick a folder, or type a plain folder name'});
      fs.writeFileSync(path.join(dir, 'plan.json'), JSON.stringify({...readPlan(dir), phoneProject: project}, null, 1));
      const ph = exportJob.phone;
      // Copy again: what is still waiting, or (another folder chosen after a copy) every file of the last export.
      const files = ph.name === name ? (ph.pending.length ? ph.pending : body.again ? exportJob.savedList.map((f) => path.join(root, 'exports', f)).filter((f) => fs.existsSync(f)) : []) : [];
      if (files.length && !exportJob.running) void copyToPhone(name, files);
      send(res, 200, {ok: true, project});
    },
    'POST /api/reveal': async (req, res) => {
      const {dir} = JSON.parse(await readBody(req));
      if (process.platform === 'darwin' && dir && fs.existsSync(dir)) spawn('open', [dir]);
      send(res, 200, {ok: true});
    },
  };

  return {
    name: 'dudu-editor-api',
    configureServer(server) {
      startAutoSave(root, server);
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://x');
        const handler = routes[`${req.method} ${url.pathname}`];
        if (!handler) {
          // Files in public/ are served here so files added while the page runs (Add media) work at once.
          if (req.method === 'GET' || req.method === 'HEAD') {
            const p = path.join(pub, decodeURIComponent(url.pathname));
            if (p.startsWith(pub + path.sep) && fs.existsSync(p) && fs.statSync(p).isFile()) return serveFile(p, req, res);
          }
          return next();
        }
        try {
          await handler(req as Req, res, url.searchParams);
        } catch (e) {
          console.error('[editor]', e);
          send(res, 500, {error: String(e)});
        }
      });
    },
  };
};
