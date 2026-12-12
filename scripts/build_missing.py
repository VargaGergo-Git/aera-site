"""One static 404 response, with local navigation even at nested addresses."""
from html import escape

from journal.languages import FILES, HOME, LANGUAGES, MENU, translate
from journal.layout import icon, link, render

COPY = {
    'en': ('Off the trail.', 'We couldn’t find this page. The link may be old or the address may have changed.', 'Back to Aera', 'Looking for something?'),
    'hu': ('Itt véget ér az ösvény.', 'Nem találjuk ezt az oldalt. Lehet, hogy régi a link, vagy megváltozott az oldal címe.', 'Vissza az Aerához', 'Mit keresel?'),
    'de': ('Hier endet der Weg.', 'Wir konnten diese Seite nicht finden. Vielleicht ist der Link veraltet oder die Adresse hat sich geändert.', 'Zurück zu Aera', 'Suchst du etwas Bestimmtes?'),
    'es': ('Aquí acaba el sendero.', 'No encontramos esta página. Puede que el enlace sea antiguo o que haya cambiado la dirección.', 'Volver a Aera', '¿Qué buscas?'),
    'fr': ('Le sentier s’arrête ici.', 'Cette page est introuvable. Le lien est peut-être ancien ou l’adresse a changé.', 'Retour à Aera', 'Que cherchez-vous ?'),
    'it': ('Il sentiero finisce qui.', 'Non troviamo questa pagina. Il link potrebbe essere vecchio o l’indirizzo potrebbe essere cambiato.', 'Torna ad Aera', 'Cosa cerchi?'),
    'ja': ('この道はここまでです。', 'ページが見つかりません。リンクが古いか、アドレスが変わった可能性があります。', 'Aeraに戻る', 'お探しのページはこちらですか？'),
    'pt-BR': ('A trilha termina aqui.', 'Não encontramos esta página. O link pode estar desatualizado ou o endereço pode ter mudado.', 'Voltar ao Aera', 'O que você procura?'),
    'pt-PT': ('O trilho acaba aqui.', 'Não encontrámos esta página. A ligação pode estar desatualizada ou o endereço pode ter mudado.', 'Voltar à Aera', 'O que procuras?'),
    'zh-Hant': ('這條小徑到此為止。', '找不到這個頁面。連結可能已過期，或是網址已變更。', '返回 Aera', '你在找這些頁面嗎？'),
}

SELECT = r'''<script>
(() => {
  const versions = [...document.querySelectorAll('template[lang]')];
  const path = location.pathname.toLowerCase();
  const hinted = versions.find(v => {
    const key = v.lang.toLowerCase();
    return path.includes('/'+key+'/') || path.endsWith('-'+key+'.html');
  });
  const locale = code => {
    const tag = code.toLowerCase();
    if (tag.startsWith('pt')) return tag.startsWith('pt-br') ? 'pt-BR' : 'pt-PT';
    if (tag.startsWith('zh')) return 'zh-Hant';
    return tag.split('-')[0];
  };
  const supported = new Set(['en', ...versions.map(v => v.lang)]);
  const choice = hinted?.lang || navigator.languages.map(locale).find(lang => supported.has(lang));
  const version = versions.find(v => v.lang === choice);
  if (version) {
    document.documentElement.lang = choice;
    document.body.replaceChildren(version.content);
  } else {
    versions.forEach(v => v.remove());
  }
})();
</script>'''


def edition(lang):
    heading, intro, home, more = COPY[lang]
    _, learn, log, board, support = MENU[lang]
    extra = f'<div class="vista-actions"><a class="action" href="{HOME[lang]}">{home} {icon("arrow")}</a>{link(FILES["support"][lang],support,"bubbles")}</div>'
    rows = (('film',translate('Watch the film',lang,'home'),'mountains'),('learn',learn,'book'),('log',log,'sprout'),('board',board,'note'))
    links = ''.join(f'<a href="{FILES[slug][lang]}">{icon(symbol,24)}{escape(title)}{icon("arrow")}</a>' for slug,title,symbol in rows)
    content = f'<div class="page-sheet"><section class="column"><h2>{more}</h2><div class="ledger" style="margin-top:24px">{links}</div></section></div>'
    return render('lost',lang,'404 · Aera',intro,heading,intro,content,extra=extra,art='day',alternates={lang:FILES['lost']['en']})


if __name__ == '__main__':
    path, doc = edition('en')
    variants = []
    for lang in LANGUAGES:
        if lang == 'en':
            continue
        _, localized = edition(lang)
        body = localized.split('id="top">',1)[1].split('</body>',1)[0]
        variants.append(f'<template lang="{lang}">{body}</template>')
    path.write_text(doc.replace('</body>', '\n'.join(variants+[SELECT,'</body>'])))
