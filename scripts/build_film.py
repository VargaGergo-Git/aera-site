"""A one-minute, self-paced introduction built from the same examples as the homepage."""
import re
from html import escape
from journal.languages import BASE, FILES, HOME, LANGUAGES, ROOT, translate
from journal.layout import draw, icon, link
from journal.film import artwork

TITLE = 'Aera in a minute'
DESC = 'Same sleep, different Recovery scores. See what Aera noticed in one minute.'
PLAY, PAUSE = 'Play', 'Pause'
MOMENTS = (
    ('night',7,'Why am I still tired?',
     'You slept almost eight hours. Your resting pulse was higher than usual.',
     'How sleep need works','learn','how-sleep-need-and-debt-work.html'),
    ('mornings',7,'Same sleep. Different morning.',
     'Your Recovery score fell from 82 on Saturday to 44 on Monday.',
     'How Recovery works','learn','how-aera-works-out-your-recovery-score.html'),
    ('range',8,'Is 52 ms low for me?',
     'Yes. Your HRV is usually 58–71 ms. Your resting pulse rose from 50 to 57 bpm.',
     'How Aera finds your range','learn','how-aera-works-out-your-usual.html'),
    ('steps',6,'Did I move enough today?',
     'You took Monday off. By Wednesday afternoon, you’ve walked more than you usually do by this time.',
     'How step counts work','learn','how-many-steps-are-enough.html'),
    ('climb',7,'Where could I go?',
     'Choose a time or distance. Aera finds a loop and shows you the climbs before you leave.',
     'Explore routes in Aera','plan',''),
    ('flyover',6,'Where did the trail take me?',
     'Flyover retraces a recorded hike in 3D. Follow the orange dot along the ridge at Seceda.',
     'Explore Flyover','flyover',''),
    ('record',6,'Am I getting faster?',
     'Your fastest 5 km went from 25:19 to 23:40.',
     'Explore fitness trends','learn','how-fitness-trends-work.html'),
    ('heart',7,'What goes into body age?',
     'Resting heart rate brings this body age estimate down by four months. Open the flower to see what else counts.',
     'How body age works','home','#age'),
    ('aera',6,'Aera knows your normal. And shows its work.',
     'Your health numbers stay on your iPhone. No account.',
     'Get Aera on iPhone','get',''),
)


def build(lang):
    t = lambda key: translate(key,lang,'home')
    home = (ROOT / (HOME[lang].lstrip('/') or 'index.html')).read_text()
    credits = re.search(r'<dialog id="credits".*?</h3>(.*?)</dialog>',home,re.S)[1].rstrip()
    url = BASE+FILES['film'][lang]
    pages = {**{k:v[lang] for k,v in FILES.items() if lang in v},'home':HOME[lang],'get':'/get/closing/'+lang.lower()+'/'}
    articles, parts = [], []
    illustrations = artwork(lang,home)
    for i, (name, seconds, title, caption, cta, page, end) in enumerate(MOMENTS):
        scene, art = illustrations[name]
        title, caption = t(title), t(caption)
        pointer = url+'#'+name
        parts.append({'@type':'WebPageElement','@id':pointer,'position':i+1,'url':pointer,
                      'name':title,'description':caption,'inLanguage':lang})
        img = {'seceda':'film/seceda','map':'home/seceda'}.get(scene,'home/'+scene)
        loading = 'fetchpriority="high"' if not i else 'loading="lazy" decoding="async"'
        tag, attrs = ('a', f'href="{pages[page]+end}" aria-label="{escape(t(cta))}"') if name=='heart' else ('div', 'aria-hidden="true"')
        back = f'<a class="home-link" href="{HOME[lang]}">{t("Back to Aera")}</a>' if name=='aera' else ''
        articles.append(f'''<article class="moment {name}-scene" id="{name}" data-seconds="{seconds}" aria-labelledby="name-{name}">
          <{tag} class="art {scene}-land" {attrs}>
            <img class="horizon" src="assets/{img}.webp" width="1774" height="887" {loading} alt="">
            <div class="piece">{art}</div>
          </{tag}>
          <div class="narration">
            <h2 id="name-{name}">{escape(title)}</h2><p>{escape(caption)}</p>
            {link(pages[page]+end,t(cta),'download' if page=='get' else 'arrow')}{back}
          </div>
        </article>''')
    story = {'@type':'CreativeWork','@id':url+'#story','name':t(TITLE),'description':t(DESC),
             'inLanguage':lang,'isAccessibleForFree':True,'url':url,'about':{'@id':BASE+'/#app'},'hasPart':parts}
    length = sum(row[1] for row in MOMENTS)
    content = f'''<section id="story" aria-labelledby="story-name">
    <div class="story-top"><h1 id="story-name">{t(TITLE)}</h1></div>
    <div class="transport needs-js">
      <button class="run" data-play="{t(PLAY)}" data-pause="{t(PAUSE)}" data-replay="{t('Watch again')}" aria-label="{t(PLAY)}">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 4Q6 1.4 8.6 3l12 7.3q2.4 1.7 0 3.4L8.6 21Q6 22.6 6 20Z"/><path d="M8 5v14m8-14v14"/><path d="M3 4v6h6M3.3 10a9 9 0 1 1 .8 6"/></svg>
        <span>{t(PLAY)}</span>
      </button>
      <button class="back" aria-label="{t('Previous screen')}">{icon('arrow')}</button>
      <div class="markers">{''.join(f'<i style="flex:{row[1]}"></i>' for row in MOMENTS)}
        <input type="range" min="0" max="{length}" step="1" value="0" aria-labelledby="story-name">
      </div>
      <button class="ahead" aria-label="{t('Next screen')}">{icon('arrow')}</button>
      <span class="counter" aria-hidden="true">0:00 / 1:00</span>
    </div>
    <div class="moments">{''.join(articles)}</div>
    <p class="sr" id="announcement" role="status"></p>
  </section>
  <div class="endnote">
    <p>{t('Shown with sample data.')}</p>
    <details id="sources"><summary>{t('Map credits')}</summary>
      <p>Seceda © <a href="https://www.pexels.com/video/dramatic-peaks-of-seceda-in-the-italian-alps-32070017/">Rui Veiga</a> · <a href="https://www.pexels.com/license/">Pexels</a></p>{credits}
    </details>
  </div>'''
    draw('film',lang,t(TITLE),t(DESC),'','',content,schema={'mainEntity':story},script='film',
         head='<link rel="stylesheet" href="assets/journal/film.css?v=5-3">')


if __name__ == '__main__':
    for language in LANGUAGES:
        build(language)
