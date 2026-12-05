// Shopping-mall lobby + drop-off: glossy floor, shop fronts, escalator, big sale banner, security post at the
// drop-off lane where ojol wait. events: diskon (sale banner flashes), hujan (rain outside the glass)
import * as THREE from 'three';
import {toon, box, cyl, sign, paintTex, rng} from '../kit.js';
import * as P from '../props.js';

export function build(ctx) {
  const {ox, params, G, since, addChar} = ctx;
  const add = (o, x, y, z, ry = 0) => { o.position.set(ox + x, y, z); o.rotation.y = ry; G.add(o); return o; };
  const r = rng(3201);
  const tile = paintTex('#efe8dc', {seed: 3202, stains: 2, scratches: 1, stripes: 0}); tile.repeat.set(14, 6);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(60, 0.1, 30), toon('#ffffff', tile)); floor.position.set(ox, 0, -2); floor.receiveShadow = true; G.add(floor);
  add(box(60, 9, 0.4, '#f6f2ea', {thick: 0.01}), 0, 4.5, -10); add(box(60, 0.4, 30, '#f2ede2', {thick: 0.004, edges: false}), 0, 9, -2);
  // two floors of shop fronts
  const shops = [['FASHION', '#d77a9c'], ['GADGET', '#2f6db3'], ['KOPI', '#7a4f73'], ['SEPATU', '#e0533d'], ['BOBA', '#4f8a4a'], ['RESTO', '#c4793d']];
  for (let i = 0; i < 6; i++) for (const fl of [0, 1]) {
    const x = -15 + i * 6, y = fl * 4.4;
    add(box(5.6, 3.4, 0.2, '#bfe3f2', {thick: 0.006}), x, y + 1.8, -9.6);
    add(sign(shops[(i + fl * 3) % 6][0], 3.6, 0.6, {bg: shops[(i + fl * 3) % 6][1], fg: '#fff6dc', w: 700, h: 120, font: 'bold 84px Arial', border: false}), x, y + 3.75, -9.5);
    for (let k = 0; k < 3; k++) add(box(0.5, 1.2, 0.3, ['#e6c45a', '#d98b6a', '#9fc0d4'][(i + k) % 3], {thick: 0.004}), x - 1.6 + k * 1.6, y + 0.7, -9.3);
  }
  add(box(60, 0.3, 2.4, '#e6e0d2', {thick: 0.008}), 0, 4.3, -8.6); add(box(60, 0.9, 0.08, '#bfe3f2', {thick: 0.003}), 0, 4.9, -7.4);
  // escalator
  const esc = new THREE.Group(); const ramp = box(1.6, 0.3, 7.2, '#9a9a9a', {thick: 0.008}); ramp.rotation.x = -0.6; ramp.position.set(0, 2.2, 0); esc.add(ramp);
  for (const x of [-0.85, 0.85]) { const rail = box(0.12, 0.9, 7.4, '#2b2b2e', {thick: 0.004}); rail.rotation.x = -0.6; rail.position.set(x, 2.8, 0); esc.add(rail); }
  add(esc, 9, 0, -5.2);
  // sale banner hanging from the ceiling
  const banner = add(sign(String(params.promo || 'DISKON 70%').slice(0, 14).toUpperCase(), 6, 1.6, {bg: '#e0533d', fg: '#fff6dc', w: 1000, h: 270, font: 'bold 170px Arial'}), -3, 6.8, -4);
  // lobby: planters, info desk, security, benches, glass doors to the drop-off
  for (const x of [-7, 6]) { add(cyl(0.6, 0.5, 0.8, '#c9b79a', {seg: 14, thick: 0.006}), x, 0.4, 2.4); add(P.tree(0.8, 3210 + x), x, 0.8, 2.4); }
  add(box(2.6, 1.1, 0.9, '#2f5d9e', {thick: 0.01}), -2.5, 0.55, -3.5); add(sign('INFORMASI', 2.0, 0.4, {bg: '#fff6dc', w: 500, h: 100, font: 'bold 70px Arial'}), -2.5, 1.35, -3.04);
  add(P.bench(), 2.2, 0.05, 1.2);
  addChar({palette: 'navy', hat: 'cap', mustache: true, seed: 3220}, ox + 4.4, 0.05, 3.6);   // satpam at the door
  addChar({palette: 'clerk', hijab: '#2f5d62', seed: 3221}, ox - 2.5, 0.05, -4.3);   // info desk staff
  for (let i = 0; i < 7; i++) { const c = addChar({palette: ['pink', 'teal', 'kaos', 'red', 'clerk', 'mustard', 'navy'][i], hijab: i % 3 === 0 ? '#e88fb0' : undefined, sunglasses: i === 4, seed: 3230 + i}, ox - 12 + i * 3.6 + r() * 0.8, 0.05, -6 + r() * 2.5); c.scale.setScalar(0.9); }
  // glass front + drop-off lane with waiting ojol
  add(box(60, 0.12, 4, '#4a4c52', {thick: 0.004, edges: false}), 0, 0.06, 7.5);
  for (let i = 0; i < 3; i++) { add(P.scooter(['#2f9e4f', '#2f9e4f', '#2b2b2e'][i]), -9 + i * 1.6, 0.1, 7.6, 0); const c = addChar({palette: 'ojol', hat: 'helm', seed: 3240 + i}, ox - 8.8 + i * 1.6, 0.1, 8.1); c.scale.setScalar(0.92); }
  add(sign('DROP OFF / PICK UP', 3.2, 0.5, {bg: '#2f9e4f', fg: '#fff6dc', w: 800, h: 120, font: 'bold 70px Arial'}), -6.5, 2.6, 6.0);
  const rain = []; for (let i = 0; i < 60; i++) { const d = box(0.02, 0.5, 0.02, '#a9c8e6', {thick: 0, edges: false}); d.visible = false; add(d, -20 + r() * 40, 0, 6 + r() * 4); rain.push(d); }
  const update = (t) => {
    const d = since('diskon', t); banner.scale.setScalar(d !== null && t - d < 1.2 ? 1 + Math.abs(Math.sin((t - d) * 10)) * 0.08 : 1);
    const h = since('hujan', t) !== null || params.weather === 'hujan';
    rain.forEach((q, i) => { q.visible = h; q.position.y = 6 - ((t * 9 + i * 0.37) % 6); });
  };
  const focus = {
    luas: {p: [ox + 2, 3.6, 12], l: [ox, 2.4, -4]},
    lobi: {p: [ox + 1, 1.9, 6.8], l: [ox, 1.5, 0]},
    orang: {p: [ox + 0.3, 1.8, 5.6], l: [ox + 0.1, 1.5, 1.6]},
    toko: {p: [ox - 3, 2.2, 1.5], l: [ox - 3, 2.0, -9.5]},
    eskalator: {p: [ox + 5.5, 2.4, 3.5], l: [ox + 9, 2.4, -5]},
    dropoff: {p: [ox - 4.5, 1.8, 13], l: [ox - 7, 1.2, 7.8]},
  };
  return {focus, update, light: () => 'kantor_pelayanan',
    spots: {default: {x: ox + 0.4, z: 1.6, y: 0.05, w: 2.8, dimas: {x: ox - 0.5, z: 2.0}}, orang: {x: ox + 0.4, z: 1.6, y: 0.05, w: 2.8, dimas: {x: ox - 0.5, z: 2.1}}, lobi: {x: ox + 0.4, z: 1.4, y: 0.05, w: 3, dimas: {x: ox - 0.5, z: 1.8}},
      toko: {x: ox - 2.5, z: -6.5, y: 0.05, w: 3, dimas: {x: ox - 3.4, z: -6.2}}, eskalator: {x: ox + 7.5, z: -1.5, y: 0.05, w: 2, dimas: {x: ox + 6.6, z: -1.2}}, dropoff: {x: ox - 6, z: 8.6, y: 0.1, w: 2.4, run: [1, 0, 0], dimas: {x: ox - 6.5, z: 8.6}}, luas: {x: ox + 0.4, z: 1.6, y: 0.05, w: 3, dimas: {x: ox - 0.5, z: 2.0}}}};
}
