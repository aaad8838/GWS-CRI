// 참모 목소리 합성기 (Supertonic 3, 브라우저 안에서 돎) — 화면이 버벅이지 않게 따로 일하는 일꾼(Worker)
// 모델: Supertone/supertonic-3 (OpenRAIL-M 라이선스, https://huggingface.co/Supertone/supertonic-3)
// 받는 곳: Hugging Face 공개 파일(가입·비용 없음). 한 번 받으면 브라우저 Cache에 두고 다시 받지 않음.
'use strict'; var ort = null;
const ORT_VER = '1.31.1';
const ORT_CDN = new URL('ort/', self.location.href).href; // onnxruntime-web(MIT)을 우리 사이트에 같이 둠
const REV = '3cadd1ee6394adea1bd021217a0e650ede09a323'; // 모델 판 고정(바뀌어도 같은 소리)
let HF = 'https://huggingface.co/Supertone/supertonic-3/resolve/' + REV + '/';
const CACHE = 'donghae-voice-st3-' + REV.slice(0, 8);
const FILES = [ // [경로, 대략 크기(바이트)] — 진행 표시용
  ['onnx/tts.json', 8253], ['onnx/unicode_indexer.json', 278000], ['voice_styles/F1.json', 290000],
  ['onnx/duration_predictor.onnx', 3700000], ['onnx/text_encoder.onnx', 36500000],
  ['onnx/vocoder.onnx', 101424195], ['onnx/vector_estimator.onnx', 256500000]];
let S = null, CFG = null, IDX = null, STY = null, EP = 'wasm';
const post = (m, t) => self.postMessage(m, t || []);

async function getFile(path, onBytes) {
  const url = HF + path; let c = null;
  try { c = await caches.open(CACHE); const hit = await c.match(url); if (hit) { const b = await hit.arrayBuffer(); onBytes(b.byteLength, true); return b; } } catch (e) {}
  const r = await fetch(url); if (!r.ok) throw new Error('받기 실패 ' + path + ' ' + r.status);
  const rd = r.body.getReader(); const parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onBytes(value.length, false); }
  const buf = new Uint8Array(n); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
  try { if (c) await c.put(url, new Response(buf.slice(0), { headers: { 'content-type': 'application/octet-stream' } })); } catch (e) {}
  return buf.buffer;
}

async function init() {
  const t0 = performance.now();
  let cached = true; try { const c = await caches.open(CACHE); for (const [p] of FILES) if (!(await c.match(HF + p))) { cached = false; break; } } catch (e) { cached = false; }
  post({ type: 'state', state: cached ? 'loading' : 'downloading', total: FILES.reduce((a, f) => a + f[1], 0) });
  let got = 0, lastSend = 0; const total = FILES.reduce((a, f) => a + f[1], 0);
  const onBytes = (k) => { got += k; const now = performance.now(); if (now - lastSend > 250) { lastSend = now; post({ type: 'progress', got, total }); } };
  importScripts(ORT_CDN + 'ort.webgpu.min.js'); ort = self.ort; 
  ort.env.wasm.wasmPaths = ORT_CDN; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;
  const bufs = {};
  for (const [p] of FILES) bufs[p] = await getFile(p, onBytes);
  post({ type: 'progress', got: total, total });
  const td = new TextDecoder();
  CFG = JSON.parse(td.decode(bufs['onnx/tts.json'])); IDX = JSON.parse(td.decode(bufs['onnx/unicode_indexer.json']));
  const sj = JSON.parse(td.decode(bufs['voice_styles/F1.json']));
  const ten = j => new ort.Tensor('float32', Float32Array.from(j.data.flat(Infinity)), j.dims);
  STY = { ttl: ten(sj.style_ttl), dp: ten(sj.style_dp) }; STYS.F1 = STY; TEN = ten;
  const tryEP = async (eps) => { const o = {}; for (const [k, p] of [['dp', 'onnx/duration_predictor.onnx'], ['te', 'onnx/text_encoder.onnx'], ['ve', 'onnx/vector_estimator.onnx'], ['vo', 'onnx/vocoder.onnx']]) o[k] = await ort.InferenceSession.create(new Uint8Array(bufs[p]), { executionProviders: eps, graphOptimizationLevel: 'all' }); return o; };
  let gpu = false; try { gpu = !!(self.navigator.gpu && await self.navigator.gpu.requestAdapter()); } catch (e) {}
  if (gpu) { try { S = await tryEP(['webgpu']); EP = 'webgpu'; } catch (e) { S = null; } }
  if (!S) { S = await tryEP(['wasm']); EP = 'wasm'; }
  for (const k in bufs) bufs[k] = null;
  // 한 번 데워 둔다(첫 말이 늦지 않게)
  try { await synth('네.', 3); } catch (e) {}
  post({ type: 'ready', ep: EP, ms: Math.round(performance.now() - t0), cached });
}

