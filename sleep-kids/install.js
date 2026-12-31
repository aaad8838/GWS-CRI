/* II[]II 달빛 서재 · 핸드폰에 설치 단추 (바깥 링크 없음) */
(function(){
  if('serviceWorker' in navigator){addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}))}
  const ua=navigator.userAgent, ios=/iPhone|iPad|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const inApp=/KAKAOTALK|NAVER\(inapp|BAND\/|Instagram|FBAN|FBAV|Line\//i.test(ua), kakao=/KAKAOTALK/i.test(ua);
  const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  let deferred=null;
  addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e});
  addEventListener('appinstalled',()=>{const b=document.getElementById('instBtn');if(b)b.style.display='none'});
  function box(html){
    let m=document.getElementById('instBox');
    if(!m){m=document.createElement('div');m.id='instBox';
      m.style.cssText='position:fixed;inset:0;z-index:50;background:#000c;display:flex;align-items:center;justify-content:center;padding:20px';
      m.addEventListener('click',ev=>{if(ev.target===m||ev.target.dataset.close)m.remove()});document.body.appendChild(m)}
    m.innerHTML='<div style="background:#16193f;color:#f3eedc;border:1px solid #6a6fb0;border-radius:16px;padding:20px;max-width:360px;font-size:17px;line-height:1.7;text-align:left">'+html+
      '<button data-close="1" style="margin-top:14px;width:100%;font:inherit;font-size:16px;padding:10px;border-radius:10px;border:none;background:#f4d27a;color:#1a1d55;font-weight:700">알겠습니다</button></div>';
  }
  function guide(){
    const here=location.href.split('#')[0];
    if(inApp){
      let h='<b>지금은 카톡·밴드 안의 창이라 설치가 안 됩니다.</b><br>';
      if(kakao&&!ios){h+='아래 단추를 누르면 크롬으로 다시 열립니다. 거기서 「핸드폰에 설치」를 한 번 더 눌러 주세요.<br><button id="openOut" style="margin-top:10px;width:100%;font:inherit;font-size:16px;padding:10px;border-radius:10px;border:1px solid #f4d27a;background:none;color:#f4d27a">크롬으로 열기</button>'}
      else if(kakao&&ios){h+='아래 단추를 누르면 사파리로 다시 열립니다. 거기서 「핸드폰에 설치」를 한 번 더 눌러 주세요.<br><button id="openOut" style="margin-top:10px;width:100%;font:inherit;font-size:16px;padding:10px;border-radius:10px;border:1px solid #f4d27a;background:none;color:#f4d27a">사파리로 열기</button>'}
      else h+='오른쪽 위(또는 아래) 점 세 개 ⋯ 를 눌러 「다른 브라우저로 열기」('+(ios?'사파리':'크롬')+')를 고른 뒤, 「핸드폰에 설치」를 한 번 더 눌러 주세요.';
      box(h);const o=document.getElementById('openOut');
      if(o)o.addEventListener('click',()=>{location.href='kakaotalk://web/openExternal?url='+encodeURIComponent(here)});
      return}
    if(ios){box('<b>아이폰·아이패드 설치</b><br>① 사파리 화면 아래(아이패드는 위) <b>공유 단추</b> □↑ 를 누릅니다.<br>② 아래로 내려 <b>「홈 화면에 추가」</b>를 누릅니다.<br>③ 오른쪽 위 <b>「추가」</b>를 누르면 끝!'+(/CriOS|FxiOS/.test(ua)?'<br><small>크롬이면 주소창 옆 공유 단추에서 같은 메뉴가 나옵니다.</small>':''));return}
    box('<b>갤럭시(안드로이드) 설치</b><br>① 크롬 오른쪽 위 <b>점 세 개 ⋮</b> 를 누릅니다.<br>② <b>「홈 화면에 추가」</b> 또는 <b>「앱 설치」</b>를 누릅니다.<br>③ <b>「설치」</b>를 누르면 끝!<br><small>삼성 인터넷이면 아래 메뉴 ≡ → 「현재 페이지 추가」 → 「홈 화면」.</small>');
  }
  addEventListener('DOMContentLoaded',()=>{
    const b=document.getElementById('instBtn');if(!b)return;
    if(standalone){b.style.display='none';return}
    b.addEventListener('click',async()=>{
      if(deferred){deferred.prompt();try{await deferred.userChoice}catch(e){}deferred=null;return}
      guide()});
  });
})();
