import * as THREE from 'three';
import {INK, rng} from './kit.js';

const inkMat = new THREE.MeshBasicMaterial({color: INK, side: THREE.DoubleSide});
const fillCache = new Map();
function fillMat(c) {
  if (!fillCache.has(c)) fillCache.set(c, new THREE.MeshBasicMaterial({color: c, side: THREE.DoubleSide}));
  return fillCache.get(c);
}

// polygon points -> flat fill + wobbly ink band behind it
function flat(pts, color, z, band = 0.022, seed = 1) {
  const g = new THREE.Group();
  const r = rng(seed);
  const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const fill = new THREE.Mesh(new THREE.ShapeGeometry(shape), fillMat(color));
  fill.position.z = z;
  // ink band: offset along vertex normals with slight wobble
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
    let tx = b[0] - a[0], ty = b[1] - a[1]; const L = Math.hypot(tx, ty) || 1; tx /= L; ty /= L;
    const w = band * (0.8 + r() * 0.45);
    out.push(new THREE.Vector2(p[0] + ty * w, p[1] - tx * w));
  }
  // make sure ink is outside: test orientation
  const area = pts.reduce((s, p, i) => s + p[0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * p[1], 0);
  let inkPts = out;
  if (area < 0) {
    inkPts = pts.map((p, i) => { const o = out[i]; return new THREE.Vector2(2 * p[0] - o.x, 2 * p[1] - o.y); });
  }
  const inkM = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(inkPts)), inkMat);
  inkM.position.z = z - 0.004;
  g.add(inkM, fill);
  return g;
}
function circlePts(cx, cy, rx, ry = rx, n = 28, a0 = 0, a1 = Math.PI * 2) {
  const p = []; for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / (n - (a1 - a0 >= 6.28 ? 0 : 1)); p.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); }
  return p;
}
function stick(x0, y0, x1, y1, w0, w1) {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
  const s = new THREE.Shape([
    new THREE.Vector2(x0 + nx * w0, y0 + ny * w0), new THREE.Vector2(x1 + nx * w1, y1 + ny * w1),
    new THREE.Vector2(x1 - nx * w1, y1 - ny * w1), new THREE.Vector2(x0 - nx * w0, y0 - ny * w0)]);
  return new THREE.Mesh(new THREE.ShapeGeometry(s), inkMat);
}

export const PALETTES = {
  engineer: {jacket: '#3e5a7a', jacket2: '#334c68', tie: '#b3392f', hair: '#4a3328'},
  student: {jacket: '#c4793d', jacket2: '#a9652f', tie: '#2f5d62', hair: '#2b1d17'},
  welder: {jacket: '#5f7d4f', jacket2: '#4f6a41', tie: '#d9a441', hair: '#5a3a26'},
  clerk: {jacket: '#7a4f73', jacket2: '#67425f', tie: '#e0b04a', hair: '#3b2a22'},
  official: {jacket: '#5a5f66', jacket2: '#4b4f55', tie: '#2f6db3', hair: '#8b8178'},
  red: {jacket: '#c8463a', jacket2: '#a93a30', tie: '#f2d36b', hair: '#3b2a22'},
  teal: {jacket: '#2f8f8a', jacket2: '#277873', tie: '#f07a2b', hair: '#2b1d17'},
  mustard: {jacket: '#d9a441', jacket2: '#bf8f36', tie: '#3e5a7a', hair: '#5a3a26'},
  pink: {jacket: '#d77a9c', jacket2: '#bf6687', tie: '#2f5d62', hair: '#6b4430'},
  navy: {jacket: '#2e3f6b', jacket2: '#26355a', tie: '#e0533d', hair: '#1f1a18'},
  koko: {jacket: '#f1ece0', jacket2: '#4a5d8a', tie: '#c9b98f', hair: '#1f1a18'},
  kokoGreen: {jacket: '#5f8f6a', jacket2: '#6b4a36', tie: '#e9dcb8', hair: '#2b1d17'},
  gamis: {jacket: '#c96f8f', jacket2: '#b35f7d', tie: '#c96f8f', hair: '#2b1d17'},
  gamisBlue: {jacket: '#5d7fb3', jacket2: '#4d6c9c', tie: '#5d7fb3', hair: '#2b1d17'},
  kaos: {jacket: '#d9a441', jacket2: '#3e5a7a', tie: '#d9a441', hair: '#3b2a22'},
  dimas: {jacket: '#2f9e4f', jacket2: '#25803f', tie: '#f2c12e', hair: '#1a1412'},
  batik: {jacket: '#a0582a', jacket2: '#83461f', tie: '#e8c25a', hair: '#3b2a22'},
  hijau: {jacket: '#5f9e6e', jacket2: '#4e855b', tie: '#f2e6cc', hair: '#2b1d17'},
  putih: {jacket: '#f2f0e6', jacket2: '#d8d5c8', tie: '#2f5d9e', hair: '#2b1d17'},
  ojol: {jacket: '#2f9e4f', jacket2: '#25803f', tie: '#2f9e4f', hair: '#1f1a18'},
  polisi: {jacket: '#7a5a3a', jacket2: '#4f3a28', tie: '#7a5a3a', hair: '#1f1a18'},
  dishub: {jacket: '#5aa0d0', jacket2: '#2e3f6b', tie: '#5aa0d0', hair: '#1f1a18'},
  satpolpp: {jacket: '#8a8456', jacket2: '#6b6640', tie: '#8a8456', hair: '#1f1a18'},
  hansip: {jacket: '#4f6b3a', jacket2: '#3e5530', tie: '#4f6b3a', hair: '#1f1a18'},
  damkar: {jacket: '#1f2f4f', jacket2: '#18243c', tie: '#1f2f4f', hair: '#1f1a18'},
  copet: {jacket: '#3a3a40', jacket2: '#2a2a2e', tie: '#3a3a40', hair: '#1a1412'},
};

