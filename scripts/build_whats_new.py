#!/usr/bin/env python3
"""Build each release history and its Atom and JSON feeds."""
from datetime import datetime
import html
import json
from xml.etree import ElementTree as ET
from journal.layout import BASE, FILES, HOME, LANG, MENU, ROOT, draw, icon, link
from journal.languages import LANGUAGES, pick, translate
from journal.releases import RELEASES
from journal.release_art import dawn, sleep, views, route, replay, play_button

TEXT = {
    'intro': ('From your first sleep score to maps that work offline. Every update since April 2026.',
              'Az első alváspontszámtól az offline térképekig. Minden frissítés 2026 áprilisa óta.',
              'Vom ersten Schlafwert bis zur Offlinekarte. Alle Updates seit April 2026.'),
    'feed': ('Follow via Atom', 'Atom-hírcsatorna', 'Atom-Feed'),
    'earlier': ('All versions', 'Verziók', 'Versionen'),
    'filter': ('Search updates', 'Keresés a frissítésekben', 'Updates durchsuchen'),
    'reset': ('Clear search', 'Keresés törlése', 'Suche löschen'),
    'empty': ('No update matches that search.', 'Nincs ilyen frissítés.', 'Keine passenden Updates.'),
    'permalink': ('Link to Aera', 'Közvetlen link · Aera', 'Link zu Aera'),
    'next': ('What would you like to see next?', 'Te minek örülnél legközelebb?', 'Was wünschst du dir als Nächstes?'),
    'more': ('Also in this update', 'További változások', 'Außerdem in diesem Update'),
    'plan': ('Plan a route', 'Útvonaltervezés', 'Route planen'),
    'results': ('Matching updates', 'Találatok', 'Gefundene Updates'),
    'sleepLink': ('How sleep need works', 'Az alvásigényről', 'So entsteht dein Schlafbedarf'),
    'age': ('Explore body age', 'Fedezd fel a testkort', 'Körperalter entdecken'),
    'machine': ('Updates as JSON', 'Frissítések JSON-ban', 'Updates als JSON'),
}
MONTHS = {
    'en': 'January February March April May June July August September October November December',
    'hu': 'január február március április május június július augusztus szeptember október november december',
    'de': 'Januar Februar März April Mai Juni Juli August September Oktober November Dezember',
}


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


def notes(version, entries, lang, t):
    parts, others = [], []
    for entry in entries:
        if isinstance(entry, tuple):
            heading, change = entry
            extra = ''
            if version == '4.2' and len(parts) == 0:
                extra = link(FILES['learn'][lang]+'how-sleep-need-and-debt-work.html',t['sleepLink'])
            elif version == '4.2' and len(parts) == 2:
                extra = views(lang)
            parts.append(f'<section><h3>{html.escape(heading)}</h3><p>{html.escape(change)}</p>{extra}</section>')
        else:
            others.append(f'<li>{html.escape(entry)}</li>')
    if others:
        label = f'<h3>{t["more"]}</h3>' if parts else ''
        parts.append(f'<div>{label}<ul>{"".join(others)}</ul></div>')
    if version=='2.3':
        parts.append(link(HOME[lang]+'#age',t['age']))
    return '\n'.join(parts)


