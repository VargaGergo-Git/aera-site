const assetVersion = new URL(document.currentScript.src).search;

function recall(key) {
  try { return localStorage.getItem('aera-demo-' + key); } catch { return null; }
}
function remember(key, value) {
  try { localStorage.setItem('aera-demo-' + key, value); } catch {}
}
function openQuestion() {
  const question = document.getElementById(location.hash.slice(1));
  if (question?.matches('#faq details')) question.open = true;
}
openQuestion();
addEventListener('hashchange', openQuestion);
for (const link of document.querySelectorAll('a[href="#free"]')) {
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    for (const dialog of [...document.querySelectorAll('dialog[open]')].reverse()) dialog.close();
    document.querySelector('#free').open = true;
  });
}

const cinema = document.querySelector('#cinema');
const film = cinema.querySelector('video');
const fallback = cinema.querySelector('.fallback');
film.addEventListener('error', () => {
  if (!cinema.open || !film.hasAttribute('src')) return;
  film.hidden = true;
  fallback.hidden = false;
});
for (const link of document.querySelectorAll('[data-film]')) {
  link.addEventListener('click', e => {
    if (!cinema.showModal || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    cinema.setAttribute('aria-label', link.textContent.trim());
    film.hidden = false;
    fallback.hidden = true;
    film.src = link.href;
    cinema.showModal();
    film.play().catch(() => {});
  });
}
cinema.querySelector('.film-head button').addEventListener('click', () => cinema.close());
cinema.addEventListener('click', e => {
  if (e.target === cinema) cinema.close();
});
cinema.addEventListener('close', () => {
  film.pause();
  film.removeAttribute('src');
  film.load();
});

if ('IntersectionObserver' in window) {
  function revealOnce(selector, name, options) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting || entry.intersectionRatio < (options.threshold || 0)) continue;
        entry.target.classList.add(name);
        observer.unobserve(entry.target);
      }
    }, options);
    document.querySelectorAll(selector).forEach(item => observer.observe(item));
  }
  revealOnce('.overnight,.forest,.age-story,.next-day', 'near', {rootMargin:'360px'});
  revealOnce('[data-motion]', 'played', {threshold:.33});
}

const relief = document.querySelector('.relief');
const credits = document.querySelector('#credits');
document.querySelectorAll('[aria-controls="credits"]').forEach(button => button.addEventListener('click', () => {
  if (cinema.open) film.pause();
  credits.showModal();
}));
const loadFlight = new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) return;
  loadFlight.disconnect();
  for (const name of ['seceda','flyover']) {
    const script = document.createElement('script');
    script.src = 'assets/home/' + name + '.js' + assetVersion;
    script.async = false;
    document.head.appendChild(script);
  }
}, {rootMargin:'0px 0px 500px'});
loadFlight.observe(relief);

const petals = [...document.querySelectorAll('[data-part]')];
function selectPart(petal) {
  petals.forEach(item => item.setAttribute('aria-pressed', item === petal));
  for (const read of document.querySelectorAll('[data-part-read]')) {
    read.hidden = read.dataset.partRead !== petal.dataset.part;
  }
}
for (const petal of petals) {
  const heading = document.querySelector('[data-part-read="' + petal.dataset.part + '"] h3');
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('viewBox','-14 -14 28 28');
  icon.setAttribute('aria-hidden','true');
  icon.classList.add([...petal.classList].find(name => name.startsWith('tone')));
  for (const shape of petal.querySelector('.symbol').children) icon.append(shape.cloneNode(true));
  heading.prepend(icon);
  petal.addEventListener('click', () => {
    if (petal.getAttribute('aria-pressed') === 'true') return;
    selectPart(petal);
    remember('petal',petal.dataset.part);
  });
  petal.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      petal.dispatchEvent(new Event('click'));
    }
  });
}
const savedPart = petals.find(petal => petal.dataset.part === recall('petal'));
if (savedPart) selectPart(savedPart);

