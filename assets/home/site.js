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

const proof = document.querySelector('.proof');
const compare = proof.querySelector('.compare');
const readings = [...proof.querySelectorAll('.vital')];
const historyLabel = compare.querySelector('.without-history');
const article = proof.querySelector('.read');
function selectVital(active) {
  readings.forEach(button => button.setAttribute('aria-pressed',active === button));
  proof.querySelector('h2').textContent = active.dataset.title;
  proof.querySelector('.explanation .without-history').textContent = active.dataset.note;
  historyLabel.textContent = active === readings[0] ? historyLabel.dataset.history : historyLabel.dataset.reset;
  article.firstChild.textContent = active.dataset.link;
  article.href = location.protocol === 'file:' ? active.dataset.article.slice(1) : active.dataset.article;
}
readings.forEach((vital,i) => vital.addEventListener('click', () => {
  selectVital(vital);
  remember('reading',i);
  if (single.matches && compare.getBoundingClientRect().bottom > innerHeight) {
    proof.querySelector('.evidence').scrollIntoView({behavior:reduced.matches ? 'instant' : 'smooth'});
  }
}));
selectVital(readings[recall('reading')] || readings[0]);
compare.addEventListener('click', () => {
  proof.classList.add('comparing');
  const history = proof.classList.toggle('expanded');
  selectVital(history ? readings[0] : readings[recall('reading')] || readings[0]);
  compare.setAttribute('aria-expanded',history);
  proof.querySelector('.graph').setAttribute('aria-hidden',!history);
  proof.querySelector('.pillars').inert = history;
});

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
    film.src = innerWidth <= 680 ? link.dataset.film : link.href;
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
        if (!entry.isIntersecting) continue;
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

