"""shared paths, config, catalog, small helpers"""
import json, os, re, subprocess, sys, time
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENGINE = os.path.join(ROOT, 'engine')
SERIES = os.environ.get('SERIES', 'komentar')   # komentar | harian
EPDIR = os.path.join(ROOT, 'episodes' if SERIES == 'komentar' else 'episodes_harian')
WORK = os.path.join(ROOT, 'work')
LABEL = {'komentar': ('K', 'komentar', 'Komentar #'), 'harian': ('Ep', 'harian', 'Episode ')}[SERIES]
CATALOG = json.load(open(os.path.join(ENGINE, 'src', 'catalog.json')))
_cfg = json.load(open(os.path.join(ROOT, 'config', 'channel.json')))
def cfg(key, default=None):
    env = os.environ.get('AB_' + key.upper())
    if env not in (None, ''):
        try: return json.loads(env)
        except Exception: return env
    return _cfg.get(key, default)
def log(*a): print('[dimas-narik]', *a, flush=True)
def run(cmd, **kw):
    log('$', ' '.join(cmd) if isinstance(cmd, list) else cmd)
    r = subprocess.run(cmd, **kw)
    if r.returncode != 0: raise SystemExit(f'command failed ({r.returncode}): {cmd}')
    return r
def epname(n): return f'ep{int(n):03d}'
def ep_path(n, *p): return os.path.join(EPDIR, epname(n), *p)
def load_index():
    p = os.path.join(EPDIR, 'index.json')
    return json.load(open(p)) if os.path.exists(p) else {'episodes': {}}
def save_index(ix):
    os.makedirs(EPDIR, exist_ok=True)
    json.dump(ix, open(os.path.join(EPDIR, 'index.json'), 'w'), indent=1, ensure_ascii=False)
def set_status(n, **kv):
    ix = load_index(); e = ix['episodes'].setdefault(str(int(n)), {}); e.update(kv); e['updated'] = time.strftime('%Y-%m-%d %H:%M:%S'); save_index(ix); return e
def slug(s): return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')[:40] or 'episode'
def safe_name(s): return re.sub(r'[^\w \-.]', '', s, flags=re.UNICODE).strip()[:60]
def gh_output(**kv):
    p = os.environ.get('GITHUB_OUTPUT')
    for k, v in kv.items():
        log(f'output {k}={v}')
        if p:
            with open(p, 'a') as f: f.write(f'{k}={v}\n')

def gh_available():
    return bool(os.environ.get('GITHUB_ACTIONS') and os.environ.get('GH_TOKEN'))
def gh(*args, check=False, input=None):
    """run GitHub CLI; returns stdout ('' on failure unless check)"""
    if not gh_available(): return ''
    r = subprocess.run(['gh', *args], capture_output=True, text=True, input=input)
    if r.returncode != 0:
        log('gh gagal:', ' '.join(args[:3]), r.stderr[:300])
        if check: raise SystemExit('gh gagal')
        return ''
    return r.stdout.strip()
def repo_url():
    return f"{os.environ.get('GITHUB_SERVER_URL', 'https://github.com')}/{os.environ.get('GITHUB_REPOSITORY', '')}"