const viewer = document.querySelector('#viewer');
const portrait = viewer.querySelector('.portrait');
const frame = portrait.querySelector('.case');
const captions = viewer.querySelector('.view-copy');
const chooser = viewer.querySelector('select');
const deck = document.querySelector('.first-look');
const keys = [...document.querySelectorAll('button[data-screen]')];
const player = document.querySelector('#seawall-run');
const flowerLink = document.querySelector('.petal-link');
const screens = keys.map(button => ({
  id:button.dataset.screen, title:button.textContent.trim(),
  source:document.querySelector('.' + button.dataset.screen + '-view')
}));
screens.splice(1,0,
  {id:'vitals', title:deck.dataset.first, source:deck.querySelector('.vitals-view')},
  {id:'seawall', title:deck.querySelector('[data-peek=seawall]').getAttribute('aria-label'), source:player.parentElement}
);
screens.unshift({id:'age', title:deck.dataset.second, source:deck.querySelector('.age-view')});
for (const entry of screens) {
  chooser.add(new Option(entry.title, entry.id));
  const caption = document.createElement('div');
  const heading = document.createElement('h2');
  const description = document.createElement('p');
  heading.textContent = entry.title;
  description.textContent = entry.source.dataset.caption;
  caption.inert = true;
  caption.classList.toggle('replay-caption',entry.id === 'seawall');
  caption.append(heading,description);
  captions.append(caption);
}
const flower = document.querySelector('.bloom').cloneNode(true);
flower.setAttribute('aria-hidden','true');
flower.querySelectorAll('defs,.petal text,.core text:not(.years)').forEach(element => element.remove());
for (const part of flower.querySelectorAll('.petal')) {
  for (const attr of ['data-part','role','aria-label','tabindex','aria-pressed']) part.removeAttribute(attr);
}
flowerLink.prepend(flower);
let index = 0;
let miniRun;
let screenRequest = 0;
function releaseRun() {
  if (!miniRun) return;
  miniRun.video.pause();
  miniRun.track.remove();
  miniRun.ribbon.remove();
}
async function showScreen(page) {
  const turn = ++screenRequest;
  if (miniRun?.track.contains(document.activeElement) || portrait.contains(document.activeElement)) {
    viewer.querySelector(page > index ? '.next' : '.previous').focus({preventScroll:true});
  }
  releaseRun();
  index = (page + screens.length) % screens.length;
  const entry = screens[index];
  chooser.selectedIndex = index;
  viewer.querySelector('.screen-choice span').textContent = (index+1) + ' / ' + screens.length;
  for (const caption of captions.children) caption.inert = caption !== captions.children[index];

  const video = entry.id === 'seawall';
  let screen;
  if (video) {
    miniRun ??= prepareGlimpse();
    screen = miniRun.video;
    frame.after(miniRun.ribbon);
    captions.children[index].append(miniRun.track);
  } else {
    const original = entry.source.querySelector('.screen');
    screen = new Image();
    screen.className = 'screen';
    screen.alt = original.alt;
    screen.src = root.dataset.theme === 'dark' ? entry.source.querySelector('source').srcset : original.src;
    if (portrait.querySelector('.screen')) {
      await screen.decode().catch(() => {});
      if (turn !== screenRequest) return;
    }
  }
  portrait.querySelector('.screen[inert]')?.remove();
  const previous = portrait.querySelector('.screen');
  previous?.getAnimations().forEach(animation => animation.cancel());
  screen.inert = false;
  if (screen !== previous) {
    frame.before(screen);
    if (previous && !reduced.matches) {
      previous.inert = true;
      const fade = screen.animate({opacity:[0,1]}, {duration:240,easing:'ease-out'});
      fade.onfinish = () => { if (previous.inert) previous.remove(); };
    } else previous?.remove();
  }
  if (video && !manualRun() && !document.hidden) miniRun.play();
}
function openScreen(i) {
  showScreen(i);
  viewer.showModal();
}
viewer.addEventListener('close', () => {
  ++screenRequest;
  releaseRun();
  portrait.querySelectorAll('.screen').forEach(screen => screen.remove());
});
chooser.addEventListener('change', () => showScreen(chooser.selectedIndex));
keys.forEach(key => key.addEventListener('click', () => openScreen(screens.findIndex(item => item.id === key.dataset.screen))));
viewer.querySelector('.dismiss').addEventListener('click', () => viewer.close());
viewer.querySelector('.next').addEventListener('click', () => showScreen(index+1));
viewer.querySelector('.previous').addEventListener('click', () => showScreen(index-1));
viewer.addEventListener('keydown', e => {
  if (e.target.matches('input,select') || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'ArrowRight') showScreen(index+1);
  if (e.key === 'ArrowLeft') showScreen(index-1);
});
viewer.addEventListener('click', e => {
  if (e.target === viewer) viewer.close();
});
deck.querySelector('.tour').addEventListener('click', () => openScreen(0));
for (const link of deck.querySelectorAll('[data-peek]')) {
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || !viewer.showModal) return;
    event.preventDefault();
    openScreen(screens.findIndex(screen => screen.id === link.dataset.peek));
  });
}

