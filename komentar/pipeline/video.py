#!/usr/bin/env python3
"""TAHAP 2: suara -> timing -> audio -> render (paralel) -> gabung -> thumbnail -> Drive.
  python3 pipeline/video.py prepare [--ep N] [--voice drive|tts]   (pilih episode, siapkan work/epNNN, tulis matrix)
  python3 pipeline/video.py render --ep N --part I --frames A-B      (render satu potongan)
  python3 pipeline/video.py finish --ep N                            (gabung, cek, thumbnail, upload)
  python3 pipeline/video.py local --ep N [--voice tts]               (semua tahap berurutan di satu mesin)"""
import argparse, glob, json, os, shutil, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import LABEL, SERIES, ROOT, ENGINE, WORK, cfg, log, run, ep_path, load_index, set_status, epname, safe_name, gh_output, gh, gh_available, repo_url
import drive

AUDIO_EXT = ('.mp3', '.wav', '.m4a', '.ogg', '.aac', '.flac')
PY = sys.executable
def wdir(n): return os.path.join(WORK, epname(n))
def chrome_args():
    for c in [os.environ.get('CHROME', ''), '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser']:
        if c and os.path.exists(c): return [f'--browser-executable={c}']
    return []

def pick_episode(want, voice):
    ix = load_index()['episodes']
    cands = [want] if want else sorted(int(k) for k, v in ix.items() if v.get('status') in ('siap_video', 'menunggu_suara'))
    for n in cands:
        e = ix.get(str(n), {})
        if not os.path.exists(ep_path(n, 'episode.json')): log(f'Ep {n}: episode.json tidak ada'); continue
        mode = voice or e.get('voice_mode') or cfg('voice_mode', 'drive')
        if mode == 'tts': return n, 'tts', None
        if e.get('voice_file_id') and drive.enabled(): return n, 'drive', {'id': e['voice_file_id'], 'name': e.get('voice_file_name', 'voice.mp3'), 'modifiedTime': ''}
        if drive.enabled() and e.get('drive_folder'):
            files = [f for f in drive.list_files(e['drive_folder']) if f['name'].lower().endswith(AUDIO_EXT) and not f['name'].lower().startswith(('voiceover', 'tts'))]
            if files:
                files.sort(key=lambda f: f['modifiedTime'], reverse=True); return n, 'drive', files[0]
            log(f'Ep {n}: belum ada MP3 di folder Drive')
        local = sorted([p for p in glob.glob(ep_path(n, '*')) if p.lower().endswith(AUDIO_EXT)], key=os.path.getmtime, reverse=True)
        if local and (mode in ('drive', 'local')): return n, 'local', local[0]
        if not local: log(f'Ep {n}: belum ada file suara (MP3) di episodes/{epname(n)}/' + (' atau folder Drive' if drive.enabled() else ''))
    return None, None, None

