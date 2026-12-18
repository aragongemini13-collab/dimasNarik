// Jakarta street for the ojol serial: road with traffic (angkot, mobil, bus, motor), sidewalk with shops (minimarket, warteg, apotek, stasiun...),
// optional Jakarta icon (Monas far away, elevated KRL, JPO), macet, kampung or kota surroundings.
// events: klakson (traffic jolts), hujan (rain starts), krl_lewat (train passes), lampu_merah (traffic light turns red)
import * as THREE from 'three';
import {toon, box, cyl, sign, paintTex, ground, lampPost, rng} from '../kit.js';
import * as P from '../props.js';
import * as O from '../ojol.js';
import {nightSky, clouds, skyLight} from './common.js';
import {atmos, lightWeather, cat, jemuran, kabel, steam, walkers} from './atmos.js';

const SHOPS = {minimarket: ['MINIMARKET 24 JAM', '#2f6db3', '#c43d32'], warteg: ['WARTEG BAHARI', '#4f8a4a', '#f2c12e'], pasar: ['PASAR', '#c4793d', '#fff4dc'], stasiun: ['STASIUN', '#c43d32', '#fff4dc'],
  halte: ['HALTE', '#2f6db3', '#fff4dc'], spbu: ['SPBU', '#c43d32', '#fff4dc'], bengkel: ['BENGKEL MOTOR', '#2b2b2e', '#f2c12e'], apotek: ['APOTEK', '#2f9e4f', '#fff4dc'], klinik: ['KLINIK', '#2f8f8a', '#fff4dc'], sekolah: ['SEKOLAH', '#c43d32', '#fff4dc'], mal: ['MAL', '#7a4f73', '#fff4dc'], pangkalan: ['PANGKALAN OJOL', '#2f9e4f', '#fff4dc'], ruko: ['RUKO SENTOSA', '#c4793d', '#fff4dc'], kios: ['KIOS PULSA', '#e0533d', '#fff4dc'],
  resto: ['AYAM GEPREK JUARA', '#e0533d', '#fff4dc'], boba: ['BOBA KEKINIAN', '#7a4f73', '#fff4dc'], masjid: ['MASJID AL-IKHLAS', '#2f9e4f', '#fff4dc'], tambal_ban: ['TAMBAL BAN 24 JAM', '#2b2b2e', '#f2c12e'],
  kampus: ['UNIVERSITAS NUSANTARA', '#2f5d9e', '#fff4dc'], rumah_sakit: ['RUMAH SAKIT SEHAT', '#f2f0e6', '#c43d32'], terminal: ['TERMINAL BUS', '#4f8a4a', '#fff4dc'], pos_polisi: ['POS POLISI', '#2e3f6b', '#fff4dc']};

