// Cover block (the user "the cover as first frame in the video, but not actually part of the video, and I
// can just edit it from the normal place where I edit my video"). The cover layers live in the video's own project
// at negative times (-1 to 0 s, editor/src/store.ts COVER_LEAD): the background and their cut-out on the rows "cover"
// and "cover-you", the title and subtitle copied onto their own text rows. The editor shows them in a block in front
// of 0:00; renders of the video never draw them. These routes only make the pictures the Cover tab needs
// (editor/src/CoverStudio.tsx): a clean frame of the footage, a picture fitted to the video's size, their cut-out
// (scripts/cover_cutout.swift, the Mac's own AI, free) and the cover picture itself (the block, rendered).
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import type {IncomingMessage, ServerResponse} from 'node:http';
import {readCoverStyle} from './requests';

type Run = (cmd: string, args: string[], cwd: string) => Promise<{code: number; err: string}>;
type Ctx = {
  root: string;
  pub: string;
  projectFile: (name: string) => string;
  run: Run;
  send: (res: ServerResponse, status: number, body: unknown) => void;
  readBody: (req: IncomingMessage) => Promise<string>;
  safeName: (s: string) => string;
};
type Item = {id: string; start: number; duration: number; type?: string; anim?: unknown; layout?: unknown; props: Record<string, unknown>};
type Track = {id: string; kind: string; hidden?: boolean; items: Item[]};
type Project = {format: {width: number; height: number; fps: number}; tracks: Track[]; cover?: {time?: number; image?: string}; [k: string]: unknown};

export const COVER_LEAD = 1; // same as editor/src/store.ts
// Layers copied from the video as the cover's title: text-like graphics that start in the first 3 seconds.
const TITLE_TYPES = ['text', 'twoSizeHeadline', 'hookHeadline', 'curvedText', 'bigWord', 'kineticLine'];

// Cover layers never move: no entrance, exit or loop.
const stillItem = (i: Item): Item => {
  const {anim: _anim, ...rest} = i;
  const p = {...rest.props};
  for (const k of ['animIn', 'animOut', 'animLoop']) if (k in p) p[k] = 'none';
  if (rest.type === 'picture' || rest.type === 'text') p.still = true;
  return {...rest, props: p};
};

// A copy of the project with the cover block moved to 0 s and nothing else: to render the cover picture.
export const coverBlockProject = (p: Project) => {
  const has = p.tracks.some((tr) => tr.items.some((i) => i.start < 0));
  if (!has) return null;
  return {...p, tracks: p.tracks.map((tr) => ({...tr, items: tr.items.filter((i) => i.start < 0).map(stillItem).map((i) => ({...i, start: Math.round((i.start + COVER_LEAD) * 1000) / 1000}))}))};
};

