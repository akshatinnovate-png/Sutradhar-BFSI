"""OUT/<name>.bin + .json (from more.py) -> data/folk_index.json, data/folk_far0..1.pack.json (everybody, light) and data/body_<name>.pack.json (close-up bodies, fetched when somebody comes near)."""
import base64, glob, gzip, json, os, sys
import build as b
S = sys.argv[1]; D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'data'); z = lambda x: base64.b64encode(gzip.compress(bytes(x), 9, mtime=0)).decode()
import more
far = bytearray(); P = []
for n in [p[0] for p in b.PEOPLE] + [p[0] for p in more.MORE]:
    e = json.load(open(f'{S}/{n}.json')); B = open(f'{S}/{n}.bin', 'rb').read(); k = e.pop('near')
    while k % 4: k += 1
    while len(far) % 4: far.append(0)
    o = len(far) - k; far += B[k:]; l = e['parts']['lod']
    for q in ('p', 'nr', 'uv', 'si', 'sw', 'a', 'x'): l[q] += o
    json.dump(z(B[:k]), open(f'{D}/body_{n}.pack.json', 'w')); P.append(e)
json.dump(dict(bones=b.B, parents=[(-1 if b.PAR[q] is None else b.BI[b.PAR[q]]) for q in b.B], slots=list(b.SLOT), people=P), open(D + '/folk_index.json', 'w'), separators=(',', ':'))
t = z(far); h = (len(t) // 2 + 3) // 4 * 4
for i, q in enumerate((t[:h], t[h:])): json.dump(q, open(f'{D}/folk_far{i}.pack.json', 'w'))
print(len(P), 'people, far', len(t), 'near', sum(os.path.getsize(f) for f in glob.glob(D + '/body_*.pack.json')), max(os.path.getsize(f) for f in glob.glob(D + '/body_*.pack.json')))
