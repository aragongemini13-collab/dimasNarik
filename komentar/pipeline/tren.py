"""Mesin ide: cari apa yang sedang naik SEBELUM naskah dibuat, lalu Gemini memilih ide yang paling cocok untuk channel.
Sumber gratis (tanpa API key): Google Trends Indonesia (RSS harian), Google News (RSS pencarian), Wikipedia
"hari ini dalam sejarah" (peringatan), artikel Wikipedia paling banyak dibaca kemarin, dan video terlaris channel
sendiri (Zernio, kalau key ada). Setiap sumber boleh gagal; mesin tetap jalan dengan sisanya.
Channel: TREN_CHANNEL = arsip | dimas.  CLI: python3 tren.py  -> cetak laporan + ide terpilih."""
import datetime, html, json, os, re, sys, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
sys.path.insert(0, os.path.dirname(__file__))

UA = {'User-Agent': 'ArsipBumiBot/1.0 (github actions; edukasi)'}
WIB = datetime.timezone(datetime.timedelta(hours=7))

def _get(url, timeout=25):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
        return r.read()

def _safe(fn, *a):
    try: return fn(*a)
    except Exception as e: print(f'[tren] {fn.__name__} gagal: {str(e)[:120]}'); return []

def google_trends(geo='ID'):
    root = ET.fromstring(_get(f'https://trends.google.com/trending/rss?geo={geo}'))
    ns = {'ht': 'https://trends.google.com/trending/rss'}
    out = []
    for it in root.iter('item'):
        t = it.findtext('title'); tr = it.findtext('ht:approx_traffic', default='', namespaces=ns)
        news = [html.unescape(n.findtext('ht:news_item_title', default='', namespaces=ns)) for n in it.findall('ht:news_item', ns)][:2]
        out.append(f'{t} ({tr} pencarian) — ' + ' / '.join(news))
    return out[:25]

def google_news(q, n=10):
    root = ET.fromstring(_get('https://news.google.com/rss/search?' + urllib.parse.urlencode({'q': q + ' when:3d', 'hl': 'id', 'gl': 'ID', 'ceid': 'ID:id'})))
    return [html.unescape(it.findtext('title') or '') for it in root.iter('item')][:n]

def wiki_onthisday(days=7):
    out, today = [], datetime.datetime.now(WIB).date()
    for k in range(days):
        d = today + datetime.timedelta(days=k)
        for lang in ('id', 'en'):
            try: data = json.loads(_get(f'https://{lang}.wikipedia.org/api/rest_v1/feed/onthisday/events/{d.month:02d}/{d.day:02d}'))
            except Exception: continue
            for ev in data.get('events', [])[:40]:
                out.append(f"{d.day:02d}/{d.month:02d} ({'hari ini' if k == 0 else f'{k} hari lagi'}) tahun {ev.get('year')}: {ev.get('text', '')[:170]}")
            break
    return out

def wiki_top(lang='id'):
    d = datetime.datetime.now(datetime.timezone.utc).date() - datetime.timedelta(days=2)   # yesterday is often not published yet
    data = json.loads(_get(f'https://wikimedia.org/api/rest_v1/metrics/pageviews/top/{lang}.wikipedia/all-access/{d.year}/{d.month:02d}/{d.day:02d}'))
    skip = re.compile(r'^(Halaman_Utama|Main_Page|Istimewa:|Special:|Wikipedia:|Berkas:|Portal:|Kategori:|Pencarian|Search)', re.I)
    arts = [a for a in data['items'][0]['articles'] if not skip.search(a['article'])]
    return [f"{a['article'].replace('_', ' ')} ({a['views']} dibaca)" for a in arts[:30]]

def own_winners():
    key = os.environ.get('ZERNIO_API_KEY')
    if not key: return []
    frm = (datetime.date.today() - datetime.timedelta(days=45)).isoformat()
    req = urllib.request.Request(f'https://zernio.com/api/v1/analytics?fromDate={frm}&limit=100&sortBy=views&order=desc', headers={'Authorization': 'Bearer ' + key})
    posts = json.load(urllib.request.urlopen(req, timeout=60)).get('posts') or []
    out = []
    for p in posts[:40]:
        a = p.get('analytics') or {}
        out.append((a.get('views') or 0, a.get('likes') or 0, a.get('comments') or 0, a.get('shares') or 0, (p.get('content') or '').split('\n')[0][:90]))
    out.sort(reverse=True)
    top = [f'{v} views, {l} like, {c} komentar, {s} share: {t}' for v, l, c, s, t in out[:6]]
    low = [f'{v} views: {t}' for v, l, c, s, t in out[-4:]]
    return ['TERLARIS: ' + x for x in top] + ['PALING SEPI: ' + x for x in low]

