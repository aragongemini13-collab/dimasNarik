// Illustrated board with 1-3 panels (title + icon); panels light up on 'panel' events (in order) or at shot start
import * as THREE from 'three';
import {INK, toon, box, ground, paintTex} from '../kit.js';
import {mkCanvas, texOf, palm, stiltHouse} from '../helpers.js';
import {clouds, skyLight, nightSky} from './common.js';

const ICONS = {
  gempa(g, s) { g.fillStyle = '#c9a46a'; g.fillRect(-90 * s, -60 * s, 180 * s, 120 * s); g.strokeRect(-90 * s, -60 * s, 180 * s, 120 * s); g.beginPath(); g.moveTo(-115 * s, -60 * s); g.lineTo(0, -150 * s); g.lineTo(115 * s, -60 * s); g.closePath(); g.fillStyle = '#a8433a'; g.fill(); g.stroke(); g.strokeStyle = '#e0533d'; for (const sx of [-1, 1]) { g.beginPath(); const b = sx * 170 * s; g.moveTo(b, -120 * s); g.lineTo(b + sx * 20 * s, -60 * s); g.lineTo(b - sx * 10 * s, 0); g.lineTo(b + sx * 20 * s, 60 * s); g.stroke(); } },
  laut_surut(g, s) { g.fillStyle = '#e2cc95'; g.fillRect(-180 * s, 20 * s, 360 * s, 120 * s); g.fillStyle = '#8f7a58'; g.fillRect(-180 * s, -40 * s, 360 * s, 60 * s); g.fillStyle = '#2f7fb0'; g.fillRect(-180 * s, -150 * s, 360 * s, 110 * s); g.strokeRect(-180 * s, -150 * s, 360 * s, 290 * s); g.strokeStyle = '#2f5d62'; g.beginPath(); g.moveTo(0, -10 * s); g.lineTo(0, -120 * s); g.moveTo(-30 * s, -90 * s); g.lineTo(0, -125 * s); g.lineTo(30 * s, -90 * s); g.stroke(); },
  bukit(g, s) { g.fillStyle = '#5f9a4f'; g.beginPath(); g.moveTo(-180 * s, 130 * s); g.lineTo(0, -140 * s); g.lineTo(180 * s, 130 * s); g.closePath(); g.fill(); g.stroke(); g.strokeStyle = '#e0533d'; g.beginPath(); g.moveTo(-120 * s, 110 * s); g.lineTo(0, -80 * s); g.stroke(); g.fillStyle = '#e0533d'; g.beginPath(); g.moveTo(20 * s, -110 * s); g.lineTo(-40 * s, -70 * s); g.lineTo(10 * s, -50 * s); g.closePath(); g.fill(); },
  api(g, s) { for (const [c, k] of [['#ff6a1a', 1], ['#ffa63a', 0.7], ['#ffe07a', 0.4]]) { g.fillStyle = c; g.beginPath(); g.moveTo(-100 * s * k, 120 * s); g.quadraticCurveTo(-120 * s * k, -20 * s, 0, -160 * s * k); g.quadraticCurveTo(120 * s * k, -20 * s, 100 * s * k, 120 * s); g.closePath(); g.fill(); } g.beginPath(); g.moveTo(-100 * s, 120 * s); g.quadraticCurveTo(-120 * s, -20 * s, 0, -160 * s); g.quadraticCurveTo(120 * s, -20 * s, 100 * s, 120 * s); g.stroke(); },
  air(g, s) { g.fillStyle = '#4f9fd8'; g.beginPath(); g.moveTo(0, -160 * s); g.quadraticCurveTo(120 * s, 20 * s, 0, 130 * s); g.quadraticCurveTo(-120 * s, 20 * s, 0, -160 * s); g.fill(); g.stroke(); },
  angin(g, s) { g.strokeStyle = '#4a6a8a'; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-160 * s, (-80 + i * 80) * s); g.bezierCurveTo(-40 * s, (-120 + i * 80) * s, 60 * s, (-40 + i * 80) * s, 150 * s, (-90 + i * 80) * s); g.stroke(); } },
  pesawat(g, s) { g.fillStyle = '#f2f0ea'; g.beginPath(); g.ellipse(0, 0, 170 * s, 34 * s, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#b9bcc4'; g.beginPath(); g.moveTo(-10 * s, 0); g.lineTo(-90 * s, 130 * s); g.lineTo(-40 * s, 130 * s); g.lineTo(50 * s, 0); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-130 * s, -10 * s); g.lineTo(-170 * s, -90 * s); g.lineTo(-140 * s, -90 * s); g.lineTo(-100 * s, -10 * s); g.closePath(); g.fill(); g.stroke(); },
  kapal(g, s) { g.fillStyle = '#6b4a2e'; g.beginPath(); g.moveTo(-170 * s, 40 * s); g.lineTo(170 * s, 40 * s); g.lineTo(120 * s, 110 * s); g.lineTo(-130 * s, 110 * s); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#f2ead6'; g.beginPath(); g.moveTo(0, 30 * s); g.lineTo(0, -150 * s); g.lineTo(110 * s, 20 * s); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-10 * s, 30 * s); g.lineTo(-10 * s, -120 * s); g.lineTo(-110 * s, 20 * s); g.closePath(); g.fill(); g.stroke(); },
  orang(g, s) { g.fillStyle = '#f4ecdc'; g.beginPath(); g.arc(0, -100 * s, 40 * s, 0, 7); g.fill(); g.stroke(); g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -60 * s); g.lineTo(0, 40 * s); g.moveTo(0, 40 * s); g.lineTo(-50 * s, 130 * s); g.moveTo(0, 40 * s); g.lineTo(50 * s, 130 * s); g.moveTo(0, -30 * s); g.lineTo(-70 * s, 10 * s); g.moveTo(0, -30 * s); g.lineTo(70 * s, 10 * s); g.stroke(); },
  uang(g, s) { g.fillStyle = '#7fbf4f'; g.fillRect(-160 * s, -80 * s, 320 * s, 160 * s); g.strokeRect(-160 * s, -80 * s, 320 * s, 160 * s); g.beginPath(); g.arc(0, 0, 50 * s, 0, 7); g.stroke(); g.fillStyle = INK; g.font = `bold ${90 * s}px Arial`; g.textAlign = 'center'; g.fillText('$', 0, 32 * s); },
  kalender(g, s) { g.fillStyle = '#fff6dc'; g.fillRect(-130 * s, -110 * s, 260 * s, 240 * s); g.strokeRect(-130 * s, -110 * s, 260 * s, 240 * s); g.fillStyle = '#e0533d'; g.fillRect(-130 * s, -110 * s, 260 * s, 60 * s); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { g.fillStyle = '#c9b89a'; g.fillRect((-105 + j * 55) * s, (-30 + i * 50) * s, 35 * s, 30 * s); } },
  termometer(g, s) { g.fillStyle = '#fff'; g.fillRect(-30 * s, -160 * s, 60 * s, 230 * s); g.strokeRect(-30 * s, -160 * s, 60 * s, 230 * s); g.fillStyle = '#e0533d'; g.beginPath(); g.arc(0, 100 * s, 55 * s, 0, 7); g.fill(); g.stroke(); g.fillRect(-14 * s, -60 * s, 28 * s, 160 * s); },
  salju(g, s) { g.strokeStyle = '#5fb8e0'; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 140 * s, Math.sin(a) * 140 * s); g.stroke(); g.beginPath(); g.moveTo(Math.cos(a) * 80 * s, Math.sin(a) * 80 * s); g.lineTo(Math.cos(a + 0.4) * 110 * s, Math.sin(a + 0.4) * 110 * s); g.stroke(); } },
  matahari(g, s) { g.fillStyle = '#ffd66b'; g.beginPath(); g.arc(0, 0, 80 * s, 0, 7); g.fill(); g.stroke(); g.strokeStyle = '#e0b04a'; for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; g.beginPath(); g.moveTo(Math.cos(a) * 105 * s, Math.sin(a) * 105 * s); g.lineTo(Math.cos(a) * 150 * s, Math.sin(a) * 150 * s); g.stroke(); } },
  gunung(g, s) { g.fillStyle = '#5f8f4a'; g.beginPath(); g.moveTo(-180 * s, 130 * s); g.lineTo(-40 * s, -80 * s); g.lineTo(40 * s, -80 * s); g.lineTo(180 * s, 130 * s); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#7d7570'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc((i % 2 ? 20 : -10) * s, (-110 - i * 35) * s, (26 + i * 8) * s, 0, 7); g.fill(); g.stroke(); } },
  buku(g, s) { g.fillStyle = '#2f5d62'; g.fillRect(-150 * s, -100 * s, 140 * s, 200 * s); g.fillStyle = '#e0533d'; g.fillRect(10 * s, -100 * s, 140 * s, 200 * s); g.strokeRect(-150 * s, -100 * s, 300 * s, 200 * s); g.beginPath(); g.moveTo(0, -100 * s); g.lineTo(0, 100 * s); g.stroke(); },
  radio(g, s) { g.fillStyle = '#8a5a3b'; g.fillRect(-150 * s, -70 * s, 300 * s, 170 * s); g.strokeRect(-150 * s, -70 * s, 300 * s, 170 * s); g.fillStyle = '#2b2b2e'; g.beginPath(); g.arc(-60 * s, 15 * s, 50 * s, 0, 7); g.fill(); g.beginPath(); g.moveTo(60 * s, -70 * s); g.lineTo(130 * s, -170 * s); g.stroke(); },
  obat(g, s) { g.fillStyle = '#ffffff'; g.fillRect(-140 * s, -100 * s, 280 * s, 200 * s); g.strokeRect(-140 * s, -100 * s, 280 * s, 200 * s); g.fillStyle = '#e0533d'; g.fillRect(-25 * s, -70 * s, 50 * s, 140 * s); g.fillRect(-70 * s, -25 * s, 140 * s, 50 * s); },
  panah(g, s) { g.fillStyle = '#e0533d'; g.beginPath(); g.moveTo(-150 * s, -40 * s); g.lineTo(40 * s, -40 * s); g.lineTo(40 * s, -100 * s); g.lineTo(160 * s, 0); g.lineTo(40 * s, 100 * s); g.lineTo(40 * s, 40 * s); g.lineTo(-150 * s, 40 * s); g.closePath(); g.fill(); g.stroke(); },
};
ICONS.rumah = (g, s) => { g.fillStyle = '#c9a46a'; g.fillRect(-100 * s, -50 * s, 200 * s, 150 * s); g.strokeRect(-100 * s, -50 * s, 200 * s, 150 * s); g.beginPath(); g.moveTo(-130 * s, -50 * s); g.lineTo(0, -160 * s); g.lineTo(130 * s, -50 * s); g.closePath(); g.fillStyle = '#a8433a'; g.fill(); g.stroke(); g.fillStyle = '#4a3424'; g.fillRect(-25 * s, 30 * s, 50 * s, 70 * s); };

