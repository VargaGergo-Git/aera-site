"""Illustrations for the nine moments, using the homepage readings and the recorded Seceda route."""
from html import escape
import json
import re
from .languages import ROOT, translate


def recovery(t, home):
    heart = '<svg viewBox="0 0 24 24" width="23" height="23" aria-hidden="true"><path d="M21.5 11.6a9.5 9.5 0 1 1-3.1-6.7l2 2m.3-5-.2 5.4-5.3-.1"/><path fill="currentColor" stroke="none" d="M12 17.9C9.8 16.7 6.7 14 6.7 11.5c0-3.1 3.8-4 5.3-1.6 1.5-2.4 5.3-1.5 5.3 1.6 0 2.5-3.1 5.2-5.3 6.4Z"/></svg>'
    scores = re.findall(r'<div class="score"[^>]*><strong>(\d+)</strong>',home)
    dials = []
    for day, score in zip(('Sat','Mon'),map(int,scores),strict=True):
        dials.append(f'''<div class="score-dial">
          <svg class="rim" viewBox="0 0 200 200">
            <circle class="track" cx="100" cy="100" r="95"/>
            <circle class="sweep" cx="100" cy="100" r="95" pathLength="100" stroke-dasharray="{score} 100" transform="rotate(-90 100 100)"/>
            <circle class="tip" cx="100" cy="5" r="4.3" transform="rotate({score * 3.6:.1f} 100 100)"/>
          </svg>
          {heart}<b>{score}</b><span>{t(day)}</span>
        </div>''')
    return f'''<div class="twins">{''.join(dials)}</div>
       <div class="equal-time">{t('Asleep')} <strong>{t('7 h 46 m')}</strong></div>'''


def range_chart(t, home):
    trace = re.search(r'<svg viewBox="0 0 480 156".*?<g>(.*?)</g>',home,re.S)[1]
    return f'''<div class="range-art">
      <div><span>{t('HRV')}<b>71 <small>ms</small></b></span><span>{t('Normal range')}<b>{t('58–71 ms')}</b></span></div>
      <svg viewBox="0 0 480 156"><rect y="20" width="480" height="104" rx="8"/>{trace}<circle class="tip" cx="472" cy="20" r="10"/></svg>
    </div>'''


def climb(t):
    route = (ROOT / 'assets/home/seceda.js').read_text().split('route: ',1)[1].split(',\n',1)[0]
    points = json.loads(route)
    heights = [p[1] for p in points]
    bottom, top = min(heights), max(heights)
    line = ' '.join(f'{i*640/(len(points)-1):.1f},{107-(p[1]-bottom)*90/(top-bottom):.1f}' for i,p in enumerate(points))
    return f'''<div class="summit"><span>{t('Seceda, Dolomites')}</span><b>{t('10.23 km')}</b>
      <span>{t('664 m ascent')}</span>
      <svg viewBox="0 0 640 124"><path d="M{line}V121H0Z"/><path class="draw" pathLength="1" d="M{line}"/></svg>
    </div>'''


def ribbon(t):
    # Stage changes from the 23 November sample, in the coordinates of the app graph.
    starts = [268.5,342,387.5,411.5,507.5,546.5,559,622.5,640.5,679.5,
              770.5,795.5,852.5,926.5,944,999.5,1047,1064,1104,1135.5]
    lanes = [2,3,1,2,3,1,2,3,1,2,3,1,2,3,1,2,3,1,3]
    path = ['M268.5 152']
    for i, x in enumerate(starts[1:-1],1):
        gap = min(19, (x-starts[i-1])/2, (starts[i+1]-x)/2)
        y, new_y = 32 + 60*lanes[i-1], 32 + 60*lanes[i]
        path.append(f'H{x-gap}C{x} {y} {x} {new_y} {x+gap} {new_y}')
    bars = ''.join(f'<path d="M268 {y}H1136"/>' for y in (32,92,152,212))
    return f'''<div class="sleep-art"><div><span>{t('Asleep')}<b>{t('7 h 46 m')}</b></span>
       <span>{t('Sleep need')}<b>{t('7 h 50 m')}</b></span></div>
      <svg viewBox="248 0 908 248">
        <defs><linearGradient id="depth" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#83e9f1"/><stop offset=".52" stop-color="#a1b5ff"/><stop offset="1" stop-color="#ae8aff"/></linearGradient></defs>
        <g>{bars}</g><path class="draw" pathLength="1" d="{''.join(path)}H1135.5"/>
        <path d="M380 32h15m393 0h15m253 0h15"/>
      </svg></div>'''


