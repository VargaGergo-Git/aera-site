import { GROUND_VERSION, readGround, describe, wayCost } from './ground.mjs';

export const ZOOM = 14;
const EXTENT = 4096;
const WORLD = 2 ** ZOOM * EXTENT; // world width in tile units at zoom 14
const EARTH = 40075016.686; // metres around the equator

const SNAP_METRES = 40; // a placed point moves onto the nearest usable path within this
const JOIN_METRES = 2; // a dead end joins a line this close: tile seams and simplified junctions
const MAX_TILES = 90; // per leg, about 15 km by 15 km
export const MAX_POINTS = 60;
export const MAX_METRES = 200000; // the most Aera imports
export const MAX_GPX_POINTS = 4096; // the most Aera keeps without thinning

export const SPORTS = ['run', 'walk', 'hike', 'ride'];
const GPX_TYPE = { run: 'running', walk: 'walking', hike: 'hiking', ride: 'cycling' };
const LINK_CODE = { run: 'r', walk: 'w', hike: 'h', ride: 'b' };

// ---------- projection ----------

export function project(lng, lat) {
  const s = Math.sin(Math.max(-85.0511, Math.min(85.0511, lat)) * Math.PI / 180);
  return [(lng + 180) / 360 * WORLD, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * WORLD];
}

export function unproject(x, y) {
  return [x / WORLD * 360 - 180, Math.atan(Math.sinh(Math.PI - 2 * Math.PI * y / WORLD)) * 180 / Math.PI];
}

// Metres on the ground per tile unit at a given height in the world.
function unitMetres(y) {
  return EARTH * Math.cos(Math.atan(Math.sinh(Math.PI - 2 * Math.PI * y / WORLD))) / WORLD;
}

// ---------- reading a vector tile (protocol buffers) ----------

const utf8 = new TextDecoder();

class Reader {
  constructor(b, p, end) { this.b = b; this.p = p; this.end = end; }
  varint() {
    let v = 0, mul = 1, byte;
    do { byte = this.b[this.p++]; v += (byte & 0x7f) * mul; mul *= 128; } while (byte & 0x80);
    return v;
  }
  int64() {
    let v = 0n, shift = 0n, byte;
    do { byte = this.b[this.p++]; v |= BigInt(byte & 0x7f) << shift; shift += 7n; } while (byte & 0x80);
    return Number(BigInt.asIntN(64, v));
  }
  string() {
    const len = this.varint(), s = utf8.decode(this.b.subarray(this.p, this.p + len));
    this.p += len;
    return s;
  }
  skip(wire) {
    if (wire === 0) { while (this.b[this.p++] & 0x80); }
    else if (wire === 1) this.p += 8;
    else if (wire === 2) { const len = this.varint(); this.p += len; }
    else if (wire === 5) this.p += 4;
    else throw new Error('Unreadable tile');
  }
}

function readValue(b, start, end) {
  const r = new Reader(b, start, end), view = new DataView(b.buffer, b.byteOffset);
  let v = null;
  while (r.p < end) {
    const tag = r.varint(), field = tag >> 3, wire = tag & 7;
    if (field === 1 && wire === 2) v = r.string();
    else if (field === 2 && wire === 5) { v = view.getFloat32(r.p, true); r.p += 4; }
    else if (field === 3 && wire === 1) { v = view.getFloat64(r.p, true); r.p += 8; }
    else if (field === 4 && wire === 0) v = r.int64();
    else if (field === 5 && wire === 0) v = r.varint();
    else if (field === 6 && wire === 0) { const n = r.varint(); v = n % 2 ? -(n + 1) / 2 : n / 2; }
    else if (field === 7 && wire === 0) v = r.varint() !== 0;
    else r.skip(wire);
  }
  return v;
}

function readFeature(b, start, end) {
  const r = new Reader(b, start, end);
  let type = 0, tags = [], geom = [];
  while (r.p < end) {
    const tag = r.varint(), field = tag >> 3, wire = tag & 7;
    if (field === 2 && wire === 2) { const len = r.varint(), e = r.p + len; tags = []; while (r.p < e) tags.push(r.varint()); }
    else if (field === 3 && wire === 0) type = r.varint();
    else if (field === 4 && wire === 2) { const len = r.varint(), e = r.p + len; geom = []; while (r.p < e) geom.push(r.varint()); }
    else r.skip(wire);
  }
  return { type, tags, geom };
}

