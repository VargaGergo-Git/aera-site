"""Render the three in-app route examples without loading the editor or analytics."""
from html import escape
import json
import re
from journal.layout import BASE, FILES, ROOT, data, icon, shell
from journal.languages import LANGUAGES, alternates, kit, translate
from journal.covers import cover, image_tags

APP = json.loads((ROOT / 'plan/app-copy.json').read_text())

# The app has English and Hungarian for the newer grade labels.
GRADE = {
    'en': ('Under 5%', 'Uphill'), 'hu': ('5% alatt', 'Emelkedő'), 'de': ('Unter 5 %', 'Bergauf'),
    'es': ('Menos del 5 %', 'Subida'), 'fr': ('Moins de 5 %', 'Montée'), 'it': ('Sotto il 5%', 'Salita'),
    'ja': ('5%未満', '上り'), 'pt-BR': ('Menos de 5%', 'Subida'), 'pt-PT': ('Menos de 5%', 'Subida'),
    'zh-Hant': ('低於 5%', '上坡'),
}


SAMPLE_PACE = {
    'en': 'Default pace', 'hu': 'Alaptempó', 'de': 'Standardtempo', 'es': 'Ritmo estándar',
    'fr': 'Allure par défaut', 'it': 'Ritmo predefinito', 'ja': '標準ペース', 'pt-BR': 'Ritmo padrão',
    'pt-PT': 'Ritmo padrão', 'zh-Hant': '預設配速',
}


def render(lang):
    t = kit(lang)
    labels = {en: values[lang] for en, values in APP.items()} if lang != 'en' else {}
    urls = FILES['plan']
    url = urls[lang]
    path = ROOT / url[1:] / 'index.html'
    path.parent.mkdir(parents=True,exist_ok=True)
    rel = '' if lang=='en' else '../'
    _,nav,foot,install,_,theme = shell(lang,urls,url)
    nav = nav[nav.index('<header'):].replace('/get/nav/', '/get/planner/')
    foot = re.sub(r'(<summary [^>]+>.*?<span>)[^<]+', lambda m: m[1]+LANGUAGES[lang], foot, count=1, flags=re.S)
    title = t('Routes in Aera')
    desc = t('Explore three routes in Aera. Follow the climbs, surfaces and sights in Zermatt, New York and Budapest.')
    cta_title = t('Plan this in Aera')
    cta_body = t('Choose where to start and finish. Take your route with you on your iPhone or Apple Watch.')
    badge = translate('Download on the App Store', lang, 'home')
    free_note = translate('Free to start. No account.', lang, 'home')
    schema = {
        '@context':'https://schema.org', '@type':'CollectionPage', '@id':BASE+url, 'url':BASE+url,
        'name':title, 'description':desc, 'inLanguage':lang,
        'isPartOf':{'@id':BASE+'/#site'}, 'image':cover('plan',lang)[0]
    }
    words = {name: labels.get(name, name) for name in (
        'Distance', 'Time', 'Elevation', 'Surface', 'Grade', 'Way', 'Map', 'Satellite', 'Whole route',
        'Hike', 'Run', 'Play', 'Pause', 'Replay', 'Next', 'Previous', 'Water stop', 'Sights', 'Loop', 'One way',
        'Steepest', 'Other', 'Downhill', 'Dirt', 'Paved', 'Gravel', 'Footpath', 'Quiet street', 'Busy road',
        'Road', 'Cycle path', 'Track', 'Steps', 'Your own trail', 'Across fields', 'Across grass', 'Through woods',
        'Routes', 'Start', 'Finish', 'Unavailable',
    )}
    words['flat'], words['up'] = GRADE[lang]
    words['pace'] = SAMPLE_PACE[lang]
    words['Map credits'] = translate('Map credits', lang, 'home')
    doc = f'''<!doctype html>
<html lang="{lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="apple-itunes-app" content="app-id=6762456252">
<title>{escape(title)}</title>
<meta name="description" content="{escape(desc)}">
<meta property="og:title" content="{escape(title)}">
<meta property="og:description" content="{escape(desc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Aera">
{image_tags('plan',lang)}
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="{BASE}{url}">
{alternates(urls)}<link rel="icon" href="assets/icon-180.png">
<meta name="aera-site" content="2026-12">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="referrer" content="no-referrer">
<meta property="og:url" content="{BASE}{url}">
<script type="application/ld+json">{data(schema)}</script>
{theme}
<link rel="stylesheet" href="assets/home/shell.css?v=5-21">
<link rel="stylesheet" href="assets/home/qr-card.css?v=1">
<link rel="stylesheet" href="{rel}courses.css?v=5-25">
<script defer src="assets/home/shell.js?v=5-23"></script>
</head>
<body class="plan-page" id="top">
<button type="button" class="skip">{t('Skip to route controls')}</button>
{nav}
<main class="courses">
  <div class="plan-stage">
    <picture class="plan-valley" aria-hidden="true">
      <source data-night media="(prefers-color-scheme: dark)" srcset="assets/home/night.webp">
      <img src="assets/home/day.webp" width="1774" height="887" fetchpriority="high" alt="">
    </picture>
    <div class="plan-wrap">
      <div class="course-toolbar">
        <h1>{escape(title)}</h1>
        <div class="towns" role="group" aria-label="{escape(words['Routes'])}"></div>
      </div>
      <div class="examples"><noscript>{escape(desc)}</noscript></div>
    </div>
  </div>
  <div class="plan-paper">
    <div class="plan-wrap">
      <p class="course-note">{escape(t('On iPhone, Aera estimates your time from your recent runs and hikes.'))}</p>
      <section class="plan-handoff" aria-labelledby="plan-cta-title">
        <h2 id="plan-cta-title">{escape(cta_title)}</h2>
        <p>{escape(cta_body)}</p>
        <div class="plan-download">
          <div>
            <a class="plan-cta" href="/get/planner/{lang.lower()}/"><img src="assets/home/store-{lang.lower()}.svg" width="153" height="51" alt="{escape(badge)}"></a>
            <p class="fine">{escape(free_note)}</p>
          </div>
          <div class="plan-scan">
            <img class="plan-qr" src="assets/qr-{lang.lower()}.svg" width="90" height="90" alt="{escape(translate('Scan with your iPhone camera to open Aera in the App Store.', lang, 'home'))}">
            <span class="qr-card-copy" data-qr-label></span>
          </div>
        </div>
      </section>
    </div>
  </div>
</main>
{foot}
<dialog id="credits" aria-labelledby="credits-title">
  <form method="dialog"><button aria-label="{escape(translate('Close', lang, 'home'))}">{icon('close',22)}</button></form>
  <h2 id="credits-title">{escape(words['Map credits'])}</h2>
  <p>© <a href="https://www.openstreetmap.org/copyright">{escape(translate('OpenStreetMap contributors', lang, 'home'))}</a> · OSRM · <a href="https://openfreemap.org/">OpenFreeMap</a> · © <a href="https://openmaptiles.org/">OpenMapTiles</a> · <a href="https://registry.opendata.aws/terrain-tiles/">AWS Terrain Tiles</a></p>
  <p>Zermatt · <a href="https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices">©swisstopo</a></p>
  <p lang="en">New York · Budapest · <a href="https://cloudless.eox.at/">EOxCloudless</a> by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016) · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></p>
</dialog>
{install}
<script id="course-copy" type="application/json">{data(words)}</script>
<script type="module" src="{rel}courses.mjs?v=5-24"></script>
</body>
</html>
'''
    path.write_text(doc.replace('"assets/', '"'+rel+'../assets/'))


if __name__ == '__main__':
    for lang in LANGUAGES:
        render(lang)
