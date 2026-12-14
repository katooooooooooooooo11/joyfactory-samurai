import { ImageSegmenter } from './ai/vision_bundle.mjs';
// AI（人の形）。部品と模型は 見本\ai\ の中だけから読む（外へはつながない）
const st = { seg: null, err: '', ms: 0, lost: false, fs: null, model: null, remade: 0 };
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
  st.lost = false;
  const r = st.seg.segment(new ImageData(64, 64)); (r.confidenceMasks || []).forEach(m => m.close()); // 1回目は遅いので小さな絵で済ませておく
}
function run(img) {
  const r = st.seg.segment(img), m = r.confidenceMasks, n = img.width * img.height;
  const bg = m[0].getAsFloat32Array(), ha = m[1].getAsFloat32Array(), bs = m[2].getAsFloat32Array(), fs2 = m[3].getAsFloat32Array();
  if (bg.length !== n) { m.forEach(k => k.close()); throw new Error('AI の結果の大きさが写真と違う'); }
  const P = new Float32Array(n), S = new Float32Array(n), H = new Float32Array(n); let on = 0;
  const F = new Uint8Array(n);
  for (let i = 0; i < n; i++) { P[i] = 1 - bg[i]; S[i] = ha[i] + bs[i] + fs2[i]; H[i] = ha[i]; F[i] = ha[i] + fs2[i] > 0.5 ? 1 : 0; if (P[i] > 0.5) on++; }
  m.forEach(k => k.close()); return { P, S, H, F, frac: on / n };
}
window.JFAI = { state: st,
  ready: (async () => {
    // 用意の進み具合：部品（wasm）と模型を読んだ量で、本当の％を出す。読んだ後の組み立て（1秒ほど）は 95〜100%
    const L = JF.load.start('AI を用意しています'), t0 = performance.now(), got = [0, 0], tot = [0, 0];
    const show = () => { const T = tot[0] + tot[1]; if (T) L.step(Math.round((got[0] + got[1]) / T * 95), 100, 'AI を用意しています', true); };
    try {
      const [wasm, model] = await Promise.all([
        fetchBytes(abs('ai/wasm/vision_wasm_internal.wasm'), (g, t) => { got[0] = g; tot[0] = t; show(); }),
        fetchBytes(abs('ai/selfie_multiclass_256x256.tflite'), (g, t) => { got[1] = g; tot[1] = t; show(); })]);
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
  async person(img) {
    if (st.lost || !st.seg) { await make(); st.remade++; }
    let r = run(img);
    if (r.frac === 0 || st.lost) { await make(); st.remade++; r = run(img); }
    return r;
  } };