// One named layer of a tile, or null.
export function readLayer(b, wanted) {
  const r = new Reader(b, 0, b.length);
  while (r.p < r.end) {
    const tag = r.varint(), field = tag >> 3, wire = tag & 7;
    if (field !== 3 || wire !== 2) { r.skip(wire); continue; }
    const size = r.varint(), end = r.p + size, l = new Reader(b, r.p, end);
    let name = null, extent = 4096;
    const keys = [], values = [], features = [];
    while (l.p < end) {
      const t = l.varint(), f = t >> 3, w = t & 7;
      if (f === 1 && w === 2) { name = l.string(); if (name !== wanted) break; }
      else if (f === 2 && w === 2) { const len = l.varint(); features.push([l.p, l.p + len]); l.p += len; }
      else if (f === 3 && w === 2) keys.push(l.string());
      else if (f === 4 && w === 2) { const len = l.varint(); values.push(readValue(b, l.p, l.p + len)); l.p += len; }
      else if (f === 5 && w === 0) extent = l.varint();
      else l.skip(w);
    }
    if (name === wanted) return { extent, keys, values, features: features.map(([s, e]) => readFeature(b, s, e)) };
    r.p = end;
  }
  return null;
}

function decodeLines(geom) {
  const out = [];
  let x = 0, y = 0, cur = null, i = 0;
  while (i < geom.length) {
    const cmd = geom[i] & 7, count = geom[i] >>> 3;
    i++;
    if (cmd === 1 || cmd === 2) {
      for (let k = 0; k < count; k++) {
        const dx = geom[i++], dy = geom[i++];
        x += (dx >>> 1) ^ -(dx & 1);
        y += (dy >>> 1) ^ -(dy & 1);
        if (cmd === 1) { cur = []; out.push(cur); }
        cur.push(x, y);
      }
    } else if (cmd === 7 && cur && cur.length >= 2) cur.push(cur[0], cur[1]);
  }
  return out;
}

// Cuts a line (flat x,y list) to a square, so each tile keeps only its own part and the
// cut points of two neighbours are computed from the same numbers.
function clipSegment(x0, y0, x1, y1, minX, minY, maxX, maxY) {
  let t0 = 0, t1 = 1;
  const dx = x1 - x0, dy = y1 - y0;
  const p = [-dx, dx, -dy, dy], q = [x0 - minX, maxX - x0, y0 - minY, maxY - y0];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) { if (q[i] < 0) return null; continue; }
    const r = q[i] / p[i];
    if (p[i] < 0) { if (r > t1) return null; if (r > t0) t0 = r; }
    else { if (r < t0) return null; if (r < t1) t1 = r; }
  }
  if (t0 >= t1) return null;
  return [t0 === 0 ? x0 : x0 + t0 * dx, t0 === 0 ? y0 : y0 + t0 * dy,
    t1 === 1 ? x1 : x0 + t1 * dx, t1 === 1 ? y1 : y0 + t1 * dy];
}

function clipLine(pts, minX, minY, maxX, maxY) {
  const out = [];
  let cur = null;
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const s = clipSegment(pts[i], pts[i + 1], pts[i + 2], pts[i + 3], minX, minY, maxX, maxY);
    if (!s) { cur = null; continue; }
    if (!cur || cur[cur.length - 2] !== s[0] || cur[cur.length - 1] !== s[1]) { cur = [s[0], s[1]]; out.push(cur); }
    cur.push(s[2], s[3]);
  }
  return out;
}

// ---------- what each kind of way costs ----------

const ROAD_CLASSES = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service',
  'track', 'path', 'pier', 'busway', 'raceway']);
const KEPT_KEYS = new Set(['class', 'subclass', 'oneway', 'access', 'foot', 'bicycle', 'brunnel', 'indoor', 'surface']);
const INFO = [];
const INFO_INDEX = new Map();

function infoIndex(p) {
  const key = [p.kind, p.class, p.subclass, p.oneway, p.access, p.foot, p.bicycle, p.brunnel, p.indoor, p.surface, p.traits, p.difficulty].join('|');
  let i = INFO_INDEX.get(key);
  if (i === undefined) {
    i = INFO.length;
    INFO.push(describe(p));
    INFO_INDEX.set(key, i);
  }
  return i;
}

// ---------- tiles ----------

function readTile(bytes, tx, ty) {
  const layer = readLayer(bytes, 'transportation');
  const out = [];
  if (!layer) return out;
  const scale = EXTENT / layer.extent, ox = tx * EXTENT, oy = ty * EXTENT;
  for (const f of layer.features) {
    if (f.type !== 2 && f.type !== 3) continue;
    const p = {};
    for (let i = 0; i + 1 < f.tags.length; i += 2) {
      const k = layer.keys[f.tags[i]];
      if (KEPT_KEYS.has(k)) p[k] = layer.values[f.tags[i + 1]];
    }
    if (!ROAD_CLASSES.has(p.class)) continue; // leaves out rail, transit, ferry and building sites
    // Squares and piers drawn as areas: their edge is walkable, so paths ending on it connect.
    if (f.type === 3 && p.class !== 'path' && p.class !== 'pier') continue;
    const info = infoIndex(p);
    for (const line of decodeLines(f.geom)) {
      const g = new Array(line.length);
      for (let i = 0; i < line.length; i += 2) { g[i] = ox + line[i] * scale; g[i + 1] = oy + line[i + 1] * scale; }
      for (const piece of clipLine(g, ox, oy, ox + EXTENT, oy + EXTENT)) out.push({ info, pts: piece });
    }
  }
  return out;
}

