import { test, expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import { audioFiles, sceneSoundtracks } from '../dist/audio.js';
import { scenes } from '../dist/scenes.js';
import { QUALITY, seekTimeline, settleFrames, MOTION_STATUS, waitForSceneMotion } from '../tools/capture-media.mjs';

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
async function changedPixels(page, before, after) {
  return page.evaluate(async images => {
    const pixels = await Promise.all(images.map(async data => {
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d');
      context.drawImage(bitmap, 0, 0);
      const result = context.getImageData(0, 0, bitmap.width, bitmap.height).data;
      bitmap.close();
      return result;
    }));
    if (pixels[0].length !== pixels[1].length) return Infinity;
    let changed = 0;
    for (let i = 0; i < pixels[0].length; i += 4) {
      if (pixels[0].subarray(i, i + 4).some((value, channel) => value !== pixels[1][i + channel])) changed++;
    }
    return changed;
  }, [before.toString('base64'), after.toString('base64')]);
}
async function observe(page) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && /THREE|WebGL|shader/i.test(message.text())) errors.push(message.text());
  });
  await page.addInitScript(() => {
    window.__graphicsEvents = [];
    window.va = (action, payload) => { if (action === 'event') window.__graphicsEvents.push(payload); };
  });
  return errors;
}
async function load(page, url = '/') {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#world')).toHaveAttribute('data-draw-calls', /^[1-9]\d*$/);
  await expect(page.locator('#loading')).toBeHidden();
  await expect(page.locator('#world')).toHaveAttribute('data-particle-atlas', /ready|fallback/);
}
async function seek(page, seconds) {
  await seekTimeline(page, seconds);
  await expect(page.locator('#time')).toHaveText(`00:${String(Math.floor(seconds)).padStart(2, '0')}`);
  await settleFrames(page);
}
async function select(page, index) {
  await page.locator(`.scene-card[data-scene="${index}"]`).click();
  await expect(page.locator('#world')).toHaveAttribute('data-scene', scenes[index].id);
  await waitForSceneMotion(page, scenes[index].id);
  if (index === 4) await expect(page.locator('#world')).toHaveAttribute('data-explosion-bake', /ready|fallback/);
  if (scenes[index].id === 'twister') await expect(page.locator('#world')).toHaveAttribute('data-twister-bake', /ready|fallback/);
  if (scenes[index].id === 'deep-impact') {
    await expect(page.locator('#world')).toHaveAttribute('data-impact-mist', /ready|fallback/);
    await expect(page.locator('#world')).toHaveAttribute('data-impact-wave', /ready|fallback/);
  }
  // The A.T. field mask arrives asynchronously; screenshots must not straddle its arrival.
  if (scenes[index].id === 'evangelion') await expect(page.locator('#world')).toHaveAttribute('data-at-field-texture', /ready|fallback/);
  await expect(page.locator('.scene-card[aria-pressed="true"]')).toHaveCount(1);
}
async function expectFailure(page, stage) {
  await expect(page.locator('#error')).toBeVisible();
  await expect(page.locator('#loading')).toBeHidden();
  for (const selector of ['#play', '#progress', '#replay']) await expect(page.locator(selector)).toBeDisabled();
  await expect.poll(() => page.evaluate(stage => window.__graphicsEvents.filter(event => event.name === 'Scene Load Failed' && event.data.stage === stage).length, stage)).toBe(1);
}

test('an optional font stylesheet can finish after the scene is already usable', async ({ page }) => {
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  await page.route('https://fonts.googleapis.com/**', async route => {
    await pending;
    await route.fulfill({ contentType: 'text/css', body: 'body { --optional-font-loaded: 1; }' });
  });
  try {
    await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 10000 });
    await expect(page.locator('#world')).toHaveAttribute('data-render-state', 'ready');
    await expect(page.locator('#loading')).toBeHidden();
    await expect(page.locator('#optional-fonts')).toHaveAttribute('media', 'print');
    await expect(page.locator('#play')).toBeEnabled();
    release();
    await expect(page.locator('#optional-fonts')).toHaveAttribute('media', 'all');
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--optional-font-loaded').trim())).toBe('1');
  } finally { release(); }
});

test('particle atlas failure retains a reversible procedural scene', async ({ page }) => {
  const errors = await observe(page);
  await page.route(/particle-atlas.*\.webp/, route => route.abort());
  await load(page);
  await expect(page.locator('#world')).toHaveAttribute('data-particle-atlas', 'fallback');
  await seek(page, 18);
  const first = digest(await page.locator('#world').screenshot());
  await seek(page, 24);
  await seek(page, 18);
  expect(digest(await page.locator('#world').screenshot())).toBe(first);
  await expect(page.locator('#error')).toBeHidden();
  expect(errors).toEqual([]);
});

