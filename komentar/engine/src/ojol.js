// Everyday ojol life: hand-held props, cargo, roadside props and passenger accessories.
// Built from real driver routines (ngetem, antre resto, isi bensin, tambal ban, makan di warteg,
// angkut barang kebesaran, telepon customer soal titik jemput, hitung uang, tidur di motor).
import * as THREE from 'three';
import {toon, box, cyl, sign, ink} from './kit.js';

const g = () => new THREE.Group();
const mesh = (geo, c) => { const m = new THREE.Mesh(geo, toon(c)); ink(m, 0.01, false); return m; };

// ---- things held in a hand (origin = the hand)
export function foodBag(brand = 'AYAM GEPREK') {
  const s = g(); const b = box(0.3, 0.32, 0.18, '#f2e6cc', {y: -0.2, thick: 0.01}); s.add(b);
  const lab = sign(brand, 0.26, 0.11, {bg: '#e0533d', fg: '#fff6dc', w: 260, h: 110, font: 'bold 54px Arial', border: false}); lab.position.set(0, -0.2, 0.095); s.add(lab);
  s.add(box(0.03, 0.12, 0.02, '#c4793d', {x: -0.08, y: -0.01, thick: 0.004}), box(0.03, 0.12, 0.02, '#c4793d', {x: 0.08, y: -0.01, thick: 0.004}));
  return s;
}
export function kresek(c = '#e0533d', full = 1) {
  const s = g(); const m = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), toon(c)); m.scale.set(1, 1.15 * full, 0.8); m.position.y = -0.17; ink(m, 0.01, false); s.add(m);
  s.add(box(0.02, 0.08, 0.02, c, {x: -0.05, y: -0.02, thick: 0.003}), box(0.02, 0.08, 0.02, c, {x: 0.05, y: -0.02, thick: 0.003}));
  return s;
}
export function money(n = 4) {
  const s = g(); for (let i = 0; i < n; i++) { const b = box(0.2, 0.1, 0.006, ['#c9a3c9', '#8fbf8a', '#e6a0a0', '#9fc0d4'][i % 4], {thick: 0.003, edges: false}); b.position.set(i * 0.025, -0.02 + i * 0.012, 0.03 + i * 0.002); b.rotation.z = -0.4 + i * 0.22; s.add(b); }
  return s;
}
export function plate() {
  const s = g(); const p = cyl(0.17, 0.12, 0.04, '#f7f0de', {seg: 18, thick: 0.006}); p.rotation.x = Math.PI / 2; p.position.set(0, -0.05, 0.05); s.add(p);
  const rice = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), toon('#fbf7ee')); rice.scale.set(1, 0.7, 0.4); rice.position.set(-0.03, 0.0, 0.09); s.add(rice);
  const lauk = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), toon('#c4793d')); lauk.position.set(0.07, -0.01, 0.09); s.add(lauk);
  return s;
}
export function spoon() { const s = g(); s.add(box(0.025, 0.2, 0.012, '#c9c9c9', {y: -0.08, thick: 0.003, edges: false})); const h = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), toon('#c9c9c9')); h.scale.set(1, 1.3, 0.4); h.position.y = -0.19; s.add(h); return s; }
export function tissue() { return box(0.12, 0.09, 0.02, '#fbf7ee', {y: -0.03, thick: 0.004}); }
export function selfiePhone() { const s = g(); s.add(box(0.14, 0.26, 0.03, '#2b2b2e', {y: 0.08, thick: 0.004})); return s; }
export function handbag(c = '#7a4f73') { const s = g(); s.add(box(0.3, 0.22, 0.1, c, {y: -0.24, thick: 0.008})); const st = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 6, 16, Math.PI), toon(c)); st.position.y = -0.13; s.add(st); return s; }

// ---- worn on the body
export function ransel(c = '#2f5d9e') { const s = g(); s.add(box(0.44, 0.5, 0.2, c, {y: 0.98, z: -0.16, thick: 0.01}), box(0.34, 0.18, 0.08, new THREE.Color(c).multiplyScalar(0.8).getStyle(), {y: 0.86, z: -0.29, thick: 0.006})); return s; }

