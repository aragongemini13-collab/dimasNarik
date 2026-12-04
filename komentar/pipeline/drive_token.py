#!/usr/bin/env python3
"""Sekali saja, di komputer Anda: buat GDRIVE_REFRESH_TOKEN untuk GitHub Secrets.
1. Google Cloud Console > APIs & Services > aktifkan "Google Drive API".
2. Credentials > Create credentials > OAuth client ID > tipe "Desktop app". Salin Client ID + Client secret.
3. OAuth consent screen: User type External, tambahkan email Anda sebagai Test user, lalu PUBLISH (In production)
   supaya token tidak kedaluwarsa tiap 7 hari.
4. Jalankan:  python3 drive_token.py CLIENT_ID CLIENT_SECRET
   Buka link yang muncul, izinkan, lalu salin "code" dari alamat halaman yang gagal dibuka (http://localhost/?code=...).
Hasilnya: refresh token -> simpan sebagai secret GDRIVE_REFRESH_TOKEN (plus GDRIVE_CLIENT_ID dan GDRIVE_CLIENT_SECRET)."""
import sys, urllib.parse, urllib.request, json
if len(sys.argv) < 3: sys.exit(__doc__)
cid, sec = sys.argv[1], sys.argv[2]
redirect = 'http://localhost'
url = 'https://accounts.google.com/o/oauth2/v2/auth?' + urllib.parse.urlencode({'client_id': cid, 'redirect_uri': redirect, 'response_type': 'code', 'scope': 'https://www.googleapis.com/auth/drive', 'access_type': 'offline', 'prompt': 'consent'})
print('\n1) Buka link ini di browser dan izinkan akses:\n\n' + url + '\n')
code = input('2) Tempel nilai "code" dari alamat http://localhost/?code=... : ').strip()
code = urllib.parse.unquote(code.split('code=')[-1].split('&')[0])
data = urllib.parse.urlencode({'code': code, 'client_id': cid, 'client_secret': sec, 'redirect_uri': redirect, 'grant_type': 'authorization_code'}).encode()
r = json.load(urllib.request.urlopen('https://oauth2.googleapis.com/token', data))
print('\nGDRIVE_REFRESH_TOKEN =', r.get('refresh_token') or r)
