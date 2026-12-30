/* 동해천하 배경 소리(분위기) 엔진 — 견본 proto-sound
   - 모든 소리는 이 파일이 WebAudio로 직접 합성한다(외부 음원·음악 파일 없음 → 저작권 걱정 없음).
   - 말소리가 으뜸: 참모·장수가 말하거나, 총사령관이 말씀하시면 배경이 저절로 작아지고 말소리 대역(1~3kHz)도 비운다.
   - 마이크 되먹임 방지: 배경이 실제로 내는 크기를 HDSound.level()로 알려 준다.
     게임의 끼어들기 감지(VAD)는 「참모 목소리 크기 + 배경 크기」를 함께 빼고 사람 목소리만 본다.
   - 쇼파르·북·「띵띵」·군가 같은 효과음이 날 땐 HDSound.duck('sfx', 초)로 잠깐 물러선다.
   - 배경만 따로 켬·끔·크기(localStorage donghae_bgm, donghae_bgm_vol).
   쓰는 법:
     HDSound.scene('전투직전')            // 판 상황 → 분위기 자동(부드럽게 넘어감)
     HDSound.mood('비')                   // 분위기 직접
     HDSound.duck('staff', true/false)    // 참모·장수 말 시작/끝
     HDSound.duck('user', true/false)     // 총사령관 말씀 시작/끝(음성 인식 onspeechstart/onresult)
     HDSound.duck('mic', true/false)      // 마이크 켜 둔 동안(배경 상한 낮춤)
     HDSound.duck('sfx', 3)               // 효과음 3초 동안
     HDSound.level()                      // 지금 배경이 스피커로 내는 크기(RMS, 0~1)
*/
(function () {
  'use strict';
  let AC = null, IN = null, EQ = null, DUCK = null, VOL = null, AN = null, REV = null, NB = {};
  let cur = null, curKey = null, timer = null, sceneKey = null, back = null;
  const S = { on: true, vol: .6, staff: false, user: false, mic: false, sfxUntil: 0, last: 1 };
  try { S.on = localStorage.getItem('donghae_bgm') !== '0'; const v = parseFloat(localStorage.getItem('donghae_bgm_vol')); if (v >= 0 && v <= 1) S.vol = v; } catch (e) {}

  /* ---------- 기본 장치 ---------- */
  function ac() {
    if (!AC) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
      AC = (window.HDSoundShareAC && window.HDSoundShareAC()) || new C();
      IN = AC.createGain();
      EQ = AC.createBiquadFilter(); EQ.type = 'peaking'; EQ.frequency.value = 1800; EQ.Q.value = .7; EQ.gain.value = 0; // 말 대역 비우기
      DUCK = AC.createGain(); VOL = AC.createGain(); VOL.gain.value = S.on ? S.vol : 0;
      const cmp = AC.createDynamicsCompressor(); cmp.threshold.value = -20; cmp.ratio.value = 6; cmp.attack.value = .01; cmp.release.value = .4;
      AN = AC.createAnalyser(); AN.fftSize = 1024;
      IN.connect(EQ); EQ.connect(DUCK); DUCK.connect(cmp); cmp.connect(VOL); VOL.connect(AN); AN.connect(AC.destination);
      // 공용 잔향(직접 만든 임펄스, 3초)
      const len = AC.sampleRate * 3 | 0, ir = AC.createBuffer(2, len, AC.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
      REV = AC.createConvolver(); REV.buffer = ir; const wet = AC.createGain(); wet.gain.value = .45; REV.connect(wet); wet.connect(IN);
      if (window.HDSoundSink) try { AC.setSinkId && AC.setSinkId(window.HDSoundSink); } catch (e) {}
    }
    if (AC.state === 'suspended') AC.resume();
    return AC;
  }
  function noise(kind) {
    if (NB[kind]) return NB[kind];
    const n = AC.sampleRate * 4, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, last = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'pink') { b0 = .997 * b0 + w * .029591; b1 = .985 * b1 + w * .032534; b2 = .95 * b2 + w * .048056; d[i] = (b0 + b1 + b2 + w * .05) * 2.2; }
      else if (kind === 'brown') { last = (last + .02 * w) / 1.02; d[i] = last * 3.5; }
      else d[i] = w;
    }
    // 4초 고리 이음매 부드럽게
    const f = AC.sampleRate * .05 | 0; for (let i = 0; i < f; i++) { const k = i / f; d[n - f + i] = d[n - f + i] * (1 - k) + d[i] * k; }
    return (NB[kind] = b);
  }
  const R = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.random() * a.length | 0];
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  // 한 분위기 = 자기 출력 gain + 정리할 노드 목록 + 예약 함수(tick)
  function Bed(out) {
    const o = { out, nodes: [], tick: null, gone: false };
    o.src = (kind, gain, filt) => { // 반복 잡음 줄기
      const s = AC.createBufferSource(); s.buffer = noise(kind); s.loop = true; s.loopStart = Math.random(); s.loopEnd = 4;
      const g = AC.createGain(); g.gain.value = gain; let last = s;
      for (const f of (filt || [])) { const b = AC.createBiquadFilter(); b.type = f[0]; b.frequency.value = f[1]; b.Q.value = f[2] || .7; last.connect(b); last = b; o.nodes.push(b); }
      last.connect(g); g.connect(out); s.start(AC.currentTime, Math.random() * 3); o.nodes.push(s, g); return { s, g, last };
    };
    o.osc = (type, freq, gain, dest) => { const x = AC.createOscillator(), g = AC.createGain(); x.type = type; x.frequency.value = freq; g.gain.value = gain; x.connect(g); g.connect(dest || out); x.start(); o.nodes.push(x, g); return { x, g }; };
    o.lfo = (param, rate, depth) => { const l = AC.createOscillator(), g = AC.createGain(); l.frequency.value = rate; g.gain.value = depth; l.connect(g); g.connect(param); l.start(); o.nodes.push(l, g); return l; };
    return o;
  }
  // 한 번 울리는 소리들(예약 시각 t)
  function env(g, t, a, peak, d) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
  function tone(dest, t, f, type, peak, a, d, wet) {
    const x = AC.createOscillator(), g = AC.createGain(); x.type = type || 'sine'; x.frequency.value = f; env(g, t, a, peak, d);
    x.connect(g); g.connect(dest); if (wet) { const w = AC.createGain(); w.gain.value = wet; g.connect(w); w.connect(REV); }
    x.start(t); x.stop(t + a + d + .05); return x;
  }
  function pluck(dest, t, f, peak, dur, bright, wet) { // 가야금 느낌: 짧은 잡음을 되먹임 지연으로 울림(카플러스-스트롱 근사)
    const len = Math.max(64, AC.sampleRate / f | 0), n = Math.ceil(AC.sampleRate * (dur || 1.6)), b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const k = bright || .5;
    for (let i = len; i < n; i++) d[i] = (d[i - len] * (1 - k * .5) + d[i - len + 1] * (k * .5)) * .996;
    const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = b; g.gain.value = peak;
    // 농현(살짝 흔들기)
    s.playbackRate.setValueAtTime(1, t); s.playbackRate.linearRampToValueAtTime(1.012, t + .25); s.playbackRate.linearRampToValueAtTime(1, t + .5);
    s.connect(g); g.connect(dest); if (wet) { const w = AC.createGain(); w.gain.value = wet; g.connect(w); w.connect(REV); }
    s.start(t);
  }
  function drum(dest, t, f0, f1, peak, d, wet) { // 북: 음높이가 내려가는 둥
    const x = AC.createOscillator(), g = AC.createGain(); x.frequency.setValueAtTime(f0, t); x.frequency.exponentialRampToValueAtTime(f1, t + d * .7);
    env(g, t, .004, peak, d); x.connect(g); g.connect(dest); if (wet) { const w = AC.createGain(); w.gain.value = wet; g.connect(w); w.connect(REV); }
    x.start(t); x.stop(t + d + .05);
    const s = AC.createBufferSource(), sg = AC.createGain(), bp = AC.createBiquadFilter(); s.buffer = noise('white'); bp.type = 'lowpass'; bp.frequency.value = 900;
    env(sg, t, .002, peak * .35, .08); s.connect(bp); bp.connect(sg); sg.connect(dest); s.start(t, Math.random() * 3); s.stop(t + .15);
  }
  function hiss(dest, t, kind, f, q, type, peak, a, d, wet) { // 잡음 한 번(천둥·물방울·꽹과리·심벌)
    const s = AC.createBufferSource(), g = AC.createGain(), b = AC.createBiquadFilter(); s.buffer = noise(kind); b.type = type; b.frequency.value = f; b.Q.value = q;
    env(g, t, a, peak, d); s.connect(b); b.connect(g); g.connect(dest); if (wet) { const w = AC.createGain(); w.gain.value = wet; g.connect(w); w.connect(REV); }
    s.start(t, Math.random() * 3); s.stop(t + a + d + .05); return b;
  }
  function glide(dest, t, f0, f1, type, peak, d) { const x = AC.createOscillator(), g = AC.createGain(); x.type = type; x.frequency.setValueAtTime(f0, t); x.frequency.exponentialRampToValueAtTime(f1, t + d); env(g, t, .02, peak, d); x.connect(g); g.connect(dest); x.start(t); x.stop(t + d + .05); }
  function chord(dest, t, notes, type, peak, a, d, cutoff, wet) { // 금관 비슷한 화음: 필터가 열리며 부풂
    const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.2; lp.frequency.setValueAtTime(cutoff * .25, t); lp.frequency.exponentialRampToValueAtTime(cutoff, t + a); lp.frequency.exponentialRampToValueAtTime(cutoff * .3, t + a + d);
    const g = AC.createGain(); env(g, t, a, peak, d); lp.connect(g); g.connect(dest); if (wet) { const w = AC.createGain(); w.gain.value = wet; g.connect(w); w.connect(REV); }
    for (const m of notes) for (const det of [-6, 6]) { const x = AC.createOscillator(); x.type = type; x.frequency.value = mtof(m); x.detune.value = det; x.connect(lp); x.start(t); x.stop(t + a + d + .1); }
  }
  // 박자 예약기: every(초 간격 함수, 할 일)
  function every(o, gap, fn) { let next = AC.currentTime + .1; o.tick = o.tick || []; o.tick.push(now => { while (next < now + .35) { fn(next); next += typeof gap === 'function' ? gap() : gap; } }); }

  /* ---------- 분위기 12가지 ---------- */
  const GUNG = [0, 2, 4, 7, 9]; // 평조(궁·상·각·치·우)
  const scale = (root, oct) => { const a = []; for (let o = 0; o < oct; o++) for (const s of GUNG) a.push(root + 12 * o + s); return a; };
  const MOODS = {
    '고요': { en: 'silence', desc: '사일런스 — 아주 낮은 바람결과 먼 산사 종', make(o) {
      o.src('brown', .25, [['lowpass', 180]]);
      every(o, () => R(7, 11), t => { const f = R(180, 230); tone(o.out, t, f, 'sine', .05, .02, 5, .6); tone(o.out, t, f * 2.76, 'sine', .012, .01, 2.5, .6); });
    } },
    '긴장': { en: 'tension', desc: '긴장 — 심장 박동 북, 낮게 비벼지는 현, 떨리는 고음', make(o) {
      const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.connect(o.out); o.nodes.push(lp);
      o.osc('sawtooth', 55, .05, lp); o.osc('sawtooth', 58.27, .045, lp);
      const hi = o.osc('sine', 880, 0); const hi2 = o.osc('sine', 932.3, 0); const t0 = AC.currentTime; hi.g.gain.setValueAtTime(0, t0); hi2.g.gain.setValueAtTime(0, t0); hi.g.gain.linearRampToValueAtTime(.012, AC.currentTime + 8); hi2.g.gain.linearRampToValueAtTime(.01, AC.currentTime + 8);
      o.lfo(hi.g.gain, 7, .008);
      let bpm = 64; every(o, () => 60 / (bpm = Math.min(96, bpm + .6)), t => { drum(o.out, t, 90, 45, .55, .35); drum(o.out, t + .2, 80, 42, .35, .3); });
      every(o, () => R(6, 9), t => hiss(o.out, t, 'white', 300, 8, 'bandpass', .06, .8, 3, .8));
    } },
    '폭풍': { en: 'storm', desc: '폭풍 — 거센 비, 휘몰아치는 돌풍, 천둥', make(o) {
      o.src('white', .12, [['highpass', 900], ['lowpass', 7000]]);
      for (const base of [350, 700]) { const w = o.src('pink', .35, [['bandpass', base, 1.5]]); const b = w.last; o.lfo(b.frequency, R(.07, .15), base * .6); o.lfo(w.g.gain, R(.1, .2), .2); }
      every(o, () => R(4.5, 8), t => { hiss(o.out, t, 'white', 3000, .7, 'highpass', .25, .005, .25); hiss(o.out, t + .05, 'brown', 160, .7, 'lowpass', 1.4, .08, R(3, 5), .5); hiss(o.out, t + .6, 'brown', 90, .7, 'lowpass', 1.0, .3, 3); });
    } },
    '비': { en: 'rain', desc: '비 — 처마 빗소리와 떨어지는 물방울', make(o) {
      o.src('pink', .22, [['highpass', 700], ['lowpass', 6000]]);
      o.src('brown', .12, [['lowpass', 400]]);
      every(o, () => R(.03, .12), t => hiss(o.out, t, 'white', R(2500, 6000), 4, 'bandpass', R(.02, .07), .001, .03));
      every(o, () => R(.6, 1.8), t => glide(o.out, t, R(1400, 2600), R(700, 1200), 'sine', .025, .08));
    } },
    '바람': { en: 'wind', desc: '바람 — 겨울 들판을 쓸고 가는 바람(우주 명상판 바람과 한 집안)', make(o) {
      for (const [base, q, g] of [[320, 2.2, .45], [760, 3, .22], [1500, 5, .07]]) { const w = o.src('white', g, [['bandpass', base, q]]); o.lfo(w.last.frequency, R(.05, .12), base * .45); o.lfo(w.g.gain, R(.08, .18), g * .7); }
    } },
    '구름': { en: 'clouds', desc: '구름 — 흐린 하늘, 떠다니는 공기 같은 화음', make(o) {
      o.src('pink', .05, [['highpass', 2500]]);
      every(o, 7, t => { const root = pick([50, 53, 48, 55]); chord(o.out, t, [root, root + 7, root + 14, root + 16], 'triangle', .09, 3.5, 4.5, 1800, .6); });
    } },
    '평화': { en: 'peace', desc: '평화 — 느린 가야금 가락, 새소리, 시냇물', make(o) {
      o.src('pink', .05, [['bandpass', 1800, .8]]);
      const sc = scale(62, 2); let i = 4;
      every(o, () => pick([.75, .75, 1.5, 2.25]), t => { i = Math.max(0, Math.min(sc.length - 1, i + pick([-2, -1, -1, 1, 1, 2]))); pluck(o.out, t, mtof(sc[i]), .4, 2.2, .45, .35); });
      every(o, () => R(3, 7), t => { const n = 2 + (Math.random() * 3 | 0); for (let k = 0; k < n; k++) glide(o.out, t + k * .12, R(2600, 3400), R(3600, 4800), 'sine', .02, .07); });
    } },
    '편안': { en: 'comfort', desc: '편안함 — 따뜻한 화음과 잔잔한 물결, 느린 종', make(o) {
      const w = o.src('brown', .18, [['lowpass', 500]]); o.lfo(w.g.gain, .12, .08);
      every(o, 6, t => { const r = pick([48, 53, 45, 50]); chord(o.out, t, [r, r + 4, r + 7, r + 11], 'sine', .07, 2.5, 4, 1400, .5); });
      const mel = [76, 74, 72, 69, 72, 74, 69, 67]; let k = 0;
      every(o, 1.5, t => { if (Math.random() < .7) tone(o.out, t, mtof(mel[k++ % mel.length]), 'sine', .045, .01, 1.8, .5); });
    } },
    '신남': { en: 'excitement', desc: '신남 — 장구 휘모리 장단, 꽹과리, 빠른 가락', make(o) {
      const sp = .17; let n = 0; const sc = scale(62, 2); let i = 5;
      every(o, sp, t => {
        const s = n++ % 12;
        if (s === 0 || s === 6) drum(o.out, t, 120, 60, .6, .25, .15);                  // 덩
        if (s === 3 || s === 9 || s === 11) hiss(o.out, t, 'white', 2200, 2, 'bandpass', .25, .002, .07); // 따
        if (s % 3 === 0) hiss(o.out, t, 'white', 3800, 6, 'bandpass', .09, .002, s === 0 ? .4 : .12);    // 꽹과리
        if (s % 2 === 0 && Math.random() < .8) { i = Math.max(0, Math.min(sc.length - 1, i + pick([-1, 1, 1, -2, 2]))); pluck(o.out, t, mtof(sc[i] + 12), .14, .7, .7); }
      });
    } },
    '코믹': { en: 'comic', desc: '코믹 — 통통 튀는 저음, 뜯는 현, 미끄럼 피리', make(o) {
      const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(o.out); o.nodes.push(lp);
      const bass = [48, 55, 48, 55, 50, 57, 43, 55]; let n = 0;
      every(o, .32, t => {
        const s = n++;
        if (s % 2 === 0) tone(lp, t, mtof(bass[(s / 2 | 0) % bass.length]), 'square', .25, .005, .16);
        else { pluck(o.out, t, mtof(pick([72, 76, 79, 74])), .25, .5, .8); hiss(o.out, t, 'white', 1600, 9, 'bandpass', .25, .001, .05); }
        if (s % 16 === 15) glide(o.out, t, 600, 1500, 'sine', .1, .3);
        if (s % 32 === 31) glide(o.out, t, 1400, 500, 'sine', .1, .4);
      });
    } },
    '웅장': { en: 'spectacle', desc: '웅장(스펙타클) — 큰북 합주, 부푸는 금관 화음, 심벌', make(o) {
      o.src('brown', .1, [['lowpass', 120]]);
      const prog = [[50, 57, 62, 65], [46, 53, 58, 62], [48, 55, 60, 64], [45, 52, 57, 61]]; let c = 0, n = 0;
      every(o, 3.2, t => { chord(o.out, t, prog[c++ % 4], 'sawtooth', .06, 1.2, 2.2, 2200, .5); });
      every(o, .4, t => { const s = n++ % 8; if (s === 0 || s === 3 || s === 5) drum(o.out, t, 70, 38, .8, .7, .45); if (s === 6 || s === 7) drum(o.out, t, 110, 60, .35, .3, .3); if (n % 32 === 1) hiss(o.out, t, 'white', 6000, .5, 'highpass', .08, 1.2, 1.5, .5); });
    } },
    '새': { en: 'birds', desc: '새 — 은은한 산들바람과 먼 새소리, 졸졸 시냇물(가락 없음, 1229y 총재 「새 소리 은은하게」)', make(o) {
      const w = o.src('white', .26, [['bandpass', 420, 2]]); o.lfo(w.last.frequency, .07, 160); o.lfo(w.g.gain, .1, .15);
      o.src('pink', .035, [['bandpass', 1800, .8]]);
      every(o, () => R(2.5, 6), t => { const n = 2 + (Math.random() * 3 | 0), f0 = R(2600, 3300); for (let k = 0; k < n; k++) glide(o.out, t + k * R(.1, .16), f0 * R(.95, 1.05), f0 * R(1.25, 1.5), 'sine', .022, .07); });
      every(o, () => R(7, 13), t => { glide(o.out, t, R(1500, 1800), R(1100, 1300), 'sine', .01, .35); glide(o.out, t + .45, R(1500, 1800), R(1100, 1300), 'sine', .008, .35); });
    } },
    '파도': { en: 'waves', desc: '파도 — 바다 위 수군, 밀려왔다 부서지는 물결', make(o) {
      const w = o.src('brown', .33, [['lowpass', 600]]); o.lfo(w.g.gain, 1 / 8, .27);
      const f = o.src('white', .06, [['highpass', 2500]]); o.lfo(f.g.gain, 1 / 8, .05);
      every(o, () => R(2, 5), t => glide(o.out, t, R(1800, 2400), R(1200, 1500), 'sine', .012, .15)); // 갈매기 비슷한 먼 소리(작게)
    } },
  };

  /* 판 상황 → 분위기. ms를 주면 그 시간 뒤 원래 분위기로 돌아감(왕 등장 등) */
  const SCENES = {
    '평시': '편안', '내정': '편안', '회의': '편안', '농사': '평화', '숲': '새', '추수': '평화', '봄': '평화',
    '겨울': '바람', '장마': '비', '비': '비', '바다': '파도', '태풍': '폭풍',
    '전투직전': '긴장', '출진': '긴장', '포위': '긴장', '싸움': '웅장', '공성': '웅장',
    '함락': ['신남', 14000], '대승': ['신남', 14000], '패배': ['고요', 0, '구름'],
    '왕등장': ['웅장', 12000], '외교': '코믹', '흥정': '코믹', '포로': '고요', '명상': '고요', '흐림': '구름',
  };

  function stop(o, fade) {
    if (!o || o.gone) return; o.gone = true; const t = AC.currentTime;
    o.out.gain.cancelScheduledValues(t); o.out.gain.setValueAtTime(o.out.gain.value, t); o.out.gain.linearRampToValueAtTime(0, t + fade);
    setTimeout(() => { for (const n of o.nodes) { try { n.stop && n.stop(); } catch (e) {} try { n.disconnect(); } catch (e) {} } try { o.out.disconnect(); } catch (e) {} }, fade * 1000 + 200);
  }
  function mood(key, fade) {
    if (!ac()) return; fade = fade == null ? 2.5 : fade;
    if (key === curKey && cur && !cur.gone) return;
    const old = cur; stop(old, fade); cur = null; curKey = key;
    if (!key || !MOODS[key]) return;
    const out = AC.createGain(); out.gain.value = 0; out.connect(IN);
    const o = Bed(out); MOODS[key].make(o); cur = o;
    out.gain.linearRampToValueAtTime(1, AC.currentTime + fade);
    if (!timer) timer = setInterval(() => { if (!cur || !AC) return; const now = AC.currentTime; for (const f of (cur.tick || [])) f(now); duckApply(); }, 100);
    emit();
  }
  function scene(name) {
    const v = SCENES[name]; if (!v) return; clearTimeout(back);
    if (Array.isArray(v)) {
      const prev = sceneKey && !Array.isArray(SCENES[sceneKey]) ? SCENES[sceneKey] : '편안';
      mood(v[0]); if (v[1]) back = setTimeout(() => mood(prev, 4), v[1]); if (v[2]) back = setTimeout(() => mood(v[2], 6), 20000);
    } else { sceneKey = name; mood(v); }
  }

  /* ---------- 말소리가 으뜸: 줄이기(덕킹) ---------- */
  function target() {
    let g = 1;
    if (S.mic) g = Math.min(g, .45);                 // 마이크 켜 둔 동안 상한
    if (S.sfxUntil > performance.now()) g = Math.min(g, .45);
    if (S.staff) g = Math.min(g, .12);               // 참모·장수 말: 약 -18dB
    if (S.user) g = Math.min(g, .08);                // 총사령관 말씀: 약 -22dB
    return g;
  }
  function duckApply() {
    if (!AC) return; const g = target(); if (Math.abs(g - S.last) < .005) return;
    const t = AC.currentTime, down = g < S.last; S.last = g;
    DUCK.gain.cancelScheduledValues(t); DUCK.gain.setTargetAtTime(g, t, down ? .06 : .6);   // 줄일 땐 0.06초, 돌아올 땐 천천히
    const cut = (S.staff || S.user) ? -12 : S.mic ? -6 : 0; EQ.gain.setTargetAtTime(cut, t, down ? .05 : .5);
  }
  function duck(kind, v) {
    if (kind === 'sfx') S.sfxUntil = performance.now() + (v || 3) * 1000; else S[kind] = !!v;
    ac(); duckApply(); emit();
  }
  const buf = new Float32Array(1024);
  function level() { if (!AN) return 0; AN.getFloatTimeDomainData(buf); let e = 0; for (let i = 0; i < buf.length; i++) e += buf[i] * buf[i]; return Math.sqrt(e / buf.length); }

  /* ---------- 켬·끔·크기 ---------- */
  function setOn(on) { S.on = !!on; try { localStorage.setItem('donghae_bgm', on ? '1' : '0'); } catch (e) {} if (VOL) VOL.gain.setTargetAtTime(on ? S.vol : 0, AC.currentTime, .3); emit(); }
  function setVol(v) { S.vol = Math.max(0, Math.min(1, v)); try { localStorage.setItem('donghae_bgm_vol', S.vol); } catch (e) {} if (VOL && S.on) VOL.gain.setTargetAtTime(S.vol, AC.currentTime, .1); emit(); }
  const L = []; function emit() { for (const f of L) try { f(info()); } catch (e) {} }
  function info() { return { mood: curKey, on: S.on, vol: S.vol, duck: target(), staff: S.staff, user: S.user, mic: S.mic }; }

  window.HDSound = { mood, scene, duck, level, setOn, setVol, info, MOODS, SCENES, ac: () => ac(), input: () => (ac(), IN),
    tap: n => (ac(), AN.connect(n)), stopAll: f => { stop(cur, f == null ? 1.5 : f); cur = null; curKey = null; emit(); }, on: f => L.push(f) };
})();
