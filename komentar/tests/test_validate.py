"""Regression tests for the sentence -> scene rules in validate.py (each case is a bug that once reached a real episode).
Run: python3 komentar/tests/test_validate.py  (exits non-zero on failure)"""
import os, sys, json
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'pipeline'))
from validate import clean_episode

BASE = {'scene': 'jalan_jakarta', 'params': {'time': 'siang'}, 'focus': 'motor', 'motion': 'push', 'events': [], 'bubbles': []}
def run(rows, n=50):
    shots = [dict(BASE, key=f's{i}', text=t, dimas=d, **({'people': p} if p else {}), **(extra or {})) for i, (t, d, p, extra) in enumerate(rows)]
    return clean_episode({'shots': shots}, n)[0]['shots']
fails = []
def check(name, got, want):
    if got != want: fails.append(f'{name}: dapat {got!r}, harusnya {want!r}')

# food delivery = delivery box, never a passenger (ep: "antar pesanan ke ibu-ibu" was drawn as a ride)
s = run([('Dimas antar pesanan ayam geprek ke ibu-ibu di apartemen.', {'action': 'bonceng'}, {'type': 'emak', 'count': 0}, None),
         ('Martabaknya masih hangat, Dimas melaju pelan.', {'action': 'diam'}, None, None)])
check('antar makanan', [x['dimas']['action'] for x in s], ['antar_makanan', 'antar_makanan'])
# passenger type follows the sentence and is never a non-passenger role (ep12: kakek drawn as opang)
s = run([('Kakek penumpangnya bercerita soal cucunya.', {'action': 'bonceng'}, {'type': 'opang', 'count': 0}, None)])
check('kakek bukan opang', (s[0].get('people') or {}).get('type'), 'kakek')
# a passenger on the bike keeps its type (count 0 used to drop it)
s = run([('Penumpangnya mbak kantoran yang sibuk HP terus.', {'action': 'bonceng'}, {'type': 'mbak_kantoran', 'count': 0}, None)])
check('tipe penumpang tersimpan', (s[0].get('people') or {}).get('type'), 'mbak_kantoran')
# stopped on the road -> 'berhenti' with the blocker standing (ep12: blocker was drawn riding pillion)
s = run([('Kakek penumpangnya bercerita.', {'action': 'bonceng'}, {'type': 'kakek', 'count': 0}, None),
         ('Akhirnya sampai dengan selamat di rumah cucunya.', {'action': 'senang'}, None, None),
         ('Pulang sendirian, Dimas melaju santai.', {'action': 'motor'}, None, None),
         ('Tiba-tiba motor Dimas dihentikan pria kekar.', {'action': 'kaget'}, {'type': 'opang', 'count': 1, 'action': 'kesal'}, None)])
check('dihadang', (s[3]['dimas']['action'], s[3]['people']['type'], s[3]['people']['count']), ('berhenti', 'opang', 1))
# trip continuity: still riding with the sleeping passenger until arrival (ep11: drawn standing at a bus stop)
s = run([('Penumpangnya langsung pules di jok belakang.', {'action': 'bonceng'}, {'type': 'kantoran', 'count': 0, 'action': 'tidur'}, None),
         ('Gawat, apartemen tujuannya kelewatan jauh!', {'action': 'panik'}, None, {'focus': 'orang'})])
check('tetap bonceng', (s[1]['dimas']['action'], (s[1].get('people') or {}).get('action')), ('bonceng', 'tidur'))
# everyday ojol activity words
s = run([('Siang itu Dimas ngetem di depan stasiun, orderan sepi.', {'action': 'diam'}, None, {'focus': 'trotoar'}),
         ('Ban bocor lagi, Dimas mampir tambal ban.', {'action': 'kesal'}, None, {'focus': 'trotoar'}),
         ('Dapet orderan kirim dua galon ke lantai tiga.', {'action': 'motor'}, None, None)])
check('aktivitas ojol', [x['dimas']['action'] for x in s], ['ngetem', 'tambal_ban', 'angkut_barang'])
check('muatan galon', s[2]['dimas'].get('muatan'), 'galon')
# police / villains follow the sentence
s = run([('Ada jambret narik tas mbak-mbak lalu kabur!', {'action': 'kaget'}, {'type': 'warga', 'count': 1, 'action': 'kabur'}, {'focus': 'orang'}),
         ('Di depan ada razia, pak polisi nyuruh minggir.', {'action': 'kaget'}, {'type': 'warga', 'count': 1, 'action': 'stop'}, {'focus': 'orang'})])
check('copet & polisi', [x['people']['type'] for x in s], ['copet', 'polisi'])
# freeze keeps its caption
s = run([('Dimas jatuh terduduk.', {'action': 'jatuh'}, None, {'focus': 'orang', 'events': [{'type': 'freeze', 'at': 1, 'text': 'Dimas, 27 tahun, belum gajian'}]})])
check('freeze teks', [e.get('text') for e in s[0]['events'] if e['type'] == 'freeze'], ['Dimas, 27 tahun, belum gajian'])

if fails:
    print('GAGAL:\n- ' + '\n- '.join(fails)); sys.exit(1)
print('semua aturan validator OK')
