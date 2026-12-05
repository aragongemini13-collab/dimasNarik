#!/usr/bin/env python3
"""Arsip Bumi: synthesise BGM (by mood) + SFX (by tags/events) under the narration.
All sound is generated in code (no samples, no licences).
usage: python3 pipeline/audio.py <project_dir>
needs: <project>/src/timing.json, <project>/src/episode.json, <project>/voice_only.wav (48 kHz)
writes: <project>/voiceover.wav (final mix) + <project>/audio/{voice,bgm,sfx}.wav
"""
import json, os, sys, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile

SR = 48000
P = sys.argv[1] if len(sys.argv) > 1 else '.'
T = json.load(open(os.path.join(P, 'src/timing.json')))
EPI = json.load(open(os.path.join(P, 'src/episode.json')))
S = {s['key']: s for s in T['shots']}
KEYS = [s['key'] for s in T['shots']]
CFG = {s.get('key'): s for s in EPI.get('shots', [])}
rng = np.random.default_rng(int(EPI.get('ep', 1)) * 7919 + 13)
sr_, voice = wavfile.read(os.path.join(P, 'voice_only.wav'))
voice = voice.astype(np.float64) / (32768.0 if voice.dtype == np.int16 else 1.0)
if voice.ndim > 1: voice = voice.mean(axis=1)
assert sr_ == SR, 'voice_only.wav must be 48 kHz'
DUR = max(T['duration'], len(voice) / SR) + 1.5
N = int(DUR * SR); voice = np.pad(voice, (0, max(0, N - len(voice))))[:N]; t = np.arange(N) / SR

def w(k, i):
    s = S[k]; return s['start'] + (s['end'] - s['start']) * float(i) / max(1, s['words'])
def span(k):
    i = KEYS.index(k); a = 0 if i == 0 else (S[KEYS[i - 1]]['end'] + S[k]['start']) / 2
    b = DUR if i + 1 == len(KEYS) else (S[k]['end'] + S[KEYS[i + 1]]['start']) / 2
    return a, b
# ---------------------------------------------------------------- dsp helpers
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos'), x)
def env(n, a, d): tt = np.arange(n) / SR; return np.minimum(1, tt / max(a, 1e-4)) * np.exp(-tt / max(d, 1e-4))
def place(buf, sig, at, gain=1.0):
    i = int(at * SR)
    if i >= len(buf) or len(sig) == 0: return
    if i < 0: sig = sig[-i:]; i = 0
    n = min(len(sig), len(buf) - i); buf[i:i + n] += sig[:n] * gain
def noise(sec): return rng.standard_normal(max(1, int(sec * SR)))
def note(m): return 440.0 * 2 ** ((m - 69) / 12)
def saw(f, sec, det=0.006):
    tt = np.arange(int(sec * SR)) / SR; o = 0
    for d in (-det, 0, det): o = o + 2 * ((tt * f * (1 + d)) % 1) - 1
    return o / 3
def fades(n, a=0.5, b=0.5): tt = np.arange(n) / SR; return np.minimum(1, tt / a) * np.minimum(1, (n / SR - tt) / b)
def reverb(x, sec=2.2, mix=0.3):
    n = int(sec * SR); ir = rng.standard_normal(n) * np.exp(-np.arange(n) / SR * 3.2 / sec); ir = lp(ir, 5000)
    wet = fftconvolve(x, ir)[:len(x)]; wet /= (np.max(np.abs(wet)) + 1e-9); wet *= np.max(np.abs(x)) + 1e-9
    return x * (1 - mix) + wet * mix
