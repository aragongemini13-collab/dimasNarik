// Harbour: piers, warehouses, ships (old sail/steam or modern cranes). States: tsunami wave / fire
import * as THREE from 'three';
import {toon, box, cyl, paintTex, facade, ground, rng, crate} from '../kit.js';
import {seaMesh, perahu} from '../helpers.js';
import {steamShip, sailShip, containerShip} from '../vessels.js';
import * as P from '../props.js';
import {nightSky, clouds, weatherFx, skyLight, bigWave, fire} from './common.js';

export function build(ctx) {
  const {ox, params, G, since} = ctx;
  const night = params.time === 'malam'; const old = params.era === 'lama';
  G.add(ground(240, 120, '#9a948a', {x: ox, z: -40, seed: 2101, repeat: 12}));
  const sea = seaMesh(ox, 70, 300, 140, '#2f6f8f', 48); G.add(sea);
  const pt = paintTex('#9a7a52', {seed: 2102, stripes: (g, W, H) => { g.strokeStyle = 'rgba(50,30,15,0.4)'; g.lineWidth = 3; for (let i = 0; i < 16; i++) { g.beginPath(); g.moveTo(i * W / 16, 0); g.lineTo(i * W / 16, H); g.stroke(); } }}); pt.repeat.set(12, 1);
  const quay = new THREE.Mesh(new THREE.BoxGeometry(200, 1.2, 10), toon('#ffffff', old ? pt : null)); quay.position.set(ox, 0, 0); if (!old) quay.material.color.set('#8a8f96'); G.add(quay);
  for (const x of [-30, 0, 30]) { const pier = box(4, 0.4, 22, old ? '#8a6a46' : '#7a7f86', {x: ox + x, y: 0.3, z: 15, thick: 0.01}); G.add(pier); for (let i = 0; i < 6; i++) G.add(cyl(0.18, 0.18, 3, '#5a3a26', {x: ox + x - 1.8, y: -1, z: 6 + i * 4, seg: 6})); }
  const r = rng(2103);
  for (let i = -4; i <= 4; i++) { const f = facade({w: 11, h: 8 + (i % 2) * 2, d: 0.5, color: old ? ['#a8543f', '#c9b38a', '#8c4a3a'][(i + 9) % 3] : ['#c9ccd2', '#9fb4c4', '#d9c49a'][(i + 9) % 3], cols: 3, rows: 2, seed: 2110 + i, lit: night}); const g = new THREE.Group(); g.add(f, box(11, 9, 8, '#8a7a6a', {y: 4.5, z: -4.3, thick: 0.02})); g.position.set(ox + i * 12, 0.6, -8); G.add(g); }
  const ships = [];
  if (old) { const s1 = sailShip(); s1.position.set(ox - 18, 0, 24); s1.rotation.y = Math.PI / 2; G.add(s1); const s2 = steamShip(''); s2.position.set(ox + 18, 0, 26); s2.rotation.y = -Math.PI / 2; G.add(s2); ships.push(s1, s2); }
  else { const s1 = containerShip(); s1.position.set(ox + 6, 0, 28); G.add(s1); ships.push(s1); for (const x of [-20, 8, 30]) { const c = P.crane(26); c.position.set(ox + x, 0.6, 3); G.add(c); } }
  for (let i = 0; i < 12; i++) { const c = crate('', {s: 0.9 + r() * 0.4, y: 1.1}); c.position.set(ox - 40 + r() * 80, 0, -2 + r() * 4); c.rotation.y = r(); G.add(c); }
  for (let i = 0; i < 8; i++) { const b = P.barrel(['#6b4a36', '#2f5d62', '#8a5a3b'][i % 3]); b.position.set(ox - 30 + i * 7, 0.6, 3.6); G.add(b); }
  for (const [x, z, c] of [[-40, 30, '#c43d32'], [40, 34, '#2f6db3']]) { const p = perahu(c); p.position.set(ox + x, 0.1, z); G.add(p); }
  clouds(G, ox, 5, 2130, {y: 34, z: -110, spread: 80, size: 7, color: params.weather === 'cerah' ? undefined : '#b9c0c8'});
  const ns = nightSky(G, ox, 2131); ns.set(night);
  const rain = weatherFx(G, ox, 0, 'hujan'); rain.set(params.weather === 'hujan');
  const wave = bigWave(300); wave.position.set(ox, -1, 160); wave.visible = false; G.add(wave);
  const fires = []; for (const x of [-12, 0, 14]) { const f = fire(2.4); f.position.set(ox + x, 9, -8); f.visible = false; G.add(f); fires.push(f); }
  const smoke = weatherFx(G, ox, -8, 'asap', {w: 50, d: 20, h: 26}); smoke.set(false);
  const update = (t) => {
    sea.userData.update(t, 1); ships.forEach((s, i) => { s.rotation.z = Math.sin(t * 0.7 + i) * 0.02; });
    if (rain.obj.visible) rain.update(t);
    const tw = since('gelombang', t); wave.visible = params.state === 'tsunami' || tw !== null; if (wave.visible) { const kk = tw === null ? 0.3 : Math.min(1, (t - tw) / 4); wave.position.z = 160 - kk * 110; wave.scale.set(1, 2 + kk * 9, 2 + kk * 3); }
    const fo = params.state === 'api' || since('api', t) !== null; fires.forEach((f) => { f.visible = fo; if (fo) f.userData.update(t); }); smoke.set(fo); if (fo) smoke.update(t);
  };
  const focus = {luas: {p: [ox + 10, 12, 50], l: [ox, 3, 4]}, dermaga: {p: [ox + 4, 3, 10], l: [ox - 2, 1.8, 0]}, kapal: {p: [ox + 2, 5, 8], l: [ox + 4, 5, 28]}, gudang: {p: [ox + 5, 3, 8], l: [ox, 5, -8]}};
  return {focus, update, light: () => skyLight(params.time, params.weather), spots: {default: {x: ox, z: 1.5, y: 0.6, w: 4.5}, dermaga: {x: ox, z: 1.5, y: 0.6, w: 4, run: [-1, 0, 0]}, kapal: {x: ox + 2, z: 12, y: 0.5, w: 3, back: true}}};
}
