"""Run pipeline/naskah.py with a fake Gemini (offline test of validation + file output)."""
import json, os, sys, runpy
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'pipeline'))
import gemini, serial
serial.context = lambda ref='': {'episode': 12, 'judul': 'Antrean Diserobot', 'tema': 'Dimas antre di kelurahan lalu diserobot', 'arc': 'Musim 1', 'awal': 'Rp 1.200.000', 'akhir': 'Rp 1.150.000', 'teaser': 'Besok Dimas balik lagi', 'catatan': '', 'caption': '', 'sebelumnya': ['Ep 11: Ban Bocor - ban bocor di jalan'], 'berikutnya': 'Ep 13: Balik Lagi'}
ep = json.load(open(os.path.join(ROOT, 'tests', 'contoh_komentar.json')))
gemini.generate = lambda prompt, **kw: (json.dumps(ep), [])
sys.argv = ['naskah.py', '--ep', '99', '--akun', '@rina_kesel', '--komentar', 'Kenapa sih tiap ngurus surat di kelurahan selalu disuruh balik lagi besok?']
runpy.run_path(os.path.join(ROOT, 'pipeline', 'naskah.py'), run_name='__main__')
