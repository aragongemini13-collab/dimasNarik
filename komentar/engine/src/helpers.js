import * as THREE from 'three';
import {INK, rng, toon, box, cyl, sign, paintTex, ink, ground, cloud, lampPost, facade, crate, signTex} from './kit.js';
import * as P from './props.js';
export const ease = (t, a, b) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
export const at = P.at;
export const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; }); return o; };
export const frac = (x) => ((x % 1) + 1) % 1;
export function seaMesh(x, z, w, d, color = '#2f7fb0', seg = 48) {
  const geo = new THREE.PlaneGeometry(w, d, seg, seg); geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, toon(color, null, {flatShading: true})); m.position.set(x, 0, z); m.receiveShadow = true;
  const pos = geo.attributes.position; const base = Float32Array.from(pos.array);
  m.userData.update = (t, amp = 1) => {
    for (let i = 0; i < pos.count; i++) {
      const px = base[i * 3], pz = base[i * 3 + 2];
      pos.array[i * 3 + 1] = (Math.sin(px * 0.35 + t * 1.3) * 0.16 + Math.cos(pz * 0.28 + t * 1.05) * 0.14 + Math.sin((px + pz) * 0.9 + t * 2.2) * 0.04) * amp;
    }
    pos.needsUpdate = true; geo.computeVertexNormals();
  };
  m.userData.update(0);
  return m;
}
export function palm(h = 6, seed = 1) {
  const g = new THREE.Group(); const r = rng(seed); const lean = (r() - 0.5) * 0.5;
  let x = 0, y = 0;
  for (let i = 0; i < 6; i++) { const s = cyl(0.16 - i * 0.012, 0.19 - i * 0.012, h / 6 + 0.05, '#8a6a46', {x, y: y + h / 12, seg: 8, thick: 0.012}); s.rotation.z = -lean * 0.4; g.add(s); y += h / 6; x += lean * 0.25 * (i / 5); }
  const leafShape = new THREE.Shape(); leafShape.moveTo(0, 0); leafShape.quadraticCurveTo(0.7, 0.32, 2.4, 0); leafShape.quadraticCurveTo(0.7, -0.32, 0, 0);
  const leafGeo = new THREE.ShapeGeometry(leafShape);
  for (let i = 0; i < 8; i++) {
    const L = new THREE.Mesh(leafGeo, toon(['#4f8a4a', '#5f9e4f', '#3f7a45'][i % 3], null, {side: THREE.DoubleSide}));
    const piv = new THREE.Group(); piv.position.set(x, y, 0); piv.rotation.y = i / 8 * Math.PI * 2 + r() * 0.3; L.rotation.x = Math.PI / 2; L.rotation.y = 0.45 + r() * 0.25; piv.add(L); ink(L, 0.015, false); g.add(piv);
  }
  for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), toon('#6b4a2e')); c.position.set(x + Math.cos(i * 2) * 0.18, y - 0.15, Math.sin(i * 2) * 0.18); g.add(c); }
  return g;
}
export function hut(seed = 1, stilts = false, broken = 0) {
  const g = new THREE.Group(); const y0 = stilts ? 1.0 : 0;
  if (stilts) for (const [x, z] of [[-1.3, -1], [1.3, -1], [-1.3, 1], [1.3, 1]]) g.add(cyl(0.08, 0.08, 1.1, '#6b4a2e', {x, y: 0.55, z, seg: 6, thick: 0.008}));
  const walls = box(3, 2, 2.4, ['#c9a46a', '#b8915a', '#d4b27a'][seed % 3], {y: y0 + 1, thick: 0.02}); g.add(walls);
  g.add(box(0.7, 1.3, 0.05, '#4a3424', {x: -0.5, y: y0 + 0.68, z: 1.22, thick: 0.008}));
  g.add(box(0.6, 0.5, 0.05, '#3a2c22', {x: 0.8, y: y0 + 1.2, z: 1.22, thick: 0.008}));
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.8, 4), toon('#a88a4a')); roof.rotation.y = Math.PI / 4; roof.scale.set(1.15, 1, 0.95); roof.position.y = y0 + 2.9; ink(roof, 0.02, true); g.add(roof);
  if (broken) { roof.rotation.z = 0.45 * broken; roof.position.x = 0.9 * broken; roof.position.y -= 0.7 * broken; walls.rotation.z = -0.12 * broken; }
  return g;
}
export function perahu(color = '#c43d32', sail = true) {
  const g = new THREE.Group();
  const hull = box(3.2, 0.45, 0.8, color, {y: 0.2, thick: 0.015}); hull.scale.set(1, 1, 1); g.add(hull);
  g.add(box(3.4, 0.08, 0.86, '#f2e6cc', {y: 0.44, thick: 0.008}));
  for (const z of [-1.2, 1.2]) { const o = cyl(0.07, 0.07, 3.0, '#d9c49a', {y: 0.15, z, seg: 6, thick: 0.006}); o.rotation.z = Math.PI / 2; g.add(o); g.add(box(0.06, 0.06, 1.2, '#6b4a2e', {x: 0.8, y: 0.35, z: z / 2, thick: 0.004}), box(0.06, 0.06, 1.2, '#6b4a2e', {x: -0.8, y: 0.35, z: z / 2, thick: 0.004})); }
  if (sail) {
    g.add(cyl(0.04, 0.04, 2.8, '#6b4a2e', {y: 1.8, seg: 6, thick: 0.005}));
    const s = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(1.5, 0), new THREE.Vector2(0, 2.2)]);
    const sm = new THREE.Mesh(new THREE.ShapeGeometry(s), toon('#f2e6cc', null, {side: THREE.DoubleSide})); sm.position.set(0.05, 0.6, 0); ink(sm, 0.01, false); g.add(sm);
  }
  return g;
}
export function volcano(r = 10, h = 9, seed = 3, green = '#5f8f4a') {
  const g = new THREE.Group(); const rr = rng(seed);
  const geo = new THREE.ConeGeometry(r, h, 28, 1, false);
  rr();
  geo.computeVertexNormals();
  const body = new THREE.Mesh(geo, toon(green, null, {flatShading: true})); body.position.y = h / 2 - 0.3; g.add(body);
  const capH = h * 0.32; const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.34, capH, 28, 1, true), toon('#7a5a46', null, {flatShading: true})); cap.position.y = h - capH / 2 - 0.29; cap.scale.setScalar(1.01); g.add(cap);
  const crater = new THREE.Mesh(new THREE.CircleGeometry(r * 0.12, 16), new THREE.MeshBasicMaterial({color: '#3a2420'})); crater.rotation.x = -Math.PI / 2; crater.position.y = h - 0.32; g.add(crater);
  g.userData.top = h - 0.3;
  return g;
}
// ash column made of puffs; grow(g 0..1) sets how tall/wide it has built up
export function ashColumn(H = 70, n = 46, seed = 7, col = '#6b6460', size = 1) {
  const g = new THREE.Group(); const r = rng(seed); const puffs = [];
  const mats = [toon(col), toon('#857c74'), toon('#57504c')];
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1);
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), mats[i % 3]); ink(m, 0.05, false);
    const spread = k > 0.75 ? (k - 0.75) * 4 : 0; // mushroom top
    puffs.push({m, k, ox: (r() - 0.5) * (2 + spread * 16) * size, oz: (r() - 0.5) * (2 + spread * 12) * size, s: (2.2 + k * 4 + spread * 5 + r() * 1.5) * size, ph: r() * 6});
    g.add(m);
  }
  g.userData.set = (grow, t) => {
    for (const q of puffs) {
      const vis = grow > q.k * 0.98; q.m.visible = vis;
      if (!vis) continue;
      const local = Math.min(1, (grow - q.k) * 4 + 0.25);
      q.m.position.set(q.ox * local, q.k * H * Math.min(1, grow * 1.05) + Math.sin(t * 0.7 + q.ph) * 0.4, q.oz * local);
      q.m.scale.setScalar(q.s * (0.45 + 0.55 * local) * (1 + Math.sin(t * 0.9 + q.ph) * 0.04));
    }
  };
  g.userData.set(0, 0);
  return g;
}
export function shockRing() {
  const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 6, 64), new THREE.MeshBasicMaterial({color: '#fff6dc', transparent: true}));
  m.rotation.x = -Math.PI / 2; return m;
}
export function tsunamiWave(len = 90) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, len, 20, 1, false, 0, Math.PI), toon('#2b6a96', null, {side: THREE.DoubleSide}));
  body.rotation.z = Math.PI / 2; body.rotation.y = Math.PI / 2; ink(body, 0.03, false); g.add(body);
  const foam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, len, 10), toon('#f4f8fa')); foam.rotation.z = Math.PI / 2; foam.position.set(0, 0.95, 0.3); g.add(foam);
  return g;
}
export function horse(color = '#7a4f33') {
  const g = new THREE.Group();
  g.add(box(1.6, 0.7, 0.55, color, {y: 1.25, thick: 0.015}));
  const neck = box(0.4, 0.8, 0.4, color, {x: 0.85, y: 1.75, thick: 0.012}); neck.rotation.z = -0.5; g.add(neck);
  g.add(box(0.7, 0.32, 0.32, color, {x: 1.25, y: 2.05, thick: 0.012}));
  g.add(box(0.1, 0.5, 0.42, '#2b1d17', {x: 0.8, y: 1.85, thick: 0.004}));
  const legs = [];
  for (const [x, z] of [[-0.6, -0.18], [-0.6, 0.18], [0.6, -0.18], [0.6, 0.18]]) { const lg = new THREE.Group(); lg.position.set(x, 0.95, z); lg.add(cyl(0.07, 0.06, 0.95, '#3a2a20', {y: -0.47, seg: 6, thick: 0.006})); g.add(lg); legs.push(lg); }
  const tail = box(0.1, 0.6, 0.1, '#2b1d17', {x: -0.85, y: 1.2, thick: 0.004}); tail.rotation.z = 0.4; g.add(tail);
  g.userData.legs = legs;
  return g;
}
export function fireWagon() {
  const g = new THREE.Group();
  g.add(box(3.2, 0.8, 1.4, '#c43d32', {y: 1.1, thick: 0.02}));
  g.add(box(3.4, 0.1, 1.5, '#e0b04a', {y: 1.55, thick: 0.008}));
  const ladder = new THREE.Group(); ladder.add(box(3.6, 0.06, 0.06, '#d9c49a', {z: -0.3}), box(3.6, 0.06, 0.06, '#d9c49a', {z: 0.3})); for (let i = 0; i < 9; i++) ladder.add(box(0.05, 0.05, 0.6, '#d9c49a', {x: -1.6 + i * 0.4, thick: 0.003})); ladder.position.y = 1.75; g.add(ladder);
  const bell = cyl(0.12, 0.26, 0.32, '#e0b04a', {x: 0.9, y: 2.15, seg: 14, thick: 0.01}); g.add(bell); g.add(box(0.05, 0.4, 0.05, '#3a3a3a', {x: 0.9, y: 1.85, thick: 0.003}));
  const wheels = [];
  for (const [x, z, rad] of [[-1.1, 0.78, 0.6], [-1.1, -0.78, 0.6], [1.1, 0.78, 0.45], [1.1, -0.78, 0.45]]) { const w = cyl(rad, rad, 0.1, '#3a2a20', {x, y: rad, z, seg: 14, thick: 0.01}); w.rotation.x = Math.PI / 2; g.add(w); wheels.push(w); }
  g.add(box(1.6, 0.05, 0.05, '#6b4a2e', {x: 2.2, y: 1.0, z: 0.25, thick: 0.003}), box(1.6, 0.05, 0.05, '#6b4a2e', {x: 2.2, y: 1.0, z: -0.25, thick: 0.003}));
  const h1 = horse('#7a4f33'); h1.position.set(3.4, 0, 0.45); g.add(h1);
  const h2 = horse('#f2e6cc'); h2.position.set(3.4, 0, -0.45); g.add(h2);
  g.userData.wheels = wheels; g.userData.horses = [h1, h2]; g.userData.bell = bell;
  return g;
}


