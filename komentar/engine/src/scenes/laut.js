// Open sea with a vessel; hazards: tsunami wave, far erupting volcano, icebergs; storms with rain + lightning
import * as THREE from 'three';
import {toon, box, cyl, ink, rng} from '../kit.js';
import {seaMesh, perahu, volcano, ashColumn, particles} from '../helpers.js';
import {steamShip, sailShip, containerShip, iceberg} from '../vessels.js';
import {nightSky, clouds, weatherFx, skyLight, bigWave} from './common.js';

export function build(ctx) {
  const {ox, params, G, since} = ctx;
  const night = params.time === 'malam';
  const storm = params.weather === 'badai';
  const sea = seaMesh(ox, -40, 320, 260, storm ? '#2f5a76' : '#2f7fb0', 64); G.add(sea);
  let ship, deckY, others = [];
  if (params.vessel === 'kapal_layar') ship = sailShip();
  else if (params.vessel === 'kapal_modern') ship = containerShip();
  else if (params.vessel === 'perahu') { ship = new THREE.Group(); const p = perahu('#c43d32'); p.scale.setScalar(2.4); ship.add(p); ship.userData.deck = 0.9; ship.userData.len = 12; }
  else if (params.vessel === 'armada') { ship = sailShip('#6b4a2e'); const r = rng(1001); for (let i = 0; i < 4; i++) { const o = sailShip(['#5a3a26', '#7a4f33', '#4a3a2e'][i % 3]); o.position.set(ox - 40 + i * 30 + (r() - 0.5) * 8, 0, -50 - r() * 50); o.rotation.y = 0.2; o.scale.setScalar(0.9); G.add(o); others.push(o); } }
  else ship = steamShip();
  ship.position.set(ox, 0, 0); G.add(ship); deckY = ship.userData.deck;
  const smoke = particles(ox + 4.5, -1.2, {n: 120, w: 1.5, d: 1.5, h: 10, color: '#6b6460', size: 7, speed: -1.4}); smoke.position.y = 6; G.add(smoke); smoke.visible = params.vessel === 'kapal_uap' || !['kapal_layar', 'perahu', 'armada', 'kapal_modern'].includes(params.vessel);
  // hazards
  let farVol = null, farAsh = null;
  if (params.hazard === 'gunung_jauh') { farVol = volcano(40, 30, 7, '#4f6a45'); farVol.position.set(ox + 40, -1, -240); G.add(farVol); farAsh = ashColumn(120, 40, 51, '#4b4542', 1.6); farAsh.position.set(ox + 40, 28, -240); G.add(farAsh); }
  const bergs = []; if (params.hazard === 'es') for (const [x, z, s] of [[30, -60, 1.6], [-50, -90, 2.2], [70, -130, 2.6], [-20, -170, 3]]) { const b = iceberg(s); b.position.set(ox + x, -1, z); G.add(b); bergs.push(b); }
  const wave = bigWave(320); wave.position.set(ox, -1, -200); wave.visible = false; G.add(wave);
  clouds(G, ox, 6, 1010, {y: 36, z: -140, spread: 100, size: 8, color: storm || params.weather === 'mendung' || params.weather === 'hujan' ? '#7a828c' : undefined});
  const ns = nightSky(G, ox, 1011); ns.set(night && !storm);
  const rain = weatherFx(G, ox, 0, storm ? 'badai' : 'hujan', {w: 80, d: 80}); rain.set(storm || params.weather === 'hujan');
  const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.15, 90, 5), new THREE.MeshBasicMaterial({color: '#f6f8ff'})); bolt.position.set(ox + 30, 45, -120); bolt.rotation.z = 0.15; bolt.visible = false; G.add(bolt);
  const update = (t, k) => {
    sea.userData.update(t, storm ? 2.6 : params.weather === 'hujan' ? 1.6 : 1);
    const rock = storm ? 0.09 : 0.03;
    ship.rotation.x = Math.sin(t * 0.9) * rock; ship.rotation.z = Math.sin(t * 0.6 + 1) * rock * 0.6; ship.position.y = Math.sin(t * 0.8) * (storm ? 0.5 : 0.15);
    const tt = since('tenggelam', t); if (tt !== null) { const kk = ctx.ease(t, tt, tt + 6); ship.rotation.z = -kk * 0.35; ship.position.y = -kk * 5; }
    others.forEach((o, i) => { o.rotation.x = Math.sin(t * 0.9 + i) * rock; });
    if (smoke.visible) smoke.userData.update(t);
    if (rain.obj.visible) rain.update(t);
    if (farAsh) { const tm = since('meletus_jauh', t); farAsh.userData.set(tm === null ? 1 : Math.min(1, 0.1 + (t - tm) / 2), t); }
    const tw = since('gelombang', t); wave.visible = params.hazard === 'tsunami' || tw !== null;
    if (wave.visible) { const kk = tw === null ? 0.25 : Math.min(1, (t - tw) / 4.5); wave.position.z = -200 + kk * 160; wave.scale.set(1, 2 + kk * 10, 2 + kk * 4); }
    const tp = since('petir', t); bolt.visible = tp !== null && t - tp < 0.25;
  };
  const L = ship.userData.len;
  const focus = {
    luas: {p: [ox + L * 0.9, 9, L * 1.1], l: [ox, 3, 0]},
    kapal: {p: [ox + L * 0.45, 5, L * 0.6], l: [ox, 2.5, 0]},
    dek: {p: [ox + 3.5, deckY + 2.4, 5.4], l: [ox - 0.5, deckY + 1.4, -0.6]},
    cakrawala: {p: [ox - 4, deckY + 2.6, 2], l: [ox + 20, 6, -120]},
  };
  return {focus, update,
    light: () => (night ? 'malam' : skyLight(params.time, params.weather)),
    spots: {default: {x: ox, z: -0.4, y: deckY, w: 4}, dek: {x: ox, z: -0.4, y: deckY, w: 4}, cakrawala: {x: ox + 2, z: -1.4, y: deckY, w: 3, back: true}}};
}
