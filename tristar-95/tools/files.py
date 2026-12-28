"""Writes data/files.json (what the game keeps on the device: name, size, short hash) and sw.js (the app shell, for hosts of our own).
Run after anything under data/, src/, lib/ or index.html changes: python3 tools/files.py"""
import glob, hashlib, json, os, re
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
OLD = re.compile(r'data/(people\d*\.pack|people_far\.pack|people_index|people|roster|files|navaids|places)\.json$')   # left over from the first people, not fetched any more
sha = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest()
D = {p: [os.path.getsize(p), sha(p)[:10]] for p in sorted(glob.glob('data/**/*.json', recursive=True)) if not OLD.search(p) and '/world/' not in p.replace('data/india', '')}
json.dump({'f': D}, open('data/files.json', 'w'), separators=(',', ':'))
S = ['index.html', 'app.webmanifest'] + sorted(p for e in ('src/**/*.js', 'lib/**/*.js', '**/*.woff2', 'data/**/*.png', 'data/**/*.webp', 'icon*.png') for p in glob.glob(e, recursive=True))
S = list(dict.fromkeys(p for p in S if os.path.exists(p))); v = hashlib.sha256(''.join(p + sha(p) for p in S).encode()).hexdigest()[:12]
open('sw.js', 'w').write(f"""// Written by tools/files.py. Keeps the program itself on the device; the data is kept by src/keep.js.
const V = 'gate5-{v}', S = {json.dumps(['./'] + S[1:])};
addEventListener('install', e => e.waitUntil(caches.open(V).then(async c => {{ let i = 0; const go = async () => {{ while (i < S.length) await c.add(new Request(S[i++], {{ cache: 'reload' }})); }}; await Promise.all([go(), go(), go(), go()]); }})));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('gate5-') && n !== V).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => {{ const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('.json')) return; e.respondWith(caches.open(V).then(async c => await c.match(e.request.mode === 'navigate' ? './' : e.request, {{ ignoreSearch: true }}) || fetch(e.request))); }});
""")
print(len(D), 'data files', sum(a for a, _ in D.values()) // 1_000_000, 'MB;', len(S), 'program files', sum(map(os.path.getsize, S)) // 1000, 'kB')