// ---- cargo strapped behind the rider (origin = rear seat)
export function cargo(kind = 'kardus') {
  const s = g();
  if (kind === 'galon') { for (let i = 0; i < 2; i++) { const gl = cyl(0.2, 0.2, 0.5, '#9fd3ef', {x: -0.05, y: 0.25 + i * 0.52, seg: 14, thick: 0.008}); gl.material = new THREE.MeshBasicMaterial({color: '#a9dcf3', transparent: true, opacity: 0.85}); s.add(gl); s.add(cyl(0.07, 0.07, 0.07, '#2f6db3', {x: -0.05, y: 0.54 + i * 0.52, seg: 10, thick: 0.004})); } }
  else if (kind === 'kasur') { const k = box(1.8, 0.28, 1.1, '#e88fb0', {y: 0.7, thick: 0.012}); k.rotation.z = 0.35; s.add(k); s.add(box(1.82, 0.04, 1.12, '#f6f2e6', {y: 0.86, thick: 0.004})); }
  else if (kind === 'pohon') { s.add(cyl(0.24, 0.18, 0.36, '#a8433a', {y: 0.18, seg: 12, thick: 0.008}), cyl(0.04, 0.05, 1.1, '#6b4a36', {y: 0.9, seg: 6, thick: 0.004})); for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), toon(['#4f8a4a', '#5f9e4f', '#3f7a3e'][i % 3])); l.position.set(Math.sin(i * 1.3) * 0.32, 1.45 + (i % 2) * 0.22, Math.cos(i * 1.3) * 0.2); ink(l, 0.01, false); s.add(l); } }
  else if (kind === 'roti') { for (let i = 0; i < 5; i++) s.add(box(0.7, 0.24, 0.52, i % 2 ? '#e6c45a' : '#d9a441', {y: 0.13 + i * 0.25, x: (i % 2) * 0.04, thick: 0.008})); s.add(sign('ROTI', 0.4, 0.14, {bg: '#c43d32', fg: '#fff6dc', w: 260, h: 90, font: 'bold 60px Arial', border: false})); s.children[s.children.length - 1].position.set(0, 0.62, 0.27); }
  else if (kind === 'kulkas') { s.add(box(0.62, 1.4, 0.6, '#f2f0e6', {y: 0.7, thick: 0.012}), box(0.04, 0.4, 0.04, '#9a9a9a', {x: 0.22, y: 0.95, z: 0.31, thick: 0.003}), box(0.6, 0.02, 0.02, '#9a9a9a', {y: 0.55, z: 0.31, thick: 0.002})); }
  else { for (let i = 0; i < 3; i++) s.add(box(0.62 - i * 0.08, 0.36, 0.5 - i * 0.05, '#c9a26b', {y: 0.18 + i * 0.37, thick: 0.008})); }
  // rope
  s.add(box(0.03, 0.03, 0.62, '#d9c27a', {y: 0.3, thick: 0.002, edges: false}));
  return s;
}