const OFM_INDEX = 'https://tiles.openfreemap.org/planet';

export class Tiles {
  constructor(template, fetcher = fetch) {
    this.template = template;
    this.fetcher = url => fetcher(url, { credentials: 'omit' }); // browsers refuse fetch called as a method of another object
    this.cache = new Map();
  }

  // The tiles OpenFreeMap serves this week, or a given week's tiles named in a link.
  static async open(version, fetcher = fetch) {
    if (version) {
      if (!/^[0-9A-Za-z_.-]{4,48}$/.test(version)) throw new PlanError('mapVersion');
      return new Tiles(`${OFM_INDEX}/${version}/{z}/{x}/{y}.pbf`, fetcher);
    }
    const res = await fetcher(OFM_INDEX, { credentials: 'omit' });
    if (!res.ok) throw new PlanError('offline');
    const json = await res.json();
    return new Tiles(json.tiles[0], fetcher);
  }

  get version() {
    const m = this.template.match(/\/planet\/([^/]+)\//);
    return m ? m[1] : '';
  }

  get(tx, ty) {
    const key = tx + '/' + ty;
    let p = this.cache.get(key);
    if (!p) {
      const url = this.template.replace('{z}', ZOOM).replace('{x}', tx).replace('{y}', ty);
      p = this.fetcher(url)
        .then(r => { if (!r.ok) throw new PlanError('offline'); return r.arrayBuffer(); })
        .then(buf => readTile(new Uint8Array(buf), tx, ty));
      p.catch(() => this.cache.delete(key));
      if (this.cache.size === 128) this.cache.delete(this.cache.keys().next().value);
      this.cache.set(key, p);
    }
    return p;
  }
}

export class AeraPaths {
  constructor(fetcher = fetch) {
    this.version = GROUND_VERSION;
    this.cache = new Map();
    this.fetcher = url => fetcher(url, { credentials: 'omit', signal: AbortSignal.timeout(8000) });
  }

  async load(x, y) {
    const url = '/plan/tiles/' + GROUND_VERSION + '/11/' + x + '/' + y + '.d';
    const response = await this.fetcher(url);
    if (!response.ok) throw new PlanError('offline');
    const ways = readGround(new Uint8Array(await response.arrayBuffer()), x, y, project);
    const cells = new Map();
    for (const { props, pts, start, end } of ways) {
      let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
      for (let i = 0; i < pts.length; i += 2) {
        left = Math.min(left, pts[i]); right = Math.max(right, pts[i]);
        top = Math.min(top, pts[i + 1]); bottom = Math.max(bottom, pts[i + 1]);
      }
      const info = infoIndex(props);
      for (let cx = Math.max(x * 8, Math.floor(left / EXTENT)); cx <= Math.min(x * 8 + 7, Math.floor(right / EXTENT)); cx++) {
        for (let cy = Math.max(y * 8, Math.floor(top / EXTENT)); cy <= Math.min(y * 8 + 7, Math.floor(bottom / EXTENT)); cy++) {
          const key = cx + '/' + cy;
          if (!cells.has(key)) cells.set(key, []);
          const ox = cx * EXTENT, oy = cy * EXTENT;
          for (const piece of clipLine(pts, ox, oy, ox + EXTENT, oy + EXTENT)) {
            cells.get(key).push({ info, pts: piece,
              start: piece[0] === pts[0] && piece[1] === pts[1] ? start : undefined,
              end: piece.at(-2) === pts.at(-2) && piece.at(-1) === pts.at(-1) ? end : undefined });
          }
        }
      }
    }
    return cells;
  }

  async get(tx, ty) {
    const x = tx >> 3, y = ty >> 3, key = x + '/' + y;
    if (!this.cache.has(key)) {
      if (this.cache.size === 6) this.cache.delete(this.cache.keys().next().value);
      const task = this.load(x, y);
      task.catch(() => { if (this.cache.get(key) === task) this.cache.delete(key); });
      this.cache.set(key, task);
    }
    return (await this.cache.get(key)).get(tx + '/' + ty) || [];
  }
}

export class PlanError extends Error {
  constructor(code, index) { super(code); this.code = code; this.index = index; }
}

// ---------- the graph for one leg ----------

const CELL = 64; // tile units per grid cell

class Graph {
  constructor(minTX, minTY) {
    this.bx = minTX * EXTENT; this.by = minTY * EXTENT;
    this.xs = []; this.ys = []; this.adj = []; this.keys = new Map();
    this.ea = []; this.eb = []; this.el = []; this.ei = []; this.alive = [];
    this.grid = new Map();
  }