test('particle atlas loads on BALANCED without enabling depth effects', async ({ page }) => {
  const requests=[];
  page.on('request',request=>{if(/particle-atlas.*\.webp/.test(request.url()))requests.push(request.url());});
  await load(page);
  const canvas=page.locator('#world');
  await expect(canvas).toHaveAttribute('data-quality','balanced');
  await expect(canvas).toHaveAttribute('data-particle-atlas','ready');
  await expect(canvas).toHaveAttribute('data-soft-particles','atlas');
  await expect(canvas).toHaveAttribute('data-light-shafts','none');
  expect(requests).toHaveLength(1);
});

test('atlas preserves the phone geometry budget independently of camera reset', async ({ page }) => {
  const errors=await observe(page);
  await page.setViewportSize({width:390,height:844});
  await load(page);
  for(const index of scenes.keys()){
    await select(page,index);await seek(page,18);
    const canvas=page.locator('#world');
    await expect(canvas).toHaveAttribute('data-quality',/balanced|lite/);
    await expect(canvas).toHaveAttribute('data-ambient-occlusion','none');
    expect(Number(await canvas.getAttribute('data-triangles')),scenes[index].id).toBeLessThan(150000);
  }
  expect(errors).toEqual([]);
});

test('every built scene renders offline from CDNs, scrubs reversibly, and keeps player controls usable', async ({ page }) => {
  const errors = await observe(page);
  const failedAssets = [];
  page.on('response', response => { if (response.status() >= 400 && response.url().includes('/immutable/')) failedAssets.push(response.url()); });
  await page.route(/https:\/\/(?:cdn\.jsdelivr\.net|unpkg\.com|esm\.sh)\//, route => route.abort());
  await load(page);
  await expect(page.locator('#world')).toHaveAttribute('data-authored-assets', 'ready');
  await expect(page.locator('#world')).toHaveAttribute('data-quality', 'balanced');
  await expect(page.locator('.scene-card')).toHaveCount(scenes.length);
  await expect(page.locator('#scene-count')).toHaveText(String(scenes.length));
  for (const [index, scene] of scenes.entries()) {
    await select(page, index);
    await seek(page, 18);
    await expect(page.locator('#world')).toHaveAttribute('data-cinematic-look', 'graded');
    const firstTier = await page.locator('#world').getAttribute('data-quality');
    const first = digest(await page.locator('#world').screenshot());
    await seek(page, 27);
    const later = digest(await page.locator('#world').screenshot());
    await seek(page, 18);
    const finalTier = await page.locator('#world').getAttribute('data-quality');
    expect(digest(await page.locator('#world').screenshot()), `${scene.id}: reverse scrubbing (${firstTier} → ${finalTier})`).toBe(first);
    expect(later, `${scene.id}: timeline changes pixels`).not.toBe(first);
    await expect(page.locator('#error')).toBeHidden();
  }
  const beforeOrbit = await page.locator('#world').screenshot();
  await page.locator('#world').focus();
  await page.keyboard.press('ArrowRight');
  await page.locator('#world').blur();
  await expect.poll(async () => changedPixels(page, beforeOrbit, await page.locator('#world').screenshot())).toBeGreaterThan(100);
  await page.locator('#reset-camera').click();
  // Reconstructing the camera can move a handful of raster edge pixels through floating-point rounding.
  await expect.poll(async () => changedPixels(page, beforeOrbit, await page.locator('#world').screenshot())).toBeLessThanOrEqual(4);
  await page.locator('#fullscreen').click();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.id)).toBe('player');
  await expect(page.locator('#player #progress')).toBeVisible();
  await expect(page.locator('#player #play')).toBeVisible();
  await page.locator('#fullscreen').click();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement === null)).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  // City scenes (including the superstorm's drifts and icicles, and the Third Impact's giant) and the three landscape scenes carry the most geometry; the space scenes confirm the budget everywhere.
  for (const index of scenes.keys()) {
    await select(page, index);
    await seek(page, 18);
    await expect(page.locator('#world')).toHaveAttribute('data-quality', /balanced|lite/);
    expect(Number(await page.locator('#world').getAttribute('data-triangles')), `${scenes[index].id}: phone geometry budget`).toBeLessThan(150000);
  }
  await select(page, 0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(page.locator('#progress')).toHaveAccessibleName('Simulation timeline');
  await expect(page.locator('#speed')).toHaveAccessibleName(/speed.*[.\d]+/i);
  await expect(page.locator('#world')).toHaveAccessibleName(/Independence Day/i);
  const events = await page.evaluate(() => window.__graphicsEvents);
  expect(new Set(events.filter(event => event.name === 'Scene Ready').map(event => event.data.scene)).size).toBe(scenes.length);
  expect(errors).toEqual([]);
  expect(failedAssets).toEqual([]);
});

