// Voice effects: echo, room, robot, telephone, deeper or higher voice.
// Made on them Mac without AI: Remotion's ffmpeg decodes the sound (and shifts the pitch with
// asetrate + atempo, which keeps the length), the rest is plain sound maths here. The result is a
// .wav next to the media; the original file is never changed.
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';

const RATE = 48000;

export const voiceEffects = [
  {id: 'echo', label: 'Echo', hint: 'Repeats that fade away'},
  {id: 'room', label: 'Big room', hint: 'Reverb, like a large hall'},
  {id: 'cathedral', label: 'Cathedral', hint: 'Long, dreamy reverb'},
  {id: 'robot', label: 'Robot', hint: 'Metallic robot voice'},
  {id: 'telephone', label: 'Telephone', hint: 'Thin phone call sound'},
  {id: 'radio', label: 'Old radio', hint: 'Crunchy radio speaker'},
  {id: 'megaphone', label: 'Megaphone', hint: 'Loud, distorted'},
  {id: 'underwater', label: 'Underwater', hint: 'Muffled and wobbly'},
  {id: 'child', label: 'Child', hint: 'Higher voice (pitched up, a bit cartoonish)'},
  {id: 'chipmunk', label: 'Chipmunk', hint: 'Very high'},
  {id: 'deep', label: 'Deep voice', hint: 'Lower voice'},
  {id: 'monster', label: 'Monster', hint: 'Very low with a dark room'},
  {id: 'alien', label: 'Alien', hint: 'Slightly higher, wobbly and metallic'},
  {id: 'whisper', label: 'Whisper', hint: 'Softer, airy and close, like telling a secret'},
] as const;
export type VoiceEffect = (typeof voiceEffects)[number]['id'];

const pitchOf: Partial<Record<VoiceEffect, number>> = {child: 1.42, chipmunk: 1.8, deep: 0.78, monster: 0.62, alien: 1.18};

// Runs a program and waits for it. A spawnSync call failed with EBADF in the editor server when it runs in the
// background (every voice effect said "Could not read the sound", found 2026-11-04); the normal spawn works there.
const run = (cmd: string, args: string[], cwd: string) =>
  new Promise<{code: number; err: string}>((resolve) => {
    const p = spawn(cmd, args, {cwd});
    p.stdout.resume();
    let err = '';
    p.stderr.on('data', (b: Buffer) => (err = (err + b.toString()).slice(-4000)));
    p.on('error', (e) => resolve({code: 1, err: e.message}));
    p.on('close', (code) => resolve({code: code ?? 1, err}));
  });

// Decodes the sound of any media file to 48 kHz stereo floats, optionally pitch-shifted.
const decode = async (root: string, file: string, pitch?: number): Promise<[Float32Array, Float32Array]> => {
  // The working copy goes in the editor folder (.cache/voice, not in git).
  const tmpDir = path.join(root, '.cache', 'voice');
  fs.mkdirSync(tmpDir, {recursive: true});
  const tmp = path.join(tmpDir, `dudu-voice-${process.pid}-${Date.now()}.wav`);
  const af = pitch ? ['-af', `aresample=${RATE},asetrate=${Math.round(RATE * pitch)},aresample=${RATE},atempo=${(1 / pitch).toFixed(5)}`] : [];
  const r = await run('npx', ['remotion', 'ffmpeg', '-y', '-v', 'error', '-i', file, '-vn', '-ac', '2', '-ar', String(RATE), ...af, '-c:a', 'pcm_s16le', tmp], root);
  if (r.code !== 0 || !fs.existsSync(tmp)) throw new Error(`Could not read the sound: ${r.err.slice(-400)}`);
  const wav = fs.readFileSync(tmp);
  fs.rmSync(tmp);
  // Skip the WAV header: the samples are in the "data" chunk.
  let at = 12;
  while (at + 8 <= wav.length && wav.toString('ascii', at, at + 4) !== 'data') at += 8 + wav.readUInt32LE(at + 4);
  const buf = wav.subarray(at + 8);
  const n = Math.floor(buf.length / 4);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    L[i] = buf.readInt16LE(i * 4) / 32768;
    R[i] = buf.readInt16LE(i * 4 + 2) / 32768;
  }
  return [L, R];
};

