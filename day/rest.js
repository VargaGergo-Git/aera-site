/* Everything after the opening: clips that play only while you see them, one trail that becomes a race, and a page that follows the Year film's colours. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), out = t => 1 - (1 - t) ** 3, mix = (a, b, t) => a + (b - a) * t;
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const top = $('.top'), story = $('.story'), stage = $('.stage'), root = document.documentElement;

/* 1. clips */
const watchFor = (els, fn, o) => { const io = new IntersectionObserver(es => es.forEach(e => fn(e.target, e.isIntersecting, e)), o); els.forEach(e => io.observe(e)); };
watchFor($$('video[data-play]'), (v, on) => { if (calm.matches) return; if (on) { if (!v.loop) v.currentTime = 0; v.play().catch(() => {}); } else v.pause(); }, { threshold: .3 });
/* the finger draws once, rests on the finished route, then draws again */
const draw = $('.draw video'); draw.addEventListener('ended', () => setTimeout(() => { if (!calm.matches && draw.getBoundingClientRect().top < innerHeight && draw.getBoundingClientRect().bottom > 0) draw.play().catch(() => {}); }, 3200));

/* 2. the header gets out of the way going down, and comes back on the section's own colour going up */
let lastY = scrollY, up = false;
function header() {
  const y = scrollY, end = story.offsetTop + story.offsetHeight - innerHeight + 40; if (Math.abs(y - lastY) > 6) { up = y < lastY; lastY = y; }
  const past = y > end; top.classList.toggle('away', past && !up); top.classList.toggle('solid', past);
  if (!past) { top.dataset.sky = stage.dataset.sky || ''; return; }
  const s = $$('main>section,.ride>section,footer').filter(e => e.getBoundingClientRect().top < 60).at(-1); if (!s) return;
  top.style.setProperty('--bar', getComputedStyle(s).backgroundColor); top.dataset.sky = s.dataset.ink || root.dataset.theme === 'dark' ? 'night' : 'day';
}

/* 3. the trail leaves the planner, passes under the flight and straightens into the winning lane */
const ride = $('.ride'), svg = $('.trail'), casing = $('.casing', svg), line = $('.line', svg), runs = $$('.run'), lane = $('div', runs[0]);
let len = 0, turn = 0, ys = [];
function trail() {
  const R = ride.getBoundingClientRect(), at = (e, x, y) => { const r = e.getBoundingClientRect(); return [r.left - R.left + r.width * x, r.top - R.top + r.height * y]; };
  const a = at($('.draw'), .5, .9), b = at($('.fly'), .5, .8), l = at(lane, 0, .5), hill = $('.bests').getBoundingClientRect().top - R.top, q = innerWidth < 760;
  /* along the hill to the left margin, then down past the words and round into the lane */
  const x = q ? 9 : Math.max(16, l[0] - 38), y = Math.max(hill - (q ? 14 : 30), b[1] + 120), r = q ? 11 : 38;
  const d = `M${a} C${a[0] + 60} ${a[1] + 190},${b[0] - 60} ${a[1] + 170},${b[0]} ${b[1]} C${b[0] + 40} ${b[1] + (y - b[1]) * 1.25},${mix(x, b[0], .62)} ${y - 30},${mix(x, b[0], .42)} ${y + 10} S${x} ${y - 20},${x} ${y + 130} V${l[1] - r} Q${x} ${l[1]},${x + r} ${l[1]} H${l[0] + 6}`;
  casing.setAttribute('d', d); line.setAttribute('d', d); len = line.getTotalLength(); svg.setAttribute('viewBox', `0 0 ${R.width} ${R.height}`);
  for (const p of [casing, line]) p.style.strokeDasharray = len + 40;
  ys = Array.from({ length: 81 }, (_, i) => line.getPointAtLength(len * i / 80).y); turn = R.top + scrollY;
}
function drawTrail() {
  const y = scrollY + innerHeight * .72 - turn; let i = 0; if (calm.matches) i = 80; else while (i < 80 && Math.max(...ys.slice(0, i + 1)) < y) i++;
  const f = i === 0 ? 0 : i >= 80 ? 1 : i / 80; shown += (f - shown) * (calm.matches ? 1 : .16); if (Math.abs(f - shown) < .002) shown = f;
  for (const p of [casing, line]) p.style.strokeDashoffset = (len + 40) * (1 - shown);
}
let shown = 0;

