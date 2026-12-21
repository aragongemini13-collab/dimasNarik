#!/usr/bin/env python3
"""Kirim video hasil Release ke Telegram (siap upload manual ke TikTok) dan/atau posting ke Instagram Reels.

Dipakai oleh .github/workflows/upload.yml. Tiap platform hanya jalan kalau secret-nya diisi:
  Telegram : TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID
  Zernio   : ZERNIO_API_KEY -> posting publik ke semua akun yang kamu hubungkan di zernio.com (TikTok, Instagram, YouTube...)
             ZERNIO_YT_API_KEY (opsional) -> key akun Zernio lain berisi channel YouTube bersama (dipakai juga oleh Arsip Bumi)
             ZERNIO_PLATFORMS (variable, opsional) -> batasi platform untuk ZERNIO_API_KEY, mis. tiktok,instagram
             gratis untuk 2 akun; TikTok lewat app Zernio yang sudah lolos audit, jadi langsung publik
  Instagram: IG_USER_ID, IG_ACCESS_TOKEN  (langsung via Meta; dilewati kalau Instagram sudah lewat Zernio)
Contoh: python3 upload.py --tag harian-012 [--tanpa-instagram] [--tanpa-telegram]
"""
import argparse, json, os, re, subprocess, sys, time, urllib.error, urllib.parse, urllib.request

REPO = os.environ.get('GITHUB_REPOSITORY', 'aragongemini13-collab/dimasNarik')


def log(*a):
    print(*a, flush=True)


def http(url, data=None, headers=None, method=None):
    body = urllib.parse.urlencode(data).encode() if isinstance(data, dict) else data
    req = urllib.request.Request(url, data=body, headers=headers or {}, method=method)
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return json.loads(r.read() or b'{}')
    except urllib.error.HTTPError as e:
        raise RuntimeError(f'{e.code} {url.split("?")[0]}: {e.read().decode(errors="replace")[:600]}')


def release(tag):
    h = {'Accept': 'application/vnd.github+json'}
    if os.environ.get('GH_TOKEN'):
        h['Authorization'] = 'Bearer ' + os.environ['GH_TOKEN']
    return http(f'https://api.github.com/repos/{REPO}/releases/tags/{tag}', headers=h)


def captions(text):
    """captions.md -> {'tiktok': ..., 'instagram': ..., 'youtube': ...}"""
    out, key = {}, None
    for line in text.splitlines():
        m = re.match(r'##\s+(.*)', line)
        if m:
            t = m.group(1).lower()
            key = 'tiktok' if 'tiktok' in t else 'instagram' if 'instagram' in t else 'youtube' if 'youtube' in t else None
            out.setdefault(key, []) if key else None
        elif key and not line.startswith('# '):
            out[key].append(line)
    return {k: '\n'.join(v).strip() for k, v in out.items() if k}


def download(url, path):
    subprocess.run(['curl', '-sSfL', '--retry', '3', '-o', path, url], check=True)
    return path


def final_url(url):
    """GitHub asset link redirects to a signed storage URL; Instagram fetches more reliably without redirects."""
    r = subprocess.run(['curl', '-sSIL', '-o', '/dev/null', '-w', '%{url_effective}', url], capture_output=True, text=True)
    return r.stdout.strip() or url


