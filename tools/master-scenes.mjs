// Assemble the offline camera export and both stems, without modifying the web build.
import { copyFileSync, existsSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { scenes } from '../dist/scenes.js';

const projects = '/Volumes/Flash/Creative/Studio/Projects';
const prefix = process.env.STUDIO_PREFIX || 'Blasting';
for (const { id } of scenes) {
  if (process.argv.length > 2 && !process.argv.slice(2).includes(id)) continue;
  const dir = resolve('work/studio', id);
  const name = prefix + '-' + id;
  const dest = join(projects, name);
  if (!existsSync(join(dir, 'ready'))) throw Error('Capture incomplete: ' + id);
  if (existsSync(dest)) throw Error('Choose a new STUDIO_PREFIX for ' + id);
  const video = join(dir, 'Scene.mov');
  execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-y',
    '-i',
    join(dir, 'video.mp4'),
    '-i',
    join(dir, 'Bed.wav'),
    '-map',
    '0:v:0',
    '-map',
    '1:a:0',
    '-c:v',
    'copy',
    '-c:a',
    'pcm_s24le',
    video,
  ]);
  execFileSync('media-studio', ['build', name, video, '--fx', join(dir, 'Effects.wav')], {
    stdio: 'inherit',
  });
  for (const file of ['Cues.json', 'render.json']) copyFileSync(join(dir, file), join(dest, file));
  const report = JSON.parse(execFileSync('media-studio', ['inspect', name]));
  if (
    report.channels !== 2 ||
    report.sample_rate !== 48000 ||
    report.seconds !== 30 ||
    report.peak >= 0.98 ||
    report.rms < 0.005
  )
    throw Error('Check mix: ' + id);
  for (const file of ['Preview.mp4', 'Master.mov']) {
    const { streams } = JSON.parse(
      execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', join(dest, file)]),
    );
    const [picture, sound] = streams;
    if (
      picture.nb_frames !== '720' ||
      picture.width !== 1280 ||
      picture.height !== 720 ||
      Number(picture.duration) !== 30 ||
      Number(sound.duration) !== 30 ||
      sound.channels !== 2
    )
      throw Error('Check timing: ' + id);
  }
  writeFileSync(join(dest, 'Verified.json'), JSON.stringify(report, null, 2));
  console.log('Verified', id, new Date().toISOString());
}
