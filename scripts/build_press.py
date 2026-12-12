"""Build the press pages and one deterministic download with text in every edition."""
from html import escape, unescape
import re
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

from build_film import TITLE as STORY
from build_whats_new import date_label
from journal.layout import BASE, FILES, ROOT, draw, icon, link
from journal.languages import HOME, LANGUAGES, kit, translate
from journal.press import APP_STORE, CONTACT, SCREENS, DESCRIPTIONS, FACTS
from journal.releases import RELEASES

KIT = ROOT / 'press' / 'aera-press-kit.zip'
ICON = 'press/files/aera-icon-1024.png'
WATCH = 'press/files/aera-watch-turn.png'
EMAIL = f'mailto:{CONTACT}?subject=Aera%20press'
USE = 'You can use the icon, screenshots and text in coverage of Aera. The screens show example data. Please keep map credits visible.'
TITLE = 'Aera press kit, screenshots and facts'
AVAILABILITY = 'Aera {first} came out on {start}. The latest release in this history is {latest}, released on {end}.'


def preview(lang, slug, look):
    suffix = '-night' if look == 'dark' else ''
    return f'assets/screens/{lang.lower()}/{slug}{suffix}.webp'


def screen(lang, slug, look):
    if lang == 'en':
        return f'assets/press/aera-{slug.removesuffix("-room")}-{look}.png'
    return preview(lang, slug, look)


def filename(lang, slug, look):
    topic = 'best-5km' if slug == 'mile' else slug.removesuffix('-room')
    return f'aera-{topic}-{look}-{lang}.' + ('png' if lang == 'en' else 'webp')


def edition(lang):
    t = kit(lang)
    home = (ROOT / (HOME[lang][1:] or 'index.html')).read_text()
    captions = dict(re.findall(r'<img class="screen" src="([^"]+)"[^>]+alt="([^"]+)"', home))
    screens = [(slug,t(name),unescape(captions[preview(lang,slug,'light')])) for slug,name in SCREENS.items()]
    descriptions = [(t(title),'\n\n'.join(t(p) for p in body.split('\n\n'))) for title,body in DESCRIPTIONS]
    start, end = RELEASES[-1], RELEASES[0]
    history = t(AVAILABILITY).format(first=start[0],start=date_label(start[1],lang),
                                     latest=end[0],end=date_label(end[1],lang))
    facts = [(t(key),history if key=='Availability' else t(value)) for key,value in FACTS]
    return screens, descriptions, facts


def archive():
    entries = {}
    for lang in LANGUAGES:
        t = kit(lang)
        screens, descriptions, facts = edition(lang)
        paragraphs = [t(TITLE), BASE + FILES['press'][lang], CONTACT, APP_STORE, t(USE)]
        paragraphs += [title + '\n' + body for title,body in descriptions + facts]
        paragraphs += [t('iPhone screens in light and dark') + '\n' + '\n'.join(f'{name} • {caption}' for _,name,caption in screens)]
        paragraphs += ['Apple Watch (EN)\n'+t('Turn directions on a route.'), translate(STORY,lang,'home')+'\n'+BASE+FILES['film'][lang],
                       t('Release history')+'\n'+BASE+FILES['log'][lang]]
        key = 'README.txt' if lang=='en' else 'text/'+lang+'.txt'
        entries[key] = ('\n\n'.join(paragraphs) + '\n').encode()
        for slug in SCREENS:
            for look in ('light', 'dark'):
                path = ROOT / screen(lang, slug, look)
                entries[f'iphone/{lang}/' + filename(lang, slug, look)] = path.read_bytes()
    entries['icon/aera-icon-1024.png'] = (ROOT / ICON).read_bytes()
    entries['watch/aera-watch-turn.png'] = (ROOT / WATCH).read_bytes()
    with ZipFile(KIT,'w') as zipfile:
        for name,body in entries.items():
            info = ZipInfo('aera-press-kit/' + name, (2026,12,12,0,0,0))
            info.external_attr = 0o100644 << 16
            zipfile.writestr(info,body,compress_type=ZIP_DEFLATED,compresslevel=2)


def stills(screens, t, lang):
    rows = ''
    for slug,title,caption in screens:
        items = ''
        for look in ('light','dark'):
            mode = t(look.capitalize())
            label = t('Download {screen} · {mode}').format(screen=title,mode=mode)
            items += f'<a href="{screen(lang,slug,look)}" download="{filename(lang,slug,look)}" aria-label="{escape(label)}">{mode}{icon("download",16)}</a>'
        heading = {'Herzfrequenzerholung':'Herzfrequenz&shy;erholung',
                   'Pulzusmegnyugvás':'Pulzus&shy;megnyugvás'}.get(title, escape(title))
        rows += f'''
        <figure>
          <div class="paper-phone">
            <img src="{preview(lang,slug,'light')}" width="828" height="1800" loading="lazy" alt="{escape(caption)}">
            <img src="{preview(lang,slug,'dark')}" width="828" height="1800" loading="lazy" alt="{escape(caption)}">
          </div>
          <figcaption>{heading}<div>{items}</div></figcaption>
        </figure>'''
    return rows