export function build(ctx) {
  const {ox, params, G, since, shots} = ctx;
  const night = params.time === 'malam';
  const panels = (Array.isArray(params.panels) ? params.panels : [{title: 'PESAN', icon: 'buku'}]).slice(0, 3).map((p) => ({title: String((p && p.title) || '').toUpperCase().slice(0, 16), icon: ICONS[p && p.icon] ? p.icon : 'panah'}));
  const n = panels.length; const BW = 3 * n;
  G.add(ground(160, 100, '#7fa05a', {x: ox, z: -30, seed: 2201, repeat: 12}));
  const BZ = 1.5;
  const [bc, bg] = mkCanvas(800 * n, 960); const tex = texOf(bc);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(BW, 3.6), new THREE.MeshBasicMaterial({map: tex})); m.position.set(ox, 3.6, BZ + 0.08); G.add(m);
  G.add(box(BW + 0.4, 4.0, 0.12, '#6b4a2e', {x: ox, y: 3.6, z: BZ, thick: 0.015}), box(0.2, 5.8, 0.2, '#5a3a26', {x: ox - BW / 2 + 0.2, y: 2.9, z: BZ - 0.15, thick: 0.01}), box(0.2, 5.8, 0.2, '#5a3a26', {x: ox + BW / 2 - 0.2, y: 2.9, z: BZ - 0.15, thick: 0.01}));
  const roof = box(BW + 1, 0.12, 1.0, '#a88a4a', {x: ox, y: 5.8, z: BZ + 0.2, thick: 0.01}); roof.rotation.x = 0.25; G.add(roof);
  for (const [x, z, s] of [[-12, -8, 1], [10, -9, 2], [-4, -14, 3], [5, -15, 4]]) { const h = stiltHouse(s + 30, night); h.position.set(ox + x, 0, z); G.add(h); }
  for (const [x, z, h, s] of [[-BW / 2 - 4, 3, 6.5, 2211], [BW / 2 + 4, 2.5, 7, 2212], [-18, -4, 6.8, 2213], [17, -3, 6.4, 2214]]) { const p = palm(h, s); p.position.set(ox + x, 0, z); G.add(p); }
  clouds(G, ox, 4, 2220, {y: 30, z: -90, spread: 50, size: 6});
  const ns = nightSky(G, ox, 2221); ns.set(night);
  // reveal times: each 'panel' event (in order across this instance's shots) lights the next panel
  const times = []; for (const s of shots) for (const e of s.events) if (e.type === 'panel') times.push(ctx.T(s.key, e.at ?? 0));
  times.sort((a, b) => a - b);
  const startT = shots.length ? ctx.S[shots[0].key].start : 0;
  const onAt = (i) => (times[i] != null ? times[i] : times.length ? 1e9 : startT + i * 0.9);
  let key = '';
  const draw = (t) => {
    const on = panels.map((_, i) => t >= onAt(i)); const k = on.join() + Math.floor(t * 12); if (k === key) return; key = k;
    bg.fillStyle = '#f2e6cc'; bg.fillRect(0, 0, 800 * n, 960);
    panels.forEach((p, i) => {
      const x0 = i * 800; bg.fillStyle = ['#f6d9b8', '#cfe4ee', '#d9ecc4'][i % 3]; bg.fillRect(x0 + 24, 24, 752, 912);
      bg.save(); bg.translate(x0 + 400, 540); bg.strokeStyle = INK; bg.lineWidth = 12; bg.lineJoin = 'round'; const wob = on[i] ? Math.sin(t * 6) * 0.03 : 0; bg.rotate(wob); ICONS[p.icon](bg, on[i] ? 1.4 : 1.25); bg.restore();
      if (!on[i]) { bg.fillStyle = 'rgba(242,230,204,0.55)'; bg.fillRect(x0 + 24, 24, 752, 912); }
      bg.fillStyle = INK; bg.font = `bold ${p.title.length > 11 ? 70 : 86}px Arial`; bg.textAlign = 'center'; bg.fillText(p.title, x0 + 400, 130);
      bg.lineWidth = on[i] ? 22 : 10; bg.strokeStyle = on[i] ? '#e0533d' : INK; bg.strokeRect(x0 + 24, 24, 752, 912);
      bg.fillStyle = '#fff6dc'; bg.beginPath(); bg.arc(x0 + 90, 860, 48, 0, 7); bg.fill(); bg.strokeStyle = INK; bg.lineWidth = 8; bg.stroke(); bg.fillStyle = INK; bg.font = 'bold 60px Arial'; bg.fillText(String(i + 1), x0 + 90, 882);
    });
    tex.needsUpdate = true;
  };
  const px = (i) => ox + (i - (n - 1) / 2) * 3;
  const focus = {luas: {p: [ox, 3.4, BZ + 2.6 + BW * 0.62], l: [ox, 3.5, BZ]}, panel1: {p: [px(0), 3.4, BZ + 4.6], l: [px(0), 3.5, BZ]}, panel2: {p: [px(Math.min(1, n - 1)), 3.4, BZ + 4.6], l: [px(Math.min(1, n - 1)), 3.5, BZ]}, panel3: {p: [px(n - 1), 3.4, BZ + 4.6], l: [px(n - 1), 3.5, BZ]}};
  return {focus, update: (t) => draw(t), light: () => (night ? {preset: 'malam', pt: {c: '#ffd8a0', i: 10, pos: [ox, 6, BZ + 3], d: 14}} : skyLight('siang')),
    spots: {default: {x: ox - BW / 2 - 0.9, z: BZ + 1.4, y: 0.1, w: 0.1}, luas: {x: ox, z: BZ + 1.8, y: 0.1, w: BW * 0.8, scale: 0.62}}};
}
