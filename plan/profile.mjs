import { linkPoint, project } from './planner.mjs';

export const pace = { run: 6, walk: 12, hike: 12, ride: 3 };
export const terrainURL = (x, y) => '/plan/tiles/terrarium/12/' + x + '/' + y + '.png';
const STEP = 25;
function even(x) {
  return x % 1 === .5 ? 2 * Math.round((x - 1) / 2) : Math.round(x);
}

const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const mix = (a, b, t) => a + (b - a) * t;
const blend = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];

export function along(line, metres) {
  const { coords, cumulative } = line;
  let a = 0, b = coords.length - 1;
  while (b > a + 1) {
    const mid = (a + b) >> 1;
    if (cumulative[mid] < metres) a = mid;
    else b = mid;
  }
  return blend(coords[a], coords[b], clamp((metres - cumulative[a]) / (cumulative[b] - cumulative[a]), 0, 1));
}

export function separation(a, b) {
  return Math.hypot((a[0] - b[0]) * 111320 * Math.cos(a[1] * Math.PI / 180), (a[1] - b[1]) * 111132);
}

export function reversedPoints({ shape, points }, line) {
  if (shape === 'back') return null;
  if (shape !== 'loop') return points.slice().reverse();
  if (points.length > 2) return [points[0], ...points.slice(1).reverse()];
  // Like Room.homeWayMiddle, pin the way home when there is only one waypoint to reverse.
  const from = line.stops[1];
  if (line.metres - from < 100) return null;
  const mid = along(line, (from + line.metres) / 2);
  if (separation(line.coords[0], mid) < 30 || separation(along(line, from), mid) < 30) return null;
  return [points[0], linkPoint(mid), points[1]];
}

// Plane.swift measures a line in a single metre grid anchored at the start.
export function measure(legs) {
  const start = legs[0].coords[0], east = 111320 * Math.cos(start[1] * Math.PI / 180);
  const cumulative = [0], coords = [start], ground = [], stops = [0], town = [];
  let metres = 0, paved = 0, trail = 0;
  for (const leg of legs) {
    for (let j = 1; j < leg.coords.length; j++) {
      const a = coords.at(-1), b = leg.coords[j];
      const length = Math.hypot((b[0] - a[0]) * east, (b[1] - a[1]) * 111132);
      if (!length) continue;
      metres += length;
      coords.push(b);
      cumulative.push(metres);
      ground.push(leg.ground[j - 1]);
      if (['paved', 'streets'].includes(leg.ground[j - 1])) paved += length;
      if (leg.trail?.[j - 1]) trail += length;
      town.push(leg.town?.[j - 1] ?? false);
    }
    stops.push(metres);
  }
  return { coords, cumulative, stops, metres, ground, town, paved, trail, rounded: even(metres / 10) * 10 };
}

export function pixels(bytes) {
  const tile = new Float32Array(65536);
  for (let i = 0; i < tile.length; i++) tile[i] = bytes[i * 4] * 256 + bytes[i * 4 + 1] + bytes[i * 4 + 2] / 256 - 32768;
  return tile;
}

const cache = new Map();
async function terrain(x, y) {
  const url = terrainURL(x, y);
  if (!cache.has(url)) {
    if (cache.size >= 48) cache.delete(cache.keys().next().value);
    const task = (async () => {
      const r = await fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(7000) });
      if (!r.ok) throw new Error('Elevation unavailable');
      const bitmap = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none' });
      const ctx = new OffscreenCanvas(256, 256).getContext('2d');
      ctx.drawImage(bitmap, 0, 0);
      bitmap.close();
      return pixels(ctx.getImageData(0, 0, 256, 256).data);
    })();
    cache.set(url, task);
    task.catch(() => cache.delete(url));
  }
  return cache.get(url);
}

