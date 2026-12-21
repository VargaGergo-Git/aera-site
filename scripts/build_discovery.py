"""Build the public search index from the same words, chapters and release feeds people see."""
from html import unescape
import json
import re
import subprocess
from xml.sax.saxutils import escape

from build_editions import plain
from build_film import TITLE as STORY
from build_press import edition
from journal.reading import TEXT
from journal.layout import BASE, FILES, HOME, ROOT, data
from journal.press import APP_STORE, CONTACT
from journal.languages import HRV, DISTANCE, LANGUAGES, pick, translate

DISCOVER = ('learn', 'guides', 'film', 'notes', 'tools', 'press', 'plan')
FAQ = re.compile(r'<div id="([^"]+)"><dt>(.*?)(?:<small>.*?)?</dt><dd>(.*?)</dd>',re.S)
GRAPH = re.compile(r'(<script type="application/ld\+json">)(.*?)(</script>)',re.S)


def file_for(path):
    return ROOT / (path.lstrip('/') + ('index.html' if path.endswith('/') else ''))


def questions(page):
    return [(slug, plain(q), plain(a)) for slug,q,a in FAQ.findall(page)]


def home(lang, doc=None):
    path = HOME[lang]
    doc = doc or file_for(path).read_text()
    features = translate(("Vitals", "HRV", "Sleep need", "Recovery", "Movement", "Personal bests", "Body age"),lang,"home") + ("Flyover",)
    desc = unescape(re.search(r'<meta name="description" content="([^"]+)"',doc)[1])
    app = {'@type':'MobileApplication', '@id':BASE+'/#app', 'name':'Aera',
           'alternateName':'Aera: Biological Age & HRV', 'applicationCategory':'HealthApplication',
           'operatingSystem':'iOS 26 or later, optional watchOS 26 or later',
           'inLanguage':list(LANGUAGES),
           'url':BASE+'/', 'downloadUrl':APP_STORE, 'installUrl':APP_STORE, 'sameAs':APP_STORE,
           'description':desc, 'featureList':features, 'image':BASE+'/assets/icon.png',
           'screenshot':[BASE+'/'+src for src in dict.fromkeys(re.findall(r'<img class="l" src="(day/screens/[^"]+)"',doc))],
           'softwareHelp':{'@type':'WebPage','url':BASE+FILES['support'][lang]},
           'releaseNotes':BASE+FILES['log'][lang], 'subjectOf':{'@id':BASE+FILES['film'][lang]+'#story'},
           'author':{'@id':BASE+'/#maker'},'publisher':{'@id':BASE+'/#org'},
           'isAccessibleForFree':True,'offers':{'@type':'Offer','price':'0','priceCurrency':'USD','url':APP_STORE}}
    maker = {'@type':'Person','@id':BASE+'/#maker','name':'Gergő Varga','url':BASE+'/press/#facts'}
    org = {'@type':'Organization','@id':BASE+'/#org','name':'Aera','url':BASE+'/',
           'logo':BASE+'/assets/icon.png','email':CONTACT,'founder':{'@id':maker['@id']},
           'sameAs':['https://www.youtube.com/@aerahealthapp']}
    site = {'@type':'WebSite','@id':BASE+'/#site','name':'Aera','url':BASE+'/',
            'inLanguage':list(LANGUAGES),'publisher':{'@id':org['@id']}}
    faq = {'@type':'FAQPage','@id':BASE+path+'#questions','inLanguage':lang,'about':{'@id':app['@id']},
           'isPartOf':{'@id':site['@id']},'mainEntity':[
               {'@type':'Question','url':BASE+path+'#'+slug,'name':question,
                'acceptedAnswer':{'@type':'Answer','text':answer}} for slug,question,answer in questions(doc)]}
    if not faq['mainEntity']:
        raise ValueError(f'No public questions in {path}')
    page = {'@type':'WebPage','@id':BASE+path+'#webpage','url':BASE+path,'inLanguage':lang,
            'name':unescape(re.search(r'<title>(.*?)</title>',doc)[1]),'description':desc,
            'mainEntity':{'@id':app['@id']},'isPartOf':{'@id':site['@id']},'hasPart':{'@id':faq['@id']},
            'primaryImageOfPage':{'@type':'ImageObject','url':re.search(r'<meta property="og:image" content="([^"]+)"',doc)[1],'width':1200,'height':630}}
    graph = data({'@context':'https://schema.org','@graph':[app,maker,org,site,page,faq]})
    return GRAPH.sub(lambda m: m[1]+graph+m[3],doc,count=1)