test.describe('desktop HIGH rendering', () => {
  test.use({ hasTouch: false });
  test('detailed city, shadow and finishing paths render reversibly and adapt to phone size', async ({ page }) => {
    const errors = await observe(page);
    await load(page);
    const canvas = page.locator('#world');
    await expect(canvas).toHaveAttribute('data-authored-assets', 'ready');
    await expect(canvas).toHaveAttribute('data-quality', 'high');
    await expect(canvas).toHaveAttribute('data-antialias', 'fxaa');
    await expect(canvas).toHaveAttribute('data-ambient-occlusion', 'gtao');
    await expect(canvas).toHaveAttribute('data-sun-shadows', 'pcss');
    await expect(canvas).toHaveAttribute('data-soft-particles', 'depth-fade');
    await seek(page, 18);
    await expect(canvas).toHaveAttribute('data-light-shafts', 'beam');
    const first = digest(await canvas.screenshot());
    expect(Number(await canvas.getAttribute('data-triangles'))).toBeGreaterThan(150000);
    await seek(page, 27);
    expect(digest(await canvas.screenshot())).not.toBe(first);
    await seek(page, 18);
    expect(digest(await canvas.screenshot())).toBe(first);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(canvas).toHaveAttribute('data-quality', /balanced|lite/);
    await expect(canvas).toHaveAttribute('data-ambient-occlusion', 'none');
    await expect.poll(async () => Number(await canvas.getAttribute('data-triangles'))).toBeLessThan(150000);
    const events = await page.evaluate(() => window.__graphicsEvents);
    expect(events.some(event => event.name === 'Graphics Quality')).toBe(true);
    expect(errors).toEqual([]);
  });
});

test('sustained slow frame intervals lower resolution while retaining scene detail',async ({page})=>{
  await page.addInitScript(()=>{
    const raf=window.requestAnimationFrame.bind(window);
    let last=0,stamp=0;
    window.__controlledFrameInterval=0;
    window.requestAnimationFrame=callback=>raf(now=>{
      // Advance once per browser frame even when multiple callbacks share its timestamp.
      if(now!==last){stamp+=window.__controlledFrameInterval||(now-last);last=now;}
      callback(stamp);
    });
  });
  const errors=await observe(page);
  await load(page);
  const canvas=page.locator('#world');
  await expect(canvas).toHaveAttribute('data-authored-assets','ready');
  await expect(canvas).toHaveAttribute('data-quality','balanced');
  // A fixed 20 FPS input exercises sustained pressure independently of the
  // host GPU. Multiplying software-renderer stalls can exceed the idle-gap guard.
  await page.evaluate(()=>{window.__controlledFrameInterval=50;});
  await page.locator('#play').click();
  await expect(canvas).toHaveAttribute('data-resolution-scale','0.9',{timeout:60000});
  await page.locator('#play').click();
  await expect(canvas).toHaveAttribute('data-quality','balanced');
  const size=await canvas.evaluate(e=>({width:e.width,expected:e.clientWidth*Number(e.dataset.pixelRatio),ratio:Number(e.dataset.pixelRatio)}));
  expect(Math.abs(size.width-size.expected)).toBeLessThanOrEqual(1);
  expect(size.ratio).toBeLessThan(1);
  await expect(canvas).toHaveAttribute('data-render-state','ready');
  expect(errors).toEqual([]);
});

