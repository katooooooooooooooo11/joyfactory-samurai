// 消えた所の判定（案）：切り抜きのあと、AI が「人」とした所（P）のうち、緑と一緒に消えた所の割合を測る
// 使い方：var r = JFLost.check(img, alpha, P, opts) → { score: 人の所のうち消えた太い塊と囲まれた穴の割合（%）, bad: score >= opts.th, ms, ... }
//   img：写真（ImageData 相当・RGBA）・alpha：切り抜きの透け具合（0〜1 の Float32Array か、0〜255 の rgba の4つ目）・P：AI の人の確からしさ（0〜1）
//   速さのため、長い辺を opts.long（既定 400）に縮めた升目で測る（升目の平均は step 画素おきに読む）（AI はもう1回は回さない・写真も読み直さない）
(function (root) {
  var DEF = { long: 400, step: 2, pOn: 0.5, aOff: 0.5, cd: 0.06, open: 9, hole: 50, th: 2.0, ref: 1600 }; // 26枚で決めた値（2026-12-14・5_消えた所の判定）
  function check(img, alpha, P, opts) {
    var o = {}, k; for (k in DEF) o[k] = opts && opts[k] != null ? opts[k] : DEF[k];
    var t0 = (typeof performance !== 'undefined' ? performance : Date).now();
    var w = img.width, h = img.height, d = img.data, n = w * h, A8 = alpha.length === n * 4;
    var s = Math.max(1, Math.ceil(Math.max(w, h) / o.long)), W = Math.ceil(w / s), H = Math.ceil(h / s), N = W * H;
    // 1) 縮める（升目ごとの平均）
    var Pm = new Float32Array(N), Am = new Float32Array(N), Rr = new Float32Array(N), Bb = new Float32Array(N), Cn = new Float32Array(N), i, x, y;
    for (y = 0; y < h; y += o.step) { var yo = ((y / s) | 0) * W; for (x = 0; x < w; x += o.step) { var j = yo + ((x / s) | 0), q = y * w + x;
      Pm[j] += P[q]; Am[j] += A8 ? alpha[q * 4 + 3] / 255 : alpha[q]; var sm = d[q * 4] + d[q * 4 + 1] + d[q * 4 + 2] + 1; Rr[j] += d[q * 4] / sm; Bb[j] += d[q * 4 + 2] / sm; Cn[j]++; } }
    for (i = 0; i < N; i++) { var c = Cn[i] || 1; Pm[i] /= c; Am[i] /= c; Rr[i] /= c; Bb[i] /= c; }
    // 2) 背景の色（明るさを除いた赤と青の割合）：確かに消えて、人でない升目の中央値
    var NB = 1024, hR = new Uint32Array(NB), hB = new Uint32Array(NB), nb = 0; // 並べ替えは遅いので、1024 段の度数で中央値を出す
    for (i = 0; i < N; i++) if (Am[i] < 0.02 && Pm[i] < 0.3) { hR[Math.min(NB - 1, (Rr[i] * NB) | 0)]++; hB[Math.min(NB - 1, (Bb[i] * NB) | 0)]++; nb++; }
    var med = function (hh) { var c2 = 0; for (var b = 0; b < NB; b++) { c2 += hh[b]; if (c2 * 2 > nb) return (b + 0.5) / NB; } return 0; };
    var bgR = med(hR), bgB = med(hB);
    // 3) 人の所で消えた升目（背景の色と違う物だけ。人のふちに残る背景そのものの色は数えない）
    var pm = new Uint8Array(N), lost = new Uint8Array(N), gone = new Uint8Array(N), nP = 0;
    for (i = 0; i < N; i++) { gone[i] = Am[i] < o.aOff ? 1 : 0; if (Pm[i] > o.pOn) { pm[i] = 1; nP++;
      var dr = Rr[i] - bgR, db = Bb[i] - bgB; if (gone[i] && Math.sqrt(dr * dr + db * db) > o.cd) lost[i] = 1; } }
    if (!nP) return { score: 0, bad: false, why: '人がいない', ms: 0 };
    // 4) 太い塊だけ残す（四角で縮めてから広げる・人のふちの細い帯を外す）
    var r = Math.max(1, Math.round((o.open * Math.max(w, h) / o.ref) / s / 2));
    var ero = function (src, keep) { var t = new Uint8Array(N), u = new Uint8Array(N), xx, yy, cnt;
      for (yy = 0; yy < H; yy++) { cnt = 0; var row = yy * W; // 横：窓の中の数を数える
        for (xx = -r; xx < W + r; xx++) { var a1 = xx + r, a0 = xx - r - 1; if (a1 < W && src[row + a1]) cnt++; if (a0 >= 0 && a0 < W && src[row + a0]) cnt--; if (xx >= 0 && xx < W) t[row + xx] = keep ? (cnt === Math.min(a1, W - 1) - Math.max(xx - r, 0) + 1 ? 1 : 0) : (cnt > 0 ? 1 : 0); } }
      for (xx = 0; xx < W; xx++) { cnt = 0;
        for (yy = -r; yy < H + r; yy++) { var b1 = yy + r, b0 = yy - r - 1; if (b1 < H && t[b1 * W + xx]) cnt++; if (b0 >= 0 && b0 < H && t[b0 * W + xx]) cnt--; if (yy >= 0 && yy < H) u[yy * W + xx] = keep ? (cnt === Math.min(b1, H - 1) - Math.max(yy - r, 0) + 1 ? 1 : 0) : (cnt > 0 ? 1 : 0); } }
      return u; };
    var big = ero(ero(lost, true), false);
    // 5) 囲まれた穴：消えた升目のうち、写真のふちから消えた升目だけでたどり着けない塊（持った服の中の穴）
    var seen = new Uint8Array(N), st = new Int32Array(N), sp = 0, push = function (q) { if (gone[q] && !seen[q]) { seen[q] = 1; st[sp++] = q; } };
    for (x = 0; x < W; x++) { push(x); push((H - 1) * W + x); } for (y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
    while (sp) { var q = st[--sp], qx = q % W; if (qx > 0) push(q - 1); if (qx < W - 1) push(q + 1); if (q >= W) push(q - W); if (q < N - W) push(q + W); }
    var hm = Math.max(1, Math.round(o.hole * Math.pow(Math.max(w, h) / o.ref / s, 2))), lab = new Uint8Array(N), holeN = 0, comp = [];
    for (i = 0; i < N; i++) { if (!lost[i] || seen[i] || lab[i]) continue; comp.length = 0; sp = 0; st[sp++] = i; lab[i] = 1;
      while (sp) { var p2 = st[--sp], px = p2 % W; comp.push(p2);
        if (px > 0 && lost[p2 - 1] && !seen[p2 - 1] && !lab[p2 - 1]) { lab[p2 - 1] = 1; st[sp++] = p2 - 1; } if (px < W - 1 && lost[p2 + 1] && !seen[p2 + 1] && !lab[p2 + 1]) { lab[p2 + 1] = 1; st[sp++] = p2 + 1; }
        if (p2 >= W && lost[p2 - W] && !seen[p2 - W] && !lab[p2 - W]) { lab[p2 - W] = 1; st[sp++] = p2 - W; } if (p2 < N - W && lost[p2 + W] && !seen[p2 + W] && !lab[p2 + W]) { lab[p2 + W] = 1; st[sp++] = p2 + W; } }
      if (comp.length >= hm) for (var m = 0; m < comp.length; m++) big[comp[m]] = 1; }
    var nL = 0; for (i = 0; i < N; i++) if (big[i] && pm[i]) nL++;
    var score = 100 * nL / nP, t1 = (typeof performance !== 'undefined' ? performance : Date).now();
    return { score: score, bad: score >= o.th, ms: t1 - t0, grid: [W, H], mask: big, bg: [bgR, bgB] };
  }
  // 知らせの絵（12/14・2階の上げる画面と1階のタブレットで共通）：人と消えた所が入る四角を切り出し、cImg に切り抜いた絵・cMask に赤い所を描く
  //   rgba：切り抜き（ImageData 相当）・L：check の結果・aspect：出す場所の 幅÷高さ（細長い人の時は横を広げて、画面の幅いっぱいに出す）
  function draw(cImg, cMask, rgba, L, aspect) {
    var w = rgba.width, h = rgba.height, d = rgba.data, gw = L.grid[0], gh = L.grid[1], s = Math.max(1, Math.ceil(Math.max(w, h) / DEF.long));
    var x0 = w, y0 = h, x1 = -1, y1 = -1, x, y, i;
    for (y = 0; y < h; y += 2) for (x = 0; x < w; x += 2) if (d[(y * w + x) * 4 + 3] > 128) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    for (i = 0; i < gw * gh; i++) if (L.mask[i]) { x = (i % gw) * s; y = ((i / gw) | 0) * s; if (x < x0) x0 = x; if (x + s > x1) x1 = x + s; if (y < y0) y0 = y; if (y + s > y1) y1 = y + s; }
    if (x1 < 0) { x0 = 0; y0 = 0; x1 = w; y1 = h; }
    var m = Math.round(0.04 * Math.max(x1 - x0, y1 - y0)), bx = x0 - m, by = y0 - m, bw = x1 - x0 + 2 * m, bh = y1 - y0 + 2 * m;
    if (aspect && bw / bh < aspect) { var nw = bh * aspect; bx -= (nw - bw) / 2; bw = nw; }
    var cw = 900, ch = Math.round(cw * bh / bw);
    cImg.width = cMask.width = cw; cImg.height = cMask.height = ch;
    var t = document.createElement('canvas'); t.width = w; t.height = h; var tx = t.getContext('2d'), id = tx.createImageData(w, h); id.data.set(d); tx.putImageData(id, 0, 0);
    var ix = cImg.getContext('2d'); ix.clearRect(0, 0, cw, ch); ix.drawImage(t, -bx * cw / bw, -by * ch / bh, w * cw / bw, h * ch / bh);
    var g = document.createElement('canvas'); g.width = gw; g.height = gh; var gx = g.getContext('2d'), gd = gx.createImageData(gw, gh);
    for (i = 0; i < gw * gh; i++) if (L.mask[i]) { gd.data[i * 4] = 255; gd.data[i * 4 + 1] = 20; gd.data[i * 4 + 2] = 30; gd.data[i * 4 + 3] = 210; }
    gx.putImageData(gd, 0, 0); var mx = cMask.getContext('2d'); mx.clearRect(0, 0, cw, ch); mx.imageSmoothingEnabled = true; if ('filter' in mx) mx.filter = 'blur(' + Math.round(cw / 120) + 'px)';
    mx.drawImage(g, -bx * cw / bw, -by * ch / bh, gw * s * cw / bw, gh * s * ch / bh);
  }
  root.JFLost = { check: check, draw: draw, DEF: DEF };
  if (root.JFKey) root.JFKey.lostCheck = check;
})(typeof window !== 'undefined' ? window : globalThis);
