"""Render the homepage and article previews from Aera’s real screens and web story."""
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import sync_playwright
from journal.covers import ALT, SHARED, asset
from journal.languages import FILES, HOME, ROOT

CARD = """
.top :is(nav,.look,.get),.skip,.hero :is(.what,.buy,.terms),.clock { display:none!important }
.top { padding:0!important; inset:62px auto auto 72px!important }
.top .brand { font-size:46px; gap:16px }
.top .brand img { width:64px; height:64px; border-radius:15px }
.live .hero { padding:0!important; inset:178px auto auto 72px!important; width:560px!important }
.live .hero h1, .live .hero h1 em { max-width:none!important; text-wrap:balance; overflow-wrap:normal }
.live .hero h1 { width:var(--room) }
"""


def card(browser,lang,site):
    """The opening of the front page in this language: its own headline, phones and valley, without the buttons."""
    page = browser.new_page(viewport={'width':1200,'height':630},color_scheme='light')
    page.route('https://**/*',lambda route:route.abort())
    page.goto(site+HOME[lang],wait_until='load')
    page.wait_for_function('window.__day')
    page.add_style_tag(content=CARD)
    page.evaluate('document.fonts.ready')
    page.evaluate("Promise.all(Array.from(document.querySelectorAll('.phones img'),img=>img.decode().catch(()=>{})))")
    page.evaluate('__day.go(0)')
    page.wait_for_timeout(1200)
    page.evaluate("""() => {
      const title = document.querySelector('.hero h1'), phones = document.querySelector('.phone.left').getBoundingClientRect();
      const room = phones.left - 72 - 28;
      title.style.setProperty('--room',room+'px');
      const range = document.createRange(); range.selectNodeContents(title);
      for (let size=92; ; size--) {
        if (size < 40) throw new Error('Headline too long');
        title.style.fontSize = size+'px';
        const box = range.getBoundingClientRect();
        if (box.right <= phones.left-28 && box.bottom <= 520 && title.scrollWidth <= room+1) break;
      }
    }""")
    page.wait_for_timeout(200)
    img = page.screenshot(type='jpeg',quality=92)
    page.close()
    return img


def serve():
    """The valley is drawn with files the page fetches, so it needs an address, not a file path."""
    class Quiet(SimpleHTTPRequestHandler):
        def log_message(self,*_): pass
    server = ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT))
    Thread(target=server.serve_forever,daemon=True).start()
    return f'http://127.0.0.1:{server.server_port}'


EDITORIAL = """
html { scroll-padding:0; --round: Nunito, sans-serif }
body.film { --frame:720px; --radius:0px; --art-width:810px; background:white }
.moment:not([hidden]) { display:block; margin:0 }
.moment[hidden],.narration { display:none }
.moment .art { width:100%; height:720px; margin:0 }
.art .brand { position:absolute; top:54px; left:63px; font-size:42px; letter-spacing:-.05em; font-weight:860; gap:12px; color:#153c2e }
.art .brand img { width:58px; height:auto }
.seceda-land .brand, .night-land .brand, #moon .brand { color:white }
.day-land .piece { margin-top:-125px }
.morning-land .piece { margin-top:18px }
.seceda-land .piece { width:690px; margin:72px 0 0 10% }
.seceda-land .credit { position:absolute; bottom:20px; right:22px; background:#0a1c25b8; color:white; padding:6px 12px; border-radius:8px; font-size:17px }
.study-land::after { background:none }
.journal-land .preview-device { margin-left:22%; justify-self:start }
.journal-land .horizon { object-position:78% 50% }
.journal-land::after { background:none }
#steps .piece { width:753px; margin-top:-86px }
.preview-device { grid-area:1/1; align-self:start; position:relative; width:586px; margin:56px auto 0; aspect-ratio:1100/2249; filter: drop-shadow(0 28px 80px #1c23274a) }
.preview-device .screen {position:absolute; left:5.33%; top:2.5%; width:89.34%; height:95%; border-radius:14%/6.44% }
.preview-device .case {position:absolute; width:100%; height:100%; inset:0}
"""


def covers(browser, lang):
    page = browser.new_page(viewport={'width':1280,'height':720},reduced_motion='reduce',color_scheme='light')
    page.route('https://**/*',lambda route:route.abort())
    page.goto((ROOT/FILES['film'][lang].strip('/')/'index.html').as_uri())
    page.add_style_tag(content=EDITORIAL)
    page.evaluate("""([base,code,studies]) => {
      const brand = document.querySelector('.brand');
      const body = document.body;
      body.replaceChildren(...document.querySelectorAll('.moment'));
      body.querySelectorAll('#aera,#flyover,.narration').forEach(el => el.remove());
      for (const moment of body.children) {
        moment.inert = false;
        moment.classList.remove('active');
      }
      document.querySelector('.seceda-land').insertAdjacentHTML('beforeend',
        '<small class="credit">© Rui Veiga · openstreetmap.org/copyright · Open-Meteo</small>');

      function illustration(name,style,scene,phone) {
        const moment = document.createElement('article');
        moment.id = name;
        moment.className = 'moment';
        moment.innerHTML = '<div class="art '+style+'-land"><img class="horizon" src="'+base+'assets/'+scene+'"></div>';
        if (phone) moment.firstChild.insertAdjacentHTML('beforeend',
          '<div class="preview-device"><img class="screen" src="'+base+'assets/screens/'+code+'/'+phone+'.webp">' +
          '<img class="case" src="'+base+'h/frame.webp"></div>');
        body.append(moment);
      }
      for (const [name,study] of Object.entries(studies)) illustration(name,'study','journal/'+study+'-study.svg');
      illustration('sleep','morning','home/morning.webp','sleep-room');
      illustration('vitals','day','home/day.webp','vitals');
      illustration('book','journal','journal/sketchbook.webp','learn');
      for (const art of document.querySelectorAll('.art')) art.append(brand.cloneNode(true));
      for (const img of document.images) img.loading = 'eager';
    }""",[ROOT.as_uri()+'/',lang.lower(), SHARED if lang=='en' else {}])
    page.evaluate('document.fonts.ready')
    page.evaluate('Promise.all(Array.from(document.images,img=>img.decode()))')
    for name in ALT:
        if lang!='en' and name in SHARED:
            continue
        page.evaluate("""id => {
          for (const moment of document.body.children) moment.hidden = moment.id !== id;
        }""",name)
        art = page.locator('#'+name+' .art')
        if art.evaluate("""el => {
            const rect = el.getBoundingClientRect();
            return rect.top !== 0 || rect.bottom !== innerHeight || rect.width !== innerWidth ||
              Array.from(el.querySelectorAll('.piece,.piece div,.piece span,.piece b')).some(
                x=>x.clientWidth && x.scrollWidth > x.clientWidth+2);
        }"""):
            raise ValueError(f'Text does not fit in the {name} preview for {lang}')
        page.screenshot(path=ROOT/asset(name,lang),quality=86)
    page.close()


if __name__ == '__main__':
    """build_social.py [home] : every preview, or only the ten front page cards."""
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome',args=['--mute-audio'])
        (ROOT/'assets/covers').mkdir(exist_ok=True)
        site = serve()
        for lang in HOME:
            if sys.argv[1:] != ['home']:
                covers(browser,lang)
            (ROOT/'assets'/f'og-{lang.lower()}.jpg').write_bytes(card(browser,lang,site))
        browser.close()