# ---------------------------------------------------------------- email notification
def notify(subject, body):
    """email the result: own SMTP (Gmail app password) when set, otherwise a closed GitHub Issue that @mentions the
    repo owner, so GitHub emails it (no setup needed)"""
    user, pw = os.environ.get('SMTP_USER'), os.environ.get('SMTP_PASS')
    if user and pw:
        import smtplib, ssl
        from email.message import EmailMessage
        m = EmailMessage(); m['Subject'] = subject; m['From'] = user; m['To'] = os.environ.get('EMAIL_TO') or user; m.set_content(body)
        try:
            with smtplib.SMTP_SSL(os.environ.get('SMTP_HOST') or 'smtp.gmail.com', int(os.environ.get('SMTP_PORT') or 465), context=ssl.create_default_context(), timeout=60) as s:
                s.login(user, pw); s.send_message(m)
            log('Email terkirim ke', m['To']); return
        except Exception as e:
            log('Email SMTP gagal, pakai notifikasi GitHub:', e)
    tok = os.environ.get('GH_TOKEN')
    if not tok:
        return
    owner = os.environ.get('NOTIFY_GITHUB_USER') or REPO.split('/')[0]
    h = {'Authorization': 'Bearer ' + tok, 'Accept': 'application/vnd.github+json', 'Content-Type': 'application/json'}
    try:
        iss = http(f'https://api.github.com/repos/{REPO}/issues', data=json.dumps({'title': subject, 'body': f'@{owner}\n\n{body}'}).encode(), headers=h)
        http(iss['url'], data=json.dumps({'state': 'closed', 'state_reason': 'completed'}).encode(), headers=h, method='PATCH')
        log('Notifikasi email lewat GitHub (issue', iss.get('number'), ')')
    except Exception as e:
        log('Notifikasi GitHub gagal:', e)


# ---------------------------------------------------------------- Telegram
def telegram(video, thumb, caps, title, rel_url):
    tok, chat = os.environ.get('TELEGRAM_BOT_TOKEN'), os.environ.get('TELEGRAM_CHAT_ID')
    if not (tok and chat):
        log('Telegram dilewati: secret TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID belum diisi.')
        return False
    api = f'https://api.telegram.org/bot{tok}'
    cap = f"🎬 {title}\n\nCaption TikTok (tinggal salin):\n{caps.get('tiktok', '')}"[:1024]
    cmd = ['curl', '-sS', '--retry', '2', '-F', f'chat_id={chat}', '-F', f'video=@{video}', '--form-string', f'caption={cap}',
           '-F', 'supports_streaming=true']
    if thumb:
        cmd += ['-F', f'thumbnail=@{thumb}']
    r = json.loads(subprocess.run(cmd + [api + '/sendVideo'], capture_output=True, text=True, check=True).stdout or '{}')
    if not r.get('ok'):
        raise RuntimeError(f"Telegram sendVideo gagal: {r.get('description')}")
    rest = [f"<b>{k.upper()}</b>\n<code>{v.replace('&', '&amp;').replace('<', '&lt;')}</code>"
            for k, v in caps.items() if k != 'tiktok' and v]
    if rest:
        http(api + '/sendMessage', {'chat_id': chat, 'parse_mode': 'HTML', 'disable_web_page_preview': 'true',
                                    'text': ('\n\n'.join(rest) + f'\n\nRelease: {rel_url}')[:4000]})
    log('Telegram: video + caption terkirim.')
    return True


# ---------------------------------------------------------------- Zernio (TikTok / Instagram / YouTube, public)
ZAPI = 'https://zernio.com/api/v1'


def zernio_accounts(key):
    """read-only call: also verifies the API key before anything is posted"""
    try:
        r = http(ZAPI + '/accounts', headers={'Authorization': 'Bearer ' + key})
    except RuntimeError as e:
        if str(e).startswith(('401', '403')):
            raise RuntimeError('API key Zernio ditolak (salah / dicabut). Buat key baru di zernio.com lalu ganti secret ZERNIO_API_KEY.')
        raise
    accs = r.get('accounts', r.get('data', r)) if isinstance(r, dict) else r
    return [a for a in (accs or []) if isinstance(a, dict)]


def first_question(caps):
    """question for the pinned/first comment: the first question in the captions, else a channel default"""
    for k in ('tiktok', 'instagram', 'youtube'):
        for m in re.finditer(r'[^.!?\n#]*\?', caps.get(k) or ''):
            q = m.group(0).strip(' -:"')
            if 12 <= len(q) <= 200 and not q.lower().startswith(('judul', 'http')):
                return q + ' 👇'
    return os.environ.get('KOMENTAR_PERTAMA') or 'Kalau kamu jadi Dimas, kamu pilih yang mana? Komen di bawah 👇'


