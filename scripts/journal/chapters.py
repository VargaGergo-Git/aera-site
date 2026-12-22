"""The poster and the pictures of each version: its own place, its own colour, real screens."""
import json
import re

from .languages import ROOT

# Each painting is 1774 x 887. The route follows the path that is painted in it, from the foot of the
# picture to where the path ends: (x, y, how wide the path looks there).
WAYS = {
    'winter': ((1190,900,17), (1085,852,15.5), (985,797,14), (885,740,12.5), (775,697,11.5), (670,662,10.5), (575,634,9.6), (527,612,9),
               (522,590,8.4), (553,566,7.6), (598,549,7), (630,540,6.4), (648,531,6)),
    'november': ((728,900,19), (742,852,17), (778,803,15.5), (842,757,14), (925,718,12.4), (1015,687,10.8), (1105,657,9.6), (1180,632,8.6),
                 (1240,614,7.8), (1274,603,7), (1266,590,6.4), (1222,578,5.8), (1264,565,5.4), (1318,547,5), (1349,531,4.6),
                 (1318,519,4.2), (1284,510,3.9), (1260,502,3.6), (1284,494,3.3), (1316,485,3), (1338,479,2.8)),
    'park': ((262,900,20), (278,850,18), (302,815,16), (318,794,14.5), (280,772,14), (205,746,13), (142,722,12), (98,695,11), (81,668,10), (92,645,8.6),
             (124,624,7.4), (160,607,6.6), (196,594,6), (240,587,5.8), (286,589,5.6), (322,601,5.4), (400,604,5.4), (520,601,5.2), (620,601,5.2),
             (720,601,5.4), (820,602,5.6), (900,606,6), (980,614,6.6), (1040,627,7.4), (1080,643,8.4), (1102,661,9.4), (1104,681,10.2), (1080,702,11),
             (1030,722,11.6), (960,742,12.2), (880,757,12.8), (780,769,13.2), (680,777,13.6), (580,783,14), (480,787,14.2), (400,790,14.4), (338,790,14.6)),
}
# Who stands on the path stands in front of the route.
WALKERS = {'park': 'M225 697Q230 691 235 697L236 703L242 712L241 722L238 732L238 745L240 760L234 763L231 748L226 744L220 751L216 748L224 738L222 726L216 718L219 707L225 703Z',
           'november': 'M1233 535L1241 543L1249 559L1253 573L1244 579L1242 598L1238 615L1229 620L1223 616L1224 592L1222 581L1216 576L1219 557L1226 545Z'}


def smooth(points, steps=10):
    """Points along a soft curve through every given point."""
    out = []
    for i in range(len(points)-1):
        p, q, r = points[max(i-1,0)], points[i], points[i+1]
        s = points[min(i+2,len(points)-1)]
        for k in range(steps):
            t = k/steps
            out.append(tuple(.5*(2*q[j]+(r[j]-p[j])*t+(2*p[j]-5*q[j]+4*r[j]-s[j])*t*t+(3*q[j]-p[j]-3*r[j]+s[j])*t**3) for j in range(3)))
    return out + [points[-1]]


def ribbon(line, grow):
    """The route as a shape that narrows with distance."""
    left, right = [], []
    for i, (x, y, w) in enumerate(line):
        a, b = line[max(i-1,0)], line[min(i+1,len(line)-1)]
        dx, dy = b[0]-a[0], b[1]-a[1]
        n = (dx*dx+dy*dy)**.5 or 1
        h = w*grow/2
        left.append(f'{x-dy/n*h:.1f} {y+dx/n*h:.1f}')
        right.append(f'{x+dy/n*h:.1f} {y-dx/n*h:.1f}')
    return 'M' + 'L'.join(left + right[::-1]) + 'Z'