def prepare(a):
    n, mode, src = pick_episode(a.ep, a.voice)
    if not n: log('Tidak ada episode yang siap dibuat videonya.'); gh_output(ready='false'); return None
    ep = json.load(open(ep_path(n, 'episode.json')))
    W = wdir(n)
    if os.path.exists(W): shutil.rmtree(W)
    os.makedirs(os.path.join(W, 'in'))
    shutil.copytree(os.path.join(ENGINE, 'src'), os.path.join(W, 'src'))
    for f in ('package.json', 'package-lock.json'):
        if os.path.exists(os.path.join(ENGINE, f)): shutil.copy(os.path.join(ENGINE, f), W)
    os.symlink(os.path.join(ENGINE, 'node_modules'), os.path.join(W, 'node_modules'))
    shutil.copy(ep_path(n, 'episode.json'), os.path.join(W, 'src', 'episode.json'))
    shutil.copy(ep_path(n, 'SHOTS.txt'), os.path.join(W, 'SHOTS.txt'))
    # voice
    if mode == 'drive': raw = drive.download(src['id'], os.path.join(W, 'in', 'voice' + os.path.splitext(src['name'])[1])); log('suara dari Drive:', src['name'])
    elif mode == 'local': raw = src
    else:
        import tts; raw = tts.synth(ep, os.path.join(W, 'in'))
    run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-ac', '1', '-ar', '48000', os.path.join(W, 'in', 'raw.wav')])
    run([PY, os.path.join(ROOT, 'pipeline', 'prepare_voice.py'), os.path.join(W, 'in', 'raw.wav'), os.path.join(W, 'SHOTS.txt'), W, '--wpm', str(cfg('wpm', 150))])
    os.replace(os.path.join(W, 'voiceover.wav'), os.path.join(W, 'voice_only.wav'))
    run([PY, os.path.join(ROOT, 'pipeline', 'align.py'), os.path.join(W, 'voice_only.wav'), W])   # word-exact shot + caption timing
    run([PY, os.path.join(ROOT, 'pipeline', 'audio.py'), W])
    run(['npx', 'remotion', 'bundle', 'src/index.jsx', '--out-dir', 'build'], cwd=W)
    t = json.load(open(os.path.join(W, 'src', 'timing.json')))
    total = round((t['duration'] + 1.5) * 30); k = max(1, int(a.chunks or cfg('render_chunks', 8))); step = -(-total // k)
    parts = [{'part': i, 'frames': f'{i * step}-{min(total, (i + 1) * step) - 1}'} for i in range(k) if i * step < total]
    json.dump({'ep': n, 'frames': total, 'parts': parts, 'voice': mode}, open(os.path.join(W, 'plan.json'), 'w'))
    set_status(n, status='dirender', voice_used=mode)
    # NOTE: no JSON braces in outputs: GitHub masks any output containing a line of a multi-line secret
    # (the service-account JSON starts with '{'), which silently emptied the render matrix.
    gh_output(ready='true', ep=str(n), dir=epname(n), parts=','.join(str(p['part']) for p in parts))
    log(f'Ep {n} siap dirender: {total} frame dalam {len(parts)} bagian')
    return n

def link_modules(W):
    nm = os.path.join(W, 'node_modules')
    if not os.path.exists(nm):
        if os.path.islink(nm): os.unlink(nm)
        os.symlink(os.path.join(ENGINE, 'node_modules'), nm)

def render(a):
    W = wdir(a.ep); os.makedirs(os.path.join(W, 'parts'), exist_ok=True); link_modules(W)
    out = os.path.join(W, 'parts', f'p{int(a.part):02d}.mp4')
    if not a.frames: a.frames = next(p['frames'] for p in json.load(open(os.path.join(W, 'plan.json')))['parts'] if p['part'] == int(a.part))
    run(['npx', 'remotion', 'render', 'build', 'Story', out, f'--frames={a.frames}', '--gl=swangle', '--concurrency=1', '--image-format=jpeg', '--jpeg-quality=92', '--crf=18', '--muted', *chrome_args()], cwd=W)

def finish(a):
    n = a.ep; W = wdir(n); link_modules(W); ep = json.load(open(os.path.join(W, 'src', 'episode.json')))
    plan = json.load(open(os.path.join(W, 'plan.json'))); os.makedirs(os.path.join(W, 'parts'), exist_ok=True)
    for p in plan['parts']:   # bagian yang gagal/macet di runner paralel dirender ulang di sini
        if not os.path.exists(os.path.join(W, 'parts', f"p{int(p['part']):02d}.mp4")):
            log(f"Bagian {p['part']} tidak ada, render ulang di sini (frame {p['frames']})")
            render(argparse.Namespace(ep=n, part=p['part'], frames=p['frames']))
    parts = sorted(glob.glob(os.path.join(W, 'parts', 'p*.mp4')))
    open(os.path.join(W, 'list.txt'), 'w').write(''.join(f"file '{p}'\n" for p in parts))
    name = f"Dimas_Narik_{LABEL[0]}{n:03d}_{safe_name(ep['title']).replace(' ', '_')[:40]}"
    out = os.path.join(W, name + '.mp4')
    run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', os.path.join(W, 'list.txt'), '-c', 'copy', os.path.join(W, 'video.mp4')])
    run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(W, 'video.mp4'), '-i', os.path.join(W, 'voiceover.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out])
    probe = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type,width,height:format=duration', '-of', 'json', out], capture_output=True, text=True).stdout
    vol = subprocess.run(['ffmpeg', '-hide_banner', '-i', out, '-af', 'volumedetect', '-vn', '-f', 'null', '-'], capture_output=True, text=True).stderr
    mean = [l.split(':')[-1].strip() for l in vol.splitlines() if 'mean_volume' in l]
    log('cek video:', probe.replace('\n', ' ')[:300], '| mean', mean)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', out, '-vf', "select='not(mod(n\\,150))',scale=180:-1,tile=6x3", '-frames:v', '1', os.path.join(W, 'contact_sheet.jpg')])
    # thumbnail: clean frame (no captions) from the chosen shot
    th = ep.get('thumbnail') or {}
    t = json.load(open(os.path.join(W, 'src', 'timing.json'))); S = {s['key']: s for s in t['shots']}
    sh = S.get(th.get('shot')) or t['shots'][0]; fr = round((sh['start'] + sh['end']) / 2 * 30)
    thumb = os.path.join(W, name + '_thumbnail.png')
    try:
        run(['npx', 'remotion', 'still', 'build', 'Story', os.path.join(W, 'cover_bg.png'), f'--frame={fr}', '--scale=1.5', '--gl=swangle', '--props={"clean":true}', *chrome_args()], cwd=W)
        run([PY, os.path.join(ROOT, 'pipeline', 'make_thumb.py'), '--bg', os.path.join(W, 'cover_bg.png'), '--ep', f'{n:02d}', '--title', th.get('title') or ep['title'].upper(), '--hl', str(th.get('hl') or 0), '--sub', th.get('sub') or '', '--out', thumb])
    except SystemExit as e: log('thumbnail gagal:', e); thumb = None
    shutil.copy(ep_path(n, 'captions.md'), os.path.join(W, 'captions.md'))
    info = {'status': 'selesai', 'video': os.path.basename(out)}
    e = load_index()['episodes'].get(str(n), {})
    if drive.enabled():
        try:
            fid = e.get('drive_folder') or drive.folder(f"{LABEL[0]}{n:03d} - {safe_name(ep['title'])}", drive.root())
            for f in [out, thumb, os.path.join(W, 'captions.md'), os.path.join(W, 'contact_sheet.jpg')]:
                if f and os.path.exists(f): drive.upload(f, fid)
            info['drive_folder'] = fid; log('Hasil di Drive:', drive.link(fid))
        except Exception as ex: log('Upload Drive gagal (video tetap ada di Releases):', ex)
    os.makedirs(os.path.join(ROOT, 'out'), exist_ok=True)
    for f in [out, thumb, os.path.join(W, 'contact_sheet.jpg')]:
        if f and os.path.exists(f): shutil.copy(f, os.path.join(ROOT, 'out'))
    if gh_available():
        tag = f'{LABEL[1]}-{n:03d}'
        files = [f for f in [out, thumb, os.path.join(W, 'captions.md'), os.path.join(W, 'contact_sheet.jpg')] if f and os.path.exists(f)]
        cap = open(os.path.join(W, 'captions.md')).read()
        gh('release', 'delete', tag, '--yes', '--cleanup-tag')
        rel = gh('release', 'create', tag, *files, '--title', f"{LABEL[2]}{n}: {ep['title']}", '--notes', (f"Membalas komentar @{ep['comment'].get('akun', '')}: {ep['comment'].get('text', '')}\n\n" if (ep.get('comment') or {}).get('text') else '') + f"Video, thumbnail, dan caption ada di bagian Assets.\n\n{cap}")
        if rel:
            info['release'] = rel; log('Release:', rel)
            iss = e.get('issue')
            if iss: gh('issue', 'comment', iss, '--body', f"Video selesai: {rel}"); gh('issue', 'close', iss)
    if SERIES == 'harian' and e.get('sheet_row'):
        try:
            import serial
            link = info.get('release') or (drive.link(info['drive_folder']) if info.get('drive_folder') else '')
            serial.mark_generated(e['sheet_row'], link, (ep.get('captions') or {}).get('tiktok', ''), f"3D | {ep['title']} | {e.get('note', '')}")
            log('Sheet diperbarui: baris', e['sheet_row'])
        except Exception as ex: log('Update Sheet gagal:', ex)
    set_status(n, **info); log('SELESAI:', out)

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('cmd', choices=['prepare', 'render', 'finish', 'local'])
    ap.add_argument('--ep', type=int); ap.add_argument('--voice', choices=['drive', 'tts', 'local'], default=None)
    ap.add_argument('--part', type=int); ap.add_argument('--frames'); ap.add_argument('--chunks', type=int)
    a = ap.parse_args()
    if a.cmd == 'prepare':
        if not a.ep and (os.environ.get('IN_EP') or '').strip().isdigit(): a.ep = int(os.environ['IN_EP'])
        if not a.voice and os.environ.get('IN_VOICE') in ('drive', 'tts'): a.voice = os.environ['IN_VOICE']
        if not a.chunks and (os.environ.get('IN_CHUNKS') or '').strip().isdigit(): a.chunks = int(os.environ['IN_CHUNKS'])
        prepare(a)
    elif a.cmd == 'render': render(a)
    elif a.cmd == 'finish': finish(a)
    else:
        a.chunks = a.chunks or 1; n = prepare(a)
        if n:
            for p in json.load(open(os.path.join(wdir(n), 'plan.json')))['parts']:
                a.ep, a.part, a.frames = n, p['part'], p['frames']; render(a)
            a.ep = n; finish(a)
