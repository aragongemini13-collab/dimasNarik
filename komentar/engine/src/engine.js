// Builds the whole video world from episode.json + timing.json using the scene library.
import * as THREE from 'three';
import * as P from './props.js';
import {character} from './char.js';
import * as O from './ojol.js';
import {sign, signTex, rng} from './kit.js';
import {SHOTS, KEYS, S, EP, EPISODE, CUTS, END, wordT, shotAt, shotSpan, ease, evTime} from './time.js';
import {LIGHTS} from './lights.js';
import CATALOG from './catalog.json';
import {SCENES} from './scenes/index.js';
import {musicNote} from './helpers.js';

const SLOT = 400; // x distance between scene instances
const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

// ---------------------------------------------------------------- sanitising (never crash on odd JSON)
function cleanShot(raw, key) {
  const s = {...(raw || {})};
  if (!SCENES[s.scene]) s.scene = 'ruang';
  const cat = CATALOG.scenes[s.scene] || {};
  const params = {...(s.params || {})};
  for (const [k, opts] of Object.entries(cat.params || {})) {
    if (Array.isArray(opts) && !opts.includes(params[k])) params[k] = opts[0];
  }
  s.params = params;
  if (!(cat.focus || []).includes(s.focus)) s.focus = (cat.focus || ['luas'])[0];
  if (s.focus2 && !(cat.focus || []).includes(s.focus2)) delete s.focus2;
  if (!CATALOG.motions.includes(s.motion)) s.motion = 'push';
  if (s.motion === 'travel' && !s.focus2) s.motion = 'push';
  s.events = (Array.isArray(s.events) ? s.events : []).filter((e) => e && typeof e.type === 'string').slice(0, 8);
  s.signs = (Array.isArray(s.signs) ? s.signs : []).filter((x) => x && x.text).slice(0, 2);
  const p = s.people || {};
  s.people = {type: CATALOG.people_types[p.type] ? p.type : 'warga', count: Math.max(0, Math.min(10, Number(p.count) || 0)), action: CATALOG.people_actions.includes(p.action) ? p.action : 'diam', where: p.where || null};
  if (cat.people === false) s.people.count = 0;
  const d = s.dimas;
  s.dimas = d && typeof d === 'object' ? {action: (CATALOG.dimas_actions || []).includes(d.action) ? d.action : 'diam', where: d.where || null, baju: ['ojol', 'kaos', 'kemeja', 'batik', 'celemek', 'jashujan', 'pengantin'].includes(d.baju) ? d.baju : 'ojol', muatan: ['kardus', 'galon', 'kasur', 'pohon', 'roti', 'kulkas'].includes(d.muatan) ? d.muatan : 'kardus'} : null;
  s.bubbles = (Array.isArray(s.bubbles) ? s.bubbles : []).filter((b) => b && b.text).slice(0, 3).map((b) => ({who: ['dimas', 'orang', 'semua'].includes(b.who) ? b.who : 'orang', text: String(b.text).slice(0, 42), at: Number(b.at) || 0}));
  s.key = key;
  return s;
}
export const SHOTCFG = Object.fromEntries(KEYS.map((k) => [k, cleanShot(EP[k], k)]));

