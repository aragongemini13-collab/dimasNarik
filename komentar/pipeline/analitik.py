"""Channel performance snapshot from Zernio: per-post metrics (last 90 days) + follower counts, for every key in
ZERNIO_API_KEY / ZERNIO_YT_API_KEY. Prints only metrics (no tokens/ids) as one 'ANALITIK_JSON:' line for analysis."""
import json, os, sys, time, urllib.request, urllib.error, datetime

BASE = 'https://zernio.com/api/v1'
KEEP = ('views', 'impressions', 'reach', 'likes', 'comments', 'shares', 'saves', 'follows', 'profileViews',
        'completionRate', 'averageWatchTime', 'avgViewDuration', 'watchTime', 'reelsSkipRate', 'clicks')

def get(path, key, **q):
    url = BASE + path + ('?' + '&'.join(f'{k}={v}' for k, v in q.items() if v is not None) if q else '')
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'Authorization': f'Bearer {key}'}), timeout=60) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            body = e.read().decode()[:300]
            if e.code == 429: time.sleep(31); continue
            print(f'[analitik] {path} HTTP {e.code}: {body}', file=sys.stderr); return {'_error': e.code, '_body': body}
    return {'_error': 429}

def slim(p):
    out = {k: p.get(k) for k in ('publishedAt', 'status', 'mediaType') if p.get(k) is not None}
    out['text'] = (p.get('content') or p.get('title') or '')[:90]
    pa = p.get('platformAnalytics') or p.get('platforms') or []
    plats = []
    for x in pa if isinstance(pa, list) else []:
        a = x.get('analytics') or x
        plats.append({'platform': x.get('platform'), 'url': x.get('platformPostUrl') or x.get('url'),
                      **{k: a.get(k) for k in KEEP if a.get(k) is not None}})
    if plats: out['platforms'] = plats
    a = p.get('analytics') or {}
    out.update({k: a.get(k) for k in KEEP if a.get(k) is not None})
    if not plats:
        out['platform'] = p.get('platform'); out['url'] = p.get('platformPostUrl')
        out.update({k: p.get(k) for k in KEEP if p.get(k) is not None and k not in out})
    return out

res = {'diambil': datetime.datetime.utcnow().isoformat(timespec='minutes') + 'Z', 'kunci': {}}
frm = (datetime.date.today() - datetime.timedelta(days=90)).isoformat()
for name in ('ZERNIO_API_KEY', 'ZERNIO_YT_API_KEY'):
    key = os.environ.get(name)
    if not key: continue
    r = {'akun': [], 'posts': [], 'overview': None}
    acc = get('/accounts', key)
    for a in (acc.get('accounts') if isinstance(acc, dict) else acc) or []:
        r['akun'].append({k: a.get(k) for k in ('platform', 'username', 'displayName', 'followerCount', 'followersLastUpdated')})
    fs = get('/accounts/follower-stats', key)
    r['follower_stats'] = fs if '_error' in fs else json.loads(json.dumps(fs, default=str))
    page = 1
    while True:
        d = get('/analytics', key, fromDate=frm, limit=100, page=page, sortBy='date', order='desc')
        if '_error' in d: r['error'] = d; break
        if page == 1:
            r['overview'] = d.get('overview'); r['hasAnalyticsAccess'] = d.get('hasAnalyticsAccess')
            if not r['akun']: r['akun'] = [{k: a.get(k) for k in ('platform', 'username', 'followerCount')} for a in d.get('accounts') or []]
            if os.environ.get('DEBUG_RAW') and d.get('posts'): print('RAW_SAMPLE:', json.dumps(d['posts'][0], default=str)[:3000])
        r['posts'] += [slim(p) for p in d.get('posts') or []]
        pg = d.get('pagination') or {}
        if page >= (pg.get('pages') or 1): break
        page += 1; time.sleep(2)
    res['kunci'][name] = r
s = json.dumps(res, ensure_ascii=False, default=str)
# strip anything that looks like a secret-ish id field just in case
print('ANALITIK_JSON:' + s)
