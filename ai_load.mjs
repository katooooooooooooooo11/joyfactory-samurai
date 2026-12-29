import { ImageSegmenter, FaceLandmarker, PoseLandmarker, HandLandmarker } from './ai/vision_bundle.mjs';
// AI（人の形）。部品と模型は 見本\ai\ の中だけから読む（外へはつながない）
const st = { seg: null, err: '', ms: 0, lost: false, fs: null, model: null, remade: 0, gm: {}, gl: {}, gErr: '', gLoadMs: 0 };
// 人の目安の点（12/15 夜）：顔・体・手の点から「ここは人」の範囲を作り、切り抜きで人を消しすぎないためのヒントにだけ使う。
// 点は範囲を描いたらすぐ捨てる（しまわない・送らない・人の見分けに使わない）。点が出ない・外れた時は範囲が無いだけで、切り抜きは前と同じに動く
// ?guide=0（既定）で使わない・f で顔だけ・fph で顔・体・手（12/15 の試験では良くなる所が小さく、1枚 0.3 秒・型 21MB 増えるので既定は使わない）
const GUIDE = (new URLSearchParams(location.search).get('guide') || '0');
const BONE = new URLSearchParams(location.search).get('bone') === '1';
const PCROP = new URLSearchParams(location.search).get('pcrop') === '1';   // 試し：人ごとの箱で切ってから体の点へ
const TILE = new URLSearchParams(location.search).get('tile') !== '0';   // 12/25 運営「数秒でクオリティ上がるならいいよ」＝初めから入（切る時は tile=0）     // 試し（12/25）：人の形のAIを小さい枠でもかけて、人のすぐ近くだけ足す。付けない時は今まで通り
const PIN = new URLSearchParams(location.search).get('pin') === '1';       // 試し：人の範囲の外に出た点は使わない
const DBG = new URLSearchParams(location.search).get('dbg') === '1';       // 試しだけ：体と手の点を記録に出す（顔は出さない）
const FSEL = new URLSearchParams(location.search).get('fsel') === '1';     // 試し：頭の箱に顔が2つ出たら真ん中に近い方だけ   // 試し：体の点を骨組みとして使う（脚・胴の面・範囲 3）
const GFILES = { f: 'ai/face_landmarker-float16-1.task', p: 'ai/pose_landmarker_full.task', h: 'ai/hand_landmarker.task' };
const abs = p => new URL(p, location.href).href;
// 読み込みの進み具合を、本当の量（バイト）で出すための読み方
async function fetchBytes(url, onp) {
  const r = await fetch(url); if (!r.ok) throw new Error(url.split('/').pop() + ' を読めない（' + r.status + '）');
  const tot = +r.headers.get('content-length') || 0, rd = r.body.getReader(), parts = []; let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; onp(got, tot); }
  const out = new Uint8Array(got); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}
