"""data/roster.json (tools/roster/build.py) -> data/cast.json: gives each of the 202 people a body that suits who they are, and clothes to match.
Bodies: tools/people/build.py and more.py. A name listed under a body gets it; everybody else keeps the one they had."""
import json, os, random
H = os.path.dirname(os.path.abspath(__file__)); D = H + '/../../data/'; L = json.load(open(D + 'roster.json')); R = random.Random(861)
CAST = {
 'granny': 'Nandini Chatterjee|Savitri Devi|Laxmi Bai|Pramila Devi|Fatima Bi|Shanti Devi|Lata|Sister Mary Theresa',
 'aunty': 'Meena Deshmukh|Kamala Subramanian|Usha Rani Verma|Vimla Devi Agarwal|Shobha Iyer|Padma Venkataraman|Bhavna Patel|Manju Tiwari|Geeta Pillai|Madhuri Kamble|Lata Mhatre|Asha Sathe|Sushila Tiwari|Sunita Gokhale|Zarina Mehta',
 'woman': 'Meera Saxena|Shalini Deshpande|Nandini Sen|Meera Nanda|Maharani Padmavati|Mrs. Rokeya Ali|Anita Dev|Sarojini Rao|Alka Patel|Kavita Reddy|Rekha Nair',
 'lady': 'Anjali Purohit|Priyanka Nair|Preeti Kaur|Tabassum Fatima|Pooja Bhatia|Chitra Subramaniam|Tara|Kavita Kumari|Aarti|Pooja|Priya Nair|Gauri|Nidhi Verma|Meenakshi|Ritu Sharma|Swati Deshmukh',
 'miss': 'Sneha Kapoor|Neha Oberoi|Juhi Bhasin|Kavita Bansal|Simran|Tanya|Natasha|Nandita Bose|Shalini Dey|Swati Chaturvedi|Claire Beaumont|Greta Muller|Sarah Jenkins|Marie Laurent|Elena Petrova|Lady Margaret Thornton|Kiran Bhatti|Dr. Sunita Krishnan|Reena',
 'girl': 'Sonali Joshi|Geetanjali Verma|Priya|Shalini Rao|Deepa Menon',
 'uncle': 'Suresh Menon|Brijmohan Sharma|Harishankar Joshi|Jagdish Lal Malhotra|Balakrishna Pillai|Trilokchand Kapoor|Rajesh Seth|Pankaj Verma|Mohanlal Choudhary|Chef Kapoor|Mr. Lakhani|Mr. Mohite|Anupam Tiwari|Harish Patel|Karthik Subramanian|Dr. Thomas Chacko',
 'sardar': 'Harbans Singh|General J. S. Sandhu|Gurpreet|Arvind Walia',
 'maulana': 'Abdul Gaffar|Anwar Hussain|Nawabzada Faiyaz Ali|Tariq Aziz',
 'neta': 'Keshavrao Patwardhan|Shri Kulkarni|Tukaram Shinde|Ambassador Raghavan Pillai|Gopal Das|Prakashchand Jain',
 'babu': 'Ramesh Kulkarni|Gopalakrishnan Nair|Raghavendra Rao|Dineshwar Prasad|Rameshwar Prasad|Dr. Sen|Kersasp Patel|Mr. Banerjee|Devendra Kulkarni|Dr. Arvind Deshmukh|Father Joseph D\'Souza',
 'elder': 'Bhola Nath|Ramchandra Yadav|Mr. Al Mansoori', 'dude': 'Farhan Siddiqui|Rohan Merchant|Siddharth Mehra|Karan Sawhney|Raju|Munna|Sameer|Karan|Arjun|Vivek|Rohan|Siddharth Roy|Manoj|Santosh Kumar|Chirag|Vikrant Rai|Imran Qureshi|Salil Mistry',
 'firang': 'Hans|David|Peter|Sir Richard Pendelton', 'suit': 'Kenji Takahashi', 'loader': 'Pradeep Yadav|Harish Negi|Rakesh Dahiya', 'loader2': 'Captain R. K. Mathur|Wing Commander Verma|Captain Gopal Iyengar'}
