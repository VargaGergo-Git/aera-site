"""Build the translated front doors from the English homepage. Every phrase must have a translation."""
from html import escape, unescape
import json
import re

from build_home import get_page
from journal.languages import BASE, FILES, HOME, HRV, LANG, LANGUAGES, REGIONS, ROOT, alternates, messages, pickers, translate

WORDS = frozenset('title alt aria-label aria-description aria-valuetext placeholder data-need data-asleep data-first data-second data-history data-link data-note data-pause data-play data-reset data-title'.split())
META = frozenset('description og:title og:description og:image:alt twitter:title twitter:description twitter:image:alt'.split())
ELEMENTS = re.compile(r'''<!--.*?-->|<script\b.*?</script>|<style\b.*?</style>|<details class="language".*?</details>|<h1>Aera knows.*?</h1>|<(?:[^<>"']|"[^"]*"|'[^']*')*>|[^<]+''',re.S)
ATTR = re.compile(r'''([:\w-]+)=(["'])(.*?)\2''',re.S)
KEEP = frozenset(('Stanley Park Seawall', 'Vancouver', 'Apple Maps', 'Aera', 'Flyover', 'Aera Premium','App Store','Apple Health','Apple Watch','ms','GPX','m','km','Strava','OpenStreetMap','YouTube','ODbL','© Provincia Autonoma di Bolzano','CC BY 4.0','Copernicus','© Provincia Autonoma di Bolzano,','Gergő Varga'))


def localise_markup(source, words):
    def phrase(text):
        key = unescape(text.strip())
        if key in KEEP or not re.search('[a-zA-Z°F]',key) or key.startswith(('https://','Terrain produced using Copernicus','The organisations in charge of the Copernicus','Aerahealthapp@')):
            return text
        return text.replace(text.strip(), escape(words[key], quote=False))

    def part(match):
        tag = match[0]
        if tag[0] != '<':
            return phrase(tag)
        if tag.startswith(('<script','<style','<!--','<details class="language"')):
            return tag
        if tag.startswith('<h1>Aera knows'):
            heading = words[tag[4:-5]]
            if re.findall('<[^>]+>',heading) != ['<br>', '<span>', '</span>']:
                raise ValueError(heading)
            return '<h1>'+heading+'</h1>'
        meta = re.search(r'(?:name|property)="([^"]+)"',tag) if tag.startswith('<meta ') else None

        def attr(a):
            k,q,v = a.groups()
            if k in WORDS or (k=='content' and meta and meta[1] in META):
                return k+'='+q+phrase(v).replace('"','&quot;')+q
            return a[0]
        return ATTR.sub(attr,tag)
    return ELEMENTS.sub(part,source)


def store(lang):
    country = '' if lang == 'en' else REGIONS[lang].split('_')[1].lower()+'/'
    return f'https://apps.apple.com/{country}app/id6762456252'


def downloads(lang):
    code = lang.lower()
    for place in ('hero','nav','closing','planner','flyover'):
        path = ROOT / 'get' / place / code
        path.mkdir(parents=True,exist_ok=True)
        page = get_page(store(lang),lang,f'site-{place}-{code}')
        if lang not in LANG:
            page = localise_markup(page,messages(lang,'journal'))
        (path/'index.html').write_text(page)


def vital_names(doc, lang):
    labels = iter(translate(('Heart rate variability','Resting heart rate','Breathing','Blood oxygen','Wrist temperature'),lang,'home'))
    def label(match):
        full = next(labels)
        short = re.search(r'<span class="gauge"></span><span>(.*?)</span>',match[0])[1]
        if short == full:
            return match[0]
        return match[0].replace('class="vital"', f'class="vital" aria-description="{escape(full)}"')
    return re.sub(r'<button type="button" class="vital".+?</button>',label,doc,flags=re.S)