export function character({palette = 'engineer', hat = 'none', glasses = false, seed = 1, scale = 1, tie = true, hijab = null, gamis = false, mustache = false, pattern = false, skin = '#f4ecdc', outfit = null, sunglasses = false, beard = false, masker = false} = {}) {
  const P = PALETTES[palette];
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  // legs (thin tapered sticks) + feet
  // each leg pivots at the hip so we can walk, run, sit on a motorbike
  const legs = [-1, 1].map((sd) => {
    const lg = new THREE.Group(); lg.position.set(0.09 * sd, 0.72, 0);
    lg.add(stick(0, 0, 0.01 * sd, -0.67, 0.03, 0.022));
    lg.add(flat(circlePts(0.04 * sd, -0.68, 0.09, 0.045), INK, 0.0, 0.004, seed + (sd > 0 ? 2 : 1)));
    body.add(lg); return lg;
  });
  const [legL, legR] = legs;
  if (gamis) {
    const dress = [[-0.2, 1.24], [0.2, 1.24], [0.3, 0.6], [0.34, 0.1], [-0.34, 0.1], [-0.3, 0.6]];
    body.add(flat(dress, P.jacket2, 0.006, 0.022, seed + 19));
  }
  // pear torso, two-tone
  const torso = [];
  for (let i = 0; i <= 20; i++) { const t = i / 20; const a = Math.PI * 2 * t; const y = 0.98 + Math.sin(a) * 0.29; const wid = 0.2 + 0.07 * (1 - (y - 0.69) / 0.58); torso.push([Math.cos(a) * wid, y]); }
  body.add(flat(torso, P.jacket, 0.01, 0.022, seed + 3));
  const lower = []; for (let i = 0; i <= 12; i++) { const a = Math.PI + Math.PI * i / 12; lower.push([Math.cos(a) * 0.255, 0.86 + Math.sin(a) * 0.17]); }
  body.add(flat(lower, P.jacket2, 0.015, 0.0, seed + 4));
  if (pattern) for (let i = 0; i < 14; i++) { const px = -0.17 + (i % 5) * 0.085 + (Math.floor(i / 5) % 2) * 0.04, py = 0.78 + Math.floor(i / 5) * 0.14; body.add(flat([[px, py + 0.035], [px + 0.03, py], [px, py - 0.035], [px - 0.03, py]], P.tie, 0.022, 0.006, seed + 60 + i)); }
  // pocket patch
  body.add(flat([[0.07, 0.98], [0.17, 0.98], [0.16, 0.9], [0.08, 0.9]], P.jacket2, 0.02, 0.008, seed + 5));
  if (tie) {
    // white collar + tie
    body.add(flat([[-0.11, 1.25], [0, 1.15], [0.11, 1.25], [0.0, 1.28]], '#fbf7ee', 0.025, 0.01, seed + 6));
    body.add(flat([[-0.025, 1.17], [0.025, 1.17], [0.04, 0.98], [0, 0.93], [-0.04, 0.98]], P.tie, 0.03, 0.008, seed + 7));
  } else if (!hijab) {
    // koko shirt: band collar + embroidered placket with buttons
    body.add(flat([[-0.1, 1.27], [0.1, 1.27], [0.09, 1.22], [-0.09, 1.22]], P.tie, 0.025, 0.008, seed + 6));
    body.add(flat([[-0.03, 1.22], [0.03, 1.22], [0.03, 0.9], [-0.03, 0.9]], P.tie, 0.026, 0.006, seed + 7));
    for (let i = 0; i < 3; i++) body.add(flat(circlePts(0, 1.16 - i * 0.09, 0.013), INK, 0.03, 0.0, seed + 30 + i));
  }
  // arms
  const armL = new THREE.Group(), armR = new THREE.Group();
  armL.position.set(-0.2, 1.17, 0.012); armR.position.set(0.2, 1.17, 0.012);
  armL.add(stick(0, 0, -0.08, -0.42, 0.026, 0.02)); armR.add(stick(0, 0, 0.08, -0.42, 0.026, 0.02));
  armL.add(flat(circlePts(-0.085, -0.45, 0.05), INK, 0.002, 0.0, seed + 8)); armR.add(flat(circlePts(0.085, -0.45, 0.05), INK, 0.002, 0.0, seed + 9));
  body.add(armL, armR);
  // head
  const head = new THREE.Group(); head.position.set(0, 1.56, 0.04); body.add(head);
  if (hijab) {
    const veil = circlePts(0, 0.03, 0.43, 0.42, 30, -0.15, Math.PI + 0.15);
    veil.push([-0.42, -0.2], [-0.46, -0.52], [0.46, -0.52], [0.42, -0.2]);
    head.add(flat(veil.reverse(), hijab, -0.02, 0.022, seed + 20));
  }
  head.add(flat(circlePts(0, 0, 0.33, 0.31, 36), skin, 0, 0.024, seed + 10));
  if (hijab) {
    // band of the veil framing the face
    const band = circlePts(0, 0.03, 0.37, 0.36, 20, 0.2, Math.PI - 0.2);
    band.push(...circlePts(0, 0.0, 0.3, 0.26, 20, Math.PI - 0.35, 0.35));
    head.add(flat(band, hijab, 0.012, 0.012, seed + 21));
  } else {
    // hair fringe
    const fringe = circlePts(0, 0, 0.335, 0.315, 18, 0.15, Math.PI - 0.15);
    fringe.push([-0.24, 0.17], [-0.1, 0.21], [0.04, 0.17], [0.18, 0.22], [0.3, 0.12]);
    head.add(flat(fringe.reverse(), P.hair, 0.01, 0.012, seed + 11));
  }
  // faces: normal (calm half-lidded eyes + tiny smile), kaget, kesal, senang, malu (normal + blush)
  const F = {licik: new THREE.Group(), normal: new THREE.Group(), kaget: new THREE.Group(), kesal: new THREE.Group(), senang: new THREE.Group(), tidur: new THREE.Group(), nangis: new THREE.Group(), bingung: new THREE.Group(), marah: new THREE.Group(), ngakak: new THREE.Group(), melongo: new THREE.Group()};
  const line = (g, pts, w = 0.008) => { for (let i = 0; i < pts.length - 1; i++) { const q = stick(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], w, w); q.position.z = 0.025; g.add(q); } };
  for (const ex of [-0.11, 0.11]) {
    for (const g of [F.normal, F.kesal]) {
      g.add(flat(circlePts(ex, -0.01, 0.055, 0.05, 14, Math.PI, Math.PI * 2), INK, 0.02, 0.0, seed + 12));
      const lid = stick(ex - 0.07, 0.01, ex + 0.07, 0.01, 0.009, 0.009); lid.position.z = 0.025; g.add(lid);
    }
    F.kaget.add(flat(circlePts(ex, 0.0, 0.085, 0.09, 18), '#ffffff', 0.02, 0.014, seed + 50));
    F.kaget.add(flat(circlePts(ex, -0.005, 0.03, 0.032, 12), INK, 0.026, 0.0, seed + 51));
    line(F.senang, circlePts(ex, -0.03, 0.06, 0.05, 9, Math.PI * 0.15, Math.PI * 0.85), 0.011);
    line(F.kesal, [[ex + 0.07 * Math.sign(ex), 0.12], [ex - 0.06 * Math.sign(ex), 0.06]], 0.013);
  }
  line(F.normal, circlePts(0, -0.11, 0.06, 0.035, 10, Math.PI * 1.15, Math.PI * 1.85));
  for (const ex of [-0.11, 0.11]) { line(F.tidur, circlePts(ex, 0.0, 0.055, 0.03, 9, Math.PI * 1.1, Math.PI * 1.9), 0.012); line(F.nangis, circlePts(ex, 0.02, 0.055, 0.03, 9, Math.PI * 1.1, Math.PI * 1.9), 0.012); F.nangis.add(flat([[ex - 0.02, -0.04], [ex + 0.02, -0.04], [ex + 0.03, -0.16], [ex, -0.2], [ex - 0.03, -0.16]], '#8fd3ff', 0.03, 0.006, seed + 80)); }
  F.tidur.add(flat(circlePts(0.02, -0.13, 0.03, 0.02, 10), '#7a2f35', 0.03, 0.006, seed + 81));
  line(F.nangis, circlePts(0, -0.17, 0.06, 0.035, 10, Math.PI * 0.15, Math.PI * 0.85));
  line(F.kesal, [[-0.06, -0.13], [0.06, -0.13]], 0.009);
  F.kaget.add(flat(circlePts(0, -0.15, 0.04, 0.055, 16), '#7a2f35', 0.03, 0.01, seed + 52));
  F.senang.add(flat([[-0.09, -0.08], [0.09, -0.08], ...circlePts(0, -0.08, 0.09, 0.09, 12, Math.PI * 2, Math.PI)], '#7a2f35', 0.03, 0.01, seed + 53));
  // licik: half-lidded eyes looking sideways, one-sided smirk (villains, penipu)
  for (const ex of [-0.11, 0.11]) { F.licik.add(flat(circlePts(ex + 0.02, -0.01, 0.055, 0.03, 12, Math.PI, Math.PI * 2), INK, 0.02, 0.0, seed + 94)); line(F.licik, [[ex - 0.07, 0.06], [ex + 0.07, 0.03]], 0.012); }
  line(F.licik, [[-0.07, -0.13], [0.02, -0.14], [0.09, -0.1]], 0.01);
  // bingung: one calm eye, one wide eye under a raised brow, wavy mouth
  F.bingung.add(flat(circlePts(-0.11, -0.01, 0.055, 0.05, 14, Math.PI, Math.PI * 2), INK, 0.02, 0.0, seed + 60));
  F.bingung.add(flat(circlePts(0.11, 0.0, 0.06, 0.065, 16), '#ffffff', 0.02, 0.012, seed + 61), flat(circlePts(0.11, -0.005, 0.026, 0.028, 10), INK, 0.026, 0.0, seed + 62));
  line(F.bingung, [[0.04, 0.13], [0.11, 0.16], [0.18, 0.13]], 0.011); line(F.bingung, [[-0.17, 0.08], [-0.05, 0.08]], 0.01);
  line(F.bingung, [[-0.07, -0.13], [-0.03, -0.11], [0.01, -0.14], [0.05, -0.12], [0.08, -0.13]], 0.009);
  // marah: slanted brows, gritted open mouth, anger vein on the forehead
  for (const ex of [-0.11, 0.11]) { F.marah.add(flat(circlePts(ex, -0.02, 0.05, 0.04, 12, Math.PI, Math.PI * 2), INK, 0.02, 0.0, seed + 63)); line(F.marah, [[ex + 0.08 * Math.sign(ex), 0.1], [ex - 0.05 * Math.sign(ex), 0.03]], 0.016); }
  F.marah.add(flat([[-0.08, -0.1], [0.08, -0.1], [0.07, -0.18], [-0.07, -0.18]], '#ffffff', 0.03, 0.01, seed + 64)); line(F.marah, [[-0.075, -0.14], [0.075, -0.14]], 0.006);
  for (const [a, b] of [[[0.15, 0.27], [0.23, 0.19]], [[0.15, 0.19], [0.23, 0.27]]]) { const v = stick(a[0], a[1], b[0], b[1], 0.018, 0.018); v.material = v.material.clone(); v.material.color.set('#e0533d'); v.position.z = 0.03; F.marah.add(v); }
  // ngakak: squeezed shut eyes (><), huge open mouth, tears of laughter
  for (const ex of [-0.11, 0.11]) { const sx = Math.sign(ex); line(F.ngakak, [[ex - 0.05 * sx, 0.04], [ex + 0.04 * sx, 0.0], [ex - 0.05 * sx, -0.04]], 0.012); F.ngakak.add(flat(circlePts(ex + 0.1 * sx, -0.02, 0.025, 0.03, 8), '#8fd3ff', 0.03, 0.004, seed + 65)); }
  F.ngakak.add(flat([[-0.12, -0.07], [0.12, -0.07], ...circlePts(0, -0.07, 0.12, 0.13, 14, Math.PI * 2, Math.PI)], '#7a2f35', 0.03, 0.012, seed + 66));
  F.ngakak.add(flat(circlePts(0, -0.16, 0.06, 0.03, 10), '#e06a6a', 0.032, 0.0, seed + 67));
  // melongo: tiny dot eyes, long dropped jaw
  for (const ex of [-0.11, 0.11]) F.melongo.add(flat(circlePts(ex, 0.0, 0.022, 0.022, 10), INK, 0.026, 0.0, seed + 68));
  F.melongo.add(flat(circlePts(0, -0.17, 0.035, 0.08, 14), '#7a2f35', 0.03, 0.01, seed + 69));
  const blushG = new THREE.Group(); for (const ex of [-0.2, 0.2]) blushG.add(flat(circlePts(ex, -0.08, 0.06, 0.035, 14), '#f08a8a', 0.021, 0.0, seed + 54));
  const sweat = flat([[0, 0.09], [0.045, -0.01], ...circlePts(0, -0.02, 0.045, 0.045, 10, 0, -Math.PI)], '#8fd3ff', 0.04, 0.01, seed + 55); sweat.position.set(0.33, 0.12, 0);
  const mark = new THREE.Group(); mark.add(flat([[-0.03, 0.62], [0.03, 0.62], [0.018, 0.4], [-0.018, 0.4]], '#e0533d', 0.05, 0.012, seed + 56), flat(circlePts(0, 0.34, 0.028), '#e0533d', 0.05, 0.012, seed + 57));
  const zzz = new THREE.Group();   // floating Z Z Z while sleeping
  [[0.36, 0.32, 0.07], [0.48, 0.48, 0.09], [0.62, 0.68, 0.11]].forEach(([x, y, z2], i) => { const zg = flat([[x - z2, y + z2], [x + z2, y + z2], [x + z2, y + z2 * 0.6], [x - z2 * 0.3, y - z2 * 0.6], [x + z2, y - z2 * 0.6], [x + z2, y - z2], [x - z2, y - z2], [x - z2, y - z2 * 0.6], [x + z2 * 0.3, y + z2 * 0.6], [x - z2, y + z2 * 0.6]], '#ffffff', 0.05, 0.014, seed + 90 + i); zzz.add(zg); });
  zzz.visible = false;
  for (const g of Object.values(F)) head.add(g); head.add(blushG, sweat, mark, zzz);
  const setFace = (name = 'normal') => { const f = name === 'malu' ? 'normal' : name; for (const [k, g] of Object.entries(F)) g.visible = k === (F[f] ? f : 'normal'); blushG.visible = name === 'malu'; zzz.visible = name === 'tidur'; };
  setFace('normal'); sweat.visible = false; mark.visible = false;
  // talking mouth (opens with root.userData.talk)
  const mouth = flat(circlePts(0, 0, 0.055, 0.045, 16), '#7a2f35', 0.03, 0.008, seed + 22);
  mouth.position.set(0, -0.12, 0); mouth.scale.set(1, 0.001, 1); head.add(mouth);
  if (mustache) head.add(flat([[-0.08, -0.07], [0.08, -0.07], [0.06, -0.095], [-0.06, -0.095]], P.hair, 0.028, 0.004, seed + 23));
  if (glasses) {
    for (const ex of [-0.11, 0.11]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.075, 0.095, 24), inkMat); ring.position.set(ex, -0.0, 0.03); head.add(ring);
    }
    const br = stick(-0.035, 0.0, 0.035, 0.0, 0.01, 0.01); br.position.z = 0.03; head.add(br);
  }
  if (hat === 'helm_putih') {   // police white helmet, dark visor, POLISI band
    head.add(flat(circlePts(0, 0.06, 0.38, 0.34, 24, -0.05, Math.PI + 0.05), '#f6f4ee', 0.035, 0.022, seed + 96));
    head.add(flat([[-0.36, 0.06], [0.36, 0.06], [0.33, -0.02], [-0.33, -0.02]], '#1f1f24', 0.038, 0.01, seed + 97));
    head.add(flat([[-0.3, 0.2], [0.3, 0.2], [0.3, 0.13], [-0.3, 0.13]], '#2e3f6b', 0.039, 0.0, seed + 98));
  } else if (hat === 'topi_polisi') {   // peaked service cap with gold badge
    head.add(flat([[-0.32, 0.18], [-0.28, 0.4], [0.3, 0.42], [0.32, 0.18]], '#4f3a28', 0.035, 0.016, seed + 99), flat([[-0.36, 0.18], [0.36, 0.18], [0.3, 0.1], [-0.3, 0.1]], '#1f1f24', 0.037, 0.008, seed + 100));
    head.add(flat(circlePts(0, 0.29, 0.05), '#d9a441', 0.038, 0.0, seed + 101));
  } else if (hat === 'baret') {   // beret (satpol PP / hansip)
    head.add(flat(circlePts(-0.04, 0.3, 0.34, 0.14, 18), '#2b2b30', 0.035, 0.016, seed + 102), flat(circlePts(-0.2, 0.3, 0.04), '#d9a441', 0.037, 0.0, seed + 103));
  } else if (hat === 'helm_damkar') {   // firefighter helmet with brim
    head.add(flat(circlePts(0, 0.1, 0.36, 0.34, 24, 0, Math.PI), '#f2c12e', 0.035, 0.02, seed + 104), flat([[-0.44, 0.12], [0.44, 0.12], [0.4, 0.06], [-0.4, 0.06]], '#f2c12e', 0.037, 0.01, seed + 105));
    head.add(flat([[-0.04, 0.42], [0.04, 0.42], [0.04, 0.14], [-0.04, 0.14]], '#c43d32', 0.038, 0.0, seed + 106));
  } else if (hat === 'kupluk') {   // dark beanie
    head.add(flat(circlePts(0, 0.14, 0.36, 0.3, 22, 0, Math.PI), '#2b2b30', 0.035, 0.02, seed + 107), flat([[-0.36, 0.16], [0.36, 0.16], [0.36, 0.08], [-0.36, 0.08]], '#3a3a40', 0.037, 0.008, seed + 108));
  } else if (hat === 'cap') {
    head.add(flat(circlePts(0, 0.17, 0.3, 0.13, 20, 0, Math.PI), P.jacket2, 0.035, 0.02, seed + 13));
    head.add(flat([[-0.05, 0.18], [0.42, 0.16], [0.42, 0.12], [-0.05, 0.13]], P.jacket2, 0.036, 0.02, seed + 14));
  } else if (hat === 'bowler') {
    head.add(flat(circlePts(0, 0.2, 0.24, 0.2, 20, 0, Math.PI), '#2e2a2b', 0.035, 0.02, seed + 15));
    head.add(flat([[-0.38, 0.2], [0.38, 0.2], [0.38, 0.15], [-0.38, 0.15]], '#2e2a2b', 0.036, 0.02, seed + 16));
  } else if (hat === 'peci') {
    head.add(flat([[-0.29, 0.15], [0.29, 0.15], [0.27, 0.36], [-0.27, 0.36]], '#1c1a1f', 0.035, 0.02, seed + 24));
    head.add(flat([[-0.27, 0.2], [0.27, 0.2], [0.27, 0.23], [-0.27, 0.23]], '#3a3540', 0.037, 0.0, seed + 25));
  } else if (hat === 'top') {
    head.add(flat([[-0.2, 0.2], [0.2, 0.2], [0.18, 0.62], [-0.18, 0.62]], '#2e2a2b', 0.035, 0.02, seed + 17));
    head.add(flat([[-0.36, 0.22], [0.36, 0.22], [0.36, 0.16], [-0.36, 0.16]], '#2e2a2b', 0.036, 0.02, seed + 18));
  } else if (hat === 'helm') {   // ojol half-face helmet with visor
    head.add(flat(circlePts(0, 0.06, 0.38, 0.33, 24, -0.05, Math.PI + 0.05), '#2f9e4f', 0.035, 0.022, seed + 26));
    head.add(flat([[-0.36, 0.06], [0.36, 0.06], [0.33, 0.0], [-0.33, 0.0]], '#1f1f24', 0.038, 0.01, seed + 27));
    head.add(flat([[-0.05, 0.36], [0.05, 0.36], [0.05, 0.12], [-0.05, 0.12]], '#f2c12e', 0.039, 0.0, seed + 28));
  } else if (hat === 'chef') {
    head.add(flat([[-0.24, 0.18], [0.24, 0.18], [0.24, 0.3], [-0.24, 0.3]], '#ffffff', 0.035, 0.016, seed + 29));
    for (const [x, y, rr] of [[-0.16, 0.46, 0.15], [0.0, 0.52, 0.17], [0.16, 0.46, 0.15]]) head.add(flat(circlePts(x, y, rr, rr, 16), '#ffffff', 0.034, 0.016, seed + 31));
  } else if (hat === 'blangkon') {
    head.add(flat(circlePts(0, 0.14, 0.33, 0.2, 20, 0, Math.PI), '#5a3a22', 0.035, 0.02, seed + 32));
    for (let i = 0; i < 5; i++) head.add(flat(circlePts(-0.2 + i * 0.1, 0.22, 0.025), '#d9a441', 0.037, 0.0, seed + 33 + i));
  } else if (hat === 'sanggul') {
    head.add(flat(circlePts(0, 0.36, 0.13, 0.11, 16), P.hair, -0.005, 0.016, seed + 38));
  } else if (hat === 'ikat_kepala') {   // runner's sweatband
    head.add(flat([[-0.31, 0.2], [0.31, 0.2], [0.31, 0.12], [-0.31, 0.12]], '#e0533d', 0.037, 0.008, seed + 84), flat([[0.28, 0.17], [0.44, 0.1], [0.42, 0.04], [0.28, 0.12]], '#e0533d', 0.037, 0.006, seed + 85));
  } else if (hat === 'wig') {   // cosplayer: bright spiky anime hair
    const spikes = [[-0.36, 0.05], [-0.42, 0.3], [-0.24, 0.24], [-0.22, 0.52], [-0.06, 0.34], [0.06, 0.6], [0.14, 0.34], [0.32, 0.5], [0.3, 0.24], [0.46, 0.28], [0.36, 0.04], [0.3, 0.16], [-0.3, 0.16]];
    head.add(flat(spikes, '#5fb6e8', -0.004, 0.02, seed + 86));
  } else if (hat === 'mahkota') {   // bridal siger: gold crown with points
    head.add(flat([[-0.3, 0.2], [-0.24, 0.42], [-0.12, 0.3], [0, 0.5], [0.12, 0.3], [0.24, 0.42], [0.3, 0.2]], '#d9a441', 0.036, 0.016, seed + 87));
    for (const x of [-0.14, 0, 0.14]) head.add(flat(circlePts(x, 0.27, 0.025), '#e0533d', 0.038, 0.0, seed + 88));
  } else if (hat === 'ondel') {   // ondel-ondel: big painted face + crown of flowers
    head.add(flat(circlePts(0, -0.02, 0.4, 0.42, 30), outfit === 'ondel_putih' ? '#f6efe2' : '#c43d32', 0.032, 0.022, seed + 39));
    for (let i = 0; i < 7; i++) head.add(flat(circlePts(-0.36 + i * 0.12, 0.42 + Math.sin(i) * 0.04, 0.07), ['#f2c12e', '#2f9e4f', '#e88fb0', '#2f86d6'][i % 4], 0.034, 0.012, seed + 40 + i));
    for (const ex of [-0.13, 0.13]) head.add(flat(circlePts(ex, 0.02, 0.07, 0.05), '#ffffff', 0.036, 0.01, seed + 48), flat(circlePts(ex, 0.02, 0.03), INK, 0.038, 0.0, seed + 49));
    head.add(flat([[-0.12, -0.18], [0.12, -0.18], [0.0, -0.24]], '#1f1f24', 0.038, 0.0, seed + 58));
  }
  if (sunglasses) {
    for (const ex of [-0.11, 0.11]) head.add(flat(circlePts(ex, -0.01, 0.09, 0.065, 16), '#141418', 0.042, 0.006, seed + 59));
    const br2 = stick(-0.03, 0.01, 0.03, 0.01, 0.012, 0.012); br2.position.z = 0.042; head.add(br2);
  }
  if (masker) head.add(flat([[-0.24, -0.02], [0.24, -0.02], [0.2, -0.24], [-0.2, -0.24]], masker === true ? '#2b2b30' : masker, 0.045, 0.012, seed + 95));
  if (beard) head.add(flat([...circlePts(0, -0.06, 0.3, 0.27, 16, Math.PI * 1.05, Math.PI * 1.95)], P.hair, 0.022, 0.006, seed + 61));
  // outfit overlays
  if (outfit === 'jas_dokter') {
    body.add(flat([[-0.27, 1.24], [-0.04, 1.24], [-0.06, 0.62], [-0.32, 0.62]], '#ffffff', 0.032, 0.018, seed + 62), flat([[0.04, 1.24], [0.27, 1.24], [0.32, 0.62], [0.06, 0.62]], '#ffffff', 0.032, 0.018, seed + 63));
    body.add(flat([[-0.2, 1.05], [-0.1, 1.05], [-0.1, 1.1]], '#2f8f8a', 0.034, 0.0, seed + 64));
  } else if (outfit === 'celemek') {
    body.add(flat([[-0.13, 1.18], [0.13, 1.18], [0.2, 0.72], [-0.2, 0.72]], '#f2f0e6', 0.034, 0.016, seed + 65), flat([[-0.09, 0.95], [0.09, 0.95], [0.09, 0.85], [-0.09, 0.85]], '#e0533d', 0.036, 0.004, seed + 66));
  } else if (outfit === 'jas_hujan') {
    const m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([[-0.32, 1.32], [0.32, 1.32], [0.38, 0.5], [-0.38, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)))), new THREE.MeshBasicMaterial({color: '#f2d23a', transparent: true, opacity: 0.78}));
    m.position.z = 0.04; body.add(m);
    head.add(flat(circlePts(0, 0.04, 0.4, 0.38, 24, -0.2, Math.PI + 0.2), '#f2d23a', -0.015, 0.02, seed + 67));
  } else if (outfit === 'polisi_lantas' || outfit === 'rompi_stabilo') {   // traffic police / Dishub: fluorescent vest with silver stripes
    const vc = '#c6f04a';
    body.add(flat([[-0.25, 1.2], [-0.06, 1.2], [-0.06, 0.72], [-0.27, 0.72]], vc, 0.032, 0.014, seed + 109), flat([[0.06, 1.2], [0.25, 1.2], [0.27, 0.72], [0.06, 0.72]], vc, 0.032, 0.014, seed + 110));
    for (const y of [0.95, 0.82]) body.add(flat([[-0.27, y], [0.27, y], [0.27, y - 0.035], [-0.27, y - 0.035]], '#e6e9ee', 0.034, 0.0, seed + 111));
    if (outfit === 'polisi_lantas') body.add(flat(circlePts(-0.15, 1.08, 0.035), '#d9a441', 0.035, 0.0, seed + 112));
  } else if (outfit === 'satpolpp' || outfit === 'hansip') {   // badge, shoulder patch, black belt
    body.add(flat(circlePts(-0.14, 1.06, 0.04), outfit === 'hansip' ? '#f2c12e' : '#d9a441', 0.034, 0.0, seed + 113), flat([[-0.28, 0.76], [0.28, 0.76], [0.28, 0.7], [-0.28, 0.7]], '#1f1f24', 0.034, 0.0, seed + 114));
    body.add(flat([[0.12, 1.12], [0.22, 1.12], [0.22, 1.02], [0.12, 1.02]], outfit === 'hansip' ? '#c43d32' : '#2e3f6b', 0.034, 0.0, seed + 115));
  } else if (outfit === 'damkar') {   // firefighter suit with reflective bands
    for (const y of [1.0, 0.8]) body.add(flat([[-0.28, y], [0.28, y], [0.28, y - 0.05], [-0.28, y - 0.05]], '#f2c12e', 0.034, 0.0, seed + 116 + y * 10));
  } else if (outfit === 'hoodie') {   // dark hoodie with front pocket and drawstrings
    body.add(flat([[-0.16, 0.92], [0.16, 0.92], [0.2, 0.76], [-0.2, 0.76]], '#2a2a2e', 0.034, 0.008, seed + 119));
    line(body, [[-0.05, 1.22], [-0.05, 1.08]], 0.008); line(body, [[0.05, 1.22], [0.05, 1.08]], 0.008);
  } else if (outfit === 'jaket_kulit') {   // open black leather jacket over a white tee
    body.add(flat([[-0.08, 1.24], [0.08, 1.24], [0.08, 0.72], [-0.08, 0.72]], '#f2f0e6', 0.033, 0.006, seed + 120));
    body.add(flat([[-0.26, 1.24], [-0.08, 1.24], [-0.1, 0.72], [-0.29, 0.72]], '#1c1c20', 0.034, 0.012, seed + 121), flat([[0.08, 1.24], [0.26, 1.24], [0.29, 0.72], [0.1, 0.72]], '#1c1c20', 0.034, 0.012, seed + 122));
  } else if (outfit === 'rompi') {   // tukang parkir orange vest with reflective stripes
    body.add(flat([[-0.25, 1.2], [-0.06, 1.2], [-0.06, 0.72], [-0.27, 0.72]], '#f08a2e', 0.032, 0.014, seed + 68), flat([[0.06, 1.2], [0.25, 1.2], [0.27, 0.72], [0.06, 0.72]], '#f08a2e', 0.032, 0.014, seed + 69));
    for (const y of [0.95, 0.82]) body.add(flat([[-0.27, y], [0.27, y], [0.27, y - 0.035], [-0.27, y - 0.035]], '#f6f3d0', 0.034, 0.0, seed + 70));
  } else if (outfit === 'pengantin') {   // beskap: dark jacket with gold buttons
    body.add(flat([[-0.24, 1.26], [0.24, 1.26], [0.28, 0.7], [-0.28, 0.7]], '#1f1f24', 0.031, 0.018, seed + 71));
    for (let i = 0; i < 4; i++) body.add(flat(circlePts(0.05, 1.15 - i * 0.1, 0.018), '#d9a441', 0.034, 0.0, seed + 72 + i));
    body.add(flat([[-0.3, 0.72], [0.3, 0.72], [0.34, 0.1], [-0.34, 0.1]], '#7a4b2a', 0.005, 0.02, seed + 77));
  } else if (outfit === 'seragam') {   // school uniform: white shirt, red/grey bottom
    body.add(flat([[-0.26, 1.24], [0.26, 1.24], [0.28, 0.82], [-0.28, 0.82]], '#fbf7ee', 0.031, 0.016, seed + 78));
  } else if (outfit === 'olahraga') {   // running singlet with a number bib
    body.add(flat([[-0.2, 1.24], [0.2, 1.24], [0.27, 0.74], [-0.27, 0.74]], '#2f86d6', 0.031, 0.016, seed + 89), flat([[-0.12, 1.06], [0.12, 1.06], [0.12, 0.88], [-0.12, 0.88]], '#fbf7ee', 0.034, 0.006, seed + 90));
  } else if (outfit === 'gaun') {   // white kebaya / wedding dress down to the feet
    body.add(flat([[-0.24, 1.26], [0.24, 1.26], [0.42, 0.1], [-0.42, 0.1]], '#fbf7ee', 0.031, 0.02, seed + 91));
    for (let i = 0; i < 5; i++) body.add(flat(circlePts(-0.16 + i * 0.08, 1.12, 0.018), '#d9a441', 0.034, 0.0, seed + 92 + i));
  } else if (outfit === 'kurir') {
    body.add(flat([[-0.3, 1.1], [-0.18, 1.18], [0.3, 0.8], [0.22, 0.72]], '#5a3a22', 0.034, 0.008, seed + 79));
  }
  // soft contact shadow blob
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({color: '#000', transparent: true, opacity: 0.22, depthWrite: false}));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.01; blob.scale.y = 0.55;
  root.add(blob);
  root.scale.setScalar(scale);
  const phase = rng(seed)() * 6;
  root.userData.update = (t, camPos, baseYaw = 0) => {
    body.position.y = Math.abs(Math.sin(t * 2.2 + phase)) * 0.015;
    const pose = root.userData.pose || null;   // null | {walk: speed} | {sit: true}
    if (pose && pose.walk) {   // walk/run cycle: legs swing out of phase, body bobs, arms counter-swing
      const w = t * (6 + pose.walk * 4) + phase, amp = Math.min(0.55, 0.25 + pose.walk * 0.12);
      legL.rotation.z = Math.sin(w) * amp; legR.rotation.z = Math.sin(w + Math.PI) * amp; legL.scale.y = legR.scale.y = 1;
      body.position.y = Math.abs(Math.cos(w)) * (0.03 + pose.walk * 0.02);
    } else if (pose && pose.sit) {   // astride a motorbike seat: thighs spread, shins down to the footboard
      legL.rotation.z = -0.42; legR.rotation.z = 0.42; legL.scale.y = legR.scale.y = 0.62;
    } else { legL.rotation.z = legR.rotation.z = 0; legL.scale.y = legR.scale.y = 1; }
    head.rotation.z = Math.sin(t * 1.3 + phase) * 0.05;
    head.position.y = 1.56 + Math.sin(t * 1.9 + phase) * 0.008;
    armL.rotation.z = Math.sin(t * 1.6 + phase) * 0.08;
    armR.rotation.z = -Math.sin(t * 1.4 + phase + 1) * 0.08;
    if (pose && pose.walk) { const w = t * (6 + pose.walk * 4) + phase; armL.rotation.z = Math.sin(w + Math.PI) * 0.45; armR.rotation.z = Math.sin(w) * 0.45; }
    // talking: mouth flaps with a syllable-like rhythm, small head nods and a hand gesture
    const talk = root.userData.talk || 0;
    const syl = Math.max(0, Math.sin(t * 17 + phase)) * (0.55 + 0.45 * Math.sin(t * 5.3 + phase));
    mouth.scale.y = talk > 0.01 && F.normal.visible ? 0.15 + 0.85 * syl * talk : 0.001;
    sweat.position.y = 0.12 - ((t * 0.6 + phase) % 1) * 0.12;
    if (zzz.visible) { const u = (t * 0.5 + phase) % 1; zzz.position.set(u * 0.08, u * 0.12, 0); zzz.children.forEach((zc, i) => { zc.scale.setScalar(0.8 + 0.2 * Math.sin(t * 3 + i)); }); }
    head.rotation.x = talk * Math.sin(t * 6 + phase) * 0.04;
    armL.rotation.z += talk * (0.25 + Math.sin(t * 3.1 + phase) * 0.25);
    // turn toward camera, clamped yaw
    const wp = new THREE.Vector3(); root.getWorldPosition(wp);
    let yaw = Math.atan2(camPos.x - wp.x, camPos.z - wp.z) - baseYaw;
    yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    yaw = Math.max(-0.7, Math.min(0.7, yaw));
    body.rotation.y = yaw + baseYaw - root.rotation.y;
  };
  root.userData.armR = armR; root.userData.armL = armL; root.userData.legL = legL; root.userData.legR = legR; root.userData.head = head; root.userData.body = body; root.userData.setFace = setFace; root.userData.sweat = sweat; root.userData.mark = mark;
  return root;
}
