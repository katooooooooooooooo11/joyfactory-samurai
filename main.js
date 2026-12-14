(function(){
  'use strict';
  // 切り抜く大きさ（長い辺）。12MP のままは重いので縮める。試しに ?long=2400 のように変えられる（0＝縮めない）
  var LONG = (function(){ var v=new URLSearchParams(location.search).get('long'); return v===null ? 1600 : (+v || Infinity); })();
  var S = { cut:null, d:'a', c:'red', filter:'plane', pos:'right', size:'big', adj:null };
  // 時間を測る時だけ（?t=1）：かかった時間を画面の上に出す
  var TM = new URLSearchParams(location.search).has('t') ? document.createElement('p') : null;
  if (TM) { TM.style.cssText='margin:0;padding:6px 16px;font-size:13px;color:#E4B95A;background:#1B232D'; TM.textContent='長い辺 '+(LONG===Infinity?'縮めない':LONG)+'／画面 '+screen.width+'x'+screen.height+'（'+innerWidth+'x'+innerHeight+'・×'+(devicePixelRatio||1)+'）'; document.querySelector('.bar').after(TM);
    window.addEventListener('error',function(e){ tm('失敗：'+(e.message||e)); }); window.addEventListener('unhandledrejection',function(e){ tm('失敗：'+(e.reason&&e.reason.message||e.reason)); }); }
  function tm(t){ if (TM) TM.textContent += '／' + t; }
  var IMG = {};  // 読んだテンプレートの絵（同じ物は1回だけ読む）
  function img(src){ return IMG[src] || (IMG[src] = new Promise(function(ok,ng){ var im=new Image(); im.onload=function(){ ok(im); }; im.onerror=function(){ ng(new Error('テンプレートを読めません：'+src)); }; im.src=src; })); }
  async function tplImgs(full){ if(JFSam.TPL[S.d].none) return { img:null, front:null }; /* なし：テンプレートの絵は使わない */ var k=(JFSam.TPL[S.d].src||S.d)+'_'+S.c; /* F・G は c・d の字を借りる */ return { img: await img('tpl/'+(full?'full_':'pv_')+k+'.png'), front: S.d==='b' ? await img('tpl/'+(full?'fr_b_':'frpv_b_')+S.c+'.png') : null }; }
  function opt(t){ return { d:S.d, img:t.img, front:t.front, filter:S.filter, pos:S.pos, size:S.size, adj:S.adj }; }
  var $ = function(id){ return document.getElementById(id); };
  function show(n){ ['s1','s2','s3'].forEach(function(id,i){ $(id).classList.toggle('on', i===n-1); }); $('st').textContent = n+' / 3'; $('back').hidden = n===1; window.scrollTo(0,0); S.step=n; if(n===1) setTimeout(function(){ if(typeof kList==='function') kList(); },0);
    document.body.classList.toggle('s2', n===2); if(n!==2){ sheet(null); $('menu').hidden=true; } else { fit(); requestAnimationFrame(fit); } }
  $('back').onclick = function(){ show(Math.max(1,(S.step||1)-1)); };
  $('bShot').onclick = function(){ $('fShot').click(); };
  $('bPick').onclick = function(){ $('fPick').click(); };
  $('fShot').onchange = $('fPick').onchange = function(e){ var f=e.target.files[0]; e.target.value=''; if(f){ CARD=null; kOpen=true; [].forEach.call($('cards').children,function(x){ x.disabled=true; }); Promise.resolve(run(f)).then(null,function(){}).then(function(){ kOpen=false; if((S.step||1)===1) kList(); }); } };

  // 進み具合（全アプリ共通の JF.load：画面の上の棒＋札「切り抜いています 45%」）。％は本当に進んだ量（切り抜きは段と行の数から）
  //   待ちが長い時（2秒を過ぎて、残りが 3 秒より長い見込み）は「あと約◯秒」も出す
  function waiter(){ var L=JF.load.start('写真を読んでいます'), t0=performance.now();
    return { set:function(f,lab,eta){ var p=Math.max(0,Math.min(1,f)), el=performance.now()-t0, txt=lab;
        if(eta && el>2000 && p>0.05){ var rem=el*(1-p)/p; if(rem>3000) txt+='（あと約'+Math.ceil(rem/1000)+'秒）'; }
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
  async function run(file){
    $('err').hidden=true; var t0=performance.now(), W=waiter(); ['bShot','bPick'].forEach(function(id){ $(id).disabled=true; });
    try{
      // 段の割り振り：写真を読む 0〜5%・切り抜き 5〜85%・仕上げの用意 85〜100%
      W.set(0.01,'写真を読んでいます'); await frame();
      var tq=performance.now(); var img = await decode(file); showPhoto(img); var decMs=Math.round(performance.now()-tq);
      // AI（人の形）：動かない時は、色だけの切り抜きで続ける。理由は ?t=1 の札に出す
      var person=null, aiWhy='', aiMs=0;
      if(!window.JFAI) aiWhy='AI の部品を読めなかった';
      else { W.set(0.05,'AI で人の形を見ています'); await frame();
        var aiOk=await JFAI.ready;
        if(!aiOk) aiWhy='AI を用意できなかった：'+(JFAI.state.err||'理由不明');
        else { try{ var ta=performance.now(); person=await JFAI.person(img); aiMs=Math.round(performance.now()-ta); }catch(e){ person=null; aiWhy='AI が動かなかった：'+(e&&e.message||e); } } }
      W.set(0.12,'切り抜いています'); await frame();
      S.inImg = img; window.__prog=[];
      var r = await JFKey.cutAsync(img, person?{ person:person }:null, function(f){ W.set(0.12+0.73*f,'切り抜いています',true); window.__prog.push(Math.round(f*100)); });
      S.cut = { rgba:r.rgba, info:r.info, faces: person && person.F ? faces(person.F, r.rgba) : [] }; S.cut.bbox = JFSam.bbox(r.rgba); eraseSetup();
      S.ms = Math.round(performance.now()-t0); S.cutMs = r.info.ms;
      var tf=performance.now();
      W.set(0.85,'仕上げを用意しています'); await frame();
      S.filter='plane'; setTpl(S.d);
      designs(); await thumbs(function(k,nn){ W.set(0.85+0.13*k/nn,'仕上げを用意しています'); });
      await paint(); W.set(1,'仕上げを用意しています'); show(2); var finMs=Math.round(performance.now()-tf);
      window.__done = { faces:S.cut.faces, tm:{ dec:decMs, ai:aiMs, cut:r.info.tm, fin:finMs, all:Math.round(performance.now()-t0) }, ms:S.ms, cutMs:S.cutMs, w:img.width, h:img.height, gpu:r.info.gpu, gpuErr:r.info.gpuErr, ai:!!person, aiWhy:aiWhy, aiMs:aiMs, aiPx:r.info.aiPx, bladePx:r.info.bladePx, foldPx:r.info.foldPx, floorPx:r.info.floorPx, bgOff:r.info.bgOff, aiCut:r.info.ai, aiPer:person?Math.round(1000*person.P.reduce(function(t,v){return t+(v>0.5?1:0);},0)/person.P.length)/10:0, aiPrepMs:window.JFAI?JFAI.state.ms:0, aiRemade:window.JFAI?JFAI.state.remade:0 };
      tm(img.width+'x'+img.height+' 読む＋切り抜き '+(S.ms/1000).toFixed(2)+'秒');
      tm(person ? 'AI を使った（人の形 '+aiMs+'ms・ふさいだ画素 '+r.info.aiPx+'）' : 'AI を使わなかった（'+aiWhy+'）');
      tm(r.info.gpu ? 'WebGL を使った（'+r.info.gpuName+'）' : 'WebGL を使わなかった（'+(r.info.gpuErr||'理由不明')+'）');
    }catch(e){ $('err').hidden=false; $('err').textContent='写真を読めませんでした。もう一度撮ってください（'+(e&&e.message||e)+'）'; window.__done={error:String(e)}; tm('失敗：'+(e&&e.message||e)); }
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
      JFSam.filterPixels(id.data, side, side, f.id, bb.h/110); tx.putImageData(id,0,0); x.drawImage(tmp,0,0,128,128);
      b.appendChild(c); b.appendChild(document.createTextNode(f.ja));
      b.onclick=function(){ S.filter=f.id; [].forEach.call(th.children,function(k){ k.setAttribute('aria-pressed', k.dataset.f===S.filter); }); paint(); };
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
  function mark(box,key){ [].forEach.call($(box).children,function(k){ k.setAttribute('aria-pressed', k.dataset[key]===S[key]); }); }
  function designs(){
    var td=$('td'); td.innerHTML='';
    // 4人以上（AI が見つけた顔が JFSam.GROUP_MIN 以上）の写真だけ、大人数用の F・G も出す。3人以下は A〜E のまま
    // 先頭は［なし］（切り抜いた人だけ）。F・G の時も先頭
    var many=S.cut && (S.cut.faces||[]).length>=JFSam.GROUP_MIN, ds=many?'nabcdefg':'nabcde';
    if(!many && JFSam.TPL[S.d].group) setTpl('a');
    ds.split('').forEach(function(d,i){
      var b=document.createElement('button'); b.dataset.d=d; b.setAttribute('aria-pressed', d===S.d);
      var im=document.createElement('img'); im.className='chk'; im.alt='';
      im.src = d==='n' ? (S.cut ? JFSam.compose(S.cut,{ d:'n', filter:S.filter, pos:'center', size:'big' },140,160).toDataURL('image/png') : '') : 'tpl/th_'+d+'_'+S.c+'.png';
      b.appendChild(im); b.appendChild(document.createTextNode(d==='n' ? 'なし' : String.fromCharCode(64+ds.slice(1).indexOf(d)+1)));
      b.onclick=function(){ setTpl(d); mark('td','d'); paint(); };
      td.appendChild(b);
    });
  }
  var painting=0;
  async function paint(){ var my=++painting; var t=await tplImgs(false); if(my!==painting) return; S.tpv=t; var c=JFSam.compose(S.cut,opt(t),525,600); var x=$('pv').getContext('2d'); x.clearRect(0,0,525,600); x.drawImage(c,0,0); frameDraw(); }
  $('cc').onclick=function(e){ var b=e.target.closest('button'); if(!b) return; S.c=b.dataset.c; mark('cc','c'); designs(); paint(); };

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
    ER={ lab:lab, sizes:sizes, orig:cutAlpha(), on:false }; ER.cur=ER.orig; ER.people=people;
    S.sel=null; moveReset(); eraseMode(false);
  }
  function cutAlpha(){ var d=S.cut.rgba.data, a=new Uint8Array(d.length/4); for(var i=0;i<a.length;i++) a[i]=d[i*4+3]; return a; }
  function setAlpha(a){ var d=S.cut.rgba.data; for(var i=0;i<a.length;i++) d[i*4+3]=a[i]; S.cut._f={}; }
  function eraseMode(on){ if(!ER) return; ER.on=on; if(on){ S.sel=null; sheet(null); } $('pvw').classList.toggle('erase',on); $('pvd').getContext('2d').clearRect(0,0,525,600); eraseMsg(''); ui(); }
  function eraseMsg(t){ $('ersMsg').textContent = t || '消したい人を、指でなぞってください'; }
  // 仕上げの絵（525x600）の点 → 切り抜きの点（gousei.js の compose と同じ置き方。人を回している時は、回す前の向きに戻してから）
  function toCut(px,py){ var bb=S.cut.bbox, P=JFSam.place(S.cut,{ d:S.d, pos:S.pos, size:S.size, adj:S.adj },525,600), sc=P.scale, a=(S.adj.p&&S.adj.p.r)||0;
    if(a){ var cx=P.dx+P.dw/2, cy=P.dy+P.dh/2, ex=px-cx, ey=py-cy, c=Math.cos(-a), s=Math.sin(-a); px=cx+ex*c-ey*s; py=cy+ex*s+ey*c; }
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
    if(!keepBig){ eraseMsg('全員は消せません。消したい人だけをなぞってください'); return; }
    histPush();
    var na=new Uint8Array(cur), R=3;
    for(var i2=0;i2<na.length;i2++){ var L3=lab[i2]; if(L3&&hit[L3]) na[i2]=0; }
    // 塊のまわりの半透明のふち（塊に入っていない所）も、消した塊の近くなら消す
    for(var y2=0;y2<h;y2++) for(var x2=0;x2<w;x2++){ var p=y2*w+x2; if(lab[p]||!na[p]) continue; var nearHit=false, nearKeep=false;
      for(var yy=Math.max(0,y2-R);yy<=Math.min(h-1,y2+R);yy++) for(var xx=Math.max(0,x2-R);xx<=Math.min(w-1,x2+R);xx++){ var l=lab[yy*w+xx]; if(!l) continue; if(hit[l]) nearHit=true; else if(na[yy*w+xx]>128) nearKeep=true; }
      if(nearHit&&!nearKeep) na[p]=0; }
    setAlpha(na); ER.cur=na; eraseMsg((hitBig||1)+'人を消しました'); histBtns(); paint();
  }
  $('itErase').onclick=function(){ eraseMode(true); };
  $('okErase').onclick=function(){ eraseMode(false); };

  // ---- 元に戻す・やり直す（左上）・全部もどす（右上の［…］の中）----
  //   動かす・大きさ・回す・微調整・元の位置・消すの、どれも同じ流れで戻る
  //   1つの記録＝{ 動かした分, 切り抜きの透け具合 }。新しく動かしたり消したりしたら、やり直すの分は消える（ふつうのアプリと同じ）
  //   全部もどすも1つの操作として記録する（元に戻すで、全部もどす前に戻れる）。記録は 30 まで
  var UNDO=[], REDO=[], NUD=null;
  function snap(){ return { adj:JSON.parse(JSON.stringify(S.adj)), alpha:ER?ER.cur:null }; }
  function restore(z){ S.adj=JSON.parse(JSON.stringify(z.adj)); if(ER && z.alpha && z.alpha!==ER.cur){ setAlpha(z.alpha); ER.cur=z.alpha; } }
  function atStart(){ return ['p','t','b'].every(function(q){ return JFSam.isId(S.adj[q]); }) && (!ER || ER.cur===ER.orig); }
  function histBtns(){ $('bUndo').disabled=!UNDO.length; $('bRedo').disabled=!REDO.length; $('bEraseAll').disabled=atStart(); }
  function histPush(z){ UNDO.push(z||snap()); if(UNDO.length>30) UNDO.shift(); REDO=[]; NUD=null; histBtns(); }
  function moveReset(){ S.adj=JFSam.ADJ0(); UNDO=[]; REDO=[]; NUD=null; if($('bUndo')) histBtns(); }
  $('bUndo').onclick=function(){ if(!UNDO.length) return; REDO.push(snap()); restore(UNDO.pop()); NUD=null; if(ER&&ER.on) eraseMsg(''); histBtns(); paint(); };
  $('bRedo').onclick=function(){ if(!REDO.length) return; UNDO.push(snap()); restore(REDO.pop()); NUD=null; if(ER&&ER.on) eraseMsg(''); histBtns(); paint(); };
  $('bEraseAll').onclick=function(){ $('menu').hidden=true; $('bMore').setAttribute('aria-expanded','false'); if(!ER||atStart()) return; histPush(); S.adj=JFSam.ADJ0(); setAlpha(ER.orig); ER.cur=ER.orig; if(ER.on) eraseMsg(''); histBtns(); paint(); };
  $('bMore').onclick=function(){ var m=$('menu'); m.hidden=!m.hidden; this.setAttribute('aria-expanded',!m.hidden); };
  document.addEventListener('pointerdown',function(e){ if(!$('menu').hidden && !e.target.closest('#menu,#bMore')){ $('menu').hidden=true; $('bMore').setAttribute('aria-expanded','false'); } },true);

  // ---- 選ぶ：写真の上の人・文字・帯を押す。選ぶと紫の枠・四隅の丸（大きさ）・枠の下に［回す］［動かす］----
  //   動かせる範囲：物の真ん中が画面の外へ出ない（＝物の半分より外へは出ない）。大きさは 0.5〜2倍
  //   回すのは、0度の近くで吸いつく（SNAP 度以内なら 0度）（±3度。12/14 運営の決め）
  var SNAP=3, NSTEP=0.01; // NSTEP：微調整の矢印1回で動く量＝写真の幅の 1%（上下も同じ長さ。12/14 運営の決め）
  var LYR={ n:'p', a:'bpt', b:'btp', c:'btp', d:'btp', e:'btp', f:'bpt', g:'bpt' }; // レイヤーの並び（上に重なる物から）
  var NAME={ p:'人', t:'文字', b:'帯' };
  var ICON={ p:'<svg viewBox="0 0 24 24"><circle cx="12" cy="7" r="3.5"/><path d="M5 21c0-4 3-7 7-7s7 3 7 7"/></svg>',
    t:'<svg viewBox="0 0 24 24"><path d="M5 6V4h14v2M12 4v16M9 20h6"/></svg>',
    b:'<svg viewBox="0 0 24 24"><rect x="3" y="9" width="18" height="6" rx="1"/></svg>' };
  S.sel=null;
  // タブレットの幅（900 以上）：左の縦の帯はいつも出す・選んだ時は上に横一列（矢印はいつも出す）。スマホの幅は今までどおり
  var TABQ=window.matchMedia('(min-width:900px)'), TAB=TABQ.matches, SH=null;
  function tabSet(){ TAB=TABQ.matches; document.body.classList.toggle('tab',TAB); }
  tabSet(); if(TABQ.addEventListener) TABQ.addEventListener('change',function(){ tabSet(); if(TAB) $('dock').hidden=false; else if(SH) $('dock').hidden=true; ui(); fit(); });
  function ui(){ var er=!!(ER&&ER.on), sel=!!S.sel&&!er;
    $('barMain').hidden=!TAB&&(sel||er); $('barSel').hidden=!sel; $('barErase').hidden=!er;
    $('dock').classList.toggle('on',sel||er); $('itErase').setAttribute('aria-pressed',er);
    if(!sel||TAB) nudgeOpen(false);
    $('itErase').hidden=!ER||ER.people<2;
    frameDraw(); }
  function selSet(q){ S.sel=q; nudgeOpen(false); ui(); }
  function rects(){ if(!S.cut||!S.tpv) return null; return JFSam.objRects(S.cut,opt(S.tpv),525,600); }
  // 写真の大きさを、真ん中の場所に合わせる（板が出ている時は、残りの場所に入る大きさ）
  function fit(){ if(S.step!==2) return; var st=$('stage'), w=st.clientWidth, h=st.clientHeight; if(!w||!h) return;
    $('pvw').style.width=Math.floor(Math.max(120,Math.min(w-32,(h-24)*525/600)))+'px'; frameDraw(); }
  window.addEventListener('resize',fit); if(window.ResizeObserver) new ResizeObserver(fit).observe($('stage'));
  function frameDraw(){ var ov=$('ov'), R=rects(); if(!R||!S.sel||(ER&&ER.on)||S.step!==2){ ov.hidden=true; return; }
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
  var raf=0; function repaint(){ if(raf) return; raf=requestAnimationFrame(function(){ raf=0; paint(); }); }
  // 押した所にある物：選んでいる物の枠の中 → 帯 → 人（切り抜きの不透明な所）→ 文字。どれでもなければ null
  function local(q,R,p){ var r=R.now[q], a=R.rot[q], cx=r[0]+r[2]/2, cy=r[1]+r[3]/2, ex=p[0]-cx, ey=p[1]-cy, c=Math.cos(-a), s=Math.sin(-a); return [cx+ex*c-ey*s, cy+ex*s+ey*c]; }
  function inR(r,p,m){ m=m||0; return p[0]>=r[0]-m&&p[0]<=r[0]+r[2]+m&&p[1]>=r[1]-m&&p[1]<=r[1]+r[3]+m; }
  function onPerson(R,p){ var l=local('p',R,p); if(!inR(R.now.p,l)) return false;
    var P=JFSam.place(S.cut,{ d:S.d, pos:S.pos, size:S.size, adj:S.adj },525,600), bb=S.cut.bbox, w=S.cut.rgba.width, h=S.cut.rgba.height, d=S.cut.rgba.data;
    var cx=bb.x+(l[0]-P.dx)/P.scale, cy=bb.y+(l[1]-P.dy)/P.scale, rr=Math.max(1,Math.round(10/P.scale)), st=Math.max(1,rr>>2);
    for(var y=Math.round(cy-rr);y<=cy+rr;y+=st) for(var x=Math.round(cx-rr);x<=cx+rr;x+=st){ if(x<0||y<0||x>=w||y>=h) continue; if(d[(y*w+x)*4+3]>128) return true; }
    return false; }
  function hitAt(p){ var R=rects(); if(!R) return null;
    if(JFSam.TPL[S.d].none) return onPerson(R,p)||(S.sel&&inR(R.now.p,local('p',R,p),4)) ? 'p' : null; // なし：選べるのは人だけ
    if(S.sel && inR(R.now[S.sel],local(S.sel,R,p),4)) return S.sel;
    if(inR(R.now.b,local('b',R,p),4)) return 'b';
    if(onPerson(R,p)) return 'p';
    if(inR(R.now.t,local('t',R,p),4)) return 't';
    return null; }
  // 写真の上：押して選ぶ・指1本で動かす・指2本で大きさ。何もない所を押すと選ぶのをやめる
  (function(){
    var cv=$('pvd'), P={}, g=null;
    function list(){ return Object.keys(P).map(function(k){ return P[k]; }); }
    function begin(){ if(!S.sel) return; var L=list(), a=S.adj[S.sel]; g.a0={dx:a.dx,dy:a.dy,s:a.s,r:a.r||0};
      if(L.length>=2){ g.d0=Math.hypot(L[0][0]-L[1][0],L[0][1]-L[1][1])||1; g.m0=[(L[0][0]+L[1][0])/2,(L[0][1]+L[1][1])/2]; } else { g.d0=0; g.m0=L[0]; } }
    cv.addEventListener('pointerdown',function(e){ if(!S.cut||(ER&&ER.on)) return; e.preventDefault();
      if(!$('sheet').hidden && !TAB){ sheet(null); return; } // スマホの幅：板が出ている時に写真を押したら、板を閉じる（Canva と同じ）。タブレットの幅は写真が横に見えているので、そのまま選べる
      cap(cv,e); var p=pt(e); P[e.pointerId]=p;
      if(!g){ var q=hitAt(p); g={ z:snap(), moved:false, tap:true, q:q, p0:p }; if(q && q!==S.sel) selSet(q); }
      else g.tap=false;
      begin(); });
    cv.addEventListener('pointermove',function(e){ if(!g||!P[e.pointerId]) return; var p=P[e.pointerId]=pt(e), L=list();
      if(g.tap && L.length<2 && Math.hypot(p[0]-g.p0[0],p[1]-g.p0[1])<6) return; g.tap=false;
      if(!S.sel) return; var a=g.a0, n={dx:a.dx,dy:a.dy,s:a.s,r:a.r};
      if(L.length>=2 && g.d0){ var d=Math.hypot(L[0][0]-L[1][0],L[0][1]-L[1][1]), m=[(L[0][0]+L[1][0])/2,(L[0][1]+L[1][1])/2]; n.s=a.s*d/g.d0; n.dx=a.dx+(m[0]-g.m0[0])/525; n.dy=a.dy+(m[1]-g.m0[1])/600; }
      else { n.dx=a.dx+(L[0][0]-g.m0[0])/525; n.dy=a.dy+(L[0][1]-g.m0[1])/600; }
      clampAdj(S.sel,n); if(same(n,S.adj[S.sel])) return;
      S.adj[S.sel]=n; g.moved=true; frameDraw(); repaint(); });
    function up(e){ if(!P[e.pointerId]) return; delete P[e.pointerId]; if(!g) return;
      if(list().length){ begin(); return; }
      if(g.moved) histPush(g.z); else if(g.tap && !g.q && S.sel){ S.sel=null; ui(); }
      g=null; histBtns(); }
    cv.addEventListener('pointerup',up); cv.addEventListener('pointercancel',up);
  })();
  // 枠の丸：四隅＝大きさ（真ん中からの距離で）・［回す］＝真ん中のまわりに回す・［動かす］＝引いた分だけ動かす
  (function(){
    var h=null;
    function start(e,kind){ if(!S.sel) return; e.preventDefault(); e.stopPropagation(); cap(e.currentTarget,e);
      var R=rects(), r=R.now[S.sel], a=S.adj[S.sel]; h={ id:e.pointerId, kind:kind, z:snap(), a0:{dx:a.dx,dy:a.dy,s:a.s,r:a.r||0}, p0:pt(e), c:[r[0]+r[2]/2,r[1]+r[3]/2], moved:false }; }
    function move(e){ if(!h||e.pointerId!==h.id) return; var p=pt(e), a=h.a0, n={dx:a.dx,dy:a.dy,s:a.s,r:a.r}, c=h.c;
      if(h.kind==='s'){ var d0=Math.hypot(h.p0[0]-c[0],h.p0[1]-c[1])||1; n.s=a.s*Math.hypot(p[0]-c[0],p[1]-c[1])/d0; }
      else if(h.kind==='r') n.r=snapAng(a.r+Math.atan2(p[1]-c[1],p[0]-c[0])-Math.atan2(h.p0[1]-c[1],h.p0[0]-c[0]));
      else { n.dx=a.dx+(p[0]-h.p0[0])/525; n.dy=a.dy+(p[1]-h.p0[1])/600; }
      clampAdj(S.sel,n); if(same(n,S.adj[S.sel])) return; S.adj[S.sel]=n; h.moved=true; frameDraw(); repaint(); }
    function end(e){ if(!h||e.pointerId!==h.id) return; if(h.moved) histPush(h.z); h=null; histBtns(); }
    function on(el,kind){ el.addEventListener('pointerdown',function(e){ start(e,kind); }); el.addEventListener('pointermove',move); el.addEventListener('pointerup',end); el.addEventListener('pointercancel',end); }
    [].forEach.call(document.querySelectorAll('#fr .hd'),function(el){ on(el,'s'); }); on($('hRot'),'r'); on($('hMov'),'m');
  })();
  // 選んでいる時の下の帯：微調整（矢印で少しずつ・板を開いている間の矢印は、元に戻す1回分にまとめる）・レイヤー・元の位置・［✓］
  function nudgeOpen(on){ $('nudge').hidden=TAB ? !(S.sel&&!(ER&&ER.on)) : !on; $('itNudge').setAttribute('aria-pressed',on); NUD=null; }
  $('itNudge').onclick=function(){ nudgeOpen($('nudge').hidden); };
  $('nudge').onclick=function(e){ var b=e.target.closest('button'); if(!b||!S.sel) return; var a=S.adj[S.sel], n={dx:a.dx,dy:a.dy,s:a.s,r:a.r||0}, k=b.dataset.k;
    if(k==='l') n.dx-=NSTEP; if(k==='r') n.dx+=NSTEP; if(k==='u') n.dy-=NSTEP*525/600; if(k==='d') n.dy+=NSTEP*525/600;
    clampAdj(S.sel,n); if(same(n,a)) return; if(NUD!==S.sel){ histPush(); NUD=S.sel; } S.adj[S.sel]=n; histBtns(); paint(); };
  $('itHome').onclick=function(){ if(!S.sel||JFSam.isId(S.adj[S.sel])) return; histPush(); S.adj[S.sel]={dx:0,dy:0,s:1,r:0}; histBtns(); paint(); };
  $('okSel').onclick=function(){ S.sel=null; ui(); };
  // 下から出る板（デザイン・色・フィルター・レイヤー）。出ている間は下の帯をしまい、写真は残りの場所に入る大きさにする
  function sheet(n){ SH=n||null; $('sheet').hidden=!n; ['D','C','F','L'].forEach(function(k){ $('sh'+k).hidden=n!==k; }); $('dock').hidden=!!n&&!TAB;
    [['D','itD'],['C','itC'],['F','itF'],['L','itL1']].forEach(function(k){ $(k[1]).setAttribute('aria-pressed',n===k[0]); });
    if(n){ $('shT').textContent={ D:'デザイン', C:'色', F:'フィルター', L:'レイヤー' }[n]; if(n==='L') layers(); nudgeOpen(false); $('sheet').scrollTop=0; }
    $('menu').hidden=true; fit(); }
  function layers(){ var box=$('shL'); box.innerHTML='';
    LYR[S.d].split('').forEach(function(q){ var b=document.createElement('button'); b.className='ly'; b.dataset.q=q; b.setAttribute('aria-pressed',q===S.sel); b.innerHTML=ICON[q]+'<span>'+NAME[q]+'</span>';
      b.onclick=function(){ sheet(null); if(ER&&ER.on) eraseMode(false); selSet(q); }; box.appendChild(b); }); }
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
    st(0,'テンプレートを読んでいます'); var t=await tplImgs(true), sizes=[[JFSam.W0,JFSam.H0],[3150,3600]];
    for(var i=0;i<sizes.length;i++){
      try{ st(1/3,'できあがりを作っています'); await frame(); var c=JFSam.compose(S.cut,opt(t),sizes[i][0],sizes[i][1]);
        st(2/3,'できあがりを保存の形にしています'); await frame();
        var blob=await new Promise(function(ok){ c.toBlob(ok,'image/png'); }); st(1,'できあがりを保存の形にしています'); if(blob) return { canvas:c, blob:blob, w:c.width, h:c.height }; }
      catch(e){ if(i===sizes.length-1) throw e; }
    }
    throw new Error('できあがりを作れませんでした');
  }
  $('bDone').onclick=async function(){
    // 本物：できあがりを置き場に上げ、その住所を QR にする。見本では上げない
    $('bDone').disabled=true; var t0=performance.now(), W=waiter();
    try{ var f=await finalPng(function(p,lab){ W.set(p,lab); }); W.done(); S.final=f; S.finalMs=Math.round(performance.now()-t0); tm('出来上がり '+f.w+'x'+f.h+' '+(S.finalMs/1000).toFixed(2)+'秒');
      var m=$('mn').getContext('2d'); m.clearRect(0,0,224,256); m.drawImage(f.canvas,0,0,224,256); }
    catch(e){ W.done(); $('bDone').disabled=false; tm('失敗：'+(e&&e.message||e)); alert('できあがりを作れませんでした（'+(e&&e.message||e)+'）'); return; }
    $('bDone').disabled=false;
    show(3);
  };
  $('bFix').onclick=function(){ show(2); };
  // 保存：iPad は共有の窓（写真に保存・AirDrop）。出せない端末はそのまま落とす
  $('bSave').onclick=async function(){ var f=S.final; if(!f) return;
    var d=new Date(), p=function(x){ return (x<10?'0':'')+x; };
    var nm='samurai_'+d.getFullYear()+p(d.getMonth()+1)+p(d.getDate())+'_'+p(d.getHours())+p(d.getMinutes())+p(d.getSeconds())+'.png';
    var file=new File([f.blob],nm,{ type:'image/png' });
    function dl(){ var a=document.createElement('a'); a.href=URL.createObjectURL(file); a.download=nm; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); },4000); }
    if(navigator.canShare && navigator.canShare({ files:[file] })){ try{ await navigator.share({ files:[file] }); }catch(e){ if(!(e && e.name==='AbortError')) dl(); } }
    else dl();
  };
  // 札の番号：2階のスマホで上げた写真（kumo.js）。5秒ごとに見直す
  var K=window.JFKumo, CARD=null, kBusy=false, kOpen=false; // kOpen＝写真を読んでいる間は札を並べ直さない（2回押せないように）
  var swept=false;
  function kShow(){ var on=!!(K && K.isIn()); $('kOut').hidden=on; $('kOn').hidden=!on; if(on){ kList(); if(!swept){ swept=true; K.sweep().catch(function(){ swept=false; }); } } }
  async function kList(){ if(kBusy || kOpen || (S.step||1)!==1 || !K || !K.isIn()) return; kBusy=true;
    try{ var m=await K.cards(), h='';
      for(var n=1;n<=4;n++){ var c=m[n]; h+='<button class="cd'+(c?' has':'')+'" data-n="'+n+'"'+(c?' data-name="'+c.name+'"':' disabled')+'><b>'+n+'</b><span>'+(c?'写真あり・'+K.ago(c.at):'空き')+'</span></button>'; }
      $('cards').innerHTML=h; if($('err').dataset.k){ $('err').hidden=true; delete $('err').dataset.k; } }
    catch(e){ if(!K.isIn()) kShow(); else { $('err').textContent=e.message; $('err').dataset.k='1'; $('err').hidden=false; } }
    finally{ kBusy=false; } }
  setInterval(function(){ if(!document.hidden) kList(); },5000);
  document.addEventListener('visibilitychange',function(){ if(!document.hidden) kList(); });
  $('kIn').onclick=async function(){ var pw=$('kPw').value; if(!pw) return; $('kIn').disabled=true; $('kErr').hidden=true;
    try{ await K.signIn(pw); $('kPw').value=''; kShow(); }
    catch(e){ $('kErr').textContent=e.message; $('kErr').hidden=false; }
    finally{ $('kIn').disabled=false; } };
  $('kPw').onkeydown=function(e){ if(e.key==='Enter') $('kIn').click(); };
  $('cards').onclick=async function(e){ var b=e.target.closest('.cd'); if(!b || b.disabled) return;
    [].forEach.call($('cards').children,function(x){ x.disabled=true; }); $('err').hidden=true; kOpen=true;
    try{ var blob=await K.get(b.dataset.name); CARD=b.dataset.name; await run(new File([blob],'card'+b.dataset.n+'.jpg',{ type:'image/jpeg' })); }
    catch(e2){ $('err').textContent=e2.message; $('err').hidden=false; }
    kOpen=false; if((S.step||1)===1) kList(); };
  // 館内案内アプリの［デザインする］から来た時だけ［館内案内にもどる］を出す（?from=kiosk）
  $('home').hidden = new URLSearchParams(location.search).get('from')!=='kiosk';
  $('bNext').onclick=function(){ if(CARD){ var nm=CARD; CARD=null; K.done(nm).then(kList,function(e){ $('err').textContent='前のお客さまの写真を「終わり」にできませんでした（'+e.message+'）'; $('err').hidden=false; }); }
    ER=null; S.sel=null; $('itC').disabled=false; $('pvw').classList.remove('erase'); moveReset(); S.cut=null; S.final=null; S.d='a'; S.c='red'; mark('cc','c'); show(1); };

  // 試験用（見本だけ）：o = { d, c, filter, pos, size, full } の仕上げを PNG で返す（pos・size を省くとデザインの初めの値）
  kShow();
  window.__render=async function(o){ S.d=o.d||S.d; S.c=o.c||S.c; S.filter=o.filter||'plane'; S.pos=o.pos||JFSam.TPL[S.d].pos; S.size=o.size||'big';
    var t0=performance.now();
    if(o.full){ var f=await finalPng(); return { url:f.canvas.toDataURL('image/png'), w:f.w, h:f.h, ms:Math.round(performance.now()-t0) }; }
    var t=await tplImgs(false); return { url:JFSam.compose(S.cut,opt(t),525,600).toDataURL('image/png'), ms:Math.round(performance.now()-t0) }; };
  window.__adj=function(){ return { adj:JSON.parse(JSON.stringify(S.adj)), sel:S.sel, erase:!!(ER&&ER.on), undo:UNDO.length, redo:REDO.length, erased:!!(ER&&ER.cur!==ER.orig) }; };
  window.__rects=function(){ return rects(); }; // 試験用（読むだけ）：人・文字・帯の今の四角と角度
  window.__person=function(f){ return JFSam.person(S.cut,f).toDataURL('image/png'); };
  window.__shot=async function(o){ if(o.d){ S.c=o.c||'red'; setTpl(o.d); mark('cc','c'); designs(); } if(o.filter){ S.filter=o.filter; [].forEach.call($('th').children,function(k){ k.setAttribute('aria-pressed', k.dataset.f===S.filter); }); } await paint(); return true; };
  window.__inPng=function(){ var c=document.createElement('canvas'); c.width=S.inImg.width; c.height=S.inImg.height; c.getContext('2d').putImageData(S.inImg,0,0); return c.toDataURL('image/png'); };
  window.__cutPng=function(){ var c=document.createElement('canvas'); c.width=S.cut.rgba.width; c.height=S.cut.rgba.height; var x=c.getContext('2d'); var id=x.createImageData(c.width,c.height); id.data.set(S.cut.rgba.data); x.putImageData(id,0,0); return c.toDataURL('image/png'); };
})();