// ---------------------------------------------------------------- people looks per type
const LOOKS = {
  warga: [{palette: 'kokoGreen', hat: 'peci', mustache: true}, {palette: 'gamisBlue', hijab: '#e9dcc3', gamis: true}, {palette: 'teal'}, {palette: 'mustard', hat: 'cap'}, {palette: 'gamis', hijab: '#f2e6cc', gamis: true}, {palette: 'red'}, {palette: 'koko', hat: 'peci'}],
  warga_lama: [{palette: 'koko', hat: 'peci', mustache: true}, {palette: 'kokoGreen', hat: 'peci'}, {palette: 'gamis', hijab: '#d9a441', gamis: true}, {palette: 'mustard', hat: 'none'}, {palette: 'gamisBlue', hijab: '#e6d39a', gamis: true}],
  eropa_lama: [{palette: 'official', hat: 'top', mustache: true}, {palette: 'clerk', hat: 'bowler'}, {palette: 'pink', hat: 'none'}, {palette: 'navy', hat: 'top'}, {palette: 'student', hat: 'bowler'}],
  modern: [{palette: 'engineer'}, {palette: 'clerk', glasses: true}, {palette: 'kaos'}, {palette: 'pink'}, {palette: 'teal', hat: 'cap'}, {palette: 'gamisBlue', hijab: '#e9dcc3', gamis: true}],
  turis: [{palette: 'red', hat: 'cap'}, {palette: 'teal', glasses: true}, {palette: 'mustard', hat: 'cap'}, {palette: 'pink'}, {palette: 'kaos', hat: 'bowler'}],
  pelajar: [{palette: 'red', scale: 0.6}, {palette: 'navy', scale: 0.62}, {palette: 'pink', scale: 0.6, hijab: '#f6f2e6', gamis: true}, {palette: 'teal', scale: 0.58}, {palette: 'mustard', scale: 0.6}],
  ilmuwan: [{palette: 'koko', glasses: true}, {palette: 'official', glasses: true, mustache: true}, {palette: 'clerk', glasses: true}],
  kru: [{palette: 'navy', mustache: true}, {palette: 'navy'}, {palette: 'navy', glasses: true}],
  nelayan: [{palette: 'mustard', hat: 'cap'}, {palette: 'teal'}, {palette: 'kokoGreen', hat: 'peci'}],
  pekerja: [{palette: 'welder', hat: 'cap'}, {palette: 'engineer', hat: 'cap'}, {palette: 'kaos'}],
  pejabat: [{palette: 'official', mustache: true}, {palette: 'navy', glasses: true}, {palette: 'clerk'}],
  anak_muda: [{palette: 'kaos', hat: 'cap'}, {palette: 'red'}, {palette: 'teal', glasses: true}, {palette: 'pink', hijab: '#2f5d62'}, {palette: 'navy', hat: 'cap'}],
  ibu_ibu: [{palette: 'gamis', hijab: '#d77a9c', gamis: true}, {palette: 'hijau', hijab: '#c4793d'}, {palette: 'gamisBlue', hijab: '#f2e6cc', gamis: true}, {palette: 'pink', hijab: '#7a4f73'}],
  bapak_bapak: [{palette: 'batik', pattern: true, mustache: true, glasses: true}, {palette: 'koko', hat: 'peci', mustache: true}, {palette: 'batik', pattern: true, hat: 'peci'}, {palette: 'kokoGreen', mustache: true}],
  petugas: [{palette: 'putih', glasses: true}, {palette: 'putih', hijab: '#2f5d9e'}, {palette: 'putih', mustache: true}],
  ojol: [{palette: 'ojol', hat: 'cap'}, {palette: 'ojol'}, {palette: 'ojol', glasses: true}],
  satpam: [{palette: 'navy', hat: 'cap', mustache: true}, {palette: 'navy', hat: 'cap'}],
  sari: [{palette: 'pink', hijab: '#e88fb0'}],
  pak_harjo: [{palette: 'batik', pattern: true, hat: 'peci', mustache: true, glasses: true}],
  bu_ratmi: [{palette: 'gamis', hijab: '#7a4f73', gamis: true, glasses: true}],
  bang_jarwo: [{palette: 'ojol', hat: 'cap', mustache: true}],
  ibu_dimas: [{palette: 'gamisBlue', hijab: '#f2e6cc', gamis: true}],
  mbak_rina: [{palette: 'red', hijab: '#2f5d62'}],
  koko_hendra: [{palette: 'clerk', glasses: true}],
  // penumpang & figuran Jakarta
  mahasiswa: [{palette: 'kaos', hat: 'cap', skin: '#e8c39e'}, {palette: 'pink', hijab: '#2f5d62'}, {palette: 'teal', glasses: true, skin: '#c99a6e'}],
  emak: [{palette: 'gamis', hijab: '#c4793d', gamis: true, skin: '#e8c39e'}, {palette: 'gamisBlue', hijab: '#7a4f73', gamis: true}],
  kantoran: [{palette: 'clerk', glasses: true}, {palette: 'navy', skin: '#c99a6e'}, {palette: 'official', hijab: '#2f5d9e'}],
  mbak: [{palette: 'red', hijab: '#e88fb0'}, {palette: 'pink', skin: '#e8c39e', hat: 'sanggul'}],
  nenek: [{palette: 'gamis', hijab: '#f2e6cc', gamis: true, glasses: true, skin: '#e8c39e'}, {palette: 'batik', pattern: true, hat: 'sanggul', glasses: true}],
  kakek: [{palette: 'koko', hat: 'peci', mustache: true, beard: true, glasses: true}],
  pelajar: [{palette: 'red', outfit: 'seragam', skin: '#e8c39e'}, {palette: 'navy', outfit: 'seragam', hijab: '#ffffff'}],
  turis: [{palette: 'mustard', hat: 'cap', sunglasses: true, skin: '#f8e6d6'}, {palette: 'teal', sunglasses: true, skin: '#f8e6d6'}],
  dokter: [{palette: 'teal', outfit: 'jas_dokter', glasses: true}, {palette: 'navy', outfit: 'jas_dokter', hijab: '#2f8f8a'}],
  artis: [{palette: 'pink', sunglasses: true, hat: 'sanggul'}, {palette: 'clerk', sunglasses: true, tie: true}],
  kurir: [{palette: 'mustard', hat: 'cap', outfit: 'kurir', skin: '#c99a6e'}],
  chef: [{palette: 'putih', hat: 'chef', mustache: true}],
  parkir: [{palette: 'navy', outfit: 'rompi', hat: 'cap', skin: '#a8774e', mustache: true}],
  ondel_ondel: [{palette: 'batik', pattern: true, hat: 'ondel', gamis: true}, {palette: 'gamis', hat: 'ondel', outfit: 'ondel_putih', gamis: true}],
  pedagang: [{palette: 'kaos', outfit: 'celemek', hat: 'cap', skin: '#c99a6e'}, {palette: 'hijau', outfit: 'celemek', hijab: '#c4793d'}],
  pelanggan: [{palette: 'teal'}, {palette: 'pink', hijab: '#7a4f73'}, {palette: 'mustard', glasses: true}],
  pengamen: [{palette: 'kaos', hat: 'cap', beard: true, skin: '#a8774e'}],
  // tokoh sampingan baru (boleh muncul berulang)
  // passengers & everyday ojol people (accessories via ojol.js dress)
  mbak_kantoran: [{palette: 'official', hijab: '#2f5d9e', tas: '#7a4f73', hp: true}, {palette: 'clerk', hat: 'sanggul', tas: '#2b2b2e', skin: '#e8c39e'}],
  bapak_gendut: [{palette: 'batik', pattern: true, mustache: true, berat: 1.38}, {palette: 'kaos', hat: 'cap', mustache: true, berat: 1.38, skin: '#c99a6e'}],
  emak_belanja: [{palette: 'gamis', hijab: '#c4793d', gamis: true, kresek: 2}, {palette: 'hijau', hijab: '#d77a9c', kresek: 2, skin: '#e8c39e'}],
  mahasiswa_telat: [{palette: 'kaos', hat: 'cap', ransel: '#2f5d9e', skin: '#c99a6e'}, {palette: 'pink', hijab: '#2f5d62', ransel: '#c43d32'}],
  anak_sekolah: [{palette: 'red', outfit: 'seragam', ransel: '#e0533d', skin: '#e8c39e', scale: 0.82}, {palette: 'navy', outfit: 'seragam', hijab: '#ffffff', ransel: '#2f6db3', scale: 0.82}],
  abg_selfie: [{palette: 'pink', hat: 'cap', sunglasses: true, selfie: true}, {palette: 'teal', selfie: true, skin: '#e8c39e'}],
  bule: [{palette: 'mustard', hat: 'cap', sunglasses: true, skin: '#f8e6d6', ransel: '#4f8a4a'}, {palette: 'teal', skin: '#f8e6d6', ransel: '#c4793d', beard: true}],
  opang: [{palette: 'kaos', outfit: 'rompi', hat: 'cap', mustache: true, skin: '#a8774e'}, {palette: 'navy', outfit: 'rompi', hat: 'cap', skin: '#a8774e'}],
  kasir: [{palette: 'putih', outfit: 'celemek', hat: 'cap', skin: '#e8c39e'}, {palette: 'red', outfit: 'celemek', hijab: '#2b2b2e'}],
  petugas_spbu: [{palette: 'red', hat: 'cap', skin: '#c99a6e'}],
  vlogger: [{palette: 'teal', hat: 'cap', sunglasses: true, tongsis: true, skin: '#e8c39e'}, {palette: 'pink', hijab: '#7a4f73', tongsis: true}],
  pengantin: [{palette: 'putih', hijab: '#fbf7ee', outfit: 'gaun', hat: 'mahkota'}, {palette: 'putih', outfit: 'gaun', hat: 'mahkota', skin: '#e8c39e'}],
  ustadz: [{palette: 'putih', hat: 'peci', beard: true, glasses: true}, {palette: 'koko', hat: 'peci', beard: true}],
  pelari: [{palette: 'teal', outfit: 'olahraga', hat: 'ikat_kepala', skin: '#c99a6e'}, {palette: 'pink', outfit: 'olahraga', hijab: '#2f86d6'}],
  ibu_bayi: [{palette: 'gamis', hijab: '#e88fb0', gamis: true, bayi: '#9fd3ef'}, {palette: 'hijau', hijab: '#c4793d', bayi: '#f2c12e'}],
  pedagang_sayur: [{palette: 'batik', pattern: true, hijab: '#4f8a4a', keranjang: true}, {palette: 'kaos', hat: 'cap', mustache: true, keranjang: true, skin: '#a8774e'}],
  cosplayer: [{palette: 'red', hat: 'wig', skin: '#f4ecdc'}, {palette: 'navy', hat: 'wig', sunglasses: true}],
  raka: [{palette: 'ojol', hat: 'helm', sunglasses: true, skin: '#e8c39e'}],
  // law & order and trouble-makers (comedy: no weapons, villains always get caught)
  polisi: [{palette: 'polisi', outfit: 'polisi_lantas', hat: 'helm_putih', mustache: true, peluit: true}, {palette: 'polisi', hat: 'topi_polisi', skin: '#c99a6e', tilang: true}, {palette: 'polisi', outfit: 'polisi_lantas', hijab: '#4f3a28', peluit: true}],
  dishub: [{palette: 'dishub', outfit: 'rompi_stabilo', hat: 'cap', skin: '#c99a6e', tilang: true}, {palette: 'dishub', outfit: 'rompi_stabilo', hijab: '#2e3f6b'}],
  satpol_pp: [{palette: 'satpolpp', outfit: 'satpolpp', hat: 'baret', mustache: true}, {palette: 'satpolpp', outfit: 'satpolpp', hat: 'baret', skin: '#a8774e'}],
  hansip: [{palette: 'hansip', outfit: 'hansip', hat: 'baret', mustache: true, skin: '#a8774e'}],
  damkar: [{palette: 'damkar', outfit: 'damkar', hat: 'helm_damkar'}, {palette: 'damkar', outfit: 'damkar', hat: 'helm_damkar', mustache: true, skin: '#c99a6e'}],
  copet: [{palette: 'copet', outfit: 'hoodie', hat: 'kupluk', masker: true, licik: true, tas: '#d77a9c'}],
  maling_helm: [{palette: 'copet', outfit: 'hoodie', masker: true, sunglasses: true, licik: true, helmCuri: true}],
  penipu: [{palette: 'official', sunglasses: true, mustache: true, hp: true, licik: true}, {palette: 'clerk', sunglasses: true, hp: true, licik: true, skin: '#e8c39e'}],
  preman: [{palette: 'kaos', outfit: 'jaket_kulit', sunglasses: true, beard: true, berat: 1.2, skin: '#a8774e', licik: true}],
  mata_elang: [{palette: 'copet', outfit: 'jaket_kulit', hat: 'cap', sunglasses: true, hp: true, licik: true}],
  mpok_atun: [{palette: 'gamis', hijab: '#e0533d', gamis: true, skin: '#e8c39e'}],
  ucup: [{palette: 'kaos', hat: 'cap', glasses: true, skin: '#c99a6e'}],
  pak_rt: [{palette: 'batik', pattern: true, hat: 'peci', mustache: true, beard: true}],
  mang_ujang: [{palette: 'kaos', outfit: 'celemek', hat: 'cap', mustache: true, skin: '#a8774e'}],
  cici_mei: [{palette: 'red', glasses: true, hat: 'sanggul', skin: '#f8e6d6'}],
};

// ---------------------------------------------------------------- world
let WORLD = null;
export function getWorld() { if (!WORLD) WORLD = buildAll(); return WORLD; }

