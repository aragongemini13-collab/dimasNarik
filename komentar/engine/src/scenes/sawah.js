// Rice fields + farming village. States: subur / kering / gagal_panen / banjir
import * as THREE from 'three';
import {toon, box, ink, ground, rng, paintTex} from '../kit.js';
import {palm, hut, stiltHouse} from '../helpers.js';
import * as P from '../props.js';
import {nightSky, clouds, weatherFx, skyLight, waterPlane, cracks} from './common.js';

export function build(ctx) {
  const {ox, params, G, since} = ctx;
  const night = params.time === 'malam';
  G.add(ground(240, 180, '#6f9a52', {x: ox, z: -40, seed: 2001, repeat: 12}));
  const r = rng(2002); const plots = []; const stalks = [];
  const cols = {subur: '#7fbf4f', kering: '#b89a5a', gagal_panen: '#9a8a4a', banjir: '#6f9a52'};
  for (let i = -4; i <= 4; i++) for (let j = 0; j < 5; j++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.2, 5.4), toon(params.state === 'kering' ? '#a8865a' : '#6a8f9a')); p.position.set(ox + i * 8, 0.02, 10 - j * 6); G.add(p); plots.push(p);
    G.add(box(8, 0.35, 0.5, '#8a6a46', {x: ox + i * 8, y: 0.1, z: 10 - j * 6 + 2.95, thick: 0.004}));
    const g = new THREE.Group(); for (let k = 0; k < 20; k++) { const s = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.9, 4), toon(cols[params.state] || '#7fbf4f')); s.position.set((r() - 0.5) * 6.6, 0.5, (r() - 0.5) * 4.6); s.rotation.z = (r() - 0.5) * 0.3; g.add(s); } g.position.set(ox + i * 8, 0, 10 - j * 6); G.add(g); stalks.push(g);
  }
  if (params.state === 'kering') { const c = cracks(70, 30, 2010); c.position.set(ox, 0.14, -2); G.add(c); }
  for (const [x, z, s] of [[-14, -30, 1], [-4, -33, 2], [8, -31, 3], [18, -34, 4]]) { const h = stiltHouse(s + 20, night); h.position.set(ox + x, 0, z); G.add(h); }
  for (let i = 0; i < 10; i++) { const p = palm(6 + r() * 2, 2020 + i); p.position.set(ox + (r() - 0.5) * 80, 0, -24 - r() * 20); G.add(p); }
  const mnt = new THREE.Mesh(new THREE.ConeGeometry(60, 40, 8), toon('#5f8a6a', null, {flatShading: true})); mnt.position.set(ox + 20, 19, -150); G.add(mnt);
  clouds(G, ox, 5, 2030, {y: 34, z: -120, spread: 80, size: 7, color: params.weather === 'cerah' ? undefined : '#b9c0c8'});
  const ns = nightSky(G, ox, 2031); ns.set(night);
  const rain = weatherFx(G, ox, 0, 'hujan'); rain.set(params.weather === 'hujan');
  const flood = waterPlane(240, 120, '#7a8f7a', 0.85); flood.position.set(ox, -1, -10); G.add(flood);
  const update = (t) => {
    stalks.forEach((g, i) => { g.rotation.z = Math.sin(t * 1.2 + i) * 0.03; });
    const th = since('hujan', t); rain.set(params.weather === 'hujan' || th !== null); if (rain.obj.visible) rain.update(t);
    const tf = since('banjir', t); const fl = params.state === 'banjir' || tf !== null; flood.visible = fl; if (fl) flood.position.y = -0.3 + (tf === null ? 1 : Math.min(1, (t - tf) / 3)) * 0.9;
    const tk = since('kering', t); if (tk !== null) { const kk = ctx.ease(t, tk, tk + 2); stalks.forEach((g) => g.children.forEach((s) => s.material.color.lerpColors(new THREE.Color('#7fbf4f'), new THREE.Color('#a8865a'), kk))); }
  };
  const focus = {luas: {p: [ox + 6, 9, 26], l: [ox, 1, -4]}, petani: {p: [ox + 3, 2.2, 13], l: [ox, 1.2, 6]}, desa: {p: [ox + 4, 4, -14], l: [ox, 2.5, -31]}};
  return {focus, update, light: () => skyLight(params.time, params.weather), spots: {default: {x: ox, z: 7, y: 0.1, w: 5}, petani: {x: ox, z: 7.5, y: 0.1, w: 4.5}, desa: {x: ox, z: -25, y: 0.05, w: 5}}};
}
