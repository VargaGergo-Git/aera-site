"""Generate the searchable, shareable support directory and its public answers."""
from html import escape
from journal.layout import BASE, FILES, LANG, draw, icon, link
from journal.languages import LANGUAGES, pick, translate
from journal.help import HEADER, LINKS, GROUPS

MAIL = 'mailto:Aerahealthapp@gmail.com?subject=Aera'


def render(lang):
    title, heading, intro, write, idea, find, placeholder, empty, stuck, advice, description = HEADER[lang] if lang in LANG else translate(HEADER['en'],lang)
    contact = f'<a class="action" href="{MAIL}">{icon("mail")}{write}</a>'
    extra = f'<div class="vista-actions">{contact}{link(FILES["board"][lang], idea)}</div>'
    entries = []
    sections = ''
    menu = ''
    for symbol, titles, questions in GROUPS:
        group = pick(titles,lang)
        menu += f'<a href="#help-{symbol}"><span>{icon(symbol,22)}</span>{group}</a>'
        sections += f'<section class="topic" id="help-{symbol}"><h3>{group}</h3>'
        for slug, read, *localized in questions:
            q, a = pick(localized,lang)
            entries.append({'@type':'Question', '@id':BASE + FILES['support'][lang] + '#' + slug, 'name':q, 'acceptedAnswer':{'@type':'Answer', 'text':a}})
            detail = ''
            if read:
                dest, *labels = LINKS[read]
                dest = dest if dest.startswith('https:') else FILES['learn'][lang] + dest
                detail = link(dest,pick(labels,lang))
            sections += f'<details id="{slug}"><summary>{escape(q)}</summary><p>{escape(a)}</p>{detail}</details>\n'
        sections += '</section>'
    body = f'''
  <div class="page-sheet">
    <div class="column">
      <div class="preamble">
        <h2>{find}</h2>
        <label class="find needs-js">{icon("search")}<input type="search" aria-label="{find}" placeholder="{placeholder}" autocomplete="off"></label>
      </div>
      <div class="directory">
        <div role="navigation" class="topics" aria-label="{title}">{menu}</div>
        <div class="answers">{sections}<p role="status" hidden>{empty}</p></div>
      </div>
      <section class="prompts"><div><h2>{stuck}</h2><p>{advice}</p></div>
        <div class="ledger"><a href="{MAIL}">{icon("mail",24)}{write}{icon("arrow")}</a>
        <a href="{FILES["board"][lang]}">{icon("sprout",24)}{idea}{icon("arrow")}</a></div>
      </section>
    </div>
  </div>'''
    draw('support', lang, title + ' | Aera', description, heading, intro, body, art='hut', extra=extra,
         schema={'@type':'FAQPage', 'mainEntity':entries}, script='answers',
         head='<link rel="stylesheet" href="assets/journal/answers.css">')


if __name__ == '__main__':
    for code in LANGUAGES:
        render(code)
