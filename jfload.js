// 侍の写真の見本用の写し（元：アプリ開発\app\js\jfload.js・2026-12-13 写す）。違いは1つだけ：step(今, 全部, 字, true) で数を「45%」の形で出せる（切り抜きの進み具合）。
// 全アプリ共通の「読み込み中」（JF.load）の写し。正はリンク集 common/appbar.js の「台帳19」の所。直す時は両方そろえる（2026-10-13 色々・2版：CSS を読んだ時点で入れる／呼び出しごとの字）
(function () {
  window.JF = window.JF || {};
  function esc1(x) { return String(x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  // ---- 10/13 台帳19 読み込み中の共通の部品（運営「読み込みしていることがパッとわかるUI…ロードの進捗がわかったら、なおいい…統一してほしい」）----
  //   全アプリ同じ見た目（シフトは同じ CSS と小さな JS を写す）。0.3秒より早く終わる時は出さない（チラつかない）。動きを減らす設定の端末は流さない。
  //   JF.load.start(字) → { step(今, 全部, 字?), done() }   画面の上の細い棒＋上の真ん中の小さな札「読み込み中…」。進み具合が分かる時は棒が伸び「3/10」
  //   JF.load.img(img, もう一度?)   写真が届くまで薄く光る。読めなかったら「読み込めませんでした（押してもう一度）」
  //   class="jf-sk"（data-jfsk="写真を読み込み中"）  箱に付けるだけで、薄く光って字が出る（写真の場所取り）
  //   JF.load.btn(ボタン, '送っています…') → 戻す関数   押した瞬間に字を変えて二度押しを止める（ボタンは待たずにすぐ変える）
  var LDC = false, LD = { t: null, on: false, cur: 0, tot: 0, lab: '', pct: false }, LDE = null, LDS = [];
  function ldTop() { var x = LDS[LDS.length - 1]; if (x) { LD.lab = x.lab; LD.cur = x.cur; LD.tot = x.tot; LD.pct = !!x.pct; } else { LD.tot = 0; } }
  function ldCss() {
    if (LDC) return; LDC = true; var st = document.createElement('style');
    st.textContent = '#jfLoad{position:fixed;left:0;right:0;top:0;z-index:2147483200;pointer-events:none}' +
      '#jfLoad[hidden]{display:none}' +
      'body:has(#notif-bar) #jfLoad .jfl-t{display:none}' +   /* 10/26 シフトの上の帯（#notif-bar）が出ている間は「読み込み中…」の札を出さない（帯の文とボタンに重なっていた）。いちばん上の細い棒は残す。リンク集 appbar.js の #jfFail・#jfObFail の時と同じ */
      '#jfLoad .jfl-b{height:3px;background:rgba(138,180,248,.18);overflow:hidden}' +
      '#jfLoad .jfl-b i{display:block;height:100%;width:35%;background:#8AB4F8;border-radius:0 2px 2px 0;animation:jflrun 1.1s ease-in-out infinite}' +
      '#jfLoad.det .jfl-b i{animation:none;transition:width .2s}' +
      '#jfLoad .jfl-t{display:flex;align-items:center;gap:8px;width:max-content;max-width:calc(100% - 32px);margin:calc(env(safe-area-inset-top,0px) + 8px) auto 0;padding:6px 14px;border-radius:999px;background:#1B232D;border:1px solid #35506C;color:#ECEFF3;font:700 13px/1.4 system-ui,-apple-system,"Hiragino Sans","Noto Sans JP",sans-serif;white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,.35)}' +
      '#jfLoad .jfl-t b{font-variant-numeric:tabular-nums;color:#9CC4E8}' +
      '.jf-spin{display:inline-block;flex:none;width:14px;height:14px;border-radius:50%;border:2px solid rgba(156,196,232,.35);border-top-color:#9CC4E8;animation:jflspin .8s linear infinite;vertical-align:-2px}' +
      '.jf-sk{position:relative;overflow:hidden;background:#222B36!important;min-height:48px;border-radius:10px}' +
      '.jf-sk::after{content:attr(data-jfsk);position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:4px;text-align:center;font:700 12px/1.4 system-ui,sans-serif;color:#A3AEB9;background:linear-gradient(100deg,transparent 30%,rgba(255,255,255,.08) 50%,transparent 70%);background-size:220% 100%;animation:jflsk 1.3s linear infinite}' +
      '.jf-sk:not([data-jfsk])::after{content:"読み込み中"}' +
      'img.jf-ski{background:linear-gradient(100deg,#222B36 30%,#2C3744 50%,#222B36 70%);background-size:220% 100%;animation:jflsk 1.3s linear infinite}' +
      '.jf-skng{display:flex;align-items:center;justify-content:center;width:100%;min-height:48px;padding:6px 10px;border-radius:10px;border:1px dashed #6A3A3A;background:#2A1C1C;color:#F3C0C0;font:700 13px/1.4 system-ui,sans-serif;cursor:pointer;text-align:center}' +
      'button[aria-busy="true"]{cursor:progress}' +
      '@keyframes jflrun{0%{transform:translateX(-100%)}100%{transform:translateX(300%)}}@keyframes jflspin{to{transform:rotate(360deg)}}@keyframes jflsk{0%{background-position:120% 0}100%{background-position:-120% 0}}' +
      '@media (prefers-reduced-motion:reduce){#jfLoad .jfl-b i{animation:none;width:100%;opacity:.6}.jf-spin{animation:none}.jf-sk::after,img.jf-ski{animation:none}}';
    document.head.appendChild(st);
  }
  function ldDraw() {
    ldCss();
    if (!LDE) { LDE = document.createElement('div'); LDE.id = 'jfLoad'; LDE.setAttribute('role', 'status'); LDE.setAttribute('aria-live', 'polite'); LDE.innerHTML = '<div class="jfl-b"><i></i></div><div class="jfl-t"><span class="jf-spin" aria-hidden="true"></span><span class="jfl-l"></span><b></b></div>'; LDE.hidden = true; (document.body || document.documentElement).appendChild(LDE); }
    var wasOn = !LDE.hidden; LDE.hidden = !LD.on;
    if (LD.on) {
      var det = LD.tot > 0; LDE.classList.toggle('det', det);
      LDE.querySelector('.jfl-b i').style.width = det ? Math.max(4, Math.min(100, LD.cur / LD.tot * 100)) + '%' : '';
      LDE.querySelector('.jfl-l').textContent = LD.lab || '読み込み中…';
      LDE.querySelector('.jfl-t b').textContent = det ? (LD.pct ? Math.round(LD.cur / LD.tot * 100) + '%' : LD.cur + '/' + LD.tot) : '';
    }
    // 10/26 札が出た・消えた時は、知らせ（#toast）を札の下へ並べ直す（シフトだけ。ui.js の App.ui.placeFloats）
    if (wasOn !== LD.on) { try { if (window.App && App.ui && App.ui.placeFloats) App.ui.placeFloats(); } catch (e) {} }
  }
  var JFLOAD = {
    // 呼び出しごとに字と進み具合を持つ（積み上げ）。出すのは一番新しい物。done で外したら、残っている一番新しい物に戻す（10/13 色々2 の指摘②）
    start: function (label) {
      var me = { lab: label || '読み込み中…', cur: 0, tot: 0 }; LDS.push(me); ldTop();
      if (!LD.on && !LD.t) LD.t = setTimeout(function () { LD.t = null; if (LDS.length) { LD.on = true; ldDraw(); } }, 300);   // 0.3秒より早く終われば出さない
      else if (LD.on) ldDraw();
      var fin = false;
      return {
        step: function (cur, tot, lab, pct) { if (fin) return; me.cur = Math.max(0, +cur || 0); me.tot = Math.max(0, +tot || 0); if (lab) me.lab = lab; me.pct = !!pct; ldTop(); if (LD.on) ldDraw(); },
        done: function () {
          if (fin) return; fin = true; var i = LDS.indexOf(me); if (i >= 0) LDS.splice(i, 1); ldTop();
          if (!LDS.length) { if (LD.t) { clearTimeout(LD.t); LD.t = null; } LD.on = false; }
          if (LDE) ldDraw();
        }
      };
    },
    // 約束（Promise）を渡すと、終わるまで出す。返すのは同じ約束
    wrap: function (pr, label) { var t = JFLOAD.start(label); return Promise.resolve(pr).then(function (v) { t.done(); return v; }, function (e) { t.done(); throw e; }); },
    img: function (img, retry) {
      if (!img || img.tagName !== 'IMG') return; ldCss();
      if (img.complete && img.naturalWidth) return;
      img.classList.add('jf-ski'); img.setAttribute('aria-busy', 'true');
      var ok = function () { img.classList.remove('jf-ski'); img.removeAttribute('aria-busy'); };
      img.addEventListener('load', ok, { once: true });
      img.addEventListener('error', function () {
        ok(); var src = img.getAttribute('src') || ''; if (!src) return;
        var b = document.createElement('button'); b.type = 'button'; b.className = 'jf-skng'; b.textContent = '読み込めませんでした（押してもう一度）';
        img.style.display = 'none'; img.insertAdjacentElement('afterend', b);
        b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); b.remove(); img.style.display = ''; if (typeof retry === 'function') { retry(img); return; } JFLOAD.img(img, retry); img.src = /^(data|blob):/.test(src) ? src : src + (src.indexOf('?') < 0 ? '?' : '&') + 'r=' + Date.now(); });
      }, { once: true });
    },
    btn: function (b, text) {
      if (!b) return function () {}; ldCss();
      var html = b.innerHTML, dis = b.disabled;
      b.disabled = true; b.setAttribute('aria-busy', 'true'); b.innerHTML = '<span class="jf-spin" aria-hidden="true"></span> ' + esc1(text || '送っています…');
      return function (t2) { if (!document.body.contains(b)) return; b.disabled = dis; b.removeAttribute('aria-busy'); b.innerHTML = t2 != null ? esc1(t2) : html; };
    }
  };
  window.JF.load = JFLOAD;
  try { ldCss(); } catch (e) {}
})();
