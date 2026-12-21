import { arc, lift, push } from './camera-curves.js';

// Peak approach in seconds, fractional push, sweep in degrees and final rise in world units.
const shots = {
  'independence-day': [13, .15, -20, 31],
  'deep-impact': [13, .12, 14, 28],
  'day-after-tomorrow': [16, .17, -24, 17],
  'day-the-earth-stood-still': [18, .12, 15, 6],
  'terminator-2': [6, .08, -14, 14],
  '2012': [17, .12, 22, 48],
  'war-of-the-worlds': [20.5, .17, -22, 16],
  'knowing': [12, .07, 9, 8],
  'armageddon': [16, .12, -12, 9],
  'interstellar': [21, .14, 18, -12],
  'twister': [15, .12, -16, 13],
  'dantes-peak': [9, .09, 12, 38],
  'gravity': [12, .13, -18, 22],
  'wandering-earth': [22, .08, 8, 8],
  'evangelion': [13, .07, -9, 24],
};

function sample(keys, phase) {
  const index = phase * (keys.length - 1), i = Math.floor(index);
  return keys[i] + (keys[Math.ceil(index)] - keys[i]) * (index - i);
}

export function frameShot(position, scene, time, narrow) {
  const [peak, depth, sweep, rise] = shots[scene.id];
  const phase = time <= peak ? .5 * time / peak : .5 + .5 * (time - peak) / (30 - peak);
  const amount = narrow ? .55 : 1;
  const scale = 1 - depth * amount * sample(push, phase);
  const yaw = sweep * Math.PI / 180 * amount * sample(arc, time / 30);
  const [cx, cy, cz] = scene.target;
  const [x, y, z] = scene.camera;
  const dx = (x - cx) * scale, dz = (z - cz) * scale;
  position.set(cx + dx * Math.cos(yaw) + dz * Math.sin(yaw),
    cy + (y - cy) * scale + rise * amount * sample(lift, phase),
    cz + dz * Math.cos(yaw) - dx * Math.sin(yaw));
}