function buildAll() {
  const W = new THREE.Group();
  const chars = [];
  const instances = {}; // sig -> {slot, scene, api, shots}
  let slot = 0;
  for (const k of KEYS) {
    const s = SHOTCFG[k];
    const sig = s.scene + ':' + JSON.stringify(s.params);
    if (!instances[sig]) instances[sig] = {slot: slot++, scene: s.scene, params: s.params, shots: []};
    instances[sig].shots.push(k);
    s._sig = sig;
  }
  for (const inst of Object.values(instances)) {
    const ox = inst.slot * SLOT;
    const G = new THREE.Group(); W.add(G); inst.group = G;
    const ctx = {
      ox, params: inst.params, G, shots: inst.shots.map((k) => SHOTCFG[k]),
      addChar: (opts, x, y, z) => { const c = character({tie: false, ...opts}); c.position.set(x, y, z); G.add(c); chars.push(c); return c; },
      T: wordT, S, ease,
      // latest time <= t of an event of `type` in any shot of this instance, else null
      since: (type, t) => { let best = null; for (const k of inst.shots) for (const e of SHOTCFG[k].events) if (e.type === type) { const et = wordT(k, e.at ?? 0); if (et <= t && (best === null || et > best)) best = et; } return best; },
      first: (type) => { let best = null; for (const k of inst.shots) for (const e of SHOTCFG[k].events) if (e.type === type) { const et = wordT(k, e.at ?? 0); if (best === null || et < best) best = et; } return best; },
      cfg: (k) => SHOTCFG[k],
    };
    try { inst.api = SCENES[inst.scene].build(ctx); } catch (err) { console.error('SCENE FAILED', inst.scene, err && err.message, err && err.stack); if (typeof window !== 'undefined') (window.__sceneErrors = window.__sceneErrors || []).push(inst.scene + ': ' + (err && err.message)); inst.api = SCENES.angka.build({...ctx, params: {items: [{value: '', sub: ''}]}}); }
  }

  // people per shot
  const crowds = {};
  for (const k of KEYS) {
    const s = SHOTCFG[k]; const inst = instances[s._sig]; const api = inst.api;
    if (!s.people.count) continue;
    const spot = (api.spots && (api.spots[s.people.where] || api.spots[s.focus] || api.spots.default)) || null;
    if (spot && spot.none) continue;
    if (!spot) continue;
    const looks = LOOKS[s.people.type] || LOOKS.warga; const r = rng(KEYS.indexOf(k) * 31 + 7);
    const list = [];
    for (let i = 0; i < s.people.count; i++) {
      const lk = looks[i % looks.length];
      const sc = (lk.scale || 1) * (spot.scale || 1);
      const c = character({tie: false, ...lk, scale: sc, seed: 500 + KEYS.indexOf(k) * 20 + i});
      const n = s.people.count, row = i % 2;
      const x = spot.x + (n === 1 ? 0 : (i / (n - 1) - 0.5) * (spot.w || 4)) + (r() - 0.5) * 0.3 + (s.dimas ? (MOTOR_ACTS.includes(s.dimas.action) ? (n === 1 ? 1.75 : 2.1) : (n === 1 ? 0.65 : 1.2)) * (spot.scale || 1) + ((spot.dimas ? spot.dimas.x : spot.x) - spot.x) : 0);
      const z = spot.z + row * 0.6 * (spot.scale || 1) + (r() - 0.5) * 0.2;
      O.dress(c, (s.people.action === 'main_hp' || s.people.action === 'selfie') && !lk.hp && !lk.selfie ? {...lk, hp: true} : lk);
      if (lk.peluit || s.people.action === 'tiup_peluit') { const w = O.whistle(); w.position.set(0.085, -0.45, 0.05); c.userData.armR.add(w); }
      if (lk.tilang || s.people.action === 'tilang') { const n0 = O.notepad(); n0.position.set(-0.085, -0.45, 0.05); c.userData.armL.add(n0); }
      if (lk.helmCuri) { const hm = O.heldHelmet(); hm.position.set(0.085, -0.45, 0.06); c.userData.armR.add(hm); }
      c.position.set(x, spot.y || 0, z); c.userData.base = c.position.clone(); c.userData.i = i;
      if (spot.back) c.userData.baseYaw = Math.PI;
      c.visible = false; inst.group.add(c); list.push(c);
    }
    const notes = s.people.action === 'bernyanyi' ? Array.from({length: 6}, (_, i) => { const n = musicNote(['#fff6dc', '#ffd66b', '#9fdcff'][i % 3]); n.visible = false; inst.group.add(n); return n; }) : [];
    crowds[k] = {list, spot, action: s.people.action, notes};
  }


  // Dimas (fixed main character) per shot + speech bubbles
  const DIMAS = {};
  const bubbleTex = (text, thought) => {
    const c = document.createElement('canvas'); c.width = 640; c.height = 320; const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.strokeStyle = '#351f22'; g.lineWidth = 12; const W = 640, H = 320;
    if (thought) { g.beginPath(); g.ellipse(W / 2, H * 0.42, W * 0.46, H * 0.36, 0, 0, 7); g.fill(); g.stroke(); for (const [x, y, rr] of [[W * 0.28, H * 0.86, 20], [W * 0.2, H * 0.95, 11]]) { g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill(); g.stroke(); } }
    else { const rr = 60, x0 = 16, y0 = 16, x1 = W - 16, y1 = H * 0.78; g.beginPath(); g.moveTo(x0 + rr, y0); g.lineTo(x1 - rr, y0); g.quadraticCurveTo(x1, y0, x1, y0 + rr); g.lineTo(x1, y1 - rr); g.quadraticCurveTo(x1, y1, x1 - rr, y1); g.lineTo(W * 0.42, y1); g.lineTo(W * 0.3, H - 10); g.lineTo(W * 0.32, y1); g.lineTo(x0 + rr, y1); g.quadraticCurveTo(x0, y1, x0, y1 - rr); g.lineTo(x0, y0 + rr); g.quadraticCurveTo(x0, y0, x0 + rr, y0); g.closePath(); g.fill(); g.stroke(); }
    g.fillStyle = '#351f22'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const words = text.toUpperCase().split(' '); const lines = []; let cur = ''; for (const w of words) { if ((cur + ' ' + w).trim().length > 16) { if (cur) lines.push(cur.trim()); cur = w; } else cur += ' ' + w; } if (cur.trim()) lines.push(cur.trim());
    const L = lines.slice(0, 3); let f = L.length > 2 ? 62 : 78; g.font = `900 ${f}px "Arial Black", Arial`;
    while (f > 24 && Math.max(...L.map((l) => g.measureText(l).width)) > W * 0.82) { f -= 4; g.font = `900 ${f}px "Arial Black", Arial`; }
    const cy = H * 0.41; L.forEach((l, i) => g.fillText(l, W / 2, cy + (i - (L.length - 1) / 2) * f * 1.08));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const mkBubble = (text, thought = false) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75), new THREE.MeshBasicMaterial({map: bubbleTex(text, thought), transparent: true, depthTest: false, toneMapped: false})); m.renderOrder = 20; m.visible = false; return m; };
  for (const k of KEYS) {
    const s = SHOTCFG[k]; const inst = instances[s._sig]; const api = inst.api;
    let dm = null;
    if (s.dimas) {
      const spot = (api.spots && (api.spots[s.dimas.where] || api.spots[s.focus] || api.spots.default)) || null;
      if (spot && !spot.none) {
        const bj = s.dimas.baju, riding0 = ['motor', 'bonceng', 'antar_makanan', 'angkut_barang', 'ngetem', 'isi_bensin'].includes(s.dimas.action);
        dm = character({palette: {ojol: 'dimas', kaos: 'kaos', kemeja: 'putih', batik: 'batik', celemek: 'kaos', jashujan: 'dimas', pengantin: 'putih'}[bj] || 'dimas', pattern: bj === 'batik', outfit: {celemek: 'celemek', jashujan: 'jas_hujan', pengantin: 'pengantin'}[bj] || null, hat: bj === 'pengantin' ? 'blangkon' : (riding0 && bj !== 'jashujan' ? 'helm' : 'none'), tie: false, seed: 7});
        const dp0 = spot.dimas || {x: spot.x, z: spot.z + 1.2 * (spot.scale || 1)}; const dp = {x: dp0.x - ((s.people && s.people.count && !MOTOR_ACTS.includes(s.dimas.action)) ? 0.55 * (spot.scale || 1) : 0), z: dp0.z};
        dm.scale.setScalar(spot.scale || 1); dm.position.set(dp.x, spot.y || 0, dp.z); dm.userData.base = dm.position.clone(); dm.userData.spot = spot; s._rideDir = spot.run || [1, 0, 0];
        const phone = new THREE.Group(); phone.add(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.27, 0.03), new THREE.MeshBasicMaterial({color: '#2b2b2e'})));
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.22), new THREE.MeshBasicMaterial({color: '#bfe8ff', toneMapped: false})); scr.position.z = 0.017; phone.add(scr);
        phone.position.set(-0.12, -0.5, 0.06); dm.userData.armL.add(phone); dm.userData.phone = phone; phone.visible = s.dimas.action === 'main_hp';
        dm.visible = false; inst.group.add(dm);
        const act = s.dimas.action;
        const U0 = dm.userData, H = (obj, arm, x) => { obj.position.set(x, -0.45, 0.05); U0[arm].add(obj); return obj; };
        U0.held = [];
        if (act === 'telepon' || act === 'nyari_alamat' || act === 'ngetem') phone.visible = true;
        if (act === 'serah_makanan') U0.held.push(H(O.foodBag(), 'armR', 0.085));
        if (act === 'hitung_uang') { U0.held.push(H(O.money(4), 'armR', 0.06)); U0.held.push(H(O.money(3), 'armL', -0.1)); }
        if (act === 'ngelap_keringat') U0.held.push(H(O.tissue(), 'armR', 0.085));
        if (act === 'makan') { U0.held.push(H(O.plate(), 'armL', -0.06)); U0.held.push(H(O.spoon(), 'armR', 0.085)); const st = O.stool(); st.scale.setScalar(spot.scale || 1); st.position.copy(dm.position); st.visible = false; inst.group.add(st); const tb = O.tableWarteg(); tb.scale.setScalar(spot.scale || 1); tb.position.set(dm.position.x + 0.85 * (spot.scale || 1), dm.position.y, dm.position.z - 0.45); tb.visible = false; inst.group.add(tb); U0.props = [st, tb]; }
        if (act === 'nyari_alamat' || act === 'garuk_kepala' || act === 'mikir') { const q = O.question(); q.visible = false; inst.group.add(q); U0.q = q; }
        { const fx = O.fxIcons(); inst.group.add(fx.G); U0.fx = fx; }
        if (MOTOR_ACTS.includes(act)) {
          const mt = P.scooter('#c43d32', {box: act === 'antar_makanan'}); mt.scale.setScalar(spot.scale || 1); mt.visible = false; inst.group.add(mt); dm.userData.motor = mt;
          if (act === 'angkut_barang') { const cg = O.cargo(s.dimas.muatan); cg.position.set(-0.62, 0.98, 0); mt.add(cg); mt.userData.cargo = cg; }
          if (act === 'tambal_ban') { const wr = mt.userData.wheels[1]; wr.scale.y = 0.82; wr.position.y = 0.27; const tp = O.tirePump(); tp.position.set(-0.95, 0, 0.45); mt.add(tp); }
          if (act === 'isi_bensin') { const fp = O.fuelPump(); fp.position.set(1.35, 0, -0.35); mt.add(fp); const hs = O.hose(1.2); hs.position.set(1.15, 0.98, -0.2); mt.add(hs); U0.held.push(H(O.money(2), 'armR', 0.06)); }
          const puffs = []; for (let i = 0; i < 7; i++) { const pf = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({color: '#d8dcdf', transparent: true, opacity: 0.4, depthWrite: false})); mt.add(pf); puffs.push(pf); } mt.userData.puffs = puffs;
          if (act === 'bonceng') { const pt = (LOOKS[(s.people && s.people.type)] || LOOKS.warga || [{palette: 'kaos'}])[0]; const ps = character({...pt, tie: false, seed: 77}); O.dress(ps, pt); ps.scale.setScalar(0.92 * (pt.scale || 1) * (spot.scale || 1)); ps.visible = false; inst.group.add(ps); dm.userData.passenger = ps; }
        }
      }
    }
    const cr = crowds[k];
    const bubbles = s.bubbles.map((b) => {
      const anchors = b.who === 'dimas' ? (dm ? [dm] : []) : (cr ? (b.who === 'semua' ? cr.list.slice(0, 3) : [cr.list[0]]) : (dm ? [dm] : []));
      return anchors.map((a, j) => { const m = mkBubble(b.text, /^(\.\.\.|hmm)/i.test(b.text)); inst.group.add(m); return {m, a, at: wordT(k, b.at) + j * 0.12}; });
    }).flat();
    DIMAS[k] = {dm, bubbles};
  }

  // signs per shot (billboards near the focus target)
  const signs = {};
  for (const k of KEYS) {
    const s = SHOTCFG[k]; const api = instances[s._sig].api;
    const fn = s.focus2 && s.motion === 'travel' ? s.focus2 : s.focus; const f = (api.focusFor && api.focusFor(k, fn)) || api.focus[fn] || Object.values(api.focus)[0];
    const d = v3(f.p).distanceTo(v3(f.l));
    signs[k] = s.signs.map((g, i) => {
      const w = Math.max(1.2, d * 0.42), h = w * (g.sub ? 0.42 : 0.3);
      const bg = i === 0 ? '#e0533d' : '#2f5d62';
      const txt = String(g.text).slice(0, 18), sub = g.sub ? String(g.sub).slice(0, 34) : null;
      const big = txt.length <= 8;
      const m = sign(txt, w, h, {bg, fg: '#fff6dc', w: 720, h: sub ? 300 : 210, font: `bold ${big ? 150 : 104}px Arial`, sub});
      const up = d * (0.3 + (s.signs.length > 1 ? (i === 0 ? 0.16 : -0.04) : 0.06));
      m.position.set(f.l[0], f.l[1] + up, f.l[2]); m.visible = false; m.userData.at = wordT(k, g.at ?? 0);
      instances[s._sig].group.add(m); return m;
    });
  }

  // camera plans
  const PLAN = {};
  for (const k of KEYS) {
    const s = SHOTCFG[k]; const api = instances[s._sig].api;
    const F = (api.focusFor && api.focusFor(k, s.focus)) || api.focus[s.focus] || Object.values(api.focus)[0];
    const F2 = s.focus2 ? ((api.focusFor && api.focusFor(k, s.focus2)) || api.focus[s.focus2]) : null;
    PLAN[k] = {keys: motionKeys(F, F2, s.motion), beats: s.motion === 'travel' && s.travel_at != null ? [0, s.travel_at, S[k].words] : null, anchor: F.l};
  }
  const CURVES = {};
  KEYS.forEach((k, i) => {
    const P = PLAN[k]; const a = CUTS[i], b = i + 1 < KEYS.length ? CUTS[i + 1] : END + 1.5;
    let T;
    if (P.beats) { T = P.beats.map((n) => wordT(k, n)); T[0] = a; T[T.length - 1] = b; for (let j = 1; j < T.length; j++) if (T[j] <= T[j - 1]) T[j] = T[j - 1] + 0.05; }
    else T = P.keys.map((_, j) => a + (b - a) * j / (P.keys.length - 1));
    CURVES[k] = {p: new THREE.CatmullRomCurve3(P.keys.map((q) => v3(q.p)), false, 'centripetal'), l: new THREE.CatmullRomCurve3(P.keys.map((q) => v3(q.l)), false, 'centripetal'), T, a, b};
  });

  // global events
  const SHAKE = [], FLASH = [], DIM = [], ZOOM = [];
  const SHAKERS = {guncang: [0.08, 1.4], gempa: [0.1, 2.0], meletus: [0.08, 1.6], ledakan: [0.1, 1.2], mendarat: [0.1, 0.7], awan_panas: [0.05, 1.5], longsor: [0.06, 1.4], meletus_jauh: [0.03, 1.2], mesin_mati: [0.04, 1.0], jatuh: [0.06, 1.0]};
  for (const k of KEYS) for (const e of SHOTCFG[k].events) {
    const et = wordT(k, e.at ?? 0);
    if (SHAKERS[e.type]) SHAKE.push({t: et, amp: SHAKERS[e.type][0], dur: SHAKERS[e.type][1]});
    if (e.type === 'kilat' || e.type === 'petir' || e.type === 'ledakan') FLASH.push({t: et, f: e.type === 'petir' ? 0.5 : 0.7});
    if (e.type === 'redup') DIM.push({t: et, end: shotSpan(k)[1]});
    if (e.type === 'kaget') SHAKE.push({t: et, amp: 0.04, dur: 0.5});
    if (e.type === 'jatuh') SHAKE.push({t: et + 0.25, amp: 0.06, dur: 0.6});
    if (e.type === 'zoom') ZOOM.push({t: et, end: Math.min(shotSpan(k)[1], et + 2.2)});
  }

  const groupsBySig = Object.fromEntries(Object.entries(instances).map(([sig, inst]) => [sig, inst.group]));
  let cur = null;
  const update = (t, camera, key) => {
    const s = SHOTCFG[key]; const inst = instances[s._sig];
    if (cur !== s._sig) { for (const [sig, g] of Object.entries(groupsBySig)) g.visible = sig === s._sig; cur = s._sig; }
    for (const c of chars) if (c.parent && c.parent.visible !== false) c.userData.update(t, camera.position, c.userData.baseYaw || 0);
    try { inst.api.update && inst.api.update(t, key, {cam: camera, cfg: s, ev: (type) => { const e = s.events.find((x) => x.type === type); return e ? wordT(key, e.at ?? 0) : null; }}); } catch (err) { /* keep rendering */ }
    // crowds
    for (const [k, cr] of Object.entries(crowds)) {
      const on = k === key; cr.list.forEach((c) => { c.visible = on; }); cr.notes.forEach((n) => { n.visible = on; });
      if (!on) continue;
      const [a, b] = shotSpan(k); const el = Math.max(0, t - a);
      cr.list.forEach((c, i) => {
        c.userData.update(t, camera.position, c.userData.baseYaw || 0);
        const B = c.userData.base; const ph = t * 9 + i * 1.3;
        c.userData.talk = 0; c.position.copy(B);
        const gf = gesture(c.userData, c, cr.action, t, i);
        if (gf) { if (c.userData.setFace) c.userData.setFace(gf); }
        else if (cr.action === 'tiup_peluit') { c.userData.armR.rotation.z = 2.5; c.userData.armL.rotation.z = -1.5 - Math.abs(Math.sin(t * 3 + i)) * 0.3; c.userData.setFace && c.userData.setFace(Math.floor(t * 4) % 2 ? 'kesal' : 'normal'); }
        else if (cr.action === 'stop') { c.userData.armR.rotation.z = 1.75; c.userData.armL.rotation.z = -0.2; c.userData.setFace && c.userData.setFace('kesal'); }
        else if (cr.action === 'tilang') { c.userData.armL.rotation.z = -1.0; c.userData.armR.rotation.z = 0.8 + Math.sin(t * 9 + i) * 0.12; c.userData.head.rotation.z = -0.15; }
        else if (cr.action === 'kejar' || cr.action === 'kabur') { const dir = cr.spot.run || [1, 0, 0]; const el = Math.max(0, t - a) * (cr.action === 'kejar' ? 1.5 : 1.3); c.userData.pose = {walk: 2.0}; c.position.x += dir[0] * el + (cr.action === 'kejar' ? -1.2 : -0.5); c.position.z += dir[2] * el; c.userData.setFace && c.userData.setFace(cr.action === 'kejar' ? 'marah' : 'kaget'); }
        else if (cr.action === 'mengendap') { c.userData.pose = {walk: 0.35}; c.position.y -= 0.12 * c.scale.x; c.position.x += Math.sin(t * 0.8 + i) * 0.25; c.userData.armR.rotation.z = 1.1; c.userData.armL.rotation.z = -1.1; c.userData.setFace && c.userData.setFace('licik'); }
        else if ((cr.action === 'diam' || !cr.action) && LOOKS[cr.type] && LOOKS[cr.type][0].licik) { c.userData.setFace && c.userData.setFace('licik'); }
        else if (cr.action === 'bicara' || cr.action === 'bernyanyi') { c.userData.talk = i % 2 === 0 ? 1 : 0.3; c.userData.armR.rotation.z = 0.5 + Math.sin(t * 2 + i) * 0.2; }
        else if (cr.action === 'menunjuk') { c.userData.armR.rotation.z = 2.2 + Math.sin(t * 2 + i) * 0.05; }
        else if (cr.action === 'panik') { c.userData.armR.rotation.z = 2.4 + Math.sin(ph) * 0.3; c.userData.armL.rotation.z = -2.4 - Math.sin(ph + 1) * 0.3; c.position.x += Math.sin(t * 5 + i) * 0.08; }
        else if (cr.action === 'sorak') { c.userData.armR.rotation.z = 2.7 + Math.sin(ph) * 0.2; c.userData.armL.rotation.z = -2.7 - Math.sin(ph) * 0.2; c.position.y += Math.abs(Math.sin(ph * 0.9)) * 0.12 * (cr.spot.scale || 1); }
        else if (cr.action === 'lari') { c.userData.pose = {walk: 1.6}; const dir = cr.spot.run || [0, 0, -1]; const sp = 2.2 * (cr.spot.scale || 1); c.position.x += dir[0] * el * sp; c.position.z += dir[2] * el * sp; c.position.y += (cr.spot.runY ? cr.spot.runY(c.position.x, c.position.z) : 0) + Math.abs(Math.sin(ph * 1.2)) * 0.08 * (cr.spot.scale || 1); c.userData.armR.rotation.z = 0.8 + Math.sin(ph * 1.2) * 0.6; c.userData.armL.rotation.z = -0.8 + Math.sin(ph * 1.2 + 3) * 0.6; }
        else if (cr.action === 'menatap') { c.userData.armR.rotation.z = i % 2 ? 1.2 : 0.3; }
        else if (cr.action === 'tidur') { c.userData.setFace && c.userData.setFace('tidur'); c.userData.head.rotation.z = 0.28 + Math.sin(t * 1.2 + i) * 0.04; c.userData.talk = 0; }
        else if (cr.action === 'nangis') { c.userData.setFace && c.userData.setFace('nangis'); c.position.y += Math.abs(Math.sin(t * 9 + i)) * 0.015; }
        else if (cr.action === 'kesal') { c.userData.setFace && c.userData.setFace('kesal'); c.userData.armR.rotation.z = 0.55; c.userData.armL.rotation.z = -0.55; }
        else if (cr.action === 'main_hp') { c.userData.armR.rotation.z = 1.25 + Math.sin(t * 1.3 + i) * 0.04; c.userData.head.rotation.z = -0.12; }
        else if (cr.action === 'selfie') { c.userData.armR.rotation.z = 2.55 + Math.sin(t * 2 + i) * 0.06; c.userData.setFace && c.userData.setFace('senang'); }
        else if (cr.action === 'ketawa') { c.userData.setFace && c.userData.setFace('senang'); c.position.y += Math.abs(Math.sin(ph * 0.8)) * 0.06; }
      });
      cr.notes.forEach((n, i) => { const A = cr.list[i % cr.list.length].position; const q = ((t * 0.45 + i * 0.37) % 1 + 1) % 1; const sc = cr.spot.scale || 1; n.position.set(A.x + Math.sin(t * 2 + i) * 0.3 * sc, A.y + (1.7 + q * 1.4) * sc, A.z + 0.2); n.scale.setScalar(Math.max(0.01, Math.sin(q * Math.PI)) * sc); });
    }

    // Dimas + bubbles
    for (const [k, D] of Object.entries(DIMAS)) {
      const on = k === key;
      if (D.dm) { D.dm.visible = on; if (D.dm.userData.motor) D.dm.userData.motor.visible = false; if (D.dm.userData.passenger) D.dm.userData.passenger.visible = false; (D.dm.userData.props || []).forEach((o) => { o.visible = on; }); if (D.dm.userData.q) D.dm.userData.q.visible = false; if (D.dm.userData.fx) D.dm.userData.fx.G.visible = false; }
      D.bubbles.forEach((b) => { b.m.visible = false; });
      if (!on) continue;
      const [a] = shotSpan(k); const sc = SHOTCFG[k];
      if (D.dm) {
        const c = D.dm, U = c.userData, act = sc.dimas.action, B = U.base;
        U.pose = U.motor ? (act === 'dorong_motor' ? {walk: 0.4} : (act === 'isi_bensin' || act === 'tambal_ban' || act === 'tidur_motor' ? null : {sit: true})) : (act === 'lari' ? {walk: 1.6} : act === 'kabur' ? {walk: 2.1} : act === 'joget' ? {walk: 0.5} : act === 'nyari_alamat' ? {walk: 0.25} : act === 'makan' ? {sit: true} : null); U.body.rotation.z = 0; U.body.position.x = 0;
        U.update(t, camera.position, 0); c.position.copy(B); c.rotation.z = 0; U.talk = 0; U.sweat.visible = false; U.mark.visible = false;
        const evAt = (type) => { let best = null; for (const e of sc.events) if (e.type === type) { const et = wordT(k, e.at ?? 0); if (et <= t && (best === null || et > best)) best = et; } return best; };
        const gface = gesture(U, c, act, t);
        let face = gface || {kabur: 'kaget', kaget: 'kaget', kesal: 'kesal', senang: 'senang', malu: 'malu', panik: 'kaget', jatuh: 'kaget', nunggu: 'kesal', tepok_jidat: 'kesal', tidur: 'tidur', nangis: 'nangis', tidur_motor: 'tidur', hitung_uang: 'senang', tambal_ban: 'kesal', ngelap_keringat: 'kesal', serah_makanan: 'senang'}[act] || 'normal';
        let lastT = -1; for (const [type, f] of [['kaget', 'kaget'], ['ketawa', 'senang'], ['kesal', 'kesal'], ['malu', 'malu'], ['jatuh', 'kaget'], ['marah', 'marah'], ['ngakak', 'ngakak'], ['melongo', 'melongo'], ['bingung', 'bingung']]) { const et = evAt(type); if (et !== null && et > lastT) { lastT = et; face = f; } }
        U.setFace(face);
        const ph = t * 9;
        if (act === 'bicara') U.talk = 1;
        if (act === 'menunjuk') U.armR.rotation.z = 1.5 + Math.sin(t * 3) * 0.05;
        if (act === 'kesal' || act === 'nunggu') { U.armR.rotation.z = 0.55; U.armL.rotation.z = -0.55; c.position.y += Math.abs(Math.sin(t * 7)) * 0.02; }
        if (act === 'nunggu') { U.armL.rotation.z = -1.3; U.sweat.visible = true; }
        if (act === 'senang') { c.position.y += Math.abs(Math.sin(t * 6)) * 0.07; U.armR.rotation.z = 2.5 + Math.sin(ph) * 0.2; }
        if (act === 'malu') U.armR.rotation.z = 2.75 + Math.sin(t * 10) * 0.08;
        if (act === 'tepok_jidat') { U.armR.rotation.z = 2.95; U.head.rotation.z = -0.15; }
        if (act === 'panik') { U.armR.rotation.z = 2.4 + Math.sin(ph) * 0.3; U.armL.rotation.z = -2.4 - Math.sin(ph + 1) * 0.3; c.position.x += Math.sin(t * 5) * 0.06; U.sweat.visible = true; }
        if (act === 'main_hp') U.armL.rotation.z = -0.95;
        if (act === 'tidur') U.head.rotation.z = 0.3 + Math.sin(t * 1.2) * 0.04;
        if (act === 'nangis') c.position.y += Math.abs(Math.sin(t * 9)) * 0.015;
        // everyday ojol actions
        if (act === 'telepon') { U.armL.rotation.z = -2.62 + Math.sin(t * 1.7) * 0.03; U.talk = 1; U.armR.rotation.z = 0.5 + Math.max(0, Math.sin(t * 2.4)) * 0.6; U.head.rotation.z = -0.1; }
        if (act === 'nyari_alamat') { U.armL.rotation.z = -1.15; const look = Math.sin(t * 1.6); U.head.rotation.z = look * 0.2; c.position.x += Math.sin(t * 0.8) * 0.25 * c.scale.x; if (U.q) { U.q.visible = true; const hp = new THREE.Vector3(); c.getWorldPosition(hp); U.q.position.set(hp.x + 0.35 * c.scale.x, hp.y + (2.25 + Math.sin(t * 4) * 0.04) * c.scale.x, hp.z + 0.1); U.q.scale.setScalar(c.scale.x * (0.8 + 0.2 * Math.abs(Math.sin(t * 2)))); U.q.quaternion.copy(camera.quaternion); } }
        if (act === 'serah_makanan') { const u = Math.min(1, Math.max(0, t - a - 0.3) / 0.6); U.armR.rotation.z = 0.15 + u * 1.25; c.position.x += u * 0.08 * c.scale.x; }
        if (act === 'hitung_uang') { const f = Math.floor(t * 3) % 2; U.armR.rotation.z = 0.9 + f * 0.12; U.armL.rotation.z = -0.95; U.head.rotation.z = -0.18; U.held.forEach((h, hi) => { h.rotation.z = hi === 0 ? Math.sin(t * 9) * 0.15 : 0; }); }
        if (act === 'ngelap_keringat') { U.armR.rotation.z = 2.65 + Math.sin(t * 5) * 0.22; U.head.rotation.z = -0.12; U.sweat.visible = true; }
        if (act === 'makan') { const bite = Math.max(0, Math.sin(t * 2.6)); U.armL.rotation.z = -1.0; U.armR.rotation.z = 0.9 + bite * 1.75; U.talk = bite > 0.85 ? 0.6 : 0; }
        if (act === 'kabur') U.sweat.visible = true;
        if ((act === 'garuk_kepala' || act === 'mikir') && U.q) { U.q.visible = true; const hp = new THREE.Vector3(); c.getWorldPosition(hp); U.q.position.set(hp.x + 0.38 * c.scale.x, hp.y + (2.2 + Math.sin(t * 4) * 0.04) * c.scale.x, hp.z + 0.1); U.q.scale.setScalar(c.scale.x * 0.85); U.q.quaternion.copy(camera.quaternion); }
        if (U.fx) {   // comedy icons over Dimas: cinta (hearts), ide (bulb), uang (cash flying)
          const hp = new THREE.Vector3(); U.head.getWorldPosition(hp); const s2 = c.scale.x, fx = U.fx; fx.G.visible = on;
          const ci = evAt('cinta'), id = evAt('ide'), ua = evAt('uang');
          fx.hearts.forEach((h, hi) => { const u = ci !== null ? (t - ci - hi * 0.18) / 1.6 : -1; h.visible = u >= 0 && u < 1; if (h.visible) { h.position.set(hp.x + (hi - 1) * 0.28 * s2 + Math.sin(u * 6 + hi) * 0.05, hp.y + (0.35 + u * 0.7) * s2, hp.z + 0.3); h.scale.setScalar(s2 * (0.8 + 0.3 * Math.sin(u * 18) ** 2) * (u < 0.85 ? 1 : (1 - u) / 0.15)); h.quaternion.copy(camera.quaternion); } });
          { const u = id !== null ? (t - id) / 1.6 : -1; fx.bulb.visible = u >= 0 && u < 1; if (fx.bulb.visible) { fx.bulb.position.set(hp.x + 0.05 * s2, hp.y + 0.55 * s2, hp.z + 0.3); fx.bulb.scale.setScalar(s2 * Math.min(1, u * 6) * (1 + 0.08 * Math.sin(u * 30))); fx.bulb.quaternion.copy(camera.quaternion); } }
          fx.cash.forEach((m, mi) => { const u = ua !== null ? (t - ua - mi * 0.08) / 1.4 : -1; m.visible = u >= 0 && u < 1; if (m.visible) { const ang = mi * 1.05; m.position.set(hp.x + Math.cos(ang) * u * 0.7 * s2, hp.y + (0.2 + Math.sin(u * Math.PI) * 0.6 + u * 0.2) * s2, hp.z + 0.3 + Math.sin(ang) * 0.1); m.scale.setScalar(s2); m.quaternion.copy(camera.quaternion); m.rotateZ(u * 6 + mi); } });
        }
        if (act === 'lari' || act === 'kabur') { const dir = (U.spot && U.spot.run) || [1, 0, 0]; const el = Math.max(0, t - a), sp = act === 'kabur' ? 1.6 : 2.2; c.position.x += dir[0] * el * sp; c.position.z += dir[2] * el * sp; c.position.y += Math.abs(Math.sin(ph * 1.2)) * 0.08; U.armR.rotation.z = 0.8 + Math.sin(ph * 1.2) * 0.6; U.armL.rotation.z = -0.8 + Math.sin(ph * 1.2 + 3) * 0.6; }
        const kg = evAt('kaget') ?? (act === 'kaget' ? a + 0.3 : null);
        if (kg !== null && t - kg < 0.6) { c.position.y += Math.sin(Math.min(1, (t - kg) / 0.45) * Math.PI) * 0.35; U.armR.rotation.z = 2.6; U.armL.rotation.z = -2.6; }
        if (kg !== null && t - kg < 1.4) U.mark.visible = true;
        const jt = evAt('jatuh') ?? (act === 'jatuh' ? a + 0.4 : null);
        if (jt !== null) { const q = Math.min(1, Math.max(0, (t - jt) / 0.3)); c.rotation.z = -1.45 * q * q; c.position.y += Math.sin(q * Math.PI) * 0.2; U.armR.rotation.z = 2.4 * q; U.armL.rotation.z = -2.4 * q; }
        if (evAt('keringat') !== null) U.sweat.visible = true;
        if (U.motor) {
          const sc2 = c.scale.x, M = U.motor, riding = RIDE_ACTS.includes(act) && act !== 'dorong_motor';
          const R = rideAt(k, t), dir = R.dir, parked = PARK_ACTS.includes(act);
          const stopU = act === 'berhenti' ? Math.min(1, Math.max(0, (t - a) / 0.9)) : 1, slide = act === 'berhenti' ? -1.8 * c.scale.x * (1 - stopU) * (1 - stopU) : 0;   // rolls in and brakes to a stop
          const bx = B.x + (act === 'tambal_ban' ? 0.85 : act === 'isi_bensin' ? -0.45 : act === 'tidur_motor' ? 0.6 : act === 'berhenti' ? -0.5 : 0.2) * dir[0] + R.dx + slide * dir[0], bz = B.z + 0.2 * dir[2] + R.dz + (parked && act !== 'ngetem' && act !== 'tidur_motor' ? -0.35 * sc2 : 0) + (act === 'tambal_ban' ? 0.55 * sc2 * dir[2] : 0) + slide * dir[2];   // rider stays centred; camera tracks R.dx
          // which way is "forward" on screen, so hands/lean point the right way
          const camRight = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
          const sgn = Math.sign(dir[0] * camRight.x + dir[2] * camRight.z) || 1;
          const bump = riding ? (Math.sin(t * 13.1) * 0.008 + Math.sin(t * 29.3 + 1) * 0.005) * Math.min(1, R.v / 2) : 0;
          const sag = (act === 'angkut_barang' || (U.passenger && U.passenger.userData.extras && U.passenger.userData.extras.berat)) ? 0.05 * sc2 : 0;
          M.visible = true; M.position.set(bx, B.y + bump - sag, bz); if (M.userData.cargo) { M.userData.cargo.rotation.x = Math.sin(t * 3.1) * 0.06; M.userData.cargo.rotation.z = Math.sin(t * 2.3 + 1) * 0.05; } M.rotation.set(Math.sin(t * 0.9) * 0.02 * Math.min(1, R.v), Math.atan2(-dir[2], dir[0]), act === 'berhenti' ? -0.06 * Math.sin(Math.PI * stopU) : 0);
          M.userData.wheels.forEach((w) => { w.rotation.z = -(R.dist + slide) / 0.32; });
          M.userData.front.rotation.y = Math.sin(t * 0.7) * 0.06;
          M.userData.puffs.forEach((pf, pi) => { const u = (t * 1.4 + pi / 7) % 1; pf.visible = riding && R.v > 0.3; pf.position.set(-0.95 - u * 0.9, 0.34 + u * 0.25, -0.22); pf.scale.setScalar(0.6 + u * 2.2); pf.material.opacity = 0.35 * (1 - u); });
          const fx = dir[0], fz = dir[2];   // world forward
          if (riding) {
            U.pose = {sit: true};
            c.position.set(bx - 0.22 * sc2 * fx, B.y + bump + (0.98 - 0.72) * sc2 + 0.04 * sc2, bz - 0.22 * sc2 * fz + 0.02);
            const lean = -sgn * (0.07 + R.acc * 0.05);   // lean into the ride; leans back on throttle, forward on brake
            U.body.rotation.z = lean; U.head.rotation.z = -sgn * 0.06 + Math.sin(t * 1.1) * 0.03;
            U.armR.rotation.z = sgn * 1.2 + Math.sin(t * 2.3) * 0.03; U.armL.rotation.z = sgn * 1.32 + Math.sin(t * 2.1 + 1) * 0.03;
            if (act === 'angkut_barang' || sag) { U.body.rotation.z += Math.sin(t * 2.3) * 0.06; U.sweat.visible = true; c.position.x += Math.sin(t * 2.3) * 0.02; }
          } else if (act === 'berhenti') {   // stopped in the road: thrown forward by the brake, then sits up, feet down
            U.pose = {sit: true}; const jolt = Math.sin(Math.PI * stopU);
            c.position.set(bx - 0.22 * sc2 * fx, B.y + (0.98 - 0.72) * sc2 + 0.02 * sc2, bz - 0.22 * sc2 * fz + 0.02);
            U.body.rotation.z = -sgn * (0.05 + 0.3 * jolt); U.head.rotation.z = -sgn * 0.2 * jolt + (stopU >= 1 ? Math.sin(t * 1.3) * 0.04 : 0);
            U.armR.rotation.z = sgn * (1.2 - 0.25 * jolt); U.armL.rotation.z = sgn * (1.32 - 0.25 * jolt);
          } else if (act === 'ngetem') {   // parked at the kerb, sitting on the seat scrolling the app for orders
            U.pose = {sit: true};
            c.position.set(bx - 0.22 * sc2 * fx, B.y + (0.98 - 0.72) * sc2 + 0.04 * sc2, bz - 0.22 * sc2 * fz + 0.02);
            U.armL.rotation.z = -1.05 + Math.sin(t * 0.7) * 0.04; U.armR.rotation.z = 0.25 + (Math.floor(t * 1.3) % 3 === 0 ? 0.5 : 0); U.head.rotation.z = -0.14 + Math.sin(t * 0.5) * 0.05; U.body.rotation.z = sgn * 0.05;
          } else if (act === 'tidur_motor') {   // classic ojol nap: lying back along the seat, feet up on the handlebar
            U.setFace('tidur'); U.pose = null;
            c.position.set(bx + 0.85 * sc2 * fx, B.y + 1.08 * sc2 + Math.sin(t * 1.4) * 0.008, bz + 0.02);
            c.rotation.z = sgn * 1.42; U.armR.rotation.z = 2.7; U.armL.rotation.z = -2.7; U.head.rotation.z = Math.sin(t * 1.2) * 0.03;
          } else if (act === 'isi_bensin') {   // standing beside the bike at the pump, cash ready
            c.position.set(bx + 0.25 * sc2 * fx, B.y, bz + 0.65 * sc2); U.armR.rotation.z = 0.7 + Math.sin(t * 1.5) * 0.05; U.armL.rotation.z = -0.3; U.head.rotation.z = -0.12;
          } else if (act === 'tambal_ban') {   // crouched at the flat rear tyre, pumping
            U.pose = {sit: true}; const pump = Math.abs(Math.sin(t * 4.2));
            c.position.set(bx - 0.75 * sc2 * fx, B.y - 0.32 * sc2 + pump * 0.06 * sc2, bz + 0.6 * sc2); U.body.rotation.z = sgn * (0.12 + pump * 0.06);
            U.armR.rotation.z = 0.4 + pump * 0.5; U.armL.rotation.z = -0.4 - pump * 0.5; U.sweat.visible = true;
          } else {   // pushing the bike on foot: walking cycle beside it, hands on the handlebar
            U.pose = {walk: 0.4};
            c.position.set(bx + 0.42 * sc2 * fx, B.y, bz + 0.5 * sc2 * (fz === 0 ? 1 : 0)); c.position.y += Math.abs(Math.sin(t * 7.6)) * 0.02;
            U.body.rotation.z = -sgn * 0.12; U.armR.rotation.z = sgn * 1.25; U.armL.rotation.z = sgn * 1.45; U.sweat.visible = true;
          }
          if (U.passenger) {
            const Pp = U.passenger, PU = Pp.userData; Pp.visible = true; PU.pose = {sit: true}; PU.body.rotation.z = 0; PU.update(t, camera.position, 0);
            Pp.position.set(bx - 0.66 * sc2 * fx, B.y + bump + (1.0 - 0.72) * sc2 + 0.05 * sc2, bz - 0.66 * sc2 * fz - 0.04);
            const headOn = 1 - Math.min(1, Math.abs(dir[0] * camRight.x + dir[2] * camRight.z) / 0.6);   // filmed from the front/back: let the passenger peek out beside Dimas
            if (headOn > 0) { Pp.position.x += camRight.x * 0.3 * sc2 * headOn; Pp.position.z += camRight.z * 0.3 * sc2 * headOn; Pp.position.y += 0.12 * sc2 * headOn; }
            const pa = sc.people && sc.people.action;
            const ex = PU.extras || {};
            PU.armR.rotation.z = sgn * 1.05; PU.armL.rotation.z = sgn * 1.2;    // holding on to Dimas
            if (ex.kresek) { PU.armR.rotation.z = 0.2 + Math.sin(t * 3) * 0.08; PU.armL.rotation.z = -0.2 - Math.sin(t * 3 + 1) * 0.08; }
            if (ex.hp || pa === 'main_hp') { PU.armR.rotation.z = 1.35 + Math.sin(t * 1.2) * 0.04; PU.head.rotation.z = -0.15; }
            if (ex.tongsis) { PU.armR.rotation.z = 2.75 + Math.sin(t * 1.5) * 0.05; PU.setFace('senang'); }
            if (ex.selfie || pa === 'selfie') { PU.armR.rotation.z = 2.55 + Math.sin(t * 2) * 0.05; PU.setFace('senang'); }
            if (pa === 'tidur') { PU.setFace('tidur'); PU.head.rotation.z = -sgn * 0.45 + Math.sin(t * 1.2) * 0.05; PU.body.rotation.z = -sgn * 0.12; PU.armR.rotation.z = sgn * 0.5; PU.armL.rotation.z = sgn * 0.6; }
            else if (pa === 'kesal') PU.setFace('kesal'); else if (pa === 'ketawa') PU.setFace('senang'); else if (pa === 'panik') { PU.setFace('kaget'); PU.armR.rotation.z = 2.6; }
            else if (pa === 'bicara') PU.talk = 1;
            PU.head.rotation.z += sgn * Math.min(0.15, R.acc * 0.1);
          }
        }
      }
      D.bubbles.forEach((b) => {
        if (t < b.at || !b.a.visible && b.a !== D.dm) return;
        const hp = new THREE.Vector3(); b.a.getWorldPosition(hp); const s2 = b.a.scale.x || 1;
        b.m.visible = true; const side = hp.x > camera.position.x + 0.3 ? -0.5 : hp.x < camera.position.x - 0.3 ? 0.5 : 0.15; b.m.position.set(hp.x + side * s2, hp.y + 2.55 * s2, hp.z + 0.1);
        const kk = Math.min(1, (t - b.at) / 0.22); b.m.scale.setScalar(Math.max(0.001, (0.4 + 0.6 * kk + Math.sin(Math.min(1, (t - b.at) / 0.35) * Math.PI) * 0.12) * s2));
        b.m.quaternion.copy(camera.quaternion);
      });
    }
    // signs
    for (const [k, arr] of Object.entries(signs)) arr.forEach((m) => { const on = k === key && t >= m.userData.at - 0.05; m.visible = on; if (on) { m.scale.setScalar(Math.max(0.001, ease(t, m.userData.at - 0.05, m.userData.at + 0.25))); m.quaternion.copy(camera.quaternion); } });
  };

  const lightFor = (key) => {
    const s = SHOTCFG[key]; const api = instances[s._sig].api;
    let L = api.light ? api.light(key) : 'siang';
    if (typeof L === 'string') L = {preset: L};
    return {...(LIGHTS[L.preset] || LIGHTS.siang), pt: L.pt || null, name: L.preset};
  };
  return {group: W, update, CURVES, PLAN, SHAKE, FLASH, DIM, ZOOM, lightFor};
}

