#!/usr/bin/env python3
"""한국어 index.html 을 원본으로 외국어판(en/ja/zh/es/ru)을 만든다.

번역은 i18n/<언어>.json (한국어 문장 → 번역) 에 있다. 한국어 문장을 고치거나
새로 넣으면 그 문장의 번역을 json 에 더한 뒤 이 스크립트를 다시 돌린다.
번역이 없는 문장은 한국어 그대로 남고, 실행 끝에 목록으로 알려 준다.

    python3 tools/i18n_build.py
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://eastseasword.com/'
# (폴더·저장값, 단추 글자, hreflang, html lang, og:locale)
LANGS = [
    ('ko', '한국어', 'ko', 'ko', 'ko_KR'),
    ('en', 'EN', 'en', 'en', 'en_US'),
    ('ja', '日本語', 'ja', 'ja', 'ja_JP'),
    ('zh', '中文', 'zh-Hant', 'zh-Hant', 'zh_TW'),
    ('es', 'ES', 'es', 'es', 'es_ES'),
    ('ru', 'RU', 'ru', 'ru', 'ru_RU'),
]
META = {
    'en': ('Yi Sun-sin Gumdo · with Haidong Gumdo | Sword dojang in Gwangju, Korea',
           "Yi Sun-sin Gumdo (with Haidong Gumdo) in Gwangju, Korea. Eight forms named after Admiral Yi's naval battles. Ages 6 to adult, families train together. Free first class.",
           'Yi Sun-sin Gumdo'),
    'ja': ('李舜臣剣道（イ・スンシン コムド）· 海東剣道 併修 | 韓国・光州の剣道場',
           '韓国・光州の李舜臣剣道（海東剣道 併修）。李舜臣将軍の八つの海戦を込めた剣形8形。6歳から大人まで家族で稽古。初回体験無料。',
           '李舜臣剣道'),
    'zh': ('李舜臣劍道 · 兼修海東劍道 | 韓國光州劍道館',
           '韓國光州的李舜臣劍道（兼修海東劍道）。承載忠武公八大海戰的劍形8形。六歲到成人，全家一起修煉。首次體驗免費。',
           '李舜臣劍道'),
    'es': ('Yi Sun-sin Gumdo · con Haidong Gumdo | Dojang de espada en Gwangju, Corea',
           'Yi Sun-sin Gumdo (con Haidong Gumdo) en Gwangju, Corea. Ocho formas inspiradas en las batallas navales del almirante Yi. Desde 6 años hasta adultos, en familia. Primera clase gratis.',
           'Yi Sun-sin Gumdo'),
    'ru': ('Ли Сун Син Гумдо · с Хэдонг Гумдо | Школа меча в Кванджу, Корея',
           'Ли Сун Син Гумдо (с Хэдонг Гумдо) в Кванджу, Корея. Восемь форм в честь морских сражений адмирала Ли. С 6 лет до взрослых, всей семьёй. Первое занятие бесплатно.',
           'Ли Сун Син Гумдо'),
}
MARK = '<!--i18n-->'
CSS = ('nav .lng{display:flex;gap:2px;font:12px/1 "IBM Plex Mono",monospace;flex-wrap:wrap}'
       'nav .lng a{padding:7px 6px;color:#8d8b84;border:1px solid transparent;border-radius:3px}'
       'nav .lng a.on{color:#fff;border-color:#55534d}nav .lng a:hover{color:#fff}'
       'nav .lng button{display:none;background:none;border:1px solid #55534d;border-radius:3px;color:#fff;font:inherit;padding:6px 8px;cursor:pointer}'
       '@media(max-width:700px){nav .lng button{display:inline-block}nav .lng a{display:none}nav .lng.open a{display:inline-block}nav .lng.open{flex-basis:100%}nav .lng.open a.on{display:none}}')
SAVE_JS = ("<script>document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('.lng a');"
           "if(a)try{localStorage.setItem('lang',a.dataset.l)}catch(_){}});</script>")
# 방문자 집계(GoatCounter, 쿠키 없음): 대시보드 https://eastseasword.goatcounter.com/
GC = '<script data-goatcounter="https://eastseasword.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>'
# 한국어 첫 화면: 고른 언어가 저장돼 있으면 그쪽으로, 처음이고 브라우저가 한국어가 아니면 외국어판으로.
REDIRECT = ("<script>(function(){try{if(/bot|crawl|spider|slurp|yeti|daum|lighthouse/i.test(navigator.userAgent))return;"
            "if(location.search.indexOf('lang=ko')>-1){localStorage.setItem('lang','ko');return}"
            "var s=localStorage.getItem('lang');if(s){if(s!=='ko'&&/^(en|ja|zh|es|ru)$/.test(s))location.replace(s+'/');return}"
            "var L=(navigator.languages&&navigator.languages.length?navigator.languages:[navigator.language||''])"
            ".map(function(x){return(x||'').toLowerCase()});if(L.some(function(x){return x.indexOf('ko')===0}))return;"
            "var p=(L[0]||'').slice(0,2);location.replace(({ja:'ja',zh:'zh',es:'es',ru:'ru'}[p]||'en')+'/')}catch(e){}})();</script>")


def strip_i18n(s):
    """한국어 원본에 이전 실행이 넣은 것을 걷어 낸다(몇 번을 돌려도 같은 결과)."""
    return re.sub(re.escape(MARK) + r'.*?' + re.escape(MARK) + r'\n?', '', s, flags=re.S)


def tag(x):
    return MARK + x + MARK


def switcher(cur, prefix):
    a = []
    for code, lab, hl, _, _ in LANGS:
        on = ' class="on"' if code == cur else ''
        path = '' if code == 'ko' else code + '/'
        a.append(f'<a{on} href="{prefix}{path}" hreflang="{hl}" data-l="{code}">{lab}</a>')
    cur_lab = next(l[1] for l in LANGS if l[0] == cur)
    btn = f'<button type="button" aria-label="Language" onclick="this.parentNode.classList.toggle(\'open\')">🌐 {cur_lab} ▾</button>'
    return '<span class="lng" translate="no">' + btn + ''.join(a) + '</span>'


ALTS = ''.join(f'<link rel="alternate" hreflang="{hl}" href="{SITE}{"" if c == "ko" else c + "/"}">'
               for c, _, hl, _, _ in LANGS) + f'<link rel="alternate" hreflang="x-default" href="{SITE}">'


def common(s, cur, prefix):
    css = CSS
    if cur != 'ko':
        # 한국어용 keep-all 은 띄어쓰기 없는 일본어·중국어를 줄바꿈 못 하게 막는다. 외국어판은 보통 줄바꿈.
        css += 'body,body *{word-break:normal;overflow-wrap:anywhere}.dojo dl{grid-template-columns:max-content minmax(0,1fr)}'
    s = s.replace('</style>', tag(css) + '</style>', 1)
    me = next(l[4] for l in LANGS if l[0] == cur)
    ogalt = ''.join(f'<meta property="og:locale:alternate" content="{l[4]}">' for l in LANGS if l[4] != me)
    s = s.replace('<meta name="twitter:card"', tag(ogalt + '\n') + '<meta name="twitter:card"', 1)
    s = s.replace('<link rel="canonical"', tag(ALTS + '\n') + '<link rel="canonical"', 1)
    s = s.replace('<a class="pill"', tag(switcher(cur, prefix) + '\n ') + '<a class="pill"', 1)
    s = s.replace('</body>', tag(SAVE_JS + '\n' + GC + '\n') + '</body>', 1)
    return s


def translate(code, T, src):
    _, _, hl, htmllang, locale = next(l for l in LANGS if l[0] == code)
    title, desc, site = META[code]
    head, body = src.split('<body', 1)
    head = head.replace('<html lang="ko">', f'<html lang="{htmllang}" translate="no">').replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="google" content="notranslate">', 1)
    head = re.sub(r'<meta name="claude:search"[^>]*>\n?', '', head)
    head = re.sub(r'<script type="application/ld\+json">\{"@context": "https://schema.org", "@type": "FAQPage".*?</script>\n?', '', head, flags=re.S)
    head = re.sub(r'<title>.*?</title>', f'<title>{title}</title>', head)
    for pat, val in [(r'<meta name="description" content="', desc), (r'<meta property="og:title" content="', title),
                     (r'<meta property="og:description" content="', desc), (r'<meta property="og:site_name" content="', site),
                     (r'<meta property="og:image:alt" content="', T.get('이순신검도 · 해동검도 일곡본관·용두도장', site))]:
        head = re.sub('(' + pat + ')[^"]*', lambda m: m.group(1) + val, head)
    head = head.replace(f'content="{SITE}">', f'content="{SITE}{code}/">')
    head = head.replace(f'<link rel="canonical" href="{SITE}">', f'<link rel="canonical" href="{SITE}{code}/">')
    head = head.replace('content="ko_KR"', f'content="{locale}"')
    head = head.replace('href="favicon.svg"', 'href="../favicon.svg"')
    body = re.sub(r'<section id="en".*?</section>\n?', '', body, flags=re.S)  # 한국어판의 짧은 영어 안내 칸
    body = re.sub(r'<section id="(?:dhband|donghae)".*?</section>\n?(?:<style>@media[^<]*#donghae[^<]*</style>\n?)?', '', body, flags=re.S)  # 동해천하(한국어 게임) 띠·소개 칸은 한국어판에만
    body = body.replace('<section id="hyeong"', open(os.path.join(os.path.dirname(__file__), '..', 'i18n', 'visit.html'), encoding='utf-8').read() + '<section id="hyeong"', 1)  # 외국어판: 철학(#way) 뒤 「찾아오는 길」(미국 지부 주소·시간·연락처)
    body = re.sub(r'<section id="togetherband".*?</section>\n?', '', body, flags=re.S)  # 「전통무예와 함께 걸어온 길」은 한국어판에만(1/2 총재)
    body = body.replace('href="/xmas/"', f'href="/xmas/?lang={code}"')
    body = body.replace('href="/globe/"', f'href="/globe/?lang={code}"')  # 세계 지부 지구본
    body = re.sub(r'href="/hwadam/(#\w+)?"', lambda m: f'href="/hwadam/?lang=en{m.group(1) or ""}"', body)  # 화담서원 방은 한·영 두 말뿐 → 외국어판은 영어로
    miss = []

    def tx(m):
        t = m.group(1); k = t.strip()
        if not re.search('[가-힣]', k): return m.group(0)
        if k in T: return '>' + t.replace(k, T[k]) + '<'
        miss.append(k); return m.group(0)

    def at(m):
        v = m.group(2)
        if not re.search('[가-힣]', v): return m.group(0)
        y = re.match(r'(\d{4})년 (.*)', v)
        if y and y.group(2) in T: return f'{m.group(1)}="{y.group(1)} · {T[y.group(2)]}"'
        if v in T: return f'{m.group(1)}="{T[v]}"'
        if v.endswith(' 영상 미리보기') and v[:-8] in T: return f'{m.group(1)}="{T[v[:-8]]} ({T["영상 미리보기"]})"'
        miss.append(v); return m.group(0)

    parts = re.split(r'(<script.*?</script>|<svg.*?</svg>)', body, flags=re.S)
    for i, p in enumerate(parts):
        if p.startswith('<script'): continue
        p = re.sub(r'>([^<]+)<', tx, p)
        if not p.startswith('<svg'):
            p = re.sub(r'(alt|aria-label|title)="([^"]*)"', at, p)
        parts[i] = p
    body = ''.join(parts)
    body = re.sub(r'(src|poster)="img/', r'\1="../img/', body)
    # 외국에서 거는 전화: 국가번호를 붙인다
    body = body.replace('href="tel:0626818838"', 'href="tel:+82626818838"').replace('>062-681-8838<', '>+82-62-681-8838<')
    return common(head + '<body' + body, code, '../'), miss


def library_count():
    """서재(library/index.html)의 GEN+KIDS 책 수로 첫 화면 「N권」 숫자를 자동으로 맞춘다."""
    lib = os.path.join(ROOT, 'library', 'index.html')
    if not os.path.exists(lib):
        return
    t = open(lib, encoding='utf-8').read(); D = json.JSONDecoder(); n = 0
    for k in ('GEN', 'KIDS'):
        i = t.find(k + '=[')
        if i >= 0:
            n += len(D.raw_decode(t, i + len(k) + 1)[0])
    if not n:
        return
    path = os.path.join(ROOT, 'index.html'); h = open(path, encoding='utf-8').read()
    h2 = re.sub(r'(<span class="libstat"><b>)\d+(<small>권</small>)', r'\g<1>%d\g<2>' % n, h, count=1)
    if h2 != h:
        open(path, 'w', encoding='utf-8').write(h2); print('서재 책 수 →', n)


def main():
    library_count()
    path = os.path.join(ROOT, 'index.html')
    src = strip_i18n(open(path, encoding='utf-8').read())
    allmiss = {}
    for code, *_ in LANGS[1:]:
        T = json.load(open(os.path.join(ROOT, 'i18n', code + '.json'), encoding='utf-8'))
        out, miss = translate(code, T, src)
        os.makedirs(os.path.join(ROOT, code), exist_ok=True)
        open(os.path.join(ROOT, code, 'index.html'), 'w', encoding='utf-8').write(out)
        if miss: allmiss[code] = sorted(set(miss))
    ko = src.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n' + tag(REDIRECT), 1)
    open(path, 'w', encoding='utf-8').write(common(ko, 'ko', ''))
    sm = ['<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">']
    import datetime
    today = datetime.date.today().isoformat()
    for c, *_ in LANGS:
        loc = SITE + ('' if c == 'ko' else c + '/')
        alts = ''.join(f'<xhtml:link rel="alternate" hreflang="{hl}" href="{SITE}{"" if cc == "ko" else cc + "/"}"/>' for cc, _, hl, _, _ in LANGS)
        sm.append(f'<url><loc>{loc}</loc><lastmod>{today}</lastmod>{alts}</url>')
    sm.append(f'<url><loc>{SITE}hwadam/</loc><lastmod>{today}</lastmod></url>')  # 화담서원 대문 방
    sm.append(f'<url><loc>{SITE}xmas/</loc><lastmod>{today}</lastmod></url>')  # 크리스마스 앨범(?lang= 으로 언어 전환)
    sm.append(f'<url><loc>{SITE}library/</loc><lastmod>{today}</lastmod></url>')  # 오디오북 서재
    sm.append('</urlset>')
    open(os.path.join(ROOT, 'sitemap.xml'), 'w', encoding='utf-8').write('\n'.join(sm) + '\n')
    for c, m in allmiss.items():
        print(f'[{c}] 번역 없음 {len(m)}개:', *m[:20], sep='\n  ')
    print('done')


if __name__ == '__main__':
    main()
