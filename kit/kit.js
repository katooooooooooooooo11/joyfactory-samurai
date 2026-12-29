// 仕掛け200案の描く道具（2026-12-29）。1000×1486 の紙に、写真の部品を1画素ずつ描く
var W=1000,H=1486,D2={},J,PC={},BK='#0d0d10',WH='#fff',PI=Math.PI;
var sd_=1;function seed(s){sd_=s;}function rnd(){sd_=(sd_*16807)%2147483647;return sd_/2147483647;}function rr(a,b){return a+(b-a)*rnd();}function ri(a,b){return Math.floor(rr(a,b+1));}
function cl(v,a,b){return v<a?a:v>b?b:v;}function mix(a,b,t){return a+(b-a)*t;}
function hx(c){if(Array.isArray(c))return c;c=c.slice(1);if(c.length==3)c=c.replace(/./g,'$&$&');return [0,2,4].map(i=>parseInt(c.substr(i,2),16));}
function rgb(a){return 'rgb('+a.map(v=>Math.round(v)).join(',')+')';}function mc(a,b,t){a=hx(a);b=hx(b);return rgb(a.map((v,i)=>mix(v,b[i],t)));}
function C(w,h){var e=document.createElement('canvas');e.width=w||W;e.height=h||H;return e.getContext('2d',{willReadFrequently:true});}
function pg(col){var c=C();if(col){c.fillStyle=col;c.fillRect(0,0,W,H);}return c;}
function put(c,s,x,y,o){o=o||{};c.save();if(o.a!=null)c.globalAlpha=o.a;if(o.m)c.globalCompositeOperation=o.m;if(o.f)c.filter=o.f;if(o.sh){c.shadowColor=o.sh[3]||'rgba(0,0,0,.45)';c.shadowBlur=o.sh[0];c.shadowOffsetX=o.sh[1];c.shadowOffsetY=o.sh[2];}c.drawImage(s.canvas||s,x||0,y||0);c.restore();return c;}
async function load(n){if(PC[n])return PC[n];var i=new Image();i.src='/bu/'+n+'_f.png';await i.decode();return PC[n]={n:n,i:i,b:J[n].b};}
var P;   // いま描いている人
// ---- 置き方：{k 倍率, x 顔の中心, y 顔の中心}
function bust(w,x,y){return {k:w/186,x:x,y:y};}
function box(q,p){p=p||P;var b=p.b,r={x:q.x-b[0]*q.k,y:q.y-b[1]*q.k,w:b[2]*q.k,h:b[3]*q.k};KR.push([p,r]);return r;}
function full(t,b,cx,mw){var p=P.b,k=Math.min((b-t)/p[3],(mw||W*.96)/p[2]);return {k:k,x:cx-p[2]*k/2+p[0]*k,y:b-(p[3]-p[1])*k};}
function up(w,t,b,x0,x1){x0=x0||0;x1=x1||W;var p=P.b,k=Math.min(w/186,(x1-x0)*1.1/p[2]),o=Math.min(p[1],240),B=p[3]-p[1];if(p[1]>o||(o+B)*k<b-t)k=Math.max(k,Math.min((b-t)/(o+B),k*1.5,w/186*1.25));/* 刀の先は頭の位置に数えない */var bw=p[2]*k,x=x0+(x1-x0)/2-bw/2+p[0]*k,y=t+o*k,h=y+B*k;if(h<b)y+=b-h;x=mix(x,(x0+x1)/2,.25);return {k:k,x:x,y:y};}
function man(c,q,p){p=p||P;var b=box(q,p);c.imageSmoothingQuality='high';c.drawImage(p.i,b.x,b.y,b.w,b.h);return c;}
function M(q,p){return man(C(),q,p);}
function sil(q,col,p){var c=M(q,p);c.globalCompositeOperation='source-in';c.fillStyle=col;c.fillRect(0,0,W,H);c.globalCompositeOperation='source-over';return c;}
function tint(s,col){var c=C(s.canvas.width,s.canvas.height);c.drawImage(s.canvas,0,0);c.globalCompositeOperation='source-in';c.fillStyle=col;c.fillRect(0,0,c.canvas.width,c.canvas.height);c.globalCompositeOperation='source-over';return c;}
function line(s,w,col){var c=C(s.canvas.width,s.canvas.height),t=tint(s,col).canvas,n=Math.max(16,Math.min(48,w*3));for(var r=w;r>0;r-=Math.max(3,w/3))for(var i=0;i<n;i++)c.drawImage(t,Math.cos(i/n*PI*2)*r,Math.sin(i/n*PI*2)*r);return c;}
function out(s,w,col){var c=line(s,w,col);c.drawImage(s.canvas,0,0);return c;}
// ---- 明るさ（顔の明るさで整えるので、肌の色がちがっても同じに読める）
function tone(p){if(p.t)return p.t;var f=p.b,r=80,c=C(160,200);c.drawImage(p.i,(f[0]-r)*2,(f[1]-100)*2,r*4,400,0,0,160,200);var d=c.getImageData(0,0,160,200).data,v=[];for(var i=0;i<d.length;i+=4)if(d[i+3]>200)v.push((d[i]*.3+d[i+1]*.59+d[i+2]*.11)/255);v.sort((a,b)=>a-b);var q=t=>v[Math.floor((v.length-1)*t)]||0,a=q(.04),z=Math.max(q(.96),a+.15),m=cl((q(.55)-a)/(z-a),.12,.9);p.t={a:a,z:z,g:Math.log(.60)/Math.log(m)};return p.t;}
function lm(q,bl,p,w,h){p=p||P;w=w||W;h=h||H;var s=C(w,h),b=box(q,p),t=tone(p);if(bl)s.filter='blur('+bl+'px)';s.drawImage(p.i,b.x,b.y,b.w,b.h);var d=s.getImageData(0,0,w,h).data,L=new Float32Array(w*h),A=new Uint8Array(w*h);for(var i=0,j=0;i<L.length;i++,j+=4){A[i]=d[j+3];var g=cl(((d[j]*.3+d[j+1]*.59+d[j+2]*.11)/255-t.a)/(t.z-t.a),0,1);L[i]=Math.pow(g,cl(t.g,.45,1.6));}
 var o={L:L,A:A,w:w,h:h,d:d};o.l=(x,y)=>{x|=0;y|=0;return x<0||y<0||x>=w||y>=h||A[y*w+x]<100?1:L[y*w+x];};o.a=(x,y)=>{x|=0;y|=0;return x<0||y<0||x>=w||y>=h?0:A[y*w+x];};o.c=(x,y)=>{var i=((y|0)*w+(x|0))*4;return [d[i],d[i+1],d[i+2]];};return o;}
