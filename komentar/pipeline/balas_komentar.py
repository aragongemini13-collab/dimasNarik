"""Reply to viewer comments in the channel's own voice (Zernio inbox + Gemini). Raises engagement: commenters who get
an answer come back, and every reply counts as a comment for the algorithm.
BALAS_MODE=draf (default): no replies are posted; suggested replies are sent to the owner's email (GitHub issue).
BALAS_MODE=otomatis: replies are posted (max BALAS_MAX per run) and the comment is liked when the platform allows.
Skips: own comments, comments the channel already answered, spam/promo/toxic/sensitive ones (the model answers SKIP)."""
import json, os, re, sys, time, datetime, urllib.request, urllib.error
sys.path.insert(0, os.path.dirname(__file__))
import gemini

Z = 'https://zernio.com/api/v1'
MODE = (os.environ.get('BALAS_MODE') or 'draf').strip().lower()
MAXN = int(os.environ.get('BALAS_MAX') or 20)
CHANNEL = os.environ.get('BALAS_CHANNEL', 'Arsip Bumi')
PERSONA = os.environ.get('BALAS_PERSONA', '')
YT_MATCH = re.compile(os.environ.get('BALAS_YT_MATCH') or '.', re.I)   # shared YouTube channel: only this channel's videos
DAYS = int(os.environ.get('BALAS_HARI') or 14)

def req(url, key, body=None, headers=None):
    h = {'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json', **(headers or {})}
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data=json.dumps(body).encode() if body is not None else None, headers=h), timeout=60) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            msg = e.read().decode()[:300]
            if e.code == 429: time.sleep(int(e.headers.get('Retry-After') or 31)); continue
            raise RuntimeError(f'{e.code} {msg}')
    raise RuntimeError('429 terus')

def reply_text(post, c):
    prompt = f"""{PERSONA}
Kamu admin akun "{CHANNEL}" yang membalas komentar penonton di video ini.
Isi video (caption): {post.get('content', '')[:600]}
Komentar dari {c['from'].get('username') or c['from'].get('name') or 'penonton'}: "{c.get('message', '')[:500]}"
Tulis SATU balasan pendek (maks 140 huruf), bahasa Indonesia santai, hangat, nyambung dengan komentarnya, boleh 1 emoji.
Kalau pas, akhiri dengan pertanyaan balik singkat supaya dia membalas lagi. Jangan promosi, jangan minta follow, jangan janji apa pun,
jangan sebut AI. JANGAN mengarang kejadian, tokoh, tempat, atau angka yang tidak ada di caption video; kalau penonton bertanya hal yang tidak kamu tahu dari caption, jawab umum dan ramah (mis. ajak nonton episode berikutnya) tanpa mengarang.
Kalau komentarnya spam, promosi/link, kasar, SARA, politik, menyinggung bencana/korban secara tidak pantas, atau tidak bisa dipahami: jawab persis SKIP.
Jawab hanya teks balasannya."""
    t = gemini.generate(prompt, temperature=0.8, max_tokens=1024)
    t = (t[0] if isinstance(t, tuple) else t).strip().strip('"')
    return None if not t or t.upper().startswith('SKIP') else t[:220]

def answered(c):
    return any((r.get('from') or {}).get('isOwner') for r in c.get('replies') or [])

since = (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=DAYS)).strftime('%Y-%m-%dT00:00:00Z')
todo, seen = [], set()
for name in ('ZERNIO_API_KEY', 'ZERNIO_YT_API_KEY'):
    key = os.environ.get(name)
    if not key: continue
    cur = None
    while True:
        q = f'{Z}/inbox/comments?since={since}&limit=50&sortBy=date&sortOrder=desc' + (f'&cursor={cur}' if cur else '')
        try: d = req(q, key)
        except Exception as e: print('daftar post gagal:', e); break
        for sk in (d.get('meta') or {}).get('accountsSkipped') or []: print('akun dilewati Zernio:', json.dumps(sk)[:160])
        for p in d.get('data') or []:
            if p['id'] in seen or not p.get('commentCount'): continue
            seen.add(p['id'])
            if p.get('platform') == 'youtube' and name == 'ZERNIO_YT_API_KEY' and not YT_MATCH.search(p.get('content') or ''): continue
            if p.get('platform') == 'youtube' and name == 'ZERNIO_API_KEY' and os.environ.get('ZERNIO_YT_API_KEY'): continue
            try: cm = req(f"{Z}/inbox/comments/{p['id']}?accountId={p['accountId']}&limit=50", key)
            except Exception as e: print('komentar gagal', p.get('platform'), e); continue
            for c in cm.get('comments') or []:
                if (c.get('from') or {}).get('isOwner') or c.get('canReply') is False or answered(c) or c.get('isHidden'): continue
                todo.append((key, p, c))
        pg = d.get('pagination') or {}
        if not pg.get('hasMore') or not pg.get('nextCursor'): break
        cur = pg['nextCursor']
print(f'{len(todo)} komentar belum dibalas (mode {MODE})')
lines, done = [], 0
T0 = time.time()
for key, p, c in todo[:MAXN]:
    if time.time() - T0 > 25 * 60: print('batas waktu 25 menit, sisanya di jadwal berikutnya'); break
    try: t = reply_text(p, c)
    except Exception as e: print('gemini gagal:', e); continue
    who = (c.get('from') or {}).get('username') or (c.get('from') or {}).get('name') or '?'
    if not t: print(f'  lewati @{who}: {c.get("message", "")[:60]}'); continue
    if MODE == 'otomatis':
        try:
            req(f"{Z}/inbox/comments/{p['id']}", key, {'accountId': p['accountId'], 'message': t, 'commentId': c['id']}, {'Idempotency-Key': 'balas-' + c['id'][:60]})
            done += 1; print(f'  dibalas {p["platform"]} @{who}: {t}')
            with open(os.environ.get('BALAS_LOG', 'balasan.jsonl'), 'a') as fh:   # for the end-of-day email
                fh.write(json.dumps({'waktu': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='minutes'), 'platform': p['platform'], 'user': who,
                                     'komentar': c.get('message', '')[:300], 'balasan': t, 'url': c.get('url') or p.get('permalink')}, ensure_ascii=False) + '\n')
            if c.get('canLike'):
                try: req(f"{Z}/inbox/comments/{p['id']}/{c['id']}/like", key, {'accountId': p['accountId']})
                except Exception: pass
            time.sleep(3)
        except Exception as e: print(f'  gagal balas @{who}: {e}')
    lines.append(f"- **{p['platform']}** · @{who}: “{c.get('message', '')[:200]}”\n  → saran balasan: {t}\n  {c.get('url') or p.get('permalink') or ''}")
if lines and (MODE != 'otomatis' or os.environ.get('BALAS_EMAIL') == 'langsung'):   # automatic mode: one email at end of day (ringkasan_balasan.py)
    import upload
    title = (f'💬 {CHANNEL}: {done} komentar dibalas otomatis' if MODE == 'otomatis' else f'💬 {CHANNEL}: {len(lines)} komentar menunggu balasan')
    upload.notify(title, ('Balasan berikut sudah dikirim:\n\n' if MODE == 'otomatis' else 'Balas dalam 1 jam pertama biar engagement naik. Saran balasan (tinggal salin):\n\n') + '\n'.join(lines))
