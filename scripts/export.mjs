// Export a finished timeline for posting, in one go.
//
//   node scripts/export.mjs timeline.json [--name 261024_my_video] [--version v01] [--out exports] [--cover 0.5] [--draft]
//
// Makes, in the --out folder:
//   <name>_tiktok_<v>.mp4      captions kept above TikTok's bottom safe zone
//   <name>_instagram_<v>.mp4   captions kept above Instagram's bottom safe zone
//   <name>_cover_<v>.png       one frame (--cover seconds) to use as the cover
//   <name>_captions_<v>.srt    caption text file to upload to the app
//   <name>_safe_zone_check_<v>.md  graphics or captions that sit under an app's buttons
// --nocaptions also makes <name>_nocaptions_<v>.mp4 (only if captions are ever added in the app instead).
// --draft makes only <name>_draft_<v>.mp4: half size, fast, with the TikTok safe zones in red.
// --save [--codec h264|h265|prores] [--scale 1.333] makes only <name>_<W>x<H>_<v>.mp4 (or .mov for ProRes):
//   one video at the original video's size for their computer (the page's "Save video"), next free version,
//   plus <name>_cover_<v>.png (also put inside each video as its picture) and <name>_caption_<v>.txt (the post caption, if written).
// In the cloud, set BROWSER=/path/to/chrome-headless-shell.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

