(() => {
  const box = document.querySelector('.find input');
  const heading = document.getElementById('list-title');
  const title = heading.textContent;
  const links = [...document.querySelectorAll('.entry')];
  const jumps = [...document.querySelectorAll('.jump-to a')];
  const groups = document.querySelectorAll('.books');
  const subjects = document.querySelectorAll('.subject');
  const picks = document.querySelectorAll('.pick');
  const guides = document.body.classList.contains('guides');
  const archive = document.getElementById('field-notes');
  const notes = [...document.querySelectorAll('#field-notes>div a')];
  const key = 'aera-reading-' + (guides ? 'guides' : 'learn');
  const normalize = s => s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/ß/g,'ss');
  const noteText = notes.map(a => {
    const time = a.parentElement.previousElementSibling;
    return normalize([a.textContent,time.dateTime,time.textContent,a.getAttribute('href').replace(/-/g,' ')].join(' '));
  });
  const findText = links.map(a => normalize([
    a.closest('.books').querySelector('h3').textContent,
    a.closest('.subject').querySelector('h4')?.textContent || '',
    a.firstElementChild.textContent,
    a.dataset.slug.replace(/-/g,' ')
  ].join(' ')));

  function filter() {
    const searching = !!box.value.trim();
    const words = normalize(box.value.trim()).split(/\s+/);
    let count = 0;
    links.forEach((a,i) => {
      a.hidden = !words.every(term => findText[i].includes(term));
      if (!a.hidden) count++;
    });
    subjects.forEach(s => { s.hidden = !s.querySelector('.entry:not([hidden])'); });
    groups.forEach((g,i) => {
      g.hidden = !g.querySelector('.subject:not([hidden])');
      jumps[i].hidden = g.hidden;
    });
    let matches = 0;
    if (archive) {
      notes.forEach((a,i) => {
        a.hidden = !words.every(term => noteText[i].includes(term));
        if (!a.hidden) matches++;
      });
      archive.hidden = !matches;
      archive.open = searching || location.hash==='#field-notes' || !!history.state?.notesOpen;
      archive.querySelector('small').textContent = matches;
    }
    document.getElementById('no-results').hidden = count + matches !== 0;
    heading.textContent = searching ? heading.dataset.results : title;
    document.getElementById('total').textContent = searching ? count + matches : count;
  }
  archive?.addEventListener('toggle', () => {
    if (box.value.trim()) return;
    const url = new URL(location.href);
    if (!archive.open && url.hash === '#field-notes') url.hash = '';
    history.replaceState({...history.state, notesOpen:archive.open},'',url);
  });
  box.addEventListener('input', filter);
  window.addEventListener('pageshow', event => { if (!event.persisted) filter(); });
  document.querySelector('.vista-actions .action').addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    box.focus({preventScroll: true});
    document.getElementById('browse').scrollIntoView({block:'start'});
  });

  let step = 0;
  try { step = Number(sessionStorage.getItem(key)) || 0; } catch {}
  function show(animate) {
    picks.forEach((a,i) => {
      const slugs = a.dataset.picks.split(' ');
      const slug = slugs[step % slugs.length];
      const entry = links.find(el => el.dataset.slug === slug);
      a.href = entry.href;
      a.querySelector('b').textContent = entry.querySelector(guides ? 'strong' : 'span>span').textContent;
      a.querySelector('small').textContent = entry.querySelector('small')?.textContent || '';
      if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        a.animate([{transform:'translateY(12px) rotate(-1deg)', opacity:.4},{transform:'none',opacity:1}],
          {duration:420,delay:i*60,fill:'backwards',easing:'cubic-bezier(.22,1,.36,1)'});
      }
    });
  }
  if (step) show(false);
  document.getElementById('shuffle').addEventListener('click', () => {
    step++;
    try { sessionStorage.setItem(key, step); } catch {}
    show(true);
  });

  if (guides && document.documentElement.lang === 'en' && ['#hu','#de'].includes(location.hash)) {
    location.replace(document.getElementById(location.hash.slice(1)).href);
  }
})();
