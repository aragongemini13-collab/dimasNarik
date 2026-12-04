// Table map: region bbox from catalog, per-shot pins / routes / rings / plumes / areas from shot.map
import * as THREE from 'three';
import {INK, toon, box, cyl, sign, paintTex, ink} from '../kit.js';
import {mkCanvas, texOf, jumbo, perahu} from '../helpers.js';
import * as P from '../props.js';
import {LANDS} from '../mapdata.js';
import CATALOG from '../catalog.json';

export function build(ctx) {
  const {ox, params, G, T, shots} = ctx;
  const [L0, L1, A0, A1] = CATALOG.regions[params.region] || CATALOG.regions.indonesia;
  const midLat = (A0 + A1) / 2, kx = Math.max(0.35, Math.cos(midLat * Math.PI / 180));
  let MW = 26, MH = MW * (A1 - A0) / ((L1 - L0) * kx);
  if (MH > 30) { MW *= 30 / MH; MH = 30; }
  const cz = 0;
  const xz = (lon, lat) => [ox + ((lon - L0) / (L1 - L0) - 0.5) * MW, cz + (0.5 - (lat - A0) / (A1 - A0)) * MH];
  const CW = MW >= MH ? 2560 : Math.round(2560 * MW / MH), CH = MW >= MH ? Math.round(2560 * MH / MW) : 2560;
  const U = (lon) => (lon - L0) / (L1 - L0) * CW, V = (lat) => (A1 - lat) / (A1 - A0) * CH;
  // table + base map
  const tt = paintTex('#7a4f33', {seed: 71, stripes: (g, W, H) => { g.strokeStyle = 'rgba(40,20,10,0.35)'; g.lineWidth = 3; for (let i = 0; i < 14; i++) { g.beginPath(); g.moveTo(0, i * H / 14); g.bezierCurveTo(W * 0.3, i * H / 14 + 6, W * 0.6, i * H / 14 - 6, W, i * H / 14); g.stroke(); } }}); tt.repeat.set(4, 2);
  const table = new THREE.Mesh(new THREE.BoxGeometry(MW + 16, 1, MH + 14), toon('#ffffff', tt)); table.position.set(ox, -0.52, cz + 2); table.receiveShadow = true; G.add(table);
  const [baseC, bg] = mkCanvas(CW, CH), [mapC, mg] = mkCanvas(CW, CH);
  bg.fillStyle = '#6fa8c9'; bg.fillRect(0, 0, CW, CH);
  const step = (L1 - L0) > 120 ? 30 : (L1 - L0) > 40 ? 10 : 5;
  bg.strokeStyle = 'rgba(255,255,255,0.2)'; bg.lineWidth = 2;
  for (let lon = Math.ceil(L0 / step) * step; lon <= L1; lon += step) { bg.beginPath(); bg.moveTo(U(lon), 0); bg.lineTo(U(lon), CH); bg.stroke(); }
  for (let lat = Math.ceil(A0 / step) * step; lat <= A1; lat += step) { bg.beginPath(); bg.moveTo(0, V(lat)); bg.lineTo(CW, V(lat)); bg.stroke(); }
  const lw = Math.max(3, Math.round(CW / 520));
  for (const poly of LANDS) for (const off of [-360, 0, 360]) {
    let minL = 1e9, maxL = -1e9; for (const [lo] of poly) { minL = Math.min(minL, lo + off); maxL = Math.max(maxL, lo + off); }
    if (maxL < L0 - 5 || minL > L1 + 5) continue;
    bg.beginPath(); poly.forEach(([lo, la], i) => (i ? bg.lineTo(U(lo + off), V(la)) : bg.moveTo(U(lo + off), V(la)))); bg.closePath();
    bg.fillStyle = '#ead9ac'; bg.fill(); bg.strokeStyle = INK; bg.lineWidth = lw; bg.stroke();
  }
  const vg = bg.createRadialGradient(CW / 2, CH / 2, Math.min(CW, CH) * 0.3, CW / 2, CH / 2, Math.max(CW, CH) * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(70,40,20,0.35)'); bg.fillStyle = vg; bg.fillRect(0, 0, CW, CH);
  mg.drawImage(baseC, 0, 0);
  const mapTex = texOf(mapC);
  const mapM = new THREE.Mesh(new THREE.PlaneGeometry(MW, MH), new THREE.MeshBasicMaterial({map: mapTex})); mapM.rotation.x = -Math.PI / 2; mapM.position.set(ox, 0.02, cz); G.add(mapM);
  G.add(box(MW + 0.6, 0.05, MH + 0.6, '#d8c39a', {x: ox, y: -0.01, z: cz, thick: 0.01}));
  const S = Math.max(MW, MH) / 26; // object scale
  // desk dressing
  const calTxt = (shots.find((s) => s.map && s.map.date) || {map: {}}).map.date || '';
  const cal = new THREE.Group(); const cs = sign(String(calTxt || '').slice(0, 12) || ' ', 2.6, 1.4, {bg: '#fff6dc', w: 640, h: 340, font: 'bold 110px Arial'}); cs.position.y = 0.9; cs.rotation.x = -0.25; cal.add(cs); cal.add(box(2.65, 0.25, 0.08, '#e0533d', {y: 1.65, thick: 0.006}));
  const calPos = [ox - MW / 2 + 2.2, cz + MH / 2 + 2.6]; cal.position.set(calPos[0], 0, calPos[1]); cal.rotation.y = 0.25; G.add(cal); cal.visible = !!calTxt;
  const books = new THREE.Group(); ['#7a3b33', '#2f5d62', '#c9a046'].forEach((c, i) => books.add(box(2.2 - i * 0.2, 0.35, 1.5, c, {y: 0.18 + i * 0.36, thick: 0.01}))); books.position.set(ox + MW / 2 + 3, 0, cz + MH / 2 - 1); books.rotation.y = 0.3; G.add(books);
  const mug = P.mug('#2f5d62'); mug.scale.setScalar(4); mug.position.set(ox + MW / 2 + 2.5, 0, cz + MH / 2 + 3); G.add(mug);
  const compass = new THREE.Group(); compass.add(cyl(0.9, 0.9, 0.12, '#c9a046', {y: 0.06, seg: 24, thick: 0.01}), cyl(0.78, 0.78, 0.02, '#f7f0de', {y: 0.13, seg: 24, thick: 0.003}), box(1.2, 0.03, 0.08, '#c43d32', {y: 0.15, thick: 0.002})); compass.position.set(ox - MW / 2 - 2.5, 0, cz - MH / 2 + 2); G.add(compass);
  const toy = perahu('#7a4f33'); toy.scale.setScalar(0.4); toy.position.set(ox + MW / 2 + 4.5, 0.03, cz - 2); toy.rotation.y = 0.6; G.add(toy);

  // per-shot overlays
  const items = {};
  for (const s of shots) {
    const m = s.map || {}; const k = s.key;
    const pins = (m.pins || []).slice(0, 6).filter((p) => isFinite(p.lon) && isFinite(p.lat)).map((p, i) => {
      const [x, z] = xz(+p.lon, +p.lat); const g = new THREE.Group();
      g.add(cyl(0.035 * S, 0.035 * S, 0.9 * S, '#bdbdbd', {y: 0.45 * S, seg: 6, thick: 0.003}));
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.2 * S, 12, 8), toon(p.color || ['#e0533d', '#2f6db3', '#e0b04a', '#2f5d62'][i % 4])); ball.position.y = 0.92 * S; ink(ball, 0.012, false); g.add(ball);
      let lbl = null; if (p.name) { lbl = sign(String(p.name).toUpperCase().slice(0, 18), 2.8 * S, 0.7 * S, {bg: i === 0 ? '#ffd9c4' : '#f2e6cc', w: 640, h: 160, font: 'bold 80px Arial'}); lbl.position.set(0, 1.55 * S, 0); g.add(lbl); }
      g.position.set(x, 0, z); g.visible = false; G.add(g);
      return {g, lbl, at: T(k, p.at ?? 0), x, z};
    });
    const icons = (m.routes || []).slice(0, 3).map((r) => { const ic = r.icon === 'kapal' ? perahu('#7a4f33') : jumbo(); ic.scale.setScalar(ic.userData.engines ? 0.08 * S : 0.3 * S); ic.visible = false; G.add(ic); return ic; });
    items[k] = {m, pins, icons};
  }
  const routeP = (r, p) => [r.from[0] + (r.to[0] - r.from[0]) * p, r.from[1] + (r.to[1] - r.from[1]) * p];
  const diag = Math.hypot(L1 - L0, A1 - A0);
  let lastKey = '';
  function draw(t, k) {
    const it = items[k]; const key = k + Math.round(t * 30); if (key === lastKey) return; lastKey = key;
    mg.drawImage(baseC, 0, 0);
    const m = it.m;
    for (const a of (m.areas || []).slice(0, 4)) { const a0 = T(k, a.at ?? 0); if (t < a0) continue; const kk = Math.min(1, (t - a0) / 0.6); const r = Math.max(2, (a.radius || 3) / (L1 - L0) * CW * kk); mg.fillStyle = (a.color || '#e0533d') + '55'; mg.beginPath(); mg.arc(U(a.lon), V(a.lat), r, 0, 7); mg.fill(); mg.strokeStyle = a.color || '#e0533d'; mg.lineWidth = 8; mg.stroke(); }
    for (const pl of (m.plumes || []).slice(0, 3)) { const a0 = T(k, pl.at ?? 0); if (t < a0) continue; const kk = Math.min(1, (t - a0) / 2.5); const ang = ((pl.dir ?? 250) - 90) * Math.PI / 180; const len = (pl.len || diag * 0.12) * kk; for (let i = 0; i < 24; i++) { const q = i / 23; const lo = pl.lon + Math.cos(ang) * len * q, la = pl.lat - Math.sin(ang) * len * q; const r = (CW / 60) * (0.6 + q * 2.2); const x = U(lo) + Math.sin(i * 3.1 + t) * 6, y = V(la) + Math.sin(i * 1.7) * 10; const gr = mg.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(90,82,76,0.75)'); gr.addColorStop(1, 'rgba(90,82,76,0)'); mg.fillStyle = gr; mg.beginPath(); mg.arc(x, y, Math.max(1, r), 0, 7); mg.fill(); } }
    for (const rg of (m.rings || []).slice(0, 3)) { const a0 = T(k, rg.at ?? 0); if (t < a0) continue; const el = t - a0; const sp = (rg.speed || diag / 4) / (L1 - L0) * CW; for (let i = 0; i < 6; i++) { const r = el * sp - i * CW / 28; if (r <= 2) continue; const al = Math.max(0, 1 - r / (CW * 0.9)); mg.strokeStyle = `rgba(224,83,61,${0.85 * al})`; mg.lineWidth = Math.max(6, CW / 160); mg.beginPath(); mg.arc(U(rg.lon), V(rg.lat), Math.max(1, r), 0, 7); mg.stroke(); mg.strokeStyle = `rgba(255,246,220,${0.7 * al})`; mg.lineWidth = Math.max(3, CW / 500); mg.beginPath(); mg.arc(U(rg.lon), V(rg.lat), Math.max(1, r - CW / 180), 0, 7); mg.stroke(); } }
    for (const r of (m.routes || []).slice(0, 3)) { if (!r.from || !r.to) continue; const a0 = T(k, r.at ?? 0), b0 = T(k, r.until ?? (S_WORDS(k))); const p = Math.min(1, Math.max(0, (t - a0) / Math.max(0.3, b0 - a0))); if (p <= 0) continue; mg.save(); mg.strokeStyle = r.color || '#d33a2c'; mg.lineWidth = Math.max(6, CW / 280); mg.setLineDash([CW / 110, CW / 180]); mg.lineDashOffset = -t * 50; mg.beginPath(); mg.moveTo(U(r.from[0]), V(r.from[1])); const [lo, la] = routeP(r, p); mg.lineTo(U(lo), V(la)); mg.stroke(); mg.restore(); }
    mapTex.needsUpdate = true;
  }
  const S_WORDS = (k) => ctx.S[k] ? ctx.S[k].words : 1;
  let curK = null;
  const update = (t, k) => {
    if (curK !== k) { for (const [kk, it] of Object.entries(items)) { it.pins.forEach((p) => { p.g.visible = false; }); it.icons.forEach((i) => { i.visible = false; }); } curK = k; }
    const it = items[k]; if (!it) return;
    draw(t, k);
    it.pins.forEach((p) => { const on = t >= p.at - 0.05; p.g.visible = on; if (on) { const kk = ctx.ease(t, p.at - 0.05, p.at + 0.3); p.g.position.y = (1 - kk) * 2 * S; if (p.lbl) { p.lbl.scale.setScalar(Math.max(0.01, kk)); } } });
    (it.m.routes || []).slice(0, 3).forEach((r, i) => { const ic = it.icons[i]; if (!ic || !r.from || !r.to) return; const a0 = T(k, r.at ?? 0), b0 = T(k, r.until ?? S_WORDS(k)); const p = Math.min(1, Math.max(0, (t - a0) / Math.max(0.3, b0 - a0))); ic.visible = t >= a0; const [lo, la] = routeP(r, p); const [x, z] = xz(lo, la); ic.position.set(x, 0.9 * S, z); const [x0, z0] = xz(...r.from), [x1, z1] = xz(...r.to); ic.rotation.y = Math.atan2(-(z1 - z0), x1 - x0); if (ic.userData.engines) ic.userData.engines([1, 1, 1, 1], t); });
  };
  // camera targets
  const D = Math.max(MW * 0.95, MH * 0.75);
  const focus = {luas: {p: [ox, D * 0.82, cz + D * 0.62], l: [ox, 0, cz + MH * 0.04]}, kalender: {p: [calPos[0] + 0.6, 3.6, calPos[1] + 4.2], l: [calPos[0], 0.9, calPos[1]]}};
  const focusFor = (k, name) => {
    const it = items[k]; const m = name.match(/^pin(\d)$/);
    if (m && it && it.pins[+m[1] - 1]) { const p = it.pins[+m[1] - 1]; const d = 7 * S; return {p: [p.x, d * 0.75, p.z + d * 0.62], l: [p.x, 0, p.z]}; }
    if (m && it && it.pins[0]) { const p = it.pins[0]; const d = 7 * S; return {p: [p.x, d * 0.75, p.z + d * 0.62], l: [p.x, 0, p.z]}; }
    return focus[name] || focus.luas;
  };
  return {focus, focusFor, update, light: () => 'meja', spots: {default: {none: true}}};
}