// camera keys from a focus {p,l} and a motion name
function motionKeys(F, F2, motion) {
  const p = v3(F.p), l = v3(F.l); const d = p.clone().sub(l); const len = d.length();
  const side = new THREE.Vector3().crossVectors(d, new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(len * 0.22);
  const K = (pp, ll) => ({p: [pp.x, Math.max(0.35, pp.y), pp.z], l: [ll.x, ll.y, ll.z]});
  const rot = (ang) => { const q = d.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang); return l.clone().add(q); };
  switch (motion) {
    case 'pull': return [K(l.clone().add(d.clone().multiplyScalar(0.85)), l), K(l.clone().add(d.clone().multiplyScalar(1.05)).add(side.clone().multiplyScalar(0.2)), l), K(l.clone().add(d.clone().multiplyScalar(1.3)).add(side.clone().multiplyScalar(0.3)), l)];
    case 'orbit': return [K(rot(-0.32), l), K(rot(0), l), K(rot(0.32), l)];
    case 'pan': return [K(p.clone().sub(side), l.clone().sub(side.clone().multiplyScalar(0.7))), K(p.clone(), l.clone()), K(p.clone().add(side), l.clone().add(side.clone().multiplyScalar(0.7)))];
    case 'rise': return [K(p.clone().add(new THREE.Vector3(0, -len * 0.25, 0)), l.clone().add(new THREE.Vector3(0, -len * 0.08, 0))), K(p.clone().add(new THREE.Vector3(0, -len * 0.05, 0)), l), K(p.clone().add(new THREE.Vector3(0, len * 0.15, 0)), l.clone().add(new THREE.Vector3(0, len * 0.04, 0)))];
    case 'drop': return [K(p.clone().add(new THREE.Vector3(0, len * 0.35, 0)), l), K(p.clone().add(new THREE.Vector3(0, len * 0.12, 0)), l), K(p.clone(), l)];
    case 'static': return [K(p.clone().add(side.clone().multiplyScalar(-0.06)), l), K(p.clone(), l), K(l.clone().add(d.clone().multiplyScalar(0.94)).add(side.clone().multiplyScalar(0.06)), l)];
    case 'travel': if (F2) { const p2 = v3(F2.p), l2 = v3(F2.l); const pm = p.clone().lerp(p2, 0.5).add(new THREE.Vector3(0, p.distanceTo(p2) * 0.15, 0)); return [K(p, l), K(pm, l.clone().lerp(l2, 0.5)), K(p2, l2)]; } // falls through
    default: return [K(l.clone().add(d.clone().multiplyScalar(1.32)).add(side.clone().multiplyScalar(0.25)), l), K(l.clone().add(d.clone().multiplyScalar(1.12)).add(side.clone().multiplyScalar(0.1)), l), K(p, l)];
  }
}