// falling particles (snow, ash or rain) around a point; update(t) animates them
export function particles(cx, cz, {n = 900, w = 30, d = 30, h = 14, color = '#ffffff', size = 3, speed = 1.2, rain = false} = {}) {
  const r = rng(n + Math.round(cx));
  const base = []; for (let i = 0; i < n; i++) base.push([cx + (r() - 0.5) * w, r() * h, cz + (r() - 0.5) * d, r()]);
  let obj;
  if (rain) {
    const geo = new THREE.BufferGeometry(); const pos = new Float32Array(n * 6); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    obj = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({color, transparent: true, opacity: 0.55}));
    obj.userData.update = (t) => { for (let i = 0; i < n; i++) { const [x, y0, z] = base[i]; const y = ((y0 - t * speed * 9) % h + h) % h; pos.set([x, y, z, x - 0.08, y + 0.7, z], i * 6); } geo.attributes.position.needsUpdate = true; };
  } else {
    const geo = new THREE.BufferGeometry(); const pos = new Float32Array(n * 3); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    obj = new THREE.Points(geo, new THREE.PointsMaterial({color, size, sizeAttenuation: false, fog: false}));
    obj.userData.update = (t) => { for (let i = 0; i < n; i++) { const [x, y0, z, ph] = base[i]; const y = ((y0 - t * speed) % h + h) % h; pos.set([x + Math.sin(t * 0.8 + ph * 6) * 0.4, y, z], i * 3); } geo.attributes.position.needsUpdate = true; };
  }
  obj.position.set(0, 0, 0); obj.frustumCulled = false; obj.userData.cx = cx; obj.userData.update(0);
  return obj;
}
export function woodHouse(seed = 1, snowy = true) {
  const g = new THREE.Group(); const c = ['#8a5a3b', '#7a4f33', '#a86f4c', '#6b4a36'][seed % 4];
  g.add(box(4, 2.6, 3.2, c, {y: 1.3, thick: 0.02}));
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-2.4, 0), new THREE.Vector2(2.4, 0), new THREE.Vector2(0, 1.6)]), {depth: 3.8, bevelEnabled: false}), toon(snowy ? '#f4f6fa' : '#7a3b33'));
  roof.position.set(0, 2.6, -1.9); ink(roof, 0.02, true); g.add(roof);
  g.add(box(0.8, 1.6, 0.06, '#4a3424', {x: -0.9, y: 0.8, z: 1.62, thick: 0.006}));
  g.add(box(0.9, 0.7, 0.06, '#ffd58a', {x: 0.9, y: 1.5, z: 1.62, thick: 0.006}));
  g.add(box(0.4, 1.4, 0.4, '#6b6460', {x: 1.2, y: 3.6, z: -0.6, thick: 0.01}));
  return g;
}
export function bareTree(s = 1, seed = 1) {
  const g = new THREE.Group(); const r = rng(seed);
  g.add(cyl(0.12 * s, 0.2 * s, 3.2 * s, '#5a4030', {y: 1.6 * s, seg: 7, thick: 0.01}));
  for (let i = 0; i < 5; i++) { const b = cyl(0.04 * s, 0.07 * s, 1.4 * s, '#5a4030', {seg: 5, thick: 0.006}); b.position.set(0, (2 + r() * 1.2) * s, 0); b.rotation.set((r() - 0.5) * 1.6, r() * 6, 0.6 + r() * 0.5); g.add(b); }
  return g;
}
export function cornRow(len = 8, seed = 1, frozen = true) {
  const g = new THREE.Group(); const r = rng(seed);
  for (let i = 0; i < len * 2; i++) { const h = 1.1 + r() * 0.5; const st = cyl(0.03, 0.04, h, frozen ? '#9a8a6a' : '#6aa84f', {x: i * 0.5, y: h / 2, seg: 5, thick: 0.004}); st.rotation.z = (r() - 0.5) * 0.4; g.add(st); const lf = box(0.5, 0.04, 0.12, frozen ? '#c8bc98' : '#7fbf5f', {x: i * 0.5 + 0.15, y: h * 0.6, thick: 0.003, edges: false}); lf.rotation.z = -0.6; g.add(lf); }
  return g;
}