const writeWav = (file: string, L: Float32Array, R: Float32Array) => {
  let peak = 0;
  for (let i = 0; i < L.length; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  const g = peak > 0.97 ? 0.97 / peak : 1;
  const data = Buffer.alloc(L.length * 4);
  for (let i = 0; i < L.length; i++) {
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * g)) * 32767), i * 4);
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * g)) * 32767), i * 4 + 2);
  }
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write('WAVE', 8);
  h.write('fmt ', 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(2, 22);
  h.writeUInt32LE(RATE, 24);
  h.writeUInt32LE(RATE * 4, 28);
  h.writeUInt16LE(4, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(data.length, 40);
  fs.writeFileSync(file, Buffer.concat([h, data]));
};

// Biquad filters (RBJ cookbook).
const biquad = (x: Float32Array, kind: 'lp' | 'hp', freq: number, q = 0.707) => {
  const w = (2 * Math.PI * freq) / RATE;
  const a = Math.sin(w) / (2 * q);
  const c = Math.cos(w);
  const b0 = kind === 'lp' ? (1 - c) / 2 : (1 + c) / 2;
  const b1 = kind === 'lp' ? 1 - c : -(1 + c);
  const b2 = b0;
  const a0 = 1 + a;
  const a1 = -2 * c;
  const a2 = 1 - a;
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1;
    x1 = x[i];
    y2 = y1;
    y1 = v;
    y[i] = v;
  }
  return y;
};
const band = (x: Float32Array, lo: number, hi: number) => biquad(biquad(biquad(biquad(x, 'hp', lo), 'hp', lo), 'lp', hi), 'lp', hi);

const echo = (x: Float32Array, delay: number, feedback: number, mix: number) => {
  const d = Math.round(delay * RATE);
  const tail = d * 8;
  const y = new Float32Array(x.length + tail);
  const buf = new Float32Array(x.length + tail);
  for (let i = 0; i < y.length; i++) {
    const dry = i < x.length ? x[i] : 0;
    const wet = i >= d ? buf[i - d] : 0;
    buf[i] = dry + wet * feedback;
    y[i] = dry + wet * mix;
  }
  return y.subarray(0, x.length);
};

// Schroeder reverb: 4 parallel combs then 2 allpasses.
const reverb = (x: Float32Array, size: number, mix: number, stereo = 0) => {
  const combs = [1557, 1617, 1491, 1422].map((d) => Math.round(d * size * (RATE / 44100)) + stereo);
  const fb = 0.78 + 0.16 * Math.min(1, size - 0.6);
  const wet = new Float32Array(x.length);
  for (const d of combs) {
    const buf = new Float32Array(d);
    let p = 0;
    let lp = 0;
    for (let i = 0; i < x.length; i++) {
      const out = buf[p];
      lp = out * 0.75 + lp * 0.25;
      buf[p] = x[i] + lp * fb;
      wet[i] += out * 0.25;
      p = (p + 1) % d;
    }
  }
  for (const d of [225, 556].map((v) => Math.round(v * (RATE / 44100)))) {
    const buf = new Float32Array(d);
    let p = 0;
    for (let i = 0; i < x.length; i++) {
      const b = buf[p];
      const v = -wet[i] + b;
      buf[p] = wet[i] + b * 0.5;
      wet[i] = v;
      p = (p + 1) % d;
    }
  }
  const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) y[i] = x[i] * (1 - mix * 0.5) + wet[i] * mix;
  return y;
};

