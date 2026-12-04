import * as THREE from 'three';
import {INK, rng, toon, box, cyl, sign, paintTex, ink, ground, cloud} from '../kit.js';
import {particles, noShadow, frac} from '../helpers.js';
import {skyLight} from '../lights.js';
export {skyLight};
export const pick = (arr, r) => arr[Math.floor(r() * arr.length) % arr.length];
// stars + moon for night shots (toggle with .visible)
export function nightSky(G, ox, seed = 1) {
  const r = rng(seed); const n = 520; const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, e = 0.08 + r() * 1.3; pos.set([ox + Math.cos(a) * Math.cos(e) * 600, Math.sin(e) * 600, Math.sin(a) * Math.cos(e) * 600], i * 3); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(geo, new THREE.PointsMaterial({color: '#fff6dc', size: 2.2, sizeAttenuation: false, fog: false})); stars.frustumCulled = false; G.add(stars);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(14, 24, 16), new THREE.MeshBasicMaterial({color: '#fff3cf', fog: false})); moon.position.set(ox + 90, 150, -380); G.add(moon);
  const g = new THREE.Group(); g.add(stars, moon); return {stars, moon, set(on) { stars.visible = moon.visible = on; }};
}
// weather particles: rain / snow / ash / sand / smoke; returns {obj, update(t)}
export function weatherFx(G, ox, oz, kind, {w = 70, d = 60, h = 26, n} = {}) {
  const spec = {hujan: {color: '#cfe0f2', size: 2.2, speed: 2.6, rain: true, n: 1600}, badai: {color: '#cfe0f2', size: 2.4, speed: 3.6, rain: true, n: 2400}, salju: {color: '#ffffff', size: 4, speed: 1.6, n: 1500}, abu: {color: '#8a8078', size: 4, speed: 1.2, n: 1200}, pasir: {color: '#d9b77a', size: 3.5, speed: 3, n: 1600}, asap: {color: '#a8a29a', size: 9, speed: -0.6, n: 500}, bara: {color: '#ffb45a', size: 3, speed: -2.5, n: 300}}[kind];
  if (!spec) return null;
  const p = particles(ox, oz, {n: n || spec.n, w, d, h, color: spec.color, size: spec.size, speed: spec.speed, rain: spec.rain}); G.add(p);
  if (kind === 'asap') { p.material.transparent = true; p.material.opacity = 0.45; }
  return {obj: p, update: (t) => p.userData.update(t), set(on) { p.visible = on; }};
}
export function clouds(G, ox, n, seed, {y = 30, z = -90, spread = 60, size = 6, color} = {}) {
  const r = rng(seed); for (let i = 0; i < n; i++) G.add(noShadow(cloud(ox - spread + (i / Math.max(1, n - 1)) * spread * 2 + (r() - 0.5) * 6, y + r() * 6, z - r() * 20, size * (0.7 + r() * 0.6), color)));
}
// flat water plane (flood / river / pond)
export function waterPlane(w, d, color = '#5a8ab0', opacity = 0.85) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), new THREE.MeshPhongMaterial({color, transparent: true, opacity, shininess: 80})); return m;
}
// a burning fire (cones + glow); call update(t)
export function fire(s = 1) {
  const g = new THREE.Group(); const fl = [];
  for (const [x, z, r, h, c] of [[0, 0, 0.6, 2.0, '#ff6a1a'], [0.25, 0.1, 0.4, 1.5, '#ffa63a'], [-0.2, -0.1, 0.3, 1.1, '#ffe07a']]) { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), new THREE.MeshBasicMaterial({color: c})); m.position.set(x, h / 2, z); g.add(m); fl.push(m); }
  const halo = new THREE.Mesh(new THREE.SphereGeometry(1.6, 12, 10), new THREE.MeshBasicMaterial({color: '#ff9a3a', transparent: true, opacity: 0.15, depthWrite: false})); halo.position.y = 1; g.add(halo);
  g.scale.setScalar(s);
  g.userData.update = (t, k = 1) => { fl.forEach((f, i) => f.scale.set(1, (0.85 + Math.sin(t * (11 + i * 3) + i + g.position.x) * 0.2) * k, 1)); halo.material.opacity = 0.15 * k; };
  return g;
}
// debris/cracks decal for earthquake states
export function cracks(w, d, seed = 1) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d'); const r = rng(seed);
  g.strokeStyle = 'rgba(30,20,20,0.85)'; g.lineWidth = 5; g.lineCap = 'round';
  for (let k = 0; k < 7; k++) { let x = r() * 512, y = r() * 512; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 9; i++) { x += (r() - 0.5) * 90; y += (r() - 0.5) * 90; g.lineTo(x, y); } g.stroke(); }
  const t = new THREE.CanvasTexture(c); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({map: t, transparent: true, depthWrite: false}));
  m.rotation.x = -Math.PI / 2; return m;
}
export {frac};

// a long breaking wave along x (non-graphic); scale.y = height
export function bigWave(len = 220) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, len, 24, 1, false, 0, Math.PI), toon('#2b6a96', null, {side: THREE.DoubleSide})); body.rotation.z = Math.PI / 2; ink(body, 0.03, false); g.add(body);
  const foam = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, len, 10), toon('#f4f8fa')); foam.rotation.z = Math.PI / 2; foam.position.set(0, 0.95, 0.25); g.add(foam);
  return g;
}
