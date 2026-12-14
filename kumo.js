/* 2階のスマホで上げた写真を、1階のタブレットで開くための置き場（Supabase 東京・シフトアプリと同じプロジェクト）。
   置き場の名前 samurai-raw は「誰でも見られる」にしていない。施設の合言葉でつないだ端末だけが読める・書ける。
   札の番号ごとに raw/c{番号}_{時刻}.jpg。タブレットで［次のお客さまへ］を押すか、スマホで置き換えると done/ へ移す（消さない）。
   上げてから2週間たった写真は消す（12/14 運営「2週間」）。消すのはタブレットが開いた時（sweep）。 */
(function(){
  'use strict';
  var URL0='https://mqiekzblsscucxgstcov.supabase.co', KEY='sb_publishable_Ol37PPJ7wyLFczdqEho9hQ_MLlI78bX', EMAIL='staff@bjft.app', B='samurai-raw', LS='jf-sam-kumo';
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
  async function token(){
    if(!sess) throw new Error('つなぎ直してください（合言葉）');
    if(Date.now()>sess.exp) await auth('refresh_token',{ refresh_token:sess.rt });
    return sess.at;
  }
  async function call(path,o){
    o=o||{}; var h=Object.assign({ apikey:KEY, Authorization:'Bearer '+await token() },o.headers||{});
    var r; try{ r=await fetch(URL0+'/storage/v1/'+path,{ method:o.method||'GET', headers:h, body:o.body, cache:'no-store' }); }
    catch(e){ throw new Error('つながりません。Wi-Fi を確かめてください'); }
    if(r.status===401||r.status===403){ if(!o.again){ sess.exp=0; return call(path,Object.assign({},o,{ again:true })); } }
    if(!r.ok){ var t=await r.text().catch(function(){ return ''; }); throw new Error('置き場でうまくいきませんでした（'+r.status+'）'+(t?' '+t.slice(0,80):'')); }
    return r;
  }
  // 札ごとの、まだ終わっていない一番新しい写真 { 1:{name,at}, 2:… }
  async function cards(){
    var r=await call('object/list/'+B,{ method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ prefix:'raw/', limit:1000, sortBy:{ column:'name', order:'asc' } }) });
    var a=await r.json(), m={};
    a.forEach(function(o){ var x=/^c([1-9])_(\d+)\.jpg$/.exec(o.name); if(!x) return; var n=+x[1], t=+x[2]; if(!m[n]||m[n].at<t) m[n]={ name:'raw/'+o.name, at:t }; });
    return m;
  }
  async function put(n,blob){
    var name='raw/c'+n+'_'+Date.now()+'.jpg';
    await call('object/'+B+'/'+name,{ method:'POST', headers:{ 'Content-Type':'image/jpeg', 'x-upsert':'false' }, body:blob });
    return name;
  }
  async function get(name){ var r=await call('object/authenticated/'+B+'/'+name); return r.blob(); }
  // 終わった写真は done/ へ（消さない）
  async function done(name){
    if(!name||name.indexOf('raw/')!==0) return;
    await call('object/move',{ method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ bucketId:B, sourceKey:name, destinationKey:'done/'+name.slice(4) }) });
  }
  // 上げてから14日を過ぎた写真を消す（raw/ と done/ の両方・名前の時刻＝上げた時）
  var KEEP=14*24*3600*1000;
  async function sweep(){
    var old=[];
    for(var i=0;i<2;i++){ var pre=['raw/','done/'][i];
      var r=await call('object/list/'+B,{ method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ prefix:pre, limit:1000 }) });
      (await r.json()).forEach(function(o){ var x=/^c[1-9]_(\d+)\.jpg$/.exec(o.name); if(x && Date.now()-(+x[1])>KEEP) old.push(pre+o.name); }); }
    if(old.length) await call('object/'+B,{ method:'DELETE', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ prefixes:old }) });
    return old.length;
  }
  window.JFKumo={
    sweep:sweep, KEEP_DAYS:14,
    isIn:function(){ return !!sess; },
    signIn:function(pw){ return auth('password',{ email:EMAIL, password:pw }); },
    signOut:function(){ sess=null; save(null); },
    cards:cards, put:put, get:get, done:done,
    ago:function(t){ var m=Math.round((Date.now()-t)/60000); return m<1?'いま':m<60?m+'分前':m<1440?Math.floor(m/60)+'時間前':Math.floor(m/1440)+'日前'; }
  };
})();