W = {n: b for b, s in CAST.items() for n in s.split('|')}; miss = set(W) - {e['n'] for e in L}; assert not miss, miss
lin = lambda h: (lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)(int(h[1:3], 16) / 255); POOL = {k: [] for k in range(4)}
for h in ['#%02x%02x%02x' % (a, max(0, a - 14), max(0, a - 26)) for a in range(40, 200)]: POOL[int(lin(h) * 91) % 4].append(h)
SH = ['#e8e2d2', '#7f9cc0', '#b9c7a6', '#c9b27c', '#a5553c', '#d9d4cc', '#5d7a8c', '#8a9a5e', '#d8a5a0', '#6b5a7a', '#c8c2a8', '#93a9b8', '#b8864e', '#e0d6b8', '#4f6b52', '#9c4038', '#dfe5ea', '#efe9dc']
YS = ['#8c1f2c', '#24508a', '#d98a2a', '#2f7a68', '#e6dfd0', '#5a3f7a', '#c65a34', '#3f3f46', '#b8c24a', '#d06a86', '#eef0f2']; TR = ['#4a4038', '#2c3040', '#5e5344', '#3a3a3c', '#6b5f4c', '#28303a', '#4c4a40', '#7a6e58']; JN = ['#33425e', '#3f5474', '#28303f', '#5a6a80', '#4a4038', '#2b2b2e']
KU = ['#e6dcc2', '#d8d2c4', '#efe9dc', '#c9b48c', '#a8b4b8', '#f0ede4']; TB = ['#1f3a7a', '#8a1f2a', '#c9681c', '#20242c', '#3f5a38', '#d8cfb0', '#5a2a5a', '#2a6a7a']
SARI = ['#b02a34', '#1d4f7a', '#2f6b4a', '#c9791e', '#7a2a5a', '#d9a93a', '#4a3a7a', '#a8451c', '#d8c9a8', '#1f7a72', '#8c1f2c', '#c45a7a', '#5a6e2a', '#3a5a6a', '#a04a6a', '#27556a']; BL = ['#c9992e', '#7a1c24', '#24453a', '#2a2a4a', '#d8c8a0', '#6a2a4a', '#1a1a1e', '#a8451c']; LC = ['#d8a640', '#b8862c', '#8c1f2c', '#2f6b4a', '#7a2a5a', '#1d4f7a', '#c9681c']
KZ = ['#b0345a', '#1f7a72', '#d9a93a', '#3a5aa0', '#a03a2a', '#6a8a3a', '#7a3a7a', '#e0a0a0', '#3a8a9a', '#e6dcc8', '#c8542c', '#2f3f5a']; SL = ['#efe6d8', '#f2efe8', '#d9a93a', '#2a2a30', '#7a1c24', '#24453a']; DP = ['#e8b0c0', '#f0dca0', '#a8d0c8', '#e8e0d0', '#d98a5a', '#c86a8a', '#b8c4e0']
TOP = ['#e8e2d2', '#c86a7a', '#5a7a9a', '#d8c070', '#2f2f36', '#a8b89a', '#8c1f2c', '#eef0f2', '#7a5a8a']; KID = ['#d8442c', '#2c6ab0', '#e8b02c', '#3a9a5a', '#e07a2c', '#c83a6a', '#e8e4d8', '#4aa0b0']
SK = ['#a5714b', '#97664a', '#b5835c', '#8a5a3b', '#bb8963', '#7d4f33', '#a87650', '#c2906a', '#9d6b48', '#ad7c55', '#6f452c', '#cb9b74', '#8f6242', '#b27d58']
bag = {}
def pick(k, l): # deals a shuffled pack before it repeats
    if not bag.get(k): bag[k] = R.sample(l, len(l))
    return bag[k].pop()
