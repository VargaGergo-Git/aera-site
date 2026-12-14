"""Public reading indexes. All destinations, titles and reading times are in the initial response."""
from html import escape
from itertools import groupby
from build_whats_new import date_label
from .layout import BASE, FILES, ROOT, draw, icon, link
from .languages import DISTANCE, HOME, HRV, LANG, LANGUAGES, kit, pick

TEXT = {
    'start': ('Three to start', 'Három olvasnivaló', 'Drei zum Einstieg'),
    'mix': ('Shuffle', 'Keverés', 'Mischen'),
    'more': ('All articles', 'Minden cikk', 'Alle Artikel'),
    'results': ('Results', 'Találatok', 'Ergebnisse'),
    'guide': ('All guides', 'Minden útmutató', 'Alle Anleitungen'),
    'topics': ('Browse by topic', 'Témakörök', 'Themen'),
    'find': ('Search this collection', 'Keresés a cikkekben', 'Hier suchen'),
    'none': ('No matches. Try a shorter word.', 'Nincs találat. Próbálj rövidebb szót.', 'Keine Treffer. Versuch ein kürzeres Wort.'),
    'langs': ('Languages', 'Nyelvek', 'Sprachen'),
    'learn': ('Learn', 'Tudástár', 'Wissen'),
    'guides': ('Practical guides', 'Útmutatók', 'Anleitungen'),
    'notes': ('Field notes', 'Jegyzetek', 'Notizen'),
    'tools': ('Free calculators', 'Ingyenes kalkulátorok', 'Kostenlose Rechner'),
    'hrv': ('Your HRV range', 'A saját HRV-tartományod', 'Dein HRV-Bereich'),
    'distance': ('How far will I run?', 'Milyen messzire futok?', 'Wie weit laufe ich?'),
    'note': ('General information only. For medical advice, speak to a healthcare professional.', 'Általános tájékoztatás. Ha orvosi tanácsra van szükséged, fordulj szakemberhez.', 'Allgemeine Informationen. Für medizinischen Rat wende dich an ärztliches Fachpersonal.'),
}
FILENAMES = ('night','pulse','trail')


def collection(page, lang, intro, headings, groups, picks, notes=()):
    t = {name:pick(words,lang) for name,words in TEXT.items()}
    urls = FILES[page]
    heading = t[page]
    title = heading + ' | Aera'
    extra = f'<div class="vista-actions"><a class="action" href="#browse">{icon("search")}{t["find"]}</a>{link("#languages",t["langs"],"globe")}</div>'
    all_items = []
    sections = ''
    jumps = ''
    by_slug = {}
    for j,(labels,topics) in enumerate(zip(headings,groups),1):
        block = kit(lang)(labels[0]) if page=='guides' and lang not in LANG else pick(labels,lang)
        section = f'part-{j}'
        jumps += f'<a href="#{section}">{escape(block)}</a>'
        sections += f'<section class="books" id="{section}" aria-labelledby="{section}-h"><h3 id="{section}-h">{escape(block)}</h3><div>'
        for topic,rows in topics:
            if not rows:
                continue
            sections += '<div class="subject">'
            if topic:
                sections += f'<h4>{escape(topic)}</h4>'
            for slug,url,name,detail,meta in rows:
                by_slug[slug] = url, name, detail if page=='learn' else name, meta
                all_items.append({'@type':'ListItem','position':len(all_items)+1,'name':name,'url':BASE+url})
                info = f'<small>{escape(meta)}</small>' if meta else ''
                sections += f'<a class="entry" data-slug="{slug}" href="{url}"><span><strong>{escape(name)}</strong><span>{escape(detail)}</span></span>{info}{icon("arrow")}</a>\n'
            sections += '</div>'
        sections += '</div></section>'
    starters = ''
    for art,slides in zip(FILENAMES,picks):
        slugs = [s for s in slides if s in by_slug]
        url,name,q,meta = by_slug[slugs[0]]
        starters += f'''
        <a class="pick" data-picks="{' '.join(slugs)}" href="{url}">
          <img src="assets/journal/{art}-study.svg" width="360" height="166" alt="">
          <span><b>{escape(q)}</b><small>{escape(meta)}</small></span>
        </a>'''
    languages = ''
    for code,dest in urls.items():
        attr = ' aria-current="page"' if code==lang else ''
        languages += f'<a id="{code}" lang="{code}" hreflang="{code}"{attr} href="{dest}">{LANGUAGES[code]}</a>'
    reading = 'guides' if page=='learn' else 'learn'
    archive = ''
    if notes:
        rows = ''
        for day,entries in groupby(notes,key=lambda note:note[0]):
            links = ''.join(f'<a href="{url}"><span>{escape(name)}</span>{icon("arrow",18)}</a>\n' for _,name,url in entries)
            rows += f'<div><time datetime="{day}">{date_label(day,lang)}</time><div>{links}</div></div>\n'
        feed = link('/notes/feed.xml','RSS') if lang=='en' else ''
        archive = f'''        <details id="field-notes">
          <summary><span>{t["notes"]} <small>{len(notes)}</small></span></summary>
          {rows}{feed}
        </details>'''
    contents = f'''
  <div class="page-sheet">
    <div class="column">
      <section id="discover">
        <div class="preamble"><h2>{t["start"]}</h2><button class="tag-button needs-js" type="button" id="shuffle">{icon("shuffle",19)}{t["mix"]}</button></div>
        <div class="picks" aria-live="polite" aria-atomic="true">{starters}</div>
      </section>
      <section id="browse">
        <div class="preamble">
          <h2 aria-live="polite"><span id="list-title" data-results="{t["results"]}">{t["more" if page=="learn" else "guide"]}</span> <small id="total">{len(all_items)}</small></h2>
          <label class="find needs-js">{icon("search")}<input type="search" aria-label="{t["find"]}" placeholder="{t["find"]}" autocomplete="off"></label>
        </div>
        <div class="jump-to" role="navigation" aria-label="{t["topics"]}">{jumps}</div>
        {sections}
{archive}
        <p id="no-results" role="status" hidden>{t["none"]}</p>
      </section>
      <section class="language-shelf" id="tools"><h2>{t["tools"]}</h2><div>{link(HRV[lang],t["hrv"])}{link(DISTANCE[lang],t["distance"])}</div></section>
      <div class="tip"><p class="quiet">{t["note"]}</p>{link(FILES[reading][lang],t[reading],"book")}</div>
      <section class="language-shelf" id="languages"><h2>{t["langs"]}</h2><div>{languages}</div></section>
    </div>
  </div>'''
    schema = {'@type':'CollectionPage', 'mainEntity':{'@type':'ItemList','numberOfItems':len(all_items),'itemListElement':all_items},
              'breadcrumb':{'@type':'BreadcrumbList','itemListElement':[
                  {'@type':'ListItem','position':1,'name':'Aera','item':BASE+HOME[lang]},
                  {'@type':'ListItem','position':2,'name':heading,'item':BASE+urls[lang]}]}}
    (ROOT/urls[lang].strip('/')).mkdir(exist_ok=True)
    draw(page,lang,title,intro,heading,intro,contents,extra=extra,art='sketchbook' if page=='learn' else 'lake',
         schema=schema,script='reading',head='<link rel="stylesheet" href="assets/journal/reading.css">',alternates=urls)
    print(urls[lang],len(all_items), 'entries')
