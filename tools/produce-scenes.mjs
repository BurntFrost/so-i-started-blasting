// Offline 24 fps capture of the app's reversible timeline. Run against build-dev.
import { chromium } from '@playwright/test';
import { mkdir, writeFile, stat, unlink } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { join, resolve } from 'node:path';
import { scenes } from '../dist/scenes.js';
import { waitForSceneMotion, settleFrames } from './capture-media.mjs';

const url = process.env.CINEMA_URL || 'http://127.0.0.1:4287/';
const out = resolve('work/studio');
const fps = 24;
for (const { id } of scenes) {
  const dir = join(out, id);
  if (await stat(join(dir, 'ready')).catch(() => false)) {
    if (!process.argv.includes('--refresh')) continue;
    await unlink(join(dir, 'ready'));
  }
  try {
    await capture(id, dir);
  } catch (err) {
    console.error(id, err.message.slice(0, 300));
    process.exitCode = 1;
  }
}

async function capture(id, dir) {
  const browser = await chromium.launch({
    channel: 'chrome',
    args: [
      '--disable-frame-rate-limit',
      '--enable-gpu',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--use-angle=metal',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
    ],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error));
    // Lock the tier during offline reads, which deliberately stall the render loop.
    await page.route('**/immutable/cinema.*.js', async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replace('if(world.fixedQuality!==undefined)return;', 'return;');
      await route.fulfill({ response, body });
    });
    await page.goto(url + '?renderer=classic');
    await page.addStyleTag({
      content: '.stage,#world {width:1280px!important;height:720px!important;max-width:none!important}',
    });
    await page.waitForSelector('#world[data-authored-assets=ready]', { timeout: 90000 });

    await mkdir(dir, { recursive: true });
    await page.locator(`.scene-card[data-scene-id="${id}"]`).evaluate((el) => el.click());
    await waitForSceneMotion(page, id);
    await page.waitForFunction((id) => {
      const data = document.querySelector('#world').dataset;
      return data.scene === id && data.renderState === 'ready' && !Object.values(data).includes('loading');
    }, id);
    await settleFrames(page);
    const info = await page
      .locator('#world')
      .evaluate((c) => [c.width, c.height, c.dataset.quality, { ...c.dataset }]);
    console.log(id, info.slice(0, 3), new Date().toISOString());
    await writeFile(join(dir, 'render.json'), JSON.stringify(info[3], null, 2));
    if (info[0] !== 1280 || info[1] !== 720 || info[2] !== 'high') throw Error('Unexpected capture quality');
    const enc = spawn(
      'ffmpeg',
      [
        '-v',
        'error',
        '-y',
        '-f',
        'image2pipe',
        '-framerate',
        String(fps),
        '-c:v',
        'mjpeg',
        '-i',
        '-',
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '12',
        '-pix_fmt',
        'yuv420p',
        join(dir, 'video.mp4'),
      ],
      { stdio: ['pipe', 'ignore', 'inherit'] },
    );
    const closed = once(enc, 'close');
    try {
      for (let i = 0; i < 30 * fps; i++) {
        const jpeg = await page.evaluate((t) => {
          const input = document.querySelector('#progress');
          input.step = 'any';
          input.value = String(t);
          input.dispatchEvent(new Event('input', { bubbles: true }));
          return new Promise((resolve) =>
            requestAnimationFrame(() =>
              resolve(document.querySelector('#world').toDataURL('image/jpeg', 0.97)),
            ),
          );
        }, i / fps);
        const data = Buffer.from(jpeg.split(',')[1], 'base64');
        if (!enc.stdin.write(data)) await once(enc.stdin, 'drain');
        if (i % 120 === 0) console.log(i, data.length, new Date().toISOString());
      }
    } finally {
      enc.stdin.end();
    }
    if ((await closed)[0]) throw Error('Video encode failed');
    if (errors.length) throw errors[0];
    await writeFile(join(dir, 'ready'), id);
  } finally {
    await browser.close();
  }
}
