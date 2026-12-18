/* 12/18 台帳13番（運営「クリエイト工房は、写真をカメラロールから選択して送る」）
   流れ：［保存する］で写真をタブレットの写真（カメラロール）に入れる → ［クリエイト工房に送る］→ 工房の QR を読む
        → 開く先の頭を見せて［開く］→ 工房の頁を新しい画面で開く → 工房の頁で、いま保存した写真を選んで送る
   このタブレットからは写真を送らない（12/16 の代役の送りは消した。控え kobo.js.12-18_工房と館内案内の前）。
   読んだ QR の決まり：https の住所だけ開く。http は開かない（通信の中身が見えるため）。ほかは「工房の QR ではありません」。
   HOSTS：工房の頁のドメインが分かったらここに足す（例 'kobo.example.jp'）。空のうちは https ならどこでも（開く前に頭を見せて押させる）。 */
(function(){
  'use strict';
  var HOSTS=[];   // 【要確認】クリエイト工房の頁のドメイン
  var NOT='工房の QR ではありません', HTTP='安全な住所（https）ではないので開きません';
  function hostOk(h){ if(!HOSTS.length) return true; h=String(h).toLowerCase(); return HOSTS.some(function(d){ d=d.toLowerCase(); return h===d || h.slice(-(d.length+1))==='.'+d; }); }
  // 読んだ文字 → { url, head }（開いてよい）か { bad:言葉 }（開かない・読み続ける）
  function parse(text){
    var t=String(text||'').trim(), u;
    if(!/^https?:\/\/\S+$/i.test(t)) return { bad:NOT };
    try{ u=new URL(t); }catch(e){ return { bad:NOT }; }
    if(u.protocol==='http:') return { bad:HTTP };
    if(u.protocol!=='https:' || u.username || u.password || !hostOk(u.hostname)) return { bad:NOT };
    return { url:u.href, head:u.origin };
  }
  window.JFKobo={ parse:parse, HOSTS:HOSTS, NOT:NOT, HTTP:HTTP };
})();
