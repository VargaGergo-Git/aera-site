#!/usr/bin/env python3
"""Pair field notes with the next practical question in the reader's language."""
from html import escape, unescape
import re

from journal.languages import BASE, DISTANCE, HRV, LANGUAGES, ROOT, translate


TOPICS = {
    'apple-watch-hrv-normal-range': ('what-is-hrv', 'why-should-a-watch-compare-me-to-myself'),
    'what-is-a-good-sleep-score': ('what-does-a-sleep-score-mean', 'watch-sleep-stages-are-an-estimate',
                                  'how-much-time-asleep-vs-time-in-bed'),
    'how-much-sleep-do-i-need': ('how-much-sleep-you-actually-need', 'what-is-a-bedtime-window'),
    'should-i-run-after-bad-sleep': ('what-is-sleep-debt', 'what-does-a-readiness-score-mean'),
    'plan-a-running-route': ('how-long-will-this-route-take-me', 'how-long-will-this-climb-take-me'),
    'zone-2-heart-rate-running': ('what-is-zone-2-training', 'what-are-heart-rate-zones'),
    'apple-watch-resting-heart-rate': ('why-is-my-resting-heart-rate-up', 'what-is-sleeping-heart-rate'),
    'apple-watch-vo2-max': ('what-is-vo2max-on-a-watch',),
    'biological-age-apple-watch': ('what-is-biological-age', 'why-does-biological-age-move-slowly'),
}
TOOLS = {
    'what-is-hrv': HRV,
    'how-long-will-this-route-take-me': DISTANCE,
}


def editions(folder, slug):
    page = (ROOT / folder / (slug + '.html')).read_text()
    links = re.findall(r'<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"', page)
    return {lang: url.removeprefix(BASE) for lang, url in links if lang in LANGUAGES}


def link(url):
    title = re.search(r'<h1[^>]*>(.*?)</h1>', (ROOT / url[1:]).read_text(), re.S)[1]
    return f'<a href="{url}">{escape(unescape(title), quote=False)}</a>'


def build():
    changed = 0
    for guide, notes in TOPICS.items():
        guides = editions('guides', guide)
        for note in notes:
            pages = editions('notes', note)
            for lang in LANGUAGES:
                path = ROOT / pages[lang][1:]
                old = path.read_text()
                doc = re.sub(r' *<(p|div) class="(?:meta|next-reading)" data-related-guides>.*?</\1>\n', '', old)
                links = link(guides[lang])
                if note in TOOLS:
                    links += link(TOOLS[note][lang])
                heading = translate('Guides', lang, 'home')
                block = f'<div class="next-reading" data-related-guides><span>{heading}</span>{links}</div>\n'
                start = re.search(r'^<section id="sources">|^ *<h2[^>]*>[^<]+</h2>\s*<ol class="note-sources"', doc, re.M)
                new = doc[:start.start()] + block + doc[start.start():]
                if old != new:
                    path.write_text(new)
                    changed += 1
    print(f'Updated {changed} field notes.')


if __name__ == '__main__':
    build()
