(function () {
  const { Game, Bot, RULES, CASE, DATA: D, sols, key } = L7, $ = s => document.querySelector(s), P = Object.fromEntries(D.P.map(p => [p.no, p])), A = Object.fromEntries(D.A.map(a => [a.key, a]));
  const IMG = n => (window.IMGMAP && IMGMAP[n]) || 'img/' + n;
  const NAMES = ['Kamu', 'Insp. Holloway', 'Det. Marlowe', 'Miss Pembroke', 'Dr. Crane', 'Sgt. Ashford'];
  const label = c => { const [k, v] = c.split(':'); return k === 'M' ? 'Modifier +' + v : (k === 'D1' ? 'Dice 1' : 'Dice 2') + ' = ' + v; };
  const short = c => { const [k, v] = c.split(':'); return k === 'M' ? 'Mod +' + v : (k === 'D1' ? 'Dice 1: ' : 'Dice 2: ') + v; };
  const cardImg = c => { const [k, v] = c.split(':'); return k === 'M' ? `PR_mod_plus${v}.webp` : `PR_${k.toLowerCase()}_${v}.webp`; };
  const WSET = window.BOT_WEIGHTS || { normal: [1, 1, .5, .5, 1, 0, 1, .5], hard: [1, 1, .5, .5, 1, 0, 1, .5] };
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } } };
  const GUIDE = { full: 'Pemula', basic: 'Dasar', off: 'Mati' }, GUIDE_NEXT = { full: 'basic', basic: 'off', off: 'full' };
  const TIPS = ['Dice 1 dan Dice 2 adalah kartu berbeda: "Dice 1 = 3" tidak bisa dipakai sebagai Dice 2.', 'Perhatikan kartu yang diminta lawan — itu petunjuk Case yang sedang mereka kejar.', 'Simpan Superstition untuk menangkis Evidence Theft atau permintaan kartu.', 'Case Silent 13 bernilai 25 poin dan butuh Dice 6 + Dice 6 + Modifier +1.', `Batas tangan ${RULES.handMax} Proof Card — jangan menimbun kartu yang tidak terpakai.`, `Saat ada yang mencapai ${RULES.target} poin, putaran dilengkapi dulu sebelum permainan berakhir.`];
  let g, bots, ph, sel, mode, level = 'normal', n = 4, busy = false, log = [], hits = 0, guide = store.get('l7_guide', 'full'), botNote = '';
  if (!GUIDE[guide]) guide = 'full';

  // ---------- menu & bantuan
  function menu() {
    $('#app').innerHTML = `<div class="menu"><img class="logo" src="${IMG('00_card_back.webp')}"><h1>Lucky 7 &amp; Silent 13</h1><div class="sub">Detective Chance</div>
    <div class="lbl">Jumlah pemain (kamu + bot)</div><div class="row" id="np">${[2, 3, 4, 5, 6].map(k => `<button data-n="${k}" class="${k == n ? 'on' : ''}">${k}</button>`).join('')}</div>
    <div class="lbl">Level bot</div><div class="row" id="lv">${[['easy', 'Mudah'], ['normal', 'Normal'], ['hard', 'Ahli (AI terlatih)']].map(([k, t]) => `<button data-l="${k}" class="${k == level ? 'on' : ''}">${t}</button>`).join('')}</div>
    <div class="lbl">Panduan realtime</div><div class="row" id="gd">${Object.entries(GUIDE).map(([k, t]) => `<button data-g="${k}" class="${k == guide ? 'on' : ''}">${t}</button>`).join('')}</div>
    <div class="row"><button class="big" id="go">Mulai Penyelidikan</button></div><div class="row"><button id="tr">Cara Main</button><button id="rules">Aturan</button></div></div>`;
    $('#np').onclick = e => { if (e.target.dataset.n) { n = +e.target.dataset.n; menu(); } };
    $('#lv').onclick = e => { if (e.target.dataset.l) { level = e.target.dataset.l; menu(); } };
    $('#gd').onclick = e => { if (e.target.dataset.g) { setGuide(e.target.dataset.g); menu(); } };
    $('#go').onclick = start; $('#rules').onclick = rules; $('#tr').onclick = () => tour(0);
  }
  function setGuide(v) { guide = v; store.set('l7_guide', v); }
  function rules() {
    modal(`<h2>Aturan Singkat</h2><p>Kumpulkan <b>Case + Dice 1 + Dice 2 + Modifier</b> dengan <b>A = d1 + d2 + M</b> = target Case, lalu tunjuk Person yang cocok petunjuk. Syarat tambahan: Alibi Person harus <b>sama dengan A</b> (kecuali Silent 13).</p>
    <p><b>Giliran:</b> 1) Minta kartu (maks 3 berhasil; gagal = ambil 1 dari dek &amp; fase berakhir) 2) Action (maks 1) 3) Selesaikan Case. Poin: Lucky 7 =10, Standard =15, Silent 13 =25. Target ${RULES.target} poin; putaran dilengkapi.</p>
    <p class="mut"><b>Perbaikan hasil uji simulasi:</b> (R1) batas tangan ${RULES.handMax} Proof; (R2) dek Case buangan dikocok ulang; (R3) Superstition juga bisa memblokir permintaan kartu; (R4) aturan Alibi=A dibuat eksplisit. Keuntungan pemain pertama tidak terdeteksi (uji 30.000 game), jadi tanpa bonus kursi.</p>`);
  }
  function modal(h) { const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = `<div class="box">${h}<button class="big">Tutup</button></div>`; m.onclick = e => { if (e.target === m || e.target.tagName === 'BUTTON') m.remove(); }; document.body.append(m); }
  function zoom(src) { const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = `<img class="zoom" src="${src}">`; m.onclick = () => m.remove(); document.body.append(m); }
  const mini = f => `<img src="${IMG(f)}">`;
  function tour(k, onClose) {
    const S = [
      { t: 'Tujuanmu', h: `Kamu detektif: selesaikan Case lebih cepat dari lawan.<br>Poin: <b>Lucky 7 = 10</b> · <b>Standard = 15</b> · <b>Silent 13 = 25</b>.<br>Yang pertama mencapai <b>${RULES.target} poin</b> memicu ronde terakhir; skor tertinggi menang.<div class="minis">${mini('C01_the_torn_letter.webp')}${mini('C13_the_thirteenth_shadow.webp')}</div>` },
      { t: 'Rumus Bukti', h: `Setiap Case punya <b>target</b>. Kumpulkan 3 Proof Card yang berjumlah target:<div class="minis">${mini('PR_d1_3.webp')}<b>+</b>${mini('PR_d2_4.webp')}<b>+</b>${mini('PR_mod_plus0.webp')}<b>=7</b></div>Dice 1 + Dice 2 + Modifier (+0 / +1). Dice 1 dan Dice 2 adalah kartu berbeda. Panel Panduan selalu menampilkan kartu mana yang sudah (✔) dan belum (✘) kamu punya.` },
      { t: 'Giliranmu: 3 Fase', h: `<b>1 · Investigasi</b> — minta kartu yang kamu butuhkan dari lawan. Berhasil: boleh minta lagi (maks ${RULES.maxReq}). Gagal: ambil 1 kartu dari dek dan fase selesai.<br><b>2 · Action</b> — pakai 1 kartu Action bila menguntungkan.<br><b>3 · Deduksi</b> — jika Rumus lengkap, tunjuk tersangka.` },
      { t: 'Menunjuk Tersangka', h: `<div class="minis">${mini('P06_voss.webp')}${mini('P07_blackwood.webp')}</div>Angka di <b>pojok kanan-bawah</b> kartu Person adalah <b>Alibi</b>. Alibi harus sama dengan target Case (kecuali Silent 13), lalu cocokkan dengan <b>petunjuk</b> Case. Salah tunjuk = tanpa poin dan giliran berakhir.` },
      { t: 'Kartu Action', h: D.A.map(a => `<div class="act1">${mini(a.img)}<div><b>${a.name}</b><br>${a.effect}</div></div>`).join('') + '<div class="mut">✦ di samping pemain = punya kartu Action.</div>' },
      { t: 'Panduan Realtime', h: `Panel <b>Panduan</b> di bawah papan menjelaskan langkahmu saat ini, termasuk saat giliran bot.<br>• <b>Pemula</b>: saran langkah + tombol/kartu berdenyut.<br>• <b>Dasar</b>: penjelasan saja.<br>• <b>Mati</b>: sembunyikan.<br>Ganti kapan saja lewat tombol di panel. Batas tangan ${RULES.handMax} Proof Card.` }
    ];
    k = k || 0; const m = document.createElement('div'); m.className = 'modal';
    const close = () => { m.remove(); store.set('l7_tour', '1'); if (onClose) onClose(); };
    const render = () => {
      m.innerHTML = `<div class="box tour"><div class="mut">${k + 1} / ${S.length}</div><h2>${S[k].t}</h2><div class="tb">${S[k].h}</div><div class="row"><button id="tp" ${k ? '' : 'disabled'}>◂</button><span class="dots">${S.map((_, j) => `<span class="${j == k ? 'on' : ''}"></span>`).join('')}</span><button class="big" id="tn">${k == S.length - 1 ? 'Mulai!' : 'Lanjut ▸'}</button></div><div class="row"><button class="ghost" id="tx">${k == S.length - 1 ? 'Tutup' : 'Lewati tur'}</button></div></div>`;
      $('#tp').onclick = () => { k--; render(); }; $('#tn').onclick = () => { if (k == S.length - 1) close(); else { k++; render(); } }; $('#tx').onclick = close;
    };
    m.onclick = e => { if (e.target === m) close(); }; document.body.append(m); render();
  }

  // ---------- permainan
  function start() { if (store.get('l7_tour', '') !== '1') return tour(0, begin); begin(); }
  function begin() {
    g = new Game(n, (Math.random() * 1e9) | 0, { lateBonus: RULES.lateBonus }); log = []; botNote = '';
    const W = level === 'hard' ? WSET.hard : WSET.normal; bots = [null]; for (let i = 1; i < n; i++) bots.push(new Bot(W, level));
    ph = 'wait'; sel = null; mode = null; draw(); say(`Permainan dimulai. Giliran pertama: ${NAMES[g.turn]}.`); next();
  }
  function say(t) { log.unshift(t); log.length = Math.min(log.length, 30); say_refresh(); }
  const say_refresh = () => { const e = $('#msg'); if (e) e.innerHTML = log.slice(0, 2).map((x, k) => `<div class="m${k}">${x}</div>`).join(''); };

  // kombinasi kartu terdekat dengan Rumus (untuk tracker & saran)
  function combo(i) {
    const t = g.target(i); if (t == null) return null; const h = g.hand[i]; let best = null;
    for (const [a, b, m] of sols(t)) {
      const need = [key('D1', a), key('D2', b), key('M', m)], have = need.map(x => h.includes(x));
      if (!have[2] && m === 1 && g.action[i] === 'charm' && h.includes('M:0')) have[2] = 'charm';
      const k = have.filter(Boolean).length; if (!best || k > best.k) best = { need, have, k };
    }
    return best;
  }
  const suggestAsk = () => (guide === 'full' && g.turn === 0 && ph === 'inv' && g.cur[0] != null && !g.canSolve(0)) ? new Bot(WSET.hard, 'hard', () => .5).ask(g, 0) : null;
  const richest = () => { const o = [...Array(n).keys()].filter(j => j && g.hand[j].length); return o.sort((x, y) => (g.hand[y].length + g.score[y] / 50) - (g.hand[x].length + g.score[x] / 50))[0]; };

  function seatHtml(i, hlSeat) {
    const b = g.hand[i].length, pick = (mode == 'ask' || mode == 'theft') && b;
    return `<div class="seat ${g.turn == i ? 'turn' : ''} ${pick ? 'pick' : ''} ${hlSeat === i ? 'hl' : ''}" data-i="${i}"><div class="av" style="background-position:calc(var(--av)*-${i - 1}) 0"></div><div class="nm">${NAMES[i]}</div><div class="sc">${g.score[i]} poin</div><div class="mini">🂠×${b} ${g.action[i] ? '✦' : ''}</div></div>`;
  }
  function draw() {
    if (!g) return; const me = 0, c = g.cur[me] != null ? CASE[g.cur[me]] : null, can = g.canSolve(me);
    const sg = suggestAsk(), full = guide === 'full', dimNo = mode === 'accuse' && full && c && c.cat !== 'SILENT 13';
    let hlSeat = null; if (full && g.turn === 0) { if (mode === 'ask' && sg && sg[0] === sel) hlSeat = sg[1]; else if (mode === 'theft') hlSeat = richest(); }
    const bestD = full && mode === 'discard' ? L7.bestDiscard(g, 0) : null; let bdDone = false;
    $('#app').innerHTML = `<div class="gm ${guide !== 'off' ? 'gon' : ''}"><div class="L"><div class="top"><b>Lucky 7 &amp; Silent 13</b><span>Skor kamu: <b>${g.score[0]}</b> / ${g.R.target}</span><button id="rl" aria-label="Cara main">?</button></div>
    <div class="seats">${[...Array(n).keys()].slice(1).map(i => seatHtml(i, hlSeat)).join('')}</div>
    <div class="table"><div class="gw"><div class="grid">${D.P.map(p => `<div class="pc ${mode == 'accuse' ? 'pick' : ''} ${dimNo && p.alibi !== c.target ? 'dim' : ''}" data-p="${p.no}"><img src="${IMG(p.img)}"><i>${p.alibi}</i></div>`).join('')}</div></div>
    <div class="decks">${[['Case', g.case.length], ['Proof', g.proof.length], ['Action', g.act.length]].map(([t, k]) => `<div class="dk"><img src="${IMG('00_card_back.webp')}"><span>${t} ${k}</span></div>`).join('')}</div></div></div>
    <div class="R"><div id="msg"></div><div id="coach" class="coach"></div>
    <div class="me">${c ? `<div class="case"><img data-z="${c.img}" src="${IMG(c.img)}"><div><b>${c.title}</b> <span class="tag">${c.cat}</span><br>A = d1 + d2 + M = <b>${c.target}</b> · ${c.cat == 'SILENT 13' ? 'Alibi bebas' : 'Alibi Person = ' + c.target}<br><i>${c.clue}</i></div></div>` : '<div class="case">Dek Case habis.</div>'}
    <div class="hand">${g.hand[0].map(h => { const hl = bestD === h && !bdDone && (bdDone = true); return `<img class="pr ${(mode == 'reroll' && h[0] != 'M') || mode == 'discard' ? 'pick' : ''} ${can && can.cards.includes(h) ? 'ok' : ''} ${hl ? 'hl' : ''}" data-h="${h}" src="${IMG(cardImg(h))}">`; }).join('')}
    ${g.action[0] ? `<img class="pr act" data-z="${A[g.action[0]].img}" src="${IMG(A[g.action[0]].img)}">` : ''}</div>
    <div id="ctl"></div></div></div></div>`;
    $('#rl').onclick = () => tour(0); say_refresh(); controls(sg); renderCoach(sg); fit(); if (RO) { RO.disconnect(); RO.observe($('.gw')); }
    document.querySelectorAll('[data-z]').forEach(e => e.onclick = () => zoom(IMG(e.dataset.z)));
    document.querySelectorAll('.pc').forEach(e => e.onclick = () => personTap(+e.dataset.p));
    document.querySelectorAll('.seat').forEach(e => e.onclick = () => seatTap(+e.dataset.i));
    document.querySelectorAll('.pr[data-h]').forEach(e => e.onclick = () => handTap(e.dataset.h));
  }
  // paskan ukuran kartu Person agar seluruh papan muat di layar (portrait/landscape)
  function fit() {
    const gw = $('.gw'); if (!gw) return; const W = gw.clientWidth, H = gw.clientHeight, gap = 4; if (W < 20 || H < 20) return; let best = { w: 0, c: 4 };
    for (const c of [2, 3, 4, 6]) { const r = Math.ceil(12 / c), w = Math.min((W - gap * (c - 1)) / c, ((H - gap * (r - 1)) / r) * .7353); if (w > best.w) best = { w, c }; }
    gw.style.setProperty('--pw', Math.max(20, Math.floor(best.w)) + 'px'); gw.style.setProperty('--pc', best.c);
  }
  let rzT; const onResize = () => { cancelAnimationFrame(rzT); rzT = requestAnimationFrame(fit); };
  window.addEventListener('resize', onResize); window.addEventListener('orientationchange', () => setTimeout(fit, 250));
  const RO = window.ResizeObserver ? new ResizeObserver(onResize) : null;

  // ---------- panduan realtime
  function coachState(sg) {
    if (!g || g.over) return null; const full = guide === 'full';
    if (g.turn !== 0) return { t: `Giliran ${NAMES[g.turn]}`, h: botNote || 'Bot sedang berpikir… ' + TIPS[g.count % TIPS.length], eq: false };
    const c = g.cur[0] != null ? CASE[g.cur[0]] : null, can = g.canSolve(0), cb = combo(0), miss = cb ? 3 - cb.k : 0;
    const sgTxt = sg ? `<span class="sg">💡 Saran: minta <b>${label(sg[0])}</b> dari <b>${NAMES[sg[1]]}</b>.</span>` : '';
    if (mode === 'discard') return { t: 'Batas tangan', h: `Maksimal ${g.R.handMax} Proof Card. Ketuk kartu yang paling tidak berguna (bukan bagian Rumus) untuk dibuang.${full ? '<span class="sg">💡 Kartu berdenyut = paling aman dibuang.</span>' : ''}`, eq: true };
    if (mode === 'accuse' && c) return { t: 'Tunjuk tersangka', eq: true, h: `Petunjuk: <i>${c.clue}</i><br>` + (c.cat === 'SILENT 13' ? 'Case Silent 13: Alibi bebas — cukup cocokkan petunjuk.' : `Alibi (angka kanan-bawah kartu Person) harus <b>${c.target}</b>${full ? ' — Person lain diredupkan' : ''}. Lalu cocokkan petunjuk.`) + ' Salah tunjuk = tanpa poin, giliran berakhir.' };
    if (mode === 'ask') return { t: '1 · Pilih lawan', eq: true, h: `Ketuk lawan (garis putus-putus) untuk meminta <b>${label(sel)}</b>. Lawan tanpa kartu tidak bisa dipilih.${full && sg && sg[0] === sel ? `<span class="sg">💡 Saran: ${NAMES[sg[1]]}.</span>` : ''}` };
    if (mode === 'theft') return { t: 'Evidence Theft', h: 'Ketuk lawan yang kartunya akan dicuri (acak).' + (full ? '<span class="sg">💡 Pilih lawan dengan kartu terbanyak.</span>' : ''), eq: true };
    if (mode === 'reroll') return { t: 'Re-roll Alibi', h: 'Ketuk 1 kartu Dice yang tidak kamu perlukan untuk diganti dari dek.', eq: true };
    if (ph === 'inv' && c) return { t: '1 · Investigasi', eq: true, h: can ? 'Kartumu sudah lengkap untuk Rumus! Tekan <b>Lewati</b>, lalu <b>Selesaikan Case</b>.' : `Target <b>${c.target}</b>, kurang ${miss} kartu. Pilih kartu ★ (paling dekat melengkapi Rumus), lalu ketuk lawan. Berhasil → minta lagi (${hits}/${g.R.maxReq}); gagal → ambil 1 dari dek &amp; fase selesai.${sgTxt}` };
    if (ph === 'act') {
      const a = g.action[0]; if (!a) return { t: '2 · Action', h: 'Kamu tidak punya kartu Action. Tekan <b>Lanjut</b>.', eq: !!c };
      const passive = a === 'cat' || a === 'charm', hint = { reroll: 'Bagus bila tanganmu penuh Dice yang tidak terpakai.', switch: 'Pakai bila Case sulit (mis. butuh 13 tapi belum punya Modifier +1).', theft: 'Pakai pada lawan dengan kartu terbanyak.', double: 'Pakai hanya bila kamu bisa menyelesaikan Case giliran ini (+5 poin).', cat: '', charm: '' }[a];
      return { t: `2 · Action: ${A[a].name}`, eq: !!c, h: `${A[a].effect}${passive ? ' <b>Pasif</b> — otomatis dipakai saat diperlukan.' : ' Pakai sekarang atau simpan.'}${full && hint ? `<span class="sg">💡 ${hint}</span>` : ''}` };
    }
    if (ph === 'sol') return { t: '3 · Deduksi', eq: !!c, h: can ? 'Rumus terpenuhi! Tekan <b>Selesaikan Case</b>, lalu ketuk Person yang cocok petunjuk.' : `Rumus belum lengkap (kurang ${miss} kartu). Tekan <b>Akhiri giliran</b>.` };
    return { t: 'Giliranmu', h: 'Mulai dengan fase Investigasi.', eq: false };
  }
  function eqHtml() {
    const cb = g.cur[0] != null ? combo(0) : null; if (!cb) return ''; const t = g.target(0), ch = (c, hv) => `<span class="chip ${hv ? 'ok' : ''}">${short(c)} ${hv === 'charm' ? '✦' : hv ? '✔' : '✘'}</span>`;
    const more = sols(t).length - 1; return `<div class="eq"><span class="mut">Rumus:</span>${ch(cb.need[0], cb.have[0])}+${ch(cb.need[1], cb.have[1])}+${ch(cb.need[2], cb.have[2])}=<b>${t}</b>${more > 0 ? `<span class="mut">(+${more} kombinasi lain)</span>` : ''}</div>`;
  }
  function renderCoach(sg) {
    const el = $('#coach'); if (!el) return; const bind = () => { const b = $('#cg'); if (b) b.onclick = () => { setGuide(GUIDE_NEXT[guide]); draw(); }; };
    if (guide === 'off') { el.className = 'coach off'; el.innerHTML = '<button id="cg" class="ghost">💡 Panduan: Mati ▸</button>'; return bind(); }
    const s = coachState(sg === undefined ? suggestAsk() : sg); el.className = 'coach'; if (!s) { el.innerHTML = ''; return; }
    const my = g.turn === 0 && ph !== 'wait', st = ['inv', 'act', 'sol'], lb = ['1 Investigasi', '2 Action', '3 Deduksi'], cur = mode === 'discard' || mode === 'accuse' ? 'sol' : ph;
    el.innerHTML = `<div class="ch"><b>💡 ${s.t}</b>${my ? `<span class="stp">${st.map((k, j) => `<i class="${cur === k ? 'on' : ''}">${lb[j]}</i>`).join('›')}</span>` : ''}<button id="cg" class="ghost">${GUIDE[guide]} ▸</button></div><div class="cb">${s.h}</div>${s.eq ? eqHtml() : ''}`; bind();
  }
  function explain(e) {
    const nm = NAMES[e.i];
    if (e.t === 'ask') return { got: `${nm} mendapat kartu dari ${NAMES[e.j]} — ia makin dekat menyelesaikan Case.`, none: `${nm} gagal: ${NAMES[e.j]} tidak punya ${label(e.card)}. Ia mengambil 1 kartu dari dek dan fase meminta berakhir.`, blocked: `Superstition milik ${NAMES[e.j]} membatalkan permintaan ${nm} (kartu terpakai).` }[e.res];
    if (e.t === 'act') return `${nm} memakai ${A[e.a].name}: ${A[e.a].effect}`;
    return e.r.ok ? `${nm} menyelesaikan Case dan mendapat +${e.r.pts} poin.` : `${nm} salah menunjuk — tanpa poin.`;
  }

  // ---------- kontrol
  function btn(t, f, cls) { const b = document.createElement('button'); b.textContent = t; b.className = cls || ''; b.onclick = f; $('#ctl').append(b); }
  function controls(sg) {
    const el = $('#ctl'); if (!el || g.over || g.turn !== 0) { if (el) el.innerHTML = g && !g.over ? `<span class="mut">Giliran ${NAMES[g.turn]}…</span>` : ''; return; }
    el.innerHTML = ''; const full = guide === 'full';
    if (mode === 'discard') { el.innerHTML = '<span class="mut">Tangan melebihi batas: ketuk 1 Proof untuk dibuang.</span>'; return; }
    if (ph === 'inv' && ![...Array(n).keys()].some(j => j && g.hand[j].length)) ph = 'act';
    if (ph === 'inv') {
      el.insertAdjacentHTML('beforeend', `<div class="lb">1) Investigasi — pilih kartu, lalu ketuk lawan (${hits}/${g.R.maxReq})</div>`);
      const rel = g.relevant(0), cb = combo(0), want = new Set(cb ? cb.need.filter((c, k) => !cb.have[k]) : []);
      Object.keys(rel).sort((a, b) => (want.has(b) - want.has(a)) || a.localeCompare(b)).forEach(c => btn((want.has(c) ? '★ ' : '') + label(c), () => { sel = c; mode = 'ask'; say(`Minta ${label(c)} — ketuk seorang lawan.`); draw(); }, (sel == c ? 'on ' : '') + (full && sg && sg[0] === c && !sel ? 'hl' : '')));
      btn('Lewati ▸', () => { ph = 'act'; mode = null; draw(); }, 'ghost ' + (full && g.canSolve(0) ? 'hl' : ''));
    } else if (ph === 'act') {
      const a = g.action[0]; el.insertAdjacentHTML('beforeend', `<div class="lb">2) Action ${a ? '— ' + A[a].name : ''}</div>${a ? `<div class="mut fx">${A[a].effect}</div>` : ''}`);
      const usable = a && ['reroll', 'theft', 'switch', 'double'].includes(a);
      if (usable) btn('Pakai ' + A[a].name, () => useAct(a), 'big');
      btn('Lanjut ▸', () => { ph = 'sol'; mode = null; draw(); }, 'ghost ' + (full && !usable ? 'hl' : ''));
    } else if (ph === 'sol') {
      el.insertAdjacentHTML('beforeend', `<div class="lb">3) Deduksi</div>`); const can = g.canSolve(0);
      if (can) btn('Selesaikan Case → tunjuk tersangka', () => { mode = 'accuse'; say('Ketuk Person yang cocok dengan petunjuk.'); draw(); }, 'big ' + (full ? 'hl' : ''));
      btn('Akhiri giliran', endMine, 'ghost ' + (full && !can ? 'hl' : ''));
    }
  }
  function seatTap(i) {
    if (mode === 'ask' && g.hand[i].length) {
      const r = g.ask(0, sel, i); sel = null; mode = null;
      if (r === 'got') { hits++; say(`${NAMES[i]} menyerahkan kartu. ✔`); if (hits >= g.R.maxReq || g.canSolve(0)) ph = 'act'; }
      else { say(r === 'blocked' ? `${NAMES[i]} memainkan Superstition — permintaan dibatalkan!` : `${NAMES[i]} tidak punya. Kamu ambil 1 kartu dari dek.`); ph = 'act'; }
      draw();
    } else if (mode === 'theft' && g.hand[i].length) { const m = g.useAction(0, { target: i }); say(m === 'theft-blocked' ? 'Dibatalkan Superstition!' : `Kamu mencuri 1 kartu dari ${NAMES[i]}.`); mode = null; draw(); }
    else say(`${NAMES[i]}: ${g.score[i]} poin, ${g.solved[i]} kasus, ${g.hand[i].length} Proof, Action ${g.action[i] ? 'ada' : 'kosong'}.`);
  }
  function handTap(h) {
    if (mode === 'reroll' && h[0] !== 'M') { g.useAction(0, { card: h }); say('Re-roll: kartu diganti dari dek.'); mode = null; draw(); }
    else if (mode === 'discard') { g.hand[0].splice(g.hand[0].indexOf(h), 1); g.dp.push(h); if (g.hand[0].length <= g.R.handMax) { mode = null; finishTurn(); } else draw(); }
    else zoom(IMG(cardImg(h)));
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
    if (g.turn === 0) { ph = g.cur[0] == null ? 'act' : 'inv'; hits = 0; mode = null; sel = null; botNote = ''; say('Giliranmu!'); return draw(); }
    if (busy) return; busy = true; const i = g.turn, ev = bots[i].takeTurn(g, i); botNote = '';
    const SPD = window.L7_FAST ? 4 : 700; ev.forEach((e, k) => setTimeout(() => { say(desc(e)); botNote = explain(e); renderCoach(); }, SPD * (k + 1)));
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
    $('#app').innerHTML = `<div class="menu"><h1>${g.winner === 0 ? 'Kamu Menang!' : NAMES[g.winner] + ' Menang'}</h1><div class="sub">Kasus ditutup</div>${idx.map(i => `<div class="rowsc"><span>${NAMES[i]}</span><span>${g.score[i]} poin · ${g.solved[i]} kasus · Silent13 ×${g.s13[i]}</span></div>`).join('')}<div class="row"><button class="big" id="again">Main Lagi</button><button id="m">Menu</button></div></div>`;
    $('#again').onclick = begin; $('#m').onclick = menu;
  }
  window.L7UI = { start, menu, get g() { return g; } };
  menu();
})();