function swipe(element,change) {
  let touch;
  element.addEventListener('touchstart', e => { touch = e.touches.length === 1 && !e.target.closest('input') ? e.touches[0] : null; }, {passive:true});
  element.addEventListener('touchend', e => {
    if (!touch || e.touches.length) return;
    const dx = e.changedTouches[0].clientX - touch.clientX;
    const dy = e.changedTouches[0].clientY - touch.clientY;
    if (Math.abs(dx) > Math.max(50, Math.abs(dy)*1.5)) change(dx<0 ? 1 : -1);
    touch = null;
  }, {passive:true});
}
swipe(portrait,delta => showScreen(index+delta));

const minute = document.querySelector('.browse');
minute.hash = 'play';

const mainControls = document.querySelector('.seawall .run-control');
const runSamples = JSON.parse(mainControls.dataset.samples);
const manualRun = () => reduced.matches || navigator.connection?.saveData;
function openingRun() {
  const phone = deck.querySelector('[data-peek=seawall]');
  const still = phone.querySelector('img.screen');
  const clip = document.createElement('video');
  clip.className = 'screen';
  clip.setAttribute('aria-hidden','true');
  clip.muted = true;
  clip.playsInline = true;
  clip.disablePictureInPicture = true;
  let visible = false;
  function update() {
    if (!visible || manualRun() || document.hidden || document.querySelector('dialog[open]')) {
      clip.pause();
      return;
    }
    if (clip.ended || !clip.paused) return;
    if (!clip.src) {
      still.after(clip);
      clip.src = still.dataset.preview + assetVersion;
    }
    clip.play().catch(() => {});
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .7;
    update();
  }, {threshold:.7});
  clip.addEventListener('playing', () => clip.classList.add('running'), {once:true});
  clip.addEventListener('ended', () => observer.disconnect(), {once:true});
  reduced.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
  document.addEventListener('toggle', e => {
    if (e.target.matches('dialog')) update();
  }, true);
  window.addEventListener('load', async () => {
    await Promise.allSettled(phone.getAnimations().map(a => a.finished));
    observer.observe(phone);
  }, {once:true});
}
openingRun();

function prepareGlimpse() {
  const video = player.cloneNode(true);
  video.id = 'preview-run';
  video.removeAttribute('loading');
  video.style.background = 'url("' + video.poster + '") center / cover';
  video.muted = true;
  const controls = mainControls.cloneNode(true);
  controls.querySelector('button').removeAttribute('id');
  controls.querySelectorAll('[aria-controls]').forEach(item => item.setAttribute('aria-controls',video.id));
  return prepareRun(video,controls);
}

