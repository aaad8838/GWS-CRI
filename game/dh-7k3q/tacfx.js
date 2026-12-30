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
      const vr = opt.variant ?? Math.floor(Math.random() * 3); /* 2차: 같은 전법도 매번 다른 동작 */
      const spr = window.HDGenerals && sk.f ? HDGenerals.get(HDGenerals.styleOf(sk.f), side) : null;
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
        if (spr) heroSide(g, spr, { W, H, S, t, B, sp, small, mine: sk.mine !== false, alive });
        if (t >= B.strike) (FXV[name] ? FXV[name][vr % FXV[name].length] : FX[name])(g, { W, H, cx, cy, S, t, B, ts, c1, c2, c3, side, parts, sp, small });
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
      g.globalAlpha = .7 * p * fade; /* 빛살 대신 구름무늬(욱일기처럼 보이지 않게) */ for (let i = 0; i < 4; i++) { const sd = i % 2 ? 1 : -1, x = cx + sd * S * (.12 + (i >> 1) * .14) * (.6 + .4 * p), y = cy + S * (.12 - (i >> 1) * .1) - p * S * .06; cloudCurl(g, x, y, S * (.06 - (i >> 1) * .012), i % 2 ? c1 : c2, sd); }
      g.globalAlpha = fade; const rg = g.createRadialGradient(cx, cy + S * .05, 0, cx, cy + S * .05, S * .22); rg.addColorStop(0, 'rgba(255,240,180,.55)'); rg.addColorStop(1, 'rgba(255,213,106,0)'); g.fillStyle = rg; g.fillRect(cx - S * .3, cy - S * .25, S * .6, S * .6);
      // 적의 물결 (오른쪽, 어두운 머리들)이 다가오다 멈춤
      const adv = Math.min(seg(t, B.strike, B.impact), 1); for (const q of parts) { const x = W * .98 - (W * .98 - cx - S * .2) * adv * (.75 + q.w * .25) + q.x * S * .25, y = cy + S * .02 + (q.y - .5) * S * .3; g.fillStyle = c3; g.globalAlpha = fade * .85; g.beginPath(); g.arc(x, y, 4 + q.s * 2, 0, 7); g.fill(); }
      // 홀로 선 검사 (실루엣)
      const k = S * .12, x0 = cx, y0 = cy + S * .14; g.globalAlpha = fade; g.fillStyle = '#0c0c10';
      g.beginPath(); g.arc(x0, y0 - k * 1.55, k * .17, 0, 7); g.fill(); g.beginPath(); g.moveTo(x0 - k * .25, y0 - k * 1.35); g.lineTo(x0 + k * .25, y0 - k * 1.35); g.lineTo(x0 + k * .38, y0 - k * .4); g.lineTo(x0 + k * .2, y0); g.lineTo(x0 - k * .2, y0); g.lineTo(x0 - k * .38, y0 - k * .4); g.closePath(); g.fill();
      g.strokeStyle = c2; g.lineWidth = 3; g.beginPath(); g.moveTo(x0 + k * .2, y0 - k * 1.0); g.lineTo(x0 + k * 1.0, y0 - k * 1.9); g.stroke(); g.fillStyle = side; g.fillRect(x0 - k * .25, y0 - k * .95, k * .5, k * .08);
      g.globalAlpha = 1; },
  };

  /* ── 2차: 장군 그림이 화면 옆에서 밀고 들어옴 (미리 그린 캔버스 한 장만 그림 → 느려지지 않음) ── */
  function heroSide(g, spr, o) { const { W, H, S, t, B, sp, small, mine, alive } = o;
    const pin = ease(seg(t, B.title - 60 * sp, B.title + 280 * sp)), pout = seg(t, B.result + 150 * sp, B.end - 200 * sp); if (pin <= 0) return;
    const h = Math.min(H * (small ? .42 : .62), S * .78), w = h * spr.width / spr.height, x = mine ? -w * .12 - (1 - pin) * w * .6 : W - w * .88 + (1 - pin) * w * .6, y = H - h + H * .02;
    g.save(); g.globalAlpha = alive * pin * (1 - pout * .85);
    if (!mine) { g.translate(x + w, y); g.scale(-1, 1); g.drawImage(spr, 0, 0, w, h); } else g.drawImage(spr, x, y, w, h);
    g.restore(); }
  const FXV = {
    '무쌍': [FX['무쌍'],
      // 십자 베기: 두 줄기 큰 검기가 X로 엇갈리고 가운데가 터짐
      (g, o) => { const { cx, cy, S, t, B, c1, c2, parts } = o; const y0 = cy + S * .06;
        [[-1, 0], [1, 120]].forEach(([d, dl]) => { const st = B.strike + dl * o.sp, p = seg(t, st, st + 220 * o.sp), fade = 1 - seg(t, st + 380 * o.sp, B.result + 300 * o.sp); if (p <= 0 || fade <= 0) return;
          const L = S * .62, ax = cx - d * L * .7, ay = y0 - L * .5, bx = cx + d * L * .7, by = y0 + L * .5, ex = ax + (bx - ax) * ease(p), ey = ay + (by - ay) * ease(p);
          g.save(); g.lineCap = 'round'; for (const [lw, col, al] of [[S * .07, c1, .22], [S * .03, c1, .65], [S * .011, '#fff', 1]]) { g.globalAlpha = fade * al; g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ex, ey); g.stroke(); } g.restore(); });
        const ip = seg(t, B.impact, B.result + 400 * o.sp); if (ip > 0) { g.save(); g.globalAlpha = (1 - ip); const r = S * .05 + S * .3 * ease(ip); const rgd = g.createRadialGradient(cx, y0, 0, cx, y0, r); rgd.addColorStop(0, '#fff'); rgd.addColorStop(.3, c2); rgd.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rgd; g.beginPath(); g.arc(cx, y0, r, 0, 7); g.fill();
          for (const q of parts) { const d = S * .06 + S * .42 * ease(ip) * q.v; g.fillStyle = q.w > .5 ? c2 : c1; g.fillRect(cx + Math.cos(q.a) * d, y0 + Math.sin(q.a) * d * .7, 2 + q.s * 2, 2 + q.s * 2); } g.restore(); } },
      // 내려찍기: 하늘에서 검기 기둥이 떨어지고 땅이 갈라지며 둥근 충격파
      (g, o) => { const { W, cx, cy, S, t, B, c1, c2, c3, parts } = o; const gy = cy + S * .14, p = seg(t, B.strike, B.impact), fade = 1 - seg(t, B.result, B.end);
        if (p > 0) { g.save(); g.globalAlpha = fade; const top = -S * .1, yb = top + (gy - top) * ease(p), wd = S * .05 * (1 + p);
          const lg2 = g.createLinearGradient(0, top, 0, yb); lg2.addColorStop(0, 'rgba(0,0,0,0)'); lg2.addColorStop(.6, c1); lg2.addColorStop(1, '#fff'); g.fillStyle = lg2; g.fillRect(cx - wd / 2, top, wd, yb - top);
          g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(cx - wd * .12, top, wd * .24, yb - top); g.restore(); }
        const ip = seg(t, B.impact, B.result + 500 * o.sp); if (ip > 0) { g.save(); g.globalAlpha = fade * (1 - ip * .6);
          for (let k = 0; k < 3; k++) { const q = seg(t, B.impact + k * 90 * o.sp, B.result + 400 * o.sp); if (q <= 0) continue; g.strokeStyle = k ? c1 : c2; g.lineWidth = (3 - k) * 2 + 1; g.globalAlpha = fade * (1 - q); g.beginPath(); g.ellipse(cx, gy, S * (.05 + .6 * ease(q)), S * (.015 + .16 * ease(q)), 0, 0, 7); g.stroke(); }
          g.globalAlpha = fade; g.strokeStyle = c3; g.lineWidth = 3; for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI + Math.PI * .05, L = S * .3 * ease(ip) * (.6 + (i % 3) * .2); g.beginPath(); g.moveTo(cx, gy); g.lineTo(cx + Math.cos(a) * L * 1.6 * (i % 2 ? 1 : -1), gy + Math.sin(a) * L * .25); g.stroke(); }
          for (const q of parts) { const d = S * .08 + S * .3 * ease(ip) * q.v; g.fillStyle = q.w > .5 ? '#9a8668' : c2; g.globalAlpha = fade * (1 - ip); g.fillRect(cx + Math.cos(q.a) * d * 1.5, gy - Math.abs(Math.sin(q.a)) * d * .9, 3, 3); } g.restore(); } }],
    '돌격': [FX['돌격'],
      // 기병 질주: 말 탄 군사 그림자가 왼쪽에서 오른쪽으로 물밀듯
      (g, o) => { const { W, H, cy, S, t, B, side, parts, small } = o; const p = seg(t, B.strike - 100 * o.sp, B.result + 200 * o.sp), fade = 1 - seg(t, B.result, B.end), n = small ? 9 : 16;
        for (let i = 0; i < n; i++) { const q = parts[i], row = i % 4, k = S * (.075 + row * .012), x = -S * .3 + (W + S * .6) * (p * 1.15 - q.x * .25) , y = cy + S * (.02 + row * .07), bob = Math.abs(Math.sin(t / 70 + i)) * k * .12;
          if (x < -S * .3 || x > W + S * .3) continue; g.save(); g.globalAlpha = fade * (.55 + row * .12); g.translate(x, y - bob); horse(g, k, side, t / 70 + i); g.restore(); }
        for (const q of parts.slice(20)) { const x = W * ((q.x + p * 1.3) % 1.1) - W * .05, y = cy + S * (.06 + q.y * .3); g.globalAlpha = fade * .35; g.fillStyle = '#a08a68'; g.beginPath(); g.arc(x - S * .1, y, 4 + q.s * 8, 0, 7); g.fill(); } g.globalAlpha = 1; },
      // 창 숲 돌파: 창끝이 줄지어 앞으로 찌르고 맞은 자리에서 방패가 튕겨남
      (g, o) => { const { W, cx, cy, S, t, B, c1, c2, side, parts, small } = o; const fade = 1 - seg(t, B.result, B.end), rows = small ? 5 : 7;
        for (let r = 0; r < rows; r++) { const st = B.strike + r * 45 * o.sp, p = seg(t, st, st + 260 * o.sp); if (p <= 0) continue; const y = cy - S * .08 + r * S * .055, x1 = -S * .1 + (cx + S * .15) * ease(p) + (r % 2) * S * .04;
          g.save(); g.globalAlpha = fade; g.strokeStyle = '#5a4026'; g.lineWidth = 3; g.beginPath(); g.moveTo(x1 - S * .55, y + S * .03); g.lineTo(x1, y); g.stroke();
          g.fillStyle = '#e8eef6'; g.beginPath(); g.moveTo(x1 + S * .05, y - S * .002); g.lineTo(x1, y - S * .012); g.lineTo(x1, y + S * .01); g.fill(); g.fillStyle = side; g.fillRect(x1 - S * .02, y - 3, 5, 9); g.restore(); }
        const ip = seg(t, B.impact, B.result + 400 * o.sp); if (ip > 0) for (const q of parts.slice(0, 24)) { const x = cx + S * .2 + q.r * S * .3 * ease(ip), y = cy + (q.y - .5) * S * .4 - Math.sin(ip * Math.PI) * S * .12 * q.v; g.save(); g.globalAlpha = fade * (1 - ip); g.translate(x, y); g.rotate(ip * 6 * q.v); g.fillStyle = q.w > .5 ? '#6a5a44' : c1; g.fillRect(-6, -9, 12, 18); g.restore(); } }],
  };
  // 말 탄 군사 그림자 (k = 크기)
  function horse(g, k, col, ph) { /* 말: 가는 다리·긴 목·작은 머리 (코끼리처럼 보이지 않게) */
    const C = '#0d0f14'; g.fillStyle = C; g.strokeStyle = C; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(-k * .78, -k * .05); g.quadraticCurveTo(-k * .7, -k * .3, -k * .3, -k * .28); g.quadraticCurveTo(k * .2, -k * .3, k * .5, -k * .32); // 등
    g.quadraticCurveTo(k * .72, -k * .6, k * .95, -k * .92); g.lineTo(k * 1.32, -k * .72); g.lineTo(k * 1.36, -k * .62); g.lineTo(k * 1.04, -k * .64); // 목·머리(주둥이)
    g.quadraticCurveTo(k * .86, -k * .3, k * .62, k * .02); g.quadraticCurveTo(k * .2, k * .14, -k * .45, k * .08); g.quadraticCurveTo(-k * .78, k * .06, -k * .78, -k * .05); g.fill(); // 가슴·배·엉덩이
    g.beginPath(); g.moveTo(k * .96, -k * .9); g.lineTo(k * .98, -k * 1.06); g.lineTo(k * 1.06, -k * .9); g.fill(); // 귀
    const leg = (x, a, back) => { const kx = x + Math.sin(a) * k * .28, ky = k * .42, fx = kx + Math.sin(a + (back ? .9 : -.6)) * k * .18, fy = k * .78; g.lineWidth = k * .085; g.beginPath(); g.moveTo(x, k * .02); g.lineTo(kx, ky); g.lineTo(fx, fy); g.stroke(); };
    const s1 = Math.sin(ph) * .7; leg(-k * .58, -s1, 1); leg(-k * .46, s1 * .8, 1); leg(k * .46, s1, 0); leg(k * .58, -s1 * .8, 0);
    g.lineWidth = k * .07; g.beginPath(); g.moveTo(-k * .76, -k * .12); g.quadraticCurveTo(-k * 1.1, -k * .05 + Math.sin(ph * 2) * k * .06, -k * 1.22, k * .3); g.stroke(); // 꼬리
    g.lineWidth = k * .05; g.beginPath(); g.moveTo(k * .55, -k * .4); g.quadraticCurveTo(k * .62, -k * .7, k * .9, -k * .98); g.stroke(); // 갈기
    g.beginPath(); g.moveTo(-k * .14, -k * .3); g.quadraticCurveTo(-k * .2, -k * .7, -k * .02, -k * .86); g.lineTo(k * .16, -k * .82); g.quadraticCurveTo(k * .12, -k * .5, k * .14, -k * .3); g.fill(); // 기수 몸
    g.beginPath(); g.arc(k * .06, -k * .97, k * .12, 0, 7); g.fill(); g.beginPath(); g.moveTo(k * -.06, -k * 1.02); g.lineTo(k * .06, -k * 1.22); g.lineTo(k * .18, -k * 1.02); g.fill(); // 머리·투구
    g.strokeStyle = '#c8d0da'; g.lineWidth = k * .04; g.beginPath(); g.moveTo(-k * .35, -k * .5); g.lineTo(k * 1.5, -k * 1.05); g.stroke(); // 창
    g.fillStyle = col; g.fillRect(-k * .36, -k * 1.55, k * .3, k * .2); g.fillRect(-k * .38, -k * 1.55, k * .035, k * .8); } // 등 깃발

  /* ── 큰 연출: 무쌍·일기당천을 한 싸움에서 처음 쓸 때 (약 5초) ──
     멈춤(단추 흐려짐·위아래 검은 띠) → 숨 고르기 → 장수 얼굴 원 크게 + 뒤로 빛 벽 「쾅1」
     → 이름 한 자씩 0.25초 → 섬광·가장 큰 소리 → 머묾(빛 알갱이) → 지도로 돌아와 적 자리에 「쾅2」·흔들림·잃은 수 → 단추 돌아옴 */
  const BIG = {
    '무쌍':     { hush: 380, hero: 700, char0: 1450, gap: 250, back: 3500, impact: 3820, result: 4150, end: 5100 },
    '일기당천': { hush: 380, hero: 700, char0: 1450, gap: 250, back: 3900, impact: 4220, result: 4550, end: 5500 },
    '돌격':     { hush: 300, hero: 600, char0: 1300, gap: 250, back: 3200, impact: 3500, result: 3820, end: 4700 },
  };
  const BIGPAL = { '돌격': ['#ff6a2a', '#ffe0b0', '#5a1a08', '#ffd56a'], '무쌍': ['#3aa0ff', '#d8f0ff', '#0a2a66', '#ffd56a'], '일기당천': ['#ffd56a', '#fffbe0', '#5a3a00', '#ff9a3a'] };
  const used = new Set(); let skipFn = null;
  if (!document.getElementById('tacfxCss')) { const st = document.createElement('style'); st.id = 'tacfxCss';
    st.textContent = 'body.tacfx-cine #top,body.tacfx-cine #staffBar,body.tacfx-cine #endt,body.tacfx-cine #miniBox,body.tacfx-cine #genBox,body.tacfx-cine #layBar,body.tacfx-cine #zoomBar,body.tacfx-cine #hint,body.tacfx-cine #modal,body.tacfx-cine #panel,body.tacfx-cine #bar,body.tacfx-cine #info{opacity:0!important;transition:opacity .3s}';
    document.head.appendChild(st); }
  // 장수 얼굴 원: 나라 색 원 + 금테 + 투구 쓴 장수 상반신(직접 그림), 아래 이름 첫 글자. opt.face(그림 주소)가 있으면 그 그림을 씀
  function heroDisc(g, x, y, r, col, who, img) {
    g.save(); g.translate(x, y);
    g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(4, 8, r * 1.04, 0, 7); g.fill();
    const bg = g.createRadialGradient(0, -r * .3, r * .1, 0, 0, r); bg.addColorStop(0, tone(col, .35)); bg.addColorStop(1, tone(col, -.45)); g.fillStyle = bg; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
    g.save(); g.beginPath(); g.arc(0, 0, r * .94, 0, 7); g.clip();
    if (img && img.complete && img.naturalWidth) g.drawImage(img, -r, -r, r * 2, r * 2);
    else if (img && img.getContext) g.drawImage(img, -r * 1.05, -r * 1.12, r * 2.1, r * 2.1 * img.height / img.width); /* 2차: 나라별 장군 그림 */
    else { const k = r / 100; // 상반신
      g.fillStyle = '#2a2730'; g.beginPath(); g.moveTo(-95 * k, 100 * k); g.quadraticCurveTo(-80 * k, 30 * k, -38 * k, 18 * k); g.lineTo(38 * k, 18 * k); g.quadraticCurveTo(80 * k, 30 * k, 95 * k, 100 * k); g.fill();
      g.strokeStyle = 'rgba(255,220,150,.35)'; g.lineWidth = 2 * k; for (let yy = 34; yy < 100; yy += 10) { g.beginPath(); g.moveTo(-70 * k, yy * k); g.quadraticCurveTo(0, (yy + 6) * k, 70 * k, yy * k); g.stroke(); }
      g.fillStyle = col; g.fillRect(-60 * k, 62 * k, 120 * k, 9 * k);
      g.fillStyle = '#d9b086'; g.beginPath(); g.ellipse(0, -18 * k, 30 * k, 37 * k, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(120,70,40,.35)'; g.beginPath(); g.ellipse(10 * k, -12 * k, 18 * k, 30 * k, 0, 0, 7); g.fill();
      g.strokeStyle = '#1e1a16'; g.lineWidth = 4.5 * k; g.lineCap = 'round'; g.beginPath(); g.moveTo(-22 * k, -26 * k); g.lineTo(-6 * k, -20 * k); g.moveTo(22 * k, -26 * k); g.lineTo(6 * k, -20 * k); g.stroke(); // 성난 눈썹
      g.fillStyle = '#1e1a16'; g.beginPath(); g.ellipse(-13 * k, -14 * k, 4 * k, 2.6 * k, 0, 0, 7); g.ellipse(13 * k, -14 * k, 4 * k, 2.6 * k, 0, 0, 7); g.fill();
      g.beginPath(); g.ellipse(0, 10 * k, 10 * k, 7 * k, 0, 0, 7); g.fill(); // 외치는 입
      g.fillStyle = '#2b2520'; g.beginPath(); g.moveTo(-20 * k, 2 * k); g.quadraticCurveTo(0, -4 * k, 20 * k, 2 * k); g.quadraticCurveTo(0, 0, -20 * k, 2 * k); g.fill();
      const hg = g.createLinearGradient(0, -80 * k, 0, -20 * k); hg.addColorStop(0, '#6a7080'); hg.addColorStop(1, '#2c3038'); g.fillStyle = hg; // 투구
      g.beginPath(); g.moveTo(-36 * k, -28 * k); g.quadraticCurveTo(-36 * k, -78 * k, 0, -84 * k); g.quadraticCurveTo(36 * k, -78 * k, 36 * k, -28 * k); g.lineTo(44 * k, -18 * k); g.lineTo(-44 * k, -18 * k); g.closePath(); g.fill();
      g.fillStyle = col; g.beginPath(); g.moveTo(-4 * k, -84 * k); g.quadraticCurveTo(-14 * k, -118 * k, 10 * k, -128 * k); g.quadraticCurveTo(2 * k, -104 * k, 6 * k, -84 * k); g.fill(); // 투구 술
      g.strokeStyle = '#e8eef6'; g.lineWidth = 6 * k; g.beginPath(); g.moveTo(40 * k, 70 * k); g.lineTo(96 * k, -88 * k); g.stroke(); g.strokeStyle = '#8a6a30'; g.lineWidth = 9 * k; g.beginPath(); g.moveTo(36 * k, 82 * k); g.lineTo(44 * k, 58 * k); g.stroke(); }
    g.restore();
    g.lineWidth = r * .07; g.strokeStyle = '#ffd56a'; g.beginPath(); g.arc(0, 0, r * .97, 0, 7); g.stroke(); g.lineWidth = r * .015; g.strokeStyle = '#7a520e'; g.beginPath(); g.arc(0, 0, r * .9, 0, 7); g.stroke();
    g.fillStyle = col; g.strokeStyle = '#ffd56a'; g.lineWidth = r * .03; g.beginPath(); g.arc(0, r * .92, r * .2, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.font = `800 ${Math.round(r * .24)}px 'Nanum Myeongjo',serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((who || '?')[0], 0, r * .93);
    g.restore();
  }
  // 구름무늬: 백제 산수문전·금동대향로의 말린 구름. 소용돌이 머리 + 뒤로 흐르는 꼬리 (sd = 꼬리 방향)
  const CLOUDS = [[.36, -.26, .075], [.5, -.05, .06], [.4, .16, .07], [.62, .2, .05], [.66, -.22, .05]];
  function cloudCurl(g, x, y, s, col, sd = 1) {
    g.save(); g.translate(x, y); g.scale(sd, 1); g.lineCap = 'round'; g.lineJoin = 'round';
    const path = () => { g.beginPath(); for (let a = 0; a <= Math.PI * 2.6; a += .2) { const r = s * (.12 + a / (Math.PI * 2.6) * .88); g.lineTo(Math.cos(a + Math.PI) * r, Math.sin(a + Math.PI) * r * .8); }
      g.quadraticCurveTo(s * 1.4, s * .9, s * 2.6, s * .35); g.quadraticCurveTo(s * 3.3, s * .05, s * 3.9, s * .4); };
    path(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = s * .3; g.stroke(); g.strokeStyle = col; g.lineWidth = s * .2; g.stroke();
    path(); g.strokeStyle = 'rgba(255,248,225,.75)'; g.lineWidth = s * .06; g.stroke(); g.restore(); }
  // 2차: 큰 연출에서 장군 온몸 (나라 색 기운 뒤에 우뚝)
  function heroFull(g, r, img, col, t) { const h = r * 2.7, w = h * img.width / img.height;
    const rg = g.createRadialGradient(0, 0, r * .2, 0, 0, r * 1.5); rg.addColorStop(0, tone(col, .3)); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha *= .9; g.fillStyle = rg; g.beginPath(); g.arc(0, 0, r * 1.5, 0, 7); g.fill();
    g.drawImage(img, -w / 2, -h * .52, w, h); }
  function tone(c, k) { let n = parseInt((c || '#888').replace('#', '').replace(/^(.)(.)(.)$/, '$1$1$2$2$3$3'), 16); if (isNaN(n)) n = 0x888888; const f = v => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k)))); return `rgb(${f(n >> 16 & 255)},${f(n >> 8 & 255)},${f(n & 255)})`; }
  function playBig(sk, opt = {}) {
    return new Promise(res => {
      const name = sk.name, Bs = BIG[name], [c1, c2, c3, c4] = BIGPAL[name], side = sk.color || c1, chars = [...name];
      const B = { ...Bs }; chars.forEach((_, i) => B['char' + i] = Bs.char0 + i * Bs.gap); B.name = B['char' + (chars.length - 1)] + 120;
      const cv = document.createElement('canvas'); cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:86;pointer-events:none';
      const d = Math.min(1.5, devicePixelRatio || 1), W = innerWidth, H = innerHeight; cv.width = W * d; cv.height = H * d; document.body.appendChild(cv);
      const g = cv.getContext('2d'); g.scale(d, d); const cx = W / 2, cy = H / 2, S = Math.min(W, H), small = W < 600;
      const tx = opt.target ? opt.target[0] : cx, ty = opt.target ? opt.target[1] : cy + S * .08; // 맞을 적 자리(화면 좌표)
      const shakeEl = opt.shakeEl || document.getElementById('map');
      let img = null; if (opt.face) { img = new Image(); img.src = opt.face; } else if (window.HDGenerals && sk.f) img = HDGenerals.get(HDGenerals.styleOf(sk.f), side);
      document.body.classList.add('tacfx-cine');
      rnd = 11 + (sk.who || '').length * 97; const parts = []; for (let i = 0; i < (small ? 50 : 110); i++) parts.push({ x: R(), y: R(), v: .3 + R(), s: .5 + R() * 1.5, a: R() * 7 });
      const fired = {}; const beat = (k, t) => { if (!fired[k] && t >= B[k]) { fired[k] = 1; try { HDTacFX.onBeat && HDTacFX.onBeat(k, name, B[k], true); } catch (e) {} } };
      const T0 = performance.now(); let done = false;
      const finish = () => { if (done) return; done = true; skipFn = null; removeEventListener('pointerdown', onSkip, true); removeEventListener('keydown', onSkip, true); document.body.classList.remove('tacfx-cine'); if (shakeEl) shakeEl.style.transform = ''; cv.remove(); try { HDTacFX.onBeat && HDTacFX.onBeat('end', name, B.end, true); } catch (e) {} res(); };
      const skipNow = () => { try { HDTacFX.onBeat && HDTacFX.onBeat('skip', name, performance.now() - T0, true); } catch (e) {} finish(); };
      const onSkip = e => { if (performance.now() - T0 > 250) { e.stopPropagation?.(); e.preventDefault?.(); skipNow(); } };
      skipFn = skipNow; addEventListener('pointerdown', onSkip, true); addEventListener('keydown', onSkip, true);
      const frame = now => {
        if (done) return; const t = now - T0; for (const k of Object.keys(B)) if (k !== 'gap' && k !== 'end') beat(k, t);
        g.clearRect(0, 0, W, H);
        const inCine = t < B.back, outA = 1 - seg(t, B.end - 350, B.end);
        // 멈춤: 어둡게 + 위아래 검은 띠
        const dk = inCine ? Math.min(.78, seg(t, 0, B.hush) * .78) : .78 * (1 - seg(t, B.back, B.back + 300)) + .25 * seg(t, B.back, B.back + 300) * outA;
        g.fillStyle = `rgba(4,6,10,${dk})`; g.fillRect(0, 0, W, H);
        const lb = (inCine ? ease(seg(t, 0, B.hush)) : 1 - ease(seg(t, B.back, B.back + 350))) * H * .1; g.fillStyle = '#000'; g.fillRect(0, 0, W, lb); g.fillRect(0, H - lb, W, lb);
        if (inCine && t >= B.hero) {
          const hp = seg(t, B.hero, B.hero + 260), lv = 1 - seg(t, B.back - 350, B.back);
          // 뒤 배경: 양옆 구름무늬(백제 산수문전 구름) + 은은한 기운. 사방 빛살은 쓰지 않음(욱일기처럼 보임)
          g.save(); g.globalAlpha = lv; g.translate(cx, cy - S * .04);
          for (const [ux, uy, us] of CLOUDS) for (const sd of [-1, 1]) { g.globalAlpha = lv * .75 * ease(hp); cloudCurl(g, sd * (S * ux + S * .04 * ease(hp) + Math.sin(t / 900 + uy * 9) * S * .01), S * uy, S * us * (small ? .8 : 1), uy < 0 ? c1 : c2, sd); } /* 빛살 대신 구름무늬 */
          g.globalAlpha = lv * .35; g.save(); g.scale(1.5, .75); const rg = g.createRadialGradient(0, 0, S * .05, 0, 0, S * .55); rg.addColorStop(0, c2); rg.addColorStop(.35, c1); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.beginPath(); g.arc(0, 0, S * .55 * ease(hp), 0, 7); g.fill(); g.restore();
          if (name === '무쌍') for (let k = 0; k < 2; k++) { const p = seg(t, B.hero + 80 + k * 140, B.hero + 420 + k * 140); if (p <= 0) continue; g.globalAlpha = lv * (1 - p * .5); g.strokeStyle = c2; g.lineWidth = S * .018; g.lineCap = 'round'; g.beginPath(); g.ellipse(0, S * .05, S * .48, S * .14, k ? .35 : -.35, Math.PI * .9, Math.PI * .9 + Math.PI * 1.2 * ease(p)); g.stroke(); }
          g.restore();
          // 빛 알갱이
          g.save(); for (const q of parts) { const yy = ((q.y - (t / 4000) * q.v) % 1 + 1) % 1; g.globalAlpha = lv * .8; g.fillStyle = q.s > 1.3 ? c2 : c4; g.fillRect(q.x * W, yy * H, q.s * 2, q.s * 2); } g.restore();
          // 장수 얼굴 원: 크게 쾅
          const r = S * (small ? .26 : .22), sc = hp < 1 ? 1.7 - .7 * ease(hp) : 1 + .015 * Math.sin(t / 120); g.save(); g.globalAlpha = lv * Math.min(1, hp * 3); g.translate(cx, cy - S * .1); g.scale(sc, sc); (img && img.getContext ? heroFull(g, r, img, side, t) : heroDisc(g, 0, 0, r, side, sk.who, img)); g.restore();
          g.save(); g.globalAlpha = lv * ease(hp); g.textAlign = 'center'; g.font = `700 ${Math.round(S * .035)}px 'Nanum Myeongjo',serif`; g.fillStyle = '#fff'; g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = 4; g.strokeText(sk.who || '', cx, cy - S * .1 - r * 1.2); g.fillText(sk.who || '', cx, cy - S * .1 - r * 1.2); g.restore();
          // 이름 한 자씩
          const fz = Math.min(S * (chars.length > 2 ? .15 : .2), small ? 90 : 160, (W * .9) / chars.length), y = Math.min(H - H * .1 - fz * .55, cy - S * .1 + r * 1.2 + fz * .5), w = fz * .82, x0 = cx - (chars.length - 1) * w / 2;
          chars.forEach((ch, i) => { const p = seg(t, B['char' + i], B['char' + i] + 180); if (p <= 0) return; g.save(); g.globalAlpha = lv; g.translate(x0 + i * w, y); g.scale(1.6 - .6 * ease(p), 1.6 - .6 * ease(p)); g.font = `${fz}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.lineWidth = fz * .09; g.strokeStyle = c3; g.strokeText(ch, 0, 0); g.shadowColor = c1; g.shadowBlur = small ? 12 : 26; g.fillStyle = name === '무쌍' ? '#eaf6ff' : '#ffe9a0'; g.fillText(ch, 0, 0); g.restore(); });
          // 섬광 (한 번, 약하게)
          const fl = t >= B.name ? Math.max(0, 1 - (t - B.name) / 220) : 0; if (fl > 0) { g.fillStyle = `rgba(255,255,255,${.18 * fl})`; g.fillRect(0, 0, W, H); }
        }
        // 지도로 돌아와 적 자리에 두 번째 쾅
        if (t >= B.impact) { const ip = seg(t, B.impact, B.impact + 700); g.save(); g.globalAlpha = (1 - ip) * outA;
          const rr = S * (.06 + .32 * ease(ip)); g.strokeStyle = c2; g.lineWidth = S * .02 * (1 - ip) + 2; g.beginPath(); g.ellipse(tx, ty, rr * 1.4, rr * .5, 0, 0, 7); g.stroke();
          const rg = g.createRadialGradient(tx, ty, 0, tx, ty, rr); rg.addColorStop(0, c2); rg.addColorStop(.4, c1); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.beginPath(); g.ellipse(tx, ty, rr * 1.4, rr * .7, 0, 0, 7); g.fill();
          for (const q of parts.slice(0, 40)) { const a = q.a, dd = S * .08 + S * .35 * ease(ip) * q.v; g.fillStyle = q.s > 1.2 ? c2 : c4; g.fillRect(tx + Math.cos(a) * dd * 1.4, ty + Math.sin(a) * dd * .5, 3, 3); }
          g.restore(); }
        if (t >= B.back && t < B.impact) { const p = seg(t, B.back + 100, B.impact); g.save(); g.globalAlpha = .8; g.strokeStyle = c2; g.lineWidth = 3; g.lineCap = 'round'; const sx = cx, sy = cy - S * .1; g.beginPath(); g.moveTo(sx + (tx - sx) * Math.max(0, p - .25), sy + (ty - sy) * Math.max(0, p - .25)); g.lineTo(sx + (tx - sx) * p, sy + (ty - sy) * p); g.stroke(); g.restore(); }
        // 잃은 수 + 결과 한 줄
        const rs = ease(seg(t, B.result, B.result + 260)); if (rs > 0) { g.save(); g.globalAlpha = rs * outA; g.textAlign = 'center'; const fz = small ? 34 : 54, y = Math.min(H * .8, ty + S * .2) - 10 * rs;
          if (sk.dmg) { g.font = `900 ${fz}px 'Nanum Myeongjo',serif`; g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.85)'; g.strokeText(`적 −${fmt(sk.dmg)}`, tx, y); g.fillStyle = '#ff8a8a'; g.fillText(`적 −${fmt(sk.dmg)}`, tx, y); }
          const line = sk.line || `${sk.who}의 ${name}! ${sk.dmg ? `적 ${fmt(sk.dmg)}명을 쓰러뜨렸습니다` : sk.note || ''}`; g.font = `700 ${small ? 16 : 22}px 'Gowun Dodum',sans-serif`; g.lineWidth = 4; g.strokeText(line, cx, H - (small ? 120 : 130)); g.fillStyle = '#ffe9b0'; g.fillText(line, cx, H - (small ? 120 : 130));
          g.restore(); }
        if (shakeEl && !reduce()) { const sh = t >= B.impact ? Math.max(0, 1 - (t - B.impact) / 320) : t >= B.hero ? Math.max(0, 1 - (t - B.hero) / 200) * .6 : 0; const amp = 8 * sh; shakeEl.style.transform = amp > .2 ? `translate(${(R() - .5) * 2 * amp}px,${(R() - .5) * 2 * amp}px)` : ''; }
        if (t < B.end) requestAnimationFrame(frame); else finish();
      };
      requestAnimationFrame(frame);
    });
  }
  // 고르기: 무쌍·일기당천을 이 싸움(opt.battle)에서 처음 쓰면 큰 연출, 아니면 2초 효과. 빠른 진행은 늘 짧게
  function auto(sk, opt = {}) {
    const key = (opt.battle || 'once') + '|' + sk.f + '|' + sk.name;
    if (BIG[sk.name] && !opt.fast && !used.has(key)) { used.add(key); return playBig(sk, opt); }
    return play(sk, opt);
  }
  let chain = Promise.resolve();
  const HDTacFX = { play, playBig, BEATS, BIG, PAL, FAST, onBeat: null, queue(sk, opt) { chain = chain.then(() => auto(sk, opt)); return chain; }, skip() { if (skipFn) skipFn(); }, resetBattle() { used.clear(); } };
  window.HDTacFX = HDTacFX;
})();
