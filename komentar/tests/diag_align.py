"""Diagnose word recognition on a real episode recording with several decoder settings (run on the CI runner)."""
import sys, os, subprocess, json, time
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'pipeline'))
import align
from faster_whisper import WhisperModel
mp3 = sys.argv[1]
wav = '/tmp/diag.wav'; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', mp3, '-ac', '2', '-ar', '44100', '-c:a', 'pcm_s16le', wav], check=True)
script = ' '.join(l.split('|', 1)[1].strip() for l in open(os.path.join(os.path.dirname(mp3), 'SHOTS.txt')) if '|' in l)
a = align.load16k(wav); print('load16k:', a.dtype, a.shape, 'peak', float(abs(a).max()), 'dur', len(a) / 16000)
for name in ('small', 'medium'):
    m = WhisperModel(name, device='cpu', compute_type='int8')
    for label, kw in [('prompt+nocond', dict(condition_on_previous_text=False, initial_prompt=script[:800])), ('noprompt', dict()), ('noprompt+vad', dict(vad_filter=True))]:
        t0 = time.time(); segs, info = m.transcribe(a, language='id', word_timestamps=True, beam_size=5, **kw)
        words = [w.word for s in segs for w in (s.words or [])]
        print(f'{name:6s} {label:14s} words={len(words):4d} t={time.time()-t0:5.1f}s :: {" ".join(words)[:220]}')
