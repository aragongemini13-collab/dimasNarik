// Volcano with village at its foot; stages tenang / berasap / meletus / awan_panas (events can switch stage mid-story)
import * as THREE from 'three';
import {toon, box, ink, ground, rng} from '../kit.js';
import {seaMesh, palm, stiltHouse, perahu, volcano, ashColumn, particles, glowMat} from '../helpers.js';
import * as P from '../props.js';
import {nightSky, clouds, weatherFx, skyLight} from './common.js';

export function build(ctx) {
  const {ox, params, G, since} = ctx;
  const island = params.setting !== 'daratan';
  const night = params.time === 'malam';
  const VZ = -70;
  G.add(ground(260, 200, island ? '#e2cc95' : '#6f9a52', {x: ox, z: -40, seed: 801, repeat: 14}));
  if (island) { const sea = seaMesh(ox, -40, 300, 220, '#2f7fb0', 48); sea.position.y = 0.02; G.add(sea); G.userData.sea = sea; }
  const beach = new THREE.Mesh(new THREE.BoxGeometry(80, 0.4, 26), toon('#e2cc95')); beach.position.set(ox, 0.05, 12); G.add(beach);
  const vol = volcano(30, 24, 5, '#4f8a45'); vol.position.set(ox, island ? 0 : 0, VZ); G.add(vol);
  const topY = 23.7;
  const crater = new THREE.Mesh(new THREE.CircleGeometry(4.2, 20), new THREE.MeshBasicMaterial({color: '#ff7a2e'})); crater.rotation.x = -Math.PI / 2; crater.position.set(ox, topY + 0.05, VZ); G.add(crater);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(6, 16, 12), glowMat('#ff8a3a', 0.3)); glow.position.set(ox, topY + 1, VZ); G.add(glow);
  const smoke = ashColumn(30, 18, 11, '#b9b2aa', 0.8); smoke.position.set(ox, topY, VZ); G.add(smoke);
  const col = ashColumn(80, 46, 9, '#7d7570', 1.25); col.position.set(ox, topY, VZ); G.add(col);
  const lavaBits = particles(ox, VZ, {n: 200, w: 12, d: 12, h: 26, color: '#ffb45a', size: 4, speed: -4}); lavaBits.position.y = topY; G.add(lavaBits);
  // pyroclastic flow: puffs rolling down the slope toward the camera
  const flow = new THREE.Group(); { const r = rng(811); for (let i = 0; i < 34; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), toon(['#8a8078', '#7d7570', '#9a928a'][i % 3])); ink(m, 0.04, false); m.userData.a = (r() - 0.5) * 1.4; m.userData.d = r(); m.userData.s = 2 + r() * 3; flow.add(m); } } G.add(flow);
  const ashFall = weatherFx(G, ox, 0, 'abu', {w: 80, d: 70, h: 30});
  // village
  const houses = [];
  for (const [x, z, s] of [[-12, -4, 1], [-5, -6, 2], [3, -5, 3], [10, -7, 4], [-18, -10, 5], [16, -11, 6], [-8, -14, 7], [7, -15, 8]]) { const h = stiltHouse(s, night); h.position.set(ox + x, 0.2, z); h.rotation.y = (s % 3 - 1) * 0.15; G.add(h); houses.push(h); }
  for (const [x, z, h, s] of [[-22, 4, 7, 821], [20, 3, 6.6, 822], [-14, 8, 6.4, 823], [13, 9, 7.2, 824], [-28, -6, 6.8, 825], [27, -5, 7, 826]]) { const p = palm(h, s); p.position.set(ox + x, 0.2, z); G.add(p); }
  if (island) for (const [x, z, c] of [[-6, 22, '#c43d32'], [5, 24, '#2f6db3'], [14, 21, '#d9a441']]) { const b = perahu(c); b.position.set(ox + x, 0.1, z); b.rotation.y = x * 0.05; G.add(b); }
  else for (const [x, z, s, sd] of [[-24, 10, 1.6, 831], [24, 12, 1.7, 832]]) { const t = P.tree(s, sd); t.position.set(ox + x, 0, z); G.add(t); }
  clouds(G, ox, 5, 840, {y: 34, z: -120, spread: 80, size: 7});
  const ns = nightSky(G, ox, 841); ns.set(night);

  const STAGES = ['tenang', 'berasap', 'meletus', 'awan_panas'];
  const stageAt = (t) => {
    let st = STAGES.indexOf(params.stage);
    if (since('meletus', t) !== null) st = Math.max(st, 2);
    if (since('awan_panas', t) !== null) st = Math.max(st, 3);
    return st;
  };
  const update = (t, k, env) => {
    const st = stageAt(t);
    if (G.userData.sea) G.userData.sea.userData.update(t, 0.8);
    const tm = since('meletus', t), ta = since('awan_panas', t);
    const grow = st >= 2 ? (tm === null ? 1 : Math.min(1, (t - tm) / 1.6)) : 0;
    col.visible = st >= 2; if (col.visible) col.userData.set(0.08 + grow * 0.92, t);
    smoke.visible = st === 1; if (smoke.visible && smoke.userData.set) smoke.userData.set(0.8, t);
    crater.visible = glow.visible = st >= 2 || night;
    glow.material.opacity = (st >= 2 ? 0.35 : 0.12) + Math.sin(t * 7) * 0.05;
    lavaBits.visible = st >= 2; if (lavaBits.visible) lavaBits.userData.update(t);
    const fk = st >= 3 ? (ta === null ? 0.6 : Math.min(1, (t - ta) / 5)) : 0;
    flow.visible = fk > 0; if (flow.visible) flow.children.forEach((m) => { const dist = (0.15 + fk * 0.85) * (0.6 + m.userData.d * 0.4); const ang = m.userData.a; const r = dist * 40; m.position.set(ox + Math.sin(ang) * r, Math.max(1.5, topY * (1 - dist * 1.25)) + Math.sin(t * 2 + m.userData.d * 9) * 0.3, VZ + Math.cos(ang) * r); m.scale.setScalar(m.userData.s * (0.6 + dist)); });
    const af = since('abu_turun', t) !== null || st >= 3; ashFall.set(af); if (af) ashFall.update(t);
    houses.forEach((h, i) => { if (since('gempa', t) !== null && t - since('gempa', t) < 2) h.rotation.z = Math.sin(t * 30 + i) * 0.02; else h.rotation.z = 0; });
  };
  const focus = {
    luas: {p: [ox + 8, 9, 34], l: [ox, 14, VZ + 10]},
    kawah: {p: [ox + 10, topY + 10, VZ + 34], l: [ox, topY + 6, VZ]},
    desa: {p: [ox + 4, 3.2, 10], l: [ox - 2, 2.2, -6]},
    laut: {p: [ox + 2, 2.4, 30], l: [ox, 8, VZ]},
    langit: {p: [ox, 4, 18], l: [ox, topY + 40, VZ]},
  };
  return {focus, update, light: (k) => { const st = stageAt(ctx.S[k] ? ctx.S[k].start + 0.5 : 0); return {preset: night ? 'malam' : (st >= 2 ? 'mendung' : skyLight(params.time)), pt: st >= 2 || night ? {c: '#ff8a3a', i: 60, pos: [ox, topY + 4, VZ], d: 160} : null}; },
    spots: {default: {x: ox, z: 4, y: 0.2, w: 5}, desa: {x: ox - 2, z: -1, y: 0.2, w: 4.5, run: [0.3, 0, 1]}, laut: {x: ox, z: 14, y: 0.25, w: 5}, luas: {x: ox + 4, z: 16, y: 0.25, w: 6, scale: 1.4}}};
}
