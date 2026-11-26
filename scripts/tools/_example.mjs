#!/usr/bin/env node
// EXAMPLE ONLY: the shape every tool script follows (scripts/tools/README.md). Not a real tool, it calls nobody.
// Price: write the price per item here, the date and where you read it, or "price unknown".
//
// Usage: node scripts/tools/<id>.mjs "prompt" <output file> [--ratio 9:16]
// Key:   read only from the setting named for this tool in custom_tools.json (env), for example DUDU_MYTOOL_KEY.
//        Saved by the Setup tab in ~/.zshenv. Never printed, written to a file, put in a web address, or asked for.
import fs from 'node:fs';
import path from 'node:path';

const [prompt, output, ...rest] = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = rest.indexOf(`--${name}`);
  return i >= 0 ? rest[i + 1] : fallback;
};
if (!prompt || !output) {
  console.error('Usage: node scripts/tools/<id>.mjs "prompt" <output file> [--ratio 9:16]');
  process.exit(1);
}
const KEY_NAME = 'DUDU_MYTOOL_KEY'; // the "env" of this tool in custom_tools.json
const key = process.env[KEY_NAME];
if (!key) {
  console.error('No key yet. Add it in the Setup tab of the editor.');
  process.exit(2);
}
// Never overwrite: add _v02, _v03... when the file is already there.
const free = (file) => {
  if (!fs.existsSync(file)) return file;
  const {dir, name, ext} = path.parse(file);
  for (let n = 2; ; n++) {
    const f = path.join(dir, `${name}_v${String(n).padStart(2, '0')}${ext}`);
    if (!fs.existsSync(f)) return f;
  }
};

// Only call the company's own API, exactly as its documentation says (address, headers, body).
const res = await fetch('https://api.example.com/v1/generate', {
  method: 'POST',
  headers: {Authorization: `Bearer ${key}`, 'Content-Type': 'application/json'},
  body: JSON.stringify({prompt, aspect_ratio: opt('ratio', '9:16')}),
});
if (!res.ok) {
  console.error(`The tool said no (${res.status}): ${(await res.text()).slice(0, 300)}`);
  process.exit(3);
}
const out = free(output);
fs.mkdirSync(path.dirname(out), {recursive: true});
fs.writeFileSync(out, Buffer.from(await res.arrayBuffer()));
console.log(`Saved ${out}`);