const morningButtons = [...document.querySelectorAll('.weekpick button')];
function selectDay(day, animate) {
  morningButtons.forEach(button => button.setAttribute('aria-pressed', day === button));
  for (const field of document.querySelectorAll('.weekglass [data-value]')) {
    const reading = day.dataset[field.dataset.value];
    if (field.textContent === reading) continue;
    field.textContent = reading;
    if (animate && !reduced.matches) field.animate([{opacity:.32, translate:'0 7px'}, {opacity:1,translate:'none'}],
      {duration:330, easing:'cubic-bezier(.15,.83,.31,1)'});
  }
  if (animate) remember('morning',morningButtons.indexOf(day));
}
morningButtons.forEach(day => day.addEventListener('click', () => selectDay(day,true)));
selectDay(morningButtons[recall('morning')] || morningButtons[6],false);
const shuffleDay = document.querySelector('.shuffle-day');
shuffleDay.addEventListener('click', () => {
  const order = [6,4,0,3,1,5,2];
  const current = morningButtons.findIndex(day => day.getAttribute('aria-pressed') === 'true');
  selectDay(morningButtons[order[(order.indexOf(current)+1)%order.length]],true);
  twist(shuffleDay);
});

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
  const deck = panel.querySelector('.run-deck');
  const timeline = slider.cloneNode();
  deck.append(timeline);
  deck.removeAttribute('aria-hidden');
  const [distance, time, phonePace, phoneHeart] = deck.querySelectorAll('b');
  const unit = distance.nextElementSibling;
  const dock = panel.querySelector('.run-dock');
  const [toggle, rate] = dock.querySelectorAll('button');
  const km = new Intl.NumberFormat(document.documentElement.lang, {minimumFractionDigits:2, maximumFractionDigits:2});
  // Seawall recording at 30 fps. First frame of each distance (metres) and elapsed time (seconds).
  const splits = [
    [0,402,144],[3,419,150],[6,437,156],[10,454,162],[13,469,167],[16,484,172],[19,499,177],[22,514,182],
    [25,532,188],[29,549,194],[32,566,199],[35,581,204],[38,596,209],[41,611,214],[44,626,219],[48,644,225],
    [51,661,231],[55,679,237],[58,694,241],[61,708,246],[64,723,251],[67,738,256],[70,756,262],[74,773,267],
    [77,791,273],[80,806,278],[83,821,282],[86,836,287],[89,851,292],[93,868,297],[96,885,303],[100,903,308],
    [103,918,313],[106,933,318],[109,948,322],[112,963,327],[115,980,332],[119,998,338],[122,1010,344],
    [125,1030,348],[128,1040,353],[131,1060,358],[134,1070,363],[138,1090,369],[141,1110,374],[145,1130,380],
    [148,1140,385],[151,1160,390],[154,1170,395],[157,1190,400],[160,1200,406],[164,1220,412],[167,1240,418],
    [170,1250,423],[173,1270,428],[176,1280,433],[179,1300,438],[183,1320,444],[186,1330,450],[190,1350,455],
    [193,1370,461],[196,1380,465],[199,1400,470],[202,1410,475],[205,1430,481],[209,1450,487],[212,1460,493],
    [215,1480,498],[218,1490,503],[221,1510,508],[224,1520,512],[228,1540,518],[231,1560,524],[235,1570,530],
    [238,1590,535],[241,1600,540],[244,1620,545],[247,1630,550],[250,1650,556],[254,1670,562],[257,1690,568],
    [260,1700,573],[263,1720,578],[266,1730,583],[269,1750,588]
  ];
  const samples = JSON.parse(controls.dataset.samples);
  const last = Number(slider.max);
  const y = seconds => seconds - 10;
  const line = samples.map(([frame, seconds]) => frame + ',' + y(seconds)).join(' ');
  chart.querySelector('path').setAttribute('d', 'M0 36 L' + line + ' H269 V36');
  let seen = false;
  let preview;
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
    const [,metres,elapsed] = splits.findLast(row => row[0] <= frame);
    const readings = [metres < 1000 ? String(metres) : km.format(metres / 1000), metres < 1000 ? 'm' : 'km',
      Math.floor(elapsed / 60) + ':' + String(elapsed % 60).padStart(2,'0'), speed, String(bpm)];
    [distance, unit, time, phonePace, phoneHeart].forEach((node,i) => {
      if (node.textContent !== readings[i]) node.textContent = readings[i];
    });
    deck.style.setProperty('--progress', position);
    slider.setAttribute('aria-valuetext', Math.round(frame * 100 / last) + '%, ' + pace.parentNode.textContent + ', ' + heart.parentNode.textContent);
    timeline.value = frame;
    timeline.setAttribute('aria-valuetext', time.textContent + ', ' + distance.textContent + ' ' + unit.textContent + ', ' + slider.getAttribute('aria-valuetext'));
  }

  function playback() {
    button.setAttribute('aria-label', video.paused ? button.dataset.play : button.dataset.pause);
    button.classList.toggle('playing', !video.paused);
    toggle.setAttribute('aria-label',button.getAttribute('aria-label'));
    toggle.classList.toggle('playing', !video.paused);
  }

  function tick(_, metadata) {
    if (video.paused || video.ended) return;
    show(Math.min(last, Math.round(metadata.mediaTime * 30)));
    callback = video.requestVideoFrameCallback(tick);
  }

  function pause() {
    clearTimeout(preview);
    video.pause();
  }

  function play(auto) {
    seen = true;
    if (slider.valueAsNumber === last) video.currentTime = 0;
    video.play().then(() => {
      if (auto && !video.paused) preview = setTimeout(() => {
        pause();
        show(Math.min(last, Math.floor(video.currentTime * 30)));
        seek();
      }, 3600);
    }).catch(playback);
  }

  function seek() {
    video.currentTime = (slider.valueAsNumber + .25) / 30;
  }

  video.addEventListener('loadedmetadata', seek, {once:true});
  video.addEventListener('play', playback);
  video.addEventListener('pause', () => {
    clearTimeout(preview);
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
    dock.hidden = true;
    deck.hidden = true;
    button.disabled = true;
    video.removeAttribute('src');
    video.load();
  }, {once:true});
  button.addEventListener('click', () => video.paused ? play(false) : pause());
  toggle.addEventListener('click', () => button.click());
  rate.addEventListener('click', () => {
    clearTimeout(preview);
    video.playbackRate = video.playbackRate === 1 ? 2 : video.playbackRate === 2 ? .5 : 1;
    rate.textContent = video.playbackRate.toLocaleString(document.documentElement.lang) + '×';
    rate.setAttribute('aria-label', rate.title + ' ' + rate.textContent);
  });
  rate.title = rate.getAttribute('aria-label');
  dock.hidden = false;
  for (const input of [slider, timeline]) {
    input.addEventListener('pointerdown', () => { seen = true; pause(); });
    input.addEventListener('input', () => {
      seen = true;
      pause();
      show(input.valueAsNumber);
      if (video.readyState) seek();
      else video.preload = 'auto';
    });
  }
  reduced.addEventListener('change', () => { if (reduced.matches) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  document.addEventListener('click', event => {
    if (event.target.closest('[data-film], [data-screen], .browse, .flight button, [aria-controls=install]')) pause();
  });
  show(slider.valueAsNumber);
  controls.hidden = false;
  new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) pause();
    else if (!seen && entry.intersectionRatio >= .72 && !document.hidden && !reduced.matches &&
      !navigator.connection?.saveData && !document.querySelector('dialog[open]')) play(true);
  }, {threshold:[0,.72]}).observe(video);
})();

const compactTour = matchMedia('(max-width: 800px)');
const picks = [...document.querySelectorAll('.stage-pick button')];
const steps = picks.map(b => document.getElementById(b.getAttribute('aria-controls')));
function chooseStep(selected, move) {
  picks.forEach((button,i) => {
    button.setAttribute('aria-pressed',selected === i);
    steps[i].hidden = compactTour.matches && selected !== i;
  });
  if (move) {
    remember('step',selected);
    if (!reduced.matches) steps[selected].animate([{opacity:0,translate:'0 12px'},{opacity:1,translate:'none'}],{duration:420,easing:'cubic-bezier(.22,1,.36,1)'});
  }
}
function currentStep() {
  const selected = steps.findIndex(step => '#' + step.id === location.hash);
  chooseStep(selected >= 0 ? selected : Number(recall('step')) || 0);
}
picks.forEach((key,i) => key.addEventListener('click', () => chooseStep(i,true)));
swipe(document.querySelector('.milestones'),direction => {
  if (compactTour.matches) chooseStep((steps.findIndex(s => !s.hidden)+steps.length+direction)%steps.length,true);
});
compactTour.addEventListener('change',currentStep);
addEventListener('hashchange',currentStep);
currentStep();
