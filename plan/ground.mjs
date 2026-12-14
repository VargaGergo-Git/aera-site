// GroundPackFormat.decodeColumnarBody, GroundTileCoordinate.paddedBounds (Aera v13).
export const GROUND_VERSION = 'v13';
const decoder = new TextDecoder();

class Column {
  constructor(bytes) { this.bytes = bytes; this.at = 0; }
  byte() {
    if (this.at >= this.bytes.length) throw new RangeError('Ground tile');
    return this.bytes[this.at++];
  }
  number() {
    let n = 0;
    for (let bit = 0; bit <= 28; bit += 7) {
      const b = this.byte();
      n += (b & 127) * 2 ** bit;
      if (b < 128) return n;
    }
    throw new RangeError('Ground number');
  }
  delta() { const n = this.number(); return n % 2 ? -(n + 1) / 2 : n / 2; }
  take(size) {
    const start = this.at;
    this.at += size;
    if (this.at > this.bytes.length) throw new RangeError('Ground column');
    return this.bytes.subarray(start, this.at);
  }
  table() {
    return Array.from({ length: this.byte() }, () => decoder.decode(this.take(this.byte())));
  }
}

export function readGround(bytes, x, y, project) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (decoder.decode(bytes.subarray(0, 4)) !== 'AGTD' || bytes[4] !== 1 || bytes[5] !== 11 ||
      view.getUint32(6, true) !== x || view.getUint32(10, true) !== y) throw new RangeError('Ground detail');
  const file = new Column(bytes.subarray(14));
  const kinds = file.table(), surfaces = file.table();
  for (let n = file.number(); n > 0; n--) file.take(file.number());
  for (let n = file.number(); n > 0; n--) {
    for (let j = file.number(); j > 0; j--) { file.number(); file.number(); }
  }
  const count = file.number();
  const [kind, flags, surface, sac, tags, low, second, third, sizes, startX, startY, deltaX, deltaY, junctions, fourth] =
    Array.from({ length: 15 }, () => new Column(file.take(file.number())));
  const sparse = (column, value) => {
    const result = new Map();
    if (column.bytes.length) {
      for (let n = column.number(); n; n--) result.set(column.number(), value(column));
    }
    return result;
  };
  const top = sparse(fourth, c => c.byte()), split = sparse(junctions, c => c.number());
  const latitude = r => Math.atan(Math.sinh(Math.PI * (1 - 2 * r / 2048))) * 180 / Math.PI;
  const south = latitude(y + 1), north = latitude(y);
  const dy = 500 / 111132, dx = 500 / (111320 * Math.cos((south + north) * Math.PI / 360));
  const west = x * 360 / 2048 - 180 - dx, width = (360 / 2048 + dx * 2) / 65535, height = (north - south + dy * 2) / 65535;
  let gx = 0, gy = 0;
  const ways = [];
  for (let i = 0; i < count; i++) {
    const k = kinds[kind.byte()], f = flags.byte();
    const material = f & 1 ? surfaces[surface.byte()] : undefined;
    const difficulty = f & 2 ? sac.byte() : 0;
    if (f & 4) tags.number();
    const traits = (f & 32 ? low.byte() : 0) | (f & 64 ? second.byte() << 8 : 0) |
      (f & 128 ? third.byte() << 16 : 0) | ((top.get(i) || 0) << 24);
    const n = sizes.number();
    if (!k || n < 2 || n - 1 > deltaX.bytes.length - deltaX.at) throw new RangeError('Ground way');
    gx += startX.delta();
    gy += startY.delta();
    const props = { kind: k, surface: material, traits, difficulty, oneway: traits & 32768 ? 1 : 0 };
    const keep = Object.hasOwn(BASE, k) && !(traits & 4096) && (!(traits & 4) || traits & (1 << 31));
    let vx = 0, vy = 0, pts = [];
    for (let j = 0; j < n; j++) {
      if (j) {
        vx += deltaX.delta();
        vy += deltaY.delta();
        if (keep && ((!vx && (gx === 0 || gx === 65535)) || (!vy && (gy === 0 || gy === 65535)))) {
          if (pts.length >= 4) ways.push({ props, pts });
          pts = [];
        }
        gx += vx;
        gy += vy;
      }
      if (keep) pts.push(...project(west + gx * width, south - dy + gy * height));
    }
    if (pts.length >= 4) ways.push({ props, pts, start: split.get(i * 2), end: split.get(i * 2 + 1) });
  }
  return ways;
}

// Screens/Map/Engine/{Paths,Engine,Footing,RideStyle}.swift, without a personal history.
const BASE = {
  footway: 1, path: 1, track: 1, pedestrian: 1, living_street: 1, residential: 1.05, cycleway: 1.1,
  unclassified: 1.2, service: 1.3, steps: 1.3, tertiary: 1.6, secondary: 2.8, primary: 4, bridleway: 1,
};
const STREETS = new Set(['living_street','residential','service','unclassified','tertiary','secondary','primary','pedestrian']);
const PAVED = new Set('asphalt paved concrete concrete:plates concrete:lanes chipseal metal paving_stones sett cobblestone pebblestone stone rock wood tartan rubber acrylic'.split(' '));
const GRAVEL = new Set('gravel fine_gravel compacted crushed_stone grade1 grade2'.split(' '));
const DIRT = new Set('ground dirt earth unpaved soil grade3 grade4 grade5 grass sand mud'.split(' '));
const RIDE = { cycleway: .6, residential: .9, living_street: .9, unclassified: .9, service: .9, tertiary: .75,
  secondary: .85, primary: .8, track: 6.5, path: 16, footway: 12, pedestrian: 12, steps: 40 };