// ---- roadside props
export function fuelPump() {
  const s = g(); s.add(box(0.7, 1.6, 0.5, '#f2f0e6', {y: 0.8, thick: 0.01}), box(0.72, 0.3, 0.52, '#c43d32', {y: 1.5, thick: 0.006}));
  const scr = sign('Rp 10.000', 0.5, 0.2, {bg: '#163b2a', fg: '#7dff9e', w: 300, h: 110, font: 'bold 64px Arial', border: false}); scr.position.set(0, 1.12, 0.26); s.add(scr);
  s.add(box(0.1, 0.24, 0.08, '#2b2b2e', {x: 0.4, y: 0.95, thick: 0.004}));
  return s;
}
export function hose(len = 0.9) { const s = g(); const h = cyl(0.025, 0.025, len, '#2b2b2e', {seg: 6, thick: 0.002}); h.rotation.z = Math.PI / 2; h.position.x = -len / 2; s.add(h); s.add(box(0.14, 0.06, 0.06, '#e0533d', {x: -len, thick: 0.003})); return s; }
export function tirePump() { const s = g(); s.add(cyl(0.07, 0.07, 0.6, '#c43d32', {y: 0.3, seg: 10, thick: 0.004}), box(0.4, 0.04, 0.08, '#2b2b2e', {y: 0.62, thick: 0.003}), box(0.3, 0.03, 0.15, '#2b2b2e', {y: 0.015, thick: 0.002})); return s; }
export function stool(c = '#2f6db3') { const s = g(); s.add(cyl(0.2, 0.17, 0.05, c, {y: 0.42, seg: 14, thick: 0.004})); for (const [x, z] of [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]]) s.add(box(0.04, 0.42, 0.04, c, {x, y: 0.21, z, thick: 0.003})); return s; }
export function tableWarteg() { const s = g(); s.add(box(1.2, 0.06, 0.6, '#8a5a3b', {y: 0.72})); for (const [x, z] of [[-0.55, -0.25], [0.55, -0.25], [-0.55, 0.25], [0.55, 0.25]]) s.add(box(0.05, 0.72, 0.05, '#6b4a36', {x, y: 0.36, z, thick: 0.003})); s.add(cyl(0.06, 0.06, 0.16, '#d9a441', {x: 0.4, y: 0.83, seg: 8, thick: 0.003}), box(0.14, 0.1, 0.1, '#fbf7ee', {x: -0.4, y: 0.8, thick: 0.003})); return s; }
export function question() { const m = sign('?', 0.36, 0.42, {bg: '#f2c12e', fg: '#2b2b2e', w: 160, h: 190, font: 'bold 150px Arial'}); m.traverse((o) => { if (o.material) { o.material.depthTest = false; o.renderOrder = 18; } }); m.renderOrder = 18; return m; }

// accessories for a character from a LOOKS entry: {ransel, tas, kresek, hp, selfie}
export function dress(c, look = {}) {
  const U = c.userData; const out = {};
  if (look.ransel) { const r = ransel(look.ransel); U.body.add(r); out.ransel = r; }
  if (look.tas) { const h = handbag(look.tas); h.position.set(-0.085, -0.45, 0.04); U.armL.add(h); out.tas = h; }
  if (look.kresek) { const k = kresek('#e0533d'); k.position.set(0.085, -0.45, 0.04); U.armR.add(k); out.kresek = k; if (look.kresek > 1) { const k2 = kresek('#f2f0e6', 0.9); k2.position.set(-0.085, -0.45, 0.04); U.armL.add(k2); } }
  if ((look.hp || look.selfie) && !look.tongsis) { const p = selfiePhone(); p.position.set(0.085, -0.45, 0.05); U.armR.add(p); out.hp = p; }
  if (look.tongsis) { const t = new THREE.Group(); t.add(box(0.035, 0.9, 0.035, '#2b2b2e', {y: -0.42, thick: 0.002, edges: false}), box(0.18, 0.3, 0.035, '#2b2b2e', {y: -0.92, thick: 0.006})); /* extends beyond the hand, so a raised arm holds it up */ t.position.set(0.085, -0.45, 0.05); U.armR.add(t); out.tongsis = t; }
  if (look.bayi) { const b = new THREE.Group(); const bl = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), toon(look.bayi)); bl.scale.set(1.2, 0.9, 0.6); b.add(bl); const hd = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), toon('#f4dcc4')); hd.position.set(0.1, 0.1, 0.06); b.add(hd); b.position.set(0, 0.98, 0.12); U.body.add(b); out.bayi = b; }
  if (look.keranjang) { const k = new THREE.Group(); k.add(cyl(0.2, 0.15, 0.24, '#c4793d', {y: -0.28, seg: 12, thick: 0.006})); for (let i = 0; i < 4; i++) { const v = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), toon(['#4f8a4a', '#e0533d', '#f08a5d', '#6aa84f'][i])); v.position.set(-0.1 + i * 0.07, -0.13, 0.02); k.add(v); } k.position.set(-0.085, -0.45, 0.04); U.armL.add(k); out.keranjang = k; }
  if (look.berat) { U.body.scale.x = look.berat; }
  U.extras = {...look, ...out};
  return out;
}

