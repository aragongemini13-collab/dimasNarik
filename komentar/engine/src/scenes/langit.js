// Sky scenes: pesawat (airliner over clouds), meteor, komet, gerhana, aurora, satelit, balon
import * as THREE from 'three';
import {toon, box, cyl, ink, ground, rng} from '../kit.js';
import {jumbo, cloudDeck, glowMat, particles} from '../helpers.js';
import {nightSky, clouds, skyLight} from './common.js';

export function build(ctx) {
  const {ox, params, G, since} = ctx;
  const obj = params.object;
  const night = params.time === 'malam' || ['meteor', 'komet', 'aurora', 'satelit'].includes(obj) && params.time !== 'siang';
  const ns = nightSky(G, ox, 1401); ns.set(night);
  const Y = obj === 'pesawat' ? 30 : 0;
  // ground / cloud deck
  let deck = null, deck2 = null;
  if (obj === 'pesawat' || obj === 'balon') { deck = cloudDeck(ox, 18, 70, 1402, night ? '#3d4c6e' : '#f2f2f6'); deck2 = cloudDeck(ox, 8, 50, 1403, night ? '#2d3a58' : '#e2e6ee', 320); G.add(deck, deck2); }
  else { G.add(ground(400, 300, night ? '#2a3a2a' : '#6f9a52', {x: ox, z: -60, seed: 1404, repeat: 10})); for (const [x, z, h] of [[-60, -160, 40], [40, -200, 55], [110, -170, 38], [-130, -190, 50]]) { const m = new THREE.Mesh(new THREE.ConeGeometry(h * 1.4, h, 6), toon(night ? '#2f3f3a' : '#5f8a5a', null, {flatShading: true})); m.position.set(ox + x, h / 2 - 1, z); G.add(m); } }
  let thing = null; const parts = {};
  if (obj === 'pesawat') { thing = jumbo(); thing.position.set(ox, Y, 0); G.add(thing); }
  if (obj === 'meteor' || obj === 'komet') {
    thing = new THREE.Group(); const head = new THREE.Mesh(new THREE.SphereGeometry(obj === 'meteor' ? 2.2 : 3, 16, 12), new THREE.MeshBasicMaterial({color: obj === 'meteor' ? '#ffd27a' : '#e8f4ff'})); thing.add(head);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(obj === 'meteor' ? 5 : 8, 16, 12), glowMat(obj === 'meteor' ? '#ff9a3a' : '#9fdcff', 0.35)); thing.add(glow);
    for (let i = 0; i < 10; i++) { const tl = new THREE.Mesh(new THREE.ConeGeometry(obj === 'meteor' ? 2 - i * 0.12 : 4 - i * 0.2, obj === 'meteor' ? 26 : 70, 10, 1, true), glowMat(obj === 'meteor' ? ['#ffb45a', '#ff7a2e'][i % 2] : ['#cfeaff', '#9fdcff'][i % 2], 0.25 - i * 0.015)); tl.rotation.z = Math.PI / 2; tl.position.x = -(obj === 'meteor' ? 13 : 35) - i * 0.5; thing.add(tl); }
    thing.position.set(ox + 40, 80, -160); thing.rotation.z = obj === 'meteor' ? -0.5 : -0.2; G.add(thing);
    parts.flashBall = new THREE.Mesh(new THREE.SphereGeometry(30, 16, 12), glowMat('#fff2c0', 0)); parts.flashBall.position.set(ox, 60, -160); G.add(parts.flashBall);
  }
  if (obj === 'gerhana') { parts.sun = new THREE.Mesh(new THREE.SphereGeometry(14, 32, 20), new THREE.MeshBasicMaterial({color: '#fff2b0', fog: false})); parts.sun.position.set(ox, 90, -300); G.add(parts.sun); parts.corona = new THREE.Mesh(new THREE.SphereGeometry(19, 32, 20), glowMat('#fff6dc', 0.35)); parts.corona.position.copy(parts.sun.position); G.add(parts.corona); parts.moon = new THREE.Mesh(new THREE.SphereGeometry(14.2, 32, 20), new THREE.MeshBasicMaterial({color: '#141018', fog: false})); parts.moon.position.set(ox - 30, 90, -290); G.add(parts.moon); }
  if (obj === 'aurora') { parts.ribbons = []; for (let i = 0; i < 4; i++) { const geo = new THREE.PlaneGeometry(260, 50, 60, 1); const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({color: ['#5fffb0', '#5fd0ff', '#b08aff', '#5fffb0'][i], transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false, fog: false})); m.position.set(ox, 110 + i * 12, -220 - i * 20); m.userData.base = Float32Array.from(geo.attributes.position.array); G.add(m); parts.ribbons.push(m); } }
  if (obj === 'satelit') { thing = new THREE.Group(); thing.add(box(3, 2, 2, '#c9ccd2', {thick: 0.02})); for (const s of [-1, 1]) thing.add(box(7, 0.1, 2.4, '#2f4a7a', {x: s * 5.2, thick: 0.01})); const dish = new THREE.Mesh(new THREE.ConeGeometry(1.2, 0.8, 16, 1, true), toon('#f2f0ea', null, {side: THREE.DoubleSide})); dish.position.y = 1.5; thing.add(dish); thing.position.set(ox, 70, -120); G.add(thing); }
  if (obj === 'balon') { thing = new THREE.Group(); const env = new THREE.Mesh(new THREE.SphereGeometry(5, 20, 16), toon('#e0533d')); env.scale.y = 1.2; env.position.y = 9; ink(env, 0.04, false); thing.add(env); for (let i = 0; i < 6; i++) { const st = new THREE.Mesh(new THREE.SphereGeometry(5.02, 20, 16, i / 6 * Math.PI * 2, 0.25), toon('#f6ecd6')); st.scale.y = 1.2; st.position.y = 9; thing.add(st); } thing.add(box(2, 1.2, 2, '#8a5a3b', {y: 1.2, thick: 0.02})); thing.position.set(ox, 22, 0); G.add(thing); }
  clouds(G, ox, 5, 1410, {y: 44, z: -160, spread: 110, size: 8, color: night ? '#3d4c6e' : undefined});
  const update = (t, k) => {
    if (deck) { const tf = since('jatuh', t); deck.userData.scroll(t * 30); deck2.userData.scroll(t * 22); }
    if (obj === 'pesawat') { const off = since('mesin_mati', t); const on = off === null ? 1 : 1 - ctx.ease(t, off, off + 1.5); thing.userData.engines([on, on, on, on], t, 0.3 + 0.7 * on); thing.userData.blink(t); thing.rotation.z = off === null ? 0 : -0.06 * ctx.ease(t, off, off + 3); const ca = since('cahaya_aneh', t); thing.userData.setElmo(ca === null ? 0 : ctx.ease(t, ca, ca + 1), t); thing.position.y = Y + Math.sin(t * 0.8) * 0.15; }
    if (obj === 'meteor' || obj === 'komet') { const tj = since('jatuh', t), tl = since('ledakan', t); const p = (t % 60) * (obj === 'meteor' ? 7 : 1.2); if (obj === 'meteor') { const k2 = tj !== null ? ctx.ease(t, tj, tj + 4) : 0.15; thing.position.set(ox + 40 - k2 * 50, 80 - k2 * 45, -160); } else thing.position.set(ox + 40 - (t % 40) * 0.4, 80, -160); parts.flashBall.material.opacity = tl !== null && t - tl < 0.8 ? 0.8 * (1 - (t - tl) / 0.8) : 0; if (tl !== null && t - tl > 0.1 && obj === 'meteor') thing.visible = false; }
    if (obj === 'gerhana') { const kk = Math.min(1, ((t % 1000) - (ctx.S[k] ? ctx.S[k].start : 0)) / 4 + 0.4); parts.moon.position.x = ox - 30 + Math.min(1, kk) * 30; parts.corona.material.opacity = 0.2 + kk * 0.3; }
    if (parts.ribbons) { const nk = since('nyala', t) !== null ? 1.6 : 1; parts.ribbons.forEach((m, i) => { const p = m.geometry.attributes.position; const b = m.userData.base; for (let j = 0; j < p.count; j++) { const x = b[j * 3]; p.setZ(j, Math.sin(x * 0.03 + t * 0.6 + i) * 18); p.setY(j, b[j * 3 + 1] + Math.sin(x * 0.05 + t * 0.9 + i * 2) * 6); } p.needsUpdate = true; m.material.opacity = 0.28 * nk + Math.sin(t * 1.3 + i) * 0.05; }); }
    if (obj === 'satelit') { thing.rotation.y = t * 0.2; thing.position.x = ox - 20 + (t % 60) * 0.8; }
    if (obj === 'balon') thing.position.y = 22 + Math.sin(t * 0.5) * 0.6;
  };
  const tp = thing ? thing.position : new THREE.Vector3(ox, 60, -160);
  const focus = obj === 'pesawat' ? {luas: {p: [ox - 4, Y + 3, 26], l: [ox, Y + 1, 0]}, objek: {p: [ox + 5, Y - 1.4, 10.5], l: [ox + 2, Y - 1.2, 4.5]}, bawah: {p: [ox + 18, Y + 4, 20], l: [ox, Y - 4, 0]}}
    : obj === 'balon' ? {luas: {p: [ox + 8, 24, 26], l: [ox, 26, 0]}, objek: {p: [ox + 4, 24, 12], l: [ox, 27, 0]}, bawah: {p: [ox + 10, 30, 22], l: [ox, 14, 0]}}
    : {luas: {p: [ox, 4, 30], l: [ox + 10, 50, -160]}, objek: {p: [ox + 10, 20, 40], l: [tp.x, tp.y, tp.z]}, bawah: {p: [ox - 6, 2.5, 20], l: [ox, 30, -160]}};
  return {focus, update, light: () => (night ? 'malam' : skyLight(params.time)), spots: {default: {none: true}}};
}
