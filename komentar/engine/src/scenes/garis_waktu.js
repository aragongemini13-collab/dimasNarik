// Timeline along a shore path: posts with years / short labels; people spread along it; 'tahun' events pop posts in order
import * as THREE from 'three';
import {toon, box, sign, ground, paintTex} from '../kit.js';
import {palm, seaMesh, stiltHouse} from '../helpers.js';
import {clouds, skyLight, nightSky} from './common.js';

export function build(ctx) {
  const {ox, params, G, shots} = ctx;
  const night = params.time === 'malam';
  const years = (Array.isArray(params.years) ? params.years : ['AWAL', 'AKHIR']).slice(0, 5).map((y) => String(y).slice(0, 10));
  const n = Math.max(2, years.length); const span = (n - 1) * 4.2;
  G.add(ground(160, 100, '#7fa05a', {x: ox, z: -40, seed: 2301, repeat: 12}));
  const sand = new THREE.Mesh(new THREE.BoxGeometry(160, 0.6, 16), toon('#e2cc95')); sand.position.set(ox, -0.12, 6); G.add(sand);
  const sea = seaMesh(ox, 94, 260, 160, '#2f7fb0', 40); G.add(sea);
  const path = box(span + 6, 0.06, 2.2, '#c9a46a', {x: ox, y: 0.2, z: 5.6, thick: 0.004}); G.add(path);
  const posts = years.map((y, i) => { const g = new THREE.Group(); g.add(box(0.14, 2.8, 0.14, '#6b4a2e', {y: 1.4, thick: 0.006})); const s = sign(y, 1.7, 0.66, {bg: '#e0b04a', w: 440, h: 170, font: `bold ${y.length > 5 ? 90 : 120}px Arial`}); s.position.y = 2.95; g.add(s); g.position.set(ox - span / 2 + i * (span / (n - 1)), 0.15, 4.6); G.add(g); return g; });
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, span, 6), toon('#d9c49a')); rope.rotation.z = Math.PI / 2; rope.position.set(ox, 2.75, 4.6); G.add(rope);
  for (let i = 0; i < Math.round(span / 1.1); i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.32, 3), toon(['#e0533d', '#f6ecd6', '#2f5d62', '#e0b04a'][i % 4])); f.rotation.x = Math.PI; f.position.set(ox - span / 2 + 0.5 + i * 1.1, 2.58, 4.6); G.add(f); }
  for (const [x, z, s] of [[-12, -7, 1], [10, -8, 2], [-3, -10, 3], [4, -12, 4], [-20, -6, 5], [20, -7, 6]]) { const h = stiltHouse(s + 40, night); h.position.set(ox + x, 0, z); G.add(h); }
  for (const [x, z, h, s] of [[-span / 2 - 4, 3, 7, 2311], [span / 2 + 4, 3.5, 6.5, 2312], [-16, 1, 6.8, 2313], [16, 0.5, 7, 2314]]) { const p = palm(h, s); p.position.set(ox + x, 0.1, z); G.add(p); }
  clouds(G, ox, 4, 2320, {y: 30, z: -90, spread: 50, size: 6});
  const ns = nightSky(G, ox, 2321); ns.set(night);
  const times = []; for (const s of shots) for (const e of s.events) if (e.type === 'tahun') times.push(ctx.T(s.key, e.at ?? 0)); times.sort((a, b) => a - b);
  const update = (t) => { sea.userData.update(t, 1); posts.forEach((p, i) => { const at = times[i]; const on = at == null || t >= at - 0.05; p.visible = on; if (on && at != null) p.scale.setScalar(Math.max(0.01, ctx.ease(t, at - 0.05, at + 0.3))); }); };
  const focus = {awal: {p: [ox - span / 2 - 1, 1.9, 9.6], l: [ox - span / 2 + 0.4, 1.4, 5.4]}, tengah: {p: [ox, 2.4, 9.6 + span * 0.25], l: [ox, 1.5, 5.4]}, akhir: {p: [ox + span / 2 + 1, 2.0, 9.6], l: [ox + span / 2 - 0.4, 1.6, 5.4]}};
  return {focus, update, light: () => (night ? 'malam' : skyLight(params.time)), spots: {default: {x: ox, z: 6.2, y: 0.2, w: span}}};
}
