(function () {
  const { Game, Bot, RULES, CASE, DATA: D } = L7, $ = s => document.querySelector(s), P = Object.fromEntries(D.P.map(p => [p.no, p])), A = Object.fromEntries(D.A.map(a => [a.key, a]));
  const IMG = n => (window.IMGMAP && IMGMAP[n]) || 'img/' + n;
  const NAMES = ['Kamu', 'Insp. Holloway', 'Det. Marlowe', 'Miss Pembroke', 'Dr. Crane', 'Sgt. Ashford'];
  const label = c => { const [k, v] = c.split(':'); return k === 'M' ? 'Modifier +' + v : (k === 'D1' ? 'Dice 1' : 'Dice 2') + ' = ' + v; };
  const cardImg = c => { const [k, v] = c.split(':'); return k === 'M' ? `PR_mod_plus${v}.webp` : `PR_${k.toLowerCase()}_${v}.webp`; };
  const WSET = window.BOT_WEIGHTS || { normal: [1, 1, .5, .5, 1, 0, 1, .5], hard: [1, 1, .5, .5, 1, 0, 1, .5] };
  let g, bots, ph, sel, mode, level = 'normal', n = 4, busy = false, log = [];

  function menu() {
    $('#app').innerHTML = `<div class="menu"><img class="logo" src="${IMG('00_card_back.webp')}"><h1>Lucky 7 &amp; Silent 13</h1><div class="sub">Detective Chance</div>
    <div class="lbl">Jumlah pemain (kamu + bot)</div><div class="row" id="np">${[2, 3, 4, 5, 6].map(k => `<button data-n="${k}" class="${k == n ? 'on' : ''}">${k}</button>`).join('')}</div>
    <div class="lbl">Level bot</div><div class="row" id="lv">${[['easy', 'Mudah'], ['normal', 'Normal'], ['hard', 'Ahli (AI terlatih)']].map(([k, t]) => `<button data-l="${k}" class="${k == level ? 'on' : ''}">${t}</button>`).join('')}</div>
    <button class="big" id="go">Mulai Penyelidikan</button><button id="rules">Aturan</button></div>`;
    $('#np').onclick = e => { if (e.target.dataset.n) { n = +e.target.dataset.n; menu(); } };
    $('#lv').onclick = e => { if (e.target.dataset.l) { level = e.target.dataset.l; menu(); } };
    $('#go').onclick = start; $('#rules').onclick = rules;
  }
  function rules() {
    modal(`<h2>Aturan Singkat</h2><p>Kumpulkan <b>Case + Dice 1 + Dice 2 + Modifier</b> dengan <b>A = d1 + d2 + M</b> = target Case, lalu tunjuk Person yang cocok petunjuk. Syarat tambahan: Alibi Person harus <b>sama dengan A</b> (kecuali Silent 13).</p>
    <p><b>Giliran:</b> 1) Minta kartu (maks 3 berhasil; gagal = ambil 1 dari dek &amp; fase berakhir) 2) Action (maks 1) 3) Selesaikan Case. Poin: Lucky 7 =10, Standard =15, Silent 13 =25. Target ${RULES.target} poin; putaran dilengkapi.</p>
    <p class="mut"><b>Perbaikan hasil uji simulasi:</b> (R1) batas tangan ${RULES.handMax} Proof; (R2) dek Case buangan dikocok ulang; (R3) Superstition juga bisa memblokir permintaan kartu; (R4) aturan Alibi=A dibuat eksplisit. Keuntungan pemain pertama tidak terdeteksi (uji 30.000 game), jadi tanpa bonus kursi.</p>`);
  }
  function modal(h) { const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = `<div class="box">${h}<button class="big">Tutup</button></div>`; m.onclick = e => { if (e.target === m || e.target.tagName === 'BUTTON') m.remove(); }; document.body.append(m); }
  function zoom(src) { const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = `<img class="zoom" src="${src}">`; m.onclick = () => m.remove(); document.body.append(m); }

  function start() {
    g = new Game(n, (Math.random() * 1e9) | 0, { lateBonus: RULES.lateBonus }); log = [];
    const W = level === 'hard' ? WSET.hard : WSET.normal; bots = [null]; for (let i = 1; i < n; i++) bots.push(new Bot(W, level));
    ph = 'wait'; sel = null; mode = null; draw(); say(`Permainan dimulai. Giliran pertama: ${NAMES[g.turn]}.`); next();
  }
  function say(t) { log.unshift(t); log.length = Math.min(log.length, 30); const e = $('#msg'); if (e) e.innerHTML = log.slice(0, 3).map((x, k) => `<div class="m${k}">${x}</div>`).join(''); }
  const seatHtml = i => { const b = g.hand[i].length; return `<div class="seat ${g.turn == i ? 'turn' : ''} ${(mode == 'ask' || mode == 'theft') && g.hand[i].length ? 'pick' : ''}" data-i="${i}"><div class="av" style="background-position:-${(i - 1) * 48}px 0"></div><div class="nm">${NAMES[i]}</div><div class="sc">${g.score[i]} poin</div><div class="mini">🂠×${b} ${g.action[i] ? '✦' : ''}</div></div>`; };
  function draw() {
    if (!g) return; const me = 0, c = g.cur[me] != null ? CASE[g.cur[me]] : null, can = g.canSolve(me), rel = g.relevant(me);
    $('#app').innerHTML = `<div class="top"><b>Lucky 7 &amp; Silent 13</b><span>Skor kamu: <b>${g.score[0]}</b> / ${g.R.target}</span><button id="rl">?</button></div>
    <div class="seats">${[...Array(n).keys()].slice(1).map(seatHtml).join('')}</div>
    <div class="table"><div class="grid">${D.P.map(p => `<div class="pc ${mode == 'accuse' ? 'pick' : ''}" data-p="${p.no}"><img src="${IMG(p.img)}"><i>${p.alibi}</i></div>`).join('')}</div>
    <div class="decks">${[['Case', g.case.length], ['Proof', g.proof.length], ['Action', g.act.length]].map(([t, k]) => `<div class="dk"><img src="${IMG('00_card_back.webp')}"><span>${t} ${k}</span></div>`).join('')}</div></div>
    <div id="msg"></div>
    <div class="me">${c ? `<div class="case"><img data-z="${c.img}" src="${IMG(c.img)}"><div><b>${c.title}</b> <span class="tag">${c.cat}</span><br>A = d1 + d2 + M = <b>${c.target}</b> · ${c.cat == 'SILENT 13' ? 'Alibi bebas' : 'Alibi Person = ' + c.target}<br><i>${c.clue}</i></div></div>` : '<div class="case">Dek Case habis.</div>'}
    <div class="hand">${g.hand[0].map((h, k) => `<img class="pr ${mode == 'reroll' && h[0] != 'M' ? 'pick' : ''} ${can && can.cards.includes(h) ? 'ok' : ''}" data-h="${h}" src="${IMG(cardImg(h))}">`).join('')}
    ${g.action[0] ? `<img class="pr act" data-z="${A[g.action[0]].img}" src="${IMG(A[g.action[0]].img)}">` : ''}</div>
    <div id="ctl"></div></div>`;
    $('#rl').onclick = rules; say_refresh(); controls();
    document.querySelectorAll('[data-z]').forEach(e => e.onclick = () => zoom(IMG(e.dataset.z)));
    document.querySelectorAll('.pc').forEach(e => e.onclick = () => personTap(+e.dataset.p));
    document.querySelectorAll('.seat').forEach(e => e.onclick = () => seatTap(+e.dataset.i));
    document.querySelectorAll('.pr[data-h]').forEach(e => e.onclick = () => handTap(e.dataset.h));
  }
  const say_refresh = () => { const e = $('#msg'); if (e) e.innerHTML = log.slice(0, 3).map((x, k) => `<div class="m${k}">${x}</div>`).join(''); };
  function btn(t, f, cls) { const b = document.createElement('button'); b.textContent = t; b.className = cls || ''; b.onclick = f; $('#ctl').append(b); }
  function controls() {
    const el = $('#ctl'); if (!el || g.over || g.turn !== 0) { if (el) el.innerHTML = g && !g.over ? `<span class="mut">Giliran ${NAMES[g.turn]}…</span>` : ''; return; }
    el.innerHTML = '';
    if (mode === 'discard') { el.innerHTML = '<span class="mut">Tangan melebihi batas: ketuk 1 Proof untuk dibuang.</span>'; return; }
    if (ph === 'inv' && ![...Array(n).keys()].some(j => j && g.hand[j].length)) ph = 'act';
    if (ph === 'inv') {
      el.insertAdjacentHTML('beforeend', `<div class="lb">1) Investigasi — pilih kartu, lalu ketuk lawan (${hits}/${g.R.maxReq})</div>`);
      const rel = g.relevant(0); Object.keys(rel).sort().forEach(c => btn(label(c), () => { sel = c; mode = 'ask'; say(`Minta ${label(c)} — ketuk seorang lawan.`); draw(); }, sel == c ? 'on' : ''));
      btn('Lewati ▸', () => { ph = 'act'; mode = null; draw(); }, 'ghost');
    } else if (ph === 'act') {
      const a = g.action[0]; el.insertAdjacentHTML('beforeend', `<div class="lb">2) Action ${a ? '— ' + A[a].name : ''}</div>${a ? `<div class="mut">${A[a].effect}</div>` : ''}`);
      if (a && ['reroll', 'theft', 'switch', 'double'].includes(a)) btn('Pakai ' + A[a].name, () => useAct(a), 'big');
      btn('Lanjut ▸', () => { ph = 'sol'; mode = null; draw(); }, 'ghost');
    } else if (ph === 'sol') {
      el.insertAdjacentHTML('beforeend', `<div class="lb">3) Deduksi</div>`);
      if (g.canSolve(0)) { btn('Selesaikan Case → tunjuk tersangka', () => { mode = 'accuse'; say('Ketuk Person yang cocok dengan petunjuk.'); draw(); }, 'big'); }
      btn('Akhiri giliran', endMine, 'ghost');
    }
  }
  let hits = 0;
  function seatTap(i) {
    if (mode === 'ask' && g.hand[i].length) {
      const r = g.ask(0, sel, i); sel = null; mode = null;
      if (r === 'got') { hits++; say(`${NAMES[i]} menyerahkan kartu. ✔`); if (hits >= g.R.maxReq || g.canSolve(0)) ph = 'act'; }
      else { say(r === 'blocked' ? `${NAMES[i]} memainkan Superstition — permintaan dibatalkan!` : `${NAMES[i]} tidak punya. Kamu ambil 1 kartu dari dek.`); ph = 'act'; }
      draw();
    } else if (mode === 'theft' && g.hand[i].length) { const m = g.useAction(0, { target: i }); say(m === 'theft-blocked' ? 'Dibatalkan Superstition!' : `Kamu mencuri 1 kartu dari ${NAMES[i]}.`); mode = null; draw(); }
  }
  function handTap(h) {
    if (mode === 'reroll' && h[0] !== 'M') { g.useAction(0, { card: h }); say('Re-roll: kartu diganti dari dek.'); mode = null; draw(); }
    else if (mode === 'discard') { g.hand[0].splice(g.hand[0].indexOf(h), 1); g.dp.push(h); if (g.hand[0].length <= g.R.handMax) { mode = null; finishTurn(); } else draw(); }
  }
  function useAct(a) {
    if (a === 'reroll') { mode = 'reroll'; say('Ketuk 1 kartu Dice untuk dibuang.'); draw(); }
    else if (a === 'theft') { mode = 'theft'; say('Ketuk lawan target.'); draw(); }
    else { g.useAction(0, {}); say(a === 'switch' ? 'Case Switch: kamu mengambil Case baru.' : 'Double Investigation aktif: +5 poin jika Case selesai giliran ini.'); draw(); }
  }
  function personTap(no) {
    if (mode !== 'accuse') return zoom(IMG(P[no].img));
    const r = g.solve(0, no); mode = null;
    if (r.ok) say(`<b>CASE SOLVED!</b> +${r.pts} poin (${r.cat}).`); else say('Tersangka salah — tidak ada poin. Giliran berakhir.');
    r.ok ? (ph = 'sol', draw(), setTimeout(endMine, 900)) : endMine();
  }
  function endMine() { mode = null; if (g.hand[0].length > g.R.handMax) { mode = 'discard'; draw(); return; } finishTurn(); }
  function finishTurn() { g.endTurn(0, L7.bestDiscard); ph = 'wait'; draw(); next(); }
  function next() {
    if (g.over) return over();
    if (g.turn === 0) { ph = g.cur[0] == null ? 'act' : 'inv'; hits = 0; mode = null; sel = null; say('Giliranmu!'); return draw(); }
    if (busy) return; busy = true; const i = g.turn, ev = bots[i].takeTurn(g, i);
    const SPD = window.L7_FAST ? 4 : 500; ev.forEach((e, k) => setTimeout(() => say(desc(e)), SPD * (k + 1)));
    setTimeout(() => { busy = false; draw(); next(); }, SPD * (ev.length + 1) + (window.L7_FAST ? 4 : 300));
  }
  function desc(e) {
    const nm = NAMES[e.i];
    if (e.t === 'ask') return `${nm} meminta ${label(e.card)} dari ${NAMES[e.j]} → ${{ got: 'diberikan', none: 'tidak ada', blocked: 'dibatalkan Superstition' }[e.res]}.`;
    if (e.t === 'act') return `${nm} memakai ${A[e.a].name}${e.m === 'theft-blocked' ? ' (dibatalkan)' : ''}.`;
    return e.r.ok ? `<b>${nm} menyelesaikan "${e.c.title}"</b> → ${P[e.person].name}! +${e.r.pts}` : `${nm} gagal menunjuk.`;
  }
  function over() {
    const idx = [...Array(n).keys()].sort((a, b) => g.score[b] - g.score[a]);
    $('#app').innerHTML = `<div class="menu"><h1>${g.winner === 0 ? 'Kamu Menang!' : NAMES[g.winner] + ' Menang'}</h1><div class="sub">Kasus ditutup</div>${idx.map(i => `<div class="rowsc"><span>${NAMES[i]}</span><span>${g.score[i]} poin · ${g.solved[i]} kasus · Silent13 ×${g.s13[i]}</span></div>`).join('')}<button class="big" id="again">Main Lagi</button><button id="m">Menu</button></div>`;
    $('#again').onclick = start; $('#m').onclick = menu;
  }
  window.L7UI = { start, menu, get g() { return g; } };
  menu();
})();
