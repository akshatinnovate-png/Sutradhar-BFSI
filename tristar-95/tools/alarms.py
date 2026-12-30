"""Packs the spoken warnings and the overspeed clacker into data/alarms.json (11025 Hz, 8-bit mu-law, base64).
Source: the mk-viii folder and overspeed.wav of FlightGear's Sounds, GPL-2.0-or-later (see docs/SOUNDS.md). "Windshear" is not among them: made with SVOX Pico (Apache-2.0).
python3 tools/alarms.py <FlightGear Sounds folder> <windshear.wav>"""
import array, base64, json, math, os, subprocess, sys
S, W = sys.argv[1:3]; R = 11025; out = bytearray(); idx = {}
F = {'pull': 'pull-up', 'terrain': 'terrain', 'sink': 'sink-rate', 'dont': 'dont-sink', 'gear': 'too-low-gear', 'flaps': 'too-low-flaps', 'low': 'too-low-terrain', 'gs': 'glideslope', 'bank': 'bank-angle', 'min': 'minimums', **{n: 'altitude-' + n for n in '1000 500 400 300 200 100 50 40 30 20 10'.split()}}
def raw(p, af='anull'): a = array.array('h', subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', p, '-af', af, '-ar', str(R), '-ac', '1', '-f', 's16le', '-'], check=True, capture_output=True).stdout); return [v / 32768 for v in a]
def put(k, a, rms=None):
    m = max(map(abs, a)); g = .97 / m; b = bytearray()
    for v in a: x = max(-1, min(1, v * g)); y = math.copysign(math.log1p(255 * abs(x)) / math.log(256), x); b.append(int(round((y + 1) * 127.5)))
    idx[k] = [len(out), len(b)]; out.extend(b)
for k, n in F.items(): put(k, raw(f'{S}/mk-viii/{n}.wav'))
put('clack', raw(f'{S}/overspeed.wav')); put('wind', raw(W))
json.dump({'rate': R, 'at': idx, 'mulaw': base64.b64encode(bytes(out)).decode()}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../data/alarms.json'), 'w'), separators=(',', ':')); print(len(out), idx)
