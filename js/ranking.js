/* 週間ランキング（Supabase REST）。接続情報が空ならローカルモード＝何も取得・表示しない。 */
(function () {
  var H = window.HAS, C = window.APP_CONFIG;
  var R = H.ranking = {};

  R.enabled = function () { return !!(C.SUPABASE_URL && C.SUPABASE_ANON_KEY); };

  function req(path, opt) {
    var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, 8000);
    opt = opt || {};
    opt.signal = ctl.signal;
    opt.headers = Object.assign({ apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + C.SUPABASE_ANON_KEY }, opt.headers || {});
    return fetch(C.SUPABASE_URL.replace(/\/$/, '') + '/rest/v1/' + path, opt).then(function (r) {
      clearTimeout(t);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.status === 201 || r.status === 204 ? null : r.json();
    }, function (e) { clearTimeout(t); throw e; });
  }

  /* 今週・主人公別の上位。同じニックネームは最速の1件だけ数える */
  R.top = function (heroId) {
    var q = C.RANKING_TABLE + '?select=nickname,time_ms,created_at&hero_key=eq.' + encodeURIComponent(heroId) +
      '&week_start=eq.' + H.weekStart() + '&order=time_ms.asc,created_at.asc&limit=60';
    return req(q).then(function (rows) {
      var seen = {}, out = [];
      rows.forEach(function (r) { if (!seen[r.nickname] && out.length < C.RANKING_LIMIT) { seen[r.nickname] = 1; out.push(r); } });
      return out;
    });
  };

  R.submit = function (o) {
    return req(C.RANKING_TABLE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ hero_key: o.heroId, nickname: o.nickname, time_ms: Math.round(o.timeMs), ops: o.ops })
    });
  };
})();
