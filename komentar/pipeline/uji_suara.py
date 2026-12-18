"""Sample of the cloned voice: Gemini TTS (fallback edge) of the first shots of the latest daily episode,
re-voiced with OpenVoice into the active voice of voice/voices.json. Output: out/uji_suara/*.mp3"""
import argparse, json, os, subprocess
from common import ROOT, log
import tts, clone_voice

ap = argparse.ArgumentParser(); ap.add_argument('--ep', type=int, default=0); a = ap.parse_args()
base_dir = os.path.join(ROOT, 'episodes_harian')
eps = sorted(d for d in os.listdir(base_dir) if d.startswith('ep') and os.path.exists(os.path.join(base_dir, d, 'episode.json')))
d = f'ep{a.ep:03d}' if a.ep else eps[-1]
ep = json.load(open(os.path.join(base_dir, d, 'episode.json')))
shots = [s for s in ep['shots'] if s.get('suara') != 'perempuan'][:3]
text = '\n\n'.join(s['text'] for s in shots)
out = os.path.join(ROOT, 'out', 'uji_suara'); os.makedirs(out, exist_ok=True)
try:
    raw = tts.gemini(text, os.path.join(out, '_tts.wav'), {'shots': shots})
except (SystemExit, Exception) as e:
    log('gemini gagal, pakai edge:', e); raw = tts.edge(text, os.path.join(out, '_tts.mp3'))
raw = tts.trim_to_script(raw, text, out)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-b:a', '160k', os.path.join(out, '1_tts_biasa.mp3')], check=True)
ref = clone_voice.reference()
if not ref: raise SystemExit('belum ada suara aktif di voice/voices.json')
wav = clone_voice.clone(raw, os.path.join(out, '2_suara_klon.wav'), ref)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-b:a', '160k', os.path.join(out, '2_suara_klon.mp3')], check=True)
for f in os.listdir(out):
    if not f.endswith('.mp3') or f.startswith('_'): os.remove(os.path.join(out, f))
log('sampel siap dari', d, os.listdir(out))
