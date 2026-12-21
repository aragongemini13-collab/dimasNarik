import React, {useMemo, useRef, useEffect} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig, getInputProps} from 'remotion';
const CLEAN = !!(getInputProps() || {}).clean;
const FAST = (getInputProps() || {}).fast !== false;
const LITE = !!(getInputProps() || {}).lite; // phone mode: no shadows, no glow pass // fast by default; pass {"fast":false} for the full-quality blur // --props='{"clean":true}' renders frames without captions/labels (for covers)
import {ThreeCanvas} from '@remotion/three';
import {useThree, useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {BokehPass} from 'three/examples/jsm/postprocessing/BokehPass.js';
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import timing from './timing.json';
import {getWorld, cameraAt, dipAt, flashAt, dimAt, zoomAt, SHOTCFG} from './engine.js';
import {CUTS, shotAt, EPISODE, holdT, freezeAt, FREEZE_D, eventTimes} from './time.js';
import {SerialOverlays} from './overlays.jsx';

const Vignette = {
  uniforms: {tDiffuse: {value: null}, amount: {value: 0.32}},
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform float amount; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 d = vUv - 0.5; float v = 1.0 - amount * smoothstep(0.25, 0.75, length(d * vec2(1.0, 0.8))); gl_FragColor = vec4(c.rgb * v, c.a); }',
};

