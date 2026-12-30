/* 동해천하 — 전법 연출에 나오는 장군 그림 (따로 된 파일, 전역 HDGenerals)
   HDGenerals.get(style, col, opt) → 미리 그려 둔 캔버스(400×520). 같은 나라·색이면 다시 그리지 않음(처음 한 번 약 5~15ms).
   style: 'baekje' 'goguryeo' 'silla' 'tang' 'wa'  (660년 무렵 모습)
   HDGenerals.styleOf(factionId) → style. 모르는 나라는 지역으로 어림.
   고증(그림은 모두 직접 그린 상상도, 유물·기록의 특징만 따름):
   - 백제: 공주 공산성 출토 옻칠 비늘갑옷(645년 「정관 19년」 글씨) → 검은 옻칠 비늘 + 붉은 옻칠 끈, 고리자루 큰칼(환두대도)
   - 고구려: 안악 3호분·삼실총 벽화의 무사 → 쇠 비늘갑옷, 목가리개, 투구 위 새깃 장식, 긴 창(삭)
   - 신라: 경주 쪽샘 C10호 비늘갑옷, 세로판 투구(종장판주) → 쇠 비늘 + 금동 테두리, 볼가리개, 고리자루 큰칼
   - 당: 당 무덤의 천왕·무사 인형 → 명광개(가슴 둥근 거울판 둘), 짐승머리 어깨 가리개, 날개처럼 젖힌 귀가리개, 붉은 술, 긴 칼(맥도)
   - 왜: 군마현 출토 「갑옷 입은 무인」 하니와 → 뾰족 앞날 투구(충각부주), 층층 목가리개, 비늘갑옷(괘갑), 곧은 큰칼
   1592년 판(조선 두정갑·일본 전국시대 갑주·명)은 다음 차례. */
