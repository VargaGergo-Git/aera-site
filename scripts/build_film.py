"""A one-minute, self-paced introduction built from the same examples as the homepage."""
import re
from html import escape
from journal.languages import BASE, FILES, HOME, LANGUAGES, ROOT, translate
from journal.layout import draw, icon, link
from journal.film import artwork

TITLE = 'Aera in a minute'
DESC = 'Two nights with the same amount of sleep. Two different Recovery scores. Explore nine examples of how Aera uses your Apple Health history.'
PLAY, PAUSE = 'Play', 'Pause'
MOMENTS = (
    ('mornings',8,'Same sleep. Different recovery.',
     'Both nights show 7 h 46 m of sleep. Recovery was 82 on Saturday and 44 on Monday. Aera also looks at what your heart and breathing did overnight.',
     'How Recovery works','learn','how-aera-works-out-your-recovery-score.html'),
    ('range',7,'Is 71 ms normal?',
     'It is here. Earlier nights put 71 ms at the top of this person’s normal range of 58–71 ms.',
     'How Aera finds your range','learn','how-aera-works-out-your-usual.html'),
    ('steps',6,'Ahead of your usual Wednesday.',
     '4,622 steps so far. Aera looks back at other Wednesdays at this hour to put today’s walk in context.',
     'How step counts work','learn','how-many-steps-are-enough.html'),
    ('climb',5,'Up to Seceda.',
     'A loop through the Dolomites. Trace the climbs and descents along all 10.23 km of the route.',
     'Plan a route','plan',''),
    ('flyover',6,'Back over the trail.',
     'Flyover follows the route you recorded. Move along the trail and see where you stopped for a photo.',
     'Explore Flyover','flyover',''),
    ('record',6,'1:39 faster.',
     'You ran 5 km in 23:40. Aera checked your past runs and found you’d beaten your best by 1 minute and 39 seconds.',
     'Explore fitness trends','learn','how-fitness-trends-work.html'),
    ('night',7,'Four minutes apart.',
     'On Monday, Aera estimated a sleep need of 7 h 50 m. The watch recorded 7 h 46 m of sleep.',
     'How sleep need works','learn','how-sleep-need-and-debt-work.html'),
    ('heart',8,'The heart petal.',
     'Resting heart rate brings this Body age estimate down by four months. Open the flower to see what else counts.',
     'How body age works','home','#age'),
    ('aera',7,'Aera knows your normal. And shows its work.',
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
    for i, (row, (scene, art)) in enumerate(zip(MOMENTS,artwork(lang,home),strict=True)):
        name, seconds, title, caption, cta, page, end = row
        title, caption = t(title), t(caption)
        pointer = url+'#'+name
        parts.append({'@type':'WebPageElement','@id':pointer,'position':i+1,'url':pointer,
                      'name':title,'description':caption,'inLanguage':lang})
        img = {'seceda':'film/seceda','map':'home/seceda'}.get(scene,'home/'+scene)
        loading = 'fetchpriority="high"' if not i else 'loading="lazy" decoding="async"'
        articles.append(f'''<article class="moment {name}-scene" id="{name}" data-seconds="{seconds}" aria-labelledby="name-{name}">
          <div class="art {scene}-land" aria-hidden="true">
            <img class="horizon" src="assets/{img}.webp" width="1774" height="887" {loading} alt="">
            <div class="piece">{art}</div>
          </div>
          <div class="narration">
            <h2 id="name-{name}">{escape(title)}</h2><p>{escape(caption)}</p>
            {link(pages[page]+end,t(cta),'download' if page=='get' else 'arrow')}
          </div>
        </article>''')
    story = {'@type':'CreativeWork','@id':url+'#story','name':t(TITLE),'description':t(DESC),
             'inLanguage':lang,'isAccessibleForFree':True,'url':url,'about':{'@id':BASE+'/#app'},'hasPart':parts}
    content = f'''<section id="story" aria-labelledby="story-name">
    <div class="story-top"><h1 id="story-name">{t(TITLE)}</h1></div>
    <div class="transport needs-js">
      <button class="run" data-play="{t(PLAY)}" data-pause="{t(PAUSE)}" aria-label="{t(PLAY)}">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 4Q6 1.4 8.6 3l12 7.3q2.4 1.7 0 3.4L8.6 21Q6 22.6 6 20Z"/><path d="M8 5v14m8-14v14"/></svg>
        <span>{t(PLAY)}</span>
      </button>
      <button class="back" aria-label="{t('Previous screen')}">{icon('arrow')}</button>
      <div class="markers">{'<i></i>'*len(parts)}
        <input type="range" min="1" max="{len(parts)}" step="1" value="1" aria-labelledby="story-name">
      </div>
      <button class="ahead" aria-label="{t('Next screen')}">{icon('arrow')}</button>
      <span class="counter" aria-hidden="true">1 / {len(parts)}</span>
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
         head='<link rel="stylesheet" href="assets/journal/film.css">')


if __name__ == '__main__':
    for language in LANGUAGES:
        build(language)
