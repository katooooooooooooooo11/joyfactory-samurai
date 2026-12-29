// 116〜118：運営「企画はいいが表現がチープ」→ 実物の作り（新聞の組み・文庫本と帯・図面の決まり）で作り直し（12/29）。前の形は 21_ジャンル別デザイン_案\an100.js の O[116]〜O[118]
D2[116]={n:'号外の新聞',p:'p34',f(){var c=pg('#efe9da'),K='#17140f',P0='#efe9da';
rc(c,40,40,920,7,K);rc(c,40,54,920,1.5,K);
rc(c,40,72,650,930,'#d6cfbc');inR(c,40,72,650,930,k=>{var q=up(360,130,1002,40,690);k.drawImage(gr(q,['#cfc8b4','#e4decb','#f4eedc'],{}).canvas,0,0);k.drawImage(half(q,7,.6,K).canvas,0,0);});rc(c,40,72,650,930,null,K,2.5);
rc(c,712,72,248,930,K);inR(c,712,72,248,930,k=>{for(var i=-960;i<260;i+=8)ln(k,712+i,1002,712+i+930,72,'rgba(239,233,218,.10)',1.5);});rc(c,724,84,224,906,null,P0,2);rc(c,731,91,210,892,null,P0,.8);vt(c,'侍新報',836,328,186,'Shippori Mincho B1',P0,272,{w:800});
rc(c,40,1020,920,7,K);rc(c,40,1034,920,1.5,K);
tx(c,'剣豪あらわる',[40,960,1212,150],'Noto Serif JP',K,{w:900});
rc(c,40,1246,920,86,K);tx(c,'その構えに町がどよめく',[76,924,1310,50],'Shippori Mincho B1',P0,{w:800});
rc(c,40,1350,920,1.5,K);tx(c,'EXTRA!  SAMURAI SEEN IN TOKYO',[40,960,1420,48],'Oswald',K,{w:700});rc(c,40,1438,920,1.5,K);rc(c,40,1445,920,7,K);
vig(c,.12);return grain(c,.06);}};

D2[117]={n:'文庫の表紙',p:'p05',f(){var c=pg('#f5ebd3'),K='#2c1c12',R='#8e2a1e';rc(c,0,0,W,H,lg(c,0,0,W,H,['#f8f0dc','#efe2c4']));
rc(c,50,50,900,H-100,null,R,3.5);rc(c,62,62,876,H-124,null,R,1);
tx(c,'武士の本',[250,750,236,108],'Shippori Mincho B1',K,{w:800});rc(c,440,276,120,2,R);
rc(c,180,312,640,668,'#c8502e');inR(c,180,312,640,668,k=>{k.drawImage(ink(up(300,350,1000,180,820),K,'#f0dcb4',.45).canvas,0,0);});rc(c,180,312,640,668,null,K,1.5);
tx(c,'The Book of the Blade',[230,770,1122,56],'DM Serif Display',R);
rc(c,440,1262,120,2,R);tx(c,'侍文庫',[410,590,1362,56],'Shippori Mincho B1',K,{w:800});
return grain(c,.045);}};

D2[118]={n:'刀の持ち方の図面',p:'p09',f(){var c=pg('#1d4f9e'),L='#dbe9ff',F='Space Mono';rc(c,0,0,W,H,rg(c,500,700,200,1000,['#2459ad','#163d82']));
for(var x=54,i=0;x<946;x+=22.3,i++)ln(c,x,54,x,H-54,'rgba(219,233,255,'+(i%5?.06:.17)+')',1);for(var y=54,i=0;y<H-54;y+=22.3,i++)ln(c,54,y,946,y,'rgba(219,233,255,'+(i%5?.06:.17)+')',1);
rc(c,34,34,932,H-68,null,L,3);rc(c,54,54,892,H-108,null,L,1.2);
tx(c,'HOW TO HOLD A KATANA',[90,910,168,54],F,L,{w:700});ln(c,90,196,910,196,L,1.5);
var G=1270,q=full(260,G,500,560);
put(c,line(M(q),3,L));put(c,gr(q,['#143a7c','#2a61b6','#8fb4ea'],{}));put(c,sk(q,L,.16,3),0,0,{a:.8});
ln(c,150,G,850,G,L,2.5);for(var x=156;x<850;x+=16)ln(c,x,G+3,x-12,G+16,'rgba(219,233,255,.7)',1.2);
function bal(s,x0,y0,x,y){ln(c,x0,y0,x,y,L,1.6);ci(c,x0,y0,5,L);ci(c,x,y,26,'#1d4f9e',L,2.4);tt(c,s,x,y+9,26,F,L,'center',{w:700});}
bal('1',q.x+34*q.k,q.y,880,q.y);bal('2',q.x-6*q.k,q.y+310*q.k,120,q.y+310*q.k);bal('3',q.x+40*q.k,G-70,880,G-70);
ln(c,90,1356,910,1356,L,1.5);tx(c,'FIG. 1  EYES     FIG. 2  GRIP     FIG. 3  STANCE',[90,910,1404,26],F,L,{w:700});
return grain(c,.05);}};
