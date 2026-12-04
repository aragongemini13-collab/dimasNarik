"""Run pipeline/naskah.py with a fake Gemini (offline test of validation + file output)."""
import json, os, sys, runpy
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'pipeline'))
import gemini
ep = json.load(open(os.path.join(ROOT, 'tests', 'contoh_komentar.json')))
gemini.generate = lambda prompt, **kw: (json.dumps(ep), [])
sys.argv = ['naskah.py', '--ep', '99', '--akun', '@rina_kesel', '--komentar', 'Kenapa sih tiap ngurus surat di kelurahan selalu disuruh balik lagi besok?']
runpy.run_path(os.path.join(ROOT, 'pipeline', 'naskah.py'), run_name='__main__')
