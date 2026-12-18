// Dimas's small kos room: kasur, lemari, kipas angin, jendela, helm & jaket ojol on the wall, galon, celengan (tabungan) on the table, door to the corridor.
// events: celengan (piggy bank shakes + coin pop), lampu_mati (room goes dark), ketuk_pintu (door shakes: Bu Ratmi knocking)
import * as THREE from 'three';
import {toon, box, cyl, sign, paintTex} from '../kit.js';
import * as P from '../props.js';
import * as O from '../ojol.js';

export function build(ctx) {
  const {ox, params, G, since} = ctx;
  const night = params.time === 'malam';
  const add = (o, x, y, z, ry = 0) => { o.position.set(ox + x, y, z); o.rotation.y = ry; G.add(o); return o; };
  const wt = paintTex(params.warna === 'hijau' ? '#bfd8b8' : '#e6d3b0', {seed: 2401, stains: 26}); wt.repeat.set(2, 1);
  const room = new THREE.Mesh(new THREE.BoxGeometry(9, 3.4, 8), toon('#ffffff', wt, {side: THREE.BackSide})); room.position.set(ox, 1.7, 0); room.receiveShadow = true; G.add(room);
  const ft = paintTex('#b88a5a', {seed: 2402}); ft.repeat.set(3, 3);
  const fl = new THREE.Mesh(new THREE.BoxGeometry(8.98, 0.08, 7.98), toon('#ffffff', ft)); fl.position.set(ox, 0, 0); fl.receiveShadow = true; G.add(fl);
  // bed (kasur lantai) + pillow + blanket
  add(box(2.2, 0.35, 3.2, '#f2f0e6'), -2.9, 0.2, -1.6); add(box(2.0, 0.08, 2.0, '#4f86b8', {thick: 0.008}), -2.9, 0.42, -1.0); add(box(1.0, 0.22, 0.6, '#ffffff', {thick: 0.008}), -2.9, 0.48, -2.8);
  // wardrobe, table with celengan, chair
  add(box(1.6, 2.4, 0.8, '#8a5a3b'), 3.4, 1.2, -3.4); add(box(0.04, 2.2, 0.02, '#4a3020', {thick: 0.002, edges: false}), 3.4, 1.2, -2.99);
  add(box(1.8, 0.08, 0.9, '#c99a6a', {thick: 0.01}), 1.0, 0.85, -3.3); for (const [x, z] of [[0.2, -3.6], [1.8, -3.6], [0.2, -3.0], [1.8, -3.0]]) add(box(0.07, 0.82, 0.07, '#8a5a3b', {thick: 0.004}), x, 0.42, z);
  const pig = new THREE.Group(); const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), toon('#f08aa8')); body.scale.set(1.3, 1, 1); pig.add(body); pig.add(cyl(0.07, 0.07, 0.1, '#e0708f', {x: 0.28, seg: 10})); pig.children[1].rotation.z = Math.PI / 2;
  for (const x of [-0.12, 0.12]) pig.add(cyl(0.04, 0.04, 0.1, '#e0708f', {x, y: -0.2, seg: 8}));
  add(pig, 1.3, 1.12, -3.3);
  const tab = sign(String(params.tabungan || 'TABUNGAN').slice(0, 18), 1.2, 0.36, {bg: '#fff1b8', w: 520, h: 156, font: 'bold 70px Arial'}); add(tab, 1.0, 1.55, -3.72);
  add(P.lamp('#f2c12e'), 0.4, 0.89, -3.4); add(P.papers(4, 2410), 0.6, 0.9, -3.1);
  // wall: window, helmet + ojol jacket, calendar, poster
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.3), new THREE.MeshBasicMaterial({color: night ? '#22305a' : '#bfe6ff', toneMapped: false})); add(win, -1.0, 2.0, -3.97);
  add(box(1.95, 0.08, 0.08, '#6b4a36', {thick: 0.005}), -1.0, 2.68, -3.95); add(box(0.08, 1.4, 0.08, '#6b4a36', {thick: 0.005}), -1.0, 2.0, -3.95);
  add(box(0.7, 0.9, 0.06, '#2f9e4f', {thick: 0.008}), 4.45, 1.9, -1.2, -Math.PI / 2);
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2), toon('#2f9e4f')); add(helm, 4.3, 1.4, -0.3);
  add(sign('TARGET!', 0.9, 1.1, {bg: '#ffffff', w: 300, h: 360, font: 'bold 70px Arial'}), -3.2, 2.1, -3.96);
  add(sign(String(params.board || 'SEMANGAT DIMAS').slice(0, 20), 2.2, 0.5, {bg: '#c43d32', fg: '#fff4dc', w: 800, h: 180, font: 'bold 80px Arial'}), 2.6, 2.75, -3.96);
  // fan, galon, door
  const fan = new THREE.Group(); fan.add(cyl(0.05, 0.05, 1.1, '#9a9a9a', {y: 0.55, seg: 8}), cyl(0.22, 0.25, 0.08, '#9a9a9a', {y: 0.04, seg: 12}));
  const blades = new THREE.Group(); for (let i = 0; i < 3; i++) { const b = box(0.08, 0.36, 0.02, '#4f86b8', {thick: 0.003}); b.position.y = 0.18; const pv = new THREE.Group(); pv.add(b); pv.rotation.z = i * 2.09; blades.add(pv); }
  blades.position.set(0, 1.15, 0.1); fan.add(blades); add(fan, -3.8, 0.04, 1.0);
  add(cyl(0.2, 0.2, 0.5, '#8fd3ff', {seg: 12, thick: 0.004}), -3.9, 0.9, -3.4); add(box(0.5, 0.65, 0.5, '#e8e4dc'), -3.9, 0.33, -3.4);
  const door = box(1.0, 2.2, 0.08, '#8a5a3b'); add(door, 4.46, 1.1, 2.0, -Math.PI / 2);
  add(sign('KOS BU RATMI', 1.4, 0.3, {bg: '#fff4dc', w: 520, h: 112, font: 'bold 64px Arial'}), 4.4, 2.45, 2.0, -Math.PI / 2);
  // lived-in clutter: clothesline with towel + shirts, rice cooker rack, instant-noodle boxes, shoe rack + sandals, bucket, food bag, clock, calendar, tikar, charger
  add(box(0.02, 0.02, 3.2, '#d9d4c8', {thick: 0, edges: false}), -4.35, 2.55, -1.4); for (let i = 0; i < 4; i++) add(box(0.04, 0.6 - (i % 2) * 0.15, 0.55, ['#e0533d', '#f2f0e6', '#2f6db3', '#f2c12e'][i], {thick: 0.003}), -4.33, 2.22 + (i % 2) * 0.07, -2.6 + i * 0.75);
  add(box(0.9, 1.2, 0.45, '#6b4a36', {thick: 0.006}), 2.4, 0.6, -3.55); add(box(0.9, 0.04, 0.45, '#8a5a3b', {thick: 0.002}), 2.4, 0.62, -3.55);
  add(cyl(0.2, 0.2, 0.3, '#f6f2e6', {seg: 14, thick: 0.004}), 2.2, 1.36, -3.55); add(cyl(0.21, 0.21, 0.05, '#c43d32', {seg: 14, thick: 0.003}), 2.2, 1.53, -3.55); add(cyl(0.08, 0.08, 0.3, '#2f9e4f', {seg: 10, thick: 0.003}), 2.65, 1.36, -3.55);
  for (let i = 0; i < 3; i++) add(box(0.5, 0.32, 0.35, '#c4793d', {thick: 0.004}), -2.0 + (i % 2) * 0.1, 0.2 + i * 0.32, -3.55); add(sign('MIE', 0.4, 0.18, {bg: '#f2c12e', fg: '#c43d32', w: 200, h: 90, font: 'bold 64px Arial', border: false}), -2.0, 0.85, -3.36);
  add(box(1.2, 0.5, 0.35, '#8a5a3b', {thick: 0.004}), 3.9, 0.25, 0.9, -Math.PI / 2); for (let i = 0; i < 3; i++) add(box(0.26, 0.04, 0.12, ['#2f6db3', '#c43d32', '#2b2b2e'][i], {thick: 0.002, edges: false}), 3.75, 0.53, 0.5 + i * 0.35);
  add(cyl(0.22, 0.17, 0.32, '#2f6db3', {seg: 12, thick: 0.004}), 3.8, 0.2, 3.2); add(cyl(0.08, 0.08, 0.2, '#f2c12e', {seg: 8, thick: 0.003}), 3.9, 0.45, 3.2);
  const fb = O.foodBag('DIMAS'); fb.position.set(ox + 2.9, 0.25, -1.9); G.add(fb);
  const clk = cyl(0.25, 0.25, 0.05, '#f6f2e6', {seg: 18, thick: 0.004}); clk.rotation.x = Math.PI / 2; add(clk, 0.4, 2.85, -3.95);
  add(sign('DES 2026', 0.6, 0.8, {bg: '#ffffff', fg: '#c43d32', w: 220, h: 300, font: 'bold 50px Arial'}), -0.1, 2.0, -3.96);
  add(box(2.4, 0.02, 1.6, '#c9a46a', {thick: 0, edges: false}), -0.6, 0.05, 0.2);
  add(box(0.5, 0.1, 0.4, '#5f7f9f', {thick: 0.004}), -2.4, 0.42, -0.3); add(box(0.45, 0.08, 0.36, '#d98b6a', {thick: 0.004}), -2.4, 0.51, -0.3);   // folded clothes on the bed
  const ph = O.selfiePhone(); ph.rotation.x = -Math.PI / 2; add(ph, -1.6, 0.06, -3.6); add(box(0.04, 0.02, 0.6, '#2b2b2e', {thick: 0, edges: false}), -1.6, 0.05, -3.8);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshBasicMaterial({color: '#fff1c0', toneMapped: false})); add(bulb, 0, 3.25, 0);
  const update = (t) => {
    blades.rotation.z = t * 14;
    const cg = since('celengan', t); pig.rotation.z = cg !== null && t - cg < 0.8 ? Math.sin((t - cg) * 30) * 0.2 : 0;
    const kt = since('ketuk_pintu', t); door.rotation.y = -Math.PI / 2 + (kt !== null && t - kt < 1.2 ? Math.sin((t - kt) * 35) * 0.03 : 0);
    bulb.visible = since('lampu_mati', t) === null;
  };
  const focus = {
    kamar: {p: [ox + 1.2, 1.9, 3.6], l: [ox - 0.4, 1.2, -2.2]},
    luas: {p: [ox + 1.2, 1.9, 3.6], l: [ox - 0.4, 1.2, -2.2]},
    orang: {p: [ox + 0.3, 1.75, 2.6], l: [ox + 0.2, 1.45, -1.0]},
    celengan: {p: [ox + 0.5, 1.6, 0.4], l: [ox + 0.6, 1.2, -3.3]},
    kasur: {p: [ox - 1.4, 1.6, 1.6], l: [ox - 2.8, 0.7, -1.6]},
    pintu: {p: [ox + 1.0, 1.7, 2.4], l: [ox + 4.4, 1.3, 2.0]},
  };
  return {focus, update, light: () => (night ? 'ruang_malam' : 'ruang'),
    spots: {default: {x: ox + 0.3, z: -1.0, y: 0.05, w: 2, dimas: {x: ox - 0.3, z: -0.6}}, orang: {x: ox + 0.6, z: -1.0, y: 0.05, w: 2, dimas: {x: ox - 0.3, z: -0.4}}, kamar: {x: ox + 0.6, z: -1.0, y: 0.05, w: 2, dimas: {x: ox - 0.3, z: -0.6}},
      luas: {x: ox + 0.6, z: -1.0, y: 0.05, w: 2, dimas: {x: ox - 0.3, z: -0.6}}, celengan: {x: ox + 2.0, z: -2.3, y: 0.05, w: 1, dimas: {x: ox - 0.5, z: -2.6}}, kasur: {x: ox - 1.2, z: -0.4, y: 0.05, w: 1.5, dimas: {x: ox - 2.4, z: -0.2}}, pintu: {x: ox + 3.6, z: 2.0, y: 0.05, w: 1.2, dimas: {x: ox + 2.6, z: 1.6}}}};
}
