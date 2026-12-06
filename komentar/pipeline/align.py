#!/usr/bin/env python3
"""Word-level alignment of the final narration to the script (faster-whisper word timestamps).
Rewrites PROJECT/src/timing.json so every shot starts/ends exactly on its first/last spoken word and
adds `wt` = [[start, end], ...] per script word (captions + word-synced events use it).
usage: python3 align.py VOICE.wav PROJECT_DIR      (falls back silently to the old timing if anything fails)"""
import difflib, json, os, re, sys

SAT = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas']
def terbilang(x):
    x = int(x)
    if x < 12: return SAT[x]
    if x < 20: return f'{SAT[x - 10]} belas'
    if x < 100: return f'{SAT[x // 10]} puluh' + (f' {terbilang(x % 10)}' if x % 10 else '')
    if x < 200: return 'seratus' + (f' {terbilang(x - 100)}' if x - 100 else '')
    if x < 1000: return f'{SAT[x // 100]} ratus' + (f' {terbilang(x % 100)}' if x % 100 else '')
    if x < 2000: return 'seribu' + (f' {terbilang(x - 1000)}' if x - 1000 else '')
    if x < 1_000_000: return f'{terbilang(x // 1000)} ribu' + (f' {terbilang(x % 1000)}' if x % 1000 else '')
    return f'{terbilang(x // 1_000_000)} juta' + (f' {terbilang(x % 1_000_000)}' if x % 1_000_000 else '')

def norm(w):
    w = w.lower().replace('-', ' ')
    w = re.sub(r'[^a-z0-9 ]', '', w)
    return w.strip()

def expand(tok):
    """one recognised token -> list of normalised words (digits spelled out)"""
    out = []
    for p in norm(tok.replace('.', '')).split():
        if p.isdigit(): out += terbilang(int(p)).split()
        elif p: out.append(p)
    return out