  node(x, y, split) {
    const cell = (Math.round((x - this.bx) * 4) + 8) * 4194304 + Math.round((y - this.by) * 4) + 8;
    const k = split === undefined ? cell : cell + ':' + split;
    let n = this.keys.get(k);
    if (n === undefined) {
      n = this.xs.length;
      this.xs.push(x); this.ys.push(y); this.adj.push([]);
      this.keys.set(k, n);
    }
    return n;
  }

  edge(a, b, info) {
    if (a === b) return;
    const e = this.ea.length, xs = this.xs, ys = this.ys;
    this.ea.push(a); this.eb.push(b); this.ei.push(info); this.alive.push(true);
    this.el.push(Math.hypot(xs[b] - xs[a], ys[b] - ys[a]) * unitMetres((ys[a] + ys[b]) / 2));
    this.adj[a].push(e); this.adj[b].push(e);
    const x0 = Math.floor((Math.min(xs[a], xs[b]) - this.bx) / CELL), x1 = Math.floor((Math.max(xs[a], xs[b]) - this.bx) / CELL);
    const y0 = Math.floor((Math.min(ys[a], ys[b]) - this.by) / CELL), y1 = Math.floor((Math.max(ys[a], ys[b]) - this.by) / CELL);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cy = y0; cy <= y1; cy++) {
        const k = (cx + 8) * 65536 + cy + 8;
        const cell = this.grid.get(k);
        if (cell) cell.push(e); else this.grid.set(k, [e]);
      }
    }
  }

  degree(v) {
    let d = 0;
    for (const e of this.adj[v]) if (this.alive[e]) d++;
    return d;
  }

  *nearby(x, y, radius, usable) {
    const r = Math.ceil(radius / CELL), cx0 = Math.floor((x - this.bx) / CELL), cy0 = Math.floor((y - this.by) / CELL);
    const seen = new Set();
    for (let cx = cx0 - r; cx <= cx0 + r; cx++) {
      for (let cy = cy0 - r; cy <= cy0 + r; cy++) {
        const cell = this.grid.get((cx + 8) * 65536 + cy + 8);
        if (!cell) continue;
        for (const e of cell) {
          if (!this.alive[e] || seen.has(e)) continue;
          seen.add(e);
          if (!usable(e)) continue;
          const ax = this.xs[this.ea[e]], ay = this.ys[this.ea[e]], bx = this.xs[this.eb[e]], by = this.ys[this.eb[e]];
          const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
          const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2));
          const px = ax + t * dx, py = ay + t * dy, d = Math.hypot(x - px, y - py);
          if (d <= radius) yield { e, t, x: px, y: py, d };
        }
      }
    }
  }

  nearest(x, y, radius, usable) {
    let best = null;
    for (const hit of this.nearby(x, y, radius, usable)) {
      if (!best || hit.d < best.d) best = hit;
    }
    return best;
  }

  // Connected pieces of the network, counting only usable ways.
  pieces(usable) {
    const n = this.xs.length, piece = new Int32Array(n).fill(-1);
    let id = 0;
    for (let s = 0; s < n; s++) {
      if (piece[s] >= 0) continue;
      piece[s] = id;
      const stack = [s];
      while (stack.length) {
        const v = stack.pop();
        for (const e of this.adj[v]) {
          if (!this.alive[e] || !usable(e)) continue;
          const w = this.ea[e] === v ? this.eb[e] : this.ea[e];
          if (piece[w] < 0) { piece[w] = id; stack.push(w); }
        }
      }
      id++;
    }
    return piece;
  }

  // The closest usable point in each piece of network within `radius`.
  nearestPerPiece(x, y, radius, usable, piece) {
    const best = new Map();
    this.nearest(x, y, radius, e => {
      if (!usable(e)) return false;
      const id = piece[this.ea[e]], ax = this.xs[this.ea[e]], ay = this.ys[this.ea[e]];
      const dx = this.xs[this.eb[e]] - ax, dy = this.ys[this.eb[e]] - ay, len2 = dx * dx + dy * dy;
      const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2));
      const px = ax + t * dx, py = ay + t * dy, d = Math.hypot(x - px, y - py);
      const old = best.get(id);
      if (d <= radius && (!old || d < old.d)) best.set(id, { e, t, x: px, y: py, d });
      return false;
    });
    return best;
  }

  // A node at a point on a line: one of its ends when the point is that close, else a new one.
  splitAt(hit) {
    const { e } = hit, a = this.ea[e], b = this.eb[e], len = this.el[e];
    if (hit.t * len < 0.25) return a;
    if ((1 - hit.t) * len < 0.25) return b;
    const s = this.node(hit.x, hit.y);
    if (s === a || s === b) return s;
    this.alive[e] = false;
    this.edge(a, s, this.ei[e]);
    this.edge(s, b, this.ei[e]);
    return s;
  }

  // Joins each dead end to a line within `radius`, when both are at the same level
  // (a bridge never meets the road under it).
  joinDeadEnds(radius) {
    const count = this.xs.length;
    for (let v = 0; v < count; v++) {
      if (this.degree(v) !== 1) continue;
      const own = this.adj[v].find(e => this.alive[e]);
      const level = INFO[this.ei[own]].brunnel || '';
      const hit = this.nearest(this.xs[v], this.ys[v], radius, e =>
        this.ea[e] !== v && this.eb[e] !== v && (INFO[this.ei[e]].brunnel || '') === level);
      if (!hit) continue;
      const target = this.splitAt(hit);
      // The join goes both ways: copying a one-way flag would make the start of a one-way street unreachable.
      const { oneway, ...kind } = INFO[this.ei[own]];
      if (target !== v) this.edge(v, target, infoIndex(kind));
    }
  }

  // Lines.doorstep: returning on a path wholly within 150 metres' walk of home is free of reuse penalties.
  doorstep(home) {
    const edges = new Set(), done = new Set(), distance = new Map([[home, 0]]);
    const queue = new Heap();
    queue.push(0, home);
    while (queue.size) {
      const v = queue.pop();
      if (done.has(v)) continue;
      done.add(v);
      for (const e of this.adj[v]) {
        if (!this.alive[e]) continue;
        const d = distance.get(v) + this.el[e];
        if (d > 150) continue;
        edges.add(e);
        const w = this.ea[e] === v ? this.eb[e] : this.ea[e];
        if (d < (distance.get(w) ?? Infinity)) {
          distance.set(w, d);
          queue.push(d, w);
        }
      }
    }
    return edges;
  }

  // Paths.alongside samples each stretch at roughly 10 m intervals. Joined edges are turns, not parallel ways.
  markAlongside(e, used, doorstep) {
    const { xs, ys, ea, eb } = this, a = ea[e], b = eb[e];
    const dx = xs[b] - xs[a], dy = ys[b] - ys[a], length = Math.hypot(dx, dy);
    const count = Math.max(1, Math.floor(this.el[e] / 10)), radius = 15 / unitMetres((ys[a] + ys[b]) / 2);
    const separate = f => !used.has(f) && !doorstep.has(f) &&
      ea[f] !== a && ea[f] !== b && eb[f] !== a && eb[f] !== b;
    for (let i = 0; i < count; i++) {
      const u = (i + .5) / count;
      for (const { e: f, t } of this.nearby(xs[a] + u * dx, ys[a] + u * dy, radius, separate)) {
        if (t <= 0 || t >= 1) continue;
        const x = xs[eb[f]] - xs[ea[f]], y = ys[eb[f]] - ys[ea[f]];
        if (Math.abs(dx * x + dy * y) > .85 * length * Math.hypot(x, y)) used.add(f);
      }
    }
  }

  loopPenalties(home, outbound) {
    const doorstep = this.doorstep(home), used = new Set(), last = new Set();
    // Legs have separate graphs. Find the same edge in the return graph by its midpoint and endpoints.
    for (const [key, [mx, my]] of outbound.midpoints) {
      const cx = Math.floor((mx - this.bx) / CELL), cy = Math.floor((my - this.by) / CELL);
      for (const e of this.grid.get((cx + 8) * 65536 + cy + 8) || []) {
        if (!this.alive[e] || doorstep.has(e)) continue;
        const a = this.ea[e], b = this.eb[e];
        if (edgeKey(this.xs[a], this.ys[a], this.xs[b], this.ys[b]) !== key) continue;
        if (key === outbound.last) last.add(e);
        if (used.has(e)) continue;
        used.add(e);
        this.markAlongside(e, used, doorstep);
      }
    }
    return { used, last };
  }

  // Cheapest path between two nodes, or null.
  path(s, t, mult, ride, avoid) {
    const n = this.xs.length, xs = this.xs, ys = this.ys;
    const tx = xs[t], ty = ys[t];
    const penalties = avoid && this.loopPenalties(t, avoid);
    // Never overestimate: the smallest ground size of a unit in the area, times the cheapest way.
    let far = WORLD / 2;
    for (let i = 0; i < n; i++) if (Math.abs(ys[i] - WORLD / 2) > Math.abs(far - WORLD / 2)) far = ys[i];
    const hScale = unitMetres(far) * mult.reduce((least, m) => Math.min(least, m), 1) * 0.999;
    const g = new Float64Array(n).fill(Infinity), via = new Int32Array(n).fill(-1), done = new Uint8Array(n);
    const heap = new Heap();
    g[s] = 0;
    heap.push(Math.hypot(xs[s] - tx, ys[s] - ty) * hScale, s);
    while (heap.size) {
      const v = heap.pop();
      if (done[v]) continue;
      done[v] = 1;
      if (v === t) break;
      for (const e of this.adj[v]) {
        if (!this.alive[e]) continue;
        const info = INFO[this.ei[e]], m = mult[this.ei[e]];
        if (m === Infinity) continue;
        const forward = this.ea[e] === v, w = forward ? this.eb[e] : this.ea[e];
        const wrongWay = ride && ((info.oneway === 1 && !forward) || (info.oneway === -1 && forward));
        if (wrongWay) continue;
        const cost = this.el[e] * m;
        const c = g[v] + (penalties?.used.has(e) ? Math.max(cost * 6, penalties.last.has(e) ? 450 : 0) : cost);
        if (c < g[w]) {
          g[w] = c; via[w] = e;
          heap.push(c + Math.hypot(xs[w] - tx, ys[w] - ty) * hScale, w);
        }
      }
    }
    if (!done[t]) return null;
    const nodes = [t], ground = [], trail = [];
    const size = 200 / unitMetres(ys[s]);
    const cell = (x, y) => Math.floor((x - xs[s]) / size) * 65536 + Math.floor((y - ys[s]) / size);
    const streets = new Map();
    for (let e = 0; e < this.ea.length; e++) {
      if (!this.alive[e] || !INFO[this.ei[e]].street) continue;
      const a = this.ea[e], b = this.eb[e], key = cell((xs[a] + xs[b]) / 2, (ys[a] + ys[b]) / 2);
      streets.set(key, (streets.get(key) || 0) + this.el[e]);
    }
    const town = [];
    for (let v = t; v !== s;) {
      const key = cell(xs[v], ys[v]);
      let sum = 0;
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) sum += streets.get(key + dx * 65536 + dy) || 0;
      town.push(sum >= 2500);
      const e = via[v];
      v = this.ea[e] === v ? this.eb[e] : this.ea[e];
    }
    let oneWay = false;
    let metres = 0;
    for (let v = t; v !== s;) {
      const e = via[v];
      const way = INFO[this.ei[e]];
      ground.push(way.ground);
      trail.push(way.kind === 'path' || way.kind === 'track' || (way.kind === 'footway' && way.ground !== 'paved'));
      if (way.oneway) oneWay = true;
      metres += this.el[e];
      v = this.ea[e] === v ? this.eb[e] : this.ea[e];
      nodes.push(v);
    }
    nodes.reverse();
    const coords = nodes.map(v => unproject(xs[v], ys[v]));
    return { coords, metres, ground: ground.reverse(), trail: trail.reverse(), town: town.reverse(), oneWay };
  }
}

