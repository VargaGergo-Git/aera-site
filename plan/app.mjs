import { editor } from './map.mjs';
import { GROUND_VERSION } from './ground.mjs';
import { along, pace, reversedPoints, routeMinutes, separation } from './profile.mjs';
import { encodeLink, decodeLink, gpx, joinLegs, linkPoint, MAX_POINTS } from './planner.mjs';
import { qrSvg } from './qr.mjs';

const $ = id => document.getElementById(id);
const words = JSON.parse($('planner-copy').textContent);
const lang = document.documentElement.lang;
const touch = matchMedia('(pointer:coarse)').matches;
const phone = touch && (() => {
  try { return navigator.canShare?.({ files: [new File(['x'], 'route.gpx', { type:'application/gpx+xml' })] }); }
  catch { return false; }
})();
const link = decodeLink(location.hash);
for (const a of document.querySelectorAll('.language a')) {
  if (location.hash === '#suggest') a.hash = 'suggest';
  else if (!link) a.search = '?draw=1';
}
const blank = sport => ({ sport, shape:'one', laps:1, ground:'any', bike:'road', suggested:false, points:[], version:'' });
let plan = blank(link?.sport || 'run'), line, profile, panel = '', selection = null, action = '';
let pencil = false, moving = false, pending = null, id = 0, messageTimer, worker, angle = 0;
const past = [], future = [];
const placeNames = new WeakMap();
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
$('units').value = lang === 'en' && navigator.language === 'en-US' && zone.startsWith('America/') ? 'mi' : 'km';
const imperial = () => $('units').value === 'mi';
const number = (n, decimals = 0) => n.toLocaleString(lang, { useGrouping:false, minimumFractionDigits:decimals, maximumFractionDigits:decimals });
const metres = m => number(imperial() ? m / .3048 : m) + (imperial() ? ' ft' : ' m');
const distance = m => m < (imperial() ? 160.9344 : 1000) ? metres(Math.round(m / 10) * 10) :
  number(m / (imperial() ? 1609.344 : 1000), 1) + (imperial() ? ' mi' : ' km');
function duration(minutes) {
  const m = Math.round(minutes), h = Math.floor(m / 60);
  const unit = (value, name) => value.toLocaleString(lang, { style:'unit', unit:name, unitDisplay:'short' });
  if (lang !== 'en') return [h && unit(h, 'hour'), (m % 60 || !h) && unit(m % 60, 'minute')].filter(Boolean).join(' ');
  return [h && number(h) + ' h', (m % 60 || !h) && number(m % 60) + ' min'].filter(Boolean).join(' ');
}
const laps = () => plan.shape === 'loop' ? plan.laps : 1;
const total = () => line.rounded * laps();
const text = (element, value) => { if (element.textContent !== value) element.textContent = value; };
const show = (name, visible) => { $(name).hidden = !visible; };
const expanded = (name, active) => $(name).setAttribute('aria-expanded', String(active));

function notice(message = '', error = false, busy = false) {
  clearTimeout(messageTimer);
  const el = $('status');
  el.textContent = message;
  el.className = busy ? 'busy' : error ? 'error' : '';
  el.hidden = !message;
  if (message && !busy) messageTimer = setTimeout(() => { el.hidden = true; }, error ? 5100 : 3000);
}

const map = editor(link?.points[0], words, {
  error: message => notice(message, true), select,
  place: (p, insert) => place([p], insert),
  move: (i, p) => {
    const points = plan.points.slice();
    points[i] = p;
    edit(points);
  },
  stroke: points => {
    const last = plan.points.at(-1), first = points[0];
    if (last && separation(first, last) <= 30) points.shift();
    if (points.length) place(points);
  },
  located: () => notice(words.you),
});

function address() {
  const hash = plan.points.length ? '#' + encodeLink({ ...plan, name:$('name').value.trim() }) : '';
  history.replaceState(null, '', location.pathname + location.search + hash);
  for (const a of document.querySelectorAll('.language a')) {
    a.search = hash ? '' : '?draw=1';
    a.hash = hash;
  }
}
function pinned() { return line ? plan.points.map((_, i) => along(line, line.stops[i])) : plan.points; }
function popover(key) {
  for (const [button, menu] of [['sport','sports'], ['layers','layers-list']]) {
    const open = button === key && $(menu).hidden;
    show(menu, open);
    expanded(button, open);
    if (open) $(menu).querySelector('input:checked,select,input')?.focus({ preventScroll:true });
  }
}
function select(index) {
  if (pending) return;
  selection = selection === index ? null : index;
  action = '';
  panel = '';
  moving = false;
  render();
}
function resetPanel() {
  panel = '';
  action = '';
  moving = false;
  selection = null;
  $('query').value = '';
  $('query').blur();
  closeMatches();
}
function changePanel(next) {
  const open = panel !== next;
  resetPanel();
  panel = open ? next : '';
  render();
  if (open && next === 'search') $('query').focus();
}

