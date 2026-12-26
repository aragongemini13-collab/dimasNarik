#!/usr/bin/env python3
"""Serial harian Dimas Narik versi 3D. Membaca Sheet Checklist_Episode (sama seperti pipeline lama), menulis naskah 3D,
lalu menyiapkan video (suara dari Drive / TTS). Jalankan dengan env SERIES=harian.
Mode (PIPELINE_MODE): auto  = suara epN sudah ada di Drive -> video; belum -> buat naskah + dubbing_epN.txt di Drive, tunggu suara
                      script = naskah saja | render = video dari suara di Drive | full = naskah (kalau belum) + TTS -> video"""
import json, os, re, sys, time
os.environ['SERIES'] = 'harian'
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import cfg, log, ep_path, set_status, load_index, safe_name, gh_output
import gemini, drive, serial
from serial import g, _num, rupiah, COL
from prompts import compose_harian
import rencana
from validate import clean_episode, words

SUARA = (os.environ.get('IN_SUARA') or '').strip().lower()
MODE = {'tts': 'full', 'upload_mp3': 'auto', 'otomatis': 'otomatis'}.get(SUARA) or (os.environ.get('PIPELINE_MODE') or 'auto').strip().lower()
WANT = (os.environ.get('TARGET_EPISODE') or '').strip()
if os.environ.get('GITHUB_EVENT_NAME') == 'push' and not WANT:   # MP3 uploaded to komentar/episodes_harian/epNNN/
    from common import EPDIR
    ix0 = load_index()['episodes']
    for k in sorted(ix0, key=int):
        dd = ep_path(int(k))
        if ix0[k].get('status') == 'menunggu_suara' and os.path.isdir(dd) and any(re.search(r'\.(mp3|wav|m4a)$', f, re.I) and not f.lower().startswith(('tts', 'voiceover')) for f in os.listdir(dd)):
            WANT = k; MODE = 'render'; break
    if not WANT: print('[dimas-narik] push tanpa MP3 episode yang menunggu suara'); sys.exit(0)
AUDIO_DIR = (os.environ.get('DRIVE_AUDIO_FOLDER_ID') or os.environ.get('DRIVE_FOLDER_ID') or '').strip()
AUDIO_RE = re.compile(r'\.(wav|mp3|m4a|ogg|flac|aac)$', re.I)

def sw(rng, vals):
    try: serial.write(rng, vals)
    except Exception as e: log('Tulis Sheet gagal', rng, e)

def stop(msg, **out):
    log(msg); gh_output(ready='false', **out); sys.exit(0)

rows = serial.rows()
if not rows: stop('Sheet kosong / tidak terbaca')
today = time.strftime('%Y-%m-%d', time.gmtime(time.time() + 7 * 3600))
if not WANT and os.environ.get('AUTO_ISI_SHEET', '1') != '0':   # keep ~5 upcoming episodes in the Sheet -> the daily schedule never runs dry
    add = serial.plan_rows(rows, today)
    if add:
        try:
            serial.append(add); rows = rows + add
            log(f'Sheet: {len(add)} baris episode baru ditambahkan otomatis ({add[0][COL["tanggal"]]} s/d {add[-1][COL["tanggal"]]})')
        except Exception as e: log('Tambah baris Sheet gagal:', e)
if not WANT:   # an episode whose script exists but whose render failed (e.g. a runner glitch) goes out first, so the story never skips a part
    ix1 = load_index()['episodes']
    stuck = [k for k in sorted(ix1, key=int) if ix1[k].get('status') == 'siap_video' and (ix1[k].get('updated') or '') >= time.strftime('%Y-%m-%d', time.gmtime(time.time() - 3 * 86400))]
    if stuck: WANT = stuck[0]; log(f'Episode {WANT} belum sempat dirender/diposting: dikerjakan dulu sebelum episode baru')
def due(r):
    if WANT: return _num(g(r, 'episode')) == _num(WANT)
    st, tg = g(r, 'status'), g(r, 'tanggal')
    return st == 'Ready' or (st == 'Draft' and tg and tg <= today)
idx = next((i for i, r in enumerate(rows) if due(r)), None)
if idx is None: stop(f'Tidak ada episode Ready / Draft jatuh tempo (hari ini {today}).')
row, prev = rows[idx], (rows[idx - 1] if idx else None)
row_num = idx + 2
n = _num(g(row, 'episode')) or idx + 1
log(f'Episode {n} (baris {row_num}, mode {MODE}): {g(row, "judul") or g(row, "tema")}')