// ---------------------------------------------------------------- camera + global effects (used by Full.jsx)
function warpU(T, t) {
  const n = T.length; if (t <= T[0]) return 0; if (t >= T[n - 1]) return 1;
  const sec = []; for (let i = 0; i < n - 1; i++) sec.push((1 / (n - 1)) / (T[i + 1] - T[i]));
  const m = [0]; for (let i = 1; i < n - 1; i++) m.push(2 * sec[i - 1] * sec[i] / (sec[i - 1] + sec[i])); m.push(0);
  let i = 0; while (t > T[i + 1]) i++;
  const h = T[i + 1] - T[i], x = (t - T[i]) / h, x2 = x * x, x3 = x2 * x;
  return (2 * x3 - 3 * x2 + 1) * (i / (n - 1)) + (x3 - 2 * x2 + x) * h * m[i] + (-2 * x3 + 3 * x2) * ((i + 1) / (n - 1)) + (x3 - x2) * h * m[i + 1];
}
export function shakeAt(t) { let a = 0; for (const e of getWorld().SHAKE) { const d = t - e.t; if (d >= 0 && d < e.dur) a = Math.max(a, e.amp * Math.pow(1 - d / e.dur, 2)); } return a; }
export function flashAt(t) { let f = 0; for (const e of getWorld().FLASH) { const d = t - e.t; if (d >= 0 && d < 0.5) f = Math.max(f, e.f * (1 - d / 0.5)); } return f; }
export function zoomAt(t) { let z = 0; for (const e of getWorld().ZOOM) if (t >= e.t && t < e.end) { const a = Math.min(1, (t - e.t) / 0.18); const b = Math.min(1, (e.end - t) / 0.35); z = Math.max(z, Math.min(a, b)); } return z; }
export function dimAt(t) { let f = 0; for (const e of getWorld().DIM) if (t >= e.t && t < e.end) f = Math.max(f, 0.42 * Math.min(1, (t - e.t) / 0.6)); return f; }
// deterministic ride along the spot's run direction: speeds up, brakes on 'kaget'/'jatuh', then rolls on

