// 侍の写真：本物のテンプレート（文字だけ・ほかは透明）に、フィルターをかけた人を重ねる（ブラウザの中だけで動く）
// 出来上がりは背景が透明の PNG（4200x4800）。canvas の filter は使わない（Safari でも同じ見た目にするため、画素を JS で計算）
(function (root) {
  'use strict';

  // ---- テンプレートごとの初めの置き方 ----
  // back: 人の後ろにテンプレートを描く / front: 人の前に重ねる物（all＝文字ぜんぶ・white＝白い字だけ・rect＝その範囲だけ）
  // head: 顔と、顔より上（振り上げた刀）は文字の前に出す（文字は体の前・顔は隠さない）
  // x: 左・真ん中・右の体の中心（横の割合） / h: 人の高さ（縦の割合・刀の先から足まで） / foot: 足元の高さ
  var X3 = { left: 0.28, center: 0.5, right: 0.72 };
  var TPL = {
    a: { back: true,  front: { rect: [0, 0.905, 1, 1] }, x: { left: 0.28, center: 0.5, right: 0.74 }, pos: 'right',  h: { big: 0.78, small: 0.60 }, foot: 0.905 }, // 大きな縦の文字の前に人・下の帯は人の前
    b: { back: true,  front: 'white', bandFront: true, head: true,        x: X3, pos: 'center', h: { big: 0.78, small: 0.60 }, foot: 0.86 },  // 赤い丸の前に人・白い字は人の前
    c: { back: false, front: 'all', head: true,          x: X3, pos: 'center', h: { big: 0.86, small: 0.66 }, foot: 0.985 }, // 題の塊は人の前
    d: { back: false, front: 'all', head: true,          x: X3, pos: 'center', h: { big: 0.86, small: 0.66 }, foot: 0.985 }, // 筆の「侍伝説」は体の前・顔は字の前
    e: { back: false, front: 'all', head: true,          x: X3, pos: 'center', h: { big: 0.74, small: 0.58 }, foot: 0.985 }, // 上の小さい縦書きにかからない高さ
    // 4人以上の写真だけに出すデザイン（F・G）：題を上・人を真ん中から下・帯（BROTHER JOY FACTORY TOKYO）を一番下に分ける。人は帯の上にのせる
    //   src：字を借りるテンプレート / title・band：その絵の中の題と帯の範囲（横・縦の割合）/ tw：題の横幅の上限 / bw：帯の横幅
    //   置き方（左・右）と大きさ（小さく）は使わない（全員を画面の幅いっぱいに置くため）
    f: { group: true, src: 'c', title: [114 / 525, 287 / 600, 411 / 525, 421 / 600], band: [114 / 525, 476 / 600, 411 / 525, 502 / 600], tw: 0.86, bw: 0.80, x: X3, pos: 'center', h: { big: 1, small: 1 }, foot: 1 },
    // デザインなし（12/14 運営）：字・帯・地を描かず、切り抜いた人だけ。形はほかと同じ 4200x4800・地は透きとおり
    //   置き方：全員の体（刀は数えない）を真ん中・下そろえ・幅 8 割／高さ 9 割に収まる大きさ
    n: { none: true, x: X3, pos: 'center', h: { big: 0.9, small: 0.9 }, foot: 0.95 },
    // 12/28 運営「家族・2人・子供のデザイン」（丸で選んだ形）：h＝FAMILY 2段・i＝FAMILY と色の面・j＝DUO 2段・k＝TOKYO KID と太陽
    //   edge：人のまわりの白いふち（画面の幅 525 のうちの太さ）/ gw：2人以上の時の体の幅 / c0：選んだ時の初めの色 / grad：色はグラデーション3種（red＝朝焼け・blue＝夕空・green＝虹）/ date：その日の日付を描く所（右端・下・大きさ）
    h: { back: true, front: { rect: [0, 0.88, 1, 1] }, x: X3, pos: 'center', h: { big: 0.60, small: 0.48 }, foot: 0.868, gw: 0.94, edge: 4, grad: true, c0: 'blue', date: [511, 553, 13] },
    i: { back: true, front: { rect: [0, 0.878, 1, 1] }, x: X3, pos: 'center', h: { big: 0.56, small: 0.45 }, foot: 0.8765, gw: 0.80, edge: 4, grad: true, c0: 'green', date: [483, 552, 13] },
    j: { back: true, front: { rect: [0, 0.88, 1, 1] }, x: X3, pos: 'center', h: { big: 0.62, small: 0.48 }, foot: 0.868, gw: 0.86, edge: 4, grad: true, c0: 'red', date: [511, 553, 13] },
    k: { back: true, front: 'white', frOne: true, bandFront: true, x: X3, pos: 'center', h: { big: 0.775, small: 0.60 }, foot: 0.868, gw: 0.92, edge: 4, grad: true, c0: 'red', date: [511, 584, 12] },
    // 12/28 雑誌 l・m・o／ストリート q・r・s／レトロ t・u・v／シンプル w・x・y（12種類・色は3通り）。絵は 21_ジャンル別デザイン_案\焼く2 で作る。n・p は使わない（n＝なし・p＝人の層）
    // 12/28 ポスター（画面の名前。「広告」はお客さまが広告を見せられると思うので使わない）：面（clip）いっぱいに人を大きく・面の外は切る。面は動かない・字（front）だけ動く。mono＝人を白黒・wb＝字が人の後ろ・shade＝白い字の下を暗くする。
    //   大文字の名前は Windows で小文字と同じファイルになるので、絵は src（ad1〜ad6）で持つ
    A: { src: 'ad1', back: true, front: 'white', frOne: true, clip: [70, 20, 385, 528], top: 40, ph: 760, shade: [330, 548, 0.42], x: X3, pos: 'center', h: { big: 1, small: 0.8 }, foot: 0.9, c0: 'red', date: [455, 581, 12] },
    B: { src: 'ad2', back: true, front: 'white', frOne: true, clip: [102, 20, 321, 400], top: 34, ph: 610, mono: true, x: X3, pos: 'center', h: { big: 1, small: 0.8 }, foot: 0.9, c0: 'red', date: [423, 581, 12] },
    C: { src: 'ad3', back: true, front: 'white', frOne: true, clip: [82, 20, 361, 528], top: 112, ph: 690, shade: [330, 548, 0.4], x: X3, pos: 'center', h: { big: 1, small: 0.8 }, foot: 0.9, c0: 'red', date: [443, 581, 12] },
    D: { src: 'ad4', back: true, front: 'white', frOne: true, clip: [14, 20, 316, 528], top: 40, ph: 760, x: X3, pos: 'center', h: { big: 1, small: 0.8 }, foot: 0.9, c0: 'red', date: [511, 581, 12] },
    E: { src: 'ad5', back: true, front: 'white', frOne: true, clip: [14, 20, 497, 528], top: 96, ph: 790, wb: true, x: X3, pos: 'center', h: { big: 1, small: 0.8 }, foot: 0.9, c0: 'red', date: [511, 581, 12] },
    F: { src: 'ad6', back: true, front: 'white', frOne: true, clip: [62, 20, 401, 528], top: 40, ph: 760, mono: true, shade: [330, 548, 0.5], x: X3, pos: 'center', h: { big: 1, small: 0.8 }, foot: 0.9, c0: 'red', date: [463, 581, 12] },
    l: { back: true, front: { rect: [0, 545/600, 1, 1] }, x: X3, pos: 'center', h: { big: 0.72, small: 0.56 }, foot: 0.893, gw: 0.8, edge: 4, c0: 'red', date: [485, 572, 12] },
    m: { back: true, front: { rect: [0, 545/600, 1, 1] }, x: X3, pos: 'center', h: { big: 0.69, small: 0.54 }, foot: 0.893, gw: 0.8, edge: 4, c0: 'red', date: [485, 572, 12] },
    o: { back: true, front: { rect: [0, 528/600, 1, 1] }, x: X3, pos: 'center', h: { big: 0.6, small: 0.47 }, foot: 0.866, gw: 0.86, edge: 4, c0: 'red', date: [495, 556, 12] },
    q: { back: true, front: { rect: [0, 534/600, 1, 1] }, x: X3, pos: 'center', h: { big: 0.73, small: 0.57 }, foot: 0.873, gw: 0.88, edge: 4, c0: 'red', date: [505, 566, 12] },
    r: { back: true, front: { rect: [0, 532/600, 1, 1] }, x: { left: 0.655, center: 0.655, right: 0.655 }, pos: 'center', h: { big: 0.76, small: 0.59 }, foot: 0.876, gw: 0.6, edge: 4, c0: 'red', date: [501, 564, 12] },
    s: { back: true, front: { rect: [0, 555/600, 1, 1] }, x: X3, pos: 'center', h: { big: 0.62, small: 0.48 }, foot: 0.789, gw: 0.88, edge: 4, c0: 'red', date: [511, 580, 12] },
    t: { back: true, front: 'white', bandFront: true, x: X3, pos: 'center', h: { big: 0.63, small: 0.49 }, foot: 0.752, gw: 0.8, edge: 4, c0: 'red', date: [494, 582, 12] },
    u: { back: true, front: { rect: [0, 545/600, 1, 1] }, x: X3, pos: 'center', h: { big: 0.58, small: 0.45 }, foot: 0.782, gw: 0.86, edge: 4, c0: 'red', date: [498, 572, 12] },
    v: { back: true, front: { rect: [0, 540/600, 1, 1] }, x: X3, pos: 'center', h: { big: 0.66, small: 0.51 }, foot: 0.86, gw: 0.9, edge: 4, c0: 'red', date: [511, 566, 12] },
    w: { back: true, front: { rect: [0, 524/600, 1, 1] }, x: X3, pos: 'center', h: { big: 0.7, small: 0.55 }, foot: 0.866, gw: 0.8, edge: 4, c0: 'red', date: [511, 588, 12] },
    x: { back: true, front: { rect: [0, 520/600, 1, 1] }, x: X3, pos: 'center', h: { big: 0.62, small: 0.48 }, foot: 0.833, gw: 0.86, edge: 4, c0: 'red', date: [511, 562, 12] },
    y: { back: true, front: { rect: [0, 556/600, 1, 1] }, x: X3, pos: 'center', h: { big: 0.56, small: 0.44 }, foot: 0.695, gw: 0.64, edge: 4, c0: 'red', date: [494, 582, 12] },
    g: { group: true, src: 'd', title: [9 / 525, 179 / 600, 515 / 525, 376 / 600], band: [263 / 525, 400 / 600, 513 / 525, 430 / 600], tw: 0.96, bw: 0.62, x: X3, pos: 'center', h: { big: 1, small: 1 }, foot: 1 }
  };
  var GROUP_MIN = 4; // F・G を出す顔の数
  var COLORS = [{ id: 'red', ja: '赤' }, { id: 'blue', ja: '青' }, { id: 'green', ja: '緑' }];
  var W0 = 4200, H0 = 4800;

  // ---- フィルター 10種（施設の T シャツの見本に合わせる） ----
  var FILTERS = [
    { id: 'plane', ja: 'Plane' }, { id: 'dot', ja: 'Dot' }, { id: 'poly', ja: 'Polygon' }, { id: 'comic', ja: 'Comic' }, { id: 'kage', ja: 'Ink' }, { id: 'default', ja: 'Default' }, { id: 'silet', ja: 'Silet' }, { id: 'engraving', ja: 'Engraving' },
    { id: 'sumie', ja: 'SUMIE' }, { id: 'shuboku', ja: 'SHUBOKU' }, { id: 'hanga', ja: 'Hanga' }, { id: 'pop', ja: 'POP' },
    { id: 'washi', ja: 'WASHI' }, { id: 'denim', ja: 'DENIM' }
  ];
  function sst(a, b, x) { var t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function hash(ix, iy, s) { var h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(s, 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function noise(x, y, s) { // なめらかな乱れ（0〜1）
    var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    var a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  // 網点：cell＝点の間隔（画素）・ang＝角度・D＝濃さ（0〜1）→ インクの量（0〜1）
  function dot(x, y, cell, ang, D) {
    var ca = Math.cos(ang), sa = Math.sin(ang), u = (x * ca + y * sa) / cell, v = (-x * sa + y * ca) / cell;
    var fu = u - Math.floor(u) - 0.5, fv = v - Math.floor(v) - 0.5, dist = Math.sqrt(fu * fu + fv * fv);
    var r = Math.sqrt(Math.max(0, D) / Math.PI) * 1.05, aa = 0.75 / cell;
    return 1 - sst(r - aa, r + aa, dist);
  }
  // 線の網（銅版画のような横線）
  function line(x, y, cell, ang, D) {
    var v = (-x * Math.sin(ang) + y * Math.cos(ang)) / cell, fv = Math.abs(v - Math.floor(v) - 0.5), t = Math.max(0, D) * 0.5, aa = 0.75 / cell;
    return 1 - sst(t - aa, t + aa, fv);
  }
  var INK = [24, 24, 28], PAPER = [240, 238, 232];
  // data: RGBA（人の部分）・w,h: 大きさ・cell: 網点の間隔（人の高さの 1/110 くらい）
  function filterPixels(data, w, h, id, cell, gx) {
    if (!id || id === 'plane') return;
    var ar = id.split(':');   // 'dot:2'＝粗さ 2（-3 細かい 〜 3 粗い。無い時は 0）
    if (HITO[ar[0]]) { gx = gx || { u: 11 * (cell || 6), H: 110 * (cell || 6), f: [] }; gx.s = Math.pow(1.28, +ar[1] || 0); HITO[ar[0]](data, w, h, gx); return; }
    cell = Math.max(3, cell || 6);
    var A45 = Math.PI / 4, A15 = Math.PI / 12, A60 = Math.PI / 3;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var i = (y * w + x) * 4; if (!data[i + 3]) continue;
      var r = data[i], g = data[i + 1], b = data[i + 2], L = (0.299 * r + 0.587 * g + 0.114 * b) / 255, Lc = sst(0.04, 0.96, L), o, k;
      switch (id) {
        case 'default': { // 白黒の網点（灰色を少し残す）
          var ink = dot(x, y, cell * 0.7, A45, 1 - Lc), v = 0.5 * (1 - ink) + 0.5 * Lc; o = mix(INK, PAPER, v); break; }
        case 'silet': o = [26, 26, 28]; break; // 黒の影絵
        case 'engraving': { // 横線の網＋暗い所だけ斜めの線を重ねる
          var D = 1 - Lc, i1 = line(x, y, cell * 0.7, 0, D * 0.85), i2 = line(x, y, cell * 0.7, A60, (D - 0.6) * 1.4);
          o = mix(PAPER, [30, 28, 34], Math.max(i1, i2)); break; }
        case 'sumie': { // 墨絵の灰色（にじみを少し）
          var s = Math.pow(Lc, 0.9), vv = 72 + 162 * s + (noise(x / (cell * 3), y / (cell * 3), 7) - 0.5) * 12; o = [vv, vv, vv + 3]; break; }
        case 'shuboku': { // 朱・黒・生成りの3色
          o = mix([28, 22, 22], [168, 44, 38], sst(0.22, 0.30, L)); o = mix(o, [240, 228, 204], sst(0.55, 0.63, L)); break; }
        case 'hanga': { // 黒・紺・朱・生成りの版画風（刷りのむらを少し）
          o = mix([24, 26, 36], [46, 78, 156], sst(0.24, 0.30, L)); o = mix(o, [190, 62, 48], sst(0.42, 0.48, L)); o = mix(o, [238, 228, 206], sst(0.64, 0.70, L));
          k = 1 - 0.07 * noise(x / (cell * 0.7), y / (cell * 0.7), 3); o = [o[0] * k, o[1] * k, o[2] * k]; break; }
        case 'pop': { // 暗い所は青・中間は赤の網点・明るい所は生成り
          var red = dot(x, y, cell * 0.9, A15, 1 - sst(0.30, 0.88, L)), cc = mix([246, 236, 214], [222, 58, 48], red);
          o = mix([40, 84, 205], cc, sst(0.27, 0.33, L)); break; }
        case 'washi': { // 茶色＋和紙の繊維とむら
          o = mix([56, 40, 28], [230, 212, 176], Lc);
          k = 0.88 + 0.12 * noise(x / (cell * 4), y / (cell * 0.45), 11) + 0.22 * (noise(x / (cell * 9), y / (cell * 9), 5) - 0.5);
          o = [o[0] * k, o[1] * k, o[2] * k]; break; }
        case 'denim': { // 藍の濃淡＋綾織りの斜めの筋＋縦のむら
          o = mix([20, 34, 86], [176, 194, 226], Math.pow(Lc, 0.85));
          var tw = (x + y * 0.5) / (cell * 0.45); k = 1 + 0.07 * Math.sin(tw * 2 * Math.PI) + 0.12 * (noise(x / (cell * 0.3), y / (cell * 6), 9) - 0.5);
          o = [o[0] * k, o[1] * k, o[2] * k]; break; }
        default: continue;
      }
      data[i] = o[0] < 0 ? 0 : o[0] > 255 ? 255 : o[0]; data[i + 1] = o[1] < 0 ? 0 : o[1] > 255 ? 255 : o[1]; data[i + 2] = o[2] < 0 ? 0 : o[2] > 255 ? 255 : o[2];
    }
  }

  // ---- 12/29 運営「ポリゴンとドットは人のフィルターにほしい」：人の描き方を変える4つ（ドット・ポリゴン・アメコミ・影絵） ----
  //   マスや三角の大きさは画素の数でなく、顔の幅（u）と人の高さから決める＝小さい見本と出来上がりで同じ見え方になる
  //   gx＝{ u: 顔の幅, H: 人の高さ, f: [[顔の真ん中x, y, 幅, 高さ]] }（渡した絵の中の点）
  function geoOf(cut) {
    var bb = cut.bbox || (cut.bbox = bbox(cut.rgba)), fs = (cut.faces || []).slice().sort(function (a, b) { return (b.x1 - b.x0) * (b.y1 - b.y0) - (a.x1 - a.x0) * (a.y1 - a.y0); }), u, L;
    var wd = function (f) { return Math.min(f.x1 - f.x0 + 1, (f.y1 - f.y0 + 1) / 1.15); };   // 長い髪は顔より下まで入るので、横と縦の小さい方で見る
    if (fs.length) { u = wd(fs[0]); L = fs.filter(function (f) { return wd(f) > 0.4 * u; }).map(function (f) { var q = wd(f); return [(f.x0 + f.x1) / 2 - bb.x, f.y0 - bb.y + 0.62 * q * 1.15, q, q * 1.3]; }); }
    else { u = Math.max(8, 0.62 * (bb.chin - bb.head)); L = [[bb.mx, bb.head + 0.6 * (bb.chin - bb.head), u, u * 1.3]]; }
    return { u: Math.max(8, Math.min(u, 0.5 * bb.h)), H: bb.h, f: L };
  }
  // 計算用に縮めた絵：明るさと色（0〜1）・人の所だけ。顔の幅 150・全部で 120万画素まで
  function hPrep(data, w, h, gx) {
    var k = Math.min(1, 150 / gx.u, Math.sqrt(1.2e6 / (w * h))), W = Math.max(1, Math.ceil(w * k)), H = Math.max(1, Math.ceil(h * k)), n = W * H, R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n), A = new Float32Array(n), C = new Float32Array(n), x, y, i, j;
    for (y = 0; y < h; y++) { var o = Math.min(H - 1, y * k | 0) * W; for (x = 0; x < w; x++) { j = o + Math.min(W - 1, x * k | 0); C[j]++; i = (y * w + x) * 4; if (data[i + 3] > 128) { R[j] += data[i]; G[j] += data[i + 1]; B[j] += data[i + 2]; A[j]++; } } }
    for (j = 0; j < n; j++) { var a = A[j]; if (a) { R[j] /= a * 255; G[j] /= a * 255; B[j] /= a * 255; } A[j] = C[j] ? a / C[j] : 0; }
    var F = new Float32Array(n), Q = new Uint8Array(n), t = new Float32Array(n);   // F＝顔の近さ（1＝顔の中）・Q＝目から口の所（髪を入れない）
    gx.f.forEach(function (q) { var cx = q[0] * k, cy = q[1] * k, rx = q[2] * k * 0.55, ry = q[3] * k * 0.55; for (var yy = Math.max(0, cy - 2 * ry | 0); yy < Math.min(H, cy + 2 * ry); yy++) for (var xx = Math.max(0, cx - 2 * rx | 0); xx < Math.min(W, cx + 2 * rx); xx++) { var d = Math.hypot((xx - cx) / rx, (yy - cy) / ry), v = 1 - sst(0.95, 1.5, d); if (v > F[yy * W + xx]) F[yy * W + xx] = v; if (Math.hypot((xx - cx) / (rx * 0.72), (yy - cy - ry * 0.12) / (ry * 0.62)) < 1) Q[yy * W + xx] = 1; } });
    // 明るさ：顔は顔の中・服は服の中で広げる（肌の濃さの差は残す）
    var hf = new Uint32Array(256), hb = new Uint32Array(256); for (j = 0; j < n; j++) if (A[j] > 0.5) { t[j] = 0.299 * R[j] + 0.587 * G[j] + 0.114 * B[j]; (Q[j] ? hf : hb)[t[j] * 255 | 0]++; }
    var pc = function (hh, p) { var s = 0, c = 0, q; for (q = 0; q < 256; q++) s += hh[q]; for (q = 0; q < 256; q++) { c += hh[q]; if (c >= s * p) return q / 255; } return 1; };
    var hs = hf.some(function (v) { return v; }) ? hf : hb, f0 = pc(hs, 0.02), fm = pc(hs, 0.5), f1 = pc(hs, 0.985), b0 = pc(hb, 0.02), b1 = pc(hb, 0.985), top = Math.max(0.58, Math.min(0.96, 0.44 + fm * 1.0)), tg = Math.max(0.34, Math.min(0.72, 0.60 + (fm - 0.5) * 1.1)) / top, m0 = Math.max(0.1, Math.min(0.9, (fm - f0) / Math.max(0.05, f1 - f0))), gm = Math.log(tg) / Math.log(m0);
    for (j = 0; j < n; j++) if (A[j] > 0) { var l = 0.299 * R[j] + 0.587 * G[j] + 0.114 * B[j], tf = top * Math.pow(Math.max(0, Math.min(1, (l - f0) / Math.max(0.05, f1 - f0))), gm), tb = Math.max(0, Math.min(1, (l - b0) / Math.max(0.05, b1 - b0))), v2 = tf * F[j] + tb * (1 - F[j]), q2 = l > 0.004 ? v2 / l : 1;
      var sa = F[j] > 0.5 ? 1.08 : 1.3; R[j] = v2 + (R[j] - l) * Math.min(1.7, Math.max(0.8, q2)) * sa; G[j] = v2 + (G[j] - l) * Math.min(1.7, Math.max(0.8, q2)) * sa; B[j] = v2 + (B[j] - l) * Math.min(1.7, Math.max(0.8, q2)) * sa; t[j] = v2; }
    return { k: k, W: W, H: H, R: R, G: G, B: B, A: A, F: F, Q: Q, t: t };
  }
  // ぼかし（人の所だけで平均。3回の箱ぼかし＝なだらかなぼかしに近い）
  function hBlur(s, m, W, H, sig) {
    var r = Math.max(1, Math.round(sig * 1.0)), n = W * H, a = new Float32Array(n), b = new Float32Array(n), z = new Float32Array(n), x, y, i, p;
    for (i = 0; i < n; i++) { b[i] = m[i] > 0.5 ? 1 : 0; a[i] = b[i] ? s[i] : 0; }
    var run = function (v) { for (p = 0; p < 3; p++) { for (y = 0; y < H; y++) { var o = y * W, c = 0; for (x = -r; x < W; x++) { if (x + r < W) c += v[o + x + r]; if (x - r - 1 >= 0) c -= v[o + x - r - 1]; if (x >= 0) z[o + x] = c; } } for (x = 0; x < W; x++) { c = 0; for (y = -r; y < H; y++) { if (y + r < H) c += z[(y + r) * W + x]; if (y - r - 1 >= 0) c -= z[(y - r - 1) * W + x]; if (y >= 0) v[y * W + x] = c / ((2 * r + 1) * (2 * r + 1)); } } } };
    run(a); run(b); for (i = 0; i < n; i++) a[i] = b[i] > 1e-4 ? a[i] / b[i] : 0; return a;
  }
  function samp(v, W, H, x, y) { x = x < 0 ? 0 : x > W - 1.001 ? W - 1.001 : x; y = y < 0 ? 0 : y > H - 1.001 ? H - 1.001 : y; var a = x | 0, b = y | 0, fx = x - a, fy = y - b, i = b * W + a, r = W > 1 ? 1 : 0, d = H > 1 ? W : 0; return (v[i] * (1 - fx) + v[i + r] * fx) * (1 - fy) + (v[i + d] * (1 - fx) + v[i + d + r] * fx) * fy; }
  function u8(v) { v = v * 255; return v < 0 ? 0 : v > 255 ? 255 : v; }
  // 1) ドット：マスごとの平均の色を 25色までにしぼり、まわりに1マスの黒いふち
  function hDot(data, w, h, gx) {
    var P = hPrep(data, w, h, gx), c = Math.max(gx.u / 22, gx.H / 190) * gx.s, bl = hBlur(P.t, P.A, P.W, P.H, Math.max(1, gx.u * P.k * 0.045)), W = Math.ceil(w / c), H = Math.ceil(h / c), n = W * H, s = new Float32Array(n * 5), x, y, j, i, q;
    for (y = 0; y < P.H; y++) for (x = 0; x < P.W; x++) { i = y * P.W + x; j = (Math.min(H - 1, (y + 0.5) / P.k / c | 0) * W + Math.min(W - 1, (x + 0.5) / P.k / c | 0)) * 5; var a = P.A[i]; s[j + 4]++; if (a > 0.5) { var dk = P.t[i] < bl[i] - 0.05 ? (P.t[i] - bl[i]) * 1.1 : 0; s[j] += P.R[i] + dk; s[j + 1] += P.G[i] + dk; s[j + 2] += P.B[i] + dk; s[j + 3]++; } }
    var on = new Uint8Array(n), L = [], v = new Float32Array(n * 3), l0 = new Float32Array(n);
    for (j = 0; j < n; j++) if (s[j * 5 + 3] > 0.45 * s[j * 5 + 4] && s[j * 5 + 4]) { on[j] = 1; L.push(j); for (q = 0; q < 3; q++) v[j * 3 + q] = s[j * 5 + q] / s[j * 5 + 3]; l0[j] = 0.3 * v[j * 3] + 0.59 * v[j * 3 + 1] + 0.11 * v[j * 3 + 2]; }
    if (!L.length) return;
    L.forEach(function (p) { var m = 0, k = 0, px = p % W; [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, -1], [1, -1], [-1, 1]].forEach(function (d) { var X = px + d[0], z = p + d[0] + d[1] * W; if (X >= 0 && X < W && z >= 0 && z < n && on[z]) { m += l0[z]; k++; } }); if (k) { m = (l0[p] - m / k) * 0.6; for (q = 0; q < 3; q++) v[p * 3 + q] = Math.max(0, Math.min(1, v[p * 3 + q] + m)); } });   // 目鼻が消えないように、となりとの差を少し強める
    var o = new Uint8ClampedArray(n * 4), paint = function (M, K0) {   // 顔とほかで別に色をしぼる（肌が服の色に寄らない）
      if (!M.length) return; var K = Math.min(K0, M.length), pal = [], srt = M.slice().sort(function (a, b) { return l0[a] - l0[b] || a - b; }), e, best, bd, d;
      for (i = 0; i < K; i++) { j = srt[Math.floor((i + 0.5) * M.length / K)]; pal.push([v[j * 3], v[j * 3 + 1], v[j * 3 + 2]]); }
      var near = function (r, g, b) { best = 0; bd = 9; for (e = 0; e < K; e++) { d = (r - pal[e][0]) * (r - pal[e][0]) + 1.4 * (g - pal[e][1]) * (g - pal[e][1]) + (b - pal[e][2]) * (b - pal[e][2]); if (d < bd) { bd = d; best = e; } } return best; };
      for (var it = 0; it < 14; it++) { var S = pal.map(function () { return [0, 0, 0, 0]; }); M.forEach(function (p) { var z = S[near(v[p * 3], v[p * 3 + 1], v[p * 3 + 2])]; z[0] += v[p * 3]; z[1] += v[p * 3 + 1]; z[2] += v[p * 3 + 2]; z[3]++; }); S.forEach(function (z, m) { if (z[3]) pal[m] = [z[0] / z[3], z[1] / z[3], z[2] / z[3]]; }); }
      M.forEach(function (p) { var z = pal[near(v[p * 3], v[p * 3 + 1], v[p * 3 + 2])]; o[p * 4] = u8(z[0]); o[p * 4 + 1] = u8(z[1]); o[p * 4 + 2] = u8(z[2]); o[p * 4 + 3] = 255; }); };
    var isF = function (p) { return P.F[Math.min(P.H - 1, ((p / W | 0) + 0.5) * c * P.k | 0) * P.W + Math.min(P.W - 1, (p % W + 0.5) * c * P.k | 0)] > 0.6; };
    paint(L.filter(isF), 9); paint(L.filter(function (p) { return !isF(p); }), 16);
    L.forEach(function (p) { [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (g) { var X = p % W + g[0], z = p + g[0] + g[1] * W; if (X < 0 || X >= W || z < 0 || z >= n || on[z] || o[z * 4 + 3]) return; o[z * 4] = 20; o[z * 4 + 1] = 16; o[z * 4 + 2] = 28; o[z * 4 + 3] = 255; }); });
    for (y = 0; y < h; y++) { var yo = Math.min(H - 1, y / c | 0) * W; for (x = 0; x < w; x++) { j = (yo + Math.min(W - 1, x / c | 0)) * 4; i = (y * w + x) * 4; data[i] = o[j]; data[i + 1] = o[j + 1]; data[i + 2] = o[j + 2]; data[i + 3] = o[j + 3]; } }
  }
  // 点の集まりを、細長くなりにくい三角に分ける（ドロネー三角形分割・1点ずつ足す）。P＝[x0,y0,x1,y1…] → 三角の頂点の番号
  function delau(P, w, h) {
    var N = P.length / 2, m = Math.max(w, h) * 20, X = P.concat([w / 2 - m, -m, w / 2 + m, -m, w / 2, m * 1.5]), V = [N, N + 1, N + 2], E = [-1, -1, -1], dead = [0], last = 0;
    var side = function (a, b, x, y) { return (X[2 * b] - X[2 * a]) * (y - X[2 * a + 1]) - (X[2 * b + 1] - X[2 * a + 1]) * (x - X[2 * a]); };
    var inC = function (t, x, y) { var a = V[3 * t], b = V[3 * t + 1], c = V[3 * t + 2], ax = X[2 * a] - x, ay = X[2 * a + 1] - y, bx = X[2 * b] - x, by = X[2 * b + 1] - y, cx = X[2 * c] - x, cy = X[2 * c + 1] - y; return (ax * ax + ay * ay) * (bx * cy - cx * by) - (bx * bx + by * by) * (ax * cy - cx * ay) + (cx * cx + cy * cy) * (ax * by - bx * ay) > 0; };
    for (var p = 0; p < N; p++) { var x = X[2 * p], y = X[2 * p + 1], t = last, g = 0, i;
      for (; g < 20000; g++) { for (i = 0; i < 3; i++) if (side(V[3 * t + i], V[3 * t + (i + 1) % 3], x, y) < 0 && E[3 * t + i] >= 0) break; if (i === 3) break; t = E[3 * t + i]; }
      var bad = [t], st = [t], bn = []; dead[t] = 1;
      while (st.length) { var c = st.pop(); for (i = 0; i < 3; i++) { var q = E[3 * c + i]; if (q >= 0 && dead[q]) continue; if (q >= 0 && inC(q, x, y)) { dead[q] = 1; bad.push(q); st.push(q); } else bn.push([V[3 * c + i], V[3 * c + (i + 1) % 3], q, c]); } }
      bn = bn.filter(function (b) { return b[2] < 0 || !dead[b[2]]; });
      var by0 = {}, ids = bn.map(function (b) { var z = bad.length ? bad.pop() : dead.length; dead[z] = 0; by0[b[0]] = z; return z; });
      bn.forEach(function (b, k) { var z = ids[k]; V[3 * z] = b[0]; V[3 * z + 1] = b[1]; V[3 * z + 2] = p; E[3 * z] = b[2]; E[3 * z + 1] = by0[b[1]]; });
      bn.forEach(function (b, k) { var z = ids[k], r = E[3 * z + 1]; E[3 * r + 2] = z; if (b[2] >= 0) for (i = 0; i < 3; i++) if (V[3 * b[2] + i] === b[1] && V[3 * b[2] + (i + 1) % 3] === b[0]) E[3 * b[2] + i] = z; last = z; }); }
    var out = []; for (t = 0; t < dead.length; t++) if (!dead[t] && V[3 * t] < N && V[3 * t + 1] < N && V[3 * t + 2] < N) out.push([V[3 * t], V[3 * t + 1], V[3 * t + 2]]); return out;
  }
  // 2) ポリゴン：目鼻口と柄のきわほど小さい三角。1つの三角は1色（人の形のふちは切り抜きのまま）
  function hPoly(data, w, h, gx) {
    var P = hPrep(data, w, h, gx), W = P.W, H = P.H, n = W * H, u = gx.u * P.k, L = hBlur(P.t, P.A, W, H, Math.max(1, u * 0.012)), x, y, i, E = new Float32Array(n), hs = [];
    for (y = 1; y < H - 1; y++) for (x = 1; x < W - 1; x++) { i = y * W + x; if (P.A[i] > 0.5 && P.A[i - 1] > 0.5 && P.A[i + 1] > 0.5 && P.A[i - W] > 0.5 && P.A[i + W] > 0.5) { E[i] = Math.hypot(L[i + 1] - L[i - 1], L[i + W] - L[i - W]); if (P.F[i] > 0.9) hs.push(E[i]); } }
    hs.sort(function (a, b) { return a - b; }); var hi = Math.max(0.01, hs.length ? hs[Math.floor(hs.length * 0.95)] : 0.08), cand = [], bk = new Uint8Array(n), pts = [], ram = function (e, a, b, p, q) { var z = Math.max(0, Math.min(1, (e - a) / (b - a))); return p + (q - p) * z; };
    var put = function (px, py, r) { pts.push(px, py); var r2 = r * r, y0 = Math.max(0, py - r | 0), y1 = Math.min(H - 1, py + r | 0), x0 = Math.max(0, px - r | 0), x1 = Math.min(W - 1, px + r | 0); for (var b = y0; b <= y1; b++) for (var a = x0; a <= x1; a++) if ((a - px) * (a - px) + (b - py) * (b - py) <= r2) bk[b * W + a] = 1; };
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) { i = y * W + x; if (P.A[i] > 0.5) cand.push([E[i] / hi + 0.25 * hash(x, y, 9), i]); }
    cand.sort(function (a, b) { return b[0] - a[0]; });
    for (var c = 0; c < cand.length && pts.length < 24000; c++) { i = cand[c][1]; if (bk[i]) continue; var e = E[i] / hi, r = P.F[i] > 0.5 ? ram(e, 0.1, 0.9, 0.15, 0.05) : ram(e, 0.15, 0.9, 0.36, 0.13); put(i % W, (i / W) | 0, Math.max(1.2, r * u * gx.s)); }
    for (i = 0; i <= 8; i++) pts.push(W * i / 8, -2 - i * 0.01, W * i / 8, H + 2 + i * 0.01, -2 - i * 0.01, H * (i + 0.37) / 9, W + 2 + i * 0.01, H * (i + 0.37) / 9);
    // 近い順に足すと速い：細い帯ごとに行ったり来たり
    var B = Math.max(4, u * 0.5), o = []; for (i = 0; i < pts.length; i += 2) o.push([pts[i] + 0.01 * hash(i, 1, 4), pts[i + 1] + 0.01 * hash(i, 2, 5)]);
    o.sort(function (a, b) { var p = Math.floor(a[1] / B), q = Math.floor(b[1] / B); return p - q || (p & 1 ? b[0] - a[0] : a[0] - b[0]); }); var fl = []; o.forEach(function (a) { fl.push(a[0], a[1]); });
    var k = P.k, T = delau(fl, W, H);
    T.forEach(function (t) { var X = [fl[2 * t[0]] / k, fl[2 * t[1]] / k, fl[2 * t[2]] / k], Y = [fl[2 * t[0] + 1] / k, fl[2 * t[1] + 1] / k, fl[2 * t[2] + 1] / k], s = [0, 0, 0], m = 0, sp = [], y0 = Math.max(0, Math.ceil(Math.min(Y[0], Y[1], Y[2]))), y1 = Math.min(h - 1, Math.ceil(Math.max(Y[0], Y[1], Y[2])) - 1), a, b, z, j;
      for (b = y0; b <= y1; b++) { var l = Infinity, r = -Infinity; for (a = 0; a < 3; a++) { var c2 = (a + 1) % 3, ya = Y[a], yb = Y[c2]; if ((ya <= b) !== (yb <= b)) { z = X[a] + (b - ya) / (yb - ya) * (X[c2] - X[a]); if (z < l) l = z; if (z > r) r = z; } } l = Math.max(0, Math.ceil(l)); r = Math.min(w - 1, Math.ceil(r) - 1); if (r < l) continue; sp.push(b, l, r); }
      for (a = 0; a < sp.length; a += 3) for (z = sp[a + 1]; z <= sp[a + 2]; z += 1) { j = Math.min(H - 1, sp[a] * k | 0) * W + Math.min(W - 1, z * k | 0); if (P.A[j] > 0.5) { s[0] += P.R[j]; s[1] += P.G[j]; s[2] += P.B[j]; m++; } }
      if (!m) return; var cx = (X[0] + X[1] + X[2]) / 3 * k, cy = (Y[0] + Y[1] + Y[2]) / 3 * k, f = P.F[Math.min(H - 1, Math.max(0, cy | 0)) * W + Math.min(W - 1, Math.max(0, cx | 0))], v = (hash(cx * 7 | 0, cy * 7 | 0, 3) - 0.5) * (f > 0.5 ? 0.05 : 0.12), R = u8(s[0] / m + v), G = u8(s[1] / m + v), Q = u8(s[2] / m + v);   // 三角ごとに少しだけ明暗をずらす＝面が立って見える
      for (a = 0; a < sp.length; a += 3) for (z = sp[a + 1]; z <= sp[a + 2]; z++) { j = (sp[a] * w + z) * 4; if (data[j + 3]) { data[j] = R; data[j + 1] = G; data[j + 2] = Q; } } });
  }
  // 黒い線と黒い面の濃さ（0＝黒・1＝白）。顔の中の黒の割合をそろえる＝肌の濃さに関係なく目が見える
  function hInk(P, u, share, body) {
    var W = P.W, H = P.H, n = W * H, s = hBlur(P.t, P.A, W, H, Math.max(1, u * 0.007)), g = hBlur(s, P.A, W, H, u * 0.05), g2 = hBlur(s, P.A, W, H, u * 0.16), a = [], i;
    for (i = 0; i < n; i++) { var lf = P.F[i]; s[i] += (s[i] - g[i]) * (1.2 + 2.2 * lf) + (s[i] - g2[i]) * (0.5 + 0.5 * lf); if (P.A[i] > 0.5 && P.Q[i] && g2[i] > 0.27) a.push(s[i]); }   // 髪の黒い面は数えない
    a.sort(function (p, q) { return p - q; }); var th = a.length ? Math.max(0.14, a[Math.floor(a.length * share)]) : body;   // 0.14＝髪など、もともと黒い所は必ず黒
    for (i = 0; i < n; i++) s[i] -= th * P.F[i] + body * (1 - P.F[i]); return hBlur(s, P.A, W, H, 1);
  }
  // 3) アメコミ：色を3段の平らな面に・暗い側に網点・黒い線
  function hComic(data, w, h, gx) {
    var P = hPrep(data, w, h, gx), W = P.W, H = P.H, u = gx.u * P.k, k = P.k, sg = Math.max(1, u * 0.022), t = hBlur(P.t, P.A, W, H, sg), R = hBlur(P.R, P.A, W, H, sg), G = hBlur(P.G, P.A, W, H, sg), B = hBlur(P.B, P.A, W, H, sg), I = hInk(P, u, 0.12, 0.17), cell = Math.max(gx.u / 17, gx.H / 190);
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) { var i = (y * w + x) * 4; if (!data[i + 3]) continue; var X = (x + 0.5) * k - 0.5, Y = (y + 0.5) * k - 0.5, cx = X < 0 ? 0 : X > W - 1.001 ? W - 1.001 : X, cy = Y < 0 ? 0 : Y > H - 1.001 ? H - 1.001 : Y, p = cx | 0, z = cy | 0, fx = cx - p, fy = cy - z, j = z * W + p, jr = W > 1 ? 1 : 0, jd = H > 1 ? W : 0, w0 = (1 - fx) * (1 - fy), w1 = fx * (1 - fy), w2 = (1 - fx) * fy, w3 = fx * fy, m = function (v) { return v[j] * w0 + v[j + jr] * w1 + v[j + jd] * w2 + v[j + jd + jr] * w3; }, l = m(t), r = m(R), g = m(G), b = m(B), ink = sst(-0.03, 0.03, m(I));
      var q = 0.24 + 0.34 * sst(0.30, 0.36, l) + 0.34 * sst(0.60, 0.66, l), dd = l > 0.26 && l < 0.62 ? dot(x, y, cell, Math.PI / 4, 0.42 * (1 - sst(0.50, 0.62, l)) * sst(0.26, 0.36, l)) : 0, c = 1.55; q -= 0.16 * dd;
      data[i] = u8((q + (r - l) * c) * ink + 0.05 * (1 - ink)); data[i + 1] = u8((q + (g - l) * c) * ink + 0.04 * (1 - ink)); data[i + 2] = u8((q + (b - l) * c) * ink + 0.07 * (1 - ink)); }
  }
  // 4) 影絵：黒と生成りの2色
  function hKage(data, w, h, gx) {
    var P = hPrep(data, w, h, gx), I = hInk(P, gx.u * P.k, 0.19, 0.5), k = P.k;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) { var i = (y * w + x) * 4; if (!data[i + 3]) continue; var v = sst(-0.03, 0.03, samp(I, P.W, P.H, (x + 0.5) * k - 0.5, (y + 0.5) * k - 0.5)); data[i] = 12 + 234 * v; data[i + 1] = 12 + 231 * v; data[i + 2] = 15 + 219 * v; }
  }
  var HITO = { dot: hDot, poly: hPoly, comic: hComic, kage: hKage };

  // ---- 人の範囲（不透明な所の外わく） ----
  function bbox(rgba) {
    var w = rgba.width, h = rgba.height, d = rgba.data, x0 = w, x1 = -1, y0 = h, y1 = -1;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 128) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    // 体の真ん中（不透明な所の横の重心）：刀が横に出ていても体の位置で置くため
    var sx = 0, sn = 0; for (y = y0; y <= y1; y += 2) for (x = x0; x <= x1; x += 2) if (d[(y * w + x) * 4 + 3] > 128) { sx += x; sn++; }
    // 頭のてっぺん：上から見て、刀より太い（人の高さの 3.5% より広い）行が 5行続いた所。あご＝そこから体の 1/6.5 下
    var thr = 0.035 * (y1 - y0 + 1), run = 0, top = y0;
    for (y = y0; y <= y1; y++) { var c0 = 0; for (x = x0; x <= x1; x++) if (d[(y * w + x) * 4 + 3] > 128) c0++; if (c0 > thr) { if (++run >= 5) { top = y - 4; break; } } else run = 0; }
    return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, mx: sn ? sx / sn - x0 : (x1 - x0) / 2, head: top - y0, chin: top - y0 + (y1 - top) / 6.5 };
  }

  // フィルターをかけた人（切り抜きの大きさのまま・フィルターごとに1回だけ作って覚えておく）
  function person(cut, filter, mono) {
    cut._f = cut._f || {}; var key = filter + (mono ? '|m' : '');
    if (cut._f[key]) return cut._f[key];
    if (filter.indexOf(':') > 0) Object.keys(cut._f).forEach(function (k) { if (k.indexOf(filter.split(':')[0] + ':') === 0) delete cut._f[k]; });   // つまみを動かすたびに大きな絵をためない
    var bb = cut.bbox || (cut.bbox = bbox(cut.rgba));
    var src = document.createElement('canvas'); src.width = bb.w; src.height = bb.h;
    var sctx = src.getContext('2d'), img = sctx.createImageData(bb.w, bb.h), sd = cut.rgba.data, W = cut.rgba.width;
    for (var y = 0; y < bb.h; y++) { var o = ((y + bb.y) * W + bb.x) * 4; img.data.set(sd.subarray(o, o + bb.w * 4), y * bb.w * 4); }
    filterPixels(img.data, bb.w, bb.h, filter, bb.h / 110, HITO[filter.split(':')[0]] ? geoOf(cut) : null);
    if (mono) for (var q = 0, D = img.data; q < D.length; q += 4) { var g = 0.3 * D[q] + 0.59 * D[q + 1] + 0.11 * D[q + 2]; D[q] = D[q + 1] = D[q + 2] = g; }
    sctx.putImageData(img, 0, 0);
    return (cut._f[key] = src);
  }

  // 人の置き方（大きさと位置）。画面のなぞって消す所も同じ計算を使う
  //   高さで決めた大きさが、横に広すぎる時（上半身だけの写真・2人の写真）は、横幅で縮める
  //   （左右に置く時は画面の幅の maxSide まで＝文字を隠しすぎない／真ん中は maxCenter まで）
  //   写真の端で切れている人（腕や体が写真の右・左の端で切れている）は、切れた側を画面の端にそろえる（切れ目を見せない）
  // ---- 手で動かす（人・文字・帯）----
  //   o.adj = { p: 人, t: 文字（題）, b: 帯 }。それぞれ { dx, dy: 真ん中を動かす量（画面の幅・高さの割合）, s: 大きさの倍率, r: 回す角度（ラジアン・時計回り） }
