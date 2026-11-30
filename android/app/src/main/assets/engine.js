/* Lucky 7 & Silent 13 - engine murni (tanpa DOM). Aturan = PRD + perbaikan R1-R4 (lihat RULES). */
(function (root) {
  const D = typeof DATA !== 'undefined' ? DATA : require('./data.js');
  const RULES = { handMax: 6, target: 100, caseReshuffle: true, catBlocksAsk: true, maxReq: 3, lateFrom: 3, lateBonus: 0 };
  const PTS = { 'LUCKY 7': 10, 'STANDARD': 15, 'SILENT 13': 25 };
  const CASE = Object.fromEntries(D.C.map(c => [c.no, c]));
  const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const sols = t => { const o = []; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) for (let m = 0; m <= 1; m++) if (a + b + m === t) o.push([a, b, m]); return o; };
  const key = (k, v) => k + ':' + v;

  class Game {
    constructor(n, seed, rules) {
      this.R = Object.assign({}, RULES, rules); this.n = n; this.rnd = mulberry(seed || 1);
      const sh = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
      this.sh = sh;
      const pr = []; for (let v = 1; v <= 6; v++) for (let k = 0; k < 2; k++) { pr.push(key('D1', v), key('D2', v)); }
      for (let k = 0; k < 12; k++) pr.push('M:0'); for (let k = 0; k < 4; k++) pr.push('M:1');
      const ac = []; D.A.forEach(a => { for (let k = 0; k < a.qty; k++) ac.push(a.key); });
      this.proof = sh(pr); this.act = sh(ac); this.case = sh(D.C.map(c => c.no));
      this.dp = []; this.da = []; this.dc = [];
      this.hand = Array.from({ length: n }, () => []); this.action = Array(n).fill(null); this.cur = Array(n).fill(null);
      this.score = Array(n).fill(0); this.solved = Array(n).fill(0); this.s13 = Array(n).fill(0);
      this.nothave = Array.from({ length: n }, () => new Set());
      this.start = Math.floor(this.rnd() * n); this.turn = this.start; this.count = 0; this.ending = false; this.over = false; this.winner = null;
      for (let i = 0; i < n; i++) { this.cur[i] = this.drawCase(); for (let k = 0; k < 3; k++) this.drawP(i); this.action[i] = this.drawA(); }
      for (let s = this.R.lateFrom; s < n; s++) for (let k = 0; k < this.R.lateBonus; k++) this.drawP((this.start + s) % n);
    }
    drawCase() { if (!this.case.length && this.R.caseReshuffle && this.dc.length) { this.case = this.sh(this.dc); this.dc = []; } return this.case.length ? this.case.pop() : null; }
    drawA() { if (!this.act.length && this.da.length) { this.act = this.sh(this.da); this.da = []; } return this.act.length ? this.act.pop() : null; }
    drawP(i) { if (!this.proof.length && this.dp.length) { this.proof = this.sh(this.dp); this.dp = []; } if (this.proof.length) { this.hand[i].push(this.proof.pop()); return true; } return false; }
    target(i) { return this.cur[i] == null ? null : CASE[this.cur[i]].target; }
    relevant(i) { // kartu yg belum dipegang dan menjadi bagian solusi valid -> jumlah solusi
      const out = {}; if (this.cur[i] == null) return out; const h = this.hand[i];
      for (const [a, b, m] of sols(this.target(i))) for (const c of [key('D1', a), key('D2', b), key('M', m)]) if (!h.includes(c)) out[c] = (out[c] || 0) + 1;
      return out;
    }
    canSolve(i) { // -> {cards:[d1,d2,m], charm:bool} | null
      if (this.cur[i] == null) return null; const h = this.hand[i], t = this.target(i);
      for (const [a, b, m] of sols(t)) if (h.includes(key('D1', a)) && h.includes(key('D2', b)) && h.includes(key('M', m))) return { cards: [key('D1', a), key('D2', b), key('M', m)], charm: false };
      if (this.action[i] === 'charm' && h.includes('M:0')) for (const [a, b, m] of sols(t)) if (m === 1 && h.includes(key('D1', a)) && h.includes(key('D2', b))) return { cards: [key('D1', a), key('D2', b), 'M:0'], charm: true };
      return null;
    }
    // --- Fase 1: permintaan kartu
    ask(i, card, j) { // -> 'got' | 'none' | 'blocked'
      const opp = this.hand[j];
      if (this.R.catBlocksAsk && opp.includes(card) && this.action[j] === 'cat') { this.burn(j); return 'blocked'; }
      if (opp.includes(card)) { opp.splice(opp.indexOf(card), 1); this.hand[i].push(card); this.nothave.forEach(s => s.delete(card + '@' + j)); return 'got'; }
      this.nothave.forEach(s => s.add(card + '@' + j)); this.drawP(i); return 'none';
    }
    burn(j) { this.action[j] = null; this.da.push('cat'); }
    // --- Fase 2: action. opt: {card (reroll), target (theft)} -> pesan
    useAction(i, opt) {
      const a = this.action[i]; if (!a || a === 'cat' || a === 'charm') return null; let msg = a;
      if (a === 'reroll') { const c = opt.card; this.hand[i].splice(this.hand[i].indexOf(c), 1); this.dp.push(c); this.drawP(i); }
      else if (a === 'theft') {
        const j = opt.target;
        if (this.action[j] === 'cat') { this.burn(j); msg = 'theft-blocked'; }
        else if (this.hand[j].length) { const k = Math.floor(this.rnd() * this.hand[j].length); this.hand[i].push(this.hand[j].splice(k, 1)[0]); }
      } else if (a === 'switch') { this.dc.push(this.cur[i]); this.cur[i] = this.drawCase(); }
      else if (a === 'double') { this.bonus = 5; }
      if (a !== 'double') { this.action[i] = null; this.da.push(a); } else { this.dblPlayed = i; this.action[i] = null; this.da.push(a); }
      return msg;
    }
    // --- Fase 3: selesaikan. person = nomor Person yang ditunjuk -> {ok, pts} | {ok:false, why}
    solve(i, person) {
      const s = this.canSolve(i); if (!s) return { ok: false, why: 'nocards' };
      const c = CASE[this.cur[i]]; if (!c.valid.includes(person)) return { ok: false, why: 'wrongperson' };
      s.cards.forEach(x => { this.hand[i].splice(this.hand[i].indexOf(x), 1); this.dp.push(x); });
      if (s.charm) { this.action[i] = null; this.da.push('charm'); }
      let pts = PTS[c.cat] + (this.dblPlayed === i ? 5 : 0);
      this.score[i] += pts; this.solved[i]++; if (c.cat === 'SILENT 13') this.s13[i]++;
      this.dc.push(this.cur[i]); this.cur[i] = this.drawCase();
      while (this.hand[i].length < 3 && this.drawP(i));
      if (this.action[i] == null) this.action[i] = this.drawA();
      return { ok: true, pts, cat: c.cat };
    }
    // --- akhir giliran: batas tangan, lanjut pemain, cek kondisi akhir
    endTurn(i, discardFn) {
      while (this.hand[i].length > this.R.handMax) { const x = discardFn(this, i); this.hand[i].splice(this.hand[i].indexOf(x), 1); this.dp.push(x); }
      this.dblPlayed = null; this.count++;
      if (!this.ending && Math.max(...this.score) >= this.R.target) this.ending = true;
      this.turn = (i + 1) % this.n;
      if ((this.ending && this.turn === this.start) || this.cur.every(c => c == null) || this.count > 900) this.finish();
    }
    finish() {
      this.over = true; const idx = [...Array(this.n).keys()];
      idx.sort((a, b) => this.score[b] - this.score[a] || this.s13[b] - this.s13[a] || this.solved[b] - this.solved[a]);
      this.winner = idx[0];
    }
    discardDefault(g, i) { return bestDiscard(g, i); }
  }
  Game.prototype.bots = [];

  function bestDiscard(g, i) {
    const rel = g.relevant(i), h = g.hand[i];
    return h.slice().sort((a, b) => ((rel[a] || 0) - (rel[b] || 0)) || (h.filter(x => x === b).length - h.filter(x => x === a).length))[0];
  }

  // ---- Bot: bobot W hasil CEM (train/weights.json). level: easy|normal|hard
  class Bot {
    constructor(W, level, rnd) { this.W = W; this.level = level; this.rnd = rnd || Math.random; }
    ask(g, i) {
      const rel = g.relevant(i), W = this.W; let best = null, bs = -1e9;
      if (this.level === 'easy') { const cs = Object.keys(rel), js = [...Array(g.n).keys()].filter(j => j !== i && g.hand[j].length); if (!cs.length || !js.length) return null; return [cs[Math.floor(this.rnd() * cs.length)], js[Math.floor(this.rnd() * js.length)]]; }
      const H = g.hand[i], prog = {};
      for (const [a, b, m] of sols(g.target(i))) { const cs = [key('D1', a), key('D2', b), key('M', m)], k = cs.filter(c => H.includes(c)).length; cs.forEach(c => { if (!H.includes(c)) prog[c] = Math.max(prog[c] || 0, k); }); }
      for (const card in rel) for (let j = 0; j < g.n; j++) {
        if (j === i || !g.hand[j].length) continue;
        const has = g.nothave[i].has(card + '@' + j);
        let sc = W[0] * rel[card] + W[1] * (has ? 0 : 1) + W[2] * g.hand[j].length / 5 + W[3] * prog[card] + this.rnd() * 0.01;
        if (has) sc -= 3;
        sc += W[4] * (card[0] !== 'M' ? 1 : 0.3) - W[5] * (g.proof.length === 0 ? 1 : 0);
        if (sc > bs) { bs = sc; best = [card, j]; }
      }
      return best;
    }
    plan(g, i) { // -> {opt} atau null
      const a = g.action[i], W = this.W; if (!a || a === 'cat' || a === 'charm' || g.cur[i] == null) return null;
      if (this.level === 'easy' && this.rnd() < 0.6) return null;
      const h = g.hand[i];
      if (a === 'reroll') { const d = h.filter(c => c[0] !== 'M'); if (!(h.length >= 3 && W[6] > 0 && d.length)) return null; const rel = g.relevant(i); return { card: d.sort((x, y) => (rel[x] || 0) - (rel[y] || 0))[0] }; }
      if (a === 'switch') return (g.target(i) === 13 && W[7] > 0.3 && !h.includes('M:1')) ? {} : null;
      if (a === 'theft') { if (!(W[6] > 0.2)) return null; const o = [...Array(g.n).keys()].filter(j => j !== i && g.hand[j].length); if (!o.length) return null; return { target: o.sort((x, y) => (g.hand[y].length + g.score[y] / 50) - (g.hand[x].length + g.score[x] / 50))[0] }; }
      if (a === 'double') return g.canSolve(i) ? {} : null;
      return null;
    }
    // Giliran penuh -> daftar pesan untuk ditampilkan UI
    takeTurn(g, i) {
      const ev = []; let ok = 0;
      if (g.cur[i] != null && !g.canSolve(i)) {
        while (ok < g.R.maxReq) {
          const r = this.ask(g, i); if (!r) break; const [card, j] = r; const res = g.ask(i, card, j);
          ev.push({ t: 'ask', i, j, card, res });
          if (res === 'got') { ok++; if (g.canSolve(i)) break; } else break;
        }
      }
      const p = this.plan(g, i);
      if (p) { const a = g.action[i]; const m = g.useAction(i, p); ev.push({ t: 'act', i, a, m, p }); }
      const s = g.canSolve(i);
      if (s) { const c = CASE[g.cur[i]]; const person = c.valid[0]; const r = g.solve(i, person); ev.push({ t: 'solve', i, c, person, r }); }
      g.endTurn(i, bestDiscard);
      return ev;
    }
  }
  const api = { Game, Bot, RULES, PTS, CASE, sols, key, bestDiscard, DATA: D };
  if (typeof module !== 'undefined') module.exports = api; else root.L7 = api;
})(typeof window !== 'undefined' ? window : globalThis);