awal = _num(g(row, 'awal'))
if awal is None and prev: awal = _num(g(prev, 'akhir')) or 0; sw(f'G{row_num}:G{row_num}', [awal])
awal = awal or 0
akhir = _num(g(row, 'akhir')); akhir = awal if akhir is None else akhir
target = serial.arc_target(g(row, 'arc'), n)
EP = {'n': n, 'arc': g(row, 'arc'), 'judul': g(row, 'judul'), 'tema': g(row, 'tema'), 'teaser': g(row, 'teaser'), 'prev_teaser': g(prev, 'teaser') if prev else '',
      'awal_rp': rupiah(awal), 'akhir_rp': rupiah(akhir), 'selisih_rp': ('+' if akhir >= awal else '-') + rupiah(abs(akhir - awal)), 'target_rp': rupiah(target), 'pct': f'{max(0, akhir) / max(1, target) * 100:.1f}'}
start = 9 if n >= 9 else 1; rel = max(0, n - start); pos = rel % 4 + 1; arcno = rel // 4 + 1
phase = {1: f'AWAL MINI-ARC #{arcno} (Ep 1/4): buka konflik utama dan gantungkan ke episode berikutnya.', 4: f'PENUTUP MINI-ARC #{arcno} (Ep 4/4): tuntaskan benang merahnya lalu pancing mini-arc #{arcno + 1}.'}.get(pos, f'LANJUTAN MINI-ARC #{arcno} (Ep {pos}/4): teruskan benang merah, naikkan konflik/komedi.')
akun_in = (os.environ.get('IN_AKUN') or '').strip().lstrip('@')
komen_in = re.sub(r'\s+', ' ', (os.environ.get('IN_KOMENTAR') or '').strip())[:300]
COMMENT = {'akun': re.sub(r'[^\w.]', '', akun_in)[:30] or 'netizen', 'text': komen_in} if komen_in else None
if COMMENT: log(f"Komentar dipilih: @{COMMENT['akun']}: {COMMENT['text']}")
CTA = 'Besok Dimas cari orderan di mana ya? Cepet komen, nanti Dimas bakal ke sana!'
KMAX = 3   # a running conflict lasts at most this many parts
BERSAMBUNG = (os.environ.get('IN_BERSAMBUNG') or 'otomatis').strip().lower()
def konflik_state():
    """Continue the previous episode's unresolved conflict, or open a new one (Part 1)."""
    if BERSAMBUNG in ('tidak', 'off', 'no', 'false'): return {'mode': 'off'}
    p = ep_path(n - 1, 'episode.json')
    try: prev_ep = json.load(open(p)) if os.path.exists(p) else None
    except Exception: prev_ep = None
    k = (prev_ep or {}).get('konflik')
    if not k or k.get('selesai') or BERSAMBUNG == 'baru': return {'mode': 'baru', 'part': 1}
    part = int(k.get('part') or 1) + 1
    ring = ' '.join(x['text'] for x in prev_ep['shots'])[:500]
    return {'mode': 'tutup' if part >= KMAX else 'lanjut', 'part': part, 'judul': k.get('judul'), 'lawan': k.get('lawan'), 'cliff': k.get('cliff'), 'ringkasan': ring}
KONF = konflik_state()
if KONF['mode'] != 'off':
    log(f"Konflik bersambung: {KONF['mode']} part {KONF['part']}" + (f" ({KONF.get('judul')})" if KONF.get('judul') else ''))
    phase = 'Ikuti bagian KONFLIK BERSAMBUNG di bawah.'
# long-run variety: memory of everything already told, today's calendar, occasional special format,
# savings milestones, slow-burn subplots and what viewers liked (all derived, no extra state)
MEM = rencana.story_memory(n)
MOM = rencana.moments()
FMT = rencana.pick_format(n, KONF['mode'], os.environ.get('IN_FORMAT', ''), bool(COMMENT))
MS = rencana.milestone(awal, akhir, target)
SP = rencana.subplot(n, MEM)
EXTRA = ''.join([rencana.memory_block(MEM, n), rencana.moment_block(MOM), rencana.milestone_block(MS, rupiah(target)), rencana.subplot_block(SP),
                 (f'== {rencana.FORMATS[FMT]} ==\n' if FMT else ''), rencana.favourites(rows, serial.COL, _num, n)])
