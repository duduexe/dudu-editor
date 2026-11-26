// Loudness pass for a finished export.
//
//   node scripts/loudness.mjs <video.mp4|mov> [--lufs -14] [--tp -1] [--measure]
//
// Two-pass loudness normalisation of the whole mix (voice + music + effects) to -14 LUFS with a true peak of
// at most -1 dBTP (Instagram, TikTok and YouTube all play around -14 LUFS). The picture and the cover artwork
// are copied as they are; only the sound is rewritten (AAC 256k, 48 kHz). The file is replaced in place only
// when the result measures inside the target; otherwise the original stays.
// Prints one line the editor reads: LOUDNESS {"before":{...},"after":{...},"target":{...},"changed":true}
// and appends the numbers to <video folder>/loudness_log.md.
// --measure only measures, changes nothing. Used by scripts/export.mjs (--save) after the cover step.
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
const measureOnly = args.includes('--measure');
if (measureOnly) args.splice(args.indexOf('--measure'), 1);
const targetI = Number(opt('--lufs', '-14'));
const targetTP = Number(opt('--tp', '-1'));
const file = args[0];
if (!file || !fs.existsSync(file)) {
  console.error('Usage: node scripts/loudness.mjs <video> [--lufs -14] [--tp -1] [--measure]');
  process.exit(1);
}

const ffmpeg = (a) => {
  // System ffmpeg first (has loudnorm); Remotion's bundled one as the fallback.
  let r = spawnSync('ffmpeg', a, {encoding: 'utf8', maxBuffer: 64 * 1024 * 1024});
  if (r.error) r = spawnSync('npx', ['remotion', 'ffmpeg', ...a], {encoding: 'utf8', maxBuffer: 64 * 1024 * 1024});
  return r;
};

// loudnorm prints its measurements as a JSON block at the end of stderr.
const measure = (f, filterExtra = '') => {
  const r = ffmpeg(['-hide_banner', '-nostats', '-i', f, '-map', '0:a:0', '-vn', '-af', `loudnorm=I=${targetI}:TP=${targetTP}:LRA=11${filterExtra}:print_format=json`, '-f', 'null', '-']);
  const m = /\{[^{}]*"input_i"[^{}]*\}/s.exec(r.stderr ?? '');
  if (!m) return null;
  const j = JSON.parse(m[0]);
  return {lufs: Number(j.input_i), truePeak: Number(j.input_tp), lra: Number(j.input_lra), thresh: Number(j.input_thresh), offset: Number(j.target_offset)};
};
const round = (n) => Math.round(n * 10) / 10;
const show = (m) => ({lufs: round(m.lufs), truePeak: round(m.truePeak), lra: round(m.lra)});

const hasAudio = ffmpeg(['-hide_banner', '-i', file]).stderr?.includes('Audio:');
const result = {file: path.basename(file), target: {lufs: targetI, truePeak: targetTP}, changed: false};
if (!hasAudio) {
  result.note = 'no sound in this video';
  console.log('LOUDNESS ' + JSON.stringify(result));
  process.exit(0);
}
const before = measure(file);
if (!before || !Number.isFinite(before.lufs)) {
  result.note = 'could not measure the sound; file left as it was';
  console.log('LOUDNESS ' + JSON.stringify(result));
  process.exit(0);
}
result.before = show(before);

const inside = (m) => Math.abs(m.lufs - targetI) <= 0.6 && m.truePeak <= targetTP + 0.05;
if (measureOnly) {
  result.after = result.before;
  console.log('LOUDNESS ' + JSON.stringify(result));
  process.exit(0);
}

// Second pass: linear gain from the first measurement, with the limiter aiming 0.5 dB under the
// peak target so the AAC encoding cannot push the true peak back over it.
const aimTP = targetTP - 0.5;
const ext = path.extname(file);
const tmp = file.replace(/(\.[^.]+)$/, '.loudness_tmp$1');
const filter = `loudnorm=I=${targetI}:TP=${aimTP}:LRA=11:measured_I=${before.lufs}:measured_TP=${before.truePeak}:measured_LRA=${before.lra}:measured_thresh=${before.thresh}:offset=${before.offset}:linear=true:print_format=summary`;
const r = ffmpeg(['-hide_banner', '-loglevel', 'error', '-y', '-i', file, '-map', '0', '-c', 'copy', '-af', filter, '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-movflags', '+faststart', tmp]);
let after = null;
if (r.status === 0 && fs.existsSync(tmp)) after = measure(tmp);
if (after && inside(after)) {
  fs.renameSync(tmp, file);
  result.after = show(after);
  result.changed = true;
} else {
  if (fs.existsSync(tmp)) fs.rmSync(tmp);
  result.after = after ? show(after) : result.before;
  result.note = 'the loudness pass did not reach the target, so the original sound was kept';
}
console.log('LOUDNESS ' + JSON.stringify(result));

const log = path.join(path.dirname(file), 'loudness_log.md');
const line = `- ${new Date().toISOString().slice(0, 16).replace('T', ' ')} ${path.basename(file)}: before ${result.before.lufs} LUFS, peak ${result.before.truePeak} dBTP; after ${result.after.lufs} LUFS, peak ${result.after.truePeak} dBTP (target ${targetI} LUFS, ${targetTP} dBTP)${result.note ? ', ' + result.note : ''}\n`;
fs.appendFileSync(log, (fs.existsSync(log) ? '' : '# Loudness log\n\n') + line);
void ext;
