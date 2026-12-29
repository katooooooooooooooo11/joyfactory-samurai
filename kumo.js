/* 侍の写真の置き場（2026-12-17〜 Google ドライブ。前は Supabase の samurai-raw）。同じ物を2か所に置く：
     見本\kumo.js（1階のタブレット・GitHub Pages joyfactory-samurai）と リンク集\samurai\kumo.js（2階のスマホ・スタッフのアプリ）。直したら両方へ写す。
   12/17 運営「写真とかはGoogleドライブにして」（Supabase の出口の無料の枠 5GB を超えた）。設計 侍の写真_案\F2_ドライブ置き場\F2_設計.md
   つなぎ方：
     ① 施設の接続は今まで通り Supabase（staff@bjft.app）。札（社員アプリの /api/samurai-key か「店の機械」の QR）で受ける。写真は Supabase に置かない
     ② その接続で /api/samurai-drive に聞くと、Google の短い札（約1時間・drive.file＝このアプリが作ったファイルだけ）とフォルダの番号が返る
     ③ 写真はドライブと直接やりとり（Netlify を通さない＝帯域のクレジットを使わない）
   置き場の名前は今まで通り 'raw/{時刻}_{番号の鍵}.jpg' の形（頭＝ドライブのフォルダ・後ろ＝ファイルの名前）。画面の側（up.js・main.js・admin.js）は名前だけを使う。
   組ごとに raw/{時刻}_{リストバンドの番号を-でつなぐ}.jpg。QR で読んだ人は u{お客さまの番号}。どの番号でも同じ写真が開く。［次のお客さまへ］か置き換えで done/ へ移す（消さない）。
   上げてから2週間たった写真は消す（12/14 運営「2週間」）。消すのはタブレットが開いた時（sweep）と会社のPCの片づけ。ドライブはごみ箱を通さずに消す（ごみ箱は30日残り容量を使うため） */