if os.environ.get('TREN', 'aktif') != 'mati' and not COMMENT:   # mesin ide: keresahan yang sedang ramai dibicarakan hari ini
    try:
        import tren
        sig = tren.collect()
        ideas = tren.ask(sig, [f"{g(r, 'judul')}: {g(r, 'tema')}" for r in rows[:idx]], extra=f"Rencana Sheet untuk episode ini: [{EP['judul']}] {EP['tema']}")
        log('Mesin ide:\n' + tren.report(sig, ideas))
        good = [d for d in ideas if tren.skor(d) >= 7][:2]
        if good:
            EXTRA += ('== IDE YANG SEDANG RAMAI HARI INI (dari mesin ide: Google Trends, berita, performa channel) ==\n'
                      'Kalau cocok dengan konflik bersambung, pakai ide #1 sebagai keresahan utama episode ini (boleh menggantikan tema Sheet), '
                      'dan pakai pertanyaannya untuk kuis A/B. Kalau bertabrakan dengan cerita, ambil suasananya saja.\n'
                      + '\n'.join(f"{i}. {d.get('judul')}: {d.get('tema')} | kuis: {d.get('pertanyaan')} | alasan: {d.get('alasan')}" for i, d in enumerate(good, 1)) + '\n')
    except Exception as e:
        log('Mesin ide dilewati:', e)
log('Variasi:', f"format={FMT or 'biasa'}", 'momen=' + ','.join(m for m, _ in MOM), f'tonggak={MS}', f"subplot={SP and SP['nama']}")
ARC = {'phase': phase, 'history': [f"Ep {_num(g(r, 'episode'))}: [{g(r, 'judul')}] {g(r, 'tema')} | teaser: {g(r, 'teaser') or '-'} | saldo akhir: {rupiah(g(r, 'akhir'))}" for r in rows[max(0, idx - 4):idx]]}

def find_voice():
    d = ep_path(n)
    if os.path.isdir(d):   # MP3 uploaded straight into the repo folder
        loc = sorted([f for f in os.listdir(d) if AUDIO_RE.search(f) and not f.lower().startswith(('voiceover', 'tts'))], key=lambda f: os.path.getmtime(os.path.join(d, f)), reverse=True)
        if loc: return {'local': os.path.join(d, loc[0]), 'name': loc[0]}
    if not (drive.enabled() and AUDIO_DIR): return None
    try: files = drive.list_files(AUDIO_DIR)
    except Exception as e: log('Folder suara Drive tidak terbaca:', e); return None
    pat = re.compile(rf'(^|[^0-9])(ep|episode)?[_\s-]*0*{n}([^0-9]|$)', re.I)
    hits = [f for f in files if AUDIO_RE.search(f['name']) and pat.search(AUDIO_RE.sub('', f['name'])) and not f['name'].lower().startswith(('voiceover', 'tts'))]
    hits.sort(key=lambda f: f.get('modifiedTime', ''), reverse=True)
    return hits[0] if hits else None

def old_script_texts():
    """voice recorded from an old (HTML-era) script_epN.json in Drive -> reuse its dubbing lines exactly"""
    if not (drive.enabled() and AUDIO_DIR): return None
    try:
        f = next((x for x in drive.list_files(AUDIO_DIR) if x['name'] == f'script_ep{n}.json'), None)
        if not f: return None
        p = drive.download(f['id'], f'/tmp/script_ep{n}.json'); d = json.load(open(p))
        t = [s.get('dubbing', '').strip() for s in d.get('scenes', []) if s.get('dubbing', '').strip()]
        return t or None
    except Exception as e: log('script lama tidak terbaca:', e); return None

SATUAN = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas']
def terbilang(x):
    x = int(x)
    if x < 12: return SATUAN[x]
    if x < 20: return f'{SATUAN[x - 10]} belas'
    if x < 100: return f"{SATUAN[x // 10]} puluh" + (f' {terbilang(x % 10)}' if x % 10 else '')
    if x < 200: return 'seratus' + (f' {terbilang(x - 100)}' if x - 100 else '')
    if x < 1000: return f'{SATUAN[x // 100]} ratus' + (f' {terbilang(x % 100)}' if x % 100 else '')
    if x < 2000: return 'seribu' + (f' {terbilang(x - 1000)}' if x - 1000 else '')
    return f'{terbilang(x // 1000)} ribu' + (f' {terbilang(x % 1000)}' if x % 1000 else '')

