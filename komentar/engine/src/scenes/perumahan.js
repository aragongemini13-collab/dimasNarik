// Gated housing cluster: portal boom gate, security post, neat two-storey houses with gardens, palm trees,
// a big SUV, "TAMU WAJIB LAPOR" sign. events: portal_buka (boom lifts), anjing (dog barks/jumps), lampu_taman (garden lights)
import * as THREE from 'three';
import {toon, box, cyl, sign, paintTex, ground, rng} from '../kit.js';
import * as P from '../props.js';
import {skyLight, clouds, nightSky} from './common.js';
import {atmos, lightWeather, cat} from './atmos.js';

export function build(ctx) {
  const {ox, params, G, since, addChar} = ctx;
  const night = params.time === 'malam';
  const add = (o, x, y, z, ry = 0) => { o.position.set(ox + x, y, z); o.rotation.y = ry; G.add(o); return o; };
  const r = rng(3401);
  G.add(ground(160, 120, '#7fae6a', {x: ox, z: -20, seed: 3402, repeat: 12}));
  const asph = paintTex('#5a5c62', {seed: 3403}); asph.repeat.set(12, 1);
  const road = new THREE.Mesh(new THREE.BoxGeometry(120, 0.1, 6), toon('#ffffff', asph)); road.position.set(ox, 0, 6); road.receiveShadow = true; G.add(road);
  add(box(120, 0.18, 1.6, '#d9d4c6', {thick: 0.004, edges: false}), 0, 0.09, 2.4);
  // gate: pillars, cluster name, boom, security post
  for (const x of [-1.4, 4.6]) add(box(0.8, 3.2, 0.8, '#c9b79a', {thick: 0.01}), x, 1.6, 3.0);
  add(box(6.8, 0.6, 0.6, '#8a5a3b', {thick: 0.01}), 1.6, 3.4, 3.0);
  add(sign(String(params.nama || 'GRAND PERMATA RESIDENCE').slice(0, 24).toUpperCase(), 5.6, 0.45, {bg: '#2b2b2e', fg: '#e6c45a', w: 1200, h: 100, font: 'bold 66px Arial', border: false}), 1.6, 3.4, 3.32);
  const boom = new THREE.Group(); boom.add(box(4.6, 0.12, 0.12, '#e0533d', {x: 2.3, thick: 0.004})); for (let i = 0; i < 4; i++) boom.add(box(0.5, 0.13, 0.13, '#f2f0e6', {x: 0.6 + i * 1.15, thick: 0.002, edges: false}));
  add(boom, -0.9, 1.0, 4.2); add(box(0.4, 1.0, 0.4, '#2b2b2e', {thick: 0.006}), -1.0, 0.5, 4.2);
  add(box(2.0, 2.6, 2.0, '#f2f0e6', {thick: 0.01}), -3.4, 1.3, 3.4); add(box(2.3, 0.2, 2.3, '#2f5d9e', {thick: 0.006}), -3.4, 2.7, 3.4); add(box(1.2, 0.8, 0.05, '#bfe3f2', {thick: 0.003}), -3.4, 1.6, 4.42);
  add(sign('POS SATPAM', 1.6, 0.35, {bg: '#2f5d9e', fg: '#fff6dc', w: 500, h: 110, font: 'bold 70px Arial'}), -3.4, 2.35, 4.43);
  add(sign('TAMU WAJIB LAPOR', 1.8, 0.5, {bg: '#f2c12e', w: 520, h: 140, font: 'bold 62px Arial'}), 6.2, 1.4, 3.2);
  addChar({palette: 'navy', hat: 'cap', mustache: true, seed: 3410}, ox - 2.2, 0.05, 4.4);   // satpam
  // houses behind the gate
  const hc = ['#f2f0e6', '#e6dcc4', '#d8e4ea', '#efe1d1'];
  for (let i = -3; i <= 3; i++) {
    const x = i * 7.5, hh = new THREE.Group();
    hh.add(box(6, 5.2, 5, hc[(i + 3) % 4], {y: 2.6, thick: 0.015}), box(6.6, 0.25, 5.6, '#4a4c52', {y: 5.3, thick: 0.006}));
    for (const fy of [1.4, 3.8]) for (const fx of [-1.6, 1.6]) hh.add(box(1.4, 1.2, 0.05, '#2f4f6b', {x: fx, y: fy, z: 2.52, thick: 0.004}));
    hh.add(box(1.2, 2.2, 0.06, '#6b4a36', {y: 1.1, z: 2.53, thick: 0.004}), box(6.2, 0.9, 0.12, '#2b2b2e', {y: 0.45, z: 4.2, thick: 0.003}));
    hh.position.set(ox + x, 0, -6); G.add(hh);
    add(P.tree(0.9, 3420 + i), x + 2.6, 0.05, -2.6);
  }
  for (let i = 0; i < 6; i++) { const palm = new THREE.Group(); palm.add(cyl(0.12, 0.16, 4.2, '#9a7a56', {y: 2.1, seg: 8, thick: 0.004})); for (let k = 0; k < 6; k++) { const f = box(1.8, 0.05, 0.35, '#4f8a4a', {thick: 0.003}); f.position.set(Math.cos(k) * 0.7, 4.2, Math.sin(k) * 0.7); f.rotation.y = -k; f.rotation.z = -0.4; palm.add(f); } add(palm, -16 + i * 6.4, 0, 1.4); }
  add(P.car('#2b2b2e', {seed: 3430}), 9, 0.05, -1.6, 0.2);
  const dog = new THREE.Group(); dog.add(box(0.6, 0.3, 0.25, '#c4793d', {y: 0.35, thick: 0.004}), box(0.25, 0.25, 0.22, '#c4793d', {x: 0.35, y: 0.55, thick: 0.004})); for (const lx of [-0.2, 0.2]) dog.add(box(0.06, 0.25, 0.06, '#c4793d', {x: lx, y: 0.12, thick: 0.002}));
  add(dog, 3.2, 0, 1.6); const kucing = cat('#2b2b2e'); add(kucing, -6, 0.05, 2.0);
  const lamps = []; for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({color: '#fff1c0', toneMapped: false})); add(cyl(0.04, 0.04, 0.6, '#2b2b2e', {seg: 6, thick: 0.002}), -12 + i * 4.8, 0.3, 1.8); add(l, -12 + i * 4.8, 0.66, 1.8); lamps.push(l); }
  clouds(G, ox, 4, 3440, {y: 40, z: -120, spread: 60, size: 7}); const ns = nightSky(G, ox, 3441); ns.set(night);
  const AT = atmos(G, ox, params.weather || 'cerah', {w: 40, d: 30, cz: 2, floodY: 0.2, floodW: 120, floodD: 14, since});
  const update = (t) => {
    AT.update(t);
    const pb = since('portal_buka', t); boom.rotation.z = pb !== null ? Math.min(1, (t - pb) / 0.8) * 1.35 : 0;
    const an = since('anjing', t); dog.position.y = an !== null && t - an < 2 ? Math.abs(Math.sin((t - an) * 9)) * 0.18 : 0;
    const lt = night || since('lampu_taman', t) !== null; lamps.forEach((l) => { l.visible = lt; });
    kucing.userData.tail.rotation.z = 0.6 + Math.sin(t * 3) * 0.3;
  };
  const focus = {
    luas: {p: [ox + 3, 3.2, 12.5], l: [ox, 2.0, -1]},
    gerbang: {p: [ox + 0.4, 1.9, 9.0], l: [ox + 0.6, 1.6, 3.4]},
    pos: {p: [ox - 1.0, 1.8, 7.6], l: [ox - 2.8, 1.5, 4.0]},
    orang: {p: [ox + 0.3, 1.8, 8.6], l: [ox + 0.1, 1.5, 4.8]},
    jalan: {p: [ox - 0.2, 1.95, 11.5], l: [ox + 0.2, 1.3, 6.0]},
    motor: {p: [ox - 0.1, 1.65, 10.4], l: [ox + 0.15, 1.35, 6.0]},
  };
  return {focus, update, light: () => (night ? {preset: 'malam', pt: {c: '#ffd9a0', i: 8, pos: [ox - 3, 2.6, 4.5], d: 14}} : skyLight(params.time, lightWeather(params.weather || 'cerah'))),
    spots: {default: {x: ox + 0.6, z: 4.9, y: 0.05, w: 2.6, dimas: {x: ox - 0.3, z: 5.2}}, orang: {x: ox + 0.6, z: 4.9, y: 0.05, w: 2.6, dimas: {x: ox - 0.3, z: 5.3}}, gerbang: {x: ox + 1.0, z: 4.9, y: 0.05, w: 2.4, dimas: {x: ox + 0.1, z: 5.3}},
      pos: {x: ox - 2.2, z: 4.9, y: 0.05, w: 2, dimas: {x: ox - 1.2, z: 5.3}}, jalan: {x: ox + 1.5, z: 6.0, y: 0.05, w: 4, run: [1, 0, 0], dimas: {x: ox + 1.5, z: 6.0}}, motor: {x: ox + 1.5, z: 6.0, y: 0.05, w: 4, run: [1, 0, 0], dimas: {x: ox + 1.5, z: 6.0}}, luas: {x: ox + 0.6, z: 4.9, y: 0.05, w: 3, dimas: {x: ox - 0.3, z: 5.2}}}};
}