function prepareRun(video,controls) {
  const button = controls.querySelector('button');
  const slider = controls.querySelector('input');
  const ribbon = slider.parentElement;
  const [pace, heart] = controls.querySelectorAll('b');
  const rate = controls.querySelector('.run-rate');
  const samples = runSamples;
  const last = Number(slider.max);
  let seen = false;
  let callback;

  function show(frame) {
    slider.value = frame;
    button.classList.toggle('finished',frame === last && video.paused);
    const i = samples.findLastIndex(row => row[0] <= frame);
    const [, seconds, bpm] = samples[i];
    ribbon.style.setProperty('--position', (100 * frame / last).toFixed(2) + '%');
    const speed = '5:' + seconds;
    if (pace.textContent !== speed) pace.textContent = speed;
    if (heart.textContent !== String(bpm)) heart.textContent = bpm;
    const values = pace.parentNode.textContent + ', ' + heart.parentNode.textContent;
    slider.setAttribute('aria-valuetext', Math.round(frame * 100 / last) + '%, ' + values);
  }

  function playback() {
    button.setAttribute('aria-label', video.paused ? button.dataset.play : button.dataset.pause);
    button.classList.toggle('playing', !video.paused);
  }

  function tick(_, metadata) {
    if (video.paused || video.ended) return;
    show(Math.min(last, Math.round(metadata.mediaTime * 30)));
    callback = video.requestVideoFrameCallback(tick);
  }

  function pause() {
    video.pause();
  }

  function play() {
    if (button.disabled) return;
    if (!seen || slider.valueAsNumber === last) {
      show(0);
      if (video.readyState) seek();
    }
    seen = true;
    video.play().catch(playback);
  }

  function seek() {
    video.currentTime = (slider.valueAsNumber + .25) / 30;
  }

  video.addEventListener('loadedmetadata', seek, {once:true});
  video.addEventListener('play', playback);
  video.addEventListener('pause', () => {
    if (callback != null) video.cancelVideoFrameCallback(callback);
    playback();
  });
  video.addEventListener('ended', () => show(last));
  if (video.requestVideoFrameCallback) {
    video.addEventListener('playing', () => {
      if (callback != null) video.cancelVideoFrameCallback(callback);
      callback = video.requestVideoFrameCallback(tick);
    });
  } else {
    video.addEventListener('timeupdate', () => {
      if (!video.paused) show(Math.min(last, Math.floor(video.currentTime * 30)));
    });
  }
  video.addEventListener('error', () => {
    if (video !== player) {
      button.parentElement.hidden = true;
      ribbon.hidden = true;
    } else controls.hidden = true;
    button.disabled = true;
    video.removeAttribute('src');
    video.load();
  }, {once:true});
  button.addEventListener('click', () => video.paused ? play() : pause());
  rate.title ||= rate.getAttribute('aria-label');
  function showRate() {
    rate.textContent = video.playbackRate === .5 ? '½×' : video.playbackRate + '×';
    rate.setAttribute('aria-label', rate.title + ' ' + rate.textContent);
  }
  playback();
  showRate();
  video.addEventListener('ratechange', showRate);
  rate.addEventListener('click', () => {
    video.playbackRate = video.playbackRate === 1 ? 2 : video.playbackRate === 2 ? .5 : 1;
  });
  slider.addEventListener('pointerdown', () => { seen = true; pause(); });
  function scrub() {
    seen = true;
    pause();
    show(slider.valueAsNumber);
    if (video.readyState) seek();
    else video.preload = 'auto';
  }
  slider.addEventListener('input', scrub);
  reduced.addEventListener('change', () => { if (reduced.matches) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  document.addEventListener('click', event => {
    if (viewer.contains(video)) return;
    if (document.querySelector('dialog[open]') || event.target.closest('[data-film], [data-screen], .browse, .flight button, [aria-controls=install]')) pause();
  });
  show(Number(slider.defaultValue));
  if (video !== player) {
    video.addEventListener('click', () => button.click());
    return {video,play,ribbon,track:button.parentElement};
  }
  let drag;
  video.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = {x:event.clientX, y:event.clientY, width:video.getBoundingClientRect().width, frame:slider.valueAsNumber};
    video.setPointerCapture(event.pointerId);
  });
  video.addEventListener('pointermove', event => {
    if (!drag || !video.hasPointerCapture(event.pointerId)) return;
    const dx = event.clientX - drag.x;
    if (!drag.moved && (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(event.clientY - drag.y))) return;
    drag.moved = true;
    slider.value = drag.frame + dx * last / drag.width;
    scrub();
  });
  video.addEventListener('click', () => {
    if (!drag?.moved) button.click();
    drag = null;
  });
  controls.hidden = false;
  let inView = false;
  let ready = false;
  function previewRun() {
    if (!ready || !inView || seen || manualRun() || document.hidden || document.querySelector('dialog[open]')) return;
    play();
  }

  new IntersectionObserver(async ([entry], observer) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    if (manualRun() || seen) return;
    try {
      const response = await fetch(video.src);
      if (!response.ok) return;
      const clip = await response.blob();
      if (seen || manualRun()) return;
      const speed = video.playbackRate;
      video.src = URL.createObjectURL(clip);
      video.playbackRate = speed;
      ready = true;
      previewRun();
    } catch {
      // The play button can still stream the original URL.
    }
  }, {rootMargin:'100% 0px'}).observe(video);
  new IntersectionObserver(([entry]) => {
    inView = entry.intersectionRatio >= .72;
    if (!entry.isIntersecting) pause();
    else previewRun();
  }, {threshold:[0,.72]}).observe(video);
}
prepareRun(player,mainControls);