const FOOT = { primary: 6, secondary: 4, tertiary: 2 };
const HIKE = { path: .8, track: .8, footway: 1, steps: 1, tertiary: 1.6, secondary: 1.6, primary: 1.6 };
const PAVEMENT = { unclassified: 1.05, tertiary: 1.05, secondary: 1.35, primary: 1.5 };

export function describe(way) {
  let kind = way.kind || (way.class === 'path' ? way.subclass || 'path' : way.class);
  if (kind === 'minor') kind = ['living_street','unclassified'].includes(way.subclass) ? way.subclass : 'residential';
  if (kind === 'bridleway') kind = 'path';
  const street = STREETS.has(kind), s = way.surface;
  const ground = PAVED.has(s) ? 'paved' : GRAVEL.has(s) ? 'gravel' : DIRT.has(s) ? 'dirt' : street ? 'streets' : 'unknown';
  return { ...way, kind, street, ground };
}

export function wayCost(way, { sport, ground = 'any', bike = 'road', suggested = false }) {
  const { kind: k, ground: g, street, traits: t = 0, surface } = way;
  const ride = sport === 'ride', run = sport === 'run', hike = sport === 'hike';
  const own = ride ? way.bicycle : way.foot;
  if (!Object.hasOwn(BASE, k) || (t & 4 && !(ride && t & (1 << 31))) || t & 4096 ||
      ['private','no','use_sidepath','dismount'].includes(own) ||
      (['private','no'].includes(way.access) && !['yes','permissive','designated'].includes(own)) ||
      (ride && (t & 128 || k === 'steps' || way.indoor))) return Infinity;
  if (suggested && (way.difficulty > (hike ? 3 : 2) || (t & 2048 && !(hike && t & 65536)) ||
      (ride && t & (bike === 'mtb' ? 1024 : bike === 'gravel' ? 1280 : 1792)))) return Infinity;
  const paved = g === 'paved' || g === 'streets', track = k === 'track', path = k === 'path';
  const rough = t & 256 || ['mud','soil','grade4','grade5'].includes(surface);
  const firm = g === 'gravel' || (t & 16384 && surface !== 'grade3');
  const marked = t & (65536 | 4194304 | 8388608);
  const footing = t & 2048 ? [1.5,2.5,4,1.25] : surface === 'grass' ? [1.1,1.4,2.4,1] :
    surface === 'sand' ? [1.25,1.8,3.5,1.2] : rough ? [1.3,2.1,3,1.15] : paved ? null :
    firm ? [1,1,1.25,1] : track && !marked ? [1.12,1.7,1.9,1.05] : path || g === 'dirt' ? [1,1,1.8,1] : null;
  let weight = BASE[k] * (ride ? RIDE[k] : hike ? HIKE[k] ?? 1.4 : FOOT[k] ?? 1);
  if (ride) {
    const road = street && k !== 'pedestrian';
    const cycle = !!(t & 32) || way.bicycle === 'designated';
    const trackWeight = bike === 'road' ? 6.5 : bike === 'gravel' ? 1.05 : 1.1;
    if (track) weight = paved ? 1.1 : trackWeight;
    if (path && !paved && !cycle) weight = bike === 'road' ? 16 : bike === 'gravel' ? 6 : 1;
    if (road && !paved) weight = g === 'gravel' ? (.945 + trackWeight) / 2 : trackWeight;
    if (['path','footway','pedestrian'].includes(k) && (cycle || (paved && (t & 64 || ['yes','permissive'].includes(own))))) weight = .75;
    if (road) weight *= t & (1 << 24) ? .52 : cycle ? .72 : 1;
    if ((road || track || k === 'cycleway') && t & (262144 | 524288)) weight *= .82;
    if (bike === 'gravel' && firm) weight *= .9;
    if (bike === 'mtb' && paved && ['primary','secondary','tertiary'].includes(k)) weight *= 1.3;
  } else {
    if (t & 16 && PAVEMENT[k]) weight = 1.05 * (hike ? 1.4 : 1) * PAVEMENT[k];
    if (run && t & (4194304 | 33554432)) weight *= .86;
    else if (t & 131072) weight *= hike ? .86 : .89;
    else if (t & 65536) weight *= hike ? .86 : .91;
    else if (!hike && t & 8388608) weight *= .94;
  }
  if (ground === 'paved') weight *= paved ? 1 : g === 'gravel' ? 3 : g === 'dirt' ? 5 : ['footway','pedestrian','cycleway'].includes(k) ? 1.2 : 3.5;
  if (ground === 'trails') weight *= path || track ? paved ? 1.5 : .75 : k === 'footway' ? paved ? 2.5 : .9 :
    k === 'steps' ? 1 : k === 'cycleway' || k === 'pedestrian' ? 2.5 : 4;
  if (footing) weight *= Math.min(suggested ? Infinity : 1.1, footing[ride ? 2 : run ? 1 : hike ? 3 : 0]);
  return weight;
}
