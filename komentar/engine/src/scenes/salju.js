// Snow: village (wood houses, frozen fields), mountains, or polar ice; blizzard event
import * as THREE from 'three';
import {toon, box, ink, ground, rng} from '../kit.js';
import {woodHouse, bareTree, cornRow, seaMesh} from '../helpers.js';
import {iceberg} from '../vessels.js';
import {nightSky, clouds, weatherFx, skyLight} from './common.js';

export function build(ctx) {
  const {ox, params, G, since} = ctx;
  const night = params.time === 'malam';
  const set = params.setting;
  G.add(ground(260, 200, '#eef2f6', {x: ox, z: -40, seed: 1901, repeat: 12}));
  const r = rng(1902);
  for (const [x, z, h] of [[-50, -120, 50], [10, -150, 70], [70, -130, 55], [-100, -140, 60]]) { const m = new THREE.Mesh(new THREE.ConeGeometry(h * 0.9, h, 7), toon('#dfe6ef', null, {flatShading: true})); m.position.set(ox + x, h / 2 - 1, z); G.add(m); const cap = new THREE.Mesh(new THREE.ConeGeometry(h * 0.32, h * 0.36, 7), toon('#ffffff', null, {flatShading: true})); cap.position.set(ox + x, h * 0.82, z); G.add(cap); }
  if (set === 'kutub') { const sea = seaMesh(ox, 40, 260, 100, '#3a6a8a', 40); G.add(sea); for (let i = 0; i < 6; i++) { const b = iceberg(0.6 + r() * 1.4); b.position.set(ox + (r() - 0.5) * 120, -1, 30 + r() * 60); G.add(b); } }
  else {
    if (set === 'desa') { for (const [x, z, s] of [[-10, -8, 1], [-2, -11, 2], [7, -9, 3], [15, -12, 4], [-17, -13, 5]]) { const h = woodHouse(1910 + s, true); h.position.set(ox + x, 0, z); h.rotation.y = (s % 3 - 1) * 0.2; G.add(h); } for (let i = 0; i < 4; i++) { const c = cornRow(10, 1920 + i, true); c.position.set(ox - 14 + i * 2.2, 0, 3); G.add(c); } }
    for (let i = 0; i < 14; i++) { const t = bareTree(1.2 + r() * 0.8, 1930 + i); t.position.set(ox + (r() - 0.5) * 70, 0, -16 - r() * 30); G.add(t); }
  }
  clouds(G, ox, 5, 1940, {y: 36, z: -120, spread: 80, size: 7, color: '#d6dde6'});
  const ns = nightSky(G, ox, 1941); ns.set(night);
  const snow = weatherFx(G, ox, 0, 'salju', {w: 80, d: 70, h: 28}); snow.set(true);
  const heavy = weatherFx(G, ox, 0, 'salju', {w: 60, d: 50, h: 24, n: 3500}); heavy.set(false);
  const update = (t) => { snow.update(t); const tb = since('badai_salju', t); heavy.set(tb !== null); if (tb !== null) heavy.update(t * 2.5); };
  const focus = {luas: {p: [ox + 6, 7, 20], l: [ox, 3, -10]}, rumah: {p: [ox + 2, 2.6, 2], l: [ox - 1, 2.4, -9]}, ladang: {p: [ox - 6, 2.4, 10], l: [ox - 10, 1, 3]}};
  return {focus, update, light: () => skyLight(params.time, 'salju'), spots: {default: {x: ox, z: -2, y: 0.05, w: 4}, ladang: {x: ox - 9, z: 5.5, y: 0.05, w: 3.5}}};
}