function render() {
  const chosen = selection !== null, valid = !!line, before = !valid && !chosen;
  const asking = panel === 'ask', options = panel === 'options', editing = !chosen && !panel;
  const sports = $('s-' + plan.sport);
  sports.checked = true;
  $('sport').firstElementChild.replaceChildren(sports.labels[0].querySelector('svg').cloneNode(true));
  $('sport').title = sports.labels[0].textContent.trim();
  $('undo').disabled = !past.length || !!pending;
  $('redo').disabled = !future.length || !!pending;
  $('draw').setAttribute('aria-pressed', String(pencil));
  $('deck').setAttribute('aria-busy', String(!!pending));
  show('fit', valid);
  show('find', valid);
  show('origin', before && !asking);
  const start = plan.points[0];
  let name = start ? words.startingAt.replace(/%(1\$)?@/, () => placeNames.get(start) || words.customStart) : words.from;
  $('from').title = start ? start.slice().reverse().map(v => number(v, 4)).join(', ') : '';
  if (moving) name = words.setStart;
  if (pencil) name = words.pencil;
  text($('from'), name);
  show('change', !moving);
  show('lookup', (!valid && !asking && !chosen) || panel === 'search' || moving);
  show('pull', valid && !chosen);
  expanded('pull', panel === 'grown');
  show('figures', valid && !chosen && !asking);
  show('chosen', chosen);
  if (chosen) text($('point-name'), selection ? words.point + ' ' + selection : words.startLabel);
  show('profile', valid && !chosen && (editing || panel === 'grown'));
  $('profile').classList.toggle('grown', panel === 'grown');
  show('departure', panel === 'time');
  expanded('time', panel === 'time');
  show('options', options || asking);
  show('request', asking);
  show('shape', !asking);
  show('rounds', !asking && plan.shape === 'loop');
  show('ground', plan.sport !== 'ride');
  show('bike', plan.sport === 'ride');
  show('edits', !asking);
  $('name').parentElement.hidden = asking;
  for (const field of ['ground','bike','laps','shape']) {
    for (const button of $(field).children) button.setAttribute('aria-pressed', String(button.dataset.value === String(plan[field])));
  }
  show('more', valid && !chosen && !asking);
  expanded('more', options);
  show('send', valid && !asking && !chosen);
  show('download', valid && !asking && !chosen);
  show('suggest', asking || (!valid && !chosen));
  show('close', asking || !valid || panel === 'search' || !!pending);
  show('foot', !chosen || !!pending);
  for (const key of ['send','download','suggest','more','shorter','clear']) $(key).disabled = !!pending;
  $('reverse').disabled = !options || !valid || !!pending || !reversedPoints(plan, line);
  map.select(selection);
  map.scrub();
  if (valid) { figures(); chart(); }
}

