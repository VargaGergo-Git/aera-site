"""Artwork for the release notes, based on WhatsNewCover and WhatsNewNightPage in Aera 4.2."""
from math import sin, tau
from .languages import LANG, pick

# The five ridges from WhatsNewCover.swift, in app points.
RIDGES = (
    (.55, 12, 1.9, .12, .40), (.585, 18, 1.5, .58, .26), (.632, 24, 1.2, .31, .14),
    (.698, 28, .95, .83, .06), (.782, 32, .7, .47, 0),
)

# 15–21 November 2026 in Marketing/shoots/latest/facts.md. Wake day, score, minutes asleep and need.
NIGHTS = (
    (15, 99, 468, 469), (16, 56, 386, 469), (17, 94, 521, 468), (18, 91, 509, 469),
    (19, 97, 489, 469), (20, 99, 499, 469), (21, 95, 466, 469),
)

DAYS = ('Sun Mon Tue Wed Thu Fri Sat', 'V H K Sze Cs P Szo', 'So Mo Di Mi Do Fr Sa')
TEXT = {
    'full': ('Full night','Teljes éjszaka','Volle Nacht'),
    'short': ('Short night','Rövid éjszaka','Kurze Nacht'),
    'asleep': ('Asleep','Alvás','Geschlafen'),
    'need': ('Your need','Az igényed','Dein Bedarf'),
    'units': ('{} h {:02} m','{} ó {:02} p','{} Std. {:02} Min.'),
    'week': ('Last 7 nights','Az utolsó 7 éjszaka','Letzte 7 Nächte'),
    'date': ('Nov {}','nov. {}.','{}. Nov.'),
    'hint': ('Compare Monday and Saturday','Hasonlítsd össze a hétfőt és a szombatot','Vergleiche Montag und Samstag'),
    'average': ('1 short night, {} on average','1 rövid éjszaka, átlagosan {}','1 kurze Nacht, im Schnitt {}'),
    'sample': ('Example week','Példahét','Beispielwoche'),
    'movement': ('Movement','Mozgás','Bewegung'),
    'vitals': ('Vitals','Életjelek','Vitalwerte'),
    'switch': ('Night view','Éjszakai nézet','Nachtansicht'),
    'route': ('Aera’s walking route to Saint Mary of Help chapel, with distance, climb and time.',
              'A margitszigeti séta útvonala a távolsággal, a szintemelkedéssel és a menetidővel.',
              'Ein Spaziergang auf der Margareteninsel mit Strecke, Höhenmetern und Gehzeit.'),
    'fly': ('A run along the Seawall in Vancouver, with pace and heart rate along the way.',
            'Futás a vancouveri vízparton, végig látható tempóval és pulzussal.',
            'Lauf am Ufer von Vancouver mit Tempo und Herzfrequenz.'),
    'play': ('Play the run','Futás lejátszása','Lauf abspielen'),
    'pause': ('Pause','Szünet','Pause'),
}


def dawn():
    layers, defs = [], []
    for i, (top, amp, waves, phase, rim) in enumerate(RIDGES):
        def height(k):
            a = k / 96 * waves + phase
            y = .68*sin(tau*a) + .26*sin(tau*(2.3*a+1.7*phase)) + .06*sin(tau*(4.3*a+.6*phase))
            return top*874 + amp*(1-y)
        line = ' '.join(f'{k*10},{height(k):.1f}' for k in range(97))
        defs.append(f'<linearGradient id="ridge{i}" x2="0" y2="1"><stop stop-color="var(--a{i})"/><stop offset=".65" stop-color="var(--b{i})"/></linearGradient>')
        layers.append(f'<path d="M{line}V910H0Z" fill="url(#ridge{i})" stroke-opacity="{rim}"/>')
    return f'''<svg class="ridges" viewBox="0 0 960 874" preserveAspectRatio="none" aria-hidden="true">
  <defs>{''.join(defs)}</defs>{''.join(layers)}</svg>'''


def device(content, lazy=True):
    return f'''<div class="handset">{content}<img class="case" src="h/frame.webp" alt="" width="1100" height="2249"{' loading="lazy"' if lazy else ''}></div>'''


