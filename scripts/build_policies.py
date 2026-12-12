"""Refresh the navigation around the policy text maintained directly in each public article."""
from html import escape, unescape
import re
from journal.layout import FILES, ROOT, draw

CONTENTS = {
    'en': 'On this page', 'hu': 'Ezen az oldalon', 'de': 'Auf dieser Seite',
    'es': 'En esta página', 'fr': 'Sur cette page', 'it': 'In questa pagina',
    'ja': 'このページの内容', 'pt-BR': 'Nesta página', 'pt-PT': 'Nesta página',
    'zh-Hant': '本頁內容',
}

def render(page,lang,title,description,updated,article):
    heading = title.split(' · ')[0]
    contents = CONTENTS[lang]
    index = ''.join(f'<li><a href="#{key}">{text}</a></li>' for key,text in re.findall(r'<h[23] id="([^"]+)"[^>]*>(.*?)</h[23]>',article))
    if not index:
        raise ValueError(f'No policy headings on {page} {lang}')
    body = f'''  <div class="page-sheet">
    <div class="column policy">
      <aside aria-label="{contents}">
        <details id="sections">
          <summary>{contents}</summary>
          <ol>{index}</ol>
        </details>
      </aside>
      <article class="policy-text">
{article.strip()}
      </article>
    </div>
  </div>'''
    draw(page,lang,title,description,escape(heading),updated,body,
         art='lake' if page=='privacy' else 'hut',script='policy',
         head='<link rel="stylesheet" href="assets/journal/policy.css">')


if __name__ == '__main__':
    for page in ('privacy','terms'):
        for lang,url in FILES[page].items():
            doc = (ROOT/url[1:]).read_text()
            title = unescape(re.search(r'<title>(.*?)</title>',doc)[1])
            description = unescape(re.search(r'<meta name="description" content="(.*?)"',doc)[1])
            updated = unescape(re.search(r'</h1>\s*<p>(.*?)</p>',doc)[1])
            article = re.search(r'<article class="policy-text">(.*?)</article>',doc,re.S)[1]
            render(page,lang,title,description,updated,article)
