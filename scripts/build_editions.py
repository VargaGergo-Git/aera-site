"""Build the translated front doors from the English one. Every sentence must have a translation."""
from functools import lru_cache
from html import escape, unescape
import json
import re

from build_home import get_page
from journal.languages import BASE, FILES, HOME, HRV, LANG, LANGUAGES, REGIONS, ROOT, alternates, messages, pickers

WORDS = frozenset('title alt aria-label aria-description aria-valuetext placeholder data-caption data-first data-second data-pause data-play'.split())
META = frozenset('description og:title og:description og:image:alt twitter:title twitter:description twitter:image:alt'.split())
ELEMENTS = re.compile(r'''<!--.*?-->|<script\b.*?</script>|<style\b.*?</style>|<details class="language".*?</details>|<(?:[^<>"']|"[^"]*"|'[^']*')*>|[^<]+''',re.S)
ATTR = re.compile(r'''([:\w-]+)=(["'])(.*?)\2''',re.S)
KEEP = frozenset(('Stanley Park Seawall', 'Vancouver', 'Apple Maps', 'Aera', 'Flyover', 'Aera Premium','App Store','Apple Health','Apple Watch','ms','GPX','m','km','/km','Strava','OpenStreetMap','YouTube','ODbL','© Provincia Autonoma di Bolzano','CC BY 4.0','Copernicus','© Provincia Autonoma di Bolzano,','Gergő Varga',
                  'Buda','Pest','OpenFreeMap','OpenMapTiles','AWS Terrain Tiles'))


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


BARE = re.compile(r'<(/?)([a-z][\w-]*)\b[^>]*?(/?)>',re.S)
VOID = frozenset('img input meta link br source path circle ellipse use'.split())
# A range and a name with its ending stay on one line.
TOGETHER = re.compile(r'(?<![\w–])\d[\d.,]*–\d[\d.,]*[^\s<]*|\b(?:iPhone|km|3D|HRV)-[^\W\d]+')
DECIMAL = re.compile(r'(?<=\d)\.(?=\d)')


def plain(markup):
    return unescape(re.sub(r'<[^>]+>','',markup)).strip()


def bare(markup):
    """A sentence with its inline tags but without their attributes: the key translators see."""
    return re.sub(r'\s+',' ',BARE.sub(r'<\1\2>',markup)).strip().replace('&amp;','&')


def blocks(source):
    """Spans of the outermost elements that hold words of their own, so a sentence is never cut at a bold word or a link."""
    stack, found = [], []
    for m in ELEMENTS.finditer(source):
        tag = BARE.fullmatch(m[0])
        if not tag:
            if m[0][0] != '<' and m[0].strip() and stack:
                stack[-1][2] = True
        elif tag[1]:
            name, start, words = stack.pop()
            if name != tag[2]:
                raise ValueError(f'</{tag[2]}> closes <{name}> near {source[start:start+80]}')
            if words:
                found = [f for f in found if f[0] < start] + [(start,m.start())]
        elif not tag[3] and tag[2] not in VOID:
            stack.append([tag[2],m.end(),False])
    return sorted(found)


def dress(key, value, markup):
    """Give the translated sentence the attributes of the original's tags, in order."""
    tags = lambda text: sorted(re.findall(r'<[^>]+>',text))
    if tags(key) != tags(value):
        raise ValueError(f'Tags differ: {key} | {value}')
    originals = {}
    for m in BARE.finditer(markup):
        if not m[1]:
            originals.setdefault(m[2],[]).append(m[0])
    return BARE.sub(lambda m: m[0] if m[1] else originals[m[2]].pop(0),value.replace('&','&amp;'))


def sentences(source, words, comma):
    """Translate the front page a whole sentence at a time. A missing one stops the build."""
    out, end = [], 0
    for start,stop in blocks(source):
        markup = source[start:stop]
        whole = re.sub(r'<span class="nb">(.*?)</span>',r'\1',markup,flags=re.S)
        text = plain(whole)
        if re.search('[a-zA-Z]',text) and text not in KEEP:
            pad = re.match(r'\s*',whole)[0], re.search(r'\s*$',whole)[0]
            key = bare(whole)
            markup = pad[0]+dress(key,words[key],whole)+pad[1]
            if not source.endswith('<title>',0,start):
                markup = TOGETHER.sub(r'<span class="nb">\g<0></span>',markup)
        elif comma:
            markup = DECIMAL.sub(',',markup)
        out += [source[end:start],markup]
        end = stop
    doc = ''.join(out)+source[end:]

    def tag(match):
        if match[0].startswith(('<script','<style','<!--')) or match[0][0] != '<':
            return match[0]
        meta = re.search(r'(?:name|property)="([^"]+)"',match[0]) if match[0].startswith('<meta ') else None

        def attr(a):
            k,q,v = a.groups()
            if v and v not in KEEP and (k in WORDS or (k=='content' and meta and meta[1] in META)):
                return k+'='+q+escape(words[unescape(v)],quote=False).replace('"','&quot;')+q
            return a[0]
        return ATTR.sub(attr,match[0])

    def spoken(value):
        if isinstance(value,dict):
            return {k:spoken(v) for k,v in value.items()}
        if isinstance(value,list):
            return [spoken(v) for v in value]
        return value if value in KEEP|{'%'} else words[value]
    doc = ELEMENTS.sub(tag,doc)
    return re.sub(r'(<script type="application/json" id="words">)(.*?)(</script>)',
                  lambda m: m[1]+json.dumps(spoken(json.loads(m[2])),ensure_ascii=False,separators=(',',':'))+m[3],doc,flags=re.S)


