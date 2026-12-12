(() => {
  const film = document.querySelector('#outing');
  const places = [...document.querySelectorAll('[data-route]')];
  const toggle = document.getElementById('run-toggle');
  const phone = document.querySelector('.tap-run');
  const bar = document.getElementById('seek-run');
  const locationName = document.getElementById('location');
  const problem = document.getElementById('route-error');
  const wide = document.querySelector('.film-row video');
  let seek = null;
  let active = places.find(button => button.getAttribute('aria-pressed') === 'true');
  const playLabel = toggle.getAttribute('aria-label');
  const phoneLabel = phone.getAttribute('aria-label');

  function editions() {
    for (const link of document.querySelectorAll('.language a')) link.hash = active.dataset.route;
  }

  function time(t) {
    bar.value = t;
    bar.style.setProperty('--progress', t / bar.max * 100 + '%');
    bar.setAttribute('aria-valuetext', bar.dataset.time.replace('{time}', Math.round(t)));
    document.getElementById('seconds').textContent = '0:0' + Math.floor(t);
  }
  function status() {
    const playing = !film.paused;
    toggle.setAttribute('aria-label', playing ? toggle.dataset.pause : playLabel);
    phone.setAttribute('aria-label', playing ? phone.dataset.pause : phoneLabel);
    toggle.classList.toggle('playing', playing);
  }
  async function play() {
    wide.pause();
    try { await film.play(); }
    catch (error) {
      if (error.name !== 'AbortError') problem.hidden = false;
    }
  }
  function switchRun(button) {
    const next = button.dataset.media;
    seek = null;
    film.pause();
    problem.hidden = true;
    active = button;
    editions();
    places.forEach(b => b.setAttribute('aria-pressed', b===button));
    locationName.textContent = button.dataset.place;
    film.setAttribute('aria-label', button.dataset.caption);
    film.poster = 'img/k/' + next + '-480.webp';
    film.src = 'media/k/' + next + '.mp4';
    time(0);
    status();
  }
  places.forEach(button => button.addEventListener('click', () => {
    if (active !== button) switchRun(button);
    history.replaceState(null, '', '#' + button.dataset.route);
    play();
  }));
  function jump() {
    const route = places.find(el => '#' + el.dataset.route === location.hash);
    if (route && route !== active) switchRun(route);
  }
  editions();
  time(0);
  jump();
  addEventListener('hashchange',jump);
  for (const control of [phone,toggle]) control.addEventListener('click', () => {
    if (film.paused) play();
    else film.pause();
  });
  bar.addEventListener('input', () => {
    film.pause();
    const target = bar.valueAsNumber;
    time(target);
    if (film.readyState) film.currentTime = target;
    else {
      if (seek === null) film.load();
      seek = target;
    }
  });
  film.addEventListener('loadedmetadata', () => {
    if (seek === null) return;
    film.currentTime = seek;
    seek = null;
  });
  film.addEventListener('timeupdate', () => {
    if (seek === null && !film.seeking) time(film.currentTime);
  });
  film.addEventListener('play',status);
  film.addEventListener('pause',status);
  film.addEventListener('error', () => { problem.hidden = false; });
  wide.addEventListener('play', () => film.pause());
  const pause = () => { film.pause(); wide.pause(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  const visibility = new IntersectionObserver(entries => {
    for (const row of entries) if (row.intersectionRatio < .15) row.target.pause();
  }, {threshold: .15});
  visibility.observe(film);
  visibility.observe(wide);
})();