def story(row, entries, lang, t):
    key = row['url'].split('#')[1]
    version, headline, stamp = row['version'], html.escape(row['title']), row['published']
    date = f'<time datetime="{stamp[:10]}">{date_label(stamp,lang)}</time>'
    byline = f'<a class="permalink" href="#{key}" aria-label="{date_label(stamp,lang)} · {t["permalink"]} {version}">{date}{icon("link",16)}</a>'
    lead = f'<p>{html.escape(row["changes"][0])}</p>'
    text = notes(version,entries,lang,t)
    if version == '4.2':
        section, sky, art, action = 'night', dawn(), sleep(lang), ''
    elif version == '4.1':
        section, sky, art, action = 'trail', '', route(lang), link(FILES['plan'][lang],t['plan'])
    elif version == '4.0':
        section, sky, art, action = 'fly', '', replay(lang), play_button(lang)
    else:
        return f'''<article class="release brief column" id="{key}" aria-labelledby="n-{key}">
  <header><a class="permalink" href="#{key}" aria-label="{t['permalink']} {version}">Aera {version} {icon('link',16)}</a>{date}</header>
  <div class="prose"><h2 id="n-{key}">{headline}</h2>{lead}{text}</div>
</article>'''
    return f'''<article class="release feature {section}" id="{key}" aria-labelledby="n-{key}">
  <div class="artwork">{sky}
    <div class="column spread">
      <header>{byline}
        <h2 id="n-{key}">Aera <em>{version}</em><span>{headline}</span></h2>
        {lead}{action}
      </header>
      {art}
    </div>
  </div>
  <div class="column prose">{text}</div>
</article>'''


def sentence(item, lang):
    if isinstance(item, str):
        return item
    heading, body = item
    if lang in ('ja','zh-Hant'):
        return heading + ('' if heading.endswith(('？','！','。')) else '。') + body
    return heading + (' ' if heading.endswith(('?', '.', '!')) else '. ') + body


def build(lang):
    t = {k:pick(v,lang) for k,v in TEXT.items()}
    urls = FILES['log']
    title = MENU[lang][2] + (' · Versionsverlauf' if lang == 'de' else ' · Aera')
    rows, stories = [], []
    for version, stamp, _, *copy in RELEASES:
        headline, lead, *entries = pick(copy,lang)
        key = 'v'+version.replace('.','-')
        href = BASE + urls[lang] + '#' + key
        row = dict(version=version, published=stamp, title=headline, changes=[lead]+[sentence(item,lang) for item in entries], url=href)
        rows.append(row)
        stories.append(story(row,entries,lang,t))
    feeds(lang,title,rows)
    schema = {'@type':'CollectionPage', 'dateModified':rows[0]['published'],
              'mainEntity':{'@type':'ItemList','numberOfItems':len(rows),'itemListOrder':'https://schema.org/ItemListOrderDescending',
                            'itemListElement':[{'@type':'ListItem','position':j,'name':f"Aera {r['version']} · {r['title']}",'url':r['url']} for j,r in enumerate(rows,1)]}}
    jumps = ''.join(f'<a href="#{r["url"].split("#")[1]}"><b>{r["version"]}</b>{html.escape(r["title"])}</a>' for r in rows)
    content=f'''<div class="column" id="releases">
  <div class="release-tools">
    <h1>{MENU[lang][2]}</h1>
    <label class="find needs-js">{icon('search')}<input type="search" aria-label="{t['filter']}" placeholder="{t['filter']}" aria-controls="releases-list"></label>
    <details class="archive"><summary>{t['earlier']}{icon('up',17)}</summary>
      <nav class="release-jump" aria-label="{t['earlier']}">{jumps}</nav>
    </details>
  </div>
  <span class="sr-copy" role="status" id="found" data-label="{t['results']}"></span>
  <div class="tip" id="empty" hidden><span>{t['empty']}</span><button class="read" type="button">{t['reset']}</button></div>
</div>
<div id="releases-list">
{''.join(stories)}
</div>
<div class="column signature">
  <a class="read" href="{FILES['board'][lang]}">{t['next']}{icon('arrow',18)}</a>
  <div><a href="updates/{lang.lower()}.xml">{icon('rss',17)}{t['feed']}</a><a href="updates/{lang.lower()}.json">{t['machine']}</a></div>
</div>'''
    head = f'<link rel="alternate" type="application/json" title="Aera · {t["machine"]}" href="{BASE}/updates/{lang.lower()}.json">\n<link rel="stylesheet" href="assets/journal/news.css">'
    draw('log',lang,title,f'Aera {rows[0]["version"]}. '+t['intro'],None,'',content,schema=schema,head=head,script='news')


if __name__ == '__main__':
    for lang in LANGUAGES:
        build(lang)
