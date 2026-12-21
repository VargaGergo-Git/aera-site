"""Crawl the static release without a browser, network access or third-party packages."""
from collections import Counter
import gzip
import json
from html import unescape
from html.parser import HTMLParser
import re
import unittest
from urllib.parse import unquote, urljoin, urlsplit
from urllib.robotparser import RobotFileParser
from xml.etree import ElementTree as ET
from zipfile import ZipFile

from build_discovery import GRAPH, answers_path, file_for, full_text, home, public_pages, questions, summary
from build_editions import shared
from build_press import KIT
from journal.layout import BASE, FILES, HOME, LANG, ROOT
from journal.covers import ALT, asset
from journal.languages import DISTANCE, HRV, LANGUAGES, REGIONS
from link_notes_to_guides import editions, TOOLS, TOPICS
from journal.press import APP_STORE
from journal.releases import RELEASES


class Page(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.links = []
        self.alternates = {}
        self.ids = []
        self.sections = set()
        self.count = Counter()
        self.feed(source)
        self.close()

    def handle_starttag(self, tag, raw):
        attrs = dict(raw)
        if tag != 'title' or not self.count['body']:
            self.count[tag] += 1
        if tag == 'html':
            self.lang = attrs['lang']
        if tag == 'meta' and attrs.get('name') == 'description' and attrs.get('content'):
            self.count['description'] += 1
        if 'id' in attrs:
            self.ids.append(attrs['id'])
            if tag in ('section','article','details','nav'):
                self.sections.add(attrs['id'])
        if tag == 'img' and 'alt' not in attrs:
            self.count['missing_alt'] += 1
        if tag == 'link' and 'hreflang' in attrs:
            self.alternates[attrs['hreflang']] = attrs['href']
        if tag in ('a','link','script','source','img','video','audio','track'):
            kind = 'language' if tag == 'a' and 'hreflang' in attrs else tag
            self.links.extend((kind,attrs[key]) for key in ('href','src','poster') if key in attrs)
            if 'srcset' in attrs and not attrs['srcset'].startswith('data:'):
                self.links.extend((tag,item.strip().split()[0]) for item in attrs['srcset'].split(','))
        if attrs.get('property') == 'og:image':
            self.links.append((tag,attrs['content']))


def own_words(text, lang):
    return text if lang == 'en' else json.loads((ROOT/f'scripts/locales/{lang}/front.json').read_text())[text]


class DiscoveryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.docs = public_pages()
        cls.pages = {path:Page(source) for path,source in cls.docs.items()}

    def destination(self, path, href):
        url = urlsplit(urljoin(BASE+path,href))
        if url.hostname != 'aerahealth.app':
            return
        dest = unquote(url.path)
        if dest.endswith('/index.html'):
            dest = dest.removesuffix('index.html')
        if dest not in self.pages:
            self.assertTrue(file_for(dest).is_file(), (path,href))
            return
        if dest in FILES['plan'].values():
            self.assertFalse(url.query or url.fragment,(path,href))
        elif url.fragment:
            self.assertIn(unquote(url.fragment),self.pages[dest].ids,(path,href))
        return dest

    def test_appearance(self):
        for path,doc in self.docs.items():
            if '<header class="mast"' not in doc:
                continue
            self.assertNotIn('source data-morning',doc,path)
            for group in re.findall(r'<div class="(?:sky|themes)"[^>]*>(.*?)</div>',doc):
                self.assertEqual(re.findall(r'data-look="([^"]+)"',group),['light','dark'],path)

    def test_front_page_clips(self):
        for path in HOME.values():
            clips = re.findall(r'<video ([^>]*)>(.*?)</video>',self.docs[path],re.S)
            self.assertEqual(len(clips),5,path)
            for attrs,inside in clips:
                for need in ('muted','playsinline','preload="none"','poster="day/clips/','width="','height="'):
                    self.assertIn(need,attrs,path)
                self.assertTrue('aria-label="' in attrs or 'aria-hidden="true"' in attrs,path)
                self.assertRegex(inside,r'<source src="day/clips/[^"]+\.mp4" type="video/mp4">',path)

    def test_seceda_assets(self):
        source = (ROOT/'assets/home/seceda.js').read_text()
        width = len(json.loads(source.split('x: ',1)[1].split(',\n',1)[0]))
        files = dict(re.findall(r'(terrain|far|close): "([^"]+)"',source))
        heights = gzip.decompress((ROOT/files['terrain']).read_bytes())
        self.assertEqual(len(heights),width*width*2)
        for key in ('far','close'):
            with (ROOT/files[key]).open('rb') as image:
                self.assertEqual(image.read(12)[8:],b'WEBP')

    def test_sitemap_and_crawlers(self):
        xml = ET.parse(ROOT/'sitemap.xml')
        addresses = [el.text for el in xml.findall('{*}url/{*}loc')]
        self.assertCountEqual(addresses,[BASE+u for u in self.docs])
        self.assertNotIn(BASE+'/404.html',addresses)
        self.assertFalse(any('/get/' in u for u in addresses))
        policy = RobotFileParser()
        policy.parse((ROOT/'robots.txt').read_text().splitlines())
        self.assertEqual(policy.site_maps(),[BASE+'/sitemap.xml'])
        for bot in ('Googlebot','bingbot','Applebot','OAI-SearchBot','Claude-SearchBot','PerplexityBot'):
            for url in addresses:
                self.assertTrue(policy.can_fetch(bot,url),(bot,url))

    def test_no_script_navigation(self):
        edges = {}
        for path,page in self.pages.items():
            dests = set()
            for tag,href in page.links:
                target = self.destination(path,href)
                if tag=='a' and target:
                    self.assertEqual(self.pages[target].lang,page.lang,(path,href))
                    dests.add(target)
            edges[path] = dests
        for lang,start in HOME.items():
            edition = {url for url,page in self.pages.items() if page.lang==lang}
            seen = set()
            todo = [start]
            while todo:
                url = todo.pop()
                if url not in seen:
                    seen.add(url)
                    todo.extend((edges[url] & edition)-seen)
            self.assertFalse(edition-seen, 'Unlinked pages: '+str(sorted(edition-seen)))

    def test_public_page_identity(self):
        titles = {}
        for path,page in self.pages.items():
            for field in ('description','title','h1','main'):
                self.assertEqual(page.count[field],1,(path,field))
            self.assertEqual(page.count['missing_alt'],0,path)
            self.assertEqual(len(set(page.ids)),len(page.ids),path)
            records = re.findall(r'<script type="application/ld\+json">(.+?)</script>',self.docs[path],re.S)
            self.assertTrue(records,path)
            for raw in records:
                json.loads(raw)
            self.assertEqual(set(page.alternates),set(LANGUAGES)|{'x-default'},path)
            self.assertEqual(page.alternates['x-default'],page.alternates['en'],path)
            self.assertEqual(page.alternates[page.lang],BASE+path,path)
            title = unescape(re.search(r'<title>(.*?)</title>',self.docs[path],re.S)[1]).strip()
            self.assertTrue(title,path)
            self.assertEqual(titles.setdefault(title,page.alternates['en']),page.alternates['en'],path)
            for lang,url in page.alternates.items():
                other = self.pages[url.removeprefix(BASE)]
                self.assertEqual(page.alternates,other.alternates,(path,url))
                if lang!='x-default':
                    self.assertEqual(lang.lower(),other.lang.lower(),url)

    def test_translated_sections(self):
        indexes = set(HOME.values())
        for key in ('support','log','learn','guides'):
            indexes.update(FILES[key].values())
        for path,page in self.pages.items():
            if path in indexes or '<main id="body" class="reading">' in self.docs[path]:
                english = page.alternates['en'].removeprefix(BASE)
                self.assertEqual(page.sections,self.pages[english].sections,(path,english))

    def test_share_previews(self):
        used = set()
        for path,doc in self.docs.items():
            lang = self.pages[path].lang
            pairs = re.findall(r'<meta property="og:([^"]+)" content="([^"]*)"',doc)
            meta = dict(pairs)
            for name in ('url','title','description','site_name','locale','image','image:width','image:height','image:alt'):
                self.assertEqual(sum(k==name and bool(v) for k,v in pairs),1,(path,name))
            self.assertEqual(meta['locale'],REGIONS[lang],path)
            self.assertEqual(meta['url'],BASE+path,path)
            image = meta['image'].removeprefix(BASE+'/')
            self.assertTrue(image.startswith(('assets/og-', 'assets/covers/')),path)
            if image.startswith('assets/covers/'):
                used.add(image)
                self.assertIn(image,{asset(key,lang) for key in ALT},path)
                self.assertEqual((meta['image:width'],meta['image:height']),('1280','720'),path)
            if path.startswith(('/learn/', '/guides/', '/tools/', '/notes/', '/plan/')) and path.endswith('.html'):
                primary = json.loads(GRAPH.search(doc)[2])
                if isinstance(primary,list):
                    primary = primary[0]
                art = primary['image']
                self.assertEqual(art[0] if isinstance(art,list) else art,meta['image'],path)
        expected = {asset(name,lang) for name in ALT for lang in LANGUAGES}
        self.assertEqual(used,expected)
        self.assertEqual({p.relative_to(ROOT).as_posix() for p in (ROOT/'assets/covers').glob('*.jpg')},expected)

    def test_local_stylesheet_dependencies(self):
        sheets = {urlsplit(urljoin(BASE+path,href)).path for path,page in self.pages.items()
                  for tag,href in page.links if tag=='link' and urlsplit(href).path.endswith('.css')}
        for sheet in sheets:
            for arg in re.findall(r'url\(([^)]+)\)',file_for(sheet).read_text()):
                self.destination(sheet,arg.strip(' "\''))

    def test_store_handoffs(self):
        routes = {u for p in self.pages.values() for _,u in p.links if u.startswith('/get/')}
        routes.add('/get/')
        routes.update(f'/get/{place}/{lang}/' for place in ('social-ig','video-ig','video-yt') for lang in LANG)
        for path in routes:
            doc = file_for(path).read_text()
            page = Page(doc)
            self.assertIn('name="robots" content="noindex"',doc,path)
            self.assertIn('class="iabp"',doc,path)
            onward = re.search(r'location.replace\("([^"]+)"\)',doc)[1]
            self.assertIn('apps.apple.com/',onward)
            self.assertIn('/app/id6762456252?',onward)
            self.assertIn('&ct=',onward)
            self.assertEqual(unescape(re.search(r'content="0; url=([^"]+)"',doc)[1]),onward)
            for tag,href in page.links:
                self.destination(path,href)
                if tag=='a':
                    self.assertEqual(href,onward,path)

    def test_practical_links(self):
        for guide, notes in TOPICS.items():
            guides = editions('guides',guide)
            for note in notes:
                paths = editions('notes',note)
                for lang in LANGUAGES:
                    doc = self.docs[paths[lang]]
                    block = re.findall(r'data-related-guides>(.*?)</div>', doc)
                    self.assertEqual(len(block),1,paths[lang])
                    urls = [guides[lang]]
                    if note in TOOLS:
                        urls.append(TOOLS[note][lang])
                    self.assertEqual(re.findall(r'href="([^"]+)"',block[0]),urls)
        routes = editions('guides','plan-a-running-route')
        for lang,url in FILES['plan'].items():
            for src in (routes[lang],DISTANCE[lang]):
                body = re.search(r'<main\b.*?</main>',self.docs[src],re.S)[0]
                self.assertIn(f'href="{url}"',body,src)

    def test_planner_connections(self):
        for lang,path in FILES['plan'].items():
            planner = self.docs[path]
            self.assertIn('name="referrer" content="no-referrer"',planner)
            info = json.loads(GRAPH.search(planner)[2])
            self.assertEqual(info['@type'],'CollectionPage')
            self.assertEqual(info['url'],BASE+path)
            self.assertEqual(info['inLanguage'],lang)
            self.assertIn('<meta name="description" content="'+info['description']+'">',unescape(planner))
            self.assertIn(info['description'],file_for(answers_path(lang)).read_text())
            for tool in (path,HRV[lang]):
                self.assertNotIn('cloudflareinsights',self.docs[tool])
                for tag,url in self.pages[tool].links:
                    if tag=='script':
                        self.assertEqual(urlsplit(urljoin(BASE+tool,url)).hostname,'aerahealth.app')
        for scheme in ('light','dark'):
            style = json.loads((ROOT/'plan'/f'aera-map-{scheme}.json').read_text())
            self.assertEqual(style['metadata']['aera:scheme'],scheme)
            self.assertEqual(set(style['sources']),{'ofm','dem'})
            dem = style['sources']['dem']
            self.assertEqual(dem['tiles'],['/plan/tiles/terrarium/{z}/{x}/{y}.png'])
            self.assertEqual((dem['minzoom'],dem['maxzoom']), (12,12))
            self.assertEqual(style['sources']['ofm']['url'],'https://tiles.openfreemap.org/planet')
            self.assertEqual(urlsplit(style['glyphs']).hostname,'tiles.openfreemap.org')

    def test_visible_questions_and_app_identity(self):
        for lang,path in HOME.items():
            doc = self.docs[path]
            self.assertEqual(doc,home(lang),f'Rebuild {path} with build_discovery.py')
            schema = json.loads(GRAPH.search(doc)[2])
            items = {item['@type']:item for item in schema['@graph']}
            app = items['MobileApplication']
            self.assertEqual(app['@id'],BASE+'/#app')
            self.assertEqual(app['downloadUrl'],APP_STORE)
            self.assertCountEqual(app['inLanguage'],set(self.pages['/learn/'].alternates)-{'x-default'})
            self.assertTrue(all(file_for(url.removeprefix(BASE)).is_file() for url in app['screenshot']))
            for field, key in (('title','name'),('description','description')):
                for prefix in ('og','twitter'):
                    content = re.search(fr'<meta (?:name|property)="{prefix}:{field}" content="([^"]+)"',doc)[1]
                    self.assertEqual(unescape(content),items['WebPage'][key],path)
            self.assertEqual(items['WebPage']['url'],BASE+path)
            self.assertEqual(items['WebPage']['inLanguage'],lang)
            self.assertEqual(items['WebPage']['mainEntity']['@id'],app['@id'])
            self.assertIn('property="og:image" content="'+items['WebPage']['primaryImageOfPage']['url']+'"',doc)
            answers = items['FAQPage']['mainEntity']
            self.assertEqual(len(answers),5)
            self.assertEqual([(a['url'].split('#')[1],a['name'],a['acceptedAnswer']['text']) for a in answers],questions(doc))

    def test_public_faq_text(self):
        for path,doc in self.docs.items():
            if 'FAQPage' not in doc:
                continue
            main = re.search(r'<main\b.*?</main>',doc,re.S)[0]
            visible = unescape(re.sub(r'<[^>]+>','',main))
            for record in GRAPH.finditer(doc):
                obj = json.loads(record[2])
                nodes = obj if isinstance(obj,list) else obj.get('@graph',[obj])
                for node in nodes:
                    if node.get('@type') == 'FAQPage':
                        for item in node['mainEntity']:
                            self.assertIn(item['name'],visible,path)
                            self.assertIn(item['acceptedAnswer']['text'],visible,path)

    def test_front_page_order(self):
        for lang,path in HOME.items():
            doc = self.docs[path]
            places = [doc.index(f'id="{name}"') for name in ('story','routes','replay','bests','age','inside','year','questions','words')]
            self.assertEqual(places,sorted(places),path)
            for name in ('body','sleep','recovery','usual'):
                self.assertRegex(doc,rf'<span class="spot to-(night|day)" id="{name}"></span>',path)
            self.assertIn(f'href="{FILES["plan"][lang]}"',doc,path)
            self.assertIn(f'href="{FILES["film"][lang]}"',doc,path)
            self.assertEqual(doc.count('/get/hero/'+lang.lower()+'/'),1,path)
            self.assertEqual(doc.count('/get/closing/'+lang.lower()+'/'),1,path)
            closer = doc.split('<section class="close">',1)[1].split('</section>',1)[0]
            self.assertNotIn('<section',doc.split(closer,1)[1],path)
            self.assertEqual([re.sub('<[^>]+>','',h) for h in re.findall(r'<h2>(.*?)</h2>',closer)],[own_words('Your health numbers stay on your iPhone. No account.',lang)],path)

    def test_spoken_words(self):
        shape = lambda x: {k:shape(v) for k,v in x.items()} if isinstance(x,dict) else [shape(v) for v in x] if isinstance(x,list) else sorted(re.findall(r'\{\w+\}',x))
        words = {lang:json.loads(re.search(r'<script type="application/json" id="words">(.*?)</script>',self.docs[path],re.S)[1]) for lang,path in HOME.items()}
        for lang,said in words.items():
            self.assertEqual(shape(said),shape(words['en']),lang)
            self.assertNotIn('""',json.dumps(said),lang)

    def test_front_page_sums(self):
        """The numbers the page works out in front of the reader have to add up, in every language."""
        clock = lambda t: int(t.split(':')[0])*60+int(t.split(':')[1])
        for lang,path in HOME.items():
            doc = self.docs[path]
            runs = re.findall(r'data-t="(\d+)"><p><span>[^<]+</span><b>(\d+:\d+)</b>',doc)
            self.assertEqual([clock(t) for _,t in runs],[int(n) for n,_ in runs],path)
            self.assertEqual(len(runs),3,path)
            race = re.search(r'<div class="race" role="img" aria-label="([^"]+)"',doc)[1]
            self.assertTrue(all(t in race for _,t in runs),path)
            left = 5000*(1-int(runs[0][0])/int(runs[2][0]))
            self.assertLess(abs(left-350),10)
            self.assertIn('350',race,path)
            gap = re.search(r'<p class="gap">(.*?)</p>',doc,re.S)[1]
            self.assertIn('350',gap,path)
            bpm = re.search(r'<output for="r-hrv"><b>(\d+)</b>',doc)[1]
            work = doc.split('<section class="out"')[0]
            self.assertGreaterEqual(work.count(bpm),2,path)
            low, high = map(int,re.search(r'(\d+)–(\d+)(?:</span>)?<small>ms',work).groups())
            middle = float(re.findall(r'(\d\d[.,]\d)</b>',work)[-1].replace(',','.'))
            self.assertEqual((low+high)/2,middle,path)

    def test_local_screens(self):
        for lang,path in HOME.items():
            doc = self.docs[path]
            light = re.findall(r'<img class="l" src="(day/screens/[^"]+)\.webp"',doc)
            self.assertEqual(light,re.findall(r'<img class="d" src="(day/screens/[^"]+)-dark\.webp"',doc),path)
            self.assertEqual(len(set(light)),11,path)
            own = ROOT/'day/screens'/lang.lower()
            if own.is_dir():
                self.assertEqual({src.split('/')[-2] for src in light},{lang.lower()},path)
            graph = json.loads(GRAPH.search(doc)[2])['@graph']
            app = next(item for item in graph if item['@type']=='MobileApplication')
            self.assertEqual(app['screenshot'],[f'{BASE}/{src}.webp' for src in dict.fromkeys(light)],path)

    def test_press_kit(self):
        names = set()
        with ZipFile(KIT) as bundle:
            for lang,path in FILES['press'].items():
                doc = self.docs[path]
                images = json.loads(GRAPH.search(doc)[2])['image']
                downloads = re.findall(r'<a href="([^"]+)" download="(aera-[^"]+)"',doc)
                self.assertEqual(len(downloads),12,path)
                self.assertEqual([urljoin(BASE+path,src) for src,_ in downloads],
                                 [item['contentUrl'] for item in images],path)
                self.assertTrue(all(item['inLanguage']==lang for item in images),path)
                for src,name in downloads:
                    self.assertTrue(name.endswith(f'-{lang}.' + ('png' if lang=='en' else 'webp')), name)
                    names.add(name)
                    file = file_for(urljoin(path,src))
                    self.assertTrue(bundle.read(f'aera-press-kit/iphone/{lang}/{name}')==file.read_bytes(),name)
            self.assertEqual(len(names),120)

    def test_homepage_feedback(self):
        for lang,path in HOME.items():
            quotes = re.findall(r'<blockquote><span>([^<]+)</span><cite data-original="(\w+)">([^<]+)</cite></blockquote>',self.docs[path])
            self.assertEqual([code for _,code,_ in quotes],['de','hu','en'],lang)
            self.assertEqual(len({text for text,_,_ in quotes}),3,lang)
            self.assertTrue(all(cite.startswith('★★★★★ ') for _,_,cite in quotes),lang)
            for _,code,cite in quotes:
                name = {'de':', translated from German','hu':', translated from Hungarian','en':', translated from English'}[code]
                self.assertEqual(cite,own_words('★★★★★ App Store review'+('' if code == lang else name),lang),lang)


    def test_one_minute_story(self):
        for lang, path in FILES['film'].items():
            doc = self.docs[path]
            story = json.loads(GRAPH.search(doc)[2])['mainEntity']
            app = json.loads(GRAPH.search(self.docs[HOME[lang]])[2])['@graph'][0]
            self.assertEqual(story['@id'], app['subjectOf']['@id'])
            self.assertEqual(story['inLanguage'], lang)
            self.assertEqual(len(story['hasPart']),9)
            self.assertIn('href="'+path+'"',self.docs[HOME[lang]])
            self.assertIn('type="range" min="0" max="60"',doc)
            self.assertRegex(doc,r'data-replay="[^"]+"')
            self.assertIn('class="home-link" href="'+HOME[lang]+'"',doc)
            self.assertIn('href="'+HOME[lang]+'#free"',doc)
            self.assertEqual(doc.count('<text class="years'),1,path)
            self.assertIn('<a class="art morning-land" href="'+HOME[lang]+'#age"',doc)
            source = shared(lang)
            scores = re.findall(r'<div class="score"[^>]*><strong>(\d+)</strong>',source)
            readings = re.findall(r'<b id="(?:sat|mon)-hrv">(\d+)',source)
            self.assertEqual(re.findall(r'<b>(\d+)</b><span>',doc),scores)
            self.assertEqual(re.findall(r'class="scale-line">.*?</div>\s*<b>(\d+)',doc),readings)
            self.assertEqual(len(scores),2)
            self.assertEqual(len(readings),2)
            alt = re.search(r'<img class="screen" src="[^"]+/mile.webp"[^>]+alt="([^"]+)',source)[1]
            times = re.findall(r'(\d\d):(\d\d)',doc.split('class="best-time">')[1])[:2]
            self.assertCountEqual([digit for time in times for digit in time],re.findall(r'\d\d',alt))
            old, new = (60*int(minutes)+int(seconds) for minutes,seconds in times)
            self.assertEqual(old-new,99)
            self.assertEqual(sum(map(int,re.findall(r'data-seconds="(\d+)"',doc))),60)
            for scene in story['hasPart']:
                self.assertEqual(self.destination(path,scene['url']),path)
                self.assertIn('>'+scene['name']+'</h2><p>'+scene['description']+'</p>',unescape(doc))

    def test_grounded_documents(self):
        index = (ROOT/'llms.txt').read_text()
        self.assertEqual(index,summary(), 'Run build_discovery.py')
        for href in re.findall(r'\]\((https://[^)]+)\)',index):
            self.destination('/llms.txt',href)
        for lang in LANGUAGES:
            path = answers_path(lang)
            self.assertIn(BASE+path,index)
            text = file_for(path).read_text()
            self.assertEqual(text,full_text(self.docs,lang), 'Run build_discovery.py')
            targets = {self.destination(path,href) for href in re.findall(r'\]\((https://[^)]+)\)',text)}
            self.assertEqual(targets-{None},{u for u,p in self.pages.items() if p.lang==lang},lang)
            self.assertIn(APP_STORE,text)
        for link in ('/learn/','/guides/','/film/','/support.html','/whats-new.html','/press/'):
            self.assertIn(BASE+link,index)
        for url in self.pages['/learn/'].alternates.values():
            self.assertIn(']('+url+')',index)

    def test_releases_and_feeds(self):
        for lang in LANGUAGES:
            entries = json.loads((ROOT/'updates'/f'{lang.lower()}.json').read_text())
            feed = ET.parse(ROOT/'updates'/f'{lang.lower()}.xml')
            self.assertEqual([(e['version'],e['published']) for e in entries],[(r[0],r[1]) for r in RELEASES])
            self.assertEqual([(e.findtext('{*}id'),e.findtext('{*}published')) for e in feed.findall('{*}entry')],
                             [(e['url'],e['published']) for e in entries])
            for entry,xml in zip(entries,feed.findall('{*}entry')):
                self.assertEqual(self.destination('/',entry['url']),FILES['log'][lang])
                self.assertEqual(xml.findtext('{*}summary'),'\n\n'.join(entry['changes']))
                self.assertIn(entry['title'],unescape(self.docs[FILES['log'][lang]]))
            doc = self.docs[FILES['log'][lang]]
            self.assertEqual(re.findall(r'<article class="release [^"]+" id="([^"]+)"',doc),
                             [urlsplit(item['url']).fragment for item in entries])
            self.assertEqual(doc.count('name="night"'),7)


if __name__ == '__main__':
    unittest.main(verbosity=2)
