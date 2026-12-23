"""Voice-over "Warisan Nomor 17" Part 1: 3 tokoh, satu panggilan Gemini TTS per tokoh, lalu dipotong per kalimat & disusun.
Bayu = suara aktif voices.json (kloning OpenVoice); Raka dan Pengacara = suara Gemini lain. Output: out/warisan/"""
import json, os, subprocess
import numpy as np
from scipy.io import wavfile
from common import ROOT, log
import tts, clone_voice, align

SEG = [('bayu', 'Bapak ninggalin lima miliar buat kakak gue. Buat gue? Kaleng biskuit karatan.', 1),
 ('bayu', 'Nama gue Bayu. Tiga tahun gue ngerawat Bapak sendirian. Bang Raka? Pulang cuma pas Lebaran. Itu pun numpang makan.', 2),
 ('bayu', 'Hari itu, surat wasiat dibacain.', 3),
 ('pengacara', 'Untuk Raka, uang lima miliar rupiah.', 3),
 ('bayu', 'Bang Raka langsung sujud syukur. Lalu buka katalog mobil.', 3),
 ('pengacara', 'Untuk Bayu... kaleng ini.', 3),
 ('bayu', 'Satu ruangan diam. Terus Bang Raka ketawa.', 4),
 ('raka', 'Lumayan, Yu. Buat tempat rengginang.', 4),
 ('bayu', 'Gue cuma bisa ngepalin tangan. Tapi pengacara Bapak tiba-tiba bisik,', 5),
 ('pengacara', 'Jangan pernah jual isinya. Berapa pun harganya.', 5),
 ('bayu', 'Malam itu, gue buka kalengnya. Isinya cuma satu kunci tua. Ada angkanya. Tujuh belas. Padahal di rumah kami, nggak ada satu pun pintu yang dikunci pakai itu.', 6),
 ('bayu', 'Menurut kalian, ini kunci apa? Tulis tebakan kalian, sebelum Bang Raka tahu.', 6)]
CAST = {'bayu': ('Puck', 'Bacakan dengan hangat dan santai ala anak muda Jakarta, agak menahan emosi:'),
        'raka': ('Fenrir', 'Bacakan dengan sombong dan lantang, sambil tertawa mengejek:'),
        'pengacara': ('Charon', 'Bacakan dengan suara bapak-bapak yang berat, tenang, dan serius:')}
out = os.path.join(ROOT, 'out', 'warisan'); os.makedirs(out, exist_ok=True)
SR = 44100

def words(text): return [x for t in text.split() for x in (align.expand(t) or [])]

from faster_whisper import WhisperModel
clips = {}
for who, (voice, gaya) in CAST.items():
    d = os.path.join(out, who); os.makedirs(d, exist_ok=True)
    lines = [(i, s[1]) for i, s in enumerate(SEG) if s[0] == who]
    text = '\n\n'.join(t for _, t in lines)
    os.environ['TTS_VOICE'] = voice; tts.GAYA = gaya
    raw = tts.trim_to_script(tts.gemini(text, os.path.join(d, 'tts.wav')), text, d)
    if who == 'bayu': raw = clone_voice.clone(raw, os.path.join(d, 'klon.wav'))
    wav = os.path.join(out, f'{who}.wav')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-ac', '1', '-ar', str(SR), '-c:a', 'pcm_s16le', wav], check=True)
    x = wavfile.read(wav)[1].astype(np.float32) / 32768
    e = np.sqrt(np.convolve(x * x, np.ones(2205) / 2205, 'same')); x *= 0.11 / np.sqrt(np.mean(e[e > 0.02] ** 2))   # level tiap tokoh sama
    model = WhisperModel(os.environ.get('WHISPER_MODEL', 'medium'), device='cpu', compute_type='int8')
    segs, _ = model.transcribe(align.load16k(wav), language='id', word_timestamps=True, vad_filter=False, beam_size=5)
    rec = []
    for sg in segs:
        for w in sg.words or []:
            p = align.expand(w.word); k = (w.end - w.start) / max(1, len(p)); rec += [(q, w.start + j * k, w.start + (j + 1) * k) for j, q in enumerate(p)]
    log(who, 'terdengar:', ' '.join(r[0] for r in rec))
    T = align.fuzzy_align(words(text), rec); n = 0; spans = []
    for i, t in lines:
        k = len(words(t)); hit = [h for h in T[n:n + k] if h]; n += k
        if not hit: raise SystemExit(f'{who}: kalimat tidak ditemukan: {t}')
        spans.append([i, hit[0][0], hit[-1][1], T[n - k:n]])
    e = np.sqrt(np.convolve(x * x, np.ones(882) / 882, 'same'))
    cuts = [0.0]
    for a, b in zip(spans, spans[1:]):   # potong di titik paling sunyi di antara dua kalimat
        lo, hi = int((a[2] - .1) * SR), int((b[1] + .1) * SR); cuts.append((lo + int(np.argmin(e[lo:max(hi, lo + 1)]))) / SR)
    cuts.append(len(x) / SR)
    for (i, _, _, tw), c0, c1 in zip(spans, cuts, cuts[1:]):
        y = x[int(c0 * SR):int(c1 * SR)].copy(); loud = np.where(e[int(c0 * SR):int(c1 * SR)] > 0.012)[0]
        a = max(0, loud[0] - int(.04 * SR)); b = min(len(y), loud[-1] + int(.12 * SR)); y = y[a:b]
        f = min(441, len(y) // 4); y[:f] *= np.linspace(0, 1, f); y[-f:] *= np.linspace(1, 0, f)
        clips[i] = (y, [[round(h[0] - c0 - a / SR, 3), round(h[1] - c0 - a / SR, 3)] if h else None for h in tw])
mix, t, tim = [np.zeros(int(.1 * SR), np.float32)], .1, []
for i, (who, text, scene) in enumerate(SEG):
    y, tw = clips[i]; gap = .3 if i + 1 < len(SEG) and SEG[i + 1][2] == scene else .45
    tim.append({'who': who, 'scene': scene, 'text': text, 'start': round(t, 3), 'end': round(t + len(y) / SR, 3), 'words': [[round(h[0] + t, 3), round(h[1] + t, 3)] if h else None for h in tw]})
    mix += [y, np.zeros(int(gap * SR), np.float32)]; t += len(y) / SR + int(gap * SR) / SR
m = np.concatenate(mix); m *= min(1, .89 / np.abs(m).max())
wavfile.write(os.path.join(out, 'part1.wav'), SR, (m * 32767).astype(np.int16))
json.dump({'duration': len(m) / SR, 'segments': tim}, open(os.path.join(out, 'timing.json'), 'w'), indent=1, ensure_ascii=False)
log('selesai', round(len(m) / SR, 2), 'detik'); print(json.dumps(tim, ensure_ascii=False))