const Grade = {
  uniforms: {tDiffuse: {value: null}, sat: {value: 1.2}, con: {value: 1.08}, warm: {value: 0.035}},
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float sat; uniform float con; uniform float warm; varying vec2 vUv;
  void main(){ vec4 c = texture2D(tDiffuse, vUv); vec3 col = c.rgb; float l = dot(col, vec3(0.299,0.587,0.114));
  col = mix(vec3(l), col, sat); col = (col - 0.5) * con + 0.5;
  col += vec3(warm, warm*0.4, -warm) * smoothstep(0.35, 1.0, l); col += vec3(-0.01, 0.0, 0.03) * (1.0 - smoothstep(0.0, 0.45, l));
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a); }`,
};

function makeSky() {
  const mat = new THREE.ShaderMaterial({
    uniforms: {top: {value: new THREE.Color('#3d8fe0')}, hor: {value: new THREE.Color('#cde9f8')}, sunDir: {value: new THREE.Vector3(-0.5, 0.6, 0.6).normalize()}, sunCol: {value: new THREE.Color('#fff2c8')}, sunOn: {value: 1}},
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize((modelMatrix * vec4(position,1.0)).xyz - cameraPosition); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 sunCol; uniform float sunOn; varying vec3 vDir;
    void main(){ float h = clamp(vDir.y, 0.0, 1.0); vec3 c = mix(hor, top, pow(h, 0.55)); float s = max(dot(normalize(vDir), sunDir), 0.0);
    c += sunCol * (pow(s, 600.0) * 1.2 + pow(s, 12.0) * 0.25) * sunOn; gl_FragColor = vec4(c, 1.0); }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(800, 32, 16), mat); m.renderOrder = -1; m.frustumCulled = false;
  return m;
}

const Scene = ({frame, fps}) => {
  const {gl, scene, camera, size} = useThree();
  const t = frame / fps;
  const world = useMemo(() => getWorld(), []);
  const lights = useMemo(() => {
    const sun = new THREE.DirectionalLight('#ffffff', 1.5);
    sun.castShadow = !LITE; sun.shadow.mapSize.set(FAST ? 1024 : 2048, FAST ? 1024 : 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    const hemi = new THREE.HemisphereLight('#ffffff', '#888888', 0.8);
    const pt = new THREE.PointLight('#ffc77a', 0, 14, 1.6);
    const sky = makeSky();
    scene.add(sun, sun.target, hemi, pt, sky);
    scene.add(world.group);
    scene.fog = new THREE.Fog('#cfe4f2', 70, 330);
    gl.shadowMap.enabled = !LITE; gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.outputColorSpace = THREE.SRGBColorSpace;
    return {sun, hemi, pt, sky};
  }, []);
  const comp = useMemo(() => {
    const c = new EffectComposer(gl);
    c.setSize(size.width, size.height);
    c.addPass(new RenderPass(scene, camera));
    // depth blur is the slowest pass; skipped in fast mode (--props='{"fast":true}' or FAST below)
    const bokeh = FAST ? null : new BokehPass(scene, camera, {focus: 5, aperture: 0.0025, maxblur: 0.006});
    if (bokeh) c.addPass(bokeh);
    if (!LITE) c.addPass(new UnrealBloomPass(new THREE.Vector2(size.width, size.height), 0.2, 0.4, 0.92));
    c.addPass(new ShaderPass(Grade));
    c.addPass(new ShaderPass(Vignette));
    c.addPass(new OutputPass());
    return {c, bokeh};
  }, [gl, scene, camera, size.width, size.height]);

  const tRef = useRef(t); tRef.current = t;
  useFrame(() => {
    const tt = holdT(tRef.current);
    const cam = cameraAt(tt);
    camera.fov = 80 - 22 * zoomAt(tt); camera.near = 0.1; camera.far = 900; camera.updateProjectionMatrix();
    camera.position.copy(cam.pos); camera.lookAt(cam.look);
    const L = world.lightFor(cam.key);
    const A = cam.anchor;
    lights.sun.color.set(L.sun); lights.sun.intensity = L.si;
    lights.sun.position.set(A[0] + L.sunOff[0], A[1] + L.sunOff[1], A[2] + L.sunOff[2]);
    lights.sun.target.position.set(A[0], A[1], A[2]); lights.sun.target.updateMatrixWorld();
    const sc = lights.sun.shadow.camera; sc.left = -L.shadow; sc.right = L.shadow; sc.top = L.shadow; sc.bottom = -L.shadow; sc.near = 1; sc.far = 400; sc.updateProjectionMatrix();
    lights.hemi.color.set(L.sky); lights.hemi.groundColor.set(L.gnd); lights.hemi.intensity = L.hi;
    scene.fog.color.set(L.fog); scene.fog.near = L.near; scene.fog.far = L.far;
    scene.background = null;
    lights.sky.position.copy(cam.pos);
    const su = lights.sky.material.uniforms; su.top.value.set(L.top); su.hor.value.set(L.hor);
    su.sunDir.value.set(L.sunOff[0], L.sunOff[1], L.sunOff[2]).normalize(); su.sunOn.value = L.sunOn ? 1 : 0;
    if (L.pt) { lights.pt.color.set(L.pt.c); lights.pt.intensity = L.pt.i; lights.pt.distance = L.pt.d; lights.pt.position.set(L.pt.pos[0], L.pt.pos[1], L.pt.pos[2]); } else lights.pt.intensity = 0;
    world.update(tt, camera, cam.key);
    if (comp.bokeh) comp.bokeh.uniforms.focus.value = cam.pos.distanceTo(cam.look);
  }, 0);
  useFrame(() => { comp.c.render(); }, 1);
  return null;
};

// word-by-word captions (Rick style): word times weighted by word length inside each sentence
const WORDS = [];
for (const s of timing.shots) {
  const ws = s.text.split(/\s+/);
  if (s.wt && s.wt.length === ws.length) { ws.forEach((w, i) => WORDS.push({w, a: s.wt[i][0], b: i + 1 < ws.length ? Math.min(s.wt[i + 1][0], s.wt[i][1] + 0.35) : s.wt[i][1] + 0.2, who: s.speaker || 'narator'})); continue; }
  const wt = ws.map((w) => w.replace(/[^A-Za-z0-9']/g, '').length + 2); const tot = wt.reduce((a, b) => a + b, 0);
  let acc = 0; ws.forEach((w, i) => { const a = s.start + (s.end - s.start) * acc / tot; acc += wt[i]; WORDS.push({w, a, b: s.start + (s.end - s.start) * acc / tot, who: s.speaker || 'narator'}); });
}
// caption colour per speaker so viewers know who is talking
const COLORS = {narator: '#ffffff'};
const NAMES = {};
// on-screen place / date labels per shot
const LABELS = Object.fromEntries(Object.entries(SHOTCFG).map(([k, s]) => [k, s.label ? String(s.label).slice(0, 44) : null]));
const labelFor = (key, t) => LABELS[key];
const SHOTS = timing.shots;
const Overlay = ({t}) => {
  const s = SHOTS.find((x, i) => t >= (i === 0 ? 0 : CUTS[i]) && (i + 1 >= SHOTS.length || t < CUTS[i + 1]));
  if (!s) return null;
  const i = SHOTS.indexOf(s); const a = i === 0 ? 0 : CUTS[i];
  const k = Math.min(1, Math.max(0, (t - a - 0.25) / 0.3));
  const src = labelFor(s.key, t);
  const pill = {display: 'inline-block', fontFamily: 'Arial, sans-serif', fontWeight: 700, borderRadius: 999, boxShadow: '0 3px 0 rgba(0,0,0,0.3)'};
  return (
    <>
      {src && i > 0 && <div style={{position: 'absolute', top: '15%', left: 0, right: 0, textAlign: 'center', opacity: k, transform: `translateY(${(1 - k) * -14}px)`}}><span style={{...pill, fontSize: 30, padding: '12px 26px', background: 'rgba(26,20,20,0.78)', color: '#fff6dc', border: '3px solid #e0b04a'}}>{src}</span></div>}
      {NAMES[s.speaker] && t > s.start - 0.1 && t < s.end + 0.2 && <div style={{position: 'absolute', top: '61.5%', left: 0, right: 0, textAlign: 'center'}}><span style={{...pill, fontSize: 22, padding: '5px 16px', background: COLORS[s.speaker], color: '#1a1414', letterSpacing: 1.5}}>{NAMES[s.speaker]}</span></div>}
    </>
  );
};
// comment card (reply-to-comment sticker): big in the first shot, then a small sticker in the corner
const CM = EPISODE.comment || null;
const AV = ['#e0533d', '#2f86d6', '#2f9e4f', '#d9a441', '#7a4f73', '#2f8f8a'];
const CommentCard = ({t}) => {
  if (!CM || !CM.text) return null;
  const big = t < (CUTS[1] ?? 4);
  const SERIAL = !!EPISODE.savings;
  if (SERIAL && t > (CUTS[1] ?? 4) + 0.3) return null;
  const pop = Math.min(1, t / 0.35) * (SERIAL ? Math.min(1, Math.max(0, ((CUTS[1] ?? 4) + 0.3 - t) / 0.3)) : 1);
  const shrink = big || SERIAL ? 0 : Math.min(1, (t - CUTS[1]) / 0.4);
  const sc = (0.75 + 0.25 * pop) * (1 - 0.4 * shrink);
  const akun = String(CM.akun || 'netizen').replace(/^@/, '').slice(0, 24);
  const col = AV[[...akun].reduce((a, c) => a + c.charCodeAt(0), 0) % AV.length];
  const text = String(CM.text).slice(0, 150);
  const fs = text.length > 90 ? 28 : text.length > 50 ? 33 : 38;
  return (
    <div style={{position: 'absolute', top: `${(SERIAL ? 11 : 6) - 2.5 * shrink}%`, left: `${8 - 5 * shrink}%`, width: '84%', transformOrigin: 'top left', transform: `scale(${sc})`, opacity: pop}}>
      <div style={{background: '#ffffff', borderRadius: 26, padding: '18px 24px 22px', boxShadow: '0 6px 0 rgba(0,0,0,0.25)', border: '4px solid #1a1414'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 14, marginBottom: 10}}>
          <div style={{width: 54, height: 54, borderRadius: 27, background: col, color: '#fff', fontFamily: '"Arial Black", Arial', fontSize: 28, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '3px solid #1a1414'}}>{akun[0]?.toUpperCase() || 'N'}</div>
          <div style={{fontFamily: 'Arial, sans-serif', fontWeight: 700, fontSize: 24, color: '#6b6460'}}>Membalas komentar <span style={{color: '#1a1414'}}>@{akun}</span></div>
        </div>
        <div style={{fontFamily: '"Arial Black", "Arial Bold", Arial, sans-serif', fontWeight: 900, fontSize: fs, lineHeight: 1.18, color: '#1a1414'}}>{text}</div>
      </div>
    </div>
  );
};
const T_END = timing.shots[timing.shots.length - 1].end + 0.35;
// law & order overlays: flashing siren light at the screen edges, a traffic ticket slip, a CAUGHT stamp
const T_SIRENE = eventTimes('sirene'), T_TILANG = eventTimes('tilang'), T_TANGKAP = eventTimes('tertangkap');
const since0 = (arr, t, d) => { for (const x of arr) if (t >= x && t < x + d) return t - x; return null; };
const Police = ({t}) => {
  const sr = since0(T_SIRENE, t, 2.6), tl = since0(T_TILANG, t, 2.4), tk = since0(T_TANGKAP, t, 2.0);
  const side = Math.floor(t * 6) % 2;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      {sr !== null && <AbsoluteFill style={{opacity: Math.min(1, sr / 0.15, (2.6 - sr) / 0.3) * 0.75, background: side ? 'radial-gradient(ellipse at 0% 50%, rgba(255,40,40,0.85) 0%, rgba(255,40,40,0) 55%)' : 'radial-gradient(ellipse at 100% 50%, rgba(40,100,255,0.85) 0%, rgba(40,100,255,0) 55%)'}} />}
      {tl !== null && (() => { const k = Math.min(1, tl / 0.3), out = Math.min(1, (2.4 - tl) / 0.25); return (
        <div style={{position: 'absolute', right: '7%', top: '22%', width: 300, transform: `translateX(${(1 - k) * 420}px) rotate(5deg)`, opacity: out, background: '#fbf3dc', border: '5px solid #1a1414', borderRadius: 8, padding: '14px 18px', boxShadow: '8px 8px 0 #1a1414', fontFamily: 'Arial', color: '#1a1414'}}>
          <div style={{fontFamily: '"Arial Black", Arial', fontSize: 34, color: '#c43d32', borderBottom: '4px solid #1a1414', paddingBottom: 6}}>SURAT TILANG</div>
          {['Nama: DIMAS', 'Pelanggaran: ......', 'Denda: Rp ......'].map((x) => <div key={x} style={{fontSize: 24, fontWeight: 700, marginTop: 8}}>{x}</div>)}
        </div>); })()}
      {tk !== null && (() => { const k = Math.min(1, tk / 0.18), out = Math.min(1, (2.0 - tk) / 0.25); return (
        <div style={{position: 'absolute', left: 0, right: 0, top: '30%', display: 'flex', justifyContent: 'center', opacity: out}}>
          <div style={{transform: `rotate(-10deg) scale(${2.2 - 1.2 * k})`, border: '10px solid #c43d32', color: '#c43d32', borderRadius: 18, padding: '10px 30px', fontFamily: '"Archivo Black", "Arial Black", sans-serif', fontSize: 92, background: 'rgba(251,243,220,0.85)'}}>TERTANGKAP!</div>
        </div>); })()}
    </AbsoluteFill>
  );
};

// freeze-frame caption: washed-out still + a hand-placed label, like a sitcom freeze
const Freeze = ({t}) => {
  const f = freezeAt(t); if (!f) return null;
  const u = (t - f.t) / FREEZE_D, k = Math.min(1, (t - f.t) / 0.15), out = Math.min(1, (f.t + FREEZE_D - t) / 0.15);
  return (
    <AbsoluteFill style={{pointerEvents: 'none', opacity: Math.min(k, out)}}>
      <AbsoluteFill style={{backgroundColor: '#8a8a8a', mixBlendMode: 'saturation', opacity: 0.85}} />
      <AbsoluteFill style={{border: '18px solid #fff6dc', boxSizing: 'border-box'}} />
      {f.text && <div style={{position: 'absolute', left: '7%', right: '12%', top: '24%', transform: `rotate(-4deg) scale(${0.9 + 0.1 * k})`, background: '#fff6dc', border: '6px solid #1a1414', borderRadius: 10, padding: '14px 22px', fontFamily: '"Archivo Black", "Arial Black", sans-serif', fontSize: 44, lineHeight: 1.1, color: '#1a1414', boxShadow: '8px 8px 0 #1a1414'}}>{f.text}</div>}
      <div style={{position: 'absolute', right: '8%', top: '17%', fontFamily: '"Arial Black", Arial', fontSize: 26, color: '#fff6dc', background: '#e0533d', padding: '4px 12px', borderRadius: 8, transform: `rotate(6deg)`, opacity: u < 0.9 ? 1 : 0}}>II PAUSE</div>
    </AbsoluteFill>
  );
};
const KONF = EPISODE.konflik && !EPISODE.konflik.selesai ? EPISODE.konflik : null;
const EndCard = ({t}) => {
  if (t < T_END) return null;
  const k = Math.min(1, (t - T_END) / 0.35);
  if (KONF) {   // cliffhanger card: the conflict continues in the next part
    const q = Math.min(1, Math.max(0, (t - T_END - 0.35) / 0.4));
    return (
      <AbsoluteFill style={{backgroundColor: '#120d0e', opacity: k, alignItems: 'center', justifyContent: 'center', display: 'flex', flexDirection: 'column', gap: 14, padding: '0 8%', textAlign: 'center'}}>
        <div style={{fontFamily: '"Archivo Black", "Arial Black", sans-serif', fontSize: 58, color: '#f2c12e', transform: `scale(${0.85 + 0.15 * k})`}}>PART {(KONF.part || 1) + 1} BESOK:</div>
        <div style={{fontFamily: '"Archivo Black", "Arial Black", sans-serif', fontSize: 74, lineHeight: 1.05, color: '#fff6dc', opacity: q, transform: `translateY(${(1 - q) * 30}px)`}}>{String(KONF.cliff || 'Apa yang terjadi?').toUpperCase()}</div>
        <div style={{marginTop: 26, fontFamily: '"Arial Black", Arial', fontSize: 30, color: '#1a1414', background: '#f2c12e', padding: '10px 24px', borderRadius: 16, border: '4px solid #1a1414', opacity: q}}>Tebak di komentar! · @dimasnarik</div>
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{backgroundColor: '#2f86d6', opacity: k, alignItems: 'center', justifyContent: 'center', gap: 24, display: 'flex', flexDirection: 'column'}}>
      <div style={{fontFamily: '"Archivo Black", "Arial Black", sans-serif', fontSize: 92, color: '#fff6dc', lineHeight: 1, WebkitTextStroke: '6px #1a1414', paintOrder: 'stroke fill', transform: `scale(${0.85 + 0.15 * k})`}}>DIMAS NARIK</div>
      <div style={{fontFamily: '"Arial Black", Arial', fontSize: 32, color: '#1a1414', background: '#f2c12e', padding: '12px 26px', borderRadius: 18, border: '4px solid #1a1414', textAlign: 'center', maxWidth: '80%'}}>{EPISODE.savings ? `Bersambung ke Episode ${(Number(EPISODE.ep) || 0) + 1}! Komen tempat narik besok ya!` : 'Punya keresahan? Tulis di komentar, nanti Dimas bales!'}</div>
      <div style={{marginTop: 8, background: '#1a1414', color: '#fff6dc', borderRadius: 999, padding: '14px 32px', fontFamily: '"Archivo Black", "Arial Black", sans-serif', fontSize: 32}}>Ikuti @dimasnarik</div>
    </AbsoluteFill>
  );
};
// hook title: the episode's punchline in big letters from the very first frame (stops the scroll, works with sound off)
const HOOK = String(((EPISODE.thumbnail || {}).title) || '').split('|').map((x) => x.trim()).filter(Boolean).slice(0, 3);
const HOOK_HL = Number((EPISODE.thumbnail || {}).hl || HOOK.length) - 1;
const HookTitle = ({t}) => {
  if (!HOOK.length || (EPISODE.comment && EPISODE.comment.text)) return null;
  const end = Math.min(3.2, (CUTS[1] ?? 3.2) - 0.15);   // gone before shot 2's own title/labels appear
  if (t > end) return null;
  const sc = 0.9 + 0.1 * Math.min(1, t / 0.25);
  const op = Math.min(1, Math.max(0, (end - t) / 0.3));
  const longest = Math.max(...HOOK.map((x) => x.length));
  const fs = Math.round(Math.min(84, 640 / Math.max(6, longest * 0.66)));
  return (
    <div style={{position: 'absolute', top: '17%', left: '4%', right: '4%', textAlign: 'center', opacity: op, transform: `scale(${sc}) rotate(-2deg)`}}>
      {HOOK.map((line, i) => (
        <div key={i} style={{fontFamily: '"Archivo Black", "Arial Black", sans-serif', fontSize: fs, lineHeight: 1.02, color: i === HOOK_HL ? '#f2c12e' : '#ffffff',
          WebkitTextStroke: `${Math.round(fs / 7)}px #1a1414`, paintOrder: 'stroke fill', textShadow: '0 6px 0 rgba(0,0,0,0.35)'}}>{line.toUpperCase()}</div>
      ))}
    </div>
  );
};
const Caption = ({t}) => {
  let cur = null; for (const x of WORDS) { if (t >= x.a - 0.03 && t < x.b + 0.12) cur = x; }
  if (!cur) return null;
  const k = Math.min(1, (t - cur.a + 0.03) / 0.08); const sc = 0.82 + 0.18 * k;
  return (
    <div style={{position: 'absolute', left: 0, right: 0, top: '67%', textAlign: 'center', transform: `scale(${sc})`}}>
      <span style={{fontFamily: '"Arial Black", "Arial Bold", Arial, sans-serif', fontWeight: 900, fontSize: 54, color: COLORS[cur.who] || '#ffffff', letterSpacing: 0.5,
        WebkitTextStroke: '9px #1a1414', paintOrder: 'stroke fill', textShadow: '0 4px 0 rgba(0,0,0,0.35)'}}>{cur.w}</span>
    </div>
  );
};

