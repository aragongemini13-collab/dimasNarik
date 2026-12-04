// Airport at day/night: runway lights, terminal, tower; plane lands / takes off / parked
import * as THREE from 'three';
import {toon, box, cyl, sign, facade, lampPost, ground, cloud} from '../kit.js';
import {jumbo, noShadow} from '../helpers.js';
import {nightSky, skyLight} from './common.js';

export function build(ctx) {
  const {ox, params, G, since} = ctx;
  const night = params.time === 'malam';
  G.add(ground(260, 140, '#2f4a32', {x: ox, z: -20, seed: 221, repeat: 16}));
  const rwy = new THREE.Mesh(new THREE.BoxGeometry(160, 0.1, 9), toon('#3a3d44')); rwy.position.set(ox, 0.03, 0); G.add(rwy);
  for (let i = 0; i < 30; i++) G.add(box(2.4, 0.02, 0.25, '#f2f0ea', {x: ox - 75 + i * 5.2, y: 0.09, thick: 0.001, edges: false}));
  const rLights = []; for (let i = 0; i < 46; i++) for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), new THREE.MeshBasicMaterial({color: i % 9 === 0 ? '#ff6a4a' : '#fff1c0'})); l.position.set(ox - 78 + i * 3.5, 0.15, s * 4.8); G.add(l); rLights.push(l); }
  for (let i = 0; i < 8; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 4), new THREE.MeshBasicMaterial({color: '#ffffff'})); l.position.set(ox - 84 - i * 3, 0.3, 0); G.add(l); }
  const term = facade({w: 30, h: 7, d: 1, color: '#d9cbb0', cols: 8, rows: 2, seed: 223, lit: true}); term.position.set(ox + 10, 0, -22); G.add(term);
  const tsign = sign(String(params.name || 'BANDARA').toUpperCase().slice(0, 22), 14, 1.4, {bg: '#2f5d62', fg: '#fff6dc', w: 1024, h: 110, font: 'bold 72px Arial'}); tsign.position.set(ox + 10, 7.8, -21.4); G.add(tsign);
  const tower = new THREE.Group(); tower.add(cyl(0.9, 1.2, 12, '#d9cbb0', {y: 6, seg: 14, thick: 0.01})); tower.add(cyl(2.2, 1.8, 2.2, '#3a4a5a', {y: 13, seg: 14, thick: 0.01})); const tw = new THREE.Mesh(new THREE.CylinderGeometry(2.21, 1.81, 1.2, 14, 1, true), new THREE.MeshBasicMaterial({color: '#ffd58a', side: THREE.DoubleSide})); tw.position.y = 13; tower.add(tw); tower.position.set(ox - 16, 0, -24); G.add(tower);
  for (const x of [-30, -6, 26, 40]) G.add(lampPost(ox + x, -12, 6));
  const crowdR = []; [['mustard', 'cap'], ['red', 'none'], ['teal', 'none'], ['navy', 'bowler'], ['pink', 'none'], ['welder', 'cap']].forEach(([p, h], i) => crowdR.push(ctx.addChar({palette: p, hat: h, seed: 230 + i, scale: 1.0}, ox + 8 + i * 1.2, 0.05, -8.4 + (i % 2) * 0.5)));
  const landJet = jumbo({frost: true}); landJet.position.x = ox; G.add(landJet);
  for (let i = 0; i < 4; i++) G.add(noShadow(cloud(ox - 60 + i * 40, 40 + (i % 2) * 6, -120, 6, '#3d4c6e')));


  const ns = nightSky(G, ox, 1501); ns.set(night);
  if (!night) crowdR.forEach(() => {});
  const span = (k) => [ctx.S[k] ? ctx.S[k].start : 0, ctx.S[k] ? ctx.S[k].end : 5];
  const update = (t, k, env) => {
    const [s0, s1] = span(k);
    const td = env.ev('mendarat') ?? (s0 + (s1 - s0) * 0.45);
    let x, y, pitch;
    if (params.action === 'parkir') { x = ox + 4; y = 1.9; pitch = 0; }
    else if (params.action === 'lepas_landas') { const d = Math.max(0, t - s0); x = ox - 30 + 3 * d * d; y = 1.9 + Math.max(0, x - (ox + 10)) * 0.18; pitch = Math.min(0.15, Math.max(0, x - (ox + 10)) * 0.01); }
    else { const a = s0 - 0.4; const kk = Math.min(1, Math.max(0, (t - a) / Math.max(0.5, td - a))); if (t < td) { x = ox - 80 + kk * 70; y = 14 * (1 - kk) + 1.9; pitch = 0.04 + 0.05 * (1 - kk); } else { const d = Math.min(3.4, t - td); x = ox - 10 + 22 * d - 3.2 * d * d; y = 1.9; pitch = Math.max(0, 0.04 - d * 0.05); } }
    landJet.position.set(x, y, 0); landJet.rotation.z = pitch; landJet.userData.engines([1, 1, 1, 1], t); landJet.userData.blink(t);
    const cheer = since('sorak', t) !== null;
    crowdR.forEach((c, i) => { c.userData.armR.rotation.z = cheer ? 2.6 + Math.sin(t * 8 + i) * 0.2 : 0.3; c.userData.armL.rotation.z = cheer ? -2.6 - Math.sin(t * 8 + i) * 0.2 : -0.3; c.position.y = 0.05 + (cheer ? Math.abs(Math.sin(t * 8 + i)) * 0.15 : 0); });
  };
  const focus = {luas: {p: [ox - 20, 6, 26], l: [ox - 20, 4, 0]}, landasan: {p: [ox - 10, 2.5, 20], l: [ox - 8, 2, 0]}, terminal: {p: [ox + 6, 3, 8], l: [ox + 10, 3, -14]}};
  return {focus, update, light: () => (night ? {preset: 'malam', pt: {c: '#ffe2a6', i: 10, pos: [ox + 10, 6, -6], d: 30}} : skyLight(params.time)), spots: {default: {none: true}}};
}