class Heap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(key, val) {
    const k = this.k, v = this.v;
    let i = k.length;
    k.push(key); v.push(val);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (k[p] <= key) break;
      k[i] = k[p]; v[i] = v[p]; i = p;
    }
    k[i] = key; v[i] = val;
  }
  pop() {
    const k = this.k, v = this.v, top = v[0], lastK = k.pop(), lastV = v.pop();
    if (k.length) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= k.length) break;
        if (c + 1 < k.length && k[c + 1] < k[c]) c++;
        if (k[c] >= lastK) break;
        k[i] = k[c]; v[i] = v[c]; i = c;
      }
      k[i] = lastK; v[i] = lastV;
    }
    return top;
  }
}

// ---------- one leg ----------

// The tiles within `margin` tile units of the straight line from a to b.
function corridor(a, b, margin) {
  const minX = Math.floor((Math.min(a[0], b[0]) - margin) / EXTENT), maxX = Math.floor((Math.max(a[0], b[0]) + margin) / EXTENT);
  const minY = Math.floor((Math.min(a[1], b[1]) - margin) / EXTENT), maxY = Math.floor((Math.max(a[1], b[1]) + margin) / EXTENT);
  const dx = b[0] - a[0], dy = b[1] - a[1], len2 = dx * dx + dy * dy, reach = margin + EXTENT * Math.SQRT1_2;
  const out = [];
  for (let tx = minX; tx <= maxX; tx++) {
    for (let ty = minY; ty <= maxY; ty++) {
      const cx = (tx + 0.5) * EXTENT, cy = (ty + 0.5) * EXTENT;
      const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((cx - a[0]) * dx + (cy - a[1]) * dy) / len2));
      if (Math.hypot(cx - a[0] - t * dx, cy - a[1] - t * dy) <= reach) out.push([tx, ty]);
    }
  }
  return out;
}

