"""Keep the planner's controls and share links in the visitor's language, with no tracking script."""
from html import escape
import re
from build_editions import localise_markup, store
from journal.layout import BASE, FILES, ROOT, data, shell
from journal.languages import LANGUAGES, alternates, kit, messages
from journal.covers import cover, image_tags

STATES = {
    'start': 'Click the map to place your start.',
    'startTouch': 'Tap the map to place your start.',
    'next': 'Click where you want to go next.',
    'nextTouch': 'Tap where you want to go next.',
    'ready': 'Drag a point to move it, or click to add more.',
    'readyTouch': 'Drag a point to move it, or tap to add more.',
    'zoom': 'Zoom in closer to place a point.',
    'finding': 'Finding a path',
    'far': 'These points are too far apart. Add one in between.',
    'snap': 'No road or trail near this point.',
    'nopath': 'No path between these points. Try nearer a road or trail.',
    'sport': 'No path for that activity between these points.',
    'offline': 'The map didn’t load. Check your connection and try again.',
    'full': 'That’s the most points a route can have.',
    'long': 'Aera takes routes up to 200 km. Remove a point to send it.',
    'fromLink': 'Your route from the computer. Open it in Aera to keep it.',
    'open': 'Open in Aera',
}

CONTROLS = {
    'AttributionControl.ToggleAttribution': 'Toggle attribution',
    'AttributionControl.MapFeedback': 'Map feedback',
    'GeolocateControl.FindMyLocation': 'Find my location',
    'GeolocateControl.LocationNotAvailable': 'Location not available',
    'Map.Title': 'Map',
    'Marker.Title': 'Map marker',
    'NavigationControl.ZoomIn': 'Zoom in',
    'NavigationControl.ZoomOut': 'Zoom out',
}


def render(lang, controls):
    t = kit(lang)
    urls = FILES['plan']
    url = urls[lang]
    path = ROOT / url[1:] / 'index.html'
    path.parent.mkdir(parents=True,exist_ok=True)
    rel = '' if lang=='en' else '../'
    code = lang.lower()
    _,nav,_,install,_,theme = shell(lang,urls,url)
    nav = nav[nav.index('<header'):].replace('/get/nav/', '/get/planner/')
    if lang != 'en':
        controls = localise_markup(controls,messages(lang,'kit'))
        controls = controls.replace('../privacy.html#planner',rel+'..'+FILES['privacy'][lang]+'#planner')
        controls = controls.replace(store('en'),store(lang)).replace('ct=page-plan&',f'ct=site-planner-{code}&')
    title = t('Route planner: plan a run, walk, hike or ride on real paths, free')
    desc = t('Plan a route on the map that keeps to real roads and trails. Send it to your iPhone with a QR code, or download it as a GPX file. Free, no sign-up.')
    features = t(('Plan a run, walk, hike or ride', 'Check the distance', 'Open a route on iPhone', 'Download a GPX file'))
    schema = {
        '@context':'https://schema.org', '@type':'WebApplication', '@id':BASE+url, 'url':BASE+url,
        'name':t('Aera route planner'), 'description':desc, 'applicationCategory':'SportsApplication',
        'browserRequirements':t('JavaScript is required to draw the map.'), 'inLanguage':lang,
        'isAccessibleForFree':True, 'featureList':features, 'publisher':{'@id':BASE+'/#org','@type':'Organization','name':'Aera'},
        'isPartOf':{'@id':BASE+'/#site'}, 'image':cover('plan',lang)[0]
    }
    words = {key:t(value) for key,value in STATES.items()}
    words['map'] = {key:t(value) for key,value in CONTROLS.items()}
    doc = f'''<!doctype html>
<html lang="{lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="apple-itunes-app" content="app-id=6762456252">
<title>{escape(title)}</title>
<meta name="description" content="{escape(desc)}">
<meta property="og:title" content="{escape(t('Plan a route'))}">
<meta property="og:description" content="{escape(t('A route on real roads and trails, sent to your iPhone with a QR code. Free, no sign-up.'))}">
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
<link rel="stylesheet" href="assets/home/shell.css">
<link rel="stylesheet" href="{rel}maplibre/maplibre-gl.css">
<link rel="stylesheet" href="{rel}plan.css">
<!-- The route lives in the URL fragment. Keep analytics off this page. -->
<script defer src="assets/home/shell.js"></script>
</head>
<body>
<button type="button" class="skip">{t('Skip to route controls')}</button>
{nav}
{controls}
{install}
<script id="planner-copy" type="application/json">{data(words)}</script>
<script type="module" src="{rel}app.mjs"></script>
</body>
</html>
'''
    path.write_text(doc.replace('"assets/', '"'+rel+'../assets/'))


if __name__ == '__main__':
    source = (ROOT / 'plan/index.html').read_text()
    controls = re.search(r'<main class="planner">.*?</noscript>',source,re.S)[0]
    for lang in LANGUAGES:
        render(lang,controls)
