/* 12/14 侍の写真を上げる（スタッフのスマホ）。札の番号を選ぶ → 撮る・選ぶ → 置き場へ（kumo.js）。
   札にまだ終わっていない写真があれば、止めて「置き換えますか？」と聞く（12/14 決め）。 */
(function(){
  'use strict';
  var $=function(id){ return document.getElementById(id); }, K=window.JFKumo;
  var M={}, N=null, OLD=null, busy=false, LONG=2400;

  function view(v){ ['out','pick','done'].forEach(function(id){ $(id).hidden = id!==v; }); }
  function err(t){ $('err').textContent=t||''; $('err').hidden=!t; }
  function canShoot(on){ $('bShot').disabled=$('bPick').disabled=!on; }

  async function list(){
    if(!K.isIn()){ view('out'); return; }
    try{ M=await K.cards(); }catch(e){ if(!K.isIn()){ view('out'); return; } err(e.message); }
    var h='';
    for(var n=1;n<=4;n++){ var c=M[n]; h+='<button class="cd" data-n="'+n+'" aria-pressed="'+(N===n)+'"><b>'+n+'</b><span>'+(c?'写真あり・'+K.ago(c.at):'空き')+'</span></button>'; }
    $('cards').innerHTML=h;
  }
  function choose(n){
    if(busy) return; N=n; OLD=null; err('');
    [].forEach.call($('cards').children,function(b){ b.setAttribute('aria-pressed', +b.dataset.n===n); });
    var c=M[n];
    if(c){ $('askT').textContent='札 '+n+' には、まだ終わっていない写真があります（'+K.ago(c.at)+'）。置き換えますか？'; $('ask').hidden=false; canShoot(false); }
    else { $('ask').hidden=true; canShoot(true); }
  }
  $('cards').onclick=function(e){ var b=e.target.closest('.cd'); if(b) choose(+b.dataset.n); };
  $('bRep').onclick=function(){ OLD=M[N]&&M[N].name; $('ask').hidden=true; canShoot(true); };
  $('bNo').onclick=function(){ N=null; OLD=null; $('ask').hidden=true; canShoot(false); [].forEach.call($('cards').children,function(b){ b.setAttribute('aria-pressed','false'); }); };
  $('bShot').onclick=function(){ $('fShot').click(); };
  $('bPick').onclick=function(){ $('fPick').click(); };
  $('fShot').onchange=$('fPick').onchange=function(e){ var f=e.target.files[0]; e.target.value=''; if(f) send(f); };

  // 長い辺を 2400 にして JPEG に（タブレットは長い辺 1600 で切り抜くので足りる・上げるのが速い）
  function shrink(file){
    return new Promise(function(ok,ng){
      var u=URL.createObjectURL(file), im=new Image();
      im.onload=function(){ var s=Math.min(1,LONG/Math.max(im.naturalWidth,im.naturalHeight)), c=document.createElement('canvas');
        c.width=Math.round(im.naturalWidth*s); c.height=Math.round(im.naturalHeight*s);
        c.getContext('2d').drawImage(im,0,0,c.width,c.height); URL.revokeObjectURL(u);
        c.toBlob(function(b){ b?ok(b):ng(new Error('写真を読めませんでした')); },'image/jpeg',0.92); };
      im.onerror=function(){ URL.revokeObjectURL(u); ng(new Error('写真を読めませんでした')); };
      im.src=u;
    });
  }
  async function send(file){
    if(busy || !N) return; busy=true; canShoot(false); err('');
    $('st').textContent='上げています…'; $('st').hidden=false;
    try{
      var blob=await shrink(file); await K.put(N,blob);
      if(OLD){ try{ await K.done(OLD); }catch(e){} }
      $('dN').textContent=$('dN2').textContent=N; $('pv').src=URL.createObjectURL(blob); view('done');
    }catch(e){ err(e.message); canShoot(true); }
    finally{ busy=false; $('st').hidden=true; }
  }
  $('bAgain').onclick=function(){ N=null; OLD=null; $('ask').hidden=true; canShoot(false); view('pick'); list(); };

  $('bIn').onclick=async function(){ var pw=$('pw').value; if(!pw) return; $('bIn').disabled=true; $('inErr').hidden=true;
    try{ await K.signIn(pw); $('pw').value=''; view('pick'); list(); }
    catch(e){ $('inErr').textContent=e.message; $('inErr').hidden=false; }
    finally{ $('bIn').disabled=false; } };
  $('pw').onkeydown=function(e){ if(e.key==='Enter') $('bIn').click(); };

  setInterval(function(){ if(!document.hidden && !$('pick').hidden && !busy) list(); },5000);
  if(K.isIn()){ view('pick'); list(); } else view('out');
})();
