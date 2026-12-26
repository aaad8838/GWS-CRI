/* 동해천하 장수 전법 효과음 — 견본 proto-sound
   전부 WebAudio 직접 합성(외부 음원 없음).
   쓰는 법:  HDSkillSfx.play('무쌍', { out, when })   // out: 이어 붙일 GainNode(없으면 스피커), when: AudioContext 시각(없으면 지금)
   그래픽(HDTacFX)과 맞추기: HDTacFX.onBeat 의 'dim' 박자(0ms)에서 play(이름, { fast })를 한 번 부르면,
   붓글씨(title)·기술 시작(strike)·맞음(impact)·잃은 수(result) 박자에 소리가 저절로 맞는다. fast=true면 시각 ×0.55.
   HDSkillSfx.HIT[이름] = 맞음(impact)까지 초. */
(function () {
  'use strict';
  let AC = null, NB = null; const ACT = new Set();
  // 건너뛰기: 지금 나고 있거나 예약된 전법 소리를 0.12초에 걸쳐 모두 끈다
  function stop() { if (!AC) return; const t = AC.currentTime; for (const o of ACT) { try { o.gain.cancelScheduledValues(t); o.gain.setValueAtTime(o.gain.value, t); o.gain.linearRampToValueAtTime(0, t + .12); setTimeout(() => { try { o.disconnect(); } catch (e) {} }, 200); } catch (e) {} } ACT.clear(); }
  function ac() { if (!AC) { AC = (window.HDSoundShareAC && window.HDSoundShareAC()) || new (window.AudioContext || window.webkitAudioContext)(); } if (AC.state === 'suspended') AC.resume(); return AC; }
  function nb() { if (NB) return NB; const n = AC.sampleRate * 2, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return (NB = b); }
  const R = (a, b) => a + Math.random() * (b - a);
  function env(g, t, a, p, d) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(p, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
  function noise(o, t, type, f, q, p, a, d, f2) { const s = AC.createBufferSource(), b = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = nb(); b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + a + d); env(g, t, a, p, d); s.connect(b); b.connect(g); g.connect(o); s.start(t, R(0, 1.5)); s.stop(t + a + d + .05); }
  function osc(o, t, type, f, p, a, d, f2) { const x = AC.createOscillator(), g = AC.createGain(); x.type = type; x.frequency.setValueAtTime(f, t); if (f2) x.frequency.exponentialRampToValueAtTime(f2, t + a + d); env(g, t, a, p, d); x.connect(g); g.connect(o); x.start(t); x.stop(t + a + d + .05); return x; }
  function drum(o, t, p, f0, f1, d) { osc(o, t, 'sine', f0 || 95, p, .004, d || .6, f1 || 40); noise(o, t, 'lowpass', 900, .7, p * .35, .002, .09); }
  function boom(o, t, p) { osc(o, t, 'sine', 70, p, .005, 1.2, 28); noise(o, t, 'lowpass', 250, .8, p * .9, .01, 1.1, 60); noise(o, t + .02, 'bandpass', 1800, 1, p * .3, .002, .25, 500); }
  function ring(o, t, f, p, d) { for (const [m, a, dd] of [[1, 1, 1], [2.76, .5, .6], [5.4, .25, .35], [1.51, .4, .8]]) osc(o, t, 'sine', f * m * R(.995, 1.005), p * a, .003, d * dd); noise(o, t, 'bandpass', 5000, 2, p * .8, .001, .05); }
  function whoosh(o, t, d, p, f0, f1) { noise(o, t, 'bandpass', f0, 3, p, d * .7, d * .3, f1); }
  function twang(o, t, p) { osc(o, t, 'triangle', R(180, 230), p, .002, .18, 120); noise(o, t, 'highpass', 3000, .7, p * .4, .001, .03); }
  function hoof(o, t, p) { osc(o, t, 'sine', R(130, 170), p, .002, .08, 55); noise(o, t, 'lowpass', 600, .7, p * .5, .001, .05); }
  function thud(o, t, p) { osc(o, t, 'sine', R(90, 130), p, .002, .1, 50); noise(o, t, 'bandpass', 900, 1.5, p * .6, .001, .06); }
  function crackle(o, t, dur, p) { for (let i = 0; i < dur * 30; i++) noise(o, t + Math.random() * dur, 'highpass', R(1800, 4500), .7, p * R(.3, 1), .001, .02); noise(o, t, 'lowpass', 400, .7, p * .6, .2, dur); }
  function shout(o, t, dur, p, base) { for (const f of [base, base * 1.26, base * 1.5, base * 1.68]) { const x = AC.createOscillator(), lp = AC.createBiquadFilter(), g = AC.createGain(); x.type = 'sawtooth'; x.frequency.setValueAtTime(f * R(.97, 1.03), t); x.frequency.linearRampToValueAtTime(f * 1.15, t + dur * .5); x.frequency.linearRampToValueAtTime(f * .9, t + dur); lp.type = 'lowpass'; lp.frequency.value = 1100; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(p * .25, t + .12); g.gain.exponentialRampToValueAtTime(.0001, t + dur); x.connect(lp); lp.connect(g); g.connect(o); x.start(t); x.stop(t + dur + .05); } noise(o, t, 'bandpass', 800, .8, p * .5, .12, dur); }

  // 시각은 그래픽 스레드 박자표(proto-tacfx 붙이는법.md 3절)에 맞춤: title 붓글씨 · strike 기술 시작 · impact 맞음·흔들림 · result 잃은 수 · end
  // T(x) = dim(0)부터 x초 뒤. 빠른 진행이면 x에 0.55를 곱한다(소리 길이는 그대로).
  const SK = {
    // 북 한 번(붓글씨) → 검기 세 줄기 바람 가르는 소리 → 묵직한 충격, 둘레로 여진
    '무쌍': { g: .7, beats: [.18, .62, .90, 1.25, 2.2], f(o, T) { drum(o, T(.18), .9, 100, 38, .7); for (const x of [.62, .73, .84]) whoosh(o, T(x) - .12, .2, .6, 600, 5200); boom(o, T(.90), 1); ring(o, T(.91), 1300, .25, 1.2); boom(o, T(1.15), .4); boom(o, T(1.4), .25); drum(o, T(1.25), .35, 140, 70, .25); } },
    // 북 → 점점 빨라지는 말발굽 + 함성 → 부딪침
    '돌격': { g: .8, beats: [.16, .56, .86, 1.2, 2.1], f(o, T) { drum(o, T(.16), .8, 100, 40, .6); let k = .2, gap = .09; while (k < .84) { hoof(o, T(k), .3 + k * .3); hoof(o, T(k) + .04, .25 + k * .25); k += gap; gap = Math.max(.045, gap * .93); } shout(o, T(.5), 1.0, .7, 150); boom(o, T(.86), .8); for (let i = 0; i < 4; i++) ring(o, T(.9) + i * .1, R(1700, 2500), .15, .35); drum(o, T(1.2), .35, 140, 70, .25); } },
    // 북 → 일그러진 징 → 휘감기는 소리가 가장 어지러울 때 맞음
    '혼란': { g: 2, beats: [.18, .60, .95, 1.3, 2.2], f(o, T) { drum(o, T(.18), .4, 100, 40, .6); const t = T(.60), x = AC.createOscillator(), g = AC.createGain(), l = AC.createOscillator(), lg = AC.createGain(); x.type = 'triangle'; x.frequency.value = 220; l.frequency.setValueAtTime(3, t); l.frequency.linearRampToValueAtTime(8, T(.95)); lg.gain.value = 22; l.connect(lg); lg.connect(x.frequency); env(g, t, .03, .3, 1.5); x.connect(g); g.connect(o); x.start(t); l.start(t); x.stop(t + 1.6); l.stop(t + 1.6);
      for (let i = 0; i < 6; i++) osc(o, T(.70 + i * .09), 'sine', R(300, 900), .09, .05, .4, R(150, 1400)); noise(o, T(.60), 'bandpass', 700, 4, .22, .35, 1.1, 300); boom(o, T(.95), .35); drum(o, T(1.3), .18, 140, 70, .25); } },
    // 북 → 시위 → 불화살이 흩어져 날아가는 쉬익 → 떨어져 꽂히며 불길 → 타닥타닥
    '불화살': { g: 2.2, beats: [.16, .52, 1.0, 1.3, 2.2], f(o, T) { drum(o, T(.16), .35, 100, 40, .6); for (let i = 0; i < 3; i++) twang(o, T(.52) + i * .04, .3); for (let i = 0; i < 5; i++) whoosh(o, T(.55 + i * .07), .45, .22, 2500, 900); for (let i = 0; i < 6; i++) thud(o, T(1.0) + i * .05, .25); noise(o, T(1.0), 'lowpass', 700, .7, .7, .05, .9, 200); boom(o, T(1.0), .5); crackle(o, T(1.05), 1.2, .22); drum(o, T(1.3), .15, 140, 70, .25); } },
    // 북 → 쇠 장치 딸깍·세 번 연달아 쏨(130ms 간격) → 여러 무리에 꽂힘
    '연노': { g: 2, beats: [.16, .52, .82, 1.25, 2.1], f(o, T) { drum(o, T(.16), .35, 100, 40, .6); for (let v = 0; v < 3; v++) { const x = .52 + v * .13; noise(o, T(x) - .05, 'bandpass', 2600, 6, .35, .001, .03); twang(o, T(x), .3); whoosh(o, T(x) + .02, .22, .2, 3500, 1600); for (let i = 0; i < 4; i++) thud(o, T(.82 + v * .13) + i * .03, .32); } drum(o, T(1.25), .15, 140, 70, .25); } },
    // 심장 북 둘(붓글씨) → 검 뽑는 긴 쇳소리 → 홀로 외침 → 큰 충격, 오래 남는 검 울림
    '일기당천': { g: .7, beats: [.22, .70, 1.10, 1.5, 2.6], f(o, T) { drum(o, T(.0), .6, 80, 36, .8); drum(o, T(.22), .8, 75, 34, .7); noise(o, T(.70) - .35, 'bandpass', 2500, 8, .35, .32, .08, 6500); ring(o, T(.70), 1050, .2, 2.2); shout(o, T(.75), .45, .55, 130); boom(o, T(1.10), 1); drum(o, T(1.10), .9, 120, 40, 1); for (let i = 0; i < 5; i++) ring(o, T(1.15) + i * .09, R(1600, 2600), .14, .3); drum(o, T(1.5), .4, 140, 70, .3); } },
  };
  function play(name, opt) {
    const s = SK[name]; if (!s) return 0; const a = ac(); opt = opt || {};
    const out = a.createGain(); out.gain.value = (opt.vol == null ? .8 : opt.vol) * (s.g || 1); const cmp = a.createDynamicsCompressor(); cmp.threshold.value = -10; cmp.ratio.value = 4;
    out.connect(cmp); cmp.connect(opt.out || a.destination);
    const t0 = opt.when || a.currentTime + .03, k = opt.fast ? .55 : 1; s.f(out, x => t0 + x * k); ACT.add(out); setTimeout(() => ACT.delete(out), (s.beats[4] * k + 3) * 1000);
    if (window.HDSound) HDSound.duck('sfx', s.beats[4] * k + 1);   // 배경 소리는 잠깐 물러섬
    return s.beats[2] * k;
  }

  /* ───── 큰 연출(무쌍·일기당천 4~5초 컷인) ─────
     흐름(삼국지14 녹화에서 배운 순서만, 소리는 직접 합성): 화면 글 숨김 「쉭」 → 숨 고르기(조용) → 장수 등장 첫 번째 쾅
     → 이름이 다 뜰 때 가장 큰 소리 + 섬광 → 잦아듦 → 카메라 복귀(조용) → 표적에 맞을 때 두 번째 쾅 → 화면 글 돌아옴.
     박자 기본값(초). 그래픽이 다른 시각을 쓰면 playBig(name, { beats: {hero:1.0, name:1.7, ...} })로 넘기면 소리가 그 시각에 맞춰진다. */
  const BIG_BEATS = { hush: 0, hero: .9, name: 1.6, back: 3.0, strike: 3.6, end: 4.4 };
  // 그래픽 스레드 확정 박자(12/27 03:51). 글자 하나 뜰 때마다 붓 소리(chars)
  const BIG_DEF = {
    '무쌍': { hush: .38, hero: .70, name: 1.82, back: 3.50, strike: 3.82, end: 5.10, chars: [1.45, 1.70] },
    '일기당천': { hush: .38, hero: .70, name: 2.32, back: 3.90, strike: 4.22, end: 5.50, chars: [1.45, 1.70, 1.95, 2.20] },
  };
  function brush(o, t, p) { noise(o, t - .06, 'bandpass', 1800, 1.2, p * .5, .05, .1, 900); drum(o, t, p, 150, 80, .25); }
  function brass(o, t, notes, p, d) { const lp = AC.createBiquadFilter(), g = AC.createGain(); lp.type = 'lowpass'; lp.Q.value = 1.5; lp.frequency.setValueAtTime(400, t); lp.frequency.exponentialRampToValueAtTime(2600, t + .08); lp.frequency.exponentialRampToValueAtTime(500, t + d); env(g, t, .02, p, d); lp.connect(g); g.connect(o);
    for (const m of notes) for (const dt of [-7, 7]) { const x = AC.createOscillator(); x.type = 'sawtooth'; x.frequency.value = 440 * Math.pow(2, (m - 69) / 12); x.detune.value = dt; x.connect(lp); x.start(t); x.stop(t + d + .1); } }
  function crash(o, t, p, d) { noise(o, t, 'highpass', 4000, .5, p, .005, d); noise(o, t, 'bandpass', 7000, 1, p * .5, .003, d * .6); }
  function swell(o, t0, t1, p) { const s = AC.createBufferSource(), b = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = nb(); s.loop = true; b.type = 'bandpass'; b.Q.value = 1.2; b.frequency.setValueAtTime(300, t0); b.frequency.exponentialRampToValueAtTime(3000, t1); g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(p, t1 - .02); g.gain.linearRampToValueAtTime(.0001, t1); s.connect(b); b.connect(g); g.connect(o); s.start(t0); s.stop(t1 + .05); }
  function fireWall(o, t, d, p) { noise(o, t, 'lowpass', 500, .7, p, .15, d, 150); crackle(o, t + .05, d, p * .35); }
  const BIG = {
    '무쌍': { g: .7, f(o, B) {
      noise(o, B.hush, 'highpass', 2500, .7, .25, .01, .18, 6000);                        // 화면 글 숨김 「쉭」
      osc(o, B.hush + .05, 'sine', 45, .18, .1, Math.max(.1, B.hero - B.hush - .2), 60);                 // 숨 고르기: 아주 낮게 깔리는 숨
      swell(o, Math.max(B.hush + .05, B.hero - .45), B.hero, .35);                                                // 터지기 직전 빨려 드는 소리
      drum(o, B.hero, 1, 90, 34, 1.0); boom(o, B.hero, .9); fireWall(o, B.hero + .05, 1.1, .5); // 첫 번째 쾅 · 장수 등장
      drum(o, B.name, 1, 110, 36, 1.2); boom(o, B.name, 1); crash(o, B.name, .5, 1.6); brass(o, B.name, [50, 57, 62, 65], .22, 1.6); ring(o, B.name + .02, 1400, .2, 1.4); // 가장 큰 소리 · 이름
      crackle(o, B.name + .4, B.back - B.name - .3, .08);                                  // 잦아듦: 불티
      whoosh(o, B.back, .45, .25, 4000, 500);                                             // 카메라 복귀
      boom(o, B.strike, .85); for (let i = 0; i < 3; i++) whoosh(o, B.strike - .25 + i * .08, .18, .4, 700, 5000); // 두 번째 쾅 · 검기 맞음
      drum(o, B.end, .3, 140, 70, .25); } },
    '일기당천': { g: .7, f(o, B) {
      noise(o, B.hush, 'highpass', 2500, .7, .2, .01, .18, 6000);
      drum(o, B.hush - .3, .5, 70, 32, .7); drum(o, B.hush + .05, .4, 68, 32, .5);         // 숨 고르기: 심장 북 둘
      noise(o, B.hero - .3, 'bandpass', 2500, 8, .35, .26, .06, 6500);                     // 검 뽑는 쇳소리
      drum(o, B.hero, 1, 85, 34, 1.0); boom(o, B.hero, .8); ring(o, B.hero, 1050, .25, 2.4); shout(o, B.hero + .05, .6, .5, 130); // 첫 번째 쾅 · 홀로 선 장수
      drum(o, B.name, 1, 110, 36, 1.3); boom(o, B.name, 1); crash(o, B.name, .45, 1.8); brass(o, B.name, [48, 55, 60, 63], .22, 1.8); // 가장 큰 소리
      osc(o, B.name + .5, 'sine', 55, .12, .3, B.back - B.name - .6, 50);                  // 잦아듦: 낮은 울림
      whoosh(o, B.back, .45, .25, 4000, 500);
      boom(o, B.strike, .9); for (let i = 0; i < 5; i++) ring(o, B.strike + .03 + i * .08, R(1600, 2600), .14, .3); // 두 번째 쾅 · 칼날 부딪침
      drum(o, B.end, .35, 140, 70, .3); } },
  };
  function playBig(name, opt) {
    const s = BIG[name]; if (!s) return null; const a = ac(); opt = opt || {};
    const out = a.createGain(); out.gain.value = (opt.vol == null ? .8 : opt.vol) * s.g; const cmp = a.createDynamicsCompressor(); cmp.threshold.value = -10; cmp.ratio.value = 4; out.connect(cmp); cmp.connect(opt.out || a.destination);
    // from: 지금 부르는 박자 이름(예 'hush'). 그 박자 시각을 빼고 예약한다(연출 0초에 부르면 from 없이)
    const bt = Object.assign({}, BIG_BEATS, BIG_DEF[name] || {}, opt.beats || {}), base = opt.from ? (bt[opt.from] || 0) : 0, t0 = opt.when || a.currentTime + .02, B = {};
    for (const k in bt) if (typeof bt[k] === 'number') B[k] = t0 + bt[k] - base;
    for (const c of (bt.chars || [])) brush(out, t0 + c - base, .35);
    s.f(out, B); ACT.add(out); setTimeout(() => ACT.delete(out), (bt.end - base + 3) * 1000);
    if (window.HDSound) HDSound.duck('sfx', bt.end - base + 1); return bt;
  }
  const HIT = {}, LEN = {}; for (const k in SK) { HIT[k] = SK[k].beats[2]; LEN[k] = SK[k].beats[4] + .8; }
  window.HDSkillSfx = { play, playBig, stop, BIG_DEF, BIG_BEATS, bigNames: Object.keys(BIG), HIT, LEN, names: Object.keys(SK), ac };
})();