def flower(home):
    svg = re.search(r'<svg class="bloom".*?</svg>',home,re.S)[0]
    svg = re.sub(r' (?:role|tabindex|aria-label|data-part)="[^"]*"', '',svg)
    return '<div class="flower-art">'+svg+'</div>'


def artwork(lang, home):
    t = lambda key: escape(translate(key,lang,'home'))
    steps = {'en':'4,622','de':'4.622','it':'4.622','fr':'4 622','hu':'4 622','pt-BR':'4.622','ja':'4,622','zh-Hant':'4,622'}.get(lang,'4622')
    return (
        ('morning',recovery(t,home)),
        ('day',range_chart(t,home)),
        ('day',f'''<div class="pace-ring"><svg viewBox="0 0 300 300">
          <circle cx="150" cy="150" r="129"/>
          <path d="M52 238A132 132 0 1 1 248 238"/>
          <path class="draw" d="M52 238A132 132 0 0 1 20 128" pathLength="1"/>
          <circle cx="20" cy="128" r="12" class="tip"/>
        </svg><div><svg viewBox="0 0 24 24"><circle cx="14" cy="4" r="2"/><path d="m6 11 2-3 5-1 3 5 3 1M13 7l-3 7 5 3 1 5m-6-8-2 5-4 3"/></svg><b>{steps}</b>{t('Steps')}</div></div>'''),
        ('seceda',climb(t)),
        ('map','''<svg class="route-line" viewBox="0 0 1600 817" preserveAspectRatio="xMidYMid slice">
          <path id="summit-trail" pathLength="1" d="M1000,414 985,410 992,407 999,400 997,394 990,390 997,387 995,384 1020,375 1024,357 1035,349 1034,342 1029,334 1030,326 1052,319 1054,313 1071,316 1065,317 1060,308 1053,301 1035,297 1009,296 1006,293 1006,287 987,267 972,256 966,243 952,229 936,224 892,217 851,197 821,205 806,210 800,218 784,222 782,226 783,230 779,237 780,244 769,251 711,248 700,252 690,251 680,255 667,256 653,261 621,267 615,270 613,269 602,272 560,276 555,270 554,261 556,257 555,254 560,248 545,249 463,291 449,293 447,291 432,294 431,290 426,288 407,290 388,299 385,304 385,307 378,332 379,343 383,346 396,348 406,353 420,347 433,345 441,350 454,350 478,339 499,333 504,335 509,341 508,349 520,350 524,358 545,378 548,385 563,392 568,383 604,374 620,365 634,370 662,389 668,396 674,422 695,430 726,423 754,411 793,431 814,439 841,437 880,460 897,465 905,471 915,472 940,490 944,494 946,505 964,521 965,532 969,537 998,553 1011,558 1024,558 1024,545 1014,532 1019,530 1025,504 1025,492 1020,471 1028,455 1021,441 1024,432 1021,434 1020,428 1017,425 1006,424 1000,417"/>
          <use href="#summit-trail"/>
        </svg><div class="overlook">Flyover</div>'''),
        ('morning',f'''<div class="medal"><div><span>{t('Best 5 km')}</span><b>23:40</b></div></div>'''),
        ('night',ribbon(t)),
        ('morning',flower(home)),
        ('day','<div class="signature"><img src="assets/icon-300.png" alt="" width="300" height="300"><b>Aera</b></div>'),
    )
