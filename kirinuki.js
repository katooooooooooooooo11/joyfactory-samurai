// 侍の写真：グリーンバックの切り抜き（ブラウザの中だけで動く・外に送らない）
// 使い方：const out = JFKey.cut(imageData, {opts}) → {alpha:Float32Array, rgba:ImageData 相当, info}
// 方法：写真ごとに緑を測る（色の割合の空間で、はっきり緑の画素を k 平均で 1〜3 色にまとめる＝壁・床・影の段）
//       → 各画素が「どれだけ緑の側へ寄っているか」を段階で測る（色味の向き＋暗い所は弱める）
//       → 透け具合は段階のまま（消す・残すの2つに分けない）→ ふちを元の写真に沿わせる（ガイデッドフィルター）
//       → 背景の側の細い暗い線と離れた点を、透け具合の掛け算で弱める（削らない）→ ふちの色を取り出し、映った緑を色だけ戻す。
(function (root) {
  'use strict';
  // ガイデッドフィルター（He ほか 2010）：手がかり I＝元の写真の明るさ・p＝透け具合。窓の中で p≒aI+b と置き、ふちを写真のふちに沿わせる
  function boxMean(src, w, h, r) { // 窓 (2r+1)^2 の平均。横は行ごとの累計、縦は「行の合計」を上下に足し引き（メモリを順に読むので速い）
    var tmp = new Float32Array(w * h), out = new Float32Array(w * h), x, y, s, cx = new Float32Array(w), acc = new Float64Array(w);
    for (x = 0; x < w; x++) cx[x] = 1 / (Math.min(w - 1, x + r) - Math.max(0, x - r) + 1);
    for (y = 0; y < h; y++) { var o = y * w; s = 0; for (x = 0; x < Math.min(r, w); x++) s += src[o + x];
      for (x = 0; x < w; x++) { if (x + r < w) s += src[o + x + r]; if (x - r - 1 >= 0) s -= src[o + x - r - 1]; tmp[o + x] = s * cx[x]; } }
    for (y = 0; y < Math.min(r, h); y++) { var oy = y * w; for (x = 0; x < w; x++) acc[x] += tmp[oy + x]; }
    for (y = 0; y < h; y++) { var ya = y + r, ys = y - r - 1, cy = 1 / (Math.min(h - 1, y + r) - Math.max(0, y - r) + 1), oo = y * w, x2;
      if (ya < h) { var oa = ya * w; for (x2 = 0; x2 < w; x2++) acc[x2] += tmp[oa + x2]; }
      if (ys >= 0) { var os = ys * w; for (x2 = 0; x2 < w; x2++) acc[x2] -= tmp[os + x2]; }
      for (x2 = 0; x2 < w; x2++) out[oo + x2] = acc[x2] * cy; }
    return out;
  }
  function* guided(d, p, w, h, r, eps) { // （窓の平均の間で yield ['gf', 進み]：画面に返す区切り）
    var n = w * h, I = new Float32Array(n), Ip = new Float32Array(n), II = new Float32Array(n), i;
    for (i = 0; i < n; i++) { var v = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) / 255; I[i] = v; Ip[i] = v * p[i]; II[i] = v * v; }
    var mI = boxMean(I, w, h, r); yield ['gf', 0.15]; var mp = boxMean(p, w, h, r); yield ['gf', 0.3]; var mIp = boxMean(Ip, w, h, r); yield ['gf', 0.45]; var mII = boxMean(II, w, h, r); yield ['gf', 0.6];
    for (i = 0; i < n; i++) { var va = mII[i] - mI[i] * mI[i], a = (mIp[i] - mI[i] * mp[i]) / (va + eps); Ip[i] = a; II[i] = mp[i] - a * mI[i]; }
    yield ['gf', 0.7]; var ma = boxMean(Ip, w, h, r); yield ['gf', 0.85]; var mb = boxMean(II, w, h, r), q = new Float32Array(n);
    for (i = 0; i < n; i++) { if (mp[i] <= 0.001 || mp[i] >= 0.999) { q[i] = p[i]; continue; } // 窓の中が全部同じ（はっきり背景・はっきり人）は触らない
      var v2 = ma[i] * I[i] + mb[i]; q[i] = v2 < 0 ? 0 : v2 > 1 ? 1 : v2; }
    return q;
  }
  // 透け具合が 0.05 を超える所の外枠（＋ゆとり）だけで回す。外はほぼ背景（0.05 以下の薄い所）なので触らない
  function* guidedBox(d, p, w, h, r, eps) {
    var x0 = w, x1 = -1, y0 = h, y1 = -1, x, y, i;
    for (y = 0; y < h; y++) { var o = y * w; for (x = 0; x < w; x++) if (p[o + x] > 0.05) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    if (x1 < 0) return p;
    var m = 2 * r + 2; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(w - 1, x1 + m); y1 = Math.min(h - 1, y1 + m);
    if (x0 === 0 && y0 === 0 && x1 === w - 1 && y1 === h - 1) return yield* guided(d, p, w, h, r, eps);
    var cw = x1 - x0 + 1, ch = y1 - y0 + 1, cd = new Uint8ClampedArray(cw * ch * 4), cp = new Float32Array(cw * ch);
    for (y = 0; y < ch; y++) { var si = (y + y0) * w + x0; cd.set(d.subarray(si * 4, (si + cw) * 4), y * cw * 4); cp.set(p.subarray(si, si + cw), y * cw); }
    var q = yield* guided(cd, cp, cw, ch, r, eps), out = new Float32Array(p);
    for (y = 0; y < ch; y++) out.set(q.subarray(y * cw, (y + 1) * cw), (y + y0) * w + x0);
    return out;
  }
  function sstep(x, a, b) { var t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }

  // 1) 緑を測る：はっきり緑の画素を集め、色の割合 (r,b)（g = 1-r-b）で k 平均
  function measureKeys(d, n, K) {
    var step = Math.max(1, Math.floor(n / 60000)), sr = [], sb = [], ss = [];
    for (var i = 0; i < n; i += step) {
      var R = d[i * 4], G = d[i * 4 + 1], B = d[i * 4 + 2], S = R + G + B;
      if (S < 60) continue;
      var r = R / S, g = G / S, b = B / S;
      if (g - Math.max(r, b) > 0.10) { sr.push(r); sb.push(b); ss.push(S); }
    }
    var m = sr.length; if (m < 50) return [];
    // 初めの中心：r の小さい順に並べて K 等分（壁の青み〜床の黄み）
    var idx = []; for (var j = 0; j < m; j++) idx.push(j);
    idx.sort(function (a, b) { return (sr[a] - sb[a]) - (sr[b] - sb[b]); });
    var cen = [];
    for (var k = 0; k < K; k++) { var q = idx[Math.floor((k + 0.5) * m / K)]; cen.push([sr[q], sb[q]]); }
    var lab = new Int8Array(m);
    for (var it = 0; it < 12; it++) {
      var acc = cen.map(function () { return [0, 0, 0, 0]; });
      for (j = 0; j < m; j++) {
        var best = 0, bd = 1e9;
        for (k = 0; k < K; k++) { var dr = sr[j] - cen[k][0], db = sb[j] - cen[k][1], dd = dr * dr + db * db; if (dd < bd) { bd = dd; best = k; } }
        lab[j] = best; acc[best][0] += sr[j]; acc[best][1] += sb[j]; acc[best][2] += ss[j]; acc[best][3]++;
      }
      for (k = 0; k < K; k++) if (acc[k][3]) { cen[k][0] = acc[k][0] / acc[k][3]; cen[k][1] = acc[k][1] / acc[k][3]; cen[k][2] = acc[k][2] / acc[k][3]; cen[k][3] = acc[k][3] / m; }
    }
    // 明るさの中ほど（中央値）も持つ
    var keys = [];
    for (k = 0; k < K; k++) {
      if (!cen[k][3] || cen[k][3] < 0.03) continue;
      var br = []; for (j = 0; j < m; j++) if (lab[j] === k) br.push(ss[j]);
      br.sort(function (a, b) { return a - b; });
      var r0 = cen[k][0], b0 = cen[k][1], g0 = 1 - r0 - b0;
      keys.push({ r: r0, b: b0, g: g0, dr: r0 - 1 / 3, db: b0 - 1 / 3, S: br[Math.floor(br.length / 2)], share: cen[k][3] });
    }
    return keys;
  }

  // 2) 各画素の「緑らしさ」（0＝人・1＝背景）
  function greenness(R, G, B, keys, o) {
    var S = R + G + B; if (S < 1) return 0;
    var dr = R / S - 1 / 3, db = B / S - 1 / 3, best = 0;
    for (var k = 0; k < keys.length; k++) {
      var key = keys[k], kk = key.dr * key.dr + key.db * key.db;
      var along = (dr * key.dr + db * key.db) / kk;
      if (along <= 0) continue;
      var pr = dr - along * key.dr, pb = db - along * key.db;
      var perp = Math.sqrt((pr * pr + pb * pb) / kk);
      var v = Math.min(along, 1.3) * (1 - sstep(perp, o.perp0, o.perp1));
      // 暗い所は色の割合があてにならない（黒い袴に緑が映る）→ 背景の明るさに比べて暗いほど弱める
      v *= sstep(S / key.S, o.dark0, o.dark1);
      if (v > best) best = v;
    }
    return best;
  }

  // 背景だけの絵（人の後ろの壁・床の色）を、確かに背景の所から粗い網で作る（場所ごとの緑と明るさ）
  function makePlate(d, w, h, sure, cell) {
    var gw = Math.ceil(w / cell), gh = Math.ceil(h / cell), N = gw * gh;
    var sr = new Float32Array(N), sg = new Float32Array(N), sb = new Float32Array(N), c = new Float32Array(N), x, y, i;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) { i = y * w + x; if (!sure[i]) continue; var g = ((y / cell) | 0) * gw + ((x / cell) | 0); sr[g] += d[i * 4]; sg[g] += d[i * 4 + 1]; sb[g] += d[i * 4 + 2]; c[g]++; }
    for (i = 0; i < N; i++) if (c[i] >= cell * cell * 0.25) { sr[i] /= c[i]; sg[i] /= c[i]; sb[i] /= c[i]; c[i] = 1; } else c[i] = 0;
    // 空いた網を、近くの埋まった網の平均で少しずつ埋める（人の後ろ）
    for (var pass = 0; pass < gw + gh; pass++) {
      var any = 0, nr = new Float32Array(sr), ng = new Float32Array(sg), nb = new Float32Array(sb), nc = new Float32Array(c);
      for (y = 0; y < gh; y++) for (x = 0; x < gw; x++) { i = y * gw + x; if (c[i]) continue; any = 1; var t = 0, ar = 0, ag = 0, ab = 0;
        for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) { var xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= gw || yy >= gh) continue; var j = yy * gw + xx; if (c[j]) { t++; ar += sr[j]; ag += sg[j]; ab += sb[j]; } }
        if (t) { nr[i] = ar / t; ng[i] = ag / t; nb[i] = ab / t; nc[i] = 1; } }
      sr = nr; sg = ng; sb = nb; c = nc; if (!any) break;
    }
    return { gw: gw, gh: gh, cell: cell, r: sr, g: sg, b: sb, ok: c };
  }
  function plateAt(P, x, y) { // なめらかに読む
    var fx = Math.min(Math.max(x / P.cell - 0.5, 0), P.gw - 1), fy = Math.min(Math.max(y / P.cell - 0.5, 0), P.gh - 1);
    var x0 = fx | 0, y0 = fy | 0, x1 = Math.min(x0 + 1, P.gw - 1), y1 = Math.min(y0 + 1, P.gh - 1), tx = fx - x0, ty = fy - y0;
    function L(a) { var A = a[y0 * P.gw + x0], B = a[y0 * P.gw + x1], C = a[y1 * P.gw + x0], D = a[y1 * P.gw + x1]; return (A * (1 - tx) + B * tx) * (1 - ty) + (C * (1 - tx) + D * tx) * ty; }
    return [L(P.r), L(P.g), L(P.b)];
  }
  // その場の背景と比べた緑らしさ：色味が背景の向きへ寄っている量 × 明るさが背景に近いか
  var TMP = {}, KEYS = [];
  function greennessLocal(R, G, B, bg, o) {
    var S = R + G + B, Sb = bg[0] + bg[1] + bg[2]; TMP.cb = 0; TMP.ratio = 1; TMP.Sb = Sb; if (S < 1 || Sb < 1) return 0;
    var kr = bg[0] / Sb - 1 / 3, kb = bg[2] / Sb - 1 / 3, kk = kr * kr + kb * kb; TMP.ratio = S / Sb; if (kk < 1e-5) return 0;
    var dr = R / S - 1 / 3, db = B / S - 1 / 3, along = Math.max(0, (dr * kr + db * kb) / kk);
    var pr = dr - along * kr, pb = db - along * kb, perp = Math.sqrt((pr * pr + pb * pb) / kk);
    var ratio = S / Sb, cb = Math.min(along, 1.3) * (1 - sstep(perp, o.perp0, o.perp1));
    // 色味は「その場の背景」と「写真全体で測った緑（壁・床・影）」の近い方で見る（壁と床の境で場所の色が混ざるため）
    for (var k = 0; k < KEYS.length; k++) {
      var key = KEYS[k], kq = key.dr * key.dr + key.db * key.db, al = (dr * key.dr + db * key.db) / kq;
      if (al <= 0) continue;
      var qr = dr - al * key.dr, qb = db - al * key.db, pp = Math.sqrt((qr * qr + qb * qb) / kq);
      var c2 = Math.min(al, 1.3) * (1 - sstep(pp, o.perp0, o.perp1)); if (c2 > cb) cb = c2;
    }
    TMP.cb = cb; TMP.ratio = ratio; TMP.Sb = Sb;
    // 背景より明るい所は人（白い服）。ただし色が背景とほぼ同じなら、明るい床・光の当たった壁なので背景のまま
    return cb * sstep(ratio, o.rLo0, o.rLo1) * (1 - sstep(ratio, o.rHi0, o.rHi1) * (1 - sstep(cb, o.hiCb0, o.hiCb1)));
  }

  function plDist(P, x, y, R, G, B) { var c = plateAt(P, x, y), a = R - c[0], b = G - c[1], e = B - c[2]; return Math.sqrt(a * a + b * b + e * e); } // その場の背景の色との差（RGB）
  // 塊に番号を付ける（4 方向）
  // 背景の色の一覧（12/15 夜）：写真の端の帯のうち、今は背景で、人から 20 画素より離れた所の色を Lab にして palK 色にまとめる（壁・床・影・カーテン）。
  // 人の色が背景と「十分に違う」かを、その場の板（plate）ではなく写真の背景全体の色で決めるために使う
  var LIN = (function () { var t = new Float32Array(256); for (var v = 0; v < 256; v++) { var c = v / 255; t[v] = c > 0.04045 ? Math.pow((c + 0.055) / 1.055, 2.4) : c / 12.92; } return t; })();
  function labOf(R, G, B, out) { var r = LIN[R], g = LIN[G], b = LIN[B];
    var X = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, Y = 0.2126 * r + 0.7152 * g + 0.0722 * b, Z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
    X = X > 0.008856 ? Math.cbrt(X) : 7.787 * X + 16 / 116; Y = Y > 0.008856 ? Math.cbrt(Y) : 7.787 * Y + 16 / 116; Z = Z > 0.008856 ? Math.cbrt(Z) : 7.787 * Z + 16 / 116;
    out[0] = 116 * Y - 16; out[1] = 500 * (X - Y); out[2] = 200 * (Y - Z); return out; }
  function bgPalette(d, w, h, alpha, K) { var n = w * h, b = Math.max(4, Math.round(Math.min(w, h) * 0.04)), i, x, y;
    var pm = new Uint8Array(n); for (i = 0; i < n; i++) pm[i] = alpha[i] > 0.5 ? 1 : 0; var nearP = dilate(pm, w, h, Math.max(2, Math.round(20 * Math.min(w, h) / 1200)));
    var idx = [], all = [];
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) { if (!(y < b || y >= h - b || x < b || x >= w - b)) { if (x === b && y >= b && y < h - b) x = w - b - 1; continue; } i = y * w + x; all.push(i); if (!nearP[i] && alpha[i] <= 0.5) idx.push(i); }
    if (idx.length < 2000) idx = all; var st = Math.max(1, Math.floor(idx.length / 6000)), L = [], t = [0, 0, 0];
    for (var j = 0; j < idx.length; j += st) { i = idx[j]; labOf(d[i * 4], d[i * 4 + 1], d[i * 4 + 2], t); L.push(t[0], t[1], t[2]); }
    var m = L.length / 3, C = new Float32Array(K * 3), sd = 12345;
    for (var k = 0; k < K; k++) { sd = (sd * 1103515245 + 12345) % 2147483648; var q = sd % m; C[k * 3] = L[q * 3]; C[k * 3 + 1] = L[q * 3 + 1]; C[k * 3 + 2] = L[q * 3 + 2]; }
    var lab = new Int32Array(m);
    for (var it = 0; it < 10; it++) { var S = new Float64Array(K * 4);
      for (var p = 0; p < m; p++) { var bk = 0, bd = 1e18; for (k = 0; k < K; k++) { var a1 = L[p * 3] - C[k * 3], a2 = L[p * 3 + 1] - C[k * 3 + 1], a3 = L[p * 3 + 2] - C[k * 3 + 2], dd = a1 * a1 + a2 * a2 + a3 * a3; if (dd < bd) { bd = dd; bk = k; } }
        lab[p] = bk; S[bk * 4] += L[p * 3]; S[bk * 4 + 1] += L[p * 3 + 1]; S[bk * 4 + 2] += L[p * 3 + 2]; S[bk * 4 + 3]++; }
      for (k = 0; k < K; k++) if (S[k * 4 + 3]) { C[k * 3] = S[k * 4] / S[k * 4 + 3]; C[k * 3 + 1] = S[k * 4 + 1] / S[k * 4 + 3]; C[k * 3 + 2] = S[k * 4 + 2] / S[k * 4 + 3]; } }
    var tt = [0, 0, 0];
    return function (i) { labOf(d[i * 4], d[i * 4 + 1], d[i * 4 + 2], tt); var bd = 1e18; for (var k = 0; k < K; k++) { var a1 = tt[0] - C[k * 3], a2 = tt[1] - C[k * 3 + 1], a3 = tt[2] - C[k * 3 + 2], dd = a1 * a1 + a2 * a2 + a3 * a3; if (dd < bd) bd = dd; } return Math.sqrt(bd); }; }
  function label(mask, w, h) {
    var lab = new Int32Array(w * h), sizes = [0], stack = new Int32Array(w * h), cur = 0;
    for (var p = 0; p < w * h; p++) {
      if (!mask[p] || lab[p]) continue;
      cur++; var sp = 0, cnt = 0; stack[sp++] = p; lab[p] = cur;
      while (sp) {
        var q = stack[--sp], x = q % w, y = (q - x) / w; cnt++;
        if (x > 0 && mask[q - 1] && !lab[q - 1]) { lab[q - 1] = cur; stack[sp++] = q - 1; }
        if (x < w - 1 && mask[q + 1] && !lab[q + 1]) { lab[q + 1] = cur; stack[sp++] = q + 1; }
        if (y > 0 && mask[q - w] && !lab[q - w]) { lab[q - w] = cur; stack[sp++] = q - w; }
        if (y < h - 1 && mask[q + w] && !lab[q + w]) { lab[q + w] = cur; stack[sp++] = q + w; }
      }
      sizes.push(cnt);
    }
    return { lab: lab, sizes: sizes };
  }

  function dilate(mask, w, h, r) { // 四角で広げる（行と列に分けて）
    var tmp = new Uint8Array(w * h), out = new Uint8Array(w * h), x, y, i;
    for (y = 0; y < h; y++) { var run = -1e9; for (x = 0; x < w; x++) { if (mask[y * w + x]) run = x; tmp[y * w + x] = x - run <= r ? 1 : 0; } run = 1e9; for (x = w - 1; x >= 0; x--) { if (mask[y * w + x]) run = x; if (run - x <= r) tmp[y * w + x] = 1; } }
    for (x = 0; x < w; x++) { var rr = -1e9; for (y = 0; y < h; y++) { if (tmp[y * w + x]) rr = y; out[y * w + x] = y - rr <= r ? 1 : 0; } rr = 1e9; for (y = h - 1; y >= 0; y--) { if (tmp[y * w + x]) rr = y; if (rr - y <= r) out[y * w + x] = 1; } }
    return out;
  }

  // ── GPU（WebGL）で一回目と二回目を回す ─────────────────────────────
  // 画素ごとに独立した計算（緑らしさ・その場の背景と比べる）だけを GPU に任せ、続きの処理は JS のまま。
  // 値は 16 ビット（2 バイト）に詰めて読み戻す（WebGL1 でも動くように、浮動小数の書き出しは使わない）。
  // WebGL が無い・作れない・精度が足りない・写真が大きすぎる時は null を返し、呼ぶ側が JS で回す（理由は glInit.err）。
  var GL = null;
  var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FS_COMMON = 'precision highp float;uniform sampler2D img;uniform vec2 sz;' +
    'float ss(float x,float a,float b){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}' +
    'vec3 px(){return floor(texture2D(img,gl_FragCoord.xy/sz).rgb*255.+.5);}' +
    'vec2 pk(float v){float e=floor(clamp(v,0.,1.)*65535.+.5);float hi=floor(e/256.);return vec2(hi,e-hi*256.)/255.;}' +
    'uniform vec4 ky[3];uniform float kS[3];uniform int nk;uniform float perp0,perp1;';
  // 一回目：写真全体の緑（壁・床・影の段）で「確かに背景」か（JS の greenness と同じ式）
  var FS1 = FS_COMMON + 'uniform float dark0,dark1,sureT;' +
    'void main(){vec3 c=px();float S=c.r+c.g+c.b;float best=0.;if(S>=1.){float dr=c.r/S-1./3.,db=c.b/S-1./3.;' +
    'for(int k=0;k<3;k++){if(k>=nk)break;vec2 kd=ky[k].xy;float kk=dot(kd,kd);float al=(dr*kd.x+db*kd.y)/kk;if(al<=0.)continue;' +
    'vec2 pp=vec2(dr,db)-al*kd;float perp=sqrt(dot(pp,pp)/kk);float v=min(al,1.3)*(1.-ss(perp,perp0,perp1));v*=ss(S/kS[k],dark0,dark1);best=max(best,v);}}' +
    'gl_FragColor=vec4(best>sureT?1.:0.,0.,0.,1.);}';
  // 二回目：その場の背景（粗い網の絵をなめらかに読む）と比べる（JS の plateAt＋greennessLocal と同じ式）。mode 0＝緑らしさと色味、1＝明るさの比
  var FS2 = FS_COMMON + 'uniform sampler2D plH,plL;uniform vec2 pg;uniform float cell,rLo0,rLo1,rHi0,rHi1,hiCb0,hiCb1;uniform int mode;' +
    'vec3 pl(vec2 g){vec2 t=(g+.5)/pg;return (floor(texture2D(plH,t).rgb*255.+.5)*256.+floor(texture2D(plL,t).rgb*255.+.5))/256.;}' +
    'void main(){vec3 c=px();vec2 xy=floor(gl_FragCoord.xy);' +
    'vec2 f=clamp(xy/cell-.5,vec2(0.),pg-1.);vec2 f0=floor(f);vec2 f1=min(f0+1.,pg-1.);vec2 t=f-f0;' +
    'vec3 bg=(pl(f0)*(1.-t.x)+pl(vec2(f1.x,f0.y))*t.x)*(1.-t.y)+(pl(vec2(f0.x,f1.y))*(1.-t.x)+pl(f1)*t.x)*t.y;' +
    'float S=c.r+c.g+c.b,Sb=bg.r+bg.g+bg.b;float cb=0.,ratio=1.,v=0.;' +
    'if(S>=1.&&Sb>=1.){float kr=bg.r/Sb-1./3.,kb=bg.b/Sb-1./3.,kk=kr*kr+kb*kb;ratio=S/Sb;if(kk>=1e-5){' +
    'float dr=c.r/S-1./3.,db=c.b/S-1./3.,al=max(0.,(dr*kr+db*kb)/kk);vec2 pp=vec2(dr,db)-al*vec2(kr,kb);float perp=sqrt(dot(pp,pp)/kk);' +
    'cb=min(al,1.3)*(1.-ss(perp,perp0,perp1));' +
    'for(int k=0;k<3;k++){if(k>=nk)break;vec2 kd=ky[k].xy;float kq=dot(kd,kd);float a2=(dr*kd.x+db*kd.y)/kq;if(a2<=0.)continue;' +
    'vec2 q=vec2(dr,db)-a2*kd;float p2=sqrt(dot(q,q)/kq);cb=max(cb,min(a2,1.3)*(1.-ss(p2,perp0,perp1)));}' +
    'v=cb*ss(ratio,rLo0,rLo1)*(1.-ss(ratio,rHi0,rHi1)*(1.-ss(cb,hiCb0,hiCb1)));}}' +
    'if(mode==0)gl_FragColor=vec4(pk(v/2.),pk(cb/2.));else gl_FragColor=vec4(pk(ratio/8.),0.,0.);}';
  function glInit() {
    // ほかの GPU の仕事（AI など）で WebGL が失われていたら、作り直す
    if (GL && GL.gl.isContextLost()) GL = null;
    if (GL !== null) return GL;
    GL = false;
    try {
      if (typeof document === 'undefined') throw new Error('画面が無い所で動いている（WebGL を作れない）');
      var cv = document.createElement('canvas'), gl = cv.getContext('webgl', { antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
      if (!gl) throw new Error('この端末のブラウザで WebGL が使えない');
      var hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
      if (!hp || hp.precision < 23) throw new Error('GPU の小数の細かさが足りない（' + (hp ? hp.precision : 0) + ' ビット）');
      var prog = function (fs) { var pr = gl.createProgram(); [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]].forEach(function (a) { var sh = gl.createShader(a[0]); gl.shaderSource(sh, a[1]); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error('GPU の式を作れない：' + gl.getShaderInfoLog(sh)); gl.attachShader(pr, sh); }); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('GPU の式をつなげない：' + gl.getProgramInfoLog(pr)); return pr; };
      var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      var dbg = gl.getExtension('WEBGL_debug_renderer_info');
      GL = { gl: gl, cv: cv, p1: prog(FS1), p2: prog(FS2), max: gl.getParameter(gl.MAX_TEXTURE_SIZE), renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) };
    } catch (e) { GL = false; glInit.err = String(e && e.message || e); }
    return GL;
  }
  function tex(gl, unit, w, h, data) { var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (p) { gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST); });
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (p) { gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE); }); return t; }
  function draw(G, pr, w, h, setU) { var gl = G.gl; gl.useProgram(pr); var loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    setU(function (nm) { return gl.getUniformLocation(pr, nm); }); gl.viewport(0, 0, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3);
    var out = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, out);
    var er = gl.getError(); if (er) throw new Error('GPU の描き出しで失敗（' + er + '）'); return out; }
  function common(gl, U, w, h, keys, o) {
    gl.uniform1i(U('img'), 0); gl.uniform2f(U('sz'), w, h); gl.uniform1i(U('nk'), Math.min(3, keys.length));
    var kv = new Float32Array(12), ks = new Float32Array(3); for (var k = 0; k < Math.min(3, keys.length); k++) { kv[k * 4] = keys[k].dr; kv[k * 4 + 1] = keys[k].db; ks[k] = keys[k].S; }
    gl.uniform4fv(U('ky'), kv); gl.uniform1fv(U('kS'), ks); gl.uniform1f(U('perp0'), o.perp0); gl.uniform1f(U('perp1'), o.perp1); }
  // 一回目：sure を返す。second(plate) で二回目を回し v・cb・ratio を返す
  function gpuStart(d, w, h, keys, o) {
    var G = glInit(); if (!G) return null;
    if (w > G.max || h > G.max) { glInit.err = '写真が GPU の上限（' + G.max + ' 画素）より大きい'; return null; }
    var gl = G.gl; G.cv.width = w; G.cv.height = h;
    var it = tex(gl, 0, w, h, new Uint8Array(d.buffer, d.byteOffset, w * h * 4));
    var o1 = draw(G, G.p1, w, h, function (U) { common(gl, U, w, h, keys, o); gl.uniform1f(U('dark0'), o.dark0); gl.uniform1f(U('dark1'), o.dark1); gl.uniform1f(U('sureT'), o.sure); });
    var n = w * h, sure = new Uint8Array(n); for (var i = 0; i < n; i++) sure[i] = o1[i * 4] > 127 ? 1 : 0;
    return { sure: sure, second: function (P) {
      var NP = P.gw * P.gh, hi = new Uint8Array(NP * 4), lo = new Uint8Array(NP * 4), arr = [P.r, P.g, P.b];
      for (var j = 0; j < NP; j++) for (var c = 0; c < 3; c++) { var e = Math.round(Math.min(255.99, Math.max(0, arr[c][j])) * 256); hi[j * 4 + c] = e >> 8; lo[j * 4 + c] = e & 255; }
      var th = tex(gl, 1, P.gw, P.gh, hi), tl = tex(gl, 2, P.gw, P.gh, lo); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, it);
      var set = function (mode) { return function (U) { common(gl, U, w, h, keys, o); gl.uniform1i(U('plH'), 1); gl.uniform1i(U('plL'), 2); gl.uniform2f(U('pg'), P.gw, P.gh); gl.uniform1f(U('cell'), P.cell);
        ['rLo0', 'rLo1', 'rHi0', 'rHi1', 'hiCb0', 'hiCb1'].forEach(function (k) { gl.uniform1f(U(k), o[k]); }); gl.uniform1i(U('mode'), mode); }; };
      var A = draw(G, G.p2, w, h, set(0)), B = draw(G, G.p2, w, h, set(1));
      gl.deleteTexture(it); gl.deleteTexture(th); gl.deleteTexture(tl);
      var v = new Float32Array(n), cb = new Float32Array(n), rt = new Float32Array(n);
      for (var i2 = 0; i2 < n; i2++) { var q = i2 * 4; v[i2] = ((A[q] * 256 + A[q + 1]) / 65535) * 2; cb[i2] = ((A[q + 2] * 256 + A[q + 3]) / 65535) * 2; rt[i2] = ((B[q] * 256 + B[q + 1]) / 65535) * 8; }
      return { v: v, cb: cb, rt: rt };
    } };
  }

  var DEF = { gpu: 1, K: 3, lo: 0.30, hi: 0.70, perp0: 0.30, perp1: 0.60, dark0: 0.22, dark1: 0.50, keepFrac: 0.004, nearPx: 20, nearG: 0.12, sure: 0.85, cell: 24, rLo0: 0.55, rLo1: 0.85, rHi0: 1.35, rHi1: 1.7, hiCb0: 0.8, hiCb1: 0.95, seam: 1, seamMax: 0.01, seamAspect: 2.2, seamThick: 0.012, weakMin: 0.35, lineOn: 1, lineK0: 6, lineK1: 10, line0: 0.72, line1: 0.86, sL: 1, lnK0: 3, lnK1: 5, lnC: 0.85, lnLen: 0.06, lnThick: 5, lnAng: 60, lnLen2: 0.025, lnAng2: 35, sF: 0, sR: 0, sC: 1, foldR: 5, foldCb0: 0.15, foldCb1: 0.5, foldDark0: 0.8, foldDark1: 0.92, runH: 9, runV: 6, spurR: 2, spurMax: 0, spurTouch: 0.8, fringe: 4, farFrac: 0.06, bladeLen: 0.04, gfR: 2, gfEps: 0.0008, castMax: 24, fgR: 4, fg0: 0.3, fg1: 0.75, solid: 4, spill0: 0.04, spill1: 0.30, gray0: 0.55, gray1: 0.95, aiTh: 0.5, aiR: 12, aiGreen: 40, agOn: 1, agNear: 8, agCb: 0.8, agDist: 35, agDeep: 30, agDeepP: 0.9, agMin: 0.002, agSmallD: 40, agKeep: 1, kpOn: 1, kpP: 0.3, kpD: 60, kpG: 25, fgR0: 1, fgGR: 8, flAB: 20, palOn: 1, palDE: 25, palP: 0.2, palK: 16, zOn: 1, zP: 0.05, zH: 0.2, aiSkinK: 0.15, aiRSkin: 3, aiCol: 1, aiColR: 30, aiColR2: 90, aiCleanG: 4, aiSkinDeep: 0.7, aiSkinCls: 0.3, aiCastG: 3, faceAll: 1, faSm: 4, faS0: 0.35, faS1: 0.6, faCast: 6, faCastW: 12, faRG: 0.87, faEyeR: 15, faEye0: 0.6, faEye1: 0.8, faEyeD: 7, faFace: 12, faJaw: 40, faJaw0: 0.02, faJaw1: 0.15, faJawN: 25, faJawD0: 0.01, faJawD1: 0.03, aiWarm: 2, bgOn: 1, fwOn: 1, fwGR: 25, fwMax: 14, fwSize: 0.015, fwSd: 10, fwAB: 10, bgP: 0.15, bgFar: 40, bgW: 8, bgFloorG: 25, bgFloorR: 15, bgBright: 150, bgP2: 0.3, bgNear: 3, bgTopG: 30, bgLowY: 0.7, bgLowG: 50, rimY: 0.5, rimP: 0.5, rimBand: 6, jgOn: 1, jgR: 3, bdOn: 1, bdTh: 0.12, bdMin: 80, bdEd: 0.4, bdEdB: 0.7, bdSt: 0.024, bdCon: 0.17, bdTipCos: 0.9, bdEdgeVy: 0.5, bdFill: 0.8, fdOn: 1, fdMin: 50, fdY: 0.4, fdSt: 0.03, fdCon: 0.06, fdDark: 0.85, fbOn: 1, sbOn: 1, sbT: 0.10, sbT2: 0.05, sbThick: 6, sbMin: 100, sbFill: 0.85, sbTurn: 25, sbAfter: 0.15, sbSharp: 4, sbAI: 1, sbAIMin: 300, sbFit: 1, sfOn: 1, sfP: 0.1, sfY: 0.5, sfMin: 200, sfGreen: 0.2, sfThick: 6.5, sfGreenQ: 0.8, fbGrayOn: 0, fbY: 0.7, fbFar: 12, fbP: 0.1, fbBright: 100, fbGray: 40, fbFloat: 0.05, fbP3: 0.5, fbDarkQ: 0.1, fbGreen: 35, fbGreenTol: 5, ftOn: 1, ftH: 0.3, ftG: 10, ftL1: 1.08, ftC: 0.07, ftCd: 0.08, ftP0: 0.35, ftP1: 0.6, ftPeel: 10, ftR: 30, ftL0: 0.42, ftCp: 0.06, ftLo: 0.6, ftMinCol: 0.03, ftTouch: 0.3, ftGR: 0.55, ezOn: 1, ezR: 5, ezD: 45, ezBg: 15, ez0: 0.15, ez1: 0.85, ezDot: 40, ezIt: 3, ezSm: 1 };

  // 切り抜きの本体。段の区切りと、重い行の回り（32 行ごと）で yield ['段の名前', その段の中の進み 0〜1] を返す。
  // cut（すぐ最後まで回す）と cutAsync（区切りで画面に返し、進み具合を知らせる）が同じ本体を使うので、結果は同じ
  function* cutGen(img, opts) {
    var o = {}; for (var k in DEF) o[k] = DEF[k]; if (opts) for (k in opts) o[k] = opts[k];
    // 画素で決めた値（網の目・近さ・続きの長さ・内側の厚み）は、長い辺 1600 を基準に写真の大きさに合わせて伸ばす
    var kS = Math.max(img.width, img.height) / 1600;
    if (kS > 1.05) ['cell', 'nearPx', 'foldR', 'runH', 'runV', 'spurR', 'fringe', 'gfR', 'solid'].forEach(function (p) { if (!opts || opts[p] == null) o[p] = Math.round(DEF[p] * kS); });
    var w = img.width, h = img.height, d = img.data, n = w * h, t0 = Date.now();
    yield ['km', 0];
    var keys = measureKeys(d, n, o.K); KEYS = keys;
    yield ['p', 0];
    var gr = new Float32Array(n), alpha = new Float32Array(n), mask = new Uint8Array(n), i, x, y;
    // 一回目：写真全体で測った緑（壁・床・影の段）で、確かに背景の所を決める
    var cbA = new Float32Array(n), rtA = new Float32Array(n), sure = new Uint8Array(n), wd = new Float32Array(n);
    var GP = null, gpuErr = '';
    if (o.gpu && keys.length) { try { GP = gpuStart(d, w, h, keys, o); if (!GP) gpuErr = glInit.err || ''; } catch (e) { GP = null; gpuErr = String(e && e.message || e); } }
    else if (!keys.length) gpuErr = '緑が見つからない';
    if (GP) sure = GP.sure; else for (i = 0; i < n; i++) sure[i] = greenness(d[i * 4], d[i * 4 + 1], d[i * 4 + 2], keys, o) > o.sure ? 1 : 0;
    var plate = makePlate(d, w, h, sure, o.cell), G2 = null;
    if (GP) { try { G2 = GP.second(plate); } catch (e) { G2 = null; gpuErr = String(e && e.message || e); } }
    // 二回目：その場の背景の色と明るさと比べる（GPU が使えた時は GPU の結果を使う）
    if (G2) { gr = G2.v; cbA = G2.cb; rtA = G2.rt; }
    else for (y = 0; y < h; y++) for (x = (y & 31) ? 0 : (yield ['pj', y / h], 0); x < w; x++) { // （x の始めで 32 行ごとに yield：画面に返す区切り）
      i = y * w + x;
      var v = greennessLocal(d[i * 4], d[i * 4 + 1], d[i * 4 + 2], plateAt(plate, x, y), o);
      gr[i] = v; cbA[i] = TMP.cb; rtA[i] = TMP.ratio;
    }
    yield ['al', 0];
    for (i = 0; i < n; i++) {
      alpha[i] = 1 - sstep(gr[i], o.lo, o.hi);
      // 色は背景と同じ（緑の映った暗い刃・折り目の影・暗い継ぎ目）で、不透明なのは暗いからだけの所。とても暗い所（黒い袴）は入れない
      wd[i] = sstep(cbA[i], o.lo, o.hi) * sstep(rtA[i], o.weakMin - 0.05, o.weakMin + 0.05);
    }
    // 2b) 縦に細い暗い物（緑を映した暗い刃）：左右少し離れた所より暗ければ人とみる。
    //     色も明るさも背景の影と同じでも、刃は細いので左右が明るい。影・折り目（横の線）は左右も同じ暗さなので上がらない
    yield ['ln', 0];
    if (o.lineOn) {
      var ks = [Math.round(o.lineK0 * kS), Math.round(o.lineK1 * kS)];
      for (y = 0; y < h; y++) for (x = (y & 31) ? 0 : (yield ['ln', y / h], 0); x < w; x++) {
        i = y * w + x; if (alpha[i] > 0.98 || wd[i] < 0.02) continue;
        var S0 = d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2], best = 0;
        for (var kk = 0; kk < 2; kk++) { var k3 = ks[kk]; if (x - k3 < 0 || x + k3 >= w) continue;
          var l = i - k3, r = i + k3, Sl = d[l * 4] + d[l * 4 + 1] + d[l * 4 + 2], Sr = d[r * 4] + d[r * 4 + 1] + d[r * 4 + 2], ref = Math.min(Sl, Sr);
          if (ref < 1) continue; var al = 1 - sstep(S0 / ref, o.line0, o.line1); if (al > best) best = al; }
        if (best > alpha[i]) alpha[i] = best;
      }
    }
    yield ['gf', 0];
    // 3) ふちを元の写真に沿わせる（ガイデッドフィルター：明るさを手がかりに、透け具合のガタつきをならす）
    if (o.gfR) alpha = yield* guidedBox(d, alpha, w, h, o.gfR, o.gfEps);
    var a0 = new Float32Array(alpha), seamOff = 0;
    yield ['sl', 0];
    // 4) 背景の側の細い暗い線（天井の折り目・布の継ぎ目）：上と下のどちらにも近くに背景がある「色は背景・暗いだけ」の所は背景に戻す
    //    刃は縦に長いので、刃の上下は刃（＝消えない）。刃の先は上だけが背景なので消えない
    if (o.seam) {
      // 4a) 背景の折り目・継ぎ目は「長くまっすぐな暗い線」。上下は背景で、線の向きに長く続く。
      //     元の写真で「上下より暗い・背景の色の側」の画素を集め、塊ごとに長さと太さ（主成分）を測って、長くまっすぐで細い物だけ弱める。
      //     髪の毛（曲がっている・短い）、縦の刃（上下が刃）、黒い袴（とても暗い・厚い）はここに入らない
      var wfA = new Float32Array(n); for (i = 0; i < n; i++) wfA[i] = sstep(cbA[i], o.foldCb0, o.foldCb1) * (1 - sstep(rtA[i], o.foldDark0, o.foldDark1));
      if (o.sL) {
        var Ld = new Uint8Array(n), kA = Math.max(2, Math.round(o.lnK0 * kS)), kB = Math.max(3, Math.round(o.lnK1 * kS));
        for (y = kB; y < h - kB; y++) for (x = (y & 31) ? 0 : (yield ['sl', y / h * 0.5], 0); x < w; x++) {
          i = y * w + x; if (wfA[i] < 0.3 || a0[i] < 0.3) continue;
          var S0 = d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2];
          for (var kq = 0; kq < 2; kq++) { var kv = kq ? kB : kA, u = i - kv * w, v = i + kv * w;
            if (a0[u] > 0.5 || a0[v] > 0.5) continue;
            var Su = d[u * 4] + d[u * 4 + 1] + d[u * 4 + 2], Sv = d[v * 4] + d[v * 4 + 1] + d[v * 4 + 2];
            if (S0 < o.lnC * Math.min(Su, Sv)) { Ld[i] = 1; break; } }
        }
        var LL = label(Ld, w, h), NM = LL.sizes.length, mx = new Float64Array(NM * 5);
        for (y = 0; y < h; y++) for (x = 0; x < w; x++) { var lm = LL.lab[y * w + x]; if (!lm) continue; var q5 = lm * 5; mx[q5] += x; mx[q5 + 1] += y; mx[q5 + 2] += x * x; mx[q5 + 3] += y * y; mx[q5 + 4] += x * y; }
        var foldC = new Uint8Array(NM), anyF = 0, lenMin = o.lnLen * Math.max(w, h), thMax = o.lnThick * kS;
        for (var lm2 = 1; lm2 < NM; lm2++) { var c5 = LL.sizes[lm2]; if (c5 < o.lnLen2 * Math.max(w, h) * 0.5) continue; var q6 = lm2 * 5;
          var mxx = mx[q6] / c5, myy = mx[q6 + 1] / c5, sxx = mx[q6 + 2] / c5 - mxx * mxx, syy = mx[q6 + 3] / c5 - myy * myy, sxy = mx[q6 + 4] / c5 - mxx * myy;
          var tr = sxx + syy, dt = Math.sqrt(Math.max(0, (sxx - syy) * (sxx - syy) / 4 + sxy * sxy)), l1 = tr / 2 + dt, l2 = Math.max(0, tr / 2 - dt);
          var len = Math.sqrt(12 * l1), th = Math.sqrt(12 * l2), ang = Math.abs(Math.atan2(2 * sxy, sxx - syy) / 2) * 180 / Math.PI; // 線の向き（横＝0°）
          var mth = c5 / Math.max(1, len); // 平均の太さ（たるんだ布の折り目は曲がるので、主成分の幅ではなく 面積÷長さ で見る）
          var longL = len >= lenMin && mth <= thMax && (th <= thMax || th <= 0.25 * len) && ang <= o.lnAng;
          var shortL = len >= o.lnLen2 * Math.max(w, h) && mth <= 0.8 * thMax && th <= 0.3 * len && ang <= o.lnAng2; // 短くても、ほぼ横でまっすぐ細い物（刃の横に残った折り目の切れ端）
          if (longL || shortL) { foldC[lm2] = 1; anyF = 1; } }
        if (anyF) { var fm = new Uint8Array(n); for (i = 0; i < n; i++) if (foldC[LL.lab[i]]) fm[i] = 1;
          var fz = dilate(fm, w, h, Math.max(1, Math.round(kS))); for (i = 0; i < n; i++) if (fz[i]) { alpha[i] *= 1 - wfA[i]; seamOff++; } }
      }
      var R = o.foldR;
      if (o.sF) for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
        i = y * w + x; // 折り目は背景より暗い（緑を映した明るい刃は入れない）。とても暗い折り目も入れる（色が背景の側へ寄っていれば）
        var wf = sstep(cbA[i], o.foldCb0, o.foldCb1) * (1 - sstep(rtA[i], o.foldDark0, o.foldDark1)); if (!o.sF || wf < 0.02 || a0[i] < 0.02) continue;
        var up = 0, dn = 0;
        // 上と下の R 画素あたり（R-1〜R+1 の平均：刃の小さなすき間 1つでは消えないように）が背景か
        for (var k2 = R - 1; k2 <= R + 1; k2++) { up += y - k2 >= 0 ? 1 - a0[i - k2 * w] : 0; dn += y + k2 < h ? 1 - a0[i + k2 * w] : 0; } up /= 3; dn /= 3;
        // 横の線なら左右も暗い（斜めの刃のふちは左右の片方が背景なので外れる）
        var lr = x - R >= 0 && x + R < w ? Math.min(a0[i - R], a0[i + R]) : 0;
        var f = Math.min(up, dn) * lr; if (f > 0.02) { alpha[i] *= 1 - wf * f; seamOff++; }
      }
      yield ['sl', 0.6];
      // 横に長く続き縦に短い「暗いだけ」の所（刃にくっついた折り目の続き）を弱める。先に刃と折り目を切り離すため
      // （ここは「とても暗い」折り目も入れる＝色の重みだけで見る。黒い袴は縦にも厚いので外れない）
      var dk = new Uint8Array(n); for (i = 0; i < n; i++) dk[i] = alpha[i] * wfA[i] > 0.5 ? 1 : 0;
      var hr = new Uint16Array(n), vr = new Uint16Array(n), st, e2;
      for (y = 0; y < h; y++) { x = 0; while (x < w) { if (!dk[y * w + x]) { x++; continue; } st = x; while (x < w && dk[y * w + x]) x++; for (e2 = st; e2 < x; e2++) hr[y * w + e2] = x - st; } }
      for (x = 0; x < w; x++) { y = 0; while (y < h) { if (!dk[y * w + x]) { y++; continue; } st = y; while (y < h && dk[y * w + x]) y++; for (e2 = st; e2 < y; e2++) vr[e2 * w + x] = y - st; } }
      if (o.sR) for (i = 0; i < n; i++) if (dk[i]) { var sH = sstep(hr[i], o.runH * 0.7, o.runH * 1.3) * (1 - sstep(vr[i], o.runV, o.runV * 1.6)); if (sH > 0) { alpha[i] *= 1 - wfA[i] * sH; seamOff++; } }
      // 小さなかけら（V 字の折り目が刃と交わる所）：暗いだけの小さな塊で、ほとんどが背景に接している物を弱める
      if (o.spurMax > 0) {
      for (i = 0; i < n; i++) dk[i] = alpha[i] * wfA[i] > 0.5 ? 1 : 0;
      var notM = new Uint8Array(n); for (i = 0; i < n; i++) notM[i] = alpha[i] < 0.5 ? 1 : 0;
      var nearBg = dilate(notM, w, h, o.spurR), LD = label(dk, w, h), touchN = new Float32Array(LD.sizes.length);
      var NL = LD.sizes.length, sx0 = new Int32Array(NL).fill(1e9), sx1 = new Int32Array(NL).fill(-1), sy0 = new Int32Array(NL).fill(1e9), sy1 = new Int32Array(NL).fill(-1);
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) { i = y * w + x; var lk = LD.lab[i]; if (!lk) continue; if (nearBg[i]) touchN[lk]++;
        if (x < sx0[lk]) sx0[lk] = x; if (x > sx1[lk]) sx1[lk] = x; if (y < sy0[lk]) sy0[lk] = y; if (y > sy1[lk]) sy1[lk] = y; }
      // 横向きのかけらだけ（斜めの刃のふちの細いすじは縦向きなので触らない）
      for (i = 0; i < n; i++) { var ld = LD.lab[i]; if (ld && LD.sizes[ld] < o.spurMax * n && touchN[ld] / LD.sizes[ld] > o.spurTouch && sx1[ld] - sx0[ld] >= 1.5 * (sy1[ld] - sy0[ld])) { alpha[i] *= 1 - wfA[i]; seamOff++; } }
      }
      yield ['sl', 0.8];
      // 部屋の端まで続く・横に細長い「暗いだけ」の塊（壁と床の境・影の帯）も背景に戻す（透け具合は掛け算で弱めるだけ・削らない）
      // 縦に細長い所（刃）は塊を作る時に外し、刃ごと消えないようにする
      for (i = 0; i < n; i++) dk[i] = alpha[i] * wd[i] > 0.5 && !(vr[i] >= 2 * o.runV && hr[i] <= 3 * o.runH) ? 1 : 0;
      var LW = label(dk, w, h), NB = LW.sizes.length, off = new Uint8Array(NB);
      var x0 = new Int32Array(NB).fill(1e9), x1 = new Int32Array(NB).fill(-1), y0 = new Int32Array(NB).fill(1e9), y1 = new Int32Array(NB).fill(-1);
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) { var lq = LW.lab[y * w + x]; if (!lq) continue; if (x < x0[lq]) x0[lq] = x; if (x > x1[lq]) x1[lq] = x; if (y < y0[lq]) y0[lq] = y; if (y > y1[lq]) y1[lq] = y; }
      // 横の線は「上も下も背景」の時だけ（髪の生え際のように下が肌の物は線ではない）
      var upB = new Float32Array(NB), upT = new Float32Array(NB), dnB = new Float32Array(NB), dnT = new Float32Array(NB), g3 = Math.max(2, Math.round(3 * kS));
      for (y = g3; y < h - g3; y++) for (x = 0; x < w; x++) { i = y * w + x; var lz = LW.lab[i]; if (!lz) continue;
        if (LW.lab[i - w] !== lz) { upT[lz]++; if (alpha[i - g3 * w] < 0.5) upB[lz]++; }
        if (LW.lab[i + w] !== lz) { dnT[lz]++; if (alpha[i + g3 * w] < 0.5) dnB[lz]++; } }
      for (var l = 1; l < NB; l++) { if (LW.sizes[l] >= o.seamMax * n) continue; var bw = x1[l] - x0[l] + 1, bh = y1[l] - y0[l] + 1;
        var lineLike = bw >= o.seamAspect * bh && bh <= o.seamThick * h && upB[l] > 0.6 * upT[l] && dnB[l] > 0.6 * dnT[l];
        if (x0[l] === 0 || y0[l] === 0 || x1[l] === w - 1 || y1[l] === h - 1 || lineLike) off[l] = 1; }
      var offM = new Uint8Array(n), anyOff = 0; for (i = 0; i < n; i++) if (off[LW.lab[i]] && LW.lab[i]) { offM[i] = 1; anyOff = 1; }
      if (anyOff && o.sC) { var offZ = dilate(offM, w, h, o.spurR); for (i = 0; i < n; i++) if (offZ[i]) { alpha[i] *= 1 - wd[i]; seamOff++; } }
    }
    yield ['sp', 0];
    var bgDE = null, KP = null; var aS5 = o.kpOn && o.person && o.person.P && o.person.P.length === n ? new Float32Array(alpha) : null; // 点・しみ外しの前の透け具合（5j で使う）
    // 5) 背景の点・しみ（人から離れた小さな塊）を外す。人のまわりのふちは削らない
    for (i = 0; i < n; i++) mask[i] = alpha[i] > 0.5 ? 1 : 0;
    var L = label(mask, w, h), big = 0, sizes = L.sizes, keep = new Uint8Array(sizes.length);
    for (i = 1; i < sizes.length; i++) if (sizes[i] > big) big = sizes[i];
    var minA = Math.max(o.keepFrac * n, 0.02 * big), dropped = 0, bigId = 0;
    for (i = 1; i < sizes.length; i++) if (sizes[i] === big) bigId = i;
    var main = new Uint8Array(n); for (i = 0; i < n; i++) main[i] = L.lab[i] === bigId ? 1 : 0;
    var nearMain = dilate(main, w, h, o.nearPx), cg = new Float32Array(sizes.length), cn = new Uint8Array(sizes.length);
    for (i = 0; i < n; i++) { var li = L.lab[i]; if (li) { cg[li] += gr[i]; if (nearMain[i]) cn[li] = 1; } }
    yield ['sp', 0.3];
    // 刀のように細長い塊は、人から少し離れていても（刃の明るい所が細くて途切れても）残す
    var farMain = dilate(main, w, h, Math.round(o.farFrac * Math.max(w, h))), cf = new Uint8Array(sizes.length), NS = sizes.length;
    var bx0 = new Int32Array(NS).fill(1e9), bx1 = new Int32Array(NS).fill(-1), by0 = new Int32Array(NS).fill(1e9), by1 = new Int32Array(NS).fill(-1);
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) { i = y * w + x; var lc = L.lab[i]; if (!lc) continue; if (farMain[i]) cf[lc] = 1; if (x < bx0[lc]) bx0[lc] = x; if (x > bx1[lc]) bx1[lc] = x; if (y < by0[lc]) by0[lc] = y; if (y > by1[lc]) by1[lc] = y; }
    for (i = 1; i < NS; i++) {
      var lowG = cg[i] / sizes[i] < o.nearG, bl = Math.max(bx1[i] - bx0[i], by1[i] - by0[i]) + 1, bs = Math.min(bx1[i] - bx0[i], by1[i] - by0[i]) + 1;
      var edgeT = bx0[i] === 0 || by0[i] === 0 || bx1[i] === w - 1 || by1[i] === h - 1; // 写真の端まで続く線は部屋の角・折り目（刀の先は写真の中にある）
      var blade = !edgeT && cf[i] && bl >= o.bladeLen * Math.max(w, h) && sizes[i] / bl <= bl / 6; // 長さに比べて平均の太さが細い（斜め・かけら付きでも測れるように面積÷長さで）
      keep[i] = sizes[i] >= minA || (cn[i] && lowG && sizes[i] >= 8) || blade ? 1 : 0; if (!keep[i]) dropped++; }
    var core = new Uint8Array(n); for (i = 0; i < n; i++) core[i] = L.lab[i] && keep[L.lab[i]] ? 1 : 0;
    var near = dilate(core, w, h, o.fringe);
    for (i = 0; i < n; i++) if (!near[i]) alpha[i] = 0;
    yield ['sp', 0.65];
    // 人の内側の小さな穴を埋める：外につながらない背景の塊で小さい物
    var bgm = new Uint8Array(n); for (i = 0; i < n; i++) bgm[i] = core[i] ? 0 : 1;
    var LB = label(bgm, w, h), touch = new Uint8Array(LB.sizes.length);
    for (x = 0; x < w; x++) { touch[LB.lab[x]] = 1; touch[LB.lab[(h - 1) * w + x]] = 1; }
    for (y = 0; y < h; y++) { touch[LB.lab[y * w]] = 1; touch[LB.lab[y * w + w - 1]] = 1; }
    var holeMax = o.holeFrac != null ? o.holeFrac * n : 0.00015 * n, filled = 0;
    for (i = 0; i < n; i++) { var lb = LB.lab[i]; if (lb && !touch[lb] && LB.sizes[lb] <= holeMax) { alpha[i] = 1; filled++; } }
    yield ['so', 0];
    // 人の内側は不透明に：はっきりした背景（0.1 未満）から o.solid 画素より離れた所は 1（リストバンド・分け目のすけを防ぐ）
    if (o.solid) {
      var dist = new Float32Array(n), INF = 1e6;
      for (i = 0; i < n; i++) dist[i] = alpha[i] < 0.1 ? 0 : INF;
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) { i = y * w + x; var dv = dist[i];
        if (x > 0 && dist[i - 1] + 1 < dv) dv = dist[i - 1] + 1; if (y > 0) { if (dist[i - w] + 1 < dv) dv = dist[i - w] + 1; if (x > 0 && dist[i - w - 1] + 1.414 < dv) dv = dist[i - w - 1] + 1.414; if (x < w - 1 && dist[i - w + 1] + 1.414 < dv) dv = dist[i - w + 1] + 1.414; } dist[i] = dv; }
      for (y = h - 1; y >= 0; y--) for (x = w - 1; x >= 0; x--) { i = y * w + x; var dv2 = dist[i];
        if (x < w - 1 && dist[i + 1] + 1 < dv2) dv2 = dist[i + 1] + 1; if (y < h - 1) { if (dist[i + w] + 1 < dv2) dv2 = dist[i + w] + 1; if (x < w - 1 && dist[i + w + 1] + 1.414 < dv2) dv2 = dist[i + w + 1] + 1.414; if (x > 0 && dist[i + w - 1] + 1.414 < dv2) dv2 = dist[i + w - 1] + 1.414; } dist[i] = dv2; }
      for (i = 0; i < n; i++) if (alpha[i] < 1 && alpha[i] >= 0.1) { var t = (dist[i] - (o.solid - 2)) / 2; if (t > 0) alpha[i] = Math.min(1, alpha[i] + t); }
    }
    for (i = 0; i < n; i++) { var av = alpha[i]; alpha[i] = av < 0.02 ? 0 : av > 0.98 ? 1 : av; }
    yield ['so', 1, 'ai'];
    // 5b) AI（人の形）で人の穴をふさぐ（点・しみ外しと穴埋めの後・色の段の前。戻した所も色の段で緑を引く）。opts.person = { P: 人の確からしさ, S: 肌と髪の確からしさ }（どちらも写真と同じ大きさ・0〜1）
    //     AI が人とした所の内側（ふちから aiR 画素より内）だけ、色の切り抜きで消えた所を戻す。ふちは色のやり方のまま。
    //     戻さない：今の人に触れていない塊（壁のしわ・落ちた柄）、はっきり明るい緑（背景）。刀は AI を使わない
    var aiM = null, aiN = 0, aiW = null, SSm = null;
    if (o.person && o.person.P && o.person.P.length === n) {
      var PP = o.person.P, dI = new Float32Array(n), INF2 = 1e6, rA = Math.max(2, Math.round(o.aiR * kS)), rSk = Math.max(1, Math.round(o.aiRSkin * kS)); // 肌と髪は、ふちの近くまでふさぐ（顔のふちのぎざぎざ）
      for (i = 0; i < n; i++) dI[i] = PP[i] > o.aiTh ? INF2 : 0;
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) { i = y * w + x; if (!dI[i]) continue; var dv3 = dI[i]; if (x > 0 && dI[i - 1] + 1 < dv3) dv3 = dI[i - 1] + 1; if (y > 0 && dI[i - w] + 1 < dv3) dv3 = dI[i - w] + 1; dI[i] = dv3; }
      for (y = h - 1; y >= 0; y--) for (x = w - 1; x >= 0; x--) { i = y * w + x; if (!dI[i]) continue; var dv4 = dI[i]; if (x < w - 1 && dI[i + 1] + 1 < dv4) dv4 = dI[i + 1] + 1; if (y < h - 1 && dI[i + w] + 1 < dv4) dv4 = dI[i + w] + 1; dI[i] = dv4; }
      var tA = new Float32Array(n), cand = new Uint8Array(n), GO = o.agOn ? new Uint8Array(n) : null, GD = o.agOn ? new Float32Array(n) : null;
      for (i = 0; i < n; i++) { if (!dI[i]) continue; var rr2 = o.person.S && o.person.S[i] > 0.5 ? rSk : rA, tt = dI[i] >= INF2 ? 1 : sstep(dI[i], rr2, 2 * rr2); if (tt - alpha[i] < 0.02) continue;
        var R0 = d[i * 4], G0 = d[i * 4 + 1], B0 = d[i * 4 + 2]; var deepSk = o.person.S && o.person.S[i] > o.aiSkinDeep && dI[i] >= rSk + 1; // 顔の中（肌と髪がはっきりした所）は、緑の光が強く映っていても戻す
        if (!deepSk && G0 > R0 && G0 > B0 && G0 - (R0 + B0) / 2 > o.aiGreen && G0 > 110) {
          // 5b+) 緑の服・小物（12/15）：はっきり緑でも、背景の緑と違うなら戻す。①色みが背景の向きに寄り切っていない（agCb 未満）
          //      ②その場の背景の色と agDist より離れている ③AI の人の所の奥（ふちから agDeep 画素より内・人の確からしさ agDeepP より上）。
          //      背景と同じ色の青緑の服（Galaxy）は③でしか戻らない。人の間のすき間は AI のふちに近いので③に入らない
          if (!GO) continue; var gd = plDist(plate, i % w, (i - i % w) / w, R0, G0, B0);
          if (!(cbA[i] < o.agCb || gd > o.agDist || (dI[i] >= o.agDeep * kS && PP[i] > o.agDeepP))) continue;
          GO[i] = 1; GD[i] = gd; }
        tA[i] = tt; if (alpha[i] <= 0.5 && tt > 0.5) cand[i] = 1; }
      // 緑の服として戻す所は、つながった広さが写真の agMin より大きい塊だけ（腕と体の間などのすき間の背景は小さい：39枚で最大 0.08%。手に持った服は 2% 以上）
      //   小さい塊は、背景の色との差の平均が agSmallD より大きい時だけ戻す（白い襟・裏地に緑が映った所は戻る。すき間の背景は差が 10〜33 で戻らない）。色は今までどおり近くの服から直す（GO を外す）
      if (GO) { var LG = label(GO, w, h), gMin = o.agMin * n, gS = new Float64Array(LG.sizes.length);
        for (i = 0; i < n; i++) if (GO[i]) gS[LG.lab[i]] += GD[i];
        for (i = 0; i < n; i++) { if (!GO[i]) continue; var lg = LG.lab[i]; if (LG.sizes[lg] >= gMin) continue; GO[i] = 0; if (gS[lg] / LG.sizes[lg] <= o.agSmallD) { tA[i] = 0; cand[i] = 0; } } }
      // 戻す塊（半分より濃くなる所）は、今の人（0.5 より濃い所）に触れている物だけ
      var LC = label(cand, w, h), tc = new Uint8Array(LC.sizes.length);
      for (i = 0; i < n; i++) { var lc2 = LC.lab[i]; if (!lc2 || tc[lc2]) continue; var xc2 = i % w;
        if ((xc2 > 0 && alpha[i - 1] > 0.5 && !cand[i - 1]) || (xc2 < w - 1 && alpha[i + 1] > 0.5 && !cand[i + 1]) || (i >= w && alpha[i - w] > 0.5 && !cand[i - w]) || (i < n - w && alpha[i + w] > 0.5 && !cand[i + w])) tc[lc2] = 1; }
      // 戻す塊が今の人に agNear 画素まで近ければ、触れているとみる（緑の服と人の間に、背景の色の細い帯が残って離れるため）
      if (GO && o.agNear) { var pm6 = new Uint8Array(n); for (i = 0; i < n; i++) pm6[i] = alpha[i] > 0.5 && !cand[i] ? 1 : 0;
        var pz6 = dilate(pm6, w, h, Math.max(1, Math.round(o.agNear * kS))); for (i = 0; i < n; i++) if (cand[i] && pz6[i]) tc[LC.lab[i]] = 1; }
      aiM = new Uint8Array(n);
      for (i = 0; i < n; i++) { if (!tA[i]) continue; if (cand[i] && !tc[LC.lab[i]]) continue; if (alpha[i] <= 0.5 && tA[i] <= 0.5) continue; alpha[i] = tA[i]; aiM[i] = 1; aiN++; }
      // 穴でなくても、ふさいだ穴の近くの顔と髪で緑の光が強く映った所は、ふさいだ所と同じ色の直しに通す（透け具合は変えない）。
      // 効き目（aiW）は穴からの近さと映りの強さで 0〜1 に滑らかに変える（境目に段が出ないように）。ほかの写真の顔の色は変えない
      aiW = new Float32Array(n); var dH = new Float32Array(n), Rc = Math.max(4, Math.round(o.aiColR * kS));
      for (i = 0; i < n; i++) { dH[i] = aiM[i] ? 0 : 1e6; if (aiM[i]) aiW[i] = 1; }
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) { i = y * w + x; var v8 = dH[i]; if (x > 0 && dH[i - 1] + 1 < v8) v8 = dH[i - 1] + 1; if (y > 0 && dH[i - w] + 1 < v8) v8 = dH[i - w] + 1; dH[i] = v8; }
      for (y = h - 1; y >= 0; y--) for (x = w - 1; x >= 0; x--) { i = y * w + x; var v9 = dH[i]; if (x < w - 1 && dH[i + 1] + 1 < v9) v9 = dH[i + 1] + 1; if (y < h - 1 && dH[i + w] + 1 < v9) v9 = dH[i + w] + 1; dH[i] = v9; }
      // 顔と髪の緑の映り（faceAll）：穴からの近さで効き目を変えると、効く所と効かない所の境が帯やしみになる（22 の左の頬）。
      //   穴の近さは使わず、肌と髪の確からしさ（少しならした物＝AI の目の粗さの段を出さない）と「G が R より大きい分」（肌も茶色の髪も R ≧ G）で決める
      //   肌は R が G より faRG 倍ほど大きいので、映りは「G − R×faRG」で測る（R と G が同じくらいの淡い黄緑の頬も入れる）。
      //   目（黒目）は近くの肌よりずっと暗いので、近くの肌の明るさの faEye0〜faEye1 倍より暗い所は効き目を下げる（茶色の目にしない）
      var HFD = null, YL = null, EYE = null, FSK = null, JAW = null, RJn = Math.max(2, Math.round(o.faJawN * kS));
      if (o.person.S && o.faceAll) { var rS2 = Math.max(2, Math.round(o.faSm * kS)); SSm = boxMean(boxMean(o.person.S, w, h, rS2), w, h, rS2);
        // 効き目は顔の肌だけ（AI の顔の所 F から髪を引いた物）。髪を赤茶にしない。手や腕のそば（時計・白い下着・刀の紐）は AI が体の肌と取り違えることがあるので入れない
        if (o.faceAll === 1) { var sk5 = new Float32Array(n); for (i = 0; i < n; i++) sk5[i] = o.person.F ? (o.person.F[i] ? 1 : 0) * (1 - (o.person.H ? o.person.H[i] : 0)) : 0; var rF = Math.max(2, Math.round(o.faFace * kS)); FSK = boxMean(boxMean(sk5, w, h, rF), w, h, rF);  if (o.faJaw) { var rJw = Math.max(2, Math.round(o.faJaw * kS)), jx0 = w, jx1 = -1, jy0 = h, jy1 = -1; // 速さのため、顔の所を囲む四角（＋窓の幅2回分）だけで計算する
          for (i = 0; i < n; i++) if (sk5[i] > 0) { var jx = i % w, jy = (i - jx) / w; if (jx < jx0) jx0 = jx; if (jx > jx1) jx1 = jx; if (jy < jy0) jy0 = jy; if (jy > jy1) jy1 = jy; }
          if (jx1 >= 0) { var jm = 2 * rJw + 2; jx0 = Math.max(0, jx0 - jm); jy0 = Math.max(0, jy0 - jm); jx1 = Math.min(w - 1, jx1 + jm); jy1 = Math.min(h - 1, jy1 + jm);
            var jw = jx1 - jx0 + 1, jh = jy1 - jy0 + 1, js = new Float32Array(jw * jh), jyy;
            for (jyy = 0; jyy < jh; jyy++) js.set(sk5.subarray((jyy + jy0) * w + jx0, (jyy + jy0) * w + jx0 + jw), jyy * jw);
            var jb = boxMean(boxMean(js, jw, jh, rJw), jw, jh, rJw); JAW = new Float32Array(n);
            for (jyy = 0; jyy < jh; jyy++) JAW.set(jb.subarray(jyy * jw, jyy * jw + jw), (jyy + jy0) * w + jx0);
            // ふさいだ所の多さ（近く faJawN×2 画素の窓の中で、ふさいだ画素の割合）
            var hf = new Float32Array(n); for (i = 0; i < n; i++) hf[i] = aiM[i] === 1 ? 1 : 0; HFD = boxMean(hf, w, h, Math.max(2, Math.round(o.faJawN * 2 * kS))); } } } // あごの下のふち（AI の顔の所から少しはみ出す）まで入れる
        if (o.faceAll === 1) { var mk5 = new Float32Array(n), yk5 = new Float32Array(n), rY = Math.max(3, Math.round(o.faEyeR * kS));
          for (i = 0; i < n; i++) if (SSm[i] > 0.5 && alpha[i] > 0.5) { mk5[i] = 1; yk5[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]; }
          var mM5 = boxMean(mk5, w, h, rY), mY5 = boxMean(yk5, w, h, rY); YL = new Float32Array(n); for (i = 0; i < n; i++) YL[i] = mM5[i] > 1e-3 ? mY5[i] / mM5[i] : 0;
          // 黒目の中の明るい所（瞳と黒目のふちのとても暗い所のすぐ近く）も守る
          var dk5 = new Float32Array(n); for (i = 0; i < n; i++) if (mk5[i] && YL[i] > 0 && yk5[i] / YL[i] < o.faEye0) dk5[i] = 1;
          EYE = boxMean(dk5, w, h, Math.max(2, Math.round(o.faEyeD * kS))); } }
      if (o.person.S) for (i = 0; i < n; i++) { if (aiM[i] || alpha[i] <= 0.5 || PP[i] <= o.aiTh) continue;
        if (SSm && o.faceAll === 1) { var Y5 = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
          var t1 = sstep(FSK[i], o.faS0, o.faS1), tC = sstep(d[i * 4 + 1] - d[i * 4] * o.faRG, o.faCast, o.faCast + o.faCastW);
          var wf = t1 * tC * (YL[i] > 0 ? sstep(Y5 / YL[i], o.faEye0, o.faEye1) : 1) * (1 - sstep(EYE[i], 0, 0.03));
          // あごの下・首の付け根（AI の顔の所の外の、すぐ近くの肌）：AI の顔の所は、あごの下の影の所で終わる。そこはふさいだ所（肌の色に直る）と
          // 直らない所が混ざり、赤と青緑のまだらになる（22）。顔の所の外 faJaw 画素までの肌（髪でない）も、映りの強さだけで直す。目の守りはここでは使わない（目は顔の所の中）
          // ただし、ふさいだ所から faJawN 画素の近くだけ（まだらはふさいだ所の隣で起きる）。離れた所の白い襟・下着（AI が肌と取り違える）は直さない（02・05・06・08・11 で襟が肌色になったため）
          // しかも、近くにふさいだ所がまとまってある所だけ（割合 faJawD0〜faJawD1）。耳のふちの小さな点だけの所では直さない（27 で黒い襟が赤茶になったため）
          if (JAW && HFD && wf < 1 && dH[i] < 2 * RJn) wf += (1 - t1) * sstep(JAW[i], o.faJaw0, o.faJaw1) * sstep(SSm[i], 0.5, 0.7) * (1 - (o.person.H ? o.person.H[i] : 0)) * tC * (1 - sstep(dH[i], RJn, 2 * RJn)) * sstep(HFD[i], o.faJawD0, o.faJawD1); // 髪など顔の肌の外は、前と同じ「穴の近さ」の効き目も使う（大きい方）。ふさいだ髪とふさいでいない髪の境に段を出さない
          if (dH[i] < Rc && o.person.S[i] > 0.5) wf = Math.max(wf, (1 - dH[i] / Rc) * sstep(d[i * 4 + 1] - Math.max(d[i * 4], d[i * 4 + 2]), o.aiCastG, o.aiCastG + 10));
          if (wf > 0.01) { aiM[i] = 3; aiW[i] = wf; } continue; }
        if (dH[i] >= Rc || o.person.S[i] <= 0.5) continue;
        var wv = (1 - dH[i] / Rc) * sstep(d[i * 4 + 1] - Math.max(d[i * 4], d[i * 4 + 2]), o.aiCastG, o.aiCastG + 10);
        if (wv > 0.01) { aiM[i] = 3; aiW[i] = wv; } }
    }
    // 5j) 点・しみ外し（5）で消した所のうち、人の一部らしい所を戻す（12/15）。
    //     人が服で分かれて小さな塊になると、5 で塊ごと消え、5b は AI の所の奥しか戻さないので、黒い上着・首・髪のふちが消えていた（20・03）。
    //     戻すのは、5 の前は半分より濃く、今は半分より薄い所で、①AI が少しでも人とみる（確からしさ kpP より上）か
    //     ②色がその場の背景と kpD より離れ、緑が強くない（G − R・B の大きい方 が kpG より小さい）所。その塊が今の人に agNear 画素まで近い時だけ
    //     人の目安の範囲 Z（顔・体・手の点から。1＝人、2＝髪。無い時は使わない）：範囲 1 の中は、5 で消した所を色に関係なく戻す
    if (aS5) { var PK = o.person.P, km = new Uint8Array(n), kAny = 0, ZG = o.zOn && o.person.Z && o.person.Z.length === n ? o.person.Z : null, HK = o.person.H;
      for (i = 0; i < n; i++) { if (!(aS5[i] > 0.5 && alpha[i] <= 0.5)) continue; var r5 = d[i * 4], g5 = d[i * 4 + 1], b5 = d[i * 4 + 2];
        if ((ZG && (ZG[i] === 1 || ZG[i] === 3)) || PK[i] > o.kpP || (g5 - Math.max(r5, b5) < o.kpG && plDist(plate, i % w, (i - i % w) / w, r5, g5, b5) > o.kpD)) { km[i] = 1; kAny = 1; } }
      // 5k) 背景の色の一覧から十分に離れ（Lab の差 palDE より大）、AI が少しでも人とみる（palP より上）所で、今消えている所も戻す（青緑の服の肩の帯など）
      if (o.palOn) { bgDE = bgPalette(d, w, h, aS5, o.palK);
        for (i = 0; i < n; i++) { if (km[i] || alpha[i] > 0.5) continue; var zq = ZG ? ZG[i] : 0;
          // 範囲の中は AI のしきい値を下げる（人 zP・髪は髪の組 zH）。背景の色に近い所は範囲の中でも消したまま
          if ((PK[i] > o.palP || zq === 3 || (zq === 1 && PK[i] > o.zP) || (zq === 2 && HK && HK[i] > o.zH)) && bgDE(i) > o.palDE) { km[i] = 2; kAny = 1; } } }
      if (kAny) { var LK = label(km, w, h), tk = new Uint8Array(LK.sizes.length), pk = new Uint8Array(n);
        for (i = 0; i < n; i++) pk[i] = alpha[i] > 0.5 ? 1 : 0;
        var pkz = dilate(pk, w, h, Math.max(1, Math.round((o.agNear || 8) * kS))); for (i = 0; i < n; i++) if (km[i] && pkz[i]) tk[LK.lab[i]] = 1;
        for (i = 0; i < n; i++) if (km[i] && tk[LK.lab[i]]) { if (km[i] === 2) { alpha[i] = 1; (KP = KP || new Uint8Array(n))[i] = 1; } else alpha[i] = aS5[i]; } } }
    yield ['so', 1, 'jg'];
    // 5c) AI でふさいだ所のふちのぎざぎざをならす。AI の人の形は 256 の目の粗さを広げた物なので、ふちが階段になる。
    //     ふさいだ画素の近く（jgR 画素以内）だけ、透け具合を窓 jgR で平均し、0.5 を境になめらかにつなぐ（ふさいでいない所のふちは触らない）
    if (aiM && aiN && o.jgOn) (function () { var i, rJ = Math.max(2, Math.round(o.jgR * kS));
      // 速さのため、ふさいだ所を囲む四角に窓の幅を足した所だけで計算する（四角の外は near が 0 で、元から変えない所）
      var gx0 = w, gx1 = -1, gy0 = h, gy1 = -1;
      for (i = 0; i < n; i++) if (aiM[i] === 1) { var gx = i % w, gy = (i - gx) / w; if (gx < gx0) gx0 = gx; if (gx > gx1) gx1 = gx; if (gy < gy0) gy0 = gy; if (gy > gy1) gy1 = gy; }
      if (gx1 < 0) return;
      var gm = 3 * rJ + 2; gx0 = Math.max(0, gx0 - gm); gy0 = Math.max(0, gy0 - gm); gx1 = Math.min(w - 1, gx1 + gm); gy1 = Math.min(h - 1, gy1 + gm);
      var gw = gx1 - gx0 + 1, gh = gy1 - gy0 + 1, F = new Float32Array(gw * gh), A = new Float32Array(gw * gh), jg, yg;
      for (yg = 0; yg < gh; yg++) for (var xg = 0; xg < gw; xg++) { i = (yg + gy0) * w + xg + gx0; jg = yg * gw + xg; F[jg] = aiM[i] === 1 ? 1 : 0; A[jg] = alpha[i]; }
      var near = boxMean(F, gw, gh, rJ * 2), av = boxMean(A, gw, gh, rJ);
      for (jg = 0; jg < gw * gh; jg++) { if (near[jg] <= 0) continue; var xq = jg % gw; i = ((jg - xq) / gw + gy0) * w + xq + gx0;
        var t = (av[jg] - 0.3) / 0.4; t = t < 0 ? 0 : t > 1 ? 1 : t; var v = t * t * (3 - 2 * t);
        // ふちの帯（平均が 0.05〜0.95）の中だけ変える
        if (av[jg] > 0.05 && av[jg] < 0.95) alpha[i] = v; } })();
    yield ['so', 1, 'bg'];
    // 5d) AI で背景が残った所を外す（床の黄緑・明るすぎて白っぽい壁の角）。
    //     外すのは「AI が人でないとはっきり言う所（P が bgP より小さい）」で「人から bgFar 画素より遠い」所のうち、幅が広い所だけ
    //     （幅 2×bgW 画素の四角が入る所。細い刀は残す）
    var bgOff = 0, FW = [], tf = [0, 0, 0]; // FW＝この写真で見つけた黄土色の床の色み（Lab の a・b）
    var isFW = function (i) { if (!FW.length) return false; labOf(d[i * 4], d[i * 4 + 1], d[i * 4 + 2], tf); for (var f = 0; f < FW.length; f += 2) { var a1 = tf[1] - FW[f], b1 = tf[2] - FW[f + 1]; if (a1 * a1 + b1 * b1 < o.fwAB * o.fwAB) return true; } return false; };
    if (o.person && o.person.P && o.person.P.length === n && o.bgOn) {
      var PQ = o.person.P, dP = new Float32Array(n);
      for (i = 0; i < n; i++) dP[i] = PQ[i] > o.aiTh ? 0 : 1e6;
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) { i = y * w + x; var u1 = dP[i]; if (x > 0 && dP[i - 1] + 1 < u1) u1 = dP[i - 1] + 1; if (y > 0 && dP[i - w] + 1 < u1) u1 = dP[i - w] + 1; dP[i] = u1; }
      for (y = h - 1; y >= 0; y--) for (x = w - 1; x >= 0; x--) { i = y * w + x; var u2 = dP[i]; if (x < w - 1 && dP[i + 1] + 1 < u2) u2 = dP[i + 1] + 1; if (y < h - 1 && dP[i + w] + 1 < u2) u2 = dP[i + w] + 1; dP[i] = u2; }
      var far = Math.round(o.bgFar * kS), rw = Math.max(2, Math.round(o.bgW * kS)), cm = new Float32Array(n);
      for (i = 0; i < n; i++) cm[i] = alpha[i] > 0.02 && PQ[i] < o.bgP && dP[i] > far ? 1 : 0;
      var er = boxMean(cm, w, h, rw); for (i = 0; i < n; i++) er[i] = er[i] > 0.999 ? 1 : 0;
      var op = boxMean(er, w, h, rw);
      // 塊ごとに色で決める：床の黄緑（G と R が B よりはっきり大きい）か、上の端に触れる白っぽい壁の角（とても明るい）だけ外す。
      // 刀（灰色・水色に光る）は、AI が背景と言っても外さない
      var rm = new Uint8Array(n); for (i = 0; i < n; i++) rm[i] = op[i] > 0 && cm[i] ? 1 : 0;
      var LB = label(rm, w, h), nb = LB.sizes.length, sR8 = new Float64Array(nb), sG8 = new Float64Array(nb), sB8 = new Float64Array(nb), top8 = new Uint8Array(nb), ok8 = new Uint8Array(nb);
      for (i = 0; i < n; i++) { var l8 = LB.lab[i]; if (!l8) continue; sR8[l8] += d[i * 4]; sG8[l8] += d[i * 4 + 1]; sB8[l8] += d[i * 4 + 2]; if (i < w) top8[l8] = 1; }
      for (var q8 = 1; q8 < nb; q8++) { var c8 = LB.sizes[q8] || 1, mr = sR8[q8] / c8, mg = sG8[q8] / c8, mb = sB8[q8] / c8;
        ok8[q8] = (mg - mb > o.bgFloorG && mr - mb > o.bgFloorR && (!o.fgR0 || mg - mr >= o.fgGR)) || (top8[q8] && (Math.min(mr, mg, mb) > o.bgBright || mg - Math.max(mr, mb) > o.bgTopG)) ? 1 : 0; }
      // 黄土色に寄った床（12/29 江崎さんの写真：床が R>G で写り、からし色の服の守り〔G−R が fgGR 以上〕に当たって、写真の下 3分の1が床のまま残った）。
      // 色だけでは服と分けられないので、形で見る：写真の下の端と左右どちらかの端に届く・広い（fwSize 以上）・色みがそろっている（G−R のばらつき fwSd 以下）塊だけ床とみなす
      if (o.fwOn) { var bt8 = new Uint8Array(nb), sd8 = new Uint8Array(nb), s2 = new Float64Array(nb), lb9;
        for (x = 0; x < w; x++) bt8[LB.lab[(h - 1) * w + x]] = 1; for (y = Math.floor(h * 0.5); y < h; y++) { sd8[LB.lab[y * w]] = 1; sd8[LB.lab[y * w + w - 1]] = 1; }
        for (i = 0; i < n; i++) if ((lb9 = LB.lab[i])) { var gr9 = d[i * 4 + 1] - d[i * 4]; s2[lb9] += gr9 * gr9; }
        for (q8 = 1; q8 < nb; q8++) { var c9 = LB.sizes[q8] || 1, m1 = sR8[q8] / c9, m2 = sG8[q8] / c9, m3 = sB8[q8] / c9, df = m2 - m1;
          if (!bt8[q8] || !sd8[q8] || c9 < o.fwSize * n || m2 - m3 <= o.bgFloorG || m1 - m3 <= o.bgFloorR || df < -o.fwGR || df > o.fwMax || Math.sqrt(Math.max(0, s2[q8] / c9 - df * df)) > o.fwSd) continue;
          ok8[q8] = 1; var tw = [0, 0, 0]; labOf(Math.round(m1), Math.round(m2), Math.round(m3), tw); FW.push(tw[1], tw[2]); } }
      for (i = 0; i < n; i++) if (rm[i] && ok8[LB.lab[i]]) { alpha[i] = 0; bgOff++; if (aiM) aiM[i] = 0; }
      // 画素ごとに外す下の 2 つは、背景の色の一覧から十分に離れた色（からし色のズボン・蛍光の黄色い服）は外さない。
      // ただし、上で床と決めた塊の色みに近い所（Lab の a・b の差が flAB より小さい。明るさは見ない＝床の影も床）は床として外す
      var FL = [], tq = [0, 0, 0]; for (q8 = 1; q8 < nb; q8++) if (ok8[q8] && !top8[q8] && LB.sizes[q8] > 200) { var cq = LB.sizes[q8]; labOf(Math.round(sR8[q8] / cq), Math.round(sG8[q8] / cq), Math.round(sB8[q8] / cq), tq); FL.push(tq[0], tq[1], tq[2]); }
      var keepFg = function (i) { if (!bgDE || bgDE(i) <= o.palDE) return false; labOf(d[i * 4], d[i * 4 + 1], d[i * 4 + 2], tq);
        for (var f = 0; f < FL.length; f += 3) { var e1 = tq[0] - FL[f], e2 = tq[1] - FL[f + 1], e3 = tq[2] - FL[f + 2]; if (e2 * e2 + e3 * e3 < o.flAB * o.flAB) return false; } return true; };
      // 人の足もとに残る床の帯：床を外した写真だけ、人のすぐそば（bgNear 画素より外）まで、画素ごとに床の黄緑なら外す
      // 足もとの床のふち：写真の下半分で、AI が人とはっきり言わない（P が rimP より小さい）、床の黄緑の画素（G が R 以上・G と R が B より大きい）
      // （人のふちの帯の中だけ：背景から rimBand 画素以内。人の内側の、緑が映った白い服などは触らない）
      // 距離は写真の下の方（rimY から帯の幅だけ上）だけ測れば足りる（速さのため）
      var y0r = Math.max(0, Math.floor(o.rimY * h) - Math.ceil(o.rimBand * kS) - 2), dBk = new Float32Array(n); for (i = y0r * w; i < n; i++) dBk[i] = alpha[i] <= 0.5 ? 0 : 1e6;
      for (y = y0r; y < h; y++) for (x = 0; x < w; x++) { i = y * w + x; var e1 = dBk[i]; if (x > 0 && dBk[i - 1] + 1 < e1) e1 = dBk[i - 1] + 1; if (y > y0r && dBk[i - w] + 1 < e1) e1 = dBk[i - w] + 1; dBk[i] = e1; }
      for (y = h - 1; y >= y0r; y--) for (x = w - 1; x >= 0; x--) { i = y * w + x; var e2 = dBk[i]; if (x < w - 1 && dBk[i + 1] + 1 < e2) e2 = dBk[i + 1] + 1; if (y < h - 1 && dBk[i + w] + 1 < e2) e2 = dBk[i + w] + 1; dBk[i] = e2; }
      for (i = Math.floor(o.rimY * h) * w; i < n; i++) { if (alpha[i] <= 0.02 || PQ[i] >= o.rimP || dBk[i] > o.rimBand * kS) continue;
        var r6 = d[i * 4], g6 = d[i * 4 + 1], b6 = d[i * 4 + 2]; if ((g6 - r6 >= (o.fgR0 ? o.fgGR : 0) || isFW(i)) && g6 - b6 > o.bgFloorG && r6 - b6 > o.bgFloorR && !keepFg(i)) { alpha[i] = 0; bgOff++; if (aiM) aiM[i] = 0; } }
      // 写真の下の方（bgLowY より下）で、AI が人でないと言い、人のすぐそばより外の、はっきり緑の所（緑が赤・青より bgLowG 以上大きい）も外す（足もとの床の塊）
      for (i = Math.floor(o.bgLowY * h) * w; i < n; i++) { if (alpha[i] <= 0.02 || PQ[i] >= o.bgP2 || dP[i] <= o.bgNear * kS) continue;
        var r7 = d[i * 4], g7 = d[i * 4 + 1], b7 = d[i * 4 + 2]; if (g7 - Math.max(r7, b7) > o.bgLowG) { alpha[i] = 0; bgOff++; if (aiM) aiM[i] = 0; } }
      if (bgOff) for (i = 0; i < n; i++) { if (alpha[i] <= 0.02 || PQ[i] >= o.bgP2 || dP[i] <= o.bgNear * kS) continue;
        var r9 = d[i * 4], g9 = d[i * 4 + 1], b9 = d[i * 4 + 2]; if (g9 - b9 > o.bgFloorG && r9 - b9 > o.bgFloorR && (!o.fgR0 || g9 - r9 >= o.fgGR || isFW(i)) && !keepFg(i)) { alpha[i] = 0; bgOff++; if (aiM) aiM[i] = 0; } }
    }
    yield ['so', 1, 'bd'];
    // 5e) 欠けた刃を人（手）からたどって戻す。刃は緑を映して暗い緑に見えるが、背景より「R が G に対して大きい」（灰色の金属）。
    //     R/G が左右（4 つの向き）より bdTh 高い細い筋を見つけ、人に触れる所から外へ、まっすぐ（少し曲がってよい）たどる。
    //     戻すのは：長さ bdMin〜写真の半分、筋の R/G が近くの背景より bdCon 高い、先が人から離れていく（ed）、
    //     人の向こう側に同じ線が続かない（天井の折り目は人の後ろを通って続く）、写真の端まで行く物は人からとても離れる物（立てた刀）だけ
    var bdN = 0;
    // （名前がほかの段とぶつからないよう、関数の中で計算する）
    if (o.bdOn) bdN = (function () { var i, x, y, bdN = 0;
      var qR = new Float32Array(n), qb;
      for (i = 0; i < n; i++) qR[i] = (d[i * 4] + 1) / (d[i * 4 + 1] + 1);
      qb = boxMean(qR, w, h, 1);
      // 筋の強さ（R/G が 4 つの向き・3 つの幅で、両側より高い分の一番大きい値）は、読む所だけその場で出して覚える（写真全体は出さない＝速さのため。値は前と同じ）
      var DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]], KS = [4, 8, 12], RK = [];
      for (var kq = 0; kq < 3; kq++) { var kk0 = Math.max(2, Math.round(KS[kq] * kS));
        for (var dq = 0; dq < 4; dq++) { var ddx = DIRS[dq][0], ddy = DIRS[dq][1], kk = (ddx && ddy) ? Math.round(kk0 / 1.41) : kk0; RK.push([kk, (ddy * w + ddx) * kk]); } }
      var RGm = new Int8Array(n).fill(-1);
      var RGf = function (j) { var v = RGm[j]; if (v >= 0) return v;
        var jx = j % w, jy = (j - jx) / w, best = 0;
        if (!PS[j]) for (var t = 0; t < RK.length; t++) { var kk = RK[t][0], of = RK[t][1]; if (jy < kk || jy >= h - kk || jx < kk || jx >= w - kk) continue;
          var a1 = qb[j + of], a2 = qb[j - of], v1 = qb[j] - (a1 > a2 ? a1 : a2); if (v1 > best) best = v1; }
        v = !PS[j] && best > o.bdTh ? 1 : 0; RGm[j] = v; return v; };
      var PS = new Uint8Array(n), dQ = new Float32Array(n);
      for (i = 0; i < n; i++) { PS[i] = alpha[i] > 0.5 ? 1 : 0; dQ[i] = PS[i] ? 0 : 1e6; }
      // 人からの距離（斜めは 1.41）
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) { i = y * w + x; var u3 = dQ[i];
        if (x > 0 && dQ[i - 1] + 1 < u3) u3 = dQ[i - 1] + 1; if (y > 0 && dQ[i - w] + 1 < u3) u3 = dQ[i - w] + 1;
        if (x > 0 && y > 0 && dQ[i - w - 1] + 1.41 < u3) u3 = dQ[i - w - 1] + 1.41; if (x < w - 1 && y > 0 && dQ[i - w + 1] + 1.41 < u3) u3 = dQ[i - w + 1] + 1.41; dQ[i] = u3; }
      for (y = h - 1; y >= 0; y--) for (x = w - 1; x >= 0; x--) { i = y * w + x; var u4 = dQ[i];
        if (x < w - 1 && dQ[i + 1] + 1 < u4) u4 = dQ[i + 1] + 1; if (y < h - 1 && dQ[i + w] + 1 < u4) u4 = dQ[i + w] + 1;
        if (x < w - 1 && y < h - 1 && dQ[i + w + 1] + 1.41 < u4) u4 = dQ[i + w + 1] + 1.41; if (x > 0 && y < h - 1 && dQ[i + w - 1] + 1.41 < u4) u4 = dQ[i + w - 1] + 1.41; dQ[i] = u4; }
      // 太い所（手・体）。刃の先のような細い所から出る筋は、刃と同じ向きに続く物だけ（刃の先から横へ走る天井の折り目は取らない）
      var PSf = new Float32Array(n); for (i = 0; i < n; i++) PSf[i] = PS[i]; var rT = Math.max(2, Math.round(4 * kS)), THK = boxMean(PSf, w, h, rT);
      var USED = new Uint8Array(n), KEEP = new Uint8Array(n), RR = 12 * kS, STP = 10 * kS, WD = 7 * kS, MX = Math.max(w, h), mk = [];
      var inP = function (xx, yy) { return xx >= 0 && yy >= 0 && xx < w && yy < h && PS[(yy | 0) * w + (xx | 0)]; };
      for (var sI = 0; sI < n; sI++) {
        if (dQ[sI] > 3 || USED[sI] || !RGf(sI)) continue;
        var sx = sI % w, sy = (sI - sx) / w, mx = 0, my = 0, mc = 0;
        for (var yy = Math.max(0, sy - 30); yy <= Math.min(h - 1, sy + 30); yy++) for (var xx = Math.max(0, sx - 30); xx <= Math.min(w - 1, sx + 30); xx++) { var j = yy * w + xx; if (dQ[j] > dQ[sI] && RGf(j)) { mx += xx; my += yy; mc++; } }
        for (yy = Math.max(0, sy - 4); yy <= Math.min(h - 1, sy + 4); yy++) for (xx = Math.max(0, sx - 4); xx <= Math.min(w - 1, sx + 4); xx++) USED[yy * w + xx] = 1;
        if (mc < 8) continue;
        var vx = mx / mc - sx, vy = my / mc - sy, vl = Math.hypot(vx, vy); if (vl < 1e-3) continue;
        var thin = true, rW = rT + 6, ox = 0, oy = 0, oc = 0;
        for (yy = Math.max(0, sy - rW); yy <= Math.min(h - 1, sy + rW) && thin; yy++) for (xx = Math.max(0, sx - rW); xx <= Math.min(w - 1, sx + rW); xx++) if (THK[yy * w + xx] > 0.999) { thin = false; break; }
        if (thin) {
          // 細い所の向き（刃の軸）を近くの人の画素の広がりで出し、筋が軸の先へ続き、しかも出どころが細い所の端（刃の先）の時だけ
          var oxx = 0, oyy = 0, oxy = 0;
          for (yy = Math.max(0, sy - 25); yy <= Math.min(h - 1, sy + 25); yy++) for (xx = Math.max(0, sx - 25); xx <= Math.min(w - 1, sx + 25); xx++) if (PS[yy * w + xx]) { ox += xx; oy += yy; oxx += xx * xx; oyy += yy * yy; oxy += xx * yy; oc++; }
          if (oc < 5) continue;
          var mX = ox / oc, mY = oy / oc, vxx = oxx / oc - mX * mX, vyy = oyy / oc - mY * mY, vxy = oxy / oc - mX * mY;
          var ang = 0.5 * Math.atan2(2 * vxy, vxx - vyy), axX = Math.cos(ang), axY = Math.sin(ang);
          if (axX * (sx - mX) + axY * (sy - mY) < 0) { axX = -axX; axY = -axY; }
          var pS = axX * (sx - mX) + axY * (sy - mY), pMax = -1e9;
          for (yy = Math.max(0, sy - 25); yy <= Math.min(h - 1, sy + 25); yy++) for (xx = Math.max(0, sx - 25); xx <= Math.min(w - 1, sx + 25); xx++) if (PS[yy * w + xx]) { var pp = axX * (xx - mX) + axY * (yy - mY); if (pp > pMax) pMax = pp; }
          if (pS < pMax - 4 * kS || (vx / vl * axX + vy / vl * axY) < o.bdTipCos) continue;
          // 出どころの細い所が灰色の刃（背景より赤みが強い）であること。残った折り目のかけら（背景と同じ色）からはたどらない
          var qa = [], qg = [];
          for (yy = Math.max(0, sy - 25); yy <= Math.min(h - 1, sy + 25); yy++) for (xx = Math.max(0, sx - 25); xx <= Math.min(w - 1, sx + 25); xx++) { j = yy * w + xx;
            if (PS[j]) { if (Math.abs(xx - sx) <= 15 && Math.abs(yy - sy) <= 15) qa.push(qR[j]); } else if (!RGf(j)) qg.push(qR[j]); }
          qa.sort(function (p1, p2) { return p1 - p2; }); qg.sort(function (p1, p2) { return p1 - p2; });
          if (!qa.length || !qg.length || qa[qa.length >> 1] - qg[qg.length >> 1] < o.bdCon) continue;
        }
        var dx = vx / vl, dy = vy / vl, d0x = dx, d0y = dy, cx = sx, cy = sy, gaps = 0, L = 0, endB = false, nSt = 0, nHit = 0, firstMiss = false; mk.length = 0;
        for (;;) {
          var nx = cx + dx * STP, ny = cy + dy * STP;
          if (!(nx > 5 && nx < w - 5 && ny > 5 && ny < h - 5)) { endB = true; break; }
          var sx2 = 0, sy2 = 0, c2 = 0, st0 = mk.length;
          for (yy = Math.max(0, Math.floor(ny - RR)); yy <= Math.min(h - 1, Math.ceil(ny + RR)); yy++) for (xx = Math.max(0, Math.floor(nx - RR)); xx <= Math.min(w - 1, Math.ceil(nx + RR)); xx++) {
            j = yy * w + xx; if (!RGf(j)) continue; var rx = xx - cx, ry = yy - cy;
            if (Math.abs(rx * dy - ry * dx) <= WD && rx * dx + ry * dy > 0) { sx2 += xx; sy2 += yy; c2++; mk.push(j); } }
          nSt++; if (c2 < 3 * kS) { if (nSt <= 2) firstMiss = true; mk.length = st0; gaps++; cx = nx; cy = ny; L += STP; if (gaps > 2) break; continue; }
          nHit++; gaps = 0; var ax = sx2 / c2, ay = sy2 / c2, ex = ax - cx, ey = ay - cy, el = Math.hypot(ex, ey) || 1;
          dx = 0.6 * dx + 0.4 * ex / el; dy = 0.6 * dy + 0.4 * ey / el; el = Math.hypot(dx, dy); dx /= el; dy /= el; cx = ax; cy = ay; L += STP;
          if (inP(cx, cy) || L > 0.7 * MX) break;
        }
        if (L < o.bdMin * kS || L > 0.5 * MX || mk.length < 40 * kS) continue;
        // 刃は手のすぐ先から途切れずに続く。初めが空いている・途中の空きが多い物（天井のしわのまだら）は取らない
        if (firstMiss || nHit < o.bdFill * (nSt - gaps)) continue;
        // 人の向こう側に同じ線が続くか
        // （人の中を通る間に、細い所（前に残った折り目のかけら）が続けば、それも線の続きとみる）
        var px2 = sx, py2 = sy, t2 = 0, thinRun = 0, foldIn = false;
        while (t2 < 0.6 * MX) { px2 -= d0x * 2; py2 -= d0y * 2; t2 += 2; if (!(px2 >= 0 && py2 >= 0 && px2 < w && py2 < h) || !inP(px2, py2)) break;
          if (THK[(py2 | 0) * w + (px2 | 0)] > 0.999) thinRun = 0; else if ((thinRun += 2) > 20 * kS) { foldIn = true; break; } }
        if (foldIn) continue;
        var hit = 0, tot = 0;
        for (var uu = 0; uu < 80 * kS; uu += 2) { var qx = px2 - d0x * uu, qy = py2 - d0y * uu; if (!(qx >= 0 && qy >= 0 && qx < w && qy < h)) break;
          // 向こう側が人の細い所（前に残った折り目のかけら）なら、線が続いているとみる。太い所（体）に当たったら終わり
          if (inP(qx, qy)) { if (THK[(qy | 0) * w + (qx | 0)] > 0.999) break; tot++; hit++; continue; } tot++;
          var fnd = 0; for (yy = Math.max(0, Math.floor(qy - WD)); yy <= Math.min(h - 1, Math.ceil(qy + WD)) && !fnd; yy++) for (xx = Math.max(0, Math.floor(qx - WD)); xx <= Math.min(w - 1, Math.ceil(qx + WD)); xx++) { var jj = yy * w + xx; if (RGf(jj) || (PS[jj] && THK[jj] <= 0.999)) { fnd = 1; break; } }
          hit += fnd; }
        if (tot >= 10 && hit > 0.4 * tot) continue;
        // 先が人から離れていく割合・まっすぐさ・近くの背景との R/G の差
        var ci = Math.min(h - 1, Math.max(0, Math.round(cy))) * w + Math.min(w - 1, Math.max(0, Math.round(cx))), ed = dQ[ci] / L;
        // 写真の端まで続く物は、立てた刀（縦向き）だけ。横に近い向きで端まで続く線は天井と壁の境の折り目
        if (ed < o.bdEd || (endB && (ed < o.bdEdB || Math.abs(cy - sy) / (Math.hypot(cx - sx, cy - sy) || 1) < o.bdEdgeVy))) continue;
        var qs = [], X0 = w, X1 = 0, Y0 = h, Y1 = 0, s1x = 0, s1y = 0, sxx = 0, syy = 0, sxy = 0;
        for (var m = 0; m < mk.length; m++) { j = mk[m]; xx = j % w; yy = (j - xx) / w; qs.push(qR[j]); if (xx < X0) X0 = xx; if (xx > X1) X1 = xx; if (yy < Y0) Y0 = yy; if (yy > Y1) Y1 = yy; s1x += xx; s1y += yy; sxx += xx * xx; syy += yy * yy; sxy += xx * yy; }
        var M = mk.length, cxx = sxx / M - (s1x / M) * (s1x / M), cyy = syy / M - (s1y / M) * (s1y / M), cxy = sxy / M - (s1x / M) * (s1y / M);
        var ev0 = (cxx + cyy) / 2 - Math.sqrt(((cxx - cyy) / 2) * ((cxx - cyy) / 2) + cxy * cxy);
        if (Math.sqrt(Math.max(ev0, 0)) / L > o.bdSt) continue;
        var bq = []; X0 = Math.max(0, X0 - 25); X1 = Math.min(w - 1, X1 + 25); Y0 = Math.max(0, Y0 - 25); Y1 = Math.min(h - 1, Y1 + 25);
        for (yy = Y0; yy <= Y1; yy += 2) for (xx = X0; xx <= X1; xx += 2) { j = yy * w + xx; if (!PS[j] && !RGf(j)) bq.push(qR[j]); }
        var med = function (A) { A.sort(function (p1, p2) { return p1 - p2; }); return A.length ? A[A.length >> 1] : 0; };
        var gS = [], gB2 = []; for (m = 0; m < mk.length; m++) gS.push(d[mk[m] * 4 + 1]);
        for (yy = Y0; yy <= Y1; yy += 2) for (xx = X0; xx <= X1; xx += 2) { j = yy * w + xx; if (!PS[j] && !RGf(j)) gB2.push(d[j * 4 + 1]); }
        var conV = bq.length ? med(qs) - med(bq) : 0, gRat = gB2.length ? med(gS) / Math.max(1, med(gB2)) : 0, stV = Math.sqrt(Math.max(ev0, 0)) / L;
        if (o.bdLog) o.bdLog.push(['cand', sx, sy, Math.round(L), Math.round(conV * 100) / 100, Math.round(gRat * 100) / 100, Math.round(stV * 1000) / 1000, nHit, nSt]);
        if (!bq.length || med(qs) - med(bq) < o.bdCon) continue;
        for (m = 0; m < mk.length; m++) KEEP[mk[m]] = 1;
        if (o.bdLog) o.bdLog.push([sx, sy, Math.round(L), mk.length, thin ? 1 : 0, Math.round(ed * 100) / 100, endB ? 1 : 0, Math.round(d0x * 100) / 100, Math.round(d0y * 100) / 100, hit, tot]);
      }
      // 戻す：筋は不透明に、そのまわり 1 画素は半分
      for (i = 0; i < n; i++) if (KEEP[i] && alpha[i] < 1) { alpha[i] = 1; bdN++; }
      for (y = 1; y < h - 1; y++) for (x = 1; x < w - 1; x++) { i = y * w + x; if (KEEP[i] || alpha[i] >= 0.5) continue;
        if (KEEP[i - 1] || KEEP[i + 1] || KEEP[i - w] || KEEP[i + w]) alpha[i] = Math.max(alpha[i], 0.5); }
      return bdN;
    })();
    yield ['so', 1, 'fd'];
    // 5f) 残った天井の折り目を外す。人の細い所（太い所から離れた所）の塊のうち、
    //     写真の上の方（fdY より上）にあり、まっすぐで長く、色が背景と同じ緑みで（灰色の刃ではない）、背景より暗い物だけ
    var fdN = 0;
    if (o.fdOn) fdN = (function () { var i, x, y, cnt = 0;
      var PSf = new Float32Array(n); for (i = 0; i < n; i++) PSf[i] = alpha[i] > 0.5 ? 1 : 0;
      var rT = Math.max(2, Math.round(4 * kS)), THK = boxMean(PSf, w, h, rT), TK = new Float32Array(n);
      for (i = 0; i < n; i++) TK[i] = THK[i] > 0.999 ? 1 : 0;
      var NR = boxMean(TK, w, h, rT + 2), TN = new Uint8Array(n);
      for (i = 0; i < n; i++) TN[i] = PSf[i] && NR[i] <= 0 ? 1 : 0;
      var LB = label(TN, w, h), nb = LB.sizes.length, sx = new Float64Array(nb), sy = new Float64Array(nb), sxx = new Float64Array(nb), syy = new Float64Array(nb), sxy = new Float64Array(nb),
        x0 = new Int32Array(nb).fill(w), x1 = new Int32Array(nb).fill(-1), y0 = new Int32Array(nb).fill(h), y1 = new Int32Array(nb).fill(-1), sR = new Float64Array(nb), sG = new Float64Array(nb), sB = new Float64Array(nb);
      for (i = 0; i < n; i++) { var l = LB.lab[i]; if (!l) continue; x = i % w; y = (i - x) / w;
        sx[l] += x; sy[l] += y; sxx[l] += x * x; syy[l] += y * y; sxy[l] += x * y; if (x < x0[l]) x0[l] = x; if (x > x1[l]) x1[l] = x; if (y < y0[l]) y0[l] = y; if (y > y1[l]) y1[l] = y;
        sR[l] += d[i * 4]; sG[l] += d[i * 4 + 1]; sB[l] += d[i * 4 + 2]; }
      var kill = new Uint8Array(nb), sat = function (r, g, b) { return (g - Math.max(r, b)) / (g + 1); };
      for (var q = 1; q < nb; q++) { var c = LB.sizes[q]; if (c < 15) continue;
        var L = Math.max(x1[q] - x0[q], y1[q] - y0[q]); if (L < o.fdMin * kS) continue;
        var mx = sx[q] / c, my = sy[q] / c; if (my > o.fdY * h) continue;
        var vxx = sxx[q] / c - mx * mx, vyy = syy[q] / c - my * my, vxy = sxy[q] / c - mx * my, ev0 = (vxx + vyy) / 2 - Math.sqrt(((vxx - vyy) / 2) * ((vxx - vyy) / 2) + vxy * vxy);
        if (Math.sqrt(Math.max(ev0, 0)) / L > o.fdSt) continue;
        // 近くの背景（人でない所）の色
        var bR = [], bG = [], bB = [], bQ = [], X0 = Math.max(0, x0[q] - 25), X1 = Math.min(w - 1, x1[q] + 25), Y0 = Math.max(0, y0[q] - 25), Y1 = Math.min(h - 1, y1[q] + 25);
        for (y = Y0; y <= Y1; y += 2) for (x = X0; x <= X1; x += 2) { i = y * w + x; if (PSf[i]) continue; bR.push(d[i * 4]); bG.push(d[i * 4 + 1]); bB.push(d[i * 4 + 2]); bQ.push((d[i * 4] + 1) / (d[i * 4 + 1] + 1)); }
        if (bG.length < 20) continue;
        var med = function (A) { A.sort(function (a1, a2) { return a1 - a2; }); return A[A.length >> 1]; };
        var mR = sR[q] / c, mG = sG[q] / c, mB = sB[q] / c, gR = med(bR), gG = med(bG), gB = med(bB), gQ = med(bQ);
        // R/G の中央値は、塊の画素を数え直して出す
        var qq = []; for (y = y0[q]; y <= y1[q]; y++) for (x = x0[q]; x <= x1[q]; x++) { i = y * w + x; if (LB.lab[i] === q) qq.push((d[i * 4] + 1) / (d[i * 4 + 1] + 1)); }
        if (med(qq) - gQ > o.fdCon) continue;                 // 灰色の刃（背景より赤みが強い）は残す
        if (sat(mR, mG, mB) < sat(gR, gG, gB) - 0.05) continue; // 緑みが背景より弱い物（服・髪）は残す
        if (mG > o.fdDark * gG) continue;                     // 背景より暗い物だけ
        kill[q] = 1; }
      for (i = 0; i < n; i++) if (LB.lab[i] && kill[LB.lab[i]]) { alpha[i] = 0; cnt++; if (aiM) aiM[i] = 0; }
      return cnt; })();
    yield ['so', 1, 'fb'];
    // 5g) 小さな残り：AI が人でないと言う所の
    //     ①床の明るい灰色の塊（写真の下 fbY より下・人から fbFar 画素より離れた・明るく色の薄い所）。光る刀も消してしまうので今は使わない（fbGrayOn: 0）
    //     ②人から離れて浮いた塊（AI の人を含まない）で上の方にあり、色が背景と同じ（灰色の刃ではない）物＝天井の折り目のかけら
    var fbN = 0;
    if (o.fbOn && o.person && o.person.P && o.person.P.length === n) fbN = (function () { var i, x, y, cnt = 0, PQ = o.person.P;
      var dA = o.fbGrayOn ? new Float32Array(n) : null; if (dA) { for (i = 0; i < n; i++) dA[i] = PQ[i] > o.aiTh ? 0 : 1e6;
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) { i = y * w + x; var u = dA[i]; if (x > 0 && dA[i - 1] + 1 < u) u = dA[i - 1] + 1; if (y > 0 && dA[i - w] + 1 < u) u = dA[i - w] + 1; dA[i] = u; }
      for (y = h - 1; y >= 0; y--) for (x = w - 1; x >= 0; x--) { i = y * w + x; var v = dA[i]; if (x < w - 1 && dA[i + 1] + 1 < v) v = dA[i + 1] + 1; if (y < h - 1 && dA[i + w] + 1 < v) v = dA[i + w] + 1; dA[i] = v; } }
      var far = o.fbFar * kS;
      if (o.fbGrayOn) for (y = Math.floor(o.fbY * h); y < h; y++) for (x = 0; x < w; x++) { i = y * w + x; if (alpha[i] <= 0.02 || PQ[i] >= o.fbP || dA[i] <= far) continue;
        var r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], mn = Math.min(r, g, b), mx = Math.max(r, g, b);
        if (mn > o.fbBright && mx - mn < o.fbGray) { alpha[i] = 0; cnt++; if (aiM) aiM[i] = 0; } }
      // ②浮いた塊
      var M = new Uint8Array(n); for (i = 0; i < n; i++) M[i] = alpha[i] > 0.5 ? 1 : 0;
      var LB = label(M, w, h), nb = LB.sizes.length, big = 0, mxP = new Float32Array(nb), sy2 = new Float64Array(nb), qS = new Float64Array(nb);
      for (var q = 1; q < nb; q++) if (LB.sizes[q] > big) big = LB.sizes[q];
      var cR = new Float64Array(nb), cG = new Float64Array(nb), cB = new Float64Array(nb), bx0 = new Int32Array(nb).fill(w), bx1 = new Int32Array(nb).fill(-1), by0 = new Int32Array(nb).fill(h), by1 = new Int32Array(nb).fill(-1);
      for (i = 0; i < n; i++) { var l = LB.lab[i]; if (!l) continue; if (PQ[i] > mxP[l]) mxP[l] = PQ[i]; var yl = (i / w) | 0, xl = i - yl * w; sy2[l] += yl; qS[l] += (d[i * 4] + 1) / (d[i * 4 + 1] + 1); cR[l] += d[i * 4]; cG[l] += d[i * 4 + 1]; cB[l] += d[i * 4 + 2];
        if (xl < bx0[l]) bx0[l] = xl; if (xl > bx1[l]) bx1[l] = xl; if (yl < by0[l]) by0[l] = yl; if (yl > by1[l]) by1[l] = yl; }
      // 背景の R/G（写真全体の人でない所の平均）
      var bS = 0, bC = 0; for (i = 0; i < n; i += 7) if (!M[i] && PQ[i] < 0.1) { bS += (d[i * 4] + 1) / (d[i * 4 + 1] + 1); bC++; }
      var bQ = bC ? bS / bC : 0, kill = new Uint8Array(nb);
      for (q = 1; q < nb; q++) { var c = LB.sizes[q]; if (c >= o.fbFloat * big) continue;
        // ③ 浮いた塊のうち、AI が人とはっきり言わず（P が fbP3 より小さい）、背景よりはっきり緑の物（R/G が背景より fbDarkQ 以上低い暗い緑、
        //    または G が R・B の大きい方より fbGreen 以上大きい明るい緑）は、写真のどこにあっても外す（天井の折り目のかけら・床の点）
        if (mxP[q] < o.fbP3) { var gq = cG[q] / c - Math.max(cR[q], cB[q]) / c;
          if (qS[q] / c - bQ < -o.fbDarkQ) { kill[q] = 1; continue; }
          if (gq > o.fbGreen) { // 明るい緑：近くの背景と同じくらい緑の時だけ（緑を映した刀のかけらは、近くの背景より緑みが弱い）
            var gs = [], X0 = Math.max(0, bx0[q] - 25), X1 = Math.min(w - 1, bx1[q] + 25), Y0 = Math.max(0, by0[q] - 25), Y1 = Math.min(h - 1, by1[q] + 25);
            for (var yb = Y0; yb <= Y1; yb += 2) for (var xb = X0; xb <= X1; xb += 2) { var ib = yb * w + xb; if (M[ib]) continue; gs.push(d[ib * 4 + 1] - Math.max(d[ib * 4], d[ib * 4 + 2])); }
            if (gs.length >= 20) { gs.sort(function (a1, a2) { return a1 - a2; }); if (gq >= gs[gs.length >> 1] - o.fbGreenTol) { kill[q] = 1; continue; } } } }
        if (mxP[q] >= 0.2) continue;
        if (sy2[q] / c > o.fdY * h) continue; if (qS[q] / c - bQ > o.fdCon) continue; kill[q] = 1; }
      for (i = 0; i < n; i++) if (LB.lab[i] && kill[LB.lab[i]]) { alpha[i] = 0; cnt++; if (aiM) aiM[i] = 0; }
      return cnt; })();
    // 5h) 形で刃を戻す（色でなく形）。緑を映した刃は色が背景とほぼ同じで、色の段では戻らない（22・32）。
    //     背景より暗い所（G が近くの背景より sbT 以上低い）のうち、手（人の太い所）から出て、まっすぐ（少し曲がってよい）で、
    //     太さがほぼ同じ細長い帯を、人の縁から外へたどる。戻すのは：長さ sbMin 以上・途切れが少ない・先は背景で終わる（写真の端まで行かない・先の向こうに線が続かない）・
    //     先へ行くほど太くならない・人の向こう側に同じ線が続かない（天井の折り目は人の後ろを通って続く）・縁がくっきり（幕のたるみの影は縁がぼやける）
    //     sbAI：刃が天井の折り目の暗い帯と重なる所は、背景より暗く見えない（23）。1回目で何も戻らなかった時だけ、AI が人とした所（今は人でない所）も帯としてたどる。
    //     ただし縁のくっきりさは、AI で足した所を除いた暗い所だけで測る（AI の所の縁はぼやけるため）
    var sbN = 0, SBK = null;
    if (o.sbOn) sbN = (function () { var i, x, y, j, cnt = 0, MX = Math.max(w, h);
      var PS = new Uint8Array(n), Wf = new Float32Array(n), GW = new Float32Array(n);
      for (i = 0; i < n; i++) { PS[i] = alpha[i] > 0.5 ? 1 : 0; Wf[i] = PS[i] ? 0 : 1; GW[i] = Wf[i] * d[i * 4 + 1]; }
      var rB = Math.max(4, Math.round(30 * kS)), mW = boxMean(Wf, w, h, rB), mG = boxMean(GW, w, h, rB), DK = new Float32Array(n), DM = new Uint8Array(n);
      for (i = 0; i < n; i++) { if (PS[i] || mW[i] < 1e-4) continue; var bgv = mG[i] / mW[i]; DK[i] = (bgv - d[i * 4 + 1]) / Math.max(bgv, 1); DM[i] = DK[i] > o.sbT ? 1 : 0; }
      var AIX = new Uint8Array(n), NA = null, useAI = false;
      var PSf = new Float32Array(n); for (i = 0; i < n; i++) PSf[i] = PS[i];
      var rT = Math.max(2, Math.round(o.sbThick * kS)), THK = boxMean(PSf, w, h, rT), TK = new Float32Array(n);
      for (i = 0; i < n; i++) TK[i] = THK[i] > 0.999 ? 1 : 0;
      var NT = boxMean(TK, w, h, rT + 6), KEEP = new Uint8Array(n), wmax = Math.round(60 * kS), STP = 2 * kS;
      var dm = function (X, Y) { X = Math.round(X); Y = Math.round(Y); return X >= 0 && Y >= 0 && X < w && Y < h && DM[Y * w + X] === 1; };
      var ps = function (X, Y) { X = X | 0; Y = Y | 0; return X >= 0 && Y >= 0 && X < w && Y < h && PS[Y * w + X] === 1; };
      var med = function (A) { var B = A.slice().sort(function (p1, p2) { return p1 - p2; }); return B.length ? B[B.length >> 1] : 0; };
      var gAt = function (X, Y) { X = Math.min(w - 1, Math.max(0, Math.round(X))); Y = Math.min(h - 1, Math.max(0, Math.round(Y))); return d[(Y * w + X) * 4 + 1]; };
      // 1回目は暗い所だけでたどる（22・32 はここで戻る）。1回目で何も戻らなかった時だけ、2回目に AI の所も足してたどる（23）。
      // 2回目は AI で足した所の近くから出る物だけ見る（速さのため）。1回目で戻った写真は 2回目をしない（AI の所で帯が太って外れることがあるため・22）
      for (var pass = 0; pass < 2; pass++) {
      if (pass === 1) { var anyK = false; for (i = 0; i < n && !anyK; i++) if (KEEP[i]) anyK = true;
        if (anyK || !(o.sbAI && o.person && o.person.P && o.person.P.length === n)) break;
        // 人のふちに沿った薄い所（AI の人の形は切り抜きより少し太い）から出る物は見ない。人から rF2 画素より離れた AI の所が sbAIMin 画素より少なければ、2回目はしない
        var rF2 = Math.max(2, Math.round(8 * kS)), PN = boxMean(PSf, w, h, rF2), FAR = new Uint8Array(n), nA = 0;
        for (i = 0; i < n; i++) if (!PS[i] && o.person.P[i] > o.aiTh && !DM[i]) { DM[i] = 1; AIX[i] = 1; if (PN[i] < 0.02) { FAR[i] = 1; nA++; } }
        if (nA < o.sbAIMin * kS * kS) break; NA = boxMean(FAR, w, h, rT + 6 + rF2); useAI = true; }
      var ns = 0;
      for (var s0 = 0; s0 < n; s0++) {
        if (!PS[s0] || NT[s0] <= 0 || (useAI && NA[s0] <= 0)) continue; var sx = s0 % w, sy = (s0 - sx) / w;
        if (!((sx > 0 && !PS[s0 - 1]) || (sx < w - 1 && !PS[s0 + 1]) || (sy > 0 && !PS[s0 - w]) || (sy < h - 1 && !PS[s0 + w]))) continue;
        if ((ns++) % 3) continue;
        for (var ag = 0; ag < 360; ag += 3) { var dx = Math.cos(ag * Math.PI / 180), dy = Math.sin(ag * Math.PI / 180), ok = 0, c = 0, r;
          for (r = 6; r <= 40; r += 3) { var X = sx + dx * r, Y = sy + dy * r; if (!(X >= 0 && Y >= 0 && X < w - 0.5 && Y < h - 0.5)) break; c++; ok += dm(X, Y) ? 1 : 0; }
          if (c < 12 || ok < c - 1) continue; var RJ = function (why) { if (o.sbRej) o.sbRej.push([sx, sy, ag, why, Math.round(L), ws.length, good, tot, end].concat([].slice.call(arguments, 1))); };
          if (KEEP[Math.round(sy + dy * 20) * w + Math.round(sx + dx * 20)]) continue;
          // たどる
          var cx = sx, cy = sy, L = 0, gap = 0, good = 0, tot = 0, end = 0, ws = [], xs = [], ys = [], ua = [], ub = [], ex = dx, ey = dy;
          for (;;) { var nx = cx + ex * STP, ny = cy + ey * STP;
            if (nx < 3 || ny < 3 || nx > w - 4 || ny > h - 4) { end = 1; break; }
            var px = -ey, py = ex, best = 99, k, a, b;
            for (k = 0; k < 5 && best === 99; k++) { if (dm(nx + px * k, ny + py * k)) best = k; else if (dm(nx - px * k, ny - py * k)) best = -k; }
            tot++;
            if (best === 99) { if (ps(nx + 0.5, ny + 0.5)) { end = 2; break; } gap++; cx = nx; cy = ny; L += STP; if (gap > 3) { end = 3; break; } continue; }
            a = best; b = best; while (a - 1 > -wmax && dm(nx + px * (a - 1), ny + py * (a - 1))) a--; while (b + 1 < wmax && dm(nx + px * (b + 1), ny + py * (b + 1))) b++;
            var md = (a + b) / 2; gap = 0; good++; ws.push(b - a + 1); xs.push(nx); ys.push(ny); ua.push(a); ub.push(b);
            if (ws.length > 1500) { end = 4; break; }
            var tx = nx + px * md * 0.5, ty = ny + py * md * 0.5, qx = tx - cx, qy = ty - cy, ql = Math.hypot(qx, qy) || 1;
            ex = 0.8 * ex + 0.2 * qx / ql; ey = 0.8 * ey + 0.2 * qy / ql; ql = Math.hypot(ex, ey); ex /= ql; ey /= ql; cx = tx; cy = ty; L += STP; }
          if (end !== 3 || L < o.sbMin * kS || ws.length < 10 || good / tot < o.sbFill) { RJ('trace'); continue; }
          var mw = med(ws), n3 = Math.floor(ws.length / 3), mean = 0, sd = 0;
          for (k = 0; k < ws.length; k++) mean += ws[k]; mean /= ws.length; for (k = 0; k < ws.length; k++) sd += (ws[k] - mean) * (ws[k] - mean); sd = Math.sqrt(sd / ws.length);
          // 根元（手のすぐ先）は、AI が人とした所が刃より広く付くことがある（23）。太さのばらつきは、根元の 1/3 を除いて測る
          if (useAI && n3 >= 3) { var wsT = ws.slice(n3), mT = 0, sT = 0; for (k = 0; k < wsT.length; k++) mT += wsT[k]; mT /= wsT.length; for (k = 0; k < wsT.length; k++) sT += (wsT[k] - mT) * (wsT[k] - mT); sd = Math.sqrt(sT / wsT.length); mw = med(wsT); }
          var tw = med(ws.slice(ws.length - n3)) / Math.max(1, med(ws.slice(0, n3))), cv = sd / Math.max(mw, 1), turn = Math.acos(Math.max(-1, Math.min(1, dx * ex + dy * ey))) * 180 / Math.PI;
          if (mw < 6 * kS || mw > 45 * kS || tw > 1.3 || cv > 0.45 || turn > o.sbTurn) { RJ('shape', mw, tw, cv, turn); continue; }
          // 人の向こう側に同じ線が続くか
          var bx = sx, by = sy, t2 = 0; while (t2 < 0.6 * MX) { bx -= dx * 2; by -= dy * 2; t2 += 2; if (!ps(bx, by)) break; }
          var bh = 0, bt = 0; for (var u = 0; u < 60 * kS; u += 2) { var X2 = bx - dx * u, Y2 = by - dy * u; if (!(X2 >= 0 && Y2 >= 0 && X2 < w && Y2 < h) || ps(X2, Y2)) break; bt++; bh += dm(X2, Y2) ? 1 : 0; }
          if (bt >= 8 && bh > 0.5 * bt) { RJ('behind', bh, bt); continue; }
          // 先の向こうに線が続くか（折り目は先へ続く・刃の先の向こうは背景だけ）
          var fx = xs[xs.length - 1], fy = ys[ys.length - 1], fa = 0, ft = 0, rr = Math.max(6, Math.round(mw));
          for (u = Math.round(14 * kS); u < 220 * kS; u += 2) { var X3 = fx + ex * u, Y3 = fy + ey * u; if (!(X3 >= 0 && Y3 >= 0 && X3 < w && Y3 < h)) break; ft++;
            for (var v = -rr; v <= rr; v += 2) if (dm(X3 - ey * v, Y3 + ex * v)) { fa++; break; } }
          if (fa > o.sbAfter * Math.max(ft, 1)) { RJ('after', fa, ft); continue; }
          // 帯の画素（各段の暗い幅）
          var BAND = [];
          for (k = 0; k < ws.length; k++) { var k0 = Math.max(0, k - 1), k1 = Math.min(ws.length - 1, k + 1), pvx = -(ys[k1] - ys[k0]), pvy = xs[k1] - xs[k0], pn = Math.hypot(pvx, pvy) || 1; pvx /= pn; pvy /= pn;
            for (var uu = ua[k]; uu <= ub[k]; uu += 0.5) { var X4 = Math.round(xs[k] + pvx * uu), Y4 = Math.round(ys[k] + pvy * uu); if (X4 >= 0 && Y4 >= 0 && X4 < w && Y4 < h && !PS[Y4 * w + X4]) BAND.push(Y4 * w + X4); } }
          if (!BAND.length) continue;
          // 帯から、少し薄い暗さ（sbT2）の所へ、帯のすぐ近く（6 画素以内）まで広げる（刃の明るい縁まで入れる）。帯を囲む四角の中だけで計算
          var X0 = w, X1 = 0, Y0 = h, Y1 = 0;
          for (k = 0; k < BAND.length; k++) { var bxk = BAND[k] % w, byk = (BAND[k] - bxk) / w; if (bxk < X0) X0 = bxk; if (bxk > X1) X1 = bxk; if (byk < Y0) Y0 = byk; if (byk > Y1) Y1 = byk; }
          var mg = Math.round(14 * kS) + 4; X0 = Math.max(1, X0 - mg); Y0 = Math.max(1, Y0 - mg); X1 = Math.min(w - 2, X1 + mg); Y1 = Math.min(h - 2, Y1 + mg);
          var LW = X1 - X0 + 1, LH = Y1 - Y0 + 1, LN = LW * LH, DB = new Float32Array(LN).fill(1e6), RG = new Uint8Array(LN);
          var dist = function (D) { var xx, yy, jj, vv; for (yy = 0; yy < LH; yy++) for (xx = 0; xx < LW; xx++) { jj = yy * LW + xx; vv = D[jj]; if (xx > 0 && D[jj - 1] + 1 < vv) vv = D[jj - 1] + 1; if (yy > 0 && D[jj - LW] + 1 < vv) vv = D[jj - LW] + 1; D[jj] = vv; }
            for (yy = LH - 1; yy >= 0; yy--) for (xx = LW - 1; xx >= 0; xx--) { jj = yy * LW + xx; vv = D[jj]; if (xx < LW - 1 && D[jj + 1] + 1 < vv) vv = D[jj + 1] + 1; if (yy < LH - 1 && D[jj + LW] + 1 < vv) vv = D[jj + LW] + 1; D[jj] = vv; } };
          var LI = function (g) { var gx = g % w; return ((g - gx) / w - Y0) * LW + gx - X0; }, GI = function (l) { var lx = l % LW; return ((l - lx) / LW + Y0) * w + lx + X0; };
          for (k = 0; k < BAND.length; k++) { DB[LI(BAND[k])] = 0; RG[LI(BAND[k])] = 1; }
          dist(DB);
          var st = []; for (k = 0; k < LN; k++) if (RG[k]) st.push(k);
          var gr = Math.max(2, Math.round(6 * kS));
          while (st.length) { var l0 = st.pop(), lx0 = l0 % LW, ly0 = (l0 - lx0) / LW;
            var nb = [lx0 > 0 ? l0 - 1 : -1, lx0 < LW - 1 ? l0 + 1 : -1, ly0 > 0 ? l0 - LW : -1, ly0 < LH - 1 ? l0 + LW : -1];
            for (var q = 0; q < 4; q++) { var l1 = nb[q]; if (l1 < 0 || RG[l1] || DB[l1] > gr) continue; var g1 = GI(l1); if (PS[g1] || DK[g1] <= o.sbT2) continue; RG[l1] = 1; st.push(l1); } }
          // 縁のくっきりさ：広げた帯の縁の G の傾き（3×3 でならして 4 画素の差）の中央 ÷ 少し外（4〜6 画素）の背景の傾きの中央
          var DR = new Float32Array(LN); for (k = 0; k < LN; k++) DR[k] = RG[k] ? 0 : 1e6; dist(DR);
          var gS = function (g) { var gx = g % w, gy = (g - gx) / w, sm = function (X, Y) { X = Math.min(w - 2, Math.max(1, X)); Y = Math.min(h - 2, Math.max(1, Y)); var t = 0;
              for (var yy = Y - 1; yy <= Y + 1; yy++) for (var xx = X - 1; xx <= X + 1; xx++) t += d[(yy * w + xx) * 4 + 1]; return t / 9; };
            return Math.abs(sm(gx + 2, gy) - sm(gx - 2, gy)) + Math.abs(sm(gx, gy + 2) - sm(gx, gy - 2)); };
          var eg = [], rg = [];
          for (k = 0; k < LN; k++) { var lx = k % LW, ly = (k - lx) / LW; if (lx === 0 || ly === 0 || lx === LW - 1 || ly === LH - 1) continue; var g2 = GI(k);
            if (RG[k] && !AIX[g2]) { if ((!RG[k - 1] && !PS[g2 - 1]) || (!RG[k + 1] && !PS[g2 + 1]) || (!RG[k - LW] && !PS[g2 - w]) || (!RG[k + LW] && !PS[g2 + w])) eg.push(gS(g2)); }
            else if (!PS[g2] && DR[k] >= 4 && DR[k] <= 6) rg.push(gS(g2)); }
          var shp = eg.length && rg.length ? med(eg) / (med(rg) + 1) : 0;
          if (o.sbLog) o.sbLog.push([sx, sy, ag, Math.round(L), mw, Math.round(tw * 100) / 100, Math.round(cv * 100) / 100, Math.round(turn), Math.round(fa / Math.max(ft, 1) * 100) / 100, Math.round(shp * 100) / 100]);
          if (shp < o.sbSharp) continue;
          if (useAI && o.sbFit && ws.length >= 15) { // 2回目（AI の所も使った時）は、帯の形をそろえて戻す（sbFit）
            // 刃の両ふちを、根元の 1/3 を除いた所から 2 次の線で当てはめる。背のふち（まっすぐ）と刃文のふち（ぎざぎざ）を、それぞれ区切りごとの外側寄り（20%・80%）の値で取り、
            // その間を塗る。ふちのぎざぎざ（刃文の明るい所が帯から欠けた所）・根元の小さな穴を埋め、帯の外へはみ出した折り目の細い帯を落とす
            var P0x = xs[0], P0y = ys[0], Lx = xs[ws.length - 1] - P0x, Ly = ys[ws.length - 1] - P0y, Ln = Math.hypot(Lx, Ly) || 1, axx = Lx / Ln, axy = Ly / Ln, nxx = -axy, nxy = axx;
            var E1 = [], E2 = [];
            for (k = n3; k < ws.length; k++) { var k0b = Math.max(0, k - 1), k1b = Math.min(ws.length - 1, k + 1), qx = -(ys[k1b] - ys[k0b]), qy = xs[k1b] - xs[k0b], qn = Math.hypot(qx, qy) || 1; qx /= qn; qy /= qn;
              var e1x = xs[k] + qx * (ua[k] - 0.5) - P0x, e1y = ys[k] + qy * (ua[k] - 0.5) - P0y, e2x = xs[k] + qx * (ub[k] + 0.5) - P0x, e2y = ys[k] + qy * (ub[k] + 0.5) - P0y;
              E1.push([e1x * axx + e1y * axy, e1x * nxx + e1y * nxy]); E2.push([e2x * axx + e2y * axy, e2x * nxx + e2y * nxy]); }
            var fitE = function (E, lowSide) { var NS = 6, tA = E[0][0], tB = E[E.length - 1][0], pts = [], si;
              for (si = 0; si < NS; si++) { var ta = tA + (tB - tA) * si / NS, tb = tA + (tB - tA) * (si + 1) / NS, vv = [], tt = 0;
                for (var e = 0; e < E.length; e++) if ((E[e][0] - ta) * (E[e][0] - tb) <= 0) { vv.push(E[e][1]); tt += E[e][0]; }
                if (vv.length < 3) continue; vv.sort(function (p1, p2) { return p1 - p2; }); pts.push([tt / vv.length, vv[Math.floor((vv.length - 1) * (lowSide ? 0.2 : 0.8))]]); }
              if (pts.length < 3) return null;
              // 2 次の最小二乗（t を 1/100 にして解く）
              var S0 = 0, S1 = 0, S2 = 0, S3 = 0, S4 = 0, T0 = 0, T1 = 0, T2 = 0;
              for (si = 0; si < pts.length; si++) { var tq = pts[si][0] / 100, sv = pts[si][1]; S0++; S1 += tq; S2 += tq * tq; S3 += tq * tq * tq; S4 += tq * tq * tq * tq; T0 += sv; T1 += sv * tq; T2 += sv * tq * tq; }
              var det = S0 * (S2 * S4 - S3 * S3) - S1 * (S1 * S4 - S3 * S2) + S2 * (S1 * S3 - S2 * S2); if (Math.abs(det) < 1e-9) return null;
              var c0 = (T0 * (S2 * S4 - S3 * S3) - S1 * (T1 * S4 - S3 * T2) + S2 * (T1 * S3 - S2 * T2)) / det,
                c1 = (S0 * (T1 * S4 - T2 * S3) - T0 * (S1 * S4 - S3 * S2) + S2 * (S1 * T2 - T1 * S2)) / det,
                c2 = (S0 * (S2 * T2 - S3 * T1) - S1 * (S1 * T2 - T1 * S2) + T0 * (S1 * S3 - S2 * S2)) / det;
              return function (t) { var tq = t / 100; return c0 + c1 * tq + c2 * tq * tq; }; };
            var lo1 = 0; for (k = 0; k < E1.length; k++) lo1 += E1[k][1] - E2[k][1];
            var fA = fitE(E1, lo1 < 0), fB = fitE(E2, lo1 >= 0), tEnd = E1.length ? Math.max(E1[E1.length - 1][0], E2[E2.length - 1][0]) : 0;
            if (fA && fB) { var tipT = tEnd - 3 * mw, X0b = w, X1b = 0, Y0b = h, Y1b = 0, cxk, cyk;
              for (k = 0; k < xs.length; k++) { if (xs[k] < X0b) X0b = xs[k]; if (xs[k] > X1b) X1b = xs[k]; if (ys[k] < Y0b) Y0b = ys[k]; if (ys[k] > Y1b) Y1b = ys[k]; }
              if (sx < X0b) X0b = sx; if (sx > X1b) X1b = sx; if (sy < Y0b) Y0b = sy; if (sy > Y1b) Y1b = sy;
              var mg2 = Math.round(wmax) + 2; X0b = Math.max(0, Math.floor(X0b - mg2)); Y0b = Math.max(0, Math.floor(Y0b - mg2)); X1b = Math.min(w - 1, Math.ceil(X1b + mg2)); Y1b = Math.min(h - 1, Math.ceil(Y1b + mg2));
              var t00 = (sx - P0x) * axx + (sy - P0y) * axy;
              for (cyk = Y0b; cyk <= Y1b; cyk++) for (cxk = X0b; cxk <= X1b; cxk++) { var gi2 = cyk * w + cxk; if (PS[gi2]) continue;
                var tv = (cxk - P0x) * axx + (cyk - P0y) * axy, sv2 = (cxk - P0x) * nxx + (cyk - P0y) * nxy; if (tv < t00 - 2 || tv > tEnd + 1) continue;
                var sa = fA(Math.max(tv, E1[0][0] * 0)), sb2 = fB(Math.max(tv, 0)), slo = Math.min(sa, sb2), shi = Math.max(sa, sb2);
                if (sv2 < slo || sv2 > shi) continue;
                var lI = (cxk >= X0 && cxk <= X1 && cyk >= Y0 && cyk <= Y1) ? (cyk - Y0) * LW + cxk - X0 : -1;
                if (tv > tipT && !(lI >= 0 && RG[lI])) continue; // 刃の先（切っ先）は、元の帯の形のまま
                KEEP[gi2] = 1; } }
            else for (k = 0; k < LN; k++) if (RG[k]) KEEP[GI(k)] = 1;
          } else for (k = 0; k < LN; k++) if (RG[k]) KEEP[GI(k)] = 1;
        }
      }
      }
      for (i = 0; i < n; i++) if (KEEP[i] && alpha[i] < 1) { alpha[i] = 1; cnt++; }
      for (y = 1; y < h - 1; y++) for (x = 1; x < w - 1; x++) { i = y * w + x; if (KEEP[i] || alpha[i] >= 0.5) continue;
        if (KEEP[i - 1] || KEEP[i + 1] || KEEP[i - w] || KEEP[i + w]) alpha[i] = Math.max(alpha[i], 0.5); }
      SBK = KEEP; return cnt; })();
    // 5i) 手に付いた天井の折り目のかけら（23）。5f は細い所だけ・5g は人から離れた塊だけを見るので、手にくっついた太いかけらは残っていた。
    //     AI がはっきり人でないと言う所（P が sfP より小さい）で、人として残っている画素のうち、形で戻した刃（5h）を除き、
    //     色が近くの背景と同じ（R/G の差が fdCon 以下・緑みが背景より 0.05 以上弱くない＝灰色の刃・服・髪・紐ではない）画素を集め、
    //     sfMin 画素より大きく、写真の上の方（sfY より上）にある塊を外す。画素ごとに見るのは、かけらが刀の紐とつながっているため
    var sfN = 0;
    if (o.sfOn && o.person && o.person.P && o.person.P.length === n) sfN = (function () { var i, cnt = 0, PQ = o.person.P, rB = Math.max(4, Math.round(30 * kS));
      // 近くの背景の色は、4 画素ごとに間引いた絵で平均する（速さのため。窓は 30 画素と広いので、間引いても変わらない）
      var g = 4, gw = Math.ceil(w / g), gh = Math.ceil(h / g), gn = gw * gh, Wb = new Float32Array(gn), Qb = new Float32Array(gn), Sb = new Float32Array(gn), q8, s8, x, y, j, M = new Uint8Array(n);
      for (y = 0; y < gh; y++) for (x = 0; x < gw; x++) { i = Math.min(h - 1, y * g) * w + Math.min(w - 1, x * g); j = y * gw + x;
        if (alpha[i] <= 0.5) { Wb[j] = 1; Qb[j] = (d[i * 4] + 1) / (d[i * 4 + 1] + 1); Sb[j] = (d[i * 4 + 1] - Math.max(d[i * 4], d[i * 4 + 2])) / (d[i * 4 + 1] + 1); } }
      var rg = Math.max(1, Math.round(rB / g)), mWb = boxMean(Wb, gw, gh, rg), mQb = boxMean(Qb, gw, gh, rg), mSb = boxMean(Sb, gw, gh, rg);
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) { i = y * w + x; if (alpha[i] <= 0.5 || PQ[i] >= o.sfP || (SBK && SBK[i])) continue;
        j = ((y / g) | 0) * gw + ((x / g) | 0); if (mWb[j] < 0.05) continue;
        q8 = (d[i * 4] + 1) / (d[i * 4 + 1] + 1); s8 = (d[i * 4 + 1] - Math.max(d[i * 4], d[i * 4 + 2])) / (d[i * 4 + 1] + 1);
        if ((q8 - mQb[j] / mWb[j] <= o.fdCon && s8 >= mSb[j] / mWb[j] - 0.05) || (s8 >= o.sfGreen && q8 <= o.sfGreenQ)) M[i] = 1; } // 光の当たった明るい緑の折り目は、近くの暗い緑より R/G が高いので、はっきり緑（sfGreen 以上・R/G が sfGreenQ 以下）でも拾う
      var LB = label(M, w, h), nb = LB.sizes.length, sY = new Float64Array(nb), sX = new Float64Array(nb), sXX = new Float64Array(nb), sYY = new Float64Array(nb), sXY = new Float64Array(nb), kill = new Uint8Array(nb);
      for (i = 0; i < n; i++) { var lq = LB.lab[i]; if (!lq) continue; var yq = (i / w) | 0, xq = i - yq * w; sY[lq] += yq; sX[lq] += xq; sYY[lq] += yq * yq; sXX[lq] += xq * xq; sXY[lq] += xq * yq; }
      for (var q = 1; q < nb; q++) { var c = LB.sizes[q], mx = sX[q] / c, my = sY[q] / c, vxx = sXX[q] / c - mx * mx, vyy = sYY[q] / c - my * my, vxy = sXY[q] / c - mx * my,
          th = Math.sqrt(Math.max(0, (vxx + vyy) / 2 - Math.sqrt(((vxx - vyy) / 2) * ((vxx - vyy) / 2) + vxy * vxy))); // 塊の太さ（短い向きの広がり）
        if (o.sfLog && c >= 50) o.sfLog.push([q, c, Math.round(mx), Math.round(my), Math.round(th * 10) / 10]);
        if (c < o.sfMin * kS * kS || my > o.sfY * h) continue;
        if (th < o.sfThick * kS) continue; // 細長い物（緑を映した刀の刃）は残す。23 のかけらは太い塊
        kill[q] = 1; }
      var any = 0; for (q = 1; q < nb; q++) if (kill[q]) any = 1;
      if (any) { var KL = new Float32Array(n); for (i = 0; i < n; i++) if (LB.lab[i] && kill[LB.lab[i]]) KL[i] = 1; var KN = boxMean(KL, w, h, 2); // 外した塊のまわり 2 画素の半透明のふち（細い線になって残る）も、AI が人でないと言う所なら外す
        for (i = 0; i < n; i++) if (KN[i] > 0 && alpha[i] > 0 && (KL[i] || (PQ[i] < o.sfP && !(SBK && SBK[i]) && alpha[i] < 1))) { alpha[i] = 0; cnt++; if (aiM) aiM[i] = 0; } }
      return cnt; })();
    // 5z) 足元の床（12/16 運営「床の影、グリーンバックいらん」「綺麗に切り抜いて」）
    //     人の下の方で、色みがその場の床（plate）に近く、床と同じか暗い所（＝床・床の影・足の下の接地の影）を外す。
    //     ①人らしさ（AI）が低い所はまとめて消す（足のあいだ・横の影）　②人らしさが高くても、背景に接した床の色の所は外側から ftPeel 画素まで皮をむく（足の下に残る緑の帯）
    //     床より明るい黄緑の布（L が ftL1 より上）・灰色や茶色（G−R が ftG より下）・色みの離れた暗い緑の服（dc が大きい）は残す
    var ftN = 0; if (o.ftOn) ftN = (function () { var i, x, y, cnt = 0, PQ = o.person && o.person.P && o.person.P.length === n ? o.person.P : null, yb = -1, yt = -1;
      for (i = n - 1; i >= 0; i--) if (alpha[i] > 0.5) { yb = (i / w) | 0; break; }
      for (i = 0; i < n; i++) if (alpha[i] > 0.5) { yt = (i / w) | 0; break; }
      if (yb < 0) return 0;
      // 足が床に立って写っている列（その列のいちばん下の人が、写真の下 ftLo より下で、写真の下の端に届いていない）だけを見る。
      // 腰から上の写真（02・13・16）は人が写真の下の端で切れていて床が無いので、何もしない（緑の服のふちを削った）
      var cb = new Int32Array(w).fill(-1), FC = new Uint8Array(w), nf = 0, bs = [];
      for (x = 0; x < w; x++) { for (y = h - 1; y >= 0; y--) if (alpha[y * w + x] > 0.5) { cb[x] = y; break; }
        if (cb[x] >= o.ftLo * h && cb[x] < h - Math.max(3, Math.round(3 * kS))) { FC[x] = 1; nf++; bs.push(cb[x]); } }
      var npc = 0, ntc = 0; for (x = 0; x < w; x++) if (cb[x] >= 0) { npc++; if (cb[x] >= h - Math.max(3, Math.round(3 * kS))) ntc++; }
      if (nf < o.ftMinCol * w || ntc > o.ftTouch * npc) return 0; // 人の列の多くが写真の下の端で切れている＝足と床が写っていない写真
      bs.sort(function (a1, a2) { return a1 - a2; });
      var yfa = bs[Math.floor(bs.length * 0.15)];
      for (x = 0; x < w; x++) if (!FC[x]) { var near = 0; for (var dx = -Math.round(8 * kS); dx <= Math.round(8 * kS) && !near; dx++) if (x + dx >= 0 && x + dx < w && FC[x + dx]) near = 1; if (near) FC[x] = 2; } // 足の列のすぐ横（影が足の横に出る）も見る
      var y0 = Math.max(0, Math.round(yfa - o.ftH * (yb - yt))), F = new Uint8Array(n);
      // 床の色の手本：近く（ftR 画素の窓）の、もう背景になった所の平均。網の背景（plate）は足元で壁の暗い緑になることがあった（25 の足の下）
      var y0b = Math.max(0, y0 - Math.round(o.ftR * kS)), hh = h - y0b, nn = hh * w, tW = new Float32Array(nn), tR = new Float32Array(nn), tG = new Float32Array(nn), tB = new Float32Array(nn);
      for (i = 0; i < nn; i++) { var ii = i + y0b * w; if (alpha[ii] <= 0.02) { tW[i] = 1; tR[i] = d[ii * 4]; tG[i] = d[ii * 4 + 1]; tB[i] = d[ii * 4 + 2]; } }
      var rr = Math.max(4, Math.round(o.ftR * kS)), mW = boxMean(tW, w, hh, rr), mR = boxMean(tR, w, hh, rr), mG = boxMean(tG, w, hh, rr), mB = boxMean(tB, w, hh, rr);
      for (y = y0; y < h; y++) for (x = 0; x < w; x++) { i = y * w + x; if (alpha[i] <= 0.02) continue;
        if (!FC[x] && cb[x] >= h - Math.max(3, Math.round(3 * kS))) continue; // 写真の下の端で切れた服の列は見ない
        var R = d[i * 4], G = d[i * 4 + 1], B = d[i * 4 + 2]; if (G - R < o.ftG && !isFW(i)) continue;
        var jm = i - y0b * w, pc = mW[jm] > 0.02 ? [mR[jm] / mW[jm], mG[jm] / mW[jm], mB[jm] / mW[jm]] : plateAt(plate, x, y), s = R + G + B + 1, ps = pc[0] + pc[1] + pc[2] + 1, L = s / ps; if (L > o.ftL1 || L < o.ftL0) continue;
        if ((G - R) / (G + 1) < o.ftGR * (pc[1] - pc[0]) / (pc[1] + 1)) continue; // 床の影は暗くても緑の強さの割合が床と同じくらい。緑を映した茶色の服（04・07 の膝）は割合が低い
        var dr = R / s - pc[0] / ps, dg = G / s - pc[1] / ps, db = B / s - pc[2] / ps, dc = Math.sqrt(dr * dr + dg * dg + db * db);
        if (dc < o.ftC + o.ftCd * Math.max(0, 1 - L)) F[i] = dc < o.ftCp ? 3 : 1; } // 3＝床にとても近い色（皮むきの対象）
      // ①は、もう背景になった所からつながっている所だけ（床の影は床につながっている。04・07 の膝のように服の中で緑を映した暗い所は、まわりが服なので届かない）
      if (PQ) { var T = new Float32Array(n), qu = new Int32Array(n), qh = 0, qt = 0;
        for (i = y0 * w; i < n; i++) if (F[i]) T[i] = 1 - sstep(PQ[i], o.ftP0, o.ftP1);
        for (i = y0 * w; i < n; i++) if (T[i] > 0) { x = i % w; if ((i + w < n && alpha[i + w] <= 0.02) || (i - w >= y0 * w && alpha[i - w] <= 0.02) || (x > 0 && alpha[i - 1] <= 0.02) || (x + 1 < w && alpha[i + 1] <= 0.02)) { qu[qt++] = i; T[i] = -T[i]; } }
        while (qh < qt) { i = qu[qh++]; x = i % w; var nb4 = [i + w < n ? i + w : -1, i - w >= y0 * w ? i - w : -1, x > 0 ? i - 1 : -1, x + 1 < w ? i + 1 : -1];
          for (var e = 0; e < 4; e++) { var j = nb4[e]; if (j >= 0 && T[j] > 0) { T[j] = -T[j]; qu[qt++] = j; } } }
        for (i = y0 * w; i < n; i++) if (T[i] < 0) { alpha[i] *= 1 + T[i]; if (alpha[i] <= 0.02) { alpha[i] = 0; F[i] = 2; cnt++; if (aiM) aiM[i] = 0; } } }
      var NP = Math.round(o.ftPeel * kS);
      for (var k = 0; k < NP; k++) { var rm = [];
        for (y = y0; y < h; y++) for (x = 0; x < w; x++) { i = y * w + x; if (F[i] !== 3 || alpha[i] <= 0.02) continue; // 人らしさが高い所は、床にとても近い色だけ（紺のジーンズのふちを削らない）
          if (FC[x] !== 1 || y < cb[x] - NP - 1) continue; // 足の列の、いちばん下から NP 画素の帯だけ（服の中の穴やふちを広げない・13 のニット）
          if (y + 1 >= h || alpha[i + w] <= 0.02 || (x > 0 && alpha[i - 1] <= 0.02) || (x + 1 < w && alpha[i + 1] <= 0.02)) rm.push(i); }
        if (!rm.length) break; for (var q = 0; q < rm.length; q++) { alpha[rm[q]] = 0; F[rm[q]] = 2; cnt++; if (aiM) aiM[rm[q]] = 0; } }
      return cnt; })();
    yield ['co', 0];
    // 6) 色：ふちは背景の色を引いて人の色を取り出す。映った緑は透け具合を変えずに色だけ戻す（G を下げ、強く映った所は灰色へ）
    var out = new Uint8ClampedArray(n * 4);
    // 薄いふち（透け具合が小さい所）は、背景を引く割り算で色が暴れる（明るい点・灰色のにじみ）。
    // 近くの人の色（透け具合の重みつき平均）を使い、濃くなるにつれて背景を引いた色へ移す
    // （人の外枠＋ゆとりの中だけで計算する。比で使うので枠の端の数え方の違いは打ち消し合う）
    var fr0 = Math.max(2, Math.round(o.fgR * kS)), X0 = w, X1 = -1, Y0 = h, Y1 = -1;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) if (alpha[y * w + x] > 0) { if (x < X0) X0 = x; if (x > X1) X1 = x; if (y < Y0) Y0 = y; if (y > Y1) Y1 = y; }
    if (X1 < 0) { X0 = 0; X1 = 0; Y0 = 0; Y1 = 0; }
    X0 = Math.max(0, X0 - fr0 - 1); Y0 = Math.max(0, Y0 - fr0 - 1); X1 = Math.min(w - 1, X1 + fr0 + 1); Y1 = Math.min(h - 1, Y1 + fr0 + 1);
    var CW = X1 - X0 + 1, CH = Y1 - Y0 + 1, CN = CW * CH, wA = new Float32Array(CN), cR = new Float32Array(CN), cG = new Float32Array(CN), cB = new Float32Array(CN);
    for (y = 0; y < CH; y++) for (x = 0; x < CW; x++) { var ii = (y + Y0) * w + x + X0, jj = y * CW + x, aw = alpha[ii] * alpha[ii] * alpha[ii]; wA[jj] = aw; cR[jj] = aw * d[ii * 4]; cG[jj] = aw * d[ii * 4 + 1]; cB[jj] = aw * d[ii * 4 + 2]; }
    var mW = boxMean(wA, CW, CH, fr0), mR = boxMean(cR, CW, CH, fr0), mG = boxMean(cG, CW, CH, fr0), mB = boxMean(cB, CW, CH, fr0);
    for (i = 0; i < n; i++) {
      if (!(i & 65535)) yield ['co', 0.3 + 0.7 * i / n];
      var Rr = d[i * 4], G = d[i * 4 + 1], B = d[i * 4 + 2], A = alpha[i];
      if (A > 0.05 && A < 0.95) { var ia = 1 / A, xq = i % w, pq = plateAt(plate, xq, (i - xq) / w), b0 = pq[0], b1 = pq[1], b2 = pq[2];
        Rr = (Rr - (1 - A) * b0) * ia; G = (G - (1 - A) * b1) * ia; B = (B - (1 - A) * b2) * ia;
        Rr = Rr < 0 ? 0 : Rr > 255 ? 255 : Rr; G = G < 0 ? 0 : G > 255 ? 255 : G; B = B < 0 ? 0 : B > 255 ? 255 : B;
        var jc = ((i - xq) / w - Y0) * CW + xq - X0;
        if (mW[jc] > 1e-4) { var tF = sstep(A, o.fg0, o.fg1), iw = 1 / mW[jc];
          Rr = mR[jc] * iw + (Rr - mR[jc] * iw) * tF; G = mG[jc] * iw + (G - mG[jc] * iw) * tF; B = mB[jc] * iw + (B - mB[jc] * iw) * tF; } }
      if (aiM && aiM[i] && aiM[i] !== 3) { out[i * 4 + 3] = Math.round(A * 255); continue; } // ふさいだ所の色は、ほかの所の色が決まってから（下の 6b）。映りの所（3）はふつうの色も作って混ぜる
      var sw = Math.max(sstep(cbA[i], o.spill0, o.spill1), A < 0.98 ? 1 : 0), lim = Math.max(Rr, B);
      if (G > lim) { var ex = G - lim; G = G - Math.max(sw * ex, Math.min(ex, o.castMax)); }
      var gw2 = sstep(cbA[i], o.gray0, o.gray1); // 色が背景の緑とほぼ同じ（緑を映した刃）→ 同じ明るさの灰色へ
      if (gw2 > 0) { var Y = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]; Y = Math.min(Y, 0.299 * Rr + 0.587 * G + 0.114 * B + 30);
        Rr += (Y - Rr) * gw2; G += (Y - G) * gw2; B += (Y * 1.04 - B) * gw2; }
      out[i * 4] = Rr; out[i * 4 + 1] = G; out[i * 4 + 2] = B; out[i * 4 + 3] = Math.round(A * 255);
    }
    yield ['so', 1, 'cb'];
    // 6b) ふさいだ所の色：明るさは写真から（緑の映りで明るくなった分は除く）、色みは近くの「ふさいでいない人の所」の仕上がった色から持ってくる。
    //     肌／髪（別々に）：近くの、写真で赤みがいちばん強い（R が G・B より大きい＝緑に染まっていない）肌と髪の「明るさあたりの色み」をそのまま使う（ふさいだ所の写真には赤みが残っていないため）
    //     服：R と B は写真のまま。G だけ、緑の出っ張り（G − R・B の大きい方）を「近くのふさいだ所の平均」から「近くのふさいでいない服の平均」まで下げる。柄の濃淡は残る
    //     （服の G は、G が R・B より大きい時だけ、R・B の大きい方までしか下げない。青や水色の布を暗くしないため）
    //     近くに手本が無い所は、緑を引くだけ（肌と髪は G を R と B の間まで、服は castMax まで）
    if (aiM && aiN) {
      var put = function (j, r, g, b) { var t = aiW[j]; out[j * 4] = out[j * 4] * (1 - t) + r * t; out[j * 4 + 1] = out[j * 4 + 1] * (1 - t) + g * t; out[j * 4 + 2] = out[j * 4 + 2] * (1 - t) + b * t; };
      var Yc = new Float32Array(n), Cb0 = new Float32Array(n), Cr0 = new Float32Array(n), SK = new Uint8Array(n), done5 = new Uint8Array(n);
      for (i = 0; i < n; i++) { SK[i] = o.person.S && (SSm || o.person.S)[i] > o.aiSkinCls ? (o.person.H && o.person.H[i] * 2 > o.person.S[i] ? 2 : 1) : 0; var r5, g5, b5;
        if (aiM[i]) { r5 = d[i * 4]; b5 = d[i * 4 + 2]; g5 = Math.min(d[i * 4 + 1], Math.max(r5, b5) + (SK[i] ? 0 : o.castMax)); }
        else { r5 = out[i * 4]; g5 = out[i * 4 + 1]; b5 = out[i * 4 + 2]; }
        var y5 = 0.299 * r5 + 0.587 * g5 + 0.114 * b5; Yc[i] = y5; Cb0[i] = b5 - y5; Cr0[i] = r5 - y5; if (!SK[i]) Cb0[i] = (aiM[i] ? d[i * 4 + 1] : g5) - Math.max(r5, b5); }
      // 緑の服・小物として戻した所（GK）は、色みを近くの服から持ってこない（緑が灰色になる）。下で、写真の色から映りの分（castMax まで）だけ引く
      var GK = null; if (GO && o.agKeep) { GK = GO; for (i = 0; i < n; i++) if (GK[i] && aiM[i] !== 1) GK[i] = 0; }
      // 5k で背景の色から離れているとして戻した所（青緑の服の肩など）も、写真の色を使う（近くの色を持ってくると灰色になった）
      if (KP && o.agKeep) { if (!GK) GK = new Uint8Array(n); for (i = 0; i < n; i++) if (KP[i] && aiM[i] === 1) GK[i] = 1; }
      var ORD = [0, 2, 1]; // 服 → 髪 → 肌。髪で手本が見つからなかった所は、肌の手本で直す（青い髪にしない）
      for (var oi = 0; oi < 3 && o.aiCol; oi++) for (var pass = 0; pass < 2; pass++) { var cls = ORD[oi];
        var rad = Math.max(4, Math.round((pass ? o.aiColR2 : o.aiColR) * kS)), any = false, mC = new Float32Array(n), mR = new Float32Array(n);
        for (i = 0; i < n; i++) { if (SK[i] !== cls) { if (cls === 1 && SK[i] === 2 && aiM[i] && !done5[i]) { mR[i] = 1; any = true; } continue; }
          if (aiM[i] && !(GK && GK[i])) { mR[i] = 1; if (!done5[i]) any = true; }
          else if (alpha[i] > 0.95 && (!cls || (cls === 1 ? d[i * 4] - Math.max(d[i * 4 + 1], d[i * 4 + 2]) > o.aiWarm && Yc[i] > 30 : d[i * 4] >= d[i * 4 + 2] && d[i * 4 + 1] - Math.max(d[i * 4], d[i * 4 + 2]) < o.aiCleanG && Yc[i] > 12))) mC[i] = 1; } // 肌の手本は赤みのある所・髪の手本は緑に染まっていなくて青くない所（R が B 以上）
        if (!any) continue;
        var r2 = Math.max(2, Math.ceil(rad / 2));
        // 速さのため、直す所（mR で、まだ直していない所）を囲む四角に、窓の幅2回分を足した所だけで平均を取る（四角の中の値は写真全体で取った時と同じ）
        var qx0 = w, qx1 = -1, qy0 = h, qy1 = -1;
        for (i = 0; i < n; i++) if (mR[i] && !done5[i]) { var qx = i % w, qy = (i - qx) / w; if (qx < qx0) qx0 = qx; if (qx > qx1) qx1 = qx; if (qy < qy0) qy0 = qy; if (qy > qy1) qy1 = qy; }
        if (qx1 < 0) continue;
        var qm = 2 * r2 + 2; qx0 = Math.max(0, qx0 - qm); qy0 = Math.max(0, qy0 - qm); qx1 = Math.min(w - 1, qx1 + qm); qy1 = Math.min(h - 1, qy1 + qm);
        var qw = qx1 - qx0 + 1, qh = qy1 - qy0 + 1, qn = qw * qh;
        var sub = function (a) { var b = new Float32Array(qn); for (var yq = 0; yq < qh; yq++) { var so = (yq + qy0) * w + qx0; b.set(a.subarray(so, so + qw), yq * qw); } return b; };
        var bm2 = function (a) { return boxMean(boxMean(a, qw, qh, r2), qw, qh, r2); }; // 2回重ねて山形に（四角い段を出さない）
        var mCq = sub(mC), mRq = sub(mR), bC = bm2(mCq), sC = [], sR = [], vals = [sub(Cb0), sub(Cr0), sub(Yc)], vk, tC, jq;
        for (vk = 0; vk < 3; vk++) { tC = new Float32Array(qn); for (jq = 0; jq < qn; jq++) tC[jq] = mCq[jq] * vals[vk][jq]; sC.push(bm2(tC)); }
        var bR = cls ? null : bm2(mRq);
        if (!cls) for (vk = 0; vk < 1; vk++) { tC = new Float32Array(qn); for (jq = 0; jq < qn; jq++) tC[jq] = mRq[jq] * vals[vk][jq]; sR.push(bm2(tC)); }
        for (jq = 0; jq < qn; jq++) { var jx = jq % qw; i = ((jq - jx) / qw + qy0) * w + jx + qx0; if (!mR[i] || done5[i] || bC[jq] < 1e-3) continue;
          var yy = Yc[i], cb, cr;
          if (cls) { if (sC[2][jq] < 1e-3) continue; var kY = yy / sC[2][jq]; cb = sC[0][jq] * kY; cr = sC[1][jq] * kY; }
          else { if (bR[jq] < 1e-6) continue; var dG = sR[0][jq] / bR[jq] - sC[0][jq] / bC[jq]; var g8 = d[i * 4 + 1], f8 = Math.max(d[i * 4], d[i * 4 + 2]); put(i, d[i * 4], g8 > f8 ? Math.max(f8, g8 - Math.max(0, dG)) : g8, d[i * 4 + 2]); done5[i] = 1; continue; }
          var R6 = yy + cr, B6 = yy + cb, G6 = (yy - 0.299 * R6 - 0.114 * B6) / 0.587;
          put(i, R6, G6, B6); done5[i] = 1; }
      }
      if (GK) for (i = 0; i < n; i++) if (GK[i] && !done5[i]) { var R8 = d[i * 4], G8 = d[i * 4 + 1], B8 = d[i * 4 + 2], l8 = Math.max(R8, B8); if (G8 > l8) G8 -= Math.min(G8 - l8, o.castMax); put(i, R8, G8, B8); done5[i] = 1; }
      for (i = 0; i < n; i++) if (aiM[i] && !done5[i]) { var R7 = d[i * 4], G7 = d[i * 4 + 1], B7 = d[i * 4 + 2];
        if (SK[i]) G7 = Math.min(G7, (R7 + B7) / 2 + o.aiSkinK * Math.max(0, R7 - B7)); else { var l7 = Math.max(R7, B7); if (G7 > l7) G7 -= Math.min(G7 - l7, o.castMax); }
        put(i, R7, G7, B7); }
    }
    // 6c) 5k で戻した所（背景の色から離れた服など）は、写真の色から緑の映りの分（castMax まで）だけ引いた色にする。
    //     色を背景と分けて出す段は、この所を「半分背景」と見て緑を引きすぎ、青緑の服が灰色になっていた（侍の写真 24 の肩）
    if (KP && o.agKeep) for (i = 0; i < n; i++) if (KP[i] && alpha[i] > 0.5 && !(aiM && aiM[i])) { var R9 = d[i * 4], G9 = d[i * 4 + 1], B9 = d[i * 4 + 2], l9 = Math.max(R9, B9);
      if (G9 > l9) G9 -= Math.min(G9 - l9, o.castMax); out[i * 4] = R9; out[i * 4 + 1] = G9; out[i * 4 + 2] = B9; }
    // 6z) ふちの溶け込みをほどく（12/16 夜 運営「直した後も全然だめ」：足・すそ・ジーンズのふちに黄土色〜オリーブ色の線が残っていた）
    //     ふちの画素は、人の色と床（緑）の色が混ざっているのに透け具合が 1 のまま残り、色の段で G を R・B の大きい方まで下げると黄土色の線になっていた。
    //     ふちの帯（背景から ezR 画素まで）で、その場の背景の色 B（近くの背景の平均）と、すぐ内側の人の色 F（内側から帯へ1画素ずつ広げた色）を取り、
    //     写真の色が B→F の線のどこにあるかで透け具合を決め直す（下げるだけ・上げない）。色は B を引いて取り出し、G を R・B の大きい方までに抑える。
    //     B と F の色が近い所（緑の服など・ezD より近い）と、肌・髪（AI の S）は触らない。最後に、人から離れた小さな粒（ezDot 画素未満）を外す
    //     AI の人の形が床まで広がって、床の色のまま透け具合 1 の所が ezR 画素より厚い時は、1回目で外側がほどけてから次の回で内側に届く（ezIt 回まで・変わらなくなったら止める）
    var ezN = 0, ezT = Date.now(); if (o.ezOn) ezN = (function () { var cnt = 0, i, k;
      for (var pass = 0; pass < o.ezIt; pass++) { var c1 = ezPass(); cnt += c1; if (!c1) break; }
      // 人から離れた小さな粒（白地に残る点）
      var M = new Uint8Array(n); for (i = 0; i < n; i++) if (alpha[i] > 0.02) M[i] = 1;
      var LB = label(M, w, h), mn = Math.max(6, Math.round(o.ezDot * kS * kS)), kill = new Uint8Array(LB.sizes.length);
      for (k = 1; k < LB.sizes.length; k++) if (LB.sizes[k] < mn) kill[k] = 1;
      for (i = 0; i < n; i++) if (LB.lab[i] && kill[LB.lab[i]]) { alpha[i] = 0; out[i * 4 + 3] = 0; cnt++; }
      // 6y) ふちの段差をならす（12/16 夜 運営「がたがたなのもダメ」）：皮むき（5z）とほどき（6z）は画素ごとに外すので、ふちが階段になる。
      //     透け具合を ezSm 画素の窓で2回ならした値まで下げる（上げない＝背景の色を持ち込まない）。中身は 1 のまま・ふちに 1〜2 画素のやわらかい半透明が付く。肌と髪は触らない
      if (o.ezSm > 0) { var rs = Math.max(1, Math.round(o.ezSm * kS)), SK2 = o.person && o.person.S && o.person.S.length === n ? o.person.S : null, X0 = w, X1 = -1, Y0 = h, Y1 = -1, x, y;
        for (y = 0; y < h; y++) for (x = 0; x < w; x++) if (alpha[y * w + x] > 0) { if (x < X0) X0 = x; if (x > X1) X1 = x; if (y < Y0) Y0 = y; Y1 = y; }
        if (X1 >= 0) { X0 = Math.max(0, X0 - 2 * rs - 1); Y0 = Math.max(0, Y0 - 2 * rs - 1); X1 = Math.min(w - 1, X1 + 2 * rs + 1); Y1 = Math.min(h - 1, Y1 + 2 * rs + 1);
          var lw = X1 - X0 + 1, lh = Y1 - Y0 + 1, LA = new Float32Array(lw * lh);
          for (y = 0; y < lh; y++) for (x = 0; x < lw; x++) LA[y * lw + x] = alpha[(y + Y0) * w + x + X0];
          var AS = boxMean(boxMean(LA, lw, lh, rs), lw, lh, rs);
          for (y = 0; y < lh; y++) for (x = 0; x < lw; x++) { var q = y * lw + x; i = (y + Y0) * w + x + X0; if (LA[q] <= 0 || AS[q] >= LA[q] || (SK2 && SK2[i] > o.aiSkinCls)) continue;
            var nv = AS[q] < 0.03 ? 0 : AS[q]; alpha[i] = nv; out[i * 4 + 3] = Math.round(nv * 255); } } }
      return cnt; })();
    function ezPass() { // 人を囲む四角（＋ゆとり）の中だけで計算する（速さ）。四角の外は背景（透け具合 0）
      var i, j, k, x, y, cnt = 0, R = Math.max(2, Math.round(o.ezR * kS)), rb = R + 3, mg = R + rb + 3, X0 = w, X1 = -1, Y0 = h, Y1 = -1;
      for (y = 0; y < h; y++) { var ro = y * w; for (x = 0; x < w; x++) if (alpha[ro + x] > 0.02) { if (x < X0) X0 = x; if (x > X1) X1 = x; if (y < Y0) Y0 = y; Y1 = y; } }
      if (X1 < 0) return 0;
      X0 = Math.max(0, X0 - mg); Y0 = Math.max(0, Y0 - mg); X1 = Math.min(w - 1, X1 + mg); Y1 = Math.min(h - 1, Y1 + mg);
      var lw = X1 - X0 + 1, lh = Y1 - Y0 + 1, ln = lw * lh, BG = new Uint8Array(ln), G = function (q) { var qx = q % lw; return (q - qx) / lw * w + w * Y0 + X0 + qx; };
      for (j = 0; j < ln; j++) if (alpha[G(j)] <= 0.02) BG[j] = 1;
      var NB = dilate(BG, lw, lh, R), SKN = o.person && o.person.S && o.person.S.length === n ? o.person.S : null, band = [];
      for (j = 0; j < ln; j++) if (NB[j] && !BG[j]) band.push(j);
      if (!band.length) return 0;
      var tW = new Float32Array(ln), tR = new Float32Array(ln), tG = new Float32Array(ln), tB = new Float32Array(ln);
      for (j = 0; j < ln; j++) if (BG[j]) { i = G(j); tW[j] = 1; tR[j] = d[i * 4]; tG[j] = d[i * 4 + 1]; tB[j] = d[i * 4 + 2]; }
      var mW = boxMean(tW, lw, lh, rb), mR = boxMean(tR, lw, lh, rb), mG = boxMean(tG, lw, lh, rb), mB = boxMean(tB, lw, lh, rb);
      // F：内側（帯の外の、透け具合がほぼ 1 の人）の仕上がった色を、帯へ1画素ずつ広げる
      var FS = new Uint8Array(ln), FR = new Float32Array(ln), FG = new Float32Array(ln), FB = new Float32Array(ln);
      for (j = 0; j < ln; j++) if (!NB[j]) { i = G(j); if (alpha[i] >= 0.98) { FS[j] = 1; FR[j] = out[i * 4]; FG[j] = out[i * 4 + 1]; FB[j] = out[i * 4 + 2]; } }
      var left = band;
      for (var it = 0; it < R + 3 && left.length; it++) { var nx = [], got = [];
        for (k = 0; k < left.length; k++) { j = left[k]; x = j % lw; y = (j - x) / lw; var sw = 0, sr = 0, sg = 0, sb = 0;
          for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; var xx = x + dx, yy = y + dy; if (xx < 0 || xx >= lw || yy < 0 || yy >= lh) continue; var q = yy * lw + xx; if (FS[q] === 1) { sw++; sr += FR[q]; sg += FG[q]; sb += FB[q]; } }
          if (sw) got.push(j, sr / sw, sg / sw, sb / sw); else nx.push(j); }
        for (k = 0; k < got.length; k += 4) { j = got[k]; FS[j] = 1; FR[j] = got[k + 1]; FG[j] = got[k + 2]; FB[j] = got[k + 3]; }
        left = nx; }
      var D2 = o.ezD * o.ezD;
      for (k = 0; k < band.length; k++) { j = band[k]; if (!FS[j] || mW[j] < 0.02) continue; i = G(j); if (SKN && SKN[i] > o.aiSkinCls) continue;
        var b0 = mR[j] / mW[j], b1 = mG[j] / mW[j], b2 = mB[j] / mW[j];
        if (b1 - Math.max(b0, b2) < o.ezBg) continue; // 背景が緑でない所（白い壁の角など）は触らない
        var v0 = FR[j] - b0, v1 = FG[j] - b1, v2 = FB[j] - b2, L2 = v0 * v0 + v1 * v1 + v2 * v2; if (L2 < D2) continue;
        var C0 = d[i * 4], C1 = d[i * 4 + 1], C2 = d[i * 4 + 2], t = ((C0 - b0) * v0 + (C1 - b1) * v1 + (C2 - b2) * v2) / L2;
        var a = (t - o.ez0) / (o.ez1 - o.ez0); a = a < 0 ? 0 : a > 1 ? 1 : a;
        if (a >= alpha[i] - 0.01) continue;
        cnt++; alpha[i] = a <= 0.03 ? 0 : a; if (aiM && !alpha[i]) aiM[i] = 0;
        if (!alpha[i]) { out[i * 4 + 3] = 0; continue; }
        var ia = 1 / a, r = (C0 - (1 - a) * b0) * ia, g = (C1 - (1 - a) * b1) * ia, bb = (C2 - (1 - a) * b2) * ia, tf = sstep(a, o.fg0, o.fg1);
        r = FR[j] + (r - FR[j]) * tf; g = FG[j] + (g - FG[j]) * tf; bb = FB[j] + (bb - FB[j]) * tf;
        r = r < 0 ? 0 : r > 255 ? 255 : r; g = g < 0 ? 0 : g > 255 ? 255 : g; bb = bb < 0 ? 0 : bb > 255 ? 255 : bb;
        var lm = Math.max(r, bb); if (g > lm) g = lm;
        out[i * 4] = r; out[i * 4 + 1] = g; out[i * 4 + 2] = bb; out[i * 4 + 3] = Math.round(a * 255); }
      return cnt; }
    return { alpha: alpha, rgba: { width: w, height: h, data: out }, info: { gpu: !!G2, gpuErr: gpuErr, gpuName: GL && GL.renderer || '', seamOff: seamOff, keys: keys, ms: Date.now() - t0, dropped: dropped, filled: filled, w: w, h: h, ai: !!aiM, aiPx: aiN, bgOff: bgOff, bladePx: bdN + sbN, shapeBladePx: sbN, shardPx: sfN, foldPx: fdN, floorPx: fbN, ftPx: ftN, ezPx: ezN, ezMs: Date.now() - ezT } };
  }

  function cut(img, opts) { var g = cutGen(img, opts), r; while (!(r = g.next()).done); return r.value; }
  // 進み具合：段ごとの重み（この PC の Chrome・長い辺 2400・GPU ありで測った各段の時間 ms。GPU なしの二回目は pj）
  var WT = { km: 75, p: 240, pj: 1500, al: 130, ln: 205, gf: 380, sl: 260, sp: 290, so: 90, co: 300 }, ORDER = ['km', 'p', 'al', 'ln', 'gf', 'sl', 'sp', 'so', 'co'];
  // 区切りごとに画面へ返す（約 50ms ごと）。onProg(0〜1, 段の名前)。結果は cut と同じ
  function cutAsync(img, opts, onProg) {
    return new Promise(function (ok, ng) {
      var g = cutGen(img, opts), jsPass = false;
      // 段ごとの時間（ms）：その段の中で計算していた時間だけを足す（画面に返していた間は all にだけ入る）
      var pnow = function () { return typeof performance !== 'undefined' ? performance.now() : Date.now(); }, TM = {}, cur = 'start', T0 = pnow();
      function frac(st) { var nm = st[0], f = st[1] || 0; if (nm === 'pj') { jsPass = true; nm = 'p'; }
        var tot = 0, done = 0, idx = ORDER.indexOf(nm); ORDER.forEach(function (k, j) { var wv = k === 'p' && jsPass ? WT.pj : WT[k]; tot += wv; if (j < idx) done += wv; else if (j === idx) done += wv * f; }); return done / tot; }
      function tick() {
        try { var t = Date.now(), r;
          while (true) { var q0 = pnow(); r = g.next(); var q1 = pnow(); TM[cur] = (TM[cur] || 0) + (q1 - q0);
            if (r.done) { TM.all = q1 - T0; r.value.info.tm = TM; if (onProg) onProg(1, 'end'); ok(r.value); return; }
            cur = r.value[2] || (r.value[0] === 'pj' ? 'p' : r.value[0]); if (Date.now() - t > 50) break; }
          if (onProg) onProg(frac(r.value), r.value[0]);
          later(tick);
        } catch (e) { ng(e); } }
      // 区切りの後の再開：setTimeout は続けると 4ms 待たされるので、MessageChannel があればそれを使う（画面の描き直しは区切りの間に入る）
      var later = (function () { if (typeof MessageChannel === 'undefined') return function (f) { setTimeout(f, 0); };
        var ch = new MessageChannel(), fn = null; ch.port1.onmessage = function () { var f = fn; fn = null; if (f) f(); }; return function (f) { fn = f; ch.port2.postMessage(0); }; })();
      later(tick);
    });
  }
  root.JFKey = { cut: cut, cutAsync: cutAsync, DEF: DEF, measureKeys: measureKeys, gpuInfo: function () { var G = glInit(); return G ? { ok: true, name: G.renderer, max: G.max } : { ok: false, err: glInit.err }; } };
})(typeof window !== 'undefined' ? window : globalThis);
