"""Render the homepage and article previews from Aera’s real screens and web story."""
from playwright.sync_api import sync_playwright
from journal.covers import ALT, SHARED, asset
from journal.languages import FILES, HOME, ROOT

CARD = """
:root { --round: Nunito, sans-serif }
.hero { height: 630px }
:root[data-theme=light] .valley { height: 97%; object-position: 50% 75% }
:root[data-theme=light] .hero::after { background: radial-gradient(ellipse 52% 34% at 25% 55%,#e0f0f9a1,transparent) }
:root[data-theme=light] .swifts { width: 84px; top: 16%; left: 44% }
.opening { display: block; position: relative; width: 100%; padding: 0; min-height: 0; height: 100% }
.intro { position: absolute; top: 76px; left: 72px; width: 518px; padding: 0; text-align:left }
.intro .brand { display: flex; font-size: 41px; gap: 12px; margin-bottom: 36px }
.intro .brand img { width: 57px; height: 57px }
.intro h1 { width: 100%; white-space: nowrap; text-wrap: nowrap; max-width: none }
.intro h1 span { margin-top: .35em }
.first-look { display:block; position:absolute; top:33px; width:462px; right:84px; margin:0 }
.first-look [data-peek=age] { width:68%; margin-inline:auto }
.first-look > :not([data-peek=age]),.intro :is(.start,.fine) { display:none }
"""


def card(browser,lang):
    page = browser.new_page(viewport={'width':1200,'height':630},reduced_motion='reduce',color_scheme='light')
    page.route('https://**/*',lambda route:route.abort())
    page.goto((ROOT/(HOME[lang][1:] or 'index.html')).as_uri())
    page.evaluate("""() => {
      const hero = document.querySelector('.hero');
      hero.querySelector('.intro').prepend(document.querySelector('.brand'));
      document.body.replaceChildren(hero);
      for (const img of document.images) img.loading = 'eager';
    }""")
    page.add_style_tag(content=CARD)
    page.evaluate('document.fonts.ready')
    page.evaluate('Promise.all(Array.from(document.images, img=>img.decode()))')
    page.evaluate("""() => {
      const title = document.querySelector('h1'), sub = title.querySelector('span');
      function fit(el,limit,available) {
        for (let size=limit; size>29; size--) {
          el.style.fontSize = size+'px';
          if (el.scrollWidth <= available) return;
        }
        throw new Error('Text is too long');
      }
      fit(sub,48,518);
      fit(title,88,518);
      const edge = el => el.getBoundingClientRect().right;
      if (edge(title) + 32 > document.querySelector('.first-look').getBoundingClientRect().left) throw new Error('Headline too close');
      if (title.getBoundingClientRect().bottom > 444) throw new Error('Title covers the valley');
    }""")
    img = page.screenshot(type='jpeg',quality=94)
    page.close()
    return img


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
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome',args=['--mute-audio'])
        (ROOT/'assets/covers').mkdir(exist_ok=True)
        for lang in HOME:
            covers(browser,lang)
            (ROOT/'assets'/f'og-{lang.lower()}.jpg').write_bytes(card(browser,lang))
        browser.close()
