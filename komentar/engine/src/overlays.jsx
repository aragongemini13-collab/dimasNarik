// Serial UI overlays (ported from the old HTML template): badge + headline, savings bar, money card,
// order card, phone (chat / phone call / video call), place pill, "Follow ya!" outro.
// All driven by optional fields in episode.json; anything missing is simply not drawn.
import React from 'react';
import timing from './timing.json';
import {SHOTCFG} from './engine.js';
import {wordT, EPISODE} from './time.js';

const SH = timing.shots;
const ink = '#1a1414';
const bold = '"Archivo Black", "Arial Black", Arial, sans-serif';
const clamp = (x) => Math.max(0, Math.min(1, x));
const pop = (t, a, d = 0.3) => { const k = clamp((t - a) / d); return k <= 0 ? 0 : 1 - Math.pow(1 - k, 3) + Math.sin(k * Math.PI) * 0.08; };
const rupiah = (n) => 'Rp ' + Math.round(n).toLocaleString('id-ID');
const num = (v) => { const d = String(v ?? '').replace(/[^0-9-]/g, ''); return d ? parseInt(d, 10) : null; };
const shotNow = (t) => SH.find((s) => t >= s.start && t < s.end) || (t >= SH[SH.length - 1].end ? SH[SH.length - 1] : SH[0]);

// ---- badge + headline (top-left, like the old template)
const Headline = ({t, s, c}) => {
  if (!c.headline && !c.badge) return null;
  if (EPISODE.comment && EPISODE.comment.text && s === SH[0]) return null;
  const k = pop(t, s.start + 0.05, 0.35); const out = clamp((s.end - t) / 0.2);
  return (
    <div style={{position: 'absolute', top: EPISODE.savings ? '8.5%' : '6%', left: '6%', right: '6%', opacity: Math.min(k, out), transform: `translateY(${(1 - k) * -30}px)`}}>
      {c.badge && <div style={{display: 'inline-block', background: '#f2c12e', color: ink, fontFamily: bold, fontSize: 26, padding: '6px 16px', borderRadius: 12, border: `4px solid ${ink}`, marginBottom: 10}}>{String(c.badge).toUpperCase()}</div>}
      {c.headline && <div style={{fontFamily: bold, fontSize: String(c.headline).length > 16 ? 56 : 68, lineHeight: 1.02, color: '#fff6dc', WebkitTextStroke: `9px ${ink}`, paintOrder: 'stroke fill', textTransform: 'uppercase', transform: `scale(${0.85 + 0.15 * k})`, transformOrigin: 'left center'}}>{c.headline}</div>}
    </div>
  );
};

// ---- savings bar (top), animates awal -> akhir on the shot that has a money card / 'tabungan' event
const SV = EPISODE.savings || null;
const moneyShot = SH.find((s) => SHOTCFG[s.key]?.money) || SH.find((s) => (SHOTCFG[s.key]?.events || []).some((e) => e.type === 'tabungan' || e.type === 'celengan'));
const Savings = ({t}) => {
  if (!SV) return null;
  const awal = num(SV.awal) ?? 0, akhir = num(SV.akhir) ?? awal, target = Math.max(1, num(SV.target) ?? 1);
  const at = moneyShot ? moneyShot.start + 0.8 : SH[SH.length - 1].start;
  const k = clamp((t - at) / 1.4); const e = k * k * (3 - 2 * k);
  const val = awal + (akhir - awal) * e; const pct = clamp(val / target);
  const up = akhir >= awal;
  return (
    <div style={{position: 'absolute', top: '2.6%', left: '5%', right: '5%', background: 'rgba(26,20,20,0.82)', borderRadius: 18, padding: '10px 16px 12px', border: '3px solid #fff6dc'}}>
      <div style={{display: 'flex', justifyContent: 'space-between', fontFamily: 'Arial, sans-serif', fontWeight: 800, fontSize: 22, color: '#fff6dc', marginBottom: 6}}>
        <span>TABUNGAN DIMAS</span><span style={{color: k > 0 && k < 1 ? (up ? '#7ee08a' : '#ff8a7a') : '#fff6dc'}}>{rupiah(val)} / {rupiah(target)}</span>
      </div>
      <div style={{height: 16, background: '#3a3030', borderRadius: 8, overflow: 'hidden'}}>
        <div style={{width: `${(pct * 100).toFixed(2)}%`, height: '100%', background: up ? 'linear-gradient(90deg,#2f9e4f,#7ee08a)' : 'linear-gradient(90deg,#c43d32,#ff8a7a)'}} />
      </div>
    </div>
  );
};

