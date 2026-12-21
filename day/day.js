import { Valley, loadArt } from './scene.js';
import { LINE, WAKINGS } from './night.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, story = $('.story'), stage = $('.stage');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const seg = (p, a, b) => clamp((p - a) / (b - a));
const io = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, out = t => 1 - (1 - t) ** 3, inq = t => t * t;
const settle = t => t >= 1 ? 1 : 1 - Math.exp(-6 * t) * Math.cos(8.5 * t);
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const LANES = ['#eda25c', '#5fc6dd', '#7d9df2', '#8f6ff2'], TOTAL = [44, 130, 269, 79];
const BED = 22 * 60 + 26, WAKE = 7 * 60 + 9 + 1440, MORNING = 9 * 60 + 41 + 1440;
const hm = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return `${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
/* Words, units and number shapes come from the page, so every language says them its own way. */
const WORDS = JSON.parse($('#words').textContent), fill = (t, o) => t.replace(/\{(\w+)\}/g, (_, k) => o[k]);
const figure = (v, dp) => v.toLocaleString(root.lang, { minimumFractionDigits: dp, maximumFractionDigits: dp });
const dur = m => { m = Math.round(m); return m < 60 ? fill(WORDS.m, { m }) : fill(WORDS.hm, { h: m / 60 | 0, m: String(m % 60).padStart(2, '0') }); };

const big = m => dur(m).replace(/\s?([^\d\s]+)/g, '<small>$1</small>');

/* How long each stage had run by any point of the night, ending on the app's own totals. */
const RUN = (() => {
  /* heights that split this line into 2 h 10 m REM, 4 h 29 m Light and 1 h 19 m Deep; five brief wakings hold the rest of Awake */
  const stage = y => y < .98 ? 0 : y < 1.587 ? 1 : y < 2.478 ? 2 : 3, t = [[0, 0, 0, 0, 0]];
  for (let i = 1; i < LINE.length; i++) {
    const l = t[i - 1].slice(), d = (LINE[i][0] - LINE[i - 1][0]) * 522, k = 1 + stage((LINE[i][1] + LINE[i - 1][1]) / 2), woke = 1.6 * WAKINGS.filter(w => w > LINE[i - 1][0] && w <= LINE[i][0]).length;
    l[0] = LINE[i][0]; l[k] += d - woke; l[1] += woke; t.push(l);
  }
  const e = t.at(-1).slice(1); console.assert(e.every((v, k) => Math.abs(v - TOTAL[k]) < 6), e); return t.map(r => [r[0], ...r.slice(1).map((v, k) => v + (TOTAL[k] - e[k]) * r[0])]);
})();
const at = x => { let a = 0, b = LINE.length - 1; while (b - a > 1) { const m = a + b >> 1; LINE[m][0] <= x ? a = m : b = m; } const f = clamp((x - LINE[a][0]) / Math.max(1e-6, LINE[b][0] - LINE[a][0])); return { i: a, f, y: mix(LINE[a][1], LINE[b][1], f), run: RUN[a].map((v, k) => mix(v, RUN[b][k], f)) }; };

/* Last night against your usual: the band is drawn from lo to hi on each row's own scale. */
const ROWS = {
  hrv: { lo: 58, hi: 71, v: 71, worse: -1, dp: 0 },
  rest: { lo: 50, hi: 54, v: 50, worse: 1, dp: 0 },
  breath: { lo: 13.8, hi: 15.4, v: 15, worse: 1, dp: 1 },
  oxygen: { lo: 96.4, hi: 98, v: 97, worse: -1, dp: 0, floor: true },
};
const NIGHTS = [64, 57, 69, 66, 60, 73, 63, 55, 67, 72, 62, 65, 58, 75];
const sorted = [...NIGHTS].sort((a, b) => a - b), MID = (sorted[6] + sorted[7]) / 2;
const away = NIGHTS.map(v => Math.abs(v - MID)).sort((a, b) => a - b), SWING = 1.4826 * (away[6] + away[7]) / 2;

async function start() {
  let W, H, small, upright, short, dpr, art, back, front, tall;
  const cv = { back: $('.back'), front: $('.front'), ribbon: $('.ribbon') };
  tall = innerWidth / innerHeight < .72;
  try { art = await loadArt(tall); back = new Valley(cv.back, art); front = new Valley(cv.front, art, true); } catch (e) { console.warn('The valley stays a painting:', e.message); return; }
  const ink = cv.ribbon.getContext('2d');
  root.classList.add('live');

  const phones = [['.left', -1], ['.right', 1], ['.mid', 0]].map(([s, k]) => ({ el: $(s), k }));
  const lanes = $$('.lane').map((el, i) => ({ el, i, key: el.dataset.k, bar: $('.bar', el), band: $('.band', el), n: $('.n', el), nv: $('.nv', el), label: $('label', el), out: $('output', el), input: $('input', el) }));
  const pearls = lanes.map(l => { const e = document.createElement('i'); e.className = 'pearl'; e.dataset.k = l.key; stage.append(e); return e; });
  const dots = NIGHTS.map((v, i) => { const e = document.createElement('i'); e.className = 'dot' + (Math.abs(v - MID) < 1 ? ' mid' : ''); stage.append(e); return { e, v, i, x0: (i * .618) % 1 }; });
  const beats = Object.fromEntries(['hero', 'night', 'morning', 'work'].map(k => [k, $('.' + k)]));
  const clock = $('.clock'), needle = $('.needle'), sum = $('.sum b'), score = $('.score'), owe = $('.owe'), ends = $$('.ends span'), steps = $$('.work li'), marks = ['.middle', '.less', '.more', '.lastly'].map(s => $(s)), usual = $('.usual'), note = $('.sample'), say = $('.say'), back2 = $('.try button'), hint = $('.try span');

  function size() {
    /* a phone on its side is too low for the pinned story: it gets the plain page */
    short = innerHeight < 480; root.classList.toggle('live', !short); if (short) return;
    W = stage.clientWidth; H = stage.clientHeight; small = W < 760; upright = !small && W / H < .95; dpr = Math.min(devicePixelRatio || 1, W * H > 1.9e6 ? 1.5 : 2);
    back.size(W, H, dpr); front.size(W, H, dpr); cv.ribbon.width = W * dpr; cv.ribbon.height = H * dpr; layout();
  }
  /* Every resting place on the stage, in pixels. */
  const G = {};
  function layout() {
    const edge = parseFloat(getComputedStyle(root).getPropertyValue('--edge')) || clamp(W * .052, 20, 84), E = small ? 20 : clamp(W * .052, 20, 84);
    G.E = E;
    /* on a narrow screen the phones take the room the hero's words leave */
    const words = Math.max(...[...beats.hero.children].map(e => e.offsetTop + e.offsetHeight));
    G.side = small ? .66 : .87; G.words = words; G.pw = small ? Math.max(W * .37, Math.min(W * .435, (H * .93 - words - 16) * .489)) : upright ? Math.min(W * .40, (H * .915 - words - 28) * .489) : Math.min(H * .72 * .489, W * .225); G.ph = G.pw / .489;
    G.pad = small ? Math.max(60, 22 + Math.max(...lanes.map(l => l.n.offsetWidth))) : Math.min(42, H * .046) / 2;
    /* on a phone the four lanes share what the words above and the result below leave */
    stage.style.setProperty('--owe', owe.offsetHeight + 'px');
    const above = $('.night>div').offsetTop + $('.night>div').offsetHeight, below = Math.min($('.sum').offsetTop, owe.offsetTop) - 88, ny = Math.min(H * .375, Math.max(above + 22, below - H * .294)), ns = Math.min(H * .098, (below - ny) / 3);
    G.night = [0, 1, 2, 3].map(i => small ? { x: E, y: ny + i * ns, w: W - 2 * E, h: Math.min(30, ns * .72) } : { x: E + 92, y: H * .37 + i * H * .078, w: W - 2 * E - 92 - 118, h: Math.min(42, H * .046) });
    G.work = small ? { x: E, y: H * .60, w: W - 2 * E, h: 40 } : { x: E, y: H * (H < 800 ? .52 : .60), w: W - 2 * E, h: 58 };
    const t = $('h2', beats.work); beats.work.style.setProperty('--ol', t.offsetTop + t.offsetHeight + (small ? 13 : parseFloat(getComputedStyle(t).fontSize) * .33) + 'px');
    const m = $('h2', beats.morning), p1 = m.offsetTop + m.offsetHeight + 18; beats.morning.style.setProperty('--p1', p1 + 'px');
    const under = p1 + $('p', beats.morning).offsetHeight, lx = W * .50 + 120, y0 = Math.max(H * .365, under + 44), step = Math.min(H * .094, (H * (H < 700 ? .84 : .80) - y0) / 4);
    G.day = [0, 1, 2, 3].map(i => small ? { x: E, y: y0 + i * step, w: W - 2 * E, h: Math.min(30, step * (H < 700 ? .42 : .5)) } : upright ? { x: E + 110, y: H * .37 + i * H * .075, w: W - 2 * E - 250, h: 36 } : { x: lx, y: H * .215 + i * H * .108, w: W - E - 135 - lx, h: 36 });
    const y2 = small ? y0 + 3 * step + 54 : upright ? H * .69 : under + 34;
    beats.morning.style.setProperty('--p2', y2 + 'px'); beats.morning.style.setProperty('--p3', y2 + say.offsetHeight + (small ? 10 : 22) + 'px');
    phones.forEach(o => o.el.style.setProperty('--pw', G.pw * (o.k ? G.side : 1) + 'px'));
    dirty = true;
  }
  const scale = l => { const r = ROWS[l.key], span = r.hi - r.lo; return { a: r.lo - span, b: r.hi + span }; };
  const PAD = .015, toX = (l, v) => { const r = ROWS[l.key], f = (v - r.lo) / (r.hi - r.lo); return f < 0 ? clamp(1 / 3 - PAD + f / 3, .03) : f > 1 ? clamp(2 / 3 + PAD + (f - 1) / 3, 0, .97) : 1 / 3 + PAD + f * (1 / 3 - 2 * PAD); };
  lanes.forEach(l => { const s = scale(l); l.input.min = s.a.toFixed(1); l.input.max = s.b.toFixed(1); l.input.step = ROWS[l.key].hi - ROWS[l.key].lo < 3 ? .1 : 1; l.input.value = ROWS[l.key].v; });

  /* What the morning says, in the app's own words. */
  const now = Object.fromEntries(lanes.map(l => [l.key, { v: ROWS[l.key].v, x: toX(l, ROWS[l.key].v) }]));
  let haze = 0, hazeTo = 0;
  function read() {
    const offs = []; let worst = 0;
    for (const l of lanes) {
      const r = ROWS[l.key], v = +l.input.value; now[l.key].v = v; l.out.innerHTML = `<b>${figure(v, r.dp)}</b> ${WORDS.units[l.key]}`;
      l.input.setAttribute('aria-valuetext', fill(WORDS.spoken[v < r.lo ? 0 : v > r.hi ? 2 : 1], { v: figure(v, r.dp) }));
      const o = v < r.lo ? -1 : v > r.hi && !r.floor ? 1 : 0; if (o) { offs.push([l.key, o > 0 ? 1 : 0]); if (o === r.worse) worst = Math.max(worst, (o < 0 ? r.lo - v : v - r.hi) / (r.hi - r.lo)); }
    }
    hazeTo = clamp(worst * 1.15);
    say.textContent = !offs.length ? WORDS.all
      : offs.length === 1 ? WORDS.one[offs[0][0]][offs[0][1]]
      : offs.length === 2 ? fill(WORDS.two, { first: WORDS.first[offs[0][0]][offs[0][1]], second: WORDS.second[offs[1][0]][offs[1][1]] })
      : offs.length === 4 ? WORDS.four : WORDS.three;
    const moved = lanes.some(l => +l.input.value !== ROWS[l.key].v); back2.hidden = !moved; hint.hidden = moved; if (H) layout();
  }
  lanes.forEach(l => l.input.addEventListener('input', read));
  back2.addEventListener('click', () => { lanes.forEach(l => l.input.value = ROWS[l.key].v); read(); lanes[0].input.focus({ preventScroll: true }); });

  /* The first time you reach the morning, HRV leaves its band and comes back by itself, so you see what the row is for. */
  let shownHow = false, demo = 0;
  const hands = () => { shownHow = true; demo = 0; };
  for (const l of lanes) for (const e of ['pointerdown', 'keydown']) l.input.addEventListener(e, hands);
  function show1(ts) {
    if (!shownHow && !demo && p > 5.2 && p < 5.9) demo = ts;
    if (!demo) return;
    const t = (ts - demo) / 1000 - .9, v = t < 0 ? 71 : t < 1.1 ? mix(71, 49, io(t / 1.1)) : t < 3.3 ? 49 : mix(49, 71, io(clamp((t - 3.3) / 1.1))), done = t > 4.4 || p < 5.05 || p > 6.02;
    const to = done ? 71 : Math.round(v); if (+lanes[0].input.value !== to) { lanes[0].input.value = to; read(); }
    if (done) hands();
  }

  /* Theme: switching it moves the sun, not just the colours. */
  let night = root.dataset.theme === 'dark' ? 1 : 0;
  $('.look').addEventListener('click', () => { const d = root.dataset.theme === 'dark' ? 'light' : 'dark'; root.dataset.theme = d; try { localStorage.setItem('aera-look', d); } catch {} dirty = true; });

  let held = false, p = 0, dirty = true, mx = 0, my = 0, px = 0, py = 0, last = 0, born = performance.now(), lastPaint = 0;
  /* Scroll is time, but not evenly: the drawn parts run faster than the parts you read. */
  const MAP = [[0, 0], [.06, .1], [.62, 1.6], [1.4, 3.7], [1.78, 3.92], [2.18, 5.1], [2.63, 6.1], [3.33, 8.0], [3.5, 8.3]].map(([v, b]) => [v * (innerWidth <= 760 ? .81 : 1), b]);
  const along = (v, i, o) => { for (let k = 1; k < MAP.length; k++) if (v <= MAP[k][i] || k === MAP.length - 1) return mix(MAP[k - 1][o], MAP[k][o], seg(v, MAP[k - 1][i], MAP[k][i])); };
  const beat = s => along(s, 0, 1), spot = v => story.offsetTop + along(v, 1, 0) * H;
  const goal = () => beat(clamp((scrollY - story.offsetTop) / H, 0, 4.2));
  const REST = [0, 3.8, 5.6, 8.2];
  const show = (el, o, y = 0) => { const on = o > .01; el.classList.toggle('on', on); if (on) { el.style.opacity = o; el.style.transform = y ? `translateY(${y}px)` : ''; } };
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / W - .5; my = e.clientY / H - .5; } }, { passive: true });
  addEventListener('resize', size); document.fonts?.ready.then(layout);

  function frame(ts) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (ts - last) / 1000 || .016); last = ts;
    if (held || short || document.hidden || scrollY > story.offsetTop + story.offsetHeight) return;
    let g = goal(); if (calm.matches) g = REST.reduce((a, b) => Math.abs(b - g) < Math.abs(a - g) ? b : a);
    const p0 = p; p = calm.matches ? g : mix(p, g, 1 - Math.exp(-dt * 11)); if (Math.abs(p - g) < .0006) p = g;
    const n0 = night, nt = root.dataset.theme === 'dark' ? 1 : 0; night = calm.matches ? nt : mix(night, nt, 1 - Math.exp(-dt * 2.6)); if (Math.abs(night - nt) < .002) night = nt;
    haze = mix(haze, hazeTo, 1 - Math.exp(-dt * 3)); if (!calm.matches) { px = mix(px, mx, 1 - Math.exp(-dt * 4)); py = mix(py, my, 1 - Math.exp(-dt * 4)); }
    if (!calm.matches) show1(ts);
    let live = p !== p0 || night !== n0 || dirty || Math.abs(haze - hazeTo) > .003 || Math.abs(px - mx) > .002 || ts - born < 2200;
    for (const l of lanes) { const t = toX(l, now[l.key].v), o = now[l.key]; if (Math.abs(o.x - t) > .0005) { o.x = mix(o.x, t, 1 - Math.exp(-dt * 26)); live = true; } }
    if (!live && (calm.matches || ts - lastPaint < 40)) return;
    lastPaint = ts; dirty = false; paint(ts);
  }

  function paint(ts) {
    /* 1. the hour */
    const sunset = io(seg(p, .22, 1.22)), first = seg(p, 2.9, 3.75), rise = io(seg(p, 3.92, 5.0));
    const lift = p < 2 ? 1 - sunset : mix(first * .13, 1, rise), light = lift, dusk = p < 2 ? .18 * (1 - sunset) : mix(first * .10, small ? .14 : .17, rise);
    const t = mix(light, dusk, night) * (p > 4 ? 1 - haze * mix(.30, .25, night) : 1);
    const dark = t < .58; if ((stage.dataset.sky === 'night') !== dark) stage.dataset.sky = dark ? 'night' : 'day', $('.top').dataset.sky = stage.dataset.sky, $('.top').style.setProperty('--paper', '');
    if (p > 6.2 && !back2.hidden) { lanes.forEach(l => l.input.value = ROWS[l.key].v); read(); }
    const work = io(seg(p, 6.1, 6.7)), pan = io(seg(p, .2, 1.4)), pan2 = io(seg(p, 3.95, 5.05));
    const fx = tall ? mix(mix(.52, .60, pan), .30, pan2) + work * .15 : mix(mix(.45, .74, pan), .10, pan2) + work * .62;
    const zoom = 1.035 + .035 * pan + .03 * pan2 + .02 * work, time = ts / 1000;
    const s = { t, mist: .42 + (p > 4 ? haze * .75 : 0) + .15 * (1 - Math.abs(2 * t - 1)), time, zoom, fx, fy: 1, px: px * .022, py: py * .010, deep: night, gloom: p > 4 ? haze : 0 };
    back.draw(s);
    const f = p < 1.15 ? .66 : p > 3.95 && p < 4.75 ? 0 : -1;
    cv.front.style.visibility = f < 0 ? 'hidden' : 'visible'; if (f >= 0) front.draw({ ...s, cut: f });

    /* 2. the phones stand in the meadow, then sink behind the ferns */
    const born2 = (ts - born) / 1000, gap = small ? Math.min(W * .5 - 5 - G.pw * G.side / 2, G.pw * .84) : G.pw * .83, cx = small || upright ? W * .5 : W - G.E - G.pw * .435 - gap, base = small ? Math.max(H * .93, G.words + 16 + G.ph) : H * .915;
    phones.forEach(({ el, k }) => {
      const w = G.pw * (k ? G.side : 1), h = w / .489, up = calm.matches ? 1 : settle(clamp((born2 - .15 - (k ? .16 : 0)) / 1.25)), d = inq(seg(p, .08 + (k ? 0 : .10), .92 + (k ? 0 : .10)));
      const y = base - h - (k ? H * .012 : 0) + (1 - up) * H * .8 + d * H * 1.02;
      el.style.visibility = p < 1.1 && !(k && y > H * .915) ? 'visible' : 'hidden';
      if (p < 1.1) el.style.transform = `translate3d(${cx - w / 2 + k * gap - px * (k ? 9 : 15)}px,${y - py * 6}px,0)`;
    });
    show(beats.hero, 1 - seg(p, .10, .42), -seg(p, .10, .42) * 50);

    /* 3. the clock runs back to bedtime, then rides the night */
    const run = clamp(seg(p, 1.62, 3.68)), back1 = io(seg(p, .30, 1.28)), dock = io(seg(p, 1.22, 1.58)), N0 = G.night[0], N3 = G.night[3];
    const nx = N0.x + G.pad + run * (N0.w - G.pad - N0.h / 2), mins = p < 1.6 ? mix(MORNING, BED + 0, back1) : mix(BED, WAKE, run);
    const cOp = Math.min(seg(p, .16, .40), 1 - seg(run, .90, .96));
    clock.style.opacity = cOp; clock.style.visibility = cOp > .01 ? 'visible' : 'hidden';
    if (cOp > .01) {
      clock.style.zIndex = p < 1.2 ? 1 : 4; clock.dataset.sky = night > .5 || p > .735 ? 'night' : 'day'; clock.textContent = hm(mins); const big = Math.min(W * .27, H * .34) / 100, sm = (small ? 22 : 27) / 100, z = mix(big, sm, dock), cw = clock.offsetWidth * z;
      const tx = clamp(nx - cw / 2, G.E, W - G.E - cw), ty = N0.y - (small ? 66 : 62);
      clock.style.transform = `translate(${mix(W / 2 - cw / 2, tx, dock)}px,${mix(H * .36 - big * 50, ty, dock)}px) scale(${z})`;
    }
    const nOp = Math.min(seg(p, 1.42, 1.62), 1 - seg(p, 3.92, 4.12));
    needle.style.opacity = nOp * .9; needle.style.height = N3.y + N3.h - N0.y + 26 + 'px'; needle.style.transform = `translate(${nx}px,${N0.y - 26}px)`;

    /* 4. four lanes: stages by night, readings by morning */
    const morph = io(seg(p, 4.18, 4.85)), inn = seg(p, 1.30, 1.60), a = at(run), dayText = seg(p, 4.72, 4.95), nightText = 1 - seg(p, 3.95, 4.15);
    lanes.forEach((l, i) => {
      const A = G.night[i], B = G.day[i], C = G.work, wk = i ? 0 : work, x = mix(mix(A.x, B.x, morph), C.x, wk), y = mix(mix(A.y, B.y, morph), C.y, wk), w = mix(mix(A.w, B.w, morph), C.w, wk), h = mix(mix(A.h, B.h, morph), C.h, wk);
      const op = Math.min(seg(p, 1.28 + i * .05, 1.5 + i * .05), i ? 1 - seg(p, 6.08, 6.3) : 1);
      l.el.style.visibility = op > .01 ? 'visible' : 'hidden'; l.el.style.opacity = op; if (op <= .01) return;
      l.el.style.transform = `translate(${x}px,${y}px)`; l.el.style.width = w + 'px'; l.el.style.height = h + 'px'; l.g = { x, y, w, h };
      l.bar.style.setProperty('--day', morph);
      const r = ROWS[l.key], g = settle(seg(p, 4.62 + i * .05, 5.15 + i * .05)); let bx = 1 / 3, bw = 1 / 3, bo = g;
      if (!i && work > 0) { const q = settle(seg(p, 7.34, 7.75)), S = workX(MID), hw = (workX(MID + SWING) - S) * q, k = clamp(seg(p, 6.1, 6.35)); if (p < 6.35) { bo = g * (1 - k); } else { bx = S - hw; bw = hw * 2; bo = 1; } }
      l.band.style.left = bx * 100 + '%'; l.band.style.right = 'auto'; l.band.style.width = bw * 100 + '%'; l.band.style.transform = i || work <= 0 ? `scaleX(${bo})` : ''; l.band.style.opacity = bo > .01 ? 1 : 0;
      l.n.style.opacity = l.nv.style.opacity = nightText * inn; l.nv.textContent = dur(a.run[1 + i]);
      const dt2 = Math.min(dayText, 1 - seg(p, 6.05, 6.2)); l.label.style.opacity = l.out.style.opacity = dt2; l.input.style.visibility = dt2 > .5 ? 'visible' : 'hidden';
    });

    /* 5. the sleep line is drawn as the night runs, and sets behind the hills at dawn */
    ink.setTransform(dpr, 0, 0, dpr, 0, 0); ink.clearRect(0, 0, W, H);
    const sink = inq(seg(p, 3.98, 4.62));
    if (p > 1.6 && p < 4.7) {
      const X = x => N0.x + G.pad + x * (N0.w - G.pad - N0.h / 2), Y = y => mix(N0.y + N0.h / 2, N3.y + N3.h / 2, y / 3) + sink * H * .46, lw = small ? 6 : Math.min(13, H * .0145);
      ink.lineCap = ink.lineJoin = 'round'; ink.lineWidth = lw;
      let px0 = X(LINE[0][0]), py0 = Y(LINE[0][1]);
      const seg2 = (x, y, yy) => { ink.strokeStyle = tone(yy); ink.beginPath(); ink.moveTo(px0, py0); ink.lineTo(x, y); ink.stroke(); px0 = x; py0 = y; };
      for (let i = 1; i <= a.i; i++) seg2(X(LINE[i][0]), Y(LINE[i][1]), (LINE[i][1] + LINE[i - 1][1]) / 2);
      if (run > 0) seg2(X(run), Y(a.y), a.y);
      ink.fillStyle = LANES[0]; for (const w of WAKINGS) if (run > w) { ink.beginPath(); ink.arc(X(w), Y(0), lw * .62 * settle(clamp((run - w) * 14)), 0, 7); ink.fill(); }
      if (sink < .02 && run > 0) { ink.fillStyle = '#fff'; ink.beginPath(); ink.arc(X(run), Y(a.y), lw * .92, 0, 7); ink.fill(); ink.fillStyle = tone(a.y); ink.beginPath(); ink.arc(X(run), Y(a.y), lw * .56, 0, 7); ink.fill(); }
    }
    show(beats.night, Math.min(seg(p, 1.45, 1.7), 1 - seg(p, 3.92, 4.12)), (1 - out(seg(p, 1.45, 1.7))) * 26);
    sum.innerHTML = big(a.run[2] + a.run[3] + a.run[4]); score.style.opacity = owe.style.opacity = seg(p, 3.62, 3.72); if (!small) owe.style.transform = `translate(${N3.x}px,${N3.y + N3.h + Math.min(76, H * .085)}px)`; needle.style.opacity = nOp * .9 * (1 - seg(run, .97, 1));
    ends[0].style.transform = `translate(${small ? N3.x + G.pad - 8 : N3.x}px,${N3.y + N3.h + 18}px)`; ends[1].style.transform = `translate(${N3.x + N3.w}px,${N3.y + N3.h + 18}px) translateX(-100%)`;

    /* 6. the night leaves four readings; each one flies to its row */
    const X1 = N0.x + N0.w - N0.h / 2, Y1 = mix(N0.y + N0.h / 2, N3.y + N3.h / 2, LINE.at(-1)[1] / 3), D = small ? 20 : 24;
    pearls.forEach((e, i) => {
      const l = lanes[i], f = seg(p, 4.0 + i * .07, 4.78 + i * .07), on = p > 3.98 && p < (i ? 6.3 : 9); e.style.visibility = on ? 'visible' : 'hidden'; if (!on || !l.g) return;
      const k = io(f), wk = i ? 0 : work, tx = l.g.x + l.g.w * mix(now[l.key].x, workX(now[l.key].v), wk), ty = l.g.y + l.g.h / 2, r = D * mix(.6, 1, k) * (wk ? 1 + .25 * wk : 1);
      e.style.width = e.style.height = r + 'px'; e.style.opacity = i ? 1 - seg(p, 6.08, 6.3) : 1;
      e.style.transform = `translate(${mix(X1, tx, k) - r / 2}px,${mix(Y1, ty, k) - r / 2 - Math.sin(k * Math.PI) * H * .10}px)`;
    });
    show(beats.morning, Math.min(seg(p, 4.75, 5.0), 1 - seg(p, 6.02, 6.2)), (1 - out(seg(p, 4.75, 5.0))) * 26);

    /* 7. the work: fourteen nights, their middle, their swing */
    const L = lanes[0].g, DD = small ? 15 : 27, piles = small && L ? pile(L.w, DD) : null, lift2 = piles ? Math.max(...piles) * DD * .94 : 0;
    dots.forEach(({ e, v, i, x0 }) => {
      const f = seg(p, 6.45 + i * .028, 6.72 + i * .028), on = f > 0 && L; e.style.visibility = on ? 'visible' : 'hidden'; if (!on) return;
      const x = L.x + L.w * workX(v), y = L.y + L.h / 2 - (piles ? piles[i] * DD * .94 : 0), drop = f < .72 ? (f / .72) ** 2 : 1 - Math.sin((f - .72) / .28 * Math.PI) * .045;
      const m = seg(p, 7.0, 7.2), isMid = Math.abs(v - MID) < 1, r = DD * (isMid ? 1 + .28 * settle(m) : 1 - .12 * m);
      e.style.width = e.style.height = r + 'px'; e.style.opacity = Math.min(1, f * 5) * (isMid ? 1 : 1 - .30 * m);
      e.style.background = isMid && m > .1 ? 'var(--pine)' : ''; e.style.transform = `translate(${mix(mix(x, W * (.1 + .8 * x0), .35), x, Math.min(1, drop)) - r / 2}px,${mix(H * (small ? .36 : .33) + (i % 4) * H * .025, y, drop) - r / 2}px) scale(${settle(clamp(f * 5))})`;
    });
    show(beats.work, seg(p, 6.25, 6.5), (1 - out(seg(p, 6.25, 6.5))) * 26);
    [6.45, 7.0, 7.34].forEach((b, i) => { const o = seg(p, b, b + .18); steps[i].style.opacity = .22 + .78 * o; });
    const uo = seg(p, 7.55, 7.75), C = G.work; usual.style.opacity = uo;
    usual.style.transform = `translate(${small ? C.x : C.x + C.w * workX(MID)}px,${C.y + C.h + (small ? 50 : 28)}px)${small ? '' : ' translateX(-50%)'}`;
    note.style.opacity = uo; note.style.transform = `translate(${small ? C.x : C.x + C.w * workX(MID)}px,${C.y + C.h + (small ? (H < 600 ? 112 : 142) : 122)}px)${small ? '' : ' translateX(-50%)'}`;
    /* the sum itself, written on the lane */
    const at0 = C.x + C.w * workX(MID), sw = C.w * (workX(MID + SWING) - workX(MID)), up = C.y - (small ? 32 + lift2 : 52), ox = [at0, at0 - sw * .5, at0 + sw * .5, C.x + C.w * workX(71)], low = !small && W < 1280;
    marks[1].style.setProperty('--sw', sw - 10 + 'px'); marks[2].style.setProperty('--sw', sw - 10 + 'px');
    marks.forEach((e, i) => { const o = seg(p, [7.06, 7.42, 7.42, 7.86][i], [7.22, 7.58, 7.58, 8.0][i]); e.style.opacity = o; e.style.transform = `translate(${ox[i]}px,${(!small ? up - (low && i % 3 === 0 ? 34 : 0) : i === 3 ? up - 32 : i ? C.y + C.h + 12 : up) + (1 - out(o)) * 12}px) translateX(-50%)`; });
    if (p > 5.12 && p < 6 && !calm.matches) pearls[0].classList.add('nudge');
    pearls[0].style.opacity = work > 0 ? Math.max(1 - seg(p, 6.1, 6.3), seg(p, 7.7, 7.9)) : 1;
  }
  /* on a narrow screen, nights that would touch are piled up instead of chained */
  let pileW = 0, pileK = [];
  function pile(w, d) {
    if (w === pileW) return pileK; pileW = w; pileK = []; const put = [];
    [...dots].sort((a, b) => Math.abs(a.v - MID) - Math.abs(b.v - MID)).forEach(o => { const x = w * workX(o.v); let k = 0; while (put.some(q => q.k === k && Math.abs(q.x - x) < d * 1.45)) k++; put.push({ x, k }); pileK[o.i] = k; });
    return pileK;
  }
  const workX = v => small ? clamp((v - 53.5) / 23, .03, .97) : clamp((v - 49) / 31, .02, .98);
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), RGB = LANES.map(hex);
  const tone = y => { const a = Math.min(2, y | 0), f = y - a; return `rgb(${RGB[a].map((v, k) => mix(v, RGB[a + 1][k], f) | 0).join()})`; };
  /* The button plays the page by itself; any touch, wheel or key hands it back. */
  let playing = 0;
  const stop = () => { playing = 0; };
  for (const e of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(e, stop, { passive: true });
  $('.rewind').addEventListener('click', () => {
    if (calm.matches) return scrollTo(0, spot(3.8));
    const me = playing = Math.random(), LEGS = [[0, 1.6, 3600], [1.6, 3.8, 6200], [3.8, 5.5, 4200]]; let k = 0, t0 = performance.now();
    (function go(t) { if (playing !== me) return; const [a, b, d] = LEGS[k], f = clamp((t - t0) / d); scrollTo(0, spot(mix(a, b, k === 1 ? f : io(f)))); if (f >= 1) { t0 = t + (k ? 500 : 0); if (++k === LEGS.length) return stop(); } requestAnimationFrame(go); })(t0);
  });

  read(); size(); p = goal(); requestAnimationFrame(frame);
  window.__day = { ROWS, read, lanes, spot, go: v => { scrollTo(0, spot(v)); p = v; dirty = true; born = -1e4; }, get p() { return p; },
    /* one exact frame, for filming */
    still(v, sec, hrv = 71) { if (!held) { held = true; born = 0; } p = v; scrollTo(0, spot(v)); if (+lanes[0].input.value !== hrv) { lanes[0].input.value = hrv; read(); } now.hrv.x = toX(lanes[0], hrv); for (const l of lanes.slice(1)) now[l.key].x = toX(l, now[l.key].v); haze = mix(haze, hazeTo, .12); paint(sec * 1000); } };
}
start();
