import sys, statistics as st
from sim import *; from pol import Bot
from multiprocessing import Pool
def run(args):
    n, seed, cfg = args
    g = Game(n, seed, cfg, [Bot(seed=seed + k) for k in range(n)]).play()
    return dict(turns=g.turns // n, mx=max(g.score), win=g.score.index(max(g.score)), hm=max(len(h) for h in g.hand),
                sc=g.score, cat=g.solves_by_cat, left=len(g.case), end=g.finished())
if __name__ == '__main__':
    for cfg in (dict(), dict(handmax=6), dict(handmax=6, case_reshuffle=True)):
        for n in (2, 4, 6):
            R = [run((n, k, cfg)) for k in range(150)]
            print(cfg, n, 'rounds', st.mean(r['turns'] for r in R), 'maxscore', st.mean(r['mx'] for r in R),
                  'reach100', sum(r['end'] for r in R) / len(R), 'handmax', max(r['hm'] for r in R),
                  'P1win', sum(r['win'] == 0 for r in R) / len(R), {k: sum(r['cat'].get(k, 0) for r in R) / len(R) for k in ('LUCKY 7', 'STANDARD', 'SILENT 13')})
