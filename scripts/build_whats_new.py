#!/usr/bin/env python3
"""Build each release history and its Atom and JSON feeds."""
from datetime import datetime
import html
import json
import sys
from xml.etree import ElementTree as ET
from journal.layout import BASE, FILES, LANG, MENU, ROOT, draw, icon
from journal.languages import LANGUAGES, pick, translate
from journal.releases import RELEASES
from journal.chapters import POSTERS, tile

TEXT = {
    'intro': ('Every version of Aera since April 2026, and everything each one brought.',
              'Az első alváspontszámtól az offline térképekig. Minden frissítés 2026 áprilisa óta.',
              'Vom ersten Schlafwert bis zur Offlinekarte. Alle Updates seit April 2026.'),
    'feed': ('Follow via Atom', 'Atom-hírcsatorna', 'Atom-Feed'),
    'earlier': ('All versions', 'Verziók', 'Versionen'),
    'filter': ('Search updates', 'Keresés a frissítésekben', 'Updates durchsuchen'),
    'reset': ('Clear search', 'Keresés törlése', 'Suche löschen'),
    'empty': ('No update matches that search.', 'Nincs ilyen frissítés.', 'Keine passenden Updates.'),
    'permalink': ('Link to Aera', 'Közvetlen link · Aera', 'Link zu Aera'),
    'next': ('What would you like to see next?', 'Te minek örülnél legközelebb?', 'Was wünschst du dir als Nächstes?'),
    'results': ('Matching updates', 'Találatok', 'Gefundene Updates'),
    'whole': ('All {n} changes in {version}', 'A {version} összes változása ({n})', 'Alle {n} Änderungen in {version}'),
    'more': ('{n} more changes in {version}', 'A {version} további {n} változása', '{n} weitere Änderungen in {version}'),
    'today': ('Pictures show Aera as it looks today.', 'A képek a mai Aerát mutatják.', 'Die Bilder zeigen Aera, wie es heute aussieht.'),
    'machine': ('Updates as JSON', 'Frissítések JSON-ban', 'Updates als JSON'),
}
MONTHS = {
    'en': 'January February March April May June July August September October November December',
    'hu': 'január február március április május június július augusztus szeptember október november december',
    'de': 'Januar Februar März April Mai Juni Juli August September Oktober November Dezember',
}


def tell(words, lang):
    """A version's words in one language. English is written in releases.py; the others are looked up by it."""
    if lang == 'en':
        return words
    return {'name':translate(words['name'],lang,'updates'), 'line':translate(words['line'],lang,'updates'),
            'first':translate(words['first'],lang,'updates'), 'all':translate(words['all'],lang,'updates')}


def date_label(stamp, lang):
    date = datetime.fromisoformat(stamp[:10])
    months = MONTHS[lang] if lang in LANG else translate(MONTHS['en'],lang)
    m = months.split()[date.month-1]
    d, y = date.day, date.year
    if lang in ('es','pt-BR','pt-PT'):
        return f'{d} de {m} de {y}'
    if lang == 'ja':
        return f'{y}年{m}{d}日'
    if lang == 'zh-Hant':
        return f'{y} 年 {date.month} 月 {d} 日'
    if lang == 'fr' and d == 1:
        return f'1er {m} {y}'
    return {'en': f'{m} {d}, {y}', 'hu': f'{y}. {m} {d}.',
            'de': f'{d}. {m} {y}'}.get(lang, f'{d} {m} {y}')


def feeds(lang, title, rows):
    dest = ROOT / 'updates'
    dest.mkdir(exist_ok=True)
    (dest / f'{lang.lower()}.json').write_text(json.dumps(rows, ensure_ascii=False, indent=2)+'\n')
    feed = ET.Element('feed', xmlns='http://www.w3.org/2005/Atom', attrib={'xml:lang':lang})
    base = BASE + FILES['log'][lang]
    ET.SubElement(feed, 'id').text = base
    ET.SubElement(feed, 'title').text = title
    ET.SubElement(feed, 'updated').text = rows[0]['published']
    ET.SubElement(ET.SubElement(feed, 'author'), 'name').text = 'Aera'
    ET.SubElement(feed, 'link', rel='self', type='application/atom+xml', href=f'{BASE}/updates/{lang.lower()}.xml')
    ET.SubElement(feed, 'link', rel='alternate', href=base)
    for row in rows:
        entry = ET.SubElement(feed, 'entry')
        ET.SubElement(entry, 'id').text = row['url']
        ET.SubElement(entry, 'title').text = f"Aera {row['version']} · {row['title']}"
        ET.SubElement(entry, 'link', href=row['url'])
        for key in ('updated','published'):
            ET.SubElement(entry, key).text = row['published']
        ET.SubElement(entry, 'summary').text = '\n\n'.join(row['changes'])
    ET.indent(feed)
    ET.ElementTree(feed).write(dest/f'{lang.lower()}.xml', encoding='utf-8', xml_declaration=True)


def said(what, detail, lang):
    """One change as a sentence, for the feeds."""
    if not detail:
        return what
    if lang in ('ja','zh-Hant'):
        return what + ('' if what.endswith(('？','！','。')) else '。') + detail
    return what + (' ' if what.endswith(('?','.','!')) else '. ') + detail


