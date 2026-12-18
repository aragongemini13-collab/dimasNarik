"""Voice-over by TTS (fallback when no MP3 is uploaded to Drive).
providers: gemini (default: natural, expressive AI voice, free tier), edge (robotic, opt-in), elevenlabs (needs ELEVENLABS_API_KEY)."""
import base64, os, re, subprocess, requests, time, wave
from common import cfg, log, run

def script_text(ep):
    # one paragraph per shot -> natural pause between shots
    return '\n\n'.join(s['text'] for s in ep['shots'])

def edge(text, out_mp3, voice=None):
    voice = voice or os.environ.get('TTS_VOICE') or cfg('edge_voice', 'id-ID-ArdiNeural')
    run(['edge-tts', '--voice', voice, f"--rate={cfg('edge_rate', '+0%')}", '--text', text, '--write-media', out_mp3])
    return out_mp3

def _gemini_models(key):
    """newest TTS models first (old preview names get retired), flash before pro"""
    found = []
    try:
        r = requests.get('https://generativelanguage.googleapis.com/v1beta/models', params={'key': key, 'pageSize': 200}, timeout=60)
        found = [m['name'].split('/')[-1] for m in r.json().get('models', []) if 'tts' in m['name']]
    except Exception: pass
    ver = lambda m: tuple(int(x) for x in re.findall(r'\d+', m.split('-tts')[0])[:2])
    found.sort(key=lambda m: (ver(m), 'flash' in m, 'preview' not in m), reverse=True)
    env = [m for m in [os.environ.get('GEMINI_TTS_MODEL', '')] if m]
    return list(dict.fromkeys(env + found + ['gemini-2.5-flash-preview-tts']))

# short style directive (Gemini TTS reads long instructions aloud); trim_to_script() removes anything spoken before the script anyway
GAYA = 'Bacakan dengan santai dan ekspresif ala anak Jakarta, agak cepat tapi jelas:'

def gemini(text, out_wav, ep=None):
    key = os.environ['GEMINI_API_KEY']
    voice = os.environ.get('TTS_VOICE') or cfg('gemini_tts_voice', 'Puck')
    female = os.environ.get('TTS_VOICE_FEMALE') or cfg('gemini_tts_voice_female', 'Kore')
    shots = (ep or {}).get('shots') or []
    duo = any(s.get('suara') == 'perempuan' for s in shots)
    if duo:   # two voices: narrator + woman (multi-speaker), labels are not spoken
        body = '\n'.join(f"{'Wanita' if s.get('suara') == 'perempuan' else 'Narator'}: {s['text']}" for s in shots)
        speech = {'multiSpeakerVoiceConfig': {'speakerVoiceConfigs': [
            {'speaker': 'Narator', 'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': voice}}},
            {'speaker': 'Wanita', 'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': female}}}]}}
    else:
        body, speech = text, {'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': voice}}}
    last = None
    for attempt in range(2):
        for m in _gemini_models(key):
            r = requests.post(f'https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent', params={'key': key}, timeout=600,
                              json={'contents': [{'parts': [{'text': GAYA + '\n' + body}]}], 'generationConfig': {'responseModalities': ['AUDIO'], 'speechConfig': speech}})
            if r.status_code != 200: last = f'{m}: {r.status_code} {r.text[:200]}'; log('tts gagal', last); continue
            try:
                part = r.json()['candidates'][0]['content']['parts'][0]['inlineData']
                pcm = base64.b64decode(part['data']); mt = part.get('mimeType', '') or ''
                rate = int(re.search(r'rate=(\d+)', mt).group(1)) if 'rate=' in mt else 24000
            except Exception as e: last = f'{m}: {e}'; continue
            if len(pcm) < rate * 2 * len(text.split()) * 0.15: last = f'{m}: audio terlalu pendek'; log('tts gagal', last); continue
            with wave.open(out_wav, 'wb') as wf: wf.setnchannels(1); wf.setsampwidth(2); wf.setframerate(rate); wf.writeframes(pcm)
            log('gemini tts ok:', m, '(2 suara)' if duo else ''); return out_wav
        if attempt == 0 and last and ' 429 ' in f' {last} ': log('kuota per menit penuh, tunggu 65 detik'); time.sleep(65)
        else: break
    raise SystemExit(f'Gemini TTS gagal: {last}')

def elevenlabs(text, out_mp3):
    key = os.environ.get('ELEVENLABS_API_KEY'); vid = os.environ.get('ELEVENLABS_VOICE_ID') or cfg('elevenlabs_voice_id')
    if not key or not vid: raise SystemExit('ElevenLabs butuh secret ELEVENLABS_API_KEY dan ELEVENLABS_VOICE_ID')
    r = requests.post(f'https://api.elevenlabs.io/v1/text-to-speech/{vid}', headers={'xi-api-key': key, 'accept': 'audio/mpeg'}, json={'text': text, 'model_id': cfg('elevenlabs_model', 'eleven_multilingual_v2')}, timeout=600)
    if r.status_code != 200: raise SystemExit(f'ElevenLabs gagal: {r.status_code} {r.text[:300]}')
    open(out_mp3, 'wb').write(r.content); return out_mp3