function restore() {
  map.update(pinned(), line, profile?.profile);
  render();
}
function commit(next, result, mode) {
  if (mode === 'undo') { future.push(plan); past.pop(); }
  else if (mode === 'redo') { past.push(plan); future.pop(); }
  else if (mode !== 'load') {
    if (plan.points.length || next.points.length) {
      past.push(plan);
      if (past.length > 100) past.shift();
    }
    future.length = 0;
  }
  plan = { ...next, points: result?.points || next.points, version:result?.version || next.version };
  line = result?.line;
  profile = result?.profile;
  pending = null;
  notice();
  if (mode !== 'option' || (selection !== null && line)) resetPanel();
  restore();
  address();
  if (['load','suggest','shorter','fit'].includes(mode) && line) map.fit();
  if (mode === 'load' && phone && line) notice(words.fromLink);
  if (line && plan.version !== GROUND_VERSION) notice('OpenFreeMap');
  if (plan.points.length === 1 && !panel && mode !== 'undo') notice(words[touch ? 'nextTouch' : 'next']);
}
function cancel() {
  worker?.terminate();
  worker = null;
  id++;
  pending = null;
  resetPanel();
  notice();
  restore();
}
function request(next, mode, ask) {
  if (pending) return;
  if (next.points.length > MAX_POINTS) return notice(words.full, true);
  id++;
  if (next.points.length < 2 && !ask) return commit(next, null, mode);
  pending = next;
  notice(ask ? words.suggesting : words.finding, false, true);
  render();
  if (!line && !ask) map.update(next.points, null);
  const sequence = id;
  worker ||= new Worker(new URL('./solve.mjs', import.meta.url), { type:'module' });
  worker.onmessage = ({ data }) => {
    if (data.id !== sequence || sequence !== id) return;
    if (data.error) {
      pending = null;
      restore();
      notice(words[data.error] || words.offline, true);
    } else if (data.result) commit(next, data.result, mode);
    else {
      profile = data.profile;
      map.update(pinned(), line, profile?.profile);
      render();
    }
  };
  worker.onerror = () => { cancel(); notice(words.offline, true); };
  worker.postMessage({ id, plan: next, ask, previous:mode === 'shorter' ? line : undefined });
}
function edit(points) {
  const next = { ...plan, points, legacy:false, suggested:false };
  if (points.length < 2) { next.shape = 'one'; next.laps = 1; }
  if (!points.length) next.version = '';
  request(next);
}
function place(newPoints, insert = null) {
  if (pending) return;
  const points = plan.points.slice();
  if (moving || action === 'move') points.splice(moving ? 0 : selection, 1, ...newPoints);
  else if (action === 'after') points.splice(selection + 1, 0, ...newPoints);
  else if (insert > 0) points.splice(plan.shape === 'back' && insert >= points.length ? 2 * points.length - 1 - insert : insert, 0, ...newPoints);
  else points.push(...newPoints);
  edit(points);
}

const lengths = {
  run:{distance:[3,5,8,10,15,21.1,30,42.2], time:[20,30,40,50,60,90,120]},
  ride:{distance:[10,20,30,50,80,100], time:[30,60,90,120,180]},
  walk:{time:[15,20,30,45,60,90,120]},
  hike:{time:[60,90,120,180,240,360]},
};
function lengthPicker(reset) {
  const table = lengths[plan.sport], unit = $('unit'), select = $('length');
  const previous = Number(select.value);
  if (reset) unit.value = table.distance ? 'distance' : 'time';
  unit.querySelector('[value=distance]').disabled = !table.distance;
  const byTime = unit.value === 'time';
  const wanted = reset ? ({run:5,ride:20,walk:45,hike:90})[plan.sport] :
    previous * (byTime ? pace[plan.sport] : 1 / pace[plan.sport]);
  const values = table[unit.value];
  select.replaceChildren(...values.map(v => new Option(byTime ? duration(v) : distance(v * 1000), v)));
  select.value = values.reduce((a, b) => Math.abs(a - wanted) < Math.abs(b - wanted) ? a : b);
}
$('unit').onchange = () => lengthPicker(false);
$('suggest').onclick = () => {
  if (panel !== 'ask') {
    lengthPicker(true);
    changePanel('ask');
    return;
  }
  const points = [plan.points[0] || map.centre()];
  request({ ...plan, points, shape:'loop', laps:1, suggested:true, legacy:false }, 'suggest',
    { unit:$('unit').value, target:Number($('length').value), angle });
  angle += Math.PI / 4;
};
$('undo').onclick = () => { if (past.length) request(past.at(-1), 'undo'); };
$('redo').onclick = () => { if (future.length) request(future.at(-1), 'redo'); };
$('clear').onclick = () => { $('name').value = ''; $('leave').value = ''; request(blank(plan.sport)); };
$('close').onclick = () => {
  if (pending) cancel();
  else if (panel || selection !== null || moving) { resetPanel(); render(); }
  else if (plan.points.length) $('clear').click();
  else location.assign(document.querySelector('.brand').href);
};
$('sport').onclick = () => popover('sport');
$('layers').onclick = () => popover('layers');
document.addEventListener('pointerdown', e => {
  if (!e.target.closest('.tools')) popover();
  if (!e.target.closest('#lookup')) closeMatches();
});
document.querySelector('.skip').onclick = () => { popover('sport'); $('s-' + plan.sport).focus(); };
document.querySelectorAll('input[name=sport]').forEach(input => input.onchange = () => {
  popover();
  if (pending) return restore();
  request({ ...plan, sport:input.value, ground:'any', bike:'road', suggested:false }, 'option');
  if (panel === 'ask') lengthPicker(true);
});
$('draw').onclick = () => {
  pencil = !pencil;
  resetPanel();
  map.draw(pencil);
  render();
  notice(pencil ? words.pencil : '');
};
$('find').onclick = () => changePanel('search');
$('change').onclick = () => { moving = true; render(); notice(words.setStart); };
$('done').onclick = () => { resetPanel(); render(); notice(); };
$('move').onclick = () => { action = 'move'; notice(words.move); };
$('after').onclick = () => { action = 'after'; notice(words.add); };
$('remove').onclick = () => edit(plan.points.filter((_, i) => i !== selection));
$('more').onclick = () => changePanel('options');
$('reverse').onclick = () => {
  const points = reversedPoints(plan, line);
  if (points) request({ ...plan, points }, 'option');
};
$('shorter').onclick = () => request({ ...plan, suggested:false }, 'shorter');
for (const field of ['ground','bike','shape','laps']) {
  for (const button of $(field).children) button.onclick = () => {
    const value = field === 'laps' ? Number(button.dataset.value) : button.dataset.value;
    if (value === plan[field]) return;
    const next = { ...plan, [field]:value };
    if (next.shape !== 'loop') next.laps = 1;
    request(next, 'option');
  };
}
$('units').onchange = () => {
  if (panel === 'ask' && $('unit').value === 'distance') {
    for (const option of $('length').options) option.text = distance(Number(option.value) * 1000);
  }
  render();
};

