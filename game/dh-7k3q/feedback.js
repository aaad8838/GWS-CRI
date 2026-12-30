/* 동해천하 플레이어 의견함 (HDFB) v1 — game.js 밖 독립 조각
 * 받는 것: 플레이어가 쓴(또는 말해서 글자로 바뀐) 글 + 판 상황(버전·연월·나라·턴·화면 종류)
 * 받지 않는 것: 이름·연락처·목소리 녹음·위치. 글 속 전화번호·메일은 가려서 보냄.
 * 보관처: HDFB_CFG.formUrl(구글 폼 formResponse 주소)이 비어 있으면 「견본 모드」 = 기기 안에만 보관.
 * 끼우는 법: index.html의 game.js 다음 줄에 <script src="feedback.js?v=1"></script>
 *   game.js에서 할 일(선택): 말 명령 처리 맨 앞에  if (window.HDFB && HDFB.voice(text)) return;
 *                          못 알아들었을 때      window.HDFB && HDFB.miss();
 */
(function () {
  'use strict';
  var CFG = Object.assign({
    formUrl: '',            // 예: https://docs.google.com/forms/d/e/XXXX/formResponse
    entryText: '',          // 예: entry.111111  (의견 글)
    entryCtx: '',           // 예: entry.222222  (판 상황 JSON)
    hotkey: 'F2',
    cooldownSec: 60, dayMax: 5, minLen: 4, maxLen: 400
  }, window.HDFB_CFG || {});
  var LS = 'donghae_fb_v1';
  function load() { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) { return {}; } }
  function save(o) { try { localStorage.setItem(LS, JSON.stringify(o)); } catch (e) {} }
  var st = load(); st.sent = st.sent || []; st.queue = st.queue || []; st.local = st.local || [];

  /* ---------- 판 상황 ---------- */
  function screenName() {
    var vis = function (id) { var e = document.getElementById(id); return e && e.offsetParent !== null; };
    var names = [];
    document.querySelectorAll('.modal,.win,.dlg,[role=dialog]').forEach(function (e) {
      if (e.offsetParent !== null) { var t = (e.querySelector('h1,h2,h3,.title,b') || {}).textContent; if (t) names.push(t.trim().slice(0, 20)); }
    });
    return names.slice(0, 2).join(' / ') || (vis('title') ? '첫 화면' : '지도');
  }
  function ctx() {
    var c = { v: window.HD_VER || '?', scr: screenName(), dev: /Android|iPhone|iPad/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent)) ? '휴대기기' : 'PC',
      w: innerWidth + 'x' + innerHeight, mic: !!(window.SpeechRecognition || window.webkitSpeechRecognition) };
    try { var S = window.__hd && window.__hd.S; if (S) { c.y = S.year; c.m = S.month; c.t = S.turn; c.p = (S.player && (S.player.name || S.player.id)) || S.player; } } catch (e) {}
    c.miss = missN; c.rage = rageN; c.sw = swN;
    c.log = flog.slice(-6).map(function (f) { return f.k + '@' + f.s + (f.h ? '(' + f.h + ')' : ''); });
    return c;
  }
  function ctxText(c) {
    return '버전 ' + c.v + (c.y ? ' · ' + c.y + '년 ' + c.m + '월' : '') + (c.p ? ' · ' + c.p : '') + ' · 화면: ' + c.scr + ' · ' + c.dev + ' ' + c.w;
  }
  function scrub(s) {
    return String(s).replace(/\S+@\S+\.\S+/g, '[메일 가림]').replace(/(\+?\d[\d\- ]{7,}\d)/g, '[번호 가림]').replace(/https?:\/\/\S+/g, '[주소 가림]').replace(/\s+/g, ' ').trim();
  }

  /* ---------- 화면 ---------- */
  var css = document.createElement('style');
  css.textContent = '#hdfbBtn{position:fixed;left:10px;bottom:10px;z-index:9000;background:#12213fdd;color:#f3d27a;border:1px solid #f3d27a88;border-radius:18px;padding:6px 12px;font:14px sans-serif;cursor:pointer}' +
    '#hdfbBox{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:9001;width:min(460px,94vw);background:#0d1830;color:#eee;border:2px solid #f3d27a;border-radius:12px;padding:14px;font:15px sans-serif;display:none;box-shadow:0 8px 40px #000a}' +
    '#hdfbBox h3{margin:0 0 6px;color:#f3d27a;font-size:17px}#hdfbBox textarea{width:100%;box-sizing:border-box;height:90px;background:#06101f;color:#fff;border:1px solid #456;border-radius:6px;font:15px sans-serif;padding:6px}' +
    '#hdfbBox .chips span{display:inline-block;margin:3px 4px 3px 0;padding:4px 8px;border:1px solid #567;border-radius:12px;cursor:pointer;font-size:13px}' +
    '#hdfbBox .pv{background:#ffffff10;border-radius:6px;padding:6px;margin:8px 0;font-size:12px;color:#bcd;white-space:pre-wrap}#hdfbBox button{font:15px sans-serif;padding:6px 12px;margin:4px 6px 0 0;border-radius:6px;border:0;cursor:pointer}' +
    '#hdfbBox .go{background:#f3d27a;color:#111}#hdfbBox .go:disabled{opacity:.4}#hdfbBox .msg{min-height:18px;color:#9fe;font-size:13px}#hdfbBox .hp{position:absolute;left:-9999px}#hdfbBox input.ok{width:auto;margin:0 4px 0 0;vertical-align:middle}' +
    '#hdfbToast{position:fixed;left:50%;bottom:70px;transform:translateX(-50%);z-index:9002;background:#12213fee;color:#fff;border:1px solid #f3d27a;border-radius:10px;padding:8px 14px;font:14px sans-serif;display:none;cursor:pointer}' +
    '@media (max-width:600px),(max-height:500px){#hdfbBtn{bottom:auto;top:6px;left:6px;padding:4px 9px;font-size:12px}}';
  document.head.appendChild(css);
  var btn = document.createElement('div'); btn.id = 'hdfbBtn'; btn.textContent = '🥁 신문고'; btn.title = '신문고 울리기 — 불편한 점 알려 주기 (' + CFG.hotkey + ' 또는 말로 「신문고 울려」)';
  var box = document.createElement('div'); box.id = 'hdfbBox';
  box.innerHTML = '<h3>🥁 둥! 신문고를 울리셨습니다</h3>' +
    '<div style="font-size:13px;color:#bcd">무엇이 답답하셨습니까? 말로 해도 됩니다. 여러 분 말씀을 모아 살펴보고 고칩니다.</div>' +
    '<div style="font-size:11px;color:#89a;margin-top:3px">신문고는 조선 태종(1401) 때 백성의 억울함을 듣던 북입니다. 게임의 시대(660년)와 다르지만 그 뜻을 빌려 왔습니다.</div>' +
    '<div class="chips"></div><textarea maxlength="' + CFG.maxLen + '" placeholder="예) 장수 옮기는 말을 못 알아들어요"></textarea>' +
    '<input class="hp" tabindex="-1" autocomplete="off">' +
    '<div class="pv"></div><label style="font-size:13px"><input type="checkbox" class="ok"> 위 내용만 보냅니다 (이름·연락처·목소리는 보내지 않음)</label>' +
    '<div><button class="go" disabled>보내기</button><button class="mic">🎙 말로 쓰기</button><button class="x">닫기</button></div><div class="msg"></div>';
  var toast = document.createElement('div'); toast.id = 'hdfbToast';
  function mount() { document.body.appendChild(btn); document.body.appendChild(box); document.body.appendChild(toast); }
  if (document.body) mount(); else addEventListener('DOMContentLoaded', mount);

  var ta = box.querySelector('textarea'), ok = box.querySelector('.ok'), go = box.querySelector('.go'), pv = box.querySelector('.pv'), msg = box.querySelector('.msg'), hp = box.querySelector('.hp');
  ['답답해요', '뭘 해야 할지 모르겠어요', '말을 못 알아들어요', '글자·단추가 작아요', '느려요', '소리가 이상해요'].forEach(function (k) {
    var s = document.createElement('span'); s.textContent = k; s.onclick = function () { ta.value = (ta.value ? ta.value + ' / ' : '') + k; refresh(); ta.focus(); };
    box.querySelector('.chips').appendChild(s);
  });
  var curCtx = null;
  function refresh() {
    var t = scrub(ta.value);
    pv.textContent = '보낼 내용\n· 글: ' + (t || '(비어 있음)') + '\n· 판 상황: ' + ctxText(curCtx) + (curCtx.log.length ? '\n· 이번 판 막힌 기록: ' + curCtx.log.join(', ') : '');
    go.disabled = !(ok.checked && t.length >= CFG.minLen);
  }
  ta.oninput = refresh; ok.onchange = refresh;
  ta.onkeydown = function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (!ok.checked) { ok.checked = true; refresh(); say('한 번 더 Enter 누르면 보냅니다'); } else send(); } if (e.key === 'Escape') close(); e.stopPropagation(); };
  function say(t) { msg.textContent = t; }
  function open(prefill) {
    if (box.style.display !== 'block') drum();
    curCtx = ctx(); box.style.display = 'block'; hideToast();
    if (prefill) ta.value = prefill; refresh(); say(''); setTimeout(function () { ta.focus(); }, 30);
  }
  function close() { box.style.display = 'none'; stopMic(); }
  btn.onclick = function () { open(); };
  box.querySelector('.x').onclick = close;
  go.onclick = send;

  /* ---------- 보내기 + 도배 막기 ---------- */
  function today() { return new Date().toISOString().slice(0, 10); }
  function send() {
    var t = scrub(ta.value);
    if (hp.value) { close(); return; }                                 // 기계 장난
    if (t.length < CFG.minLen) return say('조금만 더 적어 주세요');
    var now = Date.now(), last = st.sent[st.sent.length - 1];
    if (last && now - last.at < CFG.cooldownSec * 1000) return say(Math.ceil((CFG.cooldownSec * 1000 - (now - last.at)) / 1000) + '초 뒤에 보낼 수 있어요');
    if (st.sent.filter(function (s) { return s.d === today(); }).length >= CFG.dayMax) return say('오늘은 ' + CFG.dayMax + '번까지 받습니다. 고맙습니다!');
    if (st.sent.some(function (s) { return s.h === hash(t); })) return say('같은 말씀은 이미 받았습니다');
    if (/(.)\1{9,}/.test(t)) return say('글자를 확인해 주세요');
    var item = { text: t, ctx: curCtx, at: now };
    st.sent.push({ at: now, d: today(), h: hash(t) }); st.sent = st.sent.slice(-30);
    post(item); ta.value = ''; ok.checked = false; refresh();
    say(CFG.formUrl ? '보냈습니다. 고맙습니다! 🫡' : '견본 모드: 이 기기에만 보관했습니다');
    setTimeout(close, 1400);
  }
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; }
  function post(item) {
    if (!CFG.formUrl) { st.local.push(item); st.local = st.local.slice(-50); save(st); return; }
    var fd = new URLSearchParams(); fd.append(CFG.entryText, item.text); fd.append(CFG.entryCtx, JSON.stringify(item.ctx));
    fetch(CFG.formUrl, { method: 'POST', mode: 'no-cors', body: fd }).catch(function () { st.queue.push(item); save(st); });
    save(st);
  }
  function flush() {                                                  // 못 보낸 것 다음에 다시
    if (!CFG.formUrl || !st.queue.length || !navigator.onLine) return;
    var q = st.queue; st.queue = []; save(st); q.forEach(post);
  }
  setTimeout(flush, 5000);

  /* ---------- 말로 쓰기 (녹음 저장 없음, 글자만) ---------- */
  var R = null;
  function stopMic() { try { R && R.stop(); } catch (e) {} R = null; }
  box.querySelector('.mic').onclick = function () {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return say('이 브라우저는 말 받아쓰기가 안 됩니다. 글로 적어 주세요');
    if (window.HD_MIC_PAUSE) try { window.HD_MIC_PAUSE(true); } catch (e) {}   // 게임 마이크와 겹치지 않게(있으면)
    R = new SR(); R.lang = 'ko-KR'; R.interimResults = false;
    R.onresult = function (e) { var s = e.results[0][0].transcript; ta.value = (ta.value ? ta.value + ' ' : '') + s; refresh(); say('알아들었습니다. 맞으면 「보내」라고 하거나 Enter'); };
    R.onerror = function (e) { say('말 듣기 오류: ' + e.error); };
    R.onend = function () { R = null; if (window.HD_MIC_PAUSE) try { window.HD_MIC_PAUSE(false); } catch (e) {} };
    say('말씀하세요…'); R.start();
  };

  /* ---------- 북소리(합성, 파일 없음) ---------- */
  var AC = null;
  function drum() {
    try {
      AC = AC || (window.HDSoundShareAC && window.HDSoundShareAC()) || new (window.AudioContext || window.webkitAudioContext)();
      if (AC.state === 'suspended') AC.resume();
      [0, 0.32].forEach(function (d, i) {
        var t = AC.currentTime + d, o = AC.createOscillator(), g = AC.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(i ? 95 : 80, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.5);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(i ? 0.5 : 0.8, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
        o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + 1);
      });
    } catch (e) {}
  }

  /* ---------- 단축키·말 명령 ---------- */
  addEventListener('keydown', function (e) { if (e.key === CFG.hotkey) { e.preventDefault(); box.style.display === 'block' ? close() : open(); } }, true);
  var OPEN_RE = /(신문고|북\s*(을)?\s*(쳐|울려)|불편|건의|의견\s*(보내|남기)|답답해|고쳐\s*줘|버그)/;
  function voice(text) {
    text = String(text || '');
    if (box.style.display === 'block') {
      if (/^(보내|보내 ?줘|전송)/.test(text.trim())) { if (!ok.checked) { ok.checked = true; refresh(); } send(); return true; }
      if (/^(닫아|취소|그만)/.test(text.trim())) { close(); return true; }
      ta.value = (ta.value ? ta.value + ' ' : '') + text; refresh(); return true;
    }
    if (OPEN_RE.test(text) && text.length < 60) {
      var rest = text.replace(/^(.*?(신문고(\s*(울려|쳐))?|북\s*(을)?\s*(쳐|울려)|불편해|건의|답답해)(요|줘|함|합니다)?[,.\s]*)/, '').trim();
      if (/^(신문고|북)/.test(text.trim())) text = rest;
      open(rest.length >= CFG.minLen ? text : ''); return true;
    }
    return false;
  }

  /* ---------- 답답함 감지(실시간) → 살짝 여쭘, 자동으로 보내지는 않음 ---------- */
  var missN = 0, rageN = 0, swN = 0, lastNudge = 0, clicks = [], lastVoiceAt = 0, flog = [];
  // 말 없이 생긴 막힘도 기기 안에만 적어 둠(밖으로는 플레이어가 미리보고 동의해 보낼 때만 함께 감)
  function note(k, h) { flog.push({ k: k, s: screenName(), h: h ? String(h).slice(0, 20) : '', at: Date.now() }); flog = flog.slice(-20); }
  function voiced(text) { lastVoiceAt = Date.now(); }
  function nudge(why) {
    if (box.style.display === 'block' || Date.now() - lastNudge < 10 * 60 * 1000) return;
    lastNudge = Date.now();
    toast.textContent = '😣 ' + why + ' 막히셨나요? 여기를 누르거나 ' + CFG.hotkey + ' / 말로 「신문고 울려」';
    toast.style.display = 'block'; toast.onclick = function () { open(why + ' '); };
    setTimeout(hideToast, 9000);
  }
  function hideToast() { toast.style.display = 'none'; }
  function miss(text) { missN++; note('못알아들음', text); lastVoiceAt = Date.now(); if (missN % 3 === 0) nudge('말을 여러 번 못 알아들었네요.'); }
  addEventListener('pointerdown', function (e) {
    if (box.contains(e.target) || e.target === btn) return;
    var now = Date.now();
    if (lastVoiceAt && now - lastVoiceAt < 8000) { swN++; lastVoiceAt = 0; note('말→마우스'); if (swN % 3 === 0) nudge('말하다 마우스를 잡으셨네요.'); } clicks.push({ x: e.clientX, y: e.clientY, t: now });
    clicks = clicks.filter(function (c) { return now - c.t < 1500 && Math.abs(c.x - e.clientX) < 40 && Math.abs(c.y - e.clientY) < 40; });
    if (clicks.length >= 5) { rageN++; clicks = []; note('연타'); nudge('같은 곳을 여러 번 누르셨네요.'); }
  }, true);

  /* ---------- 사령부용: 기기 안 견본 보관함 꺼내기 ---------- */
  window.HDFB = { open: open, close: close, voice: function (t) { voiced(t); return voice(t); }, voiced: voiced, miss: miss, frictionLog: function () { return flog.slice(); }, ctx: ctx,
    localList: function () { return st.local.slice(); }, cfg: CFG };
})();