def way(art):
    points = WAYS[art]
    if not points:
        return ''
    line = smooth(points)
    x, y, w = line[-1]
    centre = 'M' + 'L'.join(f'{px:.0f} {py:.0f}' for px, py, _ in line)
    return (f'<svg class="way" viewBox="0 0 1774 887"><mask id="walk-{art}" maskUnits="userSpaceOnUse" x="0" y="0" width="1774" height="900">'
            f'<path pathLength="1" d="{centre}"/>' + (f'<path class="walker" d="{WALKERS[art]}"/>' if art in WALKERS else '') + '</mask>'
            f'<g mask="url(#walk-{art})"><path class="casing" d="{ribbon(line,1.75)}"/>'
            f'<path class="line" d="{ribbon(line,1)}"/></g><circle class="end" cx="{x}" cy="{y}" r="{w*1.25:.1f}"/></svg>')


# Taken by day only so far, in English.
SOLO = ('pressure', 'outing', 'races', 'step', 'downtown', 'sights', 'replay', 'history', 'nearby', 'cardio', 'zones', 'export', 'bedtimes', 'vo2', 'settle',
        'fastest', 'reads', 'hours', 'ready')


# Real screens, by where the site keeps them. Screens with a night twin follow the page's own light and dark.
def twin(lang, name):
    folder = '' if lang == 'en' else lang.lower() + '/'
    if name in SOLO:
        return f'day/screens/{name}.webp', f'day/screens/{name}.webp', (804, 1748)
    if (ROOT/'day/screens'/f'{name}.webp').exists():
        return f'day/screens/{folder}{name}.webp', f'day/screens/{folder}{name}-dark.webp', (804, 1748)
    return f'assets/screens/{lang.lower()}/{name}.webp', f'assets/screens/{lang.lower()}/{name}-night.webp', (828, 1800)


def phone(lang, kind, name, said):
    case = '<img class="case" src="h/frame.webp" alt="" width="1100" height="2249" loading="lazy">'
    if kind == 'clip':
        folder = '' if lang == 'en' else lang.lower() + '/'
        return (f'<figure class="phone"><video class="l" poster="day/clips/{folder}{name}.webp" width="600" height="1306" muted loop playsinline '
                f'preload="none" data-roll aria-label="{said}"><source src="day/clips/{folder}{name}.mp4" type="video/mp4"></video>{case}</figure>')
    day, night, (w, h) = twin(lang, name)
    return (f'<figure class="phone{" both" if kind == "both" else ""}"><img class="l" src="{day}" alt="{said}" width="{w}" height="{h}" loading="lazy">'
            f'<img class="d" src="{night}" alt="" width="{w}" height="{h}" loading="lazy">{case}</figure>')


def wrist(lang, name, said):
    folder = '' if lang == 'en' else lang.lower() + '/'
    return (f'<figure class="wrist"><video poster="day/clips/{folder}{name}.webp" width="416" height="496" muted loop playsinline preload="none" '
            f'data-roll aria-label="{said}"><source src="day/clips/{folder}{name}.mp4" type="video/mp4"></video>'
            f'<img src="day/art/watch.webp" alt="" width="560" height="880"></figure>')


def land(art, line=''):
    """A painting without its sky, so the version's number can stand behind it."""
    return ('<div class="land" aria-hidden="true">'
            + ''.join(f'<img class="{k}" src="assets/seasons/{art}{night}.webp" width="1774" height="887" loading="{"eager" if art == "winter" else "lazy"}" alt="">'
                      for k, night in (('l', ''), ('d', '-night'))) + line + '</div>')


# The two footpaths along the river in the 3.2 painting (1536 x 1024), both from the upper bridge to the lower one.
BANKS = {
    'near': ((222,168), (150,200), (92,262), (74,330), (108,412), (200,512), (312,570), (384,612), (430,664), (500,705), (610,742), (720,790),
             (830,842), (960,862), (1060,858), (1112,850)),
    'far': ((222,168), (284,158), (345,148), (392,98), (470,73), (560,73), (690,107), (860,130), (1010,165), (1130,203), (1290,262), (1384,322),
            (1444,420), (1432,500), (1402,580), (1428,680), (1392,740), (1300,782), (1256,834), (1180,842), (1112,850)),
}


