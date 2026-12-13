/* ドラム式カウンター：桁ごとのストリップが物理的に回る。transform のみ更新。 */
(function () {
  var H = window.HAS;
  var RH = 1.2; // ドラム1コマの高さ(em)

  function Odometer(root) {
    this.root = root; this.digits = 0; this.slots = []; this.commas = [];
    this.value = 0; this.target = 0; this.raf = 0; this.onFrame = null;
  }

  Odometer.prototype.setDigits = function (n) {
    if (n === this.digits) return;
    this.digits = n; this.slots = []; this.commas = [];
    var frag = document.createDocumentFragment();
    var yen = document.createElement('span'); yen.className = 'odo-yen'; yen.textContent = '¥'; frag.appendChild(yen);
    for (var k = n - 1; k >= 0; k--) {
      var dg = document.createElement('span'); dg.className = 'dg';
      var strip = document.createElement('span'); strip.className = 'strip';
      var h = '';
      for (var d = 0; d <= 10; d++) h += '<i>' + (d % 10) + '</i>';
      strip.innerHTML = h; dg.appendChild(strip);
      frag.appendChild(dg);
      this.slots[k] = { dg: dg, strip: strip, pos: -1, off: null, spin: false };
      if (k % 3 === 0 && k > 0) {
        var c = document.createElement('span'); c.className = 'cm'; c.textContent = ',';
        frag.appendChild(c); this.commas[k] = c;
      }
    }
    this.root.textContent = ''; this.root.appendChild(frag);
    this.root.style.setProperty('--emw', (n * 0.74 + Math.floor((n - 1) / 3) * 0.35 + 1.0).toFixed(2));
    this.render(this.value, 0, true);
  };

  /* 値 v を各桁に反映。dv は直前フレームからの変化量（高速回転の判定用） */
  Odometer.prototype.render = function (v, dv, settled) {
    v = Math.max(0, v);
    for (var k = 0; k < this.digits; k++) {
      var s = this.slots[k], p = Math.pow(10, k);
      var hi = Math.floor(v / p), d = hi % 10;
      var frac = k === 0 ? 0 : (v % p) / p;
      var carry = !settled && frac > 0.9 ? (frac - 0.9) * 10 : 0;     // 回っている間だけ、下の桁の繰り上がりに合わせて滑らかに回す（止まったら桁をそろえる）
      var pos = d + carry;
      var off = !(hi > 0 || k === 0);
      var spin = Math.abs(dv) / p > 0.6;
      var q = Math.round(pos * 200) / 200;
      if (q !== s.pos) { s.pos = q; s.strip.style.transform = 'translate3d(0,' + (-q * RH).toFixed(3) + 'em,0)'; }
      if (off !== s.off) { s.off = off; s.dg.classList.toggle('off', off); if (this.commas[k]) this.commas[k].classList.toggle('off', off); }
      if (spin !== s.spin) { s.spin = spin; s.dg.classList.toggle('spin', spin); }
    }
  };

  Odometer.prototype.set = function (target, opt) {
    opt = opt || {};
    var self = this;
    cancelAnimationFrame(this.raf);
    this.target = target;
    if (opt.instant || H.reduced() || target === this.value) {
      var dv0 = target - this.value; this.value = target; this.render(target, 0, true);
      if (this.onFrame) this.onFrame(target, 0); this.root.dataset.settled = '1';
      return;
    }
    var from = this.value, delta = target - from;
    var dur = Math.min(1250, 520 + Math.log10(Math.abs(delta) + 1) * 55);
    var t0 = performance.now(), last = from;
    this.root.dataset.settled = '0';
    (function step(t) {
      var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 4);
      var v = p >= 1 ? target : from + delta * e;
      self.value = v; self.render(v, v - last); last = v;
      if (self.onFrame) self.onFrame(v, v - last);
      if (p < 1) self.raf = requestAnimationFrame(step);
      else { self.root.dataset.settled = '1'; self.render(target, 0, true); }
    })(t0);
  };

  H.Odometer = Odometer;
})();