function edgeKey(x1, y1, x2, y2) {
  const a = Math.round(x1) + ',' + Math.round(y1), b = Math.round(x2) + ',' + Math.round(y2);
  return a < b ? a + '/' + b : b + '/' + a;
}

export function usedEdges(legs) {
  const midpoints = new Map();
  let last;
  for (const { coords } of legs) {
    let [x, y] = project(...coords[0]);
    for (let i = 1; i < coords.length; i++) {
      const [u, v] = project(...coords[i]);
      last = edgeKey(x, y, u, v);
      midpoints.set(last, [(x + u) / 2, (y + v) / 2]);
      x = u; y = v;
    }
  }
  return { midpoints, last };
}

async function buildGraph(tiles, list) {
  const minTX = Math.min(...list.map(t => t[0])), minTY = Math.min(...list.map(t => t[1]));
  const pieces = await Promise.all(list.map(([x, y]) => tiles.get(x, y)));
  const graph = new Graph(minTX, minTY);
  for (const tile of pieces) {
    for (const { info, pts, start, end } of tile) {
      let prev = graph.node(pts[0], pts[1], start);
      for (let i = 2; i < pts.length; i += 2) {
        const next = graph.node(pts[i], pts[i + 1], i === pts.length - 2 ? end : undefined);
        graph.edge(prev, next, info);
        prev = next;
      }
    }
  }
  return graph;
}

