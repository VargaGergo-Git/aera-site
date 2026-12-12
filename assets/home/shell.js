const root = document.documentElement;
root.classList.add('enhanced');
const darkMode = matchMedia('(prefers-color-scheme: dark)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const menuKey = document.querySelector('.menu-key');
const mast = document.querySelector('.mast');

function applyTheme(mode) {
  const dark = mode === 'dark' || (!mode && darkMode.matches);
  root.dataset.theme = dark ? 'dark' : mode === 'dawn' ? 'dawn' : 'light';
  for (const source of document.querySelectorAll('source[data-morning]')) {
    source.media = mode === 'dawn' ? 'all' : 'not all';
  }
  for (const source of document.querySelectorAll('source[data-night]')) {
    source.media = dark ? (source.dataset.night || 'all') : 'not all';
  }
  for (const option of document.querySelectorAll('button[data-look]')) {
    const current = option.closest('.sky') ? root.dataset.theme : (mode || 'auto');
    option.setAttribute('aria-pressed', option.dataset.look === current);
  }
}

function chooseTheme(mode, button) {
  root.dataset.look = mode;
  try {
    if (mode === 'auto') localStorage.removeItem('aera-look');
    else localStorage.setItem('aera-look', mode);
  } catch {}
  const change = () => applyTheme(mode === 'auto' ? null : mode);
  if (!document.startViewTransition || reduced.matches) return change();
  const box = button.getBoundingClientRect();
  root.style.setProperty('--x', box.x + box.width / 2 + 'px');
  root.style.setProperty('--y', box.y + box.height / 2 + 'px');
  document.startViewTransition(async () => {
    change();
    await Promise.allSettled([...document.querySelectorAll('picture img')].filter(img => {
      const r = img.getBoundingClientRect();
      return r.bottom > 0 && r.top < innerHeight;
    }).map(img => img.decode()));
  });
}

applyTheme(root.dataset.look);
darkMode.addEventListener('change', () => {
  if (!root.dataset.look || root.dataset.look === 'auto') applyTheme(null);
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

for (const picker of document.querySelectorAll('.language')) {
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
