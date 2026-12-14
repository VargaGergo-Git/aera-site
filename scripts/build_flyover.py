"""The original in-app Flyover examples, with a choice of routes and plain terms."""
from html import escape
from journal.layout import BASE, FILES, HOME, draw, icon, link
from journal.languages import LANGUAGES, kit, paths, translate

PLACES = (
    ('braies', 'Braies', 'Lago di Braies, Italy', 'Aera follows a runner along the wooded shore of Lago di Braies.'),
    ('greenlake', 'Seattle', 'Green Lake, Seattle', 'The line follows the edge of Green Lake in Seattle, beside the trees.'),
    ('seawall', 'Vancouver', 'Seawall, Vancouver', 'A runner follows the seawall past boats in the Vancouver marina.'),
)
ANSWERS = (
    ('Which workouts can I replay?', 'Open a walk, run, hike or ride that has a recorded GPS route and tap Flyover. The line follows the route your device saved. An indoor workout without a route can’t be replayed over a map.'),
    ('What if my run came from another watch?', 'Check that the workout has a route. Some apps send a workout to Apple Health without the GPS track. In that case, import the original activity file with the route into Aera.'),
    ('Which Flyovers are free?', 'On a new installation, your latest workout with a route replays for free. If you already had free access to the last seven days of Flyovers, you keep it. A Flyover you’ve already watched for free stays unlocked on that iPhone. Premium opens your full history and lets you fly over a planned route before you go.'),
    ('Can I share it as a video?', 'Yes. Open the workout, choose Share, then Flyover video. A free replay includes the video with an Aera end card. Premium videos finish on your totals. Check the route and the details you want to share before sending it.'),
)


GARMIN = paths('guides/replay-a-garmin-run-in-3d','guides/garmin-futas-3d-visszajatszasa','guides/garmin-lauf-in-3d-abspielen')


def render(lang):
    t = kit(lang)
    local = lang in ('de','hu')
    def route(slug):
        folder = lang+'/' if local and slug!='braies' else ''
        return folder+'place-'+slug

    heading = t('Fly over your run.')
    lead = t('Follow the bends in 3D. See where your pace changed, and what your heart was doing at the time.')
    desc = t('Replay a run, walk, hike or ride with Flyover in Aera for iPhone. Choose one of three real app recordings and see how to replay your own GPS route.')
    trips = [(slug,*t(fields)) for slug,*fields in PLACES]
    answers = t(ANSWERS)
    name,_,place,caption = trips[-1 if local else 0]
    places = ''.join(f'<button type="button" aria-pressed="{str(slug==name).lower()}" data-route="{slug}" data-media="{route(slug)}" data-place="{escape(location)}" data-caption="{escape(alt)}">{label}</button>' for slug,label,location,alt in trips)
    choices = ''.join(f'<a href="media/k/{route(slug)}.mp4">{label}</a>' for slug,label,_,_ in trips)
    extra = f'''<div class="route-desk">
        <div class="route-console needs-js">
          <div class="tabs" role="group" aria-label="{t('Choose a run')}">{places}</div>
          <div class="route-player">
            <button type="button" aria-label="{t('Play run')}" id="run-toggle" data-pause="{t('Pause run')}"><svg aria-hidden="true" viewBox="0 0 24 24" width="23" height="23"><path d="M7 4q0-2 2-1l12 8q1.5 1 0 2L9 21q-2 1-2-1Z"/><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg></button>
            <input id="seek-run" data-time="{t('{time} of 9 seconds')}" type="range" min="0" max="9" value="0" step="0.05" aria-label="{t('Position in the run preview')}">
            <span id="seconds">0:00</span>
          </div>
          <p aria-live="polite" id="location">{place}</p>
          <p id="route-error" hidden>{t('Preview unavailable. Try another route.')} <a href="{FILES['film'][lang]}?t=27">{t('Watch the film')}</a></p>
        </div>
        <noscript><div class="route-links">{choices}</div></noscript>
        <div class="handset">
          <video class="screen" id="outing" muted playsinline preload="none" width="480" height="1044" aria-label="{escape(caption)}" poster="img/k/{route(name)}-480.webp" src="media/k/{route(name)}.mp4"></video>
          <img class="case" src="h/frame.webp" alt="" width="1100" height="2249">
          <button type="button" class="tap-run needs-js" data-pause="{t('Pause run on phone')}" aria-label="{t('Play run on phone')}"></button>
        </div>
      </div>'''
    faqs = ''.join(f'<details><summary>{escape(q)}</summary><p>{escape(a)}</p></details>' for q,a in answers)
    body = f'''
  <div class="page-sheet">
    <div class="column">
      <section class="film-row">
        <div>
          <h2>{t('One more lap.')}</h2>
          <p>{t('This is what a turn looks like from above. Watch the orange line grow behind the runner as the camera follows the water’s edge.')}</p>
          {link(HOME[lang]+'#replay',t('Explore the Seceda climb'),'mountains')}
        </div>
        <figure>
          <video aria-label="{t('A runner rounds the water’s edge in this silent 15-second Flyover.')}" controls muted playsinline preload="none" poster="media/web/replay-wide-d11989a6-p4.jpg" width="1280" height="860">
            <source src="https://media.aerahealth.app/media/web/replay-wide-d11989a6.mp4" type="video/mp4">
          </video>
          <figcaption class="quiet">{t('Flyover in Aera · 15 seconds · Apple Maps')}</figcaption>
        </figure>
      </section>
      <section class="prompts" id="your-route">
        <div>
          <h2>{t('Replay your own route')}</h2>
          <p>{t('Open your workout in Aera. Tap Flyover and move along the timeline to see the run again.')}</p>
          {link(GARMIN[lang],t('Import a Garmin run'))}
        </div>
        <div class="route-faq">{faqs}</div>
      </section>
      <section class="prompts next-run">
        <picture><source media="(max-width: 700px)" srcset="media/web/f0efb19112.jpg"><img loading="lazy" src="media/web/108d4e45cb.jpg" alt="{t('The line curves around the coast at Tamarama in Sydney.')}" width="1206" height="1180"></picture>
        <div>
          <span class="kicker">{icon("pin")}{t('Tamarama, Sydney · Apple Maps')}</span>
          <h2>{t('Where will you run next?')}</h2>
          <p>{t('Plan a loop, take it with you on your iPhone or Apple Watch, then see how the run unfolded.')}</p>
          <div class="row-actions"><a class="action" href="/get/flyover/{lang.lower()}/">{t('Get Aera')}{icon("download",18)}</a>{link(FILES['plan'][lang],translate('Explore routes in Aera',lang,'home'))}</div>
        </div>
      </section>
    </div>
  </div>'''
    schema = {'hasPart':{'@type':'FAQPage', '@id':BASE + FILES['flyover'][lang] + '#your-route', 'mainEntity':[
        {'@type':'Question', 'name':q, 'acceptedAnswer':{'@type':'Answer', 'text':a}} for q,a in answers]}}
    draw('flyover',lang,t('Flyover in Aera | Replay a GPS route in 3D on iPhone'),desc,heading,lead,body,extra=extra,
         script='routes',head='<link rel="stylesheet" href="assets/journal/routes.css">',schema=schema)


if __name__ == '__main__':
    for lang in LANGUAGES:
        render(lang)
