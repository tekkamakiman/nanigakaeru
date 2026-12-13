/* 演出：決裁印・画面の微振動・配る爆発・カウントアップ */
(function () {
  var H = window.HAS;
  var fx = H.fx = {};

  fx.countUp = function (el, from, to, dur, fmt) {
    fmt = fmt || H.num;
    if (H.reduced() || from === to) { el.textContent = fmt(to); return; }
    var t0 = performance.now();
    (function step(t) {
      var p = Math.min(1, (t - t0) / dur), e = p >= 1 ? 1 : 1 - Math.pow(2, -10 * p);
      el.textContent = fmt(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  };

  /* 決裁印：ドンと落ちて、画面が微振動する */
  var stampTimer = 0;
  fx.stamp = function (text, strength) {
    var el = document.getElementById('stamp');
    el.className = 'stamp';
    el.innerHTML = '<span>' + H.esc(text) + '</span>';
    el.classList.add(text.length >= 4 ? 'sq' : 'rd');
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(stampTimer);
    stampTimer = setTimeout(function () { el.classList.remove('show'); el.classList.add('out'); }, H.reduced() ? 900 : 1150);
    fx.shake(strength || 1);
    if (navigator.vibrate && !H.reduced()) { try { navigator.vibrate(strength > 1.5 ? [30, 40, 30] : 25); } catch (e) {} }
  };

  fx.shake = function (strength) {
    if (H.reduced()) return;
    var sh = document.getElementById('shell');
    sh.style.setProperty('--amp', (2 + 2.5 * Math.min(2, strength)) + 'px');
    sh.classList.remove('shake'); void sh.offsetWidth; sh.classList.add('shake');
  };

  /* 配る：商品の写真チップ（写真がなければ緑の円）が弾け、大きな数字が跳ねる */
  fx.burst = function (originEl, count) {
    if (H.reduced() || !originEl.animate) return;
    var r = originEl.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var layer = document.getElementById('fx-layer');
    var card = originEl.closest ? originEl.closest('.card') : null, pic = card && card.querySelector('.ph img');
    var src = pic && pic.complete && pic.naturalWidth ? pic.currentSrc || pic.src : '';
    for (var i = 0; i < count; i++) {
      var s = document.createElement('span');
      s.className = 'particle';
      if (src) { s.style.backgroundImage = 'url("' + src + '")'; } else { s.classList.add('plain'); }
      s.style.left = cx + 'px'; s.style.top = cy + 'px';
      layer.appendChild(s);
      var a = Math.random() * Math.PI * 2, dist = 70 + Math.random() * 150;
      var dx = Math.cos(a) * dist, dy = Math.sin(a) * dist - 40, rot = (Math.random() - .5) * 540;
      var anim = s.animate([
        { transform: 'translate(-50%,-50%) scale(.3) rotate(0deg)', opacity: 1 },
        { transform: 'translate(calc(-50% + ' + dx * .75 + 'px),calc(-50% + ' + dy * .75 + 'px)) scale(1.25) rotate(' + rot * .6 + 'deg)', opacity: 1, offset: .55 },
        { transform: 'translate(calc(-50% + ' + dx + 'px),calc(-50% + ' + (dy + 60) + 'px)) scale(.8) rotate(' + rot + 'deg)', opacity: 0 }
      ], { duration: 750 + Math.random() * 450, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'forwards' });
      anim.onfinish = (function (n) { return function () { n.remove(); }; })(s);
    }
  };

  fx.floatText = function (originEl, text, cls) {
    var layer = document.getElementById('fx-layer');
    var r = originEl.getBoundingClientRect();
    var s = document.createElement('span');
    s.className = 'float-num' + (cls ? ' ' + cls : ''); s.textContent = text;
    s.style.left = (r.left + r.width / 2) + 'px'; s.style.top = (r.top) + 'px';
    layer.appendChild(s);
    if (!s.animate || H.reduced()) { setTimeout(function () { s.remove(); }, 900); return; }
    var a = s.animate([
      { transform: 'translate(-50%,0) scale(.5)', opacity: 0 },
      { transform: 'translate(-50%,-26px) scale(1.18)', opacity: 1, offset: .25 },
      { transform: 'translate(-50%,-60px) scale(1)', opacity: 0 }
    ], { duration: 1100, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'forwards' });
    a.onfinish = function () { s.remove(); };
  };

  /* 要素に一瞬クラスを付ける（弾み・拒否の揺れ） */
  fx.flash = function (el, cls, ms) {
    el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
    setTimeout(function () { el.classList.remove(cls); }, ms || 400);
  };
})();