// ---- money card "+ Rp 72.000"
const Money = ({t, s, c}) => {
  if (!c.money) return null;
  const a = s.start + 0.5; const k = pop(t, a, 0.35); if (k <= 0) return null;
  const minus = /^\s*-/.test(c.money);
  return (
    <div style={{position: 'absolute', top: '36%', left: 0, right: 0, display: 'flex', justifyContent: 'center', opacity: clamp((s.end - t) / 0.25)}}>
      <div style={{transform: `scale(${0.5 + 0.5 * k}) rotate(${-4 + 4 * k}deg)`, background: minus ? '#c43d32' : '#2f9e4f', color: '#fff6dc', fontFamily: bold, fontSize: 84, padding: '18px 40px', borderRadius: 28, border: `7px solid ${ink}`, boxShadow: '0 10px 0 rgba(0,0,0,0.3)'}}>{c.money}</div>
    </div>
  );
};

// ---- order card (ojol app notification, no brand)
const Order = ({t, s, c}) => {
  const o = c.order; if (!o || !(o.jemput || o.tujuan)) return null;
  const a = s.start + 0.3; const k = pop(t, a, 0.4); if (k <= 0) return null;
  const batalAt = a + Math.max(1.2, (s.end - a) * 0.55);
  const row = (dot, lbl, val) => (
    <div style={{display: 'flex', alignItems: 'center', gap: 12, margin: '6px 0'}}>
      <div style={{width: 18, height: 18, borderRadius: 9, background: dot, border: `3px solid ${ink}`}} />
      <div style={{fontFamily: 'Arial', fontWeight: 700, fontSize: 22, color: '#6b6460', width: 90}}>{lbl}</div>
      <div style={{fontFamily: 'Arial', fontWeight: 900, fontSize: 28, color: ink}}>{String(val || '-').slice(0, 26)}</div>
    </div>
  );
  return (
    <div style={{position: 'absolute', bottom: '6%', left: '7%', right: '7%', transform: `translateY(${(1 - k) * 400}px)`, opacity: clamp((s.end - t) / 0.25)}}>
      <div style={{background: '#ffffff', borderRadius: 28, border: `5px solid ${ink}`, padding: '18px 24px', boxShadow: '0 8px 0 rgba(0,0,0,0.25)', position: 'relative'}}>
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6}}>
          <div style={{fontFamily: bold, fontSize: 30, color: '#2f9e4f'}}>ORDERAN MASUK!</div>
          <div style={{fontFamily: bold, fontSize: 34, color: ink}}>{o.ongkos || ''}</div>
        </div>
        {row('#2f9e4f', 'Jemput', o.jemput)}{row('#e0533d', 'Tujuan', o.tujuan)}
        {o.catatan && <div style={{fontFamily: 'Arial', fontStyle: 'italic', fontWeight: 700, fontSize: 24, color: '#4a4040', marginTop: 8}}>Catatan: "{String(o.catatan).slice(0, 60)}"</div>}
        <div style={{marginTop: 12, background: '#2f9e4f', color: '#fff', textAlign: 'center', fontFamily: bold, fontSize: 30, borderRadius: 16, padding: '10px 0', transform: `scale(${t > a + 0.9 && t < a + 1.1 ? 0.94 : 1})`}}>TERIMA</div>
        {o.batal && t > batalAt && <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center'}}><div style={{transform: `rotate(-12deg) scale(${pop(t, batalAt, 0.25)})`, border: '8px solid #c43d32', color: '#c43d32', fontFamily: bold, fontSize: 64, padding: '6px 22px', borderRadius: 14, background: 'rgba(255,255,255,0.85)'}}>DIBATALKAN</div></div>}
      </div>
    </div>
  );
};