def render(lang):
    t = kit(lang)
    screens, descriptions, facts = edition(lang)
    width,height,format_name = (1206,2622,'PNG') if lang=='en' else (828,1800,'WebP')
    number = f'{KIT.stat().st_size/1_000_000:.1f}'
    if lang not in ('en','ja','zh-Hant'):
        number = number.replace('.',',')
    download = t('Press kit · {size}').format(size=number+' '+('Mo' if lang=='fr' else 'MB'))
    folder = '' if lang=='en' else '../'
    description = t('Download the Aera app icon and original iPhone and Apple Watch screenshots. Get verified release dates, descriptions, pricing details and the developer’s press contact.')
    extra = f'''<div class="vista-actions">
      <a class="action" href="{folder}aera-press-kit.zip" download>{icon("download")}{download}</a>
      {link(EMAIL,t('Email Gergő'),'mail')}</div>
      <a class="floating-icon" href="{folder}files/aera-icon-1024.png" download aria-label="{t('Download Aera’s app icon')}">
        <img src="assets/icon.png" width="512" height="512" alt=""></a>'''
    descriptive = ''
    for i,(label,body) in enumerate(descriptions):
        paragraphs = ''.join(f'<p>{escape(paragraph)}</p>' for paragraph in body.split('\n\n'))
        descriptive += f'''<section class="blurb">
          <div class="preamble"><h3 id="blurb-{i}">{escape(label)}</h3>
            <button type="button" class="tag-button needs-js" data-copy="text-{i}" aria-describedby="blurb-{i}">{icon("copy",17)}<span aria-live="polite">{t('Copy')}</span></button>
          </div><div id="text-{i}">{paragraphs}</div></section>'''
    facts_html = ''.join(f'<div><dt>{escape(label)}</dt><dd>{escape(fact)}</dd></div>' for label,fact in facts)
    content = f'''
  <div class="page-sheet">
    <div class="column">
      <section id="screenshots">
        <div class="preamble"><h2>{t('Inside Aera')}</h2>
          <div class="tabs needs-js" role="group" aria-label="{t('Preview screenshots')}">
            <button type="button" aria-pressed="true" data-preview="light">{t('Light')}</button>
            <button type="button" aria-pressed="false" data-preview="dark">{t('Dark')}</button>
          </div>
        </div>
        <p class="quiet">iPhone · {LANGUAGES[lang]} · {width} × {height} px · {format_name}</p>
        <div class="stills">{stills(screens,t,lang)}</div>
        <div class="press-files">
          <a href="{folder}files/aera-icon-1024.png" download><img loading="lazy" src="assets/icon-180.png" alt="" width="90" height="90"><span>{t('App icon')}<small>{t('1,024 × 1,024 px · PNG')}</small></span>{icon("download",23)}</a>
          <a href="{folder}files/aera-watch-turn.png" download><img loading="lazy" src="{folder}img/aera-watch-turn.webp" alt="" width="75" height="90"><span>Apple Watch (EN)<small>{t('416 × 496 px · PNG')}</small></span>{icon("download",23)}</a>
        </div>
        <p class="quiet">{escape(t(USE))}</p>
      </section>
      <section id="descriptions" class="press-columns" data-copied="{t('Copied')}" data-selected="{t('Text selected')}">
        <div><h2>{t('In a few words')}</h2>{link(FILES['film'][lang],translate(STORY,lang,'home'))}</div>
        <div>{descriptive}</div>
      </section>
      <section id="facts" class="press-columns">
        <div><h2>{t('Fact sheet')}</h2>{link(FILES['log'][lang],t('See release history'))}</div>
        <div><dl>{facts_html}</dl>
          <div class="row-actions">{link(APP_STORE+'?pt=128795793&amp;ct=press-kit&amp;mt=8','App Store')}{link(FILES['privacy'][lang],t('Privacy policy'))}{link(FILES['support'][lang],t('Help'))}</div>
        </div>
      </section>
      <section class="prompts"><div><h2>{t('Press contact')}</h2><p>{t('I’m Gergő, the developer behind Aera. Write to me for an interview, a particular screen or a closer look at how a number works.')}</p></div>
        <div class="ledger"><a href="{EMAIL}">{icon("mail",24)}{CONTACT}{icon("arrow")}</a>
          <a href="{folder}aera-press-kit.zip" download>{icon("download",24)}{download}{icon("arrow")}</a></div>
      </section>
    </div>
  </div>'''
    stills_meta = [{'@type':'ImageObject', 'name':'Aera · '+name+' · '+t(look.capitalize()),
                    'contentUrl':BASE+'/'+screen(lang,slug,look), 'inLanguage':lang, 'caption':caption,
                    'width':width, 'height':height} for slug,name,caption in screens for look in ('light','dark')]
    draw('press',lang,t(TITLE),description,t('Writing about Aera?'),t('Here are the original screenshots, app icon and facts in one download. You can also pick just the files you need.'),content,
         extra=extra,art='day',schema={'@type':'AboutPage', 'image':stills_meta},script='press',
         head='<link rel="stylesheet" href="assets/journal/press.css">')


if __name__ == '__main__':
    archive()
    for lang in LANGUAGES:
        render(lang)
