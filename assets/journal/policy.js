(() => {
  const panel = document.getElementById('sections');
  const wide = matchMedia('(min-width: 901px)');
  const links = [...panel.querySelectorAll('a')];
  const headings = links.map(a => document.getElementById(a.hash.slice(1)));
  function layout() { panel.open = wide.matches; }
  layout();
  wide.addEventListener('change', layout);
  panel.addEventListener('click', event => {
    if (!wide.matches && event.target.closest('a')) panel.open = false;
  });
  let current;
  function follow() {
    if (!wide.matches) return;
    const active = links[headings.findLastIndex(h => h.getBoundingClientRect().top <= 148)];
    if (active === current) return;
    current?.removeAttribute('aria-current');
    active?.setAttribute('aria-current','location');
    current = active;
  }
  addEventListener('scroll',follow,{passive:true});
  follow();
})();
