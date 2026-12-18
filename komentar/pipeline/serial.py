"""Read the main Dimas Narik serial (Google Sheet 'Checklist_Episode', same as scripts/pipeline.mjs)
so a comment reply continues the episode that was commented on."""
import json, os, re, requests
from common import log

COL = dict(episode=0, hari=1, arc=2, tanggal=3, tema=4, judul=5, awal=6, akhir=7, teaser=8, status=9, link=14, caption=15, catatan=16, views=17, likes=18)

def _token(write=False):
    raw = os.environ.get('GOOGLE_SERVICE_ACCOUNT_JSON', '').strip()
    if not raw: return None
    from google.oauth2 import service_account
    from google.auth.transport.requests import Request
    c = service_account.Credentials.from_service_account_info(json.loads(raw), scopes=['https://www.googleapis.com/auth/spreadsheets' if write else 'https://www.googleapis.com/auth/spreadsheets.readonly'])
    c.refresh(Request()); return c.token

def _num(v):
    d = re.sub(r'\D', '', str(v or '')); return int(d) if d else None

def rupiah(v):
    n = _num(v); return f"Rp {n:,}".replace(',', '.') if n is not None else '-'

def rows():
    sid = os.environ.get('SPREADSHEET_ID', '').strip()
    tok = _token()
    if not sid or not tok: log('Sheet serial tidak dibaca (SPREADSHEET_ID / GOOGLE_SERVICE_ACCOUNT_JSON kosong)'); return []
    sheet = os.environ.get('SHEET_NAME') or 'Checklist_Episode'
    r = requests.get(f'https://sheets.googleapis.com/v4/spreadsheets/{sid}/values/{requests.utils.quote(sheet)}!A2:S20000', headers={'Authorization': f'Bearer {tok}'}, timeout=60)
    r.raise_for_status(); return r.json().get('values', [])

def g(row, k):
    i = COL[k]; return str(row[i]).strip() if i < len(row) and row[i] is not None else ''

def context(ep_ref=''):
    """-> dict for the prompt, or None. ep_ref = episode number the comment was posted on; empty = latest generated episode."""
    try: rs = rows()
    except Exception as e: log('Sheet serial gagal dibaca:', e); return None
    if not rs: return None
    want = _num(ep_ref)
    idx = None
    if want:
        idx = next((i for i, r in enumerate(rs) if _num(g(r, 'episode')) == want), None)
        if idx is None: log(f'Episode {want} tidak ada di Sheet, pakai episode terbaru')
    if idx is None:
        done = [i for i, r in enumerate(rs) if g(r, 'status').lower() in ('generated', 'done', 'uploaded', 'published', 'posted') or g(r, 'link')]
        idx = done[-1] if done else None
    if idx is None: return None
    r = rs[idx]
    prev = [rs[i] for i in range(max(0, idx - 3), idx)]
    nxt = rs[idx + 1] if idx + 1 < len(rs) else None
    ctx = {
        'episode': _num(g(r, 'episode')) or idx + 1, 'judul': g(r, 'judul'), 'tema': g(r, 'tema'), 'arc': g(r, 'arc'),
        'awal': rupiah(g(r, 'awal')), 'akhir': rupiah(g(r, 'akhir')), 'teaser': g(r, 'teaser'),
        'catatan': re.sub(r'\|\|\s*Model:.*$', '', g(r, 'catatan'))[:300], 'caption': g(r, 'caption')[:200],
        'sebelumnya': [f"Ep {_num(g(p, 'episode'))}: {g(p, 'judul')} - {g(p, 'tema')}" for p in prev],
        'berikutnya': (f"Ep {_num(g(nxt, 'episode'))}: {g(nxt, 'judul') or g(nxt, 'tema')}" if nxt else ''),
    }
    log(f"Episode yang dikomentari: Ep {ctx['episode']} - {ctx['judul'] or ctx['tema']}")
    return ctx


def sheet_name(): return os.environ.get('SHEET_NAME') or 'Checklist_Episode'

