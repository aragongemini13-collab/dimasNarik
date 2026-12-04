// Old town street (1600s-1940s): kolonial (Batavia), eropa (brick, snow ok), asia (shophouses with lanterns)
import * as THREE from 'three';
import {toon, box, cyl, ink, paintTex, facade, lampPost, sign, rng, ground} from '../kit.js';
import {horse, particles} from '../helpers.js';
import * as P from '../props.js';
import {nightSky, clouds, weatherFx, skyLight, waterPlane, fire, cracks} from './common.js';

function carriage(c = '#6b2e2a') {
  const g = new THREE.Group();
  g.add(box(2.6, 1.3, 1.5, c, {x: -0.6, y: 1.25, thick: 0.02}), box(2.8, 0.12, 1.7, '#2b2b2e', {x: -0.6, y: 1.95, thick: 0.01}));
  for (const [x, z] of [[-1.6, 0.85], [-1.6, -0.85], [0.4, 0.85], [0.4, -0.85]]) { const w = cyl(0.45, 0.45, 0.08, '#3a2a1e', {seg: 14, thick: 0.01}); w.rotation.x = Math.PI / 2; w.position.set(x, 0.45, z); g.add(w); }
  const h = horse('#7a4f33'); h.position.set(2.2, 0, 0); g.add(h);
  return g;
}
export function build(ctx) {
  const {ox, params, G, since} = ctx;
  const night = params.time === 'malam';
  const snow = params.weather === 'salju';
  const style = params.style;
  const cob = paintTex(snow ? '#e8eef4' : '#7d7068', {seed: 1101, stripes: (g, W, H) => { g.strokeStyle = snow ? 'rgba(160,170,180,0.4)' : 'rgba(30,20,20,0.4)'; g.lineWidth = 2; for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) g.strokeRect(i * W / 16 + (j % 2) * 8, j * H / 16, W / 16, H / 16); }}); cob.repeat.set(20, 3);
  const street = new THREE.Mesh(new THREE.BoxGeometry(160, 0.2, 16), toon('#ffffff', cob)); street.position.set(ox, -0.1, 0); street.receiveShadow = true; G.add(street);
  const walk = snow ? '#f2f5f8' : '#a89a8c';
  G.add(box(160, 0.25, 3.5, walk, {x: ox, y: 0.12, z: -6.5, thick: 0.01}), box(160, 0.25, 3.5, walk, {x: ox, y: 0.12, z: 6.5, thick: 0.01}));
  G.add(ground(200, 120, snow ? '#eef2f6' : '#7fa05a', {x: ox, z: -50, seed: 1102, repeat: 12}));
  const pal = style === 'kolonial' ? ['#f2ead6', '#e8dcc0', '#f6f0e2', '#e6d6b8'] : style === 'asia' ? ['#b8453a', '#8a5a3b', '#c9a046', '#6b4a36'] : ['#a8543f', '#8c4a3a', '#b86a4f', '#7a4a3e', '#c47a5a'];
  const roofC = style === 'kolonial' ? '#a8433a' : style === 'asia' ? '#3a3a3f' : '#4a4446';
  const r = rng(1103);
  const bld = [];
  for (const side of [-1, 1]) for (let i = -6; i <= 6; i++) {
    const h = style === 'asia' ? 6 + (i % 2) * 1.5 : 9 + ((i * 7) % 5 + 5) % 5 * 1.6;
    const f = facade({w: 7.6, h, d: 0.5, color: pal[(i + 13 + side) % pal.length], cols: style === 'asia' ? 2 : 3, rows: style === 'asia' ? 2 : 3, seed: 1110 + i * 3 + side, lit: night});
    const g = new THREE.Group(); g.add(f);
    const back = box(7.6, h, 6, pal[(i + 13 + side) % pal.length], {y: h / 2, z: -3.2, thick: 0.02}); g.add(back);
    if (style === 'kolonial') { const rf = new THREE.Mesh(new THREE.ConeGeometry(5.6, 3, 4), toon(roofC)); rf.rotation.y = Math.PI / 4; rf.scale.set(1, 1, 0.85); rf.position.set(0, h + 1.5, -3); ink(rf, 0.03, false); g.add(rf); }
    if (style === 'asia') { const rf = box(8.4, 0.3, 7.4, roofC, {y: h + 0.2, z: -3, thick: 0.02}); g.add(rf); for (const lx of [-2, 2]) { const ln = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), new THREE.MeshBasicMaterial({color: '#e0533d'})); ln.scale.y = 1.25; ln.position.set(lx, 3.4, 0.8); g.add(ln); } }
    if (style === 'eropa') { g.add(box(7.8, 0.5, 6.4, '#5a4a44', {y: h + 0.25, z: -3, thick: 0.02})); g.add(cyl(0.3, 0.3, 1.6, '#6b4a3e', {x: 2, y: h + 1, z: -3, seg: 8})); if (snow) g.add(box(7.9, 0.25, 6.5, '#ffffff', {y: h + 0.62, z: -3, thick: 0.005})); }
    g.position.set(ox + i * 8, 0, side * 12); g.rotation.y = side > 0 ? Math.PI : 0; G.add(g); bld.push(g);
  }
  for (const x of [-28, -12, 4, 20, 36]) G.add(lampPost(ox + x, -5.2, 5)), G.add(lampPost(ox + x + 8, 5.2, 5));
  const cart = carriage(style === 'kolonial' ? '#2f5d62' : '#6b2e2a'); cart.position.set(ox - 10, 0, 1.8); G.add(cart);
  const cart2 = carriage('#3a2a1e'); cart2.position.set(ox + 18, 0, -2.2); cart2.rotation.y = Math.PI; G.add(cart2);
  if (style === 'kolonial') { const canal = waterPlane(160, 4, '#4f7f8f', 0.95); canal.position.set(ox, -0.2, 20); G.add(canal); }
  for (const [x, z] of [[-6, -5.5], [7, 5.6], [14, -5.4]]) { const b = P.barrel('#6b4a36'); b.position.set(ox + x, 0.2, z); G.add(b); }
  if (style !== 'asia') { const tw = new THREE.Group(); tw.add(box(6, 18, 6, style === 'kolonial' ? '#f2ead6' : '#8c4a3a', {y: 9, thick: 0.03})); const cl = P.wallClock(); cl.scale.setScalar(4); cl.position.set(0, 14.5, 3.05); tw.add(cl); const sp = new THREE.Mesh(new THREE.ConeGeometry(4.4, 6, 4), toon(roofC)); sp.rotation.y = Math.PI / 4; sp.position.y = 21; tw.add(sp); tw.position.set(ox + 2, 0, -40); G.add(tw); }
  clouds(G, ox, 5, 1120, {y: 34, z: -110, spread: 70, size: 7, color: params.weather === 'cerah' ? undefined : '#b9c0c8'});
  const ns = nightSky(G, ox, 1121); ns.set(night);
  const wfx = weatherFx(G, ox, 0, snow ? 'salju' : 'hujan'); wfx.set(snow || params.weather === 'hujan');
  const smoke = weatherFx(G, ox, -6, 'asap', {w: 60, d: 30, h: 18}); smoke.set(false);
  const fires = []; for (const [x, s] of [[-8, 1], [8, -1], [16, 1]]) { const f = fire(2.2); f.position.set(ox + x, 0.2, s * 9.5); G.add(f); fires.push(f); f.visible = false; }
  const flood = waterPlane(160, 30, '#7a8f8a', 0.85); flood.position.set(ox, -1, 0); G.add(flood);
  const crk = cracks(30, 14, 1130); crk.position.set(ox, 0.02, 0); G.add(crk); crk.visible = false;
  const update = (t) => {
    if (wfx.obj.visible) wfx.update(t);
    const tg = since('gempa', t); const quake = params.state === 'gempa' || tg !== null;
    bld.forEach((b, i) => { b.rotation.z = quake && (tg === null || t - tg < 2.5) ? Math.sin(t * 26 + i) * 0.02 : 0; });
    crk.visible = quake;
    const fireOn = params.state === 'kebakaran' || since('api', t) !== null;
    fires.forEach((f) => { f.visible = fireOn; if (fireOn) f.userData.update(t); });
    smoke.set(fireOn || params.state === 'asap'); if (smoke.obj.visible) smoke.update(t);
    const tf = since('banjir', t); const fl = params.state === 'banjir' || tf !== null; flood.visible = fl; if (fl) flood.position.y = -0.3 + (tf === null ? 1 : Math.min(1, (t - tf) / 3)) * 0.9;
    cart.position.x = ox - 10 + ((t * 1.5) % 30); cart.children.forEach(() => {});
  };
  const focus = {
    luas: {p: [ox + 6, 9, 9], l: [ox, 4, -10]},
    jalan: {p: [ox + 3.5, 2.2, 6], l: [ox, 1.6, -3]},
    gedung: {p: [ox + 4, 3, 4], l: [ox + 1, 7, -12]},
    alun: {p: [ox - 4, 4, 8], l: [ox + 2, 9, -40]},
  };
  return {focus, update,
    light: () => (params.weather === 'salju' ? skyLight(params.time, 'salju') : skyLight(params.time, params.weather)),
    spots: {default: {x: ox, z: 0.5, y: 0.05, w: 4.5}, jalan: {x: ox, z: 0.5, y: 0.05, w: 4, run: [1, 0, 0]}, luas: {x: ox, z: 2, y: 0.05, w: 8}, gedung: {x: ox, z: -4.5, y: 0.25, w: 4}}};
}
