// Optional links to things outside the editor, read from editor.config.json. Each one is off when its setting is
// missing or its folder is not there, so a copy of the editor on another computer works without them.
//   vaultFolder          an Obsidian vault: runs started by the editor leave a claim and a log line there (tower.ts),
//                        and "Ask for an editor change" sends its requests there (desk.ts).
//   controlTowerScripts  the folder with vault_move.py and add_line.py used for those two.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const home = (p: string) => (p.startsWith('~') ? path.join(os.homedir(), p.slice(1)) : p);

export const readEditorConfig = (root: string): Record<string, unknown> => {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, 'editor.config.json'), 'utf8'));
  } catch {
    return {};
  }
};

const folderSetting = (root: string, key: string): string => {
  const v = readEditorConfig(root)[key];
  if (typeof v !== 'string' || !v.trim()) return '';
  const p = home(v.trim());
  return fs.existsSync(p) ? p : '';
};

// claudeProjects (public video editor, the user "only give the option to use claude code terminal or claude code
// desktop, not claude projects"): false hides every Claude Project step and word; the second way to work is then called
// "Claude Code Desktop". Missing or true = as before.
export const claudeProjectsOn = (root: string) => readEditorConfig(root).claudeProjects !== false;

// DUDU_TEST_VAULT = a copy of the vault for tests (wins over the setting).
export const vaultFolder = (root: string) => process.env.DUDU_TEST_VAULT || folderSetting(root, 'vaultFolder');
export const towerScript = (root: string, name: string) => {
  const dir = folderSetting(root, 'controlTowerScripts');
  const f = dir ? path.join(dir, name) : '';
  return f && fs.existsSync(f) ? f : '';
};
