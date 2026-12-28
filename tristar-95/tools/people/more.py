"""A second cast of characters: other ages, builds, hair, beards, headgear and dress. Uses the tailoring of build.py and adds what that one cannot make
(open hair, bobs, two plaits, turban, caps, full beards, dupatta, children). Writes OUT/<name>.bin + OUT/more.json.
Usage: MH=<makehuman checkout> python3 tools/people/more.py OUT [names]"""
import sys, json
import numpy as np
from scipy.spatial import cKDTree
import build as b
from build import *
from build import relax
from mh import target
b.LODS.clear()
NATIVE = {'mous', 'mousthin', 'wrap', 'full', 'topi', 'moustache', 'grey'}
def lift(P, q, d=.07, it=2, k=3):
    "keeps a drape at least d outside the clothes it lies on"
    cp = np.concatenate(q.P); cn = vnorm(cp, np.concatenate(q.Q)); t = cKDTree(cp); S = P.reshape(-1, 3).copy()
    for _ in range(it):
        dd, i = t.query(S, k); h = ((S[:, None] - cp[i]) * cn[i]).sum(2).min(1); near = dd[:, 0] < .45; S += nrm(cn[i].mean(1)) * (np.where(near, np.maximum(0, d - h), 0))[:, None]
    return S.reshape(P.shape)
def specs(V, J, fine):
    "a heavy frame of the time, as (points, quads)"
    PP = []; QQ = []; n = 0; ns, nr, rt = (22, 5, .021) if fine else (10, 3, .027); ex, ey = abs(J['eyeL'][0]) + .02, J['eyeL'][1] - .02; H = V[:13380]; f = H[(np.abs(H[:, 0]) < .62) & (np.abs(H[:, 1] - ey) < .24) & (np.abs(H[:, 0]) > .12)]; zf = f[:, 2].max() + .035
    def tube(L, close=False):
        nonlocal n; L = np.array(L); d = np.gradient(L, axis=0) if not close else np.roll(L, -1, 0) - np.roll(L, 1, 0); R = [ring(p, rt, q, nr) for p, q in zip(L, nrm(d))]; gP, gq = grid(np.array(R)); PP.append(gP); QQ.append(gq + n); n += len(gP)
    bow = lambda x: zf - .11 * (abs(x) / .62) ** 2.4
    for s in (-1, 1):
        o = []
        for a in np.linspace(0, 2 * np.pi, ns): c, q = np.cos(a), np.sin(a); x = s * (ex + .265 * np.sign(c) * abs(c) ** .75); o.append([x, ey + (.205 if q > 0 else .235) * np.sign(q) * abs(q) ** .8, bow(x)])
        tube(o); xo = s * (ex + .265); ear = np.array([s * (np.abs(H[(np.abs(H[:, 1] - ey) < .1) & (np.abs(H[:, 2] - J['head'][2] - .35) < .15), 0]).max() + .03), ey + .06, J['head'][2] + .10]); tube([[xo, ey + .09, bow(xo)], [xo + s * .05, ey + .10, bow(xo) - .08], (np.array([xo + s * .05, ey + .10, bow(xo) - .08]) + ear) / 2, ear, ear + [0, -.22, -.16]])
    tube([[x, ey + .07 + .03 * np.cos(x / .06), zf + .0] for x in np.linspace(-(ex - .265), ex - .265, 5)]); P = np.concatenate(PP); return P, np.concatenate(QQ)
AZ = np.degrees(np.arctan2(ax_, z - .15))
OLDH, OLDF = b.hairmask, b.facemask
def hairmask(kind):
    if kind == 'fringe': # bald on top, a ring of hair round the back
        m = OLDH('thin'); top = np.interp(AZ, [0, 60, 80, 100, 140, 180], [6.0, 7.2, 7.75, 7.95, 7.9, 7.85]); return m * ss(.10, -.12, y - top)
    if kind in ('wrap', 'full', 'topi'): return OLDH('short' if kind != 'topi' else 'thin') * ss(.12, -.06, y - (7.28 + (.22 if kind == 'wrap' else .60)))
    return OLDH({'mop': 'short', 'open': 'bun', 'bob': 'short', 'twin': 'bun', 'wrap': 'short', 'full': 'short', 'side2': 'side', 'greybun': 'bun', 'mous': 'short', 'mousthin': 'thin'}.get(kind, kind))
