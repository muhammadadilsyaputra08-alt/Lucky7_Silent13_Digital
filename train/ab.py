import statistics as st
from sim import *; from pol import Bot
def run(n, seed, cfg):
    g = Game(n, seed, cfg, [Bot(seed=seed + k) for k in range(n)]).play(); return g
base = dict(handmax=6, case_reshuffle=True)
for name, cfg in (('A base', base), ('B +cat blok permintaan', dict(base, superstition_block_ask=True)), ('C +late_bonus1', dict(base, late_bonus=1))):
    for n in (4, 6):
        G = [run(n, k, cfg) for k in range(200)]
        win0 = sum(g.score.index(max(g.score)) == 0 for g in G) / len(G)
        cu = sum(g.log['cat_used'] for g in G) / len(G)
        d = {k: round(st.mean(sum((g.dur.get(k, []) for g in G), [])), 1) for k in ('LUCKY 7', 'STANDARD', 'SILENT 13')}
        print(name, n, 'P1win %.2f (adil %.2f)' % (win0, 1 / n), 'rounds %.1f' % st.mean(g.turns // n for g in G), 'cat dipakai/game %.2f' % cu, 'ronde-per-solve', d,
              'poin/ronde', {k: round({'LUCKY 7': 10, 'STANDARD': 15, 'SILENT 13': 25}[k] / v, 2) for k, v in d.items()})