// AI を作る。AI 専用の描き場所を渡し、それが失われたら（GPU の作り直しなど）次に使う時に作り直す
async function make() {
  const cv = st.cv = new OffscreenCanvas(1, 1), lost = () => { st.lost = true; };
  cv.addEventListener('webglcontextlost', lost); cv.addEventListener('contextlost', lost);
  if (st.seg) { try { st.seg.close(); } catch (e) {} }
  st.seg = await ImageSegmenter.createFromOptions(st.fs, { baseOptions: { modelAssetBuffer: st.model, delegate: 'CPU' }, canvas: cv, runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false });
  for (const k in st.gl) { try { st.gl[k].close(); } catch (e) {} } st.gl = {};
  try {
    const bo = k => ({ baseOptions: { modelAssetBuffer: st.gm[k], delegate: 'CPU' }, canvas: cv, runningMode: 'IMAGE' });
    if (st.gm.f) st.gl.f = await FaceLandmarker.createFromOptions(st.fs, Object.assign(bo('f'), { numFaces: 2, minFaceDetectionConfidence: 0.3, minFacePresenceConfidence: 0.3 }));
    if (st.gm.p) st.gl.p = await PoseLandmarker.createFromOptions(st.fs, Object.assign(bo('p'), { numPoses: 6, minPoseDetectionConfidence: 0.4 }));
    if (st.gm.h) st.gl.h = await HandLandmarker.createFromOptions(st.fs, Object.assign(bo('h'), { numHands: 12, minHandDetectionConfidence: 0.4 }));
  } catch (e) { st.gErr = String(e && e.message || e); st.gl = {}; }
  st.lost = false;
  const r = st.seg.segment(new ImageData(64, 64)); (r.confidenceMasks || []).forEach(m => m.close()); // 1回目は遅いので小さな絵で済ませておく
}
// 試し（12/25 運営「切り抜き動画作りのやつ、こっちでも使えるか検証したい」）：動画の切り抜きで効いた「枠を分けてかける」。
//   1回目（写真全体）で人が 0.3 より上の所から 7 画素までの帯だけ、小さい枠（人の高さの 0.6 倍・半分ずつずらす）の答えが高ければ上げる。
//   45枚：会社のPCのAIと比べた欠け 中央 1.93→0.69%・余計 平均 3.12→3.44%（広く足すと余計が増えるので帯はせまく）
function tileAdd(img, P) {
  const w = img.width, h = img.height, t0 = performance.now(), R = 7; let x0 = w, x1 = -1, y0 = h, y1 = -1;
  const A = new Uint8Array(w * h), B = new Uint8Array(w * h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (P[i] > 0.3) { A[i] = 1; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return;
  for (let y = 0; y < h; y++) { let last = -1e9; const r = y * w; for (let x = 0; x < w; x++) { if (A[r + x]) last = x; if (x - last <= R) B[r + x] = 1; } last = 1e9; for (let x = w - 1; x >= 0; x--) { if (A[r + x]) last = x; if (last - x <= R) B[r + x] = 1; } }
  A.fill(0);
  for (let x = 0; x < w; x++) { let last = -1e9; for (let y = 0; y < h; y++) { const i = y * w + x; if (B[i]) last = y; if (y - last <= R) A[i] = 1; } last = 1e9; for (let y = h - 1; y >= 0; y--) { const i = y * w + x; if (B[i]) last = y; if (last - y <= R) A[i] = 1; } }
  const S = Math.max(256, Math.round((y1 - y0) * 0.6)), sp = S >> 1; let nT = 0;
  for (let ty = Math.max(0, y0 - 20); ty < Math.max(y0 + 1, y1 - sp); ty += sp) for (let tx = Math.max(0, x0 - 20); tx < Math.max(x0 + 1, x1 - sp); tx += sp) {
    const bx1 = Math.min(w, tx + S), by1 = Math.min(h, ty + S), cw = bx1 - tx, ch = by1 - ty; if (cw < 64 || ch < 64) continue;
    const r = st.seg.segment(cropImg(img, [tx, ty, bx1, by1])), m = r.confidenceMasks, bg = m[0].getAsFloat32Array();
    if (bg.length === cw * ch) for (let y = 0; y < ch; y++) for (let x = 0, i = (y + ty) * w + tx, j = y * cw; x < cw; x++, i++, j++) { const v = 1 - bg[j]; if (A[i] && v > P[i]) P[i] = v; }
    m.forEach(k => k.close()); nT++; }
  st.tile = { n: nT, ms: Math.round(performance.now() - t0) };
}
function run(img) {
  const r = st.seg.segment(img), m = r.confidenceMasks, n = img.width * img.height;
  const bg = m[0].getAsFloat32Array(), ha = m[1].getAsFloat32Array(), bs = m[2].getAsFloat32Array(), fs2 = m[3].getAsFloat32Array();
  if (bg.length !== n) { m.forEach(k => k.close()); throw new Error('AI の結果の大きさが写真と違う'); }
  const P = new Float32Array(n), S = new Float32Array(n), H = new Float32Array(n); let on = 0;
  const F = new Uint8Array(n);
  for (let i = 0; i < n; i++) { P[i] = 1 - bg[i]; S[i] = ha[i] + bs[i] + fs2[i]; H[i] = ha[i]; F[i] = ha[i] + fs2[i] > 0.5 ? 1 : 0; if (P[i] > 0.5) on++; }
  m.forEach(k => k.close()); if (TILE && on) tileAdd(img, P);
  return { P, S, H, F, frac: on / n };
}
// 範囲 Z：1＝人（首・肩・体・腕・手）、2＝髪。写真と同じ大きさ。点はこの関数の中だけで使って捨てる
// 頭の候補：AI の髪＋顔の肌（F）の塊ごとに、頭のまわりを四角で切り出す（顔の点の型は近くの大きな顔向けなので、写真全体では小さい顔が出ない）。
// 顔が四角の幅の 4 割ほどになる大きさで、写真の解像度のまま切る
function heads(img, F) {
  const w = img.width, h = img.height, s = 4, gw = Math.ceil(w / s), gh = Math.ceil(h / s), g = new Uint8Array(gw * gh), out = [];
  for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) if (F[y * w + x]) g[(y / s) * gw + x / s] = 1;
  const seen = new Uint8Array(gw * gh), st2 = [];
  for (let i0 = 0; i0 < gw * gh; i0++) { if (!g[i0] || seen[i0]) continue; let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, c = 0; st2.length = 0; st2.push(i0); seen[i0] = 1;
    while (st2.length) { const i = st2.pop(), x = i % gw, y = (i - x) / gw; c++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const j of [i - 1, i + 1, i - gw, i + gw]) if (j >= 0 && j < gw * gh && g[j] && !seen[j] && Math.abs((j % gw) - x) <= 1) { seen[j] = 1; st2.push(j); } }
    if (c * s * s < w * h * 0.0004) continue;                       // 小さすぎる塊（点・手の肌の一部）は飛ばす
    const side = Math.max(x1 - x0 + 1, y1 - y0 + 1) * s, cx = (x0 + x1 + 1) / 2 * s, cy = (y0 + y1 + 1) / 2 * s, half = side * 1.25;
    out.push([Math.max(0, Math.round(cx - half)), Math.max(0, Math.round(cy - half)), Math.min(w, Math.round(cx + half)), Math.min(h, Math.round(cy + half))]); }
  return out.slice(0, 8);
}
function cropImg(img, b) { const [x0, y0, x1, y1] = b, cw = x1 - x0, ch = y1 - y0, o = new ImageData(cw, ch);
  for (let y = 0; y < ch; y++) o.data.set(img.data.subarray(((y + y0) * img.width + x0) * 4, ((y + y0) * img.width + x1) * 4), y * cw * 4); return o; }
