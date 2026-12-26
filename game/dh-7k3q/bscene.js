/* 동해천하 — 전투 결과창 위쪽 장면 (장소별 새 그림 견본)
   전역 HDBattleScene.draw(canvas, r, win, opt)
   - r  : 게임의 전투 보고(rep) 그대로 — a0·d0·a1·d1·log·aWin·captured·where·skills
   - win: 우리 쪽이 이겼는가 (결과 글자 「승리!/함락!/물러섬」만 정함)
   - opt: { ca, cd 나라 색 · na, nd 나라 이름 · ter 싸운 칸 지형 번호(T[q]) · narrow 좁은 물목
            kind 강제('sea'|'field'|'pass'|'siege') · t 0~1 이면 그 순간 한 장만 그림(사진용) · fast }
   장소 고르기: 기록에 「해상전/⚓」 또는 ter<2 → 바다, where(성 이름) → 성 공격,
                ter 4(산)·6(고원)·3(숲) → 산길, 나머지 → 들판.
   수: 군사는 √병력으로 늘고(최대 한쪽 70명), 배는 기록의 「배 N척」(최대 한쪽 14척, 넘으면 깃발에 숫자).
   이긴 쪽이 맞부딪친 선을 밀고 나가며, 진 쪽은 쓰러지고 끝에 등을 돌림.
   그림은 모두 직접 그린 것(다른 게임 그림·모델 쓰지 않음). */