def facemask(kind):
    m = OLDF('short' if kind in ('bun', 'plait', 'bob', 'open', 'twin') else 'moustache')
    if kind in ('wrap', 'full'): # a full beard: cheeks, jaw, chin and the upper throat, clear of the lips
        up = np.interp(ax_, [0, .20, .34, .5, .68, .80], [6.60, 6.61, 6.70, 6.80, 6.98, 7.30]); q = ss(.05, -.06, y - up) * ss(5.95, 6.2, y) * ss(-.12, .12, z - .05) * (hb > .55); lip = ss(.46, .36, ax_) * ss(6.56, 6.62, y) * ss(6.86, 6.80, y) * 0
        m = np.maximum(m, q * (1 - lip))
    return m
b.hairmask = hairmask; b.facemask = facemask
HEAD = lambda V: (V[:13380], BODY & (np.isin(np.arange(len(F)), np.where((hb[F] > .3).all(1))[0])))
def rayh(V, fq, o, d):
    h = ray(V, fq, np.asarray(o, float), np.asarray(d, float)); return h[0] if h else None
def solid(m, P, w, uv=None, flip=False, slot=0):
    gP, gq = grid(np.asarray(P)); m.add(gP, gq[:, ::-1] if flip else gq, w(gP) if callable(w) else w, uv, slot); return gP