// 人ごとの箱：AI の人（P>0.5）の塊ごとに、まわりへ 15% 足した箱
function persons(Pm, w, h) { const s = 4, gw = Math.ceil(w / s), gh = Math.ceil(h / s), g = new Uint8Array(gw * gh), seen = new Uint8Array(gw * gh), out = [], q = [];
  for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) if (Pm[y * w + x] > 0.5) g[(y / s) * gw + x / s] = 1;
  for (let i0 = 0; i0 < gw * gh; i0++) { if (!g[i0] || seen[i0]) continue; let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, c = 0; q.length = 0; q.push(i0); seen[i0] = 1;
    while (q.length) { const i = q.pop(), x = i % gw, y = (i - x) / gw; c++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const j of [i - 1, i + 1, i - gw, i + gw]) if (j >= 0 && j < gw * gh && g[j] && !seen[j] && Math.abs((j % gw) - x) <= 1) { seen[j] = 1; q.push(j); } }
    if (c * s * s < w * h * 0.01) continue; const bw = (x1 - x0 + 1) * s, bh = (y1 - y0 + 1) * s, m = 0.15;
    out.push([Math.max(0, Math.round(x0 * s - bw * m)), Math.max(0, Math.round(y0 * s - bh * m)), Math.min(w, Math.round((x1 + 1) * s + bw * m)), Math.min(h, Math.round((y1 + 1) * s + bh * m))]); }
  return out.slice(0, 6);
}
function guides(img, F, Pm) {
  const w = img.width, h = img.height, Z = new Uint8Array(w * h), g = { face: 0, pose: 0, hand: 0, ms: 0 }, t0 = performance.now();
  // 人の範囲の中か：点のまわり（半径 rr 画素）に AI の人（P>0.3）が1つでもあれば中
  const inP = (x, y, rr) => { if (!Pm) return true; rr = rr || Math.round(Math.max(w, h) * 0.01); for (let dy = -rr; dy <= rr; dy += 2) for (let dx = -rr; dx <= rr; dx += 2) { const xx = Math.round(x + dx), yy = Math.round(y + dy); if (xx >= 0 && yy >= 0 && xx < w && yy < h && Pm[yy * w + xx] > 0.3) return true; } return false; };
  if (DBG) { g.pl = []; g.hl = []; } g.pout = 0; g.hout = 0;
  const rect = (x0, y0, x1, y1, v) => { x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(w - 1, Math.ceil(x1)); y1 = Math.min(h - 1, Math.ceil(y1));
    for (let y = y0; y <= y1; y++) for (let x = x0, i = y * w + x0; x <= x1; x++, i++) if (Z[i] !== 1) Z[i] = v; };
  const disc = (cx, cy, r) => { const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(w - 1, Math.ceil(cx + r)), y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(h - 1, Math.ceil(cy + r));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) Z[y * w + x] = 1; };
  const seg = (a, b, r) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(L / Math.max(2, r / 2))); for (let j = 0; j <= k; j++) disc(a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k, r); };
  try {
    if (st.gl.f) { const HB = F ? heads(img, F) : [[0, 0, w, h]]; g.heads = HB.length;
     for (const hb of HB) { const r = st.gl.f.detect(cropImg(img, hb)), bw = hb[2] - hb[0], bh = hb[3] - hb[1];
      let FL = r.faceLandmarks || [];
      if (FSEL && FL.length > 1) { const dd = lm => { let sx = 0, sy = 0; for (const q of lm) { sx += q.x; sy += q.y; } return Math.hypot(sx / lm.length - 0.5, sy / lm.length - 0.5); };
        FL = [FL.reduce((a, b) => dd(b) < dd(a) ? b : a)]; g.fsel = (g.fsel || 0) + 1; }
      for (let lm of FL) { g.face++;
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const q of lm) { const x = hb[0] + q.x * bw, y = hb[1] + q.y * bh; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      lm = null; const fw = x1 - x0, fh = y1 - y0, cx = (x0 + x1) / 2;
      rect(cx - fw * 0.6, y0 - fh * 0.6, cx + fw * 0.6, y0 + fh * 0.3, 2);              // 髪：額から上へ顔の高さの 0.6 倍
      rect(x0, y0, x1, y1, 1);                                                          // 顔
      rect(cx - fw * 0.9, y1, cx + fw * 0.9, y1 + fh * 0.5, 1);                         // 首：あごの下へ 0.5 倍・横は顔の幅の 1.8 倍
      rect(cx - fw * 1.6, y1 + fh * 0.5, cx + fw * 1.6, y1 + fh * 1.2, 1); } } }          // 肩：その下 0.7 倍・横は 3.2 倍（肩幅）
    if (st.gl.p) { const PB = PCROP && Pm ? persons(Pm, w, h) : [[0, 0, w, h]]; g.pboxes = PB.length;
     for (const pb of PB) { const full = pb[0] === 0 && pb[1] === 0 && pb[2] === w && pb[3] === h, bw = pb[2] - pb[0], bh = pb[3] - pb[1];
      const r = st.gl.p.detect(full ? img : cropImg(img, pb)); for (let lm of r.landmarks || []) { g.pose++; if (DBG) g.pl.push(lm.map(q => [Math.round(pb[0] + q.x * bw), Math.round(pb[1] + q.y * bh), Math.round((q.visibility == null ? 1 : q.visibility) * 100)]));
      const P = i => lm[i] && (lm[i].visibility == null || lm[i].visibility > 0.5) && (!PIN || inP(pb[0] + lm[i].x * bw, pb[1] + lm[i].y * bh) || (g.pout++, false)) ? [pb[0] + lm[i].x * bw, pb[1] + lm[i].y * bh] : null, sw = P(11) && P(12) ? Math.hypot(P(11)[0] - P(12)[0], P(11)[1] - P(12)[1]) : 0;
      if (!BONE && sw > 4) { const R = sw * 0.18; [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24]].forEach(([a, b]) => { if (P(a) && P(b)) seg(P(a), P(b), R); }); }
      if (BONE && sw > 4) { const R = sw * 0.18, V = 3;
        // 骨組みの範囲は 3（顔の 1・髪の 2 は上書きしない）
        const dv = (cx, cy, r) => { const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(w - 1, Math.ceil(cx + r)), y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(h - 1, Math.ceil(cy + r));
          for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * w + x; if (!Z[i] && (x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) Z[i] = V; } };
        const sv = (a, b, r) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(L / Math.max(2, r / 2))); for (let j = 0; j <= k; j++) dv(a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k, r); };
        // 1. 脚：腰→膝→足首
        [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]].forEach(([a, b]) => { if (P(a) && P(b)) sv(P(a), P(b), R); });
        // 2. 胴の面：両肩と両腰の4点で囲んだ形を塗る
        const Q = [P(11), P(12), P(24), P(23)];
        if (Q.every(Boolean)) { const ys = Q.map(q => q[1]), y0 = Math.max(0, Math.floor(Math.min(...ys))), y1 = Math.min(h - 1, Math.ceil(Math.max(...ys)));
          for (let y = y0; y <= y1; y++) { const xs = []; for (let j = 0; j < 4; j++) { const A = Q[j], B = Q[(j + 1) % 4]; if ((A[1] <= y && B[1] > y) || (B[1] <= y && A[1] > y)) xs.push(A[0] + (y - A[1]) * (B[0] - A[0]) / (B[1] - A[1])); }
            xs.sort((m, n) => m - n); for (let j = 0; j + 1 < xs.length; j += 2) for (let x = Math.max(0, Math.ceil(xs[j])); x <= Math.min(w - 1, Math.floor(xs[j + 1])); x++) { const i = y * w + x; if (!Z[i]) Z[i] = V; } } } }
      lm = null; } } }
    if (st.gl.h) { const r = st.gl.h.detect(img); for (let lm of r.landmarks || []) { g.hand++; if (DBG) g.hl.push(lm.map(q => [Math.round(q.x * w), Math.round(q.y * h)]));
      if (PIN) { const k = lm.filter(q => inP(q.x * w, q.y * h)); g.hout += lm.length - k.length; lm = k; if (!lm.length) continue; }
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const q of lm) { const x = q.x * w, y = q.y * h; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const R = Math.max(x1 - x0, y1 - y0) * 0.12; for (const q of lm) disc(q.x * w, q.y * h, R); lm = null; } }
  } catch (e) { g.err = String(e && e.message || e); }
  g.ms = Math.round(performance.now() - t0); window.__g = g; return Z;
}
window.JFAI = { state: st,
  ready: (async () => {
    // 用意の進み具合：部品（wasm）と模型を読んだ量で、本当の％を出す。読んだ後の組み立て（1秒ほど）は 95〜100%
    const L = JF.load.start('AI を用意しています'), t0 = performance.now(), got = [0, 0], tot = [0, 0];
    const show = () => { const T = tot[0] + tot[1]; if (T) L.step(Math.round((got[0] + got[1]) / T * 95), 100, 'AI を用意しています', true); };
    try {
      const tg = performance.now(), gk = GUIDE === '0' ? [] : GUIDE.split('').filter(k => GFILES[k]);
      const [wasm, model, ...gms] = await Promise.all([
        fetchBytes(abs('ai/wasm/vision_wasm_internal.wasm'), (g, t) => { got[0] = g; tot[0] = t; show(); }),
        fetchBytes(abs('ai/selfie_multiclass_256x256.tflite'), (g, t) => { got[1] = g; tot[1] = t; show(); }),
        ...gk.map(k => fetchBytes(abs(GFILES[k]), () => {}).catch(() => null))]);
      gk.forEach((k, j) => { if (gms[j]) st.gm[k] = gms[j]; });
      st.model = model;
      st.fs = { wasmLoaderPath: abs('ai/wasm/vision_wasm_internal.js'), wasmBinaryPath: URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' })) };
      L.step(97, 100, 'AI を用意しています', true);
      await make();
      st.ms = Math.round(performance.now() - t0);
    } catch (e) { st.err = String(e && e.message || e); st.seg = null; }
    finally { L.done(); }
    return !!st.seg;
  })(),
  // 人の確からしさ P（1−背景）、肌と髪 S（髪＋体の肌＋顔の肌）、髪 H。写真と同じ大きさ。
  // AI の描き場所が失われていたら作り直す。結果に人が全くいない時も、作り直して1回だけやり直す
  // light（2026-12-29）＝会社のパソコンが切り終えた写真。案内の範囲 Z は端末で切る時（kirinuki.js）にしか使わないので作らない。人の形 P と顔 F は同じ物を返す
  async person(img, light) {
    if (st.lost || !st.seg) { await make(); st.remade++; }
    let r = run(img);
    if (r.frac === 0 || st.lost) { await make(); st.remade++; r = run(img); }
    window.__g = null; if (!light && Object.keys(st.gl).length) r.Z = guides(img, r.F, r.P);
    return r;
  },
  /* 2026-12-29 運営「タブレットでデザインしたい」：採用した案（canvas）は顔の中心と幅で人を置く。顔の目印（頬の左右・あご・額）から取る。渡すのは顔のまわりを切った絵（ImageData）。返すのはその絵の中の位置。外へは出さない */
  async faceIn(id) {
    /* 顔の目印の部品（約4MB）は、採用した案を初めて描く時にだけ読む。切り抜きの案内（?guide）とは別に持つ＝切り抜きの結果は変わらない */
    if (!st.fk) st.fk = (async () => { const m = await fetchBytes(abs(GFILES.f), () => {}); return FaceLandmarker.createFromOptions(st.fs, { baseOptions: { modelAssetBuffer: m, delegate: 'CPU' }, canvas: new OffscreenCanvas(1, 1), runningMode: 'IMAGE', numFaces: 1, minFaceDetectionConfidence: 0.3, minFacePresenceConfidence: 0.3 }); })().catch(e => { st.fk = null; throw e; });
    const fk = await st.fk, w = id.width, h = id.height, r = fk.detect(id);
    return (r.faceLandmarks || []).map(lm => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const q of lm) { const x = q.x * w, y = q.y * h; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const P = i => [lm[i].x * w, lm[i].y * h]; return { x0, x1, y0, y1, l: P(234), r: P(454), n: P(1), t: P(10), c: P(152) }; });
  } };
