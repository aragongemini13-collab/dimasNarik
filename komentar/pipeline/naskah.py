#!/usr/bin/env python3
"""TAHAP 1: komentar netizen -> naskah komedi + rencana adegan (Gemini) -> komentar/episodes/epNNN.
usage: python3 pipeline/naskah.py --akun rina_kesel --komentar "..." [--arahan "..."] [--ep N]
       (atau lewat env IN_AKUN, IN_KOMENTAR, IN_ARAHAN, IN_EP, IN_VOICE dari workflow GitHub)"""
import argparse, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import ROOT, cfg, log, ep_path, load_index, set_status, safe_name, gh_output, gh, gh_available, repo_url
import gemini, drive, serial
from prompts import compose_prompt
from validate import clean_episode, words

ap = argparse.ArgumentParser(); ap.add_argument('--ep', type=int); ap.add_argument('--akun', default=''); ap.add_argument('--komentar', default=''); ap.add_argument('--arahan', default=''); ap.add_argument('--voice', default=''); ap.add_argument('--episode', default='')
a = ap.parse_args()
a.akun = (a.akun or os.environ.get('IN_AKUN', '')).strip().lstrip('@')
a.komentar = (a.komentar or os.environ.get('IN_KOMENTAR', '')).strip()
a.arahan = (a.arahan or os.environ.get('IN_ARAHAN', '')).strip()
a.voice = (a.voice or os.environ.get('IN_VOICE', '')).strip()
a.episode = (a.episode or os.environ.get('IN_EPISODE', '')).strip()
if not a.ep and (os.environ.get('IN_EP') or '').strip().isdigit(): a.ep = int(os.environ['IN_EP'])
if not a.akun or not a.komentar: raise SystemExit('Isi nama akun dan komentar.')
a.akun = re.sub(r'[^\w.]', '', a.akun)[:30] or 'netizen'
a.komentar = re.sub(r'\s+', ' ', a.komentar)[:300]
ix = load_index(); eps = ix['episodes']
n = a.ep or (max([int(k) for k in eps] + [int(cfg('first_episode', 1)) - 1]) + 1)
log(f'Episode #{n}: @{a.akun}: {a.komentar}')

ctx = serial.context(a.episode)
ep, problems, fb = None, [], ''
for attempt in range(3):
    txt, _ = gemini.generate(compose_prompt(n, a.akun, a.komentar, a.arahan, fb, ctx), json_mode=True, temperature=0.95)
    try: raw = gemini.parse_json(txt)
    except Exception as e: fb = f'JSON tidak valid: {e}'; log(fb); continue
    try: ep, problems = clean_episode(raw, n)
    except Exception as e: fb = f'struktur salah: {e}'; log(fb); continue
    if not problems: break
    fb = '\n'.join(problems); log('masalah naskah:', fb)
if ep is None: raise SystemExit('Gagal membuat naskah valid')
# the comment shown on screen is always exactly what the owner typed
ep['comment'] = {'akun': a.akun, 'text': a.komentar}
ep['topic'] = f'@{a.akun}: {a.komentar}'[:160]
if ctx: ep['serial'] = {'episode': ctx['episode'], 'judul': ctx['judul'], 'tema': ctx['tema']}

d = ep_path(n); os.makedirs(d, exist_ok=True)
json.dump(ep, open(os.path.join(d, 'episode.json'), 'w'), indent=1, ensure_ascii=False)
open(os.path.join(d, 'SHOTS.txt'), 'w').write('\n'.join(f"{s['key']} | {s['text']}" for s in ep['shots']) + '\n')
open(os.path.join(d, 'Naskah_ElevenLabs.txt'), 'w').write('\n\n'.join(s['text'] for s in ep['shots']) + '\n')
total = sum(len(words(s['text'])) for s in ep['shots'])
md = [f"# #{n}: {ep['title']}", '', f"Membalas komentar **@{a.akun}**: {ep['comment']['text']}", '', (f"Nyambung dengan **Episode {ctx['episode']}: {ctx['judul'] or ctx['tema']}**" if ctx else 'Data serial tidak terbaca, cerita dibuat bebas sesuai dunia Dimas Narik'), '', f"Jumlah kata: {total} (±{round(total / cfg('wpm', 160) * 60)} detik)", '', '| # | Narasi | Adegan | Dimas | Balon kata |', '|---|---|---|---|---|']
for i, s in enumerate(ep['shots'], 1):
    md.append(f"| {i} | {s['text']} | {s['scene']} / {s['focus']} | {(s.get('dimas') or {}).get('action', '-')} | {' · '.join(b['text'] for b in s.get('bubbles', [])) or '-'} |")
if problems: md += ['', '## Catatan validasi'] + [f'- {p}' for p in problems]
open(os.path.join(d, 'script.md'), 'w').write('\n'.join(md) + '\n')
c = ep['captions']
open(os.path.join(d, 'captions.md'), 'w').write(f"# Caption #{n}: {ep['title']}\n\n## TikTok\n{c['tiktok']}\n\n## Instagram Reels\n{c['instagram']}\n\n## YouTube Shorts\nJudul: {c['youtube_title']}\n\n{c['youtube_description']}\n")
mode = 'drive' if a.voice in ('rekam', 'rekam_sendiri', 'drive') else (os.environ.get('VOICE_MODE') or cfg('voice_mode', 'tts'))
st = 'siap_video' if mode == 'tts' else 'menunggu_suara'
info = {'status': st, 'title': ep['title'], 'topic': ep['topic'], 'akun': a.akun, 'words': total, 'voice_mode': mode}
if drive.enabled():
    try:
        fid = drive.folder(f"K{n:03d} - {safe_name(ep['title'])}", drive.root())
        for f in ('Naskah_ElevenLabs.txt', 'script.md', 'captions.md'): drive.upload(os.path.join(d, f), fid)
        info['drive_folder'] = fid; log('Folder Drive:', drive.link(fid))
    except Exception as e: log('Drive dilewati:', e)
if gh_available() and mode != 'tts':
    folder = f"komentar/episodes/ep{n:03d}"
    body = f"""## Naskah #{n} siap: {ep['title']}
Membalas komentar @{a.akun}: {ep['comment']['text']}

**Langkah berikutnya:** rekam teks di bawah di ElevenLabs, lalu upload MP3-nya ke {repo_url()}/upload/main/{folder} (klik Commit changes). Video dibuat otomatis.

### Teks untuk ElevenLabs (salin semua)
```
{chr(10).join(s['text'] for s in ep['shots'])}
```
Rencana adegan: [{folder}/script.md]({repo_url()}/blob/main/{folder}/script.md)
"""
    url = gh('issue', 'create', '--title', f"#{n}: {ep['title']} (naskah siap, tunggu suara)", '--body', body)
    if url: info['issue'] = url; log('Issue:', url)
set_status(n, **info)
log(f'SELESAI naskah #{n}: {ep["title"]} ({total} kata, {len(ep["shots"])} shot) → {st}')
gh_output(made='true', ep=str(n), status=st)
