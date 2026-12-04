// Modern city street: towers, cars, buses. States: gempa / banjir / asap / padam (blackout)
import * as THREE from 'three';
import {toon, box, cyl, paintTex, facade, tower, lampPost, ground, rng} from '../kit.js';
import * as P from '../props.js';
import {nightSky, clouds, weatherFx, skyLight, waterPlane, cracks} from './common.js';

export function build(ctx) {
  const {ox, params, G, since} = ctx;
  const night = params.time === 'malam';
  const snow = params.weather === 'salju';
  const asph = paintTex('#3a3d44', {seed: 1201, stripes: (g, W, H) => { g.fillStyle = 'rgba(240,240,230,0.85)'; for (let i = 0; i < 8; i++) g.fillRect(i * W / 8, H / 2 - 3, W / 16, 6); }}); asph.repeat.set(16, 1);
  const road = new THREE.Mesh(new THREE.BoxGeometry(160, 0.2, 12), toon('#ffffff', asph)); road.position.set(ox, -0.1, 0); road.receiveShadow = true; G.add(road);
  G.add(box(160, 0.3, 4, snow ? '#f2f5f8' : '#b9b4ac', {x: ox, y: 0.12, z: -8, thick: 0.01}), box(160, 0.3, 4, snow ? '#f2f5f8' : '#b9b4ac', {x: ox, y: 0.12, z: 8, thick: 0.01}));
  G.add(ground(220, 140, snow ? '#eef2f6' : '#6f8f5a', {x: ox, z: -50, seed: 1202, repeat: 12}));
  const r = rng(1203); const bld = [];
  const cols = ['#c9d6e3', '#e6d6b8', '#9fb4c4', '#d9c49a', '#b8c4cc', '#e8e2d4'];
  for (const side of [-1, 1]) for (let i = -5; i <= 5; i++) {
    const h = 14 + r() * 26; const g = new THREE.Group();
    const f = facade({w: 9, h, d: 0.5, color: cols[(i + 11) % cols.length], cols: 4, rows: Math.round(h / 4), winW: 1.1, winH: 1.8, seed: 1210 + i + side * 31, lit: night});
    g.add(f, box(9, h, 8, cols[(i + 11) % cols.length], {y: h / 2, z: -4.3, thick: 0.02}));
    g.position.set(ox + i * 10, 0, side * 14); g.rotation.y = side > 0 ? Math.PI : 0; G.add(g); bld.push(g);
  }
  for (const [x, z] of [[-30, -50], [10, -60], [40, -45], [-60, -70]]) { const tw = tower({lit: night}); tw.position.set(ox + x, 0, z); G.add(tw); bld.push(tw); }
  const cars = [];
  for (let i = 0; i < 7; i++) { const c = P.car(['#c43d32', '#2f6db3', '#e0b04a', '#f2f0ea', '#2f5d62'][i % 5], {taxi: i % 4 === 2, seed: 1220 + i, lights: night}); c.position.set(ox - 40 + i * 12, 0, i % 2 ? 2.6 : -2.6); c.rotation.y = i % 2 ? Math.PI : 0; c.userData.dir = i % 2 ? -1 : 1; c.userData.x0 = c.position.x - ox; G.add(c); cars.push(c); }
  const bus = P.bus(); bus.position.set(ox + 14, 0, -2.6); G.add(bus);
  for (const x of [-35, -15, 5, 25, 45]) { G.add(lampPost(ox + x, -6.5, 6)); const tr = P.tree(1.3, 1230 + x); tr.position.set(ox + x + 5, 0.2, 7.5); G.add(tr); }
  const tl = P.trafficLight(); tl.position.set(ox + 2, 0.2, -6.3); G.add(tl);
  clouds(G, ox, 5, 1240, {y: 50, z: -140, spread: 90, size: 8, color: params.weather === 'cerah' ? undefined : '#b9c0c8'});
  const ns = nightSky(G, ox, 1241); ns.set(night);
  const wfx = weatherFx(G, ox, 0, snow ? 'salju' : params.weather === 'badai' ? 'badai' : 'hujan'); wfx.set(snow || params.weather === 'hujan' || params.weather === 'badai');
  const smoke = weatherFx(G, ox, -10, 'asap', {w: 90, d: 50, h: 30}); smoke.set(false);
  const flood = waterPlane(160, 40, '#7a8f8a', 0.85); flood.position.set(ox, -1, 0); G.add(flood);
  const crk = cracks(30, 12, 1250); crk.position.set(ox, 0.02, 0); G.add(crk); crk.visible = false;
  const winMats = []; G.traverse((m) => { if (m.material && m.material.color && m.material.type === 'MeshBasicMaterial' && m.material.color.getHexString() === 'ffd58a') winMats.push(m); });
  const update = (t) => {
    if (wfx.obj.visible) wfx.update(t);
    const tg = since('gempa', t); const quake = params.state === 'gempa' || tg !== null;
    bld.forEach((b, i) => { b.rotation.z = quake && (tg === null || t - tg < 2.5) ? Math.sin(t * 24 + i) * 0.015 : 0; }); crk.visible = quake;
    const tf = since('banjir', t); const fl = params.state === 'banjir' || tf !== null; flood.visible = fl; if (fl) flood.position.y = -0.3 + (tf === null ? 1 : Math.min(1, (t - tf) / 3)) * 1.0;
    smoke.set(params.state === 'asap'); if (smoke.obj.visible) smoke.update(t);
    const off = params.state === 'padam' || since('lampu_mati', t) !== null; winMats.forEach((m) => { m.visible = !off; });
    const moving = !fl && !quake;
    cars.forEach((c) => { if (moving) c.position.x = ox + ((((c.userData.x0 + c.userData.dir * t * 6) + 60) % 120 + 120) % 120) - 60; });
  };
  const focus = {
    luas: {p: [ox + 6, 13, 10], l: [ox, 8, -12]},
    jalan: {p: [ox + 4, 2.2, 7], l: [ox, 1.6, -2]},
    gedung: {p: [ox + 3, 2.5, 5], l: [ox + 1, 12, -14]},
    atap: {p: [ox + 4, 34, 8], l: [ox, 10, -20]},
  };
  return {focus, update,
    light: () => skyLight(params.time, params.weather),
    spots: {default: {x: ox, z: -7.4, y: 0.3, w: 4.5}, jalan: {x: ox, z: -7.2, y: 0.3, w: 4, run: [1, 0, 0]}, luas: {x: ox, z: 8, y: 0.3, w: 8}}};
}