const ringMod = (x: Float32Array, freq: number, depth: number) => {
  const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) y[i] = x[i] * (1 - depth + depth * Math.sin((2 * Math.PI * freq * i) / RATE));
  return y;
};
const drive = (x: Float32Array, amount: number) => {
  const y = new Float32Array(x.length);
  const k = Math.tanh(amount);
  for (let i = 0; i < x.length; i++) y[i] = Math.tanh(x[i] * amount) / k;
  return y;
};
const wobble = (x: Float32Array, freq: number, depth: number) => {
  const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) y[i] = x[i] * (1 - depth * 0.5 * (1 + Math.sin((2 * Math.PI * freq * i) / RATE)));
  return y;
};
const comb = (x: Float32Array, delayMs: number, fb: number) => {
  const d = Math.round((delayMs / 1000) * RATE);
  const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) y[i] = x[i] + (i >= d ? y[i - d] * fb : 0);
  return y;
};
const mixOf = (a: Float32Array, b: Float32Array, k: number) => {
  const y = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) y[i] = a[i] * (1 - k) + b[i] * k;
  return y;
};

// Whisper (2026-11-02, Sort Me video): not a true whisper (that needs an AI voice changer), but hushed and close:
// the low body of the voice is taken out, a breath noise that follows the voice is added on top, the level goes
// down a little and a very small room keeps it soft.
const whisper = (x: Float32Array, ch: number) => {
  const body = biquad(biquad(x, 'hp', 320), 'hp', 320);
  const a = Math.exp(-1 / (0.015 * RATE));
  const noise = new Float32Array(x.length);
  let e = 0;
  let seed = 12345 + ch * 777;
  for (let i = 0; i < x.length; i++) {
    e = a * e + (1 - a) * Math.abs(x[i]);
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    noise[i] = (seed / 0x7fffffff - 0.5) * 2 * e * 2.4;
  }
  const breath = band(noise, 1800, 7500);
  const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) y[i] = (body[i] * 0.55 + breath[i] * 0.9) * 0.85;
  return reverb(y, 0.7, 0.16, ch * 11);
};

const processChannel = (fx: VoiceEffect, x: Float32Array, ch: number): Float32Array => {
  switch (fx) {
    case 'echo':
      return echo(x, 0.28, 0.38, 0.55);
    case 'room':
      return reverb(x, 1, 0.55, ch * 23);
    case 'cathedral':
      return reverb(reverb(x, 1.5, 0.6, ch * 31), 1.2, 0.35, ch * 17);
    case 'robot':
      return mixOf(ringMod(x, 55, 1), comb(x, 9, 0.55), 0.35);
    case 'telephone':
      return drive(band(x, 400, 3200), 1.6);
    case 'radio':
      return drive(band(x, 600, 4000), 3);
    case 'megaphone':
      return drive(band(x, 500, 3500), 6);
    case 'underwater':
      return wobble(biquad(biquad(x, 'lp', 550), 'lp', 550), 3.5, 0.3);
    case 'child':
      return biquad(x, 'hp', 150);
    case 'monster':
      return reverb(x, 0.8, 0.35, ch * 19);
    case 'alien':
      return echo(ringMod(x, 28, 0.35), 0.06, 0.3, 0.4);
    case 'whisper':
      return whisper(x, ch);
    default:
      return x;
  }
};

// Makes (once) the changed copy of `src` (path inside public/) and returns its path inside public/.
export const makeVoiceFx = async (root: string, pub: string, src: string, fx: VoiceEffect) => {
  if (!voiceEffects.some((v) => v.id === fx)) throw new Error(`Unknown voice effect: ${fx}`);
  const inFile = path.join(pub, src);
  if (!inFile.startsWith(pub + path.sep) || !fs.existsSync(inFile)) throw new Error('Media file not found');
  const rel = `media/voice/${path.basename(src).replace(/\.[^.]+$/, '')}_${fx}.wav`;
  const out = path.join(pub, rel);
  if (fs.existsSync(out) && fs.statSync(out).mtimeMs > fs.statSync(inFile).mtimeMs) return rel;
  fs.mkdirSync(path.dirname(out), {recursive: true});
  const [L, R] = await decode(root, inFile, pitchOf[fx]);
  writeWav(out, processChannel(fx, L, 0), processChannel(fx, R, 1));
  return rel;
};
