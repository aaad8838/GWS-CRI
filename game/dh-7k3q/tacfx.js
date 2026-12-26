/* 동해천하 — 장수 전법 화면 효과 (따로 된 파일, 지금 지도·새 지도 어디에나 얹음)
   전역 HDTacFX
     HDTacFX.play({ who, name, dmg, note, color, mine }, { fast }) → Promise (끝나면 풀림)
     HDTacFX.queue(sk, opt)  여러 전법을 차례로 (한 싸움에 둘 이상일 때)
     HDTacFX.onBeat = (beat, name, ms) => {}  소리 맞추기: 'dim' 'title' 'strike' 'impact' 'result' 'end'
     HDTacFX.BEATS  전법별 박자표(ms, 보통 빠르기). 빠른 진행은 × HDTacFX.FAST
   그림은 모두 이 파일에서 캔버스로 직접 그립니다(다른 게임 그림 없음).
   눈 보호: 하얀 번쩍임은 18% 이하·한 번, 「동작 줄이기」 설정이면 흔들림 없음·더 짧게. */
(() => {
  const FAST = .55;
  // 박자표: 어두워짐 → 붓글씨 → 기술 → 맞음(흔들림) → 잃은 수 → 끝
  const BEATS = {
    '무쌍':     { dim: 0, title: 180, strike: 620, impact: 900, result: 1250, end: 2200 },
    '돌격':     { dim: 0, title: 160, strike: 560, impact: 860, result: 1200, end: 2100 },
    '혼란':     { dim: 0, title: 180, strike: 600, impact: 950, result: 1300, end: 2200 },
    '불화살':   { dim: 0, title: 160, strike: 520, impact: 1000, result: 1300, end: 2200 },
    '연노':     { dim: 0, title: 160, strike: 520, impact: 820, result: 1250, end: 2100 },
    '일기당천': { dim: 0, title: 220, strike: 700, impact: 1100, result: 1500, end: 2600 },
  };
  // 전법마다 색: 주색 · 밝은 빛 · 어두운 테
  const PAL = {
    '무쌍':     ['#3aa0ff', '#d8f0ff', '#0a2a66'],
    '돌격':     ['#ff6a2a', '#ffe0b0', '#5a1a08'],
    '혼란':     ['#b46aff', '#fff27a', '#2a0a4a'],
    '불화살':   ['#ff8a1a', '#fff0a0', '#4a1200'],
    '연노':     ['#bfd2e6', '#ffffff', '#1a2634'],
    '일기당천': ['#ffd56a', '#fffbe0', '#5a3a00'],
  };
  const reduce = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  // 붓글씨 글꼴 (구글 글꼴, 없으면 명조)
  if (!document.getElementById('tacfxFont')) { const l = document.createElement('link'); l.id = 'tacfxFont'; l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Nanum+Brush+Script&display=swap'; document.head.appendChild(l); }
  const FONT = `'Nanum Brush Script','Nanum Myeongjo',serif`;
  const fmt = n => (n >= 10000 ? Math.round(n / 100) * 100 : Math.round(n)).toLocaleString();
  const ease = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
  const seg = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
  let rnd = 1; const R = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;

  function play(sk, opt = {}) {
    return new Promise(res => {
      const name = BEATS[sk.name] ? sk.name : '무쌍';
      const sp = (opt.fast ? FAST : 1) * (reduce() ? .8 : 1), B = {}; for (const [k, v] of Object.entries(BEATS[name])) B[k] = v * sp;
      const [c1, c2, c3] = PAL[name], side = sk.color || c1;
      const cv = document.createElement('canvas'); cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:85;pointer-events:none';
      const d = Math.min(1.5, devicePixelRatio || 1); const W = innerWidth, H = innerHeight; cv.width = W * d; cv.height = H * d;
      document.body.appendChild(cv); const g = cv.getContext('2d'); g.scale(d, d);
      const host = document.getElementById('app') || document.body; const shakeEl = opt.shakeEl || document.getElementById('map');
      const cx = W / 2, cy = H * .5, S = Math.min(W, H), small = W < 600;
      rnd = 7 + (sk.who || '').length * 131 + name.length;
      const fired = {}; const beat = (k, t) => { if (!fired[k] && t >= B[k]) { fired[k] = 1; try { HDTacFX.onBeat && HDTacFX.onBeat(k, name, B[k]); } catch (e) {} } };
      // 미리 만든 조각들 (매 장면 새로 만들지 않음)
      const N = small ? 40 : 80, parts = [];
      for (let i = 0; i < N; i++) parts.push({ a: R() * Math.PI * 2, r: R(), v: .4 + R() * .8, s: .5 + R(), y: R(), x: R(), w: R() });
      const T0 = performance.now(); let raf;
      const frame = now => {
        const t = now - T0; for (const k of Object.keys(B)) beat(k, t);
        g.clearRect(0, 0, W, H);
        const fin = seg(t, B.end - 320 * sp, B.end), alive = 1 - fin;
        // ① 화면이 어두워짐 (한쪽에서 비네트)
        const dim = Math.min(.55, seg(t, 0, 220 * sp) * .55) * alive;
        const vg = g.createRadialGradient(cx, cy, S * .15, cx, cy, Math.max(W, H) * .75); vg.addColorStop(0, `rgba(0,0,0,${dim * .5})`); vg.addColorStop(1, `rgba(0,0,0,${dim})`); g.fillStyle = vg; g.fillRect(0, 0, W, H);
        g.save(); g.globalAlpha = alive;
        // ② 기술 그림
        const ts = seg(t, B.strike, B.result + 200 * sp);
        if (t >= B.strike) FX[name](g, { W, H, cx, cy, S, t, B, ts, c1, c2, c3, side, parts, sp, small });
        // 하얀 번쩍임: 맞는 순간 한 번만, 약하게
        const fl = t >= B.impact ? Math.max(0, 1 - (t - B.impact) / (160 * sp)) : 0; if (fl > 0) { g.fillStyle = `rgba(255,255,255,${.18 * fl})`; g.fillRect(0, 0, W, H); }
        // ③ 붓글씨 이름 (나라 색 테두리)
        const ti = ease(seg(t, B.title, B.title + 260 * sp)); if (ti > 0) {
          const big = Math.min(S * .26, small ? 110 : 170), y0 = H * (small ? .3 : .28);
          g.save(); g.translate(cx, y0); g.scale(.7 + .3 * ti, .7 + .3 * ti); g.globalAlpha = alive * ti;
          // 먹 붓 자국 띠
          g.fillStyle = 'rgba(8,10,14,.62)'; g.beginPath(); g.moveTo(-big * 1.9, -big * .55); g.quadraticCurveTo(0, -big * .75, big * 1.9, -big * .45); g.lineTo(big * 1.75, big * .55); g.quadraticCurveTo(0, big * .7, -big * 1.8, big * .5); g.closePath(); g.fill();
          g.font = `${big}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.lineWidth = big * .08; g.strokeStyle = c3; g.strokeText(name + '!', 0, 0);
          g.shadowColor = c1; g.shadowBlur = small ? 10 : 22; g.fillStyle = c2; g.fillText(name + '!', 0, 0); g.shadowBlur = 0;
          g.font = `700 ${Math.round(big * .26)}px 'Nanum Myeongjo',serif`; g.fillStyle = '#fff'; g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.7)';
          g.strokeText(sk.who || '', 0, -big * .72); g.fillText(sk.who || '', 0, -big * .72);
          g.fillStyle = side; g.fillRect(-big * .5, -big * .55, big, 3);
          g.restore();
        }
        // ④ 잃은 수
        const rs = ease(seg(t, B.result, B.result + 260 * sp)); if (rs > 0 && (sk.dmg || sk.note)) {
          g.save(); g.globalAlpha = alive * rs; g.textAlign = 'center'; const fz = small ? 30 : 46, y = H * (small ? .64 : .66) - 12 * rs;
          if (sk.dmg) { g.font = `900 ${fz}px 'Nanum Myeongjo',serif`; g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText(`적 −${fmt(sk.dmg)}`, cx, y); g.fillStyle = '#ff8a8a'; g.fillText(`적 −${fmt(sk.dmg)}`, cx, y); }
          if (sk.note) { g.font = `700 ${Math.round(fz * .5)}px 'Gowun Dodum',sans-serif`; g.lineWidth = 4; g.strokeText(sk.note, cx, y + fz * .8); g.fillStyle = '#ffe9b0'; g.fillText(sk.note, cx, y + fz * .8); }
          g.restore();
        }
        g.restore();
        // ⑤ 흔들림 (지도만, 짧게)
        if (shakeEl && !reduce()) { const sh = t >= B.impact ? Math.max(0, 1 - (t - B.impact) / (260 * sp)) : 0; const amp = (name === '일기당천' || name === '무쌍' ? 7 : name === '혼란' ? 0 : 5) * sh;
          shakeEl.style.transform = amp > .2 ? `translate(${(R() - .5) * 2 * amp}px,${(R() - .5) * 2 * amp}px)` : ''; }
        if (t < B.end) raf = requestAnimationFrame(frame); else { if (shakeEl) shakeEl.style.transform = ''; cv.remove(); res(); }
      };
      raf = requestAnimationFrame(frame);
    });
  }
  /* ── 전법별 그림 ── */
  const FX = {
    // 무쌍: 푸른 검기 세 줄기가 크게 휩쓸고, 적이 밀려남
    '무쌍'(g, o) { const { W, H, cx, cy, S, t, B, c1, c2, parts } = o;
      for (let k = 0; k < 3; k++) { const st = B.strike + k * 110 * o.sp, p = seg(t, st, st + 300 * o.sp); if (p <= 0) continue; const fade = 1 - seg(t, st + 300 * o.sp, st + 700 * o.sp); if (fade <= 0) continue;
        const r = S * (.38 + k * .09), a0 = -2.6 + k * .35, a1 = a0 + 2.9 * ease(p), y = cy + S * .08 + k * 14;
        g.save(); g.globalAlpha *= fade; g.lineCap = 'round';
        for (const [lw, col, al] of [[S * .06, c1, .25], [S * .028, c1, .7], [S * .01, c2, 1]]) { g.strokeStyle = col; g.globalAlpha = fade * al; g.lineWidth = lw; g.beginPath(); g.ellipse(cx, y, r * 1.35, r * .45, -.12, a0, a1); g.stroke(); }
        g.restore(); }
      const ip = seg(t, B.impact, B.result + 400 * o.sp); if (ip > 0) for (const p of parts) { const r = S * (.15 + p.r * .5) * ease(ip) + S * .1, x = cx + Math.cos(p.a) * r * 1.3, y = cy + S * .08 + Math.sin(p.a) * r * .45; g.globalAlpha = (1 - ip) * .9; g.fillStyle = p.w > .5 ? c2 : c1; g.fillRect(x, y, 2 + p.s * 2, 2 + p.s * 2); }
      if (ip > 0) { g.globalAlpha = (1 - ip) * .5; g.strokeStyle = c2; g.lineWidth = 3; g.beginPath(); g.ellipse(cx, cy + S * .08, S * .2 + S * .55 * ease(ip), S * .06 + S * .18 * ease(ip), 0, 0, 7); g.stroke(); }
      g.globalAlpha = 1; },
    // 돌격: 왼쪽에서 오른쪽으로 속도선·흙먼지·쐐기 진형
    '돌격'(g, o) { const { W, H, cy, S, t, B, c1, c2, parts, side } = o; const p = seg(t, B.strike, B.impact);
      for (const q of parts) { const y = H * (.35 + q.y * .45), len = W * (.15 + q.w * .25), x = -len + (W + len * 2) * ((p * 1.4 + q.x * .4) % 1.2); g.globalAlpha = .55 * (1 - seg(t, B.result, B.end)); g.strokeStyle = q.w > .7 ? c2 : c1; g.lineWidth = 1 + q.s * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y); g.stroke(); }
      const fx = -S * .3 + (W * .62 + S * .3) * ease(p); g.globalAlpha = 1 - seg(t, B.result, B.end);
      for (let i = 0; i < 9; i++) { const row = Math.floor(Math.sqrt(i * 2)), x = fx - row * S * .07, y = cy + S * .12 + (i - row * row / 2 - row / 2) * S * .055; g.fillStyle = side; g.beginPath(); g.moveTo(x + S * .05, y); g.lineTo(x - S * .03, y - S * .02); g.lineTo(x - S * .03, y + S * .02); g.fill(); }
      const ip = seg(t, B.impact, B.result + 300 * o.sp); if (ip > 0) for (const q of parts) { const x = W * .62 + q.r * S * .35 * ease(ip), y = cy + S * .12 + (q.y - .5) * S * .3 * ease(ip); g.globalAlpha = (1 - ip) * .7; g.fillStyle = q.w > .5 ? '#b89a68' : '#7a6448'; g.beginPath(); g.arc(x, y, 3 + q.s * 6 * ease(ip), 0, 7); g.fill(); }
      g.globalAlpha = 1; },
    // 혼란: 보랏빛 소용돌이와 노란 별이 머리 위에서 돔
    '혼란'(g, o) { const { cx, cy, S, t, B, c1, c2, parts } = o; const p = seg(t, B.strike, B.end), rot = t / 260;
      g.globalAlpha = .6 * (1 - seg(t, B.result + 300 * o.sp, B.end)); g.strokeStyle = c1; g.lineWidth = 3;
      for (let k = 0; k < 3; k++) { g.beginPath(); for (let a = 0; a < 12; a += .15) { const r = a * S * .018 * ease(seg(t, B.strike, B.impact)), x = cx + Math.cos(a + rot + k * 2.1) * r * 1.4, y = cy + S * .08 + Math.sin(a + rot + k * 2.1) * r * .6; a ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
      g.font = `900 ${Math.round(S * .05)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let i = 0; i < 7; i++) { const a = rot * 1.6 + i * Math.PI * 2 / 7, x = cx + Math.cos(a) * S * .22, y = cy - S * .02 + Math.sin(a) * S * .07; g.fillStyle = i % 2 ? c2 : '#fff'; g.globalAlpha = .9 * (1 - seg(t, B.result + 300 * o.sp, B.end)) * seg(t, B.strike, B.strike + 200); g.fillText('✺', x, y); }
      g.globalAlpha = 1; },
    // 불화살: 왼쪽 위에서 불붙은 화살 비가 포물선으로, 떨어진 자리에 불꽃
    '불화살'(g, o) { const { W, H, cx, cy, S, t, B, c1, c2, parts, small } = o; const n = small ? 22 : 40;
      for (let i = 0; i < n; i++) { const q = parts[i], st = B.strike + q.x * 380 * o.sp, p = seg(t, st, st + 480 * o.sp); if (p <= 0) continue;
        const tx = cx + (q.r - .5) * S * .9, ty = cy + S * .1 + (q.y - .5) * S * .25, sx = tx - S * .7, sy = ty - S * .6;
        if (p < 1) { const x = sx + (tx - sx) * p, y = sy + (ty - sy) * p - Math.sin(p * Math.PI) * S * .25, x2 = sx + (tx - sx) * (p - .06), y2 = sy + (ty - sy) * (p - .06) - Math.sin((p - .06) * Math.PI) * S * .25;
          g.globalAlpha = .9; g.strokeStyle = c1; g.lineWidth = 3; g.beginPath(); g.moveTo(x2, y2); g.lineTo(x, y); g.stroke(); g.fillStyle = c2; g.beginPath(); g.arc(x, y, 2.5, 0, 7); g.fill(); }
        else { const f = seg(t, st + 480 * o.sp, B.end), h = S * .06 * (1 - f) * (.6 + q.s * .6); g.globalAlpha = (1 - f) * .85; const gr = g.createLinearGradient(tx, ty, tx, ty - h); gr.addColorStop(0, c1); gr.addColorStop(1, 'rgba(255,240,160,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(tx - h * .3, ty); g.quadraticCurveTo(tx, ty - h * 1.4 - Math.sin(t / 60 + i) * 4, tx + h * .3, ty); g.fill(); } }
      const gl = seg(t, B.impact, B.result) * (1 - seg(t, B.result, B.end)); g.globalAlpha = gl * .35; const rg = g.createRadialGradient(cx, cy + S * .12, 0, cx, cy + S * .12, S * .6); rg.addColorStop(0, c1); rg.addColorStop(1, 'rgba(255,120,0,0)'); g.fillStyle = rg; g.fillRect(0, 0, W, H);
      g.globalAlpha = 1; },
    // 연노: 쇠뇌 화살이 세 물결로 곧게 날아감
    '연노'(g, o) { const { W, cy, S, t, B, c1, c2, parts, small } = o; const per = small ? 10 : 18;
      for (let w = 0; w < 3; w++) { const st = B.strike + w * 130 * o.sp, p = seg(t, st, st + 340 * o.sp); if (p <= 0 || p >= 1) continue;
        for (let i = 0; i < per; i++) { const q = parts[w * per + i], y = cy - S * .1 + q.y * S * .38, x = -W * .1 + W * 1.2 * ease(p) - q.x * W * .15; g.globalAlpha = .9; g.strokeStyle = q.w > .5 ? c1 : c2; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - S * .08, y); g.lineTo(x, y); g.stroke(); g.fillStyle = c2; g.beginPath(); g.moveTo(x + 5, y); g.lineTo(x - 2, y - 2.5); g.lineTo(x - 2, y + 2.5); g.fill(); } }
      g.globalAlpha = 1; },
    // 일기당천: 가운데 한 사람, 금빛 기운이 퍼지고 적의 물결이 멈춰 섬
    '일기당천'(g, o) { const { W, H, cx, cy, S, t, B, c1, c2, c3, side, parts } = o; const p = ease(seg(t, B.strike, B.impact)), fade = 1 - seg(t, B.result + 300 * o.sp, B.end);
      g.globalAlpha = .5 * p * fade; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2 + t / 2000; g.strokeStyle = i % 2 ? c1 : c2; g.lineWidth = 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * S * .08, cy + S * .05 + Math.sin(a) * S * .08); g.lineTo(cx + Math.cos(a) * S * .6 * p, cy + S * .05 + Math.sin(a) * S * .6 * p); g.stroke(); }
      g.globalAlpha = fade; const rg = g.createRadialGradient(cx, cy + S * .05, 0, cx, cy + S * .05, S * .22); rg.addColorStop(0, 'rgba(255,240,180,.55)'); rg.addColorStop(1, 'rgba(255,213,106,0)'); g.fillStyle = rg; g.fillRect(cx - S * .3, cy - S * .25, S * .6, S * .6);
      // 적의 물결 (오른쪽, 어두운 머리들)이 다가오다 멈춤
      const adv = Math.min(seg(t, B.strike, B.impact), 1); for (const q of parts) { const x = W * .98 - (W * .98 - cx - S * .2) * adv * (.75 + q.w * .25) + q.x * S * .25, y = cy + S * .02 + (q.y - .5) * S * .3; g.fillStyle = c3; g.globalAlpha = fade * .85; g.beginPath(); g.arc(x, y, 4 + q.s * 2, 0, 7); g.fill(); }
      // 홀로 선 검사 (실루엣)
      const k = S * .12, x0 = cx, y0 = cy + S * .14; g.globalAlpha = fade; g.fillStyle = '#0c0c10';
      g.beginPath(); g.arc(x0, y0 - k * 1.55, k * .17, 0, 7); g.fill(); g.beginPath(); g.moveTo(x0 - k * .25, y0 - k * 1.35); g.lineTo(x0 + k * .25, y0 - k * 1.35); g.lineTo(x0 + k * .38, y0 - k * .4); g.lineTo(x0 + k * .2, y0); g.lineTo(x0 - k * .2, y0); g.lineTo(x0 - k * .38, y0 - k * .4); g.closePath(); g.fill();
      g.strokeStyle = c2; g.lineWidth = 3; g.beginPath(); g.moveTo(x0 + k * .2, y0 - k * 1.0); g.lineTo(x0 + k * 1.0, y0 - k * 1.9); g.stroke(); g.fillStyle = side; g.fillRect(x0 - k * .25, y0 - k * .95, k * .5, k * .08);
      g.globalAlpha = 1; },
  };
  let chain = Promise.resolve();
  const HDTacFX = { play, BEATS, PAL, FAST, onBeat: null, queue(sk, opt) { chain = chain.then(() => play(sk, opt)); return chain; } };
  window.HDTacFX = HDTacFX;
})();
