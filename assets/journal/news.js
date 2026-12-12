(() => {
  const versions = [...document.querySelectorAll('.release')];
  const archive = document.querySelector('.archive');
  const links = [...archive.querySelectorAll('a')];
  const input = document.querySelector('#releases input');
  const empty = document.getElementById('empty');
  const count = document.getElementById('found');
  const plain = text => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/['’]/g,'');
  const words = versions.map(row => plain(row.innerText + ' ' + row.id.replaceAll('-', '.')));
  function find() {
    const terms = plain(input.value).trim().split(/\s+/);
    let shown = 0;
    for (const [i,row] of versions.entries()) {
      row.hidden = !terms.every(term => words[i].includes(term));
      links[i].hidden = row.hidden;
      if (!row.hidden) shown++;
    }
    archive.hidden = shown === 0;
    empty.hidden = shown > 0;
    count.textContent = input.value ? count.dataset.label + ' ' + shown : '';
  }
  function locate() {
    for (const a of links) {
      if (a.hash === location.hash) a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    }
    const target = document.getElementById(location.hash.slice(1));
    if (target?.classList.contains('release') && target.hidden) {
      input.value = '';
      find();
      target.scrollIntoView();
    }
  }
  input.addEventListener('input',find);
  empty.querySelector('button').addEventListener('click', () => {
    input.value = '';
    find();
    input.focus();
  });
  document.addEventListener('click', e => {
    if (!archive.contains(e.target) || e.target.closest('a')) archive.open = false;
  });
  document.addEventListener('focusin', e => {
    if (!archive.contains(e.target)) archive.open = false;
  });
  archive.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      archive.open = false;
      archive.querySelector('summary').focus();
    }
  });
  addEventListener('hashchange',locate);

  const chart = document.querySelector('.week-plot');
  const nights = [...chart.querySelectorAll('input')];
  const read = radio => {
    document.getElementById('night-score').textContent = radio.value;
    document.getElementById('night-word').textContent = radio.dataset.label;
    document.getElementById('night-date').textContent = radio.dataset.date;
    document.getElementById('slept').textContent = radio.dataset.slept;
    document.getElementById('need').textContent = radio.dataset.need;
  };
  chart.inert = false;
  chart.addEventListener('change', e => read(e.target));
  chart.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !e.isPrimary) return;
    chart.setPointerCapture(e.pointerId);
  });
  function scrub(e) {
    if (!chart.hasPointerCapture(e.pointerId)) return;
    const {left,width} = chart.getBoundingClientRect();
    const night = nights[Math.floor((e.clientX-left)/width*nights.length)];
    if (night && !night.checked) {
      night.checked = true;
      night.focus({preventScroll:true});
      read(night);
    }
  }
  chart.addEventListener('pointermove',scrub);
  chart.addEventListener('pointerup',scrub);
  addEventListener('pageshow',() => {
    read(chart.querySelector(':checked'));
    find();
    locate();
  });

  for (const room of document.querySelectorAll('.room-views .window')) {
    room.disabled = false;
    room.addEventListener('click',() => {
      room.setAttribute('aria-pressed',room.getAttribute('aria-pressed') !== 'true');
    });
  }

  const run = document.querySelector('.fly video');
  const play = document.querySelector('.play-run');
  const sync = () => {
    play.classList.toggle('playing',!run.paused);
    play.querySelector('span').textContent = run.paused ? play.dataset.play : play.dataset.pause;
  };
  const toggle = () => {
    if (run.paused) run.play().catch(() => {
      play.hidden = true;
      run.controls = true;
    });
    else run.pause();
  };
  run.controls = false;
  play.addEventListener('click',toggle);
  run.addEventListener('click',() => { if (!run.controls) toggle(); });
  run.addEventListener('play',sync);
  run.addEventListener('pause',sync);
  document.addEventListener('visibilitychange',() => { if (document.hidden) run.pause(); });
  new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) run.pause(); }).observe(run);
})();
