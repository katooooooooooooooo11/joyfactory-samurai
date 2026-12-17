/* 12/15 侍の写真の管理（運営リードの頼み「管理画面で一覧で皆のデータにアクセスできるように・番号は 1.2.3.4」）
   全部の組の元の写真（raw/＝まだ・done/＝終わった）と仕上がった絵（out/・置かれていれば）を、日付ごと・組ごとに1行で見る。
   開く・保存・非表示ができる。データを消す処理は無い。非表示は置き場の meta/hide/ に小さな印を足すだけ（写真は動かさない・消さない）。
     印の名前 meta/hide/{時刻}_{1=隠す 0=戻す}_{組の名前}.jpg（置き場は jpg しか置けないので 1px の jpg）。同じ組は一番新しい印が勝つ（2台で押しても足すだけ）。
   入口の4けたは公開のページに書く軽い鍵。置き場を開けるのは、今まで通り施設の合言葉でつないだ端末だけ（kumo.js）。
   12/17〜 置き場は Google ドライブ。「フォルダの一覧」「印を置く」も kumo.js（list・putTo）で行う（前は Supabase の通行証を借りてここで呼んでいた）。 */
(function(){
  'use strict';
  var PIN='1234', SS='jf-sam-admin', LS='jf-sam-kumo';
  var K=window.JFKumo, $=function(id){ return document.getElementById(id); };
  var GR=[], HID={}, BLOB={}, CUR=null, SHOWH=false, view='';

  // ---- 置き場（12/17〜 Google ドライブ。一覧と印も kumo.js の list・putTo を使う） ----
  async function list(pre){ return K.list(pre); }
  function tiny(){ return new Promise(function(ok){ var c=document.createElement('canvas'); c.width=c.height=1; c.toBlob(ok,'image/jpeg',0.5); }); }
  async function mark(key,on){
    var b=await tiny();
    await K.putTo('meta/hide/'+Date.now()+'_'+(on?1:0)+'_'+key+'.jpg',b,'image/jpeg');
  }
  async function blob(name){ if(!BLOB[name]) BLOB[name]=K.get(name).catch(function(e){ delete BLOB[name]; throw e; }); return BLOB[name]; }

  // ---- 組にまとめる：同じ日で番号が1つでも重なる写真は同じ組 ----
  var NAME=/^(\d+)_(\d+(?:-\d+)*)(?:[_.-].*)?\.jpg$/;
  function ymd(t){ var d=new Date(t); return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2); }
  function hm(t){ var d=new Date(t); return d.getHours()+':'+('0'+d.getMinutes()).slice(-2); }
  function dayT(k){ var p=k.split('-'), d=new Date(+p[0],p[1]-1,+p[2]); return (+p[1])+'月'+(+p[2])+'日（'+'日月火水木金土'[d.getDay()]+'）'; }
  function build(raw,done,out,marks){
    var ph=[];
    [['raw/',raw],['done/',done]].forEach(function(x){ x[1].forEach(function(n){ var m=NAME.exec(n); if(m) ph.push({ name:x[0]+n, at:+m[1], nums:m[2].split('-'), st:x[0]==='raw/'?'raw':'done', day:ymd(+m[1]) }); }); });
    ph.sort(function(a,b){ return a.at-b.at; });
    var gs=[];
    ph.forEach(function(p){
      var hit=gs.filter(function(g){ return g.day===p.day && p.nums.some(function(n){ return g.nums.indexOf(n)>=0; }); });
      var g=hit[0];
      if(!g){ g={ day:p.day, nums:[], ph:[], out:[], key:p.name.replace(/^[a-z]+\//,'').replace(/\.jpg$/,'') }; gs.push(g); }
      for(var i=1;i<hit.length;i++){ g.ph=g.ph.concat(hit[i].ph); hit[i].nums.forEach(function(n){ if(g.nums.indexOf(n)<0) g.nums.push(n); }); gs.splice(gs.indexOf(hit[i]),1); }
      g.ph.push(p); p.nums.forEach(function(n){ if(g.nums.indexOf(n)<0) g.nums.push(n); });
    });
    out.forEach(function(n){ var m=NAME.exec(n); if(!m) return; var o={ name:'out/'+n, at:+m[1], nums:m[2].split('-'), day:ymd(+m[1]) };
      var g=gs.filter(function(g){ return g.day===o.day && o.nums.some(function(x){ return g.nums.indexOf(x)>=0; }); })[0];
      if(!g){ g={ day:o.day, nums:o.nums.slice(), ph:[], out:[], key:n.replace(/\.jpg$/,'') }; gs.push(g); }
      g.out.push(o); });
    gs.forEach(function(g){
      g.ph.sort(function(a,b){ return a.at-b.at; });
      g.nums.sort(function(a,b){ return a-b; });
      var ts=g.ph.concat(g.out).map(function(p){ return p.at; });
      g.first=Math.min.apply(null,ts); g.last=Math.max.apply(null,ts);
      g.fin=g.out.length>0 || (g.ph.length>0 && g.ph.every(function(p){ return p.st==='done'; }));
    });
    HID={}; var last={};
    marks.forEach(function(n){ var m=/^(\d+)_([01])_(.+)\.jpg$/.exec(n); if(!m) return; if(!last[m[3]]||last[m[3]]<+m[1]){ last[m[3]]=+m[1]; HID[m[3]]=m[2]==='1'; } });
    return gs.sort(function(a,b){ return b.last-a.last; });
  }

  // ---- 画面 ----
  var SVG={ go:'<svg class="i go" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
    save:'<svg class="i" viewBox="0 0 24 24"><path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M5 19h14"/></svg>',
    hide:'<svg class="i" viewBox="0 0 24 24"><path d="M3 3l18 18"/><path d="M10.6 5.1A10.5 10.5 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>',
    show:'<svg class="i" viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>' };
  function esc(s){ return String(s).replace(/[&<>"']/g,function(c){ return { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]; }); }
  function tags(g){ return g.nums.map(function(n){ return '<span class="tag">'+esc(n)+'</span>'; }).join(''); }
  function stOf(g){ return HID[g.key]?'<span class="st off">非表示</span>':g.fin?'<span class="st fin">デザイン済み</span>':'<span class="st yet">まだ</span>'; }
  function show(v){ view=v; ['vLock','vOut','vList','vOne'].forEach(function(id){ $(id).hidden=id!==v; });
    $('bRe').hidden=!(v==='vList'||v==='vOne'); $('backT').textContent=v==='vOne'?'一覧':'侍の写真';
    if(v!=='vOne') $('ttl').textContent='侍の写真の管理'; window.scrollTo(0,0); }
  var tt=null; function toast(s){ var t=$('toast'); t.textContent=s; t.hidden=false; clearTimeout(tt); tt=setTimeout(function(){ t.hidden=true; },2200); }

  function render(){
    var vis=GR.filter(function(g){ return SHOWH||!HID[g.key]; }), nh=GR.filter(function(g){ return HID[g.key]; }).length;
    $('cnt').textContent=(GR.length-nh)+' 組'+(nh?'（非表示 '+nh+' 組）':'');
    if(!vis.length){ $('days').innerHTML='<div class="list"><p class="empty">'+(GR.length?'表示する組はありません':'まだ写真はありません')+'</p></div>'; return; }
    var h='', day='';
    vis.forEach(function(g,i){
      if(g.day!==day){ if(day) h+='</div>'; day=g.day; var n=vis.filter(function(x){ return x.day===day; }).length;
        h+='<p class="day">'+dayT(day)+'<small>'+n+' 組</small></p><div class="list">'; }
      h+='<button class="row'+(HID[g.key]?' hid':'')+'" data-k="'+esc(g.key)+'"><span class="ns">'+tags(g)+'</span><span class="meta">'+g.ph.length+' 枚・'+hm(g.first)+'</span>'+stOf(g)+SVG.go+'</button>';
    });
    $('days').innerHTML=h+'</div>';
  }

  async function load(){
    var L=window.JF&&JF.load?JF.load.start('一覧を読んでいます'):{ step:function(){}, done:function(){} };
    $('gErr').hidden=true;
    try{
      var pre=['raw/','done/','out/','meta/hide/'], res=[];
      for(var i=0;i<pre.length;i++){ L.step(i,pre.length); res.push(await list(pre[i])); }
      GR=build(res[0],res[1],res[2],res[3]); render();
      if(view==='vOne' && CUR){ var g=GR.filter(function(x){ return x.key===CUR.key; })[0]; if(g) openG(g,true); }
    }catch(e){ $('gErr').textContent=e.message; $('gErr').hidden=false; if(/つなぎ直/.test(e.message)) show('vOut'); }
    finally{ L.done(); }
  }

  function card(p,label,fn){
    return '<div class="card" data-n="'+esc(p.name)+'"><div class="jf-sk box" data-jfsk="写真を読み込み中"></div>'+
      '<div class="cf"><span>'+esc(label)+'</span><button class="btn sv" data-n="'+esc(p.name)+'" data-f="'+esc(fn)+'">'+SVG.save+'保存</button></div></div>';
  }
  function hideBtn(){ var on=HID[CUR.key]; $('bHide').innerHTML=(on?SVG.show+'表示に戻す':SVG.hide+'非表示にする'); $('oSt').outerHTML=stOf(CUR).replace('class="st','id="oSt" class="st'); }
  async function openG(g,again){
    CUR=g; if(!again){ show('vOne'); history.pushState({ one:1 },''); }
    $('ttl').textContent=g.nums.join('・')+' の組';
    $('oNs').innerHTML=tags(g); $('oMeta').textContent=dayT(g.day)+' '+hm(g.first)+'・'+g.ph.length+' 枚'; hideBtn(); $('oErr').hidden=true;
    var base='侍の写真_'+g.day.slice(5)+'_'+g.nums.join('-');
    $('oOutT').hidden=!g.out.length;
    $('oOut').innerHTML=g.out.map(function(p,i){ return card(p,'仕上がり '+(i+1)+'・'+hm(p.at),base+'_仕上がり'+(g.out.length>1?'_'+(i+1):'')+'.jpg'); }).join('');
    $('oRawT').hidden=!g.ph.length;
    $('oRaw').innerHTML=g.ph.map(function(p,i){ return card(p,(i+1)+' 枚目・'+hm(p.at)+(p.st==='done'?'・終わり':''),base+'_'+(i+1)+'.jpg'); }).join('');
    var all=g.out.concat(g.ph), L=window.JF&&JF.load?JF.load.start('写真を読んでいます'):{ step:function(){}, done:function(){} }, ng=0;
    for(var i=0;i<all.length;i++){
      if(CUR!==g) break; L.step(i,all.length);
      var el=document.querySelector('.card[data-n="'+CSS.escape(all[i].name)+'"] .box');
      try{ var b=await blob(all[i].name); if(CUR!==g||!el) continue; var im=new Image(); im.className='pic'; im.alt=''; im.src=URL.createObjectURL(b); el.replaceWith(im); }
      catch(e){ ng++; if(el){ el.className='box'; el.style.cssText='display:flex;align-items:center;justify-content:center;background:var(--sf2);color:var(--ink2);font-size:14px'; el.textContent='読み込めませんでした'; } }
    }
    L.done(); if(ng){ $('oErr').textContent=ng+' 枚を読み込めませんでした（右上の［読み直す］でもう一度）'; $('oErr').hidden=false; }
  }

  async function save(name,fn,btn){
    btn.disabled=true;
    try{
      var b=await blob(name), f=null; try{ f=new File([b],fn,{ type:'image/jpeg' }); }catch(e){}
      if(f && navigator.canShare && navigator.canShare({ files:[f] })){   // iPad・スマホ：共有の画面から「画像を保存」
        try{ await navigator.share({ files:[f] }); return; }catch(e){ if(e && e.name==='AbortError') return; }
      }
      var a=document.createElement('a'), u=URL.createObjectURL(b); a.href=u; a.download=fn; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function(){ URL.revokeObjectURL(u); },60000); toast('保存しました');
    }catch(e){ toast('保存できませんでした'); }
    finally{ btn.disabled=false; }
  }

  async function setHide(g,on){
    var was=!!HID[g.key]; HID[g.key]=on; hideBtn(); render(); toast(on?'非表示にしました':'表示に戻しました');   // 先に見せる
    try{ await mark(g.key,on); }
    catch(e){ HID[g.key]=was; if(CUR===g) hideBtn(); render(); toast('できませんでした：'+e.message); }
  }

  // ---- 入口の4けた ----
  var PINV='';
  function dots(){ Array.prototype.forEach.call($('dots').children,function(d,i){ d.className=i<PINV.length?'on':''; }); }
  $('pad').onclick=function(e){ var b=e.target.closest('button[data-k]'); if(!b) return; var k=b.dataset.k;
    if(k==='del') PINV=PINV.slice(0,-1); else if(PINV.length<4) PINV+=k;
    $('lErr').hidden=true; $('vLock').classList.remove('ng'); dots();
    if(PINV.length===4){
      if(PINV===PIN){ try{ sessionStorage.setItem(SS,'1'); }catch(x){} PINV=''; dots(); enter(); }
      else{ PINV=''; setTimeout(dots,250); $('lErr').hidden=false; void $('vLock').offsetWidth; $('vLock').classList.add('ng'); }
    } };
  function enter(){ if(K && K.isIn()){ show('vList'); load(); } else show('vOut'); }

  // ---- つなぐ（index.html と同じ：施設の合言葉） ----
  $('kIn').onclick=async function(){ var pw=$('kPw').value; if(!pw) return; $('kIn').disabled=true; $('kErr').hidden=true;
    try{ await K.signIn(pw); $('kPw').value=''; enter(); }
    catch(e){ $('kErr').textContent=e.message; $('kErr').hidden=false; }
    finally{ $('kIn').disabled=false; } };
  $('kPw').onkeydown=function(e){ if(e.key==='Enter') $('kIn').click(); };

  // ---- 押す所 ----
  $('days').onclick=function(e){ var r=e.target.closest('.row'); if(!r) return; var g=GR.filter(function(x){ return x.key===r.dataset.k; })[0]; if(g) openG(g); };
  $('bHid').onclick=function(){ SHOWH=!SHOWH; this.setAttribute('aria-pressed',SHOWH); render(); };
  $('bHide').onclick=function(){ if(CUR) setHide(CUR,!HID[CUR.key]); };
  $('vOne').onclick=function(e){ var b=e.target.closest('.sv'); if(b) save(b.dataset.n,b.dataset.f,b); };
  $('bRe').onclick=function(){ BLOB={}; load(); };
  $('back').onclick=function(){ if(view==='vOne') history.back(); else location.href='index.html'; };
  window.addEventListener('popstate',function(){ if(view==='vOne'){ CUR=null; show('vList'); render(); } });

  if(!K){ show('vOut'); $('kErr').textContent='置き場の部品（kumo.js）を読めませんでした'; $('kErr').hidden=false; $('kIn').disabled=true; return; }
  var ok=false; try{ ok=sessionStorage.getItem(SS)==='1'; }catch(e){}
  if(ok) enter(); else show('vLock');
})();
