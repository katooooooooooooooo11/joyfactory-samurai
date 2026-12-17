/* 12/16 台帳13番：できあがりを、クリエイト工房の端末へ送る。
   流れ：［保存する］で写真をダウンロード → ［クリエイト工房に送信］→ カメラ → クリエイト工房の端末に出ている QR を読む → 送る
   【要確認】クリエイト工房の端末の QR の中身と送り先は、まだ決まっていない。決まったら parse と send だけを差し替える（JFKobo.use）。
   今の仮の決まり：QR の中身が https の住所なら、そこへ PNG をそのまま POST する。
   手元の試し：?kobo=stub で、送らずに window.__koboSent に残す（流れを確かめる代役）。 */
(function(){
  'use strict';
  function parse(text){ var t=String(text||'').trim(); if(/^https:\/\/[^\s]+$/.test(t)) return { url:t, label:'クリエイト工房' }; return null; }
  async function send(blob,target){
    var r; try{ r=await fetch(target.url,{ method:'POST', headers:{ 'Content-Type':'image/png' }, body:blob }); }
    catch(e){ throw new Error('クリエイト工房につながりません。Wi-Fi を確かめてください'); }
    if(!r.ok) throw new Error('クリエイト工房に送れませんでした（'+r.status+'）');
    return true;
  }
  var K={ parse:parse, send:send };
  if(new URLSearchParams(location.search).get('kobo')==='stub'){
    window.__koboSent=[];
    K.parse=function(t){ return String(t||'').trim() ? { url:'stub:'+String(t).trim(), label:'クリエイト工房（試し）' } : null; };
    K.send=function(blob,target){ return new Promise(function(ok){ setTimeout(function(){ window.__koboSent.push({ to:target.url, size:blob.size, type:blob.type }); ok(true); },300); }); };
  }
  window.JFKobo={ parse:function(t){ return K.parse(t); }, send:function(b,t){ return K.send(b,t); }, use:function(o){ if(o.parse) K.parse=o.parse; if(o.send) K.send=o.send; } };
})();
