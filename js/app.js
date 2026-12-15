/* アプリ本体：状態・購入ロジック・描画・イベント */
(function () {
  'use strict';
  var H = window.HAS, C = window.APP_CONFIG, esc = H.esc, $ = H.$, $$ = H.$$, fx = H.fx;
  var BANDS = [[0, 1e4], [1e4, 1e6], [1e6, 1e8], [1e8, 1e12], [1e12, Infinity]];

  var state = { heroId: 'jumbo', mult: 1, q: '', band: 'all', cat: 'all', sort: 'desc', sessions: {}, customs: H.store.get('customs', []) };
  var odo, rows = {}, itemsById = {}, ALL = [], timerRaf = 0, rankToken = 0, lastCtx = null, resetArmed = 0;
  var barMemo = { key: null, ratio: 1 }, srT = 0, ghostT = 0, lastFloat = 0, enterT = 0;

  /* ---------- 主人公・商品 ---------- */
  function toHero(c) {
    return { id: c.id, name: c.name, short: c.name, budget: c.budget, secret: false, gov: false, custom: true,
      notes: ['この端末で作成したカスタム主人公です。ランキングの対象外で、自己ベストだけ記録されます。'], sources: [] };
  }
  function allHeroes() { return window.HEROES.concat(state.customs.map(toHero)).sort(function (a, b) { return a.budget - b.budget; }); }
  function hero() { return allHeroes().filter(function (h) { return h.id === state.heroId; })[0] || window.HEROES[1]; }
  function heroById(id) { return window.HEROES.filter(function (h) { return h.id === id; })[0]; }
  function newSession() { return { cart: {}, spent: 0, ops: 0, startedAt: null, endedAt: null, locked: false, lastId: null, distUsed: false, log: [], timeMs: 0, best: null, submitted: false }; }
  function S() { return state.sessions[state.heroId] || (state.sessions[state.heroId] = newSession()); }
  function popOf(h) { return h.pop || window.POP_JP; }
  function popLabel(h) { return h.popLabel ? h.popLabel + '全員' : '全国民'; }

  function buildCatalog() {
    ALL = window.ITEMS.slice();
    window.NEST.forEach(function (n) {
      var src = heroById(n.hero);
      ALL.push({ id: 'p_' + n.hero, name: n.name, price: src.budget, cat: 'proj', note: n.n || '', dist: false, pin: [], unit: n.u });
    });
    ALL.forEach(function (it) { itemsById[it.id] = it; });
  }

  /* ---------- 台帳（残高） ---------- */
  function renderLedgerState() {
    var h = hero(), s = S(), remain = h.budget - s.spent, ratio = remain / h.budget, L = $('#ledger');
    var r = Math.max(0, ratio);
    $('#bar-fill').style.transform = 'scaleX(' + r.toFixed(5) + ')';
    moveGhost(r);
    var zone = remain > 0 && ratio < 0.25;
    L.classList.toggle('zone', zone);
    L.classList.toggle('done', s.locked);
    var pct = s.spent / h.budget * 100;
    $('#spent-line').innerHTML = '使用済み <span class="sp-amt">' + H.kanji(s.spent) + '</span><span class="sp-pct">' + (pct < 10 ? pct.toFixed(2) : pct.toFixed(1)) + '%</span>';
    $('#zone-note').textContent = s.locked ? '使い切り達成！' :
      (h.gov ? '国債ゾーン：残り25%未満。ここから先は国債（将来の借金）で賄う領域のたとえです' : 'レッドゾーン：残り25%未満');
    clearTimeout(srT); srT = setTimeout(function () { $('#odo-sr').textContent = '残り ' + H.kanji(remain); }, 700);
  }

  /* 残高バーの残像：使った分が琥珀の帯として残り、少し遅れて縮む（連打中は最後の購入から縮む） */
  function moveGhost(r) {
    var gh = $('#bar-ghost'), t = 'scaleX(' + r.toFixed(5) + ')';
    clearTimeout(ghostT);
    if (barMemo.key !== state.heroId) { gh.style.transition = 'none'; gh.style.transform = t; void gh.offsetWidth; gh.style.transition = ''; }
    else if (r < barMemo.ratio - 1e-9) { ghostT = setTimeout(function () { gh.style.transition = ''; gh.style.transform = t; }, H.reduced() ? 0 : 320); }
    else { gh.style.transition = 'transform .7s var(--ease-out)'; gh.style.transform = t; }
    barMemo = { key: state.heroId, ratio: r };
  }

  function renderHero(rollFromZero) {
    var h = hero(), s = S(), remain = h.budget - s.spent;
    odo.setDigits(String(h.budget).length);
    $('#shelf').classList.toggle('secret', !!h.secret);
    if (rollFromZero) { odo.set(0, { instant: true }); }
    odo.set(remain, { instant: !rollFromZero });
    renderLedgerState();
    var info = '<p><b>' + H.kanji(h.budget) + '</b>' + (h.per ? '（' + h.per + '額）' : '') + '　「配る」は' + popLabel(h) + '（約' + H.short(popOf(h)).replace('円', '人') + '）基準</p>';
    h.notes.forEach(function (n) { info += '<p>' + esc(n) + '</p>'; });
    if (h.sources.length) info += '<p>出典：' + h.sources.map(function (x) {
      return x.u ? '<a href="' + esc(x.u) + '" target="_blank" rel="noopener noreferrer">' + esc(x.t) + '</a>' : esc(x.t);
    }).join(' ／ ') + '</p>';
    if (h.custom) info += '<p><button class="btn sm" type="button" data-del="1">このカスタム主人公を削除</button></p>';
    $('#hero-info-body').innerHTML = info;
    tickTimer();
    var am = /^([\d.,]+)(.+)$/.exec(H.short(h.budget));
    var qh = h.q ? '<span class="ht-q">' + esc(h.q) + '</span>' : '';
    $('#ht-main').innerHTML = qh + '<span class="ht-who" title="' + esc(h.name) + '">' + esc(h.short) + 'の予算</span>' +
      '<span class="ht-line">' + (h.per ? '<span class="ht-per">' + esc(h.per) + '</span>' : '') +
      '<b class="ht-amt"><span class="n">' + am[1] + '</span><span class="u">' + am[2] + '</span></b><span class="ht-verb">を使い切れ</span></span>';
    $('#ht-main').classList.toggle('has-q', !!h.q);
  }

  function tickTimer() {
    cancelAnimationFrame(timerRaf);
    var s = S(), el = $('#timer');
    if (!s.startedAt) { el.textContent = '⏱ 0:00.0'; el.className = 'timer'; return; }
    if (s.locked) { el.textContent = '⏱ ' + H.time(s.timeMs); el.className = 'timer done'; return; }
    el.className = 'timer run';
    var last = '';
    (function f() {
      var t = '⏱ ' + H.time(Date.now() - S().startedAt);
      if (t !== last) { el.textContent = t; last = t; }
      timerRaf = requestAnimationFrame(f);
    })();
  }

  /* ---------- 棚 ---------- */
  function norm(t) { return String(t).normalize('NFKC').toLowerCase(); }
  function shelfItems(h) {
    return ALL.filter(function (it) { return it.id !== 'p_' + h.id && it.price <= h.budget; });
  }

  /* 価格：数字を大きく、単位（億円・万円・¥）は小さく */
  function priceHTML(p) {
    if (p < 1e4) return '<span class="u">¥</span><span class="n">' + H.num(p) + '</span>';
    var m = /^([\d.,]+)(.+)$/.exec(H.short(p));
    return '<span class="n">' + m[1] + '</span><span class="u">' + m[2] + '</span>';
  }

  function buildShelf(enter) {
    var h = hero(), s = S(), pop = popOf(h);
    var all = shelfItems(h), hidden = ALL.length - all.length - (ALL.some(function (i) { return i.id === 'p_' + h.id; }) ? 1 : 0);
    var q = norm(state.q), band = state.band === 'all' ? null : BANDS[+state.band];
    var list = all.filter(function (it) {
      if (q && norm(it.name + ' ' + it.note).indexOf(q) < 0) return false;
      if (band && !(it.price >= band[0] && it.price < band[1])) return false;
      if (state.cat === 'hero') return it.pin.indexOf(h.id) >= 0;
      if (state.cat !== 'all') return it.cat === state.cat;
      return true;
    });
    function cmp(a, b) { return state.sort === 'asc' ? a.price - b.price : b.price - a.price; }
    list.sort(function (a, b) {
      if (state.sort === 'owned') { var d = (s.cart[b.id] ? 1 : 0) - (s.cart[a.id] ? 1 : 0); if (d) return d; }
      return cmp(a, b);
    });
    var group = !q && state.cat === 'all';
    var pinned = group ? list.filter(function (it) { return it.pin.indexOf(h.id) >= 0; }) : [];
    var rest = group ? list.filter(function (it) { return it.pin.indexOf(h.id) < 0; }) : list;

    function rowHTML(it, idx) {
      var dist = it.dist && it.cat !== 'proj';
      var exact = it.price >= 1e4 ? '<small>' + H.yen(it.price) + '</small>' : '';
      var label = priceHTML(it.price);
      var img = C.IMAGE_DIR ? '<img src="' + esc(C.IMAGE_DIR + it.id + (C.IMAGE_EXT || '.webp')) + '" alt="" loading="lazy" decoding="async" onerror="this.remove()">' : '';
      return '<li class="card" data-id="' + it.id + '" style="--i:' + Math.min(idx, 18) + '">' +
        '<div class="ph"><span class="ph-name" aria-hidden="true">' + esc(it.name) + '</span>' + img + '<span class="badge" aria-hidden="true"></span></div>' +
        '<div class="meta"><div class="nm"><b>' + esc(it.name) + '</b>' + (it.note ? '<small>' + esc(it.note) + '</small>' : '') + '</div>' +
        '<div class="pr"><span class="p">' + label + '</span>' + exact + '<small class="mx"></small></div></div>' +
        '<div class="ctl"><button type="button" class="b sell" data-act="sell" aria-label="' + esc(it.name) + 'を売る">売る</button>' +
        '<div class="qt"><span class="q">0</span><span class="a"></span></div>' +
        '<button type="button" class="b buy" data-act="buy" aria-label="' + esc(it.name) + 'を買う">買う</button>' +
        '<button type="button" class="b max" data-act="max" aria-label="' + esc(it.name) + 'を買えるだけ買う">Max</button>' +
        (dist ? '<button type="button" class="b dist" data-act="dist" aria-label="' + esc(it.name) + 'を' + popLabel(h) + 'に配る">' + popLabel(h) + 'に配る<small>' + H.short(it.price * pop) + '</small></button>' : '') +
        '</div></li>';
    }
    var html = '';
    if (pinned.length) { html += '<li class="sep">' + esc(h.short) + 'の名物</li>' + pinned.map(function (it, i) { return rowHTML(it, i); }).join(''); if (rest.length) html += '<li class="sep">共通の棚</li>'; }
    html += rest.map(function (it, i) { return rowHTML(it, i + pinned.length); }).join('');
    if (!list.length) html = '<li class="sep">該当する商品がありません<small class="small" style="display:block;font-weight:400">検索語や価格帯を変えてみてください。</small></li>';
    var shelfEl = $('#shelf'); shelfEl.innerHTML = html;
    /* 入場アニメは主人公を切り替えた時だけ。検索・絞り込みでは再生しない */
    clearTimeout(enterT); shelfEl.classList.remove('enter');
    if (enter && !H.reduced()) { void shelfEl.offsetWidth; shelfEl.classList.add('enter'); enterT = setTimeout(function () { shelfEl.classList.remove('enter'); }, 1100); }

    rows = {};
    $$('.card[data-id]', $('#shelf')).forEach(function (el) {
      var id = el.dataset.id;
      rows[id] = { el: el, it: itemsById[id], badge: $('.badge', el), q: $('.q', el), a: $('.a', el), mx: $('.mx', el), sell: $('.sell', el), buy: $('.buy', el), max: $('.max', el), dist: $('.dist', el), can: -1 };
    });
    var note = list.length + '件を表示' + (hidden > 0 ? '（予算を超える' + hidden + '件は非表示）' : '');
    if (h.tutorial && !s.ops) note += '　まず「うまい棒」を買ってみましょう。買う／売るは長押しで連続できます。';
    $('#shelf-note').textContent = note;
    Object.keys(rows).forEach(function (id) { syncRow(id); });
    syncAffordability();
  }

  function syncRow(id, o) {
    var r = rows[id]; if (!r) return;
    var s = S(), q = s.cart[id] || 0, it = r.it, unit = it.unit;
    r.el.classList.toggle('has', q > 0);
    r.badge.textContent = q > 0 ? '×' + H.short(q).replace('円', '') : '';
    function qtext(v) { var t = v < 1e5 ? H.num(v) + unit : H.short(v).replace(/円$/, '') + unit; if (r.q.dataset) { if (t.length >= 7) r.q.dataset.l = '1'; else delete r.q.dataset.l; } return t; }
    r.q.title = q >= 1e5 ? H.num(q) + unit : '';
    if (o && o.count && !H.reduced()) fx.countUp(r.q, o.from, q, 950, qtext);
    else r.q.textContent = qtext(q);
    r.a.textContent = q ? H.yen(q * it.price) : '';
    r.sell.disabled = q <= 0 || s.locked;
    if (o) { fx.flash(r.q, 'pop', 380); fx.flash(r.badge, 'pop', 400); }
  }

  function syncAffordability() {
    var h = hero(), s = S(), remain = h.budget - s.spent, pop = popOf(h);
    Object.keys(rows).forEach(function (id) {
      var r = rows[id], can = Math.floor(remain / r.it.price);
      if (can !== r.can) { r.can = can; r.mx.textContent = can > 0 ? 'あと' + H.num(can) + r.it.unit : '買えません'; r.el.classList.toggle('cant', can <= 0); }
      r.buy.disabled = r.max.disabled = can <= 0 || s.locked;
      if (r.dist) r.dist.disabled = s.locked || remain < r.it.price * pop;
    });
  }

  /* ---------- 取引 ---------- */
  function stampThreshold(h) { return Math.min(1e12, h.budget * 0.3); }

  function trade(id, qty, kind, opt) {
    var s = S(), h = hero(), it = itemsById[id];
    if (!it || s.locked || !rows[id]) return false;
    var n = kind === 'buy' ? Math.min(qty, Math.floor((h.budget - s.spent) / it.price)) : Math.min(qty, s.cart[id] || 0);
    if (n <= 0) { fx.flash(rows[id].el, 'deny', 320); return false; }
    var amt = n * it.price, before = s.cart[id] || 0;
    if (kind === 'buy') { s.cart[id] = before + n; s.spent += amt; s.lastId = id; if (opt && opt.dist) s.distUsed = true; }
    else { s.cart[id] = before - n; if (!s.cart[id]) delete s.cart[id]; s.spent -= amt; }
    s.ops++;
    if (!s.startedAt) { s.startedAt = Date.now(); tickTimer(); }
    var big = (opt && opt.dist) || n >= 10000;
    var tier = amt / h.budget >= 0.1 ? 2 : amt / h.budget >= 0.01 ? 1 : 0;   // 予算に対する重さ：大きいほど手応えを強く
    rows[id].el.style.setProperty('--k', [1, 1.7, 2.6][tier]);
    syncRow(id, { count: big, from: before });
    odo.set(h.budget - s.spent);
    var stamped = kind === 'buy' && amt >= stampThreshold(h);
    feel(id, kind, tier, amt, stamped);
    renderLedgerState(); syncAffordability();
    if (opt && opt.dist) { fx.burst(rows[id].dist, 16); fx.floatText(rows[id].dist, '+' + H.num(n) + it.unit); }
    if (stamped) {
      fx.stamp(amt >= 1e12 ? (h.gov ? '閣議決定' : '可決') : '決裁', 0.7 + Math.min(1.3, Math.log10(amt) / 10));
    }
    if (h.budget - s.spent === 0 && s.spent > 0) finishRun();
    return true;
  }

  /* 買った瞬間の手触り：カードのバウンス＋絵のホップ、帯の明滅。
     小さな買い物は控えめ（連打で毎回出るため）、予算の1%・10%を超えると強くなる */
  function feel(id, kind, tier, amt, stamped) {
    var r = rows[id], L = $('#ledger'), box = $('.odo-box');
    if (r && kind === 'buy') fx.flash(r.el, 'bump', 460);
    L.style.setProperty('--hit', [.14, .24, .36][tier]);
    fx.flash(L, kind === 'buy' ? 'hit-buy' : 'hit-sell', 520);
    if (kind !== 'buy' || !tier) return;
    box.style.setProperty('--k', tier === 2 ? 3 : 1.6); fx.flash(box, 'thump', 340);
    var now = Date.now();
    if (now - lastFloat > 260) { lastFloat = now; fx.floatText(r.buy, '−' + H.short(amt), 'spend'); }
    if (tier === 2 && !stamped) fx.shake(.35);
  }

  function finishRun() {
    var s = S(), h = hero();
    s.locked = true; s.endedAt = Date.now(); s.timeMs = s.endedAt - s.startedAt;
    var prev = H.store.get('best.' + h.id, null), isBest = prev == null || s.timeMs < prev;
    if (isBest) H.store.set('best.' + h.id, s.timeMs);
    s.best = { isBest: isBest, prev: prev };
    tickTimer(); renderLedgerState();
    Object.keys(rows).forEach(function (id) { syncRow(id); });
    syncAffordability(); renderRanking();
    setTimeout(function () { if (S() === s) openReceipt('finish'); }, H.reduced() ? 150 : 1000);
  }

  /* ---------- レシート ---------- */
  function openReceipt(kind) {
    var s = S(), h = hero();
    var ctx = { hero: h, session: s, itemsById: itemsById, kind: kind, timeMs: s.locked ? s.timeMs : (s.startedAt ? Date.now() - s.startedAt : 0), best: s.best, exact: kind === 'finish' };
    lastCtx = ctx;
    H.receipt.open(Object.assign({}, ctx, { onDone: function () { fillExtras(ctx); } }));
  }

  function fillExtras(ctx) {
    var box = $('#rc-extras'), h = ctx.hero, s = ctx.session;
    if (ctx.kind !== 'finish') { box.innerHTML = ''; return; }
    var best = H.store.get('best.' + h.id, null);
    var html = '<b>ぴったり使い切り！ ' + H.time(ctx.timeMs) + '</b>';
    html += s.best && s.best.isBest ? '<span class="best">自己ベスト更新</span>' : '<span>自己ベスト ' + (best != null ? H.time(best) : '—') + '</span>';
    if (h.custom) html += '<span class="small">カスタム主人公はランキング対象外です。</span>';
    else if (!H.ranking.enabled()) html += '<span class="small">週間ランキングは準備中です（自己ベストはこの端末に記録されます）。</span>';
    else if (s.submitted) html += '<span class="best">ランキングに登録しました</span>';
    else html += '<form id="rk-form"><input id="rk-name" maxlength="16" required placeholder="ニックネーム（16文字まで）" value="' + esc(H.store.get('nick', '')) + '"><button class="btn solid sm" type="submit">登録</button></form><span class="small" id="rk-msg">タイムは自己申告です。毎週月曜 9:00（日本時間）にリセットされます。</span>';
    box.innerHTML = html;
    var f = $('#rk-form');
    if (f) f.onsubmit = function (e) {
      e.preventDefault();
      var nick = $('#rk-name').value.trim(); if (!nick) return;
      H.store.set('nick', nick);
      $('#rk-msg').textContent = '送信中…'; f.querySelector('button').disabled = true;
      H.ranking.submit({ heroId: h.id, nickname: nick, timeMs: ctx.timeMs, ops: s.ops }).then(function () {
        s.submitted = true; fillExtras(ctx); renderRanking();
      }, function () { $('#rk-msg').textContent = '登録できませんでした。通信状況を確認して、もう一度お試しください。'; f.querySelector('button').disabled = false; });
    };
  }

  function closeDlg(d) {
    if (!d.open) return;
    if (H.reduced()) { d.close(); return; }
    d.classList.add('closing');
    setTimeout(function () { if (d.classList.contains('closing')) { d.close(); d.classList.remove('closing'); } }, 140);
  }

  function resetSession() {
    state.sessions[state.heroId] = newSession();
    renderHero(true); buildShelf(true); renderRanking();
  }

  /* ---------- ランキング欄 ---------- */
  function renderRanking() {
    var h = hero(), box = $('#rank-body'), best = H.store.get('best.' + h.id, null), my = ++rankToken;
    $('#rank h2').textContent = '今週のランキング：' + h.short;
    var me = '<div class="me"><span>あなたの自己ベスト</span><b>' + (best != null ? H.time(best) : '未記録') + '</b></div>';
    if (h.custom) { box.innerHTML = '<p>カスタム主人公はランキングの対象外です。</p>' + me; return; }
    if (!H.ranking.enabled()) { box.innerHTML = '<div class="soon"><b>準備中</b>　ランキングはまだ接続されていません。自己ベストだけこの端末に記録されます。</div>' + me; return; }
    box.innerHTML = '<p>読み込み中…</p>' + me;
    H.ranking.top(h.id).then(function (list) {
      if (my !== rankToken) return;
      var body = list.length ? '<ol>' + list.map(function (r, i) {
        return '<li><b>' + (i + 1) + '</b><span>' + esc(r.nickname) + '</span><span>' + H.time(r.time_ms) + '</span></li>';
      }).join('') + '</ol>' : '<p>今週の記録はまだありません。最初の1位になれます。</p>';
      box.innerHTML = body + '<p class="small" style="margin-top:6px">毎週月曜 9:00（日本時間）にリセット。タイムは自己申告です。</p>' + me;
    }, function () { if (my === rankToken) box.innerHTML = '<p>ランキングを取得できませんでした。しばらくしてからお試しください。</p>' + me; });
  }

  /* ---------- ラダー ---------- */
  function renderLadder() {
    var html = allHeroes().map(function (x) {
      return '<button type="button" class="hero' + (x.secret ? ' secret' : '') + (x.boss ? ' boss' : '') + '" aria-pressed="' + (x.id === state.heroId) + '" data-id="' + esc(x.id) + '">' +
        '<span class="h-n">' + esc(x.short) + '</span><span class="h-a">' + H.short(x.budget) + (x.per ? '／' + x.per : '') + '</span></button>';
    }).join('');
    html += '<button type="button" class="hero add" data-add="1"><span class="h-n">＋ 金額を指定</span><span class="h-a">好きな額で遊ぶ</span></button>';
    $('#ladder').innerHTML = html;
    var sel = $('.hero[aria-pressed="true"]', $('#ladder'));
    if (sel) { var L = $('#ladder'); L.scrollTo({ left: sel.offsetLeft - (L.clientWidth - sel.offsetWidth) / 2, behavior: H.reduced() ? 'auto' : 'smooth' }); }
  }

  function selectHero(id) {
    if (id === state.heroId) return;
    state.heroId = id; resetArm(true);
    renderLadder(); renderHero(true); buildShelf(true); renderRanking();
  }

  function resetArm(off) {
    var b = $('#btn-reset'); clearTimeout(resetArmed); resetArmed = 0;
    b.textContent = 'やり直す'; b.classList.remove('solid'); if (!off) return;
  }

  /* ---------- イベント ---------- */
  var hold = { timer: 0, held: false, imm: false };
  function stopHold() { clearTimeout(hold.timer); hold.timer = 0; }

  function act(id, a) {
    var h = hero(), s = S(), it = itemsById[id];
    if (a === 'buy') return trade(id, state.mult, 'buy');
    if (a === 'sell') return trade(id, state.mult, 'sell');
    if (a === 'max') return trade(id, Math.floor((h.budget - s.spent) / it.price), 'buy');
    if (a === 'dist') return trade(id, popOf(h), 'buy', { dist: true });
  }

  function bind() {
    var shelf = $('#shelf');
    shelf.addEventListener('pointerdown', function (e) {
      var b = e.target.closest('.b'); if (!b || b.disabled || e.button !== 0) return;
      var a = b.dataset.act; if (a !== 'buy' && a !== 'sell') return;
      var id = b.closest('.card').dataset.id; hold.held = false; hold.imm = false; stopHold();
      if (e.pointerType === 'mouse') { act(id, a); hold.imm = true; }
      hold.timer = setTimeout(function () {
        hold.held = true; var step = 0;
        (function rep() { if (!act(id, a)) { stopHold(); return; } step++; hold.timer = setTimeout(rep, Math.max(50, 120 - step * 5)); })();
      }, 380);
    });
    ['pointerup', 'pointercancel', 'blur'].forEach(function (t) {
      window.addEventListener(t, function () { stopHold(); setTimeout(function () { hold.imm = false; hold.held = false; }, 0); }, true);
    });
    shelf.addEventListener('click', function (e) {
      var b = e.target.closest('.b'); if (!b || b.disabled) return;
      var a = b.dataset.act;
      if ((a === 'buy' || a === 'sell') && (hold.imm || hold.held)) return;
      act(b.closest('.card').dataset.id, a);
    });
    shelf.addEventListener('contextmenu', function (e) { if (e.target.closest('.b')) e.preventDefault(); });

    $('#ladder').addEventListener('click', function (e) {
      var b = e.target.closest('.hero'); if (!b) return;
      if (b.dataset.add) { $('#cu-name').value = ''; $('#cu-amt').value = ''; updatePrev(); $('#dlg-custom').showModal(); return; }
      selectHero(b.dataset.id);
    });

    var tId;
    $('#q').addEventListener('input', function (e) { clearTimeout(tId); tId = setTimeout(function () { state.q = e.target.value; buildShelf(); }, 80); });
    $('#band').addEventListener('change', function (e) { state.band = e.target.value; buildShelf(); });
    $('#cat').addEventListener('change', function (e) { state.cat = e.target.value; buildShelf(); });
    $('#sort').addEventListener('change', function (e) { state.sort = e.target.value; buildShelf(); });
    $('#mult').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      state.mult = +b.dataset.m; $$('#mult button').forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
    });

    $('#btn-settle').addEventListener('click', function () { openReceipt(S().locked ? 'finish' : 'settle'); });
    $('#btn-reset').addEventListener('click', function () {
      var s = S(), b = $('#btn-reset');
      if (!s.spent && !s.locked) { resetSession(); return; }
      if (resetArmed) { resetArm(true); resetSession(); return; }
      b.textContent = '本当に？'; b.classList.add('solid');
      resetArmed = setTimeout(function () { resetArm(true); }, 2600);
    });
    $('#hero-info-body').addEventListener('click', function (e) {
      if (!e.target.closest('[data-del]')) return;
      var id = state.heroId; state.customs = state.customs.filter(function (c) { return c.id !== id; });
      H.store.set('customs', state.customs); delete state.sessions[id];
      state.heroId = 'jumbo'; renderLadder(); renderHero(true); buildShelf(true); renderRanking();
    });

    // レシート
    $('#rc-close').addEventListener('click', function () { closeDlg($('#dlg-receipt')); });
    $('#rc-share').addEventListener('click', function () { if (lastCtx) H.share.open(lastCtx); });
    $('#rc-again').addEventListener('click', function () { closeDlg($('#dlg-receipt')); resetSession(); });
    $('#share-close').addEventListener('click', function () { closeDlg($('#dlg-share')); });
    $('#share-dl').addEventListener('click', function () { H.share.download(); });
    $('#btn-help').addEventListener('click', function () { $('#dlg-help').showModal(); });
    $('#help-close').addEventListener('click', function () { closeDlg($('#dlg-help')); });

    $$('dialog.dlg').forEach(function (d) {
      d.addEventListener('cancel', function (e) { e.preventDefault(); closeDlg(d); });
      d.addEventListener('mousedown', function (e) { if (e.target === d) closeDlg(d); });
      d.addEventListener('close', function () { d.classList.remove('closing'); if (d.id === 'dlg-receipt') H.receipt.cancel(); if (d.id === 'dlg-share') H.share.cancel(); });
    });

    // カスタム金額
    function budgetFromForm() { var v = parseFloat($('#cu-amt').value), u = +$('#cu-unit').value; return isFinite(v) ? Math.round(v * u) : NaN; }
    function updatePrev() {
      var b = budgetFromForm(), p = $('#cu-prev');
      if (isNaN(b)) p.textContent = '金額を入力してください';
      else if (b < 1) p.textContent = '1円以上で指定してください';
      else if (b > 5e15) p.textContent = '大きすぎます（最大 5,000兆円）';
      else p.textContent = '= ' + H.kanji(b);
    }
    $('#cu-amt').addEventListener('input', updatePrev); $('#cu-unit').addEventListener('change', updatePrev);
    $('#cu-cancel').addEventListener('click', function () { closeDlg($('#dlg-custom')); });
    $('#custom-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var b = budgetFromForm(), name = $('#cu-name').value.trim();
      if (!name || isNaN(b) || b < 1 || b > 5e15) return;
      var c = { id: 'c' + Date.now().toString(36), name: name, budget: b };
      state.customs = state.customs.concat([c]).slice(-8);
      H.store.set('customs', state.customs);
      $('#dlg-custom').close();
      state.heroId = c.id; renderLadder(); renderHero(true); buildShelf(true); renderRanking();
    });
    // 絞り込みの開閉（スマホ）
    $('#btn-filters').addEventListener('click', function () {
      var f = $('#filters'), on = !f.classList.contains('open'); f.classList.toggle('open', on); this.setAttribute('aria-expanded', String(on));
    });
    $('#btn-info').addEventListener('click', function () { $('#dlg-info').showModal(); });
    $('#info-close').addEventListener('click', function () { closeDlg($('#dlg-info')); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) stopHold(); });
  }

  /* ---------- 起動 ---------- */
  function init() {
    document.title = C.SITE_NAME;
    $$('[data-site-name]').forEach(function (el) { el.textContent = C.SITE_NAME; });
    $$('[data-site-tagline]').forEach(function (el) { el.textContent = C.SITE_TAGLINE; });
    $('#usdjpy').textContent = C.USD_JPY;
    buildCatalog();
    odo = new H.Odometer($('#odo'));
    odo.onFrame = function (v) { $('#kanji').textContent = '残り ' + H.kanji(v); };
    bind();
    renderLadder(); renderHero(true); buildShelf(true); renderRanking();
    loadAccessBudget();
  }

  /* アクセス数主人公：GoatCounterの公開カウンターから累計を取得して予算に反映 */
  function loadAccessBudget() {
    if (!window.fetch) return;
    fetch('https://nanigakaeru.goatcounter.com/counter/TOTAL.json').then(function (r) {
      if (!r.ok) throw new Error('counter');
      return r.json();
    }).then(function (j) {
      var n = parseInt(String((j && j.count) || '').replace(/[^0-9]/g, ''), 10);
      if (!isFinite(n) || n < 0) return;
      var h = heroById('access');
      if (!h) return;
      h.budget = Math.max(n, 1) * 10000;
      h.notes = ['このサイトの累計アクセス数 × 10,000円が予算です。アクセスが増えると、この予算も増えます。',
        '現在の累計アクセス数は ' + n.toLocaleString('ja-JP') + ' 件です（GoatCounterで計測）。'];
      renderLadder();
      if (state.heroId === 'access') { renderHero(true); buildShelf(true); }
    }).catch(function () { /* 取得できなければ仮の額のまま */ });
  }
  init();
})();
