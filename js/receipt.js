/* レシート：カタカタ印刷アニメーション。黒塗り主人公では品目・単価を伏せ字バーで印字する。 */
(function () {
  var H = window.HAS, C = window.APP_CONFIG, esc = H.esc;
  var run = 0;

  function stampHTML(secret) {
    return '<div class="rc-stamp ' + (secret ? 'secret' : '') + '"><span>' + (secret ? '非公開' : '執行') + '</span></div>';
  }

  H.receipt = {
    cancel: function () { run++; },

    /* ctx: { hero, session, itemsById, kind:'finish'|'settle', timeMs, best:{isBest,prev}, onDone() } */
    open: function (ctx) {
      var my = ++run;
      var hero = ctx.hero, secret = hero.secret, st = H.stats(ctx);
      var now = new Date(), when = now.toLocaleString('ja-JP', { hour12: false });
      var no = String(now.getTime()).slice(-8);
      var h = '';
      h += '<div class="rc-head pl"><div class="rc-site">' + esc(C.SITE_NAME) + '</div>' +
           '<h2>' + esc(hero.name) + '</h2>' +
           '<div class="rc-sub">' + (secret ? '支出明細（非公開）' : '予算執行レシート') + '　' + when + '</div>' +
           '<div class="rc-sub">No.' + no + '　取引 ' + H.num(ctx.session.ops) + '回</div></div>';
      h += '<div class="rc-rule pl"></div>';

      if (!st.lines.length) {
        h += '<div class="rc-empty pl">（まだ何も買っていません）</div>';
      } else if (secret) {
        st.lines.forEach(function (l, i) {
          var w1 = 38 + Math.floor(H.hash(i + 1) * 42), w2 = 16 + Math.floor(H.hash(i + 77) * 6);
          h += '<div class="rc-line red pl"><span class="bar" style="width:' + w1 + '%"></span><span class="bar" style="width:' + w2 + '%"></span></div>';
        });
      } else {
        st.lines.forEach(function (l) {
          h += '<div class="rc-line pl"><span class="rn">' + esc(l.item.name) + '</span><span class="am">' + H.yen(l.amt) + '</span>' +
               '<span class="dt">' + H.yen(l.item.price) + ' × ' + H.num(l.qty) + esc(l.item.unit) + '</span></div>';
        });
      }

      h += '<div class="rc-rule dash pl"></div>';
      h += '<div class="rc-sum big pl"><span>合計</span><span>' + H.yen(st.spent) + '</span></div>';
      h += '<div class="rc-kanji pl">' + H.kanji(st.spent) + '</div>';
      h += '<div class="rc-sum pl"><span>残額（' + (st.remain > 0 ? '返納' : 'なし') + '）</span><span>' + H.yen(st.remain) + '</span></div>';
      if (secret) h += '<div class="rc-note secret pl">※ 使途は公開されていません</div>';
      if (ctx.kind === 'finish') h += '<div class="rc-note ok pl">★ ぴったり使い切り　' + H.time(ctx.timeMs) + '</div>';
      else if (st.remain > 0 && st.distinct) h += '<div class="rc-note pl">残額 ' + H.kanji(st.remain) + ' は未使用のまま返納されます</div>';
      h += '<div class="rc-foot pl">金額は概数・遊びです。実際の予算執行ではありません。</div>';
      h += stampHTML(secret);

      var paper = H.$('#rc-paper'), scroller = H.$('#rc-scroll'), actions = H.$('#rc-actions');
      paper.innerHTML = h;
      paper.classList.remove('printing', 'done');
      actions.classList.remove('on');
      H.$('#rc-extras').innerHTML = '';
      scroller.scrollTop = 0;

      var dlg = H.$('#dlg-receipt');
      if (!dlg.open) dlg.showModal();
      dlg.classList.remove('closing');

      var lines = H.$$('.pl', paper), stamp = H.$('.rc-stamp', paper);
      lines.forEach(function (l) { l.classList.remove('on'); });
      stamp.classList.remove('show');

      function finish() {
        if (my !== run) return;
        paper.classList.remove('printing'); paper.classList.add('done');
        stamp.classList.add('show');
        if (!H.reduced()) {
          paper.classList.remove('thud'); void paper.offsetWidth; paper.classList.add('thud');
          H.fx.shake(0.5);
        }
        setTimeout(function () {
          if (my !== run) return;
          actions.classList.add('on');
          if (ctx.onDone) ctx.onDone();
        }, H.reduced() ? 0 : 380);
      }

      if (H.reduced()) {
        lines.forEach(function (l) { l.classList.add('on'); });
        finish(); return;
      }
      paper.classList.add('printing');
      var per = Math.max(22, Math.min(170, 1900 / lines.length)), i = 0;
      (function next() {
        if (my !== run) return;
        if (i >= lines.length) { setTimeout(finish, 220); return; }
        var l = lines[i++]; l.classList.add('on');
        scroller.scrollTop = scroller.scrollHeight;
        setTimeout(next, l.classList.contains('rc-line') ? per : Math.min(per * 1.6, 220));
      })();
    }
  };
})();
