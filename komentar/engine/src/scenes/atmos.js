// Shared weather + street-life details for the Dimas Narik serial scenes.
// weather: cerah | terik | mendung | gerimis | hujan | badai | banjir | berangin | pelangi | berkabut
import * as THREE from 'three';
import {toon, box, cyl, rng, ink} from '../kit.js';
import {character} from '../char.js';
import {weatherFx, clouds} from './common.js';
import {EPISODE} from '../time.js';

export const WEATHERS = ['cerah', 'terik', 'mendung', 'gerimis', 'hujan', 'badai', 'banjir', 'berangin', 'pelangi', 'berkabut'];
export const lightWeather = (w) => ({gerimis: 'mendung', banjir: 'hujan', berkabut: 'mendung', terik: 'cerah', pelangi: 'cerah', berangin: 'cerah'}[w] || w);

export function atmos(G, ox, weather, {w = 46, d = 30, cx = 0, cz = 0, floodY = 0.3, floodW = 60, floodD = 22, since = () => null} = {}) {
  const r = rng(4100 + WEATHERS.indexOf(weather));
  const ups = [];
  const wetOn = (k) => weather === k;
  // rain / drizzle / storm
  const rain = weatherFx(G, ox + cx, cz, weather === 'badai' ? 'badai' : 'hujan', {w, d, h: 18, n: weather === 'gerimis' ? 450 : undefined});
  const rainy = ['hujan', 'badai', 'gerimis', 'banjir'].includes(weather);
  if (rain) rain.set(rainy);
  ups.push((t) => { const h = since('hujan', t); if (rain) { rain.set(rainy || h !== null); if (rain.obj.visible) rain.update(t); } });
  // grey storm clouds
  if (['mendung', 'hujan', 'badai', 'gerimis', 'banjir', 'berkabut'].includes(weather)) clouds(G, ox, 7, 4110, {y: 30, z: -70, spread: 50, size: 9, color: weather === 'badai' ? '#6f7480' : '#a3a8b2'});
  // lightning flash plane (badai)
  if (weather === 'badai') {
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(400, 200), new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0, toneMapped: false, depthWrite: false}));
    fl.position.set(ox, 40, -110); G.add(fl);
    const bolt = new THREE.Group(); let px = 0, py = 40; for (let i = 0; i < 6; i++) { const nx = px + (r() - 0.5) * 6, ny = py - 6; const seg = cyl(0.25, 0.25, Math.hypot(nx - px, ny - py), '#fffbe0', {seg: 4, thick: 0}); seg.position.set((px + nx) / 2, (py + ny) / 2, 0); seg.rotation.z = Math.atan2(nx - px, py - ny); bolt.add(seg); px = nx; py = ny; }
    bolt.position.set(ox + 18, 0, -90); bolt.traverse((o) => { if (o.material) o.material = new THREE.MeshBasicMaterial({color: '#fffbe0', toneMapped: false}); }); G.add(bolt);
    ups.push((t) => { const ph = (t % 4.7); const on = ph < 0.12 || (ph > 0.22 && ph < 0.3); fl.material.opacity = on ? 0.55 : 0; bolt.visible = on; });
  }
  // flood water
  if (weather === 'banjir') {
    const water = new THREE.Mesh(new THREE.BoxGeometry(floodW, 0.1, floodD), new THREE.MeshPhongMaterial({color: '#8a7a55', transparent: true, opacity: 0.86, shininess: 90}));
    water.position.set(ox + cx, floodY, cz); G.add(water);
    ups.push((t) => { water.position.y = floodY + Math.sin(t * 1.6) * 0.03; });
  }
  // windy: leaves flying across
  if (weather === 'berangin') {
    const leaves = [];
    for (let i = 0; i < 40; i++) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.09, 5), new THREE.MeshBasicMaterial({color: ['#6aa84f', '#c4793d', '#e6c45a'][i % 3], side: THREE.DoubleSide})); l.scale.y = 0.55; G.add(l); leaves.push({l, x0: r() * 40 - 20, y0: 0.4 + r() * 4, z0: cz + (r() - 0.5) * 14, sp: 4 + r() * 4, ph: r() * 6}); }
    ups.push((t) => { for (const q of leaves) { const x = ((q.x0 + t * q.sp) % 40 + 40) % 40 - 20; q.l.position.set(ox + cx + x, q.y0 + Math.sin(t * 3 + q.ph) * 0.4, q.z0); q.l.rotation.set(t * 4 + q.ph, t * 3, t * 5); } });
  }
  // rainbow
  if (weather === 'pelangi') {
    ['#e0533d', '#f08a2e', '#f2d23a', '#6aa84f', '#2f86d6', '#7a4f73'].forEach((c, i) => {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(46 - i * 1.6, 0.8, 6, 60, Math.PI), new THREE.MeshBasicMaterial({color: c, transparent: true, opacity: 0.55, toneMapped: false, depthWrite: false}));
      arc.position.set(ox + 10, -6, -120); G.add(arc);
    });
  }
  // fog cards
  if (weather === 'berkabut') {
    for (let i = 0; i < 6; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(80, 14), new THREE.MeshBasicMaterial({color: '#e8ecef', transparent: true, opacity: 0.32, depthWrite: false})); f.position.set(ox + cx, 4, cz - 8 - i * 7); G.add(f); }
  }
  // hot sun glare
  if (weather === 'terik') {
    const sun = new THREE.Mesh(new THREE.SphereGeometry(5, 20, 14), new THREE.MeshBasicMaterial({color: '#fff3a8', toneMapped: false})); sun.position.set(ox - 22, 42, -110); G.add(sun);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(10, 20, 14), new THREE.MeshBasicMaterial({color: '#ffd76a', transparent: true, opacity: 0.35, toneMapped: false, depthWrite: false})); glow.position.copy(sun.position); G.add(glow);
    ups.push((t) => glow.scale.setScalar(1 + Math.sin(t * 3) * 0.06));
  }
  return {rainy, update: (t) => ups.forEach((u) => u(t))};
}

