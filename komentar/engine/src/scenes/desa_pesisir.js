// Tropical coastal village (stilt houses, boats, beach, hill). States: normal / surut / gelombang_jauh / banjir / kumpul_api
import * as THREE from 'three';
import {toon, box, cyl, ink, ground, paintTex, rng, crate} from '../kit.js';
import {seaMesh, palm, stiltHouse, perahu, fish, bonfire, particles, oilLamp} from '../helpers.js';
import * as P from '../props.js';
import {nightSky, clouds, weatherFx, skyLight, bigWave, waterPlane} from './common.js';

export function build(ctx) {
  const {ox, params, G, since} = ctx;
  const night = params.time === 'malam';
  const old = params.era === 'lama';
  G.add(ground(160, 100, '#7fa05a', {x: ox, z: -42, seed: 901, repeat: 14}));
  const st = (c, s, n) => { const t = paintTex(c, {seed: s, stains: n}); t.repeat.set(10, 1); return t; };
  const sand = new THREE.Mesh(new THREE.BoxGeometry(180, 0.6, 16), toon('#ffffff', st('#e2cc95', 902, 24))); sand.position.set(ox, -0.12, 6); sand.receiveShadow = true; G.add(sand);
  const wet = new THREE.Mesh(new THREE.BoxGeometry(180, 0.4, 70), toon('#ffffff', st('#8f7a58', 903, 40))); wet.position.set(ox, -0.62, 48); G.add(wet);
  const sea = seaMesh(ox, 94, 280, 160, '#2f7fb0', 48); G.add(sea);
  { const r = rng(904); for (let i = 0; i < 22; i++) { const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3 + r() * 0.5, 0), toon(['#6b6460', '#7d7570'][i % 2])); s.position.set(ox + (r() - 0.5) * 60, -0.38, 16 + r() * 24); ink(s, 0.015, false); G.add(s); } for (let i = 0; i < 16; i++) { const f = fish(['#c9a046', '#9fb4c4', '#e0533d'][i % 3]); f.position.set(ox + (r() - 0.5) * 40, -0.38, 15 + r() * 16); f.rotation.y = r() * 6; G.add(f); } }
  // hill
  const HZ = -55;
  const hill = new THREE.Mesh(new THREE.CylinderGeometry(9, 36, 10, 36), toon('#5f9a4f', null, {flatShading: true})); hill.position.set(ox, 5, HZ); G.add(hill);
  for (const [x, z, h, r] of [[-30, -20, 14, 30], [32, -16, 12, 26]]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(6, r, h, 30), toon('#4f8a45', null, {flatShading: true})); m.position.set(ox + x, h / 2, HZ + z); G.add(m); }
  const hillY = (x, z) => Math.min(10, Math.max(0, (36 - Math.hypot(x, z - HZ)) / 27 * 10));
  const path = box(2.6, 0.1, 30, '#c9a46a', {x: ox, y: 5.08, z: HZ + 22.5, thick: 0.006}); path.rotation.x = Math.atan(10 / 27); G.add(path);
  for (const [x, z, h, s] of [[-6, -36, 6, 911], [6, -38, 6.5, 912], [-9, -42, 5.5, 913], [8, -44, 6, 914], [-12, -30, 6.4, 917], [17, -29, 6.8, 918]]) { const p = palm(h, s); p.position.set(ox + x, hillY(x, z) - 0.2, z); G.add(p); }
  // houses
  const wins = [];
  const houses = [];
  for (const [x, z, s] of [[-7, -7, 1], [7, -7.5, 2], [-14, -9, 3], [14, -9.5, 4], [-21, -8, 5], [21, -8.5, 6], [-4, -15, 7], [5, -15.5, 8], [0, -6, 9], [-12, -17, 10], [13, -17.5, 11], [26, -2, 12], [-26, -2, 13]]) {
    const h = stiltHouse(s, true); const w = h.children[h.children.length - 1]; wins.push(w); h.position.set(ox + x, 0, z); h.rotation.y = (s % 3 - 1) * 0.12; G.add(h); houses.push(h);
  }
  for (const [x, z, h, s] of [[-10, 4, 7, 931], [10, 3.5, 6.5, 932], [-24, 6.5, 7.2, 933], [18, 5, 6.8, 934], [-30, 4, 6.4, 935], [30, 3, 7, 936], [36, -4, 6.6, 938], [-36, -5, 7.1, 939]]) { const p = palm(h, s); p.position.set(ox + x, 0.1, z); G.add(p); }
  for (const [x, z, c, ry] of [[-6, 9.5, '#c43d32', 0.3], [4, 10.5, '#2f6db3', -0.4], [12, 9.8, '#d9a441', 0.2], [-15, 10.2, '#4f8a4a', -0.2]]) { const b = perahu(c); b.position.set(ox + x, 0.15, z); b.rotation.y = ry; G.add(b); }
  const rack = new THREE.Group(); for (let i = 0; i < 3; i++) rack.add(box(0.06, 1.2, 0.06, '#6b4a2e', {x: i * 1.2, y: 0.6, thick: 0.004})); rack.add(box(2.6, 0.04, 0.5, '#b98a52', {x: 1.2, y: 1.15, thick: 0.004})); for (let i = 0; i < 6; i++) { const f = fish('#9fb4c4'); f.position.set(0.2 + i * 0.42, 1.22, 0); rack.add(f); } rack.position.set(ox + 5, 0.05, -1.5); G.add(rack);
  for (const [x, z, c] of [[-4.2, -2.4, '#7a4f33'], [-3.5, -1.7, '#6b4a36']]) { const b = P.barrel(c); b.position.set(ox + x, 0.05, z); G.add(b); }
  const cr = crate('IKAN', {s: 0.8, y: 0.4}); cr.position.set(ox + 3.4, 0, -2.0); G.add(cr);
  if (!old) { for (const x of [-16, 16]) { const lp = cyl(0.08, 0.1, 4, '#5a5f66', {x: ox + x, y: 2, z: 1, seg: 6}); G.add(lp); } }
  clouds(G, ox, 5, 940, {y: 30, z: -95, spread: 60, size: 6, color: params.weather === 'cerah' ? undefined : '#b9c0c8'});
  const ns = nightSky(G, ox, 941); ns.set(night);
  const rain = weatherFx(G, ox, 0, params.weather === 'badai' ? 'badai' : 'hujan'); rain.set(params.weather === 'hujan' || params.weather === 'badai');
  // bonfire gathering
  const FX = ox + 14, FZ = -1;
  const fireG = bonfire(); fireG.position.set(FX, 0.05, FZ); G.add(fireG);
  const embers = particles(FX, FZ, {n: 80, w: 1.4, d: 1.4, h: 3.5, color: '#ffb45a', size: 3, speed: -0.9}); G.add(embers);
  const showFire = params.state === 'kumpul_api';
  fireG.visible = embers.visible = showFire;
  const lamp = oilLamp(); lamp.position.set(ox - 2.3, 2.05, -2.45); G.add(lamp); lamp.visible = night;
  // far wave + flood water
  const wave = bigWave(220); wave.position.set(ox, -0.6, 120); G.add(wave); wave.visible = false;
  const flood = waterPlane(180, 120, '#6a8fa8', 0.8); flood.position.set(ox, -1, -20); G.add(flood);
  const update = (t, k) => {
    wins.forEach((w) => { w.visible = night; });
    if (rain.obj.visible) rain.update(t);
    const surut = params.state === 'surut' || since('surut', t) !== null;
    const ts = since('surut', t); const pull = surut ? (ts === null ? 1 : ctx.ease(t, ts, ts + 2.0)) : 0;
    sea.position.z = 94 + pull * 32; sea.userData.update(t, params.weather === 'badai' ? 1.8 : 1);
    const tw = since('gelombang', t); const far = params.state === 'gelombang_jauh';
    wave.visible = far || tw !== null;
    if (wave.visible) { const kk = tw === null ? 0.3 : Math.min(1, (t - tw) / 4); wave.position.z = 110 - kk * 78; wave.scale.set(1, 1 + kk * 7, 1.5 + kk * 3); }
    const fl = params.state === 'banjir' || since('banjir', t) !== null; const tf = since('banjir', t);
    flood.visible = fl; if (fl) flood.position.y = -0.5 + (tf === null ? 1 : Math.min(1, (t - tf) / 3)) * 1.4;
    if (showFire) { fireG.userData.flames.forEach((f, i) => f.scale.set(1, 1 + Math.sin(t * (11 + i * 3) + i) * 0.18, 1)); embers.userData.update(t); }
    const tg = since('gempa', t); houses.forEach((h, i) => { h.rotation.z = tg !== null && t - tg < 2.2 ? Math.sin(t * 28 + i) * 0.025 : 0; });
  };
  const focus = {
    luas: {p: [ox + 6, 9, 22], l: [ox, 2, -10]},
    rumah: {p: [ox + 1.6, 2.4, 1.2], l: [ox, 2.0, -4.5]},
    pantai: {p: [ox - 2, 2.6, 5], l: [ox + 1, 1.5, 30]},
    bukit: {p: [ox + 10.5, 4.4, -24], l: [ox + 10, 1.8, -14]},
    laut: {p: [ox + 2, 4, 12], l: [ox, 2, 60]},
    api: {p: [FX + 2, 2.1, FZ + 4.6], l: [FX, 1.3, FZ - 1.5]},
  };
  return {focus, update,
    light: () => (showFire && night ? {preset: 'malam', pt: {c: '#ff9a4a', i: 14, pos: [FX, 1.3, FZ], d: 12}} : night ? {preset: 'malam', pt: {c: '#ffb45a', i: 8, pos: [ox - 2.3, 2.4, -2.0], d: 9}} : skyLight(params.time, params.weather)),
    spots: {default: {x: ox, z: 3, y: 0.15, w: 4}, rumah: {x: ox, z: -2.2, y: 0.05, w: 3}, pantai: {x: ox, z: 9, y: 0.15, w: 4, back: true}, bukit: {x: ox + 10, z: -9, y: 0.05, w: 2.6, run: [0, 0, -1], runY: (x, z) => Math.max(0, (36 - Math.hypot(x - ox, z - HZ)) / 27 * 10)}, api: {x: FX, z: FZ - 1.6, y: 0.05, w: 4}, laut: {x: ox, z: 9, y: 0.15, w: 4, back: true}, luas: {x: ox, z: 4, y: 0.15, w: 8}}};
}