CH = os.environ.get('TREN_CHANNEL', 'arsip').lower()
NEWSQ = {'arsip': ['bencana alam', 'gempa', 'gunung meletus', 'penemuan fosil', 'sejarah'],
         'dimas': ['ojol', 'driver ojek online', 'tarif ojol', 'macet Jakarta', 'harga BBM', 'cuaca Jakarta']}

def collect():
    sig = {'google_trends': _safe(google_trends)}
    sig['berita'] = [f'[{q}] {t}' for q in NEWSQ['dimas' if CH == 'dimas' else 'arsip'] for t in _safe(google_news, q, 6)]
    if CH != 'dimas':
        sig['peringatan_7_hari'] = _safe(wiki_onthisday)
        sig['wikipedia_terpopuler'] = _safe(wiki_top)
    sig['performa_channel'] = _safe(own_winners)
    return sig

def ask(sig, used, extra=''):
    import gemini
    data = '\n'.join(f'## {k} ({len(v)})\n' + '\n'.join('- ' + x for x in v) for k, v in sig.items() if v)
    if CH == 'dimas':
        role = """Kamu produser serial animasi "Dimas Narik" (Dimas, driver ojol Jakarta yang lagi nabung; komedi keresahan sehari-hari).
Pilih 3 ide episode yang paling berpeluang ramai komentar HARI INI: keresahan yang sedang dibicarakan orang (dari tren/berita) dan dialami
banyak orang, bisa dibuat lucu dan aman (tanpa politik praktis, SARA, nama orang/merek nyata yang dijelekkan, tragedi yang baru terjadi).
Kalau tidak ada tren yang cocok, pakai keresahan ojol/warga yang selalu relate (cancel order, nunggu lama, uang 100 ribu tanpa kembalian, hujan, macet)."""
        fmt = '{"ide":[{"judul":"≤5 kata huruf besar","tema":"1-2 kalimat konflik + cara Dimas menghadapinya","pertanyaan":"pertanyaan A/B untuk penonton","alasan":"tren/sinyal yang mendukung","skor":1-10}]}'
    else:
        role = """Kamu produser channel "Arsip Bumi" (kisah nyata sejarah, bencana, sains bumi; ±60 detik).
Pilih 3 topik episode berikutnya yang paling berpeluang ramai: (1) peringatan peristiwa dalam 7 hari ke depan, (2) peristiwa sejarah/alam yang
sedang dicari atau diberitakan (kaitkan berita hari ini ke kisah nyata di masa lalu), (3) pola video terlaris channel sendiri.
Utamakan kisah dengan ORANG BIASA dalam situasi aneh/mengejutkan dan angka yang bikin kaget. JANGAN memilih bencana yang baru terjadi
(< 1 tahun) atau yang korbannya masih berduka; jangan politik/SARA. Topik harus bisa diverifikasi di Wikipedia."""
        fmt = '{"ide":[{"topik":"judul topik singkat + tahun (gaya config/topics.txt)","hook":"kalimat pertama ≤14 kata","alasan":"sinyal yang mendukung (peringatan/tren/performa)","skor":1-10}]}'
    prompt = f"""{role}
Topik/episode yang SUDAH dibuat (jangan diulang): {'; '.join(used[-80:])}
{extra}
SINYAL HARI INI ({datetime.datetime.now(WIB):%d %B %Y}):
{data}

Balas HANYA JSON: {fmt}  (urut dari skor tertinggi)"""
    txt, _ = gemini.generate(prompt, json_mode=True, temperature=0.6, max_tokens=4096)
    return gemini.parse_json(txt).get('ide') or []

def skor(d):
    try: return float(str(d.get('skor') or 0).split('/')[0])
    except ValueError: return 0.0

def report(sig, ideas):
    lines = [f'Sinyal: ' + ', '.join(f'{k}={len(v)}' for k, v in sig.items())]
    for i, d in enumerate(ideas, 1):
        lines.append(f"{i}. [{d.get('skor')}] {d.get('topik') or d.get('judul')}: {d.get('hook') or d.get('tema')} | alasan: {d.get('alasan')}")
    return '\n'.join(lines)

if __name__ == '__main__':
    sig = collect()
    for k, v in sig.items(): print(f'== {k} ({len(v)})'); [print('  ', x[:160]) for x in v[:8]]
    try: ideas = ask(sig, [])
    except Exception as e: ideas = []; print('gemini gagal:', e)
    print('\n' + report(sig, ideas))
