// 採用した案（canvas）を描く枠（2026-12-29 運営「タブレットでデザインしたい」）。
//   kit.js と g*.js は名前（W・H・P・C など）をそのまま広い場所に置くので、アプリとぶつからないように別の枠（iframe）の中で動かす。外へはつながない
//   人は「切り抜いた絵1枚（顔の幅186の2倍の大きさ）＋顔の中心と幅」で受け取る。写真が切れている辺（cut）も受け取り、描いた後に切れ目が浮いた所の数を返す
window.KRD = false;
// 字：その案が使う字だけを、描く前に読む（字は kit/fonts の中。全部で 93MB あるので、先に全部は読まない）。読めなかった字は数えて返す
var FONTS = null, FKIT = null, FDONE = {};
async function kitFonts(id) {
  if (!FONTS) { FONTS = await (await fetch('fonts.json')).json(); var k = await (await fetch('kit.js')).text(); FKIT = Object.keys(FONTS).filter(function (f) { return k.indexOf('"' + f + '"') >= 0 || k.indexOf("'" + f + "'") >= 0; }); }
  var src = String(D2[id].f), need = Object.keys(FONTS).filter(function (f) { return src.indexOf("'" + f + "'") >= 0 || src.indexOf('"' + f + '"') >= 0; }).concat(FKIT), miss = 0;
  await Promise.all(need.map(function (f) { return FDONE[f] || (FDONE[f] = Promise.all(FONTS[f].map(function (w) { return document.fonts.load(w + ' 40px "' + f + '"', 'Aa1侍').then(function (r) { return r.length; }, function () { return 0; }); })).then(function (r) { return r.every(Boolean); })); })).then(function (r) { miss = r.filter(function (x) { return !x; }).length; });
  return miss;
}
window.kitDraw = async function (id, who) {
  if (!D2[id]) throw new Error('案が無い：' + id);
  var miss = await kitFonts(id);
  J = { me: { b: who.b, cut: who.cut } };
  if (!PC.me || PC.me.i !== who.img) PC.me = { n: 'me', i: who.img, b: who.b };
  P = PC.me; seed(id * 31 + 7); KR = [];
  var r = await D2[id].f('me'), k = []; try { k = kireMiru(r); } catch (e) {}
  return { canvas: r.canvas, kire: k.length, miss: miss };
};
