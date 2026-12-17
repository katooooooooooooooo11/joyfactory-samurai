// 12/15 館内案内（1階のタブレット）の中に埋め込まれた時だけ動く。ページごと開いた時は何もしない（今まで通り）。
// ・中で触ったら館内案内へ「触った」を知らせる（'jf-samurai-active'・10秒に1回まで）。館内案内は放置の時計を戻す
//   （iframe の中を触っても、館内案内には触った事が届かないため）
// ・［館内案内にもどる］は、リンクで移らずに館内案内へ 'jf-samurai-home' を送る（館内案内が自分で元の画面に戻る）
// ・送る先は館内案内の本番と手元（localhost・127.0.0.1）だけ。ほかのサイトに埋め込まれた時は何も送らない
(function(){
  if (window.top === window) return;
  var PROD = 'https://lustrous-fairy-39a621.netlify.app';
  function ok(o){ return o === PROD || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o); }
  var po = '';
  try{ po = (location.ancestorOrigins && location.ancestorOrigins.length) ? location.ancestorOrigins[0] : new URL(document.referrer).origin; }catch(e){}
  if (!ok(po)) return;
  function send(m){ try{ window.parent.postMessage(m, po); }catch(e){} }
  var last = 0;
  function active(){ var n = Date.now(); if (n - last < 10000) return; last = n; send('jf-samurai-active'); }
  ['pointerdown','touchstart','keydown','input','change','wheel'].forEach(function(ev){ addEventListener(ev, active, { capture:true, passive:true }); });
  // カメラのアプリ・共有の窓・写真を選ぶ窓から戻った時も「触った」扱い（すぐ送る）
  document.addEventListener('visibilitychange', function(){ if (document.visibilityState === 'visible'){ last = 0; active(); } });
  var home = document.getElementById('home');
  if (home){
    home.hidden = false;
    home.addEventListener('click', function(e){ e.preventDefault(); send('jf-samurai-home'); });
  }
})();
