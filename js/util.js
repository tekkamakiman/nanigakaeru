/* 共通ユーティリティ：金額表記・保存・DOM */
(function () {
  var H = window.HAS = window.HAS || {};
  var C = window.APP_CONFIG;

  H.yen = function (n) { return '¥' + Math.round(n).toLocaleString('ja-JP'); };
  H.num = function (n) { return Math.round(n).toLocaleString('ja-JP'); };

  /* 122,309,200,000,000 → 122兆3,092億円 */
  H.kanji = function (n) {
    n = Math.round(n);
    if (n <= 0) return '0円';
    var cho = Math.floor(n / 1e12), oku = Math.floor((n % 1e12) / 1e8),
        man = Math.floor((n % 1e8) / 1e4), rest = n % 1e4, s = '';
    if (cho) s += cho.toLocaleString('ja-JP') + '兆';
    if (oku) s += oku.toLocaleString('ja-JP') + '億';
    if (man) s += man.toLocaleString('ja-JP') + '万';
    if (rest) s += rest.toLocaleString('ja-JP');
    return s + '円';
  };

  /* 短い表記：122.3兆円 / 344億円 / 5.8億円 / 480円 */
  H.short = function (n) {
    n = Math.round(n);
    function t(v, d) { return String(parseFloat(v.toFixed(d))).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
    if (n >= 1e12) return t(n / 1e12, n >= 1e14 ? 0 : 2) + '兆円';
    if (n >= 1e8) return t(n / 1e8, n >= 1e10 ? 0 : 2) + '億円';
    if (n >= 1e4) return t(n / 1e4, n >= 1e6 ? 0 : 1) + '万円';
    return H.num(n) + '円';
  };

  H.esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  /* 0:00.0 / 1:23:45.6 */
  H.time = function (ms) {
    var t = Math.max(0, ms) / 1000, h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
    var ss = s.toFixed(1).padStart(4, '0');
    return h ? h + ':' + String(m).padStart(2, '0') + ':' + ss : m + ':' + ss;
  };

  /* localStorage（使えない環境でも落ちない） */
  var mem = {};
  H.store = {
    get: function (k, d) {
      try { var v = localStorage.getItem(C.STORAGE_PREFIX + k); return v == null ? d : JSON.parse(v); }
      catch (e) { return k in mem ? mem[k] : d; }
    },
    set: function (k, v) {
      mem[k] = v;
      try { localStorage.setItem(C.STORAGE_PREFIX + k, JSON.stringify(v)); } catch (e) { /* 保存できなくても続行 */ }
    }
  };

  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  H.reduced = function () { return mq.matches; };

  H.$ = function (s, r) { return (r || document).querySelector(s); };
  H.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  H.sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  /* 週の開始（月曜 00:00 UTC）。サーバー側の date_trunc('week', now() at time zone 'utc') と同じ */
  H.weekStart = function () {
    var d = new Date(), day = (d.getUTCDay() + 6) % 7;
    d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day));
    return d.toISOString().slice(0, 10);
  };

  /* 丸暗記しやすい擬似乱数（黒塗りバーの長さ用） */
  H.hash = function (n) { var x = Math.sin(n * 9301 + 49297) * 233280; return x - Math.floor(x); };
})();
