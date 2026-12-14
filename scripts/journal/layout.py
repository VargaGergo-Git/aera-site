"""Inner pages share Aera's real home navigation, colour picker and App Store dialog."""
from html import escape
import json
import re

from .languages import BASE, FILES, HOME, LANG, MENU, ROOT, pickers
from .covers import ART, image_tags

PATHS = {
    'arrow': 'M4 12h16m-7-7 7 7-7 7',
    'plane': 'M21 3 3 10l8 3 3 8zM11 13 21 3',
    'sprout': 'M12 21v-7C4 15 3 11 3 7c5 0 9 2 9 7Zm0-3c0-5 4-8 9-8 0 5-2 9-9 8Z',
    'leaf': 'M5 18C-1 6 14 7 20 3c1 10-1 20-13 16m-4 3L15 10',
    'bubbles': 'M14 13a8 8 0 0 1-7 2l-4 2 .9-4C-1 5 9-1 15 5a6 6 0 0 1-1 8Zm-3 5a7 7 0 0 0 6 1l4 2-1-4a6 6 0 0 0-1-8',
    'search': 'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM16 16l5 5',
    'link': 'm10 13.9 4-4M7.5 10l-3.3 3.3a4.6 4.6 0 1 0 6.5 6.5l3.3-3.3M10 7.5l3.3-3.3a4.6 4.6 0 0 1 6.5 6.5L16.5 14',
    'rss': 'M5 4a15 15 0 0 1 15 15M5 10a9 9 0 0 1 9 9m-6 0a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z',
    'mountains': 'M2 19 9 5l7 14H2Zm11-8 3-5 6 13h-6M6 12l3 2 3-2',
    'note': 'M19 11v7a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3h7M8 16l1-4 9-9a2 2 0 0 1 3 3l-9 9-4 1Z',
    'mail': 'M3 7q0-2 2-2h14q2 0 2 2v10q0 2-2 2H5q-2 0-2-2V7Zm1 0 8 6 8-6',
    'close': 'm6 6 12 12M6 18 18 6',
    'up': 'm6 15 6-6 6 6',
    'down': 'M12 3v17m-7-7 7 7 7-7',
    'clock': 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2',
    'book': 'M12 6C8 3 5 4 2 5v14c3-1 6-2 10 1 4-3 7-2 10-1V5c-3-1-6-2-10 1Zm0 0v14',
    'pin': 'M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
    'layer': 'm2 8 10-5 10 5-10 5Zm0 4 10 5 10-5M2 16l10 5 10-5',
    'heart': 'M12 21 4 13C-2 5 7 0 12 7c5-7 14-2 8 6l-8 8ZM5 12h4l2-3 2 6 2-3h4',
    'lock': 'M7 10V8a5 5 0 1 1 10 0v2M5 10h14v9q0 2-2 2H7q-2 0-2-2Zm7 5v2',
    'copy': 'M10 8h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2ZM4 15a2 2 0 0 1-1-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 1',
    'download': 'M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
    'share': 'M12 15V2m-4 4 4-4 4 4M8 9H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2h-2',
    'shuffle': 'M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2c2 0 3-1 4.5-3M14 9c1-2 2-3 4-3h3m-3-3 3 3-3 3',
    'globe': 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18Z',
    'check': 'm5 13 4 4L19 7',
}


def icon(name, size=21):
    return f'<svg aria-hidden="true" width="{size}" height="{size}" viewBox="0 0 24 24"><path d="{PATHS[name]}"/></svg>'


