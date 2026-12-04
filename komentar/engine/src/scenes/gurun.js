// Desert: dunes, pyramids, oasis or ancient ruins; sandstorm event
import * as THREE from 'three';
import {toon, box, cyl, ink, ground, rng} from '../kit.js';
import {palm} from '../helpers.js';
import {nightSky, clouds, weatherFx, skyLight, waterPlane} from './common.js';

export function build(ctx) {
  const {ox, params, G, since} = ctx;
  const night = params.time === 'malam';
  G.add(ground(300, 240, '#e2c58a', {x: ox, z: -50, seed: 1801, repeat: 10}));
  const r = rng(1802);
  for (let i = 0; i < 26; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), toon(['#e8cf98', '#d9b77a', '#ecd6a4'][i % 3])); d.scale.set(14 + r() * 18, 3 + r() * 6, 8 + r() * 10); d.position.set(ox + (r() - 0.5) * 240, -0.2, -20 - r() * 160); d.rotation.y = r() * 3; G.add(d); }
  const F = params.feature; let target = [ox, 6, -60];
  if (F === 'piramida') { for (const [x, z, s] of [[0, -70, 1], [-34, -95, 0.75], [30, -110, 0.6]]) { const p = new THREE.Mesh(new THREE.ConeGeometry(26 * s, 30 * s, 4), toon('#d9b77a', null, {flatShading: true})); p.rotation.y = Math.PI / 4; p.position.set(ox + x, 15 * s, z); ink(p, 0.05, true); G.add(p); } target = [ox, 12, -70]; }
  if (F === 'oasis') { const pond = waterPlane(18, 12, '#4f9fb8', 0.95); pond.position.set(ox, 0.05, -24); G.add(pond); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; const p = palm(6 + r() * 2, 1810 + i); p.position.set(ox + Math.cos(a) * 11, 0, -24 + Math.sin(a) * 8); G.add(p); } target = [ox, 3, -24]; }
  if (F === 'reruntuhan') { for (let i = 0; i < 10; i++) { const h = 3 + r() * 7; const c = cyl(0.9, 1.0, h, '#e6d6b8', {x: ox - 16 + i * 3.5, y: h / 2, z: -30 - (i % 2) * 8, seg: 14, thick: 0.02}); G.add(c); } G.add(box(36, 1.2, 3, '#d9c49a', {x: ox, y: 10, z: -30, thick: 0.03})); for (let i = 0; i < 8; i++) { const b = box(2 + r() * 2, 1 + r(), 2, '#d9c49a', {x: ox + (r() - 0.5) * 30, y: 0.5, z: -24 + (r() - 0.5) * 10, ry: r() * 3, thick: 0.02}); G.add(b); } target = [ox, 5, -32]; }
  clouds(G, ox, 3, 1820, {y: 50, z: -160, spread: 90, size: 7});
  const ns = nightSky(G, ox, 1821); ns.set(night);
  const storm = weatherFx(G, ox, 0, 'pasir', {w: 90, d: 70, h: 24}); storm.set(false);
  const update = (t) => { const ts = since('badai_pasir', t); storm.set(ts !== null); if (ts !== null) storm.update(t); };
  const focus = {luas: {p: [ox + 10, 8, 30], l: [ox, 6, -40]}, objek: {p: [ox + 8, target[1] * 0.6 + 2, target[2] + 40], l: target}};
  return {focus, update, light: () => (night ? 'malam' : since('badai_pasir', 1e9) !== null ? 'mendung' : skyLight(params.time)), spots: {default: {x: ox, z: 6, y: 0.05, w: 4.5, run: [1, 0, 0]}}};
}
