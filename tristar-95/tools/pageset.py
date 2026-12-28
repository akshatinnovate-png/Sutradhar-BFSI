"""Every module the game imports, starting at src/boot.js, src/gate.js and src/india/main.js: python3 tools/pageset.py < list-of-served-paths  prints what the page lacks."""
import os, re, sys
have = set(sys.stdin.read().split()); seen = set(); todo = ['src/boot.js', 'src/gate.js', 'src/india/main.js']
while todo:
    f = todo.pop()
    if f in seen: continue
    seen.add(f); s = open(f).read()
    for m in re.findall(r"(?:from|import)\s*\(?\s*['\"]([^'\"]+\.js)['\"]", s) + re.findall(r"new URL\('([^']+)', import\.meta", s):
        p = os.path.normpath(os.path.join(os.path.dirname(f), m)); todo.append(p) if p.endswith('.js') else seen.add(p)
print(*sorted(seen - have), sep='\n')
