/* 금빛 동전 로고(이순신검도 · EAST SEA 연맹 · 검화서)
   - 평소: 좌우로 천천히 돈다. 동전 뒤로 넘어간 면에 다음 로고를 넣어 두므로 잔상이 없다.
   - 손가락·마우스로 밀거나 누르면 그 방향으로 장난감 팽이처럼 세게 돌다가 서서히 느려지고, 다시 바로 서서 좌우로 돈다.
   - 소리는 손으로 돌릴 때만 직접 합성해 낸다(외부 음원 없음). 끄기 단추 .coin-snd, 고른 소리는 localStorage coinSnd.
   - 움직임 줄이기 설정이면 멈춘 로고만 보인다. */
(function(){
 var FACES=['/img/brand/logo-yisunsin.png','/img/brand/logo-eastsea.png']; /* 앞면 이순신검도 · 뒷면 EAST SEA 스포츠검도연맹 */
 var calm=matchMedia('(prefers-reduced-motion:reduce)').matches,IDLE=36; /* 평소 초당 36도 */
 function face(el,k){el.innerHTML=k==='gh'?'<span class="gh"><img src="/img/brand/logo-geomhwaseo.png" alt=""></span>':'<img src="'+k+'" alt="" draggable="false">'}
 /* ---- 소리 ---- */
 var AC=null,soundKind=(function(){try{return localStorage.getItem('coinSnd')||'top'}catch(e){return 'top'}})(),muted=(function(){try{return localStorage.getItem('coinMute')==='1'}catch(e){return false}})();
 function ac(){if(!AC){var C=window.AudioContext||window.webkitAudioContext;if(!C)return null;AC=new C()}if(AC.state==='suspended')AC.resume();return AC}
 var BUS=null,REV=null;
 function bus(a){if(BUS)return BUS;var cmp=a.createDynamicsCompressor();cmp.threshold.value=-18;cmp.knee.value=12;cmp.ratio.value=8;cmp.attack.value=.005;cmp.release.value=.3;
  var cap=a.createGain();cap.gain.value=.7;cmp.connect(cap);cap.connect(a.destination);
  /* 공간 울림: 3.5초 동안 사그라드는 잔향(직접 만든 임펄스) */
  var len=a.sampleRate*3.5|0,ir=a.createBuffer(2,len,a.sampleRate);for(var ch=0;ch<2;ch++){var d=ir.getChannelData(ch);for(var i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.6)}
  REV=a.createConvolver();REV.buffer=ir;var wet=a.createGain();wet.gain.value=.55;REV.connect(wet);wet.connect(cmp);BUS=cmp;return BUS}
 function noiseBuf(a){var b=a.createBuffer(1,a.sampleRate*2,a.sampleRate),d=b.getChannelData(0);for(var i=0;i<d.length;i++)d[i]=Math.random()*2-1;return b}
 function Voice(kind){var a=ac();if(!a)return null;var o={a:a,kind:kind,out:a.createGain()};o.out.gain.value=0;o.out.connect(kind==='top'?a.destination:bus(a)); /* 바람(top)은 총사령관이 고른 처음 소리 그대로 */
  if(kind==='top'||kind==='windchime'){ /* 팽이: 바람 가르는 쉬익 소리, 도는 빠르기만큼 높아지고 맥박친다 */
   var n=a.createBufferSource();n.buffer=noiseBuf(a);n.loop=true;var f=a.createBiquadFilter();f.type='bandpass';f.Q.value=2.2;
   var am=a.createGain();am.gain.value=.5;var lfo=a.createOscillator();lfo.type='sine';var lg=a.createGain();lg.gain.value=.5;lfo.connect(lg);lg.connect(am.gain);
   n.connect(f);f.connect(am);am.connect(o.out);n.start();lfo.start();var wq=kind==='windchime'?.45:1;o.set=function(sp){f.frequency.value=300+sp*2.2;lfo.frequency.value=Math.max(.5,sp/180);return Math.min(.5,sp/1400)*wq};o.nodes=[n,lfo]}
  else if(kind==='hum'){ /* 베어링 스피너: 부드러운 금속 웅웅 소리 */
   var s1=a.createOscillator(),s2=a.createOscillator(),g2=a.createGain();s1.type='sine';s2.type='triangle';g2.gain.value=.25;
   var trem=a.createGain();trem.gain.value=.7;var l=a.createOscillator();var lg2=a.createGain();lg2.gain.value=.3;l.connect(lg2);lg2.connect(trem.gain);
   s1.connect(trem);s2.connect(g2);g2.connect(trem);trem.connect(o.out);s1.start();s2.start();l.start();
   o.set=function(sp){s1.frequency.value=90+sp*.16;s2.frequency.value=(90+sp*.16)*2.01;l.frequency.value=Math.max(.5,sp/180);return Math.min(.22,sp/3000)};o.nodes=[s1,s2,l]}
  else{o.set=function(){return .5}} /* 'tick*'·'chime': 반 바퀴마다 금화 딸깍 */
  return o}
 /* 금화 소리: 높은 삐 소리 대신 금속 동전이 부딪는 울림(맞지 않는 배음 셋 + 짧은 딸깍 + 낮은 몸통). 1초에 12번을 넘지 않게 */
 var lastTick=0,NB=null;
 /* tick=짧게, tick2=여운 길게(약 1초), tick3=종처럼 아주 길고 낮게(약 2초). 여운이 길수록 덜 자주 울려 겹쳐도 시끄럽지 않게 */
 var TK={tick:{L:1,f:520,gap:.083},tick2:{L:3,f:430,gap:.16},tick3:{L:6,f:340,gap:.26}};
 function tick(sp,kind){var a=ac();if(!a||muted)return;var K=TK[kind]||TK.tick,t=a.currentTime;if(t-lastTick<K.gap)return;lastTick=t;
  var v=Math.min(.22,.07+sp/7000)/Math.sqrt(K.L*.6+.4),base=K.f+Math.random()*50,out=a.createGain();out.gain.value=v;out.connect(bus(a));
  [[1,0.55,.38],[2.76,0.32,.22],[5.40,0.18,.12],[8.93,0.08,.06]].forEach(function(h){var o=a.createOscillator(),g=a.createGain();o.type='sine';o.frequency.value=base*h[0];
   g.gain.setValueAtTime(h[1],t);g.gain.exponentialRampToValueAtTime(.0001,t+h[2]*K.L);o.connect(g);g.connect(out);o.start(t);o.stop(t+h[2]*K.L+.02)});
  if(!NB)NB=noiseBuf(a);var n=a.createBufferSource(),f=a.createBiquadFilter(),ng=a.createGain();n.buffer=NB;f.type='highpass';f.frequency.value=2500;
  ng.gain.setValueAtTime(.35,t);ng.gain.exponentialRampToValueAtTime(.0001,t+.025);n.connect(f);f.connect(ng);ng.connect(out);n.start(t,Math.random());n.stop(t+.03);
  var bo=a.createOscillator(),bg=a.createGain();bo.type='sine';bo.frequency.setValueAtTime(170,t);bo.frequency.exponentialRampToValueAtTime(90,t+.08);
  bg.gain.setValueAtTime(.5,t);bg.gain.exponentialRampToValueAtTime(.0001,t+.1);bo.connect(bg);bg.connect(out);bo.start(t);bo.stop(t+.12)}
 /* 풍경: 맑은 쇠가 「댕그랑」. 음이 다섯 가지(오음계)에서 골라지고, 배음마다 둘씩 살짝 어긋나게 울려 맥놀이(웅웅 커졌다 작아짐)가 생긴다. 잔향으로 넓게 퍼진다 */
 var lastCh=0,PEN=[1,1.125,1.25,1.5,1.667];
 function chime(sp){var a=ac();if(!a||muted)return;var t=a.currentTime,gap=Math.max(.18,.6-sp/4000);if(t-lastCh<gap*(.6+Math.random()*.8))return;lastCh=t;
  var B=bus(a),out=a.createGain(),v=Math.min(.16,.05+sp/12000);out.gain.value=v;out.connect(B);var snd=a.createGain();snd.gain.value=.9;out.connect(snd);snd.connect(REV);
  var f0=880*PEN[Math.random()*PEN.length|0]*(Math.random()<.3?.5:1);
  [[1,.5,3.2],[2.01,.22,2.2],[2.76,.28,2.6],[4.07,.12,1.5],[5.40,.08,1.0]].forEach(function(h){[0,1].forEach(function(k){var o=a.createOscillator(),g=a.createGain();o.type='sine';
   o.frequency.value=f0*h[0]+(k?1.7+Math.random():0);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(h[1]*.5,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+h[2]);
   o.connect(g);g.connect(out);o.start(t);o.stop(t+h[2]+.05)})});
  var ck=a.createOscillator(),cg=a.createGain();ck.type='triangle';ck.frequency.value=f0*6.2;cg.gain.setValueAtTime(.12,t);cg.gain.exponentialRampToValueAtTime(.0001,t+.03);ck.connect(cg);cg.connect(out);ck.start(t);ck.stop(t+.04)}
 window.coinSound={get kind(){return soundKind},set kind(k){soundKind=k;try{localStorage.setItem('coinSnd',k)}catch(e){}},get muted(){return muted},set muted(v){muted=v;try{localStorage.setItem('coinMute',v?'1':'0')}catch(e){}document.querySelectorAll('.coin-snd').forEach(lab)}};
 function lab(b){b.textContent=muted?'🔇':'🔊';b.setAttribute('aria-label',muted?'로고 소리 켜기':'로고 소리 끄기')}
 document.querySelectorAll('.coin-snd').forEach(function(b){lab(b);b.addEventListener('click',function(e){e.preventDefault();window.coinSound.muted=!muted})});
 /* ---- 동전 ---- */
 document.querySelectorAll('.coin').forEach(function(c){
  var T=c.querySelector('.c3'),A=c.querySelector('.fa'),B=c.querySelector('.fb'),i=0;
  /* 두께: data-thick(지름 대비, 기본 0.10). 얇은 금판을 겹쳐 옆면을 만들고, 한 장 걸러 어둡게 해 톱니 결을, 가장자리 두 장은 밝게(모서리 빛) */
  var FZ='3px',TILT='rotateX(9deg) ';
  function build(){c.querySelectorAll('.rim').forEach(function(r){r.remove()});
   var th=Math.max(4,c.offsetWidth*(+c.dataset.thick||.10)),N=Math.max(6,Math.min(56,Math.round(th/1.1))),rim='';
   for(var z=0;z<N;z++){var zz=-th/2+th*z/(N-1),edge=z<2||z>N-3,sh=Math.sin(Math.PI*z/(N-1));
    rim+='<i class="rim'+(edge?' e':z%2?' d':'')+'" style="transform:translateZ('+zz.toFixed(2)+'px) scale('+(0.965+0.035*Math.pow(sh,.35)).toFixed(4)+')"></i>'}
   T.insertAdjacentHTML('afterbegin',rim);FZ=(th/2+.3).toFixed(2)+'px';A.style.transform='translateZ('+FZ+') scale(.965)';B.style.transform='rotateY(180deg) translateZ('+FZ+') scale(.965)'}
  build();c.coinBuild=build;c.coinTurns=0;
  face(A,FACES[0]);face(B,FACES[1]);
  /* 태극 빛(빠르게 돌 때만 동전 뒤에서 붉고 푸른 빛이 돈다, 로고와 겹치지 않음) · 번쩍(한 번 돌릴 때 많아야 한 번) */
  var tg=document.createElement('i');tg.className='coin-tg';c.insertBefore(tg,c.firstChild);var fl=document.createElement('i');fl.className='coin-fl';c.appendChild(fl);var tga=0;
  function fx(n){return (' '+(c.dataset.fx==null?'tg flash':c.dataset.fx)+' ').indexOf(' '+n+' ')>=0}
  function flash(){if(!fx('flash'))return;fl.classList.remove('go');void fl.offsetWidth;fl.classList.add('go')}
  if(calm||!window.DOMMatrix)return;
  var M=new DOMMatrix(),ax=0,ay=1,w=IDLE,pause=0,hand=false,Mt=null,big=false,spun=0,front=true,last=0,voice=null,acc=0,drag=null;
  function frame(t){var dt=Math.min(.05,last?(t-last)/1000:0);last=t;if(pause>t){requestAnimationFrame(frame);return}
   /* 마찰: 세게 돈 만큼 천천히 줄어 평소 빠르기로. 12/27 총사령관 「관성 더 오래」: 빠를 땐 그대로, 도는 동안 마찰을 줄여 약 8~9초→22~28초. 마지막 「드르르르」 떨림 구간(빠르기 60 아래)은 옛 마찰 0.7 그대로 둘 것 */
   if(br){w=IDLE+BRB;if(br.m!==muted)bsched()}else if(w>IDLE){var bk=w-IDLE,km=.07+.1*Math.min(1,bk/900),kf=bk<=60?.7:bk<160?.7+(km-.7)*(bk-60)/100:km;w=IDLE+bk*Math.exp(-dt*kf);if(w-IDLE<1)w=IDLE}
   var boost=w-IDLE;if(boost<30){ax+=(0-ax)*dt*1.5;ay+=(1-ay)*dt*1.5;var L=Math.hypot(ax,ay)||1;ax/=L;ay/=L}
   M=new DOMMatrix().rotateAxisAngleSelf(ax,ay,0,w*dt).multiply(M);
   /* 바로 서기: 동전의 위쪽이 화면 위를 향하도록 조금씩 되돌린다(세게 돌 때는 거의 안 함) */
   var ux=M.m21,uy=M.m22,uz=M.m23,k=Math.max(0,1-boost/60)*dt*2.2,cx=uz,cz=-ux,cl=Math.hypot(cx,cz);
   if(cl>1e-4&&k>0){var ang=Math.atan2(cl,uy)*180/Math.PI;M=new DOMMatrix().rotateAxisAngleSelf(cx/cl,0,cz/cl,ang*k).multiply(M)}
   else if(uy<-.99&&k>0){M=new DOMMatrix().rotateAxisAngleSelf(0,0,1,180*k).multiply(M)}
   T.style.transform=TILT+M.toString();
   tga=(tga+w*dt*.35)%360;var to=fx('tg')?Math.max(0,Math.min(.7,(boost-260)/1600)):0;tg.style.opacity=to.toFixed(3);if(to>0)tg.style.transform='translate(-50%,-50%) rotate('+tga.toFixed(1)+'deg)';
   var f=M.m33>=0;if(f!==front){front=f;if(FACES.length>2){i=(i+1)%FACES.length;face(f?B:A,FACES[(i+1)%FACES.length])}if(voice&&voice.kind.indexOf('tick')===0&&boost>20)tick(w,voice.kind);if(voice&&(voice.kind==='chime'||voice.kind==='windchime')&&boost>15)chime(w)}
   if(voice){var g=muted?0:voice.set(w)*Math.min(1,boost/80);if(!br)voice.out.gain.setTargetAtTime(g,voice.a.currentTime,.05);
    if(boost<=0){voice.out.gain.setTargetAtTime(0,voice.a.currentTime,.05);var v=voice;voice=null;setTimeout(function(){v.nodes&&v.nodes.forEach(function(n){try{n.stop()}catch(e){}});v.out.disconnect()},400)}}
   /* 마지막 떨림 소리(12/27 총사령관 녹음을 재어 본뜸: 약 73Hz 붕붕 소리가 초당 40번→10번으로 느려지며 작아지다 뚝 멎음) */if(hand&&!br&&boost>0&&boost<60&&voice){if(!rt)rt=Rattle();if(rt){var q=boost/60,ta=rt.a.currentTime;rt.l.frequency.setTargetAtTime(10+30*q,ta,.05);rt.o.gain.setTargetAtTime(muted?0:.06*q*(.25+.75*q)+.004,ta,.08)}}else if(rt&&(boost<=0||boost>=60||br)){rtStop()}if(hand){c.coinTurns+=w*dt/360}
   if(hand&&boost<=0){hand=false;rest();c.dispatchEvent(new CustomEvent('coinrest',{detail:{turns:c.coinTurns}}))}
   requestAnimationFrame(frame)}
  requestAnimationFrame(frame);
  /* 손으로 돌린 동전이 멎으면 글귀가 금빛으로 떠오른다(data-motto="글귀 칸 id") */
  var mt=c.dataset.motto&&document.getElementById(c.dataset.motto),mtT=0;
  function rest(){ /* 정면으로 반듯하게 서서 잠시 멈춘다: 가까운 면(앞면 이순신검도 또는 뒷면 연맹) */
   Mt=M.m33>=0?new DOMMatrix():new DOMMatrix().rotateAxisAngleSelf(0,1,0,180);
   var dg=Math.acos(Math.min(1,Math.abs(M.m33)))*180/Math.PI,sd=Math.max(.8,Math.min(2.6,dg/30+.5));/* 12/27 「타닥」 고침: 멎기 직전 빠르기(약 35°/s)로 이어서 천천히 눕도록, 처음 빠르기=마지막 빠르기 */T.style.transition='transform '+sd.toFixed(2)+'s cubic-bezier(.3,.3,.25,1)';T.style.transform=TILT+Mt.toString();pause=performance.now()+4800;if(big)setTimeout(flash,650);big=false;
   setTimeout(function(){M=Mt;T.style.transition='';ax=0;ay=1;w=IDLE;last=0},4800);
   if(!mt)return;mt.classList.remove('show');void mt.offsetWidth;mt.classList.add('show');clearTimeout(mtT);mtT=setTimeout(function(){mt.classList.remove('show')},6500)}

  /* 숨결 명상(12/27 총사령관): 천천히 도는 바람 소리가 들숨 날숨처럼 커졌다 작아진다.
     소리 크기는 오디오 시계에 미리 그려 두므로 다른 탭으로 가도 그대로 이어진다. */
  var br=null,BRB=120,BIN=4,BOUT=6;
  function bsched(){if(!br||!voice)return;var a=voice.a,G=voice.out.gain,t=a.currentTime;br.m=muted;
   G.cancelScheduledValues(t);G.setValueAtTime(G.value,t);if(muted){G.setTargetAtTime(0,t,.1);return}
   var w0=IDLE+BRB,top=voice.set(w0),low=top*.45,end=t+Math.max(5,(br.end-Date.now())/1000),x=t+1.5;
   G.linearRampToValueAtTime(low,x);
   while(x<end-20&&x<t+43200){G.linearRampToValueAtTime(top,x+=BIN);G.linearRampToValueAtTime(low,x+=BOUT)}
   if(br.end<Infinity){G.linearRampToValueAtTime(low,Math.max(x,end-20));G.linearRampToValueAtTime(0,end)}}
  var rt=null;function Rattle(){var a=ac();if(!a)return null;var o=a.createGain();o.gain.value=0;o.connect(a.destination);var s=a.createOscillator();s.type='sawtooth';s.frequency.value=73;var lp=a.createBiquadFilter();lp.type='lowpass';lp.frequency.value=1200;lp.Q.value=.8;var am=a.createGain();am.gain.value=.5;var l=a.createOscillator();l.type='triangle';l.frequency.value=40;var lg=a.createGain();lg.gain.value=.5;l.connect(lg);lg.connect(am.gain);s.connect(lp);lp.connect(am);am.connect(o);s.start();l.start();return {a:a,o:o,l:l,n:[s,l]}}  function rtStop(){var r=rt;rt=null;if(!r)return;var t=r.a.currentTime;r.o.gain.cancelScheduledValues(t);r.o.gain.setValueAtTime(r.o.gain.value,t);r.o.gain.setTargetAtTime(0,t,.12);setTimeout(function(){r.n.forEach(function(n){try{n.stop()}catch(e){}});r.o.disconnect()},1200)}
  c.coinBreath=function(on,mins,quiet){
   if(on){if(mt)mt.classList.remove('show');if(pause){pause=0;T.style.transition='';last=0;if(Mt)M=Mt}
    if(!voice)voice=Voice(c.dataset.snd||soundKind);if(!voice)return false;
    if(br&&br.tm)clearTimeout(br.tm);hand=false;w=IDLE+BRB;
    br={end:mins?Date.now()+mins*60000:Infinity};
    if(mins)br.tm=setTimeout(function(){c.coinBreath(false,0,true)},mins*60000+500);
    bsched();c.dispatchEvent(new CustomEvent('coinbreath',{detail:{on:true,mins:mins||0}}));return true}
   if(!br)return false;if(br.tm)clearTimeout(br.tm);br=null;if(quiet)w=IDLE;
   if(voice){var G=voice.out.gain,t=voice.a.currentTime;G.cancelScheduledValues(t);G.setValueAtTime(G.value,t)}
   c.dispatchEvent(new CustomEvent('coinbreath',{detail:{on:false}}));return true};
  c.coinBreathOn=function(){return !!br};
  function fling(dx,dy,power){if(br)c.coinBreath(false);if(mt)mt.classList.remove('show');if(pause){pause=0;T.style.transition='';last=0;if(Mt)M=Mt}if(!hand)c.coinTurns=0;hand=true;c.dispatchEvent(new CustomEvent('coinfling'));var L=Math.hypot(dx,dy);if(L<1){dx=(Math.random()-.5);dy=(Math.random()-.5);L=Math.hypot(dx,dy)}
   /* 미는 방향에 수직인 축으로 돈다: 오른쪽으로 밀면 좌우, 위로 밀면 상하 */
   ax=-dy/L;ay=dx/L;   w=Math.min(2600,Math.max(w,IDLE)+power);if(power>=1500)big=true;if(!voice){voice=Voice(c.dataset.snd||soundKind)}}
  if(c.dataset.auto!=null)return; /* 저절로 도는 모습만(손으로는 못 돌림) */
  c.style.touchAction='none';c.style.cursor='grab';
  c.addEventListener('pointerdown',function(e){drag={x:e.clientX,y:e.clientY,t:performance.now()};c.setPointerCapture&&c.setPointerCapture(e.pointerId);e.preventDefault()});
  c.addEventListener('pointerup',function(e){if(!drag)return;var dx=e.clientX-drag.x,dy=e.clientY-drag.y,dt=Math.max(30,performance.now()-drag.t),sp=Math.hypot(dx,dy)/dt*1000;drag=null;
   if(Math.hypot(dx,dy)<8){fling(Math.random()-.5,(Math.random()-.5)*.6,900)}else fling(dx,dy,Math.min(2400,300+sp*1.1))});
  c.addEventListener('click',function(e){e.preventDefault();e.stopPropagation()});
  c.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();fling(1,0,900)}});
 });
})();