let syncUsualDay = () => {};
function exploreWeeks() {
  const panel = document.querySelector('#reading');
  const input = panel.querySelector('#week');
  const label = panel.querySelector('.week-date');
  const result = panel.querySelector('output');
  const last = panel.querySelector('.dates > span');
  const trace = panel.querySelector('.trace');
  const dates = new Intl.DateTimeFormat(document.documentElement.lang, {month:'short', day:'numeric'});
  const curve = panel.querySelector('#weekly-line');
  const basePath = curve.getAttribute('d').split('H400')[0] + 'H400';
  const dayData = {
    sat: { tail: 'C436 68 450 54 480 36', top: 36 / 156 * 100, ms: 69 },
    mon: { tail: 'C436 68 450 112 480 146', top: 146 / 156 * 100, ms: 52 }
  };
  let activeDay = document.querySelector('main')?.dataset.day === 'sat' ? 'sat' : 'mon';
  // Sample the original curve at the 12 earlier vertical strokes, not at equal arc lengths.
  const readings = Array.from({length:12}, (_, i) => {
    let low = 0, high = curve.getTotalLength();
    for (let step=0; step<14; step++) {
      const middle = (low+high)/2;
      if (curve.getPointAtLength(middle).x < i*40) low = middle;
      else high = middle;
    }
    const y = curve.getPointAtLength(high).y;
    return {top: y/156*100, ms: Math.round(71-(y-20)/8)};
  });
  readings.push({top: dayData[activeDay].top, ms: dayData[activeDay].ms});
  function reflect() {
    const i = input.valueAsNumber;
    const {top,ms} = readings[i];
    const current = i === readings.length-1;
    const dayName = last.querySelector('[data-run="' + activeDay + '"]')?.textContent || last.textContent;
    const day = current ? dayName : dates.format(new Date(2026,7,26+7*i));
    trace.style.setProperty('--x', i*100/12 + '%');
    trace.style.setProperty('--y', top + '%');
    panel.classList.toggle('below-usual', ms < 58);
    trace.classList.toggle('below-usual', ms < 58);
    result.value = ms;
    label.textContent = current ? '' : day;
    input.setAttribute('aria-valuetext', day + ', ' + ms + ' ms');
    last.classList.toggle('earlier', !current);
  }
  syncUsualDay = day => {
    activeDay = day === 'sat' ? 'sat' : 'mon';
    const next = dayData[activeDay];
    curve.setAttribute('d', basePath + next.tail);
    readings[12] = {top: next.top, ms: next.ms};
    input.value = input.max;
    reflect();
  };
  input.hidden = false;
  syncUsualDay(activeDay);
  input.addEventListener('input', reflect);
  input.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      input.value = input.max;
      reflect();
    }
  });
}
exploreWeeks();