// ---- phone: chat (2-way with typing dots), phone call (timer), video call
const AVC = {sari: '#e88fb0', ibu: '#5d7fb3', 'pak harjo': '#a0582a', 'bang jarwo': '#2f9e4f', 'bu ratmi': '#7a4f73'};
const Phone = ({t, s, c}) => {
  const h = c.hp; if (!h || !h.pesan) return null;
  const a = s.start + 0.2; const k = pop(t, a, 0.35); if (k <= 0) return null;
  const dari = String(h.dari || 'Sari').slice(0, 16); const col = AVC[dari.toLowerCase()] || '#2f86d6';
  const dur = s.end - a;
  const avatar = (size) => <div style={{width: size, height: size, borderRadius: size / 2, background: col, border: `4px solid ${ink}`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontFamily: bold, fontSize: size * 0.45}}>{dari[0]}</div>;
  let content;
  if (h.mode === 'phone' || h.mode === 'videocall') {
    const secs = Math.max(0, Math.floor(t - a)); const tm = `00:${String(secs).padStart(2, '0')}`;
    content = (
      <div style={{height: '100%', background: h.mode === 'videocall' ? `linear-gradient(180deg, ${col}, #1a1414)` : 'linear-gradient(180deg,#2b3550,#121622)', display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 70, gap: 16}}>
        {avatar(h.mode === 'videocall' ? 190 : 140)}
        <div style={{fontFamily: bold, fontSize: 36, color: '#fff6dc'}}>{dari}</div>
        <div style={{fontFamily: 'Arial', fontWeight: 700, fontSize: 24, color: '#cfd6e6'}}>{h.mode === 'videocall' ? 'Video call' : 'Telepon'} · {tm}</div>
        <div style={{margin: '14px 22px 0', background: 'rgba(255,255,255,0.92)', borderRadius: 20, padding: '14px 18px', fontFamily: 'Arial', fontWeight: 800, fontSize: 26, color: ink, textAlign: 'center', opacity: clamp((t - a - 0.6) / 0.3)}}>"{String(h.pesan).slice(0, 70)}"</div>
        {h.mode === 'videocall' && <div style={{position: 'absolute', right: 18, bottom: 120, width: 110, height: 150, borderRadius: 16, background: '#2f9e4f', border: `4px solid ${ink}`}} />}
        <div style={{position: 'absolute', bottom: 34, width: 86, height: 86, borderRadius: 43, background: '#c43d32', border: `4px solid ${ink}`}} />
      </div>
    );
  } else {
    const msgs = [{me: false, x: h.pesan}, h.balas && {me: true, x: h.balas}, h.pesan2 && {me: false, x: h.pesan2}].filter(Boolean);
    const step = Math.max(1.0, dur / (msgs.length + 0.6));
    content = (
      <div style={{height: '100%', background: '#efe7dc', display: 'flex', flexDirection: 'column'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 12, padding: '18px 16px', background: '#2f9e4f'}}>{avatar(56)}<div style={{fontFamily: bold, fontSize: 28, color: '#fff'}}>{dari}</div></div>
        <div style={{padding: 16, display: 'flex', flexDirection: 'column', gap: 12}}>
          {msgs.map((m, i) => {
            const at = a + 0.5 + i * step; const typing = t > at - 0.7 && t < at;
            if (t < at - 0.7) return null;
            return <div key={i} style={{alignSelf: m.me ? 'flex-end' : 'flex-start', maxWidth: '82%', background: m.me ? '#d6f5c8' : '#ffffff', border: `3px solid ${ink}`, borderRadius: 18, padding: '10px 14px', fontFamily: 'Arial', fontWeight: 800, fontSize: 25, color: ink, transform: `scale(${typing ? 1 : 0.6 + 0.4 * pop(t, at, 0.2)})`, transformOrigin: m.me ? 'right' : 'left'}}>{typing ? '• • •' : String(m.x).slice(0, 60)}</div>;
          })}
        </div>
      </div>
    );
  }
  return (
    <div style={{position: 'absolute', top: '20%', right: '7%', width: 420, height: 760, transform: `translateY(${(1 - k) * 900}px) rotate(3deg)`, opacity: clamp((s.end - t) / 0.25)}}>
      <div style={{width: '100%', height: '100%', borderRadius: 54, background: '#1a1414', padding: 16, boxShadow: '0 14px 0 rgba(0,0,0,0.3)'}}>
        <div style={{width: '100%', height: '100%', borderRadius: 40, overflow: 'hidden', position: 'relative'}}>{content}</div>
      </div>
    </div>
  );
};

// ---- place pill
const Place = ({t, s, c}) => {
  if (!c.place) return null; const k = pop(t, s.start + 0.15, 0.3);
  return <div style={{position: 'absolute', bottom: '24%', left: '6%', opacity: Math.min(k, clamp((s.start + 2.6 - t) / 0.4)), background: 'rgba(26,20,20,0.8)', color: '#fff6dc', fontFamily: 'Arial', fontWeight: 900, fontSize: 26, padding: '8px 18px', borderRadius: 999, border: '3px solid #fff6dc'}}>● {String(c.place).toUpperCase().slice(0, 22)}</div>;
};

