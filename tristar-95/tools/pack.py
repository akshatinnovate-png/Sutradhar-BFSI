"""data/NAME.bin -> data/NAME.pack.json (gzip + base64), the form src/pack.js reads. Run after a tool has written a .bin file."""
import base64, glob, gzip, json, os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
for f in sorted(glob.glob(os.path.join(D, '*.bin'))):
    o = f[:-4] + '.pack.json'
    with open(f, 'rb') as i: b = base64.b64encode(gzip.compress(i.read(), 9, mtime=0)).decode()
    with open(o, 'w') as w: json.dump(b, w)
    print(os.path.basename(o), os.path.getsize(o))