test('local soundtrack obeys consent, playback, scrubbing, volume and scene changes', { tag: '@essential' }, async ({ page }) => {
  const errors = await observe(page), audioRequests = [];
  page.on('request', request => { if (/\.mp3(?:\?|$)/.test(request.url())) audioRequests.push(request.url()); });
  await load(page);
  const player = page.locator('#player');
  await expect(player).toHaveAttribute('data-audio-state', 'off');
  expect(audioRequests).toEqual([]);
  await page.locator('#sound-toggle').click();
  await expect(player).toHaveAttribute('data-audio-state', 'paused');
  await expect(player).toHaveAttribute('data-audio-sources', '0');
  expect(audioRequests.length).toBeGreaterThan(0);
  expect(audioRequests.every(url => /\/immutable\/assets\/audio\/.+\.[a-f0-9]{16}\.mp3$/.test(url))).toBe(true);
  // Cross the cue on the next frame; one simulated second can take much longer on software WebGL.
  await seek(page, 12.99);
  await page.locator('#play').click();
  await expect(player).toHaveAttribute('data-audio-state', 'playing');
  await expect.poll(async () => Number(await player.getAttribute('data-audio-cues'))).toBeGreaterThan(0);
  await page.locator('#play').click();
  await expect(player).toHaveAttribute('data-audio-sources', '0');
  await seek(page, 20);
  await expect(player).toHaveAttribute('data-audio-cues', '0');
  await page.locator('#speed').click();
  await expect(player).toHaveAttribute('data-audio-rate', '0.5');
  await page.locator('#play').click();
  await expect(player).toHaveAttribute('data-audio-sources', '1');
  await page.locator('#sound-volume').fill('0');
  await expect(player).toHaveAttribute('data-audio-state', 'muted');
  await expect(player).toHaveAttribute('data-audio-sources', '0');
  await page.locator('#sound-volume').fill('55');
  await expect(player).toHaveAttribute('data-audio-sources', '1');
  await select(page, 1);
  await expect(player).toHaveAttribute('data-audio-state', 'paused');
  await expect(player).toHaveAttribute('data-audio-sources', '0');
  await expect(player).toHaveAttribute('data-audio-scene', 'deep-impact');
  await page.locator('#sound-toggle').click();
  await expect(player).toHaveAttribute('data-audio-state', 'off');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('#sound-toggle')).toBeVisible();
  await expect(page.locator('#sound-volume')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('every scene decodes its soundtrack and plays an impact on the simulation clock', async ({ page }) => {
  const errors = await observe(page);
  const files = new Set();
  page.on('response', response => {
    const path = new URL(response.url()).pathname;
    if (response.ok() && path.endsWith('.mp3')) files.add(path);
  });
  await load(page);
  const player = page.locator('#player');
  await page.locator('#sound-toggle').click();
  for (const [index, { id }] of scenes.entries()) {
    if (index) await select(page, index);
    await expect(player).toHaveAttribute('data-audio-scene', id);
    await expect(player).toHaveAttribute('data-audio-state', 'paused');
    await expect(player).toHaveAttribute('data-audio-failures', '0');
    await seek(page, sceneSoundtracks[id].cues[0].at - .01);
    await page.locator('#play').click();
    await expect(player).toHaveAttribute('data-audio-cues', /^[1-9]/);
    await page.locator('#play').click();
    await expect(player).toHaveAttribute('data-audio-sources', '0');
  }
  expect(files.size).toBe(Object.keys(audioFiles).length);
  expect(errors).toEqual([]);
});

test('missing audio and atmosphere textures retain working graphics and controls', { tag: '@essential' }, async ({ page }) => {
  const errors = await observe(page);
  await page.route('**/*.mp3', route => route.abort());
  await page.route('**/*storm-noise*.webp', route => route.abort());
  await page.route('**/*nebula*.webp', route => route.abort());
  await load(page);
  await expect(page.locator('#world')).toHaveAttribute('data-weather-texture', 'fallback');
  await page.locator('#sound-toggle').click();
  await expect(page.locator('#player')).toHaveAttribute('data-audio-state', 'unavailable');
  await select(page, 9);
  await seek(page, 18);
  await expect(page.locator('#world')).toHaveAttribute('data-nebula-texture', 'fallback');
  await expect(page.locator('#error')).toBeHidden();
  await expect(page.locator('#play')).toBeEnabled();
  await expect(page.locator('#world')).toHaveAttribute('data-draw-calls', /^[1-9]\d*$/);
  expect(errors).toEqual([]);
});

test('models become usable while the base sky is still downloading', async ({ page }) => {
  const errors = await observe(page);
  let releaseSky;
  const pendingSky = new Promise(resolve => { releaseSky = resolve; });
  await page.route(/\/dusk\.[a-f0-9]+\.hdr$/, async route => { await pendingSky; await route.continue(); });
  try {
    await load(page);
    const canvas = page.locator('#world');
    await expect(canvas).toHaveAttribute('data-city-asset', 'ready');
    await expect(canvas).toHaveAttribute('data-ship-asset', 'ready');
    await expect(canvas).toHaveAttribute('data-authored-assets', 'loading');
    await expect(canvas).not.toHaveAttribute('data-sky-asset', 'ready');
    releaseSky();
    await expect(canvas).toHaveAttribute('data-authored-assets', 'ready');
    await expect(canvas).toHaveAttribute('data-sky-asset', 'ready');
    await seek(page, 18);
    expect(errors).toEqual([]);
  } finally { releaseSky(); }
});

test('a delayed Deep Impact wave replaces the paused fallback and preserves exact reverse seeking', async ({ page }) => {
  const errors = await observe(page);
  let releaseWave;
  const pending = new Promise(resolve => { releaseWave = resolve; });
  await page.route(/deep-impact-wave.*\.glb$/, async route => { await pending; await route.continue(); });
  try {
    await load(page, '/?quality=balanced');
    const canvas = page.locator('#world');
    await expect(canvas).toHaveAttribute('data-authored-assets', 'ready');
    await page.locator('[data-scene-id="deep-impact"]').click();
    await expect(canvas).toHaveAttribute('data-impact-wave', 'loading');
    await expect(canvas).toHaveAttribute('data-impact-mist', /ready|fallback/);
    await seek(page, 22);
    const fallback = await canvas.screenshot();
    releaseWave();
    await expect(canvas).toHaveAttribute('data-impact-wave', 'ready');
    await expect(canvas).toHaveAttribute('data-wave-animation', 'baked-morph');
    await settleFrames(page);
    await expect(page.locator('#time')).toHaveText('00:22');
    await expect(page.locator('#play')).toHaveAttribute('aria-label', 'Play simulation');
    const authored = await canvas.screenshot();
    expect(await changedPixels(page, fallback, authored)).toBeGreaterThan(500);
    await seek(page, 28); await seek(page, 22);
    expect(digest(await canvas.screenshot())).toBe(digest(authored));
    await canvas.focus(); await page.keyboard.press('ArrowRight'); await settleFrames(page);
    expect(digest(await canvas.screenshot())).not.toBe(digest(authored));
    await expect(page.locator('#time')).toHaveText('00:22');
    expect(Number(await canvas.getAttribute('data-triangles'))).toBeLessThan(150000);
    expect(errors).toEqual([]);
  } finally { releaseWave(); }
});

test('a failed Deep Impact wave download retains reversible water and working controls', async ({ page }) => {
  const errors = await observe(page);
  await page.route(/deep-impact-wave.*\.glb$/, route => route.abort());
  await load(page, '/?quality=balanced');
  const canvas = page.locator('#world');
  await expect(canvas).toHaveAttribute('data-authored-assets', 'ready');
  await select(page, scenes.findIndex(scene => scene.id === 'deep-impact'));
  await expect(canvas).toHaveAttribute('data-impact-wave', 'fallback');
  await expect(canvas).toHaveAttribute('data-wave-animation', 'procedural');
  await seek(page, 22); const before = await canvas.screenshot();
  await seek(page, 27); const later = await canvas.screenshot();
  expect(await changedPixels(page, before, later)).toBeGreaterThan(500);
  await seek(page, 22); expect(digest(await canvas.screenshot())).toBe(digest(before));
  await expect(page.locator('#error')).toBeHidden();
  await page.locator('#play').click();
  await expect.poll(() => page.locator('#progress').inputValue()).not.toBe('22');
  await page.locator('#play').click();
  expect(errors).toEqual([]);
});

test('one optional authored asset failure retains usable procedural scenes', { tag: '@essential' }, async ({ page }) => {
  const errors = await observe(page);
  await page.route('**/*city-kit*.glb', route => route.abort());
  await load(page);
  await expect(page.locator('#world')).toHaveAttribute('data-authored-assets', 'degraded');
  for (const index of [0, 4, 9]) { await select(page, index); await seek(page, 18); }
  await expect(page.locator('#error')).toBeHidden();
  await expect(page.locator('#play')).toBeEnabled();
  const failures = await page.evaluate(() => window.__graphicsEvents.filter(event => event.name === 'Scene Load Failed'));
  expect(failures.some(event => event.data.stage === 'authored-assets')).toBe(true);
  expect(errors).toEqual([]);
});

test('module download failure reports a bounded startup category and disables playback', { tag: '@essential' }, async ({ page }) => {
  await observe(page);
  await page.route('**/*simulation*.js*', route => route.abort());
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expectFailure(page, 'module-load');
});

test('unavailable graphics devices are reported distinctly', { tag: '@essential' }, async ({ page }) => {
  await observe(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'gpu', { configurable: true, value: undefined });
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      return /webgl/i.test(kind) ? null : original.call(this, kind, ...args);
    };
  });
  await page.goto('/?renderer=webgpu', { waitUntil: 'domcontentloaded' });
  await expectFailure(page, 'device-init');
});

