"""End-of-day email: collect today's 'balasan-*' artifacts (written by balas_komentar.py in automatic mode)
and send one summary of every comment the bot answered in the last 24 hours. Nothing to report -> no email."""
import datetime, io, json, os, sys, urllib.request, zipfile
sys.path.insert(0, os.path.dirname(__file__))

REPO = os.environ['GITHUB_REPOSITORY']; TOK = os.environ['GH_TOKEN']; CHANNEL = os.environ.get('BALAS_CHANNEL', 'Channel')
H = {'Authorization': 'Bearer ' + TOK, 'Accept': 'application/vnd.github+json'}

def get(url, raw=False):
    with urllib.request.urlopen(urllib.request.Request(url, headers=H), timeout=60) as r:
        return r.read() if raw else json.load(r)

since = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=24)
items, page = [], 1
while True:
    d = get(f'https://api.github.com/repos/{REPO}/actions/artifacts?per_page=100&page={page}&name=')
    arts = d.get('artifacts') or []
    for a in arts:
        if not a['name'].startswith('balasan-') or a.get('expired'): continue
        if datetime.datetime.fromisoformat(a['created_at'].replace('Z', '+00:00')) < since: continue
        z = zipfile.ZipFile(io.BytesIO(get(a['archive_download_url'], raw=True)))
        for n in z.namelist():
            items += [json.loads(l) for l in z.read(n).decode().splitlines() if l.strip()]
    if len(arts) < 100 or page >= 5: break
    page += 1
print(f'{len(items)} balasan dalam 24 jam terakhir')
if not items: sys.exit(0)
items.sort(key=lambda x: x.get('waktu', ''))
per = {}
for x in items: per[x.get('platform', '?')] = per.get(x.get('platform', '?'), 0) + 1
body = (f"Hari ini bot membalas {len(items)} komentar ({', '.join(f'{k} {v}' for k, v in per.items())}).\n\n"
        + '\n'.join(f"- {x.get('waktu', '')[11:16]} UTC · **{x.get('platform')}** · @{x.get('user')}: “{x.get('komentar', '')[:160]}”\n  → {x.get('balasan')}\n  {x.get('url') or ''}" for x in items))
import upload
upload.notify(f'💬 {CHANNEL}: {len(items)} komentar dibalas hari ini', body)