(function(){
  'use strict';
  var URL0='https://mqiekzblsscucxgstcov.supabase.co', KEY='sb_publishable_Ol37PPJ7wyLFczdqEho9hQ_MLlI78bX', EMAIL='staff@bjft.app', LS='jf-sam-kumo';
  // ドライブの札をもらう口。スタッフのアプリ（同じサイト）は /api/samurai-drive。GitHub Pages のタブレットはスタッフのアプリのサイトへ
  var API=window.JF_SAM_API || (/\.github\.io$/.test((typeof location!=='undefined' && location.hostname)||'') ? 'https://lighthearted-frangipane-05ee5a.netlify.app/api/samurai-drive' : '/api/samurai-drive');
  var DRV=window.JF_SAM_DRIVE || 'https://www.googleapis.com', SMALL=5*1024*1024;
  // 名前の頭 → フォルダ（/api/samurai-drive の f と同じ印）
  var PRE=[['meta/hide/','hide'],['raw/','raw'],['done/','done'],['pv/','pv'],['final/','final'],['out/','out']];
  function load(){ try{ return JSON.parse(localStorage.getItem(LS)||'null'); }catch(e){ return null; } }
  function save(s){ try{ s?localStorage.setItem(LS,JSON.stringify(s)):localStorage.removeItem(LS); }catch(e){} }
  var sess=load();
  function keep(j){ sess={ at:j.access_token, rt:j.refresh_token, exp:Date.now()+((j.expires_in||3600)-60)*1000 }; save(sess); }
  async function auth(grant,body){
    var r; try{ r=await fetch(URL0+'/auth/v1/token?grant_type='+grant,{ method:'POST', headers:{ apikey:KEY, 'Content-Type':'application/json' }, body:JSON.stringify(body) }); }
    catch(e){ throw new Error('つながりません。Wi-Fi を確かめてください'); }
    var j=await r.json().catch(function(){ return {}; });
    if(!r.ok){ if(grant==='password') throw new Error('合言葉がちがいます'); sess=null; save(null); throw new Error('つなぎ直してください（合言葉）'); }
    keep(j); return true;
  }
  // 12/16 合言葉なしでつなぐ：社員アプリ（/api/samurai-key）か「店の機械」の QR から受けた使い捨ての札（token_hash）を渡して接続を受け取る。札は1回で使えなくなる
  async function useLink(vt,th){
    if(!/^[a-z_]{3,20}$/.test(String(vt||'')) || !/^[A-Za-z0-9_-]{16,200}$/.test(String(th||''))) throw new Error('つなぐ札を読めませんでした');
    var r; try{ r=await fetch(URL0+'/auth/v1/verify',{ method:'POST', headers:{ apikey:KEY, 'Content-Type':'application/json' }, body:JSON.stringify({ type:vt, token_hash:th }) }); }
    catch(e){ throw new Error('つながりません。Wi-Fi を確かめてください'); }
    var j=await r.json().catch(function(){ return {}; });
    if(!r.ok || !j.access_token || !j.refresh_token) throw new Error('この札は使えません（使い済みか、期限切れ）。もう一度出してください');
    keep(j); return true;
  }
  // 「店の機械」の QR の中身 jfsam1:<種類>:<札> を読む（ほかの QR は null）
  function pairOf(text){ var m=/^jfsam1:([a-z_]{3,20}):([A-Za-z0-9_-]{16,200})$/.exec(String(text||'').trim()); return m?{ vt:m[1], th:m[2] }:null; }
  async function token(){
    if(!sess) throw new Error('つなぎ直してください（合言葉）');
    if(Date.now()>sess.exp) await auth('refresh_token',{ refresh_token:sess.rt });
    return sess.at;
  }

  // ---- ドライブ ----
  var DT=null, IDS={};   // DT＝{ at, exp, f }（ドライブの短い札とフォルダ）・IDS＝名前 → ファイルの番号（読んだ物だけ覚える）
  async function drive(again){
    if(DT && Date.now()<DT.exp-120000) return DT;
    var tk=await token(), r;   // 施設の接続が無い時の「つなぎ直して」を Wi-Fi の知らせで隠さない
    try{ r=await fetch(API,{ method:'POST', headers:{ Authorization:'Bearer '+tk }, cache:'no-store' }); }
    catch(e){ throw new Error('つながりません。Wi-Fi を確かめてください'); }
    if(r.status===401 && !again && sess){ sess.exp=0; return drive(true); }   // 施設の接続が古い：新しくしてもう1回
    var j=await r.json().catch(function(){ return {}; });
    if(r.status===401 && j.gate){ sess=null; save(null); throw new Error(j.error); }   // 2026-12-25 合言葉だけの接続を止めている時：覚えを捨てて、次に開いた時に入場券か QR でつなぎ直す
    if(r.status===401) throw new Error('つなぎ直してください（合言葉）');
    if(!r.ok || !j.at || !j.f) throw new Error(j.error||('置き場につなげませんでした（'+r.status+'）'));
    DT={ at:j.at, exp:+j.exp||Date.now()+3000000, f:j.f }; return DT;
  }
  async function gcall(url,o,again){
    o=o||{}; var d=await drive(), h=Object.assign({ Authorization:'Bearer '+d.at },o.headers||{}), r;
    try{ r=await fetch(url,{ method:o.method||'GET', headers:h, body:o.body, cache:'no-store' }); }
    catch(e){ throw new Error('つながりません。Wi-Fi を確かめてください'); }
    if(r.status===401 && !again){ DT=null; return gcall(url,o,true); }
    if(r.status===404 && o.nf) throw new Error(o.nf);
    if(!r.ok){ var t=await r.text().catch(function(){ return ''; }); throw new Error('置き場でうまくいきませんでした（'+r.status+'）'+(t?' '+t.slice(0,80):'')); }
    return r;
  }
  function split(name){ name=String(name||''); for(var i=0;i<PRE.length;i++) if(name.indexOf(PRE[i][0])===0){ var b=name.slice(PRE[i][0].length); if(/^[A-Za-z0-9_.-]{1,900}$/.test(b)) return { pre:PRE[i][0], k:PRE[i][1], base:b }; } throw new Error('置き場の名前が違います'); }
  var qs=function(s){ return String(s).replace(/\\/g,'\\\\').replace(/'/g,"\\'"); };
  // フォルダの中の一覧 [{ base, id }]（1000件ずつ全部）
  async function listIn(pre){
    var d=await drive(), fid=d.f[split(pre+'x').k], out=[], page='';
    for(var n=0;n<50;n++){
      var p=new URLSearchParams({ q:"'"+qs(fid)+"' in parents and trashed=false", fields:'nextPageToken,files(id,name)', pageSize:'1000', spaces:'drive' }); if(page) p.set('pageToken',page);
      var j=await (await gcall(DRV+'/drive/v3/files?'+p)).json();
      (j.files||[]).forEach(function(o){ if(o && o.id && o.name){ IDS[pre+o.name]=o.id; out.push({ base:o.name, id:o.id }); } });
      if(!j.nextPageToken) break; page=j.nextPageToken;
    }
    return out;
  }
  async function idOf(name){
    if(IDS[name]) return IDS[name];
    var s=split(name), d=await drive(), p=new URLSearchParams({ q:"name='"+qs(s.base)+"' and '"+qs(d.f[s.k])+"' in parents and trashed=false", fields:'files(id)', pageSize:'1', spaces:'drive' });
    var j=await (await gcall(DRV+'/drive/v3/files?'+p)).json();
    if(!j.files || !j.files[0]) throw new Error('置き場に写真がありません');
    return (IDS[name]=j.files[0].id);
  }
  // 上げる：5MB まではひとまとめ（multipart）、超える物は再開できる上げ方（resumable）。Drive API の決め（公式）
  async function upload(name,blob,type){
    var s=split(name), d=await drive(), meta={ name:s.base, parents:[d.f[s.k]], mimeType:type }, r;
    if(blob.size<=SMALL){
      var bd='jfsam'+Math.random().toString(36).slice(2);
      var body=new Blob(['--'+bd+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(meta)+'\r\n--'+bd+'\r\nContent-Type: '+type+'\r\n\r\n',blob,'\r\n--'+bd+'--'],{ type:'multipart/related; boundary='+bd });
      r=await gcall(DRV+'/upload/drive/v3/files?uploadType=multipart&fields=id',{ method:'POST', headers:{ 'Content-Type':'multipart/related; boundary='+bd }, body:body });
    } else {
      var a=await gcall(DRV+'/upload/drive/v3/files?uploadType=resumable&fields=id',{ method:'POST', headers:{ 'Content-Type':'application/json; charset=UTF-8', 'X-Upload-Content-Type':type, 'X-Upload-Content-Length':String(blob.size) }, body:JSON.stringify(meta) });
      var loc=a.headers.get('Location'); if(!loc) throw new Error('置き場の上げ口を読めませんでした');
      try{ r=await fetch(loc,{ method:'PUT', headers:{ 'Content-Type':type }, body:blob }); }catch(e){ throw new Error('つながりません。Wi-Fi を確かめてください'); }
      if(!r.ok) throw new Error('置き場でうまくいきませんでした（'+r.status+'）');
    }
    var j=await r.json().catch(function(){ return {}; }); if(!j.id) throw new Error('置き場でうまくいきませんでした（番号なし）');
    IDS[name]=j.id; return j.id;
  }
  async function del(name){ var id=await idOf(name); await gcall(DRV+'/drive/v3/files/'+encodeURIComponent(id),{ method:'DELETE' }); delete IDS[name]; }

  // 12/18 会社のPCの切り抜き（PC の係 F1_受け渡し\pc_worker.py）。受け渡しはドライブの印だけ（Supabase を使わない＝出口を増やさない）
  //   raw の写真の印（appProperties）：jfst ''＝まだ／'pc'＝PC が切っている／'cut'＝切った（jfcut＝pv/ の透明 PNG の番号）／'fail'＝切れなかった
  //   PC が動いているかは親フォルダの印 jfpc（最後に動いた時刻）。PC_ON 秒より古ければ「PC は止まっている」→ 待たずにタブレットで切る
  var PC_ON=90000;
  async function pcState(name){
    var id=await idOf(name), d=await drive(), u=DRV+'/drive/v3/files/';
    var j=await (await gcall(u+encodeURIComponent(id)+'?fields=id,appProperties',{ nf:'置き場に写真がありません' })).json();
    var r=d.f.root ? await (await gcall(u+encodeURIComponent(d.f.root)+'?fields=appProperties')).json() : {};
    var p=j.appProperties||{}, beat=+((r.appProperties||{}).jfpc)||0;
    return { st:p.jfst||'', cut:p.jfst==='cut'?(p.jfcut||''):'', until:+p.jfu||0, pcOn:Date.now()-beat<PC_ON };
  }
  // 12/18 店で見た直し：その写真より前に、PC がまだ切っていない写真（jfst が '' か 'pc'）が何枚あるか。PC は1枚ずつ古い順に切るので、待つ長さの目安にする
  async function pcAhead(name){
    var d=await drive(), me=parse(split(name).base), n=0, page='';
    if(!me) return 0;
    for(var k=0;k<20;k++){
      var p=new URLSearchParams({ q:"'"+qs(d.f.raw)+"' in parents and trashed=false", fields:'nextPageToken,files(id,name,appProperties)', pageSize:'1000', spaces:'drive' }); if(page) p.set('pageToken',page);
      var j=await (await gcall(DRV+'/drive/v3/files?'+p)).json();
      (j.files||[]).forEach(function(o){ var g=o&&parse(o.name); if(!g || g.at>=me.at) return; var st=((o.appProperties||{}).jfst)||''; if(st===''||st==='pc') n++; });
      if(!j.nextPageToken) break; page=j.nextPageToken;
    }
    return n;
  }
  // PC の切り抜き（透明 PNG の Blob）を返す。無い時は null（タブレットで切る）。止めずに導く：
  //   切ってある → すぐ返す／PC が止まっている・切れなかった → すぐ null／PC が動いていて、まだ・切っている途中 → 待つ
  //   待つ長さ：o.wait があればそれ。無ければ 1枚 PER ミリ秒 ×（前に並ぶ枚数＋1）・上限 WAITMAX（12/18 親：会社のPCは1枚40秒ほど）【仮置き】
  //   待ちが切れた時は、もう一度だけ印を読み直してから null にする（切り終わった直後を取りこぼさない）
  var PER=40000, WAITMAX=240000;
  async function pcCut(name,o){
    o=o||{}; var every=o.every||2000, t0=Date.now(), wait=o.wait, ahead=0;
    for(;;){
      var s=await pcState(name);
      if(s.cut){ var r=await gcall(DRV+'/drive/v3/files/'+encodeURIComponent(s.cut)+'?alt=media',{ nf:'切り抜きが見つかりません' }); return r.blob(); }
      if(!s.pcOn || s.st==='fail') return null;
      if(wait==null){ try{ ahead=await pcAhead(name); }catch(e){ ahead=0; } wait=Math.min(WAITMAX,PER*(ahead+1)); }
      var el=Date.now()-t0;
      if(el>=wait){ var s2=await pcState(name); if(s2.cut){ var r2=await gcall(DRV+'/drive/v3/files/'+encodeURIComponent(s2.cut)+'?alt=media',{ nf:'切り抜きが見つかりません' }); return r2.blob(); } return null; }
      if(o.onWait) o.onWait(el,s.st,wait,ahead);
      await new Promise(function(ok){ setTimeout(ok,Math.min(every,Math.max(50,wait-el))); });
    }
  }
  // 12/18 店で見た直し（運営「片方入れたら、館内の管理コンソールからもう片方の番号が分かるはず」）：今日のリストバンドの番号とお客さまの番号のつなぎ（/api/samurai-band・番号だけ）
  //   読めない時（館内のデータが無い日・つながらない）は [] ＝今まで通り
  var BAPI=window.JF_SAM_BAND || API.replace(/samurai-drive$/,'samurai-band'), BC=null;
  async function bands(){
    if(BC && Date.now()-BC.t<60000) return BC.g;
    try{ var tk=await token(), r=await fetch(BAPI,{ method:'POST', headers:{ Authorization:'Bearer '+tk }, cache:'no-store' }); if(!r.ok) return []; var j=await r.json(); var g=Array.isArray(j.g)?j.g:[]; BC={ t:Date.now(), g:g }; return g; }
    catch(e){ return []; }
  }
  // 鍵（'7'・'u2817'）を、同じ組の全員の鍵に広げる（バンドの番号＋u お客さまの番号）。組が見つからない鍵はそのまま
  async function expand(keys){
    var ks=(keys||[]).map(norm).filter(Boolean), g=await bands(), out=ks.slice();
    g.forEach(function(o){ var all=(o.seq||[]).map(String).concat((o.ids||[]).map(function(i){ return 'u'+i; }));
      if(all.some(function(k){ return ks.indexOf(k)>=0; })) all.forEach(function(k){ if(out.indexOf(k)<0) out.push(k); }); });
    return out;
  }
  function today(t){ return new Date((t==null?Date.now():t)+9*3600e3).toISOString().slice(0,10); }
  // 番号で探す（見つからない時は、館内のデータで同じ組のほかの番号でも探す）。バンドの番号は毎日 1 から振り直すので、広げて探す時のバンドの番号は今日上げた写真だけ
  async function findAllX(num){
    var a=await findAll(num); if(a.length) return a;
    var k0=norm(num); if(!k0) return [];
    var ks=(await expand([k0])).filter(function(k){ return k!==k0; }); if(!ks.length) return [];
    return (await groups()).filter(function(g){ return ks.some(function(k){ return hitNum(g,k); }); }).reverse();
  }

  // 12/15 番号の鍵：バンドの数字（'007'→'7'）か、QR で読んだお客さまの番号（'u2817'・qrband.js）。ファイル名に使える英小文字と数字だけ。使えない物は ''
  function norm(k){ var s=String(k==null?'':k).trim().toLowerCase(); if(/^\d+$/.test(s)) return String(+s); var x=/^([a-z])(\d+)$/.exec(s); return x?x[1]+String(+x[2]):''; }
  function parse(n){ var x=/^(\d+)_([a-z0-9]+(?:-[a-z0-9]+)*)\.jpg$/.exec(n); return x?{ at:+x[1], nums:x[2].split('-') }:null; }
  // 2026-12-15 名前の鍵の部分は KEYMAX 字まで（大人数の組）。同じ鍵は1つに。超える時は後ろから外す（番号を先に残す）。cut＝外した数
  var KEYMAX=800;
  function keyPart(nums){ var ks=(nums||[]).map(norm); if(!ks.length || ks.indexOf('')>=0) throw new Error('番号を読めませんでした。入れ直してください');
    var a=ks.filter(function(k,i){ return ks.indexOf(k)===i; }), cut=0, s=a.join('-'); while(s.length>KEYMAX && a.length>1){ a.pop(); cut++; s=a.join('-'); } return { s:s, cut:cut }; }
  // raw/ か done/ の名前の一覧 [{ name, at, nums }]
  async function names(pre){ var a=[]; (await listIn(pre)).forEach(function(o){ var g=parse(o.base); if(g){ g.name=pre+o.base; a.push(g); } }); return a; }
  // まだ終わっていない組の一覧（新しい順）
  async function groups(){ return (await names('raw/')).sort(function(x,y){ return y.at-x.at; }); }
  // 12/29 運営「タブレット7番選択したら 昨日の7番が出る」：リストバンドの番号と予約外の番号（x）は毎日 1 から。番号で探す時は、今日上げた写真だけ。u（お客さまの番号・QR）は日をまたいでも同じ人なので、そのまま
  function hitNum(g,k){ return g.nums.indexOf(k)>=0 && (/^u/.test(k) || today(g.at)===today()); }
  async function find(num){ num=norm(num); if(!num) return null; var a=await groups(); for(var i=0;i<a.length;i++) if(hitNum(a[i],num)) return a[i]; return null; }
  // その番号が入っている、終わっていない写真を全部（古い順＝撮った順）
  async function findAll(num){ num=norm(num); if(!num) return []; return (await groups()).filter(function(g){ return hitNum(g,num); }).reverse(); }
  async function put(nums,blob){ var name='raw/'+Date.now()+'_'+keyPart(nums).s+'.jpg'; await upload(name,blob,'image/jpeg'); return name; }
  async function get(name){ var id=await idOf(name); var r=await gcall(DRV+'/drive/v3/files/'+encodeURIComponent(id)+'?alt=media',{ nf:'置き場に写真がありません' }); return r.blob(); }
  // 終わった写真は done/ へ（消さない）
  async function done(name){
    if(!name||name.indexOf('raw/')!==0) return;
    var id=await idOf(name), d=await drive();
    await gcall(DRV+'/drive/v3/files/'+encodeURIComponent(id)+'?'+new URLSearchParams({ addParents:d.f.done, removeParents:d.f.raw, fields:'id' }),{ method:'PATCH', headers:{ 'Content-Type':'application/json' }, body:'{}' });
    delete IDS[name]; IDS['done/'+name.slice(4)]=id;
  }
  // 12/16 台帳10番：できあがり（PNG）を final/{時刻}_{番号}.png に置き、お客さまの QR のリンクを作る
  //   12/17〜 リンクは「リンクを知っている人は見られる」にしたファイルのダウンロードの口（webContentLink）。期限は付かない＝2週間で消すとリンクも使えなくなる
  var LINK_SEC=14*24*3600;
  async function putFinal(blob,key){ var k=String(key||'x').replace(/[^a-z0-9-]/g,'')||'x', name='final/'+Date.now()+'_'+k+'.png'; await upload(name,blob,'image/png'); return name; }
  async function sign(name){
    var id=await idOf(name), u=DRV+'/drive/v3/files/'+encodeURIComponent(id);
    await gcall(u+'/permissions?fields=id',{ method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ role:'reader', type:'anyone' }) });
    var j=await (await gcall(u+'?fields=webContentLink')).json();
    if(!j.webContentLink) throw new Error('リンクを作れませんでした');
    return j.webContentLink;
  }
  // 上げてから14日を過ぎた写真を消す（raw/ done/ final/ pv/・名前の時刻＝上げた時）
  var KEEP=14*24*3600*1000;
  async function sweep(){
    var n=0, P=['raw/','done/','final/','pv/'];
    for(var i=0;i<P.length;i++){ var a=await listIn(P[i]);
      for(var k=0;k<a.length;k++){ var x=/^c[1-9]_(\d+)\.jpg$/.exec(a[k].base)||/^(\d+)_[a-z0-9_-]+\.(?:jpg|png)$/.exec(a[k].base);
        if(x && Date.now()-(+x[1])>KEEP){ await gcall(DRV+'/drive/v3/files/'+encodeURIComponent(a[k].id),{ method:'DELETE' }); delete IDS[P[i]+a[k].base]; n++; } } }
    return n;
  }
  // 管理の画面（admin.js）用：フォルダの中の名前（頭なし）・小さな印を置く
  async function list(pre){ return (await listIn(pre)).map(function(o){ return o.base; }).sort(); }
  async function putTo(name,blob,type){ await upload(name,blob,type||blob.type||'application/octet-stream'); return name; }
  // 2026-12-29 今日の組の一覧（番号・時間・名前・人数）。1階のタブレットの初めの画面が使う。門は施設の接続（/api/samurai の タブレットの口）
  //   2階のスマホ（up.js）は同じ /api/samurai を入場券で読む＝元は1つ。読めない時は投げる（呼ぶ側は名前なしの一覧に落とす）
  var LAPI=window.JF_SAM_LIST || API.replace(/samurai-drive(\?.*)?$/,'samurai');
  async function todayList(){   /* today(t) は前からある日付の関数。同じ名前にしない */
    var tk=await token(), day=today(), r;
    try{ r=await fetch(LAPI+(LAPI.indexOf('?')<0?'?':'&')+'day='+day,{ headers:{ Authorization:'Bearer '+tk }, cache:'no-store' }); }
    catch(e){ throw new Error('つながりません。Wi-Fi を確かめてください'); }
    var j=await r.json().catch(function(){ return {}; });
    if(!r.ok || !j.ok) throw new Error(j.error||('今日の組を読めませんでした（'+r.status+'）'));
    return j;
  }
  window.JFKumo={
    sweep:sweep, KEEP_DAYS:14,
    isIn:function(){ return !!sess; },
    signIn:function(pw){ return auth('password',{ email:EMAIL, password:pw }); },
    useLink:useLink, pairOf:pairOf,
    signOut:function(){ sess=null; save(null); DT=null; IDS={}; },
    putFinal:putFinal, sign:sign, LINK_SEC:LINK_SEC,
    norm:norm, groups:groups, find:find, findAll:findAll, put:put, get:get, done:done, keyPart:keyPart, names:names,
    list:list, putTo:putTo, del:del, pcState:pcState, pcCut:pcCut, pcAhead:pcAhead, PC_ON:PC_ON, PER:PER, WAITMAX:WAITMAX,
    bands:bands, expand:expand, findAllX:findAllX, today:todayList,
    ago:function(t){ var m=Math.round((Date.now()-t)/60000); return m<1?'いま':m<60?m+'分前':m<1440?Math.floor(m/60)+'時間前':Math.floor(m/1440)+'日前'; }
  };
})();
