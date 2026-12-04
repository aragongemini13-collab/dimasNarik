// Interiors: kelas, kantor, lab, rumah, ruang_kontrol, museum, perpustakaan, ruang_sidang. params.board = short text on the board/poster
import * as THREE from 'three';
import {toon, box, cyl, ink, paintTex, sign, rng} from '../kit.js';
import {mkCanvas, texOf} from '../helpers.js';
import * as P from '../props.js';

const WALLS = {kelas: '#3f8f8a', kantor: '#8a9fb3', lab: '#cfe0e6', rumah: '#d9b98a', ruang_kontrol: '#3a4a5a', museum: '#7a3b33', perpustakaan: '#4f6a45', ruang_sidang: '#6b4a3a'};
export function build(ctx) {
  const {ox, params, G, since} = ctx;
  const v = params.variant;
  const night = params.time === 'malam';
  const wt = paintTex(WALLS[v] || '#8a9fb3', {seed: 1301, stains: 8}); wt.repeat.set(3, 1);
  const room = new THREE.Mesh(new THREE.BoxGeometry(14, 5.4, 12), toon('#ffffff', wt, {side: THREE.BackSide})); room.position.set(ox, 2.7, 0); room.receiveShadow = true; G.add(room);
  const ft = paintTex(v === 'museum' || v === 'ruang_sidang' ? '#8a5a3b' : v === 'lab' || v === 'ruang_kontrol' ? '#9aa1ab' : '#b98a52', {seed: 1302, stripes: (g, W, H) => { g.strokeStyle = 'rgba(60,30,10,0.3)'; g.lineWidth = 2; for (let i = 0; i < 10; i++) { g.beginPath(); g.moveTo(0, i * H / 10); g.lineTo(W, i * H / 10); g.stroke(); } }}); ft.repeat.set(3, 3);
  const fl = new THREE.Mesh(new THREE.BoxGeometry(13.98, 0.1, 11.98), toon('#ffffff', ft)); fl.position.set(ox, 0, 0); fl.receiveShadow = true; G.add(fl);
  G.add(box(14, 1.0, 0.06, '#3a3030', {x: ox, y: 0.5, z: -5.96, thick: 0.002, edges: false}));
  // board / poster with text
  const text = String(params.board || '').slice(0, 26);
  const [bc, bg] = mkCanvas(1600, 800);
  const dark = v === 'kelas';
  bg.fillStyle = dark ? '#2f4a3a' : '#f2e6cc'; bg.fillRect(0, 0, 1600, 800);
  bg.fillStyle = dark ? '#f6f2e6' : '#351f22'; bg.textAlign = 'center';
  const words = text.split(' '); const lines = []; let cur = ''; for (const w of words) { if ((cur + ' ' + w).trim().length > 13) { lines.push(cur.trim()); cur = w; } else cur += ' ' + w; } if (cur.trim()) lines.push(cur.trim());
  const fs = lines.length > 1 ? 150 : 190; bg.font = `bold ${fs}px "Comic Sans MS", Arial`;
  lines.slice(0, 2).forEach((l, i) => bg.fillText(l, 800, 400 + (i - (Math.min(2, lines.length) - 1) / 2) * fs * 1.1 + fs * 0.35));
  bg.strokeStyle = dark ? '#f6f2e6' : '#351f22'; bg.lineWidth = 10; bg.strokeRect(30, 30, 1540, 740);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshBasicMaterial({map: texOf(bc)})); board.position.set(ox - 0.5, 2.8, -5.88); G.add(board);
  G.add(box(6.4, 3.4, 0.1, '#6b4a2e', {x: ox - 0.5, y: 2.8, z: -5.95, thick: 0.01}));
  const clock = P.wallClock(); clock.position.set(ox + 4.4, 4.3, -5.92); G.add(clock);
  const win = new THREE.Group(); win.add(box(2.6, 1.9, 0.1, '#f6f2e6', {thick: 0.008})); const sky = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.6), new THREE.MeshBasicMaterial({color: night ? '#1a2744' : '#a9d8ff'})); sky.position.z = 0.06; win.add(sky); win.rotation.y = -Math.PI / 2; win.position.set(ox + 6.95, 2.8, -1.5); G.add(win);
  const lampS = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 0.3), new THREE.MeshBasicMaterial({color: '#fff6dc'})); lampS.position.set(ox, 5.3, 0); G.add(lampS);
  const r = rng(1310);
  const add = (o, x, y, z, ry = 0) => { o.position.set(ox + x, y, z); o.rotation.y = ry; G.add(o); return o; };
  const blink = [];
  if (v === 'kelas') { for (let rr = 0; rr < 3; rr++) for (let c = 0; c < 3; c++) { const d = P.desk(1.4, '#c98f6b'); d.scale.set(0.9, 0.6, 0.6); add(d, -3 + c * 2.6, 0.05, -1.4 + rr * 2.0); } add(P.poster('SIAGA BENCANA', 1.4, 1.8, '#ffd66b'), 4.6, 2.6, -5.9); const flag = new THREE.Group(); flag.add(box(1.2, 0.4, 0.04, '#d6312a', {y: 0.2, thick: 0.004}), box(1.2, 0.4, 0.04, '#f6f2e6', {y: -0.2, thick: 0.004})); add(flag, -0.5, 4.75, -5.9); add(P.bookshelf(3, 2.2, 2.0), -5.6, 0.05, -5.4); }
  if (v === 'kantor') { for (const [x, z] of [[-3, -2], [1.5, -2], [-3, 1.5], [1.5, 1.5]]) { add(P.desk(2.0), x, 0.05, z); add(P.chair(), x, 0.05, z + 0.9, Math.PI); add(P.papers(5, 1311 + x), x, 1.02, z); add(P.phone(), x + 0.6, 1.0, z - 0.1); } add(P.filingCabinet(), -6, 0.05, -5); add(P.filingCabinet('#6b7a80'), -5.2, 0.05, -5); add(P.deskLamp(), -2.4, 1.0, -2.2); add(P.radio(), 2.1, 1.0, 1.4); add(P.mug(), 1.0, 1.0, -1.8); }
  if (v === 'lab') { for (const z of [-2.5, 1.0]) { add(box(7, 1.0, 1.4, '#e8e2d4', {y: 0.5, thick: 0.01}), 0, 0, z); for (let i = 0; i < 6; i++) { const fl2 = new THREE.Group(); const c = ['#5fb8e0', '#e0533d', '#7ad17a', '#e0b04a'][i % 4]; fl2.add(cyl(0.12, 0.2, 0.35, '#d8eef6', {y: 0.18, seg: 10, thick: 0.004})); const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.18, 10), new THREE.MeshBasicMaterial({color: c})); liq.position.y = 0.1; fl2.add(liq); add(fl2, -3 + i * 1.2, 1.0, z); } } add(P.bookshelf(2, 2.4, 2.4), 5.4, 0.05, -5.3); add(P.poster('H₂O  NaCl', 1.6, 1.2, '#cfe0e6'), -4.6, 2.8, -5.9); }
  if (v === 'rumah') { add(P.rug(4, 3), 0, 0.06, 0.5); add(P.chair('#6b4a36'), -1.6, 0.05, 0, 0.4); add(P.chair('#6b4a36'), 1.6, 0.05, 0, -0.4); add(box(1.6, 0.7, 1.0, '#8a5a3b', {y: 0.35, thick: 0.01}), 0, 0, -0.4); add(P.radio(), 0, 0.72, -0.5); add(P.bookshelf(4, 2.0, 2.2), -5.4, 0.05, -5.3); add(P.deskLamp(), 0.5, 0.72, -0.5); add(box(2.6, 1.0, 1.0, '#a8433a', {y: 0.5, thick: 0.01}), 4.5, 0, -4.8); }
  if (v === 'ruang_kontrol') { for (let i = 0; i < 5; i++) { const sc = new THREE.Group(); sc.add(box(1.8, 1.1, 0.12, '#1c2433', {thick: 0.006})); const s2 = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.9), new THREE.MeshBasicMaterial({color: ['#2f8f6a', '#2f6db3', '#c9a046', '#2f8f6a', '#b8453a'][i]})); s2.position.z = 0.07; sc.add(s2); blink.push(s2); add(sc, -4 + i * 2, 3.6, -5.8); } for (const x of [-3, 0, 3]) { add(box(2.6, 1.0, 1.0, '#4a5466', {y: 0.5, thick: 0.01}), x, 0, -2.6); const mon = P.tvMonitor(''); add(mon, x, 1.0, -2.8); } add(P.wallClock(), 4.4, 4.3, -5.9); }
  if (v === 'museum') { for (const [x, z] of [[-3, -1], [0, 1], [3, -1]]) { add(box(1.0, 1.1, 1.0, '#f2e6cc', {y: 0.55, thick: 0.01}), x, 0, z); const art = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4, 0), toon(['#c9a046', '#7a7470', '#a8543f'][(x + 3) % 3])); art.position.y = 1.5; ink(art, 0.012, false); add(art, x, 0, z); } for (let i = 0; i < 3; i++) { const fr = sign('', 1.6, 1.2, {bg: ['#c9a046', '#5a7a8a', '#a8543f'][i], w: 320, h: 240}); add(fr, -5 + i * 5, 2.8, -5.9); } }
  if (v === 'perpustakaan') { for (let i = 0; i < 5; i++) add(P.bookshelf(1320 + i, 2.4, 2.8), -5.2 + i * 2.6, 0.05, -5.3); for (const x of [-2, 2]) { add(P.desk(2.4, '#6b4a36'), x, 0.05, 1.2); add(P.deskLamp(), x - 0.6, 1.02, 1.0); add(P.papers(4, 1330 + x), x, 1.02, 1.3); } }
  if (v === 'ruang_sidang') { add(box(8, 0.12, 2.4, '#6b4a36', {y: 1.0, thick: 0.01}), 0, 0, 0.5); for (let i = 0; i < 6; i++) { add(P.chair('#5a3a26'), -3.5 + i * 1.4, 0.05, 2.1, Math.PI); add(P.papers(3, 1340 + i), -3.5 + i * 1.4, 1.07, 0.6); } const fl1 = P.flag('#c43d32', 1); add(fl1, -6, 0.05, -5); const fl2 = P.flag('#2f5d62', 2); add(fl2, 6, 0.05, -5); }
  const update = (t) => {
    const off = since('lampu_mati', t) !== null; lampS.visible = !off;
    const al = since('alarm', t); const red = al !== null && (t * 2) % 1 < 0.5; lampS.material.color.set(red ? '#ff3b2e' : '#fff6dc');
    blink.forEach((b, i) => { b.material.color.offsetHSL(0, 0, 0); b.visible = !(al !== null && (t * 3 + i) % 1 < 0.3); });
    const tg = since('gempa', t); room.rotation.z = tg !== null && t - tg < 2 ? Math.sin(t * 30) * 0.004 : 0;
  };
  const focus = {
    luas: {p: [ox + 5, 2.6, 5.4], l: [ox - 0.6, 1.8, -3.4]},
    meja: {p: [ox + 2.8, 2.2, 2.2], l: [ox - 0.5, 1.1, -1.4]},
    papan: {p: [ox + 0.6, 2.7, 1.6], l: [ox - 0.5, 2.7, -5.8]},
    orang: {p: [ox + 2.4, 1.9, 3.6], l: [ox, 1.4, 0.6]},
  };
  const lightName = () => { const tl = since('lampu_mati', 1e9); return night ? 'ruang_malam' : 'ruang'; };
  return {focus, update, light: lightName,
    spots: {default: {x: ox, z: 0.8, y: 0.05, w: 4}, orang: {x: ox, z: 0.8, y: 0.05, w: 3.4}, papan: {x: ox - 3.4, z: -4.4, y: 0.05, w: 1.5}, meja: {x: ox, z: -0.6, y: 0.05, w: 3.5}}};
}