// The path for one leg between two placed points ([lng, lat]). Throws PlanError:
// 'far' (points too far apart), 'snap' (no usable way near a point), 'nopath'.
export async function routeLeg(tiles, from, to, sport, options = {}, avoid = null) {
  const a = project(from[0], from[1]), b = project(to[0], to[1]);
  const mpu = unitMetres((a[1] + b[1]) / 2), span = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (span * mpu > 40000) throw new PlanError('far');
  const margins = [Math.max(0.25 * span, 800 / mpu), Math.max(0.6 * span, 2500 / mpu)];
  if (avoid && span * mpu < 4000) margins[0] = Math.max(margins[0], span * 1.05);
  let lastError = null;
  for (const margin of margins) {
    const list = corridor(a, b, margin);
    if (list.length > MAX_TILES) {
      if (lastError) break;
      throw new PlanError('far');
    }
    const graph = await buildGraph(tiles, list);
    graph.joinDeadEnds(JOIN_METRES / mpu);
    const plan = { ...options, sport };
    const mult = INFO.map(way => wayCost(way, plan));
    const usable = e => mult[graph.ei[e]] !== Infinity;
    // Both ends go onto the same connected piece of network, the pair closest to the two points,
    // so a stray fragment of path next to a point never strands the leg.
    const piece = graph.pieces(usable), radius = (options.radius ?? SNAP_METRES) / mpu;
    const nearA = graph.nearestPerPiece(a[0], a[1], radius, usable, piece);
    const nearB = graph.nearestPerPiece(b[0], b[1], radius, usable, piece);
    if (!nearA.size || !nearB.size) throw new PlanError('snap', nearA.size ? 1 : 0);
    let pick = null;
    for (const [id, ha] of nearA) {
      const hb = nearB.get(id);
      if (hb && (!pick || ha.d + hb.d < pick.d)) pick = { id, d: ha.d + hb.d, ha };
    }
    if (!pick) { lastError = new PlanError('nopath'); continue; }
    const s = graph.splitAt(pick.ha);
    const old = piece.length;
    const inPiece = e => usable(e) && [graph.ea[e], graph.eb[e]].some(v => v < old && piece[v] === pick.id);
    const hit = graph.nearest(b[0], b[1], radius, inPiece);
    if (!hit) throw new PlanError('snap');
    const t = graph.splitAt(hit);
    if (s === t) throw new PlanError('snap');
    const found = graph.path(s, t, mult, sport === 'ride', avoid);
    if (found && found.metres >= 1) return found;
    lastError = new PlanError('nopath');
  }
  throw lastError || new PlanError('nopath');
}

// ---------- the finished route ----------

// Fewer points along the same line: drops points within `tolerance` metres of it.
export function simplify(coords, tolerance, stops = [0, coords.length - 1]) {
  if (coords.length < 3) return coords.slice();
  const pts = coords.map(([lng, lat]) => project(lng, lat));
  const mpu = unitMetres(pts[Math.floor(pts.length / 2)][1]), tol = tolerance / mpu;
  const keep = new Uint8Array(pts.length);
  const stack = [];
  for (let i = 0; i < stops.length; i++) {
    keep[stops[i]] = 1;
    if (i) stack.push([stops[i-1], stops[i]]);
  }
  while (stack.length) {
    const [i, j] = stack.pop();
    const [ax, ay] = pts[i], [bx, by] = pts[j], dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    let far = -1, farD = tol;
    for (let k = i + 1; k < j; k++) {
      const x = pts[k][0] - ax, y = pts[k][1] - ay;
      const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, (x * dx + y * dy) / len2));
      const d = Math.hypot(x - t * dx, y - t * dy);
      if (d > farD) { far = k; farD = d; }
    }
    if (far >= 0) { keep[far] = 1; stack.push([i, far], [far, j]); }
  }
  return coords.filter((_, k) => keep[k]);
}