def extra(c, mix, outfit, hair, name):
    V = relax(morph(V0, mix)); J = c['J']; parts = c['parts']; C = parts['cloth']; fq = F[BODY & (hb[F] > .25).all(1)]; hd = lambda P: one(len(P), 'head'); H0 = J['head']; ey = J['eyeL'][1]; cz = H0[2] + .15
    top = V[:13380, 1].max(); bh = parts['hair']
    def radius(a, yy, hc=None): # distance from the head's axis to the skin
        o = np.array([0, min(yy, top - .25), cz]); h = rayh(V, fq, o, [np.sin(a), 0, np.cos(a)]); return np.linalg.norm(h - o) if h is not None else .75
    def fallw(P, y0, y1): # hair that leaves the head and lies on the shoulders
        f = ss(y0, y1, P[:, 1]); w = np.zeros((len(P), len(B))); w[:, BI['head']] = 1 - f; w[:, BI['neck']] = f * (1 - f) * .8; w[:, BI['chest']] = f - f * (1 - f) * .8; return w
    X = parts.get('bun') or Mesh(); parts['bun'] = X
    if hair in ('open', 'bob'):
        long = hair == 'open'; bot = J['chest'][1] - 1.1 if long else J['jaw'][1] - .62; lim = np.radians(63 if long else 58); A = np.linspace(lim, 2 * np.pi - lim, 61); rows = 26; L = []; CP = np.concatenate(C.P); CQ = np.concatenate(C.Q); allV = np.concatenate([CP, V]); allq = np.concatenate([CQ, F[BODY] + len(CP)])
        for i in range(rows):
            t = i / (rows - 1); yy = top + .05 - (top + .05 - bot) * t ** .92; o = []
            for k, a in enumerate(A):
                side = abs(np.cos(a / 2)); h = min(yy, top - .30); r = radius(a, max(h, J['jaw'][1] + .1)); cr = np.sqrt(max(0, 1 - ((max(yy, top - .85) - (top - .85)) / .87) ** 2)); r = r * cr if yy > top - .85 else r
                r += (.10 if long else .15) + .05 * np.sin(k * 1.9 + 2 * np.sin(t * 5)) * ss(.2, .8, t) + (.10 * ss(.2, .55, t) if not long else .06 * ss(.15, .5, t)) - (.16 * ss(.86, 1, t) if not long else 0)
                P0 = np.array([np.sin(a) * r, yy, cz + np.cos(a) * r - .05 * t])
                if long and yy < J['neck'][1] + .9: # rest on the back and shoulders
                    back = max(0, -np.cos(a)); hh = rayh(allV, allq, [np.sin(a) * r * .8, yy, J['chest'][2]], [0, 0, -1.]); zz = (hh[2] if hh is not None else J['chest'][2] - .9) - .10; g = ss(J['neck'][1] + .9, J['neck'][1] - .3, yy); xs = np.sin(a) * r * (1 + .18 * g); P0 = np.array([xs, yy, P0[2] * (1 - g) + min(P0[2], zz) * g])
                o.append(P0)
            L.append(o)
        L = np.array(L); S = L.copy()
        for _ in range(3): S[1:-1] = .5 * S[1:-1] + .25 * (S[:-2] + S[2:]); S[:, 1:-1] = .5 * S[:, 1:-1] + .25 * (S[:, :-2] + S[:, 2:])
        if long: k = int(rows * .5); S[k:] = lift(S[k:], C, .12); S[1:-1] = .5 * S[1:-1] + .25 * (S[:-2] + S[2:])
        uv = np.stack([np.tile(np.linspace(0, 1.2, 61), rows), np.repeat(np.linspace(0, 2.4, rows), 61)], 1); solid(X, S, lambda P: fallw(P, J['neck'][1] + .9, J['neck'][1] - .4) if long else hd(P), uv, True); inn = S.copy(); q = inn - np.array([0, 0, cz]); q[:, :, 1] = 0; inn = inn - .07 * nrm(q); solid(X, inn, lambda P: fallw(P, J['neck'][1] + .9, J['neck'][1] - .4) if long else hd(P), uv)
    if hair == 'mop' or hair == 'side2': # the full, combed hair of the time: a cap of hair with height above the forehead
        A = np.linspace(0, 2 * np.pi, 61); rows = 16; L = []
        for i in range(rows):
            t = i / (rows - 1); o = []
            for a in A:
                w0 = abs((a + np.pi) % (2 * np.pi) - np.pi); yb = np.interp(np.degrees(w0), [0, 25, 45, 62, 80, 100, 130, 180], [ey + .66, ey + .64, ey + .50, ey + .22, ey - .02, ey - .02, ey - .45, ey - .72]); yy = yb + (top - yb) * np.sin(t * np.pi / 2); r = radius(a, yy); cr = np.sqrt(max(0, 1 - ((max(yy, top - .85) - (top - .85)) / .86) ** 2)); r = r * cr if yy > top - .85 else r
                f = np.exp(-(w0 / .75) ** 2); th = (.05 + .17 * np.sin(min(1, t * 2.4) * np.pi / 2)) * (1 + .5 * f) + .014 * np.sin(a * 17 + 5 * t) * ss(.05, .3, t); part = .10 * np.exp(-(((np.sin(a) * r) - .30) / .10) ** 2) * ss(.45, .8, t) if hair == 'side2' else .10 * np.exp(-((np.sin(a) * r) / .10) ** 2) * ss(.45, .8, t) * (np.cos(a) > -.2)
                o.append([np.sin(a) * (r + th), yy + th * (.45 + .7 * np.sin(t * np.pi / 2)) - part, cz + np.cos(a) * (r + th)])
            L.append(o)
        uv = np.stack([np.tile(np.linspace(0, 1.6, 61), rows), np.repeat(np.linspace(0, 1.4, rows), 61)], 1); solid(X, L, hd, uv)
    if hair == 'twin':
        X.__init__()
        for sg in (-1, 1):
            c0 = H0 + [sg * .86, -.05, -.45]
            for ph in (0, 1):
                pts = [c0 + [sg * (.10 + .05 * min(k, 5)) + (.10 if ph else -.10) * np.sin(k * 1.05), -.02 - k * .19, .02 * k + .08 * np.cos(k * 1.05) * (1 if ph else -1)] for k in range(14)]; L = [ring(p, (.155 * (1 - .03 * k) * (1 if k < 13 else .3),) * 2, [0, 1, 0], 10) for k, p in enumerate(pts)]; gP, gq = grid(np.array(L)); kk = np.repeat(np.arange(14), 11); w = one(len(gP), 'head'); f = ss(4, 12, kk) * .7; w[:, BI['head']] = 1 - f; w[:, BI['chest']] = f; X.add(gP, gq, w, None, 0)
            for yy, k in ((c0[1] - 2.3, 12), (c0[1] + .02, 0)): # ribbons
                p = c0 + [sg * (.10 + .05 * min(k, 5)), yy - c0[1], .02 * k]
                for d in (-1, 1): L = [ring(p + [sg * .02, d * .02, d * .02 + d * .26 * u], (.05 + .11 * np.sin(u * np.pi) , .05 + .09 * np.sin(u * np.pi)), [0, 0, 1], 8) for u in np.linspace(0, 1, 6)]; gP, gq = grid(np.array(L)); w = one(len(gP), 'head'); f = .7 * ss(4, 12, k); w[:, BI['head']] = 1 - f; w[:, BI['chest']] = f; C.add(gP, gq, w, None, SLOT['tie'])
    # ---- headgear
    if hair == 'wrap': # turban: overlapping turns that rise to a peak at the front
        A = np.linspace(0, 2 * np.pi, 97); n = 7; L = []
        for i in range(n):
            for u in (0, .16, .5, .84, 1):
                o = []
                for a in A:
                    w0 = (a + np.pi) % (2 * np.pi) - np.pi; f = max(0, np.cos(w0)); s = np.sin(w0); yb = ey + .36 + .16 * f ** 3 - .36 * (1 - f) ** 1.0 - .20 * ss(1.6, 3.1, abs(w0)); yt = top + .42 + .22 * f; t = (i + u) / n; cross = .11 * abs(s) * f * (1 if i % 2 else .6); yy = yb + (yt - yb) * t ** .95 + (cross - .05) * np.sin(np.pi * t)
                    r0 = radius(a, min(yb + .1, top - .4)); k = np.sin(min(1, (1 - t) * 1.55 + .02) * np.pi / 2) ** .62; puff = .10 + .20 * np.sin(np.pi * min(1, t * .9 + .12)) ** .8; lap = .055 * np.sin(u * np.pi) ** .5 * (1 - .4 * t)
                    r = (r0 + puff + lap) * k; o.append([np.sin(a) * r * (1.03 + .05 * abs(s)), yy, cz - .03 + np.cos(a) * r])
                L.append(o)
        solid(C, L, hd, np.stack([np.tile(np.linspace(0, 3, 97), len(L)), np.repeat(np.linspace(0, 2, len(L)), 97)], 1), slot=SLOT['tie'])
        tri = [[[x * (1 - v) * .62, ey + .60 - .16 * abs(x) + (.36) * v, 0] for x in np.linspace(-1, 1, 7)] for v in np.linspace(0, 1, 5)]; tri = np.array(tri)
        for p in tri.reshape(-1, 3): a = np.arctan2(p[0], 1.1); p[2] = cz + np.cos(a) * (radius(a, ey + .5) + .16)
        solid(C, tri, hd, slot=SLOT['vest'])
    if name in ('maulana', 'neta'):
        A = np.linspace(0, 2 * np.pi, 49); L = []; topi = name == 'neta'; yb = ey + (.62 if topi else .72)
        for h, k, dz in (((0, 1.0, 0), (.02, 1.02, 0), (.55, 1.0, 0), (.86, .92, 0), (.90, .86, 0), (.80, .5, 0), (.76, .02, 0)) if topi else ((0, 1.0, 0), (.02, 1.02, 0), (.42, .99, 0), (.62, .88, 0), (.72, .66, 0), (.76, .34, 0), (.77, .01, 0))):
            o = []
            for a in A: r = radius(a, yb) + .13; q = (abs(np.sin(a)) ** 1.6 * .45 * ss(.3, .9, h) if topi else 0); o.append([np.sin(a) * r * k * (1 - q), yb + h - .16 * (1 - np.cos(a)) * .5 + (.10 * np.cos(a) * h if topi else 0), cz + np.cos(a) * r * k])
            L.append(o)
        solid(C, L, hd, slot=SLOT['white'])
    # ---- dupatta: over both shoulders, low across the chest, ends down the back
    if name in ('lady', 'beti2'):
        SP = np.concatenate(C.P); SQ = np.concatenate(C.Q); SW = np.concatenate(C.W); keep = (SW[:, [BI[x + s] for x in ('farm', 'ftw', 'hand') for s in 'LR']].sum(1)[SQ].max(1) < .3); SQ = SQ[keep]; bod = np.concatenate([SP, V]); bq = np.concatenate([SQ, F[BODY & ~(armw_[F] > .3).any(1)] + len(SP)]); sx = J['uarmL'][0] * .62; zc = J['uarmL'][2]; sh = J['uarmL'][1] + .15; lowf = J['chest'][1] - .05; L = []
        for s in np.linspace(-1, 1, 81): # one tail, over a shoulder, across the chest, over the other shoulder, the other tail
            u = abs(s); sg = np.sign(s) if s else 1.; o = []
            for v in np.linspace(-1, 1, 9):
                fold = .035 * np.sin(v * 10 + s * 3) + .03
                if u > .60: k = (u - .60) / .40; xx = sg * sx * (1 - .10 * k) - sg * v * .36; yy = sh - .25 - 4.4 * k; h = rayh(bod, bq, [xx, yy, zc], [0, 0, -1.]); o.append([xx, yy, (h[2] if h is not None else -.9) - .08 - fold])
                elif u > .42: k = (.60 - u) / .18; ph = np.pi * (1 - (.10 + .80 * k)); d = np.array([0, np.sin(ph), np.cos(ph)]); xx = sg * sx - sg * v * .36; h = rayh(bod, bq, [xx, sh - .75, zc], d); o.append((h if h is not None else np.array([xx, sh, zc])) + d * (.08 + fold))
                else: k = u / .42; ang = np.pi / 2 * k ** 1.5; cx, cy = sx * np.sin(k * np.pi / 2), lowf + (sh - .25 - lowf) * (1 - np.cos(k * np.pi / 2)); wx, wy = np.sin(ang), -np.cos(ang); xx, yy = sg * (cx - v * .36 * wx), cy + v * .30 * -wy; h = rayh(bod, bq, [xx, yy, zc], [0, 0, 1.]); o.append([xx, yy, (h[2] if h is not None else .8) + .07 + fold])
            L.append(o)
        L = np.array(L)
        for _ in range(8): L[1:-1] = .5 * L[1:-1] + .25 * (L[:-2] + L[2:])
        for _ in range(1): L[:, 1:-1] = .6 * L[:, 1:-1] + .2 * (L[:, :-2] + L[:, 2:])
        L = lift(L, C, .085, 3); L[1:-1] = .5 * L[1:-1] + .25 * (L[:-2] + L[2:]); L = lift(L, C, .06)
        tr = cKDTree(np.concatenate(C.P)); ww = np.concatenate(C.W); gP, gq = grid(L); w = skinw(gP, tr, ww, 6)
        for sd in 'LR': m = w[:, BI['uarm' + sd]] * .8; w[:, BI['uarm' + sd]] -= m; w[:, BI['chest']] += m
        C.add(gP, gq, w, np.stack([np.repeat(np.linspace(0, 6, len(L)), 9), np.tile(np.linspace(0, 1, 9), len(L))], 1), SLOT['lace'])
    if hair in ('wrap', 'full'): # the beard has length
        m = parts['beard']; P = np.concatenate(m.P); Q = np.concatenate(m.Q); n = vnorm(P, Q); f = m.dens * ss(ey - .45, ey - .75, P[:, 1]) ; ln = np.interp(P[:, 1], [ey - 1.35, ey - .95, ey - .5], [.20 if hair == 'wrap' else .34, .10, .035]); P = P + n * (f * ln)[:, None]; P[:, 1] -= f * ss(ey - .8, ey - 1.2, P[:, 1]) * (.10 if hair == 'wrap' else .42); P = laplace(P, Q, 6, .5, pin=border(Q, len(P))); P = P + n * .012 * m.dens[:, None]; m.P = [P]
    if hair in ('open', 'bob', 'mop', 'side2') and X.n: # no short hair growing through the long
        bh.dens0 = bh.dens.copy(); P = np.concatenate(bh.P); n = vnorm(P, np.concatenate(bh.Q)); XP = np.concatenate(X.P); nx = np.linalg.norm(XP[1:] - XP[:-1], axis=1) < .3; XP = np.concatenate([XP, .5 * (XP[1:] + XP[:-1])[nx]]); d, i = cKDTree(XP).query(P + n * .12, 6); q = XP[i] - P[:, None]; h = (q * n[:, None]).sum(2); lat = np.sqrt(np.maximum(0, (q ** 2).sum(2) - h ** 2)); bh.dens = np.where(((h > .0) & (lat < .11)).any(1) & ((P[:, 1] < ey - .05) | (hair in ('mop', 'side2'))), 0, bh.dens)
        if hair in ('mop', 'side2'): bh.dens = bh.dens * ss(ey - .40, ey - .25, P[:, 1] + .6 * np.maximum(0, P[:, 2] - cz + .1))
    if not X.n: parts.pop('bun')
    if name in ('miss',): # no bindi, bangles kept off: she is dressed for the office
        pass
