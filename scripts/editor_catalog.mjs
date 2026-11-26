// Builds the editing page's list of graphics and effects (editor/src/catalog.json)
// from the example items in previews/*.json: one entry per graphic type, and one per
// reel effect and motion animation. Run again after adding a new graphic:
//   node scripts/editor_catalog.mjs
import fs from 'node:fs';
import path from 'node:path';

const effectTypes = new Set(['reelEffect', 'motionAnim', 'transition', 'lottie']);
const skip = new Set(['releasePage']);
const human = (s) => s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());

const seen = new Map();
const files = fs.readdirSync('previews').filter((f) => f.endsWith('.json')).map((f) => path.join('previews', f));
for (const f of [...files, 'timeline.json']) {
  const d = JSON.parse(fs.readFileSync(f, 'utf8'));
  if (!d.tracks) continue;
  for (const t of d.tracks) {
    if (t.kind !== 'graphics') continue;
    for (const i of t.items) {
      if (skip.has(i.type)) continue;
      const sub = i.type === 'reelEffect' ? i.props.effect : i.type === 'motionAnim' ? i.props.kind : '';
      const key = sub ? `${i.type}:${sub}` : i.type;
      if (seen.has(key)) continue;
      seen.set(key, {
        id: key,
        group: effectTypes.has(i.type) ? 'effects' : 'graphics',
        label: human(sub || i.type),
        type: i.type,
        duration: Math.round(i.duration * 10) / 10,
        props: i.props,
      });
    }
  }
}
const list = [...seen.values()].sort((a, b) => a.group.localeCompare(b.group) || a.label.localeCompare(b.label));
fs.writeFileSync('editor/src/catalog.json', JSON.stringify(list, null, 1));
console.log(`${list.length} entries -> editor/src/catalog.json`);