def fix_episode_wording(ep):
    """the episode number is shown on screen (badge), never read aloud: strip any spoken "Episode N." opener"""
    s0 = ep['shots'][0]; before = len(words(s0['text']))
    t = re.sub(r'^\s*(episode|eps?\.?|hari ke-?)\s*[^.!?,]*[.!?,]\s*', '', s0['text'].strip(), flags=re.I)
    s0['text'] = t[:1].upper() + t[1:]   # nomor episode hanya di layar (badge), tidak dibacakan
    delta = len(words(s0['text'])) - before   # keep word-synced events/bubbles/signs on the same words
    for k in ('events', 'bubbles', 'signs'):
        for e in s0.get(k) or []:
            if isinstance(e, dict) and isinstance(e.get('at'), (int, float)): e['at'] = max(0, e['at'] + delta)
    ep['shots'][0]['badge'] = f'Episode {n}'

def write_script(fixed=None):
    os.environ.setdefault('AB_WORDS_MIN', '100'); os.environ.setdefault('AB_WORDS_MAX', '155'); os.environ.setdefault('AB_SHOTS_MIN', '9'); os.environ.setdefault('AB_SHOTS_MAX', '9')
    ep, problems, fb, raw = None, [], '', {}
    for attempt in range(3):
        txt, _ = gemini.generate(compose_harian(EP, ARC, fb, fixed, COMMENT, KONF, EXTRA), json_mode=True, temperature=0.9)
        try: raw = gemini.parse_json(txt); ep, problems = clean_episode(raw, n)
        except Exception as e: fb = f'JSON/struktur salah: {e}'; log(fb); continue
        if fixed:
            got = [s['text'] for s in ep['shots']]
            if len(got) != len(fixed) or any(a.strip() != b.strip() for a, b in zip(got, fixed)):
                problems = problems + ['field text harus PERSIS sama dengan kalimat rekaman, satu baris per shot']
                for s, t in zip(ep['shots'], fixed): s['text'] = t   # force exact text even if the model drifted
        problems = [p for p in problems if 'Dimas harus tampil' not in p or attempt == 2]
        if not problems: break
        fb = '\n'.join(problems); log('masalah naskah:', fb)
    if ep is None: raise SystemExit('Gagal membuat naskah valid')
    if fixed and len(ep['shots']) != len(fixed): raise SystemExit('Jumlah shot tidak sama dengan rekaman lama')
    ep['note'] = str(raw.get('note') or '')[:80]; ep['sheet'] = {'row': row_num, 'episode': n}
    ep['ep'] = n; ep['savings'] = {'awal': awal, 'akhir': akhir, 'target': target}
    STAGES = r'(awal cerita|masalah muncul|makin parah|usaha dimas|puncak cerita|hasil hari ini|tabungan (naik|turun)|bersambung|next:?)'
    for sh in ep['shots']:
        sh.pop('badge', None)
        if re.fullmatch(STAGES, str(sh.get('headline', '')).strip(), re.I): sh.pop('headline')
    k = ep.get('konflik')
    if KONF['mode'] == 'off': ep.pop('konflik', None); k = None
    elif k is not None or KONF['mode'] != 'baru':
        k = k or {'judul': KONF.get('judul') or ep['title'], 'lawan': KONF.get('lawan') or '', 'selesai': False, 'cliff': ''}
        if KONF['mode'] in ('lanjut', 'tutup') and KONF.get('judul'): k['judul'] = KONF['judul']; k['lawan'] = k.get('lawan') or KONF.get('lawan') or ''
        k['part'] = KONF['part']
        if KONF['mode'] == 'tutup' or not k.get('cliff'): k['selesai'] = True
        if k['selesai']: k['cliff'] = ''
        ep['konflik'] = k
    hang = bool(k and not k['selesai'])
    if fixed: ep['shots'][0]['badge'] = f'Episode {n}'
    else:
        fix_episode_wording(ep)
        last = ep['shots'][-1]
        if hang:
            last['text'] = re.sub(r'\s*(besok dimas cari orderan di mana ya\?.*)$', '', last['text'].rstrip(), flags=re.I) + f" Part {terbilang(k['part'] + 1)} besok: {k['cliff']}"
        elif 'komen' not in last['text'].lower(): last['text'] = last['text'].rstrip() + ' ' + CTA
    if k: ep['shots'][0]['badge'] = f"Episode {n} · Part {k['part']}"; ep['thumbnail']['sub'] = f"Part {k['part']}" + (' (tamat)' if k['selesai'] and k['part'] > 1 else '')
    if hang:
        for ck in ('tiktok', 'instagram'): ep['captions'][ck] = re.sub(r'Komen tempat orderan berikutnya!?', 'Tebak di komentar, besok part ' + str(k['part'] + 1) + '!', ep['captions'][ck])
    if COMMENT: ep['comment'] = COMMENT
    if FMT: ep['format'] = FMT
    if SP: ep['subplot'] = {'nama': SP['nama'], 'tahap': SP['tahap']}
    deco = next((rencana.DECOR[m] for m, _ in MOM if m in rencana.DECOR), None)
    if deco: ep['momen'] = deco
    ep['outro'] = {'main': f"PART {k['part'] + 1} BESOK:", 'cta': 'TEBAK DI KOMENTAR!'} if hang else {'main': 'BESOK NARIK KE MANA?', 'cta': 'KOMEN DI BAWAH!'}
    d = ep_path(n); os.makedirs(d, exist_ok=True)
    json.dump(ep, open(os.path.join(d, 'episode.json'), 'w'), indent=1, ensure_ascii=False)
    open(os.path.join(d, 'SHOTS.txt'), 'w').write('\n'.join(f"{s['key']} | {s['text']}" for s in ep['shots']) + '\n')
    full = '\n\n'.join(s['text'] for s in ep['shots'])
    open(os.path.join(d, f'dubbing_ep{n}.txt'), 'w').write(f"=== NASKAH UTUH EPISODE {n} (rekam di ElevenLabs, upload MP3-nya ke GitHub: komentar/episodes_harian/ep{n:03d}/) ===\n\n{full}\n")
    total = sum(len(words(s['text'])) for s in ep['shots'])
    md = [f"# Episode {n}: {ep['title']}", '', f"Tema: {EP['tema']} | Saldo {EP['awal_rp']} → {EP['akhir_rp']}", f"Jumlah kata: {total}", '', '| # | Narasi | Adegan | Dimas |', '|---|---|---|---|']
    md += [f"| {i} | {s['text']} | {s['scene']} / {s['focus']} | {(s.get('dimas') or {}).get('action', '-')} |" for i, s in enumerate(ep['shots'], 1)]
    if problems: md += ['', '## Catatan validasi'] + [f'- {p}' for p in problems]
    open(os.path.join(d, 'script.md'), 'w').write('\n'.join(md) + '\n')
    c = ep['captions']
    open(os.path.join(d, 'captions.md'), 'w').write(f"# Caption Episode {n}: {ep['title']}\n\n## TikTok\n{c['tiktok']}\n\n## Instagram Reels\n{c['instagram']}\n\n## YouTube Shorts\nJudul: {c['youtube_title']}\n\n{c['youtube_description']}\n")
    sw(f'K{row_num}:K{row_num}', [True])
    if not g(row, 'judul') and ep['title']:
        sw(f'F{row_num}:F{row_num}', [ep['title']])
    log(f'Naskah Episode {n}: {ep["title"]} ({total} kata, {len(ep["shots"])} shot)')
    return ep

