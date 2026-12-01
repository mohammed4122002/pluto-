// Writes src/footage.generated.json: which live-action plates exist in public/footage.
// Any plate present replaces the procedural stand-in for that shot on the next render.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SLOTS = [
  'shot01_lock.mp4',
  'shot02_side_track.mp4',
  'shot03_three_quarter.mp4',
  'shot04_front_side.mp4',
  'shot05_face.mp4',
  'shot05_keys_insert.mp4',
  'shot06_close.mp4',
  'shot07_closest.mp4',
];
const out = Object.fromEntries(SLOTS.map((f) => [f, fs.existsSync(path.join(root, 'public', 'footage', f))]));
fs.writeFileSync(path.join(root, 'src', 'footage.generated.json'), JSON.stringify(out, null, 2) + '\n');
console.log(out);
