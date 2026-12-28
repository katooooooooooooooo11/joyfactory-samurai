/* 12/14 侍の写真を上げる（スタッフのスマホ）。組のリストバンドの番号を全員分入れる → 撮る・選ぶ → 置き場へ（kumo.js）。
   1階のタブレットでは、その組のどの番号を入れても同じ写真が開く。
   入れた番号にまだ終わっていない写真があれば、止めて「置き換えますか？」と聞く（12/14 決め）。 */
(function(){
  'use strict';
  var $=function(id){ return document.getElementById(id); }, K=window.JFKumo;
  var NUMS=[], OLD=[], busy=false, asking=null, LONG=2400, MAX=20; // 12/28 運営「5枚までの上限上げたい」：1組20枚まで【仮置き】（12/15 は5枚）

  function view(v){ if(v==='pick') aiStart(); ['out','pick','done','lost'].forEach(function(id){ $(id).hidden = id!==v; }); }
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
      var all=await K.findAll(v).catch(function(){ return [g]; });
      $('askT').textContent=v+' には、まだ終わっていない写真が '+all.length+' 枚あります（いちばん新しいのは'+K.ago(g.at)+'・'+g.nums.join('・')+' の組）。'+(all.length>=MAX?'同じ組は '+MAX+' 枚までなので、もう足せません。':'');
      $('bJoin').hidden=all.length>=MAX;
      $('ask').hidden=false; sync();
    }
  }
  $('bAdd').onclick=add;
  $('num').onkeydown=function(e){ if(e.key==='Enter'){ e.preventDefault(); add(); } };
  $('chips').onclick=function(e){ var b=e.target.closest('.chip'); if(!b || busy) return; var n=b.dataset.n;
    NUMS=NUMS.filter(function(x){ return x!==n; });
    if(asking && asking.num===n){ asking=null; $('ask').hidden=true; }
    chips(); };
  $('bRep').onclick=async function(){ if(asking){ var a=asking; asking=null; var all=await K.findAll(a.num).catch(function(){ return [a.g]; }); all.forEach(function(x){ if(OLD.indexOf(x.name)<0) OLD.push(x.name); }); } $('ask').hidden=true; sync(); };
  // 12/15 同じ組の写真として足す（前の写真は残す・タブレットで並んで出る）
  $('bJoin').onclick=function(){ asking=null; $('ask').hidden=true; sync(); };
  $('bNo').onclick=function(){ if(asking){ var n=asking.num; NUMS=NUMS.filter(function(x){ return x!==n; }); asking=null; } $('ask').hidden=true; chips(); };
  $('bShot').onclick=function(){ $('fShot').click(); };
  $('bPick').onclick=function(){ $('fPick').click(); };
  // 12/15 運営「デフォルトのカメラで撮っちゃうこともある」：撮った写真から何枚でもまとめて選べる（組の残りの枚数まで。順に上げる）
  var Q=[];
  async function runQ(){ while(Q.length && !PEND && !busy){ await send(Q.shift()); } }
  $('fShot').onchange=$('fPick').onchange=async function(e){ var fs=[].slice.call(e.target.files||[]); e.target.value=''; if(!fs.length || busy || !NUMS.length || asking) return;
    var have=OLD.length?0:(await K.findAll(NUMS[0]).catch(function(){ return []; })).length, room=Math.max(0,MAX-have);
    if(!room){ err('この組は '+MAX+' 枚まで上げました。これ以上は上げられません'); return; }
    Q=fs.slice(0,room); runQ().then(function(){ if(fs.length>room && !PEND) err('この組は '+MAX+' 枚までなので、選んだうち '+room+' 枚だけ上げました'); }); };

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
  // 12/14 上げる前に、緑の物が消えていないかをこのスマホの中で確かめる（AI＋切り抜き＋kieta.js。速さのため長い辺 500 に縮めて回す）。
  //   切り抜いた結果は上げない（上げるのは今まで通り元の写真）。AI が読めない・LIM を超えた時は確かめずに上げる（止めない）
  var LIM=(function(){ var v=new URLSearchParams(location.search).get('lim'); return v===null ? 15000 : (+v || Infinity); })() /* 【仮置き・要決定】確かめにかける時間の上限 ms（12/14 PC で長い辺 500 の最大 4.8秒の約3倍）（試しに ?lim=0 で上限なし）。切り抜きの段の区切りでしか止まらないので、少し超えることがある */, CUT_LONG=(function(){ var v=+new URLSearchParams(location.search).get('clong'); return v>0 ? v : 500; })() /* 確かめに使う大きさ（長い辺）。12/14 26枚で 1600 と同じ番号が出る一番小さい大きさ（400 は全部 0 になり使えない）。上げる写真と1階の切り抜きは変えない。試しに ?clong=800 のように変えられる */, PEND=null, aiP=null;
  function aiStart(){ if(!aiP && window.JFKey && window.JFLost) aiP=import('./ai_load.mjs').then(function(){ return window.JFAI||null; },function(){ return null; }); return aiP||Promise.resolve(null); }
  async function decode(file){ var bmp;
    try { bmp=await createImageBitmap(file,{ imageOrientation:'from-image' }); }
    catch(e){ bmp=await new Promise(function(ok,ng){ var im=new Image(); im.onload=function(){ ok(im); }; im.onerror=ng; im.src=URL.createObjectURL(file); }); }
    var w=bmp.width, h=bmp.height, s=Math.min(1,CUT_LONG/Math.max(w,h)), c=document.createElement('canvas'); c.width=Math.round(w*s); c.height=Math.round(h*s);
    var x=c.getContext('2d',{ willReadFrequently:true }); x.drawImage(bmp,0,0,c.width,c.height); if(bmp.close) bmp.close(); return x.getImageData(0,0,c.width,c.height); }
  async function judge(file){
    var t0=performance.now(), left=function(){ return LIM-(performance.now()-t0); }, J={ why:'' }; window.__judge=J;
    try{
      var ai=await aiStart(); if(!ai){ J.why='AI を読めない'; return null; }
      var ok=await Promise.race([ai.ready, new Promise(function(r){ setTimeout(function(){ r('late'); },Math.max(0,left())); })]);
      if(ok!==true){ J.why=ok==='late'?'時間切れ（AI の用意）':'AI を用意できない'; return null; }
      var img=await decode(file), person=await ai.person(img); if(left()<=0){ J.why='時間切れ（AI）'; return null; }
      var r=await JFKey.cutAsync(img,{ person:person },function(){ if(left()<=0) throw new Error('時間切れ（切り抜き）'); });
      var L=JFLost.check(img,r.rgba.data,person.P); J.score=L.score; J.bad=L.bad; J.lostMs=L.ms;
      return L.bad?{ rgba:r.rgba, L:L }:null;
    }catch(e){ J.why=String(e&&e.message||e); return null; }
    finally{ J.ms=Math.round(performance.now()-t0); J.aiPrepMs=window.JFAI?JFAI.state.ms:0; }
  }
  function lostShow(J){ view('lost'); window.scrollTo(0,0);
    var pw=$('lsc').parentNode.clientWidth||352; JFLost.draw($('lsc'),$('lsm'),J.rgba,J.L,pw/Math.max(160,innerHeight-330)); }
  $('bRe').onclick=function(){ PEND=null; view('pick'); sync(); runQ(); };
  $('bGo').onclick=async function(){ var f=PEND; PEND=null; view('pick'); if(f) await send(f,true); runQ(); };
  async function send(file,skip){
    if(busy || !NUMS.length || asking) return; busy=true; sync(); err('');
    if(!OLD.length){ var have=(await K.findAll(NUMS[0]).catch(function(){ return []; })).length; if(have>=MAX){ err('この組は '+MAX+' 枚まで上げました。これ以上は上げられません'); busy=false; sync(); return; } }
    $('st').hidden=false;
    try{
      if(!skip){ $('st').textContent='写真を確かめています…'; var J=await judge(file); if(J){ PEND=file; lostShow(J); return; } }
      $('st').textContent='上げています…';
      var blob=await shrink(file); await K.put(NUMS,blob);
      for(var i=0;i<OLD.length;i++){ try{ await K.done(OLD[i]); }catch(e){} }
      OLD=[]; var cnt=(await K.findAll(NUMS[0]).catch(function(){ return []; })).length;
      $('dN').textContent=NUMS.join('・')+(cnt>1?'（この組 '+cnt+' 枚目）':''); $('pv').src=URL.createObjectURL(blob); view('done');
      $('bMore').disabled=cnt>=MAX; $('maxT').hidden=cnt<MAX; $('maxT').textContent='この組は '+MAX+' 枚まで上げました';
    }catch(e){ err(e.message); }
    finally{ busy=false; $('st').hidden=true; sync(); }
  }
  // 12/15 同じ番号のまま、もう1枚（聞かずに足す）
  $('bMore').onclick=function(){ view('pick'); chips(); };
  $('bAgain').onclick=function(){ NUMS=[]; OLD=[]; asking=null; $('ask').hidden=true; chips(); view('pick'); };

  $('bIn').onclick=async function(){ var pw=$('pw').value; if(!pw) return; $('bIn').disabled=true; $('inErr').hidden=true;
    try{ await K.signIn(pw); $('pw').value=''; view('pick'); chips(); }
    catch(e){ $('inErr').textContent=e.message; $('inErr').hidden=false; }
    finally{ $('bIn').disabled=false; } };
  $('pw').onkeydown=function(e){ if(e.key==='Enter') $('bIn').click(); };

  if(K.isIn()){ view('pick'); chips(); } else view('out');
})();