def edge_two_voices(ep, out_dir):
    """edge-tts per shot: narrator voice, female voice for shots marked suara=perempuan; joined with short gaps"""
    male = os.environ.get('TTS_VOICE') or cfg('edge_voice', 'id-ID-ArdiNeural'); female = os.environ.get('TTS_VOICE_FEMALE') or cfg('edge_voice_female', 'id-ID-GadisNeural')
    parts = []
    for i, s in enumerate(ep['shots']):
        f = os.path.join(out_dir, f'seg{i:02d}.mp3'); edge(s['text'], f, female if s.get('suara') == 'perempuan' else male)
        w = f[:-4] + '.wav'; run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f, '-ar', '48000', '-ac', '1', w]); parts.append(w)
    gap = os.path.join(out_dir, 'gap.wav'); run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono', '-t', '0.45', gap])
    lst = os.path.join(out_dir, 'list.txt'); open(lst, 'w').write(''.join(f"file '{os.path.basename(p)}'\nfile 'gap.wav'\n" for p in parts))
    out = os.path.join(out_dir, 'tts.wav'); run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', 'list.txt', out], cwd=out_dir)
    return out

def _synth_raw(ep, out_dir, provider=None):
    provider = provider or os.environ.get('TTS_PROVIDER') or cfg('tts_provider', 'edge')
    text = script_text(ep); os.makedirs(out_dir, exist_ok=True)
    if provider == 'edge' and any(s.get('suara') == 'perempuan' for s in ep['shots']):
        try: return edge_two_voices(ep, out_dir)
        except (SystemExit, Exception) as e: log('TTS dua suara gagal, pakai satu suara:', e)
    # no robotic edge voice unless asked (config tts_fallback_edge / AB_TTS_FALLBACK_EDGE=true)
    order = [provider] + [p for p in (['elevenlabs'] if os.environ.get('ELEVENLABS_API_KEY') else []) + (['edge'] if cfg('tts_fallback_edge', False) in (True, 'true', '1') else []) if p != provider]
    for p in order:
        try:
            if p == 'edge': return edge(text, os.path.join(out_dir, 'tts.mp3'))
            if p == 'gemini': return gemini(text, os.path.join(out_dir, 'tts.wav'), ep)
            if p == 'elevenlabs': return elevenlabs(text, os.path.join(out_dir, 'tts.mp3'))
        except SystemExit as e: log(f'TTS {p} gagal: {e}; coba berikutnya')
        except Exception as e: log(f'TTS {p} error: {e}; coba berikutnya')
    raise SystemExit('Semua TTS gagal')


def synth(ep, out_dir, provider=None):
    """TTS, then (free) OpenVoice cloning into the active voice of voice/voices.json.
    Not for ElevenLabs, and not for two-voice episodes (the woman's lines would turn into the narrator's voice)."""
    raw = _synth_raw(ep, out_dir, provider)
    raw = trim_to_script(raw, script_text(ep), out_dir)
    import clone_voice
    duo = any(s.get('suara') == 'perempuan' for s in ep['shots'])
    p = provider or os.environ.get('TTS_PROVIDER') or cfg('tts_provider', 'edge')
    if duo: log('episode 2 suara: kloning dilewati'); return raw
    if p == 'elevenlabs' or not clone_voice.reference(): return raw
    try:
        return clone_voice.clone(raw, os.path.join(out_dir, 'tts_klon.wav'))
    except Exception as e: log(f'kloning suara gagal ({e}); pakai suara TTS biasa')
    except SystemExit as e: log(f'kloning suara dilewati ({e})')
    return raw


def trim_to_script(audio, text, out_dir):
    """Cut anything the TTS said before the first / after the last script word (e.g. the style instruction read aloud).
    Uses faster-whisper word timestamps (same model as align.py). Returns a trimmed WAV, or the input if nothing to cut."""
    try:
        from faster_whisper import WhisperModel
        import align
        model = WhisperModel(os.environ.get('WHISPER_MODEL', 'medium'), device='cpu', compute_type='int8')
        segs, _ = model.transcribe(align.load16k(audio), language='id', word_timestamps=True, vad_filter=False, beam_size=5)
        rec = []
        for sg in segs:
            for w in (sg.words or []):
                parts = align.expand(w.word)
                if parts: d = (w.end - w.start) / len(parts); rec += [(p, w.start + i * d, w.start + (i + 1) * d) for i, p in enumerate(parts)]
        words_ = [x for tok in text.split() for x in (align.expand(tok) or [])]
        times = align.fuzzy_align(words_, rec)
        hit = [t for t in times if t]
        if len(hit) < 0.6 * len(words_): log('trim: terlalu sedikit kata cocok, audio dibiarkan'); return audio
        first = next(t for t in times if t)[0]; last = hit[-1][1]
        total = rec[-1][2] if rec else last
        if first < 0.8 and total - last < 1.5: return audio
        start = max(0.0, first - 0.25); end = last + 0.6
        out = os.path.join(out_dir, 'tts_rapi.wav')
        run(['ffmpeg', '-v', 'error', '-y', '-i', audio, '-ss', f'{start:.2f}', '-to', f'{end:.2f}', '-ac', '1', out])
        log(f'trim: buang {start:.1f} detik di awal (bukan naskah), akhir di {end:.1f} detik')
        return out
    except Exception as e:
        log('trim dilewati:', e); return audio
