"""data/roster.json: the 181 people of flight 861. people.json (seat, trait and first line, from the design brief) + more.txt (name on screen, figure, home town, two more lines)."""
import json, os, random, re
H = os.path.dirname(os.path.abspath(__file__)); P = json.load(open(H + '/people.json')); R = random.Random(1995)
M = [l.rstrip('\n').split('|') for l in open(H + '/more.txt')]; assert len(P) == len(M) == 180, (len(P), len(M))
FIG = {'m': 'man', 'y': 'youth', 'l': 'loader', 't': 'loader2', 's': 'suit', 'e': 'elder', 'w': 'steward', 'g': 'girl', 'a': 'woman', 'h': 'hostess2', 'i': 'hostess', 'k': 'youth'}; FEM = {'girl', 'woman', 'hostess', 'hostess2'}
SHIRT = ['#e8e2d2', '#7f9cc0', '#b9c7a6', '#c9b27c', '#a5553c', '#d9d4cc', '#5d7a8c', '#8a9a5e', '#d8a5a0', '#6b5a7a', '#c8c2a8', '#93a9b8', '#b8864e', '#e0d6b8', '#4f6b52', '#9c4038']; TROU = ['#4a4038', '#2c3040', '#5e5344', '#3a3a3c', '#6b5f4c', '#28303a', '#4c4a40', '#7a6e58']
JACK = ['#3b3f4c', '#4c4a47', '#2a2e3e', '#5a4c3e', '#3a3230', '#59594f', '#23282c']; TIE = ['#7a1d26', '#c9791e', '#2c4a78', '#3f5a38', '#6a4a7a', '#a8842c']
SARI = ['#b02a34', '#1d4f7a', '#2f6b4a', '#c9791e', '#7a2a5a', '#d9a93a', '#4a3a7a', '#a8451c', '#d8c9a8', '#1f7a72', '#8c1f2c', '#c45a7a', '#5a6e2a', '#e2d8c4']; BL = ['#c9992e', '#7a1c24', '#24453a', '#2a2a4a', '#d8c8a0', '#6a2a4a']; LACE = ['#d8a640', '#b8862c', '#e0c070', '#8c5a1c']
KURTA = ['#e6dcc2', '#d8d2c4', '#c9b48c', '#a8b4b8', '#d8b878', '#8a6a4a']; GK = ['#1f7a72', '#b0345a', '#d9a93a', '#3a5aa0', '#a03a2a', '#6a8a3a', '#7a3a7a', '#e0a0a0', '#3a8a9a']; KID = ['#d8442c', '#2c6ab0', '#e8b02c', '#3a9a5a', '#e07a2c', '#c83a6a', '#e8e4d8', '#4aa0b0']
SKIN = ['#a5714b', '#97664a', '#b5835c', '#8a5a3b', '#bb8963', '#7d4f33', '#a87650', '#c2906a', '#9d6b48', '#ad7c55']
SPEC = {'Chitra Subramaniam': dict(c=['#b8141c', '#8c1018', '#e0b040']), 'Sister Mary Theresa': dict(c=['#dcdcd6', '#e8e6e0', '#3a5a90'], hr='#8a8a88'), 'Bhola Nath': dict(c=['#e07a1c', '#e8892c', '#c9601c']), 'Mr. Al Mansoori': dict(m='elder', c=['#f2efe6', '#f2efe6', '#e8e4d8'], hr='#15100d'), 'Ramchandra Yadav': dict(c=['#c2ae84', '#b8a47a', '#4a4038']), 'Captain R. K. Mathur': dict(c=['#eceae4', '#1c2030', '#0f1118']), 'Simran': dict(c=['#1c1a1e', '#2a262a', '#c9992e'], sh=1), 'Mr. Bhowmick': dict(c=['#c9992e', '#5a1c24', '#d8a640'], sh=1), 'Father Joseph D\'Souza': dict(c=['#1a1a1c', '#1a1a1c', '#f0f0ec']), 'Maharani Padmavati': dict(c=['#d8b4a8', '#7a2a4a', '#d8a640']), 'Abdul Gaffar': dict(c=['#dfe6ea', '#5a5a4a', '#333']), 'Santosh Kumar': dict(c=['#f0eee6', '#eceae0', '#333'])}
def seat(t): return [[int(a), {'K': 'J'}.get(b, b)] for a, b in re.findall(r'(\d+)([A-K])', t)]
def look(m, kid, i):
    if m in ('girl',): c = [R.choice(KID if kid else GK), R.choice(GK), '#ddd']
    elif m in FEM: c = [SARI[i % len(SARI)], R.choice(BL), R.choice(LACE)]
    elif m in ('suit', 'steward'): c = [R.choice(JACK), R.choice(JACK + TROU[:3]), R.choice(TIE)]
    elif m == 'elder': c = [R.choice(KURTA), R.choice(['#efe9d8', '#e2dac6', '#d8cfb8']), '#5b3518']
    else: c = [R.choice(KID if kid else SHIRT), R.choice(TROU), '#333']
    return c
