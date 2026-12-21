const root = document.documentElement;
const shellScript = document.currentScript?.src || '';
root.classList.add('enhanced');
const darkMode = matchMedia('(prefers-color-scheme: dark)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const menuKey = document.querySelector('.menu-key');
const mast = document.querySelector('.mast');

function applyTheme(mode) {
  const dark = mode === 'dark' || (!mode && darkMode.matches);
  root.dataset.theme = dark ? 'dark' : 'light';
  for (const source of document.querySelectorAll('source[data-night]')) {
    source.media = dark ? (source.dataset.night || 'all') : 'not all';
  }
  for (const option of document.querySelectorAll('button[data-look]')) {
    option.setAttribute('aria-pressed', option.dataset.look === root.dataset.theme);
  }
}

function chooseTheme(mode, button) {
  if (root.dataset.look === mode) return;
  root.dataset.look = mode;
  try { localStorage.setItem('aera-look', mode); } catch {}
  if (!document.startViewTransition || reduced.matches || root.dataset.theme === mode) return applyTheme(mode);
  const box = button.getBoundingClientRect();
  root.style.setProperty('--x', box.x + box.width / 2 + 'px');
  root.style.setProperty('--y', box.y + box.height / 2 + 'px');
  document.startViewTransition(async () => {
    applyTheme(root.dataset.look);
    const pictures = [...document.querySelectorAll('picture img')].filter(img => {
      const r = img.getBoundingClientRect();
      return r.bottom > 0 && r.top < innerHeight && !img.closest('[inert]');
    });
    await Promise.race([
      Promise.allSettled(pictures.map(img => img.decode())),
      new Promise(resolve => setTimeout(resolve, 220))
    ]);
  });
}

applyTheme(root.dataset.look);
darkMode.addEventListener('change', () => {
  if (!root.dataset.look) applyTheme();
});
document.querySelectorAll('button[data-look]').forEach(button => {
  button.addEventListener('click', () => chooseTheme(button.dataset.look, button));
});

function menu(open) {
  menuKey.setAttribute('aria-expanded', open);
  mast.classList.toggle('open', open);
  if (open) document.querySelector('#menu a').focus({preventScroll: true});
}
menuKey.addEventListener('click', () => menu(!mast.classList.contains('open')));
document.addEventListener('click', e => {
  if (!menuKey.contains(e.target) && !e.target.closest('.sky')) menu(false);
});
document.addEventListener('focusin', e => {
  if (!mast.contains(e.target)) menu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && mast.classList.contains('open')) {
    menu(false);
    menuKey.focus();
  }
});
matchMedia('(max-width: 1160px)').addEventListener('change', () => menu(false));

for (const answer of document.querySelectorAll('#faq details,.answers details')) {
  answer.addEventListener('toggle', () => {
    if (!answer.open && location.hash !== '#' + answer.id) return;
    const url = new URL(location.href);
    url.hash = answer.open ? answer.id : '';
    if (url.href !== location.href) history.replaceState(history.state,'',url);
  });
}

const translatedSections = document.querySelector('.chapters,.answers,.books,.release,main.reading');
for (const picker of document.querySelectorAll('.language')) {
  if (picker.closest('.foot')) {
    const list = picker.querySelector('div');
    const place = () => {
      if (!picker.open) return;
      const box = picker.getBoundingClientRect();
      const above = box.top - mast.getBoundingClientRect().bottom - 8;
      const below = innerHeight - box.bottom - 8;
      const down = above < list.scrollHeight && above < below;
      picker.classList.toggle('below', down);
      list.style.maxHeight = (down ? below : above) + 'px';
    };
    picker.addEventListener('toggle', place);
    window.addEventListener('resize', place);
  }
  picker.addEventListener('toggle', () => {
    if (!picker.open || !translatedSections) return;
    const target = document.getElementById(location.hash.slice(1));
    const keep = target?.matches('main > section,.chapters,#faq details,.milestones article,.topic,.topic details,.books,#browse,#field-notes,.release,.chapter,.sources');
    for (const link of picker.querySelectorAll('a')) link.hash = keep ? location.hash : '';
  });
  const close = e => {
    if (!picker.contains(e.target)) picker.open = false;
  };
  picker.addEventListener('keydown', e => {
    if (e.key === 'Escape' && picker.open) {
      picker.open = false;
      picker.querySelector('summary').focus();
    }
  });
  document.addEventListener('click', close);
  document.addEventListener('focusin', close);
}

const syncBar = () => mast.classList.toggle('scrolled', scrollY > 24);
syncBar();
addEventListener('scroll', syncBar, {passive: true});

