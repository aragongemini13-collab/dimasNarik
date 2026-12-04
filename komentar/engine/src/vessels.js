// ships for laut / pelabuhan scenes (deck at y = 1.3 in local units, bow toward +x)
import * as THREE from 'three';
import {toon, box, cyl, paintTex, ink, sign} from './kit.js';
import * as P from './props.js';
const deckTex = () => { const t = paintTex('#b98a52', {seed: 91, stripes: (g, W, H) => { g.strokeStyle = 'rgba(60,30,15,0.4)'; g.lineWidth = 2; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(0, i * H / 12); g.lineTo(W, i * H / 12); g.stroke(); } }}); t.repeat.set(5, 1); return t; };
function sail(w, h, c = '#f2ead6', belly = 0.6) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 6, 4), toon(c, null, {side: THREE.DoubleSide}));
  const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / (w / 2), y = p.getY(i) / (h / 2); p.setZ(i, (1 - x * x) * (1 - y * y * 0.3) * belly); } m.geometry.computeVertexNormals(); ink(m, 0.01, false); return m;
}
function rails(g, len, w, y) { for (const z of [-w / 2, w / 2]) { g.add(box(len, 0.08, 0.08, '#f2ead6', {y: y + 0.9, z, thick: 0.004})); for (let i = 0; i <= len; i += 1) g.add(box(0.05, 0.9, 0.05, '#f2ead6', {x: -len / 2 + i, y: y + 0.45, z, thick: 0.002, edges: false})); } }
export function steamShip(name = '') {
  const g = new THREE.Group();
  g.add(box(26, 1.6, 7, '#2b2b2e', {y: 0.4, thick: 0.03}), box(26.2, 0.25, 7.2, '#c43d32', {y: -0.25, thick: 0.01}));
  const bow = new THREE.Mesh(new THREE.ConeGeometry(3.5, 5, 4), toon('#2b2b2e')); bow.rotation.z = -Math.PI / 2; bow.rotation.x = Math.PI / 4; bow.scale.set(1, 1, 0.45); bow.position.set(15.4, 0.4, 0); g.add(bow);
  g.add(box(25.6, 0.1, 6.6, '#ffffff', {map: deckTex(), y: 1.25, thick: 0.005}));
  rails(g, 25, 6.6, 1.3);
  g.add(cyl(0.9, 0.9, 4.5, '#2b2b2e', {x: 4.5, y: 3.5, z: -1.2, seg: 16, thick: 0.02}), cyl(0.92, 0.92, 0.9, '#c43d32', {x: 4.5, y: 5.4, z: -1.2, seg: 16, thick: 0.01}));
  g.add(box(5, 2.0, 3.0, '#f2ead6', {x: -6.5, y: 2.3, z: -1.6, thick: 0.02}));
  for (let i = 0; i < 4; i++) g.add(box(0.7, 0.5, 0.05, '#2b2b2e', {x: -8.1 + i * 1.1, y: 2.6, z: -0.08, thick: 0.003}));
  for (const x of [-9, 9]) { g.add(cyl(0.12, 0.15, 12, '#7a5a3a', {x, y: 7, z: -0.8, seg: 8, thick: 0.01})); const s = sail(5, 4.2); s.position.set(x - 2.6, 8, -0.8); s.rotation.y = Math.PI / 2; g.add(s); }
  const buoy = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.13, 10, 24), toon('#e0533d')); buoy.position.set(-1.0, 2.0, 3.36); g.add(buoy);
  if (name) { const nm = sign(name.slice(0, 18), 2.8, 0.45, {bg: '#f2ead6', w: 700, h: 120, font: 'bold 76px Georgia, serif'}); nm.position.set(-6.5, 3.55, -0.05); g.add(nm); }
  for (const [x, z, c] of [[4.6, 1.8, '#8a5a3b'], [5.6, 2.2, '#6b6460'], [-10.5, 2.0, '#2f5d62']]) { const b = P.barrel(c); b.position.set(x, 1.3, z); g.add(b); }
  g.userData.smoke = new THREE.Vector3(4.5, 6.2, -1.2); g.userData.deck = 1.3; g.userData.len = 30;
  return g;
}
export function sailShip(c = '#6b4a2e') {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 2.4, 22, 16, 1, false, 0, Math.PI), toon(c, null, {side: THREE.DoubleSide})); hull.rotation.z = Math.PI / 2; hull.rotation.y = 0; hull.rotation.x = Math.PI; hull.position.y = 1.3; hull.scale.set(1, 1, 1); ink(hull, 0.02, false); g.add(hull);
  g.add(box(22, 0.12, 5.8, '#ffffff', {map: deckTex(), y: 1.3, thick: 0.005}));
  g.add(box(22.4, 0.3, 6.6, '#3a2a1e', {y: 1.25, thick: 0.01}));
  g.add(box(4, 1.8, 6, c, {x: -9, y: 2.2, thick: 0.02}));
  for (const [x, h] of [[-5, 13], [2, 15], [8, 11]]) { g.add(cyl(0.16, 0.2, h, '#5a3a26', {x, y: 1.3 + h / 2, seg: 8, thick: 0.01})); for (let j = 0; j < 3; j++) { const s = sail(6.2 - j * 1.2, 3.2, '#f2ead6', 0.9); s.position.set(x + 0.3, 3.8 + j * 3.6, 0); s.rotation.y = Math.PI / 2; g.add(s); } }
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.8), toon('#c43d32', null, {side: THREE.DoubleSide})); flag.position.set(2.7, 17.2, 0); g.add(flag);
  g.userData.deck = 1.35; g.userData.len = 24;
  return g;
}
export function containerShip() {
  const g = new THREE.Group();
  g.add(box(34, 3, 8, '#2f3f6b', {y: 0.6, thick: 0.03}), box(34.2, 0.6, 8.2, '#c43d32', {y: -0.7, thick: 0.01}));
  g.add(box(33.6, 0.1, 7.6, '#8a8f96', {y: 2.15, thick: 0.004}));
  const cols = ['#e0533d', '#2f6db3', '#e0b04a', '#2f5d62', '#c9ccd2'];
  for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) g.add(box(2.6, 1.3, 3.4, cols[(i * 3 + j + k) % 5], {x: -10 + i * 2.8, y: 2.85 + k * 1.32, z: (j - 0.5) * 3.6, thick: 0.01}));
  g.add(box(4, 6, 7, '#f2f0ea', {x: -14.5, y: 5.2, thick: 0.02}));
  for (let i = 0; i < 4; i++) g.add(box(3.6, 0.5, 0.05, '#1c2433', {x: -14.5, y: 7.4, z: 3.53, thick: 0.002, edges: false}));
  g.userData.deck = 2.2; g.userData.len = 36;
  return g;
}
export function iceberg(s = 1) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(6, 0), toon('#eef6fb', null, {flatShading: true})); m.scale.set(1.6, 1.2, 1); m.position.y = 2; ink(m, 0.04, false); g.add(m);
  const m2 = new THREE.Mesh(new THREE.IcosahedronGeometry(3.5, 0), toon('#d8eaf4', null, {flatShading: true})); m2.position.set(4, 5, 1); ink(m2, 0.03, false); g.add(m2);
  g.scale.setScalar(s); return g;
}
