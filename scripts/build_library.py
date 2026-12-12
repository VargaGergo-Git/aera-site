"""Write each Learn index from the public article metadata and the app’s reading order."""
from html import unescape
import re
from journal.layout import FILES, LANG, ROOT
from journal.languages import LANGUAGES, messages, pick
from journal.reading import collection
from journal.topics import TOPICS

INTRO = (
    'Why does a good night sometimes feel like a bad one? Explore your sleep, heart and training, with the research behind each number.',
    'Miért ébredsz néha fáradtan egy jó éjszaka után? Olvass az alvásról, a szívedről és az edzésről. Minden cikkben ott vannak a kutatások is.',
    'Warum fühlst du dich nach einer guten Nacht manchmal müde? Entdecke, was die Forschung zu Schlaf, Herz und Training sagt.',
)
HEADINGS = (('The basics','Az alapok','Die Grundlagen'),
            ('How Aera works','Hogyan működik az Aera','So funktioniert Aera'),
            ('Go deeper','Mélyebbre','Tiefer eintauchen'))
PICKS = (
    ('how-much-sleep-you-need','does-afternoon-coffee-affect-sleep','does-camping-reset-your-body-clock','how-your-body-clock-works','how-sleep-need-and-debt-work'),
    ('what-is-heart-rate-variability','how-aera-works-out-your-recovery-score','wrist-temperature-explained','how-a-watch-measures-you','what-resting-heart-rate-says'),
    ('how-many-steps-are-enough','how-long-should-a-taper-be','what-is-heart-drift-on-a-run','how-aera-predicts-your-race-times','how-fitness-trends-work','how-muscle-grows'),
)


def render(lang):
    labels = messages(lang,'articles') if lang not in LANG else None
    groups = []
    for part in (TOPICS[:9], TOPICS[9:15], TOPICS[15:]):
        section = []
        for topics,articles in part:
            rows = []
            for slug,*words in articles:
                url = FILES['learn'][lang] + slug + '.html'
                text = (ROOT / url[1:]).read_text()
                meta = re.search(r'<p class="meta">(.*?)</p>',text,re.S).group(1)
                _,_,minutes,sources = unescape(re.sub('<[^>]+>','',meta)).split('·')
                title, question = labels[slug] if labels else pick(words,lang)
                rows.append((slug,url,title,question,minutes.strip()+' · '+sources.strip()))
            section.append((pick(topics,lang),rows))
        groups.append(section)
    notes = []
    for path in (ROOT/'notes').glob('*.html'):
        doc = path.read_text()
        if path.name=='index.html' or f'<html lang="{lang}"' not in doc:
            continue
        name = unescape(re.search(r'<h1>(.*?)</h1>',doc)[1]).replace('\u00ad','')
        day = re.search(r'"datePublished": ?"([\d-]{10})"',doc)[1]
        notes.append((day,name,'/notes/'+path.name))
    collection('learn',lang,pick(INTRO,lang),HEADINGS,groups,PICKS,sorted(notes,reverse=True))


if __name__ == '__main__':
    for code in LANGUAGES:
        render(code)