export function build(ctx) {
  const {ox, params, G, since, addChar} = ctx;
  const night = params.time === 'malam'; const kampung = params.lingkungan === 'kampung'; const sepi = params.lingkungan === 'sepi'; const W = params.weather || 'cerah';
  const add = (o, x, y, z, ry = 0) => { o.position.set(ox + x, y, z); o.rotation.y = ry; G.add(o); return o; };
  const policeBars = [];
  const r = rng(2301 + (params.toko || '').length);
  G.add(ground(200, 140, kampung ? '#8f8a7a' : '#9a9a96', {x: ox, z: -20, seed: 2302, repeat: 14}));
  const asph = paintTex('#62656d', {seed: 2303, stripes: (g, W, H) => { g.fillStyle = 'rgba(255,255,255,0.8)'; for (let i = 0; i < 8; i++) g.fillRect(i * W / 8 + 10, H / 2 - 4, W / 16, 8); }}); asph.repeat.set(8, 1);
  const road = new THREE.Mesh(new THREE.BoxGeometry(140, 0.1, 8), toon('#ffffff', asph)); road.position.set(ox, 0.0, 4); road.receiveShadow = true; G.add(road);
  add(box(140, 0.22, 3.2, '#c9bfae', {thick: 0.01, edges: false}), 0, 0.1, -1.6);
  add(box(140, 0.22, 3.0, '#c9bfae', {thick: 0.01, edges: false}), 0, 0.1, 9.5);
  // main shop at the focus + row of buildings behind
  const key = sepi ? 'semak' : (SHOPS[params.toko] ? params.toko : 'minimarket');
  const spbu = key === 'spbu' && !sepi;
  const queue = [];   // spbu: motors waiting in line (riders idle, a few creep forward)
  if (spbu) {   // fuel station forecourt beside the road: canopy, pump islands, kiosk, and a long motor queue spilling onto the road
    add(box(18, 0.12, 9.6, '#b9b6ae', {thick: 0.004, edges: false}), 0, 0.2, -5.0);
    add(box(13, 0.5, 6.2, '#f2f0e6', {thick: 0.012}), 0, 4.7, -3.4); add(box(13.1, 0.42, 0.12, '#c43d32', {thick: 0.006}), 0, 4.7, -0.28);
    add(sign('SPBU 24 JAM', 4.2, 0.4, {bg: '#c43d32', fg: '#fff4dc', w: 1000, h: 100, font: 'bold 80px Arial', border: false}), 0, 4.7, -0.2);
    for (const x of [-5.6, 5.6]) for (const z of [-1.0, -5.8]) add(box(0.4, 4.5, 0.4, '#f2f0e6', {thick: 0.008}), x, 2.45, z);
    for (const x of [-2.8, 2.8]) { add(box(2.6, 0.3, 0.9, '#d9d4c8', {thick: 0.006}), x, 0.35, -2.6); for (const dx of [-0.75, 0.75]) { const fp = O.fuelPump(); fp.position.set(ox + x + dx, 0.5, -2.6); G.add(fp); } }
    add(box(6.5, 3.2, 3.2, '#f2f0e6', {thick: 0.015}), 2.5, 1.6, -8.6); add(sign('KASIR · TOILET · MUSHOLA', 5.6, 0.45, {bg: '#c43d32', fg: '#fff4dc', w: 1100, h: 90, font: 'bold 60px Arial', border: false}), 2.5, 2.7, -6.95);
    add(box(0.25, 5.2, 0.25, '#7a7a7a', {thick: 0.004}), -7.4, 2.6, -0.6); add(sign('SPBU', 1.6, 0.9, {bg: '#c43d32', fg: '#fff4dc', w: 400, h: 220, font: 'bold 150px Arial'}), -7.4, 5.0, -0.45);
    add(sign('BENSIN  Rp 10.000/L', 1.6, 0.9, {bg: '#163b2a', fg: '#7dff9e', w: 420, h: 220, font: 'bold 60px Arial'}), -7.4, 3.9, -0.45);
    add(sign('ANTRE DI SINI', 1.5, 0.36, {bg: '#f2c12e', fg: '#2b2b2e', w: 500, h: 120, font: 'bold 78px Arial'}), -4.2, 1.4, 0.35);
    addChar({palette: 'red', hat: 'cap', skin: '#c99a6e', seed: 2399}, ox + 2.8, 0.5, -1.9);   // petugas at the pump
    addChar({palette: 'red', hat: 'cap', skin: '#b8865c', seed: 2398}, ox - 2.8, 0.5, -1.9);
    const cols = ['#c43d32', '#2f6db3', '#2b2b2e', '#2f9e4f', '#f2f0e6', '#e6c45a', '#7a4f73'];
    const slot = (x, z, i, ry = 0, rider = true) => {
      const m = P.scooter(cols[i % cols.length], {plate: `B ${1100 + i * 37} ${['KJT', 'TRX', 'UYD', 'PQR'][i % 4]}`}); m.scale.setScalar(0.9); add(m, x, z > -0.2 ? 0.05 : 0.26, z, ry);
      let rd = null; if (rider) { rd = addChar({palette: ['ojol', 'kaos', 'navy', 'teal', 'ojol', 'batik', 'pink'][i % 7], hat: i % 3 ? 'helm' : 'cap', mustache: i % 4 === 1, hijab: i % 7 === 6 ? '#7a4f73' : null, seed: 2400 + i}, 0, 0.3, 0); rd.scale.setScalar(0.85); rd.userData.pose = {sit: true}; }
      queue.push({o: m, rd, x0: x, z, ry, creep: i % 4 === 2}); };
    let i = 0;
    for (const x of [1.7, 0.2]) slot(x, -2.6 + 1.0, i++, 0);         // at / next to the pumps (right island)
    for (const x of [-4.2, -5.6]) slot(x, -1.6, i++, 0);             // left island line
    for (let x = 1.8; x > -26; x -= 1.75) { if (x < 0.9 && x > -1.6) continue; slot(x, 0.7, i++, 0); }   // the long line along the kerb, out to the road (gap = Dimas)
  }
  const CUSTOM = ['ruko', 'minimarket', 'stasiun', 'pangkalan', 'halte'];
  const rider = (o, i) => { const c = addChar({palette: ['ojol', 'kaos', 'navy', 'teal', 'batik'][i % 5], hat: i % 2 ? 'helm' : 'cap', mustache: i % 3 === 1, seed: 2500 + i}, ox + o.x, 0.3, o.z); c.scale.setScalar(0.88); c.userData.pose = {sit: true}; return c; };
  const parked = (x, z, i, ry = 0.5, c = null) => add(P.scooter(c || ['#c43d32', '#2f6db3', '#2b2b2e', '#2f9e4f', '#f2f0e6', '#e6c45a'][i % 6], {plate: `B ${2100 + i * 53} ${['SJA', 'KLM', 'TNR', 'WOW'][i % 4]}`}), x, 0.2, z, ry);
  if (!sepi && key === 'ruko') {   // 2-storey shophouse row: fotokopi, konter HP, laundry; half-open rolling doors, AC units, banners, plastic chairs, parked bikes
    const U = [['FOTOKOPI · ATK', '#2f6db3', '#e8edf2'], ['KONTER HP · PULSA', '#e0533d', '#f6efe2'], ['LAUNDRY KILOAN', '#2f8f8a', '#e9f0ea']];
    U.forEach(([lb, c, wall], i) => { const x = -3.1 + i * 3.1;
      add(box(3.0, 7.0, 5, wall, {thick: 0.02}), x, 3.5, -5.8);
      add(box(2.7, 2.4, 0.06, '#3a3430', {thick: 0.004, edges: false}), x, 1.4, -3.28);   // dark interior
      for (let k = 0; k < 3; k++) add(box(0.7, 0.5, 0.3, ['#e0533d', '#f2c12e', '#4f86b8', '#6aa84f'][(i + k) % 4], {thick: 0.004}), x - 0.8 + k * 0.8, 0.9 + (k % 2) * 0.6, -3.5);
      add(box(2.8, 0.9, 0.12, '#b8bcc0', {thick: 0.004}), x, 2.75, -3.22); for (let k = 0; k < 4; k++) add(box(2.8, 0.03, 0.13, '#8d9196', {thick: 0, edges: false}), x, 2.4 + k * 0.22, -3.16);   // rolled-up shutter
      add(sign(lb, 2.8, 0.55, {bg: c, fg: '#fff6dc', w: 800, h: 150, font: 'bold 78px Arial', border: false}), x, 3.6, -3.18);
      for (const wx of [-0.7, 0.7]) add(box(1.0, 1.1, 0.06, night ? '#ffe9b0' : '#cfe3ef', {thick: 0.004}), x + wx, 5.4, -3.27);
      add(box(0.8, 0.45, 0.35, '#f2f0e6', {thick: 0.004}), x + 0.9, 4.5, -3.1); add(box(2.9, 0.08, 0.5, '#7a7a7a', {thick: 0.003}), x, 4.15, -3.05);
    });
    add(sign('SERVIS HP · AKSESORIS', 1.0, 1.6, {bg: '#f2c12e', fg: '#c43d32', w: 260, h: 420, font: 'bold 44px Arial'}), 1.6, 1.0, -1.9);   // standing banner
    for (let i = 0; i < 3; i++) add(P.chair('#e0533d'), -3.6 + i * 0.6, 0.2, -2.4, 0.3);
    parked(-1.2, -2.6, 0, 1.2); parked(3.8, -2.5, 1, 1.3); parked(5.0, -2.5, 2, 1.3);
    addChar({palette: 'kaos', hat: 'none', glasses: true, seed: 2510}, ox + 0.1, 0.2, -2.9);   // shopkeeper in the doorway
  }
  if (!sepi && key === 'minimarket') {   // franchise-style minimarket: striped fascia, glass front, ATM, LPG + galon rack, angled parked bikes, tukang parkir
    add(box(9, 4.2, 5, '#f2f0e6', {thick: 0.02}), 0, 2.1, -5.8);
    for (const [y, c] of [[3.95, '#2f6db3'], [3.6, '#c43d32'], [3.35, '#f2c12e']]) add(box(9.2, 0.3, 0.3, c, {thick: 0.006}), 0, y, -3.2);
    add(sign('MINIMARKET 24 JAM', 5.6, 0.55, {bg: '#2f6db3', fg: '#fff6dc', w: 1200, h: 120, font: 'bold 86px Arial', border: false}), 0, 3.95, -3.02);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(7.6, 2.6, 0.06), new THREE.MeshBasicMaterial({color: night ? '#ffe9b0' : '#d8eef7', toneMapped: !night})); add(glass, 0, 1.55, -3.28);
    for (let r2 = 0; r2 < 2; r2++) for (let i = 0; i < 6; i++) add(box(1.0, 0.18, 0.35, ['#e0533d', '#f2c12e', '#4f86b8', '#6aa84f', '#c47ac0', '#f08a2e'][(i + r2) % 6], {thick: 0.003, edges: false}), -3 + i * 1.2, 0.9 + r2 * 0.6, -3.6);
    add(box(1.4, 2.4, 0.08, '#7aa6c2', {thick: 0.004}), 0.4, 1.4, -3.22);   // door
    for (const [x, t] of [[-2.6, 'PROMO\nBELI 2 GRATIS 1'], [2.6, 'HEMAT\nMINYAK 2L']]) add(sign(t.replace('\n', ' '), 1.3, 0.9, {bg: '#f2c12e', fg: '#c43d32', w: 400, h: 280, font: 'bold 54px Arial'}), x, 1.6, -3.2);
    add(box(0.9, 2.1, 0.7, '#2f6db3', {thick: 0.008}), 4.9, 1.25, -3.0); add(sign('ATM', 0.7, 0.3, {bg: '#f2f0e6', fg: '#2f6db3', w: 240, h: 100, font: 'bold 72px Arial', border: false}), 4.9, 2.0, -2.64);
    add(box(1.4, 1.1, 0.6, '#7a7a7a', {thick: 0.004}), -4.9, 0.75, -2.9); for (let i = 0; i < 3; i++) add(cyl(0.16, 0.16, 0.5, '#6aa84f', {seg: 12, thick: 0.004}), -5.35 + i * 0.45, 1.55, -2.9); for (let i = 0; i < 2; i++) add(cyl(0.2, 0.2, 0.45, '#9fd0e8', {seg: 12, thick: 0.004}), -5.2 + i * 0.6, 0.45, -2.5);
    for (let i = 0; i < 5; i++) parked(-3.2 + i * 1.25, -1.9, i, 1.1);
    add(sign('PARKIR', 0.9, 0.35, {bg: '#2b2b2e', fg: '#f2c12e', w: 300, h: 110, font: 'bold 72px Arial'}), 3.6, 1.9, -1.0); add(box(0.08, 1.8, 0.08, '#555', {thick: 0.003}), 3.6, 1.0, -1.0);
    const jp = addChar({palette: 'navy', outfit: 'rompi', hat: 'cap', skin: '#a8774e', mustache: true, seed: 2520}, ox + 3.0, 0.2, -0.9); const wh = O.whistle(); wh.position.set(0.08, -0.45, 0.05); jp.userData.armR.add(wh); jp.userData.armR.rotation.z = 1.4;
  }
  if (!sepi && key === 'stasiun') {   // commuter station: big gable roof, clock, ticket gates, crowd with backpacks, ZONA JEMPUT OJOL with drivers waiting
    add(box(12, 4.6, 6, '#f2ede0', {thick: 0.02}), 0, 2.3, -6.2); const roof = box(13, 0.4, 7, '#c43d32', {thick: 0.01}); add(roof, 0, 4.9, -6.0);
    add(sign('STASIUN', 4.4, 0.7, {bg: '#c43d32', fg: '#fff6dc', w: 1000, h: 160, font: 'bold 120px Arial', border: false}), 0, 3.9, -3.12);
    add(cyl(0.45, 0.45, 0.1, '#f2f0e6', {seg: 20, thick: 0.006}), 3.6, 3.9, -3.12).rotation.x = Math.PI / 2;
    add(box(9, 2.4, 0.06, '#3a3e44', {thick: 0.004, edges: false}), 0, 1.4, -3.25);
    for (let i = 0; i < 6; i++) { add(box(0.25, 1.0, 0.7, '#c9ccd2', {thick: 0.004}), -3.2 + i * 1.3, 0.7, -3.0); add(box(0.08, 0.06, 0.6, '#2f9e4f', {thick: 0, edges: false}), -3.2 + i * 1.3, 1.22, -3.0); }
    add(box(4.2, 0.15, 2.2, '#2f9e4f', {thick: 0.01}), 5.4, 2.7, -1.4); for (const x of [3.5, 7.3]) add(box(0.12, 2.6, 0.12, '#555', {thick: 0.005}), x, 1.35, -0.6);
    add(sign('ZONA JEMPUT OJOL ONLINE', 3.6, 0.42, {bg: '#2f9e4f', fg: '#fff6dc', w: 1000, h: 110, font: 'bold 64px Arial', border: false}), 5.4, 2.45, -0.3);
    for (let i = 0; i < 4; i++) { parked(4.0 + i * 1.0, -1.4 + (i % 2) * 0.3, i, 0.25, i % 2 ? '#2f9e4f' : '#2b2b2e'); rider({x: 3.85 + i * 1.0, z: -1.38 + (i % 2) * 0.3}, i); }
    for (let i = 0; i < 6; i++) { const c = addChar({palette: ['clerk', 'kaos', 'putih', 'teal', 'pink', 'navy'][i] || 'kaos', hat: 'none', hijab: i === 4 ? '#7a4f73' : null, glasses: i === 2, seed: 2530 + i}, ox - 3.6 + i * 0.95, 0.2, -2.0 + (i % 3) * 0.35); O.dress(c, {ransel: ['#2f5d9e', '#2b2b2e', '#c43d32'][i % 3]}); if (i % 2) { const ph = O.selfiePhone(); ph.position.set(0.085, -0.45, 0.05); c.userData.armR.add(ph); c.userData.armR.rotation.z = 1.1; } }
  }
  if (!sepi && key === 'pangkalan') {   // ojek pangkalan: blue tarp on bamboo poles, painted plank sign, lincak bench, card game + coffee, old bikes lined up
    add(box(5.6, 0.08, 3.0, '#2f6db3', {thick: 0.006}), 0, 2.55, -1.8); add(box(5.6, 0.5, 0.04, '#2f6db3', {thick: 0.004}), 0, 2.3, -0.32);
    for (const x of [-2.6, 2.6]) for (const z of [-0.4, -3.2]) add(cyl(0.06, 0.06, 2.5, '#c9a46a', {seg: 8, thick: 0.004}), x, 1.3, z);
    add(sign('PANGKALAN OJEK', 2.6, 0.5, {bg: '#f2c12e', fg: '#c43d32', w: 800, h: 150, font: 'bold 84px Arial'}), -1.4, 2.0, -0.3);
    add(box(2.4, 0.12, 0.8, '#b98a52', {thick: 0.006}), -0.8, 0.6, -2.6); for (const x of [-1.9, 0.3]) add(box(0.08, 0.5, 0.7, '#8a5a3b', {thick: 0.003}), x, 0.35, -2.6);
    add(box(0.9, 0.06, 0.6, '#8a5a3b', {thick: 0.004}), 0.9, 0.62, -2.0); add(box(0.08, 0.6, 0.08, '#6b4a36', {thick: 0.003}), 0.9, 0.32, -2.0);
    for (let i = 0; i < 4; i++) add(box(0.12, 0.01, 0.17, '#f6f2e6', {thick: 0.001, edges: false}), 0.7 + i * 0.13, 0.66, -2.0);
    for (let i = 0; i < 2; i++) add(cyl(0.05, 0.04, 0.12, '#e6c45a', {seg: 8, thick: 0.002}), 1.2, 0.72, -1.9 - i * 0.2);
    for (let i = 0; i < 3; i++) { const c = addChar({palette: ['kaos', 'navy', 'batik'][i], hat: i === 1 ? 'peci' : 'cap', mustache: i !== 1, skin: ['#a8774e', '#8f6542', '#b8865c'][i], seed: 2540 + i}, ox - 1.5 + i * 0.75, 0.62, -2.6); c.userData.pose = {sit: true}; c.position.y = 0.62; }
    for (let i = 0; i < 4; i++) add(P.motor(['#2b2b2e', '#c43d32', '#2f6db3', '#4f4f4f'][i]), -4.4 + i * 1.3 + (i > 1 ? 7.4 : 0), 0.2, -1.4, 0.3);
    add(O.heldHelmet('#c43d32'), -2.55, 1.6, -0.45);
  }
  if (!sepi && key === 'halte') {   // bus shelter: blue roof + glass walls, route board, bench with waiting people, a bus pulling in
    add(box(6.4, 0.18, 2.4, '#2f6db3', {thick: 0.01}), 0, 2.8, -1.7); for (const x of [-3.0, 3.0]) add(box(0.1, 2.7, 0.1, '#7a8a99', {thick: 0.004}), x, 1.4, -0.7);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(6.0, 2.0, 0.05), new THREE.MeshBasicMaterial({color: '#bfe1ef', transparent: true, opacity: 0.45})); add(gl, 0, 1.4, -2.85);
    add(sign('HALTE', 1.6, 0.4, {bg: '#2f6db3', fg: '#fff6dc', w: 500, h: 120, font: 'bold 90px Arial', border: false}), -1.6, 2.62, -0.48);
    add(sign('RUTE 1  BLOK M - KOTA', 1.8, 0.9, {bg: '#f2f0e6', fg: '#2f6db3', w: 520, h: 260, font: 'bold 46px Arial'}), 2.2, 1.6, -2.8);
    add(P.bench(), -0.6, 0.2, -2.2);
    for (let i = 0; i < 3; i++) { const c = addChar({palette: ['clerk', 'pink', 'kaos'][i], hat: 'none', hijab: i === 1 ? '#c43d32' : null, seed: 2550 + i}, ox - 1.3 + i * 0.7, 0.7, -2.1); c.userData.pose = {sit: true}; c.position.y = 0.7; if (i !== 1) { const ph = O.selfiePhone(); ph.position.set(0.085, -0.45, 0.05); c.userData.armR.add(ph); c.userData.armR.rotation.z = 0.9; } }
    for (let i = 0; i < 2; i++) { const c = addChar({palette: ['teal', 'batik'][i], hat: 'none', seed: 2556 + i}, ox + 1.4 + i * 0.6, 0.2, -1.4); O.dress(c, {kresek: true}); }
    add(P.bus('#2f6db3'), -7.0, 0.05, 1.3);
  }
  // ---- more real-world storefronts (each with its own shape, props and people) ----
  const shell = (w, h, col, z = -5.8) => add(box(w, h, 5, col, {thick: 0.02}), 0, h / 2, z);
  const board = (t, w, h, bg, fg, x, y, z = -3.15, font = 80) => add(sign(t, w, h, {bg, fg, w: Math.round(w * 300), h: Math.round(h * 300), font: `bold ${font}px Arial`, border: false}), x, y, z);
  const shelfRow = (x0, n, y, z, w = 0.5) => { for (let i = 0; i < n; i++) add(box(w * 0.9, 0.22, 0.28, ['#e0533d', '#f2c12e', '#4f86b8', '#6aa84f', '#c47ac0', '#f2f0e6', '#f08a2e'][(i * 3 + Math.round(y * 10)) % 7], {thick: 0.003, edges: false}), x0 + i * w, y, z); };
  const sitter = (pal, x, y, z, seed, extra = {}) => { const c = addChar({palette: pal, hat: 'none', seed, ...extra}, ox + x, y, z); c.userData.pose = {sit: true}; c.position.y = y; return c; };
  const MORE = {
    warteg: () => {   // open warung front: painted wall, glass food case with trays, long bench, people eating, menu board
      shell(8, 3.6, '#7fb2a6'); add(box(8.2, 0.5, 0.2, '#2f6b5e', {thick: 0.006}), 0, 3.3, -3.2);
      board('WARTEG BAHARI', 4.6, 0.6, '#f2c12e', '#2f6b5e', 0, 3.3, -3.05, 96);
      add(box(7.2, 2.4, 0.06, '#3a3430', {thick: 0.004, edges: false}), 0, 1.4, -3.3);
      add(box(3.4, 1.1, 0.8, '#d9c27a', {thick: 0.006}), -1.4, 0.75, -2.7); const gc = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.55, 0.8), new THREE.MeshBasicMaterial({color: '#cfe9f5', transparent: true, opacity: 0.4})); add(gc, -1.4, 1.58, -2.7);
      for (let i = 0; i < 6; i++) add(box(0.48, 0.08, 0.5, ['#c4793d', '#6aa84f', '#e0533d', '#f2c12e', '#8a5a3b', '#f6f2e6'][i], {thick: 0.002}), -2.8 + i * 0.56, 1.36, -2.7);
      add(box(2.6, 0.06, 0.7, '#8a5a3b', {thick: 0.004}), 2.2, 0.78, -2.5); add(box(2.6, 0.08, 0.35, '#6b4a36', {thick: 0.003}), 2.2, 0.48, -1.95);
      for (let i = 0; i < 2; i++) { sitter(['kaos', 'ojol'][i], 1.6 + i * 1.0, 0.5, -1.85, 2600 + i); add(O.plate(), 1.6 + i * 1.0, 0.82, -2.35); }
      board('NASI TELOR 10RB · ES TEH 4RB', 2.6, 0.5, '#f6f2e6', '#c43d32', 2.2, 2.2, -3.25, 44);
      addChar({palette: 'kaos', hat: 'none', hijab: '#2f6b5e', seed: 2605}, ox - 1.4, 0.2, -3.0);   // ibu warteg behind the case
    },
    pasar: () => {   // market entrance: arch gate, tarp-covered stalls with veg crates, shoppers with kresek
      add(box(0.6, 4.4, 0.6, '#c9b79a', {thick: 0.008}), -4.2, 2.2, -2.2); add(box(0.6, 4.4, 0.6, '#c9b79a', {thick: 0.008}), 4.2, 2.2, -2.2); add(box(9.2, 0.9, 0.7, '#c4793d', {thick: 0.008}), 0, 4.6, -2.2);
      board('PASAR TRADISIONAL', 5.4, 0.6, '#c4793d', '#fff6dc', 0, 4.6, -1.84, 90);
      shell(16, 3.2, '#b9a789', -8.5);
      for (let i = 0; i < 3; i++) { const x = -2.6 + i * 2.6; add(box(2.3, 0.08, 1.8, ['#2f6db3', '#e0533d', '#e6c45a'][i], {thick: 0.004}), x, 2.3, -3.6); for (const dx of [-1.05, 1.05]) add(cyl(0.04, 0.04, 2.1, '#8a6a4a', {seg: 6, thick: 0.002}), x + dx, 1.25, -2.8);
        add(box(2.0, 0.7, 0.9, '#a8835a', {thick: 0.005}), x, 0.55, -3.4); for (let k = 0; k < 6; k++) { const v = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), toon(['#6aa84f', '#e0533d', '#f08a2e', '#f2c12e', '#8fbf4a', '#c43d32'][(i * 2 + k) % 6])); v.position.set(ox + x - 0.75 + k * 0.3, 0.98, -3.3 + (k % 2) * 0.2); G.add(v); }
        addChar({palette: ['kaos', 'batik', 'teal'][i], hat: 'none', hijab: i === 1 ? '#c4793d' : null, mustache: i === 2, seed: 2610 + i}, ox + x + 0.4, 0.2, -4.0); }
      for (let i = 0; i < 2; i++) { const c = addChar({palette: ['pink', 'gamis'][i], hat: 'none', hijab: ['#e0533d', '#2f5d62'][i], seed: 2615 + i}, ox - 1 + i * 2.6, 0.2, -1.8); O.dress(c, {kresek: 2}); }
    },
    bengkel: () => {   // open garage: shutter up, tyre stack, oil shelf, bike on a stand, mechanic, banner
      shell(8, 3.8, '#d9d4c8'); add(box(6.8, 2.8, 0.06, '#2e2b29', {thick: 0.004, edges: false}), 0, 1.5, -3.3); add(box(7.0, 0.7, 0.14, '#8d9196', {thick: 0.004}), 0, 3.2, -3.22);
      board('BENGKEL MOTOR · OLI · SERVIS', 6.0, 0.55, '#2b2b2e', '#f2c12e', 0, 3.55, -3.12, 64);
      for (let i = 0; i < 6; i++) add(cyl(0.36, 0.36, 0.14, '#1f1f24', {seg: 18, thick: 0.006}), -3.0, 0.3 + i * 0.15, -2.6);
      add(box(1.6, 1.8, 0.4, '#7a7a7a', {thick: 0.004}), 2.8, 1.1, -3.0); for (let r2 = 0; r2 < 3; r2++) for (let i = 0; i < 4; i++) add(cyl(0.09, 0.09, 0.26, ['#f2c12e', '#c43d32', '#2f6db3', '#2f9e4f'][(i + r2) % 4], {seg: 8, thick: 0.002}), 2.25 + i * 0.36, 0.55 + r2 * 0.55, -2.85);
      const bk = P.scooter('#2f6db3'); add(bk, -0.6, 0.55, -2.4, 0.2); add(box(1.4, 0.35, 0.5, '#c43d32', {thick: 0.004}), -0.6, 0.38, -2.4);
      const mk = addChar({palette: 'navy', hat: 'cap', mustache: true, skin: '#8f6542', seed: 2620}, ox + 0.5, 0.2, -2.1); mk.userData.pose = {sit: true}; mk.position.y = 0.2;
      add(sign('GANTI OLI 50RB', 1.1, 1.4, {bg: '#f2c12e', fg: '#c43d32', w: 300, h: 380, font: 'bold 56px Arial'}), 1.6, 0.9, -1.6);
    },
    apotek: () => {   // clean white pharmacy: glowing green cross, counter, shelves of boxes, pharmacist in white
      shell(8, 4, '#f6f6f2'); board('APOTEK SEHAT', 4.2, 0.6, '#2f9e4f', '#ffffff', -0.6, 3.5, -3.1, 96);
      const cr = new THREE.Group(); cr.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.9, 0.1), new THREE.MeshBasicMaterial({color: '#3fe36a', toneMapped: false})), new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 0.1), new THREE.MeshBasicMaterial({color: '#3fe36a', toneMapped: false}))); add(cr, 3.2, 3.5, -3.0);
      const gl = new THREE.Mesh(new THREE.BoxGeometry(7.4, 2.5, 0.06), new THREE.MeshBasicMaterial({color: night ? '#fff6d8' : '#e4f4f8'})); add(gl, 0, 1.5, -3.3);
      for (let r2 = 0; r2 < 4; r2++) shelfRow(-3.2, 13, 0.7 + r2 * 0.5, -3.55, 0.5);
      add(box(4.0, 1.0, 0.6, '#f2f0e6', {thick: 0.006}), 0.8, 0.7, -2.6); add(box(4.0, 0.08, 0.6, '#2f9e4f', {thick: 0.003}), 0.8, 1.22, -2.6);
      addChar({palette: 'putih', hat: 'none', hijab: '#f2f0e6', seed: 2625}, ox + 0.8, 0.2, -3.1);
    },
    klinik: () => {   // small clinic: red cross, PENDAFTARAN counter, waiting bench with patients, poster
      shell(8.5, 4, '#e9f0ee'); board('KLINIK PRATAMA', 4.4, 0.6, '#2f8f8a', '#ffffff', 0.4, 3.5, -3.1, 90);
      add(box(0.9, 0.3, 0.1, '#c43d32', {thick: 0.002}), -3.4, 3.5, -3.05); add(box(0.3, 0.9, 0.1, '#c43d32', {thick: 0.002}), -3.4, 3.5, -3.05);
      add(box(7.6, 2.5, 0.06, '#d8eef0', {thick: 0.004, edges: false}), 0, 1.45, -3.3); board('PENDAFTARAN', 1.8, 0.35, '#2f8f8a', '#ffffff', 2.4, 2.35, -3.25, 64);
      add(box(2.4, 1.0, 0.6, '#f2f0e6', {thick: 0.006}), 2.4, 0.7, -2.9); add(P.bench(), -1.6, 0.2, -2.4);
      for (let i = 0; i < 2; i++) sitter(['batik', 'pink'][i], -2.1 + i * 1.0, 0.7, -2.3, 2630 + i, {hijab: i ? '#7a4f73' : null});
      add(sign('CUCI TANGAN PAKAI SABUN', 1.0, 1.2, {bg: '#f6f2e6', fg: '#2f8f8a', w: 280, h: 340, font: 'bold 40px Arial'}), -3.6, 1.6, -3.25);
    },
    sekolah: () => {   // school: iron fence + gate, flag pole, two-storey classrooms, students waiting for pickup, satpam
      shell(14, 6.4, '#f2ede0', -8.5); for (let fl = 0; fl < 2; fl++) for (let i = 0; i < 5; i++) add(box(1.6, 1.2, 0.06, '#cfe3ef', {thick: 0.004}), -5 + i * 2.5, 1.6 + fl * 3, -5.97);
      add(box(14.2, 0.3, 1.2, '#c43d32', {thick: 0.006}), 0, 3.2, -5.6);
      board('SD NEGERI 01', 3.4, 0.6, '#2f6db3', '#ffffff', 0, 5.6, -5.95, 90);
      for (let i = -9; i <= 9; i++) if (Math.abs(i) > 2) add(box(0.06, 1.6, 0.06, '#2f5d62', {thick: 0.002, edges: false}), i * 0.5, 1.0, -2.8); add(box(9.6, 0.08, 0.08, '#2f5d62', {thick: 0, edges: false}), 0, 1.75, -2.8);
      add(cyl(0.04, 0.04, 6, '#c9ccd2', {seg: 8, thick: 0.002}), -3.6, 3.2, -4.2); add(box(1.0, 0.33, 0.02, '#c43d32', {thick: 0, edges: false}), -3.1, 5.9, -4.2); add(box(1.0, 0.33, 0.02, '#f6f6f2', {thick: 0, edges: false}), -3.1, 5.57, -4.2);
      for (let i = 0; i < 4; i++) { const c = addChar({palette: 'putih', hat: 'none', hijab: i === 1 ? '#f6f6f2' : null, seed: 2640 + i}, ox - 0.9 + i * 0.6, 0.2, -2.2); c.scale.setScalar(0.72); O.dress(c, {ransel: ['#c43d32', '#2f6db3', '#e6c45a', '#6aa84f'][i]}); }
      addChar({palette: 'navy', hat: 'cap', mustache: true, seed: 2645}, ox + 2.2, 0.2, -2.4);
    },
    mal: () => {   // mall: tall glass facade, big sign, lobby drop-off canopy, satpam, shoppers with bags
      add(box(16, 9, 6, '#d9dde3', {thick: 0.02}), 0, 4.5, -7.0); for (let fl = 0; fl < 3; fl++) add(box(15, 2.0, 0.06, night ? '#ffe9b0' : '#a9cfe3', {thick: 0.004}), 0, 1.5 + fl * 2.6, -3.97);
      board('GRAND MAL', 4.0, 1.0, '#7a4f73', '#ffffff', 0, 8.2, -3.95, 160);
      add(box(7, 0.25, 3.2, '#f2f0e6', {thick: 0.008}), 0, 3.3, -2.4); for (const x of [-3.2, 3.2]) add(box(0.2, 3.1, 0.2, '#b8bcc0', {thick: 0.004}), x, 1.65, -0.9);
      board('DROP OFF', 1.6, 0.35, '#2b2b2e', '#f2c12e', 0, 3.0, -0.78, 70); board('MIDNIGHT SALE 70%', 3.2, 0.5, '#c43d32', '#fff6dc', -4.8, 4.6, -3.92, 64);
      const sp = addChar({palette: 'navy', hat: 'cap', seed: 2650}, ox + 2.6, 0.2, -1.6); sp.userData.armR.rotation.z = 0.6;
      for (let i = 0; i < 3; i++) { const c = addChar({palette: ['pink', 'teal', 'putih'][i], hat: 'none', hijab: i === 0 ? '#c47ac0' : null, glasses: i === 2, seed: 2652 + i}, ox - 2.4 + i * 1.0, 0.2, -2.2); O.dress(c, {kresek: i === 1 ? 2 : 1}); }
    },
    kios: () => {   // pulsa kiosk: small booth, phone glass case, sachet/voucher strings, banner
      shell(8, 3.4, '#e9e2d2'); add(box(3.2, 2.5, 1.6, '#e0533d', {thick: 0.008}), 1.4, 1.45, -2.6); add(box(3.6, 0.15, 2.0, '#c43d32', {thick: 0.004}), 1.4, 2.8, -2.4);
      board('PULSA · KUOTA · TOKEN', 3.2, 0.45, '#2f6db3', '#ffffff', 1.4, 2.4, -1.75, 60);
      const gc = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.7, 0.6), new THREE.MeshBasicMaterial({color: '#d6eef7', transparent: true, opacity: 0.55})); add(gc, 1.4, 1.1, -1.75);
      for (let i = 0; i < 5; i++) add(box(0.2, 0.36, 0.03, '#2b2b2e', {thick: 0.002}), 0.5 + i * 0.45, 1.05, -1.75);
      for (let i = 0; i < 6; i++) add(box(0.08, 1.0, 0.02, ['#e0533d', '#f2c12e', '#2f6db3'][i % 3], {thick: 0, edges: false}), 0.0 + i * 0.5, 2.1, -1.68);
      addChar({palette: 'kaos', hat: 'none', glasses: true, seed: 2660}, ox + 1.4, 0.2, -2.9);
      board('SERVIS HP', 2.0, 0.45, '#f2c12e', '#c43d32', -2.5, 2.4, -3.25, 64);
    },
    kampus: () => {   // campus gate: arch with name, big building behind, students with backpacks, ojol pickup point
      shell(16, 7, '#c9b79a', -9); for (let fl = 0; fl < 3; fl++) for (let i = 0; i < 6; i++) add(box(1.6, 1.1, 0.06, '#cfe3ef', {thick: 0.004}), -6 + i * 2.4, 1.6 + fl * 2, -6.47);
      for (const x of [-3.6, 3.6]) add(box(0.8, 4.0, 0.8, '#b8a888', {thick: 0.01}), x, 2.0, -1.8); add(box(8.2, 0.9, 0.8, '#2f5d9e', {thick: 0.01}), 0, 4.3, -1.8);
      board('UNIVERSITAS NUSANTARA', 6.4, 0.55, '#2f5d9e', '#fff6dc', 0, 4.3, -1.38, 80);
      add(sign('TITIK JEMPUT OJOL', 1.6, 0.4, {bg: '#2f9e4f', fg: '#fff', w: 480, h: 120, font: 'bold 54px Arial'}), 4.6, 1.8, -0.9); add(box(0.08, 1.6, 0.08, '#555', {thick: 0.003}), 4.6, 0.9, -0.9);
      for (let i = 0; i < 4; i++) { const c = addChar({palette: ['kaos', 'pink', 'teal', 'batik'][i], hat: i === 3 ? 'cap' : 'none', hijab: i === 1 ? '#2f5d62' : null, glasses: i === 2, seed: 2670 + i}, ox - 2.2 + i * 1.1, 0.2, -2.6 + (i % 2) * 0.4); O.dress(c, {ransel: ['#2f5d9e', '#c43d32', '#4f8a4a', '#2b2b2e'][i]}); }
    },
    rumah_sakit: () => {   // hospital: tall white block, red cross, IGD canopy, ambulance, wheelchair-ish props, people waiting
      add(box(14, 9, 6, '#f2f0e6', {thick: 0.02}), 0, 4.5, -7.2); for (let fl = 0; fl < 3; fl++) for (let i = 0; i < 6; i++) add(box(1.5, 1.1, 0.06, '#cfe3ef', {thick: 0.004}), -5.5 + i * 2.2, 1.8 + fl * 2.5, -4.17);
      board('RUMAH SAKIT SEHAT', 5.4, 0.8, '#f2f0e6', '#c43d32', 0, 8.0, -4.15, 110);
      add(box(1.8, 0.6, 0.12, '#c43d32', {thick: 0.002}), -5.2, 7.9, -4.1); add(box(0.6, 1.8, 0.12, '#c43d32', {thick: 0.002}), -5.2, 7.9, -4.1);
      add(box(6, 0.25, 3, '#c43d32', {thick: 0.008}), 2.2, 3.0, -2.6); board('IGD 24 JAM', 2.2, 0.5, '#c43d32', '#ffffff', 2.2, 2.7, -1.08, 90); for (const x of [-0.6, 5.0]) add(box(0.2, 2.9, 0.2, '#f2f0e6', {thick: 0.004}), x, 1.45, -1.3);
      const amb = P.car('#f6f6f2'); add(amb, 2.2, 0.2, -2.6, 0); add(box(1.4, 0.14, 0.4, '#c43d32', {thick: 0.002}), 2.2, 1.85, -2.6); add(sign('AMBULANS', 1.6, 0.3, {bg: '#f6f6f2', fg: '#c43d32', w: 500, h: 90, font: 'bold 64px Arial', border: false}), 2.2, 1.1, -1.68);
      for (let i = 0; i < 2; i++) addChar({palette: ['putih', 'batik'][i], hat: 'none', hijab: i ? '#2f5d62' : null, seed: 2680 + i}, ox - 2.4 + i * 0.9, 0.2, -2.0);
    },
    terminal: () => {   // bus terminal: long shelter roof, platform lanes, parked buses, calo + passengers with bags
      add(box(18, 0.4, 6, '#4f8a4a', {thick: 0.01}), 0, 4.2, -4.2); for (let i = -4; i <= 4; i++) add(box(0.3, 4.0, 0.3, '#d9d4c8', {thick: 0.004}), i * 2.2, 2.0, -1.4);
      board('TERMINAL BUS', 4.4, 0.7, '#4f8a4a', '#fff6dc', 0, 4.65, -1.15, 110);
      add(P.bus(), -3.0, 0.05, -4.6); add(P.bus(), 6.2, 0.05, -4.6);
      for (const [x, t] of [[-3.0, 'JALUR 3 · BOGOR'], [3.4, 'JALUR 5 · BANDUNG']]) add(sign(t, 2.0, 0.4, {bg: '#2b2b2e', fg: '#f2c12e', w: 600, h: 120, font: 'bold 64px Arial', border: false}), x, 3.2, -1.3);
      for (let i = 0; i < 4; i++) { const c = addChar({palette: ['batik', 'kaos', 'gamis', 'navy'][i], hat: i === 3 ? 'cap' : 'none', hijab: i === 2 ? '#7a4f73' : null, mustache: i === 3, seed: 2690 + i}, ox - 1.8 + i * 1.0, 0.2, -1.9 + (i % 2) * 0.3); if (i < 3) O.dress(c, {tas: '#8a5a3b', ransel: i === 1 ? '#2f6db3' : undefined}); else c.userData.armR.rotation.z = 1.3; }
    },
  };
  if (!sepi && MORE[key]) MORE[key]();
  if (!sepi && !spbu && !CUSTOM.includes(key) && !MORE[key]) {
  const [label, c1, c2] = SHOPS[key];
  add(box(9, 4.2, 5, '#f2f0e6', {thick: 0.02}), 0, 2.1, -5.8);
  add(box(9.2, 0.9, 0.3, c1, {thick: 0.015}), 0, 3.7, -3.2);
  add(sign(label, 6.5, 0.7, {bg: c1, fg: c2, w: 1200, h: 130, font: 'bold 96px Arial', border: false}), 0, 3.7, -3.0);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(7.6, 2.6, 0.06), new THREE.MeshBasicMaterial({color: night ? '#ffe9b0' : '#cfe9f5', toneMapped: !night})); add(glass, 0, 1.6, -3.28);
  for (let i = 0; i < 5; i++) add(box(1.1, 1.6, 0.4, ['#e0533d', '#f2c12e', '#4f86b8', '#6aa84f', '#c47ac0'][i], {thick: 0.006}), -3 + i * 1.5, 1.0, -3.7);
  if (key === 'halte' || key === 'stasiun') { add(box(6, 0.15, 2.2, '#2f6db3', {thick: 0.01}), 0, 2.7, -1.6); for (const x of [-2.8, 2.8]) add(box(0.12, 2.6, 0.12, '#555', {thick: 0.005}), x, 1.35, -1.0); add(P.bench(), 0, 0.2, -2.2); }
  if (key === 'warteg') { add(box(3.4, 1.0, 0.8, '#d9c27a'), 0, 0.6, -2.6); for (let i = 0; i < 6; i++) add(cyl(0.25, 0.22, 0.18, ['#c4793d', '#6aa84f', '#e0533d', '#f2c12e', '#8a5a3b', '#f2f0e6'][i], {seg: 12, thick: 0.004}), -1.3 + i * 0.52, 1.2, -2.6); }
  if (key === 'pangkalan') { add(box(6, 0.15, 2.6, '#2f9e4f', {thick: 0.01}), 0, 2.6, -1.8); for (const x of [-2.6, 2.6]) add(box(0.12, 2.5, 0.12, '#555', {thick: 0.005}), x, 1.3, -1.0); for (let i = 0; i < 3; i++) { add(P.motor(['#2f9e4f', '#c43d32', '#2b2b2e'][i]), -2 + i * 2, 0.2, -2.0); addChar({palette: 'ojol', hat: i === 1 ? 'helm' : 'cap', mustache: i === 2, seed: 2360 + i}, ox - 1.6 + i * 2, 0.2, -2.6); } }
  if (key === 'ruko') { add(box(9, 3.4, 5, '#e6d3b0', {thick: 0.02}), 0, 5.9, -5.8); for (let i = 0; i < 3; i++) add(box(2.2, 1.2, 0.06, night ? '#ffe9b0' : '#cfe3ef', {thick: 0.004}), -3 + i * 3, 5.8, -3.27); }
  if (key === 'kios') { add(box(2.6, 1.1, 0.9, '#e0533d'), 2.4, 0.75, -2.4); add(box(2.8, 0.1, 1.2, '#c43d32', {thick: 0.005}), 2.4, 2.4, -2.4); for (const x of [1.2, 3.6]) add(box(0.08, 2.2, 0.08, '#555', {thick: 0.004}), x, 1.3, -1.9); }
  if (key === 'resto' || key === 'boba') {   // pickup counter with drivers waiting for orders (antre resto)
    add(box(3.2, 1.1, 0.7, '#f2f0e6', {thick: 0.01}), 2.2, 0.75, -2.7); add(sign('PICKUP ONLINE', 2.6, 0.45, {bg: '#2f9e4f', fg: '#fff4dc', w: 700, h: 120, font: 'bold 84px Arial', border: false}), 2.2, 2.55, -3.05);
    add(sign('PESANAN #47 ... #12', 2.2, 0.32, {bg: '#163b2a', fg: '#7dff9e', w: 700, h: 100, font: 'bold 64px Arial', border: false}), 2.2, 2.05, -3.05);
    for (let i = 0; i < 4; i++) { const bg = O.foodBag(key === 'boba' ? 'BOBA' : 'GEPREK'); bg.position.set(ox + 1.2 + i * 0.6, 1.62, -2.6); G.add(bg); }
    for (let i = 0; i < 3; i++) { add(P.scooter(['#2f9e4f', '#2f9e4f', '#2b2b2e'][i]), -3.4 + i * 1.4, 0.2, -2.2 + (i % 2) * 0.25, 0.25); }
    for (let i = 0; i < 4; i++) { const c = addChar({palette: 'ojol', hat: i % 2 ? 'helm' : 'cap', mustache: i === 2, glasses: i === 3, seed: 2365 + i}, ox + 1.0 + i * 0.75, 0.2, -2.05 - (i % 2) * 0.25); c.scale.setScalar(0.95); if (i % 2 === 0) { const ph = O.selfiePhone(); ph.position.set(0.085, -0.45, 0.05); c.userData.armR.add(ph); c.userData.armR.rotation.z = 1.2; } }
  }
  if (key === 'rumah_sakit') { add(box(1.6, 1.6, 0.12, '#f2f0e6', {thick: 0.006}), -3.2, 3.6, -2.9); add(box(0.4, 1.2, 0.14, '#c43d32', {thick: 0.002, edges: false}), -3.2, 3.6, -2.82); add(box(1.2, 0.4, 0.14, '#c43d32', {thick: 0.002, edges: false}), -3.2, 3.6, -2.82); add(sign('IGD 24 JAM', 1.8, 0.45, {bg: '#c43d32', fg: '#fff6dc', w: 500, h: 120, font: 'bold 80px Arial'}), 2.6, 2.6, -2.9); }
  if (key === 'kampus') { add(box(0.7, 3.2, 0.7, '#c9b79a', {thick: 0.01}), -3.6, 1.6, -1.6); add(box(0.7, 3.2, 0.7, '#c9b79a', {thick: 0.01}), 3.6, 1.6, -1.6); for (let i = 0; i < 3; i++) { const c = addChar({palette: ['kaos', 'pink', 'teal'][i], hat: i === 0 ? 'cap' : 'none', hijab: i === 1 ? '#2f5d62' : undefined, seed: 2390 + i}, ox - 2 + i * 1.4, 0.2, -2.2); O.dress(c, {ransel: ['#2f5d9e', '#c43d32', '#4f8a4a'][i]}); } }
  if (key === 'terminal') { add(P.bus(), 9.5, 0.05, -1.6); add(sign('JALUR 3 - BOGOR', 2.2, 0.4, {bg: '#2b2b2e', fg: '#f2c12e', w: 600, h: 110, font: 'bold 70px Arial', border: false}), -2.6, 2.4, -2.9); }
  if (key === 'pos_polisi') {   // police post with a patrol bike (light bar flashes on 'sirene'), cones and a traffic officer
    add(box(2.4, 2.6, 2.0, '#f2f0e6', {thick: 0.01}), -2.8, 1.3, -1.8); add(box(2.7, 0.22, 2.3, '#2e3f6b', {thick: 0.006}), -2.8, 2.7, -1.8);
    add(sign('POLISI', 1.6, 0.4, {bg: '#2e3f6b', fg: '#fff6dc', w: 500, h: 120, font: 'bold 84px Arial'}), -2.8, 2.25, -0.78);
    const pb = P.scooter('#f6f4ee', {plate: 'POLISI'}); add(pb, 0.8, 0.05, -1.6, 0); const lb = O.lightBar(); lb.position.set(-0.45, 1.25, 0); pb.add(lb); policeBars.push(lb);
    for (let i = 0; i < 4; i++) { const cn = cyl(0.04, 0.17, 0.5, '#f08a2e', {seg: 10, thick: 0.004}); add(cn, 2.6 + i * 0.9, 0.3, 1.0); add(cyl(0.12, 0.13, 0.06, '#f6f3d0', {seg: 10, thick: 0, edges: false}), 2.6 + i * 0.9, 0.36, 1.0); }
    const po = addChar({palette: 'polisi', outfit: 'polisi_lantas', hat: 'helm_putih', mustache: true, seed: 2395}, ox + 2.2, 0.2, -0.4); po.userData.armR.rotation.z = 1.75;
  }
  if (key === 'masjid') {   // terrace with a dome: drivers rest and shelter from rain here
    add(box(9.4, 0.2, 2.6, '#2f9e4f', {thick: 0.01}), 0, 3.0, -1.9); for (const x of [-4, -1.4, 1.4, 4]) add(cyl(0.14, 0.14, 2.8, '#f2f0e6', {seg: 10, thick: 0.005}), x, 1.6, -0.9);
    add(box(9, 0.12, 2.4, '#e6dcc4', {thick: 0.004, edges: false}), 0, 0.24, -2.0); const dome = new THREE.Mesh(new THREE.SphereGeometry(1.6, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), toon('#2f9e4f')); dome.position.set(ox, 4.2, -5.8); G.add(dome);
    add(cyl(0.05, 0.05, 1.0, '#e6c45a', {seg: 6, thick: 0.002}), 0, 6.1, -5.8);
    for (let i = 0; i < 2; i++) { const c = addChar({palette: 'ojol', hat: 'none', seed: 2372 + i}, ox - 3 + i * 1.1, 0.3, -2.4); c.userData.pose = {sit: true}; c.position.y = 0.3; }
  }
  if (key === 'tambal_ban') {   // roadside tyre-patch stall: compressor, stacked tyres, hand-painted sign
    add(box(1.2, 0.8, 0.7, '#c43d32', {thick: 0.008}), 2.6, 0.6, -2.2); add(cyl(0.22, 0.22, 0.9, '#e0533d', {seg: 12, thick: 0.004}), 2.6, 1.25, -2.2);
    for (let i = 0; i < 4; i++) { const tr = cyl(0.36, 0.36, 0.14, '#1f1f24', {seg: 18, thick: 0.006}); add(tr, 3.9, 0.3 + i * 0.15, -2.3); }
    add(sign('TAMBAL BAN', 1.4, 0.5, {bg: '#f2c12e', fg: '#2b2b2e', w: 400, h: 140, font: 'bold 72px Arial'}), 3.4, 1.4, -1.5);
    addChar({palette: 'kaos', hat: 'cap', mustache: true, skin: '#a8774e', seed: 2375}, ox + 3.3, 0.2, -2.6);
  }
  }
  if (sepi) { for (let i = 0; i < 26; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.6 + r() * 0.7, 10, 8), toon(['#4f8a4a', '#5f9e4f', '#3f7a3e'][i % 3])); b.position.set(ox - 20 + i * 1.6 + r(), 0.5, -2.2 - r() * 4); b.scale.y = 0.75; G.add(b); } for (let i = 0; i < 9; i++) add(P.tree(1.2 + r() * 0.6, 2370 + i), -24 + i * 6 + r() * 2, 0.05, -7 - r() * 6); const hill = new THREE.Mesh(new THREE.SphereGeometry(40, 20, 12), toon('#7aa86a')); hill.position.set(ox + 10, -26, -80); G.add(hill); }
  const cols = kampung ? ['#e6c45a', '#d98b6a', '#9fc0d4', '#c9b79a', '#8fbf8a'] : ['#9fb4c8', '#c9b79a', '#7e98b0', '#d9cdb8', '#a3b8a0'];
  if (!sepi) for (let i = 0; i < 9; i++) for (const side of [-1, 1]) {
    const x = side * (7.5 + i * 6.4), h = kampung ? 3 + (i % 2) * 1.2 : 6 + ((i * 7) % 5) * 3;
    add(box(6, h, 5, cols[(i + (side > 0 ? 2 : 0)) % 5], {thick: 0.02}), x, h / 2, -6.2);
    if (kampung) add(box(6.4, 0.2, 1.4, ['#c43d32', '#2f6db3', '#4f8a4a'][i % 3], {thick: 0.01}), x, 2.7, -3.4);
    else for (let fy = 1.6; fy < h - 0.8; fy += 1.6) add(box(5.2, 0.7, 0.06, night ? '#ffe9b0' : '#cfe3ef', {thick: 0.004, edges: false}), x, fy, -3.68);
  }
  if (!sepi) for (let i = -8; i <= 8; i++) { const h = kampung ? 3.5 : 7 + ((i * 5 + 20) % 4) * 3; const bb = add(box(5.8, h, 4, cols[(i + 9) % 5], {thick: 0.02}), i * 6.6, h / 2, 14); bb.traverse((o) => { o.castShadow = false; }); }   // behind the camera: must not throw the whole road into shadow
  // Jakarta icon
  if (params.ikon === 'monas') { const m = new THREE.Group(); m.add(box(6, 2, 6, '#e8e2d0', {y: 1}), cyl(0.6, 1.4, 24, '#f2f0e6', {y: 14, seg: 12}), cyl(1.1, 0.6, 2, '#e6c45a', {y: 27, seg: 12})); m.add(new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.4, 10), new THREE.MeshBasicMaterial({color: '#ffd24a', toneMapped: false}))); m.children[3].position.y = 29.2; add(m, -14, 0, -70); }
  let krl = null;
  if (params.ikon === 'krl') { add(box(140, 0.6, 2.4, '#b8b4aa', {thick: 0.01}), 0, 6.5, -12); for (let i = -6; i <= 6; i++) add(box(1, 6.3, 1, '#a8a49a', {thick: 0.01}), i * 10, 3.15, -12);
    krl = new THREE.Group(); for (let i = 0; i < 4; i++) { krl.add(box(9.5, 2.6, 2.4, '#f2f0e6', {x: i * 10, y: 8.1})); krl.add(box(9.5, 0.4, 2.42, '#c43d32', {x: i * 10, y: 7.6, thick: 0.004})); } add(krl, -80, 0, -12); }
  if (params.ikon === 'flyover') {   // elevated road over the kerb side: drivers shelter underneath when it rains
    add(box(140, 0.9, 6, '#b8b4aa', {thick: 0.01}), 0, 5.6, 0.6); add(box(140, 0.45, 0.3, '#9a968c', {thick: 0.004}), 0, 6.25, 3.6);
    for (const x of [-13, -5, 5, 13]) add(box(1.2, 5.2, 1.2, '#a8a49a', {thick: 0.01}), x, 2.6, -2.6);
    for (let i = 0; i < 3; i++) { add(P.scooter(['#2f9e4f', '#c43d32', '#2f6db3'][i]), -4.6 + i * 1.5, 0.2, -1.5, 0); const c = addChar({palette: i === 1 ? 'kaos' : 'ojol', hat: 'helm', seed: 2378 + i}, ox - 4.4 + i * 1.5, 0.2, -1.0); c.scale.setScalar(0.92); }
  }
  if (params.ikon === 'jpo') { add(box(2.4, 0.4, 13, '#2f6db3', {thick: 0.01}), 6, 5.6, 4); for (const z of [-2.6, 10.6]) add(box(2.4, 5.4, 1.2, '#7a8a99', {thick: 0.01}), 6, 2.7, z); }
  // traffic: cars, angkot, bus, motors (static in macet, moving otherwise)
  const macet = params.macet === true || params.macet === 'true';
  const traffic = [];
  const carCol = ['#e0533d', '#f2f0e6', '#2b2b2e', '#4f86b8', '#9a9a9a', '#e6c45a'];
  for (let i = 0; i < (macet ? 14 : 7); i++) {
    const lane = (i % 2 || spbu) ? 3.3 : 1.3; const x = -30 + i * (macet ? 4.6 : 9) + r() * 2;
    const kind = i % 5 === 0 ? P.angkot('#2f9e8f') : i % 7 === 3 ? P.bus('#2f6db3') : P.car(carCol[i % carCol.length]);
    kind.rotation.y = lane > 2 ? Math.PI : 0; add(kind, x, 0.05, lane); traffic.push({o: kind, big: i % 7 === 3, x0: x, lane, v: (lane > 2 ? -1 : 1) * (macet ? 0.4 : 5 + r() * 3)});
  }
  for (let i = 0; i < (macet ? 8 : 4); i++) { const lane = 2.3 + (i % 2) * 2.0, back = lane > 3; const m = P.scooter(['#c43d32', '#2f6db3', '#2b2b2e', '#2f9e4f'][i % 4]); m.scale.setScalar(0.9); m.rotation.y = back ? Math.PI : 0; add(m, -22 + i * 6 + r() * 2, 0.05, lane); m.rotation.y = back ? Math.PI : 0; const rd = addChar({palette: ['kaos', 'ojol', 'navy', 'teal'][i % 4], hat: i % 2 ? 'helm' : 'cap', seed: 2320 + i}, 0, 0.3, 0); rd.scale.setScalar(0.85); rd.userData.pose = {sit: true}; traffic.push({o: m, rider: rd, x0: m.position.x - ox, lane, v: (back ? -1 : 1) * (macet ? 0.3 : 6), moto: true}); }
  for (const x of [-16, 0.5, 16]) G.add(lampPost(ox + x, 2.6, -0.2));
  if (!spbu) { add(P.tree(1.3, 2330), -5.6, 0.2, -1.4); add(P.tree(1.2, 2331), 5.6, 0.2, -1.4); add(P.trashCan(), 3.8, 0.2, -1.0); add(P.hydrant(), -3.6, 0.2, -0.6); } else { add(P.tree(1.3, 2330), -9.6, 0.2, -1.4); add(P.tree(1.2, 2331), 9.4, 0.2, -1.4); }
  if (!spbu) for (let i = 0; i < 4; i++) addChar({palette: ['kaos', 'teal', 'batik', 'pink'][i], hijab: i === 3 ? '#2f5d62' : null, hat: i === 2 ? 'peci' : 'none', seed: 2340 + i}, ox - 9 + i * 5.5 + r(), 0.2, -1.6 + r() * 0.6);
  const light = new THREE.Group(); light.add(box(0.12, 3.2, 0.12, '#2b2b2e', {y: 1.6}), box(0.4, 1.0, 0.3, '#2b2b2e', {y: 3.4}));
  const lamps = ['#e0533d', '#f2c12e', '#2f9e4f'].map((c, i) => { const l = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshBasicMaterial({color: c, toneMapped: false})); l.position.set(0, 3.72 - i * 0.3, 0.17); light.add(l); return l; });
  add(light, 9, 0.2, 0.2);
  clouds(G, ox, 5, 2350, {y: 42, z: -130, spread: 70, size: 7});
  const ns = nightSky(G, ox, 2351); ns.set(night);
  const AT = atmos(G, ox, W, {w: 46, d: 30, cz: 4, floodY: 0.28, floodW: 140, floodD: 14, since});
  // street life: power lines, cat, clothesline (kampung), steam (warteg/pasar), pedestrians (umbrellas when raining)
  if (!sepi) kabel(G, ox, -14, 14, -0.4, 6.4);
  const kucing = cat(['#d98b3a', '#2b2b2e', '#f2f0e6'][Math.floor(r() * 3)]); add(kucing, spbu ? -8.6 : -2.2, 0.2, -1.0, 0.4);
  const jem = kampung ? jemuran(4, 2380) : null; if (jem) add(jem, -10, 0.2, -2.6);
  const stm = (key === 'warteg' || key === 'pasar') ? steam(G, ox + 0.4, 1.4, -2.6) : null;
  const walk = sepi ? null : walkers(G, ox, -2.5, 3, 2390, {rainy: AT.rainy});
  const update = (t, key2, o) => {
    { const sr = since('sirene', t); const on = sr !== null || params.toko === 'pos_polisi'; const ph = Math.floor(t * 6) % 2; policeBars.forEach((b) => { b.userData.red.visible = !on || ph === 0; b.userData.blue.visible = !on || ph === 1; }); }
    const kl = since('klakson', t); const jolt = kl !== null && t - kl < 0.6 ? Math.sin((t - kl) * 40) * 0.05 : 0;
    const red = since('lampu_merah', t) !== null || macet;
    lamps.forEach((l, i) => { l.visible = red ? i === 0 : i === 2; });
    const camZ = o && o.cam ? o.cam.position.z : 99;
    for (const q of traffic) {
      // never let a car/bus drive between the camera and the people when filming the shop side
      q.o.visible = !(camZ < 5.2 && q.lane < camZ + 2.2); /* a bus is 2.5 m wide: keep the camera out of it */ if (q.rider) q.rider.visible = q.o.visible; let x = q.x0 + q.v * (red && !macet ? Math.min(t, 1) : t); x = ((x + 60) % 120 + 120) % 120 - 60; q.o.position.set(ox + x, 0.05 + jolt, q.lane); if (q.big && camZ > 8 && Math.abs(x - (o.cam.position.x - ox)) < 10) q.o.visible = false;   /* a bus must not cover a wide shot */ if (q.rider) q.rider.position.set(ox + x - 0.2 * Math.sign(q.v), 0.3 + jolt + Math.sin(t * 13 + q.x0) * 0.006, q.lane + 0.02); if (q.moto) q.o.userData.wheels.forEach((w) => { w.rotation.z = -(x * Math.sign(q.v)) / 0.29; }); }
    for (const q of queue) { const dx = q.creep ? Math.min(0.5, Math.max(0, (t % 6) - 3) * 0.25) : 0; q.o.position.set(ox + q.x0 + dx, q.o.position.y, q.z); if (q.rd) { q.rd.position.set(ox + q.x0 + dx - 0.18, q.o.position.y + 0.25 + Math.sin(t * 2 + q.x0) * 0.004, q.z + 0.02); q.rd.visible = !(camZ < q.z + 0.4); } q.o.visible = !(camZ < q.z + 0.4); }
    if (krl) { const k = since('krl_lewat', t); krl.position.x = ox + (k !== null ? -80 + (t - k) * 22 : -80 + ((t * 6) % 160)); }
    AT.update(t); if (jem) jem.userData.update(t); if (stm) stm(t); if (walk && o && o.cam) walk(t, o.cam.position);
    kucing.userData.tail.rotation.z = 0.6 + Math.sin(t * 3) * 0.3;
  };
  const focus = {
    luas: {p: [ox + 4, 4.8, 11.4], l: [ox, 1.8, -3]},
    jalan: {p: [ox - 0.2, 1.95, 10.2], l: [ox + 0.2, 1.3, 5.8]},
    motor: {p: [ox - 0.1, 1.65, 9.9], l: [ox + 0.15, 1.35, 5.8]},
    toko: {p: [ox + 0.9, 2.3, 4.2], l: [ox, 2.0, -3]},
    trotoar: {p: [ox + 0.6, 1.75, 2.4], l: [ox + 0.2, 1.5, -1.4]},
    orang: {p: [ox + 0.6, 1.75, 2.4], l: [ox + 0.2, 1.5, -1.4]},
    langit: {p: [ox, 2, 10], l: [ox - 6, 12, -60]},
    semak: {p: [ox + 0.8, 1.7, 2.6], l: [ox, 1.0, -2.4]},
  };
  if (spbu) {   // Dimas waits in the queue (gap at x≈-0.4); cameras look across the line toward the pumps
    focus.jalan = {p: [ox - 3.2, 2.3, 5.0], l: [ox + 0.6, 1.2, 0.0]};
    focus.motor = {p: [ox - 0.9, 1.6, 4.4], l: [ox - 0.1, 1.2, 0.2]};
    focus.toko = {p: [ox - 3.0, 2.6, 6.8], l: [ox + 0.5, 2.0, -3.0]};
    focus.luas = {p: [ox - 8, 5.5, 11.4], l: [ox - 2, 1.4, -2]};
  }
  const SP = spbu ? {jalan: {x: ox + 1.4, z: 2.0, y: 0.05, w: 2.6, run: [1, 0, 0], dimas: {x: ox - 0.4, z: 0.7}}, motor: {x: ox + 1.2, z: 2.0, y: 0.05, w: 2.4, run: [1, 0, 0], dimas: {x: ox - 0.4, z: 0.7}}, luas: {x: ox + 0.4, z: 2.0, y: 0.05, w: 3, dimas: {x: ox - 0.4, z: 0.7}}} : {};
  return {focus, update, light: () => (night ? {preset: 'malam', pt: {c: '#ffd9a0', i: 6, pos: [ox, 3.2, 0], d: 14}} : skyLight(params.time, lightWeather(W))),
    spots: {default: {x: ox + 0.2, z: -1.2, y: 0.2, w: 2.6, dimas: {x: ox - 0.5, z: -0.6}}, trotoar: {x: ox + 0.4, z: -1.4, y: 0.2, w: 2.6, dimas: {x: ox - 0.5, z: -0.7}}, orang: {x: ox + 0.4, z: -1.4, y: 0.2, w: 2.6, dimas: {x: ox - 0.5, z: -0.7}}, toko: {x: ox + 0.4, z: -1.6, y: 0.2, w: 2.6, dimas: {x: ox - 0.5, z: -0.8}},
      jalan: {x: ox + 1.5, z: 5.8, y: 0.05, w: 3, run: [1, 0, 0], dimas: {x: ox - 0.4, z: 5.8}}, motor: {x: ox + 1.5, z: 5.8, y: 0.05, w: 3, run: [1, 0, 0], dimas: {x: ox - 0.3, z: 5.9}}, luas: {x: ox + 0.4, z: -1.4, y: 0.2, w: 3, dimas: {x: ox - 0.5, z: 5.8}}, semak: {x: ox + 0.3, z: -1.2, y: 0.2, w: 2, dimas: {x: ox - 0.4, z: -1.0}}, langit: {none: true}, ...SP}};
}