export const coverRoutes = ({root, pub, projectFile, run, send, readBody, safeName}: Ctx) => {
  const editDir = path.join(pub, 'covers', 'edit');
  const rel = (abs: string) => path.relative(pub, abs);
  const stamp = () => Date.now().toString(36);
  const browser = () => (process.env.BROWSER && process.env.BROWSER !== 'none' && fs.existsSync(process.env.BROWSER) ? [`--browser-executable=${process.env.BROWSER}`] : []);
  const read = (name: string): Project => JSON.parse(fs.readFileSync(projectFile(name), 'utf8'));
  const still = async (props: unknown, png: string, frame: number) => {
    const file = path.join(path.dirname(png), `.${path.basename(png)}.props.json`);
    fs.writeFileSync(file, JSON.stringify(props));
    const r = await run('npx', ['remotion', 'still', 'src/index.ts', 'Timeline', png, `--props=${file}`, `--frame=${frame}`, ...browser()], root);
    fs.rmSync(file, {force: true});
    if (r.code !== 0 || !fs.existsSync(png)) throw new Error(`Could not make the picture. ${r.err.slice(-300)}`);
  };

  // Any picture fitted to the video's size (filled, centre kept).
  const fit = async (srcAbs: string, main: string, kind: string) => {
    const f = read(main).format;
    fs.mkdirSync(editDir, {recursive: true});
    const png = path.join(editDir, `${safeName(main)}_${kind}_${stamp()}.png`);
    const r = await run('npx', ['remotion', 'ffmpeg', '-v', 'error', '-y', '-i', srcAbs, '-frames:v', '1', '-vf', `scale=${f.width}:${f.height}:force_original_aspect_ratio=increase,crop=${f.width}:${f.height}`, png], root);
    if (r.code !== 0 || !fs.existsSync(png)) throw new Error(`Could not read the picture. ${r.err.slice(-300)}`);
    return rel(png);
  };

  // The video's footage at time t, without captions, titles, graphics or the cover (video layers and their looks only).
  const frame = async (main: string, t: number) => {
    const p = read(main);
    const looks = ['filter', 'videoFx', 'zoom'];
    const tracks = p.tracks
      .filter((tr) => tr.kind === 'video' || tr.kind === 'graphics')
      .map((tr) => ({...tr, items: tr.items.filter((i) => i.start >= 0 && (tr.kind === 'video' || looks.includes(i.type ?? '')))}));
    const ends = tracks.filter((tr) => tr.kind === 'video' && !tr.hidden).flatMap((tr) => tr.items.map((i) => i.start + i.duration));
    if (!ends.length) throw new Error('This video has no footage yet. Upload a picture instead.');
    const fps = p.format.fps;
    const last = Math.max(0, Math.ceil(Math.max(...ends) * fps) - 1);
    fs.mkdirSync(editDir, {recursive: true});
    const png = path.join(editDir, `${safeName(main)}_frame_${stamp()}.png`);
    await still({...p, tracks, hideCaptions: true}, png, Math.min(last, Math.max(0, Math.round(t * fps))));
    return rel(png);
  };

  // Their cut-out from a picture inside public/ (made once per picture).
  const cutout = async (src: string) => {
    const input = path.join(pub, src);
    if (!fs.existsSync(input)) throw new Error('The picture is no longer in the editor.');
    fs.mkdirSync(editDir, {recursive: true});
    const out = path.join(editDir, `${path.basename(src).replace(/\.[^.]+$/, '')}_cutout.png`);
    if (!fs.existsSync(out)) {
      const r = await run('swift', [path.join(root, 'scripts', 'cover_cutout.swift'), input, out], root);
      if (r.code !== 0 || !fs.existsSync(out)) throw new Error(r.code === 2 ? 'No person found in this picture.' : `Could not cut out the person. ${r.err.slice(-300)}`);
    }
    return rel(out);
  };

  // The title layers of the video (first 3 seconds), with their row, ready to copy into the cover block.
  const titlesOf = (p: Project) =>
    p.tracks
      .filter((tr) => tr.kind === 'graphics' && !tr.hidden)
      .flatMap((tr) => tr.items.filter((i) => TITLE_TYPES.includes(i.type ?? '') && i.start >= 0 && i.start < 3).map((i) => ({track: tr.id, item: i})));

  // Their usual cover background (preferences/<user>_cover_style.md "Background"), inside public/.
  const defaultBackground = () => {
    const b = readCoverStyle(root).background.replace(/^public\//, '');
    return b && fs.existsSync(path.join(pub, b)) ? b : '';
  };

  const fail = (res: ServerResponse, e: unknown) => send(res, 500, {error: String((e as Error).message ?? e)});
  const body = async (req: IncomingMessage) => JSON.parse((await readBody(req)) || '{}');

  return {
    // What the Cover tab needs: the video's length, its old cover picture, its title layers, the usual background.
    'GET /api/cover/info': (_req: IncomingMessage, res: ServerResponse, q: URLSearchParams) => {
      const name = safeName(q.get('name') ?? '');
      if (!fs.existsSync(projectFile(name))) return send(res, 404, {error: 'No such project'});
      const t = read(name);
      const ends = t.tracks.filter((tr) => tr.kind === 'video').flatMap((tr) => tr.items.filter((i) => i.start >= 0).map((i) => i.start + i.duration));
      send(res, 200, {duration: ends.length ? Math.max(...ends) : 0, coverImage: t.cover?.image ?? '', coverTime: t.cover?.time ?? 0.5, titles: titlesOf(t), defaultBackground: defaultBackground()});
    },
    'POST /api/cover/frame': async (req: IncomingMessage, res: ServerResponse) => {
      const b = await body(req);
      try {
        send(res, 200, {png: await frame(safeName(b.name ?? ''), Number(b.time) || 0)});
      } catch (e) {
        fail(res, e);
      }
    },
    // A picture inside public/ (uploaded, pasted or their usual background) fitted to the video's size.
    'POST /api/cover/fit': async (req: IncomingMessage, res: ServerResponse) => {
      const b = await body(req);
      const src = String(b.src ?? '');
      if (!src || src.includes('..') || !fs.existsSync(path.join(pub, src))) return send(res, 404, {error: 'The picture is not in the editor.'});
      try {
        send(res, 200, {png: await fit(path.join(pub, src), safeName(b.name ?? ''), b.kind === 'background' ? 'background' : 'picture')});
      } catch (e) {
        fail(res, e);
      }
    },
    'POST /api/cover/cutout': async (req: IncomingMessage, res: ServerResponse) => {
      const src = String((await body(req)).src ?? '');
      if (!src || src.includes('..')) return send(res, 400, {error: 'No picture'});
      try {
        send(res, 200, {png: await cutout(src)});
      } catch (e) {
        fail(res, e);
      }
    },
    // The picture of a video's card in My projects: its cover.
    // The cover block (rendered once, kept in projects/<name>/thumbs/ until the block changes), else its own cover
    // picture, else the chosen cover frame of the footage, else the footage at 0.5 s.
    'GET /api/project-cover': async (_req: IncomingMessage, res: ServerResponse, q: URLSearchParams) => {
      const name = safeName(q.get('name') ?? '');
      if (!fs.existsSync(projectFile(name))) return send(res, 404, {error: 'No such project'});
      const p = read(name);
      const sendFile = (f: string) => {
        res.statusCode = 200;
        res.setHeader('Content-Type', /\.jpe?g$/i.test(f) ? 'image/jpeg' : /\.webp$/i.test(f) ? 'image/webp' : 'image/png');
        res.setHeader('Cache-Control', 'no-cache');
        fs.createReadStream(f).pipe(res);
      };
      const block = coverBlockProject(p);
      if (block) {
        const key = createHash('sha1').update(JSON.stringify(block.tracks)).digest('hex').slice(0, 12);
        const dir = path.join(path.dirname(projectFile(name)), 'thumbs');
        fs.mkdirSync(dir, {recursive: true});
        const png = path.join(dir, `cover_block_${key}.png`);
        try {
          if (!fs.existsSync(png)) {
            const full = png.replace(/\.png$/, '_full.png');
            await still({...block, platform: 'instagram'}, full, Math.round((COVER_LEAD / 2) * block.format.fps));
            await run('npx', ['remotion', 'ffmpeg', '-v', 'error', '-y', '-i', full, '-vf', 'scale=360:-2', png], root);
            if (!fs.existsSync(png)) fs.renameSync(full, png);
            else fs.rmSync(full, {force: true});
          }
          return sendFile(png);
        } catch {
          // fall through to the other pictures
        }
      }
      if (p.cover?.image && fs.existsSync(path.join(pub, p.cover.image))) return sendFile(path.join(pub, p.cover.image));
      res.statusCode = 302;
      res.setHeader('Location', `/api/scene-frame?name=${encodeURIComponent(name)}&t=${(p.cover?.time ?? 0.5).toFixed(2)}`);
      res.end();
    },
    // The cover picture from the cover block (full size), in exports/<name>/ for Download and the Cover tab.
    'POST /api/cover/still': async (req: IncomingMessage, res: ServerResponse) => {
      const b = await body(req);
      const name = safeName(b.name ?? '');
      if (!fs.existsSync(projectFile(name))) return send(res, 404, {error: 'No such project'});
      const block = coverBlockProject(read(name));
      if (!block) return send(res, 400, {error: 'There is no cover block yet.'});
      const dir = path.join(root, 'exports', name);
      fs.mkdirSync(dir, {recursive: true});
      const png = path.join(dir, b.full ? `${name}_cover.png` : '.cover_preview.png');
      try {
        await still({...block, platform: b.platform === 'tiktok' || b.platform === 'youtube' ? b.platform : 'instagram'}, png, Math.round((COVER_LEAD / 2) * block.format.fps));
        send(res, 200, {file: `${name}/${path.basename(png)}`});
      } catch (e) {
        fail(res, e);
      }
    },
  };
};
