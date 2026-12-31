// 동해천하 — 엔진
{
const $ = id => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const bat = w => { const c = String(w).charCodeAt(String(w).length - 1); return c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 : 0; };
const eul = w => w + (bat(w) ? '을' : '를'), iga = w => w + (bat(w) ? '이' : '가'), eun = w => w + (bat(w) ? '은' : '는'), gwa = w => w + (bat(w) ? '과' : '와'), ro = w => w + (bat(w) && bat(w) !== 8 ? '으로' : '로');
const fmt = n => (n >= 10000 ? Math.round(n / 100) * 100 : Math.round(n)).toLocaleString(); // 글은 22,500처럼 (녹화: 「2.25만」 이상하다)
const fmtS = n => n >= 10000 ? (n / 10000).toFixed(n >= 100000 ? 0 : 1) + '만' : Math.round(n).toLocaleString(); // 지도 이름표처럼 좁은 곳만
// 소리로 읽을 때 숫자를 우리말로: 22,500 → 이만 이천오백, 99% → 구십구 퍼센트
function koNum(n) { n = Math.round(n); if (n === 0) return '영'; if (n === 10000) return '일만'; const D = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'], U = ['', '십', '백', '천'];
  const four = x => { let o = ''; for (let i = 3; i >= 0; i--) { const d = Math.floor(x / 10 ** i) % 10; if (d) o += (d === 1 && i > 0 ? '' : D[d]) + U[i]; } return o; };
  let o = '', big = ['', '만', '억', '조'], k = 0; while (n > 0) { const c = n % 10000; if (c) o = (c === 1 && k === 1 ? '' : four(c)) + big[k] + (o ? ' ' + o : ''); n = Math.floor(n / 10000); k++; } return o; }
function koNat(n, cnt) { // 세는 말 앞 작은 수는 우리말: 네 번, 다섯 달, 스무 살
  const one = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'], ten = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔'];
  if (n < 1 || n > 99) return koNum(n); const t = Math.floor(n / 10), o = n % 10; return (t === 2 && !o ? '스무' : ten[t]) + one[o]; }
function koSpeak(t) { return String(t).replace(/백가제해/g, '백까, 제해')
  .replace(/(\d+)월/g, (m, a) => (+a === 6 ? '유' : +a === 10 ? '시' : koNum(+a)) + '월')
  .replace(/(\d+)\s*(달|칸|부대|곳|살|척|무리|사람|가지|차례|개(?!월)|채|마리)/g, (m, a, c) => koNat(+a) + ' ' + c)
  .replace(/(\d+)\s*번(?=\s*(싸|이기|이겼|졌|패하|째|만에|더|꺾|넘|물리|막|쳐|나|안에))/g, (m, a) => koNat(+a) + ' 번')
  .replace(/(\d+(?:\.\d+)?)\s*만/g, (m, a) => koNum(parseFloat(a) * 10000))
  .replace(/(\d+)\.(\d+)/g, (m, a, b) => koNum(+a) + ' 점 ' + [...b].map(d => koNum(+d)).join(''))
  .replace(/\d{1,3}(?:,\d{3})+|\d+/g, m => koNum(+m.replace(/,/g, '')))
  .replace(/%/g, ' 퍼센트'); }

/* ───────── 지도 ───────── */
/* 지도 넓히기 (1228t, 총사령관 「삼국지 지도 정도 + 몽골·러시아 땅 + 섬은 다」): 칸 크기는 그대로, 옛 지도(72×52, 동경 100~146·북위 20~45)를
   서쪽 16칸·북쪽 18칸·남쪽 4칸 늘림. 옛 칸 (r,c) = 새 칸 (r+18, c+16) — 줄 홀짝이 같아 옛 저장을 그대로 옮길 수 있다 (migrateGrid). */
const DX = 46 / 71.5, DY = 25 / 51, OLDG = { cols: 72, dr: 18, dc: 16 };
/* ── 새 지도 (proto-map, 12/28 총사령관 「지형도 다시, 중국은 삼국지 11~14 지형 비율로」) ──
   위경도를 칸으로 옮길 때 고르게 늘인다: 중원·한반도(동경 103~131, 북위 22~42)는 1.4배, 일본 1.2배,
   서역·초원·남방은 줄임. 늘이는 배율은 가로·세로 같아서 중원·한반도 모양은 그대로 커진다(한반도 안 줄임).
   서울→낙양 행군은 약 1.45배(게임 스레드 조건 1.5배). 칸 계산은 아래 WX·WY 두 표 하나로 끝난다. */
const MAPV = { core: 1.4, jp: 1.2, west: .55, north: .7, south: .7 };
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const SCX = lon => MAPV.west + (MAPV.core - MAPV.west) * sstep(99, 103, lon) - (MAPV.core - MAPV.jp) * sstep(130.6, 132.6, lon);
const SCY = lat => MAPV.south + (MAPV.core - MAPV.south) * sstep(19.5, 22.5, lat) - (MAPV.core - MAPV.north) * sstep(42, 45, lat);
function mkWarp(a, b, sc) { const st = .01, n = Math.round((b - a) / st), F = new Float64Array(n + 1);
  for (let k = 1; k <= n; k++) F[k] = F[k - 1] + sc(a + (k - .5) * st) * st;
  return { f: v => { const t = (v - a) / st, k = Math.max(0, Math.min(n - 1, Math.floor(t))); return F[k] + (F[k + 1] - F[k]) * (t - k); },
    inv: w => { let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (F[m] <= w) lo = m; else hi = m; } return a + (lo + (w - F[lo]) / ((F[hi] - F[lo]) || 1)) * st; } }; }
const WX = mkWarp(70, 170, SCX), WY = mkWarp(0, 70, SCY);
const LON0 = 89.5, LAT0 = 54.2, GX0 = WX.f(LON0), GY0 = WY.f(LAT0);
const COLS = Math.ceil((WX.f(146.8) - GX0) / DX), ROWS = Math.ceil((GY0 - WY.f(17.3)) / DY) + 1;
const LON1 = 146.8, LAT1 = 17.3;
const GRID_V = 3;
const N = COLS * ROWS, R = 12, HW = Math.sqrt(3) * R, PAD = 4;
const WW = HW * (COLS + 0.5) + PAD * 2, WH = R * 1.5 * (ROWS - 1) + R * 2 + PAD * 2;
const cx = i => { const r = (i / COLS) | 0, c = i % COLS; return HW * (c + 0.5 * (r & 1)) + HW / 2 + PAD; };
const cy = i => ((i / COLS) | 0) * 1.5 * R + R + PAD;
const LONA = new Float32Array(N), LATA = new Float32Array(N);
for (let i = 0; i < N; i++) { const r = (i / COLS) | 0, c = i % COLS; LONA[i] = WX.inv(GX0 + (c + 0.5 * (r & 1)) * DX); LATA[i] = WY.inv(GY0 - r * DY); }
const lonOf = i => LONA[i];
const latOf = i => LATA[i];
const DXL = lon => DX / SCX(lon), DYL = lat => DY / SCY(lat); /* 그 자리 한 칸이 실제 몇 도인가 */
const lx = lon => HW * ((WX.f(lon) - GX0) / DX) + HW / 2 + PAD;
const ly = lat => ((GY0 - WY.f(lat)) / DY) * 1.5 * R + R + PAD;
function hexAt(lon, lat) {
  let r = Math.round((GY0 - WY.f(lat)) / DY); r = Math.max(0, Math.min(ROWS - 1, r));
  let c = Math.round((WX.f(lon) - GX0) / DX - 0.5 * (r & 1)); c = Math.max(0, Math.min(COLS - 1, c));
  return r * COLS + c;
}
/* 옛 칸(88×74, 판 v2) → 새 칸: 옛 칸 가운데 위경도를 새 칸으로 */
const OLDG2 = { cols: 88, rows: 74, lon0: 100 - 16 * DX, lat0: 45 + 18 * DY };
const oldHex2New = i => { if (i == null || i < 0) return i; const r = (i / OLDG2.cols) | 0, c = i % OLDG2.cols; return hexAt(OLDG2.lon0 + (c + 0.5 * (r & 1)) * DX, OLDG2.lat0 - r * DY); };
function hexAtXY(x, y) {
  // 가장 가까운 칸 (근처 칸 중 거리 최소)
  let r = Math.round((y - R - PAD) / (1.5 * R)); r = Math.max(0, Math.min(ROWS - 1, r));
  let best = -1, bd = 1e9;
  for (let rr = r - 1; rr <= r + 1; rr++) {
    if (rr < 0 || rr >= ROWS) continue;
    let c = Math.round((x - HW / 2 - PAD) / HW - 0.5 * (rr & 1));
    for (let cc = c - 1; cc <= c + 1; cc++) {
      if (cc < 0 || cc >= COLS) continue;
      const i = rr * COLS + cc, d = (cx(i) - x) ** 2 + (cy(i) - y) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
  }
  return best;
}
const NB_E = [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]], NB_O = [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]];
const NBS = [];
for (let i = 0; i < N; i++) {
  const r = (i / COLS) | 0, c = i % COLS, arr = [];
  for (const [dc, dr] of (r & 1 ? NB_O : NB_E)) { const nc = c + dc, nr = r + dr; if (nc >= 0 && nc < COLS && nr >= 0 && nr < ROWS) arr.push(nr * COLS + nc); }
  NBS.push(arr);
}
function cube(i) { const r = (i / COLS) | 0, c = i % COLS, x = c - (r - (r & 1)) / 2; return [x, r, -x - r]; }
function hdist(a, b) { const p = cube(a), q = cube(b); return Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1]), Math.abs(p[2] - q[2])); }

// 땅 다각형 (경도, 위도)
const LAND = [
  [[100, 21], [106, 21.5], [108, 21.6], [109.7, 21.4], [110.2, 20.3], [110.6, 21.2], [113, 22.2], [114.3, 22.4], [117, 23.5], [118.6, 24.6], [119.5, 25.5], [120, 27], [121.5, 28.5], [122, 30], [121, 30.7], [121.9, 31.7], [120.6, 33.3], [119.2, 34.8], [120.5, 36.2], [122.6, 37.2], [121.5, 37.6], [120.3, 37.6], [119, 37.2], [118.5, 38], [117.7, 38.8], [118.5, 39.2], [119.4, 39.6], [120.6, 40.5], [121.6, 40.9], [122.3, 40.4], [121.2, 39.0], [121.8, 38.8], [122.6, 39.4], [123.6, 39.8], [124.4, 39.9], [125.2, 39.5], [125.4, 38.7], [124.8, 38.1], [125.6, 37.8], [126.3, 37.75], [126.6, 37.0], [126.3, 36.4], [126.5, 35.6], [126.3, 34.7], [126.9, 34.4], [127.6, 34.6], [128.5, 34.85], [129.25, 35.15], [129.5, 36.0], [129.45, 37.0], [128.9, 37.8], [128.3, 38.6], [127.6, 39.3], [127.9, 39.9], [128.9, 40.6], [129.8, 41.2], [129.9, 42.3], [130.7, 42.4], [131.6, 43.0], [133, 43.3], [133.5, 45.2], [100, 45.2]],
  [[120.1, 23.0], [120.7, 22.0], [121.4, 23.0], [121.7, 24.6], [121.6, 25.3], [121.0, 25.1], [120.3, 24.0]],
  [[129.6, 33.2], [130.2, 33.95], [131.0, 34.0], [131.9, 33.6], [131.8, 32.3], [131.3, 31.4], [130.6, 31.0], [130.15, 31.4], [130.2, 32.3], [129.8, 32.8]],
  [[132.4, 33.1], [132.9, 34.1], [134.2, 34.3], [134.7, 33.85], [134.1, 33.3], [133.4, 33.35], [132.9, 32.75]],
  [[130.85, 34.0], [131.5, 34.7], [132.5, 35.45], [134.0, 35.65], [135.6, 35.75], [136.0, 36.2], [136.9, 37.2], [138.4, 37.8], [139.5, 38.6], [139.9, 39.8], [140.0, 41.3], [141.4, 41.45], [141.9, 40.1], [141.5, 38.3], [141.0, 37.2], [140.8, 35.8], [140.0, 35.0], [139.2, 35.25], [138.8, 34.65], [137.3, 34.6], [136.8, 34.3], [136.0, 33.5], [135.2, 33.9], [135.3, 34.6], [134.2, 34.7], [133.0, 34.4], [132.0, 33.95]],
  [[140.0, 41.6], [140.4, 42.6], [141.3, 43.3], [141.8, 45.3], [143.0, 44.6], [144.5, 44.0], [145.5, 43.3], [143.3, 42.0], [141.6, 42.5], [141.0, 41.75]],
];
/* 넓힌 땅 (1228t): 북쪽(몽골 초원·바이칼·아무르·연해주)·서쪽(하서·돈황·토번 고원)·남쪽(교주·운남·버마 북부), 하이난, 사할린 */
LAND.push(
  [[89.0, 21.8], [89.0, 55.5], [136.0, 55.5], [136.8, 54.2], [138.0, 53.9], [139.5, 53.6], [140.6, 53.3], [141.3, 52.3], [140.8, 51.4], [140.5, 50.2], [140.2, 48.7], [139.0, 47.3], [137.5, 46.0], [136.2, 44.8], [135.0, 43.7], [133.2, 42.8], [132.3, 43.2], [131.5, 42.6], [130.7, 42.4], [129.5, 44.0], [125, 44.0], [110, 44.0], [100.5, 44.0], [100.5, 21.5], [100.5, 17.5], [94.4, 17.5], [94.2, 18.6], [93.6, 19.6], [92.9, 20.2], [92.2, 21.2], [91.8, 22.2], [90.5, 22.0]],
  [[100.4, 21.6], [100.4, 17.5], [106.7, 17.5], [106.3, 18.3], [105.7, 19.0], [105.9, 19.8], [106.5, 20.5], [106.8, 21.0], [107.5, 21.5], [106, 21.6]],
  [[108.6, 19.2], [109.2, 20.0], [110.5, 20.15], [111.05, 19.6], [110.5, 18.7], [109.6, 18.15], [108.7, 18.5]],
  [[141.9, 46.0], [142.0, 47.5], [142.1, 49.2], [142.2, 51.0], [142.6, 53.5], [142.8, 54.5], [143.4, 54.5], [143.2, 52.5], [143.3, 51.0], [144.3, 49.0], [143.2, 49.3], [142.6, 47.8], [143.4, 46.8], [142.5, 46.6], [142.0, 45.9]]
);
/* 호수: 바이칼 (배가 다님) */
const WATER = [[[103.7, 51.45], [104.9, 51.5], [106.3, 52.2], [107.6, 52.9], [108.5, 53.9], [109.3, 53.9], [108.2, 52.6], [106.6, 51.75], [105.0, 51.3], [104.0, 51.25]]];
/* 작은 섬: 칸보다 작아 땅으로 잡히지 않으므로 칸을 직접 땅으로 (이름은 지도 글씨 ISLE_NAMES) */
const ISLES = [[129.72, 33.78, '이키'], [131.87, 37.24, '독도'], [127.9, 26.45, '오키나와'], [124.2, 24.4, '사키시마'], [128.62, 34.86, '거제도'], [126.26, 34.45, '진도'], [126.45, 37.7, '강화도'], [125.7, 37.95, '교동'], [128.3, 28.3, '아마미'], [130.6, 30.4, '다네가시마'], [133.2, 36.2, '오키'], [138.4, 38.05, '사도']];
const MOUNT = [
  [[[88.5, 49.5], [91, 48], [94, 46.5], [97, 45]], .6], [[[89, 52.5], [95, 52.8], [100, 52], [103, 51.4]], .6], [[[97, 47.8], [100, 47.2], [102.5, 46.8]], .5], [[[107, 48.5], [109.5, 49.2]], .4],
  [[[120, 53], [121.5, 50.5], [121, 47.5], [119.5, 44.6]], .45], [[[127, 49.5], [129, 48.5], [130, 47.5]], .35], [[[133.5, 44], [136, 46.5], [138.5, 49]], .45], [[[96, 39], [99, 38.5], [102, 37.5]], .5],
  [[[89, 43.3], [92, 43.2], [94.5, 43]], .45], [[[109, 51.5], [114, 52.5], [118, 53.5]], .4], [[[96.5, 28], [98.5, 25], [99, 22.5]], .45], [[[103.5, 22.5], [105, 20.5]], .35],
  [[[103.5, 34.2], [106, 34.0], [108, 33.8], [110.5, 33.8], [112, 33.6]], .6], [[[106, 32.3], [108, 31.9], [110, 31.6]], .5],
  [[[112.8, 35.2], [113.5, 36.5], [114, 38], [114.6, 39.6], [115.5, 40.3]], .45], [[[111, 36], [111.4, 37.6], [111.8, 39]], .4],
  [[[116.5, 26], [117.5, 27.2], [118.5, 28.3]], .5], [[[110, 25.6], [112, 25.3], [114, 25.1], [116, 24.9]], .5], [[[110, 26.5], [110.6, 28], [111, 29.5]], .4],
  [[[114, 31.2], [115.5, 31.0], [116.3, 31.2]], .35], [[[116.8, 36.1], [117.8, 36.3]], .3], [[[115.5, 40.4], [117.5, 40.5], [119.2, 40.3]], .4],
  [[[126.5, 40.6], [127.8, 41.5], [128.8, 42.2]], .55], [[[127.6, 40.5], [127.8, 39.4], [128.3, 38.4], [128.7, 37.4], [128.5, 36.6], [128.0, 35.8]], .42], [[[127.9, 36.6], [127.7, 35.9], [127.5, 35.35]], .3],
  [[[137.3, 35.3], [137.7, 36.3], [138.0, 37.0]], .5], [[[135.6, 34.0], [136.1, 34.2]], .3], [[[131.5, 34.6], [133.5, 35.1], [134.5, 35.2]], .3], [[[140.7, 37.5], [140.8, 39], [140.9, 40.4]], .3], [[[132.8, 33.6], [134, 33.8]], .3], [[[130.9, 32.5], [131.2, 33.3]], .3],
];
/* 새 지도 산줄기 더함 (실제 지형): 용문산(촉 서쪽 벽)·대루산·무릉·복우산·무산(삼협)·육반산·기련 동쪽·천산 끝·장백 */
MOUNT.push(
  [[[103.3, 30.6], [103.8, 31.6], [104.6, 32.6], [105.3, 33.0]], .4], [[[105.8, 28.2], [107.0, 28.5], [108.2, 28.9]], .32],
  [[[108.6, 28.4], [109.6, 29.2], [110.4, 29.7]], .3], [[[111.0, 33.7], [112.0, 33.55], [113.0, 33.6]], .3],
  [[[109.4, 31.3], [110.1, 31.1], [110.9, 30.95]], .32], [[[106.2, 35.3], [106.3, 36.3], [106.0, 37.0]], .3],
  [[[105.0, 32.3], [106.0, 32.6], [107.5, 32.5], [109.0, 32.2]], .35], [[[118.0, 29.6], [118.8, 30.2]], .28]
);
const RIVERS = [
  [[101.5, 28.2], [104.6, 28.8], [106.5, 29.6], [108.4, 30.8], [110.5, 31], [111.3, 30.6], [112.2, 30.2], [113, 29.5], [114.3, 30.6], [115.9, 29.7], [117, 30.5], [118.4, 31.5], [118.8, 32.1], [119.9, 32.3], [121.3, 31.7]],
  [[101.8, 36], [103.8, 36.1], [105.5, 37.5], [106.5, 39.5], [107.5, 40.8], [109.5, 40.6], [111, 40.2], [111.3, 38], [110.5, 35.6], [111.5, 34.7], [112.5, 34.8], [114.5, 34.9], [116, 35.9], [117, 36.7], [118.6, 37.7]],
  [[113.5, 32.5], [115, 32.4], [116.5, 32.6], [118.5, 33.2], [119.6, 33.8]], [[106.5, 33.1], [109, 32.7], [111, 32.5], [112.2, 31.9], [113.5, 30.8], [114.3, 30.6]],
  [[123.8, 43.5], [123, 42], [122.3, 41.0], [122.1, 40.7]], [[128, 41.8], [126.5, 41.4], [125.2, 40.6], [124.4, 39.95]], [[126.8, 39.7], [125.8, 39.05], [125.2, 38.7]],
  [[128.6, 37.4], [127.6, 37.55], [126.8, 37.6], [126.5, 37.75]], [[127.5, 36.0], [127.4, 36.5], [127.0, 36.35], [126.7, 36.0]], [[128.7, 36.7], [128.45, 35.9], [128.6, 35.4], [128.95, 35.1]],
  [[106, 23.5], [109.5, 23.5], [112, 23.1], [113.5, 22.8]],
  /* 새 지도 물길: 위수(관중)·분수·가릉강·민강·상강·감강·회수 위쪽·한수 위쪽·전당강 */
  [[104.4, 34.7], [106.0, 34.55], [107.5, 34.3], [108.9, 34.4], [110.3, 34.6]], [[111.9, 38.7], [112.5, 37.6], [111.8, 36.4], [110.6, 35.6]],
  [[106.2, 33.1], [105.9, 31.8], [106.3, 30.6], [106.55, 29.56]], [[103.6, 31.9], [103.75, 30.6], [104.2, 29.6], [104.6, 28.8]],
  [[111.0, 25.6], [112.0, 26.6], [112.7, 27.4], [112.95, 28.3], [112.9, 29.1]], [[115.0, 25.9], [115.2, 27.2], [115.85, 28.5], [116.1, 29.0]],
  [[119.0, 29.4], [119.8, 29.9], [120.5, 30.3]],
];
/* 1230s 총재 「강들이 빠졌다, 강줄기 넣어줘」: 그림에만 쓰는 물길(이동·전투 규칙 없음) — 영산강·섬진강·두만강·낙동강 위쪽 */
const RIVERS_ART = [
  [[126.99, 35.32], [126.85, 35.15], [126.7, 35.0], [126.55, 34.88], [126.4, 34.79]],
  [[127.3, 35.62], [127.38, 35.35], [127.55, 35.18], [127.7, 35.03], [127.77, 34.94]],
  [[128.1, 42.0], [128.9, 42.25], [129.5, 42.75], [129.9, 42.95], [130.3, 42.7], [130.65, 42.3]],
  [[128.75, 37.1], [128.7, 36.7]],
];
/* 호수: 동정호(운몽)·파양호(팽려택)·태호 — 배가 다님 */
WATER.push([[111.9, 29.45], [112.6, 29.55], [113.1, 29.2], [112.8, 28.85], [112.2, 28.95]],
  [[116.05, 29.55], [116.6, 29.45], [116.8, 29.0], [116.4, 28.75], [116.1, 29.0]],
  [[119.95, 31.5], [120.45, 31.45], [120.5, 31.05], [120.05, 30.95]]);
function inPoly(x, y, p) {
  let ins = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i], [xj, yj] = p[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
}
const isLand = (lon, lat) => LAND.some(p => inPoly(lon, lat, p)) && !WATER.some(p => inPoly(lon, lat, p));
function segDist(px, py, ax, ay, bx, by) {
  const k = Math.cos(py * Math.PI / 180);
  const vx = (bx - ax) * k, vy = by - ay, wx = (px - ax) * k, wy = py - ay;
  const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / (vx * vx + vy * vy || 1)));
  return Math.hypot(wx - t * vx, wy - t * vy);
}
const lineDist = (lon, lat, pts) => { let d = 1e9; for (let i = 1; i < pts.length; i++) d = Math.min(d, segDist(lon, lat, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1])); return d; };
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const h = (a, b) => hash(a * 57 + b * 131);
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v;
}
// 지형: 0 먼바다 1 바다(항해 가능) 2 평지 3 숲 4 산 5 초원 6 고원
const T = new Uint8Array(N), RIV = new Uint8Array(N), LDIST = new Uint8Array(N), COAST = new Uint8Array(N);
for (let i = 0; i < N; i++) {
  const lon = lonOf(i), lat = latOf(i);
  let cnt = isLand(lon, lat) ? 3 : 0;
  for (const [a, b] of [[.33, 0], [-.33, 0], [.17, .3], [-.17, .3], [.17, -.3], [-.17, -.3]]) if (isLand(lon + a * DXL(lon), lat + b * DYL(lat))) cnt++;
  if (cnt < 4) { T[i] = 0; continue; }
  let t = 2;
  const n = vnoise(lon * 1.3, lat * 1.3), n2 = vnoise(lon * 3.1 + 40, lat * 3.1);
  let md = 9; for (const [pts, w] of MOUNT) md = Math.min(md, lineDist(lon, lat, pts) / w);
  const LO = lon + (vnoise(lon * .8 + 7.3, lat * .8) - .5) * 2.4, LA = lat + (vnoise(lon * .8, lat * .8 + 13.1) - .5) * 1.9; /* 새 지도: 경계 흔들기 */
  const SB = LO > 103.7 && LO < 108.3 && LA > 28.9 && LA < 31.9 && md >= .7, /* 촉(사천) 분지 */
    GZ = LO > 106.9 && LO < 110.2 && LA > 34.1 && LA < 34.85, /* 관중 평야(위수) */
    HZ = LO > 106.4 && LO < 107.7 && LA > 32.85 && LA < 33.3, /* 한중 분지 */
    FEN = LO > 111.3 && LO < 112.9 && LA > 35.3 && LA < 38.2 && md >= .8, /* 분수 골짜기 */
    NCP = LO > 113.6 && LO < 119.2 && LA > 32.6 && LA < 40.1 && md >= 1 && !(LO > 116.6 && LO < 118.8 && LA > 35.6 && LA < 36.6), /* 화북 대평원 */
    JH = LO > 111.4 && LO < 114.6 && LA > 29.4 && LA < 31.3 && md >= .9; /* 강한(형주) 물가 평야 */
  if (SB || GZ || HZ || FEN || NCP || JH) t = (SB && n2 > .72) || (JH && n2 > .78) ? 3 : 2;
  else if (LO < 103.2 && LA > 25.5 && LA < 37.3) t = LO < 101.4 ? (n2 > .64 ? 4 : 6) : (n2 > .38 ? 4 : 6); /* 티베트 고원과 동쪽 벽(횡단산맥) */
  else if (LO > 104.2 && LO < 111.2 && LA > 35.1 && LA < 39.6 && md >= 1) t = n > .78 ? 3 : 6; /* 황토 고원 */
  else if (LO > 103.2 && LO < 108.6 && LA > 24.3 && LA < 28.4 && md >= 1) t = n2 > .66 ? 4 : n > .55 ? 3 : 6; /* 운귀 고원 */
  else if (LA > 37 && LA < 41.5 && LO < 104.2) t = 6;
  else if (LA >= 41.5 && LA < 46.5 && LO >= 93 && LO < 112.5 && n > .3 && md >= 1) t = 6; /* 고비 */
  else if (LA > 44.5 && (md < 1 || (md < 1.5 && n2 > .6))) t = 4; /* 알타이·사얀·대흥안령·시호테알린 */
  else if (LA > 49.5 && LO > 99) t = n * .6 + n2 * .4 < .62 ? 3 : 5; /* 타이가 숲 */
  else if (LA > 41.6 && LO < 121.5) t = 5;
  else if (LA > 43.5) t = n * .6 + n2 * .4 < .4 ? 3 : 5;
  else if (md < 1) t = 4;
  else if (md < 1.5 && n2 > .55) t = 4;
  else {
    const fp = LA < 28 ? .55 : LO > 129.5 ? .5 : LO > 124 ? .38 : .2;
    if (n * .6 + n2 * .4 < fp) t = 3;
  }
  T[i] = t;
}
for (const [lo, la] of ISLES) { const i = hexAt(lo, la); if (T[i] < 2) T[i] = 3; } /* 작은 섬 */
for (let i = 0; i < N; i++) { const lo = lonOf(i), la = latOf(i); if (T[i] >= 2 && WATER.some(p => inPoly(lo, la, p))) T[i] = 0; }
{ const ht = hexAt(129.3, 34.45); if (T[ht] < 2) T[ht] = 3; for (const j of NBS[ht]) if (T[j] >= 2) T[j] = 0; } /* 1229l 총재 「대마도도 섬으로」: 규슈에 붙어 있던 칸을 바다로 떼어 냄 */
// 해안선과 바다 길
{
  const q = []; LDIST.fill(255);
  for (let i = 0; i < N; i++) if (T[i] >= 2) { LDIST[i] = 0; q.push(i); }
  for (let h = 0; h < q.length; h++) { const i = q[h]; for (const j of NBS[i]) if (LDIST[j] === 255) { LDIST[j] = LDIST[i] + 1; q.push(j); } }
  for (let i = 0; i < N; i++) if (T[i] < 2) T[i] = LDIST[i] <= 3 ? 1 : 0;
  for (let i = 0; i < N; i++) if (T[i] >= 2 && NBS[i].some(j => T[j] < 2)) COAST[i] = 1;
}
for (const pts of RIVERS) for (let k = 1; k < pts.length; k++) {
  const [a, b] = pts[k - 1], [c, d] = pts[k], steps = Math.ceil(Math.hypot(c - a, d - b) / .15);
  for (let s = 0; s <= steps; s++) { const i = hexAt(a + (c - a) * s / steps, b + (d - b) * s / steps); if (T[i] >= 2) RIV[i] = 1; }
}
// 성 위치
const CITY_HEX = {}, HEX_CITY = new Int16Array(N).fill(-1);
CITIES.forEach((ct, k) => {
  let i = hexAt(ct[2], ct[3]);
  if (HEX_CITY[i] >= 0) { const alt = NBS[i].find(j => HEX_CITY[j] < 0 && T[j] >= 2) ?? NBS[i].find(j => HEX_CITY[j] < 0); i = alt; }
  if (T[i] < 2) T[i] = 2;
  if (T[i] === 4 || T[i] === 6) T[i] = 2;
  CITY_HEX[ct[0]] = i; HEX_CITY[i] = k;
});
for (let i = 0; i < N; i++) if (T[i] >= 2) COAST[i] = NBS[i].some(j => T[j] < 2) ? 1 : 0;
for (let i = 0; i < N; i++) if (T[i] < 2) { LDIST[i] = NBS[i].some(j => T[j] >= 2) ? 1 : Math.max(2, LDIST[i]); }
// 영역: 땅 위 BFS로 가까운 성
const REG = new Int16Array(N).fill(-1);
{
  const q = [];
  CITIES.forEach((ct, k) => { const i = CITY_HEX[ct[0]]; REG[i] = k; q.push(i); });
  for (let h = 0; h < q.length; h++) { const i = q[h]; for (const j of NBS[i]) if (T[j] >= 2 && REG[j] < 0) { REG[j] = REG[i]; q.push(j); } }
  for (let i = 0; i < N; i++) if (T[i] >= 2 && REG[i] < 0) {
    let bk = 0, bd = 1e9; CITIES.forEach((ct, k) => { const d = hdist(i, CITY_HEX[ct[0]]); if (d < bd) { bd = d; bk = k; } }); REG[i] = bk;
  }
}
const REG_N = new Int16Array(CITIES.length); for (let i = 0; i < N; i++) if (REG[i] >= 0) REG_N[REG[i]]++;
const COST = [99, .75, 1, 2, 3, 1, 2]; // 바다(배)는 평지보다 빠름: 한 달에 약 11칸
const tcost = i => roadCost(i, COST[T[i]] + (RIV[i] ? 1 : 0)); // 길 위는 빠름 (1227m)
const TNAME = ['먼바다', '바다', '평지', '숲', '산', '초원', '고원'];

/* ───────── 길찾기 ───────── */
function findPath(from, to, avoid) {
  if (from === to) return [];
  const g = new Float32Array(N).fill(1e9), prev = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const heap = []; const push = (i, f) => { heap.push([f, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  g[from] = 0; push(from, hdist(from, to));
  while (heap.length) {
    const [, i] = pop(); if (closed[i]) continue; closed[i] = 1;
    if (i === to) break;
    for (const j of NBS[i]) {
      if (T[j] === 0 || closed[j]) continue;
      const ng = g[i] + tcost(j) + (avoid && avoid.has(j) && j !== to ? 40 : 0);
      if (ng < g[j]) { g[j] = ng; prev[j] = i; push(j, ng + hdist(j, to)); }
    }
  }
  if (prev[to] < 0) return null;
  const path = []; for (let k = to; k !== from; k = prev[k]) path.push(k);
  return path.reverse();
}

/* ───────── 상태 ───────── */
let S = null; // 판 전체 (JSON으로 저장)
let V = { sel: null, cam: { x: WW / 2, y: WH / 2, z: 1 }, vis: null, dirtyT: true, dirtyF: true, anim: 0, busy: false, fast: false, sound: true };
const F = id => S.fac[id];
const cityById = id => S.cities.find(c => c.id === id);
const offById = id => S.offs[id];
const cityAt = i => HEX_CITY[i] >= 0 ? S.cities[HEX_CITY[i]] : null;
const relKey = (a, b) => a < b ? a + '|' + b : b + '|' + a;
const rel = (a, b) => (a && b && a !== b) ? (S.rel[relKey(a, b)]?.s || 'war') : 'self';
const atWar = (a, b) => !a || !b ? a !== b : (a !== b && rel(a, b) === 'war');
const setRel = (a, b, s, t) => { S.rel[relKey(a, b)] = { s, t: t || 0 }; };
const met = (a, b) => a === b || !!S.met[relKey(a, b)];
const REL_NAME = { war: '적대', peace: '휴전', ally: '동맹', blood: '혈맹', son: '아들 나라', self: '-' };
const fCities = f => S.cities.filter(c => c.owner === f);
const fArmies = f => S.armies.filter(a => a.f === f);
const fOffs = f => S.offs.filter(o => o.f === f && o.st === 'serve');
const ruler = f => offById(F(f).ruler);
const capital = f => { const r = ruler(f); const c = r && r.city && cityById(r.city); return c && c.owner === f ? c : fCities(f)[0]; };
const strength = f => fCities(f).reduce((s, c) => s + c.troops, 0) + fArmies(f).reduce((s, a) => s + a.troops, 0);
const cname = c => c.name;
const news = t => { S.news.unshift(`${S.year}년 ${S.month}월 · ${t}`); if (S.news.length > 80) S.news.length = 80; };

function parseOff(s, f, defCity) {
  const [body, at] = s.split('@');
  const [name, lead, war, int, pol, sk] = body.split(',');
  return { id: S.offs.length, name, lead: +lead, war: +war, int: +int, pol: +pol, sk, f, city: at && at !== 'army' && at !== 'fleet' ? at : defCity, army: null, st: f ? 'serve' : 'free', done: false, tag: at };
}

function keepPrevSave() { /* 1230zc: 새 판을 시작하기 전에 하던 판을 「불러오기」 맨 위에 보관 — 처음부터 시작해도 지워지지 않음 */
  try { const cur = localStorage.getItem(KEY); if (!cur) return; const SK = KEY + '_saves'; let list = []; try { list = JSON.parse(localStorage.getItem(SK) || '[]'); } catch (e) {} if (list.some(x => x.s === cur)) return;
    const d = JSON.parse(cur); const n = (d.cities || []).filter(c => c.owner === d.player).length;
    list.unshift({ at: Date.now(), ym: `${d.year}년 ${d.month}월 (새 판 전 보관)`, n, s: cur });
    for (let k = Math.min(list.length, 6); k > 0; k--) { try { localStorage.setItem(SK, JSON.stringify(list.slice(0, k))); toast('하던 판은 「불러오기」 맨 위에 보관했습니다'); return; } catch (e) {} } } catch (e) { logErr('keepPrev', e); } }
function newGame(sid, pick, cameo) { keepPrevSave();
  try { saveBackup('새 판 시작 전'); } catch (e) {}
  const sc = SCEN[sid];
  S = { sid, era: sc.era, year: sc.year, month: sc.month, turn: 0, player: pick || sc.player, fac: {}, order: [], cities: [], offs: [], armies: [], grid: GRID_V, tOwn: new Array(N).fill(null), exp: '', rel: {}, met: {}, news: [], ev: { giri: 0, wsin: 0, queue: [] }, nid: 1, over: false };
  CITIES.forEach((ct, k) => {
    S.cities.push({ id: ct[0], name: cityNameFor(ct, sc.era, sid), n660: sid === 's660' && ct[5] === 'c' && ct[0] !== 'lhasa' ? ct[1][1] : undefined, owner: null, troops: Math.round(rnd(1500, 3500) / 100) * 100, agri: Math.round(rnd(250, 450)), comm: Math.round(rnd(200, 420)), def: 400, port: ct[4], area: ct[5], k });
  });
  for (const fd of sc.factions) {
    S.fac[fd.id] = { id: fd.id, n: fd.n, c: fd.c, title: fd.title, gold: fd.gold, food: fd.food, ruler: -1, alive: true };
    S.order.push(fd.id);
    for (const cid of fd.cities) { const c = cityById(cid); c.owner = fd.id; c.troops = Math.round(rnd(4000, 7000) / 100) * 100; c.agri += 80; c.comm += 80; c.def = 600; }
    for (const s of fd.offs) { const o = parseOff(s, fd.id, fd.cities[0]); S.offs.push(o); if (o.name === fd.ruler) S.fac[fd.id].ruler = o.id; }
  }
  for (const [cid, t] of Object.entries(sc.troops || {})) cityById(cid).troops = t;
  for (const s of sc.free) S.offs.push(Object.assign(parseOff(s, null, 'ungjin'), { fd: [], legend: true }));
  if (cameo) {
    const cap = cityById(sc.factions.find(f => f.id === S.player).cities[0]);
    const o = parseOff('이순신검도 총재,96,95,93,95,인덕', S.player, cap.id); o.cameo = true; S.offs.push(o);
  }
  // 나만의 장수 (이 기기에만 저장된 것)
  const capId = sc.factions.find(f => f.id === S.player).cities[0];
  for (const m of myOffs()) {
    const o = parseOff(`${m.name},${m.lead},${m.war},${m.int},${m.pol},${m.sk}`, m.side === 'free' ? null : S.player, capId);
    o.mine = true; if (m.side === 'free') { o.fd = []; o.city = capId; } S.offs.push(o);
  }
  for (const [a, b, s] of sc.rel) setRel(a, b, s);
  for (const [a, b] of sc.met) S.met[relKey(a, b)] = 1;
  if (sid === 's660') { setRel('baekje', 'wa', 'son'); }
  // 부대
  for (const ad of sc.armies) {
    const offs = ad.offs.map(n => S.offs.find(o => o.name === n && o.f === ad.f));
    const a = { id: S.nid++, f: ad.f, offs: offs.map(o => o.id), troops: ad.troops, morale: ad.morale || 80, q: hexAt(ad.at[0], ad.at[1]), path: [], dest: ad.to ? CITY_HEX[ad.to] : null, label: ad.label || '', anim: [] };
    if (T[a.q] === 0) a.q = NBS[a.q].find(j => T[j] === 1) ?? a.q;
    offs.forEach(o => { o.army = a.id; o.city = null; });
    if (a.dest != null) a.path = findPath(a.q, a.dest) || [];
    S.armies.push(a);
  }
  if (sid === 's660') { const kb = S.armies.find(a => a.f === 'baekje'), sl = S.armies.find(a => a.f === 'silla'); if (kb && sl) { sl.dest = kb.q; sl.path = findPath(sl.q, kb.q) || []; } }
  // 함대 표시(@fleet)·부대 표시(@army) 중 부대에 안 들어간 장수는 첫 성으로
  S.offs.forEach(o => { if (o.st === 'serve' && o.army == null && !o.city) o.city = fCities(o.f)[0]?.id; });
  for (let i = 0; i < N; i++) if (REG[i] >= 0) S.tOwn[i] = S.cities[REG[i]].owner;
  const ex = new Uint8Array(N); S.exp = ex; EXP = null;
  updateVision(true);
  for (const c of fCities(S.player)) { const c0 = CITY_HEX[c.id]; for (let i = 0; i < N; i++) if (hdist(i, c0) <= 6) EXP[i] = 1; }
  S.exp = packExp(S.exp);
  S.ev.start = true;
  news(`${F(S.player).n}의 천하 통일 작전이 시작되었습니다.`);
}
const packExp = u => { let s = ''; for (let i = 0; i < N; i += 6) { let v = 0; for (let k = 0; k < 6; k++) if (u[i + k]) v |= 1 << k; s += String.fromCharCode(48 + v); } return s; };
const unpackExp = s => { const u = new Uint8Array(N); for (let i = 0; i < N; i += 6) { const v = s.charCodeAt(i / 6) - 48; for (let k = 0; k < 6; k++) if (v & (1 << k)) u[i + k] = 1; } return u; };
let EXP = null;

/* ───────── 시야와 만남 ───────── */
function visOf(f) {
  const v = new Uint8Array(N);
  const mark = (i, r) => { const q = [i]; const d = new Map([[i, 0]]); v[i] = 1; for (let h = 0; h < q.length; h++) { const x = q[h], dx = d.get(x); if (dx >= r) continue; for (const j of NBS[x]) if (!d.has(j)) { d.set(j, dx + 1); v[j] = 1; q.push(j); } } };
  for (const c of fCities(f)) mark(CITY_HEX[c.id], 3);
  for (const a of fArmies(f)) mark(a.q, a.scout ? SCOUT_EYE : 3);
  return v;
}
function updateVision(init) {
  if (!EXP || init) EXP = typeof S.exp === 'string' ? unpackExp(S.exp) : S.exp;
  const v = visOf(S.player);
  /* 1228v: 혈맹국(고구려 등 rel 'blood')은 보는 것을 나눔 — 혈맹이 끊기면 다시 가려짐(지금 보이는 것만, 한 번 본 땅은 남음) */
  for (const f of S.order) if (f !== S.player && F(f)?.alive && ['blood', 'son', 'ally'].includes(rel(S.player, f))) { const w = visOf(f); for (let i = 0; i < N; i++) if (w[i]) v[i] = 1; }
  try { spyVis(v); } catch (e) {}
  for (let i = 0; i < N; i++) if (v[i]) EXP[i] = 1;
  V.vis = v; V.dirtyF = true;
}
function updateMeetings() {
  const found = [];
  for (const f of S.order) {
    if (!F(f).alive) continue;
    const v = f === S.player ? V.vis : visOf(f);
    const seen = new Set();
    for (let i = 0; i < N; i++) if (v[i]) { const o = S.tOwn[i]; if (o && o !== f) seen.add(o); }
    for (const a of S.armies) if (a.f !== f && v[a.q]) seen.add(a.f);
    for (const g of seen) {
      if (!F(g).alive) continue;
      const k = relKey(f, g);
      if (!S.met[k]) { S.met[k] = 1; if (f === S.player || g === S.player) found.push(f === S.player ? g : f); }
    }
  }
  return [...new Set(found)];
}

/* ───────── 전투 ───────── */
function sideOf(x) {
  if (x.isCity) {
    const c = x.city, offs = S.offs.filter(o => o.st === 'serve' && o.f === c.owner && o.city === c.id && o.army == null);
    return { f: c.owner, troops: c.troops, offs, morale: 80, isCity: true, city: c, q: CITY_HEX[c.id] };
  }
  const a = x.army; return { f: a.f, troops: a.troops, offs: a.offs.map(offById), morale: a.morale, army: a, q: a.q };
}
function terrMod(sd, enemy, q, defending) {
  let m = 1; const t = T[q], sea = t < 2, coastal = sea || COAST[q];
  const sk = new Set(sd.offs.map(o => o.sk)); const tags = [];
  if (sk.has('학익') && coastal) { m *= 1.7; tags.push('학익진'); }
  else if (sk.has('수군') && coastal) { m *= 1.4; tags.push('수군'); }
  else if (sea) m *= .75;
  if (sk.has('기마') && (t === 2 || t === 5)) { m *= 1.25; tags.push('기마 돌파'); }
  if (sk.has('매복') && (t === 3 || t === 4)) { m *= 1.3; tags.push('매복'); }
  if (sk.has('수성') && sd.isCity) { m *= 1.4; tags.push('수성'); }
  if (sk.has('궁술')) m *= 1.12;
  if (sk.has('일기')) m *= 1.15;
  // 군사의 질: 660 백제는 상시 동원 체계의 정예, 당군은 배 위·갯벌에서 약하다
  if (S.sid === 's660') {
    const Q = { baekje: 2.4, goguryeo: 1.25 }[sd.f] || 1;
    if (Q > 1) { m *= Q; if (sd.f === 'baekje') { tags.push('백제 정예'); } }
    if (sd.f === 'tang' && coastal) { m *= .75; tags.push('상륙 중 혼란'); }
  }
  let red = 1;
  if (sk.has('결사') && sd.troops < enemy.troops) { const k = Math.min(3, 1 + (enemy.troops / Math.max(1, sd.troops) - 1) * .5); m *= k; red *= Math.sqrt(k); tags.push('결사'); }
  if (sd.isCity) { const c = sd.city; m *= (1.3 + c.def / 700) * (.6 + .4 * terrRatio(c)); }
  else if (defending && (t === 4 || t === 3)) m *= 1.12;
  if (sd.joint) { m *= 1 + Math.min(.3, .15 * sd.joint); tags.push('합동 공격'); }
  if (confOn(sd.army) || (sd.isCity && confOn(sd.city))) { m *= .75; tags.push('혼란'); }
  { const um = utMod(sd, enemy, q, defending, tags); m *= um.m; red *= um.red; } // 병종 (1227l)
  if (sd.army?.buff && sd.army.buff.until >= S.turn) { m *= sd.army.buff.m; red *= sd.army.buff.m; }
  if (S.sid === 's660' && sd.f === 'baekje') red *= 2.0; // 훈련된 정예는 덜 죽는다
  return { m, tags, red };
}
function offFactor(sd) { return offFactor0(sd) * (sd.army?.scout ? SCOUT_POW : 1); } /* 1229h 수색대: 싸움 힘 절반 */
function offFactor0(sd) {
  if (!sd.offs.length) return sd.army?.bujang ? .8 : .72; // 부장 0.8 · 장수 없음 0.72 · 보통 장수(60) 1.0
  const lead = Math.max(...sd.offs.map(o => o.lead)), war = Math.max(...sd.offs.map(o => o.war));
  return (1 + (lead - 60) / 120 + (war - 60) / 240 + .04 * (sd.offs.length - 1)) * (1 + .03 * bondOf(sd.offs));
}
// 전우 인연: 같은 부대에서 함께 싸울수록 깊어진다 (최대 5단, 단마다 전투력 +3%)
const bkey = (a, b) => a.id < b.id ? a.id + '|' + b.id : b.id + '|' + a.id;
function bondOf(offs) { if (!S.bond || offs.length < 2) return 0; let m = 0; for (let i = 0; i < offs.length; i++) for (let j = i + 1; j < offs.length; j++) m = Math.max(m, S.bond[bkey(offs[i], offs[j])] || 0); return m; }
function bondUp(offs, rep) {
  if (offs.length < 2) return; S.bond = S.bond || {};
  for (let i = 0; i < offs.length; i++) for (let j = i + 1; j < offs.length; j++) {
    const k = bkey(offs[i], offs[j]), v = Math.min(5, (S.bond[k] || 0) + .25); const up = Math.floor(v) > Math.floor(S.bond[k] || 0); S.bond[k] = v;
    if (up && rep && offs[i].f === S.player && (v === 3 || v === 5)) rep.extra.push(`${gwa(offs[i].name)} ${offs[j].name}의 전우애가 ${v === 5 ? '생사를 함께하는 사이' : '깊어졌습니다'} (인연 ${v}단, 함께 싸우면 +${v * 3}%)`);
  }
}
/* ───── 장수 전법 (1227k) ─────
   장수마다 특기(o.sk) 하나 + 병과 특기(brOf: 검·창·궁·기·수) 하나. 싸움마다 한쪽에 전법 하나까지.
   무쌍(주변 3부대) · 돌격(혼란) · 혼란(성도) · 불화살 · 연노(3무리) · 일기당천(백제 검사, 산길 수비)
   혼란은 한 달 가고 달이 바뀌면 풀림(conf = 걸린 달+1까지). 적도 똑같이 씀. 숫자는 게임 설정(기록 아님) */
const BR_NAME = { 검: '검병', 창: '창병', 궁: '궁병', 기: '기병', 수: '수군' };
function brOf(o) {
  if (o.br) return o.br; const sk = o.sk || ''; let b = /기마|돌격|신속/.test(sk) ? '기' : /궁술|연노/.test(sk) ? '궁' : /수군|학익/.test(sk) ? '수' : null;
  if (!b) { const home = o.f || o.prev; b = S.sid === 's660' && home === 'baekje' && o.war >= 70 ? '검' : ['검', '창', '궁', '창', '검'][o.id % 5]; }
  return (o.br = b);
}
const confOn = x => x && (x.conf ?? -1) >= S.turn;
function tacOf(o, me, foe, q, isA) {
  const t = T[q], b = brOf(o), sk = o.sk || '';
  if (!isA && S.sid === 's660' && me.f === 'baekje' && b === '검' && o.war >= 80 && (t === 3 || t === 4) && foe.troops > me.troops * 1.3) return '일기당천';
  if (o.war >= 92) return '무쌍';
  if (o.int >= 88 || sk === '신산' || sk === '계략') return '혼란';
  if ((/돌격|기마/.test(sk) || b === '기') && !foe.isCity && o.lead >= 70) return '돌격';
  if (sk === '화공' || (b === '궁' && o.int >= 72)) return '불화살';
  if (sk === '궁술' || sk === '연노' || (b === '궁' && o.lead >= 72)) return '연노';
  return null;
}
function splash(foe, q, frac, n, skip) { // 둘레 한 칸 안의 다른 적 부대에도
  let k = 0, sum = 0;
  for (const b of S.armies.filter(b => b.f === foe.f && b !== skip && hdist(b.q, q) <= 1).slice(0, n)) { const d = Math.round(b.troops * frac); b.troops = Math.max(100, b.troops - d); sum += d; k++; }
  return { k, sum };
}
function tactics(A, D, q, log) {
  const out = { mA: 1, mD: 1, hitA: 0, hitD: 0, skills: [] };
  for (const [me, foe, isA] of [[A, D, true], [D, A, false]]) {
    if (!me.offs.length || confOn(me.army) || (me.isCity && confOn(me.city))) continue;
    const cand = me.offs.map(o => ({ o, n: tacOf(o, me, foe, q, isA) })).filter(x => x.n);
    if (!cand.length) continue;
    const order = ['일기당천', '무쌍', '혼란', '돌격', '불화살', '연노'];
    cand.sort((x, y) => order.indexOf(x.n) - order.indexOf(y.n));
    const { o, n } = cand[0], forced = me.army?.tac;
    if (!forced && Math.random() >= (n === '일기당천' ? .45 : .3)) continue;
    if (me.army) me.army.tac = 0;
    const hit = f => { const d = Math.round(Math.min(foe.troops * f, me.troops * f * 4)); if (isA) out.hitD += d; else out.hitA += d; return d; };
    const sk = { f: me.f, who: o.name, name: n, dmg: 0, note: '' };
    if (n === '무쌍') { sk.dmg = hit(.06); const s = splash(foe, q, .04, 2, foe.army); sk.dmg += s.sum; if (s.k) sk.note = `둘레 ${s.k}부대까지`; }
    else if (n === '돌격') { sk.dmg = hit(.05); if (isA) out.mD *= .7; else out.mA *= .7; if (foe.army) foe.army.conf = S.turn + 1; sk.note = '적 혼란'; }
    else if (n === '혼란') { if (isA) out.mD *= .7; else out.mA *= .7; if (foe.army) foe.army.conf = S.turn + 1; if (foe.isCity) foe.city.conf = S.turn + 1; sk.note = foe.isCity ? '성 안이 어지러워 반격이 약해짐' : '적 혼란'; }
    else if (n === '불화살') { sk.dmg = hit(T[q] < 2 ? .09 : .06); if (foe.isCity) { foe.city.def = Math.max(0, foe.city.def - 50); sk.note = '성벽 −50'; } }
    else if (n === '연노') { sk.dmg = hit(.04); const s = splash(foe, q, .03, 2, foe.army); sk.dmg += s.sum; if (s.k) sk.note = `${s.k + 1}무리를 한꺼번에`; }
    else if (n === '일기당천') { if (isA) out.mA *= 1.6; else out.mD *= 1.6; sk.dmg = hit(.03); sk.note = '좁은 길목을 홀로 막음'; S.ev.ibu = (S.ev.ibu || 0) + 1; }
    if (n === '돌격' && T[q] < 2) { sk.say = '배 붙이기'; if (sk.note === '적 혼란') sk.note = '적의 배가 흔들림'; }
    log.push(`✦ ${o.name}의 ${sk.say || n}!${sk.dmg ? ` (적 −${fmt(sk.dmg)})` : ''}${sk.note ? ' · ' + sk.note : ''}`);
    out.skills.push(sk);
  }
  return out;
}
/* 전법이 터지면: 큰 이름 + 잃은 수 (그리기는 화면 글자만) */
window.HDSoundShareAC = () => (AC = AC || new AudioContext()); // 효과음이 같은 소리판을 쓰게
if (window.HDTacFX) HDTacFX.onBeat = (beat, name, ms, big) => { if (!(V.sound && V.sfx && window.HDSkillSfx)) return; try { if (!big && beat === 'dim') HDSkillSfx.play(name, { out: sfxGain(), fast: PACE.v === 'fast' }); if (big && beat === 'hush' && HDTacFX.BIG?.[name]) { const B = HDTacFX.BIG[name], last = B.char0 + ([...name].length - 1) * B.gap + 120; HDSkillSfx.playBig(name, { out: sfxGain(), from: 'hush', beats: { hero: B.hero / 1000, name: last / 1000, back: B.back / 1000, strike: B.impact / 1000, end: B.end / 1000 } }); } if (beat === 'skip' && HDSkillSfx.stop) HDSkillSfx.stop(); } catch (e) {} }; // 전법 효과음 (소리 스레드 skfx.js)
function skillFlash(sk, k, r) {
  if (window.HDTacFX) { try { let target; const q = r && (sk.f === r.af ? r.q : (S.armies.find(x => x.id === r.aid)?.q ?? r.q)); if (q != null && cv) { const [x, y] = w2s(cx(q), cy(q)); target = [x / DPR, y / DPR]; }
    HDTacFX.queue({ who: sk.who, name: sk.name, dmg: sk.dmg, note: sk.note, color: F(sk.f)?.c, mine: sk.f === S.player, f: sk.f }, { fast: (V.fast || PACE.v === 'fast') && !((sk.name === '무쌍' || sk.name === '일기당천') && !(V.bigSeen = V.bigSeen || {})[sk.name] && (V.bigSeen[sk.name] = 1)), battle: r ? `${r.af}-${r.df}-${r.q}` : undefined, target }); return; } catch (e) {} } // 전법 화면 효과 (그래픽 스레드 tacfx.js)
  setTimeout(() => {
    const d = document.createElement('div'); const c = F(sk.f)?.c || '#ffd56a';
    d.style.cssText = `position:fixed;left:50%;top:${30 + k * 11}%;transform:translate(-50%,-50%) scale(.6);z-index:80;pointer-events:none;text-align:center;font-weight:900;color:#fff;text-shadow:0 0 12px ${c},0 0 4px #000,0 2px 2px #000;transition:transform .35s ease-out,opacity .6s ease-in;opacity:0;font-size:clamp(28px,5vw,72px)`;
    d.innerHTML = `${esc(sk.who)}의 <span style="color:#ffd56a">${esc(sk.name)}</span>!${sk.dmg ? `<div style="font-size:.45em;color:#ff8a8a">−${fmt(sk.dmg)}</div>` : ''}`;
    document.body.appendChild(d); requestAnimationFrame(() => { d.style.opacity = '1'; d.style.transform = 'translate(-50%,-50%) scale(1)'; });
    setTimeout(() => { d.style.opacity = '0'; }, 1600); setTimeout(() => d.remove(), 2300);
  }, 350 + k * 900);
}
const IBU_TXT = '한 사람이 길목을 지키면 천 사람도 두렵게 할 수 있다';
function ibuScene(sk) { // 일부당경 첫 장면 (한 판에 한 번)
  if (S.ev.ibuSeen || sk.f !== S.player) return; S.ev.ibuSeen = 1;
  evq('일기당천 — ' + sk.who, `<div style="text-align:center;padding:6px 0"><div style="font-size:64px;line-height:1">🗡</div><p style="font-size:1.15em"><b>${esc(sk.who)}</b> 한 사람이 좁은 길목에 섰습니다. 수많은 적이 그 앞에서 발을 멈춥니다.</p><div class="quote" style="font-size:1.2em">「${IBU_TXT}」<br><span class="sc" style="font-size:.7em">一夫當逕 足懼千夫 — 후대 충무공의 말씀 (『난중일기』 정유년 1597년 9월 15일, 명량 싸움 전날 병법을 들어 장수들에게 이름)</span></div><p class="sc">백제 검사의 「일기당천」은 게임 전법입니다(상상). 위 글귀는 기록에 있는 말입니다.</p></div>`);
  EV[EV.length - 1].say = `${sk.who} 한 사람이 길목을 막았습니다. ${IBU_TXT}.`; EV[EV.length - 1].fx = 'small';
}
/* 참모: 맞닿은 적이 있고 전법 쓸 장수가 있으면 「지금 전법을 쓸 때입니다」 (한 달 한 번) */
function tacReady() {
  for (const a of fArmies(S.player)) {
    if (a.tac || confOn(a)) continue;
    if (a.tacAskT != null && S.turn - a.tacAskT < 3) continue; // 1230o 말로만 시험: 같은 부대에 달마다 전법 여쭘 → 석 달에 한 번
    const foeA = S.armies.find(b => atWar(a.f, b.f) && hdist(a.q, b.q) <= 1);
    const foeC = S.cities.find(c => c.owner && atWar(a.f, c.owner) && hdist(a.q, CITY_HEX[c.id]) <= 1);
    const foe = foeA ? { troops: foeA.troops, isCity: false } : foeC ? { troops: foeC.troops, isCity: true } : null; if (!foe) continue;
    const me = { f: a.f, troops: a.troops };
    for (const id of a.offs) { const o = offById(id); const n = tacOf(o, me, foe, a.q, true); if (n) return { a, o, n, where: foeC ? foeC.name : null }; }
  }
  return null;
}
function tacOrder(a, o, n) { a.tac = 1; return `명 받았습니다. 다음 싸움에서 ${o.name} 장군이 ${eul(n)} 반드시 씁니다. 충성!`; }
/* 계략 「이간」: 지력 높은 책사가 적 태수를 흔들어 그 성을 독립시킨다 */
function iganAgents() { return S.offs.filter(o => o.st === 'serve' && o.f === S.player && o.army == null && !o.done && o.int >= 70).sort((p, q) => q.int - p.int); }
function iganChance(ag, t) { if (F(t.f)?.ruler === t.id) return 0; return Math.max(.03, Math.min(.6, (ag.int - 50) / 100 * (100 - offLoy(t)) / 55)); }
function iganAsk(t) {
  if (!t || t.st !== 'serve' || !t.f || t.f === S.player) return staffSay('이간할 적 장수를 찾지 못했습니다.');
  if (F(t.f).ruler === t.id) return staffSay(`${eun(t.name)} 그 나라의 임금이라 이간이 통하지 않습니다.`);
  const ag = iganAgents()[0]; if (!ag) return staffSay('이간을 맡길 책사가 없습니다. 지력 70 넘는 장수가 쉬고 있어야 합니다.');
  const c = cityById(t.city), pc = Math.round(iganChance(ag, t) * 100);
  staffCard('계략 — 이간', `${esc(F(t.f).n)}의 <b>${esc(t.name)}</b>(충성 ${offLoy(t)})${c && c.owner === t.f ? `, ${esc(c.name)}을 지키는 장수` : ''}입니다.<br>책사 <b>${esc(ag.name)}</b>(지력 ${ag.int})를 보내 거짓 소문을 퍼뜨리면, 그가 제 나라를 등지고 ${c && c.owner === t.f ? '성째로 따로 설' : '나라를 떠날'} 수 있습니다. 가능성 약 <b>${pc}%</b>, 금 300.`, `${t.name}을 이간할까요? 책사 ${ag.name}, 가능성 약 ${pc}%, 금 300입니다.`, [
    { t: '이간해라', kw: 'ok', f: () => staffSay(iganDo(ag, t)) }, { t: '그만두자', kw: 'no' }]);
  showEventsSoon();
}
function iganDo(ag, t) {
  if (!t.f || t.st !== 'serve' || t.f === S.player) return '그 장수는 이미 자리를 떠났습니다.';
  const me = F(S.player); if (me.gold < 300) return '금이 모자랍니다.';
  me.gold -= 300; ag.done = true;
  if (Math.random() >= iganChance(ag, t)) { t.loy = Math.max(10, offLoy(t) - 8); return `${ag.name}의 이간이 들통났습니다. 다만 ${t.name}의 마음은 조금 흔들렸습니다.`; }
  const old = t.f, c = cityById(t.city);
  if (c && c.owner === old && fCities(old).length > 1 && c !== capital(old)) {
    const id = 'ind' + (S.indN = (S.indN || 0) + 1);
    S.fac[id] = { id, n: `${t.name} 세력`, c: '#9a8f7a', title: '독립', gold: 400, food: 4000, ruler: t.id, alive: true }; S.order.push(id);
    for (const g of S.order) if (g !== id) setRel(g, id, g === S.player ? 'peace' : 'war', g === S.player ? 12 : 0);
    S.met[relKey(S.player, id)] = 1;
    for (const o of S.offs.filter(o => o.st === 'serve' && o.f === old && o.city === c.id && o.army == null && F(old).ruler !== o.id)) o.f = id;
    t.f = id; c.owner = id; for (let i = 0; i < N; i++) if (REG[i] === c.k && S.tOwn[i] === old) S.tOwn[i] = id;
    news(`${c.name}의 ${iga(t.name)} ${eul(F(old).n)} 등지고 따로 섰습니다.`); checkRuler(old); refresh();
    return `이간이 먹혔습니다! ${iga(t.name)} ${c.name}째로 ${eul(F(old).n)} 등지고 독립했습니다. 우리와는 1년 휴전입니다.`;
  }
  t.st = 'free'; t.f = null; t.fd = []; news(`${iga(t.name)} ${eul(F(old).n)} 떠났습니다.`);
  return `이간이 먹혔습니다! ${iga(t.name)} ${eul(F(old).n)} 떠나 재야로 갔습니다. 이제 등용할 수 있습니다.`;
}
/* ───── 병종 (1227l) ─────
   부대마다 병종 a.ut: 검·창·궁·기·개마·궁기·충차·발석·수. 대장의 병과 특기로 정해지고, 우리 성에 있으면 바꿀 수 있음.
   백제 검병이 으뜸(총사령관 원칙). 궁병·궁기병·발석차는 두 칸 떨어져 쏨. 충차·발석차는 개발해야 만듦.
   rec = 기록 근거가 있는 것, 나머지는 게임 설정. 그림은 지도 위 작은 병종 글자만(그리기 판은 따로) */
const UT = {
  검: { n: '검병', s: '검', rec: '' },
  창: { n: '창병', s: '창', rec: '' },
  궁: { n: '궁병', s: '궁', rec: '' },
  기: { n: '기병', s: '기', rec: '' },
  개마: { n: '개마무사', s: '개마', rec: '고구려 고분벽화(안악 3호분 행렬도 등)에 사람과 말이 모두 갑옷을 입은 철갑기병이 그려져 있음' },
  궁기: { n: '궁기병', s: '궁기', rec: '고구려 무용총 수렵도에 말 위에서 몸을 돌려 활을 쏘는 모습이 그려져 있음' },
  충차: { n: '충차', s: '충차', rec: '성문·성벽을 부수는 공성 수레로 옛 사서에 나옴' },
  발석: { n: '발석차', s: '발석', rec: '돌을 날려 성을 치는 포차(抛車)로 옛 사서에 나옴' },
  수: { n: '수군', s: '수', rec: '' },
};
const UT_RULE = [
  ['백제 검병이 모든 나라 가운데 가장 셈', '게임 설정 (총사령관 원칙)'],
  ['개마무사: 평지 돌격 가장 셈, 느림, 산·물에서 약함', '모습은 기록(고분벽화), 수치는 게임 설정'],
  ['궁병·궁기병: 두 칸 떨어져 쏨, 성 지키는 군사에 강함, 창병·검병이 앞에 서면 덜 다침', '게임 설정'],
  ['창병: 기병·개마무사에 강함', '게임 설정'],
  ['충차: 성벽만 크게 부숨, 맞붙는 싸움은 약함 (개발 필요)', '무기는 기록, 수치는 게임 설정'],
  ['발석차: 두 칸 떨어져 성벽만 깎음 (개발 필요)', '무기는 기록, 수치는 게임 설정'],
  ['백제 뱃길은 조금 더 빠름', '게임 설정 (백가제해)'],
];
const CAV = ['기', '개마', '궁기'], RANGED = ['궁', '궁기', '발석'];
function utOf(o, f) {
  if (!o) return '창';
  const b = brOf(o);
  if (b === '기') return f === 'goguryeo' ? (o.id % 2 ? '개마' : '궁기') : '기';
  return b;
}
const utA = a => a?.ut || (a ? (a.ut = utOf(a.offs?.length ? offById(a.offs[0]) : null, a.f)) : null);
function utMod(sd, enemy, q, defending, tags) {
  const u = sd.army ? utA(sd.army) : null; if (!u) return { m: 1, red: 1 };
  const eu = enemy.army ? utA(enemy.army) : null, t = T[q]; let m = 1, red = 1;
  if (u === '검') { m *= 1.1; if (S.sid === 's660' && sd.f === 'baekje') { m *= 1.12; tags.push('백제 검병'); } }
  if (u === '창' && CAV.includes(eu)) { m *= 1.3; tags.push('창병 방진'); }
  if (u === '궁') { m *= enemy.isCity && !defending ? 1.2 : .9; if (enemy.isCity && !defending) tags.push('궁병 성 공략'); }
  if (u === '궁' && defending && S.armies.some(b => b !== sd.army && b.f === sd.f && ['창', '검'].includes(utA(b)) && hdist(b.q, sd.army.q) <= 1)) { red *= 1.3; tags.push('창병 뒤 궁병'); }
  if (['창', '검'].includes(u) && !defending && S.armies.some(b => b !== sd.army && b.f === sd.f && RANGED.includes(utA(b)) && hdist(b.q, q) <= 2)) { m *= 1.12; tags.push('궁병 엄호'); }
  if (u === '기') { m *= (t === 3 || t === 4) ? .85 : 1.05; }
  if (u === '개마') { if (t === 2 || t === 5) { m *= 1.35; tags.push('개마무사 돌격'); } else if (t === 3 || t === 4) m *= .7; else if (t < 2 || COAST[q]) m *= .6; }
  if (u === '궁기') m *= (t === 3 || t === 4) ? .85 : 1.1;
  if (u === '충차' || u === '발석') m *= enemy.isCity && u === '충차' ? .5 : .4;
  return { m, red };
}
function utMove(a) { const u = utA(a); if (a.scout) return SCOUT_MP; return u === '개마' ? -3 : (u === '기' || u === '궁기') ? 2 : (u === '충차' || u === '발석') ? -2 : 0; }
function seaCost(a, nx, cost) { return S.sid === 's660' && a.f === 'baekje' && T[nx] < 2 ? cost * .8 : cost; } // 백제 뱃길 조금 빠름
/* 두 칸 떨어져 쏘기: 움직이기 전에 한 번 */
function rangedFire(a) {
  const u = utA(a); if (!RANGED.includes(u) || a.fired === S.turn || a.troops < 300) return;
  const city = S.cities.find(c => c.owner && atWar(a.f, c.owner) && hdist(a.q, CITY_HEX[c.id]) === 2);
  const foe = u === '발석' ? null : S.armies.find(b => atWar(a.f, b.f) && hdist(a.q, b.q) === 2);
  const who = F(a.f).n, mine = a.f === S.player;
  if (u === '발석' && city) { a.fired = S.turn; city.def = Math.max(0, city.def - 80); if (mine || city.owner === S.player) news(`${who} 발석차가 ${city.name} 성벽을 깎았습니다 (성벽 −80, 남은 ${city.def}).`); return; }
  if (foe) { a.fired = S.turn; const d = Math.round(Math.min(foe.troops * .05, a.troops * .12)); foe.troops = Math.max(100, foe.troops - d); if (mine || foe.f === S.player) news(`${who} ${UT[u].n}이 두 칸 밖에서 활을 쏘아 ${F(foe.f).n}군 ${fmt(d)}명이 쓰러졌습니다.`); return; }
  if (city && u !== '발석') { a.fired = S.turn; const d = Math.round(Math.min(city.troops * .04, a.troops * .12)); city.troops = Math.max(0, city.troops - d); if (mine || city.owner === S.player) news(`${who} ${UT[u].n}이 ${city.name} 성 위로 활을 쏘아 수비군 ${fmt(d)}명이 쓰러졌습니다.`); }
}
/* 공성 무기 개발: 지력 높은 장수가 맡아 두 달 */
function techOf(f) { const fa = F(f); return (fa.tech = fa.tech || {}); }
const DEV = { 충차: { cost: 500, m: 2 }, 발석: { cost: 800, m: 3 } };
function devAsk(k) {
  const t = techOf(S.player); if (t[k] != null && t[k] <= S.turn) return staffSay(`${UT[k].n}는 이미 만들 줄 압니다. 「${UT[k].n} 내보내」라고 하십시오.`);
  if (t[k] != null) return staffSay(`${UT[k].n}는 개발 중입니다. ${t[k] - S.turn}달 뒤에 끝납니다.`);
  const o = S.offs.filter(o => o.st === 'serve' && o.f === S.player && o.army == null && !o.done).sort((p, q) => q.int - p.int)[0];
  if (!o) return staffSay('개발을 맡을 장수가 없습니다. 다음 달에 다시 여쭙겠습니다.');
  if (F(S.player).gold < DEV[k].cost) return staffSay(`금이 모자랍니다. ${UT[k].n} 개발에는 금 ${fmt(DEV[k].cost)}이 듭니다.`);
  const mo = Math.max(1, DEV[k].m - (o.int >= 90 ? 1 : 0));
  staffCard(`${UT[k].n} 개발`, `<b>${esc(o.name)}</b>(지력 ${o.int})에게 ${esc(UT[k].n)} 개발을 맡기시겠습니까? 금 ${fmt(DEV[k].cost)}, 약 ${mo}달. 지력이 높을수록 빨리 끝납니다.<span class="sc"> ${esc(UT[k].rec)} — 성능 수치는 게임 설정.</span>`, `${o.name}에게 ${UT[k].n} 개발을 맡길까요? 금 ${fmt(DEV[k].cost)}, 약 ${mo}달입니다.`,
    [{ t: '그렇게 해', kw: 'ok', f: () => { F(S.player).gold -= DEV[k].cost; o.done = true; techOf(S.player)[k] = S.turn + mo; staffSay(`명 받았습니다. ${o.name}이 ${UT[k].n}를 만듭니다. 약 ${mo}달. 충성!`); } }, { t: '그만두자', kw: 'no' }]);
  showEventsSoon();
}
function techMonth() { const t = techOf(S.player); for (const k of Object.keys(DEV)) if (t[k] === S.turn) { evq(`${UT[k].n} 완성`, `<p>${esc(UT[k].n)} 개발이 끝났습니다. 이제 「${esc(UT[k].n)} 내보내」라고 하시면 성에서 ${esc(UT[k].n)} 부대가 나갑니다.</p><p class="sc">${esc(UT[k].rec)}</p>`); EV[EV.length - 1].say = `장군님, ${UT[k].n} 개발이 끝났습니다.`; } }
function deploySiege(k, c) {
  const t = techOf(S.player); if (t[k] == null || t[k] > S.turn) { devAsk(k); return; }
  c = c || fCities(S.player).filter(x => x.troops >= 2500).sort((x, y) => { const e = z => Math.min(...S.cities.filter(w => w.owner && atWar(S.player, w.owner)).map(w => hdist(CITY_HEX[z.id], CITY_HEX[w.id]))); return e(x) - e(y); })[0];
  if (!c || c.troops < 2000) return staffSay(`${UT[k].n}를 끌고 나갈 병력이 있는 성이 없습니다.`);
  const o = S.offs.filter(o => o.st === 'serve' && o.f === S.player && o.city === c.id && o.army == null && !o.done).sort((p, q) => q.int - p.int)[0];
  const a = makeArmy(S.player, c, o ? [o] : [], 1000); a.ut = k; a.label = `${c.name} ${UT[k].n}`;
  const tgt = S.cities.filter(w => w.owner && atWar(S.player, w.owner)).sort((x, y) => hdist(CITY_HEX[c.id], CITY_HEX[x.id]) - hdist(CITY_HEX[c.id], CITY_HEX[y.id]))[0];
  refresh(); staffSay(`명 받았습니다. ${c.name}에서 ${UT[k].n} 부대 1,000이 나갑니다.${tgt ? ` 가장 가까운 적 성은 ${tgt.name}입니다. 「${UT[k].n} 앞으로」 하시면 그리 갑니다.` : ''} 충성!`);
  return a;
}
/* 진형 말: 「궁병 뒤로」「충차 앞으로」「창병 앞으로」 */
function formation(h) {
  const kind = /궁병|활/.test(h) ? ['궁', '궁기'] : /충차/.test(h) ? ['충차'] : /발석/.test(h) ? ['발석'] : /창병/.test(h) ? ['창'] : /검병/.test(h) ? ['검'] : /기병|개마/.test(h) ? CAV : null;
  if (!kind) return null;
  const back = /(뒤로|물러|빠져|후퇴)/.test(h), fwd = /(앞으로|전진|나가|붙어)/.test(h); if (!back && !fwd) return null;
  const arms = fArmies(S.player).filter(a => kind.includes(utA(a))); if (!arms.length) return `${UT[kind[0]].n} 부대가 없습니다.`;
  let n = 0;
  for (const a of arms) {
    const enemies = [...S.armies.filter(b => atWar(a.f, b.f)).map(b => b.q), ...S.cities.filter(c => c.owner && atWar(a.f, c.owner)).map(c => CITY_HEX[c.id])];
    if (!enemies.length) continue; const near = enemies.sort((x, y) => hdist(a.q, x) - hdist(a.q, y))[0];
    if (fwd) { a.dest = near; a.path = findPath(a.q, near) || []; aLog(a, '총재 명', '진형 「앞으로」'); n++; continue; }
    const home = nearestCity(S.player, a.q); if (!home) continue; const p = findPath(a.q, CITY_HEX[home.id]) || [];
    const step = p.find(x => hdist(x, near) >= 2) ?? p[0]; if (step == null) continue; a.dest = step; a.path = findPath(a.q, step) || []; aLog(a, '총재 명', '진형 「뒤로」'); n++;
  }
  return n ? `명 받았습니다. ${UT[kind[0]].n} ${n}부대를 ${fwd ? '앞으로 내보냅니다' : '뒤로 물려 두 칸 거리를 둡니다'}. 충성!` : '움직일 곳이 마땅치 않습니다.';
}
function utChange(a, k) {
  const c = S.cities.find(c => c.owner === S.player && CITY_HEX[c.id] === a.q);
  if (!c) return '병종은 우리 성 안에 있을 때만 바꿀 수 있습니다.';
  if ((k === '충차' || k === '발석') && !(techOf(S.player)[k] <= S.turn)) return `${UT[k].n}는 먼저 개발해야 합니다.`;
  if (k === '개마' && a.f !== 'goguryeo') return '개마무사는 고구려 군만 꾸릴 수 있습니다(게임 설정).';
  a.ut = k; refresh(); return `명 받았습니다. ${a.label || '이 부대'}를 ${ro(UT[k].n)} 꾸렸습니다.`;
}
function unitHelp() {
  evq('병종 안내', `<ul class="log">${Object.values(UT).map(u => `<li><b>${esc(u.n)}</b>${u.rec ? ` <span class="sc">— 기록: ${esc(u.rec)}</span>` : ''}</li>`).join('')}</ul><b>규칙</b><ul class="log">${UT_RULE.map(([r, w]) => `<li>${esc(r)} <span class="sc">[${esc(w)}]</span></li>`).join('')}</ul><p class="sc">말: 「궁병 뒤로」「충차 앞으로」「충차 개발해」「충차 내보내」, 부대를 고르고 「궁병으로 바꿔」.</p>`);
  EV[EV.length - 1].say = '병종 안내입니다. 백제 검병이 가장 세고, 궁병은 두 칸 떨어져 쏩니다. 충차와 발석차는 먼저 개발해야 합니다.'; showEventsSoon();
}
/* ───── 성 둘레 칸 가꾸기 (1227m, 규칙만 — 그림은 그래픽 판이 S.tile을 읽어 그림) ─────
   S.tile[칸] = { farm: 나라, road: 1 }. 「개간해」 = 농부가 그 성 땅의 빈 들판 한 칸을 밭으로. 밭 한 칸 = 9월 추수 군량 +400.
   「길 닦아 (어디로)」 = 그 성에서 그쪽으로 길 4칸, 길 위는 이동 비용 0.5. 적군이 밟고 지나가면 밭이 망가짐(길은 남음) */
function tileOf(i) { S.tile = S.tile || {}; return S.tile[i] || (S.tile[i] = {}); }
function cityLand(c) { const out = []; for (let i = 0; i < N; i++) if (REG[i] === c.k && S.tOwn[i] === c.owner && T[i] >= 2 && CITY_HEX[c.id] !== i) out.push(i); return out; }
function farmCount(c) { return S.tile ? cityLand(c).filter(i => S.tile[i]?.farm === c.owner).length : 0; }
function addFarm(c) {
  const land = cityLand(c).filter(i => !S.tile?.[i]?.farm).sort((a, b) => (T[b] === 2 || T[b] === 5) - (T[a] === 2 || T[a] === 5) || hdist(a, CITY_HEX[c.id]) - hdist(b, CITY_HEX[c.id]));
  if (!land.length) return null; const i = land[0]; tileOf(i).farm = c.owner; return i;
}
function buildRoad(c, to) {
  const me = F(c.owner); if (me.gold < 100) return '금이 모자랍니다 (길 닦기에 금 100).';
  const p = findPath(CITY_HEX[c.id], to) || []; const steps = p.filter(i => T[i] >= 2 && !S.tile?.[i]?.road).slice(0, 4);
  if (!steps.length) return '그쪽으로는 더 닦을 땅길이 없습니다.';
  me.gold -= 100; for (const i of steps) tileOf(i).road = 1; refresh();
  return `명 받았습니다. ${c.name}에서 농부들이 길 ${steps.length}칸을 닦았습니다. 그 길 위로는 군사가 빨리 움직입니다.`;
}
function ruinFarm(a, i) {
  const t = S.tile?.[i]; if (!t?.farm || t.farm === a.f || !atWar(a.f, t.farm)) return;
  const owner = t.farm; delete t.farm;
  if (owner === S.player || a.f === S.player) news(`${F(a.f).n}군이 ${F(owner).n}의 밭을 짓밟았습니다.`);
}
const roadCost = (i, c) => (typeof S !== 'undefined' && S && S.tile && S.tile[i]?.road && T[i] >= 2) ? Math.min(c, .5) : c;

/* ───── 해상전 뼈대 (1227m) ─────
   두 부대가 모두 바다 칸이면 배끼리 싸움. 배 수 = 병력 150명에 한 척(a.ships가 있으면 그 수).
   좁은 물목(바다 칸인데 둘레 땅이 셋 이상)에서는 한 번에 맞붙는 배가 적어 작은 함대가 큰 함대를 막을 수 있음.
   물목에서 수군 특기 장수는 물때(조류)를 읽어 1.3배. 불화살은 바다에서 더 셈. 수치는 게임 설정. */
const NAVAL_NOTE = '명량(1597): 장계에 「전선이 아직 열두 척」, 싸움 날엔 13척으로 흔히 셈. 적선 수는 자료마다 다름(133척이 흔한 설, 330척·31척 주장도 있음). 게임 수치는 설정.';
const shipsOf = sd => sd.army?.ships ?? Math.max(1, Math.round(sd.troops / 150));
const narrowAt = q => T[q] < 2 && NBS[q].filter(j => T[j] >= 2).length >= 3;
function navalMod(A, D, q, log) {
  if (T[q] >= 2 || !A.army || !D.army) return null;
  const nar = narrowAt(q), sa = shipsOf(A), sd = shipsOf(D);
  log.push(`⚓ 해상전 — 배 ${sa}척 대 ${sd}척${nar ? ' · 좁은 물목' : ''}`);
  const out = { wide: nar ? 1 : 3, mA: 1, mD: 1 };
  for (const [s, k, mine, theirs] of [[A, 'mA', sa, sd], [D, 'mD', sd, sa]]) {
    const adm = s.offs.filter(o => o.sk === '수군' || o.sk === '학익').sort((x, y) => y.lead - x.lead)[0];
    if (nar && adm) { const t = adm.lead >= 90 ? 1.6 : 1.3; out[k] *= t; log.push(`🌊 ${adm.name}: 물때를 읽었다 (조류 ×${t})`); }
    if (nar && mine > theirs * 2) { const c = Math.max(.65, 1 - .04 * (mine / theirs - 1)); out[k] *= c; log.push(`${F(s.f).n}: 좁은 물목에 배가 엉킴`); }
  }
  return out;
}
function battle(A, D) { // A 공격 쪽, D 수비 쪽 (sideOf 결과)
  const log = [], q = D.q;
  const a0 = A.troops, d0 = D.troops;
  if (A.offs.some(o => o.sk === '인덕')) A.morale = Math.min(100, A.morale + 10);
  if (D.offs.some(o => o.sk === '인덕')) D.morale = Math.min(100, D.morale + 10);
  const tA = terrMod(A, D, q, false), tD = terrMod(D, A, q, true);
  if (tA.tags.length) log.push(`${F(A.f).n}: ${[...new Set(tA.tags)].join('·')}!`);
  if (tD.tags.length) log.push(`${D.f ? F(D.f).n : '수비군'}: ${[...new Set(tD.tags)].join('·')}!`);
  const fa = offFactor(A), fd = offFactor(D);
  const nv = navalMod(A, D, q, log); // 해상전 (1227m)
  const tx = tactics(A, D, q, log); A.troops = Math.max(0, A.troops - tx.hitA); D.troops = Math.max(0, D.troops - tx.hitD); // 전법 (1227k)
  // 일기토
  if (A.offs.length && D.offs.length && Math.random() < .35) {
    const x = A.offs.reduce((p, o) => o.war > p.war ? o : p), y = D.offs.reduce((p, o) => o.war > p.war ? o : p);
    const sx = x.war + (x.sk === '일기' ? 8 : 0) + rnd(-14, 14), sy = y.war + (y.sk === '일기' ? 8 : 0) + rnd(-14, 14);
    const w = sx >= sy ? x : y, l = w === x ? y : x;
    log.push(`⚔ 일기토: ${x.name} 대 ${y.name} — ${w.name}의 승리`);
    if (w === x) { A.morale = Math.min(100, A.morale + 15); D.morale -= 15; } else { D.morale = Math.min(100, D.morale + 15); A.morale -= 15; }
    l.hurt = 1;
  }
  for (let r = 0; r < 3 && A.troops > 0 && D.troops > 0; r++) {
    let pa = A.troops * fa * tA.m * (.6 + A.morale / 250) * tx.mA * (nv?.mA || 1), pd = D.troops * fd * tD.m * (.6 + D.morale / 250) * tx.mD * (nv?.mD || 1);
    if (r === 0 && T[q] >= 2 && A.offs.some(o => o.sk === '돌격')) { pa *= 1.35; if (!tx.skills.some(k => k.f === A.f && k.name === '돌격')) log.push(`${F(A.f).n} 돌격`); }
    if (r === 0 && T[q] >= 2 && D.offs.some(o => o.sk === '돌격') && !D.isCity) pd *= 1.2;
    // 싸움터 너비: 좁은 산길·고개에서는 대군이 한꺼번에 싸우지 못한다
    const wide = nv ? nv.wide : T[q] >= 3 ? 2 : 3;
    const fA = Math.min(1, wide * D.troops / Math.max(1, A.troops)), fD = Math.min(1, wide * A.troops / Math.max(1, D.troops));
    let da = pd * fD * .055 * rnd(.85, 1.15), dd = pa * fA * .055 * rnd(.85, 1.15);
    for (const [S1, S2, isA] of [[A, D, true], [D, A, false]]) {
      const sm = S1.offs.find(o => o.int >= 85 && (o.sk === '신산' || o.int >= 92));
      if (sm && T[q] >= 2 && Math.random() < .28) { const x = S2.troops * .07; if (isA) dd += x; else da += x; log.push(`🔥 ${sm.name}의 화계`); }
    }
    A.troops = Math.max(0, A.troops - da / tA.red); D.troops = Math.max(0, D.troops - dd / tD.red);
  }
  A.troops = Math.round(A.troops); D.troops = Math.round(D.troops);
  const la = a0 - A.troops, ld = d0 - D.troops;
  const aWin = D.troops <= 0 || (ld / Math.max(1, d0)) > (la / Math.max(1, a0)) * 1.05;
  A.morale = Math.max(10, Math.min(100, A.morale + (aWin ? 8 : -12)));
  D.morale = Math.max(10, Math.min(100, D.morale + (aWin ? -12 : 8)));
  return { log, aWin, a0, d0, la, ld, skills: tx.skills };
}
function applySide(sd) {
  if (sd.isCity) { sd.city.troops = sd.troops; return; }
  sd.army.troops = sd.troops; sd.army.morale = sd.morale;
}
const reports = [];
function fight(a, target) { // a 부대가 target(부대 또는 성)을 침
  a.peak = Math.max(a.peak || 0, a.troops); if (target.army !== undefined || target.offs) target.peak = Math.max(target.peak || 0, target.troops || 0);
  const A = sideOf({ army: a });
  const D = target.troops !== undefined && target.k !== undefined ? sideOf({ isCity: true, city: target }) : sideOf({ army: target });
  { const tq = D.isCity ? CITY_HEX[D.city.id] : D.army.q; A.joint = S.armies.filter(b => b !== a && b.f === a.f && hdist(b.q, tq) <= 1 && b.troops >= 500).length; } // 옆에 붙은 우리 부대 = 합동 공격
  if (D.isCity) D.city.def = Math.max(0, D.city.def - 60);
  if (D.isCity && utA(a) === '충차') D.city.def = Math.max(0, D.city.def - 150); // 충차: 성벽만 크게 // 성벽 내구: 0이 되면 병력이 남아도 점령
  const r = battle(A, D);
  applySide(A); applySide(D);
  const rep = { aid: a.id, did: D.army?.id, af: A.f, df: D.f, an: A.offs.map(o => o.name), dn: D.offs.map(o => o.name), a0: r.a0, d0: r.d0, a1: A.troops, d1: D.troops, log: r.log, aWin: r.aWin, where: D.isCity ? cname(D.city) : null, captured: false, extra: [], skills: r.skills || [], q: D.isCity ? CITY_HEX[D.city.id] : D.army?.q };
  if (D.isCity) { rep.cityId = D.city.id; }
  for (const sk of rep.skills) if (sk.name === '일기당천') ibuScene(sk);
  if (A.f === S.player || D.f === S.player || V.vis?.[a.q]) (V.siege = V.siege || []).push({ hex: D.isCity ? CITY_HEX[D.city.id] : a.q, hex2: D.isCity ? null : D.army?.q, city: D.isCity, af: A.f, df: D.f, turn: S.turn, t: performance.now(), rep });
  bondUp(A.offs, rep); bondUp(D.offs, rep);
  // 결과 처리
  if (D.isCity && (D.troops <= 0 || D.city.def <= 0) && A.troops >= 250) { if (D.city.def <= 0 && D.troops > 0) rep.extra.push('성벽이 무너져 성이 떨어졌습니다.'); captureCity(D.city, a, rep); }
  if (!D.isCity && D.troops < 250) { destroyArmy(D.army, A.f, rep); if (a.f === S.player && A.troops >= 250) { if (a.dest === D.army.q || a.dest === a.q) { a.dest = null; a.path = []; } winHome(a, '적 부대를 무찌름'); } }
  if (A.troops < 250) { destroyArmy(a, D.f, rep); if (!D.isCity && D.army && D.army.f === S.player && S.armies.includes(D.army)) winHome(D.army, '쳐들어온 적 부대를 무찌름'); }
  else if (!r.aWin && A.troops < r.a0 * .35) { a.path = []; a.dest = null; aLog(a, '싸움', '싸움에서 크게 져서 멈춤'); rep.extra.push(`${F(a.f).n}군이 물러났습니다.`); }
  // 이야기 사건 훅
  storyBattle(rep);
  if (typeof staffFight === 'function') staffFight(rep, a);
  if (window.__hdLog) window.__hdLog.push({ af: rep.af, df: rep.df, an: rep.an.join(','), dn: rep.dn.join(','), a0: rep.a0, d0: rep.d0, a1: rep.a1, d1: rep.d1, aWin: rep.aWin, turn: S.turn });
  if (rep.af === S.player || rep.df === S.player) { reports.push(rep); if (rep.q != null) { V.lastWarQ = S.lastWarQ = rep.q; V.lastWarN = S.lastWarN = rep.where || ''; } }
  else if (rep.where && (met(S.player, rep.af) || met(S.player, rep.df))) news(`${F(rep.af).n} → ${rep.where}: ${rep.captured ? '함락' : '공방'}`);
  if (V.sound && (rep.af === S.player || rep.df === S.player)) drum();
  return rep;
}
function destroyArmy(a, byF, rep) {
  for (const oid of a.offs) {
    const o = offById(oid); o.army = null;
    if (byF && Math.random() < .35) capture(o, byF, a.q, rep);
    else { const home = nearestCity(a.f, a.q); if (home) o.city = home.id; else { o.st = 'free'; o.f = null; o.city = S.cities[REG[a.q] >= 0 ? REG[a.q] : 0].id; o.fd = []; } }
  }
  S.armies = S.armies.filter(x => x !== a);
  rep?.extra.push(`${F(a.f).n}의 부대가 무너졌습니다.`);
  checkRuler(a.f);
}
function capture(o, byF, q, rep) {
  if (!byF) { o.st = 'free'; o.f = null; o.fd = []; o.city = S.cities[REG[q] >= 0 ? REG[q] : 0].id; return; }
  o.prev = o.f; o.st = 'pris'; o.f = byF; o.army = null; o.pm = 0;
  const c = nearestCity(byF, q); o.city = c ? c.id : null;
  rep?.extra.push(`${eul(o.name)} 사로잡았습니다.`);
  if (byF === S.player && o.name === '관창' && S.sid === 's660' && !S.ev.gwan) { S.ev.gwan = 1; S.ev.queue = S.ev.queue || []; S.ev.queue.push('gwanchang'); }
  checkRuler(o.prev);
}
function nearestCity(f, q) { let b = null, bd = 1e9; for (const c of fCities(f)) { const d = hdist(q, CITY_HEX[c.id]); if (d < bd) { bd = d; b = c; } } return b; }
function checkRuler(f) {
  if (!f || !F(f).alive) return;
  const r = ruler(f);
  if (r && r.st === 'serve' && r.f === f) return;
  const cand = fOffs(f).sort((a, b) => (b.lead + b.int + b.pol) - (a.lead + a.int + a.pol))[0];
  if (cand) { F(f).ruler = cand.id; news(`${F(f).n}의 새 주인은 ${cand.name}입니다.`); }
}
function captureCity(c, a, rep) { if (a && a.f === S.player && S.advT && S.advT[c.id] != null) { S.advWin = (S.advWin || 0) + 1; delete S.advT[c.id]; }
  const old = c.owner, caught = [];
  for (const o of S.offs.filter(o => o.st === 'serve' && o.f === old && o.city === c.id && o.army == null)) {
    const esc2 = old && fCities(old).filter(x => x !== c);
    if (esc2 && esc2.length && Math.random() < (a.f === S.player ? .3 : .55)) { const n = nearestCity(old, CITY_HEX[c.id]); o.city = (n === c ? esc2[0] : n).id; rep.extra.push(`${eun(o.name)} 달아났습니다.`); }
    else { capture(o, a.f, CITY_HEX[c.id], rep); caught.push(o); }
  }
  if (c.owner === S.player && a.f !== S.player && (c.def >= 500 || CITY_HEX && fCities(S.player).length <= 8)) (S.gag ||= {}).bigLost = S.turn; // 1230o 감동 장면 대신 때
  c.owner = a.f; c.troops = a.troops; c.def = Math.max(a.f === S.player ? 150 : 250, c.def); c.capT = S.turn;
  if (a.f === S.player) talentOnCapture(c, old, caught, rep);
  try { cultCapture(c, old, a.f); } catch (e) { logErr('cult', e); }
  for (const oid of a.offs) { const o = offById(oid); o.army = null; o.city = c.id; }
  S.armies = S.armies.filter(x => x !== a);
  for (let i = 0; i < N; i++) if (REG[i] === c.k) S.tOwn[i] = a.f;
  V.dirtyT = true;
  rep.captured = true; rep.extra.unshift(`${eul(cname(c))} 차지했습니다.`);
  news(`${iga(F(a.f).n)} ${eul(cname(c))} 차지했습니다.`);
  if (old) {
    checkRuler(old);
    if (!fCities(old).length) eliminate(old, a.f);
  }
  if (a.f === S.player) { S.ev.capt = (S.ev.capt || 0) + 1; storyCapture(c, old); }
}
function eliminate(f, byF) {
  F(f).alive = false;
  for (const a of fArmies(f)) destroyArmy(a, byF, null);
  for (const o of S.offs.filter(o => o.f === f)) { if (o.st === 'pris') { o.st = 'free'; o.f = null; o.fd = []; } else if (o.st === 'serve') { o.st = 'free'; o.f = null; o.fd = []; o.city = o.city || cityById(S.cities[0].id).id; } }
  news(`${iga(F(f).n)} 멸망했습니다.`);
  if (f === S.player) S.over = 'lose';
  else if (met(S.player, f)) (S.ev.queue = S.ev.queue || []).push('fall:' + f);
}
function terrRatio(c) { let own = 0; for (let i = 0; i < N; i++) if (REG[i] === c.k && S.tOwn[i] === c.owner) own++; return own / REG_N[c.k]; }

/* ───────── 이동 ───────── */
function moveArmy(a) {
  if (a.f === S.player) { const L = a.hist?.[a.hist.length - 1]; if (!L ? a.dest != null : L.to !== a.dest) aLog(a, null);
    if (a.atk != null) { const c = cityById(a.atk); if (!c || c.owner === S.player || !c.owner || !atWar(c.owner, S.player)) { a.atk = null; if (a.dest === CITY_HEX[c?.id]) { a.dest = null; a.path = []; } winHome(a, c && c.owner === S.player ? `목표 ${c.name}${(c.name.charCodeAt(c.name.length - 1) - 0xAC00) % 28 ? '이' : '가'} 이미 우리 성이 됨` : `목표 ${c ? c.name : '성'}${c && (c.name.charCodeAt(c.name.length - 1) - 0xAC00) % 28 ? '과' : '와'} 더 싸우지 않게 됨`); } } }
  a.anim = [a.q];
  if (confOn(a)) return; // 혼란: 이번 달은 못 움직임
  rangedFire(a); // 궁병·발석차: 두 칸 밖에서 먼저 쏨
  if (!a.path?.length && a.dest != null && a.dest !== a.q) a.path = findPath(a.q, a.dest) || [];
  let mp = 8 + (a.offs.some(i => offById(i).sk === '신속') ? 4 : 0) + utMove(a), first = true;
  while (a.path.length && S.armies.includes(a)) {
    const nx = a.path[0], cost = seaCost(a, nx, tcost(nx));
    if (cost > mp && !first) break;
    first = false;
    const en = S.armies.find(b => b.q === nx && b.f !== a.f && atWar(a.f, b.f)) || S.armies.find(b => b.q === nx && b.f !== a.f);
    const c = cityAt(nx);
    /* 1229e 총재 「외국 배가 성을 막으면 우리 병사가 못 지나가네」: 싸우지 않는 나라의 부대·성이 길에 있으면 비켜 가고, 비켜 갈 길이 없으면 지나간다(멈춰 서지 않음) */
    const pass = (en && !atWar(a.f, en.f)) || (!en && c && c.owner !== a.f && !atWar(a.f, c.owner));
    if (pass && nx !== a.dest) {
      if (!a.detour) { a.detour = 1; const av = new Set(S.armies.filter(b => b.f !== a.f && !atWar(a.f, b.f)).map(b => b.q)); for (const cc of S.cities) if (cc.owner !== a.f && !atWar(a.f, cc.owner)) av.add(CITY_HEX[cc.id]); const alt = a.dest != null ? findPath(a.q, a.dest, av) : null; if (alt && alt.length && alt[0] !== nx && !av.has(alt[0])) { a.path = alt; continue; } }
      a.q = nx; a.path.shift(); mp -= cost; a.anim.push(nx); if (mp <= 0) break; continue;
    }
    if (a.auto && ((en && atWar(a.f, en.f)) || (!en && c && c.owner !== a.f && atWar(a.f, c.owner)))) { a.path = []; a.dest = null; aLog(a, '자동', '자동 수색대가 적을 만나 멈춤'); break; } /* 자동 수색대는 싸우지 않고 비켜 감 */
    if (en) { if (atWar(a.f, en.f)) { if (met(a.f, en.f) || true) { S.met[relKey(a.f, en.f)] = 1; fight(a, en); } } else a.path = []; break; }
    if (c && c.owner !== a.f) { if (atWar(a.f, c.owner)) { if (c.owner) S.met[relKey(a.f, c.owner)] = 1; fight(a, c); } else a.path = []; break; }
    a.q = nx; a.path.shift(); mp -= cost; a.anim.push(nx); ruinFarm(a, nx);
    const t = S.tOwn[nx];
    if (T[nx] >= 2 && t !== a.f && atWar(a.f, t)) { S.tOwn[nx] = a.f; V.dirtyT = true; }
    if (c && c.owner === a.f && !a.path.length && a.dest === nx) { mergeInto(a, c); break; }
    if (mp <= 0) break;
  }
  a.detour = 0;
  if (!a.path.length && a.dest === a.q) a.dest = null;
}
function mergeInto(a, c) {
  c.troops += a.troops;
  for (const oid of a.offs) { const o = offById(oid); o.army = null; o.city = c.id; }
  S.armies = S.armies.filter(x => x !== a);
  if (V.sel?.army === a.id) V.sel = { city: c.id };
}

/* ───────── 경제 ───────── */
// 보급망: 성에서 출발해 같은 세력 땅으로 이어진 칸들 (달마다 새로 계산)
function supplyNet(f) {
  const seen = new Uint8Array(N), q = [];
  for (const c of fCities(f)) { const h = CITY_HEX[c.id]; seen[h] = 1; q.push(h); }
  while (q.length) { const h = q.pop(); for (const j of NBS[h]) if (!seen[j] && (S.tOwn[j] === f || T[j] < 2)) { seen[j] = 1; if (S.tOwn[j] === f) q.push(j); } }
return seen;
}
function supplied(a) {
  if (T[a.q] < 2) return true; // 바다 위 수군은 배로 보급
  const net = supplyNet(a.f); if (net[a.q]) return true;
  return NBS[a.q].some(j => net[j] && S.tOwn[j] === a.f);
}
function economy() {
  for (const f of S.order) {
    const fa = F(f); if (!fa.alive) continue;
    let g = 0, fo = 0, up = 0;
    for (const c of fCities(f)) { const r = terrRatio(c) * minMul(c); g += c.comm * r / 4; fo += c.agri * r / 2.4; up += c.troops; c.def = Math.min(999, c.def + 15); }
    for (const a of fArmies(f)) up += a.troops * 1.3;
    const harvest = S.month === 9 ? 6 : .5; // 곡식은 가을에 거둔다(한 해 몫의 절반 이상이 9월)
    const winter = S.month === 12 || S.month <= 2;
    fa.gold += Math.round(g); fa.food += Math.round(fo * harvest - up / 110 * (winter ? 1.25 : 1));
    if (S.month === 9) { const fm = fCities(f).reduce((s2, c) => s2 + farmCount(c), 0); if (fm) { fa.food += fm * 400; if (f === S.player) news(`밭 ${fm}칸에서 추수한 군량 +${fmt(fm * 400)}`); } }
    for (const a of fArmies(f)) { // 보급선: 우리 성에서 우리 땅으로 이어져 있어야 군량이 닿는다. 끊기면 사기가 꺾이고 병사가 흩어진다
      const was = a.cut; a.cut = !supplied(a);
      if (a.cut) { a.troops = Math.round(a.troops * (winter ? .95 : .97)); a.morale = Math.max(10, a.morale - 8); if (f === S.player && !was) news(`${a.label || '우리 부대'}의 보급선이 끊겼습니다.`); }
      else if (winter && S.tOwn[a.q] !== f) a.morale = Math.max(10, a.morale - 2);
    }
    if (S.sid === 's660' && f === 'baekje' && fa.food > 0) { // 백제 상시 동원: 성마다 달마다 병사가 모이고, 보급이 닿는 부대는 다친 병사가 돌아온다
      for (const c of fCities(f)) c.troops = Math.min(60000, c.troops + 600);
      for (const a of fArmies(f)) if (!a.cut) a.troops = Math.max(a.troops, Math.min(a.peak || a.troops, Math.round(a.troops * 1.06 + 150)));
    }
    if (f === S.player && fa.food >= 0) { const fo2 = foodOutlook(f); if (fo2.net < 0 && fo2.months <= 3 && STAFF.foodNews !== S.turn) { STAFF.foodNews = S.turn; news(`군량 ${fmt(fa.food)} — 달마다 ${fmt(-fo2.net)}씩 줄어 ${koCnt(fo2.months)} 달 뒤 바닥납니다.`); } }
    if (fa.food < 0) { fa.food = 0; for (const a of fArmies(f)) { a.troops = Math.round(a.troops * .92); a.morale = Math.max(10, a.morale - 10); } for (const c of fCities(f)) c.troops = Math.round(c.troops * .97); if (f === S.player) news('군량이 바닥났습니다. 굶주린 병사들이 달아나고 사기가 무너집니다.'); }
  }
  for (const c of S.cities) if (!c.owner) c.troops = Math.min(5000, c.troops + 60);
  for (const o of S.offs) {
    o.done = false; o.hurt = 0;
    if (o.st === 'pris') { o.pm = (o.pm || 0) + 1; }
  }
  prisonMonth(); recruitMonth(); envoyMonth(); try { DIP.month(); } catch (e) { logErr('dipMonth', e); } try { sageMonth(); } catch (e) { logErr('sage', e); } try { conteMonth(); } catch (e) { logErr('conte', e); } techMonth(); try { cultMonth(); } catch (e) { logErr('cultMonth', e); } try { gwanMonth(); } catch (e) { logErr('gwanMonth', e); } try { spyMonth(); templeMonth(); refugeeMonth(); } catch (e) { logErr('spyMonth', e); } try { hongMonth(); } catch (e) { logErr('hongMonth', e); } try { baksaMonth(); } catch (e) { logErr('baksaMonth', e); } try { dojoMonth(); } catch (e) { logErr('dojoMonth', e); } try { tradeMonth(); } catch (e) { logErr('tradeMonth', e); }
  for (const [k, r] of Object.entries(S.rel)) if (r.s === 'peace' && r.t) { r.t--; if (r.t <= 0) { r.s = 'war'; const [a, b] = k.split('|'); if (a === S.player || b === S.player) news(`${gwa(F(a === S.player ? b : a).n)}의 휴전이 끝났습니다.`); } }
}

/* ───────── AI ───────── */
function aiTurn(f) {
  const fa = F(f); if (!fa.alive) return;
  aiArmies(f);
  const cities = fCities(f);
  const busy = new Set(fArmies(f).map(a => a.dest));
  for (const c of cities) {
    const idle = S.offs.filter(o => o.st === 'serve' && o.f === f && o.city === c.id && o.army == null && !o.done);
    // 포로
    for (const p of S.offs.filter(o => o.st === 'pris' && o.f === f && o.city === c.id)) {
      const ours = p.prev === S.player; // 우리 장수는 오래 버팀 → 되찾을 시간 (1227j)
      if (Math.random() < (ours ? .06 : .3) + (ruler(f)?.sk === '인덕' ? .15 : 0) * (ours ? .3 : 1) && p.id !== F(p.prev)?.ruler) { p.st = 'serve'; p.prev = null; if (ours) adoptOff(p); if (ours) news(`갇혀 있던 ${p.name} 장군이 끝내 ${F(f).n}에 몸을 맡겼습니다.`); }
      else if (p.pm > (ours ? 10 : 3)) { if (ours) releasePris(p); else { p.st = 'free'; p.f = null; p.fd = []; } }
    }
    if (!idle.length) continue;
    idle.sort((a, b) => b.pol - a.pol);
    // 출진
    const enemyNear = S.armies.some(a => atWar(a.f, f) && hdist(a.q, CITY_HEX[c.id]) <= 3);
    const armies = fArmies(f).length;
    if (!enemyNear && fa.food > 3000 && c.troops >= 6500 && armies < Math.max(1, Math.ceil(cities.length / 3)) && Math.random() < .55) {
      const tgt = pickTarget(f, c, busy);
      if (tgt) {
        const offs = idle.slice().sort((a, b) => (b.lead + b.war) - (a.lead + a.war)).slice(0, Math.min(3, idle.length));
        const troops = Math.round(c.troops * .7 / 100) * 100;
        const a = makeArmy(f, c, offs, troops);
        a.dest = CITY_HEX[tgt.id]; a.path = findPath(a.q, a.dest) || []; aLog(a, '맡김', `${tgt.name} 공격(맡긴 성의 판단)`);
        if (!a.path.length) { mergeInto(a, c); } else busy.add(a.dest);
        continue;
      }
    }
    // 내정
    const o = idle[0];
    if (fa.gold > 150 && fa.food > 6000 && c.troops < 9000 + cities.length * 300) { doRecruit(c, o); }
    else if (fa.gold > 80) { if (fa.food < 8000 || c.agri < c.comm) doDevelop(c, o, 'agri'); else doDevelop(c, o, 'comm'); }
    if (idle[1] && Math.random() < .12) doSearch(c, idle[1], true);
  }
  // 외교: 오래 싸운 이웃과 휴전
  if (Math.random() < .04) {
    const others = S.order.filter(g => g !== f && g !== S.player && F(g).alive && met(f, g) && rel(f, g) === 'war');
    if (others.length) { const g = others[(Math.random() * others.length) | 0]; setRel(f, g, 'peace', 10); }
  }
}
function aiArmies(f) {
  const busy = new Set(fArmies(f).map(a => a.dest));
  for (const a of fArmies(f)) {
    if (a.path?.length || (a.dest != null && a.dest !== a.q)) continue;
    // 가까운 적 부대가 있으면 그쪽으로
    const foe = S.armies.find(b => b.f !== a.f && atWar(a.f, b.f) && met(a.f, b.f) && hdist(a.q, b.q) <= 4 && b.troops < a.troops * 1.3);
    if (foe) { a.dest = foe.q; a.path = findPath(a.q, foe.q) || []; aLog(a, '맡김', '가까운 적 부대를 침'); continue; }
    const tgt = pickTarget(f, { troops: a.troops / .7 }, busy, a.q);
    if (tgt) { a.dest = CITY_HEX[tgt.id]; a.path = findPath(a.q, a.dest) || []; aLog(a, '맡김', `${tgt.name} 공격(맡긴 판단)`); busy.add(a.dest); continue; }
    const home = nearestCity(f, a.q); if (home) { a.dest = CITY_HEX[home.id]; a.path = findPath(a.q, a.dest) || []; aLog(a, '맡김', '할 일이 없어 가까운 성으로'); }
  }
}
function pickTarget(f, c, busy, from) {
  const q = from ?? CITY_HEX[c.id]; let best = null, bs = 0;
  for (const t of S.cities) {
    if (t.owner === f || busy.has(CITY_HEX[t.id])) continue;
    if (t.owner && (!met(f, t.owner) || !atWar(f, t.owner))) continue;
    const d = hdist(q, CITY_HEX[t.id]); if (d > (t.owner ? 16 : 12)) continue;
    const def = t.troops * (1 + t.def / 1500) * (t.owner ? 1 : .7);
    const s = (c.troops * .7) / (def + 1) - d * .02;
    if (s > 1.1 && s > bs) { bs = s; best = t; }
  }
  return best;
}
function makeArmy(f, c, offs, troops) {
  const a = { id: S.nid++, f, offs: offs.map(o => o.id), troops, morale: 80, q: CITY_HEX[c.id], path: [], dest: null, anim: [] };
  c.troops -= troops; offs.forEach(o => { o.army = a.id; o.city = null; o.done = true; });
  a.ut = utOf(offs[0], f);
  if (!offs.length) { a.bujang = 1; a.label = `${c.name} 부장`; } // 장수가 없으면 부장이 이끈다 (장수보다 약함)
  S.armies.push(a); return a;
}
/* 부대 행선 기록 (1230d, 총재 「지난번에 여기 보냈는데 왜 저쪽에 가 있어? 물으면 답해야」): 우리 부대만, 갈 곳이 바뀔 때마다 언제·누구 뜻·까닭. 기록 없는 바뀜은 「?」로 남겨 몰래 바뀌는 곳을 찾음 */
function aLog(a, k, w) {
  try { if (!a || !S || a.f !== S.player) return; const h = a.hist || (a.hist = []); const L = h[h.length - 1];
    if (L && L.to === a.dest && L.t === S.turn) { if (k && L.k === '?') { L.k = k; L.w = w || L.w; } return; }
    if (L && L.to === a.dest && !k) return;
    h.push({ t: S.turn, at: a.q, to: a.dest, k: k || '?', w: w || '' }); if (h.length > 12) h.splice(0, h.length - 12);
    if (k && /총재|작전/.test(k)) { a.hold = a.dest == null ? 1 : 0; const ci = a.dest != null ? HEX_CITY[a.dest] : -1, c = ci >= 0 ? S.cities[ci] : null; a.atk = c && c.owner !== S.player ? c.id : null; }
  } catch (e) {}
}
/* 이기면 회군 (1230d, 총재 「성을 점령하거나 부대를 무찌르면 기본적으로 가까운 성으로 회군」「멀리 원정 나간 부대가 들어와 버릴까?」):
   성을 치러 가는 원정 부대는 목표를 얻을 때까지 계속 감(성을 얻으면 그 성에 들어가 지킴). 목표 없이 들판에서 이긴 부대·목표가 사라진 부대만
   가까운 우리 성이 한 달 길 안이면 저절로 들어가고, 더 멀면 참모가 한 번 여쭘. 「멈춰」로 세운 부대(a.hold)는 그대로 */
const roP = s => { const ch = String(s).charCodeAt(String(s).length - 1) - 0xAC00; return ch >= 0 && ch < 11172 && ch % 28 !== 0 && ch % 28 !== 8 ? '으로' : '로'; };
const eulP = s => { const ch = String(s).charCodeAt(String(s).length - 1) - 0xAC00; return ch >= 0 && ch < 11172 && ch % 28 !== 0 ? '을' : '를'; };
function homeOf(a) { let best = null; for (const c of fCities(S.player)) { const p = findPath(a.q, CITY_HEX[c.id]); if (!p) continue; const mo = Math.max(1, Math.ceil(p.reduce((s, j) => s + tcost(j), 0) / 8)); if (!best || mo < best.mo || (mo === best.mo && p.length < best.p.length)) best = { c, p, mo }; } return best; }
function winHome(a, why) {
  try { if (!a || a.f !== S.player || a.hold || !S.armies.includes(a)) return;
    if (a.dest != null) { const ci = HEX_CITY[a.dest], c = ci >= 0 ? S.cities[ci] : null; if (c && c.owner !== S.player && c.owner && atWar(c.owner, S.player)) return; } // 원정 중: 계속 감
    const h = homeOf(a); if (!h) return; const nm = typeof armyName === 'function' ? armyName(a) : (a.label || '우리 부대');
    if (h.mo <= 1) { a.dest = CITY_HEX[h.c.id]; a.path = h.p.slice(); aLog(a, '자동', `${why}, 가까운 ${h.c.name}${roP(h.c.name)} 회군`); return; }
    if (a.homeAsk === S.turn) return; a.homeAsk = S.turn;
    const foe = S.cities.filter(c => c.owner && c.owner !== S.player && atWar(c.owner, S.player)).map(c => ({ c, d: hdist(a.q, CITY_HEX[c.id]) })).filter(x => x.d <= 6).sort((x, y) => x.d - y.d)[0];
    const ch = [{ t: `${h.c.name}${roP(h.c.name)} 회군`, kw: 'ok', f: () => { if (!S.armies.includes(a)) return; a.dest = CITY_HEX[h.c.id]; a.path = findPath(a.q, a.dest) || []; aLog(a, '참모 건의·총재 허락', `${why}, ${h.c.name} 회군`); staffSay(`${nm}, ${h.c.name}${roP(h.c.name)} 돌아옵니다.`); } }];
    if (foe) ch.push({ t: `가까운 ${foe.c.name} 치기`, f: () => { if (!S.armies.includes(a)) return; a.dest = CITY_HEX[foe.c.id]; a.path = findPath(a.q, a.dest) || []; aLog(a, '참모 건의·총재 허락', `${why}, 가까운 ${foe.c.name} 공격`); staffSay(`${nm}, ${foe.c.name}${roP(foe.c.name)} 나아갑니다.`); } });
    ch.push({ t: '그 자리에 있어', kw: 'no', f: () => { a.hold = 1; } });
    staffCard('원정 부대', `<b>${esc(nm)}</b> — ${esc(why)}. 가까운 우리 성 ${esc(h.c.name)}까지 약 ${h.mo}달 길입니다.`, `${nm}, ${why}. ${h.c.name}까지 ${h.mo}달 길입니다. 회군할까요${foe ? `, 가까운 ${foe.c.name}${eulP(foe.c.name)} 칠까요` : ''}?`, ch);
  } catch (e) { logErr('winHome', e); }
}
function aSweep() { try { for (const a of S.armies) if (a.f === S.player) { const L = a.hist?.[a.hist.length - 1]; if (!L ? a.dest != null : L.to !== a.dest) aLog(a, a.dest == null && L && hdist(a.q, L.to ?? a.q) === 0 ? '도착' : null); } } catch (e) {} }

/* ───────── 명령 ───────── */
function doDevelop(c, o, k) {
  const fa = F(c.owner); if (fa.gold < 60) return '금이 모자랍니다';
  fa.gold -= 60; const farm = k === 'agri' ? addFarm(c) : null; const st = k === 'agri' ? o.int * .6 + o.pol * .4 : o.pol; const v = Math.round((st / 6 + 4) * (o.sk === '내정' ? 1.6 : 1)); // 개간은 지력, 시장은 정치 (1227k)
  c[k] = Math.min(999, c[k] + v); o.done = true;
  return `${o.name}: ${k === 'agri' ? '농업' : '상업'} +${v}${farm != null ? ' · 농부들이 밭 한 칸을 일굼' : ''}`;
}
function doRecruit(c, o) {
  const fa = F(c.owner); if (fa.gold < 120) return '금이 모자랍니다';
  if (fa.food < 1500) return '군량이 모자랍니다 (징병에 1,500 필요)';
  fa.gold -= 120; fa.food -= 1500; const bj = !o; if (bj) { if (c.bjT === S.turn) { fa.gold += 120; fa.food += 1500; return '이번 달 부장 징병은 이미 했습니다'; } c.bjT = S.turn; o = { name: c.name + ' 부장', lead: 40, sk: '' }; } const v = Math.round((450 + o.lead * 9) * (o.sk === '징병' ? 1.6 : 1) * (bj ? .7 : 1) * (S.sid === 's660' && c.owner === 'baekje' ? 2 : 1) / 10) * 10; c.troops = Math.min(60000, c.troops + v); c.agri = Math.max(10, c.agri - 3); if (!bj) o.done = true;
  return `${bj ? '장수가 없어 ' : ''}${o.name}: 병사 ${v.toLocaleString()}명 모집 (군량 −1,500, 농민 징발로 농업 −3)`;
}
function doWall(c, o) {
  const fa = F(c.owner); if (fa.gold < 60) return '금이 모자랍니다';
  fa.gold -= 60; const v = Math.round(50 + o.pol / 2); c.def = Math.min(999, c.def + v); o.done = true; return `${o.name}: 성벽 +${v}`;
}
function doSearch(c, o, ai) {
  o.done = true;
  const cand = S.offs.filter(x => x.st === 'free' && x.city === c.id && !(x.fd || []).includes(c.owner));
  const p = .38 + o.pol / 300 + (o.sk === '등용' ? .2 : 0);
  if (!cand.length || Math.random() > p) return `${o.name}: 인재를 찾지 못했습니다`;
  const x = cand[(Math.random() * cand.length) | 0]; (x.fd = x.fd || []).push(c.owner);
  const p2 = .5 + o.pol / 400 + (o.sk === '등용' ? .15 : 0) + (x.legend && S.sid === 's660' ? .1 : 0);
  if (Math.random() < p2) { join(x, c); if (!ai) storyJoin(x); return `${eul(x.name)} 찾아 맞아들였습니다.`; }
  return `${eul(x.name)} 찾았으나 아직 뜻을 정하지 못했습니다 (등용 가능)`;
}
function join(x, c) { x.st = 'serve'; x.f = c.owner; x.city = c.id; x.done = true; x.prev = null; news(`${iga(x.name)} ${F(c.owner).n}에 합류했습니다.`); }
function doHire(c, o, x) {
  o.done = true;
  let p;
  if (x.st === 'pris') p = .3 + o.pol / 400 + (o.sk === '인덕' || o.sk === '등용' ? .15 : 0) - (x.prev && F(x.prev)?.ruler === x.id ? 1 : 0) + Math.min(.2, (x.pm || 0) * .04);
  else p = .5 + o.pol / 400 + (o.sk === '등용' ? .15 : 0);
  if (Math.random() < p) { join(x, c); storyJoin(x); return `${iga(x.name)} 뜻을 함께하기로 했습니다.`; }
  return `${iga(x.name)} 아직 마음을 열지 않았습니다`;
}

/* ───────── 이야기 (660 백제) ───────── */
const EV = []; // 보여 줄 사건 [{t,h,choices}]
const evq = (title, html, choices) => EV.push({ title, html, choices: choices || [{ t: '알겠다' }] });
function storyBattle(rep) {
  if (S.sid !== 's660') return;
  const bkWon = (rep.af === 'baekje' && rep.df === 'silla' && rep.aWin) || (rep.af === 'silla' && rep.df === 'baekje' && !rep.aWin && !rep.captured);
  if (!bkWon) return;
  S.ev.hw = (S.ev.hw || 0) + 1;
  if (S.ev.hw === 3 && !S.ev.tangReinf) { S.ev.tangReinf = 1; tangReinforce(); }
  if (S.ev.hwangShown) return;
  S.ev.hwangShown = 1; warDrum(); (S.ev.queue = S.ev.queue || []).push('ally:tamna');
  try { const g = gwanOff(); if (g && !S.ev.gwan && g.st === 'serve' && g.f === 'silla') { const a = S.armies.find(x => x.offs.includes(g.id)); if (a) a.offs = a.offs.filter(i => i !== g.id); capture(g, 'baekje', a ? a.q : CITY_HEX[capital('baekje')?.id] ?? 0, rep); } } catch (e) { logErr('gwanCap', e); } /* 1229b: 새 660 판은 황산벌 첫 승 뒤 관창 장면을 꼭 만남 */
  evq('황산벌 — 역사가 흔들린다', `<p>푸른 악마, 싸울아비 결사대가 신라군을 꺾었습니다. 그러나 김유신의 대군은 아직 물러나지 않았습니다. 끝까지 버티면 역사가 바뀝니다.</p><div class="hist">${HISTORY.hwangsan}</div>`);
}
// 당의 증원: 세 번 꺾인 신라를 구하러 당군이 황산벌로 온다. 역사에서 계백이 쓰러진 다섯 번째 싸움이 다가온다
function tangReinforce() {
  const kb = S.armies.find(a => a.f === 'baekje' && a.offs.some(id => offById(id)?.name === '계백')) || S.armies.find(a => a.f === 'baekje');
  const offs = S.offs.filter(o => o.f === 'tang' && o.st === 'serve' && o.army == null && ['설인귀', '계필하력'].includes(o.name));
  const q = hexAt(126.95, 36.15);
  const a = { id: S.nid++, f: 'tang', offs: offs.map(o => o.id), troops: 40000, morale: 95, q, path: [], dest: kb ? kb.q : CITY_HEX.ungjin, label: '당 증원군', anim: [] };
  offs.forEach(o => { o.army = a.id; o.city = null; });
  a.path = findPath(a.q, a.dest) || []; S.armies.push(a);
  const sl = S.armies.find(x => x.f === 'silla' && x.offs.some(id => offById(id)?.name === '김유신'));
  if (sl) { sl.troops += 8000; sl.morale = Math.max(sl.morale, 70); }
  warDrum();
  evq('참모 보고 — 당의 증원', `<p>장군님, 급히 보고드립니다. 세 번 꺾인 신라군을 구하러 <b>당군 4만</b>이 기벌포에서 황산벌로 달려오고 있습니다. ${sl ? '김유신도 흩어진 군사를 다시 모았습니다. ' : ''}역사에서 계백 장군이 쓰러진 것은 바로 이 다음, 다섯 번째 싸움이었습니다. 어떻게 할까요?</p><p class="sc">결사대를 지키려면 성의 병력으로 증원하거나, 좋은 땅에서 맞서십시오. 참모에게 「어떻게 할까」 물으셔도 됩니다.</p>`);
}
function storyCapture(c, old) {
  if (S.sid === 's660') {
    if (old === 'silla' || old === 'tang') { if (S.ev.pact === 'offer') { S.ev.pact = 'done'; (S.ev.queue = S.ev.queue || []).push('pact'); } }
    S.ev.queue = S.ev.queue || [];
    if (c.id === 'hanseong') S.ev.queue.push('wirye');
    if (c.id === 'seorabeol') S.ev.queue.push('seorabeol');
    if (c.id === 'changan') S.ev.queue.push('changan');
    if ((c.id === 'ji' || c.id === 'nanpi') && !S.ev.liaoxi) { S.ev.liaoxi = 1; S.ev.queue.push('ally:liaoxi'); }
    if (c.id === 'moling' && !S.ev.jikgong) { S.ev.jikgong = 1; S.ev.queue.push('ally:jikgong'); }
    if (S.ev.greq && c.id === S.ev.greq.city) { S.ev.greq.ok = 1; }
  }
  milestones();
}
const JOIN_SAY = { 결사: '목숨을 걸 자리라면 제가 먼저 서겠습니다.', 기마: '말발굽 소리로 적의 간담을 서늘하게 하겠습니다.', 신산: '싸움은 검보다 먼저 머리로 이기는 것입니다.', 수군: '바다는 우리의 길입니다. 배를 맡겨 주십시오.', 수성: '제가 지키는 성은 쉽게 떨어지지 않습니다.', 내정: '백성이 배부르면 군사는 저절로 강해집니다.', 인덕: '사람을 얻는 것이 땅을 얻는 것보다 먼저입니다.', 등용: '숨은 인재를 찾아 장군께 모셔 오겠습니다.', 돌격: '선봉을 맡겨 주십시오. 앞장서겠습니다.', 매복: '적이 지나갈 길목은 제가 압니다.', 궁술: '백 걸음 밖에서도 적장의 투구를 맞히겠습니다.', 일기: '적장과 맞서는 일은 저에게 맡기십시오.', 학익: '바다 위에 학의 날개를 펼치겠습니다.' };
/* ───── 성을 얻을 때마다 인재 한 명 이상 (1227e) ───── */
/* 1229b 총사령관 「번호 말고 실제 이름으로 — 장수야」: 성을 얻어 나오는 인물은 그 고을의 실제 인물(08_660_680_실제장수_보충.md, 원문 대조) 먼저,
   없으면 지어낸 이름(「상상」 표시), 번호는 쓰지 않음. 형식: 이름|문무|성 id들|한 줄|출전|마지막 해 */
const REAL_OFFS = [
  '부여충승|무|ungjin|왕자, 663년 무리를 이끌고 항복|『삼국사기』 권28|', '부여충지|무|ungjin|왕자, 부여충승과 함께함|『삼국사기』 권28|',
  '귀실집사|문|naniwa,yamato|복신의 공으로 왜에서 벼슬, 학문 맡은 우두머리(학직두)|『일본서기』 덴지 4·10년|', '여자신|문|yamato|좌평, 백제 남녀 700여 명과 오미로 옮겨 삶|『일본서기』 덴지 8년|',
  '사택소명|문|yamato|법을 맡은 벼슬(법관대보)|『일본서기』 덴지 10년|', '답본춘초|문무|izumo,hiroshima|나가토에 성을 쌓음, 병법에 밝음|『일본서기』 덴지 4·10년|',
  '억례복류|문무|hakata|쓰쿠시에 오노성·기이성을 쌓음, 병법에 밝음|『일본서기』 덴지 4년|', '사비복부|무|hakata|억례복류와 성을 쌓음|『일본서기』 덴지 4년|',
  '곡나진수|문무|yamato|병법에 밝음|『일본서기』 덴지 10년|', '목소귀자|문무|yamato|병법에 밝음|『일본서기』 덴지 10년|',
  '귀실집신|의|yamato|약을 앎|『일본서기』 덴지 10년|', '길대상|의|yamato|약을 앎|『일본서기』 덴지 10년|',
  '허솔모|문|yamato|오경에 밝음|『일본서기』 덴지 10년|', '각복모|문|yamato|음양에 밝음|『일본서기』 덴지 10년|',
  '김흠돌|무|seorabeol|661년 대당장군|『삼국사기』 문무왕 원년|', '설오유|무|hanseong|670년 고연무와 압록강을 건너 오골성으로|『삼국사기』 문무왕 10년|',
  '문충|무|seorabeol|668년 대당총관|『삼국사기』 문무왕 8년|', '시득|수|ungjin|676년 기벌포에서 설인귀와 22번 싸워 이김|『삼국사기』 문무왕 16년|',
  '문훈|무|hanseong|675년 장군, 적을 맞아 이김|『삼국사기』 문무왕 15년|', '효천|무|hanseong|672년 석문 싸움에 나섬|『삼국사기』 문무왕 12년|672',
  '의문|무|hanseong|672년 석문 싸움에 나섬|『삼국사기』 문무왕 12년|672', '산세|무|hanseong|672년 석문 싸움에 나섬|『삼국사기』 문무왕 12년|672',
  '능신|무|hanseong|672년 석문 싸움에 나섬|『삼국사기』 문무왕 12년|672', '천광|문|seorabeol|673년 중시(재상)|『삼국사기』 문무왕 13년|',
  '천헌성|무|gungnae|남생의 아들, 당에 구원을 청하러 감|『삼국사기』 권22|', '오사|무|pyeongyang|평양성의 소장|『삼국사기』 권22|', '요묘|무|pyeongyang|평양성의 소장|『삼국사기』 권22|',
  '다식|문|hanseong,gungnae|안승의 사신, 「망한 나라를 일으킴은 천하의 공의」|『삼국사기』 문무왕 10년|',
  '왕문도|무|ungjin|660년 웅진도독|『삼국사기』 권28|663', '임아상|문무|beihai|661년 패강도 대총관|『구당서』 권4|662',
  '왕방익|무|dunhuang|숙주자사를 거쳐 안서도호, 쇄엽성을 쌓음|『구당서』 권185상|', '이경현|문|wuwei|678년 청해에서 토번과 싸움|『구당서』 권196상|',
  '유심례|무|wuwei|678년 청해 싸움에서 진중에 쓰러짐|『구당서』 권196상|678', '이경가|무|yanmen|679년 돌궐 반란 진압에 나섬|『구당서』 권194상|',
  '찬파|무|lhasa|토번 대론 녹동찬의 아들|『구당서』 권196상|', '실다간|무|lhasa|녹동찬의 아들|『구당서』 권196상|', '발론|무|lhasa|녹동찬의 아들|『구당서』 권196상|',
  '비속독|무|orkhon|회흘을 이끎|『구당서』 권195|', '아사덕온부|무|orkhon,yanmen|돌궐 부락의 우두머리|『구당서』 권194상|', '봉직|무|orkhon|돌궐 부락의 우두머리|『구당서』 권194상|', '니숙복|무|orkhon|돌궐이 세운 가한|『구당서』 권194상|'
].map(t => { const [n, k, cs, d, src, end] = t.split('|'); return { n, k, cs: cs.split(','), d, src, end: +end || 0 }; });
const FICT_NAMES = {
  k: ['진가림', '목해수', '사두솔', '연길보', '백여곤', '국마로', '해무진', '협도산', '수미라', '진무겸', '목라운', '사걸한', '연수루', '백가온', '해도림', '국무량'],
  m: ['고을지', '해마로', '연무덕', '고수한', '부여담'],
  c: ['왕숭례', '장연호', '유건명', '조평원', '손회덕', '양사충', '허문경', '정위산', '위자량', '두사겸', '방원길', '배문회', '노경선', '한효충'],
  j: ['오노 다케마로', '하타 요시나리', '이와세 기요', '야마베 미쓰나', '모노베 아라히', '사카이베 이와쓰미', '가모 노리마로', '오시누미 도요'],
  n: ['아사나 토문', '설연 비가', '복고 사리', '굴가 아랑', '돌지 마루', '을력 바타르'],
};
const FICT_ROLE = ['검객', '향리', '장사', '선비', '궁수', '뱃사람'];
function realFor(c) {
  const used = new Set(S.offs.map(o => o.name));
  const ok = r => !used.has(r.n) && (!r.end || S.year <= r.end);
  return REAL_OFFS.find(r => ok(r) && r.cs.includes(c.id)) || null;
}
function fictName(c) {
  const used = new Set(S.offs.map(o => o.name));
  const kind = FICT_NAMES[c.area] ? c.area : 'k', pool = FICT_NAMES[kind].filter(n => !used.has(n));
  if (pool.length) return pool[(Math.random() * pool.length) | 0];
  for (const role of FICT_ROLE) for (const pre of ['젊은 ', '늙은 ', '']) { const n = `${c.name}의 ${pre}${role}`; if (!used.has(n)) return n; }
  return `${c.name}의 이름 모를 ${FICT_ROLE[(Math.random() * FICT_ROLE.length) | 0]}`;
}
function fictOff(c, old) {
  const r = (lo, hi) => lo + ((Math.random() * (hi - lo + 1)) | 0);
  const re = realFor(c);
  if (re) {
    const st = re.k === '문' ? [r(42, 56), r(30, 46), r(70, 86), r(70, 86), ['내정', '등용'][r(0, 1)]] : re.k === '의' ? [r(35, 48), r(25, 40), r(72, 84), r(66, 80), '내정'] : re.k === '문무' ? [r(62, 76), r(55, 70), r(66, 80), r(58, 72), ['수성', '신산'][r(0, 1)]] : re.k === '수' ? [r(70, 82), r(66, 78), r(55, 68), r(45, 60), '수군'] : [r(64, 80), r(66, 82), r(48, 64), r(40, 58), ['돌격', '기마', '수성'][r(0, 2)]];
    const o = parseOff(`${re.n},${st.join(',')}`, S.player, c.id); o.rec = `${re.d} — ${re.src}`; S.offs.push(o); return o;
  }
  const sk = ['수성', '내정', '기마', '돌격', '등용'][(Math.random() * 5) | 0];
  const o = parseOff(`${fictName(c)},${r(52, 72)},${r(50, 74)},${r(45, 70)},${r(45, 72)},${sk}`, S.player, c.id);
  o.fict = true; S.offs.push(o); return o;
}
/* 하던 판: 번호 붙은 인물(「사주(돈황)의 선비 150」)을 실제 인물 또는 번호 없는 이름으로 */
function renameNumbered() {
  for (const o of S.offs) {
    if (!/의 (검객|향리|장사|선비) \d+$/.test(o.name)) continue;
    const old = o.name, c = cityById(o.city) || S.cities.find(x => old.startsWith(x.name)) || S.cities[0];
    const re = realFor(c);
    if (re) { o.name = re.n; o.fict = false; o.rec = `${re.d} — ${re.src}`; } else o.name = fictName(c);
    for (const a of S.armies) if (a.label && a.label.includes(old)) a.label = a.label.split(old).join(o.name);
  }
}
function talentOnCapture(c, old, caught, rep) {
  const ruler0 = old && S.fac[old]?.ruler, kin = x => x.id === ruler0;
  const pool = caught.filter(o => !kin(o)).sort((p, q) => (q.lead + q.war) - (p.lead + p.war));
  const joined = [], refused = caught.filter(kin);
  for (const x of pool) { // 등용을 권함: 이름난 장수일수록 잘 굽히지 않음
    const p = .5 - ((x.lead + x.war) > 165 ? .15 : 0) + (ruler(S.player)?.sk === '인덕' ? .1 : 0);
    (Math.random() < p ? joined : refused).push(x);
  }
  if (!joined.length && pool.length) { const x = pool[0]; refused.splice(refused.indexOf(x), 1); joined.push(x); } // 성마다 적어도 한 명
  for (const x of joined) { x.st = 'serve'; x.f = S.player; x.city = c.id; x.done = true; x.prev = null; x.army = null; x.how = '항복'; }
  if (!joined.length) {
    let x = S.offs.find(o => o.st === 'free' && o.city === c.id);
    if (x) { join(x, c); x.how = '재야에서 합류'; } else { x = fictOff(c, old); x.done = true; x.how = '찾아와 합류'; }
    joined.push(x);
  }
  for (const x of refused) { x.firm = x.firm ?? (kin(x) || Math.random() < .12 ? 1 : 0); x.jail = c.id; x.pm = 0; x.city = c.id; } // 거부 = 기본은 가둠
  rep.extra.push(`${joined.map(x => x.name).join('·')} 우리 편이 되었습니다.${refused.length ? ` ${refused.map(x => x.name).join('·')} 등용을 거부했습니다.` : ''}`);
  news(`${c.name}에서 ${joined.map(x => x.name).join('·')} ${F(S.player).n}에 들어왔습니다.`);
  const tag = x => x.fict ? '상상 인물' : x.legend ? '실존 인물 · 시대를 건넌 만남(상상)' : '기록 있는 인물';
  const li = x => `<li><b>${esc(x.name)}</b> <span class="sc">${esc(x.how || '항복')} · 통솔 ${x.lead} 무력 ${x.war} 지력 ${x.int} 정치 ${x.pol} · ${esc(x.sk)} · ${tag(x)}</span></li>`;
  const html = `<b>${esc(c.name)}의 장수 처분</b><br>우리 편이 됨:<ul class="log">${joined.map(li).join('')}</ul>${refused.length ? `등용 거부:<ul class="log">${refused.map(li).join('')}</ul>적국 장수이니 <b>가두시기를 건의합니다.</b> 갇히면 달마다 마음이 약해져 스스로 항복하기도 합니다. 풀어 주면 제 나라로 돌아가 다시 적이 됩니다.` : ''}<span class="sc">실존 인물은 기록에 따라 소개하고, 이 만남 장면은 게임 속 이야기입니다.</span>`;
  const say = `${c.name}에서 ${joined.map(x => x.name).join(', ')} 우리 편이 되었습니다.${refused.length ? ` ${refused.map(x => x.name).join(', ')} 등용을 거부했습니다. 가두시기를 건의합니다.` : ''}`;
  const choices = refused.length ? [{ t: '가둬라', kw: 'ok' }, { t: '모두 풀어 줘라', f: () => { for (const x of refused) releasePris(x); staffSay(`풀어 주었습니다. ${refused.length}명이 제 나라로 돌아갑니다.`); refresh(); } }] : [{ t: '알겠다', kw: 'ok' }];
  choices.push({ t: '모두 수도로', f: () => { const cap = capital(S.player); const l = joined.filter(x => x.st === 'serve' && x.f === S.player && x.army == null); for (const x of l) x.city = cap.id; refresh(); autosave(); staffSay(`명 받았습니다. ${l.map(x => x.name).join(', ')}, 수도 ${cap.name}로 보냅니다.`); } }); /* 1230t 총재 「항복한 장수는 현지 임용」, 원하실 때만 수도로 */
  STAFF.dispo = { fx: 'small', title: '장수 처분', html, say, choices };
}
function releasePris(x) {
  if (x.f === S.player && x.prev) { addCult(S.player, 1); addHog(x.prev, 3); }
  const home = x.prev && F(x.prev)?.alive && fCities(x.prev).length ? nearestCity(x.prev, CITY_HEX[x.city] ?? 0) : null;
  if (home) { x.st = 'serve'; x.f = x.prev; x.city = home.id; } else { x.st = 'free'; x.f = null; x.fd = []; }
  x.prev = null; x.jail = null; x.pm = 0; x.army = null;
}

/* ───── 1229b 문화의 힘 (총사령관 12/27 「땅을 뺏는 게임이 아니라 문화의 확장」) ─────
   성마다 민심(S.minS[id], 0~100, 없으면 60) · 나라마다 문화 점수(S.cult[f], 없으면 50) · 우리에 대한 호감(S.hog[f], 없으면 50)
   백제 문화 카드(식·의·주·글·믿음)가 우리 성과 이웃 성에 퍼지면 마을이 밝아지고 민심·호감이 오름(S.cc[id] 비트) */
const CCARD = [
  { k: '식', n: '술과 약초', rec: '술 빚을 줄 아는 인번이 건너가 임금께 술을 빚어 바쳤다 — 『고사기』 응신(전해지는 이야기)' },
  { k: '의', n: '옷 짓기', rec: '백제왕이 옷 짓는 여인 진모진을 보내니 옷짓기의 시조가 되었다 — 『일본서기』 응신 14년(전해지는 이야기)' },
  { k: '주', n: '기와와 절', rec: '588년 백제가 절 짓는 장인과 기와 박사 넷을 왜에 보냈다 — 『일본서기』 스슌 원년' },
  { k: '글', n: '책과 배움', rec: '왕인이 오자 태자가 스승으로 삼아 여러 책을 배웠다 — 『일본서기』 응신 16년(전해지는 이야기)' },
  { k: '믿음', n: '불상과 경전', rec: '552년 성왕이 금동 석가불과 경론을 보냈다 — 『일본서기』 긴메이 13년' }];
const minOf = c => Math.max(0, Math.min(100, (S.minS || {})[c.id] ?? 60));
const setMin = (c, v) => { (S.minS ||= {})[c.id] = Math.max(0, Math.min(100, Math.round(v))); };
const cultOf = f => (S.cult || {})[f] ?? 50;
const addCult = (f, v) => { if (!f) return; (S.cult ||= {})[f] = Math.max(0, Math.min(200, cultOf(f) + v)); };
const hogOf = f => (S.hog || {})[f] ?? 50;
const addHog = (f, v) => { if (!f || f === S.player) return; (S.hog ||= {})[f] = Math.max(0, Math.min(100, hogOf(f) + v)); };
const ccOf = c => (S.cc || {})[c.id] || 0;
const ccN = c => { let b = ccOf(c), n = 0; while (b) { n += b & 1; b >>= 1; } return n; };
const minMul = c => .7 + .6 * minOf(c) / 100; /* 민심 50 = 1배, 100 = 1.3배, 0 = 0.7배 */
function cultCapture(c, old, byF) {
  if (byF === S.player) {
    setMin(c, 45); /* 호연정기 입성: 약탈하지 않음 */
    if (old) { addHog(old, 2); }
    (S.wrongQ ||= []).push(c.id);
  } else setMin(c, byF === 'tang' ? 25 : 40);
}
function cultMonth() {
  for (const c of S.cities) { const m = minOf(c), goal = 55 + ccN(c) * 5 + (S.act2 && S.unified ? 15 : 0) + Math.min(6, Math.floor((S.inpum?.pts || 0) / 2)); /* 1229q: 천하가 하나 되어 전쟁이 없으면 민심이 더 오름(2막 시뮬 길목이 민심 61~66) */ if (m < goal) setMin(c, m + 2); else if (m > goal + 5) setMin(c, m - 1); }
  /* 억울한 일 풀기: 우리가 들어간 성마다 한 번 여쭘 */
  const q = (S.wrongQ || []).shift();
  if (q != null) { const c = cityById(q); if (c && c.owner === S.player) {
    const fa = F(S.player), cost = 150;
    staffCard('민심 — ' + c.name, `장군님, <b>${esc(cname(c))}</b> 백성들이 옛 나라 때 억울하게 갇힌 이와 무거운 세금을 하소연합니다. 민심 ${minOf(c)}입니다. 금 ${cost}로 세금을 덜고 옥을 열어 억울함을 풀어 주기를 건의합니다.`,
      `장군님, ${cname(c)} 백성의 억울함을 풀어 줄까요?`,
      [{ t: '풀어 주자', kw: 'ok', f: () => { if (fa.gold < cost) { news('금이 모자라 억울함을 다 풀지 못했습니다. 민심 +8'); setMin(c, minOf(c) + 8); return; } fa.gold -= cost; setMin(c, minOf(c) + 20); addCult(S.player, 3); for (const f of S.order) if (f !== S.player && F(f).alive) addHog(f, 1); news(`${cname(c)} 백성의 억울함을 풀었습니다. 민심 ${minOf(c)}, 우리 문화 ${cultOf(S.player)}.`); } },
       { t: '나중에', kw: 'no' }]);
  } }
  /* 문화 카드 퍼짐: 민심 60 이상인 우리 성에서 달마다 한 장(우리 성 먼저, 다 퍼지면 이웃 성) */
  const mine = fCities(S.player).filter(c => minOf(c) >= 60);
  if (!mine.length || Math.random() > .35) return;
  const src = mine[Math.floor(Math.random() * mine.length)];
  let tgt = ccN(src) < CCARD.length ? src : null;
  if (!tgt) { const nb = S.cities.filter(c => c.owner !== S.player && ccN(c) < CCARD.length && hdist(CITY_HEX[c.id], CITY_HEX[src.id]) <= 8 && (!c.owner || rel(S.player, c.owner) !== 'war' || Math.random() < .3)).sort((a, b) => hdist(CITY_HEX[a.id], CITY_HEX[src.id]) - hdist(CITY_HEX[b.id], CITY_HEX[src.id])); tgt = nb[0]; }
  if (!tgt) return;
  const miss = CCARD.map((x, i) => i).filter(i => !(ccOf(tgt) >> i & 1)), ci = miss[Math.floor(Math.random() * miss.length)], cd = CCARD[ci];
  (S.cc ||= {})[tgt.id] = ccOf(tgt) | (1 << ci); setMin(tgt, minOf(tgt) + 5); addCult(S.player, 1);
  if (tgt.owner && tgt.owner !== S.player) addHog(tgt.owner, 4);
  const full = ccN(tgt) === CCARD.length;
  news(`${tgt === src ? '' : cname(src) + '에서 '}${cname(tgt)}에 백제 문화 「${cd.k} — ${cd.n}」${iga(cd.n).slice(cd.n.length)} 퍼졌습니다. 민심 ${minOf(tgt)}.${full ? ' 다섯 문화가 모두 퍼진 「백제 문화의 성」이 되었습니다.' : ''}`);
  if (!S.cultIntro) { S.cultIntro = 1; evq('문화의 확장', `<p><b>백제가 땅이 아니라 문화로 넓혔다면</b> — 이 게임은 그 물음에서 시작합니다.</p><p>민심이 좋은 우리 성에서 식·의·주·글·믿음 다섯 문화가 마을과 이웃 성으로 퍼집니다. 퍼질 때마다 그 성의 민심이 오르고 등불이 켜지며, 그 나라 사람들의 호감이 올라 인재가 더 잘 옵니다.</p><p class="sc">실제 역사: ${esc(cd.rec)}</p><p class="sc">「검이불루 화이불치 — 검소하되 누추하지 않고, 화려하되 사치하지 않다」(『삼국사기』 온조왕 15년)</p>`); }
  else if (tgt.owner !== S.player && Math.random() < .5) news(`실제 역사: ${cd.rec}`);
  if (full && tgt.owner !== S.player) { const fr = S.offs.filter(o => o.st === 'free' && !o.noAsk).sort((a, b) => (b.lead + b.war + b.int + b.pol) - (a.lead + a.war + a.int + a.pol))[0]; if (fr && fr.city != null) { fr.st = 'serve'; fr.f = S.player; fr.city = src.id; adoptOff(fr); news(`${cname(tgt)}의 문화 소식을 듣고 ${fr.name}이 찾아와 우리를 섬기겠다고 합니다.`); } }
}
function cultVoice(h) {
  if (/(민심|문화점수|문화어때|문화보고|호감)/.test(h)) {
    const cs = fCities(S.player); if (!cs.length) return null;
    const lo = cs.slice().sort((a, b) => minOf(a) - minOf(b))[0], full = cs.filter(c => ccN(c) === CCARD.length).length;
    const hg = S.order.filter(f => f !== S.player && F(f).alive).sort((a, b) => hogOf(b) - hogOf(a))[0];
    return `장군님, 우리 문화 ${cultOf(S.player)}, 성 평균 민심 ${Math.round(cs.reduce((s2, c) => s2 + minOf(c), 0) / cs.length)}입니다. 가장 낮은 곳은 ${cname(lo)} ${minOf(lo)}입니다.${full ? ` 백제 문화의 성 ${full}곳.` : ''}${hg ? ` 우리를 가장 좋아하는 나라는 ${F(hg).n}(${hogOf(hg)})입니다.` : ''}`;
  }
  return null;
}

/* ───── 1229b 관창과 계백 (05_문화의힘.md, 총사령관 12/27) ─────
   해치는 선택지는 없음(불인인지심). 다치는 모습은 그리지 않음. 총사령관이 지은 대사는 글자 그대로. */
const GWAN_L1 = '너희 나라는 너를 버렸구나. 내가 너를 불쌍히 여겨 돌려보내니, 다시는 되돌아오지 마라. 그때는 나는 한 아비로서가 아니라, 군령을 집행해야 할 전쟁터의 장수로서 너를 맞이해야 된다.';
const GWAN_L2 = '내 너를 군령으로 다스리면 저 사악한 자들이 계략대로 눈이 돌아가고 미쳐 돌아서 우리들에게 때로 몰려올 것을 나는 안다. 그러나 나는 군령을 집행해야 될 장수고 그것을 나는 감내하겠다. 용기 없는 자들과 용기 있는 자들의 차이점을 내가 영원히 이 자리에서 증명하겠노니 내가 너 목을 치면 저들은 이렇다 카더라 하면서 그 핑계로 분노하여 우리 군에게 쓰나미처럼 밀려올 것이나 우리는 이 전쟁을 지더라도 우리의 정신은 인류에게 영원히 남을 것이다.';
const GWAN_V = () => (Array.isArray(window.GWAN_VIEW) ? window.GWAN_VIEW : []); /* 총사령관의 견해는 view_gwan.js(Claude 판만), 시험 사이트엔 빈 파일 */
const gwanOff = () => S.offs.find(x => x.name === '관창');
function gwanSend(o) { if (!o) return; o.st = 'serve'; o.f = 'silla'; o.prev = null; o.jail = null; o.army = null; o.city = (capital('silla') || fCities('silla')[0])?.id ?? o.city; }
function gwanScene1() {
  const o = gwanOff(); if (!o) return;
  evq('황산벌 — 붙잡혀 온 화랑', `<p>참모: 「장군님, 신라 화랑 하나를 붙잡았습니다. 열여섯이라 합니다.」 <span class="sc">(상상 대사)</span></p><p>계백: 「…아직 아이로구나.」 <span class="sc">(상상 대사)</span></p><p class="sc">기록: 年十六，能騎馬彎弓。 — 열여섯 살, 말을 타고 활을 잘 쏘았다. (『삼국사기』 권47 관창)</p>`, [
    { t: '살려 보낸다', kw: 'ok', f: () => { S.ev.gwanWay = 1; S.ev.burin = 1; addCult(S.player, 3); gwanSend(o);
      evq('계백 — 첫 번째', `<div class="quote" style="border-color:#7fb0ff">「${GWAN_L1}」<div class="sc" style="margin-top:6px">— 계백 · 총사령관이 지은 대사 — 기록에 없음</div></div><p class="sc">기록: 階伯俾脫胄，愛其少且勇，不忍加害。 — 계백이 투구를 벗기게 하고, 어리고도 용감함을 아껴 <b>차마 해치지 못했다(不忍)</b>. (『삼국사기』 권47 관창)</p><p>🔖 <b>불인(不忍)</b> — 「사람은 누구나 남에게 차마 모질게 하지 못하는 마음이 있다」(『맹자』 공손추 상). 우리 문화 ${cultOf(S.player)}.</p>`);
      S.ev.queue = S.ev.queue || []; S.ev.gwan2T = S.turn + 1; } },
    { t: '사신 편에 돌려준다', f: () => { S.ev.gwanWay = 2; addCult(S.player, 3); addHog('silla', 10); gwanSend(o); for (const a of fArmies('silla')) a.morale = Math.max(10, a.morale - 5);
      evq('기록과 다른 길', `<p>관창을 붙잡아 두고 신라에 사신을 보내 정중히 돌려주었습니다. 신라 장수들의 마음이 흔들립니다(등용이 조금 쉬워짐). 분노할 구실도 생기지 않았습니다.</p><p class="sc">상상 선택 — 실제 역사와 다른 길입니다. 우리 문화 ${cultOf(S.player)}.</p>`); } },
    { t: '싸움 뒤에 보낸다', f: () => { S.ev.gwanWay = 3; addCult(S.player, 2); o.gwanRet = S.turn + 6;
      evq('기록과 다른 길', `<p>관창을 진중에 머물게 했습니다. 싸움이 가라앉으면(여섯 달 뒤) 신라로 돌려보냅니다. 소년은 다시 싸움터에 나오지 않습니다.</p><p class="sc">상상 선택 — 실제 역사와 다른 길입니다.</p>`); } },
  ]);
  const last = EV[EV.length - 1]; if (last) last.say = '장군님, 신라 화랑 하나를 붙잡았습니다. 열여섯이라 합니다. 어찌하시겠습니까?';
}
function gwanScene2() {
  const o = gwanOff(); if (!o || S.ev.gwan2) return; S.ev.gwan2 = 1;
  if (o.army != null) { const a = S.armies.find(x => x.id === o.army); if (a) a.offs = a.offs.filter(id => id !== o.id); }
  o.st = 'gone'; o.army = null;
  for (const a of fArmies('silla')) a.morale = Math.min(100, a.morale + 20);
  evq('계백 — 두 번째', `<p class="sc">관창이 다시 백제 진으로 들어왔습니다.</p><div class="quote" style="border-color:#7fb0ff">「${GWAN_L2}」<div class="sc" style="margin-top:6px">— 계백 · 총사령관이 지은 대사 — 기록에 없음</div></div>
<p>실제 역사: 관창은 다시 백제 진으로 들어왔고, 돌아가지 못했습니다.</p>
<p class="sc">기록: 三軍見之，慷慨有立志，鼓噪進擊，百濟大敗。 — 삼군이 이를 보고 북받쳐 뜻을 세우고, 북을 치고 함성을 지르며 나아가 치니 백제가 크게 졌다. (『삼국사기』 권47 관창)</p>
<p class="sc">기록: 爾雖幼年，有志氣，今日是立功名取富貴之時，其可無勇乎？ — 「너는 비록 어리나 뜻과 기개가 있으니, 오늘이 공을 세워 이름과 부귀를 얻을 때다.」 (품일이 아들 관창에게, 같은 곳)</p>
${GWAN_V().length ? `<div class="hist"><b>총사령관의 견해</b><br>${GWAN_V().map(esc).join('<br>')}</div>` : ''}
<p>『내가 바라지 않는 것을 남에게 하지 마라』(『논어』 위령공). 당신이 장군이라면 열여섯 살 아이를 앞에 세우겠습니까? <span class="sc">(상상 물음)</span></p>`, [{ t: '마음에 새긴다', kw: 'ok' }]);
  const last = EV[EV.length - 1]; if (last) last.say = '관창이 다시 백제 진으로 들어왔습니다.';
  news('신라군이 관창의 일로 북받쳐 사기가 크게 올랐습니다.');
}
function gwanMonth() {
  if (S.sid !== 's660') return;
  if (S.ev.gwanWay === 1 && !S.ev.gwan2 && S.ev.gwan2T != null && S.turn >= S.ev.gwan2T) { const o = gwanOff(); if (o && o.st === 'serve' && o.f === 'silla') { (S.ev.queue ||= []).push('gwanchang2'); } else S.ev.gwan2 = 1; }
  const o = gwanOff(); if (o && o.gwanRet != null && o.st === 'serve' && o.f === S.player) o.gwanRet = null; /* 스스로 우리와 함께하기로 했으면 그대로 */
  if (o && o.gwanRet != null && S.turn >= o.gwanRet) { o.gwanRet = null; gwanSend(o); addHog('silla', 5); news('약속대로 관창을 신라로 돌려보냈습니다.'); }
}

/* ───── 1229b 이야기 다시 보기 · 첩자 · 스님 · 절 · 끌려온 적병과 피란민 (04·05묶음) ───── */
function gwanReplay() { /* 하던 판에 아무 영향 없이 다시 봄 */
  evq('이야기 다시 보기 — 관창 ①', `<p>참모: 「장군님, 신라 화랑 하나를 붙잡았습니다. 열여섯이라 합니다.」 <span class="sc">(상상 대사)</span></p><p>계백: 「…아직 아이로구나.」 <span class="sc">(상상 대사)</span></p><div class="quote" style="border-color:#7fb0ff">「${GWAN_L1}」<div class="sc" style="margin-top:6px">— 계백 · 총사령관이 지은 대사 — 기록에 없음</div></div><p class="sc">기록: 階伯俾脫胄，愛其少且勇，不忍加害。 — 어리고도 용감함을 아껴 차마 해치지 못했다(不忍). (『삼국사기』 권47 관창)</p><p class="sc">다시 보기입니다. 하던 판에는 아무 영향이 없습니다.</p>`, [{ t: '다음', kw: 'ok' }]);
  evq('이야기 다시 보기 — 관창 ②', `<p class="sc">관창이 다시 백제 진으로 들어왔습니다.</p><div class="quote" style="border-color:#7fb0ff">「${GWAN_L2}」<div class="sc" style="margin-top:6px">— 계백 · 총사령관이 지은 대사 — 기록에 없음</div></div><p>실제 역사: 관창은 다시 백제 진으로 들어왔고, 돌아가지 못했습니다.</p><p class="sc">기록: 三軍見之，慷慨有立志，鼓噪進擊，百濟大敗。 — 삼군이 이를 보고 북받쳐 나아가 치니 백제가 크게 졌다. (『삼국사기』 권47 관창)</p>${GWAN_V().length ? `<div class="hist"><b>총사령관의 견해</b><br>${GWAN_V().map(esc).join('<br>')}</div>` : ''}<p>『내가 바라지 않는 것을 남에게 하지 마라』(『논어』 위령공). 당신이 장군이라면 열여섯 살 아이를 앞에 세우겠습니까? <span class="sc">(상상 물음)</span></p>`, [{ t: '마음에 새긴다', kw: 'ok' }]);
  showEventsSoon();
}
const SPY_COST = 200, MONK_COST = 100, TEMPLE_COST = 500;
const spyTravel = c => { const home = nearestCity(S.player, CITY_HEX[c.id]); return Math.max(1, Math.round((home ? hdist(CITY_HEX[home.id], CITY_HEX[c.id]) : 20) / 12)); };
function sendSpy(c, monk) {
  const fa = F(S.player), cost = monk ? MONK_COST : SPY_COST;
  if (c.owner === S.player) return `장군님, ${eun(cname(c))} 우리 성입니다.`;
  if (fa.gold < cost) return `장군님, 금이 ${cost} 있어야 합니다.`;
  const list = (S.spies ||= []); if (list.filter(x => !!x.monk === !!monk).length >= (monk ? 2 : 3)) return `장군님, ${monk ? '스님은 두 분' : '첩자는 셋'}까지만 보낼 수 있습니다.`;
  fa.gold -= cost; const t = spyTravel(c);
  list.push({ city: c.id, monk: monk ? 1 : 0, at: S.turn + t, until: S.turn + t + (monk ? 8 : 6), fake: 0 });
  return monk ? `명 받았습니다. 스님이 ${koCnt(t)} 달 뒤 ${cname(c)}에 닿아 여덟 달 머뭅니다. 거룩한 이는 아무도 해치지 않습니다.` : `명 받았습니다. 첩자가 ${koCnt(t)} 달 뒤 ${cname(c)}에 닿습니다. 여섯 달 그 성을 살핍니다.`;
}
function spyVis(v) { /* 첩자·스님이 머무는 성과 둘레는 구름이 걷힘 */
  for (const sp of (S.spies || [])) { if (S.turn < sp.at) continue; const q = CITY_HEX[sp.city]; if (q == null) continue; const R2 = sp.monk ? 3 : 2; for (let i = 0; i < N; i++) if (hdist(i, q) <= R2) v[i] = 1; }
}
function spyMonth() {
  const keep = [];
  for (const sp of (S.spies || [])) {
    const c = cityById(sp.city); if (!c) continue;
    if (S.turn === sp.at) {
      if (sp.monk) { addHog(c.owner, 6); if (!(ccOf(c) >> 4 & 1)) { (S.cc ||= {})[c.id] = ccOf(c) | 16; } news(`스님이 ${cname(c)}에 닿았습니다. 그곳 사람들이 반깁니다.`); }
      else { const real = c.troops, shown = sp.fake ? Math.round(real * (Math.random() < .5 ? .55 : 1.6) / 100) * 100 : real; const offs = S.offs.filter(o => o.st === 'serve' && o.city === c.id && o.f === c.owner).slice(0, 3).map(o => o.name).join('·') || '부장';
        news(`첩자 보고: ${cname(c)} 병력 약 ${fmt(shown)}, 장수 ${offs}, 성벽 ${c.def}.`); if (sp.fake) sp.lieT = S.turn + 2; }
    }
    if (!sp.monk && S.turn > sp.at && !sp.caught && !sp.fake && c.owner && c.owner !== S.player) {
      const mi = Math.max(0, ...S.offs.filter(o => o.st === 'serve' && o.city === c.id && o.f === c.owner).map(o => o.int));
      if (Math.random() < .06 + Math.max(0, mi - 60) / 300) {
        if (Math.random() < .5) { sp.caught = 1; addHog(c.owner, -3); news(`${cname(c)}에 보낸 첩자가 붙잡혔습니다.`); continue; }
        sp.fake = 1; sp.lieT = S.turn + 2; news(`첩자 보고: ${cname(c)} 병력이 크게 줄었다고 합니다.`);
      }
    }
    if (sp.lieT && S.turn >= sp.lieT) { sp.lieT = 0; news(`${cname(c)}에서 온 지난 첩자 보고는 적이 흘린 거짓 소식이었습니다(김유신이 쓴 수법, 『삼국사기』 권42).`); }
    if (S.turn >= sp.until) { if (sp.monk) { monkReturn(c); } else if (!sp.caught) news(`${cname(c)}에 갔던 첩자가 돌아왔습니다.`); continue; }
    keep.push(sp);
  }
  S.spies = keep;
}
function monkReturn(c) {
  const big = S.armies.filter(a => a.f !== S.player && atWar(S.player, a.f) && a.troops >= 15000).sort((a, b) => b.troops - a.troops)[0];
  const intel = big ? `${F(big.f).n}이 ${fmt(Math.round(big.troops / 1000) * 1000)}의 군을 움직이고 있다 합니다.` : '큰 군의 움직임은 없다 합니다.';
  addCult(S.player, 2);
  staffCard('스님이 돌아옴', `장군님, ${cname(c)}에 갔던 스님이 돌아왔습니다. ${intel}<br><span class="sc">실제 역사: 신라 스님 의상은 당에 머물다 당이 신라를 치려 한다는 소식을 듣고 돌아와 알렸습니다(『삼국유사』). 거룩한 곳은 아무도 건드리지 않았습니다 — 소도(『삼국지』 동이전).</span>`, `장군님, 스님이 돌아왔습니다. ${intel}`, [{ t: '알겠다', kw: 'ok' }]);
}
function buildTemple(c, kind) {
  const fa = F(S.player); if (c.owner !== S.player) return `${eun(cname(c))} 우리 성이 아닙니다.`;
  if ((S.temple || {})[c.id]) return `${cname(c)}에는 이미 절이 있습니다.`;
  if (fa.gold < TEMPLE_COST) return `장군님, 절을 지으려면 금 ${TEMPLE_COST}이 있어야 합니다.`;
  fa.gold -= TEMPLE_COST; (S.temple ||= {})[c.id] = kind; addCult(S.player, 2);
  if (kind === 'min') setMin(c, minOf(c) + 15);
  return `명 받았습니다. ${cname(c)}에 절을 지었습니다. ${kind === 'sizu' ? '달마다 시주가 들어옵니다.' : kind === 'imj' ? '세속오계 「임전무퇴」 — 둘레 우리 부대의 사기가 지켜집니다.' : '민심이 오릅니다.'}`;
}
function templeAsk(c) {
  staffCard('절 짓기 — ' + c.name, `장군님, <b>${esc(cname(c))}</b>에 금 ${TEMPLE_COST}으로 절을 짓습니다. 절이 할 일 하나를 고르십시오.<br><span class="sc">실제 역사: 639년 미륵사는 왕후가 재물을 내어(시주) 세웠습니다(미륵사지 사리봉영기). 세속오계 「임전무퇴」·「살생유택」(『삼국사기』 귀산전).</span>`, `${cname(c)}에 절을 지어 무엇을 할까요?`,
    [{ t: '민심', kw: 'ok', f: () => staffSay(buildTemple(c, 'min')) }, { t: '시주', f: () => staffSay(buildTemple(c, 'sizu')) }, { t: '임전무퇴', f: () => staffSay(buildTemple(c, 'imj')) }, { t: '그만두자', kw: 'no' }]);
  showEventsSoon();
}
function templeMonth() {
  for (const [id, k] of Object.entries(S.temple || {})) { const c = cityById(id); if (!c || c.owner !== S.player) continue;
    if (k === 'sizu') F(S.player).gold += 40;
    else if (k === 'imj') for (const a of fArmies(S.player)) if (hdist(a.q, CITY_HEX[c.id]) <= 4) a.morale = Math.min(100, a.morale + 6);
    else if (k === 'min') setMin(c, minOf(c) + 1); }
}
/* 끌려온 적병·피란민 — 황제의 욕심에 희생된 사람들. 해치는 선택지 없음 */
function refugeeMonth() {
  if (S.refT && S.turn < S.refT) return;
  const mine = fCities(S.player); if (!mine.length) return;
  const big = S.armies.filter(a => a.f !== S.player && a.troops >= 25000 && atWar(S.player, a.f));
  for (const a of big) {
    const c = mine.find(m => hdist(CITY_HEX[m.id], a.q) <= 5); if (!c || Math.random() > .12) continue;
    S.refT = S.turn + 4; const fn = F(a.f).n;
    if (Math.random() < .5) {
      const n = Math.max(300, Math.round(a.troops * (.02 + Math.random() * .02) / 100) * 100); a.troops -= n;
      staffCard('끌려온 병사들', `장군님, 억지로 끌려온 ${esc(fn)} 병사 ${fmt(n)}이 달아나 <b>${esc(cname(c))}</b>로 왔습니다. 고향에 가고 싶다 합니다.<br><span class="sc">실제 역사: 612년 수나라는 113만 3,800명을 일으켰고 군량 나르는 이는 그 두 배였습니다(『수서』). 백성 왕박은 「요동에 가서 헛되이 죽지 말자」는 노래를 지었습니다(『자치통감』).</span>`, `장군님, 끌려온 ${fn} 병사 ${fmt(n)}이 달아나 왔습니다. 고향으로 살려 보낼까요?`,
        [{ t: '살려 보낸다', kw: 'ok', f: () => { addHog(a.f, 6); addCult(S.player, 2); news(`${fn} 병사 ${fmt(n)}을 고향으로 살려 보냈습니다. ${fn} 백성의 호감이 오릅니다.`); } },
         { t: '받아들인다', f: () => { const k = Math.round(n * .7 / 100) * 100; c.troops += k; addHog(a.f, 2); news(`${fmt(k)}이 ${cname(c)}에 남았습니다. 나머지는 고향 생각에 떠났습니다.`); } },
         { t: '가둔다', f: () => news(`${fmt(n)}을 ${cname(c)}에 머물게 했습니다.`) }]);
    } else {
      const n = 1000 + Math.round(Math.random() * 30) * 100, food = Math.round(n / 2);
      staffCard('피란민', `장군님, ${esc(fn)}의 전쟁에 쫓긴 굶주린 백성 ${fmt(n)}이 <b>${esc(cname(c))}</b>로 넘어왔습니다. 군량 ${fmt(food)}이면 받아 줄 수 있습니다.<br><span class="sc">실제 역사: 611년 동래 바닷가에서 배를 만들던 일꾼들은 밤낮 물속에 서 있다가 열에 서넛이 죽었습니다(『자치통감』). 백제는 그런 이들을 불행에서 막아 주는 문화적 담장이 될 수 있습니다.</span>`, `장군님, 굶주린 백성 ${fmt(n)}이 넘어왔습니다. 받아 줄까요?`,
        [{ t: '받아 준다', kw: 'ok', f: () => { const fa = F(S.player); fa.food = Math.max(0, fa.food - food); c.agri = Math.min(999, c.agri + 8); setMin(c, minOf(c) + 3); addHog(a.f, 8); addCult(S.player, 2); news(`${cname(c)}가 피란민 ${fmt(n)}을 받아 주었습니다. 농업 +8.`); } },
         { t: '돌려보낸다', kw: 'no', f: () => news('피란민을 돌려보냈습니다.') }]);
    }
    break;
  }
}
function storyMoreVoice(h) {
  if (/(관창|이야기다시|이야기다시보기|다시보기)/.test(h) && /(이야기|보여|다시|장면|틀어)/.test(h)) { gwanReplay(); return '관창 이야기를 다시 보여 드립니다.'; }
  const isSpy = /(첩자|간첩|세작|간자)/.test(h), isMonk = /(스님|대사|승려)/.test(h) && /(보내|파견)/.test(h);
  if ((isSpy || isMonk) && /(보내|파견|넣어|심어)/.test(h)) { const c = cityHits(h, S.cities)[0]?.c; if (!c) return isMonk ? '어느 성에 스님을 보낼까요?' : '어느 성에 첩자를 보낼까요?'; return sendSpy(c, isMonk && !isSpy); }
  if (/절/.test(h) && /(지어|짓자|세워|세우자|짓기)/.test(h)) { const c = cityHits(h, fCities(S.player))[0]?.c || (V.sel?.city != null ? cityById(V.sel.city) : null); if (!c) return '어느 성에 절을 지을까요?'; templeAsk(c); return null; }
  return null;
}

/* ───── 1229b 홍익인간 승리 (총사령관 12/27 14:42·14:45 「땅을 뺏는 게임이 아니라 문화의 확장」) ─────
   호감 80 이상 나라가 스스로 손잡기를 청함(S.hongAlly). 우리 빼고 세 나라가 손잡으면 「홍익인간 승리」 카드 — 판은 그대로 이어짐 */
const HONG_N = 3, HONG_HOG = 80;
const hongFriends = () => S.order.filter(f => f !== S.player && F(f)?.alive && ((S.hongAlly || {})[f] || (rel(S.player, f) === 'blood' || (rel(S.player, f) === 'son' && hogOf(f) >= HONG_HOG))));
function hongMonth() {
  hongCheck(); if (S.hongWin === 1 && S.hongWinT === S.turn) return;
  for (const f of S.order) {
    if (f === S.player || !F(f)?.alive || (S.hongAlly || {})[f] || hogOf(f) < HONG_HOG) continue;
    if ((S.hongAsk || {})[f] && S.turn < S.hongAsk[f]) continue;
    (S.hongAsk ||= {})[f] = S.turn + 6;
    const fn = F(f).n, r = rel(S.player, f);
    if (bigEarly(f)) continue; // 1229q 시뮬: 큰 나라는 80% 전엔 손잡기를 청하지 않음(휴전을 거듭 청하면 41%에서 멈춤)
    if (r === 'blood' || r === 'son') { /* 1230zf 총재: 혈맹(아들 나라)은 이미 한 집안 → 「손을 잡자」가 아니라 문화동맹을 청함. 혈맹 규칙은 그대로(영원) */
      staffCard('문화동맹을 청함 — ' + fn, `장군님, ${esc(fn)}의 사신이 왔습니다. 「우리는 이미 피로 맺은 한 집안입니다. 이제 학문과 노래와 무예도 함께 나눕시다. 문화동맹을 맺읍시다.」 <span class="sc">(상상 대사)</span><br><span class="sc">혈맹은 그대로 영원합니다. 문화동맹을 맺으면 문화가 오르고 홍익인간 벗나라로 셉니다.</span>`, `장군님, 혈맹 ${iga(fn)} 문화동맹을 청합니다. 맺을까요?`,
        [{ t: '문화동맹을 맺는다', kw: 'ok', f: () => { (S.hongAlly ||= {})[f] = 1; addCult(S.player, 3); news(`📜 혈맹 ${gwa(fn)} 문화동맹을 맺었습니다. 문화로 맺은 벗이 ${hongFriends().length}나라입니다.`); } },
         { t: '다음에', kw: 'no' }]);
      break; }
    staffCard('손잡기를 청함 — ' + fn, `장군님, ${esc(fn)}의 사신이 왔습니다. 「백제의 문화와 마음을 우리 백성이 좋아합니다. 검을 거두고 손을 잡읍시다.」 <span class="sc">(상상 대사)</span><br>호감 ${hogOf(f)}.<br><span class="sc">손을 잡은 나라의 땅은 치지 않아도 됩니다. 적국을 모두 얻고 동맹국만 남으면 천하통일입니다.</span>`, `장군님, ${fn}이 손을 잡자고 청합니다. 받아들일까요?`,
      [{ t: '손을 잡는다', kw: 'ok', f: () => { (S.hongAlly ||= {})[f] = 1; if (r !== 'blood' && r !== 'son') setRel(S.player, f, 'ally'); addCult(S.player, 3); news(`${fn}과 손을 잡았습니다. 문화로 맺은 벗이 ${hongFriends().length}나라입니다.`); } },
       { t: '다음에', kw: 'no' }]);
    break;
  }
  hongCheck();
}
function hongCheck() {
  if (S.hongWin) return; const fr = hongFriends(); if (fr.length < HONG_N) return;
  S.hongWin = 1; S.hongWinT = S.turn; addCult(S.player, 10); try { play(); } catch (e) {}
  evq('홍익인간 승리', `<p style="font-size:1.15em"><b>땅이 아니라 문화로 넓혔습니다.</b></p><p>${fr.map(f => esc(F(f).n)).join('·')} — 백제의 문화와 마음을 좋아한 나라들이 스스로 손을 잡았습니다.</p><div class="quote" style="border-color:#ffd56a">父知子意，下視三危太伯可以弘益人間<div class="sc" style="margin-top:6px">널리 사람을 이롭게 할 만하다 — 『삼국유사』 권1 고조선</div></div><p class="sc">이 승리는 「백제가 땅이 아니라 문화로 넓혔다면」이라는 가정의 이야기입니다. 판은 계속 이어집니다.</p>`, [{ t: '계속한다', kw: 'ok' }]);
  news('홍익인간 승리 — 문화로 맺은 벗 나라가 셋을 넘었습니다.');
}
/* 1229e 남은 성 공략 안내 (총재 12/27 22:02 「게임 거의 끝났는데 남은 성을 공략할 안내를 해줘야 해」)
   남은 성마다: 칠 수 있는 우리 성 가운데 함락 승산이 가장 높은 곳·내보낼 병력·걸리는 달. 싸우지 않는 나라 성은 무엇이 먼저인지(선전포고·외교). 「모두 출진」은 승산 50% 이상만. */
function campaignPlan() {
  const rest = S.cities.filter(c => !cityOk(c)), mine = fCities(S.player);
  return rest.map(t => {
    const tq = CITY_HEX[t.id];
    const woo = !t.owner ? { woo: Math.round(wooChance(t) * 100), wc: wooCost(t) } : {};
    if (t.owner && !atWar(S.player, t.owner)) return { t, why: `${F(t.owner).n}와 ${REL_NAME[rel(S.player, t.owner)] || '휴전'} 중 — 휴전이 끝나거나 선전포고 뒤에 칩니다` };
    let best = null;
    for (const c of mine) { const spare = r100(c.troops - 1500); if (spare < 1000) continue; const p = findPath(CITY_HEX[c.id], tq); if (!p) continue;
      const ch = siegeChance({ parts: [{ city: c, d: hdist(CITY_HEX[c.id], tq) }] }, t, spare), mo = Math.max(1, Math.ceil(p.reduce((s2, j) => s2 + tcost(j), 0) / 8));
      if (!best || ch - mo * 2 > best.ch - best.mo * 2) best = { c, spare, ch, mo }; }
    return best ? { t, ...best, ...woo } : { t, ...woo, why: '병력 1,000 넘게 내보낼 성이 닿지 않습니다 — 가까운 성에 「모든 성에서 ' + t.name + '(으)로 증원」으로 먼저 모으십시오' };
  }).sort((a, b) => (b.ch || -1) - (a.ch || -1));
}
function campaignGuide() {
  if (!S) return; const L = campaignPlan(); if (!L.length) { staffSay('장군님, 남은 성이 없습니다. 천하가 하나입니다.'); return; }
  const go = L.filter(x => x.ch >= 50 && !x.why);
  const note = '<p class="sc">혈맹·동맹·아들 나라 땅, 그리고 그 땅에 둘러싸인 주인 없는 성은 이미 통일에 들어갑니다. 아래 성만 남았습니다.</p>';
  const rows = L.slice(0, 12).map(x => `<li><b>${esc(x.t.name)}</b> <span class="sc">${esc(x.t.owner ? F(x.t.owner).n : '주인 없음')} · 수비 ${fmt(x.t.troops)}</span> — ${x.why ? `<span class="sc">${esc(x.why)}</span>` : `${esc(x.c.name)} 병력 ${fmt(x.spare)}로, 함락 승산 <b>${x.ch}%</b>, 약 ${x.mo}달`}${x.woo ? ` <span class="sc">· 🤝 회유 ${x.woo}% (금 ${fmt(x.wc)})</span>` : ''}</li>`).join('');
  const nW = L.filter(x => x.woo).length, wooB = nW ? [{ t: `🤝 주인 없는 성 회유(${nW}곳)`, f: () => staffSay(wooAll()) }] : [];
  for (const f of surSmall().slice(0, 2)) wooB.push({ t: `🏳 ${F(f).n}에 항복 권유(${Math.round(surChance(f) * 100)}%)`, f: () => staffSay(surrender(f)) });
  { const far = L.filter(x => !x.woo && (x.ch == null || x.ch < 30) && x.t.owner && atWar(S.player, x.t.owner)).map(x => { const tq = CITY_HEX[x.t.id]; const m = fCities(S.player).slice().sort((a, b) => hdist(CITY_HEX[a.id], tq) - hdist(CITY_HEX[b.id], tq))[0]; return m ? { x, m } : null; }).filter(Boolean)[0];
    if (far) wooB.push({ t: `🛡 ${far.m.name}(으)로 병력 모으기`, f: () => staffSay(doTransferAll(far.m)) }); } /* 멀리 남은 성: 가장 가까운 우리 성에 모아 두면 다음 안내에서 승산이 오름 */
  const say = go.length ? `장군님, 남은 성 ${L.length}곳. 지금 칠 만한 곳은 ${go.slice(0, 3).map(x => `${x.t.name}(${x.c.name}에서 ${x.ch}%)`).join(', ')}입니다. 모두 출진할까요?` : `장군님, 남은 성 ${L.length}곳. 아직 승산 50%를 넘는 곳이 없습니다. ${nW ? '주인 없는 성은 싸우지 않고 회유할 수 있습니다.' : '가까운 성으로 병력을 먼저 모으십시오.'}`;
  staffCard('남은 성 공략 안내', `${note}<ul style="max-height:38vh;overflow:auto;margin:4px 0">${rows}</ul>${L.length > 12 ? `<p class="sc">그 밖에 ${L.length - 12}곳</p>` : ''}<p class="sc">「모두 출진」은 승산 50% 이상인 성만, 성마다 가장 좋은 우리 성에서 1,500을 남기고 보냅니다. 따로 치실 때는 「○○ 병력으로 △△ 쳐」.</p>`, say,
    go.length ? [{ t: `모두 출진(${go.length}곳)`, kw: 'ok', f: () => { const used = new Set(), done = []; for (const x of go) { if (used.has(x.c.id)) continue; used.add(x.c.id); const r = directAttack(x.c, x.t); if (/^명 받았습니다/.test(r)) done.push(x.t.name); } staffSay(done.length ? `명 받았습니다. ${done.join(', ')}로 출진합니다.` : '장군님, 출진할 부대가 없습니다.'); } }, ...wooB, { t: '그만두자', kw: 'no' }] : wooB.length ? [{ ...wooB[0], kw: 'ok' }, { t: '알겠다' }] : [{ t: '알겠다', kw: 'ok' }]);
  showEventsSoon();
}
function leftVoice(h) { /* 1229b 「남은 성 몇 곳이야」·「천하통일까지 얼마나 남았어」 */
  if (/(공략|어떻게쳐|어떻게공격|마무리|남은성.*(안내|어떻게|칠까|쳐))/.test(h) && !/(도장|박사)/.test(h)) { campaignGuide(); return '남은 성 공략 안내를 올립니다.'; }
  if (!/(남은성|남은곳|몇곳남|몇개남|얼마나남|통일까지|천하통일)/.test(h)) return null;
  const rest = S.cities.filter(c => !cityOk(c)); if (!rest.length) return '장군님, 남은 성이 없습니다.';
  const by = {}; for (const c of rest) { const k = c.owner ? F(c.owner).n : '주인 없는 땅'; (by[k] ||= []).push(c.name); }
  return `장군님, 천하통일까지 ${rest.length}곳 남았습니다. ` + Object.entries(by).map(([k, v]) => `${k} ${v.length}곳(${v.slice(0, 4).join('·')}${v.length > 4 ? ' 등' : ''})`).join(', ') + '. 「공략 안내」라고 하시면 성마다 칠 길과 승산을 보여 드립니다.';
}
function hongVoice(h) {
  { const r = leftVoice(h); if (r) return r; }
  if (!/(홍익인간|문화승리|손잡은나라|벗나라)/.test(h)) return null;
  const fr = hongFriends(), near = S.order.filter(f => f !== S.player && F(f)?.alive && !fr.includes(f)).sort((a, b) => hogOf(b) - hogOf(a)).slice(0, 2);
  return S.hongWin ? `장군님, 이미 홍익인간 승리를 이루었습니다. 문화로 맺은 벗 ${fr.length}나라입니다.` : `장군님, 문화로 맺은 벗 ${fr.length}나라, 세 나라면 홍익인간 승리입니다.${near.length ? ` 가까운 나라는 ${near.map(f => `${F(f).n}(호감 ${hogOf(f)})`).join(', ')}입니다. 호감 ${HONG_HOG}이면 손을 청해 옵니다.` : ''}`;
}

/* ───── 1229b 백가제해 스승들 — 백제 박사 (총사령관 12/27 「최고의 전문가이자 스승이자 문화 사절이며 문화 기둥이며 문화 외교관」) ─────
   실존 박사들(고흥 375·단양이 513·554·588)은 660년보다 앞선 사람들 → 게임의 박사는 그 전통을 잇는 「후배 박사」(이름 없음, 상상).
   S.baksa = [{ r: 역할, city: 우리 성 id | abroad: 성 id, t0, until }] — 우리 성에 모시거나 이웃 나라에 보냄. 보낸 박사는 두 해 뒤 교대(『일본서기』 단양이→고안무). */
const BAKSA = {
  ogyeong: { n: '오경박사', d: '경전 — 인재와 문화', rec: '513년 백제가 오경박사 단양이를 보냈고, 516년 고안무를 보내 교대했다 — 『일본서기』 게이타이 7·10년' },
  ui: { n: '의박사', d: '의술 — 병사와 백성 회복', rec: '554년 의박사 왕유릉타와 약초 캐는 이들을 보냈다 — 『일본서기』 긴메이 15년' },
  ryeok: { n: '역(曆)박사', d: '달력·천문 — 농사와 군량', rec: '554년 역(曆)박사 왕보손을 보냈다 — 『일본서기』 긴메이 15년' },
  yeok: { n: '역(易)박사', d: '주역 — 앞일 살피기', rec: '554년 역(易)박사 왕도량을 보냈다 — 『일본서기』 긴메이 15년' },
  wa: { n: '와박사', d: '기와 — 성벽과 집', rec: '588년 와박사 넷을 절 짓는 장인과 함께 보냈다 — 『일본서기』 스슌 원년' },
  noban: { n: '노반박사', d: '탑 꼭대기 쇠 장식 — 탑과 민심', rec: '588년 노반박사 백매순을 보냈다 — 『일본서기』 스슌 원년' },
  sagwan: { n: '사관 박사', d: '역사 기록 — 나라의 기억', rec: '박사 고흥을 얻어 비로소 『서기』가 생겼다 — 『삼국사기』 근초고왕 30년(375)' } };
const BAKSA_COST = 300, BAKSA_ABROAD = 3; /* 총사령관 12/27: 성마다 문화센터 — 지방 성은 스승 한 분, 수도는 모든 스승(게임 규칙, 기록에 있는 제도 아님) */
const bkFind = h => { if (/(주역|점괘|易)박사/.test(h)) return 'yeok'; if (/(달력|천문|역법|曆)박사/.test(h)) return 'ryeok'; if (/(사관|역사|고흥)박사/.test(h)) return 'sagwan'; if (/기와박사|와박사/.test(h)) return 'wa'; if (/노반박사/.test(h)) return 'noban'; if (/오경박사|경전박사/.test(h)) return 'ogyeong'; if (/의박사|의원박사|의술박사/.test(h)) return 'ui'; if (/역박사/.test(h)) return 'ryeok'; return null; };
function baksaIntro() {
  if (S.bkIntro) return; S.bkIntro = 1;
  evq('백가제해 스승들', `<div class="quote" style="border-color:#ffd56a">백 집이 바다를 건너와 나라를 세웠고, 백 가지 재주가 다시 바다를 건너가 이웃을 일깨웠다.<div class="sc" style="margin-top:6px">앞은 『수서』의 나라 이름 풀이, 뒤는 총재님 말씀에서 얻은 우리 풀이입니다.</div></div><p>백제는 학자뿐 아니라 의원·천문가·기와와 쇠를 다루는 장인의 손까지 「박사」로 높였습니다. 박사는 최고의 전문가이자 스승이며, 문화를 전하는 외교관이었습니다.</p><p><b>문화센터</b>: 수도에는 일곱 스승이 모두 계시고, 다른 성에는 스승 한 분을 골라 모십니다. 이웃 나라에는 박사를 보내 가르치게 합니다. <span class="sc">(게임 규칙)</span></p><p class="sc">百濟開國已來，未有以文字記事。至是，得博士高興，始有《書記》。 — 『삼국사기』 근초고왕 30년</p><p class="sc">이름 있는 박사들은 660년보다 앞선 사람들입니다. 게임의 박사는 그 전통을 잇는 후배 박사들입니다(상상).</p>`);
}
function baksaHire(k, c, abroad) {
  const b = BAKSA[k], fa = F(S.player), L = (S.baksa ||= []);
  if (!b || !c) return '어느 박사를 어느 성에 모실까요?';
  if (abroad && L.filter(x => x.abroad != null).length >= BAKSA_ABROAD) return `장군님, 이웃 나라에는 박사를 ${BAKSA_ABROAD}분까지 보낼 수 있습니다.`;
  const jj = (S.jeja || {})[k] || 0;
  if (!jj && fa.gold < BAKSA_COST) return `장군님, 박사를 모시려면 금 ${BAKSA_COST}이 있어야 합니다. 스승들이 제자를 길러 내면 금 없이 보낼 수 있습니다.`;
  if (abroad) { if (c.owner === S.player) abroad = false; else if (c.owner && rel(S.player, c.owner) === 'war' && hogOf(c.owner) < 60) return `장군님, ${F(c.owner).n}과는 싸우는 중이라 박사를 보낼 수 없습니다. 스님이나 사신을 먼저 보내 호감을 올리십시오.`; }
  else if (c.owner !== S.player) return `${eun(cname(c))} 우리 성이 아닙니다. 「보내」라고 하시면 그 나라로 보냅니다.`;
  if (!abroad && c === capital(S.player)) return `장군님, 수도 ${cname(c)}에는 일곱 스승이 모두 계십니다. 다른 성을 고르십시오.`;
  const had = !abroad && L.find(x => x.city === c.id && x.abroad == null);
  if (had && had.r === k) return `${cname(c)} 문화센터에는 이미 ${b.n}가 계십니다.`;
  const viaJ = jj > 0; if (viaJ) S.jeja[k] = jj - 1; else fa.gold -= BAKSA_COST; baksaIntro(); showEventsSoon(); const jt = viaJ ? '우리 성에서 길러 낸 제자 ' : '';
  if (abroad) { L.push({ r: k, abroad: c.id, t0: S.turn, until: S.turn + 24 }); addCult(S.player, 2); if (c.owner) addHog(c.owner, 5); return `명 받았습니다. ${jt}${b.n}를 ${cname(c)}에 보냅니다. 두 해 동안 가르치고, 그 뒤 교대를 여쭙겠습니다.`; }
  if (had) S.baksa = L.filter(x => x !== had);
  S.baksa.push({ r: k, city: c.id, t0: S.turn }); addCult(S.player, 1);
  return `명 받았습니다. ${cname(c)} 문화센터에 ${jt}${b.n}를 모셨습니다${had ? `(${BAKSA[had.r].n}는 수도로 돌아갑니다)` : ''}. ${b.d.split(' — ')[1]}에 힘씁니다.`;
}
function baksaMonth() {
  const L = S.baksa || [], keep = [], cap = capital(S.player);
  const capV = cap ? Object.keys(BAKSA).map(r => ({ r, city: cap.id, t0: 0, cap: 1 })) : [];
  const seen = new Set();
  for (const x of L.concat(capV)) {
    if (x.abroad == null) { if (!x.cap && cap && x.city === cap.id) { keep.push(x); continue; } const key = x.city + ':' + (x.cap ? x.r : ''); if (seen.has(key)) continue; seen.add(key); }
    const b = BAKSA[x.r]; if (!b) continue;
    if (x.abroad != null) {
      const c = cityById(x.abroad); if (!c) continue;
      if (c.owner && c.owner !== S.player) addHog(c.owner, 1);
      if ((S.turn - x.t0) % 4 === 3) { const miss = CCARD.map((_, i) => i).filter(i => !(ccOf(c) >> i & 1)); if (miss.length) { const ci = miss[Math.floor(Math.random() * miss.length)]; (S.cc ||= {})[c.id] = ccOf(c) | (1 << ci); setMin(c, minOf(c) + 5); news(`${cname(c)}에 간 ${b.n}가 「${CCARD[ci].k} — ${CCARD[ci].n}」${eul(CCARD[ci].n).slice(CCARD[ci].n.length)} 가르쳤습니다.`); } }
      if (S.turn >= x.until) {
        const fa = F(S.player), cost = 200;
        staffCard('박사 교대 — ' + c.name, `장군님, <b>${esc(cname(c))}</b>에서 두 해를 가르친 ${b.n}의 임기가 끝났습니다. 다음 박사를 보내 교대할까요? (금 ${cost})<br><span class="sc">실제 역사: ${esc(BAKSA.ogyeong.rec)}</span>`, `장군님, ${cname(c)}의 ${b.n}를 교대할까요?`,
          [{ t: '교대한다', kw: 'ok', f: () => { if (fa.gold < cost) { news('금이 모자라 박사가 돌아왔습니다.'); return; } fa.gold -= cost; (S.baksa ||= []).push({ r: x.r, abroad: c.id, t0: S.turn, until: S.turn + 24 }); if (c.owner) addHog(c.owner, 4); addCult(S.player, 2); news(`새 ${b.n}가 ${cname(c)}으로 떠났습니다. 앞 박사는 돌아와 후배를 가르칩니다.`); } },
           { t: '돌아오게 한다', kw: 'no', f: () => news(`${b.n}가 ${cname(c)}에서 돌아왔습니다.`) }]);
        continue;
      }
      keep.push(x); continue;
    }
    const c = cityById(x.city); if (!c || c.owner !== S.player) { if (!x.cap) news(`${b.n}가 성을 잃어 몸을 피했습니다.`); continue; }
    const m = S.turn - x.t0;
    if (!x.cap && m > 0 && m % 12 === 0) { (S.jeja ||= {})[x.r] = (S.jeja[x.r] || 0) + 1; news(`${cname(c)} 문화센터의 ${b.n}가 제자를 길러 냈습니다. 다른 성이나 이웃 나라에 금 없이 보낼 수 있습니다.`); }
    if (x.cap && x.r === Object.keys(BAKSA)[Math.floor(S.turn / 6) % 7] && S.turn % 6 === 5) { (S.jeja ||= {})[x.r] = (S.jeja[x.r] || 0) + 1; news(`수도 ${cname(c)}에서 ${b.n}의 제자가 자라 스승이 되었습니다.`); }
    if (x.r === 'ogyeong') { if (m % 2 === 1) addCult(S.player, 1); setMin(c, minOf(c) + 1); }
    else if (x.r === 'ui') { c.troops = Math.round(c.troops * 1.01 + 60); for (const a of fArmies(S.player)) if (hdist(a.q, CITY_HEX[c.id]) <= 3 && a.peak && a.troops < a.peak) a.troops = Math.min(a.peak, Math.round(a.troops * 1.03)); setMin(c, minOf(c) + 1); }
    else if (x.r === 'ryeok') { c.agri = Math.min(999, c.agri + 2); if (S.month === 9) { F(S.player).food += 600; } }
    else if (x.r === 'yeok') { if (m % 3 === 2) { const near = S.armies.filter(a => a.f !== S.player && atWar(S.player, a.f)).map(a => ({ a, d: Math.min(...fCities(S.player).map(mc => hdist(a.q, CITY_HEX[mc.id]))) })).sort((p, q) => p.d - q.d)[0]; news(near && near.d <= 10 ? `${x.cap ? '수도' : cname(c)}의 역(易)박사가 살피니: ${F(near.a.f).n}의 군 약 ${fmt(Math.max(100, Math.round(near.a.troops / 100) * 100))}이 우리 땅 ${koCnt(near.d)} 칸 앞에 있습니다.` : `${x.cap ? '수도' : cname(c)}의 역(易)박사가 살피니: 당분간 큰 군의 움직임은 없습니다.`); } }
    else if (x.r === 'wa') { c.def = Math.min(999, c.def + 20); }
    else if (x.r === 'noban') { setMin(c, minOf(c) + 2); if (m === 6 && !(ccOf(c) >> 2 & 1)) { (S.cc ||= {})[c.id] = ccOf(c) | 4; news(`${cname(c)}에 노반박사가 세운 탑이 올라갔습니다. 「주 — 기와와 절」이 퍼졌습니다.`); } }
    else if (x.r === 'sagwan') { if (m % 2 === 1) addCult(S.player, 1); if (m % 12 === 11) news(`${x.cap ? '수도' : cname(c)}의 사관 박사가 한 해의 일을 기록했습니다. 우리 문화 ${cultOf(S.player)}.`); }
    if (!x.cap) keep.push(x);
  }
  S.baksa = keep.concat((S.baksa || []).filter(x => !L.includes(x)));
}
function baksaUI() {
  if (!S) return; const L = S.baksa || [];
  const cap = capital(S.player), home = fCities(S.player).filter(c => c !== cap);
  const rows = `<li><b>${esc(cap ? cname(cap) : '수도')}</b>(수도) — 일곱 스승 모두</li>` + home.map(c => { const x = L.find(y => y.city === c.id && y.abroad == null); return `<li>${esc(cname(c))} — ${x ? `<b>${BAKSA[x.r].n}</b>` : '<span class="sc">비어 있음</span>'}</li>`; }).join('') + L.filter(x => x.abroad != null).map(x => { const c = cityById(x.abroad); return `<li>🚢 <b>${BAKSA[x.r].n}</b> — ${esc(c ? cname(c) : '?')} (파견, ${Math.max(0, x.until - S.turn)}달 남음)</li>`; }).join('');
  modal(`<h2>🎓 백가제해 스승들 — 문화센터</h2><ul style="max-height:40vh;overflow:auto">${rows}</ul><p>길러 낸 제자: ${Object.entries(S.jeja || {}).filter(([, n]) => n > 0).map(([r, n]) => `${BAKSA[r].n} ${n}`).join(', ') || '아직 없음'} <span class="sc">— 제자는 금 없이 다른 성·이웃 나라로 보냅니다</span></p><p class="sc">말로: 「의박사 사비성에 모셔」, 「오경박사 왜에 보내」, 「박사 어때」. 한 분 금 ${BAKSA_COST}.</p><div class="pick">${Object.entries(BAKSA).map(([k, b]) => `<button class="pk" data-m="bk:${k}"><b>${b.n}</b><span>${b.d}</span></button>`).join('')}</div><div class="row"><button class="act" data-m="x">닫기</button></div>`).then(v => {
    if (!v || !String(v).startsWith('bk:')) return; const k = v.slice(3), b = BAKSA[k];
    const c = (V.sel?.city != null ? cityById(V.sel.city) : null), cap2 = capital(S.player), mine = c && c.owner === S.player && c !== cap2 ? c : (fCities(S.player).find(m => m !== cap2 && !(S.baksa || []).some(y => y.city === m.id && y.abroad == null)) || fCities(S.player).find(m => m !== cap2));
    if (!mine) { staffSay('장군님, 수도 말고 모실 성이 없습니다.'); return; }
    staffCard(b.n, `<b>${b.n}</b> — ${b.d}.<br><span class="sc">실제 역사: ${esc(b.rec)}</span><br>${esc(cname(mine))}에 모실까요? 다른 성이나 이웃 나라는 말로 일러 주십시오.`, `${b.n}를 ${cname(mine)}에 모실까요?`, [{ t: '모신다', kw: 'ok', f: () => staffSay(baksaHire(k, mine, false)) }, { t: '그만두자', kw: 'no' }]);
    showEventsSoon();
  });
}
function baksaVoice(h) {
  if (!/박사/.test(h)) return null;
  if (/(어때|보고|현황|몇|누구)/.test(h) && !/(모셔|보내|파견)/.test(h)) { const L = S.baksa || []; return L.length ? `장군님, 수도에 일곱 스승, 그 밖에 ${L.length}분입니다. ${L.map(x => `${BAKSA[x.r].n} ${cname(cityById(x.abroad ?? x.city) || { name: '?' })}${x.abroad != null ? '(파견)' : ''}`).join(', ')}.` : '장군님, 수도에 일곱 스승이 계시고, 다른 성 문화센터는 비어 있습니다. 메뉴의 「백가제해 스승들」에서 고르십시오.'; }
  const k = bkFind(h); if (!k) return /(모셔|보내|파견)/.test(h) ? '어느 박사를 모실까요? 오경·의·역·와·노반·사관 박사가 있습니다.' : null;
  const abroad = /(보내|파견)/.test(h) && !/모셔/.test(h);
  let c = cityHits(h, S.cities)[0]?.c;
  if (!c) { const f = S.order.find(f => f !== S.player && F(f)?.alive && h.includes(F(f).n)); if (f) c = capital(f) || fCities(f)[0]; }
  if (!c) c = abroad ? null : (V.sel?.city != null ? cityById(V.sel.city) : capital(S.player));
  return baksaHire(k, c, abroad);
}
/* 갇힌 포로: 달마다 마음이 약해짐 (총사령관 하명 1227f) */
const prisLoy = x => Math.max(0, 100 - (x.pm || 0) * (x.firm ? 4 : 14));
/* ───── 평시 등용 임무 (1227h): 「○○ 등용해」 → 누구에게 맡길지 여쭙고, 다음 달 첫머리에 결과 ───── */
const offLoy = o => { if (!o.f || o.st !== 'serve') return 0; if (F(o.f)?.ruler === o.id) return 100; const base = o.loy ?? Math.min(98, 55 + (o.id * 37) % 40 + (o.lead + o.war > 170 ? 10 : 0)); return Math.max(10, base - (fCities(o.f).length <= 2 ? 15 : 0)); };
function recruitChance(ag, t) { const r0 = recruitChance0(ag, t); if (!r0) return 0; const hf = t.f && t.f !== S.player ? t.f : t.prev; return Math.max(.01, Math.min(.95, r0 + (hf ? (hogOf(hf) - 50) / 500 : 0) + Math.max(0, cultOf(S.player) - 50) / 1000 + inpumB())); }
function recruitChance0(ag, t) {
  const pol = ag.pol + (ag.sk === '등용' ? 15 : 0) + (ag.sk === '인덕' ? 8 : 0);
  if (t.st === 'free') return Math.min(.92, .45 + pol / 400 + Math.min(.3, (t.rtry || 0) * .06));
  const tb = Math.min(.3, (t.rtry || 0) * .06); /* 1228v: 거듭 권하면 마음이 조금씩 열림 */
  if (t.st === 'pris') return t.prev && F(t.prev)?.ruler === t.id && F(t.prev)?.alive ? 0 : Math.min(.9, .3 + pol / 400 + Math.min(.3, (100 - prisLoy(t)) / 250) + tb);
  if (F(t.f)?.ruler === t.id) return 0;
  return Math.max(.03, Math.min(.75, (100 - offLoy(t)) / 100 * (.45 + pol / 220) + Math.min(.3, (t.rtry || 0) * .06)));
}
function recruitAgents(t) { return S.offs.filter(o => o.st === 'serve' && o.f === S.player && o.army == null && !o.done && o.city && (S.recruits || []).every(m => m.a !== o.id)).sort((p, q) => recruitChance(q, t) - recruitChance(p, t)); }
function recruitAsk(t, skip = 0) {
  if (t.f === S.player && t.st === 'serve') return staffSay(`${eun(t.name)} 이미 우리 장수입니다.`);
  if ((S.recruits || []).some(m => m.t === t.id)) return staffSay(`${t.name}에게는 이미 사람을 보냈습니다. 다음 달에 결과를 아뢰겠습니다.`);
  const ag = recruitAgents(t)[skip];
  if (!ag) return staffSay('지금 등용 임무를 맡을 장수가 없습니다. 다음 달에 다시 여쭙겠습니다.');
  const pc = Math.round(recruitChance(ag, t) * 100), c = cityById(t.city);
  const who = t.st === 'pris' ? `우리 옥에 갇힌 ${t.name}(마음 ${prisLoy(t)})` : t.st === 'free' ? `재야의 ${t.name}` : `${F(t.f).n}의 ${t.name}(충성 ${offLoy(t)})`;
  const king = (t.st === 'pris' && t.prev && F(t.prev)?.ruler === t.id && F(t.prev)?.alive) || (t.st === 'serve' && F(t.f)?.ruler === t.id);
  const why = king ? `${t.name}은(는) ${F(t.prev || t.f).n}의 왕이라, 그 나라가 남아 있는 한 끝내 우리 편이 되지 않습니다.`.replace(`${t.name}은(는)`, eun(t.name))
    : t.rtry ? `거듭 사람을 보내 마음이 조금 열렸습니다(${t.rtry}번째).` : t.st === 'pris' ? '옥에 오래 둘수록 마음이 약해집니다.' : t.st === 'serve' ? '충성이 낮을수록 잘 넘어옵니다.' : '재야 인물은 비교적 잘 옵니다.';
  const other = () => { const o2 = recruitCands().find(x => x !== t); if (o2) recruitAsk(o2); else staffSay('장군님, 지금 다른 인재는 없습니다.'); };
  const choices = [];
  if (!king && pc > 0) choices.push({ t: '보내라', kw: 'ok', f: () => { (S.recruits = S.recruits || []).push({ a: ag.id, t: t.id, city: t.city, turn: S.turn }); ag.done = true; staffSay(`명 받았습니다. ${ag.name}을(를) ${t.name}에게 보냅니다. 충성!`.replace(`${ag.name}을(를)`, eul(ag.name))); refresh(); autosave(); } });
  if (!king && recruitAgents(t)[skip + 1]) choices.push({ t: '다른 장수를 보내', f: () => recruitAsk(t, skip + 1) });
  if (t.st === 'pris') choices.push({ t: '풀어 줘라', kw: king ? 'ok' : undefined, f: () => { releasePris(t); staffSay(`${eul(t.name)} 풀어 주었습니다.`); refresh(); autosave(); } });
  choices.push({ t: '다른 인재', f: other });
  choices.push({ t: '그만 물어봐', f: () => { t.noAsk = 1; staffSay(`예, ${t.name} 등용은 다시 여쭙지 않겠습니다.`); } });
  choices.push({ t: '그만두자', kw: 'no', f: () => { t.rAskT = S.turn + 4; } });
  const html = king ? `<b>${esc(who)}</b>${c ? ` — ${esc(c.name)}에 있습니다` : ''}.<br><b>등용할 수 없습니다.</b> ${esc(why)}<br>${t.st === 'pris' ? '풀어 주시거나 옥에 그대로 두시고, 다른 인재를 찾으시기를 건의합니다.' : '다른 인재를 찾으시기를 건의합니다.'}`
    : `<b>${esc(who)}</b>${c ? ` — ${esc(c.name)}에 있습니다` : ''}. 성공 가능성은 약 <b>${pc}%</b>입니다. <span class="sc">${esc(why)}</span><br>등용 임무를 <b>${esc(ag.name)}</b>(정치 ${ag.pol} · ${esc(ag.sk)})에게 맡기시겠습니까?<span class="sc"> 결과는 다음 달 첫머리에 아뢰겠습니다.</span>`;
  const say = king ? `장군님, ${why} ${t.st === 'pris' ? '풀어 주시기를 건의합니다.' : '다른 인재를 찾으시기를 건의합니다.'}` : `장군님, ${who}, 성공 가능성은 약 ${pc}%입니다. ${ag.name}에게 맡기시겠습니까?`;
  staffCard(king ? '등용 — 안 되는 사람' : '등용 임무', html, say, choices);
  showEvents();
}
/* 1230t 총재 12/30 15:00 「적용된(등용된) 장수들은 수도로 모여야지」「수도로 오든지 특정 지역으로 바로 파견할 수 있게」:
   새로 우리 편이 된 장수는 수도로. 단, 그 성을 지킬 우리 장수가 한 명도 없으면 한 명은 남김. 도착은 소식 한 줄. */
function idleOffAt(cid, but) { return S.offs.filter(x => x.st === 'serve' && x.f === S.player && x.city === cid && x.army == null && !(but && but.includes(x))); }
function newOffsHome(list, quiet) {
  const cap = capital(S.player); if (!cap) return []; const moved = [], kept = new Set();
  for (const o of list.slice().sort((a, b) => (b.lead + b.war) - (a.lead + a.war))) {
    const c = o.city != null ? cityById(o.city) : null;
    if (c && c.owner === S.player && c !== cap && !kept.has(c.id) && !idleOffAt(c.id, list).length) { kept.add(c.id); continue; }
    o.city = cap.id; moved.push(o);
  }
  if (moved.length && !quiet) news(`새 장수 ${moved.map(o => o.name).join('·')}, 수도 ${cap.name}에 도착했습니다.`);
  return moved;
}
const NEWO = [];
function adoptOff(o) { NEWO.push(o); if (!NEWO.t) NEWO.t = setTimeout(() => { NEWO.t = 0; try { newOffsHome(NEWO.splice(0).filter(x => x.f === S.player && x.st === 'serve')); } catch (e) {} }, 0); }
function needyCities(n = 2) {
  const en = S.cities.filter(c => c.owner && c.owner !== S.player && atWar(S.player, c.owner));
  return fCities(S.player).filter(c => c !== capital(S.player) && !idleOffAt(c.id).length).map(c => ({ c, d: Math.min(99, ...en.map(e => hdist(CITY_HEX[c.id], CITY_HEX[e.id]))) })).sort((a, b) => a.d - b.d).slice(0, n).map(x => x.c);
}
function gatherToCap() {
  const cap = capital(S.player); if (!cap) return '장군님, 수도가 없습니다.'; const moved = [];
  for (const c of fCities(S.player)) { if (c === cap) continue; const l = idleOffAt(c.id).sort((a, b) => (b.lead + b.war) - (a.lead + a.war)); for (const o of l.slice(1)) { o.city = cap.id; moved.push(o); } }
  refresh(); autosave();
  return moved.length ? `명 받았습니다. 장수 ${moved.length}명을 수도 ${cap.name}로 불러 모았습니다. 성마다 지킬 장수 한 명씩과 싸움터의 장수는 그대로 둡니다.` : '장군님, 성마다 지킬 장수 한 명씩뿐이라 더 불러올 장수가 없습니다.';
}
function recruitMonth() {
  const ms = S.recruits || []; if (!ms.length) return; S.recruits = [];
  const lines = [], says = [];
  for (const m of ms) {
    const ag = offById(m.a), t = offById(m.t); if (!ag || !t) continue;
    if (t.city !== m.city || t.army != null) { lines.push(`${eun(t.name)} 다른 곳으로 옮겨 ${ag.name}이(가) 만나지 못했습니다.`.replace(`${ag.name}이(가)`, iga(ag.name))); continue; }
    if (Math.random() < recruitChance(ag, t)) {
      const home = capital(S.player); (ms.joined ||= []).push(t.id); if (m.auto) ms.autoN = (ms.autoN || 0) + 1;
      const wasF = t.st === 'serve' ? t.f : null;
      t.st = 'serve'; t.f = S.player; t.city = home.id; t.prev = null; t.jail = null; t.army = null; t.done = true;
      if (wasF) checkRuler(wasF);
      lines.push(`${iga(t.name)} ${ag.name}의 설득에 마음을 열고 우리 편이 되었습니다! (${home.name})`); says.push(`${iga(t.name)} 등용되었습니다.`); news(`${iga(t.name)} ${F(S.player).n}에 들어왔습니다.`);
    } else { t.rtry = (t.rtry || 0) + 1; t.rAskT = S.turn + 2; lines.push(`${eun(t.name)} ${ag.name}의 설득을 물리쳤습니다. 등용에 실패했습니다. 마음은 조금 열렸습니다.`); says.push(`${t.name} 등용은 실패했습니다.`); }
  }
  if (lines.length && !says.some(x => /등용되었/.test(x))) { for (const x of lines) news(x); return; } /* 1229j 밤 시험: 실패만 있으면 창 대신 소식 한 줄(창이 너무 잦음) */
  const J = (ms.joined || []).map(offById).filter(Boolean), cap = capital(S.player);
  if (J.length && ms.autoN === J.length) { for (const x of lines) news(x); news(`새 장수 ${J.map(o => o.name).join('·')}, 수도 ${cap.name}에 도착했습니다.`); return; }
  const need = J.length ? needyCities(2) : [];
  const sendTo = c => { for (const o of J) if (o.st === 'serve' && o.f === S.player && o.army == null) o.city = c.id; refresh(); autosave(); staffSay(`명 받았습니다. ${J.map(o => o.name).join(', ')}${J.length > 1 ? ' 장군들을' : ' 장군을'} ${c.name}에 보냅니다.`); };
  const ch = J.length ? [{ t: J.length > 1 ? '모두 수도로' : '수도로', kw: 'ok', f: () => news(`새 장수 ${J.map(o => o.name).join('·')}, 수도 ${cap.name}에 도착했습니다.`) }].concat(need.map(c => ({ t: `${c.name}에 보내 (장수 없음)`, f: () => sendTo(c) }))) : null;
  if (lines.length) { evq('등용 결과', `<ul class="log">${lines.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` + (J.length ? `<p class="sc">새 장수는 수도 ${esc(cap.name)}에 모입니다. 다른 성으로 바로 보내려면 「○○에 보내」라고 말씀하십시오.${need.length ? ` 장수가 없는 성: ${esc(need.map(c => c.name).join(', '))}.` : ''}</p>` : ''), ch); const e = EV[EV.length - 1]; e.say = '장군님, ' + (says.length ? says.join(' ') : lines.join(' ')) + (J.length ? ` 새 장수는 수도 ${cap.name}에 모입니다.${need.length ? ` 장수가 없는 ${need[0].name}에 보낼까요?` : ''}` : ''); if (J.length) e.recJ = J.map(o => o.id); }
}
/* ───── 왕들의 한마디 + 포로 외교 (1227j) ─────
   대사는 모두 게임이 지어낸 「상상 대사」. 뼈 있지만 코믹하게, 다른 나라를 얕보는 말은 넣지 않음.
   얼굴 자리: .kface[data-face=나라] — 나중에 그림만 끼우면 됨 */
const KINGS = { s660: {
  baekje: { who: '의자왕', v: 'M3', hi: '장군, 짐이 믿을 사람은 그대뿐이오.', ok: '좋소. 백제는 한 번 한 약속을 물리지 않소.', no: '그 값으로는 짐의 체면이 서지 않소.', pay: '그대 장수는 잘 먹이고 있소. 밥값은 받아야겠소.', ask: '짐의 장수를 돌려주시오. 값은 넉넉히 치르리다.' },
  silla: { who: '김춘추 (태종무열왕)', v: 'M2', hi: '삼한을 하나로 묶을 사람은 나요. 비키시오.', ok: '좋소. 이번엔 셈이 딱 맞는구려.', no: '셈이 안 맞소. 신라는 밑지는 장사는 안 하오.', pay: '포로도 밥은 먹소. 셈은 셈대로 합시다.', ask: '우리 장수를 돌려주시오. 신라는 셈이 정확하오.' },
  goguryeo: { who: '연개소문 (대막리지)', v: 'M4', hi: '당나라 놈들이라면 내가 먼저 베겠소!', ok: '시원하게 됐소! 술은 내가 사리다.', no: '흥정은 장사치나 하는 것이오. 다시 오시오.', pay: '사내답게 값을 부르시오. 너무 깎지는 마시오!', ask: '우리 장수를 풀어 주시오. 그 값은 당군 목으로 갚으리다.' },
  tang: { who: '당 고종', v: 'M5', hi: '작은 나라가 감히 대국의 배를 막느냐?', ok: '대국은 통이 크다. 가져가라.', no: '짐의 장수가 그리 싸 보이느냐?', pay: '대국의 옥에서 지낸 값이다. 넉넉히 내라.', ask: '짐의 장수를 돌려보내라. 대국은 값을 넉넉히 치른다.' },
  wa: { who: '나카노오에 황자', v: 'M1', hi: '백제가 부르면 배는 뜹니다. 바람만 허락한다면요.', ok: '좋습니다. 이번 바람은 순풍이군요.', no: '그 값이면 노 젓는 사람 밥값도 안 나옵니다.', pay: '데려가시려면 섭섭지 않게 주십시오. 뱃삯도 있으니.', ask: '우리 사람을 돌려보내 주십시오. 바다 건너 정은 잊지 않습니다.' },
  tibet: { who: '가르 동첸', v: 'M2', hi: '높은 고원에서 보면 그대들 싸움이 한눈에 보이오. 차나 한잔 드시오.', ok: '좋소. 고원의 차처럼 깔끔하게 끝냅시다.', no: '고원은 바람이 세오. 그 값은 날아가 버리오.', pay: '고원의 옥은 춥소. 따뜻한 값을 치르시오.', ask: '우리 사람을 돌려주시오. 고원의 길은 멀어도 은혜는 기억하오.' },
  emishi: { who: '아테루이', v: 'M4', hi: '숲에 들어오면 길을 잃을 것이오. 길은 우리만 아니까.', ok: '좋소. 숲의 약속은 나무처럼 오래 가오.', no: '숲에서는 그런 값 안 쳐주오.', pay: '숲에서 잘 지냈소. 그 값은 받아야겠소.', ask: '우리 사람을 돌려주시오. 숲이 그를 기다리오.' },
} };
const KING_NOTE = '660년 기록: 백제 의자왕, 신라 태종무열왕(김춘추), 고구려는 보장왕 아래 대막리지 연개소문이 실권, 당 고종, 왜는 사이메이 천황 아래 나카노오에 황자가 실권. 대사는 모두 게임이 지어낸 「상상 대사」이고, 얼굴은 모두 상상도입니다.';
const kingOf = f => KINGS[S?.sid]?.[f] || null;
function kingFace(f, txt) {
  const k = kingOf(f), fa = F(f); if (!k || !fa || !txt) return '';
  return `<div class="kq" style="display:flex;gap:10px;align-items:center;margin:4px 0 8px"><div class="kface" data-face="${f}" style="flex:none;width:56px;height:56px;border-radius:50%;background:${fa.c};border:3px solid #ffd56a;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:700;color:#fff">${esc(k.who[0])}</div><div><b>${esc(k.who)}</b> <span class="sc" style="font-size:.72em;opacity:.7">상상 대사</span><br>「${esc(txt)}」</div></div>`;
}
const kingLine = (f, key) => { const k = kingOf(f); return k && k[key] ? { t: k[key], v: k.v } : null; };
function kingsCard() { // 새 판: 왕들이 한마디씩 (넘기기 가능)
  const ks = KINGS[S.sid]; if (!ks) return;
  const fs = ['baekje', 'silla', 'goguryeo', 'tang', 'wa'].filter(f => ks[f] && F(f));
  evq('천하의 왕들', `${fs.map(f => kingFace(f, ks[f].hi)).join('')}<p class="sc">${esc(KING_NOTE)}</p>`, [{ t: '좋다, 시작하자', kw: 'ok' }, { t: '넘기기' }]);
  const e = EV[EV.length - 1]; e.kings = fs.map(f => ({ t: ks[f].hi, v: ks[f].v })); e.say = '천하의 왕들이 한마디씩 했습니다.';
}

/* 포로 값: 능력이 높을수록, 왕이면 세 배 */
function offVal(o) { const b = (o.lead + o.war + o.int + o.pol) / 4; const r = o.prev && F(o.prev)?.ruler === o.id ? 3 : 1; return Math.max(300, Math.round(b * b / 6 * r / 100) * 100); }
const RICE = 8; // 쌀 8 = 금 1
const RES = { gold: '금', food: '쌀', tech: '농사 기술', trea: '보물' };
const TREA_V = 1000;
function myTrea() { const me = F(S.player); if (me.trea == null) me.trea = 2; return me.trea; }
function resVal(r, x) { return r === 'gold' ? x : r === 'food' ? x / RICE : r === 'trea' ? TREA_V * x : r === 'tech' ? x : 0; }
const resTxt = (r, x) => r === 'gold' ? `금 ${fmt(x)}` : r === 'food' ? `쌀 ${fmt(x)}` : r === 'trea' ? `보물 ${x}점` : '농사 기술';
function canPay(r, x) { const me = F(S.player); return r === 'gold' ? me.gold >= x : r === 'food' ? me.food >= x : r === 'trea' ? myTrea() >= x : r === 'tech'; }
function payRes(from, to, r, x) {
  const a = F(from), b = F(to);
  if (r === 'gold') { a.gold -= x; b.gold += x; } else if (r === 'food') { a.food -= x; b.food += x; }
  else if (r === 'trea') { a.trea = (a.trea ?? 2) - x; b.trea = (b.trea ?? 2) + x; }
  else if (r === 'tech') { for (const c of fCities(to)) c.agri += 40; }
}
function kNum(t) {
  t = String(t).replace(/[,\s]/g, ''); if (/^\d+$/.test(t)) return +t;
  const D = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 륙: 6, 칠: 7, 팔: 8, 구: 9 }, U = { 십: 10, 백: 100, 천: 1000 };
  let tot = 0, sec = 0, cur = 0;
  for (const ch of t) { if (/\d/.test(ch)) cur = cur * 10 + +ch; else if (D[ch]) cur = D[ch]; else if (U[ch]) { sec += (cur || 1) * U[ch]; cur = 0; } else if (ch === '만') { tot += ((sec + cur) || 1) * 10000; sec = 0; cur = 0; } }
  return tot + sec + cur;
}
function parseOffer(h) { // 「쌀 오천」「금 팔백」「천 냥」「보물 하나」「기술」
  const N = '[0-9일이삼사오육륙칠팔구십백천만]+';
  let m = h.match(new RegExp(`(금|돈|황금|쌀|군량|식량|양식)(?:을|를|으로|로)?(${N})`)) || null;
  const cut = s => s.replace(/(?<=[십백천만])이$/, '');
  if (m) return { r: /쌀|군량|식량|양식/.test(m[1]) ? 'food' : 'gold', x: kNum(cut(m[2])) };
  m = h.match(new RegExp(`(${N})(냥|석|섬)`)); if (m) return { r: m[2] === '냥' ? 'gold' : 'food', x: kNum(m[1]) };
  if (/보물/.test(h)) { const k = h.match(/보물(?:을|를)?(하나|한개|한점|둘|두개|두점|1|2)/); return { r: 'trea', x: k && /둘|두|2/.test(k[1]) ? 2 : 1 }; }
  if (/(기술|농사법|농법)/.test(h)) return { r: 'tech', x: 1 };
  return null;
}

/* 흥정: mode 'buy' = 우리 장수를 되찾음(우리가 냄), 'sell' = 적 사신이 제 장수를 풀어 달라(그쪽이 냄). 두세 번 오가면 끝 */
function hagCard(H, lead) {
  const o = offById(H.o), f = H.f, fa = F(f), k = kingOf(f);
  const theirP = S.offs.filter(x => x.st === 'pris' && x.f === S.player && x.prev === f);
  const ourP = S.offs.filter(x => x.st === 'pris' && x.f === f && x.prev === S.player);
  const choices = []; let html, say;
  const last = H.round >= 3;
  if (H.mode === 'buy') {
    html = `${kingFace(f, lead || (H.round === 1 ? k?.pay : k?.no) || '')}<b>${esc(o.name)}</b> 장군이 ${esc(fa.n)}의 옥에 갇혀 있습니다. ${esc(eun(fa.n))} 몸값으로 <b>금 ${fmt(H.ask)}</b>(쌀이면 ${fmt(H.ask * RICE)})을 달라 합니다.${last ? ' <b>마지막 값</b>이라 합니다.' : ''}<span class="sc"> 우리 금 ${fmt(F(S.player).gold)} · 쌀 ${fmt(F(S.player).food)} · 보물 ${myTrea()}점. 말로 「쌀 오천 줄게」「금 오백」「○○하고 바꾸자」</span>`;
    say = `${o.name} 장군의 몸값으로 금 ${fmt(H.ask)}을 달라 합니다.${last ? ' 마지막 값이라 합니다.' : ''}`;
    choices.push({ t: `오케이 (금 ${fmt(H.ask)})`, kw: 'ok', f: () => hagTry(H, 'gold', H.ask) });
    if (F(S.player).food >= H.ask * RICE) choices.push({ t: `쌀로 (${fmt(H.ask * RICE)})`, f: () => hagTry(H, 'food', H.ask * RICE) });
    if (!last) choices.push({ t: `깎아 (금 ${fmt(r100(H.ask * .7))})`, f: () => hagTry(H, 'gold', r100(H.ask * .7)) });
    if (myTrea()) choices.push({ t: '보물로', f: () => hagTry(H, 'trea', 1) });
    if (!S.ev.techGiven?.[f]) choices.push({ t: '농사 기술로', f: () => hagTry(H, 'tech', 1) });
    if (theirP.length) choices.push({ t: `${theirP[0].name}과 맞바꿔`, f: () => hagSwap(H, theirP[0]) });
  } else {
    html = `${kingFace(f, lead || k?.ask || '')}${esc(fa.n)} 사신이 왔습니다. 우리 옥의 <b>${esc(o.name)}</b>(마음 ${prisLoy(o)})을 풀어 주면 <b>${resTxt(H.r, H.give)}</b>을 내겠다 합니다.${last ? ' <b>마지막 제안</b>이라 합니다.' : ''}<span class="sc"> 말로 「쌀 오천 받고 풀어 줘」「금 천」「○○하고 바꾸자」</span>`;
    say = `${fa.n} 사신입니다. ${o.name}을 풀어 주면 ${resTxt(H.r, H.give)}을 내겠답니다.${last ? ' 마지막 제안이랍니다.' : ''}`;
    choices.push({ t: `오케이`, kw: 'ok', f: () => hagTry(H, H.r, H.give) });
    if (!last) choices.push({ t: `더 줘 (${resTxt(H.r, r100(H.give * 1.4))})`, f: () => hagTry(H, H.r, r100(H.give * 1.4)) });
    if (ourP.length) choices.push({ t: `${ourP[0].name}과 맞바꿔`, f: () => hagSwap(H, ourP[0]) });
  }
  choices.push({ t: '거부', kw: 'no', f: () => { if (H.mode === 'sell') staffSay('사신을 돌려보냈습니다. 포로는 그대로 가둡니다.'); } });
  staffCard(H.mode === 'buy' ? '포로 되찾기' : '사신 — 포로 협상', html, say, choices);
  const e = EV[EV.length - 1]; e.haggle = H; const kl = lead ? { t: lead, v: k?.v } : kingLine(f, H.mode === 'buy' ? (H.round === 1 ? 'pay' : 'no') : 'ask'); if (kl && k) e.kings = [kl]; if (H.mode === 'sell') { e.kings = [{ t: `${F(f).n}의 사신이옵니다. ${o.name} 장군을 풀어 주시면 ${resTxt(H.r, H.give)}을 드리겠습니다.`, v: 'M4' }].concat(e.kings || []); e.say = '장군님, 받을까요?'; }
}
function hagEnd(H, ok, txt) {
  const k = kingOf(H.f);
  evq(ok ? '협상 타결' : '협상 결렬', `${kingFace(H.f, ok ? k?.ok : k?.no)}<p>${esc(txt)}</p>`);
  const e = EV[EV.length - 1]; e.say = txt; const kl = kingLine(H.f, ok ? 'ok' : 'no'); if (kl) e.kings = [kl];
  news(txt); refresh();
}
function hagDone(H, r, x) {
  const o = offById(H.o);
  if (H.mode === 'buy') {
    if (!canPay(r, x)) return hagEnd(H, false, `${resTxt(r, x)}이 모자라 흥정을 접었습니다.`);
    payRes(S.player, H.f, r, x); if (r === 'tech') (S.ev.techGiven = S.ev.techGiven || {})[H.f] = 1;
    o.st = 'serve'; o.f = S.player; o.prev = null; o.jail = null; o.pm = 0; o.army = null; o.done = true; o.city = capital(S.player).id;
    return hagEnd(H, true, `${resTxt(r, x)}을 치르고 ${o.name} 장군을 되찾았습니다. ${ro(capital(S.player).name)} 돌아옵니다.`);
  }
  if (r !== 'tech') payRes(H.f, S.player, r, x);
  releasePris(o);
  hagEnd(H, true, `${resTxt(r, x)}을 받고 ${eul(o.name)} 풀어 주었습니다.`);
}
function hagTry(H, r, x) { // 우리 제안 → 받거나, 되받아치거나, 깨짐
  const v = resVal(r === 'tech' ? 'tech' : r, r === 'tech' ? r100(offVal(offById(H.o)) * 1.1) : x);
  H.round++;
  if (H.mode === 'buy') {
    if (r !== 'tech' && !canPay(r, x)) { staffSay(`${resTxt(r, x)}이 모자랍니다.`); H.round--; hagCard(H, null); return; }
    const p = v >= H.ask ? 1 : v >= H.min ? .25 + .7 * (v - H.min) / Math.max(1, H.ask - H.min) : 0;
    if (Math.random() < p) return hagDone(H, r, x);
    if (H.round > 3) return hagEnd(H, false, `${iga(F(H.f).n)} 끝내 응하지 않았습니다. ${offById(H.o).name} 장군은 아직 옥에 있습니다.`);
    H.ask = r100(Math.max(H.min, (H.ask + Math.max(v, H.min * .8)) / 2 + 100)); return hagCard(H, H.round >= 3 ? '이게 마지막 값이오. 더는 못 깎소.' : null);
  }
  const want = r === H.r ? x : null, vWant = resVal(r, x), vGive = resVal(H.r, H.give);
  const p = vWant <= vGive ? 1 : vWant <= H.max ? 1 - .7 * (vWant - vGive) / Math.max(1, H.max - vGive) : 0;
  if (Math.random() < p) { if (r !== H.r) { H.r = r; } return hagDone(H, r, want ?? x); }
  if (H.round > 3) return hagEnd(H, false, `${F(H.f).n} 사신이 돌아갔습니다. ${eun(offById(H.o).name)} 그대로 우리 옥에 있습니다.`);
  H.r = r; H.give = r100(Math.min(H.max, (vGive + Math.min(vWant, H.max)) / 2) * (r === 'food' ? RICE : 1)); return hagCard(H, H.round >= 3 ? '이것이 마지막 제안이오.' : null);
}
function hagSwap(H, other) { // 맞교환: 값이 비슷하면 받아들임
  const mine = H.mode === 'buy' ? offById(H.o) : other, theirs = H.mode === 'buy' ? other : offById(H.o);
  const ratio = offVal(theirs) / offVal(mine); H.round++;
  if (ratio >= .75 || Math.random() < ratio - .3) {
    mine.st = 'serve'; mine.f = S.player; mine.prev = null; mine.jail = null; mine.pm = 0; mine.army = null; mine.done = true; mine.city = capital(S.player).id;
    releasePris(theirs);
    return hagEnd(H, true, `${mine.name} 장군과 ${eul(theirs.name)} 맞바꾸었습니다. ${mine.name} 장군이 돌아옵니다.`);
  }
  if (H.round > 3) return hagEnd(H, false, '맞교환을 거절했습니다. 흥정이 깨졌습니다.');
  return hagCard(H, `${theirs.name} 하나로는 ${mine.name}의 값이 안 되오. 웃돈을 얹으시오.`);
}
function ransomAsk(o) { // 우리 장수를 되찾기 (외교 창·참모 건의·말)
  const v = offVal(o), H = { mode: 'buy', o: o.id, f: o.f, ask: r100(v * 1.25), min: r100(v * .7), round: 1 };
  hagCard(H, null); showEventsSoon();
}
function envoyAsk(x) { // 적 사신이 제 장수를 풀어 달라
  const v = offVal(x), food = Math.random() < .4, H = { mode: 'sell', o: x.id, f: x.prev, r: food ? 'food' : 'gold', give: r100(v * .7 * (food ? RICE : 1)), max: v * 1.3, round: 1 };
  hagCard(H, null);
}
function showEventsSoon() { setTimeout(() => { if (!$('modal').classList.contains('on') && EV.length) showEvents(); }, 30); }
function envoyMonth() { // 다음 달 첫머리: 적 사신 / 우리 장수 갇힘 건의 (한 달에 하나)
  S.ev.envT = S.ev.envT || {};
  const held = S.offs.filter(x => x.st === 'pris' && x.f === S.player && x.prev && F(x.prev)?.alive && fCities(x.prev).length);
  for (const x of held.sort((a, b) => offVal(b) - offVal(a))) {
    const f = x.prev, isR = F(f).ruler === x.id;
    if (S.turn - (S.ev.envT[f] ?? -99) < 4) continue;
    if (Math.random() < (isR ? .8 : .3)) { S.ev.envT[f] = S.turn; envoyAsk(x); return; }
  }
  const lost = S.offs.filter(x => x.st === 'pris' && x.prev === S.player && x.f && x.f !== S.player);
  for (const o of lost) { if (S.turn - (o.rsT ?? -99) < 4) continue; o.rsT = S.turn;
    staffCard('우리 장수가 갇혔습니다', `<b>${esc(o.name)}</b> 장군이 ${esc(F(o.f).n)}의 옥에 갇혀 있습니다(${o.pm || 0}달째). 몸값을 치르거나 맞바꾸어 데려올 수 있습니다. 오래 두면 저쪽으로 넘어갈 수 있습니다.`, `${o.name} 장군이 ${F(o.f).n}의 옥에 갇혀 있습니다. 데려오는 협상을 하시겠습니까?`, [{ t: '협상하자', kw: 'ok', f: () => { const v = offVal(o); hagCard({ mode: 'buy', o: o.id, f: o.f, ask: r100(v * 1.25), min: r100(v * .7), round: 1 }, null); } }, { t: '나중에', kw: 'no' }]);
    return; }
}
function haggleVoice(h) { // 흥정 창이 떠 있을 때 말: 「쌀 오천 받고 풀어 줘」「금 오백 줄게」「계백하고 바꾸자」
  const e = V.curEv, H = e?.haggle; if (!H) return false;
  let act = null;
  if (/(바꾸|교환|맞바꿔|맞교환)/.test(h)) {
    const pool = H.mode === 'buy' ? S.offs.filter(x => x.st === 'pris' && x.f === S.player && x.prev === H.f) : S.offs.filter(x => x.st === 'pris' && x.f === H.f && x.prev === S.player);
    const o = pool.find(x => h.includes(x.name.replace(/\s/g, ''))) || pool[0];
    if (!o) { staffSay(H.mode === 'buy' ? `우리 옥에 ${F(H.f).n} 장수가 없어 맞바꿀 수 없습니다.` : `${F(H.f).n}에 갇힌 우리 장수가 없습니다.`); return true; }
    act = () => hagSwap(H, o);
  } else { const of = parseOffer(h); if (of && (of.x > 0)) act = () => hagTry(H, of.r, of.x); }
  if (!act) return false;
  const bs = [...$('mbox').querySelectorAll('[data-m]')]; const b = bs[bs.length - 1]; const idx = +b.dataset.m;
  e.choices[idx] = Object.assign({}, e.choices[idx], { f: act }); b.click(); return true;
}
function prisonMonth() {
  const gave = [];
  for (const x of S.offs.filter(o => o.st === 'pris' && o.f === S.player)) {
    const ruler0 = x.prev && F(x.prev)?.ruler === x.id;
    const p = ruler0 ? 0 : (x.firm ? .02 : Math.min(.5, .05 + (100 - prisLoy(x)) / 220 + inpumB() / 2));
    if (Math.random() < p) { x.st = 'serve'; x.prev = null; x.jail = null; x.done = true; const c = cityById(x.city); if (!c || c.owner !== S.player) x.city = capital(S.player).id; gave.push(x); adoptOff(x); }
  }
  if (gave.length) { news(`포로 ${gave.map(x => x.name).join('·')} 스스로 항복해 왔습니다.`); evq('포로 항복', `<p>옥에 갇혀 있던 <b>${gave.map(x => esc(x.name)).join(' · ')}</b> 마음을 바꾸어 우리 편이 되겠다고 청했습니다.</p>`); EV[EV.length - 1].say = `장군님, 포로 ${gave.map(x => x.name).join(', ')} 스스로 항복해 왔습니다.`; }
}

function storyJoin(x, how) {
  if (x.f !== S.player) return;
  const fc = F(S.player).c, era = x.legend || x.fict ? '상상' : '기록';
  const note = x.rec ? `역사 기록이 있는 인물입니다. 기록: ${esc(x.rec)}. 합류 장면은 게임 속 이야기입니다.` : x.fict ? '기록에 없는, 게임이 지어낸 인물입니다(상상). 그 고을에 이런 이가 있었으리라 그려 본 것입니다.' : x.legend ? '역사 속 실제 인물입니다. 다만 시대를 건너 백제에 합류하는 이 만남은 게임의 상상입니다.' : `역사 기록이 있는 인물입니다. ${how ? how + '하는' : '이 합류'} 장면은 게임 속 이야기입니다.`;
  const say = JOIN_SAY[x.sk] || '장군과 함께 이 나라를 키우겠습니다.';
  evq(`인물 합류 — ${x.name}`, `<div style="display:flex;gap:14px;align-items:center"><div class="oface" data-name="${esc(x.name)}" data-face="${x.f}" data-col="${fc}" style="flex:none;width:84px;height:84px;border-radius:50%;background:${fc};border:3px solid #ffd56a;display:flex;align-items:center;justify-content:center;font:800 40px 'Nanum Myeongjo',serif;color:#fff;text-shadow:0 2px 4px #0008">${esc(x.name[0])}</div><div><b style="font-size:22px">${esc(x.name)}</b><div class="sc">통솔 ${x.lead} · 무력 ${x.war} · 지력 ${x.int} · 정치 ${x.pol} · ${esc(x.sk)}</div><span class="chip" style="border-color:${era === '기록' ? '#7fd17f' : '#e0b020'}">${era === '기록' ? '기록 있는 인물' : '시대를 건넌 만남(상상)'}</span></div></div><div class="quote">「${esc(say)}」</div><p class="sc">${note}</p>`);
  if (window.SealDoc && SealDoc.has(x.name)) EV[EV.length - 1].html += `<div class="sealHost" data-g="${esc(x.name)}"></div>`; /* 1229c 성씨 줄 아래 봉인 문서 */
  EV[EV.length - 1].say = `${x.name} 장군이 합류했습니다. ${say}`; EV[EV.length - 1].fx = 'small';
  if (x.legend && S.sid === 's660') evq('선열의 혼', `<p><b>${esc(x.name)}</b> — 천 년의 시간을 건너 선열의 혼이 백제의 깃발 아래 섰습니다.</p><p class="sc">「후손들이 스스로 뜻을 세우는 모습을 보고 싶었노라.」</p>`);
}
const WA_YES = ['백제시여, 저희는 항상 백제를 섬기겠나이다. 따르겠습니다. 충성!'];
const WA_NO = [
  '저희가 지금 다른 건으로 바쁩니다. 백제시여, 이번만큼은 저희가 도와드릴 수 없사오니 통촉하여 주시옵소서.',
  '백제시여, 올해는 바다에 바람이 거칠어 배를 띄울 수 없나이다. 부디 통촉하여 주시옵소서.',
  '백제시여, 동쪽 에미시와의 싸움이 아직 끝나지 않았사옵니다. 이번만은 용서하여 주시옵소서.',
];
const WA_OATH = '백제시여, 제가 칠지도에 걸고 맹세하노니, 저희들에게 내려 주신 교지와 그 뜻을 이번에는 지키지 못하지만 다음번에는 꼭 백제를 따르도록 하겠습니다. 용서하여 주십시오, 백제시여.';
function monthlyStory() {
  if (S.sid !== 's660') return;
  const ev = S.ev; ev.queue = ev.queue || [];
  // 혈맹 제안: 세 번째 달 또는 황산벌 뒤
  if (ev.pact !== 'done' && rel(S.player, 'goguryeo') === 'blood') ev.pact = 'done'; /* 1230zf 총재 「이미 혈맹인데 왜 또 동맹하러 와?」: 이미 혈맹이면 혈맹 제안 사신 안 옴 */
  if (!ev.pact && (S.turn >= 2 || ev.hwangShown)) { ev.pact = 'offer'; ev.pactBy = S.turn + 12; ev.queue.push('pactOffer'); }
  if (ev.pact === 'offer' && S.turn > ev.pactBy) { ev.pactBy = S.turn + 12; ev.queue.push('pactAgain'); }
  // 고구려의 요청
  if (ev.pact === 'done' && F('goguryeo').alive) {
    if (!ev.greq && S.turn >= (ev.gnext || 0)) {
      const gc = fCities('goguryeo'); let best = null, bd = 1e9;
      const bc = fCities('baekje'); /* 1228u: 우리가 갈 수 있는 곳을 고름 (녹화 12/27 쓰가루처럼 너무 먼 약속이면 할 수 있는 일이 없음) */
      for (const t of S.cities) if (t.owner && t.owner !== 'baekje' && t.owner !== 'goguryeo' && atWar('goguryeo', t.owner) && rel('baekje', t.owner) !== 'son') { const ourD = Math.min(99, ...bc.map(b => hdist(CITY_HEX[b.id], CITY_HEX[t.id]))); for (const g of gc) { const d = hdist(CITY_HEX[g.id], CITY_HEX[t.id]) + ourD * 1.5 + (atWar('baekje', t.owner) ? 0 : 12); if (d < bd) { bd = d; best = t; } } }
      if (best) { ev.greq = { city: best.id, by: S.turn + 6 }; ev.queue.push('greq'); }
    } else if (ev.greq) {
      const c = cityById(ev.greq.city);
      if (ev.greq.excused) { ev.greq = null; ev.gnext = S.turn + 8; }
      else if (ev.greq.ok || c.owner === 'baekje' || c.owner === 'goguryeo') { ev.giri++; F('baekje').gold += 800; F('baekje').food += 5000; ev.queue.push('greqDone'); ev.greq = null; ev.gnext = S.turn + 8; }
      else if (S.turn > ev.greq.by) { ev.queue.push('greqFail'); ev.greq = null; ev.gnext = S.turn + 8; }
    }
  }
  // 왜의 딴짓 첩보
  if (F('wa')?.alive && S.turn >= (ev.wnext ?? 9) && ev.wsin < 5) { ev.wnext = S.turn + 9 + ((Math.random() * 4) | 0); ev.queue.push('waRaid'); }
}
function runQueue() {
  const q = S.ev.queue || []; S.ev.queue = [];
  for (const k of q) {
    if (k === 'gwanchang') gwanScene1();
    else if (k === 'gwanchang2') gwanScene2();
    else if (k === 'pactOffer' || k === 'pactAgain') evq('연개소문의 사신', `<p>고구려 대막리지 <b>연개소문</b>의 사신이 왔습니다.</p><div class="quote">「백제와 고구려는 한 뿌리에서 난 형제다. 피로 맺는 맹세를 원한다면, 신라나 당의 성 하나를 빼앗아 백제의 기상을 보여라. 그날부터 고구려는 백제가 원하는 일을 반드시 돕고, 백제도 고구려가 원하는 일을 반드시 도우리라.」</div><p class="sc">임무: 12개월 안에 신라나 당의 성 하나를 차지하기</p>`, [{ t: '받아들인다' }]);
    else if (k === 'pact') { setRel('baekje', 'goguryeo', 'blood'); play(); evq('혈맹 — 형제의 맹세', `<p>백제와 고구려가 피로 맹세했습니다. 이제부터 <b>고구려는 백제의 요청을 반드시 돕고</b>, 고구려도 때때로 백제에 도움을 청할 것입니다. 형제의 뜻에 맞춰 함께 천하를 평정하십시오.</p><p class="sc">외교 → 고구려 → 「원군 요청」으로 고구려군을 부를 수 있습니다.</p><div class="hist">${HISTORY.goguryeo}</div>`); }
    else if (k === 'greq') { const c = cityById(S.ev.greq.city); evq('형제국의 요청', `<div class="quote">「형제국 백제여, <b>${eul(esc(c.name))}</b> 함께 치자. 여섯 달 안에 군을 보내 주오.」<div class="sc">— 연개소문</div></div><p class="sc">임무: 6개월 안에 우리 부대가 ${eul(esc(c.name))} 치거나, 그 성이 백제·고구려의 것이 되면 성공</p>`, [{ t: '형제를 돕겠다' }]); }
    else if (k === 'greqDone') evq('형제의 의리', `<p>고구려의 요청을 완수했습니다. 연개소문이 금 800과 군량 5,000을 보내왔습니다. (의리 ${S.ev.giri})</p>`);
    else if (k === 'greqFail') evq('고구려가 홀로 싸웠습니다', `<p>약속한 때에 군을 보내지 못했습니다. 연개소문은 섭섭해했지만 맹세는 깨지지 않았습니다. 다음 요청에는 꼭 함께하십시오.</p>`);
    else if (k === 'waRaid') { const coast = S.cities.filter(c => c.port && c.owner && c.owner !== 'wa' && c.area !== 'j'); const c = coast[(Math.random() * coast.length) | 0]; evq('첩보 — 왜의 딴짓', `<p>왜의 배 몇 척이 <b>${esc(c ? c.name : '먼 바닷가')}</b> 바닷가 마을을 몰래 노략질했다는 첩보입니다. 백제 앞에서는 늘 섬긴다던 그들입니다.</p><p class="sc">그대라면 어찌하겠는가?</p>`, [
      { t: '엄히 꾸짖는다', f: () => { S.ev.wsin += 2; F('wa').gold = Math.max(0, F('wa').gold - 300); waLine('백제시여, 저희가 잘못했나이다. 다시는 그러지 않겠사옵니다.'); waReform(); } },
      { t: '타일러 바른 길을 일러 준다', f: () => { S.ev.wsin += 1; waLine('백제시여, 가르침을 가슴에 새기겠나이다.'); waReform(); } },
      { t: '못 본 척 넘어간다', f: () => { S.ev.wsin = Math.max(0, S.ev.wsin - 1); F('baekje').gold += 200; waLine('(왜가 조용히 금 200을 바쳤습니다…)'); } },
    ]); }
    else if (k === 'wirye') evq('위례성 옛터에서', `<p>백제가 처음 나라를 세운 한강의 옛 도읍을 되찾았습니다. 이곳 어딘가에 백제의 전성기를 연 <b>근초고왕</b>의 혼이 머문다고 합니다. (이 성에서 「탐색」해 보십시오)</p>`);
    else if (k === 'seorabeol') evq('서라벌 입성', `<p>신라의 서울 서라벌에 백제의 깃발이 올랐습니다. 백성들을 해치지 말고 너그럽게 다스리라는 명이 내려졌습니다.</p><div class="hist">${HISTORY.gibeolpo}</div>`);
    else if (k === 'changan') evq('장안 입성', `<p>당의 서울 장안을 차지했습니다. 바다를 건너온 백제의 기상이 대륙의 심장에 닿았습니다.</p>`);
    else if (k === 'ally:tamna') { const t = cityById('tamna'); if (t && t.owner === 'baekje') t.troops += 2000; F('baekje').food += 3000; evq('탐라의 배가 오다', `<p>황산벌의 승전 소식이 바다를 건너자, 탐라의 배들이 군량과 날랜 수군을 싣고 사비로 왔습니다. 「바다의 형제가 어려울 때 오지 않으면 언제 오겠습니까.」</p><p class="sc">탐라 수군 2,000 · 군량 3,000</p><div class="hist">${HISTORY.tamna}</div>`); }
    else if (k === 'ally:funan') { F('baekje').gold += 1500; evq('남해의 상단', `<p>한반도가 하나 되었다는 소문이 남쪽 바다 끝까지 퍼졌습니다. 향료와 물소뿔을 실은 남해의 상단이 백제의 포구를 찾아와 교역을 청합니다.</p><p class="sc">금 1,500</p><div class="hist">${HISTORY.funan}</div>`); }
    else if (k === 'ally:liaoxi') { for (const c of fCities('baekje')) if (c.area === 'c' || c.area === 'm') c.troops += 1000; evq('요서의 옛 이야기', `<p>요서 땅에 들어서자, 늙은 뱃사람들이 할아버지의 할아버지 때 바다 건너온 백제 사람들 이야기를 들려줍니다. 고을 사람들이 스스로 백제군에 들어옵니다.</p><p class="sc">대륙의 백제 성마다 병사 1,000</p><div class="hist">${HISTORY.liaoxi}</div>`); }
    else if (k === 'ally:jikgong') { const m = cityById('moling'); if (m) m.comm = Math.min(999, m.comm + 150); evq('양직공도의 기억', `<p>옛 남조의 서울 건강(말릉)에 들었습니다. 오래된 화첩 속에서 백제 사신의 그림이 나왔습니다. 바닷길로 오가던 옛 인연이 되살아나 상인들이 몰려듭니다.</p><p class="sc">말릉 상업 +150</p><div class="hist">${HISTORY.jikgong}</div>`); }
    else if (k.startsWith('fall:')) { const f = k.slice(5); evq(`${F(f).n} 멸망`, `<p>${iga(esc(F(f).n))} 역사 속으로 사라졌습니다.</p>`); }
    else if (k === 'ms:mid') uniMidEvent();
    else if (k === 'ms:fix') uniFixEvent();
    else if (k === 'ms:early') uniEarlyEvent();
    else if (k.startsWith('ms:')) milestoneEvent(k.slice(3));
  }
}
function waLine(t) { evq('왜의 사신', `<div class="quote">「${esc(t)}」</div>`); }
function waReform() { if (S.ev.wsin >= 5 && !S.ev.waGood) { S.ev.waGood = 1; play(); evq('바다 건너 바뀐 마음', `<p>백제의 꾸짖음과 가르침이 쌓여, 왜는 <b>이웃을 노략질하지 않는 나라</b>가 되겠다고 맹세했습니다. 이제 원군 요청에 더 자주 응할 것입니다.</p>`); } }
function waAsk(target) {
  const ev = S.ev;
  if (ev.waCd && S.turn < ev.waCd) return evq('왜의 사신', `<p>지난 원군이 돌아간 지 얼마 되지 않았습니다. ${ev.waCd - S.turn}달 뒤에 다시 청하십시오.</p>`);
  ev.waCd = S.turn + 3;
  const p = ev.waOath ? 1 : ev.waGood ? .75 : .5;
  if (Math.random() < p) {
    ev.waOath = 0; waLine(WA_YES[0]);
    const port = fCities('wa').filter(c => c.port).sort((x, y) => hdist(CITY_HEX[x.id], CITY_HEX[target.id]) - hdist(CITY_HEX[y.id], CITY_HEX[target.id]))[0];
    if (!port) return;
    const offs = fOffs('wa').filter(o => o.army == null && o.name !== '부여풍').sort((a, b) => (b.sk === '수군') - (a.sk === '수군') || b.lead - a.lead).slice(0, 2);
    offs.forEach(o => o.city = port.id);
    port.troops = Math.max(port.troops, 11000);
    const a = makeArmy('wa', port, offs, 10000); a.dest = CITY_HEX[target.id]; a.path = findPath(a.q, a.dest) || []; a.label = '원군';
    news(`왜의 원군 1만이 ${ro(target.name)} 떠났습니다.`);
    if (!ev.pung) { ev.pung = 1; const pu = S.offs.find(o => o.name === '부여풍'); if (pu && pu.f === 'wa') { pu.f = 'baekje'; pu.city = capital('baekje').id; pu.army = null; } evq('왕자 부여풍의 귀환', `<p>왜에 머물던 백제 왕자 <b>부여풍</b>이 원군과 함께 돌아와 백제 진영에 합류했습니다.</p><div class="hist">${HISTORY.baekgang}</div>`); }
  } else if (Math.random() < .5) { ev.waOath = 1; waLine(WA_OATH); }
  else waLine(WA_NO[(Math.random() * WA_NO.length) | 0]);
}
function goguryeoAsk(target) {
  const ev = S.ev;
  if (ev.gCd && S.turn < ev.gCd) return evq('고구려', `<p>고구려군이 아직 지난 싸움에서 돌아오는 중입니다. ${ev.gCd - S.turn}달 뒤에 다시 청하십시오.</p>`);
  if (ev.pact !== 'done' && Math.random() < .5) { ev.gCd = S.turn + 2; evq('고구려의 답', `<div class="quote">「아직은 때가 아니오. 백제의 기상을 먼저 보여 주시오.」</div>`); EV[EV.length - 1].say = '장군님, 고구려는 아직 때가 아니라고 합니다.'; return; }
  ev.gCd = S.turn + 4;
  const src = fCities('goguryeo').filter(c => c.troops >= 4000).sort((x, y) => hdist(CITY_HEX[x.id], CITY_HEX[target.id]) - hdist(CITY_HEX[y.id], CITY_HEX[target.id]))[0];
  if (!src) { evq('고구려의 답', '<p>고구려도 지금은 보낼 군사가 없습니다.</p>'); EV[EV.length - 1].say = '장군님, 고구려도 지금은 보낼 군사가 없습니다.'; return; }
  let offs = S.offs.filter(o => o.st === 'serve' && o.f === 'goguryeo' && o.city === src.id && o.army == null).sort((a, b) => b.lead + b.war - a.lead - a.war).slice(0, 2);
  if (!offs.length) { const any = fOffs('goguryeo').filter(o => o.army == null).sort((a, b) => b.lead - a.lead)[0]; if (any) { any.city = src.id; offs = [any]; } }
  const tr = Math.max(4000, Math.round(src.troops * .6 / 100) * 100);
  const a = makeArmy('goguryeo', src, offs, Math.min(tr, src.troops)); a.dest = CITY_HEX[target.id]; a.path = findPath(a.q, a.dest) || []; a.label = '원군';
  a.ut = '개마'; a.label = '원군 (개마무사)'; // 고구려 원군은 개마무사 (1227l)
  evq('고구려의 답', `<div class="quote">「형제의 부름이다. 고구려 ${fmt(a.troops)} 군이 ${ro(esc(target.name))} 간다!」<div class="sc">— ${esc(offs[0]?.name || '연개소문')}</div></div>`);
}

/* ───────── 이정표 ───────── */
const friendly = f => f === S.player || ['blood', 'son', 'ally'].includes(rel(S.player, f));
/* 1229g 총사령관 결정(12/27 22:29): 「혈맹과 동맹땅 빼고 다 점령한 것을 천하통일로」 — 주인 없는 성이라도 둘레(3칸) 땅이 모두 우리·혈맹·동맹이고 그중 혈맹·동맹 땅이 있으면 그 나라 품의 땅으로 친다(솔빈 등) */
const encl = c => { if (c.owner) return false; const h = CITY_HEX[c.id]; if (h == null) return false; let n = 0, al = 0; for (let i = 0; i < N; i++) { if (hdist(i, h) > 3) continue; const o = S.tOwn[i]; if (!o) continue; n++; if (!friendly(o)) return false; if (o !== S.player) al++; } return n > 0 && al > 0; };
const cityOk = c => friendly(c.owner) || encl(c);
function milestones() {
  const ms = S.ev.ms = S.ev.ms || {};
  const area = a => S.cities.filter(c => c.area === a).every(c => cityOk(c));
  const check = (k, ok) => { if (!ms[k] && ok) { ms[k] = 1; (S.ev.queue = S.ev.queue || []).push('ms:' + k); } };
  check('k', area('k')); check('c', area('c') && area('m')); check('j', S.cities.filter(c => c.area === 'j').every(c => cityOk(c)));
  const u = uniState(); // 1229p 총재 결정(12/28 04:11): 80% 점령 → 중간 엔딩 → (가) 나머지 위임해 자동 통일 / (나) 끝까지 직접. 2막은 늘 통일이 다 된 채로
  if ((S.unified || S.act2) && !u.full && !ms.fix1229p) { ms.fix1229p = 1; (S.ev.queue = S.ev.queue || []).push('ms:fix'); return; } // 옛 기준(동맹 땅도 통일로 침)으로 넘어간 판
  check('mid', u.pct >= UNI_MID && !u.full && u.left.length > 0);
  if (u.full && !S.ev.ms.all && !S.unified && ownShare() < UNI_OWN && !S.ev.earlyOk) { if (S.turn - (S.ev.earlyT ?? -99) >= 6) { S.ev.earlyT = S.turn; (S.ev.queue = S.ev.queue || []).push('ms:early'); } return; }
  check('all', u.full);
}
const UNI_MID = .8;
const palF = f => f === S.player || ['blood', 'son', 'ally'].includes(rel(S.player, f)); // 1229q 총재(12/28 14:06 「동맹국을 치는 것은 안 되지」): 혈맹·아들 나라·동맹국 땅은 통일에서 뺌(07:29 하명으로 되돌림)
function uniState() { // 통일에 셀 성 = 혈맹·아들 나라·동맹국 성을 뺀 모든 성. 주인 없는 성은 우리·함께하는 나라 땅에 둘러싸이면 셈
  const pool = S.cities.filter(c => !(c.owner && c.owner !== S.player && palF(c.owner)));
  const ok = c => c.owner === S.player || !c.owner && encl(c) && (() => { const h = CITY_HEX[c.id]; for (let i = 0; i < N; i++) { if (hdist(i, h) > 3) continue; const o = S.tOwn[i]; if (o && !palF(o)) return false; } return true; })();
  const mine = pool.filter(ok).length, left = pool.filter(c => !ok(c));
  return { pool: pool.length, mine, left, pct: pool.length ? mine / pool.length : 1, full: !left.length }; // 1229q 총재(14:09): 적국을 다 점령하고 동맹국만 남으면 천하통일
}
function uniDelegate(quiet, skipEnd) { // (가) 나머지 위임: 남은 나라들이 귀순 → 천하통일
  const u = uniState(); if (u.full) return '장군님, 이미 천하가 하나입니다.';
  const byF = new Map(); for (const c of u.left) { const k = c.owner || ''; if (!byF.has(k)) byF.set(k, []); byF.get(k).push(c); }
  const names = [];
  for (const [f, cs] of byF) {
    if (f) { for (const a of fArmies(f)) { const c = nearestCity(f, a.q) || cs[0]; if (c) c.troops += a.troops; } S.armies = S.armies.filter(a => a.f !== f);
      for (const o of S.offs.filter(o => o.f === f && o.st === 'serve')) { if (Math.random() < .6) { o.f = S.player; o.army = null; } else { o.st = 'free'; o.f = null; o.army = null; } }
      if (!S.cities.some(c => c.owner === f && !cs.includes(c))) F(f).alive = false; names.push(F(f).n); }
    for (const c of cs) { c.owner = S.player; c.capT = S.turn; for (let i = 0; i < N; i++) if (REG[i] === c.k) S.tOwn[i] = S.player; }
  }
  if (skipEnd) { S.ev.go2 = 1; if (uniState().full) { S.ev.ms.all = 1; S.unified = S.unified || S.turn + 1; } } // 중간 엔딩을 이미 보셨으면 천하통일 장면을 되풀이하지 않음
  V.dirtyT = true; S.ev.mid = 'deleg'; news(`🕊 남은 ${names.length ? names.join('·') : '성'}이(가) 장군님의 뜻을 따라 귀순했습니다. (${u.left.length}곳)`);
  milestones(); autosave(); req(); if (!quiet) showEventsSoon();
  return `장군님, 남은 ${u.left.length}곳이 싸우지 않고 귀순했습니다. 천하통일입니다!`;
}
function uniMidEvent() {
  const u = uniState(), rest = new Map(); for (const c of u.left) { const n = c.owner ? F(c.owner).n : '주인 없는 땅'; rest.set(n, (rest.get(n) || 0) + 1); }
  evq('중간 엔딩 — 천하의 대세', `<div class="jeonggi" style="font-size:22px">천하의 대세가 정해졌습니다</div><p>${S.year}년 ${S.month}월, 통일에 셀 성 ${u.pool}곳 가운데 <b>${u.mine}곳(${Math.round(u.pct * 100)}%)</b>에 우리 깃발이 올랐습니다. 남은 곳: ${[...rest].map(([n, k]) => `${esc(n)} ${k}곳`).join(', ')}.</p><p>어떻게 마무리하시겠습니까?</p><ul><li><b>중간 엔딩 보기</b> — 엔딩을 모두 보신 뒤 「다음 게임을 진행하겠습니까?」를 여쭙습니다. 진행하시면 남은 곳은 귀순하여 통일이 다 된 채로 2차 미션에 들어갑니다.</li><li><b>계속 정복</b> — 남은 성을 직접 얻어 천하통일을 완벽하게 매듭짓습니다. 마음이 바뀌면 언제든 「나머지 위임해」라고 하십시오.</li></ul><p class="sc">혈맹·아들 나라·손잡은 동맹국의 땅은 치지 않고 통일에서 뺍니다(함께하는 나라).</p>`,
    [{ t: '중간 엔딩 보기', kw: 'ok', f: () => { evq('천하통일 — 중간 엔딩', ending() + `<p style="margin-top:12px"><b>다음 게임을 진행하겠습니까?</b> 「진행」을 고르시면 남은 ${u.left.length}곳이 귀순하여 천하통일을 마치고, 2차 미션 「이순신검도 문명」(도장을 열어 성마다 금관 깃발을 꽂는 길)으로 갑니다.</p>`, [{ t: '진행', kw: 'ok', f: () => { staffSay(uniDelegate(false, true)); if (uniState().full) setTimeout(() => tearsAsk(go2nd), 2500); } }, { t: '계속 정복', kw: 'no', f: () => { S.ev.mid = 'self'; staffSay('명 받았습니다. 남은 성을 직접 치겠습니다. 마음이 바뀌시면 「나머지 위임해」라고 하십시오.'); } }]); showEventsSoon(); } }, { t: '계속 정복', kw: 'no', f: () => { S.ev.mid = 'self'; staffSay(`명 받았습니다. 남은 ${u.left.length}곳을 직접 치겠습니다. 「공략 안내」로 다음 성을 보시고, 마음이 바뀌시면 「나머지 위임해」라고 하십시오.`); } }]);
}
function uniFixEvent() { // 옛 기준으로 2막에 넘어간 판
  const u = uniState();
  evq('천하통일 기준이 바뀌었습니다', `<p>총재님 하명대로, 이제 천하통일은 <b>혈맹·아들 나라·동맹국 땅을 뺀 모든 성</b>을 얻으면 됩니다. 동맹국은 치지 않습니다. 이 판은 아직 <b>${u.left.length}곳</b>이 남아 있습니다(${Math.round(u.pct * 100)}%).</p><ul><li><b>나머지 위임</b> — 남은 곳이 귀순하여 통일을 마치고, 2막을 그대로 이어 갑니다.</li><li><b>1막으로 돌아가기</b> — 남은 성을 직접 정복합니다. 연 도장과 관원은 그대로 남고, 통일하면 2막이 다시 이어집니다.</li></ul>`,
    [{ t: '나머지 위임', kw: 'ok', f: () => { S.ev.ms.all = 1; staffSay(uniDelegate(true).replace('천하통일입니다!', '천하통일을 마치고 2막을 이어 갑니다.')); } },
     { t: '1막으로 돌아가기', kw: 'no', f: () => { S.act2Was = S.act2 || S.act2Was; S.act2 = null; S.unified = null; S.ev.ms.all = 0; S.ev.ms.mid = 1; S.ev.mid = 'self'; autosave(); try { refresh(); } catch (e) {} staffSay(`명 받았습니다. 1막으로 돌아갑니다. 남은 ${u.left.length}곳을 직접 치겠습니다. 도장과 관원은 그대로 둡니다.`); } }]);
}
const BIG_N = 8; // 1229q 시뮬: 당(성 27)과 일찍 동맹하면 우리 성 22곳·30달에 통일 → 큰 나라는 80% 전엔 휴전까지만
const bigEarly = f => fCities(f).length > BIG_N && !['blood', 'son'].includes(rel(S.player, f)) && uniState().pct < UNI_MID;
const UNI_OWN = .6; // 동맹국만 남았어도 우리 몫(혈맹·아들 나라 뺀 성 가운데 우리 성)이 60% 아래면 선언 전에 여쭘
const ownShare = () => { const base = S.cities.filter(c => !(c.owner && c.owner !== S.player && ['blood', 'son'].includes(rel(S.player, c.owner)))); return base.length ? base.filter(c => c.owner === S.player).length / base.length : 1; };
function uniEarlyEvent() {
  const sh = Math.round(ownShare() * 100), A = S.order.filter(f => f !== S.player && F(f)?.alive && rel(S.player, f) === 'ally' && fCities(f).length);
  evq('천하통일을 선언할까요?', `<p>적국은 모두 사라지고, 남은 땅은 동맹국 ${esc(A.map(f => F(f).n).join('·') || '')}의 땅입니다. 다만 우리가 얻은 땅은 <b>${sh}%</b>입니다.</p><p>지금 천하통일을 선언하셔도 되고, 동맹국과 한 집안이 되기를 청하거나(호감 70 이상) 주인 없는 성을 회유해 더 넓힌 뒤 선언하셔도 됩니다. 동맹국은 치지 않습니다.</p>`,
    [{ t: '천하통일 선언', kw: 'ok', f: () => { S.ev.earlyOk = 1; milestones(); showEventsSoon(); } }, { t: '한 집안 청하기', f: () => staffSay(allyJoin() || '장군님, 손잡은 동맹국이 없습니다.') }, { t: '더 넓히기', kw: 'no', f: () => staffSay('명 받았습니다. 「천하통일 선언」이라고 하시면 언제든 선언합니다.') }]);
}
function takeOver(f, keep) { // 싸움 없이 나라째 우리 땅으로(항복·귀순)
  const cs = fCities(f); for (const a of fArmies(f)) { const c = nearestCity(f, a.q) || cs[0]; if (c) c.troops += a.troops; } S.armies = S.armies.filter(a => a.f !== f);
  for (const o of S.offs.filter(o => o.f === f && o.st === 'serve')) { if (Math.random() < keep) { o.f = S.player; o.army = null; } else { o.st = 'free'; o.f = null; o.army = null; } }
  for (const c of cs) { c.owner = S.player; c.capT = S.turn; for (let i = 0; i < N; i++) if (REG[i] === c.k) S.tOwn[i] = S.player; }
  V.dirtyT = true; F(f).alive = false; return cs;
}
/* 1229q 총재(12/28 14:09 「80% 이상 점령하면 남은 나라들이 자주 항복이나 동맹을 하려고 하겠지?」): 80%부터 남은 적국이 달마다 한 나라씩 사신을 보냄.
   약한 나라(성 셋 이하이거나 병력이 우리의 10% 아래)는 항복, 버틸 힘이 있으면 동맹을 청함. 거절하면 그 나라는 넉 달 뒤 다시. 가장 큰 나라 하나는 끝까지 버팀(S.ev.stub). */
const ENVOY_GAP = 4;
function endEnvoy() {
  const u = uniState(); if (S.unified || u.full || u.pct < UNI_MID) return false;
  const E = [...new Set(u.left.map(c => c.owner).filter(Boolean))].filter(f => F(f)?.alive !== false && fCities(f).length);
  if (S.ev.stub == null && E.length >= 2) S.ev.stub = E.sort((a, b) => fCities(b).length - fCities(a).length)[0];
  const env = S.ev.envT ||= {}; const cand = E.filter(f => (f !== S.ev.stub || fCities(f).length <= 3) && (env[f] ?? -99) <= S.turn - ENVOY_GAP);
  if (!cand.length) return false;
  const troopsOf = f => fCities(f).reduce((a, c) => a + c.troops, 0) + fArmies(f).reduce((a, x) => a + x.troops, 0);
  const myT = troopsOf(S.player) || 1, f = cand.sort((a, b) => troopsOf(a) - troopsOf(b))[0], n = F(f).n; env[f] = S.turn;
  const weak = fCities(f).length <= 3 || troopsOf(f) < myT * .1;
  if (weak) staffCard('항복 사신 — ' + n, `장군님, ${esc(n)}의 사신이 왔습니다. 「천하의 대세가 정해졌습니다. 백성을 다치게 하지 않겠다고 약속해 주시면 성 ${fCities(f).length}곳을 바치겠습니다.」 <span class="sc">(상상 대사)</span>`, `장군님, ${iga(n)} 항복하겠다고 합니다. 받을까요?`,
    [{ t: '받는다', kw: 'ok', f: () => { const cs = takeOver(f, .6); news(`🏳 ${iga(n)} 항복하여 ${cs.map(cname).join('·')}${cs.length ? '이(가)' : ''} 우리 땅이 되었습니다.`); milestones(); autosave(); req(); } }, { t: '거절', kw: 'no', f: () => news(`${n}의 항복을 물렸습니다. ${ENVOY_GAP}달 뒤에 다시 올 수 있습니다.`) }]);
  else staffCard('동맹 사신 — ' + n, `장군님, ${esc(n)}의 사신이 왔습니다. 「더 싸워 백성을 잃고 싶지 않습니다. 검을 거두고 손을 잡읍시다.」 <span class="sc">(상상 대사)</span><br><span class="sc">받으시면 ${esc(n)}은 동맹국이 되어 치지 않아도 천하통일에 셉니다.</span>`, `장군님, ${iga(n)} 동맹을 청합니다. 받을까요?`,
    [{ t: '받는다', kw: 'ok', f: () => { setRel(S.player, f, 'ally'); (S.hongAlly ||= {})[f] = 1; news(`🤝 ${gwa(n)} 손을 잡았습니다. 이제 ${n} 땅은 천하통일에 함께하는 땅입니다.`); milestones(); autosave(); req(); } }, { t: '거절', kw: 'no', f: () => news(`${n}의 동맹 청을 물렸습니다. ${ENVOY_GAP}달 뒤에 다시 올 수 있습니다.`) }]);
  return true;
}
function go2nd() { if (!S.ev.tears && !window.HD_PART2) return tearsAsk(go2nd); /* 1230p 어느 길로 넘어가도 끝 장면 물음 한 번 */ S.ev.go2 = 1; if (S.act2Was && !S.act2) { S.act2 = S.act2Was; news('2막 「이순신검도 문명」을 다시 이어 갑니다. 도장과 관원은 그대로입니다.'); autosave(); return; }
  autosave(); try { localStorage.setItem(P1RES, JSON.stringify(snap())); } catch (e) { logErr('p1res', e); }
  staffSay('명 받았습니다. 다음 게임 「이순신검도 — 무예를 경영하다」로 갑니다.'); setTimeout(() => { location.href = 'dojo.html?t2=9'; }, 1800); }
function allyJoin() { // 1229q: 동맹국은 치지 않음 — 호감이 두터우면 스스로 한 집안이 되기를 청함
  const A = S.order.filter(f => f !== S.player && F(f)?.alive && rel(S.player, f) === 'ally' && fCities(f).length);
  const ok = A.filter(f => hogOf(f) >= 70), no = A.filter(f => hogOf(f) < 70);
  for (const f of ok) { for (const a of fArmies(f)) { const c = nearestCity(f, a.q); if (c) c.troops += a.troops; } S.armies = S.armies.filter(a => a.f !== f);
    for (const o of S.offs.filter(o => o.f === f && o.st === 'serve')) { o.f = S.player; o.army = null; }
    for (const c of fCities(f)) { c.owner = S.player; c.capT = S.turn; for (let i = 0; i < N; i++) if (REG[i] === c.k) S.tOwn[i] = S.player; }
    F(f).alive = false; news(`🤝 ${iga(F(f).n)} 싸움 없이 한 집안이 되기로 했습니다.`); }
  V.dirtyT = true; milestones(); autosave(); req();
  return (ok.length ? `장군님, ${iga(ok.map(f => F(f).n).join('·'))} 한 집안이 되었습니다. ` : '') + (no.length ? `${no.map(f => `${F(f).n}(호감 ${hogOf(f)})`).join('·')}에는 아직 이릅니다. 호감 70이 되면 다시 청하십시오. 무역과 문화 사절이 호감을 올립니다.` : '');
}
/* ───── 1229c 2막 「이순신검도 문명」 (총재 12/27 13:24~13:33) ─────
   1막 천하평정이 끝나면(S.unified) 2막이 열린다(S.act2). 시대는 햇수가 아니라 관원 수로 넘어간다: 백가제해 → 고려 → 조선 → 근대 → 오늘.
   도장은 수준 높은 성에만: 스승(문화센터) + 문화 카드 3장 + 민심 75 + 금 800. 첫 관원 한 명에서 시작해 100명까지.
   관원은 저절로 늘지 않고 미션(수련계획표의 다섯 프로그램)을 두 달 해내면 는다. 패치 순서 정본: 노랑→초록→파랑→태극→밤색→빨강→검빨→검정→회색메탈(유단자).
   단계마다의 실제 수련 내용은 총재님 자료 대기 — 지어내지 않음. 이순신검도는 오늘의 도장: 「실제 역사」 줄에 넣지 않고 「오늘 이어 가는 정신」으로 적음. 수련생은 병력이 아님. */
const PATCH = [{ n: '노랑', c: '#f2c230' }, { n: '초록', c: '#3aa655' }, { n: '파랑', c: '#2f7bff' }, { n: '태극', c: '#d33a3a', c2: '#2f7bff' }, { n: '밤색', c: '#7a4a26' }, { n: '빨강', c: '#d33a3a' }, { n: '검빨', c: '#161616', c2: '#d33a3a' }, { n: '검정', c: '#1c1c1c' }, { n: '유단자 1단', c: '#9aa3ad', gold: 1 }, { n: '유단자 2단', c: '#9aa3ad', gold: 2 }, { n: '유단자 3단', c: '#9aa3ad', gold: 3 }, { n: '유단자 4단', c: '#9aa3ad', gold: 4 }];
const PROG = [{ k: '검', n: '검법 및 검형' }, { k: '명', n: '명상·단전호흡' }, { k: '문', n: '문식법' }, { k: '줄', n: '음악줄넘기' }, { k: '경', n: '경기' }];
const ERAS = [{ n: '백가제해', need: 0 }, { n: '고려', need: 600 }, { n: '조선', need: 1500 }, { n: '근대', need: 2800 }, { n: '오늘', need: 4000 }];
/* 도장 이름 = 독립투사·의병 이름(총재 12/27 13:34·13:35 「의병들 좋지」). 출처: 역사 조사 10묶음, 국가보훈부 독립유공자 명단(공공데이터)과 훈격·계열·연도 대조.
   한 줄 약력은 공훈전자사료관 공적개요와 대조됨(1229d). 홍범도는 논란으로 예비, 함흥은 이준. 성 id → { n, w(생몰), h(계열·훈격·연도), l(한 줄) } */
const DOJO_NAMES = {"hanseong": {"n": "허위", "w": "허위(1855~1908)", "h": "의병·대한민국장·1962", "l": "13도 창의군 서울 진공 작전을 이끈 의병장"}, "ungjin": {"n": "유관순", "w": "유관순(1902~1920), 여", "h": "3.1운동·대한민국장·2019", "l": "천안 아우내 만세, 옥중에서도 만세"}, "wansan": {"n": "이석용", "w": "이석용(1877~1914)", "h": "의병·독립장·1962", "l": "임실·진안 일대 호남 의병장"}, "yeosu": {"n": "안규홍", "w": "안규홍(1879~1910)", "h": "의병·독립장·1963", "l": "보성의 머슴 출신 의병장 「담살이 의병」"}, "tamna": {"n": "부춘화", "w": "부춘화(1908~1995), 여", "h": "국내항일·건국포장·2003", "l": "1932 제주 해녀 항일"}, "seorabeol": {"n": "신돌석", "w": "신돌석(1878~1908)", "h": "의병·대통령장·1962", "l": "영덕·영해의 평민 의병장 「태백산 호랑이」"}, "geumgwan": {"n": "박재혁", "w": "박재혁(1895~1921)", "h": "중국방면·독립장·1962", "l": "부산경찰서에 폭탄을 던짐"}, "gangneung": {"n": "민긍호", "w": "민긍호(1865~1908)", "h": "의병·대통령장·1962", "l": "원주 진위대 출신, 강원 의병"}, "pyeongyang": {"n": "안창호", "w": "안창호(1878~1938)", "h": "임시정부·대한민국장·1962", "l": "평양 대성학교, 「힘을 기르소서」"}, "seoanpyeong": {"n": "오동진", "w": "오동진(1889~1944)", "h": "만주방면·대한민국장·1962", "l": "의주 사람, 광정단·정의부"}, "okjeo": {"n": "이준", "w": "이준(1859~1907), 함경남도 북청", "h": "계몽운동·대한민국장·1962", "l": "1907 헤이그 만국평화회의 특사"}, "gungnae": {"n": "이상룡", "w": "이상룡(1858~1932)", "h": "임시정부·독립장·1962", "l": "서간도 경학사, 임시정부 국무령"}, "hyeondo": {"n": "이회영", "w": "이회영(1867~1932)", "h": "만주방면·독립장·1962", "l": "여섯 형제가 재산을 바쳐 신흥무관학교"}, "buyeo": {"n": "남자현", "w": "남자현(1872~1933), 여", "h": "만주방면·대통령장·1962", "l": "만주의 「여자 안중근」, 단지혈서"}, "yangpyeong": {"n": "양세봉", "w": "양세봉(1896~1934)", "h": "만주방면·독립장·1962", "l": "조선혁명군 총사령, 영릉가 전투"}, "solbin": {"n": "최재형", "w": "최재형(1860~1920)", "h": "임시정부·독립장·1962", "l": "연해주 한인의 아버지, 안중근 의거 뒷받침"}, "heishui": {"n": "문창범", "w": "문창범(1870~1934)", "h": "만주방면·대통령장·1990", "l": "연해주 대한국민의회"}, "orkhon": {"n": "이태준", "w": "이태준(1883~1921)", "h": "중국방면·애족장·1990", "l": "파리평화회의 대표 파견에 독립자금 2천 달러를 김규식에게 전함(공적개요). 몽골에서 의사로 일함(널리 알려진 사실)"}, "ji": {"n": "신채호", "w": "신채호(1880~1936)", "h": "계몽운동·대통령장·1962", "l": "「역사를 잊은 민족」 사학자, 북경 활동"}, "changan": {"n": "지청천", "w": "지청천(1888~1957)", "h": "광복군·대통령장·1962", "l": "한국광복군 총사령(시안에 광복군 2지대)"}, "wu": {"n": "윤봉길", "w": "윤봉길(1908~1932)", "h": "의열투쟁·대한민국장·1962", "l": "1932 상해 훙커우 공원 의거"}, "kuaiji": {"n": "이동녕", "w": "이동녕(1869~1940)", "h": "임시정부·대통령장·1962", "l": "임시정부 주석, 항저우·자싱 피란 시기"}, "changsha": {"n": "정정화", "w": "정정화(1900~1991), 여", "h": "중국방면·애족장·1990", "l": "임시정부 살림을 맡은 「임정의 안주인」"}, "jiangzhou": {"n": "김구", "w": "김구(1876~1949)", "h": "임시정부·대한민국장·1962", "l": "충칭 임시정부 주석 (2막 스승으로도 등장)"}, "jiangxia": {"n": "박차정", "w": "박차정(1910~1944), 여", "h": "중국방면·독립장·1995", "l": "조선의용대 부녀복무단"}, "jianning": {"n": "권기옥", "w": "권기옥(1903~1988), 여", "h": "중국방면·독립장·1977", "l": "윈난 항공학교 출신 첫 여성 비행사"}, "moling": {"n": "신규식", "w": "신규식(1880~1922)", "h": "임시정부·대통령장·1962", "l": "동제사, 중국 혁명가들과 연대"}, "nanhai": {"n": "오광심", "w": "오광심(1910~1976), 여", "h": "광복군·독립장·1977", "l": "광복군 여성 대원"}, "tsushima": {"n": "최익현", "w": "최익현(1833~1907)", "h": "의병·대한민국장·1962", "l": "태인 의병, 대마도에서 순국"}, "musashi": {"n": "이봉창", "w": "이봉창(1901~1932)", "h": "의열투쟁·대통령장·1962", "l": "1932 도쿄 의거"}, "hakata": {"n": "윤동주", "w": "윤동주(1917~1945)", "h": "학생운동·독립장·1990", "l": "시인, 후쿠오카 형무소에서 순국"}, "yamato": {"n": "송몽규", "w": "송몽규(1917~1945)", "h": "일본방면·애국장·1995", "l": "윤동주의 벗, 교토 유학 중 체포"}, "naniwa": {"n": "박열", "w": "박열(1902~1974)", "h": "일본방면·대통령장·1989", "l": "도쿄에서 항일, 22년 옥살이"}};
const dojoName = d => d.nm ? `${d.nm} 도장` : '도장';
const DOJO_MO = 2; /* 1229p: 미션 석 달→두 달, 관원 5+단계×2 (시뮬로 맞춤) */
const DOJO_COST = 800, DOJO_MIN = 70, DOJO_CC = 1, DOJO_FULL = 100, ERA_OPEN = 1; /* ERA_OPEN: 이 판에서 열린 시대 수(첫 시대만) */
const patchOf = s => PATCH[Math.min(PATCH.length - 1, s)];
const dojoList = () => Object.entries(S.dojo || {}).map(([id, d]) => ({ c: S.cities.find(c => String(c.id) === id), d })).filter(x => x.c);
const dojoTotal = () => dojoList().reduce((a, x) => a + x.d.n, 0);
const eraIdx = () => { const t = dojoTotal(); let k = 0; ERAS.forEach((e, i) => { if (t >= e.need) k = i; }); return Math.min(k, ERA_OPEN - 1); };
const hasTeacher = c => c === capital(S.player) || (S.baksa || []).some(x => x.city === c.id && x.abroad == null) || P2 && dojoList().some(x => x.c !== c && x.d.n >= 50 && hdist(CITY_HEX[x.c.id], CITY_HEX[c.id]) <= 14); /* 1229t 2편: 가까운 도장(관원 50+)이 사범을 보냄 */
const lgCities = () => S.cities.filter(c => c.owner === S.player || P2 && c.owner && friendly(c.owner)); /* 2편: 국경 상관없이 지부 */
function dojoWhyNot(c) {
  const w = [];
  if (!c || !(c.owner === S.player || P2 && c.owner && friendly(c.owner))) return [P2 ? '함께하는 나라의 성이 아닙니다' : '우리 성이 아닙니다'];
  if ((S.dojo || {})[c.id]) return ['이미 도장이 있습니다'];
  if (!hasTeacher(c)) w.push('스승(문화센터)을 모셔야 합니다');
  if (!S.act2 && c !== capital(S.player) && ccN(c) < DOJO_CC) w.push(`문화 카드 ${DOJO_CC}장(지금 ${ccN(c)}장)`);
  if (minOf(c) < DOJO_MIN) w.push(`민심 ${DOJO_MIN}(지금 ${minOf(c)})`);
  if (F(S.player).gold < DOJO_COST) w.push(`금 ${fmt(DOJO_COST)}`);
  return w;
}
function dojoOpen(c, quiet) {
  const w = dojoWhyNot(c); if (w.length) return `장군님, ${cname(c)}에는 아직 도장을 열 수 없습니다. ${w.join(', ')}.`;
  F(S.player).gold -= DOJO_COST; const first = !Object.keys(S.dojo || {}).length;
  const nmx = DOJO_NAMES[c.id];
  (S.dojo ||= {})[c.id] = { n: 1, s: 0, p: 0, t0: S.turn, nm: nmx ? nmx.n : null };
  if (first) evq('첫 도장', `<p><b>${esc(cname(c))}</b>에 첫 도장이 문을 열었습니다. 오늘, <b>관원 한 사람</b>이 입관했습니다.</p><p>한 사람이 바르게 서면 백 사람이 따라 섭니다. 미션을 하나씩 해내며 관원을 백 명까지 기르십시오.</p><p class="sc">오늘 이어 가는 정신: 이순신검도는 오늘의 도장입니다. 백제 때의 것이 아니라, 그 얼을 오늘 잇는 상상의 장면입니다. 패치 순서는 오늘 도장의 순서를 빌렸습니다.</p>`, [{ t: '시작한다', kw: 'ok' }]);
  if (nmx && !quiet) evq(`현판 — ${nmx.n} 도장`, `<div class="jeonggi" style="font-size:26px">${esc(nmx.n)} 도장</div><p style="text-align:center">${esc(cname(c))}에 <b>${esc(nmx.n)}</b> 선생의 이름으로 도장 현판을 걸었습니다.</p><p style="text-align:center">${esc(nmx.l)}</p><p class="sc" style="text-align:center">${esc(nmx.w)} · ${esc(nmx.h.replace(/·/g, ' · '))} — 국가보훈부 독립유공자 명단</p><p class="sc" style="text-align:center">오늘 이어 가는 정신: 나라를 지킨 분의 이름으로 사람을 기릅니다(게임 속 상상의 장면).</p>`, [{ t: '충성!', kw: 'ok' }]);
  news(`${cname(c)}에 ${nmx ? nmx.n + ' ' : ''}도장이 문을 열고 첫 관원이 입관했습니다. (금 ${fmt(DOJO_COST)})`);
  try { refresh(); draw(); } catch (e) {} showEventsSoon();
  return `장군님, ${cname(c)}에 ${nmx ? nmx.n + ' ' : ''}도장을 열었습니다. 첫 관원 한 명입니다. 첫 미션은 ${PROG[0].n}입니다.`;
}
function dojoNeed(c, d) { /* 지금 미션을 막는 까닭, 없으면 null */
  const k = PROG[d.s % PROG.length].k;
  if (k === '검') return c === capital(S.player) || (S.act2 && dojoList().some(x => x.c !== c && x.d.n >= DOJO_FULL)) || S.offs.some(o => o.st === 'serve' && o.f === S.player && o.city === c.id && o.army == null && o.war >= 60) ? null : '사범이 될 장수(무력 60 이상)를 이 성에 두십시오';
  if (k === '명') return (S.temple || {})[c.id] || minOf(c) >= 85 ? null : '절을 짓거나 민심을 85까지 올리십시오';
  if (k === '문') return c === capital(S.player) || (ccOf(c) >> 3 & 1) || (S.baksa || []).some(x => x.city === c.id && x.abroad == null && x.r === 'ogyeong') ? null : '「글 — 책과 배움」 카드가 퍼지거나 오경박사가 있어야 합니다';
  if (k === '줄') return F(S.player).gold >= 100 ? null : '수련 도구를 장만할 금 100이 필요합니다';
  if (k === '경') return dojoList().some(x => x.c !== c) || F(S.player).gold >= 300 ? null : '다른 도장과 원정 시합을 하거나, 금 300으로 초청 시합을 여십시오'; /* 1229j 밤 시험: 도장이 하나뿐이면 여기서 60달 멈춤 → 먼 도장과 원정 시합, 하나뿐이면 초청 시합(금 300) */
  return null;
}
/* 1229j 밤 시험: 2막에서 둘째 도장이 「스승(문화센터)」에 막혀 60달 동안 한 곳뿐 → 「도장 준비 맡기기」: 참모가 달마다 가장 가까운 후보 성에 스승을 모시고(금 300), 갖춰지면 도장을 엽니다(금 800). 문화 카드·민심은 내정으로만 오릅니다. */
function dojoAutoPrep() { for (let k = 0; k < DOJO_AUTO_N; k++) dojoAutoPrep1(); } /* 1229p 시뮬: 156달에 깃발 3/67 → 한 달에 세 가지까지 */
const DOJO_AUTO_N = 3;
function dojoAutoPrep1() {
  if (!S.dojoAuto) return; const fa = F(S.player);
  const C = (P2 ? lgCities() : fCities(S.player)).filter(c => !(S.dojo || {})[c.id]).map(c => ({ c, w: dojoWhyNot(c) })).sort((a, b) => a.w.length - b.w.length);
  const ready = C.find(x => !x.w.length); if (ready && fa.gold >= DOJO_COST + 300) { const r = dojoOpen(ready.c, true); news('🥋 (맡김) ' + String(r || '').replace(/^장군님, /, '').slice(0, 80)); return; }
  for (const { c, d } of dojoList()) { if (d.n >= DOJO_FULL) continue; const need = dojoNeed(c, d); if (!need) continue; // 미션 막힘도 참모가 풂
    if (/절을/.test(need) && fa.gold >= TEMPLE_COST + 500) { const r = buildTemple(c, 'min'); if (/^명 받았습니다/.test(r)) { news('🥋 (맡김) ' + r.replace(/^명 받았습니다\. /, '')); return; } }
    if (/사범/.test(need)) { const mine = fCities(S.player); const o = S.offs.filter(o => o.st === 'serve' && o.f === S.player && o.army == null && o.war >= 60 && o.city !== c.id && !o.road && S.offs.filter(q => q.st === 'serve' && q.f === S.player && q.city === o.city && q.army == null).length >= 2).sort((a, b) => hdist(CITY_HEX[a.city] ?? 0, CITY_HEX[c.id]) - hdist(CITY_HEX[b.city] ?? 0, CITY_HEX[c.id]) || b.war - a.war)[0];
      if (o && mine.some(m => m.id === o.city)) { o.city = c.id; o.done = true; news(`🥋 (맡김) ${o.name} 장군이 ${cname(c)} 도장 사범으로 갔습니다.`); return; } } }
  { const m = C.find(x => x.w.length && x.w.every(w => /민심|스승|금/.test(w)) && x.w.some(w => /민심/.test(w)) && !(S.temple || {})[x.c.id]); if (m && fa.gold >= TEMPLE_COST + 500) { const r = buildTemple(m.c, 'min'); if (/^명 받았습니다/.test(r)) { news('🥋 (맡김) ' + r.replace(/^명 받았습니다\. /, '')); return; } } } /* 1229p 시뮬: 민심이 도장 길목 → 절 */
  const t = C.find(x => x.w.length && x.w.every(w => /스승/.test(w) || /민심/.test(w)) && !hasTeacher(x.c)) || C.find(x => !hasTeacher(x.c));
  if (t && fa.gold >= BAKSA_COST + 500) { const r = baksaHire('ogyeong', t.c); if (/^명 받았습니다/.test(r)) news('🥋 (맡김) ' + r.replace(/^명 받았습니다\. /, '')); }
}
function act2Intro() {
  S.act2 = Math.max(1, S.turn);
  evq('2막 — 이순신검도 문명', `<div class="jeonggi" style="font-size:24px">민족정기(民族精氣)</div><p style="text-align:center;font-size:19px;color:#ffd56a"><b>우리는 우리 무예를 보급하고 경영한다.</b></p><p>검으로 얻은 천하를 이제 <b>사람으로</b> 꽃피울 때입니다.</p><p>스승을 모시고 문화가 무르익은 성에만 도장을 엽니다. 첫 관원 <b>한 사람</b>에서 시작해, 미션을 해내며 성마다 <b>백 명</b>을 기릅니다. 관원이 늘면 시대가 흐릅니다 — 백가제해, 고려, 조선, 근대, 그리고 오늘.</p><p class="sc">도장 여는 기준: 스승(문화센터) · 민심 ${DOJO_MIN} · 금 ${fmt(DOJO_COST)}. 전쟁이 없어 민심이 절로 오릅니다. 관원이 백 명 찬 성에는 금관 깃발이 꽂히고, 모든 성에 꽂히면 인류정기가 실현됩니다. 수련생은 병력으로 쓰지 않습니다. 사람을 기르는 것이 뜻입니다.<br>말로: 「도장 열어」, 「관원 몇 명이야」. 메뉴: 「🥋 도장」.</p>`, [{ t: '시작한다', kw: 'ok' }]);
}
function dojoMonth() {
  if (!S.unified) { try { if (endEnvoy()) return; } catch (e) { logErr('envoy', e); } const n = uniState().left.length; if (n && n <= 10 && S.turn - (S.ev.campT ?? -99) >= 6) { S.ev.campT = S.turn; campaignGuide(); } return; }
  if (!S.act2) { if (P2) act2Intro(); else if (S.turn - (S.ev.go2T ?? S.unified ?? 0) >= 12) { S.ev.go2T = S.turn; staffCard('다음 게임', '장군님, 천하가 평안합니다. 다음 게임 「이순신검도 — 무예를 경영하다」로 가시겠습니까?', '장군님, 다음 게임으로 가시겠습니까?', [{ t: '다음 게임 ▶', kw: 'ok', f: () => go2nd() }, { t: '나중에', kw: 'no' }]); } return; }
  try { dojoAutoPrep(); } catch (e) { logErr('dojoAuto', e); }
  const done = [];
  for (const { c, d } of dojoList()) {
    if (!(c.owner === S.player || P2 && c.owner && friendly(c.owner)) || d.n >= DOJO_FULL) continue;
    if (dojoNeed(c, d)) { d.p = 0; continue; }
    if (++d.p < DOJO_MO) continue;
    const pg = PROG[d.s % PROG.length]; if (pg.k === '줄') F(S.player).gold -= 100; if (pg.k === '경' && !dojoList().some(x => x.c !== c)) F(S.player).gold -= 300;
    const add = Math.max(1, Math.round((5 + d.s * 2) * minMul(c)));
    d.n = Math.min(DOJO_FULL, d.n + add); d.s++; d.p = 0;
    done.push(`${cname(c)} ${pg.n} → ${patchOf(d.s - 1).n} 단계 마침, 관원 ${d.n}명`);
    if (d.n >= DOJO_FULL) news(`${cname(c)} 도장의 관원이 백 명이 되어 금관 깃발을 꽂았습니다! 🥋 (${flagN()}/${fCities(S.player).length})`);
  }
  if (done.length) news(`도장 소식: ${done.slice(0, 4).join(' · ')}${done.length > 4 ? ` 외 ${done.length - 4}곳` : ''}.`);
  const t = dojoTotal(), nx = ERAS[ERA_OPEN];
  if (nx && t >= nx.need && !S.ev.eraTease) { S.ev.eraTease = 1; evq(`${nx.n} 시대가 다가옵니다`, `<p>관원이 모두 ${fmt(t)}명이 되었습니다. 사람이 자라 새 시대의 문이 보입니다.</p><p class="sc">${nx.n} 시대는 다음 판에서 열립니다. 그동안 도장을 더 열고 관원을 기르십시오.</p>`); }
  if (S.turn % 3 === 0) { const can = fCities(S.player).filter(c => !dojoWhyNot(c).length); if (can.length) news(`장군님, 도장을 열 수 있는 성이 ${can.length}곳입니다: ${can.slice(0, 4).map(cname).join(', ')}. 「도장 열어」라고 하십시오.`); }
  if (P2) { try { leagueMonth(); } catch (e) { logErr('league', e); } return; }
  const mine = fCities(S.player); if (mine.length && !S.ev.worldCup && mine.every(c => (S.dojo || {})[c.id]?.n >= DOJO_FULL)) { S.ev.worldCup = S.turn; dojoWorld(); }
}
/* ───── 1229t 2편 「이순신검도 — 무예를 경영하다」 연맹·경기 (총재 12/28 14:12~14:53) ─────
   도장 = 이순신검도연맹 지부(나라·국경 상관없이). 한 지역 첫 도장 = 지부 개설, 도장 셋이면 그 지역 협회.
   매달 연맹이 가까운 지부 네 팀(100×4=400명) 경기를 주관 → 이긴 팀이 진 팀 하나의 경기팀 깃발을 자기 깃발 아래로(도장·관원은 그대로).
   본관 깃발 아래 도장 10곳 = 지역대회(1,000×4=4,000명) 자격. 2년마다 빛고을 광주 세계대회(10,000×4=40,000명: 한반도·중원·북방·열도).
   종목(총재가 불러 주신 이름): 1대1·레벨업 경기·2대2·3대3·5대5·10대10·100대100 + 네 팀 단체전. 점수·승패 판정은 교본을 받기 전까지 「게임 설정」.
   경기 규칙은 학습 노트(10m×10m, 헤드기어, 옐로·레드·블랙 카드, 시작과 끝의 경례, 악수)만 씀. 값은 모두 아래 표 하나(상상 값 — 나중에 실제 경험 값으로 바꿔 돌려 봄). */
const LG = { teamMin: 20, near: 14, regionEvery: 6, regionNeed: 10, worldEvery: 24, worldPer: 10000, stageBonus: .08, rnd: .25, learnLose: 2, learnWin: 3, assocN: 3, eduP: .05, invP: .05, fameWin: 3, fameRegion: 10, fameWorld: 25, disc: 12 }; // 상상 값(게임 설정)
const BLOC = { k: '한반도', c: '중원', m: '북방', j: '열도' };
const blocOf = c => c.area === 'n' ? 'm' : c.area; // 초원(n)은 북방에 묶음
const EVENTS7 = [['1대1', 1], ['레벨업 경기', 5], ['2대2', 2], ['3대3', 3], ['5대5', 5], ['10대10', 10], ['100대100', 100]]; // [종목, 열리는 관원 수(게임 설정)]
const TACT = [{ k: 'ok', n: '옥포형으로', d: '기본기, 공수 균형 — 고르게', f: (me, op) => 1 }, { k: 'my', n: '명량형으로', d: '열세일 때 시간차로 끌어들임 — 약할수록 강함', f: (me, op) => me < op ? 1.22 : .92 }, { k: 'bs', n: '부산포형으로', d: '결정적 순간 — 크게 이기거나 크게 짐', f: () => .75 + Math.random() * .6 }];
const lg = () => (S.lg ||= { flag: {}, hq: null, fame: 0, wins: 0, loss: 0, reg: 0, world: 0, assoc: {}, branch: {}, lastWorld: S.turn, lastReg: S.turn, tactic: null });
const lgHq = () => { const L = lg(); if (!L.hq || !(S.dojo || {})[L.hq]) { const g = cityById('gwangju'); L.hq = g && (S.dojo || {}).gwangju ? 'gwangju' : (S.dojo || {})[capital(S.player)?.id] ? capital(S.player).id : Object.keys(S.dojo || {})[0] || null; } return L.hq; };
const flagOf = id => { const L = lg(); return L.flag[id] || id; };
const teamOf = f => dojoList().filter(x => flagOf(x.c.id) === f);
const teamPow = f => teamOf(f).reduce((a, { d }) => a + d.n * (1 + LG.stageBonus * d.s), 0);
const teamName = f => f === lgHq() ? `본관(${cname(cityById(f))}) 팀` : `${cname(cityById(f))} 지부팀`;
const evOpen = () => { const mx = Math.max(0, ...dojoList().map(x => x.d.n)); return EVENTS7.filter(([, n]) => mx >= n).map(([e]) => e); };
function leagueBranch() { // 지부 개설·협회
  const L = lg(); const by = {}; for (const { c } of dojoList()) (by[blocOf(c)] ||= []).push(c);
  for (const a in by) { if (L.branch[a] == null) { L.branch[a] = S.turn; evq(`${BLOC[a] || a} 지부 개설`, `<p>이순신검도연맹의 깃발이 <b>${esc(BLOC[a] || a)}</b>에 처음 섰습니다. ${esc(cname(by[a][0]))} 도장이 그 땅의 첫 지부입니다.</p><p class="sc">나라와 국경을 가리지 않고, 모든 지부는 연맹으로 이어집니다.</p>`, [{ t: '충성!', kw: 'ok' }]); }
    if (L.assoc[a] == null && by[a].length >= LG.assocN) { L.assoc[a] = S.turn; evq(`${BLOC[a] || a} 협회 출범`, `<p><b>${esc(BLOC[a] || a)} 이순신검도 협회</b>가 생겼습니다(도장 ${by[a].length}곳). 이제 협회가 그 땅의 도장 일을 함께 맡습니다.</p><p class="sc">협회는 달마다 그 땅의 도장 준비를 한 가지 더 돕습니다. (게임 설정)</p>`, [{ t: '충성!', kw: 'ok' }]); } }
}
function leagueMonth() {
  const L = lg(); for (const e of (L.edu || []).filter(e => e.t <= S.turn)) { const c = cityById(e.id); if (c && !(S.dojo || {})[c.id]) { const nmx = DOJO_NAMES[c.id]; (S.dojo ||= {})[c.id] = { n: 5, s: 0, p: 0, t0: S.turn, nm: nmx ? nmx.n : null }; news(`🎓 광주에서 배운 지도자가 돌아가 ${cname(c)}에 지부 도장을 열었습니다.`); } } L.edu = (L.edu || []).filter(e => e.t > S.turn);
  const hq = lgHq(); if (!hq) return; leagueBranch();
  for (const a in L.assoc) { try { dojoAutoPrep1(); } catch (e) {} } // 협회가 도장 준비를 돕는다
  leagueOffer();
  if (S.turn - L.lastWorld >= LG.worldEvery || L.final && !L.finalDone) { L.lastWorld = S.turn; return worldCup(); }
  if (S.turn - L.lastReg >= LG.regionEvery) { L.lastReg = S.turn; return regionCup(); }
  monthMatch();
}
function monthMatch() { // 매달 지부 경기 — 네 팀
  const L = lg(), hq = lgHq(), mine = teamOf(hq); if (!mine.length || teamPow(hq) < LG.teamMin) return;
  const flags = [...new Set(dojoList().map(x => flagOf(x.c.id)))].filter(f => f !== hq && teamPow(f) >= LG.teamMin);
  const hqHex = CITY_HEX[hq], near = flags.map(f => ({ f, d: Math.min(...teamOf(hq).map(x => hdist(CITY_HEX[x.c.id], CITY_HEX[f]))) })).filter(x => x.d <= LG.near).sort((a, b) => a.d - b.d).slice(0, 3).map(x => x.f);
  if (!near.length) { if (S.turn % 3 === 0) news(`🥋 이번 달은 가까운 지부팀이 없어 경기가 없습니다. 도장을 더 열면 이웃 지부와 겨룹니다.`); return; }
  const teams = [hq, ...near];
  const play1 = t => { const tk = TACT.find(x => x.k === t) || TACT[0]; const P = {}; const myP = teamPow(hq), opP = Math.max(...near.map(teamPow));
    for (const f of teams) P[f] = teamPow(f) * (1 - LG.rnd + Math.random() * LG.rnd * 2) * (f === hq ? tk.f(myP, opP) : 1);
    const order = teams.slice().sort((a, b) => P[b] - P[a]), win = order[0], last = order[order.length - 1];
    let take = null; if (win === hq) { take = order[1]; } else if (last === hq || order.indexOf(hq) > 0) { const lose = teamOf(hq).filter(x => x.c.id !== hq).sort((a, b) => hdist(CITY_HEX[a.c.id], CITY_HEX[win]) - hdist(CITY_HEX[b.c.id], CITY_HEX[win]))[0]; take = lose ? lose.c.id : null; }
    if (win === hq && take) { for (const x of teamOf(take)) L.flag[x.c.id] = hq; L.wins++; L.fame += LG.fameWin; for (const x of teamOf(hq)) x.d.n = Math.min(DOJO_FULL, x.d.n + (x.d.n >= DOJO_FULL ? 0 : LG.learnWin)); }
    else { L.loss++; if (take) L.flag[take] = win; for (const x of teamOf(hq)) x.d.n = Math.min(DOJO_FULL, x.d.n + (x.d.n >= DOJO_FULL ? 0 : LG.learnLose)); }
    const fl = teamOf(hq).length, rk = order.map((f, i) => `${i + 1}위 ${teamName(f)}`).join(' · ');
    const msg = win === hq ? `우리 본관 팀이 이겼습니다! ${teamName(take)}의 깃발이 우리 깃발 아래로 합류했습니다. 깃발 ${fl}곳.` : `${teamName(win)}이(가) 이겼습니다.${take ? ` ${esc(cname(cityById(take)))} 도장의 경기팀 깃발이 그쪽으로 넘어갔습니다(도장·관원은 그대로).` : ''} 진 경기에서도 관원들이 배웠습니다. 깃발 ${fl}곳.`;
    if (win === hq) try { celebrate(false); } catch (e) {}
    evq(win === hq ? '🥋 지부 경기 — 승리!' : '🥋 지부 경기', `<p class="sc">이순신검도연맹 주관 · 네 팀 100×4 = 400명 · 10m×10m 경기장 · 시작과 끝에 경례, 끝나면 헤드기어를 벗고 악수</p><p>${rk}</p><p><b>${msg}</b></p><p class="sc">관중의 함성이 경기장에 퍼집니다. 지역대회(1,000×4)까지 깃발 ${Math.max(0, LG.regionNeed - fl)}곳 남았습니다. 승패 판정은 게임 설정입니다.</p>`, [{ t: '충성!', kw: 'ok' }]);
    news(`🥋 지부 경기: ${win === hq ? '승리' : '패배'} — 본관 깃발 ${fl}곳`); showEventsSoon(); };
  if (L.tactic) return play1(L.tactic);
  staffCard('이번 달 지부 경기', `장군님, 연맹이 이번 달 지부 경기를 짰습니다: <b>${teams.map(teamName).map(esc).join(' · ')}</b>. 네 팀이 한 경기장에서 겨룹니다(100×4).<br>우리 힘 ${fmt(Math.round(teamPow(hq)))}, 가장 센 상대 ${fmt(Math.round(Math.max(...near.map(teamPow))))}. 어느 검형으로 나갈까요? <span class="sc">(게임 설정)</span>`, '장군님, 이번 달 지부 경기입니다. 어느 검형으로 나갈까요?',
    [...TACT.map(t => ({ t: t.n, kw: t.k === 'ok' ? 'ok' : undefined, f: () => play1(t.k) })), { t: '앞으로 맡김', f: () => { L.tactic = 'ok'; play1('ok'); } }]);
}
function regionCup() {
  const L = lg(), hq = lgHq(), fl = teamOf(hq).length;
  if (fl < LG.regionNeed) { news(`🏅 지역대회가 열렸지만 본관 깃발이 ${fl}곳이라 자격(${LG.regionNeed}곳)에 못 미쳤습니다.`); return monthMatch(); }
  const myP = teamPow(hq), ops = [0, 1, 2].map(() => myP * (.7 + Math.random() * .55));
  const P = [myP * (1 - LG.rnd + Math.random() * LG.rnd * 2), ...ops], win = P[0] >= Math.max(...P.slice(1));
  L.reg++; if (win) { L.fame += LG.fameRegion; try { celebrate(true); } catch (e) {} }
  for (const x of teamOf(hq)) x.d.n = Math.min(DOJO_FULL, x.d.n + 5);
  evq(win ? '🏅 지역대회 우승!' : '🏅 지역대회', `<p class="sc">1,000×4 = 4,000명 · 깃발 10곳을 모은 네 팀</p><p>${win ? '<b>우리 본관 팀이 지역대회에서 우승했습니다!</b> 함성이 고을마다 퍼졌습니다.' : '이번에는 다른 팀이 우승했습니다. 큰 무대에서 관원들이 많이 배웠습니다.'}</p><p>본관 깃발 ${fl}곳 · 깃발 아래 관원 ${fmt(teamOf(hq).reduce((a, x) => a + x.d.n, 0))}명 · 명성 ${L.fame}</p>`, [{ t: '충성!', kw: 'ok' }]);
  showEventsSoon();
}
const worldSize = () => { const L = lg(), by = {}; for (const { c, d } of dojoList()) by[blocOf(c)] = (by[blocOf(c)] || 0) + d.n; return Object.keys(by).filter(a => BLOC[a]).reduce((t, a) => t + Math.min(LG.worldPer, Math.round(by[a] * LG.disc / 100) * 100), 0); }; // 관원과 그 제자들(×disc, 게임 설정), 지역마다 10,000명까지
function worldCup() {
  const L = lg(); L.world++; const sz = worldSize(), blocs = Object.keys(L.assoc), ev = evOpen();
  const full = flagN() >= lgCities().length && blocs.length >= 4 && sz >= LG.worldPer * 4;
  if (full) { L.finalDone = S.turn; return grandEnding(sz, ev); }
  L.fame += LG.fameWorld;
  evq(`🌏 제${L.world}회 이순신검도 세계대회 — 빛고을 광주`, `<p class="sc">2년마다 빛고을 광주에서 · 단일 종목 이순신검도</p><p>참가 <b>${fmt(sz)}명</b> · 협회 ${blocs.length}/4 (${blocs.map(a => BLOC[a]).join('·') || '없음'}) · 열린 종목 ${ev.length}/${EVENTS7.length + 1}: ${ev.join('·')}${ev.length ? '·' : ''}네 팀 단체전</p><p>대회가 끝나자 관원들이 헤드기어를 벗고 서로 악수했습니다. 다음 대회는 더 크게 열 수 있습니다.</p><p class="sc">가장 큰 대회(40,000명: 한반도·중원·북방·열도 네 협회, 모든 성 금관 깃발)를 이루면 해피엔딩입니다. 지금 금관 깃발 ${flagN()}/${lgCities().length}.</p>`, [{ t: '충성!', kw: 'ok' }]);
  showEventsSoon();
}
function grandEnding(sz, ev) {
  try { const a = $('shofar'); if (V.sound !== false) { a.currentTime = 0; a.play().catch(() => {}); setTimeout(() => { try { a.currentTime = 0; a.play().catch(() => {}); } catch (e) {} }, 2600); setTimeout(() => { try { a.currentTime = 0; a.play().catch(() => {}); } catch (e) {} }, 5200); } } catch (e) {}
  try { celebrate(true); } catch (e) {}
  S.ev.worldCup = S.turn;
  evq('🌏 이순신검도 세계대회 — 빛고을 광주', `<p class="sc">꿈의 장면(상상)</p><p>빛고을 광주. 한반도·중원·북방·열도 네 협회가 각 <b>10,000명</b>씩, <b>${fmt(sz)}명</b>이 네 귀퉁이에서 한가운데로 모여듭니다. 1대1에서 100대100까지 ${ev.length}가지 종목과 네 팀 단체전이 열렸습니다.</p><p>쇼파르가 길게 울립니다. 시작과 끝에 서로, 심판에게, 관중에게 경례하고, 끝나면 헤드기어를 벗고 악수합니다. 세계인이 함께 울고 웃습니다. 경기가 전쟁보다 즐거우니, 누가 옆 나라에 쳐들어가겠습니까.</p><div class="quote" style="font-size:20px">우리는 드디어 이순신검도 세계대회를 통해<br>민족정기를 바탕으로 인류정기 실현에 이르렀다.</div><div class="jeonggi">인류정기(人類精氣) 실현</div><p class="sc" style="text-align:center">무진주에서 시작한 우리 무예가, 호남의 정신과 민족정기를 거쳐 인류정기로 맺었습니다.</p>`, [{ t: '충성!', kw: 'ok' }]);
  showEventsSoon();
}
function leagueOffer() { // 교육 요청 · 지도자 초빙 (총재 14:53) — 명성이 높을수록 자주
  const L = lg(), p = Math.min(.25, LG.eduP + L.fame / 1000); if (Math.random() > p || S.turn - (L.offerT ?? -9) < 3) return; L.offerT = S.turn;
  const cand = S.cities.filter(c => c.owner && friendly(c.owner) && !(S.dojo || {})[c.id]); if (!cand.length) return;
  const c = cand[(Math.random() * cand.length) | 0], b = BLOC[blocOf(c)] || '먼 땅';
  if (Math.random() < .5) staffCard(`교육 요청 — ${b}`, `장군님, ${esc(b)} ${esc(cname(c))}에서 비용을 대어 지도자감을 보내왔습니다. 「빛고을 광주 본관에서 길러 주십시오.」 <span class="sc">(상상)</span><br>받으시면 금 500을 받고, 석 달 뒤 ${esc(cname(c))}에 지부 도장이 섭니다.`, `장군님, ${cname(c)}에서 지도자 교육을 청합니다. 받을까요?`,
    [{ t: '받는다', kw: 'ok', f: () => { F(S.player).gold += 500; (L.edu ||= []).push({ id: c.id, t: S.turn + 3 }); news(`🎓 ${cname(c)}의 지도자감이 광주 본관에서 수련을 시작했습니다.`); } }, { t: '나중에', kw: 'no' }]);
  else { const o = S.offs.filter(o => o.st === 'serve' && o.f === S.player && o.army == null && o.war >= 60).sort((a, b) => a.war - b.war)[0];
    staffCard(`지도자 초빙 — ${b}`, `장군님, ${esc(b)} ${esc(cname(c))}에서 도장을 다 차려 놓고 사범을 청합니다. <span class="sc">(상상)</span><br>${o ? `${esc(o.name)} 사범을 보내면 곧바로 지부 도장이 섭니다(관원 10명으로 시작).` : '보낼 사범(무력 60 이상 장수)이 없습니다.'}`, `장군님, ${cname(c)}에서 사범을 청합니다. 보낼까요?`,
      o ? [{ t: '보낸다', kw: 'ok', f: () => { o.city = c.id; o.done = true; o.lgTeacher = c.id; const nmx = DOJO_NAMES[c.id]; (S.dojo ||= {})[c.id] = { n: 10, s: 0, p: 0, t0: S.turn, nm: nmx ? nmx.n : null }; news(`🥋 ${o.name} 사범이 ${cname(c)}에 가서 지부 도장을 열었습니다.`); } }, { t: '나중에', kw: 'no' }] : [{ t: '알겠다', kw: 'ok' }]); }
}
const flagN = () => (P2 ? lgCities() : fCities(S.player)).filter(c => (S.dojo || {})[c.id]?.n >= DOJO_FULL).length;
function dojoWorld() {
  play(); setTimeout(play, 1600); setTimeout(play, 3200);
  evq('🌏 이순신검도 세계대회', `<p class="sc">꿈의 장면(상상)</p><p>모든 성의 관원이 백 명씩 찼습니다. 성마다 자란 유단자들이 뱃길로 모여듭니다. 그들의 제자, 또 그 제자들까지 — <b>100만 명</b>이 한자리에 섰습니다.</p><p>푸른 깃발 아래, 한 사람의 구령에 100만 자루의 검이 함께 오릅니다. 하늘에 「얼」 한 글자가 떠오릅니다.</p><div class="quote">단일 종목으로 올림픽을 넘어서다.<br>이기려고 모인 것이 아니라, 문무(文武)를 함께 닦아 오천년간 조선의 얼로 하나 되려고 모였다.</div><div class="jeonggi">인류정기(人類精氣) 실현</div><p class="sc" style="text-align:center">민족정기로 시작하여, 인류정기로 맺는다.</p>`, [{ t: '충성!', kw: 'ok' }]);
}
function drawPatch(g, x, y, s, st) {
  const p = patchOf(st); g.save(); g.translate(x, y);
  const oct = () => { g.beginPath(); for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + k * Math.PI / 4; g.lineTo(Math.cos(a) * s, Math.sin(a) * s); } g.closePath(); };
  oct(); g.fillStyle = p.c; g.fill();
  if (p.c2) { g.save(); oct(); g.clip(); g.fillStyle = p.c2; g.fillRect(-s, 0, 2 * s, s); g.restore(); }
  oct(); g.lineWidth = Math.max(1, s * .18); g.strokeStyle = p.gold ? '#ffd56a' : 'rgba(255,240,200,.8)'; g.stroke();
  g.restore();
}
function dojoUI() {
  if (!S) return;
  if (!S.act2) { staffSay(S.unified ? '장군님, 다음 달에 2막이 열립니다.' : '장군님, 도장은 천하평정 뒤 2막에서 엽니다.'); return; }
  const L = dojoList(), era = ERAS[eraIdx()];
  const rows = L.map(({ c, d }) => { const why = d.n >= DOJO_FULL ? '' : dojoNeed(c, d); return `<li><b>${esc(cname(c))}</b> ${d.nm ? `「${esc(dojoName(d))}」 ` : ''}— 관원 <b>${d.n}</b>/${DOJO_FULL} · ${patchOf(d.s).n} 단계 · 미션 「${PROG[d.s % PROG.length].n}」 ${d.n >= DOJO_FULL ? '✅' : why ? `<span class="sc">— ${esc(why)}</span>` : `<span class="sc">— 수련 중(${d.p}/3달)</span>`}</li>`; }).join('') || '<li class="sc">아직 도장이 없습니다.</li>';
  const can = fCities(S.player).filter(c => !(S.dojo || {})[c.id]).map(c => ({ c, w: dojoWhyNot(c) })).sort((a, b) => a.w.length - b.w.length).slice(0, 8);
  modal(`<h2>🥋 도장 — ${era.n} 시대</h2><p>도장 ${L.length}곳 · 관원 모두 <b>${fmt(dojoTotal())}</b>명${ERAS[ERA_OPEN] ? ` <span class="sc">(다음 시대 ${ERAS[ERA_OPEN].n}: ${fmt(ERAS[ERA_OPEN].need)}명)</span>` : ''}</p><ul style="max-height:30vh;overflow:auto">${rows}</ul><p><b>도장을 열 성</b> <span class="sc">— 스승 · ${S.act2 ? '' : `문화 카드 ${DOJO_CC}장 · `}민심 ${DOJO_MIN} · 금 ${fmt(DOJO_COST)}</span></p><div class="pick">${can.map(({ c, w }) => `<button class="pk" data-m="dj:${c.id}"${w.length ? ' disabled style="opacity:.55"' : ''}><b>${esc(cname(c))}</b><span>${w.length ? esc(w.join(', ')) : '열 수 있음'}</span></button>`).join('')}</div><p class="sc">미션은 수련계획표의 다섯 가지(검법 및 검형 · 명상·단전호흡 · 문식법 · 음악줄넘기 · 경기)를 차례로, 두 달씩 해냅니다. 패치: ${PATCH.slice(0, 9).map(p => p.n).join(' → ')}.<br>오늘 이어 가는 정신: 이순신검도는 오늘의 도장이며, 이 장면은 상상입니다.</p><div class="row"><button class="act${S.dojoAuto ? ' main' : ''}" data-m="djauto">${S.dojoAuto ? '도장 준비 맡김 끄기' : '🧭 도장 준비 참모에게 맡기기'}</button><button class="act" data-m="x">닫기</button></div>`).then(v => {
    if (v === 'djauto') { S.dojoAuto = S.dojoAuto ? 0 : 1; autosave(); staffSay(S.dojoAuto ? '장군님, 도장 준비는 제가 맡겠습니다. 후보 성에 스승을 모시고, 갖춰지면 도장을 열어 소식으로 아뢰겠습니다.' : '장군님, 도장 준비 맡김을 껐습니다.'); return; }
    if (!v || !String(v).startsWith('dj:')) return; staffSay(dojoOpen(S.cities.find(c => String(c.id) === v.slice(3))));
  });
}
function dojoVoice(h) {
  if (!/(도장|관원|수련생)/.test(h)) return null;
  if (!S.act2) return S.unified ? '장군님, 다음 달에 2막이 열리고 그때부터 도장을 엽니다.' : '장군님, 도장은 천하평정 뒤 2막에서 엽니다.';
  if (/(맡겨|맡길|알아서|위임)/.test(h)) { S.dojoAuto = 1; autosave(); return '장군님, 도장 준비는 제가 맡겠습니다. 후보 성에 스승을 모시고, 갖춰지면 도장을 열어 소식으로 아뢰겠습니다.'; }
  if (/(직접|맡김꺼|그만맡)/.test(h)) { S.dojoAuto = 0; autosave(); return '장군님, 도장 준비 맡김을 껐습니다.'; }
  if (/(열어|열자|개관|세워|차려)/.test(h)) {
    if (/(모든|모두|다 |전부)/.test(h)) { const can = fCities(S.player).filter(c => !dojoWhyNot(c).length); if (!can.length) return '장군님, 지금 도장을 열 수 있는 성이 없습니다. 메뉴의 「도장」에서 모자란 것을 보십시오.'; const ok = []; for (const c of can) { if (dojoWhyNot(c).length) break; dojoOpen(c, true); ok.push(cname(c)); } return `장군님, ${ok.length}곳에 도장을 열었습니다: ${ok.join(', ')}.`; }
    const c = cityHits(h, fCities(S.player))[0]?.c || (V.sel?.city != null && cityById(V.sel.city)?.owner === S.player ? cityById(V.sel.city) : null) || fCities(S.player).find(m => !dojoWhyNot(m).length);
    if (!c) return '장군님, 지금 도장을 열 수 있는 성이 없습니다. 메뉴의 「도장」에서 모자란 것을 보십시오.';
    return dojoOpen(c);
  }
  const L = dojoList(); if (!L.length) return '장군님, 아직 도장이 없습니다. 「도장 열어」라고 하십시오.';
  const full = L.filter(x => x.d.n >= DOJO_FULL).length;
  return `장군님, 도장 ${L.length}곳, 관원 모두 ${fmt(dojoTotal())}명입니다. 백 명이 찬 곳 ${full}곳. 가장 큰 곳은 ${cname(L.sort((a, b) => b.d.n - a.d.n)[0].c)}입니다.`;
}

/* ===== 1229h 수색대 (총재 12/27 22:36: 「부대를 순찰대로 바꾸면 이동이 빨라지고 멀리 가지만 전투력은 약해지지. 오토 기능으로 알아서 여기저기 탐색하고 제한적 정보를 보여줘」)
   · 어느 부대든 수색대로 바꿀 수 있음(되돌리기도). 이동 힘 8+6, 시야 5칸(보통 3), 싸움 힘 0.5배.
   · 자동 탐색: 달마다 아직 못 가 본(구름) 땅 가운데 가까운 곳으로 감. 적 부대·적 성은 비켜 가고 싸우지 않음.
   · 보고는 짐작만(「장안 근처 당군 두어 부대, 약 2만」): 장수 이름·정확한 수는 알리지 않음. 한 달 한 줄. */
const SCOUT_POW = .5, SCOUT_MP = 6, SCOUT_EYE = 5;
function scoutName(a) { return a.label || (a.offs.length ? offById(a.offs[0]).name + ' 부대' : '부장 부대'); }
function scoutToggle(a) { a.scout = a.scout ? 0 : 1; if (!a.scout) a.auto = 0; updateVision(); autosave(); req(); return a.scout ? `${eul(scoutName(a))} 수색대로 바꿨습니다. 빠르고 멀리 보지만 싸움 힘은 절반입니다.` : `${eul(scoutName(a))} 본대로 되돌렸습니다.`; }
function scoutAuto(a) { if (!a.scout) scoutToggle(a); a.auto = a.auto ? 0 : 1; if (a.auto) { a.path = []; a.dest = null; } autosave(); req(); return a.auto ? `${iga(scoutName(a))} 알아서 구름 낀 땅을 살피고 다닙니다. 적은 비켜 갑니다.` : `${scoutName(a)}의 자동 탐색을 껐습니다.`; }
function scoutPlan() {
  const ex = EXP || []; const taken = new Set();
  for (const a of S.armies) {
    if (a.f !== S.player || !a.auto) continue;
    if (a.dest != null && a.path?.length && !ex[a.dest]) continue; // 가는 곳이 아직 구름이면 그대로
    const foe = new Set(S.armies.filter(b => b.f !== a.f && atWar(a.f, b.f)).map(b => b.q)); for (const c of S.cities) if (c.owner !== a.f && c.owner && atWar(a.f, c.owner)) foe.add(CITY_HEX[c.id]);
    let best = null, bd = 1e9;
    for (let i = 0; i < N; i++) { if (ex[i] || T[i] < 2 && T[a.q] >= 2 || foe.has(i) || taken.has(i)) continue; const d = hdist(a.q, i); if (d < 3 || d > 30) continue; const sc = d + (T[i] < 2 ? 6 : 0) + Math.random() * 3; if (sc < bd) { bd = sc; best = i; } }
    if (best == null) { a.auto = 0; a.dest = null; news(`🔭 ${scoutName(a)}: 둘레에 더 살필 땅이 없어 자동 탐색을 멈췄습니다.`); continue; }
    taken.add(best); const p = findPath(a.q, best, foe); if (!p || !p.length) { a.dest = null; continue; } a.dest = best; a.path = p; aLog(a, '자동', '자동 탐색');
  }
}
const scoutApprox = n => n < 1500 ? '천 명 남짓' : n < 8000 ? `약 ${Math.round(n / 1000)}천` : `약 ${Math.round(n / 10000) || 1}만`;
function scoutReport() {
  const sc = S.armies.filter(a => a.f === S.player && a.scout); if (!sc.length) return;
  const seen = new Map();
  for (const a of sc) {
    for (const b of S.armies) if (b.f !== S.player && !friendly(b.f) && hdist(a.q, b.q) <= SCOUT_EYE) { const c = nearestCity(b.f, b.q) || S.cities.slice().sort((x, y) => hdist(CITY_HEX[x.id], b.q) - hdist(CITY_HEX[y.id], b.q))[0]; const k = (c ? c.name : '들판') + '|' + F(b.f).n; const r = seen.get(k) || { n: 0, t: 0, by: scoutName(a) }; r.n++; r.t += b.troops; seen.set(k, r); }
    for (const c of S.cities) if (c.owner && c.owner !== S.player && !friendly(c.owner) && hdist(a.q, CITY_HEX[c.id]) <= SCOUT_EYE) { const k = c.name + '|성'; if (!seen.has(k)) seen.set(k, { city: c, by: scoutName(a) }); }
  }
  if (!seen.size) return;
  const parts = [...seen.entries()].slice(0, 4).map(([k, r]) => { const [pl, who] = k.split('|'); return r.city ? `${pl}성 ${F(r.city.owner).n} 수비 ${scoutApprox(r.city.troops)}` : `${pl} 근처 ${who}군 ${r.n > 1 ? r.n + '부대' : '한 부대'}, ${scoutApprox(r.t)}`; });
  news(`🔭 수색대 보고: ${parts.join(' · ')}`);
  S.ev.scoutT = S.turn;
}
function scoutVoice(h) {
  if (!/(수색|순찰|정찰|탐색)/.test(h)) return null;
  const sel = V.sel?.army != null ? S.armies.find(x => x.id === V.sel.army && x.f === S.player) : null;
  const a = sel || (STAFF.ctx?.army != null && S.armies.find(x => x.id === STAFF.ctx.army && x.f === S.player)) || null;
  if (/(보고|어때|뭐 봤|뭐봤|찾았)/.test(h)) { const sc = S.armies.filter(x => x.f === S.player && x.scout); return sc.length ? `장군님, 수색대 ${sc.length}부대가 나가 있습니다. 보고는 소식 칸에 한 달에 한 줄로 올립니다.` : '장군님, 나가 있는 수색대가 없습니다. 부대를 고르고 「수색대로 바꿔」라고 하십시오.'; }
  if (!a) return '장군님, 먼저 지도에서 우리 부대를 고르십시오. 그다음 「수색대로 바꿔」나 「자동 탐색」이라고 하시면 됩니다.';
  if (/(자동|알아서|오토)/.test(h)) return (/(꺼|끄|멈춰|그만)/.test(h) && a.auto) ? scoutAuto(a) : (a.auto ? `${scoutName(a)}은 이미 자동 탐색 중입니다.` : scoutAuto(a));
  if (/(되돌려|풀어|본대|그만)/.test(h)) return a.scout ? scoutToggle(a) : `${scoutName(a)}은 수색대가 아닙니다.`;
  return a.scout ? `${scoutName(a)}은 이미 수색대입니다. 「자동 탐색」이라고 하시면 알아서 살피고 다닙니다.` : scoutToggle(a);
}
/* ===== 1229h 무역 (총재 12/27 22:37~22:39: 「해상 무역이 육지 무역보다 많은 물자와 수익」「무역만 해도 재미있게 — 내정·전투는 맡기고 무역만 즐기는 플레이어도」)
   · 우리 성 ↔ 싸우지 않는 나라의 성(또는 지도 밖 교역지)에 상단 길을 엽니다. 항구끼리면 뱃길(금 1,500), 아니면 땅길(금 800).
   · 달 수입 = 거리·두 성의 상업·사이에 따라. 뱃길은 땅길의 2.2배. 뱃길은 풍랑·적 수군에 막히는 달이 있고, 땅길은 고르지만 적음.
   · 물건은 실제 기록에 있는 것만(03_고대무역.md). 교역 상대의 호감이 달마다 조금 오릅니다(선한 교역).
   · 「무역 맡겨」 = 참모가 석 달마다 가장 이문 큰 길을 엽니다. 하던 판(S.trade 없음)도 그대로 열립니다. */
const TR_FAR = [
  { id: 'funan', n: '부남(메콩 하구)', lon: 106, lat: 10, sea: 1, d: 64, goods: '향료·물소뿔', note: '『일본서기』 긴메이 4년(543) 백제가 부남 물건을 왜에 보냄 — 원문 대조 중', mul: 1.3, need: () => trPorts().length >= 3, why: '우리 항구가 셋 넘어야 남쪽 큰 바다로 나갑니다' },
  { id: 'sogd', n: '사마르칸트(소그드)', lon: 67, lat: 39.6, sea: 0, d: 90, goods: '은그릇·유리·말', note: '아프라시압 궁전 벽화(660 무렵)의 깃털 관 쓴 사신 — 해석 논쟁 있음', mul: 1.2, cult: 1, need: () => S.player === 'goguryeo' || rel(S.player, 'goguryeo') === 'blood', why: '고구려와 혈맹이어야 초원길이 열립니다' },
  { id: 'turk', n: '돌궐 초원', lon: 108, lat: 47.5, sea: 0, d: 45, goods: '말·가죽', note: '『수서』 607년 돌궐 계민가한 장막에 고구려 사신이 먼저 와 있었음', mul: 1, horse: 1, need: () => fCities(S.player).some(c => latOf(CITY_HEX[c.id]) >= 40), why: '북쪽(북위 40도 위) 성이 있어야 합니다' },
];
const TR_GOODS = { wa: '배·곡식·군사', tang: '비단·책·관복', silla: '금·은 그릇·인삼', goguryeo: '말·담비 가죽', tamna: '말·해산물', baekje: '학자·기술자·책' };
const trPort = c => !!(CITIES.find(ct => ct[0] === c.id) || [])[4] || NBS[CITY_HEX[c.id]].some(j => T[j] < 2);
const trPorts = () => fCities(S.player).filter(trPort);
const trT = () => (S.trade ||= { routes: [], auto: 0, cult: 0, sum: 0 });
const trMax = () => 2 + Math.floor(fCities(S.player).length / 4);
function trPartners() { // 싸우지 않는 남의 성 + 지도 밖
  const L = S.cities.filter(c => c.owner && c.owner !== S.player && F(c.owner)?.alive !== false && !atWar(S.player, c.owner)).map(c => ({ key: 'c:' + c.id, c, n: c.name, f: c.owner }));
  for (const x of TR_FAR) L.push({ key: 'x:' + x.id, far: x, n: x.n });
  return L;
}
function trEst(src, p) { // → { sea, inc, d, goods, note, cost, why }
  const far = p.far; let sea, d;
  if (far) { if (!far.need()) return { why: far.why }; sea = !!far.sea; if (sea && !trPort(src)) return { why: '항구가 아닌 성은 이 바닷길을 낼 수 없습니다' }; d = far.d; }
  else { const h1 = CITY_HEX[src.id], h2 = CITY_HEX[p.c.id]; d = hdist(h1, h2); if (d < 4) return { why: '너무 가까워 이문이 없습니다' }; sea = trPort(src) && trPort(p.c); if (!sea && !findPath(h1, h2)) return { why: '길이 닿지 않습니다' }; }
  const r = far ? '' : rel(S.player, p.f), relM = ['blood', 'son', 'ally'].includes(r) ? 1.2 : 1;
  const comm = c => 1 + Math.min(600, c?.comm || 100) / 600;
  let inc = (30 + Math.min(d, 90) * 2.2) * (sea ? 2.2 : 1) * comm(src) * (far ? 1.4 : comm(p.c) * .8) * relM * (far?.mul || 1);
  inc = Math.round(inc * .4 / 5) * 5; /* 세금(성 25곳 달 약 2,500)과 견줘 상단 하나가 성 두세 곳 몫 */
  const goods = far ? far.goods : (TR_GOODS[p.f] || (p.c.area === 'j' ? '배·곡식' : p.c.area === 'c' || p.c.area === 'm' ? '비단·책' : '곡식·가죽'));
  return { sea, inc, d, goods, note: far ? far.note : '', cost: sea ? 1500 : 800 };
}
function trOpen(srcId, key, quiet) {
  const T0 = trT(), src = cityById(srcId), p = trPartners().find(x => x.key === key); if (!src || !p) return '장군님, 그 길은 열 수 없습니다.';
  if (T0.routes.length >= trMax()) return `장군님, 상단은 지금 ${trMax()}곳까지입니다(성 네 곳마다 하나 더).`;
  if (T0.routes.some(r => r.from === srcId && r.to === key)) return '장군님, 이미 열린 길입니다.';
  const e = trEst(src, p); if (e.why) return '장군님, ' + e.why + '.';
  const fa = F(S.player); if (fa.gold < e.cost) return `장군님, 금이 ${fmt(e.cost)} 있어야 합니다.`;
  fa.gold -= e.cost; T0.routes.push({ from: srcId, to: key, n: p.n, sea: e.sea ? 1 : 0, t0: S.turn, inc: e.inc, goods: e.goods, f: p.f || null, got: 0 });
  news(`${e.sea ? '⛵' : '🐫'} ${src.name}–${p.n} ${e.sea ? '뱃길' : '땅길'}을 열었습니다(달 약 ${fmt(e.inc)}금, ${e.goods}).`);
  autosave(); req(); return `장군님, ${src.name}에서 ${p.n}(으)로 ${e.sea ? '뱃길' : '땅길'}을 열었습니다. 달마다 금 약 ${fmt(e.inc)}, 물건은 ${e.goods}입니다.`;
}
function trBest(n) { // 이문 큰 새 길 n개
  const T0 = trT(), out = [], mine = fCities(S.player), P = trPartners(), used = new Set(T0.routes.map(r => r.to));
  for (const p of P) { if (used.has(p.key)) continue; let best = null; for (const c of mine) { const e = trEst(c, p); if (e.why) continue; if (!best || e.inc - e.cost / 12 > best.e.inc - best.e.cost / 12) best = { c, e }; } if (best) out.push({ p, ...best }); }
  const per = {}; return out.sort((a, b) => b.e.inc - a.e.inc).filter(x => { const k = x.p.f || x.p.key; per[k] = (per[k] || 0) + 1; return per[k] <= 2; }).slice(0, n); // 한 나라는 두 곳까지만 보여 고르기 쉽게
}
function tradeMonth() {
  const T0 = S.trade; if (!T0) return; const fa = F(S.player); let sum = 0; const lines = [];
  const foeSea = S.armies.filter(b => b.f !== S.player && atWar(S.player, b.f) && T[b.q] < 2).map(b => b.q);
  T0.routes = T0.routes.filter(r => { const src = cityById(r.from); if (!src || src.owner !== S.player) { lines.push(`${r.n} 길이 끊겼습니다(우리 성을 잃음)`); return false; }
    if (r.to.startsWith('c:')) { const c = cityById(r.to.slice(2)); if (!c || !c.owner || c.owner === S.player || atWar(S.player, c.owner)) { lines.push(`${r.n} 길이 끊겼습니다(${c && c.owner === S.player ? '우리 땅이 됨' : '싸우는 사이'})`); return false; } r.f = c.owner; }
    return true; });
  for (const r of T0.routes) {
    const src = cityById(r.from); let k = 1, tag = '';
    if (r.sea) { const h = CITY_HEX[src.id], h2 = r.to.startsWith('c:') ? CITY_HEX[r.to.slice(2)] : null; if (foeSea.some(q => hdist(q, h) <= 4 || (h2 != null && hdist(q, h2) <= 4))) { k = 0; tag = '적 수군이 막음'; } else if (Math.random() < .07) { k = 0; tag = '풍랑'; } else if (Math.random() < .08) { k = 2; tag = '큰 거래'; } }
    else if (Math.random() < .05) { k = 1.6; tag = '좋은 장'; }
    const g = Math.round(r.inc * k); sum += g; r.got += g; if (tag) lines.push(`${src.name}–${r.n}: ${tag}${g ? ` (+${fmt(g)})` : ''}`);
    if (k) { if (r.f) addHog(r.f, .5); if (/책|학자|비단|은그릇|유리/.test(r.goods)) T0.cult += .25; if (/말/.test(r.goods)) src.troops += 40; if (/곡식|해산물/.test(r.goods)) fa.food = (fa.food || 0) + 150; }
  }
  if (T0.cult >= 1) { addCult(S.player, Math.floor(T0.cult)); T0.cult -= Math.floor(T0.cult); }
  fa.gold += sum; T0.sum = (T0.sum || 0) + sum; T0.last = sum;
  if (T0.routes.length) news(`💰 무역 수입 +${fmt(sum)}금(상단 ${T0.routes.length})${lines.length ? ' · ' + lines.slice(0, 3).join(' · ') : ''}`);
  else if (lines.length) news('💰 ' + lines.join(' · '));
  if (T0.auto && S.turn % 3 === 0 && T0.routes.length < trMax()) { const b = trBest(1)[0]; if (b && fa.gold >= b.e.cost + 1500) news('🧭 참모(무역 맡김): ' + trOpen(b.c.id, b.p.key, 1).replace(/^장군님, /, '')); }
  if (!T0.routes.length && !T0.hint && trPorts().length && S.turn >= 3) { T0.hint = 1; }
}
function tradeUI() {
  if (!S) return; const T0 = trT(), fa = F(S.player);
  const rows = T0.routes.map((r, i) => `<li>${r.sea ? '⛵' : '🐫'} <b>${esc(cityById(r.from)?.name || '')} – ${esc(r.n)}</b> <span class="sc">${r.sea ? '뱃길' : '땅길'} · 달 약 ${fmt(r.inc)}금 · ${esc(r.goods)} · 지금까지 ${fmt(r.got)}</span> <button class="act" data-m="trx:${i}" style="padding:2px 8px" title="이 길 닫기">✕</button></li>`).join('') || '<li class="sc">아직 열린 길이 없습니다.</li>';
  const best = trBest(8);
  const cand = best.map(({ p, c, e }) => `<li>${e.sea ? '⛵' : '🐫'} <b>${esc(c.name)} → ${esc(p.n)}</b> <span class="sc">달 약 ${fmt(e.inc)}금 · ${esc(e.goods)}${e.note ? ' · 실제 역사: ' + esc(e.note) : ''}</span> <button class="act" data-m="tro:${c.id}|${p.key}" style="padding:2px 10px"${fa.gold < e.cost ? ' disabled' : ''}>열기 ${fmt(e.cost)}금</button></li>`).join('');
  const shut = TR_FAR.filter(x => !x.need()).map(x => `<li class="sc">🔒 ${esc(x.n)} — ${esc(x.why)}</li>`).join('');
  modal(`<h2>🚢 무역 — 상단 ${T0.routes.length}/${trMax()}</h2><p class="sc">바닷길은 땅길보다 물자와 이문이 두 배 넘게 큽니다. 다만 풍랑과 적 수군에 막히는 달이 있습니다. 교역 상대의 호감도 달마다 오릅니다.</p>
  <p>지난달 무역 수입 <b>${fmt(T0.last || 0)}</b>금 · 모두 <b>${fmt(T0.sum || 0)}</b>금</p><ul style="max-height:24vh;overflow:auto">${rows}</ul>
  <p><b>새 길 열기</b> <span class="sc">— 이문 큰 순</span></p><ul style="max-height:30vh;overflow:auto">${cand || '<li class="sc">지금 열 수 있는 길이 없습니다(싸우지 않는 나라의 성이 있어야 합니다).</li>'}</ul>${shut ? `<ul>${shut}</ul>` : ''}
  <div class="row"><button class="act${T0.auto ? ' main' : ''}" data-m="trauto">${T0.auto ? '무역 맡김 끄기' : '🧭 무역 참모에게 맡기기'}</button><button class="act" data-m="x">닫기</button></div>`, (b, done) => {
    const m = b.dataset.m;
    if (m.startsWith('tro:')) { const [cid, key] = m.slice(4).split('|'); staffSay(trOpen(cid, key)); done(); setTimeout(tradeUI, 50); return; }
    if (m.startsWith('trx:')) { const r = T0.routes.splice(+m.slice(4), 1)[0]; if (r) news(`${r.n} 길을 닫았습니다.`); autosave(); req(); done(); setTimeout(tradeUI, 50); return; }
    if (m === 'trauto') { T0.auto = T0.auto ? 0 : 1; staffSay(T0.auto ? '장군님, 무역은 제가 맡겠습니다. 석 달마다 이문 큰 길을 열고 소식으로 아뢰겠습니다.' : '장군님, 무역 맡김을 껐습니다.'); autosave(); done(); return; }
    done();
  });
}
function tradeVoice(h) {
  if (!/(무역|교역|뱃길|상단|장사|땅길)/.test(h)) return null;
  const T0 = trT();
  if (/(맡겨|맡길|알아서|위임)/.test(h)) { T0.auto = 1; autosave(); return '장군님, 무역은 제가 맡겠습니다. 석 달마다 이문 큰 길을 열고 소식으로 아뢰겠습니다.'; }
  if (/(직접|그만맡|맡김꺼|맡기지마)/.test(h)) { T0.auto = 0; autosave(); return '장군님, 무역 맡김을 껐습니다.'; }
  if (/(열어|열자|내|트자|터)/.test(h) && !/(창|목록|보여)/.test(h)) { const b = trBest(1)[0]; return b ? trOpen(b.c.id, b.p.key) : '장군님, 지금 열 수 있는 길이 없습니다.'; }
  if (/(얼마|수입|벌었|어때)/.test(h)) return T0.routes.length ? `장군님, 상단 ${T0.routes.length}곳에서 지난달 ${fmt(T0.last || 0)}금, 모두 ${fmt(T0.sum || 0)}금을 벌었습니다.` : '장군님, 아직 상단이 없습니다. 「뱃길 열어」라고 하시면 이문 큰 길을 엽니다.';
  setTimeout(tradeUI, 30); return '장군님, 무역 창을 엽니다.';
}
const trXY = r => { if (r.to.startsWith('c:')) { const h = CITY_HEX[r.to.slice(2)]; return h == null ? null : [cx(h), cy(h)]; } const x = TR_FAR.find(q => 'x:' + q.id === r.to); return x ? [lx(x.lon), ly(x.lat)] : null; };
function drawTrade() {
  const T0 = S?.trade; if (!T0?.routes?.length) return;
  ctx.save(); ctx.lineWidth = Math.max(1.5, 2 * DPR);
  T0.routes.forEach((r, i) => { const h = CITY_HEX[r.from], e = trXY(r); if (h == null || !e) return; const [x1, y1] = w2s(cx(h), cy(h)); let [x2, y2] = w2s(e[0], e[1]);
    ctx.setLineDash([8 * DPR, 7 * DPR]); ctx.strokeStyle = r.sea ? 'rgba(255,213,106,.75)' : 'rgba(214,160,96,.7)'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    const f = ((S.turn * .37 + i * .29) % 1) * .8 + .1, mx = x1 + (x2 - x1) * f, my = y1 + (y2 - y1) * f; ctx.setLineDash([]); ctx.font = `${Math.round(16 * DPR)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText(r.sea ? '⛵' : '🐫', mx, my);
    if (r.to.startsWith('x:')) { ctx.font = `700 ${Math.round(12 * DPR)}px 'Gowun Dodum',sans-serif`; ctx.fillStyle = '#ffd56a'; ctx.fillText(r.n, Math.max(40, Math.min(cv.width - 40, x2)), Math.max(20, Math.min(cv.height - 10, y2))); } });
  ctx.restore();
}
/* ===== 1229j 회유 (밤 시험: 주인 없는 먼 성 넷이 수비 5,000·승산 3~12%로 남아 30달 넘게 통일이 멈춤 — 총재 판과 같은 자리)
   주인 없는 성은 다스리는 왕이 없으니 사신과 금으로 싸우지 않고 들일 수 있습니다. 가까운 우리 성이 많고 문화가 높을수록 잘 됩니다. 한 성에 한 달 한 번. */
const wooCost = c => Math.round((600 + c.troops * .3) / 100) * 100;
function wooChance(c) { const h = CITY_HEX[c.id], near = fCities(S.player).filter(m => hdist(CITY_HEX[m.id], h) <= 10).length;
  return Math.max(.15, Math.min(.9, .35 + near * .08 + (cultOf(S.player) - 50) / 300 - c.troops / 40000)); }
function wooCity(c, quiet) {
  if (!c || c.owner) return '장군님, 회유는 주인 없는 성에만 합니다.';
  if ((c.wooT ?? -9) >= S.turn) return `장군님, ${c.name}에는 이번 달 이미 사신을 보냈습니다.`;
  const fa = F(S.player), cost = wooCost(c); if (fa.gold < cost) return `장군님, ${c.name} 회유에는 금 ${fmt(cost)}이 듭니다.`;
  fa.gold -= cost; c.wooT = S.turn; const p = wooChance(c);
  if (Math.random() < p) {
    c.owner = S.player; c.troops = Math.round(c.troops * .6 / 100) * 100; c.capT = S.turn; c.def = Math.max(150, c.def || 0);
    for (let i = 0; i < N; i++) if (REG[i] === c.k) S.tOwn[i] = S.player; V.dirtyT = true;
    try { cultCapture(c, null, S.player); } catch (e) {}
    news(`🤝 ${eun(c.name)} 사신의 말을 듣고 스스로 ${F(S.player).n}에 들어왔습니다.`); milestones(); autosave(); req();
    return `장군님, ${eun(c.name)} 싸우지 않고 우리 편이 되었습니다! 군사 ${fmt(c.troops)}이 함께합니다.`;
  }
  news(`${c.name} 회유는 이번에 뜻을 이루지 못했습니다(금 ${fmt(cost)}).`); autosave();
  return `장군님, ${c.name}은(는) 아직 마음을 열지 않았습니다. 다음 달에 다시 해 볼 수 있습니다.`;
}
function wooAll() { const L = S.cities.filter(c => !c.owner && !encl(c) && (c.wooT ?? -9) < S.turn).sort((a, b) => wooChance(b) - wooChance(a)); if (!L.length) return '장군님, 회유할 주인 없는 성이 없습니다.';
  const out = []; for (const c of L) { if (F(S.player).gold < wooCost(c)) break; out.push(wooCity(c).replace(/^장군님, /, '')); } return out.length ? '장군님, ' + out.join(' ') : '장군님, 금이 모자랍니다.'; }
/* ===== 1229j 항복 권유 (밤 시험: 멀리 남은 작은 나라 하나가 승산 3%로 끝까지 남아 통일이 멈춤)
   성이 둘 이하인 나라에 사신을 보내 항복을 권합니다. 우리 성이 많고 그 나라 병력이 적을수록 잘 됩니다. 받으면 성과 군사가 우리 편이 되고, 장수 절반은 우리 장수, 나머지는 재야로. 한 나라 석 달에 한 번, 금 1,000. */
function surChance(f) { const my = fCities(S.player).length, th = fCities(f), tt = th.reduce((s2, c) => s2 + c.troops, 0) + fArmies(f).reduce((s2, a) => s2 + a.troops, 0);
  return Math.max(.1, Math.min(.85, .2 + (my - th.length * 8) / 60 - tt / 120000 + (cultOf(S.player) - cultOf(f)) / 400)); }
function surSmall() { return S.order.filter(f => f !== S.player && F(f)?.alive !== false && atWar(S.player, f) && fCities(f).length && fCities(f).length <= 2 && !friendly(f)); }
function surrender(f) {
  if (!f || !surSmall().includes(f)) return '장군님, 항복 권유는 성이 둘 이하이고 우리와 싸우는 나라에만 합니다.';
  S.surT ||= {}; if ((S.surT[f] ?? -9) > S.turn - 3) return `장군님, ${F(f).n}에는 ${S.surT[f] + 3 - S.turn}달 뒤에 다시 사신을 보낼 수 있습니다.`;
  const fa = F(S.player); if (fa.gold < 1000) return '장군님, 항복 권유 사신에는 금 1,000이 듭니다.';
  fa.gold -= 1000; S.surT[f] = S.turn; const p = surChance(f), n = F(f).n;
  if (Math.random() >= p) { news(`${iga(n)} 항복 권유를 물리쳤습니다.`); autosave(); return `장군님, ${iga(n)} 아직 버팁니다. 석 달 뒤에 다시 권할 수 있습니다.`; }
  const cs = fCities(f);
  for (const a of fArmies(f)) { const c = nearestCity(f, a.q) || cs[0]; if (c) c.troops += a.troops; } S.armies = S.armies.filter(a => a.f !== f);
  for (const o of S.offs.filter(o => o.f === f && o.st === 'serve')) { if (Math.random() < .5) { o.f = S.player; o.army = null; } else { o.st = 'free'; o.f = null; o.army = null; } }
  for (const c of cs) { c.owner = S.player; c.capT = S.turn; for (let i = 0; i < N; i++) if (REG[i] === c.k) S.tOwn[i] = S.player; }
  V.dirtyT = true; F(f).alive = false; news(`🏳 ${iga(n)} 항복하여 ${cs.map(c => c.name).join('·')}이(가) 우리 땅이 되었습니다.`); milestones(); autosave(); req();
  return `장군님, ${iga(n)} 항복했습니다! ${cs.map(c => c.name).join('·')}을(를) 싸우지 않고 얻었습니다.`;
}
function milestoneEvent(k) {
  play();
  if (k === 'k' && S.sid === 's660') (S.ev.queue = S.ev.queue || []).push('ally:funan');
  if (k === 'k') evq('한반도 통일', `<p>${S.sid === 's660' ? '백제가 앞장서고 고구려가 함께하여' : iga(esc(F(S.player).n))} 한반도가 하나가 되었습니다. 이제 바다와 대륙으로 나아갈 때입니다.</p>`);
  if (k === 'c') evq('중원 평정', `<p>대륙의 모든 성에 우리의 깃발이 올랐습니다.</p>`);
  if (k === 'j') evq('바다 건너 평정', `<p>일본 열도가 모두 ${S.sid === 's660' ? '백제와 뜻을 함께하는 땅' : '우리 땅'}이 되었습니다.</p>`);
  if (k === 'all') { S.unified = S.unified || S.turn + 1; if (S.ev.go2 || S.act2) return; evq('천하통일', ending() + `<p style="margin-top:12px"><b>다음 게임을 진행하겠습니까?</b> 다음 게임 「이순신검도 — 무예를 경영하다」에서 도장을 열어 우리 무예를 천하에 보급합니다.</p>`, [{ t: '다음 게임 ▶', kw: 'ok', f: () => tearsAsk(go2nd) }, { t: '천하를 더 둘러보기', kw: 'no', f: () => tearsAsk(() => staffSay('명 받았습니다. 2차 미션은 「다음 게임 진행」이라고 하시면 엽니다.')) }]); } /* 1229q: 저절로 2막에 넘기지 않고 언제나 여쭘 */ /* 1229b 총사령관 결정: 통일 뒤에도 이어 하기 */
}
/* 끝 장면 뒤 한 번만 (1230n, 총재 12/30 12:48~12:50 「눈물이 터졌다면 이순신검도 후원」 「마음만 보태도 좋고… 그들에게 꼭 그런 거를 강요하지 않아」)
   돈 후원 단추·계좌 없음. 울음을 마이크로 살피지 않음. 답을 모으지 않음. 판마다 한 번(S.ev.tears). */
function tearsAsk(next) {
  if (!S || S.ev.tears) { try { next && next(); } catch (e) { logErr('tears', e); } return; }
  /* 1230y 시험병 고장 3: 대답을 받을 때 tears를 세움. 물음이 기다리는 동안 다시 불리면(go2nd 등) 넘어가지 않고 대답 뒤로 미룸 */
  if (V.tearsPend) { if (next) V.tearsPend.next = next; return; } V.tearsPend = { next };
  const go = () => { const nx = V.tearsPend?.next; V.tearsPend = null; S.ev.tears = S.turn; try { nx && nx(); } catch (e) { logErr('tears', e); } };
  const mark = () => { const nx = V.tearsPend?.next; V.tearsPend = null; S.ev.tears = S.turn; return nx; };
  setTimeout(() => {
    staffCard('참모가 조심스레 여쭙니다', '<p style="font-size:1.15em">장군님, 혹시… 안경이 젖으셨습니까?</p>', '장군님, 혹시 안경이 젖으셨습니까?',
      [{ t: '젖었다', kw: 'ok', f: () => { const nx = mark(); setTimeout(() => { evq('🙏 고맙습니다', `<p>함께 울어 주셔서 고맙습니다. 이 게임을 하신 분들이 정말 행복하셨으면 좋겠습니다.</p><p style="font-size:1.2em;color:#ffd56a;text-align:center"><b>눈물이 터졌다면, 이순신검도 후원</b></p><p>마음만 보태셔도 충분합니다. 우리는 우리의 길을 갑니다.</p><div class="row" style="flex-wrap:wrap;gap:6px"><a class="act" href="https://eastseasword.com/" target="_blank" rel="noopener">🏯 이순신검도 홈페이지</a><button class="act" id="tShare">📣 친구에게 알리기</button></div>`, [{ t: '고맙소, 계속', kw: 'ok', f: () => { try { nx && nx(); } catch (x) { logErr('tears', x); } } }]);
          const e = EV[EV.length - 1]; e.say = '함께 울어 주셔서 고맙습니다. 눈물이 터졌다면, 이순신검도 후원. 마음만 보태셔도 충분합니다.'; e.sayFull = 1; e.keepOpen = 1; showEventsSoon();
          setTimeout(() => { const b = $('tShare'); if (b) b.onclick = () => { const u = 'https://eastseasword.com/game/dh-7k3q/'; if (navigator.share) navigator.share({ title: '동해천하', url: u }).catch(() => {}); else { try { navigator.clipboard.writeText(u); toast('주소를 복사했습니다'); } catch (x) {} } }; }, 800); }, 300); } },
       { t: '안 젖었다', kw: 'no', f: () => staffSay('그럼 제가 한 됫박 더 울려 드리겠습니다!', { voice: 'M3', full: true }).then(go) },
       { t: '그냥 넘어가', kw: 'next', f: go }]);
    showEventsSoon(); }, 1500);
}
function ending() {
  const fr = S.order.filter(f => f !== S.player && F(f)?.alive && fCities(f).length && ['blood', 'son', 'ally'].includes(rel(S.player, f))).map(f => F(f).n);
  let h = `<p>${S.year}년 ${S.month}월, 천하가 하나가 되었습니다.</p>${fr.length ? `<p>${esc(fr.join('·'))}${iga(esc(fr[fr.length - 1])).slice(esc(fr[fr.length - 1]).length)} 정복된 땅이 아니라, 손을 잡고 함께 천하를 지킨 벗입니다.</p>` : ''}<div class="quote">이 게임은 선열들의 바람을 담아 다시 펼친 역사입니다. 그대는 스스로 판단하고, 스스로 뜻을 세워, 세상에 펼쳤습니다.<div class="sc">— 이순신검도 총재</div></div>`;
  if (S.sid === 's660') h += `<p>계백은 약속대로 집으로 돌아왔습니다. 그를 배웅했던 가족과 함께, 백제는 바다를 길 삼아 오천 년 조선의 찬란한 문화를 꽃피웠습니다.</p><p>마지막으로 선열들이 묻습니다.</p><div class="quote">「백제가 해양제국으로 일본에 계속 선한 영향을 주었다면, 일본은 지금 어떤 나라가 되었을까?」</div><p class="sc">${S.ev.waGood ? '그대가 바르게 이끈 왜는 이웃을 괴롭히지 않는 나라가 되었습니다.' : '그대의 왜는 아직 바른 길을 다 찾지 못했습니다. 다음 판에는 더 바르게 이끌어 보십시오.'} 고구려와의 의리: ${S.ev.giri}</p>`;
  try { if (typeof VIEW_ENC === 'string' && VIEW_ENC) { const txt = decodeURIComponent(escape(atob(VIEW_ENC.split('').reverse().join('')))); h += `<details style="margin-top:12px"><summary class="my" style="cursor:pointer;font-size:18px;color:#ffd56a">총사령관의 견해 — 천하통일을 이룬 이에게만 열립니다</summary><div class="hist" style="text-align:center;margin-top:8px;line-height:1.9;color:#ffe9a8">추월산의 작은 샘이 영산강이 되어 바다에 이르듯,<br>사리사욕 없이 살다 가신 어른들의 뜻이<br>이 게임을 마친 그대에게로 흐른다.<br><span class="sc">대한민국 종중학회의 어른들께 바칩니다.</span></div><div class="hist" style="white-space:pre-wrap;margin-top:8px">${esc(txt)}</div><p class="sc">— 이순신검도 총재의 첨언 (총사령관의 견해)</p></details>`; } else h += `<p class="sc" style="margin-top:12px">총사령관의 견해 — 준비 중</p>`; } catch (e) {}
  return h;
}

/* ───────── 한 달 진행 ───────── */
/* 1228v 안전장치 (총사령관 12/27 13:59 「다음 진행이 안 돼, 아무것도 안 되네」): 달 넘기기 도중 오류가 나도 멈춰 있지 않게.
   오류는 donghae_err에 남기고 소식에 한 줄, 단추는 다시 살림. 「막혔어」라고 하면 창·진행 표시를 모두 풂(unstick). */
const tmo = (p, ms) => { let id; return Promise.race([Promise.resolve(p).finally(() => clearTimeout(id)), new Promise(r => { id = setTimeout(() => { logErr('timeout', ms + 'ms'); r(); }, ms); })]); }; /* 그림·장면이 끝나지 않아도 달 넘기기가 멈추지 않게 */
function logErr(where, e) { const m = `${where}: ${e && (e.message || e)}`; console.error(e); try { const L = JSON.parse(localStorage.getItem('donghae_err') || '[]'); L.push({ t: new Date().toISOString(), ym: S ? `${S.year}.${S.month}` : '', m, st: String(e && e.stack || '').slice(0, 600), v: typeof verTag === 'function' ? verTag() : '' }); localStorage.setItem('donghae_err', JSON.stringify(L.slice(-30))); } catch (x) {} return m; }
function unstick(why) {
  V.busy = false; if ($('endt')) $('endt').disabled = false; STAFF.speaking = false; STAFF.asking = false;
  try { if ($('modal').classList.contains('on')) { if (typeof modalRes === 'function') modalRes('x'); $('modal').classList.remove('on'); document.body.classList.remove('mdim'); } } catch (e) {}
  if (why) toast(why); refresh(); draw();
}
async function endTurn() {
  if (V.busy || S.over) return;
  const t0 = S.turn, wd = setInterval(() => { if (V.busy && !$('modal').classList.contains('on') && Date.now() - (V.busyAt || 0) > 30000) { logErr('watchdog', 'busy 45s'); unstick('진행이 멈춰 있어 풀었습니다'); } }, 5000);
  V.busyAt = Date.now(); try { localStorage.setItem(KEY + '_pre', JSON.stringify(snap())); } catch (e) {} /* 넘기기 직전 판 (「이번 달 처음으로」) */
  try { await endTurn0(); }
  catch (e) { const m = logErr('endTurn', e); news(`(진행 중 오류를 건너뛰었습니다: ${m.slice(0, 80)})`); try { autosave(); } catch (x) {} }
  finally { clearInterval(wd); if (V.busy) { V.busy = false; $('endt').disabled = false; refresh(); } }
}
async function endTurn0() {
  V.busy = true; $('endt').disabled = true; hidePanel();
  const prevOwn = S.tOwn.slice(); if (typeof growthStart === 'function') growthStart();
  const before = new Map(S.armies.map(a => [a.id, a.q]));
  for (const f of S.order) if (f !== S.player) aiTurn(f);
  const order = S.armies.slice().sort(() => Math.random() - .5);
  try { scoutPlan(); } catch (e) { console.warn('scout', e); }
  for (const a of order) if (S.armies.includes(a)) moveArmy(a);
  try { scoutReport(); } catch (e) { console.warn('scout', e); }
  try { seaClash(); } catch (e) { console.warn(e); }
  economy();
  aSweep(); S.turn++; S.month++; if (S.month > 12) { S.month = 1; S.year++; }
  updateVision();
  const found = updateMeetings();
  monthlyStory();
  milestones();
  if (!fCities(S.player).length && !S.over) S.over = 'lose';
  // 이동 애니메이션
  await tmo(animate(450), 8000);
  for (const f of found) evq('새로운 세력 발견', `<p><b style="color:${F(f).c}">■</b> <b>${esc(F(f).n)}</b>(${esc(ruler(f)?.name || '')})${bat(ruler(f)?.name || '') ? '을' : '를'} 만났습니다. 이제 외교와 전쟁이 가능합니다.</p>`);
  runQueue();
  if (typeof staffTurn === 'function') staffTurn();
  if (typeof growthCheck === 'function') growthCheck();
  if (!V.fast) {
    // 한 판 짧게: 큰 싸움(성을 얻거나 잃음, 가장 큰 싸움)만 장면으로 보고, 나머지는 한 장으로 묶음
    const allRep = (() => { try { return localStorage.getItem('donghae_allrep') === '1'; } catch (e) { return false; } })();
    const keyN = S.turn < 3 ? 1 : 2; // 첫 석 달은 큰 싸움 하나만 장면으로 (1228p)
    if (allRep || reports.length <= keyN) { for (const r of reports) await tmo(showBattle(r), 40000); }
    else {
      const size = r => r.a0 + r.d0;
      const key = reports.filter(r => r.captured).slice(0, keyN);
      if (key.length < keyN) { const rest = reports.filter(r => !key.includes(r)).sort((x, y) => size(y) - size(x)); key.push(...rest.slice(0, keyN - key.length)); }
      for (const r of reports) if (key.includes(r)) await tmo(showBattle(r), 40000);
      const others = reports.filter(r => !key.includes(r));
      if (others.length && !V.fast) await tmo(battleDigest(others), 60000);
    }
  }
  reports.length = 0;
  await showEvents();
  if (S.over === 'lose') { evq('나라를 잃었습니다', '<p>마지막 성이 떨어졌습니다. 다시 일어서십시오.</p>', [{ t: '처음으로', f: () => toTitle() }]); await showEvents(); }
  V.busy = false; $('endt').disabled = false;
  if (typeof paintStart === 'function') paintStart(prevOwn);
  if (typeof councilAuto === 'function') councilAuto();
  autosave(); refresh();
}
function animate(ms) {
  return new Promise(res => {
    const t0 = performance.now();
    const step = t => { V.anim = Math.min(1, (t - t0) / ms); draw(); if (V.anim < 1) requestAnimationFrame(step); else { V.anim = 1; for (const a of S.armies) a.anim = []; res(); } };
    requestAnimationFrame(step);
  });
}

/* ───────── 소리 ───────── */
let AC = null;
function drum() { try { if (window.HDSound && AMB.key) HDSound.duck('sfx', 3); } catch (e) {} try { AC = AC || new AudioContext(); const t = AC.currentTime; for (const d of [0, .16]) { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.setValueAtTime(110, t + d); o.frequency.exponentialRampToValueAtTime(42, t + d + .25); g.gain.setValueAtTime(.5, t + d); g.gain.exponentialRampToValueAtTime(.001, t + d + .3); o.connect(g).connect(AC.destination); o.start(t + d); o.stop(t + d + .32); } } catch (e) {} }
// 큰북: 둥 · 둥 · 둥둥둥 (합성음)
function warDrum() {
  if (!V.sound) return;
  try {
    const ac = V.ac || (V.ac = new (window.AudioContext || window.webkitAudioContext)());
    const hits = [0, .45, .9, 1.12, 1.34, 1.9, 2.35, 2.8, 3.02, 3.24];
    for (const t0 of hits) {
      const t = ac.currentTime + .05 + t0, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + .35);
      g.gain.setValueAtTime(.9, t); g.gain.exponentialRampToValueAtTime(.001, t + .5);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .55);
    }
  } catch (e) {}
}
function play() { if (!V.sound) return; try { if (window.HDSound && AMB.key) HDSound.duck('sfx', 6); } catch (e) {} try { const s = $('shofar'); s.currentTime = 0; s.play().catch(() => {}); } catch (e) {} }

/* ───────── 그리기 ───────── */
const cv = $('map'), ctx = cv.getContext('2d');
let DPR = 1, TER = null, OVL = null, OVLF = null, FOG = null, KS = 1.6;
function resize() { DPR = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * DPR; cv.height = innerHeight * DPR; draw(); }
function hexPath(c, x, y, r) { c.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 180 * (60 * k - 30); const px = x + r * Math.cos(a), py = y + r * Math.sin(a); k ? c.lineTo(px, py) : c.moveTo(px, py); } c.closePath(); }
function mkCanvas() { const c = document.createElement('canvas'); c.width = Math.ceil(WW * KS); c.height = Math.ceil(WH * KS); const g = c.getContext('2d'); g.scale(KS, KS); return [c, g]; }
const TCOL = [[14, 38, 56], [24, 66, 92], [150, 166, 104], [86, 122, 76], [132, 116, 88], [184, 172, 120], [150, 136, 104]];
function renderTerrain_old() {
  const [c, g] = mkCanvas();
  const grd = g.createLinearGradient(0, 0, 0, WH); grd.addColorStop(0, '#0c2333'); grd.addColorStop(1, '#0f2c40'); g.fillStyle = grd; g.fillRect(0, 0, WW, WH);
  for (let i = 0; i < N; i++) {
    const x = cx(i), y = cy(i), t = T[i]; let [r, gg, b] = TCOL[t];
    const n = (hash(i * 3.7) - .5) * 14 + (vnoise(lonOf(i) * .7, latOf(i) * .7) - .5) * 18;
    if (t === 1) { const k = LDIST[i] === 1 ? 1.25 : LDIST[i] === 2 ? 1.1 : 1; r *= k; gg *= k; b *= k; }
    if (t >= 2 && latOf(i) > 40) { r += 6; gg += 2; b -= 4; }
    g.fillStyle = `rgb(${r + n | 0},${gg + n | 0},${b + n * .6 | 0})`;
    hexPath(g, x, y, R + .6); g.fill();
  }
  // 바다에도 희미한 육각 칸 (뱃길 칸 세기)
  g.lineWidth = .7; g.strokeStyle = 'rgba(170,210,240,.13)';
  for (let i = 0; i < N; i++) if (T[i] === 1) { hexPath(g, cx(i), cy(i), R - .3); g.stroke(); }
  // 해안선
  g.lineWidth = 1.6; g.strokeStyle = 'rgba(232,220,176,.55)'; g.beginPath();
  for (let i = 0; i < N; i++) if (T[i] >= 2) for (const j of NBS[i]) if (T[j] < 2) edge(g, i, j);
  g.stroke();
  // 강
  g.strokeStyle = '#4b8fbd'; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const pts of RIVERS) { g.lineWidth = 2.4; g.beginPath(); pts.forEach(([lo, la], k) => k ? g.lineTo(lx(lo), ly(la)) : g.moveTo(lx(lo), ly(la))); g.stroke(); }
  // 산과 숲 무늬
  for (let i = 0; i < N; i++) {
    const x = cx(i), y = cy(i);
    if (T[i] === 4) { const s = 6.5 + hash(i) * 2; g.fillStyle = '#6b5a40'; g.beginPath(); g.moveTo(x - s, y + 4); g.lineTo(x, y - s + 1); g.lineTo(x + s, y + 4); g.fill(); g.fillStyle = '#c9b48c'; g.beginPath(); g.moveTo(x, y - s + 1); g.lineTo(x + s, y + 4); g.lineTo(x + 1.5, y + 4); g.fill(); if (latOf(i) > 34) { g.fillStyle = '#efe9dc'; g.beginPath(); g.moveTo(x - 2, y - s + 4); g.lineTo(x, y - s + 1); g.lineTo(x + 2.2, y - s + 4); g.fill(); } }
    else if (T[i] === 3) { g.fillStyle = '#3e6b3e'; for (const [ox, oy] of [[-4, 2], [3, -2], [4, 4]]) { g.beginPath(); g.arc(x + ox, y + oy, 3, 0, 7); g.fill(); } g.fillStyle = '#5d8c4e'; for (const [ox, oy] of [[-4.6, 1.2], [2.4, -2.8]]) { g.beginPath(); g.arc(x + ox, y + oy, 1.4, 0, 7); g.fill(); } }
    else if (T[i] === 5 && hash(i * 9) > .6) { g.strokeStyle = 'rgba(120,110,70,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 4, y + 2); g.lineTo(x - 2, y - 2); g.moveTo(x + 1, y + 3); g.lineTo(x + 3, y - 1); g.stroke(); }
    else if (T[i] === 1 && hash(i * 5) > .82) { g.strokeStyle = 'rgba(160,200,220,.18)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 4, y); g.quadraticCurveTo(x - 1, y - 2.5, x + 2, y); g.quadraticCurveTo(x + 4, y + 2, x + 6, y); g.stroke(); }
  }
  TER = c;
}
function edge(g, i, j) {
  const x1 = cx(i), y1 = cy(i), x2 = cx(j), y2 = cy(j);
  let dx = x2 - x1, dy = y2 - y1; if (Math.abs(dx) > WW / 2) return;
  const len = Math.hypot(dx, dy), mx = (x1 + x2) / 2, my = (y1 + y2) / 2, px = -dy / len * R / 2, py = dx / len * R / 2;
  g.moveTo(mx + px, my + py); g.lineTo(mx - px, my - py);
}
function renderOverlay() {
  const [c, g] = mkCanvas();
  const [cf, gf] = mkCanvas(); // 나라 색 칠(높이에 따라 진하기 바꿈)과 경계 빛을 따로 그린다
  for (let i = 0; i < N; i++) { const o = S.tOwn[i]; if (!o || T[i] < 2) continue; gf.fillStyle = F(o).c; gf.globalAlpha = .26; hexPath(gf, cx(i), cy(i), R + .6); gf.fill(); }
  OVLF = cf;
  g.globalAlpha = 1; g.lineWidth = 2.6;
  const byF = {};
  for (let i = 0; i < N; i++) { const o = S.tOwn[i]; if (!o || T[i] < 2) continue; for (const j of NBS[i]) { if (S.tOwn[j] !== o || T[j] < 2) { (byF[o] = byF[o] || []).push([i, j]); } } }
  // 테두리가 빛나게: 넓고 옅은 빛 → 세력 색 → 가는 흰 심 (우리 나라는 더 밝게)
  for (const [o, es] of Object.entries(byF)) {
    const me = o === S.player, path = () => { g.beginPath(); for (const [i, j] of es) edge(g, i, j); };
    g.lineCap = 'round'; g.strokeStyle = F(o).c;
    g.globalAlpha = me ? .32 : .2; g.lineWidth = me ? 9 : 7; path(); g.stroke();
    g.globalAlpha = me ? .55 : .4; g.lineWidth = 5; path(); g.stroke();
    g.globalAlpha = 1; g.lineWidth = 2.6; path(); g.stroke();
    g.globalAlpha = me ? .85 : .45; g.strokeStyle = '#fff'; g.lineWidth = .9; path(); g.stroke(); g.globalAlpha = 1;
  }
  g.globalAlpha = 1; if (!GFX.old) paintRivers(g, 1.15, 1); /* 1230s 하늘·중간 높이에선 나라 색이 강을 덮어서, 경계 그림판에 강을 한 번 더 그림(미리 그려 두므로 느려지지 않음) */
  OVL = c; V.dirtyT = false; MINI.dirty = true; renderDev();
}
function renderFog_old() {
  const [c, g] = mkCanvas();
  for (let i = 0; i < N; i++) {
    if (!EXP[i]) { g.fillStyle = `rgb(${8 + hash(i) * 6 | 0},${12 + hash(i) * 6 | 0},${18 + hash(i) * 8 | 0})`; hexPath(g, cx(i), cy(i), R + .8); g.fill(); }
    else if (!V.vis[i]) { g.fillStyle = 'rgba(6,10,16,.42)'; hexPath(g, cx(i), cy(i), R + .7); g.fill(); }
  }
  // 안개 가장자리 금빛 선
  g.strokeStyle = 'rgba(231,181,74,.25)'; g.lineWidth = 1.2; g.beginPath();
  for (let i = 0; i < N; i++) if (EXP[i]) for (const j of NBS[i]) if (!EXP[j]) edge(g, i, j);
  g.stroke();
  FOG = c; V.dirtyF = false;
}
const w2s = (x, y) => [(x - V.cam.x) * V.cam.z * DPR + cv.width / 2, (y - V.cam.y) * V.cam.z * DPR + cv.height / 2];
const s2w = (sx, sy) => [(sx * DPR - cv.width / 2) / (V.cam.z * DPR) + V.cam.x, (sy * DPR - cv.height / 2) / (V.cam.z * DPR) + V.cam.y];
function armyPos(a) {
  if (V.anim < 1 && a.anim && a.anim.length > 1) { const t = V.anim * (a.anim.length - 1), k = Math.floor(t), f = t - k, i = a.anim[k], j = a.anim[Math.min(k + 1, a.anim.length - 1)]; return [cx(i) + (cx(j) - cx(i)) * f, cy(i) + (cy(j) - cy(i)) * f]; }
  return [cx(a.q), cy(a.q)];
}
let drawPending = false;
function draw() {
  if (!S || !TER) return;
  if (V.dirtyT) renderOverlay(); if (V.dirtyF) renderFog();
  const z = V.cam.z * DPR;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = GFX.old ? '#070b10' : 'rgb(40,50,64)'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.setTransform(z, 0, 0, z, cv.width / 2 - V.cam.x * z, cv.height / 2 - V.cam.y * z);
  ctx.imageSmoothingEnabled = true;
  drawTerrainLayer(); if (V.cam.z >= 4.5) drawGround(); drawSeason();
  if (V.lay[1]) { // 하늘: 누구 땅인가(진하게) · 중간: 반투명 · 땅: 색은 옅게, 경계 빛만
    const lv = zoomLevel();
    if (OVLF) { if (lv === 'ground') { ctx.globalAlpha = .3; ctx.drawImage(OVLF, 0, 0, WW, WH); ctx.globalAlpha = 1; } else for (let k = 0; k < (lv === 'sky' ? 3 : 1); k++) ctx.drawImage(OVLF, 0, 0, WW, WH); }
    ctx.drawImage(OVL, 0, 0, WW, WH); }
  // 경로
  const sa = V.sel?.army && S.armies.find(a => a.id === V.sel.army);
  if (V.lay[4]) for (const a of S.armies) if (a.f === S.player && a.path?.length && (a === sa || V.cam.z > .9)) {
    ctx.strokeStyle = a === sa ? '#ffd56a' : 'rgba(255,213,106,.45)'; ctx.lineWidth = a === sa ? 2.4 : 1.4; ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.moveTo(cx(a.q), cy(a.q)); for (const i of a.path) ctx.lineTo(cx(i), cy(i)); ctx.stroke(); ctx.setLineDash([]);
    const e = a.path[a.path.length - 1]; ctx.fillStyle = '#ffd56a'; ctx.beginPath(); ctx.arc(cx(e), cy(e), 4, 0, 7); ctx.fill();
    if (a === sa) { const mo = Math.max(1, Math.ceil(a.path.reduce((s2, j) => s2 + tcost(j), 0) / 8)), seaN = a.path.filter(j => T[j] < 2).length, mid = a.path[Math.min(2, a.path.length - 1)];
      const lb = `${a.path.length}칸 · 약 ${mo}달${seaN ? ` · 뱃길 ${seaN}칸` : ''}`; ctx.font = `700 ${Math.max(7, 11 / Math.max(.6, V.cam.z) * 1.2)}px 'Gowun Dodum',sans-serif`; ctx.textAlign = 'center';
      ctx.lineWidth = 3; ctx.strokeStyle = '#0a0f14'; ctx.strokeText(lb, cx(mid), cy(mid) - 8); ctx.fillStyle = '#ffd56a'; ctx.fillText(lb, cx(mid), cy(mid) - 8); }
  }
  // 적이 오는 길: 붉은 화살표 (보이는 적만)
  if (V.lay[4]) for (const a of S.armies) if (a.f !== S.player && atWar(a.f, S.player) && a.path?.length && (V.vis[a.q] || a.path.some(i => V.vis[i]))) {
    const pts = [a.q, ...a.path].map(i => [cx(i), cy(i)]); const lw = Math.max(1.6, 3.2 / Math.sqrt(V.cam.z));
    ctx.strokeStyle = 'rgba(255,70,50,.85)'; ctx.lineWidth = lw; ctx.setLineDash([lw * 2.4, lw * 1.6]); ctx.beginPath(); ctx.moveTo(...pts[0]); for (const q of pts.slice(1)) ctx.lineTo(...q); ctx.stroke(); ctx.setLineDash([]);
    const [ex, ey] = pts[pts.length - 1], [px2, py2] = pts[pts.length - 2]; const ang = Math.atan2(ey - py2, ex - px2), hl = lw * 3.4;
    ctx.fillStyle = 'rgba(255,70,50,.95)'; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex - hl * Math.cos(ang - .5), ey - hl * Math.sin(ang - .5)); ctx.lineTo(ex - hl * Math.cos(ang + .5), ey - hl * Math.sin(ang + .5)); ctx.fill();
  }
  drawPaint();
  ctx.drawImage(FOG, 0, 0, WW, WH);
  if (V.sel?.hex != null) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; hexPath(ctx, cx(V.sel.hex), cy(V.sel.hex), R); ctx.stroke(); }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const sc = (zoomLevel() === 'sky' ? Math.min(1, Math.max(.7, Math.sqrt(V.cam.z) * .6)) : Math.max(.8, Math.min(1.5, Math.sqrt(V.cam.z)), V.cam.z >= 4.5 ? R * V.cam.z / 26 : 0)) * DPR;
  // 성
  V.labQ = [];
  for (const c of S.cities) {
    const i = CITY_HEX[c.id]; if (!EXP[i] || !V.lay[2]) continue;
    const [x, y] = w2s(cx(i), cy(i)); if (x < -60 || y < -60 || x > cv.width + 60 || y > cv.height + 60) continue;
    drawCastle(x, y, sc, c, V.vis[i]);
    { const dj = (S.dojo || {})[c.id]; if (dj && V.vis[i]) { try { ctx.save(); ctx.globalAlpha = .92; drawPatch(ctx, x - 19 * sc, y - 14 * sc, 6 * sc, dj.s); if (dj.n >= DOJO_FULL) { ctx.strokeStyle = '#ffd56a'; ctx.lineWidth = 1.5 * sc; ctx.beginPath(); ctx.moveTo(x - 4 * sc, y - 10 * sc); ctx.lineTo(x - 4 * sc, y - 38 * sc); ctx.stroke(); geumgwan(ctx, x - 4 * sc, y - 34 * sc, 14 * sc); } /* 1229p 2차 미션: 관원 100명 = 금관 깃발 */ if (V.cam.z >= 1.4) { ctx.font = `bold ${Math.round(9 * sc)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 3; ctx.strokeText(dj.n, x - 19 * sc, y - 23 * sc); ctx.fillText(dj.n, x - 19 * sc, y - 23 * sc); } ctx.restore(); } catch (e) {} } } /* 1229c 도장 = 그 단계 패치 + 관원 수 */
    if (V.vis[i] && (S.baksa || []).some(b => (b.abroad ?? b.city) === c.id)) { try { ctx.save(); ctx.globalAlpha = .9; geumgwan(ctx, x + 19 * sc, y - 14 * sc, 15 * sc); ctx.restore(); } catch (e) {} } /* 1229b 스승의 제자가 자리 잡은 성 = 백제 왕관 같은 금꽃 */
    { const n = ccN(c); if (n && V.vis[i]) { ctx.save(); for (let k = 0; k < n; k++) { const lx = x + (k - (n - 1) / 2) * 7 * sc, ly = y + 15 * sc; ctx.globalAlpha = .55; ctx.fillStyle = '#ffcf7a'; ctx.beginPath(); ctx.arc(lx, ly, 2.2 * sc, 0, 7); ctx.fill(); ctx.globalAlpha = .18; ctx.beginPath(); ctx.arc(lx, ly, 5 * sc, 0, 7); ctx.fill(); } ctx.restore(); } } /* 1229b 문화 등불: 퍼진 문화 수만큼 작은 등불(바탕 어둡기는 그대로) */
  }
  // 부대: 군사 무리 그림. 성·다른 부대와 겹치면 옆으로 비켜 세우고 가는 줄로 제자리를 이음
  const hexR = R * V.cam.z * DPR, u = GFX.old ? Math.max(7 * DPR, Math.min(64 * DPR, hexR / 2.7)) : Math.max(6 * DPR, Math.min(48 * DPR, hexR / 3.4));
  const items = []; const castles = S.cities.filter(c => V.lay[2] && EXP[CITY_HEX[c.id]]).map(c => { const [x, y] = w2s(cx(CITY_HEX[c.id]), cy(CITY_HEX[c.id])); return { x, y: y + 6 * sc, r: 24 * sc }; });
  const shown = S.armies.filter(a => V.lay[3] && (V.vis[a.q] || a.anim?.some(i => V.vis[i])));
  // 한 칸 안의 작은 칸 7개(가운데 1 + 둘레 6): 부대 하나가 작은 칸 하나에 선다 (총사령관 1227o). 규칙·이동·저장은 큰 칸 그대로, 그림 자리만 나눔
  const subR = R * .36, subD = subR * Math.sqrt(3), SLOT = [[0, 0], ...[0, 1, 2, 3, 4, 5].map(k => [Math.cos(Math.PI / 3 * k + Math.PI / 6 * 0) * subD, Math.sin(Math.PI / 3 * k) * subD])];
  const ORDER = [4, 5, 0, 3, 2, 1]; // 성이 있으면 가운데는 성 몫, 부대는 아래 둘레부터
  const byHex = new Map(); for (const a of shown) { const k = V.anim < 1 && a.anim?.length > 1 ? 'm' + a.id : a.q; if (!byHex.has(k)) byHex.set(k, []); byHex.get(k).push(a); }
  const cityHex = new Set(S.cities.map(c => CITY_HEX[c.id])); const subS = subR * V.cam.z * DPR; V.subSlots = [];
  const uS = Math.max(3 * DPR, subS / 2.6);
  const tiny = subS < 30 * DPR; // 멀리서 보면 작은 칸 글씨가 안 읽힘 → 칸마다 나라별로 하나로 묶어 「3부대 9,000」
  for (const [k, g0] of byHex) { g0.sort((p, q) => (q.f === S.player) - (p.f === S.player) || q.troops - p.troops);
    let g = g0; if (tiny && g0.length > 1) { const m = new Map(); for (const a of g0) { if (!m.has(a.f)) m.set(a.f, []); m.get(a.f).push(a); }
      g = [...m.values()].map(L => L.length < 2 ? L[0] : Object.assign(Object.create(L[0]), { troops: L.reduce((t, x) => t + x.troops, 0), morale: Math.round(L.reduce((t, x) => t + x.morale, 0) / L.length), stack: L.length, cut: L.some(x => x.cut) })); }
    const hasC = typeof k === 'number' && cityHex.has(k), slots = typeof k !== 'number' ? [0] : hasC ? ORDER.map(i => i + 1) : g.length === 1 ? [0] : [0, ...ORDER.map(i => i + 1)];
    g.forEach((a, n) => { const si = slots[Math.min(n, slots.length - 1)]; const [wx, wy] = armyPos(a); const [ox, oy] = SLOT[si]; const [x, y] = w2s(wx + ox, wy + oy);
      const solo = !GFX.old && g.length === 1 && !hasC; let uu = solo ? uS * 1.45 : uS; let L = armyLayout(a, uu, true); const lim = subS * (solo ? 2.9 : 1.7); if (L.w > lim) { uu = uu * lim / L.w; L = armyLayout(a, uu, true); }
      if (!tiny && (typeof k === 'number' && g.length > 1 || hasC)) V.subSlots.push({ x, y, r: subS, f: a.f });
      items.push({ a, x0: x, y0: y, x, y: y + L.h * .15, r: 0, L, u: uu, fit: subS }); }); }
  for (let it = 0; it < 8; it++) {
    if (false) for (const p of items) for (const c of castles) { const dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy), m = p.r + c.r; if (d < m) { const k = (m - d) / (d || 1); p.x += (d ? dx : 1) * k; p.y += (d ? dy : .3) * k; } }
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) { const p = items[i], q = items[j]; const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy), m = p.r + q.r; if (d < m) { const k = (m - d) / (d || 1) / 2; const ux = d ? dx : 1, uy = d ? dy : 0; p.x -= ux * k; p.y -= uy * k; q.x += ux * k; q.y += uy * k; } }
  }
  for (const q of V.subSlots) { ctx.save(); ctx.globalAlpha = .9; ctx.strokeStyle = F(q.f).c; ctx.lineWidth = Math.max(1.5, 2 * DPR); hexPath(ctx, q.x, q.y, q.r * .96); ctx.stroke(); ctx.globalAlpha = .22; ctx.fillStyle = F(q.f).c; ctx.fill(); ctx.restore(); }
  items.sort((p, q) => p.y - q.y);
  for (const p of items) { if (Math.hypot(p.x - p.x0, p.y - p.y0) > 10 * DPR) { ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.2 * DPR; ctx.setLineDash([3 * DPR, 3 * DPR]); ctx.beginPath(); ctx.moveTo(p.x0, p.y0); ctx.lineTo(p.x, p.y); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = F(p.a.f).c; ctx.beginPath(); ctx.arc(p.x0, p.y0, 3 * DPR, 0, 7); ctx.fill(); }
    drawArmy(p.x, p.y, sc, p.a, sa === p.a, p.u || u, p.L, p.fit); }
  drawSieges(hexR, sc); try { drawTrade(); } catch (e) {}
  { const q = V.labQ || []; V.labQ = null; for (const fn of q) { try { ctx.save(); fn(); ctx.restore(); } catch (e) {} } } /* 1229z 성 글자는 부대·배 위에 */
  // 참모가 말하는 곳: 깜빡이는 금빛 고리
  if (V.focus && performance.now() - V.focus.t < 4500) { const [fx, fy] = w2s(cx(V.focus.hex), cy(V.focus.hex)); const ph = (performance.now() - V.focus.t) / 1000, k = .5 + .5 * Math.sin(ph * 7);
    ctx.strokeStyle = `rgba(255,213,106,${.5 + .5 * k})`; ctx.lineWidth = (3 + 3 * k) * DPR; ctx.beginPath(); ctx.arc(fx, fy, hexR * (1.5 + .25 * k), 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,90,60,.8)'; ctx.lineWidth = 2 * DPR; ctx.beginPath(); ctx.arc(fx, fy, hexR * (2.1 + .4 * k), 0, 7); ctx.stroke();
    if (V.focus.label) { ctx.font = `800 ${Math.round(15 * DPR * Math.max(1, sc / DPR))}px 'Gowun Dodum',sans-serif`; ctx.textAlign = 'center'; ctx.lineWidth = 4 * DPR; ctx.strokeStyle = '#0a0f14'; ctx.fillStyle = '#ffd56a'; ctx.strokeText(V.focus.label, fx, fy - hexR * 2.3); ctx.fillText(V.focus.label, fx, fy - hexR * 2.3); }
    req(); }
  miniDraw();
}
// 병력이 많을수록 군사가 많이 그려짐 (5천 ≈ 6명, 5만 ≈ 19명, 13만 ≈ 30명)
function armyLayout_old(a, u, small) {
  const n = small ? Math.max(3, Math.min(12, Math.round(Math.sqrt(a.troops) / 16))) : Math.max(4, Math.min(40, Math.round(Math.sqrt(a.troops) / 12)));
  const sea = T[a.q] < 2, lead = offById(a.offs[0]);
  const cav = !sea && lead && ['기마', '신속', '돌격'].includes(lead.sk);
  if (sea) { const b = Math.max(1, Math.min(8, Math.ceil(n / 4))); const cols = Math.min(4, b), rows = Math.ceil(b / cols); return { n, sea, cav, kind: 'ship', cnt: b, cols, rows, dx: u * 2.7, dy: u * 1.5, w: cols * u * 2.7, h: rows * u * 1.5 + u * 2.6 }; }
  const cols = Math.max(3, Math.min(10, Math.ceil(Math.sqrt(n * 1.8)))), rows = Math.ceil(n / cols);
  return { n, sea, cav, kind: 'foot', cnt: n, cols, rows, dx: u * 1.05, dy: u * .78, w: cols * u * 1.05, h: rows * u * .78 + u * 2.2 };
}
function drawSoldier(x, y, u, col, horse) {
  if (horse) { ctx.fillStyle = '#6b4a2b'; ctx.beginPath(); ctx.ellipse(x, y - u * .55, u * .55, u * .26, 0, 0, 7); ctx.fill(); ctx.fillRect(x + u * .38, y - u * .95, u * .18, u * .45); ctx.beginPath(); ctx.ellipse(x + u * .55, y - u * .98, u * .2, u * .1, -.4, 0, 7); ctx.fill();
    ctx.strokeStyle = '#3d2a17'; ctx.lineWidth = Math.max(1, u * .09); ctx.beginPath(); for (const lx of [-.35, -.15, .2, .38]) { ctx.moveTo(x + lx * u, y - u * .4); ctx.lineTo(x + lx * u, y); } ctx.stroke();
    ctx.fillStyle = col; ctx.fillRect(x - u * .16, y - u * 1.25, u * .34, u * .5); ctx.fillStyle = '#e6c49a'; ctx.beginPath(); ctx.arc(x, y - u * 1.4, u * .17, 0, 7); ctx.fill(); ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(x, y - u * 1.45, u * .18, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#d8c9a0'; ctx.lineWidth = Math.max(1, u * .07); ctx.beginPath(); ctx.moveTo(x + u * .2, y - u * 1.0); ctx.lineTo(x + u * .9, y - u * 1.9); ctx.stroke(); return; }
  ctx.strokeStyle = '#2a2016'; ctx.lineWidth = Math.max(1, u * .12); ctx.beginPath(); ctx.moveTo(x - u * .12, y); ctx.lineTo(x - u * .08, y - u * .42); ctx.moveTo(x + u * .12, y); ctx.lineTo(x + u * .08, y - u * .42); ctx.stroke();
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - u * .3, y - u * .4); ctx.lineTo(x + u * .3, y - u * .4); ctx.lineTo(x + u * .22, y - u * 1.08); ctx.lineTo(x - u * .22, y - u * 1.08); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e6c49a'; ctx.beginPath(); ctx.arc(x, y - u * 1.27, u * .2, 0, 7); ctx.fill(); ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(x, y - u * 1.32, u * .22, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = '#d8c9a0'; ctx.lineWidth = Math.max(1, u * .08); ctx.beginPath(); ctx.moveTo(x + u * .36, y - u * .2); ctx.lineTo(x + u * .36, y - u * 2.0); ctx.stroke();
  ctx.fillStyle = '#eee'; ctx.beginPath(); ctx.moveTo(x + u * .36, y - u * 2.25); ctx.lineTo(x + u * .27, y - u * 1.95); ctx.lineTo(x + u * .45, y - u * 1.95); ctx.fill();
}
function drawShip_old(x, y, u, col) {
  ctx.fillStyle = '#5a3c22'; ctx.beginPath(); ctx.moveTo(x - u * 1.2, y - u * .5); ctx.lineTo(x + u * 1.25, y - u * .5); ctx.lineTo(x + u * .9, y); ctx.lineTo(x - u * .9, y); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#2a2016'; ctx.lineWidth = Math.max(1, u * .1); ctx.beginPath(); ctx.moveTo(x, y - u * .5); ctx.lineTo(x, y - u * 2.3); ctx.stroke();
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x + u * .08, y - u * 2.2); ctx.quadraticCurveTo(x + u * .95, y - u * 1.5, x + u * .1, y - u * .7); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = Math.max(1, u * .06); ctx.beginPath(); ctx.moveTo(x - u * 1.3, y + u * .12); ctx.quadraticCurveTo(x, y + u * .3, x + u * 1.3, y + u * .12); ctx.stroke();
}
function drawCastle_old(x, y, s, c, vis) {
  const col = c.owner ? F(c.owner).c : '#9a9a9a';
  const cap = c.owner && capital(c.owner) === c;
  const k = s * (cap ? 1.25 : 1);
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.globalAlpha = vis ? 1 : .75;
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(0, 9, 15, 4, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#e8dcc0'; ctx.strokeStyle = '#3a3020'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.rect(-12, -1, 24, 10); ctx.fill(); ctx.stroke();
  for (let k2 = -12; k2 < 12; k2 += 6) { ctx.fillRect(k2, -4, 3.5, 3); ctx.strokeRect(k2, -4, 3.5, 3); }
  ctx.fillStyle = '#3a3020'; ctx.beginPath(); ctx.arc(0, 9, 3.6, Math.PI, 0); ctx.fill();
  // 누각 지붕
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-11, -5); ctx.quadraticCurveTo(-6, -7, -5, -12); ctx.lineTo(5, -12); ctx.quadraticCurveTo(6, -7, 11, -5); ctx.quadraticCurveTo(0, -8, -11, -5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e8dcc0'; ctx.fillRect(-4, -11, 8, 5); ctx.strokeRect(-4, -11, 8, 5);
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-8, -11); ctx.quadraticCurveTo(0, -18, 8, -11); ctx.quadraticCurveTo(0, -14, -8, -11); ctx.fill(); ctx.stroke();
  // 성벽 상태: 금 감(350 아래) → 무너짐(200 아래)
  if (c.def < 350) { ctx.strokeStyle = '#2a1f14'; ctx.lineWidth = .9; ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(-6, 4); ctx.lineTo(-8, 8); ctx.moveTo(7, -1); ctx.lineTo(5, 3); ctx.lineTo(8, 6); ctx.stroke(); }
  if (c.def < 200) { ctx.fillStyle = '#5a4a36'; ctx.beginPath(); ctx.moveTo(4, -4); ctx.lineTo(12, -4); ctx.lineTo(12, 3); ctx.lineTo(9, 1); ctx.lineTo(6, 2); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#8a7a60'; for (const [rx, ry] of [[13, 7], [15, 8.5], [11, 9]]) { ctx.beginPath(); ctx.arc(rx, ry, 1.3, 0, 7); ctx.fill(); } }
  if (cap) { ctx.fillStyle = '#ffd56a'; ctx.beginPath(); for (let k2 = 0; k2 < 10; k2++) { const r = k2 % 2 ? 2 : 4.6, a = -Math.PI / 2 + k2 * Math.PI / 5; ctx.lineTo(r * Math.cos(a), -21 + r * Math.sin(a)); } ctx.fill(); }
  ctx.globalAlpha = 1; ctx.restore();
  const sky = zoomLevel() === 'sky';
  if ((!sky && (V.cam.z >= 1.8 || cap)) || c.owner === S.player) { // 하늘에서는 우리 성 이름만 (겹침 방지)
    ctx.font = `700 ${Math.min(26 * DPR, 12 * s)}px 'Gowun Dodum',sans-serif`; ctx.textAlign = 'center'; ctx.lineWidth = 3 * s; ctx.strokeStyle = '#0a0f14'; ctx.fillStyle = '#fff';
    ctx.strokeText(c.name, x, y + 24 * s); ctx.fillText(c.name, x, y + 24 * s);
    if (vis && V.cam.z >= 1.8 && !sky) { ctx.font = `${Math.min(22 * DPR, 10.5 * s)}px 'Gowun Dodum',sans-serif`; ctx.fillStyle = '#ffd56a'; { const tt = (!c.owner ? '주인 없음 · ' : '') + fmt(c.troops) + (c.owner === S.player ? ` · 장수 ${offsIn(c.id)}` : ''); ctx.strokeText(tt, x, y + 36 * s); ctx.fillText(tt, x, y + 36 * s); } }
  }
}
function drawArmy(x, y, s, a, sel, u, L, fit) {
  const col = F(a.f).c, lead = offById(a.offs[0]), mine = a.f === S.player, ch = a.stack ? String(a.stack) : lead ? lead.name[0] : a.bujang ? '부' : '?';
  L = L || armyLayout(a, u);
  ctx.save(); ctx.translate(x, y);
  // 땅 그림자와 진영 테두리(나라 색) — 멀리서도 무리가 한 덩어리로 보이게
  const gw = L.w / 2 + u * .6, gh = L.rows * L.dy / 2 + u * .5;
  ctx.fillStyle = 'rgba(0,0,0,.38)'; ctx.beginPath(); ctx.ellipse(0, 0, gw, gh, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = sel ? '#ffd56a' : col; ctx.lineWidth = (sel ? 3 : 2) * DPR; ctx.globalAlpha = .9; ctx.beginPath(); ctx.ellipse(0, 0, gw, gh, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
  // 군사들 (뒷줄부터)
  const x0 = -L.w / 2 + L.dx / 2, y0 = -(L.rows - 1) * L.dy / 2;
  for (let r = 0, k = 0; r < L.rows; r++) { const inRow = Math.min(L.cols, L.cnt - r * L.cols); const off = (L.cols - inRow) * L.dx / 2 + (r % 2 ? L.dx * .25 : 0);
    for (let c2 = 0; c2 < inRow; c2++, k++) { const sx = x0 + off + c2 * L.dx, sy = y0 + r * L.dy + u * .4;
      if (L.kind === 'ship') drawShip(sx, sy + marchBob(a, k, u, 1), u, col); else (GFX.old ? (GFX.old ? (GFX.old ? drawSoldier(sx, sy, u, col, L.cav && (r === L.rows - 1 || k % 3 === 0)) : drawUnit(unitKind(a, L, r, k, c2, inRow), sx, sy + marchBob(a, k, u, 0), u, col)) : drawUnit(unitKind(a, L, r, k, c2, inRow), sx, sy, u, col)) : drawUnit(unitKind(a, L, r, k, c2, inRow), sx, sy, u, col)); } }
  // 장수 깃발(나라 색, 장수 첫 글자)
  const fk = fit ? .62 : 1, px = L.w / 2 + u * .2, top = y0 - u * 3.2 * (fit ? .8 : 1), fw = u * 1.7 * fk, fh = u * 2.3 * fk;
  ctx.strokeStyle = '#2a2016'; ctx.lineWidth = Math.max(1.5, u * .14); ctx.beginPath(); ctx.moveTo(px, y0 + u * .5); ctx.lineTo(px, top - u * .3); ctx.stroke();
  ctx.fillStyle = col; ctx.strokeStyle = mine ? '#ffd56a' : '#fff'; ctx.lineWidth = Math.max(1, u * .14);
  ctx.beginPath(); ctx.moveTo(px, top); ctx.lineTo(px + fw, top + u * .2); ctx.lineTo(px + fw, top + fh); ctx.lineTo(px, top + fh - u * .2); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = `800 ${Math.round(u * 1.45 * fk)}px 'Nanum Myeongjo',serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(2, u * .25); ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.strokeText(ch, px + fw / 2, top + fh / 2 + u * .05); ctx.fillText(ch, px + fw / 2, top + fh / 2 + u * .05);
  ctx.textBaseline = 'alphabetic';
  // 병력 숫자(작은 보조) + 사기 막대
  const fs = fit ? Math.max(9 * DPR, Math.min(20 * DPR, fit * .3)) : Math.max(10 * DPR, Math.min(V.cam.z >= 4.5 ? 22 * DPR : 14 * DPR, u * (V.cam.z >= 4.5 ? .55 : 1.15))); ctx.font = `700 ${fs}px 'Gowun Dodum',sans-serif`; const tx = a.scout && !a.stack ? `🔭 ${a.auto ? '자동 ' : ''}수색 ${fmtS(a.troops)}` : a.stack ? `${a.stack}부대 ${fmtS(a.troops)}` : fit ? (fit > 60 * DPR ? `${lead?.name || (a.bujang ? '부장' : F(a.f).n)} ${fmtS(a.troops)}` : fmtS(a.troops)) : V.cam.z >= 4.5 ? `${a.offs.map(id => offById(id)?.name).filter(Boolean).slice(0, 3).join('·')} ${fmtS(a.troops)} · 사기 ${a.morale}` : fmtS(a.troops), w = ctx.measureText(tx).width + fs * .8, ty = gh + fs * .2;
  ctx.fillStyle = 'rgba(10,15,20,.8)'; ctx.fillRect(-w / 2, ty, w, fs * 1.25); ctx.fillStyle = mine ? '#ffd56a' : '#fff'; ctx.fillText(tx, 0, ty + fs * .98);
  ctx.fillStyle = a.morale > 60 ? '#6fd36f' : a.morale > 35 ? '#e0b020' : '#e05a4a'; ctx.fillRect(-w / 2, ty + fs * 1.25, w * a.morale / 100, Math.max(2, fs * .15));
  { const us = UT[utA(a)]?.s; if (us) { ctx.font = `700 ${fs * .8}px 'Gowun Dodum',sans-serif`; const uw = ctx.measureText(us).width + fs * .5; ctx.fillStyle = 'rgba(10,15,20,.75)'; ctx.fillRect(-uw / 2, ty - fs * 1.05, uw, fs * .95); ctx.fillStyle = '#9fd0ff'; ctx.fillText(us, 0, ty - fs * .3); ctx.font = `700 ${fs}px 'Gowun Dodum',sans-serif`; } } // 병종 글자
  if (a.cut) { ctx.fillStyle = '#ff6a5a'; ctx.fillText('보급 끊김', 0, ty + fs * 2.5); }
  if (confOn(a)) { ctx.save(); ctx.translate(0, -gh - u * .9); ctx.rotate(performance.now() / 300); ctx.font = `900 ${Math.max(14 * DPR, u * .9)}px sans-serif`; ctx.fillStyle = '#ffe36a'; ctx.fillText('✺', 0, 0); ctx.restore(); ctx.fillStyle = '#ffe36a'; ctx.font = `700 ${Math.max(10 * DPR, u * .45)}px sans-serif`; ctx.fillText('혼란', 0, -gh - u * 1.7); } // 혼란: 도는 표시
  ctx.restore();
}
function req() { if (!drawPending) { drawPending = true; requestAnimationFrame(() => { drawPending = false; draw(); }); } }

/* ───────── 입력 ───────── */
const ptrs = new Map(); let pinch = null, tapStart = null;
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); if (ptrs.size === 1) tapStart = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false }; if (ptrs.size === 2) { const [p, q] = [...ptrs.values()]; pinch = { d: Math.hypot(p[0] - q[0], p[1] - q[1]), z: V.cam.z }; tapStart = null; } });
cv.addEventListener('pointermove', e => {
  if (!ptrs.has(e.pointerId)) return;
  const prev = ptrs.get(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptrs.size === 2 && pinch) { const [p, q] = [...ptrs.values()]; const d = Math.hypot(p[0] - q[0], p[1] - q[1]); zoomAt((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, pinch.z * d / pinch.d); return; }
  if (ptrs.size === 1) { const dx = e.clientX - prev[0], dy = e.clientY - prev[1]; if (tapStart && Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y) > 9) tapStart.moved = true; if (!tapStart || tapStart.moved) { V.cam.x -= dx / V.cam.z; V.cam.y -= dy / V.cam.z; clampCam(); req(); } }
});
const up = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (tapStart && !tapStart.moved && e.type === 'pointerup' && performance.now() - tapStart.t < 600 && (!$('modal').classList.contains('on') || (innerWidth >= 1100 && (LAY.mode === 'holo' || LAY.mode === 'side')))) onTap(e.clientX, e.clientY); /* 창이 옆에 떠 있어도 지도는 눌림 (녹화 1227) */ if (!ptrs.size) tapStart = null; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.clientX, e.clientY, V.cam.z * (e.deltaY < 0 ? 1.15 : 1 / 1.15)); }, { passive: false });
function zoomAt(sx, sy, z) { z = Math.max(.35, Math.min(14, z)); const [wx, wy] = s2w(sx, sy); V.cam.z = z; const [nx, ny] = s2w(sx, sy); V.cam.x += wx - nx; V.cam.y += wy - ny; clampCam(); req(); lvUI(); }
function clampCam() { V.cam.x = Math.max(0, Math.min(WW, V.cam.x)); V.cam.y = Math.max(0, Math.min(WH, V.cam.y)); }
function centerOn(i, z) { const box = innerWidth >= 1100 && (LAY.mode === 'holo' || LAY.mode === 'side') ? Math.min(LAY.w, innerWidth * .6) + 100 : 0; const mini = typeof miniOpen === 'function' && miniOpen() && innerWidth >= 1100 ? ($('mini')?.clientWidth || 300) + 24 : 0; V.cam.x = cx(i) + (box / 2 - mini / 2) / V.cam.z; V.cam.y = cy(i) + (innerHeight * .12) / V.cam.z; if (z) V.cam.z = z; clampCam(); req(); }
/* 1229e 우클릭 명령 창 (총재 12/27 22:03 「성을 클릭한 후 우클릭하면 그 성에 다양한 옵션 명령」, 「타일 하나에 여러 장수가 있을 경우도 우클릭해서 특정 장수를 골라 명령」)
   지도에서 오른쪽 단추 → 그 칸의 성·부대·장수마다 명령. 「…로」 명령은 다음에 지도에서 누르는 곳이 목표(V.pick, Esc 취소). */
function ctxClose() { const m = $('ctxm'); if (m) m.remove(); }
function ctxPick(msg, cb) { V.pick = { cb, msg, t: Date.now() }; toast(msg + ' — 성 이름을 말씀하시거나 지도에서 누르십시오 (Esc 취소)'); try { staffSay(`${msg}을 말씀하십시오. 성 이름을 부르시면 됩니다.`); } catch (e) {} }
function ctxMenu(sx, sy) {
  if (!S || V.busy) return; ctxClose();
  const [wx, wy] = s2w(sx, sy); const i = hexAtXY(wx, wy); if (i < 0 || !EXP[i]) return;
  const c = cityAt(i), mine = c && c.owner === S.player;
  const arms = S.armies.filter(a => a.q === i && V.vis[i]);
  const offs = mine ? S.offs.filter(o => o.st === 'serve' && o.f === S.player && o.city === c.id && o.army == null && !(o.road > S.turn)) : [];
  const it = []; /* [제목, 함수] 또는 ['—', 머리글] */
  const sayR = r => { if (r) staffSay(r); refresh(); draw(); };
  if (c) {
    it.push(['—', `🏯 ${c.name} · ${c.owner ? F(c.owner).n : '주인 없음'} · 병력 ${fmt(c.troops)}`]);
    if (mine) {
      it.push(['⚔ 이 성 병력으로 출진 → 목표 고르기', () => ctxPick(`${c.name} 병력이 칠 성`, (j, t) => t && t.owner !== S.player ? sayR(directAttack(c, t)) : toast('적이나 주인 없는 성을 누르십시오'))]);
      it.push(['🛡 다른 성으로 병력 보내기', () => ctxPick(`${c.name}에서 병력을 보낼 우리 성`, (j, t) => t && t.owner === S.player && t !== c ? sayR(doTransfer(c, t, '')) : toast('우리 성을 누르십시오'))]);
      it.push(['🎯 남은 성 공략 안내', () => campaignGuide()]);
      it.push(['🔍 이 성 형편', () => staffSay(landReport(c), { full: true })]);
      if (!(S.temple || {})[c.id]) it.push(['🏯 절 짓기', () => templeAsk(c)]);
      if (S.act2 && !(S.dojo || {})[c.id]) it.push([`🥋 도장 열기${dojoWhyNot(c).length ? ' (아직: ' + dojoWhyNot(c)[0] + ')' : ''}`, () => staffSay(dojoOpen(c))]);
      if (offs.length) it.push(['—', `👤 이 성의 장수 ${offs.length}명 — 한 사람을 골라 명령`]);
      for (const o of offs.slice(0, 12)) it.push([`${o.name} (통${o.lead}·무${o.war}·지${o.int}·정${o.pol}${o.done ? ' · 이번 달 일함' : ''})`, () => ctxOff(sx, sy, c, o)]);
    } else {
      const pl = (() => { try { return campaignPlan().find(x => x.t === c); } catch (e) { return null; } })();
      if (pl && !pl.why) it.push([`⚔ 치기 — ${pl.c.name} 병력 ${fmt(pl.spare)}, 함락 승산 ${pl.ch}%`, () => sayR(directAttack(pl.c, c))]);
      else if (pl && pl.why) it.push(['—', pl.why]);
      it.push(['⚔ 우리 성을 골라 치기', () => ctxPick(`${c.name}을(를) 칠 우리 성`, (j, s) => s && s.owner === S.player ? sayR(directAttack(s, c)) : toast('우리 성을 누르십시오'))]);
      it.push(['🔍 누구 땅이야', () => staffSay(landReport(c), { full: true })]);
      if (!c.owner) it.push([`🤝 싸우지 않고 회유 — ${Math.round(wooChance(c) * 100)}% · 금 ${fmt(wooCost(c))}`, () => staffSay(wooCity(c))]);
      if (c.owner) { it.push(['🕵 첩자 보내기 (금 200)', () => sayR(sendSpy(c, false))]); it.push(['🙏 스님 보내기 (금 100)', () => sayR(sendSpy(c, true))]); }
    }
  }
  if (arms.length) {
    it.push(['—', `🚩 이 칸의 부대 ${arms.length}`]);
    for (const a of arms) {
      const nm = `${a.label || (a.offs.length ? offById(a.offs[0]).name + ' 부대' : '부장')} ${fmt(a.troops)}`;
      if (a.f !== S.player) { it.push(['—', `${F(a.f).n} · ${nm}`]); continue; }
      it.push([`▶ ${nm} — 갈 곳 고르기`, () => { V.sel = { army: a.id, hex: a.q }; ctxPick(`${nm}이 갈 곳`, (j) => setDest(a, j)); }]);
      it.push([`   ${nm} — 멈추기`, () => { a.path = []; a.dest = null; toast(`${nm} 멈춤`); req(); }]);
      it.push([`   ${nm} — ${a.scout ? '본대로 되돌리기' : '🔭 수색대로 바꾸기'}`, () => { toast(scoutToggle(a)); req(); }]);
      if (a.scout) it.push([`   ${nm} — 자동 탐색 ${a.auto ? '끄기' : '켜기'}`, () => { toast(scoutAuto(a)); req(); }]);
      const home = nearestCity(S.player, a.q); if (home) it.push([`   ${nm} — ${home.name}(으)로 들이기`, () => setDest(a, CITY_HEX[home.id])]);
    }
  }
  if (!it.length) return;
  ctxShow(sx, sy, it);
}
function ctxOff(sx, sy, c, o) {
  const sayR = r => { if (r) staffSay(r); refresh(); draw(); };
  const busy = o.done ? ' (이번 달 이미 일함)' : '';
  ctxShow(sx, sy, [['—', `👤 ${o.name} — ${c.name}`],
    [`⚔ ${o.name} 장군이 이끌고 출진 → 목표 고르기`, () => ctxPick(`${o.name} 장군이 칠 성`, (j, t) => t && t.owner !== S.player ? sayR(directAttack(c, t, o)) : toast('적이나 주인 없는 성을 누르십시오'))],
    [`🚶 ${o.name} 장군을 다른 성으로 보내기`, () => ctxPick(`${o.name} 장군이 갈 우리 성`, (j, t) => { if (!t || t.owner !== S.player || t === c) return toast('다른 우리 성을 누르십시오'); undoMark('장수 이동'); const mo = travelMo(c, t); o.city = t.id; o.road = S.turn + mo; o.done = 1; sayR(`명 받았습니다. ${o.name} 장군이 ${ro(t.name)} 갑니다(약 ${mo}달).`); })],
    [`👥 징병${busy}`, () => sayR(o.done ? `${o.name} 장군은 이번 달 이미 일했습니다.` : doRecruit(c, o))],
    [`🌾 개간${busy}`, () => sayR(o.done ? `${o.name} 장군은 이번 달 이미 일했습니다.` : doDevelop(c, o, 'agri'))],
    [`🏪 시장${busy}`, () => sayR(o.done ? `${o.name} 장군은 이번 달 이미 일했습니다.` : doDevelop(c, o, 'com'))],
    ['📜 약력', () => { if (typeof HC_ !== 'undefined' && HC_[o.name]) bioCard(o.name, 1); else staffSay(`${o.name}. ${o.rec || '자세한 기록은 아직 없습니다.'}`); }]]);
}
function ctxShow(sx, sy, it) {
  ctxClose(); const m = document.createElement('div'); m.id = 'ctxm';
  m.style.cssText = `position:fixed;z-index:60;left:${Math.min(sx, innerWidth - 330)}px;top:${Math.min(sy, innerHeight - 40)}px;min-width:260px;max-width:340px;max-height:${innerHeight - 20}px;overflow:auto;background:rgba(14,22,36,.9);backdrop-filter:blur(6px);border:1px solid rgba(255,213,106,.45);border-radius:10px;padding:6px;font-size:15px;color:#eef;box-shadow:0 6px 24px #0008`;
  m.innerHTML = it.map((x, k) => x[0] === '—' ? `<div style="padding:6px 8px 3px;color:#ffd56a;font-size:13px">${esc(x[1])}</div>` : `<button data-k="${k}" style="display:block;width:100%;text-align:left;background:none;border:0;color:inherit;padding:6px 10px;border-radius:6px;cursor:pointer;font:inherit">${esc(x[0])}</button>`).join('');
  m.addEventListener('mouseover', e => { const b = e.target.closest('button'); m.querySelectorAll('button').forEach(x => x.style.background = x === b ? 'rgba(255,213,106,.18)' : 'none'); });
  m.addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (!b) return; const f = it[+b.dataset.k][1]; ctxClose(); try { f(); } catch (er) { logErr('ctx', er); toast('명령을 하지 못했습니다'); } showEventsSoon(); });
  /* 1229f 우클릭 창 맨 위 찾기 칸: 이 창의 명령 + 모든 명령 */
  m.insertAdjacentHTML('afterbegin', `<input class="ctxQ" placeholder="🔎 명령 찾기 (이 성·장수 + 모든 명령)" style="width:100%;box-sizing:border-box;padding:6px 8px;border-radius:7px;border:1px solid #ffd56a66;background:#0b1320;color:#fff;font:inherit;margin-bottom:4px">`);
  m.insertAdjacentHTML('beforeend', '<div class="ctxMore"></div>');
  const q = m.querySelector('.ctxQ'), more = m.querySelector('.ctxMore'), all = CMDS();
  q.addEventListener('input', () => { const v = q.value.trim(); m.querySelectorAll('button[data-k]').forEach(b => { b.style.display = !v || cmdHit({ n: b.textContent, k: '', g: '' }, v) ? '' : 'none'; }); const hits = v ? all.filter(c => cmdHit(c, v)).slice(0, 8) : []; more.innerHTML = hits.length ? '<div style="padding:5px 8px 2px;color:#ffd56a;font-size:12px">모든 명령</div>' + hits.map(c => `<button class="ci" data-c="${all.indexOf(c)}">${esc(c.n)}</button>`).join('') : ''; });
  q.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') ctxClose(); if (e.key === 'Enter') { const b = [...m.querySelectorAll('button')].find(x => x.style.display !== 'none'); if (b) b.click(); } });
  more.addEventListener('click', e => { const b = e.target.closest('button[data-c]'); if (b) { e.stopPropagation(); cmdRun(all[+b.dataset.c]); } });
  document.body.appendChild(m); if (matchMedia('(pointer:fine)').matches) setTimeout(() => q.focus(), 10);
  const r = m.getBoundingClientRect(); if (r.bottom > innerHeight) m.style.top = Math.max(6, innerHeight - r.height - 6) + 'px';
}
(() => { try {
  const cv0 = $('map');
  document.addEventListener('contextmenu', e => { if (e.target !== cv0 && e.target.tagName !== 'CANVAS') return; e.preventDefault(); ctxMenu(e.clientX, e.clientY); });
  document.addEventListener('pointerdown', e => { if (!e.target.closest || !e.target.closest('#ctxm')) ctxClose(); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { ctxClose(); if (V.pick) { V.pick = null; toast('고르기를 그만두었습니다'); } } });
} catch (e) {} })();
/* 1229f 명령 막대 (총재 12/27 22:09 「모든 다양한 명령을 내릴 수 있는 커맨더를 만들어 화면 가장자리에 붙여 줘, 직관적으로 빨리 찾아 바로 클릭」)
   화면 위 가운데: 갈래 단추(군사·내정·인사·외교·문화·판) + 🔎 찾기(아무 글자나 치면 모든 명령에서 찾음, 단축키 / 또는 Ctrl+K).
   우클릭 창 맨 위에도 같은 찾기 칸 — 그 성·장수 명령 + 모든 명령. 「…고르기」 명령은 다음에 지도에서 누르는 곳이 목표. */
function menuAct(m) { $('bMenu').click(); setTimeout(() => { const b = document.querySelector(`#mbox [data-m="${m}"]`); if (b) b.click(); }, 40); }
const hear = t => { STAFF.speaking = false; STAFF.saidAt = 0; heardFinal(t); };
const sayR2 = r => { if (r) staffSay(r); refresh(); draw(); };
function CMDS() {
  const L = [
    ['군사', '🎯 남은 성 공략 안내', () => campaignGuide(), '공략 남은성 통일'],
    ['군사', '⚔ 우리 성 골라 출진 → 목표 고르기', () => ctxPick('출진할 우리 성', (j, s) => { if (!s || s.owner !== S.player) return toast('우리 성을 누르십시오'); ctxPick(`${s.name} 병력이 칠 성`, (k, t) => t && t.owner !== S.player ? sayR2(directAttack(s, t)) : toast('적이나 주인 없는 성을 누르십시오')); }), '공격 출진 치기'],
    ['군사', '🛡 모든 성에서 한 곳으로 증원 → 성 고르기', () => ctxPick('병력을 모을 우리 성', (j, t) => t && t.owner === S.player ? sayR2(doTransferAll(t)) : toast('우리 성을 누르십시오')), '증원 모으기'],
    ['군사', '🚩 부대 목록 부르기', () => hear('부대 불러'), '부대 호출'],
    ['외교', '🤝 주인 없는 성 모두 회유', () => sayR2(wooAll()), '회유 설득 달래 주인없는 무주'],
    ['문화', '🥋 도장 준비 참모에게 맡기기', () => { S.dojoAuto = S.dojoAuto ? 0 : 1; autosave(); sayR2(S.dojoAuto ? '장군님, 도장 준비는 제가 맡겠습니다.' : '장군님, 도장 준비 맡김을 껐습니다.'); }, '도장 맡겨 관원 2막'],
    ['내정', '🚢 무역 창 (뱃길·땅길 열기)', () => tradeUI(), '무역 교역 뱃길 상단 장사'],
    ['내정', '🧭 무역 참모에게 맡기기', () => sayR2(tradeVoice('무역맡겨')), '무역 맡겨 위임'],
    ['군사', '🔭 부대를 수색대로 바꾸기 → 부대 고르기', () => ctxPick('수색대로 바꿀 우리 부대', (j) => { const a = S.armies.find(x => x.q === j && x.f === S.player); a ? sayR2(scoutToggle(a)) : toast('우리 부대가 있는 칸을 누르십시오'); }), '수색대 순찰대 정찰 탐색'],
    ['군사', '🔭 수색대 자동 탐색 켜기/끄기 → 부대 고르기', () => ctxPick('자동 탐색할 우리 부대', (j) => { const a = S.armies.find(x => x.q === j && x.f === S.player); a ? sayR2(scoutAuto(a)) : toast('우리 부대가 있는 칸을 누르십시오'); }), '자동 탐색 오토 수색 순찰'],
    ['군사', '🏠 들판의 부대 모두 성으로 들이기', () => { let n = 0; for (const a of fArmies(S.player)) { if (a.dest != null || cityAt(a.q)) continue; const h = nearestCity(S.player, a.q); if (h) { setDest(a, CITY_HEX[h.id]); n++; } } staffSay(n ? `들판의 부대 ${n}개를 가까운 성으로 들입니다.` : '들판에 쉬는 부대가 없습니다.'); }, '귀환 철수'],
    ['군사', '🗺 장군 많은 성 어디야', () => hear('장군 많은 성 어디야'), '장수 많은'],
    ['군사', '📋 작전 상황', () => hear('작전 상황'), '작전'],
    ['내정', '🏛 내정 회의 (성마다)', () => staffCouncil(false), '회의 내정'],
    ['내정', '📑 내정 한꺼번에 보기', () => councilAll(), '내정 한꺼번에'],
    ['내정', '🌾 민심 어때', () => hear('민심 어때'), '민심'],
    ['내정', '🔍 성 골라 형편 보기', () => ctxPick('살펴볼 성', (j, c) => c ? staffSay(landReport(c), { full: true }) : toast('성을 누르십시오')), '누구땅 형편 정보'],
    ['인사', '⚔ 장수 목록', () => $('bOff').click(), '장수'],
    ['인사', '📜 인물 도감', () => dogamUI(), '도감 약력'],
    ['인사', '👤 성 골라 장수 한 명에게 명령', () => ctxPick('장수가 있는 우리 성', (j, c) => { if (!c || c.owner !== S.player) return toast('우리 성을 누르십시오'); const [x, y] = scrOf(j); ctxMenu(x, y); }), '장수 명령'],
    ['외교', '🏛 외교 회의 (참모가 한 수 권함)', () => DIP.council(), '외교회의 사신 동맹 휴전 선물'],
    ['외교', '⚑ 외교 창', () => $('bDip').click(), '외교 사신 동맹'],
    ['외교', '🕵 첩자 보내기 → 성 고르기 (금 200)', () => ctxPick('첩자를 보낼 성', (j, c) => c && c.owner && c.owner !== S.player ? sayR2(sendSpy(c, false)) : toast('다른 나라 성을 누르십시오')), '첩자 세작'],
    ['외교', '🙏 스님 보내기 → 성 고르기 (금 100)', () => ctxPick('스님을 보낼 성', (j, c) => c && c.owner && c.owner !== S.player ? sayR2(sendSpy(c, true)) : toast('다른 나라 성을 누르십시오')), '스님 승려'],
    ['외교', '🤝 홍익인간 어떻게 돼', () => hear('홍익인간 어떻게 돼'), '홍익 문화승리'],
    ['문화', '🏛 백가제해 K 콘텐츠 회의', () => cultureCouncil(), '문화회의 문화시설 백가제해회의 케이콘텐츠 컨텐츠 스승 절'],
    ['문화', '🎓 백가제해 스승들', () => baksaUI(), '박사 스승 문화센터'],
    ['문화', '🏯 절 짓기 → 성 고르기 (금 500)', () => ctxPick('절을 지을 우리 성', (j, c) => c && c.owner === S.player ? templeAsk(c) : toast('우리 성을 누르십시오')), '절 사찰'],
    ['문화', '📖 이야기 다시 보기', () => gwanReplay(), '관창 이야기'],
    ['판', '▶ 한 달 진행', () => $('endt').click(), '다음달 진행 넘기기'],
    ['판', '💾 저장하기', () => menuAct('save'), '저장'],
    ['판', '📤 저장 파일 내보내기', () => exportSave(), '내보내기 파일'],
    ['판', '📂 저장 파일·예전 판 불러오기', () => loadPicker(), '불러오기'],
    ['판', '📰 소식 보기', () => menuAct('news'), '소식 뉴스'],
    ['판', '⚙ 화면 배치', () => layoutMenu(), '화면 배치 홀로그램'],
    ['판', '🔊 소리 켜기·끄기', () => menuAct('sound'), '소리'],
    ['판', '❓ 도움말', () => help(), '도움말 방법'],
    ['판', '🩹 막혔어 (진행 풀기)', () => { unstick(); staffSay('장군님, 막힌 것을 풀었습니다.'); }, '막힘 멈춤']];
  if (S && S.act2) { L.push(['문화', '🥋 도장 보기', () => dojoUI(), '도장 관원 수련']); L.push(['문화', '🥋 도장 열기 → 성 고르기', () => ctxPick('도장을 열 우리 성', (j, c) => c && c.owner === S.player ? staffSay(dojoOpen(c)) : toast('우리 성을 누르십시오')), '도장 개관']); }
  return L.map(([g, n, f, k]) => ({ g, n, f, k }));
}
function scrOf(i) { const r = cv.getBoundingClientRect(), [x, y] = w2s(cx(i), cy(i)); return [r.left + x / DPR, r.top + y / DPR]; }
const cmdHit = (c, q) => { q = nrm(q); return !q || nrm(c.n + c.k + c.g).includes(q) || q.split('').every(ch => nrm(c.n + c.k).includes(ch)) && q.length >= 2; };
function cmdRun(c) { cmdClose(); ctxClose(); if (!S) return; try { c.f(); } catch (e) { logErr('cmd', e); toast('명령을 하지 못했습니다'); } showEventsSoon(); }
function cmdClose() { const d = $('cmdDrop'); if (d) d.remove(); document.querySelectorAll('#cmdBar .cg').forEach(b => b.classList.remove('on')); }
function cmdOpen(g, q) {
  cmdClose(); if (!S) return; const bar = $('cmdBar'); const all = CMDS();
  const d = document.createElement('div'); d.id = 'cmdDrop';
  const r = bar.getBoundingClientRect(); d.style.cssText = `position:fixed;z-index:61;top:${r.bottom + 4}px;left:${Math.max(6, Math.min(innerWidth - 400, r.left + r.width / 2 - 200))}px;width:400px;max-height:${Math.round(innerHeight * .62)}px;overflow:auto;background:rgba(14,22,36,.92);backdrop-filter:blur(6px);border:1px solid rgba(255,213,106,.45);border-radius:10px;padding:6px;color:#eef;font-size:15px;box-shadow:0 6px 24px #0008`;
  d.innerHTML = `<input id="cmdQ" placeholder="🔎 명령 찾기 — 예: 공략, 첩자, 도장, 저장" value="${esc(q || '')}" style="width:100%;box-sizing:border-box;padding:7px 9px;border-radius:7px;border:1px solid #ffd56a66;background:#0b1320;color:#fff;font:inherit;margin-bottom:4px"><div id="cmdList"></div>`;
  document.body.appendChild(d);
  const list = d.querySelector('#cmdList'), inp = d.querySelector('#cmdQ');
  const paint = () => { const qq = inp.value.trim(); const hits = all.filter(c => (qq ? true : !g || c.g === g) && cmdHit(c, qq)); let lastG = '';
    list.innerHTML = hits.map((c, k) => `${c.g !== lastG ? `<div style="padding:5px 8px 2px;color:#ffd56a;font-size:12px">${esc(lastG = c.g)}</div>` : ''}<button data-k="${all.indexOf(c)}" class="ci${k === 0 ? ' hi' : ''}">${esc(c.n)}</button>`).join('') || '<div class="sc" style="padding:8px">찾는 명령이 없습니다. 말로 해 보십시오.</div>'; };
  paint(); inp.addEventListener('input', paint);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { const b = list.querySelector('button'); if (b) cmdRun(all[+b.dataset.k]); } if (e.key === 'Escape') cmdClose(); e.stopPropagation(); });
  list.addEventListener('click', e => { const b = e.target.closest('button'); if (b) cmdRun(all[+b.dataset.k]); });
  if (g) document.querySelector(`#cmdBar .cg[data-g="${g}"]`)?.classList.add('on');
  if (!g || q != null) setTimeout(() => inp.focus(), 10);
}
(() => { try {
  const st = document.createElement('style'); st.textContent = `#cmdBar{position:fixed;z-index:31;top:6px;left:50%;transform:translateX(-50%);display:none;gap:4px;padding:4px 6px;background:rgba(14,22,36,.62);backdrop-filter:blur(5px);border:1px solid rgba(255,213,106,.35);border-radius:12px}
body.playing #cmdBar{display:flex}#cmdBar .cg{background:none;border:0;color:#f1e6c8;font:600 14px/1 inherit;padding:7px 9px;border-radius:8px;cursor:pointer;white-space:nowrap}#cmdBar .cg:hover,#cmdBar .cg.on{background:rgba(255,213,106,.2)}
#cmdDrop .ci,#ctxm .ci{display:block;width:100%;text-align:left;background:none;border:0;color:inherit;padding:6px 10px;border-radius:6px;cursor:pointer;font:inherit}#cmdDrop .ci:hover,#cmdDrop .ci.hi,#ctxm .ci:hover{background:rgba(255,213,106,.18)}
@media (max-width:899px){#cmdBar .cg s{display:none}#cmdBar{top:auto;bottom:74px}}`; document.head.appendChild(st);
  const bar = document.createElement('div'); bar.id = 'cmdBar';
  bar.innerHTML = [['군사', '⚔'], ['내정', '🌾'], ['인사', '👤'], ['외교', '⚑'], ['문화', '🎓'], ['판', '💾']].map(([g, i]) => `<button class="cg" data-g="${g}" title="${g} 명령">${i}<s style="text-decoration:none"> ${g}</s></button>`).join('') + `<button class="cg" data-g="" title="모든 명령 찾기 (/ 또는 Ctrl+K)">🔎<s style="text-decoration:none"> 찾기</s></button>`;
  bar.addEventListener('click', e => { const b = e.target.closest('.cg'); if (!b) return; if (b.classList.contains('on') && $('cmdDrop')) return cmdClose(); cmdOpen(b.dataset.g || null, b.dataset.g ? undefined : ''); });
  document.body.appendChild(bar);
  const sync = () => document.body.classList.toggle('playing', !!S && !$('title')?.classList.contains('on')); setInterval(sync, 700);
  document.addEventListener('pointerdown', e => { if (!e.target.closest || (!e.target.closest('#cmdDrop') && !e.target.closest('#cmdBar'))) cmdClose(); }, true);
  document.addEventListener('keydown', e => { if (!S || /INPUT|TEXTAREA/.test(document.activeElement?.tagName || '')) return; if (e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); cmdOpen(null, ''); } });
} catch (e) {} })();
/* 1229f 참모와 글로 대화 (총재 12/27 22:18 「참모하고 채팅이 가능하게, 마이크 텍스트 띄워지는 창에 클릭하면 입력이 가능하게」)
   「듣는 중」 띠·마이크 글자 칸을 누르거나 Enter → 입력 칸. 쓴 글은 말씀과 똑같이 처리(heardFinal), 참모 답은 위에 대화로 쌓임. */
function chatOpen() {
  if (!S) return; let w = $('chatBox');
  if (!w) {
    w = document.createElement('div'); w.id = 'chatBox';
    w.style.cssText = 'position:fixed;z-index:62;left:12px;bottom:120px;width:min(520px,92vw);background:rgba(14,22,36,.9);backdrop-filter:blur(6px);border:1px solid rgba(255,213,106,.45);border-radius:10px;padding:6px;color:#eef;font-size:15px;box-shadow:0 6px 24px #0008';
    w.innerHTML = '<div id="chatLog" style="max-height:34vh;overflow:auto;padding:2px 4px"></div><div style="display:flex;gap:6px"><input id="chatIn" placeholder="참모에게 글로 말하기 — 예: 공략 안내, 사비 병력으로 무사시 쳐 (Enter 보내기, Esc 닫기)" style="flex:1;padding:8px 10px;border-radius:7px;border:1px solid #ffd56a66;background:#0b1320;color:#fff;font:inherit"><button id="chatGo" style="padding:0 12px;border-radius:7px;border:0;background:#e8b84a;color:#222;font-weight:700;cursor:pointer">보내기</button><button id="chatX" title="닫기" style="padding:0 10px;border-radius:7px;border:0;background:#334;color:#ddd;cursor:pointer">✕</button></div>';
    document.body.appendChild(w);
    const inp = $('chatIn');
    const send = async () => { const t = inp.value.trim(); if (!t) return; inp.value = ''; chatLine('나', t);
      if (typeof window.HD_CHAT === 'function') { try { const r = await window.HD_CHAT(t); if (r) { chatLine('참모', r); return; } } catch (e) { logErr('HD_CHAT', e); } } /* 참모 AI 스레드 모듈 자리: 답글을 돌려주면 그것을, null이면 아래 명령 처리 */
      const before = STAFF.said, t0 = Date.now(); STAFF.speaking = false; STAFF.saidAt = 0;
      try { heardFinal(t); } catch (e) { logErr('chat', e); }
      const wait = () => { if (STAFF.said && STAFF.said !== before) chatLine('참모', STAFF.said); else if ($('modal').classList.contains('on') && Date.now() - t0 > 300) chatLine('참모', '창을 띄웠습니다: ' + ($('mbox').querySelector('h2')?.textContent || '')); else if (Date.now() - t0 < ($('hzHist')?.classList.contains('on') ? 7000 : 1500)) return setTimeout(wait, 150); else chatLine('참모', '예, 장군님.'); };
      setTimeout(wait, 150); };
    inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') send(); if (e.key === 'Escape') w.style.display = 'none'; });
    $('chatGo').onclick = send; $('chatX').onclick = () => { w.style.display = 'none'; };
  }
  w.style.display = ''; setTimeout(() => $('chatIn').focus(), 10);
}
function chatLine(who, t) { const L = $('chatLog'); if (!L) return; const d = document.createElement('div'); d.style.cssText = `margin:3px 0;${who === '나' ? 'color:#ffe9a8' : 'color:#cfe3ff'}`; d.textContent = `${who === '나' ? '🗣 ' : '🎖 참모: '}${t}`; L.appendChild(d); while (L.children.length > 40) L.firstChild.remove(); L.scrollTop = L.scrollHeight; }
(() => { try {
  const st = document.createElement('style'); st.textContent = '#micTxt{pointer-events:auto!important;cursor:text}#listenBar{cursor:text}'; document.head.appendChild(st);
  { const bar = $('staffBar'); if (bar && !$('chatBtn')) { const b = document.createElement('button'); b.id = 'chatBtn'; b.title = '참모에게 글로 말하기'; b.textContent = '💬 글'; b.className = $('spkBtn')?.className || ''; b.onclick = e => { e.stopPropagation(); chatOpen(); }; bar.insertBefore(b, $('micTxt')); } }
  for (const id of ['micTxt', 'listenBar', 'listenTxt']) { const e = $(id); if (e) e.addEventListener('click', ev => { ev.stopPropagation(); chatOpen(); }); }
} catch (e) {} })();
function onTap(sx, sy) {
  if (!S || (V.busy && !$('modal').classList.contains('on'))) return;
  const [wx, wy] = s2w(sx, sy); const i = hexAtXY(wx, wy); if (i < 0) return;
  if (V.pick) { const pk = V.pick; V.pick = null; try { pk.cb(i, cityAt(i)); } catch (e) { logErr('pick', e); } showEventsSoon(); req(); return; } /* 1229e 우클릭 명령의 목표 고르기 */
  const sa = V.sel?.army && S.armies.find(a => a.id === V.sel.army);
  // 부대 먼저 (눈에 보이는 것)
  const army = S.armies.filter(a => a.q === i && V.vis[i]).sort((a, b) => (b.f === S.player) - (a.f === S.player))[0];
  if (sa && sa.f === S.player && i !== sa.q && !(army && army.f === S.player)) { setDest(sa, i); return; }
  if (army) { V.sel = { army: army.id, hex: i }; showPanel(); req(); return; }
  const c = cityAt(i);
  if (c && EXP[i]) { V.sel = { city: c.id, hex: i }; showPanel(); req(); return; }
  V.sel = EXP[i] ? { hex: i } : null; showPanel(); req();
}
function setDest(a, i) { if (a && a.f === S.player) undoMark(`${a.label || '부대'} 이동`);
  if (T[i] === 0) return toast('너무 먼 바다라 배가 갈 수 없습니다');
  const p = findPath(a.q, i); if (!p) return toast('갈 수 있는 길이 없습니다');
  a.path = p; a.dest = i; aLog(a, V.voiceT && Date.now() - V.voiceT < 5000 ? '총재 말' : '총재 손', '갈 곳 지정');
  const months = Math.max(1, Math.ceil(p.reduce((s, j) => s + tcost(j), 0) / 8));
  const c = cityAt(i);
  toast(`${c ? c.name : '목적지'}까지 약 ${months}달${c && c.owner !== S.player && atWar(S.player, c.owner) ? ' · 도착하면 공격' : ''}`);
  showPanel(); req();
}

/* ───────── 화면: 패널 ───────── */
function hidePanel() { $('panel').classList.remove('on'); }
function showPanel() {
  const p = $('panel'), s = V.sel; if (!s) { hidePanel(); hint(); return; }
  let h = '';
  if (s.army) {
    const a = S.armies.find(x => x.id === s.army); if (!a) { hidePanel(); return; }
    const mine = a.f === S.player, offs = a.offs.map(offById);
    h = `<h3><span style="color:${F(a.f).c}">●</span> ${esc(F(a.f).n)} ${a.label ? esc(a.label) : '부대'}</h3>
    <div class="stats"><div>병력<b>${a.troops.toLocaleString()}</b></div><div>사기<b>${a.morale}</b></div><div>위치<b>${TNAME[T[a.q]]}</b></div><div>목적지<b>${a.dest != null ? esc(cityAt(a.dest)?.name || '지정함') : '없음'}</b></div><div>전우 인연<b>${bondOf(offs) ? Math.floor(bondOf(offs)) + '단' : '-'}</b></div><div>보급<b style="color:${supplied(a) ? '#8fd18f' : '#ff7a6a'}">${supplied(a) ? '이어짐' : '끊김'}</b></div></div>
    <div class="offs">${offs.map(offChip).join('')}${a.bujang ? '<span class="chip">부장 지휘 · 장수보다 약함</span>' : ''}${a.scout ? `<span class="chip">🔭 수색대 · 빠르고 멀리 봄 · 싸움 힘 절반${a.auto ? ' · 자동 탐색' : ''}</span>` : ''}<span class="chip">${esc(UT[utA(a)]?.n || '')}${confOn(a) ? ' · 혼란' : ''}</span></div>`;
    if (mine) {
      const c = cityAt(a.q);
      h += `<p class="sc">지도에서 갈 곳을 누르면 진군합니다. 적의 성이나 부대를 누르면 그곳을 칩니다.</p><div class="acts">
      <button class="act" data-a="stop">멈춤</button>
      <button class="act" data-a="scout">${a.scout ? '본대로 되돌리기' : '🔭 수색대로 바꾸기'}</button>${a.scout ? `<button class="act${a.auto ? ' main' : ''}" data-a="auto">${a.auto ? '자동 탐색 끄기' : '자동 탐색 켜기'}</button>` : ''}
      ${S.cities.filter(c2 => c2.owner === S.player).length ? '<button class="act" data-a="home">가까운 우리 성으로 귀환</button>' : ''}
      ${c && c.owner === S.player ? '<button class="act main" data-a="merge">성에 들어가기</button>' : ''}
      ${nearOwn(a) ? `<button class="act" data-a="reinf">병력 보충 (${esc(nearOwn(a).name)}에서)</button>` : ''}</div>`;
    }
  } else if (s.city) {
    const c = cityById(s.city), mine = c.owner === S.player, vis = V.vis[CITY_HEX[c.id]];
    const offs = S.offs.filter(o => o.st === 'serve' && o.city === c.id && o.army == null && o.f === c.owner);
    const pris = S.offs.filter(o => o.st === 'pris' && o.city === c.id && o.f === S.player);
    const free = S.offs.filter(o => o.st === 'free' && o.city === c.id && (o.fd || []).includes(S.player));
    const own = c.owner ? F(c.owner) : null;
    h = `<h3>${esc(c.name)}${c.n660 ? ` <span class="chip" title="660년 당시 이름" style="opacity:.8">660년: ${esc(c.n660)}</span>` : ''}${c.id === 'gwangju' && S.sid !== 's1592' ? ' <span class="chip" style="opacity:.85">지금의 빛고을 광주</span>' : ''} <span class="chip" style="border-color:${own ? own.c : '#777'}">${own ? esc(own.n) : '주인 없음'}</span>${!own && S.sid === 's660' && (c.id === 'usan' || c.id === 'tsushima') ? `<span class="chip" title="게임 설정">상상: ${c.id === 'usan' ? '기록상 512년 신라에 복속' : '기록상 왜에 속함'}, 이 판에선 빈 땅</span>` : ''}${own && c.owner !== S.player ? `<span class="chip">${REL_NAME[rel(S.player, c.owner)]}</span>` : ''}</h3>`;
    if (mine || vis) h += `<div class="stats"><div>병력<b>${c.troops.toLocaleString()}</b></div><div>농업<b>${c.agri}</b>${farmCount(c) ? `<span class="sc" style="font-size:.7em">밭 ${farmCount(c)}칸</span>` : ''}</div><div>상업<b>${c.comm}</b></div><div>성벽<b style="${c.def < 200 ? 'color:#ff7a6a' : c.def < 350 ? 'color:#ffd56a' : ''}">${c.def}${c.def < 200 ? ' 무너짐' : c.def < 350 ? ' 금 감' : ''}</b></div><div>영토<b>${Math.round(terrRatio(c) * 100)}%</b></div><div>민심<b style="${minOf(c) < 35 ? 'color:#ff7a6a' : minOf(c) >= 70 ? 'color:#ffd56a' : ''}">${minOf(c)}</b>${ccN(c) ? `<span class="sc" style="font-size:.7em">${CCARD.filter((x, i) => ccOf(c) >> i & 1).map(x => x.k).join('·')}</span>` : ''}</div></div>`;
    else h += `<p class="sc">멀어서 자세한 사정을 알 수 없습니다. 부대를 가까이 보내 정찰하십시오.</p>`;
    const offH = offs.length && (mine || vis) ? `<div class="offs">${offs.map(offChip).join('')}</div>` : '';
    if (!mine) h += offH;
    if (mine) {
      const idle = offs.filter(o => !o.done).length;
      h += `<div class="acts">
        <button class="act main" data-a="sortie" ${c.troops >= 500 ? '' : 'disabled'}>출진${idle ? '' : ' (부장)'}</button>
        <button class="act" data-a="recruit" ${idle ? '' : 'disabled'}>징병 <span class="sc">금120</span></button>
        <button class="act" data-a="agri" ${idle ? '' : 'disabled'}>개간 <span class="sc">금60</span></button>
        <button class="act" data-a="comm" ${idle ? '' : 'disabled'}>상업 <span class="sc">금60</span></button>
        <button class="act" data-a="wall" ${idle ? '' : 'disabled'}>성벽 보수</button>
        <button class="act" data-a="search" ${idle ? '' : 'disabled'}>인재 탐색</button>
        <button class="act" data-a="move" ${idle && fCities(S.player).length > 1 ? '' : 'disabled'}>장수 이동</button></div>`;
      h += offH; // 핸드폰에서 할 일 단추가 먼저 보이게 장수 목록은 아래로
      if (pris.length) h += `<p style="margin:10px 0 4px">포로</p><div class="acts">${pris.map(o => `<button class="act" data-a="hire" data-o="${o.id}">${esc(o.name)} 등용 <span class="sc">${o.prev ? esc(F(o.prev)?.n || '') + ' · ' : ''}마음 ${prisLoy(o)}${o.firm ? ' · 굳셈' : ''}</span></button><button class="act warn" data-a="free" data-o="${o.id}">석방</button>`).join('')}</div>`;
      if (free.length) h += `<p style="margin:10px 0 4px">찾은 인재 (${esc(SCEN[S.sid].freeNote)})</p><div class="acts">${free.map(o => `<button class="act" data-a="hire" data-o="${o.id}">${esc(o.name)} 등용</button>`).join('')}</div>`;
    } else {
      const sa = S.armies.find(a => a.f === S.player && a.id === V.lastArmy);
      if (c.owner && !met(S.player, c.owner)) h += `<p class="sc">아직 만나지 못한 세력입니다.</p>`;
      if (sa && (!c.owner || atWar(S.player, c.owner))) h += `<div class="acts"><button class="act main" data-a="attack">마지막에 고른 부대로 이 성 공격</button></div>`;
    }
  } else if (s.hex != null) {
    const o = S.tOwn[s.hex];
    h = `<h3>${TNAME[T[s.hex]]}${RIV[s.hex] ? ' · 강' : ''}</h3><p class="sc">${o ? esc(F(o).n) + '의 땅' : T[s.hex] < 2 ? (T[s.hex] === 1 ? '배로 건널 수 있는 바다 (배는 땅보다 빠름, 한 달 약 11칸)' : '먼바다') : '주인 없는 땅'} · 이동 비용 ${T[s.hex] ? tcost(s.hex) : '-'}</p>`;
  }
  p.innerHTML = h; p.classList.add('on'); hint(); padPanel();
  if (s.army) V.lastArmy = s.army;
}
const offChip = o => `<span class="off ${o.done ? 'done' : ''}"><b>${esc(o.name)}</b> <span class="k">${o.lead}/${o.war}/${o.int}/${o.pol}</span> ${esc(o.sk)}${F(o.f)?.ruler === o.id ? ' 👑' : ''}</span>`;
const nearOwn = a => fCities(S.player).filter(c => hdist(CITY_HEX[c.id], a.q) <= 2 && c.troops > 500).sort((x, y) => y.troops - x.troops)[0];
function hint() {
  const s = V.sel; let t = '성이나 부대를 누르십시오';
  if (s?.army) { const a = S.armies.find(x => x.id === s.army); if (a?.f === S.player) t = '갈 곳을 지도에서 누르십시오'; }
  if (S && S.sid === 's660' && S.turn === 0 && !s) t = '먼저 싸울아비 계백 오천 결사대(「계」 깃발)를 눌러 보십시오';
  $('hint').textContent = t;
}
$('panel').addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b || V.busy) return;
  const a = b.dataset.a, s = V.sel;
  if (s?.army) {
    const ar = S.armies.find(x => x.id === s.army); if (!ar) return;
    if (a === 'stop') { ar.path = []; ar.dest = null; aLog(ar, '총재 명', '멈춤'); }
    if (a === 'scout') toast(scoutToggle(ar)); if (a === 'auto') toast(scoutAuto(ar));
    if (a === 'home') { const c = nearestCity(S.player, ar.q); if (c) setDest(ar, CITY_HEX[c.id]); }
    if (a === 'reinf') { const c = nearOwn(ar); const n = Math.min(c.troops - 500, 3000); if (n <= 0) toast('성에 남은 병력이 없습니다'); else { c.troops -= n; ar.troops += n; toast(`${c.name}에서 ${n.toLocaleString()}명을 보충했습니다`); } }
    if (a === 'merge') { const c = cityAt(ar.q); mergeInto(ar, c); V.sel = { city: c.id, hex: ar.q }; }
    showPanel(); refresh(); return;
  }
  const c = cityById(s.city);
  if (a === 'attack') { const ar = S.armies.find(x => x.id === V.lastArmy); if (ar) { V.sel = { army: ar.id, hex: ar.q }; setDest(ar, CITY_HEX[c.id]); } return; }
  if (['recruit', 'agri', 'comm', 'wall', 'search'].includes(a)) {
    const key = { recruit: 'lead', agri: 'pol', comm: 'pol', wall: 'pol', search: 'pol' }[a];
    pickOff(c, key, 1, ([o]) => { const r = a === 'recruit' ? doRecruit(c, o) : a === 'wall' ? doWall(c, o) : a === 'search' ? doSearch(c, o) : doDevelop(c, o, a); toast(r); showEvents(); after(); });
  }
  if (a === 'sortie') { if (!idleIn(c).length) sortieDlg(c, []); else pickOff(c, 'lead', 3, offs => sortieDlg(c, offs)); }
  if (a === 'move') pickOff(c, 'lead', 1, ([o]) => pickCity(o));
  if (a === 'hire') { const x = offById(+b.dataset.o); pickOff(c, 'pol', 1, ([o]) => { toast(doHire(c, o, x)); showEvents(); after(); }); }
  if (a === 'free') { const x = offById(+b.dataset.o); releasePris(x); toast(`${eul(x.name)} 풀어 주었습니다. 제 나라로 돌아갑니다`); after(); }
});
function after() { showPanel(); refresh(); autosave(); }

/* ───────── 모달 ───────── */
let modalRes = null;
// 넓은 화면: 창을 끌어 옮기고 자리를 기억
const wide = () => innerWidth >= 1100;
function boxHome() { try { localStorage.removeItem('donghae_boxpos'); } catch (e) {} boxPlace(); }
function boxPlace() { const b = $('mbox'); let p = null; if (LAY.mode !== 'holo') { b.style.position = ''; b.style.left = ''; b.style.top = ''; return; } try { p = JSON.parse(localStorage.getItem('donghae_boxpos') || 'null'); } catch (e) {}
  if (wide() && p) { b.style.position = 'fixed'; const bw = b.offsetWidth || 500, bh = Math.min(b.offsetHeight || 300, innerHeight - 20); b.style.left = Math.max(0, Math.min(innerWidth - bw - 10, p.x)) + 'px'; b.style.top = Math.max(0, Math.min(innerHeight - bh - 10, p.y)) + 'px'; b.style.maxHeight = (innerHeight - 20) + 'px'; } else { b.style.position = ''; b.style.left = ''; b.style.top = ''; } }
(() => { const b = $('mbox'); let d = null;
  b.addEventListener('pointerdown', e => { if (!wide() || LAY.mode !== 'holo' || e.target.closest('.laybtn') || e.target.closest('.goSite') || !(e.target.closest('.grip') || e.target.closest('h2'))) return; const r = b.getBoundingClientRect(); d = { dx: e.clientX - r.left, dy: e.clientY - r.top }; b.setPointerCapture(e.pointerId); e.preventDefault(); });
  b.addEventListener('pointermove', e => { if (!d) return; const x = Math.max(0, Math.min(innerWidth - 120, e.clientX - d.dx)), y = Math.max(0, Math.min(innerHeight - 80, e.clientY - d.dy)); b.style.position = 'fixed'; b.style.left = x + 'px'; b.style.top = y + 'px'; });
  b.addEventListener('pointerup', () => { if (!d) return; d = null; try { localStorage.setItem('donghae_boxpos', JSON.stringify({ x: parseFloat(b.style.left), y: parseFloat(b.style.top) })); } catch (e) {} });
  b.addEventListener('dblclick', e => { if (!(e.target.closest('.grip') || e.target.closest('h2'))) return; try { localStorage.removeItem('donghae_boxpos'); } catch (x) {} boxPlace(); });
  addEventListener('resize', boxPlace);
})();
// 화면 배치 (넓은 화면): holo=지도 위 홀로그램(기본) · side=오른쪽에 고정 · center=가운데 창 · win=두 번째 창(듀얼 모니터)
const LAY = (() => { let o = {}; try { o = JSON.parse(localStorage.getItem('donghae_layout') || '{}'); } catch (e) {} return Object.assign({ mode: 'holo', w: 500, a: .55 }, o); })();
function layApply() {
  const B = document.body; ['holo', 'side', 'center', 'win'].forEach(k => B.classList.toggle('lay-' + k, LAY.mode === k));
  B.style.setProperty('--boxW', LAY.w + 'px'); B.style.setProperty('--holoA', LAY.a); B.style.setProperty('--holoA2', Math.min(.97, +LAY.a + .1));
  try { localStorage.setItem('donghae_layout', JSON.stringify(LAY)); } catch (e) {}
}
layApply();
function layoutMenu() {
  let P = $('layPanel'); if (!P) { P = document.createElement('div'); P.id = 'layPanel'; document.body.appendChild(P); }
  const B = (k, t, d) => `<button class="pk ${LAY.mode === k ? 'sel' : ''}" data-l="${k}"><b>${t}</b><span>${d}</span></button>`;
  P.innerHTML = `<h2>화면 배치</h2><p class="sc">넓은 화면(PC)에서 명령창을 어디에 둘지 고르십시오. 바로 바뀝니다.</p><div class="pick">
  ${B('holo', '지도 위 홀로그램', '반투명, 끌어서 옮김')}${B('side', '오른쪽에 고정', '불투명 칸')}${B('center', '가운데 창', '예전 방식')}${B('win', '두 번째 창', '듀얼 모니터')}</div>
  <p class="sc" style="margin-top:10px">창 너비 <input id="layW" type="range" min="360" max="820" step="10" value="${LAY.w}"></p>
  <p class="sc">홀로그램 진하기 <input id="layA" type="range" min="0.2" max="0.9" step="0.05" value="${LAY.a}"></p>
  <div class="row"><button class="act" data-l="home">창 제자리로</button><button class="act main" data-l="x">닫기</button></div>`;
  P.classList.add('on');
  P.onclick = e => { const b = e.target.closest('[data-l]'); if (!b) return; const m = b.dataset.l;
    if (m === 'x') { P.classList.remove('on'); return; }
    if (m === 'home') { try { localStorage.removeItem('donghae_boxpos'); } catch (x) {} boxPlace(); toast('창을 제자리로 옮겼습니다'); return; }
    if (m === 'win') { openCmdWin(); } else { LAY.mode = m; layApply(); boxPlace(); }
    P.querySelectorAll('.pick .pk').forEach(x => x.classList.toggle('sel', x.dataset.l === LAY.mode)); };
  $('layW').oninput = e => { LAY.w = +e.target.value; layApply(); };
  $('layA').oninput = e => { LAY.a = +e.target.value; layApply(); };
}
document.addEventListener('click', e => { if (!e.target.closest || !e.target.closest('.laybtn')) return; e.stopPropagation(); e.preventDefault(); layoutMenu(); }, true);
// 두 번째 창: 명령창 글과 단추만 비춰 보이고, 누르면 이 창의 단추가 눌림. 마이크·참모 목소리는 이 창에서만.
let CMDW = null, cmdCh = null, cmdSeen = 0;
function cmdSend() { if (!cmdCh) return; const on = $('modal').classList.contains('on'); const box = $('mbox').cloneNode(true); box.querySelector('.grip')?.remove(); let i = 0; box.querySelectorAll('button,[data-m]').forEach(x => x.setAttribute('data-ix', i++)); cmdCh.postMessage({ t: 'box', on, html: on ? box.innerHTML : '' }); }
function openCmdWin() {
  try { if (!cmdCh) { cmdCh = new BroadcastChannel('donghae_cmd'); cmdCh.onmessage = ev => { const d = ev.data || {}; if (d.t === 'hi' || d.t === 'ping') { cmdSeen = Date.now(); if (d.t === 'hi') cmdSend(); } if (d.t === 'click') { const el = $('mbox').querySelectorAll('button,[data-m]')[d.ix]; el && el.click(); } if (d.t === 'bye') { cmdSeen = 0; layWinOff(); } }; new MutationObserver(() => cmdSend()).observe($('mbox'), { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] }); new MutationObserver(() => cmdSend()).observe($('modal'), { attributes: true }); setInterval(() => { if (LAY.mode === 'win' && cmdSeen && Date.now() - cmdSeen > 6000) layWinOff(); }, 2000); } } catch (e) { toast('이 브라우저는 두 번째 창을 못 씁니다'); return; }
  CMDW = window.open('cmd.html', 'donghae_cmd', 'width=560,height=760');
  if (!CMDW) { toast('새 창이 막혔습니다. 주소창 오른쪽 팝업 허용을 눌러 주십시오'); return; }
  cmdSeen = Date.now(); LAY.mode = 'win'; layApply(); toast('두 번째 창을 다른 모니터로 끌어다 놓으십시오'); setTimeout(cmdSend, 600);
}
function layWinOff() { if (LAY.mode !== 'win') return; LAY.mode = 'holo'; layApply(); $('layPanel')?.querySelectorAll('.pick .pk').forEach(x => x.classList.toggle('sel', x.dataset.l === 'holo')); toast('두 번째 창이 닫혀 이 화면에 띄웁니다'); }
function modal(html, onClick) {
  V.busyAt = Date.now();
  $('mbox').innerHTML = '<div class="grip">⠿ 끌어서 옮기기 · 두 번 누르면 제자리 · <u class="laybtn" style="cursor:pointer">⚙ 화면 배치</u></div>' + html; $('modal').classList.add('on'); document.body.classList.toggle('mdim', wide()); modalN++; boxPlace();
  if (V.mHexOk && V.mHex != null) { const q = V.mHex, g = $('mbox').querySelector('.grip'), bt = document.createElement('button'); bt.className = 'goSite'; bt.textContent = '📍 현장 보기'; bt.title = '지도를 이 일이 난 자리로 옮깁니다 (말: 「현장 보여 줘」)'; bt.style.cssText = 'float:right;margin:-2px 0 0 8px;padding:3px 10px;border-radius:12px;border:1px solid #e8c25a;background:#3a2c08;color:#ffe08a;font-size:.85em;cursor:pointer'; bt.addEventListener('click', ev => { ev.stopPropagation(); focusHex(q, ''); }); const wr = document.createElement('div'); wr.style.cssText = 'text-align:right;margin:-4px 0 2px'; bt.style.float = 'none'; wr.appendChild(bt); if (g) g.after(wr); else $('mbox').prepend(wr); } V.mHexOk = false; /* 1229m 총재 「그 전장 위치로 바로 이동할 수 있는 버튼」 */
  { const bs = [...$('mbox').querySelectorAll('[data-m]')].filter(b => !b.classList.contains('micIn')); if (bs.length >= 2) bs.forEach((b, i) => { b.dataset.n = i + 1; }); } // 단추 앞 1·2·3 (화면에만, 말로 「1번」 가능)
  if (typeof voiceModal === 'function') { setTimeout(voiceModal, 30 + (V.callDelay || 0)); V.callDelay = 0; }
  return new Promise(res => { modalRes = v => { $('modal').classList.remove('on'); document.body.classList.remove('mdim'); res(v); }; $('mbox').onclick = e => { const b = e.target.closest('[data-m]'); if (b) onClick ? onClick(b, modalRes) : modalRes(b.dataset.m); }; });
}
function pickOff(c, key, max, cb) {
  const list = S.offs.filter(o => o.st === 'serve' && o.f === S.player && o.city === c.id && o.army == null && !o.done).sort((a, b) => b[key] - a[key]);
  const sel = new Set(max === 1 ? [] : list.slice(0, Math.min(max, list.length)).map(o => o.id));
  const KN = { lead: '통솔', war: '무력', int: '지력', pol: '정치' };
  const render = () => `<h2>${max === 1 ? '누구에게 맡기겠습니까?' : `출진할 장수 (최대 ${max}명)`}</h2><p class="sc">${KN[key]} 순 · 통솔/무력/지력/정치</p><div class="pick">${list.map(o => `<button class="pk ${sel.has(o.id) ? 'sel' : ''}" data-m="${o.id}"><b>${esc(o.name)}</b><span>${KN[key]} ${o[key]}</span><small>${o.lead}/${o.war}/${o.int}/${o.pol} · ${esc(o.sk)} — ${esc(SKILLS[o.sk] || '')}</small></button>`).join('')}</div><div class="row">${max > 1 ? '<button class="act main" data-m="ok">이 장수들로 출진</button>' : ''}<button class="act" data-m="x">취소</button></div>`;
  modal(render(), (b, done) => {
    const m = b.dataset.m;
    if (m === 'x') return done();
    if (m === 'ok') { if (!sel.size) return toast('장수를 한 명 이상 고르십시오'); done(); cb([...sel].map(offById)); return; }
    const id = +m; if (max === 1) { done(); cb([offById(id)]); return; }
    if (sel.has(id)) sel.delete(id); else if (sel.size < max) sel.add(id); $('mbox').innerHTML = render();
  });
}
function sortieDlg(c, offs) {
  let tr = Math.round(c.troops * .7 / 100) * 100;
  const render = () => `<h2>출진 — ${esc(c.name)}</h2><p>${offs.length ? offs.map(o => esc(o.name)).join(' · ') : `${esc(c.name)} 부장 <span class="sc">(장수가 없어 부장이 이끕니다. 장수보다 약 20% 약합니다)</span>`}</p><p>데려갈 병력: <b id="trv">${tr.toLocaleString()}</b> / ${c.troops.toLocaleString()}</p><input type="range" id="trs" min="500" max="${c.troops}" step="100" value="${tr}" style="width:100%;height:36px"><div class="row"><button class="act" data-m="30">30%</button><button class="act" data-m="70">70%</button><button class="act" data-m="100">전부</button></div><div class="row"><button class="act main" data-m="go">출진!</button><button class="act" data-m="x">취소</button></div>`;
  modal(render(), (b, done) => {
    const m = b.dataset.m;
    if (m === 'x') return done();
    if (['30', '70', '100'].includes(m)) { tr = Math.max(500, Math.round(c.troops * +m / 100 / 100) * 100); $('trs').value = tr; $('trv').textContent = tr.toLocaleString(); return; }
    if (m === 'go') { done(); const a = makeArmy(S.player, c, offs, Math.min(tr, c.troops)); V.sel = { army: a.id, hex: a.q }; V.lastArmy = a.id; toast('출진! 지도에서 갈 곳을 누르십시오'); after(); }
  });
  $('mbox').oninput = e => { if (e.target.id === 'trs') { tr = +e.target.value; $('trv').textContent = tr.toLocaleString(); } };
}
function pickCity(o) {
  const list = fCities(S.player).filter(c => c.id !== o.city);
  modal(`<h2>${eul(esc(o.name))} 어디로 보낼까요?</h2><div class="pick">${list.map(c => `<button class="pk" data-m="${c.id}"><b>${esc(c.name)}</b><span>병력 ${fmt(c.troops)}</span></button>`).join('')}</div><div class="row"><button class="act" data-m="x">취소</button></div>`).then(m => { if (!m || m === 'x') return; o.city = m; o.done = true; toast(`${o.name} → ${cityById(m).name}`); after(); });
}
async function battleDigest(list) {
  const line = r => { const me = r.af === S.player, win = me ? r.aWin || r.captured : !r.aWin && !r.captured; const who = (me ? r.an : r.dn)[0] || '수비군', foe = F(me ? r.df : r.af)?.n || '적';
    return `<li><b style="color:${win ? '#ffd56a' : '#e66'}">${win ? '승' : '패'}</b> ${esc(who)} ${me ? '→' : '←'} ${esc(foe)}${r.where ? ' · ' + esc(r.where) : ''} <span class="sc">(우리 ${(me ? r.a0 : r.d0).toLocaleString()} → ${(me ? r.a1 : r.d1).toLocaleString()})</span></li>`; };
  const w = list.filter(r => r.af === S.player ? r.aWin || r.captured : !r.aWin && !r.captured).length;
  { const K = n => ['없', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'][n] || String(n); V.modalSay = `장군님, 보고드립니다. 이번 달 다른 싸움은 ${K(list.length)} 번, ${w === list.length ? '모두 이겼습니다' : w === 0 ? '모두 밀렸습니다' : `${K(w)} 번 이기고 ${K(list.length - w)} 번 밀렸습니다`}.`; }
  const m = await modal(`<h2>이번 달 다른 싸움 ${list.length}번 — ${w}승 ${list.length - w}패</h2><ul class="log">${list.map(line).join('')}</ul><div class="row"><button class="act main" data-m="ok">계속</button><button class="act" data-m="all">다음부터 싸움마다 따로 보기</button></div>`);
  if (m === 'all') { try { localStorage.setItem('donghae_allrep', '1'); } catch (e) {} toast('다음 달부터 싸움마다 따로 보여 드립니다'); }
}
function myArmyOf(r) { const id = r.af === S.player ? r.aid : r.df === S.player ? r.did : null; return id != null ? S.armies.find(a => a.id === id && a.f === S.player) : null; }
/* 싸우는 우리 부대에 증원·기병 (1227i): 가까운 우리 성에서, 장수 없으면 부장. 성을 치는 중이면 그 성으로 */
function sendReinf(ar, cav, siegeCity) {
  const goal = siegeCity ? CITY_HEX[siegeCity.id] : ar.q;
  const src = fCities(S.player).map(c => ({ c, d: hdist(CITY_HEX[c.id], goal), p: findPath(CITY_HEX[c.id], goal) })).filter(x => x.p && x.c.troops - 1500 >= 500).sort((x, y) => x.d - y.d)[0];
  const lead = offById(ar.offs[0])?.name || ar.label || '우리 부대';
  if (!src) return `${lead}에게 보낼 병력이 남은 성이 없습니다. 징병부터 하시기를 건의합니다.`;
  const c = src.c, idle = idleIn(c), o = cav ? (idle.find(x => ['기마', '신속', '돌격'].includes(x.sk)) || idle.sort((p, q) => q.lead - p.lead)[0]) : idle.sort((p, q) => (q.lead + q.war) - (p.lead + p.war))[0];
  const tr = r100(Math.min(c.troops - 1500, Math.max(2000, ar.troops * (cav ? .3 : .5))));
  const a = makeArmy(S.player, c, o ? [o] : [], tr); a.label = (cav ? '기병 증원' : '증원군') + (o ? '' : `(${c.name} 부장)`);
  if (cav) a.buff = { m: 1.15, until: S.turn + 3 };
  a.dest = goal; a.path = src.p; aLog(a, '총재 명', `증원(${lead} 돕기)`); focusHex(CITY_HEX[c.id], `${a.label} 출발 → ${siegeCity ? siegeCity.name : lead}`); // 안개 낀 목표 대신 떠나는 우리 성을 비춤 (1227o) refresh(); autosave();
  const mo = Math.max(1, Math.ceil(src.p.reduce((s2, j) => s2 + tcost(j), 0) / 8));
  return `명 받았습니다. ${c.name}에서 ${o ? o.name + ' 장군이' : '부장이'} ${cav ? '기병' : '병력'} ${fmt(tr)}을 이끌고 ${siegeCity ? siegeCity.name + '을 치는 ' : ''}${lead}에게 갑니다. 약 ${mo}달. 충성!`;
}
async function showBattle(r) {
  const af = F(r.af), df = r.df ? F(r.df) : { n: '수비군', c: '#888' };
  const youA = r.af === S.player, win = youA ? r.aWin || r.captured : !r.aWin && !r.captured;
  const pct = (a, b) => Math.max(0, Math.round(a / Math.max(1, b) * 100));
  const h = `<canvas id="bscene" style="width:100%;height:150px;border-radius:10px;display:block;margin:-4px 0 8px;background:#1b2a1a"></canvas><h2>${esc(bTitle(r))}</h2>${r.where && !r.captured && r.cityId ? `<p class="sc" style="text-align:center">${win ? '성벽을 몰아쳤으나 <b>성은 아직 떨어지지 않았습니다</b>' : '성을 지켜 냈습니다'} — 성벽 ${cityById(r.cityId)?.def ?? '-'}, 수비 ${fmt(r.d1)}</p>` : ''}
  <div class="bt"><div class="side"><div class="ban" style="background:${af.c}">${esc((r.an[0] || af.n)[0])}</div><b>${esc(af.n)}</b><div class="sc">${esc(r.an.join('·') || '-')}</div><div class="sc">${r.a0.toLocaleString()} → <b>${r.a1.toLocaleString()}</b></div><div class="bar"><i id="ba" style="width:100%;background:${af.c}"></i></div></div>
  <div class="vs">VS</div>
  <div class="side"><div class="ban" style="background:${df.c}">${esc((r.dn[0] || df.n)[0])}</div><b>${esc(df.n)}</b><div class="sc">${esc(r.dn.join('·') || '성 수비군')}</div><div class="sc">${r.d0.toLocaleString()} → <b>${r.d1.toLocaleString()}</b></div><div class="bar"><i id="bd" style="width:100%;background:${df.c}"></i></div></div></div>
  <div class="res" style="color:${win ? '#ffd56a' : '#e66'}">${r.captured ? (youA ? '함락!' : '성을 잃었습니다…') : r.where && youA && win ? '우세! (성은 아직)' : win ? '승리!' : '패배…'}</div>
  <ul class="log">${[...r.log, ...r.extra].map(x => `<li>${esc(x)}</li>`).join('')}</ul>
  <div class="row"><button class="act main" data-m="ok" data-kw="ok">계속</button>${myArmyOf(r) ? (bSea(r) ? '<button class="act" data-m="reinf">수군 더 보내</button>' : '<button class="act" data-m="reinf">증원군 보내</button><button class="act" data-m="cav">기병 더 보내</button>') : ''}<button class="act" data-m="fast">앞으로 전투 보고 끄기</button></div>`;
  { const me0 = youA ? r.a0 : r.d0, me1 = youA ? r.a1 : r.d1, e0 = youA ? r.d0 : r.a0, e1 = youA ? r.d1 : r.a1, mine = youA || r.df === S.player;
    V.fieldSay = mine ? `장군님께 보고합니다! ${r.where ? r.where + ' 싸움, ' : ''}${win ? '우리가 이겼습니다' : '우리가 밀렸습니다'}! 우리 ${fmt(me0)}에서 ${fmt(me1)}, 적 ${fmt(e0)}에서 ${fmt(e1)}. ${win ? '사기 드높습니다! 충성!' : '군을 추슬러 다시 싸우겠습니다. 충성!'}` : `장군님께 보고합니다! ${r.where ? r.where + '에서 ' : ''}${af.n}과 ${df.n}이 싸워 ${r.aWin || r.captured ? af.n : df.n}이 이겼습니다. 충성!`; }
  { const ms = (r.skills || []).filter(x => x.f === S.player); if (ms.length && V.fieldSay) V.fieldSay = `${ms[0].who}의 ${ms[0].say || ms[0].name}이다! ` + V.fieldSay; }
  cueBattle(r, win, youA);
  V.radioSeq = null; try { if (radioOn() && (youA || r.df === S.player)) V.radioSeq = radioBattle(r, win, youA); } catch (e) { logErr('radio', e); }
  if (r.captured) r.shown = true; V.mHex = r.q; V.mHexOk = r.q != null; const p = modal(h); if (r.q != null) focusHex(r.q, bTitle(r)); (r.skills || []).forEach((sk, k) => skillFlash(sk, k, r)); if (typeof battleSfx === 'function') battleSfx(r); if (typeof battleScene === 'function') battleScene(r, win);
  setTimeout(() => { const ba = $('ba'), bd = $('bd'); if (ba) ba.style.width = pct(r.a1, r.a0) + '%'; if (bd) bd.style.width = pct(r.d1, r.d0) + '%'; }, 60);
  const m = await p; if (m === 'fast') { V.fast = true; toast('전투 보고를 끕니다 (메뉴에서 다시 켬)'); }
  if (m === 'reinf' || m === 'cav') { const ar = myArmyOf(r); if (ar) staffSay(sendReinf(ar, m === 'cav', r.cityId && !r.captured ? cityById(r.cityId) : null)); }
}
async function showEvents() {
  while (EV.length) {
    if (EV[0].capRep && EV[0].capRep.shown || EV[0].cityQ && cityById(EV[0].cityQ)?.owner === S?.player || EV[0].armyId != null && EV[0].title === '참모 보고 — 전황' && S && !S.armies.some(x => x.id === EV[0].armyId)) { EV.shift(); continue; } // 1229n 총재 「형주 함락 장면 뒤에 참모가 또 함락 보고」 → 본 함락은 되풀이 안 함
    let e = EV.shift(); e = bundleNews(e); V.curEv = e; STAFF.opPick = null; V.mHex = e.focus ?? (e.cityId ? CITY_HEX[e.cityId] : null); V.mHexOk = V.mHex != null;
    if (e.focus != null && (!V.focus || performance.now() - V.focus.t > 1500)) { try { focusHex(e.focus, ''); } catch (x) {} }
    if (/사신/.test(e.title || '') && !e.kings) { const q = ((e.html || '').match(/「([^」]{4,220})」/) || [])[1]; if (q) { e.kings = [{ t: q.replace(/<[^>]+>/g, ''), v: 'M4' }]; if (!e.say) { const p0 = ((e.html || '').match(/<p>(.*?)<\/p>/) || [])[1]; e.say = p0 ? p0.replace(/<[^>]+>/g, '') : e.title + '입니다.'; } } } /* 사신 말은 사신 목소리(M4)로 */
    const ask = e.say && e.choices.some(c => c.kw);
    V.modalSay = e.say || null; V.modalAsk = ask;
    if (e.fx && typeof celebrate === 'function') celebrate(e.fx === 'big');
    if (e.call) V.callDelay = callShofar();
    const m = await modal(`<h2>${esc(e.title)}</h2>${e.html}<div class="row">${e.choices.map((c, k) => `<button class="act ${k === 0 ? 'main' : ''}" data-m="${k}"${c.kw ? ` data-kw="${c.kw}"` : ''}>${esc(c.t)}</button>`).join('')}</div>${e.say && e.choices.some(c => c.kw) ? '<button class="micIn act">🎙 말로 답하기</button>' : ''}`);
    micUI();
    const ch = e.choices[+m]; if (ch?.f) ch.f();
  }
  refresh();
}
let tt = 0;
function toast(t, ms) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), ms || 2200); }

/* ───────── 외교·장수·메뉴 ───────── */
$('bDip').onclick = () => {
  if (V.busy) return;
  const fs = S.order.filter(f => f !== S.player && F(f).alive && met(S.player, f));
  const me = F(S.player);
  const row = f => {
    const r = rel(S.player, f), fa = F(f);
    let btn = '';
    if (r === 'war') btn = `<button class="act" data-m="truce:${f}">휴전 제의 (금 300)</button>`;
    if (r === 'peace') btn = `<button class="act" data-m="ally:${f}">동맹 제의 (금 600)</button><button class="act warn" data-m="war:${f}">선전포고</button>`;
    if (r === 'ally') btn = `<button class="act warn" data-m="war:${f}">동맹 파기</button>`;
    if (S.sid === 's660' && f === 'goguryeo') btn = `<button class="act main" data-m="gask">원군 요청</button>` + (r === 'blood' ? '' : `<span class="sc"> 혈맹 임무: 신라·당의 성 하나 차지</span>`);
    if (S.sid === 's660' && f === 'wa') btn = `<button class="act main" data-m="wask">원군 요청 (두 번에 한 번꼴로 응함)</button>`;
    { const ours = S.offs.filter(o => o.st === 'pris' && o.f === f && o.prev === S.player); if (ours.length) btn += `<button class="act" data-m="ransom:${f}">포로 되찾기 (${ours.length}명)</button>`; }
    return `<div class="pk" style="grid-template-columns:1fr"><div><b style="color:${fa.c}">■</b> <b>${esc(fa.n)}</b> · ${esc(fa.title)} ${esc(ruler(f)?.name || '')} <span class="chip">${REL_NAME[r]}${S.rel[relKey(S.player, f)]?.t ? ' ' + S.rel[relKey(S.player, f)].t + '달' : ''}</span></div><small>성 ${fCities(f).length} · 병력 약 ${fmt(strength(f))}</small><div class="acts" style="margin-top:4px">${btn}</div></div>`;
  };
  const extra = S.sid === 's660' ? `<p class="sc">고구려 의리 ${S.ev.giri} · 왜의 신의 ${S.ev.wsin}/5${S.ev.waOath ? ' · 칠지도 맹세: 다음 요청은 반드시 응함' : ''}${S.ev.greq ? ` · 진행 중인 고구려 요청: ${esc(cityById(S.ev.greq.city).name)} (${S.ev.greq.by - S.turn}달 남음)` : ''}</p>` : '';
  modal(`<h2>외교</h2><p class="sc">만난 세력만 보입니다. 우리 금 ${me.gold.toLocaleString()}</p>${extra}<div class="pick">${fs.map(row).join('') || '<p>아직 만난 세력이 없습니다.</p>'}</div><div class="row"><button class="act" data-m="x">닫기</button></div>`, (b, done) => {
    const [k, f] = b.dataset.m.split(':'); done();
    if (k === 'ally' && bigEarly(f)) return staffSay(`장군님, ${eun(F(f).n)} 큰 나라라 천하의 대세(80%)가 정해지기 전에는 동맹을 맺지 않습니다. 휴전은 됩니다.`);
    if (k === 'truce' || k === 'ally') {
      const cost = k === 'truce' ? 300 : 600; if (me.gold < cost) return toast('금이 모자랍니다');
      me.gold -= cost;
      const ratio = strength(S.player) / Math.max(1, strength(f));
      const p = (k === 'truce' ? .35 : .2) + Math.min(.4, ratio * .15) + (k === 'ally' ? .1 : 0);
      if (Math.random() < p) { setRel(S.player, f, k === 'truce' ? 'peace' : 'ally', k === 'truce' ? 12 : 0); evq('외교 성공', `${kingFace(f, kingOf(f)?.ok)}<p>${iga(esc(F(f).n))} ${k === 'truce' ? '1년 휴전' : '동맹'}을 받아들였습니다.</p>`); }
      else evq('외교 실패', `${kingFace(f, kingOf(f)?.no)}<p>${iga(esc(F(f).n))} 거절했습니다. (금은 돌아오지 않습니다)</p>`);
      { const kl = kingLine(f, EV[EV.length - 1].title === '외교 성공' ? 'ok' : 'no'); if (kl) EV[EV.length - 1].kings = [kl]; }
    }
    if (k === 'war') { setRel(S.player, f, 'war'); evq('선전포고', `<p>${gwa(esc(F(f).n))} 전쟁을 시작합니다.</p>`); }
    if (k === 'gask' || k === 'wask') return pickTargetDlg(k === 'gask' ? 'goguryeo' : 'wa');
    if (k === 'ransom') { const ours = S.offs.filter(o => o.st === 'pris' && o.f === f && o.prev === S.player).sort((a, b) => offVal(b) - offVal(a)); if (ours[0]) return ransomAsk(ours[0]); }
    showEvents();
  });
};
function pickTargetDlg(ally) {
  const list = S.cities.filter(c => c.owner && c.owner !== S.player && c.owner !== ally && met(S.player, c.owner) && atWar(S.player, c.owner) && EXP[CITY_HEX[c.id]] && (ally !== 'wa' || c.port))
    .sort((a, b) => hdist(CITY_HEX[a.id], CITY_HEX[capital(S.player).id]) - hdist(CITY_HEX[b.id], CITY_HEX[capital(S.player).id])).slice(0, 12);
  modal(`<h2>${ally === 'wa' ? '왜' : '고구려'}에 어디를 쳐 달라고 할까요?</h2>${ally === 'wa' ? '<p class="sc">왜의 배는 바닷가 성만 칠 수 있습니다.</p>' : ''}<div class="pick">${list.map(c => `<button class="pk" data-m="${c.id}"><b>${esc(c.name)}</b><span>${esc(F(c.owner).n)}</span></button>`).join('') || '<p>칠 만한 적의 성이 보이지 않습니다.</p>'}</div><div class="row"><button class="act" data-m="x">취소</button></div>`).then(m => {
    if (!m || m === 'x') return; const t = cityById(m);
    if (ally === 'wa') waAsk(t); else goguryeoAsk(t);
    showEvents(); refresh();
  });
}
$('bCnc') && ($('bCnc').onclick = () => { if (!V.busy && S && !$('modal').classList.contains('on')) staffCouncil(false); });
$('bOff').onclick = () => {
  if (V.busy) return;
  const list = S.offs.filter(o => o.f === S.player && o.st === 'serve').sort((a, b) => (b.lead + b.war + b.int + b.pol) - (a.lead + a.war + a.int + a.pol));
  const where = o => o.army != null ? '출진 중' : cityById(o.city)?.name || '';
  modal(`<h2>장수 ${list.length}명</h2><p class="sc">통솔/무력/지력/정치 · 특기</p><div class="pick">${list.map(o => `<button class="pk" data-m="${o.city || ''}"><i class="oface sm" data-name="${esc(o.name)}" data-face="${o.f}"></i><b>${esc(o.name)}${F(S.player).ruler === o.id ? ' 👑' : ''}${o.cameo || o.mine ? ' ★' : ''}</b><span>${esc(where(o))}</span><small>${o.lead}/${o.war}/${o.int}/${o.pol} · ${esc(o.sk)} — ${esc(SKILLS[o.sk] || '')}${o.done ? ' · 이번 달 명령 끝' : ''}</small></button>`).join('')}</div><div class="row"><button class="act" data-m="x">닫기</button></div>`).then(m => { if (m && m !== 'x') { V.sel = { city: m, hex: CITY_HEX[m] }; centerOn(CITY_HEX[m]); showPanel(); } });
};
$('bMenu').onclick = () => {
  if (V.busy) return;
  modal(`<h2>메뉴</h2><div class="pick">
  <button class="pk" data-m="save"><b>저장하기</b><span>이 기기</span></button>
  <button class="pk" data-m="exp"><b>💾 저장 파일 내보내기</b><span>다음 판·다른 기기에서 이어하기</span></button>
  <button class="pk" data-m="imp"><b>📂 저장 파일·예전 판 불러오기</b><span>파일 또는 자동 백업</span></button>
  <button class="pk" data-m="story"><b>📖 이야기 다시 보기</b><span>관창과 계백</span></button>
  <button class="pk" data-m="baksa"><b>🎓 백가제해 스승들</b><span>박사 ${(S.baksa || []).length}분</span></button>
  ${S.cities.filter(c => !cityOk(c)).length && S.cities.filter(c => !cityOk(c)).length <= 20 ? `<button class="pk" data-m="camp"><b>🎯 남은 성 공략 안내</b><span>${S.cities.filter(c => !cityOk(c)).length}곳</span></button>` : ''}
  <button class="pk" data-m="trade"><b>🚢 무역</b><span>상단 ${(S.trade?.routes || []).length}/${trMax()}${S.trade?.auto ? ' · 맡김' : ''}</span></button>
  ${S.act2 ? `<button class="pk" data-m="dojo"><b>🥋 도장 — ${ERAS[eraIdx()].n} 시대</b><span>도장 ${dojoList().length}곳 · 관원 ${fmt(dojoTotal())}</span></button>` : ''}
  <button class="pk" data-m="dogam"><b>📜 인물 도감</b><span>${S.dogam ? Object.keys(S.dogam).length : 0}명</span></button>
  <button class="pk" data-m="news"><b>소식 보기</b><span>${S.news.length}</span></button>
  <button class="pk" data-m="fast"><b>전투 보고</b><span>${V.fast ? '끔' : '켬'}</span></button>
  <button class="pk" data-m="cAll"><b>내정 한꺼번에</b><span>네 성 건의를 한 화면에</span></button>
  <button class="pk" data-m="allrep"><b>작은 싸움</b><span>${(() => { try { return localStorage.getItem('donghae_allrep') === '1'; } catch (e) { return false; } })() ? '따로 보기' : '한 장으로 묶기'}</span></button>
  <button class="pk" data-m="layout"><b>화면 배치</b><span>${({ holo: '홀로그램', side: '오른쪽 고정', center: '가운데', win: '두 번째 창' })[LAY.mode]}</span></button>
  <button class="pk" data-m="bt"><b>말 주고받기</b><span>${btOn() ? '번갈아(예비)' : '동시 대화'}</span></button>
  <button class="pk" data-m="pace"><b>읽기 빠르기</b><span>${PACE.v === 'fast' ? '빠른 진행 (한 문장)' : '정상 진행 (끝까지)'}</span></button>
  <button class="pk" data-m="oldmap"><b>지도 그림</b><span>${GFX.old ? '옛 지도' : '새 지도'}</span></button>
  <button class="pk" data-m="sound"><b>소리</b><span>${V.sound ? '켬' : '끔'}</span></button>
  <button class="pk" data-m="help"><b>도움말</b><span></span></button>
  <button class="pk" data-m="title"><b>처음 화면으로</b><span>자동 저장됨</span></button></div><div class="row"><button class="act" data-m="x">닫기</button></div>`).then(m => {
    if (m === 'save') { saveMine(); }
    if (m === 'exp') exportSave();
    if (m === 'dogam') dogamUI();
    if (m === 'story') gwanReplay();
    if (m === 'baksa') baksaUI();
    if (m === 'dojo') dojoUI();
    if (m === 'trade') tradeUI();
    if (m === 'camp') campaignGuide();
    if (m === 'imp') loadPicker();
    if (m === 'news') modal(`<h2>소식</h2><ul class="log">${S.news.slice(0, 40).map(x => `<li>${esc(x)}</li>`).join('')}</ul><div class="row"><button class="act" data-m="x">닫기</button></div>`);
    if (m === 'oldmap') { setOldMap(!GFX.old); toast(GFX.old ? '옛 지도로 바꿉니다' : '새 지도로 바꿉니다'); }
    if (m === 'fast') { V.fast = !V.fast; toast(V.fast ? '전투 보고를 끕니다' : '전투 보고를 켭니다'); }
    if (m === 'cAll') { setTimeout(() => staffCouncil(false, true), 300); }
    if (m === 'allrep') { let on = false; try { on = localStorage.getItem('donghae_allrep') === '1'; localStorage.setItem('donghae_allrep', on ? '0' : '1'); } catch (e) {} toast(on ? '작은 싸움은 한 장으로 묶습니다' : '싸움마다 따로 보여 드립니다'); }
    if (m === 'pace') PACE.set(PACE.v === 'fast' ? 'normal' : 'fast');
    if (m === 'sound') { V.sound = !V.sound; toast(V.sound ? '소리 켬' : '소리 끔'); }
    if (m === 'help') help();
    if (m === 'layout') layoutMenu();
    if (m === 'bt') { const nx = btOn() ? '0' : '1'; try { localStorage.setItem('donghae_bt2', nx); } catch (e) {} toast(nx === '1' ? '번갈아 말하기: 참모가 말할 때 마이크를 쉽니다' : '동시 대화: 참모가 말하는 중에도 듣습니다'); }
    if (m === 'title') { autosave(); toTitle(); }
  });
};
function help() {
  modal(`<h2>작전 교범</h2>
  <p class="sc">🤖 일부 목소리(참모·장수·막간 꽁트)는 AI로 합성했습니다. 장면 속 대사와 인물 만남은 상상입니다.</p>
  <p><b>한 달</b>마다 장수 한 명이 명령 하나를 합니다. 성을 누르고 징병·개간·상업·인재 탐색을 시키십시오.</p>
  <p><b>출진</b>: 성에서 장수(최대 3명)와 병력을 골라 부대를 만들고, 지도에서 갈 곳을 누릅니다. 적의 성에 닿으면 공격, 우리 성에 닿으면 들어갑니다.</p>
  <p><b>영토</b>: 부대가 지나간 적의 땅은 우리 색으로 바뀝니다. 땅을 많이 잃은 성은 수입이 줄고 성벽이 약해집니다.</p>
  <p><b>안개</b>: 아직 가 보지 않은 곳은 검게 덮여 있습니다. 만난 세력과만 외교를 할 수 있습니다.</p>
  <p><b>특기</b>: ${Object.entries(SKILLS).map(([k, v]) => `<b>${k}</b> ${v}`).join(' · ')}</p>
  <p>📘 <a href="manual.html" target="_blank" rel="noopener" style="color:#ffd56a">작전 교범 전체 보기 (게임 매뉴얼 · 최신 패치 내용)</a></p>
  <div class="row"><button class="act main" data-m="x">알겠다</button></div>`);
}

/* ───────── 상단 ───────── */
function badges() { if (!S) return; const set = (id, n, t) => { const b = $(id); if (!b) return; let d = b.querySelector('.bdg'); if (!n) { d?.remove(); return; } if (!d) { d = document.createElement('span'); d.className = 'bdg'; b.appendChild(d); } d.textContent = n; d.title = t; };
  set('bOff', S.offs.filter(o => o.st === 'serve' && o.f === S.player && o.army == null && !o.done && o.city).length, '이번 달 명령을 안 받은 장수');
  set('bDip', S.offs.filter(x => x.st === 'pris' && x.prev === S.player && x.f && x.f !== S.player).length, '적에게 잡힌 우리 장수'); }
function refresh() { try { badges(); } catch (e) {} try { dogamWatch(); } catch (e) {} try { pactUI(); } catch (e) {} try { opsUI(); } catch (e) {} try { royalUI(); } catch (e) {}
  if (!S) return;
  const me = F(S.player);
  $('date').textContent = `${S.year}년 ${S.month}월 · ${me.n}${S.act2 ? ` · 금관 깃발 ${flagN()}/${P2 ? lgCities().length : fCities(S.player).length}` : typeof stageOf === 'function' ? ' · ' + STAGES[stageOf(fCities(S.player).length)][1] : ''}`;
  $('rg').textContent = me.gold.toLocaleString(); $('rf').textContent = fmt(me.food); $('rt').textContent = fmt(strength(S.player)); $('rc').textContent = fCities(S.player).length;
  const e = $('emb'); e.textContent = me.n[0]; e.style.background = me.c;
  if (V.sel) showPanel(); else hint();
  if (typeof genList === 'function') genList();
  req();
}

/* ───────── 저장 ───────── */
const T2 = +((location.search.match(/[?&]t2=(\d)/) || [])[1] || 0); /* 1229r 2차 미션 시험판(총재 14:45): 저장 칸 따로 */
const P2 = !!window.HD_PART2; /* 1229r 총재 14:47: 도장 경영은 별도 게임(dojo.html) — 1편 엔딩을 본 사람에게만 링크 */
const P1RES = 'donghae_part1_result';
const KEY = window.HD_GIFT ? 'donghae_gift_v1' : P2 ? 'donghae_part2_v1' : 'haedong_cheonha_v1'; // 선물판은 저장을 따로 (시험판 고침이 손님 저장을 깨지 않게)
function snap() { if (!S) return null; return Object.assign({}, S, { exp: packExp(EXP) }); }
function autosave() { try { localStorage.setItem(KEY, JSON.stringify(snap())); V.saveFail = 0; } catch (e) { logErr('autosave', e); if (!V.saveFail || Date.now() - V.saveFail > 60000) { V.saveFail = Date.now(); try { localStorage.removeItem(KEY + '_bak'); localStorage.removeItem('donghae_memo'); localStorage.setItem(KEY, JSON.stringify(snap())); V.saveFail = 0; toast('저장 공간이 모자라 옛 백업을 지우고 저장했습니다'); return; } catch (x) {} toast('⚠ 자동 저장이 되지 않습니다! 「저장해」로 파일에 저장해 주십시오'); try { staffSay('장군님, 자동 저장이 되지 않습니다. 「저장해」라고 하시면 파일로 저장하겠습니다.'); } catch (x) {} } } }
function load(d) { if (d && d.over === 'win') { d.over = null; d.unified = d.unified || 1; } const mig = (d.grid || 1) !== GRID_V; if (mig) migrateGrid(d); S = d; addNewCities(); try { rename189(); } catch (e) {} if (mig) for (let i = 0; i < N; i++) if (T[i] >= 2 && S.tOwn[i] == null && REG[i] >= 0 && S.cities[REG[i]]?.owner) S.tOwn[i] = S.cities[REG[i]].owner; EXP = null; addNewOffs(); try { renameNumbered(); } catch (e) { logErr('rename', e); } updateVision(true); V.dirtyT = true; V.dirtyF = true; V.sel = null; }
/* 판이 바뀌어 새로 들어온 장수: 하던 판에는 「찾아온 인재」로 합류 (1227g) */
function addNewOffs() {
  const sc = SCEN[S.sid]; if (!sc) return; const have = new Set(S.offs.map(o => o.name)), mine = [];
  for (const fd of sc.factions) for (const str of fd.offs) {
    const name = str.split(',')[0]; if (have.has(name)) continue;
    const at = (str.split('@')[1] || '').trim(), fa = S.fac[fd.id], alive = fa?.alive && fCities(fd.id).length;
    const city = alive ? (cityById(at)?.owner === fd.id ? at : capital(fd.id).id) : (cityById(at) ? at : S.cities[0].id);
    const o = parseOff(str.split('@')[0], alive ? fd.id : null, city); o.city = city; if (!alive) o.fd = [];
    S.offs.push(o); have.add(name); if (o.f === S.player) mine.push(o);
  }
  if (mine.length) { evq(`찾아온 인재 ${mine.length}명`, `<p>소문을 듣고 인재들이 찾아왔습니다.</p><p><b>${mine.map(o => esc(o.name)).join(' · ')}</b></p><p class="sc">모두 기록에 이름이 남은 인물입니다. 능력치는 게임이 매긴 것입니다.</p>`); EV[EV.length - 1].say = `장군님, 인재 ${mine.length}명이 찾아왔습니다.`; setTimeout(() => { try { showEvents(); } catch (e) {} }, 900); }
}
window.claude?.hot?.snapshot?.(() => ({ s: snap(), cam: V.cam }));

/* ───────── 첫 화면 ───────── */
function toTitle() { S && autosave(); $('title').classList.add('on'); renderCards(); }
function renderCards() {
  $('cards').innerHTML = SCEN_ORDER.map(id => { const sc = SCEN[id];
    const pick = sc.choose ? `<div class="nat">${sc.choose.map(f => `<button class="act" data-s="${id}" data-f="${f}" style="border-color:${sc.factions.find(x => x.id === f).c}">${sc.factions.find(x => x.id === f).n}</button>`).join('')}</div>` : `<button class="act main" data-s="${id}">시작</button>`;
    return `<div class="card"><h3>${esc(sc.title)}</h3><p>${esc(sc.sub)}</p>${pick}</div>`; }).join('');
  let has = false; try { has = !!localStorage.getItem(KEY); } catch (e) {} $('bLoad').style.display = has ? '' : 'none';
  /* 1230h 총재 「방금 저장한 게 없네」: 하던 판이 있으면 첫 화면 맨 앞에 크게 「하던 판 이어하기」, 바로 시작은 작게 */
  /* 1230zc 총재 「처음부터 시작하는 메뉴 넣고 이어서 하기 메뉴를 최상단으로」: 첫 화면 맨 위 메뉴. 처음부터는 하던 판을 먼저 「불러오기」 칸에 보관(안 지워짐) */
  try { const tin = $('tin'), bq = $('bQuick'); let tm = $('topMenu'); if (tm) tm.remove();
    tm = document.createElement('div'); tm.id = 'topMenu'; tm.className = 'row'; tm.style.cssText = 'margin:0 0 14px;gap:10px;flex-wrap:wrap';
    const fresh = document.createElement('button'); fresh.id = 'bFresh'; fresh.className = 'act';
    if (has) { const d = JSON.parse(localStorage.getItem(KEY)); const n = (d.cities || []).filter(c => c.owner === d.player).length;
      const bc = document.createElement('button'); bc.id = 'bCont'; bc.className = 'act main'; bc.style.cssText = 'font-size:1.15em;padding:12px 22px'; bc.textContent = `▶ 이어서 하기 — ${d.year}년 ${d.month}월 · 성 ${n}곳`;
      bc.onclick = () => $('bLoad').click(); tm.appendChild(bc);
      fresh.textContent = '⟲ 처음부터 시작'; fresh.style.cssText = 'font-size:1.05em;padding:12px 18px';
      fresh.onclick = () => bq.click();
      if (bq) { bq.classList.remove('main'); bq.textContent = '새 판: 바로 시작 — 계백 이야기'; }
    } else { fresh.className = 'act main'; fresh.textContent = '▶ 처음부터 시작 — 계백 이야기'; fresh.style.cssText = 'font-size:1.15em;padding:12px 22px'; fresh.onclick = () => bq.click(); if ($('quick')) $('quick').style.display = 'none'; }
    if (has && $('quick')) $('quick').style.display = 'none';
    tm.appendChild(fresh);
    { const tu = document.createElement('a'); tu.id = 'bTut'; tu.className = 'act'; tu.href = 'tutorial.html'; tu.textContent = '🎓 신병 훈련소 (말로 지휘하는 법 3분)'; let done = false; try { done = !!localStorage.getItem('donghae_tut_done'); } catch (e) {} /* 1230ze 튜토리얼병 tutorial.html */
      tu.style.cssText = 'font-size:1em;padding:12px 16px;text-decoration:none;color:#f4e3b5;display:inline-flex;align-items:center' + (done ? '' : ';border:2px solid #ffd56a;box-shadow:0 0 10px #ffd56a88'); tm.appendChild(tu); }
    if (tin) tin.insertBefore(tm, tin.firstChild); } catch (e) { logErr('topMenu', e); }
}
/* ───────── 나만의 장수 만들기 (이 기기에만 저장) ───────── */
const MYKEY = 'donghae_my_officers_v1';
function myOffs() { try { return JSON.parse(localStorage.getItem(MYKEY) || '[]').filter(m => m && m.name); } catch (e) { return []; } }
function saveMyOffs(l) { try { localStorage.setItem(MYKEY, JSON.stringify(l.slice(0, 12))); } catch (e) {} myBtn(); }
function myBtn() { const b = $('bMy'); if (b) b.textContent = `나만의 장수 만들기 (${myOffs().length}명)`; }
const clamp100 = v => Math.max(1, Math.min(100, Math.round(+v || 50)));
function myEditor(idx) {
  const list = myOffs(), m = idx != null ? list[idx] : { name: '', lead: 80, war: 80, int: 80, pol: 80, sk: '인덕', side: 'serve' };
  const stat = (k, n) => `<label class="mrow"><span>${n}</span><input type="range" min="1" max="100" id="my_${k}" value="${m[k]}"><b id="my_${k}_v">${m[k]}</b></label>`;
  const html = `<h2>${idx != null ? '장수 고치기' : '새 장수 만들기'}</h2>
    <label class="mrow"><span>이름</span><input id="my_name" maxlength="12" value="${esc(m.name)}" placeholder="예: 홍길동" style="flex:1"></label>
    ${stat('lead', '통솔')}${stat('war', '무력')}${stat('int', '지력')}${stat('pol', '정치')}
    <label class="mrow"><span>특기</span><select id="my_sk" style="flex:1">${Object.keys(SKILLS).map(k => `<option value="${k}"${k === m.sk ? ' selected' : ''}>${k} — ${SKILLS[k]}</option>`).join('')}</select></label>
    <label class="mrow"><span>등장</span><select id="my_side" style="flex:1"><option value="serve"${m.side !== 'free' ? ' selected' : ''}>처음부터 내 나라 장수</option><option value="free"${m.side === 'free' ? ' selected' : ''}>재야에 있다가 찾아서 맞아들이기</option></select></label>
    <p class="sc">이 장수는 이 기기에만 저장됩니다. 새 판을 시작할 때 등장합니다.</p>
    <div class="row"><button class="act main" data-m="save">저장</button>${idx != null ? '<button class="act" data-m="del">지우기</button>' : ''}<button class="act" data-m="back">돌아가기</button></div>`;
  modal(html, (b, done) => {
    const k = b.dataset.m;
    if (k === 'save') {
      const name = $('my_name').value.trim().slice(0, 12); if (!name) { toast('이름을 넣어 주십시오'); return; }
      const n = { name: name.replace(/[,@]/g, ' '), lead: clamp100($('my_lead').value), war: clamp100($('my_war').value), int: clamp100($('my_int').value), pol: clamp100($('my_pol').value), sk: SKILLS[$('my_sk').value] ? $('my_sk').value : '인덕', side: $('my_side').value === 'free' ? 'free' : 'serve' };
      if (idx != null) list[idx] = n; else list.push(n);
      if (list.length > 12) { toast('장수는 12명까지 만들 수 있습니다'); return; }
      saveMyOffs(list); done('x'); myList(); return;
    }
    if (k === 'del') { list.splice(idx, 1); saveMyOffs(list); done('x'); myList(); return; }
    if (k === 'back') { done('x'); myList(); }
  });
  for (const s of ['lead', 'war', 'int', 'pol']) $('my_' + s).oninput = e => { $('my_' + s + '_v').textContent = e.target.value; };
}
function myList() {
  const list = myOffs();
  modal(`<h2>나만의 장수</h2><p class="sc">통솔/무력/지력/정치 · 특기 · 이 기기에만 저장</p><div class="pick">${list.map((m, i) => `<button class="pk" data-m="e${i}"><b>★ ${esc(m.name)}</b><span>${m.lead}/${m.war}/${m.int}/${m.pol} · ${esc(m.sk)} · ${m.side === 'free' ? '재야' : '내 나라'}</span></button>`).join('') || '<p class="sc">아직 만든 장수가 없습니다.</p>'}</div>
    <div class="row">${list.length < 12 ? '<button class="act main" data-m="new">새 장수 만들기</button>' : ''}<button class="act" data-m="close">닫기</button></div>`, (b, done) => {
    const k = b.dataset.m; done('x');
    if (k === 'new') myEditor(null); else if (k[0] === 'e') myEditor(+k.slice(1));
  });
}
$('bMy').onclick = myList; myBtn();
$('cards').onclick = e => {
  const b = e.target.closest('[data-s]'); if (!b) return;
  newGame(b.dataset.s, b.dataset.f, $('cameo').checked); begin(true);
};
$('bLoad').onclick = () => { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d) { load(d); begin(false); } } catch (e) { toast('저장한 판을 불러오지 못했습니다'); } };
function begin(fresh) {
  $('title').classList.remove('on');
  V.dirtyT = V.dirtyF = true;
  const cap = capital(S.player);
  V.cam.z = Math.min(4, Math.max(1.4, Math.min(innerWidth / 420, innerHeight / 400))); // 넓고 높은 화면이면 지도를 크게
  if (cap) centerOn(CITY_HEX[cap.id]);
  refresh();
  if (!fresh) cueBack(); else { try { localStorage.setItem('donghae_lastplay', String(Date.now())); } catch (e) {} }
  if (fresh) { S.grow = null; if (typeof growthStart === 'function') growthStart(); opening(); }
}
/* 게임 플레이 추천 나레이션 (1230k, 총재 말씀 12/30 12:25~12:27. 운전·바이크 대목은 안전 때문에 뺌(「바이크는 빼」)) */
const PLAY_REC = ['게임 플레이 추천. 지휘봉을 들고 모니터 앞에 서십시오. 그리고 각종 장군의 액션과 음성으로 게임을 즐기시길 바랍니다. 마우스는 절대로 손대지 마시고 클리어하면 완벽합니다.', '산책하면서도, 버스를 타고 가면서도, 등산을 하면서도, 골프, 게이트볼, 파크골프를 치면서도, 말을 타면서도 지휘관이 될 수 있습니다. 당신이 서 있는 곳이 곧 이순신검도 사령부입니다.', '단, 골프채를 휘두르다가 옆 사람을 치시면 안 됩니다.', '무선 헤드셋을 연결하시면, 잠시 화장실에 가시는 동안에도 전투는 계속하실 수 있습니다.', '대신, 화장실에서 천하통일까지 가는 일은 없도록 해주십시오.'];
function playRec() {
  evq('🎙 게임 플레이 추천', `<div style="text-align:center;line-height:1.9">${PLAY_REC.map(s => `<p>${esc(s)}</p>`).join('')}<p class="sc">「넘겨」 하시면 바로 시작합니다. 다시 들으려면 「추천 들려줘」.</p></div>`, [{ t: '넘겨 — 시작', kw: 'ok' }]);
  Object.assign(EV[EV.length - 1], { say: PLAY_REC.join(' … '), sayFull: 1 });
}
function opening() {
  if (!window.HD_PART2) playRec();
  if (S.sid === 's660') {
    const kb = S.armies.find(a => a.f === 'baekje'); if (kb) { centerOn(kb.q); }
    evq('동해천하 — 첫 번째 이야기, 백가제해', `<p>백 개의 명문 가문이 바다를 건너 세운 나라, 백제. 바다는 백제에게 담이 아니라 길이었습니다.</p><div class="hist">${HISTORY.bgjh}</div><p class="sc">처음에는 바다 건너 우방이 보이지 않습니다. 큰일을 이룰 때마다 백제를 찾아오는 이들이 있을 것입니다.</p>`); EV[EV.length - 1].voFile = 'narr_open2'; // 이야기꾼 목소리 (소리 스레드, M5·M4 섞음)
    kingsCard();
    evq('출정 전야, 사비성 계백의 집', `<p>급보가 들어온 밤. 계백은 갑옷 끈을 동이고 가족 앞에 섰습니다.</p><div class="quote">아내: 「나라가 부르니 가십시오. 집과 아이들은 제가 지키겠습니다. 다만 반드시 돌아오십시오.」<br>계백: 「돌아오리다. 이 땅의 아이들이 웃으며 자랄 수 있도록.」</div><p>아이들은 아버지의 검집을 잠시 붙들었다가 놓았습니다. 가족은 모든 것을 받아들이고 문 앞에서 그를 배웅했습니다. 백제의 군사는 늘 부름에 응할 채비가 되어 있었고, 계백은 그 길로 황산벌로 달려갔습니다.</p><div class="hist">${HISTORY.family}</div>`);
    evq('660년 7월, 황산벌', `<p>당나라 소정방의 수군 13만이 서해를 건너 기벌포로 다가오고, 김유신이 이끄는 신라군 5만이 탄현을 넘어 황산벌로 몰려옵니다. 사비성의 운명은 <b>싸울아비 계백 오천 결사대</b>에게 달렸습니다.</p><p class="sc">지도 위 「계」 깃발이 계백의 결사대입니다. 「싸울아비」는 이 게임이 결사대를 부르는 이름입니다(옛 사서에서 확인되는 낱말은 아닙니다).</p><div class="quote" style="border-color:#2f7bff;background:linear-gradient(90deg,rgba(47,123,255,.22),rgba(47,123,255,.05))"><b style="color:#7fb0ff">푸른 악마가 온다.</b> 푸른 깃발이 황산벌을 덮고, 푸른 갑옷의 싸울아비들이 큰북을 울린다. 둥, 둥, 둥둥둥. 「백제! 백제!」 함성이 땅을 흔든다.</div><div class="quote">「옛날 월왕 구천은 오천 군사로 오나라 칠십만 대군을 깨뜨렸다. 오늘 저마다 힘써 싸워 나라의 은혜에 보답하자.」 — 결사대 앞의 계백 (『삼국사기』 계백 열전의 뜻을 옮김)</div>`, [{ t: '다음' }]);
    evq('그대라면 어찌하겠는가?', `<p>계백 장군이 대왕께 작전을 여쭙니다. 정답은 없습니다. 스스로 판단하십시오.</p>
      <p><b>A안 「결사 방어」</b> — 황산벌의 세 군영에 버티며 정면으로 맞선다. (결사대 석 달 동안 수비 1.4배)</p>
      <p><b>B안 「사비 농성과 구원 요청」</b> — 결사대를 사비성으로 물려 성벽을 높이고, 고구려에 급히 구원을 청한다. (사비 성벽 강화, 고구려군 남하)</p>
      <p><b>C안 「기벌포 선제 기습」</b> — 당군이 갯벌에 내릴 때를 노려 먼저 친다. (당 수군 병력 35% 손실, 사기 저하)</p>`, [
      { t: 'A안 결사 방어', f: () => { warDrum(); const kb = S.armies.find(a => a.f === 'baekje'); if (kb) { kb.buff = { m: 1.4, until: S.turn + 3 }; kb.morale = 100; } toast('결사대가 황산벌에 세 군영을 쳤습니다'); } },
      { t: 'B안 농성·구원 요청', f: () => { warDrum(); const kb = S.armies.find(a => a.f === 'baekje'); const sb = cityById('ungjin'); if (kb) mergeInto(kb, sb); sb.def = 999; sb.troops += 1500; const src = cityById('pyeongyang'); const offs = S.offs.filter(o => o.f === 'goguryeo' && o.city === 'pyeongyang' && o.name === '연남건'); const a = makeArmy('goguryeo', src, offs, 12000); a.dest = CITY_HEX.hanseong; a.path = findPath(a.q, a.dest) || []; a.label = '구원군'; toast('사비성 성벽을 높이고, 고구려 구원군이 한산주로 남하합니다'); } },
      { t: 'C안 기벌포 기습', f: () => { warDrum(); const t = S.armies.find(a => a.f === 'tang'); if (t) { t.troops = Math.round(t.troops * .65); t.morale = Math.max(30, t.morale - 30); } toast('갯벌에 내리던 당군이 크게 흔들렸습니다'); } },
    ]); EV[EV.length - 1].opine = opine660;
  } else if (S.sid === 's1592') {
    evq('1592년 4월, 바다를 지켜라', `<p>일본군이 부산에 상륙해 한양으로 북상하고 있습니다. 전라좌수사 <b>이순신</b>은 여수에서 수군을 정비합니다. 바다를 지키고, 그 너머 천하로 나아가십시오.</p><p class="sc">이순신의 특기 「학익」: 바다와 해안 싸움에서 크게 강해집니다.</p><div class="hist">${HISTORY.imjin}</div>`);
  } else {
    evq('189년, 동탁 입경', `<p>동탁이 낙양에 들어와 황제를 쥐고 흔듭니다. 중원이 흔들리는 지금, ${iga(esc(F(S.player).n))} 일어섭니다. 한반도를 하나로 묶고, 바다와 대륙으로 나아가십시오.</p><p class="sc">곳곳의 성에 시대를 건너온 영웅들이 재야로 숨어 있습니다. 「인재 탐색」으로 찾으십시오.</p>`);
  }
  showEvents().then(() => { refresh(); autosave(); if (typeof councilAuto === 'function') councilAuto(); });
}

/* ───────── 버튼 ───────── */
$('endt').onclick = () => endTurn();
$('zIn').onclick = () => zoomAt(innerWidth / 2, innerHeight / 2, V.cam.z * 1.3);
$('zOut').onclick = () => zoomAt(innerWidth / 2, innerHeight / 2, V.cam.z / 1.3);
(() => { const b = document.createElement('div'); b.id = 'lvBar'; b.innerHTML = '<button data-lv="sky" title="하늘에서 판세 보기">하늘</button><button data-lv="mid" title="평소 높이">중간</button><button data-lv="ground" title="땅으로, 자세히">땅</button>'; $('legend').appendChild(b); b.onclick = e => { const t = e.target.closest('[data-lv]'); if (t) goLevel(t.dataset.lv); }; })();
/* 지도 층: 1 땅(나라 색) · 2 성 · 3 군사 · 4 길(진격로) — 단추·말로 켜고 끔, 기억함 */
V.lay = (() => { try { const j = JSON.parse(localStorage.getItem('donghae_layers') || 'null'); if (j) return j; } catch (e) {} return { 1: 1, 2: 1, 3: 1, 4: 1 }; })();
const LAYN = { 1: '땅', 2: '성', 3: '군사', 4: '길' };
function layUI() { for (const b of document.querySelectorAll('#layBar button')) b.classList.toggle('on', !!V.lay[b.dataset.ly]); try { localStorage.setItem('donghae_layers', JSON.stringify(V.lay)); } catch (e) {} req(); }
function setLay(o) { Object.assign(V.lay, o); layUI(); }
(() => { const b = document.createElement('div'); b.id = 'layBar'; b.title = '지도 층 켜고 끄기'; b.innerHTML = Object.entries(LAYN).map(([k, n]) => `<button data-ly="${k}" title="${k}층 ${n} 켜기·끄기">${k} ${n}</button>`).join('');
  $('legend').appendChild(b); b.onclick = e => { const t = e.target.closest('[data-ly]'); if (!t) return; V.lay[t.dataset.ly] = V.lay[t.dataset.ly] ? 0 : 1; layUI(); }; layUI(); })();
$('zHome').onclick = () => { const c = S && capital(S.player); if (c) centerOn(CITY_HEX[c.id]); };
// 단축키: 창이 떠 있으면 숫자=그 번호 고르기, Enter·Space=첫 단추 / 지도에선 Space·Enter=한 달 진행, M=마이크, R=참모 보고, H=본성
addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('input,textarea')) return;
  if ($('modal').classList.contains('on')) {
    const opts = [...$('mbox').querySelectorAll('[data-m]')].filter(b => !b.disabled);
    if (/^[1-9]$/.test(e.key) && opts[+e.key - 1]) { e.preventDefault(); opts[+e.key - 1].click(); }
    else if ((e.key === 'Enter' || e.key === ' ') && opts.length) { e.preventDefault(); ($('mbox').querySelector('.main[data-m]') || opts[0]).click(); }
    e.stopImmediatePropagation(); return;
  }
  if (!S || $('title').classList.contains('on')) return;
  if (e.key === ' ') { e.preventDefault(); endTurn(); }
  if (e.key === 'm' || e.key === 'M') micClick();
  if (e.key === 'r' || e.key === 'R') staffOpen('rep');
  if (e.key === 'h' || e.key === 'H') $('zHome').click();
}, true);
addEventListener('keydown', e => { if ($('modal').classList.contains('on') || !S || $('title').classList.contains('on')) return; if (e.key === 'Enter') endTurn(); if (e.key === '+') $('zIn').click(); if (e.key === '-') $('zOut').click(); });
addEventListener('resize', resize);

/* ───────── 그래픽 견본: 문명5풍 지도 (proto-graphics) ─────────
   - 땅·바다가 자연스럽게 이어지는 바탕(낮은 해상도에서 섞고 빛·그늘을 넣어 늘림)
   - 그 위에 작은 나무·산봉우리·언덕·풀·물결을 촘촘히 (칸 경계는 희미하게, 바다에도 희미한 육각)
   - 성 둘레: 개간 세 단계(빈 들 → 논밭 → 황금 들판), 초가 마을, 성과 성을 잇는 길, 땅 높이에서 일하는 백성
   - 병종 그림: 검병·창병·궁병·기병 (그림만, 규칙은 그대로)
   그림은 모두 이 파일에서 직접 그린 도형입니다. 다른 게임의 그림·모델·소리를 가져오지 않았습니다. */
const GFX = { old: (() => { try { return localStorage.getItem('donghae_oldmap') === '1'; } catch (e) { return false; } })(), KT: innerWidth >= 1100 ? 1.7 : 1.3, B: innerWidth >= 1100 ? 1.4 : 1.1, /* 1229x 새 지도(105×86)는 옛 판보다 커서 큰 그림판이 PC 그래픽 메모리를 넘겨 하늘·중간 높이 지도·작은 지도가 까맣게 됨 → 그림판 크기를 줄임 */ base: null, dev: null, ground: null, ver: 0, gTimer: 0, ms: {} };
const KT = GFX.KT;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function rgbOf(c) { if (c[0] === '#') { const n = parseInt(c.length === 4 ? c.slice(1).replace(/./g, '$&$&') : c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; } const m = c.match(/\d+/g); return m ? m.slice(0, 3).map(Number) : [128, 128, 128]; }
function tone(c, k) { const [r, g, b] = rgbOf(c); const f = v => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k)))); return `rgb(${f(r)},${f(g)},${f(b)})`; }
// 3번 상자 흐림 = 가우스 흐림 근사 (한 채널)
// 빠른 값 잡음 (표 찾기): 픽셀마다 sin 을 부르지 않게
const NZT = (() => { const t = new Float32Array(65536); let a = 1234567; for (let i = 0; i < t.length; i++) { a = (a * 1103515245 + 12345) & 0x7fffffff; t[i] = a / 0x7fffffff; } return t; })();
function fnoise(x, y) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const h = (a, b) => NZT[((a & 255) << 8) | (b & 255)]; return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v; }
function blur1(src, w, h, r) {
  r = Math.max(1, Math.round(r)); let a = src, b = new Float32Array(src.length); const iv = 1 / (2 * r + 1);
  const H = (s, d) => { for (let y = 0; y < h; y++) { const o = y * w; let acc = 0; for (let k = -r; k <= r; k++) acc += s[o + Math.min(w - 1, Math.max(0, k))]; for (let x = 0; x < w; x++) { d[o + x] = acc * iv; acc += s[o + Math.min(w - 1, x + r + 1)] - s[o + Math.max(0, x - r)]; } } };
  const Vt = (s, d) => { for (let x = 0; x < w; x++) { let acc = 0; for (let k = -r; k <= r; k++) acc += s[Math.min(h - 1, Math.max(0, k)) * w + x]; for (let y = 0; y < h; y++) { d[y * w + x] = acc * iv; acc += s[Math.min(h - 1, y + r + 1) * w + x] - s[Math.max(0, y - r) * w + x]; } } };
  for (let p = 0; p < 3; p++) { H(a, b); Vt(b, a); }
  return a;
}
// 땅 바탕색 (문명5처럼 밝고 따뜻하게, 우리 땅 빛깔로)
const LCOL = { 2: [150, 166, 92], 3: [92, 126, 66], 4: [134, 120, 96], 5: [176, 170, 104], 6: [158, 142, 102] };
const HGT = { 2: .06, 3: .2, 4: 1, 5: .08, 6: .48 };
function landCol(i) { const t = T[i]; let [r, g, b] = LCOL[t]; const n = (hash(i * 3.7) - .5) * 10 + (vnoise(lonOf(i) * .7, latOf(i) * .7) - .5) * 16; const la = latOf(i);
  if (la > 40) { r += 4; g += 2; b += 6; } if (la < 27) { r -= 8; g += 6; b -= 6; }
  return [r + n, g + n, b + n * .6]; }
function buildBase() {
  const t0 = performance.now(), B = GFX.B, W = Math.ceil(WW * B), H = Math.ceil(WH * B), n = W * H;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true });
  const grab = (fn, ch) => { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.setTransform(B, 0, 0, B, 0, 0); fn(); const d = g.getImageData(0, 0, W, H).data; const out = ch.map(() => new Float32Array(n)); for (let p = 0, q = 0; p < n; p++, q += 4) for (let k = 0; k < ch.length; k++) out[k][p] = d[q + ch[k]] / 255; return out; };
  // ① 땅 색 (바닷가 칸에는 옆 땅 색을 채워 흐릴 때 바다색이 번지지 않게)
  const [lr, lg, lb] = grab(() => { for (let i = 0; i < N; i++) { let col = null; if (T[i] >= 2) col = landCol(i); else { const j = NBS[i].find(j => T[j] >= 2); if (j != null) col = landCol(j); } if (!col) continue; g.fillStyle = `rgb(${col[0] | 0},${col[1] | 0},${col[2] | 0})`; hexPath(g, cx(i), cy(i), R + .8); g.fill(); } }, [0, 1, 2]);
  // ② 땅 가리개·높이·물 깊이
  const [mk, hg, dp] = grab(() => { for (let i = 0; i < N; i++) { const t = T[i]; const h = t >= 2 ? Math.min(1, HGT[t] + (hash(i * 5.3) - .5) * .16) : 0; const d = t >= 2 ? 1 : LDIST[i] === 1 ? .78 : LDIST[i] === 2 ? .5 : LDIST[i] === 3 ? .3 : 0;
    g.fillStyle = `rgb(${t >= 2 ? 255 : 0},${h * 255 | 0},${d * 255 | 0})`; hexPath(g, cx(i), cy(i), R + .8); g.fill(); } }, [0, 1, 2]);
  const L = [blur1(lr, W, H, R * .42 * B), blur1(lg, W, H, R * .42 * B), blur1(lb, W, H, R * .42 * B)];
  const M = blur1(mk, W, H, R * .34 * B), HG = blur1(hg, W, H, R * .5 * B), D = blur1(dp, W, H, R * 1.1 * B);
  const img = g.createImageData(W, H), o = img.data, K = 3.2 * R * B / 12;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = y * W + x, q = p * 4, wx = x / B, wy = y / B;
    const m = M[p] + (fnoise(wx * .09, wy * .09) - .5) * .16 + (fnoise(wx * .35, wy * .35) - .5) * .06;
    const gr = (NZT[p & 65535] - .5) * 7;
    // 바다: 깊은 남색 → 얕은 청록
    const d = D[p], sh = smooth(.3, .47, m);
    let r = 16 + d * 38 + sh * 40, gg = 44 + d * 80 + sh * 52, b = 74 + d * 70 + sh * 26;
    const foam = smooth(.38, .44, m) * (1 - smooth(.46, .49, m)); r += foam * 150; gg += foam * 140; b += foam * 120;
    const a = smooth(.47, .52, m);
    if (a > 0) {
      const hx = HG[Math.min(p + 1, n - 1)] - HG[Math.max(p - 1, 0)], hy = HG[Math.min(p + W, n - 1)] - HG[Math.max(p - W, 0)];
      const shade = Math.max(.55, Math.min(1.45, 1 + (-hx - hy * 1.1) * K * 6)) * (1 - HG[p] * .06);
      let lr2 = L[0][p] * 255, lg2 = L[1][p] * 255, lb2 = L[2][p] * 255;
      const beach = (1 - smooth(.52, .58, m)) * (1 - smooth(.25, .5, HG[p])); // 모래톱 (산 아래엔 없음)
      lr2 += (214 - lr2) * beach * .75; lg2 += (198 - lg2) * beach * .75; lb2 += (150 - lb2) * beach * .75;
      r = r * (1 - a) + lr2 * shade * a; gg = gg * (1 - a) + lg2 * shade * a; b = b * (1 - a) + lb2 * shade * a;
    }
    o[q] = r + gr; o[q + 1] = gg + gr; o[q + 2] = b + gr; o[q + 3] = 255;
  }
  g.setTransform(1, 0, 0, 1, 0, 0); g.putImageData(img, 0, 0);
  GFX.base = c; GFX.ms.base = Math.round(performance.now() - t0);
}
/* ── 작은 그림들 (세계 좌표, R=12 칸 기준) ── */
function gTree(g, x, y, s, kind) { // kind 0 활엽 1 침엽
  if (kind) { g.fillStyle = '#3b2a1a'; g.fillRect(x - s * .08, y - s * .3, s * .16, s * .34); g.fillStyle = '#2c5530'; g.beginPath(); g.moveTo(x - s * .5, y - s * .25); g.lineTo(x, y - s * 1.6); g.lineTo(x + s * .5, y - s * .25); g.fill(); g.fillStyle = '#3e7442'; g.beginPath(); g.moveTo(x - s * .38, y - s * .7); g.lineTo(x, y - s * 1.75); g.lineTo(x + s * .1, y - s * .7); g.fill(); g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.moveTo(x, y - s * 1.6); g.lineTo(x + s * .5, y - s * .25); g.lineTo(x + s * .05, y - s * .25); g.fill(); return; }
  g.fillStyle = '#4a3420'; g.fillRect(x - s * .07, y - s * .45, s * .14, s * .5);
  g.fillStyle = '#3d6e34'; g.beginPath(); g.arc(x, y - s * .85, s * .5, 0, 7); g.fill();
  g.fillStyle = '#5a9146'; g.beginPath(); g.arc(x - s * .15, y - s * 1.0, s * .3, 0, 7); g.fill();
  g.fillStyle = 'rgba(0,0,0,.16)'; g.beginPath(); g.arc(x + s * .12, y - s * .78, s * .4, -.9, 2.2); g.fill();
}
function gPeak(g, x, y, s, snow, rock) {
  g.fillStyle = 'rgba(30,20,10,.22)'; g.beginPath(); g.moveTo(x - s * .2, y); g.lineTo(x + s * .9, y - s * .1); g.lineTo(x + s * 1.3, y + s * .15); g.lineTo(x - s * .1, y + s * .18); g.fill();
  g.fillStyle = rock ? '#8d7c62' : '#7c6c52'; g.beginPath(); g.moveTo(x - s * .85, y); g.lineTo(x - s * .05, y - s * 1.25); g.lineTo(x + s * .85, y); g.closePath(); g.fill();
  g.fillStyle = rock ? '#b5a382' : '#a8956f'; g.beginPath(); g.moveTo(x - s * .85, y); g.lineTo(x - s * .05, y - s * 1.25); g.lineTo(x - s * .12, y - s * .5); g.lineTo(x - s * .3, y); g.closePath(); g.fill();
  g.fillStyle = '#5c4e3a'; g.beginPath(); g.moveTo(x - s * .05, y - s * 1.25); g.lineTo(x + s * .85, y); g.lineTo(x + s * .25, y); g.lineTo(x + s * .12, y - s * .55); g.closePath(); g.fill();
  if (snow) { g.fillStyle = '#f1ede4'; g.beginPath(); g.moveTo(x - s * .3, y - s * .85); g.lineTo(x - s * .05, y - s * 1.25); g.lineTo(x + s * .28, y - s * .82); g.lineTo(x + s * .1, y - s * .9); g.lineTo(x - s * .05, y - s * .78); g.lineTo(x - s * .18, y - s * .92); g.closePath(); g.fill(); g.fillStyle = 'rgba(120,130,150,.35)'; g.beginPath(); g.moveTo(x - s * .05, y - s * 1.25); g.lineTo(x + s * .28, y - s * .82); g.lineTo(x + s * .1, y - s * .9); g.closePath(); g.fill(); }
}
function gHill(g, x, y, s) {
  g.fillStyle = 'rgba(40,30,10,.2)'; g.beginPath(); g.ellipse(x + s * .25, y + s * .05, s * 1.05, s * .3, 0, 0, 7); g.fill();
  g.fillStyle = '#a99366'; g.beginPath(); g.moveTo(x - s, y); g.quadraticCurveTo(x - s * .2, y - s * 1.05, x + s * .9, y); g.fill();
  g.fillStyle = '#c4ad7c'; g.beginPath(); g.moveTo(x - s, y); g.quadraticCurveTo(x - s * .45, y - s * .9, x - s * .05, y - s * .5); g.quadraticCurveTo(x - s * .4, y - s * .2, x - s * .5, y); g.fill();
}
function gTuft(g, x, y, s, col) { g.strokeStyle = col; g.lineWidth = s * .12; g.beginPath(); g.moveTo(x - s * .25, y); g.lineTo(x - s * .4, y - s * .5); g.moveTo(x, y); g.lineTo(x, y - s * .65); g.moveTo(x + s * .25, y); g.lineTo(x + s * .4, y - s * .5); g.stroke(); }
function gHouse(g, x, y, s, giwa) { // 초가(둥근 짚 지붕) 또는 기와
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x + s * .2, y + s * .1, s * .9, s * .25, 0, 0, 7); g.fill();
  g.fillStyle = '#e6dcc4'; g.fillRect(x - s * .6, y - s * .55, s * 1.2, s * .6); g.fillStyle = '#6a5038'; g.fillRect(x - s * .12, y - s * .4, s * .24, s * .45);
  if (giwa) { g.fillStyle = '#3f444d'; g.beginPath(); g.moveTo(x - s * .95, y - s * .5); g.quadraticCurveTo(x - s * .55, y - s * .62, x - s * .45, y - s * 1.0); g.lineTo(x + s * .45, y - s * 1.0); g.quadraticCurveTo(x + s * .55, y - s * .62, x + s * .95, y - s * .5); g.closePath(); g.fill(); }
  else { g.fillStyle = '#c9a65e'; g.beginPath(); g.ellipse(x, y - s * .6, s * .85, s * .42, 0, Math.PI, 0); g.fill(); g.fillStyle = 'rgba(90,60,20,.35)'; g.beginPath(); g.ellipse(x + s * .2, y - s * .6, s * .6, s * .3, 0, Math.PI * 1.5, 0); g.fill(); }
}
function inHex(i, k) { // 칸 안의 고른 점들 (겹침 줄인 무작위)
  const x0 = cx(i), y0 = cy(i), pts = [];
  for (let j = 0, tries = 0; pts.length < k && tries < k * 6; tries++, j++) { const a = hash(i * 17.3 + j * 3.1) * 2 - 1, b = hash(i * 7.9 + j * 5.7) * 2 - 1; const x = x0 + a * R * .86, y = y0 + b * R * .8;
    if (Math.abs(a) * .5 + Math.abs(b) * .866 > .86 * .95 && Math.abs(b) > .5) continue; if (pts.some(p => (p[0] - x) ** 2 + (p[1] - y) ** 2 < (R * .17) ** 2)) continue; pts.push([x, y, hash(i * 2.3 + j)]); }
  return pts.sort((p, q) => p[1] - q[1]);
}
function paintHex(g, i, lvl) {
  const t = T[i], la = latOf(i), x0 = cx(i), y0 = cy(i);
  if (HEX_CITY[i] >= 0 && t >= 2) return; // 성 자리는 성 그림이 차지
  if (t === 3) { const pts = inHex(i, lvl > 1 ? 30 : 20), con = la > 38;
    g.fillStyle = 'rgba(20,40,10,.25)'; for (const [x, y, h] of pts) { const s = 1.5 + h * .9; g.beginPath(); g.ellipse(x + s * .4, y, s * .55, s * .2, 0, 0, 7); g.fill(); }
    for (const [x, y, h] of pts) gTree(g, x, y, 1.5 + h * .9, con ? h < .8 : h < .25); return; }
  if (t === 4) { const k = lvl > 1 ? 6 : 5; const pk = [];
    for (let j = 0; j < k; j++) pk.push([x0 + (hash(i * 3 + j) - .5) * R * 1.25, y0 + (hash(i * 5 + j * 2) - .35) * R * .95, 3.2 + hash(i * 7 + j) * 3.4]);
    pk.sort((p, q) => p[1] - q[1]); for (const [x, y, s] of pk) gPeak(g, x, y, s, la > 35.5 || s > 5.8, la < 30);
    if (lvl > 1) for (const [x, y] of inHex(i, 6)) if (hash(x * y) > .55) gTree(g, x, y + 2, 1.1, 1); return; }
  if (t === 6) { const pts = inHex(i, 6); for (const [x, y, h] of pts.slice(0, 5)) gHill(g, x, y + 1, 2.4 + h * 1.6); for (const [x, y, h] of inHex(i + 9999, 10)) if (h > .5) gTuft(g, x, y, 1.1, 'rgba(110,100,60,.75)'); return; }
  if (t === 2 || t === 5) { const pts = inHex(i, lvl > 1 ? 22 : 14);
    for (const [x, y, h] of pts) { if (h < .1 && t === 2) gTree(g, x, y, 1.3 + h * 4, la > 38 ? 1 : 0); else if (h < .16) { g.fillStyle = t === 5 ? 'rgba(120,110,70,.6)' : 'rgba(70,96,46,.65)'; g.beginPath(); g.ellipse(x, y, 1.1, .6, 0, 0, 7); g.fill(); } else gTuft(g, x, y, .9 + h * .5, t === 5 ? 'rgba(128,118,64,.8)' : 'rgba(78,112,52,.8)'); }
    return; }
  if (t <= 1) { // 바다: 옅은 빛 얼룩 + 짧고 가는 물마루 여러 개(얕은 바다·물가일수록 많이)
    const near = LDIST[i] === 1, k = t === 1 ? (near ? 9 : 6) : 4;
    if (lvl > 1) { g.fillStyle = t === 1 ? 'rgba(150,210,235,.07)' : 'rgba(110,160,210,.05)'; for (let j = 0; j < 2; j++) { g.beginPath(); g.ellipse(x0 + (hash(i * 2.9 + j) - .5) * R, y0 + (hash(i * 3.7 + j) - .5) * R * .9, R * (.25 + hash(i + j) * .25), R * .12, 0, 0, 7); g.fill(); } }
    for (let j = 0; j < k; j++) { if (hash(i * 9.1 + j) > .8) continue;
      const x = x0 + (hash(i * 4.1 + j) - .5) * R * 1.4, y = y0 + (hash(i * 6.3 + j) - .5) * R * 1.3, L = 1 + hash(i * 1.7 + j * 3) * 2.2, a = (t === 1 ? .22 : .12) + hash(j * 5 + i) * .14;
      g.strokeStyle = `rgba(215,240,252,${a})`; g.lineWidth = .3 + hash(i + j * 7) * .2; g.beginPath(); g.moveTo(x - L, y + .25); g.quadraticCurveTo(x, y - .7, x + L, y + .25); g.stroke();
      if (lvl > 1 && hash(i * 2.3 + j) > .6) { g.fillStyle = `rgba(255,255,255,${a + .1})`; g.beginPath(); g.arc(x + L * .2, y - .35, .18, 0, 7); g.fill(); } } }
}
function paintRivers(g, w, hi) {
  const curve = pts => { g.beginPath(); const P = pts.map(([lo, la]) => [lx(lo), ly(la)]); g.moveTo(...P[0]); for (let k = 1; k < P.length - 1; k++) g.quadraticCurveTo(P[k][0], P[k][1], (P[k][0] + P[k + 1][0]) / 2, (P[k][1] + P[k + 1][1]) / 2); g.lineTo(...P[P.length - 1]); };
  g.lineCap = 'round'; g.lineJoin = 'round';
  if (hi) { for (const pts of RIVERS.concat(RIVERS_ART)) { curve(pts); g.strokeStyle = 'rgba(10,25,40,.55)'; g.lineWidth = 4 * w; g.stroke(); g.strokeStyle = '#58b3ee'; g.lineWidth = 2.4 * w; g.stroke(); g.strokeStyle = 'rgba(220,245,255,.8)'; g.lineWidth = .7 * w; g.stroke(); } return; }
  for (const pts of RIVERS.concat(RIVERS_ART)) { curve(pts); g.strokeStyle = 'rgba(60,70,40,.35)'; g.lineWidth = 3.4 * w; g.stroke(); g.strokeStyle = '#3f86b4'; g.lineWidth = 2.2 * w; g.stroke(); g.strokeStyle = 'rgba(170,220,245,.55)'; g.lineWidth = .6 * w; g.stroke(); }
}
function paintGrid(g, list) {
  g.lineWidth = .45; g.strokeStyle = 'rgba(255,250,225,.11)'; g.beginPath(); for (const i of list) if (T[i] >= 2) { hexPathAdd(g, cx(i), cy(i), R - .2); } g.stroke();
  g.strokeStyle = 'rgba(190,230,255,.12)'; g.beginPath(); for (const i of list) if (T[i] < 2) { hexPathAdd(g, cx(i), cy(i), R - .2); } g.stroke();
}
function hexPathAdd(c, x, y, r) { for (let k = 0; k < 6; k++) { const a = Math.PI / 180 * (60 * k - 30); const px = x + r * Math.cos(a), py = y + r * Math.sin(a); k ? c.lineTo(px, py) : c.moveTo(px, py); } c.closePath(); }
function renderTerrain() {
  if (GFX.old) { GFX.small = null; GFX.dev = null; return renderTerrain_old(); }
  if (!GFX.base) buildBase();
  const t0 = performance.now();
  const c = document.createElement('canvas'); c.width = Math.ceil(WW * KT); c.height = Math.ceil(WH * KT); const g = c.getContext('2d'); g.scale(KT, KT);
  g.imageSmoothingQuality = 'high'; g.drawImage(GFX.base, 0, 0, WW, WH);
  const all = []; for (let i = 0; i < N; i++) all.push(i);
  paintGrid(g, all);
  for (let i = 0; i < N; i++) if (T[i] < 2) paintHex(g, i, 1);
  for (let i = 0; i < N; i++) if (T[i] >= 2) paintHex(g, i, 1);
  paintRivers(g, 1); /* 1230s 땅 칸이 강을 덮어 강이 사라졌음 → 땅 위에 그림 */
  TER = c; GFX.ms.ter = Math.round(performance.now() - t0);
  try { c.addEventListener('contextrestored', terRedo); } catch (e) {}
}
/* 1229x 그림판이 지워졌으면(그래픽 메모리 부족·절전 뒤) 다시 그린다: 30초마다 한 점만 확인 */
function terRedo() { try { GFX.small = null; renderTerrain(); if (typeof renderDev === 'function') renderDev(); if (typeof MINI !== 'undefined') MINI.dirty = true; req(); } catch (e) {} }
function terLost(cv) { try { if (!cv) return false; const g = cv.getContext('2d'); if (g.isContextLost && g.isContextLost()) return true; const d = g.getImageData(cv.width >> 1, cv.height >> 1, 1, 1).data; return d[3] === 0; } catch (e) { return false; } }
setInterval(() => { if (document.hidden || !TER || GFX.old) return; if (terLost(TER) || terLost(GFX.small)) { GFX.lostN = (GFX.lostN || 0) + 1; terRedo(); } }, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && TER && !GFX.old && (terLost(TER) || terLost(GFX.small))) terRedo(); });
/* ── 개간: 성 둘레 칸의 논밭·마을·길·백성 ── */
function devStage(c) { return c.agri < 380 ? 0 : c.agri < 560 ? 1 : 2; } // 0 빈 들(개간 중) 1 논밭 2 황금 들판
function devHexes(c) {
  const ci = CITY_HEX[c.id], want = Math.min(7, 2 + Math.floor(c.agri / 110));
  const ring = []; for (const j of NBS[ci]) if (T[j] === 2 || T[j] === 5) ring.push(j);
  if (ring.length < want) for (const j of NBS[ci]) for (const k of NBS[j]) if (k !== ci && !ring.includes(k) && (T[k] === 2 || T[k] === 5) && HEX_CITY[k] < 0 && hdist(k, ci) === 2) ring.push(k);
  return ring.filter(j => HEX_CITY[j] < 0).sort((a, b) => hdist(a, ci) - hdist(b, ci) || hash(a) - hash(b)).slice(0, want);
}
function paintFields(g, i, st, seed) { // 칸 하나에 논밭 뙈기 몇 묶음 (방향·크기 제각각, 사이사이 풀밭)
  const x0 = cx(i), y0 = cy(i), H = j => hash(i * 31.7 + j * 7.3 + seed * 13.1);
  g.save(); hexPath(g, x0, y0, R * .9); g.clip();
  const np = st === 0 ? 2 : 4;
  for (let j = 0; j < np; j++) {
    const px = x0 + (H(j) - .5) * R * 1.0, py = y0 + (H(j + 10) - .5) * R * .9, w = R * (st === 0 ? .45 : .6) * (.8 + H(j + 20) * .5), h = R * (st === 0 ? .35 : .45) * (.8 + H(j + 30) * .5);
    const pw = 1.9 + H(j + 40) * 1.2, ph = 1.3 + H(j + 50) * .8;
    g.save(); g.translate(px, py); g.rotate((H(j + 60) - .5) * 1.4);
    g.fillStyle = 'rgba(70,60,30,.35)'; g.fillRect(-w - .3, -h - .3, w * 2 + .6, h * 2 + .6);
    for (let yy = -h; yy < h - .3; yy += ph) for (let xx = -w; xx < w - .3; xx += pw) {
      const q = hash(i * 3.1 + xx * 5.3 + yy * 9.7 + j); if (q > .93) continue;
      const fw = Math.min(pw, w - xx) - .3, fh = Math.min(ph, h - yy) - .3; if (fw < .5 || fh < .5) continue;
      let col;
      if (st === 0) col = q < .5 ? '#8c6c46' : q < .8 ? '#9d7d52' : '#7d8c4a'; // 막 일군 흙밭
      else if (st === 1) col = q < .45 ? '#76a64c' : q < .75 ? '#8cb65a' : q < .9 ? '#6a9a62' : '#6d9c96'; // 푸른 논밭 (물 댄 논 조금)
      else col = q < .5 ? '#d9b246' : q < .8 ? '#e6c75e' : q < .9 ? '#c79a35' : '#a8b04c'; // 황금 들판
      g.fillStyle = col; g.fillRect(xx, yy, fw, fh);
      g.strokeStyle = st === 0 ? 'rgba(60,40,20,.4)' : st === 1 ? 'rgba(40,80,30,.35)' : 'rgba(140,100,20,.45)'; g.lineWidth = .13; g.beginPath();
      if (st === 0) for (let r2 = .4; r2 < fh; r2 += .45) { g.moveTo(xx + .2, yy + r2); g.lineTo(xx + fw - .2, yy + r2); }
      else for (let r2 = .35; r2 < fw; r2 += .42) { g.moveTo(xx + r2, yy + .2); g.lineTo(xx + r2, yy + fh - .2); }
      g.stroke();
      if (col === '#6d9c96') { g.fillStyle = 'rgba(225,245,255,.4)'; g.fillRect(xx + .3, yy + .3, fw * .5, .25); }
    }
    g.restore();
  }
  g.restore();
}
function cityRoads() { // 같은 나라 가까운 성끼리 길 (땅 위 칸 줄)
  const out = [];
  for (const a of S.cities) for (const b of S.cities) { if (!a.owner || a.owner !== b.owner || a.k >= b.k) continue; const ia = CITY_HEX[a.id], ib = CITY_HEX[b.id], d = hdist(ia, ib); if (d > 7) continue;
    const path = landLine(ia, ib); if (path) out.push(path); }
  return out;
}
function landLine(a, b) { // 두 칸 사이 땅 위 최단 줄 (바다·산 피함, 짧게만)
  const prev = new Map([[a, -1]]), q = [a];
  for (let h = 0; h < q.length && q.length < 900; h++) { const i = q[h]; if (i === b) break; for (const j of NBS[i]) if (!prev.has(j) && T[j] >= 2 && T[j] !== 4 && hdist(j, b) <= hdist(a, b) + 1) { prev.set(j, i); q.push(j); } }
  if (!prev.has(b)) return null; const p = []; for (let i = b; i !== -1; i = prev.get(i)) p.push(i); return p.reverse();
}
function paintRoads(g, roads, w) {
  const curve = P => { g.beginPath(); g.moveTo(cx(P[0]), cy(P[0])); for (let k = 1; k < P.length - 1; k++) g.quadraticCurveTo(cx(P[k]), cy(P[k]), (cx(P[k]) + cx(P[k + 1])) / 2, (cy(P[k]) + cy(P[k + 1])) / 2); g.lineTo(cx(P[P.length - 1]), cy(P[P.length - 1])); };
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const P of roads) { curve(P); g.strokeStyle = 'rgba(70,50,25,.45)'; g.lineWidth = 2.1 * w; g.stroke(); g.strokeStyle = '#b89a68'; g.lineWidth = 1.3 * w; g.stroke(); g.strokeStyle = 'rgba(240,220,170,.45)'; g.lineWidth = .35 * w; g.setLineDash([.9 * w, 1.2 * w]); g.stroke(); g.setLineDash([]); }
}
function paintVillage(g, i, c, giwa) { const pts = inHex(i + 77777, 4); for (const [x, y, h] of pts.slice(0, 2 + (c.comm > 380 ? 1 : 0))) { gHouse(g, x, y, 1.5, giwa && h > .5); if (h > .4) gTree(g, x + 2, y + .5, 1.2, 0); } }
// 일하는 백성 (땅 높이에서만): 0 소 끌고 밭 가는 농부, 1 모 심는 사람, 2 낫으로 벼 베는 사람, 3 길 닦는 사람
function gWorker(g, x, y, s, job) {
  g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(x + s * .1, y + s * .02, s * .32, s * .1, 0, 0, 7); g.fill();
  if (job === 0) { // 소와 쟁기
    const ox = x - s * 1.0; g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(ox + s * .1, y + s * .02, s * .6, s * .12, 0, 0, 7); g.fill();
    g.fillStyle = '#7a4e2a'; g.beginPath(); g.ellipse(ox, y - s * .42, s * .5, s * .24, 0, 0, 7); g.fill(); g.fillRect(ox - s * .62, y - s * .58, s * .24, s * .22);
    g.strokeStyle = '#4a2e18'; g.lineWidth = s * .08; g.beginPath(); for (const k of [-.3, -.1, .15, .35]) { g.moveTo(ox + k * s, y - s * .25); g.lineTo(ox + k * s, y); } g.stroke();
    g.strokeStyle = '#d8cfb8'; g.lineWidth = s * .05; g.beginPath(); g.moveTo(ox - s * .6, y - s * .6); g.lineTo(ox - s * .7, y - s * .75); g.stroke();
    g.strokeStyle = '#5a4026'; g.lineWidth = s * .06; g.beginPath(); g.moveTo(ox + s * .45, y - s * .4); g.lineTo(x - s * .15, y - s * .3); g.lineTo(x - s * .05, y); g.stroke(); }
  const bend = job === 1 || job === 2 ? .3 : 0;
  g.strokeStyle = '#3a2c1c'; g.lineWidth = s * .1; g.beginPath(); g.moveTo(x - s * .08, y); g.lineTo(x - s * .05, y - s * .38); g.moveTo(x + s * .1, y); g.lineTo(x + s * .06, y - s * .38); g.stroke();
  g.fillStyle = '#ece4d0'; g.beginPath(); g.moveTo(x - s * .18, y - s * .36); g.lineTo(x + s * .2, y - s * .36); g.lineTo(x + s * .16 + bend * s, y - s * .85 + bend * s * .3); g.lineTo(x - s * .14 + bend * s, y - s * .85 + bend * s * .3); g.closePath(); g.fill();
  const hx = x + bend * s * 1.1, hy = y - s * 1.0 + bend * s * .45;
  g.fillStyle = '#d9b48a'; g.beginPath(); g.arc(hx, hy, s * .13, 0, 7); g.fill();
  g.fillStyle = '#c9a65e'; g.beginPath(); g.ellipse(hx, hy - s * .06, s * .26, s * .08, 0, 0, 7); g.fill(); // 삿갓
  g.strokeStyle = '#6a4a2a'; g.lineWidth = s * .06; g.beginPath();
  if (job === 2) { g.moveTo(hx + s * .1, hy + s * .2); g.lineTo(hx + s * .35, hy + s * .55); g.stroke(); g.fillStyle = '#d7b043'; g.fillRect(x - s * .7, y - s * .45, s * .22, s * .45); }
  else if (job === 3) { g.moveTo(x + s * .15, y - s * .7); g.lineTo(x + s * .55, y); g.stroke(); g.fillStyle = '#9a7a50'; g.beginPath(); g.ellipse(x + s * .75, y - s * .05, s * .25, s * .1, 0, 0, 7); g.fill(); }
  else if (job === 1) { g.moveTo(hx + s * .05, hy + s * .2); g.lineTo(hx + s * .2, y); g.stroke(); g.fillStyle = '#6f9e48'; for (const k of [.3, .55]) g.fillRect(x + s * k, y - s * .12, s * .05, s * .14); }
  else { g.stroke(); }
}
function paintDev(g, region, lvl) { // region: null=전체, 아니면 [x0,y0,x1,y1]
  const inR = i => !region || (cx(i) > region[0] - R * 2 && cx(i) < region[2] + R * 2 && cy(i) > region[1] - R * 2 && cy(i) < region[3] + R * 2);
  const roads = cityRoads().filter(P => P.some(inR));
  for (const c of S.cities) { if (!c.owner) continue; const st = devStage(c);
    for (const [n, i] of devHexes(c).entries()) if (inR(i)) { paintFields(g, i, st, n); if (n % 3 === 0) paintVillage(g, i, c, devStage(c) === 2); } }
  paintRoads(g, roads, lvl > 1 ? .9 : 1);
  if (lvl > 1) { // 일하는 백성
    for (const c of S.cities) { if (!c.owner) continue; const st = devStage(c);
      for (const [n, i] of devHexes(c).entries()) if (inR(i)) { const pts = inHex(i + 5555, 3); for (const [k, [x, y]] of pts.slice(0, n < 2 ? 2 : 1).entries()) gWorker(g, x, y, 2.3, st === 0 ? (k ? 1 : 0) : st === 1 ? (k ? 0 : 1) : 2); } }
    for (const P of roads) for (const [k, i] of P.entries()) if (inR(i) && k > 0 && k < P.length - 1 && hash(i * 4.4) > .72) gWorker(g, cx(i) + 2.2, cy(i) - 1.2, 2.2, 3);
  }
}
function renderDev() {
  if (GFX.old) return;
  if (!S) return; const t0 = performance.now();
  const c = GFX.dev && GFX.dev.width === Math.ceil(WW * KT) ? GFX.dev : document.createElement('canvas'); c.width = Math.ceil(WW * KT); c.height = Math.ceil(WH * KT);
  const g = c.getContext('2d'); g.setTransform(KT, 0, 0, KT, 0, 0); g.clearRect(0, 0, WW, WH); paintDev(g, null, 1);
  GFX.dev = c; GFX.ver++; GFX.ms.dev = Math.round(performance.now() - t0);
  // 하늘 높이용 작은 판(바탕+개간 합본): 큰 그림을 매번 줄여 그리지 않게
  const sm = GFX.small || document.createElement('canvas'); sm.width = Math.ceil(WW * 1.1); sm.height = Math.ceil(WH * 1.1); const g2 = sm.getContext('2d'); g2.imageSmoothingQuality = 'high'; g2.drawImage(TER, 0, 0, sm.width, sm.height); g2.drawImage(c, 0, 0, sm.width, sm.height); GFX.small = sm;
}
function drawTerrainLayer() { if (GFX.old) { ctx.drawImage(TER, 0, 0, WW, WH); return; } if (GFX.small && V.cam.z * DPR <= 1.8) ctx.drawImage(GFX.small, 0, 0, WW, WH); else { ctx.drawImage(TER, 0, 0, WW, WH); if (GFX.dev) ctx.drawImage(GFX.dev, 0, 0, WW, WH); } }
/* ── 땅 높이: 보이는 곳만 화면 해상도로 새로 그려 두고 끌 때는 붙여 쓴다 ── */
function drawGround() {
  if (GFX.old) return drawGround_old();
  const z = V.cam.z * DPR, [ax, ay] = s2w(0, 0), [bx, by] = s2w(innerWidth, innerHeight), G = GFX.ground;
  const fits = G && G.ver === GFX.ver && G.x0 <= ax && G.y0 <= ay && G.x1 >= bx && G.y1 >= by;
  if (!(fits && G.z === z)) {
    if (fits || (G && G.ver === GFX.ver && G.x0 < bx && G.x1 > ax && G.y0 < by && G.y1 > ay)) { clearTimeout(GFX.gTimer); GFX.gTimer = setTimeout(() => { buildGround(); req(); }, fits ? 160 : 60); }
    else buildGround();
  }
  const H = GFX.ground; if (H) ctx.drawImage(H.c, H.x0, H.y0, H.x1 - H.x0, H.y1 - H.y0);
}
function buildGround() {
  const t0 = performance.now(), [ax, ay] = s2w(0, 0), [bx, by] = s2w(innerWidth, innerHeight), mw = (bx - ax) * .35, mh = (by - ay) * .35;
  const x0 = ax - mw, y0 = ay - mh, x1 = bx + mw, y1 = by + mh; let z = V.cam.z * DPR; const cap = 16e6; if ((x1 - x0) * (y1 - y0) * z * z > cap) z = Math.sqrt(cap / ((x1 - x0) * (y1 - y0)));
  const c = GFX.ground?.c || document.createElement('canvas'); c.width = Math.ceil((x1 - x0) * z); c.height = Math.ceil((y1 - y0) * z); const g = c.getContext('2d');
  g.setTransform(z, 0, 0, z, -x0 * z, -y0 * z); g.imageSmoothingQuality = 'high'; g.drawImage(GFX.base, 0, 0, WW, WH);
  const list = []; const r0 = Math.max(0, Math.floor((y0 - PAD - R * 2) / (R * 1.5))), r1 = Math.min(ROWS - 1, Math.ceil((y1 - PAD + R * 2) / (R * 1.5))), c0 = Math.max(0, Math.floor((x0 - PAD) / HW) - 1), c1 = Math.min(COLS - 1, Math.ceil((x1 - PAD) / HW) + 1);
  for (let rr = r0; rr <= r1; rr++) for (let cc = c0; cc <= c1; cc++) list.push(rr * COLS + cc);
  paintGrid(g, list); for (const i of list) if (T[i] < 2) paintHex(g, i, 2); for (const i of list) if (T[i] >= 2) paintHex(g, i, 2); paintRivers(g, .8);
  if (S) paintDev(g, [x0, y0, x1, y1], 2);
  GFX.ground = { c, x0, y0, x1, y1, z: V.cam.z * DPR, ver: GFX.ver }; GFX.ms.ground = Math.round(performance.now() - t0);
}
/* ── 병종 그림 ── */
function unitKind(a, L, r, k, c2, inRow) {
  const last = r === L.rows - 1;
  if (L.cav && (last || c2 === 0 || c2 === inRow - 1)) return 'cav';
  if (!L.cav && a.troops >= 10000 && last && (c2 === 0 || c2 === inRow - 1)) return 'cav';
  if (L.rows >= 3 && r === 0) return 'bow';
  if (L.rows === 2 && r === 0) return c2 % 2 ? 'bow' : 'spear';
  if (last) return 'sword';
  return (r + c2) % 3 === 0 ? 'sword' : 'spear';
}
function drawUnit(kind, x, y, u, col) {
  const c = ctx, dk = tone(col, -.35), lt = tone(col, .25), lw = v => Math.max(.8, u * v);
  c.fillStyle = 'rgba(0,0,0,.32)'; c.beginPath(); c.ellipse(x + u * .12, y + u * .02, u * (kind === 'cav' ? .7 : .34), u * .11, 0, 0, 7); c.fill();
  if (kind === 'cav') {
    c.fillStyle = '#6b4526'; c.beginPath(); c.ellipse(x, y - u * .62, u * .58, u * .25, 0, 0, 7); c.fill();
    c.fillStyle = '#8a5d36'; c.beginPath(); c.ellipse(x - u * .08, y - u * .7, u * .42, u * .13, 0, 0, 7); c.fill();
    c.strokeStyle = '#4a2e18'; c.lineWidth = lw(.09); c.beginPath(); for (const k of [-.4, -.22, .22, .4]) { c.moveTo(x + k * u, y - u * .45); c.lineTo(x + k * u * 1.05, y); } c.stroke();
    c.fillStyle = '#6b4526'; c.beginPath(); c.moveTo(x + u * .4, y - u * .72); c.lineTo(x + u * .62, y - u * 1.12); c.lineTo(x + u * .82, y - u * 1.02); c.lineTo(x + u * .58, y - u * .58); c.fill();
    c.beginPath(); c.ellipse(x + u * .8, y - u * 1.0, u * .18, u * .09, .5, 0, 7); c.fill();
    c.strokeStyle = '#2a1a0e'; c.lineWidth = lw(.08); c.beginPath(); c.moveTo(x - u * .56, y - u * .7); c.quadraticCurveTo(x - u * .8, y - u * .5, x - u * .72, y - u * .25); c.stroke();
    c.fillStyle = col; c.fillRect(x - u * .3, y - u * .78, u * .5, u * .22); // 안장 천
    c.fillStyle = col; c.beginPath(); c.moveTo(x - u * .16, y - u * .8); c.lineTo(x + u * .16, y - u * .8); c.lineTo(x + u * .12, y - u * 1.3); c.lineTo(x - u * .12, y - u * 1.3); c.fill();
    c.fillStyle = dk; c.fillRect(x + u * .02, y - u * 1.3, u * .12, u * .5);
    c.fillStyle = '#e2bf93'; c.beginPath(); c.arc(x, y - u * 1.43, u * .14, 0, 7); c.fill();
    c.fillStyle = '#3b3f47'; c.beginPath(); c.moveTo(x - u * .16, y - u * 1.45); c.lineTo(x, y - u * 1.72); c.lineTo(x + u * .16, y - u * 1.45); c.fill(); c.fillStyle = lt; c.fillRect(x - u * .02, y - u * 1.82, u * .04, u * .12);
    c.strokeStyle = '#cfc6ad'; c.lineWidth = lw(.06); c.beginPath(); c.moveTo(x - u * .2, y - u * .9); c.lineTo(x + u * 1.05, y - u * 1.85); c.stroke();
    c.fillStyle = '#eee'; c.beginPath(); c.moveTo(x + u * 1.15, y - u * 1.93); c.lineTo(x + u * .98, y - u * 1.86); c.lineTo(x + u * 1.06, y - u * 1.75); c.fill();
    return;
  }
  // 다리 · 몸통(갑옷) · 머리 · 투구
  c.strokeStyle = '#2b2118'; c.lineWidth = lw(.11); c.beginPath(); c.moveTo(x - u * .1, y); c.lineTo(x - u * .07, y - u * .4); c.moveTo(x + u * .1, y); c.lineTo(x + u * .07, y - u * .4); c.stroke();
  c.fillStyle = col; c.beginPath(); c.moveTo(x - u * .26, y - u * .38); c.lineTo(x + u * .26, y - u * .38); c.lineTo(x + u * .2, y - u * 1.02); c.lineTo(x - u * .2, y - u * 1.02); c.closePath(); c.fill();
  c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.moveTo(x + u * .04, y - u * .38); c.lineTo(x + u * .26, y - u * .38); c.lineTo(x + u * .2, y - u * 1.02); c.lineTo(x + u * .04, y - u * 1.02); c.fill();
  c.strokeStyle = 'rgba(20,20,30,.35)'; c.lineWidth = lw(.04); c.beginPath(); for (const k of [.55, .7, .85]) { c.moveTo(x - u * .22, y - u * k); c.lineTo(x + u * .22, y - u * k); } c.stroke();
  c.fillStyle = '#3a2a1a'; c.fillRect(x - u * .24, y - u * .5, u * .48, u * .06);
  c.fillStyle = '#e2bf93'; c.beginPath(); c.arc(x, y - u * 1.16, u * .16, 0, 7); c.fill();
  c.fillStyle = '#3b3f47'; c.beginPath(); c.moveTo(x - u * .2, y - u * 1.16); c.quadraticCurveTo(x - u * .18, y - u * 1.42, x, y - u * 1.48); c.quadraticCurveTo(x + u * .18, y - u * 1.42, x + u * .2, y - u * 1.16); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.arc(x - u * .07, y - u * 1.32, u * .05, 0, 7); c.fill();
  c.fillStyle = lt; c.beginPath(); c.moveTo(x - u * .03, y - u * 1.47); c.lineTo(x, y - u * 1.68); c.lineTo(x + u * .05, y - u * 1.47); c.fill(); // 투구 깃
  if (kind === 'sword') {
    c.strokeStyle = '#e4e8ee'; c.lineWidth = lw(.07); c.beginPath(); c.moveTo(x + u * .28, y - u * .72); c.lineTo(x + u * .62, y - u * 1.45); c.stroke();
    c.strokeStyle = '#8a6a30'; c.lineWidth = lw(.09); c.beginPath(); c.moveTo(x + u * .2, y - u * .78); c.lineTo(x + u * .36, y - u * .66); c.stroke();
    c.fillStyle = dk; c.beginPath(); c.ellipse(x - u * .3, y - u * .68, u * .19, u * .3, 0, 0, 7); c.fill(); c.strokeStyle = '#d9c38a'; c.lineWidth = lw(.05); c.stroke();
    c.fillStyle = '#d9c38a'; c.beginPath(); c.arc(x - u * .3, y - u * .68, u * .06, 0, 7); c.fill();
  } else if (kind === 'spear') {
    c.strokeStyle = '#8a6a40'; c.lineWidth = lw(.07); c.beginPath(); c.moveTo(x + u * .3, y - u * .1); c.lineTo(x + u * .36, y - u * 2.15); c.stroke();
    c.fillStyle = '#e4e8ee'; c.beginPath(); c.moveTo(x + u * .365, y - u * 2.42); c.lineTo(x + u * .28, y - u * 2.12); c.lineTo(x + u * .45, y - u * 2.12); c.fill();
    c.fillStyle = lt; c.fillRect(x + u * .3, y - u * 2.12, u * .12, u * .08);
  } else if (kind === 'bow') {
    c.strokeStyle = '#7a4a22'; c.lineWidth = lw(.08); c.beginPath(); c.arc(x - u * .15, y - u * .9, u * .48, -1.1, 1.1); c.stroke();
    c.strokeStyle = 'rgba(240,240,230,.7)'; c.lineWidth = lw(.025); c.beginPath(); c.moveTo(x - u * .15 + u * .48 * Math.cos(-1.1), y - u * .9 + u * .48 * Math.sin(-1.1)); c.lineTo(x - u * .15 + u * .48 * Math.cos(1.1), y - u * .9 + u * .48 * Math.sin(1.1)); c.stroke();
    c.fillStyle = '#6a4a2a'; c.fillRect(x - u * .36, y - u * 1.0, u * .12, u * .42); c.fillStyle = '#ddd'; c.fillRect(x - u * .35, y - u * 1.08, u * .1, u * .08); // 화살통
  }
}
// 병력이 많을수록 군사가 많이 (5천 ≈ 8명, 5만 ≈ 25명, 13만 ≈ 40명), 그림은 더 작고 촘촘하게
function armyLayout(a, u) {
  if (GFX.old) return armyLayout_old(a, u);
  const n = Math.max(5, Math.min(60, Math.round(Math.sqrt(a.troops) / 7.5))); // 5천 → 9명, 5만 → 30명
  const sea = T[a.q] < 2, lead = offById(a.offs[0]);
  const cav = !sea && lead && ['기마', '신속', '돌격'].includes(lead.sk);
  if (sea) { const b = Math.max(1, Math.min(9, Math.ceil(n / 4))); const cols = b <= 2 ? b : Math.min(3, Math.ceil(b / 2)), rows = Math.ceil(b / cols); return { n, sea, cav, kind: 'ship', cnt: b, cols, rows, dx: u * 2.5, dy: u * 1.6, w: cols * u * 2.5, h: rows * u * 1.6 + u * 2.8 }; } // 배 = 병력 따라 1~9척, 두세 줄로
  const cols = Math.max(4, Math.min(12, Math.ceil(Math.sqrt(n * 2)))), rows = Math.ceil(n / cols);
  return { n, sea, cav, kind: 'foot', cnt: n, cols, rows, dx: u * .78, dy: u * .62, w: cols * u * .78, h: rows * u * .62 + u * 2.2 };
}
/* ── 백제식 성: 돌 성벽, 안쪽 기와집, 문루(나라 색 지붕), 깃발 ── */
function drawCastle(x, y, s, c, vis) {
  if (GFX.old) return drawCastle_old(x, y, s, c, vis);
  const col = c.owner ? F(c.owner).c : '#9a9a9a', dk = tone(col, -.4);
  const cap = c.owner && capital(c.owner) === c;
  const k = s * (cap ? 1.25 : 1);
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.globalAlpha = vis ? 1 : .75; ctx.lineJoin = 'round';
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(2, 9.5, 17, 4.5, 0, 0, 7); ctx.fill();
  castleBack(c.id, col);
  // 성 안 마당과 뒤쪽 성벽
  ctx.fillStyle = '#b3a684'; ctx.beginPath(); ctx.moveTo(-15, 0); ctx.lineTo(-11, -7); ctx.lineTo(11, -7); ctx.lineTo(15, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#9d9070'; ctx.fillRect(-11, -9, 22, 2.4); for (let q = -11; q < 11; q += 2.4) ctx.fillRect(q, -10.2, 1.4, 1.3);
  // 안쪽 기와집 (작게 여러 채)
  for (const [hx, hy, hs] of [[-8, -4.2, .9], [7.5, -4.6, .85], [-3.5, -6.2, .7], [4, -6.4, .7]]) { ctx.fillStyle = '#e8dfca'; ctx.fillRect(hx - 2 * hs, hy - 1.4 * hs, 4 * hs, 1.8 * hs); ctx.fillStyle = '#41464f'; ctx.beginPath(); ctx.moveTo(hx - 2.8 * hs, hy - 1.2 * hs); ctx.quadraticCurveTo(hx - 1.6 * hs, hy - 1.6 * hs, hx - 1.4 * hs, hy - 2.8 * hs); ctx.lineTo(hx + 1.4 * hs, hy - 2.8 * hs); ctx.quadraticCurveTo(hx + 1.6 * hs, hy - 1.6 * hs, hx + 2.8 * hs, hy - 1.2 * hs); ctx.closePath(); ctx.fill(); }
  // 앞 성벽: 돌 쌓기 + 여장
  const wg = ctx.createLinearGradient(0, -1, 0, 9); wg.addColorStop(0, '#d8ccae'); wg.addColorStop(1, '#a8997a'); ctx.fillStyle = wg;
  ctx.beginPath(); ctx.moveTo(-16, -1); ctx.lineTo(16, -1); ctx.lineTo(15, 9); ctx.lineTo(-15, 9); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(70,55,35,.45)'; ctx.lineWidth = .35; ctx.beginPath();
  for (let row = 0; row < 4; row++) { const yy = 1 + row * 2.1; ctx.moveTo(-15.7, yy); ctx.lineTo(15.7, yy); for (let q = -15 + (row & 1) * 1.6; q < 15; q += 3.2) { ctx.moveTo(q, yy); ctx.lineTo(q, yy + 2.1); } } ctx.stroke();
  ctx.fillStyle = '#c9bd9e'; for (let q = -16; q < 15.5; q += 2.6) ctx.fillRect(q, -2.6, 1.6, 1.8);
  ctx.strokeStyle = '#3a3020'; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(-16, -1); ctx.lineTo(16, -1); ctx.lineTo(15, 9); ctx.lineTo(-15, 9); ctx.closePath(); ctx.stroke();
  // 성문과 문루 (2층 기와 지붕, 처마 끝이 들림)
  ctx.fillStyle = '#2a2016'; ctx.beginPath(); ctx.moveTo(-3, 9); ctx.lineTo(-3, 4.5); ctx.quadraticCurveTo(0, 1.6, 3, 4.5); ctx.lineTo(3, 9); ctx.fill();
  ctx.fillStyle = '#7a2a20'; ctx.fillRect(-5.2, -6.5, 10.4, 4.2); ctx.fillStyle = '#e8dcc0'; for (const q of [-4.2, -1.4, 1.4]) ctx.fillRect(q, -5.8, 2, 2.6);
  const roof = (w, yb, h) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-w - 2.2, yb - 1.4); ctx.quadraticCurveTo(-w + .6, yb - .2, -w + 1.2, yb - h); ctx.lineTo(w - 1.2, yb - h); ctx.quadraticCurveTo(w - .6, yb - .2, w + 2.2, yb - 1.4); ctx.quadraticCurveTo(0, yb + .6, -w - 2.2, yb - 1.4); ctx.fill();
    ctx.strokeStyle = dk; ctx.lineWidth = .3; ctx.beginPath(); for (let q = -w + 1.6; q < w - 1; q += 1.1) { ctx.moveTo(q, yb - h + .2); ctx.lineTo(q * 1.12, yb - .4); } ctx.stroke(); ctx.lineWidth = .7; ctx.strokeStyle = '#2a2016'; ctx.beginPath(); ctx.moveTo(-w + 1.2, yb - h); ctx.lineTo(w - 1.2, yb - h); ctx.stroke(); };
  roof(7, -5.6, 3.4); ctx.fillStyle = '#7a2a20'; ctx.fillRect(-3.4, -12, 6.8, 3); roof(4.6, -10.6, 3);
  // 깃발
  ctx.strokeStyle = '#2a2016'; ctx.lineWidth = .7; ctx.beginPath(); ctx.moveTo(0, -13.6); ctx.lineTo(0, -21); ctx.stroke();
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, -21); ctx.quadraticCurveTo(3, -20.4, 6, -20.8); ctx.lineTo(6, -17.4); ctx.quadraticCurveTo(3, -17, 0, -17.6); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = .4; ctx.stroke();
  castleFront(c.id, col);
  // 성벽 상태: 금 감(350 아래) → 무너짐(200 아래)
  if (c.def < 350) { ctx.strokeStyle = '#2a1f14'; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(-8, 4); ctx.lineTo(-10, 8); ctx.moveTo(9, -1); ctx.lineTo(7, 3); ctx.lineTo(10, 6); ctx.stroke(); }
  if (c.def < 200) { ctx.fillStyle = '#5a4a36'; ctx.beginPath(); ctx.moveTo(6, -3); ctx.lineTo(15, -3); ctx.lineTo(15, 3); ctx.lineTo(11, 1); ctx.lineTo(8, 2); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#8a7a60'; for (const [rx, ry] of [[15, 7], [17, 8.5], [13, 9.5]]) { ctx.beginPath(); ctx.arc(rx, ry, 1.3, 0, 7); ctx.fill(); } }
  if (cap) { ctx.fillStyle = '#ffd56a'; ctx.beginPath(); for (let k2 = 0; k2 < 10; k2++) { const r = k2 % 2 ? 2 : 4.6, a = -Math.PI / 2 + k2 * Math.PI / 5; ctx.lineTo(-7 + r * Math.cos(a), -18 + r * Math.sin(a)); } ctx.fill(); }
  ctx.globalAlpha = 1; ctx.restore();
  const sky = zoomLevel() === 'sky';
  if ((!sky && (V.cam.z >= 1.8 || cap)) || c.owner === S.player) {
    /* 1229z 총재 「금관에 장수 숫자가 안 보인다」: 성 이름·병력·장수 글자를 부대·배 그림 뒤에 그려 가려지지 않게, 뒤에 어두운 띠 */
    const lab = () => {
    ctx.font = `700 ${Math.min(26 * DPR, 12 * s)}px 'Gowun Dodum',sans-serif`; ctx.textAlign = 'center'; ctx.lineWidth = 3 * s; ctx.strokeStyle = '#0a0f14'; ctx.fillStyle = '#fff';
    ctx.strokeText(c.name, x, y + 24 * s); ctx.fillText(c.name, x, y + 24 * s);
    if (vis && V.cam.z >= 1.8 && !sky) { ctx.font = `${Math.min(22 * DPR, 10.5 * s)}px 'Gowun Dodum',sans-serif`; { const tt = (!c.owner ? '주인 없음 · ' : '') + fmt(c.troops) + (c.owner === S.player ? ` · 장수 ${offsIn(c.id)}` : ''); const tw = ctx.measureText(tt).width, th = Math.min(22 * DPR, 10.5 * s); ctx.fillStyle = 'rgba(10,15,20,.55)'; ctx.beginPath(); (ctx.roundRect ? ctx.roundRect(x - tw / 2 - 4 * s, y + 36 * s - th * .95, tw + 8 * s, th * 1.25, 4 * s) : ctx.rect(x - tw / 2 - 4 * s, y + 36 * s - th * .95, tw + 8 * s, th * 1.25)); ctx.fill(); ctx.fillStyle = '#ffd56a'; ctx.strokeText(tt, x, y + 36 * s); ctx.fillText(tt, x, y + 36 * s); } }
    };
    if (V.labQ) V.labQ.push(lab); else lab();
  }
}
// 초당 장면 수 재기 (견본 시험용): GFX_FPS(초) → 결과는 GFX.fps
window.GFX_FPS = (sec = 3) => new Promise(res => { let n = 0; const t0 = performance.now(), dx = 1 / V.cam.z; const step = t => { V.cam.x += Math.sin(n / 9) * 3 * dx; draw(); n++; if (t - t0 < sec * 1000) requestAnimationFrame(step); else { GFX.fps = Math.round(n / ((t - t0) / 1000)); res(GFX.fps); } }; requestAnimationFrame(step); });
window.GFX = GFX;
window.GFX_AT = (id, z) => { const i = typeof id === 'number' ? id : CITY_HEX[id]; V.cam.z = z; centerOn(i); V.cam.x = cx(i); V.cam.y = cy(i); req(); if (typeof lvUI === 'function') lvUI(); };
window.GFX_INFO = () => ({ cam: V.cam, ms: GFX.ms, KT, B: GFX.B, lv: zoomLevel(), agri: S && S.cities.filter(c => c.owner).map(c => [c.name, c.agri, devStage(c)]) });
window.GFX_AGRI = (id, v) => { const c = S.cities.find(c => c.id === id); c.agri = v; V.dirtyT = true; req(); };

/* 「옛 지도」 되돌리기: 지도 층 막대 끝 단추 · 기기에 기억(donghae_oldmap) */
function setOldMap(on) {
  GFX.old = !!on; document.body && document.body.classList.toggle('ui2', !GFX.old); try { localStorage.setItem('donghae_oldmap', on ? '1' : '0'); } catch (e) {}
  GFX.ground = null; GFX.ver++; renderTerrain(); V.dirtyT = true; V.dirtyF = true; req();
  const b = document.getElementById('oldMapBtn'); if (b) { b.textContent = GFX.old ? '🗺 옛 지도' : '🗺 새 지도'; b.classList.toggle('on', !GFX.old); }
}
setTimeout(() => { const bar = document.getElementById('layBar'); if (!bar || document.getElementById('oldMapBtn')) return;
  const b = document.createElement('button'); b.id = 'oldMapBtn'; b.title = '새 지도 ↔ 옛 지도 바꾸기'; bar.appendChild(b);
  b.onclick = e => { e.stopPropagation(); setOldMap(!GFX.old); }; setOldMap(GFX.old); }, 0);
window.GFX_OLD = setOldMap;

/* ───── 안개 = 구름 (가 보지 않은 곳) ─────
   검은 육각 대신 부드러운 구름 바다. 경계는 흐리게 녹고, 구름 결은 고정된 잡음(매 턴 같은 모양)이라 깜빡이지 않음.
   낮은 해상도(0.5칸/점)에서 만들어 늘리므로 휴대폰에서도 한 번 20~40ms. */
const CLOUD = { base: [62, 74, 92], lit: [158, 170, 186], dark: [40, 48, 62] };
function cloudSprite() { // 구름 한 덩이(위가 밝고 아래가 그늘진 솜뭉치) — 한 번만 그려 두고 늘려 씀
  if (GFX.puff) return GFX.puff;
  const S2 = 96, c = document.createElement('canvas'); c.width = c.height = S2; const g = c.getContext('2d');
  const [lr, lg, lb] = CLOUD.lit, [br, bg, bb] = CLOUD.base, [dr, dg, db] = CLOUD.dark;
  const gr = g.createRadialGradient(S2 * .42, S2 * .36, S2 * .04, S2 * .5, S2 * .5, S2 * .5);
  gr.addColorStop(0, `rgba(${lr},${lg},${lb},1)`); gr.addColorStop(.55, `rgba(${(lr + br) / 2 | 0},${(lg + bg) / 2 | 0},${(lb + bb) / 2 | 0},1)`);
  gr.addColorStop(.78, `rgba(${br},${bg},${bb},.85)`); gr.addColorStop(1, `rgba(${br},${bg},${bb},0)`);
  g.fillStyle = gr; g.beginPath(); g.arc(S2 / 2, S2 / 2, S2 / 2, 0, 7); g.fill();
  return GFX.puff = c;
}
function renderFog() {
  if (GFX.old) return renderFog_old();
  const t0 = performance.now(), Q = .5, w = Math.ceil(WW * Q), h = Math.ceil(WH * Q);
  const mc = document.createElement('canvas'); mc.width = w; mc.height = h; const mg = mc.getContext('2d', { willReadFrequently: true });
  mg.scale(Q, Q); mg.fillStyle = '#fff';
  for (let i = 0; i < N; i++) if (!EXP[i]) { hexPath(mg, cx(i), cy(i), R + 1); mg.fill(); }
  const src = mg.getImageData(0, 0, w, h).data, m = new Float32Array(w * h);
  for (let k = 0; k < m.length; k++) m[k] = src[k * 4 + 3] / 255;
  const b = blur1(m, w, h, R * Q * .5);
  const img = mg.createImageData(w, h), d = img.data, [br, bg, bb] = CLOUD.base, [dr, dg, db] = CLOUD.dark;
  for (let k = 0; k < b.length; k++) { const v = b[k]; if (v < .02) continue; const o = k * 4, sh = .35 + .25 * NZT[k & 65535] * 0; d[o] = br + (dr - br) * sh; d[o + 1] = bg + (dg - bg) * sh; d[o + 2] = bb + (db - bb) * sh; d[o + 3] = 255 * smooth(.08, .6, v); }
  const lo = document.createElement('canvas'); lo.width = w * 2; lo.height = h * 2; const lg = lo.getContext('2d');
  const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h; tmp.getContext('2d').putImageData(img, 0, 0);
  lg.imageSmoothingEnabled = true; lg.drawImage(tmp, 0, 0, w * 2, h * 2);
  // 솜뭉치: 위 줄부터 그려 아래 덩이가 위 덩이 아랫단을 덮음(뭉게구름 겹)
  const P = cloudSprite(), Z = Q * 2; lg.save(); lg.scale(Z, Z);
  for (let i = 0; i < N; i++) {
    if (EXP[i]) continue;
    let edge = false; for (const j of NBS[i]) if (EXP[j]) { edge = true; break; }
    const nP = edge ? 3 : (hash(i * 2.2) < .55 ? 1 : 2);
    for (let k = 0; k < nP; k++) {
      const hs = hash(i * 7.31 + k * 3.17), hs2 = hash(i * 1.93 + k * 9.71), rr = R * (edge ? .9 + hs * .7 : 1.5 + hs * 1.1);
      const x = cx(i) + (hs2 - .5) * R * 1.4, y = cy(i) + (hash(i + k * 5.5) - .5) * R * 1.1 - (edge ? 0 : R * .15);
      lg.globalAlpha = edge ? .8 : .7; lg.drawImage(P, x - rr, y - rr, rr * 2, rr * 2);
    }
  }
  lg.restore(); lg.globalAlpha = 1;
  const [c, g] = mkCanvas();
  g.fillStyle = 'rgba(8,14,24,.34)'; // 가 봤지만 지금 안 보이는 곳: 옅은 그늘
  for (let i = 0; i < N; i++) if (EXP[i] && !V.vis[i]) { hexPath(g, cx(i), cy(i), R + .7); g.fill(); }
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(lo, 0, 0, WW, WH);
  FOG = c; V.dirtyF = false; GFX.ms.fog = Math.round(performance.now() - t0);
}

/* ───── 첫 화면 그림: 동해 해돋이 ─────
   동쪽 바다 위로 해가 뜨고, 겹겹 산줄기 위 백제 성(문루·푸른 깃발), 바다엔 푸른 돛 배들.
   한 번 그려 두고(창 크기 바뀔 때만 다시), 물빛·배 흔들림만 가볍게 움직임(초당 24장, 첫 화면이 보일 때만). 직접 그린 도형만 씀. */
const TART = { cv: null, base: null, ships: [], raf: 0, last: 0 };
function titleArtDraw(now) {
  const cv = TART.cv, el = document.getElementById('title');
  if (!cv || !el || !el.classList.contains('on')) { TART.raf = 0; return; }
  TART.raf = requestAnimationFrame(titleArtDraw);
  if (now - TART.last < 41) return; TART.last = now; if (TART.still) { cancelAnimationFrame(TART.raf); TART.raf = 0; }
  const d = Math.min(1.5, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
  if (!TART.base || TART.base.w !== W || TART.base.h !== H) titleArtBase(W, H, d);
  const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0);
  g.drawImage(TART.base.c, 0, 0, W, H);
  const B = TART.base, t = now / 1000;
  // 해 아래 물빛 길(반짝임)
  for (let k = 0; k < 26; k++) {
    const yy = B.hz + 4 + k * k * (H - B.hz) / 700, ww = 6 + k * 3.2, a = .5 - k * .016, ph = Math.sin(t * 1.7 + k * 1.3);
    g.fillStyle = `rgba(255,214,140,${Math.max(0, a * (.55 + .45 * ph))})`;
    g.fillRect(B.sx - ww / 2 + Math.sin(t + k) * k * .6, yy, ww * (.6 + .4 * Math.abs(ph)), 1.6 + k * .08);
  }
  // 배들
  for (const s of B.ships) {
    const bob = Math.sin(t * 1.2 + s.ph) * s.s * 1.2, x = s.x + ((t * s.v) % 1) * 0;
    titleShip(g, x, s.y + bob, s.s, Math.sin(t * .9 + s.ph) * .03);
  }
  // 앞쪽 물결 줄
  g.strokeStyle = 'rgba(200,225,240,.10)'; g.lineWidth = 1.2;
  for (let k = 0; k < 6; k++) { const yy = B.hz + (H - B.hz) * (.35 + k * .11); g.beginPath();
    for (let x = 0; x <= W; x += 10) g.lineTo(x, yy + Math.sin(x / (40 + k * 9) + t * (1 + k * .15) + k) * (1.5 + k * .6)); g.stroke(); }
}
function titleShip(g, x, y, s, roll) {
  g.save(); g.translate(x, y); g.rotate(roll); g.scale(s, s);
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(0, 3, 30, 3, 0, 0, 7); g.fill();
  g.fillStyle = '#2a1a10'; g.beginPath(); g.moveTo(-26, -6); g.lineTo(22, -6); g.quadraticCurveTo(31, -8, 33, -14); g.quadraticCurveTo(28, 1, 0, 2); g.quadraticCurveTo(-20, 1, -26, -6); g.fill();
  g.fillStyle = '#2f7bff'; for (let k = 0; k < 7; k++) { g.beginPath(); g.arc(-20 + k * 6.5, -7, 2, Math.PI, 0); g.fill(); }
  g.strokeStyle = '#1a120c'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, -6); g.lineTo(0, -40); g.moveTo(-12, -38); g.lineTo(12, -38); g.stroke();
  const sg = g.createLinearGradient(-12, 0, 14, 0); sg.addColorStop(0, '#c9d6e6'); sg.addColorStop(1, '#ffe2b0');
  g.fillStyle = sg; g.beginPath(); g.moveTo(-11, -38); g.lineTo(11, -38); g.quadraticCurveTo(15, -25, 11, -12); g.lineTo(-11, -12); g.quadraticCurveTo(-7, -25, -11, -38); g.fill();
  g.fillStyle = '#2f7bff'; g.fillRect(-11, -29, 22, 5);
  g.strokeStyle = '#1a120c'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -40); g.lineTo(0, -48); g.stroke();
  g.fillStyle = '#2f7bff'; g.beginPath(); g.moveTo(0, -48); g.lineTo(8, -46); g.lineTo(0, -43); g.fill();
  g.restore();
}
function titleArtBase(W, H, d) {
  const c = document.createElement('canvas'); c.width = Math.ceil(W * d); c.height = Math.ceil(H * d); const g = c.getContext('2d'); g.scale(d, d);
  const wide = W > H, hz = H * (wide ? .64 : .56), sx = W * (wide ? .8 : .74), sr = Math.min(W, H) * (wide ? .07 : .09);
  // 새벽 하늘
  const sky = g.createLinearGradient(0, 0, 0, hz);
  sky.addColorStop(0, '#0b1830'); sky.addColorStop(.45, '#26406a'); sky.addColorStop(.75, '#b0607a'); sky.addColorStop(.92, '#f2a35e'); sky.addColorStop(1, '#ffd38a');
  g.fillStyle = sky; g.fillRect(0, 0, W, hz + 1);
  // 해무리
  const glow = g.createRadialGradient(sx, hz, 0, sx, hz, Math.max(W, H) * .55);
  glow.addColorStop(0, 'rgba(255,220,150,.75)'); glow.addColorStop(.2, 'rgba(255,170,100,.35)'); glow.addColorStop(1, 'rgba(255,150,100,0)');
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
  // 별 몇 개(위쪽)
  for (let k = 0; k < 60; k++) { const x = hash(k * 3.1) * W, y = hash(k * 7.7) * hz * .4; g.fillStyle = `rgba(255,255,255,${.15 + hash(k) * .45 * (1 - y / (hz * .4))})`; g.fillRect(x, y, 1.2, 1.2); }
  // 구름 띠
  for (let k = 0; k < 9; k++) { const y = hz * (.55 + hash(k * 2.3) * .35), x = hash(k * 5.1) * W, w = W * (.15 + hash(k * 1.7) * .25);
    const cg = g.createLinearGradient(0, y - 6, 0, y + 6); cg.addColorStop(0, 'rgba(255,190,140,.0)'); cg.addColorStop(.5, `rgba(255,${170 + k * 6},${130 + k * 4},.28)`); cg.addColorStop(1, 'rgba(120,70,90,.0)');
    g.fillStyle = cg; g.beginPath(); g.ellipse(x, y, w / 2, 5 + hash(k) * 5, 0, 0, 7); g.fill(); }
  // 해(반쯤 떠오름)
  g.save(); g.beginPath(); g.rect(0, 0, W, hz); g.clip();
  const sun = g.createRadialGradient(sx, hz, 0, sx, hz, sr); sun.addColorStop(0, '#fff6dc'); sun.addColorStop(.7, '#ffd27a'); sun.addColorStop(1, '#ffb060');
  g.fillStyle = sun; g.beginPath(); g.arc(sx, hz + sr * .25, sr, 0, 7); g.fill(); g.restore();
  // 겹겹 산줄기(왼쪽, 먼 산은 옅게)
  const ridge = (y0, amp, col, seed, xEnd) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, hz + 2);
    for (let x = 0; x <= xEnd; x += 6) { const n = Math.sin(x / (W * .07) + seed) * .5 + Math.sin(x / (W * .021) + seed * 2) * .22 + Math.sin(x / (W * .009) + seed * 3) * .08;
      const fall = smooth(xEnd * .55, xEnd, x); g.lineTo(x, y0 - amp * (n + .7) * (1 - fall) + fall * (hz - y0) * .98); }
    g.lineTo(xEnd, hz + 2); g.closePath(); g.fill(); };
  ridge(hz - H * .16, H * .1, '#6a5a7a', 1.3, W * .78);
  ridge(hz - H * .1, H * .09, '#4a3e5a', 2.1, W * .66);
  ridge(hz - H * .05, H * .08, '#2c2638', 3.7, W * .55);
  // 성(가장 앞 산등성이 위): 돌 성벽 + 2층 문루 + 푸른 깃발
  { const cx0 = W * (wide ? .12 : .2), cy0 = hz - H * .1, s = Math.min(W, H) / 500;
    g.save(); g.translate(cx0, cy0); g.scale(s, s);
    g.fillStyle = '#1c1824'; g.fillRect(-90, -8, 180, 22); for (let x = -90; x < 90; x += 9) g.fillRect(x, -14, 6, 6);
    g.fillStyle = '#120f18'; g.beginPath(); g.moveTo(-10, 14); g.lineTo(-10, 2); g.arc(0, 2, 10, Math.PI, 0); g.lineTo(10, 14); g.fill();
    g.fillStyle = '#1c1824'; g.fillRect(-26, -30, 52, 18); g.fillRect(-18, -52, 36, 14);
    for (const [y, w2, h2] of [[-30, 40, 10], [-52, 30, 9]]) { g.beginPath(); g.moveTo(-w2, y); g.quadraticCurveTo(-w2 * .6, y - 2, -w2 * .55, y - h2); g.lineTo(w2 * .55, y - h2); g.quadraticCurveTo(w2 * .6, y - 2, w2, y); g.closePath(); g.fill(); }
    g.fillStyle = 'rgba(255,200,120,.75)'; for (const x of [-14, -4, 6]) g.fillRect(x, -26, 6, 7);
    for (const fx of [-80, -40, 40, 80]) { g.strokeStyle = '#120f18'; g.lineWidth = 2; g.beginPath(); g.moveTo(fx, -14); g.lineTo(fx, -44); g.stroke(); g.fillStyle = '#2f7bff'; g.beginPath(); g.moveTo(fx, -44); g.lineTo(fx + 14, -41); g.lineTo(fx + 13, -30); g.lineTo(fx, -32); g.fill(); }
    g.restore(); }
  // 바다
  const sea = g.createLinearGradient(0, hz, 0, H); sea.addColorStop(0, '#5a5878'); sea.addColorStop(.08, '#2e3e60'); sea.addColorStop(1, '#0a1626');
  g.fillStyle = sea; g.fillRect(0, hz, W, H - hz);
  // 해 그림자 넓은 빛
  const rg = g.createRadialGradient(sx, hz, 0, sx, hz, (H - hz) * 1.2); rg.addColorStop(0, 'rgba(255,190,120,.35)'); rg.addColorStop(1, 'rgba(255,190,120,0)');
  g.fillStyle = rg; g.fillRect(0, hz, W, H - hz);
  // 글이 잘 읽히게 왼쪽·아래를 살짝 어둡게
  const sh = g.createLinearGradient(0, 0, W, 0); sh.addColorStop(0, wide ? 'rgba(6,12,20,.55)' : 'rgba(6,12,20,.35)'); sh.addColorStop(.6, 'rgba(6,12,20,.1)'); sh.addColorStop(1, 'rgba(6,12,20,0)');
  g.fillStyle = sh; g.fillRect(0, 0, W, H);
  const bt = g.createLinearGradient(0, H * .55, 0, H); bt.addColorStop(0, 'rgba(6,12,20,0)'); bt.addColorStop(1, 'rgba(6,12,20,.6)'); g.fillStyle = bt; g.fillRect(0, H * .55, W, H * .45);
  const ships = []; const sc0 = Math.min(W, H) / 420;
  for (let k = 0; k < (wide ? 7 : 5); k++) { const depth = hash(k * 4.4); ships.push({ x: W * (.42 + hash(k * 9.1) * .5), y: hz + (H - hz) * (.12 + depth * .5), s: sc0 * (.35 + depth * .75), ph: k * 1.7, v: 0 }); }
  ships.sort((a, b) => a.y - b.y);
  TART.base = { c, w: W, h: H, hz, sx, ships };
}
function titleArt() {
  if (GFX.old) return; const el = document.getElementById('title'); if (!el || TART.cv) return;
  const cv = document.createElement('canvas'); cv.id = 'titleArt'; cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:0;pointer-events:none';
  el.insertBefore(cv, el.firstChild); const tin = document.getElementById('tin'); if (tin) { tin.style.position = 'relative'; tin.style.zIndex = '1'; }
  TART.cv = cv;
  const fit = () => { const d = Math.min(1.5, devicePixelRatio || 1); cv.width = Math.ceil(innerWidth * d); cv.height = Math.ceil(innerHeight * d); TART.base = null; TART.last = 0; if (!TART.raf) TART.raf = requestAnimationFrame(titleArtDraw); };
  addEventListener('resize', fit); fit();
  new MutationObserver(() => { if (el.classList.contains('on') && !TART.raf) { TART.last = 0; TART.raf = requestAnimationFrame(titleArtDraw); } }).observe(el, { attributes: true, attributeFilter: ['class'] });
  TART.still = matchMedia('(prefers-reduced-motion: reduce)').matches; // 동작 줄이기면 첫 장만
  const st = document.createElement('style'); st.textContent = '#title .quote{background:rgba(8,14,24,.62);border-radius:0 10px 10px 0;padding-top:8px;padding-bottom:8px;padding-right:12px}#tin{text-shadow:0 1px 3px rgba(0,0,0,.6)}#title .card{backdrop-filter:blur(2px)}'; document.head.appendChild(st);
}
setTimeout(titleArt, 0);

/* ───── 계절과 날씨 ─────
   땅 빛: 겨울(12~2월) 서리·눈(북쪽·산일수록 짙게), 가을(9~10월) 숲이 붉고 들이 누렇게, 봄(3~4월) 들이 연둣빛.
   날씨(화면 위 가벼운 알갱이): 겨울 눈, 장마(6~7월) 비, 4월 꽃잎. 달·해마다 정해진 대로(같은 달은 늘 같음).
   옛 지도·동작 줄이기면 끔. 알갱이는 휴대폰 50개·데스크톱 110개, 초당 30장. */
const SEASON = { key: '', c: null, wx: null, kind: '', parts: [], raf: 0, last: 0 };
function seasonOf(m) { return m === 12 || m <= 2 ? 'winter' : m <= 4 ? 'spring' : m >= 9 && m <= 10 ? 'autumn' : m === 11 ? 'late' : 'summer'; }
function buildSeason(se) {
  const Q = .45, w = Math.ceil(WW * Q), h = Math.ceil(WH * Q);
  const mc = document.createElement('canvas'); mc.width = w; mc.height = h; const mg = mc.getContext('2d', { willReadFrequently: true }); mg.scale(Q, Q);
  for (let i = 0; i < N; i++) {
    const t = T[i]; if (t < 2) continue; let a = 0;
    if (se === 'winter') { const la = latOf(i); a = .22 + Math.max(0, Math.min(.3, (la - 34) * .05)) + (t === 4 ? .35 : t === 6 ? .2 : 0); }
    else if (se === 'late') a = t === 4 ? .45 : latOf(i) > 40 ? .25 : 0;
    else if (se === 'autumn') a = t === 3 ? .6 : t === 2 || t === 5 ? .35 : .15;
    else if (se === 'spring') a = t === 2 || t === 5 ? .4 : t === 3 ? .25 : 0;
    if (a <= 0) continue; const v = Math.min(255, a * 255 | 0); mg.fillStyle = `rgb(${v},${v},${v})`; hexPath(mg, cx(i), cy(i), R + .8); mg.fill();
  }
  const src = mg.getImageData(0, 0, w, h).data, m = new Float32Array(w * h);
  for (let k = 0; k < m.length; k++) m[k] = src[k * 4] / 255;
  const b = blur1(m, w, h, R * Q * .35), img = mg.createImageData(w, h), d = img.data;
  const COL = { winter: [196, 208, 222], late: [232, 238, 248], autumn: [205, 104, 36], spring: [176, 214, 120] }[se];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x, v = b[k]; if (v < .01) continue;
    const n = fnoise(x / 6, y / 6) * .6 + fnoise(x / 2.2 + 30, y / 2.2) * .4, o = k * 4;
    let a = v * (se === 'autumn' || se === 'spring' ? .35 + n * .6 : .55 + n * .7);
    if (se === 'autumn' && n > .62) { d[o] = 220; d[o + 1] = 60; d[o + 2] = 30; } else { d[o] = COL[0]; d[o + 1] = COL[1]; d[o + 2] = COL[2]; }
    d[o + 3] = Math.min(255, a * 255);
  }
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(img, 0, 0); return c;
}
function drawSeason() {
  if (GFX.old || !S) return; const se = seasonOf(S.month);
  if (se === 'summer') return;
  const key = se + '|' + GFX.ver; if (SEASON.key !== key) { SEASON.key = key; SEASON.c = buildSeason(se); }
  ctx.save(); ctx.globalAlpha = se === 'autumn' ? .85 : se === 'spring' ? .6 : .9; ctx.imageSmoothingEnabled = true; ctx.drawImage(SEASON.c, 0, 0, WW, WH); ctx.restore();
}
function weatherOf(y, m) { const r = hash(y * 13 + m * 7.7); if (m === 12 || m <= 2) return r < .75 ? 'snow' : ''; if (m === 6 || m === 7) return r < .6 ? 'rain' : ''; if (m === 4) return r < .7 ? 'petal' : ''; if (m === 11) return r < .3 ? 'snow' : ''; return ''; }
function wxLoop(now) {
  SEASON.raf = requestAnimationFrame(wxLoop);
  if (now - SEASON.last < 33) return; SEASON.last = now;
  const c = SEASON.wx, ti = document.getElementById('title');
  const kind = !GFX.old && S && !(ti && ti.classList.contains('on')) && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches ? weatherOf(S.year, S.month) : '';
  const W = innerWidth, H = innerHeight, d = 1; /* 1230f: 눈·비 알갱이는 1배로 충분(큰 화면에서 매 장면 그림판 점 수 ½) */
  if (!kind && SEASON.clean) return; // 날씨 없으면 한 번만 지움
  if (c.width !== Math.ceil(W * d) || c.height !== Math.ceil(H * d)) { c.width = Math.ceil(W * d); c.height = Math.ceil(H * d); }
  const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
  if (!kind) { SEASON.parts.length = 0; SEASON.kind = ''; SEASON.clean = 1; return; } SEASON.clean = 0;
  const sky = typeof zoomLevel === 'function' && zoomLevel() === 'sky';
  const nMax = Math.round((innerWidth >= 1100 ? 110 : 50) * (sky ? .5 : 1) * (kind === 'petal' ? .35 : 1));
  if (SEASON.kind !== kind) { SEASON.kind = kind; SEASON.parts.length = 0; }
  const P = SEASON.parts; while (P.length < nMax) P.push({ x: Math.random() * W, y: Math.random() * H, z: .4 + Math.random() * .6, ph: Math.random() * 6.28 }); if (P.length > nMax) P.length = nMax;
  g.setTransform(d, 0, 0, d, 0, 0);
  const t = now / 1000;
  for (const p of P) {
    if (kind === 'snow') { p.y += 1.1 * p.z + .3; p.x += Math.sin(t + p.ph) * .5 * p.z; g.fillStyle = `rgba(255,255,255,${.35 + .45 * p.z})`; g.beginPath(); g.arc(p.x, p.y, 1 + 1.6 * p.z, 0, 7); g.fill(); }
    else if (kind === 'rain') { p.y += 9 * p.z + 4; p.x -= 2 * p.z; g.strokeStyle = `rgba(190,210,235,${.18 + .3 * p.z})`; g.lineWidth = 1; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + 2.2 * p.z, p.y - 11 * p.z); g.stroke(); }
    else { p.y += .7 * p.z + .2; p.x += Math.sin(t * .8 + p.ph) * .9 + .3; g.save(); g.translate(p.x, p.y); g.rotate(t + p.ph); g.fillStyle = `rgba(255,190,210,${.5 + .4 * p.z})`; g.beginPath(); g.ellipse(0, 0, 2.6 * p.z + 1, 1.4 * p.z + .6, 0, 0, 7); g.fill(); g.restore(); }
    if (p.y > H + 12) { p.y = -12; p.x = Math.random() * W; } if (p.x < -12) p.x = W + 10; if (p.x > W + 12) p.x = -10;
  }
  if (kind === 'rain') { g.fillStyle = 'rgba(20,30,45,.12)'; g.fillRect(0, 0, W, H); }
}
setTimeout(() => { const m = document.getElementById('map'); if (!m || SEASON.wx) return;
  const c = document.createElement('canvas'); c.id = 'wxLayer'; c.setAttribute('aria-hidden', 'true'); c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none';
  m.after(c); SEASON.wx = c; SEASON.raf = requestAnimationFrame(wxLoop); }, 0);
window.GFX_SEASON = (m, y) => { if (S) { S.month = m; if (y) S.year = y; } SEASON.key = ''; req(); };

/* ───── 배(부대가 바다에 있을 때) — 뱃머리 높은 나무 배, 흰 돛에 나라 색 띠, 노·물자국 ───── */
function drawShip(x, y, u, col) {
  if (GFX.old) return drawShip_old(x, y, u, col);
  const c = ctx, lw = v => Math.max(.8, u * v);
  c.strokeStyle = 'rgba(235,248,255,.55)'; c.lineWidth = lw(.07); // 물자국
  c.beginPath(); c.moveTo(x - u * 1.25, y + u * .05); c.quadraticCurveTo(x - u * 2, y + u * .1, x - u * 2.6, y - u * .05); c.moveTo(x - u * 1.2, y + u * .2); c.quadraticCurveTo(x - u * 1.9, y + u * .38, x - u * 2.5, y + u * .42); c.stroke();
  c.fillStyle = 'rgba(0,20,40,.35)'; c.beginPath(); c.ellipse(x, y + u * .12, u * 1.35, u * .18, 0, 0, 7); c.fill();
  c.strokeStyle = '#2a1a0e'; c.lineWidth = lw(.06); for (let k = 0; k < 5; k++) { const ox = x - u * .8 + k * u * .38; c.beginPath(); c.moveTo(ox, y - u * .2); c.lineTo(ox - u * .18, y + u * .22); c.stroke(); }
  c.fillStyle = '#5b3a20'; c.beginPath(); c.moveTo(x - u * 1.25, y - u * .62); c.lineTo(x + u * .95, y - u * .45); c.quadraticCurveTo(x + u * 1.45, y - u * .55, x + u * 1.55, y - u * 1.0); c.quadraticCurveTo(x + u * 1.3, y + u * .05, x + u * .2, y + u * .05); c.quadraticCurveTo(x - u * .9, y + u * .05, x - u * 1.25, y - u * .62); c.fill();
  c.fillStyle = '#7a5230'; c.fillRect(x - u * 1.15, y - u * .6, u * 2.1, u * .1);
  c.fillStyle = '#3e2814'; c.fillRect(x - u * 1.2, y - u * .98, u * .5, u * .38); c.fillStyle = col; c.fillRect(x - u * 1.25, y - u * 1.02, u * .6, u * .08);
  c.fillStyle = col; for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(x - u * .55 + k * u * .3, y - u * .58, u * .1, Math.PI, 0); c.fill(); }
  c.strokeStyle = '#2a1a0e'; c.lineWidth = lw(.08); c.beginPath(); c.moveTo(x + u * .05, y - u * .55); c.lineTo(x + u * .05, y - u * 2.75); c.moveTo(x - u * .62, y - u * 2.45); c.lineTo(x + u * .72, y - u * 2.45); c.stroke();
  c.fillStyle = '#f1e9d6'; c.beginPath(); c.moveTo(x - u * .6, y - u * 2.42); c.lineTo(x + u * .7, y - u * 2.42); c.quadraticCurveTo(x + u * .95, y - u * 1.6, x + u * .7, y - u * .8); c.lineTo(x - u * .6, y - u * .8); c.quadraticCurveTo(x - u * .38, y - u * 1.6, x - u * .6, y - u * 2.42); c.fill();
  c.fillStyle = col; c.fillRect(x - u * .55, y - u * 2.05, u * 1.33, u * .26); c.fillRect(x - u * .52, y - u * 1.35, u * 1.3, u * .18);
  c.strokeStyle = 'rgba(60,40,20,.35)'; c.lineWidth = lw(.04); c.beginPath(); c.moveTo(x - u * .6, y - u * 2.42); c.lineTo(x - u * .6, y - u * .8); c.stroke();
  c.fillStyle = col; c.beginPath(); c.moveTo(x + u * .05, y - u * 2.75); c.lineTo(x + u * .55, y - u * 2.65); c.lineTo(x + u * .05, y - u * 2.52); c.fill();
}

/* ───── 휴대폰 윗줄 겹침 고치기: 「옛 지도」 상자가 날짜·금·병력 줄을 가리지 않게, 윗줄 높이 바로 아래로 ───── */
(() => { const fix = () => { const t = document.getElementById('top'), m = document.getElementById('miniBox'); if (!t || !m) return;
  if (innerWidth >= 700) { m.style.top = ''; return; } const b = t.getBoundingClientRect(), r = document.getElementById('res');
  const bottom = Math.max(r ? r.getBoundingClientRect().bottom : 0, 0); const want = Math.round(bottom + 6) + 'px'; if (m.style.top !== want) m.style.top = want; };
  addEventListener('resize', fix); setInterval(fix, 1200); setTimeout(fix, 300);
  const st = document.createElement('style'); st.textContent = '@media (max-width:699px){body:has(#modal.on) #miniBox{visibility:hidden}#verTag{top:auto!important;bottom:1px;opacity:.4!important}}@media (max-width:430px){#res{font-size:12px!important;line-height:1.2!important;gap:0 10px!important}}'; document.head.appendChild(st); })();

/* ───── 왕 얼굴(상상도) — 「천하의 왕들」·외교 창의 동그라미(.kface)에 끼움 ─────
   기록에 나오는 옷차림의 큰 갈래만 따라 직접 그린 그림: 백제 검은 비단관에 금꽃 꾸미개·자주 도포, 신라(김춘추, 649년 당 옷 받아들임) 복두·붉은 단령,
   고구려 깃털 꽂은 절풍(조우관)·붉은 옷, 당 고종 복두·누런 옷, 왜(아스카) 검은 관·보랏빛 옷. 얼굴은 지어 그린 것(상상도). */
const KFACE = {
  baekje: { robe: '#6b3a8c', trim: '#e8d6a0', hat: 'bj', beard: 'short', age: 1 },
  silla: { robe: '#9a2a2a', trim: '#e9d9b0', hat: 'bokdu', beard: 'long', age: 1 },
  goguryeo: { robe: '#a3302a', trim: '#2a2a2a', hat: 'feather', beard: 'mous', age: 1, fierce: 1 },
  tang: { robe: '#c9a227', trim: '#7a2a1a', hat: 'bokdu', beard: 'thin', age: 0 },
  wa: { robe: '#5b4a8a', trim: '#e0d6c0', hat: 'wa', beard: 'none', age: 0 },
  tibet: { robe: '#8a5a2a', trim: '#c94a2a', hat: 'fur', beard: 'mous', age: 1 },
  emishi: { robe: '#5a4a38', trim: '#c9b080', hat: 'band', beard: 'full', age: 1 },
};
function kingSVG(f, col) { return faceSVG(KFACE[f] || { robe: '#4a5a6a', trim: '#ddd', hat: 'band', beard: 'short', age: 0 }, col, 'k' + f); }
function faceSVG(p, col, uid) {
  const sk = p.young ? '#efd0a8' : '#e8c49a', sd = '#c99a70', pl = p.plume || col;
  const hat = {
    bj: `<path d="M30 40 Q30 18 50 16 Q70 18 70 40 Z" fill="#141414"/><path d="M33 38 Q50 32 67 38" stroke="#3a3a3a" stroke-width="2" fill="none"/>
         <path d="M38 22 q-4-10 2-16 q2 8 4 6 q2-8 6-10 q0 9 3 9 q2-6 6-5 q-3 8-1 16z" fill="#e0b84a" stroke="#8a6a1a" stroke-width=".8"/>
         <path d="M28 30 q-8-6-6-14 q4 6 7 6 z M72 30 q8-6 6-14 q-4 6-7 6 z" fill="#e0b84a"/>`,
    bokdu: `<path d="M31 40 Q31 17 50 15 Q69 17 69 40 Z" fill="#141414"/><rect x="31" y="36" width="38" height="6" fill="#1e1e1e"/>
         <path d="M31 30 L8 26 L8 30 L31 35 Z M69 30 L92 26 L92 30 L69 35 Z" fill="#141414"/>`,
    feather: `<path d="M33 40 Q34 14 50 10 Q66 14 67 40 Z" fill="#7a2a1a"/><path d="M33 38 L67 38" stroke="#e0b84a" stroke-width="2"/>
         <path d="M40 18 Q30 2 34 -4 Q42 6 44 16 Z M60 18 Q70 2 66 -4 Q58 6 56 16 Z" fill="#f2efe6" stroke="#9a948a" stroke-width=".8"/>
         <path d="M37 6 l5 8 M63 6 l-5 8" stroke="#9a948a" stroke-width=".7"/>`,
    wa: `<path d="M33 38 Q33 10 50 8 Q67 10 67 38 Z" fill="#161616"/><path d="M50 8 L50 -2" stroke="#161616" stroke-width="6"/><rect x="33" y="34" width="34" height="5" fill="#2a2a2a"/>`,
    fur: `<path d="M28 40 Q28 14 50 12 Q72 14 72 40 Z" fill="#7a5a3a"/><path d="M26 40 Q50 30 74 40 L74 45 Q50 36 26 45 Z" fill="#d8c8a8"/>`,
    band: `<path d="M32 36 Q32 16 50 14 Q68 16 68 36 Z" fill="#2a2018"/><rect x="31" y="31" width="38" height="5" fill="${p.trim}"/>`,
    helm: `<path d="M29 44 Q27 14 50 11 Q73 14 71 44 L66 44 Q66 24 50 22 Q34 24 34 44 Z" fill="#3a3a40"/><path d="M28 34 Q50 26 72 34 L73 39 Q50 31 27 39 Z" fill="#5a5a64"/>
         <path d="M50 11 L50 4" stroke="#8a7a40" stroke-width="2.5"/><path d="M50 5 Q${p.tassel ? '40 -2 38 10' : '58 -6 66 4 Q58 2 52 9'}" fill="${pl}" stroke="${pl}" stroke-width="2"/>
         <path d="M30 44 L26 62 L34 60 Z M70 44 L74 62 L66 60 Z" fill="#4a4a52"/><path d="M44 20 L50 13 L56 20" stroke="#c9a640" stroke-width="1.6" fill="none"/>`,
    monk: `<path d="M34 38 Q34 22 50 21 Q66 22 66 38" fill="#e0bc92"/>`,
  }[p.hat];
  const beard = {
    short: `<path d="M40 66 Q50 76 60 66 Q57 72 50 73 Q43 72 40 66Z" fill="#2a2018"/><path d="M42 61 Q50 58 58 61 Q50 63 42 61Z" fill="#2a2018"/>`,
    long: `<path d="M40 64 Q50 90 60 64 Q57 76 50 84 Q43 76 40 64Z" fill="#2a2018"/><path d="M41 61 Q50 57 59 61 Q50 64 41 61Z" fill="#2a2018"/>`,
    mous: `<path d="M38 62 Q44 57 50 60 Q56 57 62 62 Q56 61 50 63 Q44 61 38 62Z" fill="#1e1610"/><path d="M45 68 Q50 74 55 68 Q50 70 45 68Z" fill="#1e1610"/>`,
    thin: `<path d="M44 61 Q50 59 56 61" stroke="#2a2018" stroke-width="1.5" fill="none"/><path d="M48 68 L50 77 L52 68Z" fill="#2a2018"/>`,
    full: `<path d="M36 56 Q36 80 50 84 Q64 80 64 56 Q60 70 50 70 Q40 70 36 56Z" fill="#3a2c20"/>`,
    none: '',
  }[p.beard];
  const brow = p.fierce ? `<path d="M38 45 L46 48 M62 45 L54 48" stroke="#1a1410" stroke-width="2.4" stroke-linecap="round"/>` : `<path d="M39 46 Q42 44 46 46 M54 46 Q58 44 61 46" stroke="#1a1410" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
  return `<svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true" style="display:block;border-radius:50%">
  <defs><radialGradient id="kbg${uid}" cx=".5" cy=".35" r=".7"><stop offset="0" stop-color="${col}" stop-opacity=".95"/><stop offset="1" stop-color="#0b1620"/></radialGradient>
  <pattern id="lam${uid}" width="6" height="5" patternUnits="userSpaceOnUse"><rect width="6" height="5" fill="#2a2a30"/><rect x=".5" y=".5" width="5" height="3.6" rx="1" fill="#8a8a94"/></pattern></defs>
  <rect width="100" height="100" fill="url(#kbg${uid})"/>
  <path d="M14 100 Q18 74 38 70 L62 70 Q82 74 86 100 Z" fill="${p.robe}"/>${p.armor ? `<path d="M14 100 Q18 74 38 70 L62 70 Q82 74 86 100 Z" fill="url(#lam${uid})" opacity=".55"/><path d="M18 84 Q26 72 38 71 L36 82 Z M82 84 Q74 72 62 71 L64 82 Z" fill="${pl}" opacity=".85"/>` : ''}
  <path d="M38 70 L50 88 L62 70" fill="none" stroke="${p.trim}" stroke-width="3"/><path d="M38 70 Q50 80 62 70" fill="#f0e8d8" opacity=".9"/>
  <rect x="44" y="58" width="12" height="14" fill="${sd}"/>
  <ellipse cx="50" cy="50" rx="15" ry="18" fill="${sk}"/>
  <ellipse cx="35.5" cy="51" rx="2.6" ry="4" fill="${sd}"/><ellipse cx="64.5" cy="51" rx="2.6" ry="4" fill="${sd}"/>
  ${brow}<ellipse cx="43" cy="50.5" rx="2" ry="1.3" fill="#1a1410"/><ellipse cx="57" cy="50.5" rx="2" ry="1.3" fill="#1a1410"/>
  <path d="M50 51 L48 58 L51 58.5" stroke="${sd}" stroke-width="1.3" fill="none"/>
  <path d="M45 63 Q50 65 55 63" stroke="#8a4a3a" stroke-width="1.4" fill="none"/>
  ${p.age ? '<path d="M41 55 Q43 56 44 55 M56 55 Q57 56 59 55" stroke="#c09070" stroke-width=".8" fill="none"/>' : ''}
  ${beard}${hat}</svg>`;
}
(() => { const fill = root => { for (const el of root.querySelectorAll('.kface:not([data-drawn])')) { const f = el.dataset.face; if (GFX.old || !f) continue;
    const col = (() => { try { return F(f).c; } catch (e) { return '#4a5a6a'; } })();
    el.dataset.drawn = '1'; el.title = '상상도'; el.style.overflow = 'hidden'; el.style.padding = '0'; el.innerHTML = kingSVG(f, col); } };
  const go = () => { const mb = document.getElementById('mbox') || document.body; new MutationObserver(() => fill(document)).observe(document.body, { childList: true, subtree: true }); fill(document); };
  setTimeout(go, 0); })();
window.GFX_KINGS = () => Object.keys(KFACE).map(f => `<div style="display:inline-block;width:96px;height:96px;margin:6px;border-radius:50%;border:3px solid #ffd56a;overflow:hidden">${kingSVG(f, (() => { try { return F(f).c; } catch (e) { return '#555'; } })())}</div>`).join('');

/* ───── 장수 얼굴(상상도): 이름난 장수는 따로, 나머지는 나라·능력으로 (무력 높으면 투구·갑옷) ───── */
const OFACE = {
  계백: { robe: '#22406a', trim: '#c9a640', hat: 'helm', armor: 1, beard: 'short', fierce: 1, age: 1, plume: '#2f7bff' },
  흑치상지: { robe: '#22406a', trim: '#c9a640', hat: 'helm', armor: 1, beard: 'mous', fierce: 1, age: 1, plume: '#2f7bff' },
  성충: { robe: '#5a3a6a', trim: '#e8d6a0', hat: 'band', beard: 'long', age: 1 },
  흥수: { robe: '#5a3a6a', trim: '#e8d6a0', hat: 'band', beard: 'long', age: 1 },
  도침: { robe: '#6a6a6a', trim: '#a89a80', hat: 'monk', beard: 'none', age: 1 },
  귀실복신: { robe: '#22406a', trim: '#c9a640', hat: 'helm', armor: 1, beard: 'full', age: 1, plume: '#2f7bff' },
  김유신: { robe: '#6a5a20', trim: '#e0c060', hat: 'helm', armor: 1, beard: 'long', age: 1, plume: '#e0b020' },
  관창: { robe: '#7a2a2a', trim: '#e0c060', hat: 'helm', armor: 1, beard: 'none', young: 1, plume: '#e0b020' },
  반굴: { robe: '#7a2a2a', trim: '#e0c060', hat: 'helm', armor: 1, beard: 'none', young: 1, plume: '#e0b020' },
  연개소문: KFACE.goguryeo, 보장왕: { robe: '#7a2a5a', trim: '#e0c060', hat: 'feather', beard: 'thin', age: 1 },
  양만춘: { robe: '#7a2a2a', trim: '#2a2a2a', hat: 'helm', armor: 1, beard: 'full', age: 1, plume: '#c8372d' },
  대조영: { robe: '#7a2a2a', trim: '#2a2a2a', hat: 'helm', armor: 1, beard: 'mous', fierce: 1, plume: '#c8372d' },
  소정방: { robe: '#7a5a20', trim: '#c9a640', hat: 'helm', armor: 1, beard: 'long', age: 1, tassel: 1, plume: '#c0302a' },
  의자왕: KFACE.baekje, 김춘추: KFACE.silla, 고종: KFACE.tang, 나카노오에: KFACE.wa,
};
function offFace(name, f) {
  const key = String(name || '').split(' ')[0]; if (OFACE[key]) return OFACE[key];
  let o = null; try { o = S && S.offs.find(x => x.name === name); } catch (e) {}
  f = f || o?.f; const k = KFACE[f] || { robe: '#4a5a6a', trim: '#ddd', hat: 'band' }, h = hash(key.length * 7.3 + key.charCodeAt(0) * .013 + (key.charCodeAt(1) || 0) * .007);
  const war = o ? o.war : 60, beard = ['short', 'mous', 'long', 'thin', 'full', 'none'][Math.floor(h * 6)];
  if (war >= 78) return { robe: tone(k.robe, -.25), trim: k.trim, hat: 'helm', armor: 1, beard, fierce: h > .6, age: h > .4, plume: (() => { try { return F(f).c; } catch (e) { return '#888'; } })() };
  return { robe: k.robe, trim: k.trim, hat: f === 'silla' || f === 'tang' ? 'bokdu' : f === 'goguryeo' ? 'feather' : f === 'wa' ? 'wa' : 'band', beard, age: h > .35 };
}
(() => { const fill = () => { if (GFX.old) return; for (const el of document.querySelectorAll('.oface:not([data-drawn])')) { const nm = el.dataset.name, f = el.dataset.face;
    const col = el.dataset.col || (() => { try { return F(f).c; } catch (e) { return '#4a5a6a'; } })();
    el.dataset.drawn = '1'; el.title = '상상도'; el.style.overflow = 'hidden'; el.style.padding = '0'; el.style.background = 'none'; el.textContent = '';
    el.innerHTML = faceSVG(offFace(nm, f), col, 'o' + (GFX.fid = (GFX.fid || 0) + 1)); } };
  setTimeout(() => { new MutationObserver(fill).observe(document.body, { childList: true, subtree: true }); fill(); }, 0);
  const st = document.createElement('style'); st.textContent = '.pk:has(> .oface.sm){position:relative;padding-left:64px!important;min-height:58px}.oface.sm{position:absolute;left:12px;top:50%;transform:translateY(-50%);width:42px;height:42px;border-radius:50%;overflow:hidden;border:2px solid #ffd56a;display:block}'; document.head.appendChild(st); })();
window.GFX_FACES = names => names.map(n => `<div style="display:inline-block;text-align:center;margin:6px;color:#eee;font:13px sans-serif"><div class="oface" data-name="${n}" style="width:96px;height:96px;border-radius:50%;border:3px solid #ffd56a"></div>${n}</div>`).join('');

/* ───── 도읍마다 다른 생김새 ─────
   사비(웅진 자리): 정림사 터 다섯 층 돌탑(지금도 남아 있음) · 서라벌: 황룡사 아홉 층 나무탑(645년 세움, 1238년 불탐)
   평양: 겹성(바깥 성벽 한 겹 더, 장안성) · 장안: 긴 성벽과 큰 문(주작문 자리, 문 셋). 모양은 큰 갈래만 따른 그림. */
function pagodaStone(x, y, sc) { const c = ctx; c.save(); c.translate(x, y); c.scale(sc, sc);
  c.fillStyle = '#9a9488'; c.fillRect(-3.2, -1.2, 6.4, 1.2);
  for (let k = 0; k < 5; k++) { const w = 3 - k * .42, yb = -1.2 - k * 2.6; c.fillStyle = '#d6d0c2'; c.fillRect(-w * .55, yb - 1.7, w * 1.1, 1.7); c.fillStyle = '#a8a294'; c.beginPath(); c.moveTo(-w - .5, yb - 1.7); c.quadraticCurveTo(0, yb - 2.3, w + .5, yb - 1.7); c.lineTo(w * .7, yb - 2.5); c.lineTo(-w * .7, yb - 2.5); c.closePath(); c.fill(); }
  c.strokeStyle = '#6a6458'; c.lineWidth = .4; c.beginPath(); c.moveTo(0, -14.5); c.lineTo(0, -17); c.stroke(); c.restore(); }
function pagodaWood(x, y, sc, col) { const c = ctx; c.save(); c.translate(x, y); c.scale(sc, sc);
  c.fillStyle = '#9a9070'; c.fillRect(-4.2, -1.2, 8.4, 1.2);
  for (let k = 0; k < 9; k++) { const w = 3.6 - k * .26, yb = -1.2 - k * 2.4; c.fillStyle = '#8a2a1e'; c.fillRect(-w * .6, yb - 1.5, w * 1.2, 1.5); c.fillStyle = '#e8dcc0'; c.fillRect(-w * .25, yb - 1.2, w * .5, .8);
    c.fillStyle = '#3c3f46'; c.beginPath(); c.moveTo(-w - .8, yb - 1.4); c.quadraticCurveTo(-w * .4, yb - 1.7, -w * .5, yb - 2.4); c.lineTo(w * .5, yb - 2.4); c.quadraticCurveTo(w * .4, yb - 1.7, w + .8, yb - 1.4); c.quadraticCurveTo(0, yb - 2, -w - .8, yb - 1.4); c.fill(); }
  c.strokeStyle = '#c9a640'; c.lineWidth = .5; c.beginPath(); c.moveTo(0, -23); c.lineTo(0, -27); c.stroke(); for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(0, -23.6 - k * 1.1, .45, 0, 7); c.stroke(); } c.restore(); }
function castleBack(id, col) {
  const c = ctx;
  if (id === 'pyeongyang' || id === 'changan') { // 바깥 성벽 한 겹
    const w = id === 'changan' ? 30 : 25; c.fillStyle = '#a89a7a'; c.beginPath(); c.moveTo(-w, 1); c.lineTo(-w + 4, -12); c.lineTo(w - 4, -12); c.lineTo(w, 1); c.lineTo(w - 3, 2); c.lineTo(w - 6, -10); c.lineTo(-w + 6, -10); c.lineTo(-w + 3, 2); c.closePath(); c.fill();
    c.fillStyle = '#8e8266'; for (let q = -w + 5; q < w - 5; q += 2.6) c.fillRect(q, -13.4, 1.5, 1.4);
    for (const tx of [-w + 3, w - 3]) { c.fillStyle = '#b8ab8c'; c.fillRect(tx - 2.2, -6, 4.4, 7); c.fillStyle = col; c.beginPath(); c.moveTo(tx - 3.4, -6); c.lineTo(tx, -9); c.lineTo(tx + 3.4, -6); c.fill(); }
  }
  if (id === 'seorabeol') pagodaWood(-14, -3, .62, col);
}
function castleFront(id, col) {
  if (id === 'ungjin') pagodaStone(19, 5, 1);
  if (id === 'changan') { const c = ctx; // 문 셋 큰 문루
    c.fillStyle = '#2a2016'; for (const gx of [-9, 9]) { c.beginPath(); c.moveTo(gx - 2, 9); c.lineTo(gx - 2, 5.5); c.quadraticCurveTo(gx, 3.6, gx + 2, 5.5); c.lineTo(gx + 2, 9); c.fill(); } }
}
window.GFX_REVEAL = () => { if (!EXP) return; EXP.fill(1); if (V.vis) V.vis.fill(1); V.dirtyF = true; req(); }; // 시험용: 안개 걷기

/* 행군: 한 달 진행 때 부대가 길을 따라 움직이는 동안 군사는 발맞춰 들썩이고, 배는 물결 따라 흔들림 */
function marchBob(a, k, u, ship) { if (GFX.old || !(V.anim < 1 && a.anim && a.anim.length > 1)) return 0; const t = performance.now();
  return ship ? Math.sin(t / 260 + k * .9) * u * .12 : -Math.abs(Math.sin(t / 110 + (k % 2) * 1.57)) * u * .22; }

/* 5차: 창·단추·글꼴 한 벌 — 윗줄 단추(.tb)와 같은 옻칠 바탕 + 금테. 자리·크기·번호·이름은 그대로, 모양만. 옛 지도면 원래 모양 */
(function uiSkin() {
  const L = 'linear-gradient(180deg,#232b3f,#121725)', LH = 'linear-gradient(180deg,#2b3550,#161c2c)';
  const box = p => `${p} .box{background:radial-gradient(120% 60% at 50% 0%,rgba(255,213,106,.07),transparent 60%),linear-gradient(180deg,#17202f,#0e1420);border:1.5px solid #b8913f;box-shadow:inset 0 0 0 1px rgba(255,213,106,.14),inset 0 0 0 4px rgba(10,14,22,.9),inset 0 0 0 5px rgba(184,145,63,.28),0 12px 44px #000c}
${p} .box h2{color:#ffe3a0;letter-spacing:.03em;padding-bottom:6px;margin-bottom:10px;border-bottom:1px solid transparent;border-image:linear-gradient(90deg,#b8913f,rgba(184,145,63,.35) 60%,transparent) 1;text-shadow:0 1px 2px #000}
${p} .box .act{background:${L};border:1.5px solid #8f7234;color:#f3e6c4;box-shadow:inset 0 0 0 1px rgba(255,213,106,.10),0 2px 6px rgba(0,0,0,.4);transition:border-color .12s,box-shadow .12s,transform .12s}
${p} .box .act:hover{border-color:#ffd56a;box-shadow:inset 0 0 0 1px rgba(255,213,106,.25),0 0 10px rgba(255,213,106,.3);transform:translateY(-1px)}
${p} .box .act.main{background:linear-gradient(180deg,#ffe08a,#d9a83a);color:#1a1200;border-color:#ffe08a;box-shadow:0 0 0 1px rgba(0,0,0,.35),0 3px 10px rgba(217,168,58,.35)}
${p} .box .act.warn{background:linear-gradient(180deg,#6a2a24,#3f1814);border-color:#b8913f}
${p} .box .pk{background:linear-gradient(180deg,rgba(35,43,63,.9),rgba(18,23,37,.9));border:1px solid #3a4560;transition:border-color .12s}
${p} .box .pk:hover{border-color:#b8913f}
${p} .box .pk.sel{border-color:#ffd56a;background:linear-gradient(180deg,#3a3420,#221e12)}
${p} .box .chip{background:#121725;border-color:#8f7234;color:#f3e6c4}`;
  const css = `
body.ui2 .act{font-family:'Gowun Dodum',sans-serif}
body.ui2 #panel{background:linear-gradient(180deg,rgba(23,32,47,.42),rgba(14,20,32,.52));border-top:2px solid #b8913f;box-shadow:0 -1px 0 rgba(255,213,106,.18) inset,0 -8px 30px #000a}
body.ui2 #panel .act{background:${L};border:1.5px solid #8f7234;color:#f3e6c4}
body.ui2 #panel .act.main{background:linear-gradient(180deg,#ffe08a,#d9a83a);color:#1a1200;border-color:#ffe08a}
body.ui2 #panel .stats div,body.ui2 #panel .off{background:#121725;border:1px solid #2f3850}
body.ui2 #staffBar button{background:${L};border:1.5px solid #b8913f;color:#f3e6c4;box-shadow:inset 0 0 0 1px rgba(255,213,106,.12),0 3px 10px rgba(0,0,0,.5)}
body.ui2 #staffBar button:hover{border-color:#ffd56a;background:${LH}}
body.ui2 #endt{background:linear-gradient(180deg,#ffe08a,#d9a83a);border:1.5px solid #fff0b8;box-shadow:0 0 0 1px rgba(0,0,0,.45),0 4px 18px rgba(0,0,0,.55),0 0 14px rgba(255,213,106,.25)}
body.ui2 #hintBar button{background:${L};border:1.5px solid #b8913f;color:#f3e6c4}
${box('body.ui2:not(.lay-holo)')}
@media (max-width:1099px){${box('body.ui2')}}
#nyCard .nyIn{word-break:keep-all;overflow-wrap:break-word}#nyCard h2,#nyCard p{text-wrap:balance}
#nyCard .nySun{position:relative;box-shadow:none}
#nyCard .nyIn::before{content:'';position:absolute;left:50%;top:24px;width:300px;height:300px;margin:-90px 0 0 -150px;border-radius:50%;background:radial-gradient(circle closest-side,rgba(255,190,90,.55),rgba(255,160,70,.22) 55%,rgba(255,150,60,0));pointer-events:none}
`;
  const st = document.createElement('style'); st.id = 'uiSkin'; st.textContent = css; document.head.appendChild(st);
  const apply = () => document.body && document.body.classList.toggle('ui2', !GFX.old);
  apply(); /* 바꿀 땐 setOldMap 이 같이 바꿈 */
})();

/* 견본 시험 손잡이: 지도 전체 한 장 (지형 + 성 자리) */
window.MAPDUMP = (sc = 1, names = true) => { if (!TER) renderTerrain(); const c = document.createElement('canvas'); c.width = Math.round(WW * sc); c.height = Math.round(WH * sc); const x = c.getContext('2d');
  x.fillStyle = 'rgb(40,50,64)'; x.fillRect(0, 0, c.width, c.height); x.drawImage(TER, 0, 0, c.width, c.height);
  x.font = `bold ${Math.round(11 * Math.max(1, sc))}px sans-serif`; x.textAlign = 'center';
  CITIES.forEach(ct => { const i = CITY_HEX[ct[0]]; const px = cx(i) * sc, py = cy(i) * sc; x.fillStyle = '#ffd56a'; x.strokeStyle = '#000'; x.lineWidth = 2; x.beginPath(); x.arc(px, py, 4 * Math.max(1, sc), 0, 7); x.fill(); x.stroke();
    if (names) { const nm = (typeof cityName === 'function' ? cityName(ct[0]) : null) || ct[1][0]; x.lineWidth = 3; x.strokeText(nm, px, py - 7 * Math.max(1, sc)); x.fillStyle = '#fff'; x.fillText(nm, px, py - 7 * Math.max(1, sc)); } });
  return { t: Array.from(T).join(""), riv: Array.from(RIV).join(""), url: c.toDataURL('image/jpeg', .86), cols: COLS, rows: ROWS, ww: WW, wh: WH, cities: Object.fromEntries(CITIES.map(ct => { const i = CITY_HEX[ct[0]]; return [ct[0], [i % COLS, (i / COLS) | 0]]; })) }; };
window.MAPCOST = (a, b) => { const p = findPath(CITY_HEX[a], CITY_HEX[b]); return p ? Math.round(p.reduce((s, i) => s + tcost(i), 0) * 10) / 10 : null; };
/* 팔도: 칸마다 도 번호 (가까운 고을 씨앗, 땅 위 거리). 1592판 경계·도 이름에 씀 */
const PROV8 = [
  ['경기도', [[127.0, 37.55], [127.0, 37.26], [126.55, 37.97], [127.45, 37.75]]],
  ['강원도', [[128.9, 37.75], [127.95, 37.34], [127.73, 37.88], [127.3, 38.25], [128.6, 38.2], [129.15, 37.2]]],
  ['충청도', [[126.95, 36.4], [127.49, 36.64], [127.93, 36.99], [126.66, 36.6], [127.4, 36.0]]],
  ['전라도', [[127.15, 35.75], [126.85, 35.16], [126.7, 34.8], [127.39, 35.41], [127.49, 34.95], [126.53, 33.45], [126.5, 35.6]]],
  ['경상도', [[129.21, 35.84], [128.16, 36.41], [128.6, 35.87], [128.08, 35.18], [128.73, 36.57], [128.95, 35.15], [129.3, 36.6]]],
  ['황해도', [[125.72, 38.04], [125.75, 38.6], [126.4, 38.33], [125.2, 38.3]]],
  ['평안도', [[125.75, 39.02], [124.4, 40.1], [125.66, 39.6], [126.6, 40.97], [125.8, 39.9], [126.3, 39.4]]],
  ['함경도', [[127.53, 39.92], [129.2, 40.95], [129.7, 41.6], [129.75, 42.45], [127.44, 39.15], [128.3, 40.4], [128.5, 41.4]]],
];
const PROV = new Int8Array(N).fill(-1);
{ const q = []; const dist = new Float32Array(N).fill(1e9);
  const CP = { hanseong: 0, gangneung: 1, usan: 1, ungjin: 2, wansan: 3, gwangju: 3, yeosu: 3, tamna: 3, seorabeol: 4, geumgwan: 4, jinju: 4, haeju: 5, pyeongyang: 6, seoanpyeong: 6, gungnae: 6, okjeo: 7 };
  for (const id in CP) { const i = CITY_HEX[id]; if (i != null && PROV[i] < 0) { dist[i] = 0; PROV[i] = CP[id]; q.push(i); } } /* 성 칸은 제 도에 먼저 */
  PROV8.forEach(([nm, pts], k) => pts.forEach(([lo, la]) => { const i = hexAt(lo, la); if (T[i] >= 2 && dist[i] > 0) { dist[i] = 0; PROV[i] = k; q.push(i); } }));
  /* 한반도 안(압록·두만 남쪽)만 */
  const inK = i => { const lo = lonOf(i), la = latOf(i); return lo > 124.1 && la < 43.1 && la > 33 && !(la > 41.6 && lo < 128.2) && !(lo < 125.2 && la > 40.3) && !(la > 42.2 && lo > 130.6); };
  for (let h = 0; h < q.length; h++) { const i = q[h]; for (const j of NBS[i]) if (T[j] >= 2 && PROV[j] < 0 && inK(j)) { PROV[j] = PROV[i]; q.push(j); } }
}
window.MAPKOREA = (era = 2, sc = 2.2) => {
  if (!TER) renderTerrain();
  const L = lx(123.6), Tp = ly(43.3), Rr = lx(131.2), B = ly(33.0), W = Math.round((Rr - L) * sc), H = Math.round((B - Tp) * sc);
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  x.fillStyle = 'rgb(40,50,64)'; x.fillRect(0, 0, W, H); x.drawImage(TER, L * (TER.width / WW), Tp * (TER.height / WH), (Rr - L) * (TER.width / WW), (B - Tp) * (TER.height / WH), 0, 0, W, H);
  const P = i => [(cx(i) - L) * sc, (cy(i) - Tp) * sc];
  /* 나눔: 1592 = 팔도, 660 = 그해 세 나라(성 주인 → 그 성 영역) */
  const sc660 = SCEN.s660, own660 = {}; sc660.factions.forEach(f => f.cities.forEach(id => own660[id] = f.id));
  const key = i => era === 2 ? PROV[i] : (PROV[i] >= 0 || T[i] >= 2 ? (own660[CITIES[REG[i]]?.[0]] || '-') : null);
  const COL660 = { baekje: '#2f7bff', silla: '#e0b020', goguryeo: '#c8372d' };
  const PCOL = ['#7fd1ff', '#9be27a', '#ffd56a', '#ff9a6a', '#d79bff', '#6ae2c8', '#ff7aa8', '#c8c8ff'];
  x.globalAlpha = .22;
  for (let i = 0; i < N; i++) { if (T[i] < 2 || PROV[i] < 0) continue; const k = key(i); const col = era === 2 ? PCOL[k] : COL660[k]; if (!col) continue;
    const [px, py] = P(i); x.fillStyle = col; x.beginPath(); for (let a = 0; a < 6; a++) { const t = Math.PI / 6 + a * Math.PI / 3; x.lineTo(px + Math.cos(t) * R * sc, py + Math.sin(t) * R * sc); } x.fill(); }
  x.globalAlpha = 1; x.lineCap = 'round';
  /* 경계선: 이웃 칸과 나눔이 다르면 그 변을 그림 */
  for (let i = 0; i < N; i++) { if (T[i] < 2 || PROV[i] < 0) continue; const k = key(i); const [px, py] = P(i);
    for (const j of NBS[i]) { if (j < i || T[j] < 2 || PROV[j] < 0) continue; if (key(j) === k) continue; const [qx, qy] = P(j);
      const mx = (px + qx) / 2, my = (py + qy) / 2, dx = qy - py, dy = -(qx - px), l = Math.hypot(dx, dy) || 1, h = R * sc * .58;
      x.strokeStyle = 'rgba(0,0,0,.55)'; x.lineWidth = 5; x.beginPath(); x.moveTo(mx - dx / l * h, my - dy / l * h); x.lineTo(mx + dx / l * h, my + dy / l * h); x.stroke();
      x.strokeStyle = era === 2 ? '#fff0c0' : '#ffffff'; x.lineWidth = 2.2; x.setLineDash([6, 4]); x.stroke(); x.setLineDash([]); } }
  /* 도 이름 */
  x.textAlign = 'center'; x.font = 'bold 30px "Nanum Myeongjo", serif';
  const ANC = [[126.75, 37.15], [128.35, 37.5], [127.55, 36.6], [126.55, 34.75], [128.5, 36.1], [125.55, 38.42], [125.95, 40.25], [128.7, 41.1]];
  if (era === 2) PROV8.forEach(([nm], k) => { const px = (lx(ANC[k][0]) - L) * sc, py = (ly(ANC[k][1]) - Tp) * sc;
    x.lineWidth = 5; x.strokeStyle = 'rgba(0,0,0,.7)'; x.strokeText(nm, px, py); x.fillStyle = '#fff6d8'; x.fillText(nm, px, py); });
  if (era === 1) [['고구려', 126.3, 40.2, '#ff9a8a'], ['신라', 128.55, 36.3, '#ffe28a'], ['백제', 126.55, 36.05, '#9ac4ff']].forEach(([nm, lo, la, col]) => { const px = (lx(lo) - L) * sc, py = (ly(la) - Tp) * sc;
    x.lineWidth = 5; x.strokeStyle = 'rgba(0,0,0,.7)'; x.strokeText(nm, px, py); x.fillStyle = col; x.fillText(nm, px, py); });
  /* 성 */
  x.font = 'bold 19px sans-serif';
  CITIES.forEach(ct => { if (ct[5] !== 'k' && !['tsushima'].includes(ct[0])) return; const i = CITY_HEX[ct[0]]; const [px, py] = P(i); if (px < 0 || py < 0 || px > W || py > H) return;
    const isNew = ['haeju', 'gwangju', 'jinju'].includes(ct[0]);
    x.fillStyle = isNew ? '#ff5a3c' : '#ffd56a'; x.strokeStyle = '#000'; x.lineWidth = 2; x.beginPath(); x.arc(px, py, isNew ? 9 : 7, 0, 7); x.fill(); x.stroke();
    let nm = ct[1][era]; if (ct[0] === 'gwangju' && era === 2) nm = '빛고을 광주';
    x.lineWidth = 4; x.strokeStyle = 'rgba(0,0,0,.8)'; x.strokeText(nm, px, py - 14); x.fillStyle = isNew ? '#ffd0c0' : '#fff'; x.fillText(nm, px, py - 14);
    if (ct[0] === 'gwangju' && era === 1) { x.font = 'bold 15px sans-serif'; const sub = '지금의 빛고을 광주'; x.textAlign = 'right'; x.lineWidth = 4; x.strokeText(sub, px - 4, py + 26); x.fillStyle = '#ffe9a0'; x.fillText(sub, px - 4, py + 26); x.textAlign = 'center'; x.font = 'bold 19px sans-serif'; } });
  return c.toDataURL('image/jpeg', .88);
};
/* ───────── 시작 ───────── */
renderTerrain();
resize();
const start = d => {
  renderCards();
  if (d && d.s) { try { load(d.s); if (d.cam) Object.assign(V.cam, d.cam); $('title').classList.remove('on'); refresh(); return; } catch (e) {} }
};
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
/* ───────── 참모 ───────── */
// 동해천하 — 참모(말로 보고하고, 말을 알아듣는 참모) 1단계: 정해진 말 알아듣기 + 실제 판 계산 건의
const STAFF = { tts: null, dict: null, listening: false, lines: [] };
V.voice = true;

/* ───── 말하기 ───── */
(async () => {
  try { if (window.claude?.use) STAFF.tts = await window.claude.use('tts'); } catch (e) {}
  try { if (window.claude?.use) STAFF.dict = await window.claude.use('dictation'); } catch (e) {}
  if (STAFF.dict) {
    STAFF.dict.onFinal(({ text }) => { listenShow(text, true); heardFinal(text); });
    STAFF.dict.onPartial(({ text }) => listenShow(text, false));
    STAFF.dict.onState(({ state }) => { STAFF.listening = state === 'listening'; micUI(); });
  }
  micUI();
})();
// 말하고, 말이 끝나면 풀리는 약속을 돌려준다
/* 읽기 빠르기 (총사령관 1227s): 정상 진행 = 화면 글을 책 읽듯 끝까지, 빠른 진행 = 한 문장 + 「오케이?」. 처음 하는 분은 정상, 저장 판이 있던 분은 빠름 */
const PACE = { get v() { try { const x = localStorage.getItem('donghae_pace'); if (x && localStorage.getItem('donghae_pace_pick')) return x; return 'fast'; } catch (e) { return 'fast'; } }, set(x) { try { localStorage.setItem('donghae_pace', x); localStorage.setItem('donghae_pace_pick', '1'); } catch (e) {} toast(x === 'fast' ? '빠른 진행: 한 문장만 읽습니다' : '정상 진행: 글을 끝까지 읽어 드립니다'); paceUI(); } };
function paceUI() { const b = $('bPace'); if (b) b.textContent = innerWidth < 600 ? (PACE.v === 'fast' ? '⏩' : '📖') : PACE.v === 'fast' ? '⏩ 빠른 진행' : '📖 정상 진행'; }
function modalFull(noT) { const c = $('mbox').cloneNode(true); c.querySelectorAll('.grip,.row,button,canvas,.sc,.kq,.kface,script,style' + (noT ? ',h2' : '')).forEach(x => x.remove()); c.querySelectorAll('h1,h2,h3,p,div,li,br,.quote').forEach(x => x.append(' ')); return c.textContent.replace(/\s+/g, ' ').replace(/^참모 보고 — /, '').trim(); }
function staffSay(text, opt) {
  if (!text || !String(text).trim()) return Promise.resolve();
  if (V.bookOn && !opt?.book && !$('modal').classList.contains('on')) return Promise.resolve(); /* 1230x 시험병: 책 듣는 중 남은 창이 뜨면 그 창은 읽고 답도 받음(말로만 하는 분이 갇혔음) */ // 1230m 오디오북 듣는 동안 참모는 조용히
  if (!V.voice) return Promise.resolve();
  STAFF.voiceKind = opt?.voice || (opt?.field ? fieldVoice() : 'F1'); // 현장 장수 보고는 다른 목소리 (겹치지 않음: 새 말이 앞 말을 끊음)
  let plain = String(text).replace(/<[^>]+>/g, '');
  if (!opt?.full && !opt?.voice && !opt?.field && plain.length > 70 && PACE.v === 'fast') { STAFF.lastFull = plain; plain = sayShort(plain); } // 짧게: 한두 문장만, 「자세히」 하면 다 말함
  const id = STAFF.sayId = (STAFF.sayId || 0) + 1;
  try { speechSynthesis.cancel(); } catch (e) {}
  STAFF.speaking = true; STAFF.said = plain; STAFF.saidAt = Date.now(); STAFF.sayStart = Date.now() + 60000; // 실제 소리가 시작되면(onstart·파일 재생) 다시 잡음
  // 마이크를 켜 두셨으면 참모가 말하는 중에도 계속 듣는다 (말 끊고 명령 가능). 블루투스 모드는 말할 때 마이크를 내려놓음
  const bt = STAFF.keep && btOn(); const wasOn = STAFF.listening || !!STAFF.hold;
  if (STAFF.listening && (!STAFF.keep || bt)) { try { STAFF.rec?.abort(); } catch (e) {} STAFF.listening = false; }
  if (bt) { clearTimeout(STAFF.reT); micHold(false); }
  micUI();
  if (bt && wasOn) return new Promise(r => setTimeout(r, 900)).then(() => id === STAFF.sayId ? sayNow(plain, id) : undefined);
  return sayNow(plain, id);
}
// 녹음 목소리: 정해진 대사는 파일로 내보낸다 → 「🔊 소리」에서 고른 스피커로 나감 (브라우저 음성은 나갈 곳을 못 고름)
// 파일은 vo/키.mp3, 대사는 vo/vo.json. 나중에 같은 이름으로 Kore 녹음만 갈아 끼우면 됨
let VO = null; fetch('vo/vo.json?v=3').then(r => r.ok ? r.json() : null).then(j => { if (j) VO = Object.entries(j).sort((a, b) => b[1].length - a[1].length); }).catch(() => {});
function voPlay(key, id) { return stPlayUrl('vo/' + key + '.mp3?v=st2', id).then(ok => ok, () => false); }
// ── 참모 목소리 (Supertonic 3 여성 F1: 컴퓨터 안에서 바로 만듦 → 효과음과 같은 스피커 길로 나감) ──
// 모델 Supertone/supertonic-3 (OpenRAIL-M), Hugging Face 공개 파일에서 한 번 받아 브라우저에 보관. 핸드폰·받는 동안은 예전 길(브라우저 음성)
/* 1229v 애플(아이패드·아이폰): 아이패드 사파리는 맥처럼 자기를 알려 와서 컴퓨터로 잘못 알았음 → 큰 목소리 모델·소리판이 잠긴 채 소리가 안 났음.
   손가락으로 처음 누르는 순간 소리를 깨우고, 참모가 말할 때는 말 듣기를 잠깐 쉰다(애플은 듣는 동안 말소리가 막힘). */
const IS_IOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const VD = { unlock: 0, start: 0, end: 0, err: '', last: '' };
/* 1230zh 1월 1일 공개: 목소리·말 듣기 점검 줄은 처음 오는 분께는 숨김(첫 카드를 가림). 예전부터 하던 기기·?diag=1·「점검 줄 켜」·오류가 날 때만 보임 */
const DIAG_ON = (() => { try { const v = localStorage.getItem('donghae_diag'); return /diag=1/.test(location.search) || v === '1' || (v !== '0' && !!localStorage.getItem('haedong_cheonha_v1')); } catch (e) { return /diag=1/.test(location.search); } })();
function vdShow() { if (!(IS_IOS || /diag=1/.test(location.search))) return; if (!DIAG_ON && !VD.err) return; let d = document.getElementById('voDiag');
  if (!d) { d = document.createElement('button'); d.id = 'voDiag'; d.style.cssText = 'position:fixed;left:6px;bottom:92px;z-index:9999;background:rgba(0,0,0,.75);color:#bfe3ff;font:12px sans-serif;padding:5px 9px;border-radius:6px;border:1px solid #4a7aa0;max-width:94vw;text-align:left';
    d.addEventListener('click', e => { e.stopPropagation(); voUnlock(); VD.last = '시험'; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance('참모 목소리 시험입니다. 충성!'); u.lang = 'ko-KR'; const v = bestVoice(); if (v) u.voice = v; u.onstart = () => { VD.start++; vdShow(); }; u.onend = () => { VD.end++; vdShow(); }; u.onerror = ev => { VD.err = ev.error || '오류'; vdShow(); }; speechSynthesis.speak(u); } catch (er) { VD.err = String(er.message || er).slice(0, 30); } vdShow(); });
    document.body.appendChild(d); }
  let n = 0; try { n = speechSynthesis.getVoices().filter(v => /^ko/i.test(v.lang)).length; } catch (e) {}
  const y = v => v ? '✓' : '✗';
  d.textContent = `🔊 목소리 점검(누르면 시험) · ${IS_IOS ? '애플' : '기기'} · 말하기 기능 ${y(window.speechSynthesis)} · 한국어 목소리 ${n}개 · 소리 깨움 ${y(VD.unlock)} · 말 시작 ${VD.start}회 · 끝 ${VD.end}회${VD.err ? ' · 오류 ' + VD.err : ''}${STAFF && STAFF.listening ? ' · 듣는 중' : ''}`; diagFold(d, !!VD.err); }
function voUnlock() { if (VD.unlock) return; try { for (const c of [typeof AC !== 'undefined' && AC, V && V.ac, ST && ST.ac]) if (c && c.state !== 'running') c.resume();
    if (window.AudioContext || window.webkitAudioContext) { const ac = stAC(); const b = ac.createBuffer(1, 1, 22050), s = ac.createBufferSource(); s.buffer = b; s.connect(ac.destination); s.start(0); }
    const u = new SpeechSynthesisUtterance(' '); u.volume = 0; u.lang = 'ko-KR'; speechSynthesis.speak(u); VD.unlock = 1; } catch (e) { VD.err = 'unlock ' + (e.name || ''); } vdShow(); }
if (IS_IOS) { for (const ev of ['touchend', 'pointerup', 'click']) document.addEventListener(ev, voUnlock, { capture: true, passive: true }); setTimeout(vdShow, 1500); try { speechSynthesis.onvoiceschanged = () => vdShow(); } catch (e) {} }
const ST = { w: null, state: 'off', got: 0, total: 0, ep: '', n: 0, q: new Map(), ac: null, an: null, src: null, lev: 0, firstMs: 0 };
function stOK() { if (!window.Worker || !window.caches || !window.AudioContext) return false;
  if (IS_IOS || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || navigator.userAgentData?.mobile) return false; if (navigator.deviceMemory && navigator.deviceMemory < 4) return false; return true; }
/* 1230zi 새해 공개(코디 판단): 처음 오는 분은 묻지 않고 430MB를 받지 않는다 → 「좋은 목소리 받기」를 눌렀을 때만(donghae_st='1'). 이미 받아 둔 기기는 그대로. */
function stWanted() { try { if (localStorage.getItem('donghae_st') !== '1') return false; } catch (e) { return false; } if (!window.Worker || !window.caches || !window.AudioContext) return false;
  if (IS_IOS || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || navigator.userAgentData?.mobile) return false; if (navigator.deviceMemory && navigator.deviceMemory < 4) return false; return true; }
function stBadge() { let b = $('stBadge'); if (!b) { b = document.createElement('div'); b.id = 'stBadge'; document.body.appendChild(b); }
  const pct = ST.total ? Math.min(100, Math.round(ST.got / ST.total * 100)) : 0;
  b.textContent = ST.state === 'downloading' ? `참모 목소리 받는 중 ${pct}% (처음 한 번만)` : ST.state === 'loading' ? '참모 목소리 준비 중…' : ST.state === 'ready' ? '참모 목소리 준비 완료' : '';
  b.classList.toggle('on', !!b.textContent); if (ST.state === 'ready') setTimeout(() => b.classList.remove('on'), 3000); }
function stStart() { if (ST.w || !stWanted()) return; try { ST.w = new Worker('st-worker.js?v=' + (window.HD_VER || '1')); } catch (e) { ST.state = 'fail'; return; }
  ST.state = 'wait'; ST.t0 = performance.now();
  ST.w.onmessage = e => { const m = e.data || {};
    if (m.type === 'state') { ST.state = m.state; ST.total = m.total; stBadge(); }
    else if (m.type === 'progress') { ST.got = m.got; ST.total = m.total; stBadge(); }
    else if (m.type === 'ready') { ST.state = 'ready'; ST.ep = m.ep; ST.readyMs = Math.round(performance.now() - ST.t0); stBadge(); }
    else if (m.type === 'error') { ST.state = 'fail'; ST.err = m.msg; stBadge(); }
    else if (m.type === 'audio') { const r = ST.q.get(m.id); if (r) { ST.q.delete(m.id); r(m); } } };
  ST.w.onerror = () => { ST.state = 'fail'; stBadge(); };
  ST.w.postMessage({ type: 'init', base: /stlocal/.test(location.search) ? 'http://localhost:8812/' : '' }); }
setTimeout(async () => { // 게임 먼저, 목소리는 뒤에서. 예전에 받아 둔 기기(캐시 있음)는 묻지 않고 그대로
  try { if (localStorage.getItem('donghae_st') == null && stOK() && (await caches.keys()).some(k => /^donghae-voice-st/.test(k))) localStorage.setItem('donghae_st', '1'); } catch (e) {} stStart(); }, 2500);
function stGet() { try { localStorage.setItem('donghae_st', '1'); } catch (e) {} stStart(); return stOK() ? '좋은 참모 목소리를 받습니다. 약 430메가바이트, 처음 한 번만이고, 받는 동안에도 게임은 기본 목소리로 계속됩니다.' : '이 기기에서는 좋은 목소리를 쓸 수 없어 기본 목소리로 합니다.'; }
function stOffer() { // 판을 시작하면 한 번 권함 (PC만, 정하지 않은 기기만)
  let v = null; try { v = localStorage.getItem('donghae_st'); } catch (e) {} if (v != null || V.stAsked || !stOK()) return; V.stAsked = 1;
  staffCard('🔊 더 좋은 참모 목소리 (약 430MB)', '<p>지금은 브라우저 기본 목소리로 말합니다. 더 자연스러운 참모 목소리를 받을 수 있습니다.</p><p class="sc">약 430MB · 처음 한 번만 받고 이 PC에 둡니다 · 받는 동안에도 게임은 그대로 · 핸드폰 데이터를 나눠 쓰시면 와이파이에서 받으십시오 · 나중에 「좋은 목소리 받기」</p>',
    '장군님, 더 좋은 참모 목소리를 받을 수 있습니다. 사백삼십 메가바이트, 처음 한 번만입니다. 받으시려면 「받기」라고 말씀하십시오.', [{ t: '지금은 기본 목소리', kw: 'ok' }, { t: '받기 (430MB)', f: () => staffSay(stGet()) }, { t: '다시 묻지 마', f: () => { try { localStorage.setItem('donghae_st', '0'); } catch (e) {} } }]); showEventsSoon(); }
function stAC() { if (ST.ac) { if (ST.ac.state !== 'running') ST.ac.resume(); return ST.ac; }
  const ac = ST.ac = new AudioContext(); const an = ST.an = ac.createAnalyser(); an.fftSize = 1024; an.connect(ac.destination);
  const d = (() => { try { return localStorage.getItem('donghae_out_dev') || ''; } catch (e) { return ''; } })(); if (d && ac.setSinkId) ac.setSinkId(d).catch(() => {});
  const buf = new Float32Array(an.fftSize); clearInterval(ST.levT); ST.levT = setInterval(() => { if (!ST.src) { ST.lev = 0; return; } an.getFloatTimeDomainData(buf); let e = 0; for (let i = 0; i < buf.length; i++) e += buf[i] * buf[i]; ST.lev = Math.sqrt(e / buf.length); }, 30);
  return ac; }
function stPlayBuf(ab, id) { return new Promise(res => { try { if (id !== STAFF.sayId) return res(false); const ac = stAC(); const s = ac.createBufferSource(); s.buffer = ab; s.connect(ST.an);
  ST.src = s; s.onended = () => { if (ST.src === s) ST.src = null; res(true); }; STAFF.sayStart = STAFF.sayStart > Date.now() ? Date.now() : STAFF.sayStart; STAFF.voiceOK = '새 참모 목소리'; s.start(); setTimeout(() => res(true), ab.duration * 1000 + 1500); } catch (e) { res(false); } }); }
const VOBUF = new Map();
async function stPlayUrl(url, id) { try { let ab = VOBUF.get(url); if (!ab) { const r = await fetch(url); if (!r.ok) return false; ab = await stAC().decodeAudioData(await r.arrayBuffer()); VOBUF.set(url, ab); } return await stPlayBuf(ab, id); } catch (e) { return false; } }
function fieldVoice() { try { return localStorage.getItem('donghae_fieldv') || 'M1'; } catch (e) { return 'M1'; } }
function stReq(text, voice) { const id = ++ST.n; voice = voice || STAFF.voiceKind || 'F1'; return new Promise(r => { ST.q.set(id, r); ST.w.postMessage({ type: 'say', id, text, steps: 5, speed: voice === 'F1' ? 1.05 : 1.12, voice }); }); }
function stCancel() { if (ST.w) ST.w.postMessage({ type: 'cancel', upTo: ST.n }); for (const [k, r] of ST.q) r({ err: 'cancel' }); ST.q.clear(); try { ST.src?.stop(); } catch (e) {} ST.src = null; }
function stSplit(t) { const a = String(t).replace(/\s+/g, ' ').trim().split(/(?<=[.!?。])\s+/); const o = []; for (const x of a) { if (o.length && x.replace(/[^가-힣a-zA-Z0-9]/g, '').length < 2) o[o.length - 1] += ' ' + x; else o.push(x); } return o.filter(Boolean); } /* 1230zf 총재 「홍익인간 (쉼) 땅이 아니라」: 짧은 문장(제목)을 다음 문장에 붙이지 않음 — 붙이면 쉼 없이 「홍익인간 땅이」로 들림 */
const SAY_GAP = 320; const sayWait = ms => new Promise(r => setTimeout(r, ms));
/* 1230zg 총재 「참모가 한두 마디 한 다음에라도 내가 말하면 듣고 커맨드 진행」: 번갈아 말하기(아이패드 등, 참모가 말하는 동안 마이크가 쉼)에서는
   긴 보고를 두 문장마다 잠깐(1.6초) 멈추고 듣는다. 그 사이 말씀이 들리면 남은 보고는 읽지 않고(글은 창에 남음) 명령을 받는다. */
async function btGap(i, n, id) {
  if (!(STAFF.keep && btOn() && n >= 4 && (i + 1) % 2 === 0 && i < n - 1 && hasWebSpeech()) || id !== STAFF.sayId) return sayWait(SAY_GAP);
  STAFF.btWin = 1; STAFF.btHeard = 0; try { speechSynthesis.cancel(); } catch (e) {} micListen(); const t0 = Date.now();
  while (Date.now() - t0 < (STAFF.btHeard ? 6000 : 1600)) { await sayWait(80); if (id !== STAFF.sayId) break; if (STAFF.btHeard === 2) break; }
  const heard = STAFF.btHeard; STAFF.btWin = 0;
  if (heard && id === STAFF.sayId) { hush('보고 사이 말씀'); STAFF.btCut = (STAFF.btCut || 0) + 1; return; }
  if (!heard) { try { STAFF.rec?.abort(); } catch (e) {} STAFF.listening = false; }
}
function sayPause(t) { /* 1230zf 끊어 읽기 공통 규칙: 제목·결과와 부르는 말·이름과 설명 사이에 쉼 */
  return String(t).replace(/\s*[—–]\s*/g, '. ').replace(/(승리|패배|함락|대승|완승|참패|통일|합류|항복)(!|！)?\s+(?=(장군|총재|총사령관|전하|폐하))/g, '$1! ').replace(/([가-힣])\s*:\s+/g, '$1. ').replace(/\.\s*\./g, '.'); }
async function stSay(plain, id) { // 첫 문장부터 만들어 틀고, 트는 동안 다음 문장을 만든다
  const parts = stSplit(plain); const T0 = performance.now(); const reqs = parts.map(p => stReq(p)); let first = true;
  for (const rq of reqs) { const m = await rq; if (id !== STAFF.sayId) return; if (m.err || !m.pcm) continue;
    const ac = stAC(); const ab = ac.createBuffer(1, m.pcm.length, m.sr); ab.copyToChannel(m.pcm, 0);
    if (first) { first = false; ST.firstMs = Math.round(performance.now() - T0); }
    await stPlayBuf(ab, id); if (id !== STAFF.sayId) return; await btGap(reqs.indexOf(rq), reqs.length, id); if (id !== STAFF.sayId) return; }
}
async function voSplit(plain, id) { // 앞에서부터 녹음이 있는 대사는 파일로, 남은 말은 돌려줌
  let rest = plain.trim();
  while (VO && rest) { const hit = VO.find(([k, t]) => rest.startsWith(t)); if (!hit) break; const ok = await voPlay(hit[0], id); if (id !== STAFF.sayId) return ''; if (!ok) break; rest = rest.slice(hit[1].length).trim(); if (rest) { await sayWait(SAY_GAP); if (id !== STAFF.sayId) return ''; } }
  return rest;
}
function sayNow(plain, id) {
  if (VO && VO.some(([k, t]) => (STAFF.voiceKind === 'F1' || /^(king_|narr_)/.test(k)) && plain.trim().startsWith(t))) return voSplit(plain, id).then(rest => { if (id !== STAFF.sayId) return; if (rest) return sayNow2(rest, id); STAFF.speaking = false; STAFF.saidAt = Date.now(); micUI(); if (STAFF.keep && !STAFF.listening) setTimeout(() => micListen(), 150); });
  return sayNow2(plain, id);
}
function sayNow2(plain, id) {
  plain = koSpeak(sayPause(plain)); // 숫자는 우리말로 읽기 · 1230zf 끊어 읽기
  // 소리 장치가 바뀌어 말이 끊겨도 게임은 넘어가도록: 길이에 맞춘 시한
  if (ST.state === 'ready') { const lim2 = new Promise(r => setTimeout(r, 8000 + plain.length * 220 + (STAFF.keep && btOn() ? (stSplit(plain).length >> 1) * 1700 : 0)));
    return Promise.race([stSay(plain, id), lim2]).then(() => { if (id !== STAFF.sayId) return; STAFF.speaking = false; STAFF.saidAt = Date.now(); micUI(); if (STAFF.keep && !STAFF.listening) setTimeout(() => micListen(), 150); }); }
  const lim = new Promise(r => setTimeout(r, 3000 + plain.length * 170 + stSplit(plain).length * SAY_GAP + (STAFF.keep && btOn() ? (stSplit(plain).length >> 1) * 1700 : 0)));
  if (STAFF.tts) setTimeout(() => { if (id === STAFF.sayId) STAFF.sayStart = Date.now(); }, 600);
  const p = Promise.race([STAFF.tts ? STAFF.tts.speak(plain, { language: 'ko', rate: 1.05 }).catch(() => fallbackSeq(plain, id)) : fallbackSeq(plain, id), lim]);
  return p.then(() => { if (id !== STAFF.sayId) return; STAFF.speaking = false; STAFF.saidAt = Date.now(); micUI(); if (STAFF.keep && !STAFF.listening) setTimeout(() => micListen(), 150); });
}
// 가장 자연스러운 한국어 목소리 고르기 (설정에서 고른 것이 있으면 그것)
function bestVoice() {
  let vs = []; try { vs = speechSynthesis.getVoices().filter(v => /^ko/i.test(v.lang)); } catch (e) {} if (!vs.length) return null;
  const pick = localStorage.getItem('donghae_voice'); if (pick) { const v = vs.find(x => x.name === pick); if (v) return v; }
  const rank = v => /Natural|Online/i.test(v.name) && v.localService ? 0 : v.localService ? 1 : /Natural|Online/i.test(v.name) ? 2 : 3; // 컴퓨터에 깔린 목소리(Heami 등)가 가장 확실
  return vs.slice().sort((a, b) => rank(a) - rank(b))[0];
}
try { speechSynthesis.getVoices(); if (!IS_IOS) speechSynthesis.onvoiceschanged = () => {}; } catch (e) {}
async function fallbackSeq(t, id) { /* 1230zf 브라우저 목소리도 문장마다 끊어 쉼(한 줄로 읽으면 제목과 본문이 붙음) */
  const parts = stSplit(t); for (let i = 0; i < parts.length; i++) { if (id != null && id !== STAFF.sayId) return; await fallbackSay(parts[i]); if (i < parts.length - 1) await (STAFF.keep && btOn() && parts.length >= 4 && (i + 1) % 2 === 0 ? btGap(i, parts.length, id) : sayWait(SAY_GAP - 120)); } }
function fallbackSay(t) {
  return new Promise(res => {
    try {
      const mk = voice => { const u = new SpeechSynthesisUtterance(t); u.lang = 'ko-KR'; u.rate = 1.05; if (STAFF.voiceKind && STAFF.voiceKind !== 'F1') { u.pitch = .7; u.rate = 1.12; } if (voice) u.voice = voice; return u; };
      let started = false; const v = bestVoice(); const u = mk(v);
      const done = () => { clearTimeout(to); clearTimeout(chk); res(); }; const to = setTimeout(res, 4000 + t.length * 160);
      u.onstart = () => { started = true; STAFF.sayStart = Date.now(); STAFF.voiceOK = v?.name || 'default'; VD.start++; vdShow(); };
      u.onend = () => { VD.end++; vdShow(); done(); }; u.onerror = e => { VD.err = e.error || '오류'; vdShow(); if (!started) retry(); else done(); };
      // 2.5초 안에 말이 시작되지 않으면 컴퓨터에 깔린 다른 한국어 목소리로 다시
      const retry = () => { if (started) return; let vs = []; try { vs = speechSynthesis.getVoices().filter(x => /^ko/i.test(x.lang) && x.localService && x !== v); } catch (e) {}
        const u2 = mk(vs[0] || null); u2.onstart = () => { started = true; STAFF.sayStart = Date.now(); STAFF.voiceOK = vs[0]?.name || 'default'; try { localStorage.setItem('donghae_voice', vs[0]?.name || ''); } catch (e) {} }; u2.onend = done; u2.onerror = done;
        try { speechSynthesis.cancel(); } catch (e) {} setTimeout(() => speechSynthesis.speak(u2), 80); };
      const chk = setTimeout(retry, 2500);
      if (speechSynthesis.speaking || speechSynthesis.pending) { speechSynthesis.cancel(); setTimeout(() => speechSynthesis.speak(u), IS_IOS ? 170 : 80); } else speechSynthesis.speak(u); // 크롬·사파리: cancel 바로 뒤 speak는 말이 사라질 수 있음 → 말하는 중일 때만 끊고 쉼(1230zk, 튜토리얼병 참고)
    } catch (e) { res(); }
  });
}

// 소리 장치가 바뀌면(헤드셋·이어폰 연결/끊김): 걸린 말 정리, 소리 다시 깨우고, 듣기를 한 번만 새로 시작
try { navigator.mediaDevices?.addEventListener('devicechange', () => {
  clearTimeout(STAFF.devT); STAFF.devT = setTimeout(() => {
    try { if (speechSynthesis.speaking && !STAFF.speaking) speechSynthesis.cancel(); } catch (e) {}
    for (const c of [AC, V.ac]) try { if (c && c.state !== 'running') c.resume(); } catch (e) {}
    btDetect(); if (STAFF.keep) { micHold(false); micHold(true); try { STAFF.rec?.abort(); } catch (e) {} STAFF.fails = 2; }
    toast('소리 장치가 바뀌었습니다');
  }, 1200);
}); } catch (e) {}
document.addEventListener('visibilitychange', () => { if (!document.hidden) for (const c of [AC, V.ac]) try { if (c && c.state !== 'running') c.resume(); } catch (e) {} });
addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Escape') && STAFF.speaking) { hush('스페이스·Esc 누름'); e.preventDefault(); } }, true);
document.addEventListener('pointerdown', e => { if (STAFF.speaking && !e.target.closest('#layPanel') && !e.target.closest('#devPanel')) hush('화면 누름'); }, true);
function hush(why) { STAFF.lastHush = { why: why || '명령', t: Date.now() }; stCancel(); try { STAFF.voA?.pause(); } catch (e) {} STAFF.sayId = (STAFF.sayId || 0) + 1; try { speechSynthesis.cancel(); } catch (e) {} try { STAFF.tts?.stop(); } catch (e) {} STAFF.speaking = false; micUI(); }
const ACK = '예, 알겠습니다. 충성!';
const QUIPS = ['신라군 오늘 밤 잠 못 자겠습니다.', '역시 총사령관님, 결단이 번개 같으십니다.', '김유신 장군이 지금 재채기하고 있을 겁니다.', '결사대 사기가 하늘을 찌릅니다.', '이 참모, 메모해 두었습니다.', '군량 담당이 벌써 웃고 있습니다.'];
function ackLine() { return ''; } // 총사령관: 복명 뒤 「예, 알겠습니다」·농담 덧붙이지 말 것 (1227n). 실행한 쪽이 제 말로 복명함
  /* 1230t 총재 12/30 15:11 「화면 확대, 화면 축소, 그것도 말로」: 한 단계씩 확대·축소·옮기기, 성 이름이면 그 성으로. 참모 대답 없이 바로 움직임 */
function zoomVoice(h) {
  if (/(글자|글씨|폰트)/.test(h)) return false; {
    const zc = () => [innerWidth / 2, innerHeight / 2];
    const zin = /(확대|크게|가까이|줌인|당겨|들어가)/.test(h) && !/(땅까지|땅으로|최대)/.test(h), zout = /(축소|작게|멀리|줌아웃|넓게|빼|물러)/.test(h) && !/(하늘|전체)/.test(h);
    if ((zin || zout) && h.length <= 16 && /^(?:참모)?(?:지도|화면|맵)?(?:좀|더|조금|많이|좀더|한번|두번|한단계)?(확대|축소|크게|작게|가까이|멀리|줌인|줌아웃|넓게|당겨)/.test(h)) {
      const k = /(많이|두번|확실히|크게크게)/.test(h) ? 2.4 : /(조금|살짝|약간)/.test(h) ? 1.25 : 1.6; zoomAt(...zc(), V.cam.z * (zin ? k : 1 / k)); return true; }
    if ((zin || zout) && h.length <= 20) { const ch = cityHits(h, S.cities)[0]; if (ch) { const i = CITY_HEX[ch.c.id]; V.cam.x = cx(i); V.cam.y = cy(i); zoomAt(...zc(), zin ? Math.max(3, V.cam.z * 1.6) : V.cam.z / 1.6); STAFF.lastCity = ch.c.id; return true; } }
    const pm = h.match(/^(?:참모)?(?:지도|화면|맵)?(?:좀|더|조금)?(위|아래|밑|왼쪽|왼편|오른쪽|오른편|북쪽|남쪽|동쪽|서쪽)(?:으로|로|쪽으로|쪽)?(?:좀|더|조금)?(?:가|옮겨|움직여|내려|올려|밀어|봐|보여)?(?:줘|봐)?$/);
    if (pm) { const d = pm[1], s = Math.min(innerWidth, innerHeight) * .35 / V.cam.z;
      if (/위|북/.test(d)) V.cam.y -= s; else if (/아래|밑|남/.test(d)) V.cam.y += s; else if (/왼|서/.test(d)) V.cam.x -= s; else V.cam.x += s; clampCam(); req(); return true; }
  }
  return false;
}
window.__zoomVoice = zoomVoice;
const nrm = x => String(x || '').replace(/[\s.,!?·…「」'"()~-]/g, '');
// 참모 자신의 목소리가 스피커로 다시 들어온 것인가 (긴 말이 참모가 방금 한 말 속에 그대로 있으면 메아리로 봄)
const CUTIN = /^(오케이|오케|오키|ok|okay|고|고고|노|아니|그만|멈춰|스톱|조용|잠깐|됐어|거부|[1-9일이삼사]번|더줘|더)(요|야|해)?$/i;
function isEcho(heard) {
  const h = nrm(heard); if (!h) return true;
  if (STAFF.userAt && Date.now() - STAFF.userAt < 2500 && h.length >= 2 && !nrm(STAFF.said).includes(h)) return false; // 1230zg 방금 플레이어 목소리 높이로 들렸으면 믿음
  if ((STAFF.speaking || Date.now() - (STAFF.saidAt || 0) < 4000) && !CUTIN.test(h)) { /* 긴 말은 받아쓰기가 늦게 끝나 4초까지 (녹화 1227) */ const said = nrm(STAFF.said); if (h.length >= 2 && h.length < 6 && said.includes(h)) return true; if (h.length >= 6) { let hit = 0, n = 0; for (let i = 0; i < h.length - 1; i++) { n++; if (said.includes(h.slice(i, i + 2))) hit++; } if (hit / n > .5) return true; } } // 녹화7: 참모 말을 제 귀로 받아쓰지 않게
  if ((nrm(ACK).includes(h) || QUIPS.some(q => nrm(q).includes(h))) && h.length >= 2 && Date.now() - (STAFF.saidAt || 0) < 5000) return true;
  if (h.length >= 5 && Date.now() - (STAFF.saidAt || 0) < 9000 && $('modal').classList.contains('on')) { // 창에 적힌 참모 글(단추 빼고)과 같으면 메아리
    const cl = $('mbox').cloneNode(true); cl.querySelectorAll('.sc, button, table').forEach(x => x.remove()); const q = nrm(cl.textContent); if (q.includes(h)) return true; }
  if (!STAFF.speaking && Date.now() - (STAFF.saidAt || 0) > 1500) return false;
  if (localStorage.getItem('donghae_headset') === '1') return false; // 헤드셋이면 메아리 걱정 적음 → 명령을 살린다
  const said = nrm(STAFF.said); if (h.length >= 6 && said.includes(h)) return true;
  if (h.length >= 8) { let hit = 0, n = 0; for (let i = 0; i < h.length - 1; i++) { n++; if (said.includes(h.slice(i, i + 2))) hit++; } if (hit / n > .7) return true; }
  return false;
}
// 들은 말 하나(끝난 말) → 참모 말을 끊고 명령 실행, 실행되면 「예, 알겠습니다. 충성!」
let modalN = 0;
// 끝말을 기다리지 않아도 되는 짧은 명령 (중간 결과로 바로 실행)
function quickCmd(t) { const h = nrm(t); if (!h || h.length > 8) return false;
  if ($('modal').classList.contains('on') && V.curEv?.cityId) return false; // 성마다 내정 회의: 「그렇게 해, 상업」처럼 뒤에 붙는 말을 끝까지 듣는다
  return /^(다음|다음달|넘어가|넘겨|패스|스킵|계속|알겠다|알겠어|좋아|그렇게해|그렇게하자|실시|출동|공격|돌격|그만|취소|멈춰|후퇴|닫기|확인|예|네|응|오케이|[1-9일이삼사오육칠팔구]번|[abcABC에이비씨]안)$/i.test(h); }
function cmdLike(r) { /* 1230zg 끼어들기: 참모 말이 섞여도 명령처럼 생긴 남은 말(동사·참모가 안 한 성 이름)은 살린다 */
  const h = nrm(r); if (!h || h.length < 2) return false; if (CUTIN.test(h) || quickCmd(r)) return true; const said = nrm(STAFF.said);
  if (/(공격|쳐|치자|출진|이동|보내|옮겨|회의|열어|보여|틀어|꺼|켜|멈춰|취소|저장|불러|징병|등용|훈련|후퇴|회군|돌아와|넘겨|다음달|확대|축소|해줘|하자|해라|가자|알려)/.test(h) && !said.includes(h)) return true;
  return !!(S && S.cities.some(c => c.name.length >= 2 && h.includes(nrm(c.name)) && !said.includes(nrm(c.name)))); }
function residual(heard) { // 참모 말이 섞여 들어왔으면 참모가 한 낱말을 빼고 남은 말
  const said = nrm(STAFF.said); if (!said || (!STAFF.speaking && Date.now() - (STAFF.saidAt || 0) > 1500)) return heard;
  const ws = String(heard).split(/\s+/).filter(w => { const n = nrm(w); return n && !(n.length >= 2 && said.includes(n)); });
  return ws.join(' ');
}
/* 자주 잘못 들리는 이름·낱말 바로잡기 (녹화 2) */
function fixHeard(h) {
  h = h.replace(/드용|등영|동용|등룡|든용|등뇽|딩용|덩용/g, '등용');
  h = h.replace(/백과자|백가자|백과제|백가재/g, '백가제해').replace(/(백가제해\s*)?(케이|k)\s*-?\s*(콘텐츠|컨텐츠)\s*회의/gi, '백가제해 회의').replace(/(100|백)\s*가지\s*(의)?\s*(케이|k)?\s*-?\s*(콘텐츠|컨텐츠)\s*회의|(케이|k)\s*-?\s*(콘텐츠|컨텐츠)\s*회의/gi, '백가제해 회의').replace(/(백까|백가|백과|백가지)\s*,?\s*(제해|재해|제예|재혜)/g, '백가제해').replace(/(백가제해|백가|문화\s*시설|문화)\s*회의/g, '백가제해 회의').replace(/(외계어|외계|외교어|외교의|웨교|외고)\s*회의/g, '외교 회의').replace(/외교\s*회의/g, '외교 회의'); /* 1230e 총재 「외계어 회의」= 외교 회의 */
  h = h.replace(/작전\s*(에이|애이|에ㅣ|a(?![a-z]))\s*(를|을)?/gi, '작전회의 ').replace(/작전\s*회의/g, '작전회의'); /* 1230b 총재 「작전 A를 열게」= 작전회의 */
  if (S && S.cities.some(c => c.name === '하비')) h = h.replace(/(합의|합이|하비)\s*성/g, '하비성').replace(/(합의|합이)(?=\s*(에서|에\s*있는|의\s*장수|장수))/g, '하비'); /* 1230zg 총재 「하비라고 읽었는데 너는 계속 합비성으로」 */
  h = h.replace(/(m\s*\.?\s*e\s*\.?\s*c|엠\s*이\s*씨|엠\s*이\s*시|엠씨|에미씨|에미쉬|에밋시|애미시|에미스|에니시)(?![가-힣])|(m\s*e\s*c|엠이씨|에미씨|에미쉬|애미시)(?=(을|를|에|으로|로|는|은|이|가|쪽|성))/gi, '에미시'); /* 1230b 총재 「MEC를 공격하라」= 에미시(일본 지도) */
  h = h.replace(/(에조지|애조치|에저치|에조\s치|애조지|에죠치)/g, '에조치').replace(/(나노츠|나노스|나노수|나노쑤)(?![가-힣])/g, '나노쓰').replace(/(이즈머|이즈무|이주모|이즈모오)(?![가-힣])/g, '이즈모').replace(/(오아리|오와이|오화리)(?![가-힣])/g, '오와리').replace(/(아쓰카|아스까|아수카)(?![가-힣])/g, '아스카').replace(/(나니아|나이와|나니하)(?![가-힣])/g, '나니와');
  h = h.replace(/(서랍|서라브|서라볼|서라발|서나벌|서랑벌|설아벌)(?=\s*(을|를|으로|로|에|쪽|좀|성)?\s*(보여|보이|가|어디|비춰|띄워|찾아|이동|$))/g, '서라벌'); /* 1230a 총재 「서랍 보여줘」= 서라벌 */
  h = h.replace(/일기\s*(당첨|당천|담천|당청)/g, '일기당천'); /* 1230x 말귀 사전 */
  h = h.replace(/(무상|무생|무쌈|무싼|무산|무쌩|모쌍|무사|무장|문상)(?=\s*(을|를)?\s*(써|쓰|해|걸|날려|펼쳐|가자|발동|오케이|좋아|그래|콜|고|$))/g, '무쌍'); /* 1229x 총재 「무쌍을 써라」가 무상·무생 등으로 들림 */
  if (typeof $ === 'function' && $('modal')?.classList.contains('on')) { /* 1228v: 창이 떠 있으면 일본·일번·한번 = 1번 (창이 없으면 「일본」은 나라 이름) */
    h = h.replace(/^(일본|일번|일 번|1본|한번|한 번|일번째)(?!째|이|은|과|으로가|군|왕)/, '1번').replace(/^(이본|이번)(?=등용|으로|요|이요|$|\s|고르|선택|해|하|단추|오케이)/, '2번').replace(/^(삼본|삼번)/, '3번').replace(/^(사본|사번)(?!째)/, '4번');
    const ttl = $('mbox')?.querySelector('h2')?.textContent || '';
    if (/등용|인재/.test(ttl) && /^(1번)?(등용|등용해|등용해라|등용하자|등용해줘|써|써라|좋아|데려와|모셔|모셔와|보내|보내라)$/.test(h.replace(/\s/g, ''))) h = '오케이';
    if (/등용|인재|처분/.test(ttl) && /^(풀어|풀어줘|풀어줘라|풀어주자|석방|놔줘|놓아줘)/.test(h.replace(/\s/g, ''))) h = '풀어 줘라';
    if (/등용|인재/.test(ttl) && /^(다른사람|딴사람|다른인재|딴놈|다른장수)/.test(h.replace(/\s/g, ''))) h = '다른 인재';
  }
  return h.replace(/개배관|개벽장군|개벽|계벡|게백|개백|하백(?=한테|에게|장군)/g, '계백').replace(/흑지상지|흑지장|흑치상치/g, '흑치상지').replace(/서라발|서라버|설라벌|서답을/g, '서라벌')
    .replace(/폭주|수주(?=[를을가이에로의]|$|공격|어디)/g, '소주').replace(/탐나/g, '탐라').replace(/(?<=[의에])(장소|상수)(?=가|없)/g, '장수').replace(/떠보네|터보네|더보내네/g, '더보내').replace(/경력(?=을|더|을더)/g, '병력')
    .replace(/환산주|한산중|환산(?!주)|한산(?!주)/g, '한산주').replace(/와사비완산|만산|완산해서/g, m => m === '완산해서' ? '완산에서' : '완산').replace(/아슬라|하습라|테슬라|하술라|하쓸라/g, '하슬라').replace(/감나도계관|계관|감관|김관|금광(?=을|으로|에|공격|쳐)/g, '금관').replace(/담나|답라인|답라|담라/g, '탐라').replace(/돌상|돌산성/g, '돌산').replace(/계획장문|계획정보|개백/g, '계백') // 녹화 3 이름 단어장 (1227r)
    .replace(/증병|중병|진병|징평|징벙/g, '징병').replace(/괴간|괴관|괴깐|괘간|개깐|개칸|캐간|깨간|게깐|게간|개갔/g, '개간').replace(/증원근본|증원군본|중원군|증원국|중원국|정원군|정원국|전원군/g, '증원군').replace(/중원(?=보내|해|병|부대|대기)/g, '증원').replace(/기병더번|기병더번에/g, '기병더').replace(/주문금|주원군|주원금|주문군/g, '증원군').replace(/이번(?=증원)/g, '2번').replace(/(증원군|증원|기병|수군|병력)(벌려|벌러|볼래|보래)$/g, '$1보내').replace(/수건(?=을|더|좀|보내)/g, '수군').replace(/부관|후관|부광/g, '부장'); // 녹화 02 · 1227 30분 영상(증원군 벌려·수건·주문금·부관):10 (1227o)
}
function saveMemo(text) {
  const m = { t: new Date().toISOString(), turn: S?.turn, ym: S ? `${S.year}.${S.month}` : '', text: String(text), modal: $('modal').classList.contains('on') ? ($('mbox').querySelector('h2')?.textContent || '') : '', sel: V.sel ? JSON.stringify(V.sel) : '' };
  try { const L = JSON.parse(localStorage.getItem('donghae_memo') || '[]'); L.push(m); localStorage.setItem('donghae_memo', JSON.stringify(L.slice(-200))); } catch (e) {}
  toast('📝 적어 두었습니다');
}
function heardFinal(text, alts) {
  if (isEcho(text)) { const r = residual(text); if (!r || r === text || isEcho(r)) return; if (!cmdLike(r) && r.split(/\s+/).length * 2 <= String(text).split(/\s+/).length + 1) return; text = r; } // 녹화7: 참모 말이 반 넘게 섞였으면 끊는 말(오케이·노·그만…)만 살림
  if (/(막혔|먹통|멈췄어|안넘어가|안 넘어가|진행이안돼|진행안돼|아무것도안돼|풀어줘라?$)/.test(nrm(text)) && (V.busy || /(막혔|먹통|멈췄)/.test(nrm(text)))) { unstick(); staffSay('장군님, 막힌 것을 풀었습니다. 다시 명을 내려 주십시오.'); return; }
  if (V.busy && !$('modal').classList.contains('on') && Date.now() - (V.busyAt || 0) > 15000) { logErr('busy-voice', 'stuck'); unstick(); }
  { const h0 = nrm(text); if (S && !V.busy && /(무역|교역|뱃길|상단|땅길)/.test(h0) && !$('modal').classList.contains('on')) { const r = tradeVoice(h0); if (r) { staffSay(r, { full: true }); return; } } }
  { const h0 = nrm(text); if (S && !V.busy && /(수색|순찰|정찰대|탐색)/.test(h0) && !/(첩자|스님)/.test(h0) && !$('modal').classList.contains('on')) { const r = scoutVoice(h0); if (r) { staffSay(r, { full: true }); return; } } }
  { const h0 = nrm(text); if (S && !V.busy && /(도장|관원|수련생)/.test(h0) && !$('modal').classList.contains('on')) { const r = dojoVoice(h0); if (r) { staffSay(r, { full: true }); return; } } }
  { const h0 = nrm(text); if (!V.busy && /관창|이야기다시/.test(h0) && /(이야기|보여|다시|장면|틀어)/.test(h0) && !/약력/.test(h0)) { gwanReplay(); staffSay('관창 이야기를 다시 보여 드립니다.'); return; } }
  const wasTalking = STAFF.speaking, n0 = modalN, open0 = $('modal').classList.contains('on');
  if (wasTalking) hush('말로 명령');
  if (document.body.classList.contains('tacfx-cine') && window.HDTacFX?.skip && /^(오케이|오케|ok|넘겨|넘어가|스킵|패스|계속|고|고고)/i.test(nrm(text))) { HDTacFX.skip(); return; } // 큰 연출 건너뛰기
  { const bi = battleIntent(nrm(text)); if (bi) { if (open0) { const bt = battleBtn(bi); if (bt) { bt.click(); return; } } if (bi === 'atk') text = '쳐라'; } } /* 1229m 총재 「철아·치라·카라·캐라 비슷한 말 다 알아먹게」 */
  const h = fixHeard(nrm(text)); STAFF.lastAct = Date.now(); V.voiceT = Date.now(); V.voiceH = h; V.voiceSnapT = 0;
  if (open0 && h.length >= 3) { const eb = [...$('mbox').querySelectorAll('[data-m]')].find(b => b.offsetParent && nrm(b.textContent.replace(/[^가-힣a-zA-Z0-9]/g, '')) === h); if (eb) { eb.click(); return; } } /* 1230y 시험병 고장 4: 단추 글자를 그대로 말하면 그 단추(「그냥 넘어가」가 권하는 단추로 빗나갔음) */
  if (S && (/(현장|전장|싸움터|싸운곳|싸운데|위치|거기|그곳|그자리|저기)(를|을|로|좀|으로)?(보여|비춰|띄워|찍어)/.test(h) || /(현장|전장|싸움터)(으로|로)?(가|가자|가봐|이동)/.test(h) || /^(현장|전장|위치)(보기|봐|로|으로)?$/.test(h)) && !cityHits(h, S.cities).length && !S.offs.some(o => o.name.length >= 2 && h.includes(o.name.replace(/\s+/g, '')))) { const q = open0 && V.mHex != null ? V.mHex : V.lastWarQ ?? S?.lastWarQ; if (V.lastWarN == null && S?.lastWarN) V.lastWarN = S.lastWarN; if (q != null) { focusHex(q, ''); staffSay(open0 && V.mHex != null ? '예, 여기입니다.' : `예, 가장 최근 싸움터${V.lastWarN ? ' ' + V.lastWarN : ''}입니다.`); } else staffSay('장군님, 아직 보여 드릴 싸움터가 없습니다.'); return; } /* 1229m 「위치 보여줘·현장을 보여줘」 */
  if (open0 && V.mHex != null && /^(어디|어디야|어디냐|어디지|어딘데|어디서|여기어디|거기어디|어디에서)(야|요|냐|지)?$/.test(h)) { focusHex(V.mHex, ''); staffSay('예, 여기입니다.'); return; }
  if (STAFF.rptAsk && Date.now() - STAFF.rptAsk < 30000 && !open0) { const yes = /^(오케이|오케|오키|ok|콜|고|고고|예|네|응|그래|좋아|올려|해|해봐|가자)(요|이|야|해|하자|예|라|봐)?$/i.test(h), no = /^(아니|됐어|노|괜찮)/.test(h); STAFF.rptAsk = 0; if (yes) { staffOpen('rep'); return; } if (no) { staffSay('예.'); return; } }
  if (/(장수|장군)(들|님들)?(을|를|은)?(모두|전부|다)?(수도|도읍|본성|서울)(으로|로|에)?(모여|모아|모이|불러|집결|와|오라|가|보내|돌아)/.test(h)) { staffSay(gatherToCap()); return; } /* 1230t */
  if (open0 && /수도/.test(h) && h.length <= 14) { const b = [...$('mbox').querySelectorAll('[data-m]')].find(x => x.offsetParent && /수도로/.test(x.textContent)); if (b) { b.click(); return; } }
  if (open0 && V.curEv?.recJ && /(보내|가|파견|배치|옮겨)/.test(h) && !/수도/.test(h)) { const hit = cityHits(h, fCities(S.player))[0]; const J = V.curEv.recJ.map(offById).filter(o => o && o.st === 'serve' && o.f === S.player && o.army == null);
    if (hit && J.length) { for (const o of J) o.city = hit.c.id; refresh(); autosave(); if (typeof modalRes === 'function') modalRes('x'); staffSay(`명 받았습니다. ${J.map(o => o.name).join(', ')}${J.length > 1 ? ' 장군들을' : ' 장군을'} ${hit.c.name}에 보냅니다.`); return; } } /* 1230t 등용 결과 창 「북해에 보내」 */
  if (open0 && STAFF.lastPlan && /작전 회의/.test($('mbox').querySelector('h2')?.textContent || '') && planVoice(h)) return; /* 1230q */
  if (open0 && h.length <= 8) { const head = h.replace(/^\d+번?/, '').replace(/(해라|해|써라|써|쓰라|쓰자|보내라|보내|하자|시켜|해봐|가자|나라|나)$/, ''); if (head.length >= 2 && !/^(오케|다시|자세|그만|아직|계속|진행|확인)/.test(head)) { const bs = [...$('mbox').querySelectorAll('[data-m]')].filter(b => b.offsetParent && b.textContent.replace(/^\s*\d+[.)]?\s*/, '').trim().startsWith(head)); if (bs.length === 1) { bs[0].click(); return; } } } // 녹화6: 「증원」「기병」「돌격」「등용」「물러나」 머리말 한마디
  if (STAFF.nextAsk && Date.now() - STAFF.nextAsk < 40000 && !open0) { // 「다음 달로 넘어갈까요?」의 답
    if (/^(오케이|오케|오키|ok|콜|고|고고|예|네|응|그래|좋아|넘어가|넘겨|다음달|가자|진행|그냥다음달|그냥넘어가)(요|이|야|해|하자|예|자)?$/i.test(h)) { STAFF.nextAsk = 0; endTurn(); return; }
    if (/^(아니|아직|잠깐|기다려|노)/.test(h)) { STAFF.nextAsk = 0; staffSay('예.'); return; }
    STAFF.nextAsk = 0; }
  if (/^(뒤로|뒤로가|뒤로가기|뒤로가자|이전으로|앞으로돌아가)$/.test(h)) { if (open0) { const b = $('mbox').querySelector('[data-kw="no"]') || [...$('mbox').querySelectorAll('button')].find(b => /닫|그만|거부|아니|뒤로|돌아/.test(b.textContent)); if (b) { b.click(); return; } } else { let r = false; try { r = window.HD_UNDO(); } catch (e) {} staffSay(r ? `예, ${typeof r === 'string' ? r + ' ' : ''}되돌렸습니다.` : '예, 되돌릴 명령이 없습니다.'); return; } } /* 「뒤로」 = 창이면 닫기, 아니면 방금 명령 되돌리기 (1227 녹화) */
  if (!open0 && /^(아니|아니야|아니요|아니라고|아니지|취소|취소해|그거말고|그게아니고|아니그거말고|잘못알아들었어|되돌려|돌려놔)$/.test(h)) { let ok = false; try { ok = !!(window.MG?.undo && MG.undo()); } catch (e) {} if (!ok) { const r = window.HD_UNDO(); if (r) { staffSay(`예, ${typeof r === 'string' ? r + ' ' : ''}되돌렸습니다. 다시 말씀하십시오.`); return; } if (/^(취소|취소해|되돌려|돌려놔)$/.test(h)) { staffSay('되돌릴 명령이 없습니다.'); return; } } else return; }
  // 「클로드 기억해」「체크해」「이거 고쳐」「나중에」 = 명령이 아니라 메모 (1227i)
  if (/(바꾸자|바꿔야|해야지|먹어야지|먹게해|해야되|해야돼|하면되잖아|이상하잖아|말이안되|싸가지)/.test(h) && h.length >= 8 || /^(클로드|클라우드|크로드|글로드)(야|아|씨)|(클로드|클라우드|크로드|글로드).*(기억|체크|고쳐|메모|적어|봐봐)|기억해(놔|둬|라|놔라)?$|체크해(봐|봐라)?$|나중에(고쳐|봐|체크|해)|이거고쳐|이영상기억/.test(h)) { saveMemo(text); staffSay('예, 적어 두었습니다.'); return; }
  if (open0 && /^(이렇게|요렇게|그렇게)(해|하자|가자|해라)?$/.test(h)) { const b = $('mbox').querySelector('[data-kw="ok"]') || $('mbox').querySelector('.main[data-m]') || $('mbox').querySelector('[data-m]'); if (b) { b.click(); return; } } // 녹화5: 내정 창 「이렇게」 = 그대로
  if (!open0 && S && !$('title').classList.contains('on') && /^(진행|계속)(해|하자|해라|시켜|가자)?$/.test(h)) { if (V.busy) staffSay('예, 진행 중입니다.'); else { staffSay('예, 다음 달로 넘어갑니다.'); endTurn(); } return; } // 녹화5 「진행해」
  if (S && !$('title').classList.contains('on') && !/(증원|보내|공격|등용|되찾|풀어|데려|바꿔|가둬|처형|출진|어디|몇)/.test(h)) { // 「귀실복신에게 징병 시켜」 = 그 장수가 그 일을 (녹화: 「귀실복신에게」)
    const os = S.offs.filter(o => o.st === 'serve' && o.f === S.player && o.city && h.includes(o.name.replace(/\s+/g, ''))).sort((a, b) => b.name.length - a.name.length); const o = os[0];
    if (o) { const nm = o.name.replace(/\s+/g, ''), rest = h.replace(nm, '').replace(/^(장군)?(에게|한테|께|은|는|이|가|더러|보고)?/, ''), act = dActOf(rest);
      if (act && open0) { heardFinal(rest); return; }
      if (act) { const c = cityById(o.city); if (o.done) { staffSay(`장군님, ${eun(o.name)} 이번 달 이미 일을 했습니다.`); return; } const m = doAct(c, act, o); staffSay(/모자랍/.test(m) ? m : `${c.name} ${o.name}, ${DSHORT[act]}. ${m}`); return; }
      if (!open0 && !rest) { const c = cityById(o.city); if (o.done) { staffSay(`장군님, ${eun(o.name)} 이번 달 이미 일을 했습니다.`); return; } const best = o.lead >= Math.max(o.int, o.pol) && c.troops < 15000 ? 'recruit' : o.pol >= o.int ? 'comm' : 'agri'; STAFF.offAsk = { o, act: best, t: Date.now() }; staffSay(`장군님, ${o.name}에게 ${eul(DSHORT[best])} 맡기겠습니다.`); return; } } }
  if (STAFF.offAsk && Date.now() - STAFF.offAsk.t < 30000 && !open0) { const q = STAFF.offAsk; if (/^(오케이|오케|ok|고|고고|예|네|응|그래|좋아|해|그렇게해|실시)(요|라|해)?$/i.test(h)) { STAFF.offAsk = null; const c = cityById(q.o.city); if (c && !q.o.done) staffSay(`${c.name} ${q.o.name}, ${DSHORT[q.act]}. ${doAct(c, q.act, q.o)}`); return; } const a2 = dActOf(h); if (a2) { STAFF.offAsk = null; const c = cityById(q.o.city); if (c && !q.o.done) staffSay(`${c.name} ${q.o.name}, ${DSHORT[a2]}. ${doAct(c, a2, q.o)}`); return; } STAFF.offAsk = null; }
  if (/^(음+|어+|아+|됐다|됐어|이렇게|요렇게|저렇게|이거는|그거는|아이겼다|이겼다|좋았어|오+|와+|헐|아답답하네.*|답답하네.*|씨+|에이)$/.test(h)) return; // 맞장구·혼잣말은 명령 아님 (녹화 3)
  if (!open0 && STAFF.hintP && Date.now() - STAFF.hintP.t < 12000 && /^(네|예|응|그래|맞아|오케이|그거)(요|야)?$/.test(h)) { const q = STAFF.hintP.p; STAFF.hintP = null; $('hintBar')?.classList.remove('on'); heardFinal(q); return; } // 「혹시 이 말씀이십니까?」 뒤 「네」 = 첫째
  if (S && !open0 && /(가장|제일)(약한|적은|만만)|병력이제일적은|약한성|약한데/.test(h) && /(어디|어느|뭐|알려)/.test(h)) { const w = weakestTarget(); if (w) { focusHex(CITY_HEX[w.city.id], w.city.name); STAFF.atkAsk = { id: w.city.id, t: Date.now() }; staffSay(`${w.city.name}입니다. 수비 ${fmt(w.city.troops)}, ${w.d}칸. 칠까요?`); } else staffSay('닿을 만한 적성이 없습니다.'); return; }
  if (S && /(병력|군사|몇명|얼마)/.test(h) && /(얼마|몇|돼|되나|있어|있나|남았)/.test(h)) { const c = cityHits(h, S.cities)[0]?.c; if (c) { focusHex(CITY_HEX[c.id], c.name); staffSay(c.owner === S.player || V.vis?.[CITY_HEX[c.id]] ? `${c.name} 병력 ${fmt(c.troops)}입니다.` : `${c.name}은 멀어서 정확히 안 보입니다. 대략 ${fmt(r100(c.troops * (0.8 + Math.random() * .4)))}쯤입니다.`); return; } }
  if (STAFF.ctx && Date.now() - STAFF.ctx.t < 15 * 60e3 && !cityHits(h, S?.cities || []).length) { const c = STAFF.ctx, a = S.armies.find(x => x.id === c.id);
    if (/(어디|어느성|어떤성|누구부대|누구야|누구냐|몇명|얼마나남|몇이남|상대는|상대가누구|누구랑)/.test(h)) { if (a) { V.sel = { army: a.id, hex: a.q }; showPanel(); } focusHex(a ? a.q : c.q, `${c.lead} ${a ? fmt(a.troops) : ''}`); staffSay(ctxSay(c), { full: true }); return; }
    const btnR = open0 && $('mbox').querySelector('[data-m="reinf"],[data-m="cav"]');
    if (a && !btnR && /증원|기병더|병력더/.test(h) && /(보내|붙여|줘|해|가)/.test(h)) { staffSay(sendReinf(a, /기병/.test(h), null)); if (open0 && /^참모 보고 — 전황/.test($('mbox').querySelector('h2')?.textContent || '')) modalRes && modalRes('x'); return; }
    if (a && !open0 && /(후퇴|물러|빠져|철수)/.test(h)) { const nc = nearestCity(S.player, a.q); if (nc) { a.dest = CITY_HEX[nc.id]; a.path = findPath(a.q, a.dest) || []; aLog(a, '총재 말', '후퇴 명령'); focusHex(a.dest, `${nc.name}로 후퇴`); refresh(); autosave(); staffSay(`${c.lead} 부대, ${ro(nc.name)} 물러납니다.`); return; } } }
  if (!open0 && /^(외교|외교창|장수|장수들|장수목록|옵션|메뉴|설정)(열어|보여|보자|창)?(줘|봐)?$/.test(h)) { const id = /외교/.test(h) ? 'bDip' : /장수/.test(h) ? 'bOff' : 'bMenu'; $(id).click(); return; } // 단추 이름을 말로 (1227t)
  if (/(빠르게|빨리|짧게)(해|가|진행|읽)|빠른진행/.test(h) && h.length <= 12) { PACE.set('fast'); staffSay('예, 짧게 하겠습니다.'); return; }
  if (/(천천히|끝까지|다)(읽|말)|정상진행|길게읽/.test(h) && h.length <= 14) { PACE.set('normal'); staffSay('예, 끝까지 읽어 드리겠습니다.'); return; }
  if (/(화면|지도|이거|이게|여기).*(설명|뭐야|뭐냐|뭔지)|뭐가뭔지|뭐가뭐야/.test(h)) { staffSay(explainScreen(), { full: true }); return; }
  if (open0 && /^(오케이|오케|오키|오캐|오께|ok|okay|콜|고|고고|예|네|응|그래|알겠다|알겠어|알았어|좋아|좋다|계속|진행|가자|가|넘어가|넘겨|다음|확인|됐어|그렇게)(요|이|야|해|하자|예|해라|하라|하세|해요|합시다)?$/i.test(h)) { // 「오케이」 = 어느 창이든 권하는 선택 (단추 하나면 그것)
    const bs = [...$('mbox').querySelectorAll('[data-m]')].filter(b => b.offsetParent);
    const b = $('mbox').querySelector('[data-kw="ok"]') || bs.find(x => x.classList.contains('main')) || bs[0]; if (b) { b.click(); return; } }
  if (open0 && /^(노|no|거부|거절|싫어|싫다|안돼|안된다|됐어|됐다|아니|아니야|아니요|그만|그만둬|돌려보내|취소)(요|해|라|야|해라)?$/i.test(h)) { const b = $('mbox').querySelector('[data-kw="no"]'); if (b) { b.click(); return; } } // 「노」「거부」 = 어느 창이든 거절 (1227r)
  if (open0 && /^(더|더줘|더달라|더내|더내라|더받아|더불러|올려)(요|라)?$/.test(h)) { const b = [...$('mbox').querySelectorAll('[data-m]')].find(x => x.offsetParent && /^더/.test(x.textContent.trim())); if (b) { b.click(); return; } }
  if (open0) { for (const k of ['cav', 'more']) { const b = $('mbox').querySelector(`[data-kw="${k}"]`); if (b && KW[k]?.test(h)) { b.click(); return; } } } // 창에 「기병 더」「병력 더」 단추가 있으면 그 단추가 먼저 (1227n)
  if (open0 && V.curEv?.haggle && haggleVoice(h)) return;
  if (open0 && STAFF.lastPlan && /작전 회의/.test($('mbox').querySelector('h2')?.textContent || '')) { // 작전 회의 중 「완산에서 보내」「완산에서 평양으로」 = 출발지 바꿔 다시 짬 (녹화 3)
    const src = cityHits(h, fCities(S.player)).find(x => /^(에서|서|병력|군사|에있는)/.test(h.slice(x.e)));
    if (src) { const { t, opt } = STAFF.lastPlan; let t2 = t; const tg = cityHits(h, S.cities.filter(c => c.owner !== S.player)).find(x => x.c !== src.c);
      if (tg && tg.c.owner && atWar(S.player, tg.c.owner)) t2 = { kind: 'atk', city: tg.c, def: tg.c.troops * (1.3 + tg.c.def / 700) * myQ(tg.c.owner) };
      const b = $('mbox').querySelector('[data-kw="no"]'); STAFF.council = null; if (b) b.click(); setTimeout(() => { staffPlan(t2, { ...opt, src: src.c.id, cav: 0, more: 0 }); showEvents(); }, 250); return; } }
  if (open0 && !V.curEv?.cityId && !V.curEv?.haggle) { const ops = voiceOpts($('mbox'), '[data-m]'), hit = pickByVoice(h, ops); if (hit && hit !== 'amb' && h.length <= 14) { hit.b.click(); return; } } // 창이 떠 있으면 그 창 단추가 먼저 (1227r)
  if (open0 && V.curEv?.cityId && !V.curEv.councilAll) { // 성마다 내정 회의: 「그렇게 해, 상업」「개간」 = 그 내정으로 바로 (총사령관 「다 오케이로」)
    const hs = cityHits(h, fCities(S.player)); const a = dActOf(h);
    if (a && (hs.length === 0 || (hs.length === 1 && hs[0].c.id === V.curEv.cityId))) { const lab = ACTN[a]; const b = [...$('mbox').querySelectorAll('[data-m]')].find(x => x.textContent.includes(lab.split(' ')[0])); if (b) { b.click(); return; } }
  }
  if (/(전법|무쌍|돌격(써|쓰)|혼란|불화살|화공|연노|일기당천|일부당경)/.test(h) && /(써|쓰|해|걸|날려|쏴|펼쳐)/.test(h) && !/(이간|설명|알려|뭐야|뭔지|어떤)/.test(h)) { // 「전법 써」「무쌍 써」
    const sel = V.sel?.army ? S.armies.find(a => a.id === V.sel.army && a.f === S.player) : null; let tr = null;
    if (sel) { for (const id of sel.offs) { const o = offById(id); const n = tacOf(o, { f: sel.f, troops: sel.troops }, { troops: sel.troops * 2, isCity: false }, sel.q, true); if (n) { tr = { a: sel, o, n }; break; } } }
    if (open0) { const tn = (h.match(/무쌍|돌격|혼란|불화살|연노|일기당천/) || [])[0]; const b = [...$('mbox').querySelectorAll('[data-m]')].find(x => x.offsetParent && (tn ? x.textContent.includes(tn) : /써라|쓴다/.test(x.textContent))); if (b) { b.click(); return; } } // 전법 창 「돌격 써라」 = 그 단추 (1227o)
    tr = tr || tacReady(); if (tr) { staffSay(tacOrder(tr.a, tr.o, tr.n)); return; } staffSay('지금 전법을 쓸 장수가 적과 맞닿아 있지 않습니다.'); return; }
  if (/병종/.test(h) && /(알려|안내|뭐|설명|종류|보여)/.test(h)) { unitHelp(); return; }
  if (/(길닦|길을닦|길내|길을내|도로)/.test(h)) { // 「길 닦아」「사비에서 웅진 쪽으로 길 내」
    const mine = fCities(S.player), hits = cityHits(h, S.cities);
    const from = hits.find(x => x.c.owner === S.player && /^(에서|서)/.test(h.slice(x.e)))?.c || (V.sel?.city && cityById(V.sel.city)?.owner === S.player ? cityById(V.sel.city) : null);
    let to = hits.find(x => x.c !== from)?.c; const src = from || (to ? mine.sort((a, b) => hdist(CITY_HEX[a.id], CITY_HEX[to.id]) - hdist(CITY_HEX[b.id], CITY_HEX[to.id]))[0] : mine[0]);
    if (!to) to = S.cities.filter(c => c.owner && atWar(S.player, c.owner)).sort((a, b) => hdist(CITY_HEX[src.id], CITY_HEX[a.id]) - hdist(CITY_HEX[src.id], CITY_HEX[b.id]))[0];
    if (src && to) { staffSay(buildRoad(src, CITY_HEX[to.id])); return; } }
  if (/(충차|발석)/.test(h) && /(개발|만들|연구)/.test(h)) { devAsk(/충차/.test(h) ? '충차' : '발석'); return; }
  if (/(충차|발석)/.test(h) && /(내보내|출진|끌고|꺼내)/.test(h)) { const c = cityHits(h, fCities(S.player))[0]?.c; deploySiege(/충차/.test(h) ? '충차' : '발석', c); return; }
  { const fm = formation(h); if (fm) { staffSay(fm); refresh(); return; } }
  if (/(으로|로)(바꿔|바꾸|꾸려|편성)/.test(h) && V.sel?.army) { const a = S.armies.find(x => x.id === V.sel.army && x.f === S.player); const k = /궁기/.test(h) ? '궁기' : /궁병|활/.test(h) ? '궁' : /창/.test(h) ? '창' : /검/.test(h) ? '검' : /개마/.test(h) ? '개마' : /기병|말/.test(h) ? '기' : /충차/.test(h) ? '충차' : /발석/.test(h) ? '발석' : null; if (a && k) { staffSay(utChange(a, k)); return; } }
  if (/이간/.test(h)) { const t = S.offs.filter(o => o.st === 'serve' && o.f && o.f !== S.player).find(o => h.includes(o.name.replace(/\s/g, ''))); if (t) { iganAsk(t); return; } staffSay('누구를 이간할지 이름을 말씀해 주십시오.'); return; }
  if (/(되찾|구해와|구해오|구출|몸값|빼내|빼와)/.test(h)) { const o = S.offs.find(x => x.st === 'pris' && x.prev === S.player && x.f !== S.player && h.includes(x.name.replace(/\s/g, ''))) || S.offs.find(x => x.st === 'pris' && x.prev === S.player && x.f !== S.player); if (o) { ransomAsk(o); return; } }
  if (/^(창보여줘|창보여|창어디|창어디갔어|명령창|창돌려놔|창제자리)/.test(h)) { boxHome(); if (!$('modal').classList.contains('on')) staffOpen('rep'); staffSay('예, 창을 제자리에 띄웠습니다.'); return; }
  if (open0) { const m = h.match(/^(?:참모)?([abcABC1-4일이삼사에이비씨])(?:안|번)?(?:은|는)?(?:어때|어떠|어떨|은어때|괜찮)/); if (m) { const k = 'aA1일에이'.includes(m[1]) ? 0 : 'bB2이비'.includes(m[1]) ? 1 : 'cC3삼씨'.includes(m[1]) ? 2 : 3; staffOpine(k); return; }
    if (/^(?:참모)?(왜|이유|까닭|왜그래|왜요|무슨이유)/.test(h) && V.curEv?.opine) { const op = V.curEv.opine(); if (op) { staffSay(op.alt?.[op.pick] || op.why + '.'); return; } }
    if (OPINE.test(h)) { staffOpine(); return; }
    if (STAFF.opPick != null && /^(그래|그렇게해|그렇게하자|좋아|오케이|ok|응|네|예|콜|가자|실시)/i.test(h)) { const o = voiceOpts($('mbox'), '[data-m]'); const b = o[STAFF.opPick]; STAFF.opPick = null; if (b) { b.b.click(); const a = STAFF.ack = ackLine(); setTimeout(() => { if (STAFF.ack === a) { STAFF.ack = null; staffSay(a); } }, 700); return; } } }
  if (/^(?:참모)?(하늘에서|하늘로|하늘|높이올라|위에서|전체보기|전체지도|전체화면|전체)/.test(h)) { goLevel('sky'); staffSay('하늘에서 봅니다.'); return; }
  if (/^(?:참모)?(땅으로|땅까지|지상으로|지상|자세히|최대로|최대확대)/.test(h)) { goLevel('ground'); staffSay('땅으로 내려갑니다.'); return; }
  if (/^(?:참모)?(중간으로|중간|보통으로|원래대로)/.test(h)) { goLevel('mid'); staffSay('중간 높이로 봅니다.'); return; }
  if (/(누구|어느나라|어떤나라|어디나라|누구네|뉘|누구왕|어느왕|주인)/.test(h) && /(땅|영토|성|소유|차지|꺼|거|것|나라|왕|주인)/.test(h)) { const c = cityHits(h, S.cities)[0]?.c; if (c) { staffSay(landReport(c), { full: true }); focusHex(CITY_HEX[c.id], c.name); return; } } /* 「평양은 누구 땅이야」 (1227 녹화) */
  if (saveVoice(h)) return;
  if (/(인물도감|인물사전|장수도감|도감|만난인물|인물모음)/.test(h)) { dogamUI(); staffSay('장군님, 인물 도감입니다.'); return; }
  { const m = h.match(/^(.{2,5}?)(약력|이야기|누구야|누구냐|소개)/); if (m && typeof HC_ !== 'undefined' && HC_[m[1]]) { bioCard(m[1], 1); return; } }
  { const r = deleVoice(h); if (r) { staffSay(r); refresh(); autosave(); return; } }
  if (ASKWHAT.test(h)) { staffAdvise(); return; }
  if (/^(듣고있니|듣고있어|들려|들리니|들리나|내말들려|내말들리니|여보세요|참모|참모야)$/.test(h)) { staffSay('예, 듣고 있습니다. 충성!'); return; }
  if (open0 && V.modalRest && /^(계속|이어서|이어|더읽어|더말해|자세히|그다음|다음이야기|계속읽어|계속해)/.test(h)) { const r = V.modalRest; V.modalRest = null; staffSay(r, { full: true }); return; }
  if (!open0 && STAFF.lastFull && /^(자세히|더말해|이어서|계속|무슨말|다시말해)/.test(h)) { staffSay(STAFF.lastFull, { full: true }); STAFF.lastFull = null; return; }
  if (voiceCmd(text, h, open0)) { $('hintBar')?.classList.remove('on'); return; }
  if (/(무슨말|뭔말|뭐라고했|뭐라는|뭐라고|방금뭐|다시말해|못들었|이게무슨)/.test(h) && h.length <= 16) { const t = open0 ? modalFull(1) : (STAFF.lastFull || STAFF.said || ''); if (t) { staffSay(t.replace(/^참모 보고 — [^ ]+ /, ''), { full: true }); return; } } // 「방금 무슨 말이야」 = 방금 보고를 다시 (녹화 4)
  if (open0 && /^(말해봐|말해|다시|다시말해|다시읽어|계속해|계속말해|뭐라고|뭐야|읽어|읽어봐)/.test(h)) { const o = voiceOpts($('mbox'), '[data-m]'); staffSay(shortSay(modalSummary()) + optsSay(o)); return; }
  if (open0) { const o = voiceOpts($('mbox'), '[data-m]'); if (o.length === 1 && /^(다음|응|어|예|네|알겠|알았|넘어|됐어|됐다|오케이|ok|좋아|그래|계속|확인|가자|진행|패스|스킵|고고|콜)/i.test(h)) { o[0].b.click(); const a = STAFF.ack = ackLine(); setTimeout(() => { if (STAFF.ack === a) { STAFF.ack = null; staffSay(a); } }, 700); return; } }
  staffHear(text, alts);
  const acted = open0 && (modalN !== n0 || !$('modal').classList.contains('on'));
  if (acted && !STAFF.ack) { const a = STAFF.ack = ackLine(); setTimeout(() => { if (STAFF.ack === a) { STAFF.ack = null; staffSay(a); } }, 700); }
}

/* ───── 말 알아듣기 넓히기 (녹화 1 답답한 곳) ─────
   ① 여러 성 내정을 한 문장으로 ② 성→성 병력 보내기 ③ 「○○ 어디야」 ④ 「공격」 한 마디는 되묻기
   ⑤ 칭찬·투덜거림 짧게 받기 ⑥ 「니 맘대로 해」 ⑦ 전투 장면만 넘기기 ⑧ 건의 고치는 말 ⑨ 못 알아들으면 가까운 명령 단추 */
const DACT = [
  ['auto', /알아서|맡겨|맡길|맡긴|니맘|네맘|너맘|건의대로|적당히|하던대로/],
  ['recruit', /징병|모병|병사모|군사모|병력모|병사뽑|군사뽑|병사를모|군사를모|병력을모|병력충원|충원|군사를늘|병력을늘|병력늘|군사늘/],
  ['wall', /성벽|보수|수리|성곽|방벽|축성|성을높|성쌓|성을쌓|방어시설/],
  ['comm', /시장|상업|장사|교역|상인|장터|무역|돈벌|금벌|돈을벌|금을벌|상권/],
  ['agri', /농사|농업|개간|괴간|괴관|괴깐|괘간|개깐|개칸|캐간|깨간|게깐|개갔|경작|계관|가관|개관|게간|개강|계간|가간|농토|논밭|밭갈|곡식|농경|농지|식량을늘|군량을늘/],
];
const DSHORT = { agri: '농사', comm: '시장', wall: '성벽', recruit: '징병' };
function dActOf(s) { for (const [k, re] of DACT) if (re.test(s)) return k; return null; }
const CITY_EXTRA = { ji: ['계', '북평', '북경', '탁군'], ye: ['업', '업도'], wan: ['완', '남양'], wu: ['오', '오현', '오성'], usan: ['울릉도', '우상국', '우산도'], tsushima: ['대마도', '쓰시마섬'], tamna: ['제주도', '탐라국'], solbin: ['솔빈부'], gwangju: ['광주', '빛고을', '빛고을광주', '무진'], haeju: ['해주'], jinju: ['진주'] };
const CITY_PRI = { 광주: 'gwangju', 진주: 'jinju' }; /* 1229s 새 지도: 「광주」는 빛고을 광주(지도의 남해=廣州와 구별) */ /* 1229l 총재 「우산국·울릉 누구 땅이냐고 물어봐도 못 알아먹네」 */
let CITY_AL = null;
const BI_ATK = /^(쳐|처|쳐라|처라|쳐요|철아|철라|처아|쳐아|치라|치어라|치자|쳐라고|치라고|카라|캐라|까라|차라|채라|체라|최라|첨아|청아|쳐버려|처버려|쳐부숴|쳐부셔|들이쳐|들이처|박아|박아라|밀어|밀어붙여|붙어|붙어라|붙여|붙여라|배붙여|배붙여라|배붙이기|돌격|돌격해|돌격하라|공격|공격해|공격하라|진격|진격해|싸워|싸워라|계속쳐|계속처|계속쳐라|계속처라|계속철아|그래도쳐|그래도친다)$/;
const BI_RET = /^(물러|물러나|물러나라|물러나요|물러가|물러가라|무러나|무러나라|물러서|물러서라|물러와|물러와라|후퇴|후퇴해|후퇴하라|후태|휴퇴|퇴각|퇴각해|퇴각하라|철수|철수해|철수하라|빠져|빠져라|빼라|도망|도망가|도망쳐)$/;
const BI_DEF = /^(막아|막아라|마가|마가라|막어|막어라|막자|마카|마카라|버텨|버텨라|버터|버터라|버티|지켜|지켜라|수비|수비해|방어|방어해)$/;
function battleIntent(h0) { const h = String(h0 || '').replace(/[!.~?]+/g, '').replace(/(요|용)$/, m => h0.length > 3 ? '' : m); if (h.length > 8) return null; return BI_ATK.test(h) || BI_ATK.test(h0) ? 'atk' : BI_RET.test(h) || BI_RET.test(h0) ? 'ret' : BI_DEF.test(h) || BI_DEF.test(h0) ? 'def' : null; }
function battleBtn(bi) { // 창 단추 중 그 뜻에 가장 가까운 것
  const bs = [...$('mbox').querySelectorAll('[data-m]')].filter(b => b.offsetParent !== null || b.getClientRects().length); const tx = b => b.textContent.replace(/^\s*\d+[.)]?\s*/, '').trim();
  const by = re => bs.find(b => re.test(tx(b)));
  if (bi === 'atk') return by(/쳐|친다|싸워|돌격|배 붙|공격|진격|출진|무쌍|일기당천|불화살|연노|혼란/) || by(/계속|투입|간다|그대로/) || bs.find(b => b.dataset.kw === 'ok' && !/물러|후퇴|퇴각|철수|버텨/.test(tx(b)));
  if (bi === 'ret') return by(/물러|후퇴|퇴각|철수|돌아가|성으로/);
  return by(/버텨|막|지켜|수비|방어/);
}
function cityAliases() { // 성마다 부르는 이름들: 이름 전체·괄호 앞·괄호 안·옛 이름·흔한 이름(…도)
  if (CITY_AL && CITY_AL.n === S.cities.length) return CITY_AL.m;
  const cnt = new Map(), per = new Map();
  for (const c of S.cities) { const ct = CITIES.find(x => x[0] === c.id), set = new Set();
    const add = w => { const k = nrm(w); if (k.length >= 2) set.add(k); };
    const full = c.name; add(full); add(full.replace(/\(.*?\)/g, '')); for (const m of full.matchAll(/\(([^)]*)\)/g)) add(m[1]);
    for (const a of (ct && ct[1]) || []) { add(a); add(String(a).replace(/\(.*?\)/g, '')); for (const m of String(a).matchAll(/\(([^)]*)\)/g)) add(m[1]); }
    for (const a of CITY_EXTRA[c.id] || []) add(a);
    per.set(c, set); for (const k of set) cnt.set(k, (cnt.get(k) || 0) + 1); }
  const m = new Map(); for (const [c, set] of per) m.set(c, [...set].filter(k => (cnt.get(k) === 1 && !(CITY_PRI[k] && CITY_PRI[k] !== c.id)) || k === nrm(c.name) || CITY_PRI[k] === c.id));
  CITY_AL = { n: S.cities.length, m }; return m;
}
function cityHits(h, pool) { // 말 속 성 이름의 자리 (긴 이름부터, 겹치면 앞의 것)
  const hits = []; const taken = new Array(h.length).fill(false), AL = cityAliases(), seen = new Set();
  const L = []; for (const c of pool) for (const nm of AL.get(c) || [nrm(c.name)]) L.push({ c, nm });
  L.sort((x, y) => y.nm.length - x.nm.length);
  for (const { c, nm } of L) { if (seen.has(c)) continue; let i = h.indexOf(nm);
    while (i >= 0) { let free = true; for (let k = i; k < i + nm.length; k++) if (taken[k]) { free = false; break; } if (free) { hits.push({ c, i, e: i + nm.length }); seen.add(c); for (let k = i; k < i + nm.length; k++) taken[k] = true; break; } i = h.indexOf(nm, i + 1); }
  }
  return hits.sort((a, b) => a.i - b.i);
}
function ctxCity() { // 「거기」·「여기」가 가리키는 성: 떠 있는 내정 창의 성 → 고른 성
  const id = (($('modal').classList.contains('on') && V.curEv?.cityId) || (!$('modal').classList.contains('on') && V.sel?.city)) || null;
  const c = id && cityById(id); return c && c.owner === S.player ? c : null;
}
function parseDomestic(h) {
  const mine = fCities(S.player); if (!mine.length) return null;
  const hits = cityHits(h, mine);
  const plan = new Map(), unknown = [];
  const exc = new Set(hits.filter(x => /^(만)?(빼고|말고|제외|빼|는빼|은빼)/.test(h.slice(x.e))).map(x => x.c.id));
  // 성마다 제 몫의 말 조각
  for (let k = 0; k < hits.length; k++) {
    const x = hits[k]; if (exc.has(x.c.id)) continue;
    let seg = h.slice(x.e, k + 1 < hits.length ? hits[k + 1].i : h.length);
    const nIdx = seg.search(/나머지|전부|모두|다른성/); if (nIdx >= 0) seg = seg.slice(0, nIdx);
    const a = dActOf(seg);
    if (a) plan.set(x.c.id, a);
    else if (/^(이랑|랑|하고|과|와|및|도|,)?$/.test(seg) && k + 1 < hits.length) unknown.push({ c: x.c, carry: true });
    else unknown.push({ c: x.c });
  }
  // 「사비랑 완산은 농사」: 이어진 성은 다음 성의 일을 따른다
  for (let k = unknown.length - 1; k >= 0; k--) { const u = unknown[k]; if (!u.carry) continue; const nx = hits.find(y => y.i > hits.find(z => z.c === u.c).i && plan.has(y.c.id)); if (nx) { plan.set(u.c.id, plan.get(nx.c.id)); unknown.splice(k, 1); } }
  // 「나머지는 시장」, 「전부 농사」, 「탐라만 빼고 다 시장」
  const restM = h.match(/(나머지|전부|모두|모든성|다른성|싹다|전체|빼고다|말고다|빼고는다|말고는다|빼고|말고|제외하고)(.*)/);
  const allOnly = !hits.length && /(^|[^가-힣])다(농|시장|상업|성벽|징병|개간|보수|모병|경작|장사)/.test(h);
  if (restM || allOnly) {
    const a = dActOf(restM ? restM[2] : h) || (!hits.length ? dActOf(h) : null);
    if (a) for (const c of mine) if (!plan.has(c.id) && !exc.has(c.id) && !unknown.some(u => u.c === c)) plan.set(c.id, a);
  }
  if (!plan.size && !hits.length) { const a = dActOf(h), c = ctxCity(); if (a && c) plan.set(c.id, a); }
  if (!plan.size) return null;
  return { plan, unknown: unknown.map(u => u.c) };
}
function runDomestic(plan) {
  const ok = [], bad = [];
  for (const [id, a] of plan) {
    const c = cityById(id); if (!c || c.owner !== S.player) continue;
    let act = a, o;
    if (a === 'auto') { const r = recFor(c); if (!r) { if (!idleIn(c).length) bad.push(`${c.name}엔 일할 장수가 없습니다`); else ok.push(`${eun(c.name)} 쉬게 둡니다`); continue; } act = r.a; o = r.o; }
    else o = idleIn(c).sort((p, q) => q[ACTK[act]] - p[ACTK[act]])[0];
    if (!o && act !== 'recruit') { bad.push(`${c.name}엔 일할 장수가 없습니다`); continue; } /* 징병은 장수가 없으면 부장이 (돌산 1227 녹화) */
    const m = doAct(c, act, o);
    if (/모자랍|이미 했/.test(m)) bad.push(`${c.name} ${m}`); else ok.push(a === 'auto' ? `${eun(c.name)} 맡아서 ${DSHORT[act]}` : `${c.name} ${DSHORT[act]}`);
  }
  return { ok, bad };
}
// 말 중간에 쉬어도 이어 듣는다: 내정 명령은 1.4초 모아서 한 번에
const DOM = { plan: new Map(), unknown: [], t: 0 };
function queueDomestic(p) {
  for (const [k, v] of p.plan) DOM.plan.set(k, v);
  DOM.unknown = DOM.unknown.filter(c => !DOM.plan.has(c.id)).concat(p.unknown.filter(c => !DOM.plan.has(c.id) && !DOM.unknown.includes(c)));
  clearTimeout(DOM.t); DOM.t = setTimeout(flushDomestic, 1400);
  toast('듣는 중: ' + [...DOM.plan].map(([id, a]) => `${cityById(id).name} ${a === 'auto' ? '맡김' : DSHORT[a]}`).join(', '), 1600);
}
function flushDomestic() {
  const plan = DOM.plan, unk = DOM.unknown; DOM.plan = new Map(); DOM.unknown = [];
  if (!plan.size) return;
  const cc = STAFF.council;
  if (cc?.all && $('modal').classList.contains('on') && V.curEv?.councilAll) { // 한 화면 회의 중이면: 그 건의를 고친다
    for (const [id, a] of plan) cc.recs.set(id, a);
    const allSet = cc.order.every(id => plan.has(id));
    if (allSet) { const b = $('mbox').querySelector('[data-m="0"]'); if (b) b.click(); return; }
    const q = $('mbox').querySelector('.quote'); if (q) q.innerHTML = councilHtml(cc);
    staffSay(`${[...plan].map(([id, a]) => `${cityById(id).name} ${a === 'auto' ? '맡김' : DSHORT[a]}`).join(', ')}으로 바꿨습니다. 이대로 할까요?`); return;
  }
  const r = runDomestic(plan); refresh(); autosave();
  if (cc && !cc.all) cc.q = cc.q.filter(id => !plan.has(id)); // 이미 명하신 성은 다시 묻지 않는다
  if (cc && !cc.all && V.curEv?.cityId && plan.has(V.curEv.cityId) && $('modal').classList.contains('on')) { /* 성마다 회의 중: 다음 성으로 */ const b = [...$('mbox').querySelectorAll('[data-m]')].find(x => /건너뛰/.test(x.textContent)); STAFF.ack = null; if (b) b.click(); }
  const ask = unk.length ? ` ${unk.map(c => c.name).join('·')}${unk.length > 1 ? '는' : (bat(unk[0].name) ? '은' : '는')} 무엇을 할까요? 농사·시장·성벽·징병으로 말씀하십시오.` : '';
  STAFF.pendCities = unk.map(c => c.id);
  staffSay(`${r.ok.length ? r.ok.join(', ') + '. 명 받았습니다. 충성!' : ''}${r.bad.length ? ' ' + r.bad.join('. ') + '.' : ''}${ask}`.trim());
}
// 성에서 성으로 병력 보내기 (증원)
function parseAmount(h, from) {
  if (/전부|모두|다보내|싹다|몽땅/.test(h)) return 1e9;
  if (/절반|반만|반을|반쯤/.test(h)) return from.troops * .5;
  const KN = { 한: 1, 일: 1, 두: 2, 이: 2, 세: 3, 삼: 3, 네: 4, 사: 4, 다섯: 5, 오: 5, 여섯: 6, 육: 6, 일곱: 7, 칠: 7, 여덟: 8, 팔: 8, 아홉: 9, 구: 9 };
  const m = h.match(/(\d+(?:\.\d+)?|다섯|여섯|일곱|여덟|아홉|한|두|세|네|일|이|삼|사|오|육|칠|팔|구)?(천|만)(명)?/);
  if (m && (m[1] || m[3])) { const n = m[1] ? (KN[m[1]] || parseFloat(m[1])) : 1; return n * (m[2] === '만' ? 10000 : 1000); }
  const d = h.match(/(\d{3,6})명/); if (d) return +d[1];
  return 0;
}
/* 「모든 성에서 ○○로 증원」: 성마다 지킬 병력을 남기고 조금씩 (1227g) */
function doTransferAll(to) {
  const sent = []; let slow = 0;
  for (const c of fCities(S.player)) {
    if (c === to) continue; const path = findPath(CITY_HEX[c.id], CITY_HEX[to.id]); if (!path) continue;
    const spare = c.troops - 2000; if (spare < 300) continue;
    const tr = r100(Math.max(300, Math.min(spare, c.troops * .3)));
    const o = idleIn(c).sort((p, q) => (q.lead + q.war) - (p.lead + p.war))[0];
    const a = makeArmy(S.player, c, o ? [o] : [], tr); a.dest = CITY_HEX[to.id]; a.path = path; if (!o) a.label = `${c.name} 부장`; aLog(a, '총재 말', `${c.name}→${to.name} 옮김`);
    slow = Math.max(slow, Math.ceil(path.reduce((s2, j) => s2 + tcost(j), 0) / 8)); sent.push([c.name, tr, !o]);
  }
  if (!sent.length) return `지금은 성마다 지킬 병력 2,000을 남기면 ${ro(to.name)} 보낼 병력이 없습니다. 징병부터 하시기를 건의합니다.`;
  focusHex(CITY_HEX[to.id], `${to.name} 증원`); refresh(); autosave();
  return `명 받았습니다. ${sent.map(([n, t, b]) => `${n} ${fmt(t)}${b ? '(부장)' : ''}`).join(', ')}, 모두 ${fmt(sent.reduce((s2, x) => s2 + x[1], 0))}이 ${ro(to.name)} 갑니다. 가장 늦은 부대는 약 ${Math.max(1, slow)}달 걸립니다. 충성!`;
}
function doTransfer(from, to, h) {
  if (from.id === to.id) return `같은 성입니다.`;
  const o = idleIn(from).sort((p, q) => (q.lead + q.war) - (p.lead + p.war))[0];
  const spare = from.troops - 1500;
  const path = findPath(CITY_HEX[from.id], CITY_HEX[to.id]);
  if (!path) {
    const alt = fCities(S.player).filter(c => c !== from && c !== to && c.troops - 1500 >= 500 && findPath(CITY_HEX[c.id], CITY_HEX[to.id])).sort((x, y) => hdist(CITY_HEX[x.id], CITY_HEX[to.id]) - hdist(CITY_HEX[y.id], CITY_HEX[to.id]))[0];
    return `${from.name}에서 ${to.name}까지는 배도 못 가는 먼 바다라 길이 없습니다.${alt ? ` 대신 ${alt.name}에서 보내면 ${hdist(CITY_HEX[alt.id], CITY_HEX[to.id])}칸입니다. 「${alt.name}에서 ${ro(to.name)} 보내」 하고 말씀하십시오.` : ''}`;
  }
  if (spare < 500) {
    const alt = fCities(S.player).filter(c => c !== from && c !== to && c.troops - 1500 >= 500 && findPath(CITY_HEX[c.id], CITY_HEX[to.id])).sort((x, y) => hdist(CITY_HEX[x.id], CITY_HEX[to.id]) - hdist(CITY_HEX[y.id], CITY_HEX[to.id]))[0];
    return `${from.name} 병력이 ${fmt(from.troops)}뿐이라 성을 지킬 1,500을 남기면 보낼 수 없습니다.${alt ? ` ${alt.name}에는 ${fmt(alt.troops)}이 있어 거기서 보낼 수 있습니다.` : ' 징병부터 하시기를 건의합니다.'}`;
  }
  const want = typeof h === 'number' ? h : (parseAmount(h, from) || from.troops * .5);
  const tr = r100(Math.min(spare, want));
  const a = makeArmy(S.player, from, o ? [o] : [], tr); setDest(a, CITY_HEX[to.id]);
  V.sel = { army: a.id, hex: a.q }; V.lastArmy = a.id; focusHex(CITY_HEX[to.id], `${to.name} 증원`); refresh(); autosave();
  const d = hdist(CITY_HEX[from.id], CITY_HEX[to.id]), sea = path.some(j => T[j] < 2);
  const months = Math.max(1, Math.ceil(path.reduce((s2, j) => s2 + tcost(j), 0) / 8));
  return `명 받았습니다. ${o ? o.name + ' 장군이' : `장수가 없어 ${from.name} 부장이`} ${from.name} 병력 ${fmt(tr)}을 이끌고 ${sea ? '배를 띄워 바다를 건너 ' : ''}${ro(to.name)} 갑니다. ${d}칸, 약 ${months}달 길입니다.${o ? '' : ' 부장은 장수보다 약하니 도착하면 장수를 붙여 주십시오.'} 충성!`;
}
// 못 알아들었을 때 가까운 명령 단추 셋
function hintCands() {
  const L = ['회의', '다음 달', '보고', '내가 뭐 하면 돼', '공격', '하늘에서', '땅으로'];
  if (S) { const mine = fCities(S.player); for (const c of mine) L.push(`${c.name} 농사`, `${c.name} 시장`, `${c.name} 성벽`, `${c.name} 징병`, `${c.name} 어디야`);
    if (mine.length > 1) L.push(`${mine[1].name}에서 ${ro(mine[0].name)} 증원`, '전부 알아서 해');
    const w = weakestTarget(); if (w) L.push(`${w.city.name} 어디야`, `${w.city.name} 공격`); }
  return L;
}
function showHints(heard) {
  const h = nrm(heard); const bi = s => { const r = new Set(); for (let i = 0; i < s.length - 1; i++) r.add(s.slice(i, i + 2)); return r; };
  const hb = bi(h); const sc = hintCands().map(p => { const pb = bi(nrm(p)); let n = 0; for (const x of pb) if (hb.has(x)) n++; for (const ch of nrm(p)) if (h.includes(ch)) n += .15; return { p, s: n / Math.max(1, Math.sqrt(pb.size)) }; }).sort((a, b) => b.s - a.s);
  const pick = [...new Set(sc.filter(x => x.s > .4).map(x => x.p))].slice(0, 3); for (const d of ['회의', '보고', '내가 뭐 하면 돼']) if (pick.length < 3 && !pick.includes(d)) pick.push(d);
  let bar = $('hintBar'); if (!bar) { bar = document.createElement('div'); bar.id = 'hintBar'; document.body.appendChild(bar); bar.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; bar.classList.remove('on'); heardFinal(b.dataset.p); }); }
  bar.innerHTML = `<span>혹시 이 말씀이십니까?</span>${pick.map(p => `<button data-p="${esc(p)}">${esc(p)}</button>`).join('')}`;
  STAFF.hintP = { p: pick[0], t: Date.now() };
  bar.classList.add('on'); clearTimeout(bar._t); bar._t = setTimeout(() => bar.classList.remove('on'), 9000);
  return pick;
}
function voiceCmd(text, h, open0) {
  if (!S || $('title').classList.contains('on')) return false;
  h = h.replace(/탐나/g, '탐라').replace(/서라발|서라 벌|서라버|설라벌/g, '서라벌').replace(/돌상|돌산성/g, '돌산').replace(/사비성/g, '사비').replace(/완산성|완상/g, '완산');
  if (/(한꺼번에|한화면|한번에|모아서|다같이|전부)(보여|봐|보자|여쭤|올려|띄워)/.test(h) && !dActOf(h)) { if (open0 && STAFF.council) { STAFF.council = null; const b = $('mbox').querySelector('[data-kw="no"]'); if (b) b.click(); } setTimeout(() => staffCouncil(false, true), 300); return true; }
  { // 지도 층 말: 「군사만 보여 줘」「성 꺼」「길 켜」「다 보여 줘」「3층 꺼」
    const LW = [[1, /땅|나라색|영토|지형/], [2, /성(?!벽)|도시|이름/], [3, /군사|부대|병력|군대|병사/], [4, /길|진격로|경로|화살표|동선/]];
    const lnum = h.match(/([1-4일이삼사])층/); const which = lnum ? [{ 1: 1, 일: 1, 2: 2, 이: 2, 3: 3, 삼: 3, 4: 4, 사: 4 }[lnum[1]]] : LW.filter(([k, re]) => re.test(h)).map(([k]) => k);
    if (/^(다|전부|모두|모든층|층다|지도다)(보여|켜)/.test(h)) { setLay({ 1: 1, 2: 1, 3: 1, 4: 1 }); staffSay('지도를 모두 보여 드립니다.'); return true; }
    if (which.length && /(만보여|만켜|만봐|만남겨)/.test(h)) { const o = { 1: 0, 2: 0, 3: 0, 4: 0 }; for (const k of which) o[k] = 1; if (which.includes(3) || which.includes(4)) o[1] = 1; setLay(o); staffSay(`${which.map(k => LAYN[k]).join('·')}만 보여 드립니다.`); return true; }
    if (which.length && /(꺼|끄|숨겨|가려|치워|없애|안보이게)/.test(h) && !dActOf(h)) { for (const k of which) V.lay[k] = 0; layUI(); staffSay(`${which.map(k => LAYN[k]).join('·')} 층을 껐습니다.`); return true; }
    if (which.length && /(켜|다시보여|보이게)/.test(h) && !dActOf(h) && !/어디/.test(h)) { for (const k of which) V.lay[k] = 1; layUI(); staffSay(`${which.map(k => LAYN[k]).join('·')} 층을 켰습니다.`); return true; }
  }
  // 칭찬·투덜거림
  if (/^(참모)?(잘했다|잘했어|잘했네|잘했구나|훌륭하다|훌륭해|최고다|최고야|굿|좋았어|잘한다|잘하네|수고했어|수고했다|고마워|고맙다|멋지다|멋있다)/.test(h) && h.length <= 12) { staffSay(['황공합니다, 장군님! 충성!', '과찬이십니다. 더 힘쓰겠습니다!', '장군님 덕분입니다. 충성!'][Math.floor(Math.random() * 3)]); return true; }
  if (/^(참모)?(바보|멍청|답답|왜이래|왜그래|짜증|못알아들|말귀|한심|에이씨|아이씨|아놔)/.test(h) && h.length <= 14) { staffSay('송구합니다, 장군님. 짧게 다시 말씀해 주시면 바로 하겠습니다.'); return true; }
  // 전투 장면: 「전투 그만 보기」는 이번 장면만 넘김. 앞으로 다 끄는 건 「전투 보고 끄기」처럼 분명할 때만
  if (open0 && $('mbox').querySelector('.bt')) {
    if (/(끄기|꺼|끄자|끄고|앞으로안|다음부터안|앞으로는안|이제안볼|영영)/.test(h) && /(전투|싸움|보고)/.test(h)) { const b = $('mbox').querySelector('[data-m="fast"]'); if (b) { b.click(); staffSay('앞으로 전투 보고는 건너뜁니다. 메뉴에서 다시 켜실 수 있습니다.'); return true; } }
    if (/(전투|싸움|장면|이거|그만|넘겨|건너|스킵|패스|빨리|됐어|됐다|닫아|치워)/.test(h)) { const b = $('mbox').querySelector('[data-m="ok"]'); if (b) { b.click(); return true; } }
  }
  // 「○○ 어디야」「○○ 안 보여」
  if (/(어디|안보여|안보이|보여줘|보여봐|찾아|위치|어딨|있는곳|보이니|보이냐|보여)/.test(h)) {
    const hit = cityHits(h, S.cities)[0];
    if (hit) { const c = hit.c, mine = fCities(S.player); let d = 99, near = null; for (const m of mine) { const k = hdist(CITY_HEX[m.id], CITY_HEX[c.id]); if (k < d) { d = k; near = m; } }
      focusHex(CITY_HEX[c.id], c.name); if (!open0) { V.sel = { city: c.id, hex: CITY_HEX[c.id] }; showPanel(); }
      const own = c.owner === S.player ? '우리 성' : c.owner ? `${F(c.owner).n} 성` : '빈 성';
      staffSay(`${eun(c.name)} 여기, 깜빡이는 곳입니다. ${own}${near && c.owner !== S.player ? `, ${near.name}에서 ${d}칸` : ''}, 수비 ${fmt(c.troops)}입니다.`); return true; }
  }
  // 부대 부르기·방향 이동·장수 인사 (총사령관 녹화 1227: 「이 부대를 호출해서 동북쪽 한 칸」, 「부장 5,900명 돌산으로」, 「계백을 서라벌로」)
  { const r = opsVoice(h); if (r) { staffSay(r, { full: true }); refresh(); autosave(); return true; } }
  { const r = armyOrder(h); if (r) { staffSay(r); refresh(); autosave(); return true; } }
  // 싸우는 우리 부대에 증원·기병: 「계백한테 증원 보내」「소주에 기병 보내」 (녹화 2)
  if (/(증원|지원군|원군|기병|보내|붙여)/.test(h) && !/(에서|모든|모두|전부|성마다)/.test(h)) {
    const mineA = fArmies(S.player);
    let ar = mineA.find(a => a.offs.some(id => { const n = offById(id)?.name; return n && h.includes(n.replace(/\s/g, '')); }));
    let sc = null;
    const en = cityHits(h, S.cities.filter(c => c.owner && c.owner !== S.player))[0]?.c;
    if (en) { const near = mineA.filter(a => hdist(a.q, CITY_HEX[en.id]) <= 2).sort((x, y) => y.troops - x.troops)[0]; if (near) { ar = ar || near; sc = en; } }
    if (ar && (/(증원|지원|원군|기병)/.test(h))) { if (!sc) { const c = S.cities.find(c => c.owner && c.owner !== S.player && atWar(S.player, c.owner) && hdist(ar.q, CITY_HEX[c.id]) <= 1); if (c) sc = c; } staffSay(sendReinf(ar, /기병/.test(h), sc)); return true; }
  }
  // 성→성 병력 보내기
  if ((/(증원|보내|보낼|옮겨|옮기|이동|수송|빼서|빼가지고|데려가|지원)/.test(h) || /에서.{1,6}(으로|로|쪽)$/.test(h)) && !/(공격|쳐|치러|함락)/.test(h)) {
    const mine = fCities(S.player), hits = cityHits(h, mine);
    let from = null, to = null;
    if (hits.length >= 2) { const toHit = hits.find(x => /^(으로|로|쪽|까지)/.test(h.slice(x.e))) || hits.find(x => /^에(?!서|있|선)/.test(h.slice(x.e))) || hits[hits.length - 1]; to = toHit.c; from = (hits.find(x => x !== toHit && /^(에서|에있는|에있|의|병력|군사)/.test(h.slice(x.e))) || hits.find(x => x !== toHit)).c; }
    else if (hits.length === 1) { const x = hits[0]; if (/^(에서|에있는|의)/.test(h.slice(x.e))) { from = x.c; } else { to = x.c; from = mine.filter(c => c !== to && c.troops > 3000 && findPath(CITY_HEX[c.id], CITY_HEX[to.id])).sort((p, q) => hdist(CITY_HEX[p.id], CITY_HEX[to.id]) - hdist(CITY_HEX[q.id], CITY_HEX[to.id]))[0] || null; } }
    else if (/(여기|저기|거기|이쪽|저쪽|그쪽)/.test(h)) from = ctxCity();
    { // 「탐라에서 소주로」: 가는 곳이 적 성이면 그 성을 칠 작전 회의(탐라 병력 먼저). 「그리 보내」면 방금 말한 성
      const enemyTo = cityHits(h, S.cities.filter(c => c.owner !== S.player)).find(x => /^(으로|로|쪽|까지|에)/.test(h.slice(x.e)))?.c || (!to && /(그리|그쪽|거기로|그곳)/.test(h) && STAFF.lastCity && cityById(STAFF.lastCity)?.owner !== S.player ? cityById(STAFF.lastCity) : null);
      const src = cityHits(h, fCities(S.player)).find(x => x.c !== enemyTo && /^(병력|군사|군|부대|의|에서|서)/.test(h.slice(x.e)))?.c || from || (hits.length === 1 && hits[0].c !== enemyTo ? hits[0].c : null);
      if (enemyTo && src && enemyTo.owner && atWar(S.player, enemyTo.owner)) { staffSay(directAttack(src, enemyTo)); return true; focusHex(CITY_HEX[enemyTo.id], enemyTo.name); staffPlan({ kind: 'atk', city: enemyTo, def: enemyTo.troops * (1.3 + enemyTo.def / 700) * myQ(enemyTo.owner) }, { src: src.id }); showEvents(); return true; }
      if (!to && from && /(그리|그쪽|거기로|그곳)/.test(h) && STAFF.lastCity && cityById(STAFF.lastCity)?.owner === S.player && STAFF.lastCity !== from.id) to = cityById(STAFF.lastCity);
    }
    if (/(모든|모두|전부|각 ?성|성마다|다 ?같이|여러 ?성|성들)/.test(h) && hits.length) { const t = (hits.find(x => /^(으로|로|쪽|까지|에)/.test(h.slice(x.e))) || hits[hits.length - 1]).c; staffSay(doTransferAll(t)); return true; }
    if (from && to) { staffSay(doTransfer(from, to, h)); return true; }
    if (from || to || hits.length || /(병력|군사|부대|병사)/.test(h)) { STAFF.pendTr = { from: from?.id, to: to?.id, h, t: Date.now() };
      staffSay(from ? `${from.name} 병력을 어느 성으로 보낼까요? 성 이름을 말씀하십시오.` : `어느 성 병력을 ${to ? ro(to.name) : '어디로'} 보낼까요? 「돌산에서 완산으로」처럼 말씀하십시오.`); return true; }
  }
  if (STAFF.pendTr && Date.now() - STAFF.pendTr.t < 30000 && !dActOf(h)) { const p = STAFF.pendTr, hits = cityHits(h, fCities(S.player));
    if (hits.length) { STAFF.pendTr = null; let from = p.from && cityById(p.from), to = p.to && cityById(p.to);
      if (hits.length >= 2) { from = hits[0].c; to = hits[1].c; } else if (from) to = hits[0].c; else from = hits[0].c;
      if (from && to) { staffSay(doTransfer(from, to, p.h + h)); return true; } } }
  { const r = recruitVoice(h); if (r) { staffSay(r); return true; } }
  { const r = dojoVoice(h); if (r) { staffSay(r); return true; } }
  { const r = baksaVoice(h); if (r) { staffSay(r); return true; } }
  { const r = hongVoice(h); if (r) { staffSay(r, /(남은|남았|통일까지)/.test(h) ? { full: true } : undefined); return true; } }
  { const r = cultVoice(h); if (r) { staffSay(r); return true; } }
  { const before = EV.length; const r = storyMoreVoice(h); if (r) { staffSay(r); return true; } if (EV.length > before) return true; }
  if (/(이번달|이달)(처음|첫)(으로|부터)/.test(h)) { const pre = localStorage.getItem(KEY + '_pre'); if (!pre) { staffSay('장군님, 돌아갈 이번 달 처음 판이 없습니다.'); return true; } try { saveBackup('이번 달 처음으로 가기 전'); load(JSON.parse(pre)); autosave(); refresh(); draw(); staffSay(`장군님, ${S.year}년 ${S.month}월 처음으로 돌아왔습니다.`); } catch (e) { staffSay('되돌리지 못했습니다.'); } return true; }
  // 등용: 「김유신 등용해」 「설인귀 데려와」
  if (/(등용|데려와|데려오|영입|모셔|포섭|스카우트|빼와|빼 와)/.test(h)) {
    const cand = S.offs.filter(o => o.name.length >= 2 && h.includes(o.name.replace(/\s/g, '')) && !(o.f === S.player && o.st === 'serve')).sort((p, q) => q.name.length - p.name.length);
    if (cand.length) { const t = cand[0]; // 동맹 장수·부대를 이끄는 장수는 먼저 알림 (을지문덕 건, 1227r)
      if (t.st === 'serve' && t.f && rel(S.player, t.f) === 'ally' && !(STAFF.allyOk?.id === t.id && Date.now() - STAFF.allyOk.t < 60000)) { STAFF.allyOk = { id: t.id, t: Date.now() }; staffSay(`${eun(t.name)} 동맹 ${F(t.f).n}의 장수입니다. 데려오면 동맹이 깨질 수 있습니다. 그래도 할까요?`); return true; }
      if (t.st === 'serve' && t.army != null && !(STAFF.allyOk?.id === t.id && Date.now() - STAFF.allyOk.t < 60000)) { STAFF.allyOk = { id: t.id, t: Date.now() }; staffSay(`${eun(t.name)} 지금 ${F(t.f).n} 부대를 이끌고 싸우는 중이라 만나기 어렵습니다. 그래도 사람을 보낼까요?`); return true; }
      STAFF.allyOk = null; recruitAsk(t); return true; }
  }
  if (STAFF.allyOk && Date.now() - STAFF.allyOk.t < 30000 && KW.ok.test(h)) { const t = offById(STAFF.allyOk.id); STAFF.allyOk = { id: -1, t: 0 }; if (t) { recruitAsk(t); STAFF.allyOk = null; return true; } }
  if (STAFF.allyOk && /^(아니|그만|취소|됐어)/.test(h)) { STAFF.allyOk = null; staffSay('예, 그만두겠습니다.'); return true; }
  if (false) {
  }
  // 성 내정 (여러 성 한 번에)
  const pd = parseDomestic(h);
  if (pd && !(pd.plan.size === 0)) { queueDomestic(pd); return true; }
  if (STAFF.pendCities?.length) { const a = dActOf(h); if (a) { const p = { plan: new Map(STAFF.pendCities.map(id => [id, a])), unknown: [] }; STAFF.pendCities = null; queueDomestic(p); return true; } }
  // 「어디를 칠까요?」 뒤에는 성 이름만 말씀하셔도 그 성 (1227r)
  if (STAFF.atkAsk && Date.now() - STAFF.atkAsk.t < 60000 && !open0) { const e2 = cityHits(h, S.cities.filter(c => c.owner && c.owner !== S.player))[0]; if (e2) { STAFF.atkAsk = null; const c = e2.c; focusHex(CITY_HEX[c.id], c.name);
    if (!atWar(S.player, c.owner)) { staffSay(`${c.name}은 ${F(c.owner).n} 성인데 싸우는 중이 아닙니다.`); return true; } staffPlan({ kind: 'atk', city: c, def: c.troops * (1.3 + c.def / 700) * myQ(c.owner) }); showEvents(); return true; } }
  // 「공격」 한 마디 → 어디를?   「○○ 공격」 → 그 성을 칠 계획
  if (/(공격|쳐라|쳐|치자|치러|함락|돌격|진격)/.test(h)) {
    const enemy = cityHits(h, S.cities.filter(c => c.owner !== S.player))[0];
    const selA = V.sel?.army && S.armies.find(a => a.id === V.sel.army && a.f === S.player);
    if (enemy) { const sh = cityHits(h, fCities(S.player)).find(x => x.c !== enemy.c && /^(병력|군사|군|부대|에서|의|으로|로|서)/.test(h.slice(x.e))); if (sh) { if (open0) { const b = $('mbox').querySelector('[data-kw="no"]') || [...$('mbox').querySelectorAll('[data-m]')].pop(); if (b) b.click(); } staffSay(directAttack(sh.c, enemy.c)); return true; } }
    if (enemy && (!selA || /공격하자|치자|회의|작전/.test(h)) && !fArmies(S.player).some(a => a.offs.some(id => h.includes(offById(id)?.name)))) {
      if (open0 && !V.curEv?.councilAll) return false;
      const c = enemy.c; focusHex(CITY_HEX[c.id], c.name);
      if (c.owner && !atWar(S.player, c.owner)) { staffSay(`${eun(c.name)} ${c.owner ? F(c.owner).n + '와 싸우는 중이 아니라' : '빈 성이라'} 칠 계획은 세우지 않았습니다. 부대를 보내시려면 장수 이름과 함께 말씀하십시오.`); return true; }
      if (open0) { const b = $('mbox').querySelector('[data-kw="no"]'); STAFF.council = null; if (b) b.click(); }
      const def = c.troops * (1.3 + c.def / 700) * myQ(c.owner); staffPlan({ kind: 'atk', city: c, def }, selA ? { field: selA.id } : {}); showEvents(); return true;
    }
    if (h.length <= 8 && !enemy) {
      if (open0) return false; // 창이 떠 있으면 그 창의 대답이 먼저 (전법 창 「돌격 쓰라」가 「어디를 칠까요?」로 새던 것)
      const w = weakestTarget();
      if (!w) { staffSay('지금 닿을 만한 적성이 없습니다.'); return true; }
      const again = STAFF.atkAsk && Date.now() - STAFF.atkAsk.t < 60000; focusHex(CITY_HEX[w.city.id], w.city.name); STAFF.atkAsk = { id: w.city.id, t: Date.now() };
      if (again) { staffSay(`${w.city.name}부터 치겠습니다. 수비 ${fmt(w.city.troops)}입니다.`); return true; }
      staffSay(`어디를 칠까요? 가장 약한 곳은 ${w.city.name}, 수비 ${fmt(w.city.troops)}입니다.`); return true;
    }
  }
  if (STAFF.atkAsk && Date.now() - STAFF.atkAsk.t < 30000 && !open0 && KW.ok.test(h)) { const c = cityById(STAFF.atkAsk.id); STAFF.atkAsk = null; const def = c.troops * (1.3 + c.def / 700) * myQ(c.owner); staffPlan({ kind: 'atk', city: c, def }); showEvents(); return true; }
  // 「니 맘대로 해」: 떠 있는 창이면 참모가 권하는 쪽으로, 지도면 이번 달 내정을 건의대로
  if (KW.auto.test(h) && h.length <= 14) {
    if (open0) { const o = voiceOpts($('mbox'), '[data-m]'); if (o.some(x => x.b.dataset.kw === 'auto')) return false;
      const op = V.curEv?.opine ? V.curEv.opine() : null; const rec = (op && o[op.pick]) || o.find(x => x.b.dataset.kw === 'ok') || o.find(x => x.b.classList.contains('main')) || o[0];
      if (rec) { STAFF.ack = `예, 제 생각대로 「${rec.label}」로 하겠습니다. 충성!`; rec.b.click(); const a = STAFF.ack; setTimeout(() => { if (STAFF.ack === a) { STAFF.ack = null; staffSay(a); } }, 700); return true; } }
    else { staffCouncil(true); return true; }
  }
  return false;
}
/* 싸운 자리 표시 (그 달 동안): 성은 공격군 천막이 빙 둘러싸고 불·연기, 들판은 엇갈린 검과 흙먼지 */
function drawSieges(hexR, sc) {
  if (!V.siege?.length) return; V.siege = V.siege.filter(x => x.turn >= S.turn - 1); if (!V.siege.length) return;
  const now = performance.now(); let anim = false; const seenHex = new Set();
  for (const m of V.siege) { if (seenHex.has(m.hex) || !EXP[m.hex]) continue; seenHex.add(m.hex);
    let [x, y] = w2s(cx(m.hex), cy(m.hex)); if (!m.city && m.hex2 != null) { const [x2, y2] = w2s(cx(m.hex2), cy(m.hex2)); x = (x + x2) / 2; y = (y + y2) / 2; } if (x < -200 || y < -200 || x > cv.width + 200 || y > cv.height + 200) continue;
    if (!m.seen && !$('modal').classList.contains('on')) m.seen = now; const live = m.seen ? now - m.seen : 0;
    const ph = (live < 9000 ? now : (m.seen || now) + 9000) / 1000, r0 = hexR * .95, cap = m.rep?.captured, fc = F(m.af).c;
    if (m.city) {
      // 둘러싼 군영: 작은 천막 고리 + 금빛 원
      ctx.strokeStyle = `rgba(255,213,106,${.55 + .25 * Math.sin(ph * 3)})`; ctx.lineWidth = 2.2 * DPR; ctx.setLineDash([6 * DPR, 4 * DPR]); ctx.beginPath(); ctx.arc(x, y, r0 * 1.15, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      const kin = cap ? Math.max(0, 1 - Math.max(0, live - 1200) / 2600) : 1; /* 함락: 둘러싼 군사가 성안으로 들어감 */
      const nT = 10; ctx.globalAlpha = .85 * Math.min(1, kin * 2); for (let k = 0; k < nT && kin > .05; k++) { const an = k / nT * Math.PI * 2 + .2; if (Math.sin(an) > .45) continue; /* 아래쪽(성 이름 자리)은 비움 */ const tx = x + Math.cos(an) * r0 * 1.15 * kin, ty = y + Math.sin(an) * r0 * .95 * kin + 4 * DPR, w = Math.max(6 * DPR, hexR * .2);
        ctx.fillStyle = fc; ctx.beginPath(); ctx.moveTo(tx - w, ty + w * .6); ctx.lineTo(tx, ty - w * .8); ctx.lineTo(tx + w, ty + w * .6); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 1 * DPR; ctx.stroke(); } ctx.globalAlpha = 1;
    } else { // 들판 싸움: 흙먼지 + 엇갈린 검
      const w = Math.max(8 * DPR, Math.min(hexR * .22, 26 * DPR)); ctx.save(); ctx.translate(x, y - Math.min(hexR * 1.95, 150 * DPR)); /* 깃발 위, 두 부대 사이 */ ctx.strokeStyle = '#e8e8f0'; ctx.lineWidth = Math.max(2, w * .14); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-w, -w); ctx.lineTo(w, w); ctx.moveTo(w, -w); ctx.lineTo(-w, w); ctx.stroke(); ctx.restore(); }
    // 불과 연기 (보이는 동안만 움직임)
    const big = m.city ? (cap ? 1.4 : 1) : .6, n = m.city ? 9 : 5;
    for (let k = 0; k < n; k++) { const s1 = (ph * .6 + k / n) % 1, sx = x + Math.sin(k * 2.3 + ph * .7) * hexR * .3, sy = y - hexR * .2 - s1 * hexR * 1.3 * big, rr = (4 + s1 * 16) * DPR * Math.max(.6, Math.min(2.2, hexR / (30 * DPR))) * big;
      ctx.fillStyle = `rgba(70,62,58,${.42 * (1 - s1)})`; ctx.beginPath(); ctx.arc(sx, sy, rr, 0, 7); ctx.fill(); }
    if (m.city) for (let k = 0; k < 6; k++) { const fl = .5 + .5 * Math.sin(ph * 9 + k * 1.7), fx = x + (k - 2.5) * hexR * .12, fy = y - hexR * .1, fh = (8 + 10 * fl) * DPR * Math.max(.6, Math.min(2.2, hexR / (30 * DPR))) * big;
      const g2 = ctx.createLinearGradient(fx, fy, fx, fy - fh); g2.addColorStop(0, 'rgba(255,120,20,.9)'); g2.addColorStop(1, 'rgba(255,220,80,0)'); ctx.fillStyle = g2;
      ctx.beginPath(); ctx.moveTo(fx - fh * .3, fy); ctx.quadraticCurveTo(fx, fy - fh * 1.2, fx + fh * .3, fy); ctx.fill(); }
    // 처음 1.5초: 큰 글자
    const age = m.seen ? live : 1e9; if (age < 1600) { ctx.font = `900 ${Math.round(26 * DPR * Math.min(1.5, Math.max(1, sc / DPR)))}px 'Nanum Myeongjo',serif`; ctx.textAlign = 'center'; ctx.globalAlpha = Math.min(1, (1600 - age) / 500);
      ctx.lineWidth = 5 * DPR; ctx.strokeStyle = '#1a0a05'; const tx = m.city ? (cap ? '함락!' : '공성') : '격돌'; const ty = m.city ? y - Math.min(hexR * 1.5, 90 * DPR) : y - Math.min(hexR * 1.95, 150 * DPR) - 34 * DPR; ctx.strokeText(tx, x, ty); ctx.fillStyle = cap ? '#ffd56a' : '#ff8a5a'; ctx.fillText(tx, x, ty); ctx.globalAlpha = 1; }
    if (!m.seen || live < 9000) anim = true; }
  if (anim && !V.sieTimer) V.sieTimer = setTimeout(() => { V.sieTimer = 0; req(); }, 80);
}
/* 교전 중 장수 목록 (넓은 화면, 옛 지도 아래): 싸우거나 다가가는 부대만, 누르면 그 장수에게 간다 */
function genList() {
  let B = $('genBox'); if (!B) { B = document.createElement('div'); B.id = 'genBox'; document.body.appendChild(B);
    B.addEventListener('click', e => { if (e.target.closest('.gt')) { const c = !B.classList.contains('closed'); B.classList.toggle('closed', c); try { localStorage.setItem('donghae_glist', c ? '0' : '1'); } catch (x) {} return; }
      const r = e.target.closest('[data-ar]'); if (!r) return; const a = S.armies.find(x => x.id === +r.dataset.ar); if (!a) return; if (a.f === S.player) { V.sel = { army: a.id, hex: a.q }; V.lastArmy = a.id; showPanel(); } focusHex(a.q, (offById(a.offs[0])?.name || '') + ' ' + fmt(a.troops)); });
    try { if (localStorage.getItem('donghae_glist') === '0') B.classList.add('closed'); } catch (x) {} }
  if (!S || S.over || innerWidth < 1100) { B.classList.remove('on'); return; }
  const rows = [], seen = new Set();
  const foes = S.armies.filter(a => a.f !== S.player && atWar(a.f, S.player) && V.vis[a.q]);
  for (const a of fArmies(S.player)) { let d = 99, near = null; for (const e of foes) { const k = hdist(a.q, e.q); if (k < d) { d = k; near = e; } }
    for (const c of S.cities) if (c.owner && c.owner !== S.player && atWar(S.player, c.owner)) { const k = hdist(a.q, CITY_HEX[c.id]); if (k < d) { d = k; near = null; } }
    if (d <= 4) { rows.push({ a, d }); if (near && d <= 4) { seen.add(near.id); rows.push({ a: near, d }); } } }
  for (const e of foes) if (!seen.has(e.id)) { let d = 99; for (const c of fCities(S.player)) d = Math.min(d, hdist(e.q, CITY_HEX[c.id])); if (d <= 4) rows.push({ a: e, d }); }
  { rows.sort((x, y) => x.d - y.d); const u = new Set(); for (let k = 0; k < rows.length; k++) { if (u.has(rows[k].a.id)) rows.splice(k--, 1); else u.add(rows[k].a.id); } } // 같은 부대 겹침 없앰
  if (!rows.length) { B.classList.remove('on'); return; }
  rows.sort((x, y) => x.d - y.d || (x.a.f === S.player ? -1 : 1));
  const mb = $('miniBox')?.getBoundingClientRect(); B.style.top = ((mb && mb.height ? mb.bottom : 62) + 8) + 'px';
  B.innerHTML = `<div class="gh"><b>교전 장수</b><span class="ms">누르면 그 장수에게</span><button class="gt">${B.classList.contains('closed') ? '+' : '–'}</button></div><div class="gl">${rows.slice(0, 10).map(({ a, d }) => { const o = offById(a.offs[0]); const mine = a.f === S.player;
    return `<div class="gr${mine ? ' me' : ''}" data-ar="${a.id}"><i style="background:${F(a.f).c}"></i><b>${esc(o?.name || F(a.f).n + '군')}</b><span>${fmt(a.troops)}</span><span class="sc">사기 ${a.morale}</span><span class="gd">${d <= 1 ? '⚔ 교전' : d + '칸'}</span></div>`; }).join('')}</div>`;
  B.classList.add('on');
}
/* 한 화면 내정 회의: 네 성의 건의를 모아 한 번에 여쭙는다 */
function councilHtml(cc) {
  const fa = F(S.player);
  return `장군님, 이번 달 성마다 할 일을 건의합니다. 나라 금 ${fmt(fa.gold)}, 군량 ${fmt(fa.food)}.<table class="ctab">${cc.order.map(id => { const c = cityById(id), a = cc.recs.get(id), r = cc.why[id];
    return `<tr><td><b>${esc(c.name)}</b></td><td>병력 ${fmt(c.troops)} · 농 ${c.agri} · 상 ${c.comm} · 벽 ${c.def}</td><td class="cact">${a === 'auto' ? '맡김' : DSHORT[a]}</td><td class="sc">${a === r?.a ? esc(r.o.name) : '바꾸심'}</td></tr>`; }).join('')}</table><p class="sc">바꾸시려면 「완산은 성벽」, 「사비는 농사, 돌산은 징병」처럼 말씀하십시오.</p>`;
}
function councilAll(auto) {
  const order = [], recs = new Map(), why = {};
  for (const c of fCities(S.player)) { const r = recFor(c); if (!r) continue; order.push(c.id); recs.set(c.id, r.a); why[c.id] = r; }
  if (!order.length) return false;
  const cc = STAFF.council = { all: true, order, recs, why, done: [], q: [] };
  if (auto) { const r = runDomestic(recs); STAFF.ack = '명 받았습니다. ' + r.ok.join(', ') + '.'; STAFF.council = { q: [], done: [] }; councilNext(); return true; }
  const say = `장군님, 이번 달 건의입니다. ${order.map(id => `${cityById(id).name} ${DSHORT[recs.get(id)]}`).join(', ')}. 그렇게 할까요?`;
  staffCard('이번 달 내정', councilHtml(cc), say, [
    { t: '그렇게 해 (모두)', kw: 'ok', f: () => { const r = runDomestic(cc.recs); refresh(); autosave(); STAFF.ack = '명 받았습니다. ' + r.ok.join(', ') + '.' + (r.bad.length ? ' ' + r.bad.join('. ') + '.' : ''); STAFF.council = { q: [], done: [] }; councilNext(); } },
    { t: '성마다 하나씩 여쭤라', f: () => { STAFF.council = { q: cc.order.slice(), done: [] }; councilNext(); } },
    { t: '그만', kw: 'no', f: () => { STAFF.council = null; STAFF.ack = null; } },
  ]);
  EV[EV.length - 1].councilAll = true;
  EV[EV.length - 1].opine = () => ({ pick: 0, why: order.map(id => `${eun(cityById(id).name)} ${why[id].why}`).slice(0, 2).join('. '), risk: '' });
  return true;
}


// 「어떻게 하면 좋겠나?」 → 까닭 → 「저는 ○안이 좋겠습니다」 → 위험 하나 → 「그렇게 할까요?」 (결정은 언제나 총사령관)
// 실제 전투 계산(battle)을 여러 번 돌려 본 결과로 말한다 — 말로만 그럴듯한 숫자는 쓰지 않음
function simFights(atk, def, n, buff) {
  const hurt = S.offs.map(o => o.hurt); let win = 0, left = 0, fights = 0;
  for (let k = 0; k < n; k++) {
    let dT = def.troops, dM = def.morale, aT = atk.troops, aM = atk.morale, c = 0;
    while (c < 6 && dT > 300 && aT > 300) { c++; const A = { f: atk.f, troops: aT, offs: atk.offs.map(offById), morale: aM, army: { buff: null }, q: def.q }, D = { f: def.f, troops: dT, offs: def.offs.map(offById), morale: dM, army: { buff: buff && c <= 3 ? { m: buff, until: 1e9 } : null }, q: def.q };
      const r = battle(A, D); if (c === 1 && !r.aWin) win++; aT = A.troops; aM = A.morale; dT = D.troops; dM = D.morale; if (r.aWin) break; }
    fights += c; left += dT;
  }
  S.offs.forEach((o, i) => { o.hurt = hurt[i]; });
  return { p: Math.round(win / n * 100), left: Math.round(left / n), fights: (fights / n).toFixed(1) };
}
function opine660() {
  const kb = S.armies.find(a => a.f === 'baekje'), kim = S.armies.find(a => a.f === 'silla'), tang = S.armies.find(a => a.f === 'tang');
  if (!kb || !kim) return null;
  const A = simFights(kim, kb, 200, 1.4), C = simFights(kim, kb, 200, 0);
  const alt = [
    `A안이면 신라군이 쳐들어올 때 결사대가 첫 싸움을 이길 확률이 약 ${A.p}%입니다. 이 게임의 전투 계산을 200번 돌려 본 값입니다. 황산벌은 산길이라 신라 ${fmt(kim.troops)}이 한꺼번에 덤비지 못합니다. 위험은 싸움이 거듭되면 결사대가 줄어 평균 ${fmt(A.left)}이 남고, 세 번 꺾이면 당 증원군이 온다는 것입니다.`,
    `B안은 결사대를 사비성에 넣고 성벽을 높이며 고구려 구원군 1.2만을 부릅니다. 성은 오래 버티지만 신라와 당${tang ? ` 합쳐 ${fmt(kim.troops + tang.troops)}` : ''}이 마음껏 들어와 성을 에워싸고, 땅을 넓히기는 늦어집니다.`,
    `C안은 당 수군${tang ? ` ${fmt(tang.troops)}` : ''}을 35% 줄입니다. 그러나 결사 방어가 없어 신라군과의 첫 싸움 승산이 약 ${C.p}%이고, 평균 ${fmt(C.left)}이 남습니다.`];
  const pick = A.p >= 60 && A.p >= C.p - 5 ? 0 : C.p >= 55 ? 2 : 1;
  return { pick, why: pick === 0 ? `전투 계산을 200번 돌려 보니, 황산벌에서 결사 방어로 맞서면 첫 싸움 승산이 약 ${A.p}%로 가장 높습니다` : pick === 2 ? `계산해 보니 기벌포의 당군을 먼저 꺾어도 결사대 첫 싸움 승산이 약 ${C.p}%라 이 편이 낫습니다` : `계산해 보니 들판 싸움 승산이 약 ${A.p}%로 낮아, 성에서 버티며 구원을 기다리는 편이 낫습니다`,
    risk: pick === 0 ? `다만 싸움이 거듭되면 결사대가 평균 ${fmt(A.left)}까지 줄어드니, 네 번째·다섯 번째 싸움 전에 사비에서 증원을 준비하셔야 합니다` : pick === 2 ? '다만 결사대가 결사 방어 없이 신라군을 맞습니다' : '다만 땅을 넓히기는 늦어집니다', alt };
}
function staffOpine(which) {
  const o = voiceOpts($('mbox'), '[data-m]'); if (!o.length) { staffSay('지금은 고르실 것이 없습니다.'); return; }
  const op = V.curEv?.opine ? V.curEv.opine() : null;
  const name = k => o[k] ? o[k].label : '';
  if (which != null) { // 「B안은 어때?」
    if (op?.alt?.[which]) { staffSay(op.alt[which] + (op.pick === which ? ' 저도 이 안을 권합니다.' : ` 저는 그래도 ${eul(name(op.pick))} 권합니다.`)); return; }
    staffSay(`${eul(name(which))} 고르시면 그대로 하겠습니다.${op ? ` 다만 저는 ${eul(name(op.pick))} 권합니다. ${op.why}.` : ''}`); return; }
  if (op && o[op.pick]) { STAFF.opPick = op.pick; staffSay(`${op.why}. 그래서 저는 「${name(op.pick)}」${/[가-힣]$/.test(name(op.pick)) && (name(op.pick).charCodeAt(name(op.pick).length - 1) - 0xAC00) % 28 ? '이' : '가'} 좋겠습니다.${op.risk ? ' ' + op.risk + '.' : ''} 결정은 장군님께서 하십시오. 그렇게 할까요?`); return; }
  const rec = o.find(x => x.b.dataset.kw === 'ok') || o.find(x => x.b.classList.contains('main')) || o[0];
  STAFF.opPick = o.indexOf(rec);
  staffSay(`이 창은 따로 계산할 것이 없습니다. 제 생각엔 「${rec.label}」이 무난합니다. 그렇게 할까요?`);
}
const OPINE = /어떻게하면좋|어떻게할까|어떻게해야|어떻게하지|네생각|니생각|너는어떻게|너라면|어느게좋|어느것이좋|어떤게좋|뭐가좋|뭐가나아|추천|골라줘|좋겠니|좋겠어|좋을까|의견|권하|어느안/;
/* ───── 「참모, 내가 뭐 하면 돼?」 → ① 지금 상황 ② 하셔야 할 일 ③ 어떻게 말하면 되는지 ───── */
const ASKWHAT = /뭐하면|뭘하면|뭐해야|뭘해야|뭐부터|무엇을해야|이제뭐|이제어떻게|어떻게해야|어떻게하면|어떻게할까|어떡해|어떡하지|어떡할까|뭐하지|뭘하지|상황이어때|지금상황|무슨상황|어떤상황|조언|도와줘|모르겠|헷갈|할거있|할게있|필요한거|뭐할거|뭐있어|상황보고|현재상황|보고해/;
function staffAdvise() {
  if ($('title').classList.contains('on')) { staffSay('지금은 첫 화면입니다. 백제로 시작하시려면 「백제」 또는 「시작」이라고 말씀하시거나 단추를 누르십시오. 저장한 판이 있으면 「이어하기」라고 하시면 됩니다.'); return; }
  if (!S) return;
  if ($('modal').classList.contains('on') && V.curEv?.opine) { staffOpine(); return; }
  if ($('modal').classList.contains('on')) { // 떠 있는 창: 무슨 창인지 + 권하는 안
    const o = voiceOpts($('mbox'), '[data-m]'); const rec = o.find(x => x.b.dataset.kw === 'ok') || o.find(x => x.b.classList.contains('main')) || o[0];
    const what = shortSay(modalSummary());
    staffSay(`지금 창은 이렇습니다. ${what} ${rec ? `제 생각엔 「${rec.label}」가 좋겠습니다. 그렇게 하시려면 「그래」라고 하십시오.` : ''}${o.length > 1 ? ' 다른 것은 번호나 이름으로 말씀하십시오.' : ''}`); return; }
  const me = S.player, mine = fCities(me), myA = fArmies(me);
  const tot = mine.reduce((a, c) => a + c.troops, 0) + myA.reduce((a, x) => a + x.troops, 0);
  const th = findThreat(), cut = myA.find(a => a.cut), idle = myA.filter(a => a.dest == null || a.dest === a.q); let w = weakestTarget();
  const foes = S.armies.filter(a => a.f !== me && atWar(a.f, me)); const foeN = foes.reduce((a, x) => a + x.troops, 0);
  const lines = []; // [상황, 할 일, 실행]
  let sit = `우리는 성 ${mine.length}곳, 병력 ${fmt(tot)}입니다.`;
  if (th) sit += ` 가장 급한 것은 ${F(th.army.f).n}군 ${fmt(th.army.troops)}이 우리 ${cname(th.city)}에서 ${th.d}칸 거리까지 왔다는 것입니다. ${cname(th.city)} 수비는 ${fmt(th.city.troops)}입니다.`;
  else if (foes.length) sit += ` 싸우는 적의 부대는 모두 ${fmt(foeN)}인데, 지금 우리 성 가까이 온 적은 없습니다.`;
  else sit += ' 지금 싸우는 적의 부대는 보이지 않습니다.';
  if (th) lines.push({ t: `${eul(cname(th.city))} 지킬 부대를 짜 드릴까요?`, say: `${eul(cname(th.city))} 지킬 부대를 짜 드릴까요?`, hex: th.army.q, mark: `${F(th.army.f).n}군 ${fmt(th.army.troops)}`, f: () => staffPlan({ kind: 'def', army: th.army, city: th.city }) });
  if (cut) lines.push({ t: `${cut.label || '우리 부대'} 보급선이 끊겼습니다. 가까운 우리 성으로 물릴까요?`, say: `${cut.label || '우리 부대'}의 보급선이 끊겼으니 가까운 우리 성으로 물리십시오.`, hex: cut.q, mark: '보급 끊김', f: () => { const c = mine.slice().sort((x, y) => hdist(cut.q, CITY_HEX[x.id]) - hdist(cut.q, CITY_HEX[y.id]))[0]; if (c) { setDest(cut, CITY_HEX[c.id]); staffSay(`명 받았습니다. ${ro(cname(c))} 물립니다.`); draw(); } } });
  { const loose = myA.filter(a => (a.dest == null || a.dest === a.q) && !(cityAt(a.q)?.owner === me) && !(th && hdist(a.q, CITY_HEX[th.city.id]) <= 2)); // 쉬는 부대가 들판에 흩어져 있으면 (밤 시험 1228o: 판이 길어지면 여기저기 서 있음)
    if (loose.length >= 2) lines.push({ t: `들판에 쉬는 우리 부대 ${loose.length}개를 가까운 성으로 들일까요?`, say: `들판에 쉬는 우리 부대가 ${loose.length}개 있습니다. 가까운 우리 성으로 들이시지요.`, hex: loose[0].q, mark: '쉬는 부대', f: () => { let n = 0; for (const a of loose) { const c = mine.slice().sort((x, y) => hdist(a.q, CITY_HEX[x.id]) - hdist(a.q, CITY_HEX[y.id]))[0]; if (c) { setDest(a, CITY_HEX[c.id]); n++; } } staffSay(`명 받았습니다. ${n}개 부대를 성으로 들입니다.`); draw(); } }); }
  let advW = false;
  if (w && (!th || th.d > 2)) { // 이길 만한 성이 있으면 진격을 먼저 권한다 (1228q, 총사령관 「땅을 넓혀 가는 과정이 가장 재밌다」)
    // 함락 승산이 가장 높은 성을 고르되, 10%p 안쪽이면 신라 성을 앞세운다 (1228r: 한반도 통일이 먼저)
    const mine = fCities(S.player); let best = null;
    for (const c of S.cities) {
      if (!c.owner || c.owner === S.player || !atWar(c.owner, S.player)) continue;
      let d = 99; for (const m of mine) d = Math.min(d, hdist(CITY_HEX[m.id], CITY_HEX[c.id])); if (d > 12) continue;
      const def = c.troops * (1.3 + c.def / 700) * myQ(c.owner), pl = makePlan(CITY_HEX[c.id], def); if (!pl) continue;
      const pc = siegeChance(pl, c, pl.all), sc = pc + (c.owner === 'silla' ? 10 : 0);
      if (!best || sc > best.sc) best = { city: c, def, pc, sc };
    }
    if (best) w = { city: best.city, def: best.def };
    const pc = best ? best.pc : 0;
    if (pc >= 50) advW = true, lines.unshift({ t: `${eun(cname(w.city))} 수비 ${fmt(w.city.troops)}, 함락 승산 ${pc}%입니다. 진격할까요?`, say: `${eun(cname(w.city))} 함락 승산 ${pc}%입니다. 진격하시지요.`, hex: CITY_HEX[w.city.id], mark: `${w.city.name} 함락 승산 ${pc}%`, f: () => { S.advT = S.advT || {}; if (S.advT[w.city.id] == null) S.advN = (S.advN || 0) + 1; S.advT[w.city.id] = S.turn; staffPlan({ kind: 'atk', city: w.city, def: w.def }); } });
  }
  if (w && !advW) lines.push({ t: `가장 약한 적성 ${cname(w.city)}(수비 ${fmt(w.city.troops)}), 그곳을 칠 부대를 짜 드릴까요?`, say: `가장 약한 적성은 ${cname(w.city)}, 수비 ${fmt(w.city.troops)}입니다. 칠 부대를 짜 드릴까요?`, hex: CITY_HEX[w.city.id], mark: `${w.city.name} 수비 ${fmt(w.city.troops)}`, f: () => staffPlan({ kind: 'atk', city: w.city, def: w.def }) });
  lines.push({ t: '다음 달로 넘기기', say: '할 일이 없으시면 다음 달로 넘기시면 됩니다.', f: () => endTurn() });
  const top = lines.slice(0, 3); const first = top[0];
  if (first.hex != null) focusHex(first.hex, first.mark || '');
  const how = '';
  staffCard('지금 상황', `<p>${esc(sit)}</p><p><b>하셔야 할 일</b></p><ol>${top.map(x => `<li>${esc(x.t)}</li>`).join('')}</ol><p class="sc">${esc(how)} 성·장수 이름, 「공격」, 「보고」, 「다음 달」로도 명령하실 수 있습니다.${idle.length ? ` 지금 쉬고 있는 우리 부대 ${idle.length}개.` : ''}</p>`,
    `${sit} ${first.say}`, top.map((x, i) => ({ t: (i + 1) + '. ' + x.t.replace(/[?？]$/, ''), kw: i === 0 ? 'ok' : undefined, f: x.f })).concat([{ t: '아니, 됐다', kw: 'no' }]));
  showEvents();
}
/* ───── 듣기 ───── */
/* 1229u 안드로이드: 크롬 말 알아듣기는 마이크를 혼자 써야 함 → 마이크 잡아 두기(VAD)·트랙 넘기기를 하지 않는다.
   앱 안 창(웹뷰, Claude·카톡 앱 등)은 말 알아듣기가 없거나 먹통 → 크롬으로 열기 안내 */
const IS_AND = /Android/i.test(navigator.userAgent), IS_WV = IS_AND && /; wv\)|KAKAOTALK|NAVER|Instagram|FBAN|FB_IAB|Line\//i.test(navigator.userAgent);
function chromeURL() { const u = location.href.replace(/^https?:\/\//, ''); return 'intent://' + u + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(location.href) + ';end'; }
function wvBanner() { if (!IS_WV || document.getElementById('wvBan')) return; const d = document.createElement('div'); d.id = 'wvBan';
  d.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:99999;background:#7a5a10;color:#fff;font:15px sans-serif;padding:10px 12px;display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap';
  const t = document.createElement('span'); t.textContent = '앱 안 창에서는 말 알아듣기가 안 됩니다.'; const a = document.createElement('a'); a.href = /KAKAOTALK/i.test(navigator.userAgent) ? 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href) : chromeURL(); a.textContent = '크롬으로 열기 ▶'; a.style.cssText = 'background:#fff;color:#7a5a10;padding:6px 12px;border-radius:8px;font-weight:bold;text-decoration:none';
  const x = document.createElement('button'); x.textContent = '✕'; x.style.cssText = 'background:none;border:0;color:#fff;font-size:18px'; x.addEventListener('click', () => d.remove());
  d.append(t, a, x); document.body.appendChild(d); }
if (IS_WV) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wvBanner); else setTimeout(wvBanner, 0); }
/* 1229u 말 듣기 점검 줄: 안드로이드는 마이크를 켜면 화면 아래에 무엇이 막혔는지 보인다 */
const MD = { st: '', aud: 0, sp: 0, res: 0, err: '', perm: '?' };
const SMALL = () => matchMedia('(max-width:600px),(max-height:500px)').matches;
function diagFold(d, bad) { if (!SMALL()) return; d.style.display = ''; clearTimeout(d._t); if (!bad) d._t = setTimeout(() => { d.style.display = 'none'; }, 8000); } /* 1229w 핸드폰: 점검 줄은 잠깐 보이고 접힘(오류면 남음) */
function mdShow() { if (!(IS_AND || /diag=1/.test(location.search))) return; if (!DIAG_ON && !MD.err) return; let d = document.getElementById('micDiag');
  if (!d) { d = document.createElement('div'); d.id = 'micDiag'; d.style.cssText = 'position:fixed;left:6px;bottom:64px;z-index:9999;background:rgba(0,0,0,.72);color:#ffe9a8;font:12px sans-serif;padding:4px 8px;border-radius:6px;max-width:94vw;pointer-events:none'; document.body.appendChild(d); }
  const y = v => v ? '✓' : '✗';
  d.textContent = `말 듣기 점검 · ${IS_WV ? '앱 안 창 ✗' : '크롬'} · 인식 기능 ${y(hasWebSpeech())} · 마이크 권한 ${MD.perm} · 듣기 시작 ${y(MD.st)} · 소리 들어옴 ${y(MD.aud)} · 말소리 ${y(MD.sp)} · 알아들음 ${MD.res}회${MD.err ? ' · 오류 ' + MD.err : ''}`; diagFold(d, !!MD.err); }
function mdPerm() { try { navigator.permissions?.query({ name: 'microphone' }).then(r => { MD.perm = { granted: '허용', denied: '막힘 ✗', prompt: '묻는 중' }[r.state] || r.state; mdShow(); }).catch(() => {}); } catch (e) {} }
function hasWebSpeech() { return !!(window.SpeechRecognition || window.webkitSpeechRecognition); }
function micUI() {
  setTimeout(padPanel, 0);
  const b = $('mic'), bar = $('listenBar'); if (!b) return;
  const ok = STAFF.dict || hasWebSpeech();
  const on = !!(STAFF.listening || STAFF.keep);
  b.classList.toggle('on', on); b.classList.toggle('talk', false);
  b.textContent = STAFF.keep && STAFF.speaking ? '● 듣는 중 (참모 말하는 중)' : on ? '● 듣는 중' : '🎙 마이크';
  b.style.opacity = ok ? 1 : .55;
  if (bar) { bar.classList.toggle('on', !!on); }
  for (const m of document.querySelectorAll('.micIn')) { m.classList.toggle('on', on); m.textContent = on ? '● 듣는 중… 말씀하십시오' : '🎙 말로 답하기'; }
}
function listenShow(t, fin) { t = String(t || ''); if (t.length > 46) t = '…' + t.slice(-45); /* 긴 말씀은 끝부분만 (녹화 1227: 글자가 「듣는 중」을 덮음) */ const e = $('listenTxt'); if (e) e.textContent = fin ? `「${t}」` : t; const h = $('micTxt'); if (h) h.textContent = fin ? `「${t}」` : t; }
function micWhy(msg) { MD.err = MD.err || msg.slice(0, 30); mdShow(); micHold(false); STAFF.listening = false; STAFF.keep = false; micUI(); const h = $('micTxt'); if (h) h.textContent = msg;
  if (STAFF.auto) { STAFF.auto = false; toast('마이크 없이 단추로 하십니다 (🎙 마이크를 누르면 말로)'); return; } toast(msg); }
// 시작하자마자 말하기(기본): 첫 화면 단추를 누르는 그 순간 마이크·참모 목소리를 함께 켠다. 직접 끈 분은 기억해 다시 켜지 않음
function micAutoOK() { try { return localStorage.getItem('donghae_micauto') !== '0'; } catch (e) { return true; } }
document.addEventListener('click', e => { if (!e.target.closest || !e.target.closest('#title button') || e.target.closest('#bMy')) return; if (micAutoOK() && !STAFF.keep && !STAFF.listening && (hasWebSpeech() || STAFF.dict)) { V.voice = true; micClick(true); } }, true);
// 이미 마이크가 허락된 브라우저면 첫 화면부터 듣는다 (「시작」이라고 말해도 들어감)
setTimeout(async () => { try { if (!micAutoOK() || STAFF.keep || !hasWebSpeech() || !$('title').classList.contains('on')) return; const st = await navigator.permissions?.query({ name: 'microphone' }); if (st && st.state === 'granted') { STAFF.granted = true; V.voice = true; micClick(true); } } catch (e) {} }, 900);
// 블루투스 헤드셋 모드: 윈도우는 블루투스 마이크가 켜져 있으면 헤드셋을 「통화 모드」로 바꿔 게임 소리(스테레오)가 안 나온다.
// 그래서 이 모드에서는 참모가 말할 때 마이크를 잠깐 내려놓고, 말이 끝나면 다시 듣는다 (말 끊고 명령은 쉼).
function btPref() { try { return localStorage.getItem('donghae_bt2') === '1' ? '1' : '0'; } catch (e) { return '0'; } }
// 기본은 동시 대화(총사령관 하명). 번갈아 말하기는 메뉴에서 직접 켤 때만
function btOn() { if (IS_IOS) { try { return localStorage.getItem('donghae_bt2') !== '0'; } catch (e) { return true; } } return btPref() === '1'; } /* 1229v 애플은 번갈아 말하기(듣는 동안 말소리 막힘) */
async function btDetect() { try { const ds = await navigator.mediaDevices.enumerateDevices(); const ins = ds.filter(d => d.kind === 'audioinput'); const def = ins.find(d => d.deviceId === 'default') || ins[0];
  const was = !!STAFF.btSeen; STAFF.btSeen = !!def && /hands-?free|headset|bluetooth|buds|airpods|핸즈프리|헤드셋|블루투스/i.test(def.label || '');
  if (STAFF.btSeen && !was) { const hf = ds.find(d => d.kind === 'audiooutput' && /hands-?free|핸즈프리/i.test(d.label)); STAFF.hfOut = hf?.deviceId; for (const c of [AC, V.ac, STAFF.vac]) try { if (c && hf && c.setSinkId) c.setSinkId(hf.deviceId); } catch (e) {} }
  if (STAFF.btSeen && !was && !btOn()) toast('블루투스 헤드셋: 참모 소리가 안 들리면 윈도우 오른쪽 아래 🔊 → 출력을 「헤드셋(Hands-Free)」이나 PC 스피커로 바꾸십시오', 9000); } catch (e) {} }
// 목소리 감지(통화하듯): 크롬은 참모 목소리가 나오는 동안 말 알아듣기가 먹통이 되는 일이 있어,
// 마이크 소리 크기를 직접 재다가 사람 목소리가 들리면 참모가 바로 말을 멈추고 듣기를 새로 시작한다.
function vadStart(st) { try {
  const ac = STAFF.vac || (STAFF.vac = new (window.AudioContext || window.webkitAudioContext)()); if (ac.state !== 'running') ac.resume();
  const src = ac.createMediaStreamSource(st), an = ac.createAnalyser(); an.fftSize = 2048; src.connect(an); STAFF.vsrc = src; STAFF.vp = vpGet();
  const buf = new Float32Array(an.fftSize); let base = 0, on = 0, last = 0, k = 0, floor = .005, vpOn = 0;
  clearInterval(STAFF.vadT); STAFF.vadT = setInterval(() => {
    an.getFloatTimeDomainData(buf); let e = 0; for (let i = 0; i < buf.length; i++) e += buf[i] * buf[i]; e = Math.sqrt(e / buf.length);
    STAFF.vlev = e;
    if (!STAFF.speaking) { base = base ? base * .95 + e * .05 : e; floor = Math.max(.002, base); on = 0; k = 0; return; }
    const since = Date.now() - (STAFF.sayStart || 0);
    const hs = localStorage.getItem('donghae_headset') === '1';
    { const vp = STAFF.vp; if (vp && vp.f0) { const f = pitchOf(buf, ac.sampleRate); // 1230zg 플레이어 목소리 높이로 갈라 듣기 (참모 목소리 높이는 말 첫머리에 잼)
      if (since < 900) { if (f) STAFF.stF0 = STAFF.stF0 ? STAFF.stF0 * .8 + f * .2 : f; }
      else if (f) { const du = Math.abs(f - vp.f0) / vp.f0, ds = STAFF.stF0 ? Math.abs(f - STAFF.stF0) / STAFF.stF0 : 1;
        if (du < .18 && ds > .22) { STAFF.userAt = Date.now(); vpOn++; } else vpOn = Math.max(0, vpOn - 1);
        if (vpOn >= 5 && Date.now() - last > 1500) { last = Date.now(); vpOn = 0; STAFF.vpHit = (STAFF.vpHit || 0) + 1; hush('플레이어 목소리'); listenShow('듣고 있습니다…', false); if (STAFF.keep && !btOn()) { try { STAFF.rec?.abort(); } catch (e) {} } return; } } } }
    if (ST.src) { // 새 목소리: 우리가 트는 소리 크기를 알므로, 스피커에서 새는 몫을 빼고 사람 목소리만 본다
      const o = ST.lev + (window.HDSound && AMB.key ? HDSound.level() : 0); if (since < 900) { if (o > .005) k = Math.max(k * .9, e / o); return; }
      const loud = e > Math.max(.03, floor * 3, k * o * 2.5 + floor * 2); on = loud ? on + 1 : Math.max(0, on - 1);
      if (on >= 4 && Date.now() - last > 1500) { last = Date.now(); on = 0; STAFF.vadHit = (STAFF.vadHit || 0) + 1; hush('마이크에 목소리'); listenShow('듣고 있습니다…', false); if (STAFF.keep && !btOn()) { try { STAFF.rec?.abort(); } catch (e) {} } }
      return; }
    if (!hs) return; // 브라우저 목소리 + 스피커: 마이크 크기만으로는 참모 목소리와 구별이 안 돼 끊지 않음(말로 하는 명령으로만 끊음)
    if (since < 900) { base = Math.max(base * .8 + e * .2, base); return; } // 참모 소리가 마이크로 새는 양을 먼저 잰다(스피커일 때). 말이 실제로 시작된 때부터
    const loud = e > Math.max(.03, base * 3);
    if (!loud) base = base * .97 + Math.max(base, e) * .03; // 참모 목소리 크기를 계속 따라감
    on = loud ? on + 1 : Math.max(0, on - 1);
    if (on >= 3 && Date.now() - last > 1500) { last = Date.now(); on = 0; STAFF.vadHit = (STAFF.vadHit || 0) + 1; hush('마이크 소리 크기(헤드셋)'); listenShow('듣고 있습니다…', false); if (STAFF.keep && !btOn()) { try { STAFF.rec?.abort(); } catch (e) {} } }
  }, 60);
} catch (e) {} }
/* 1230zg 총재 「시작할 때 플레이어 목소리를 테스트하고, 참모 목소리는 뻔히 아니 플레이어 목소리만 마이크에서 읽어내라」
   녹음은 남기지 않고 목소리 높이(헤르츠)·크기 숫자만 이 기기(localStorage donghae_vprof)에 둔다. 「목소리 지워」로 지움. */
function vpGet() { try { return JSON.parse(localStorage.getItem('donghae_vprof') || 'null'); } catch (e) { return null; } }
function pitchOf(buf, sr) { let e = 0; for (let i = 0; i < buf.length; i += 2) e += buf[i] * buf[i]; if (Math.sqrt(e * 2 / buf.length) < .01) return 0;
  const lo = Math.floor(sr / 400), hi = Math.min(buf.length >> 1, Math.floor(sr / 70)); let best = 0, bl = 0;
  for (let l = lo; l <= hi; l += 2) { let s = 0; for (let i = 0; i + l < buf.length; i += 4) s += buf[i] * buf[i + l]; if (s > best) { best = s; bl = l; } }
  return bl && best * 2 / e > .3 ? Math.round(sr / bl) : 0; }
async function vpCheck() {
  if (IS_AND) { staffSay('장군님, 안드로이드 폰은 말 듣기와 목소리 점검이 마이크를 같이 쓰지 못해 점검을 건너뜁니다.'); return; }
  if (!navigator.mediaDevices?.getUserMedia) { toast('이 기기는 목소리 점검을 못 합니다'); return; }
  let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch (e) { toast('마이크가 막혀 목소리 점검을 못 했습니다'); return; }
  const ac = new (window.AudioContext || window.webkitAudioContext)(); try { await ac.resume(); } catch (e) {}
  const an = ac.createAnalyser(); an.fftSize = 2048; ac.createMediaStreamSource(st).connect(an); const buf = new Float32Array(2048), fs = [], es = [];
  STAFF.vpChk = 1; toast('🎙 목소리 점검 — 「이순신검도, 충성! 사비 성 형편 보고해」 하고 보통 목소리로 말씀해 주십시오 (8초)', 8000);
  const t0 = Date.now(); await new Promise(res => { const iv = setInterval(() => { an.getFloatTimeDomainData(buf); const f = pitchOf(buf, ac.sampleRate);
    if (f) { fs.push(f); let e = 0; for (let i = 0; i < buf.length; i++) e += buf[i] * buf[i]; es.push(Math.sqrt(e / buf.length)); }
    if (Date.now() - t0 > 8000 || fs.length > 60) { clearInterval(iv); res(); } }, 80); });
  st.getTracks().forEach(t => t.stop()); try { ac.close(); } catch (e) {} STAFF.vpChk = 0;
  if (fs.length < 8) { staffSay('장군님, 목소리가 잘 들리지 않았습니다. 나중에 「목소리 점검」이라고 하시면 다시 하겠습니다.'); return; }
  fs.sort((a, b) => a - b); es.sort((a, b) => a - b); const p = { f0: fs[fs.length >> 1], e: +es[es.length >> 1].toFixed(4), n: fs.length, t: Date.now() };
  try { localStorage.setItem('donghae_vprof', JSON.stringify(p)); } catch (e) {} STAFF.vp = p;
  staffSay(`장군님 목소리를 익혔습니다. 높이 약 ${p.f0}헤르츠입니다. 이제 참모 목소리와 갈라 듣겠습니다. 녹음은 남기지 않고 이 기기에 숫자만 둡니다.`); }
function vpForget() { try { localStorage.removeItem('donghae_vprof'); } catch (e) {} STAFF.vp = null; return '장군님 목소리 숫자를 지웠습니다. 「목소리 점검」이라고 하시면 다시 익힙니다.'; }
function vpOffer() { // 판을 시작하고 마이크가 켜져 있으면 한 번 여쭘 (건너뛰면 이번에는 다시 안 물음, 「묻지 마」면 다음에도 안 물음)
  if (vpGet() || IS_AND || V.vpAsked || localStorage.getItem('donghae_vpask') === '0' || !navigator.mediaDevices?.getUserMedia) return; V.vpAsked = 1;
  staffCard('🎙 목소리 점검 (10초)', '<p>장군님 목소리를 10초만 들으면, 참모 목소리가 마이크로 새어 들어와도 장군님 말씀만 골라 듣습니다.</p><p class="sc">녹음은 남기지 않고 목소리 높이 숫자만 이 기기에 둡니다 · 「목소리 지워」로 지움</p>',
    '장군님, 목소리 점검을 십 초만 할까요? 참모 목소리와 갈라 듣는 데 씁니다.', [{ t: '점검 시작', kw: 'ok', f: () => setTimeout(vpCheck, 300) }, { t: '건너뛰기', kw: 'no' }, { t: '다시 묻지 마', f: () => { try { localStorage.setItem('donghae_vpask', '0'); } catch (e) {} } }]); showEventsSoon(); }
function vadStop() { clearInterval(STAFF.vadT); try { STAFF.vsrc?.disconnect(); } catch (e) {} STAFF.vsrc = null; }
function holdOK() { try { const v = localStorage.getItem('donghae_hold'); return IS_AND ? v === '1' : v !== '0'; } catch (e) { return !IS_AND; } }
function micHold(on) { if (on && (btOn() || !holdOK())) return; // 마이크를 켜 둔 동안 한 줄기로 잡아 둔다: 블루투스 헤드셋이 매번 모드를 바꾸며 소리가 끊기는 것을 막음
  if (on && !STAFF.hold && navigator.mediaDevices?.getUserMedia) navigator.mediaDevices.getUserMedia({ audio: Object.assign({ echoCancellation: true, noiseSuppression: true }, (() => { try { const d = localStorage.getItem('donghae_mic_dev'); return d ? { deviceId: { exact: d } } : {}; } catch (e) { return {}; } })()) }).then(st => { if (STAFF.keep && !STAFF.hold) { STAFF.hold = st; vadStart(st); } else st.getTracks().forEach(t => t.stop()); }).catch(() => {});
  if (!on && STAFF.hold) { STAFF.hold.getTracks().forEach(t => t.stop()); STAFF.hold = null; vadStop(); }
}
function micStop() { micHold(false); clearTimeout(STAFF.reT); STAFF.keep = false; try { STAFF.rec?.abort(); } catch (e) {} try { STAFF.dict?.stop().catch(() => {}); } catch (e) {} STAFF.listening = false; micUI(); }
// 누른 그 순간: 마이크 허락부터 받고(눌림 없이 오는 요청은 브라우저가 막는다), 그다음 듣기
function micClick(auto) {
  if (STAFF.listening || STAFF.keep) { if (auto) return; micStop(); try { localStorage.setItem('donghae_micauto', '0'); } catch (e) {} toast('마이크를 껐습니다 (다음부터 저절로 켜지 않습니다)'); return; }
  if (!auto) try { localStorage.setItem('donghae_micauto', '1'); } catch (e) {}
  STAFF.auto = !!auto; STAFF.keep = true; btDetect().then(() => micHold(true)); micUI();
  try { speechSynthesis.cancel(); STAFF.tts?.stop(); } catch (e) {}
  if (STAFF.dict) { setTimeout(voiceKick, 300); STAFF.dict.start().catch(e => micWhy(e?.code === 'not_granted' ? '마이크가 허락되지 않았습니다. 단추로 명령하십시오' : '말 듣기를 시작하지 못했습니다')); return; }
  if (!hasWebSpeech() || IS_WV) { wvBanner(); micWhy('이 화면(앱 안 창)에서는 말 듣기가 안 됩니다. 위 「크롬으로 열기」를 누르시거나 단추로 명령하십시오'); return; }
  if (STAFF.granted || !navigator.mediaDevices?.getUserMedia) { micListen(); setTimeout(voiceKick, 200); return; }
  navigator.mediaDevices.getUserMedia({ audio: true }).then(s => { s.getTracks().forEach(t => t.stop()); STAFF.granted = true; setTimeout(() => micListen(), IS_AND ? 450 : 0); setTimeout(voiceKick, IS_AND ? 650 : 200); }).catch(e => {
    const n = e && e.name;
    micWhy(n === 'NotAllowedError' ? '마이크가 막혀 있습니다. 주소창 왼쪽 표시 → 권한 → 마이크 허용을 눌러 주십시오'
      : n === 'NotReadableError' ? '다른 앱(통화·녹음 등)이 마이크를 쓰고 있습니다. 통화를 끊고 다시 누르십시오'
      : n === 'NotFoundError' ? '마이크를 찾지 못했습니다' : '마이크를 켜지 못했습니다 (' + (n || '알 수 없음') + ')');
  });
}
function micListen(auto) {
  if (!hasWebSpeech() || STAFF.listening || (STAFF.speaking && !STAFF.btWin && (!STAFF.keep || btOn()))) return;
  try {
    const R = new (window.SpeechRecognition || window.webkitSpeechRecognition)(); STAFF.rec = R;
    R.onstart = () => { MD.st = 1; mdPerm(); mdShow(); }; R.onaudiostart = () => { MD.aud = 1; mdShow(); }; R.onspeechstart = () => { MD.sp = 1; mdShow(); if (STAFF.btWin) STAFF.btHeard = STAFF.btHeard || 1; };
    R.lang = 'ko-KR'; R.interimResults = true; R.maxAlternatives = 3; R.continuous = !!STAFF.keep; let got = false;
    R.onresult = e => { MD.res++; MD.err = ''; mdShow(); if (STAFF.btWin) STAFF.btHeard = [...e.results].some(r => r.isFinal) ? 2 : 1; for (let i = e.resultIndex; i < e.results.length; i++) { const r = e.results[i], t = r[0].transcript; listenShow(t, r.isFinal);
      const key = R.sid + ':' + i;
      if (r.isFinal) { got = true; if (STAFF.doneKey === key) continue; const alts = [...r].map(x => x.transcript); heardFinal(alts[0], alts); continue; }
      // 통화하듯: 말소리가 들어오는 순간 참모가 말을 멈추고, 짧은 명령은 끝말을 기다리지 않고 바로 실행
      const tr2 = residual(t);
      if (STAFF.speaking && localStorage.getItem('donghae_headset') === '1' && nrm(tr2).length >= 2 && !isEcho(tr2)) hush('헤드셋 중간 말'); // 귀에 거는 헤드셋으로 들을 때만 (스피커면 참모 소리가 새어 들어 스스로 멈춤) // 헤드셋이면 말소리만으로 멈춤 (스피커는 참모 소리가 새어 들어 명령일 때만)
      const qc = quickCmd(t) ? t : quickCmd(tr2) ? tr2 : (() => { const w = String(tr2).trim().split(/\s+/); return quickCmd(w[w.length - 1]) ? w[w.length - 1] : null; })();
      if (STAFF.doneKey !== key && qc && !isEcho(qc)) { STAFF.doneKey = key; heardFinal(qc, [qc]); }
    } };
    const t0 = Date.now(); R.sid = (STAFF.sid = (STAFF.sid || 0) + 1);
    R.onend = () => { STAFF.listening = false; if (STAFF.rec === R) STAFF.rec = null; micUI();
      if (STAFF.keep) { // 금방 끊기면(장치 바뀜 등) 점점 늦게 다시 켬 → 헤드셋이 통화·음악 모드를 왔다 갔다 하지 않게
        STAFF.fails = Date.now() - t0 < 2500 ? Math.min(6, (STAFF.fails || 0) + 1) : 0;
        clearTimeout(STAFF.reT); STAFF.reT = setTimeout(() => micListen(), [150, 300, 500, 800, 1200, 1500, 1500][STAFF.fails]); return; } if (!got && auto && $('modal').classList.contains('on')) { const h = $('micTxt'); if (h) h.textContent = '말씀이 들리지 않았습니다. 마이크를 눌러 주십시오'; } };
    R.onerror = e => { MD.err = e.error; mdShow();
      const m = { 'not-allowed': '마이크가 막혀 있습니다. 주소창 왼쪽 표시 → 권한 → 마이크 허용', 'audio-capture': '다른 앱(통화 등)이 마이크를 쓰고 있습니다', 'no-speech': '말씀이 들리지 않았습니다. 다시 누르십시오', 'network': '음성 인식 서버에 닿지 않습니다. 인터넷을 확인하십시오', 'service-not-allowed': '이 브라우저는 음성 인식을 막았습니다. 크롬에서 여십시오' }[e.error];
      if (e.error === 'aborted' || (STAFF.keep && e.error === 'no-speech')) return;
      // 켜 둔 마이크가 장치 바뀜·잠깐 끊김으로 실패하면 끄지 않고 조금 뒤 다시 듣는다
      if (STAFF.keep && (e.error === 'audio-capture' || e.error === 'network')) { toast('소리 장치가 바뀌는 중입니다. 잠시 뒤 다시 듣습니다'); STAFF.fails = Math.max(STAFF.fails || 0, 3); return; }
      micWhy(m || '말 듣기 오류: ' + e.error);
    };
    const tr = STAFF.hold?.getAudioTracks?.()[0]; let fed = false;
    if (tr && tr.readyState === 'live' && !STAFF.noTrack && !IS_AND) { try { R.start(tr); fed = true; } catch (e) { STAFF.noTrack = true; } }
    if (!fed) R.start(); STAFF.fedTrack = fed; STAFF.listening = true; micUI();
  } catch (e) { micWhy('말 듣기를 시작하지 못했습니다'); }
}
// 참모가 묻고 말을 마치면 저절로 듣는다 (한 번 허락받은 뒤부터)
function autoListen() { if (STAFF.granted && !STAFF.keep && !STAFF.dict && V.voice) setTimeout(() => { if ($('modal').classList.contains('on')) micListen(true); }, 250); }
// 들은 말 → 열려 있는 참모 질문의 선택지, 아니면 평소 명령 (띄어쓰기·말끝 무시)
const KW = {
  reinf: /증원|투입|들여보내|지원군/,
  cav: /기병|말탄|기마/,
  more: /더보내|더많이|병력.*더|늘려|더붙여/,
  no: /그만|취소|하지마|아니|됐다|놔둬|무시|버텨|버티|물러|후퇴|돌아와|싫어|안해|안할래|노노|빼자|말자/,
  ask: /몇명|몇이나|얼마나|어떻게|대책|막아|방어|보내면|좋겠/,
  atk: /공격|칠까|쳐라|어디를|목표/,
  ok: /그렇게|좋아|조아|좋습|좋네|굿|그래그래|콜콜|가즈아|렛츠고|그럼|됐어그렇게|그걸로|그거로|오키도키|좋다|좋지|실시|출동|승인|허가|그래|오케이|오케|오키|오캐|오께|ok|OK|Ok|okay|가자|알았|알겠|그대로|끝까지|^응|^어$|^네|^예|콜|고고|하자|해봐|해라|진행시켜|맞아|맞습|맞다|맞네|그거|당연|물론|ㅇㅋ|접수|가둬|가두어|옥에|^이렇게|^그렇게|^알겠|^알″|^그″/i,
  rep: /보고|상황|현황/,
  next: /다음달|다음으로|^다음$|진행|넘겨|한달|넘어가|스킵|패스|됐고|빨리|계속/,
  auto: /알아서|알아 서|아라서|아랏어|알어서|네가알아서|니가알아서|맡길게|맡긴다|맡기겠|네가해|너가해|니가해|대충|적당히|센스있게|잘해봐|니맘대로|네맘대로/,
  council: /회의|할일|뭐할까|무엇을할|뭘할까|건의해/,
};
const KW_ORDER = ['auto', 'next', 'reinf', 'cav', 'more', 'no', 'ask', 'atk', 'ok'];
function staffHear(text, alts) {
  const list = (alts && alts.length ? alts : [text]).map(x => fixHeard(String(x || '').replace(/\s+/g, ''))).filter(Boolean); if (!list.length) return;
  const t = list.join('|'), heard = String((alts && alts[0]) || text || '').trim();
  if ($('modal').classList.contains('on')) {
    const btns = [...$('mbox').querySelectorAll('[data-m]')];
    for (const k of KW_ORDER) { if (!KW[k].test(t)) continue; const b = btns.find(x => x.dataset.kw === k); if (b) { b.click(); return; } }
    if (KW.auto.test(t)) { const b = btns.find(x => x.dataset.kw === 'ok') || $('mbox').querySelector('.main[data-m]') || btns[0]; if (b) { b.click(); return; } } /* 1229x 총재 「알아서 해」 = 권하는 선택 */
    const opts = voiceOpts($('mbox'), '[data-m]'), hit = pickByVoice(t, opts);
    if (hit && hit !== 'amb') { hit.b.click(); return; }
    if (KW.next.test(t) && (/^참모/.test($('mbox').querySelector('h2')?.textContent || '') || $('mbox').querySelector('.bt'))) { EV.length = 0; STAFF.council = null; modalRes && modalRes('x'); setTimeout(() => endTurn(), 500); return; }
    if (hit !== 'amb' && (KW.ok.test(t) || /계속|확인|다음/.test(t))) { const b = $('mbox').querySelector('.main[data-m]') || btns[0]; if (b) { b.click(); return; } }
    askAgain(heard, opts, hit === 'amb'); return;
  }
  if ($('title').classList.contains('on')) {
    if (/이어서|이어하|이어서하|계속하|하던판/.test(t) && $('bCont')) { $('bCont').click(); return; } /* 1230zc */
    if (/처음부터|새로시작|새판|처음으로/.test(t) && $('bFresh')) { $('bFresh').click(); return; }
    if (/훈련소|튜토리얼|연습|배우/.test(t) && $('bTut')) { location.href = 'tutorial.html'; return; }
    const opts = titleOpts(), hit = pickByVoice(t, opts);
    if (hit && hit !== 'amb') { hit.b.click(); return; }
    askAgain(heard, opts, hit === 'amb'); return;
  }
  if (!S) return;
  if (V.busy) { toast('달이 넘어가는 중입니다. 잠시 뒤 말씀하십시오'); return; }
  if (KW.next.test(t) && !/(승산|설명|알려|뭐야|뭔지|어때|몇)/.test(t)) { staffSay('명 받았습니다. 다음 달로 넘어갑니다.'); endTurn(); return; }
  if (KW.council.test(t) || KW.auto.test(t)) { staffCouncil(KW.auto.test(t)); return; }
  // 부대 이름(장수)으로 부대 고르기
  const ar = fArmies(S.player).find(a => a.offs.some(id => t.includes(offById(id)?.name)) || (a.label && t.includes(a.label.replace(/\s+/g, ''))));
  // 성 이름: 부대를 고른 상태면 그리로 보내고, 아니면 그 성을 연다
  const city = S.cities.filter(c => V.vis?.[CITY_HEX[c.id]] || c.owner === S.player || true).sort((x, y) => y.name.length - x.name.length).find(c => t.includes(c.name.replace(/\s+/g, '')));
  const selA = V.sel?.army && S.armies.find(a => a.id === V.sel.army && a.f === S.player);
  if (city && (ar || selA) && !(ar && !selA && city.owner === S.player && !/로|으로|가라|보내|진군|공격|쳐/.test(t))) {
    const a = ar || selA; V.sel = { army: a.id, hex: a.q }; V.lastArmy = a.id; setDest(a, CITY_HEX[city.id]);
    const war = city.owner && city.owner !== S.player && atWar(S.player, city.owner);
    staffSay(`명 받았습니다. ${a.label || '우리 부대'}${war ? `, ${cname(city)}을 치러 갑니다` : `, ${ro(cname(city))} 갑니다`}. 충성.`); return;
  }
  if (ar) { V.sel = { army: ar.id, hex: ar.q }; V.lastArmy = ar.id; focusHex(ar.q, ar.label || ''); showPanel(); staffSay(`${ar.label || '우리 부대'}입니다. 병력 ${fmt(ar.troops)}, 사기 ${ar.morale}. 어디로 보낼까요? 성 이름을 말씀하십시오.` + optsSay(voiceOpts($('panel'), '[data-a]'))); return; }
  if (city && city.owner && city.owner !== S.player && atWar(S.player, city.owner) && /(진군|진격|증원|보내|쳐|공격|치러|가라|로가|으로가|출진|출격)/.test(t)) { /* 「한산주로 증원군 보내」「한산주로 진군」: 가장 가까운 큰 우리 성에서 바로 출진 (1227 녹화) */
    const tq = CITY_HEX[city.id], src = fCities(S.player).filter(c => c.troops > 3000 && findPath(CITY_HEX[c.id], tq)).sort((x, y) => (hdist(CITY_HEX[x.id], tq) - hdist(CITY_HEX[y.id], tq)) * 4000 + (y.troops - x.troops) / 5)[0];
    if (src) { staffSay(directAttack(src, city)); refresh(); return; } }
  if (city) { V.sel = { city: city.id, hex: CITY_HEX[city.id] }; focusHex(CITY_HEX[city.id], city.name); showPanel(); const mine = city.owner === S.player; staffSay(`${cname(city)}입니다. ${mine || V.vis?.[CITY_HEX[city.id]] ? `병력 ${fmt(city.troops)}.` : '멀어서 자세히 보이지 않습니다.'}` + optsSay(voiceOpts($('panel'), '[data-a]'))); return; }
  if ($('panel').classList.contains('on')) { const opts = voiceOpts($('panel'), '[data-a]'), hit = pickByVoice(t, opts); if (hit && hit !== 'amb') { hit.b.click(); return; } }
  if (KW.atk.test(t)) { staffOpen('atk'); return; }
  if (KW.ask.test(t) || KW.rep.test(t)) { staffOpen('rep'); return; }
  { const c = cmdVoice(t); if (c) { staffSay(`${c.n.replace(/^[^가-힣A-Za-z0-9]+/, '').replace(/\(.*?\)/g, '').replace(/→.*/, '').trim()}, 하겠습니다.`); cmdRun(c); return; } }
  STAFF.missT = Date.now(); STAFF.miss = { h: nrm(text), raw: String(text || ''), t: Date.now() }; // 1230zg 말귀 익히기: 못 알아들은 말
  STAFF.rptAsk = Date.now(); staffSay('장군님, 보고서를 올릴까요?'); // 녹화6: 되묻기 대신 보고를 권함
}
document.addEventListener('click', e => { if (e.target.closest('.micIn')) { e.stopPropagation(); micClick(); } }, true);

/* ───── 계산 ───── */
const myQ = f => (S.sid === 's660' ? ({ baekje: 2.4, goguryeo: 1.25 }[f] || 1) : 1);
const r100 = n => Math.max(0, Math.round(n / 100) * 100);
const idleOffs = c => S.offs.filter(o => o.st === 'serve' && o.f === S.player && o.city === c.id && o.army == null && !(o.road > S.turn));
function findThreat() {
  const mine = fCities(S.player); if (!mine.length) return null;
  let best = null;
  for (const a of S.armies) {
    if (a.f === S.player || !atWar(a.f, S.player)) continue;
    if ((S.staff?.handled || []).includes(a.id)) continue;
    for (const c of mine) {
      const d = hdist(a.q, CITY_HEX[c.id]);
      const aimed = a.dest === CITY_HEX[c.id];
      if (d <= 4 || (aimed && d <= 10)) {
        const score = a.troops / (d + 1) * (aimed ? 2 : 1);
        if (!best || score > best.score) best = { army: a, city: c, d, score };
      }
    }
  }
  return best;
}
/* 할 일이 끝난 듯 조용하면 참모가 먼저 「다음 달로 넘어갈까요?」 (총사령관 「다음 달 진행도 물어봐라, 가끔 현황 보고도」, 1227o)
   한 달에 한 번, 마이크 켜져 있고 창·말·명령이 25초 없을 때만. 현황은 급하면 늘, 아니면 세 달에 한 번 */
function urgentLine() {
  let d = null; for (const c of fCities(S.player)) { const en = S.armies.filter(a => a.f !== S.player && atWar(a.f, S.player) && hdist(a.q, CITY_HEX[c.id]) <= 2).reduce((t, a) => t + a.troops, 0); if (en > c.troops * .6 && en > (d?.en || 0)) d = { c, en }; }
  return d ? { c: d.c, t: `${d.c.name}에 적 ${fmt(d.en)}이 붙었습니다. 수비 ${fmt(d.c.troops)}입니다.` } : null;
}
function statusLine() {
  const idle = fCities(S.player).filter(c => c.troops >= 12000).sort((a, b) => b.troops - a.troops)[0];
  if (idle && Math.random() < .5) return `${idle.name} 병력 ${fmt(idle.troops)}이 놀고 있습니다.`;
  const w = weakestTarget(); return w ? `칠 만한 곳은 ${w.city.name}, 수비 ${fmt(w.city.troops)}입니다.` : '';
}
function nextAskTick() {
  if (!S || S.over || V.busy || STAFF.speaking || $('modal').classList.contains('on') || $('title').classList.contains('on')) { STAFF.lastAct = Date.now(); return; }
  if (!STAFF.listening && !STAFF.keep) return;
  if (V.nmAsk === S.turn || Date.now() - Math.max(STAFF.lastAct || 0, STAFF.saidAt || 0) < 25000) return;
  V.nmAsk = S.turn; const u = urgentLine(); const st = u ? u.t : (S.turn % 3 === 0 ? statusLine() : '');
  if (u) focusHex(CITY_HEX[u.c.id], u.c.name);
  STAFF.nextAsk = Date.now(); staffSay(`${st ? st + ' ' : ''}${u ? '그래도 다음 달로 넘어갈까요?' : '다음 달로 넘어갈까요?'}`);
}
setInterval(nextAskTick, 3000);
['pointerdown', 'keydown', 'wheel'].forEach(k => addEventListener(k, () => { STAFF.lastAct = Date.now(); }, true));
/* 「이 화면 설명해」「뭐가 뭔지」: 색깔 나라·급한 곳·칠 기회를 두세 문장으로 (1227o) */
const CNAME = { '#2f7bff': '파랑', '#e0b020': '노랑', '#c8372d': '빨강', '#8a5cc9': '보라', '#6e8b3d': '풀색', '#d96aa0': '분홍', '#7a6a58': '갈색', '#f07a2a': '주황', '#4a4a4a': '검정', '#3d8a5a': '초록', '#e0e0a0': '연노랑', '#b07a2a': '황토' };
function explainScreen() {
  const vf = [...new Set(S.armies.filter(a => V.vis[a.q]).map(a => a.f).concat(S.cities.filter(c => c.owner && V.vis[CITY_HEX[c.id]]).map(c => c.owner)))];
  const cols = [S.player, ...vf.filter(f => f !== S.player)].slice(0, 4).map(f => `${CNAME[F(f).c] || F(f).n + ' 색'} ${F(f).n}${f === S.player ? '(우리)' : ''}`).join(', ');
  let danger = null; for (const c of fCities(S.player)) { const en = S.armies.filter(a => a.f !== S.player && atWar(a.f, S.player) && hdist(a.q, CITY_HEX[c.id]) <= 2).reduce((t, a) => t + a.troops, 0); if (en > (danger?.en || 0) && en > c.troops * .6) danger = { c, en }; }
  const cut = S.armies.find(a => a.f === S.player && (a.cut || a.morale < 35));
  const w = weakestTarget();
  return `${cols}입니다. 깃발 글자는 장수 이름 첫 글자, 「부」는 부장, 숫자 깃발은 한데 묶인 부대 수이고, 크게 당기면 작은 칸마다 한 부대씩 보입니다. `
    + (danger ? `급한 곳은 ${danger.c.name}, 적 ${fmt(danger.en)}이 두 칸 안에 있습니다. ` : cut ? `급한 곳은 ${cut.label || '우리 부대'}, ${cut.cut ? '보급이 끊겼습니다' : '사기가 ' + cut.morale + '입니다'}. ` : '지금 급한 곳은 없습니다. ')
    + (w ? `칠 기회는 ${w.city ? w.city.name : w.name}입니다.` : '');
}
function weakestTarget() {
  const mine = fCities(S.player); let best = null;
  for (const c of S.cities) {
    if (!c.owner || c.owner === S.player || !atWar(c.owner, S.player)) continue;
    let d = 99; for (const m of mine) d = Math.min(d, hdist(CITY_HEX[m.id], CITY_HEX[c.id]));
    if (d > 12) continue;
    const def = c.troops * (1.3 + c.def / 700) * myQ(c.owner);
    const sc = def + d * 400;
    if (!best || sc < best.sc) best = { city: c, d, def, sc };
  }
  return best;
}
// 상황에 맞춰 선봉·후방 기병·증원 대기 세 갈래로 나눈 건의를 만든다
/* 「하슬라 병력으로 한산주 쳐」: 말한 성의 병력으로 바로 출진 (회의 없이, 안 되면 까닭과 되는 길 한 문장) — 총사령관 「자유도」 (1227m) */
function directAttack(src, tgt, pick) {
  if (tgt.owner && ['blood', 'son', 'ally'].includes(rel(S.player, tgt.owner))) return `${eun(tgt.name)} ${F(tgt.owner).n} 땅입니다. ${F(tgt.owner).n}는 우리 ${REL_NAME[rel(S.player, tgt.owner)] || '편'}이라 치지 않습니다. 천하통일에는 이미 우리 편 땅으로 들어갑니다.`;
  if (tgt.owner && !atWar(S.player, tgt.owner)) return `${eun(tgt.name)} ${F(tgt.owner).n}와 싸우는 중이 아닙니다. 먼저 선전포고가 필요합니다.`; /* 1229b: 주인 없는 성도 말로 칠 수 있음 */
  const p = findPath(CITY_HEX[src.id], CITY_HEX[tgt.id]);
  if (!p) return `${src.name}에서 ${tgt.name}까지 갈 길이 없습니다. 바닷가 성에서 배로 보내셔야 합니다.`;
  const spare = r100(src.troops - 1500);
  if (spare < 500) { const alt = fCities(S.player).filter(c => c !== src && c.troops - 1500 >= 1000 && findPath(CITY_HEX[c.id], CITY_HEX[tgt.id])).sort((a, b) => hdist(CITY_HEX[a.id], CITY_HEX[tgt.id]) - hdist(CITY_HEX[b.id], CITY_HEX[tgt.id]))[0]; return `${src.name}에는 내보낼 병력이 ${fmt(Math.max(0, src.troops))}뿐입니다.${alt ? ` ${alt.name} 병력으로 치라 하시면 됩니다.` : ''}`; }
  const offs = pick ? [pick] : S.offs.filter(o => o.st === 'serve' && o.f === S.player && o.city === src.id && o.army == null && !o.done && !(o.road > S.turn)).sort((a, b) => (b.lead + b.war) - (a.lead + a.war)).slice(0, 2);
  STAFF.opTgt = tgt.id;
  const a = makeArmy(S.player, src, offs, spare); a.dest = CITY_HEX[tgt.id]; a.path = p.slice(); a.label = a.label || `${src.name} 부대`; aLog(a, '총재 명', `${tgt.name} 공격`);
  const mo = Math.max(1, Math.ceil(p.reduce((s2, j) => s2 + tcost(j), 0) / 8)); focusHex(CITY_HEX[tgt.id], tgt.name); refresh(); autosave();
  return `명 받았습니다. ${src.name} ${offs.length ? offs[0].name + ' 장군' : '부장'} ${fmt(spare)}, ${ro(tgt.name)} 갑니다(약 ${mo}달).` + (offs.length ? '' : ' ' + bujangHint(src, tgt));
}
function makePlan(targetHex, enemyPower, opt = {}) {
  const need = (opt.needOv || Math.max(2000, enemyPower * 1.25 / myQ(S.player))) * (opt.more ? 1.3 : 1); /* 1230q 성 공격은 함락 승산 셈으로 필요 병력을 정함 */
  const parts = [], used = new Set();
  // 이미 나가 있는 우리 부대(이긴 뒤 앞에 서 있는 부대 등)가 있으면 그 부대가 선봉
  let fa = opt.field != null ? S.armies.find(a => a.id === opt.field && a.f === S.player && hdist(a.q, targetHex) <= 10) : null;
  if (!fa) fa = fArmies(S.player).filter(a => hdist(a.q, targetHex) <= 8 && a.troops >= 1000 && (a.dest == null || a.dest === targetHex)).sort((x, y) => y.troops - x.troops)[0];
  if (fa) parts.push({ role: '선봉', field: true, army: fa, off: offById(fa.offs[0]) || null, troops: fa.troops, d: hdist(fa.q, targetHex) });
  const pool = fCities(S.player).map(c => ({ c, d: hdist(CITY_HEX[c.id], targetHex), offs: idleOffs(c), spare: Math.max(0, c.troops - 1500) }))
    .filter(x => x.spare >= 500 && (x.d <= 14 || x.c.id === opt.src) && findPath(CITY_HEX[x.c.id], targetHex)).sort((a, b) => (b.c.id === opt.src) - (a.c.id === opt.src) || a.d - b.d);
  if (!pool.length && !parts.length) return null;
  const take = (role, share, pickOff) => {
    for (const pass of [0, 1]) for (const p of pool) { // 먼저 장수 있는 성, 없으면 부장
      if (p.spare < 500 || (role !== '증원 대기군' && p.used)) continue;
      const cand = p.offs.filter(o => !used.has(o.id)); if (pass === 0 && !cand.length && p.c.id !== opt.src) continue;
      const o = cand.length ? pickOff(cand) : null; const tr = r100(Math.min(p.spare, need * (p.c.id === opt.src ? Math.max(share, .7) : share))); if (tr < 500) continue;
      if (o) used.add(o.id); else p.used = 1; p.spare -= tr; parts.push({ role, city: p.c, off: o, troops: tr, d: p.d }); return;
    }
  };
  const byWar = l => l.slice().sort((a, b) => (b.war + b.lead) - (a.war + a.lead))[0];
  const byCav = l => l.find(o => o.sk === '기마' || o.sk === '신속' || o.sk === '돌격') || byWar(l);
  if (!fa) take('선봉', .5, byWar);
  take('후방 기병', Math.min(.6, .25 + .15 * (+opt.cav || 0)), byCav);
  take('증원 대기군', .3, byWar);
  if (!parts.length) return null;
  const sent = parts.filter(p => p.role !== '증원 대기군').reduce((s, p) => s + p.troops, 0);
  const all = parts.reduce((s, p) => s + p.troops, 0);
  return { parts, need: r100(need), sent, all, targetHex, enemyPower };
}
// 성 공격의 「함락 승산」: 6달 안에 성을 얻을 확률. 머리 없이 다섯 판 1,836번 돌려 본 결과에 맞춘 식 (1228r, 한 판씩 빼고 맞춰 본 평균 오차 21%p).
// 성은 여러 달 거듭 치면 성벽이 깎여 떨어지므로 병력 비보다 거리·바다 건넘·성벽이 크게 갈린다.
/* 1230q 총재 「필요 6,000이라면서 9,500에 승산 3%」 → 필요 병력도 함락 승산 식으로: 승산 55%가 되는 병력 */
function siegeNeed(p, city, pct = 55) {
  const def = Math.max(1, city.troops * (1.3 + city.def / 700) * myQ(city.owner));
  const lead = p.parts.find(x => x.role !== '증원 대기군') || p.parts[0];
  const sq = lead.field ? lead.army.q : CITY_HEX[lead.city.id], tq = CITY_HEX[city.id];
  const d = Math.min(...p.parts.map(x => x.d ?? hdist(sq, tq)));
  const sea = (findPath(sq, tq) || []).some(i => T[i] < 2) ? 1 : 0;
  const z0 = 5.24 - 1.79 * d / 10 - 1.51 * sea - 4.43 * city.def / 1000 - .76 * Math.min(4, S.turn / 12);
  const n = r100(Math.max(2000, def * Math.exp((Math.log(pct / (100 - pct)) - z0) / .87)));
  /* 1230w 총재 「하슬라에 99만 9천 명 필요하대, 말이 이상해」: 성 수비의 6배(최소 3만)를 넘으면 병력으로 풀 문제가 아님 → -1과 까닭 */
  if (n > Math.max(30000, city.troops * 6)) { siegeNeed.why = '까닭: ' + ([d > 6 ? `우리 땅에서 ${d}칸 거리` : '', sea ? '바다 건넘' : '', city.def >= 300 ? '높은 성벽' : '', S.turn >= 24 ? '오래 버티는 적' : ''].filter(Boolean).join(', ') || '나쁜 조건'); return -1; }
  return n;
}
/* 1230q 총재 12/30 14:18 「이때 계백 장군 10,000명으로 늘려 이게 가능하게 해줘」 → 작전 회의 편성을 말로 고침 */
function planEdit(p, t, edits) {
  const notes = [], hex = p.targetHex, mine = c => c && c.owner === S.player;
  const usedIn = (c, but) => p.parts.filter(y => !y.field && y !== but && y.city === c).reduce((a, y) => a + y.troops, 0);
  const spareOf = (c, but) => r100(Math.max(0, c.troops - 1500 - usedIn(c, but)));
  const mo = c => { const pa = findPath(CITY_HEX[c.id], hex) || []; return Math.max(1, Math.ceil(pa.reduce((s, j) => s + tcost(j), 0) / 8)); };
  const free = o => o.st === 'serve' && o.f === S.player && o.army == null && !o.done && !(o.road > S.turn) && mine(cityById(o.city));
  const lead = () => p.parts.find(y => y.role === '선봉');
  let last = 0;
  for (const e of edits) {
    last = notes.length;
    let x = p.parts.find(y => (y.off && y.off.name === e.name) || (y.field && y.army.offs.some(id => offById(id)?.name === e.name)));
    if (e.op === 'rm') { if (x) { p.parts.splice(p.parts.indexOf(x), 1); if (x.role === '선봉') { const nx = p.parts.find(y => y.role !== '증원 대기군'); if (nx) nx.role = '선봉'; } notes.push(`${e.name} 장군을 뺐습니다.`); } else notes.push(`${e.name} 장군은 편성에 없습니다.`); continue; }
    if (!x) {
      const o = S.offs.find(o => o.name === e.name && o.f === S.player && o.st === 'serve');
      if (!o) { notes.push(`${e.name} 장군은 우리 장수가 아닙니다.`); continue; }
      if (!free(o)) { notes.push(`${e.name} 장군은 ${o.army != null ? '이미 다른 부대를 이끌고 나가 있습니다' : '지금 움직일 수 없습니다'}.`); continue; }
      const c = cityById(o.city); if (!findPath(CITY_HEX[c.id], hex)) { notes.push(`${c.name}에서 갈 길이 없습니다.`); continue; }
      x = { role: '2진', city: c, off: o, troops: 0, d: hdist(CITY_HEX[c.id], hex) }; p.parts.push(x);
      if (e.op === 'in' || e.op === 'lead') e.n = e.n || Math.min(spareOf(c, x), 3000);
      notes.push(`${e.name} 장군을 ${c.name}에서 넣었습니다.`);
    }
    if (e.op === 'lead') { const l = lead(); if (l && l !== x) l.role = x.role === '증원 대기군' ? '증원 대기군' : x.role; x.role = '선봉'; notes.push(`선봉은 ${e.name} 장군입니다.`); }
    if (x.role === '증원 대기군' && (e.op === 'set' || e.op === 'add' || e.op === 'all')) x.role = '2진';
    let want = e.op === 'set' ? e.n : e.op === 'add' ? x.troops + e.n : e.op === 'half' ? r100(x.troops / 2) : e.op === 'all' ? Infinity : (e.n || x.troops);
    if (want == null || x.field) { if (x.field && e.op !== 'lead') notes.push(`${e.name} 장군 부대는 이미 나가 있어 병력을 바꿀 수 없습니다.`); continue; }
    const sp = spareOf(x.city, x);
    if (want <= sp) { x.troops = r100(Math.max(500, want)); if (e.op !== 'in' && e.op !== 'lead') notes.push(`${e.name} 장군 ${fmt(x.troops)}명.`); continue; }
    x.troops = sp; if (e.op === 'all') { notes.push(`${e.name} 장군, ${x.city.name}에서 내보낼 수 있는 ${fmt(sp)}명 전부.`); continue; }
    let short = r100(want - sp); const bits = [];
    const helpers = fCities(S.player).filter(c => c !== x.city && spareOf(c) >= 500 && findPath(CITY_HEX[c.id], hex)).sort((a, b) => hdist(CITY_HEX[a.id], hex) - hdist(CITY_HEX[b.id], hex));
    for (const c of helpers) { if (short < 500) break; const n = Math.min(spareOf(c), short); p.parts.push({ role: '보탬', city: c, off: null, troops: n, d: hdist(CITY_HEX[c.id], hex), help: e.name }); short -= n; bits.push(`${c.name}에서 ${fmt(n)}명(약 ${mo(c)}달)`); if (bits.length >= 2) break; }
    notes.push(`${x.city.name}에는 성에 1,500을 남기면 내보낼 병력이 ${fmt(sp)}명뿐입니다.` + (bits.length ? ` ${bits.join(', ')}을 보태 ${e.name} 장군과 함께 보냅니다.` : '') + (short >= 500 ? ` 그래도 ${fmt(short)}명 모자랍니다.` : ''));
  }
  if (!p.parts.some(y => y.role === '선봉')) { const nx = p.parts.find(y => y.role !== '증원 대기군'); if (nx) nx.role = '선봉'; }
  p.parts = p.parts.filter(y => y.field || y.troops >= 100);
  p.sent = p.parts.filter(y => y.role !== '증원 대기군').reduce((a, y) => a + y.troops, 0); p.all = p.parts.reduce((a, y) => a + y.troops, 0);
  return notes.slice(last); /* 말은 마지막 고침만 */
}
function planVoice(h) { /* 작전 회의 창에서 「계백 1만으로 늘려」「계백 빼」「계백도 넣어」「선봉은 계백으로」「계백 절반만」 */
  const L = STAFF.lastPlan; if (!L) return false;
  const names = [...new Set(S.offs.filter(o => o.f === S.player && o.st === 'serve').map(o => o.name))].filter(n => n.length >= 2 && h.includes(n)).sort((a, b) => b.length - a.length);
  if (!names.length) return false;
  const name = names[0], rest = h.slice(h.indexOf(name) + name.length).replace(/^(장군|장수|부대)/, ''), whole = h.replace(name, '');
  const m = rest.match(/([0-9]+만[0-9]*천?|[0-9]+천|[0-9]{3,}|[일이삼사오육칠팔구십]*만[일이삼사오육칠팔구]?천?|[일이삼사오육칠팔구]?천[일이삼사오육칠팔구]?백?)(명|으로|로|까지|더|만큼|병력|$)/);
  let n = m ? kNum(m[1]) : null; if (n != null && n < 100) n = null;
  let op = null;
  if (/(빼|제외|빠져|말고|없이)/.test(whole) && n == null) op = 'rm';
  else if (/선봉/.test(whole)) op = 'lead';
  else if (/절반|반만|반으로/.test(rest)) op = 'half';
  else if (/(전부|모두|몽땅|있는대로|다보내|다데려|최대)/.test(rest)) op = 'all';
  else if (n != null) op = /더|추가|보태|붙여/.test(rest) && !/으로|로늘|까지/.test(rest) ? 'add' : 'set';
  else if (/늘려|더/.test(rest)) { op = 'add'; n = 1000; }
  else if (/(넣|붙여|데려|합류|포함|함께|같이|보내|도$|도가)/.test(whole) || /도/.test(rest.slice(0, 1))) op = 'in';
  if (!op) return false;
  const e = { name, op, n };
  if (typeof modalRes === 'function') modalRes('x');
  staffPlan(L.t, { ...L.opt, edits: [...(L.opt.edits || []), e], prev: L.sent, why: 'edit' }); showEventsSoon();
  return true;
}
function siegeChance(p, city, troops) {
  const def = Math.max(1, city.troops * (1.3 + city.def / 700) * myQ(city.owner));
  const lead = p.parts.find(x => x.role !== '증원 대기군') || p.parts[0];
  const sq = lead.field ? lead.army.q : CITY_HEX[lead.city.id], tq = CITY_HEX[city.id];
  const d = Math.min(...p.parts.map(x => x.d ?? hdist(sq, tq)));
  const sea = (findPath(sq, tq) || []).some(i => T[i] < 2) ? 1 : 0;
  const z = 5.24 + .87 * Math.log(Math.max(1, troops) / def) - 1.79 * d / 10 - 1.51 * sea - 4.43 * city.def / 1000 - .76 * Math.min(4, S.turn / 12);
  return Math.max(3, Math.min(97, Math.round(100 / (1 + Math.exp(-z)))));
}
function chance(our, their) { // 대략의 승산 (0~99%)
  const r = our / Math.max(1, their); return Math.max(3, Math.min(99, Math.round(100 / (1 + Math.exp(-3.2 * (r - 1))))));
}
function partWho(x) { return x.field ? (x.off ? `${x.off.name} 장군 부대` : (x.army.label || '나가 있는 부대')) : x.off ? `${x.off.name} 장군` : `${cname(x.city)} 부장`; }
function planHtml(p) {
  return `<ul class="log">${p.parts.map(x => `<li><b>${esc(x.role)}</b> — ${esc(partWho(x))}, ${x.troops.toLocaleString()}명 (${x.field ? `지금 나가 있는 자리에서 ${x.d}칸` : `${esc(cname(x.city))}에서, ${x.d}칸`}${!x.off ? ' · 부장이라 장수보다 약함' : ''})</li>`).join('')}</ul>`;
}
function planSay(p) {
  return p.parts.map(x => `${x.role} ${partWho(x)} ${x.troops.toLocaleString()}명`).join(', ');
}

/* ───── 참모 보고·건의·결재 ───── */
function staffOpen(kind) {
  if (V.busy || !S || S.over) return;
  if (kind === 'atk') staffAttack(); else staffReport(true);
  showEvents();
}
/* 라디오 장면 (1230l, 총재 12/30 12:30 「라디오 삼국지처럼 귀로만 들어도 재밌게」 — 방송 대본·목소리·음악은 안 가져옴, 대사는 상상)
   해설자(M5) → 우리 장수 → 적장 → 해설자 결과 → 현장 보고(숫자). 큰 고비(함락·큰 싸움)는 길게, 평소엔 짧게.
   ★ 대사 끼우는 자리: window.HD_RADIO (radio_lines.js, 없어도 됨)
     { chars: { '장수 이름': { voice:'M2', tag:'감초', open:[..], win:[..], lose:[..], enemy:[..] } }, narr: { open:[..], win:[..], lose:[..] } }
     글 안 {우리}{적}{성}{곳}{철}{우리군}{적군} 은 실제 값으로 바뀜. 장수 이름은 r.an/r.dn 첫 장수(「…장군」 꼬리 없이). */
/* 감초 웃음 (1230m, 총재 12/30 12:31 「배꼽 잡고 웃는 캐릭터들이 곳곳에 숨어」, 12:43 「웃겨. 그게 50점, 점점 올려 보자」)
   대사는 radio_lines.js(웃음 스레드가 쓰는 자료 파일)만 바꾸면 갈림. 「농담 꺼/켜」, 「방금 거 80점」 → hd_gag_score 기록.
   막는 장면: 황산벌·계백 가족·관창·패배(우리 쪽)·패배 다음 달. 한 계절 1번, 직전 2달 안에 나왔으면 0, 기본 15%·함락/큰 싸움 50%. 같은 줄 다시 안 함(hd_gag_used). */
function gagOn() { try { return localStorage.getItem('donghae_gag') !== '0'; } catch (e) { return true; } }
function gagPick(r, win, youA, us, them, sub) {
  const R = window.HD_RADIO; if (!R || !R.chars || !gagOn()) return null;
  const blockW = /황산|관창|계백.*(아내|가족)/; if (blockW.test((r.where || '') + (r.an || []).join() + (r.dn || []).join() + (r.log || []).join())) return null;
  if (!win) { S.gagLose = S.turn; return null; } if (S.gagLose != null && S.turn - S.gagLose <= 1) return null;
  const G = (S.gag ||= {}); const sea = Math.floor((S.year * 12 + S.month - 3) / 3); if (G.sea === sea) return null; if (G.t != null && S.turn - G.t <= 2) return null;
  if (Math.random() > (r.captured || Math.max(r.a0, r.d0) >= 15000 ? .5 : .15)) return null;
  let used; try { used = JSON.parse(localStorage.getItem('hd_gag_used') || '[]'); } catch (e) { used = []; }
  const m = S.month, okSeason = t => !(/동장군/.test(t) && !(m === 12 || m <= 2)) && !(/장마/.test(t) && !(m >= 6 && m <= 7)) && !(/봄/.test(t) && !(m >= 3 && m <= 5));
  const C = Object.entries(R.chars).filter(([n, c]) => c.tag && c.gag && c.gag.some((t, i) => !used.includes(n + '#' + i) && okSeason(t)));
  const cs = C.filter(([n]) => n !== '서진'); if (!cs.length) return null;
  const [name, c] = cs[Math.floor(Math.random() * cs.length)], idx = c.gag.map((t, i) => i).filter(i => !used.includes(name + '#' + i) && okSeason(c.gag[i]));
  const i = idx[Math.floor(Math.random() * idx.length)], line = sub(c.gag[i]); used.push(name + '#' + i); try { localStorage.setItem('hd_gag_used', JSON.stringify(used.slice(-400))); } catch (e) {}
  G.sea = sea; G.t = S.turn; V.lastGag = { who: name, t: line }; (G.cnt ||= {})[name] = (G.cnt[name] || 0) + 1;
  let seen; try { seen = JSON.parse(localStorage.getItem('hd_gag_seen') || '[]'); } catch (e) { seen = []; }
  if (!seen.includes(name)) { seen.push(name); try { localStorage.setItem('hd_gag_seen', JSON.stringify(seen)); } catch (e) {} const tot = Object.values(R.chars).filter(x => x.tag).length; setTimeout(() => toast(seen.length >= tot ? `🏅 배꼽 훈장! 숨은 감초 ${tot}명을 다 만났습니다` : `😆 숨은 감초 발견! ${name} (${seen.length}/${tot})`), 1500); }
  const out = [{ v: c.voice || 'M3', t: line, who: name }];
  if (name === '오덕') { if (us === '계백') out.push({ v: fieldVoice(), t: '…영감, 지금 그게 군령이오?', who: '계백' }); if (R.chars['서진']) out.push({ v: R.chars['서진'].voice || 'M4', t: '하아.', who: '서진' }); }
  return out;
}
function gagScore(t) { const m = t.match(/(\d{1,3})\s*점/) || t.match(/(백|구십|팔십|칠십|육십|오십|사십|삼십|이십|십)\s*점/); if (!m) return false;
  const K = { 백: 100, 구십: 90, 팔십: 80, 칠십: 70, 육십: 60, 오십: 50, 사십: 40, 삼십: 30, 이십: 20, 십: 10 }; const sc = K[m[1]] ?? +m[1];
  const L = V.lastGag; if (!L) { staffSay('아직 점수를 매길 농담이 없었습니다.'); return true; }
  let a; try { a = JSON.parse(localStorage.getItem('hd_gag_score') || '[]'); } catch (e) { a = []; } a.push({ who: L.who, t: L.t, sc, at: new Date().toISOString() }); try { localStorage.setItem('hd_gag_score', JSON.stringify(a.slice(-300))); } catch (e) {}
  staffSay(`${L.who}의 농담, ${sc}점으로 적었습니다.`); return true; }
/* 막간 꽁트 (1230o, 웃음 2판 — 총재 「종합 53점, 배꼽이 움직였다」): 녹음 vo/comedy_*.mp3 + 대본 HD_CONTE(conte_lines.js).
   660판만, 「농담 꺼」면 안 나옴, 한 판에 각 한 번, 꽁트 사이 6달+, 싸움에 진 달·황산벌 첫 석 달엔 안 나옴. 꽁트3은 총사령관 대답으로 갈림(거짓말=A, 재미없다=C, 그 밖=B). */
function conteCard(key, br) {
  const C = (window.HD_CONTE || {})[key]; if (!C) return false; const L = br ? C[br] : C.lines;
  const ch = key === 'conte3' && !br ? [{ t: '거짓말', kw: 'ok', f: () => setTimeout(() => conteCard('conte3', 'A'), 200) }, { t: '모르겠다', f: () => setTimeout(() => conteCard('conte3', 'B'), 200) }, { t: '재미없다', kw: 'no', f: () => setTimeout(() => conteCard('conte3', 'C'), 200) }] : [{ t: '하하, 계속', kw: 'ok' }];
  evq(`🎭 막간 — ${C.title.replace(/^꽁트\d\s*/, '').replace(/\s*\(.*?\)\s*$/, '')} (상상)`, `<div style="max-height:46vh;overflow:auto;line-height:1.7">${L.map(([w, t]) => `<p><b>${esc(w)}</b>: ${esc(t)}</p>`).join('')}</div>${key === 'conte3' && !br ? '<p class="sc">대답해 주십시오. (말로 아무 답이나 하셔도 됩니다)</p>' : '<p class="sc">「농담 꺼」 하시면 막간이 나오지 않습니다. 「방금 거 80점」으로 점수를 주십시오.</p>'}`, ch);
  const e = EV[EV.length - 1]; e.voFile = 'comedy_' + key + (br ? '_' + br : key === 'conte3' ? '_ask' : ''); e.keepOpen = 1; V.lastGag = { who: '꽁트', t: C.title + (br ? ' ' + br : '') };
  showEventsSoon(); return true;
}
/* 감동 장면 「마지막 한 됫박」 (웃음 스레드 2판, 농담 0): 됫박을 세 번 만난 뒤, 계백이 1만 5천 넘는 부대로 적과 맞닿은 달 밤(없으면 백제가 큰 성을 잃은 다음 달), 한 판 한 번.
   쇼파르·웃음 소리 없음. 실시간 목소리(이야기꾼 M5·됫박 M3·계백 현장 목소리), 「됫박」은 「되빡」으로 읽힘. */
function gamdongCheck() {
  const G = S.gag || {}; if (G.gamdong || !window.HD_GAMDONG || (G.cnt?.['됫박'] || 0) < 3 || S.sid !== 's660') return;
  const kb = fArmies(S.player).find(a => a.troops >= 15000 && (a.offs || []).some(id => /계백/.test(offById(id)?.name || '')) && S.armies.some(b => atWar(a.f, b.f) && hdist(a.q, b.q) <= 2));
  const lost = G.bigLost != null && S.turn - G.bigLost === 1;
  if (!kb && !lost) return; G.gamdong = S.turn;
  const D = window.HD_GAMDONG, vv = w => w === '이야기꾼' ? 'M5' : w === '계백' ? fieldVoice() : 'M3';
  evq(`🌙 ${D.title} (상상 장면)`, `<div style="max-height:46vh;overflow:auto;line-height:1.8">${D.lines.map(([w, t]) => w === '이야기꾼' ? `<p class="sc">${esc(t)}</p>` : `<p><b>${esc(w)}</b>: ${esc(t)}</p>`).join('')}</div>`, [{ t: '…', kw: 'ok' }]);
  const e = EV[EV.length - 1]; e.silent = 1; e.keepOpen = 1; showEventsSoon();
  const seq = D.lines.map(([w, t]) => ({ v: vv(w), t: t.replace(/됫박/g, '되빡') }));
  const wait = (n = 0) => { if ($('modal').classList.contains('on') && V.curEv === e) radioPlay(seq, null, null); else if (n < 40) setTimeout(() => wait(n + 1), 500); }; setTimeout(wait, 800);
}
/* 신호 꽁트 (1230p, 웃음 3판 54점 — 총재 「소리로도 웃길 수 있어, 반전 사운드」): radio_lines.js cues, 녹음 vo/comedy3_s1~5.mp3.
   660판·농담 켬·한 판에 신호마다 한 번. combo 같은 전법 3번 잇달아 / broke 금 100 아래 / miss2 같은 성 두 번째 못 뺏음(성 이름이 들어가 실시간 목소리) / back 10분 넘게 쉬다 돌아옴 / win3 3연승. */
function cueFire(k, sub) {
  const R = window.HD_RADIO, c = R && R.cues && R.cues[k]; if (!c || !S || S.sid !== 's660' || !gagOn() || window.HD_PART2) return;
  const G = (S.gag ||= {}); G.cue ||= {}; if (G.cue[k] != null) return; G.cue[k] = S.turn;
  const L = c.lines.map(([w, t]) => [w, sub ? sub(t) : t]);
  evq('😆 막간 한 컷 (상상)', `<div style="line-height:1.7">${L.map(([w, t]) => `<p><b>${esc(w)}</b>: ${esc(t)}</p>`).join('')}</div><p class="sc">「방금 거 80점」으로 점수, 「농담 꺼」로 끄기</p>`, [{ t: '하하', kw: 'ok' }]);
  const e = EV[EV.length - 1]; V.lastGag = { who: '한 컷 ' + k, t: L.map(x => x[1]).join(' ') };
  /* 1230r 총재 「그 소리는 준비 중이니?」: 녹음은 공산성으로 읽으므로 다른 성이면 실시간 목소리. 예전엔 앞 장면이 20초 넘게 걸리면 기다리다 포기해 소리가 안 났음 → 창이 뜰 때 voiceModal이 읽음. 녹음이 실패해도 실시간 목소리로 */
  const vv = w => ({ 허풍대: 'M2', 흑치상지: 'M5', 계백: fieldVoice(), 오덕: 'M3', 서진: 'M4', 됫박: 'M3', 솥단지: 'M2', 파발: 'M4' }[w] || 'M1');
  e.liveSeq = L.map(([w, t]) => ({ v: vv(w), t: t.replace(/됫박/g, '되빡') }));
  if (!(k === 'miss2' && !L.some(x => /공산성/.test(x[1])))) e.voFile = c.file;
  showEventsSoon();
}
function cueMonth() { try { if (S && F(S.player)?.gold < 100) cueFire('broke'); } catch (e) {} }
function cueBattle(r, win, youA) { try { if (!(youA || r.df === S.player)) return; const G = (S.gag ||= {});
  G.wins = win ? (G.wins || 0) + 1 : 0; if (G.wins >= 3) { G.wins = 0; cueFire('win3'); }
  if (youA && r.where && r.cityId && !r.captured) { const m = (G.miss ||= {}); m[r.cityId] = (m[r.cityId] || 0) + 1; if (m[r.cityId] === 2) { const nm = cityById(r.cityId)?.name || r.where; cueFire('miss2', t => t.replace(/\{성\}/g, nm).replace(/공산성/g, nm)); } }
  const ms = (r.skills || []).filter(x => x.f === S.player).map(x => x.name); for (const n of ms) { G.combo = G.combo && G.combo.n === n ? { n, c: G.combo.c + 1 } : { n, c: 1 }; if (G.combo.c >= 3) { G.combo = null; cueFire('combo'); } } } catch (e) { logErr('cue', e); } }
function cueBack() { try { const t = +localStorage.getItem('donghae_lastplay') || 0; if (t && Date.now() - t > 10 * 60000) setTimeout(() => cueFire('back'), 2500); } catch (e) {} }
setInterval(() => { try { if (S && !$('title').classList.contains('on') && !document.hidden) localStorage.setItem('donghae_lastplay', String(Date.now())); } catch (e) {} }, 60000);
function conteMonth() {
  cueMonth();
  try { gamdongCheck(); } catch (e) { logErr('gamdong', e); }
  if (window.HD_PART2 || !S || S.over || S.sid !== 's660' || !gagOn() || !window.HD_CONTE || S.turn < 3) return;
  const G = (S.gag ||= {}); if (G.conteT != null && S.turn - G.conteT < 6) return; if (S.gagLose != null && S.turn - S.gagLose <= 1) return;
  const next = ['conte1', 'conte2', 'conte3'].find(k => !(G.conte || []).includes(k)); if (!next || Math.random() > .25) return;
  (G.conte ||= []).push(next); G.conteT = S.turn; conteCard(next);
}
function radioOn() { try { return localStorage.getItem('donghae_radio') !== '0'; } catch (e) { return true; } }
function radioBattle(r, win, youA) {
  const R = window.HD_RADIO || {}, pick = L => L && L.length ? L[Math.floor(Math.random() * L.length)] : null;
  const clean = s => String(s || '').replace(/\s*(장군|부대)$/, '');
  const us = clean((youA ? r.an : r.dn)[0]) || '우리 장수', them = clean((youA ? r.dn : r.an)[0]) || '적장';
  const big = r.captured || Math.max(r.a0, r.d0) >= 15000, sea = bSea(r);
  const m = S.month, season = m >= 3 && m <= 5 ? '봄' : m <= 8 ? '여름' : m <= 11 ? '가을' : '겨울';
  const place = r.where || (sea ? '거친 바다' : (() => { let b = null, bd = 1e9; if (r.q != null) for (const c of S.cities) { const d = hdist(CITY_HEX[c.id], r.q); if (d < bd) { bd = d; b = c; } } return b ? `${b.name} 들판` : '들판'; })());
  const sub = s => String(s).replace(/\{우리\}/g, us).replace(/\{적\}/g, them).replace(/\{성\}/g, r.where || place).replace(/\{곳\}/g, place).replace(/\{철\}/g, season).replace(/\{우리군\}/g, fmt(youA ? r.a0 : r.d0)).replace(/\{적군\}/g, fmt(youA ? r.d0 : r.a0));
  const N0 = gagOn() ? (R.narr || {}) : {}, okN = L => (L || []).filter(t => (r.where || !/\{성\}/.test(t)) && (r.captured || !/손에 들어|함락/.test(t)));
  const N = { open: okN(N0.open), win: okN(N0.win), lose: okN(N0.lose) };
  const openN = pick(N.open) || pick(sea ? ['{철} 바다, 물마루가 뱃전을 때립니다.', '안개 낀 {곳}. 노 젓는 소리만 들립니다.', '{곳} 위로 갈매기가 흩어집니다. 돛이 마주 섭니다.']
    : r.where ? ['{철}의 {성}. 성벽 위 깃발이 바람에 찢어질 듯 펄럭입니다.', '해 질 녘 {성}. 성문 앞에 사다리가 세워집니다.', '{성} 성벽 아래, 북소리가 땅을 울립니다.']
    : ['{철}의 {곳}. 군사들이 숨을 죽였습니다.', '새벽 {곳}. 말들이 콧김을 뿜습니다.', '해 질 녘 {곳}. 두 깃발이 마주 섰습니다.']);
  const ch = (R.chars || {}), cu = ch[us] || {}, ce = ch[them] || {};
  const usOpen = pick(cu.open) || pick(youA ? ['{적}! 오늘 이 {곳}이 너의 끝이다!', '모두 들어라! 내 뒤만 따라오너라!', '북을 울려라! 앞으로!'] : ['{적}이 왔구나. 한 발짝도 물러서지 마라!', '성을 지켜라! 여기가 우리 집이다!', '활을 당겨라! 가까이 올 때까지 기다려라!']);
  const enLine = pick(ce.enemy || ce.open) || pick(['흥, {우리}이라. 이름은 들어 봤다!', '겁먹지 마라! 수는 우리가 많다!', '저 깃발을 꺾는 자에게 큰 상을 내리겠다!', '물러서는 자는 내가 벤다!']);
  const endN = pick(win ? N.win : N.lose) || pick(win ? (r.captured && youA ? ['성문이 부서지고, {성}에 우리 깃발이 오릅니다!', '함성이 {성}을 덮습니다. 성이 우리 것이 되었습니다!'] : ['{적}의 군사가 흩어집니다. {곳}에 우리 함성이 울립니다!', '해가 지기 전에 승부가 났습니다. 우리가 이겼습니다!'])
    : ['{우리}의 군사가 한 걸음씩 밀려납니다…', '먼지가 가라앉자, 우리 깃발이 기울어 있습니다…']);
  const usEnd = pick(win ? cu.win : cu.lose) || (big ? pick(win ? ['하하! 보았느냐! 오늘 술은 내가 산다!', '다친 자부터 챙겨라. 잘 싸웠다!'] : ['분하다… 하지만 다시 온다!', '물러나라! 다음엔 반드시 갚는다!']) : null);
  const ourV = fieldVoice(), enV = ourV === 'M4' ? 'M2' : 'M4';
  const seq = [{ v: 'M5', t: sub(openN) }, { v: ourV, t: sub(usOpen), who: us }, { v: enV, t: sub(enLine), who: them }];
  const gag = gagPick(r, win, youA, us, them, sub);
  seq.push({ v: 'M5', t: sub(endN) }); if (usEnd) seq.push({ v: ourV, t: sub(usEnd), who: us });
  const out = big ? seq : [seq[0], seq[1], seq[seq.length - (usEnd ? 2 : 1)]]; // 평소엔 세 마디
  if (gag) out.splice(out.length - (big && usEnd ? 2 : 1), 0, ...gag); // 감초는 결과 해설 바로 앞
  return out;
}
function radioPlay(seq, fs, box) {
  const L = [...seq]; const ev = V.curEv;
  const go = () => { if (!$('modal').classList.contains('on') || V.curEv !== ev) return; const x = L.shift();
    if (!x) { if (fs) staffSay(fs.replace(/^장군님께 보고합니다! /, '보고합니다! '), { field: true }).then(() => autoShut && box && autoShut(box)); return; }
    staffSay(x.t, { voice: x.v, full: true }).then(() => setTimeout(go, 220)); };
  go();
}
/* 보급관 보고 (1230k, 총재 「보급선 보고는 전투 현장과 다르게. 무슨 성을 공격 중인 병력인지, 계속 공격할까요 후퇴할까요」):
   현장 장수가 아니라 보급관(군량관)이 따로 보고. 부대마다 하는 일(○○ 공격 중/이동 중/머무는 중)·병력·버틸 달·승산을 말하고, 참모가 하나를 권함. 여러 부대면 한 장에 묶음 */
function cutReport() {
  const L = (STAFF.cutNew || []).filter(a => S.armies.includes(a) && a.cut); STAFF.cutNew = []; if (!L.length) return;
  const info = a => { const nm = armyName(a), ci = a.dest != null ? HEX_CITY[a.dest] : -1, c = ci >= 0 ? S.cities[ci] : null;
    const atk = c && c.owner && c.owner !== S.player && atWar(S.player, c.owner);
    const hold = Math.max(1, Math.min(Math.floor(Math.log(.6) / Math.log(S.month === 12 || S.month <= 2 ? .95 : .97)), Math.floor((a.morale - 30) / 8))); // 병력 6할 또는 사기 30이 될 때까지 달 수 (달마다 병력 3~5%·사기 8 줄어듦)
    let ch = null; if (atk) { const def = c.troops * (1.3 + c.def / 700) * myQ(c.owner), r = a.troops * (a.morale / 80) / Math.max(1, def); ch = Math.max(5, Math.min(95, Math.round(100 * r / (1 + r)))); }
    const job = atk ? (hdist(a.q, a.dest) <= 1 ? `${c.name}${bat(c.name) ? '을' : '를'} 공격 중인` : `${c.name}${bat(c.name) ? '을' : '를'} 치러 가는`) : a.dest != null ? `${placeName(a.dest)}${bat(placeName(a.dest)) ? '으로' : '로'} 이동 중인` : `${placeName(a.q)}에 머무는`;
    const rec = atk ? (ch >= 55 ? 'go' : 'back') : 'back';
    return { a, nm, c, atk, hold, ch, job, rec };
  };
  const placeName = q => { let b = null, bd = 1e9; for (const c of S.cities) { const d = hdist(CITY_HEX[c.id], q); if (d < bd) { bd = d; b = c; } } return b ? (bd === 0 ? b.name : `${b.name} 근처`) : '들판'; };
  const I = L.map(info);
  const line = x => `${x.job} ${x.nm} ${fmt(x.a.troops)}, 보급선이 끊겼습니다. 버틸 수 있는 기간은 약 ${x.hold}달${x.atk ? `, 함락 승산은 약 ${x.ch}%` : ''}입니다.`;
  const back = x => { const c = nearestCity(S.player, x.a.q); if (c && S.armies.includes(x.a)) { x.a.dest = CITY_HEX[c.id]; x.a.path = findPath(x.a.q, x.a.dest) || []; aLog(x.a, '참모 건의·총재 허락', '보급이 끊겨 가까운 성으로 물러남'); } };
  const keep = x => { aLog(x.a, '총재 명', '보급이 끊겼으나 계속'); };
  const recAll = I.every(x => x.rec === 'go') ? 'go' : I.every(x => x.rec === 'back') ? 'back' : 'mix';
  const recTxt = x => x.rec === 'go' ? `승산이 있어 계속 ${x.atk ? '공격을' : '가기를'} 권합니다` : x.atk ? '승산이 낮아 후퇴를 권합니다' : '가까운 성으로 들이기를 권합니다';
  const html = `<div style="border-left:4px solid #d9a441;padding-left:8px"><p class="sc">🌾 보급관 보고 — 전투 현장 보고가 아닙니다</p>${I.map(x => `<p>${esc(line(x))}<br><small>참모: ${esc(recTxt(x))}</small></p>`).join('')}</div>`;
  const anyAtk = I.some(x => x.atk);
  const ch = [];
  if (I.length === 1) { const x = I[0]; const goT = x.atk ? '계속 공격' : '그대로 간다', bkT = x.atk ? '후퇴' : '가까운 성으로 들여';
    const go = { t: goT, kw: x.rec === 'go' ? 'ok' : undefined, f: () => keep(x) }, bk = { t: bkT, kw: x.rec === 'back' ? 'ok' : 'no', f: () => back(x) };
    if (x.rec === 'go') { go.kw = 'ok'; bk.kw = 'no'; ch.push(go, bk); } else { ch.push(bk, { t: goT, kw: 'no', f: () => keep(x) }); } }
  else { ch.push({ t: '참모 권대로', kw: 'ok', f: () => I.forEach(x => x.rec === 'go' ? keep(x) : back(x)) }, { t: anyAtk ? '모두 계속 공격' : '모두 그대로', f: () => I.forEach(keep) }, { t: '모두 후퇴', kw: 'no', f: () => I.forEach(back) }); }
  const say = `보급관 보고입니다. ${I.slice(0, 2).map(line).join(' ')}${I.length > 2 ? ` 그 밖에 ${I.length - 2}부대도 끊겼습니다.` : ''} ${I.length === 1 ? (I[0].atk ? `계속 공격할까요, 후퇴할까요? 참모는 ${I[0].rec === 'go' ? '계속 공격을' : '후퇴를'} 권합니다.` : `길을 다시 이을까요, 가까운 성으로 들일까요? 참모는 들이기를 권합니다.`) : '참모 권대로 할까요?'}`;
  focusHex(I[0].a.q, '보급 끊김');
  staffCard('보급선 — 보급관 보고', html, say, ch);
  EV[EV.length - 1].focus = I[0].a.q;
}
function staffCard(title, html, say, choices, fx, foc) {
  if (STAFF.ack && say) { say = STAFF.ack + ' ' + say; STAFF.ack = null; }
  evq('참모 보고 — ' + title, `<div class="quote" style="border-color:#7fb0ff">${html}</div>`, choices);
  EV[EV.length - 1].say = say; EV[EV.length - 1].fx = fx; EV[EV.length - 1].call = 1;
  { const t = String(say || '') + String(html || ''); let best = null, bi = 1e9; for (const c of S.cities) { const k = t.indexOf(c.name); if (k >= 0 && k < bi && c.name.length >= 2) { bi = k; best = c; } } if (best) EV[EV.length - 1].focus = CITY_HEX[best.id]; if (foc != null) EV[EV.length - 1].focus = foc; } // 참모가 말하는 성으로 지도를
}
// 참모가 총사령관을 부를 때 쇼파르 (1분에 한 번만, 🔊·소리 설정을 따름)
function callShofar() {
  if (!V.sound || !V.sfx || Date.now() - (V.callT || 0) < 60000) return 0;
  V.callT = Date.now(); play(); return 3000;
}
function staffReport(manual) {
  const th = findThreat();
  if (!th) {
    if (manual) { const w = weakestTarget(); staffCard('현황', `장군님, 지금 우리 성을 노리는 적은 보이지 않습니다.${w ? ` 가까운 적성 가운데 가장 약한 곳은 <b>${esc(cname(w.city))}</b>(수비 ${fmt(w.city.troops)})입니다.` : ''}`, `장군님, 지금 우리 성을 노리는 적은 보이지 않습니다.${w ? ` 가장 약한 적성은 ${cname(w.city)}입니다.` : ''}`, w ? [{ t: '그곳을 칠 계획을 세워라', kw: 'atk', f: () => { staffAttack(); } }, { t: '알겠다', kw: 'no' }] : null); }
    return;
  }
  const a = th.army, en = F(a.f).n, c = th.city;
  const html = `장군님, 지금 <b>${esc(en)}군 ${fmt(a.troops)}</b>이 우리 <b>${esc(cname(c))}</b> 쪽으로 오고 있습니다 (${th.d}칸, 성 수비 ${fmt(c.troops)}). 어떻게 할까요?`;
  focusHex(a.q, `${en}군 ${fmt(a.troops)}`);
  staffCard('적의 움직임', html, `장군님, 지금 ${en}군 ${fmt(a.troops)}이 우리 ${cname(c)} 쪽으로 오고 있습니다. 어떻게 할까요?`, [
    { t: '몇 명이나 보내면 좋겠나?', kw: 'ask', f: () => staffPlan({ kind: 'def', army: a, city: c }) },
    { t: '성에서 버틴다', kw: 'no', f: () => { (S.staff = S.staff || {}).handled = [...(S.staff?.handled || []), a.id]; } },
  ]);
}
function staffAttack() {
  const w = weakestTarget();
  if (!w) { staffCard('공격 목표', '장군님, 지금 닿을 만한 적성이 없습니다. 먼저 땅을 넓히거나 길을 여십시오.', '장군님, 지금 닿을 만한 적성이 없습니다.'); return; }
  staffPlan({ kind: 'atk', city: w.city, def: w.def });
}
function staffPlan(t, opt = {}) {
  STAFF.lastPlan = { t, opt, at: Date.now() }; if (t.kind === 'atk') STAFF.opTgt = t.city.id;
  const hex = t.kind === 'def' ? t.army.q : CITY_HEX[t.city.id];
  const ep = t.kind === 'def' ? t.army.troops * myQ(t.army.f) : t.def;
  let p = makePlan(hex, ep, opt);
  if (p && t.kind === 'atk' && !opt.needOv) { const nd = siegeNeed(p, t.city); if (nd > p.need) { opt = { ...opt, needOv: nd }; p = makePlan(hex, ep, opt) || p; } { const n2 = siegeNeed(p, t.city); if (n2 < 0) { p.hard = siegeNeed.why; } else p.need = n2; } STAFF.lastPlan.opt = opt; }
  if (p && opt.more) { // 「병력 더 보내」: 대기군까지 출진시키고, 성마다 남는 병력을 더 붙임 (1227n)
    for (const x of p.parts) { if (x.field) continue; if (x.role === '증원 대기군') x.role = '2진'; const spare = r100(Math.max(0, x.city.troops - 1500) - p.parts.filter(y => y !== x && y.city === x.city).reduce((a, y) => a + y.troops, 0)); x.troops = Math.max(x.troops, Math.min(spare, r100(x.troops * (1 + .5 * opt.more)))); }
    p.sent = p.parts.filter(x => x.role !== '증원 대기군').reduce((a, x) => a + x.troops, 0); p.all = p.parts.reduce((a, x) => a + x.troops, 0);
  }
  const eNotes = p && opt.edits && opt.edits.length ? planEdit(p, t, opt.edits) : [];
  if (p) STAFF.lastPlan.sent = p.sent;
  if (!p) { if (t.kind === 'atk') { farPlan(t); return; }
    staffCard('병력 부족', `장군님, 지금 ${esc(t.army ? F(t.army.f).n + '군' : '적')}을 막으러 보낼 장수와 병력이 없습니다. 성에서 버티며 징병하시기를 건의합니다.`, '장군님, 지금 보낼 병력이 없습니다. 성에서 버티며 징병하시기를 건의합니다.',
      [{ t: '성에서 버텨라', kw: 'ok', f: () => staffSay('명 받았습니다. 성문을 닫고 버티겠습니다.') }, { t: '내정 회의 열어', f: () => { try { staffCouncil(); } catch (e) {} } }]); return; }
  const tName = t.kind === 'def' ? `${F(t.army.f).n}군` : cname(t.city), tEul = eul(tName);
  const pc = t.kind === 'atk' ? siegeChance(p, t.city, p.sent) : chance(p.sent * myQ(S.player), ep), pcAll = t.kind === 'atk' ? siegeChance(p, t.city, p.all) : chance(p.all * myQ(S.player), ep);
  const sl = t.kind === 'atk' ? '함락 승산' : '승산';
  const short = !p.hard && p.all < p.need ? ` 다만 필요 병력 ${p.need.toLocaleString()}명에 못 미칩니다.` : '';
  const adv = pc < 50 && t.kind === 'def' ? ' 승산이 낮으니 성에서 버티는 편이 나을 수 있습니다.' : '';
  // 보급: 과녁에서 가장 가까운 우리 성
  const sup = t.kind === 'atk' ? fCities(S.player).map(c => ({ c, d: hdist(CITY_HEX[c.id], hex) })).sort((x, y) => x.d - y.d)[0] : null;
  const supT = sup ? (sup.d > 6 ? `보급: 가장 가까운 우리 성 ${sup.c.name}에서 ${sup.d}칸이라 보급선이 깁니다. 끊기면 달마다 병력이 줄어드니 오래 끌면 안 됩니다.` : `보급: ${sup.c.name}에서 ${sup.d}칸, 보급선은 이어집니다.`) : '';
  const gogOk = t.kind === 'atk' && S.sid === 's660' && t.city.owner !== 'goguryeo' && fCities('goguryeo').length && ['ally', 'blood'].includes(rel(S.player, 'goguryeo')) && !(S.ev.gCd && S.turn < S.ev.gCd);
  const gog = gogOk && !opt.noGog;
  const gogT = gog ? `연통: 고구려 연개소문에게 「함께 ${eul(tName)} 치자」는 사신을 보냅니다. 받을지 말지는 고구려가 정합니다.` : '';
  const low = t.kind === 'atk' && pcAll < 45;
  const alt = low ? (() => { try { const L = campaignPlan().filter(x => x.t !== t.city && x.t.owner && !x.why && x.c).sort((a, b) => b.ch - a.ch || a.mo - b.mo); return L.find(x => x.ch >= 50) || L.find(x => x.ch >= Math.max(25, pcAll + 15)); } catch (e) { return null; } })() : null; /* 1230z 시험병: 아주 낮은 승산에도 더 나은 성을 먼저 권함(50% 성 없으면 지금보다 15%p+ 나은 곳) */
  const lowT = low ? `지금 모을 수 있는 병력으로는 승산이 약 ${pcAll}%라 권하지 않습니다. ${(n50 => n50 < 0 ? `병력만 늘려서는 승산 50%에 닿기 어렵습니다(${siegeNeed.why}). 더 가까운 성을 먼저 얻거나 충차로 성벽을 깎으십시오.` : `함락 승산 50%를 넘으려면 약 ${fmt(n50)}명이 있어야 합니다.`)(siegeNeed(p, t.city, 50))}${alt ? ` 대신 ${eun(cname(alt.t))} 승산이 약 ${alt.ch}%입니다.` : p.hard ? '' : ' 먼저 징병으로 병력을 모으시길 권합니다.'}` : '';
  const html = (low ? `<p><b>${esc(lowT)}</b></p>` : '') + (p.hard && !low ? `${esc(tEul)} 병력만 늘려서는 함락하기 어렵습니다(${esc(p.hard)}). 더 가까운 성을 먼저 얻거나 충차로 성벽을 깎으십시오. ` : `${esc(tEul)} 상대하려면 약 <b>${p.need.toLocaleString()}명</b>이 필요합니다. `) + `${low ? '지금 짠 편성은 이렇습니다.' : '이렇게 보내시면 좋겠습니다.'}${planHtml(p)}<span class="sc">먼저 나가는 병력만으로 승산 약 ${pc}%, 증원 대기군까지 넣으면 약 ${pcAll}%.${short}${adv}</span>${supT ? `<br><span class="sc">${esc(supT)}</span>` : ''}${gogT ? `<br><span class="sc">${esc(gogT)}</span>` : ''}<br><span class="sc">진형: 창병·검병을 앞에, 궁병은 두 칸 뒤에 두면 궁병이 덜 다치고 앞줄이 엄호를 받습니다.${t.kind === 'atk' && t.city ? (techOf(S.player)['충차'] <= S.turn ? ' 충차를 붙이면 성벽이 빨리 무너집니다.' : ' 충차를 개발해 두면 성벽을 빨리 무너뜨릴 수 있습니다.') : ''}</span>`;
  const choices = [
    ...(low ? [alt ? { t: `대신 ${alt.t.name} 치기 (${alt.ch}%)`, kw: 'ok', f: () => window.quickAttack(alt.t) } : { t: '징병부터 하자', kw: 'ok', f: () => { try { staffCouncil(); } catch (e) {} } }] : []),
    { t: low ? (gog ? '그래도 출진 (연통도 보내)' : '그래도 출진') : gog ? '그래, 그렇게 해 (연통도 보내)' : '그래, 그렇게 해', kw: low ? undefined : 'ok', f: () => { staffGo(t, p); if (gog) goguryeoAsk(t.city); } },
    { t: '기병을 더 보내', kw: 'cav', f: () => staffPlan(t, { ...opt, cav: (opt.cav || 0) + 1, prev: p.sent, why: 'cav' }) },
    { t: '병력을 더 보내', kw: 'more', f: () => staffPlan(t, { ...opt, more: (opt.more || 0) + 1, prev: p.sent, why: 'more' }) },
  ];
  if (gog) choices.push({ t: '연통은 빼고 우리끼리', f: () => staffPlan(t, { ...opt, noGog: true }) });
  else if (gogOk) choices.push({ t: '연개소문에게 연통도 보내', f: () => staffPlan(t, { ...opt, noGog: false }) });
  choices.push({ t: '그만두자', kw: 'no' });
  const delta = opt.prev != null ? p.sent - opt.prev : null;
  const sayTop = opt.why === 'edit' && opt.prev != null ? `${eNotes.join(' ')} 출진 ${fmt(p.sent)}명, ${sl} ${pc}%입니다.`
    : delta == null ? `${p.hard ? `${eun(tName)} 병력만으로는 어렵습니다(${p.hard}). 지금 출진` : `${tName}에 ${fmt(p.need)}명 필요, 출진`} ${fmt(p.sent)}명으로 ${sl} ${pc}%입니다.${low ? ' ' + lowT : ''}`
    : delta > 0 ? `${opt.why === 'cav' ? '기병' : '병력'} ${fmt(delta)} 더해 출진 ${fmt(p.sent)}명, ${sl} ${pc}%입니다.`
    : `더 보낼 ${opt.why === 'cav' ? '기병' : '병력'}이 없습니다(성마다 1,500은 남김), 출진 ${fmt(p.sent)}명, ${sl} ${pc}%입니다.`;
  const bjp = t.kind === 'atk' && p.parts.some(x => x.role === '선봉' && !x.off && !x.field) ? bujangHint(p.parts.find(x => x.role === '선봉').city, t.city) : '';
  staffCard('작전 회의', (delta != null ? `<p><b>${esc(sayTop)}</b></p>` : '') + html + `<span class="sc">「계백 1만으로」「계백 빼」「계백도 넣어」「선봉은 계백으로」처럼 말씀하시면 편성을 고칩니다.</span>` + (bjp ? `<p class="sc" style="color:#ffd56a">${esc(bjp)}</p>` : ''), sayTop + (bjp ? ' ' + bjp.split('.')[0] + '.' : ''), choices);
  EV[EV.length - 1].opine = () => low ? { pick: 0, why: `승산이 약 ${pcAll}%뿐입니다`, risk: '이길 수 없는 싸움에 병력을 잃습니다' } : pcAll < 50 ? { pick: 2, why: `지금 짠 병력으로는 증원 대기군까지 넣어도 ${sl}이 약 ${pcAll}%밖에 안 됩니다`, risk: '병력을 더 빼면 그만큼 성이 비게 됩니다' }
    : { pick: 0, why: `먼저 나가는 병력으로 승산 약 ${pc}%, 증원 대기군까지 넣으면 약 ${pcAll}%입니다`, risk: pc < 50 ? '먼저 나간 부대만으로는 밀릴 수 있으니 증원군을 제때 보내셔야 합니다' : '나간 병력만큼 성 수비가 얇아집니다' }
}
function staffGo(t, p) {
  const st = S.staff = { handled: [...(S.staff?.handled || [])], kind: t.kind, armies: [], reserve: null, approached: false, tCity: t.kind === 'atk' ? t.city.id : null, tArmy: t.kind === 'def' ? t.army.id : null };
  if (t.kind === 'def') st.handled.push(t.army.id);
  for (const x of p.parts) {
    if (x.role === '증원 대기군') { st.reserve = { city: x.city.id, off: x.off ? x.off.id : null, troops: x.troops }; continue; }
    if (x.field) { const a = x.army; if (!S.armies.includes(a)) continue; a.dest = p.targetHex; a.path = findPath(a.q, a.dest) || []; aLog(a, '작전 회의', '작전 회의 결정'); st.armies.push(a.id); continue; }
    const a = makeArmy(S.player, x.city, x.off ? [x.off] : [], Math.min(x.troops, x.city.troops)); a.label = x.off ? x.role : `${x.role}(${x.city.name} 부장)`;
    a.dest = p.targetHex; a.path = findPath(a.q, a.dest) || []; aLog(a, '작전 회의', '작전 회의 결정'); st.armies.push(a.id);
  }
  const gq = S.ev?.greq; if (gq && st.tCity === gq.city && st.armies.length) { gq.sent = 1; staffSay(`명 받들겠습니다. 연개소문과의 약속대로 ${cname(cityById(gq.city))}에 증원군을 보냅니다. 충성!`); } else
  staffSay('명 받들겠습니다. 출동하겠습니다. 충성!'); if (st.reserve) toast(`증원 대기군은 ${cname(cityById(st.reserve.city))}에서 명을 기다립니다`);
  refresh(); draw();
}
function staffReinforce() {
  const st = S.staff; if (!st?.reserve) return;
  const c = cityById(st.reserve.city), o = offById(st.reserve.off);
  if (!c || c.owner !== S.player || (st.reserve.off != null && (!o || o.army != null || o.f !== S.player))) { st.reserve = null; return; }
  const hex = st.tCity ? CITY_HEX[st.tCity] : (S.armies.find(a => a.id === st.tArmy)?.q);
  if (hex == null) return;
  const a = makeArmy(S.player, c, o && st.reserve.off != null ? [o] : [], Math.min(st.reserve.troops, Math.max(0, c.troops - 500))); a.label = o && st.reserve.off != null ? '증원군' : `증원군(${c.name} 부장)`;
  a.dest = hex; a.path = findPath(a.q, a.dest) || []; aLog(a, '작전 회의', '예비대 투입'); st.armies.push(a.id); st.reserve = null;
  toast('증원군이 출동했습니다'); refresh(); draw();
}

/* ───── 매달 끝에: 접근 보고·새 위협 ───── */
function staffTurn() {
  try { pactStaff(); } catch (e) {} try { opsStaff(); } catch (e) {}
  try { idleFleetAsk(); } catch (e) {}
  { const tr = tacReady(); if (tr) tr.a.tacAskT = S.turn; if (tr) STAFF.lines.push({ title: '전법', html: `장군님, <b>${esc(tr.o.name)}</b> 장군 부대가 ${tr.where ? esc(tr.where) : '적'}과 맞닿았습니다. 「${esc(tr.n)}」이 좋겠습니다. <b>어떻게 할까요?</b>`, say: `장군님, ${tr.o.name} 장군 부대가 적과 맞닿았습니다. ${tr.n}이 좋겠습니다. 어떻게 할까요?`, choices: [{ t: `${tr.n} 써라`, kw: 'ok', f: () => staffSay(tacOrder(tr.a, tr.o, tr.n)) }, { t: '아직', kw: 'no' }] }); }
  // 석 달에 한 번: 마음이 흔들리는 적장·재야·포로가 있으면 등용 건의
  if (S.turn % 3 === 2 && !(S.recruits || []).length) {
    const mineC = fCities(S.player), near = o => { const c = cityById(o.city); return c && mineC.some(m => hdist(CITY_HEX[m.id], CITY_HEX[c.id]) <= 6); };
    const t = recruitCands()[0];
    if (t && S.autoRec) { const ag = recruitAgents(t)[0]; (S.recruits = S.recruits || []).push({ a: ag.id, t: t.id, city: t.city, turn: S.turn, auto: 1 }); ag.done = true; news(`알아서 등용: ${ag.name}을(를) ${t.name}에게 보냈습니다.`); }
    else if (t && recruitAgents(t).length) STAFF.lines.push({ title: '인재', html: `장군님, <b>${esc(t.name)}</b>${t.st === 'serve' ? `(${esc(F(t.f).n)}, 충성 ${offLoy(t)})` : t.st === 'pris' ? '(우리 옥)' : '(재야)'}의 마음이 흔들리고 있다 합니다. 등용할까요?`, say: `장군님, ${t.name}의 마음이 흔들린다 합니다. 등용할까요?`, choices: [{ t: '등용', kw: 'ok', f: () => recruitAsk(t) }, { t: '앞으로 알아서', f: () => { S.autoRec = 1; const ag = recruitAgents(t)[0]; if (ag) { (S.recruits = S.recruits || []).push({ a: ag.id, t: t.id, city: t.city, turn: S.turn }); ag.done = true; } staffSay('명 받았습니다. 앞으로 등용은 제가 알아서 하고 소식으로만 아뢰겠습니다.'); autosave(); } }, { t: '그만두자', kw: 'no', f: () => { t.rAskT = S.turn + 4; } }, { t: '그만 물어봐', f: () => { t.noAsk = 1; } }] });
  }
  const st = S.staff;
  if (st && (st.armies || []).length) {
    st.armies = st.armies.filter(id => S.armies.some(a => a.id === id));
    if (st.tArmy) { const ta = S.armies.find(a => a.id === st.tArmy); if (ta) for (const id of st.armies) { const a = S.armies.find(x => x.id === id); a.dest = ta.q; a.path = findPath(a.q, a.dest) || []; aLog(a, '작전', '노리던 적 부대가 움직여 뒤쫓음'); } else st.tArmy = null; }
    const hex = st.tCity ? CITY_HEX[st.tCity] : (S.armies.find(a => a.id === st.tArmy)?.q);
    const lead = S.armies.find(a => a.id === st.armies[0]);
    if (lead && hex != null && !st.approached && hdist(lead.q, hex) <= 3) {
      st.approached = true; focusHex(lead.q, '접근');
      const nm = st.tCity ? cname(cityById(st.tCity)) : '적군';
      staffCard('접근', `장군님, <b>${esc(nm)}</b> 근처까지 다가왔습니다.`, `장군님, ${nm} 근처까지 다가왔습니다.`);
    }
    if (!st.armies.length && !st.reserve) S.staff = { handled: st.handled };
  }
  for (const a of fArmies(S.player)) {
    if (a.cut && !a.cutRep && !(a.cutAt > S.turn - 4)) { a.cutRep = 1; a.cutAt = S.turn; (STAFF.cutNew ||= []).push(a); } /* 1230k: 보급관 보고로 묶어서(아래) */
    else if (!a.cut) a.cutRep = 0;
  }
  try { cutReport(); } catch (e) { logErr('cutReport', e); }
  try { idleAsk(); } catch (e) { logErr('idleAsk', e); }
  try { staffAdvise(); } catch (e) { logErr('staffAdvise', e); }
  for (const l of STAFF.lines.splice(0)) { staffCard(l.title, l.html, l.say, l.choices, l.fx, l.focus); if (l.capRep) EV[EV.length - 1].capRep = l.capRep; if (l.cityQ || l.armyId != null) { EV[EV.length - 1].cityQ = l.cityQ; EV[EV.length - 1].armyId = l.armyId; } }
  if (!S.staff?.armies?.length) staffReport(false);
}
// 싸움이 끝날 때마다: 실황 보고, 증원 건의, 함락 축하
/* ───── 이긴 뒤 다음 수: 「○○까지 진격하시겠습니까?」 (1227e) ───── */
function nextMoveAsk(a, c0, df) {
  if (!S || S.ev.nmTurn === S.turn) return;
  const from = a ? a.q : CITY_HEX[c0.id];
  const enemyCities = S.cities.filter(c => c.owner && c.owner !== S.player && atWar(S.player, c.owner) && findPath(from, CITY_HEX[c.id]));
  if (!enemyCities.length) return;
  const byD = l => l.slice().sort((x, y) => hdist(from, CITY_HEX[x.id]) - hdist(from, CITY_HEX[y.id]));
  const capF = df && F(df) && fCities(df).length ? capital(df) : null;
  const cap = capF && enemyCities.includes(capF) && hdist(from, CITY_HEX[capF.id]) <= 16 ? capF : null;
  const near = byD(enemyCities.filter(c => c !== cap))[0];
  const main = cap || near; if (!main) return;
  S.ev.nmTurn = S.turn;
  const lead = a ? offById(a.offs[0]) : null;
  const who = a ? (lead ? `${lead.name} 장군 부대` : (a.label || '우리 부대')) : `${c0.name}의 우리 군`;
  const defOf = c => c.troops * (1.3 + c.def / 700) * myQ(c.owner);
  const ours = a ? a.troops : Math.max(0, c0.troops - 1500);
  const info = c => { const d = hdist(from, CITY_HEX[c.id]), p = findPath(from, CITY_HEX[c.id]) || [], m = Math.max(1, Math.ceil(p.reduce((s2, j) => s2 + tcost(j), 0) / 8)); return { d, m, pc: chance(ours * myQ(S.player), defOf(c)) }; };
  const iM = info(main), iN = near && near !== main ? info(near) : null;
  const go = t => {
    let ar = a && S.armies.includes(a) ? a : null;
    if (!ar && c0 && c0.owner === S.player) {
      const offs = S.offs.filter(o => o.st === 'serve' && o.f === S.player && o.city === c0.id && o.army == null).sort((p, q) => (q.lead + q.war) - (p.lead + p.war)).slice(0, 2);
      const tr = r100(Math.max(0, c0.troops - 1500));
      if (tr < 1000) { staffSay(`${c0.name}에 남은 병력이 ${fmt(c0.troops)}뿐이라 바로 나가기 어렵습니다. 「${t.name} 공격하자」 하시면 다른 성 병력까지 모아 회의하겠습니다.`); return; }
      ar = makeArmy(S.player, c0, offs, tr);
    }
    if (!ar) return;
    setDest(ar, CITY_HEX[t.id]); V.sel = { army: ar.id, hex: ar.q }; V.lastArmy = ar.id;
    focusHex(CITY_HEX[t.id], `${t.name} 진격`); refresh(); draw(); autosave();
    staffSay(`명 받았습니다. ${t.name}까지 진격합니다. 충성!`);
  };
  const html = `<b>${esc(who)}</b> 이겼습니다! 다음은 어디로 가시겠습니까?<ul class="log"><li><b>${esc(main.name)}</b>${cap ? ' (적의 도읍)' : ''} — ${iM.d}칸, 약 ${iM.m}달, 지금 병력만으로 승산 약 ${iM.pc}%</li>${iN ? `<li><b>${esc(near.name)}</b> (가까운 적성) — ${iN.d}칸, 약 ${iN.m}달, 승산 약 ${iN.pc}%</li>` : ''}</ul><span class="sc">「${esc(main.name)} 공격하자」 하시면 증원·기병·보급·연통까지 짠 작전 회의를 엽니다.</span>`;
  const choices = [{ t: `${main.name}까지 진격하라`, kw: 'ok', f: () => go(main) }];
  if (iN) choices.push({ t: `가까운 ${near.name}부터 쳐라`, f: () => go(near) });
  choices.push({ t: '작전 회의를 열어라', f: () => staffPlan({ kind: 'atk', city: main, def: defOf(main) }, a ? { field: a.id } : {}) });
  choices.push({ t: '멈추고 쉬어라', kw: 'no' });
  STAFF.lines.push({ title: '다음 수', html, say: `장군님, ${who} 이겼습니다. ${main.name}까지 진격하시겠습니까? 승산은 약 ${iM.pc}%입니다.`, choices });
}
/* 방금 보고한 싸움(어디·누구·몇 명·상대)을 기억: 「어디야」「몇 명 남았어」「증원 보내」「후퇴해」가 이 부대를 가리킴 (1227o) */
function placeOf(q) { let b = null, bd = 1e9; for (const c of S.cities) { const d = hdist(q, CITY_HEX[c.id]); if (d < bd) { bd = d; b = c; } } return b ? (bd === 0 ? b.name : `${b.name} 앞`) : '들판'; }
function setCtx(a, rep) { if (!a) return; const foeF = rep.af === S.player ? rep.df : rep.af, foeN = (rep.af === S.player ? rep.dn : rep.an)[0];
  STAFF.ctx = { id: a.id, q: a.q, where: rep.where || placeOf(a.q), lead: offById(a.offs[0])?.name || (a.bujang ? '부장' : a.label || '우리'), foe: `${F(foeF)?.n || '적'}${foeN ? ' ' + foeN : ''}`, t: Date.now() }; V.lastArmy = a.id; }
function ctxSay(c) { const a = S.armies.find(x => x.id === c.id); return `${c.where} ${c.lead} 부대${a ? `, ${fmt(a.troops)}명 남았습니다` : '는 흩어졌습니다'}. 상대는 ${c.foe}입니다.`; }
/* 1229o 총재 「들판에서 놀고 있는 군대, 한 번씩 물어봐줘 — 가까운 성으로 들여보내느냐고」. 전엔 「뭐 하면 돼?」 물을 때만(두 부대 이상) 나와 판에서 잘 안 떴음 → 두 달 넘게 노는 부대가 하나라도 있으면 석 달에 한 번 묶어서 여쭘 */
function idleArmies(mark) { // 들판에서 쉬는 우리 부대 (가는 곳 없음·우리 성 밖·적 가까이 아님·작전 중 아님·자동 수색 아님)
  const me = S.player, opIds = (S.staff?.armies) || [];
  const foeNear = a => S.armies.some(b => b.f !== me && atWar(me, b.f) && hdist(a.q, b.q) <= 2) || S.cities.some(c => c.owner && c.owner !== me && atWar(me, c.owner) && hdist(a.q, CITY_HEX[c.id]) <= 1);
  const out = [];
  for (const a of S.armies) { if (a.f !== me) continue;
    const rest = (a.dest == null || a.dest === a.q) && !(a.path && a.path.length) && cityAt(a.q)?.owner !== me && !(a.scout && a.auto) && !opIds.includes(a.id) && !foeNear(a);
    if (!rest) { if (mark) a.idle0 = null; continue; } if (a.idle0 == null) a.idle0 = S.turn; out.push(a); }
  return out;
}
function nearMine(a) { return fCities(S.player).slice().sort((x, y) => hdist(a.q, CITY_HEX[x.id]) - hdist(a.q, CITY_HEX[y.id]))[0]; }
function sendIdleHome(list) { let k = 0; const where = []; for (const a of list) { if (!S.armies.includes(a)) continue; const c = nearMine(a); if (c) { setDest(a, CITY_HEX[c.id]); a.idle0 = null; k++; where.push(`${a.label || '부대'}→${cname(c)}`); } } try { refresh(); autosave(); } catch (e) {} return k ? `명 받았습니다. ${k}개 부대를 가까운 성으로 들입니다. ${where.slice(0, 4).join(', ')}${where.length > 4 ? ' 등' : ''}.` : '장군님, 보낼 부대가 없습니다.'; }
/* 1229o 총재 「주변에 놀고 있는 병력 있니? 하면 대답하고 가까운 성으로 보내」 */
const IDLEQ = { list: null, t: 0 };
function idleVoice(h) {
  const ask = /(놀고|노는|쉬고|쉬는|놀아|빈둥|대기중|서있는|서성)/.test(h) && /(병력|부대|군대|군사|병사|애들|병들|군)/.test(h);
  const send = /(가까운성|성으로|성에|들여|불러들|귀환|복귀)/.test(h) && /(보내|올라가|올라간|들여|들어가|넣어|불러|돌려|가라|가게|와라)/.test(h);
  if (!ask && !(send && IDLEQ.list && Date.now() - IDLEQ.t < 120000)) return null;
  if (send && !(/(있니|있냐|있어\?*$|있나|있는지|몇|어디|누구)/.test(h) && !/(보내|들여)/.test(h))) {
    const list = ask || !IDLEQ.list ? idleArmies() : IDLEQ.list; IDLEQ.list = null; return sendIdleHome(list); }
  const all = idleArmies(); let list = all, pre = ''; const c = cityHits(h, S.cities)[0]?.c;
  const q0 = c ? CITY_HEX[c.id] : hexAtXY(V.cam.x, V.cam.y); if (c || /(주변|근처|여기|이쪽|화면)/.test(h)) { list = all.filter(a => hdist(a.q, q0) <= 12); if (!list.length && all.length) { list = all; pre = `${c ? cname(c) + ' 주변' : '이 근처'}에는 없고, 다른 곳에 `; } }
  list.sort((x, y) => hdist(x.q, q0) - hdist(y.q, q0));
  if (!list.length) return `장군님, ${c ? cname(c) + ' 주변' : /(주변|근처|여기)/.test(h) ? '이 근처' : '들판'}에 놀고 있는 우리 부대는 없습니다.`;
  IDLEQ.list = list; IDLEQ.t = Date.now(); focusHex(list[0].q, '쉬는 부대');
  const rows = list.slice(0, 4).map(a => `${a.label || offById(a.offs?.[0])?.name || '부대'} ${fmt(a.troops)}명(${placeOf(a.q)})`).join(', ');
  return `장군님, ${pre}놀고 있는 우리 부대 ${list.length}개입니다. ${rows}${list.length > 4 ? ' 등' : ''}. 가까운 성으로 들일까요? 「가까운 성으로 보내」라고 하십시오.`;
}
/* 1229z 총재 12/30 10:23 「들판에서 놀고 있는 병사들 파악해서 나한테 물어보는 거 아주 좋아. 참모가 스스로 판단해서 꼭 필요한 것들은 물어보고 허락받고」
   → 꼭 필요한 것만, 한 달에 하나: ① 적 대군이 다가오는 우리 성(가까운 성에서 절반 보내기) ② 쓰지 않고 쌓인 금(성마다 알맞은 일). 같은 건은 4·6달 쉼. */
function staffAdvise() {
  if (!S || S.over || STAFF.lines.length >= 2) return; const me = S.player, mine = fCities(me); if (!mine.length) return;
  const A = S.adv || (S.adv = {}), seen = q => !V.vis || V.vis[q];
  const foesNear = (x, d) => S.armies.filter(a => a.f !== me && atWar(a.f, me) && hdist(a.q, CITY_HEX[x.id]) <= d && seen(a.q));
  let worst = null;
  for (const c of mine) { if (A['t' + c.id] > S.turn - 4) continue; const fs = foesNear(c, 3), n = fs.reduce((t, a) => t + a.troops, 0);
    if (n >= 3000 && n > c.troops * 1.3) { const r = n / Math.max(1, c.troops); if (!worst || r > worst.r) worst = { c, n, r, q: fs.sort((p, q) => q.troops - p.troops)[0].q }; } }
  if (worst) { const c = worst.c; A['t' + c.id] = S.turn;
    const src = mine.filter(x => x !== c && x.troops >= 3000 && !foesNear(x, 3).length).sort((x, y) => hdist(CITY_HEX[x.id], CITY_HEX[c.id]) - hdist(CITY_HEX[y.id], CITY_HEX[c.id]))[0];
    const head = `장군님, <b>${esc(cname(c))}</b> 가까이에 적군 약 ${fmt(worst.n)}명이 와 있습니다. 성 안 병력은 ${fmt(c.troops)}명뿐입니다.`;
    if (src) { const amt = Math.max(1000, Math.floor(src.troops * .5 / 100) * 100);
      STAFF.lines.push({ title: '성이 위태롭습니다', focus: worst.q, html: `${head}<br><b>${esc(cname(src))}</b>에서 ${fmt(amt)}명을 보내 지킬까요?`, say: `장군님, ${cname(c)} 가까이에 적군 ${fmt(worst.n)}명이 왔습니다. ${cname(src)}에서 ${fmt(amt)}명을 보내 지킬까요?`,
        choices: [{ t: `${src.name}에서 ${fmt(amt)}명 보내라`, kw: 'ok', f: () => staffSay(window.HD_CMD.transfer(src.name, c.name, amt)) }, { t: '그대로 둬라', kw: 'no', f: () => {} }] }); }
    else STAFF.lines.push({ title: '성이 위태롭습니다', focus: worst.q, html: `${head}<br>보낼 만한 이웃 성이 없습니다. 징병이나 성벽 보수를 생각해 주십시오.`, say: `장군님, ${cname(c)} 가까이에 적군 ${fmt(worst.n)}명이 왔습니다. 보낼 만한 이웃 성이 없습니다.`, choices: [{ t: '알았다', kw: 'ok', f: () => {} }] });
    return; }
  const fa = F(me);
  if (fa.gold >= 4000 && !(A.g > S.turn - 6)) { A.g = S.turn;
    STAFF.lines.push({ title: '쌓인 금', html: `장군님, 창고에 금 ${fmt(fa.gold)}이 쓰이지 않고 쌓여 있습니다. 성마다 알맞은 일(개간·시장·성벽·징병)을 맡길까요?`, say: `장군님, 금 ${fmt(fa.gold)}이 쌓여 있습니다. 성마다 알맞은 일을 맡길까요?`,
      choices: [{ t: '성마다 알맞은 일을 하라', kw: 'ok', f: () => { const recs = new Map(); for (const c of fCities(me)) { const r = recFor(c); if (r) recs.set(c.id, r.a); } if (!recs.size) { staffSay('지금은 맡길 일이 없습니다.'); return; } const r = runDomestic(recs); staffSay('명 받았습니다. ' + ((r && r.ok) || []).join(', ') + '.'); } }, { t: '모아 두어라', kw: 'no', f: () => {} }] }); }
}
function idleAsk() {
  if (!S || S.over) return; const me = S.player, opIds = (S.staff?.armies) || [], mine = fCities(me); if (!mine.length) return;
  const idle = idleArmies(true).filter(a => S.turn - a.idle0 >= 2);
  if (!idle.length || S.idleAskT != null && S.turn - S.idleAskT < 3) return; S.idleAskT = S.turn;
  const near = nearMine;
  const rows = idle.slice(0, 6).map(a => { const c = near(a); return `<li><b>${esc(a.label || offById(a.offs?.[0])?.name || '우리 부대')}</b> ${fmt(a.troops)}명 — ${esc(placeOf(a.q))}에서 ${S.turn - a.idle0}달째 쉬는 중 → ${esc(c ? cname(c) : '?')}</li>`; }).join('');
  const n = idle.length, w = n === 1 ? iga(idle[0].label || '우리 부대') : `우리 부대 ${n}개가`;
  STAFF.lines.push({ title: '쉬는 부대', focus: idle[0].q, html: `장군님, 들판에서 ${w} 놀고 있습니다. 가까운 우리 성으로 들일까요?<ul>${rows}</ul><span class="sc">성 안에 들면 군량이 덜 들고 병이 돌지 않습니다.</span>`, say: `장군님, 들판에서 ${w} 놀고 있습니다. 가까운 성으로 들이겠습니다.`,
    choices: [{ t: '성으로 들여라', kw: 'ok', f: () => staffSay(sendIdleHome(idle)) }, { t: '그대로 둬라', kw: 'no', f: () => { for (const a of idle) a.idle0 = S.turn; } }] });
}
function staffFight(rep, a) {
  if (!S || rep.af !== S.player) return;
  setCtx(a, rep);
  if (!rep.captured && !rep.where && rep.aWin && rep.d1 < 250 && S.armies.includes(a)) nextMoveAsk(a, null, rep.df);
  const st = S.staff, mineStaff = st && (st.armies || []).includes(a.id);
  if (rep.captured) {
    const big = mineStaff || !!st?.tCity && rep.cityId === st.tCity;
    STAFF.lines.push({ capRep: rep, focus: rep.cityId ? CITY_HEX[rep.cityId] : rep.q, fx: 'big', title: '함락', html: `<b>장군님, ${esc(eul(rep.where))} 함락시켰습니다!</b> 장군님의 전략이 먹혔습니다. 축하드립니다. 충성!`, say: `장군님, ${eul(rep.where)} 함락시켰습니다. 장군님의 전략이 먹혔습니다. 축하드립니다. 충성!` });
    if (big && st) { st.tCity = null; if (st.reserve) st.reserve = null; }
    if (STAFF.dispo) { STAFF.lines.push(STAFF.dispo); STAFF.dispo = null; }
    const cc = rep.cityId && cityById(rep.cityId); if (cc && cc.owner === S.player) nextMoveAsk(null, cc, rep.df);
    return;
  }
  if (!mineStaff) return;
  if (st.quiet || st.lastTurn === S.turn) return;
  st.lastTurn = S.turn;
  st.start = st.start || {}; if (!st.start[a.id]) st.start[a.id] = rep.a0;
  if (!rep.aWin && a.troops < st.start[a.id] * .3 && S.armies.includes(a)) {
    const cx0 = STAFF.ctx; STAFF.lines.push({ title: '전황', focus: a.q, html: `장군님, <b>${esc(cx0.where)} ${esc(cx0.lead)} 부대</b>가 크게 꺾였습니다. <b>${fmt(a.troops)}명</b> 남았습니다. 상대는 ${esc(cx0.foe)}입니다. 물러나시겠습니까?`, say: `장군님, ${cx0.where} ${cx0.lead} 부대가 크게 꺾였습니다. ${fmt(a.troops)}명 남았습니다. 상대는 ${cx0.foe}입니다. 물러나시겠습니까?`,
      choices: [{ t: '가까운 성으로 물러나라', kw: 'no', f: () => { const c = nearestCity(S.player, a.q); if (c && S.armies.includes(a)) { a.dest = CITY_HEX[c.id]; a.path = findPath(a.q, a.dest) || []; aLog(a, '참모 건의·총재 허락', '보급이 끊겨 가까운 성으로 물러남'); st.armies = st.armies.filter(x => x !== a.id); } } }, { t: '끝까지 싸워라', kw: 'ok', f: () => { st.quiet = true; } }] });
    return;
  }
  const fire = rep.log.some(x => x.includes('화계') && rep.an.some(n => x.includes(n)));
  const lines = [];
  if (fire) lines.push('저희 화공이 먹혀서 적들이 지금 혼란에 빠졌습니다.');
  if (rep.where) lines.push(rep.aWin ? `${rep.where} 싸움은 이겼지만 성은 아직입니다. 적 수비 ${fmt(rep.d1)}명이 남아 있습니다.` : `${rep.where} 공격이 막혔습니다. 우리 병력 ${fmt(rep.a1)}이 남았습니다.`);
  else lines.push(rep.aWin ? `들판에서 적을 밀어붙였습니다. 적 ${fmt(rep.d1)}이 남았습니다.` : `적의 저항이 거셉니다. 우리 병력 ${fmt(rep.a1)}이 남았습니다.`);
  let choices = null;
  if (st.reserve && rep.d1 > 0) {
    const c = rep.cityId ? cityById(rep.cityId) : null;
    const their = c ? c.troops * (1.3 + c.def / 700) * myQ(c.owner) : rep.d1 * myQ(rep.df);
    const ours = S.armies.filter(x => st.armies.includes(x.id)).reduce((s, x) => s + x.troops, 0);
    const p0 = chance(ours * myQ(S.player), their), p1 = chance((ours + st.reserve.troops) * myQ(S.player), their);
    // 판단을 먼저 말하고 「오케이」만 받는다 (총사령관 「승률이 높으면 계속 치겠습니다, 그러면 나는 오케이」, 1227r)
    const back = () => { for (const x of S.armies.filter(x => st.armies.includes(x.id))) { const nc = nearestCity(S.player, x.q); if (nc) { x.dest = CITY_HEX[nc.id]; x.path = findPath(x.q, x.dest) || []; aLog(x, '작전', '작전을 거두어 가까운 성으로 돌아옴'); } } st.armies = []; };
    if (p1 - p0 >= 15 && p0 < 85) { lines.push(`다음 싸움 승산 ${p0}%, 증원하면 ${p1}%입니다. 증원군을 넣겠습니다.`); choices = [{ t: '증원군 투입', kw: 'ok', f: staffReinforce }, { t: '지금 병력으로 간다', kw: 'no' }]; }
    else if (p0 >= 45) { lines.push(`다음 싸움 승산 ${p0}%, 계속 치겠습니다!`); choices = [{ t: '계속 쳐라', kw: 'ok' }, { t: '증원군도 넣어라', kw: 'reinf', f: staffReinforce }]; }
    else { lines.push(`다음 싸움 승산 ${p0}%, 증원해도 ${p1}%입니다. 물러나겠습니다.`); choices = [{ t: '물러나라', kw: 'ok', f: back }, { t: '그래도 친다', kw: 'no' }]; }
  }
  // 싸움터 소식은 현장 지휘관이 이미 말함 → 참모는 되풀이하지 않고 할 일 한마디만 (1227r)
  STAFF.lines.push({ cityQ: rep.cityId, armyId: a.id, focus: rep.cityId ? CITY_HEX[rep.cityId] : rep.q ?? a.q, fx: rep.aWin ? 'small' : null, title: '전황', html: lines.map(esc).join('<br>'), say: choices ? lines[lines.length - 1] : '', quiet: !choices, choices });
}

/* ───── 축하: 함성·빵빠레·꽃가루 ───── */
function fanfare(big) {
  if (!V.sound) return;
  try {
    const ac = V.ac || (V.ac = new (window.AudioContext || window.webkitAudioContext)());
    const notes = big ? [[523, 0, .16], [659, .16, .16], [784, .32, .16], [1047, .48, .7], [784, .9, .14], [1047, 1.04, .9]] : [[784, 0, .14], [1047, .16, .45]];
    for (const [fq, t0, d] of notes) {
      for (const det of [0, 4, -4]) {
        const t = ac.currentTime + .05 + t0, o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter();
        o.type = 'sawtooth'; o.frequency.value = fq + det; lp.type = 'lowpass'; lp.frequency.value = 2400;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.09, t + .03); g.gain.setValueAtTime(.09, t + d * .7); g.gain.exponentialRampToValueAtTime(.001, t + d);
        o.connect(lp).connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .05);
      }
    }
  } catch (e) {}
}
function celebrate(big) {
  fanfare(big);
  if (!big) { toast('승전!'); return; }
  const el = $('cheer'); if (!el) return;
  el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
  const cv = $('confetti'), ctx = cv.getContext('2d'); cv.width = innerWidth; cv.height = innerHeight;
  const P = Array.from({ length: 140 }, () => ({ x: Math.random() * cv.width, y: -20 - Math.random() * cv.height * .5, vx: (Math.random() - .5) * 3, vy: 2 + Math.random() * 4, r: Math.random() * 6, c: ['#ffd56a', '#2f7bff', '#ffffff', '#7fb0ff', '#f4e3b5'][(Math.random() * 5) | 0], a: Math.random() * 6 }));
  const t0 = performance.now();
  const step = t => {
    ctx.clearRect(0, 0, cv.width, cv.height);
    for (const p of P) { p.x += p.vx; p.y += p.vy; p.a += .15; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.fillRect(-4, -2, 8 + p.r, 4); ctx.restore(); }
    if (t - t0 < 2600) requestAnimationFrame(step); else ctx.clearRect(0, 0, cv.width, cv.height);
  };
  requestAnimationFrame(step);
}

$('mic').onclick = () => micClick();
$('staffBtn').onclick = () => { boxHome(); staffOpen('rep'); };

/* ───── 참모 2단계: 처음부터 끝까지 말로 ───── */
function btnLabel(b) {
  if (b.dataset.s) { const h = b.closest('.card')?.querySelector('h3')?.textContent || ''; return (h.replace(/\(시험판\)\s*/, '') + (b.dataset.f ? ' ' + b.textContent : '')).trim(); }
  const x = b.querySelector('b'); return (x ? x.textContent : b.textContent).replace(/[🎙●⚔🔥★👑]/g, '').replace(/\s+/g, ' ').trim();
}
/* 메뉴 명령을 말로 (1230f, 총재 「마우스에 손이 안 가게」): 명령 이름을 말하면 그 명령. exact=이름이 통째로 들어 있을 때만 */
const cmdCore = n => nrm(String(n).replace(/^[^가-힣A-Za-z0-9]+/, '').replace(/\(.*?\)/g, '').replace(/→.*/, '').replace(/(하기|보기|켜기|끄기|부르기|들이기)$/, ''));
function cmdVoice(t, exact) {
  if (!S) return null; const h = nrm(t); let best = null, bs = 0;
  for (const c of CMDS()) { const core = cmdCore(c.n); if (core.length < 2) continue;
    if (h.includes(core) && core.length >= (exact ? 5 : 2)) { const s = 10 + core.length; if (s > bs) { bs = s; best = c; } continue; }
    if (exact) continue;
    const toks = String(c.n).replace(/^[^가-힣A-Za-z0-9]+/, '').replace(/\(.*?\)/g, '').replace(/→.*/, '').split(/[\s·,/]+/).map(x => nrm(x).replace(/(으로|에서|에게|을|를|이|가|은|는|의|기)$/, '')).filter(x => x.length >= 2);
    const hit = toks.filter(k => h.includes(k)).length; if (toks.length && hit >= Math.max(2, Math.ceil(toks.length * .6))) { const s = hit * 2 + hit / toks.length; if (s > bs) { bs = s; best = c; } } }
  return best;
}
function voiceOpts(root, sel) { return [...root.querySelectorAll(sel)].filter(b => !b.disabled && b.offsetParent !== null && !b.classList.contains('micIn')).map(b => ({ b, label: btnLabel(b) })).filter(x => x.label); }
function titleOpts() { return voiceOpts($('title'), '[data-s], #bLoad, #bMy'); }
function optsSay(opts) {
  if (!opts.length) return '';
  if (opts.length === 1) { const L = opts[0].label, c = L.charCodeAt(L.length - 1); const jong = c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28; return ` 「${L}」${jong ? '이라고' : '라고'} 말씀하십시오.`; }
  return ' ' + opts.slice(0, 3).map(o => `「${o.label}」`).join(', ') + (opts.length > 3 ? ' 등' : '') + ' 가운데 말씀하십시오. 첫째 것은 「오케이」면 됩니다.';
}
const NUMW = [/1번|첫번|첫째|첫번째|일번|하나|^1$|^일$/, /2번|두번째|둘째|이번째|둘|^2$/, /3번|세번째|셋째|삼번|셋|^3$|^삼$/, /4번|네번째|넷째|사번|넷|^4$|^사$/, /5번|다섯/, /6번|여섯/, /7번|일곱/];
const norm = s => String(s).replace(/\s+/g, '').toLowerCase();
function pickByVoice(t, opts) {
  if (!opts.length) return null; const tl = t.toLowerCase();
  const L = [[/에이안|a안|에이/, 'a'], [/비안|b안|삐안/, 'b'], [/씨안|시안|c안/, 'c']];
  for (const [re, ch] of L) if (re.test(tl)) { const o = opts.find(x => norm(x.label).startsWith(ch + '안')); if (o) return o; }
  let best = null, bs = 0, tie = false;
  const tokOf = o => o.label.split(/[\s·,()「」—\-\/:!?…]+/).map(x => x.replace(/(으로|에서|을|를|이|가|은|는)$/, '')).filter(x => x.length >= 2 && !/^\d+$/.test(x));
  const cnt = {}; for (const o of opts) for (const k of new Set(tokOf(o).map(norm))) cnt[k] = (cnt[k] || 0) + 1;
  const near = k => { if (k.length < 3) return false; for (let i = 0; i + k.length <= tl.length; i++) { let d = 0; for (let j = 0; j < k.length && d < 2; j++) if (tl[i + j] !== k[j]) d++; if (d < 2) return true; } return false; }; // 한 글자 틀림 (중원군→증원군)
  for (const o of opts) {
    const toks = tokOf(o);
    let s = 0; for (const k0 of toks) { const k = norm(k0), w = cnt[k] > 1 ? 0.1 : k.length; if (tl.includes(k)) s += w; else if (near(k)) s += w - 1; }
    if (norm(o.label).length >= 2 && tl.includes(norm(o.label))) s += 5;
    if (s > bs) { bs = s; best = o; tie = false; } else if (s && s === bs) tie = true;
  }
  if (best && !tie) return best;
  for (let i = 0; i < NUMW.length && i < opts.length; i++) if (NUMW[i].test(t) && !/이번달/.test(t)) return opts[i];
  return tie ? 'amb' : null;
}
// Claude 판에서는 알아듣지 못한 말을 Claude에게 뜻으로 물어본다 (보는 분의 Claude 사용량, 추가 비용 없음). 홈페이지판은 없음
let SAMPLE; (async () => { try { SAMPLE = window.claude?.use ? await window.claude.use('sample') : null; } catch (e) { SAMPLE = null; } })();
async function askClaude(heard, opts) {
  if (!SAMPLE || !opts.length || STAFF.asking) return false;
  STAFF.asking = true; toast('참모가 뜻을 헤아리는 중…');
  try {
    const q = `게임 「동해천하」에서 총사령관이 음성으로 한 말을 아래 선택지 중 하나로 고른다. 말: "${heard.slice(0, 80)}"\n선택지:\n${opts.map((o, i) => `${i}: ${o.label}`).join('\n')}\n뜻이 분명히 하나에 맞으면 그 번호, 아니면 -1. JSON만: {"pick":번호}`;
    const r = await SAMPLE.json(q, { modelTier: 'default' });
    const i = r && Number.isInteger(r.pick) ? r.pick : -1;
    if (i >= 0 && i < opts.length && $('modal').classList.contains('on')) { const n0 = modalN; opts[i].b.click(); if (modalN !== n0 || !$('modal').classList.contains('on')) { const a = STAFF.ack = ackLine(); setTimeout(() => { if (STAFF.ack === a) { STAFF.ack = null; staffSay(a); } }, 700); } return true; }
  } catch (e) { if (e && e.code === 'not_granted') SAMPLE = null; }
  finally { STAFF.asking = false; }
  return false;
}
function askAgain(heard, opts, amb, extra) {
  if (SAMPLE && opts && opts.length && !extra) { askClaude(heard, opts).then(ok => { if (!ok) askAgain2(heard, opts, amb, extra); }); return; }
  askAgain2(heard, opts, amb, extra);
}
function askAgain2(heard, opts, amb, extra) {
  STAFF.missT = Date.now(); STAFF.miss = { h: nrm(heard), raw: String(heard || ''), t: Date.now() };
  // 못 알아들으면 길게 다시 읽지 않는다: 「예?」 한마디 + 화면 글. 다시 듣고 싶으면 「말해 봐」
  toast(`「${heard}」 — ${amb ? '여러 가지에 걸립니다. 조금 더 말씀해 주십시오' : '못 알아들었습니다'} (「말해 봐」 하시면 다시 읽습니다)`, 4000);
  if (S && !$('modal').classList.contains('on') && !$('title').classList.contains('on')) { const pk = showHints(heard); staffSay(`예? 혹시 「${pk[0]}」 말씀이십니까?`); return; }
  if (!STAFF.keep && extra) staffSay(extra); else staffSay(amb ? '어느 것 말씀이십니까?' : '예?');
}
function modalSummary() {
  const m = $('mbox'); const h = m.querySelector('h2')?.textContent || '', res = m.querySelector('.res')?.textContent || '';
  const p = [...m.querySelectorAll('p')].map(x => x.textContent).find(x => x.length > 8) || '';
  let s = h.replace(/[?!.。]+$/, ''); if (res) { const sides = [...m.querySelectorAll('.side')].map(x => x.querySelector('b')?.textContent + ' ' + (x.querySelectorAll('.sc')[1]?.textContent || '').replace('→', '명에서') + '명'); s += `. ${res.replace(/[!…]/g, '')}. ${sides.join(', ')}`; }
  else if (p) s += '. ' + firstSent(p, 60);
  return s;
}
// 참모 말은 짧게: 결론 한두 문장만 말하고 나머지는 화면 글로
function firstSent(t, max) { t = String(t || '').trim(); const m = t.match(/^.+?[.!?。](\s|$)/); let f = m ? m[0].trim() : t; if (f.length > max) f = f.slice(0, max).replace(/\s\S*$/, '') + '…'; return f; }
function sayShort(t) { t = String(t || '').replace(/<[^>]+>/g, '').trim(); const parts = t.match(/(?:[^.!?。]|\.(?=\d))+[.!?。]?/g) || [t]; let out = parts[0].trim(); if (out.length < 14 && parts[1]) out += ' ' + parts[1].trim(); if (out.length > 70) out = firstSent(out, 66); return out.replace(/\s*충성!?$/, '').trim() || out; }
function shortSay(t) { t = String(t || ''); if (t.length <= 90) return t; const parts = t.match(/(?:[^.!?。]|\.(?=\d))+[.!?。]?/g) || [t]; let out = ''; for (const x of parts) { if ((out + x).length > 90 && out) break; out += x; } return out.trim(); }
function voiceModal() {
  if (V.curEv?.voFile && !V.curEv.voPlayed && V.voice) { const ev = V.curEv; ev.voPlayed = 1; try { speechSynthesis.cancel(); } catch (e) {} const id = STAFF.sayId = (STAFF.sayId || 0) + 1; STAFF.speaking = true; const box = $('mbox').firstElementChild; voPlay(ev.voFile, id).then(ok => { if (id !== STAFF.sayId) return; STAFF.speaking = false; if (!ok) { if (ev.liveSeq && !ev.liveDone) { ev.liveDone = 1; radioPlay(ev.liveSeq, null, null); } else voiceModal(); return; } if (STAFF.keep) autoShut(box); }); return; }
  if (V.curEv?.liveSeq && !V.curEv.liveDone) { const ev = V.curEv; ev.liveDone = 1; setTimeout(() => { if ($('modal').classList.contains('on') && V.curEv === ev) radioPlay(ev.liveSeq, null, null); }, 500); return; } /* 1230r */
  let say = V.modalSay, ask = V.modalAsk; V.modalSay = null; V.modalAsk = false;
  if (STAFF.ack && V.voice && $('modal').classList.contains('on')) { say = STAFF.ack + ' ' + (say || modalSummary()); STAFF.ack = null; }
  if (!V.voice || !$('modal').classList.contains('on')) return;
  if (V.curEv?.kings?.length && !V.curEv.kingsSaid) { // 왕의 한마디를 왕 목소리로 먼저 (창을 닫으면 멈춤)
    const ev = V.curEv; ev.kingsSaid = 1; const ks = [...ev.kings];
    const go = () => { if (V.curEv !== ev || !$('modal').classList.contains('on')) return; const k = ks.shift(); if (!k) { V.modalSay = say; V.modalAsk = ask; voiceModal(); return; } staffSay(k.t, { voice: k.v || 'M1' }).then(() => setTimeout(go, 250)); };
    go(); return;
  }
  V.modalRest = null;
  if (V.curEv?.silent) return; // 1230o 장면이 스스로 읽음
  if (V.radioSeq && $('mbox').querySelector('.bt')) { const rs = V.radioSeq, fs = V.fieldSay; V.radioSeq = V.fieldSay = null; setTimeout(() => { if ($('modal').classList.contains('on')) radioPlay(rs, fs, null); }, 700); return; } // 1230l 라디오 장면
  if (V.curEv?.sayFull && say) { const box = $('mbox').firstElementChild; staffSay(say, { full: true, voice: 'M5' }).then(() => { if (!V.curEv?.keepOpen) autoShut(box); }); return; } // 1230k 게임 플레이 추천: 줄이지 않고 끝까지
  if (STAFF.keep) { const full = PACE.v === 'normal' ? (modalFull().length > (say || '').length ? modalFull() : say) || modalSummary() : say || modalSummary(); let first = PACE.v === 'normal' ? full : sayShort(full); // 총사령관 「말이 너무 길어, 오케이로 끝내자」 (1227m): 한 문장 + 「오케이?」, 나머지는 「자세히」
    { const rest = full.slice(full.indexOf(first.replace(/…$/, '')) + first.replace(/…$/, '').length).trim(); if (rest.length > 10) V.modalRest = rest; }
    const ops = voiceOpts($('mbox'), '[data-m]'), hasOk = !!$('mbox').querySelector('[data-kw="ok"]');
    const txt = first; /* 녹화5: 「오케이?」 꼬리 빼고 보고만 */ if ($('mbox').querySelector('.bt')) { const fs = V.fieldSay, rs = V.radioSeq; V.fieldSay = null; V.radioSeq = null; setTimeout(() => { if (!$('modal').classList.contains('on')) return; if (rs) radioPlay(rs, fs, null); else staffSay(fs || txt, { field: true }); }, rs ? 900 : 2800); } else { const box = $('mbox').firstElementChild; const core = s => s.replace(/^[^가-힣A-Za-z0-9]+/, '').replace(/\s*[(:—].*$/, '').slice(0, 4); const tail = ops.length >= 2 && !/[?？]\s*$/.test(txt) && !ops.slice(0, 3).some(o => core(o.label).length >= 2 && full.includes(core(o.label))) ? optsSay(ops).replace(/ 첫째 것은.*$/, '') : ''; /* 1230n 화면을 안 봐도(헤드셋) 고를 말을 알 수 있게: 묻는 말이 잘렸으면 다 읽고, 고를 말이 없으면 붙임 */ const said = tail || (/[?？]/.test(full) && !/[?？]/.test(txt) && ops.length >= 2) ? (full.length <= 160 ? full : txt) : txt; staffSay(said + tail, { full: PACE.v === 'normal' || said !== txt || !!tail }).then(() => autoShut(box)); } }
  else if (say) { const f1 = sayShort(say); const rest = say.slice(say.indexOf(f1.replace(/…$/, '')) + f1.replace(/…$/, '').length).trim(); if (rest.length > 10) V.modalRest = rest; staffSay(f1).then(() => { if (ask) autoListen(); }); }
}
// 고를 것이 없는 알림은 말이 끝나면 저절로 닫고 진행 (녹화5 「다가왔습니다 하고 끝나면 돼, 오케이 안 해도」)
function autoShut(box, n = 0) {
  const mb = $('mbox'); if (!V.voice || !$('modal').classList.contains('on') || mb.firstElementChild !== box) return;
  const bs = [...mb.querySelectorAll('[data-m]')].filter(b => b.offsetParent); if (bs.length > 1 || mb.querySelector('.bt,input,select,textarea,#gwanCv')) return;
  if (STAFF.speaking && n < 40) { setTimeout(() => autoShut(box, n + 1), 500); return; }
  setTimeout(() => { if ($('modal').classList.contains('on') && mb.firstElementChild === box && !STAFF.speaking) { const b = mb.querySelector('[data-m]'); if (b) b.click(); } }, 900);
}
// 마이크를 켜면 참모가 먼저 말을 건다
function voiceKick() {
  if ($('title').classList.contains('on')) { staffSay('첫째, 계백 이야기. 둘째, 충무공 출정. 셋째, 삼한 출정. 어느 이야기로 하시겠습니까?', { voice: 'M5' }); return; } // 녹화7: 짧게, 이야기꾼 목소리(녹음 파일 narr_title 있으면 그것)
  if ($('modal').classList.contains('on')) { V.modalSay = null; voiceModal(); return; }
  if (S && !V.busy && !S.over) staffCouncil();
}
/* 내정 회의: 성마다 하나씩 건의 → 답 → 복명 → 실행 */
const ACTN = { recruit: '징병', agri: '개간', comm: '상업', wall: '성벽 보수' };
const ACTK = { recruit: 'lead', agri: 'int', comm: 'pol', wall: 'pol' };
function idleIn(c) { return S.offs.filter(o => o.st === 'serve' && o.f === S.player && o.city === c.id && o.army == null && !o.done); }
function recFor(c) {
  const idle = idleIn(c); if (!idle.length) return null;
  const fa = F(S.player), th = findThreat();
  let a, why;
  if (th && th.city.id === c.id && c.def < 700 && fa.gold >= 60) { a = 'wall'; why = `${F(th.army.f).n}군이 이 성으로 오고 있어 성벽부터 높여야 합니다`; }
  else if (foodLow() && fa.gold >= 60) { a = 'agri'; why = fa.food <= 0 ? '군량이 바닥나 병사들이 굶고 있어 농사부터 늘려야 합니다' : `군량이 ${koCnt(foodOutlook(S.player).months)} 달 뒤 바닥나 농사부터 늘려야 합니다`; }
  else if (c.troops < 15000 && fa.food >= 4000 && fa.gold >= 120) { a = 'recruit'; why = `병력이 ${fmt(c.troops)}뿐이라 군사를 더 모아야 합니다`; }
  else if (fa.gold < 60) return null;
  else if (c.agri <= c.comm) { a = 'agri'; why = `농업(${c.agri})이 상업보다 낮아 군량을 늘려야 합니다`; }
  else { a = 'comm'; why = `상업(${c.comm})을 키우면 금이 늘어납니다`; }
  const o = idle.slice().sort((x, y) => y[ACTK[a]] - x[ACTK[a]])[0];
  return { a, o, why };
}
function doAct(c, a, o) { undoMark(`${c.name} ${ACTN[a] || a}`); const m = a === 'recruit' ? doRecruit(c, o) : a === 'wall' ? doWall(c, o) : doDevelop(c, o, a); toast(m); refresh(); autosave(); return m; }
function staffCouncil(auto, all) {
  if (!S || S.over || V.busy || STAFF.council) return;
  // 기본은 예전처럼 성마다 하나씩 여쭙는다. 한 화면 모음은 「한꺼번에 보여 줘」·메뉴에서만
  if (auto || all) { if (!councilAll(auto)) { STAFF.council = { q: [], done: [] }; councilNext(); } }
  else if (feudalAsk()) { /* 제후국 창이 먼저 */ }
  else if (!foodAlarm()) { const sp = deleRun(); STAFF.council = { q: sp ?? fCities(S.player).map(c => c.id), done: [] }; councilNext(); }
  showEvents();
}
function councilNext() {
  const C = STAFF.council; if (!C) return;
  while (C.q.length) {
    const c = cityById(C.q.shift()); if (!c || c.owner !== S.player) continue;
    const r = recFor(c); if (!r) continue;
    if (C.auto) { const m = doAct(c, r.a, r.o); C.done.push(`${c.name} ${ACTN[r.a]}`); continue; }
    focusHex(CITY_HEX[c.id], c.name);
    const fa = F(S.player);
    const alts = ['recruit', 'agri', 'comm', 'wall'].filter(x => x !== r.a);
    staffCard('내정 — ' + c.name, `장군님, <b>${esc(cname(c))}</b>입니다. 병력 ${fmt(c.troops)}, 농업 ${c.agri}, 상업 ${c.comm}, 성벽 ${c.def}. 나라 금 ${fmt(fa.gold)}, 군량 ${fmt(fa.food)}.<br>${esc(r.why)}. <b>${esc(r.o.name)}</b>에게 <b>${eul(ACTN[r.a])}</b> 맡기기를 건의합니다.`,
      `장군님, ${cname(c)}입니다. ${r.why}. ${r.o.name}에게 ${eul(ACTN[r.a])} 맡기기를 건의합니다. 그렇게 할까요?`, [
      { t: `그렇게 해 (${ACTN[r.a]})`, kw: 'ok', f: () => { const m = doAct(c, r.a, r.o); STAFF.ack = '명 받았습니다. ' + m.split('(')[0] + '.'; councilNext(); } },
      ...alts.map(x => ({ t: eul(ACTN[x]) + ' 해라', f: () => { const o = idleIn(c).sort((p, q) => q[ACTK[x]] - p[ACTK[x]])[0]; if (o) { const m = doAct(c, x, o); STAFF.ack = '명 받았습니다. ' + m.split('(')[0] + '.'; } councilNext(); } })),
      { t: '알아서 해', kw: 'auto', f: () => { doAct(c, r.a, r.o); C.auto = true; STAFF.ack = '명 받았습니다. 나머지도 건의대로 처리하겠습니다.'; councilNext(); } },
      { t: '이 성은 건너뛰어', f: () => councilNext() },
      { t: '그만', kw: 'no', f: () => { STAFF.council = null; STAFF.ack = null; } },
    ]);
    EV[EV.length - 1].cityId = c.id;
    EV[EV.length - 1].opine = () => ({ pick: 0, why: r.why, risk: r.a === 'recruit' ? '징병하면 군량 1,500이 들고 농업이 조금 떨어집니다' : '' });
    return;
  }
  const done = C.done; STAFF.council = null;
  const th = findThreat(), w = weakestTarget();
  const head = done.length ? `${eul(done.join(', '))} 마쳤습니다. ` : '이번 달 성마다 할 일을 마쳤습니다. ';
  let tail = th ? `다만 ${F(th.army.f).n}군 ${fmt(th.army.troops)}이 ${cname(th.city)} 쪽으로 오고 있습니다. ` : w ? `가장 약한 적성은 ${cname(w.city)}(수비 ${fmt(w.city.troops)})입니다. ` : '';
  if (tail && tail === STAFF.lastTail) tail = ''; else if (tail) { STAFF.lastTail = tail; if (th) focusHex(th.army.q, `${F(th.army.f).n}군 ${fmt(th.army.troops)}`); else focusHex(CITY_HEX[w.city.id], w.city.name); }
  staffCard('이번 달 마무리', `장군님, ${esc(head)}${esc(tail)}다음 달로 넘길까요?`, `장군님, ${head}${tail}다음 달로 넘길까요?`, [
    { t: '다음 달로 넘겨라', kw: 'next', f: () => { STAFF.ack = null; setTimeout(() => endTurn(), 450); } },
    ...(th ? [{ t: '막을 대책을 말해라', kw: 'ask', f: () => { staffReport(true); } }] : []),
    ...(w ? [{ t: '그곳을 칠 계획을 세워라', kw: 'atk', f: () => { staffAttack(); } }] : []),
    { t: '잠깐, 내가 보겠다', kw: 'no', f: () => { staffSay('알겠습니다. 성 이름이나 장수 이름을 말씀하시면 그곳을 열겠습니다. 「회의」라고 하시면 다시 여쭙겠습니다.'); } },
  ]);
}
function councilAuto() { if (STAFF.keep && S && !S.over && !V.busy && !$('title').classList.contains('on')) setTimeout(() => { if (!$('modal').classList.contains('on') && !V.busy) staffCouncil(); }, 700); }

/* ───── 전투 소리 (직접 합성: 검 부딪침·함성·북·말발굽·불) ───── */
V.sfx = (() => { try { return localStorage.getItem('donghae_sfx') !== '0'; } catch (e) { return true; } })();
function sfxGain() { AC = AC || new AudioContext(); if (AC.state === 'suspended') AC.resume(); const g = AC.createGain(); g.gain.value = (STAFF.keep ? .25 : 1) * .9; g.connect(AC.destination); return g; }
function noiseBuf(sec) { const n = Math.floor(AC.sampleRate * sec), b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return b; }
function clang(out, t, pitch) { // 「칭」: 쇠와 쇠가 부딪치는 높은 울림
  for (const [f, a, dec] of [[pitch, .22, .35], [pitch * 2.76, .12, .22], [pitch * 5.4, .07, .12], [pitch * 1.51, .1, .28]]) {
    const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = f * (1 + (Math.random() - .5) * .02);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + .003); g.gain.exponentialRampToValueAtTime(.0008, t + dec); o.connect(g).connect(out); o.start(t); o.stop(t + dec + .05);
  }
  const s = AC.createBufferSource(), bp = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noiseBuf(.06); bp.type = 'bandpass'; bp.frequency.value = 5200; bp.Q.value = 2;
  g.gain.setValueAtTime(.35, t); g.gain.exponentialRampToValueAtTime(.001, t + .05); s.connect(bp).connect(g).connect(out); s.start(t);
}
function roar(out, t, dur) { // 함성
  const s = AC.createBufferSource(), lp = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noiseBuf(dur); lp.type = 'bandpass'; lp.frequency.value = 700; lp.Q.value = .7;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.25, t + .4); g.gain.linearRampToValueAtTime(.18, t + dur * .7); g.gain.linearRampToValueAtTime(0, t + dur); s.connect(lp).connect(g).connect(out); s.start(t);
  for (const f of [140, 178, 212, 251]) { const o = AC.createOscillator(), og = AC.createGain(), lf = AC.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.12, t + dur * .6); lf.type = 'lowpass'; lf.frequency.value = 900; og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(.035, t + .5); og.gain.linearRampToValueAtTime(0, t + dur); o.connect(lf).connect(og).connect(out); o.start(t); o.stop(t + dur + .1); }
}
function hoof(out, t) { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(60, t + .07); g.gain.setValueAtTime(.3, t); g.gain.exponentialRampToValueAtTime(.001, t + .09); o.connect(g).connect(out); o.start(t); o.stop(t + .1); }
function fireSnd(out, t, dur) { for (let i = 0; i < dur * 22; i++) { const s = AC.createBufferSource(), hp = AC.createBiquadFilter(), g = AC.createGain(), tt = t + Math.random() * dur; s.buffer = noiseBuf(.02); hp.type = 'highpass'; hp.frequency.value = 1800 + Math.random() * 2500; g.gain.value = .08 + Math.random() * .15; s.connect(hp).connect(g).connect(out); s.start(tt); }
  const s = AC.createBufferSource(), lp = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noiseBuf(dur); lp.type = 'lowpass'; lp.frequency.value = 400; g.gain.setValueAtTime(.12, t); g.gain.linearRampToValueAtTime(0, t + dur); s.connect(lp).connect(g).connect(out); s.start(t); }
function battleSfx(r) {
  if (!V.sfx) return;
  try {
    const out = sfxGain(), t = AC.currentTime + .05;
    drum();
    roar(out, t + .1, 2.4);
    const cav = [...(r.an || []), ...(r.dn || [])].some(n => { const o = S.offs.find(x => x.name === n); return o && o.sk === '기마'; });
    if (cav) for (let i = 0; i < 14; i++) hoof(out, t + .05 + i * .13 + (i % 2) * .04);
    let k = t + 1.0; for (let i = 0; i < 9; i++) { clang(out, k, 1900 + Math.random() * 900); k += .12 + Math.random() * .22; }
    if ((r.log || []).some(x => x.includes('화계'))) fireSnd(out, t + 1.2, 1.8);
  } catch (e) {}
}
function sfxUI() { const b = $('sfxBtn'); if (b) { b.textContent = V.sfx ? '🔊' : '🔇'; b.title = V.sfx ? '전투 소리 끄기' : '전투 소리 켜기'; } }
(() => { const bar = $('legend'); if (bar && !$('sfxBtn')) { const b = document.createElement('button'); b.id = 'sfxBtn'; bar.appendChild(b); b.onclick = () => { V.sfx = !V.sfx; try { localStorage.setItem('donghae_sfx', V.sfx ? '1' : '0'); } catch (e) {} sfxUI(); toast(V.sfx ? '전투 소리를 켭니다' : '전투 소리를 끕니다'); }; } sfxUI(); })();

/* ───── 나라가 커 가는 모습: 단계·칭호, 처음과 지금, 새로 얻은 땅 물들이기 ───── */
const STAGES = [[0, '작은 나라'], [5, '해상 왕국'], [9, '바다의 제국'], [16, '동해의 대제국'], [31, '천하']];
function stageOf(n) { let s = 0; STAGES.forEach(([m], i) => { if (n >= m) s = i; }); return s; }
function landOf(f) { let n = 0; for (let i = 0; i < N; i++) if (S.tOwn[i] === f) n++; return n; }
function growthStart() { if (!S.grow) S.grow = { c0: fCities(S.player).length, l0: landOf(S.player), st: stageOf(fCities(S.player).length), y0: S.year, m0: S.month }; }
function growthCheck() {
  if (!S || S.over) return; growthStart();
  const n = fCities(S.player).length, st = stageOf(n), G = S.grow;
  if (st > G.st) {
    G.st = st; const l = landOf(S.player), me = F(S.player);
    evq(`나라가 커졌습니다 — ${me.n}, ${STAGES[st][1]}`, `<div class="quote" style="border-color:${me.c}"><b>${G.y0}년 ${G.m0}월</b> 성 ${G.c0}곳 · 땅 ${G.l0}칸<br>→ <b>${S.year}년 ${S.month}월</b> 성 <b>${n}</b>곳 · 땅 <b>${l}</b>칸 (처음의 ${(l / Math.max(1, G.l0)).toFixed(1)}배)</div><p>${me.n}의 깃발이 닿는 곳이 넓어졌습니다. 이제 나라의 이름은 <b>「${STAGES[st][1]}」</b>입니다.</p>`);
    EV[EV.length - 1].say = `장군님, 나라가 커졌습니다. 성 ${n}곳, 땅은 처음의 ${(l / Math.max(1, G.l0)).toFixed(1)}배입니다. 이제 ${STAGES[st][1]}입니다.`; EV[EV.length - 1].fx = 'big';
  }
}
function paintStart(prev) {
  if (!prev) return; const P = []; for (let i = 0; i < N; i++) if (S.tOwn[i] === S.player && prev[i] !== S.player && T[i] >= 2) P.push(i);
  if (!P.length) return; V.paint = P; V.paintT0 = performance.now(); centerOn(P[P.length >> 1]);
  const tick = () => { req(); if (V.paint && performance.now() - V.paintT0 < 2200) requestAnimationFrame(tick); else { V.paint = null; req(); } }; tick();
}
function drawPaint() {
  if (!V.paint) return; const t = (performance.now() - V.paintT0) / 2200; if (t >= 1) return;
  const c0 = V.paint[0], col = F(S.player).c;
  for (const i of V.paint) {
    const d = Math.hypot(cx(i) - cx(c0), cy(i) - cy(c0)) / (R * 12), u = Math.max(0, Math.min(1, (t * 1.6 - d)));
    if (u <= 0) continue; ctx.globalAlpha = .85 * (1 - u) + .15; ctx.fillStyle = col; hexPath(ctx, cx(i), cy(i), R * (.6 + .4 * u)); ctx.fill();
    ctx.globalAlpha = (1 - u); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/* ───── 전투 장면 (2~3초): 돌격·칼 부딪침·불화살·성문 깨기 ───── */
function battleScene(r, win) {
  if (window.HDBattleScene && $('bscene')) { try { return HDBattleScene.draw($('bscene'), r, win, { ca: F(r.af).c, cd: r.df ? F(r.df).c : '#888', na: F(r.af).n, nd: r.df ? F(r.df).n : '수비군', ter: r.q != null ? T[r.q] : null, fast: !!(V.fast || PACE.v === 'fast') }); } catch (e) {} } // 장소별 장면 (그래픽 스레드 bscene.js, 1228k)
  const cv2 = $('bscene'); if (!cv2) return;
  const W = cv2.clientWidth || 320, H = 150, d = Math.min(2, devicePixelRatio || 1); cv2.width = W * d; cv2.height = H * d;
  const g = cv2.getContext('2d'); g.scale(d, d);
  const ca = F(r.af).c, cd = r.df ? F(r.df).c : '#888', city = !!r.where, fire = (r.log || []).some(x => x.includes('화계'));
  const aWon = r.aWin || r.captured, T0 = performance.now(), DUR = 2700;
  const nA = Math.min(14, 4 + Math.round(Math.sqrt(r.a0 / 600))), nD = Math.min(14, 4 + Math.round(Math.sqrt(r.d0 / 600)));
  const sparks = [];
  const man = (x, y, col, dir, swing) => { // 한 사람: 투구·몸·창
    g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(x, y + 9, 6, 2, 0, 0, 7); g.fill();
    g.fillStyle = col; g.fillRect(x - 4, y - 6, 8, 13);
    g.fillStyle = '#e8c9a0'; g.beginPath(); g.arc(x, y - 9, 3.6, 0, 7); g.fill();
    g.fillStyle = '#2a2016'; g.beginPath(); g.arc(x, y - 10.5, 4, Math.PI, 0); g.fill();
    g.strokeStyle = '#ddd'; g.lineWidth = 1.6; g.beginPath(); const an = -.6 + swing; g.moveTo(x, y - 2); g.lineTo(x + dir * 14 * Math.cos(an), y - 2 + 14 * Math.sin(an) * (dir > 0 ? 1 : 1)); g.stroke();
  };
  const step = now => {
    if (!document.body.contains(cv2)) return;
    const t = Math.min(1, (now - T0) / DUR);
    // 하늘·땅
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, fire ? '#4a2a1a' : '#2a3e55'); sky.addColorStop(.55, fire ? '#7a3a1a' : '#6d7f6a'); sky.addColorStop(.56, '#4d5d36'); sky.addColorStop(1, '#2f3a22'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    // 성(성 싸움이면 오른쪽에 성벽과 성문)
    if (city) {
      const gx = W - 70; g.fillStyle = '#b8ab8c'; g.fillRect(gx, 38, 70, 60); g.fillStyle = '#8e8268'; for (let q = 0; q < 70; q += 12) g.fillRect(gx + q, 30, 7, 9);
      const broke = aWon && t > .72; g.fillStyle = broke ? '#1a120a' : '#5a3a1e'; g.fillRect(gx + 20, 62, 26, 36);
      if (broke) { g.fillStyle = '#5a3a1e'; g.save(); g.translate(gx + 20, 98); g.rotate(-.9 * Math.min(1, (t - .72) * 6)); g.fillRect(0, -36, 12, 36); g.restore(); g.save(); g.translate(gx + 46, 98); g.rotate(.9 * Math.min(1, (t - .72) * 6)); g.fillRect(-12, -36, 12, 36); g.restore(); }
      g.fillStyle = cd; g.fillRect(gx + 30, 6, 2, 26); g.fillRect(gx + 32, 6, 14, 10);
    }
    // 두 무리가 달려와 맞부딪침
    const meet = W * (city ? .52 : .5), run = Math.min(1, t / .38), clash = t > .38;
    const fall = clash ? Math.min(1, (t - .38) / .6) : 0;
    for (let i = 0; i < nA; i++) {
      const row = i % 3, col = Math.floor(i / 3); const lost = aWon ? i < nA * .15 * fall : i < nA * .5 * fall; if (lost) continue;
      const x0 = -20 - col * 18, x1 = meet - 12 - col * 16 - row * 4; let x = x0 + (x1 - x0) * run; if (clash) x += Math.sin(now / 60 + i) * 2 + (aWon ? fall * 26 : -fall * 14);
      man(x, 80 + row * 18, ca, 1, clash ? Math.sin(now / 70 + i * 1.7) * .9 : 0);
    }
    for (let i = 0; i < nD; i++) {
      const row = i % 3, col = Math.floor(i / 3); const lost = aWon ? i < nD * .55 * fall : i < nD * .15 * fall; if (lost) continue;
      const x0 = W + 20 + col * 18, x1 = meet + 12 + col * 16 + row * 4; let x = city ? x1 + 4 : x0 + (x1 - x0) * run; if (clash) x += Math.sin(now / 65 + i) * 2 + (aWon ? fall * 12 : -fall * 20);
      man(x, 80 + row * 18, cd, -1, clash ? Math.sin(now / 75 + i * 1.3) * .9 : 0);
    }
    // 쇳소리 불꽃 「칭」
    if (clash && t < .92 && Math.random() < .5) for (let q = 0; q < 6; q++) sparks.push({ x: meet + (Math.random() - .5) * 30, y: 78 + Math.random() * 40, vx: (Math.random() - .5) * 3, vy: -Math.random() * 3, l: 1 });
    for (const s of sparks) { s.x += s.vx; s.y += s.vy; s.vy += .15; s.l -= .06; if (s.l > 0) { g.fillStyle = `rgba(255,${200 + Math.random() * 55 | 0},120,${s.l})`; g.fillRect(s.x, s.y, 2, 2); } }
    // 불화살
    if (fire && t > .25) for (let q = 0; q < 7; q++) { const u = ((t - .25) * 1.6 + q * .13) % 1, x = 40 + u * (W - 110), y = 70 - Math.sin(u * Math.PI) * 55 + q * 3; g.strokeStyle = '#ffb347'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 8, y + 2); g.stroke(); g.fillStyle = 'rgba(255,120,40,.8)'; g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); }
    if (fire && t > .6) for (let q = 0; q < 5; q++) { const fx = meet + 20 + q * 14, fh = 10 + Math.sin(now / 90 + q) * 5; g.fillStyle = 'rgba(255,140,40,.75)'; g.beginPath(); g.moveTo(fx - 5, 112); g.quadraticCurveTo(fx, 112 - fh * 2, fx + 5, 112); g.fill(); }
    // 결과 글자
    if (t > .8) { g.globalAlpha = Math.min(1, (t - .8) * 5); g.font = "800 26px 'Nanum Myeongjo',serif"; g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = '#000'; const txt = win ? (r.captured ? '함락!' : '승리!') : '물러섬'; g.strokeText(txt, W / 2, 34); g.fillStyle = win ? '#ffd56a' : '#e66'; g.fillText(txt, W / 2, 34); g.globalAlpha = 1; }
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* ───── 마이크·스피커 단추 (왼쪽 아래, 늘 보임) ───── */
(() => {
  const bar = $('staffBar'); if (!bar || $('spkBtn')) return;
  const b = document.createElement('button'); b.id = 'spkBtn'; b.title = '마이크·스피커'; b.textContent = '🔊 소리'; bar.insertBefore(b, $('micTxt'));
  { const pb = document.createElement('button'); pb.id = 'bPace'; pb.title = '읽기 빠르기: 정상 진행(끝까지 읽음) · 빠른 진행(한 문장)'; pb.className = b.className; bar.insertBefore(pb, $('micTxt')); pb.onclick = () => PACE.set(PACE.v === 'fast' ? 'normal' : 'fast'); paceUI(); } // 옵션 단추 (1227s)
  const sinkAll = id => { for (const c of [AC, V.ac]) try { if (c && c.setSinkId) c.setSinkId(id || ''); } catch (e) {} };
  try { const o = localStorage.getItem('donghae_out_dev'); if (o) setTimeout(() => sinkAll(o), 1500); } catch (e) {}
  async function open() {
    let P = $('devPanel'); if (!P) { P = document.createElement('div'); P.id = 'devPanel'; document.body.appendChild(P); }
    let ins = [], outs = []; try { const ds = await navigator.mediaDevices.enumerateDevices(); ins = ds.filter(d => d.kind === 'audioinput'); outs = ds.filter(d => d.kind === 'audiooutput'); } catch (e) {}
    const curIn = localStorage.getItem('donghae_mic_dev') || '', curOut = localStorage.getItem('donghae_out_dev') || '';
    const nm = (d, i) => esc(d.label || `장치 ${i + 1}`);
    const canSink = !!(window.AudioContext && AudioContext.prototype.setSinkId);
    P.innerHTML = `<h2>마이크·스피커</h2>
    <p><b>🎙 마이크</b> <button class="act" data-d="mic">${STAFF.keep ? '● 켜짐 — 끄기' : '켜기'}</button></p>
    <p class="sc">듣는 마이크 <select id="dIn"><option value="">윈도우 기본</option>${ins.filter(d => d.deviceId !== 'default' && d.deviceId !== 'communications').map((d, i) => `<option value="${esc(d.deviceId)}"${d.deviceId === curIn ? ' selected' : ''}>${nm(d, i)}</option>`).join('')}</select><br><small>최신 크롬은 고른 마이크로 알아듣습니다. 옛 크롬은 윈도우 기본 마이크로 듣습니다.</small></p>
    <p class="sc">끼어들기 감지(마이크 소리 크기) <button class="act" data-d="hold">${holdOK() ? '켬' : '끔'}</button><br><small>마이크를 켜면 참모 목소리가 사라지면 이것을 꺼 보십시오.</small></p>
    <p><b>🔊 스피커</b> <button class="act" data-d="voice">참모 목소리 ${V.voice ? '켬' : '끔'}</button> <button class="act" data-d="sfx">효과음 ${V.sound && V.sfx ? '켬' : '끔'}</button>${window.HDSound ? ` <button class="act" data-d="bgm">배경 자연 소리 ${HDSound.info().on ? '켬' : '끔'}</button>` : ''} <button class="act" data-d="gunga">🎵 군가 앨범</button></p>
    ${canSink && outs.length ? `<p class="sc">참모 목소리·효과음(북·검·함성) 나갈 곳 <select id="dOut"><option value="">윈도우 기본</option>${outs.filter(d => d.deviceId !== 'default' && d.deviceId !== 'communications').map((d, i) => `<option value="${esc(d.deviceId)}"${d.deviceId === curOut ? ' selected' : ''}>${nm(d, i)}</option>`).join('')}</select></p>` : ''}
    <p class="sc">참모 목소리: ${ST.state === 'ready' ? '새 목소리(효과음과 같은 스피커로) 준비 완료' + (ST.firstMs ? ` · 지난 말 첫 소리까지 ${(ST.firstMs / 1000).toFixed(1)}초` : '') : ST.state === 'downloading' ? `새 목소리 받는 중 ${ST.total ? Math.round(ST.got / ST.total * 100) : 0}% — 그동안은 브라우저 목소리` : ST.state === 'loading' || ST.state === 'wait' ? '새 목소리 준비 중 — 그동안은 브라우저 목소리' : '브라우저 목소리' + (ST.state === 'fail' ? ' (새 목소리를 못 불러옴)' : !ST.w && stOK() ? ' · 「좋은 목소리 받기」라고 말씀하시면 더 자연스러운 목소리를 받습니다(약 430MB, 한 번만)' : '')}</p>
    ${STAFF.lastHush ? `<p class="sc">참모 말이 마지막으로 끊긴 까닭: ${esc(STAFF.lastHush.why)} (${Math.round((Date.now() - STAFF.lastHush.t) / 1000)}초 전)</p>` : ''}
    <p class="sc">현장 장수 목소리(전투 결과 보고) <select id="dField">${['M1', 'M2', 'M3', 'M4', 'M5'].map(v => `<option value="${v}"${fieldVoice() === v ? ' selected' : ''}>남 ${v.slice(1)}${v === 'M1' ? ' (기본)' : ''}</option>`).join('')}</select> <button class="act" data-d="ftest">들어 보기</button></p>
    <p class="sc"><small>일부 목소리는 AI로 합성했습니다. 새 목소리: Supertone 「Supertonic 3」(OpenRAIL-M 라이선스) · 이 컴퓨터 안에서 만듦</small></p>
    <div class="row"><button class="act" data-d="test">들리십니까? (시험 소리)</button><button class="act main" data-d="x">닫기</button></div>`;
    P.classList.add('on');
    P.onclick = e => { const t = e.target.closest('[data-d]'); if (!t) return; const d = t.dataset.d;
      if (d === 'x') return P.classList.remove('on');
      if (d === 'ftest') { const v = $('dField')?.value || 'M1'; try { localStorage.setItem('donghae_fieldv', v); } catch (x) {} staffSay('장군님께 보고합니다! 황산벌 싸움, 우리가 이겼습니다! 사기 드높습니다! 충성!', { field: true }); return; }
      if (d === 'mic') { micClick(); setTimeout(open, 300); }
      if (d === 'hold') { const on = !holdOK(); try { localStorage.setItem('donghae_hold', on ? '1' : '0'); } catch (x) {} micHold(false); if (on && STAFF.keep) micHold(true); try { STAFF.rec?.abort(); } catch (x) {} open(); }
      if (d === 'voice') { V.voice = !V.voice; if (!V.voice) hush('목소리 끔'); open(); }
      if (d === 'gunga') { ggOpen(); }
      if (d === 'bgm' && window.HDSound) { HDSound.setOn(!HDSound.info().on); ambStart(); open(); }
      if (d === 'sfx') { const on = !(V.sound && V.sfx); V.sound = on; V.sfx = on; try { localStorage.setItem('donghae_sfx', on ? '1' : '0'); } catch (x) {} open(); }
      if (d === 'test') { try { const c = AC = AC || new AudioContext(); if (c.state !== 'running') c.resume(); const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 660; g.gain.setValueAtTime(.3, c.currentTime); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + .5); o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + .55); } catch (x) {} setTimeout(() => { const v = V.voice; V.voice = true; staffSay('참모입니다. 들리십니까?').then(() => setTimeout(() => { const v2 = V.voice; V.voice = true; staffSay(ST.state === 'ready' ? '이것은 게임 안 나레이션과 같은 길입니다. 황산벌로 출진하겠습니다.' : '이것은 브라우저 목소리입니다.'); V.voice = v2; }, 400)); V.voice = v; }, 600); toast('①「삐」 효과음 ②「들리십니까?」 ③ 게임 나레이션과 같은 길로 한 문장', 7000); }
    };
    const si = $('dIn'); if (si) si.onchange = () => { try { localStorage.setItem('donghae_mic_dev', si.value); } catch (x) {} if (STAFF.keep) { micHold(false); setTimeout(() => micHold(true), 100); try { STAFF.rec?.abort(); } catch (x) {} } toast('마이크를 바꿨습니다'); };
    const sf = $('dField'); if (sf) sf.onchange = () => { try { localStorage.setItem('donghae_fieldv', sf.value); } catch (x) {} };
    const so = $('dOut'); if (so) so.onchange = () => { try { localStorage.setItem('donghae_out_dev', so.value); } catch (x) {} AC = AC || new AudioContext(); sinkAll(so.value); try { ST.ac?.setSinkId?.(so.value).catch(() => {}); } catch (x) {} toast('참모 목소리·효과음 나갈 곳을 바꿨습니다'); };
  }
  b.addEventListener('click', e => { e.stopPropagation(); const P = $('devPanel'); if (P && P.classList.contains('on')) P.classList.remove('on'); else open(); });
})();



/* ───── 보는 높이 세 단계: 하늘(판세) · 중간(평소) · 땅(최대 확대, 한 칸이 화면 크게) ───── */
const ZL = { sky: 1.2, mid: 3.2, ground: 10 };
function skyMax() { return Math.max(1.75, (V.skyFit || 0) * 1.06); }
function zoomLevel() { return V.cam.z < skyMax() ? 'sky' : V.cam.z < 4.5 ? 'mid' : 'ground'; }
function goLevel(lv) { let [wx, wy] = [V.cam.x, V.cam.y]; const z0 = V.cam.z; let z1 = ZL[lv]; const t0 = performance.now();
  if (lv === 'mid') z1 = Math.min(4, Math.max(1.4, Math.min(innerWidth / 420, innerHeight / 400)));
  if (lv === 'sky') { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < N; i++) if (EXP?.[i] && T[i] >= 2) { x0 = Math.min(x0, cx(i)); x1 = Math.max(x1, cx(i)); y0 = Math.min(y0, cy(i)); y1 = Math.max(y1, cy(i)); }
    if (x1 > x0) { const midZ = Math.min(4, Math.max(1.4, Math.min(innerWidth / 420, innerHeight / 400))); // 넓은 화면: 우리가 아는 땅이 화면 높이를 거의 채우게
      z1 = Math.max(.35, Math.min(midZ * .95, innerWidth * .9 / (x1 - x0 + R * 2), innerHeight * .96 / (y1 - y0 + R * 2))); V.skyFit = z1; wx = (x0 + x1) / 2; wy = (y0 + y1) / 2; } }
  const sx = V.cam.x, sy = V.cam.y;
  const step = () => { const k = Math.min(1, (performance.now() - t0) / 450); V.cam.z = z0 * Math.pow(z1 / z0, k); V.cam.x = sx + (wx - sx) * k; V.cam.y = sy + (wy - sy) * k; clampCam(); draw(); if (k < 1) requestAnimationFrame(step); else lvUI(); }; step(); }
function lvUI() { const lv = zoomLevel(); for (const b of document.querySelectorAll('#lvBar button')) b.classList.toggle('on', b.dataset.lv === lv); }
// 땅 단계: 보이는 칸마다 그림을 새로 그려 흐려지지 않게 (숲 나무, 산봉우리, 들판, 물결, 강)
function drawGround_old() {
  const [ax, ay] = s2w(0, 0), [bx, by] = s2w(innerWidth, innerHeight); const g = ctx; const k = Math.min(1, (V.cam.z - 4.5) / 2);
  g.save(); g.globalAlpha = k;
  const vis = []; const r0 = Math.max(0, Math.floor((ay - PAD - R * 2) / (R * 1.5))), r1 = Math.min(ROWS - 1, Math.ceil((by - PAD + R * 2) / (R * 1.5))), c0 = Math.max(0, Math.floor((ax - PAD) / HW) - 1), c1 = Math.min(COLS - 1, Math.ceil((bx - PAD) / HW) + 1);
  for (let rr = r0; rr <= r1; rr++) for (let cc = c0; cc <= c1; cc++) vis.push(rr * COLS + cc);
  for (const i of vis) { const x = cx(i), y = cy(i); if (!EXP?.[i]) continue;
    const t = T[i]; let [r, gg, b] = TCOL[t]; const n = (hash(i * 3.7) - .5) * 14 + (vnoise(lonOf(i) * .7, latOf(i) * .7) - .5) * 18;
    if (t === 1) { const kk = LDIST[i] === 1 ? 1.25 : LDIST[i] === 2 ? 1.1 : 1; r *= kk; gg *= kk; b *= kk; } if (t >= 2 && latOf(i) > 40) { r += 6; gg += 2; b -= 4; }
    g.fillStyle = `rgb(${r + n | 0},${gg + n | 0},${b + n * .6 | 0})`; hexPath(g, x, y, R + .35); g.fill();
    const H = j => hash(i * 13.1 + j * 7.7);
    if (t <= 1) { g.strokeStyle = 'rgba(190,225,240,.35)'; g.lineWidth = .25; for (let j = 0; j < 5; j++) { const px = x + (H(j) - .5) * R * 1.4, py = y + (H(j + 9) - .5) * R * 1.3; g.beginPath(); g.moveTo(px - 1.4, py); g.quadraticCurveTo(px - .5, py - .7, px + .4, py); g.quadraticCurveTo(px + 1.2, py + .6, px + 2, py); g.stroke(); } continue; }
    if (t === 2 || t === 5) { // 들판: 밭이랑·풀
      if (t === 2 && H(1) > .45) { g.save(); hexPath(g, x, y, R * .9); g.clip(); g.translate(x, y); g.rotate(H(2) * 3); g.strokeStyle = 'rgba(110,120,60,.45)'; g.lineWidth = .35; for (let q = -R; q < R; q += 1.6) { g.beginPath(); g.moveTo(-R, q); g.lineTo(R, q); g.stroke(); } g.restore(); }
      g.strokeStyle = t === 5 ? 'rgba(120,120,60,.8)' : 'rgba(70,110,50,.8)'; g.lineWidth = .3; for (let j = 0; j < 14; j++) { const px = x + (H(j) - .5) * R * 1.5, py = y + (H(j + 20) - .5) * R * 1.4; g.beginPath(); g.moveTo(px - .4, py); g.lineTo(px - .6, py - 1); g.moveTo(px, py); g.lineTo(px, py - 1.3); g.moveTo(px + .4, py); g.lineTo(px + .6, py - 1); g.stroke(); }
      if (t === 2 && H(3) > .8) { const px = x + (H(4) - .5) * R, py = y + (H(5) - .5) * R * .8; g.fillStyle = '#d8c8a0'; g.fillRect(px - 1.2, py - 1, 2.4, 1.6); g.fillStyle = '#5a4630'; g.beginPath(); g.moveTo(px - 1.6, py - 1); g.lineTo(px, py - 2.3); g.lineTo(px + 1.6, py - 1); g.fill(); }
    }
    if (t === 3) { for (let j = 0; j < 11; j++) { const px = x + (H(j) - .5) * R * 1.45, py = y + (H(j + 30) - .5) * R * 1.35, s2 = 1.4 + H(j + 5) * 1.2;
      g.fillStyle = '#4a3420'; g.fillRect(px - .18, py - .2, .36, 1); g.fillStyle = '#2f5a30'; g.beginPath(); g.moveTo(px - s2, py); g.lineTo(px, py - s2 * 1.6); g.lineTo(px + s2, py); g.fill(); g.fillStyle = '#3f7a3c'; g.beginPath(); g.moveTo(px - s2 * .75, py - s2 * .6); g.lineTo(px, py - s2 * 2.1); g.lineTo(px + s2 * .75, py - s2 * .6); g.fill(); } }
    if (t === 4 || t === 6) { const cnt = t === 4 ? 3 : 2; for (let j = 0; j < cnt; j++) { const px = x + (H(j) - .5) * R * .9, py = y + (H(j + 40) - .2) * R * .6, s2 = (t === 4 ? 5 : 3.2) + H(j + 3) * 2.5;
      g.fillStyle = '#6b5a40'; g.beginPath(); g.moveTo(px - s2, py + 2); g.lineTo(px, py - s2); g.lineTo(px + s2, py + 2); g.fill(); g.fillStyle = '#8f7a58'; g.beginPath(); g.moveTo(px, py - s2); g.lineTo(px + s2, py + 2); g.lineTo(px + s2 * .2, py + 2); g.fill();
      if (t === 4) { g.fillStyle = '#eee8dc'; g.beginPath(); g.moveTo(px - s2 * .28, py - s2 * .6); g.lineTo(px, py - s2); g.lineTo(px + s2 * .3, py - s2 * .58); g.lineTo(px + s2 * .08, py - s2 * .68); g.closePath(); g.fill(); } } }
  }
  // 강을 또렷하게
  g.strokeStyle = '#4b8fbd'; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 1.6;
  for (const pts of RIVERS) { g.beginPath(); pts.forEach(([lo, la], q) => q ? g.lineTo(lx(lo), ly(la)) : g.moveTo(lx(lo), ly(la))); g.stroke(); }
  g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = .3; for (const i of vis) { hexPath(g, cx(i), cy(i), R); g.stroke(); }
  g.restore();
}
/* ───── 참모가 말하는 곳으로: 지도가 부드럽게 가서 크게, 깜빡이며 이름 ───── */
function focusHex(i, label) {
  if (i == null || i < 0) return; V.focus = { hex: i, t: performance.now(), label: label || '' }; { const c = cityAt(i); if (c) STAFF.lastCity = c.id; }
  const from = { x: V.cam.x, y: V.cam.y, z: V.cam.z }; const zT = Math.min(14, Math.max(V.cam.z, innerWidth >= 1100 ? 4.6 : 3.2));
  const save = { x: V.cam.x, y: V.cam.y, z: V.cam.z }; V.cam.z = zT; centerOn(i); const to = { x: V.cam.x, y: V.cam.y, z: zT }; Object.assign(V.cam, save);
  const t0 = performance.now(), dur = 650; cancelAnimationFrame(V.focusRAF);
  const step = () => { const k = Math.min(1, (performance.now() - t0) / dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    V.cam.x = from.x + (to.x - from.x) * e; V.cam.y = from.y + (to.y - from.y) * e; V.cam.z = from.z + (to.z - from.z) * e; clampCam(); draw(); if (k < 1) V.focusRAF = requestAnimationFrame(step); };
  step();
}
/* ───── 옛 지도풍 작은 지도: 지명·산·강·나라 경계 + 전군 위치(레이더) ───── */
const MINI = { dirty: true, base: null, box: null, open: null };
function miniEl() {
  let w = $('miniBox'); if (w) return w;
  w = document.createElement('div'); w.id = 'miniBox';
  w.innerHTML = '<div class="mh"><b>옛 지도</b><span class="ms">● 우리 ● 적 ◎ 말하는 곳</span><button id="miniX" title="접기/펴기">–</button></div><canvas id="mini"></canvas>';
  document.body.appendChild(w);
  $('miniX').onclick = e => { e.stopPropagation(); MINI.open = !miniOpen(); try { localStorage.setItem('donghae_mini', MINI.open ? '1' : '0'); } catch (x) {} miniDraw(true); };
  $('mini').addEventListener('pointerdown', e => { e.stopPropagation(); if (!MINI.box) return; const r = e.target.getBoundingClientRect(), B = MINI.box; const wx = B.x0 + (e.clientX - r.left) / r.width * (B.x1 - B.x0), wy = B.y0 + (e.clientY - r.top) / r.height * (B.y1 - B.y0);
    V.cam.x = wx; V.cam.y = wy; clampCam(); draw(); });
  return w;
}
function miniOpen() { if (MINI.open != null) return MINI.open; let v = null; try { v = localStorage.getItem('donghae_mini'); } catch (e) {} return v ? v === '1' : innerWidth >= 1100; }
function miniBase(cw, ch) {
  const c = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d');
  // 보이는(밝혀진) 땅의 범위
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < N; i++) if (EXP?.[i]) { x0 = Math.min(x0, cx(i)); x1 = Math.max(x1, cx(i)); y0 = Math.min(y0, cy(i)); y1 = Math.max(y1, cy(i)); }
  if (x0 > x1) { x0 = 0; y0 = 0; x1 = WW; y1 = WH; }
  const pad = R * 3; x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
  const ar = cw / ch; if ((x1 - x0) / (y1 - y0) > ar) { const m = ((x1 - x0) / ar - (y1 - y0)) / 2; y0 -= m; y1 += m; } else { const m = ((y1 - y0) * ar - (x1 - x0)) / 2; x0 -= m; x1 += m; }
  MINI.box = { x0, y0, x1, y1 }; const k = cw / (x1 - x0), X = x => (x - x0) * k, Y = y => (y - y0) * k;
  // 한지 바탕
  g.fillStyle = '#e8d6a8'; g.fillRect(0, 0, cw, ch);
  for (let n = 0; n < cw * ch / 40; n++) { g.fillStyle = `rgba(${120 + Math.random() * 60 | 0},${90 + Math.random() * 40 | 0},50,${Math.random() * .08})`; g.fillRect(Math.random() * cw, Math.random() * ch, 1 + Math.random() * 2, 1 + Math.random() * 2); }
  // 바다 물결 무늬
  g.strokeStyle = 'rgba(70,90,110,.18)'; g.lineWidth = 1; for (let yy = 8; yy < ch; yy += 11) for (let xx = (yy / 11 % 2) * 9; xx < cw; xx += 18) { g.beginPath(); g.arc(xx, yy, 4, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
  const rr = R * k * 1.05;
  const land = i => T[i] >= 2 && (!EXP || EXP[i]);
  // 해안선(먹선) → 땅
  g.fillStyle = '#5a4026'; for (let i = 0; i < N; i++) if (land(i)) { g.beginPath(); g.arc(X(cx(i)), Y(cy(i)), rr + 1.4, 0, 7); g.fill(); }
  g.fillStyle = '#efdfb6'; for (let i = 0; i < N; i++) if (land(i)) { g.beginPath(); g.arc(X(cx(i)), Y(cy(i)), rr, 0, 7); g.fill(); }
  // 나라 물빛
  for (let i = 0; i < N; i++) { const o = S?.tOwn?.[i]; if (!o || !land(i)) continue; g.fillStyle = F(o).c; g.globalAlpha = .2; g.beginPath(); g.arc(X(cx(i)), Y(cy(i)), rr, 0, 7); g.fill(); } g.globalAlpha = 1;
  // 나라 경계: 붉은 점선
  g.strokeStyle = 'rgba(150,40,30,.7)'; g.lineWidth = 1.3; g.setLineDash([3, 2]); g.beginPath();
  for (let i = 0; i < N; i++) { if (!land(i)) continue; const o = S?.tOwn?.[i]; for (const j of NBS[i]) if (j > i && land(j) && S?.tOwn?.[j] !== o) { const mx = (X(cx(i)) + X(cx(j))) / 2, my = (Y(cy(i)) + Y(cy(j))) / 2, dx = Y(cy(j)) - Y(cy(i)), dy = X(cx(i)) - X(cx(j)), L = Math.hypot(dx, dy) || 1, h = rr * .55; g.moveTo(mx - dx / L * h, my - dy / L * h); g.lineTo(mx + dx / L * h, my + dy / L * h); } }
  g.stroke(); g.setLineDash([]);
  // 산(먹 ∧)과 강(푸른 선)
  g.strokeStyle = '#6b4c2c'; g.lineWidth = 1.2; for (let i = 0; i < N; i++) if (land(i) && T[i] === 4 && (i * 7) % 3 !== 0) { const x = X(cx(i)), y = Y(cy(i)), m = rr * .8; g.beginPath(); g.moveTo(x - m, y + m * .5); g.lineTo(x, y - m * .6); g.lineTo(x + m, y + m * .5); g.stroke(); }
  g.strokeStyle = 'rgba(50,100,160,.75)'; g.lineWidth = 1.6; g.beginPath(); for (let i = 0; i < N; i++) if (RIV[i] && land(i)) for (const j of NBS[i]) if (j > i && RIV[j] && land(j)) { g.moveTo(X(cx(i)), Y(cy(i))); g.lineTo(X(cx(j)), Y(cy(j))); } g.stroke();
  // 성 이름(붓글씨풍)
  g.textAlign = 'center';
  for (const ct of (S?.cities || [])) { const i = CITY_HEX[ct.id]; if (EXP && !EXP[i]) continue; const x = X(cx(i)), y = Y(cy(i)); const cap = ct.owner && capital(ct.owner) === ct;
    g.fillStyle = '#7a1f14'; g.fillRect(x - 2.5, y - 2.5, 5, 5); g.font = `${cap ? 800 : 700} ${cap ? 13 : 11}px 'Nanum Myeongjo',serif`; g.lineWidth = 3; g.strokeStyle = 'rgba(239,223,182,.9)'; g.strokeText(ct.name, x, y - 5); g.fillStyle = '#2b1a0c'; g.fillText(ct.name, x, y - 5); }
  // 바깥 테두리
  g.strokeStyle = '#5a4026'; g.lineWidth = 4; g.strokeRect(2, 2, cw - 4, ch - 4); g.strokeStyle = '#a07c4a'; g.lineWidth = 1; g.strokeRect(7, 7, cw - 14, ch - 14);
  return c;
}
function miniDraw(force) {
  if (!S || !TER) return; const w = miniEl(); const open = miniOpen(); w.classList.toggle('closed', !open); if (!open) return;
  const now = performance.now(); if (!force && now - (MINI.last || 0) < 120 && !(V.focus && now - V.focus.t < 4500)) return; MINI.last = now;
  const cvm = $('mini'), d = Math.min(2, devicePixelRatio || 1), cw = Math.round(cvm.clientWidth * d), ch = Math.round(cvm.clientHeight * d); if (!cw || !ch) return;
  if (cvm.width !== cw || cvm.height !== ch) { cvm.width = cw; cvm.height = ch; MINI.dirty = true; }
  if (MINI.dirty || !MINI.base) { MINI.base = miniBase(cw, ch); MINI.dirty = false; }
  const g = cvm.getContext('2d'), B = MINI.box, k = cw / (B.x1 - B.x0), X = x => (x - B.x0) * k, Y = y => (y - B.y0) * k;
  g.drawImage(MINI.base, 0, 0);
  // 지금 큰 지도가 보는 곳
  const [ax, ay] = s2w(0, 0), [bx, by] = s2w(innerWidth, innerHeight); g.strokeStyle = 'rgba(40,30,20,.8)'; g.lineWidth = 1.5 * d; g.setLineDash([4 * d, 3 * d]); g.strokeRect(X(ax), Y(ay), X(bx) - X(ax), Y(by) - Y(ay)); g.setLineDash([]);
  // 전군 위치(레이더 점): 크기 = 병력
  for (const a of S.armies) { if (!(V.vis?.[a.q]) && a.f !== S.player) continue; const x = X(cx(a.q)), y = Y(cy(a.q)), r = (2.5 + Math.sqrt(a.troops) / 45) * d; const war = a.f !== S.player && atWar(a.f, S.player);
    g.fillStyle = F(a.f).c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.lineWidth = 1.5 * d; g.strokeStyle = a.f === S.player ? '#fff' : war ? '#c0261a' : '#333'; g.stroke();
    if (war && a.path?.length) { const e = a.path[a.path.length - 1]; g.strokeStyle = 'rgba(192,38,26,.8)'; g.lineWidth = 1.2 * d; g.beginPath(); g.moveTo(x, y); g.lineTo(X(cx(e)), Y(cy(e))); g.stroke(); } }
  if (V.focus && now - V.focus.t < 6000) { const x = X(cx(V.focus.hex)), y = Y(cy(V.focus.hex)), ph = (now - V.focus.t) / 1000; g.strokeStyle = '#c0261a'; g.lineWidth = 2.5 * d; g.beginPath(); g.arc(x, y, (8 + 4 * Math.sin(ph * 7)) * d, 0, 7); g.stroke(); g.beginPath(); g.arc(x, y, 2 * d, 0, 7); g.fillStyle = '#c0261a'; g.fill(); }
  try { for (const id of (S.dele?.sp || [])) { const c = cityById(id); if (c && c.owner === S.player) geumgwan(g, X(cx(CITY_HEX[id])), Y(cy(CITY_HEX[id])) - 4 * d, 13 * d); } } catch (e) {} /* 특별 관리 성 = 무령왕 금제관식 */
}
/* 말 명령 창구 (1227h): 자유 대화 참모가 부를 함수들을 한곳에. 모두 참모 대답 글(문자열)을 돌려주거나 확인 창을 띄운다 */
window.HD_CMD = {
  /** 성 → 성 병력 보내기. amount 없으면 절반 */
  transfer: (fromName, toName, amount) => { const f = fCities(S.player).find(c => c.name === fromName), t = fCities(S.player).find(c => c.name === toName); if (!f || !t) return '그런 우리 성이 없습니다.'; return doTransfer(f, t, amount ? +amount : ''); },
  /** 모든 우리 성에서 한 성으로 조금씩 */
  transferAll: toName => { const t = S.cities.find(c => c.name === toName && c.owner === S.player); return t ? doTransferAll(t) : '그런 우리 성이 없습니다.'; },
  /** 적 성 공격 작전 회의(확인 창) */
  attackFrom: (from, to) => { const a = S.cities.find(c => c.name === from && c.owner === S.player), b = S.cities.find(c => c.name === to && c.owner !== S.player); return a && b ? directAttack(a, b) : '성 이름을 찾지 못했습니다.'; },
  attack: cityName => { const c = S.cities.find(x => x.name === cityName && x.owner !== S.player); if (!c) return '그런 적 성이 없습니다.'; staffPlan({ kind: 'atk', city: c, def: c.troops * (1.3 + c.def / 700) * myQ(c.owner) }); showEvents(); return '작전 회의를 엽니다.'; },
  /** 내정: 문장 그대로 (예: 「사비는 개간 완산은 시장」) */
  domestic: text => { const p = parseDomestic(text.replace(/\s/g, '')); if (!p.plan.size) return '어느 성에 무엇을 할지 알아듣지 못했습니다.'; const r = runDomestic(p.plan); refresh(); return r.ok.concat(r.bad).join(' '); },
  /** 장수 등용 임무(확인 창) */
  recruit: name => { const t = S.offs.find(o => o.name === name); if (!t) return '그런 장수가 없습니다.'; recruitAsk(t); return '등용 임무를 여쭙니다.'; },
  /** 우리 옥의 포로 풀어 주기 */
  road: (from, to) => { const a = S.cities.find(c => c.name === from && c.owner === S.player), b = S.cities.find(c => c.name === to); return a && b ? buildRoad(a, CITY_HEX[b.id]) : '성 이름을 찾지 못했습니다.'; },
  tiles: () => S.tile || {},
  develop: k => { devAsk(k === '발석' ? '발석' : '충차'); return '개발을 여쭙니다.'; },
  siege: (k, city) => { const a = deploySiege(k === '발석' ? '발석' : '충차', city ? S.cities.find(c => c.name === city && c.owner === S.player) : null); return a ? `${UT[a.ut].n} 출진` : '못 내보냈습니다.'; },
  formation: text => formation(text) || '알아듣지 못했습니다.',
  unitHelp: () => { unitHelp(); return '병종 안내'; },
  tactic: () => { const tr = tacReady(); return tr ? tacOrder(tr.a, tr.o, tr.n) : '전법 쓸 때가 아닙니다.'; },
  igan: name => { const t = S.offs.find(o => o.name === name && o.st === 'serve' && o.f !== S.player); if (!t) return '그런 적장이 없습니다.'; iganAsk(t); return `${t.name} 이간을 건의합니다.`; },
  ransom: name => { const o = S.offs.find(x => x.st === 'pris' && x.prev === S.player && x.f !== S.player && (!name || x.name === name)); if (!o) return '갇힌 우리 장수가 없습니다.'; ransomAsk(o); return `${o.name} 장군 되찾기 협상을 엽니다.`; },
  release: name => { const t = S.offs.find(o => o.name === name && o.st === 'pris' && o.f === S.player); if (!t) return '그런 포로가 없습니다.'; releasePris(t); refresh(); return `${eul(t.name)} 풀어 주었습니다.`; },
  /** 연개소문에게 원군 청하기 */
  askGoguryeo: cityName => { const c = S.cities.find(x => x.name === cityName); if (!c) return '그런 성이 없습니다.'; goguryeoAsk(c); showEvents(); return '고구려에 연통을 넣었습니다.'; },
  /** 지금 판 형편 (참모 AI가 읽을 요약) */
  state: () => ({ turn: S.turn, year: S.year, month: S.month, gold: F(S.player).gold, food: F(S.player).food, cities: fCities(S.player).map(c => ({ name: c.name, troops: c.troops, def: c.def, agri: c.agri, comm: c.comm, idle: idleIn(c).map(o => o.name) })), armies: fArmies(S.player).map(a => ({ label: a.label || offById(a.offs[0])?.name || '부대', troops: a.troops, to: a.dest != null ? cityAt(a.dest)?.name || null : null })), prisoners: S.offs.filter(o => o.st === 'pris' && o.f === S.player).map(o => ({ name: o.name, from: o.prev && F(o.prev)?.n, heart: prisLoy(o) })) }),
  /** 한 달 진행 */
  next: () => { endTurn(); return '다음 달로 넘깁니다.'; },
};
window.__hd = { reports, EVQ: () => EV, MC: { T, atWar, cityById, fCities, myQ, CITY_HEX, hdist }, showBattle, recruitAsk, staffCard, setCtx, ctxSay, staffFight, explainScreen, addFarm, farmCount, buildRoad, ruinFarm, navalMod, narrowAt, NBS, hdist, utOf, utA, utMod, rangedFire, devAsk, deploySiege, formation, utChange, unitHelp, techOf, UT, tactics, tacOf, brOf, tacReady, tacOrder, iganAsk, iganDo, iganChance, skillFlash, ibuScene, battle, sideOf, ransomAsk, envoyAsk, envoyMonth, offVal, kNum, parseOffer, kingsCard, KINGS, capture, recruitAsk, recruitMonth, offLoy, recruitChance, staffCard, showEvents, prisonMonth, releasePris, prisLoy, doTransfer, makePlan, staffPlan, nextMoveAsk, talentOnCapture, captureCity, fight, makeArmy, findPath, drawSieges, goLevel, staffSay, genList, setLay, showBattle, parseDomestic, voiceCmd, councilAll, showHints, focusHex, miniDraw, ST, stAC, stSay, stPlayUrl,  heardFinal, isEcho, get S() { return S; }, scr: i => { const [x, y] = w2s(cx(i), cy(i)); return [x / DPR, y / DPR]; }, STAFF, voiceKick, staffHear, battle, offById, newGame, endTurn, V, findPath, CITY_HEX, T, begin, staffOpen, draw, centerOn };
window.__hd.storyJoin = storyJoin; window.__hd.scoutAuto = scoutAuto; window.__hd.wooAll = wooAll; window.__hd.dojoWhyNot = dojoWhyNot; window.__hd.dojoNeed = dojoNeed; window.__hd.dojoList = dojoList; window.__hd.surrender = surrender; window.__hd.surSmall = surSmall; window.__hd.wooCity = wooCity; window.__hd.tradeUI = tradeUI; window.__hd.trBest = trBest; window.__hd.trOpen = trOpen; window.__hd.tradeMonth = tradeMonth; window.__hd.scoutReport = scoutReport; window.__hd.scoutPlan = scoutPlan; window.__hd.makeArmy = makeArmy; window.__hd.campaignPlan = campaignPlan; window.__hd.moveArmy = moveArmy; window.__hd.ctxMenu = ctxMenu; window.__hd.cmdOpen = cmdOpen; window.__hd.chatOpen = chatOpen; window.__hd.CMDS = CMDS; window.__hd.dojoOpen = dojoOpen; window.__hd.encl = encl; window.__hd.milestones = milestones; window.__hd.cityOk = cityOk;
/* 첫 장면 군가 깔기 (소리 스레드, 총사령관 「군가를 살짝 띄워서 분위기를」): 말할 땐 -18dB, 말 사이 -8dB, 첫 달 지도가 뜨면 4초에 걸쳐 사라짐. Suno 무료판이라 시험판용 — vo/gunga_bed.mp3 하나만 바꿔 끼우면 됨 */
const BED = { on: false, done: false, g: null, src: null };
function bedStart() {
  if (!window.HD_GIFT && window.HDSound) { BED.done = true; return; } /* 1229y 군가 대신 자연 소리(AMB) */
  if (BED.on || BED.done || !V.sfx) return; if (S && !$('title').classList.contains('on') && !$('modal').classList.contains('on')) { BED.done = true; return; }
  BED.on = true; const ac = stAC(); try { ac.resume(); } catch (e) {}
  fetch(window.HD_GIFT ? 'vo/bed_own.mp3?v=1' : 'vo/gunga_bed.mp3?v=1').then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).then(buf => {
    if (BED.done) return; const g = ac.createGain(); g.gain.value = 0; g.connect(ac.destination); const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(g); s.start();
    BED.g = g; BED.src = s; g.gain.linearRampToValueAtTime(.4, ac.currentTime + 1.5);
  }).catch(() => { BED.on = false; BED.done = true; });
}
function bedEnd(sec = 4) { BED.done = true; if (!BED.g) return; const ac = stAC(), g = BED.g, s = BED.src; g.gain.cancelScheduledValues(ac.currentTime); g.gain.setValueAtTime(g.gain.value, ac.currentTime); g.gain.linearRampToValueAtTime(0, ac.currentTime + sec); setTimeout(() => { try { s.stop(); } catch (e) {} }, sec * 1000 + 100); BED.g = null; }
['pointerdown', 'keydown'].forEach(t => addEventListener(t, bedStart, { capture: true }));
setInterval(() => {
  if (!BED.g) return; if (!V.sfx) { bedEnd(.5); return; }
  if (S && !$('title').classList.contains('on') && !$('modal').classList.contains('on') && !EV.length) { bedEnd(4); return; }
  const ac = stAC(), want = STAFF.speaking ? .13 : .4, cur = BED.g.gain.value;
  if (Math.abs(cur - want) > .02) { BED.g.gain.cancelScheduledValues(ac.currentTime); BED.g.gain.setValueAtTime(cur, ac.currentTime); BED.g.gain.linearRampToValueAtTime(want, ac.currentTime + (want < cur ? .15 : .6)); }
}, 200);
window.__bed = BED;
/* ===== 1229y 배경 자연 소리 (총재 12/30 09:40 「계속 나오는 음악을 지구(우주) 명상의 바람 소리처럼 파도·구름 소리로」 09:41 「오래 들으니 편안하게, 새 소리, 은은하게」) =====
   sound.js(HDSound, 직접 합성·음원 없음)의 자연 분위기만 씀: 바람·새·파도·구름·비. 가락 있는 분위기는 안 씀.
   우리 배가 바다에 있으면 파도, 겨울 바람, 장마 비, 봄 새, 여름 끝 파도, 가을 구름, 늦가을 새. 말할 땐 저절로 작아짐. */
const AMB = { started: false, key: '' };
function ambKey() {
  if (!S || $('title').classList.contains('on')) return '바람';
  try { if (S.armies.some(a => a.f === S.player && a.q != null && T[a.q] < 2)) return '파도'; } catch (e) {}
  const m = S.month; return m >= 12 || m <= 2 ? '바람' : m <= 5 ? '새' : m <= 7 ? '비' : m === 8 ? '파도' : m <= 10 ? '구름' : '새';
}
function ambStart() { if (AMB.started || window.HD_GIFT || !window.HDSound) return; AMB.started = true;
  try { if (localStorage.getItem('donghae_bgm_vol') == null) HDSound.setVol(.35); } catch (e) {} ambTick(); }
['pointerdown', 'keydown'].forEach(t => addEventListener(t, ambStart, { capture: true }));
function ambTick() { if (!AMB.started || !window.HDSound) return;
  const on = !!(V.sound && V.sfx) && HDSound.info().on && !(window.GUNGA && GUNGA.playing);
  if (!on) { if (AMB.key) { HDSound.stopAll(1); AMB.key = ''; } return; }
  const k = ambKey(); if (k !== AMB.key) { AMB.key = k; HDSound.mood(k, 4); }
  HDSound.duck('staff', !!STAFF.speaking); HDSound.duck('mic', !!(STAFF.keep || STAFF.listening)); }
setInterval(ambTick, 300);
window.AMB = AMB; window.ambKey = ambKey;
/* ===== 말귀 다듬기 (malgwi.js, 0원) — 모의훈련(녹화 1~3 + 훈련 문장)에서 나온 고침 =====
   game.js 블록 { … } 안, 맨 끝에 넣는다(build.py). 게임 안 이름(heardFinal·S·STAFF·fixHeard…)을 그대로 쓴다.
   ① 앞에 붙은 불평·참모 목소리 떼기 ② 받아쓰기 틀린 성·장수 이름을 소리 비슷한 이름으로 ③ 맞장구는 조용히
   ④ 「A에서 B로」 ⑤ 「○○ 병력 얼마」「○○ 어디」 ⑥ 떠 있는 창: 단추 글자·후퇴·버티기·전투 보고 끄기·출발 성 바꾸기 */
const MG = { on: true, log: [] };
const MG_FILL = /^(?:못\s*알아\s*먹(?:지|네|어|냐)|아\s*답답하(?:네|다)(?:\s*씨)?|답답하네(?:\s*진짜)?|아니\s*그러니까|그러니까|명\s*받(?:았|겠)습니다|명받았습니다|예\s*알겠습니다|충성|장군님|진짜|아니|어+|아+|음+|저기|자|야|글쎄|뭐냐|그냥|됐고|됐구)[\s,.!?]+/;
// 뜻 같은 말 → 게임이 아는 말 (총사령관 「증병해도 징병으로」)
const MG_SYN = [[/증병|증빙|징빙|모병|신병\s*(모아|뽑아|모집)|병사\s*(를\s*)?(좀\s*)?(모아|뽑아|모집)|군사\s*(를\s*)?(좀\s*)?(모아|뽑아|모집)|병력\s*(을\s*)?(모아|뽑아|모집)|사람\s*(을\s*)?(모아|뽑아)/g, '징병'],
  [/밭\s*갈(아|게|기)?|경작|논밭\s*(일궈|만들어)|땅\s*일궈|농토\s*늘려/g, '개간'], [/장사|교역|무역|장터/g, '시장'], [/성\s*(을\s*)?(고쳐|수리|쌓아|높여)|방벽\s*(고쳐|쌓아)|성곽\s*(고쳐|보수)/g, '성벽 보수'],
  [/공략|쳐들어가|들이쳐|함락시켜|점령해|먹자|먹어|치러\s*가/g, '공격'], [/물러나지\s*말고|후퇴하지\s*말고|빼지\s*말고/g, '물러나지마']];
function mgSyn(t) { let s = String(t); for (const [re, to] of MG_SYN) s = s.replace(re, to); return s; }
function mgStrip(t) { let s = String(t).trim(), p; do { p = s; s = s.replace(MG_FILL, ''); } while (s !== p && s); return s.replace(/\s*(충성)!?$/, '').trim(); }
// 한글 소리 낱자로 풀기 (초성·중성·종성)
const MG_CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', MG_JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ', MG_JONG = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
function mgJamo(s) { let o = ''; for (const ch of s) { const c = ch.charCodeAt(0) - 0xAC00; if (c < 0 || c > 11171) { o += ch; continue; } o += MG_CHO[Math.floor(c / 588)] + MG_JUNG[Math.floor(c % 588 / 28)] + (c % 28 ? MG_JONG[c % 28] : ''); } return o; }
function mgDist(a, b) { const m = a.length, n = b.length; if (Math.abs(m - n) > 3) return 9; let p = Array.from({ length: n + 1 }, (_, j) => j); for (let i = 1; i <= m; i++) { const q = [i]; for (let j = 1; j <= n; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p[n]; }
// 흔한 낱말은 절대 이름으로 바꾸지 않는다
const MG_STOP = new Set('계속 계획 시장 농사 성벽 병력 군사 병사 증원 지원 원군 기병 공격 다음 회의 보고 전투 후퇴 장군 부대 상업 개간 징병 출진 진격 우리 거기 여기 저기 지금 그래 좋아 오케이 알아서 맘대로 얼마 어디 누구 가자 하자 보내 보내줘 보내라 옮겨 사람 시간 이번 저번 먼저 나중 처음 마지막 절반 전부 모두 다들 그냥 빨리 천천히 조금 많이 제일 가장 약한 강한 위치 끝까지 버텨 물러나 철수 클로드 참모 화면 메뉴 단추 기억 체크 나중에 장면 이제 그만 정말 진짜 이거 저거 그거 오늘 내일 달에 이번달 다음달 시작 끝 전법 무쌍 돌격 혼란 화공 불화살 이간 등용 포로 외교 사신 연통 고구려 신라 백제 당나라 왜국 군량 금이 돈이 쌀이 말탄 기마 기마병 궁병 창병 검병 성은 성이 성을 사비성 장수 장군들 누구 어떤 그쪽 이쪽 저쪽 상대 적군 아군 원군 증병 모병 공략 함락 점령 기간 성격 시간 인간 공간 공감 연결 성공 출신 곳간 창고 백성 젊은이 신병 재정 형편 사정 목숨'.split(' '));
const MG_PART = /(에서부터|에서|으로|로부터|까지|한테|에게|께|쪽으로|쪽에|쪽|에는|에도|에|은|는|이|가|을|를|의|도|랑|하고|과|와|로)$/;
// 녹화에서 실제로 틀린 받아쓰기 → 바른 이름 (단어장, 소리 맞추기보다 먼저)
const MG_ALIAS = [['감나도계관|감나도 계관|계관|감관|금간|굼관', '금관'], ['환산주|환산|한산중|한상주|한산', '한산주'], ['테슬라|아슬라|하습라|하스라|하술라|해슬라', '하슬라'], ['와사비완산|만산|왕산|와산', '완산'], ['담나|답라인|답라|탐나|담라', '탐라'], ['돌상|돌살|도산', '돌산'], ['사피', '사비'], ['네주', '내주'], ['서라발|설라벌|서라버', '서라벌'], ['개백|게백|계벡|개배관|개벽|계획장문|계획 장문|계획정보|계획 정보', '계백']];
function mgAlias(t) { let s = String(t);
  for (const [a, b] of MG_ALIAS) s = s.replace(new RegExp(`(^|[\\s,.])(?:${a})(?=[가-힣]{0,5}(?:[\\s,.!?]|$))`, 'g'), (m, p) => p + b);
  s = s.replace(/(^|\s)계획(?=\s*(장군|부대|한테|에게|군))/g, '$1계백'); return s; }
let MG_NAMES = null, MG_NAMES_T = 0;
function mgNames() {
  if (MG_NAMES && Date.now() - MG_NAMES_T < 5000) return MG_NAMES;
  const L = [];
  for (const c of S.cities) { const n = c.name.replace(/\s|\(.*\)/g, ''); L.push({ n, to: c.name, k: 'c', j: mgJamo(n) }); if (/[주성]$/.test(n) && n.length >= 3) L.push({ n: n.slice(0, -1), to: c.name, k: 'c', j: mgJamo(n.slice(0, -1)) }); }
  for (const o of S.offs) if (o.name && o.name.length >= 2 && o.name.length <= 5 && !/\s/.test(o.name)) L.push({ n: o.name, to: o.name, k: 'o', j: mgJamo(o.name) });
  MG_NAMES = L; MG_NAMES_T = Date.now(); return L;
}
function mgFixNames(text) {
  if (!S) return text; const L = mgNames(); const toks = String(text).split(/(\s+)/); const ch = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i]; if (!t.trim() || !/[가-힣]{2,}/.test(t)) continue;
    let stem = t.replace(/[^가-힣]/g, ''), part = ''; const m = stem.match(MG_PART); if (m && stem.length - m[0].length >= 2) { part = m[0]; stem = stem.slice(0, -part.length); }
    if (stem.length < 2 || MG_STOP.has(stem) || MG_STOP.has(stem + part) || L.some(x => x.n === stem)) continue;
    const nxt = (toks[i + 2] || '').replace(/[^가-힣]/g, '');
    const placeCtx = !!part && /^(에서|으로|로|까지|에|쪽으로|쪽|은|는)$/.test(part) || /^(병력|군사|병사|농사|시장|상업|개간|성벽|징병|어디|어딨|위치|공격|쳐|성|군대)/.test(nxt);
    const offCtx = /^(한테|에게|께)$/.test(part) || /^(장군|부대|한테|에게)/.test(nxt);
    const sj = mgJamo(stem); let best = null, b2 = 99;
    for (const x of L) { const d = mgDist(sj, x.j) - (sj[0] === x.j[0] ? .4 : 0); if (!best || d < best.d) { if (best) b2 = best.d; best = { x, d }; } else if (d < b2) b2 = d; }
    best.d = Math.round(best.d + (sj[0] === best.x.j[0] ? .4 : 0)); b2 = b2 === best.d - .4 ? best.d : b2;
    if (!best) continue;
    const ctxOk = best.x.k === 'c' ? placeCtx : offCtx;
    const lim = sj.length <= 4 ? 1 : (ctxOk ? (sj.length >= 7 ? 3 : 2) : 1);
    if (best.d > lim || best.d === 0 || Math.abs(b2 - best.d) < .3 || (best.x.k === 'o' && !offCtx)) continue;
    toks[i] = t.replace(/[가-힣]+/, best.x.to.replace(/\s/g, '') + part); ch.push(`${stem}→${best.x.to}`);
  }
  if (ch.length) MG.log.push('이름 고침 ' + ch.join(', '));
  return toks.join('');
}
// 명령어 소리 맞추기 (총사령관 「괴간 같은 비슷한 말도 개간으로」): 낱자 무게 거리. 창 단추에 있는 낱말은 더 너그럽게
const MG_CMDW = ['개간', '농사', '시장', '상업', '징병', '훈련', '성벽', '보수', '등용', '증원', '증원군', '기병', '돌격', '후퇴', '공격', '출진', '진격', '철수', '연통', '이간', '전법', '무쌍'];
const MG_SIM = [['ㅐㅔㅚㅙㅞㅖㅒ', .3], ['ㅏㅘ', .5], ['ㅓㅗㅕ', .5], ['ㅜㅡㅠ', .5], ['ㅣㅟㅢ', .5], ['ㄱㅋㄲ', .3], ['ㄷㅌㄸ', .3], ['ㅂㅍㅃ', .3], ['ㅈㅊㅉ', .3], ['ㅅㅆ', .3], ['ㄴㄹ', .5], ['ㅇㅎ', .5], ['ㅁㅂ', .7]];
function mgSub(a, b) { if (a === b) return 0; for (const [g, c] of MG_SIM) if (g.includes(a) && g.includes(b)) return c; return 1; }
function mgWDist(a, b) { const m = a.length, n = b.length; let p = Array.from({ length: n + 1 }, (_, j) => j * .8); for (let i = 1; i <= m; i++) { const q = [i * .8]; for (let j = 1; j <= n; j++) q[j] = Math.min(p[j] + .8, q[j - 1] + .8, p[j - 1] + mgSub(a[i - 1], b[j - 1])); p = q; } return p[n]; }
const MG_CMDJ = MG_CMDW.map(w => ({ w, j: mgJamo(w) }));
function mgFixCmd(text) {
  const btn = $('modal').classList.contains('on') ? nrm($('mbox').textContent) : '';
  const L = S ? mgNames() : [];
  return String(text).split(/(\s+)/).map(t => {
    if (!/[가-힣]{2,}/.test(t)) return t; const m = t.match(/^([가-힣]{2,3}?)(해라|하라|해|좀|을|를|은|는|이|가|도|부터|시켜|하자|해줘|군)?([^가-힣]*)$/); if (!m) return t;
    const stem = m[1]; if (MG_CMDW.includes(stem) || MG_STOP.has(stem) || L.some(x => x.n === stem)) return t;
    const sj = mgJamo(stem); let best = null; for (const x of MG_CMDJ) { if (Math.abs(x.j.length - sj.length) > 2) continue; const d = mgWDist(sj, x.j); if (!best || d < best.d) best = { x, d }; }
    if (!best) return t; const lim = btn.includes(best.x.w) ? 1.6 : 1.05;
    if (best.d > lim) return t; MG.log.push(`명령어 소리 ${stem}→${best.x.w}`); return best.x.w + (m[2] || '') + m[3];
  }).join(''); }
const MG_BACK = /^(?:네|예|응|음|흠|어|오|아|에이|그래|그렇지|그럼|좋아|됐다|이렇게|요렇게|저렇게|이거는|요거는|저거는|그러니까|잠깐|잠깐만|아이고|아이구|허허|허|참|이겼다|졌네|졌다|답답하네|답답하다|씨|진짜|이게뭐야|뭐야이게|아하|그렇구나|그렇군|맞아|맞다|그치|오호|에휴|하|적혀있는데|있는데)+$/;
function mgCities(h, pool) { const r = []; const taken = new Array(h.length).fill(false);
  for (const c of pool.slice().sort((a, b) => b.name.length - a.name.length)) { const nm = c.name.replace(/\s|\(.*\)/g, ''); let i = h.indexOf(nm); while (i >= 0) { if (!taken.slice(i, i + nm.length).some(Boolean)) { r.push({ c, i, e: i + nm.length, after: h.slice(i + nm.length, i + nm.length + 4) }); for (let k = i; k < i + nm.length; k++) taken[k] = true; } i = h.indexOf(nm, i + 1); } }
  return r.sort((a, b) => a.i - b.i); }
function mgVisBtns() { return [...$('mbox').querySelectorAll('[data-m]')].filter(b => b.offsetParent); }
function mgClick(b, why) { if (STAFF.speaking) hush('말로 명령'); MG.log.push(`단추 ${b.textContent.trim()} (${why})`); b.click(); return true; }
function mgModal(h0) { let h = h0;
  const bs = mgVisBtns(); if (!bs.length) return false;
  const lab = b => nrm(b.textContent.replace(/\(.*?\)/g, ''));
  const find = re => bs.find(b => re.test(lab(b)));
  if (bs.some(b => b.dataset.m === 'reinf' || b.dataset.kw === 'more')) h = h.replace(/징병(?=보내|좀|빨리|$)/, '증원군');
  if (STAFF.ctx && /(누가|누구|어떤|어느).*(졌|깨졌|부대|장수)|깨졌|어디전투|어디서싸/.test(h) && !/(보내|증원|기병|후퇴|물러)/.test(h)) { _mgHeard('어디야', ['어디야']); return true; }
  // 부정 먼저: 「물러나지 마」 = 버티기
  if (/(물러나지마|후퇴하지마|빼지마|물러서지마|후퇴는안)/.test(h)) { const b = find(/끝까지|싸워|버텨|버틴|버티/); if (b) return mgClick(b, '버티기'); }
  if (/(후퇴|물러나|물러서|철수|빼$|^빼|빼라|빼줘|빼자|돌아와|빠져|도망)/.test(h)) { const b = find(/물러|후퇴|철수/); if (b) return mgClick(b, '후퇴'); }
  if (/(끝까지|버텨|버티|계속싸|싸워라|싸워$|맞서)/.test(h)) { const b = find(/끝까지|싸워|버텨|버틴|버티/); if (b) return mgClick(b, '버티기'); }
  if (/(전투|싸움).*(그만|안볼|안봐|끄|꺼|건너|스킵|보지마|안보여|필요없)/.test(h) || /^(전투보고|싸움보고)(끄|꺼|그만)/.test(h)) { const b = bs.find(b => b.dataset.m === 'fast') || find(/전투보고끄|보고끄기/); if (b) return mgClick(b, '전투 보고 끄기'); }
  // 단추 글자가 말 속에 그대로 있으면 그 단추 (긴 것부터)
  const inc = bs.map(b => ({ b, l: lab(b) })).filter(x => x.l.length >= 3 && h.includes(x.l)).sort((a, b) => b.l.length - a.l.length)[0];
  if (inc) return mgClick(inc.b, '단추 글자');
  // 「증원」「기병」 받아쓰기 흔들림: 단추가 있으면 그것
  if (/(증원|지원군|지원병력|원군|병력더|군사더|병사더|병력보내|병력좀|병력붙|원병)/.test(h) && !/기병|기마|말탄/.test(h)) { const b = bs.find(b => b.dataset.m === 'reinf' || b.dataset.kw === 'more') || find(/증원|병력을더|병력더/); if (b) return mgClick(b, '증원'); }
  if (/(기병|기마|말탄|기벼|기병대)/.test(h)) { const b = bs.find(b => b.dataset.m === 'cav' || b.dataset.kw === 'cav') || find(/기병/); if (b) return mgClick(b, '기병'); }
  // 「그래 넘어가」「오케 다음」 = 권하는 단추 (다음 달로 넘기지 않음)
  if (/(넘어가|넘어가자|넘겨|다음으로|^다음|^계속|^됐어|^확인|^진행)(자|해|요)?$/.test(h) && !/(달|턴|전투보고)/.test(h) || /^(오케이|오케|오키)(다음|넘어가|진행|가자)?$/.test(h)) { const b = $('mbox').querySelector('[data-kw="ok"]') || bs.find(b => b.classList.contains('main')) || bs[0]; if (b) return mgClick(b, '넘어가기'); }
  if (/(관둬|관두자|다음에하자|나중에하자|하지말자|안할래|됐다그만|그만해)/.test(h)) { const b = bs.find(b => b.dataset.kw === 'no') || find(/그만|아니|취소|거두/); if (b) return mgClick(b, '그만'); }
  // 작전 회의: 「완산에서 보내」「금관 병력으로 가」 = 출발 성 바꿔 그 성 병력으로 바로
  const ttl = $('mbox').querySelector('h2')?.textContent || '';
  if (/작전/.test(ttl) && /(에서|병력으로|군사로|병력으로가|에서내|에서보내)/.test(h)) {
    const mine = mgCities(h, S.cities.filter(c => c.owner === S.player)); const mt = nrm($('mbox').textContent);
    const tgt = S.cities.filter(c => c.owner && c.owner !== S.player && atWar(S.player, c.owner)).map(c => ({ c, i: mt.indexOf(nrm(c.name)) })).filter(x => x.i >= 0).sort((a, b) => a.i - b.i)[0]?.c;
    const src = mine.filter(x => !/^말고/.test(x.after)).pop()?.c;
    if (src && tgt) { if (STAFF.speaking) hush('말로 명령'); const r = modalRes; if (r) r('x'); setTimeout(() => staffSay(directAttack(src, tgt)), 120); MG.log.push(`출발 성 바꿈 ${src.name}→${tgt.name}`); return true; }
  }
  return false;
}
function mgMap(text, h) {
  const mine = fCities(S.player);
  // 되물은 뒤 「네」: 맨 앞 후보를 실행
  const hb = $('hintBar'); if (hb?.classList.contains('on') && /^(네|예|응|그래|맞아|그거|오케이|좋아|어)(요|야|해)?$/.test(h)) { const b = hb.querySelector('button'); if (b) { hb.classList.remove('on'); MG.log.push('되묻기 → ' + b.dataset.p); heardFinal(b.dataset.p); return true; } }
  if (MG_BACK.test(h) && !STAFF.nextAsk && !STAFF.pendTr && !STAFF.atkAsk && !(window.SAI && SAI.pend)) { MG.log.push('맞장구(조용히)'); return true; }
  // 방금 보고한 부대(STAFF.ctx)에: 「빼」「끝까지 싸워」 — 「계속 싸워라」가 다음 달 넘기기로 잘못 가지 않게
  if (STAFF.ctx && Date.now() - STAFF.ctx.t < 15 * 60e3 && S.armies.some(x => x.id === STAFF.ctx.id)) {
    if (/(물러나지마|물러서지마|후퇴하지마|빼지마|물러서지말|물러나지말)/.test(h) || /(끝까지|버텨|버티|계속싸|싸워라|싸워$|맞서|죽어도|싸운다|밀어붙|돌격)/.test(h)) { if (S.staff) S.staff.quiet = true; staffSay(`예, ${STAFF.ctx.lead} 부대 끝까지 싸웁니다. 충성!`); MG.log.push('버티기(지도)'); return true; }
    if (/(누구한테|누구에게|어떤장수|어떤부대|누가졌|어디서졌|졌어$|깨졌어)/.test(h)) return _mgHeard('어디야', ['어디야']), true;
    if (/^(그쪽|거기|그부대|저기|그곳)/.test(h) && /(원군|증원|병력|군사|기병)/.test(h) && typeof sendReinf === 'function') { const a = S.armies.find(x => x.id === STAFF.ctx.id); staffSay(sendReinf(a, /기병/.test(h), null)); return true; }
    if (/(살려|빼라|빼$|빼줘|빼자|피해|도망|물러|후퇴|철수|돌아와)/.test(h) && !/(빼지마|물러나지마|물러서지마|지마|지말)/.test(h)) return _mgHeard('후퇴해', ['후퇴해']), true;
    if (/^(빼|빼라|빼줘|빼자|일단빼|빠져|돌아와|성으로돌아와|가까운성으로빼|도망)/.test(h)) return _mgHeard('후퇴해', ['후퇴해']), true;
  }
  const hits = mgCities(h, S.cities);
  // 나라 살림 묻는 말: 쌀·돈·날짜·전체 병력
  if (!hits.length && /(얼마|몇|남았|있어|있니|있냐|돼|되나|언제|이야|야$|냐$)/.test(h) && !/(보내|공격|징병|시장|농사|개간)/.test(h)) { const fa = F(S.player);
    let a = null;
    if (/(쌀|군량|식량|양식|곡식|먹을)/.test(h)) a = `군량은 ${fmt(fa.food)}입니다.`;
    else if (/(돈|(?<![지방])금(?!관)|재정|재물)/.test(h)) a = `나라 금은 ${fmt(fa.gold)}입니다.`;
    else if (/(몇월|몇년|날짜|몇달|지금언제|무슨달|몇월이)/.test(h)) a = `지금은 ${S.year}년 ${S.month}월입니다.`;
    else if (/(전체|총|우리|아군|다합)/.test(h) && /(병력|군사|병사|군대)/.test(h)) { const cs = fCities(S.player).reduce((t, c) => t + c.troops, 0), as = S.armies.filter(x => x.f === S.player).reduce((t, x) => t + x.troops, 0); a = `우리 병력은 모두 ${fmt(cs + as)}명입니다. 성에 ${fmt(cs)}, 나가 있는 부대에 ${fmt(as)}.`; }
    if (a) { if (STAFF.speaking) hush('질문'); staffSay(a); MG.log.push('살림 답'); return true; } }
  { const sn = mgSense(h); if (sn && !hits.length && !/(보내|공격|쳐|증원|징병|시장|농사|개간|성벽|후퇴|출진|진격|옮|이동|어디|몇|얼마|계백|부대|가져|빼|뺏|살려|도와|보태|모아|뽑)/.test(h)) { if (STAFF.speaking) hush('말'); staffSay(sn); MG.log.push('센스 답'); return true; } }
  // 「제일 약한 성」「병력 제일 없는 데」: 판 숫자로 바로 답
  if (/(제일|가장|젤)/.test(h) && /(약|없|적|만만|허술)/.test(h) && !/(공격|쳐|보내)/.test(h)) {
    const ours = /(우리|아군)/.test(h); let L = ours ? mine : S.cities.filter(c => c.owner && c.owner !== S.player && atWar(S.player, c.owner));
    if (!ours) { const near = L.map(c => ({ c, d: Math.min(...mine.map(m => hdist(CITY_HEX[m.id], CITY_HEX[c.id]))) })).filter(x => x.d <= 12).map(x => x.c); if (near.length) L = near; }
    const c = L.sort((a, b) => a.troops - b.troops)[0];
    if (c) { if (STAFF.speaking) hush('질문'); focusHex(CITY_HEX[c.id], c.name); staffSay(ours ? `우리 성 가운데 ${eun(c.name)} 병력이 가장 적습니다. ${fmt(c.troops)}명입니다.` : `가까운 적 성 가운데 ${eun(c.name)} 가장 약합니다. ${F(c.owner)?.n || ''} 성, 수비 ${fmt(c.troops)}명입니다. 「${c.name} 공격」 하시면 작전 회의를 엽니다.`); return true; } }
  // 「귀실복신에게 징병 시켜」: 장수 이름 + 내정 = 그 장수가 있는 성에서 그 장수로
  { const act = /징병/.test(h) ? 'recruit' : /성벽/.test(h) ? 'wall' : /(시장|상업)/.test(h) ? 'comm' : /(개간|농사|농업)/.test(h) ? 'agri' : null;
    const o = act && S.offs.filter(x => x.st === 'serve' && x.f === S.player && x.name.length >= 2).sort((a, b) => b.name.length - a.name.length).find(x => h.includes(nrm(x.name)));
    if (o) { const c = cityById(o.city); if (STAFF.speaking) hush('말로 명령');
      if (!c || o.army != null) { staffSay(`${o.name} 장군은 지금 성에 있지 않고 부대에 나가 있습니다.`); return true; }
      if (o.done) { staffSay(`${o.name} 장군은 이번 달 이미 일했습니다. 다음 달에 맡기겠습니다.`); return true; }
      const m = doAct(c, act, o); staffSay(`명 받았습니다. ${c.name}에서 ${o.name} 장군이 ${({ recruit: '징병', wall: '성벽 보수', comm: '시장', agri: '개간' })[act]}합니다. ${m}`); MG.log.push(`장수 내정 ${o.name} ${act}`); return true; } }
  // 「계백 장군한테 병력 보내줘」: 나가 있는 우리 부대 장수 이름 + 증원
  if (!hits.length && /(증원|지원|원군|병력|군사|병사|기병|기마|말탄)/.test(h) && /(보내|보태|붙여|줘|해)/.test(h)) {
    const a = S.armies.filter(x => x.f === S.player).find(x => x.offs.some(id => { const o = offById(id); return o && h.includes(nrm(o.name)); })) || (/(결사대)/.test(h) ? S.armies.find(x => x.f === S.player && /결사대/.test(x.label || '')) : null);
    if (a && typeof sendReinf === 'function') { if (STAFF.speaking) hush('말로 명령'); MG.log.push('장수 부대 증원'); staffSay(sendReinf(a, /(기병|기마|말탄)/.test(h), null)); return true; } }
  // 「A에서 B로」 성끼리 병력
  if (hits.length >= 2 || (hits.length === 1 && /(보내|옮|이동|넘겨|보태|돌려)/.test(h))) {
    let hh = h.replace(/[가-힣]+(으로|로)가지말고/, ''); const H = mgCities(hh, S.cities);
    const srcH = H.find(x => /^(에서|서|병력|군사|병사|애들|의병력|에있는|에있는군사|군대)/.test(x.after)) || H.find(x => /^에(?!서)/.test(x.after) && H.some(y => y !== x && /^(으로|로|까지|쪽)/.test(y.after)));
    const dstH = H.find(x => x !== srcH && /^(으로|로|까지|쪽|에보|에증|에병|에군|에보태|에)/.test(x.after));
    if (/(\d+|[일이삼사오육칠팔구십]+|한|두|세|네|다섯)(천|만|백)/.test(hh)) return false; /* 1229o: 「병력 5천 보내」 숫자가 있으면 본판이 그 수만큼 (말귀가 전부 보내던 것) */
    if (srcH && dstH && srcH.c.owner === S.player && dstH.c.owner === S.player && srcH.c !== dstH.c && /(보내|보낼|옮|이동|넘겨|보태|돌려|증원|가|병력|군사|병사|$)/.test(hh.slice(dstH.e))) {
      if (STAFF.speaking) hush('말로 명령'); MG.log.push(`성끼리 ${srcH.c.name}→${dstH.c.name}`); staffSay(window.HD_CMD.transfer(srcH.c.name, dstH.c.name)); return true; }
  }
  // 「○○에서 △△로」인데 ○○를 못 알아들었으면 엉뚱한 성을 내보내지 말고 묻는다
  if (/(보내|옮|이동|넘겨|보태|증원|으로$|로$)/.test(h)) { const m = String(text).match(/([가-힣]{2,})에서/); if (m && !mgCities(nrm(m[0]), S.cities).length && hits.some(x => /^(으로|로|까지|쪽)/.test(x.after))) { staffSay(`「${m[1]}」가 어느 성입니까? 우리 성은 ${mine.map(c => c.name).join('·')}입니다.`); MG.log.push('모르는 출발 성 되물음'); return true; } }
  if (hits.length === 1) { const c = hits[0].c;
    if (/(병력|군사|병사|군대|사람)/.test(h) && /(얼마|몇|있어|있냐|있니|은$|는$|돼|되나|되냐)/.test(h) && !/(보내|옮|증원|징병|모아|뽑)/.test(h)) {
      if (STAFF.speaking) hush('질문'); const offs = S.offs.filter(o => o.st === 'serve' && o.f === c.owner && o.city === c.id && o.army == null).map(o => o.name);
      focusHex(CITY_HEX[c.id], c.name); staffSay(c.owner === S.player ? `${eun(c.name)} 병력 ${fmt(c.troops)}명입니다.${offs.length ? ` 장수는 ${offs.slice(0, 3).join(', ')}.` : ' 장수는 없습니다.'}` : `${eun(c.name)} ${F(c.owner)?.n || '남의'} 성, 병력 약 ${fmt(c.troops)}명입니다.`); return true; }
    if (/(어디|어딨|위치|있는데|어느쪽)/.test(h) && !/(보내|공격|쳐)/.test(h)) { if (STAFF.speaking) hush('질문'); focusHex(CITY_HEX[c.id], c.name); staffSay(`${eun(c.name)} 여기, 깜빡이는 곳입니다. ${c.owner === S.player ? '우리 성' : (F(c.owner)?.n || '빈') + ' 성'}, 병력 ${fmt(c.troops)}명.`); return true; }
  }
  return false;
}

/* ───── 3판: 두루뭉술 알아듣기 (총사령관 「웬만한 말은 다 알아먹게, 센스 만점」) ─────
   ① 뜻 낱말(돈·먹을 것·튼튼·키워·도와줘…)로 가장 그럴듯한 일을 골라 바로 하고 짧게 말함
   ② 그래도 못 알아들으면 후보를 점수로 골라 되돌릴 수 있는 일이면 실행, 아니면 「혹시 ○○입니까?」
   ③ 「아니」 = 방금 짐작한 일을 통째로 되돌리고 다음 후보를 여쭘 (짐작 기록이 없으면 본판 HD_UNDO)
   ④ 명령이 아닌 말(칭찬·불평·졸림·배고픔·날씨·재미)은 센스 있게 짧게 받음 */
const MG_INT = [
  ['comm', /(돈|(?<![지방])금(?!관)|재물|세금|재정|부자|벌게|벌어|벌자|벌이|장사|시장|상업|교역|무역|장터|상인|돈줄)/],
  ['agri', /(먹을|먹여|먹이|배불|굶|쌀|곡식|군량|식량|양식|곳간|창고|풍년|수확|추수|씨뿌|모내|농사|농업|밭|논|개간|일궈)/],
  ['recruit', /(군사|병사|병력|사람|장정|군대|신병|젊은이).{0,6}(늘|모아|모으|모집|뽑|불려|키워|더|채워|보충)|징병|모병|입대/],
  ['wall', /(튼튼|단단|성벽|방어|수비|지키게|막게|요새|성곽|해자|철벽|성을높|성높|성좀높|성을좀높|성쌓)/],
  ['grow', /(키워|키우|살림|발전|개발|펴|잘살|살기좋|부강|번성|부흥|알아서|좋게|손봐|가꿔|돌봐)/],
];
function mgDomCity(k) { const mine = fCities(S.player).filter(c => idleIn(c).length); if (!mine.length) return null;
  const key = { comm: 'comm', agri: 'agri', wall: 'def', recruit: 'troops' }[k]; return key ? mine.sort((a, b) => a[key] - b[key])[0] : mine[0]; }
function mgDoDom(c, k) { const word = { comm: '시장', agri: '농사', wall: '성벽', recruit: '징병', grow: '알아서' }[k];
  if (!idleIn(c).length) { staffSay(`${c.name}엔 이번 달 일할 장수가 없습니다. 다른 성에 맡길까요?`); return true; }
  mgSnap(`${c.name} ${word}`); const r = String(window.HD_CMD.domestic(`${c.name} ${word}`) || ''); const v = k === 'grow' ? '알맞은 일을' : { comm: '시장을', agri: '개간을', wall: '성벽 보수를', recruit: '징병을' }[k]; staffSay(/(없|모자|못)/.test(r) ? r : `${c.name}, ${v} 하겠습니다. 아니면 「아니」 하십시오.`); return true; }
function mgIntentMap(h) {
  if (/(어디|어딨|몇|얼마|누구|왜|뭐야|어때|어떻|보여|사정|상황)/.test(h)) return false; // 묻는 말은 게임·두뇌가
  const hits = mgCities(h, fCities(S.player));
  if (hits.length <= 1) { const hx = hits.reduce((a, x) => a.replace(nrm(x.c.name), ' '), h); const it = MG_INT.find(([k, re]) => re.test(hx));
    if (it && /(해|줘|봐|라|자|게|지어|늘려|키워|펴|모아|해라|좀|$)/.test(hx)) { if (it[0] === 'grow' && (!hits.length || /(전부|모두|다들|전체)/.test(h))) return false; const c = hits[0]?.c || mgDomCity(it[0]); if (c) { if (STAFF.speaking) hush('말로 명령'); MG.log.push(`뜻 짐작 ${c.name} ${it[0]}`); return mgDoDom(c, it[0]); } } }
  // 우리 부대 돕기: 「계백 좀 도와줘」「결사대 보태 줘」
  if (/(도와|도우|보태|힘|구해|살려|지원|돕|밀어줘|지켜줘|챙겨|붙여|실어)/.test(h)) { const a = S.armies.filter(x => x.f === S.player).find(x => x.offs.some(id => { const o = offById(id); return o && h.includes(nrm(o.name)); }) || (/결사대/.test(h) && /결사대/.test(x.label || '')));
    if (a && typeof sendReinf === 'function') { if (STAFF.speaking) hush('말로 명령'); mgSnap('증원'); staffSay(sendReinf(a, /(말|기병|기마)/.test(h), null)); return true; } }
  // 「서라벌 한번 쳐볼까」「내주 따먹자」
  if (/(쳐|치자|칠까|따먹|먹자|뺏|빼앗|가져|차지|접수|함락|정복|무찔|박살|깨부|밀어버|쓸어|공격)/.test(h)) { const e = mgCities(h, S.cities.filter(c => c.owner && c.owner !== S.player))[0]?.c; if (e) return _mgHeardRef(`${e.name} 공격`, [`${e.name} 공격`]), true; }
  return false; }
function mgIntentModal(h) {
  const bs = mgVisBtns(); if (!bs.length) return false; const lab = b => nrm(b.textContent);
  const pick = (test, why) => { const b = bs.find(test); return b ? mgClick(b, why) : false; };
  if (/(말타|말탄|기마|기병|말에|말을)/.test(h) && pick(b => b.dataset.m === 'cav' || b.dataset.kw === 'cav' || /기병/.test(lab(b)), '뜻: 기병')) return true;
  if (/(사람|병력|군사|원군|도와|지원|증원|더|많이|데려)/.test(h) && (/(보내|붙여|데려|줘|가|많이|좀|빨리|얼른)/.test(h) || /^(지원|증원|원군)/.test(h)) && pick(b => b.dataset.m === 'reinf' || b.dataset.kw === 'more' || /증원|병력을더/.test(lab(b)), '뜻: 증원')) return true;
  if (/(보기싫|안봐|그만봐|안볼|지겨|길어|스킵|패스)/.test(h) && pick(b => b.dataset.m === 'fast' || /보고끄/.test(lab(b)), '뜻: 전투 보고 끄기')) return true;
  if (/(살려|빼|피해|도망|물러|후퇴)/.test(h) && !/(빼지마|물러나지마)/.test(h) && pick(b => b.dataset.kw === 'no' && /물러|후퇴|버틴/.test(lab(b)) || /물러|후퇴/.test(lab(b)), '뜻: 후퇴')) return true;
  if (/(싸운|싸워|버텨|버틴|죽어도|끝까지|맞서|밀어붙)/.test(h) && pick(b => /끝까지|싸워|버텨|버틴/.test(lab(b)), '뜻: 버티기')) return true;
  if (/(참자|참아|말자|그만|안해|다음에|나중에|취소|거둬|관둬|접어|안가|보류)/.test(h) && pick(b => b.dataset.kw === 'no' || /그만|아니|취소|거두|아직|멈추/.test(lab(b)), '뜻: 그만')) return true;
  if (/(알았|알겠|그래|오케|고고|가자|좋아|됐어|확인|그렇게|콜|당연|물론|진행|해라|하자)/.test(h) && pick(b => b.dataset.kw === 'ok' || b.classList.contains('main'), '뜻: 권하는 것')) return true;
  return false; }
// 짐작 실행 되돌리기
function mgSnap(label) { try { MG.u = { snap: JSON.stringify(snap()), label, t: Date.now() }; } catch (e) { MG.u = null; } }
function mgUndo() {
  const u = MG.u; if (u && Date.now() - u.t < 30000) { MG.u = null; try { if (modalRes) { const r = modalRes; modalRes = null; r('__undo'); } } catch (e) {} $('modal').classList.remove('on'); document.body.classList.remove('mdim');
    load(JSON.parse(u.snap)); refresh(); draw(); autosave(); const nx = (MG.alt || []).shift();
    if (nx) { MG.ask = { p: nx, t: Date.now() }; staffSay(`예, 「${u.label}」 거두었습니다. 혹시 「${nx}」입니까?`); } else staffSay(`예, 「${u.label}」 거두었습니다. 다시 말씀해 주십시오.`); return true; }
  return false; }
function mgUndoAny() { if (mgUndo()) return true; if (typeof window.HD_UNDO === 'function') { const r = window.HD_UNDO(); if (r) { staffSay(`예, 「${r}」 거두었습니다.`); return true; } } return false; }
MG.undo = mgUndo; // 본판의 「아니」 처리가 먼저 부름: 짐작 실행을 되돌렸으면 true
// 못 알아들었을 때: 후보 점수 → 되돌릴 수 있으면 실행, 아니면 한 번 여쭘. 명령이 아닌 말은 센스 있게
const MG_RISK = /(다음달|넘어가|출진|공격|진격|처형|베어|죽여|동맹|파기|선전|전부|모두|전군|항복|풀어|가둬|등용|이간|처분)/;
function mgScore(h, p) { const q = nrm(p); const bi = s => { const r = new Set(); for (let i = 0; i < s.length - 1; i++) r.add(s.slice(i, i + 2)); return r; }; const hb = bi(h), pb = bi(q); let n = 0; for (const x of pb) if (hb.has(x)) n++; let c = 0; for (const ch of new Set(q)) if (h.includes(ch)) c++; return (n + c * .25) / Math.max(1, Math.sqrt(pb.size)); }
function mgSense(h) {
  const R = [[/(잘했|잘한다|잘하네|훌륭|최고|대단|멋지|굿|좋았)/, ['황공합니다, 장군님. 다 장군님 지휘 덕입니다. 충성!', '과찬이십니다. 더 잘 모시겠습니다.']],
    [/(수고|고마|고맙|감사)/, ['장군님이야말로 수고 많으셨습니다. 충성!', '당연한 일을 했을 뿐입니다.']],
    [/(못알아|말귀|답답|바보|멍청|짜증|왜이래|엉망)/, ['송구합니다. 한 번만 더 말씀해 주시면 바로 받들겠습니다.', '죄송합니다, 장군님. 귀를 더 씻고 듣겠습니다.']],
    [/(졸리|졸려|피곤|잠온|자야|잘래)/, ['장군님, 오늘은 여기서 쉬셔도 판은 그대로 지켜 두겠습니다.', '진중에서도 잠은 보약입니다. 쉬십시오, 장군님.']],
    [/(배고|배고파|밥|출출)/, ['군량 창고는 넉넉합니다만 장군님 진지는 따로 챙기셔야 합니다.', '배가 든든해야 전쟁도 이깁니다. 진지 드시고 오십시오.']],
    [/(날씨|비오|눈오|덥|춥)/, ['하늘이 우리 편이면 좋겠습니다, 장군님.', '날씨도 전략입니다. 겨울엔 군량이 더 듭니다.']],
    [/(재밌|재미|신난|좋다|좋네|최고)/, ['장군님이 즐거우시면 전군 사기도 오릅니다!', '저도 신납니다, 장군님. 다음 수 가시지요.']],
    [/(이겼|승리|만세|크하|하하|^와|우와|와우|대박|헐)/, ['장군님 만세! 백제 만세!', '역시 장군님이십니다!']]];
  for (const [re, L] of R) if (re.test(h)) return L[Math.floor(Math.random() * L.length)];
  return null; }
const _mgAsk2 = askAgain2;
askAgain2 = function (heard, opts, amb, extra) {
  try { if (!MG.on || !S || $('title')?.classList.contains('on')) return _mgAsk2(heard, opts, amb, extra);
    const h = nrm(heard); const sense = mgSense(h); const open = $('modal').classList.contains('on');
    let C = open ? mgVisBtns().map(b => ({ p: b.textContent.trim(), b })) : (typeof hintCands === 'function' ? hintCands() : []).map(p => ({ p }));
    C = C.map(x => Object.assign(x, { s: mgScore(h, x.p) })).sort((a, b) => b.s - a.s);
    const top = C[0], second = C[1];
    if (sense && (!top || top.s < 1.6)) { staffSay(sense); MG.log.push('센스 답'); return; }
    if (top && top.s >= .9) {
      MG.alt = C.slice(1, 3).filter(x => x.s >= .6).map(x => x.p);
      const risky = MG_RISK.test(nrm(top.p)) || (top.b && /no|ok/.test(top.b.dataset.kw || '') && false);
      if (!risky && (!second || top.s - second.s >= .25)) { mgSnap(top.p); if (top.b) { mgClick(top.b, '짐작'); } else _mgHeardRef(top.p, [top.p]); setTimeout(() => staffSay(`「${top.p}」로 알아듣고 했습니다. 아니면 「아니」 하십시오.`), 300); MG.log.push('짐작 실행 ' + top.p); return; }
      MG.ask = { p: top.p, b: top.b, t: Date.now() }; staffSay(`「${top.p}」 할까요?`); MG.log.push('짐작 여쭘 ' + top.p); return; }
    if (sense) { staffSay(sense); return; }
    if (!open && h.length <= 6) { staffSay(['예, 장군님.', '예, 듣고 있습니다.', '말씀하십시오, 장군님.'][h.length % 3]); MG.log.push('짧은 말 받음'); return; }
  } catch (e) { MG.log.push('짐작 오류 ' + e.message); }
  return _mgAsk2(heard, opts, amb, extra); };

const _mgHeard = heardFinal;
function _mgHeardRef(t, a) { return _mgHeard(t, a); }
heardFinal = function (text, alts) {
  if (!MG.on || !S || !text) return _mgHeard(text, alts);
  { const h0 = nrm(text);
    if (/^(아니|아냐|아니야|아니요|그거아니|그거말고|틀렸어|잘못|취소|되돌려|원래대로)(야|해|다|라|요)?$/.test(h0) && (MG.u && Date.now() - MG.u.t < 30000 || typeof window.HD_UNDO === 'function') && !(MG.ask && Date.now() - MG.ask.t < 30000) && !$('modal').classList.contains('on')) { if (mgUndo()) return; return _mgHeard(text, alts); }
    if (MG.ask && Date.now() - MG.ask.t < 30000) { const a = MG.ask;
      if (/^(네|예|응|그래|맞아|그거|오케이|오케|좋아|어|해|하자|그렇게)(요|야|해)?$/.test(h0)) { MG.ask = null; mgSnap(a.p); if (a.b && a.b.isConnected) mgClick(a.b, '여쭘 답'); else _mgHeard(a.p, [a.p]); return; }
      if (/^(아니|아냐|아니야|말고|됐어|그만)/.test(h0)) { MG.ask = null; const nx = (MG.alt || []).shift(); if (nx) { MG.ask = { p: nx, t: Date.now() }; staffSay(`그럼 「${nx}」입니까?`); } else staffSay('예, 다시 말씀해 주십시오.'); return; } } }
  const raw = text; let t = mgStrip(text); if (!t) { MG.log.push('불평만(조용히)'); return; }
  t = t.replace(/(이|니|네|너|지|니가|네가)\s*맘대로\s*(해|하세요|하라|해라)/, '알아서 해');
  if (/^(클로드|클라우드|크로드|글로드|클로즈)/.test(nrm(t)) || /(기억해|체크해|메모해|적어놔|적어둬|이거고쳐|나중에(고쳐|봐|체크))/.test(nrm(t))) return _mgHeard(raw, alts); // 메모는 게임·견본이 받음
  const t2 = mgSyn(mgFixNames(mgFixCmd(mgAlias(typeof fixHeard === 'function' ? fixHeard(t) : t).replace(/(이|니|네|너|지|니가|네가)\s*맘대로\s*(해|하세요|하라|해라)/, '알아서 해'))));
  const h = nrm(typeof fixHeard === 'function' ? fixHeard(nrm(t2)) : t2);
  if (h !== nrm(raw)) MG.log.push(`「${raw}」→「${t2}」`);
  if ($('modal').classList.contains('on')) { if (mgModal(h) || mgIntentModal(h)) return; }
  else if (!$('title')?.classList.contains('on') && (mgMap(t2, h) || mgIntentMap(h))) return;
  return _mgHeard(t2, [t2]);
};
window.MG = MG;


/* ===== 군량 경보 (1228j, 총사령관 화면: 군량 0인데 참모가 「상업」을 건의) ===== */
function foodOutlook(f) { // 다음 달 군량 증감 어림 (economy와 같은 셈, 9월 추수 제외)
  const fa = F(f); let fo = 0, up = 0, upFar = 0;
  for (const c of fCities(f)) { fo += c.agri * terrRatio(c) / 2.4; up += c.troops; }
  for (const a of fArmies(f)) { const u = a.troops * 1.3; up += u; if (a.cut || S.tOwn[a.q] !== f) upFar += u; }
  const m = S.month % 12 + 1, winter = m === 12 || m <= 2, k = winter ? 1.25 : 1;
  const net = Math.round(fo * (m === 9 ? 6 : .5) - up / 110 * k);
  return { food: fa.food, net, far: Math.round(upFar / 110 * k), months: net < 0 ? Math.max(0, Math.floor(fa.food / -net)) : 99 };
}
function koCnt(n) { return n <= 0 ? '이번' : n <= 10 ? ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'][n] : String(n); }
function foodLow() { const o = foodOutlook(S.player); return o.food <= 0 || (o.net < 0 && o.months <= 3); }
function farArmies() { return fArmies(S.player).filter(a => a.cut || S.tOwn[a.q] !== S.player); }
function pullBack(list) { const mine = fCities(S.player); let n = 0; for (const a of list) { const c = mine.slice().sort((x, y) => hdist(a.q, CITY_HEX[x.id]) - hdist(a.q, CITY_HEX[y.id]))[0]; if (c) { setDest(a, CITY_HEX[c.id]); n++; } } draw(); return n; }
function buyRice() { undoMark('쌀 사들이기'); const fa = F(S.player), g = Math.floor(fa.gold * .6 / 10) * 10; if (g < 50) return 0; const r = g * 6; fa.gold -= g; fa.food += r; refresh(); autosave(); return { g, r }; }
function foodAlarm() {
  if (!S || S.over || STAFF.foodTurn === S.turn || !foodLow()) return false;
  STAFF.foodTurn = S.turn;
  const o = foodOutlook(S.player), fa = F(S.player), far = farArmies();
  const goCouncil = () => { STAFF.council = { q: fCities(S.player).map(c => c.id), done: [] }; councilNext(); showEvents(); };
  const starve = o.food <= 0 ? `군량이 바닥났습니다. 이대로면 달마다 부대가 8%씩 줄고 사기가 떨어집니다.` : `군량 ${fmt(o.food)}, 달마다 ${fmt(-o.net)}씩 줄어 ${koCnt(o.months)} 달 뒤 바닥납니다.`;
  const opts = {
    buy: { t: `쌀 사들이기 (금 ${fmt(Math.floor(fa.gold * .6 / 10) * 10)})`, why: `금으로 쌀을 사들이는 것이 가장 빠릅니다`, f: () => { const b = buyRice(); STAFF.ack = b ? `명 받았습니다. 금 ${ro(fmt(b.g))} 쌀 ${fmt(b.r)}을 샀습니다.` : '금이 모자랍니다.'; goCouncil(); } },
    back: { t: `먼 부대 물리기 (${far.length}부대)`, why: `우리 땅 밖 부대 ${far.length}개가 달마다 군량 ${fmt(o.far)}을 먹으니 가까운 우리 성으로 물리는 것이 좋겠습니다`, f: () => { const n = pullBack(far); STAFF.ack = `명 받았습니다. ${koCnt(n)} 부대를 가까운 우리 성으로 물립니다.`; goCouncil(); } },
    agri: { t: '성마다 개간', why: '성마다 개간부터 하는 것이 좋겠습니다', f: () => { const done = []; for (const c of fCities(S.player)) { const w = idleIn(c).sort((p, q) => q.int - p.int)[0]; if (w && fa.gold >= 60) { doAct(c, 'agri', w); done.push(c.name); } } STAFF.ack = done.length ? `명 받았습니다. ${done.join(', ')} 개간합니다.` : '개간할 장수가 없습니다.'; goCouncil(); } },
  };
  const order = [];
  if (o.food <= 0 && fa.gold >= 300) order.push('buy');
  if (far.length && o.far >= -o.net * .4) order.push('back');
  order.push('agri'); if (!order.includes('buy') && fa.gold >= 300) order.push('buy'); if (!order.includes('back') && far.length) order.push('back');
  const best = opts[order[0]];
  staffCard('군량', `장군님, ${esc(starve)}<br><b>${esc(best.why)}</b>. 어떻게 할까요?`,
    `장군님, ${starve} ${best.why}. 어떻게 할까요?`,
    order.map((k, i) => ({ t: opts[k].t, kw: i === 0 ? 'ok' : undefined, f: opts[k].f })).concat([{ t: '그냥 회의로', f: goCouncil }]));
  return true;
}
function padPanel() { const p = $('panel'); if (!p) return; let top = innerHeight; for (const id of ['staffBar', 'listenBar']) { const e = $(id); if (!e) continue; const r = e.getBoundingClientRect(); if (r.height && getComputedStyle(e).display !== 'none') top = Math.min(top, r.top); } p.style.paddingBottom = Math.max(86, innerHeight - top + 14) + 'px'; }
addEventListener('resize', padPanel);

/* ===== 싸움터 이름·창 누르면 그 자리로·WASD 지도 이동 (1228j) ===== */
function bSea(r) { return r.q != null && T[r.q] < 2; }
function bTitle(r) {
  if (r.where) return r.where + ' 공방전';
  if (bSea(r)) return '바다의 싸움';
  if ((r.log || []).some(x => /상륙/.test(x))) return '상륙전';
  const t = r.q != null ? T[r.q] : 2;
  return t === 4 ? '산길의 싸움' : t === 3 ? '숲의 싸움' : t === 5 ? '초원의 싸움' : t === 6 ? '고원의 싸움' : '들판의 싸움';
}
$('mbox').addEventListener('click', e => { // 단추·끌기 줄이 아닌 곳을 누르면 지도가 그 자리로
  if (V.mHex == null || e.target.closest('button,[data-m],input,textarea,select,a,.grip,.bt .bar')) return;
  focusHex(V.mHex, '');
});
const PANK = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const PAN = { on: new Set(), raf: 0, t: 0 };
function panStep(now) {
  if (!PAN.on.size || !S) { PAN.raf = 0; return; }
  const dt = Math.min(50, now - (PAN.t || now)); PAN.t = now; let dx = 0, dy = 0;
  for (const k of PAN.on) { dx += PANK[k][0]; dy += PANK[k][1]; }
  const L = Math.hypot(dx, dy) || 1, v = 700 * dt / 1000 / V.cam.z; // 화면 기준 초당 700칸
  cancelAnimationFrame(V.focusRAF); V.cam.x += dx / L * v; V.cam.y += dy / L * v; clampCam(); draw();
  PAN.raf = requestAnimationFrame(panStep);
}
addEventListener('keydown', e => {
  if (!PANK[e.code] || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.closest && e.target.closest('input,textarea,select,[contenteditable]')) return;
  if (!S || $('title').classList.contains('on')) return;
  if ($('modal').classList.contains('on') && e.code.startsWith('Arrow') === false && document.activeElement?.closest?.('#mbox input')) return;
  e.preventDefault(); PAN.on.add(e.code); if (!PAN.raf) { PAN.t = 0; PAN.raf = requestAnimationFrame(panStep); }
}, true);
addEventListener('keyup', e => { PAN.on.delete(e.code); });
addEventListener('blur', () => PAN.on.clear());

/* ===== 「아니」 되돌리기 (1228l, 참모 AI 스레드와 맞춤: MG.undo가 없으면 HD_UNDO) ===== */
function undoMark(label) { // 말로 내린 명령이 판을 바꾸기 직전에 한 번만 판 전체를 떠 둠
  if (!S || !V.voiceT || Date.now() - V.voiceT > 4000 || V.voiceSnapT === V.voiceT) return;
  V.voiceSnapT = V.voiceT; try { STAFF.undo = { t: Date.now(), label, said: V.voiceH, s: JSON.stringify(snap()), cam: Object.assign({}, V.cam) }; } catch (e) {}
}
window.HD_UNDO = function () {
  const u = STAFF.undo; if (!u || Date.now() - u.t > 30000) return false;
  STAFF.undo = null; try { load(JSON.parse(u.s)); Object.assign(V.cam, u.cam); STAFF.council = null; } catch (e) { return false; }
  if ($('modal').classList.contains('on')) { const b = $('mbox').querySelector('[data-kw="no"]'); if (b) b.click(); }
  refresh(); draw(); autosave(); return u.label || true;
};

/* ===== 1229r 2차 미션 바로 시작(시험판) — 총재 12/28 14:45 「가상으로 천하통일 한 상태에서 바로 들어가는 테스트판」 =====
   첫 화면 단추 → 시작 지점 셋(첫 도장 / 도장 10곳 / 세계대회 직전). 주소 ?t2=n, 저장 칸 donghae_act2test_v1(하시던 판은 그대로). */
function act2Test(n) {
  if (n === 9) { const r = localStorage.getItem(P1RES); if (r) { try { load(JSON.parse(r)); } catch (e) { logErr('p1load', e); n = 1; } } else n = 1; }
  for (const f of S.order) if (f !== S.player && F(f)?.alive && !['blood', 'son'].includes(rel(S.player, f)) && fCities(f).length) takeOver(f, .6);
  for (const c of S.cities) if (!c.owner) { c.owner = S.player; for (let i = 0; i < N; i++) if (REG[i] === c.k) S.tOwn[i] = S.player; }
  S.ev.ms = Object.assign(S.ev.ms || {}, { k: 1, c: 1, j: 1, mid: 1, all: 1, fix1229p: 1 }); S.ev.queue = []; S.ev.go2 = 1; S.unified = Math.max(1, S.turn); S.act2 = Math.max(1, S.turn); S.ev.mid = 'test';
  const fa = F(S.player); fa.gold = Math.max(fa.gold, 20000); fa.food = Math.max(fa.food, 60000); S.dojoAuto = 1;
  const gj = cityById('gwangju'), cap = gj && gj.owner === S.player ? gj : capital(S.player), mine = (P2 ? lgCities() : fCities(S.player)).sort( /* 1229t: 2편 본관 = 무진주(빛고을 광주) */(a, b) => hdist(CITY_HEX[a.id], CITY_HEX[cap.id]) - hdist(CITY_HEX[b.id], CITY_HEX[cap.id]));
  for (const c of mine) setMin(c, 75);
  const put = (c, nn, st) => { const nmx = DOJO_NAMES[c.id]; (S.dojo ||= {})[c.id] = { n: nn, s: st, p: 0, t0: S.turn, nm: nmx ? nmx.n : null }; };
  if (n === 1 || n === 9 && !Object.keys(S.dojo || {}).length) put(cap, 1, 0);
  if (n === 2) mine.slice(0, 10).forEach(c => put(c, DOJO_FULL, 8));
  if (n === 3) { mine.forEach(c => put(c, DOJO_FULL, 8)); const last = mine[mine.length - 1]; S.dojo[last.id] = { n: DOJO_FULL - 5, s: 8, p: DOJO_MO - 1, t0: S.turn, nm: S.dojo[last.id].nm }; S.ev.eraTease = 1; }
  if (P2) { const G = lg(); G.hq = cap.id; G.lastWorld = S.turn; G.lastReg = S.turn;
    if (n === 2) { for (const c of mine.slice(0, 10)) if (c.id !== cap.id) G.flag[c.id] = cap.id; G.lastReg = S.turn - LG.regionEvery + 1; }
    if (n === 3) { for (const c of mine) if (c.id !== cap.id) G.flag[c.id] = cap.id; for (const a of ['k', 'c', 'm', 'j']) { G.branch[a] = S.turn; G.assoc[a] = S.turn; } G.lastWorld = S.turn - LG.worldEvery + 1; } }
  V.dirtyT = true; autosave(); refresh(); draw();
  const L = { 1: `첫 도장(${cname(cap)})부터`, 2: '도장 10곳(지역대회 직전)', 3: '세계대회 직전(다음 달 엔딩)', 9: '1편에서 이룬 천하를 이어받아' }[n];
  evq('이순신검도 — 무예를 경영하다', `<div class="jeonggi" style="font-size:22px">우리는 우리 무예를 보급하고 경영한다.</div><p>천하를 얻었습니다. 이제 무엇을 할 것인가. ${n === 9 ? '' : '<span class="sc">(시험판: 가상으로 천하통일을 마친 상태)</span>'}</p><p>시작: <b>${L}</b>.</p><p><b>되는 것:</b> 도장 열기, 관원 미션, 금관 깃발, 도장 준비 맡기기(켜 둠), 모든 성 깃발 → 세계대회 엔딩.<br><b>준비 중:</b> 연맹 지부·나라 협회, 매달 네 팀 지부 경기, 지역대회(4,000명), 빛고을 광주 세계대회(40,000명)와 경기 장면, 쇼파르 선언 엔딩.</p>`, [{ t: '시작한다', kw: 'ok' }]);
  showEventsSoon();
}
(() => { /* 2편 첫 화면: 시작 지점 고르기. 1편에는 2편을 미리 알리지 않음(엔딩 뒤 링크만) */
  if (P2) { const t = $('tin'); if (t) { t.querySelector('h1').innerHTML = '이순신<span>검도</span>'; const sub = t.querySelectorAll('.tsub'); if (sub[0]) sub[0].innerHTML = '무예를 경영하다 — 우리는 우리 무예를 보급하고 경영한다.'; if (sub[1]) sub[1].textContent = '민족정기에서 인류정기로';
      const sc0 = t.querySelector('.sc'); if (sc0) sc0.textContent = '동해천하 2편 · 시험판'; ['cards', 'quickHow'].forEach(id => { const e = $(id); if (e) e.style.display = 'none'; }); const cm = $('cameo'); if (cm) cm.parentNode.style.display = 'none'; const my = $('bMy'); if (my) my.style.display = 'none';
      const has = !!localStorage.getItem(P1RES); $('quick').innerHTML = `${has ? '<button class="act main" data-t2="9">▶ 1편의 천하를 이어받아 시작</button>' : ''}<button class="act${has ? '' : ' main'}" data-t2="1">▶ 첫 도장부터</button><button class="act" data-t2="2">도장 10곳</button><button class="act" data-t2="3">세계대회 직전</button>`;
      $('quick').onclick = e => { const b = e.target.closest('[data-t2]'); if (b) location.href = location.pathname + '?t2=' + b.dataset.t2; }; }
    document.title = '이순신검도 — 무예를 경영하다'; }
  if (!P2 || !T2) return;
  const go = () => { const b = document.querySelector('#title [data-s]'); if (!b) return setTimeout(go, 300); b.click(); const w = () => { if (!S || !S.cities || $('title').classList.contains('on')) return setTimeout(w, 300); setTimeout(() => { try { EV.length = 0; if ($('modal').classList.contains('on') && modalRes) modalRes('x'); act2Test(T2); history.replaceState(null, '', location.pathname); } catch (e) { logErr('act2Test', e); } }, 600); }; w(); };
  setTimeout(go, 500);
})();
/* ===== 새해 선물판 (1228m): 첫 화면 「바로 시작」, 선물판(HD_GIFT)·?ny=1 새해 인사 ===== */
(() => {
  const qs = $('bQuick'); if (qs) qs.onclick = () => { const b = document.querySelector('#title [data-s]'); if (b) b.click(); };
  const want = window.HD_GIFT || /[?&]ny=1/.test(location.search); if (!want) return;
  try { if (window.HD_GIFT && localStorage.getItem('donghae_ny2027')) return; } catch (e) {}
  const d = document.createElement('div'); d.id = 'nyCard';
  d.innerHTML = `<div class="nyIn"><div class="nySun"></div><div class="nyY">2027 정미년</div><h2>새해 복 많이 받으십시오</h2>
  <p>동쪽 끝 바다에서 해가 떠오르듯,<br>올 한 해 여러분의 아침도 밝게 떠오르기를 바랍니다.</p>
  <p>이 작은 게임은 그 마음을 담은 새해 선물입니다.<br>백제의 기상을 품고 한판 펼쳐 보십시오.</p>
  <div class="nyFrom">— 이순신검도 총재 드림</div>
  <button class="act main" id="nyGo">선물 열기 ▶</button></div>`;
  document.body.appendChild(d);
  $('nyGo').onclick = () => { try { localStorage.setItem('donghae_ny2027', '1'); } catch (e) {} d.classList.add('off'); setTimeout(() => d.remove(), 600); };
})();

/* ===== 첫 석 달 알림 묶기 (1228p): 고를 것 없는 알림 창은 「이번 달 소식」 한 장으로. 고르는 창·이야기 장면·내정 회의는 그대로 ===== */
const NEWS_OK = /^(참모 보고 — (접근|전황|적의 움직임|보급선|다음 수|함락|당의 증원)|등용 결과|이번 달 다른 싸움|포로 항복|협상 타결)/;
const isNews = e => e && NEWS_OK.test(e.title || '') && (e.choices || []).length <= 1 && !(e.choices || [])[0]?.f && !e.kings && !e.voFile && !e.fx;
function bundleNews(e) {
  if (!S || S.turn >= 3 || !isNews(e)) return e;
  const more = EV.filter(isNews); if (!more.length) return e;
  for (const x of more) EV.splice(EV.indexOf(x), 1);
  const all = [e, ...more];
  const html = all.map(x => `<h3 style="margin:10px 0 4px;font-size:1.05em;color:#ffd56a">${esc(x.title.replace(/^참모 보고 — /, ''))}</h3>${x.html}`).join('');
  const says = all.map(x => x.say ? sayShort(String(x.say)) : '').filter(Boolean);
  return { title: '이번 달 소식', html, choices: [{ t: '알겠다', kw: 'ok' }], say: says.length ? says.slice(0, 3).join(' ') + (says.length > 3 ? ` 그 밖에 ${says.length - 3}가지가 더 있습니다.` : '') : null, focus: all.find(x => x.focus != null)?.focus, call: all.some(x => x.call) ? 1 : 0 };
}

/* ───── 부대 부르기·방향 이동·장수 인사 (1228s) ───── */
const DIRS = [['동북|북동', -60], ['서북|북서', -120], ['동남|남동', 60], ['서남|남서', 120], ['동', 0], ['서', 180], ['북', -90], ['남', 90]];
function stepDir(q, deg, n) {
  for (let k = 0; k < n; k++) { let best = null, bd = 1e9;
    for (const j of NBS[q]) { const a = Math.atan2(cy(j) - cy(q), cx(j) - cx(q)) * 180 / Math.PI; let d = Math.abs(a - deg); if (d > 180) d = 360 - d; if (d < bd) { bd = d; best = j; } }
    if (best == null || T[best] === 0) break; q = best; }
  return q;
}
function numIn(h) { const m = h.replace(/,/g, '').match(/(\d{3,6})\s*명?/); return m ? +m[1] : null; }
function armyRefOf(h) { // 말 속 우리 부대: 장수 이름 · 「부장 5,900」 · 「돌산 옆 부대」 · 「이 부대」 · 「N번 부대」
  const mine = fArmies(S.player); if (!mine.length) return null;
  let a = mine.find(x => x.offs.some(id => { const n = offById(id)?.name; return n && h.includes(n.replace(/\s/g, '')); }));
  if (a) return a;
  const n = numIn(h);
  if (/부장|부대|군사|병력/.test(h) && n) { a = mine.filter(x => Math.abs(x.troops - n) <= Math.max(150, n * .05)).sort((x, y) => Math.abs(x.troops - n) - Math.abs(y.troops - n))[0]; if (a) return a; }
  const m = h.match(/(\d|한|하나|두|둘|세|셋|네|넷|다섯|여섯)\s*번\s*(째)?\s*부대/); if (m && STAFF.armList) { const k = { 한: 1, 하나: 1, 두: 2, 둘: 2, 세: 3, 셋: 3, 네: 4, 넷: 4, 다섯: 5, 여섯: 6 }[m[1]] || +m[1]; const id = STAFF.armList[k - 1]; a = mine.find(x => x.id === id); if (a) return a; }
  const ch = cityHits(h, S.cities).find(x => /^(성)?(옆|근처|앞|곁|에있는|에선|에서있는)/.test(h.slice(x.e)));
  if (ch) { a = mine.filter(x => hdist(x.q, CITY_HEX[ch.c.id]) <= 1 && cityAt(x.q) !== ch.c).sort((x, y) => y.troops - x.troops)[0] || mine.filter(x => hdist(x.q, CITY_HEX[ch.c.id]) <= 1).sort((x, y) => y.troops - x.troops)[0]; if (a) return a; }
  if (/(이|그|저|선택한|고른)부대|이놈|얘네/.test(h) && V.sel?.army) { a = mine.find(x => x.id === V.sel.army); if (a) return a; }
  if (/부장/.test(h)) { const bj = mine.filter(x => x.bujang); if (bj.length === 1) return bj[0]; }
  return null;
}
function armyName(a) { const o = offById(a.offs[0]); return o ? `${o.name} 장군 부대` : (a.label || '우리 부대'); }
function armyOrder(h) {
  if (!S) return null;
  // 「부대 불러」「부대 목록」: 들판 부대에 번호를 매겨 알려 드림
  if (/^(우리|들판|나가있는)?(부대|군사)(들)?(다|전부|모두)?(불러|호출|목록|보여|몇개|어디)/.test(h) && !cityHits(h, S.cities).length && !/(장수|명이)/.test(h)) {
    const mine = fArmies(S.player).sort((x, y) => y.troops - x.troops); if (!mine.length) return '지금 들판에 나가 있는 우리 부대가 없습니다.';
    STAFF.armList = mine.map(x => x.id);
    return `들판의 우리 부대 ${mine.length}개입니다. ` + mine.slice(0, 6).map((x, i) => `${i + 1}번 ${armyName(x)} ${fmt(x.troops)}(${placeOf(x.q)})`).join(', ') + '. 「1번 부대 사비로」처럼 말씀하십시오.';
  }
  const dirM = DIRS.find(([re]) => new RegExp(`(${re})쪽?(으로)?\\s*(\\d|한|두|세)?\\s*칸`).test(h) || new RegExp(`(${re})쪽(으로)?`).test(h));
  const toHit = cityHits(h, S.cities).find(x => /^(성)?(으로|로|에|까지|쪽)/.test(h.slice(x.e)) && !/^(성)?(옆|근처|앞|곁|에있는|에서)/.test(h.slice(x.e)));
  const call = /(불러|호출|선택|골라|잡아)/.test(h);
  // 장수 인사: 성에 있는 우리 장수 → 우리 성으로 옮김 (장수만)
  if (toHit && !dirM) {
    const o = S.offs.filter(x => x.st === 'serve' && x.f === S.player && x.army == null && x.city != null && h.includes(x.name.replace(/\s/g, ''))).sort((a, b) => b.name.length - a.name.length)[0];
    if (o) { const to = toHit.c, from = cityById(o.city);
      if (to.owner === S.player) { if (to.id === o.city) return `${eun(o.name)} 이미 ${to.name}에 있습니다.`;
        undoMark(`${o.name} 인사`); o.city = to.id; o.done = 1; focusHex(CITY_HEX[to.id], `${o.name} → ${to.name}`);
        return `명 받았습니다. ${o.name} 장군이 ${from ? from.name + '에서 ' : ''}${ro(to.name)} 옮깁니다. 다음 달부터 ${to.name}에서 일합니다.`; }
      if (to.owner && atWar(S.player, to.owner) && from) return directAttack(from, to);
    }
    // 「탐라 장수 한 명 돌산으로」: 이름 없이 장수만
    if (/장수/.test(h) && !/(병력|군사|부대|명을이끌)/.test(h)) { const fromHit = cityHits(h, fCities(S.player)).find(x => x.c !== toHit.c); const to = toHit.c;
      if (fromHit && to.owner === S.player) { const cand = S.offs.filter(x => x.st === 'serve' && x.f === S.player && x.army == null && x.city === fromHit.c.id).sort((a, b) => (a.lead + a.war) - (b.lead + b.war));
        if (cand.length < 2) return `${fromHit.c.name}에는 장수가 ${cand.length}명뿐이라 보내면 성을 지킬 장수가 없습니다. 그래도 보내시려면 장수 이름을 말씀하십시오.`;
        const o2 = cand[0]; undoMark(`${o2.name} 인사`); o2.city = to.id; o2.done = 1; focusHex(CITY_HEX[to.id], `${o2.name} → ${to.name}`);
        return `명 받았습니다. ${fromHit.c.name} 장수 ${cand.length}명 가운데 ${o2.name} 장군을 ${ro(to.name)} 보냅니다.`; } }
  }
  const a = armyRefOf(h);
  if (!a) { if (dirM && STAFF.selAt && Date.now() - STAFF.selAt < 120000 && V.sel?.army) { const b = fArmies(S.player).find(x => x.id === V.sel.army); if (b) return moveDir(b, dirM, h); } return null; }
  if (dirM) return moveDir(a, dirM, h);
  if (toHit) { const c = toHit.c; setDest(a, CITY_HEX[c.id]); if (a.dest !== CITY_HEX[c.id]) return `${armyName(a)}는 ${c.name}까지 갈 길이 없습니다.`;
    focusHex(CITY_HEX[c.id], c.name); V.sel = { army: a.id, hex: a.q }; STAFF.selAt = Date.now();
    const enemy = c.owner && c.owner !== S.player && atWar(S.player, c.owner);
    return `명 받았습니다. ${armyName(a)} ${fmt(a.troops)}, ${ro(c.name)} ${enemy ? '진군해 도착하면 공격합니다' : c.owner === S.player ? '들어갑니다' : '갑니다'}.`; }
  if (call || /^(.*)(부대|부장)(야|아)?$/.test(h)) { V.sel = { army: a.id, hex: a.q }; STAFF.selAt = Date.now(); focusHex(a.q, armyName(a)); showPanel();
    return `예, ${armyName(a)} ${fmt(a.troops)}, ${placeOf(a.q)}에 있습니다. 어디로 보낼까요? 「동북쪽 한 칸」이나 「사비로」처럼 말씀하십시오.`; }
  return null;
}
function moveDir(a, dirM, h) {
  const m = h.match(/(\d|한|두|세)\s*칸/); const n = m ? ({ 한: 1, 두: 2, 세: 3 }[m[1]] || +m[1]) : 1;
  const q = stepDir(a.q, dirM[1], Math.min(3, n)); if (q === a.q) return `${armyName(a)}는 그쪽으로 갈 수 없습니다.`;
  setDest(a, q); V.sel = { army: a.id, hex: a.q }; STAFF.selAt = Date.now(); focusHex(q, '');
  const c = cityAt(q); return `명 받았습니다. ${armyName(a)}, ${dirM[0].split('|')[0]}쪽으로 ${n}칸${c ? `, ${c.name}` : ''} 갑니다.`;
}

function offsIn(id) { return S.offs.filter(o => o.st === 'serve' && o.f === S.player && o.city === id && o.army == null && !(o.road > S.turn)).length; } // 성 옆 작은 장수 수 (녹화 1227)

/* ───── 혈맹 약속 상황판 (녹화 1227 「연개소문이 지원 요청했는데 화면에 띄워놔야지, 참모도 증원군 보낸다 얘기해 줘야지」) ───── */
function pactInfo() {
  const q = S?.ev?.greq; if (!q) return null; const c = cityById(q.city); if (!c) return null;
  const left = Math.max(0, q.by - S.turn); let y = S.year, m = S.month + left; while (m > 12) { m -= 12; y++; }
  const going = q.sent || fArmies(S.player).some(a => a.dest === CITY_HEX[c.id]);
  return { q, c, left, y, m, going };
}
function pactUI() {
  const box = $('miniBox'); if (!box) return; let el = $('pactBox');
  const p = pactInfo();
  if (!p) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'pactBox'; el.style.cssText = 'padding:6px 9px;background:#5a1a14;border-bottom:1px solid #a07c4a;color:#ffe7c2;font:13px/1.4 "Gowun Dodum",sans-serif;cursor:pointer'; el.addEventListener('click', () => { const i = pactInfo(); if (i) focusHex(CITY_HEX[i.c.id], i.c.name); }); const mh = box.querySelector('.mh'); if (mh) mh.after(el); else box.prepend(el); }
  el.innerHTML = `🤝 <b>혈맹 약속</b> — 고구려와 <b>${esc(p.c.name)}</b> 함께 치기<br><span style="color:${p.left <= 2 ? '#ffb4a0' : '#f1e2bd'}">남은 ${p.left}달 (${p.y}년 ${p.m}월까지)</span> · ${p.q.excused ? '<span style="color:#9fc9e3">군량으로 도움</span>' : p.going ? '<span style="color:#9fe39f">우리 군 출병함</span>' : '<span style="color:#ffd56a">아직 출병 안 함</span>'}`;
}
function pactStaff() {
  const p = pactInfo(); if (!p || p.going || p.q.ok || p.q.excused) return;
  if (p.left > 3 || p.left <= 0 || STAFF.pactTurn === S.turn) return; STAFF.pactTurn = S.turn;
  const c = p.c, def = c.troops * (1.3 + c.def / 700) * myQ(c.owner);
  STAFF.lines.push({ title: '혈맹 약속', html: `장군님, 연개소문과 <b>${esc(eul(c.name))}</b> 함께 치기로 한 약속이 <b>${p.left}달</b> 남았습니다(${p.y}년 ${p.m}월까지). 약속을 지키려면 군사를 보내야 합니다. 파병 작전 회의를 열겠습니다.`,
    say: `장군님, 연개소문과 ${eul(c.name)} 함께 치기로 한 약속이 ${p.left}달 남았습니다. 파병 작전 회의를 열겠습니다.`, focus: CITY_HEX[c.id],
    choices: [{ t: '작전 회의 열어', kw: 'ok', f: () => staffPlan({ kind: 'atk', city: c, def }) }, { t: '이번 달은 미룬다', kw: 'no' }] });
}

/* ───── 바다에서 만난 수군은 싸운다 (총사령관 1227 「수군이 만났을 때는 전쟁을 하는 게 맞겠지?」) ─────
   달마다 움직임이 끝난 뒤, 서로 전쟁 중인 두 부대가 둘 다 바다 칸에 있고 한 칸 안에 붙어 있으면 해전.
   동맹·휴전 나라끼리는 싸우지 않음(atWar). 한 부대는 한 달에 해전 한 번. 먼저 치는 쪽 = 배가 많고 수군 장수가 있는 쪽. */
function seaClash() {
  const done = new Set();
  const navy = a => shipsOf({ army: a, troops: a.troops }) * (a.offs.some(i => offById(i)?.sk === '수군') ? 1.5 : 1);
  for (const a of S.armies.slice().sort(() => Math.random() - .5)) {
    if (!S.armies.includes(a) || done.has(a.id) || T[a.q] >= 2) continue;
    const b = S.armies.filter(b => b !== a && b.f !== a.f && !done.has(b.id) && T[b.q] < 2 && hdist(a.q, b.q) <= 1 && atWar(a.f, b.f)).sort((x, y) => y.troops - x.troops)[0];
    if (!b) continue;
    done.add(a.id); done.add(b.id); S.met[relKey(a.f, b.f)] = 1;
    const [x, y] = navy(a) >= navy(b) ? [a, b] : [b, a];
    if (x.f === S.player || y.f === S.player) news(`⚓ ${F(x.f).n} 수군과 ${F(y.f).n} 수군이 바다에서 맞붙었습니다.`);
    fight(x, y);
  }
}
/* 바다에 떠서 할 일 없는 우리 수군: 붙은 적 해안 성이 있으면 참모가 치자고 건의 (달마다 한 번) */
function idleFleetAsk() {
  if (STAFF.fleetTurn === S.turn) return;
  for (const a of fArmies(S.player)) {
    if (T[a.q] >= 2 || a.path?.length || (a.dest != null && a.dest !== a.q) || a.troops < 1000) continue;
    const c = S.cities.filter(c => c.owner && c.owner !== S.player && atWar(S.player, c.owner) && hdist(a.q, CITY_HEX[c.id]) <= 2 && siegeChance({ parts: [{ field: 1, army: a }] }, c, a.troops) >= 50).sort((p, q) => p.troops - q.troops)[0];
    const foe = S.armies.find(b => b.f !== S.player && atWar(S.player, b.f) && T[b.q] < 2 && hdist(a.q, b.q) <= 3);
    if (!c && !foe) continue;
    STAFF.fleetTurn = S.turn; const nm = a.label || '우리 수군';
    if (foe) { STAFF.lines.push({ title: '해전', html: `장군님, <b>${esc(nm)}</b>(${fmt(a.troops)}) 가까이에 ${esc(F(foe.f).n)} 수군(병력 ${fmt(foe.troops)})이 있습니다. 바다에서 치겠습니다.`, say: `장군님, ${nm} 가까이에 ${F(foe.f).n} 수군 병력 ${fmt(foe.troops)}이 있습니다. 바다에서 치겠습니다.`, focus: foe.q, choices: [{ t: '쳐라', kw: 'ok', f: () => { setDest(a, foe.q); staffSay('명 받았습니다. 해전에 나갑니다. 충성!'); } }, { t: '기다려', kw: 'no' }] }); return; }
    STAFF.lines.push({ title: '수군', html: `장군님, <b>${esc(nm)}</b>(${fmt(a.troops)})이 바다에 떠 있습니다. 바로 옆 <b>${esc(c.name)}</b> 수비 ${fmt(c.troops)}, 함락 승산 ${siegeChance({ parts: [{ field: 1, army: a }] }, c, a.troops)}%입니다. 배에서 내려 치겠습니다.`, say: `장군님, ${nm}이 바다에 떠 있습니다. 옆의 ${c.name} 수비 ${fmt(c.troops)}, 상륙해 치겠습니다.`, focus: CITY_HEX[c.id], choices: [{ t: '쳐라', kw: 'ok', f: () => { setDest(a, CITY_HEX[c.id]); staffSay(`명 받았습니다. ${c.name}에 상륙합니다. 충성!`); } }, { t: '기다려', kw: 'no' }] }); return;
  }
}

/* 「○○ 누구 땅이야」: 나라·우리와의 사이·지키는 장수·병력·성벽, 적이면 칠 만한지 (총사령관 1227 「물어보면 답변을 해 줘야지」) */
function landReport(c) {
  const nm = c.name;
  if (!c.owner) { const pl = (() => { try { return campaignPlan().find(x => x.t === c); } catch (e) { return null; } })();
    return `장군님, ${eun(nm)} 주인 없는 빈 성입니다. 수비 ${fmt(c.troops)}입니다.${encl(c) ? ' 우방 땅에 둘러싸여 통일에는 이미 들어갑니다.' : ''} 싸우지 않고 회유하면 ${Math.round(wooChance(c) * 100)}%(금 ${fmt(wooCost(c))})${pl && pl.c ? `, 치면 ${pl.c.name}에서 함락 승산 ${pl.ch}%` : ''}입니다.`; }
  const fa = F(c.owner), offs = S.offs.filter(o => o.st === 'serve' && o.city === c.id && o.f === c.owner).sort((a, b) => b.lead - a.lead);
  const who = offs.length ? `${offs.slice(0, 2).map(o => o.name).join('·')}${offs.length > 2 ? ` 등 ${offs.length}명` : ''}이 지키고` : '장수 없이 부장이 지키고';
  const wall = c.def < 200 ? '성벽이 무너져 있습니다' : c.def < 350 ? `성벽 ${c.def}로 약합니다` : `성벽 ${c.def}입니다`;
  if (c.owner === S.player) return `장군님, ${eun(nm)} 우리 ${F(S.player).n} 땅입니다. ${who} 있고, 병력 ${fmt(c.troops)}, ${wall}.`;
  const r = rel(S.player, c.owner), relT = r === 'war' ? '우리와 전쟁 중' : r === 'blood' ? '우리와 혈맹' : r === 'ally' ? '우리와 동맹' : r === 'son' ? '우리와 맹세한 아들 나라' : r === 'truce' || r === 'peace' ? '우리와 휴전 중' : '우리와 싸우지 않는 사이';
  const kn = typeof fa.ruler === 'number' ? offById(fa.ruler)?.name : fa.ruler, king = kn ? `${kn}의 ` : '';
  let tail = '';
  if (r === 'war') {
    const tq = CITY_HEX[c.id], src = fCities(S.player).filter(m => m.troops > 3000 && findPath(CITY_HEX[m.id], tq)).sort((x, y) => (hdist(CITY_HEX[x.id], tq) - hdist(CITY_HEX[y.id], tq)) * 4000 + (y.troops - x.troops) / 5)[0];
    if (src) { const pc = siegeChance({ parts: [{ city: src, d: hdist(CITY_HEX[src.id], tq) }] }, c, Math.max(0, src.troops - 1500)); tail = ` ${src.name} 병력으로 치면 함락 승산 ${pc}%입니다.${pc >= 50 ? ' 칠 만합니다.' : ''}`; }
  } else tail = ` 지금은 칠 수 없는 땅입니다.`;
  return `장군님, ${eun(nm)} ${king}${fa.n} 땅입니다(${relT}). ${who} 있고, 병력 ${fmt(c.troops)}, ${wall}.${tail}`;
}

/* ───── 제후국: 성이 많아지면 내정을 맡긴다 (총사령관 1227 「성이 50개가 됐는데 다 승인하려면 스트레스… 왕이시여, 큰 그림만 그리시옵소서」) ─────
   FEUDAL_N곳이 넘으면 한 번 여쭘: 1 모두 맡기기 · 2 특별한 성만 직접(나머지 맡김) · 3 지금처럼.
   S.dele = { mode: 'all' | 'sp' | 'off', sp: [성 id] }. 맡긴 성은 달마다 내정 담당관이 recFor대로 처리하고 한 줄만 알림.
   특별 관리 성은 미니 지도에 무령왕 금제관식(불꽃 모양 금꽃)을 그리고, 미니 지도 위 목록에 늘 보임. */
const FEUDAL_N = 10;
function feudalAsk() {
  if (!S || S.dele || S.deleAsked || fCities(S.player).length < FEUDAL_N) return false;
  S.deleAsked = 1; const n = fCities(S.player).length;
  staffCard('제후국', `장군님, 우리 성이 <b>${n}곳</b>이 되어 이제 제후국을 거느리게 되었습니다. 내정은 내정 담당관이 알아서 하겠습니다. <b>왕이시여, 큰 그림만 그리시옵소서.</b><br><span class="sc">2번을 고르시면 직접 챙길 성만 말씀하십시오(예: 「사비 특별 관리」). 나머지는 맡깁니다. 「내정 직접 할게」라고 하시면 언제든 되돌립니다.</span>`,
    `장군님, 우리 성이 ${n}곳이 되었습니다. 내정은 담당관이 알아서 하겠습니다. 왕이시여, 큰 그림만 그리시옵소서.`,
    [{ t: '1. 모두 맡겨라', kw: 'ok', f: () => { S.dele = { mode: 'all', sp: [] }; staffSay('명 받았습니다. 내정은 담당관이 알아서 하겠습니다. 충성!'); setTimeout(() => staffCouncil(), 400); } },
     { t: '2. 특별한 성만 직접', f: () => { S.dele = { mode: 'sp', sp: [] }; staffSay('명 받았습니다. 직접 챙기실 성을 말씀하십시오. 예를 들어 「사비 특별 관리」.'); refresh(); } },
     { t: '3. 지금처럼', kw: 'no', f: () => { S.dele = { mode: 'off', sp: [] }; setTimeout(() => staffCouncil(), 400); } }]);
  return true;
}
/* 맡긴 성을 처리하고, 직접 여쭐 성 id 목록을 돌려줌 (맡기지 않았으면 null) */
function deleRun() {
  const D = S.dele; if (!D || D.mode === 'off') return null;
  if (D.done === S.turn) return D.sp.filter(id => cityById(id)?.owner === S.player);
  D.done = S.turn;
  const plan = new Map(fCities(S.player).filter(c => !D.sp.includes(c.id)).map(c => [c.id, 'auto']));
  const r = runDomestic(plan), cnt = {};
  for (const t of r.ok) { const k = (t.match(/(개간|상업|징병|성벽 보수|쉬게)/) || [])[1]; if (k) cnt[k] = (cnt[k] || 0) + 1; }
  const line = Object.entries(cnt).map(([k, v]) => `${k} ${v}`).join(' · ');
  if (line) { toast(`내정 담당관: ${line}`); news(`내정 담당관이 ${plan.size}곳을 처리했습니다 (${line}).`); STAFF.ack = `장군님, 내정 담당관이 ${plan.size}곳을 처리했습니다.`; }
  return D.sp.filter(id => cityById(id)?.owner === S.player);
}
function deleVoice(h) {
  if (!S) return null;
  if (/(내정|정사)/.test(h) && /(맡겨|맡길|맡긴|위임|알아서해|알아서하게|담당관)/.test(h) && !/(직접|내가)/.test(h)) { S.dele = { mode: 'all', sp: S.dele?.sp || [] }; S.dele.mode = S.dele.sp.length ? 'sp' : 'all'; return `명 받았습니다. 내정은 담당관이 맡겠습니다${S.dele.sp.length ? ', 특별 관리 성만 여쭙겠습니다' : ''}. 충성!`; }
  if (/(내정|정사)/.test(h) && /(직접|내가할|내가한|내가챙|위임취소|위임해제|그만맡)/.test(h)) { if (S.dele) S.dele.mode = 'off'; S.deleAsked = 1; return '명 받았습니다. 이제 성마다 직접 여쭙겠습니다.'; }
  if (/(총재의첨언|총재첨언|금꽃이야기|왕관이야기|민족정기|정기명상)/.test(h)) { gwanMed(); return '총재의 첨언을 펼칩니다.'; }
  if (/(특별관리|특별히관리|직접챙|직접관리|왕관|관리목록)/.test(h)) {
    const hits = cityHits(h, fCities(S.player)).map(x => x.c);
    if (/(목록|어디|뭐야|보여|알려)/.test(h) && !hits.length) { const l = (S.dele?.sp || []).map(id => cityById(id)?.name).filter(Boolean); return l.length ? `특별 관리 성은 ${l.join('·')}입니다.` : '아직 특별 관리 성이 없습니다.'; }
    if (!hits.length) return null;
    S.dele = S.dele || { mode: 'sp', sp: [] }; if (S.dele.mode !== 'all' && S.dele.mode !== 'sp') S.dele.mode = 'sp'; if (S.dele.mode === 'all') S.dele.mode = 'sp';
    const off = /(빼|해제|그만|풀어|제외|취소|없애)/.test(h);
    for (const c of hits) { S.dele.sp = S.dele.sp.filter(id => id !== c.id); if (!off) S.dele.sp.push(c.id); }
    const nm = hits.map(c => c.name).join('·');
    if (!off && !S.gwanSeen) { S.gwanSeen = 1; setTimeout(gwanMed, 2500); }
    return off ? `${eun(nm)} 특별 관리에서 뺐습니다. 이제 담당관이 맡습니다.` : `명 받았습니다. ${eun(nm)} 특별 관리 성입니다. 미니 지도에 금꽃 관식으로 표시했습니다.`;
  }
  return null;
}
/* 무령왕 금제관식을 본뜬 작은 표시: 가운데 위로 솟은 불꽃 잎 + 양옆으로 휘어 오르는 인동 줄기 + 짧은 꽂이대 */
function geumgwan(g, x, y, s) {
  g.save(); g.translate(x, y); g.lineJoin = 'round';
  const leaf = (rot, len, w) => { g.save(); g.rotate(rot); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(w, -len * .35, w * .6, -len * .75, 0, -len); g.bezierCurveTo(-w * .6, -len * .75, -w, -len * .35, 0, 0); g.closePath(); g.fill(); g.stroke(); g.restore(); };
  g.fillStyle = '#f2c23a'; g.strokeStyle = '#5a3a08'; g.lineWidth = Math.max(1, s * .08);
  g.beginPath(); g.rect(-s * .06, 0, s * .12, s * .35); g.fill(); g.stroke(); /* 꽂이대 */
  leaf(-.95, s * .55, s * .16); leaf(.95, s * .55, s * .16); /* 아래 곁가지 */
  leaf(-.45, s * .75, s * .17); leaf(.45, s * .75, s * .17); /* 위 곁가지 */
  leaf(0, s, s * .24); /* 가운데 불꽃 */
  g.fillStyle = '#fff6c8'; g.beginPath(); g.arc(0, -s * .5, s * .06, 0, 7); g.fill(); /* 달개 반짝임 */
  g.restore();
}
function royalUI() {
  const box = $('miniBox'); if (!box) return; let el = $('royalBox');
  const ids = (S?.dele?.sp || []).filter(id => cityById(id)?.owner === S.player);
  if (!ids.length) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'royalBox'; el.style.cssText = 'padding:5px 9px;background:#2b2208;border-bottom:1px solid #a07c4a;color:#ffe9a8;font:13px/1.45 "Gowun Dodum",sans-serif';
    el.addEventListener('click', e => { const b = e.target.closest('[data-rc]'); if (b) { const c = cityById(+b.dataset.rc); if (c) focusHex(CITY_HEX[c.id], c.name); return; } if (e.target.closest('[data-gm]')) { gwanMed(); showEvents(); return; } if (e.target.closest('.rh')) { S.dele.fold = !S.dele.fold; royalUI(); } });
    const after = $('pactBox') || box.querySelector('.mh'); if (after) after.after(el); else box.prepend(el); }
  const fold = S.dele.fold ?? innerWidth < 700;
  el.innerHTML = `<div class="rh" style="cursor:pointer"><span style="color:#f2c23a">❦</span> <b>왕이 친히 다스리는 성</b> ${ids.length}곳 <span style="opacity:.7">${fold ? '▸' : '▾'}</span></div>` + (fold ? '' : `<div style="font-size:11px;opacity:.85;padding-left:14px">儉而不陋 華而不侈 · <u data-gm="1" style="cursor:pointer">총재의 첨언</u></div>`) + (fold ? '' : ids.map(id => { const c = cityById(id); return `<div data-rc="${id}" style="cursor:pointer;padding-left:14px">${esc(c.name)} · 병력 ${fmt(c.troops)} · 농 ${c.agri} · 상 ${c.comm}</div>`; }).join(''));
}

/* 총재의 첨언 — 민족정기 명상: 백제 왕의 금꽃 관 (총사령관 12/27 「이 이야기는 우리 게임에도 총재의 첨언으로 넣어 민족정기적 명상으로」)
   [기록] 무령왕릉 금제관식(1971 발굴, 국보 154·155호, 국립공주박물관): 순금판을 오려 만든 불꽃 모양 장식 한 쌍, 왕의 널 머리 쪽에서 나옴.
   『구당서』 백제전: 왕은 검은 비단 관(오라관)을 금꽃으로 꾸몄다. 『삼국사기』 온조왕 15년 궁실: 儉而不陋 華而不侈(1145년 편찬, 후대의 평이라는 견해도 있음).
   [첨언] 총재의 해석은 따로 표시. 신라 금관의 쓰임은 학자 의견이 갈린다는 줄을 남김. */
function gwanMed() {
  evq('총재의 첨언 — 민족정기 명상', `<div style="text-align:center;margin:4px 0 10px"><canvas id="gwanCv" width="120" height="140" style="width:90px;height:105px"></canvas></div>
<p><b>[기록]</b> 1971년 공주 무령왕릉에서 왕과 왕비의 <b>금으로 된 관 꾸미개</b>가 한 쌍씩 나왔습니다(국보 154·155호, 국립공주박물관). 얇은 순금판을 오려 낸 <b>불꽃 모양 금꽃</b>입니다.<br>
당나라 역사책 『구당서』는 백제 왕이 <b>검은 비단 관에 금꽃을 꾸며</b> 썼다고 적었습니다. 『삼국사기』는 백제 궁궐을 「<b>검이불루 화이불치</b>(儉而不陋 華而不侈) — 검소하되 누추하지 않고, 화려하되 사치스럽지 않다」라고 적었습니다.</p>
<div class="quote" style="border-color:#f2c23a"><b>총재의 첨언</b><br>백제의 왕관은 쇳덩어리가 아니라 비단이 머리를 감싸듯 가벼운 관이었다. 살아 있는 왕이 그 관을 쓰고 백성 앞에 섰다. 신라의 금관은 죽은 왕을 크게 높여 남은 이들에게 왕실의 힘을 보이려는 뜻이 컸다고 나는 본다.</div>
<p class="sc">신라 금관을 살아서 의식 때 썼는지, 장례 때만 썼는지는 학자들 의견이 아직 갈립니다. 무령왕의 금꽃도 무덤에서 나왔습니다.</p>
<p style="text-align:center;margin-top:10px">숨을 한 번 깊이 쉬십시오.<br>가볍게, 그러나 바르게.<br><b>검소하되 누추하지 않고, 화려하되 사치스럽지 않게.</b></p>`, [{ t: '마음에 새겼다', kw: 'ok' }]);
  const e = EV[EV.length - 1]; e.say = '총재의 첨언입니다. 백제의 왕은 검은 비단 관에 금꽃을 꽂고 백성 앞에 섰습니다. 숨을 한 번 깊이 쉬십시오. 검소하되 누추하지 않고, 화려하되 사치스럽지 않게.';
  let n = 0; const dr = () => { const cv = document.getElementById('gwanCv'); if (cv && !cv.dataset.d) { cv.dataset.d = 1; geumgwan(cv.getContext('2d'), 60, 100, 88); } else if (!cv && n++ < 200) setTimeout(dr, 300); }; setTimeout(dr, 100);
  if (!$('modal').classList.contains('on')) showEventsSoon();
}

/* ───── 저장 파일 (총사령관 12/27 「세이브 파일을 공통용으로… 업그레이드 버전에서 불러와 10몇 개 영토부터 테스트」) ─────
   · 자동 저장(KEY)은 그대로. 새 판을 시작하기 전에 하던 판을 백업 칸(KEY_bak, 최근 3개)에 옮겨 둔다 → 「바로 시작」을 잘못 눌러도 살림.
   · 파일 내보내기: { fmt:'donghae-save', ver, at, cities, s } JSON. 불러오기는 이 꼴이든 맨 S든 다 받음(옛 판 저장도 읽음).
   · 말: 「저장해」 = 자동 저장 + 파일 내보내기, 「불러와」 = 불러오기 창. */
const BAKKEY = KEY + '_bak';
function verTag() { return (document.querySelector('script[src*="game.js"]')?.src.match(/v=([\w.]+)/) || [])[1] || ''; }
function saveBackup(why) {
  const cur = localStorage.getItem(KEY); if (!cur) return;
  let d; try { d = JSON.parse(cur); } catch (e) { return; }
  let list = []; try { list = JSON.parse(localStorage.getItem(BAKKEY) || '[]'); } catch (e) {}
  const n = (d.cities || []).filter(c => c.owner === d.player).length;
  list.unshift({ at: Date.now(), why, ym: `${d.year}년 ${d.month}월`, n, s: cur }); list = list.slice(0, 3);
  for (let k = list.length; k > 0; k--) { try { localStorage.setItem(BAKKEY, JSON.stringify(list.slice(0, k))); return; } catch (e) {} } /* 칸이 모자라면 오래된 것부터 버림 */
}
const SVKEY = KEY + '_saves'; // 직접 저장한 판(최근 5개) — 자동 백업(3개)과 따로 두어 밀려 지워지지 않음
function saveMine() {
  if (!S) { toast('저장할 판이 없습니다'); return; } autosave();
  const cur = localStorage.getItem(KEY); if (!cur) return; const n = fCities(S.player).length;
  let list = []; try { list = JSON.parse(localStorage.getItem(SVKEY) || '[]'); } catch (e) {}
  list.unshift({ at: Date.now(), ym: `${S.year}년 ${S.month}월`, n, s: cur }); list = list.slice(0, 5);
  let ok = false; for (let k = list.length; k > 0; k--) { try { localStorage.setItem(SVKEY, JSON.stringify(list.slice(0, k))); ok = true; break; } catch (e) {} }
  if (!ok) { exportSave(); return; } /* 기기 칸이 모자라면 파일로 */
  toast('저장했습니다 — 「불러오기」 맨 위에 있습니다'); staffSay(`장군님, ${S.year}년 ${S.month}월, 성 ${n}곳 판을 저장했습니다. 「불러와」 하시면 맨 위에 있습니다.`);
}
function exportSave() {
  if (!S) { toast('저장할 판이 없습니다'); return; } autosave();
  const n = fCities(S.player).length, t = new Date(), p2 = x => String(x).padStart(2, '0');
  const body = JSON.stringify({ fmt: 'donghae-save', ver: verTag(), at: t.toISOString(), title: `${S.year}년 ${S.month}월 · ${F(S.player).n} 성 ${n}곳`, s: snap() });
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: 'application/json' }));
  a.download = `donghae_${S.year}-${p2(S.month)}_castles${n}_${t.getFullYear()}${p2(t.getMonth() + 1)}${p2(t.getDate())}-${p2(t.getHours())}${p2(t.getMinutes())}.json`; /* 한글 파일 이름은 일부 브라우저에서 「download」로 바뀜 */
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  toast('저장 파일을 내려받았습니다'); staffSay(`장군님, ${S.year}년 ${S.month}월, 성 ${n}곳 판을 파일로 저장했습니다. 다음 판에서 불러오시면 여기서 이어집니다.`);
}
function readSave(txt) {
  const d = JSON.parse(txt), s = d && d.fmt === 'donghae-save' ? d.s : d;
  if (!s || !Array.isArray(s.cities) || !Array.isArray(s.offs) || !s.player) throw new Error('동해천하 저장 파일이 아닙니다');
  return s;
}
function loadFrom(s, how) {
  try { if (S && !S.over) saveBackup('불러오기 전'); } catch (e) {}
  $('modal').classList.remove('on'); EV.length = 0;
  load(s); begin(false); autosave(); refresh();
  staffSay(`장군님, ${how} ${S.year}년 ${S.month}월 판을 불러왔습니다. 우리 성 ${fCities(S.player).length}곳입니다.`);
}
function loadPicker() {
  let bak = []; try { bak = JSON.parse(localStorage.getItem(BAKKEY) || '[]'); } catch (e) {}
  let my = []; try { my = JSON.parse(localStorage.getItem(SVKEY) || '[]'); } catch (e) {}
  const p2 = x => String(x).padStart(2, '0'), when = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
  modal(`<h2>판 불러오기</h2><div class="pick">
  ${my.map((b, i) => `<button class="pk" data-m="m${i}"><b>⭐ ${i === 0 ? '방금 저장한 판' : '직접 저장한 판'}: ${esc(b.ym)} · 성 ${b.n}곳</b><span>${when(b.at)}</span></button>`).join('')}
  ${bak.map((b, i) => `<button class="pk" data-m="b${i}"><b>자동 백업 ${i + 1}: ${esc(b.ym)} · 성 ${b.n}곳</b><span>${esc(b.why)} · ${when(b.at)}</span></button>`).join('')}
  <button class="pk" data-m="file"><b>📂 저장 파일에서</b><span>내보낸 .json 파일</span></button>
  </div><input type="file" id="saveFile" accept=".json,application/json" style="display:none"><div class="row"><button class="act" data-m="x">닫기</button></div>`).then(m => {
    if (m && m[0] === 'm') { try { loadFrom(readSave(my[+m.slice(1)].s), '직접 저장한'); } catch (e) { toast('불러오지 못했습니다'); } }
    if (m && m[0] === 'b') { try { loadFrom(readSave(bak[+m.slice(1)].s), '백업해 둔'); } catch (e) { toast('불러오지 못했습니다'); } }
  });
  setTimeout(() => { const fb = $('mbox').querySelector('[data-m="file"]'), inp = $('saveFile'); if (!fb || !inp) return;
    fb.addEventListener('click', e => { e.stopImmediatePropagation(); e.preventDefault(); inp.click(); }, true);
    inp.addEventListener('change', () => { const f = inp.files[0]; if (!f) return; f.text().then(t => { try { loadFrom(readSave(t), '저장 파일에서'); } catch (e) { toast('동해천하 저장 파일이 아닙니다'); } }); });
  }, 50);
}
setTimeout(() => { const b = document.getElementById('bImp'); if (b) b.onclick = () => loadPicker(); }, 0);
function saveVoice(h) {
  if (/파일로저장|저장파일(만들|내보)|내보내/.test(h) && !/(불러|이어|꺼내)/.test(h)) { exportSave(); return true; }
  if (/^(저장|세이브)(해|하자|해줘|해라|해둬|해놔|해놓자|하기)?/.test(h) && !/(불러|이어|꺼내)/.test(h)) { saveMine(); return true; }
  if (/(불러와|불러오|불러줘|세이브불러|저장한판|예전판|백업)/.test(h)) { loadPicker(); staffSay('장군님, 불러올 판을 고르십시오.'); return true; }
  return false;
}

/* 옛 지도(1228s까지, 72×52) 저장 → 넓힌 지도. 칸 번호만 옮김: 옛 (r,c) → 새 (r+18, c+16) */
function migrateGrid(d) {
  const oc = OLDG.cols, f1 = i => (i == null || i < 0) ? i : (((i / oc) | 0) + OLDG.dr) * OLDG2.cols + (i % oc) + OLDG.dc;
  const f = (d.grid || 1) === 1 ? (i => oldHex2New(f1(i))) : oldHex2New;
  const own = new Array(N).fill(null); (d.tOwn || []).forEach((v, i) => { if (v != null) own[f(i)] = v; }); d.tOwn = own; /* 늘인 곳 빈 칸은 load()가 REG로 채움 */
  if (d.exp != null) { const oN = (d.grid || 1) === 1 ? oc * 52 : OLDG2.cols * OLDG2.rows, ex = new Uint8Array(N);
    if (typeof d.exp === 'string') { for (let i = 0; i < oN; i += 6) { const v = d.exp.charCodeAt(i / 6) - 48; for (let k = 0; k < 6; k++) if (v & (1 << k) && i + k < oN) ex[f(i + k)] = 1; } }
    else { for (const k in d.exp) if (d.exp[k]) ex[f(+k)] = 1; }
    d.exp = packExp(ex); }
  if (d.tile) { const t = {}; for (const k in d.tile) t[f(+k)] = d.tile[k]; d.tile = t; }
  for (const a of d.armies || []) { a.q = f(a.q); if (a.dest != null) a.dest = f(a.dest); a.path = (a.path || []).map(f); a.anim = []; }
  d.grid = GRID_V;
}
/* 판이 바뀌어 새로 생긴 성(넓힌 지도)을 하던 판에 덧붙임: 시나리오 주인이 살아 있으면 그 나라, 아니면 빈 성 */
/* 1229p 총재 「중국에 있는 각 성은 삼국지에 나온 그 성 이름으로」 — 660판 중원 성은 189년(삼국지) 이름, 660년 당시 이름은 성 창에 함께. 한 글자 이름은 말로 잘 안 들려 「업성」처럼. 라싸(토번)는 중원 밖이라 그대로 */
const NM189_FIX = { ji: '계성', ye: '업성', wan: '완성', wu: '오군' };
function cityNameFor(ct, era, sid) { if (sid === 's660' && ct[5] === 'c' && ct[0] !== 'lhasa') return NM189_FIX[ct[0]] || ct[1][0]; return ct[1][era]; }
function rename189() { if (S.sid !== 's660' || S.nm189) return; S.nm189 = 1; for (const c of S.cities) { const ct = CITIES.find(x => x[0] === c.id); if (!ct || ct[5] !== 'c' || ct[0] === 'lhasa') continue; c.n660 = ct[1][1]; c.name = cityNameFor(ct, 1, 's660'); } CITY_AL = null; }
function addNewCities() {
  const sc = SCEN[S.sid]; if (S.cities.length >= CITIES.length) return; const n0 = S.cities.length;
  for (let k = S.cities.length; k < CITIES.length; k++) {
    const ct = CITIES[k], fd = sc?.factions.find(x => x.cities.includes(ct[0]));
    const landO = S.tOwn?.[CITY_HEX[ct[0]]]; /* 1229s: 하던 판에 새 성이 생기면 그 땅 주인이 가짐 */
    const owner = landO && S.fac[landO]?.alive !== false ? landO : fd && S.fac[fd.id]?.alive ? fd.id : null;
    S.cities.push({ id: ct[0], name: cityNameFor(ct, S.era, S.sid), n660: S.sid === 's660' && ct[5] === 'c' && ct[0] !== 'lhasa' ? ct[1][1] : undefined, owner, troops: sc?.troops?.[ct[0]] || Math.round(rnd(1500, 3500) / 100) * 100, agri: Math.round(rnd(250, 450)), comm: Math.round(rnd(200, 420)), def: owner ? 600 : 400, port: ct[4], area: ct[5], k });
    if (owner) for (let i = 0; i < N; i++) if (REG[i] === k && T[i] >= 2 && S.tOwn[i] == null) S.tOwn[i] = owner;
  }
  news(`지도가 넓어졌습니다: ${S.cities.slice(-Math.max(1, CITIES.length - n0)).map(c => c.name).join('·')} 등이 새로 보입니다.`);
}

/* ───── 인물 약력 카드·인물 도감 (총사령관 12/27 「그 인물이 영입될 때마다 약력을 띄워 주면… 아이들이 재미있게, 가슴 뛰게」) ─────
   · 자료 HCARDS(data.js): 조사 스레드가 원문과 대조한 것만. 카드는 영입될 때 한 번(넘기기 한 번, 말이 끝나면 저절로 닫힘).
   · 하던 판·새 판의 처음 장수는 조용히 도감에만 넣음(S.dogam = { 이름: { t, how } }). 「인물 도감」「계백 약력」으로 다시 봄. */
const HC_ = {}; (typeof HCARDS !== 'undefined' ? HCARDS : []).forEach(c => { HC_[c.name] = c; });
function dogamWatch() {
  if (!S || !S.offs) return;
  const mine = S.offs.filter(o => o.f === S.player && o.st === 'serve' && HC_[o.name]);
  if (!S.dogam) { S.dogam = {}; for (const o of mine) S.dogam[o.name] = { t: S.turn, how: 'start' }; return; }
  for (const o of mine) if (!S.dogam[o.name]) { S.dogam[o.name] = { t: S.turn, how: 'join', ym: `${S.year}년 ${S.month}월` }; bioCard(o.name); }
}
function bioHtml(c) {
  const tag = c.basis === '기록' ? '<span class="sc">기록</span>' : '<span class="sc">상상 섞임</span>';
  return `<div class="bio"><p style="margin:0 0 6px"><b style="font-size:1.25em">${esc(c.name)}</b> · ${esc(c.nation)} · ${esc(c.years)} ${tag}<br><span style="color:#f2c23a">${esc(c.title)}</span></p>
<ul style="margin:4px 0 8px;padding-left:18px">${c.bio.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
<div class="quote" style="border-color:#f2c23a;text-align:center"><div style="font-size:1.35em;letter-spacing:.06em;margin:4px 0">${esc(c.orig)}</div><div>${esc(c.orig_ko)}</div><div class="sc" style="margin-top:4px">— 『${esc(c.source.replace(/^(\S+)/, '$1』'))}</div></div>
<p class="sc" style="margin-top:6px">본관·계보: ${esc(c.bongwan)}${c.lineage ? ' · ' + esc(c.lineage) : ''}</p>${window.SealDoc && SealDoc.has(c.name) ? `<div class="sealHost" data-g="${esc(c.name)}"></div>` : ''}</div>`.replace('』』', '』');
}
/* 1229c 봉인 문서(역사 조사 스레드 sealdoc.js, 총재 A안): 본관이 같다고 기록으로 확인된 장수만, 성씨·본관 줄 아래. 긁어야 보임 */
(() => { try { const mb = document.getElementById('mbox'); if (!mb) return; new MutationObserver(() => { for (const h of mb.querySelectorAll('.sealHost:not([data-done])')) { h.dataset.done = 1; try { window.SealDoc && SealDoc.mount(h, h.dataset.g); } catch (e) { logErr('seal', e); } } }).observe(mb, { childList: true, subtree: true }); } catch (e) {} })();
function bioCard(name, now) {
  const c = HC_[name]; if (!c) return;
  evq(`인물 — ${c.name}`, bioHtml(c), [{ t: '넘기기', kw: 'ok' }]);
  EV[EV.length - 1].say = `${c.name}. ${c.title}. 기록은 이렇게 남겼습니다. ${c.orig_ko}`;
  if (now || !$('modal').classList.contains('on')) showEventsSoon();
}
function dogamUI() {
  if (!S) return; if (!S.dogam) dogamWatch();
  const met = Object.keys(S.dogam || {}), all = Object.keys(HC_);
  const cell = n => { const c = HC_[n], d = S.dogam[n]; return d ? `<button class="pk" data-m="dg:${esc(n)}"><b>${esc(n)}</b><span>${esc(c.nation)} · ${esc(c.title)}${d.ym ? ' · ' + esc(d.ym) + ' 합류' : ''}</span></button>` : `<button class="pk" disabled style="opacity:.45"><b>?</b><span>${esc(c.nation)} · 아직 만나지 못한 인물</span></button>`; };
  modal(`<h2>📜 인물 도감 <span class="sc">${met.length} / ${all.length}명</span></h2><p class="sc">우리 편이 된 인물의 기록입니다. 누르면 약력이 열립니다.</p><div class="pick">${all.map(cell).join('')}</div><div class="row"><button class="act" data-m="x">닫기</button></div>`).then(m => { if (typeof m === 'string' && m.startsWith('dg:')) bioCard(m.slice(3), 1); });
}

/* ───── 장수 불러들이기 작전 (총사령관 12/27 1228t 시험: 「장군이 많은 다른 성이 어디야」 → 「누구누구 장군을 내주로 불러들이자, 한 달 뒤 오면 그때 증원군이든 점령군이든 보내자」, 그 순서대로) ─────
   · 장수 많은 성 묻기 → 성·장수 수·이름과 강점·싸움터까지 달수.
   · 부장이 선봉이면 참모가 먼저 「약합니다, ○○를 불러오면」 하고 권함(bujangHint).
   · 「계백 내주로 불러」 → 장수는 길 위(o.road = 도착 달), S.ops에 작전 기억. 도착한 달에 참모가 작전 회의를 먼저 열어 증원군/점령군을 여쭘.
   · 상황판 opsBox(혈맹 약속 아래), 「작전 취소」「작전 바꿔 ○○」. */
const OFFSK = o => { const k = [['통솔', o.lead], ['무력', o.war], ['지력', o.int]].sort((a, b) => b[1] - a[1])[0]; return `${k[0]} ${k[1]}`; };
function travelMo(from, to) { const d = hdist(CITY_HEX[from.id], CITY_HEX[to.id]); return Math.max(1, Math.ceil(d / 10)); }
function opSite() { // 지금 싸움터: 방금 말한 적 성 → 작전 회의 과녁 → 혈맹 약속 성
  const ids = [STAFF.opTgt, S.staff?.tCity, S.ev?.greq?.city]; for (const id of ids) { const c = id != null && cityById(id); if (c && c.owner !== S.player) return c; } return null;
}
function frontCity(tgt) { return fCities(S.player).filter(c => findPath(CITY_HEX[c.id], CITY_HEX[tgt.id])).sort((a, b) => hdist(CITY_HEX[a.id], CITY_HEX[tgt.id]) - hdist(CITY_HEX[b.id], CITY_HEX[tgt.id]))[0] || null; }
function genCities(exceptId) {
  return fCities(S.player).filter(c => c.id !== exceptId).map(c => ({ c, offs: idleOffs(c).sort((a, b) => (b.lead + b.war + b.int) - (a.lead + a.war + a.int)) })).filter(x => x.offs.length).sort((a, b) => b.offs.length - a.offs.length);
}
function bujangHint(src, tgt) {
  const rul = F(S.player).ruler, g = genCities(src.id).filter(x => x.offs.filter(o => o.id !== rul).length >= 2)[0]; if (!g) return '부장이 이끌어 힘이 약합니다.';
  const o = g.offs.find(o => o.id !== rul), mo = travelMo(g.c, src);
  return `부장이 이끌어 힘이 약합니다. ${g.c.name}에 장수 ${g.offs.length}명이 있습니다. ${o.name} 장군(${OFFSK(o)})을 ${ro(src.name)} 불러오면 약 ${mo}달 뒤 함께 칠 수 있습니다. 「${o.name} ${ro(src.name)} 불러」라고 하십시오.`;
}
function genReport(h) {
  const site = cityHits(h, S.cities).map(x => x.c).find(c => c.owner !== S.player) || opSite();
  const front = site ? frontCity(site) : null;
  const list = genCities(null).slice(0, 3); if (!list.length) return '장군님, 지금 성에 쉬고 있는 장수가 없습니다.';
  STAFF.genList = list.map(x => x.c.id);
  const line = x => `${x.c.name}에 ${x.offs.length}명(${x.offs.slice(0, 3).map(o => `${o.name} ${OFFSK(o)}`).join(', ')})${front && x.c !== front ? `, ${front.name}까지 약 ${travelMo(x.c, front)}달` : ''}`;
  const rul = F(S.player).ruler, pick = front && list.filter(x => x.c !== front).flatMap(x => x.offs).find(o => o.id !== rul);
  return `장군님, 장수가 많은 성입니다. ${list.map(line).join('. ')}.` + (front ? ` 싸움터 ${site.name} 앞 우리 성은 ${front.name}입니다.` + (pick ? ` 「${pick.name} ${ro(front.name)} 불러」라고 하시면 불러들이고, 도착하면 작전 회의를 열겠습니다.` : '') : '');
}
function opsInfo(op) { const to = cityById(op.at), tg = cityById(op.tgt); const left = Math.max(0, op.due - S.turn); let y = S.year, m = S.month + left; while (m > 12) { m -= 12; y++; } return { to, tg, left, y, m, names: op.offs.map(i => offById(i)?.name).filter(Boolean) }; }
function opsVoice(h) {
  if (!S) return null;
  if (!S.ops) S.ops = [];
  if (/(장수|장군|장성)/.test(h) && /(많은|많이|제일많|가장많|어디많|몇명씩|몇명있|많아)/.test(h) && /(성|어디|데|곳)/.test(h)) return genReport(h);
  if (/(작전|불러들이기|호출)(을|는)?(취소|그만|없던일|멈춰|중지)/.test(h)) { const op = S.ops.pop(); if (!op) return '장군님, 진행 중인 작전이 없습니다.'; const i = opsInfo(op); return `작전을 취소했습니다. ${i.names.join(', ')} 장군은 ${i.to?.name || ''}에 그대로 갑니다.`; }
  if (/작전(을)?(바꿔|변경|수정)/.test(h)) { const op = S.ops[S.ops.length - 1]; if (!op) return '장군님, 진행 중인 작전이 없습니다.';
    const c = cityHits(h, S.cities).map(x => x.c).find(c => c.owner && c.owner !== S.player); if (!c) return '어느 성을 칠지 말씀하십시오. 「작전 바꿔 제남」처럼 하시면 됩니다.';
    op.tgt = c.id; return `작전을 바꿨습니다. 장수가 도착하면 ${eul(c.name)} 칩니다.`; }
  if (/(작전|진행중인작전)(상황|현황|어떻게|어디까지|뭐야|알려)/.test(h)) { if (!S.ops.length) return '장군님, 진행 중인 작전이 없습니다.'; return S.ops.map(op => { const i = opsInfo(op); return `${i.names.join("·")} 장군 ${ro(i.to?.name || "")} 이동, ${i.left ? i.left + '달 남음' : '도착'}, 다음은 ${i.tg?.name || ''} 공격`; }).join('. ') + '.'; }
  if (!/(불러|호출|불러들|오게|데려와|소환|집결|모아)/.test(h)) return null;
  const offs = S.offs.filter(o => o.st === 'serve' && o.f === S.player && o.army == null && o.city != null && h.includes(o.name.replace(/\s/g, '')));
  if (!offs.length) return null;
  let to = cityHits(h, fCities(S.player)).map(x => x.c).find(c => !offs.every(o => o.city === c.id));
  const site = cityHits(h, S.cities).map(x => x.c).find(c => c.owner && c.owner !== S.player) || opSite();
  if (!to && site) to = frontCity(site); if (!to) return null;
  const go = offs.filter(o => o.city !== to.id); if (!go.length) return `${offs.map(o => o.name).join(', ')} 장군은 이미 ${to.name}에 있습니다.`;
  let due = S.turn;
  undoMark('장수 불러들이기');
  for (const o of go) { const mo = travelMo(cityById(o.city), to); o.city = to.id; o.road = S.turn + mo; o.done = 1; due = Math.max(due, o.road); }
  const op = { id: Date.now() % 1e6, offs: go.map(o => o.id), at: to.id, tgt: site ? site.id : null, due, made: S.turn }; S.ops.push(op);
  const i = opsInfo(op); focusHex(CITY_HEX[to.id], `${i.names.join('·')} → ${to.name}`);
  return `명 받았습니다. ${i.names.join(', ')} 장군을 ${ro(to.name)} 불러들입니다. 약 ${i.left}달 뒤 ${i.y}년 ${i.m}월에 도착합니다.` + (site ? ` 도착하면 ${site.name} 작전 회의를 열어 증원군을 보낼지 점령군을 보낼지 여쭙겠습니다.` : '');
}
function opsUI() {
  const box = $('miniBox'); if (!box) return; let el = $('opsBox'); const ops = (S?.ops || []);
  if (!ops.length) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'opsBox'; el.style.cssText = 'padding:6px 9px;background:#16324f;border-bottom:1px solid #a07c4a;color:#e6f0ff;font:13px/1.4 "Gowun Dodum",sans-serif;cursor:pointer'; el.addEventListener('click', () => { const op = (S.ops || [])[0]; if (op) focusHex(CITY_HEX[op.at], ''); }); const pb = $('pactBox'), mh = box.querySelector('.mh'); if (pb) pb.after(el); else if (mh) mh.after(el); else box.prepend(el); }
  el.innerHTML = ops.map(op => { const i = opsInfo(op); return `⚔ <b>작전</b> ${esc(i.names.join('·'))} → ${esc(i.to?.name || '')} <span style="color:${i.left ? '#ffd56a' : '#9fe39f'}">${i.left ? `${i.left}달 남음` : '도착'}</span>${i.tg ? ` → <b>${esc(i.tg.name)}</b> 공격` : ''}`; }).join('<br>');
}
function opsStaff() {
  if (!S.ops?.length) return;
  for (const op of S.ops.slice()) {
    if (op.due > S.turn || op.asked === S.turn) continue;
    const i = opsInfo(op); if (!i.to || i.to.owner !== S.player) { S.ops = S.ops.filter(x => x !== op); continue; }
    const tg = i.tg && i.tg.owner && i.tg.owner !== S.player && atWar(S.player, i.tg.owner) ? i.tg : null;
    if (!tg) { S.ops = S.ops.filter(x => x !== op); STAFF.lines.push({ title: '작전 — 도착', html: `장군님, ${esc(i.names.join(', '))} 장군이 ${esc(i.to.name)}에 도착했습니다.`, say: `장군님, ${i.names.join(', ')} 장군이 ${i.to.name}에 도착했습니다.`, focus: CITY_HEX[i.to.id] }); continue; }
    op.asked = S.turn;
    const def = tg.troops * (1.3 + tg.def / 700) * myQ(tg.owner);
    const field = fArmies(S.player).filter(a => hdist(a.q, CITY_HEX[tg.id]) <= 3).sort((a, b) => b.troops - a.troops)[0];
    const pc = siegeChance({ parts: [{ city: i.to, d: hdist(CITY_HEX[i.to.id], CITY_HEX[tg.id]) }] }, tg, Math.max(0, i.to.troops - 1500));
    const rec = field ? '증원군' : '점령군';
    const html = `장군님, <b>${esc(i.names.join(', '))}</b> 장군이 ${esc(i.to.name)}에 도착했습니다. 약속대로 <b>${esc(eul(tg.name))}</b> 칠 차례입니다.<br>${field ? `${esc(armyName(field))} ${fmt(field.troops)}이 ${esc(tg.name)} 앞에서 싸우고 있으니 <b>증원군</b>으로 붙이시기를 건의합니다.` : `${esc(tg.name)} 앞에 우리 군이 없으니 <b>점령군</b>을 새로 꾸리시기를 건의합니다.`}<br><span class="sc">${esc(tg.name)} 수비 ${fmt(tg.troops)}, ${esc(i.to.name)}에서 보낼 수 있는 병력 ${fmt(Math.max(0, r100(i.to.troops - 1500)))}, 함락 승산 약 ${pc}%</span>`;
    const done = () => { S.ops = S.ops.filter(x => x !== op); };
    const choices = [
      { t: rec === '증원군' ? '증원군 보내' : '점령군 보내', kw: 'ok', f: () => { done(); staffPlan({ kind: 'atk', city: tg, def }, { src: i.to.id, field: field?.id }); } },
      { t: rec === '증원군' ? '점령군으로' : '증원군으로', f: () => { done(); staffSay(directAttack(i.to, tg)); } },
      { t: '한 달 미룬다', kw: 'no', f: () => { op.due = S.turn + 1; } },
      { t: '작전 취소', f: () => done() }];
    STAFF.lines.push({ title: '작전 회의 — 장수 도착', html, say: `장군님, ${i.names.join(', ')} 장군이 ${i.to.name}에 도착했습니다. ${eul(tg.name)} 칠 차례입니다. ${rec}을 보내시기를 건의합니다.`, focus: CITY_HEX[tg.id], choices });
  }
}

/* ───── 먼 곳 작전 회의 (녹화 12/27 12:51 끝: 연개소문과 쓰가루 함께 치기 → 「작전 회의 열어」 뒤 아무것도 안 됨) ─────
   총사령관 「땅이 너무 머니까 파견할 수 없습니다라든가, 소수라도 희생을 감내하고 원정군 보내겠습니다 하든가 해야지」
   → 회의는 반드시 결론과 고를 것으로 끝남: 원정군 / 소수 결사대 / 못 간다 알리고 군량·금으로 돕기(혈맹은 그대로). */
function farSrc(tgt) {
  return fCities(S.player).map(c => ({ c, spare: r100(c.troops - 1500), p: findPath(CITY_HEX[c.id], CITY_HEX[tgt.id]) })).filter(x => x.spare >= 1000 && x.p)
    .map(x => ({ ...x, mo: Math.max(1, Math.ceil(x.p.reduce((s2, j) => s2 + tcost(j), 0) / 8)) })).sort((a, b) => a.mo - b.mo || b.spare - a.spare)[0] || null;
}
function expedition(src, tgt, troops, label) {
  const p = findPath(CITY_HEX[src.id], CITY_HEX[tgt.id]); if (!p) return `${src.name}에서 ${tgt.name}까지 갈 길이 없습니다.`;
  const offs = idleOffs(src).filter(o => !o.done && o.id !== F(S.player).ruler).sort((a, b) => (b.lead + b.war) - (a.lead + a.war)).slice(0, troops >= 6000 ? 2 : 1);
  const a = makeArmy(S.player, src, offs, Math.min(troops, src.troops - 500)); a.dest = CITY_HEX[tgt.id]; a.path = p.slice(); a.label = label; aLog(a, '총재 명', `${tgt.name} 원정`);
  const gq = S.ev?.greq; if (gq && gq.city === tgt.id) gq.sent = 1;
  const mo = Math.max(1, Math.ceil(p.reduce((s2, j) => s2 + tcost(j), 0) / 8)); STAFF.opTgt = tgt.id; focusHex(CITY_HEX[tgt.id], tgt.name); refresh(); autosave();
  return `명 받들겠습니다. ${src.name}에서 ${label} ${fmt(a.troops)}(${offs.length ? offs.map(o => o.name).join('·') + ' 장군' : '부장'}), ${ro(tgt.name)} 떠납니다. 약 ${mo}달 걸립니다. 충성!`;
}
function farPlan(t) {
  const tgt = t.city, gq = S.ev?.greq, pact = gq && gq.city === tgt.id, war = tgt.owner && atWar(S.player, tgt.owner);
  const fs = war ? farSrc(tgt) : null;
  const ch = []; let rec = 'help', recT = '';
  let html = `장군님, <b>${esc(tgt.name)}</b>${tgt.owner ? `(${esc(F(tgt.owner).n)})` : ''}는 `;
  if (!war) html += `우리와 싸우는 나라의 성이 아니어서 군을 보낼 수 없습니다.`;
  else if (!fs) html += `우리 성에서 가는 길이 없거나 보낼 병력이 모자라 원정이 어렵습니다.`;
  else {
    const full = Math.min(fs.spare, Math.max(3000, r100(tgt.troops * 1.6))), small = Math.max(1000, r100(Math.min(full * .5, Math.max(1500, Math.min(4000, fs.spare * .3)))));
    const pcF = siegeChance({ parts: [{ city: fs.c, d: hdist(CITY_HEX[fs.c.id], CITY_HEX[tgt.id]) }] }, tgt, full), pcS = siegeChance({ parts: [{ city: fs.c, d: hdist(CITY_HEX[fs.c.id], CITY_HEX[tgt.id]) }] }, tgt, small);
    html += `멀리 떨어져 있습니다. 가장 가까운 길은 <b>${esc(fs.c.name)}</b>에서 약 <b>${fs.mo}달</b>입니다.<br>· 원정군 ${fmt(full)}: 함락 승산 약 ${pcF}%, 그동안 ${esc(fs.c.name)} 수비가 얇아집니다.<br>· 소수 결사대 ${fmt(small)}: 희생을 감내하고 약속을 지킵니다. 함락 승산 약 ${pcS}%.`;
    rec = pcF >= 40 ? 'full' : pcS >= 25 || !pact ? 'small' : 'help';
    ch.push({ t: `원정군 ${fmt(full)}`, kw: rec === 'full' ? 'ok' : undefined, f: () => staffSay(expedition(fs.c, tgt, full, '원정군')) });
    ch.push({ t: `소수 결사대 ${fmt(small)}`, kw: rec === 'small' ? 'ok' : undefined, f: () => staffSay(expedition(fs.c, tgt, small, '결사대')) });
    recT = rec === 'full' ? `원정군 ${fmt(full)}을 보내시기를 건의합니다.` : rec === 'small' ? `소수 결사대 ${fmt(small)}로 약속을 지키시기를 건의합니다.` : `승산이 약 ${pcF}%로 낮아 군을 보내면 잃기만 합니다. 연개소문에게 사정을 알리고 군량으로 돕기를 건의합니다.`;
  }
  if (pact) {
    html += `<br>· 못 간다면 연개소문에게 사정을 알리고 <b>군량 3,000·금 300</b>으로 돕습니다. 혈맹은 그대로입니다.`;
    ch.push({ t: '못 간다, 군량으로 돕자', kw: rec === 'help' ? 'ok' : 'no', f: () => staffSay(pactExcuse(tgt)) });
  }
  if (recT) html += `<br><b>참모 판단: ${esc(recT)}</b>`;
  ch.push({ t: '다음 달 다시', kw: ch.some(x => x.kw === 'no') ? undefined : 'no' });
  const say = !war ? `장군님, ${tgt.name}는 우리와 싸우는 나라의 성이 아니어서 군을 보낼 수 없습니다.${pact ? ' 연개소문에게 사정을 알리고 군량으로 돕기를 건의합니다.' : ''}`
    : !fs ? `장군님, ${tgt.name}까지 원정이 어렵습니다.${pact ? ' 연개소문에게 사정을 알리고 군량으로 돕기를 건의합니다.' : ''}`
    : `장군님, ${tgt.name}는 ${fs.c.name}에서 약 ${fs.mo}달 걸리는 먼 곳입니다. ${recT}`;
  staffCard('작전 회의 — 먼 곳', html, say, ch, null, CITY_HEX[tgt.id]);
}
function pactExcuse(tgt) {
  const f = F(S.player), gq = S.ev?.greq; const food = Math.min(3000, f.food), gold = Math.min(300, f.gold);
  f.food -= food; f.gold -= gold; F('goguryeo').food = (F('goguryeo').food || 0) + food; F('goguryeo').gold = (F('goguryeo').gold || 0) + gold;
  if (gq) gq.excused = 1;
  news(`연개소문에게 ${tgt.name} 출병이 어렵다고 알리고 군량 ${fmt(food)}·금 ${fmt(gold)}을 보냈습니다.`);
  evq('연개소문의 답', `<div class="kq"><b>연개소문</b> <span class="sc">상상 대사</span><br>「바다 건너 먼 길인 줄 안다. 군량은 고맙게 받겠다. 백제와 고구려의 맹세는 길이 멀다고 끊어지지 않는다. 다음엔 가까운 싸움에서 어깨를 나란히 하자.」</div><p class="sc">혈맹은 그대로입니다. 약속한 군량과 금이 고구려로 갔습니다.</p>`, [{ t: '알겠다', kw: 'ok' }]);
  EV[EV.length - 1].say = '바다 건너 먼 길인 줄 안다. 군량은 고맙게 받겠다. 백제와 고구려의 맹세는 길이 멀다고 끊어지지 않는다.'; EV[EV.length - 1].voice = 'M4';
  refresh(); autosave(); showEventsSoon(); return `명 받았습니다. 연개소문에게 사정을 알리고 군량 ${fmt(food)}과 금 ${fmt(gold)}을 보냈습니다.`;
}

/* ───── 등용 고침 (1228v, 총사령관 12/27 13:57 「강감찬 200번 등용하다 안 되니 짜증, 풀어 주든지 다른 사람 등용하게」·「일본 등용 못 알아먹네」) ───── */
function recruitCands() {
  const mineC = fCities(S.player), near = o => { const c = cityById(o.city); return c && mineC.some(m => hdist(CITY_HEX[m.id], CITY_HEX[c.id]) <= 6); };
  return S.offs.filter(o => o.city && near(o) && !o.noAsk && !(o.rAskT > S.turn) && !(S.recruits || []).some(m => m.t === o.id) && ((o.st === 'serve' && o.f !== S.player && o.f && rel(S.player, o.f) !== 'ally' && o.army == null && offLoy(o) < 70 && F(o.f)?.ruler !== o.id) || o.st === 'free' || (o.st === 'pris' && o.f === S.player)))
    .filter(o => { const ag = recruitAgents(o)[0]; return ag && recruitChance(ag, o) >= .1; }).sort((p, q) => (q.lead + q.war + q.int + q.pol) - (p.lead + p.war + p.int + p.pol));
}
function recruitVoice(h) {
  if (/(인재|등용)(는|은|도)?(앞으로|이제)?(알아서|맡겨|자동|네가|니가)/.test(h) || /알아서등용/.test(h)) { S.autoRec = 1; autosave(); return '명 받았습니다. 앞으로 인재는 석 달마다 제가 알아서 사람을 보내 등용하겠습니다. 「등용 직접 할게」라고 하시면 다시 여쭙겠습니다.'; }
  if (/등용(은|도)?(직접|내가)/.test(h)) { S.autoRec = 0; autosave(); return '예, 등용은 다시 하나하나 여쭙겠습니다.'; }
  if (/(모두|전부|다)(등용|데려와)/.test(h) && !(S.offs.some(o => o.name.length >= 2 && h.includes(o.name)))) {
    const used = new Set(), sent = [];
    for (const t of recruitCands()) { const ag = recruitAgents(t).find(a => !used.has(a.id)); if (!ag || recruitChance(ag, t) < .2) continue; used.add(ag.id); ag.done = true; (S.recruits = S.recruits || []).push({ a: ag.id, t: t.id, city: t.city, turn: S.turn }); sent.push(`${t.name}에게 ${ag.name}`); if (sent.length >= 4) break; }
    refresh(); autosave(); return sent.length ? `명 받았습니다. ${sent.join(', ')}을 보냅니다. 결과는 다음 달에 아뢰겠습니다.` : '장군님, 지금 등용할 만한 인재가 없습니다.';
  }
  return null;
}
/* ===== 물음 답하기·역사 창 (history.js, 「참모 AI를 사람처럼」 스레드 12/28) =====
   총사령관 12/28: 「참모와 체팅하면서 하는 게임… 모든 대화가 어떻게든 게임을 진행하는 데 도움이 되도록… 모르는 인물 정보는 AI가 웹을 찾아서 알려주면」
   · 「○○ 누구야」「○○ 알려줘」「○○ 찾아봐」: 게임 속 장수·성이면 그 정보 먼저 → 한국어 위키백과 요약(출처·CC BY-SA 표시)을 작은 역사 창에.
     이름이 여러 사람(동음이의)이면 위키 검색에서 시대 낱말(백제·신라·고구려·장군·왕…)이 많은 문서를 고름.
   · 답 끝엔 늘 게임으로 잇는 한 줄(우리 장수면 출진, 적 장수면 이간·등용, 재야면 등용, 게임에 없으면 「뭐 하면 돼」).
   · 「더 읽어」「이어서」= 다음 두 문장, 「원문」「큰 창」= 위키 원문, 「닫아」= 창 닫기 (창이 떠 있을 때만).
   · 위키를 못 부르는 곳(Claude 판 보안 정책)에서는 원문 링크와 게임 속 정보만.
   · 약력 카드(HC_)가 있는 인물은 본판 bioCard가 그대로 맡음. */
const HQ_W = /(누구|누군|어떤\s*(사람|인물|장수|장군|왕|분|나라|곳|성|전투|싸움)|뭐\s*하던|뭐\s*한\s*사람|뭘\s*한|알려\s*줘|알려\s*주|가르쳐|설명|소개|이야기\s*(해|좀|들려)|얘기\s*(해|좀)|찾아\s*(봐|줘|보|와)|검색|위키|백과|정보|약력|유래|어떤\s*곳|뭐\s*하는\s*곳|무슨\s*곳|어떤\s*데)/;
const HQ_NOT = /(땅|영토|주인|부대|상대|몇\s*명|얼마|어디|병력|군사|군량|금은|쌀|남았|졌어|깨졌|이겼|할\s*일|하면\s*돼|뭐\s*하지|뭐\s*해야|할까|어떻게\s*하|공격|출진|진격|보내|증원|옮겨|징병|개간|시장|성벽|다음\s*달|승산|이길|전황|상황|형편|보고|소식|계획|작전|방법|어떻게|왜|전법|계략|규칙|기능|단추|메뉴|조작|도장|관원|수련|저장|소리|마이크|화면|설정|명령)/;
const HQ_GEN = new Set('적장 적장수 우리장수 우리편 저쪽 이쪽 그쪽 너 넌 니 네 당신 참모 나 내 우리 저 제 그 이 저기 거기 여기 그거 이거 저거 그사람 이사람 저사람 적 적군 아군 장군 장수 왕 누구 뭐 게임 이게임 오늘 지금 방금 그분 이분 저분 상대 그놈 저놈 이놈 사람 아무나 장군님'.split(' '));
const HZ = { cur: null, pos: 0, ok: null, t: 0, cache: new Map() };

function hzName(raw) { // 묻는 말에서 이름만 떼기: 「계백 장군은 누구야」 → 계백, 「위키에서 을지문덕 찾아줘」 → 을지문덕
  let t = String(raw || '').replace(/[?？!！.,。~…"'「」『』()]/g, ' ').replace(/\s+/g, ' ').trim();
  t = t.replace(/^(참모야?|참모님|저기|그럼|그러면|근데|그런데|혹시|야|아|음|어|자)\s+/, '').replace(/^(위키\s*(백과)?\s*(에서|로)?|인터넷\s*(에서)?|웹\s*(에서)?)\s*/, '');
  const m = t.match(/^(.+?)\s*(?:에\s*대해(?:서)?|에\s*관해(?:서)?|이라는\s*사람|라는\s*사람|이란\s*사람|란\s*사람|이라는\s*분|라는\s*분|이라는|라는|이란|란|은|는|이|가|을|를|좀|이가)?\s*(?:누구|누군|어떤|뭐\s*하던|뭐\s*한|뭘\s*한|알려|가르쳐|설명|소개|이야기|얘기|찾아|검색|정보|약력|유래|위키|백과|무슨\s*곳|뭐\s*하는)/);
  if (!m) return null;
  let n = m[1].trim().replace(/\s*(장군|대장군|장수|님|씨|왕님|선생|선생님|대왕님)$/, '').replace(/(은|는|이|가|을|를|에|의)$/, '').trim();
  if (n.length < 2 && !/[A-Za-z]/.test(n)) return null; if (n.length > 16) return null;
  if (HQ_GEN.has(n.replace(/\s/g, ''))) return null;
  return n;
}
function hzOff(n) { const k = nrm(n); return S && (S.offs.find(o => o.name === n) || S.offs.find(o => nrm(o.name) === k) || S.offs.find(o => k.length >= 2 && nrm(o.name).endsWith(k) && o.st !== 'dead')); }
function hzCity(n) { const k = nrm(n).replace(/성$/, ''); return S && S.cities.find(c => nrm(c.name) === k || nrm(c.name) === nrm(n)); }
function hzLoc(o) { if (o.army != null) { const a = S.armies.find(x => x.id === o.army); if (a) { const c = S.cities.find(x => CITY_HEX[x.id] === a.q); return c ? `${c.name} 근처 부대` : '행군 중인 부대'; } } const c = o.city != null && cityById(o.city); return c ? c.name : ''; }
function hzTie(o, c) { // 게임으로 잇는 한 줄
  if (o) {
    const nat = o.f ? F(o.f)?.n : '', loc = hzLoc(o);
    if (o.st === 'dead') return `게임에서는 이미 세상을 떠났습니다.`;
    if (o.st === 'pris') return `지금 포로로 잡혀 있습니다. 「${o.name} 등용해」라고 하시면 마음을 떠보겠습니다.`;
    if (o.st === 'free' || !o.f) return `지금 재야에 있습니다${loc ? `(${loc})` : ''}. 「${o.name} 등용해」라고 하시면 사람을 보내겠습니다.`;
    if (o.f === S.player) return `우리 장수로 ${loc || '우리 땅'}에 있습니다. 통솔 ${o.lead}, 무력 ${o.war}, 지력 ${o.int}. 「${o.name} 출진」이라고 하시면 바로 내보냅니다.`;
    return `지금 ${nat || '다른 나라'} 장수로 ${loc || '그쪽 땅'}에 있습니다. 통솔 ${o.lead}, 무력 ${o.war}. 「${o.name} 이간」으로 흔들거나 등용을 노려 볼 만합니다.`;
  }
  if (c) { const mine = c.owner === S.player; return mine ? `우리 성입니다. 병력 ${fmt(c.troops)}. 「${c.name} 형편」이라고 하시면 자세히 아룁니다.` : `${F(c.owner)?.n || '다른 나라'} 땅이고 병력 ${fmt(c.troops)}입니다. 「${c.name} 공격」이라고 하시면 작전을 짜겠습니다.`; }
  return '게임에는 나오지 않는 이름입니다. 다음 할 일은 「뭐 하면 돼」라고 물으십시오.';
}
const HZ_ERA = /(백제|신라|고구려|가야|발해|고려|조선|당나라|당 |왜|일본|삼국|장군|장수|왕|황제|무신|문신|의병|독립|전투|성|도읍|역사|시대|세기|년)/g;
async function hzJson(u, h) { const r = await fetch(u, h ? { headers: h } : undefined); if (!r.ok) throw new Error(r.status); return r.json(); }
async function hzWiki(name, hint) { // → {title,text,url,desc} | null(못 찾음) | false(불러올 수 없는 곳)
  const key = name + '|' + (hint || ''); if (HZ.cache.has(key)) return HZ.cache.get(key);
  if (HZ.ok === false) return false;
  const W = 'https://ko.wikipedia.org', H = { 'Api-User-Agent': 'DonghaeCheonha-game/0.2 (eastseasword.com)' };
  const sum = async t => { try { const j = await hzJson(`${W}/api/rest_v1/page/summary/${encodeURIComponent(t.replace(/ /g, '_'))}`, H); HZ.ok = true; return j; } catch (e) { if (/^\d+$/.test(e.message)) { HZ.ok = true; if (+e.message === 429 || +e.message >= 500) HZ.busy = Date.now(); return null; } throw e; } };
  try {
    let j = await sum(name);
    if (!j || j.type === 'disambiguation' || (hint && !(j.extract || '').includes(hint) && (j.extract || '').match(HZ_ERA) == null)) {
      let q = null; try { q = await hzJson(`${W}/w/api.php?action=query&list=search&format=json&origin=*&srlimit=8&srsearch=${encodeURIComponent(hint ? `${name} ${hint}` : name)}`); } catch (e) { q = null; } // 검색이 막히면(요청 많음 등) 요약만
      const L = (q?.query?.search || []).filter(r => !/동음이의/.test(r.title));
      const sc = r => { const s = (r.snippet || '').replace(/<[^>]+>/g, ''); let v = (s.match(HZ_ERA) || []).length; if (r.title === name) v += 6; else if (r.title.startsWith(name)) v += 4; else if (r.title.includes(name)) v += 2; else if (!s.includes(name)) v -= 4; if (hint && s.includes(hint)) v += 3; return v; };
      const best = L.sort((a, b) => sc(b) - sc(a))[0]; if (best && sc(best) > 0) j = await sum(best.title); else if (!q && j && j.type !== 'disambiguation') { /* 검색 못 함: 요약 그대로 */ } else j = null;
    }
    const out = j && j.extract ? { title: j.title, text: j.extract, desc: j.description || '', url: j.content_urls?.desktop?.page || `${W}/wiki/${encodeURIComponent(j.title)}` } : null;
    HZ.cache.set(key, out); return out;
  } catch (e) { HZ.ok = false; return false; } // 막혀 있으면 다시 시도하지 않음
}
function hzEl() {
  let e = $('hzHist'); if (e) return e;
  const st = document.createElement('style');
  st.textContent = `#hzHist{position:fixed;right:12px;top:64px;width:min(360px,calc(100vw - 24px));max-height:58vh;overflow:auto;z-index:45;background:rgba(14,20,34,.93);color:#eef2ff;border:1px solid #4c6fb0;border-radius:12px;padding:10px 12px;font-size:15px;line-height:1.55;box-shadow:0 8px 28px rgba(0,0,0,.45);display:none}#hzHist.on{display:block}#hzHist .hd{display:flex;gap:6px;align-items:center;margin-bottom:6px}#hzHist .hd b{font-size:17px}#hzHist .hd .sp{flex:1}#hzHist button{background:#24365e;color:#fff;border:0;border-radius:8px;padding:4px 9px;font-size:13px;cursor:pointer}#hzHist .g{color:#ffd77a;margin:4px 0}#hzHist .src{font-size:12px;color:#a9b8d8;margin-top:6px}#hzHist .src a{color:#9cc3ff}#hzHist .st{color:#a9b8d8;font-size:13px}`;
  document.head.appendChild(st);
  e = document.createElement('aside'); e.id = 'hzHist';
  e.innerHTML = '<div class="hd"><b id="hzT"></b><span class="sp"></span><button data-h="more">더 읽기</button><button data-h="big">원문</button><button data-h="x" aria-label="닫기">✕</button></div><div id="hzB"></div><div id="hzS" class="src"></div>';
  document.body.appendChild(e);
  e.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; const k = b.dataset.h; if (k === 'x') hzClose(); else if (k === 'more') hzMore(); else if (k === 'big') hzBig(); });
  return e;
}
function hzClose() { $('hzHist')?.classList.remove('on'); HZ.cur = null; }
const hzSent = t => (String(t).match(/(?:[^.!?。]|\.(?=\d))+[.!?。]?/g) || [String(t)]).map(s => s.trim()).filter(Boolean);
function hzMore() { const w = HZ.cur; if (!w || !w.text) { staffSay('더 읽을 글이 없습니다.'); return; } const ss = hzSent(w.text); if (HZ.pos >= ss.length) { staffSay('여기까지입니다. 더 보시려면 「원문」이라고 하십시오.'); return; } staffSay(ss.slice(HZ.pos, HZ.pos + 2).join(' '), { full: true }); HZ.pos += 2; HZ.t = Date.now(); }
function hzBig() { const w = HZ.cur; if (!w || !w.url) { toast('원문 주소가 없습니다'); return; } window.open(w.url, '_blank', 'noopener'); }
async function hzShow(name, o, c) {
  const e = hzEl(), B = $('hzB'), Sx = $('hzS'); HZ.pos = 0; HZ.t = Date.now();
  const title = o ? o.name : c ? c.name : name; $('hzT').textContent = title; Sx.textContent = '';
  const tie = S ? hzTie(o, c) : '';
  const fict = o && (o.fict || o.mine || o.cameo || /상상/.test(o.rec || ''));
  B.innerHTML = `${tie ? `<p class="g">🎯 ${esc(tie)}</p>` : ''}<p class="st">${fict ? '게임이 지어낸 상상 인물이라 위키백과 글은 없습니다.' : '위키백과에서 찾는 중…'}</p>`;
  e.classList.add('on'); HZ.cur = { text: '', url: null };
  if (fict) { staffSay(`${title}은 기록에 없는, 게임 속 상상 인물입니다. ${tie}`, { full: true }); return; }
  const hint = o && o.f ? (F(o.f)?.n || '').replace(/^.*(백제|신라|고구려|당|왜).*$/, '$1') : '';
  const w = await hzWiki(title, hint && hint.length <= 3 ? hint : '');
  if (HZ.cur == null || $('hzT').textContent !== title) return; // 그새 다른 걸 물으심
  if (w === false) {
    const url = `https://ko.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`; HZ.cur = { text: '', url };
    B.querySelector('.st').textContent = '이 화면에서는 위키백과 글을 바로 불러오지 못합니다. 「원문」을 누르면 열립니다.';
    Sx.innerHTML = `<a href="${esc(url)}" target="_blank" rel="noopener">한국어 위키백과 「${esc(title)}」</a>`;
    staffSay(`${tie || ''} 위키백과는 「원문」으로 보십시오.`.trim(), { full: true }); return;
  }
  if (!w) { const busy = HZ.busy && Date.now() - HZ.busy < 5000; if (busy) HZ.cache.clear(); B.querySelector('.st').textContent = busy ? '위키백과가 지금 바쁩니다. 잠시 뒤 다시 물어 주십시오.' : '위키백과에서 맞는 글을 찾지 못했습니다.'; staffSay(`${busy ? '위키백과가 지금 바빠 글을 못 받았습니다.' : `${title}에 대한 위키백과 글은 찾지 못했습니다.`} ${tie}`.trim(), { full: true }); return; }
  if (!o && !c && !nrm(w.title).includes(nrm(title)) && !nrm(title).includes(nrm(String(w.title).replace(/\(.*$/, '')))) { hzClose(); staffSay(`장군님, ${title}에 맞는 글을 찾지 못했습니다.`); return; } /* 물은 이름과 다른 글은 띄우지 않음 */
  HZ.cur = w; B.querySelector('.st').outerHTML = `<p>${esc(w.text)}</p>`;
  Sx.innerHTML = `출처: <a href="${esc(w.url)}" target="_blank" rel="noopener">한국어 위키백과 「${esc(w.title)}」</a> · 글은 CC BY-SA 4.0`;
  const ss = hzSent(w.text); let s = ''; for (const x of ss) { if ((s + x).length > 130 && s) break; s += (s ? ' ' : '') + x; HZ.pos++; }
  staffSay(`${s || w.text.slice(0, 130)} ${tie}${ss.length > HZ.pos ? ' 더 들으시려면 「더 읽어」.' : ''}`, { full: true });
}
function hzAsk(text) { // 물음이면 true (처리함)
  const raw = String(text || ''), h = nrm(raw);
  if ($('hzHist')?.classList.contains('on') && Date.now() - HZ.t < 120000) {
    if (/^(더읽어|더읽|이어서|계속읽|더알려|더말해|더들려|그다음|다음문장)/.test(h)) { hzMore(); return true; }
    if (/^(원문|큰창|위키열어|원문보여|새창)/.test(h)) { hzBig(); return true; }
    if (/^(닫아|창닫|역사창닫|그만읽|됐어|알았어)/.test(h)) { hzClose(); staffSay('예, 닫았습니다.'); return true; }
  }
  if (/^(너|넌|니|당신|참모)(는|가)?(누구|뭐야|누군)/.test(h)) { staffSay('장군님의 참모입니다. 묻는 말에 답하고, 명령은 바로 받들고, 모르는 인물은 위키백과에서 찾아 드립니다. 다음 할 일은 「뭐 하면 돼」라고 물으십시오.', { full: true }); return true; }
  if ($('modal')?.classList.contains('on') || $('title')?.classList.contains('on')) return false; /* 1229k: 이야기 장면·창이 떠 있을 땐 묻지 않음(낭독을 잘못 들어 역사 창이 장면을 가리던 일) */
  if (!HQ_W.test(raw) || HQ_NOT.test(raw)) return false;
  if (!/(누구|누군|알려\s*줘|알려\s*주|찾아\s*(봐|줘)|검색|위키|어떤\s*(사람|인물|장수|장군|왕|분)|뭐\s*하던|뭐\s*한\s*사람)/.test(raw)) return false; /* 분명히 물을 때만 */
  const n = hzName(raw); if (!n) return false;
  if (typeof HC_ !== 'undefined' && HC_[n] && /(누구|약력|이야기|소개)/.test(raw)) { hzClose(); bioCard(n, 1); return true; } // 약력 카드가 있는 인물은 본판 카드로
  const o = S ? hzOff(n) : null, c = !o && S ? hzCity(n) : null;
  hzShow(n, o, c); return true;
}
{ const _hzHeard = heardFinal;
  heardFinal = function (text, alts) { try { if (S && !$('title').classList.contains('on') && hzAsk(text)) return; } catch (e) { console.warn('history', e); } return _hzHeard(text, alts); };
}
window.HZ = HZ; window.hzAsk = hzAsk;
/* ===== 1229h 「거시기·머시기」 (총재 12/27 22:43 「백제 대표 사투리 거시기 머시기」): 바로 앞에 말하던 성·장수(또는 지도에서 고른 것)를 가리키는 말로 받습니다. 가리킬 것이 없으면 웃으며 되묻습니다. */
const GSG = { last: null };
function gsgScan(text) { if (!S) return; const h = nrm(text);
  const c = S.cities.filter(x => x.name.length >= 2 && h.includes(nrm(x.name))).sort((a, b) => b.name.length - a.name.length)[0];
  const o = S.offs.filter(x => x.st !== 'dead' && x.name.length >= 2 && h.includes(nrm(x.name))).sort((a, b) => b.name.length - a.name.length)[0];
  if (o) GSG.last = { n: o.name, t: Date.now() }; else if (c) GSG.last = { n: c.name, t: Date.now() }; }
function gsgRef() {
  if (GSG.last && Date.now() - GSG.last.t < 3 * 60000) return GSG.last.n; // 방금 말한 것이 먼저
  if (V.sel?.city != null) { const c = cityById(V.sel.city); if (c) return c.name; }
  if (V.sel?.army != null) { const a = S.armies.find(x => x.id === V.sel.army); if (a?.offs?.length) return offById(a.offs[0]).name; }
  if (GSG.last && Date.now() - GSG.last.t < 10 * 60000) return GSG.last.n;
  return null;
}

/* ===== 1229o 장수 이동 말 (총재 「장수 이동 5명 한산조에서 6으로」「장수 이동, 월산에서 6명 돌산으로 이동」 — 이런 명령이 가능하게) ===== */
const KO_N = { 한: 1, 하나: 1, 두: 2, 둘: 2, 세: 3, 셋: 3, 석: 3, 네: 4, 넷: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10 };
function syDist(a, b) { // 글자(음절) 고침 거리
  const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]); for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
}
const jamo = w => [...w].map(ch => { const c = ch.charCodeAt(0) - 0xAC00; return c < 0 || c > 11171 ? ch : String.fromCharCode(0x1100 + Math.floor(c / 588), 0x1161 + Math.floor(c % 588 / 28), 0x11A7 + c % 28); }).join('');
function fuzzyMyCity(w, not) { // 「한산조」→한산주, 「월산」→완산. 가장 가까운 성들 (자모 거리), 없으면 []
  w = nrm(w).replace(/(성|에서|으로|로|에)$/, ''); if (w.length < 2 || /^\d/.test(w)) return [];
  const all = fCities(S.player), mine = all.filter(c => !not || !not.includes(c)), AL = cityAliases();
  const ex = all.filter(c => (AL.get(c) || [nrm(c.name)]).some(k => k === w || k.replace(/(주|성)$/, '') === w)); if (ex.length) return ex;
  const jw = jamo(w), lim = w.length >= 3 ? 3 : 2;
  const sc = mine.map(c => ({ c, d: Math.min(...(AL.get(c) || [nrm(c.name)]).filter(k => Math.abs(k.length - w.length) <= 1).map(k => syDist(jamo(k), jw)), 99) })).filter(x => x.d <= lim);
  if (!sc.length) return []; const best = Math.min(...sc.map(x => x.d)); return sc.filter(x => x.d === best).map(x => x.c);
}
/* 1229o 총재 「○○성 근처에 있는 배는 누구 거야? 하면 그 배가 어느 나라 누구 건지」 */
function relWord(f) { if (f === S.player) return '우리'; const r = rel(S.player, f); return r === 'war' ? '우리와 전쟁 중' : r === 'blood' ? '우리와 혈맹' : r === 'ally' ? '우리와 동맹' : r === 'son' ? '우리와 맹세한 아들 나라' : r === 'truce' || r === 'peace' ? '우리와 휴전 중' : '우리와 싸우지 않는 사이'; }
function shipVoice(h) {
  if (!/(배|함선|전함|수군|함대|선단|군선)/.test(h) || !/(누구|누구거|누구꺼|어느나라|어디나라|어떤나라|뭐야|뭐냐|정체|누구야|누구냐|누구지|어디거|어디꺼)/.test(h)) return null;
  const isShip = a => T[a.q] != null && T[a.q] < 2; let pool = S.armies.filter(isShip), where = '';
  const c = cityHits(h, S.cities)[0]?.c;
  if (V.sel?.army != null && /(이배|저배|그배|고른|이거|저거|요배)/.test(h) || !c && V.sel?.army != null) { const a = S.armies.find(x => x.id === V.sel.army); if (a) { pool = [a]; where = '고르신 부대'; } }
  else if (c) { const q0 = CITY_HEX[c.id]; pool = pool.filter(a => hdist(a.q, q0) <= 4).sort((x, y) => hdist(x.q, q0) - hdist(y.q, q0)); where = `${cname(c)} 근처`; }
  else { const [cx, cy] = [V.cam.x, V.cam.y]; const q0 = hexAtXY(cx, cy); pool = pool.filter(a => a.f !== S.player).sort((x, y) => hdist(x.q, q0) - hdist(y.q, q0)); where = '화면 가운데에서 가까운'; }
  if (!pool.length) return `장군님, ${where || '그 근처'}에는 배가 보이지 않습니다.`;
  const seen = pool.filter(a => a.f === S.player || V.vis?.[a.q]), fog = pool.length - seen.length;
  if (!seen.length) return `장군님, ${where} 바다는 구름 속이라 어느 나라 배인지 모릅니다. 수색대나 배를 보내 보십시오.`;
  focusHex(seen[0].q, '배');
  const one = a => { const o = offById(a.offs?.[0]), ships = Math.max(1, Math.round(a.troops / 150)); return a.f === S.player ? `우리 ${o ? o.name + ' 장군의 ' : ''}배 ${ships}척(${fmt(a.troops)}명)` : `${F(a.f).n}${o ? ' ' + o.name + '의' : ''} 배 약 ${ships}척, 병력 약 ${fmt(a.troops)}명(${relWord(a.f)})`; };
  return `장군님, ${where} 배는 ${seen.slice(0, 3).map(one).join('; ')}입니다.${seen.length > 3 ? ` 그 밖에 ${seen.length - 3}무리가 더 있습니다.` : ''}${fog ? ` 구름 속에 ${fog}무리는 알 수 없습니다.` : ''}`;
}
function offListCard(src) { /* 1230zg 그 성 장수 명단 → 「누구(몇 명) ○○로」 */
  const all = S.offs.filter(o => o.st === 'serve' && o.f === S.player && o.city === src.id);
  if (!all.length) { staffSay(`장군님, ${cname(src)}에는 장수가 한 명도 없습니다.`); return; }
  const free = o => o.army == null && !o.done && !(o.road > S.turn);
  const rows = all.map(o => `<tr><td><b>${esc(o.name)}</b></td><td>통솔 ${o.lead} · 무력 ${o.war}</td><td class="sc">${o.army != null ? '출진 중' : o.road > S.turn ? '오는 길' : o.done ? '이번 달 일함' : '보낼 수 있음'}</td></tr>`).join('');
  const fr = all.filter(free);
  staffCard('장수 이동 — ' + cname(src), `<p>${esc(cname(src))} 장수 ${all.length}명 (지금 보낼 수 있는 장수 ${fr.length}명)</p><table style="width:100%">${rows}</table><p class="sc">말씀: 「${esc((fr[0] || all[0]).name)} 강릉으로」, 「두 명 ○○으로」 · 「취소」</p>`,
    `${cname(src)} 장수 ${all.length}명입니다. ${fr.length ? `보낼 수 있는 장수는 ${fr.map(o => o.name).slice(0, 5).join(', ')}입니다. ` : ''}누구를, 몇 명을, 어디로 보낼까요?`, [{ t: '취소', kw: 'no', f: () => { STAFF.offMv = null; } }]);
  showEventsSoon(); }
function offMoveVoice(raw) {
  const t = fixHeard(String(raw || '')).replace(/[.,!?]/g, ' '), h = nrm(t);
  if (!/(장수|장군)/.test(h) || !/(이동|보내|옮겨|옮기|가라|가게)/.test(h) || /(병력|군사|병사|천명|만명|백명|증원|공격|출진)/.test(h)) return null;
  const nm = h.match(/(\d+|한|하나|두|둘|세|셋|석|네|넷|다섯|여섯|일곱|여덟|아홉|열)(명|사람|분)/); let n = nm ? (+nm[1] || KO_N[nm[1]] || 1) : null;
  const toks = t.split(/\s+/).filter(Boolean); let sw = null, dw = null;
  for (const k of toks) { if (/에서$/.test(k)) sw = k.replace(/에서$/, ''); else if (/(으로|로)$/.test(k) && !/^(이동|장수|장군)/.test(k)) dw = k.replace(/(으로|로)$/, ''); }
  if (!sw) { const m = h.match(/(.+?)에서/); if (m) sw = m[1].replace(/^(장수|장군)(이동)?|\d+명/g, ''); }
  if (!dw) { const m = h.match(/에서(.+?)(으로|로)/); if (m) dw = m[1].replace(/(\d+|[한두세네]|다섯|여섯|일곱|여덟|아홉|열)명/g, ''); }
  /* 1230zg 총재 「하비성 장수 이동 하면 그 성 장수 목록을 띄우고, 누구·몇 명 강릉으로 하면 나머지는 참모가, 마지막에 한 번 맞습니까」 */
  const named = S.offs.filter(o => o.st === 'serve' && o.f === S.player && o.city != null && o.name.length >= 2 && h.includes(nrm(o.name)));
  if (!sw) { const m = h.match(/^(.+?)(성)?(의|에있는|에)?(장수|장군)/); if (m && m[1] && !/^(장수|장군)/.test(m[1])) sw = m[1]; }
  if (!sw && named.length) sw = cname(cityById(named[0].city));
  if (!sw) return '장군님, 어느 성에서 장수를 옮길까요? 「하비성 장수 이동」처럼 말씀하시면 그 성 장수 명단을 띄우겠습니다.';
  const dEx = dw ? fuzzyMyCity(dw) : [], sc = fuzzyMyCity(sw, dEx.length === 1 ? dEx : null);
  if (!sc.length) return `장군님, 「${sw}」이라는 우리 성을 찾지 못했습니다. 어느 성에서 보낼까요?`;
  const go = (src, dst, sure) => {
    if (src === dst) return `장군님, ${cname(src)}에서 같은 성으로는 보낼 수 없습니다.`;
    const all = S.offs.filter(o => o.st === 'serve' && o.f === S.player && o.city === src.id), free = all.filter(o => o.army == null && !o.done && !(o.road > S.turn));
    const want = n || 1, keep = all.length - free.length > 0 ? 0 : 1, can = Math.max(0, free.length - keep);
    if (!all.length) return `장군님, ${cname(src)}에는 장수가 한 명도 없습니다.`;
    if (!can) return `장군님, ${cname(src)}에는 지금 보낼 수 있는 장수가 없습니다. 장수 ${all.length}명 가운데 ${all.length - free.length}명은 출진했거나 이번 달 일을 했습니다${keep ? ', 성을 지킬 한 명은 남겨야 합니다' : ''}.`;
    const nm2 = named.filter(o => o.city === src.id && free.includes(o));
    const pick = nm2.length ? nm2 : free.sort((a, b) => (a.lead + a.war) - (b.lead + b.war)).slice(0, Math.min(want, can)); // 성 지킬 으뜸 장수는 남김
    if (named.length && !nm2.length) return `장군님, ${named.map(o => o.name).join('·')}${named.length > 1 ? '은' : eun(named[0].name).slice(named[0].name.length)} 지금 ${cname(src)}에서 보낼 수 없습니다(다른 성에 있거나 출진·이번 달 일을 했습니다).`;
    if (!sure) { const mo0 = travelMo(src, dst); STAFF.offMv = null;
      staffCard('장수 이동 — 확인', `<p><b>${esc(cname(src))}</b> → <b>${esc(cname(dst))}</b> · ${esc(pick.map(o => o.name).join('·'))} ${pick.length}명 (약 ${mo0}달)</p>`, `${ro(cname(dst))} ${pick.map(o => o.name).join(', ')} ${pick.length}명 이동, 맞습니까?`,
        [{ t: '맞다', kw: 'ok', f: () => { named.splice(0, named.length, ...pick); staffSay(go(src, dst, true), { full: true }); } }, { t: '취소', kw: 'no', f: () => staffSay('예, 옮기지 않겠습니다.') }, { t: '다른 장수로', f: () => { STAFF.offMv = { src: src.id, t: Date.now() }; offListCard(src); } }]);
      showEventsSoon(); return ''; }
    undoMark('장수 이동'); const mo = travelMo(src, dst);
    for (const o of pick) { o.city = dst.id; o.road = S.turn + mo; o.done = 1; }
    try { refresh(); draw(); autosave(); } catch (e) {} focusHex(CITY_HEX[dst.id], dst.name);
    const short = pick.length < want ? ` ${want}명을 말씀하셨지만 보낼 수 있는 장수는 ${pick.length}명뿐입니다(출진·이번 달 일한 장수${keep ? '·성 지킬 한 명' : ''} 빼고).` : '';
    return `그대로 장수들 이동시키겠습니다. ${cname(src)}에서 ${ro(cname(dst))} ${pick.map(o => o.name).join('·')} ${pick.length}명이 갑니다(약 ${mo}달).${short}`;
  };
  const ask = (q, list, fn) => { staffCard('장수 이동', esc(q), q, [...list.slice(0, 4).map(c => ({ t: cname(c), f: () => staffSay(fn(c), { full: true }) })), { t: '그만두자', kw: 'no' }]); showEventsSoon(); return ''; };
  const withSrc = src => {
    const dc = dw ? fuzzyMyCity(dw, [src]) : [];
    if (dc.length === 1) return go(src, dc[0]);
    if (!dw && !n && !named.length) { STAFF.offMv = { src: src.id, t: Date.now() }; offListCard(src); return ''; } // 성만 말하면 명단
    const near = dc.length ? dc : fCities(S.player).filter(c => c !== src).sort((a, b) => hdist(CITY_HEX[a.id], CITY_HEX[src.id]) - hdist(CITY_HEX[b.id], CITY_HEX[src.id]));
    return ask(`장군님, ${cname(src)}에서${n ? ` 장수 ${n}명을` : ''} 어느 성으로 보낼까요?${dw && !dc.length ? ` 「${dw}」은 알아듣지 못했습니다.` : ''}`, near, c => go(src, c));
  };
  if (sc.length === 1) return withSrc(sc[0]);
  return ask(`장군님, 「${sw}」은 ${sc.slice(0, 3).map(c => cname(c)).join('·')} 가운데 어느 성입니까?`, sc, c => withSrc(c) || '');
}
/* ===== 1229o 문화시설 회의 (총재 「문화시설 회의하자면 거기에 대해서 안건 올려서 회의에서 진행」) ===== */
function cultureCouncil() {
  const fa = F(S.player), mine = fCities(S.player), cap = capital(S.player), items = [];
  const tc = mine.filter(c => c !== cap && !hasTeacher(c)).sort((a, b) => minOf(b) - minOf(a))[0];
  if (tc) items.push({ t: `${cname(tc)}에 오경박사 모시기`, why: `문화센터가 없는 성 가운데 민심이 가장 높습니다(${minOf(tc)}). 금 ${BAKSA_COST}`, f: () => baksaHire('ogyeong', tc) });
  const tm = mine.filter(c => !(S.temple || {})[c.id]).sort((a, b) => minOf(a) - minOf(b))[0];
  if (tm) items.push({ t: `${cname(tm)}에 절 세우기`, why: `민심이 가장 낮은 성입니다(${minOf(tm)}). 절은 민심을 크게 올립니다. 금 ${TEMPLE_COST}`, f: () => buildTemple(tm, 'min') });
  if (S.act2) { const dr = mine.filter(c => !(S.dojo || {})[c.id] && !dojoWhyNot(c).length)[0]; if (dr) items.push({ t: `${cname(dr)}에 도장 열기`, why: `스승·문화·민심·금을 모두 갖췄습니다. 금 ${DOJO_COST}`, f: () => dojoOpen(dr) });
    else { const nx = mine.filter(c => !(S.dojo || {})[c.id]).map(c => ({ c, w: dojoWhyNot(c) })).sort((a, b) => a.w.length - b.w.length)[0]; if (nx) items.push({ t: `${cname(nx.c)} 도장 준비 맡기기`, why: `도장에 가장 가까운 성입니다. 모자란 것: ${nx.w.join(', ')}`, f: () => { S.dojoAuto = 1; return `명 받았습니다. ${cname(nx.c)}부터 도장 준비를 참모가 맡겠습니다.`; } }); } }
  /* 1230i 총재 「문화회의도 적당한 이름으로」 → 「백가제해 회의」: 형편 한두 줄 + 권하는 한 수 먼저 */
  const avgMin = mine.length ? Math.round(mine.reduce((s, c) => s + minOf(c), 0) / mine.length) : 0, tN = mine.filter(c => hasTeacher(c)).length, mN = mine.filter(c => (S.temple || {})[c.id]).length;
  let hf = []; try { hf = hongFriends(); } catch (e) {}
  const state = `문화 ${cultOf(S.player)}, 성 평균 민심 ${avgMin}, 스승 있는 성 ${tN}/${mine.length}, 절 ${mN}곳. 문화로 맺은 벗 ${hf.length}/${HONG_N}나라${S.hongWin ? '(홍익인간 승리 이룸)' : `, ${HONG_N - hf.length}나라 더면 홍익인간 승리`}.`;
  if (!items.length) { staffSay(`장군님, 백가제해 K 콘텐츠 회의입니다. ${state} 지금 올릴 안건은 없습니다. 성마다 스승과 절이 모두 있습니다.`, { full: true }); return; }
  const cost = items.reduce((a, x) => a + (+(x.why.match(/금 ([\d,]+)/) || [0, '0'])[1].replace(/,/g, '') || 0), 0);
  const html = `<p>장군님, 백가제해 K 콘텐츠 회의를 엽니다. (금 ${fmt(fa.gold)})</p><p class="sc">${esc(state)}</p><p>권하는 한 수: <b>${esc(items[0].t)}</b> — ${esc(items[0].why)}</p><p>안건 ${items.length}가지:</p><ol>${items.map(x => `<li><b>${esc(x.t)}</b> — <span class="sc">${esc(x.why)}</span></li>`).join('')}</ol>`;
  const doAll = () => { const r = items.map(x => String(x.f() || '').replace(/^(명 받았습니다\.|장군님,)\s*/, '')); staffSay('명 받았습니다. ' + r.join(' '), { full: true }); };
  staffCard('백가제해 K 콘텐츠 회의', html, `백가제해 K 콘텐츠 회의입니다. 권하는 한 수는 ${items[0].t}입니다. ${fa.gold >= cost ? `안건 ${items.length}가지 모두 할까요?` : '금이 모자라 첫째부터 할까요?'} ${state}`,
    [{ t: fa.gold >= cost ? '모두 실시' : '첫째만', kw: 'ok', f: fa.gold >= cost ? doAll : () => staffSay(items[0].f(), { full: true }) }, ...items.map(x => ({ t: x.t.replace(/ 모시기| 세우기| 열기| 맡기기/, '').slice(0, 14), f: () => staffSay(x.f(), { full: true }) })), { t: '그만두자', kw: 'no' }]);
  showEventsSoon();
}
{ const _gsgHeard = heardFinal;
  heardFinal = function (text, alts) {
    try {
      const raw = String(text || '');
      if (S && /(거시기|머시기|거석이|머석이)/.test(raw)) {
        const n = gsgRef();
        if (!n) { staffSay('장군님, 거시기가 어느 거시기인지요? 지도에서 성이나 부대를 눌러 주시면 바로 알아먹겠습니다.'); return; }
        const t2 = raw.replace(/(거시기|머시기|거석이|머석이)(를|을|가|이|는|은|한테|에게|에서|으로|로|에|랑|하고)?/g, (m, a, j) => n + (j || ' ')).replace(/\s+/g, ' ').trim();
        if (nrm(t2) === nrm(n)) { staffSay(`예, ${n} 말씀이지요. 무엇을 할까요?`); return; }
        gsgScan(t2); return _gsgHeard(t2, [t2]);
      }
      gsgScan(raw);
      if (S && !$('modal').classList.contains('on') && !$('title').classList.contains('on')) { const h0 = nrm(raw); // 무역·수색대 말은 말귀 다듬기보다 먼저 (1229h)
        { const cH = S.cities.filter(x => x.name.length >= 2 && h0.includes(nrm(x.name))).sort((a, b) => b.name.length - a.name.length)[0];
          const oH = S.offs.filter(x => x.st !== 'dead' && x.name.length >= 2 && h0.includes(nrm(x.name))).sort((a, b) => b.name.length - a.name.length)[0];
          if (oH && !cH && /(어디|어딨|위치|있는곳)/.test(h0) && !/(보내|공격|쳐|출진|증원)/.test(h0)) { // 「흑치상지 어디 있어」
            const a = oH.army != null ? S.armies.find(x => x.id === oH.army) : null, c = oH.city != null ? cityById(oH.city) : null, q = a ? a.q : c ? CITY_HEX[c.id] : null;
            const who = oH.f === S.player ? '우리 장수' : oH.st === 'free' || !oH.f ? '재야' : oH.st === 'pris' ? '포로' : `${F(oH.f)?.n || ''} 장수`;
            if (q != null && (oH.f === S.player || V.vis?.[q])) { focusHex(q, oH.name); staffSay(`장군님, ${eun(oH.name)} ${who}로 ${a ? (cityAt(a.q)?.name || placeOf(a.q)) + ' 부대에' : c.name + '에'} 있습니다. 깜빡이는 곳입니다.`); }
            else staffSay(`장군님, ${eun(oH.name)} ${who}로 구름 너머에 있어 자리를 모릅니다. 수색대나 첩자를 보내 보십시오.`);
            return; }
          if (cH && cH.owner !== S.player && /(상업|시장|개간|농사|징병|성벽|내정)/.test(h0) && !/(보내|공격|쳐|증원|에서|으로)/.test(h0)) { staffSay(`장군님, ${eun(cH.name)} ${cH.owner ? F(cH.owner).n + ' 땅' : '주인 없는 땅'}이라 내정을 할 수 없습니다. 내정은 우리 성에서만 합니다.`); return; } }
        if (/(문화|문화시설|문화센터|스승|절|도장|백가제해|백가|콘텐츠|컨텐츠|콘텐트|컨텐트)(시설)?(회의|안건)/i.test(h0)) { cultureCouncil(); return; }
        { const r = shipVoice(h0); if (r) { staffSay(r, { full: true }); return; } }
        if (/유주/.test(h0) && !/(유주성|계성|강주)/.test(h0) && S.sid === 's660' && S.nm189) { const a1 = cityById('ji'), a2 = cityById('jiangzhou'); if (a1 && a2) { staffCard('어느 유주입니까', `장군님, 옛 이름 「유주」는 두 곳입니다. 북쪽 <b>${esc(a1.name)}</b>(지금의 북경)과 남쪽 <b>${esc(a2.name)}</b>(지금의 중경, 渝州)입니다. 어느 성입니까?`, '장군님, 유주는 두 곳입니다. 북쪽 계성과 남쪽 강주 가운데 어느 성입니까?', [{ t: `북쪽 ${a1.name}`, f: () => window.__hdHear(raw.replace(/유주/g, a1.name)) }, { t: `남쪽 ${a2.name}`, f: () => window.__hdHear(raw.replace(/유주/g, a2.name)) }, { t: '그만두자', kw: 'no' }]); showEventsSoon(); return; } } /* 1229p 유주 둘 */
        { const cq = cityHits(h0, S.cities)[0]?.c; if (cq && /(누구|어느나라|어떤나라|어디나라|누구네|주인)/.test(h0) && /(땅|영토|소유|차지|꺼|거|것|나라|주인)/.test(h0) && !/(배|함선|수군|함대|장수|장군|사람|인물)/.test(h0)) { staffSay(landReport(cq), { full: true }); focusHex(CITY_HEX[cq.id], cq.name); return; } } /* 「계성은 누구 거야」가 역사 창으로 새던 것 */
        { const r = idleVoice(h0); if (r) { staffSay(r, { full: true }); return; } }
        if (/(다음\s*게임|2\s*차\s*미션|이차\s*미션|2\s*막).*(진행|열어|시작|가자|하자)/.test(h0) && S.unified && !S.act2) { go2nd(); return; }
        if (/천하\s*통일\s*선언/.test(h0) && uniState().full && !S.unified) { S.ev.earlyOk = 1; milestones(); showEventsSoon(); return; }
        if (/한\s*집안|동맹.*(합류|합치|합쳐)/.test(h0) && !/(전쟁|쳐|공격)/.test(h0)) { staffSay(allyJoin() || '장군님, 손잡은 동맹국이 없습니다.'); return; }
        if (/(나머지|남은|남은땅|남은성).*(위임|맡겨|맡길|귀순)|천하통일.*(마무리|선언|해|하자)|통일(마무리|마쳐)/.test(h0) && !/(내정|무역|도장|전투|외교)/.test(h0)) { const u = uniState(); if (u.full) staffSay('장군님, 이미 천하가 하나입니다.'); else if (S.ev.ms?.mid || u.pct >= UNI_MID) staffSay(uniDelegate(), { full: true }); else staffSay(`장군님, 아직 ${Math.round(u.pct * 100)}%입니다. ${Math.round(UNI_MID * 100)}%를 넘으면 나머지를 위임할 수 있습니다. 남은 곳 ${u.left.length}곳입니다.`); return; }
        { const r = offMoveVoice(raw); if (r != null) { if (r) staffSay(r, { full: true }); return; } }
        if (/(항복|투항)/.test(h0) && /(권|받아|하라|시켜|요구)/.test(h0)) { const f = S.order.find(x => x !== S.player && h0.includes(nrm(F(x).n))) || surSmall()[0]; staffSay(f ? surrender(f) : '장군님, 항복을 권할 작은 나라가 없습니다.', { full: true }); return; }
        if (/(회유|달래|설득해|구슬려)/.test(h0) && !/(장수|등용)/.test(h0)) { const c = S.cities.filter(x => !x.owner && h0.includes(nrm(x.name)))[0]; staffSay(c ? wooCity(c) : wooAll(), { full: true }); return; }
        if (/(무역|교역|뱃길|상단|땅길)/.test(h0)) { const r = tradeVoice(h0); if (r) { staffSay(r, { full: true }); return; } }
        if (/(수색|순찰|정찰대|탐색)/.test(h0) && !/(첩자|스님)/.test(h0)) { const r = scoutVoice(h0); if (r) { staffSay(r, { full: true }); return; } } }
    } catch (e) { console.warn('gsg', e); }
    return _gsgHeard(text, alts);
  };
}
/* ===== 글 칸 오타 고치기 (typo.js, 「참모 AI를 사람처럼」 스레드 12/28) =====
   총재 12/27 22:43 「우리 게임은 오타 쳐도 다 알아먹어야 해」.
   · 글 칸(chatOpen)에 친 글만 고침: window.HD_CHAT이 고친 글을 맡겨 두고 null을 돌려주면, 이어 오는 heardFinal(같은 글)을 고친 글로 바꿔 넘김.
   · 두벌식 글자판 자리로 비교: 옆 글자(ㅐ↔ㅔ, ㅣ↔ㅐ…)·빠진 받침·글자 바뀜·한 글자 더/덜을 가볍게 셈. 한/영 안 바꾸고 친 글(tkql → 사비)도 바꿈.
   · 맞출 낱말 = 게임 명령어(CMDS 찾는 말 포함)·성·장수·나라 이름. 붙여 쓴 글 안에서도 찾음. 흔한 말(좋아·그래·아니…)은 안 건드림.
   · 사투리 말끝(혀·해부러·잉·랑께·허믄…)은 표준말로.
   · 고쳤으면 대화 칸에 「✏️ 「사비 징병해」로 알아들었습니다.」 한 줄(사투리만 고쳤으면 말 없이). */
const TY_KEYS = { 'ㅂ': 'q', 'ㅈ': 'w', 'ㄷ': 'e', 'ㄱ': 'r', 'ㅅ': 't', 'ㅛ': 'y', 'ㅕ': 'u', 'ㅑ': 'i', 'ㅐ': 'o', 'ㅔ': 'p', 'ㅁ': 'a', 'ㄴ': 's', 'ㅇ': 'd', 'ㄹ': 'f', 'ㅎ': 'g', 'ㅗ': 'h', 'ㅓ': 'j', 'ㅏ': 'k', 'ㅣ': 'l', 'ㅋ': 'z', 'ㅌ': 'x', 'ㅊ': 'c', 'ㅍ': 'v', 'ㅠ': 'b', 'ㅜ': 'n', 'ㅡ': 'm', 'ㅃ': 'Q', 'ㅉ': 'W', 'ㄸ': 'E', 'ㄲ': 'R', 'ㅆ': 'T', 'ㅒ': 'O', 'ㅖ': 'P',
  'ㅘ': 'hk', 'ㅙ': 'ho', 'ㅚ': 'hl', 'ㅝ': 'nj', 'ㅞ': 'np', 'ㅟ': 'nl', 'ㅢ': 'ml', 'ㄳ': 'rt', 'ㄵ': 'sw', 'ㄶ': 'sg', 'ㄺ': 'fr', 'ㄻ': 'fa', 'ㄼ': 'fq', 'ㄽ': 'ft', 'ㄾ': 'fx', 'ㄿ': 'fv', 'ㅀ': 'fg', 'ㅄ': 'qt' };
const TY_CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', TY_JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ', TY_JONG = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
const TY_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const TY_POS = {}; TY_ROWS.forEach((r, y) => [...r].forEach((c, x) => { TY_POS[c] = [x + y * .5, y]; }));
function tyKeys(s) { // 한글 → 글자판 자리(글자마다 끊어 배열)
  const out = [];
  for (const ch of s) {
    const c = ch.charCodeAt(0);
    if (c >= 0xAC00 && c <= 0xD7A3) { const i = c - 0xAC00, jo = i % 28, ju = ((i - jo) / 28) % 21, ch0 = Math.floor(i / 588); out.push(TY_KEYS[TY_CHO[ch0]] + TY_KEYS[TY_JUNG[ju]] + (jo ? TY_KEYS[TY_JONG[jo]] : '')); }
    else if (TY_KEYS[ch]) out.push(TY_KEYS[ch]); else out.push(ch);
  }
  return out;
}
const tyLow = k => k.toLowerCase();
function tySub(a, b) { if (a === b) return 0; if (tyLow(a) === tyLow(b)) return .3; const p = TY_POS[tyLow(a)], q = TY_POS[tyLow(b)]; if (p && q && Math.abs(p[0] - q[0]) <= 1.01 && Math.abs(p[1] - q[1]) <= 1) return .55; return 1; }
function tyDist(a, b) { // 글자판 자리 사이 거리(Damerau, 옆 글자 가볍게, 받침 빠짐 가볍게)
  const n = a.length, m = b.length, D = Array.from({ length: n + 1 }, () => new Float32Array(m + 1));
  for (let i = 0; i <= n; i++) D[i][0] = i * .8; for (let j = 0; j <= m; j++) D[0][j] = j * .8;
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    let v = Math.min(D[i - 1][j] + .8, D[i][j - 1] + .7, D[i - 1][j - 1] + tySub(a[i - 1], b[j - 1]));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, D[i - 2][j - 2] + .5);
    D[i][j] = v;
  }
  return D[n][m];
}
// 한/영 안 바꾸고 친 글 → 한글 (두벌식 오토마타)
const TY_REV = {}; for (const [k, v] of Object.entries(TY_KEYS)) if (v.length === 1) TY_REV[v] = k;
const TY_VJ = { 'ㅗㅏ': 'ㅘ', 'ㅗㅐ': 'ㅙ', 'ㅗㅣ': 'ㅚ', 'ㅜㅓ': 'ㅝ', 'ㅜㅔ': 'ㅞ', 'ㅜㅣ': 'ㅟ', 'ㅡㅣ': 'ㅢ' }, TY_CJ = { 'ㄱㅅ': 'ㄳ', 'ㄴㅈ': 'ㄵ', 'ㄴㅎ': 'ㄶ', 'ㄹㄱ': 'ㄺ', 'ㄹㅁ': 'ㄻ', 'ㄹㅂ': 'ㄼ', 'ㄹㅅ': 'ㄽ', 'ㄹㅌ': 'ㄾ', 'ㄹㅍ': 'ㄿ', 'ㄹㅎ': 'ㅀ', 'ㅂㅅ': 'ㅄ' };
const tyIsV = j => TY_JUNG.includes(j);
function tyEn2Ko(s) {
  const J = [...s].map(c => TY_REV[c] || TY_REV[c.toLowerCase()] || null); if (J.some(x => !x)) return null;
  let out = '', cho = null, jung = null, jong = null, bad = 0;
  const flush = () => { if (cho != null && jung != null) out += String.fromCharCode(0xAC00 + (TY_CHO.indexOf(cho) * 21 + TY_JUNG.indexOf(jung)) * 28 + TY_JONG.indexOf(jong || ' ')); else { const r = (cho || '') + (jung || ''); if (r) { out += r; bad++; } } cho = jung = jong = null; };
  for (let i = 0; i < J.length; i++) {
    const j = J[i];
    if (tyIsV(j)) {
      if (jung == null) { if (cho == null) { bad++; } jung = j; if (cho == null) { out += j; jung = null; } continue; }
      if (jong == null && TY_VJ[jung + j]) { jung = TY_VJ[jung + j]; continue; }
      if (jong != null) { // 받침을 다음 글자 첫소리로
        let nc = jong, keep = null; for (const [k, v] of Object.entries(TY_CJ)) if (v === jong) { keep = k[0]; nc = k[1]; }
        jong = keep; flush(); cho = nc; jung = j; continue;
      }
      flush(); out += j; bad++; continue;
    }
    if (cho == null && jung == null) { cho = j; continue; }
    if (jung == null) { flush(); cho = j; continue; }
    if (jong == null && TY_JONG.includes(j) && j !== ' ') { jong = j; continue; }
    if (jong != null && TY_CJ[jong + j]) { jong = TY_CJ[jong + j]; continue; }
    flush(); cho = j;
  }
  flush(); return bad ? null : out;
}
const TY_COMMON = new Set('좋아 좋다 그래 그렇게 응 어 아니 아냐 네 예 오케이 고마워 고맙다 수고 잘했어 잘했다 뭐 왜 어떻게 지금 우리 적 너 나 내 이거 저거 그거 여기 저기 거기 해 해줘 줘 하자 가자 빨리 천천히 다시 먼저 모두 전부 다 좀 더 덜 많이 조금 같이 그냥 진짜 정말 이제 아직 벌써 오늘 내일 이번 저번 그럼 그리고 근데 하고 해서 하면 했어 했다 해라 하라 할까 볼까 보자 봐 와 가 와라 가라 있어 없어 있나 없나 맞아 틀려 알아 몰라 몇 얼마 누구 어디 언제 무엇 무슨 어느 시작 끝 그만 됐어 알았어 좋네 대박 최고 사랑해 미안 안녕 참모 장군 장군님 상대 적군 아군 병사 군대 백성 사람들 성이 성은 성을 사정 이건 이런 이걸 물러 벌어 불려 불리 보태 알았 재정 위치 관둬 나중 맘대로 넘어 수신 동시 사들 잠깐 피곤 밀어 싸워 사람 시간 기간 공간 인간 장난 상관 생각 사장 시작 진짜 가장 제일 정도 정말 모양 보여 보이 소리 가지 가자 거기 고기 그게 그건 그거 그런 그럼'.split(' '));
const TY_BASE = '징병 모병 개간 농사 농업 시장 상업 성벽 보수 공격 출진 진격 증원 후퇴 철수 다음달 회의 보고 등용 이간 무역 뱃길 땅길 수색대 자동 탐색 기병 궁병 창병 검병 부대 병력 군량 승산 형편 상황 전법 무쌍 돌격 화공 불화살 하늘 중간 알아서 맡겨 계속 진행 넘겨 저장 이어하기 도장 관원 포로 처분 풀어 가둬 동맹 외교 사신 연통 보내 옮겨 모아 막아 지켜 공략 안내 통일 남은성 인재 장수 성벽 내정 군사 외적 보급 수군 함대 배 상단 교역 장사 결사대 싸울아비 작전 회의 공성 함락 점령 소집 불러 불러들여 지원 원군 기마 기마병 궁수 노병 쇠뇌 정찰 수색 위키 약력 이야기 도감 화면 소리 마이크 홀로그램 지도 군사만 길만 성만 땅만 확대 축소 이동 행군 귀환 돌아와 머물러 대기 방어 수비 버텨 물러나 승리 항복 사로잡아 풀어줘 공략안내 벌었어 얼마나 남았어 어디있어 보여줘 알려줘'.split(' ');
let TY_VOC = null, TY_VT = 0;
function tyVocab() {
  if (TY_VOC && Date.now() - TY_VT < 20000) return TY_VOC;
  const W = new Set(TY_BASE);
  try { for (const r of CMDS()) String(r[3] || '').split(/\s+/).forEach(w => w.length >= 2 && W.add(w)); } catch (e) {}
  if (S) { S.cities.forEach(c => W.add(c.name.replace(/\s/g, ''))); S.offs.forEach(o => o.name && W.add(o.name.replace(/\s/g, ''))); try { Object.keys(S.fac).forEach(k => F(k)?.n && W.add(F(k).n)); } catch (e) {} }
  TY_VOC = [...W].filter(w => w.length >= 2 && /^[가-힣]+$/.test(w)).map(w => ({ w, k: tyKeys(w).join(''), n: w.length }));
  TY_VT = Date.now(); return TY_VOC;
}
const TY_DIAL = [ // 사투리·말끝 (전라도 쪽 먼저)
  [/(허벌나게|겁나게|겁나|솔찬히)/g, '많이'], [/(뭐시여|머시여|뭣이여|머여)/g, '뭐야'], [/(어디여|어디랑가|워디여|워디)/g, '어디야'],
  [/([가-힣])(해|혀|하|쳐|가|보내|와|줘)(부러|불어|부려|브러|뻐려)(라)?/g, '$1$2'], [/(해|혀|쳐|가)부러|해불어/g, '$1'],
  [/(징병|모병|개간|공격|출진|진격|증원|후퇴|철수|보수|등용|이간|무역|회의|보고|시장|상업|농사|수색|정찰|저장|처분|방어|수비|이동|소집)혀(라|줘|봐)?(?=\s|$|[!?.~])/g, '$1해$2'], [/혔어/g, '했어'], [/(허믄|허면|하믄)/g, '하면'], [/허자/g, '하자'], [/허지/g, '하지'],
  [/(랑께|당께|당게|랑게)(?=\s|$|[!?.~])/g, ''], [/([가-힣])잉(?=\s|$|[!?.~])/g, '$1'], [/(이여|여)\?/g, '야?'], [/(쓰것다|쓰겄다|쓰것네)/g, '좋겠다'], [/(했당가|했는가)/g, '했어'], [/(헐까|허까)/g, '할까'], [/(가불자|가부자)/g, '가자'],
];
function tyFix(text) {
  let t = String(text || ''); const notes = [];
  // ① 한/영 안 바꾼 글
  t = t.replace(/[A-Za-z]{2,}/g, w => { if (/^(ok|go|AI|ai)$/i.test(w)) return w; const k = tyEn2Ko(w); if (k && /^[가-힣]+$/.test(k)) { notes.push(`${w}→${k}`); return k; } return w; });
  // ② 사투리
  for (const [re, to] of TY_DIAL) { const b = t; t = t.replace(re, to); if (b !== t && !notes.includes('사투리')) notes.push('사투리'); }
  // ③ 낱말 오타 (낱말마다, 붙여 쓴 글 안도 앞에서부터 훑음)
  const V = tyVocab(), exact = new Set(V.map(v => v.w));
  t = t.split(/(\s+)/).map(tok => {
    if (/^\s+$/.test(tok) || !/[가-힣]/.test(tok)) return tok;
    const sy = [...tok]; let out = '', i = 0;
    while (i < sy.length) {
      if (!/[가-힣ㄱ-ㅣ]/.test(sy[i])) { out += sy[i++]; continue; }
      let hit = null;
      for (let L = Math.min(6, sy.length - i); L >= 2; L--) { const s = sy.slice(i, i + L).join(''); if (exact.has(s) || TY_COMMON.has(s)) { hit = { L, w: s, c: 0 }; break; } }
      if (!hit) {
        const rest = sy.length - i;
        for (const v of V) {
          for (const L of v.n <= 2 ? [v.n] : [v.n, v.n - 1, v.n + 1]) {
            if (L < 2 || L > rest) continue; const s = sy.slice(i, i + L).join(''); if (TY_COMMON.has(s)) continue;
            const k = tyKeys(s).join(''); if (Math.abs(k.length - v.k.length) > 2 || tyLow(k[0]) !== tyLow(v.k[0])) continue; // 첫소리는 같아야
            const c = tyDist(k, v.k), lim = v.n <= 2 ? .75 : v.n === 3 ? 1.0 : 1.4;
            if (c <= lim && c / v.k.length <= .22 && (!hit || c < hit.c - 1e-6 || (Math.abs(c - hit.c) < 1e-6 && L > hit.L))) hit = { L, w: v.w, c, s };
          }
        }
      }
      if (hit) { if (hit.c > 0) notes.push(`${hit.s}→${hit.w}`); out += hit.w; i += hit.L; } else out += sy[i++];
    }
    return out;
  }).join('');
  return { t, notes };
}
const TYP = { pend: null, last: null };
function tyFixG(text) { const G = []; const t = String(text).replace(/(거시기|머시기|거석이|머석이)/g, m => { G.push(m); return ' 〓' + (G.length - 1) + '〓 '; }); if (!G.length) return tyFix(text); const r = tyFix(t); r.t = r.t.replace(/\s*〓(\d+)〓\s*/g, (m, i) => ' ' + G[+i] + ' ').replace(/\s+/g, ' ').trim(); return r; } // 거시기는 고치지 않음
window.HD_CHAT = function (text) {
  try {
    const r = tyFixG(text); TYP.last = { from: text, ...r, at: Date.now() };
    if (r.t !== text) { TYP.pend = { from: text, to: r.t, at: Date.now() }; if (r.notes.some(x => x !== '사투리') && typeof chatLine === 'function') chatLine('참모', `✏️ 「${r.t}」로 알아들었습니다.`); }
  } catch (e) { console.warn('typo', e); }
  return null; // 답은 본판 처리(heardFinal)가 함
};
window.HD_FIX = t => tyFix(t).t;
{ const _tyHeard = heardFinal;
  heardFinal = function (text, alts) {
    const p = TYP.pend; if (p && p.from === text && Date.now() - p.at < 3000) { TYP.pend = null; return _tyHeard(p.to, [p.to]); }
    return _tyHeard(text, alts);
  };
}
/* ===== 1230b 작전회의: 치고 싶은 성을 말하면 가까운 우리 성에서 공격 작전 (총재 12/30 10:43 「작전에 의해서 가까운 성에서 원하는 성을 공격할 수 있는 작전회의」)
   「작전회의(열어)」만 → 칠 만한 적 성 4곳 단추. 「○○ 작전회의·○○ 치는 작전 짜」 → 「○○ 공격하자」 작전 회의.
   「△△ 공격해」에서 성 이름을 못 알아들으면 소리 비슷한 적 성 셋을 단추로 되묻고, 칠 수 없는 성이면 까닭을 말함. */
{ const _opHeard = heardFinal;
  const OPW = /작전회의|작전\s*(짜|세워|열어|하자|해)/, ATKW = /(공격|공략|점령|쳐|치자|치라|치러|치는|칠까|칠래)/;
  const LAT = { a: '에이', b: '비', c: '씨', d: '디', e: '이', f: '에프', g: '지', h: '에이치', i: '아이', j: '제이', k: '케이', l: '엘', m: '엠', n: '엔', o: '오', p: '피', q: '큐', r: '알', s: '에스', t: '티', u: '유', v: '브이', w: '더블유', x: '엑스', y: '와이', z: '지' };
  const enemyOK = c => !!c.owner && c.owner !== S.player && atWar(c.owner, S.player);
  const nearScore = c => Math.min(...fCities(S.player).map(m => hdist(CITY_HEX[m.id], CITY_HEX[c.id])));
  const whyNot = c => c.owner === S.player ? `${cname(c)}는 이미 우리 성입니다.` : !c.owner ? `${cname(c)}는 주인 없는 성입니다. 작전회의 대신 성을 눌러 「🤝 회유」로 얻을 수 있습니다.` : `${cname(c)}는 ${F(c.owner).n} 땅입니다. ${F(c.owner).n}와 싸우는 사이가 아니라 칠 수 없습니다. 아들 나라·동맹국은 치지 않습니다.`;
  /* 「왜 저기 가 있어?」(1230d): 부대 행선 기록(a.hist)으로만 답함 — 기록 없으면 모른다고 함, 지어내지 않음 */
  const WHYW = /(왜|어째서|누가\s*보냈|무슨\s*일로)/, WHYA = /(가\s*있|가있|갔|가는|가고|가니|있어|있니|있지|저기|저쪽|거기|그쪽|움직|보냈|부대|병력|군사)/;
  const roJ = s => { const ch = String(s).charCodeAt(String(s).length - 1) - 0xAC00; return ch >= 0 && ch < 11172 && ch % 28 !== 0 && ch % 28 !== 8 ? '으로' : '로'; };
  const placeOf = q => { let b = null, bd = 1e9; for (const c of S.cities) { const d = hdist(CITY_HEX[c.id], q); if (d < bd) { bd = d; b = c; } } return b ? (bd === 0 ? b.name : `${b.name} 근처`) : '들판'; };
  const toTxt = q => q == null ? '멈춤' : (() => { const p = placeOf(q); return `${p}${roJ(p)}`; })();
  const WHO = { '총재 명': '총재님 명으로', '총재 말': '총재님 말씀으로', '총재 손': '총재님이 지도에서 직접', '작전 회의': '작전 회의 결정으로', '작전': '작전 중에', '참모 건의·총재 허락': '참모 건의를 총재님이 허락하셔서', '맡김': '성에 맡긴 판단으로', '자동': '자동으로', '싸움': '싸움 결과로', '도착': '', '?': '' };
  function whyArmy(t) {
    const mine = S.armies.filter(a => a.f === S.player); if (!mine.length) { staffSay('지금 밖에 나가 있는 우리 부대가 없습니다.'); return; }
    let a = null; const n = nrm(t);
    for (const x of mine) for (const id of x.offs) { const o = offById(id); if (o && n.includes(nrm(o.name))) a = a || x; }
    if (!a) { const h = cityHits(n, S.cities)[0]; if (h) { const q = CITY_HEX[h.c.id]; a = mine.slice().sort((x, y) => (x.dest === q ? -9 : 0) + hdist(x.q, q) - ((y.dest === q ? -9 : 0) + hdist(y.q, q)))[0]; } }
    if (!a) a = mine.filter(x => x.hist?.length && S.turn - x.hist[x.hist.length - 1].t <= 2 && x.hist[x.hist.length - 1].k !== '도착').sort((x, y) => y.hist[y.hist.length - 1].t - x.hist[x.hist.length - 1].t)[0] || null;
    if (!a && V.sel?.army != null) a = mine.find(x => x.id === V.sel.army) || null;
    if (!a) a = mine.slice().sort((x, y) => ((y.hist?.[y.hist.length - 1]?.t) ?? -1) - ((x.hist?.[x.hist.length - 1]?.t) ?? -1))[0];
    const nm = armyName(a), now = `${nm}(${a.troops.toLocaleString()})는 지금 ${placeOf(a.q)}에 있고, ${a.dest == null ? '멈춰 있습니다.' : `${toTxt(a.dest)} 가는 중입니다.`}`;
    const H = (a.hist || []).filter(e => e.k !== '도착');
    focusHex(a.q, nm);
    if (!H.length) { staffSay(`${now} 이 부대는 행선 기록을 시작하기 전에 떠나서 왜 그리 갔는지는 모릅니다. 지어내지 않겠습니다.`, { full: true }); return; }
    const ago = e => S.turn - e.t <= 0 ? '이번 달' : `${S.turn - e.t}달 전`;
    const line = e => e.k === '?' ? `${ago(e)} 기록 없이 갈 곳이 ${toTxt(e.to)} 바뀌었습니다(까닭 모름)` : `${ago(e)} ${WHO[e.k] || e.k} ${e.w ? e.w + ', ' : ''}${e.to == null ? '멈췄습니다' : `${toTxt(e.to)} 갔습니다`}`;
    const said = `${now} ${H.slice(-3).map(line).join('. ')}.`;
    const ord = H.slice().reverse().find(e => /총재/.test(e.k) && e.to != null);
    if (ord && ord.to !== a.dest && ord !== H[H.length - 1] && hdist(a.q, ord.to) > 0) {
      const p = placeOf(ord.to);
      staffCard('부대 행선', esc(said), `${nm}. ${H.slice(-2).map(line).join('. ')}. 처음 명하신 ${p}${roJ(p)} 다시 보낼까요?`, [{ t: `${p}${roJ(p)} 다시 보내`, kw: 'ok', f: () => { setDest(a, ord.to); aLog(a, '총재 말', '처음 명한 곳으로 되돌림'); staffSay(`${nm}, ${p}${roJ(p)} 다시 갑니다.`); } }, { t: '그대로 둬', kw: 'no' }]); showEventsSoon();
    } else staffSay(said, { full: true });
  }
  function opPick(word) {
    let pool = S.cities.filter(enemyOK);
    if (!pool.length) { staffSay('지금 칠 만한 적 성이 없습니다.'); return; }
    let list;
    if (word) { const w = mgJamo(nrm(word)); list = pool.map(c => ({ c, d: Math.min(...(cityAliases().get(c) || [nrm(c.name)]).map(n => mgDist(w, mgJamo(n)))) })).sort((a, b) => a.d - b.d || nearScore(a.c) - nearScore(b.c)).slice(0, 3).map(x => x.c); }
    else list = pool.sort((a, b) => nearScore(a) - nearScore(b)).slice(0, 4);
    const head = word ? `장군님, 「${esc(word)}」를 못 알아들었습니다. 어느 성을 칠까요?` : '장군님, 작전회의를 열겠습니다. 어느 성을 칠까요? 가까운 적 성부터 올립니다.';
    staffCard('작전회의', `${head}<ul>${list.map(c => `<li><b>${esc(cname(c))}</b> — ${esc(c.owner ? F(c.owner).n : '주인 없음')}, 수비 ${fmt(c.troops)}, 우리 땅에서 ${nearScore(c)}칸</li>`).join('')}</ul><span class="sc">다른 성이면 「○○ 공격하자」라고 말씀하십시오.</span>`,
      word ? `장군님, ${word}를 못 알아들었습니다. ${list.map(c => cname(c)).join(', ')} 가운데 어느 성입니까?` : `작전회의를 열겠습니다. ${list.map(c => cname(c)).join(', ')} 가운데 어느 성을 칠까요?`,
      list.map((c, n) => ({ t: `${c.name} 치기`, kw: n === 0 ? 'ok' : undefined, f: () => window.__hdHear(`${c.name} 공격하자`) })).concat([{ t: '그만두자', kw: 'no' }]));
    showEventsSoon();
  }
  /* 1230d 총재 12/30 11:17 「그냥 간단하게 특정 성을 공격하면 가까운 성에서 장군이랑 편성해서 공격하게」 → 「○○ 공격해」 = 바로 출진.
     작전회의는 「작전회의」라고 할 때만. 승산 35% 아래일 때만 한 번 여쭘. 「취소」로 되돌림(undoMark). */
  function quickAttack(tgt) {
    const pl = (() => { try { return campaignPlan().find(x => x.t === tgt); } catch (e) { return null; } })();
    if (!pl || pl.why || !pl.c) { staffSay(pl && pl.why ? `${cname(tgt)}: ${pl.why}.` : `${cname(tgt)}까지 보낼 우리 성이 없습니다.`); focusHex(CITY_HEX[tgt.id], tgt.name); return; }
    const src = pl.c, free = o => o.st === 'serve' && o.f === S.player && o.army == null && !o.done && !(o.road > S.turn);
    let pick = null;
    if (!S.offs.some(o => free(o) && o.city === src.id)) { const near = S.offs.filter(o => free(o) && o.city && o.city !== src.id && cityById(o.city)?.owner === S.player && hdist(CITY_HEX[o.city], CITY_HEX[src.id]) <= 3).sort((a, b) => (b.lead + b.war) - (a.lead + a.war))[0]; if (near) pick = near; }
    const go = () => { V.voiceT = Date.now(); V.voiceH = `${tgt.name} 공격`; undoMark(`${tgt.name} 출진`); let r = directAttack(src, tgt, pick || undefined); if (/^명 받았습니다/.test(r)) r = r + ` 함락 승산 약 ${pl.ch}%.` + `${pick ? ` (${cityById(pick.city)?.name || ''}의 ${pick.name} 장군을 붙였습니다)` : ''} 되돌리려면 「취소」 하십시오.`; staffSay(r, { full: true }); };
    if (pl.ch < 35) { /* 1230o: 말로만 시험에서 승산 15% 성만 9년 되풀이 → 더 나은 성을 대신 권함 */
      const alt = (() => { try { return campaignPlan().filter(x => x.t !== tgt && x.t.owner && !x.why && x.c && x.ch >= 50).sort((a, b) => b.ch - a.ch || a.mo - b.mo)[0]; } catch (e) { return null; } })();
      const altTxt = alt ? ` 대신 ${eun(cname(alt.t))} 승산이 약 ${alt.ch}%입니다.` : ' 먼저 징병으로 병력을 모으시길 권합니다.';
      staffCard('출진 여쭘', `장군님, <b>${esc(eun(cname(tgt)))}</b> <b>${esc(src.name)}</b>에서 ${fmt(pl.spare)}명으로 치면 함락 승산이 약 ${pl.ch}%뿐입니다(약 ${pl.mo}달).${esc(altTxt)}`, `장군님, ${eun(cname(tgt))} 승산이 ${pl.ch}퍼센트뿐입니다.${altTxt} ${alt ? `${cname(alt.t)}를 칠까요?` : '그래도 보낼까요?'}`,
        (alt ? [{ t: `대신 ${alt.t.name} 치기 (${alt.ch}%)`, kw: 'ok', f: () => quickAttack(alt.t) }, { t: '그래도 출진', f: go }] : [{ t: '그래도 출진', f: go }, { t: '작전회의로 크게 짜기', kw: 'ok', f: () => _opHeard(`${tgt.name} 공격하자`, [`${tgt.name} 공격하자`]) }]).concat([{ t: '그만두자', kw: 'no' }])); showEventsSoon(); return; }
    go();
  }
  window.quickAttack = quickAttack;
  heardFinal = function (text, alts) {
    try { if (S && !S.over && !$('title').classList.contains('on') && !$('modal').classList.contains('on')) {
      let t = fixHeard(String(text || '')); const op = OPW.test(t), atk = ATKW.test(t);
      if (WHYW.test(t) && WHYA.test(t) && !/(졌|이겼|안\s*돼|안\s*되|못|떨어|줄었|늘었)/.test(t) && S.armies.some(a => a.f === S.player)) { whyArmy(t); return; }
      if (op || atk) {
        const hit = cityHits(nrm(t), S.cities.filter(c => c.owner !== S.player))[0];
        if (hit && !enemyOK(hit.c)) { staffSay(whyNot(hit.c)); focusHex(CITY_HEX[hit.c.id], ''); return; }
        if (op) { if (hit) return _opHeard(`${hit.c.name} 공격하자`, [`${hit.c.name} 공격하자`]); if (!cityHits(nrm(t), S.cities).length) { opPick(); return; } }
        if (atk && hit && !/(계획|작전|회의|어때|어떨까|할까|칠까|승산|몇명|얼마|필요)/.test(t) && !cityHits(nrm(t), S.cities).some(x => x.c.owner === S.player) && !/(병력|군사|부대|장군|기병|수군|배로|배를)/.test(t)) { quickAttack(hit.c); return; }
        if (atk && !hit && !cityHits(nrm(t), S.cities).length) {
          const m = t.match(/^\s*(.+?)\s*(을|를|에|으로|로|쪽)?\s*(공격|공략|점령|쳐|치자|치라|치러|칠까|칠래)/);
          let w = m && m[1].trim();
          if (w && /[a-z]/i.test(w)) w = w.replace(/[a-z]/gi, ch => LAT[ch.toLowerCase()] || '');
          if (w && w.length >= 2 && !/^(거기|여기|저기|그곳|그성|저성|이성|적|적군|저놈|놈들|다|전부|모두|빨리|지금|다시|계속|그냥|어서|어디|누구|먼저|같이|함께)$/.test(nrm(w)) && !MG_STOP.has(nrm(w)) && !(typeof offByName === 'function' && offByName(w))) { opPick(w); return; }
        }
      } } } catch (e) { logErr('opHeard', e); }
    return _opHeard(text, alts);
  };
  window.opPick = opPick;
}
/* ===== 1230c 시험용 군가 앨범 (총재 12/30 11:00 「모든 군가를 게임하면서 들어 보고 안 맞는 거는 지워 가는 방식」)
   노래 파일은 공개 저장소·홈페이지에 올리지 않음: 총재 PC 폴더의 파일을 골라 그 브라우저(IndexedDB)에만 저장.
   목록(meta)과 소리(blob)를 따로 두어, 고른 곡만 그때 불러옴. 「빼기」는 앨범에서만 숨김(되살리기 가능, 원본 파일은 그대로).
   군가가 나오는 동안 자연 소리는 멈춤, 참모가 말하면 군가를 작게. 장면 연결(출정·승리·통일)은 아직 안 함. */
/* 1230zd 총재 「여기 있잖아. 넣으라고」: 총재가 수노로 만든 전략사령부 군가 두 곡을 누구나 듣는 기본곡으로(틀 때만 불러옴).
   수노 무료판 = 비상업용만 → 게임을 유료로 내거나 수익을 붙이기 전에 빼거나 바꿀 것: GG_BUILTIN_ON 을 false로 하고 gunga/*.mp3 를 지우면 끝 */
const GG_BUILTIN_ON = true;
const GG_BUILTIN = GG_BUILTIN_ON ? [{ id: 'b_dawn', name: '전략사령부 군가 — 새벽의 출정 (나팔판)', url: 'gunga/dawn.mp3', mood: '신남', builtin: 1 }, { id: 'b_ichon', name: '전략사령부 군가 — 이천의 함성 (합창판)', url: 'gunga/ichon.mp3', mood: '웅장', builtin: 1 },
  /* 1230zm 총재 「우리 군가 집에 있는 거 다 넣어도 괜찮지 않을까」: 우리가 만든 곡만(노량의 빛 = 총재 수노 곡·비상업, 계백 행진 = 우리가 직접 합성한 연주) */
  { id: 'b_guardian', name: '전략사령부 군가 — 빛의 수호자', url: 'gunga/guardian.mp3', mood: '웅장', builtin: 1 }, { id: 'b_guardian2', name: '전략사령부 군가 — 빛의 수호자 (둘째 판)', url: 'gunga/guardian2.mp3', mood: '웅장', builtin: 1 },
  { id: 'b_noryang', name: '전략사령부 군가 — 노량의 빛 (웅장판)', url: 'gunga/noryang.mp3', mood: '웅장', builtin: 1 }, { id: 'b_gyebaek', name: '황산벌의 푸른 깃발 — 계백 행진 (연주)', url: 'gunga/gyebaek.mp3', mood: '신남', builtin: 1 },
  /* 총재 12/31 「폴더에 있는 건 다 우리가 만든 거」 → 크리스마스 돌격가(총재 수노 곡·비상업)도. 같은 곡 이어 붙인 긴 믹스는 뺌 */
  { id: 'b_santa', name: '크리스마스 돌격가 — 산타 돌격대', url: 'gunga/santa.mp3', mood: '신남', builtin: 1 }, { id: 'b_merry', name: '크리스마스 돌격가 — 다 함께 메리 크리스마스', url: 'gunga/merry.mp3', mood: '신남', builtin: 1 },
  { id: 'b_fast', name: '크리스마스 돌격가 — 빠른 돌격', url: 'gunga/fast.mp3', mood: '신남', builtin: 1 }, { id: 'b_dream', name: '크리스마스 돌격가 — 몽환', url: 'gunga/dream.mp3', mood: '조용', builtin: 1 }, { id: 'b_baekkop', name: '크리스마스 돌격가 — 배꼽 돌격 (댄스 리믹스)', url: 'gunga/baekkop.mp3', mood: '신남', builtin: 1 }] : [];
function ggBState() { try { return JSON.parse(localStorage.getItem('donghae_gg_builtin') || '{}'); } catch (e) { return {}; } }
function ggBSave(m) { const st = ggBState(); st[m.id] = { hidden: !!m.hidden, mood: m.mood }; try { localStorage.setItem('donghae_gg_builtin', JSON.stringify(st)); } catch (e) {} }
function ggBuiltins() { const st = ggBState(); return GG_BUILTIN.map(b => ({ ...b, ...(st[b.id] || {}) })); }
const GUNGA = { playing: false, cur: null, list: ggBuiltins(), au: null, url: null, db: null };
const GG_SKIP = /제\s*160\s*보/; /* 1230c 총재 「출정가(2배의 광기)도 여기는 상관없지」 → 게임 앨범엔 넣음 */
function ggDB() { if (GUNGA.db) return Promise.resolve(GUNGA.db); return new Promise((res, rej) => { const r = indexedDB.open('donghae_gunga', 1); r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('meta', { keyPath: 'id' }); d.createObjectStore('blob'); }; r.onsuccess = () => res(GUNGA.db = r.result); r.onerror = () => rej(r.error); }); }
function ggTx(store, mode, fn) { return ggDB().then(d => new Promise((res, rej) => { const t = d.transaction(store, mode), s = t.objectStore(store); const out = fn(s); t.oncomplete = () => res(out && out.result !== undefined ? out.result : out); t.onerror = () => rej(t.error); })); }
function ggLoad() { return ggTx('meta', 'readonly', s => s.getAll()).catch(() => []).then(a => { GUNGA.list = ggBuiltins().concat((a || []).sort((x, y) => x.name.localeCompare(y.name, 'ko'))); return GUNGA.list; }); }
function ggNice(n) { return String(n).replace(/\.(mp3|m4a|wav|ogg|flac|aac)$/i, '').replace(/[_]+/g, ' ').trim(); }
async function ggAdd(files) { let n = 0, skip = 0; await ggLoad(); const have = new Set(GUNGA.list.map(x => x.name));
  for (const f of files) { if (!/^audio\//.test(f.type) && !/\.(mp3|m4a|wav|ogg|flac|aac)$/i.test(f.name)) continue; if (GG_SKIP.test(f.name)) { skip++; continue; } if (have.has(f.name)) continue;
    const id = 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); await ggTx('blob', 'readwrite', s => s.put(f, id)); const an = await ggAnalyse(f); await ggTx('meta', 'readwrite', s => s.put({ id, name: f.name, hidden: false, size: f.size, mood: an.mood, loud: an.loud, ons: an.ons })); n++; have.add(f.name); }
  await ggLoad(); return { n, skip }; }
/* 분위기는 제목 짐작이 아니라 실제 소리로: 평균 크기(loud)와 북·박자 같은 소리 솟음 횟수(ons, 초당) → 신남·조용·웅장. 총재가 「이건 조용한 곡이야」 하시면 바뀜 */
const GG_MOOD = { 신남: '신나는', 조용: '조용한', 웅장: '웅장한' };
async function ggAnalyse(f) { try { const C = window.OfflineAudioContext || window.webkitOfflineAudioContext; const ac = new C(1, 22050, 22050); const buf = await ac.decodeAudioData(await f.arrayBuffer());
    const d = buf.getChannelData(0), sr = buf.sampleRate, W = Math.round(sr * .046), from = Math.floor(d.length * .1), to = Math.floor(d.length * .9), e = [];
    for (let i = from; i + W < to; i += W) { let s = 0; for (let k = 0; k < W; k += 2) s += d[i + k] * d[i + k]; e.push(Math.sqrt(s / (W / 2))); }
    const mean = e.reduce((a, b) => a + b, 0) / Math.max(1, e.length); let on = 0, last = -9;
    for (let i = 8; i < e.length; i++) { let avg = 0; for (let k = 1; k <= 8; k++) avg += e[i - k]; avg /= 8; if (e[i] > avg * 1.35 && e[i] > mean * .6 && i - last > 3) { on++; last = i; } }
    const sec = e.length * W / sr, ons = on / Math.max(1, sec), loud = mean;
    const mood = loud < .06 || (loud < .1 && ons < 1) ? '조용' : ons >= 1.9 ? '신남' : '웅장';
    return { mood, loud: +loud.toFixed(3), ons: +ons.toFixed(2) }; } catch (e) { return { mood: '웅장', loud: 0, ons: 0 }; } }
function ggPickMood(m) { const vis = ggVisible().filter(x => x.id !== GUNGA.cur); const hit = vis.filter(x => x.mood === m); const pool = hit.length ? hit : vis; return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null; }
async function ggSetMood(m) { const x = GUNGA.list.find(y => y.id === GUNGA.cur); if (!x) return null; x.mood = m; if (x.builtin) ggBSave(x); else await ggTx('meta', 'readwrite', s => s.put(x)); ggUI(); return x; }
function ggVisible() { return GUNGA.list.filter(x => !x.hidden); }
function ggVol() { if (!GUNGA.au) return; const want = STAFF.speaking || Date.now() < (GUNGA.lowUntil || 0) ? .15 : (STAFF.keep || STAFF.listening) ? .5 : .8; GUNGA.au.volume += (want - GUNGA.au.volume) * .35; }
async function ggPlay(id) { const vis = ggVisible(); if (!vis.length) { ggOpen(); toast('앨범이 비어 있습니다. 「📂 내 노래 파일 넣기」를 누르십시오', 5000); return; }
  const m = GUNGA.list.find(x => x.id === id) || vis[0]; const blob = m.url ? null : await ggTx('blob', 'readonly', s => s.get(m.id)); if (!m.url && !blob) { toast('그 곡 파일이 없습니다'); return; }
  ggStop(true); const au = GUNGA.au = new Audio(); if (m.url) au.src = m.url + '?v=1'; else { GUNGA.url = URL.createObjectURL(blob); au.src = GUNGA.url; } au.volume = .6; ggMedia(m);
  try { const d = localStorage.getItem('donghae_out_dev'); if (d && au.setSinkId) au.setSinkId(d).catch(() => {}); } catch (e) {}
  au.onended = () => ggNext(); GUNGA.cur = m.id; GUNGA.playing = true; try { if (window.HDSound) HDSound.stopAll(1.2); AMB.key = ''; } catch (e) {}
  au.play().catch(() => { GUNGA.playing = false; toast('소리를 틀 수 없습니다. 화면을 한 번 누르고 다시 해 보십시오'); }); ggUI(); toast(`🎵 ${ggNice(m.name)}`, 3500); }
function ggMedia(m) { /* 1230zd 잠금 화면(아이패드·핸드폰)에 곡 이름·II[]II 로고, 다음 곡·멈춤 */
  try { if (!('mediaSession' in navigator)) return; navigator.mediaSession.metadata = new MediaMetadata({ title: ggNice(m.name), artist: 'II[]II 전략사령부', album: '동해천하 군가', artwork: [{ src: 'gunga/cover.png', sizes: '512x512', type: 'image/png' }] });
    navigator.mediaSession.setActionHandler('nexttrack', () => ggNext()); navigator.mediaSession.setActionHandler('pause', () => { try { GUNGA.au && GUNGA.au.pause(); navigator.mediaSession.playbackState = 'paused'; } catch (e) {} });
    navigator.mediaSession.setActionHandler('play', () => { try { GUNGA.au && GUNGA.au.play(); navigator.mediaSession.playbackState = 'playing'; } catch (e) {} });
    try { navigator.mediaSession.setActionHandler('stop', () => ggStop()); } catch (e) {} navigator.mediaSession.playbackState = 'playing'; } catch (e) { logErr('ggMedia', e); } }
function ggStop(keepCur) { try { if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'none'; } catch (e) {} if (GUNGA.au) { try { GUNGA.au.onended = null; GUNGA.au.pause(); } catch (e) {} } if (GUNGA.url) URL.revokeObjectURL(GUNGA.url); GUNGA.au = null; GUNGA.url = null; GUNGA.playing = false; if (!keepCur) GUNGA.cur = null; ggUI(); }
function ggNext() { const vis = ggVisible(); if (!vis.length) { ggStop(); return; } const i = vis.findIndex(x => x.id === GUNGA.cur); ggPlay(vis[(i + 1) % vis.length].id); }
async function ggHide(id, hide = true) { id = id || GUNGA.cur; const m = GUNGA.list.find(x => x.id === id); if (!m) return null; m.hidden = hide; if (m.builtin) ggBSave(m); else await ggTx('meta', 'readwrite', s => s.put(m)); if (hide && GUNGA.cur === id) { if (ggVisible().length) ggNext(); else ggStop(); } ggUI(); return m; }
function ggUI() { const P = $('ggPanel'); if (!P || P.style.display === 'none') return; const vis = ggVisible(), hid = GUNGA.list.filter(x => x.hidden);
  const row = (m, h) => `<div class="ggr${m.id === GUNGA.cur ? ' on' : ''}"><button class="act" data-g="${h ? 'back' : 'play'}" data-id="${m.id}">${h ? '↩ 되살리기' : (m.id === GUNGA.cur && GUNGA.playing ? '🔊' : '▶')}</button> <span>${esc(ggNice(m.name))} <small class="sc">${GG_MOOD[m.mood] || ''}</small></span>${h ? '' : ` <button class="act" data-g="hide" data-id="${m.id}">빼기</button>`}</div>`;
  P.innerHTML = `<h2>🎵 군가 앨범 <small>${vis.length}곡</small></h2><p class="sc">${GG_BUILTIN.length ? `우리가 만든 군가 ${GG_BUILTIN.length}곡은 누구에게나 기본으로 들어 있고, 틀 때만 받습니다.` : ''} 직접 넣으신 곡은 이 기기의 이 브라우저에만 저장됩니다. 들어 보시고 안 맞는 곡은 「빼기」(되살릴 수 있음). 말: 「군가 틀어」 「신나는 곡·조용한 곡·웅장한 곡 틀어」 「(곡 이름) 틀어」 「다음 곡」 「이건 조용한 곡이야」 「이 곡 빼」 「군가 꺼」</p>
  <div class="row"><button class="act" data-g="add">📂 내 노래 파일 넣기</button>${SMALL() || IS_IOS || IS_AND ? '' : ' <button class="act" data-g="addDir">📁 폴더째 넣기</button>'} <button class="act main" data-g="all">▶ 이어 듣기</button> <button class="act" data-g="next">⏭ 다음</button> <button class="act" data-g="stop">⏹ 멈춤</button> <button class="act" data-g="x">닫기</button></div>
  <div class="ggl">${vis.map(m => row(m)).join('') || '<p class="sc">아직 곡이 없습니다. 「📂 내 노래 파일 넣기」를 눌러 mp3 같은 노래 파일을 여러 개 한꺼번에 고르십시오(핸드폰도 됩니다). 넣은 노래는 이 기기에만 둡니다.</p>'}</div>
  ${hid.length ? `<details><summary>뺀 곡 ${hid.length}곡</summary>${hid.map(m => row(m, true)).join('')}</details>` : ''}`; }
function ggOpen() { let P = $('ggPanel'); if (!P) { P = document.createElement('div'); P.id = 'ggPanel'; document.body.appendChild(P);
    const st = document.createElement('style'); st.textContent = '#ggPanel{position:fixed;right:12px;top:70px;z-index:60;width:min(440px,94vw);max-height:76vh;overflow:auto;background:rgba(12,18,26,.96);color:#eee;border:1px solid #c9a24a;border-radius:14px;padding:12px 14px;font:14px "Gowun Dodum",sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.5)}#ggPanel h2{margin:0 0 6px;font-size:18px;color:#ffd56a}#ggPanel .row{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}#ggPanel .ggr{display:flex;align-items:center;gap:6px;padding:4px 0;border-bottom:1px solid rgba(255,255,255,.08)}#ggPanel .ggr span{flex:1}#ggPanel .ggr.on span{color:#ffd56a;font-weight:700}#ggPanel details{margin-top:8px}'; document.head.appendChild(st);
    P.addEventListener('click', async e => { const b = e.target.closest('[data-g]'); if (!b) return; const g = b.dataset.g, id = b.dataset.id;
      if (g === 'addDir' || g === 'add') { const inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true; if (g === 'addDir') inp.webkitdirectory = true; inp.accept = 'audio/*,.mp3,.m4a,.wav,.ogg'; inp.onchange = async () => { toast('군가를 넣고 곡마다 소리를 살피는 중입니다…', 60000); const r = await ggAdd([...inp.files]); toast(`군가 ${r.n}곡을 넣었습니다${r.skip ? ` (보고 음성 ${r.skip}개는 뺌)` : ''}`, 5000); ggUI(); }; inp.click(); }
      if (g === 'all') ggPlay(GUNGA.cur && ggVisible().some(x => x.id === GUNGA.cur) ? GUNGA.cur : null);
      if (g === 'play') ggPlay(id); if (g === 'next') ggNext(); if (g === 'stop') ggStop();
      if (g === 'hide') { const m = await ggHide(id); if (m) toast(`「${ggNice(m.name)}」 곡을 앨범에서 뺐습니다. 아래 「뺀 곡」에서 되살릴 수 있습니다`, 4500); }
      if (g === 'back') { await ggHide(id, false); }
      if (g === 'x') P.style.display = 'none'; }); }
  P.style.display = ''; ggLoad().then(ggUI); }
setInterval(() => { if (GUNGA.au) ggVol(); }, 200);
{ const _ggHeard = heardFinal;
  heardFinal = function (text, alts) {
    try { const h = nrm(text);
      if (/(이|요|저|그)(곡|노래|군가)(은|는)?(빼|빼줘|빼라|지워|삭제|안맞|별로|아니)/.test(h) && (GUNGA.playing || GUNGA.cur)) { ggHide().then(m => staffSay(m ? `예, 「${ggNice(m.name)}」 곡을 앨범에서 뺐습니다.` : '뺄 곡이 없습니다.')); return; }
      if (/^(다음곡|다음군가|다음노래|다른곡|다른군가|곡넘겨|넘겨)/.test(h) && GUNGA.playing) { ggNext(); return; }
      { const mc = h.match(/(?:이건|이거|이곡은|이곡|이노래는|이노래|이군가는)?(신나는|조용한|웅장한|잔잔한|차분한|흥겨운|장엄한)(?:곡|노래|군가|거)(?:이야|야|이다|다|이에요|예요|입니다|이지|지|으로해|로해|으로바꿔|로바꿔)$/);
        if (mc && GUNGA.cur) { const m = /신나|흥겨/.test(mc[1]) ? '신남' : /조용|잔잔|차분/.test(mc[1]) ? '조용' : '웅장'; ggSetMood(m).then(x => staffSay(x ? `예, 「${ggNice(x.name)}」 곡은 ${GG_MOOD[m]} 곡으로 적었습니다.` : '지금 나오는 곡이 없습니다.')); return; } }
      { const mr = h.match(/(신나는|신난|흥겨운|빠른|경쾌한|조용한|잔잔한|차분한|느린|편안한|웅장한|장엄한|힘찬)(곡|노래|군가|거|걸|것)/);
        if (mr && /(틀어|들려|재생|줘|해|부탁|켜|듣자|듣고|바꿔|없어|있어|$)/.test(h) && (GUNGA.list.length || /군가|노래|곡/.test(h))) { await0(ggLoad()).then(() => { const m = /신|흥|빠른|경쾌/.test(mr[1]) ? '신남' : /조용|잔잔|차분|느린|편안/.test(mr[1]) ? '조용' : '웅장'; const x = ggPickMood(m); if (!x) { ggOpen(); toast('앨범이 비어 있습니다', 4000); return; } if (x.mood !== m) staffSay(`${GG_MOOD[m]} 곡이 아직 없어 다른 곡을 틉니다.`); ggPlay(x.id); }); return; } }
      if (/(틀어|들려|재생|불러줘|틀자)/.test(h) && GUNGA.list.length) { const x = GUNGA.list.filter(y => !y.hidden).find(y => { const n = nrm(ggNice(y.name)).replace(/\(.*?\)|ii\[\]ii/gi, ''); return n.length >= 2 && (h.includes(n) || (n.length >= 4 && h.includes(n.slice(0, 4)))); }); if (x) { ggPlay(x.id); return; } }

      if (/군가(앨범|틀어|들려|켜|재생|듣자|시작)|군가앨범/.test(h)) { ggOpen(); ggPlay(GUNGA.cur); return; }
      if (/군가(꺼|멈춰|그만|중지|끄|정지)|노래(꺼|멈춰|그만)/.test(h)) { ggStop(); staffSay('군가를 멈췄습니다.'); return; }
    } catch (e) { logErr('gunga', e); }
    return _ggHeard(text, alts);
  };
}
function await0(p) { return Promise.resolve(p); }
{ const _a2 = askAgain2; askAgain2 = function (...a) { if (GUNGA.playing) { GUNGA.lowUntil = Date.now() + 12000; } return _a2.apply(this, a); }; } /* 노래 때문에 못 알아들으면 군가를 12초 줄이고 다시 들음 */
/* 신문고(플레이어 의견함, feedback.js) 잇기 (1230d): 「신문고 울려」만 받음(「고쳐 줘」 같은 게임 명령과 겹치지 않게), 창이 열려 있으면 말이 글로 들어감. 못 알아들으면 HDFB.miss */
{ const _fbH = heardFinal; heardFinal = function (text, alts) {
    try { const H = window.HDFB, open = document.getElementById('hdfbBox')?.style.display === 'block';
      if (H) { H.voiced && H.voiced(text); if ((open || /(신문고|북\s*(을)?\s*(쳐|울려)\s*.*(불편|답답|의견))/.test(String(text || ''))) && H.voice(text)) return; } } catch (e) {}
    return _fbH(text, alts); };
  const _a3 = askAgain2; askAgain2 = function (...a) { try { window.HDFB && HDFB.miss(a[0]); } catch (e) {} return _a3.apply(this, a); };
  let fbMic = 0; window.HD_MIC_PAUSE = on => { try { if (on) { if (STAFF.listening || STAFF.keep) { fbMic = 1; micStop(); } } else if (fbMic) { fbMic = 0; setTimeout(() => micClick(true), 600); } } catch (e) {} };
}
/* ───── 외교 회의 (1230e, 총재 「외교 회의도 추가해라. 잘 만들어봐」) ─────
   참모가 나라마다 사이·호감·힘·속셈을 한 줄씩 보고하고, 지금 가장 이로운 한 수를 까닭·성사 가능성과 함께 먼저 권함. 말로 정함.
   사신은 다음 달 답이 옴(왕 대사는 「상상 대사」). 거절하면 한 번 되받아 흥정. 동맹을 깨거나 동맹국을 치라고는 권하지 않음(선전포고는 회의 안건에 없음). */
const DIP = (() => {
  const NM = f => F(f).n;
  const josa = (s, a, b) => { const ch = String(s).charCodeAt(String(s).length - 1) - 0xAC00; return ch >= 0 && ch < 11172 && ch % 28 ? a : b; };
  const wa_ = s => s + josa(s, '과', '와'), e_ = s => s + josa(s, '에', '에'), i_ = s => s + josa(s, '이', '가');
  const others = () => S.order.filter(f => f !== S.player && F(f)?.alive && met(S.player, f) && fCities(f).length);
  const pend = f => (S.dipQ || []).find(x => x.f === f);
  const threat = f => { const mine = fCities(S.player); let n = 0; for (const a of fArmies(f)) if (mine.some(c => hdist(a.q, CITY_HEX[c.id]) <= 4)) n += a.troops; return n; };
  const near = f => { const mine = fCities(S.player); return Math.min(99, ...fCities(f).map(c => Math.min(...mine.map(m => hdist(CITY_HEX[m.id], CITY_HEX[c.id]))))); };
  const chance = (f, k) => { const r = strength(S.player) / Math.max(1, strength(f)); let p = (k === 'truce' ? .35 : .2) + Math.min(.4, r * .15) + (k === 'ally' ? .1 : 0) + (hogOf(f) - 50) / 250 + inpumB(); return Math.max(.05, Math.min(.92, p)); };
  const pct = p => Math.round(p * 100);
  function intent(f) { const r = rel(S.player, f), th = threat(f);
    if (r === 'war') return th >= 3000 ? `우리 성 가까이 ${fmt(th)}을 보내 노리고 있음` : near(f) <= 6 ? '국경에서 틈을 엿봄' : '멀리서 형세를 봄';
    if (r === 'peace') { const t = S.rel[relKey(S.player, f)]?.t || 0; return `휴전 중${t ? `(남은 ${t}달)` : ''}, 호감 ${hogOf(f) >= 60 ? '좋음' : hogOf(f) >= 40 ? '보통' : '나쁨'}`; }
    if (r === 'ally') return hogOf(f) >= 70 ? '두터운 동맹, 한 집안이 될 만함' : '동맹, 서로 믿는 중';
    if (r === 'blood') return '피로 맺은 혈맹, 영원히 함께 감'; if (r === 'son') return '우리를 어버이로 섬김'; return ''; }
  function moves() {
    const L = [], gold = F(S.player).gold;
    for (const f of others()) { const r = rel(S.player, f); if (pend(f)) continue;
      const caps = S.offs.filter(o => o.st === 'pris' && o.f === f && o.prev === S.player);
      if (caps.length) L.push({ f, k: 'ransom', sc: 60 + caps.length * 5, t: `${NM(f)}에 잡힌 우리 장수 ${caps.length}명 되찾기`, why: `${caps.map(o => o.name).slice(0, 2).join('·')} 장군을 되찾아야 합니다` });
      if (r === 'war') { const p = chance(f, 'truce'), th = threat(f); L.push({ f, k: 'truce', cost: 300, p, sc: (th >= 3000 ? 70 : near(f) <= 6 ? 35 : 15) + p * 30 + (strength(f) > strength(S.player) ? 20 : 0), t: `${wa_(NM(f))} 휴전(금 300)`, why: th >= 3000 ? `${NM(f)} 군사 ${fmt(th)}이 우리 성 가까이 있어 숨 돌릴 틈이 필요합니다` : strength(f) > strength(S.player) ? `${i_(NM(f))} 우리보다 강해 정면으로 맞서기 이릅니다` : '한쪽 싸움을 멈추면 다른 쪽에 힘을 모을 수 있습니다' }); }
      if (r === 'peace' && !bigEarly(f)) { const p = chance(f, 'ally'); L.push({ f, k: 'ally', cost: 600, p, sc: 30 + p * 40 + (hogOf(f) - 50) / 2, t: `${wa_(NM(f))} 동맹(금 600)`, why: `호감 ${hogOf(f)}, 동맹이 되면 서로 치지 않고 천하통일 셈에서도 같은 편입니다` }); }
      if ((r === 'peace' || r === 'war') && hogOf(f) < 60) L.push({ f, k: 'gift', cost: 200, sc: 18 + (60 - hogOf(f)) / 3, t: `${e_(NM(f))} 선물(금 200, 호감 +8)`, why: `호감이 ${hogOf(f)}라 무엇을 청해도 잘 안 됩니다. 먼저 마음을 얻어야 합니다` });
      if (r === 'ally' && hogOf(f) >= 70) L.push({ f, k: 'join', sc: 85, t: `${wa_(NM(f))} 한 집안 되기 청하기`, why: `호감 ${hogOf(f)}, 싸움 없이 한 집안이 될 수 있습니다` });
      if (!SPECIAL(f) && ['son', 'ally'].includes(r)) { const sa = smallAid(f), tg = aidTarget(f); if (!sa.no && tg) L.push({ f, k: 'said', tg, sc: 38, t: `${e_(NM(f))} 작은 원군 청하기(${fmt(sa.n)}, ${tg.name})`, why: `${REL_NAME[r]}라 소수 병력이라도 보내 줄 수 있습니다. 청하면 호감이 5 줄어듭니다` }); }
      if (S.sid === 's660' && (f === 'goguryeo' || f === 'wa') && ['ally', 'blood', 'peace'].includes(r) || (S.sid === 's660' && f === 'goguryeo')) { const tg = aidTarget(f); if (tg) L.push({ f, k: 'aid', tg, sc: 40, t: `${e_(NM(f))} 원군 청하기(${tg.name} 쳐 달라고)`, why: `${tg.name}${josa(tg.name, '은', '는')} 우리 힘만으로 버겁습니다` }); }
    }
    return L.filter(m => !m.cost || gold >= m.cost).sort((a, b) => b.sc - a.sc);
  }
  /* 섬기는 나라·동맹국의 작은 원군 (총재 12/30 11:46 「외국이 백제를 섬기고 있다면 고구려처럼은 아니더라도 소수 병력이라도」):
     아들 나라 10%·혈맹 12%·호감 60+ 동맹 6% (많아야 6천), 제 성이 위태로우면 못 보냄, 청할 때마다 호감 -5, 한 나라 4달에 한 번. 일이 끝나면(목표 함락·6달) 제 나라로 돌아감 */
  const SPECIAL = f => S.sid === 's660' && (f === 'goguryeo' || f === 'wa');
  function smallAid(f) { const r = rel(S.player, f), sh = r === 'son' ? .10 : r === 'ally' && hogOf(f) >= 60 ? .06 : 0;
    if (!sh) return { no: r === 'ally' ? `호감이 ${hogOf(f)}라 아직 군사까지 보내 줄 사이는 아닙니다(60이면 됨)` : `${REL_NAME[r]} 사이라 원군을 청할 수 없습니다` };
    const cd = (S.aidCd || {})[f]; if (cd && S.turn < cd) return { no: `지난번 원군을 보낸 지 얼마 안 되어 ${cd - S.turn}달 뒤에 청할 수 있습니다` };
    const danger = S.armies.some(a => atWar(a.f, f) && fCities(f).some(c => hdist(a.q, CITY_HEX[c.id]) <= 3 && a.troops > c.troops)); if (danger) return { no: '제 나라 성이 적에게 위태로워 군사를 뺄 수 없다고 합니다' };
    const n = Math.min(6000, Math.round(strength(f) * sh / 100) * 100); if (n < 500) return { no: '보낼 만한 군사가 없다고 합니다' };
    return { n }; }
  function sendSmallAid(f, tg) { const a0 = smallAid(f); if (a0.no) return `${NM(f)}: ${a0.no}.`;
    const src = fCities(f).filter(c => c.troops > 1500).map(c => ({ c, p: findPath(CITY_HEX[c.id], CITY_HEX[tg.id]) })).filter(x => x.p).sort((x, y) => x.p.length - y.p.length)[0]; if (!src) return `${NM(f)}에서 ${tg.name}까지 갈 길이 없습니다.`;
    const n = Math.min(a0.n, src.c.troops - 1000); const o = S.offs.filter(o => o.f === f && o.st === 'serve' && o.army == null && o.city === src.c.id && F(f).ruler !== o.id).sort((x, y) => y.lead - x.lead)[0];
    const a = makeArmy(f, src.c, o ? [o] : [], n); a.dest = CITY_HEX[tg.id]; a.path = src.p.slice(); a.label = `${NM(f)} 원군`; a.aidFor = S.player; a.aidT = S.turn; a.aidTg = tg.id;
    (S.aidCd ||= {})[f] = S.turn + 4; addHog(f, -5); if (!atWar(f, tg.owner)) setRel(f, tg.owner, 'war');
    autosave(); refresh(); return `${i_(NM(f))} 원군 ${fmt(n)}을 ${tg.name}${josa(tg.name, '으로', '로')} 보냈습니다${o ? `(${o.name} 장군)` : ''}. 일이 끝나면 제 나라로 돌아갑니다. 자주 청하면 호감이 줄어듭니다.`; }
  function aidHome() { for (const a of S.armies) if (a.aidFor === S.player) { const c = cityById(a.aidTg); if (S.turn - a.aidT >= 6 || !c || c.owner === S.player || !atWar(a.f, c.owner)) { const h = nearestCity(a.f, a.q); if (h && a.dest !== CITY_HEX[h.id]) { a.dest = CITY_HEX[h.id]; a.path = findPath(a.q, a.dest) || []; a.aidFor = null; news(`🤝 ${a.label}이 일을 마치고 제 나라로 돌아갑니다.`); } } } }
  function aidTarget(f) { return S.cities.filter(c => c.owner && c.owner !== S.player && c.owner !== f && atWar(S.player, c.owner) && (f !== 'wa' || c.port)).sort((x, y) => hdist(CITY_HEX[x.id], CITY_HEX[capital(S.player).id]) - hdist(CITY_HEX[y.id], CITY_HEX[capital(S.player).id]))[0] || null; }
  function act(m, quiet) {
    const me = F(S.player), f = m.f, nm = NM(f);
    if (m.cost && me.gold < m.cost) return `금이 모자랍니다(금 ${fmt(me.gold)}).`;
    if (m.k === 'ransom') { const o = S.offs.filter(o => o.st === 'pris' && o.f === f && o.prev === S.player).sort((a, b) => offVal(b) - offVal(a))[0]; if (o) { ransomAsk(o); showEventsSoon(); } return `${nm}과 포로 흥정을 엽니다.`; }
    if (m.k === 'join') { const r = allyJoin(); return r; }
    if (m.k === 'said' || (m.k === 'aid' && !SPECIAL(f))) return sendSmallAid(f, m.tg);
    if (m.k === 'aid') { if (f === 'wa') waAsk(m.tg); else goguryeoAsk(m.tg); showEventsSoon(); refresh(); return `${e_(nm)} ${m.tg.name}${josa(m.tg.name, '을', '를')} 쳐 달라고 청했습니다.`; }
    if (m.k === 'gift') { me.gold -= m.cost; addHog(f, 8); autosave(); refresh(); return `${e_(nm)} 금 200 선물을 보냈습니다. 호감이 ${hogOf(f)}${josa(String(hogOf(f)), '이', '가')} 되었습니다.`; }
    if (m.k === 'truce' || m.k === 'ally') {
      if (m.k === 'ally' && bigEarly(f)) return `${nm}${josa(nm, '은', '는')} 큰 나라라 천하의 대세(80%)가 정해지기 전에는 동맹을 맺지 않습니다. 휴전은 됩니다.`;
      me.gold -= m.cost; (S.dipQ ||= []).push({ f, k: m.k, t: S.turn, paid: m.cost }); autosave(); refresh();
      return `${e_(nm)} ${m.k === 'truce' ? '휴전' : '동맹'} 사신을 보냈습니다. 다음 달 답이 옵니다. 성사 가능성 약 ${pct(chance(f, m.k))}%.`;
    }
    return '';
  }
  function council() {
    const fs = others(); if (!fs.length) { staffSay('장군님, 아직 만난 나라가 없습니다.'); return; }
    const rows = fs.map(f => { const fa = F(f), r = rel(S.player, f); return `<li><b style="color:${fa.c}">■ ${esc(fa.n)}</b> — ${REL_NAME[r]} · ${r === 'blood' ? '영원히 함께' : `호감 ${hogOf(f)}`} · 힘 ${fmt(strength(f))} (우리 ${fmt(strength(S.player))}) · ${esc(intent(f))}${pend(f) ? ' · <i>사신 답 기다림</i>' : ''}${!SPECIAL(f) && ['ally', 'son'].includes(r) ? (hogOf(f) >= 75 ? ' · <b>스스로 원군을 보낼 사이</b>' : ` · 호감 75면 스스로 원군(${75 - hogOf(f)} 남음)`) : ''}</li>`; }).join('');
    const ms = moves(), best = ms[0];
    const sayRows = fs.slice(0, 4).map(f => `${NM(f)}, ${REL_NAME[rel(S.player, f)]}, ${rel(S.player, f) === 'blood' ? '영원히 함께하는 사이' : `호감 ${hogOf(f)}`}, ${intent(f)}`).join('. ') + (() => { const s = fs.filter(f => !SPECIAL(f) && ['ally', 'son'].includes(rel(S.player, f)) && hogOf(f) >= 60 && hogOf(f) < 75).sort((a, b) => hogOf(b) - hogOf(a))[0]; return s ? `. ${i_(NM(s))} 호감 ${75 - hogOf(s)}만 더 쌓으면 스스로 원군을 보냅니다` : ''; })();
    if (!best) { staffCard('외교 회의', `<ul>${rows}</ul><p>지금은 따로 권할 외교 수가 없습니다.</p>`, `장군님, 외교 회의입니다. ${sayRows}. 지금은 따로 권할 수가 없습니다.`, [{ t: '알겠다', kw: 'ok' }]); showEventsSoon(); return; }
    const pTxt = m => m.p ? ` · 성사 약 ${pct(m.p)}%` : '';
    const ch = [{ t: `그렇게 해: ${best.t}`, kw: 'ok', f: () => staffSay(act(best), { full: true }) }];
    for (const m of ms.slice(1, 3)) ch.push({ t: m.t, f: () => staffSay(act(m), { full: true }) });
    ch.push({ t: '이번엔 그만', kw: 'no' });
    staffCard('외교 회의', `<ul>${rows}</ul><p>참모가 권하는 한 수: <b>${esc(best.t)}</b>${pTxt(best)}<br><small>${esc(best.why)}</small></p><p class="sc">말로: 「그렇게 해」, 「신라와 휴전해」, 「고구려에 원군 청해」, 「당에 선물 보내」</p>`,
      `외교 회의입니다. 권하는 한 수는 ${best.t.replace(/\(.*?\)/g, '')}입니다. ${best.why}.${best.p ? ` 성사 가능성 약 ${pct(best.p)}%.` : ''} 그렇게 할까요? ${sayRows}.`, ch);
    showEventsSoon();
  }
  function month() { // 사신 답: 다음 달. 거절이면 한 번 되받아 흥정
    try { aidHome(); } catch (e) {}
    try { // 외교를 잘한 성과: 호감 75+ 동맹국·아들 나라·혈맹(고구려·왜 제외)이 스스로 작은 원군을 보냄 (석 달에 한 번꼴)
      for (const f of others()) { if (SPECIAL(f) || !['ally', 'son'].includes(rel(S.player, f)) || hogOf(f) < 75 || Math.random() > .34) continue;
        const sa = smallAid(f), tg = aidTarget(f); if (sa.no || !tg || hdist(CITY_HEX[tg.id], CITY_HEX[capital(S.player).id]) > 30) continue;
        const r = sendSmallAid(f, tg); addHog(f, 5); const first = !(S.aidFirst ||= {})[f]; S.aidFirst[f] = 1;
        evq(first ? '🤝 처음 온 원군!' : '🤝 원군이 왔습니다', `${kingFace(f, '그대 나라와 우리는 이미 한 식구요. 작은 힘이나마 보태겠소.')}<p>${esc(r)}</p><p class="sc">외교를 잘해 얻은 성과입니다(호감 ${hogOf(f)}). 선물·약속 지키기·포로 돌려보내기로 호감이 오릅니다.</p>`);
        EV[EV.length - 1].say = `장군님, ${first ? '기쁜 소식입니다! ' : ''}${i_(NM(f))} 스스로 원군을 보냈습니다. ${r}`; break; }
    } catch (e) { logErr('aidVol', e); }
    const Q = S.dipQ || []; if (!Q.length) return; S.dipQ = [];
    for (const x of Q) { const f = x.f; if (!F(f)?.alive) continue; const nm = NM(f), word = x.k === 'truce' ? '휴전' : '동맹';
      const ok = Math.random() < chance(f, x.k) + (x.bump || 0);
      if (ok) { setRel(S.player, f, x.k === 'truce' ? 'peace' : 'ally', x.k === 'truce' ? 12 : 0); addHog(f, 5); evq('외교 회의 — 사신의 답', `${kingFace(f, kingOf(f)?.ok)}<p>${iga(esc(nm))} ${word}을 받아들였습니다.</p>`); EV[EV.length - 1].say = `장군님, ${i_(nm)} ${word}을 받아들였습니다.`; continue; }
      if (x.haggled) { evq('외교 회의 — 사신의 답', `${kingFace(f, kingOf(f)?.no)}<p>${iga(esc(nm))} 끝내 거절했습니다. (금은 돌아오지 않습니다)</p>`); EV[EV.length - 1].say = `장군님, ${i_(nm)} 끝내 거절했습니다.`; continue; }
      const more = x.k === 'truce' ? 200 : 400;
      staffCard('외교 회의 — 흥정', `${kingFace(f, kingOf(f)?.no)}<p>${iga(esc(nm))} 한 번 되받았습니다. 「금 ${more}을 더 내면 ${word}을 받겠다」고 합니다.</p>`,
        `장군님, ${i_(nm)} 금 ${more}을 더 내면 ${word}을 받겠다고 합니다. 내줄까요, 깎아 볼까요?`,
        [{ t: `금 ${more} 더 내 (반드시 성사)`, kw: 'ok', f: () => { const me = F(S.player); if (me.gold < more) return staffSay('금이 모자랍니다.'); me.gold -= more; setRel(S.player, f, x.k === 'truce' ? 'peace' : 'ally', x.k === 'truce' ? 12 : 0); addHog(f, 3); refresh(); autosave(); staffSay(`${wa_(nm)} ${word}을 맺었습니다.`); } },
         { t: `반만(금 ${more / 2}) 내고 깎아 봐`, f: () => { const me = F(S.player); if (me.gold < more / 2) return staffSay('금이 모자랍니다.'); me.gold -= more / 2; (S.dipQ ||= []).push({ f, k: x.k, t: S.turn, haggled: 1, bump: .25 }); autosave(); staffSay(`${e_(nm)} 금 ${more / 2}만 더 보냈습니다. 다음 달 답이 옵니다.`); } },
         { t: '그만두자', kw: 'no' }]);
    }
  }
  function findF(t) { const n = nrm(t); let best = null; for (const f of others()) { const ks = [F(f).n, F(f).n + '나라', kingOf(f)?.who?.split(/[\s(]/)[0]].filter(Boolean).map(nrm); for (const k of ks) if (k.length >= 1 && n.includes(k) && (!best || k.length > best.l)) best = { f, l: k.length }; } return best?.f || null; }
  function heard(t) { // 말로 바로: 「신라와 휴전해」「고구려에 원군 청해」「당에 선물 보내」「왜에 동맹 맺자」「신라 포로 되찾아」
    if (/외교\s*회의/.test(t) || /^(외교|외교\s*관계)\s*(어때|어떻게\s*돼|보고)/.test(t)) { council(); return true; }
    const k = /휴전/.test(t) ? 'truce' : /동맹/.test(t) && !/(깨|파기|끊)/.test(t) ? 'ally' : /원군|도와\s*달라|구원\s*요청/.test(t) ? 'aid' : /선물/.test(t) ? 'gift' : /(포로|장수).*(되찾|데려|풀어)/.test(t) ? 'ransom' : /한\s*집안/.test(t) ? 'join' : null;
    if (!k || /(어때|할까|될까|가능|얼마)/.test(t) && k !== 'aid') { if (k) { const f = findF(t); if (f && (k === 'truce' || k === 'ally')) { staffSay(`${wa_(NM(f))} ${k === 'truce' ? '휴전' : '동맹'}은 성사 가능성 약 ${pct(chance(f, k))}%입니다. 호감 ${hogOf(f)}. 「${wa_(NM(f))} ${k === 'truce' ? '휴전' : '동맹'}해」라고 하시면 사신을 보냅니다.`); return true; } } return false; }
    const f = findF(t); if (!f) return false; const r = rel(S.player, f);
    if (k === 'truce' && r !== 'war') { staffSay(`${NM(f)}${josa(NM(f), '과', '와')}는 이미 ${REL_NAME[r]} 사이입니다.`); return true; }
    if (k === 'ally' && r === 'war') { staffSay(`${NM(f)}${josa(NM(f), '과', '와')}는 지금 싸우는 중이라 먼저 휴전부터 해야 합니다. 「${wa_(NM(f))} 휴전해」라고 하십시오.`); return true; }
    if (k === 'ally' && r !== 'peace') { staffSay(`${NM(f)}${josa(NM(f), '과', '와')}는 이미 ${REL_NAME[r]}입니다.`); return true; }
    const m = k === 'aid' ? (() => { const c = cityHits(nrm(t), S.cities.filter(c => c.owner && c.owner !== S.player && c.owner !== f && atWar(S.player, c.owner)))[0]?.c || aidTarget(f); return c ? { f, k, tg: c } : null; })() : { f, k, cost: k === 'truce' ? 300 : k === 'ally' ? 600 : k === 'gift' ? 200 : 0 };
    if (!m) { staffSay('쳐 달라고 할 적 성이 없습니다.'); return true; }
    if (k === 'aid' && !SPECIAL(f)) { const sa = smallAid(f); if (sa.no) { staffSay(`${NM(f)}: ${sa.no}.`); return true; } }
    undoMark(`외교 ${NM(f)}`); staffSay(act(m), { full: true }); return true;
  }
  return { council, month, heard, moves, chance };
})();
{ const _dH = heardFinal; heardFinal = function (text, alts) {
    try { if (S && !$('title').classList.contains('on')) { const t = fixHeard(String(text || '')); const open = $('modal').classList.contains('on');
      if (!open && /백가제해\s*회의/.test(t)) { cultureCouncil(); return; }
      if (/(장군|장수)\s*그림\s*(옛|예전|원래)|옛\s*(장군|장수)\s*그림/.test(t)) { try { localStorage.setItem('donghae_gen', '0'); } catch (e) {} staffSay('다음에 열 때부터 옛 장군 그림으로 돌아갑니다. 「새 장군 그림」 하시면 다시 바뀝니다.'); return; }
      if (/새\s*(장군|장수)\s*그림/.test(t)) { try { localStorage.setItem('donghae_gen', '1'); } catch (e) {} staffSay('다음에 열 때부터 나라별 새 장군 그림이 나옵니다.'); return; }
      if (/(농담|감초|개그)\s*(꺼|끄|그만|빼)/.test(t)) { try { localStorage.setItem('donghae_gag', '0'); } catch (e) {} staffSay('농담을 끕니다. 감초들은 조용히 숨어 있겠습니다.'); return; }
      if (/(농담|감초|개그)\s*(켜|틀|다시)/.test(t)) { try { localStorage.setItem('donghae_gag', '1'); } catch (e) {} staffSay('농담을 켭니다. 감초들이 곳곳에 숨어 있습니다.'); return; }
      if (/(방금|아까|그)\s*(거|것|농담|개그)?\s*.{0,4}점/.test(t) && gagScore(t)) return;
      if (/라디오\s*(장면\s*)?(꺼|끄|그만|빼)/.test(t)) { try { localStorage.setItem('donghae_radio', '0'); } catch (e) {} staffSay('라디오 장면을 끕니다. 싸움은 짧은 보고만 드리겠습니다.'); return; }
      if (/라디오\s*(장면\s*)?(켜|틀|들려|다시)/.test(t)) { try { localStorage.setItem('donghae_radio', '1'); } catch (e) {} staffSay('라디오 장면을 켭니다. 싸움마다 해설과 장군들 목소리가 나옵니다.'); return; }
      if (!open && /(플레이\s*)?추천\s*(들려|다시|읽어|말해)|게임\s*플레이\s*추천/.test(t)) { playRec(); showEventsSoon(); return; }
      if ((!open || /외교\s*회의/.test(t)) && DIP.heard(t)) return;
      if (!open && V.pick) { /* 1230f: 지도에서 고르기 대신 성 이름을 말로 */
        if (/^(취소|그만|됐어|아니)/.test(t.trim())) { V.pick = null; staffSay('고르기를 그만두었습니다.'); return; }
        const hc = cityHits(nrm(t), S.cities)[0]; if (hc) { const pk = V.pick; V.pick = null; try { pk.cb(CITY_HEX[hc.c.id], hc.c); } catch (e) { logErr('pickV', e); } showEventsSoon(); req(); return; } }
      if (!open && /수색/.test(t) && !(V.sel && V.sel.army != null)) { /* 「1번 부대 수색대로」「계백 부대 자동 탐색」 */
        const L = fArmies(S.player); let a = null; const n = nrm(t);
        for (const x of L) for (const id of x.offs) { const o = offById(id); if (o && n.includes(nrm(o.name))) a = a || x; }
        if (!a) for (let i = 0; i < NUMW.length && i < L.length; i++) if (NUMW[i].test(t)) { a = L[i]; break; }
        if (!a && L.length === 1) a = L[0];
        if (a) { V.sel = { army: a.id, hex: a.q }; V.lastArmy = a.id; } }
      if (!open) { const c = cmdVoice(t, true); if (c && /무역 참모|내정 한꺼번에|부대 모두 성으로/.test(c.n) && cmdCore(c.n).length >= nrm(t).length * .6) { cmdRun(c); return; } } } } catch (e) { logErr('dipHeard', e); }
    return _dH(text, alts); }; }
/* ── 성현 만남·오디오북·인품 (1230m, 총재 12/30 12:33 「가다가 공자를 만나면 오디오북에 공자를 들을 수 있는 옵션」, 12:35 「독서를 많이 할수록 인품이 올라가는 걸로」)
   만남은 상상 장면(시간을 넘은 만남). 원문은 확인된 구절만. 듣지 않아도 게임을 깨는 데 지장 없음.
   인품 = 총사령관 능력치 S.inpum {pts, virt:{덕:n}, bk:{id:{met,sec,st}}}. 책마다 5분·15분·30분 들으면 한 번씩(같은 책 되풀이는 다시 안 오름).
   효과: 외교 성사·장수 등용·포로 귀순 확률 + 성 민심 목표 (inpumB 최대 +12%p). 공격력은 안 올림. 혈맹에는 영향 없음. */
const SAGES = { // 유튜브 = 우리 오디오북 한국어판(audiobook-library/src/books.py). 만남 문구가 있는 책만 길에서 만남
  analects: { who: '공자', book: '논어', yt: 'URBdGFYZSXw', virt: '어짊(仁)', land: 'c', q: '學而時習之 不亦說乎 — 배우고 때때로 익히면 또한 기쁘지 아니한가.', src: '『논어』 학이편 첫 구절',
    hi: '먼 길 오셨소. 싸움터에서도 배움을 잊지 않는 장수라면, 내 이야기를 들을 만하오.' },
  sunzi: { who: '손자', book: '손자병법', yt: '6v2z-EkPadA', virt: '지혜(智)' },
  mencius: { who: '맹자', book: '맹자', yt: '5MprrVfT8sI', virt: '의로움(義)' },
  daodejing: { who: '노자', book: '도덕경', yt: 'ixYaBIH7AH4', virt: '겸손(謙)' },
  nanjung: { who: '이순신', book: '난중일기', yt: 'X8vL6zLUE70', virt: '충의(忠義)' },
  jingbi: { who: '류성룡', book: '징비록', yt: 'nGS3Vb5Dte8', virt: '성찰(省)' },
};
const INP_ST = [300, 900, 1800];
const jo = (w, a, b) => { const k = String(w).replace(/\(.*?\)/g, '').trim(); return k + (bat(k) ? a : b); }; const vk = v => String(v).replace(/\(.*?\)/g, ''); // 5분·15분·30분
function inpum() { return (S.inpum ||= { pts: 0, virt: {}, bk: {} }); }
function inpumB() { return Math.min(.12, ((S && S.inpum && S.inpum.pts) || 0) * .012); }
function sageMonth() {
  if (window.HD_PART2 || !S || S.over) return; const I = inpum();
  for (const [id, s] of Object.entries(SAGES)) { if (!s.q || I.bk[id]?.met) continue;
    const near = fArmies(S.player).some(a => CITIES.some(ct => ct[5] === s.land && hdist(CITY_HEX[ct[0]], a.q) <= 2));
    if (near && Math.random() < .05) { sageMeet(id); return; } }
}
function sageMeet(id) {
  const s = SAGES[id], I = inpum(); (I.bk[id] ||= { sec: 0, st: 0 }).met = S.turn;
  staffCard(`🕰 시간을 넘은 만남 — ${s.who} (상상 장면)`, `<p class="sc">${jo(s.who, '은', '는')} 이 시대보다 훨씬 앞선 분입니다. 게임 속 상상 장면입니다.</p><div class="quote">${esc(s.q)}</div><p class="sc">${esc(s.src)}</p><p>${esc(s.who)}: 「${esc(s.hi)}」 <small>(대사는 상상)</small></p><p>『${esc(s.book)}』 오디오북을 들으시겠습니까? 들을수록 총사령관의 <b>인품</b>(${esc(s.virt)})이 오릅니다. <small>5분·15분·30분마다 한 번씩, 같은 책은 한 번만</small></p>`,
    `시간을 넘은 만남입니다. 길에서 ${jo(s.who, '을', '를')} 만났습니다. ${s.q.split(' — ')[1] || ''} ${s.book} 오디오북을 들으시겠습니까? 들려줘, 또는 나중에, 하고 말씀하십시오.`,
    [{ t: '들려줘', kw: 'ok', f: () => setTimeout(() => bookOpen(id), 300) }, { t: '나중에 (서재에 꽂아 둠)', kw: 'no', f: () => staffSay(`${jo(s.book, '을', '를')} 서재에 꽂아 두었습니다. 「${s.book} 들려줘」 하시면 언제든 듣습니다.`) }]);
  showEventsSoon();
}
function bookOpen(id) {
  const s = SAGES[id]; if (!s) return; bookClose(true); const I = inpum(); I.bk[id] ||= { sec: 0, st: 0 };
  const box = document.createElement('div'); box.id = 'bookBox';
  box.style.cssText = 'position:fixed;right:14px;bottom:70px;z-index:80;width:min(420px,92vw);background:#111a;backdrop-filter:blur(4px);border:1px solid #c9a44a;border-radius:12px;padding:8px;color:#f3e6c4;font-size:14px';
  box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><b>📖 ${esc(s.book)} — ${esc(s.who)}</b><button class="act" id="bookX">그만</button></div><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(s.yt)}?autoplay=1&rel=0" style="width:100%;aspect-ratio:16/9;border:0;border-radius:8px" allow="autoplay; encrypted-media" allowfullscreen></iframe><div class="sc" id="bookT" style="margin-top:4px">듣는 동안 게임은 멈춥니다. 「그만」 하시면 돌아갑니다.</div>`;
  document.body.appendChild(box); $('bookX').onclick = () => bookClose();
  try { speechSynthesis.cancel(); } catch (e) {} V.bookOn = { id, t0: Date.now(), last: Date.now() };
  V.bookT = setInterval(() => { if (!V.bookOn || document.hidden) { if (V.bookOn) V.bookOn.last = Date.now(); return; } const now = Date.now(), b = I.bk[id]; b.sec += Math.min(15, (now - V.bookOn.last) / 1000); V.bookOn.last = now;
    while (b.st < INP_ST.length && b.sec >= INP_ST[b.st]) { b.st++; I.pts++; I.virt[s.virt] = (I.virt[s.virt] || 0) + 1; V.bookUp = (V.bookUp || 0) + 1; toast(`📖 인품이 올랐습니다 — ${s.virt} +1`); }
    const el = $('bookT'); if (el) el.textContent = `들은 시간 ${Math.floor(b.sec / 60)}분 · 인품 ${I.pts}${b.st < INP_ST.length ? ` · 다음 오름까지 ${Math.ceil((INP_ST[b.st] - b.sec) / 60)}분` : ' · 이 책으로 오를 몫은 다 채움'}`; }, 5000);
}
function bookClose(quiet) {
  const box = $('bookBox'); if (box) box.remove(); clearInterval(V.bookT); const was = V.bookOn; V.bookOn = null; if (!was || quiet) return;
  const s = SAGES[was.id], b = inpum().bk[was.id], up = V.bookUp || 0; V.bookUp = 0;
  staffSay(`${jo(s.book, '을', '를')} ${Math.max(1, Math.round((Date.now() - was.t0) / 60000))}분 들으셨습니다.${up ? ` 인품이 ${up}만큼 올라 ${jo(vk(s.virt), '이', '가')} 깊어졌습니다.` : ''} 싸움터로 돌아갑니다.`);
}
function inpumSay() { const I = inpum(), vs = Object.entries(I.virt).map(([k, n]) => `${k} ${n}`).join(', ');
  const shelf = Object.entries(I.bk).filter(([, b]) => b.met != null || b.sec > 0).map(([id]) => SAGES[id].book);
  staffSay(`총사령관님의 인품은 ${I.pts}입니다.${vs ? ` ${vs}.` : ''} ${shelf.length ? `서재에는 ${jo(shelf.join(', '), '이', '가')} 있습니다. 「책 이름 들려줘」 하시면 듣습니다.` : '아직 서재가 비어 있습니다. 길에서 성현을 만나면 책이 꽂힙니다.'} 인품은 외교, 장수 등용, 포로 귀순, 백성 마음에 도움이 됩니다.`, { full: true }); }
{ const _sH = heardFinal; heardFinal = function (text, alts) {
    const t = String(text || '');
    if (V.bookOn && !$('modal').classList.contains('on')) { if (/그만|닫아|멈춰|끝|돌아가|꺼/.test(t)) bookClose(); return; }
    if ($('modal').classList.contains('on') && /수수께끼 시험/.test($('mbox').querySelector('h2')?.textContent || '') && !/농담\s*꺼/.test(t)) { const M = window.HD_CONTE?.conte3?.ask?.match || {}; const br = (M.A || []).some(w => t.includes(w)) ? 0 : (M.C || []).some(w => t.includes(w)) ? 2 : 1; const bs = [...$('mbox').querySelectorAll('[data-m]')]; if (bs[br]) { bs[br].click(); return; } }
    if ($('modal').classList.contains('on') && /조심스레 여쭙니다/.test($('mbox').querySelector('h2')?.textContent || '') && /젖|울었|눈물/.test(t)) { const b = $('mbox').querySelector(/안\s*젖|아니|안\s*울/.test(t) ? '[data-kw="no"]' : '[data-kw="ok"]'); if (b) { b.click(); return; } } // 듣는 동안은 「그만」만 받음 (오디오북 소리를 명령으로 듣지 않게)
    if (S && !$('title').classList.contains('on') && !$('modal').classList.contains('on')) {
      if (/인품|서재/.test(t) && !/들려|틀어/.test(t)) { inpumSay(); return; }
      const bk = Object.entries(SAGES).find(([id, s]) => t.includes(s.book) && /들려|틀어|읽어|듣/.test(t));
      if (bk) { const b = inpum().bk[bk[0]]; if (b && (b.met != null || b.sec > 0)) bookOpen(bk[0]); else staffSay(`${jo(bk[1].book, '은', '는')} 아직 서재에 없습니다. 길에서 ${jo(bk[1].who, '을', '를')} 만나면 꽂힙니다.`); return; }
    }
    return _sH(text, alts); }; }
window.GUNGA = GUNGA; window.ggOpen = ggOpen; window.ggAdd = ggAdd; window.ggPlay = ggPlay; window.ggHide = ggHide; window.ggNext = ggNext; window.ggStop = ggStop;
{ const _zh = heardFinal; heardFinal = function (text, alts) { try { if (S && !$('title').classList.contains('on') && window.__zoomVoice && window.__zoomVoice((t => typeof fixHeard === 'function' ? fixHeard(t) : t)(String(text || '').replace(/[\s.,!?·…「」'"()~-]/g, '')))) return; } catch (e) { logErr('zoom', e); } return _zh(text, alts); }; }
{ const _omH = heardFinal; heardFinal = function (text, alts) { /* 1230zg 장수 명단을 띄운 뒤 「계백 강릉으로」「두 명 하비로」 → 그 성에서 이동(확인 한 번) */
  try { const mv = STAFF.offMv, h = String(text || '').replace(/\s+/g, '');
    if (S && mv && Date.now() - mv.t < 180000 && !/^(취소|그만|됐어|아니)/.test(h)) { const src = cityById(mv.src);
      const hasDst = /(으로|로)(이동|보내|옮겨|가|가라|가게|가자)?(해|줘|라|자)?$/.test(h) || /(으로|로)/.test(h);
      const hasWho = /(\d+|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)(명|사람)/.test(h) || S.offs.some(o => o.f === S.player && o.city === mv.src && o.name.length >= 2 && h.includes(o.name));
      if (src && (hasDst || hasWho)) { if ($('modal').classList.contains('on') && /장수 이동 — /.test($('mbox').querySelector('h2')?.textContent || '') && typeof modalRes === 'function') modalRes('aside');
        mv.t = Date.now(); const r = offMoveVoice(`${cname(src)}에서 ${String(text).replace(/(이동|보내|옮겨)(해|줘|라|자)?\s*$/, '')} 장수 이동`); if (r) staffSay(r, { full: true }); return; } }
    if (mv && /^(취소|그만)/.test(h)) STAFF.offMv = null; } catch (x) { logErr('offMvH', x); }
  return _omH(text, alts); }; }
{ const _asH = heardFinal; heardFinal = function (text, alts) { /* 1230zg 총재 「문화회의·K 콘텐츠 회의 30분 동안 반응 안 해」: 창이 떠 있으면 회의 말이 그 창 단추 고르기로 빨려 들어갔음 → 지금 창은 잠시 뒤로 미루고 회의를 먼저 연 뒤, 끝나면 미룬 창을 다시 보여 줌 */
  try { const h = String(text || '').replace(/\s+/g, ''); const e = V.curEv;
    if (S && $('modal').classList.contains('on') && e && !$('title').classList.contains('on') && h.length <= 20 && /(문화|케이|K|k|콘텐츠|컨텐츠|백가제해|외교|외계어|작전|내정|군사|인사)(시설)?회의|보고서올려|장수이동/.test(h) && !/(회의를?(마치|끝|닫)|그만)/.test(h)
      && ($('mbox').querySelector('h2')?.textContent || '').includes(e.title) && !/회의/.test(e.title || '') && typeof modalRes === 'function') {
      const rest = EV.splice(0); e.voPlayed = 1; e.liveDone = 1; e.kingsSaid = 1; modalRes('aside');
      setTimeout(() => { try { _asH(text, alts); } catch (x) { logErr('aside', x); } EV.push(e, ...rest); toast('앞의 보고는 회의 뒤에 다시 보여 드립니다', 3000); showEventsSoon(); }, 60); return; } } catch (x) { logErr('asideH', x); }
  return _asH(text, alts); }; }
{ const _bxH = heardFinal; heardFinal = function (text, alts) { try { const m = $('modal'); if (S && m.classList.contains('on')) { const k = s => String(s || '').replace(/[^가-힣a-zA-Z0-9]/g, ''); const h = k(text); if (h.length >= 3) { const eb = [...$('mbox').querySelectorAll('[data-m]')].find(b => b.offsetParent && k(b.textContent) === h); if (eb) { eb.click(); return; } } } } catch (e) { console.warn('btnExact', e); } return _bxH(text, alts); }; } /* 1230y 시험병 고장 4: 단추 글자를 그대로 말하면 그 단추 */
{ const _lnH = heardFinal; /* 1230zg 총재 「플레이어 목소리 패턴도 익숙해질수록 적중률을 올려라」: 못 알아들은 말 뒤 20초 안에 알아들은 말이 오면 짝으로 기억(이 기기만) */
  const LK = 'donghae_learn', AK = 'donghae_acc', ld = () => { try { return JSON.parse(localStorage.getItem(LK) || '{}'); } catch (e) { return {}; } }, sv = (k, o) => { try { localStorage.setItem(k, JSON.stringify(o)); } catch (e) {} };
  const acc = () => { try { return JSON.parse(localStorage.getItem(AK) || '{"ok":0,"miss":0}'); } catch (e) { return { ok: 0, miss: 0 }; } };
  const dice = (a, b) => { const bg = s => { const o = []; for (let i = 0; i < s.length - 1; i++) o.push(s.slice(i, i + 2)); return o; }; const x = bg(a), y = bg(b); if (!x.length || !y.length) return 0; let m = 0; const yy = y.slice(); for (const q of x) { const k = yy.indexOf(q); if (k >= 0) { m++; yy.splice(k, 1); } } return 2 * m / (x.length + y.length); };
  heardFinal = function (text, alts) { try { const h = nrm(text);
      if (S && /^목소리(점검|테스트|검사)(해|하자|해줘|시작)?$/.test(h)) { vpCheck(); return; }
      if (/^(내|플레이어)?목소리(지워|삭제|초기화|잊어)/.test(h)) { staffSay(vpForget()); return; }
      if (/^말귀(점수|적중률|정확도)/.test(h)) { const a = acc(), n = a.ok + a.miss, L = Object.keys(ld()).length; staffSay(n ? `장군님 말씀 ${n}번 가운데 ${a.ok}번, ${Math.round(a.ok * 100 / n)}퍼센트를 한 번에 알아들었습니다. 익힌 말 ${L}개.` : '아직 잰 것이 없습니다.'); return; }
      if (/^(좋은|고급|새)목소리(받기|받아|받자|켜)/.test(h)) { staffSay(stGet()); return; }
      if (/^점검줄(켜|보여)/.test(h)) { localStorage.setItem('donghae_diag', '1'); staffSay('점검 줄을 켭니다. 새로 고치면 보입니다.'); return; }
      if (/^점검줄(꺼|숨겨|치워)/.test(h)) { localStorage.setItem('donghae_diag', '0'); ['voDiag', 'micDiag'].forEach(i => $(i)?.remove()); staffSay('점검 줄을 껐습니다.'); return; }
      if (/^말귀(초기화|지워|삭제)/.test(h)) { localStorage.removeItem(LK); localStorage.removeItem(AK); staffSay('익힌 말과 점수를 지웠습니다.'); return; }
      if (/^(방금|아까)(배운|익힌)(거|것|말)(지워|취소|잊어)/.test(h)) { const m = ld(), k = STAFF.learnLast; if (k && m[k]) { delete m[k]; sv(LK, m); staffSay(`「${k}」 짝을 지웠습니다.`); } else staffSay('지울 짝이 없습니다.'); return; }
      const m = ld(); if (h && m[h] && h !== nrm(m[h])) { toast(`「${text}」 → 「${m[h]}」로 알아들었습니다`, 2500); text = m[h]; alts = [m[h]]; }
    } catch (x) { logErr('learnH0', x); }
    const vt = V.voiceT, mt = STAFF.missT, ms = STAFF.miss, sd = STAFF.said, mh = () => $('modal').classList.contains('on') ? $('mbox').querySelector('h2')?.textContent : '', m0 = mh(); const r = _lnH(text, alts);
    setTimeout(() => { try { if (S && (V.voiceT !== vt || STAFF.missT !== mt || STAFF.said !== sd || mh() !== m0)) { const a = acc(), missed = STAFF.missT !== mt; if (missed) a.miss++; else a.ok++; sv(AK, a);
        const h = nrm(text); if (!missed && ms && Date.now() - ms.t < 20000 && ms.h && ms.h !== h && ms.h.length <= 20 && dice(mgJamo(ms.h), mgJamo(h)) >= .3) {
          const mm = ld(); mm[ms.h] = String(text); const ks = Object.keys(mm); if (ks.length > 150) delete mm[ks[0]]; sv(LK, mm); STAFF.learnLast = ms.h; STAFF.miss = null;
          toast(`앞으로 「${ms.raw}」도 「${text}」로 알아듣겠습니다 (「방금 배운 거 지워」로 취소)`, 4000); } } } catch (x) { logErr('learnH1', x); } }, 450);
    return r; }; }
setInterval(() => { try { if (S && !$('title').classList.contains('on') && !$('modal').classList.contains('on')) { if (STAFF.keep) vpOffer(); if (S.turn >= 3) stOffer(); /* 시험병 건의: 첫 판 몇 달 뒤 */ } } catch (e) {} }, 5000);
window.TYP = TYP; window.tyFix = tyFix; window.tyEn2Ko = tyEn2Ko; window.__hdHear = (t, al) => heardFinal(t, al); Object.assign(window.__hd, { monthlyStory, sayPause, stSplit, hongMonth, rel, hogOf, addHog, cueFire, conteCard, tearsAsk, sageMeet, bookOpen, bookClose, inpum, inpumB, aSweep, liveS: () => S, makeArmy, fight, winHome, staffAdvise, setRel, campaignPlan, runQueue, uniState, uniDelegate, milestones, allyJoin, go2nd, endEnvoy, ending, act2Test, lg, leagueMonth, monthMatch, regionCup, worldCup, teamOf, teamPow, LG, ownShare, bigEarly, hongMonth, idleVoice, idleArmies, idleAsk, offMoveVoice, cultureCouncil, shipVoice }); /* 시험용: 모든 감싸개를 거친 말 받기 */
}