test('native renderer automatically falls back when WebGPU is unavailable', { tag: '@essential' }, async ({ page }) => {
  const errors = await observe(page);
  await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { configurable: true, value: undefined }));
  await load(page, '/?renderer=webgpu');
  await expect(page.locator('#world')).toHaveAttribute('data-backend', 'webgl');
  await expect(page.locator('#error')).toBeHidden();
  expect(errors).toEqual([]);
});

test('a real WebGL context loss stops playback but keeps fullscreen exit usable', async ({ page }) => {
  await observe(page);
  await load(page, '/?renderer=webgl');
  await page.locator('#fullscreen').click();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.id)).toBe('player');
  await page.locator('#world').evaluate(canvas => {
    const extension = canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
    if (!extension) throw new Error('QA WebGL implementation must support WEBGL_lose_context');
    extension.loseContext();
  });
  await expectFailure(page, 'context-lost');
  await expect(page.locator('#fullscreen')).toBeEnabled();
  await expect(page.locator('#fullscreen')).toHaveAccessibleName(/exit fullscreen/i);
  await page.locator('#fullscreen').click();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement === null)).toBe(true);
  await expect(page.locator('#error')).toBeVisible();
});

for (const privacy of ['doNotTrack', 'globalPrivacyControl']) {
  test(`${privacy} suppresses bootstrap failure telemetry`, { tag: '@essential' }, async ({ page }) => {
    await observe(page);
    await page.addInitScript(property => Object.defineProperty(navigator, property, { configurable: true, get: () => property === 'doNotTrack' ? '1' : true }), privacy);
    await page.route('**/*simulation*.js*', route => route.abort());
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#error')).toBeVisible();
    expect(await page.evaluate(() => window.__graphicsEvents)).toEqual([]);
  });
}

