"""Refresh Guides from the public questions. Rebuild discovery after changing the collection."""
from html import unescape
import re
from journal.layout import BASE, LANG, ROOT
from journal.languages import LANGUAGES, kit
from journal.reading import collection

INTRO = (
    'Start with a question about last night, your next run or what your watch actually measured. Each guide takes you through the evidence.',
    'Mit mért az órád az éjjel? Hogyan tervezz futóútvonalat? Válassz egy kérdést, és nézd meg, mit mutatnak az adatok.',
    'Was hat deine Uhr letzte Nacht gemessen? Wie planst du deine nächste Laufstrecke? Wähle eine Frage und schau dir die Belege an.',
)
HEADINGS = (('Sleep','Alvás','Schlaf'), ('Heart and health','Szív és egészség','Herz und Gesundheit'),
            ('Training','Edzés','Training'), ('Apps and devices','Appok és eszközök','Apps und Geräte'))
SECTIONS = (
    ('how-much-sleep-do-i-need','what-is-a-good-sleep-score','should-i-run-after-bad-sleep','alcohol-sleep-heart-rate-apple-watch'),
    ('apple-watch-hrv-normal-range','apple-watch-resting-heart-rate','biological-age-apple-watch','apple-watch-hypertension-notification','blood-pressure-log-for-your-doctor'),
    ('plan-a-running-route','zone-2-heart-rate-running','apple-watch-vo2-max','replay-a-garmin-run-in-3d','flyover'),
    ('aera-with-garmin-oura-whoop','garmin-data-on-iphone-explained','apple-watch-sleep-and-training-without-a-subscription','bevel-athlytic-or-aera','apple-health-age-vs-aera','biological-age-apps-iphone','run-replay-apps-3d-iphone'),
)


def read(path):
    s = path.read_text()
    lang = re.search(r'<html lang="([^"]+)"',s)[1]
    title = unescape(re.sub(r'<[^>]+>','',re.search(r'<h1>(.*?)</h1>',s,re.S)[1])).strip()
    desc = unescape(re.search(r'<meta name="description" content="([^"]*)"',s)[1])
    url = re.search(r'<link rel="canonical" href="([^"]+)"',s)[1].removeprefix(BASE)
    english = re.search(r'<link rel="alternate" hreflang="en" href="([^"]+)"',s)
    slug = english[1].rsplit('/',1)[1].removesuffix('.html') if english else path.stem
    return lang,(slug,url,title,desc,'')


def main():
    pages = [read(p) for p in sorted((ROOT/'guides').glob('*.html')) if p.name!='index.html']
    for lang in LANGUAGES:
        items = {row[0]:row for code,row in pages if code==lang}
        groups = [[('',[items[slug] for slug in section if slug in items])] for section in SECTIONS]
        if set(items) != {slug for group in SECTIONS for slug in group} or len(items)!=sum(code==lang for code,_ in pages):
            raise ValueError(f'Check the guide topics for {lang} before publishing')
        intro = INTRO[LANG.index(lang)] if lang in LANG else kit(lang)(INTRO[0])
        collection('guides',lang,intro,HEADINGS,groups,SECTIONS[:3])


if __name__ == '__main__':
    main()