for (const opener of document.querySelectorAll('.detail-open')) {
  const panel = document.getElementById(opener.getAttribute('aria-controls'));
  const dialog = document.createElement('dialog');
  if (!dialog.showModal) continue;
  dialog.className = 'story-detail';
  dialog.setAttribute('aria-label', panel.querySelector('h3').textContent);
  dialog.id = panel.id;
  panel.removeAttribute('id');
  panel.before(dialog);
  dialog.append(credits.querySelector('form').cloneNode(true), panel);
  opener.hidden = false;
  opener.addEventListener('click', () => {
    dialog.showModal();
    dialog.scrollTop = 0;
  });
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
}

const readings = document.querySelectorAll('.readings button');
for (const reading of readings) {
  reading.addEventListener('click', () => {
    for (const item of readings) item.setAttribute('aria-pressed', item === reading);
  });
}

const bests = document.querySelector('.top-three');
const rerun = bests.querySelector('button');
const preview = document.querySelector('.record');
const lanes = [...bests.querySelectorAll('li')];
const times = lanes.map(row => {
  const [minutes,seconds] = row.querySelector('time').textContent.split(':').map(Number);
  return minutes*60+seconds;
});
// Use the last stretch shown by BestsRace. Each lane stops when the fastest run finishes.
const raceStart = 1 - 1.35*(1-times[0]/times.at(-1));
function race(play) {
  lanes.forEach((row,i) => {
    const finish = times[0]/times[i];
    const position = (finish-raceStart)/(1-raceStart);
    const bar = row.querySelector('span');
    bar.style.width = position*100 + '%';
    for (const animation of bar.getAnimations()) animation.cancel();
    if (play && !reduced.matches) {
      const duration = 1520*position/finish;
      bar.animate([{width:'0%'},{width:bar.style.width}], {duration,delay:1720-duration,fill:'backwards'});
    }
  });
}
race(false);
rerun.addEventListener('click', () => race(true));
function motionChoice() {
  rerun.hidden = reduced.matches;
  if (reduced.matches) race(false);
}
motionChoice();
reduced.addEventListener('change',motionChoice);

function selectSegment(button, animate) {
  const thumb = button.parentElement.querySelector('.thumb') || document.createElement('span');
  thumb.className = 'thumb';
  const start = animate && thumb.getBoundingClientRect();
  for (const animation of thumb.getAnimations()) animation.cancel();
  button.prepend(thumb);
  if (!animate) return;
  const end = thumb.getBoundingClientRect();
  thumb.animate([
    {transform:'translateX(' + (start.left-end.left) + 'px)',width:start.width + 'px'},
    {transform:'none',width:end.width + 'px'}
  ], {duration:295,easing:'cubic-bezier(.22,1,.36,1)'});
}

