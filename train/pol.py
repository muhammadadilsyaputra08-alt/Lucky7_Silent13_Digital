"""Bot berparameter (vektor bobot W). W dilatih lewat CEM di train.py."""
import random
class Bot:
    NW = 8
    def __init__(s, W=None, seed=0):
        s.W = W or [1.0, 1.0, 0.5, 0.5, 1.0, 0.0, 1.0, 0.5]; s.r = random.Random(seed)
    def ask(s, g, i, rel):
        W = s.W; best = None; bs = -1e9; from sim import solutions, CBY
        t = CBY[g.cur[i]]['target']; H = g.hand[i]; prog = {}
        for a, b, m in solutions(t):
            cs = (('D1', a), ('D2', b), ('M', m)); k = sum(c in H for c in cs)
            for c in cs:
                if c not in H: prog[c] = max(prog.get(c, 0), k)
        for card, cnt in rel.items():
            for j in range(g.n):
                if j == i or not g.hand[j]: continue
                sc = W[0] * cnt + W[1] * (card not in g.nothave[i][j]) * 1.0 + W[2] * len(g.hand[j]) / 5 \
                     + W[3] * prog[card] + s.r.random() * 0.01
                # estimasi: peluang j punya kartu ~ hand[j]/40 jika belum ketahuan
                if card in g.nothave[i][j]: sc -= 3
                sc += W[4] * (1.0 if card[0] != 'M' else 0.3) - W[5] * (g.proof == [])
                if sc > bs: bs, best = sc, (card, j)
        return best if best else (None, None)
    def use_action(s, g, i):
        a = g.action[i]
        if a == 'reroll': return g.hand[i] and len(g.hand[i]) >= 3 and s.W[6] > 0
        if a == 'switch':
            t = g.cur[i] and __import__('sim').CBY[g.cur[i]]['target']
            return t == 13 and s.W[7] > 0.3 and ('M', 1) not in g.hand[i]
        if a == 'theft': return s.W[6] > 0.2
        if a == 'double': return g.can_solve(i) is not None
        return False
    def discard_dice(s, g, i, d):
        rel = g.relevant(i)
        return min(d, key=lambda c: rel.get(c, 0))
    def theft_target(s, g, i, opps): return max(opps, key=lambda j: len(g.hand[j]) + g.score[j] / 50)
    def block(s, g, i, att): return True
    def discard(s, g, i):
        rel = g.relevant(i)
        return min(g.hand[i], key=lambda c: (rel.get(c, 0), -g.hand[i].count(c)))