def even(points, count=41):
    """The same path as evenly spaced points."""
    line = [q[:2] for q in smooth([(*p, 0) for p in points])]
    run = [0]
    for a, b in zip(line, line[1:]):
        run.append(run[-1]+((a[0]-b[0])**2+(a[1]-b[1])**2)**.5)
    out, k = [], 0
    for i in range(count):
        at = run[-1]*i/(count-1)
        while k < len(run)-2 and run[k+1] < at:
            k += 1
        f = (at-run[k])/((run[k+1]-run[k]) or 1)
        out.append([round(line[k][j]+(line[k+1][j]-line[k][j])*f) for j in (0,1)])
    return out


def held(x):
    """The route while the finger holds its middle, x of the way across. The page's script moves it on from here."""
    near, far = even(BANKS['near']), even(BANKS['far'])
    middle = (len(near)-1)/2
    ease = lambda v: 4*v**3 if v < .5 else 1-(2-2*v)**3/2
    line = []
    for i, (p, q) in enumerate(zip(near, far)):
        late = abs(i-middle)/middle*.42
        k = ease(min(1, max(0, (x-late)/(1-.42))))
        line.append([p[j]+(q[j]-p[j])*k for j in (0, 1)])
    return line, line[len(line)//2], ease(x)


def river():
    near, far = even(BANKS['near']), even(BANKS['far'])
    line, (fx, fy), k = held(.62)
    d = 'M' + 'L'.join(f'{x:.0f} {y:.0f}' for x, y in line)
    route = f'<path class="casing" d="{d}"/><path class="line" d="{d}"/>'
    picture = ('<image class="l" href="assets/seasons/river.webp" width="1536" height="1024"/>'
               '<image class="d" href="assets/seasons/river-night.webp" width="1536" height="1024"/>')
    ends = ''.join(f'<circle class="end" cx="{x}" cy="{y}" r="17"/>' for x, y in (near[0], near[-1]))
    return f'''<figure class="river" aria-hidden="true" data-banks='{json.dumps(dict(near=near,far=far),separators=(",",":"))}'>
  <svg viewBox="0 0 1536 1024" preserveAspectRatio="xMaxYMid slice">
    <clipPath id="lens"><circle r="150"/></clipPath>
    <clipPath id="bank"><path d="M196-60C160 70 12 190 6 330C0 452 92 566 236 680C342 764 398 890 430 1090H1540V-60Z"/></clipPath>
    <g class="scene" clip-path="url(#bank)">{picture}{route}{ends}</g>
    <circle class="touch" r="36" transform="translate({fx:.0f} {fy:.0f})"/>
    <g class="glass" transform="translate({fx-225:.0f} {fy-150+340*k:.0f})"><g clip-path="url(#lens)"><g class="zoom" transform="scale(1.75) translate({-fx:.0f} {-fy:.0f})">{picture}{route}</g></g><circle class="rim" r="150"/><circle class="aim" r="13"/></g>
  </svg>
</figure>'''


# The first version in many languages: one phone in each of three.
SPEAKS = (('de', 'recovery', 'Recovery in Aera, in German'), ('ja', 'home', 'Home in Aera, in Japanese'), ('hu', 'vitals', 'Vitals in Aera, in Hungarian'))

# art: the place and the colours. hands: what stands in the poster. tiles: one picture for each of the version's first three lines
# (kind, name, what it shows). A screen appears once on the page, and shows what its line says.
POSTERS = {
    '4.2': dict(art='winter', shape='big', hands=lambda l: land('winter', way('winter')) + phone(l, 'screen', 'home', 'Home in Aera: Plenty of room, with Recovery, Stress and Strain'),
                tiles=(('screen', 'sleep', 'Sleep in Aera: 92, Full night'), ('screen', 'recovery', 'Recovery in Aera: 65, Ready'),
                       ('both', 'vitals', 'Vitals in Aera by day and by night'))),
    '4.1': dict(art='november', shape='big', hands=lambda l: land('november', way('november')) + wrist(l, 'watch', 'A route on Apple Watch with the next turn'),
                tiles=(('clip', 'draw', 'A route drawn on the map with one finger'), ('screen', 'races', 'Race predictions in Aera: 5 km in 31:22, 10 km in 1:05:24'),
                       ('screen', 'step', 'Movement, one part of body age: 13,400 steps a day would take off 2 months'))),
    '4.0.1': dict(art='film', shape='slim'),
    '4.0': dict(art='film', shape='big', hands=lambda l: land('film') + phone(l, 'clip', 'fly', 'Flyover follows a mountain route in 3D'),
                tiles=(('screen', 'settle', 'A trend in Aera: heart rate recovery, 39 bpm, Steady'), ('screen', 'fastest', 'Personal bests in Aera: the three fastest 5 km, from 31:15'),
                       ('screen', 'wear', 'What do you wear? Apple Watch, Garmin, Polar, Oura and more'))),
    '3.3': dict(art='park', shape='big', hands=lambda l: land('park', way('park')) + phone(l, 'screen', 'pressure', 'Blood pressure in Aera: 115 over 75, In range'),
                tiles=(('screen', 'day', 'Your day in Aera: 75, Plenty left'), ('screen', 'vo2', 'A run in Aera: VO₂ max 48.6, plus 1.0 in a month'),
                       ('screen', 'nearby', 'A loop around the reservoir on Aera’s map'))),
    '3.2': dict(art='river', shape='wide', hands=lambda l: river(),
                tiles=(('screen', 'replay', 'Flyover over a whole run'), ('screen', 'downtown', 'A 56-minute walk past the sights of Central Park'),
                       ('screen', 'history', 'All outings in Aera, 89 since September'))),
    '3.1.1': dict(art='orchid', shape='slim'),
    '3.1': dict(art='tongues', shape='wide', hands=lambda l: '<div class="fan">' + ''.join(phone(*x[:1], 'screen', *x[1:]) for x in SPEAKS) + '</div>',
                tiles=(('turn', 'turn', 'A route on Apple Watch: 90 m, turn left'), ('screen', 'cardio', 'Cardio fitness in Aera: 47.4, Steady'),
                       ('screen', 'zones', 'Heart rate zones in Aera and how they moved'))),
    '3.0': dict(art='lake', shape='big', hands=lambda l: land('lake') + phone(l, 'screen', 'outing', 'A hike in Aera, drawn on the map'),
                tiles=(('screen', 'sights', 'A planned walk in Aera: 4.48 km, 56 min, 43 m of climb'), ('clip', 'year', 'The Year Book in Aera'),
                       ('screen', 'fitness', 'Fitness in Aera: weeks and this week’s outings'))),
    '2.3': dict(art='book', shape='big', hands=lambda l: land('book') + phone(l, 'screen', 'age', 'Body age in Aera: 36, 1 year 7 months younger'),
                tiles=(('screen', 'reads', 'Learn in Aera: 55 articles by topic'), ('screen', 'night', 'A night in Aera, stage by stage'),
                       ('screen', 'hours', 'Movement in Aera: 6,222 steps by the afternoon, ahead of a usual day'))),
    '1.3.5': dict(art='glide', shape='slim'),
    '1.3': dict(art='paper', shape='small', tiles=(('screen', 'export', 'Export in Aera, with a PDF of your workouts'),)),
    '1.2': dict(art='bed', shape='small', tiles=(('screen', 'bedtimes', 'Sleep in Aera: when each night of the week began and ended'),)),
    '1.0': dict(art='hut', shape='big', hands=lambda l: land('hut') + phone(l, 'screen', 'ready', 'Recovery in Aera: 63, Ready'), tiles=()),
}


def tile(lang, kind, name, said):
    if kind == 'turn':
        inside = (f'<figure class="wrist"><img class="face" src="day/screens/{name}.webp" alt="{said}" width="416" height="496" loading="lazy">'
                  '<img src="day/art/watch.webp" alt="" width="560" height="880" loading="lazy"></figure>')
    else:
        inside = phone(lang, kind, name, said)
    return f'<div class="shot">{inside}</div>'