# ---------------------------------------------------------------- instruments
def bell(f, sec=2.5): n = int(sec * SR); tt = np.arange(n) / SR; return (np.sin(2 * np.pi * f * tt) + 0.4 * np.sin(2 * np.pi * f * 2.76 * tt) * np.exp(-tt * 3)) * env(n, 0.005, 0.9)
def musicbox(f, sec=1.6): n = int(sec * SR); tt = np.arange(n) / SR; return (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(6 * np.pi * f * tt) * np.exp(-tt * 8)) * env(n, 0.002, 0.5)
def tom(f0=90, sec=0.6): n = int(sec * SR); tt = np.arange(n) / SR; return np.sin(2 * np.pi * (f0 * tt - 20 * tt * tt)) * np.exp(-tt * 7) + lp(rng.standard_normal(n), 2500) * np.exp(-tt * 60) * 0.4
def pluck(f, sec=0.35): n = int(sec * SR); tt = np.arange(n) / SR; return lp(saw(f, sec, 0.002)[:n], 1800) * np.exp(-tt * 9)
def piano(f, sec=2.6): n = int(sec * SR); tt = np.arange(n) / SR; return (np.sin(2 * np.pi * f * tt) + 0.5 * np.sin(4 * np.pi * f * tt) * np.exp(-tt * 2) + 0.25 * np.sin(6 * np.pi * f * tt) * np.exp(-tt * 4)) * env(n, 0.004, 0.8)
bgm = np.zeros(N); sfx = np.zeros(N)
def pad(chord, a, b, gain, cut=1300):
    if b - a <= 0.05: return
    x = sum(saw(note(m), b - a) for m in chord) / len(chord); x = lp(x, cut)
    place(bgm, x * fades(len(x), 0.8, 0.8), a, gain)
# mood recipes: progression (midi chords), pulse, melody notes
CH = {'C': [48, 55, 60, 64], 'Am': [45, 52, 57, 60], 'F': [41, 53, 57, 60], 'G': [43, 50, 55, 59], 'Dm': [50, 53, 57, 62], 'Em': [40, 47, 52, 55], 'Bb': [46, 50, 53, 58], 'Cm': [48, 51, 55, 60], 'Fm': [41, 48, 53, 56], 'Ab': [44, 51, 56, 60], 'Eb': [51, 55, 58, 63], 'Gm': [43, 50, 55, 58]}
MOODS = {
    'tenang': dict(prog=['C', 'Am', 'F', 'G'], cut=1200, pulse='pluck_slow', mel=[72, 76, 79, 76], drone=False),
    'misteri': dict(prog=['Dm', 'Bb', 'Gm', 'Am'], cut=900, pulse='bells', mel=[86, 89, 84, 88], drone=True),
    'tegang': dict(prog=['Em', 'Cm', 'Em', 'Bb'], cut=1000, pulse='ostinato', mel=None, drone=True),
    'bencana': dict(prog=['Cm', 'Ab', 'Fm', 'Cm'], cut=700, pulse='taiko', mel=None, drone=True),
    'sedih': dict(prog=['Am', 'F', 'Dm', 'Em'], cut=900, pulse='piano_slow', mel=[69, 67, 65, 64], drone=False),
    'harapan': dict(prog=['F', 'C', 'G', 'Am'], cut=1500, pulse='piano', mel=[72, 74, 76, 79], drone=False),
    'kagum': dict(prog=['C', 'G', 'Am', 'F'], cut=1600, pulse='bells', mel=[84, 88, 91, 88], drone=False),
    'hangat': dict(prog=['C', 'F', 'Am', 'G'], cut=1300, pulse='musicbox', mel=[76, 72, 74, 71, 72, 69, 71, 67], drone=False),
    'lucu': dict(prog=['C', 'G', 'F', 'G'], cut=1500, pulse='bouncy', mel=[72, 76, 79, 76, 74, 77, 79, 74], drone=False),
    'canggung': dict(prog=['Dm', 'G', 'Dm', 'G'], cut=1100, pulse='bouncy_slow', mel=[74, 72, 71, 69], drone=False),
}
segs = []
for k in KEYS:
    m = (CFG.get(k) or {}).get('mood') or 'lucu'
    if m not in MOODS: m = 'lucu'
    a, b = span(k)
    if segs and segs[-1][0] == m: segs[-1][2] = b
    else: segs.append([m, a, b])