const viewport = window.visualViewport;
if (viewport) {
  const fitKeyboard = () => {
    const mapBox = $('map').getBoundingClientRect();
    const bottom = viewport.offsetTop + viewport.height;
    const overlap = mapBox.bottom - bottom;
    const deck = $('deck');
    const raised = viewport.scale === 1 && overlap > 90;
    deck.classList.toggle('keyboard', raised);
    if (raised) {
      const top = Math.max(viewport.offsetTop, mapBox.top);
      deck.style.setProperty('--inset', top - mapBox.top + 12 + 'px');
      deck.style.setProperty('--lift', overlap + 12 + 'px');
      deck.style.setProperty('--room', bottom - top - 24 + 'px');
    }
  };
  viewport.addEventListener('resize', fitKeyboard);
  viewport.addEventListener('scroll', fitKeyboard);
}

const field = $('query');
function closeMatches() {
  show('results', false);
  field.setAttribute('aria-expanded', 'false');
  field.removeAttribute('aria-activedescendant');
}
function highlight(button) {
  $('results').querySelector('[aria-selected=true]')?.setAttribute('aria-selected', 'false');
  button.setAttribute('aria-selected', 'true');
  field.setAttribute('aria-activedescendant', button.id);
  button.scrollIntoView({ block:'nearest' });
}
function showMatches(query, matches, searching = false) {
  const results = $('results');
  const active = $(field.getAttribute('aria-activedescendant'))?.dataset.point;
  results.replaceChildren();
  if (!query) return closeMatches();
  field.removeAttribute('aria-activedescendant');
  field.setAttribute('aria-expanded', 'true');
  show('results', true);
  if (!matches.length) {
    const p = document.createElement('p');
    if (searching) p.className = 'busy';
    else p.textContent = words.emptySearch.replace(/%(1\$)?@/, () => query);
    results.appendChild(p);
  }
  for (const [name, position, area] of matches) {
    const button = document.createElement('button');
    button.textContent = name;
    button.id = 'place-' + results.childElementCount;
    button.tabIndex = -1;
    button.setAttribute('role', 'option');
    button.setAttribute('aria-selected', 'false');
    button.dataset.point = position.join(',');
    button.onmousedown = e => e.preventDefault();
    button.onclick = () => {
      map.focus(position);
      field.value = '';
      field.blur();
      closeMatches();
      if (area) return notice(words[touch ? 'startTouch' : 'start']);
      const point = linkPoint(position);
      placeNames.set(point, name);
      place([point]);
    };
    results.appendChild(button);
    if (active === button.dataset.point) highlight(button);
  }
}
let sights;
function search() {
  const query = $('query').value.trim();
  const local = map.search(query);
  const lookUp = /\p{L}/u.test(query) && local.length < 8;
  showMatches(query, local, lookUp);
  if (!lookUp) return;
  if (!sights) {
    sights = new Worker(new URL('./sights.mjs', import.meta.url), { type:'module' });
    sights.onmessage = ({ data }) => {
      if (data.query !== $('query').value.trim() || $('results').hidden) return;
      const current = map.search(data.query);
      const extra = data.matches.filter(([name]) => !current.some(([label]) => name === label));
      showMatches(data.query, [...current, ...extra].slice(0, 8));
    };
  }
  sights.postMessage(query);
}
field.oninput = () => {
  field.removeAttribute('aria-activedescendant');
  search();
};
field.onfocus = search;
field.onkeydown = e => {
  if (e.isComposing || $('results').hidden) return;
  if (e.key === 'Escape' || e.key === 'Tab') {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
    }
    return closeMatches();
  }
  const choices = [...$('results').querySelectorAll('button')];
  if (!choices.length) return;
  const selected = choices.findIndex(button => button.getAttribute('aria-selected') === 'true');
  if (e.key === 'Enter') {
    e.preventDefault();
    choices[Math.max(0, selected)].click();
  }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const next = e.key === 'ArrowDown' ? selected + 1 : selected < 0 ? -1 : selected - 1;
    highlight(choices[(next + choices.length) % choices.length]);
  }
};
document.addEventListener('keydown', e => {
  if (e.isComposing || document.querySelector('dialog[open]')) return;
  if (e.key === 'Escape') {
    popover();
    if (pencil) $('draw').click();
    if (pending) cancel();
    else { resetPanel(); notice(); render(); }
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.target.matches('input,select')) {
    e.preventDefault();
    $(e.shiftKey ? 'redo' : 'undo').click();
  }
});