def load16k(path):
    """Mono float32 at 16 kHz from a WAV file (ffmpeg fallback for anything else)."""
    import numpy as np
    try:
        from scipy.io import wavfile
        from scipy.signal import resample_poly
        sr, x = wavfile.read(path)
        x = x.astype(np.float32)
        if x.ndim > 1: x = x.mean(axis=1)
        peak = {np.dtype('int16'): 32768.0, np.dtype('int32'): 2147483648.0}.get(np.dtype(wavfile.read(path, mmap=True)[1].dtype), 1.0)
        x = x / peak
        if sr != 16000:
            from math import gcd
            g = gcd(sr, 16000); x = resample_poly(x, 16000 // g, sr // g).astype(np.float32)
        return x
    except Exception:
        import subprocess
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
        return np.frombuffer(raw, np.float32).copy()


def fuzzy_align(script, rec):
    """Global alignment (Needleman-Wunsch) of script words to recognised words, with fuzzy word similarity,
    so 'nggak'/'gak', 'pules'/'pulas', split or merged words still anchor. Returns per-script-word (start, end) or None."""
    n, m = len(script), len(rec)
    sim = lambda a, b: 1.0 if a == b else difflib.SequenceMatcher(None, a, b).ratio()
    GAP = -0.45
    S = [[0.0] * (m + 1) for _ in range(n + 1)]; P = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(1, n + 1): S[i][0] = i * GAP; P[i][0] = 1
    for j in range(1, m + 1): S[0][j] = j * GAP; P[0][j] = 2
    for i in range(1, n + 1):
        a = script[i - 1]
        for j in range(1, m + 1):
            r = sim(a, rec[j - 1][0]); d = S[i - 1][j - 1] + (2 * r - 0.6 if r >= 0.6 else -0.8)
            u = S[i - 1][j] + GAP; l = S[i][j - 1] + GAP
            if d >= u and d >= l: S[i][j] = d; P[i][j] = 0
            elif u >= l: S[i][j] = u; P[i][j] = 1
            else: S[i][j] = l; P[i][j] = 2
    out = [None] * n; i, j = n, m
    while i > 0 and j > 0:
        if P[i][j] == 0:
            if sim(script[i - 1], rec[j - 1][0]) >= 0.6: out[i - 1] = (rec[j - 1][1], rec[j - 1][2])
            i -= 1; j -= 1
        elif P[i][j] == 1: i -= 1
        else: j -= 1
    return out


def main():
    voice, proj = sys.argv[1], sys.argv[2]
    tpath = os.path.join(proj, 'src', 'timing.json')
    T = json.load(open(tpath))
    try:
        from faster_whisper import WhisperModel
    except Exception as e:
        print('[align] faster-whisper tidak tersedia, pakai timing lama:', e); return
    model = WhisperModel(os.environ.get('WHISPER_MODEL', 'medium'), device='cpu', compute_type='int8')
    script = ' '.join(s['text'] for s in T['shots'])
    audio = load16k(voice)   # decode ourselves: newer PyAV dropped args faster-whisper passes to av.open
    segs, _ = model.transcribe(audio, language='id', word_timestamps=True, vad_filter=False, beam_size=5)   # no initial_prompt: with the script as a prompt whisper skipped/reordered (Ep 12: 11/127 words)
    rec = []   # (word, start, end)
    for sg in segs:
        for w in (sg.words or []):
            parts = expand(w.word)
            if not parts: continue
            d = (w.end - w.start) / len(parts)
            for i, p in enumerate(parts): rec.append((p, w.start + i * d, w.start + (i + 1) * d))
    # script tokens (per shot, by whitespace like the engine) -> normalised sub-words
    toks = []   # (shot index, token index, normalised word)
    for si, s in enumerate(T['shots']):
        for ti, tok in enumerate(s['text'].split()):
            ws = expand(tok) or ['_']
            for w in ws: toks.append((si, ti, w))
    if len(rec) < 0.5 * len(toks):
        print(f'[align] hasil pengenalan terlalu sedikit ({len(rec)} vs {len(toks)}), pakai timing lama'); return
    print('[align] whisper dengar:', ' '.join(r[0] for r in rec)[:600])
    times = fuzzy_align([t[2] for t in toks], rec)
    matched = sum(1 for x in times if x)
    print(f'[align] {matched}/{len(toks)} kata cocok (fuzzy)')
    if matched < 0.3 * len(toks):
        # recognition too different from the script (e.g. the recording reworded it): still far better than
        # guessing from pauses - spread the script over the words whisper actually heard, in order
        print('[align] kecocokan rendah, pakai sebaran berdasarkan kata yang terdengar')
        m = len(rec)
        times = [None] * len(toks)
        for i in range(len(toks)):
            j = min(m - 1, round(i * (m - 1) / max(1, len(toks) - 1)))
            times[i] = (rec[j][1], rec[j][2])
    # fill gaps by interpolating between known neighbours
    known = [i for i, x in enumerate(times) if x]
    for i in range(len(times)):
        if times[i]: continue
        lo = max([k for k in known if k < i], default=None); hi = min([k for k in known if k > i], default=None)
        a = times[lo][1] if lo is not None else (times[hi][0] - 0.3 * (hi - i) if hi is not None else 0)
        b = times[hi][0] if hi is not None else a + 0.3 * (i - (lo or 0))
        n_gap = (hi if hi is not None else i + 1) - (lo if lo is not None else i - 1) - 1
        pos = i - (lo if lo is not None else i - 1)
        st = a + (b - a) * (pos - 1) / max(1, n_gap); en = a + (b - a) * pos / max(1, n_gap)
        times[i] = (st, max(st + 0.05, en))
    # per script token: first sub-word start .. last sub-word end
    per = {}
    for (si, ti, _), tm in zip(toks, times):
        a, b = per.get((si, ti), (tm[0], tm[1])); per[(si, ti)] = (min(a, tm[0]), max(b, tm[1]))
    for si, s in enumerate(T['shots']):
        n = len(s['text'].split())
        wt = [list(map(lambda x: round(x, 3), per[(si, ti)])) for ti in range(n)]
        for i in range(1, n):   # keep monotonic
            if wt[i][0] < wt[i - 1][0]: wt[i][0] = wt[i - 1][0]
            if wt[i][1] < wt[i][0] + 0.04: wt[i][1] = wt[i][0] + 0.04
        s['wt'] = wt; s['start'] = wt[0][0]; s['end'] = wt[-1][1]; s['words'] = n
    for i in range(1, len(T['shots'])):   # no overlaps between shots
        p, c = T['shots'][i - 1], T['shots'][i]
        if c['start'] < p['end']: c['start'] = p['end'] + 0.01
    T['aligned'] = True
    json.dump(T, open(tpath, 'w'), indent=1, ensure_ascii=False)
    print('[align] timing.json diperbarui dari suara (kata per kata)')

if __name__ == '__main__':
    try: main()
    except Exception as e: print('[align] gagal, pakai timing lama:', e)