// The legs joined into one line, with as few points as Aera keeps whole.
export function joinLegs(legs) {
  const line = [], stops = [0];
  for (const leg of legs) {
    let next = 1;
    for (const [i,c] of leg.coords.entries()) {
      const last = line[line.length - 1];
      if (!last || Math.abs(last[0] - c[0]) > 1e-9 || Math.abs(last[1] - c[1]) > 1e-9) line.push(c);
      if (leg.stops && leg.cumulative[i] === leg.stops[next]) {
        stops.push(line.length - 1);
        next++;
      }
    }
    if (stops.at(-1) !== line.length - 1) stops.push(line.length - 1);
  }
  let tolerance = .25, out = line;
  while (out.length > MAX_GPX_POINTS) { tolerance *= 2; out = simplify(line, tolerance, stops); }
  return out;
}

function escapeXML(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// A GPX course (<rte>): Aera keeps a course whole and names it from <name>.
export function gpx(name, sport, line) {
  const pts = line.map(([lng, lat]) => `    <rtept lat="${lat.toFixed(6)}" lon="${lng.toFixed(6)}"/>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Aera route planner, aerahealth.app/plan" xmlns="http://www.topografix.com/GPX/1/1">
  <rte>
    <name>${escapeXML(name)}</name>
    <type>${GPX_TYPE[sport]}</type>
${pts}
  </rte>
</gpx>
`;
}

// ---------- the link (everything after the #) ----------

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function pushNumber(n, out) {
  let v = n < 0 ? ~(n << 1) : n << 1;
  while (v >= 32) { out.push(B64[32 | (v & 31)]); v >>>= 5; }
  out.push(B64[v]);
}

// A point as the link keeps it (1e-5 degrees, about a metre). Placing points this way means a route
// opened from the link is found from exactly the same points as the one on screen.
export const linkPoint = ([lng, lat]) => [Math.round(lng * 1e5) / 1e5, Math.round(lat * 1e5) / 1e5];

export function encodeLink({ sport, points, name, version, shape = 'one', laps = 1, ground = 'any', bike = 'road', suggested = false, legacy = false }) {
  const out = [];
  let lat0 = 0, lng0 = 0;
  for (const [lng, lat] of points) {
    const la = Math.round(lat * 1e5), lo = Math.round(lng * 1e5);
    pushNumber(la - lat0, out); pushNumber(lo - lng0, out);
    lat0 = la; lng0 = lo;
  }
  let s = `v=${legacy ? 1 : 2}&s=${LINK_CODE[sport]}&p=${out.join('')}`;
  if (version) s += `&t=${version}`;
  if (shape !== 'one') s += '&shape=' + shape;
  if (shape === 'loop' && laps > 1) s += '&laps=' + laps;
  if (ground !== 'any') s += '&ground=' + ground;
  if (bike !== 'road') s += '&bike=' + bike;
  if (suggested) s += '&suggest=1';
  if (name) s += `&n=${encodeURIComponent(name)}`;
  return s;
}

export function decodeLink(hash) {
  const q = new URLSearchParams(hash.replace(/^#/, ''));
  if (!['1', '2'].includes(q.get('v'))) return null;
  const sport = Object.keys(LINK_CODE).find(k => LINK_CODE[k] === q.get('s')) || 'run';
  const packed = q.get('p') || '';
  if (packed.length > MAX_POINTS * 12) return null;
  const nums = [];
  let v = 0, shift = 0;
  for (const ch of packed) {
    const c = B64.indexOf(ch);
    if (c < 0 || shift > 25) return null;
    v |= (c & 31) << shift;
    if (c & 32) { shift += 5; continue; }
    nums.push(v & 1 ? ~(v >>> 1) : v >>> 1);
    v = 0; shift = 0;
  }
  if (shift || nums.length % 2 || nums.length > 2 * MAX_POINTS) return null;
  const points = [];
  let lat = 0, lng = 0;
  for (let i = 0; i + 1 < nums.length && points.length < MAX_POINTS; i += 2) {
    lat += nums[i]; lng += nums[i + 1];
    if (Math.abs(lat) > 85e5 || Math.abs(lng) > 180e5) return null;
    points.push([lng / 1e5, lat / 1e5]);
  }
  if (!points.length) return null;
  const value = (key, choices) => choices.includes(q.get(key)) ? q.get(key) : choices[0];
  const shape = value('shape', ['one','back','loop']);
  return { sport, points, name: (q.get('n') || '').slice(0, 80), version: q.get('t') || '',
    shape, laps: shape === 'loop' ? Number(value('laps', ['1','2','3','4','5'])) : 1,
    ground: value('ground', ['any','trails','paved']), bike: value('bike', ['road','gravel','mtb']),
    suggested: q.get('suggest') === '1', legacy: q.get('v') === '1' };
}
