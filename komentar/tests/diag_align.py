"""Run the real prepare path (ffmpeg -> prepare_voice -> align) on a committed episode recording and report the match."""
import sys, os, subprocess, shutil, json
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ep = sys.argv[1]; d = os.path.join(ROOT, 'episodes_harian', ep)
mp3 = next(os.path.join(d, f) for f in os.listdir(d) if f.lower().endswith(('.mp3', '.wav', '.m4a')))
W = '/tmp/w'; shutil.rmtree(W, ignore_errors=True); os.makedirs(W + '/in'); os.makedirs(W + '/src')
shutil.copy(os.path.join(d, 'SHOTS.txt'), W + '/SHOTS.txt')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', mp3, '-ac', '1', '-ar', '48000', W + '/in/raw.wav'], check=True)
subprocess.run([sys.executable, os.path.join(ROOT, 'pipeline', 'prepare_voice.py'), W + '/in/raw.wav', W + '/SHOTS.txt', W, '--wpm', '150'], check=True)
before = json.load(open(W + '/src/timing.json'))
subprocess.run([sys.executable, os.path.join(ROOT, 'pipeline', 'align.py'), W + '/voiceover.wav', W], check=True)
after = json.load(open(W + '/src/timing.json'))
print('aligned:', after.get('aligned'))
for b, a in zip(before['shots'], after['shots']):
    print(f"{a['key']:14s} jeda-lama {b['start']:6.2f}-{b['end']:6.2f}  whisper {a['start']:6.2f}-{a['end']:6.2f}  {a['text'][:50]}")