// floating comedy icons over a character's head: hearts (cinta), light bulb (ide), flying cash (uang)
const flatMat = (c) => new THREE.MeshBasicMaterial({color: c, depthTest: false, transparent: true, toneMapped: false});
function heartShape(s = 0.12) {
  const h = new THREE.Shape(); h.moveTo(0, -s); h.bezierCurveTo(-s * 1.6, s * 0.2, -s * 0.8, s * 1.4, 0, s * 0.55); h.bezierCurveTo(s * 0.8, s * 1.4, s * 1.6, s * 0.2, 0, -s); return h;
}
export function fxIcons() {
  const G = new THREE.Group(); G.renderOrder = 19;
  const hearts = [0, 1, 2].map((i) => { const g = new THREE.Group(); const o = new THREE.Mesh(new THREE.ShapeGeometry(heartShape(0.15)), flatMat('#1a1414')); const m = new THREE.Mesh(new THREE.ShapeGeometry(heartShape(0.12)), flatMat('#e0533d')); m.position.z = 0.002; o.renderOrder = 19; m.renderOrder = 20; g.add(o, m); g.visible = false; G.add(g); return g; });
  const bulb = new THREE.Group();
  const b0 = new THREE.Mesh(new THREE.CircleGeometry(0.2, 20), flatMat('#1a1414')), b1 = new THREE.Mesh(new THREE.CircleGeometry(0.16, 20), flatMat('#ffd84d')); b1.position.z = 0.002;
  const base = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.12), flatMat('#7d8a8f')); base.position.set(0, -0.22, 0.002);
  bulb.add(b0, b1, base); for (let k = 0; k < 7; k++) { const a = Math.PI * (0.05 + k / 6 * 0.9); const r = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.025), flatMat('#ffd84d')); r.position.set(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.002); r.rotation.z = a; bulb.add(r); }
  bulb.children.forEach((m) => { m.renderOrder = 20; }); bulb.visible = false; G.add(bulb);
  const cash = [0, 1, 2, 3, 4, 5].map((i) => { const c = sign('Rp', 0.26, 0.13, {bg: i % 2 ? '#8fbf8a' : '#c9a3c9', fg: '#1a1414', w: 160, h: 80, font: 'bold 56px Arial'}); c.traverse((o) => { if (o.material) { o.material.depthTest = false; o.renderOrder = 20; } }); c.visible = false; G.add(c); return c; });
  return {G, hearts, bulb, cash};
}

// ---- law & order props
export function whistle() { const s = g(); s.add(cyl(0.035, 0.035, 0.1, '#c9ccd2', {seg: 10, thick: 0.003})); s.children[0].rotation.z = Math.PI / 2; s.position.y = -0.02; return s; }
export function notepad() { const s = g(); s.add(box(0.18, 0.24, 0.02, '#f6f2e6', {y: -0.06, thick: 0.004}), box(0.18, 0.04, 0.025, '#c43d32', {y: 0.05, thick: 0.002, edges: false})); return s; }
export function heldHelmet(c = '#2f9e4f') { const s = g(); const h = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), toon(c)); ink(h, 0.01, false); h.position.y = -0.12; s.add(h); s.add(box(0.36, 0.03, 0.3, '#1f1f24', {y: -0.13, thick: 0.002, edges: false})); return s; }
// patrol motorbike: white scooter with a red/blue light bar (flashes on the 'sirene' event)
export function lightBar() {
  const s = g(); s.add(box(0.5, 0.06, 0.12, '#2b2b2e', {thick: 0.003}));
  const red = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.09, 0.13), new THREE.MeshBasicMaterial({color: '#ff2b2b', toneMapped: false})); red.position.set(-0.13, 0.06, 0);
  const blue = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.09, 0.13), new THREE.MeshBasicMaterial({color: '#2b6bff', toneMapped: false})); blue.position.set(0.13, 0.06, 0);
  s.add(red, blue); s.userData = {red, blue}; return s;
}
