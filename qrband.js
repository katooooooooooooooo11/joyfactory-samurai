/* 12/15 リストバンドの QR を読む（2階のスマホ up.html と 1階のタブレット index.html の両方で使う）。
   QR の中身は bjf:// ＋ base64 の JSON {"t":"U","id":2817} ＋ 末尾 !（名前は入っていない）。id は館内システムのお客さまの番号で、バンドに大きく出ている数字とは別。
   読めたら置き場（kumo.js）の鍵 "u{id}"（例 u2817）にする。bjf:// 以外・壊れた物は「このQRは読めません」。
   iPad の Safari には BarcodeDetector が無いので、どの端末も jsQR.js（jsQR 1.4.0・Apache-2.0）で読む。jsQR.js は［QR を読む］を押した時に初めて読む（画面を開く速さに響かせない）。 */
(function(){
  'use strict';
  // 12/18 言葉は i18n.js があればそちらから（タブレット・5言語）。2階のスマホ up.html は i18n.js を読まないので日本語のまま
  var TT=function(k,ja){ var J=window.JFT; if(!J) return ja; var v=J.t(k); return v&&v!==k?v:ja; };
  var BAD=TT('qrBad','このQRは読めません');
  // QR の文字 → { key:'u2817', id:2817, label:'QR 2817' }。読めない物は null
  function parse(text){
    if(typeof text!=='string') return null;
    var m=/^bjf:\/\/([A-Za-z0-9+\/_-]+={0,2})!?$/.exec(text.trim()); if(!m) return null;
    var b=m[1].replace(/-/g,'+').replace(/_/g,'/'); while(b.length%4) b+='=';
    var o; try{ o=JSON.parse(atob(b)); }catch(e){ return null; }
    if(!o || typeof o!=='object' || o.t!=='U') return null;
    var id=o.id; if(typeof id==='string' && /^\d{1,9}$/.test(id)) id=+id;
    if(typeof id!=='number' || !isFinite(id) || id<1 || id>999999999 || Math.floor(id)!==id) return null;
    return { key:'u'+id, id:id, label:'QR '+id };
  }
  // 置き場の鍵を人に見せる字に（u2817 → QR 2817・数字はそのまま）
  function label(key){ var x=/^u(\d+)$/.exec(String(key)); return x?'QR '+x[1]:String(key); }
  function isQr(key){ return /^u\d+$/.test(String(key)); }

  var lib=null;
  function loadLib(){
    if(window.jsQR) return Promise.resolve();
    if(!lib) lib=new Promise(function(ok,ng){ var s=document.createElement('script'); s.src='jsQR.js';
      s.onload=function(){ window.jsQR?ok():ng(new Error('QR を読む部品を読めませんでした')); };
      s.onerror=function(){ lib=null; ng(new Error('QR を読む部品を読めませんでした')); }; document.head.appendChild(s); });
    return lib;
  }
  var css=false;
  function style(){ if(css) return; css=true; var s=document.createElement('style'); s.textContent=
    '.jqr{position:fixed;inset:0;z-index:20;background:rgba(18,24,32,.6);display:flex;align-items:center;justify-content:center;padding:16px}'+
    '.jqrb{position:relative;width:min(440px,100%);max-height:100%;overflow:auto;background:#fff;border-radius:16px;padding:12px 16px 16px}'+
    '.jqrh{display:flex;align-items:center;min-height:44px;margin:0 -8px 8px 0}'+
    '.jqrh b{flex:1;font-size:17px;white-space:nowrap}'+
    '.jqrx{flex:none;width:44px;height:44px;padding:0;border:0;background:none;display:flex;align-items:center;justify-content:center;cursor:pointer;color:inherit}'+
    '.jqrx svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round}'+
    '.jqrv{position:relative;width:100%;aspect-ratio:1;max-height:56vh;border-radius:12px;overflow:hidden;background:#111}'+
    '.jqrv video{width:100%;height:100%;object-fit:cover;display:block}'+
    '.jqrv i{position:absolute;inset:16%;border:3px solid rgba(255,255,255,.9);border-radius:14px;box-shadow:0 0 0 999px rgba(0,0,0,.25)}'+
    '.jqrt{margin:12px 0 4px;font-size:15px;font-weight:700;text-align:center;line-height:1.4}'+
    '.jqre{margin:4px 0 0;font-size:15px;font-weight:700;color:#C62828;text-align:center}'+
    '.jqrb .big{margin-top:12px}';
    document.head.appendChild(s); }

  // カメラで QR を読む。読めたら止めて { key, id, label } を返す。［やめる］・［×］なら null。
  //   12/16 クリエイト工房の QR にも使う：o.title（窓の題）・o.parse（読んだ文字→結果か null）・o.alt（カメラが使えない時の言い足し）を渡せる
  // 読めない QR が映っている間は「このQRは読めません」と出して読み続ける（正しい QR に替えればそのまま進む）
  var open=null;
  function scan(o){
    o=o||{}; if(open) return open;
    style();
    var box=document.createElement('div'); box.className='jqr'; box.setAttribute('role','dialog'); box.setAttribute('aria-modal','true'); box.setAttribute('aria-label',TT('qrRead','QR を読む'));
    box.innerHTML='<div class="jqrb"><div class="jqrh"><b>'+(o.title||TT('qrT','リストバンドの QR を読む'))+'</b><button class="jqrx" type="button" aria-label="'+TT('close','閉じる')+'"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'+
      '<div class="jqrv"><video playsinline muted autoplay></video><i></i></div><p class="jqrt">'+TT('qrIn','QR を枠の中に入れてください')+'</p><p class="jqre" hidden></p>'+
      '<button class="big sec jqrc" type="button">'+TT('cancel','やめる')+'</button></div>';
    document.body.appendChild(box);
    var v=box.querySelector('video'), e=box.querySelector('.jqre'), stream=null, timer=0, alive=true, c=document.createElement('canvas'), x=c.getContext('2d',{ willReadFrequently:true });
    v.muted=true; v.setAttribute('playsinline',''); v.setAttribute('muted','');
    open=new Promise(function(ok,ng){
      function end(r,err){ if(!alive) return; alive=false; clearTimeout(timer); if(stream) stream.getTracks().forEach(function(t){ t.stop(); }); v.srcObject=null; box.remove(); document.removeEventListener('keydown',esc); open=null; err?ng(err):ok(r); }
      function esc(ev){ if(ev.key==='Escape') end(null); }
      document.addEventListener('keydown',esc);
      box.querySelector('.jqrx').onclick=box.querySelector('.jqrc').onclick=function(){ end(null); };
      function tick(){ if(!alive) return;
        if(v.readyState>=2 && v.videoWidth){ var s=Math.min(1,720/Math.max(v.videoWidth,v.videoHeight)), w=Math.round(v.videoWidth*s), h=Math.round(v.videoHeight*s);
          if(c.width!==w||c.height!==h){ c.width=w; c.height=h; }
          x.drawImage(v,0,0,w,h); var r=null; try{ r=window.jsQR(x.getImageData(0,0,w,h).data,w,h,{ inversionAttempts:'attemptBoth' }); }catch(_){}
          // 12/18 parse が { bad:言葉 } を返したら、その言葉を出して読み続ける（クリエイト工房の QR）
          if(r && r.data){ var p=(o.parse||parse)(r.data); if(p && !p.bad){ end(p); return; } e.textContent=(p && p.bad)||BAD; e.hidden=false; } }
        timer=setTimeout(tick,120); }
      var cam=(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) ? navigator.mediaDevices.getUserMedia({ audio:false, video:{ facingMode:{ ideal:'environment' }, width:{ ideal:1280 }, height:{ ideal:720 } } }) : Promise.reject(new Error('no camera'));
      Promise.all([cam,loadLib()]).then(function(a){ stream=a[0]; if(!alive){ stream.getTracks().forEach(function(t){ t.stop(); }); return; }
        v.srcObject=stream; var pl=v.play(); if(pl && pl.catch) pl.catch(function(){}); tick(); },
        function(err){ var alt=o.alt==null?TT('qrNum','。番号で入れてください'):o.alt, m=(err && /部品/.test(err.message)) ? err.message+alt : TT('qrNoCam','カメラを使えません')+alt;
          if(cam && cam.then) cam.then(function(s){ s.getTracks().forEach(function(t){ t.stop(); }); },function(){});
          end(null,new Error(m)); });
    });
    return open;
  }
  window.JFQRBand={ parse:parse, label:label, isQr:isQr, scan:scan, BAD:BAD };
})();