def upload_dubbing():
    if not (drive.enabled() and AUDIO_DIR): return
    try: drive.upload(ep_path(n, f'dubbing_ep{n}.txt'), AUDIO_DIR); log('dubbing_ep%d.txt diunggah ke Drive' % n)
    except Exception as e: log('Upload dubbing gagal:', e)

have = os.path.exists(ep_path(n, 'episode.json'))
voice = find_voice() if MODE in ('auto', 'render', 'otomatis') else None
if MODE == 'otomatis':   # own recording if one was uploaded, otherwise AI voice: never waits
    MODE = 'auto' if voice else 'full'; log('Mode otomatis ->', 'rekaman sendiri' if voice else 'suara AI')
if have and COMMENT and json.load(open(ep_path(n, 'episode.json'))).get('comment') != COMMENT and (MODE in ('script', 'full') or (MODE == 'auto' and not voice)):
    log('Komentar baru diinput, naskah episode ini ditulis ulang.'); have = False
info = {'title': g(row, 'judul') or g(row, 'tema'), 'sheet_row': row_num}

if MODE == 'script' or (MODE == 'auto' and not voice):
    if MODE == 'auto' and have:
        sw(f'J{row_num}:J{row_num}', ['Ready']); sw(f'Q{row_num}:Q{row_num}', [f'Menunggu upload MP3 di GitHub: komentar/episodes_harian/ep{n:03d}/'])
        set_status(n, status='menunggu_suara', voice_mode='drive', **info); stop(f'Naskah Episode {n} sudah ada, menunggu MP3 di komentar/episodes_harian/ep{n:03d}/.', ep=str(n), made='false')
    ep = write_script(); upload_dubbing()
    if MODE == 'auto':
        sw(f'J{row_num}:J{row_num}', ['Ready']); sw(f'Q{row_num}:Q{row_num}', [f'Menunggu upload MP3 di GitHub: komentar/episodes_harian/ep{n:03d}/'])
    set_status(n, status='menunggu_suara', voice_mode='drive', note=ep.get('note', ''), **{**info, 'title': ep['title']})
    from common import gh, gh_available, repo_url
    if gh_available():
        folder = f'komentar/episodes_harian/ep{n:03d}'
        body = f"""## Naskah Episode {n} siap: {ep['title']}
{('Membalas komentar @' + COMMENT['akun'] + ': ' + COMMENT['text']) if COMMENT else ''}

**Upload MP3 rekamanmu** di sini, lalu klik *Commit changes*. Video dibuat otomatis:
{repo_url()}/upload/main/{folder}

### Teks untuk direkam (salin semua)
```
{chr(10).join(x['text'] for x in ep['shots'])}
```"""
        url = gh('issue', 'create', '--title', f"Episode {n}: {ep['title']} (tunggu suara)", '--body', body)
        if url: set_status(n, issue=url); log('Issue:', url)
    stop(f'Naskah Episode {n} selesai. Upload MP3 ke komentar/episodes_harian/ep{n:03d}/ di GitHub.', ep=str(n), made='true')

