// Aircraft interior: kokpit (4-engine panel, windscreen) or kabin (passenger rows)
import * as THREE from 'three';
import {toon, box, cyl, sign, rng} from '../kit.js';
import {mkCanvas, texOf, glowMat, particles, seat, at} from '../helpers.js';
import * as P from '../props.js';

export function build(ctx) {
  const {ox, params, G, since} = ctx;
  if (params.variant === 'kabin') {
  const cab = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.7, 18), toon('#e8e2d4', null, {side: THREE.BackSide})); cab.position.set(ox, 1.35, 0); G.add(cab);
  G.add(box(5.2, 0.1, 18, '#3f4f7a', {x: ox, y: 0, thick: 0.004}));
  G.add(box(1.0, 0.02, 18, '#c43d32', {x: ox, y: 0.06, thick: 0.002, edges: false}));
  for (const s of [-1, 1]) { G.add(box(1.0, 0.5, 18, '#f2ede2', {x: ox + s * 2.1, y: 2.3, thick: 0.006})); for (let i = 0; i < 12; i++) { const wdw = new THREE.Mesh(new THREE.CircleGeometry(0.16, 16), new THREE.MeshBasicMaterial({color: '#1a2744'})); wdw.scale.y = 1.4; wdw.position.set(ox + s * 2.58, 1.45, -8 + i * 1.4); wdw.rotation.y = -s * Math.PI / 2; G.add(wdw); } }
  const pax = [];
  const paxPal = ['red', 'teal', 'mustard', 'pink', 'clerk', 'kaos', 'engineer', 'student', 'official', 'welder'];
  { let k = 0; for (let r = 0; r < 6; r++) for (const x of [-1.75, -1.1, 1.1, 1.75]) { const z = -5 + r * 1.6; G.add(at(seat(r % 2 ? '#2f4a7a' : '#34527f'), ox + x, 0, z)); const girl = k % 3 === 1; const c = ctx.addChar({palette: paxPal[k % paxPal.length], seed: 60 + k, hijab: girl && k % 2 ? '#e9dcc3' : null, gamis: girl && k % 2, glasses: k % 4 === 2, scale: k % 7 === 3 ? 0.62 : 0.9}, ox + x, -0.32, z - 0.1); c.userData.baseYaw = Math.PI; pax.push(c); k++; } }
  const attendant = ctx.addChar({palette: 'navy', hat: 'none', seed: 90, hijab: null}, ox + 0.55, 0.05, -5.4); attendant.userData.baseYaw = Math.PI;
  const spk = new THREE.Group(); spk.add(cyl(0.22, 0.22, 0.08, '#c9ccd2', {seg: 16, thick: 0.004})); spk.position.set(ox, 2.6, -6.6); G.add(spk);
  const rings = []; for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.02, 6, 24), glowMat('#ffd66b', 0)); r.rotation.x = Math.PI / 2; r.position.set(ox, 2.5, -6.6); G.add(r); rings.push(r); }
  const smokeB = particles(ox, 0, {n: 160, w: 5, d: 16, h: 2.6, color: '#d8d2ca', size: 7, speed: -0.1}); G.add(smokeB);
  const fasten = sign('KENAKAN SABUK', 1.6, 0.4, {bg: '#ffd66b', w: 480, h: 120, font: 'bold 64px Arial'}); fasten.position.set(ox, 2.25, -8.9); G.add(fasten);


    const update = (t, k) => {
      const sm = since('asap', t); smokeB.visible = sm !== null; if (smokeB.visible) { smokeB.userData.update(t); smokeB.material.transparent = true; smokeB.material.opacity = 0.3; }
      rings.forEach((r) => { r.visible = false; });
      const pan = since('mesin_mati', t) !== null || since('alarm', t) !== null;
      pax.forEach((c, i) => { c.userData.armR.rotation.z = pan && i % 3 === 0 ? 1.6 + Math.sin(t * 5 + i) * 0.3 : (i % 3 === 0 ? 0.9 + Math.sin(t * 3 + i) * 0.2 : 0.2); c.userData.talk = i % 5 === 1 ? 0.5 : 0; });
      attendant.userData.armR.rotation.z = 1.6;
    };
    const focus = {luas: {p: [ox + 0.3, 1.7, -8.4], l: [ox, 1.3, -2]}, penumpang: {p: [ox + 0.8, 1.5, -7.6], l: [ox + 0.4, 1.3, -3]}, panel: {p: [ox - 0.9, 1.9, -8.6], l: [ox, 1.8, -4]}, kaca: {p: [ox + 1.2, 1.6, -4], l: [ox + 2.6, 1.45, -3]}};
    return {focus, update, light: () => 'kabin', spots: {default: {none: true}}};
  }
  const ckRoom = new THREE.Mesh(new THREE.BoxGeometry(5, 3.2, 6), new THREE.MeshBasicMaterial({color: '#4a5266', side: THREE.BackSide})); ckRoom.position.set(ox, 1.6, 0.5); G.add(ckRoom);
  G.add(box(5, 0.1, 6, '#3a3e48', {x: ox, y: 0, z: 0.5, thick: 0.004}));
  // windscreen (front wall z=-2.45): dark sky panes + frames
  const panes = [];
  for (const [x, ry] of [[-1.6, 0.35], [-0.55, 0.1], [0.55, -0.1], [1.6, -0.35]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.85), new THREE.MeshBasicMaterial({color: '#0e1a33'})); p.position.set(ox + x, 2.2, -2.42); p.rotation.y = ry; G.add(p); panes.push(p); G.add(box(1.08, 0.08, 0.06, '#2a2e36', {x: ox + x, y: 2.65, z: -2.4, ry, thick: 0.003}), box(1.08, 0.08, 0.06, '#2a2e36', {x: ox + x, y: 1.75, z: -2.4, ry, thick: 0.003})); }
  // St. Elmo streaks on the glass
  const streaks = new THREE.Group(); { const r = rng(31); for (let i = 0; i < 46; i++) { const len = 0.1 + r() * 0.3; const s = new THREE.Mesh(new THREE.BoxGeometry(len, 0.012, 0.01), glowMat(['#9fdcff', '#c9b8ff', '#ffffff'][i % 3], 0.9)); s.position.set(ox - 2.1 + r() * 4.2, 1.8 + r() * 0.8, -2.36); s.rotation.z = (r() - 0.5) * 2.6; streaks.add(s); } } G.add(streaks);
  const paneGlow = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.1), glowMat('#6fb8ff', 0)); paneGlow.position.set(ox, 2.2, -2.34); G.add(paneGlow);
  // instrument panel (canvas: dials + 4 engine lights)
  const [pc, pg] = mkCanvas(1000, 820); const panelTex = texOf(pc);
  const panelM = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.64), new THREE.MeshBasicMaterial({map: panelTex})); panelM.position.set(ox, 0.95, -1.95); panelM.rotation.x = -0.25; G.add(panelM);
  G.add(box(4.6, 1.6, 0.5, '#2a2e36', {x: ox, y: 0.85, z: -2.3, thick: 0.01}));
  let panelKey = '';
  const te = ctx.first('mesin_mati'); const engOut = te !== null ? [te, te + 0.5, te + 1.0, te + 1.4] : [1e9, 1e9, 1e9, 1e9]; // order: 4, 2, 1, 3
  const outIdx = [3, 1, 0, 2];
  const engOnAt = (i, t) => { const k = outIdx.indexOf(i); return t < engOut[k]; };
  function drawPanel(t) {
    const st = [0, 1, 2, 3].map((i) => engOnAt(i, t));
    const key = st.join() + Math.floor(t * 8); if (key === panelKey) return; panelKey = key;
    const g = pg; g.fillStyle = '#22262e'; g.fillRect(0, 0, 1000, 820);
    g.strokeStyle = '#4a505c'; g.lineWidth = 8; g.strokeRect(6, 6, 988, 808);
    for (let i = 0; i < 4; i++) {
      const cx = 250 + (i % 2) * 500, cy = Math.floor(i / 2) * 410, on = st[i];
      g.fillStyle = on ? '#3bd16f' : ((t * 4) % 1 < 0.6 ? '#ff3b2e' : '#6a1a14'); g.fillRect(cx - 200, cy + 30, 400, 100); g.strokeStyle = '#111'; g.lineWidth = 8; g.strokeRect(cx - 200, cy + 30, 400, 100);
      g.fillStyle = '#111'; g.font = 'bold 72px Arial'; g.textAlign = 'center'; g.fillText('MESIN ' + (i + 1), cx, cy + 106);
      const dy = cy + 270;
      g.fillStyle = '#111418'; g.beginPath(); g.arc(cx, dy, 115, 0, 7); g.fill(); g.strokeStyle = '#c9ccd2'; g.lineWidth = 8; g.stroke();
      g.strokeStyle = '#6a7080'; g.lineWidth = 5; for (let k = 0; k <= 10; k++) { const a = Math.PI * 0.75 + k / 10 * Math.PI * 1.5; g.beginPath(); g.moveTo(cx + Math.cos(a) * 90, dy + Math.sin(a) * 90); g.lineTo(cx + Math.cos(a) * 108, dy + Math.sin(a) * 108); g.stroke(); }
      const v = on ? 0.82 + Math.sin(t * 3 + i) * 0.02 : Math.max(0.03, 0.82 - (t - engOut[outIdx.indexOf(i)]) * 0.9);
      const a = Math.PI * 0.75 + v * Math.PI * 1.5; g.strokeStyle = on ? '#fff6dc' : '#ff6a4a'; g.lineWidth = 12; g.beginPath(); g.moveTo(cx, dy); g.lineTo(cx + Math.cos(a) * 88, dy + Math.sin(a) * 88); g.stroke();
    }
    panelTex.needsUpdate = true;
  }
  const crew = [ctx.addChar({palette: 'navy', hat: 'none', seed: 41, mustache: true}, ox - 1.1, 0.05, -0.7), ctx.addChar({palette: 'navy', hat: 'none', seed: 42}, ox + 1.1, 0.05, -0.7), ctx.addChar({palette: 'navy', hat: 'none', seed: 43, glasses: true}, ox + 1.9, 0.05, 0.6)];
  for (const [x, z] of [[-1.1, -0.35], [1.1, -0.35], [1.9, 0.95]]) { const s = seat('#4a3a32'); G.add(at(s, ox + x, 0, z)); }
  G.add(box(0.7, 1.4, 0.4, '#3a3e48', {x: ox + 2.25, y: 1.3, z: -0.2, thick: 0.006}));
  const smokeC = particles(ox, 1, {n: 120, w: 4.5, d: 4.5, h: 3, color: '#d8d2ca', size: 7, speed: -0.15}); G.add(smokeC);


  const update = (t, k) => {
    drawPanel(t);
    const ca = since('cahaya_aneh', t); const el = ca === null ? 0 : ctx.ease(t, ca, ca + 1.5);
    streaks.visible = el > 0.01; streaks.children.forEach((s, i) => { s.material.opacity = el * (0.4 + 0.6 * Math.abs(Math.sin(t * (9 + i % 7) + i))); });
    paneGlow.material.opacity = el * (0.18 + 0.08 * Math.sin(t * 17));
    const as = since('asap', t); const sm = as === null ? 0 : ctx.ease(t, as, as + 3); smokeC.visible = sm > 0.01; smokeC.material.opacity = 0.35 * sm; smokeC.material.transparent = true; smokeC.userData.update(t);
    const off = engOut[0] < t;
    crew[0].userData.armR.rotation.z = off ? 2.2 + Math.sin(t * 5) * 0.1 : 0.6; crew[1].userData.armL.rotation.z = off ? -2.0 : -0.4; crew[2].userData.armR.rotation.z = off ? 1.8 + Math.sin(t * 7) * 0.2 : 0.3;
  };
  const focus = {luas: {p: [ox + 1.8, 2.2, 2.6], l: [ox, 1.9, -2.2]}, kaca: {p: [ox + 0.3, 2.3, 0.6], l: [ox, 2.2, -2.4]}, panel: {p: [ox, 1.7, 1.5], l: [ox, 1.0, -1.9]}, penumpang: {p: [ox + 1.2, 1.9, 2.4], l: [ox + 1.2, 1.5, -0.7]}};
  return {focus, update, light: () => 'kokpit', spots: {default: {none: true}}};
}