function px(m,fn){lm.c=m;var c=C(m.w,m.h),I=c.createImageData(m.w,m.h),d=I.data;for(var y=0,i=0,j=0;y<m.h;y++)for(var x=0;x<m.w;x++,i++,j+=4){if(m.A[i]<8&&!fn.all)continue;var r=fn(m.L[i],m.A[i],x,y,i);if(!r)continue;d[j]=r[0];d[j+1]=r[1];d[j+2]=r[2];d[j+3]=r[3]==null?m.A[i]:r[3];}c.putImageData(I,0,0);return c;}
function gr(q,cols,o){o=o||{};var a=cols.map(hx),n=a.length;var m=lm(q,o.bl,o.p);return px(m,l=>{if(o.st){return a[Math.min(n-1,Math.floor(cl(l+(o.up||0),0,.999)*n))];}var t=cl(l+(o.up||0),0,1)*(n-1),i=Math.min(n-2,t|0),f=t-i;return [0,1,2].map(z=>mix(a[i][z],a[i+1][z],f));});}
// 墨と紙の2色（ふちをなめらかに）
function ink(q,k,w,th,o){o=o||{};k=hx(k);var ww=w?hx(w):null,m=lm(q,o.bl==null?1:o.bl,o.p);th=th||.42;return px(m,(l,a)=>{var t=cl((l-th)*9+.5,0,1);return ww?[0,1,2].map(z=>mix(k[z],ww[z],t)):[k[0],k[1],k[2],(1-t)*a];});}
function half(q,g,ang,col,o){o=o||{};col=hx(col);var m=lm(q,g*.3,o.p),ca=Math.cos(ang),sa=Math.sin(ang);return px(m,(l,a,x,y)=>{var u=(x*ca+y*sa)/g,v=(-x*sa+y*ca)/g,z=o.ln?Math.abs((v%1+1)%1-.5)*2:Math.hypot((u%1+1)%1-.5,(v%1+1)%1-.5)*1.5,r=o.ln?(1-l)*1.02:Math.sqrt(1-l)*1.03;return [col[0],col[1],col[2],cl((r-z)*g*.55,0,1)*a];});}
// ---- 曲げる・ゆがめる（出る所(x,y)→元の所）
function remap(s,fn,w,h){var sw=s.canvas.width,sh=s.canvas.height;w=w||sw;h=h||sh;var S=s.getImageData(0,0,sw,sh).data,c=C(w,h),I=c.createImageData(w,h),d=I.data,j=0;for(var y=0;y<h;y++)for(var x=0;x<w;x++,j+=4){var r=fn(x,y);if(!r)continue;var u=r[0],v=r[1];if(u<0||v<0||u>=sw-1||v>=sh-1)continue;var i=u|0,k=v|0,a=u-i,b=v-k,o=(k*sw+i)*4,p=o+sw*4,m=r[2]==null?1:r[2],w0=(1-a)*(1-b),w1=a*(1-b),w2=(1-a)*b,w3=a*b,A=S[o+3]*w0+S[o+7]*w1+S[p+3]*w2+S[p+7]*w3;if(A<1)continue;for(var z=0;z<3;z++)d[j+z]=(S[o+z]*S[o+3]*w0+S[o+4+z]*S[o+7]*w1+S[p+z]*S[p+3]*w2+S[p+4+z]*S[p+7]*w3)/A*m;d[j+3]=A;}c.putImageData(I,0,0);return c;}
function tri(c,s,a,b){ // 三角を貼る a=元3点 b=出る3点
 var x0=a[0][0],y0=a[0][1],x1=a[1][0],y1=a[1][1],x2=a[2][0],y2=a[2][1],e=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);if(!e)return;var f=(i)=>{var u0=b[0][i],u1=b[1][i],u2=b[2][i];var p=((u1-u0)*(y2-y0)-(u2-u0)*(y1-y0))/e,q=((u2-u0)*(x1-x0)-(u1-u0)*(x2-x0))/e;return [p,q,u0-p*x0-q*y0];},X=f(0),Y=f(1),gx=(b[0][0]+b[1][0]+b[2][0])/3,gy=(b[0][1]+b[1][1]+b[2][1])/3;c.save();c.beginPath();b.forEach((p,i)=>{var dx=p[0]-gx,dy=p[1]-gy,l=Math.hypot(dx,dy)||1;c[i?'lineTo':'moveTo'](p[0]+dx/l*.9,p[1]+dy/l*.9);});c.closePath();c.clip();c.transform(X[0],Y[0],X[1],Y[1],X[2],Y[2]);c.drawImage(s,0,0);c.restore();}
