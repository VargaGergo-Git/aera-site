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

function countScores(pair) {
  const scores = [...pair.querySelectorAll('.score strong')];
  const values = scores.map(score => Number(score.textContent));
  const start = performance.now() + 350;
  function tick(now) {
    const t = reduced.matches ? 1 : Math.min(1, Math.max(0, (now - start) / 1000));
    scores.forEach((score,i) => score.textContent = Math.round(values[i] * (1 - (1 - t) ** 3)));
    if (t < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

if ('IntersectionObserver' in window) {
  function revealOnce(selector, name, options) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting || entry.intersectionRatio < (options.threshold || 0)) continue;
        if (!reduced.matches && entry.target.matches('.mornings')) countScores(entry.target);
        entry.target.classList.add(name);
        observer.unobserve(entry.target);
      }
    }, options);
    document.querySelectorAll(selector).forEach(item => observer.observe(item));
  }
  revealOnce('.overnight,.forest', 'near', {rootMargin:'192px'});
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
    script.src = 'assets/home/' + name + '.js';
    script.async = false;
    document.head.appendChild(script);
  }
}, {rootMargin:'500px'});
loadFlight.observe(relief);

const petals = [...document.querySelectorAll('[data-part]')];
const ridges = document.querySelectorAll('.cradle path');
function selectPart(petal) {
  petals.forEach(item => item.setAttribute('aria-pressed', item === petal));
  for (const read of document.querySelectorAll('[data-part-read]')) {
    read.hidden = read.dataset.partRead !== petal.dataset.part;
  }
}
for (const petal of petals) {
  petal.addEventListener('click', () => {
    if (petal.getAttribute('aria-pressed') === 'true') return;
    selectPart(petal);
    remember('petal',petal.dataset.part);
    if (!reduced.matches) ridges.forEach((ridge,i) => {
      ridge.animate([{translate:'0 0'}, {translate:'0 -10px', offset:.32}, {translate:'0 0'}],
        {duration:980, delay:i*76, easing:'ease-in-out'});
    });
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
const deck = document.querySelector('.first-look');
const handset = [...deck.querySelectorAll('.handset')];
const tools = deck.querySelector('.detail-links');
const keys = [...document.querySelectorAll('button[data-screen]')];
const screens = [
  {id:'vitals', title:tools.dataset.first, source:handset[0]},
  {id:'age', title:tools.dataset.second, source:handset[1]},
  ...keys.map(button => ({
    id:button.dataset.screen, title:button.textContent.trim(),
    source:document.querySelector('.' + button.dataset.screen + '-view')
  }))
];
const single = matchMedia('(max-width: 569px)');
let index = 0;
let topCard = 0;

function loadFrame(display) {
  display.querySelector('source').media = root.dataset.theme === 'dark' ? 'all' : 'not all';
  for (const image of display.querySelectorAll('img')) image.loading = 'eager';
}
function showScreen(page) {
  index = (page + screens.length) % screens.length;
  const entry = screens[index];
  const display = entry.source.cloneNode(true);
  display.hidden = false;
  loadFrame(display);
  portrait.replaceChildren(display);
  viewer.querySelector('h2').textContent = entry.title;
  viewer.querySelector('.view-copy p').textContent = display.querySelector('.screen').alt;
  viewer.querySelector('.view-nav span').textContent = (index+1) + ' / ' + screens.length;
}
function openScreen(i) {
  showScreen(i);
  viewer.showModal();
}
keys.forEach((key,i) => key.addEventListener('click', () => openScreen(i+2)));
viewer.querySelector('.dismiss').addEventListener('click', () => viewer.close());
viewer.querySelector('.next').addEventListener('click', () => showScreen(index+1));
viewer.querySelector('.previous').addEventListener('click', () => showScreen(index-1));
viewer.addEventListener('keydown', e => {
  if (e.key === 'ArrowRight') showScreen(index+1);
  if (e.key === 'ArrowLeft') showScreen(index-1);
});
viewer.addEventListener('click', e => {
  if (e.target === viewer) viewer.close();
});
function twist(button) {
  if (!reduced.matches) button.querySelector('svg').animate([{scale:'1 .45'}, {scale:'1 1.18'}, {scale:'1'}], {duration:425});
}
let pendingPair;
function swap(direction) {
  if (!pendingPair) handset.forEach((card,i) => { screens[i].source = card.cloneNode(true); });
  const count = 2;
  topCard = (topCard + direction*count + screens.length) % screens.length;
  const front = topCard;
  const pair = [screens[front], screens[(front+1)%screens.length]];
  pendingPair = pair;
  pair.forEach(({source,id},i) => {
    const target = handset[i];
    const picture = source.querySelector('picture').cloneNode(true);
    loadFrame(picture);
    const incoming = picture.querySelector('img');
    const insert = () => {
      if (pendingPair !== pair) return;
      loadFrame(picture);
      target.querySelectorAll('picture[aria-hidden]').forEach(p => p.remove());
      const previous = target.querySelector('picture');
      previous.replaceWith(picture);
      target.className = 'handset ' + id + '-view';
      if (direction && !reduced.matches) {
        picture.animate([{clipPath:'inset(0 100% 0 0 round 9%)'},{clipPath:'inset(0 0% 0 0 round 9%)'}],
          {duration:460,delay:i*65,easing:'cubic-bezier(.22,1,.36,1)',fill:'backwards'});
        picture.before(previous);
        previous.setAttribute('aria-hidden','true');
        previous.animate([{opacity:1},{opacity:0}],{duration:540,delay:i*65,fill:'forwards'}).finished.then(() => previous.remove());
      }
    };
    if (direction) incoming.decode().then(insert,insert);
    else insert();
  });
  if (direction) {
    tools.querySelector('[role=status]').textContent = pair.slice(0,count).map(s => s.title).join(', ');
    remember('screen',pair[0].id);
    twist(tools.querySelector('.shuffle'));
  }
}
tools.querySelector('.shuffle').addEventListener('click', () => swap(1));
document.querySelector('.tour').addEventListener('click', () => openScreen(topCard));
function adaptDeck() {
  topCard = single.matches ? 0 : Math.max(0, screens.findIndex(item => item.id === recall('screen')));
  if (topCard || pendingPair) swap(0);
}
single.addEventListener('change', adaptDeck);
adaptDeck();

function swipe(element,change) {
  let touch;
  element.addEventListener('touchstart', e => { touch = e.touches.length === 1 ? e.touches[0] : null; }, {passive:true});
  element.addEventListener('touchend', e => {
    if (!touch || e.touches.length) return;
    const dx = e.changedTouches[0].clientX - touch.clientX;
    const dy = e.changedTouches[0].clientY - touch.clientY;
    if (Math.abs(dx) > Math.max(50, Math.abs(dy)*1.5)) change(dx<0 ? 1 : -1);
    touch = null;
  }, {passive:true});
}
swipe(portrait,delta => showScreen(index+delta));
swipe(deck,delta => { if (!single.matches) swap(delta); });

(() => {
  const panel = document.querySelector('.seawall');
  const video = panel.querySelector('video');
  const controls = panel.querySelector('.run-control');
  const button = controls.querySelector('button');
  const slider = controls.querySelector('input');
  const chart = slider.parentElement;
  const [pace, heart] = controls.querySelectorAll('b');
  const rate = controls.querySelector('.run-rate');
  const samples = JSON.parse(controls.dataset.samples);
  const last = Number(slider.max);
  const y = seconds => seconds - 10;
  const line = samples.map(([frame, seconds]) => frame + ',' + y(seconds)).join(' ');
  chart.querySelector('path').setAttribute('d', 'M0 36 L' + line + ' H269 V36');
  let seen = false;
  let callback;

  function show(frame) {
    slider.value = frame;
    const i = samples.findLastIndex(row => row[0] <= frame);
    const [start, seconds, bpm] = samples[i];
    const [end, next] = samples[i + 1] || [last + 1, seconds];
    const point = seconds + (next - seconds) * (frame - start) / (end - start);
    const position = (100 * frame / last).toFixed(2) + '%';
    chart.style.setProperty('--position', position);
    chart.style.setProperty('--dot', 100 * y(point) / 35 + '%');
    const speed = '5:' + seconds;
    if (pace.textContent !== speed) pace.textContent = speed;
    if (heart.textContent !== String(bpm)) heart.textContent = bpm;
    slider.setAttribute('aria-valuetext', Math.round(frame * 100 / last) + '%, ' + pace.parentNode.textContent + ', ' + heart.parentNode.textContent);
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
    controls.hidden = true;
    button.disabled = true;
    video.removeAttribute('src');
    video.load();
  }, {once:true});
  button.addEventListener('click', () => video.paused ? play() : pause());
  video.addEventListener('click', () => button.click());
  rate.addEventListener('click', () => {
    video.playbackRate = video.playbackRate === 1 ? 2 : video.playbackRate === 2 ? .5 : 1;
    rate.textContent = video.playbackRate.toLocaleString(document.documentElement.lang) + '×';
    rate.setAttribute('aria-label', rate.title + ' ' + rate.textContent);
  });
  rate.title = rate.getAttribute('aria-label');
  slider.addEventListener('pointerdown', () => { seen = true; pause(); });
  slider.addEventListener('input', () => {
    seen = true;
    pause();
    show(slider.valueAsNumber);
    if (video.readyState) seek();
    else video.preload = 'auto';
  });
  reduced.addEventListener('change', () => { if (reduced.matches) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  document.addEventListener('click', event => {
    if (event.target.closest('[data-film], [data-screen], .browse, .flight button, [aria-controls=install]')) pause();
  });
  show(slider.valueAsNumber);
  controls.hidden = false;
  let inView = false;
  let ready = false;
  const manual = () => reduced.matches || navigator.connection?.saveData;
  function previewRun() {
    if (!ready || !inView || seen || manual() || document.hidden || document.querySelector('dialog[open]')) return;
    play();
  }

  new IntersectionObserver(async ([entry], observer) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    if (manual() || seen) return;
    try {
      const response = await fetch(video.src);
      if (!response.ok) return;
      const clip = await response.blob();
      if (seen || manual()) return;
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
})();

const picks = [...document.querySelectorAll('.stage-pick button')];
const steps = picks.map(b => document.getElementById(b.getAttribute('aria-controls')));
function chooseStep(selected, move) {
  picks.forEach((button,i) => {
    button.setAttribute('aria-pressed',selected === i);
    steps[i].hidden = selected !== i;
  });
  if (move) {
    remember('step',selected);
    if (!reduced.matches) steps[selected].querySelector('.handset').animate([{opacity:0,translate:'0 12px'},{opacity:1,translate:'none'}],{duration:420,easing:'cubic-bezier(.22,1,.36,1)'});
  }
}
function currentStep() {
  const selected = steps.findIndex(step => '#' + step.id === location.hash);
  chooseStep(selected >= 0 ? selected : Number(recall('step')) || 0);
}
picks.forEach((key,i) => key.addEventListener('click', () => chooseStep(i,true)));
swipe(document.querySelector('.milestones'),direction => {
  chooseStep((steps.findIndex(s => !s.hidden)+steps.length+direction)%steps.length,true);
});
addEventListener('hashchange',currentStep);
currentStep();