// A resize reaction is measured in frames, and CI's software renderer needs seconds per frame
// at ULTRA; a real GPU finishes the whole spec in 8.9s and never approaches this.
const SOFTWARE_RENDER_REACTION = process.env.CI ? 120000 : 20000;

test.describe('desktop ULTRA rendering', () => {
  test.use(QUALITY.ultra);
  test('Save-Data keeps the smaller sky even on an ULTRA display', async ({ page }) => {
    const errors = await observe(page), skies = [];
    await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true, effectiveType: '4g' } }));
    page.on('request', request => { if (/dusk.*\.hdr/.test(request.url())) skies.push(request.url()); });
    await load(page);
    const canvas = page.locator('#world');
    await expect(canvas).toHaveAttribute('data-authored-assets', 'ready');
    await expect(canvas).toHaveAttribute('data-quality-ceiling', 'ultra');
    await seek(page, 18);
    expect(skies).toHaveLength(1);
    expect(skies[0]).not.toContain('dusk-2k');
    expect(errors).toEqual([]);
  });

  test('a failed sharper sky retains the base sky and a ready scene', async ({ page }) => {
    const errors = await observe(page);
    await page.route('**/*dusk-2k*.hdr', route => route.abort());
    await load(page);
    const canvas = page.locator('#world');
    await expect(canvas).toHaveAttribute('data-sky-upgrade', 'fallback');
    await expect(canvas).toHaveAttribute('data-sky-asset', 'ready');
    await expect(canvas).toHaveAttribute('data-authored-assets', 'ready');
    await seek(page, 18);
    await expect(page.locator('#error')).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('dense desktop displays render native pixels with the 4K assets and stay reversible', async ({ page }) => {
    const errors = await observe(page);
    const assets = [];
    page.on('request', request => { if (/dusk-2k|nebula-4k|explosion-puff-4k|at-field-4k/.test(request.url())) assets.push(request.url().replace(/.*\//, '').replace(/\.[a-f0-9]{16}\./, '.')); });
    await load(page);
    const canvas = page.locator('#world');
    await expect(canvas).toHaveAttribute('data-quality-ceiling', 'ultra');
    await expect(canvas).toHaveAttribute('data-quality', 'ultra');
    await expect(canvas).toHaveAttribute('data-pixel-ratio', '2');
    await expect(canvas).toHaveAttribute('data-antialias', 'fxaa');
    await expect(canvas).toHaveAttribute('data-ambient-occlusion', 'gtao');
    await expect(canvas).toHaveAttribute('data-authored-assets', 'ready');
    await expect(canvas).toHaveAttribute('data-sky-upgrade', 'ready');
    await seek(page, 18);
    expect(Number(await canvas.getAttribute('data-triangles')), 'ULTRA keeps the detailed HIGH city').toBeGreaterThan(150000);
    expect(await canvas.evaluate(element => element.width === Math.floor(element.clientWidth * 2) && element.height === Math.floor(element.clientHeight * 2))).toBe(true);
    await select(page, 4);
    await expect(canvas).toHaveAttribute('data-explosion-atlas', '4096');
    await seek(page, 18);
    const first = digest(await canvas.screenshot());
    await seek(page, 27);
    expect(digest(await canvas.screenshot())).not.toBe(first);
    await seek(page, 18);
    expect(digest(await canvas.screenshot())).toBe(first);
    await select(page, 9);
    await expect(canvas).toHaveAttribute('data-nebula-texture', 'ready');
    await expect(canvas).toHaveAttribute('data-nebula-resolution', '4096');
    await select(page, 14);
    await expect(canvas).toHaveAttribute('data-at-field-texture', 'ready');
    await expect(canvas).toHaveAttribute('data-at-field-resolution', '4096');
    expect([...new Set(assets)].sort()).toEqual(['at-field-4k.webp', 'dusk-2k.hdr', 'explosion-puff-4k.webp', 'nebula-4k.webp']);
    // The asset ceiling is fixed at startup; shrinking only lowers the runtime tier, and the retained
    // ULTRA tessellation must still fit the phone geometry budget.
    await page.setViewportSize({ width: 390, height: 844 });
    // Reacting to a resize costs whole frames, and CI software-rasterises evangelion's 3.6M
    // triangles at 2560x1160, so a frame there runs ~3s against ~10ms on a real GPU. The
    // default 20s expect window is under seven frames, which is not enough to observe a
    // tier change; these waits are sized for the slow renderer, not for the assertion.
    await expect(canvas).toHaveAttribute('data-quality', /balanced|lite/, { timeout: SOFTWARE_RENDER_REACTION });
    await expect(canvas).toHaveAttribute('data-quality-ceiling', 'ultra', { timeout: SOFTWARE_RENDER_REACTION });
    for (const index of [0, 4, 5, 7, 9, 10, 14]) {
      await select(page, index);
      await seek(page, 18);
      expect(Number(await canvas.getAttribute('data-triangles')), `${scenes[index].id}: phone budget with ULTRA tessellation`).toBeLessThan(150000);
      if(index===7){
        await seek(page,27);
        expect(Number(await canvas.getAttribute('data-triangles')), 'Knowing late engulfment: phone budget after ULTRA resize').toBeLessThan(150000);
      }
    }
    // Growing again keeps the startup ceiling; promotion back up waits for measured FPS headroom during playback.
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(canvas).toHaveAttribute('data-quality-ceiling', 'ultra', { timeout: SOFTWARE_RENDER_REACTION });
    await expect(canvas).toHaveAttribute('data-quality', /balanced|high|ultra/);
    expect(errors).toEqual([]);
  });
});

const sceneMotionCases = [
  { id: '2012', asset: 'continental-motion', second: 18, later: 27 },
  // At authored keys the procedural funnel and GLB intentionally match exactly.
  // Sample between keys to observe paused adoption of the interpolated pose.
  { id: 'twister', asset: 'tornado-motion', second: 16, later: 25 },
  { id: 'knowing', asset: 'knowing-prominence', second: 12, later: 24 },
  { id: 'interstellar', asset: 'interstellar-craft', second: 17, later: 27 },
];
for (const { id, asset, second, later } of sceneMotionCases) {
  const attribute = `data-${MOTION_STATUS[id].replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}`;
  test(`delayed authored motion ${id} replaces the paused fallback and preserves orbit and reverse pixels`, async ({ page }) => {
    const errors = await observe(page);
    let releaseAsset;
    const pending = new Promise(resolve => { releaseAsset = resolve; });
    await page.route(new RegExp(`${asset}[^/]*\\.glb$`), async route => { await pending; await route.continue(); });
    try {
      await page.setViewportSize({ width: 390, height: 844 });
      await load(page, '/?quality=balanced');
      const canvas = page.locator('#world');
      await expect(canvas).toHaveAttribute('data-authored-assets', 'ready');
      // select() deliberately waits for motion readiness; this test needs the loading state.
      await page.locator(`[data-scene-id="${id}"]`).click();
      await expect(canvas).toHaveAttribute(attribute, 'loading');
      if (id === 'twister') await expect(canvas).toHaveAttribute('data-twister-bake', /ready|fallback/);
      if (id === 'knowing' || id === 'interstellar') await expect(canvas).toHaveAttribute('data-nebula-texture', /ready|fallback/);
      await seek(page, second);
      const fallback = await canvas.screenshot();
      await expect(page.locator('#play')).toHaveAttribute('aria-label', 'Play simulation');
      releaseAsset();
      await expect(canvas).toHaveAttribute(attribute, 'ready');
      await settleFrames(page);
      await expect(page.locator('#time')).toHaveText(`00:${second}`);
      await expect(page.locator('#play')).toHaveAttribute('aria-label', 'Play simulation');
      const authored = await canvas.screenshot();
      expect(await changedPixels(page, fallback, authored), `${id}: paused adoption changes the visible subject`).toBeGreaterThan(20);
      await seek(page, later); await seek(page, second);
      expect(digest(await canvas.screenshot()), `${id}: authored reverse pixels`).toBe(digest(authored));
      await canvas.focus(); await page.keyboard.press('ArrowRight'); await canvas.blur(); await settleFrames(page);
      expect(digest(await canvas.screenshot()), `${id}: orbit remains interactive`).not.toBe(digest(authored));
      await expect(page.locator('#time')).toHaveText(`00:${second}`);
      await page.locator('#reset-camera').click(); await settleFrames(page);
      await expect(page.locator('#time')).toHaveText(`00:${second}`);
      expect(Number(await canvas.getAttribute('data-triangles')), `${id}: loaded phone budget`).toBeLessThan(150000);
      await expect(page.locator('#error')).toBeHidden();
      expect(errors).toEqual([]);
    } finally { releaseAsset(); }
  });

  test(`failed authored motion ${id} keeps its fallback reversible and interactive`, async ({ page }) => {
    const errors = await observe(page);
    await page.route(new RegExp(`${asset}[^/]*\\.glb$`), route => route.abort());
    await page.setViewportSize({ width: 390, height: 844 });
    await load(page, '/?quality=balanced');
    const canvas = page.locator('#world');
    await expect(canvas).toHaveAttribute('data-authored-assets', 'ready');
    await select(page, scenes.findIndex(scene => scene.id === id));
    await expect(canvas).toHaveAttribute(attribute, 'fallback');
    if (id === 'knowing' || id === 'interstellar') await expect(canvas).toHaveAttribute('data-nebula-texture', /ready|fallback/);
    await seek(page, second); const fallback = await canvas.screenshot();
    await seek(page, later);
    expect(await changedPixels(page, fallback, await canvas.screenshot()), `${id}: fallback still animates`).toBeGreaterThan(100);
    await seek(page, second);
    expect(digest(await canvas.screenshot()), `${id}: fallback reverse pixels`).toBe(digest(fallback));
    await canvas.focus(); await page.keyboard.press('ArrowRight'); await canvas.blur(); await settleFrames(page);
    expect(digest(await canvas.screenshot()), `${id}: fallback orbit remains available`).not.toBe(digest(fallback));
    await expect(page.locator('#time')).toHaveText(`00:${second}`);
    expect(Number(await canvas.getAttribute('data-triangles')), `${id}: fallback phone budget`).toBeLessThan(150000);
    await page.locator('#play').click();
    await expect.poll(() => page.locator('#progress').inputValue()).not.toBe(String(second));
    await page.locator('#play').click();
    await expect(page.locator('#error')).toBeHidden();
    expect(errors).toEqual([]);
  });
}

test('directed camera yields to orbit and reduced motion with the optional horizon unavailable', async ({ page }) => {
  const errors = await observe(page);
  await page.route(/first-light[^/]*\.webp$/, route => route.abort());
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await load(page);
  const canvas = page.locator('#world');
  await expect(canvas).toHaveAttribute('data-authored-assets', 'degraded');
  await expect(canvas).toHaveAttribute('data-horizon-asset', 'failed');
  await expect(canvas).toHaveAttribute('data-sky-asset', 'ready');
  await expect(canvas).toHaveAttribute('data-weather-texture', 'ready');
  const frame = async () => {
    await seek(page, 16);
    return canvas.screenshot();
  };
  const directed = await frame();
  await seek(page, 27);
  expect(digest(await frame())).toBe(digest(directed));
  await canvas.focus(); await page.keyboard.press('ArrowRight'); await canvas.blur();
  await seek(page, 25);
  expect(await changedPixels(page, directed, await frame())).toBeGreaterThan(100);
  await page.locator('#reset-camera').click();
  expect(await changedPixels(page, directed, await frame())).toBeLessThanOrEqual(4);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await settleFrames(page);
  expect(await changedPixels(page, directed, await frame())).toBeGreaterThan(100);
  expect(errors).toEqual([]);
});