function clock(minutes) {
  const d = new Date();
  const leave = $('leave').value;
  if (leave) {
    const [h,m] = leave.split(':').map(Number);
    d.setHours(h, m, 0, 0);
  }
  d.setTime(d.getTime() + minutes * 60000);
  return d.toLocaleTimeString(lang, {hour:'numeric',minute:'2-digit'});
}
function interpolated(row, d) {
  const p = Math.min(row.length - 1, d / 25), i = Math.floor(p);
  return row[i] + ((row[i + 1] ?? row[i]) - row[i]) * (p - i);
}
function figures(fraction = null) {
  const minutes = routeMinutes(line, plan.sport, profile, laps(), fraction ?? 1);
  const height = profile?.gain;
  const dominant = line.trail >= line.metres * .7 ? [line.trail, words.trails] : line.paved >= line.metres * .7 ? [line.paved, words.paved] : null;
  const label = laps() > 1 ? laps() + ' · ' + words.laps : dominant ? number(100 * dominant[0] / line.metres) + '% ' + dominant[1] : words.distance;
  function figure(key, value, caption) {
    text($(key).querySelector('b'), value);
    text($(key).querySelector('span'), caption);
  }
  if (fraction === null) {
    figure('distance', distance(total()), label);
    figure('time', (profile ? '' : '≈ ') + duration(minutes), $('leave').value ? clock(0) : words.time);
    figure('elevation', height != null ? metres(height * laps()) : '—', profile === null ? words.none : words.elevation);
  } else {
    const round = Math.min(laps() - 1, Math.floor(fraction * laps()));
    const m = (fraction * laps() - round) * line.metres;
    figure('distance', distance(total() * fraction), words.in);
    figure('time', clock(minutes), words.there);
    figure('elevation', profile ? metres(interpolated(profile.profile, m)) : '—', words.elevation);
    map.scrub(along(line, m));
    $('scrub').setAttribute('aria-valuetext', [$('dist'), $('time').firstElementChild, $('elevation').firstElementChild].map(el => el.textContent).join(', '));
  }
}
function chart(fraction = null) {
  if ($('profile').hidden) return;
  const svg = $('chart'), row = profile?.profile;
  const low = row ? Math.min(...row) : 0, high = row ? Math.max(...row) : 0;
  const gentle = !row || profile.gain < 10 || high - low < 15;
  $('profile').classList.toggle('gentle', gentle);
  const width = svg.clientWidth, height = svg.clientHeight;
  if (!width || !height) return;
  svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
  if (!row) {
    svg.replaceChildren();
    show('key', false);
    show('scrub', false);
    show('profile', profile !== null);
    return;
  }
  show('scrub', true);
  const span = Math.max(1, high - low, gentle ? 35 : 0);
  const y = h => height / 2 - (h - (high + low) / 2) / span * (height - 15);
  const dy = m => y(interpolated(row, m));
  const x = (n, m) => (n + m / line.metres) / laps() * width;
  const shape = [];
  for (let n = 0; n < laps(); n++) {
    for (let j = 0; j < row.length; j++) shape.push(x(n, j * 25).toFixed(2) + ',' + y(row[j]).toFixed(2));
    shape.push(x(n, line.metres).toFixed(2) + ',' + y(row.at(-1)).toFixed(2));
  }
  let drawing = '<defs><linearGradient id="hill-fill" x2="0" y2="1"><stop stop-color="var(--marker)" stop-opacity=".28"/><stop offset="1" stop-color="var(--marker)" stop-opacity="0"/></linearGradient></defs>';
  drawing += '<path d="M0 ' + height + ' L' + shape.join(' ') + ' L' + width + ' ' + height + 'Z" fill="url(#hill-fill)" stroke="none"/>';
  drawing += '<polyline points="' + shape.join(' ') + '" stroke="var(--marker)" stroke-width="2.8"/>';
  for (let n = 0; n < laps(); n++) {
    for (let j = 0; j < plan.points.length; j++) {
      const m = line.stops[j], left = x(n, m);
      if (j === 0 && n > 0) continue;
      drawing += '<circle cx="' + left + '" cy="' + dy(m) + '" r="4" fill="' + (j ? 'var(--glass)' : '#168642') + '" stroke="' + (j ? 'var(--casing)' : 'white') + '" stroke-width="1.6"/>';
    }
  }
  if (fraction !== null) {
    const section = fraction * laps();
    drawing += '<path d="M' + (width * fraction) + ' 0v' + height + '" stroke="currentColor" stroke-width="1.2"/>';
    drawing += '<circle cx="' + (fraction * width) + '" cy="' + dy((section === laps() ? 1 : section % 1) * line.metres) + '" r="5" fill="var(--marker)" stroke="white"/>';
  }
  svg.innerHTML = drawing;
  const open = panel === 'grown';
  show('key', open);
  if (open) $('key').replaceChildren(...[metres(low), distance(total()), metres(high)].map(value => {
    const label = document.createElement('span'); label.textContent = value; return label;
  }));
}
new ResizeObserver(() => { if (line) chart(); }).observe($('chart'));
const grow = () => changePanel(panel === 'options' || panel === 'time' ? '' : 'grown');
$('distance').onclick = $('elevation').onclick = grow;
$('time').onclick = () => changePanel('time');
$('leave').oninput = () => figures();
$('now').onclick = () => { $('leave').value = ''; changePanel('time'); };
let pullAt = 0, pulled = false;
$('pull').onpointerdown = e => { pullAt = e.clientY; pulled = false; $('pull').setPointerCapture(e.pointerId); };
$('pull').onpointerup = e => {
  pulled = Math.abs(e.clientY - pullAt) > 15;
  if (pulled) {
    resetPanel();
    if (e.clientY < pullAt) panel = 'grown';
    render();
  }
};
$('pull').onclick = e => { if (!pulled || !e.detail) grow(); };
$('scrub').oninput = () => {
  const f = $('scrub').valueAsNumber / 1000;
  chart(f);
  figures(f);
};
$('scrub').onpointermove = e => {
  if (e.pointerType === 'mouse' && !e.buttons) {
    $('scrub').value = 1000 * e.offsetX / $('scrub').clientWidth;
    $('scrub').oninput();
  }
};
$('scrub').onpointerleave = $('scrub').onblur = $('scrub').onpointerup = () => {
  if (!line) return;
  chart(); figures(); map.scrub();
};

function course() {
  const name = $('name').value.trim() || $('s-' + plan.sport).labels[0].textContent.trim() + ' ' + distance(total());
  const coords = joinLegs(Array.from({ length:laps() }, () => line));
  return new File([gpx(name, plan.sport, coords)], name.replace(/[\\/:*?"<>|]+/g,'-') + '.gpx', {type:'application/gpx+xml'});
}
function download(file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
if (phone) $('send').querySelector('span').textContent = words.open;
$('send').onclick = async () => {
  if (phone) {
    const file = course();
    try { await navigator.share({ files:[file] }); }
    catch (e) { if (e.name !== 'AbortError') download(file); }
  } else {
    $('qr-code').innerHTML = qrSvg(location.origin + location.pathname + location.hash);
    $('qr').showModal();
  }
};
$('download').onclick = () => download(course());
$('name').oninput = address;
for (const el of document.querySelectorAll('.planner button[aria-label]')) el.title = el.getAttribute('aria-label');
if (link) {
  $('name').value = link.name;
  request(link, 'load');
} else if (location.hash === '#suggest') {
  $('unit').value = 'time';
  lengthPicker(false);
  $('length').value = '30';
  changePanel('ask');
} else render();