def links(doc, lang):
    """Addresses, store links, pictures and language tags of one edition."""
    code = lang.lower()
    if lang != 'en':
        doc = doc.replace('assets/screens/en/',f'assets/screens/{code}/')
        doc = doc.replace('<html lang="en">',f'<html lang="{lang}">')
        for table in (HRV, *FILES.values()):
            if lang not in table:
                continue
            doc = doc.replace('href="'+table['en']+'"','href="'+table[lang]+'"')
        for page in ('support','terms','privacy'):
            doc = doc.replace("'"+FILES[page]['en'][1:], "'"+FILES[page][lang][1:])
        doc = re.sub(r'(href=")/learn/([^"/]+\.html)"',rf'\g<1>{FILES["learn"][lang]}\2"',doc)
        doc = re.sub(r'(/get/(?:nav|hero|closing)/)en/',rf'\g<1>{code}/',doc)
        doc = doc.replace(store('en'),store(lang)).replace('-en&amp;mt=8','-'+code+'&amp;mt=8')
        doc = doc.replace('assets/home/store-en.svg',f'assets/home/store-{code}.svg').replace('assets/qr-en.svg',f'assets/qr-{code}.svg')
        doc = doc.replace('/updates/en.xml',f'/updates/{code}.xml')
        doc = doc.replace(f'<meta property="og:url" content="{BASE}/">',f'<meta property="og:url" content="{BASE}{HOME[lang]}">')
        doc = doc.replace(f'<link rel="canonical" href="{BASE}/">',f'<link rel="canonical" href="{BASE}{HOME[lang]}">')
        doc = doc.replace('assets/og-en.jpg',f'assets/og-{code}.jpg')
    og = f'<meta property="og:locale" content="{REGIONS[lang]}">\n'
    og += ''.join(f'<meta property="og:locale:alternate" content="{region}">\n' for l,region in REGIONS.items() if l != lang)
    doc = re.sub(r'(?:<meta property="og:locale[^>]*>\n)+',og,doc)
    return re.sub(r'(?:<link rel="alternate" hreflang="[^>]*>\n)+',alternates(HOME),doc)


@lru_cache(None)
def shared(lang):
    """The menu, footer, installation panel, credits and captions the inner pages share."""
    doc = (ROOT/'scripts/shared.html').read_text()
    if lang != 'en':
        doc = localise_markup(doc, messages(lang))
    doc = links(doc,lang)
    if lang in ('ja','zh-Hant'):
        start, rest = doc.split('<dialog id="credits"',1)
        credits, end = rest.split('</dialog>',1)
        credits = credits.replace('</a>.</p>','</a>。</p>').replace('</a>·','</a> ·').replace('行い、 <a','行い、<a')
        doc = start+'<dialog id="credits"'+credits+'</dialog>'+end
    doc = pickers(doc,lang,HOME)
    return re.sub(r'(<footer>.*?<summary [^>]+>.*?<span>)[^<]+', lambda m: m[1]+LANGUAGES[lang], doc, flags=re.S)


def front(source, lang):
    """One edition of the front page. index.html is both the English edition and the source of the others."""
    others = ''.join(f'<a href="{HOME[l]}" lang="{l}" hreflang="{l}">{name}</a>' for l,name in LANGUAGES.items() if l != lang)
    menu = re.compile(r'(<p><b>Language</b>).*?(</p>)',re.S)
    if lang == 'en':
        return links(menu.sub(lambda m: m[1]+others+m[2],source),lang)
    source = menu.sub(r'\1<!--languages-->\2',source)
    source = re.sub(f'(<cite data-original="{lang}">[^<]*?), translated from \\w+',r'\1',source)
    source = re.sub(r'(<cite data-original="en">[^<]+)',r'\1, translated from English',source)
    doc = links(sentences(source,messages(lang,'front'),lang not in ('ja','zh-Hant')),lang).replace('<!--languages-->',others)
    width = float(re.search(r'viewBox="0 0 ([\d.]+) 40"',(ROOT/f'assets/home/store-{lang.lower()}.svg').read_text())[1])
    doc = re.sub(r'(assets/home/store-[\w-]+\.svg" width=")\d+',rf'\g<1>{width*1.4:.0f}',doc)
    return re.sub(r'day/(screens|clips)/([\w-]+\.\w+)',lambda m: own(m,lang.lower()),doc)


ENGLISH = {}


def own(match, code):
    """The edition's own capture where there is one, and a note of every picture that is still English."""
    path = f'day/{match[1]}/{code}/{match[2]}'
    if (ROOT/path).is_file():
        return path
    ENGLISH.setdefault(code,set()).add(match[2])
    return match[0]


if __name__ == '__main__':
    from build_discovery import home
    source = (ROOT/'index.html').read_text()
    for lang in LANGUAGES:
        if lang != 'en' and not (ROOT/f'scripts/locales/{lang}/front.json').is_file():
            print(lang,'has no front.json yet: page left as it was')
            continue
        target = ROOT/(HOME[lang][1:] or 'index.html')
        target.write_text(home(lang,front(source,lang)))
        downloads(lang)
    for code,files in ENGLISH.items():
        print(f'{code}: {len(files)} pictures and clips are still the English ones')