for si, (m, a, b) in enumerate(segs):
    R = MOODS[m]; step = 2.0; k = 0; x = a
    while x < b - 0.2:
        pad(CH[R['prog'][k % len(R['prog'])]], x, min(b + 0.4, x + step + 0.6), 0.13, R['cut']); k += 1; x += step
    if R['drone']: d = lp(saw(note(28 if m != 'misteri' else 26), b - a + 0.6), 220); place(bgm, d * fades(len(d), 0.8, 0.8), a, 0.32)
    p = R['pulse']; mel = R['mel']
    if p == 'pluck_slow':
        for i, x in enumerate(np.arange(a, b - 0.2, 0.5)): place(bgm, pluck(note([60, 64, 67, 72][i % 4])), x, 0.07)
    if p == 'ostinato':
        for i, x in enumerate(np.arange(a, b - 0.1, 0.25)): place(bgm, pluck(note([40, 40, 47, 40, 43, 40, 47, 45][i % 8]) * 2), x, 0.16)
        for x in np.arange(a, b - 0.1, 1.0): place(bgm, tom(60), x, 0.08)
    if p == 'taiko':
        for i, x in enumerate(np.arange(a, b - 0.1, 0.5)): place(bgm, tom(55 if i % 2 == 0 else 80), x, 0.15)
        r = saw(note(36), 1.6); place(bgm, lp(r, 600) * np.linspace(0, 1, len(r)), max(0, a - 1.2), 0.1)
    if p in ('bouncy', 'bouncy_slow'):
        st = 0.25 if p == 'bouncy' else 0.42
        for i, x in enumerate(np.arange(a, b - 0.1, st)):
            place(bgm, pluck(note([36, 43, 48, 43][i % 4]) * 1, 0.25), x, 0.2 if i % 2 == 0 else 0.0)   # oom-pah bass
            if i % 2 == 1: place(bgm, pluck(note(CH[R['prog'][(i // 8) % 4]][2] + 12), 0.18), x, 0.08)
        for i, x in enumerate(np.arange(a + 0.1, b - 0.3, st * 2)): place(bgm, musicbox(note(mel[i % len(mel)]), 0.6), x, 0.05)
    if p in ('bells', 'musicbox', 'piano', 'piano_slow') and mel:
        dt = {'bells': 0.6, 'musicbox': 0.48, 'piano': 0.7, 'piano_slow': 1.1}[p]
        f = {'bells': lambda n: bell(note(n), 2.0), 'musicbox': lambda n: musicbox(note(n)), 'piano': lambda n: piano(note(n)), 'piano_slow': lambda n: piano(note(n), 3.2)}[p]
        g = {'bells': 0.05, 'musicbox': 0.08, 'piano': 0.08, 'piano_slow': 0.09}[p]
        for i, x in enumerate(np.arange(a + 0.2, b - 0.3, dt)): place(bgm, f(mel[i % len(mel)]), x, g)
bgm = reverb(bgm, 2.6, 0.3)
# ---------------------------------------------------------------- SFX library
def amb(kind, a, b, gain):
    if b - a <= 0.1: return
    n = int((b - a) * SR); tt = np.arange(n) / SR; f = fades(n, 0.6, 0.6)
    if kind == 'laut': x = (lp(noise(b - a), 900) + 0.4 * bp(noise(b - a), 1500, 5000)) * (0.55 + 0.45 * np.sin(2 * np.pi * tt / 5.5) ** 2)
    elif kind in ('angin', 'salju'): x = bp(noise(b - a), 200, 1400 if kind == 'angin' else 900) * (0.6 + 0.4 * np.sin(2 * np.pi * tt / 3.7) ** 2)
    elif kind == 'hujan': x = hp(noise(b - a), 1800) * 0.7 + bp(noise(b - a), 400, 1500) * 0.4
    elif kind == 'gemuruh': x = lp(noise(b - a), 120, 4) * 3
    elif kind == 'air_deras': x = bp(noise(b - a), 300, 3000) * 1.2
    elif kind in ('mesin', 'pesawat'): x = lp(noise(b - a), 700) * 1.2 + bp(noise(b - a), 1500, 4000) * 0.25 + 0.15 * np.sin(2 * np.pi * (180 if kind == 'pesawat' else 90) * tt)
    elif kind == 'keramaian': x = np.zeros(n); [place(x, bp(noise(0.3), 300, 900) * env(int(0.3 * SR), 0.05, 0.12), rng.random() * (b - a), 1) for _ in range(int((b - a) * 10))]
    elif kind == 'jangkrik':
        x = np.zeros(n)
        for y in np.arange(0, b - a, 0.11):
            if rng.random() < 0.55: m = int(0.05 * SR); u = np.arange(m) / SR; place(x, np.sin(2 * np.pi * (4200 + rng.random() * 600) * u) * np.sin(np.pi * u / 0.05) * (0.5 + 0.5 * np.sin(2 * np.pi * 60 * u)), y, 0.6)
    elif kind == 'burung':
        x = np.zeros(n)
        for y in np.arange(0.3, b - a, 0.9):
            m = int(0.18 * SR); u = np.arange(m) / SR; f0 = 2600 + rng.random() * 1400; place(x, np.sin(2 * np.pi * np.cumsum(f0 + 900 * np.sin(u * 60)) / SR) * np.sin(np.pi * u / 0.18), y + rng.random() * 0.3, 0.5)
    elif kind == 'api': x = np.zeros(n); [place(x, bp(noise(0.03), 1200, 3800) * np.exp(-np.arange(int(0.03 * SR)) / SR * 120), rng.random() * (b - a), rng.random()) for _ in range(int((b - a) * 24))]; x += lp(noise(b - a), 300) * 0.6
    elif kind == 'langkah': x = np.zeros(n); [place(x, lp(bp(noise(0.05), 300, 900), 1200) * np.exp(-np.arange(int(0.05 * SR)) / SR * 80) * 2.5, y, 1) for y in np.arange(0, b - a, 0.28)]
    elif kind == 'kereta_kuda': x = np.zeros(n); [place(x, bp(noise(0.04), 600, 2200) * np.exp(-np.arange(int(0.04 * SR)) / SR * 90) * 2, y + d, 1) for y in np.arange(0, b - a, 0.6) for d in (0, 0.12, 0.3, 0.42)]
    elif kind == 'mesin_ketik': x = np.zeros(n); [place(x, bp(noise(0.02), 2000, 5000) * np.exp(-np.arange(int(0.02 * SR)) / SR * 200) * 2, y, 1) for y in np.cumsum(0.08 + rng.random(int((b - a) * 10)) * 0.12) if y < b - a]
    elif kind == 'kapal': x = lp(noise(b - a), 200) * 0.8; h = np.sin(2 * np.pi * 110 * np.arange(int(1.6 * SR)) / SR) * fades(int(1.6 * SR), 0.1, 0.4); place(x, h, 0.4, 0.6)
    else: return
    place(sfx, x * f, a, gain)
def boom(at, gain, sec=4.0, f0=55):
    n = int(sec * SR); tt = np.arange(n) / SR
    x = np.sin(2 * np.pi * (f0 * tt - f0 * 0.35 * tt * tt / sec)) * np.exp(-tt * 1.3) + lp(rng.standard_normal(n), 1200) * np.exp(-tt * 1.6) * 0.9 + hp(rng.standard_normal(n), 2000) * np.exp(-tt * 18) * 0.5
    place(sfx, reverb(x, 3.0, 0.35), at, gain)
def whoosh(at, gain, sec=1.2, lo=300, hi=2500): n = int(sec * SR); tt = np.arange(n) / SR; place(sfx, bp(rng.standard_normal(n), lo, hi) * np.sin(np.pi * tt / sec) ** 2, at, gain)
def thunder(at, gain): n = int(3.5 * SR); tt = np.arange(n) / SR; place(sfx, reverb(lp(rng.standard_normal(n), 300, 4) * 3 * np.exp(-tt * 1.1) + hp(rng.standard_normal(n), 1500) * np.exp(-tt * 14) * 0.6, 2.5, 0.35), at, gain)
def pop(at, gain=0.09, f=700): n = int(0.25 * SR); tt = np.arange(n) / SR; place(sfx, np.sin(2 * np.pi * f * (1 + 0.5 * np.exp(-tt * 30)) * tt) * np.exp(-tt * 14), at, gain)
def spool(at, gain, up=False, sec=1.4): n = int(sec * SR); tt = np.arange(n) / SR; k = tt / sec; f = (300 + 2200 * k) if up else (2400 - 2100 * k); place(sfx, np.sin(2 * np.pi * np.cumsum(f) / SR) * (np.sin(np.pi * k) if up else (1 - k)), at, gain)
def beep(a, b, gain):
    for x in np.arange(a, b, 0.5): n = int(0.22 * SR); tt = np.arange(n) / SR; place(sfx, np.sign(np.sin(2 * np.pi * 980 * tt)) * 0.5 * np.minimum(1, (0.22 - tt) / 0.02), x, gain)
def cheer(at, gain): n = int(2.2 * SR); place(sfx, bp(rng.standard_normal(n), 400, 2500) * env(n, 0.2, 0.9), at, gain)
def siren(a, b, gain): n = int((b - a) * SR); tt = np.arange(n) / SR; f = 700 + 300 * np.sin(2 * np.pi * tt / 1.6); place(sfx, np.sin(2 * np.pi * np.cumsum(f) / SR) * fades(n), a, gain)
def boing(at, gain=0.09):
    n = int(0.6 * SR); tt = np.arange(n) / SR; f = 180 + 140 * np.sin(2 * np.pi * 9 * tt) * np.exp(-tt * 4) + 120 * tt
    place(sfx, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 4.5), at, gain)
def rimshot(at, gain=0.14):
    place(sfx, tom(140, 0.25), at, gain * 0.8); place(sfx, tom(110, 0.25), at + 0.16, gain * 0.8)
    n = int(1.1 * SR); tt = np.arange(n) / SR; place(sfx, hp(rng.standard_normal(n), 5000) * np.exp(-tt * 3.5) * 0.7 + bp(rng.standard_normal(n), 180, 400) * np.exp(-tt * 40), at + 0.36, gain)
def ding(at, gain=0.07, f=1320): place(sfx, bell(f, 1.2), at, gain); place(sfx, bell(f * 0.8, 1.2), at + 0.22, gain * 0.8)
def thud(at, gain=0.16): place(sfx, tom(70, 0.5), at, gain)
def sting(at, gain=0.09):
    for m in (55, 61, 67): place(sfx, lp(saw(note(m), 0.7), 2500) * env(int(0.7 * SR), 0.005, 0.25), at, gain / 2)
def horn(at, gain=0.05): n = int(0.45 * SR); tt = np.arange(n) / SR; place(sfx, lp(np.sign(np.sin(2 * np.pi * 420 * tt)) + np.sign(np.sin(2 * np.pi * 530 * tt)), 2200) * fades(n, 0.01, 0.05), at, gain)
def scratch(at, gain=0.12):   # vinyl record scratch for freeze frames
    n = int(0.55 * SR); tt = np.arange(n) / SR; f = 900 + 1600 * np.abs(np.sin(2 * np.pi * 3.2 * tt))
    place(sfx, bp(rng.standard_normal(n), 400, 4000) * np.abs(np.sin(2 * np.pi * np.cumsum(f) / SR * 0.02)) * np.exp(-tt * 3), at, gain)
def sparkle(at, gain=0.05): [place(sfx, bell(note(m), 0.6), at + i * 0.06, gain) for i, m in enumerate((84, 88, 91, 96))]
def cring(at, gain=0.06): [place(sfx, bell(f, 0.7), at + d, gain) for f, d in ((2093, 0), (2637, 0.05), (3136, 0.11))]
def tuing(at, gain=0.07): n = int(0.7 * SR); tt = np.arange(n) / SR; place(sfx, np.sin(2 * np.pi * np.cumsum(900 - 700 * tt / 0.7) / SR) * np.exp(-tt * 3), at, gain)
def grr(at, gain=0.08): n = int(0.6 * SR); tt = np.arange(n) / SR; place(sfx, lp(np.sign(np.sin(2 * np.pi * 70 * tt)) * (0.6 + 0.4 * np.sin(2 * np.pi * 18 * tt)), 600) * fades(n, 0.02, 0.2), at, gain)
def siren(at, gain=0.06, sec=2.4):   # two-tone police siren
    n = int(sec * SR); tt = np.arange(n) / SR; f = np.where((tt * 1.6) % 1 < 0.5, 760, 960)
    place(sfx, np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.5 * fades(n, 0.05, 0.3), at, gain)
def peluit(at, gain=0.07):   # police whistle trill
    n = int(0.6 * SR); tt = np.arange(n) / SR; place(sfx, np.sin(2 * np.pi * (2800 + 120 * np.sin(2 * np.pi * 28 * tt)) * tt) * fades(n, 0.01, 0.12), at, gain)
def motor(at, gain=0.06, sec=1.6): n = int(sec * SR); tt = np.arange(n) / SR; f = 60 + 40 * np.sin(np.pi * tt / sec); place(sfx, lp(np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)), 900) * np.sin(np.pi * tt / sec) ** 2, at, gain)
AMB_GAIN = {'laut': 0.04, 'angin': 0.045, 'salju': 0.035, 'hujan': 0.04, 'gemuruh': 0.05, 'air_deras': 0.035, 'mesin': 0.04, 'pesawat': 0.045, 'keramaian': 0.025, 'jangkrik': 0.03, 'burung': 0.03, 'api': 0.05, 'langkah': 0.06, 'kereta_kuda': 0.05, 'mesin_ketik': 0.05, 'kapal': 0.04}
for k in KEYS:
    c = CFG.get(k) or {}; a, b = span(k)
    for tag in (c.get('sfx') or [])[:4]:
        if tag in AMB_GAIN: amb(tag, a, b, AMB_GAIN[tag])
        elif tag == 'petir': thunder(a + 0.8, 0.12)
        elif tag == 'ledakan': boom(a + 0.4, 0.12)
        elif tag == 'alarm': beep(a + 0.3, b, 0.018)
        elif tag == 'lonceng': place(sfx, bell(note(79), 3), a + 0.3, 0.06)
        elif tag == 'sirene': siren(a, b, 0.03)
        elif tag == 'boing': boing(a + 0.4)
        elif tag == 'tepuk': rimshot(max(a, S[k]['end'] - 0.2))
        elif tag == 'ding': ding(a + 0.3)
        elif tag == 'whoosh': whoosh(a, 0.07, 0.5, 600, 4000)
        elif tag == 'klakson': horn(a + 0.5); horn(a + 1.1)
        elif tag == 'motor': motor(a + 0.3)
        elif tag == 'krik': amb('jangkrik', a, b, 0.04)
        elif tag == 'tawa': cheer(a + 0.4, 0.03)
    for e in (c.get('events') or [])[:8]:
        et = w(k, e.get('at', 0) or 0); ty = e.get('type')
        if ty in ('gempa', 'guncang', 'longsor'): amb('gemuruh', et - 0.2, et + 2.8, 0.07); boom(et, 0.12, 3.0, 40)
        elif ty in ('meletus', 'ledakan', 'meletus_jauh'): boom(et, 0.16 if ty != 'meletus_jauh' else 0.08)
        elif ty == 'jatuh': whoosh(et, 0.06, 0.35, 600, 3000); thud(et + 0.3); boing(et + 0.45, 0.07)
        elif ty == 'kaget': sting(et); boing(et, 0.06)
        elif ty == 'zoom': whoosh(et - 0.1, 0.08, 0.3, 800, 5000); place(sfx, tom(55, 0.7), et + 0.15, 0.14)
        elif ty == 'krik': amb('jangkrik', et, min(b + 0.5, et + 2.4), 0.06)
        elif ty == 'boing': boing(et)
        elif ty == 'tepuk': rimshot(et)
        elif ty == 'sirene': siren(et)
        elif ty == 'tilang': peluit(et); pop(et + 0.5, 0.05, 400)
        elif ty == 'tertangkap': sting(et)
        elif ty == 'freeze': scratch(et)
        elif ty == 'cinta': sparkle(et)
        elif ty == 'uang': cring(et)
        elif ty == 'ide': ding(et, 0.06, 1568)
        elif ty == 'marah': grr(et)
        elif ty == 'melongo': tuing(et)
        elif ty == 'bingung': pop(et, 0.05, 520); pop(et + 0.12, 0.05, 620)
        elif ty == 'ngakak': cheer(et, 0.03)
        elif ty in ('malu', 'keringat'): pop(et, 0.06, 900)
        elif ty == 'nomor_naik': ding(et, 0.06, 1046)
        elif ty == 'loket_tutup': thud(et, 0.12)
        elif ty == 'motor_lewat': motor(et, 0.07)
        elif ty == 'mati_lampu': place(sfx, bp(noise(0.06), 800, 2500) * np.exp(-np.arange(int(0.06 * SR)) / SR * 60), et, 0.1)
        elif ty == 'jam_cepat': [pop(et + i * 0.12, 0.03, 1500) for i in range(10)]
        elif ty == 'awan_panas': amb('gemuruh', et, et + 4, 0.06)
        elif ty == 'petir': thunder(et, 0.12)
        elif ty in ('gelombang', 'banjir'): whoosh(et, 0.12, 2.2, 120, 900); amb('air_deras', et + 0.5, min(b, et + 4), 0.04)
        elif ty == 'surut': whoosh(et, 0.1, 2.2, 150, 1200)
        elif ty == 'mesin_mati': [spool(et + d, 0.04) for d in (0, 0.5, 1.0, 1.4)]
        elif ty == 'mendarat': place(sfx, tom(60, 0.8), et, 0.2)
        elif ty == 'sorak': cheer(et, 0.05)
        elif ty in ('pin', 'hitung', 'panel', 'tahun'): pop(et, 0.08, 620 + 40 * (len(k) % 5))
        elif ty in ('kilat',): whoosh(et, 0.06, 0.6, 1500, 6000)
        elif ty == 'lampu_mati': place(sfx, bp(noise(0.06), 800, 2500) * np.exp(-np.arange(int(0.06 * SR)) / SR * 60), et, 0.1)
        elif ty == 'alarm': beep(et, min(b, et + 3), 0.018)
        elif ty in ('api',): amb('api', et, b, 0.05)
        elif ty == 'sirene': siren(et, b, 0.03)
        elif ty in ('badai_pasir', 'badai_salju'): amb('angin', et, b, 0.06)
        elif ty == 'asap': pass
        elif ty == 'cahaya_aneh': [place(sfx, hp(bp(noise(0.03), 3000, 6000), 3000) * np.exp(-np.arange(int(0.03 * SR)) / SR * 120), et + rng.random() * (b - et), 0.05 * rng.random()) for _ in range(60)]
# ---------------------------------------------------------------- mix with automatic balance
def norm_rms(x, db): m = np.sqrt(np.mean(x[np.abs(x) > 1e-4] ** 2)) + 1e-9; return x * (10 ** (db / 20) / m)
voice = norm_rms(voice, -18.5)
venv = lp(np.abs(voice), 6) * 3
duck = 1 - 0.55 * np.clip(venv / (np.max(venv) * 0.25 + 1e-9), 0, 1)
bgm = norm_rms(bgm, -28.5) * duck
sfx = sfx * duck ** 0.9 * 0.9
gainmap = np.ones(N)
def ratio(k, back):
    a, b = int(S[k]['start'] * SR), int(S[k]['end'] * SR)
    vv = voice[a:b]; bb = back[a:b]
    return 10 * np.log10((np.mean(vv ** 2) + 1e-12) / (np.mean(bb ** 2) + 1e-12))
for it in range(6):
    back = (bgm + sfx) * gainmap; bad = False
    for k in KEYS:
        r = ratio(k, back)
        if r < 5.0:
            a, b = span(k); g = 10 ** ((r - 5.5) / 20); gainmap[int(a * SR):int(b * SR)] *= g; bad = True
    if not bad: break
gainmap = lp(gainmap, 3)
bgm *= gainmap; sfx *= gainmap
mix = voice + bgm + sfx
fade_out = np.clip((DUR - t) / 1.2, 0, 1); mix *= fade_out
mix = np.tanh(mix * 1.15) / np.tanh(1.15)
pk = np.max(np.abs(mix)); mix *= min(1.0, 0.93 / pk)
os.makedirs(os.path.join(P, 'audio'), exist_ok=True)
w16 = lambda x: (np.clip(x, -1, 1) * 32767).astype(np.int16)
wavfile.write(os.path.join(P, 'voiceover.wav'), SR, w16(mix))
wavfile.write(os.path.join(P, 'audio/voice.wav'), SR, w16(voice))
wavfile.write(os.path.join(P, 'audio/bgm.wav'), SR, w16(bgm * fade_out))
wavfile.write(os.path.join(P, 'audio/sfx.wav'), SR, w16(sfx * fade_out))
back = bgm + sfx
print('mix:', round(DUR, 2), 's |', ' '.join(f"{k}:{ratio(k, back):.1f}dB" for k in KEYS))
