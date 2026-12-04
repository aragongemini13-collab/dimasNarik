// Busy public-service hall (kelurahan / bank / rumah sakit / samsat): counters, number screen, queue rope, waiting chairs.
// events: nomor_naik (screen number goes up), loket_tutup ("ISTIRAHAT" sign on the counters), jam_cepat (clock spins)
import * as THREE from 'three';
import {INK, toon, box, cyl, sign, paintTex, ink, rng} from '../kit.js';
import {mkCanvas, texOf} from '../helpers.js';
import * as P from '../props.js';

const HEAD = {kelurahan: ['KANTOR KELURAHAN', '#2f5d9e'], bank: ['BANK RAKYAT SEJAHTERA', '#c43d32'], rumah_sakit: ['LOKET PENDAFTARAN PASIEN', '#2f8f6a'], samsat: ['KANTOR SAMSAT', '#d9a441']};
function canvasPlane(cw, ch, w, h, draw) {
  const [c, g] = mkCanvas(cw, ch); const tex = texOf(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map: tex, transparent: true, toneMapped: false}));
  m.userData.redraw = (...a) => { g.clearRect(0, 0, cw, ch); draw(g, cw, ch, ...a); tex.needsUpdate = true; };
  m.userData.redraw(); return m;
}

export function build(ctx) {
  const {ox, params, G, since, addChar} = ctx;
  const [title, hc] = HEAD[params.jenis] || HEAD.kelurahan;
  const add = (o, x, y, z, ry = 0) => { o.position.set(ox + x, y, z); o.rotation.y = ry; G.add(o); return o; };
  // room
  const wt = paintTex('#bfe0db', {seed: 2101, stains: 12}); wt.repeat.set(3, 1);
  const room = new THREE.Mesh(new THREE.BoxGeometry(28, 6, 16), toon('#ffffff', wt, {side: THREE.BackSide})); room.position.set(ox + 1, 3, 0); room.receiveShadow = true; G.add(room);
  const ft = paintTex('#c9b79a', {seed: 2102, stripes: (g, W, H) => { g.strokeStyle = 'rgba(80,60,40,0.35)'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, i * H / 4); g.lineTo(W, i * H / 4); g.stroke(); g.beginPath(); g.moveTo(i * W / 4, 0); g.lineTo(i * W / 4, H); g.stroke(); } }}); ft.repeat.set(7, 4);
  const fl = new THREE.Mesh(new THREE.BoxGeometry(27.98, 0.1, 15.98), toon('#ffffff', ft)); fl.position.set(ox + 1, 0, 0); fl.receiveShadow = true; G.add(fl);
  add(box(27.9, 1.1, 0.08, '#a8764e', {thick: 0.01}), 1, 0.6, -7.94);
  // counters
  const shut = [];
  [-8, -4, 0].forEach((cx, i) => {
    add(box(3.4, 1.15, 0.8, '#8a5a3b'), cx, 0.58, -6.8); add(box(3.6, 0.1, 1.0, '#c99a6a', {thick: 0.02}), cx, 1.2, -6.8);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(3.3, 1.2, 0.04), new THREE.MeshBasicMaterial({color: '#cfe9f5', transparent: true, opacity: 0.28})); add(glass, cx, 1.85, -6.75);
    add(sign(`LOKET ${i + 1}`, 2.2, 0.62, {bg: ['#f2c12e', '#9fd0e6', '#f08a5d'][i], w: 560, h: 160, font: 'bold 104px Arial'}), cx, 3.05, -7.85);
    addChar({palette: 'putih', hijab: i === 0 ? '#2f5d9e' : null, glasses: i === 1, seed: 2110 + i}, ox + cx - 0.4, 0.05, -7.45);
    add(P.tvMonitor(''), cx + 0.9, 1.25, -7.0); add(P.papers(5, 2120 + i), cx - 0.9, 1.26, -6.7);
    const s = sign('ISTIRAHAT', 2.0, 0.7, {bg: '#c43d32', fg: '#fff4dc', w: 600, h: 210, font: 'bold 110px Arial'}); add(s, cx, 1.8, -6.6); s.visible = false; shut.push(s);
  });
  // number screen, header, posters, clock, door, ticket machine
  const screen = canvasPlane(640, 280, 2.6, 1.14, (g, W, H, n = 80) => {
    g.fillStyle = '#1d2433'; g.fillRect(0, 0, W, H); g.strokeStyle = '#3b4560'; g.lineWidth = 16; g.strokeRect(8, 8, W - 16, H - 16);
    g.fillStyle = '#9fd0e6'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 40px Arial'; g.fillText('NOMOR ANTREAN', W / 2, 52);
    g.fillStyle = '#ff5a4a'; g.font = '900 150px "Arial Black", Arial'; g.fillText(String(n).padStart(3, '0'), W / 2, 168);
  }); add(screen, 0, 4.3, -7.9); add(box(2.9, 1.34, 0.1, '#2b2b2e', {thick: 0.02}), 0, 4.3, -7.96);
  add(sign(title, 9.5, 0.9, {bg: hc, fg: '#fff4dc', w: 1400, h: 132, font: 'bold 92px Arial', border: false}), -4, 5.35, -7.9);
  add(sign(String(params.board || 'BUDAYAKAN ANTRE').slice(0, 24), 2.4, 0.9, {bg: '#e6d39a', w: 640, h: 240, font: 'bold 80px Arial'}), 4.2, 3.3, -7.88);
  add(sign('DILARANG MENYEROBOT', 3.0, 0.62, {bg: '#c43d32', fg: '#fff4dc', w: 900, h: 186, font: 'bold 80px Arial'}), -10.5, 3.3, -7.88);
  const clock = canvasPlane(256, 256, 0.9, 0.9, (g, W, H, mins = 480) => {
    g.fillStyle = '#f7f0de'; g.strokeStyle = INK; g.lineWidth = 14; g.beginPath(); g.arc(128, 128, 118, 0, 7); g.fill(); g.stroke();
    g.lineWidth = 6; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.beginPath(); g.moveTo(128 + Math.sin(a) * 92, 128 - Math.cos(a) * 92); g.lineTo(128 + Math.sin(a) * 106, 128 - Math.cos(a) * 106); g.stroke(); }
    const hA = ((mins / 60) % 12) / 12 * Math.PI * 2, mA = (mins % 60) / 60 * Math.PI * 2;
    g.lineCap = 'round'; g.lineWidth = 12; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.sin(hA) * 55, 128 - Math.cos(hA) * 55); g.stroke();
    g.lineWidth = 7; g.strokeStyle = '#c43d32'; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.sin(mA) * 88, 128 - Math.cos(mA) * 88); g.stroke();
  }); add(clock, 8, 4.75, -7.88);
  add(sign('JAM LAYANAN 08.00 - 12.00', 3.2, 0.7, {bg: '#fff1b8', w: 960, h: 210, font: 'bold 76px Arial'}), 8, 3.65, -7.86);
  add(box(2.4, 3.2, 0.12, '#6b4a36', {thick: 0.02}), 12, 1.6, -7.9);
  add(new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.9), new THREE.MeshBasicMaterial({color: '#dff3fb'})), 12, 1.55, -7.83);
  add(sign('PINTU MASUK', 2.2, 0.5, {bg: '#4f8a4a', fg: '#fff4dc', w: 600, h: 136, font: 'bold 80px Arial'}), 12, 3.55, -7.86);
  const machine = new THREE.Group(); machine.add(box(0.8, 1.6, 0.6, '#c43d32', {y: 0.8}), box(0.6, 0.45, 0.04, '#9fd0e6', {y: 1.25, z: 0.31, thick: 0.01}));
  const ms = sign('AMBIL NOMOR', 1.2, 0.36, {bg: '#fff4dc', w: 600, h: 180, font: 'bold 84px Arial'}); ms.position.set(0, 1.85, 0.05); machine.add(ms); add(machine, 13.6, 0.05, -4.6, -0.6);
  // queue rope
  for (let i = 0; i < 6; i++) { const x = 1.2 + i * 2; add(cyl(0.05, 0.05, 0.95, '#d9b44a', {seg: 10, thick: 0.008}), x, 0.5, -3.75); add(cyl(0.18, 0.18, 0.05, '#d9b44a', {seg: 14, thick: 0.008}), x, 0.05, -3.75); if (i < 5) { const r = cyl(0.025, 0.025, 2, '#c43d32', {seg: 8, thick: 0.004}); r.rotation.z = Math.PI / 2; add(r, x + 1, 0.88, -3.75); } }
  // standing queue extras (always there) + waiting chairs with seated people
  const r = rng(2130); const pals = ['teal', 'mustard', 'navy', 'red', 'pink', 'clerk', 'kaos', 'hijau', 'batik'];
  for (let i = 0; i < 4; i++) addChar({palette: pals[i], hijab: i === 2 ? '#7a4f73' : null, glasses: i === 1, seed: 2140 + i}, ox + 0.2 + i * 1.05, 0.05, i === 0 ? -5.9 : -4.6);
  for (let i = 0; i < 3; i++) addChar({palette: pals[4 + i], hat: i === 1 ? 'peci' : 'none', seed: 2150 + i}, ox + 8.6 + i * 1.05, 0.05, -4.6);
  for (const z of [-0.6, 1.3, 3.2]) {
    add(box(9.6, 0.08, 0.6, '#3e5a7a', {thick: 0.01}), -6.6, 0.5, z); add(box(9.6, 0.5, 0.08, '#3e5a7a', {thick: 0.01}), -6.6, 0.8, z - 0.28);
    for (let i = 0; i < 11; i++) { if (r() < 0.45) continue; const hj = r() > 0.75 ? ['#2f5d62', '#c4793d', '#7a4f73'][Math.floor(r() * 3)] : null; addChar({palette: pals[Math.floor(r() * pals.length)], hijab: hj, glasses: r() > 0.7, hat: hj ? 'none' : (r() > 0.8 ? 'peci' : 'none'), seed: 2160 + Math.floor(z * 10) + i}, ox - 11 + i * 0.88, -0.32, z + 0.18); }
  }
  const plant = () => { const p = new THREE.Group(); p.add(cyl(0.35, 0.28, 0.7, '#b35a3a', {y: 0.35})); for (let i = 0; i < 7; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), toon('#4f8a4a')); l.position.set(Math.cos(i * 1.7) * 0.3, 0.95 + (i % 3) * 0.28, Math.sin(i * 1.7) * 0.3); ink(l, 0.02, false); p.add(l); } return p; };
  for (const [x, z] of [[-12.4, -7.2], [2.2, -7.3], [10.4, -7.3], [14.3, -7.2], [14.3, 2.5], [-1.2, 4.6]]) add(plant(), x, 0.05, z);
  add(box(1.6, 0.45, 0.3, '#f2f0e6', {thick: 0.015}), 5.5, 5.2, -7.8);
  for (const x of [-9, -3, 3, 9]) for (const z of [-4, 2]) add(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 0.5), new THREE.MeshBasicMaterial({color: '#fff6dc', toneMapped: false})), x, 5.96, z);

  const count = (type, t) => { let n = 0; for (const s of ctx.shots) for (const e of s.events) if (e.type === type && ctx.T(s.key, e.at ?? 0) <= t) n++; return n; };
  let lastN = -1, lastC = -1;
  const update = (t) => {
    const n = 80 + count('nomor_naik', t); if (n !== lastN) { screen.userData.redraw(n); lastN = n; }
    const js = since('jam_cepat', t); const mins = 480 + (js !== null ? Math.min(200, (t - js) * 90) : 0) + Math.floor(t / 6);
    const mi = Math.round(mins); if (mi !== lastC) { clock.userData.redraw(mi); lastC = mi; }
    const sh = since('loket_tutup', t); shut.forEach((s, i) => { s.visible = sh !== null; if (sh !== null) s.scale.setScalar(Math.max(0.001, Math.min(1, (t - sh - i * 0.12) / 0.25))); });
  };
  const focus = {
    luas: {p: [ox + 2, 3.4, 5.0], l: [ox + 2.5, 2.2, -7]},
    antrean: {p: [ox + 4.6, 1.9, -0.4], l: [ox + 4.6, 1.5, -4.6]},
    orang: {p: [ox + 4.9, 1.85, -0.9], l: [ox + 4.9, 1.6, -4.2]},
    loket: {p: [ox - 1.2, 2.3, -1.4], l: [ox - 1.8, 2.0, -7.2]},
    mesin: {p: [ox + 10.6, 1.9, -1.0], l: [ox + 13.6, 1.3, -4.6]},
    kursi: {p: [ox - 6.4, 2.5, 7.2], l: [ox - 5.4, 1.3, 0.8]},
    jam: {p: [ox + 7.4, 3.8, -3.0], l: [ox + 8, 4.4, -7.9]},
  };
  return {focus, update, light: () => 'kantor_pelayanan',
    spots: {default: {x: ox + 4.6, z: -4.6, y: 0.05, w: 3.2, dimas: {x: ox + 4.6, z: -3.0}}, antrean: {x: ox + 4.6, z: -4.6, y: 0.05, w: 3.2, dimas: {x: ox + 4.6, z: -3.0}}, orang: {x: ox + 4.6, z: -4.6, y: 0.05, w: 3.2, dimas: {x: ox + 4.6, z: -3.6}},
      loket: {x: ox - 2.4, z: -5.4, y: 0.05, w: 1.6, dimas: {x: ox - 1.0, z: -4.4}}, mesin: {x: ox + 12, z: -3.6, y: 0.05, w: 1.6, dimas: {x: ox + 12.4, z: -3.2}}, kursi: {x: ox - 5.4, z: 4.4, y: 0.05, w: 3, dimas: {x: ox - 5.0, z: 4.6}}, luas: {x: ox + 4.6, z: -4.6, y: 0.05, w: 3.2, dimas: {x: ox + 4.6, z: -3.0}}, jam: {none: true}}};
}