// ---------- street-life details
export function cat(c = '#d98b3a') {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), toon(c)); body.scale.set(1.6, 0.9, 0.9); body.position.y = 0.2; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), toon(c)); head.position.set(0.26, 0.32, 0); g.add(head);
  for (const z of [-0.05, 0.05]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.08, 4), toon(c)); ear.position.set(0.28, 0.43, z); g.add(ear); }
  const tail = cyl(0.025, 0.02, 0.32, c, {seg: 6, thick: 0}); tail.position.set(-0.28, 0.32, 0); tail.rotation.z = 0.6; g.add(tail); g.userData.tail = tail;
  const ms = []; g.traverse((o) => { if (o.isMesh) ms.push(o); }); ms.forEach((o) => ink(o, 0.012, false));
  return g;
}
export function jemuran(len = 4, seed = 1) {
  const r = rng(seed); const g = new THREE.Group();
  for (const x of [-len / 2, len / 2]) g.add(box(0.06, 2.2, 0.06, '#6b4a36', {x, y: 1.1, thick: 0.004}));
  const line = cyl(0.01, 0.01, len, '#ddd', {seg: 4, thick: 0}); line.rotation.z = Math.PI / 2; line.position.y = 2.1; g.add(line);
  const cols = ['#e0533d', '#2f86d6', '#f2c12e', '#ffffff', '#6aa84f', '#e88fb0'];
  const cloth = [];
  for (let i = 0; i < Math.floor(len * 1.4); i++) { const c = box(0.32 + r() * 0.2, 0.4 + r() * 0.25, 0.02, cols[Math.floor(r() * cols.length)], {thick: 0.004}); c.position.set(-len / 2 + 0.35 + i * 0.68, 1.85, 0); g.add(c); cloth.push(c); }
  g.userData.update = (t) => cloth.forEach((c, i) => { c.rotation.x = Math.sin(t * 2 + i) * 0.12; });
  return g;
}
export function kabel(G, ox, x0, x1, z, h = 6) {
  for (const x of [x0, x1]) { const pole = cyl(0.09, 0.11, h, '#7a7a7a', {seg: 8, thick: 0.006}); pole.position.set(ox + x, h / 2, z); G.add(pole); }
  for (let k = 0; k < 4; k++) {
    const pts = []; for (let i = 0; i <= 20; i++) { const u = i / 20; pts.push(new THREE.Vector3(ox + x0 + (x1 - x0) * u, h - 0.3 - k * 0.25 - Math.sin(u * Math.PI) * (0.6 + k * 0.15), z)); }
    G.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({color: '#2b2b2e'})));
    if (k === 0) festoon(G, pts, (EPISODE && EPISODE.momen) || null);
  }
}
// seasonal decorations hung along the overhead wire: agustusan flags, Ramadan/Lebaran ketupat + lanterns,
// red lanterns for new year / Imlek, coloured bulbs for Christmas. Driven by EPISODE.momen (set by the pipeline from the calendar).
function festoon(G, pts, momen) {
  if (!momen) return;
  const glowM = (c) => new THREE.MeshBasicMaterial({color: c, toneMapped: false});
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i], alt = i % 2;
    let o;
    if (momen === 'agustusan') {
      const tri = new THREE.Shape([new THREE.Vector2(-0.18, 0), new THREE.Vector2(0.18, 0), new THREE.Vector2(0, -0.34)]);
      o = new THREE.Mesh(new THREE.ShapeGeometry(tri), new THREE.MeshBasicMaterial({color: alt ? '#d92b2b' : '#f6f4ee', side: THREE.DoubleSide})); ink(o, 0.008, false);
    } else if (momen === 'ramadan' || momen === 'lebaran') {
      if (alt) { o = box(0.22, 0.22, 0.08, momen === 'lebaran' ? '#6aa84f' : '#d9a441', {thick: 0.004}); o.rotation.z = Math.PI / 4; o.position.y = -0.2; const g0 = new THREE.Group(); g0.add(o); o = g0; }
      else { o = new THREE.Group(); const l = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), glowM(i % 4 === 0 ? '#ffd27a' : '#9ff0b0')); l.scale.y = 1.3; l.position.y = -0.22; o.add(l); }
    } else if (momen === 'tahun_baru' || momen === 'imlek') {
      o = new THREE.Group(); const l = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), glowM('#e8382f')); l.scale.y = 1.15; l.position.y = -0.24; o.add(l, box(0.12, 0.05, 0.12, '#d9a441', {y: -0.08, thick: 0.002, edges: false}), box(0.12, 0.05, 0.12, '#d9a441', {y: -0.41, thick: 0.002, edges: false}));
    } else if (momen === 'natal') {
      o = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), glowM(['#ff4b4b', '#4bff7a', '#ffd84b', '#4bb8ff'][i % 4])); o.position.y = -0.06; const g0 = new THREE.Group(); g0.add(o); o = g0;
    } else return;
    o.position.x = p.x; o.position.y += p.y; o.position.z = p.z + 0.02; G.add(o);
  }
}
export function steam(G, x, y, z) {
  const puffs = [];
  for (let i = 0; i < 8; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false})); G.add(p); puffs.push({p, ph: i / 8}); }
  return (t) => puffs.forEach(({p, ph}) => { const u = (t * 0.6 + ph) % 1; p.position.set(x + Math.sin(u * 6 + ph * 10) * 0.12, y + u * 1.4, z); p.scale.setScalar(0.6 + u * 1.8); p.material.opacity = 0.5 * (1 - u); });
}
export function umbrella(c = '#c43d32') {
  const g = new THREE.Group(); const cap = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.32, 10, 1, true), new THREE.MeshBasicMaterial({color: c, side: THREE.DoubleSide})); cap.position.y = 0.16; g.add(cap);
  g.add(cyl(0.015, 0.015, 0.8, '#2b2b2e', {y: -0.25, seg: 5, thick: 0})); return g;
}
// pedestrians walking along x; with umbrellas when it rains
export function walkers(G, ox, z, n, seed, {rainy = false, span = 30} = {}) {
  const r = rng(seed); const list = [];
  const looks = [{palette: 'kaos'}, {palette: 'pink', hijab: '#2f5d62'}, {palette: 'teal', hat: 'cap'}, {palette: 'clerk', glasses: true}, {palette: 'gamis', hijab: '#c4793d', gamis: true}, {palette: 'navy'}];
  for (let i = 0; i < n; i++) {
    const c = character({...looks[i % looks.length], tie: false, seed: seed + i});
    if (rainy) { const u = umbrella(['#c43d32', '#2f86d6', '#f2c12e', '#2f9e4f'][i % 4]); u.position.set(0.15, 2.25, 0.05); c.add(u); }
    c.userData.pose = {walk: 0.45}; G.add(c); list.push({c, x0: (r() - 0.5) * span, v: (r() > 0.5 ? 1 : -1) * (0.8 + r() * 0.6), z: z + (r() - 0.5) * 0.8});
  }
  return (t, cam) => list.forEach((q) => { const x = ((q.x0 + q.v * t + span / 2) % span + span) % span - span / 2; q.c.position.set(ox + x, 0.2, q.z); q.c.userData.update(t, cam); });
}