armw_ = W[:, [BI[x + s] for x in ('uarm', 'farm', 'ftw', 'hand', 'th1', 'th2', 'in1', 'in2', 'fi1', 'fi2') for s in 'LR']].sum(1)
def child(sex, race, k=1.):
    m = [(f'macrodetails/{r}-{sex}-child', w * k) for r, w in race.items()] + [(f'macrodetails/universal-{sex}-child-averagemuscle-averageweight', k)]
    return m + [(n, w * (1 - k)) for n, w in macro(sex, 0, race)]
EU = {'caucasian': .98, 'asian': .01, 'african': .01}
MORE = [
 ('aunty', 'female', macro('female', .45, IND, weight=.75, muscle=-.2, height=-.15) + [('head/head-round', .6), ('neck/neck-double-incr', .4), nose('flaring-incr', .3)], 'sari', 'bun'),
 ('granny', 'female', macro('female', .95, IN2, weight=.0, muscle=-.5, height=-.45) + [('head/head-oval', .3), nose('hump-incr', .4), ('ears/l-ear-scale-incr', .3), ('ears/r-ear-scale-incr', .3)], 'sari', 'bun'),
 ('lady', 'female', macro('female', .05, IN2, weight=-.05, height=.1, prop=.4) + [('head/head-oval', .7), ('eyes/l-eye-scale-incr', .35), ('eyes/r-eye-scale-incr', .35), ('mouth/mouth-upperlip-volume-incr', .3)], 'kurta', 'open'),
 ('miss', 'female', macro('female', .10, IND, weight=-.25, height=.2, prop=.3) + [('head/head-rectangular', .3), nose('scale-horiz-decr', .3), ('eyes/l-eye-scale-incr', .2), ('eyes/r-eye-scale-incr', .2)], 'casual', 'bob'),
 ('uncle', 'male', macro('male', .50, IN3, weight=.95, muscle=-.45, height=-.15) + [('head/head-round', .8), ('neck/neck-double-incr', .5), ('stomach/stomach-pregnant-incr', .25), nose('flaring-incr', .3)], 'casual', 'mousthin'),
 ('sardar', 'male', macro('male', .30, IN2, weight=.45, muscle=.2, height=.12) + [('head/head-square', .3), nose('hump-incr', .4), nose('scale-horiz-incr', .15)], 'casual', 'wrap'),
 ('maulana', 'male', macro('male', .55, IN2, weight=.15, muscle=-.2) + [('head/head-oval', .4), nose('hump-incr', .5)], 'kurta', 'full'),
 ('neta', 'male', macro('male', .65, IND, weight=.5, muscle=-.3, height=-.1) + [('head/head-round', .4), nose('flaring-incr', .4), ('neck/neck-double-incr', .4)], 'kurta', 'topi'),
 ('dude', 'male', macro('male', .0, IND, weight=-.4, muscle=.05, height=.12) + [('head/head-triangular', .4), ('chin/chin-prominent-incr', .2), ('cheek/l-cheek-bones-incr', .3), ('cheek/r-cheek-bones-incr', .3)], 'casual', 'mop'),
 ('babu', 'male', macro('male', .68, IN3, weight=-.2, muscle=-.5, height=-.25) + [('head/head-triangular', .4), nose('point-down', .3), ('ears/l-ear-scale-incr', .35), ('ears/r-ear-scale-incr', .35)], 'casual', 'fringe'),
 ('firang', 'male', macro('male', .30, EU, weight=.2, muscle=.1, height=.18) + [('head/head-rectangular', .4), ('chin/chin-prominent-incr', .3)], 'casual', 'side2'),
 ('boy', 'male', child('male', IND) , 'casual', 'side2'),
 ('beti', 'female', child('female', IN2), 'kurta', 'twin'),
]
if __name__ == '__main__':
    ALL = [tuple(p) for p in PEOPLE] + MORE
    only = sys.argv[2].split(',') if len(sys.argv) > 2 else None; meta = []
    for name, sex, mix, outfit, hair in ALL:
        if only and name not in only: continue
        mix = [(n, w) for n, w in mix if abs(w) > 1e-6]
        if name not in ('boy', 'beti'): mix += [('measure/measure-shoulder-dist-decr', .55 if sex == 'male' else .35)] + ([(f'armslegs/{s}-upperarm-shoulder-muscle-decr', .5) for s in 'lr'] if sex == 'male' else []); hk = {'open': 'plait', 'bob': 'side', 'twin': 'plait'}.get(hair)
        # build.py makes jasmine, bindi, studs and bangles for anybody with tied hair
        c = person(name, sex, mix, outfit, 'bun' if hair in ('open', 'twin') else hair)
        if hair in ('open', 'twin'): C = c['parts']['cloth']; drop = SLOT['flower']; keep = [i for i, s in enumerate(C.S) if not (np.ndim(s) and len(s) and s[0] == drop)]; off = np.cumsum([0] + [len(p) for p in C.P]); Q = []; n = 0
        if hair in ('open', 'twin'):
            for i in keep: Q.append(C.Q[i] - off[i] + n); n += len(C.P[i])
            C.P = [C.P[i] for i in keep]; C.W = [C.W[i] for i in keep]; C.U = [C.U[i] for i in keep]; C.S = [C.S[i] for i in keep]; C.Q = Q; C.n = n; c['parts']['bun'] = Mesh()
        extra(c, mix, outfit, hair, name); k = 1.
        if sex and name in ('boy', 'beti'): k = 16.6 / (relax(morph(V0, mix))[:13380, 1].max() - c['lo'])
        two = sex == 'male' and name not in ('boy',) or sex == 'female' and name not in ('beti', 'hostess', 'hostess2'); VV = relax(morph(V0, mix)); blob = bytearray()
        def put(a):
            while len(blob) % 4: blob.append(0)
            o = len(blob); blob.extend(a.tobytes()); return o
        conv = lambda P: np.stack([P[:, 2] * .1, (P[:, 1] - c['lo']) * .1, -P[:, 0] * .1], 1) * k; e = dict(mo=int(hair in NATIVE), name=name, female=c['female'], outfit=outfit, hair={'open': 'bun', 'twin': 'bun', 'bob': 'side', 'mop': 'side', 'side2': 'side', 'wrap': 'short', 'full': 'short', 'mous': 'moustache', 'mousthin': 'moustache', 'fringe': 'thin', 'topi': 'moustache'}.get(hair, hair), joints=[[round(float(v), 4) for v in conv(c['J'][q][None])[0]] for q in B], parts={}); 
        cs = np.concatenate(c['parts']['cloth'].S); cy = (np.concatenate(c['parts']['cloth'].P)[:, 1] - c['lo']) * .1 * k; e['belt'] = round(float(np.median(cy[cs == SLOT['belt']])), 3) if (cs == SLOT['belt']).any() else 0; e['hem'] = round(float(np.percentile(cy[cs == SLOT['trouser']], .5)), 3) if (cs == SLOT['trouser']).any() and outfit != 'sari' else 0
        if hair in ('wrap', 'full'): e['full'] = 1
        if k != 1: e['kid'] = round(1 / k, 3)
        c['parts'] = {q: m for q, m in c['parts'].items() if m.n}; occ = occlude(c['parts']); c['parts']['lod'] = lod(c['parts'], occ, {'skin': 1500, 'cloth': 2000 if hair in ('wrap', 'twin') or name == 'lady' else 1700, 'sari': 1500, 'hair': 420, 'bun': 420, 'beard': 260, 'eye': 120}); occ['lod'] = c['parts']['lod'].occ
        if two: # spectacles, worn by those who need them
            for q, fine in (('cloth', 1), ('lod', 0)):
                m = c['parts'][q]; P, Q = specs(VV, c['J'], fine); nn = vnorm(P, Q)
                if getattr(m, 'norm', None) is not None: m.norm = np.concatenate([m.norm, nn])
                m.add(P, Q, one(len(P), 'head'), None, SLOT['specs']); occ[q] = np.concatenate([occ[q], np.ones((len(P), 2))])
                if hasattr(m, 'dens') and q == 'lod': m.dens = np.concatenate([m.dens, np.zeros(len(P))])
        for q in ('skin', 'cloth', 'sari', 'hair', 'beard', 'bun', 'cap', 'eye', 'lash', 'teeth', 'lod'):
            m = c['parts'].get(q)
            if not m: continue
            if q == 'lod': near = len(blob)
            P = np.concatenate(m.P); Q = np.concatenate(m.Q); w = np.concatenate(m.W); uv = np.concatenate(m.U); S = np.concatenate(m.S); n = getattr(m, 'norm', None); n = vnorm(P, Q) if n is None else n; T = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]); T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; assert len(P) < 65536; i4 = np.argsort(-w, 1, kind='stable')[:, :4]; w4 = np.take_along_axis(w, i4, 1); w4 /= np.maximum(w4.sum(1, keepdims=True), 1e-9); wq = np.round(w4 * 255).astype(int); wq[:, 0] += 255 - wq.sum(1); pp = conv(P); nn = np.stack([n[:, 2], n[:, 1], -n[:, 0]], 1); dn = m.dens if hasattr(m, 'dens') and len(m.dens) == len(P) else (np.ones(len(P)) if q == 'bun' else np.zeros(len(P)))
            e['parts'][q] = dict(n=len(P), i=len(T) * 3, p=put(np.round(pp * 8000).astype('<i2')), nr=put(np.concatenate([np.round(nn * 127), np.zeros((len(nn), 1))], 1).astype('i1')), uv=put((np.round(uv * 8192) / 8192).astype('<f4')), si=put(i4.astype('u1')), sw=put(wq.astype('u1')), a=put(np.stack([S, *(np.clip(occ[q], 0, 1).T * 255), np.clip(dn, 0, 1) * 255], 1).astype('u1')), x=put(T.astype('<u2')))
        e['near'] = near; open(f'{OUT}/{name}.bin', 'wb').write(blob); json.dump(e, open(f'{OUT}/{name}.json', 'w'), separators=(',', ':')); print(name, len(blob), {q: v['n'] for q, v in e['parts'].items()}, round(1 / k, 3), flush=True)