// ---- character name card ("TIKA / sepupu Dinda") the first time someone appears
const NameCard = ({t, s, c}) => {
  if (!c.kenalan) return null; const a = s.start + 0.35; const k = pop(t, a, 0.3); const out = clamp((Math.min(s.end, a + 2.6) - t) / 0.3);
  if (k <= 0 || out <= 0) return null;
  return (
    <div style={{position: 'absolute', left: '7%', top: '25%', opacity: out, transform: `translateX(${(1 - k) * -260}px) rotate(-3deg)`}}>
      <div style={{fontFamily: bold, fontSize: 76, lineHeight: 1, color: '#fff6dc', WebkitTextStroke: `10px ${ink}`, paintOrder: 'stroke fill', letterSpacing: 1}}>{String(c.kenalan.nama).toUpperCase()}</div>
      {c.kenalan.peran && <div style={{display: 'inline-block', marginTop: 8, marginLeft: 6, background: '#e0533d', color: '#fff6dc', fontFamily: 'Arial', fontWeight: 900, fontSize: 28, padding: '6px 16px', borderRadius: 10, border: `4px solid ${ink}`}}>{c.kenalan.peran}</div>}
    </div>
  );
};

// ---- clock chip (time of day jumps: 12.35 -> 14.30)
const Clock = ({t, s, c}) => {
  if (!c.jam) return null; const k = pop(t, s.start + 0.1, 0.25);
  return (
    <div style={{position: 'absolute', top: EPISODE.savings ? '15.5%' : '6%', right: '6%', opacity: Math.min(k, clamp((s.end - t) / 0.2)), transform: `scale(${0.7 + 0.3 * k})`, display: 'flex', alignItems: 'center', gap: 10, background: ink, color: '#fff6dc', fontFamily: bold, fontSize: 38, padding: '8px 20px', borderRadius: 16, border: '4px solid #fff6dc'}}>
      <span style={{display: 'inline-block', width: 30, height: 30, borderRadius: 99, border: '4px solid #fff6dc', position: 'relative'}}><span style={{position: 'absolute', left: 11, top: 3, width: 4, height: 11, background: '#fff6dc'}} /><span style={{position: 'absolute', left: 11, top: 11, width: 9, height: 4, background: '#fff6dc'}} /></span>
      {c.jam}
    </div>
  );
};

// ---- flashback label
const Flashback = ({t, s, c}) => {
  if (c.tone !== 'sepia') return null; const k = pop(t, s.start + 0.05, 0.25);
  return <div style={{position: 'absolute', top: c.kenalan ? '36%' : '24%', left: '6%', opacity: k, fontFamily: bold, fontSize: 30, color: ink, background: '#f6ecd6', padding: '6px 16px', borderRadius: 10, border: `4px solid ${ink}`}}>{s === SH[0] ? 'SEBELUMNYA...' : 'KILAS BALIK'}</div>;
};

// ---- outro lines on the last shot ("Bersambung..." + "Follow ya!")
const Outro = ({t}) => {
  if (!EPISODE.outro) return null; const s = SH[SH.length - 1]; const a = s.end - Math.min(2.4, (s.end - s.start) * 0.5);
  const k = pop(t, a, 0.35); if (k <= 0) return null;
  return (
    <div style={{position: 'absolute', bottom: '7%', left: 0, right: 0, textAlign: 'center', transform: `scale(${0.7 + 0.3 * k})`, opacity: k}}>
      <div style={{fontFamily: bold, fontSize: 64, color: '#fff6dc', WebkitTextStroke: `9px ${ink}`, paintOrder: 'stroke fill'}}>{String(EPISODE.outro.main || 'BERSAMBUNG...').toUpperCase()}</div>
      <div style={{display: 'inline-block', marginTop: 16, background: '#f2c12e', color: ink, fontFamily: bold, fontSize: 40, padding: '10px 28px', borderRadius: 20, border: `5px solid ${ink}`}}>{EPISODE.outro.cta || 'Follow ya!'}</div>
    </div>
  );
};

export const SerialOverlays = ({t}) => {
  const s = shotNow(t); const c = SHOTCFG[s.key] || {};
  return (
    <>
      <Savings t={t} />
      <Headline t={t} s={s} c={c} />
      <Place t={t} s={s} c={c} />
      <Money t={t} s={s} c={c} />
      <Order t={t} s={s} c={c} />
      <Phone t={t} s={s} c={c} />
      <NameCard t={t} s={s} c={c} />
      <Clock t={t} s={s} c={c} />
      <Flashback t={t} s={s} c={c} />
      <Outro t={t} />
    </>
  );
};