def zernio(video_url, caps, title, cover_url=None, key=None, only=None, skip=()):
    """post to every account connected to this Zernio key; only = allowed platforms, skip = platforms handled elsewhere"""
    key = key or os.environ.get('ZERNIO_API_KEY')
    if not key:
        log('Zernio dilewati: secret ZERNIO_API_KEY belum diisi.')
        return {}
    yt = caps.get('youtube', '')
    m = re.match(r'\s*Judul:\s*(.+)', yt)
    yt_title = (m.group(1).strip() if m else title)[:100]
    yt_desc = yt[m.end():].strip() if m else yt
    done = {}
    accs = zernio_accounts(key)
    for a in accs:
        plat, aid = (a.get('platform') or '').lower(), a.get('_id') or a.get('id')
        if not aid or plat not in ('tiktok', 'instagram', 'youtube', 'facebook', 'threads'):
            continue
        if (only and plat not in only) or plat in skip:
            log(f'Zernio: {plat} (@{a.get("username", "")}) dilewati untuk key ini.')
            continue
        cap = {'tiktok': caps.get('tiktok'), 'instagram': caps.get('instagram'), 'youtube': yt_desc}.get(plat) or caps.get('instagram') or caps.get('tiktok', '')
        target = {'platform': plat, 'accountId': aid}
        if plat == 'youtube':
            target['platformSpecificData'] = {'title': yt_title, 'visibility': 'public', 'madeForKids': False}
        body = {'content': cap[:2200], 'mediaItems': [{'type': 'video', 'url': video_url}], 'platforms': [target], 'publishNow': True}
        if plat in ('instagram', 'youtube') and os.environ.get('KOMENTAR_PERTAMA', '') != 'mati':   # first comment = question (pinned on YouTube): gives viewers an easy reason to reply
            body['firstComment'] = first_question(caps)
        if plat == 'tiktok':
            body['tiktokSettings'] = {'privacy_level': os.environ.get('TIKTOK_PRIVACY', 'PUBLIC_TO_EVERYONE'), 'allow_comment': True,
                                      'allow_duet': True, 'allow_stitch': True, 'content_preview_confirmed': True, 'express_consent_given': True}
        if plat == 'tiktok' and cover_url:   # episode thumbnail (1080x1920, same ratio as the video) as TikTok cover
            body['tiktokSettings']['video_cover_image_url'] = cover_url
        if plat == 'instagram' and cover_url:   # Reel cover (must be set at publish time; cannot be changed later)
            target['platformSpecificData'] = {**target.get('platformSpecificData', {}), 'instagramThumbnail': cover_url}
        try:
            try:
                r = http(ZAPI + '/posts', data=json.dumps(body).encode(), headers={'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'})
            except RuntimeError as e:
                if not cover_url or str(e).startswith(('401', '403')):
                    raise
                log(f'Cover gambar ditolak {plat}, posting tanpa cover kustom:', str(e)[:200])
                if plat == 'tiktok':
                    body['tiktokSettings'].pop('video_cover_image_url', None)
                    body['tiktokSettings']['video_cover_timestamp_ms'] = 1000
                body['mediaItems'][0].pop('thumbnail', None)
                (target.get('platformSpecificData') or {}).pop('instagramThumbnail', None)
                r = http(ZAPI + '/posts', data=json.dumps(body).encode(), headers={'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'})
            post = r.get('post', r)
            st = ((post.get('platforms') or [{}])[0]).get('status') or post.get('status', 'terkirim')
            url = ((post.get('platforms') or [{}])[0]).get('platformPostUrl', '')
            done[plat] = f'{st} {url}'.strip()
            if plat == 'youtube' and cover_url and post.get('_id'):   # thumbnail set after publishing: a failure here never touches the upload
                try:
                    http(f'{ZAPI}/posts/{post["_id"]}/update-metadata', data=json.dumps({'platform': 'youtube', 'thumbnailUrl': cover_url}).encode(),
                         headers={'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'})
                    log('YouTube: thumbnail kustom terpasang')
                except Exception as e:
                    log('YouTube: thumbnail kustom belum bisa dipasang (channel perlu verifikasi HP di youtube.com/verify):', str(e)[:160])
            log(f'Zernio {plat} (@{a.get("username", "")}): {done[plat]}')
        except Exception as e:
            done[plat] = 'GAGAL'
            done.setdefault('_errors', []).append(f'Zernio {plat}: {e}')   # keep going: other platforms still get posted
    if not done and not accs:
        log('Zernio: belum ada akun terhubung. Hubungkan TikTok/Instagram/YouTube di dashboard zernio.com.')
    return done