const install = document.querySelector('#install');
const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (!iOS && install?.showModal) {
  for (const link of document.querySelectorAll('a[href^="/get/"]')) {
    const place = link.getAttribute('href').split('/')[2];
    link.setAttribute('aria-haspopup','dialog');
    link.setAttribute('aria-controls','install');
    link.addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      document.querySelectorAll('video').forEach(film => film.pause());
      install.querySelector('a').href = install.dataset[place] || install.dataset.hero.replace('ct=site-hero-', 'ct=site-' + place + '-');
      install.showModal();
    });
  }
  install.addEventListener('click', e => {
    if (e.target !== install) return;
    const rect = install.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) install.close();
  });
}

const qrLines = {
  en: 'Scan to get Aera',
  hu: 'Olvasd be az Aera letöltéséhez',
  de: 'Scannen und Aera laden',
  es: 'Escanea para descargar Aera',
  fr: 'Scanne pour télécharger Aera',
  it: 'Inquadra per scaricare Aera',
  ja: '読み取ってAeraを入手',
  'pt-BR': 'Escaneie para baixar o Aera',
  'pt-PT': 'Lê o código para obter a Aera',
  'zh-Hant': '掃描取得 Aera',
};
const qrLine = qrLines[root.lang] || qrLines.en;
const qrLabel = document.querySelector('[data-qr-label]');
if (qrLabel) qrLabel.textContent = qrLine;
const android = /Android/i.test(navigator.userAgent);
const desktopQR = matchMedia('(min-width: 1880px) and (pointer: fine)');
let qrDismissed = false;
try { qrDismissed = localStorage.getItem('aera-qr-dismissed') === '1'; } catch {}
const qrSource = install?.querySelector('.qr');
const firstScreen = document.querySelector('.hero, .vista, .plan-stage');
if (!iOS && !android && !qrDismissed && qrSource && firstScreen) {
  if (shellScript && !document.querySelector('link[href*="qr-card.css"]')) {
    const sheet = document.createElement('link');
    sheet.rel = 'stylesheet';
    sheet.href = new URL('qr-card.css?v=1', shellScript).href;
    document.head.append(sheet);
  }
  const card = document.createElement('aside');
  card.className = 'qr-card';
  card.setAttribute('aria-hidden', 'true');
  card.inert = true;
  const closeLabel = install.querySelector('form button')?.getAttribute('aria-label') || 'Close';
  card.setAttribute('aria-label', qrLine);
  const code = document.createElement('img');
  code.className = 'qr-card-code';
  code.src = qrSource.getAttribute('src');
  code.alt = qrSource.getAttribute('alt') || qrLine;
  code.width = 88;
  code.height = 88;
  code.loading = 'lazy';
  const copy = document.createElement('p');
  copy.className = 'qr-card-copy';
  copy.textContent = qrLine;
  const dismiss = document.createElement('button');
  dismiss.type = 'button';
  dismiss.className = 'qr-card-close';
  dismiss.setAttribute('aria-label', closeLabel);
  dismiss.innerHTML = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M5 5l14 14m0-14L5 19"/></svg>';
  card.append(code, copy, dismiss);
  document.body.append(card);

  const fullWidth = [...document.querySelectorAll('.relief, .voice-list, footer')];
  const syncQR = () => {
    if (qrDismissed) return;
    const show = desktopQR.matches && firstScreen.getBoundingClientRect().bottom <= 0 &&
      !document.querySelector('dialog[open]') && fullWidth.every(section => {
        const {top, bottom} = section.getBoundingClientRect();
        return top > innerHeight + 32 || bottom <= 0;
      });
    card.classList.toggle('visible', show);
    card.setAttribute('aria-hidden', String(!show));
    card.inert = !show;
  };
  dismiss.addEventListener('click', () => {
    qrDismissed = true;
    try { localStorage.setItem('aera-qr-dismissed', '1'); } catch {}
    removeEventListener('scroll', syncQR);
    removeEventListener('resize', syncQR);
    desktopQR.removeEventListener('change', syncQR);
    card.remove();
  });
  syncQR();
  addEventListener('scroll', syncQR, {passive: true});
  addEventListener('resize', syncQR, {passive: true});
  desktopQR.addEventListener('change', syncQR);
  if (install) {
    install.addEventListener('close', syncQR);
    new MutationObserver(syncQR).observe(install, {attributes: true, attributeFilter: ['open']});
  }
}

if (location.protocol === 'file:') {
  const localPages = /^\/(?:[?#]|$|[\w-]+\.html|(?:learn|press|guides|film|tools|notes|plan)\/)/;
  const base = new URL('../../', document.currentScript.src);
  for (const anchor of document.querySelectorAll('a[href^="/"]')) {
    const path = anchor.getAttribute('href');
    if (!localPages.test(path)) {
      anchor.href = 'https://aerahealth.app' + path;
      continue;
    }
    const page = new URL(path.slice(1), base);
    if (page.pathname.endsWith('/')) page.pathname += 'index.html';
    anchor.href = page.href;
  }
}