const main = document.querySelector('main');
const mornings = [...document.querySelectorAll('[data-morning]')];
function selectMorning(targetDay, animate) {
  if (main) main.dataset.day = targetDay;
  for (const other of mornings) {
    const active = other.dataset.morning === targetDay;
    other.setAttribute('aria-pressed', active);
    if (active && other.closest('.loop-choice')) selectSegment(other, animate && !reduced.matches);
  }
  for (const item of document.querySelectorAll('[data-run]')) item.inert = item.dataset.run !== targetDay;
  syncUsualDay(targetDay);
}
for (const day of mornings) {
  if (day.getAttribute('aria-pressed') === 'true' && day.closest('.loop-choice')) selectSegment(day, false);
  day.addEventListener('click', () => {
    if (day.getAttribute('aria-pressed') === 'true') return;
    selectMorning(day.dataset.morning, true);
  });
  day.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const group = day.closest('[role="group"]');
    const siblings = group ? [...group.querySelectorAll('[data-morning]')] : [];
    if (siblings.length < 2) return;
    event.preventDefault();
    const next = siblings[(siblings.indexOf(day) + (event.key === 'ArrowRight' ? 1 : siblings.length - 1)) % siblings.length];
    selectMorning(next.dataset.morning, true);
    next.focus();
  });
}

const picks = [...document.querySelectorAll('.stage-pick button')];
const steps = picks.map(b => document.getElementById(b.getAttribute('aria-controls')));
let stepFade;
function switchScreens(from, to) {
  const screen = to.querySelector('.screen');
  from.classList.add('leaving');
  to.classList.add('arriving');
  const fade = screen.animate({opacity:[0,1]}, {duration:280,easing:'cubic-bezier(.22,1,.36,1)'});
  stepFade = fade;
  fade.onfinish = () => {
    from.classList.remove('leaving');
    to.classList.remove('arriving');
    stepFade = null;
  };
  if (!screen.complete) {
    fade.pause();
    screen.loading = 'eager';
    const resume = () => { if (stepFade === fade) fade.play(); };
    screen.decode().then(resume, resume);
  }
}
function chooseStep(selected, move) {
  const previous = steps.find(step => !step.inert);
  const animate = move && !reduced.matches;
  stepFade?.cancel();
  stepFade = null;
  picks.forEach((button,i) => {
    button.setAttribute('aria-pressed',selected === i);
    steps[i].classList.remove('leaving','arriving');
    steps[i].inert = selected !== i;
  });
  selectSegment(picks[selected], animate);
  if (animate) switchScreens(previous, steps[selected]);
  if (steps[selected].id === 'mile') race(true);
  if (move) {
    remember('step',selected);
    if (location.hash === '#motion' || steps.some(step => location.hash === '#' + step.id)) {
      history.replaceState(history.state,'','#' + steps[selected].id);
    }
  }
}
function currentStep(event) {
  const selected = steps.findIndex(step => '#' + step.id === location.hash);
  if (selected >= 0) {
    chooseStep(selected);
    document.querySelector(matchMedia('(max-width:680px)').matches ? '.stage-pick' : '.day').scrollIntoView();
  } else if (!event) {
    const saved = Number(recall('step'));
    chooseStep(steps[saved] ? saved : 0);
  }
}
picks.forEach((key,i) => key.addEventListener('click', () => {
  if (steps[i].inert) chooseStep(i,true);
}));
swipe(document.querySelector('.milestones'),direction => {
  chooseStep((steps.findIndex(s => !s.inert)+steps.length+direction)%steps.length,true);
});
preview.addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  preview.closest('dialog')?.close();
  if (location.hash === preview.hash) {
    event.preventDefault();
    currentStep();
  }
});
addEventListener('hashchange',currentStep);
currentStep();