// Shared body language for Dimas and side characters. Sets arms/pose/offsets for this frame, returns a face (or null).
export const GESTURES = ['joget', 'garuk_kepala', 'mikir', 'angkat_bahu', 'tepuk_tangan', 'salaman', 'hormat', 'selebrasi', 'syukur', 'marah', 'ngakak', 'melongo'];
function gesture(U, c, act, t, i = 0) {
  const s = c.scale.x;
  switch (act) {
    case 'joget': { const w = Math.sin(t * 5 + i); U.pose = {walk: 0.5}; U.body.rotation.z = w * 0.12; c.position.x += w * 0.06 * s; c.position.y += Math.abs(Math.sin(t * 10 + i)) * 0.05 * s; U.armR.rotation.z = 1.6 + w * 0.9; U.armL.rotation.z = -1.6 + w * 0.9; U.head.rotation.z = Math.sin(t * 5 + i + 1) * 0.15; return 'senang'; }
    case 'garuk_kepala': U.armR.rotation.z = 2.85 + Math.sin(t * 14 + i) * 0.08; U.head.rotation.z = -0.18; return 'bingung';
    case 'mikir': U.armR.rotation.z = 2.25; U.armL.rotation.z = -0.7; U.head.rotation.z = 0.15 + Math.sin(t * 0.8) * 0.05; return 'bingung';
    case 'angkat_bahu': { const u = Math.max(0, Math.sin(t * 2.2 + i)); U.armR.rotation.z = 0.9 + u * 0.3; U.armL.rotation.z = -0.9 - u * 0.3; c.position.y += u * 0.03 * s; U.head.rotation.z = u * 0.12; return 'bingung'; }
    case 'tepuk_tangan': { const u = Math.sin(t * 12 + i); U.armR.rotation.z = 1.0 + u * 0.25; U.armL.rotation.z = -1.0 - u * 0.25; c.position.y += Math.abs(Math.sin(t * 6 + i)) * 0.02 * s; return 'senang'; }
    case 'salaman': U.armR.rotation.z = 1.25 + Math.sin(t * 7 + i) * 0.12; U.talk = 0.5; return 'senang';
    case 'hormat': U.armR.rotation.z = 2.7; U.armL.rotation.z = -0.08; return 'normal';
    case 'selebrasi': { const j = Math.abs(Math.sin(t * 5 + i)); c.position.y += j * 0.28 * s; U.armR.rotation.z = 2.95; U.armL.rotation.z = -1.2 - j * 1.2; return 'ngakak'; }
    case 'syukur': { const u = (Math.sin(t * 1.6 + i) + 1) / 2; U.armR.rotation.z = 2.6 * u + 0.3; U.armL.rotation.z = -(2.6 * u + 0.3); c.position.y += u * 0.03 * s; return 'senang'; }
    case 'marah': { const u = Math.abs(Math.sin(t * 8 + i)); U.armR.rotation.z = 0.35 + u * 0.5; U.armL.rotation.z = -0.35 - Math.abs(Math.sin(t * 8 + i + 0.5)) * 0.5; c.position.y += u * 0.03 * s; U.talk = 1; return 'marah'; }
    case 'ngakak': U.armR.rotation.z = -0.35; U.armL.rotation.z = 0.35; U.body.rotation.z = Math.sin(t * 14 + i) * 0.05; c.position.y += Math.abs(Math.sin(t * 11 + i)) * 0.04 * s; return 'ngakak';
    case 'melongo': U.armR.rotation.z = 0.08; U.armL.rotation.z = -0.08; U.head.rotation.z = Math.sin(t * 0.6) * 0.03; return 'melongo';
    default: return null;
  }
}