// ---------------------------------------------------------------- Smong pieces
export function stiltHouse(seed = 1, lit = false) {
  const g = hut(seed, true);
  if (lit) {
    const gw = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.42), new THREE.MeshBasicMaterial({color: '#ffcf7a'}));
    gw.position.set(0.8, 2.2, 1.26); g.add(gw);
  }
  return g;
}
export function oilLamp() {
  const g = new THREE.Group();
  g.add(cyl(0.1, 0.13, 0.16, '#c9a046', {y: 0.08, seg: 12, thick: 0.006}));
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), new THREE.MeshBasicMaterial({color: '#ffe3a0'})); glass.position.y = 0.3; glass.scale.y = 1.3; g.add(glass);
  g.add(cyl(0.06, 0.08, 0.06, '#c9a046', {y: 0.48, seg: 10, thick: 0.004}));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 10), new THREE.MeshBasicMaterial({color: '#ffb84a', transparent: true, opacity: 0.18, depthWrite: false})); halo.position.y = 0.3; g.add(halo);
  g.userData.glass = glass; g.userData.halo = halo;
  return g;
}
export function bonfire() {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) { const l = cyl(0.09, 0.09, 1.2, '#5a3a26', {seg: 7, thick: 0.006}); l.rotation.z = Math.PI / 2; l.rotation.y = i / 5 * Math.PI; l.position.y = 0.12; g.add(l); }
  for (let i = 0; i < 9; i++) { const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), toon('#7d7570')); s.position.set(Math.cos(i / 9 * 6.28) * 0.75, 0.08, Math.sin(i / 9 * 6.28) * 0.75); ink(s, 0.01, false); g.add(s); }
  const flames = [];
  for (const [x, z, r, h, c] of [[0, 0, 0.42, 1.3, '#ff6a1a'], [0.12, 0.05, 0.28, 1.0, '#ffa63a'], [-0.1, -0.05, 0.22, 0.8, '#ffe07a']]) { const f = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), new THREE.MeshBasicMaterial({color: c})); f.position.set(x, h / 2 + 0.1, z); f.userData.h = h; g.add(f); flames.push(f); }
  const halo = new THREE.Mesh(new THREE.SphereGeometry(1.4, 16, 12), new THREE.MeshBasicMaterial({color: '#ff9a3a', transparent: true, opacity: 0.12, depthWrite: false})); halo.position.y = 0.7; g.add(halo);
  g.userData.flames = flames; g.userData.halo = halo;
  return g;
}
export function musicNote(color = '#fff6dc') {
  const g = new THREE.Group();
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({color})); head.scale.set(1.3, 1, 0.5); g.add(head);
  const st = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.32, 0.02), new THREE.MeshBasicMaterial({color})); st.position.set(0.1, 0.16, 0); g.add(st);
  const fl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.02), new THREE.MeshBasicMaterial({color})); fl.position.set(0.15, 0.3, 0); fl.rotation.z = -0.5; g.add(fl);
  const back = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshBasicMaterial({color: INK})); back.scale.set(1.3, 1, 0.3); back.position.z = -0.02; g.add(back);
  return g;
}
export function fish(c = '#c9a046') {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), toon(c)); b.scale.set(1.6, 0.35, 0.7); ink(b, 0.01, false); g.add(b);
  const t = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.2, 4), toon(c)); t.rotation.z = Math.PI / 2; t.position.x = -0.33; t.scale.z = 0.3; g.add(t);
  return g;
}
export function umbrella(c1 = '#e0533d', c2 = '#f6ecd6') {
  const g = new THREE.Group(); g.add(cyl(0.04, 0.04, 2.4, '#d9c49a', {y: 1.2, seg: 6, thick: 0.004}));
  for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.6, 8, 1, true, i / 8 * Math.PI * 2, Math.PI / 4), toon(i % 2 ? c1 : c2, null, {side: THREE.DoubleSide})); m.position.y = 2.5; g.add(m); }
  return g;
}
export function lounger(c = '#2f5d62') { const g = new THREE.Group(); g.add(box(0.7, 0.08, 1.8, c, {y: 0.4, thick: 0.006})); const b = box(0.7, 0.08, 0.7, c, {y: 0.65, z: -0.85, thick: 0.006}); b.rotation.x = 0.8; g.add(b); for (const [x, z] of [[-0.3, -0.8], [0.3, -0.8], [-0.3, 0.8], [0.3, 0.8]]) g.add(box(0.05, 0.4, 0.05, '#d9c49a', {x, y: 0.2, z, thick: 0.003})); return g; }
export function hammock() {
  const g = new THREE.Group();
  for (const x of [-0.55, 0.55]) { const r = box(0.03, 1.35, 0.03, '#d9c49a', {x, y: -0.68, thick: 0.003}); g.add(r); }
  const cloth = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.25, 14, 1, true, Math.PI / 2, Math.PI), toon('#b8453a', null, {side: THREE.DoubleSide}));
  cloth.rotation.z = Math.PI / 2; cloth.position.y = -1.3; ink(cloth, 0.012, false); g.add(cloth);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.425, 0.425, 0.12, 14, 1, true, Math.PI / 2, Math.PI), toon('#e0b04a', null, {side: THREE.DoubleSide})); band.rotation.z = Math.PI / 2; band.position.set(0.3, -1.3, 0); g.add(band);
  const band2 = band.clone(); band2.position.x = -0.3; g.add(band2);
  return g;
}
export const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
export const texOf = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