KEEP = {'Chitra Subramaniam', 'Sister Mary Theresa', 'Bhola Nath', 'Mr. Al Mansoori', 'Ramchandra Yadav', 'Captain R. K. Mathur', 'Simran', 'Mr. Bhowmick', "Father Joseph D'Souza", 'The gentleman in 2C'}
n = {}
for e in L:
    kid = e.get('kid'); old = e['m']; m = ('beti' if old == 'girl' else 'boy') if kid else W.get(e['n'], old); e['m'] = m; keep = e['n'] in KEEP; c = e['c']
    if not e.get('fo') and not keep: e['sk'] = pick('sk', SK)
    pat = lambda w=(5, 3, 3): R.choice(POOL[R.choices([0, 1, 2], w)[0]])
    if kid: c = [pick('kid', KID), pick('jn', JN) if m == 'boy' else pick('sl', SL), pat((2, 2, 1)) if m == 'boy' else pick('kid', KID)]
    elif m in ('man', 'uncle', 'babu', 'loader', 'loader2', 'firang'): c = [pick('sh', SH), pick('tr', TR), pat()]
    elif m in ('youth', 'dude'): c = [pick('ys', YS), pick('jn', JN), pat()]
    elif m == 'sardar': c = [pick('sh', SH), pick('tr', TR), pick('tb', TB)]
    elif m in ('elder', 'maulana', 'neta'): c = [pick('ku', KU), R.choice(['#efe9d8', '#e2dac6', '#d8cfb8']), '#5b3518']
    elif m in ('woman', 'aunty', 'hostess', 'hostess2'): c = [pick('sari', SARI), pick('bl', BL), pick('lc', LC)]
    elif m == 'granny': c = [pick('gs', ['#d8d2c4', '#e2d8c4', '#b8b0a0', '#c8a8a0', '#a8b4b0', '#d0c090']), pick('gb', ['#e6dfcf', '#8a5a5a', '#5a6a5a', '#d8c8a0']), pick('lc', LC)]
    elif m in ('lady', 'girl'): c = [pick('kz', KZ), pick('sl', SL), pick('dp', DP)]
    elif m == 'miss': c = [pick('top', TOP), pick('jn', JN), pat((4, 2, 1))]
    if keep: # their own colours; a bride in red stays in red
        if e['n'] == 'Chitra Subramaniam': c = ['#b8141c', '#8c1018', '#e0b040']
        elif e['n'] not in ('Simran',): c = e['c']
    e['c'] = c; GREY = ['#8b8680', '#6a6660', '#b0aca4', '#c4c0b8']
    if e.get('fo'): e['sk'] = {'Kenji Takahashi': '#c9996e', 'Mr. Al Mansoori': '#b5835c'}.get(e['n']) or pick('fo', ['#cf9d7c', '#d3a384', '#c8957a', '#cc9a80']); e['hr'] = {'#a88a58': '#8a7048'}.get(e.get('hr'), e.get('hr', '#0c0a0a'))
    elif m in ('granny', 'babu', 'neta'): e['hr'] = pick('grey', GREY)
    elif m == 'maulana': e['hr'] = pick('mg', ['#5a5550', '#2a2420', '#8b8680', '#3a332e'])
    elif m in ('uncle', 'aunty', 'sardar') and not keep: e['hr'] = R.choice(['#15100d', '#241c19', '#3a332f', '#0f0b0a', '#5d5a57'])
    elif m not in ('elder', 'loader2') and e.get('hr') in GREY: e.pop('hr')
    if e['n'] in ('Sister Mary Theresa', 'Fatima Bi', 'Zainab Sheikh', 'Tabassum Fatima', 'Mrs. Rokeya Ali', 'Sana Siddiqui', 'Zarina Mehta') or e.get('fo') or (kid and R.random() < .6): e['nb'] = 1
    if e['n'] in ('Dr. Sen', 'Nandini Chatterjee', 'Gopalakrishnan Nair', 'Mr. Banerjee', 'Dr. Arvind Deshmukh', 'Nandini Sen', 'Kenji Takahashi', 'Simran', 'Mr. Bhowmick', 'Dr. Sunita Krishnan', 'Sandeep Kulkarni'): e['sp'] = 1
    if e['n'] in ('The gentleman in 2C', 'Captain R. K. Mathur', "Father Joseph D'Souza", 'Mr. Al Mansoori', 'Bhola Nath'): e['ve'] = 0
    if e['n'] == 'The gentleman in 2C': e.update(sp=1, mo=1)
    if kid == 2: e['z'] = round(R.uniform(.52, .58), 3)
    elif kid: e['z'] = round(R.uniform(.70, .80), 3)
    else: e['z'] = round(e['z'] * R.uniform(.985, 1.015), 3)
    n[m] = n.get(m, 0) + 1
json.dump(L, open(D + 'cast.json', 'w'), ensure_ascii=False, separators=(',', ':')); print(len(L), dict(sorted(n.items(), key=lambda q: -q[1])))
