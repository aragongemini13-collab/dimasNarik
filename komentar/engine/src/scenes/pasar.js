// Traditional wet market alley: tarp roofs, stalls of vegetables / fish / meat / spices, hanging scales, crates,
// puddles, motorbikes squeezing through, sellers calling out. events: ditawar (price card pops), becek (splash), ramai (crowd sways)
import * as THREE from 'three';
import {toon, box, cyl, sign, paintTex, ground, rng} from '../kit.js';
import * as P from '../props.js';
import * as O from '../ojol.js';
import {skyLight} from './common.js';
import {atmos, lightWeather, kabel} from './atmos.js';

export function build(ctx) {
  const {ox, params, G, since, addChar} = ctx;
  const add = (o, x, y, z, ry = 0) => { o.position.set(ox + x, y, z); o.rotation.y = ry; G.add(o); return o; };
  const r = rng(3301);
  G.add(ground(120, 80, '#7d786c', {x: ox, z: -10, seed: 3302, repeat: 10}));
  for (let i = 0; i < 5; i++) { const pud = new THREE.Mesh(new THREE.CircleGeometry(0.5 + r() * 0.5, 16), new THREE.MeshBasicMaterial({color: '#8fa9b8', transparent: true, opacity: 0.6})); pud.rotation.x = -Math.PI / 2; add(pud, -8 + i * 4 + r(), 0.02, 1 + r() * 2); }
  const tarps = ['#2f6db3', '#c43d32', '#e6c45a', '#4f8a4a', '#e0533d', '#7a4f73'];
  const goods = [['SAYUR', ['#4f8a4a', '#6aa84f', '#e0533d', '#f08a5d']], ['IKAN', ['#9fc0d4', '#c9c9c9', '#7d8a8f']], ['DAGING', ['#c4574a', '#d98b6a']], ['BUMBU', ['#c4793d', '#e6c45a', '#a8433a']], ['BUAH', ['#f2c12e', '#e0533d', '#6aa84f', '#f08a5d']], ['TELUR', ['#f2e6cc', '#e6d39a']]];
  for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
    const x = -15 + i * 6, z = side < 0 ? -3.2 : 5.0, ry = side < 0 ? 0 : Math.PI, gi = (i + (side > 0 ? 3 : 0)) % 6;
    const st = new THREE.Group();
    st.add(box(4.6, 0.9, 1.6, '#8a5a3b', {y: 0.45, thick: 0.01}), box(4.8, 0.08, 1.8, '#c99a6a', {y: 0.92, thick: 0.006}));
    const tarp = box(5.4, 0.08, 3.2, tarps[(i + (side > 0 ? 2 : 0)) % 6], {y: 2.8, z: 0.6, thick: 0.006}); tarp.rotation.x = 0.18; st.add(tarp);
    for (const px of [-2.3, 2.3]) st.add(box(0.08, 2.8, 0.08, '#6b4a36', {x: px, y: 1.4, z: 1.6, thick: 0.003}));
    const cols = goods[gi][1]; for (let k = 0; k < 10; k++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.14 + r() * 0.08, 8, 6), toon(cols[k % cols.length])); m.position.set(-1.9 + (k % 5) * 0.95, 1.05 + Math.floor(k / 5) * 0.12, -0.3 + Math.floor(k / 5) * 0.4); m.scale.y = 0.8; st.add(m); }
    const lab = sign(goods[gi][0], 1.4, 0.4, {bg: '#fff4dc', w: 400, h: 110, font: 'bold 80px Arial'}); lab.position.set(0, 2.25, 1.62); st.add(lab);
    st.add(cyl(0.18, 0.18, 0.05, '#c9c9c9', {x: 1.6, y: 1.9, z: 1.2, seg: 12, thick: 0.003}));   // hanging scale pan
    st.position.set(ox + x, 0, z); st.rotation.y = ry; G.add(st);
    addChar({palette: ['kaos', 'hijau', 'batik', 'gamis', 'red', 'mustard'][gi], hijab: gi % 2 ? ['#c4793d', '#7a4f73', '#2f5d62'][gi % 3] : undefined, hat: gi % 2 ? 'none' : 'cap', mustache: gi === 2, seed: 3310 + i + (side > 0 ? 10 : 0)}, ox + x + 0.6, 0.05, z + (side < 0 ? -1.1 : 1.1));
  }
  for (let i = 0; i < 6; i++) add(box(0.6, 0.4, 0.45, '#c9a26b', {thick: 0.006}), -12 + i * 5 + r(), 0.2, 3.4 + r() * 0.3);
  add(sign(String(params.nama || 'PASAR SENEN').slice(0, 18).toUpperCase(), 6, 0.9, {bg: '#2f9e4f', fg: '#fff6dc', w: 1100, h: 170, font: 'bold 110px Arial'}), 0, 4.4, -6);
  add(P.motor('#c43d32'), 10.5, 0.05, -1.0, 0.4);
  const buyers = []; for (let i = 0; i < 12; i++) { const c = addChar({palette: ['gamis', 'pink', 'kaos', 'teal', 'gamisBlue', 'batik', 'red', 'hijau'][i % 8], hijab: i % 2 === 0 ? ['#d77a9c', '#c4793d', '#f2e6cc', '#2f5d62'][i % 4] : undefined, gamis: i % 4 === 0, seed: 3330 + i}, ox - 5.5 + i * 1.6 + r() * 0.6, 0.05, -1.6 + ((i * 7) % 4) * 0.75 + r() * 0.3); c.scale.setScalar(0.92); if (i % 3 === 0) O.dress(c, {kresek: 1 + (i % 2)}); buyers.push(c); }
  kabel(G, ox, -10, 10, 1.2, 4.2);
  const AT = atmos(G, ox, params.weather || 'cerah', {w: 40, d: 30, cz: 2, floodY: 0.2, floodW: 120, floodD: 14, since});
  const splash = []; for (let i = 0; i < 10; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), new THREE.MeshBasicMaterial({color: '#8fa9b8'})); d.visible = false; G.add(d); splash.push(d); }
  const update = (t) => {
    AT.update(t);
    const rm = since('ramai', t); buyers.forEach((c, i) => { c.position.x += rm !== null ? Math.sin(t * 2 + i) * 0.004 : 0; });
    const b = since('becek', t); splash.forEach((d, i) => { const u = b !== null ? (t - b) / 0.7 : 2; d.visible = u >= 0 && u < 1; if (d.visible) d.position.set(ox + Math.cos(i * 0.63) * u * 0.8, 0.1 + Math.sin(u * Math.PI) * 0.5, 1.6 + Math.sin(i * 0.63) * u * 0.6); });
  };
  const focus = {
    luas: {p: [ox + 2, 3.2, 12], l: [ox, 1.6, 0]},
    lorong: {p: [ox - 8, 2.0, 0.9], l: [ox + 4, 1.3, 0.9]},
    lapak: {p: [ox + 0.8, 1.9, 2.9], l: [ox + 0.4, 1.3, -3.0]},
    orang: {p: [ox + 0.3, 1.8, 3.4], l: [ox + 0.1, 1.5, -0.6]},
    motor: {p: [ox + 3.4, 1.7, 3.4], l: [ox + 6.0, 1.2, 0.6]},
  };
  return {focus, update, light: () => skyLight(params.time, lightWeather(params.weather || 'cerah')),
    spots: {default: {x: ox + 0.4, z: 0.4, y: 0.05, w: 2.6, dimas: {x: ox - 0.5, z: 0.8}}, orang: {x: ox + 0.4, z: 0.4, y: 0.05, w: 2.6, dimas: {x: ox - 0.5, z: 0.9}}, lapak: {x: ox + 0.6, z: -1.6, y: 0.05, w: 2.4, dimas: {x: ox - 0.4, z: -1.2}},
      lorong: {x: ox, z: 1.6, y: 0.05, w: 3, run: [1, 0, 0], dimas: {x: ox - 1, z: 1.6}}, motor: {x: ox + 6, z: 0.8, y: 0.05, w: 2, run: [1, 0, 0], dimas: {x: ox + 5.4, z: 0.6}}, luas: {x: ox + 0.4, z: 0.6, y: 0.05, w: 3, dimas: {x: ox - 0.5, z: 1.0}}}};
}