function quad(c,s,q){s=s.canvas||s;var w=s.width,h=s.height,N=10;var x0=q[0][0],y0=q[0][1],x1=q[1][0],y1=q[1][1],x2=q[2][0],y2=q[2][1],x3=q[3][0],y3=q[3][1],dx1=x1-x2,dx2=x3-x2,sx=x0-x1+x2-x3,dy1=y1-y2,dy2=y3-y2,sy=y0-y1+y2-y3,de=dx1*dy2-dx2*dy1,g=(sx*dy2-dx2*sy)/de,hh=(dx1*sy-sx*dy1)/de,a=x1-x0+g*x1,b=x3-x0+hh*x3,d=y1-y0+g*y1,e=y3-y0+hh*y3,f=(u,v)=>{var z=g*u+hh*v+1;return [(a*u+b*v+x0)/z,(d*u+e*v+y0)/z];};for(var i=0;i<N;i++)for(var j=0;j<N;j++){var u=i/N,v=j/N,U=(i+1)/N,V=(j+1)/N,A=[u*w,v*h],B=[U*w,v*h],CC=[U*w,V*h],DD=[u*w,V*h],a1=f(u,v),b1=f(U,v),c1=f(U,V),d1=f(u,V);tri(c,s,[A,B,CC],[a1,b1,c1]);tri(c,s,[A,CC,DD],[a1,c1,d1]);}}
// ---- 図形
function rc(c,x,y,w,h,f,s,lw,r){c.beginPath();r?c.roundRect(x,y,w,h,r):c.rect(x,y,w,h);if(f){c.fillStyle=f;c.fill();}if(s){c.strokeStyle=s;c.lineWidth=lw||2;c.stroke();}return c;}
function ci(c,x,y,r,f,s,lw){c.beginPath();c.arc(x,y,Math.max(r,0),0,PI*2);if(f){c.fillStyle=f;c.fill();}if(s){c.strokeStyle=s;c.lineWidth=lw||2;c.stroke();}return c;}
function pl(c,p,f,s,lw,op){c.beginPath();p.forEach((v,i)=>c[i?'lineTo':'moveTo'](v[0],v[1]));if(!op)c.closePath();if(f){c.fillStyle=f;c.fill();}if(s){c.strokeStyle=s;c.lineWidth=lw||2;c.lineJoin='round';c.stroke();}return c;}
function ln(c,x,y,u,v,s,lw,ds){c.save();c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=s;c.lineWidth=lw||2;if(ds)c.setLineDash(ds);c.stroke();c.restore();}
function inn(c,path,fn){c.save();c.beginPath();path(c);c.clip();fn(c);c.restore();}
function inR(c,x,y,w,h,fn,r){inn(c,k=>r?k.roundRect(x,y,w,h,r):k.rect(x,y,w,h),fn);}
function inC(c,x,y,r,fn){inn(c,k=>k.arc(x,y,r,0,PI*2),fn);}
function rot(c,x,y,a,fn){c.save();c.translate(x,y);c.rotate(a);fn(c);c.restore();}
function lg(c,x,y,u,v,cs){var g=c.createLinearGradient(x,y,u,v);cs.forEach((k,i)=>g.addColorStop(i/(cs.length-1),k));return g;}
function rg(c,x,y,r,R,cs){var g=c.createRadialGradient(x,y,r,x,y,R);cs.forEach((k,i)=>g.addColorStop(i/(cs.length-1),k));return g;}
function msk(s,m,op){var c=C();c.drawImage(s.canvas,0,0);c.globalCompositeOperation=op||'destination-in';c.drawImage(m.canvas,0,0);c.globalCompositeOperation='source-over';return c;}
function star(c,x,y,r,f,n,k){n=n||5;k=k||.4;var p=[];for(var i=0;i<n*2;i++){var a=i/n*PI-PI/2,R=i%2?r*k:r;p.push([x+R*Math.cos(a),y+R*Math.sin(a)]);}return pl(c,p,f);}
// ---- 字。tx=箱に合わせる（引き伸ばさない）　tt=大きさを決めて置く
function tx(c,s,b,f,col,o){o=o||{};var w0=b[1]-b[0],z=200;c.save();c.font=(o.w||400)+' 200px "'+f+'"';if(o.sp)c.letterSpacing=(200*o.sp)+'px';var m=c.measureText(s),iw=m.actualBoundingBoxLeft+m.actualBoundingBoxRight,ih=m.actualBoundingBoxAscent;z=200*Math.min(w0/iw,b[3]?b[3]/ih:9e9);c.font=(o.w||400)+' '+z+'px "'+f+'"';if(o.sp)c.letterSpacing=(z*o.sp)+'px';m=c.measureText(s);iw=m.actualBoundingBoxLeft+m.actualBoundingBoxRight;var x=b[0]+(o.al=='l'?0:o.al=='r'?w0-iw:(w0-iw)/2)+m.actualBoundingBoxLeft;c.lineJoin='round';if(o.sc){c.strokeStyle=o.sc;c.lineWidth=o.sw||10;c.strokeText(s,x,b[2]);}if(col){c.fillStyle=col;c.fillText(s,x,b[2]);}c.restore();return {z:z,x:x-m.actualBoundingBoxLeft,w:iw,h:m.actualBoundingBoxAscent};}
function tt(c,s,x,y,z,f,col,al,o){o=o||{};c.save();c.font=(o.w||400)+' '+z+'px "'+f+'"';if(o.sp)c.letterSpacing=(z*o.sp)+'px';c.textAlign=al||'left';if(o.bl)c.textBaseline=o.bl;c.lineJoin='round';if(o.sc){c.strokeStyle=o.sc;c.lineWidth=o.sw||8;c.strokeText(s,x,y);}if(col){c.fillStyle=col;c.fillText(s,x,y);}var w=c.measureText(s).width;c.restore();return w;}
function vt(c,s,x,y,z,f,col,st,o){[...s].forEach((h,i)=>{if(h=='。'||h=='、')tt(c,h,x+z*.62,y+i*(st||z*1.1)-z*.62,z,f,col,'center',o);else if(h=='ー')rot(c,x,y+i*(st||z*1.1)-z*.36,PI/2,k=>tt(k,h,0,z*.36,z,f,col,'center',o));else tt(c,h,x,y+i*(st||z*1.1),z,f,col,'center',o);});}
function arc(c,s,x,y,r,a,z,f,col,o){o=o||{};c.save();c.font=(o.w||400)+' '+z+'px "'+f+'"';c.textAlign='center';c.lineJoin='round';var L=[...s],w=L.map(h=>c.measureText(h).width+(o.sp||0)*z),t=w.reduce((p,v)=>p+v,0),b=o.in?a+t/r/2:a-t/r/2;L.forEach((h,i)=>{var d=w[i]/r;b+=(o.in?-1:1)*d/2;c.save();c.translate(x+r*Math.cos(b),y+r*Math.sin(b));c.rotate(b+(o.in?-PI/2:PI/2));if(o.sc){c.strokeStyle=o.sc;c.lineWidth=o.sw||8;c.strokeText(h,0,0);}c.fillStyle=col;c.fillText(h,0,0);c.restore();b+=(o.in?-1:1)*d/2;});c.restore();}
// ---- 紙・光
function grain(c,a,mono){var w=c.canvas.width,h=c.canvas.height,I=c.getImageData(0,0,w,h),d=I.data;for(var i=0;i<d.length;i+=4){var r=(rnd()-.5)*a*255;d[i]+=r;d[i+1]+=r;d[i+2]+=r;}c.putImageData(I,0,0);return c;}
function vig(c,a){c.save();c.globalCompositeOperation='multiply';c.fillStyle=rg(c,W/2,H/2,H*.3,H*.75,['#fff',mc('#fff','#000',a)]);c.fillRect(0,0,W,H);c.restore();}
function bri(c,x,y,w,h,bw,bh,f,g,v){rc(c,x,y,w,h,g);inR(c,x,y,w,h,k=>{for(var j=0;j*bh<h;j++)for(var i=-1;i*bw<w;i++)rc(k,x+i*bw+(j%2?bw/2:0)+2,y+j*bh+2,bw-4,bh-4,mc(f,rnd()<.5?'#000':'#fff',rnd()*(v||.16)));});}
function iso(c,x,y,a,b,h,t,l,r){var u=[a*.866,a*.5],v=[-b*.866,b*.5];pl(c,[[x,y-h],[x+u[0],y+u[1]-h],[x+u[0]+v[0],y+u[1]+v[1]-h],[x+v[0],y+v[1]-h]],t);pl(c,[[x+v[0],y+v[1]-h],[x+u[0]+v[0],y+u[1]+v[1]-h],[x+u[0]+v[0],y+u[1]+v[1]],[x+v[0],y+v[1]]],l);pl(c,[[x+u[0],y+u[1]-h],[x+u[0]+v[0],y+u[1]+v[1]-h],[x+u[0]+v[0],y+u[1]+v[1]],[x+u[0],y+u[1]]],r);}
// 着ている服の色を取る
function pal(n){var c=C(60,140),f=P.b;c.drawImage(P.i,0,0,60,140);var d=c.getImageData(0,0,60,140).data,v=[],k=[];for(var i=0;i<d.length;i+=4)if(d[i+3]>220)v.push([d[i],d[i+1],d[i+2]]);seed(7);k=[v[0]];while(k.length<n){var bd=-1,b;v.forEach(p=>{var e=Math.min(...k.map(q=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])));if(e>bd){bd=e;b=p;}});k.push(b);}for(var t=0;t<6;t++){var s=k.map(()=>[0,0,0,0]);v.forEach(p=>{var b=0,bd=9e9;k.forEach((q,i)=>{var e=Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);if(e<bd){bd=e;b=i;}});s[b][0]+=p[0];s[b][1]+=p[1];s[b][2]+=p[2];s[b][3]++;});k=s.map((q,i)=>q[3]?[q[0]/q[3],q[1]/q[3],q[2]/q[3]]:k[i]);}return k.map(rgb);}
// 輪郭の点（外側を一回り）
function edge(q,st){var m=lm(q,3),w=m.w,h=m.h,ins=(x,y)=>m.a(x,y)>120,D=[[2,0],[2,2],[0,2],[-2,2],[-2,0],[-2,-2],[0,-2],[2,-2]],p=[];/* 細い刀の先から始めると輪郭がすぐ切れる＝短い時は下の行から探し直す */for(var y0=2;y0<h;y0=sy+2){var sx=-1,sy=h;for(var y=y0;y<h&&sx<0;y+=2)for(var x=0;x<w;x+=2)if(ins(x,y)){sx=x;sy=y;break;}if(sx<0)break;var x=sx,y=sy,d=0,n=0;p=[];do{p.push([x,y]);var f=0;for(var i=0;i<8;i++){var e=(d+6+i)%8,X=x+D[e][0],Y=y+D[e][1];if(ins(X,Y)){x=X;y=Y;d=e;f=1;break;}}if(!f)break;}while((x!=sx||y!=sy)&&n++<9000);if(p.length>=60)break;}return p.filter((v,i)=>i%(st||1)==0);}
// 近い種の番号の地図（割れたガラス・ステンドグラス用）
function vor(S,w,h,g){g=g||40;var gw=Math.ceil(w/g),gh=Math.ceil(h/g),B=Array.from({length:gw*gh},()=>[]);S.forEach((s,i)=>{var a=cl(s[0]/g|0,0,gw-1),b=cl(s[1]/g|0,0,gh-1);B[b*gw+a].push(i);});var I=new Int32Array(w*h),E=new Float32Array(w*h);for(var y=0;y<h;y++)for(var x=0;x<w;x++){var a=x/g|0,b=y/g|0,d1=1e9,d2=1e9,k=-1;for(var r=1;r<6;r++){for(var v=Math.max(0,b-r);v<=Math.min(gh-1,b+r);v++)for(var u=Math.max(0,a-r);u<=Math.min(gw-1,a+r);u++){if(r>1&&Math.max(Math.abs(v-b),Math.abs(u-a))<r)continue;for(var i of B[v*gw+u]){var d=Math.hypot(S[i][0]-x,S[i][1]-y);if(d<d1){d2=d1;d1=d;k=i;}else if(d<d2)d2=d;}}if(d2<r*g)break;}I[y*w+x]=k;E[y*w+x]=d2-d1;}return {I:I,E:E};}
function paper(col,a){var c=pg(col);return grain(c,a||.05);}
function sat(a,s,b){var m=a[0]*.3+a[1]*.59+a[2]*.11;return a.map(v=>cl((m+(v-m)*s)*(b||1),0,255));}
// 小さな全身（足もとの位置で置く）
function mini(c,x,b,h,o){o=o||{};var p=P.b,k=h/p[3],w=p[2]*k;c.save();c.translate(x,b);if(o.r)c.rotate(o.r);if(o.fl)c.scale(-1,1);if(o.sh){c.shadowColor='rgba(0,0,0,.45)';c.shadowBlur=o.sh;c.shadowOffsetY=o.sh/2;}var s=o.s||P.i;c.imageSmoothingQuality='high';if(s===P.i){var q=P.q||(P.q=(()=>{var g=C(p[2]/2|0,p[3]/2|0);g.imageSmoothingQuality='high';g.drawImage(P.i,0,0,p[2]/2|0,p[3]/2|0);return g.canvas;})());s=h<700?q:P.i;}c.drawImage(s,-p[0]*k*.5-w*.25,-h,w,h);c.restore();return {w:w,k:k};}
function shad(c,x,b,h,sx,sy,col,a,bl){var p=P.b,k=h/p[3],g=C(p[2]/2|0,p[3]/2|0);g.drawImage(P.i,0,0,p[2]/2|0,p[3]/2|0);g.globalCompositeOperation='source-in';g.fillStyle=col;g.fillRect(0,0,9999,9999);c.save();c.globalAlpha=a==null?.5:a;if(bl)c.filter='blur('+bl+'px)';c.translate(x,b);c.transform(1,0,sx,sy,0,0);c.drawImage(g.canvas,-p[0]*k*.5-p[2]*k*.25,-h,p[2]*k,h);c.restore();}
function wrap(c,s,x,y,w,z,lh,f,col,o){c.save();c.font=((o&&o.w)||400)+' '+z+'px "'+f+'"';var W1=s.split(' '),l='';W1.forEach(v=>{if(c.measureText(l+v).width>w){tt(c,l,x,y,z,f,col,'left',o);y+=lh;l='';}l+=v+' ';});tt(c,l,x,y,z,f,col,'left',o);c.restore();return y;}
function hal(c,x,y,s,col){tt(c,s,x,y,30,'Barlow Condensed',col,'left',{w:800});}
hx=(h=>c=>typeof c=='string'&&c[0]=='r'?c.match(/[\d.]+/g).slice(0,3).map(Number):h(c))(hx);
// 線画（明るさの境目）
function sk(q,col,st,bl){col=hx(col);var m=lm(q,bl||2),w=m.w,L=m.L;var r=px(m,(l,a,x,y,i)=>{if(x<3||y<3||x>w-4||y>m.h-4)return;var g=Math.hypot(L[i+2]-L[i-2],L[i+2*w]-L[i-2*w]);return [col[0],col[1],col[2],cl((g-(st||.12))*9,0,1)*a];});return r;}
function dos(c,k,x,y,w,h){} 
// 箱の中に人を描く（顔幅 fw を箱の fx,fy の所に）
function inb(c,x,y,w,h,bg,fw,fx,fy,mk,r){inR(c,x,y,w,h,k=>{if(bg){k.fillStyle=bg;k.fillRect(x,y,w,h);}var q=bust(fw,x+w*(fx||.5),y+h*(fy||.42));if(mk)k.drawImage(mk(q).canvas,0,0);else man(k,q);},r);}
function burst(c,x,y,n,r0,r1,col,v){for(var i=0;i<n;i++){var a=rr(0,PI*2),w=rr(.003,.02)*(v||1);var R=r0*rr(.85,1.3);pl(c,[[x+Math.cos(a)*R,y+Math.sin(a)*R*1.25],[x+Math.cos(a-w)*r1,y+Math.sin(a-w)*r1],[x+Math.cos(a+w)*r1,y+Math.sin(a+w)*r1]],col);}}