def replay(doc, code):
    clip = json.loads((ROOT / 'scripts/seawall.json').read_text())[code]
    samples = clip['samples']
    _, seconds, pulse = next(row for row in reversed(samples) if row[0] <= 147)
    doc = re.sub(r'seawall-en[-a-f0-9]*\.mp4', clip['file'], doc)
    doc = re.sub(r'data-samples="[^"]+"', 'data-samples="'+json.dumps(samples,separators=(',',':'))+'"', doc)
    doc = re.sub(r'(<span>Pace</span> <b>)[^<]+', rf'\g<1>5:{seconds:02}', doc)
    return re.sub(r'(<span>Heart rate</span> <b>)\d+', rf'\g<1>{pulse}', doc)


def front(source, lang):
    code = lang.lower()
    source = replay(source, code)
    doc = re.sub(r'class="vital" aria-description="[^"]+"', 'class="vital"',source)
    if lang != 'en':
        doc = localise_markup(doc, messages(lang))
        doc = doc.replace('assets/screens/en/',f'assets/screens/{code}/')
        doc = doc.replace('<html lang="en">',f'<html lang="{lang}">')
        for table in (HRV, *FILES.values()):
            if lang not in table:
                continue
            doc = doc.replace('href="'+table['en']+'"','href="'+table[lang]+'"')
        for page in ('support','terms','privacy'):
            doc = doc.replace("'"+FILES[page]['en'][1:], "'"+FILES[page][lang][1:])
        doc = re.sub(r'((?:href|data-article)=")/learn/([^"/]+\.html)"',rf'\g<1>{FILES["learn"][lang]}\2"',doc)
        doc = re.sub(r'(/get/(?:nav|hero|closing)/)en/',rf'\g<1>{code}/',doc)
        doc = doc.replace(store('en'),store(lang)).replace('-en&amp;mt=8','-'+code+'&amp;mt=8')
        doc = doc.replace('assets/home/store-en.svg',f'assets/home/store-{code}.svg').replace('assets/qr-en.svg',f'assets/qr-{code}.svg')
        doc = doc.replace('/updates/en.xml',f'/updates/{code}.xml')
        doc = doc.replace(f'<meta property="og:url" content="{BASE}/">',f'<meta property="og:url" content="{BASE}{HOME[lang]}">')
        doc = doc.replace(f'<link rel="canonical" href="{BASE}/">',f'<link rel="canonical" href="{BASE}{HOME[lang]}">')
        doc = doc.replace('assets/og-en.jpg',f'assets/og-{code}.jpg')
        if lang in ('ja','zh-Hant'):
            start, rest = doc.split('<dialog id="credits"',1)
            credits, end = rest.split('</dialog>',1)
            credits = credits.replace('</a>.</p>','</a>。</p>').replace('</a>·','</a> ·').replace('行い、 <a','行い、<a')
            doc = start+'<dialog id="credits"'+credits+'</dialog>'+end
            if lang == 'zh-Hant':
                doc = re.sub(r'(<text y="23">[^<]+</text>) (<text class="younger" y="49">[^<]+</text>)', r'\2 \1', doc)
        else:
            doc = re.sub(r'data-breath="(\d+)\.',r'data-breath="\1,', doc)
    og = f'<meta property="og:locale" content="{REGIONS[lang]}">\n'
    og += ''.join(f'<meta property="og:locale:alternate" content="{region}">\n' for l,region in REGIONS.items() if l != lang)
    doc = re.sub(r'(?:<meta property="og:locale[^>]*>\n)+',og,doc)
    doc = re.sub(r'(?:<link rel="alternate" hreflang="[^>]*>\n)+',alternates(HOME),doc)
    return vital_names(pickers(doc,lang,HOME),lang)


if __name__ == '__main__':
    from build_discovery import home
    source = (ROOT/'index.html').read_text()
    for lang in LANGUAGES:
        target = ROOT/(HOME[lang][1:] or 'index.html')
        target.write_text(home(lang,front(source,lang)))
        downloads(lang)
