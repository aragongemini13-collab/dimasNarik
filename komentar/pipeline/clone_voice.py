"""Free voice cloning with OpenVoice V2 (MIT) — ONNX build, runs on CPU in GitHub Actions.

The TTS voice (edge / gemini) reads the script in Indonesian, then OpenVoice's tone-colour converter re-voices that
recording into the timbre of a reference recording (voice/referensi.wav|mp3|m4a, 20-30 s of YOUR OWN voice or a voice
you have permission to use). Words and timing stay the same.

Model files are downloaded from Hugging Face at a pinned commit (reviewed: no network/exec in pipeline.py).
Usage: python3 clone_voice.py source.(mp3|wav) out.wav [--ref voice/referensi.mp3]
"""
import argparse, glob, os, subprocess, sys
import requests
from common import ROOT, cfg, log

REPO = 'moonbox-dev/OpenVoiceV2-ONNX'
REV = '1be2e319a10a88ff2d268eb1ec2977740df729f2'   # pinned commit, reviewed 2026-12-18
FILES = ['fp16/config.json', 'fp16/converter.onnx', 'fp16/pipeline.py', 'fp16/ref_encoder.onnx']
CACHE = os.path.join(os.path.expanduser('~'), '.cache', 'openvoice', REV)


def library():
    """voice/voices.json (master database suara), or {}"""
    import json
    f = os.path.join(ROOT, 'voice', 'voices.json')
    return json.load(open(f)) if os.path.exists(f) else {}


def active():
    """the active voice entry from voice/voices.json, or None"""
    db = library(); vid = os.environ.get('VOICE_ID_AKTIF') or db.get('aktif')
    return next((v for v in db.get('voices', []) if v.get('id') == vid), None) if vid else None


def reference():
    """the reference file of the active voice (voice/voices.json), else voice/referensi.*, or None"""
    if str(cfg('voice_clone', 'otomatis')).lower() in ('mati', 'off', 'false', 'tidak'):
        return None
    v = active()
    if v and v.get('referensi'):
        f = os.path.join(ROOT, 'voice', v['referensi'])
        if os.path.exists(f):
            return f
        log('referensi suara aktif tidak ditemukan:', f)
    for ext in ('wav', 'mp3', 'm4a', 'ogg', 'flac'):
        hits = glob.glob(os.path.join(ROOT, 'voice', f'referensi.{ext}'))
        if hits:
            return hits[0]
    return None


def model_dir():
    d = os.path.join(CACHE, 'fp16')
    for f in FILES:
        p = os.path.join(CACHE, f)
        if os.path.exists(p) and os.path.getsize(p) > 0:
            continue
        os.makedirs(os.path.dirname(p), exist_ok=True)
        url = f'https://huggingface.co/{REPO}/resolve/{REV}/{f}'
        log('unduh model OpenVoice:', f)
        with requests.get(url, stream=True, timeout=300) as r:
            r.raise_for_status()
            with open(p + '.part', 'wb') as fh:
                for chunk in r.iter_content(1 << 20):
                    fh.write(chunk)
        os.replace(p + '.part', p)
    return d


def to_wav(src, dst, sr=22050):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-ac', '1', '-ar', str(sr), dst], check=True)
    return dst


def clone(src, out_wav, ref=None):
    """re-voice src into the reference timbre; returns out_wav"""
    ref = ref or reference()
    if not ref:
        raise SystemExit('Tidak ada suara referensi (voice/referensi.wav/mp3/m4a)')
    d = model_dir()
    work = os.path.dirname(os.path.abspath(out_wav))
    s = to_wav(src, os.path.join(work, '_clone_src.wav'))
    # reference: trim to 30 s, mono 22.05 kHz
    r = os.path.join(work, '_clone_ref.wav')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', ref, '-t', '30', '-ac', '1', '-ar', '22050', r], check=True)
    env = {k: v for k, v in os.environ.items() if k in ('PATH', 'HOME', 'LANG', 'LC_ALL', 'PYTHONPATH', 'pythonLocation', 'LD_LIBRARY_PATH')}   # no secrets for third-party code
    subprocess.run([sys.executable, os.path.join(d, 'pipeline.py'), s, r, out_wav, '--dir', d, '--seed', '0'], check=True, env=env, timeout=1800)
    log('suara dikloning dengan OpenVoice:', os.path.relpath(ref, ROOT))
    return out_wav


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('source'); ap.add_argument('out'); ap.add_argument('--ref', default=None)
    a = ap.parse_args(); clone(a.source, a.out, a.ref)