function reviewLoop() {
  const list = document.querySelector('.voice-list');
  const reviews = [...list.children];
  const controls = document.querySelector('.voice-controls');
  const [back, toggle, next] = controls.querySelectorAll('button');
  const compact = matchMedia('(max-width:820px)');
  const half = reviews.length / 2;
  const edge = half / 2;
  let position = 0;
  let paused = reduced.matches;
  let visible = false;
  let drag, slide, frameID, lastTime, rest;
  let width, height;

  function draw() {
    reviews.forEach((card, i) => {
      const offset = (i - position % reviews.length + edge + reviews.length) % reviews.length - edge;
      const lower = offset >= edge;
      const x = lower ? half - offset : offset;
      card.style.transform = `translate3d(${x * width}px,${lower ? height : 0}px,0)`;
    });
  }

  function measure() {
    const gap = parseFloat(getComputedStyle(list).columnGap);
    const card = reviews[0].getBoundingClientRect();
    width = card.width + gap;
    height = card.height + gap;
    draw();
  }

  function tick(time) {
    const elapsed = Math.max(0,Math.min(50,time - lastTime));
    lastTime = time;
    if (slide) {
      slide.elapsed += elapsed;
      const t = Math.min(1,slide.elapsed / slide.duration);
      position = slide.from + (slide.to - slide.from) * (1 - Math.cos(t * Math.PI)) / 2;
      if (t === 1) {
        position %= reviews.length;
        slide = null;
        refresh();
        draw();
        return;
      }
    } else {
      position = (position + elapsed * .022 / width) % reviews.length;
    }
    draw();
    frameID = requestAnimationFrame(tick);
  }

  function refresh() {
    cancelAnimationFrame(frameID);
    clearTimeout(rest);
    toggle.classList.toggle('paused',paused);
    toggle.setAttribute('aria-label',paused ? toggle.dataset.play : toggle.dataset.pause);
    if (!visible || document.hidden || drag?.moved || (!slide && paused)) return;
    lastTime = performance.now();
    if (compact.matches && !slide) {
      rest = setTimeout(() => move(Math.floor(position) + 1,1300),4400);
    } else frameID = requestAnimationFrame(tick);
  }

  function move(to,duration) {
    if (reduced.matches || position === to) {
      slide = null;
      position = to % reviews.length;
      draw();
    } else slide = {from:position,to,elapsed:0,duration};
    refresh();
  }

  function step(direction) {
    move(Math.round(slide?.to ?? position) + direction,480);
  }

  list.classList.add('flowing');
  controls.hidden = false;
  measure();
  new ResizeObserver(measure).observe(list);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  }).observe(list);
  document.addEventListener('visibilitychange',refresh);
  reduced.addEventListener('change',() => {
    paused = reduced.matches;
    move(Math.round(position),300);
  });
  compact.addEventListener('change',() => move(Math.round(position),300));
  back.addEventListener('click',() => step(-1));
  next.addEventListener('click',() => step(1));
  controls.addEventListener('keydown',event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    step(event.key === 'ArrowLeft' ? -1 : 1);
  });
  toggle.addEventListener('click',() => {
    paused = !paused;
    if (paused && slide) move(Math.round(position),240);
    else refresh();
  });
  list.addEventListener('pointerdown',event => {
    if (!event.isPrimary || event.button !== 0) return;
    const lower = event.clientY - list.getBoundingClientRect().top >= height;
    drag = {x:event.clientX, y:event.clientY, time:event.timeStamp, sign:lower ? 1 : -1};
    list.setPointerCapture(event.pointerId);
  });
  list.addEventListener('pointermove',event => {
    if (!drag || !list.hasPointerCapture(event.pointerId)) return;
    const dx = event.clientX - drag.x;
    if (!drag.moved) {
      if (Math.abs(dx) < 6 || Math.abs(dx) <= Math.abs(event.clientY - drag.y)) return;
      drag.moved = true;
      drag.start = position;
      slide = null;
      refresh();
    }
    position = drag.start + drag.sign * dx / width;
    draw();
  });
  list.addEventListener('lostpointercapture',event => {
    const released = drag;
    drag = null;
    if (!released?.moved) return;
    const distance = position - released.start;
    const flick = event.timeStamp - released.time < 320 && Math.abs(distance) * width > 36;
    const nearest = Math.round(position);
    const start = Math.round(released.start);
    move(flick && nearest === start ? start + Math.sign(distance) : nearest,320);
  });
}
reviewLoop();
