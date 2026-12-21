// Install a reviewed render, never changing unrelated baseline entries.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { audioFiles } from '../dist/audio.js';

const file = 'tools/asset-baseline.json';
const baseline = JSON.parse(readFileSync(file));
const hash = (data) => createHash('sha256').update(data).digest('hex');
const reviewed = Object.entries(audioFiles).map(([name, url]) => {
  const path = 'dist' + url;
  const data = readFileSync('work/studio/sound/' + name + '.mp3');
  if (hash(readFileSync(path)) !== baseline.files[path]?.sha256) {
    throw Error('Review local audio changes first: ' + path);
  }
  if (!data.length) throw Error('Empty track: ' + name);
  return { path, data };
});
for (const { path, data } of reviewed) {
  writeFileSync(path, data);
  baseline.files[path] = { sha256: hash(data), bytes: data.length };
}
baseline.verifiedAt = new Date().toISOString().slice(0, 10);
writeFileSync(file, JSON.stringify(baseline, null, 2) + '\n');