def areas(rows):
    return '<div class="areas">' + ''.join(
        f'<section><h3>{html.escape(area)}</h3><ul>' + ''.join(f'<li><b>{html.escape(what)}</b> {html.escape(detail)}</li>' for what, detail in lines) + '</ul></section>'
        for area, lines in rows) + '</div>'


def story(row, words, lang, t):
    key, version = row['url'].split('#')[1], row['version']
    day = date_label(row['published'],lang)
    poster = POSTERS.get(version,{'art':'plain','shape':'slim'})
    big = poster['shape'] in ('big','wide')
    number = f'<b class="number" aria-hidden="true">{version}</b>'
    header = (f'<header><a class="permalink" href="#{key}" aria-label="{t["permalink"]} {version} · {day}">Aera {version}<time datetime="{row["published"][:10]}">{day}</time>{icon("link",16)}</a>'
              f'<h2 id="n-{key}">{html.escape(words["name"])}</h2><p>{html.escape(words["line"])}</p></header>')
    first = ''
    if words['first']:
        shots = poster.get('tiles') or ()
        first = f'<div class="first{" shown" if shots else ""}">' + ''.join(
            f'<section>{tile(lang,*shots[i]) if shots else ""}<h3>{html.escape(what)}</h3><p>{html.escape(detail)}</p></section>'
            for i,(what,detail) in enumerate(words['first'])) + '</div>'
    count = sum(len(lines) for _,lines in words['all'])
    whole = ''
    if count and poster['shape']=='small':
        whole = areas(words['all']) + tile(lang,*poster['tiles'][0])
    elif count:
        label = t['more' if words['first'] else 'whole'].format(n=count,version=version)
        whole = f'<details class="whole"{" open" if row["latest"] else ""}><summary>{label}</summary>{areas(words["all"])}</details>'
    top = f'<div class="poster">{number}{poster["hands"](lang)}</div>' if big else ''
    return f'''<article class="release {poster['shape']} {poster['art']}" id="{key}" aria-labelledby="n-{key}">{top}
  <div class="ground"><div class="column">{'' if big else number}{header}{first}{whole}</div></div>
</article>'''


def build(lang):
    t = {k:pick(v,lang) for k,v in TEXT.items()}
    urls = FILES['log']
    title = MENU[lang][2] + (' · Versionsverlauf' if lang == 'de' else ' · Aera')
    rows, stories = [], []
    for version, stamp, _, words in RELEASES:
        words = tell(words,lang)
        key = 'v'+version.replace('.','-')
        changes = [words['line']] + [said(what,detail,lang) for what,detail in (*words['first'],*(line for _,lines in words['all'] for line in lines))]
        row = dict(version=version, published=stamp, title=words['name'], changes=changes, url=BASE+urls[lang]+'#'+key)
        rows.append(row)
        stories.append(story({**row,'latest':len(rows)==1},words,lang,t))
    feeds(lang,title,rows)
    schema = {'@type':'CollectionPage', 'dateModified':rows[0]['published'],
              'mainEntity':{'@type':'ItemList','numberOfItems':len(rows),'itemListOrder':'https://schema.org/ItemListOrderDescending',
                            'itemListElement':[{'@type':'ListItem','position':j,'name':f"Aera {r['version']} · {r['title']}",'url':r['url']} for j,r in enumerate(rows,1)]}}
    jumps = ''.join(f'<a href="#{r["url"].split("#")[1]}">{r["version"]}</a>' for r in rows)
    content=f'''<div class="column release-tools" id="releases">
  <div><h1>{MENU[lang][2]}</h1><p>{html.escape(t['intro'])}</p></div>
  <label class="find needs-js">{icon('search')}<input type="search" aria-label="{t['filter']}" placeholder="{t['filter']}" aria-controls="releases-list"></label>
</div>
<nav class="rail" aria-label="{t['earlier']}"><div class="column">{jumps}</div></nav>
<span class="sr-copy" role="status" id="found" data-label="{t['results']}"></span>
<div class="column"><div class="tip" id="empty" hidden><span>{t['empty']}</span><button class="read" type="button">{t['reset']}</button></div></div>
<div id="releases-list">
{''.join(stories)}
</div>
<div class="column signature">
  <p class="quiet">{html.escape(t['today'])}</p>
  <a class="read" href="{FILES['board'][lang]}">{t['next']}{icon('arrow',18)}</a>
  <div><a href="updates/{lang.lower()}.xml">{icon('rss',17)}{t['feed']}</a><a href="updates/{lang.lower()}.json">{t['machine']}</a></div>
</div>'''
    head = f'<link rel="alternate" type="application/json" title="Aera · {t["machine"]}" href="{BASE}/updates/{lang.lower()}.json">\n<link rel="stylesheet" href="assets/journal/versions.css">'
    draw('log',lang,title,f'Aera {rows[0]["version"]}. '+t['intro'],None,'',content,schema=schema,head=head,script='versions')


if __name__ == '__main__':
    for lang in sys.argv[1:] or LANGUAGES:
        build(lang)
