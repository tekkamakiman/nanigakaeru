/* 集計・称号・ニュース見出し風コピー。政党・政策・個人を貶す語は使わない（中立ルール）。 */
(function () {
  var H = window.HAS;

  /* ctx: { hero, session, itemsById, exact, timeMs } → 集計 */
  H.stats = function (ctx) {
    var s = ctx.session, hero = ctx.hero, byId = ctx.itemsById;
    var lines = [], qtyTotal = 0, projCount = 0;
    Object.keys(s.cart).forEach(function (id) {
      var it = byId[id], q = s.cart[id];
      if (!it || q <= 0) return;
      lines.push({ item: it, qty: q, amt: it.price * q });
      qtyTotal += q; if (it.cat === 'proj') projCount++;
    });
    lines.sort(function (a, b) { return b.amt - a.amt; });
    var last = s.lastId ? byId[s.lastId] : null;
    return {
      lines: lines, distinct: lines.length, qtyTotal: qtyTotal, projCount: projCount,
      spent: s.spent, remain: hero.budget - s.spent,
      ratio: hero.budget ? s.spent / hero.budget : 0,
      exact: !!ctx.exact, timeMs: ctx.timeMs || 0, distUsed: !!s.distUsed,
      lastIsTweak: !!(last && last.cat === 'tweak'), top: lines[0] || null
    };
  };

  H.titleFor = function (ctx) {
    var st = H.stats(ctx), hero = ctx.hero, t, sub;
    var pct = (st.ratio * 100).toFixed(st.ratio < 0.1 ? 1 : 0) + '%';
    if (!st.distinct) { t = '見送りの達人'; sub = 'まだ1円も執行していません'; }
    else if (hero.secret) {
      if (st.exact) { t = '非公開案件の完全執行官'; sub = '全額を執行しました。使途は公開されていません'; }
      else if (st.ratio >= 0.5) { t = '非公開案件の担当者'; sub = '予算の' + pct + 'を執行しました'; }
      else { t = '非公開案件の見習い'; sub = '予算の' + pct + 'を執行しました'; }
    }
    else if (st.exact) {
      if (st.timeMs < 20000) { t = '電光石火の執行官'; sub = H.time(st.timeMs) + ' で1円残さず使い切り'; }
      else if (st.lastIsTweak) { t = '1円まで見届けた人'; sub = '最後は端数調整でぴったり'; }
      else if (st.distUsed) { t = '全員に配り切った人'; sub = '配布と買い物で、残額ぴったりゼロ'; }
      else if (st.distinct === 1) { t = '一点集中の職人'; sub = '1種類だけで使い切りました'; }
      else if (st.timeMs < 60000) { t = '手際のいい決裁者'; sub = H.time(st.timeMs) + ' でぴったり使い切り'; }
      else { t = 'ぴったり使い切り名人'; sub = H.time(st.timeMs) + ' で残額ゼロ'; }
    }
    else if (st.ratio >= 0.99) { t = 'ほぼ使い切った人'; sub = '予算の' + pct + 'を執行'; }
    else if (st.distUsed) { t = '全員に配る係'; sub = '予算の' + pct + 'を執行'; }
    else if (st.top && st.top.amt >= st.spent * 0.5 && st.distinct <= 3) { t = '一点豪華主義'; sub = '予算の' + pct + 'を執行'; }
    else if (st.projCount >= 1 && st.top && st.top.item.cat === 'proj') { t = '大型案件の発注者'; sub = '予算の' + pct + 'を執行'; }
    else if (st.distinct >= 20) { t = '幅広く買い揃えた人'; sub = st.distinct + '品目を購入'; }
    else if (st.qtyTotal > 1000 && st.spent / st.qtyTotal < 1000) { t = '小口を積み上げる人'; sub = H.num(st.qtyTotal) + '点を購入'; }
    else if (st.ratio < 0.5) { t = '慎重な出納係'; sub = '予算の' + pct + 'を執行、残りは返納'; }
    else { t = '堅実な執行担当'; sub = '予算の' + pct + 'を執行'; }
    return { title: t, sub: sub, stats: st };
  };

  /* ニュース見出し風。同じ内容なら同じ見出しになるよう、金額で種を決める */
  H.headlineFor = function (ctx, st) {
    var hero = ctx.hero, n = hero.short || hero.name, k = H.kanji(st.spent);
    if (!st.distinct) return '【速報】' + n + '、予算を1円も使わず';
    if (hero.secret) return '【速報】' + n + '、総額' + k + ' 使途は公開されていません';
    var top = st.top, u = top.item.unit, q = H.num(top.qty);
    var picks = [
      '【速報】' + n + '、' + top.item.name + 'を' + q + u + '購入',
      n + 'の予算で「' + top.item.name + '」' + q + u + '分が実現',
      k + 'を執行 最大の買い物は' + top.item.name
    ];
    if (st.exact) picks = [
      '【速報】' + n + '、' + k + 'を1円も残さず使い切る',
      n + '、' + (st.timeMs ? H.time(st.timeMs) + 'で' : '') + '予算ぴったり執行 決め手は' + top.item.name
    ];
    return picks[Math.floor(H.hash(st.spent % 9973) * picks.length) % picks.length];
  };
})();
