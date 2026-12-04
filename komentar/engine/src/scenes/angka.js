// Infographic stage: 1-3 big numbers that count up (on 'hitung' events in order, else at shot start)
import * as THREE from 'three';
import {toon, box, cyl, signTex, sign} from '../kit.js';

const fmt = (n, dec) => n.toLocaleString('id-ID', {minimumFractionDigits: dec, maximumFractionDigits: dec});
export function build(ctx) {
  const {ox, params, G, shots} = ctx;
  const dark = params.theme !== 'terang';
  const items = (Array.isArray(params.items) ? params.items : [{value: '0', sub: ''}]).slice(0, 3).map((it) => {
    const raw = String((it && it.value) ?? '');
    const m = raw.match(/^([^\d-]*)(-?[\d.,]+)(.*)$/);
    let num = null, pre = '', post = '', dec = 0;
    if (m) { pre = m[1]; post = m[3]; const s = m[2]; const parts = s.split(','); dec = parts.length > 1 ? parts[1].length : 0; num = parseFloat(s.replace(/\./g, '').replace(',', '.')); if (!isFinite(num)) num = null; }
    return {raw: raw.slice(0, 14), sub: String((it && it.sub) || '').slice(0, 34), num, pre, post, dec};
  });
  const n = items.length;
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 0.4, 48), toon(dark ? '#4a2a2e' : '#e6d6b8')); floor.position.set(ox, -0.2, 0); G.add(floor);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(8.6, 0.12, 8, 64), new THREE.MeshBasicMaterial({color: '#e0b04a'})); ring.rotation.x = Math.PI / 2; ring.position.set(ox, 0.02, 0); G.add(ring);
  const back = new THREE.Mesh(new THREE.CylinderGeometry(18, 18, 14, 48, 1, true, Math.PI * 0.75, Math.PI * 0.5), toon(dark ? '#351f22' : '#f6ecd6', null, {side: THREE.BackSide})); back.position.set(ox, 7, 4); G.add(back);
  for (let i = 0; i < 9; i++) { const a = Math.PI * 0.8 + i / 8 * Math.PI * 0.4; const b = box(0.3, 9 + (i % 3) * 2, 0.3, dark ? '#e0533d' : '#2f5d62', {x: ox + Math.sin(a) * 15, y: 5, z: 4 + Math.cos(a) * 15, thick: 0.004}); G.add(b); }
  const boards = items.map((it, i) => { const s = sign(' ', 5.4, 2.6, {bg: ['#e0533d', '#2f5d62', '#e0b04a'][i % 3], fg: '#fff6dc', w: 800, h: 380, font: 'bold 170px Arial', sub: it.sub || null}); s.position.set(ox + (i - (n - 1) / 2) * 5.8, 3.0 + (i % 2) * 0.3, -1); G.add(s); return s; });
  const times = []; for (const s of shots) for (const e of s.events) if (e.type === 'hitung') times.push(ctx.T(s.key, e.at ?? 0)); times.sort((a, b) => a - b);
  const startT = shots.length ? ctx.S[shots[0].key].start : 0;
  const keys = items.map(() => '');
  const update = (t) => {
    items.forEach((it, i) => {
      const a = times[i] != null ? times[i] : startT + i * 0.6; const k = ctx.ease(t, a, a + 1.6);
      boards[i].visible = t >= a - 0.1; if (!boards[i].visible) return; boards[i].scale.setScalar(Math.max(0.01, ctx.ease(t, a - 0.1, a + 0.25)));
      const txt = it.num === null ? it.raw : it.pre + fmt(it.num * k, k >= 1 ? it.dec : 0) + it.post;
      if (txt === keys[i]) return; keys[i] = txt;
      const tex = signTex(txt.slice(0, 16), {bg: ['#e0533d', '#2f5d62', '#e0b04a'][i % 3], fg: '#fff6dc', w: 800, h: 380, font: `bold ${txt.length > 8 ? 120 : 170}px Arial`, sub: it.sub || null});
      const mat = boards[i].userData.board ? boards[i].userData.board.material[4] : null; if (mat) { if (mat.map) mat.map.dispose(); mat.map = tex; mat.needsUpdate = true; }
    });
  };
  const bx = (i) => boards[Math.min(i, n - 1)].position;
  const focus = {luas: {p: [ox, 3.4, 4 + n * 3], l: [ox, 3, -1]}, angka1: {p: [bx(0).x, 3.2, 5.2], l: [bx(0).x, 3.1, -1]}, angka2: {p: [bx(1).x, 3.2, 5.2], l: [bx(1).x, 3.1, -1]}, angka3: {p: [bx(2).x, 3.2, 5.2], l: [bx(2).x, 3.1, -1]}};
  return {focus, update, light: () => (dark ? 'studio' : 'studio_terang'), spots: {default: {none: true}}};
}
