"""Google Drive, same scheme as the dimasNarik repo (same secret names):
  - DRIVE_WEBHOOK_URL (Apps Script web app) is tried first for uploads: POST {fileName, mimeType, folderId, base64} -> {ok, viewUrl}
  - Drive API with OAuth (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET / GOOGLE_REFRESH_TOKEN) if set,
    else the service account (GOOGLE_SERVICE_ACCOUNT_JSON) for listing, downloading, folders (and uploads into a Shared Drive).
  - DRIVE_FOLDER_ID = root folder for Arsip Bumi (share it with the service account as Editor).
Old GDRIVE_* names still work."""
import base64, json, os, time, mimetypes, requests
from common import log

def env(*names):
    for n in names:
        v = os.environ.get(n, '').strip()
        if v: return v
    return ''
CID = lambda: env('GOOGLE_CLIENT_ID', 'GDRIVE_CLIENT_ID')
CSEC = lambda: env('GOOGLE_CLIENT_SECRET', 'GDRIVE_CLIENT_SECRET')
RTOK = lambda: env('GOOGLE_REFRESH_TOKEN', 'GDRIVE_REFRESH_TOKEN')
SAJ = lambda: env('GOOGLE_SERVICE_ACCOUNT_JSON', 'GDRIVE_SERVICE_ACCOUNT')
HOOK = lambda: env('DRIVE_WEBHOOK_URL')

API = 'https://www.googleapis.com/drive/v3'
UP = 'https://www.googleapis.com/upload/drive/v3'
_tok = {'v': None, 'exp': 0}
COMMON = {'supportsAllDrives': 'true'}

def oauth(): return bool(CID() and CSEC() and RTOK())
def enabled():
    if os.environ.get('NO_DRIVE'): return False   # semua hasil disimpan di GitHub
    return bool(oauth() or SAJ())

def token():
    if _tok['v'] and time.time() < _tok['exp'] - 60: return _tok['v']
    if oauth():
        r = requests.post('https://oauth2.googleapis.com/token', data={'client_id': CID(), 'client_secret': CSEC(), 'refresh_token': RTOK(), 'grant_type': 'refresh_token'}, timeout=60)
        if r.status_code != 200: raise SystemExit(f'Drive OAuth gagal: {r.text[:300]}')
        j = r.json(); _tok['v'] = j['access_token']; _tok['exp'] = time.time() + j.get('expires_in', 3000)
    else:
        from google.oauth2 import service_account
        from google.auth.transport.requests import Request
        info = json.loads(SAJ())
        c = service_account.Credentials.from_service_account_info(info, scopes=['https://www.googleapis.com/auth/drive'])
        c.refresh(Request()); _tok['v'] = c.token; _tok['exp'] = time.time() + 3000
    return _tok['v']

def H(): return {'Authorization': f'Bearer {token()}'}
def _q(s): return s.replace("\\", "\\\\").replace("'", "\\'")

def list_files(folder_id, q_extra=''):
    out, page = [], None
    while True:
        p = {'q': f"'{folder_id}' in parents and trashed = false{q_extra}", 'fields': 'nextPageToken, files(id,name,mimeType,size,modifiedTime)', 'pageSize': 200, 'includeItemsFromAllDrives': 'true', **COMMON}
        if page: p['pageToken'] = page
        r = requests.get(f'{API}/files', headers=H(), params=p, timeout=60); r.raise_for_status(); j = r.json()
        out += j.get('files', []); page = j.get('nextPageToken')
        if not page: return out

def folder(name, parent):
    hits = [f for f in list_files(parent, " and mimeType = 'application/vnd.google-apps.folder'") if f['name'] == name]
    if hits: return hits[0]['id']
    r = requests.post(f'{API}/files', headers=H(), params=COMMON, json={'name': name, 'mimeType': 'application/vnd.google-apps.folder', 'parents': [parent]}, timeout=60); r.raise_for_status()
    log('folder Drive dibuat:', name); return r.json()['id']

def find_folder_by_prefix(prefix, parent):
    for f in list_files(parent, " and mimeType = 'application/vnd.google-apps.folder'"):
        if f['name'].startswith(prefix): return f['id']
    return None

def upload_webhook(path, parent, name, mime):
    try:
        r = requests.post(HOOK(), json={'fileName': name, 'mimeType': mime, 'folderId': parent, 'base64': base64.b64encode(open(path, 'rb').read()).decode()}, timeout=900)
        try: j = r.json()
        except Exception: log(f'webhook membalas bukan JSON (HTTP {r.status_code}); cek Web App "Who has access: Anyone" & URL /exec'); return None
        if j.get('ok') and j.get('viewUrl'): log('upload via webhook:', name); return j['viewUrl']
        log('webhook gagal:', str(j)[:200])
    except Exception as e: log('webhook error:', e)
    return None

def upload(path, parent, name=None, mime=None):
    name = name or os.path.basename(path); mime = mime or mimetypes.guess_type(path)[0] or 'application/octet-stream'
    if HOOK():
        url = upload_webhook(path, parent, name, mime)
        if url: return url
    existing = [f for f in list_files(parent) if f['name'] == name]
    size = os.path.getsize(path)
    meta = {'name': name} if existing else {'name': name, 'parents': [parent]}
    url = f"{UP}/files/{existing[0]['id']}" if existing else f'{UP}/files'
    method = 'PATCH' if existing else 'POST'
    r = requests.request(method, url, headers={**H(), 'X-Upload-Content-Type': mime, 'X-Upload-Content-Length': str(size), 'Content-Type': 'application/json; charset=UTF-8'}, params={'uploadType': 'resumable', **COMMON}, data=json.dumps(meta), timeout=60)
    r.raise_for_status(); loc = r.headers['Location']
    with open(path, 'rb') as f:
        r2 = requests.put(loc, headers={'Content-Length': str(size), 'Content-Type': mime}, data=f, timeout=1800)
    r2.raise_for_status(); fid = r2.json()['id']
    log('upload Drive:', name, f'({size // 1024} KB)'); return fid

def download(file_id, path):
    with requests.get(f'{API}/files/{file_id}', headers=H(), params={'alt': 'media', **COMMON}, stream=True, timeout=600) as r:
        r.raise_for_status()
        with open(path, 'wb') as f:
            for ch in r.iter_content(1 << 20): f.write(ch)
    return path

def root():
    """root folder: GDRIVE_FOLDER_ID secret, else 'Dimas Narik Komentar' in My Drive"""
    fid = env('DRIVE_FOLDER_ID', 'GDRIVE_FOLDER_ID')
    if fid: return fid
    return folder('Dimas Narik Komentar', 'root')

def link(fid): return f'https://drive.google.com/drive/folders/{fid}'