// Terrain.height samples pixel centres, including the neighbours beyond the edge of a tile.
export async function elevations(places, load = terrain) {
  const tiles = new Map();
  const positions = places.map(c => project(...c).map(v => v / 64 - .5));
  for (const [px, py] of positions) {
    for (const x of [Math.floor(px - 1) >> 8, Math.floor(px + 2) >> 8]) {
      for (const y of [Math.floor(py - 1) >> 8, Math.floor(py + 2) >> 8]) {
        const key = x * 4096 + y;
        if (!tiles.has(key)) tiles.set(key, load(x, y));
      }
    }
  }
  await Promise.all([...tiles].map(async ([key, task]) => tiles.set(key, await task)));
  const at = (x, y) => tiles.get((x >> 8) * 4096 + (y >> 8))[(y & 255) * 256 + (x & 255)];
  const height = ([px, py]) => {
    const x = Math.floor(px), y = Math.floor(py);
    return mix(mix(at(x, y), at(x + 1, y), px - x), mix(at(x, y + 1), at(x + 1, y + 1), px - x), py - y);
  };
  const lean = positions.map(([x, y], i) => {
    const a = positions[Math.max(0, i - 1)], b = positions[Math.min(i + 1, positions.length - 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) * 2;
    return len ? Math.abs(height([x - dy / len, y + dx / len]) - height([x + dy / len, y - dx / len])) : 0;
  });
  return { raw: positions.map(height), lean };
}

function binomial(series, passes) {
  let row = series;
  for (let k = 0; k < passes; k++) row = row.map((v, i) => i && i + 1 < row.length ? (row[i - 1] + v * 2 + row[i + 1]) / 4 : v);
  return row;
}

function smooth(raw) {
  const n = raw.length;
  const median = raw.map((v, i) => {
    const d = Math.min(i, n - 1 - i, n < 7 ? 1 : 2);
    return d ? raw.slice(i - d, i + d + 1).sort((a, b) => a - b)[d] : v;
  });
  return n < 7 ? median : binomial(median, 2);
}

function benched(row, lean) {
  const last = row.length - 1;
  if (last < 2 || !lean.some(v => v >= .5)) return row;
  const high = j => j === last ? row[j] : row[j] + lean[j];
  const low = j => j === last ? row[j] : row[j] - lean[j];
  const out = row.slice();
  let from = 0;
  while (from < last) {
    const h = out[from];
    let max = Infinity, min = -Infinity, upper, lower, to = last, end = row[last];
    for (let j = from + 1; j <= last; j++) {
      const up = (high(j) - h) / (j - from), down = (low(j) - h) / (j - from);
      if (down > max) { to = upper; end = high(to); break; }
      if (up < min) { to = lower; end = low(to); break; }
      if (up < max) { max = up; upper = j; }
      if (down > min) { min = down; lower = j; }
    }
    for (let j = from + 1; j <= to; j++) out[j] = mix(h, end, (j - from) / (to - from));
    from = to;
  }
  return out;
}

function ascent(row) {
  let level = row[0], up = 0;
  for (const h of row) if (Math.abs(h - level) >= 2.5) {
    up += Math.max(h - level, 0);
    level = h;
  }
  return up;
}

function grounded(row, town) {
  if (row.length < 3 || !town.some(Boolean)) return row;
  const window = (series, reduce) => series.map((_, i) => reduce(...series.slice(Math.max(i - 8, 0), i + 9)));
  const ground = binomial(window(window(row, Math.min), Math.max), 8);
  const rate = ascent(ground) / Math.max((row.length - 1) * STEP / 1000, .25);
  const flat = 1 - clamp((rate - 5) / 5, 0, 1);
  if (!flat) return row;
  const share = binomial(town.map(v => v ? flat : 0), 4);
  return row.map((v, i) => mix(v, ground[i], share[i]));
}

// Facts.swift, Heights.reading. Keep the highest reading at the four most smoothed summits.
export function reading(raw, lean, town = []) {
  const read = n => grounded(benched(smooth(raw.slice(0, n)), lean.slice(0, n)), town.slice(0, n));
  const climb = row => {
    const up = ascent(row), km = (row.length - 1) * STEP / 1000;
    return up * (km <= .25 ? 1.2 : 1.2 - .2 * clamp((up / km - 20) / 30, 0, 1));
  };
  const profile = read(raw.length);
  let gain = climb(profile);
  if (raw.length > 4) {
    const peaks = [], tops = new Set();
    for (let i = 1; i + 1 < profile.length; i++) {
      if (profile[i] >= profile[i - 1] && profile[i] > profile[i + 1] && raw[i] - profile[i] > .5) peaks.push(i);
    }
    peaks.sort((i, j) => (raw[j] - profile[j]) - (raw[i] - profile[i]));
    for (const i of peaks.slice(0, 4)) for (let j = Math.max(1, i - 2); j <= Math.min(raw.length - 2, i + 2); j++) tops.add(j);
    for (const i of tops) gain = Math.max(gain, climb(read(i + 1)));
  }
  return { profile, gain: even(gain) };
}

// Timing.swift uses the flat pace for a new reader, before Aera learns a personal one.
export function cost(grade, ground, sport) {
  const g = clamp(grade, -.3, .3);
  const soft = ground === 'dirt' || ground === 'gravel' || ground === 'trail';
  if (sport === 'run') {
    const relative = g >= 0 ? (155.4 * g ** 5 - 30.4 * g ** 4 - 43.3 * g ** 3 + 46.3 * g ** 2 + 19.5 * g + 3.6) / 3.6 :
      g <= -.18 ? 1 : 1 - .12 * (1 - ((-g - .09) / .09) ** 2);
    return relative * (soft ? 1.1 : 1);
  }
  if (sport !== 'ride') return Math.exp(3.5 * (Math.abs(g + .05) - .05));
  const speed = 1000 / (pace.ride * 60);
  const power = (v, slope, crr) => 85 * 9.81 * (crr + slope) * v + .5 * 1.2 * .39 * v ** 3;
  const flat = power(speed, 0, .0032), held = mix(flat, Math.max(flat, 170), clamp(g / .05, 0, 1));
  let low = 0, high = 40;
  for (let i = 0; i < 50; i++) {
    const mid = (low + high) / 2;
    if (power(mid, g, ground === 'trail' ? .012 : soft ? .007 : .0032) < held) low = mid;
    else high = mid;
  }
  return speed / clamp((low + high) / 2, 1.2, 12.5);
}

export function routeMinutes(line, sport, profile, laps, fraction = 1) {
  const minutes = profile?.minutes ?? Math.round(line.rounded * pace[sport] / 1000);
  return minutes * laps * fraction;
}

export async function profileFor(line, sport, load) {
  const places = [], surface = [], town = [];
  const rounded = line.rounded;
  let j = 0;
  for (let d = 0; d <= line.metres + 1e-8; d += STEP) {
    places.push(along(line, d));
    while (j + 1 < line.ground.length && line.cumulative[j + 1] < d + STEP / 2) j++;
    surface.push(line.ground[j]);
    town.push(line.town[j]);
  }
  const { raw, lean } = await elevations(places, load);
  const result = reading(raw, lean, town);
  const profile = result.profile.map(h => even(h * 10) / 10);
  let priced = 0;
  for (let i = 1; i < profile.length; i++) {
    const from = (i - 1) * STEP, to = Math.min(i * STEP, rounded);
    priced += cost((profile[i] - profile[i - 1]) / STEP, surface[i - 1], sport) * (to - from);
  }
  priced += Math.max(0, rounded - (profile.length - 1) * STEP);
  const minutes = priced * pace[sport] / 1000;
  return { profile, gain: result.gain, minutes: even(minutes) };
}