export const Full = () => {
  const frame = useCurrentFrame();
  const {width, height, fps} = useVideoConfig();
  const dip = dipAt(frame / fps);
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      <ThreeCanvas width={width} height={height} linear={false} flat shadows dpr={LITE ? 0.55 : 1}
        gl={{antialias: true, preserveDrawingBuffer: true}} camera={{fov: 80, near: 0.1, far: 900, position: [0, 5, 20]}}>
        <Scene frame={frame} fps={fps} />
      </ThreeCanvas>
      {SHOTCFG[shotAt(frame / fps)] && SHOTCFG[shotAt(frame / fps)].tone === 'sepia' && <><AbsoluteFill style={{backgroundColor: '#a5835a', opacity: 0.75, mixBlendMode: 'color'}} /><AbsoluteFill style={{backgroundColor: '#c9a06a', opacity: 0.35, mixBlendMode: 'multiply'}} /></>}
      {SHOTCFG[shotAt(frame / fps)] && SHOTCFG[shotAt(frame / fps)].tone === 'tegang' && <><AbsoluteFill style={{backgroundColor: '#2f5f6b', opacity: 0.38, mixBlendMode: 'multiply'}} /><AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 45%, rgba(10,14,18,0.6) 100%)'}} /></>}
      <AbsoluteFill style={{backgroundColor: '#140e10', opacity: dimAt(frame / fps)}} />
      <AbsoluteFill style={{backgroundColor: '#f6ecd6', opacity: dip}} />
      <AbsoluteFill style={{backgroundColor: '#fffaf0', opacity: flashAt(frame / fps)}} />
      {!CLEAN && <Police t={frame / fps} />}
      {!CLEAN && <Freeze t={frame / fps} />}
      {!CLEAN && <Overlay t={frame / fps} />}
      {!CLEAN && <SerialOverlays t={frame / fps} />}
      {!CLEAN && <CommentCard t={frame / fps} />}
      {!CLEAN && <HookTitle t={frame / fps} />}
      {!CLEAN && <Caption t={frame / fps} />}
      {!CLEAN && <EndCard t={frame / fps} />}
    </AbsoluteFill>
  );
};