O = []; g = 0
for i, ((n0, st, title, desc, q), (_, name, fig, frm, l2, l3)) in enumerate(zip(P, M)):
    names, figs, S = name.split('&'), fig.split('&'), seat(st); fc = S[0][0] <= 4; tod = re.match(r'(Baby|Toddler|Twins)\s+(.+?)\s*\(([\d.]+) ?(months|yrs?)\)', n0); g += 1; kid0 = 'k' in figs[0]; k = 'kid' if kid0 else 'vip' if fc else 'parent' if tod else 'gripe' if 25 <= i < 50 else 'first' if 90 <= i < 115 else 'easy'
    for j, (nm, f) in enumerate(zip(names, figs)):
        old = f == 'e2'; f0 = 'a' if old else f[0]; kid = f0 == 'k'; m = ('girl' if f == 'kg' else 'youth') if kid else FIG[f0]
        if m == 'hostess2' and (i + j) % 2: m = 'hostess'
        e = dict(n=nm, m=m, k=k, t=title, d=desc.rstrip(), q=q, l=[l2, l3], f=frm, g=g, s=S[min(j, len(S) - 1)], sk=R.choice(SKIN), c=look(m, kid, i + j), z=round(R.uniform(.95, 1.03), 3))
        if '*' in f: e['sk'] = R.choice(['#dcae90', '#e2b89c', '#d4a184']); e['hr'] = R.choice(['#7a5a38', '#a88a58', '#4a3626', '#9a958c']); e['fo'] = 1
        if '+' in f: e['sk'] = '#d8ab80'; e['hr'] = '#0c0a0a'; e['fo'] = 1
        if old or (f0 == 'a' and re.search('Grandmother|Matriarch|Aunty|Chatterjee', title + nm)): e['hr'] = R.choice(['#b4b0a8', '#8a8680', '#c8c4bc'])
        if f0 == 't' or m == 'elder': e.setdefault('hr', R.choice(['#8b8680', '#6a6660', '#b0aca4', '#4a4642']))
        if kid: e['z'] = round(R.uniform(.66, .72), 3); e['kid'] = 1
        for a in ('c', 'm', 'hr', 'sh'):
            if nm in SPEC and a in SPEC[nm]: e[a] = SPEC[nm][a]
        if tod and tod[1] == 'Baby': e['baby'] = tod[2]; e['s'] = S[-1]
        if tod and tod[1] == 'Twins': e['baby'] = 'Ved'; e['s'] = S[0]
        O.append(e)
    if tod and tod[1] != 'Baby':
        nm = 'Varun' if tod[1] == 'Twins' else tod[2]; girl = nm in ('Ananya', 'Rhea', 'Naina'); LN = {'Kabir': ['Kick! Kick! Again!', 'I am Kabir. I am two. Kick!'], 'Ananya': ['Are we there?', 'Is this the cloud? Are we there now?', 'I have a frock.'], 'Varun': ['Ba. Ba-ba. BA!', 'Waaaah!'], 'Rhea': ['Orange! Orange light!', 'I press. Ding!'], 'Ishaan': ['Juice all gone.', 'More juice?'], 'Aryan': ['Zoooom!', 'I am very fast. You catch me.'], 'Neil': ['Shoe!', 'No shoe. Bye shoe.'], 'Pranav': ['Night! Morning! Night! Morning!', 'I am the sun man.'], 'Naina': ['Come in my tent. Take off your shoes.', 'This is my house. Papa is the wall.'], 'Dhruv': ['WHERE DID THE WHEEL GO?', 'PAPA! WE ARE VERY UP!', 'IS THIS TOO LOUD?']}[nm]
        O.append(dict(n=nm, m='girl' if girl else 'youth', k='tot', t='', d='Three or so, travelling with %s.' % names[0], q=LN[0], l=LN[1:], f=frm, g=g, s=S[0] if tod[1] != 'Twins' else S[-1], sk=O[-1]['sk'], c=[R.choice(KID), R.choice(KID), '#ddd'], z=round(R.uniform(.50, .56), 3), kid=2))
G = dict(n='The gentleman in 2C', m='suit', k='grandpa', t='Your grandfather', d='A senior man at the steel works in Jamshedpur, five hundred men under him, travelling to Bombay on company business in 1995. Quiet, courteous, dry humour. He has a six-year-old son at home and has promised him a toy aeroplane. He does not know the passenger he is speaking to is his own grandchild from the future.', q='', l=[], f='Jamshedpur', g=0, s=[2, 'C'], sk='#a5714b', hr='#5a5652', c=['#4a4238', '#3c362e', '#7a1d26'], z=1.0, pin=1,
 stage=["Good afternoon, young man. Traveling to Bombay as well? Back home, the company sent the chauffeur-driven car right up to our porch this morning. Five hundred men under my charge at the works, and yet they still treat a trip like this with such grace.", "I've come all the way from Jamshedpur. Quiet, green, and built on honest steel, nothing like the rush of Bombay! When you look out at those clouds, it feels worlds away from the furnaces and Jubilee Park.", "Have you tried the service on this TriStar? Real bone china, warm towels, and proper hospitality. Air India truly makes you feel like royalty up here in Maharaja Class.", "I'm only away for a few days on company business, and I already miss home. I have a little six-year-old son waiting back there. I promised him I'd bring back a toy airplane and stories from Bombay."],
 more=[["They polished the car, you know. For a trip of three days. I told the driver, it is an airport, not a wedding.", "My wife packed my coat and then unpacked it to press it again. I have been told to eat properly."], ["Steel is patient work. You wait for the colour to come right, and only then you pour. People are the same.", "On Sundays we walk in Jubilee Park. He runs ahead, then waits for me at the fountain and says I am late."], ["At home he would have finished the sweet first and then asked what else there was.", "I shall keep the menu card. He likes to read things aloud."], ["What does one buy a boy of six? It must have three engines. He will count them.", "It is a strange thing. You remind me of somebody, and I cannot think who.", "When you have children, tell them about the small things. The porch, the car, the fountain. They keep those."]])
O.append(G); json.dump(O, open(H + '/../../data/roster.json', 'w'), ensure_ascii=False, separators=(',', ':')); print(len(O), sum(len(e.get('l', [])) + 1 for e in O), sum(1 for e in O if e.get('baby')), max(e['s'][0] for e in O))
