import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three/webgpu';
import { scenes } from '../dist/scenes.js';
import { frameShot } from '../dist/camera-motion.js';

test('camera paths start at the configured view, remain in orbit bounds and reverse exactly', () => {
  const position = new Vector3();
  for (const scene of scenes) {
    const target = new Vector3(...scene.target), start = new Vector3(...scene.camera);
    for (const narrow of [false, true]) {
      frameShot(position, scene, 0, narrow);
      assert.deepEqual(position, start, scene.id);
      frameShot(position, scene, 13.35, narrow);
      const expected = position.clone();
      assert.ok(position.distanceTo(start) > 1, scene.id);
      for (let i = 0; i <= 900; i++) {
        frameShot(position, scene, i / 30, narrow);
        const distance = position.distanceTo(target);
        assert.ok(distance >= 35 && distance <= (scene.cameraMaxDistance || 300), scene.id);
        assert.ok((position.y - target.y) / distance >= Math.cos(.48 * Math.PI), scene.id);
      }
      frameShot(position, scene, 13.35, narrow);
      assert.deepEqual(position, expected, scene.id);
    }
  }
});
