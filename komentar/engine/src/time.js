import timing from './timing.json';
import episode from './episode.json';
// shot timing from prepare_voice.py; episode.json carries what to show
export const SHOTS = timing.shots;
export const KEYS = SHOTS.map((s) => s.key);
export const S = Object.fromEntries(SHOTS.map((s) => [s.key, s]));
export const EP = Object.fromEntries((episode.shots || []).map((s) => [s.key, s]));
export const EPISODE = episode;
export const END = timing.duration;
// cut = midway between sentences (optionally delayed to a word with shot.cut_at)
export const CUTS = KEYS.map((k, i) => {
  if (i === 0) return 0;
  const late = EP[k] && EP[k].cut_at;
  if (late != null) return S[k].start + (S[k].end - S[k].start) * late / Math.max(1, S[k].words);
  return (SHOTS[i - 1].end + SHOTS[i].start) / 2;
});
export const wordT = (key, idx) => {
  const s = S[key]; if (!s) return 1e9; const x = Math.max(0, Math.min(s.words, Number(idx) || 0));
  if (s.wt && s.wt.length) {   // exact spoken word times from align.py
    const i = Math.floor(x), f = x - i;
    if (i >= s.wt.length) return s.wt[s.wt.length - 1][1];
    return s.wt[i][0] + (f ? (s.wt[i][1] - s.wt[i][0]) * f : 0);
  }
  return s.start + (s.end - s.start) * x / Math.max(1, s.words);
};
export const shotIndexAt = (t) => { let i = 0; while (i + 1 < CUTS.length && t >= CUTS[i + 1]) i++; return i; };
export const shotAt = (t) => KEYS[shotIndexAt(t)];
export const shotSpan = (k) => { const i = KEYS.indexOf(k); return [CUTS[i], i + 1 < KEYS.length ? CUTS[i + 1] : END + 1.5]; };
export const ease = (t, a, b) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a || 1e-6))); return x * x * (3 - 2 * x); };
// event time (absolute seconds) of the first event of `type` in shot `key`, or null
export const evTime = (key, type) => { const e = ((EP[key] || {}).events || []).find((x) => x.type === type); return e ? wordT(key, e.at ?? 0) : null; };

// freeze frame: the 3D world holds still for FREEZE_D seconds from a 'freeze' event (voice keeps going)
export const FREEZE_D = 1.8;
export const FREEZES = KEYS.flatMap((k) => ((EP[k] || {}).events || []).filter((e) => e && e.type === 'freeze').map((e) => ({t: wordT(k, e.at ?? 0), text: String(e.text || '').slice(0, 44), key: k})));
export const freezeAt = (t) => FREEZES.find((f) => t >= f.t && t < f.t + FREEZE_D) || null;
export const holdT = (t) => { const f = freezeAt(t); return f ? f.t : t; };

// times of a global event type across the episode (for screen-space overlays)
export const eventTimes = (type) => KEYS.flatMap((k) => ((EP[k] || {}).events || []).filter((e) => e && e.type === type).map((e) => wordT(k, e.at ?? 0)));