// ---------------------------------------------------------------- world
// ---------------------------------------------------------------- BA9 pieces
export const glowMat = (c, o = 1) => new THREE.MeshBasicMaterial({color: c, transparent: true, opacity: o, depthWrite: false});
// jumbo jet, nose toward +x (generic livery, no logos)
export function jumbo({frost = false} = {}) {
  const g = new THREE.Group();
  const white = '#f2f0ea', navy = '#2f3f6b', grey = '#b9bcc4';
  const fus = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 16, 24), toon(white)); fus.rotation.z = Math.PI / 2; ink(fus, 0.03, false); g.add(fus);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), toon(white)); nose.scale.set(2.2, 1, 1); nose.position.x = 8; ink(nose, 0.03, false); g.add(nose);
  const hump = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), toon(white)); hump.scale.set(4.2, 0.75, 0.82); hump.position.set(5.6, 0.75, 0); ink(hump, 0.03, false); g.add(hump);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(1, 4, 24), toon(white)); tail.rotation.z = Math.PI / 2; tail.position.x = -10; tail.scale.set(1, 1, 1); ink(tail, 0.03, false); g.add(tail);
  const belly = new THREE.Mesh(new THREE.CylinderGeometry(1.01, 1.01, 16, 24, 1, true, Math.PI * 0.62, Math.PI * 0.76), toon(navy, null, {side: THREE.DoubleSide})); belly.rotation.z = Math.PI / 2; g.add(belly);
  for (const z of [-1.0, 1.0]) {
    const strip = box(14.5, 0.14, 0.03, '#2b3550', {x: -0.5, y: 0.25, z: z * 1.005, thick: 0.002, edges: false}); g.add(strip);
    const cheat = box(16, 0.06, 0.03, '#c43d32', {x: -1, y: -0.05, z: z * 1.0, thick: 0.002, edges: false}); g.add(cheat);
    const up = box(3.2, 0.12, 0.03, '#2b3550', {x: 5.6, y: 1.12, z: z * 0.83, thick: 0.002, edges: false}); g.add(up);
  }
  const cw = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.22, 1.2), new THREE.MeshBasicMaterial({color: frost ? '#9aa3ad' : '#1c2433'})); cw.position.set(9.0, 0.95, 0); cw.rotation.z = -0.35; g.add(cw);
  // wings
  const ws = new THREE.Shape(); ws.moveTo(0, 0); ws.lineTo(-5.5, 9.4); ws.lineTo(-6.8, 9.4); ws.lineTo(-4.6, 0); ws.closePath();
  const wgeo = new THREE.ExtrudeGeometry(ws, {depth: 0.25, bevelEnabled: false});
  for (const s of [1, -1]) { const w = new THREE.Mesh(wgeo, toon(grey)); w.rotation.x = s > 0 ? Math.PI / 2 : -Math.PI / 2; w.position.set(2.6, -0.45 + (s > 0 ? 0.25 : 0), 0); if (s < 0) w.position.y = -0.45; ink(w, 0.02, true); g.add(w); }
  // tailplane + fin
  const hs = new THREE.Shape(); hs.moveTo(0, 0); hs.lineTo(-2.2, 3.6); hs.lineTo(-3.0, 3.6); hs.lineTo(-2.4, 0); hs.closePath();
  const hgeo = new THREE.ExtrudeGeometry(hs, {depth: 0.15, bevelEnabled: false});
  for (const s of [1, -1]) { const h = new THREE.Mesh(hgeo, toon(grey)); h.rotation.x = s > 0 ? Math.PI / 2 : -Math.PI / 2; h.position.set(-8.4, 0.35 + (s > 0 ? 0.15 : 0), 0); ink(h, 0.015, true); g.add(h); }
  const fs = new THREE.Shape(); fs.moveTo(0, 0); fs.lineTo(-2.8, 4.6); fs.lineTo(-4.2, 4.6); fs.lineTo(-3.4, 0); fs.closePath();
  const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(fs, {depth: 0.2, bevelEnabled: false}), toon(navy)); fin.position.set(-8.0, 0.6, -0.1); ink(fin, 0.02, true); g.add(fin);
  // engines
  const fans = [], exh = [], glows = [], elmo = [];
  const engPos = [[1.2, -6.4], [2.4, -3.3], [2.4, 3.3], [1.2, 6.4]]; // 1..4 (left outer -> right outer, z+ = right side)
  engPos.forEach(([x, z]) => {
    const e = new THREE.Group(); e.position.set(x, -1.25, z);
    const nac = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.42, 2.4, 20, 1, true), toon(grey, null, {side: THREE.DoubleSide})); nac.rotation.z = Math.PI / 2; ink(nac, 0.015, false); e.add(nac);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.06, 8, 24), toon('#d8dade')); lip.rotation.y = Math.PI / 2; lip.position.x = 1.2; e.add(lip);
    const fan = new THREE.Group(); fan.position.x = 1.05;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.46, 24), new THREE.MeshBasicMaterial({color: '#2a2e36', side: THREE.DoubleSide})); disc.rotation.y = Math.PI / 2; fan.add(disc);
    for (let i = 0; i < 10; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.42, 0.07), new THREE.MeshBasicMaterial({color: '#8c929c'})); b.position.y = 0.21; const p = new THREE.Group(); p.add(b); p.rotation.x = i / 10 * Math.PI * 2; p.position.x = 0.01; fan.add(p); }
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.25, 12), new THREE.MeshBasicMaterial({color: '#e9e9e9'})); sp.rotation.z = -Math.PI / 2; sp.position.x = 0.1; fan.add(sp);
    e.add(fan); fans.push(fan);
    const ex = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.6, 16, 1, true), glowMat('#ff9a4a', 0.8)); ex.rotation.z = Math.PI / 2; ex.position.x = -2.0; e.add(ex); exh.push(ex);
    const gl = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 10), glowMat('#ffb070', 0.0)); gl.position.x = -0.2; gl.scale.set(2.2, 1, 1); e.add(gl); glows.push(gl);
    const pylon = box(1.6, 0.6, 0.12, grey, {x: 0.2, y: 0.55, thick: 0.008}); e.add(pylon);
    const el = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.05, 6, 24), glowMat('#8fd0ff', 0)); el.rotation.y = Math.PI / 2; el.position.x = 1.25; e.add(el); elmo.push(el);
    g.add(e);
  });
  // St. Elmo's fire on the nose + wing leading edges
  const nEl = new THREE.Mesh(new THREE.SphereGeometry(1.08, 20, 14), glowMat('#8fd0ff', 0)); nEl.scale.set(2.3, 1.05, 1.05); nEl.position.x = 8.05; g.add(nEl); elmo.push(nEl);
  for (const s of [1, -1]) { const le = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 11, 6), glowMat('#8fd0ff', 0)); le.position.set(2.6 - 2.75, -0.35, s * 4.7); le.rotation.x = Math.PI / 2; le.rotation.y = s * Math.atan(5.5 / 9.4); g.add(le); elmo.push(le); }
  // navigation lights
  const navR = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), new THREE.MeshBasicMaterial({color: '#ff4a3a'})); navR.position.set(-3.6, -0.3, -9.5); g.add(navR);
  const navG = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), new THREE.MeshBasicMaterial({color: '#4aff7a'})); navG.position.set(-3.6, -0.3, 9.5); g.add(navG);
  const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({color: '#ffffff'})); strobe.position.set(-3, -1.05, 0); g.add(strobe);
  const land = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({color: '#fff6dc'})); land.position.set(3.2, -0.6, -2.2); g.add(land);
  g.userData = {fans, exh, glows, elmo, strobe};
  g.userData.engines = (on, t, spin = 1) => { fans.forEach((f, i) => { f.rotation.x = t * 30 * spin * (0.3 + 0.7 * on[i]) + i; }); exh.forEach((e, i) => { e.visible = on[i] > 0.02; e.material.opacity = 0.75 * on[i] * (0.85 + 0.15 * Math.sin(t * 40 + i)); e.scale.set(1, 0.6 + 0.4 * on[i], 1); }); };
  g.userData.setElmo = (k, t) => { elmo.forEach((m, i) => { m.material.opacity = k * (0.25 + 0.2 * Math.sin(t * 23 + i * 1.7) + 0.15 * Math.sin(t * 61 + i)); m.visible = k > 0.01; }); };
  g.userData.blink = (t) => { strobe.visible = (t * 1.2) % 1 < 0.08; };
  return g;
}
export function cloudDeck(cx, y, n, seed, col = '#3a4a6a', spread = 260) {
  const g = new THREE.Group(); const r = rng(seed); const items = [];
  for (let i = 0; i < n; i++) { const c = cloud(0, 0, 0, 2 + r() * 2.5, col); c.position.set((r() - 0.5) * spread, (r() - 0.5) * 3, (r() - 0.5) * spread * 0.7); noShadow(c); g.add(c); items.push({c, x0: c.position.x}); }
  g.position.set(cx, y, 0); g.userData.items = items; g.userData.spread = spread;
  g.userData.scroll = (dx) => { for (const it of items) { it.c.position.x = ((((it.x0 - dx) + spread / 2) % spread + spread) % spread) - spread / 2; } };
  return g;
}
export function seat(c = '#2f4a7a') { const g = new THREE.Group(); g.add(box(0.62, 0.14, 0.6, c, {y: 0.45, thick: 0.006})); g.add(box(0.62, 0.95, 0.14, c, {y: 0.95, z: 0.28, thick: 0.006})); g.add(box(0.6, 0.16, 0.14, '#f2e6cc', {y: 1.35, z: 0.28, thick: 0.004})); return g; }

// ---------------------------------------------------------------- world