# ---------------------------------------------------------------- Instagram Reels
def instagram(video_url, caption):
    uid, tok = os.environ.get('IG_USER_ID'), os.environ.get('IG_ACCESS_TOKEN')
    if not (uid and tok):
        log('Instagram dilewati: secret IG_USER_ID / IG_ACCESS_TOKEN belum diisi.')
        return None
    # Instagram-Login tokens start with IGAA and use graph.instagram.com; Facebook-Login tokens use graph.facebook.com.
    host = os.environ.get('IG_GRAPH_HOST') or ('graph.instagram.com' if tok.startswith('IG') else 'graph.facebook.com')
    base = f'https://{host}/v23.0'
    c = http(f'{base}/{uid}/media', {'media_type': 'REELS', 'video_url': video_url, 'caption': caption[:2200],
                                     'share_to_feed': 'true', 'access_token': tok})
    cid = c['id']
    log('Instagram: container', cid, '- menunggu video diproses...')
    for _ in range(60):   # up to ~10 min
        time.sleep(10)
        st = http(f'{base}/{cid}?fields=status_code,status&access_token={tok}')
        code = st.get('status_code')
        if code == 'FINISHED':
            break
        if code in ('ERROR', 'EXPIRED'):
            raise RuntimeError(f"Instagram menolak video: {st.get('status')}")
    else:
        raise RuntimeError('Instagram: video belum selesai diproses setelah 10 menit.')
    p = http(f'{base}/{uid}/media_publish', {'creation_id': cid, 'access_token': tok})
    link = ''
    try:
        link = http(f"{base}/{p['id']}?fields=permalink&access_token={tok}").get('permalink', '')
    except Exception:
        pass
    log('Instagram: Reels terbit', p['id'], link)
    return link or p['id']


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--tag', default='')
    ap.add_argument('--cek', action='store_true', help='hanya cek API key Zernio + akun yang terhubung, tanpa posting')
    ap.add_argument('--uji-email', action='store_true', help='kirim email notifikasi uji, tanpa posting')
    ap.add_argument('--tanpa-telegram', action='store_true')
    ap.add_argument('--tanpa-instagram', action='store_true')
    ap.add_argument('--tanpa-zernio', action='store_true')
    a = ap.parse_args()
    if a.uji_email:
        notify('Uji notifikasi email Dimas Narik', 'Kalau email ini masuk, notifikasi "sudah tayang" dan "upload gagal" Dimas Narik juga akan masuk ke alamat ini.')
        return
    if a.cek:
        keys = [(n, os.environ.get(n)) for n in ('ZERNIO_API_KEY', 'ZERNIO_YT_API_KEY') if os.environ.get(n)]
        if not keys:
            sys.exit('Secret ZERNIO_API_KEY / ZERNIO_YT_API_KEY belum diisi.')
        for name, key in keys:
            accs = zernio_accounts(key)
            log(f'{name}:')
            for x in accs:
                log(f"- {x.get('platform')}: @{x.get('username') or x.get('displayName', '')} (id {x.get('_id') or x.get('id')})")
            log(f'  OK, {len(accs)} akun terhubung.' if accs else '  key OK, tapi belum ada akun terhubung di dashboard Zernio.')
        return
    if not a.tag:
        sys.exit('--tag wajib diisi')

    rel = release(a.tag)
    assets = {x['name']: x['browser_download_url'] for x in rel.get('assets', [])}
    mp4 = next((n for n in assets if n.endswith('.mp4')), None)
    if not mp4:
        sys.exit(f'Release {a.tag} tidak punya video .mp4')
    thumb_name = next((n for n in assets if n.endswith('_thumbnail.png')), None)
    cap_text = ''
    if 'captions.md' in assets:
        cap_text = open(download(assets['captions.md'], '/tmp/captions.md'), encoding='utf-8').read()
    caps = captions(cap_text or rel.get('body', ''))
    log('Release:', rel.get('name'), '| video:', mp4)

    errors = []
    if not a.tanpa_telegram and not (os.environ.get('TELEGRAM_BOT_TOKEN') and os.environ.get('TELEGRAM_CHAT_ID')):
        log('Telegram dilewati: secret TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID belum diisi.')
    elif not a.tanpa_telegram:
        try:
            video = download(assets[mp4], '/tmp/' + mp4)
            thumb = download(assets[thumb_name], '/tmp/thumb.png') if thumb_name else None
            telegram(video, thumb, caps, rel.get('name', a.tag), rel.get('html_url', ''))
        except Exception as e:
            errors.append(f'Telegram: {e}')
    posted = {}
    if not a.tanpa_zernio:
        try:
            yt_key = os.environ.get('ZERNIO_YT_API_KEY')   # shared YouTube channel (also used by Arsip Bumi) in its own Zernio account
            only = {p.strip().lower() for p in (os.environ.get('ZERNIO_PLATFORMS') or '').split(',') if p.strip()} or None
            cover = assets.get(thumb_name) if thumb_name else None   # permanent link: Zernio may fetch later if queued
            if os.environ.get('ZERNIO_API_KEY'):
                posted = zernio(assets[mp4], caps, rel.get('name', a.tag), cover, only=only, skip=('youtube',) if yt_key else ())
                errors += posted.pop('_errors', [])
            if yt_key and (not only or 'youtube' in only):
                zr = zernio(assets[mp4], caps, rel.get('name', a.tag), cover, key=yt_key, only={'youtube'})
                errors += [x.replace('Zernio', 'Zernio (key YouTube)') for x in zr.pop('_errors', [])]
                posted.update(zr)
        except Exception as e:
            errors.append(str(e))
        if posted and os.environ.get('TELEGRAM_BOT_TOKEN') and os.environ.get('TELEGRAM_CHAT_ID'):
            http(f"https://api.telegram.org/bot{os.environ['TELEGRAM_BOT_TOKEN']}/sendMessage",
                 {'chat_id': os.environ['TELEGRAM_CHAT_ID'], 'text': '✅ Diposting otomatis:\n' + '\n'.join(f'{k}: {v}' for k, v in posted.items())})
    if not a.tanpa_instagram and 'instagram' not in posted:
        try:
            link = instagram(final_url(assets[mp4]), caps.get('instagram') or caps.get('tiktok', ''))
            if link:
                posted['instagram'] = link
            if link and os.environ.get('TELEGRAM_BOT_TOKEN') and os.environ.get('TELEGRAM_CHAT_ID'):
                http(f"https://api.telegram.org/bot{os.environ['TELEGRAM_BOT_TOKEN']}/sendMessage",
                     {'chat_id': os.environ['TELEGRAM_CHAT_ID'], 'text': f'✅ Sudah tayang di Instagram Reels: {link}'})
        except Exception as e:
            errors.append(f'Instagram: {e}')

    done_ok = {k: v for k, v in posted.items() if v and not str(v).startswith('GAGAL')}
    if done_ok:
        notify(f"✅ Dimas Narik {rel.get('name', a.tag)} sudah tayang", '\n'.join(f'- {k}: {v}' for k, v in done_ok.items()) + ''.join(f'\n- GAGAL {e}' for e in errors) + f"\n\nRelease: {rel.get('html_url', '')}")
    summary = os.environ.get('GITHUB_STEP_SUMMARY')
    if summary:
        with open(summary, 'a') as f:
            f.write(f"### Upload {a.tag}\n" + ('\n'.join('- ❌ ' + e for e in errors) or '- ✅ selesai') + '\n')
    if errors:
        for e in errors:
            log('GAGAL', e)
        sys.exit(1)


if __name__ == '__main__':
    main()