def data(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')


def link(href, label, symbol='arrow'):
    return f'<a class="read" href="{href}">{escape(label)}{icon(symbol,19)}</a>'


def shell(lang, urls, current):
    src = (ROOT / (HOME[lang][1:] or 'index.html')).read_text()

    def take(first, last):
        start = src.index(first)
        return src[start:src.index(last, start) + len(last)]

    def localise(block):
        block = block.replace('href="#top"',f'href="{HOME[lang]}"')
        block = block.replace('href="#body"',f'href="{HOME[lang]}#body"')
        return pickers(block,lang,urls if len(urls)>1 else HOME)

    header = localise(take('<header class="mast"', '</header>'))
    skip = take('<a class="skip"', '</a>')
    header = header.replace(f'<a href="{current}">',f'<a href="{current}" aria-current="page">')
    foot = localise(take('<footer>', '</footer>'))
    install = take('<dialog id="install"', '</dialog>').replace('href="#free"', f'href="{HOME[lang]}#free"')
    beacon = take('<script defer src="https://static.cloudflareinsights.com/', '</script>')
    theme = take('<link rel="preload" href="assets/home/nunito.', '</script>')
    return src, skip+'\n'+header, foot, install, beacon, theme


def render(page, lang, title, description, heading, intro, content, *, art="lake", extra='', schema=None, script='', head='', alternates=None):
    urls = alternates or FILES[page]
    url = urls[lang]
    path = (url + 'index.html' if url.endswith('/') else url).lstrip('/')
    rel = '../' * path.count('/')
    src, nav, foot, install, beacon, theme = shell(lang,urls,url)
    absolute = BASE + url
    meta = ''
    if page != 'lost':
        alts = {**urls,'x-default':urls['en']} if len(urls)>1 else {}
        meta = f'<link rel="canonical" href="{absolute}">\n' + ''.join(f'<link rel="alternate" hreflang="{code}" href="{BASE}{dest}">\n' for code,dest in alts.items())
        info = {'@context':'https://schema.org','@type':'WebPage','@id':absolute+'#webpage', 'url':absolute, 'inLanguage':lang, 'name':title,'description':description,'about':{'@id':BASE+'/#app'},'isPartOf':{'@id':BASE+'/#site'},**(schema or {})}
        meta += f'<script type="application/ld+json">{data(info)}</script>'
    version = '?v=5-3' if script=='film' else ''
    js = f'<script defer src="assets/journal/{script}.js{version}"></script>' if script else ''
    scene = ('home/' if art in ('day','night','morning') else 'journal/') + art
    pic = f'''<picture class="panorama" aria-hidden="true">
      <source data-night media="(prefers-color-scheme: dark)" srcset="assets/home/night.webp">
      <img src="assets/{scene}.webp" width="1774" height="887" fetchpriority="high" alt="">
    </picture>'''
    birds = re.search(r'<svg class="swifts".*?</svg>', src, re.S)[0]
    vista = f'''  <div class="vista">
    {pic}
    {birds}
    <div class="wrap vista-copy">
      <h1>{heading}</h1>
      <p>{escape(intro)}</p>{(chr(10) + '      ' + extra) if extra else ''}
    </div>
  </div>
''' if heading else ''
    preview = image_tags(page,lang) if page in ART else '\n'.join(re.findall(r'<meta property="og:(?:image[^"]*|locale)"[^>]+>',src))
    doc = f'''<!doctype html>
<html lang="{lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="aera-site" content="2026-12">
<title>{escape(title)}</title>
<meta name="description" content="{escape(description)}">
<meta name="robots" content="{'noindex' if page=='lost' else 'index, follow, max-image-preview:large'}">
<meta name="apple-itunes-app" content="app-id=6762456252">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Aera">
<meta property="og:title" content="{escape(title)}">
<meta property="og:description" content="{escape(description)}">
<meta property="og:url" content="{absolute}">
{preview}
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="assets/icon-180.png">
<link rel="apple-touch-icon" href="assets/icon-180.png">
{meta}
<link rel="alternate" type="application/atom+xml" title="Aera · {MENU[lang][2]}" href="{BASE}/updates/{lang.lower()}.xml">
{head}
{beacon}
{theme}
<link rel="stylesheet" href="assets/home/shell.css">
<link rel="stylesheet" href="assets/home/site.css">
<link rel="stylesheet" href="assets/journal/journal.css">
<script defer src="assets/home/shell.js"></script>
{js}
</head>
<body class="journal {page}" id="top">
{nav}
<main id="body">
{vista}{content}
</main>
{foot}
{install}
</body>
</html>
'''
    if page=='lost':
        rel='/'
    doc = re.sub(r'((?:href|src|srcset|poster)=")(?:assets/)', rf'\1{rel}assets/', doc)
    return ROOT / path, doc


def draw(*args, **kwargs):
    path, doc = render(*args, **kwargs)
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(doc)
