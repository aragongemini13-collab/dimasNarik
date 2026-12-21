"""Gemini REST client with model fallback + auto-discovery (keeps working when model names change)."""
import json, os, re, time, requests
from common import cfg, log

API = 'https://generativelanguage.googleapis.com/v1beta'
def _key():
    k = os.environ.get('GEMINI_API_KEY', '').strip()
    if not k: raise SystemExit('GEMINI_API_KEY belum diisi (GitHub > Settings > Secrets)')
    return k

_discovered = None
EMERGENCY = ['gemini-2.5-flash']   # hanya dipakai kalau daftar model tidak bisa diambil sama sekali
_bad, _good = set(), []
NOSEARCH = set()   # models that answered only without Google Search (quota for search exhausted)

def _quota_detail(r):
    """short reason from a 429: which quota metric / limit"""
    try:
        err = r.json().get('error', {}); out = []
        for d in err.get('details', []):
            for v in d.get('violations', []) or []:
                out.append(f"{v.get('quotaMetric', '').split('/')[-1]} {v.get('quotaId', '')} limit={v.get('quotaValue', '?')}")
            if d.get('retryDelay'): out.append('retry ' + d['retryDelay'])
        return '; '.join(out)[:300] or err.get('message', '')[:160]
    except Exception:
        return r.text[:160]
EXCLUDED = re.compile(r'(embedding|tts|image|imagen|veo|audio|live|aqa|bisection|robotics|computer-use|customtools)', re.I)

def score(mid):
    """sama seperti scoreProModel di dimasNarik: ultra > pro > flash > flash-lite, versi terbaru, stabil > preview > exp"""
    m = re.match(r'^gemini-(\d+(?:\.\d+)?)', mid); ver = float(m.group(1)) if m else 0
    tier = 5 if 'ultra' in mid else 4 if '-pro' in mid else 1 if '-flash-lite' in mid else 2 if '-flash' in mid else 1
    stab = 0 if 'exp' in mid else 1 if 'preview' in mid else 2
    return tier * 1000 + ver * 100 + stab

def discover():
    global _discovered
    if _discovered is not None: return _discovered
    found = []
    try:
        r = requests.get(f'{API}/models', params={'key': _key(), 'pageSize': 200}, timeout=60); r.raise_for_status()
        for m in r.json().get('models', []):
            mid = m['name'].split('/')[-1]; acts = m.get('supportedGenerationMethods', [])
            if (not acts or 'generateContent' in acts) and re.match(r'^gemini-\d+(\.\d+)?-(ultra|pro|flash)', mid) and not EXCLUDED.search(mid): found.append(mid)
    except Exception as e:
        log('Gagal mengambil daftar model otomatis, memakai fallback list:', e)
    found.sort(key=score, reverse=True)
    _discovered = found; return found

def models():
    """otomatis dari model terbesar ke terkecil: ultra -> pro -> flash -> flash-lite (versi terbaru & stabil dulu).
    Tidak ada daftar tetap: semua diambil dari akun API key. Model yang gagal/kuota habis dilewati di panggilan berikutnya.
    Variable GEMINI_MODEL (opsional) hanya untuk memaksa satu model tertentu."""
    gm = os.environ.get('GEMINI_MODEL', '').strip()
    lst = [gm] if gm else (discover() or EMERGENCY)
    if os.environ.get('GEMINI_RINGAN') and not gm:   # short tasks (comment replies): fast flash models first, skip pro/ultra
        lst = [m for m in lst if '-flash' in m] or lst
    out = []; [out.append(m) for m in _good + lst if m not in out and m not in _bad]
    return out or lst

def generate(prompt, *, search=False, json_mode=False, temperature=0.7, system=None, max_tokens=16384):
    """returns (text, grounding_sources). tries each model, then discovered models."""
    body = {'contents': [{'role': 'user', 'parts': [{'text': prompt}]}], 'generationConfig': {'temperature': temperature, 'maxOutputTokens': max_tokens}}
    if system: body['systemInstruction'] = {'parts': [{'text': system}]}
    if search: body['tools'] = [{'google_search': {}}]
    if json_mode: body['generationConfig']['responseMimeType'] = 'application/json'
    tried = []; last = None
    cand = models(); log('Urutan prioritas model Gemini:', ' -> '.join(cand[:6]))
    for pool in (cand,):
        for m in pool:
            tried.append(m)
            for attempt in range(3):
                try:
                    r = requests.post(f'{API}/models/{m}:generateContent', params={'key': _key()}, json=body, timeout=600)
                    if r.status_code == 429:
                        detail = _quota_detail(r)
                        last = f'{m}: 429 {detail}'
                        if 'tools' in body and not body.get('_nosearch'):
                            # kuota pencarian Google habis? coba model yang sama tanpa Google Search
                            log(f'{m}: 429 dengan Google Search ({detail}); coba tanpa pencarian')
                            b2 = {k: v for k, v in body.items() if k != 'tools'}
                            r2 = requests.post(f'{API}/models/{m}:generateContent', params={'key': _key()}, json=b2, timeout=600)
                            if r2.status_code == 200:
                                r = r2; NOSEARCH.add(m)
                            else:
                                log(f'{m}: tanpa pencarian juga {r2.status_code} {_quota_detail(r2)}'); _bad.add(m); break
                        else:
                            quota_gone = 'exceeded your current quota' in r.text or 'limit: 0' in r.text or 'PerDay' in r.text
                            if quota_gone or attempt >= 1: log(f'{m}: kuota habis ({detail}), pindah model'); _bad.add(m); break
                            log(f'{m}: rate limit, tunggu 35 detik'); time.sleep(35); continue
                    if r.status_code in (500, 502, 503, 504):
                        last = f'{m}: {r.status_code} {r.text[:200]}'; log('retry', last); time.sleep(15 * (attempt + 1)); continue
                    if r.status_code != 200:
                        last = f'{m}: {r.status_code} {r.text[:300]}'; log('model gagal', last); _bad.add(m); break
                    j = r.json(); cands = j.get('candidates') or []
                    if not cands: last = f'{m}: kosong {str(j)[:200]}'; log(last); break
                    parts = cands[0].get('content', {}).get('parts', [])
                    text = ''.join(p.get('text', '') for p in parts if not p.get('thought'))
                    if not text.strip(): last = f'{m}: teks kosong'; log(last); break
                    gm = cands[0].get('groundingMetadata') or {}
                    src = [{'title': c.get('web', {}).get('title', ''), 'uri': c.get('web', {}).get('uri', '')} for c in gm.get('groundingChunks', []) if c.get('web')]
                    log(f'gemini ok: {m} ({len(text)} chars, {len(src)} sumber)')
                    if m not in _good: _good.insert(0, m)
                    return text, src
                except requests.RequestException as e:
                    last = f'{m}: {e}'; log('network', last); time.sleep(10)
    raise SystemExit(f'Semua model Gemini gagal (dicoba: {", ".join(tried)}). Terakhir: {last}. Jika semua 429: kuota harian API key habis / tidak ada kuota gratis; tunggu reset (sekitar 14.00-15.00 WIB) atau aktifkan billing di aistudio.google.com.')

def parse_json(text):
    t = text.strip()
    t = re.sub(r'^```(?:json)?\s*', '', t); t = re.sub(r'\s*```$', '', t)
    try: return json.loads(t)
    except Exception: pass
    a, b = t.find('{'), t.rfind('}')
    if a >= 0 and b > a: return json.loads(t[a:b + 1])
    raise ValueError('bukan JSON')
