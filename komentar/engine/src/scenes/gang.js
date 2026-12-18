// Gang sempit kampung kota: houses close on both sides, jemuran, kabel listrik, kucing, motor parkir, warung kecil, pot tanaman, got.
// events: motor_lewat (a motorbike squeezes through), hujan, kucing_lari (cat dashes across)
import * as THREE from 'three';
import {toon, box, cyl, sign, paintTex, rng} from '../kit.js';
import * as P from '../props.js';
import {nightSky, skyLight} from './common.js';
import {atmos, lightWeather, cat, jemuran, kabel, walkers} from './atmos.js';

export function build(ctx) {
  const {ox, params, G, since, addChar} = ctx;
  const night = params.time === 'malam'; const W = params.weather || 'cerah';
  const add = (o, x, y, z, ry = 0) => { o.position.set(ox + x, y, z); o.rotation.y = ry; G.add(o); return o; };
  const r = rng(2501);
  const ct = paintTex('#a9a59a', {seed: 2502}); ct.repeat.set(2, 8);
  const path = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 40), toon('#ffffff', ct)); path.position.set(ox, 0, -8); path.receiveShadow = true; G.add(path);
  for (const x of [-1.75, 1.75]) add(box(0.3, 0.12, 40, '#5f6a6a', {thick: 0.004, edges: false}), x, 0.02, -8);
  const cols = ['#e6c45a', '#d98b6a', '#9fc0d4', '#c9b79a', '#8fbf8a', '#e8a0a8', '#f2f0e6'];
  for (let i = 0; i < 9; i++) for (const side of [-1, 1]) {
    const z = 6 - i * 4.4, h = 2.8 + ((i + (side > 0 ? 1 : 0)) % 3) * 0.8, x = side * 3.6;
    add(box(4, h, 4.2, cols[(i * 2 + (side > 0 ? 3 : 0)) % cols.length], {thick: 0.02}), x, h / 2, z);
    add(box(0.06, 1.9, 0.9, '#8a5a3b', {thick: 0.006}), side * 1.58, 0.95, z + 0.8);
    add(box(0.06, 0.8, 1.0, night ? '#ffe9b0' : '#cfe3ef', {thick: 0.004}), side * 1.58, 1.6, z - 0.9);
    add(box(0.9, 0.12, 4.4, ['#c43d32', '#2f6db3', '#4f8a4a', '#c4793d'][(i + (side > 0 ? 1 : 0)) % 4], {thick: 0.01}), side * 1.95, h - 0.2, z).rotation.z = side * 0.25;
    if (r() > 0.5) { const pot = new THREE.Group(); pot.add(cyl(0.18, 0.14, 0.3, '#b35a3a', {y: 0.15, seg: 10}), new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), toon('#4f8a4a'))); pot.children[1].position.y = 0.45; add(pot, side * 1.35, 0.05, z - 0.2 + r()); }
  }
  // small warung + sign, parked motors, jemuran across, kabel, cats
  add(box(0.06, 1.0, 2.0, '#c99a6a', {thick: 0.006}), -1.5, 0.55, -2.0); for (let i = 0; i < 6; i++) add(box(0.04, 0.3, 0.2, ['#e0533d', '#f2c12e', '#4f86b8'][i % 3], {thick: 0.003}), -1.48, 1.3, -2.8 + i * 0.3);
  add(sign(String(params.nama || 'WARUNG MPOK ATUN').slice(0, 18).toUpperCase(), 1.8, 0.4, {bg: '#fff4dc', w: 720, h: 160, font: 'bold 72px Arial'}), -1.55, 2.2, -2.0, Math.PI / 2);
  add(P.motor('#c43d32'), 1.0, 0.05, -5.5, Math.PI / 2 + 0.2); add(P.motor('#2b2b2e'), -1.0, 0.05, -11, Math.PI / 2 - 0.1);
  const jem = jemuran(3.0, 2510); add(jem, 0, 0.6, -7.5, 0);
  kabel(G, ox, -1.6, 1.6, -3.5, 5.6); kabel(G, ox, -1.6, 1.6, -12, 5.4);
  const kucing = cat('#d98b3a'); add(kucing, 0.9, 0.05, -1.0, -0.6); const kucing2 = cat('#2b2b2e'); add(kucing2, -1.2, 0.05, -9, 0.4);
  for (let i = 0; i < 2; i++) addChar({palette: ['gamis', 'kaos'][i], hijab: i === 0 ? '#e0533d' : null, gamis: i === 0, hat: i === 1 ? 'cap' : 'none', seed: 2520 + i}, ox - 0.9 + i * 1.8, 0.05, -6.5 - i * 3);
  // everyday gang life: bapak ngopi on a bench, kids playing, gerobak sayur, buckets + galon by the doors, sandals, a tiny musholla sign, POS RONDA
  add(box(1.4, 0.08, 0.4, '#8a5a3b', {thick: 0.004}), 1.25, 0.45, -13.5, Math.PI / 2); for (const dz of [-0.55, 0.55]) add(box(0.3, 0.42, 0.06, '#6b4a36', {thick: 0.003}), 1.25, 0.22, -13.5 + dz);
  { const b = addChar({palette: 'batik', hat: 'peci', mustache: true, seed: 2545}, ox + 1.25, 0.45, -13.5); b.userData.pose = {sit: true}; b.position.y = 0.45; b.rotation.y = -Math.PI / 2; add(cyl(0.05, 0.04, 0.1, '#f6f2e6', {seg: 8, thick: 0.002}), 1.2, 0.55, -12.9); }
  for (let i = 0; i < 2; i++) { const k = addChar({palette: ['red', 'teal'][i], hat: 'none', seed: 2547 + i}, ox - 0.5 + i * 0.7, 0.05, -16 - i * 0.4); k.scale.setScalar(0.6); }
  { const gr = new THREE.Group(); gr.add(box(1.4, 0.7, 0.8, '#4f86b8', {y: 0.75, thick: 0.006}), box(1.5, 0.06, 0.9, '#c9a46a', {y: 1.12, thick: 0.003})); for (const dx of [-0.45, 0.45]) { const w = cyl(0.25, 0.25, 0.06, '#2b2b2e', {seg: 14}); w.rotation.x = Math.PI / 2; w.position.set(dx, 0.25, 0.42); gr.add(w); }
    for (let k = 0; k < 8; k++) { const v = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), toon(['#6aa84f', '#e0533d', '#f08a2e', '#4f8a4a'][k % 4])); v.position.set(-0.55 + (k % 4) * 0.36, 1.22, -0.2 + Math.floor(k / 4) * 0.35); gr.add(v); }
    add(gr, -0.6, 0.05, -19, Math.PI / 2 + 0.1); addChar({palette: 'kaos', hat: 'cap', mustache: true, seed: 2549}, ox - 0.4, 0.05, -20.2); }
  for (let i = 0; i < 4; i++) { const sd = i % 2 ? 1 : -1, z = 4.5 - i * 4.4; add(cyl(0.2, 0.16, 0.34, ['#2f6db3', '#e0533d'][i % 2], {seg: 10, thick: 0.004}), sd * 1.35, 0.2, z + 1.5); if (i % 2) add(cyl(0.19, 0.19, 0.5, '#8fd3ff', {seg: 12, thick: 0.004}), sd * 1.35, 0.28, z + 2.0); add(box(0.12, 0.03, 0.26, '#c43d32', {thick: 0, edges: false}), sd * 1.25, 0.08, z + 0.7); }
  add(sign('POS RONDA', 1.2, 0.3, {bg: '#2f9e4f', fg: '#fff4dc', w: 480, h: 120, font: 'bold 70px Arial'}), 1.55, 2.0, -9.0, -Math.PI / 2);
  const mlewat = P.motor('#2f9e4f'); add(mlewat, 0, 0.05, -30, Math.PI / 2); const rider = addChar({palette: 'ojol', hat: 'helm', seed: 2530}, ox, 0.4, -30); rider.scale.setScalar(0.9);
  const ns = nightSky(G, ox, 2540); ns.set(night);
  const AT = atmos(G, ox, W, {w: 10, d: 30, cz: -6, floodY: 0.22, floodW: 3.2, floodD: 40, since});
  const walk = walkers(G, ox, -14, 2, 2550, {rainy: AT.rainy, span: 6});
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({color: '#fff1c0', toneMapped: false})); add(bulb, 0, 3.6, -3.5);
  const update = (t, k, o) => {
    AT.update(t); jem.userData.update(t);
    const ml = since('motor_lewat', t); const mz = ml !== null ? -24 + (t - ml) * 9 : -40; mlewat.position.set(ox + 0.4, 0.05, mz); rider.position.set(ox + 0.4, 0.42, mz - 0.1);
    const kl = since('kucing_lari', t); kucing.position.x = ox + 0.9 - (kl !== null ? Math.min(4, (t - kl) * 6) : 0); kucing.userData.tail.rotation.z = 0.6 + Math.sin(t * 3) * 0.3;
    if (o && o.cam) walk(t, o.cam.position);
  };
  const focus = {
    luas: {p: [ox + 0.4, 2.6, 6.5], l: [ox, 1.4, -8]},
    gang: {p: [ox + 0.4, 2.0, 4.5], l: [ox, 1.3, -4]},
    orang: {p: [ox + 0.3, 1.75, 2.8], l: [ox, 1.45, -1.2]},
    warung: {p: [ox + 1.0, 1.7, 0.8], l: [ox - 1.4, 1.3, -2.0]},
    jemuran: {p: [ox + 0.2, 1.8, -2.5], l: [ox, 2.4, -7.5]},
    kucing: {p: [ox + 0.9, 0.7, 1.0], l: [ox + 0.9, 0.3, -1.0]},
  };
  return {focus, update, light: () => (night ? {preset: 'malam', pt: {c: '#ffd9a0', i: 5, pos: [ox, 3.4, -3.5], d: 12}} : skyLight(params.time, lightWeather(W))),
    spots: {default: {x: ox, z: -1.2, y: 0.05, w: 1.6, dimas: {x: ox - 0.4, z: -0.6}}, orang: {x: ox, z: -1.2, y: 0.05, w: 1.6, dimas: {x: ox - 0.4, z: -0.6}}, gang: {x: ox, z: -2, y: 0.05, w: 1.6, run: [0, 0, 1], dimas: {x: ox - 0.3, z: -1.4}},
      luas: {x: ox, z: -2, y: 0.05, w: 1.6, dimas: {x: ox - 0.3, z: -1.4}}, warung: {x: ox - 0.6, z: -2.2, y: 0.05, w: 1, dimas: {x: ox + 0.2, z: -1.6}}, jemuran: {x: ox, z: -6.5, y: 0.05, w: 1.4, dimas: {x: ox - 0.3, z: -5.6}}, kucing: {none: true}}};
}
