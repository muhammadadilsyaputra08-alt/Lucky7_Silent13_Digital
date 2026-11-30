"""Simulator Lucky 7 & Silent 13. Aturan PRD + flag perbaikan (R*) agar bisa A/B test."""
import random, sys
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from data import PERSONS, CASES

ZONE = {p['no']: p['zone'] for p in PERSONS}
def clue_ok(c, p):
    """Predikat petunjuk Case -> Person (diturunkan dari teks petunjuk data.py)."""
    t = c['clue']; ok = True
    P = p
    if 'akses ke ' in t and 'tidak punya' not in t:
        room = t.split('akses ke ')[1].split(' dan')[0].strip('.')
        ok &= P['room'] == room
    if 'tidak punya akses ke ' in t:
        ok &= P['room'] != t.split('akses ke ')[1].strip('.')
    if 'Simbol pelaku' in t:
        ok &= P['sym_name'] in t
    if 'aksesori' in t.lower() and 'TIDAK' not in t:
        zs = [z for z in ('KEPALA', 'WAJAH', 'DADA', 'LEHER') if z in t]
        if zs: ok &= P['zone'] in zs
    if 'TIDAK memakai aksesori kepala' in t:
        ok &= P['zone'] != 'KEPALA'
    return ok

def valid_persons(c):
    r = [p['no'] for p in PERSONS if clue_ok(c, p) and (c['target'] == 13 or p['alibi'] == c['target'])]
    return r

CFG = dict(late_bonus=0, late_from=3, handmax=99, target=100, case_reshuffle=False, superstition_block_ask=False, maxreq=3)

def new_deck():
    proof = [('D1', v) for v in range(1, 7) for _ in (0, 1)] + [('D2', v) for v in range(1, 7) for _ in (0, 1)] \
          + [('M', 0)] * 12 + [('M', 1)] * 4
    act = []
    for k, n in (('reroll', 4), ('charm', 4), ('cat', 4), ('theft', 3), ('switch', 3), ('double', 2)): act += [k] * n
    return proof, act, [c['no'] for c in CASES]
CBY = {c['no']: c for c in CASES}

def solutions(target):
    return [(a, b, m) for a in range(1, 7) for b in range(1, 7) for m in (0, 1) if a + b + m == target]