(function () {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
  const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const shade = (hex, k) => { // k<0 어둡게, k>0 밝게
    const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = n >> 8 & 255, b = n & 255;
    const f = v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
    return `rgb(${f(r)},${f(g)},${f(b)})`;
  };

  function kindOf(r, opt) {
    if (opt.kind) return opt.kind;
    const log = (r.log || []).join(' ');
    if (/해상전|⚓/.test(log) || (opt.ter != null && opt.ter < 2)) return 'sea';
    if (r.where || r.cityId) return 'siege';
    if (opt.ter === 4 || opt.ter === 6 || opt.ter === 3 || /산길|좁은 길|협곡/.test(log)) return 'pass';
    return 'field';
  }
  function shipsFrom(r) {
    const m = (r.log || []).join(' ').match(/배\s*(\d+)척\s*대\s*(\d+)척/);
    if (m) return [+m[1], +m[2]];
    return [Math.max(1, Math.round(r.a0 / 150)), Math.max(1, Math.round(r.d0 / 150))];
  }
  const hasFire = r => (r.log || []).some(x => /화계|불화살|화공|화선/.test(x)) || (r.skills || []).some(s => /불화살|화계/.test(s.name || ''));

  /* ───────── 사람 하나 ───────── */
  function man(g, x, y, s, col, dir, swing, kind, dead) {
    g.save(); g.translate(x, y); g.scale(s * dir, s);
    if (dead) { // 쓰러진 사람
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(0, 1, 7, 1.6, 0, 0, 7); g.fill();
      g.fillStyle = shade(col, -.35); g.fillRect(-6, -2.2, 9, 3.4);
      g.fillStyle = '#2a2016'; g.beginPath(); g.arc(4.5, -.8, 2, 0, 7); g.fill();
      g.strokeStyle = '#8a7a66'; g.lineWidth = .9; g.beginPath(); g.moveTo(-8, 1.5); g.lineTo(6, -3.5); g.stroke();
      g.restore(); return;
    }
    const st = Math.sin(swing * 3) * 1.6;
    g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(0, 0, 4.2, 1.3, 0, 0, 7); g.fill();
    g.strokeStyle = '#2b241c'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(-.8, -5); g.lineTo(-1.5 - st * .6, 0); g.moveTo(.8, -5); g.lineTo(1.6 + st * .6, 0); g.stroke();
    if (kind === 'cav') { // 말
      g.fillStyle = '#5a4030'; g.beginPath(); g.ellipse(0, -5.5, 6, 2.6, 0, 0, 7); g.fill();
      g.fillRect(4, -9.5, 2.2, 5); g.beginPath(); g.ellipse(6.4, -9.8, 2.4, 1.3, -.5, 0, 7); g.fill();
      g.strokeStyle = '#3a281c'; g.lineWidth = 1.1; g.beginPath();
      g.moveTo(-4, -4); g.lineTo(-4.5 - st, 0); g.moveTo(-2, -4); g.lineTo(-1.5 + st, 0); g.moveTo(3, -4); g.lineTo(3.5 - st, 0); g.moveTo(4.5, -4); g.lineTo(5 + st, 0); g.stroke();
      g.translate(0, -6);
    }
    g.fillStyle = col; g.fillRect(-2.2, -10.5, 4.4, 6); // 몸(나라 색 갑옷)
    g.fillStyle = shade(col, -.4); g.fillRect(-2.2, -6, 4.4, 1);
    g.fillStyle = '#e6c49c'; g.beginPath(); g.arc(0, -12.4, 1.9, 0, 7); g.fill();
    g.fillStyle = '#2a2420'; g.beginPath(); g.arc(0, -13.1, 2.2, Math.PI, 0); g.fill(); g.fillRect(-.3, -16, .6, 1.6);
    const a = -.5 + Math.sin(swing) * .9;
    if (kind === 'bow') {
      g.strokeStyle = '#6b4a2a'; g.lineWidth = .9; g.beginPath(); g.arc(2.6, -9.5, 3.4, -1.2, 1.2); g.stroke();
    } else if (kind === 'sword') {
      g.strokeStyle = '#d8dde2'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(1.5, -8.5); g.lineTo(1.5 + 6 * Math.cos(a - .6), -8.5 + 6 * Math.sin(a - .6)); g.stroke();
      g.fillStyle = shade(col, -.25); g.beginPath(); g.ellipse(-2.4, -8, 1.3, 2.6, 0, 0, 7); g.fill();
    } else { // 창
      g.strokeStyle = '#7a5a3a'; g.lineWidth = .9; g.beginPath(); g.moveTo(-1, -6.5); g.lineTo(-1 + 12 * Math.cos(a), -6.5 + 12 * Math.sin(a)); g.stroke();
      g.fillStyle = '#e0e4e8'; g.beginPath(); g.arc(-1 + 12 * Math.cos(a), -6.5 + 12 * Math.sin(a), .9, 0, 7); g.fill();
    }
    g.restore();
  }
  function flag(g, x, y, h, col, dir, now, txt) {
    g.strokeStyle = '#3a2a1a'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h); g.stroke();
    const w = 13, fh = 17; g.fillStyle = col; g.beginPath(); g.moveTo(x, y - h);
    for (let k = 0; k <= 6; k++) g.lineTo(x + dir * w * k / 6, y - h + Math.sin(now / 160 + k) * 1.2);
    for (let k = 6; k >= 0; k--) g.lineTo(x + dir * w * k / 6, y - h + fh + Math.sin(now / 160 + k) * 1.2);
    g.closePath(); g.fill(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = .7; g.stroke();
    if (txt) { g.fillStyle = '#fff'; g.font = "700 10px 'Nanum Myeongjo',serif"; g.textAlign = 'center'; g.fillText(txt, x + dir * w / 2, y - h + 12); }
  }

  /* ───────── 배 하나 ───────── */
  function ship(g, x, y, s, col, dir, tang, roll, burn, sink, now, crew) {
    g.save(); g.translate(x, y + sink * 14 * s); g.rotate(roll + sink * .35 * dir); g.scale(s * dir, s);
    // 물그림자
    g.fillStyle = 'rgba(10,25,40,.35)'; g.beginPath(); g.ellipse(0, 2, 30, 3, 0, 0, 7); g.fill();
    // 노
    g.strokeStyle = '#4a3420'; g.lineWidth = 1;
    for (let k = 0; k < 6; k++) { const ox = -18 + k * 7, sw = Math.sin(now / 180 + k * .5) * 2; g.beginPath(); g.moveTo(ox, -2); g.lineTo(ox - 3 + sw, 5); g.stroke(); }
    // 몸통
    g.fillStyle = tang ? '#5b3b24' : '#6e4a2c';
    g.beginPath();
    if (tang) { g.moveTo(-28, -10); g.lineTo(24, -10); g.lineTo(30, -16); g.lineTo(26, -4); g.quadraticCurveTo(0, 3, -24, -2); g.lineTo(-30, -14); }
    else { g.moveTo(-26, -8); g.lineTo(22, -8); g.quadraticCurveTo(31, -10, 32, -15); g.quadraticCurveTo(28, -1, 0, 1); g.quadraticCurveTo(-20, 0, -26, -8); }
    g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,230,180,.18)'; g.fillRect(-24, -9, 46, 1.4);
    // 방패 줄(나라 색)
    g.fillStyle = col; for (let k = 0; k < 7; k++) { g.beginPath(); g.arc(-20 + k * 6.5, -9, 2.1, Math.PI, 0); g.fill(); }
    if (tang) { // 당나라 배: 높은 뒷집 + 대나무 살 돛
      g.fillStyle = '#4a2e1a'; g.fillRect(-28, -20, 12, 10); g.fillStyle = '#7a1f1a'; g.fillRect(-29, -22, 14, 2.5);
      g.strokeStyle = '#3a2614'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(2, -10); g.lineTo(2, -44); g.stroke();
      g.fillStyle = shade(col, -.15); g.beginPath(); g.moveTo(-10, -40); g.lineTo(14, -42); g.lineTo(15, -14); g.lineTo(-11, -13); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(40,20,10,.55)'; g.lineWidth = .8; for (let k = 1; k < 5; k++) { const yy = -42 + k * 5.6; g.beginPath(); g.moveTo(-10.5, yy + 1); g.lineTo(14.5, yy); g.stroke(); }
    } else { // 백제·신라·왜 배: 네모 돛 하나 + 뱃머리 높음
      g.strokeStyle = '#3a2614'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, -8); g.lineTo(0, -40); g.stroke();
      g.strokeStyle = '#3a2614'; g.lineWidth = 1; g.beginPath(); g.moveTo(-12, -38); g.lineTo(12, -38); g.stroke();
      const bl = Math.sin(now / 300) * 1.5;
      g.fillStyle = '#efe6d2'; g.beginPath(); g.moveTo(-11, -38); g.lineTo(11, -38); g.quadraticCurveTo(14 + bl, -25, 11, -13); g.lineTo(-11, -13); g.quadraticCurveTo(-8 + bl, -25, -11, -38); g.fill();
      g.fillStyle = col; g.fillRect(-11, -29, 22, 5);
    }
    // 사람(머리만 줄지어)
    for (let k = 0; k < crew; k++) { const ox = -18 + k * (36 / Math.max(1, crew - 1 || 1)); g.fillStyle = shade(col, -.3); g.fillRect(ox - 1.4, -13, 2.8, 3.5); g.fillStyle = '#2a2420'; g.beginPath(); g.arc(ox, -14, 1.5, 0, 7); g.fill(); }
    // 불
    if (burn > 0) for (let k = 0; k < 4; k++) {
      const fx = -16 + k * 10, fh = (8 + Math.sin(now / 80 + k * 2) * 4) * burn;
      g.fillStyle = `rgba(255,${120 + k * 20},30,.85)`; g.beginPath(); g.moveTo(fx - 4, -9); g.quadraticCurveTo(fx, -9 - fh * 1.8, fx + 4, -9); g.fill();
      g.fillStyle = 'rgba(255,230,120,.8)'; g.beginPath(); g.moveTo(fx - 2, -9); g.quadraticCurveTo(fx, -9 - fh, fx + 2, -9); g.fill();
    }
    g.restore();
  }

  /* ───────── 바탕(장소별) ───────── */
  function back(g, W, H, kind, fire, now, R) {
    const sky = g.createLinearGradient(0, 0, 0, H);
    if (kind === 'sea') {
      sky.addColorStop(0, fire ? '#3b2a2a' : '#5d7a96'); sky.addColorStop(.38, fire ? '#8a4a2e' : '#b9c7cf'); sky.addColorStop(.4, '#4b6f86'); sky.addColorStop(1, '#16324a');
      g.fillStyle = sky; g.fillRect(0, 0, W, H);
      // 먼 섬
      g.fillStyle = 'rgba(60,80,90,.55)'; g.beginPath(); g.moveTo(W * .62, H * .4); g.quadraticCurveTo(W * .72, H * .3, W * .8, H * .36); g.quadraticCurveTo(W * .86, H * .33, W * .95, H * .4); g.fill();
      g.beginPath(); g.moveTo(W * .05, H * .4); g.quadraticCurveTo(W * .12, H * .33, W * .22, H * .4); g.fill();
      return;
    }
    if (kind === 'pass') {
      sky.addColorStop(0, fire ? '#4a2a1a' : '#6f8aa3'); sky.addColorStop(.5, fire ? '#7a3a1a' : '#c9d3cf'); sky.addColorStop(1, '#c9d3cf');
      g.fillStyle = sky; g.fillRect(0, 0, W, H);
      for (const [c, y0, amp, seed] of [['#7c8c95', .36, .22, 3], ['#55665e', .48, .2, 7]]) { // 먼 산 두 겹
        const q = rng(seed); g.fillStyle = c; g.beginPath(); g.moveTo(0, H);
        for (let x = 0; x <= W + 20; x += 20) g.lineTo(x, H * (y0 - amp * Math.abs(Math.sin(x / 70 + seed)) * (.6 + q() * .4)));
        g.lineTo(W, H); g.fill();
      }
      // 골짜기 바닥(좁은 길)
      g.fillStyle = '#7d6b4c'; g.fillRect(0, H * .55, W, H * .45);
      g.fillStyle = '#8f7c58'; g.beginPath(); g.moveTo(0, H * .66); g.quadraticCurveTo(W * .5, H * .6, W, H * .66); g.lineTo(W, H * .9); g.quadraticCurveTo(W * .5, H * .95, 0, H * .9); g.fill();
      return;
    }
    sky.addColorStop(0, fire ? '#4a2a1a' : '#6b88a6'); sky.addColorStop(.42, fire ? '#8a4422' : '#d4d9c9'); sky.addColorStop(.43, '#7c8a52'); sky.addColorStop(1, '#4b5a2c');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(90,110,80,.6)'; g.beginPath(); g.moveTo(0, H * .43);
    for (let x = 0; x <= W; x += 30) g.lineTo(x, H * (.43 - .07 * Math.abs(Math.sin(x / 90 + 1))));
    g.lineTo(W, H * .43); g.fill();
    if (kind === 'field') { // 들판: 논두렁·풀포기
      g.strokeStyle = 'rgba(60,70,30,.35)'; g.lineWidth = 1;
      for (let k = 0; k < 4; k++) { const y = H * (.5 + k * .13); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y + 3); g.stroke(); }
      const q = rng(11); g.fillStyle = 'rgba(40,55,20,.5)';
      for (let k = 0; k < W / 6; k++) { const x = q() * W, y = H * (.46 + q() * .52); g.fillRect(x, y, 1, -2 - q() * 2); }
    }
  }
  function waves(g, W, H, now, front) {
    for (let k = 0; k < 7; k++) {
      const y = H * (.44 + k * .085) + (front ? 0 : 0), a = .1 + k * .035;
      if (front && k < 5) continue; if (!front && k >= 5) continue;
      g.strokeStyle = `rgba(220,235,245,${a})`; g.lineWidth = 1 + k * .2; g.beginPath();
      for (let x = -10; x <= W + 10; x += 6) g.lineTo(x, y + Math.sin(x / (18 + k * 4) + now / (400 - k * 30) + k) * (1.2 + k * .5));
      g.stroke();
    }
  }

  /* ───────── 본 그림 ───────── */
  function draw(cv, r, win, opt) {
    opt = opt || {};
    if (!cv) return;
    const tok = cv._hdbs = (cv._hdbs || 0) + 1; // 같은 캔버스에 다시 그리면 앞 움직임은 멈춤
    const W = cv.clientWidth || 320, H = opt.h || 150, d = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * d; cv.height = H * d;
    const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0);
    const ca = opt.ca || '#2f7bff', cd = opt.cd || '#888';
    const kind = kindOf(r, opt), fire = hasFire(r), aWon = !!(r.aWin || r.captured);
    const tangA = /당/.test(opt.na || ''), tangD = /당/.test(opt.nd || '');
    const lossA = clamp((r.a0 - r.a1) / Math.max(1, r.a0), .05, .9), lossD = clamp((r.d0 - r.d1) / Math.max(1, r.d0), .05, .95);
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const DUR = opt.fast ? 1600 : 2900, T0 = performance.now();
    const R = rng(((r.a0 | 0) * 31 + (r.d0 | 0)) || 7);

    // ── 무리 만들기
    const units = [];
    const mk = (side, n, rows) => {
      const cols = Math.ceil(n / rows);
      for (let i = 0; i < n; i++) {
        const row = i % rows, col = Math.floor(i / rows);
        const kindU = col === 0 ? 'sword' : col >= cols - 1 && cols > 2 ? 'bow' : (row === 0 || row === rows - 1) && col === 1 && n > 20 ? 'cav' : 'spear';
        units.push({ side, row, col, rows, kindU, u: R(), ph: R() * 6.28, jit: (R() - .5) * 3 });
      }
    };
    const nOf = t => clamp(Math.round(Math.sqrt(t) / 2.6), 5, 70);
    let shipsA = 0, shipsD = 0, sA = 0, sD = 0;
    if (kind === 'sea') {
      [sA, sD] = shipsFrom(r);
      shipsA = clamp(sA, 1, 14); shipsD = clamp(sD, 1, 14);
      const lane = (side, n) => { for (let i = 0; i < n; i++) units.push({ side, row: i % 3, col: Math.floor(i / 3), rows: 3, u: R(), ph: R() * 6.28, jit: (R() - .5) * 8 }); };
      lane('A', shipsA); lane('D', shipsD);
    } else if (kind === 'pass') { mk('A', Math.min(36, nOf(r.a0)), 3); mk('D', Math.min(36, nOf(r.d0)), 3); }
    else if (kind === 'siege') { mk('A', nOf(r.a0), 4); }
    else { mk('A', nOf(r.a0), 5); mk('D', nOf(r.d0), 5); }
    // 성 위 수비군
    const wallN = kind === 'siege' ? clamp(Math.round(Math.sqrt(r.d0) / 5), 4, 16) : 0;

    const sparks = [], arrows = [];
    const wallX = W * .7;
    const frame = (now, t) => {
      g.setTransform(d, 0, 0, d, 0, 0);
      back(g, W, H, kind, fire, now, R);
      const run = ease(t / .34), clash = t > .3, push = ease((t - .38) / .5), fall = clamp((t - .34) / .55, 0, 1);
      const winSide = aWon ? 'A' : 'D', dirW = aWon ? 1 : -1;
      // 맞부딪친 선: 처음 가운데 → 이긴 쪽이 밀고 나감
      const meet0 = kind === 'siege' ? wallX - 6 : W * .5;
      const meet = kind === 'siege' ? meet0 : meet0 + dirW * push * W * .14;

      if (kind === 'sea') {
        waves(g, W, H, now, false);
        const list = units.slice().sort((a, b) => a.row - b.row);
        for (const s of list) {
          const A = s.side === 'A', dir = A ? 1 : -1, sc = .5 + s.row * .14;
          const y = H * (.52 + s.row * .14) + Math.sin(now / 500 + s.ph) * 1.5;
          const gap = 50 * sc;
          const x1 = meet - dir * (22 * sc + s.col * gap + (s.row % 2) * gap * .4) + s.jit;
          const x0 = A ? -40 - s.col * gap : W + 40 + s.col * gap;
          let x = x0 + (x1 - x0) * run;
          const lost = A ? !aWon : aWon, loss = A ? lossA : lossD;
          const hit = s.u < loss * 1.1 && clash;
          const sink = hit && lost ? ease((t - .55 - s.u * .2) / .4) : 0;
          const burn = hit && (fire || lost) ? clamp((t - .42 - s.u * .25) * 3, 0, 1) * (lost ? 1 : .4) : 0;
          if (lost && t > .8 && !hit) x -= dir * (t - .8) * 60; // 진 쪽 남은 배는 물러남
          if (!reduce && clash) x += Math.sin(now / 200 + s.ph) * .8;
          g.globalAlpha = 1 - sink * .85;
          ship(g, x, y, sc, A ? ca : cd, dir, A ? tangA : tangD, Math.sin(now / 420 + s.ph) * .03, burn, sink, now, Math.max(2, Math.round(6 * (1 - (hit ? .5 : 0)))));
          g.globalAlpha = 1;
          if (burn > .2 && Math.random() < .3 && !reduce) sparks.push({ x: x + (Math.random() - .5) * 30 * sc, y: y - 14 * sc, vx: (Math.random() - .5) * .6, vy: -.6 - Math.random(), l: 1, smoke: true });
        }
        waves(g, W, H, now, true);
        if (clash && t < .9) { // 갈고리·불화살 쏘기 (이긴 쪽 화살이 더 많음)
          if (Math.random() < (fire ? .55 : .3)) arrows.push({ side: Math.random() < .7 ? winSide : (winSide === 'A' ? 'D' : 'A'), u: 0, k: Math.random(), y0: H * (.5 + Math.random() * .3), fire: fire || Math.random() < .3 });
        }
      } else {
        // 산길: 양옆 벼랑(앞쪽) / 성: 성벽
        const list = units.slice().sort((a, b) => a.row - b.row);
        const baseY = kind === 'pass' ? H * .68 : H * .5, dy = kind === 'pass' ? 10 : 14;
        for (const s of list) {
          const A = s.side === 'A', dir = A ? 1 : -1, sc = .82 + s.row * (kind === 'pass' ? .14 : .1);
          const y = baseY + s.row * dy + (kind === 'pass' ? 0 : 0);
          const sp = (kind === 'pass' ? 9 : 10) * sc;
          const x1 = meet - dir * (5 + s.col * sp + (s.row % 2) * sp * .5) + s.jit;
          const x0 = A ? -20 - s.col * sp * 1.4 : W + 20 + s.col * sp * 1.4;
          let x = x0 + (x1 - x0) * run;
          const lost = A ? !aWon : aWon, loss = A ? lossA : lossD;
          const dead = clash && s.u < loss * fall * (s.col < 3 ? 1.6 : .7);
          if (kind === 'siege' && A) { // 공격군: 성벽 앞에서 사다리
            if (aWon && t > .72 && !dead) x += (t - .72) * W * .5 * (1 - s.row * .1); // 문으로 밀려 들어감
            if (!aWon && t > .78 && !dead) x -= (t - .78) * 140;
          } else if (clash && !dead) {
            x += (A === aWon ? 0 : 0);
            if (lost && t > .8) x -= dir * (t - .8) * 120; // 진 쪽 끝에 등을 돌림
          }
          const flee = !dead && lost && t > .8 && kind !== 'siege';
          const swing = clash && !dead ? now / 90 + s.ph : (run < 1 ? now / 60 + s.ph : 0);
          if (x < -30 || x > W + 30) continue;
          man(g, x, y, sc, A ? ca : cd, flee ? -dir : dir, swing, s.kindU, dead);
        }
        if (kind === 'siege') drawWall(g, W, H, wallX, cd, ca, aWon, t, now, wallN, lossD, fall);
        if (kind === 'pass') { // 앞쪽 벼랑 두 개(좁은 길 느낌)
          g.fillStyle = '#3e3a33';
          g.beginPath(); g.moveTo(0, H); g.lineTo(0, H * .42); g.lineTo(W * .09, H * .5); g.lineTo(W * .14, H * .78); g.lineTo(W * .2, H); g.fill();
          g.beginPath(); g.moveTo(W, H); g.lineTo(W, H * .38); g.lineTo(W * .9, H * .46); g.lineTo(W * .85, H * .8); g.lineTo(W * .8, H); g.fill();
          g.fillStyle = '#2f5a33'; for (const [x, y] of [[W * .04, H * .44], [W * .95, H * .4], [W * .11, H * .55], [W * .88, H * .5]]) { g.beginPath(); g.moveTo(x, y - 12); g.lineTo(x - 5, y + 2); g.lineTo(x + 5, y + 2); g.fill(); }
          if (clash && t < .7) { // 이긴 쪽이 굴리는 돌
            for (let k = 0; k < 3; k++) { const u = clamp((t - .36 - k * .08) / .3, 0, 1); if (u <= 0 || u >= 1) continue;
              const sx = aWon ? W * .14 : W * .86, ex = meet + (aWon ? 30 : -30) - k * 8 * dirW;
              const x = sx + (ex - sx) * u, y = H * .5 + u * u * H * .25; g.fillStyle = '#6a6258'; g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill(); }
          }
        }
        // 부딪치는 곳 쇳소리 불꽃
        if (clash && t < .92 && !reduce && Math.random() < .55) for (let q = 0; q < 4; q++) sparks.push({ x: meet + (Math.random() - .5) * 20, y: baseY + Math.random() * dy * 4 - 10, vx: (Math.random() - .5) * 2.4, vy: -Math.random() * 2.4, l: 1 });
        if (clash && t < .85 && (fire || kind === 'siege') && Math.random() < (fire ? .5 : .25)) arrows.push({ side: kind === 'siege' ? (Math.random() < .5 ? 'A' : 'D') : winSide, u: 0, k: Math.random(), y0: baseY + Math.random() * 30, fire });
      }
      // 화살
      for (const a of arrows) {
        a.u += opt.fast ? .045 : .028; if (a.u > 1) continue;
        const A = a.side === 'A';
        const sx = kind === 'siege' && !A ? wallX + 10 + a.k * 40 : A ? W * (.08 + a.k * .2) : W * (.92 - a.k * .2);
        const ex = kind === 'siege' && A ? wallX + 4 + a.k * 30 : meet + (A ? 1 : -1) * (10 + a.k * 50);
        const sy = kind === 'siege' && !A ? H * .3 : a.y0, ey = kind === 'siege' && A ? H * .28 : a.y0 + 8;
        const x = sx + (ex - sx) * a.u, y = sy + (ey - sy) * a.u - Math.sin(a.u * Math.PI) * H * .35;
        const ang = Math.atan2((ey - sy) - Math.cos(a.u * Math.PI) * Math.PI * H * .35, ex - sx);
        g.strokeStyle = a.fire ? '#ffb347' : '#e8e0d0'; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - Math.cos(ang) * 7, y - Math.sin(ang) * 7); g.stroke();
        if (a.fire) { g.fillStyle = 'rgba(255,170,60,.85)'; g.beginPath(); g.arc(x, y, 1.8, 0, 7); g.fill(); }
      }
      for (let i = arrows.length - 1; i >= 0; i--) if (arrows[i].u > 1) arrows.splice(i, 1);
      // 불꽃·연기
      for (const s of sparks) {
        s.x += s.vx; s.y += s.vy; if (!s.smoke) s.vy += .14; s.l -= s.smoke ? .015 : .06;
        if (s.l <= 0) continue;
        if (s.smoke) { g.fillStyle = `rgba(60,55,55,${s.l * .35})`; g.beginPath(); g.arc(s.x, s.y, 3 + (1 - s.l) * 8, 0, 7); g.fill(); }
        else { g.fillStyle = `rgba(255,${200 + (s.l * 55 | 0)},120,${s.l})`; g.fillRect(s.x, s.y, 2, 2); }
      }
      for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].l <= 0) sparks.splice(i, 1);
      if (sparks.length > 220) sparks.splice(0, sparks.length - 220);
      // 양쪽 큰 깃발(나라 색, 숫자 = 배·병력)
      const fa = kind === 'sea' ? `${sA}척` : '', fd = kind === 'sea' ? `${sD}척` : '';
      const fxA = Math.max(14, meet - (kind === 'sea' ? 80 : 60) - (aWon ? 0 : push * 20)), fxD = kind === 'siege' ? null : Math.min(W - 14, meet + (kind === 'sea' ? 80 : 60) + (aWon ? push * 20 : 0));
      if (run > .2) {
        flag(g, fxA * (run) + (-20) * (1 - run), kind === 'sea' ? H * .5 : H * .52, 34, ca, 1, now, opt.na ? opt.na[0] : '');
        if (fxD != null) flag(g, fxD * run + (W + 20) * (1 - run), kind === 'sea' ? H * .5 : H * .52, 34, cd, -1, now, opt.nd ? opt.nd[0] : '');
        if (kind === 'sea' && t > .2) { g.font = "700 11px system-ui,sans-serif"; g.textAlign = 'left'; g.fillStyle = '#fff'; g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 3;
          g.strokeText(`⚓ ${fa}`, 6, 14); g.fillText(`⚓ ${fa}`, 6, 14); g.textAlign = 'right'; g.strokeText(`${fd} ⚓`, W - 6, 14); g.fillText(`${fd} ⚓`, W - 6, 14); }
      }
      // 결과 글자
      if (t > .82) {
        g.globalAlpha = Math.min(1, (t - .82) * 6); g.font = "800 26px 'Nanum Myeongjo',serif"; g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = '#000';
        const txt = win ? (r.captured ? '함락!' : '승리!') : '물러섬'; g.fillStyle = win ? '#ffd77a' : '#c8d0d8';
        g.strokeText(txt, W / 2, 34); g.fillText(txt, W / 2, 34); g.globalAlpha = 1;
      }
    };
    if (opt.t != null) { // 사진 한 장
      const steps = Math.max(1, Math.round(opt.t * DUR / 16.7)); // 화살·불꽃이 쌓이도록 앞 장면을 돌림
      for (let k = 0; k <= steps; k++) frame(T0 + k * 16.7, opt.t * k / Math.max(1, steps));
      return kind;
    }
    if (reduce) { frame(T0, .95); return kind; }
    const step = now => {
      if (!document.body.contains(cv) || cv._hdbs !== tok) return;
      const t = Math.min(1, (now - T0) / DUR); frame(now, t);
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    return kind;
  }

  /* 성벽(백제식 돌 성벽 + 문루). 수비군은 성가퀴 뒤, 함락이면 문이 부서지고 깃발이 바뀜 */
  function drawWall(g, W, H, X, cd, ca, aWon, t, now, n, lossD, fall) {
    const top = H * .3, bot = H * .82, w = W - X;
    g.fillStyle = '#8f8472'; g.fillRect(X, top, w, bot - top);
    g.strokeStyle = 'rgba(50,40,30,.35)'; g.lineWidth = .8;
    for (let y = top + 6; y < bot; y += 7) { g.beginPath(); g.moveTo(X, y); g.lineTo(W, y); g.stroke(); for (let x = X + ((y / 7 | 0) % 2) * 6; x < W; x += 12) { g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x, y); g.stroke(); } }
    g.fillStyle = '#6e6454'; for (let x = X; x < W; x += 9) g.fillRect(x, top - 6, 6, 6); // 성가퀴
    // 문과 문루
    const gx = X + Math.min(30, w * .25), gw = 24, broke = aWon && t > .7;
    g.fillStyle = '#1a120a'; g.beginPath(); g.moveTo(gx, bot); g.lineTo(gx, bot - 26); g.arc(gx + gw / 2, bot - 26, gw / 2, Math.PI, 0); g.lineTo(gx + gw, bot); g.fill();
    if (!broke) { g.fillStyle = '#5a3a1e'; g.fillRect(gx + 1, bot - 30, gw - 2, 30); g.strokeStyle = '#3a2412'; g.beginPath(); g.moveTo(gx + gw / 2, bot - 30); g.lineTo(gx + gw / 2, bot); g.stroke(); }
    else { const k = Math.min(1, (t - .7) * 6); g.fillStyle = '#5a3a1e'; g.save(); g.translate(gx + 1, bot); g.rotate(-1.1 * k); g.fillRect(0, -28, 10, 28); g.restore(); g.save(); g.translate(gx + gw - 1, bot); g.rotate(1.1 * k); g.fillRect(-10, -28, 10, 28); g.restore(); }
    // 문루(2층 기와)
    const lx = gx - 8, lw = gw + 16;
    g.fillStyle = '#7a2a1e'; g.fillRect(lx + 4, top - 22, lw - 8, 16);
    g.fillStyle = '#2b2a2e'; g.beginPath(); g.moveTo(lx - 4, top - 20); g.quadraticCurveTo(lx + lw / 2, top - 28, lx + lw + 4, top - 20); g.lineTo(lx + lw - 2, top - 30); g.lineTo(lx + 2, top - 30); g.fill();
    g.beginPath(); g.moveTo(lx, top - 32); g.quadraticCurveTo(lx + lw / 2, top - 40, lx + lw, top - 32); g.lineTo(lx + lw - 6, top - 40); g.lineTo(lx + 6, top - 40); g.fill();
    // 충차(성문 앞)
    if (t > .35 && t < .78) { const k = Math.sin(now / 120) * 3; g.fillStyle = '#4a3220'; g.fillRect(gx - 34 + k, bot - 14, 30, 9); g.fillStyle = '#6a4a2a'; g.fillRect(gx - 10 + k, bot - 12, 10, 5); g.fillStyle = '#2a1a10'; g.beginPath(); g.arc(gx - 30 + k, bot - 4, 3, 0, 7); g.arc(gx - 12 + k, bot - 4, 3, 0, 7); g.fill(); }
    // 사다리
    if (t > .38) for (let k = 0; k < 3; k++) { const lx2 = X + 52 + k * 26; if (lx2 > W - 6) break; const up = ease((t - .38 - k * .05) * 4);
      g.strokeStyle = '#6b4a2a'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(lx2 - 8, bot); g.lineTo(lx2 - 8 + 6 * up, bot - (bot - top + 4) * up); g.moveTo(lx2, bot); g.lineTo(lx2 + 6 * up, bot - (bot - top + 4) * up); g.stroke();
      if (t > .5 && t < .8) man(g, lx2 - 2 + 3 * up, bot - (bot - top) * (.4 + .25 * Math.sin(now / 300 + k)), .8, ca, 1, now / 80, 'sword', false); }
    // 성 위 수비군
    for (let i = 0; i < n; i++) { const x = X + 8 + i * Math.max(8, (w - 16) / n); if (x > W - 4) break;
      const dead = t > .4 && (i / n) < lossD * fall; if (dead) continue;
      if (aWon && t > .8 && i % 2) continue;
      man(g, x, top - 4, .72, cd, -1, now / 100 + i, i % 3 ? 'bow' : 'spear', false); }
    // 깃발: 함락이면 공격군 색
    const fc = aWon && t > .85 ? ca : cd; flag(g, lx + lw / 2, top - 38, 26, fc, -1, now, '');
  }

  window.HDBattleScene = { draw, kindOf };
})();
