// Tropical forest with a river. States: normal / kebakaran / asap / longsor / banjir
import * as THREE from 'three';
import {toon, box, ink, ground, rng} from '../kit.js';
import {palm, hut} from '../helpers.js';
import * as P from '../props.js';
import {nightSky, clouds, weatherFx, skyLight, waterPlane, fire} from './common.js';

export function build(ctx) {
  const {ox, params, G, since} = ctx;
  const night = params.time === 'malam';
  G.add(ground(220, 180, '#4f7a3f', {x: ox, z: -40, seed: 1601, repeat: 14}));
  const river = waterPlane(220, 7, '#4f8fa8', 0.9); river.position.set(ox, 0.02, 6); G.add(river);
  for (const s of [-1, 1]) G.add(box(220, 0.3, 1.2, '#8a6a46', {x: ox, y: 0.05, z: 6 + s * 4, thick: 0.004}));
  const r = rng(1602); const trees = [];
  for (let i = 0; i < 70; i++) { const x = (r() - 0.5) * 120, z = -4 - r() * 70; if (Math.abs(x) < 2.5 && z > -14) continue; const t = r() < 0.35 ? palm(5 + r() * 3, 1610 + i) : P.tree(1.4 + r() * 1.2, 1610 + i); t.position.set(ox + x, 0, z); G.add(t); trees.push(t); }
  for (let i = 0; i < 20; i++) { const t = P.tree(1.2 + r(), 1700 + i); t.position.set(ox + (r() - 0.5) * 120, 0, 12 + r() * 20); G.add(t); }
  for (let i = 0; i < 30; i++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7 + r() * 0.6, 0), toon(['#3f6a32', '#5a8a45'][i % 2], null, {flatShading: true})); b.position.set(ox + (r() - 0.5) * 60, 0.4, -2 - r() * 20); G.add(b); }
  const hill = new THREE.Mesh(new THREE.CylinderGeometry(8, 40, 22, 30), toon('#4a7a3c', null, {flatShading: true})); hill.position.set(ox - 10, 11, -60); G.add(hill);
  const camp = hut(1601, true); camp.position.set(ox + 6, 0, -6); G.add(camp);
  clouds(G, ox, 5, 1620, {y: 34, z: -110, spread: 70, size: 7});
  const ns = nightSky(G, ox, 1621); ns.set(night);
  const smoke = weatherFx(G, ox, -20, 'asap', {w: 100, d: 70, h: 30}); smoke.set(false);
  const embers = weatherFx(G, ox, -20, 'bara', {w: 60, d: 40, h: 20}); embers.set(false);
  const fires = []; for (let i = 0; i < 14; i++) { const f = fire(1.6 + r() * 1.4); f.position.set(ox + (r() - 0.5) * 70, 0, -10 - r() * 40); f.visible = false; G.add(f); fires.push(f); }
  const mud = new THREE.Mesh(new THREE.BoxGeometry(18, 1.2, 30), toon('#7a5a3a')); mud.position.set(ox - 10, -3, -40); mud.rotation.x = 0.35; mud.visible = false; G.add(mud);
  const flood = waterPlane(220, 120, '#7a7f6a', 0.88); flood.position.set(ox, -1, -20); G.add(flood);
  const update = (t) => {
    const fOn = params.state === 'kebakaran' || since('api', t) !== null; fires.forEach((f, i) => { f.visible = fOn; if (fOn) f.userData.update(t); }); embers.set(fOn); if (fOn) embers.update(t);
    smoke.set(fOn || params.state === 'asap'); if (smoke.obj.visible) smoke.update(t);
    const tl = since('longsor', t); mud.visible = params.state === 'longsor' || tl !== null; if (mud.visible) { const kk = tl === null ? 1 : ctx.ease(t, tl, tl + 3); mud.position.set(ox - 10, 2 - kk * 1.5, -46 + kk * 26); }
    const tf = since('banjir', t); const fl = params.state === 'banjir' || tf !== null; flood.visible = fl; if (fl) flood.position.y = -0.3 + (tf === null ? 1 : Math.min(1, (t - tf) / 3)) * 1.2;
  };
  const focus = {luas: {p: [ox + 6, 10, 26], l: [ox, 3, -14]}, pohon: {p: [ox + 3, 2.6, 4], l: [ox, 2.6, -8]}, sungai: {p: [ox - 6, 3, 14], l: [ox + 4, 0.5, 6]}};
  return {focus, update, light: () => (night ? (since('api', 1e9) !== null || params.state === 'kebakaran' ? {preset: 'malam', pt: {c: '#ff8a3a', i: 30, pos: [ox, 6, -20], d: 80}} : 'malam') : params.state === 'asap' ? 'mendung' : skyLight(params.time)),
    spots: {default: {x: ox, z: -1.5, y: 0.05, w: 4}, sungai: {x: ox, z: 1.0, y: 0.05, w: 4}, pohon: {x: ox, z: -2.5, y: 0.05, w: 3.5, run: [1, 0, 0]}}};
}