const EMO = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}]/gu;
function prep(t) {
  t = t.normalize('NFKD').replace(EMO, '');
  const rep = { '\u2013': '-', '\u2011': '-', '\u2014': '-', '\u00af': ' ', '_': ' ', '\u201c': '"', '\u201d': '"', '\u2018': "'", '\u2019': "'", '\u00b4': "'", '`': "'", '[': ' ', ']': ' ', '|': ' ', '/': ' ', '#': ' ', '→': ' ', '←': ' ', '「': ' ', '」': ' ', '『': ' ', '』': ' ', '·': ', ', '…': '.' };
  for (const k in rep) t = t.split(k).join(rep[k]);
  t = t.replace(/[♥☆♡©\\]/g, '').replace(/ ([,.!?;:'])/g, '$1').replace(/(["'`])\1+/g, '$1').replace(/\s+/g, ' ').trim();
  if (!/[.!?;:,'"\)\]}…。」』】〉》›»]$/.test(t)) t += '.';
  return '<ko>' + t + '</ko>';
}
function randn(n) { const a = new Float32Array(n); for (let i = 0; i < n; i += 2) { const u = 1 - Math.random(), v = Math.random(), r = Math.sqrt(-2 * Math.log(u)); a[i] = r * Math.cos(2 * Math.PI * v); if (i + 1 < n) a[i + 1] = r * Math.sin(2 * Math.PI * v); } return a; }
let STYS = {}, TEN = null;
async function styleOf(v) { // 현장 장수 목소리 등: 처음 쓸 때 한 번 받아 보관 (약 0.3MB)
  if (!v || !/^[FM][1-5]$/.test(v)) return STYS.F1; if (STYS[v]) return STYS[v];
  const sj = JSON.parse(new TextDecoder().decode(await getFile('voice_styles/' + v + '.json', () => {}))); return (STYS[v] = { ttl: TEN(sj.style_ttl), dp: TEN(sj.style_dp) }); }
async function synth(text, steps, speed, sty) {
  sty = sty || STY;
  steps = steps || 6; speed = speed || 1.05;
  const p = prep(text); const L = p.length;
  const ids = new BigInt64Array(L); for (let i = 0; i < L; i++) { const v = IDX[p.charCodeAt(i)]; ids[i] = BigInt(v == null || v < 0 ? 0 : v); }
  const idsT = new ort.Tensor('int64', ids, [1, L]); const tm = new ort.Tensor('float32', new Float32Array(L).fill(1), [1, 1, L]);
  const d = (await S.dp.run({ text_ids: idsT, style_dp: sty.dp, text_mask: tm })).duration.data[0] / speed;
  const emb = (await S.te.run({ text_ids: idsT, style_ttl: sty.ttl, text_mask: tm })).text_emb;
  const sr = CFG.ae.sample_rate, cs = CFG.ae.base_chunk_size * CFG.ttl.chunk_compress_factor, ld = CFG.ttl.latent_dim * CFG.ttl.chunk_compress_factor;
  const wl = Math.floor(d * sr), ll = Math.ceil(wl / cs);
  let xt = new ort.Tensor('float32', randn(ld * ll), [1, ld, ll]); const lm = new ort.Tensor('float32', new Float32Array(ll).fill(1), [1, 1, ll]);
  const tot = new ort.Tensor('float32', new Float32Array([steps]), [1]);
  for (let s = 0; s < steps; s++) xt = (await S.ve.run({ noisy_latent: xt, text_emb: emb, style_ttl: sty.ttl, latent_mask: lm, text_mask: tm, current_step: new ort.Tensor('float32', new Float32Array([s]), [1]), total_step: tot })).denoised_latent;
  const w = (await S.vo.run({ latent: xt })).wav_tts.data;
  return { pcm: w.slice(0, Math.min(w.length, wl + Math.floor(sr * 0.05))), sr };
}

let busy = Promise.resolve(), CANCEL = 0;
self.onmessage = (e) => {
  const m = e.data || {};
  if (m.type === 'init') { if (m.base && /^http:\/\/localhost:/.test(m.base)) HF = m.base; init().catch(err => post({ type: 'error', msg: String(err && err.message || err) })); return; }
  if (m.type === 'cancel') { CANCEL = Math.max(CANCEL, m.upTo || 0); return; }
  if (m.type === 'say') { busy = busy.then(async () => { if (m.id <= CANCEL) return post({ type: 'audio', id: m.id, err: 'cancel' }); const t0 = performance.now(); try { const r = await synth(m.text, m.steps, m.speed, await styleOf(m.voice).catch(() => STY)); post({ type: 'audio', id: m.id, pcm: r.pcm, sr: r.sr, ms: Math.round(performance.now() - t0) }, [r.pcm.buffer]); } catch (err) { post({ type: 'audio', id: m.id, err: String(err && err.message || err) }); } }); }
};
