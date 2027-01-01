/* II[]II Moonlight Library · Install on my phone */
(function(){
  if('serviceWorker' in navigator){addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}))}
  const ua=navigator.userAgent, ios=/iPhone|iPad|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const inApp=/KAKAOTALK|NAVER\(inapp|BAND\/|Instagram|FBAN|FBAV|Line\/|WhatsApp|Messenger/i.test(ua), kakao=/KAKAOTALK/i.test(ua);
  const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  let deferred=null;
  addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;const b=document.getElementById('instBtn');if(b)b.innerHTML='📲 Install on my phone (1 tap)<br><small>핸드폰에 설치 (한 번 누르기)</small>'});
  addEventListener('appinstalled',()=>{const b=document.getElementById('instBtn');if(b)b.style.display='none'});
  function box(html){
    let m=document.getElementById('instBox');
    if(!m){m=document.createElement('div');m.id='instBox';
      m.style.cssText='position:fixed;inset:0;z-index:50;background:#000c;display:flex;align-items:center;justify-content:center;padding:20px';
      m.addEventListener('click',ev=>{if(ev.target===m||ev.target.dataset.close)m.remove()});document.body.appendChild(m)}
    m.innerHTML='<div style="background:#16193f;color:#f3eedc;border:1px solid #6a6fb0;border-radius:16px;padding:20px;max-width:360px;font-size:17px;line-height:1.7;text-align:left">'+html+
      '<button data-close="1" style="margin-top:14px;width:100%;font:inherit;font-size:16px;padding:10px;border-radius:10px;border:none;background:#f4d27a;color:#1a1d55;font-weight:700">Got it · 알겠습니다</button></div>';
  }
  const shareIcon='<span style="display:inline-block;border:2px solid #f4d27a;border-radius:4px;width:18px;height:18px;text-align:center;line-height:14px;font-size:14px;color:#f4d27a;vertical-align:middle">↑</span>';
  function guide(){
    const here=location.href.split('#')[0];
    if(inApp){
      let h='<b>This is a chat app\'s built-in window, so the app can\'t be installed here.</b><br><small style="color:#b9b3a0">카톡 같은 앱 안의 창이라 여기서는 설치가 안 됩니다.</small><br>';
      if(kakao){h+='Tap below to open it in '+(ios?'Safari':'Chrome')+', then tap «Install on my phone» again.<br><small style="color:#b9b3a0">아래 단추로 '+(ios?'사파리':'크롬')+'에서 다시 연 뒤 「설치」를 한 번 더 눌러 주세요.</small><br><button id="openOut" style="margin-top:10px;width:100%;font:inherit;font-size:16px;padding:10px;border-radius:10px;border:1px solid #f4d27a;background:none;color:#f4d27a">Open in '+(ios?'Safari':'Chrome')+' · '+(ios?'사파리':'크롬')+'로 열기</button>'}
      else h+='Tap the ⋯ menu (top or bottom corner) and choose «Open in browser» ('+(ios?'Safari':'Chrome')+'), then tap «Install on my phone» again.<br><small style="color:#b9b3a0">⋯ 메뉴 → 「다른 브라우저로 열기」 뒤 「설치」를 다시 눌러 주세요.</small>';
      box(h);const o=document.getElementById('openOut');
      if(o)o.addEventListener('click',()=>{location.href='kakaotalk://web/openExternal?url='+encodeURIComponent(here)});
      return}
    if(ios){box('<b>iPhone / iPad</b><br>① Tap the <b>Share</b> button '+shareIcon+' (bottom of Safari; top on iPad).<br>② Scroll down and tap <b>«Add to Home Screen»</b>.<br>③ Tap <b>«Add»</b> (top right). Done!<br><small style="color:#b9b3a0">공유 단추 → 「홈 화면에 추가」 → 「추가」</small>'+(/CriOS|FxiOS/.test(ua)?'<br><small>In Chrome, the Share button is next to the address bar.</small>':''));return}
    box('<b>Android</b><br>① In Chrome, tap the <b>⋮</b> menu (top right).<br>② Tap <b>«Install app»</b> or <b>«Add to Home screen»</b>.<br>③ Tap <b>«Install»</b>. Done!<br><small style="color:#b9b3a0">점 세 개 ⋮ → 「앱 설치」(또는 「홈 화면에 추가」) → 「설치」</small><br><small>Samsung Internet: menu ≡ → «Add page to» → «Home screen».</small>');
  }
  addEventListener('DOMContentLoaded',()=>{
    const b=document.getElementById('instBtn');if(!b)return;
    if(standalone){b.style.display='none';return}
    b.addEventListener('click',async()=>{
      if(deferred){deferred.prompt();try{await deferred.userChoice}catch(e){}deferred=null;return}
      guide()});
  });
})();
