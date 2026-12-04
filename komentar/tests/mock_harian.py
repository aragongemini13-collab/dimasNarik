"""Offline test of pipeline/harian.py: fake Sheet rows, fake Gemini, no Drive."""
import json, os, sys, runpy
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.environ['SERIES'] = 'harian'; os.environ.setdefault('PIPELINE_MODE', sys.argv[1] if len(sys.argv) > 1 else 'auto'); os.environ.setdefault('TARGET_EPISODE', '13')
sys.path.insert(0, os.path.join(ROOT, 'pipeline'))
import gemini, serial, drive
serial.rows = lambda: [['Ep 12', '12', 'Musim 1', '2026-12-03', 'Antre di kelurahan diserobot', 'ANTREAN DISEROBOT', '1200000', '1150000', 'Besok Dimas balik lagi ke kelurahan', 'Generated'],
                       ['Ep 13', '13', 'Musim 1', '2026-12-04', 'Ban bocor pas orderan rame', '', '', '1222000', 'Sari minta dijemput', 'Draft']]
serial.write = lambda r, v: print('SHEET', r, v)
serial.arc_target = lambda a, n: 5000000
drive.enabled = lambda: False
ep = json.load(open(os.path.join(ROOT, 'tests', 'contoh_komentar.json')))
ep['shots'][0]['text'] = 'Episode tiga belas. Habis disuruh balik besok, pagi ini Dimas narik lagi dengan semangat penuh.'
ep['note'] = 'ban bocor, tip dua puluh ribu'
gemini.generate = lambda prompt, **kw: (json.dumps(ep), [])
runpy.run_path(os.path.join(ROOT, 'pipeline', 'harian.py'), run_name='__main__')