class Game:
    def __init__(s, n, seed, cfg=None, pol=None):
        s.cfg = dict(CFG, **(cfg or {})); s.r = random.Random(seed); s.n = n
        pr, ac, cs = new_deck()
        for d in (pr, ac, cs): s.r.shuffle(d)
        s.proof, s.act, s.case = pr, ac, cs
        s.dp, s.da, s.dc = [], [], []
        s.hand = [[] for _ in range(n)]; s.action = [None] * n; s.cur = [None] * n
        s.score = [0] * n; s.solved = [0] * n; s.s13 = [0] * n; s.turns = 0; s.solves_by_cat = {}
        s.t0 = [0] * n; s.dur = {}
        s.pol = pol or [None] * n; s.log = {'wrong': 0, 'cat_used': 0, 'cat_hold': 0, 'stall': 0}
        s.seen = [[set() for _ in range(n)] for _ in range(n)]  # s.seen[i][j]: kartu yg i tahu j punya (publik)
        s.nothave = [[set() for _ in range(n)] for _ in range(n)]
        for i in range(n):
            s.cur[i] = s.draw_case()
            for _ in range(3): s.drawp(i)
            s.action[i] = s.draw_act()
        for i in range(s.cfg['late_from'], n):
            for _ in range(s.cfg['late_bonus']): s.drawp(i)
    def draw_case(s):
        if not s.case and s.cfg['case_reshuffle'] and s.dc:
            s.case, s.dc = s.dc, []; s.r.shuffle(s.case)
        return s.case.pop() if s.case else None
    def draw_act(s):
        if not s.act and s.da: s.act, s.da = s.da, []; s.r.shuffle(s.act)
        return s.act.pop() if s.act else None
    def drawp(s, i):
        if not s.proof and s.dp: s.proof, s.dp = s.dp, []; s.r.shuffle(s.proof)
        if s.proof: s.hand[i].append(s.proof.pop()); return True
        return False
    def can_solve(s, i):
        c = s.cur[i]
        if c is None: return None
        h = s.hand[i]; t = CBY[c]['target']
        for a, b, m in solutions(t):
            if ('D1', a) in h and ('D2', b) in h and ('M', m) in h: return (a, b, m, 0)
        if s.action[i] == 'charm' and ('M', 0) in h:
            for a, b, m in solutions(t):
                if m == 1 and ('D1', a) in h and ('D2', b) in h: return (a, b, 0, 1)
        return None
    def relevant(s, i):
        if s.cur[i] is None: return {}
        t = CBY[s.cur[i]]['target']; h = s.hand[i]; out = {}
        for a, b, m in solutions(t):
            for card in (('D1', a), ('D2', b), ('M', m)):
                if card not in h: out[card] = out.get(card, 0) + 1
        return out
    def over(s, i):
        while len(s.hand[i]) > s.cfg['handmax']:
            keep = s.pol[i].discard(s, i) if s.pol[i] else s.hand[i][0]
            s.hand[i].remove(keep); s.dp.append(keep)
    def finished(s): return max(s.score) >= s.cfg['target']
    def play(s, maxturns=600):
        last = None; i = 0
        while s.turns < maxturns:
            s.turn(i % s.n); s.turns += 1; i += 1
            if last is None and s.finished(): last = (i // s.n + 1) * s.n if i % s.n else i
            if last is not None and i >= last: break
            if s.cur.count(None) == s.n: break
        return s
    def turn(s, i):
        pol = s.pol[i]; h = s.hand[i]
        # --- Investigation
        ok = 0
        if s.cur[i] is not None and not s.can_solve(i):
            while ok < s.cfg['maxreq']:
                rel = s.relevant(i)
                if not rel: break
                card, tgt = pol.ask(s, i, rel)
                if card is None: break
                opp = s.hand[tgt]
                if s.cfg['superstition_block_ask'] and card in opp and s.action[tgt] == 'cat' and pol.__class__ and s.pol[tgt].block(s, tgt, i):
                    s.action[tgt] = None; s.da.append('cat'); s.log['cat_used'] += 1
                    s.nothave[i][tgt].discard(card); break
                if card in opp:
                    opp.remove(card); h.append(card); ok += 1; s.seen[i][tgt].discard(card)
                    for k in range(s.n): s.nothave[k][tgt].discard(card)
                else:
                    for k in range(s.n): s.nothave[k][tgt].add(card)
                    s.drawp(i); break
                if s.can_solve(i): break
        # --- Action
        a = s.action[i]; bonus = 0
        if a and a != 'cat' and s.cur[i] is not None:
            use = pol.use_action(s, i)
            if use:
                if a == 'reroll':
                    d = [c for c in h if c[0] != 'M']
                    if d: x = pol.discard_dice(s, i, d); h.remove(x); s.dp.append(x); s.drawp(i)
                elif a == 'charm': pass  # dipakai saat solve
                elif a == 'theft':
                    opps = [j for j in range(s.n) if j != i and s.hand[j]]
                    if opps:
                        j = pol.theft_target(s, i, opps)
                        if s.action[j] == 'cat' and s.pol[j].block(s, j, i):
                            s.action[j] = None; s.da.append('cat'); s.log['cat_used'] += 1
                        else:
                            x = s.r.choice(s.hand[j]); s.hand[j].remove(x); h.append(x)
                elif a == 'switch':
                    s.dc.append(s.cur[i]); s.cur[i] = s.draw_case()
                elif a == 'double': bonus = 5
                if a != 'charm': s.action[i] = None; s.da.append(a)
        # --- Solve
        sol = s.can_solve(i)
        if sol and s.cur[i] is not None:
            a1, b1, m1, ch = sol
            if ch and s.action[i] != 'charm': sol = None
        if sol:
            a1, b1, m1, ch = sol; c = CBY[s.cur[i]]
            for card in (('D1', a1), ('D2', b1), ('M', 0 if ch else m1)): h.remove(card); s.dp.append(card)
            if ch: s.action[i] = None; s.da.append('charm')
            pts = {'LUCKY 7': 10, 'STANDARD': 15, 'SILENT 13': 25}[c['cat']]
            pts += bonus
            s.score[i] += pts; s.solved[i] += 1; s.s13[i] += c['cat'] == 'SILENT 13'
            s.solves_by_cat[c['cat']] = s.solves_by_cat.get(c['cat'], 0) + 1
            s.dur.setdefault(c['cat'], []).append(s.turns // s.n - s.t0[i]); s.t0[i] = s.turns // s.n
            s.dc.append(s.cur[i]); s.cur[i] = s.draw_case()
            while len(h) < 3 and s.drawp(i): pass
            if s.action[i] is None: s.action[i] = s.draw_act()
        s.over(i)
