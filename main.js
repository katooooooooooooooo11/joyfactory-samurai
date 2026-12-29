(function(){
  'use strict';
  // 切り抜く大きさ（長い辺）。12MP のままは重いので縮める。試しに ?long=2400 のように変えられる（0＝縮めない）
  //   12/18 運営の決め「2400 に上げる」：2階のスマホが上げる長い辺（2400）と同じ＝会社のPCの切り抜き（pv/ の PNG・2400）も縮めずに使う（前は 1600）
  var LONG = (function(){ var v=new URLSearchParams(location.search).get('long'); return v===null ? 2400 : (+v || Infinity); })();
  var S = { cut:null, d:'a', c:'red', filter:'plane', pos:'right', size:'big', adj:null, ex:[], tx:[] }; // ex：12/16 足した写真の人 [{ id:'1'〜, cut, name }]
  // 時間を測る時だけ（?t=1）：かかった時間を画面の上に出す
  var TM = new URLSearchParams(location.search).has('t') ? document.createElement('p') : null;
  if (TM) { TM.style.cssText='margin:0;padding:6px 16px;font-size:13px;color:#E4B95A;background:#1B232D'; TM.textContent='長い辺 '+(LONG===Infinity?'縮めない':LONG)+'／画面 '+screen.width+'x'+screen.height+'（'+innerWidth+'x'+innerHeight+'・×'+(devicePixelRatio||1)+'）'; document.querySelector('.bar').after(TM);
    window.addEventListener('error',function(e){ tm('失敗：'+(e.message||e)); }); window.addEventListener('unhandledrejection',function(e){ tm('失敗：'+(e.reason&&e.reason.message||e.reason)); }); }
  function tm(t){ if (TM) TM.textContent += '／' + t; }
  var NOAUTO = new URLSearchParams(location.search).get('auto')==='0';   // 試しだけ：出来上がりを並べる画面を出さずに、編集の画面から始める
  var IMG = {};  // 読んだテンプレートの絵（同じ物は1回だけ読む）
  function img(src){ return IMG[src] || (IMG[src] = new Promise(function(ok,ng){ var im=new Image(); im.onload=function(){ ok(im); }; im.onerror=function(){ ng(new Error('テンプレートを読めません：'+src)); }; im.src=src; })); }
  async function tplImgs(full){ if(JFSam.TPL[S.d].none) return { d:S.d, img:null, front:null }; /* なし：テンプレートの絵は使わない */ var k=(JFSam.TPL[S.d].src||S.d)+'_'+S.c; /* F・G は c・d の字を借りる */ return { d:S.d, img: await img('tpl/'+(full?'full_':'pv3_')+k+'.png'), front: JFSam.TPL[S.d].front==='white' ? await img('tpl/'+(full?'fr_':'frpv3_')+(JFSam.TPL[S.d].src||S.d)+(JFSam.TPL[S.d].frOne?'':'_'+S.c)+'.png') : null, num: JFSam.TPL[S.d].date ? await img('tpl/num.png') : null }; }
  function dayDot(){ var d=new Date(), z=function(n){ return (n<10?'0':'')+n; }; return d.getFullYear()+'.'+z(d.getMonth()+1)+'.'+z(d.getDate()); }
  // 12/29 運営「ピクセル具合・ポリゴン具合を調整できるように」：粗さは人の絵ごとに持つ（-3 細かい 〜 3 粗い・0 は標準）。描く時は 'dot:2' の形で渡す
  function fKey(){ var a=(S.ara||{})[S.filter]|0; return S.filter+(a?':'+a:''); }
  function opt(t){ return { d:S.d, img:t.img, front:t.front, num:t.num||null, date:dayDot(), filter:fKey(), pos:S.pos, size:S.size, adj:S.adj, ex:S.ex, lay:order(), tx:S.tx }; }
  var $ = function(id){ return document.getElementById(id); };
  var T = window.JFT ? JFT.t : function(k){ return k; }; // 12/18 5言語（i18n.js）
  var VZ={k:1,x:0,y:0}, ZG=null, BR={on:false,q:null,mode:'e',size:24,z:false}; // 12/16 台帳20番：写真の拡大・消しゴム（下の方で使う）
  function show(n){ ['s1','s2','s3'].forEach(function(id,i){ $(id).classList.toggle('on', i===n-1); }); $('st').textContent = n+' / 3'; $('back').hidden = n===1; window.scrollTo(0,0); S.step=n; if(n===1) setTimeout(function(){ if(typeof numShow==='function') numShow(); if(typeof kListLoad==='function'){ KL.numOpen=false; kListDraw(); kListLoad(); } },0); else if(typeof kListDraw==='function') kListDraw();
    document.body.classList.toggle('s2', n===2); if(n!==2){ autoShow(false); sheet(null); $('menu').hidden=true; vzReset(); brushOff(); } else { fit(); requestAnimationFrame(fit); } }
  $('back').onclick = function(){ if(AUTO.on && AUTO.near){ autoBackOne(); return; } if(AUTO.on && AUTO.again){ autoShow(false); if(AUTO.bk){ Object.assign(AUTO,AUTO.bk); AUTO.bk=null; } return; }   /* ［おすすめ］から来た時は、作っていた物に戻る */ drSave(); if(S.step===2 && !AUTO.on && autoRet()) return;   /* 12/29 編集からは、押す前にいた画面（近い物・3つ）へ */ if(S.step===2) drHome(); show(Math.max(1,(S.step||1)-1)); };
  $('bShot').onclick = function(){ $('fShot').click(); };
  $('bPick').onclick = function(){ $('fPick').click(); };
  $('fShot').onchange = $('fPick').onchange = function(e){ var f=e.target.files[0]; e.target.value=''; if(f){ CARD=null; kOpen=true; numShow(); Promise.resolve(run(f)).then(null,function(){}).then(function(){ kOpen=false; numShow(); }); } };

  // 進み具合（全アプリ共通の JF.load：画面の上の棒＋札「切り抜いています 45%」）。％は本当に進んだ量（切り抜きは段と行の数から）
  //   待ちが長い時（2秒を過ぎて、残りが 3 秒より長い見込み）は「あと約◯秒」も出す
  function waiter(){ var L=JF.load.start(T('wRead')), t0=performance.now();
    return { set:function(f,lab,eta){ var p=Math.max(0,Math.min(1,f)), el=performance.now()-t0, txt=lab;
        if(eta && el>2000 && p>0.05){ var rem=el*(1-p)/p; if(rem>3000) txt+=T('eta',{ s:Math.ceil(rem/1000) }); }
        L.step(Math.round(p*100),100,txt,true); }, done:function(){ L.done(); } }; }
  function frame(){ return new Promise(function(r){ requestAnimationFrame(function(){ setTimeout(r,0); }); }); }

  async function decode(file){
    // 写真の向き（EXIF）は from-image で直す。縮めて読める端末は読む時に縮める
    var bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation:'from-image' }); }
    catch(e){ bmp = await new Promise(function(ok,ng){ var im=new Image(); im.onload=function(){ ok(im); }; im.onerror=ng; im.src=URL.createObjectURL(file); }); }
    var w = bmp.width, h = bmp.height, s = Math.min(1, LONG/Math.max(w,h));
    var c = document.createElement('canvas'); c.width=Math.round(w*s); c.height=Math.round(h*s);
    var x = c.getContext('2d', { willReadFrequently:true }); x.drawImage(bmp,0,0,c.width,c.height);
    if (bmp.close) bmp.close();
    return x.getImageData(0,0,c.width,c.height);
  }

  // 撮った写真を、光が流れる箱に小さく出す
  function showPhoto(img){ var c=$('phc'), s=Math.min(1,480/Math.max(img.width,img.height)); c.width=Math.round(img.width*s); c.height=Math.round(img.height*s);
    var t=document.createElement('canvas'); t.width=img.width; t.height=img.height; t.getContext('2d').putImageData(img,0,0); c.getContext('2d').drawImage(t,0,0,c.width,c.height); $('ph').hidden=false; }
  // 顔（AI の顔の肌と髪）の塊ごとの四角。小さすぎる塊（写真の 0.03% 未満）・切り抜きに半分も残っていない塊・すぐ上に体がある塊（手など）は数えない。2人以上の写真で、顔を字の前に出すのに使う
  function faces(F, rgba){ var w=rgba.width, h=rgba.height, n=w*h, d=rgba.data, lab=new Int32Array(n), st=new Int32Array(n), out=[], cur=0;
    for(var p=0;p<n;p++){ if(!F[p]||lab[p]) continue; cur++; var sp=0, c=0, on=0, x0=w, x1=-1, y0=h, y1=-1; st[sp++]=p; lab[p]=cur;
      while(sp){ var q=st[--sp], x=q%w, y=(q-x)/w; c++; if(d[q*4+3]>128) on++; if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y;
        if(x>0&&F[q-1]&&!lab[q-1]){lab[q-1]=cur;st[sp++]=q-1;} if(x<w-1&&F[q+1]&&!lab[q+1]){lab[q+1]=cur;st[sp++]=q+1;}
        if(y>0&&F[q-w]&&!lab[q-w]){lab[q-w]=cur;st[sp++]=q-w;} if(y<h-1&&F[q+w]&&!lab[q+w]){lab[q+w]=cur;st[sp++]=q+w;} }
      if(c<0.0003*n || on<0.5*c) continue;
      // 頭なら、すぐ上（顔の高さ1つ分）はほとんど何もない（刀か髪だけ）。手のように体の前にある肌は、上にも体があるので外す
      var hh=y1-y0+1, ya=Math.max(0,y0-hh), ab=0, at=0; for(var yy=ya;yy<y0;yy++) for(var xx=x0;xx<=x1;xx++){ at++; if(d[(yy*w+xx)*4+3]>128) ab++; }
      if(at && ab>0.25*at) continue;
      out.push({x0:x0,x1:x1,y0:y0,y1:y1}); }
    return out; }
  // 12/14 緑の物が消えた時の知らせ：切り抜いた絵の上に、消えた所（kieta.js の升目）を赤く重ねる。止めない
  function lostHide(){ $('lost').hidden=true; $('s1').classList.remove('lost'); }
  //   絵は人と赤い所が入る幅で切り出し、画面の幅いっぱいに（下の題とボタンが画面に収まる高さまで。描くのは kieta.js の JFLost.draw・2階の上げる画面と共通）
  function lostShow(rgba, L){ show(1); $('s1').classList.add('lost'); $('lost').hidden=false;
    var pw=$('lsc').parentNode.clientWidth||352; JFLost.draw($('lsc'), $('lsm'), rgba, L, pw/Math.max(160, innerHeight-330)); }
  $('bRe').onclick=function(){ lostHide(); show(1); };
  $('bGo').onclick=function(){ lostHide(); if(!NOAUTO) autoOpen(false); show(2); };
  // 12/18 会社のパソコンが切った物（透明 PNG）があれば、それを使う。無い・PC が止まっている・待ちすぎた時は null（この端末で切る＝止めない）
  //   12/18 店で見た直し（運営「あらかじめ切り抜いておいて、それを出すだけにしてほしい」・PC は 13:11 に2枚とも切っていたのにタブレットが自分で切った）
  //   前の形の穴：① 開いてから AI（人の形）を先に回し、そのあとで PC の印を見ていた ② 待ちが 45 秒で、PC の前の1枚を待つ間に切れていた ③ 待ちが切れた時に印を読み直さなかった
  //   → 組を選んだ時・一覧を出した時に、後ろで「PC の印を先に見る → PC の PNG か、無ければこの端末で切る」を始めておく（prep）。開いた時はでき上がりを出すだけ
  //      待つ長さは kumo.js の pcCut（1枚40秒×前に並ぶ枚数・上限4分）【仮置き】。待ちが切れた時と、この端末で切り始める直前に印を読み直す
  async function pcCutImg(name, img, onWait, wait){
    if(!name || !(K && K.isIn && K.isIn() && K.pcCut)) return null;
    var t0=performance.now();
    try{
      var bl=await K.pcCut(name, wait==null ? { onWait:onWait } : { wait:wait });
      if(!bl) return null;
      var bmp=await createImageBitmap(bl), c=document.createElement('canvas'); c.width=img.width; c.height=img.height;   // 元と同じ大きさにそろえる
      var x=c.getContext('2d',{ willReadFrequently:true }); x.drawImage(bmp,0,0,c.width,c.height); if(bmp.close) bmp.close();
      var ms=Math.round(performance.now()-t0);
      return { rgba:x.getImageData(0,0,c.width,c.height), info:{ ms:ms, tm:{ pc:ms }, pc:true } };
    }catch(e){ tm('会社のパソコンの切り抜きを使えませんでした（'+(e&&e.message||e)+'）'); return null; }
  }
  // 重い仕事（AI と、この端末での切り抜き）は1つずつ順に（同時に回すとどれも遅くなる）
  var LANE=Promise.resolve();
  function lane(fn){ var p=LANE.then(fn,fn); LANE=p.then(function(){},function(){}); return p; }
  async function aiPerson(img,light){ if(!window.JFAI) return { p:null, why:'AI の部品を読めなかった' }; var ok=await JFAI.ready; if(!ok) return { p:null, why:'AI を用意できなかった：'+(JFAI.state.err||'理由不明') };
    try{ var t0=performance.now(), p=await JFAI.person(img,light); return { p:p, ms:Math.round(performance.now()-t0) }; }catch(e){ return { p:null, why:'AI が動かなかった：'+(e&&e.message||e) }; } }
  // ---- 12/18 運営「タブレットで切り抜いた時も、一度切り抜いたらしばらくは覚えていてほしい」----
  //   この端末で切った結果（人の形の透明 PNG と顔の四角）を、この端末の中（IndexedDB）だけに覚える。外へは出さない
  //   鍵＝写真（置き場の名前。この端末で撮った・選んだ写真は中身の指紋）＋長い辺＋切り方の版。切り方を変えたら CUTV を上げる（古い物は使われず、期限で消える）
  //   しばらく＝14日【仮置き】（置き場の写真 samurai-raw が2週間で消えるのに合わせた）・上限 40枚【仮置き】（古い物から消す）
  //   順番：PC の切り抜きがもう有る→それ（待たない）／覚えた物→それ／PC を待つ（今まで通り）／この端末で切って覚える
  var CUTV='k2026-12-18', MEMO_DAYS=14, MEMO_MAX=40, MEMO_DB=null;
  function memoDb(){ if(MEMO_DB) return MEMO_DB; MEMO_DB=new Promise(function(ok){ try{ var q=indexedDB.open('jf-sam-cut',1); q.onupgradeneeded=function(){ var st=q.result.createObjectStore('cut',{ keyPath:'k' }); st.createIndex('at','at'); }; q.onsuccess=function(){ ok(q.result); }; q.onerror=function(){ ok(null); }; }catch(e){ ok(null); } }); return MEMO_DB; }
  function memoReq(mode,fn){ return memoDb().then(function(db){ if(!db) return null; return new Promise(function(ok){ try{ var tx=db.transaction('cut',mode), q=fn(tx.objectStore('cut')); tx.oncomplete=function(){ ok(q&&q.result); }; tx.onerror=tx.onabort=function(){ ok(null); }; }catch(e){ ok(null); } }); }); }
  async function memoKey(src){ var id=src.name&&src.name.replace(/^done\//,'raw/');   /* 終わりにした後も、覚えた切り抜きを使う */ if(!id){ try{ var h=new Uint8Array(await crypto.subtle.digest('SHA-256',await src.file.arrayBuffer())); id='f:'+Array.prototype.map.call(h.slice(0,12),function(b){ return (b<16?'0':'')+b.toString(16); }).join(''); }catch(e){ return null; } } return id+'|'+LONG+'|'+CUTV; }
  async function memoGet(k,img){ if(!k) return null; var t0=performance.now(), v=await memoReq('readonly',function(st){ return st.get(k); });
    if(!v || Date.now()-v.at>MEMO_DAYS*864e5 || v.w!==img.width || v.h!==img.height) return null;
    try{ var bm=await createImageBitmap(v.png,{ premultiplyAlpha:'none', colorSpaceConversion:'none' }), c=document.createElement('canvas'); c.width=v.w; c.height=v.h; var x=c.getContext('2d',{ willReadFrequently:true }); x.drawImage(bm,0,0); if(bm.close) bm.close();
      var ms=Math.round(performance.now()-t0); return { r:{ rgba:x.getImageData(0,0,v.w,v.h), info:{ ms:ms, tm:{ memo:ms }, memo:true } }, F:v.F||null }; }catch(e){ return null; } }
  async function memoPut(k,r,person){ if(!k || !r || r.info.pc) return; try{ var c=document.createElement('canvas'); c.width=r.rgba.width; c.height=r.rgba.height; var dd=r.rgba.data; c.getContext('2d').putImageData(r.rgba instanceof ImageData ? r.rgba : new ImageData(new Uint8ClampedArray(dd.buffer,dd.byteOffset,dd.length),c.width,c.height),0,0);   // 切り抜きの結果は ImageData の形でない時がある
      var png=await new Promise(function(ok){ c.toBlob(ok,'image/png'); }); if(!png) return;
      await memoReq('readwrite',function(st){ return st.put({ k:k, at:Date.now(), w:c.width, h:c.height, png:png, F:person&&person.F||null }); });
      await memoTrim(); }catch(e){} }
  // 期限を過ぎた物と、上限を超えた古い物を消す（この端末の中だけ）
  function memoTrim(){ return memoReq('readwrite',function(st){ var all=[], q=st.index('at').openCursor(); q.onsuccess=function(){ var cu=q.result; if(cu){ all.push(cu.value.k); if(Date.now()-cu.value.at>MEMO_DAYS*864e5){ cu.delete(); all.pop(); } cu.continue(); } else { var over=all.length-MEMO_MAX; for(var i=0;i<over;i++) st.delete(all[i]); } }; return q; }); }
  setTimeout(function(){ memoTrim(); },3000);
  window.__memo={ count:function(){ return memoReq('readonly',function(st){ return st.count(); }); }, clear:function(){ return memoReq('readwrite',function(st){ return st.clear(); }); }, DAYS:MEMO_DAYS, MAX:MEMO_MAX, key:memoKey };   // 試験用
  // 1枚の切り抜きを用意する。o.f＝進み具合（0〜1）・o.lab＝札の鍵。結果 { img, r, person, aiWhy, aiMs, decMs }
  var PREP={};
  function cutJob(src){ // src＝{ name } か { file }
    var o={ f:0, lab:'wRead', t0:performance.now() };
    o.p=(async function(){
      var file=src.file || new File([await K.get(src.name)],'g.jpg',{ type:'image/jpeg' });
      var tq=performance.now(), img=await decode(file); o.decMs=Math.round(performance.now()-tq); o.img=img; o.f=0.05;
      var r=null, mk=await memoKey(src), memo=null;
      if(src.name && !src.own){ r=await pcCutImg(src.name, img, null, 0); }   /* own＝続きから開く時に、前にこの端末で切った物を先に使う（消した所がずれないように） */   // PC の切り抜きがもう有れば、それ（待たない）
      if(!r){ memo=await memoGet(mk,img); if(memo){ o.f=1; return { img:img, r:memo.r, person:memo.F?{ F:memo.F }:null, aiWhy:'覚えた切り抜きを使った', aiMs:0, decMs:o.decMs, memo:true }; } }
      if(!r && src.name){ o.lab='wCut'; r=await pcCutImg(src.name, img, function(ms,st,wait){ o.f=0.05+0.75*Math.min(0.95,ms/Math.max(1,wait)); o.pcWait=true; o.lab='wPc'; }); o.pcWait=false; }
      return await lane(async function(){
        o.lab='wAi'; o.f=Math.max(o.f,0.08); var a=await aiPerson(img,!!r), person=a.p;   /* 2026-12-29 切り抜きがもう有る時は、AI は軽い方（顔の所と消えた物の確かめだけ） */
        if(!r && src.name && K && K.pcCut){ r=await pcCutImg(src.name, img, null, 0); }   // この端末で切り始める直前に、もう一度だけ PC の印を見る（待たない）
        if(!r){ o.lab='wCut'; o.f=0.12; r=await JFKey.cutAsync(img, person?{ person:person }:null, function(f){ o.f=0.12+0.83*f; }); memoPut(mk,r,person); }
        o.f=1; return { img:img, r:r, person:person, aiWhy:a.why||'', aiMs:a.ms||0, decMs:o.decMs };
      });
    })();
    o.p.then(null,function(){});
    return o;
  }
  function prep(name){ if(!PREP[name]){ PREP[name]=cutJob({ name:name }); PREP[name].p.then(null,function(){ delete PREP[name]; }); } return PREP[name]; }
  // 用意を待つ（棒と札は o の進み具合を写す）
  async function waitJob(o,W,a,b,ph){ var sh=false, f=function(){ W.set(a+(b-a)*o.f, T(o.lab), !o.pcWait); if(ph && o.img && !sh){ sh=true; showPhoto(o.img); } }, tick=setInterval(f,200); f(); try{ return await o.p; } finally{ clearInterval(tick); } }
  // 切り抜き → 画面に使える形（顔の四角・外わく）
  function cutOf(res){ var r=res.r, person=res.person, c={ rgba:r.rgba, info:r.info, faces: person && person.F ? faces(person.F, r.rgba) : [] }; c.bbox=JFSam.bbox(r.rgba); return c; }
  // 開く：names＝組の写真の名前（1枚目が主の人・2枚目からは足した人）か、file＝この端末で撮った・選んだ写真
  async function run(file, name, more){
    lostHide(); $('err').hidden=true; var t0=performance.now(), W=waiter(); ['bShot','bPick'].forEach(function(id){ $(id).disabled=true; });
    try{
      W.set(0.01,T('wRead')); await frame();
      var job=name ? prep(name) : cutJob({ file:file });
      var res=await waitJob(job,W,0.01,0.85,true), img=res.img, r=res.r, person=res.person;
      resetAll();
      S.inImg = img; window.__prog=[];
      // 12/14 緑の物が消えたか（kieta.js）。AI が使えない時は判定しない（人の所が分からないため）
      var lost = person && person.P && window.JFLost ? JFLost.check(img, r.rgba.data, person.P) : null;
      S.ex=[]; S.cut = cutOf(res); eraseSetup();
      S.ms = Math.round(performance.now()-t0); S.cutMs = r.info.ms;
      // 2枚目から：足した人として重ねる（12/18 運営「複数枚の写真を選べない」）
      var mm=(more||[]).slice(0,EXMAX-1);
      for(var k=0;k<mm.length;k++){ W.set(0.85,T('wCut')); try{ var rk=await waitJob(prep(mm[k]),W,0.85,0.85); addCut(cutOf(rk),mm[k],true); }catch(e){ tm('2枚目からを足せませんでした：'+(e&&e.message||e)); } }
      var tf=performance.now();
      W.set(0.85,T('wFin')); await frame();
      setTpl(S.d); if(S.ex.length){ S.ex.forEach(function(e,i){ S.adj[e.id]=exAdj0(i); fitIn(e.id); }); if(JFSam.TPL[S.d].clip) adPlace(); }
      designs(); await thumbs(function(k,nn){ W.set(0.85+0.13*k/nn,T('wFin')); });
      await paint(); drBegin(name,file); W.set(1,T('wFin')); if(lost && lost.bad) lostShow(r.rgba, lost); else { if(!NOAUTO) autoOpen(false); show(2); } var finMs=Math.round(performance.now()-tf);
      window.__done = { faces:S.cut.faces, tm:{ dec:res.decMs, ai:res.aiMs, cut:r.info.tm, fin:finMs, all:Math.round(performance.now()-t0) }, ms:S.ms, cutMs:S.cutMs, w:img.width, h:img.height, gpu:r.info.gpu, gpuErr:r.info.gpuErr, ai:!!person, aiWhy:res.aiWhy, aiMs:res.aiMs, aiPx:r.info.aiPx, bladePx:r.info.bladePx, foldPx:r.info.foldPx, floorPx:r.info.floorPx, bgOff:r.info.bgOff, aiCut:r.info.ai, aiPer:person&&person.P?Math.round(1000*person.P.reduce(function(t,v){return t+(v>0.5?1:0);},0)/person.P.length)/10:0, aiPrepMs:window.JFAI?JFAI.state.ms:0, aiRemade:window.JFAI?JFAI.state.remade:0, pc:!!r.info.pc, memo:!!r.info.memo, ex:S.ex.length, lost:lost?{ score:lost.score, bad:lost.bad, ms:lost.ms }:null };
      tm(img.width+'x'+img.height+' 読む＋切り抜き '+(S.ms/1000).toFixed(2)+'秒'+(r.info.pc?'（会社のパソコンの切り抜き）':''));
      tm(person ? 'AI を使った（人の形 '+res.aiMs+'ms・ふさいだ画素 '+r.info.aiPx+'）' : 'AI を使わなかった（'+res.aiWhy+'）');
      tm(r.info.gpu ? 'WebGL を使った（'+r.info.gpuName+'）' : r.info.pc ? '' : 'WebGL を使わなかった（'+(r.info.gpuErr||'理由不明')+'）');
    }catch(e){ $('err').hidden=false; $('err').textContent=T('readFail')+'（'+(e&&e.message||e)+'）'; window.__done={error:String(e)}; tm('失敗：'+(e&&e.message||e)); }
    finally{ W.done(); $('ph').hidden=true; ['bShot','bPick'].forEach(function(id){ $(id).disabled=false; }); }
  }

  async function thumbs(onStep){
    var th=$('th'); th.innerHTML=''; var k=0;
    // 見本の小さい絵：人の顔のあたり（上 1/3）を切り出して、フィルターごとに
    var bb=S.cut.bbox, side=Math.min(bb.w, Math.round(bb.h*0.34)), sx=bb.x+Math.round((bb.w-side)/2), sy=bb.y;
    JFSam.FILTERS.forEach(function(f){
      var b=document.createElement('button'); b.setAttribute('aria-pressed', f.id===S.filter); b.dataset.f=f.id;
      var c=document.createElement('canvas'); c.width=128; c.height=128; var x=c.getContext('2d');
      x.fillStyle='#E4E7EB'; x.fillRect(0,0,128,128);
      var tmp=document.createElement('canvas'); tmp.width=side; tmp.height=side; var tx=tmp.getContext('2d');
      var id=tx.createImageData(side,side), W=S.cut.rgba.width, d=S.cut.rgba.data;
      for(var y=0;y<side;y++){ var o=((y+sy)*W+sx)*4; id.data.set(d.subarray(o,o+side*4), y*side*4); }
      var gx=JFSam.geoOf(S.cut), gy={ u:gx.u, H:gx.H, f:gx.f.map(function(q){ return [q[0]-(sx-bb.x),q[1],q[2],q[3]]; }) };
      JFSam.filterPixels(id.data, side, side, f.id, bb.h/110, gy); tx.putImageData(id,0,0); x.drawImage(tmp,0,0,128,128);
      b.appendChild(c); b.appendChild(document.createTextNode(JFT.D['f_'+f.id]?T('f_'+f.id):f.ja));
      b.onclick=function(){ S.filter=f.id; [].forEach.call(th.children,function(k){ k.setAttribute('aria-pressed', k.dataset.f===S.filter); }); araBar(); paintW(); };
      th.appendChild(b);
    });
    // 1つずつ作って、その都度画面に返す（進み具合の棒を動かすため）
    var list=[].slice.call(th.children);
    for(k=0;k<list.length;k++){ if(onStep) onStep(k+1,list.length); await frame(); }
  }
  // デザインを変えたら、置く場所と大きさはそのデザインの初めの値に戻す
  // 写真やデザインを変えたら、動かした分は初めの置き方に戻す（デザインごとに字の位置が違うため）。色とフィルターを変えた時はそのまま
  // 置く場所・大きさはデザインの初めの値のまま（12/14 運営の決めで選ぶ所を消した。手で動かす・大きさで変える）
  // なしの時は［色］が効かないので押せない見た目に（隠さない・並びは動かさない）
  function setTpl(d){ S.d=d; S.pos=JFSam.TPL[d].pos; S.size='big'; moveReset(); if(S.sel&&d==='n'&&S.sel!=='p') S.sel=null; $('itC').disabled=d==='n'; if($('barMain')) ui(); }
  // 12/18 運営「編集中に背景の侍とかを変えると、人の位置とかがリセットされるのが嫌だ。背景だけそのまま変更して」
  //   編集の途中でデザインを替える時はこちら。替えるのは背景（デザインの絵・題の字・帯）だけ
  //   人：まだ動かしていない（初めのまま）→新しいデザインの初めの置き場所へ／動かした・大きさや向きを変えた→画面の上の同じ所・同じ大きさ・同じ向きのまま
  //   足した人・文字：いつも画面の上の同じ所のまま。消しゴムの跡・隠した人・↶ の履歴はそのまま（↶ でデザインも元に戻る）
  //   題の字と帯はデザインの一部なので、新しいデザインの初めの所。重なりの順もデザインの初めの順（デザインごとに重なる物が違うため）
  //   キャンバスの縦横はどのデザインも同じ（4200x4800・画面 525x600）なので、点の位置をそのまま写す
  // ポスターの人の並べ方：人数で大きさを決め、3人から後ろと前の2列。頭は字にかぶらない高さ・足は面の下まで（宙に浮かせない）
  function adPlace(only){ var C=JFSam.TPL[S.d].clip, ids=['p'].concat(S.ex.map(function(e){ return e.id; })), n=ids.length, o=opt(S.tpv||{ img:null, front:null }); o.adj={};
    if(n===1){ S.adj.p={ dx:0, dy:0, s:1, r:0 }; return; }
    var s=[1,1,0.8,0.7,0.62,0.57,0.53,0.5,0.47,0.45,0.43][Math.min(n,10)], nb=n===2?0:Math.floor(n/2), fy=Math.min(0.26,0.06+0.03*n);
    ids.forEach(function(id,k){ if(only && id!==only) return; var bk=k<nb, m=bk?nb:n-nb, j=bk?k:k-nb, sp=bk?0.5:0.6, off=m===1?0:-sp/2+sp*j/(m-1);
      var b=JFSam.pRect(S.cut,o,id,525,600).r, h=b[3]*s, y=Math.max(JFSam.TPL[S.d].top, C[1]+C[3]*(bk?fy-0.11:fy)); y=Math.max(y, C[1]+C[3]-h);
      S.adj[id]={ dx:(C[0]+C[2]*(0.5+off)-(b[0]+b[2]/2))/525, dy:(y+h/2-(b[1]+b[3]/2))/600, s:s, r:0 }; }); }
  function adSwap(od,d){ var ids=['p'].concat(S.ex.map(function(e){ return e.id; })), cp=function(a){ return JSON.parse(JSON.stringify(a||{ dx:0, dy:0, s:1, r:0 })); }, ky=function(q){ return JFSam.TPL[q].clip?q:'no'; }, K=S.kp||(S.kp={}), z=K[ky(d)], now={};
    ids.forEach(function(id){ now[id]=cp(S.adj[id]); }); K[ky(od)]={ cut:S.cut, a:now };
    if(z && z.cut===S.cut && Object.keys(z.a).join()===Object.keys(now).join()){ ids.forEach(function(id){ S.adj[id]=cp(z.a[id]); }); return; }
    if(JFSam.TPL[d].clip){ if(ids.length>1) S.ex.forEach(function(e){ S.adj[e.id]=S.adj[e.id]||exAdj0(0); }); adPlace(); return; }
    S.adj.p={ dx:0, dy:0, s:1, r:0 }; S.ex.forEach(function(e,i){ S.adj[e.id]=exAdj0(i); fitIn(e.id); }); }
  function setTplKeep(d){ if(!S.cut || d===S.d){ setTpl(d); return; }
    if(JFSam.TPL[d].clip||JFSam.TPL[S.d].clip){ var od=S.d; /* 12/28 広告は人をずっと大きく置く：広告とほかの間では、それぞれの置き方を別に覚えておく（行って戻っても、動かした場所はそのまま） */
      histPush(); S.d=d; S.pos=JFSam.TPL[d].pos; S.size='big'; ['t','b'].forEach(function(q){ S.adj[q]={ dx:0, dy:0, s:1, r:0 }; }); delete S.adj.o; adSwap(od,d);
      if(S.sel&&d==='n'&&(S.sel==='t'||S.sel==='b')) S.sel=null; $('itC').disabled=d==='n'; histBtns(); if($('barMain')) ui(); return; }
    var o=opt(S.tpv||{ img:null, front:null }), keep={};
    ['p'].concat(S.ex.map(function(e){ return e.id; })).forEach(function(id){ var a=S.adj[id]; if(id==='p' && JFSam.isId(a)) return; keep[id]={ r:JFSam.pRect(S.cut,o,id,525,600).r, a:a||{ dx:0, dy:0, s:1, r:0 } }; });
    histPush(); S.d=d; S.pos=JFSam.TPL[d].pos; S.size='big';
    S.adj.t={ dx:0, dy:0, s:1, r:0 }; S.adj.b={ dx:0, dy:0, s:1, r:0 }; delete S.adj.o;
    S.adj.p={ dx:0, dy:0, s:1, r:0 }; var o2=opt(S.tpv||{ img:null, front:null }); o2.adj={};
    Object.keys(keep).forEach(function(id){ var k=keep[id], b=JFSam.pRect(S.cut,o2,id,525,600).r, n={ dx:((k.r[0]+k.r[2]/2)-(b[0]+b[2]/2))/525, dy:((k.r[1]+k.r[3]/2)-(b[1]+b[3]/2))/600, s:k.r[3]/Math.max(1e-6,b[3]), r:k.a.r||0 }; if(k.a.f) n.f=true; S.adj[id]=n; });
    if(S.sel&&d==='n'&&(S.sel==='t'||S.sel==='b')) S.sel=null; $('itC').disabled=d==='n'; histBtns(); if($('barMain')) ui(); }
  // 12/28 色：家族・2人・子供のデザイン（grad）は、同じ3つのボタンがグラデーション（朝焼け・夕空・虹）になる
  //   お客さまが色を押すまでは、デザインごとの初めの色（c0。侍は赤）。押した後（S.cs）は、デザインを替えてもその色のまま
  function colOf(d){ return S.cs ? S.c : (JFSam.TPL[d].c0||'red'); }
  var SWG={ red:['linear-gradient(135deg,#FF7A6B,#FFB067 55%,#FFE07A)','cSun'], blue:['linear-gradient(135deg,#FF9CC8,#B9A2FF 50%,#7CC4FF)','cEve'], green:['linear-gradient(135deg,#F3AEB6,#F7DC9C 40%,#A8D8D2 70%,#C3B3E8)','cRain'] }, SWS={ red:['#E00010','cRed'], blue:['#0060E0','cBlue'], green:['#00A030','cGreen'] };
  // 雑誌・ストリート・レトロ・シンプル：3つのボタンは、そのデザインの色 1〜3（1＝初めの色）
  var DSW={ A:['#C9BBA8','#A9B6C4','#D3AFAA'], B:['#B4B4B2','#4A4A4C','#C4B6A2'], C:['#8A2F2D','#1E4A3C','#23345E'], D:['#A9B5BD','#C6B08F','#C79E98'], E:['#BB9068','#A5583B','#77795A'], F:['#2A2A2C','#24314F','#4B352A'], l:['#D9CFC3','#B9C9D9','#C5D0BC'], m:['#B3232B','#22375F','#1F4D3F'], o:['#C9B8E8','#F3BCAE','#B5DCCB'], q:['#2B2740','#D8322A','#2349C8'], r:['#E8472B','#2F6BE8','#12936B'], s:['#D7F23C','#FF86B3','#6CCBFF'], t:['#EE8A3C','#3E93A0','#E27396'], u:['#8CC7C4','#F2B84B','#F4A58A'], v:['#E8743B','#B8446B','#4C8A62'], w:['#E9B8A6','#B7CBE3','#C2D3B4'], x:['#C7D6C4','#F0C2B8','#BCD0E6'], y:['#A9CBE8','#F3C3CF','#F0D78C'] }, CI={ red:0, blue:1, green:2 };
  function swatch(){ var g=JFSam.TPL[S.d].grad, w=DSW[S.d]; [].forEach.call($('cc').children,function(b){ var n=CI[b.dataset.c], v=w ? [w[n],'cV'+(n+1)] : (g?SWG:SWS)[b.dataset.c], t=b.querySelector('[data-t]'); b.querySelector('.dot').style.background=v[0]; t.setAttribute('data-t',v[1]); t.textContent=T(v[1]); }); mark('cc','c'); }
  function autoC(){ S.c=colOf(S.d); swatch(); }
  function mark(box,key){ [].forEach.call($(box).children,function(k){ if(k.tagName!=='P') k.setAttribute('aria-pressed', k.dataset[key]===S[key]); }); }
  // 12/28 運営「ジャンルで分けて選びやすくわかりやすく見やすく」：上のボタンでジャンルを選ぶ。見本の絵には、このお客さまの写真を入れて出す
  var GEN=[['gAll',''],['gSam','nabcdefg'],['gAd','ABCDEF'],['gMag','lmo'],['gStr','qrs'],['gRet','tuv'],['gSim','wxy'],['gFam','hi'],['gDuo','j'],['gKid','k'],['gKit','']], GN='gAll', THN=0;
  var DNAME={ h:'FAMILY A', i:'FAMILY B', j:'DUO', k:'TOKYO KID' };
  function designs(){
    var td=$('td'), gs=$('gens'); td.innerHTML=''; gs.innerHTML='';
    // 4人以上（AI が見つけた顔が JFSam.GROUP_MIN 以上）の写真だけ、大人数用の F・G も出す。3人以下は A〜E のまま
    var many=S.cut && (S.cut.faces||[]).length>=JFSam.GROUP_MIN;
    if(!many && JFSam.TPL[S.d].group) setTpl('a');
    var ab=document.createElement('button'); ab.type='button'; ab.id='autoBack'; ab.textContent=T('autoBack'); ab.onclick=function(){ autoOpen(true); }; gs.appendChild(ab);
    GEN.forEach(function(g){ var b=document.createElement('button'); b.type='button'; b.dataset.g=g[0]; b.textContent=T(g[0]); b.setAttribute('aria-pressed',g[0]===GN); b.onclick=function(){ GN=g[0]; designs(); $('sheet').scrollTop=0; }; gs.appendChild(b); });
    if(GN==='gKit'){ kitList(); return; } kitStop();
    GEN.forEach(function(g){ if(!g[1] || (GN!=='gAll' && GN!==g[0])) return;
      if(GN==='gAll'){ var hh=document.createElement('p'); hh.className='dgh'; hh.textContent=T(g[0]); td.appendChild(hh); }
      g[1].split('').forEach(function(d,i){ if(JFSam.TPL[d].group && !many) return;
        var b=document.createElement('button'); b.dataset.d=d; b.setAttribute('aria-pressed', d===S.d);
        var cv=document.createElement('canvas'); cv.width=288; cv.height=330; b.appendChild(cv);
        b.appendChild(document.createTextNode(d==='n' ? T('none') : DNAME[d] || (g[0]==='gSam' ? String.fromCharCode(64+i) : T(g[0])+' '+(i+1))));
        b.onclick=function(){ setTplKeep(d); autoC(); mark('td','d'); paint(); };
        td.appendChild(b); }); });
    thumbD();
  }
  // ---- 2026-12-29 運営「タブレットでデザインしたい／そこら辺はこっちで選ぶから」：採用した案（canvas で描く124件）を、開いている写真で一覧に出す ----
  //   描くのは kit/host.html の枠（でざいんの kit.js と g*.js をそのまま読む。道具\kitを写す.py で写した物）。この画面は一覧に札を1つ足すだけ（二つ目の一覧は作らない）
  //   1件ずつ順に描く（1件 約0.5秒・重い案は後ろ）。見えた所から描く。押すと大きく見て、保存できる。編集の画面には入らない（人を動かす・字を直すは、この作りの案ではまだ出来ない）
  // 下・左右が切れた写真では、切れ目が浮く案を出さない（12/29 運営「切れ目が変なところで見えているのがダメ」）。浮くかどうかは描いた絵で判定する（kit の kireMiru）。
  //   江崎さんの下が切れた3枚で浮いた案（KIRE）は後ろに回して描く＝消えても、見ている所の並びが動かない
  var KIRE=[116,118,207,241,252,254,255,261,265,270,290,298,314,321,400,408,412,419,430,432,435,442,443,444,446,448,454,465];
  var KIT={ fr:null, ids:[], fuda:{}, cut:null, P:null, th:{}, q:[], run:false, io:null, my:0 };
  function kitFrame(){ return KIT.fr || (KIT.fr=new Promise(function(ok,ng){ var f=document.createElement('iframe'); f.style.cssText='position:fixed;left:-9999px;top:0;width:10px;height:10px;border:0;opacity:0;pointer-events:none'; /* 隠す（display:none）にすると中の時計が遅くなり、描くのが1件4秒になった */ f.tabIndex=-1; f.setAttribute('aria-hidden','true'); f.src='kit/host.html';
      f.onload=function(){ var w=f.contentWindow; if(w && w.kitDraw) ok(w); else ng(new Error('kit')); }; f.onerror=function(){ ng(new Error('kit')); }; document.body.appendChild(f); })
    .then(async function(w){ KIT.fuda=await (await fetch('kit/fuda.json')).json(); KIT.ids=Object.keys(KIT.fuda).map(Number).filter(function(i){ return w.D2[i]; }).sort(function(a,b){ return (KIT.fuda[a].h?1:0)-(KIT.fuda[b].h?1:0) || a-b; }); return w; })
    .catch(function(e){ KIT.fr=null; throw e; })); }
  // 開いている写真の人を、案が受け取る形にする：切り抜いた絵（顔の幅が186画素の2倍になる大きさ）と、顔の中心・絵の幅と高さ
  //   顔は顔の目印（JFAI.faceIn）から：幅＝目印の箱の幅×0.88・中心＝箱の中心（江崎さんの8枚で測った。見つからない時は肌の塊の四角から見込む＝幅0.39×√(幅×高さ)）
  function kitP(){ var cut=S.cut; if(KIT.cut===cut && KIT.P) return KIT.P; KIT.cut=cut; KIT.th={}; return KIT.P=(async function(){
    var W=cut.rgba.width, H=cut.rgba.height, b0=cut.bbox||JFSam.bbox(cut.rgba), bb={ x0:b0.x, y0:b0.y, x1:b0.x+b0.w-1, y1:b0.y+b0.h-1, mx:b0.x+b0.mx }, a=document.createElement('canvas'); a.width=W; a.height=H;
    a.getContext('2d').putImageData(cut.rgba instanceof ImageData ? cut.rgba : new ImageData(new Uint8ClampedArray(cut.rgba.data.buffer,cut.rgba.data.byteOffset,W*H*4),W,H),0,0);
    var f=(cut.faces||[]).slice().sort(function(p,q){ return (q.x1-q.x0)*(q.y1-q.y0)-(p.x1-p.x0)*(p.y1-p.y0); })[0], fw, fx, fy, how='形から';
    if(f){ var w=f.x1-f.x0, h=f.y1-f.y0; fw=0.39*Math.sqrt(w*h); fx=f.x0+0.435*w; fy=f.y0+0.39*h; how='肌の塊';
      try{ var s=Math.round(Math.max(w,h)*1.5), x0=Math.max(0,Math.round((f.x0+f.x1)/2-s/2)), y0=Math.max(0,Math.round((f.y0+f.y1)/2-s/2)), cw=Math.min(W-x0,s), ch=Math.min(H-y0,s), c=document.createElement('canvas'); c.width=cw; c.height=ch;
        var x=c.getContext('2d',{ willReadFrequently:true }); x.fillStyle='#8a8a8a'; x.fillRect(0,0,cw,ch); x.drawImage(a,-x0,-y0);
        var L=window.JFAI && JFAI.faceIn ? await JFAI.faceIn(x.getImageData(0,0,cw,ch)) : null, m=L&&L[0];
        if(m && m.x1-m.x0>8){ fw=0.88*(m.x1-m.x0); fx=x0+(m.x0+m.x1)/2; fy=y0+(m.y0+m.y1)/2; how='顔の目印'; } }catch(e){} }
    else { fw=Math.max(20,bb.w*0.22); fx=bb.mx; fy=bb.y0+fw*0.9; }
    var bw=bb.x1-bb.x0+1, bh=bb.y1-bb.y0+1, k=186/fw, K2=Math.min(2*k, 5600/Math.max(bw,bh)), o=document.createElement('canvas'); o.width=Math.max(2,Math.round(bw*K2)); o.height=Math.max(2,Math.round(bh*K2));
    var ox=o.getContext('2d'); ox.imageSmoothingQuality='high'; ox.drawImage(a,bb.x0,bb.y0,bw,bh,0,0,o.width,o.height); a.width=a.height=1;
    var blob=await new Promise(function(ok){ o.toBlob(ok,'image/png'); }), im=new Image(); im.src=URL.createObjectURL(blob); await im.decode(); o.width=o.height=1;
    var who={ img:im, b:[(fx-bb.x0)*k,(fy-bb.y0)*k,bw*k,bh*k,186], cut:{ l:bb.x0<=2, r:bb.x1>=W-3, b:bb.y1>=H-3 }, how:how, fw:Math.round(fw) }; window.__kitP={ b:who.b.map(Math.round), cut:who.cut, how:how, fw:who.fw, img:[im.naturalWidth,im.naturalHeight] }; return who; })(); }
  function kitStop(){ KIT.my++; KIT.q=[]; if(KIT.io){ KIT.io.disconnect(); KIT.io=null; } }
  async function kitRun(){ if(KIT.run) return; KIT.run=true; try{ while(KIT.q.length){ var my=KIT.my, b=KIT.q.shift(), id=+b.dataset.k; if(!b.isConnected) continue;
      try{ var w=await kitFrame(), who=await kitP(); if(my!==KIT.my) continue; var t=performance.now(), r=await w.kitDraw(id,who), cv=b.firstChild, x=cv.getContext('2d'); x.imageSmoothingQuality='high'; x.drawImage(r.canvas,0,0,cv.width,cv.height); KIT.th[id]={ ms:Math.round(performance.now()-t), kire:r.kire, miss:r.miss }; b.dataset.ok='1'; if(r.kire){ b.hidden=true; b.dataset.kire=r.kire; } }
      catch(e){ b.dataset.ok='0'; b.title=String(e&&e.message||e); }
      await frame(); } } finally{ KIT.run=false; window.__kit={ n:Object.keys(KIT.th).length, th:KIT.th }; } }
  async function kitList(){ kitStop(); var my=KIT.my, td=$('td'), p=document.createElement('p'); p.className='dgh'; p.id='kitH'; p.textContent=T('kitWait'); td.appendChild(p);
    try{ await kitFrame(); }catch(e){ p.textContent=T('kitFail'); return; } if(my!==KIT.my || GN!=='gKit') return; p.textContent=T('gKit');
    KIT.io=new IntersectionObserver(function(es){ es.forEach(function(e){ if(!e.isIntersecting) return; KIT.io.unobserve(e.target); KIT.q.push(e.target); }); kitRun(); },{ root:null, rootMargin:'300px' });
    var who=await kitP(); if(my!==KIT.my || GN!=='gKit') return; var cutE=who.cut.b||who.cut.l||who.cut.r, ids=cutE ? KIT.ids.filter(function(i){ return KIRE.indexOf(i)<0; }).concat(KIT.ids.filter(function(i){ return KIRE.indexOf(i)>=0; })) : KIT.ids;
    ids.forEach(function(id){ var b=document.createElement('button'); b.type='button'; b.className='kt'; b.dataset.k=id; b.setAttribute('aria-label',T('gKit')+' '+id); var cv=document.createElement('canvas'); cv.width=250; cv.height=372; b.appendChild(cv);
      b.onclick=function(){ kitBig(id); }; td.appendChild(b); KIT.io.observe(b); }); }
  // 押した1件を大きく見る。［保存する］は 1000×1486 の JPEG（グッズに合わせた大きさは、作る物が決まってから）
  async function kitBig(id){ var v=$('kitV'), cv=$('kitC'); v.hidden=false; v.dataset.k=id; $('kitMsg').textContent=T('kitWait'); $('kitSave').disabled=true; var x=cv.getContext('2d'); x.clearRect(0,0,1000,1486);
    try{ var w=await kitFrame(), who=await kitP(), r=await w.kitDraw(id,who); if(v.hidden || +v.dataset.k!==id) return; x.drawImage(r.canvas,0,0); $('kitMsg').textContent=''; $('kitSave').disabled=false; window.__kitBig={ id:id, kire:r.kire }; }
    catch(e){ $('kitMsg').textContent=T('kitFail'); } }
  $('kitBack').onclick=function(){ $('kitV').hidden=true; };
  $('kitSave').onclick=async function(){ var blob=await new Promise(function(ok){ $('kitC').toBlob(ok,'image/jpeg',0.95); }) /* 12/29 運営「背景透過が必要ないデザインはJPEG」（でざいん経由）。この作りの案は紙を全面に塗る＝透明が無い。工房が JPEG を受けるかは未確認 */, d=new Date(), p=function(x){ return (x<10?'0':'')+x; }, nm='samurai_'+d.getFullYear()+p(d.getMonth()+1)+p(d.getDate())+'_'+p(d.getHours())+p(d.getMinutes())+p(d.getSeconds())+'_'+$('kitV').dataset.k+'.jpg', file=new File([blob],nm,{ type:'image/jpeg' });
    function dl(){ var a=document.createElement('a'); a.href=URL.createObjectURL(file); a.download=nm; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); },4000); }
    if(navigator.canShare && navigator.canShare({ files:[file] })){ try{ await navigator.share({ files:[file] }); }catch(e){ if(!(e && e.name==='AbortError')) dl(); } } else dl(); };
  // 小さくした切り抜き（見本の絵に使う）
  function miniCut(cut,px){ var W=cut.rgba.width, H=cut.rgba.height, k=Math.min(1,px/Math.max(W,H)), a=document.createElement('canvas'), z=document.createElement('canvas');
    a.width=W; a.height=H; a.getContext('2d').putImageData(cut.rgba instanceof ImageData ? cut.rgba : new ImageData(new Uint8ClampedArray(cut.rgba.data.buffer,cut.rgba.data.byteOffset,W*H*4),W,H),0,0); /* 覚えた切り抜き・足した切り抜きは ImageData でないことがある */ z.width=Math.round(W*k); z.height=Math.round(H*k); var zx=z.getContext('2d',{ willReadFrequently:true }); zx.imageSmoothingQuality='high'; zx.drawImage(a,0,0,z.width,z.height);
    var mn={ rgba:zx.getImageData(0,0,z.width,z.height), info:cut.info, faces:(cut.faces||[]).map(function(f){ var q=Object.assign({},f); ['x0','x1','y0','y1'].forEach(function(n){ q[n]=Math.round(f[n]*k); }); return q; }) }; mn.bbox=JFSam.bbox(mn.rgba); a.width=a.height=1; return mn; }
  // ---- 12/29 運営「テンプレートとして自動作成してそこからデザインを変更できるように」（画面の案 A を了承）----
  //   写真を開くと、このお客さまの写真で出来上がりを4枚ずつ並べる。押した1枚がそのまま編集の画面に出る（変える所は今まで通り）
  //   中身はデザイン（TPL）と人の絵（FILTERS）の組。新しい絵は持たない＝元は1つ。合わない組（顔が切れる・字が顔にかかる・人が小さすぎる・はみ出す）は後ろへ回す（消さない）
  // 12-29 運営「3択で提案／そこからさらにおススメ／選択して飛べるように／修正は既存のUIで／一覧で全部見られるように」：
  //   ① 感じの違う3つ → 押すと ② 押した物＋近い3つ → どれか押すと、今までの編集の画面へ。直す画面は新しく作らない。どちらからも［デザインの一覧を見る］
  var AUTO={ on:false, again:false, L:[], at:0, my:0, near:null };
  // 感じ（ジャンル）：板のジャンル GEN と同じ物を使う。家族・2人・子供は、人数で分かれているだけなので1つの感じとして扱う
  function famOf(d){ if('hijk'.indexOf(d)>=0) return 'gFam'; var g=GEN.filter(function(x){ return x[1].indexOf(d)>=0; })[0]; return g?g[0]:''; }
  function famAll(d){ return 'hijk'.indexOf(d)>=0 ? (people()>1?'hij':'k') : (GEN.filter(function(x){ return x[1].indexOf(d)>=0; })[0]||['',''])[1]; }
  // 3つずつ、感じが重ならないように並べ替える（合わない物は後ろのまま）
  function autoThree(a){ var r=a.slice(), o=[]; while(r.length){ var u={}; for(var k=0;k<3&&r.length;k++){ var i=r.findIndex(function(q){ return !u[famOf(q.d)]; }); if(i<0) i=0; var q=r.splice(i,1)[0]; u[famOf(q.d)]=1; o.push(q); } } return o; }
  // u（SAMURAI FOR A DAY）は入れない（「1日侍とかよくわからん」）。［全部のデザイン］には前のまま残る
  var AUTOL={ 1:[['b','dot'],['m','kage'],['s','comic'],['A','plane'], ['q','poly'],['t','comic'],['a','dot'],['C','plane'], ['w','poly'],['d','kage'],['l','plane'],['r','comic']],
    2:[['j','plane'],['b','dot'],['s','comic'],['m','kage'], ['q','poly'],['t','comic'],['w','plane'],['h','dot'], ['C','plane'],['d','kage'],['o','poly'],['v','comic']],
    3:[['b','plane'],['s','dot'],['w','comic'],['m','kage'], ['h','poly'],['t','comic'],['q','dot'],['C','plane'], ['i','plane'],['d','kage'],['o','poly'],['v','comic']],
    4:[['f','plane'],['g','dot'],['b','comic'],['m','kage'], ['h','poly'],['i','plane'],['s','dot'],['t','comic'], ['C','plane'],['w','poly'],['q','kage'],['v','comic']] };
  function people(){ return Math.max(1,(S.cut.faces||[]).length)+S.ex.length; }
  // そのデザインの初めの形にする（写真を開いた時と同じ置き方）
  function startWith(d){ setTpl(d); if(S.ex.length){ S.ex.forEach(function(e,i){ S.adj[e.id]=exAdj0(i); fitIn(e.id); }); if(JFSam.TPL[S.d].clip) adPlace(); } S.c=colOf(d); }
  // 合わない度合い（0＝合う）。画面 525x600 で見る
  async function autoBad(d){ var L=JFSam.TPL[d], R=JFSam.pRect(S.cut,opt({ img:null, front:null }),'p',525,600).r, bb=S.cut.bbox, k=R[2]/bb.w, C=L.clip||[0,0,525,600], bad=0;
    var inn=function(x,y,w,h){ var a=Math.max(0,Math.min(x+w,C[0]+C[2])-Math.max(x,C[0])), b=Math.max(0,Math.min(y+h,C[1]+C[3])-Math.max(y,C[1])); return a*b/Math.max(1,w*h); };
    if(R[3]<0.42*600) bad+=2; if(!L.clip && inn(R[0],R[1],R[2],R[3])<0.88) bad+=3;
    var fs=(S.cut.faces||[]), fr=null; if(fs.length && L.front==='white' && !L.head){ var im=await img('tpl/frth_'+(L.src||d)+(L.frOne?'':'_'+colOf(d))+'.png'), c=document.createElement('canvas'); c.width=525; c.height=600; fr=c.getContext('2d',{ willReadFrequently:true }); fr.drawImage(im,0,0,525,600); }
    fs.forEach(function(f){ var x=R[0]+(f.x0-bb.x)*k, y=R[1]+(f.y0-bb.y)*k, w=(f.x1-f.x0+1)*k, h=(f.y1-f.y0+1)*k; if(inn(x,y,w,h)<0.95) bad+=10;
      if(fr && w>=1 && h>=1){ var q=fr.getImageData(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h))).data, n=0; for(var i=3;i<q.length;i+=4) if(q[i]>128) n++; if(n>0.06*q.length/4) bad+=10; } });
    return bad; }
  function autoShow(on){ AUTO.on=on; $('auto').hidden=!on; document.body.classList.toggle('narabe',on); if(!on) AUTO.my++; }
  // 今の形を控えて、試しに d にして fn を呼び、元に戻す（待たずに終わる所だけ）
  function autoTry(d,fn){ var z={ d:S.d, c:S.c, pos:S.pos, size:S.size, adj:S.adj, sel:S.sel }, u=UNDO, r=REDO, q=NUD, v; try{ startWith(d); v=fn(); } finally{ S.d=z.d; S.c=z.c; S.pos=z.pos; S.size=z.size; S.adj=z.adj; S.sel=z.sel; UNDO=u; REDO=r; NUD=q; $('itC').disabled=S.d==='n'; histBtns(); ui(); } return v; }
  async function autoOpen(again){ /* 編集からのぞいただけの時は、選ばずに戻ると前の道（近い物・3つ・一覧）をそのまま覚えている */ AUTO.bk=again?{ L:AUTO.L, at:AUTO.at, near:AUTO.near, cut:AUTO.cut, pn:AUTO.pn, kp:AUTO.kp, again:false }:null; AUTO.again=!!again; AUTO.kp=false; AUTO.cut=S.cut; AUTO.pn=people(); AUTO.at=0; AUTO.L=[]; AUTO.near=null; autoText(); autoShow(true); sheet(null); var my=++AUTO.my, n=Math.min(4,people()), L=AUTOL[(S.cut.faces||[]).length>=JFSam.GROUP_MIN?4:Math.min(3,n)], a=[];
    AUTO.mini={ p:miniCut(S.cut,1000), ex:S.ex.map(function(e){ return Object.assign({},e,{ cut:miniCut(e.cut,1000) }); }) };
    autoCards([null,null,null]);
    for(var i=0;i<L.length;i++){ var bad=0; try{ bad=await autoTry(L[i][0],function(){ return autoBad(L[i][0]); }); }catch(e){} if(my!==AUTO.my) return; a.push({ d:L[i][0], f:L[i][1], bad:bad, i:i }); }
    a.sort(function(x,y){ return x.bad-y.bad || x.i-y.i; }); AUTO.L=autoThree(a); autoDraw(); }
  // 編集の［もどる］：この写真で並べた画面があれば、そこへ戻る。作った物は残し、選び直しても引き継ぐ（kp）。人を足した・減らした時は3つから並べ直す。無ければ（続きから開いた時）false＝写真の一覧へ
  function autoRet(){ if(!S.cut || AUTO.cut!==S.cut || !AUTO.L.length) return false; txClean(); TXE=null; brushOff(); vzReset(); $('menu').hidden=true;
    if(AUTO.pn!==people()){ autoOpen(false); AUTO.kp=true; return true; }
    AUTO.again=false; AUTO.kp=true; AUTO.mini={ p:miniCut(S.cut,1000), ex:S.ex.map(function(e){ return Object.assign({},e,{ cut:miniCut(e.cut,1000) }); }) }; autoText(); autoShow(true); sheet(null); AUTO.t=Date.now(); autoDraw(); return true; }
  function autoText(){ var n=!!AUTO.near; [['autoH',n?'autoT2':'autoT'],['autoMore',n?'autoRe':'autoMore']].forEach(function(x){ $(x[0]).setAttribute('data-t',x[1]); $(x[0]).textContent=T(x[1]); }); $('auto').classList.toggle('near',n); }
  // 近い物：同じ感じのデザインを、押した物と同じ人の絵で3つ。足りない分は、同じデザインで人の絵を替えた物。合わない物（顔が切れる など）は出さない
  async function autoNear(q){ AUTO.near=[q]; AUTO.t=Date.now(); autoText(); autoCards([q,null,null,null]); var my=++AUTO.my, many=(S.cut.faces||[]).length>=JFSam.GROUP_MIN, c=famAll(q.d).split('').filter(function(d){ return d!==q.d && 'nu'.indexOf(d)<0 && (!JFSam.TPL[d].group || many); }), a=[];
    for(var i=0;i<c.length;i++){ var bad=10; try{ bad=await autoTry(c[i],function(){ return autoBad(c[i]); }); }catch(e){} if(my!==AUTO.my) return; if(bad<10) a.push({ d:c[i], f:q.f, bad:bad, i:i }); }
    a.sort(function(x,y){ return x.bad-y.bad || x.i-y.i; }); a=a.slice(0,3); ['plane','dot','comic','poly','kage'].forEach(function(f){ if(a.length<3 && f!==q.f) a.push({ d:q.d, f:f }); });
    AUTO.near=[q].concat(a); autoDraw(); }
  function autoCards(p){ var G=$('autoG'); G.innerHTML=''; p.forEach(function(q,i){ var b=document.createElement('button'), c=document.createElement('canvas'); b.type='button'; c.width=700; c.height=800; b.appendChild(c); b.disabled=!q; b.className='wait'; b.setAttribute('aria-label',T('dDesign')+' '+(AUTO.near?i+1:AUTO.at+i+1)); if(q){ b.dataset.d=q.d; b.dataset.f=q.f; b.onclick=function(){ if(!AUTO.near) autoNear(q); else if(Date.now()-AUTO.t>500) autoPick(q); /* すばやく2回押しても、近い物の画面を飛ばさない */ }; var k=AUTO.near?(i?'':'autoSel'):famOf(q.d)==='gFam'&&people()<2?'gKid':famOf(q.d); if(k){ var s=document.createElement('span'); s.setAttribute('data-t',k); s.textContent=T(k); b.appendChild(s); } if(AUTO.near && !i) b.setAttribute('aria-current','true'); } G.appendChild(b); }); }
  async function autoDraw(){ var my=++AUTO.my, p=AUTO.near||AUTO.L.slice(AUTO.at,AUTO.at+3); autoCards(p); var bs=[].slice.call($('autoG').children);
    for(var i=0;i<p.length;i++){ await frame(); if(my!==AUTO.my) return; var d=p[i].d, L=JFSam.TPL[d], kk=(L.src||d)+'_';
      try{ var c0=colOf(d), t={ img:await img('tpl/pv2_'+kk+c0+'.png').catch(function(){ return img('tpl/pv3_'+kk+c0+'.png'); }), front:L.front==='white'?await img('tpl/frpv3_'+(L.src||d)+(L.frOne?'':'_'+c0)+'.png'):null, num:L.date?await img('tpl/num.png'):null }; if(my!==AUTO.my) return;
        var o=autoTry(d,function(){ var q=opt(t); q.adj=JSON.parse(JSON.stringify(S.adj)); return q; }); o.tx=[]; o.filter=p[i].f; o.ex=AUTO.mini.ex;
        bs[i].firstChild.getContext('2d').drawImage(JFSam.compose(AUTO.mini.p,o,700,800),0,0); }catch(e){ tm('並べる絵を作れませんでした：'+(e&&e.message||e)); }
      bs[i].className=''; } }
  async function autoPick(q){ var keep=AUTO.again||AUTO.kp; autoShow(false); if(!keep) startWith(q.d); else if(q.d!==S.d) setTplKeep(q.d); if(!keep || q.f!==S.filter) S.ara={}; S.filter=q.f; araBar(); autoC(); mark('td','d'); mark('th','f'); await paintW(); }
  function autoBackOne(){ AUTO.near=null; autoText(); autoDraw(); }   /* 近い物から、3つの画面へ戻る（同じ3つ） */
  $('autoMore').onclick=function(){ if(!AUTO.L.length) return; if(AUTO.near) return autoBackOne(); AUTO.at=(AUTO.at+3)%AUTO.L.length; autoDraw(); };
  $('autoAll').onclick=function(){ GN='gAll'; autoShow(false); sheet('D'); };
  // 粗さのつまみ：ドットとポリゴンの時だけ出す。動かしている間は、いちばん新しい所だけを描く（途中の分はためない）
  function araBar(){ var on=S.filter==='dot'||S.filter==='poly'; $('araB').hidden=!on; if(on) $('araS').value=(S.ara||{})[S.filter]|0; }
  var ARA=0;
  $('araS').oninput=async function(){ S.ara=S.ara||{}; S.ara[S.filter]=+$('araS').value; if(ARA){ ARA=2; return; } ARA=1; try{ do{ ARA=1; await frame(); await paint(); } while(ARA===2); } finally{ ARA=0; } };
  // 人の絵を作るのに時間がかかる時は、進み具合の札を出す（作ってあればすぐ）
  async function paintW(){ var w=[S.cut].concat(S.ex.map(function(e){ return e.cut; })).some(function(c){ return S.filter!=='plane' && !(c._f&&(c._f[fKey()]||c._f[fKey()+'|m'])); }), W=w?waiter():null; if(W){ W.set(0.4,T('wFin')); await frame(); } try{ await paint(); } finally{ if(W) W.done(); } }
  // 見本の絵：小さくした切り抜きを1回だけ作って、見えているジャンルの分だけ描く。デザインの板が開いている時だけ（ほかの時は開いた時に描く）
  async function thumbD(){ var my=++THN, cut=S.cut; if(!cut || SH!=='D') return; await frame(); if(my!==THN) return;
    var mn=miniCut(cut,560);
    var bs=[].slice.call($('td').querySelectorAll('button'));
    for(var i=0;i<bs.length;i++){ var d=bs[i].dataset.d, L=JFSam.TPL[d], c=colOf(d), kk=(L.src||d)+'_'+c, o={ d:d, filter:fKey(), pos:L.pos||'center', size:'big', date:dayDot(), adj:{} };
      try{ if(d==='n') o.fitAll=true; /* 12/18 運営「なしの絵で人がはみ出している」：人の全体が入る大きさ */
        else { var q=await Promise.all([img('tpl/th_'+kk+'.png'), L.front==='white' ? img('tpl/frth_'+(L.src||d)+(L.frOne?'':'_'+c)+'.png') : null, L.date ? img('tpl/num.png') : null]); o.img=q[0]; o.front=q[1]; o.num=q[2]; }
        if(my!==THN) return; var x=bs[i].firstChild.getContext('2d'); x.clearRect(0,0,288,330); x.drawImage(JFSam.compose(mn,o,288,330),0,0); }catch(e){}
      if(i%3===2){ await frame(); if(my!==THN) return; } } }
  var painting=0;
  async function paint(){ drSoon(); var my=++painting; var t=await tplImgs(false); if(my!==painting) return; S.tpv=t; var c=JFSam.compose(S.cut,opt(t),1575,1800); var x=$('pv').getContext('2d'); x.clearRect(0,0,1575,1800); /* 12/15 運営「テンプレートも画質よく」：さらに1.5倍（タブレットの画面の細かさに合わせる） */ x.drawImage(c,0,0); /* 12/15 運営「画質悪くなってる」：画面の絵を2倍の細かさに（前は 525x600 を引きのばしていた） */ frameDraw(); }
  $('cc').onclick=function(e){ var b=e.target.closest('button'); if(!b) return; S.c=b.dataset.c; S.cs=true; mark('cc','c'); designs(); paint(); };

  // ---- なぞって消す（2人以上写っている時だけ）----
  //   切り抜きの不透明な所をつながった塊に分け、人くらいの大きさの塊が2つ以上なら、下の帯に［なぞって消す］を出す。
  //   なぞった線が触れた塊を、まるごと消す（線の形に消すのではない）。手や刀は、その人の塊の一部として一緒に消える。
  //   人の外わく（bbox）は消す前のままにして、人を動かさない。元に戻す＝1つ前へ・全部もどす（右上の［…］）＝初めの切り抜きへ
  var ER = null;
  function eraseSetup(){
    var cut=S.cut, w=cut.rgba.width, h=cut.rgba.height, d=cut.rgba.data, n=w*h, lab=new Int32Array(n), sizes=[0], st=new Int32Array(n);
    for(var s=0;s<n;s++){ if(lab[s]||d[s*4+3]<=128) continue; var L=sizes.length, sp=0, c=0; lab[s]=L; st[sp++]=s;
      while(sp){ var p=st[--sp], x=p%w; c++;
        if(x>0&&!lab[p-1]&&d[(p-1)*4+3]>128){lab[p-1]=L;st[sp++]=p-1;} if(x<w-1&&!lab[p+1]&&d[(p+1)*4+3]>128){lab[p+1]=L;st[sp++]=p+1;}
        if(p>=w&&!lab[p-w]&&d[(p-w)*4+3]>128){lab[p-w]=L;st[sp++]=p-w;} if(p<n-w&&!lab[p+w]&&d[(p+w)*4+3]>128){lab[p+w]=L;st[sp++]=p+w;} }
      sizes.push(c); }
    var big=0; for(var i=1;i<sizes.length;i++) if(sizes[i]>big) big=sizes[i];
    var people=0; for(i=1;i<sizes.length;i++) if(sizes[i]>=0.02*big) people++;
    ER={ lab:lab, sizes:sizes, orig:cutAlpha(), on:false }; ER.cur=ER.orig; ER.people=people; S.cut._al=ER; CUTS=[S.cut];
    S.sel=null; moveReset(); eraseMode(false);
  }
  function cutAlpha(c){ var d=(c||S.cut).rgba.data, a=new Uint8Array(d.length/4); for(var i=0;i<a.length;i++) a[i]=d[i*4+3]; return a; }
  function setAlpha(a,c){ c=c||S.cut; var d=c.rgba.data; for(var i=0;i<a.length;i++) d[i*4+3]=a[i]; c._f={}; }
  // 12/16 台帳20番：消しゴムで変えた透け具合は、切り抜き（人）ごとに c._al={orig, cur}。最初の人は ER と同じ物。CUTS＝変えたことのある切り抜き
  var CUTS=[];
  function alSnap(){ var m=new Map(); CUTS.forEach(function(c){ m.set(c,c._al.cur); }); return m; }
  function alRestore(m){ CUTS.forEach(function(c){ var t=(m&&m.get(c))||c._al.orig; if(t!==c._al.cur){ setAlpha(t,c); c._al.cur=t; } }); }
  function eraseMode(on){ if(!ER) return; ER.on=on; if(on){ S.sel=null; sheet(null); } $('pvw').classList.toggle('erase',on); $('pvd').getContext('2d').clearRect(0,0,525,600); eraseMsg(''); ui(); }
  function eraseMsg(t){ $('ersMsg').textContent = t || T('erMsg'); }
  // 仕上げの絵（525x600）の点 → 切り抜きの点（gousei.js の compose と同じ置き方。人を回している時は、回す前の向きに戻してから）
  function toCut(px,py){ var bb=S.cut.bbox, P=JFSam.place(S.cut,{ d:S.d, pos:S.pos, size:S.size, adj:S.adj },525,600), sc=P.scale, a=(S.adj.p&&S.adj.p.r)||0;
    if(a){ var cx=P.dx+P.dw/2, cy=P.dy+P.dh/2, ex=px-cx, ey=py-cy, c=Math.cos(-a), s=Math.sin(-a); px=cx+ex*c-ey*s; py=cy+ex*s+ey*c; }
    if(S.adj.p&&S.adj.p.f) px=2*P.dx+P.dw-px; // 左右反転
    return { x:bb.x+(px-P.dx)/sc, y:bb.y+(py-P.dy)/sc, sc:sc }; }
  // 画面の点 → 仕上げの絵の点（525x600）。絵の外の点もそのまま返す（枠の丸は絵の外にも出るため）
  function pt(e){ var r=$('pvd').getBoundingClientRect(); return [ (e.clientX-r.left)*525/r.width, (e.clientY-r.top)*600/r.height ]; }
  function cap(el,e){ try{ el.setPointerCapture(e.pointerId); }catch(x){} }
  (function(){
    var cv=$('pvd'), cx=cv.getContext('2d'), pts=null;
    function draw(){ cx.clearRect(0,0,525,600); if(!pts||!pts.length) return; cx.strokeStyle='rgba(240,70,70,.55)'; cx.lineWidth=26; cx.lineCap='round'; cx.lineJoin='round';
      cx.beginPath(); cx.moveTo(pts[0][0],pts[0][1]); for(var i=1;i<pts.length;i++) cx.lineTo(pts[i][0],pts[i][1]); if(pts.length===1) cx.lineTo(pts[0][0]+0.1,pts[0][1]); cx.stroke(); }
    cv.addEventListener('pointerdown',function(e){ if(!ER||!ER.on) return; e.preventDefault(); cap(cv,e); pts=[pt(e)]; draw(); });
    cv.addEventListener('pointermove',function(e){ if(!pts) return; pts.push(pt(e)); draw(); });
    function up(){ if(!pts) return; var p=pts; pts=null; draw(); eraseAt(p); }
    cv.addEventListener('pointerup',up); cv.addEventListener('pointercancel',up);
  })();
  function eraseAt(pts){
    var w=S.cut.rgba.width, h=S.cut.rgba.height, hit={}, nHit=0, lab=ER.lab, cur=cutAlpha();
    // 線の太さ（26）の中にある塊を集める。線の点の間も埋めて調べる
    for(var k=0;k<pts.length;k++){ var a=pts[k], b=pts[k+1]||a, steps=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/4));
      for(var s=0;s<steps;s++){ var q=toCut(a[0]+(b[0]-a[0])*s/steps, a[1]+(b[1]-a[1])*s/steps), r=Math.max(1,Math.round(13/q.sc)), x0=Math.round(q.x), y0=Math.round(q.y);
        for(var y=y0-r;y<=y0+r;y+=Math.max(1,r>>2)) for(var x=x0-r;x<=x0+r;x+=Math.max(1,r>>2)){ if(x<0||y<0||x>=w||y>=h) continue; var i=y*w+x, L=lab[i]; if(L&&cur[i]>128&&!hit[L]){ hit[L]=1; nHit++; } } } }
    if(!nHit) return;
    // 人くらいの大きさの塊がいくつ消えるか（言葉に使う）。全部の人を消すことはしない
    var big=0, keepBig=0, hitBig=0; for(var L2=1;L2<ER.sizes.length;L2++){ if(ER.sizes[L2]>big) big=ER.sizes[L2]; }
    for(L2=1;L2<ER.sizes.length;L2++) if(ER.sizes[L2]>=0.02*big){ var alive=false; for(var j=0;j<cur.length && !alive;j+=97) if(lab[j]===L2&&cur[j]>128) alive=true; if(hit[L2]) hitBig++; else if(alive) keepBig++; }
    if(!keepBig){ eraseMsg(T('erAll')); return; }
    histPush();
    var na=new Uint8Array(cur), R=3;
    for(var i2=0;i2<na.length;i2++){ var L3=lab[i2]; if(L3&&hit[L3]) na[i2]=0; }
    // 塊のまわりの半透明のふち（塊に入っていない所）も、消した塊の近くなら消す
    for(var y2=0;y2<h;y2++) for(var x2=0;x2<w;x2++){ var p=y2*w+x2; if(lab[p]||!na[p]) continue; var nearHit=false, nearKeep=false;
      for(var yy=Math.max(0,y2-R);yy<=Math.min(h-1,y2+R);yy++) for(var xx=Math.max(0,x2-R);xx<=Math.min(w-1,x2+R);xx++){ var l=lab[yy*w+xx]; if(!l) continue; if(hit[l]) nearHit=true; else if(na[yy*w+xx]>128) nearKeep=true; }
      if(nearHit&&!nearKeep) na[p]=0; }
    setAlpha(na); ER.cur=na; eraseMsg(T('erN',{ n:hitBig||1 })); histBtns(); paint();
  }
  $('itErase').onclick=function(){ eraseMode(true); };
  $('okErase').onclick=function(){ eraseMode(false); };

  // ---- 元に戻す・やり直す（左上）・全部もどす（右上の［…］の中）----
  //   動かす・大きさ・回す・微調整・元の位置・消すの、どれも同じ流れで戻る
  //   1つの記録＝{ 動かした分, 切り抜きの透け具合 }。新しく動かしたり消したりしたら、やり直すの分は消える（ふつうのアプリと同じ）
  //   全部もどすも1つの操作として記録する（元に戻すで、全部もどす前に戻れる）。記録は 30 まで
  var UNDO=[], REDO=[], NUD=null;
  function snap(){ return { adj:JSON.parse(JSON.stringify(S.adj)), al:alSnap(), ex:S.ex.slice(), tx:JSON.parse(JSON.stringify(S.tx||[])), d:S.d }; }
  function restore(z){ if(z.d && z.d!==S.d){ S.d=z.d; S.pos=JFSam.TPL[z.d].pos; S.size='big'; $('itC').disabled=z.d==='n'; if($('td').children.length) mark('td','d'); autoC(); }   // 12/18 ↶ でデザインも元に戻す
    S.adj=JSON.parse(JSON.stringify(z.adj)); if(z.ex) S.ex=z.ex.slice(); if(z.tx) S.tx=JSON.parse(JSON.stringify(z.tx)); if(S.sel && !selOk(S.sel)) S.sel=null; if(BR.on && !selOk(BR.q)) brushOff(); alRestore(z.al); }
  function atStart(){ return ['p','t','b'].every(function(q){ return JFSam.isId(S.adj[q]); }) && !S.adj.o && !S.ex.length && !(S.tx||[]).length && !hasHid() && CUTS.every(function(c){ return c._al.cur===c._al.orig; }); }
  function histBtns(){ $('bUndo').disabled=!UNDO.length; $('bRedo').disabled=!REDO.length; $('bEraseAll').disabled=atStart(); }
  function histPush(z){ UNDO.push(z||snap()); if(UNDO.length>30) UNDO.shift(); REDO=[]; NUD=null; histBtns(); }
  function moveReset(){ S.adj=JFSam.ADJ0(); S.ex.forEach(function(e,i){ S.adj[e.id]=exAdj0(i); }); (S.tx||[]).forEach(function(x){ S.adj[x.id]=txAdj0(); }); UNDO=[]; REDO=[]; NUD=null; if($('bUndo')) histBtns(); }
  $('bUndo').onclick=function(){ if(!UNDO.length) return; REDO.push(snap()); restore(UNDO.pop()); NUD=null; if(ER&&ER.on) eraseMsg(''); histBtns(); ui(); paint(); };
  $('bRedo').onclick=function(){ if(!REDO.length) return; UNDO.push(snap()); restore(REDO.pop()); NUD=null; if(ER&&ER.on) eraseMsg(''); histBtns(); ui(); paint(); };
  $('bEraseAll').onclick=function(){ $('menu').hidden=true; $('bMore').setAttribute('aria-expanded','false'); if(!ER||atStart()) return; histPush(); S.ex=[]; S.sel=null; S.adj=JFSam.ADJ0(); if(BR.on) brushOff(); CUTS.forEach(function(c){ if(c._al.cur!==c._al.orig){ setAlpha(c._al.orig,c); c._al.cur=c._al.orig; } }); if(ER.on) eraseMsg(''); histBtns(); paint(); };
  $('bMore').onclick=function(){ var m=$('menu'); m.hidden=!m.hidden; this.setAttribute('aria-expanded',!m.hidden); };
  document.addEventListener('pointerdown',function(e){ if(!$('menu').hidden && !e.target.closest('#menu,#bMore')){ $('menu').hidden=true; $('bMore').setAttribute('aria-expanded','false'); } },true);

  // ---- 選ぶ：写真の上の人・文字・帯を押す。選ぶと紫の枠・四隅の丸（大きさ）・枠の下に［回す］［動かす］----
  //   動かせる範囲：物の真ん中が画面の外へ出ない（＝物の半分より外へは出ない）。大きさは 0.5〜2倍
  //   回すのは、0度の近くで吸いつく（SNAP 度以内なら 0度）（±3度。12/14 運営の決め）
  var SNAP=3, NSTEP=0.01; // NSTEP：微調整の矢印1回で動く量＝写真の幅の 1%（上下も同じ長さ。12/14 運営の決め）
  var LYR={ n:'p', A:'btpg', B:'btpg', C:'btpg', D:'btpg', E:'bptg', F:'btpg', a:'bpt', b:'btpg', c:'btp', d:'btp', e:'btp', f:'bpt', g:'bpt', h:'bpt', i:'bpt', j:'bpt', k:'btpg', l:'bpt', m:'bpt', o:'bpt', q:'bpt', r:'bpt', s:'bpt', t:'btpg', u:'bpt', v:'bpt', w:'bpt', x:'bpt', y:'bpt' }; // レイヤーの並び（上に重なる物から）
  var NAME={ p:'人', t:'文字', b:'帯', g:'背景' };   // 12/18 画面の言葉は T('lyPerson') ほか（これは記録の名前だけ）
  var ICON={ p:'<svg viewBox="0 0 24 24"><circle cx="12" cy="7" r="3.5"/><path d="M5 21c0-4 3-7 7-7s7 3 7 7"/></svg>',
    t:'<svg viewBox="0 0 24 24"><path d="M5 6V4h14v2M12 4v16M9 20h6"/></svg>',
    b:'<svg viewBox="0 0 24 24"><rect x="3" y="9" width="18" height="6" rx="1"/></svg>',
    g:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/></svg>' };
  S.sel=null;
  // タブレットの幅（900 以上）：左の縦の帯はいつも出す・選んだ時は上に横一列（矢印はいつも出す）。スマホの幅は今までどおり
  var TABQ=window.matchMedia('(min-width:900px)'), TAB=TABQ.matches, SH=null;
  function tabSet(){ TAB=TABQ.matches; document.body.classList.toggle('tab',TAB); }
  tabSet(); if(TABQ.addEventListener) TABQ.addEventListener('change',function(){ tabSet(); if(TAB) $('dock').hidden=false; else if(SH) $('dock').hidden=true; ui(); fit(); });
  function ui(){ var er=!!(ER&&ER.on), br=BR.on, sel=!!S.sel&&!er&&!br;
    $('barMain').hidden=!TAB&&(sel||er||br); $('barSel').hidden=!sel; $('barErase').hidden=!er; $('barBrush').hidden=!br;
    $('dock').classList.toggle('on',sel||er||br);
    $('brE').setAttribute('aria-pressed',BR.mode==='e'); $('brR').setAttribute('aria-pressed',BR.mode==='r'); $('itErase').setAttribute('aria-pressed',er);
    if(!sel||TAB) nudgeOpen(false);
    $('itErase').hidden=!ER||ER.people<2;
    var isP=isPerson(S.sel), isT=isText(S.sel); $('itDel').hidden=!isP&&!isT; $('itBr').hidden=!isP; $('itFlip').hidden=!isP; $('itTx').hidden=!isT; // 12/16 台帳20番：［消しゴム］［左右反転］は人だけ・12/18［文字を直す］は文字だけ
    $('itDel').disabled=isP && shownPersons().length<2; // 12/16 人を選んだ時だけ［削除］（最後の1人は消さない）
    $('itAddP').disabled=1+S.ex.length>=EXMAX; $('brH').textContent=T(BR.mode==='e'?'brEh':'brRh');
    frameDraw(); if(BR.on) brushGhost(); }
  function selSet(q){ S.sel=q; nudgeOpen(false); ui(); }
  function rects(){ if(!S.cut||!S.tpv||S.tpv.d!==S.d) return null; /* 12/29 デザインを替えた直後は、前のデザインの絵で枠を測らない（誤りになる・違う枠を覚える）。描き終わると frameDraw がもう一度呼ばれる */ var o=opt(S.tpv), R=JFSam.objRects(S.cut,o,525,600);
    S.ex.forEach(function(e){ var o0={}, k; for(k in o) o0[k]=o[k]; o0.adj={}; R.base[e.id]=JFSam.pRect(S.cut,o0,e.id,525,600).r; var n=JFSam.pRect(S.cut,o,e.id,525,600); R.now[e.id]=n.r; R.rot[e.id]=n.ang; });
    (S.tx||[]).forEach(function(x){ var b=JFSam.txRect(o,x.id,525,600,true), n=JFSam.txRect(o,x.id,525,600); R.base[x.id]=b.r; R.now[x.id]=n.r; R.rot[x.id]=n.ang; });
    return R; }
  // 写真の大きさを、真ん中の場所に合わせる（板が出ている時は、残りの場所に入る大きさ）
  function fit(){ if(S.step!==2) return; var st=$('stage'), w=st.clientWidth, h=st.clientHeight; if(!w||!h) return;
    $('pvw').style.width=Math.floor(Math.max(120,Math.min(w-32,(h-24)*525/600)))+'px'; frameDraw(); }
  window.addEventListener('resize',fit); if(window.ResizeObserver) new ResizeObserver(fit).observe($('stage'));
  function frameDraw(){ var ov=$('ov'), R=rects(); if(!R||!S.sel||(ER&&ER.on)||BR.on||S.step!==2){ ov.hidden=true; return; }
    var k=$('pvw').clientWidth/525, r=R.now[S.sel], a=R.rot[S.sel];
    // 回していない時は、枠を絵の中に収める（絵の外の丸を押せなくならないように）
    if(!a){ var x0=Math.max(0,r[0]), y0=Math.max(0,r[1]), x1=Math.min(525,r[0]+r[2]), y1=Math.min(600,r[1]+r[3]); r=[x0,y0,x1-x0,y1-y0]; }
    var fr=$('fr'); fr.style.left=r[0]*k+'px'; fr.style.top=r[1]*k+'px'; fr.style.width=r[2]*k+'px'; fr.style.height=r[3]*k+'px'; fr.style.transform=a?'rotate('+a+'rad)':'';
    ov.hidden=false;
    // ［回す］［動かす］は枠の下。下に場所がない時は枠の内側の下に置く
    var pv=$('pvw').getBoundingClientRect(), sg=$('stage').getBoundingClientRect();
    $('tools').classList.toggle('in', !a && pv.top+(r[1]+r[3])*k+52>sg.bottom); }
  function clampAdj(q,a){ var R=rects(); if(!R) return a; var b=R.base[q], cx=b[0]+b[2]/2, cy=b[1]+b[3]/2;
    a.s=Math.max(0.5,Math.min(2,a.s)); a.dx=Math.max(-cx/525,Math.min(1-cx/525,a.dx)); a.dy=Math.max(-cy/600,Math.min(1-cy/600,a.dy)); return a; }
  function same(a,b){ return Math.abs(a.dx-b.dx)+Math.abs(a.dy-b.dy)+Math.abs(a.s-b.s)+Math.abs((a.r||0)-(b.r||0))<1e-6; }
  function snapAng(r){ r=Math.atan2(Math.sin(r),Math.cos(r)); return Math.abs(r)*180/Math.PI<=SNAP ? 0 : r; }
  var raf=0; function repaint(){ drSoon(); if(raf) return; raf=requestAnimationFrame(function(){ raf=0; paint(); }); }
  // 押した所にある物：選んでいる物の枠の中 → 帯 → 人（切り抜きの不透明な所）→ 文字。どれでもなければ null
  function local(q,R,p){ var r=R.now[q], a=R.rot[q], cx=r[0]+r[2]/2, cy=r[1]+r[3]/2, ex=p[0]-cx, ey=p[1]-cy, c=Math.cos(-a), s=Math.sin(-a); return [cx+ex*c-ey*s, cy+ex*s+ey*c]; }
  function inR(r,p,m){ m=m||0; return p[0]>=r[0]-m&&p[0]<=r[0]+r[2]+m&&p[1]>=r[1]-m&&p[1]<=r[1]+r[3]+m; }
  function onPerson(R,p,id){ id=id||'p'; if(!R.now[id]) return false; var l=local(id,R,p); if(!inR(R.now[id],l)) return false;
    var PR=JFSam.pRect(S.cut,opt(S.tpv),id,525,600), P=PR.P, C=PR.c, bb=C.bbox, w=C.rgba.width, h=C.rgba.height, d=C.rgba.data;
    var lx=PR.f?2*P.dx+P.dw-l[0]:l[0], cx=bb.x+(lx-P.dx)/P.scale, cy=bb.y+(l[1]-P.dy)/P.scale, rr=Math.max(1,Math.round(10/P.scale)), st=Math.max(1,rr>>2);
    for(var y=Math.round(cy-rr);y<=cy+rr;y+=st) for(var x=Math.round(cx-rr);x<=cx+rr;x+=st){ if(x<0||y<0||x>=w||y>=h) continue; if(d[(y*w+x)*4+3]>128) return true; }
    return false; }
  function hitAt(p){ var R=rects(); if(!R) return null;
    var PS=shownPersons(), onP=function(){ for(var i=0;i<PS.length;i++) if(onPerson(R,p,PS[i])) return PS[i]; return null; }; // 人は上に重なっている物から（12/16 足した写真の人も）
    if(isText(S.sel) && inR(R.now[S.sel],local(S.sel,R,p),4)) return S.sel;
    var TX=(S.tx||[]).slice().reverse(); for(var ti=0;ti<TX.length;ti++) if(inR(R.now[TX[ti].id],local(TX[ti].id,R,p),4)) return TX[ti].id; // 12/18 文字はいつも一番手前
    if(JFSam.TPL[S.d].none){ if(S.sel&&isPerson(S.sel)&&inR(R.now[S.sel],local(S.sel,R,p),4)) return S.sel; return onP(); } // なし：選べるのは人だけ
    if(S.sel && inR(R.now[S.sel],local(S.sel,R,p),4)) return S.sel;
    if(inR(R.now.b,local('b',R,p),4)) return 'b';
    var hp=onP(); if(hp) return hp;
    if(inR(R.now.t,local('t',R,p),4)) return 't';
    return null; }
  // 写真の上：押して選ぶ・指1本で動かす・指2本で大きさ。何もない所を押すと選ぶのをやめる
  (function(){
    var cv=$('pvd'), P={}, C={}, g=null;
    function list(){ return Object.keys(P).map(function(k){ return P[k]; }); }
    function cl(){ return Object.keys(C).map(function(k){ return C[k]; }); }
    function begin(){ if(!S.sel) return; var L=list(), a=S.adj[S.sel]; g.a0={dx:a.dx,dy:a.dy,s:a.s,r:a.r||0};
      if(L.length>=2){ g.d0=Math.hypot(L[0][0]-L[1][0],L[0][1]-L[1][1])||1; g.m0=[(L[0][0]+L[1][0])/2,(L[0][1]+L[1][1])/2]; } else { g.d0=0; g.m0=L[0]; } }
    cv.addEventListener('pointerdown',function(e){ if(!S.cut||(ER&&ER.on)||BR.on) return; e.preventDefault();
      if(!$('sheet').hidden && !TAB){ sheet(null); return; } // スマホの幅：板が出ている時に写真を押したら、板を閉じる（Canva と同じ）。タブレットの幅は写真が横に見えているので、そのまま選べる
      cap(cv,e); var p=pt(e); P[e.pointerId]=p; C[e.pointerId]={x:e.clientX,y:e.clientY};
      if(!g){ var q=hitAt(p); g={ z:snap(), moved:false, tap:true, q:q, p0:p, pre:S.sel }; if(q && q!==S.sel) selSet(q); }
      else g.tap=false;
      // 12/16 台帳20番：2本目の指。前から選んでいた物があれば今までどおり大きさ、無ければ写真の拡大（1本目で選んだ物は選ばなかったことに）
      if(g.zoom) return;
      if(list().length>=2 && !g.pre){ if(g.moved){ S.adj=g.z.adj; repaint(); } g.zoom=true; g.moved=false; if(S.sel!==g.pre) selSet(g.pre); var L=cl(); zStart(L[0],L[1]); guides(0,0); return; }
      begin(); });
    cv.addEventListener('pointermove',function(e){ if(!g||!P[e.pointerId]) return; var p=P[e.pointerId]=pt(e), L=list(); C[e.pointerId]={x:e.clientX,y:e.clientY};
      if(g.zoom){ var Z=cl(); if(Z.length>=2) zMove(Z[0],Z[1]); return; }
      if(g.tap && L.length<2 && Math.hypot(p[0]-g.p0[0],p[1]-g.p0[1])<6) return; g.tap=false;
      if(!S.sel) return; var a=g.a0, n={dx:a.dx,dy:a.dy,s:a.s,r:a.r};
      if(L.length>=2 && g.d0){ var d=Math.hypot(L[0][0]-L[1][0],L[0][1]-L[1][1]), m=[(L[0][0]+L[1][0])/2,(L[0][1]+L[1][1])/2]; n.s=a.s*d/g.d0; n.dx=a.dx+(m[0]-g.m0[0])/525; n.dy=a.dy+(m[1]-g.m0[1])/600; }
      else { n.dx=a.dx+(L[0][0]-g.m0[0])/525; n.dy=a.dy+(L[0][1]-g.m0[1])/600; }
      clampAdj(S.sel,n); centerSnap(S.sel,n); if(same(n,S.adj[S.sel])) return;
      S.adj[S.sel]=keepF(S.sel,n); g.moved=true; frameDraw(); repaint(); });
    function up(e){ if(!P[e.pointerId]) return; delete P[e.pointerId]; delete C[e.pointerId]; if(!g) return;
      if(g.zoom){ if(!list().length){ g=null; ZG=null; } return; }
      if(list().length){ begin(); return; }
      guides(0,0);
      if(g.moved) histPush(g.z); else if(g.tap && !g.q && S.sel){ S.sel=null; ui(); }
      g=null; histBtns(); }
    cv.addEventListener('pointerup',up); cv.addEventListener('pointercancel',up);
  })();
  // 枠の丸：四隅＝大きさ（真ん中からの距離で）・［回す］＝真ん中のまわりに回す・［動かす］＝引いた分だけ動かす
  (function(){
    var h=null;
    function start(e,kind){ if(!S.sel) return; e.preventDefault(); e.stopPropagation(); var R=rects(); if(!R||!R.now[S.sel]) return; cap(e.currentTarget,e);
      var r=R.now[S.sel], a=S.adj[S.sel]; h={ id:e.pointerId, kind:kind, z:snap(), a0:{dx:a.dx,dy:a.dy,s:a.s,r:a.r||0}, p0:pt(e), c:[r[0]+r[2]/2,r[1]+r[3]/2], moved:false }; }
    function move(e){ if(!h||e.pointerId!==h.id) return; var p=pt(e), a=h.a0, n={dx:a.dx,dy:a.dy,s:a.s,r:a.r}, c=h.c;
      if(h.kind==='s'){ var d0=Math.hypot(h.p0[0]-c[0],h.p0[1]-c[1])||1; n.s=a.s*Math.hypot(p[0]-c[0],p[1]-c[1])/d0; }
      else if(h.kind==='r') n.r=snapAng(a.r+Math.atan2(p[1]-c[1],p[0]-c[0])-Math.atan2(h.p0[1]-c[1],h.p0[0]-c[0]));
      else { n.dx=a.dx+(p[0]-h.p0[0])/525; n.dy=a.dy+(p[1]-h.p0[1])/600; }
      clampAdj(S.sel,n); if(h.kind==='m') centerSnap(S.sel,n); if(same(n,S.adj[S.sel])) return; S.adj[S.sel]=keepF(S.sel,n); h.moved=true; frameDraw(); repaint(); }
    function end(e){ if(!h||e.pointerId!==h.id) return; if(h.moved) histPush(h.z); h=null; guides(0,0); histBtns(); }
    function on(el,kind){ el.addEventListener('pointerdown',function(e){ start(e,kind); }); el.addEventListener('pointermove',move); el.addEventListener('pointerup',end); el.addEventListener('pointercancel',end); }
    [].forEach.call(document.querySelectorAll('#fr .hd'),function(el){ on(el,'s'); }); on($('hRot'),'r'); on($('hMov'),'m');
  })();
  // 選んでいる時の下の帯：微調整（矢印で少しずつ・板を開いている間の矢印は、元に戻す1回分にまとめる）・レイヤー・元の位置・［✓］
  function nudgeOpen(on){ $('nudge').hidden=TAB ? !(S.sel&&!(ER&&ER.on)&&!BR.on) : !on; $('itNudge').setAttribute('aria-pressed',on); NUD=null; }
  $('itNudge').onclick=function(){ nudgeOpen($('nudge').hidden); };
  $('nudge').onclick=function(e){ var b=e.target.closest('button'); if(!b||!S.sel) return; var a=S.adj[S.sel], n={dx:a.dx,dy:a.dy,s:a.s,r:a.r||0}, k=b.dataset.k;
    if(k==='l') n.dx-=NSTEP; if(k==='r') n.dx+=NSTEP; if(k==='u') n.dy-=NSTEP*525/600; if(k==='d') n.dy+=NSTEP*525/600;
    clampAdj(S.sel,n); if(same(n,a)) return; if(NUD!==S.sel){ histPush(); NUD=S.sel; } S.adj[S.sel]=keepF(S.sel,n); histBtns(); paint(); };
  $('itHome').onclick=function(){ var a=S.sel&&S.adj[S.sel]; if(!a||JFSam.isId({dx:a.dx,dy:a.dy,s:a.s,r:a.r})) return; histPush(); S.adj[S.sel]=keepF(S.sel,{dx:0,dy:0,s:1,r:0}); histBtns(); paint(); }; // 元の位置：左右反転はそのまま
  // ---- 12/16 台帳20番：Canva にある4つ（左右反転・真ん中に吸いつく線・拡大・消しゴム）----
  function keepF(q,n){ var a=S.adj[q]; if(a&&a.f) n.f=true; return n; }
  // 左右反転：選んだ人だけ。押すたびに入れ替わる
  $('itFlip').onclick=function(){ var q=S.sel; if(!isPerson(q)) return; histPush(); var a=S.adj[q]||{dx:0,dy:0,s:1,r:0}, n={dx:a.dx,dy:a.dy,s:a.s,r:a.r||0}; if(!a.f) n.f=true; S.adj[q]=n; histBtns(); paint(); };
  // 真ん中に吸いつく線：動かした物の真ん中が、写真の真ん中から CSN（525 の絵で）以内なら真ん中に合わせ、ピンクの線を出す
  var CSN=5;
  function guides(v,h){ $('gdV').hidden=!v; $('gdH').hidden=!h; }
  function centerSnap(q,n){ var o=S.adj[q]; S.adj[q]=n; var R=rects(); S.adj[q]=o; if(!R||!R.now[q]){ guides(0,0); return n; }
    var r=R.now[q], cx=r[0]+r[2]/2, cy=r[1]+r[3]/2, v=Math.abs(cx-262.5)<CSN, h=Math.abs(cy-300)<CSN;
    if(v) n.dx+=(262.5-cx)/525; if(h) n.dy+=(300-cy)/600; guides(v,h); return n; }
  // 写真の拡大：2本の指で広げる・動かす（1〜5倍）。右下の札で元の大きさ。見た目だけ（できあがりは変わらない）
  function vzApply(){ var w=$('pvw'); w.style.transform=VZ.k===1?'':'translate('+VZ.x+'px,'+VZ.y+'px) scale('+VZ.k+')'; $('zm').hidden=VZ.k===1; $('zm').textContent=Math.round(VZ.k*100)+'%'; frameDraw(); }
  function vzReset(){ VZ={k:1,x:0,y:0}; ZG=null; vzApply(); }
  function zStart(a,b){ var w=$('pvw').getBoundingClientRect(); ZG={ d0:Math.hypot(a.x-b.x,a.y-b.y)||1, m0:[(a.x+b.x)/2,(a.y+b.y)/2], k0:VZ.k, L:[w.left-VZ.x,w.top-VZ.y], t0:[VZ.x,VZ.y] }; }
  function zMove(a,b){ if(!ZG) return; var d=Math.hypot(a.x-b.x,a.y-b.y), m=[(a.x+b.x)/2,(a.y+b.y)/2], k=Math.max(1,Math.min(5,ZG.k0*d/ZG.d0));
    var u=[(ZG.m0[0]-ZG.L[0]-ZG.t0[0])/ZG.k0,(ZG.m0[1]-ZG.L[1]-ZG.t0[1])/ZG.k0];
    VZ.k=k; if(k===1){ VZ.x=VZ.y=0; } else { VZ.x=m[0]-ZG.L[0]-k*u[0]; VZ.y=m[1]-ZG.L[1]-k*u[1]; } vzApply(); }
  $('zm').onclick=vzReset;
  // 消しゴム：選んだ人の上を1本の指でなぞる。［消す］＝透きとおらせる・［戻す］＝切り抜いた時の形に戻す。2本の指は拡大。1なぞり＝元に戻す1回
  //   12/18 運営「消しゴムで消したら戻せない」：調べると、なぞって戻す・↶ は動いていた（試験 mise_test の E）。分かりにくかったのは言葉と見た目
  //   →［戻す］を［消した所を戻す］に・選んでいる方を塗りつぶし・帯の頭に「なぞると消えます／なぞると戻ります」・戻す時は消した所を赤く見せる
  function brushOff(){ if(!BR.on) return; BR.on=false; BR.z=false; $('brC').hidden=true; $('pvd').getContext('2d').clearRect(0,0,525,600); ui(); }
  function brushCut(q){ return q==='p'?S.cut:(exGet(q)||{}).cut; }
  // 戻す時：消した所（切り抜いた時は人だった所で、いま透きとおっている所）を、写真の上に赤く薄く重ねる
  function brushGhost(){ if(!BR.on) return; var cv=$('pvd'), x=cv.getContext('2d'); x.clearRect(0,0,525,600); if(BR.mode!=='r'||!S.cut) return;
    var c=brushCut(BR.q); if(!c||!c._al||c._al.cur===c._al.orig){ $('brH').textContent=T('brRnone'); return; }
    var bb=c.bbox, W=c.rgba.width, o=c._al.orig, u=c._al.cur, m=document.createElement('canvas'); m.width=bb.w; m.height=bb.h;
    var mx=m.getContext('2d'), id=mx.createImageData(bb.w,bb.h), d=id.data, any=false;
    for(var y=0;y<bb.h;y++) for(var xx=0;xx<bb.w;xx++){ var i=(y+bb.y)*W+xx+bb.x; if(o[i]>128&&u[i]<=128){ var k=(y*bb.w+xx)*4; d[k]=235; d[k+1]=40; d[k+2]=60; d[k+3]=120; any=true; } }
    if(!any){ $('brH').textContent=T('brRnone'); return; }
    $('brH').textContent=T('brRh'); mx.putImageData(id,0,0);
    var PR=JFSam.pRect(S.cut,opt(S.tpv),BR.q,525,600), r=PR.r, cx=r[0]+r[2]/2, cy=r[1]+r[3]/2;
    x.save(); x.translate(cx,cy); if(PR.ang) x.rotate(PR.ang); if(PR.f) x.scale(-1,1); x.translate(-cx,-cy); x.drawImage(m,r[0],r[1],r[2],r[3]); x.restore(); }
  $('itBr').onclick=function(){ if(!isPerson(S.sel)) return; BR.on=true; BR.q=S.sel; BR.z=false; BR.mode='e'; sheet(null); nudgeOpen(false); ui(); };
  $('okBrush').onclick=function(){ brushOff(); };
  $('brE').onclick=function(){ BR.mode='e'; ui(); }; $('brR').onclick=function(){ BR.mode='r'; ui(); };
  $('brS').oninput=function(){ BR.size=+this.value; };
  (function(){
    var cv=$('pvd'), C={}, st=null, cur=$('brC');
    function cl(){ return Object.keys(C).map(function(k){ return C[k]; }); }
    function cutOf(q){ return q==='p'?S.cut:exGet(q).cut; }
    function curAt(p){ var k=$('pvw').clientWidth/525, d=BR.size/VZ.k; cur.style.width=cur.style.height=d+'px'; cur.style.left=p[0]*k+'px'; cur.style.top=p[1]*k+'px'; cur.hidden=false; }
    function toC(PR,p){ var r=PR.r, cx=r[0]+r[2]/2, cy=r[1]+r[3]/2, ex=p[0]-cx, ey=p[1]-cy, c=Math.cos(-PR.ang), s=Math.sin(-PR.ang), lx=cx+ex*c-ey*s, ly=cy+ex*s+ey*c;
      if(PR.f) lx=2*cx-lx; var bb=PR.c.bbox; return [bb.x+(lx-PR.P.dx)/PR.P.scale, bb.y+(ly-PR.P.dy)/PR.P.scale]; }
    function begin(){ var c=cutOf(BR.q); if(!c._al){ var a=cutAlpha(c); c._al={orig:a,cur:a}; }
      var z=snap(); if(CUTS.indexOf(c)<0) CUTS.push(c);
      var PR=JFSam.pRect(S.cut,opt(S.tpv),BR.q,525,600), rw=$('pvd').getBoundingClientRect().width;
      st={ c:c, z:z, w:new Uint8Array(c._al.cur), PR:PR, rr:Math.max(1,(BR.size/2)*(525/rw)/PR.P.scale), last:null, ch:false }; }
    function stamp(x,y){ var c=st.c, W=c.rgba.width, H=c.rgba.height, d=c.rgba.data, w=st.w, o=c._al.orig, r=st.rr, r2=r*r, e=BR.mode==='e';
      for(var yy=Math.max(0,Math.floor(y-r));yy<=Math.min(H-1,Math.ceil(y+r));yy++) for(var xx=Math.max(0,Math.floor(x-r));xx<=Math.min(W-1,Math.ceil(x+r));xx++){
        if((xx-x)*(xx-x)+(yy-y)*(yy-y)>r2) continue; var i=yy*W+xx, v=e?0:o[i]; if(w[i]!==v){ w[i]=v; d[i*4+3]=v; st.ch=true; } } }
    function at(p){ var q=toC(st.PR,p), a=st.last||q, n=Math.max(1,Math.ceil(Math.hypot(q[0]-a[0],q[1]-a[1])/Math.max(1,st.rr/2)));
      for(var i=1;i<=n;i++) stamp(a[0]+(q[0]-a[0])*i/n, a[1]+(q[1]-a[1])*i/n); st.last=q; if(st.ch){ st.c._f={}; repaint(); } }
    function end(){ if(!st) return; if(st.ch){ st.c._al.cur=st.w; histPush(st.z); histBtns(); } st=null; brushGhost(); }
    function cancel(){ if(!st) return; if(st.ch){ setAlpha(st.c._al.cur,st.c); repaint(); } st=null; }
    cv.addEventListener('pointerdown',function(e){ if(!BR.on||!S.cut) return; e.preventDefault(); cap(cv,e); C[e.pointerId]={x:e.clientX,y:e.clientY};
      var L=cl(); if(L.length>=2){ cancel(); BR.z=true; cur.hidden=true; zStart(L[0],L[1]); return; }
      if(BR.z) return; begin(); var p=pt(e); curAt(p); at(p); });
    cv.addEventListener('pointermove',function(e){ if(!BR.on) return; if(C[e.pointerId]) C[e.pointerId]={x:e.clientX,y:e.clientY};
      if(BR.z){ var L=cl(); if(L.length>=2) zMove(L[0],L[1]); return; }
      var p=pt(e); if(st||e.pointerType==='mouse') curAt(p); if(st) at(p); });
    function up(e){ if(!C[e.pointerId]) return; delete C[e.pointerId]; if(BR.z){ if(!cl().length){ BR.z=false; ZG=null; } return; } end(); if(e.pointerType!=='mouse') cur.hidden=true; }
    cv.addEventListener('pointerup',up); cv.addEventListener('pointercancel',up);
    cv.addEventListener('pointerleave',function(){ if(!st) cur.hidden=true; });
  })();
  $('okSel').onclick=function(){ S.sel=null; ui(); };
  // 下から出る板（デザイン・色・フィルター・レイヤー）。出ている間は下の帯をしまい、写真は残りの場所に入る大きさにする
  function sheet(n){ if(n&&BR.on) brushOff(); if(SH==='X' && n!=='X'){ txClean(); TXE=null; } SH=n||null; $('sheet').hidden=!n; ['D','C','F','L'].forEach(function(k){ $('sh'+k).hidden=n!==k; }); $('shT2').hidden=n!=='X'; $('dock').hidden=!!n&&!TAB; document.body.classList.toggle('shon',!!n);
    [['D','itD'],['C','itC'],['F','itF'],['L','itL1'],['X','itAddT']].forEach(function(k){ $(k[1]).setAttribute('aria-pressed',n===k[0]); });
    if(n){ $('shT').textContent=T({ D:'dDesign', C:'dColor', F:'dFilter', L:'dLayer', X:'dText' }[n]); if(n==='L') layers(); if(n==='D') thumbD(); nudgeOpen(false); $('sheet').scrollTop=0; }
    $('menu').hidden=true; fit(); }
  // 12/15 運営「レイヤーの画面でレイヤーをドラッグ&ドロップで調整したい」：右の［≡］をつかんで上下へ。上にある物ほど手前（Canva と同じ）
  // 12/16 台帳11番：足した写真の人は数字（'1'〜）。初めは人 p のすぐ上（新しい物ほど上）。消した人（h＝2）は並びから外す
  function defOrder(){ var ids=S.ex.map(function(e){ return e.id; }).reverse().join(''); return LYR[S.d].replace('p',ids+'p'); }
  function order(){ var o=S.adj.o; if(!o) return defOrder();
    o=o.replace(/\d/g,function(q){ return exGet(q)?q:''; }); // 消した写真の人を外す
    var miss=S.ex.map(function(e){ return e.id; }).filter(function(q){ return o.indexOf(q)<0; }).reverse().join('');
    if(miss){ var i=o.search(/[p\d]/); o=i<0?o+miss:o.slice(0,i)+miss+o.slice(i); }
    return o; }
  function exGet(id){ for(var i=0;i<S.ex.length;i++) if(S.ex[i].id===id) return S.ex[i]; return null; }
  function isPerson(q){ return q==='p' || (!!q && /^\d$/.test(q) && !!exGet(q)); }
  function hidOf(q){ return S.adj && S.adj.h ? S.adj.h[q] : 0; }
  function hasHid(){ var h=S.adj&&S.adj.h; return !!h && Object.keys(h).some(function(k){ return h[k]; }); }
  function shownPersons(){ return order().split('').filter(function(q){ return isPerson(q) && !hidOf(q); }); } // 上に重なっている物から
  function selOk(q){ return q==='t'||q==='b' || isText(q) || (isPerson(q) && !hidOf(q)); }
  function photoNo(q){ return q==='p' ? 1 : +q+1; }
  function exAdj0(i){ return { dx:[-0.22,0.22,-0.36,0.36,-0.11,0.11,-0.29,0.29,0][i%9], dy:i>3?0.05:0, s:i<2?0.9:i<4?0.8:0.7, r:0 }; } // 足した人の初めの置き方：主の人と重なりすぎないよう左右へ少しずらす
  var EYE='<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    EYEX='<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7c2 0 3.7.7 5.1 1.6M22 12s-3.6 7-10 7c-2 0-3.7-.7-5.1-1.6"/><path d="M4 20L20 4"/></svg>';
  function esc(t){ return String(t).replace(/[&<>"']/g,function(c){ return { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]; }); }
  function layers(){ var box=$('shL'); box.innerHTML=''; var can=!JFSam.TPL[S.d].group && !JFSam.TPL[S.d].none, many=S.ex.length>0;
    // 12/18 足した文字はいつも一番手前（新しい物から）
    (S.tx||[]).slice().reverse().forEach(function(x){ var b=document.createElement('div'); b.className='ly lyt'; b.dataset.q=x.id; b.setAttribute('role','button'); b.setAttribute('aria-pressed',x.id===S.sel);
      b.innerHTML=ICON.t+'<span>「'+esc(x.s)+'」</span>'; b.onclick=function(){ sheet(null); if(ER&&ER.on) eraseMode(false); selSet(x.id); }; box.appendChild(b); });
    order().split('').forEach(function(q){ if(hidOf(q)===2) return; var per=isPerson(q), off=per&&!!hidOf(q), nm=per&&many?T('lyPersonN',{ n:photoNo(q) }):T({ p:'lyPerson', t:'lyTitle', b:'lyBand', g:'lyBg' }[per?'p':q]);
      var b=document.createElement('div'); b.className='ly'+(off?' off':''); b.dataset.q=q; b.setAttribute('role','button'); b.setAttribute('aria-pressed',(q==='g'?'t':q)===S.sel);
      b.innerHTML=ICON[per?'p':q]+'<span>'+nm+(q==='g'?'<small>'+T('lyWith')+'</small>':'')+(off?'<small>'+T('lyHid')+'</small>':'')+'</span>'+
        (per&&many?'<button class="lye" type="button" aria-label="'+esc(T(off?'lyShow':'lyHide',{ x:nm }))+'" aria-pressed="'+off+'">'+(off?EYEX:EYE)+'</button>':'')+
        (can?'<i class="lyh" aria-label="'+esc(T('lyDrag',{ x:nm }))+'"><svg viewBox="0 0 24 24"><path d="M5 8h14M5 12h14M5 16h14"/></svg></i>':'');
      b.onclick=function(e){ if(e.target.closest('.lyh')) return;
        if(e.target.closest('.lye')){ histPush(); S.adj.h=S.adj.h||{}; if(off) delete S.adj.h[q]; else { S.adj.h[q]=1; if(S.sel===q) S.sel=null; } histBtns(); paint(); ui(); layers(); return; }
        if(off) return; sheet(null); if(ER&&ER.on) eraseMode(false); selSet(q==='g'?'t':q); }; box.appendChild(b); });
    var ae=document.createElement('p'); ae.className='err'; ae.id='addErr'; ae.hidden=true; box.appendChild(ae);   // 12/18［写真を足す］は左の道具の帯へ移した
    if(can) lyDrag(box); }
  function lyDrag(box){ var D=null;
    box.onpointerdown=function(e){ var h=e.target.closest('.lyh'); if(!h) return; e.preventDefault(); var row=h.closest('.ly'), rows=[].slice.call(box.querySelectorAll('.ly:not(.lyt)'));
      D={ row:row, y0:e.clientY, i0:rows.indexOf(row), hgt:row.getBoundingClientRect().height, n:rows.length, id:e.pointerId }; row.classList.add('drag'); box.setPointerCapture(e.pointerId); };
    box.onpointermove=function(e){ if(!D) return; var dy=e.clientY-D.y0, j=Math.max(0,Math.min(D.n-1,D.i0+Math.round(dy/D.hgt)));
      D.row.style.transform='translateY('+dy+'px)'; [].forEach.call(box.querySelectorAll('.ly:not(.lyt)'),function(r,k){ if(r===D.row) return; var s=0; if(D.i0<j && k>D.i0 && k<=j) s=-D.hgt; if(D.i0>j && k>=j && k<D.i0) s=D.hgt; r.style.transform=s?'translateY('+s+'px)':''; }); D.j=j; };
    box.onpointerup=box.onpointercancel=function(){ if(!D) return; var a=[].map.call(box.querySelectorAll('.ly:not(.lyt)'),function(r){ return r.dataset.q; }), j=D.j==null?D.i0:D.j, q=a.splice(D.i0,1)[0]; a.splice(j,0,q); D=null;
      var rest=order().split('').filter(function(x){ return a.indexOf(x)<0; }), nw=a.join('')+rest.join(''); /* 並びに出していない物（消した人）は後ろに */ if(nw!==order()){ histPush(); S.adj.o = nw===defOrder() ? undefined : nw; histBtns(); paint(); } layers(); }; }
  // 12/16 台帳11番：人を選んだ時の帯の［削除］。足した写真の人は外す・最初の写真の人は消した印（h＝2）。［元に戻す］で戻せる
  $('itDel').onclick=function(){ var q=S.sel;
    if(isText(q)){ histPush(); S.tx=S.tx.filter(function(x){ return x.id!==q; }); delete S.adj[q]; S.sel=null; histBtns(); ui(); paint(); return; }
    if(!isPerson(q) || shownPersons().length<2) return; histPush();
    if(q==='p'){ S.adj.h=S.adj.h||{}; S.adj.h.p=2; } else { S.ex=S.ex.filter(function(e){ return e.id!==q; }); delete S.adj[q]; if(S.adj.h) delete S.adj.h[q]; }
    S.sel=null; histBtns(); ui(); paint(); };
  // 12/16 台帳11番：［写真を足す］同じ組の写真から選ぶ。組の写真が無い時（この端末で撮った時）は写真を選ぶ
  //   12/18 運営「［写真を足す］が分かりにくい」：入口はレイヤーの板の一番下から、左の道具の帯の［写真を足す］へ。選ぶ窓は複数を選べる
  var EXMAX=10, ADDING=false;   /* 12/28 運営「5枚までの上限上げたい」：1つのデザインに10枚まで（人の番号が1文字＝9人＋主の人）。上げる方は up.js の MAX＝20 */
  function usedNames(){ return [CARD].concat(S.ex.map(function(e){ return e.name; })).filter(Boolean); }
  // 足せなかった時の知らせは、レイヤーの板の下に（①の知らせの欄は②では見えないため）
  function addErr(m){ if(SH!=='L') sheet('L'); var e=$('addErr'); if(e){ e.textContent=m; e.hidden=!m; } }
  async function addOpen(){ if(ADDING || 1+S.ex.length>=EXMAX) return; addErr('');
    if(!(PICKNUM && K && K.isIn())){ $('fAdd').click(); return; }
    var all; try{ all=(await findToday(PICKNUM)).filter(function(g){ return usedNames().indexOf(g.name)<0; }); }
    catch(e){ addErr(e.message); return; }
    if(!all.length){ addErr(T('noMore')); return; }
    kPickShow(all,false,true); }
  $('itAddP').onclick=addOpen;
  $('fAdd').onchange=function(e){ var f=e.target.files[0]; e.target.value=''; if(f) addPhoto(f,''); };
  // 足した人の初めの置き方：画面からはみ出さない大きさと位置に（12/18 運営「はみ出し」）
  function fitIn(id){ var a=S.adj[id]; if(!a) return; if(JFSam.TPL[S.d].clip) return; /* 広告：足は面の下で切るので、全身を入れる直しはしない */ var o=opt(S.tpv||{ img:null, front:null });
    for(var k=0;k<2;k++){ var r=JFSam.pRect(S.cut,o,id,525,600).r, f=Math.min(1,0.98*525/r[2],0.98*600/r[3]); if(f<0.999){ a.s*=f; continue; }
      var dx=0, dy=0; if(r[0]<0) dx=-r[0]; else if(r[0]+r[2]>525) dx=525-(r[0]+r[2]); if(r[1]<0) dy=-r[1]; else if(r[1]+r[3]>600) dy=600-(r[1]+r[3]);
      a.dx+=dx/525; a.dy+=dy/600; break; } }
  // 切り抜いた人を1人足す（quiet＝開く時にまとめて足す：選ばない・描かない）
  function addCut(cut,name,quiet){ var id=''; for(var k=1;k<=9;k++) if(!exGet(String(k))){ id=String(k); break; } if(!id) return null;
    if(!quiet) histPush(); S.ex.push({ id:id, cut:cut, name:name }); S.adj[id]=exAdj0(S.ex.length-1); if(!quiet){ if(JFSam.TPL[S.d].clip) adPlace(S.ex.length>1?id:null); /* ポスター：2人目の時は主の人も並べ直す */ fitIn(id); clampAdj(id,S.adj[id]); } return id; }
  async function addPhoto(file,name){ if(ADDING) return; ADDING=true; var W=waiter();
    try{ var res=await waitJob(name?prep(name):cutJob({ file:file }),W,0.02,0.95); var id=addCut(cutOf(res),name); if(!name && exGet(id)) exGet(id).file=file;
      histBtns(); sheet(null); selSet(id); await paint(); W.set(1,T('wDone')); }
    catch(e){ addErr(T('addFail')+'（'+(e&&e.message||e)+'）'); }
    finally{ W.done(); ADDING=false; } }
  // ---- 12/18 文字を足す（運営の決め：自由に打てる文字・字の形 3〜4・色はテンプレートの色から）----
  //   文字は S.tx=[{ id:'A'〜'E', s, font, col }]・動かした分は S.adj[id]（人と同じ形）。描くのは gousei.js の文字（いつも一番手前）
  var TXMAX=5, TXE=null, TXD={ font:'bold', col:null };
  var TXCOL=[['red','#E00010','cRed'],['blue','#0060E0','cBlue'],['green','#00A030','cGreen'],['white','#FFFFFF','cWhite'],['black','#111111','cBlack']];
  function colHex(c){ for(var i=0;i<TXCOL.length;i++) if(TXCOL[i][0]===c) return TXCOL[i][1]; return '#E00010'; }
  function txGet(id){ for(var i=0;i<(S.tx||[]).length;i++) if(S.tx[i].id===id) return S.tx[i]; return null; }
  function isText(q){ return !!q && /^[A-E]$/.test(q) && !!txGet(q); }
  function txAdj0(){ return { dx:0, dy:0, s:1, r:0 }; }
  var FUDE=false;   // 筆の字の形のファイル（fonts/fude.woff2）が置いてある時だけ［筆］を出す【ファイルは運営の了承の後】
  try{ if(window.FontFace && document.fonts){ var ff=new FontFace('JF Fude','url(fonts/fude.woff2)'); ff.load().then(function(f){ document.fonts.add(f); FUDE=true; txButtons(); },function(){}); } }catch(e){}
  function txButtons(){ var cur=TXE&&txGet(TXE), font=cur?cur.font:TXD.font, col=cur?cur.col:(TXD.col||S.c);
    $('txF').innerHTML=''; JFSam.TXF_IDS.forEach(function(fid){ if(fid==='fude' && !FUDE) return; var b=document.createElement('button'); b.type='button'; b.dataset.f=fid; b.setAttribute('aria-pressed',fid===font);
      b.style.font=JFSam.txFont(fid,20); b.textContent=T({ bold:'fBold', thin:'fThin', min:'fMin', fude:'fFude' }[fid]); b.onclick=function(){ txSet('font',fid); }; $('txF').appendChild(b); });
    $('txC').innerHTML=''; TXCOL.forEach(function(c){ var b=document.createElement('button'); b.type='button'; b.dataset.c=c[0]; b.setAttribute('aria-pressed',c[0]===col); b.innerHTML='<span class="dot" style="background:'+c[1]+'"></span>'+T(c[2]); b.onclick=function(){ txSet('col',c[0]); }; $('txC').appendChild(b); }); }
  function txSet(k,v){ TXD[k]=v; var x=TXE&&txGet(TXE); if(x && x[k]!==v){ histPush(); x[k]=v; x.hex=colHex(x.col); histBtns(); repaint(); } txButtons(); }
  function txOpen(id){ $('txErr').hidden=true; TXE=id||null; var x=TXE&&txGet(TXE); $('txIn').value=x?x.s:''; sheet('X'); txButtons(); setTimeout(function(){ try{ $('txIn').focus(); }catch(e){} },50); }
  $('itAddT').onclick=function(){ if((S.tx||[]).length>=TXMAX){ txOpen(null); $('txErr').textContent=T('txMax',{ m:TXMAX }); $('txErr').hidden=false; $('txIn').disabled=true; return; } $('txIn').disabled=false; TXD.col=TXD.col||S.c; txOpen(null); };
  $('itTx').onclick=function(){ if(isText(S.sel)){ $('txIn').disabled=false; txOpen(S.sel); } };
  // 打っている間：欄は作り直さず、写真の文字だけ描き直す
  $('txIn').addEventListener('input',function(){ var v=this.value.slice(0,30), x=TXE&&txGet(TXE);
    if(!x){ if(!v.trim()) return; var id=''; 'ABCDE'.split('').some(function(c){ if(!txGet(c)){ id=c; return true; } return false; }); if(!id) return;
      histPush(); x={ id:id, s:v, font:TXD.font, col:TXD.col||S.c }; x.hex=colHex(x.col); S.tx.push(x); S.adj[id]=txAdj0(); TXE=id; S.sel=id; histBtns(); }
    else x.s=v;
    repaint(); });
  $('txIn').addEventListener('keydown',function(e){ if(e.key==='Enter'){ e.preventDefault(); $('txOk').click(); } });
  function txClean(){ var x=TXE&&txGet(TXE); if(x && !x.s.trim()){ S.tx=S.tx.filter(function(t){ return t.id!==x.id; }); delete S.adj[x.id]; if(S.sel===x.id) S.sel=null; } }
  $('txOk').onclick=function(){ txClean(); var id=TXE; TXE=null; try{ $('txIn').blur(); }catch(e){} sheet(null); if(isText(id)) selSet(id); else ui(); paint(); };
  // 開いている板の道具をもう一度押すと閉じる（タブレットの幅。スマホの幅では板の間は下の帯をしまうので押せない）
  function tog(n){ sheet(SH===n?null:n); }
  $('itD').onclick=function(){ tog('D'); }; $('itC').onclick=function(){ tog('C'); }; $('itF').onclick=function(){ tog('F'); };
  $('itL1').onclick=$('itL2').onclick=function(){ tog('L'); };
  $('shOk').onclick=function(){ sheet(null); };
  (function(){ var y0=null, g=$('grab'); // つまみを下へ引くと閉じる
    g.addEventListener('pointerdown',function(e){ y0=e.clientY; cap(g,e); });
    g.addEventListener('pointerup',function(e){ if(y0!==null && e.clientY-y0>40) sheet(null); y0=null; });
    g.addEventListener('pointercancel',function(){ y0=null; }); })();

  // できあがり：背景が透明の PNG（4200x4800）。作れない端末では小さくして作る（3150x3600）
  // 進み具合は段の数で：テンプレートを読む → 重ねる → PNG にする（3 段。1 段の中の細かさは出せない）
  async function finalPng(onStep){
    var st=onStep||function(){};
    st(0,T('wTpl')); var t=await tplImgs(true), sizes=[[JFSam.W0,JFSam.H0],[3150,3600]];
    for(var i=0;i<sizes.length;i++){
      try{ st(1/3,T('wMake')); await frame(); var c=JFSam.compose(S.cut,opt(t),sizes[i][0],sizes[i][1]);
        st(2/3,T('wSave')); await frame();
        var blob=await new Promise(function(ok){ c.toBlob(ok,'image/png'); }); st(1,T('wSave')); if(blob) return { canvas:c, blob:blob, w:c.width, h:c.height }; }
      catch(e){ if(i===sizes.length-1) throw e; }
    }
    throw new Error(T('finalFail'));
  }
  // 12/18 運営（15番）：クリエイト工房の頁は「5MBを超えています」で上げられない（工房の画面の表示で見た・公式の文書は未確認）
  //   12/18 運営「画質は極力下げずに 5MB 以下」：見た目が変わらない縮め方から順に試し、収まった所で止める。縦横を下げるのは最後
  //     ① そのまま（ブラウザの PNG）
  //     ② 自前の PNG（行ごとに一番縮む前処理を選ぶ＋圧縮）＋透明な所の色の情報を消す（見た目は同じ＝透明の所は見えない）
  //     ③ 色の細かさを 1段落とす（各色 256段→128段＝1段の差 2/255）④ 2段落とす（64段＝差 4/255）。透明の度合いは落とさない（人のふち・刀のふち）
  //     ⑤ それでも超える時だけ、④のまま縦横を 5% ずつ下げ、収まる一番大きい所で止める（縦横の比 7:8 はそのまま）
  //   WebP は工房の頁が受け付けるか分からないので使わない（PNG のまま）。圧縮の強さ：ブラウザの CompressionStream（deflate）は強さを選べない（既定の強さ）
  var SAVE_MAX=4.5*1024*1024;
  var CRC=null; function crc32(b,c){ if(!CRC){ CRC=new Int32Array(256); for(var n=0;n<256;n++){ var k=n; for(var j=0;j<8;j++) k=k&1?0xEDB88320^(k>>>1):k>>>1; CRC[n]=k; } } for(var i=0;i<b.length;i++) c=CRC[(c^b[i])&255]^(c>>>8); return c; }
  function chunk(type,data){ var out=new Uint8Array(12+data.length), dv=new DataView(out.buffer); dv.setUint32(0,data.length); for(var i=0;i<4;i++) out[4+i]=type.charCodeAt(i); out.set(data,8);
    dv.setUint32(8+data.length,(crc32(out.subarray(4,8+data.length),-1)^-1)>>>0); return out; }
  async function encPng(c,bits){ var w=c.width, h=c.height, d=c.getContext('2d').getImageData(0,0,w,h).data, st=1<<(8-bits), hf=st>>1, mk=255&~(st-1), rs=w*4, raw=new Uint8Array(h*(rs+1)), pr=new Uint8Array(rs), cur=new Uint8Array(rs), tb=[0,1,2,3,4].map(function(){ return new Uint8Array(rs); });
    for(var y=0;y<h;y++){ var o=y*rs;
      for(var x=0;x<rs;x+=4){ var a=d[o+x+3]; if(!a){ cur[x]=cur[x+1]=cur[x+2]=cur[x+3]=0; continue; } for(var k=0;k<3;k++){ var v=d[o+x+k]; if(bits<8){ v=v+hf; if(v>255) v=255; v&=mk; } cur[x+k]=v; } cur[x+3]=a; }
      var best=0, bs=Infinity;
      for(var f=0;f<5;f++){ var t=tb[f], sum=0;
        for(var i=0;i<rs;i++){ var A=i>=4?cur[i-4]:0, Bv=pr[i], C=i>=4?pr[i-4]:0, p;
          if(f===0) p=0; else if(f===1) p=A; else if(f===2) p=Bv; else if(f===3) p=(A+Bv)>>1; else { var q=A+Bv-C, pa=Math.abs(q-A), pb=Math.abs(q-Bv), pc=Math.abs(q-C); p=(pa<=pb&&pa<=pc)?A:(pb<=pc?Bv:C); }
          var r=(cur[i]-p)&255; t[i]=r; sum+=r<128?r:256-r; if(sum>=bs) break; }
        if(sum<bs){ bs=sum; best=f; } }
      raw[y*(rs+1)]=best; raw.set(tb[best],y*(rs+1)+1); var sw=pr; pr=cur; cur=sw;
      if((y&255)===255) await new Promise(function(ok){ setTimeout(ok,0); }); }   // 画面を止めない
    var z=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
    var hd=new Uint8Array(13), dv=new DataView(hd.buffer); dv.setUint32(0,w); dv.setUint32(4,h); hd[8]=8; hd[9]=6;
    return new Blob([new Uint8Array([137,80,78,71,13,10,26,10]),chunk('IHDR',hd),chunk('IDAT',z),chunk('IEND',new Uint8Array(0))],{ type:'image/png' }); }
  function scaled(src,k){ var u=Math.max(1,Math.floor(src.width/7*k)), c=document.createElement('canvas'); c.width=7*u; c.height=8*u; var x=c.getContext('2d'); x.imageSmoothingQuality='high'; x.drawImage(src,0,0,c.width,c.height); return c; }
  async function fitPng(f,max){ max=max||SAVE_MAX; var log=[], res=function(b,w,h,how,bits,k){ return { blob:b, w:w, h:h, how:how, bits:bits, k:k, tries:log.length, log:log }; };
    log.push(['そのまま',f.blob.size]); if(f.blob.size<=max) return res(f.blob,f.w,f.h,'そのまま',8,1);
    for(var bits=8;bits>=6;bits--){ var b=await encPng(f.canvas,bits); log.push(['自前の PNG・色 '+(1<<bits)+'段',b.size]); if(b.size<=max) return res(b,f.w,f.h,bits===8?'自前の PNG':'色を '+(1<<bits)+'段に',bits,1); }
    // 縦横は 5% ずつ。最後の大きさから見込んで、その1段上から試す（収まる一番大きい所で止める）
    var k0=Math.sqrt(max/b.size), n=Math.max(1,Math.ceil(Math.log(k0)/Math.log(0.95))-1);
    for(;n<80;n++){ var k=Math.pow(0.95,n), c=scaled(f.canvas,k), b2=await encPng(c,6); log.push(['縦横 '+Math.round(k*100)+'%',b2.size]); if(b2.size<=max) return res(b2,c.width,c.height,'縦横を '+Math.round(k*100)+'% に',6,k); }
    var c2=scaled(f.canvas,0.05); return res(await encPng(c2,6),c2.width,c2.height,'最後の守り',6,0.05); }   // 必ず収まる
  // 12/29 仕上げを作っている間は、ほかのボタンを押せなくする（押せると、別の画面へ移った後で、急に完成の画面へ飛んだ。道具 douse_test が見つけた）
  function tomeru(on){ $('s2').inert=on; document.querySelector('.bar').inert=on; }
  $('bDone').onclick=async function(){
    if($('bDone').disabled) return; tomeru(true); try{ await doneGo(); } finally{ tomeru(false); } };
  async function doneGo(){
    // 本物：できあがりを置き場に上げ、その住所を QR にする。見本では上げない
    $('bDone').disabled=true; var t0=performance.now(), W=waiter();
    try{ var f=await finalPng(function(p,lab){ W.set(p,lab); }); W.done(); S.final=f; S.finalMs=Math.round(performance.now()-t0); tm('出来上がり '+f.w+'x'+f.h+' '+(S.finalMs/1000).toFixed(2)+'秒');
      var m=$('mn').getContext('2d'); m.clearRect(0,0,224,256); m.drawImage(f.canvas,0,0,224,256); }
    catch(e){ W.done(); $('bDone').disabled=false; tm('失敗：'+(e&&e.message||e)); alert(T('finalFail')+'（'+(e&&e.message||e)+'）'); return; }
    $('bDone').disabled=false;
    S.saved=false; koboMsg('',''); koboGo(null); drSave(true,true); show(3);
    S.saveP=fitPng(f).then(function(x){ S.saveF=x; window.__save={ w:x.w, h:x.h, size:x.blob.size, tries:x.tries, full:f.blob.size, how:x.how, bits:x.bits, k:x.k, log:x.log }; tm('保存の物 '+x.w+'x'+x.h+' '+(x.blob.size/1048576).toFixed(2)+'MB（'+x.how+'）'); return x; });   // 画面は先に出し、保存する物は後ろで用意
    qrMake(S.saveP.then(function(x){ return x.blob; }));   // 12/28 運営「11.1MB で工房に上げられない」：QR で受け取る物も、保存と同じ 5MB 以下に収めた物を上げる（前は縮める前の物だった）
  };
  // 12/16 台帳10番：できあがりを置き場（final/）に上げ、2週間の期限つきリンクを QR にして左に出す。画面は先に出し、QR は後から（待たせない）
  //   置き場につないでいない端末（合言葉なし）は QR を出さない（今までどおり［保存する］だけ）
  var QRN=0, QR_ON=true;   // 2026-12-18 運営「QRいいよ」：リンクを知っている人は見られる・期限なし・2週間で写真を消すと使えなくなる。切る時は false
  async function qrMake(blob){ var my=++QRN, side=$('qrSide'); if(!QR_ON || !(K && K.isIn())){ side.hidden=true; return; }
    side.hidden=false; $('qrWait').hidden=false; $('qrWait').textContent=T('qrMaking'); var x=$('qrc').getContext('2d'); x.clearRect(0,0,448,448);
    try{ blob=await blob; if(my!==QRN) return; var key=''; if(CARD){ var m=/^(?:raw|done)\/\d+_([a-z0-9-]+)\.jpg$/.exec(CARD); key=m?m[1]:''; }
      var name=await K.putFinal(blob,key); if(my!==QRN) return; var url=await K.sign(name); if(my!==QRN) return;
      S.finalName=name; S.finalUrl=url; var q=qrcode(0,'M'); q.addData(url); q.make();
      var n=q.getModuleCount(), m4=4, cell=448/(n+2*m4); x.fillStyle='#fff'; x.fillRect(0,0,448,448); x.fillStyle='#000';
      for(var r=0;r<n;r++) for(var c=0;c<n;c++) if(q.isDark(r,c)) x.fillRect(Math.floor((c+m4)*cell),Math.floor((r+m4)*cell),Math.ceil(cell),Math.ceil(cell));
      $('qrWait').hidden=true; window.__qr={ url:url, name:name, modules:n }; }
    catch(e){ if(my!==QRN) return; $('qrWait').textContent=T('qrFail')+'（'+(e&&e.message||e)+'）'; window.__qr={ error:String(e&&e.message||e) }; } }
  // 12/18 台帳13番：クリエイト工房へ。工房の頁でカメラロールから写真を選んで送る（このタブレットからは送らない）
  //   先に［保存する］で写真に入れてあること（前に押したら注意だけ・勝手に保存しない）→ 工房の QR を読む → 開く先の頭を見せて［開く］
  function koboMsg(t,k){ var m=$('koboMsg'); m.textContent=t; m.className='kobm'+(k?' '+k:''); m.hidden=!t; }
  function koboGo(t){ $('kGoU').textContent=t?t.head:''; $('kGoOpen').href=t?t.url:'#'; $('kGo').hidden=!t; }
  var KOBO=false;
  $('bKobo').onclick=async function(){ if(KOBO || !S.final) return;
    if(!S.saved){ koboMsg(T('koboSaveFirst'),'kng'); return; }
    if(!window.JFQRBand || !window.JFKobo){ koboMsg('QR を読む部品を読めませんでした','kng'); return; }
    koboMsg('',''); KOBO=true; var t;
    try{ t=await JFQRBand.scan({ title:T('koboScan'), parse:JFKobo.parse, alt:'' }); }catch(e){ koboMsg(e.message,'kng'); }
    KOBO=false; if(!(t && t.url)) return;
    // 12/18 運営「QR を読むと送るサイトが開くから、そこからアップロードでいい」：読んだらすぐ工房の頁を開く。開けなかった（ポップアップが止められた）時だけ［開く］の窓を出す
    var w=null; try{ w=window.open(t.url,'_blank'); if(w){ try{ w.opener=null; }catch(e){} } }catch(e){ w=null; }   // 'noopener' を付けると戻り値が必ず null になるので、開いた後に切る
    if(!w) koboGo(t); else koboMsg(T('koboOpen'),''); };
  $('kGoOpen').onclick=function(){ setTimeout(function(){ koboGo(null); },0); };   // 開くのはリンクそのもの（新しい画面）
  $('kGoX').onclick=function(){ koboGo(null); };
  // 12/20 ［仕上げに戻る］は外した。戻るは左上の［もどる］（$('back')）1つ
  // 保存：iPad は共有の窓（写真に保存・AirDrop）。出せない端末はそのまま落とす
  $('bSave').onclick=async function(){ if(!S.final) return; var f=S.saveF || (S.saveP ? await S.saveP : S.final);   // 12/18 5MB の限りに収めた物
    var d=new Date(), p=function(x){ return (x<10?'0':'')+x; };
    var nm='samurai_'+d.getFullYear()+p(d.getMonth()+1)+p(d.getDate())+'_'+p(d.getHours())+p(d.getMinutes())+p(d.getSeconds())+'.png';
    var file=new File([f.blob],nm,{ type:'image/png' });
    function dl(){ var a=document.createElement('a'); a.href=URL.createObjectURL(file); a.download=nm; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); },4000); }
    // 12/16 ダウンロードが終わった印（クリエイト工房に送る前に要る）。共有の窓を閉じただけ（やめた）は終わっていない
    if(navigator.canShare && navigator.canShare({ files:[file] })){ try{ await navigator.share({ files:[file] }); S.saved=true; }catch(e){ if(!(e && e.name==='AbortError')){ dl(); S.saved=true; } } }
    else { dl(); S.saved=true; }
    if(S.saved) koboMsg('','');
  };
  // リストバンドの番号：2階のスマホで、組の番号を全員分つけて上げた写真（kumo.js）。どの番号を入れても同じ写真が開く
  var K=window.JFKumo, CARD=null, kOpen=false, NUMV='', swept=false; // kOpen＝写真を読んでいる間は押せない（2回開かないように）
  function kShow(){ var on=!!(K && K.isIn()); $('kOut').hidden=on; $('kOn').hidden=!on; numShow(); if(on && !swept){ swept=true; K.sweep().catch(function(){ swept=false; }); } if(on) kListLoad(); else kListDraw(); }
  // ---- 2026-12-29 今日の組の一覧（運営「名前とか時間とかで誰がわかるように」「店員がデザインの画面まで進めるから分かりやすさ命」）----
  //   出すのは今日写真が届いた組だけ。同じ鍵（バンドの番号・u お客さまの番号・x 予約外）を1つでも持つ写真は同じ組。名前・時間・人数は K.today()（/api/samurai）
  //   K.today() が読めない時も一覧は出す（番号と届いた時刻だけ）。行を押すと、番号で開いた時と同じ流れ（kGroup）
  function onS1(){ return !S.step || S.step===1; }   /* 2026-12-29 開いた直後は step がまだ無い＝初めの画面（前は読み直しも先の用意も始まらなかった） */
  var KL={ rows:null, busy:false, at:0, numOpen:false, seq:0 };
  function klP3(n){ n=String(n); return n.length<3?('00'+n).slice(-3):n; }
  function klBand(seq){ var a=(seq||[]).slice().sort(function(x,y){ return x-y; }), out=[], i=0; while(i<a.length){ var j=i; while(j+1<a.length && a[j+1]===a[j]+1) j++; out.push(j-i>=1?klP3(a[i])+'〜'+klP3(a[j]):klP3(a[i])); i=j+1; } return out.join('・'); }   /* up.js の band と同じ形 */
  function klHm(ms){ var d=new Date(ms); return ('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2); }   /* 予約の時間と同じ形（14:05） */
  async function kListLoad(){ if(!K || !K.isIn() || KL.busy) return; KL.busy=true; var my=++KL.seq;
    try{ var td=dayJ(Date.now()), r=await Promise.all([K.names('raw/'), K.names('done/').catch(function(){ return []; }), K.today?K.today().catch(function(){ return null; }):null, DRQ.then(drAll).catch(function(){ return []; })]);
      var ph=r[0].filter(function(g){ return dayJ(g.at)===td; }).concat(r[1].filter(function(g){ return dayJ(g.at)===td; }).map(function(g){ g.used=true; return g; })), G=(r[2]&&r[2].groups)||[], DR=r[3]||[], sets=[];
      ph.forEach(function(p){ var hit=sets.filter(function(s){ return p.nums.some(function(k){ return s.keys[k]; }); }), s=hit[0];
        if(!s){ s={ keys:{}, ph:[] }; sets.push(s); }
        hit.slice(1).forEach(function(o){ Object.keys(o.keys).forEach(function(k){ s.keys[k]=1; }); s.ph=s.ph.concat(o.ph); sets.splice(sets.indexOf(o),1); });
        p.nums.forEach(function(k){ s.keys[k]=1; }); s.ph.push(p); });
      KL.rows=sets.map(function(s){ var ks=Object.keys(s.keys), nums=ks.filter(function(k){ return /^\d+$/.test(k); }).map(Number), x=ks.map(function(k){ return /^x(\d+)$/.exec(k); }).filter(Boolean)[0];
        var g=G.filter(function(o){ return (o.ids||[]).some(function(i){ return s.keys['u'+i]; }) || (!x && (o.seq||[]).some(function(q){ return s.keys[String(q)]; })); })[0]||null;
        var raw=s.ph.filter(function(p){ return !p.used; }), bases=s.ph.map(function(p){ return baseOf(p.name); }), dr=DR.filter(function(d){ return d.p.some(function(p){ return p.base && bases.indexOf(p.base)>=0; }); });
        var at=Math.max.apply(null,s.ph.map(function(p){ return p.at; })), seq=g&&g.seq&&g.seq.length?g.seq:nums;
        return { no:x?T('xLabel')+('0'+x[1]).slice(-2):seq.length?klBand(seq):'—', tm:(g&&g.t)||klHm(at), nm:g&&g.nm?g.nm:'', sub:!g||!g.nm?(x&&nums.length?T('bandN')+' '+klBand(nums):''):'', pax:(g&&(g.pax||g.n))||nums.length||0, n:s.ph.length,
          st:dr.some(function(d){ return !d.done; })?'keep':raw.length?'new':'used', at:at, all:raw.concat(s.ph.filter(function(p){ return p.used; })), key:nums.length?String(nums.sort(function(a,b){ return a-b; })[0]):(ks.filter(function(k){ return /^u\d+$/.test(k); })[0]||ks[0]) }; })
        .sort(function(a,b){ return (a.st==='used'?1:0)-(b.st==='used'?1:0) || b.at-a.at; });
      if(my===KL.seq) KL.at=Date.now(); }
    catch(e){ if(my===KL.seq) KL.rows=null; }
    KL.busy=false; if(my===KL.seq){ kListDraw(); kWarm(); } }
  function kListDraw(){ var on=!!(K && K.isIn()) && Array.isArray(KL.rows), has=on && KL.rows.length>0, G=$('kListG');
    $('kList').hidden=!on; $('kOn').classList.toggle('haslist',has); document.querySelector('main').classList.toggle('klist',on && S.step!==2 && S.step!==3);
    $('kNumBtn').hidden=!has || KL.numOpen; $('kNumBox').hidden=has && !KL.numOpen; document.querySelector('#kList .kls').hidden=!has; document.querySelector('#kList .klo').hidden=!has;
    if(!on) return; G.innerHTML='';
    if(!has){ var p=document.createElement('p'); p.className='kln'; p.textContent=T('listNone'); G.appendChild(p); return; }
    KL.rows.forEach(function(r){ var b=document.createElement('button'); b.type='button'; b.className='klr'+(r.st==='used'?' used':''); b.disabled=kOpen;
      [['no',r.no],['tm',r.tm],['nm'+(r.nm?'':' none'),r.nm||r.sub||''],['px',r.pax?T('paxN',{ n:r.pax }):''],['kph',T('photosN',{ n:r.n })],['kst '+r.st,T(r.st==='new'?'stNew':r.st==='keep'?'keepTag':'usedTag')],['ar','›']].forEach(function(c){ var s=document.createElement('span'); s.className=c[0]; s.textContent=c[1]; b.appendChild(s); });
      b.onclick=function(){ kListOpen(r); }; G.appendChild(b); }); }
  async function kListOpen(r){ if(kOpen) return; kOpen=true; r.all.forEach(function(p){ delete WM.made[p.name]; });   /* 開いた組の用意は手放さない */ numShow(); kListDraw(); $('err').hidden=true; $('kQrErr').hidden=true;
    try{ PICKNUM=r.key; NUMV=''; await kGroup(r.all); }
    catch(e){ $('err').textContent=e.message; $('err').hidden=false; if(!K.isIn()) kShow(); }
    kOpen=false; numShow(); kListDraw(); }
  // 2026-12-29 運営「タブレットめっちゃ重い」：会社のパソコンが切り終えた写真でも、押してから AI で顔の所を調べていて待たせていた。一覧を見ている間に、上の3枚【仮置き】まで先に用意しておく
  //   先に用意するのは、切り終えた印がある写真だけ（この端末で切る重い仕事は始めない）。1枚ずつ・さわった直後は始めない・組を押したら次は始めない。一覧の上から外れた物は手放す。写真はこの端末の中だけ
  var WM={ on:false, made:{}, touch:0 }, WARMMAX=3;
  document.addEventListener('pointerdown',function(){ WM.touch=Date.now(); },true);
  function warmOk(){ return onS1() && !kOpen && !document.hidden && $('kPick').hidden && K.isIn(); }
  async function kWarm(){ if(WM.on || !KL.rows || !warmOk()) return; WM.on=true;
    try{ var want=[]; KL.rows.forEach(function(r){ if(r.st==='new') r.all.forEach(function(p){ if(!p.used && want.length<WARMMAX) want.push(p.name); }); });
      Object.keys(WM.made).forEach(function(n){ if(want.indexOf(n)<0){ delete PREP[n]; delete WM.made[n]; } });
      if(!window.JFAI || !(await JFAI.ready)) return;
      for(var i=0;i<want.length;i++){ if(PREP[want[i]]) continue; var st=await K.pcState(want[i]); if(!st.cut) continue;
        while(warmOk() && Date.now()-WM.touch<1500) await new Promise(function(ok){ setTimeout(ok,300); });
        if(!warmOk()) return; WM.made[want[i]]=1; await prep(want[i]).p; } }
    catch(e){} finally{ WM.on=false; } }
  $('kListRe').onclick=function(){ kListLoad(); };
  $('kNumBtn').onclick=function(){ KL.numOpen=true; kListDraw(); $('numv').scrollIntoView({ block:'center' }); };
  setInterval(function(){ if(onS1() && !kOpen && !document.hidden && $('kPick').hidden && Date.now()-KL.at>20000) kListLoad(); },5000);   /* 初めの画面にいる間だけ、20秒ごとに読み直す（2階で上げた写真が出る） */
  document.addEventListener('visibilitychange',function(){ if(!document.hidden && onS1() && !kOpen) kListLoad(); });
  function numShow(){ $('numv').textContent=NUMV||'—'; $('numv').classList.toggle('empty',!NUMV); [].forEach.call($('pad').children,function(b){ b.disabled=kOpen || (b.dataset.k==='go' && !NUMV); }); }
  // ---- 12/28 運営「デザインも保存できないか」「一時保存押さずに終わらせちゃっても一時保存かってにして」：作りかけ・作成ずみのデザインを覚える ----
  //   変えるたびに自動で残す（0.7秒おいて）。［一時保存］は残して①へ戻る（写真は「終わり」にしない）。［次へ］で作成ずみ（done）
  //   置き場はこの端末の中（IndexedDB jf-sam-draft）だけ・今日の分だけ（日が変わったら消す）・外へは出さない。開くのは同じ組の QR・番号を読んだ時だけ（前のお客さまの顔を①に出さない）
  //   中身：写真の名前（この端末で撮った写真は写真そのもの）・デザイン・色・フィルター・位置・文字・消しゴムで消した所（1点1ビット）・小さな絵。切り抜きそのものは持たない（PC の PNG か覚えた切り抜きを使う）
  //   作成ずみの物を直したら、別の1件として残す（1枚の写真から何人かが作っても消えない）
  var DRMAX=60, DRDB=null, DRT=0, DRQ=Promise.resolve(true), ALN=0, ALID=new WeakMap(), ALZ=new WeakMap();
  function drDb(){ if(DRDB) return DRDB; DRDB=new Promise(function(ok){ try{ var q=indexedDB.open('jf-sam-draft',1); q.onupgradeneeded=function(){ q.result.createObjectStore('d',{ keyPath:'id' }); }; q.onsuccess=function(){ ok(q.result); }; q.onerror=function(){ ok(null); }; }catch(e){ ok(null); } }); return DRDB; }
  function drReq(mode,fn){ return drDb().then(function(db){ if(!db) throw new Error('この端末に残せません'); return new Promise(function(ok,ng){ var tx=db.transaction('d',mode), q=fn(tx.objectStore('d')); tx.oncomplete=function(){ ok(q&&q.result); }; tx.onerror=tx.onabort=function(){ ng(tx.error||new Error('この端末に残せません')); }; }); }); }
  function drToday(){ return dayJ(Date.now()); }
  function baseOf(n){ return String(n||'').replace(/^(raw|done)\//,''); }
  // 今日の物だけ返す（新しい順）。前の日の物はここで消す
  async function drAll(){ try{ var a=await drReq('readonly',function(st){ return st.getAll(); })||[], td=drToday(), old=a.filter(function(r){ return r.day!==td; }); a=a.filter(function(r){ return r.day===td; }).sort(function(x,y){ return y.at-x.at; });
    old=old.concat(a.splice(DRMAX)); if(old.length) await drReq('readwrite',function(st){ old.forEach(function(r){ st.delete(r.id); }); }); return a; }catch(e){ return []; } }
  function alId(a){ if(!ALID.has(a)) ALID.set(a,++ALN); return ALID.get(a); }
  function erased(c){ return c&&c._al&&c._al.cur!==c._al.orig ? c._al : null; }
  function drSig(){ return JSON.stringify([S.d,S.c,fKey(),S.adj,S.tx,S.ex.map(function(e){ return e.id+baseOf(e.name); }),[S.cut].concat(S.ex.map(function(e){ return e.cut; })).map(function(c){ var z=erased(c); return z?alId(z.cur):0; })]); }
  // 消した所：1点1ビットにして縮める（同じ物は1回だけ）
  function packAl(z){ if(!ALZ.has(z.cur)){ var o=z.orig, u=z.cur, b=new Uint8Array((o.length+7)>>3); for(var i=0;i<o.length;i++) if(o[i]&&!u[i]) b[i>>3]|=1<<(i&7);
      ALZ.set(z.cur,new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer().then(function(z2){ return { n:o.length, z:z2 }; })); } return ALZ.get(z.cur); }
  async function putAl(c,m){ if(!m) return; var a=cutAlpha(c); if(a.length!==m.n) throw new Error('写真の大きさが違います'); var b=new Uint8Array(await new Response(new Blob([m.z]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), u=new Uint8Array(a);
    for(var i=0;i<u.length;i++) if(b[i>>3]&(1<<(i&7))) u[i]=0; c._al=c._al||{ orig:a }; c._al.orig=a; c._al.cur=u; setAlpha(u,c); if(CUTS.indexOf(c)<0) CUTS.push(c); ALZ.set(u,Promise.resolve(m)); }
  function thumbUrl(){ var c=document.createElement('canvas'); c.width=280; c.height=320; var x=c.getContext('2d'); x.fillStyle='#E4E7EB'; x.fillRect(0,0,280,320); x.drawImage($('pv'),0,0,280,320); return c.toDataURL('image/jpeg',0.8); }
  // 開いた時：ここから変えたら残す
  function drBegin(name,file,rec){ clearTimeout(DRT); DRT=0; S.mname=name||''; S.mfile=file||null; S.did=rec?rec.id:null; S.ddone=!!(rec&&rec.done); S.dsig=drSig(); }
  // 残す。force＝変えていなくても・done＝作成ずみ。中身はこの場で写し取る（後で画面が次のお客さまに変わっても混ざらない）
  function drSave(force,done){ clearTimeout(DRT); DRT=0; if(!S.cut || S.dsig==null) return DRQ;
    var g=drSig(), ch=g!==S.dsig; if(!ch && !force) return DRQ; if(!ch && S.did && S.ddone) return DRQ;
    if(!S.did || (S.ddone && ch)){ S.did='d'+Date.now()+Math.random().toString(36).slice(2,7); S.ddone=false; }
    if(done) S.ddone=true; S.dsig=g;
    var tx=(S.tx||[]).filter(function(x){ return x.s.trim(); }), ps=[{ id:'p', cut:S.cut, name:S.mname, file:S.mfile }].concat(S.ex);
    var rec={ id:S.did, day:drToday(), at:Date.now(), done:S.ddone, th:thumbUrl(), st:JSON.parse(JSON.stringify({ d:S.d, c:S.c, cs:!!S.cs, filter:S.filter, ara:S.ara||{}, adj:S.adj, tx:tx })) };
    var al=ps.map(function(p){ var z=erased(p.cut); return z?packAl(z):null; }); rec.p=ps.map(function(p){ return { id:p.id, base:baseOf(p.name), file:p.name?null:p.file, own:!p.cut.info.pc }; });
    DRQ=Promise.all(al).then(function(m){ m.forEach(function(x,i){ rec.p[i].al=x; }); return drReq('readwrite',function(st){ return st.put(rec); }); }).then(function(){ return true; },function(e){ tm('残せませんでした：'+(e&&e.message||e)); return false; });
    return DRQ; }
  function drSoon(){ if(S.dsig==null || S.step!==2) return; clearTimeout(DRT); DRT=setTimeout(function(){ drSave(); },700); }
  document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='hidden') drSave(); });
  window.addEventListener('pagehide',function(){ drSave(); });
  // ①：今日の作りかけの数だけ出す（絵は出さない）。この端末で撮った写真は QR が無いので、押すと開ける
  async function drHome(msg){ await DRQ; var a=await drAll(), q=a.filter(function(r){ return !r.done && r.p[0].base; }).length, f=a.filter(function(r){ return !r.p[0].base; });
    $('drMsg').textContent=msg||''; $('drMsg').hidden=!msg; $('drN').textContent=T('drCount',{ n:q }); $('drN').hidden=!q||!!msg; $('drMine').textContent=T('drMine',{ n:f.length })+' ›'; $('drMine').hidden=!f.length; $('drBox').hidden=!(msg||q||f.length); }
  $('drMine').onclick=async function(){ var a=(await drAll()).filter(function(r){ return !r.p[0].base; }); if(a.length) kPickShow([],false,false,a); else drHome(); };
  $('bKeep').onclick=async function(){ if(!S.cut || KEEPING) return; KEEPING=true; $('bKeep').disabled=true; txClean(); TXE=null;
    var ok=await drSave(true,S.ddone); KEEPING=false; $('bKeep').disabled=false;
    if(!ok){ alert(T('keepNg')); return; }
    var mine=!S.mname; CARD=null; PICKNUM=''; resetAll(); show(1); drHome(T(mine?'keptMine':'kept')); };
  var KEEPING=false;
  // 続きから開く。1人でも読めない時は開かない（人が欠けたまま上書きしない）
  async function drOpen(rec){ if(kOpen) return; kOpen=true; numShow(); lostHide(); $('err').hidden=true; var W=waiter();
    try{ W.set(0.01,T('wRead')); await DRQ; var raw=null, jobs=[], res=[], i;
      for(i=0;i<rec.p.length;i++){ var p=rec.p[i], nm='';
        if(p.base){ if(!raw){ var l=(await K.names('raw/')).concat(await K.names('done/')); raw={}; l.forEach(function(g){ raw[baseOf(g.name)]=raw[baseOf(g.name)]||g.name; }); } nm=raw[p.base]; if(!nm) throw new Error('置き場に写真がありません'); }
        jobs.push({ nm:nm, o:nm&&!p.own?prep(nm):cutJob(nm?{ name:nm, own:true }:{ file:p.file }) }); }
      for(i=0;i<jobs.length;i++) res.push(await waitJob(jobs[i].o,W,0.01+0.84*i/jobs.length,0.01+0.84*(i+1)/jobs.length,i===0));
      resetAll(); CARD=jobs[0].nm||null; S.inImg=res[0].img; S.cut=cutOf(res[0]); eraseSetup();
      var put=function(){ var z=JSON.parse(JSON.stringify(rec.st)); S.d=z.d; S.c=z.c; S.cs=z.cs!==false; S.filter=z.filter; S.ara=z.ara||{}; araBar(); S.pos=JFSam.TPL[z.d].pos; S.size='big'; S.adj=z.adj; S.tx=z.tx; $('itC').disabled=z.d==='n'; };
      for(i=1;i<res.length;i++) S.ex.push({ id:rec.p[i].id, cut:cutOf(res[i]), name:jobs[i].nm, file:rec.p[i].file });
      for(i=0;i<res.length;i++) await putAl(i?S.ex[i-1].cut:S.cut,rec.p[i].al);
      put(); swatch(); W.set(0.86,T('wFin')); await frame(); designs(); put(); mark('td','d'); await thumbs(function(k,n){ W.set(0.86+0.12*k/n,T('wFin')); });
      UNDO=[]; REDO=[]; histBtns(); await paint(); drBegin(jobs[0].nm,rec.p[0].file,rec); show(2); ui(); window.__done={ draft:rec.id, ex:S.ex.length }; }
    catch(e){ $('err').hidden=false; $('err').textContent=T('readFail')+'（'+(e&&e.message||e)+'）'; window.__done={ error:String(e) }; if(!S.cut) show(1); }
    finally{ W.done(); $('ph').hidden=true; kOpen=false; numShow(); } }
  // その組の写真から作った物（作りかけが先・新しい順）
  async function drOf(all){ var b=all.map(function(g){ return baseOf(g.name); }); await DRQ; return (await drAll()).filter(function(r){ return r.p.some(function(p){ return p.base && b.indexOf(p.base)>=0; }); }).sort(function(x,y){ return (x.done?1:0)-(y.done?1:0) || y.at-x.at; }); }
  function drCards(list){ var G=$('kDrG'); G.innerHTML=''; $('kDr').hidden=!list.length;
    list.forEach(function(r){ var b=document.createElement('button'), d=new Date(r.at), t=d.getHours()+':'+('0'+d.getMinutes()).slice(-2), im=new Image(), em=document.createElement('em'), s=document.createElement('span'); b.type='button'; im.alt=''; im.src=r.th; em.textContent=T(r.done?'usedTag':'keepTag'); em.className=r.done?'':'now'; s.textContent=t; b.setAttribute('aria-label',T('contT')+'・'+em.textContent+'・'+t);
      b.appendChild(im); b.appendChild(em); b.appendChild(s); b.onclick=function(){ $('kPick').hidden=true; ADDMODE=false; drOpen(r); }; G.appendChild(b); }); }

  // 12/28 運営「次のお客様へを押したら終わりとかやめない？戻れるように救済いるよ」：［次のお客さまへ］の後でも、その日のうちは同じ QR・番号で開き直せる。
  //   「終わり」（done/ へ移す）は残す＝2階のスマホが「まだデザインしていない写真」を数えているため。ここでは、今日 done/ に入った同じ組の写真を後ろに足して返す（used＝作成ずみ）。
  //   今日の分だけ（バンドの番号は毎日 1 から）。done/ を読めない時は今まで通り（raw/ だけ）。2階で「前の写真と置き換える」で外した写真も同じ印で出る（見分ける印が無い）
  function dayJ(t){ return new Date(t+9*3600e3).toISOString().slice(0,10); }
  async function findToday(num){ var a=await K.findAllX(num), u=[];
    try{ var k0=K.norm(num); if(k0){ var ks=await K.expand([k0]), td=dayJ(Date.now()), have=a.map(function(g){ return g.name.replace(/^raw\//,''); });
      u=(await K.names('done/')).filter(function(g){ return dayJ(g.at)===td && have.indexOf(g.name.replace(/^done\//,''))<0 && g.nums.some(function(k){ return ks.indexOf(k)>=0; }); }).sort(function(x,y){ return x.at-y.at; }); } }catch(e){ u=[]; }
    u.forEach(function(g){ g.used=true; }); return a.concat(u); }
  async function kOpenNum(){ if(!NUMV || kOpen) return; kOpen=true; numShow(); $('err').hidden=true;
    try{ var all=await findToday(NUMV);
      if(!all.length) throw new Error(T('noPhotoNum',{ n:NUMV }));
      PICKNUM=NUMV; NUMV='';
      await kGroup(all); }
    catch(e){ $('err').textContent=e.message; $('err').hidden=false; if(!K.isIn()) kShow(); }
    kOpen=false; numShow(); }
  // 12/15 運営「1つのバーコードで複数写真を上げたい」：その番号の写真が2枚以上なら並べる。終えたら残りをまた出す
  //   12/18 運営「複数枚の写真を選べない」：チェックで選ぶ（EXMAX 枚まで・初めは印なし＝12/28）→ 選んだ全部を人のレイヤーに（1枚目が主の人）
  var PICKNUM='', PK=null, PREAD=5;   /* 12/28 先に切り抜いておくのは5枚まで（20枚を一度に用意すると重い）。残りは選んだ時に */
  async function kGroup(all){ all.filter(function(g){ return !g.used; }).slice(0,PREAD).forEach(function(g){ prep(g.name); });   // 12/18 組が分かった時点で、後ろで切り抜きを始めておく（開いた時は出すだけ）
    var dr=await drOf(all); if(all.length===1 && !dr.length) await kOpenMany([all[0].name]); else kPickShow(all,false,false,dr); }
  async function kOpenMany(names){ CARD=names[0]; await run(null, names[0], names.slice(1)); }
  async function kOpenOne(name){ await kOpenMany([name]); }
  function kPickDraw(){ var n=PK.sel.length; $('kPickGo').textContent=n ? T(PK.add?'pickAddGo':'pickGo',{ n:n }) : T('pickNone'); $('kPickGo').disabled=!n;
    [].forEach.call($('kPickG').children,function(b){ b.setAttribute('aria-pressed',PK.sel.indexOf(b.dataset.n)>=0); }); }
  function kPickShow(all,after,add,dr){ drCards(dr||[]); $('kNewT').hidden=!(dr&&dr.length&&all.length); $('kPickGo').hidden=$('kPickG').hidden=!all.length;
    var max=add ? Math.max(1,EXMAX-1-S.ex.length) : EXMAX;
    PK={ all:all, add:!!add, max:max, sel:all.length===1 ? [all[0].name] : [] };   // 12/28 店の声「初めから全部選ばれていて、1枚だけ使う時に残りを外すのが使いづらい」：初めは何も選ばない（1枚しか無い時だけ選んでおく）
    ADDMODE=!!add;
    $('kPickT').hidden=!!(dr&&dr.length); $('kPickT').textContent=add ? T('pickAdd',{ m:max }) : after ? T('pickAfter',{ n:all.length }) : T('pickT',{ n:all.length, m:max });
    $('kPickE').hidden=true;
    var G=$('kPickG'); G.innerHTML=''; $('kPick').hidden=false;
    var np=0; all.forEach(function(g,i){ if(!g.used && np++<PREAD) prep(g.name); var b=document.createElement('button'); b.type='button'; b.dataset.n=g.name; b.setAttribute('aria-label',T('nth',{ n:i+1 })+(g.used?'・'+T('usedTag'):'')); b.innerHTML='<b>'+(i+1)+'</b><i></i>'; if(g.used){ var em=document.createElement('em'); em.textContent=T('usedTag'); b.appendChild(em); }   /* 作成ずみは開く時に用意する（先に切らない＝重くしない） */ G.appendChild(b);
      K.get(g.name).then(function(bl){ var im=new Image(); im.alt=''; im.src=URL.createObjectURL(bl); b.insertBefore(im,b.firstChild); },function(){});
      b.onclick=function(){ var k=PK.sel.indexOf(g.name); $('kPickE').hidden=true;
        if(k>=0) PK.sel.splice(k,1); else if(PK.sel.length>=PK.max){ $('kPickE').textContent=T('pickMax',{ m:PK.max }); $('kPickE').hidden=false; } else { PK.sel.push(g.name); prep(g.name); }
        kPickDraw(); }; });
    kPickDraw(); }
  $('kPickGo').onclick=async function(){ if(!PK || !PK.sel.length || kOpen) return;
    var order=PK.all.map(function(g){ return g.name; }).filter(function(n){ return PK.sel.indexOf(n)>=0; }), add=PK.add; $('kPick').hidden=true; ADDMODE=false;
    if(add){ for(var i=0;i<order.length && 1+S.ex.length<EXMAX;i++) await addPhoto(null,order[i]); return; }
    kOpen=true; numShow(); $('err').hidden=true;
    try{ await kOpenMany(order); }catch(e){ $('err').textContent=e.message; $('err').hidden=false; } kOpen=false; numShow(); };
  var ADDMODE=false; // 12/16 写真を足す時も同じ窓を使う（閉じても組は終えない）
  $('kPickX').onclick=function(){ $('kPick').hidden=true; if(ADDMODE){ ADDMODE=false; return; } PICKNUM=''; };
  $('pad').onclick=function(e){ var b=e.target.closest('button'); if(!b || b.disabled) return; var k=b.dataset.k;
    if(k==='go'){ kOpenNum(); return; }
    if(k==='del') NUMV=NUMV.slice(0,-1); else if(NUMV.length<5) NUMV=(NUMV+k).replace(/^0+/,'');
    $('err').hidden=true; numShow(); };
  $('kIn').onclick=async function(){ var pw=$('kPw').value; if(!pw) return; $('kIn').disabled=true; $('kErr').hidden=true;
    try{ await K.signIn(pw); $('kPw').value=''; kShow(); }
    catch(e){ $('kErr').textContent=e.message; $('kErr').hidden=false; }
    finally{ $('kIn').disabled=false; } };
  $('kPw').onkeydown=function(e){ if(e.key==='Enter') $('kIn').click(); };
  // 12/16 合言葉なし：社員アプリの「店の機械」（運営だけ）に出した QR（jfsam1:…・使い捨て）を読んでつなぐ。ほかの QR を読んだ時は何もしない
  $('kPair').onclick=async function(){ if(!window.JFQRBand || !K) return; $('kErr').hidden=true;
    var r; try{ r=await JFQRBand.scan({ title:'店の機械の QR を読む', parse:function(t){ return K.pairOf(t); }, alt:'' }); }catch(e){ $('kErr').textContent=e.message; $('kErr').hidden=false; return; }
    if(!r) return; $('kPair').disabled=true;
    try{ await K.useLink(r.vt,r.th); kShow(); }
    catch(e){ $('kErr').textContent=e.message; $('kErr').hidden=false; }
    finally{ $('kPair').disabled=false; } };

  $('home').hidden = new URLSearchParams(location.search).get('from')!=='kiosk';
  // 12/18 運営「デザインが終わったらリセット」：デザイン・色・フィルター・レイヤー（並び・隠す・位置）・文字・足した写真・消しゴムを全部初めに戻す。写真を開く時にも同じ物を通す
  function resetAll(){ drSave(); CUTS.forEach(function(c){ if(erased(c)) setAlpha(c._al.orig,c); });   /* 先に用意した切り抜きと同じ物なので、消しゴムの跡を戻してから手放す（次に新しく作る時に欠けたままにしない） */
    S.dsig=null; S.did=null; S.ddone=false; S.mname=''; S.mfile=null; QRN++; $('qrSide').hidden=true; S.saved=false; S.final=null; S.saveF=null; S.saveP=null; S.finalName=S.finalUrl=null; koboMsg('',''); koboGo(null);
    if(BR.on) brushOff(); BR.mode='e'; BR.size=24; $('brS').value='24'; ER=null; CUTS=[]; vzReset(); S.sel=null; S.ex=[]; S.tx=[]; TXE=null; TXD={ font:'bold', col:null }; $('txIn').value='';
    $('itC').disabled=false; $('pvw').classList.remove('erase'); $('pvd').getContext('2d').clearRect(0,0,525,600); S.cut=null; GN='gAll'; S.d='a'; S.c='red'; S.cs=false; S.filter='plane'; S.ara={}; araBar(); S.pos=JFSam.TPL.a.pos; S.size='big'; swatch();
    autoShow(false); if(SH) sheet(null); $('menu').hidden=true; S.adj=JFSam.ADJ0(); UNDO=[]; REDO=[]; NUD=null; histBtns(); }
  $('bNext').onclick=function(){ var used=usedNames(), pn=PICKNUM; CARD=null;
    if(used.length){ Promise.all(used.map(function(n){ return K.done(n); })).then(function(){ used.forEach(function(n){ delete PREP[n]; }); if(!pn) return; return K.findAllX(pn).then(function(rest){ rest=rest.filter(function(x){ return used.indexOf(x.name)<0; }); if(rest.length) kPickShow(rest,true); else PICKNUM=''; }); },function(e){ $('err').textContent='前のお客さまの写真を「終わり」にできませんでした（'+e.message+'）'; $('err').hidden=false; }); }
    resetAll(); show(1); drHome(); };

  // 試験用（見本だけ）：o = { d, c, filter, pos, size, full } の仕上げを PNG で返す（pos・size を省くとデザインの初めの値）
  kShow(); drHome();
  // ---- 12/18 5言語（運営）：館内案内から入った時は館内案内の言語（?lang=）。上の帯の右に切り替え ----
  if(window.JFT){ JFT.apply();
    { var sel=$('lng'); /* 12/29：館内案内の中で開いた時も出す（途中で替えられるように） */ JFT.LANGS.forEach(function(l){ var o=document.createElement('option'); o.value=l.code; o.textContent=l.short+' '+l.native; sel.appendChild(o); }); sel.value=JFT.lang(); $('lngBox').hidden=false;
      sel.onchange=function(){ JFT.set(sel.value); }; }
    document.documentElement.lang=JFT.lang();
    // 言語を変えた時：作ってから出す文言（デザインの見本の札・レイヤー・板の題・消しゴムの帯・文字の板）を作り直す。打っている文字や選んだ物はそのまま
    JFT.on(function(c){ document.documentElement.lang=c; if(S.cut) designs(); if(SH){ $('shT').textContent=T({ D:'dDesign', C:'dColor', F:'dFilter', L:'dLayer', X:'dText' }[SH]); if(SH==='L') layers(); if(SH==='X') txButtons(); } if(PK && !$('kPick').hidden) kPickDraw(); eraseMsg(''); ui(); drHome(); }); }
  // ---- 12/18 全画面（運営「全画面じゃなくなっている」）----
  //   ページとして開いた（ホーム画面に追加していない・館内案内の外へ出た）時は、ブラウザーの帯が出る。最初に触った時に全画面にし、抜けたら次に触った時にまた全画面にする
  //   館内案内の中（iframe）では、館内案内が全画面のアプリなので何もしない（iframe の中から全画面にすると館内案内の帯まで消えるため）
  (function(){ if(window.top!==window) return; var el=document.documentElement;
    var inApp=function(){ try{ return matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: standalone)').matches; }catch(e){ return false; } };
    function go(){ if(inApp() || document.fullscreenElement || !el.requestFullscreen) return; var p=el.requestFullscreen({ navigationUI:'hide' }); if(p && p.catch) p.catch(function(){}); }
    document.addEventListener('pointerdown',go,true);
    window.__fs=function(){ return { inApp:inApp(), fs:!!document.fullscreenElement }; }; })();
  window.__render=async function(o){ S.d=o.d||S.d; S.c=o.c||S.c; S.filter=o.filter||'plane'; S.pos=o.pos||JFSam.TPL[S.d].pos; S.size=o.size||'big';
    var t0=performance.now();
    if(o.full){ var f=await finalPng(); return { url:f.canvas.toDataURL('image/png'), w:f.w, h:f.h, ms:Math.round(performance.now()-t0) }; }
    var t=await tplImgs(false); return { url:JFSam.compose(S.cut,opt(t),525,600).toDataURL('image/png'), ms:Math.round(performance.now()-t0) }; };
  // 12/15 運営「タブレットではQR読み込みにしよう」：リストバンドの QR（qrband.js）で開く。2階はスタッフのアプリで組を選んで上げ、置く名前に組の全員の u{お客さまの番号} が入る。予約外など番号だけの写真は番号で開く
  $('kQr').onclick=async function(){ if(kOpen || !window.JFQRBand) return; var m=$('kQrErr'); m.hidden=true; $('err').hidden=true;
    var r; try{ r=await JFQRBand.scan(); }catch(e){ m.textContent=e.message; m.hidden=false; return; }
    if(!r || kOpen) return; kOpen=true; numShow(); $('kQr').disabled=true;
    // 12/18 運営「QR が機能していない」：2階で番号だけ（予約外など）で上げた写真は名前に u{お客さまの番号} が無い → 館内のデータで同じ組のバンドの番号を引いて探し直す（findAllX）
    try{ var all=await findToday(r.key);
      if(!all.length){ m.textContent=T('noPhotoQr'); m.hidden=false; $('kOn').hidden=false; $('numv').scrollIntoView({ block:'center' }); }
      else { PICKNUM=r.key; NUMV=''; await kGroup(all); } }
    catch(e){ m.textContent=e.message; m.hidden=false; if(!K.isIn()) kShow(); }
    kOpen=false; $('kQr').disabled=false; numShow(); };
  $('bNext').addEventListener('click',function(){ $('kQrErr').hidden=true; });
  window.__state=function(){ return { d:S.d, c:S.c, filter:S.filter, ara:(S.ara||{})[S.filter]|0, ex:S.ex.length, tx:(S.tx||[]).map(function(x){ return x.s; }), o:S.adj&&S.adj.o||'', h:JSON.stringify(S.adj&&S.adj.h||{}), undo:UNDO.length, br:BR.mode+':'+BR.size, sheet:SH||'', sel:S.sel, card:CARD, pc:!!(window.__done&&window.__done.pc), prep:Object.keys(PREP).length }; };
  window.__adj=function(){ return { adj:JSON.parse(JSON.stringify(S.adj)), sel:S.sel, erase:!!(ER&&ER.on), undo:UNDO.length, redo:REDO.length, erased:!!(ER&&ER.cur!==ER.orig) }; };
  window.__rects=function(){ return rects(); }; window.__vz=function(){ return VZ; }; window.__br=function(){ return { on:BR.on, q:BR.q, mode:BR.mode, size:BR.size }; }; // 試験用（読むだけ）：人・文字・帯の今の四角と角度
  window.__fit=async function(max){ var x=await fitPng(S.final,max), bm=await createImageBitmap(x.blob), c=document.createElement('canvas'); c.width=bm.width; c.height=bm.height; var g=c.getContext('2d'); g.drawImage(bm,0,0); var d=g.getImageData(0,0,c.width,c.height).data, tr=0; for(var i=3;i<d.length;i+=4) if(d[i]<255) tr++;
    return { w:x.w, h:x.h, size:x.blob.size, tries:x.tries, trans:tr, type:x.blob.type, full:S.final.blob.size, fw:S.final.w, fh:S.final.h, how:x.how, bits:x.bits, log:x.log }; };
  // 試験用：元と保存の物を、同じ所（割合 r＝[x,y,w,h]）で切り出して返す（目で比べる絵のため）
  window.__cmp=async function(r){ var x=S.saveF||await S.saveP, bm=await createImageBitmap(x.blob), out=[];
    [[S.final.canvas,S.final.w,S.final.h],[bm,x.w,x.h]].forEach(function(s){ var c=document.createElement('canvas'); c.width=600; c.height=Math.round(600*r[3]/r[2]*(s[2]/s[1])*(s[1]/s[2])); var g=c.getContext('2d'); g.imageSmoothingEnabled=false; g.fillStyle='#fff'; g.fillRect(0,0,c.width,c.height);
      g.drawImage(s[0],r[0]*s[1],r[1]*s[2],r[2]*s[1],r[3]*s[2],0,0,c.width,c.height); out.push(c.toDataURL('image/png')); });
    var a=S.final.canvas.getContext('2d').getImageData(0,0,S.final.w,S.final.h).data, c2=document.createElement('canvas'); c2.width=x.w; c2.height=x.h; c2.getContext('2d').drawImage(bm,0,0); var b=c2.getContext('2d').getImageData(0,0,x.w,x.h).data, mx=0, sum=0, n=0;
    if(x.w===S.final.w){ for(var i=0;i<a.length;i+=4){ if(!a[i+3]) continue; for(var k=0;k<4;k++){ var dd=Math.abs(a[i+k]-b[i+k]); if(dd>mx) mx=dd; sum+=dd; n++; } } }
    return { a:out[0], b:out[1], maxDiff:mx, meanDiff:n?sum/n:0, how:x.how, size:x.blob.size, full:S.final.blob.size, w:x.w, h:x.h }; };   // 試験用：保存の物を max 以下に縮めて、大きさ・透明の数を返す
  window.__person=function(f){ return JFSam.person(S.cut,f).toDataURL('image/png'); };
  window.__shot=async function(o){ if(o.d){ S.c=o.c||'red'; S.cs=true; setTpl(o.d); swatch(); designs(); } if(o.filter){ S.filter=o.filter; [].forEach.call($('th').children,function(k){ k.setAttribute('aria-pressed', k.dataset.f===S.filter); }); } await paint(); return true; };
  window.__inPng=function(){ var c=document.createElement('canvas'); c.width=S.inImg.width; c.height=S.inImg.height; c.getContext('2d').putImageData(S.inImg,0,0); return c.toDataURL('image/png'); };
  window.__cutPng=function(){ var c=document.createElement('canvas'); c.width=S.cut.rgba.width; c.height=S.cut.rgba.height; var x=c.getContext('2d'); var id=x.createImageData(c.width,c.height); id.data.set(S.cut.rgba.data); x.putImageData(id,0,0); return c.toDataURL('image/png'); };
})();