if MODE in ('auto', 'render'):
    if not voice: stop(f'MP3 Episode {n} belum ada di komentar/episodes_harian/ep{n:03d}/.', ep=str(n), made='false')
    if not have:
        fixed = old_script_texts()
        log('Suara sudah ada tapi naskah 3D belum; ' + ('memakai kalimat dari script lama.' if fixed else 'naskah baru dibuat (pastikan rekaman sesuai!).'))
        ep = write_script(fixed)
    else:
        ep = json.load(open(ep_path(n, 'episode.json')))
        try:   # re-apply the latest acting/sync rules to an already written script (text unchanged)
            fresh, _ = clean_episode(ep, n)
            for k in ep:
                if k not in fresh: fresh[k] = ep[k]
            if [x['text'] for x in fresh['shots']] == [x['text'] for x in ep['shots']]:
                ep = fresh; json.dump(ep, open(ep_path(n, 'episode.json'), 'w'), indent=1, ensure_ascii=False)
        except Exception as e: log('refresh naskah dilewati:', e)
    if voice.get('local'): set_status(n, status='siap_video', voice_mode='local', voice_file_id=None, note=ep.get('note', ''), **{**info, 'title': ep['title']})
    else: set_status(n, status='siap_video', voice_mode='drive', voice_file_id=voice['id'], voice_file_name=voice['name'], note=ep.get('note', ''), **{**info, 'title': ep['title']})
else:   # full: TTS
    ep = json.load(open(ep_path(n, 'episode.json'))) if have else write_script()
    set_status(n, status='siap_video', voice_mode='tts', note=ep.get('note', ''), **{**info, 'title': ep['title']})
sw(f'J{row_num}:J{row_num}', ['Rendering']); sw(f'Q{row_num}:Q{row_num}', ['Video 3D sedang dirender di GitHub Actions'])
gh_output(ready='true', ep=str(n), made='true')
log(f'Episode {n} siap dirender ({load_index()["episodes"][str(n)]["voice_mode"]}).')
