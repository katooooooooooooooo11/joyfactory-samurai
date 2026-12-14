/* 12/14 侍の写真を上げる（スタッフのスマホ）。組のリストバンドの番号を全員分入れる → 撮る・選ぶ → 置き場へ（kumo.js）。
   1階のタブレットでは、その組のどの番号を入れても同じ写真が開く。
   入れた番号にまだ終わっていない写真があれば、止めて「置き換えますか？」と聞く（12/14 決め）。 */
(function(){
  'use strict';
  var $=function(id){ return document.getElementById(id); }, K=window.JFKumo;
  var NUMS=[], OLD=[], busy=false, asking=null, LONG=2400;

  function view(v){ ['out','pick','done'].forEach(function(id){ $(id).hidden = id!==v; }); }
  function err(t){ $('err').textContent=t||''; $('err').hidden=!t; }
  function sync(){ var on=NUMS.length>0 && !asking && !busy; $('bShot').disabled=$('bPick').disabled=!on; $('bAdd').disabled=busy||!!asking; }
  function chips(){ $('chips').innerHTML=NUMS.map(function(n){ return '<button class="chip" data-n="'+n+'" aria-label="'+n+' を外す">'+n+'<i>×</i></button>'; }).join(''); sync(); }

  async function add(){
    var v=($('num').value||'').replace(/\D/g,''); if(!v) return; v=String(+v); $('num').value=''; err('');
    if(NUMS.indexOf(v)<0){ NUMS.push(v); chips(); }
    $('num').focus();
    try{ var g=await K.find(v); }catch(e){ if(!K.isIn()){ view('out'); return; } err(e.message); return; }
    if(g && OLD.indexOf(g.name)<0 && NUMS.indexOf(v)>=0){
      asking={ num:v, g:g };
      $('askT').textContent=v+' には、まだ終わっていない写真があります（'+K.ago(g.at)+'・'+g.nums.join('・')+' の組）。置き換えますか？';
      $('ask').hidden=false; sync();
    }
  }
  $('bAdd').onclick=add;
  $('num').onkeydown=function(e){ if(e.key==='Enter'){ e.preventDefault(); add(); } };
  $('chips').onclick=function(e){ var b=e.target.closest('.chip'); if(!b || busy) return; var n=b.dataset.n;
    NUMS=NUMS.filter(function(x){ return x!==n; });
    if(asking && asking.num===n){ asking=null; $('ask').hidden=true; }
    chips(); };
  $('bRep').onclick=function(){ if(asking){ OLD.push(asking.g.name); asking=null; } $('ask').hidden=true; sync(); };
  $('bNo').onclick=function(){ if(asking){ var n=asking.num; NUMS=NUMS.filter(function(x){ return x!==n; }); asking=null; } $('ask').hidden=true; chips(); };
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
    if(busy || !NUMS.length || asking) return; busy=true; sync(); err('');
    $('st').textContent='上げています…'; $('st').hidden=false;
    try{
      var blob=await shrink(file); await K.put(NUMS,blob);
      for(var i=0;i<OLD.length;i++){ try{ await K.done(OLD[i]); }catch(e){} }
      $('dN').textContent=NUMS.join('・'); $('pv').src=URL.createObjectURL(blob); view('done');
    }catch(e){ err(e.message); }
    finally{ busy=false; $('st').hidden=true; sync(); }
  }
  $('bAgain').onclick=function(){ NUMS=[]; OLD=[]; asking=null; $('ask').hidden=true; chips(); view('pick'); };

  $('bIn').onclick=async function(){ var pw=$('pw').value; if(!pw) return; $('bIn').disabled=true; $('inErr').hidden=true;
    try{ await K.signIn(pw); $('pw').value=''; view('pick'); chips(); }
    catch(e){ $('inErr').textContent=e.message; $('inErr').hidden=false; }
    finally{ $('bIn').disabled=false; } };
  $('pw').onkeydown=function(e){ if(e.key==='Enter') $('bIn').click(); };

  if(K.isIn()){ view('pick'); chips(); } else view('out');
})();