//   回すのは、その物の真ん中を軸にする（12/14 Canva 型で足した）
  //   割合で持つので、画面の見本（525x600）と出来上がり（4200x4800）で同じ所に入る。動かしていない時は今までと1画素も同じ
  //   帯の範囲（テンプレートの絵の中の割合）。文字＝テンプレートの字のうち、帯の範囲の外の全部
  var BAND = { A: [0, 552 / 600, 1, 1], B: [0, 552 / 600, 1, 1], C: [0, 552 / 600, 1, 1], D: [0, 552 / 600, 1, 1], E: [0, 552 / 600, 1, 1], F: [0, 552 / 600, 1, 1], l: [0, 545 / 600, 1, 1], m: [0, 545 / 600, 1, 1], o: [0, 528 / 600, 1, 1], q: [0, 534 / 600, 1, 1], r: [0, 532 / 600, 1, 1], s: [0, 555 / 600, 1, 1], t: [0, 562 / 600, 1, 1], u: [0, 545 / 600, 1, 1], v: [0, 540 / 600, 1, 1], w: [0, 524 / 600, 1, 1], x: [0, 520 / 600, 1, 1], y: [0, 556 / 600, 1, 1], a: [0, 0.905, 1, 1], b: [116 / 525, 515 / 600, 408 / 525, 546 / 600], c: [110 / 525, 455 / 600, 415 / 525, 510 / 600], d: [260 / 525, 398 / 600, 516 / 525, 432 / 600], e: [440 / 525, 365 / 600, 522 / 525, 462 / 600],
    h: [0, 0.88, 1, 1], i: [0, 0.878, 1, 1], j: [0, 0.88, 1, 1], k: [0, 0.93, 1, 1] };
  var ADJ0 = function () { return { p: { dx: 0, dy: 0, s: 1, r: 0 }, t: { dx: 0, dy: 0, s: 1, r: 0 }, b: { dx: 0, dy: 0, s: 1, r: 0 } }; };
  function isId(a) { return !a || (Math.abs(a.dx) < 1e-9 && Math.abs(a.dy) < 1e-9 && Math.abs(a.s - 1) < 1e-9 && Math.abs(a.r || 0) < 1e-9 && !a.f); }
  // 四角 r の真ん中を軸に ang だけ回して fn を描く（ang が 0 なら今までと同じ描き方）
  // 12/16 flip＝左右反転（台帳20番）：四角の真ん中で左右を入れ替えてから回す
  function rotAt(ctx, r, ang, fn, flip) { if (!ang && !flip) { fn(); return; } var cx = r[0] + r[2] / 2, cy = r[1] + r[3] / 2; ctx.save(); ctx.translate(cx, cy); if (ang) ctx.rotate(ang); if (flip) ctx.scale(-1, 1); ctx.translate(-cx, -cy); fn(); ctx.restore(); }
  function adjRect(r, a, outW, outH) { if (isId(a)) return r; var cx = r[0] + r[2] / 2 + a.dx * outW, cy = r[1] + r[3] / 2 + a.dy * outH, w = r[2] * a.s, h = r[3] * a.s; return [cx - w / 2, cy - h / 2, w, h]; }
  // 文字（題）の外わく：テンプレートの字のうち帯の外にある所（割合）。デザインごとに1回だけ数える（色が違っても形は同じ）
  var TT = {};
  function titleBox(d, img) {
    if (TT[d]) return TT[d];
    var c = document.createElement('canvas'); c.width = 525; c.height = 600; var x = c.getContext('2d'); x.drawImage(img, 0, 0, 525, 600);
    var a = x.getImageData(0, 0, 525, 600).data, B = BAND[d], x0 = 525, x1 = -1, y0 = 600, y1 = -1;
    for (var y = 0; y < 600; y++) for (var xx = 0; xx < 525; xx++) { if (a[(y * 525 + xx) * 4 + 3] <= 20) continue; if (xx >= B[0] * 525 && xx < B[2] * 525 && y >= B[1] * 600 && y < B[3] * 600) continue;
      if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return (TT[d] = x1 < 0 ? [0, 0, 1, 1] : [x0 / 525, y0 / 600, (x1 + 1) / 525, (y1 + 1) / 600]);
  }
  // 人・文字・帯の今の四角（画面の点で [x, y, 幅, 高さ]）。base＝動かす前・now＝動かした後（枠と、動かせる範囲の計算に使う）
  function objRects(cut, o, outW, outH) {
    var L = TPL[o.d], o0 = {}, k; for (k in o) o0[k] = o[k]; o0.adj = null;
    var P = place(cut, o0, outW, outH), base = { p: [P.dx, P.dy, P.dw, P.dh] };
    if (L.none) { base.t = [0, 0, 0, 0]; base.b = [0, 0, 0, 0]; } // なし：字と帯はない（選べない）
    else if (L.group) { base.t = P.title; base.b = P.band; }
    else { var T = titleBox(o.d, L.clip && o.front || o.img), B = BAND[o.d]; base.t = [T[0] * outW, T[1] * outH, (T[2] - T[0]) * outW, (T[3] - T[1]) * outH]; base.b = [B[0] * outW, B[1] * outH, (B[2] - B[0]) * outW, (B[3] - B[1]) * outH]; }
    var A = o.adj || ADJ0(), now = {}, rot = {}; ['p', 't', 'b'].forEach(function (q) { now[q] = adjRect(base[q], A[q], outW, outH); rot[q] = (A[q] && A[q].r) || 0; });
    return { base: base, now: now, rot: rot };
  }
  function place(cut, o, outW, outH) {
    var P0 = place0(cut, o, outW, outH);
    if (!o.adj || isId(o.adj.p)) return P0;
    var r = adjRect([P0.dx, P0.dy, P0.dw, P0.dh], o.adj.p, outW, outH), P = {}, k; for (k in P0) P[k] = P0[k];
    P.dx = r[0]; P.dy = r[1]; P.dw = r[2]; P.dh = r[3]; P.scale = P0.scale * o.adj.p.s; return P;
  }
  // 広告：体の真ん中を面の真ん中に。頭の上（top）から描いて足は面の下で切る。背が足りない写真は面の下にそろえる（宙に浮かせない）
  function placeClip(cut, L, o, outW) {
    var u = outW / 525, C = L.clip, bb = cut.bbox || (cut.bbox = bbox(cut.rgba)), W = cut.rgba.width, d = cut.rgba.data, x, y, n, a = -1, b = -1, col = function (x) { var n = 0; for (var y = bb.y; y < bb.y + bb.h; y += 2) if (d[(y * W + x) * 4 + 3] > 128) n += 2; return n / bb.h; };
    for (x = bb.x; x < bb.x + bb.w; x++) if (col(x) > 0.035) { if (a < 0) a = x; b = x; } // 刀のように細い所は体に数えない
    if (a < 0) { a = bb.x; b = bb.x + bb.w - 1; }
    var bw = b - a + 1, cL = bb.x <= 1 && col(0) >= FIT.edge, cR = bb.x + bb.w >= W - 1 && col(W - 1) >= FIT.edge, k = o.size === 'small' ? 0.8 : 1;
    var s = (cL && cR) ? C[2] / bb.w : Math.min(L.ph * k / bb.h, 0.98 * C[2] / bw); if ((cut.faces || []).length === 1 && bb.h * s < 0.8 * C[3]) s = Math.min(s * 1.3, 0.8 * C[3] / bb.h); // 1人で横に構えた写真：腕や刀の先は切れてよいので、人を大きく
    var dw = bb.w * s, dh = bb.h * s;
    var dx = C[0] + C[2] / 2 - ((a + b + 1) / 2 - bb.x) * s, dy = Math.max(L.top, C[1] + C[3] - dh);
    if (cL) dx = C[0]; else if (cR) dx = C[0] + C[2] - dw;
    return { scale: s * u, dw: dw * u, dh: dh * u, dx: dx * u, dy: dy * u };
  }
  function clipIn(ctx, d, outW, fn) { var C = TPL[d].clip, u = outW / 525; if (!C) { fn(); return; } ctx.save(); ctx.beginPath(); ctx.rect(C[0] * u, C[1] * u, C[2] * u, C[3] * u); ctx.clip(); fn(); ctx.restore(); }
  function shadeIn(ctx, d, outW) { var S = TPL[d].shade; if (!S) return; var u = outW / 525, C = TPL[d].clip, g = ctx.createLinearGradient(0, S[0] * u, 0, S[1] * u); g.addColorStop(0, 'rgba(20,14,10,0)'); g.addColorStop(1, 'rgba(20,14,10,' + S[2] + ')'); ctx.fillStyle = g; ctx.fillRect(C[0] * u, S[0] * u, C[2] * u, (C[1] + C[3] - S[0]) * u); }
  function place0(cut, o, outW, outH) {
    if (TPL[o.d].clip) return placeClip(cut, TPL[o.d], o, outW);
    if (TPL[o.d].none) return placeNone(cut, outW, outH, o);
    if (TPL[o.d].group) return placeGroup(cut, TPL[o.d], outW, outH);
    var L = TPL[o.d], bb = cut.bbox || (cut.bbox = bbox(cut.rgba)), W = cut.rgba.width, pos = o.pos || L.pos;
    var sH = outH * L.h[o.size || 'big'] / bb.h, maxW = (L.gw || (pos === 'center' ? FIT.maxCenter : FIT.maxSide)) * outW, sW = maxW / bb.w;
    // 端で切れている：写真の左・右の端の列にある不透明な所を数える。
    //   体が切れている＝人の高さの FIT.edge 以上／刀の先などが触れている＝FIT.touch 以上
    var edgeN = function (x) { var c = 0, d = cut.rgba.data; for (var y = bb.y; y < bb.y + bb.h; y++) if (d[(y * W + x) * 4 + 3] > 128) c++; return c / bb.h; };
    var eL = bb.x <= 1 ? edgeN(0) : 0, eR = bb.x + bb.w >= W - 1 ? edgeN(W - 1) : 0;
    var bL = eL >= FIT.edge, bR = eR >= FIT.edge, aL = eL >= FIT.touch, aR = eR >= FIT.touch;
    // 体が片側で切れ、反対側にも何か触れている（2人・横に出た刀）＝横幅を画面の幅にそろえて両方の端につける
    // 体が片側だけで切れている＝画面の幅の maxCut まで・切れた側を画面の端につける
    // 刀の先だけが触れている＝置く側（右に置く時の右）だけ端につける（刀が画面の外へ続いて見える）
    var full = (bL || bR) && aL && aR, fL = full || bL || (!bR && aL && pos === 'left'), fR = full || bR || (!bL && aR && pos === 'right');
    var scale = full ? outW / bb.w : (bL || bR) ? Math.min(sH, FIT.maxCut * outW / bb.w) : Math.min(sH, sW), dw = bb.w * scale, dh = bb.h * scale;
    var dx = outW * L.x[pos] - bb.mx * scale, dy = outH * L.foot - dh;
    if (dw <= outW) { if (dx < 0) dx = 0; if (dx + dw > outW) dx = outW - dw; } // 画面からはみ出さない（入る大きさの時）
    if (full || fL) dx = 0; else if (fR) dx = outW - dw;
    // 2人以上（AI の顔が2つ以上）で、両端が写真で切れていない時（テンプレート b〜e）：置き方（左・右）にかかわらず、全員の体の幅を画面の幅の FIT.group に合わせて
    //   できるだけ大きく、真ん中に置く。体の幅は、刀のように細い所（人の高さの 3.5% 以下の列）を数えない（刀は画面の外へ出てよい）
    var fc = cut.faces || [];
    //   テンプレート a（大きな縦の字が人の後ろ）は今までのまま：全員を画面の幅いっぱいにすると、題の字がほとんど隠れるため
    if (fc.length >= 2 && !full && (L.head || L.gw)) {
      var d2 = cut.rgba.data, thr = 0.035 * bb.h, bx0 = -1, bx1 = -1;
      for (var x = bb.x; x < bb.x + bb.w; x++) { var cn = 0; for (var y = bb.y; y < bb.y + bb.h; y += 2) if (d2[(y * W + x) * 4 + 3] > 128) cn += 2; if (cn > thr) { if (bx0 < 0) bx0 = x; bx1 = x; } }
      if (bx0 >= 0) {
        var bw = bx1 - bx0 + 1, gS = Math.min(outH * L.h[o.size || 'big'] / bb.h, (L.gw || FIT.group) * outW / bw);
        scale = gS; dw = bb.w * scale; dh = bb.h * scale; dy = outH * L.foot - dh;
        dx = (outW - bw * scale) / 2 - (bx0 - bb.x) * scale;
        if (bL) dx = 0; else if (bR) dx = outW - dw; // 片側だけ切れている時は、切れた側を画面の端に
      }
    }
    return { scale: scale, dw: dw, dh: dh, dx: dx, dy: dy };
  }
  // F・G の置き方：帯を一番下（下の余白は画面の高さの 3%）・人の足もとを帯のすぐ上・全員の体の幅を画面の幅の 96%（刀は数えない）
  //   人の高さは、画面の上 25% を題のために残す所まで。題は、いちばん高い頭より上に入る大きさ（横幅の上限は L.tw）
  function placeGroup(cut, L, outW, outH) {
    var bb = cut.bbox || (cut.bbox = bbox(cut.rgba)), W = cut.rgba.width, d = cut.rgba.data, thr = 0.035 * bb.h, bx0 = -1, bx1 = -1, hd = 0, x, y;
    for (x = bb.x; x < bb.x + bb.w; x++) { var cn = 0; for (y = bb.y; y < bb.y + bb.h; y++) if (d[(y * W + x) * 4 + 3] > 128) cn++; if (cn > thr) { if (bx0 < 0) bx0 = x; bx1 = x; } }
    for (y = bb.y; y < bb.y + bb.h; y++) { var rn = 0; for (x = bb.x; x < bb.x + bb.w; x++) if (d[(y * W + x) * 4 + 3] > 128) rn++; if (rn > thr) { hd = y - bb.y; break; } }
    if (bx0 < 0) { bx0 = bb.x; bx1 = bb.x + bb.w - 1; }
    var m = Math.round(0.03 * outH), bw = L.bw * outW, ba = (L.band[3] - L.band[1]) * 600 / ((L.band[2] - L.band[0]) * 525), bh = Math.round(bw * ba), by = outH - m - bh;
    var foot = by - Math.round(6 * outW / 840), bodyW = bx1 - bx0 + 1, scale = Math.min(0.96 * outW / bodyW, (foot - 0.25 * outH) / bb.h);
    var dw = bb.w * scale, dh = bb.h * scale, dx = (outW - bodyW * scale) / 2 - (bx0 - bb.x) * scale, dy = foot - dh;
    var ta = (L.title[3] - L.title[1]) * 600 / ((L.title[2] - L.title[0]) * 525), room = dy + hd * scale - Math.round(12 * outW / 840) - m, tw = Math.min(L.tw * outW, room / ta);
    return { scale: scale, dw: dw, dh: dh, dx: dx, dy: dy, title: [(outW - tw) / 2, m, tw, tw * ta], band: [(outW - bw) / 2, by, bw, bh] };
  }
  // なしの置き方：体の幅（人の高さの 3.5% より太い列。刀は数えない）を真ん中に、幅 8 割・高さ 9 割に収まる大きさ・足もとは下から 5%
  function placeNone(cut, outW, outH, o) {
    var bb = cut.bbox || (cut.bbox = bbox(cut.rgba)), W = cut.rgba.width, d = cut.rgba.data, thr = 0.035 * bb.h, bx0 = -1, bx1 = -1, x, y;
    // 12/18 運営「なしの絵で人がはみ出している」：選ぶ所の見本の絵（o.fitAll）は、人の全体（刀・広げた腕も）が入る大きさで真ん中に
    if (o && o.fitAll) { var sA = Math.min(0.92 * outW / bb.w, 0.92 * outH / bb.h); return { scale: sA, dw: bb.w * sA, dh: bb.h * sA, dx: (outW - bb.w * sA) / 2, dy: (outH - bb.h * sA) / 2 }; }
    for (x = bb.x; x < bb.x + bb.w; x++) { var cn = 0; for (y = bb.y; y < bb.y + bb.h; y++) if (d[(y * W + x) * 4 + 3] > 128) cn++; if (cn > thr) { if (bx0 < 0) bx0 = x; bx1 = x; } }
    if (bx0 < 0) { bx0 = bb.x; bx1 = bb.x + bb.w - 1; }
    var bodyW = bx1 - bx0 + 1, scale = Math.min(0.8 * outW / bodyW, 0.9 * outH / bb.h), dw = bb.w * scale, dh = bb.h * scale;
    return { scale: scale, dw: dw, dh: dh, dx: (outW - bodyW * scale) / 2 - (bx0 - bb.x) * scale, dy: outH * 0.95 - dh };
  }
  var FIT = { maxSide: 0.66, maxCenter: 0.92, maxCut: 0.8, edge: 0.1, touch: 0.005, group: 0.96 };

  // 12/16 台帳11番「写真を足す・隠す・削除」：同じ組のほかの写真の人（o.ex＝[{ id:'1'〜, cut }]）も重ねる
  //   o.adj[id]＝その人の動かした分（人 p と同じ形）・o.adj.h＝隠す／消した印（{ p:1, '1':1 }）・o.lay＝レイヤーの並び（上に重なる物から。数字＝足した人）
  //   足した人がいない・隠していない時は、今までと1画素も同じ
  function exOf(o, id) { var L = o.ex || []; for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; }
  function shown(o, id) { var h = o.adj && o.adj.h; if (h && h[id]) return false; return id === 'p' || !!exOf(o, id); }
  // 人を描く順（下から）。並び o.lay（無ければ p だけ）のうち、人（p と数字）で見えている物
  function persons(o) { var lay = o.lay || 'p', a = []; lay.split('').reverse().forEach(function (q) { if ((q === 'p' || /\d/.test(q)) && shown(o, q)) a.push(q); }); return a; }
  function pCut(cut, o, id) { return id === 'p' ? cut : exOf(o, id).cut; }
  function pOpt(o, id) { if (id === 'p') return o; var o2 = {}, k; for (k in o) o2[k] = o[k]; o2.adj = { p: (o.adj && o.adj[id]) || { dx: 0, dy: 0, s: 1, r: 0 } }; return o2; }
  // その人の四角（画面の点）と角度
  function pRect(cut, o, id, outW, outH) { var c = pCut(cut, o, id), P = place(c, pOpt(o, id), outW, outH), a = id === 'p' ? (o.adj && o.adj.p) : (o.adj && o.adj[id]); return { P: P, c: c, r: [P.dx, P.dy, P.dw, P.dh], ang: (a && a.r) || 0, f: !!(a && a.f) }; }
  // 人を描く。デザインに edge がある時は、先に白いふち（切り抜きの形を太らせた白）を敷く。ぼかしは使わない（透けた色は印刷できないため）
  function edgeOf(cut, r) {
    cut._f = cut._f || {}; var key = 'edge', e = cut._f[key]; if (e && e.r === r) return e;
    var bb = cut.bbox || (cut.bbox = bbox(cut.rgba)), W = cut.rgba.width, d = cut.rgba.data, m = r + 2, s = document.createElement('canvas'), c = document.createElement('canvas'), x, y, a;
    s.width = bb.w; s.height = bb.h; c.width = bb.w + 2 * m; c.height = bb.h + 2 * m;
    var sx = s.getContext('2d'), im = sx.createImageData(bb.w, bb.h), q = im.data;
    for (y = 0; y < bb.h; y++) for (x = 0; x < bb.w; x++) { a = (d[((y + bb.y) * W + x + bb.x) * 4 + 3] - 64) * 2; if (a <= 0) continue; var i = (y * bb.w + x) * 4; q[i] = q[i + 1] = q[i + 2] = 255; q[i + 3] = a > 255 ? 255 : a; }
    sx.putImageData(im, 0, 0); var cx = c.getContext('2d');
    for (a = 0; a < 24; a++) cx.drawImage(s, m + r * Math.cos(a * Math.PI / 12), m + r * Math.sin(a * Math.PI / 12));
    cx.drawImage(s, m, m); e = { c: c, r: r, m: m }; cut._f[key] = e; return e;
  }
  function pDraw(ctx, d, cut, src, x, y, w, h, outW) {
    var L = TPL[d]; if (L.edge) { var k = w / src.width, e = edgeOf(cut, Math.max(1, Math.min(60, Math.round(L.edge * outW / 525 / k)))); ctx.drawImage(e.c, x - e.m * k, y - e.m * k, e.c.width * k, e.c.height * k); }
    ctx.drawImage(src, x, y, w, h);
  }
  // 日付（2026.12.28）：数字の絵 num.png（1字 80 の幅・字の大きさ 104・下の線 98）を、右端をそろえて並べる
  var NW = [0.6919, 0.4414, 0.6377, 0.6567, 0.6885, 0.6338, 0.6616, 0.5879, 0.6641, 0.6616, 0.3525];
  function drawDate(ctx, o, outW) {
    var L = TPL[o.d]; if (!L.date || !o.num || !o.date) return; var u = outW / 525, s = L.date[2] * u, g = 0.08 * s, x = L.date[0] * u, k = s / 104;
    o.date.split('').reverse().forEach(function (ch) { var n = ch === '.' ? 10 : +ch; x -= NW[n] * s; ctx.drawImage(o.num, n * 80, 0, 80, 120, x, L.date[1] * u - 98 * k, 80 * k, 120 * k); x -= g; });
  }
  function drawPerson(ctx, cut, o, id, outW, outH) { var R = pRect(cut, o, id, outW, outH), src = person(R.c, o.filter || 'plane', TPL[o.d].mono); rotAt(ctx, R.r, R.ang, function () { pDraw(ctx, o.d, R.c, src, R.r[0], R.r[1], R.r[2], R.r[3], outW); }, R.f); }

  // ---- 12/18 足した文字（運営の決め：自由に打てる文字）----
  //   o.tx＝[{ id:'A'〜, s, font, hex }]・o.adj[id]＝動かした分（人と同じ形）。いつも一番手前に描く。大きさは画面の高さの割合なので、画面の絵（525x600）と書き出し（4200x4800）で同じ所に同じ大きさで入る
  var TXF = { bold: ['900', '"Noto Sans JP","Noto Sans CJK JP","Hiragino Sans","Yu Gothic",sans-serif'], thin: ['300', '"Noto Sans JP","Noto Sans CJK JP","Hiragino Sans","Yu Gothic",sans-serif'],
    min: ['700', '"Noto Serif JP","Noto Serif CJK JP","Hiragino Mincho ProN","Yu Mincho",serif'], fude: ['400', '"JF Fude","Noto Serif CJK JP",serif'] };
  var TXF_IDS = ['bold', 'thin', 'min', 'fude'];
  function txFont(f, px) { var a = TXF[f] || TXF.bold; return a[0] + ' ' + px + 'px ' + a[1]; }
  var MC = null;
  function txOf(o, id) { var L = o.tx || []; for (var i = 0; i < L.length; i++) if (L[i].id === id) return { t: L[i], i: i }; return null; }
  // その文字の四角（画面の点）と角度。base＝動かす前
  function txRect(o, id, outW, outH, base) {
    var f = txOf(o, id); if (!f) return { r: [0, 0, 0, 0], ang: 0 };
    var px = 0.075 * outH; if (!MC) MC = document.createElement('canvas').getContext('2d');
    MC.font = txFont(f.t.font, px); var w = Math.max(px * 0.6, MC.measureText(f.t.s || ' ').width), h = px * 1.3;
    var cx = outW / 2, cy = outH * (0.42 + 0.09 * (f.i % 5)), r = [cx - w / 2, cy - h / 2, w, h], a = base ? null : (o.adj && o.adj[id]);
    return { r: adjRect(r, a, outW, outH), ang: (a && a.r) || 0, px: px * ((a && a.s) || 1), t: f.t };
  }
  function drawTexts(ctx, o, outW, outH) {
    (o.tx || []).forEach(function (t) { if (!t.s) return; var R = txRect(o, t.id, outW, outH), r = R.r, cx = r[0] + r[2] / 2, cy = r[1] + r[3] / 2;
      rotAt(ctx, r, R.ang, function () { ctx.save(); ctx.font = txFont(t.font, R.px); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = t.hex || '#E00010';
        if (/^#?f{3,6}$/i.test(t.hex || '')) { ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = R.px * 0.08; }   // 白い字は明るい所でも読めるように薄い影
        ctx.fillText(t.s, cx, cy); ctx.restore(); }); });
  }
  function compose(cut, o, outW, outH) { var c = compose0(cut, o, outW || W0, outH || H0); if (o.tx && o.tx.length) drawTexts(c.getContext('2d'), o, c.width, c.height); return c; }

  // 合成：o = { d:'a'〜'e', img: テンプレートの絵, front: 白い字だけの絵（b だけ）, filter, pos, size }
  function compose0(cut, o, outW, outH) {
    outW = outW || W0; outH = outH || H0;
    var L = TPL[o.d], c = document.createElement('canvas'); c.width = outW; c.height = outH;
    var ctx = c.getContext('2d'); if (!ctx) throw new Error('canvas を作れません（' + outW + 'x' + outH + '）');
    ctx.imageSmoothingQuality = 'high';
    if (L.none) { // なし：切り抜いた人だけ（地は透きとおりのまま）
      persons(o).forEach(function (id) { drawPerson(ctx, cut, o, id, outW, outH); });
      return c;
    }
    if (L.group) { // F・G：題 → 人 → 帯 の順に描く（o.img は L.src のテンプレートの絵）
      var Q = place(cut, o, outW, outH), iw0 = o.img.naturalWidth || o.img.width, ih0 = o.img.naturalHeight || o.img.height, sp = person(cut, o.filter || 'plane');
      var part = function (r, to) { ctx.drawImage(o.img, iw0 * r[0], ih0 * r[1], iw0 * (r[2] - r[0]), ih0 * (r[3] - r[1]), to[0], to[1], to[2], to[3]); };
      var A0 = o.adj || {}, rr = function (a) { return (a && a.r) || 0; }, tR = adjRect(Q.title, A0.t, outW, outH), bR = adjRect(Q.band, A0.b, outW, outH);
      rotAt(ctx, tR, rr(A0.t), function () { part(L.title, tR); });
      persons(o).forEach(function (id) { if (id === 'p') rotAt(ctx, [Q.dx, Q.dy, Q.dw, Q.dh], rr(A0.p), function () { ctx.drawImage(sp, Q.dx, Q.dy, Q.dw, Q.dh); }, !!(A0.p && A0.p.f)); else drawPerson(ctx, cut, o, id, outW, outH); });
      rotAt(ctx, bR, rr(A0.b), function () { part(L.band, bR); });
      return c;
    }
    // 文字か帯を動かした時だけ、テンプレートの絵を「文字」と「帯」に分けて描く（動かしていない時は今までの描き方のまま）
    var AJ = o.adj || {}, tMv = !isId(AJ.t) || !isId(AJ.b), BR = BAND[o.d];
    var around = function (r, a) { var cx = r[0] + r[2] / 2, cy = r[1] + r[3] / 2; ctx.translate(cx + a.dx * outW, cy + a.dy * outH); if (a.r) ctx.rotate(a.r); ctx.scale(a.s, a.s); ctx.translate(-cx, -cy); };
    var bandPx = [BR[0] * outW, BR[1] * outH, (BR[2] - BR[0]) * outW, (BR[3] - BR[1]) * outH];
    var drawTitle = function (img) { var T = titleBox(o.d, L.clip && o.front || o.img), tr = [T[0] * outW, T[1] * outH, (T[2] - T[0]) * outW, (T[3] - T[1]) * outH];
      ctx.save(); around(tr, AJ.t || { dx: 0, dy: 0, s: 1 }); ctx.beginPath(); ctx.rect(0, 0, outW, outH); ctx.rect(bandPx[0], bandPx[1], bandPx[2], bandPx[3]); ctx.clip('evenodd'); ctx.drawImage(img, 0, 0, outW, outH); ctx.restore(); };
    var drawBand = function (img) { ctx.save(); around(bandPx, AJ.b || { dx: 0, dy: 0, s: 1 }); ctx.beginPath(); ctx.rect(bandPx[0], bandPx[1], bandPx[2], bandPx[3]); ctx.clip(); ctx.drawImage(img, 0, 0, outW, outH); drawDate(ctx, o, outW); ctx.restore(); };
    var panel = function () { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, outW, bandPx[1]); ctx.clip(); ctx.drawImage(o.img, 0, 0, outW, outH); ctx.restore(); }; // 広告の面（動かない）
    var tpl = function (img) { if (!tMv) ctx.drawImage(img, 0, 0, outW, outH); else { drawTitle(img); drawBand(img); } };
    // 12/15 運営「レイヤーをドラッグ&ドロップで調整したい」：並びを変えた時（adj.o＝上に重なる物から）は、その順に下から描く
    //   p＝人・t＝文字・b＝帯・g＝背景（B の赤い丸。テンプレートから白い字を抜いた物）。並びが初めのままなら今までの描き方
    var ORD0 = { A: 'btpg', B: 'btpg', C: 'btpg', D: 'btpg', E: 'bptg', F: 'btpg', a: 'bpt', b: 'btpg', c: 'btp', d: 'btp', e: 'btp', h: 'bpt', i: 'bpt', j: 'bpt', k: 'btpg', l: 'bpt', m: 'bpt', o: 'bpt', q: 'bpt', r: 'bpt', s: 'bpt', t: 'btpg', u: 'bpt', v: 'bpt', w: 'bpt', x: 'bpt', y: 'bpt' };
    if (AJ.o && ORD0[o.d] && AJ.o.replace(/\d/g, '') !== ORD0[o.d]) {
      var bb2 = cut.bbox || (cut.bbox = bbox(cut.rgba)), src2 = person(cut, o.filter || 'plane', L.mono), P2 = place(cut, o, outW, outH), pR2 = (AJ.p && AJ.p.r) || 0, bgI = null;
      if (L.front === 'white' && o.front && !L.clip) { bgI = document.createElement('canvas'); bgI.width = outW; bgI.height = outH; var bx = bgI.getContext('2d'); bx.drawImage(o.img, 0, 0, outW, outH); bx.globalCompositeOperation = 'destination-out'; bx.drawImage(o.front, 0, 0, outW, outH); }
      AJ.o.split('').reverse().forEach(function (q) {
        if (L.clip && q === 'g') panel();
        else if (q === 'p') clipIn(ctx, o.d, outW, function () { if (shown(o, 'p')) rotAt(ctx, [P2.dx, P2.dy, P2.dw, P2.dh], pR2, function () { pDraw(ctx, o.d, cut, src2, P2.dx, P2.dy, P2.dw, P2.dh, outW); }, !!(AJ.p && AJ.p.f)); shadeIn(ctx, o.d, outW); });
        else if (/\d/.test(q)) clipIn(ctx, o.d, outW, function () { if (shown(o, q)) drawPerson(ctx, cut, o, q, outW, outH); });
        else if (q === 't') drawTitle(L.front === 'white' && o.front ? o.front : o.img);
        else if (q === 'b') drawBand(o.img);
        else if (q === 'g' && bgI) drawTitle(bgI);
      });
      return c;
    }
    if (L.clip) { panel(); if (L.wb && o.front) drawTitle(o.front); } else if (L.back) tpl(o.img);
    var bb = cut.bbox || (cut.bbox = bbox(cut.rgba)), src = person(cut, o.filter || 'plane', L.mono);
    var P = place(cut, o, outW, outH), scale = P.scale, dw = P.dw, dh = P.dh, dx = P.dx, dy = P.dy;
    var pR = (AJ.p && AJ.p.r) || 0, pF = !!(AJ.p && AJ.p.f), pRect = [dx, dy, dw, dh], PL = persons(o);
    clipIn(ctx, o.d, outW, function () { PL.forEach(function (id) { if (id === 'p') rotAt(ctx, pRect, pR, function () { pDraw(ctx, o.d, cut, src, dx, dy, dw, dh, outW); }, pF); else drawPerson(ctx, cut, o, id, outW, outH); }); shadeIn(ctx, o.d, outW); });
    if (L.clip) { if (!L.wb && o.front) drawTitle(o.front); drawBand(o.img); return c; }
    var f = L.front;
    if (f === 'all') tpl(o.img);
    else if (f === 'white' && o.front) { tpl(o.front); if (L.bandFront) drawBand(o.img); } // 12/15 運営「下の帯の文字は帯ごと手前がいい」
    else if (f && f.rect && tMv) drawBand(o.img);
    else if (f && f.rect) { var iw = o.img.naturalWidth || o.img.width, ih = o.img.naturalHeight || o.img.height, r = f.rect;
      ctx.drawImage(o.img, iw * r[0], ih * r[1], iw * (r[2] - r[0]), ih * (r[3] - r[1]), outW * r[0], outH * r[1], outW * (r[2] - r[0]), outH * (r[3] - r[1])); drawDate(ctx, o, outW); }
    // 回した時は、人の向きのまま「あごより上」を切り出す（四角は画面の外まで広げて、回しても頭が欠けないように）
    var tp = (pR || pF) ? -outH : 0, lx = (pR || pF) ? -outW : 0, lw = (pR || pF) ? 3 * outW : outW;
    if (L.head && (PL.length > 1 || (PL.length && PL[0] !== 'p'))) { headsOver(ctx, cut, o, PL, outW, outH); return c; } // 足した人がいる時：人ごとに顔を字の前へ
    if (L.head && PL.length) rotAt(ctx, pRect, pR, function () { ctx.save(); ctx.beginPath(); ctx.rect(lx, tp, lw, dy + bb.chin * scale - tp);
      // 2人以上の写真：AI が見つけた顔（顔の肌と髪）ごとに、その顔の幅の列だけ、顔の下の端まで字の前に出す（いちばん上の顔は上の帯で出ている）
      var fc = cut.faces || [];
      if (fc.length >= 2) fc.forEach(function (f) { var c0 = f.y1 - bb.y; if (c0 <= bb.chin) return; ctx.rect(dx + (f.x0 - bb.x) * scale, tp, (f.x1 - f.x0 + 1) * scale, dy + c0 * scale - tp); });
      ctx.clip(); ctx.drawImage(src, dx, dy, dw, dh); ctx.restore(); }, pF);
    return c;
  }

  // 12/29 運営「顔が変に切れて出てきた」：後ろの人の頭が、手前に重ねた人の体の上にまで出ていた。頭だけを別の紙に後ろの人から描き、手前の人の形で隠れる所を消してから重ねる
  function headsOver(ctx, cut, o, PL, outW, outH) {
    // 紙の高さは、いちばん下の顔の下の端まで（印刷の 4200x4800 でメモリを使いすぎない）。回した・裏返した人がいる時は全部
    var hb = 1; PL.forEach(function (id) { var R = pRect(cut, o, id, outW, outH), q = R.c.bbox || (R.c.bbox = bbox(R.c.rgba)), m = q.chin; (R.c.faces || []).forEach(function (f) { m = Math.max(m, f.y1 - q.y); }); hb = Math.max(hb, (R.ang || R.f) ? outH : Math.ceil(R.P.dy + m * R.P.scale) + 2); });
    var h = document.createElement('canvas'); h.width = outW; h.height = Math.max(1, Math.min(outH, hb)); var x = h.getContext('2d'); if (!x) { PL.forEach(function (id) { headOver(ctx, cut, o, id, outW, outH); }); return; }
    x.imageSmoothingQuality = 'high';
    PL.forEach(function (id, i) { if (i) { x.save(); x.globalCompositeOperation = 'destination-out'; drawPerson(x, cut, o, id, outW, outH); x.restore(); } headOver(x, cut, o, id, outW, outH); });
    ctx.drawImage(h, 0, 0); h.width = h.height = 1;
  }

  // 顔とその上（振り上げた刀）を字の前に出す（1人分。compose の終わりと同じ描き方）
  function headOver(ctx, cut, o, id, outW, outH) {
    var R = pRect(cut, o, id, outW, outH), c = R.c, bb = c.bbox || (c.bbox = bbox(c.rgba)), P = R.P, src = person(c, o.filter || 'plane');
    var tp = (R.ang || R.f) ? -outH : 0, lx = (R.ang || R.f) ? -outW : 0, lw = (R.ang || R.f) ? 3 * outW : outW;
    rotAt(ctx, R.r, R.ang, function () { ctx.save(); ctx.beginPath(); ctx.rect(lx, tp, lw, P.dy + bb.chin * P.scale - tp);
      var fc = c.faces || []; if (fc.length >= 2) fc.forEach(function (f) { var c0 = f.y1 - bb.y; if (c0 <= bb.chin) return; ctx.rect(P.dx + (f.x0 - bb.x) * P.scale, tp, (f.x1 - f.x0 + 1) * P.scale, P.dy + c0 * P.scale - tp); });
      ctx.clip(); ctx.drawImage(src, P.dx, P.dy, P.dw, P.dh); ctx.restore(); }, R.f);
  }

  root.JFSam = { geoOf: geoOf, txRect: txRect, txFont: txFont, TXF_IDS: TXF_IDS, pRect: pRect, persons: persons, GROUP_MIN: GROUP_MIN, ADJ0: ADJ0, objRects: objRects, isId: isId, place: place, FIT: FIT, TPL: TPL, COLORS: COLORS, FILTERS: FILTERS, filterPixels: filterPixels, person: person, compose: compose, bbox: bbox, W0: W0, H0: H0 };
})(typeof window !== 'undefined' ? window : globalThis);