// ==== 401〜 手本を測って組む案の部品（12/29）
// 刷りのかすれ：小さな抜けを散らす a=抜けの多さ z=粒の大きさ
function worn(s,a,z){var w=s.canvas.width,h=s.canvas.height,k=z||2.2,n=C(w/k|0,h/k|0),I=n.createImageData(w/k|0,h/k|0),d=I.data;for(var i=3;i<d.length;i+=4)d[i]=rnd()*255;n.putImageData(I,0,0);var b=C(w/k|0,h/k|0);b.filter='blur(1.1px)';b.drawImage(n.canvas,0,0);var J2=b.getImageData(0,0,w/k|0,h/k|0),e=J2.data,g=C(w/k/40|0||1,h/k/40|0||1),G=g.createImageData(g.canvas.width,g.canvas.height);for(i=3;i<G.data.length;i+=4)G.data[i]=rnd()*255;g.putImageData(G,0,0);var u=C(w/k|0,h/k|0);u.imageSmoothingQuality='high';u.drawImage(g.canvas,0,0,w/k|0,h/k|0);var U=u.getImageData(0,0,w/k|0,h/k|0).data;for(i=3;i<e.length;i+=4){var t=e[i]/255+U[i]/255*.16;e[i]=cl((t-(.75-a))*14,0,1)*255;}b.putImageData(J2,0,0);s.save();s.globalCompositeOperation='destination-out';s.imageSmoothingQuality='high';s.drawImage(b.canvas,0,0,w,h);s.restore();return s;}
// 下へ消す・上へ消す
function fd(s,y0,y1){s.save();s.globalCompositeOperation='destination-out';s.fillStyle=lg(s,0,y0,0,y1,['rgba(0,0,0,0)','rgba(0,0,0,1)']);s.fillRect(0,Math.min(y0,y1),W,Math.abs(y1-y0)+(y1>y0?H:0));s.restore();return s;}
// モノクロ写真：近くの明暗を少し立てる cv=明暗の強さ
function bw(q,cols,o){o=o||{};cols=(cols||['#08080a','#f6f4f0']).map(hx);var n=cols.length,m=lm(q,o.bl),b=lm(q,26),cv=o.cv==null?1.15:o.cv,up=o.up||0;return px(m,(l,a,x,y,i)=>{var v=l+(l-b.L[i])*(o.lc==null?.35:o.lc);v=cl((v-.5)*cv+.5+up,0,1);v=v*v*(3-2*v)*.5+v*.5;v=cl(v+(rnd()-.5)*(o.gr==null?.05:o.gr),0,1);var t=v*(n-1),k=Math.min(n-2,t|0),f=t-k;return [0,1,2].map(z=>mix(cols[k][z],cols[k+1][z],f));});}
// 色の写真を少し沈める s=色の濃さ
function col(q,s,o){o=o||{};var t=hx(o.t||'#ffffff'),p=o.p||0;return px(lm(q),(l,a,x,y,i)=>{var j=i*4,d=lm.c.d,r=sat([d[j],d[j+1],d[j+2]],s,o.b||1);return r.map((v,z)=>cl(mix(v,v*t[z]/255,p),0,255));});}
function sh(c,x,y,sk,an,fn){c.save();c.translate(x,y);c.rotate(an||0);c.transform(1,0,-(sk||0),1,0,0);fn(c);c.restore();}
function TL(fn){var c=C();fn(c);return c;}
// ---- 切れ目の記録（12/29 運営「切れ目が変なところで見えているのがダメ」）：写真を置いた場所（box）を全部覚えておき、描き終わった絵で、写真の切れている辺（位置2.json の cut）が 見えていて・帯や枠の辺の上でもない 所を返す。紙の外へ出た辺は良い
var KR=[];
function edges(p){if(p.ed)return p.ed;var w=Math.round(p.i.naturalWidth/4),h=Math.round(p.i.naturalHeight/4),c=C(w,h);c.drawImage(p.i,0,0,w,h);var d=c.getImageData(0,0,w,h).data,A=(x,y)=>d[(y*w+x)*4+3]>128,x0=w,x1=-1,y0=h,y1=-1;for(var y=0;y<h;y++)for(var x=0;x<w;x++)if(A(x,y)){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
/* 切り抜きの絵は周りに透明な余白がある＝切れ目は絵の端でなく、人の形の一番下（左・右）の行にある */var run=(n,f)=>{var r=[],s=-1;for(var i=0;i<=n;i++){var v=i<n&&f(i);if(v&&s<0)s=i;if(!v&&s>=0){if(i-s>n*.02)r.push([s/n,i/n]);s=-1;}}return r;};return p.ed={b:run(w,x=>A(x,y1-1)),l:run(h,y=>A(x0+1,y)),r:run(h,y=>A(x1-1,y)),fb:(y1+1)/h,fl:x0/w,fr:(x1+1)/w};}
function kireMiru(c){if(c.canvas.width!=W||c.canvas.height!=H)return [];var I=c.getImageData(0,0,W,H).data,px=(x,y)=>{x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=W||y>=H)return null;var i=(y*W+x)*4;return [I[i],I[i+1],I[i+2]];},df=(a,b)=>!a||!b?0:Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]),Math.abs(a[2]-b[2])),seen={},out=[];
KR.forEach(e=>{var p=e[0],r=e[1],k=p.n+[r.x,r.y,r.w].map(Math.round).join();if(seen[k])return;seen[k]=1;var cut=(J[p.n]||{}).cut||{},ed=edges(p);if(window.KRD)console.log('ERR-rec',p.n,JSON.stringify(cut),JSON.stringify(ed),JSON.stringify(r),p.i.naturalWidth,p.i.naturalHeight);
['b','l','r'].forEach(s=>{if(!cut[s])return;ed[s].forEach(u=>{var t0,t1,lim,L,pt;
if(s=='b'){t0=r.x+u[0]*r.w;t1=r.x+u[1]*r.w;lim=W;L=r.y+r.h*ed.fb;if(L>H-4||L<4)return;pt=(t,o)=>px(t,L+o);}
else{t0=r.y+u[0]*r.h;t1=r.y+u[1]*r.h;lim=H;L=s=='l'?r.x+r.w*ed.fl:r.x+r.w*ed.fr;var sg=s=='l'?-1:1;if(L<4||L>W-4)return;pt=(t,o)=>px(L+sg*o,t);}
t0=Math.max(t0,0);t1=Math.min(t1,lim-1);if(t1-t0<40)return;
var edge=(a,b)=>{var n=0,m=0;for(var t=a;t<=b;t+=2){m++;var q=pt(t,-5);if(Math.max(df(q,pt(t,3)),df(q,pt(t,7)))>36)n++;}return m?n/m:0;};
if(window.KRD)console.log('ERR-dbg',p.n,s,Math.round(L),Math.round(t0),Math.round(t1),edge(t0+4,t1-4).toFixed(2),(t0-44>=0?edge(t0-44,t0-10):0).toFixed(2),(t1+44<lim?edge(t1+10,t1+44):0).toFixed(2));if(edge(t0+4,t1-4)<.4)return;   // 上に字や帯がかぶさって、切れ目は見えていない
var a=t0-44>=0?edge(t0-44,t0-10):0,b=t1+44<lim?edge(t1+10,t1+44):0;if(a>.7||b>.7)return;   // 切れ目が帯・枠の辺の上にある＝良い形
out.push({hito:p.n,hen:s,ichi:Math.round(L),kara:Math.round(t0),made:Math.round(t1)});});});});return out;}
// 写真の下が切れている人は、切れ目が y（決めなければ紙の下の外）に来るまで下げる。足まで写っている人は動かさない（12/29 切れ目を背景の中に浮かせない）
function sita(q,y){var b=P.b,L=q.y-b[1]*q.k+b[3]*q.k*edges(P).fb;y=y==null?H+8:y;if(((J[P.n]||{}).cut||{}).b&&L<y)q.y+=y-L;return q;}
