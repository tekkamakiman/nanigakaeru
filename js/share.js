/* シェア画像：Canvas で称号つき要約カード(PNG)を生成。黒塗り主人公では黒塗り仕様。 */
(function () {
  var H = window.HAS, C = window.APP_CONFIG;
  var W = 1200, HT = 630;
  var SANS = '"Noto Sans JP","Hiragino Sans","Hiragino Kaku Gothic ProN","Yu Gothic UI","Meiryo",sans-serif';
  var MONO = 'ui-monospace,"SF Mono","Cascadia Mono","Noto Sans Mono",Menlo,Consolas,monospace';
  var INK = '#14202b', INK2 = '#4a5a67', RULE = '#b9c6cc', PAPER = '#f3f5f2', RED = '#c9301e', BLUE = '#1b4b82';
  var run = 0, lastBlob = null, lastName = '';

  function font(px, w, fam) { return (w || 700) + ' ' + px + 'px ' + (fam || SANS); }
  function fit(ctx, text, maxW, px, w, min, fam) {
    var s = px; ctx.font = font(s, w, fam);
    while (ctx.measureText(text).width > maxW && s > (min || 14)) { s -= 2; ctx.font = font(s, w, fam); }
    return s;
  }
  function ellipsis(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    while (text.length > 1 && ctx.measureText(text + '…').width > maxW) text = text.slice(0, -1);
    return text + '…';
  }
  function wrap(ctx, text, maxW, maxLines) {
    var lines = [], cur = '';
    for (var i = 0; i < text.length; i++) {
      var t = cur + text[i];
      if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = text[i]; } else cur = t;
    }
    if (cur) lines.push(cur);
    if (lines.length > maxLines) { lines = lines.slice(0, maxLines); lines[maxLines - 1] = ellipsis(ctx, lines[maxLines - 1] + '…', maxW); }
    return lines;
  }

  function seal(ctx, cx, cy, r, text, scale, alpha) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.21); ctx.scale(scale, scale); ctx.globalAlpha = alpha;
    ctx.strokeStyle = RED; ctx.fillStyle = RED; ctx.lineWidth = Math.max(4, r * .085);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, r - r * .14, 0, Math.PI * 2); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var px = Math.round(r * (text.length >= 3 ? .44 : .64)); ctx.font = font(px, 900);
    ctx.fillText(text, 0, 2);
    ctx.restore();
  }

  /* 土台（印鑑以外）を描く */
  function drawBase(cv, d) {
    var ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, W, HT);
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, HT);
    ctx.strokeStyle = 'rgba(20,32,43,.06)'; ctx.lineWidth = 1;
    for (var x = 0; x <= W; x += 24) { ctx.beginPath(); ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, HT); ctx.stroke(); }
    for (var y = 0; y <= HT; y += 24) { ctx.beginPath(); ctx.moveTo(0, y + .5); ctx.lineTo(W, y + .5); ctx.stroke(); }
    ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.strokeRect(22, 22, W - 44, HT - 44);
    ctx.lineWidth = 1.5; ctx.strokeRect(32, 32, W - 64, HT - 64);
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';

    // 見出し行
    ctx.fillStyle = INK; ctx.font = font(26, 800); ctx.fillText(C.SITE_NAME, 58, 78);
    ctx.fillStyle = INK2; ctx.font = font(20, 500, MONO); ctx.textAlign = 'right';
    ctx.fillText(d.when, W - 58, 78); ctx.textAlign = 'left';
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(58, 96); ctx.lineTo(W - 58, 96); ctx.stroke();

    // 左：主人公・結果・称号
    var LW = 530;
    ctx.fillStyle = INK; fit(ctx, d.hero.name, LW, 38, 800, 22); ctx.fillText(d.hero.name, 58, 148);
    ctx.fillStyle = INK2; ctx.font = font(22, 500, MONO); ctx.fillText('予算 ' + H.kanji(d.hero.budget), 58, 182);
    if (d.exact) { ctx.fillStyle = BLUE; ctx.font = font(34, 800, MONO); ctx.fillText('ぴったり使い切り ' + H.time(d.timeMs), 58, 238); }
    else { ctx.fillStyle = INK; ctx.font = font(26, 700); ctx.fillText('執行 ' + H.kanji(d.st.spent), 58, 236); }

    ctx.strokeStyle = RULE; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(58, 266); ctx.lineTo(58 + LW, 266); ctx.stroke();
    ctx.fillStyle = INK2; ctx.font = font(20, 600); ctx.fillText('称号', 58, 300);
    ctx.fillStyle = INK; fit(ctx, d.title.title, LW, 66, 900, 30); ctx.fillText(d.title.title, 58, 366);
    ctx.fillStyle = INK2; fit(ctx, d.title.sub, LW, 22, 500, 14); ctx.fillText(d.title.sub, 58, 404);

    // 右：大きな買い物
    var RX = 650, RW = W - 58 - RX;
    ctx.fillStyle = INK; ctx.font = font(24, 800); ctx.fillText(d.hero.secret ? '支出明細' : '大きな買い物', RX, 148);
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(RX, 162); ctx.lineTo(RX + RW, 162); ctx.stroke();
    var rows = d.st.lines.slice(0, 5);
    if (!rows.length) { ctx.fillStyle = INK2; ctx.font = font(24, 500); ctx.fillText('（買い物なし）', RX, 210); }
    rows.forEach(function (l, i) {
      var y = 208 + i * 58;
      ctx.fillStyle = INK2; ctx.font = font(22, 800, MONO); ctx.fillText(String(i + 1), RX, y);
      if (d.hero.secret) {
        ctx.fillStyle = '#0b1218';
        var w1 = 180 + Math.floor(H.hash(i + 1) * 150), w2 = 90 + Math.floor(H.hash(i + 77) * 40);
        ctx.fillRect(RX + 36, y - 22, w1, 28); ctx.fillRect(RX + RW - w2, y - 22, w2, 28);
      } else {
        ctx.fillStyle = INK; var nm = l.item.name + ' ×' + H.num(l.qty);
        ctx.font = font(24, 600); ctx.fillText(ellipsis(ctx, nm, RW - 36 - 190), RX + 36, y);
        ctx.textAlign = 'right'; ctx.fillStyle = INK; ctx.font = font(23, 800, MONO);
        ctx.fillText(H.short(l.amt), RX + RW, y); ctx.textAlign = 'left';
      }
      ctx.strokeStyle = RULE; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(RX, y + 16); ctx.lineTo(RX + RW, y + 16); ctx.stroke();
    });
    if (d.hero.secret) { ctx.fillStyle = INK; ctx.font = font(22, 800); ctx.fillText('使途は公開されていません', RX, 208 + Math.max(rows.length, 1) * 58 + 8); }

    // 下：ニュース見出し風
    ctx.fillStyle = INK; ctx.fillRect(58, 450, W - 116, 96);
    ctx.fillStyle = '#fff';
    var hw = W - 116 - 44, hs = fit(ctx, d.headline, hw, 32, 800, 26);
    if (ctx.measureText(d.headline).width <= hw) ctx.fillText(d.headline, 80, 510);
    else {
      ctx.font = font(28, 800);
      var hl = wrap(ctx, d.headline, hw, 2);
      ctx.fillText(hl[0], 80, 490); if (hl[1]) ctx.fillText(hl[1], 80, 530);
    }

    ctx.fillStyle = INK2; ctx.font = font(16, 500); ctx.fillText('金額は概数・遊びです。実際の予算執行ではありません。', 58, 582);
    ctx.textAlign = 'right'; ctx.fillText((location.host || C.SITE_NAME), W - 58, 582); ctx.textAlign = 'left';
  }

  function drawFrame(cv, base, d, k) { // k: 0..1 印の落下
    var ctx = cv.getContext('2d');
    ctx.drawImage(base, 0, 0);
    if (k <= 0) return;
    var e = k < .6 ? 3 - (3 - .92) * (k / .6) : (k < .8 ? .92 + .13 * ((k - .6) / .2) : 1.05 - .05 * ((k - .8) / .2));
    seal(ctx, 528, 224, 58, d.hero.secret ? '非公開' : (d.exact ? '完遂' : '執行'), e, Math.min(1, k / .4));
  }

  function build(ctx) {
    var tt = H.titleFor(ctx), st = tt.stats;
    return {
      hero: ctx.hero, st: st, title: tt, exact: ctx.kind === 'finish', timeMs: ctx.timeMs || 0,
      headline: H.headlineFor(ctx, st), when: new Date().toLocaleDateString('ja-JP')
    };
  }

  H.share = {
    open: function (ctx) {
      var my = ++run;
      var dlg = H.$('#dlg-share'), stage = H.$('#share-stage'), cv = H.$('#share-canvas');
      var dl = H.$('#share-dl'), sh = H.$('#share-native'), msg = H.$('#share-msg');
      var d = build(ctx);
      cv.width = W; cv.height = HT;
      dl.disabled = true; sh.hidden = true; msg.textContent = '発行中…';
      stage.classList.remove('issue', 'ready');
      if (!dlg.open) dlg.showModal();
      dlg.classList.remove('closing');

      (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(function () {
        if (my !== run) return;
        var base = document.createElement('canvas'); base.width = W; base.height = HT;
        drawBase(base, d);

        // 書き出し用（印鑑つきの完成形）
        var out = document.createElement('canvas'); out.width = W; out.height = HT;
        drawFrame(out, base, d, 1);
        out.toBlob(function (blob) {
          if (my !== run || !blob) return;
          lastBlob = blob; lastName = C.SITE_NAME.replace(/[\\/:*?"<>|\s]/g, '') + '-' + ctx.hero.id + '-' + Date.now() + '.png';
          dl.disabled = false;
          var file = null;
          try { file = new File([blob], lastName, { type: 'image/png' }); } catch (e) {}
          if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
            sh.hidden = false;
            sh.onclick = function () { navigator.share({ files: [file], title: C.SITE_NAME, text: d.headline }).catch(function () {}); };
          }
          msg.textContent = d.title.title + '：' + d.headline;
        }, 'image/png');

        // プレビュー：用紙が吐き出され、最後に印が落ちる
        if (H.reduced()) { drawFrame(cv, base, d, 1); stage.classList.add('ready'); return; }
        drawFrame(cv, base, d, 0);
        void stage.offsetWidth; stage.classList.add('issue');
        setTimeout(function () {
          if (my !== run) return;
          var t0 = performance.now(), D = 460;
          (function step(t) {
            if (my !== run) return;
            var k = Math.min(1, (t - t0) / D); drawFrame(cv, base, d, k);
            if (k === 1) { stage.classList.add('ready'); H.fx.shake(0.4); } else requestAnimationFrame(step);
          })(t0);
        }, 760);
      });
    },
    download: function () {
      if (!lastBlob) return;
      var a = document.createElement('a'); a.href = URL.createObjectURL(lastBlob); a.download = lastName;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    },
    cancel: function () { run++; }
  };
})();