const RIDE_ACTS = ['motor', 'bonceng', 'antar_makanan', 'dorong_motor', 'angkut_barang'];
const PARK_ACTS = ['ngetem', 'tidur_motor', 'isi_bensin', 'tambal_ban', 'berhenti'];
const MOTOR_ACTS = [...RIDE_ACTS, ...PARK_ACTS];
export function rideAt(k, t) {
  const sc = SHOTCFG[k]; const act = sc && sc.dimas && sc.dimas.action;
  const dir0 = (sc && sc._rideDir) || [1, 0, 0];
  if (!act || !RIDE_ACTS.includes(act)) return {dx: 0, dz: 0, dist: 0, v: 0, acc: 0, dir: dir0};
  const [a] = shotSpan(k); const heavy = act === 'angkut_barang' || (act === 'bonceng' && (LOOKS[sc.people && sc.people.type] || [{}])[0].berat);
  const vmax = act === 'dorong_motor' ? 0.9 : (heavy ? 2.1 : (act === 'antar_makanan' ? 3.4 : 3.0));
  const brakes = (sc.events || []).filter((e) => e.type === 'kaget' || e.type === 'jatuh' || e.type === 'zoom').map((e) => wordT(k, e.at ?? 0));
  const vAt = (x) => { let v = vmax * Math.min(1, Math.max(0, x - a + 0.4) / 1.3); for (const b of brakes) { if (x >= b && x < b + 1.6) v *= x < b + 0.35 ? 1 - 0.75 * (x - b) / 0.35 : 0.25 + 0.75 * Math.min(1, (x - b - 0.35) / 1.25); } return v; };
  let dist = 0; const dt = 1 / 30; for (let x = a - 0.4; x < t; x += dt) dist += vAt(x) * dt;
  const v = vAt(t), acc = (vAt(t + 0.1) - vAt(t - 0.1)) / 0.2 / Math.max(1, vmax);
  return {dx: dir0[0] * dist, dz: dir0[2] * dist, dist, v, acc, dir: dir0};
}
export function cameraAt(t) {
  const W = getWorld(); const k = shotAt(t); const C = W.CURVES[k];
  const u = warpU(C.T, t);
  const pos = C.p.getPointAt(u), look = C.l.getPointAt(u);
  const R = rideAt(k, t);   // tracking shot: the camera travels with the bike
  if (R.dist) { pos.x += R.dx; pos.z += R.dz; look.x += R.dx; look.z += R.dz; }
  const sh = shakeAt(t);
  if (sh > 0) { const d = pos.distanceTo(look) / 8; pos.x += Math.sin(t * 61) * sh * d; pos.y += Math.sin(t * 47 + 1) * sh * 0.8 * d; look.x += Math.sin(t * 53 + 2) * sh * 2 * d; look.y += Math.sin(t * 37) * sh * 2 * d; }
  return {key: k, pos, look, anchor: W.PLAN[k].anchor};
}
export function dipAt(t) { let o = 0; KEYS.forEach((k, i) => { if (i === 0 || SHOTCFG[k].continue) return; const d = Math.abs(t - CUTS[i]); if (d < 0.2) o = Math.max(o, 1 - d / 0.2); }); return o; }
