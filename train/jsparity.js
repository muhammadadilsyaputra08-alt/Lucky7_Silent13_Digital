// Uji engine JS: statistik 600 game/ konfigurasi pakai bot Normal vs Ahli, untuk dibandingkan dengan Python.
const L = require('../web/engine.js'); const W = JSON.parse(require('fs').readFileSync(process.argv[2])).W;
for (const n of [2, 4, 6]) {
  let rounds = 0, mx = 0, fin = 0, hm = 0, ok = 0, cat = {}; const G = 600;
  for (let k = 0; k < G; k++) {
    const g = new L.Game(n, k + 1, {}); g.bots = []; const r = () => Math.random;
    const bots = [...Array(n)].map(() => new L.Bot(W, 'hard'));
    while (!g.over) { const ev = bots[g.turn].takeTurn(g, g.turn); g.hand.forEach(h => hm = Math.max(hm, h.length)); ev.forEach(e => { if (e.t === 'solve' && e.r.ok) cat[e.r.cat] = (cat[e.r.cat] || 0) + 1; if (e.t === 'solve' && !e.r.ok) ok++; }); }
    rounds += g.count / n; mx += Math.max(...g.score); fin += Math.max(...g.score) >= 100;
  }
  console.log(n, 'ronde', (rounds / G).toFixed(1), 'skor menang', (mx / G).toFixed(1), 'capai100', fin / G, 'tanganMax', hm, 'salahTunjuk', ok, 'kasus/game', Object.fromEntries(Object.entries(cat).map(([a, b]) => [a, +(b / G).toFixed(1)])));
}