(() => {
  const W = 400, H = 520, CX = 200;
  const cache = new Map();
  const tone = (c, k) => { let n = parseInt((c || '#888').replace('#', '').replace(/^(.)(.)(.)$/, '$1$1$2$2$3$3'), 16); if (isNaN(n)) n = 0x888888;
    const f = v => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k)))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
  const lg = (g, x0, y0, x1, y1, stops) => { const q = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => q.addColorStop(o, c)); return q; };
  const rg = (g, x, y, r0, r1, stops) => { const q = g.createRadialGradient(x, y, r0, x, y, r1); stops.forEach(([o, c]) => q.addColorStop(o, c)); return q; };

  // 비늘(찰갑) 무늬: 작은 판을 줄지어 겹침. 판 색·끈 색·빛
  function lamellar(g, path, o) {
    const { plate, lace, hi, w = 13, h = 22, x0 = 0, x1 = W, y0 = 0, y1 = H, curve = 0 } = o;
    g.save(); path(); g.clip();
    for (let r = 0, y = y0; y < y1; r++, y += h * .72) {
      for (let x = x0 - (r % 2) * w / 2; x < x1; x += w) {
        const yy = y + curve * Math.pow((x - CX) / 150, 2) * 14;
        g.fillStyle = plate; g.beginPath(); g.roundRect(x + .8, yy, w - 1.6, h, [w * .45, w * .45, 2, 2]); g.fill();
        g.fillStyle = hi; g.fillRect(x + 2, yy + 2, 2, h * .6);
        g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + w - 3, yy + 3, 1.6, h - 5);
        g.fillStyle = lace; g.fillRect(x + w / 2 - 1.2, yy + h * .55, 2.4, 3); g.fillRect(x + w / 2 - 1.2, yy + h * .2, 2.4, 2.4);
      }
      g.fillStyle = lace; g.globalAlpha = .55; g.fillRect(x0, y + h * .72 - 2, x1 - x0, 2.2); g.globalAlpha = 1;
    }
    g.restore();
  }

  // 얼굴: 피부·눈·눈썹·코·입·수염. o.beard: 'full' 'mous' 'goatee' 'none', o.age, o.fierce
  function face(g, o) {
    const { skin = '#d8ac82', beard = 'mous', fierce = 1, hairCol = '#1a1512', yOff = 0 } = o;
    g.save(); g.translate(CX, 182 + yOff);
    g.fillStyle = tone(skin, -.25); g.beginPath(); g.ellipse(-47, 2, 8, 14, -.2, 0, 7); g.ellipse(47, 2, 8, 14, .2, 0, 7); g.fill(); // 귀
    g.fillStyle = rg(g, -14, -22, 8, 78, [[0, tone(skin, .18)], [.6, skin], [1, tone(skin, -.3)]]);
    g.beginPath(); g.moveTo(-44, -30); g.quadraticCurveTo(-48, 22, -30, 46); g.quadraticCurveTo(-14, 66, 0, 68); g.quadraticCurveTo(14, 66, 30, 46); g.quadraticCurveTo(48, 22, 44, -30); g.quadraticCurveTo(0, -48, -44, -30); g.fill();
    g.fillStyle = 'rgba(90,50,30,.22)'; g.beginPath(); g.moveTo(18, -20); g.quadraticCurveTo(40, 10, 26, 52); g.quadraticCurveTo(44, 20, 40, -24); g.fill(); // 한쪽 그늘
    // 눈썹
    g.strokeStyle = hairCol; g.lineCap = 'round'; g.lineWidth = 6;
    const by = -14, bt = 6 * fierce; g.beginPath(); g.moveTo(-34, by - 4); g.quadraticCurveTo(-22, by - 8, -8, by + bt * .6); g.moveTo(34, by - 4); g.quadraticCurveTo(22, by - 8, 8, by + bt * .6); g.stroke();
    // 눈
    for (const s of [-1, 1]) { const ex = 19 * s, ey = -2;
      g.fillStyle = '#f2ece2'; g.beginPath(); g.moveTo(ex - 11, ey); g.quadraticCurveTo(ex, ey - 7 + fierce * 2, ex + 11, ey); g.quadraticCurveTo(ex, ey + 5, ex - 11, ey); g.fill();
      g.fillStyle = '#2a1d14'; g.beginPath(); g.arc(ex + s * -1.5, ey - .5, 4.2, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(ex + s * -1.5 - 2, ey - 3, 1.6, 1.6);
      g.strokeStyle = '#1a1210'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(ex - 12, ey + .5); g.quadraticCurveTo(ex, ey - 8 + fierce * 2, ex + 12, ey + .5); g.stroke(); }
    // 코·볼
    g.strokeStyle = 'rgba(90,50,30,.55)'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-3, 2); g.quadraticCurveTo(-6, 18, -9, 24); g.quadraticCurveTo(0, 30, 9, 24); g.stroke();
    g.strokeStyle = 'rgba(90,50,30,.25)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-26, 24); g.quadraticCurveTo(-20, 34, -18, 44); g.moveTo(26, 24); g.quadraticCurveTo(20, 34, 18, 44); g.stroke();
    // 입 (외침)
    g.fillStyle = '#3a1612'; g.beginPath(); g.moveTo(-13, 40); g.quadraticCurveTo(0, 35 - fierce * 2, 13, 40); g.quadraticCurveTo(0, 50 + fierce * 3, -13, 40); g.fill();
    g.fillStyle = '#e8e0d0'; g.fillRect(-8, 39, 16, 2.4);
    // 수염
    g.fillStyle = hairCol;
    if (beard === 'mous' || beard === 'full' || beard === 'goatee') { g.beginPath(); g.moveTo(-3, 33); g.quadraticCurveTo(-18, 30, -26, 42); g.quadraticCurveTo(-14, 36, -2, 37); g.moveTo(3, 33); g.quadraticCurveTo(18, 30, 26, 42); g.quadraticCurveTo(14, 36, 2, 37); g.fill(); }
    if (beard === 'full') { g.beginPath(); g.moveTo(-30, 40); g.quadraticCurveTo(-28, 70, -8, 92); g.lineTo(0, 100); g.lineTo(8, 92); g.quadraticCurveTo(28, 70, 30, 40); g.quadraticCurveTo(20, 60, 0, 62); g.quadraticCurveTo(-20, 60, -30, 40); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 1.2; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * 6, 60); g.lineTo(i * 4, 92); g.stroke(); } }
    if (beard === 'goatee') { g.beginPath(); g.moveTo(-9, 54); g.quadraticCurveTo(0, 86, 9, 54); g.quadraticCurveTo(0, 60, -9, 54); g.fill(); }
    g.restore();
  }

  // 몸통 바탕 모양 (어깨~허리)
  const torso = g => { g.beginPath(); g.moveTo(CX - 108, H); g.quadraticCurveTo(CX - 92, 440, CX - 88, 404); g.quadraticCurveTo(CX - 112, 340, CX - 118, 300); g.quadraticCurveTo(CX - 104, 262, CX - 40, 250); g.lineTo(CX + 40, 250); g.quadraticCurveTo(CX + 104, 262, CX + 118, 300); g.quadraticCurveTo(CX + 112, 340, CX + 88, 404); g.quadraticCurveTo(CX + 92, 440, CX + 108, H); g.closePath(); }; // 어깨 비탈·허리 잘록

  // 무기들
  function ringSword(g, x, y, ang, len, gold) { // 고리자루 큰칼(환두대도)
    g.save(); g.translate(x, y); g.rotate(ang);
    g.fillStyle = lg(g, -5, 0, 5, 0, [[0, '#9aa4b0'], [.5, '#f4f8ff'], [1, '#6a7480']]); g.beginPath(); g.moveTo(-5, 0); g.lineTo(-5, -len); g.lineTo(0, -len - 14); g.lineTo(5, -len); g.lineTo(5, 0); g.fill();
    g.fillStyle = '#2a2018'; g.fillRect(-6, 0, 12, 44); g.strokeStyle = gold; g.lineWidth = 2; for (let k = 6; k < 44; k += 7) { g.beginPath(); g.moveTo(-6, k); g.lineTo(6, k + 3); g.stroke(); }
    g.lineWidth = 5; g.beginPath(); g.ellipse(0, 54, 10, 12, 0, 0, 7); g.stroke(); g.fillStyle = gold; g.fillRect(-9, -3, 18, 5);
    g.restore(); }
  function spear(g, x, y, ang, len, col) {
    g.save(); g.translate(x, y); g.rotate(ang);
    g.fillStyle = '#4a3420'; g.fillRect(-3.5, -len, 7, len + 140);
    g.fillStyle = lg(g, -9, 0, 9, 0, [[0, '#8a949e'], [.5, '#f0f4fa'], [1, '#5a646e']]); g.beginPath(); g.moveTo(0, -len - 70); g.lineTo(9, -len - 18); g.lineTo(4, -len); g.lineTo(-4, -len); g.lineTo(-9, -len - 18); g.fill();
    g.fillStyle = col; g.beginPath(); g.moveTo(-4, -len + 2); g.quadraticCurveTo(-26, -len + 30, -12, -len + 58); g.quadraticCurveTo(-6, -len + 30, 4, -len + 2); g.fill(); // 창 술
    g.restore(); }
  function glaive(g, x, y, ang, len) { // 당 긴 칼(맥도)
    g.save(); g.translate(x, y); g.rotate(ang);
    g.fillStyle = '#3a2a1a'; g.fillRect(-4, -20, 8, 170);
    g.fillStyle = lg(g, -10, 0, 12, 0, [[0, '#7a848e'], [.45, '#f6f9ff'], [1, '#626c76']]); g.beginPath(); g.moveTo(-7, -20); g.lineTo(-8, -len); g.quadraticCurveTo(0, -len - 30, 10, -len - 6); g.lineTo(8, -20); g.fill();
    g.fillStyle = '#c9a227'; g.fillRect(-12, -24, 24, 7); g.restore(); }

  const STY = {
    baekje: { skin: '#d9ad84', beard: 'mous', fierce: 1, plate: '#1c1a1e', lace: '#b8322a', hi: 'rgba(255,255,255,.18)', trim: '#c9a227', cloth: '#8a1f1a', helm: 'jong', helmCol: ['#2a2830', '#0e0d10'], weapon: 'ring' },
    goguryeo: { skin: '#d6a77c', beard: 'full', fierce: 1.2, plate: '#6c7480', lace: '#5a3a22', hi: 'rgba(255,255,255,.3)', trim: '#8a6a3a', cloth: '#a8262a', helm: 'gogu', helmCol: ['#8a929c', '#3a4048'], weapon: 'spear' },
    silla: { skin: '#dcb088', beard: 'goatee', fierce: .9, plate: '#585e66', lace: '#3a2a1c', hi: 'rgba(255,255,255,.28)', trim: '#d8b24a', cloth: '#6a4a1a', helm: 'jong', helmCol: ['#7a8088', '#2c3036'], weapon: 'ring' },
    tang: { skin: '#d8aa80', beard: 'full', fierce: 1.1, plate: '#7c6a4a', lace: '#4a2c14', hi: 'rgba(255,240,200,.3)', trim: '#d4a838', cloth: '#b0281e', helm: 'tang', helmCol: ['#a08848', '#4a3a18'], weapon: 'glaive' },
    wa: { skin: '#d4a67c', beard: 'mous', fierce: 1, plate: '#5c5a52', lace: '#2a3a5a', hi: 'rgba(255,255,255,.22)', trim: '#a08a5a', cloth: '#5a6a4a', helm: 'wa', helmCol: ['#6a6a66', '#262624'], weapon: 'straight' },
  };

  function helmet(g, s, col) {
    const [h1, h2] = s.helmCol; g.save();
    if (s.helm === 'jong') { // 세로판 투구 + 볼가리개(비늘) + 꼭대기 장식
      lamellar(g, () => { g.beginPath(); g.moveTo(CX - 62, 150); g.lineTo(CX - 60, 236); g.lineTo(CX - 40, 232); g.lineTo(CX - 44, 160); g.closePath(); g.moveTo(CX + 62, 150); g.lineTo(CX + 60, 236); g.lineTo(CX + 40, 232); g.lineTo(CX + 44, 160); g.closePath(); }, { plate: s.plate, lace: s.lace, hi: s.hi, w: 10, h: 16, x0: CX - 64, x1: CX + 64, y0: 148, y1: 240 });
      g.fillStyle = lg(g, CX - 60, 0, CX + 60, 0, [[0, h2], [.38, h1], [.5, tone(h1, .35)], [.62, h1], [1, h2]]);
      g.beginPath(); g.moveTo(CX - 62, 160); g.quadraticCurveTo(CX - 66, 84, CX, 72); g.quadraticCurveTo(CX + 66, 84, CX + 62, 160); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1.6; for (let i = -5; i <= 5; i++) { g.beginPath(); g.moveTo(CX + i * 11.5, 158); g.quadraticCurveTo(CX + i * 8, 100, CX + i * 2, 76); g.stroke(); }
      g.fillStyle = s.trim; g.fillRect(CX - 64, 150, 128, 11); g.fillStyle = 'rgba(0,0,0,.4)'; for (let i = -5; i <= 5; i++) { g.beginPath(); g.arc(CX + i * 11.5, 155.5, 2.2, 0, 7); g.fill(); }
      g.fillStyle = s.trim; g.beginPath(); g.ellipse(CX, 72, 14, 7, 0, 0, 7); g.fill(); g.fillRect(CX - 3, 44, 6, 28);
      g.fillStyle = col; g.beginPath(); g.moveTo(CX, 46); g.quadraticCurveTo(CX - 30, 10, CX + 6, -6); g.quadraticCurveTo(CX - 6, 20, CX + 8, 46); g.fill(); // 깃 술
    } else if (s.helm === 'gogu') { // 둥근 투구 + 새깃 둘 + 목·볼 가리개
      lamellar(g, () => { g.beginPath(); g.moveTo(CX - 66, 140); g.lineTo(CX - 70, 252); g.lineTo(CX - 36, 250); g.lineTo(CX - 46, 170); g.lineTo(CX + 46, 170); g.lineTo(CX + 36, 250); g.lineTo(CX + 70, 252); g.lineTo(CX + 66, 140); g.closePath(); }, { plate: s.plate, lace: s.lace, hi: s.hi, w: 10, h: 15, x0: CX - 72, x1: CX + 72, y0: 140, y1: 256 });
      g.fillStyle = lg(g, CX - 64, 0, CX + 64, 0, [[0, h2], [.4, h1], [.52, tone(h1, .4)], [.64, h1], [1, h2]]);
      g.beginPath(); g.moveTo(CX - 64, 152); g.quadraticCurveTo(CX - 62, 74, CX, 66); g.quadraticCurveTo(CX + 62, 74, CX + 64, 152); g.closePath(); g.fill();
      g.fillStyle = s.trim; g.fillRect(CX - 66, 146, 132, 9);
      for (const sx of [-1, 1]) { g.save(); g.translate(CX + sx * 16, 74); g.rotate(sx * .32); // 새깃
        g.fillStyle = lg(g, 0, 0, 0, -120, [[0, '#f2ead8'], [1, '#c8b898']]); g.beginPath(); g.moveTo(-6, 0); g.quadraticCurveTo(-16, -70, -2, -128); g.quadraticCurveTo(12, -70, 6, 0); g.fill();
        g.strokeStyle = 'rgba(80,60,40,.5)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(-2, -124); g.stroke(); for (let k = 10; k < 120; k += 8) { g.beginPath(); g.moveTo(-1, -k); g.lineTo(-9, -k + 6); g.moveTo(-1, -k); g.lineTo(7, -k + 6); g.stroke(); } g.restore(); }
      g.fillStyle = col; g.beginPath(); g.ellipse(CX, 68, 10, 6, 0, 0, 7); g.fill();
    } else if (s.helm === 'tang') { // 당 투구: 이마판 + 날개 귀가리개 + 높은 꼭지 붉은 술
      g.fillStyle = lg(g, CX - 60, 0, CX + 60, 0, [[0, h2], [.45, h1], [.52, '#fff0b8'], [.6, h1], [1, h2]]);
      g.beginPath(); g.moveTo(CX - 58, 156); g.quadraticCurveTo(CX - 60, 80, CX, 70); g.quadraticCurveTo(CX + 60, 80, CX + 58, 156); g.closePath(); g.fill();
      for (const sx of [-1, 1]) { g.fillStyle = lg(g, CX + sx * 50, 150, CX + sx * 110, 100, [[0, h1], [1, tone(h1, .25)]]); // 젖힌 귀가리개(날개)
        g.beginPath(); g.moveTo(CX + sx * 54, 158); g.quadraticCurveTo(CX + sx * 96, 150, CX + sx * 118, 96); g.quadraticCurveTo(CX + sx * 92, 126, CX + sx * 56, 128); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(60,40,10,.55)'; g.lineWidth = 2; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(CX + sx * (58 + k * 3), 150 - k * 6); g.quadraticCurveTo(CX + sx * (90 + k * 4), 140 - k * 10, CX + sx * (110 - k * 2), 104 + k * 6); g.stroke(); } }
      g.fillStyle = '#e8c860'; g.beginPath(); g.moveTo(CX - 60, 152); g.lineTo(CX, 136); g.lineTo(CX + 60, 152); g.lineTo(CX + 60, 162); g.lineTo(CX, 148); g.lineTo(CX - 60, 162); g.fill(); // 이마판
      g.fillStyle = '#e8c860'; g.fillRect(CX - 3, 30, 6, 42); g.beginPath(); g.arc(CX, 30, 7, 0, 7); g.fill();
      g.fillStyle = '#c8261c'; g.beginPath(); g.moveTo(CX - 4, 36); g.quadraticCurveTo(CX - 34, 44, CX - 26, 80); g.quadraticCurveTo(CX - 8, 58, CX + 4, 40); g.quadraticCurveTo(CX + 30, 50, CX + 24, 80); g.quadraticCurveTo(CX + 4, 54, CX - 4, 36); g.fill(); // 붉은 술
    } else if (s.helm === 'wa') { // 충각부주: 앞으로 뾰족한 날 + 가로 띠 + 층층 목가리개
      g.fillStyle = lg(g, CX - 62, 0, CX + 62, 0, [[0, h2], [.42, h1], [.5, tone(h1, .4)], [.58, h1], [1, h2]]);
      g.beginPath(); g.moveTo(CX - 62, 162); g.quadraticCurveTo(CX - 64, 92, CX - 10, 76); g.lineTo(CX, 52); g.lineTo(CX + 10, 76); g.quadraticCurveTo(CX + 64, 92, CX + 62, 162); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 3; g.beginPath(); g.moveTo(CX, 54); g.lineTo(CX, 160); g.stroke(); // 앞날 능선
      for (const y of [104, 132]) { g.fillStyle = s.trim; g.beginPath(); g.moveTo(CX - 62, y + 4); g.quadraticCurveTo(CX, y - 8, CX + 62, y + 4); g.lineTo(CX + 62, y + 12); g.quadraticCurveTo(CX, y, CX - 62, y + 12); g.fill();
        g.fillStyle = 'rgba(0,0,0,.45)'; for (let i = -4; i <= 4; i++) { g.beginPath(); g.arc(CX + i * 13, y + 5 - Math.cos(i / 4) * 5, 2, 0, 7); g.fill(); } }
      g.fillStyle = s.trim; g.fillRect(CX - 64, 154, 128, 10);
    }
    g.restore();
  }

  function draw(style, col, opt = {}) {
    const s = STY[style] || STY.baekje, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    // 뒤 무기 (몸 뒤로 지나가는 것)
    if (s.weapon === 'spear') spear(g, CX + 120, 470, -.18, 330, col);
    if (s.weapon === 'glaive') glaive(g, CX + 128, 470, -.22, 300);
    // 망토·전포
    g.fillStyle = lg(g, 0, 250, 0, H, [[0, tone(s.cloth, .1)], [1, tone(s.cloth, -.45)]]); g.beginPath(); g.moveTo(CX - 196, H); g.quadraticCurveTo(CX - 170, 330, CX - 96, 262); g.lineTo(CX + 96, 262); g.quadraticCurveTo(CX + 170, 330, CX + 196, H); g.fill();
    // 팔(소매+팔갑): 왼팔은 내려 허리 칼자루 쪽, 오른팔은 굽혀 무기를 쥠
    const arm = (pts, w) => { g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(...pts[0]); for (const q of pts.slice(1)) g.lineTo(...q); g.strokeStyle = tone(s.cloth, -.35); g.lineWidth = w + 8; g.stroke(); g.strokeStyle = s.cloth; g.lineWidth = w; g.stroke(); };
    arm([[CX - 122, 300], [CX - 150, 380], [CX - 132, 448]], 50); arm([[CX + 122, 300], [CX + 156, 372]], 50);
    // 몸 갑옷
    g.save(); torso(g); g.fillStyle = s.plate; g.fill(); g.restore();
    if (style === 'tang') { // 명광개: 비늘 바탕 + 가슴 거울판 둘 + 가운데 띠
      lamellar(g, () => torso(g), { plate: s.plate, lace: s.lace, hi: s.hi, w: 17, h: 22, y0: 250, curve: 1 });
      for (const sx of [-1, 1]) { const x = CX + sx * 48, y = 318; g.fillStyle = rg(g, x - 10, y - 12, 4, 44, [[0, '#fffbe8'], [.4, '#e8cc78'], [1, '#7a5a18']]); g.beginPath(); g.arc(x, y, 38, 0, 7); g.fill(); g.strokeStyle = '#5a4010'; g.lineWidth = 3; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 30, 3.6, 4.6); g.stroke(); }
      g.fillStyle = s.cloth; g.fillRect(CX - 8, 260, 16, 120); g.fillStyle = '#e8c860'; g.fillRect(CX - 120, 392, 240, 18); g.beginPath(); g.ellipse(CX, 401, 20, 14, 0, 0, 7); g.fill();
    } else {
      lamellar(g, () => torso(g), { plate: s.plate, lace: s.lace, hi: s.hi, w: style === 'wa' ? 20 : 17, h: style === 'wa' ? 30 : 27, y0: 250, curve: 1 });
      g.fillStyle = s.trim; g.fillRect(CX - 140, 398, 280, 14); // 허리띠
      if (style === 'silla' || style === 'baekje') { g.fillStyle = s.trim; for (let i = -5; i <= 5; i++) { g.beginPath(); g.roundRect(CX + i * 24 - 7, 412, 14, 26, 3); g.fill(); } } // 띠드리개(과대)
    }
    // 어깨 가리개
    for (const sx of [-1, 1]) {
      g.save(); g.translate(CX + sx * 118, 290);
      if (style === 'tang') { // 짐승머리 어깨
        g.fillStyle = rg(g, -sx * 8, -10, 4, 50, [[0, '#f8e098'], [.6, '#c49a38'], [1, '#5a4010']]); g.beginPath(); g.ellipse(0, 0, 46, 40, sx * .3, 0, 7); g.fill();
        g.fillStyle = '#3a2808'; g.beginPath(); g.arc(-12, -6, 5, 0, 7); g.arc(12, -6, 5, 0, 7); g.fill(); g.beginPath(); g.ellipse(0, 14, 16, 8, 0, 0, 7); g.fill(); g.fillStyle = '#fff4d0'; g.fillRect(-12, 10, 4, 6); g.fillRect(8, 10, 4, 6);
      } else if (style === 'wa') { for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? tone(s.plate, -.2) : s.plate; g.beginPath(); g.roundRect(-44, -30 + k * 18, 88, 20, 6); g.fill(); g.strokeStyle = s.lace; g.lineWidth = 2; g.stroke(); } }
      else { lamellar(g, () => { g.beginPath(); g.ellipse(0, 6, 50, 44, sx * .35, 0, 7); }, { plate: s.plate, lace: s.lace, hi: s.hi, w: 14, h: 21, x0: -60, x1: 60, y0: -40, y1: 60 }); g.strokeStyle = s.trim; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 6, 50, 44, sx * .35, Math.PI * 1.05, Math.PI * 1.95); g.stroke(); }
      g.restore(); }
    // 목가리개(깃)
    g.fillStyle = tone(s.cloth, -.2); g.beginPath(); g.moveTo(CX - 46, 262); g.quadraticCurveTo(CX, 286, CX + 46, 262); g.lineTo(CX + 40, 236); g.lineTo(CX - 40, 236); g.fill();
    g.fillStyle = s.trim; g.beginPath(); g.moveTo(CX - 48, 260); g.quadraticCurveTo(CX, 286, CX + 48, 260); g.lineTo(CX + 48, 268); g.quadraticCurveTo(CX, 294, CX - 48, 268); g.fill();
    // 얼굴·투구 (왜 투구의 층층 목가리개는 얼굴 뒤)
    if (s.helm === 'wa') for (let k = 0; k < 4; k++) { const y = 150 + k * 22, wd = 66 + k * 14;
      g.fillStyle = k % 2 ? tone(s.plate, -.15) : s.plate; g.beginPath(); g.moveTo(CX - wd, y + 24); g.quadraticCurveTo(CX, y + 30, CX + wd, y + 24); g.lineTo(CX + wd - 10, y); g.quadraticCurveTo(CX, y + 6, CX - wd + 10, y); g.fill();
      g.strokeStyle = s.lace; g.lineWidth = 2; g.stroke(); }
    face(g, { skin: s.skin, beard: s.beard, fierce: s.fierce });
    helmet(g, s, col);
    // 앞 무기 + 손
    if (s.weapon === 'ring') ringSword(g, CX + 118, 430, .12, 230, s.trim);
    if (s.weapon === 'straight') { ringSword(g, CX + 116, 432, .1, 250, '#b8a060'); }
    const fore = (x0, y0, x1, y1) => { g.lineCap = 'round'; g.strokeStyle = tone(s.plate, -.35); g.lineWidth = 46; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.strokeStyle = s.plate; g.lineWidth = 38; g.stroke(); g.strokeStyle = s.trim; g.lineWidth = 3; for (let k = .25; k < 1; k += .25) { const x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k; g.beginPath(); g.moveTo(x - 17, y - 4); g.lineTo(x + 17, y + 4); g.stroke(); } };
    fore(CX - 150, 380, CX - 132, 448); { const hy = s.weapon === 'spear' ? 420 : 435; fore(CX + 156, 372, CX + 124, hy); }
    const hand = (x, y) => { g.fillStyle = s.plate; g.beginPath(); g.ellipse(x, y + 22, 24, 20, 0, 0, 7); g.fill(); g.fillStyle = s.skin; g.beginPath(); g.ellipse(x, y, 19, 16, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(80,40,20,.5)'; g.lineWidth = 1.6; for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(x - 12, y + k * 6); g.lineTo(x + 12, y + k * 6); g.stroke(); } };
    hand(CX - 132, 462); // 왼손(허리 쪽)
    if (s.weapon === 'ring' || s.weapon === 'straight') hand(CX + 120, 440);
    if (s.weapon === 'spear') hand(CX + 112, 420);
    if (s.weapon === 'glaive') hand(CX + 118, 430);
    // 나라 색 띠(어깨 끈)
    g.strokeStyle = col; g.lineWidth = 10; g.globalAlpha = .9; g.beginPath(); g.moveTo(CX - 110, 268); g.quadraticCurveTo(CX - 20, 330, CX + 70, 400); g.stroke(); g.globalAlpha = 1;
    // 테두리 그늘(아래로 어둡게)
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = lg(g, 0, 380, 0, H, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.55)']]); g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
    return c;
  }

  const KOREAN = { baekje: 'baekje', goguryeo: 'goguryeo', silla: 'silla', gaya: 'silla', buyeo: 'goguryeo', joseon: 'baekje' };
  const JAPAN = new Set(['wa', 'toyotomi', 'tokugawa', 'uesugi', 'date', 'shimazu', 'emishi']);
  function styleOf(fid) { if (KOREAN[fid]) return KOREAN[fid]; if (JAPAN.has(fid)) return 'wa'; return 'tang'; }
  function get(style, col = '#888', opt = {}) { const k = style + '|' + col; if (!cache.has(k)) cache.set(k, draw(style, col, opt)); return cache.get(k); }
  window.HDGenerals = { get, styleOf, STYLES: Object.keys(STY), W, H };
})();
