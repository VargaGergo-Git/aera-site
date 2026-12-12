"""Refresh article navigation from the localized home, preserving the text, figures and sources."""
from html import escape
import re
import sys
from journal.layout import BASE, FILES, ROOT, icon, shell
from journal.languages import LANGUAGES, kit
from journal.covers import cover, image_tags


def sharing(head, lang, editions):
    topic = editions['en']
    url, _ = cover(topic, lang)
    head = re.sub(r'<meta property="og:(?:url|site_name|locale[^"]*|image[^"]*)"[^>]*>\n?', '', head)
    info = f'''<meta property="og:site_name" content="Aera">
<meta property="og:url" content="{BASE}{editions[lang]}">
{image_tags(topic,lang)}
'''
    head = head.replace('<meta name="twitter:card"', info+'<meta name="twitter:card"')
    # Keep secondary article photos, publication dates and source records as written.
    head, count = re.subn(r'("image"\s*:\s*(?:\[\s*)?")[^"]+"', rf'\g<1>{url}"', head)
    if not count:
        head = re.sub(r'"@type"\s*:\s*"(?:Article|WebApplication)"', rf'\g<0>,"image":"{url}"',head,count=1)
    return head


def render(path):
    doc = path.read_text()
    lang = re.search(r'<html lang="([^"]+)"', doc)[1]
    rel = '../' * (len(path.relative_to(ROOT).parts) - 1)
    group = path.relative_to(ROOT).parts[0]
    section = 'guides' if group == 'guides' else 'learn'
    editions = FILES[section].copy()
    for code, address in re.findall(r'<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"', doc):
        if code in LANGUAGES:
            editions[code] = address.removeprefix(BASE)
    _, nav, foot, install, _, theme = shell(lang, editions, FILES[section][lang])
    t = kit(lang)
    root = lambda s: s.replace('"assets/', '"' + rel + 'assets/')
    head, body = doc.split('</head>', 1)
    head = head.split('<!--reader-->')[0].rstrip()
    head = sharing(head,lang,editions)
    main = re.search(r'<main\b.*?</main>', body, re.S)[0]
    _, tail = body.rsplit('<!--/reader-->', 1)
    tail = tail.split('</body>')[0].strip()
    if group == 'learn':
        toc = re.search(r'<aside class="toc"[^>]*><p>(.*?)</p>(<ol>.*?</ol>)</aside>',main,re.S)
        jump = f'<details class="chapter-jump"><summary>{toc[1]}</summary>{toc[2]}</details>'
        main = re.sub(r'\n?<details class="chapter-jump">.*?</details>', '', main, flags=re.S)
        main = main.replace('<section class="chapter"', jump + '\n<section class="chapter"', 1)
    return f'''{head}
<!--reader-->
{root(theme)}
<link rel="stylesheet" href="{rel}assets/home/shell.css">
<link rel="stylesheet" href="{rel}assets/reading/paper.css">
<script defer src="{rel}assets/home/shell.js"></script>
<script defer src="{rel}assets/reading/share.js"></script>
</head>
<body class="reading-page" id="top">
{root(nav)}
{main}
{root(foot)}
{root(install)}
<template id="share-link">
  <span class="share-link">
    <button type="button" data-share="{escape(t('Share link'))}" data-copy="{escape(t('Copy link'))}">{icon('share',20)}{icon('link',20)}</button>
    <span role="status" data-copied="{escape(t('Copied'))}"></span>
    <input type="text" aria-label="{escape(t('Copy link'))}" readonly hidden>
  </span>
</template>
<!--/reader-->
{tail}
</body>
</html>
'''


def build(files):
    changed = 0
    for path in files:
        result = render(path)
        if path.read_text() != result:
            path.write_text(result)
            changed += 1
    print(f'{changed} reading pages updated')


if __name__ == '__main__':
    files = [ROOT / name for name in sys.argv[1:]]
    build(files or [p for d in ('learn', 'guides', 'notes', 'tools') for p in (ROOT / d).rglob('*.html')
                    if p.name != 'index.html'])
