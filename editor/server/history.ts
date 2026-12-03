// Editor history: the Save button and the save every 30 minutes.
// Never a file over 50 MB, never with a key in a file.
// 2026-11-20 (editor slow): runs without freezing the editor, does nothing when nothing changed,
// scans only the changed text files for keys, and keeps one timer only even when the page server restarts.
// 2026-11-22: saves only when the editor's folder is its own git folder, never into a project around it.
import fs from 'node:fs';
import path from 'node:path';
import {execFile} from 'node:child_process';
import type {ViteDevServer} from 'vite';

type Result = {ok: boolean; off?: boolean; changed?: boolean; skipped?: string[]; error?: string};

const git = (root: string, args: string[]) =>
  new Promise<{code: number; out: string}>((resolve) => {
    execFile('git', ['--literal-pathspecs', ...args], {cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024}, (err, stdout) =>
      resolve({code: err ? (typeof err.code === 'number' ? err.code : 1) : 0, out: stdout ?? ''}),
    );
  });

const KEY = 'AIza[0-9A-Za-z_-]{30,}|sk-ant-[A-Za-z0-9_-]{20,}|sk_[a-f0-9]{40,}';
const BIG = 50 * 1024 * 1024;

const OFF = 'Save history is off: this folder has no save history of its own. Ask Claude: "Set up git in my Dudu editor folder". Your projects are still saved as usual.';

const real = (p: string) => {
  try {
    return fs.realpathSync.native(p);
  } catch {
    return '';
  }
};

// The top of the git folder must be the editor's folder itself (a shortcut such as ~/DuduEditor counts as the same).
// Without this, a copy inside another git project saves all of that project's files.
const hasOwnHistory = async (root: string) => {
  const top = await git(root, ['rev-parse', '--show-toplevel']);
  const here = real(root);
  return top.code === 0 && here !== '' && real(top.out.replace(/\r?\n$/, '')) === here;
};

const doSave = async (root: string): Promise<Result> => {
  if (!(await hasOwnHistory(root))) return {ok: false, off: true, error: OFF};

  // Nothing changed: no git add, no scan.
  const status = await git(root, ['status', '--porcelain', '-z']);
  if (status.code !== 0) return {ok: false, error: 'Could not prepare the save. Try again in a moment.'};
  if (!status.out.trim()) return {ok: true, changed: false, skipped: []};

  const changedFiles = (await git(root, ['ls-files', '-mo', '--exclude-standard', '-z'])).out.split('\0').filter(Boolean);
  const skipped = changedFiles.filter((f) => {
    try {
      return fs.statSync(path.join(root, f)).size > BIG;
    } catch {
      return false;
    }
  });
  if (skipped.length) fs.appendFileSync(path.join(root, '.git', 'info', 'exclude'), skipped.map((f) => `/${f}\n`).join(''));

  if ((await git(root, ['add', '-A'])).code !== 0) return {ok: false, error: 'Could not prepare the save. Try again in a moment.'};

  // Only the files in this save, and only text ones (git marks pictures and videos with "-").
  const numstat = (await git(root, ['diff', '--cached', '--numstat', '--no-renames', '--diff-filter=ACM', '-z'])).out;
  const textFiles = numstat
    .split('\0')
    .filter(Boolean)
    .map((l) => l.split('\t'))
    .filter((p) => p.length >= 3 && p[0] !== '-')
    .map((p) => p.slice(2).join('\t'));
  for (let i = 0; i < textFiles.length; i += 200) {
    const hit = (await git(root, ['grep', '--cached', '-lE', KEY, '--', ...textFiles.slice(i, i + 200)])).out.trim();
    if (hit) {
      await git(root, ['reset', '-q']);
      return {ok: false, error: `Not saved: a key seems to be written in ${hit.split('\n')[0]}. Ask Claude to remove it.`};
    }
  }

  if ((await git(root, ['diff', '--cached', '--quiet'])).code === 0) return {ok: true, changed: false, skipped};
  const d = new Date();
  const when = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16).replace('T', ' ');
  if ((await git(root, ['commit', '-q', '-m', `Editor save ${when}`])).code !== 0) return {ok: false, error: 'Could not save. Try again in a moment.'};
  return {ok: true, changed: true, skipped};
};

// One save at a time: a second ask while one runs gets the same answer.
let running: Promise<Result> | null = null;
export const saveHistory = (root: string): Promise<Result> => {
  if (!running) running = doSave(root).finally(() => (running = null));
  return running;
};

// One timer for the whole editor, even after the page server restarts in place (it used to add a new pair each time).
type Timers = {first?: NodeJS.Timeout; every?: NodeJS.Timeout};
const g = globalThis as typeof globalThis & {__duduHistoryTimers?: Timers};
const stopAutoSave = () => {
  const t = g.__duduHistoryTimers;
  if (t?.first) clearTimeout(t.first);
  if (t?.every) clearInterval(t.every);
  g.__duduHistoryTimers = {};
};
export const startAutoSave = (root: string, server: ViteDevServer) => {
  stopAutoSave();
  let saidOff = false;
  const autoSave = async () => {
    const r = await saveHistory(root);
    if (r.ok || (r.off && saidOff)) return;
    if (r.off) saidOff = true;
    console.warn(`[history] ${r.error}`);
  };
  g.__duduHistoryTimers = {
    first: setTimeout(autoSave, 60 * 1000).unref(),
    every: setInterval(autoSave, 30 * 60 * 1000).unref(),
  };
  server.httpServer?.once('close', stopAutoSave);
};
