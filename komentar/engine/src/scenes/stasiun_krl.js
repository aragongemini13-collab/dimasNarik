// Commuter-line station platform: yellow safety line, KRL train at the platform, departure board, tap gates,
// benches, crowds of commuters. events: kereta_datang (train slides in), pintu_tutup (doors close), pengumuman (board blinks)
import * as THREE from 'three';
import {toon, box, cyl, sign, paintTex, rng} from '../kit.js';
import * as P from '../props.js';
import * as O from '../ojol.js';
import {skyLight} from './common.js';
import {lightWeather} from './atmos.js';

export function build(ctx) {
  const {ox, params, G, since, addChar} = ctx;
  const night = params.time === 'malam';
  const add = (o, x, y, z, ry = 0) => { o.position.set(ox + x, y, z); o.rotation.y = ry; G.add(o); return o; };
  const r = rng(3101);
  // platform slab, tactile strip, yellow line, track bed
  const tile = paintTex('#d9d4c6', {seed: 3102, stains: 4, scratches: 2}); tile.repeat.set(16, 2);
  const plat = new THREE.Mesh(new THREE.BoxGeometry(80, 1.0, 8), toon('#ffffff', tile)); plat.position.set(ox, -0.45, 1.5); plat.receiveShadow = true; G.add(plat);
  add(box(80, 0.02, 0.35, '#f2c12e', {thick: 0.002, edges: false}), 0, 0.06, -2.1);
  add(box(80, 0.4, 6, '#5c574f', {thick: 0.004, edges: false}), 0, -1.1, -5.6);
  for (const z of [-4.9, -6.3]) add(box(80, 0.12, 0.14, '#9a9a9a', {thick: 0.002, edges: false}), 0, -0.85, z);
  // roof canopy on columns
  add(box(80, 0.25, 9, '#e6e0d2', {thick: 0.01}), 0, 4.4, 0.5); for (let i = -4; i <= 4; i++) add(cyl(0.16, 0.16, 4.4, '#c43d32', {seg: 10, thick: 0.004}), i * 6 + 3.6, 2.2, 4.6);
  for (let i = -4; i <= 4; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 0.2), new THREE.MeshBasicMaterial({color: '#fffbe8', toneMapped: false})); add(l, i * 6 + 3, 4.25, 0.5); }
  // the train: long carriages with windows, red stripe, doors
  const train = new THREE.Group();
  for (let c = 0; c < 4; c++) {
    const car = new THREE.Group(); car.add(box(19.4, 3.2, 3.0, '#f2f0e6', {y: 1.6, thick: 0.015}), box(19.4, 0.35, 3.02, '#c43d32', {y: 1.0, thick: 0.004, edges: false}), box(19.4, 0.18, 3.02, '#f2c12e', {y: 0.78, thick: 0.004, edges: false}));
    for (let w = 0; w < 6; w++) { const win = box(1.9, 1.0, 0.04, '#2f4f6b', {x: -8 + w * 3.2, y: 2.15, z: 1.52, thick: 0.004}); car.add(win); }
    for (const dx of [-5.6, 0, 5.6]) car.add(box(1.3, 2.3, 0.05, '#c9c9c9', {x: dx, y: 1.45, z: 1.53, thick: 0.006}));
    car.position.x = c * 19.8; train.add(car);
  }
  const ts = sign('KRL', 1.4, 0.5, {bg: '#c43d32', fg: '#fff6dc', w: 300, h: 110, font: 'bold 80px Arial', border: false}); ts.position.set(-8, 2.9, 1.53); train.children[0].add(ts);
  train.position.set(ox - 30, -0.75, -5.6); G.add(train);
  // departure board, gates, benches, posters, vending machine
  const board = add(box(3.6, 1.1, 0.2, '#1f1f24', {thick: 0.01}), 1.5, 3.4, 0.5);
  const btxt = sign(String(params.tujuan || 'JAKARTA KOTA').slice(0, 18).toUpperCase() + '  2 MNT', 3.3, 0.6, {bg: '#1f1f24', fg: '#ffb84d', w: 900, h: 160, font: 'bold 92px Arial', border: false}); add(btxt, 1.5, 3.4, 0.62);
  add(sign(String(params.stasiun || 'STASIUN MANGGARAI').slice(0, 22).toUpperCase(), 5.2, 0.7, {bg: '#2f5d9e', fg: '#fff6dc', w: 1000, h: 140, font: 'bold 84px Arial'}), -6, 3.6, 5.2);
  for (let i = 0; i < 4; i++) { add(box(0.3, 1.0, 1.0, '#9a9a9a', {thick: 0.006}), 6 + i * 1.1, 0.5, 4.8); add(box(0.6, 0.06, 0.04, '#e0533d', {thick: 0.002, edges: false}), 6.3 + i * 1.1, 0.95, 4.8); }
  add(P.bench(), -3.5, 0.05, 2.6); add(P.bench(), 3.8, 0.05, 2.6);
  add(box(1.0, 1.9, 0.8, '#e0533d', {thick: 0.01}), -9.5, 0.95, 4.6); add(sign('MINUM', 0.8, 0.3, {bg: '#fff6dc', w: 260, h: 100, font: 'bold 64px Arial'}), -9.5, 1.6, 5.01);
  add(P.poster('JAGA JARAK\nAMAN', 1.2, 1.4, '#f2c12e'), 9.8, 2.0, 5.15, Math.PI); add(P.trashCan(), 4.9, 0.05, 2.0);
  // commuters waiting
  const pal = ['clerk', 'kaos', 'red', 'teal', 'navy', 'pink', 'official'];
  for (let i = 0; i < 18; i++) { const c = addChar({palette: pal[i % pal.length], hijab: i % 3 === 1 ? ['#2f5d62', '#e88fb0', '#7a4f73'][i % 3] : undefined, hat: i % 4 === 0 ? 'cap' : 'none', glasses: i % 5 === 2, seed: 3110 + i}, ox - 12 + i * 1.35 + r() * 0.5, 0.05, -0.5 - (i % 3) * 0.55 - r() * 0.3); c.scale.setScalar(0.92); if (i % 3 === 0) O.dress(c, {ransel: ['#2f5d9e', '#2b2b2e', '#c43d32'][i % 3]}); }   // rush-hour crowd, backpacks
  const update = (t) => {
    const k = since('kereta_datang', t); const ktt = k !== null ? Math.min(1, (t - k) / 3.0) : 1; const e = 1 - Math.pow(1 - ktt, 3);
    train.position.x = ox - 30 + (k !== null ? (1 - e) * -60 : 0);
    const pt = since('pintu_tutup', t); const pu = since('pengumuman', t);
    btxt.visible = pu === null || Math.floor((t - pu) * 3) % 2 === 0;
    train.children.forEach((car) => car.children.forEach((m) => { if (m.userData.door) m.position.z = 1.53; }));
    if (pt !== null) train.position.y = -0.75 + Math.sin(Math.min(1, (t - pt) / 0.3) * Math.PI) * 0.02;
  };
  const focus = {
    luas: {p: [ox + 4, 3.0, 11], l: [ox, 1.8, -1.5]},
    peron: {p: [ox + 1.5, 1.85, 6.2], l: [ox, 1.4, -1.0]},
    orang: {p: [ox + 0.3, 1.8, 5.0], l: [ox + 0.1, 1.5, 1.4]},
    kereta: {p: [ox + 3.5, 1.9, 4.5], l: [ox - 1, 1.6, -5.0]},
    papan: {p: [ox + 1.3, 2.6, 4.4], l: [ox + 1.5, 3.2, 0.5]},
    gerbang: {p: [ox + 5.0, 1.8, 8.5], l: [ox + 7.5, 1.0, 4.8]},
  };
  return {focus, update, light: () => (night ? {preset: 'malam', pt: {c: '#fff3d0', i: 10, pos: [ox, 4.0, 1.0], d: 16}} : skyLight(params.time, lightWeather(params.weather || 'cerah'))),
    spots: {default: {x: ox + 0.4, z: 1.2, y: 0.05, w: 2.6, dimas: {x: ox - 0.5, z: 1.6}}, orang: {x: ox + 0.4, z: 1.2, y: 0.05, w: 2.6, dimas: {x: ox - 0.5, z: 1.7}}, peron: {x: ox + 0.4, z: 0.6, y: 0.05, w: 3, dimas: {x: ox - 0.5, z: 1.0}},
      kereta: {x: ox - 1, z: -1.4, y: 0.05, w: 3, dimas: {x: ox + 0.5, z: -1.2}}, papan: {x: ox + 1.5, z: 1.8, y: 0.05, w: 2, dimas: {x: ox + 0.6, z: 2.0}}, gerbang: {x: ox + 7.5, z: 6.0, y: 0.05, w: 2.4, dimas: {x: ox + 6.5, z: 6.2}}, luas: {x: ox + 0.4, z: 1.2, y: 0.05, w: 3, dimas: {x: ox - 0.5, z: 1.6}}}};
}
