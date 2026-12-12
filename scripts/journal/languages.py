"""Public addresses and the words shared by all Aera editions."""
from functools import lru_cache
from html import escape
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[2]
BASE = 'https://aerahealth.app'
LANGUAGES = {
    'en':'English', 'hu':'Magyar', 'de':'Deutsch', 'es':'Español', 'fr':'Français',
    'it':'Italiano', 'ja':'日本語', 'pt-BR':'Português (Brasil)', 'pt-PT':'Português (Portugal)', 'zh-Hant':'繁體中文'
}
REGIONS = dict(zip(LANGUAGES, ('en_US','hu_HU','de_DE','es_ES','fr_FR','it_IT','ja_JP','pt_BR','pt_PT','zh_TW'), strict=True))
LANG = ('en', 'hu', 'de')
HOME = {lang: '/' if lang == 'en' else f'/{lang.lower()}.html' for lang in LANGUAGES}


def paths(stem, hu=None, de=None):
    urls = {lang: f'/{stem}-{lang.lower()}.html' for lang in LANGUAGES}
    urls['en'] = f'/{stem}.html'
    if hu:
        urls['hu'] = f'/{hu}.html'
    if de:
        urls['de'] = f'/{de}.html'
    return urls


FILES = {
    'board': paths('requests','otletek','wuensche'),
    'log': paths('whats-new','ujdonsagok','neuigkeiten'),
    'support': paths('support','sugo','hilfe'),
    'privacy': paths('privacy','adatvedelem','datenschutz'),
    'terms': paths('terms','felhasznalasi-feltetelek','nutzungsbedingungen'),
    'flyover': paths('flyover'),
    'lost': {'en': '/404.html'},
    **{page: {lang: f'/{page}/' if lang == 'en' else f'/{page}/{lang.lower()}/' for lang in LANGUAGES}
       for page in ('learn', 'film', 'guides', 'press', 'plan')}
}
HRV = paths('tools/hrv-baseline','tools/hrv-kalkulator','tools/hrv-normalwert-rechner')
DISTANCE = paths('tools/how-far','tools/milyen-messze','tools/wie-weit')


@lru_cache(None)
def messages(lang, group='home'):
    return json.loads((ROOT / 'scripts' / 'locales' / lang / f'{group}.json').read_text())


def translate(value, lang, group='journal'):
    if lang == 'en':
        return value
    if isinstance(value, str):
        return messages(lang, group)[value.replace('\n',' ')]
    return tuple(translate(item, lang, group) for item in value)


def pick(values, lang):
    return values[LANG.index(lang)] if lang in LANG else translate(values[0], lang)


def kit(lang):
    return lambda words: translate(words, lang, 'kit')


MENU = {lang: translate(('Inside Aera','Learn','What’s new','Feature requests','Help'),lang,'home')
        for lang in LANGUAGES}

PICKER = re.compile(r'<details class="language">.*?</details>', re.S)


def pickers(fragment, lang, urls):
    links = ''.join(f'<a lang="{l}" hreflang="{l}" href="{escape(urls[l])}">{name}</a>'
                    for l,name in LANGUAGES.items() if l in urls and l != lang)
    short = {'pt-BR':'BR', 'pt-PT':'PT', 'ja':'日本語', 'zh-Hant':'繁中'}.get(lang,lang.upper())
    title = translate('Language',lang,'home')
    def rewrite(match):
        globe = re.search(r'<svg.*?</svg>', match[0])
        label = short if globe else LANGUAGES[lang]
        return (f'<details class="language"><summary aria-label="{escape(title)} · {label}">'
                f'{globe[0] if globe else ""}<span>{label}</span></summary><div>{links}</div></details>')
    return PICKER.sub(rewrite, fragment)


def alternates(urls):
    return ''.join(f'<link rel="alternate" hreflang="{lang}" href="{BASE}{path}">\n'
                   for lang, path in {**urls,'x-default':urls['en']}.items())