def write(cell_range, values):
    """write a row range like 'J12:Q12' (values = list of cells)"""
    sid = os.environ.get('SPREADSHEET_ID', '').strip(); tok = _token(True)
    if not sid or not tok: return
    r = requests.put(f'https://sheets.googleapis.com/v4/spreadsheets/{sid}/values/{requests.utils.quote(sheet_name())}!{cell_range}', params={'valueInputOption': 'USER_ENTERED'},
                     headers={'Authorization': f'Bearer {tok}'}, json={'values': [values]}, timeout=60)
    r.raise_for_status()

def append(values):
    """append rows (list of lists) under the last row of the episode sheet"""
    sid = os.environ.get('SPREADSHEET_ID', '').strip(); tok = _token(True)
    if not sid or not tok: return False
    r = requests.post(f'https://sheets.googleapis.com/v4/spreadsheets/{sid}/values/{requests.utils.quote(sheet_name())}!A1:S1:append',
                      params={'valueInputOption': 'USER_ENTERED', 'insertDataOption': 'INSERT_ROWS'},
                      headers={'Authorization': f'Bearer {tok}'}, json={'values': values}, timeout=60)
    r.raise_for_status(); return True

def plan_rows(rs, today, keep=5):
    """rows to add so there are always `keep` upcoming episodes (Draft/Ready, not generated yet).
    One episode per day after the last planned date; theme/title left empty for the AI to choose."""
    import datetime as dt
    upcoming = [r for r in rs if g(r, 'status') in ('Draft', 'Ready') and not g(r, 'link')]
    need = keep - len(upcoming)
    if need <= 0 or not rs: return []
    last = next((r for r in reversed(rs) if _num(g(r, 'episode'))), rs[-1])
    n = _num(g(last, 'episode')) or len(rs)
    hari = _num(g(last, 'hari'))
    dates = [g(r, 'tanggal') for r in rs if re.match(r'\d{4}-\d{2}-\d{2}$', g(r, 'tanggal'))]
    try: d = max(dt.date.fromisoformat(max(dates)), dt.date.fromisoformat(today) - dt.timedelta(days=1))
    except Exception: d = dt.date.fromisoformat(today) - dt.timedelta(days=1)
    out = []
    for i in range(1, need + 1):
        d += dt.timedelta(days=1)
        row = [''] * 17
        row[COL['episode']] = f'Ep {n + i}' if str(g(last, 'episode')).lower().startswith('ep') else n + i
        row[COL['hari']] = (hari + i) if hari is not None else ''
        row[COL['arc']] = g(last, 'arc')
        row[COL['tanggal']] = d.isoformat()
        row[COL['status']] = 'Draft'
        row[COL['catatan']] = 'otomatis: tema & judul dipilih AI'
        out.append(row)
    return out

def mark_generated(row_num, link, caption, note):
    write(f'J{row_num}:Q{row_num}', ['Generated', True, True, True, False, link, caption, note[:480]])

def arc_target(arc, ep_num):
    try:
        sid = os.environ.get('SPREADSHEET_ID', '').strip(); tok = _token()
        arc_sheet = os.environ.get('ARC_SHEET_NAME') or 'Roadmap_Arc'
        r = requests.get(f'https://sheets.googleapis.com/v4/spreadsheets/{sid}/values/{requests.utils.quote(arc_sheet)}!A2:D200', headers={'Authorization': f'Bearer {tok}'}, timeout=60)
        for row in r.json().get('values', []):
            if row and str(row[0]).strip() == str(arc).strip() and len(row) > 3 and _num(row[3]): return _num(row[3])
    except Exception as e: log('Roadmap_Arc tidak terbaca:', e)
    for lim, t in [(60, 5_000_000), (150, 15_000_000), (240, 6_000_000), (330, 9_000_000), (420, 12_000_000), (510, 20_000_000), (600, 15_000_000)]:
        if ep_num <= lim: return t
    return 50_000_000