const args = process.argv.slice(2);
const opt = (k, d) => {
  const i = args.indexOf(k);
  if (i < 0) return d;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const draft = args.includes('--draft');
const saveMode = args.includes('--save');
if (saveMode) args.splice(args.indexOf('--save'), 1);
const codec = opt('--codec', 'h264');
const scale = Number(opt('--scale', '1'));
// --post: ready to post (1080 on the short side, bitrate under Instagram's 25 Mbps limit).
const postMode = args.includes('--post');
if (postMode) args.splice(args.indexOf('--post'), 1);
const platformOpt = opt('--platform', 'instagram');
// --platform both: the same edit made twice, each with captions kept above that app's buttons.
const savePlatforms = platformOpt === 'both' ? ['instagram', 'tiktok'] : [platformOpt === 'tiktok' || platformOpt === 'youtube' ? platformOpt : 'instagram'];
const noCaptions = args.includes('--nocaptions');
if (noCaptions) args.splice(args.indexOf('--nocaptions'), 1);
if (draft) args.splice(args.indexOf('--draft'), 1);
const out = opt('--out', 'exports');
const version = opt('--version', 'v01');
const cover = Number(opt('--cover', '0.5'));
const today = new Date().toISOString().slice(2, 10).replace(/-/g, '');
const src = args[0] ?? 'timeline.json';
const name = opt('--name', `${today}_${path.basename(src, '.json')}`);
const timeline = JSON.parse(fs.readFileSync(src, 'utf8'));
// The cover block: layers at negative times are the cover, not part of the video. They are
// never drawn in the video (they end at 0 s); when there is a block, it is the cover picture (rendered at its middle).
const COVER_LEAD = 1; // same as editor/src/store.ts
// Cover layers never move: no entrance, exit or loop.
const coverStillItem = ({anim, ...i}) => {
  const p = {...i.props};
  for (const k of ['animIn', 'animOut', 'animLoop']) if (k in p) p[k] = 'none';
  if (i.type === 'picture' || i.type === 'text') p.still = true;
  return {...i, props: p};
};
const coverBlock = (timeline.tracks ?? []).some((tr) => (tr.items ?? []).some((i) => i.start < 0))
  ? {...timeline, tracks: timeline.tracks.map((tr) => ({...tr, items: (tr.items ?? []).filter((i) => i.start < 0).map(coverStillItem).map((i) => ({...i, start: Math.round((i.start + COVER_LEAD) * 1000) / 1000}))}))}
  : null;
const coverStill = (platform) => (coverBlock ? [{...coverBlock, platform}, Math.round((COVER_LEAD / 2) * timeline.format.fps)] : [{...timeline, platform}, Math.round((timeline.cover?.time ?? cover) * timeline.format.fps)]);
// A wide video is for YouTube; its only safe zone is the margin all round.
const wideVideo = timeline.format.width > timeline.format.height;
fs.mkdirSync(out, {recursive: true});
const file = (kind, ext) => path.join(out, `${name}_${kind}_${version}.${ext}`);

// BROWSER=none is how the editor tells Vite not to open a tab, so it is never a browser path here.
const browserPath = process.env.BROWSER && process.env.BROWSER !== 'none' && fs.existsSync(process.env.BROWSER) ? process.env.BROWSER : '';
// Cut-outs of them (public/cutouts/*.webm) must say they are bt709 like their footage; without that label the
// export reads their colours differently and the picture gets paler while they are on screen. Unlabelled ones
// are labelled here (a copy of the file with the label added, pixels untouched) before rendering.
for (const tr of timeline.tracks ?? []) {
  for (const it of tr.items ?? []) {
    const s = it.props?.src;
    if (typeof s !== 'string' || !s.startsWith('cutouts/') || !s.endsWith('.webm')) continue;
    const f = path.join('public', s);
    if (!fs.existsSync(f)) continue;
    const probe = spawnSync('npx', ['remotion', 'ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=color_space', '-of', 'csv=p=0', f], {encoding: 'utf8'});
    if (probe.status !== 0 || /bt709/.test(probe.stdout)) continue;
    const tmp = f.replace(/\.webm$/, '.labelled.webm');
    const r = spawnSync('npx', ['remotion', 'ffmpeg', '-v', 'error', '-y', '-c:v', 'libvpx-vp9', '-i', f, '-map', '0', '-c', 'copy', '-bsf:v', 'vp9_metadata=color_space=bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', tmp], {stdio: 'inherit'});
    if (r.status === 0 && fs.existsSync(tmp)) {
      fs.renameSync(tmp, f);
      console.log(`Labelled the colours of ${s} (bt709).`);
    } else console.log(`Could not label the colours of ${s}; it may look paler. Ask Claude.`);
  }
}

const browser = browserPath ? [`--browser-executable=${browserPath}`] : [];
// The Mac's graphics chip draws filters and effects about 9 times faster, same look (tested 2026-10-30: 7 s instead of 63 s for 1 s of video).
const gl = process.platform === 'darwin' ? ['--gl=angle'] : [];
const remotion = (cmd, props, target, extra = []) => {
  const propsFile = path.join(out, `.props_${path.basename(target)}.json`);
  fs.writeFileSync(propsFile, JSON.stringify(props));
  console.log(`\n> ${target}`);
  const r = spawnSync('npx', ['remotion', cmd, 'src/index.ts', 'Timeline', target, `--props=${propsFile}`, ...browser, ...(cmd === 'render' ? gl : []), ...extra], {stdio: 'inherit'});
  fs.rmSync(propsFile);
  if (r.status !== 0) process.exit(r.status ?? 1);
};

if (saveMode) {
  const W = Math.round((timeline.format.width * scale) / 2) * 2;
  const H = Math.round((timeline.format.height * scale) / 2) * 2;
  const ext = codec === 'prores' ? 'mov' : 'mp4';
  const extra = ['--concurrency=4', `--scale=${scale}`, `--codec=${codec}`];
  // High quality but a sensible size (grain and glitch effects can otherwise make files of 1 GB a minute).
  if (codec === 'prores') extra.push('--prores-profile=hq');
  else if (codec === 'h265') extra.push('--crf=22', '--max-rate=18M', '--buffer-size=36M');
  else extra.push(postMode ? '--crf=15' : '--crf=18', postMode ? '--max-rate=20M' : '--max-rate=30M', postMode ? '--buffer-size=40M' : '--buffer-size=60M');
  // The cover: their own picture when they chose one, else the chosen frame (0.5 s when none was chosen).
  let n = 1;
  const coverImage = !coverBlock && timeline.cover?.image && fs.existsSync(path.join('public', timeline.cover.image)) ? path.join('public', timeline.cover.image) : '';
  const coverExt = coverImage ? path.extname(coverImage).slice(1).toLowerCase() || 'png' : 'png';
  const coverTarget = () => path.join(out, `${name}_cover_v${String(n).padStart(2, '0')}.${coverExt}`);
  while (fs.existsSync(coverTarget())) n++;
  if (coverImage) fs.copyFileSync(coverImage, coverTarget());
  else {
    const [props, at] = coverStill(savePlatforms[0]);
    remotion('still', props, coverTarget(), [`--frame=${at}`, `--scale=${postMode ? 1 : scale}`]);
  }
  console.log(`SAVED ${path.relative('exports', coverTarget())}`);
  // The cover is also drawn on the very first frame of each video (1/30 s). Finder, Photos and the iPhone Files app
  // show that frame as the video's picture and ignore the artwork stored inside (the user "when I add a
  // cover it's not the actual picture that appears on the cover of the video in my files").
  let firstFrame = coverImage ? timeline.cover.image : '';
  let tmpFirst = '';
  if (!firstFrame && /\.png$/i.test(coverTarget())) {
    tmpFirst = path.join('public', 'covers', `.export_first_frame_${process.pid}.png`);
    fs.mkdirSync(path.dirname(tmpFirst), {recursive: true});
    fs.copyFileSync(coverTarget(), tmpFirst);
    firstFrame = path.relative('public', tmpFirst);
  }
  const videos = [];
  for (const platform of savePlatforms) {
    let n = 1;
    const target = () => path.join(out, `${name}_${platform}_${W}x${H}_v${String(n).padStart(2, '0')}.${ext}`);
    while (fs.existsSync(target())) n++;
    videos.push(target());
    remotion('render', {...timeline, platform, ...(firstFrame ? {coverFirstFrame: firstFrame} : {})}, target(), extra);
    console.log(`SAVED ${path.relative('exports', target())}`);
  }
  if (tmpFirst && fs.existsSync(tmpFirst)) fs.rmSync(tmpFirst);
  // The cover also goes INSIDE each video file as its picture (the user "the cover picture does not
  // appear in the thumbnail once I have downloaded the video"). Stored as the file's artwork, the way a film
  // from the Apple TV app carries its poster: the video and sound are copied untouched. If this step fails,
  // the video stays as it was and the cover is still saved next to it.
  const coverFile = coverTarget();
  if (/\.(png|jpe?g)$/i.test(coverFile)) {
    for (const v of videos) {
      const tmp = v.replace(/(\.[^.]+)$/, '.with_cover$1');
      const r = spawnSync('npx', ['remotion', 'ffmpeg', '-v', 'error', '-y', '-i', v, '-i', coverFile, '-map', '0', '-map', '1', '-c', 'copy', '-disposition:v:1', 'attached_pic', '-movflags', '+faststart', tmp], {stdio: 'inherit'});
      if (r.status === 0 && fs.existsSync(tmp) && fs.statSync(tmp).size >= fs.statSync(v).size * 0.98) {
        fs.renameSync(tmp, v);
        console.log(`Cover picture put inside ${path.basename(v)}.`);
      } else {
        if (fs.existsSync(tmp)) fs.rmSync(tmp);
        console.log(`Could not put the cover picture inside ${path.basename(v)}; the cover is still saved next to it.`);
      }
    }
  } else console.log('The cover picture is not a PNG or JPEG, so it is saved next to the video but not put inside it.');
  // The post caption (Edit the caption, project "postCaption") as a text file next to the cover,
  // so it is copied to their phone with the video and the cover. Nothing is written when there is no caption yet.
  const postCaption = String(timeline.postCaption ?? '').trim();
  if (postCaption) {
    let c = 1;
    const captionTarget = () => path.join(out, `${name}_caption_v${String(c).padStart(2, '0')}.txt`);
    while (fs.existsSync(captionTarget())) c++;
    fs.writeFileSync(captionTarget(), postCaption + '\n');
    console.log(`SAVED ${path.relative('exports', captionTarget())}`);
  } else console.log('No post caption written yet, so no caption file.');
  // The reply message people get when they comment, as a text file next to the caption.
  const commentDm = String(timeline.commentDm ?? '').trim();
  if (commentDm) {
    let c = 1;
    const dmTarget = () => path.join(out, `${name}_comment_reply_v${String(c).padStart(2, '0')}.txt`);
    while (fs.existsSync(dmTarget())) c++;
    fs.writeFileSync(dmTarget(), (timeline.commentKeyword ? `Keyword: ${timeline.commentKeyword}\n\n` : '') + commentDm + '\n');
    console.log(`SAVED ${path.relative('exports', dmTarget())}`);
  }
  process.exit(0);
}

if (draft) {
  remotion('render', {...timeline, platform: wideVideo ? 'youtube' : 'tiktok', showSafeZones: true}, file('draft', 'mp4'), ['--scale=0.5', '--crf=30', '--concurrency=4']);
  process.exit(0);
}

const mainPlatform = wideVideo ? 'youtube' : 'tiktok';
remotion('render', {...timeline, platform: mainPlatform}, file(mainPlatform, 'mp4'), ['--concurrency=4']);
if (!wideVideo) remotion('render', {...timeline, platform: 'instagram'}, file('instagram', 'mp4'), ['--concurrency=4']);
if (noCaptions) remotion('render', {...timeline, platform: mainPlatform, hideCaptions: true}, file('nocaptions', 'mp4'), ['--concurrency=4']);
{
  const [props, at] = coverStill(mainPlatform);
  remotion('still', props, file('cover', 'png'), [`--frame=${at}`]);
}

// Captions as an .srt file: one entry per caption line.
const stamp = (s) => {
  const ms = Math.round(s * 1000);
  const p = (n, w = 2) => String(n).padStart(w, '0');
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
};
const lines = timeline.tracks.filter((t) => t.kind === 'captions').flatMap((t) => t.items).sort((a, b) => a.start - b.start);
fs.writeFileSync(file('captions', 'srt'), lines.map((c, i) => `${i + 1}\n${stamp(c.start)} --> ${stamp(c.start + c.duration)}\n${c.props.text}\n`).join('\n'));

// Safe zone check (from src/brand.ts). Graphics are checked when they have x, y, width and height props.
const zones = wideVideo
  ? {youtube: {top: 54, bottom: 54, left: 96, right: 96, stepY: 540, rightBelowStep: 96}}
  : {
      tiktok: {top: 160, bottom: 480, left: 120, right: 120, stepY: 840, rightBelowStep: 300},
      instagram: {top: 250, bottom: 385, left: 70, right: 55, stepY: 860, rightBelowStep: 193},
    };
const {width: W, height: H} = timeline.format;
const report = [`# Safe zone check: ${name}`, ''];
for (const [platform, z] of Object.entries(zones)) {
  const problems = [];
  for (const g of timeline.tracks.filter((t) => t.kind === 'graphics').flatMap((t) => t.items)) {
    const {x, y, width, height} = g.props ?? {};
    if ([x, y, width, height].some((v) => typeof v !== 'number')) continue;
    const right = y + height > z.stepY ? z.rightBelowStep : z.right;
    const out = [];
    if (y < z.top) out.push('top');
    if (y + height > H - z.bottom) out.push('bottom');
    if (x < z.left) out.push('left');
    if (x + width > W - right) out.push('right (buttons)');
    if (out.length) problems.push(`- ${g.start.toFixed(1)} s, ${g.type} "${g.id}": too close to the ${out.join(', ')}`);
  }
  report.push(`## ${platform}`, '', ...(problems.length ? problems : ['- nothing found']), '');
}
report.push('Graphics without x, y, width and height (most of the library places itself inside the safe zone) are not checked: look at the draft.');
fs.writeFileSync(file('safe_zone_check', 'md'), report.join('\n'));
console.log(`\nDone. Files in ${out}/`);
