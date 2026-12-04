#!/usr/bin/env python3
"""print useful check frames from src/timing.json.
  python3 tools/frames.py mid            -> middle frame of every shot
  python3 tools/frames.py cuts           -> frames on both sides of every cut + first/last
  python3 tools/frames.py word KEY IDX   -> frame of word IDX (0-based) in shot KEY
"""
import json, sys, os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
T = json.load(open('src/timing.json')); S = T['shots']; F = 30
D = {s['key']: s for s in S}
w = lambda k, i: D[k]['start'] + (D[k]['end'] - D[k]['start']) * i / D[k]['words']
m = sys.argv[1] if len(sys.argv) > 1 else 'mid'
if m == 'mid': print(' '.join(str(round((s['start'] + s['end']) / 2 * F)) for s in S))
elif m == 'cuts':
    out = [0]
    for a, b in zip(S, S[1:]): c = (a['end'] + b['start']) / 2; out += [round(c * F) - 4, round(c * F) + 4]
    out.append(round((T['duration'] + 1.5) * F) - 1); print(' '.join(map(str, out)))
elif m == 'word': print(round(w(sys.argv[2], float(sys.argv[3])) * F))
