#!/usr/bin/env python3
"""동해천하 새해 공개(무료 시험판) — 첫 화면에 띠 + 소개 칸을 더한다. 기존 칸은 건드리지 않는다.
  python3 tools/newyear_launch.py preview  → lab/ny-launch.html 견본만 만듦(실제 첫 화면 그대로)
  python3 tools/newyear_launch.py apply    → index.html 에 반영(공개 결정 뒤에만). 여러 번 돌려도 한 번만 들어감.
"""
import os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
G = '/game/dh-7k3q/'

BAND = ('<section id="dhband" style="background:#5a1a1d;color:#f4f1e8;text-align:center;padding:9px 12px;font-size:14px;line-height:1.6;border-bottom:1px solid #f2c14e55">'
        '🎁 <b>새해 복 많이 받으십시오!</b> · <a href="#donghae" style="color:#f2c14e;font-weight:700;text-decoration:underline;text-underline-offset:3px">'
        'II[]II 「동해천하」 말로만 지휘하는 게임, 지금 총사령관이 되어보세요</a></section>')

SEC = f'''<section id="donghae" class="band" style="background:radial-gradient(ellipse at 80% 0,#f2c14e1f,transparent 45%),linear-gradient(180deg,#0d1b33,#10172a);border-top:1px solid #f2c14e55;border-bottom:1px solid #f2c14e55"><div class="wrap" style="display:grid;grid-template-columns:1fr 1.15fr;gap:36px;align-items:center">
 <div>
  <div class="kicker mono" translate="no" style="color:#f2c14e">II[]II [전략] · 새해 선물 · 무료 시험판</div>
  <h2>말로만 지휘하는 게임.<br>지금 총사령관이 되어보세요!</h2>
  <p style="margin:18px 0 0;font-family:'Noto Serif KR',serif;font-size:clamp(22px,3vw,30px);font-weight:700;color:#f2c14e;line-height:1.35">「용량은 작지만, 들어와 보면 유니버스다」</p>
  <p style="margin:4px 0 0;color:#d6d2c8;font-size:15px">설치 없음 · 하드웨어 비용 없음 · 누르면 바로 출정</p>
  <p style="color:#d6d2c8">이순신검도가 만든 한·중·일 역사 전략게임입니다. 백제의 기상을 품고 그날의 역사 속으로 들어가, 스스로 판단하고 뜻을 세워 보세요. 누르기만으로 끝까지 할 수 있고, 마이크를 켜면 참모에게 말로 지휘할 수도 있습니다.</p>
  <ul style="color:#bdbbb4;margin:14px 0 0;padding-left:1.2em;line-height:1.9">
   <li>처음이시면 <b style="color:#f4f1e8">신병 훈련소(3분)</b>부터 해 보세요. 참모에게 말로 지휘하는 법을 배우는 곳입니다.</li>
   <li>막히면 <b style="color:#f4f1e8">작전 교범</b>에 다 있습니다.</li>
   <li>의견은 게임 안 <b style="color:#f4f1e8">🥁 신문고</b>로 보내 주세요.</li>
  </ul>
  <div class="doors" style="margin-top:20px"><a class="btn" href="{G}">▶ 동해천하 시작</a><a class="btn w" href="{G}tutorial.html">🎓 신병 훈련소 (3분)</a><a class="btn w" href="{G}manual.html">📖 작전 교범</a></div>
  <p style="color:#f4f1e8;font-size:14px;font-weight:700;margin:10px 0 0">손구락 사용금지 (당나귀는 허용)<br><span style="color:#f2c14e">단, 마이크만 수동</span></p>
  <p style="color:#8f8c85;font-size:13px;margin-top:14px">새해 선물로 지금은 끝까지 무료인 시험판입니다. 하던 판은 지금 쓰는 기기의 브라우저에만 저장됩니다.</p>
 </div>
 <a href="{G}" style="display:block;border:2px solid #c9a045;border-radius:6px;overflow:hidden;box-shadow:0 18px 40px #000a"><img src="img/donghae-card.jpg" alt="동해천하 첫 화면, 해 뜨는 동해와 백제 수군" width="1200" height="630" loading="lazy" style="display:block;width:100%;height:auto"></a>
</div></section>
<style>@media(max-width:860px){{#donghae .wrap{{grid-template-columns:1fr!important}}}}</style>
'''

def apply(h):
    if 'id="donghae"' in h:
        return h
    h = h.replace('<section id="xmas"', BAND + '<section id="xmas"', 1)
    h = h.replace('<section id="game" class="band cta">', SEC + '<section id="game" class="band cta">', 1)
    assert 'id="donghae"' in h and 'id="dhband"' in h, '자리 못 찾음'
    return h

if __name__ == '__main__':
    mode = (sys.argv[1:] or ['preview'])[0]
    src = os.path.join(ROOT, 'index.html'); h = open(src, encoding='utf-8').read()
    out = apply(h)
    if mode == 'apply':
        open(src, 'w', encoding='utf-8').write(out); print('index.html 반영')
    else:
        out = out.replace('<head>', '<head>\n<base href="/">\n<meta name="robots" content="noindex">', 1)
        out = re.sub(r'<script data-goatcounter[^>]*></script>', '', out)
        p = os.path.join(ROOT, 'lab', 'ny-launch.html'); open(p, 'w', encoding='utf-8').write(out); print('견본', p)