def sleep(lang):
    t = {name: pick(labels,lang) for name, labels in TEXT.items()}
    days = pick(DAYS,lang).split()
    average = sum(night[2] for night in NIGHTS) // len(NIGHTS)
    summary = t['average'].format(t['units'].format(*divmod(average, 60)))
    points, options = [], []
    for j, (date, score, minutes, need) in enumerate(NIGHTS):
        full = minutes >= need-30
        word = t['full' if full else 'short']
        duration = t['units'].format(*divmod(minutes, 60))
        target = t['units'].format(*divmod(need, 60))
        stamp = t['date'].format(date)
        x, y = 25+j*50, 42-(minutes-need)*.52
        if j:
            x0,y0 = last
            points.append(f'C{x0+22} {y0} {x-22} {y:.2f} {x} {y:.2f}')
        else:
            points.append(f'M0 {y:.2f}H{x}')
        last = x, f'{y:.2f}'
        options.append(f'''<label style="--at:{y:.2f}%"{' class="short"' if not full else ''}>
      <input type="radio" name="night" value="{score}" data-label="{word}" data-date="{stamp}" data-slept="{duration}" data-need="{target}" aria-label="{stamp}, {score} {word}, {t['asleep']} {duration}, {t['need']} {target}"{' checked' if j==6 else ''}>
      <span>{days[j]}</span></label>''')
    display = f'''<div class="screen night-reading">
    <div class="score-text"><strong><span id="night-score">{score}</span> <span id="night-word">{word}</span></strong>
    <div class="times"><span>{t['asleep']}<b id="slept">{duration}</b></span><span>{t['need']}<b id="need">{target}</b></span></div></div>
  </div>'''
    return f'''<div class="night-device">
  {device(display, lazy=False)}
  <div class="week">
    <div class="week-head"><b>{t['week']}</b><span id="night-date">{stamp}</span></div>
    <div class="week-average">{summary}</div>
    <div class="week-plot" inert role="radiogroup" aria-label="{t['sample']}">
    <svg viewBox="0 0 350 100" preserveAspectRatio="none" aria-hidden="true">
      <rect x="0" y="26.4" width="350" height="31.2" fill="#7586e6" fill-opacity=".14" stroke="none"/>
      <path d="M0 26.4H350M0 57.6H350" stroke-width=".7" stroke-opacity=".4"/>
      <path d="{''.join(points)}H350" stroke-width="3.5"/>
    </svg>
    {''.join(options)}
    </div>
  </div>
  <span class="week-hint needs-js">{t['hint']}</span>
</div>'''


def views(lang):
    t = {key: pick(labels,lang) for key,labels in TEXT.items()}
    panels = []
    for name in ('movement', 'vitals'):
        def image(night):
            path = name + ('-night' if night else '')
            return f'<img src="assets/screens/{lang.lower()}/{path}.webp" width="828" height="1800" alt="" loading="lazy" decoding="async">'
        panels.append(f'''<button type="button" class="window" disabled aria-pressed="{'true' if name=='vitals' else 'false'}" aria-label="{t[name]} · {t['switch']}">
     <span class="land">{image(False)}{image(True)}</span>
     <span class="room-name">{t[name]}<svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19"><path d="M20.6 14.93A9.1 9.1 0 0 1 9.07 3.4a9.08 9.08 0 1 0 11.53 11.53Z"/></svg><svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19"><circle cx="12" cy="12" r="4.25"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg></span></button>''')
    return '<div class="room-views">'+''.join(panels)+'</div>'


def route(lang):
    return device(f'<img class="screen" src="assets/updates/route-{lang if lang in LANG else "en"}.webp" width="720" height="1566" alt="{pick(TEXT["route"],lang)}" loading="lazy" decoding="async">')


def replay(lang):
    path = (lang+'/' if lang in ('de','hu') else '')+'place-seawall'
    return device(f'''<video class="screen" width="480" height="1044" controls preload="none" muted playsinline aria-label="{pick(TEXT['fly'],lang)}" poster="img/k/{path}-480.webp" src="media/k/{path}.mp4"></video>''')


def play_button(lang):
    return f'''<button type="button" class="play-run needs-js" data-play="{pick(TEXT['play'],lang)}" data-pause="{pick(TEXT['pause'],lang)}">
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20"><path d="M6 3.5v13L16 10Z"/><path d="M7 4v12m6-12v12"/></svg>
    <span>{pick(TEXT['play'],lang)}</span></button>'''
