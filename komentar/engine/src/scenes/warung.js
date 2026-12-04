// Roadside warung / kedai kopi on a busy kampung street: counter with jars, hanging sachets, gerobak, long bench, motorbikes, angkot.
// events: motor_lewat (motorbike zips past), hujan (rain starts), mati_lampu (lights off)
import * as THREE from 'three';
import {toon, box, cyl, sign, paintTex, ground, lampPost, rng} from '../kit.js';
import * as P from '../props.js';
import {nightSky, clouds, weatherFx, skyLight} from './common.js';

function motor(c = '#c43d32') {
  const g = new THREE.Group();
  for (const x of [-0.55, 0.55]) { const w = cyl(0.3, 0.3, 0.12, '#2b2b2e', {seg: 16, thick: 0.01}); w.rotation.x = Math.PI / 2; w.position.set(x, 0.3, 0); g.add(w); }
  g.add(box(1.0, 0.3, 0.3, c, {y: 0.6, thick: 0.01}), box(0.5, 0.12, 0.32, '#2b2b2e', {x: -0.2, y: 0.82, thick: 0.008}), box(0.08, 0.5, 0.08, '#555', {x: 0.5, y: 0.85, thick: 0.005}), box(0.08, 0.06, 0.6, '#2b2b2e', {x: 0.5, y: 1.1, thick: 0.005}));
  return g;
}
function angkot(c = '#2f9e8f') {
  const g = new THREE.Group();
  g.add(box(3.6, 1.5, 1.7, c, {y: 1.1}), box(1.0, 0.9, 1.6, c, {x: 1.9, y: 0.8}));
  for (const x of [-1.2, 1.1]) for (const z of [-0.85, 0.85]) { const w = cyl(0.36, 0.36, 0.2, '#2b2b2e', {seg: 14, thick: 0.01}); w.rotation.x = Math.PI / 2; w.position.set(x, 0.36, z); g.add(w); }
  for (let i = 0; i < 3; i++) g.add(box(0.8, 0.55, 0.04, '#bfe3f5', {x: -1.2 + i * 0.95, y: 1.45, z: 0.86, thick: 0.005}));
  g.add(box(3.4, 0.12, 0.04, '#f2c12e', {y: 0.85, z: 0.87, thick: 0.004}));
  return g;
}