/* 4. the race: three real times at an even pace, stopped the moment the best one finishes */
const time = $('.time'), race = $('.race'), BEST = 1420, T = runs.map(r => +r.dataset.t); let raceId = 0;
const clock = s => `${s / 60 | 0}:${String(s % 60 | 0).padStart(2, '0')}`;
function setRace(s) { time.textContent = clock(s); runs.forEach((r, i) => r.style.setProperty('--x', Math.min(1, s / T[i]).toFixed(4))); race.style.setProperty('--gap', s >= BEST ? 1 : 0); }
function go() { const me = ++raceId, t0 = performance.now(); (function f(t) { if (me !== raceId) return; const k = clamp((t - t0) / 4600); setRace(BEST * k); if (k < 1) requestAnimationFrame(f); })(t0); }
if (!calm.matches) setRace(0); else setRace(BEST);
let raced = false; watchFor([race], (_, on) => { if (on && !raced && !calm.matches) { raced = true; setTimeout(go, 250); } }, { threshold: .55 });
$('.again').addEventListener('click', () => calm.matches ? setRace(BEST) : go());

/* 5. thirty-eight rolls down to thirty-six */
const roll = $('.roll'); if (!calm.matches) { roll.classList.add('reel'); roll.setAttribute('role', 'text'); roll.innerHTML = '<span aria-hidden="true">38</span><span aria-hidden="true">37</span><span>36</span>'; watchFor([roll], (e, on) => on && e.classList.add('go'), { rootMargin: '0px 0px -22% 0px' }); }

/* 6. phones come up from behind the hill, one after the other */
const shelf = $('.shelf'), items = $$('.phone,.watch', shelf);
function rise() { const r = shelf.getBoundingClientRect(); if (r.top > innerHeight || r.bottom < 0) return; const k = calm.matches ? 1 : (innerHeight * .92 - r.top) / (innerHeight * .5); items.forEach((e, i) => e.style.setProperty('--up', (1 - out(clamp(k * 1.5 - i * .09))).toFixed(3))); }

/* 7. the Year film spills its own colours across the page */
const film = $('.film video'), cv = $('.film canvas'), g = cv.getContext('2d', { willReadFrequently: true });
function spill(src, w, h) {
  try {
    g.drawImage(src, 3, 0, 1, h, 0, 0, 1, cv.height); g.drawImage(src, w - 5, 0, 1, h, 1, 0, 1, cv.height);
    /* video noise would show as streaks, so each flat stretch gets its one average colour */
    const im = g.getImageData(0, 0, 2, cv.height), d = im.data, n = cv.height;
    for (let c = 0; c < 2; c++) for (let a = 0, y = 0, m = [0, 0, 0]; y <= n; y++) {
      const k = (y * 2 + c) * 4, len = y - a;
      if (y === n || (len && Math.max(Math.abs(d[k] - m[0] / len), Math.abs(d[k + 1] - m[1] / len), Math.abs(d[k + 2] - m[2] / len)) > 13)) { for (let q = a; q < y; q++) for (let j = 0; j < 3; j++) d[(q * 2 + c) * 4 + j] = m[j] / len; a = y; m = [0, 0, 0]; }
      if (y < n) for (let j = 0; j < 3; j++) m[j] += d[k + j];
    }
    g.putImageData(im, 0, 0);
  } catch {}
}
const poster = new Image(); poster.onload = () => { if (film.paused) spill(poster, poster.naturalWidth, poster.naturalHeight); }; poster.src = film.poster;
const follow = () => { if (film.videoWidth) spill(film, film.videoWidth, film.videoHeight); if (!film.paused) film.requestVideoFrameCallback ? film.requestVideoFrameCallback(follow) : requestAnimationFrame(follow); };
film.addEventListener('play', follow); film.addEventListener('seeked', follow);

function size() { trail(); drawTrail(); rise(); header(); }
let busy = false; const tick = () => { busy = false; header(); drawTrail(); rise(); if (Math.abs(shown - +(shown > .998)) > .002 && shown > .002) ask(); };
const ask = () => { if (!busy) { busy = true; requestAnimationFrame(tick); } };
root.classList.add('on'); addEventListener('scroll', ask, { passive: true }); addEventListener('resize', size); new ResizeObserver(size).observe(ride); document.fonts?.ready.then(size); $('.look').addEventListener('click', () => setTimeout(header, 30)); size();
window.__rest = { setRace, size, shown: () => shown, jump: () => { for (let i = 0; i < 60; i++) drawTrail(); } };
