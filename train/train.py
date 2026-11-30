"""CEM self-play: melatih vektor bobot Bot. Fitness = rasio skor kandidat vs rata-rata 5 bot baseline."""
import json, random, sys, time, statistics as st
from sim import Game; from pol import Bot
CFG = dict(handmax=6, case_reshuffle=True, superstition_block_ask=True)
def fit(W, games, rs):
    tot = 0; wins = 0
    for k in range(games):
        n = rs.choice((3, 4, 5, 6)); seat = rs.randrange(n)
        pols = [Bot(seed=rs.randrange(10**6)) for _ in range(n)]; pols[seat] = Bot(W, seed=rs.randrange(10**6))
        g = Game(n, rs.randrange(10**9), CFG, pols).play()
        tot += g.score[seat] / (sum(g.score) or 1) * n; wins += g.score[seat] == max(g.score)
    return tot / games, wins / games
if __name__ == '__main__':
    GEN, POP, GAMES = int(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3]); rs = random.Random(7)
    mu = [1.0, 1.0, 0.5, 0.0, 1.0, 0.0, 1.0, 0.5]; sd = [0.8] * 8; hist = []; t0 = time.time(); best = (mu, -1)
    for gen in range(GEN):
        P = [[m + rs.gauss(0, s) for m, s in zip(mu, sd)] for _ in range(POP)]; P[0] = list(mu)
        R = sorted(((fit(W, GAMES, rs), W) for W in P), key=lambda x: -x[0][0])
        elite = [w for _, w in R[:POP // 4]]
        mu = [st.mean(w[i] for w in elite) for i in range(8)]; sd = [max(0.08, st.pstdev([w[i] for w in elite]) * 1.05) for i in range(8)]
        hist.append(dict(gen=gen, best_ratio=R[0][0][0], best_win=R[0][0][1], mean_elite=st.mean(r[0][0] for r in R[:POP // 4]), games=(gen + 1) * POP * GAMES))
        print(hist[-1], round(time.time() - t0), flush=True)
    json.dump(dict(W=[round(x, 3) for x in mu], hist=hist, total_games=GEN * POP * GAMES), open('weights.json', 'w'))