export function build(ctx) {
  const {ox, params, G, since, addChar} = ctx;
  const night = params.time === 'malam';
  const add = (o, x, y, z, ry = 0) => { o.position.set(ox + x, y, z); o.rotation.y = ry; G.add(o); return o; };
  G.add(ground(160, 120, '#8f8a7a', {x: ox, z: -20, seed: 2201, repeat: 12}));
  const asph = paintTex('#4a4c52', {seed: 2202}); asph.repeat.set(12, 1);
  const road = new THREE.Mesh(new THREE.BoxGeometry(120, 0.1, 6), toon('#ffffff', asph)); road.position.set(ox, 0.0, 6); road.receiveShadow = true; G.add(road);
  // warung building
  const wcol = params.warna === 'hijau' ? '#5f9e6e' : params.warna === 'kuning' ? '#e6c45a' : '#2f86b8';
  add(box(8, 3.6, 0.3, wcol, {thick: 0.02}), 0, 1.8, -3.2);
  add(box(8, 3.6, 4, '#c9b79a', {thick: 0.02}), 0, 1.8, -5.2);
  const awn = box(8.6, 0.16, 2.6, '#c43d32', {thick: 0.02}); awn.rotation.x = 0.22; add(awn, 0, 3.0, -1.9);
  for (let i = 0; i < 8; i++) add(box(1.07, 0.08, 2.62, i % 2 ? '#f2f0e6' : '#c43d32', {thick: 0.004, edges: false}), -3.75 + i * 1.07, 3.02, -1.88).rotation.x = 0.22;
  add(sign(String(params.nama || 'WARUNG BU SRI').slice(0, 20).toUpperCase(), 5.4, 0.8, {bg: '#fff4dc', w: 1100, h: 160, font: 'bold 100px Arial'}), 0, 3.45, -0.6);
  // counter, jars, hanging sachets, shelves
  add(box(5.4, 1.0, 0.8, '#8a5a3b'), 0, 0.5, -2.2); add(box(5.6, 0.08, 0.95, '#c99a6a', {thick: 0.01}), 0, 1.03, -2.2);
  const jc = ['#e0533d', '#f2c12e', '#4f86b8', '#6aa84f', '#c47ac0', '#f08a5d'];
  for (let i = 0; i < 6; i++) { add(cyl(0.18, 0.18, 0.42, '#d8eef6', {seg: 12, thick: 0.006}), -2.2 + i * 0.85, 1.28, -2.2); add(cyl(0.15, 0.15, 0.28, jc[i], {seg: 12, thick: 0.004}), -2.2 + i * 0.85, 1.22, -2.2); }
  for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) add(box(0.22, 0.32, 0.03, jc[(i + row) % 6], {thick: 0.004}), -3.2 + i * 0.3, 2.55 - row * 0.36, -1.75);
  for (let i = 0; i < 2; i++) { add(box(2.6, 0.06, 0.5, '#8a5a3b', {thick: 0.006}), 1.4, 1.4 + i * 0.6, -3.0); for (let j = 0; j < 6; j++) add(box(0.3, 0.35, 0.3, jc[(i * 2 + j) % 6], {thick: 0.004}), 0.4 + j * 0.4, 1.62 + i * 0.6, -3.0); }
  add(cyl(0.3, 0.3, 0.5, '#9a9a9a', {seg: 14, thick: 0.01}), 2.4, 1.32, -2.2);   // kettle/termos
  addChar({palette: 'hijau', hijab: '#c4793d', seed: 2210}, ox - 0.6, 0.05, -2.9);  // Bu Sri behind the counter
  // bench + gerobak + motors + angkot + street furniture
  add(P.bench(), -1.0, 0.05, 0.6); add(P.bench(), 1.4, 0.05, 0.6);
  const gerobak = new THREE.Group(); gerobak.add(box(1.8, 1.0, 0.9, '#e6d39a', {y: 0.9}), box(2.0, 0.08, 1.0, '#c43d32', {y: 2.1}));
  for (const x of [-0.6, 0.6]) gerobak.add(box(0.06, 1.1, 0.06, '#6b4a36', {x, y: 1.55, thick: 0.004}));
  for (const x of [-0.5, 0.5]) { const w = cyl(0.3, 0.3, 0.08, '#3a3a3a', {seg: 14, thick: 0.006}); w.rotation.x = Math.PI / 2; w.position.set(x, 0.3, 0.48); gerobak.add(w); }
  const gs = sign('BAKSO', 1.4, 0.4, {bg: '#c43d32', fg: '#fff4dc', w: 420, h: 120, font: 'bold 90px Arial'}); gs.position.set(0, 1.0, 0.47); gerobak.add(gs);
  add(gerobak, 5.4, 0.05, -0.6);
  add(motor('#c43d32'), -5.2, 0.05, 1.8, 0.3); add(motor('#2f6db3'), -6.6, 0.05, 2.2, 0.2);
  const ak = angkot(); add(ak, -10, 0.05, 6.8); const mlewat = motor('#2f9e4f'); add(mlewat, -40, 0.05, 5.2);
  const rider = addChar({palette: 'ojol', hat: 'cap', seed: 2220}, ox - 40, 0.4, 5.2); rider.scale.setScalar(0.9);
  for (const x of [-12, 8, 20]) G.add(lampPost(ox + x, 2.6, 5));
  add(P.tree(1.3, 2230), -8.5, 0.05, -2.5); add(P.tree(1.1, 2231), 9.5, 0.05, -2.8); add(P.trashCan(), 3.6, 0.05, 0.2);
  // neighbouring houses / shops for a busy background
  const cols = ['#e6c45a', '#d98b6a', '#9fc0d4', '#c9b79a', '#8fbf8a'];
  for (let i = 0; i < 6; i++) for (const side of [-1, 1]) { const x = side * (6.5 + i * 6.2); add(box(5.8, 3 + (i % 3), 4, cols[(i + (side > 0 ? 2 : 0)) % 5], {thick: 0.02}), x, (3 + (i % 3)) / 2, -4.6); add(box(6.2, 0.2, 1.4, ['#c43d32', '#2f6db3', '#4f8a4a'][i % 3], {thick: 0.01}), x, 2.8, -2.4); }
  for (let i = -6; i <= 6; i++) add(box(5.5, 4 + (i % 2) * 2, 4, cols[(i + 7) % 5], {thick: 0.02}), i * 6.4, (4 + (i % 2) * 2) / 2, 18);
  // a few street extras
  const r = rng(2240);
  for (let i = 0; i < 3; i++) addChar({palette: ['kaos', 'teal', 'batik'][i], hat: i === 2 ? 'peci' : 'none', seed: 2241 + i}, ox - 7 + i * 6.5 + r(), 0.05, 2.6 + r());
  clouds(G, ox, 4, 2250, {y: 40, z: -120, spread: 60, size: 7});
  const ns = nightSky(G, ox, 2251); ns.set(night);
  const rain = weatherFx(G, ox, 0, 'hujan', {w: 40, d: 30, h: 18}); if (rain) rain.set(params.weather === 'hujan');
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({color: '#fff1c0', toneMapped: false})); add(bulb, 0, 2.6, -1.4);
  const update = (t) => {
    const ml = since('motor_lewat', t); const mx = ml !== null ? -20 + (t - ml) * 26 : -60;
    mlewat.position.set(ox + mx, 0.05, 5.2); rider.position.set(ox + mx - 0.1, 0.4, 5.2);
    ak.position.x = ox - 10 + Math.sin(t * 0.3) * 0.4;
    const hj = since('hujan', t); if (rain) { rain.set(params.weather === 'hujan' || hj !== null); if (rain.obj.visible) rain.update(t); }
    bulb.visible = since('mati_lampu', t) === null;
  };
  const focus = {
    luas: {p: [ox + 3.5, 3.0, 9.5], l: [ox, 1.6, -1.5]},
    warung: {p: [ox + 0.8, 2.0, 2.6], l: [ox, 1.5, -2.2]},
    bangku: {p: [ox + 1.6, 1.7, 3.6], l: [ox + 0.2, 1.3, 0.6]},
    orang: {p: [ox + 0.4, 1.75, 3.2], l: [ox + 0.2, 1.5, 0.8]},
    jalan: {p: [ox - 2, 2.2, 11], l: [ox - 4, 1.3, 5.5]},
    gerobak: {p: [ox + 4.6, 1.9, 3.8], l: [ox + 5.2, 1.3, -0.4]},
  };
  return {focus, update, light: () => (night ? {preset: 'malam', pt: {c: '#ffd9a0', i: 8, pos: [ox, 2.6, -0.6], d: 12}} : skyLight(params.time, params.weather)),
    spots: {default: {x: ox + 0.2, z: 1.2, y: 0.05, w: 2.6, dimas: {x: ox - 0.4, z: 1.6}}, bangku: {x: ox + 0.4, z: 1.0, y: 0.05, w: 2.8, dimas: {x: ox - 0.6, z: 1.5}}, orang: {x: ox + 0.4, z: 1.0, y: 0.05, w: 2.8, dimas: {x: ox - 0.4, z: 1.7}},
      warung: {x: ox + 0.8, z: -1.2, y: 0.05, w: 2.0, dimas: {x: ox - 0.6, z: -1.0}}, jalan: {x: ox - 4, z: 3.4, y: 0.05, w: 3.5, run: [1, 0, 0], dimas: {x: ox - 4, z: 4.0}}, gerobak: {x: ox + 5.2, z: 0.6, y: 0.05, w: 1.6, dimas: {x: ox + 4.2, z: 1.0}}, luas: {x: ox + 0.2, z: 1.2, y: 0.05, w: 3, dimas: {x: ox - 0.4, z: 1.6}}}};
}