def public_pages():
    paths = list(ROOT.glob('*.html'))
    for folder in DISCOVER:
        paths.extend((ROOT/folder).rglob('*.html'))
    pages = {}
    for file in sorted(paths):
        source = file.read_text()
        if file.name=='black-friday.html' or re.search(r'<meta[^>]+(?:noindex|http-equiv="refresh")',source,re.I):
            continue
        path = '/' + file.relative_to(ROOT).as_posix().removesuffix('index.html')
        if re.findall(r'<link rel="canonical" href="(.*?)"',source) != [BASE+path]:
            raise ValueError(f'Check canonical address of {path}')
        pages[path] = source
    return pages


def sitemap(pages):
    history = subprocess.check_output(['git','log','--format=:%cs','--name-only','--no-merges','--','*.html'],
                                      cwd=ROOT, text=True)
    dates = {}
    for line in history.splitlines():
        if line.startswith(':'):
            day = line[1:]
        elif line:
            dates.setdefault('/'+line.removesuffix('index.html'),day)
    rows = ['<?xml version="1.0" encoding="UTF-8"?>','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for path,doc in sorted(pages.items()):
        modified = re.search(r'"dateModified"\s*:\s*"(\d{4}-\d\d-\d\d)',doc)
        # A shared footer change is not an edit to a dated article.
        when = modified[1] if modified and path.startswith(('/learn/','/notes/','/guides/')) else dates.get(path)
        stamp = f'<lastmod>{when}</lastmod>' if when else ''
        rows.append(f'  <url><loc>{escape(BASE+path)}</loc>{stamp}</url>')
    return '\n'.join(rows+['</urlset>',''])


def link(label, path):
    return f'[{label}]({BASE if path.startswith("/") else ""}{path})'


def answers_path(lang):
    return '/llms-full.txt' if lang == 'en' else f'/llms/{lang.lower()}.txt'


def summary():
    _, descriptions, facts = edition('en')
    lines = ['# Aera', '', '> '+descriptions[1][1], '',
             *[f'- **{label}** · {fact}' for label,fact in facts], '',
             '## Official sources', '']
    sources = (
        ('Aera for iPhone', '/', 'Product tour and everyday examples'),
        ('Aera on the App Store', APP_STORE, 'Download, compatibility and local prices'),
        ('What is free?', '/#free', 'Daily scores, saved routes, Flyover and optional Premium'),
        ('Aera press kit', '/press/#facts','Developer, platform, limitations and original screenshots'),
        ('Privacy policy', '/privacy.html', 'Apple Health, permissions and optional data sharing'),
        ('Terms', '/terms.html', 'App terms and subscription conditions'),
        ('Help', '/support.html', f'Apple Health, purchases and data controls. Contact {CONTACT}'),
        ('Feature requests', '/requests.html', 'Public suggestions and voting'),
        (STORY, '/film/', 'Nine illustrated examples, from two mornings to a hike in the Dolomites'),
        ('Release history', '/whats-new.html', 'Public versions, dates and changes'),
        ('Answers and sources', '/llms-full.txt', 'Product questions, support, examples, releases and reading list'),
        ('Public sitemap','/sitemap.xml','Canonical pages in every available language'),
    )
    lines.extend(f'- {link(title,path)} · {note}' for title,path,note in sources)
    lines += ['', '## How Aera works', '']
    for label,path in (
            ('Heart rate variability and personal ranges','/learn/how-aera-works-out-your-usual.html'),
            ('Sleep need and sleep debt','/learn/how-sleep-need-and-debt-work.html'),
            ('How Aera works out Recovery','/learn/how-aera-works-out-your-recovery-score.html'),
            ('Movement and personal bests','/#bests'), ('3D Flyover and video sharing','/flyover.html'),
            ('Routes in Aera','/plan/'), ('What goes into a body age estimate','/learn/how-body-age-works.html'),
            ('HRV calculator',HRV['en']), ('Running distance calculator',DISTANCE['en']),
            ('Field notes','/learn/#field-notes'), ('Field notes RSS','/notes/feed.xml')):
        lines.append('- '+link(label,path))
    lines += ['', '## Local editions', '']
    for lang,label in LANGUAGES.items():
        links = [(label,HOME[lang]),('Answers and sources',answers_path(lang)),('Help',FILES['support'][lang]),
                 ('Learn',FILES['learn'][lang]),('Guides',FILES['guides'][lang]),('Releases',FILES['log'][lang])]
        lines.append('- '+' · '.join(link(*entry) for entry in links))
    return '\n'.join(lines)+'\n'


def full_text(pages, lang):
    """Reuse the visible product descriptions, answers, chapters and release entries."""
    urls = {key:values[lang] for key,values in FILES.items() if lang in values}
    def label(key):
        return translate(key,lang,'home')

    def metadata(path):
        return json.loads(GRAPH.search(pages[path])[2])

    _, descriptions, facts = edition(lang)
    home_url = HOME[lang]
    out = [f'# Aera · {LANGUAGES[lang]}', '', descriptions[2][1], '',
           link('Aera',home_url)+' · '+link(label('Open the App Store'),APP_STORE), '',
           '## '+link(label('Press'),urls['press']+'#facts'), '']
    for name,value in facts:
        out.append(f'- **{name}** · {value}')
    out += ['',link(label('Privacy'),urls['privacy'])+' · '+link(label('Terms'),urls['terms'])+' · '+
            link(label('Feature requests'),urls['board'])+' · '+CONTACT,'',
            '## '+link(label('Inside Aera'),home_url+'#questions'),'']
    for slug,question,answer in questions(pages[home_url]):
        out.extend(['### '+link(question,home_url+'#'+slug),'',answer,''])
    out += ['## '+link(label('Help'),urls['support']),'']
    for item in metadata(urls['support'])['mainEntity']:
        out.extend(['### '+link(item['name'],item['@id']),'',item['acceptedAnswer']['text'],''])
    planner = metadata(urls['plan'])
    out += ['## '+link(planner['name'],urls['plan']),'',planner['description'],'',
            link(label('Privacy'),urls['privacy']+'#planner'),'','## '+link('Flyover',urls['flyover']+'#your-route'),'']
    for item in metadata(urls['flyover'])['hasPart']['mainEntity']:
        out.extend(['### '+item['name'],'',item['acceptedAnswer']['text'],''])
    story = metadata(urls['film'])['mainEntity']
    out += ['## '+link(story['name'],urls['film']),'',label('Shown with sample data.'),'']
    for example in story['hasPart']:
        out.extend(['### '+link(example['name'],example['url']),'',example['description'],''])
    feeds = '/updates/'+lang.lower()
    out += ['## '+link(label('What’s new'),urls['log']),'',link('Atom',feeds+'.xml')+' · '+link('JSON',feeds+'.json'),'']
    for entry in json.loads(file_for(feeds+'.json').read_text()):
        name = f'Aera {entry["version"]} · {entry["title"]}'
        out.extend(['### '+link(name,entry['url']), '', entry['published'][:10], ''])
        out.extend('- '+line for line in entry['changes'])
        out.append('')
    for key in ('guides','learn'):
        out.extend(['## '+link(pick(TEXT[key],lang),urls[key]),''])
        if key=='guides':
            for path in (HRV[lang],DISTANCE[lang]):
                out.append('- '+link(metadata(path)['name'],path))
        for item in metadata(urls[key])['mainEntity']['itemListElement']:
            out.append('- '+link(item['name'],item['url']))
        out.append('')
    out.extend(['## '+link(pick(TEXT['notes'],lang),urls['learn']+'#field-notes'),''])
    for url,title in re.findall(r'<a href="(/notes/[^"]+)"><span>(.*?)</span>',pages[urls['learn']]):
        day = metadata(url)['datePublished'][:10]
        out.append('- '+link(unescape(title),url)+' · '+day)
    return '\n'.join(out)+'\n'


def main():
    for lang in LANGUAGES:
        file_for(HOME[lang]).write_text(home(lang))
    pages = public_pages()
    (ROOT/'llms.txt').write_text(summary())
    for lang in LANGUAGES:
        path = file_for(answers_path(lang))
        path.parent.mkdir(parents=True,exist_ok=True)
        path.write_text(full_text(pages,lang))
    (ROOT/'sitemap.xml').write_text(sitemap(pages))
    print(len(pages), 'canonical pages and',len(LANGUAGES),'localized answer files.')


if __name__ == '__main__':
    main()
