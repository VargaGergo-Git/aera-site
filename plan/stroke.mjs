import { along } from './profile.mjs';

// LineMarks.breath changes the pen width, never the positions used for distance or export.
export function breath(mpp) {
  if (mpp <= 0) return 1;
  if (mpp <= 3) return 1.10;
  if (mpp >= 128) return .54;
  const [a, b, near, far] = mpp <= 32 ? [3,32,1.10,.86] : [32,128,.86,.54];
  const t = Math.log2(mpp / a) / Math.log2(b / a);
  return near + (far - near) * t * t * (3 - 2 * t);
}

const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const length = v => Math.hypot(v[0], v[1]);

// Find the short stretches needing their own edge, in metres along the original line.
// Look on both sides of each junction so a bend, spur or retraced path never cuts itself.
function crossings(line, delta, width) {
  const {coords, cumulative, metres} = line;
  const roads = [];
  let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity;
  for (const [x,y] of coords) {
    west = Math.min(west,x); east = Math.max(east,x);
    south = Math.min(south,y); north = Math.max(north,y);
  }
  const axis = east - west > north - south ? 0 : 1, otherAxis = 1 - axis;
  for (let i = 1; i < coords.length; i++) {
    const a = coords[i - 1], b = coords[i];
    roads.push({ i, a, d:delta(a,b), left:Math.min(a[axis],b[axis]), right:Math.max(a[axis],b[axis]),
      low:Math.min(a[otherAxis],b[otherAxis]), high:Math.max(a[otherAxis],b[otherAxis]) });
  }
  roads.sort((a,b) => a.left - b.left);
  const hits = [], spans = [];
  const at = (road, f) => cumulative[road.i - 1] + f * (cumulative[road.i] - cumulative[road.i - 1]);
  const arm = d => {
    const before = along(line,d - 2 * width), p = along(line,d), after = along(line,d + 2 * width);
    const a = delta(before,p), b = delta(p,after);
    return { d, a, b, through:dot(a,b) > .65 * length(a) * length(b), dir:delta(before,after) };
  };
  for (let i = 0; i < roads.length; i++) {
    const u = roads[i];
    for (let j = i + 1; j < roads.length && roads[j].left <= u.right; j++) {
      const v = roads[j];
      if (u.high < v.low || u.low > v.high || Math.abs(u.i - v.i) < 2) continue;
      const det = cross(u.d,v.d);
      if (!det) continue;
      const q = delta(u.a,v.a), t = cross(q,v.d) / det, s = cross(q,u.d) / det;
      if (t < 0 || t > 1 || s < 0 || s > 1) continue;
      const first = at(u,t), second = at(v,s);
      if (Math.abs(first - second) < 30) continue;
      const a = arm(Math.min(first,second)), b = arm(Math.max(first,second));
      const road = b.through ? b : a.through ? a : null;
      if (!road) continue;
      const other = road === a ? b : a;
      const turn = other.through ? other.dir : [other.a,other.b].find(d =>
        Math.abs(cross(road.dir,d)) >= .5 * length(road.dir) * length(d) && length(d) >= width);
      if (!turn) continue;
      const norm = length(road.dir) * length(turn);
      const sine = Math.abs(cross(road.dir,turn)) / norm;
      if (sine < Math.sin(35 * Math.PI / 180)) continue;
      const half = width * Math.max(1.5, .5 + (1 + Math.abs(dot(road.dir,turn)) / norm) / (2 * sine));
      if (road.d < half || road.d + half > metres) continue;
      hits.push(road.d);
      spans.push([road.d - half, road.d + half]);
    }
  }
  const over = [];
  for (const [lo, hi] of spans.sort((a,b) => a[0] - b[0])) {
    const last = over.at(-1);
    if (last && last[1] >= lo) last[1] = Math.max(last[1], hi);
    else over.push([lo,hi]);
  }
  return { hits, over };
}

function directions(line, mpp, delta, hits) {
  const {coords, metres, stops} = line;
  const paired = coords.length % 2 === 1 && coords.every((p,i) =>
    i >= coords.length / 2 || (p[0] === coords.at(-1-i)[0] && p[1] === coords.at(-1-i)[1]));
  const total = paired ? metres / 2 : metres;
  const gap = [25,50,75,100,150,200,250,300,400,500,750,1000,1500,2000,3000,5000].find(g => g >= mpp * 92) ?? 10000;
  const keepClear = [...stops, ...hits].map(d => along(line,d));
  const arrows = [];
  for (let d = gap / 2; d < total - gap / 3; d += gap) {
    const p = along(line,d);
    if (keepClear.some(q => length(delta(p,q)) < 30 * mpp)) continue;
    const a = delta(along(line,d - 11 * mpp),p), b = delta(p,along(line,d + 11 * mpp));
    if (dot(a,b) <= Math.cos(Math.PI / 8) * length(a) * length(b)) continue;
    const [x,y] = delta(along(line,d - 3.5 * mpp), along(line,d + 3.5 * mpp));
    arrows.push({ type:'Feature', properties:{ heading:Math.atan2(-y,x) * 180 / Math.PI, paired },
      geometry:{ type:'Point', coordinates:p } });
  }
  return arrows;
}

const segment = (coordinates, properties = {}) => ({ type: 'Feature', properties, geometry: { type: 'LineString', coordinates } });

export function routeFeatures(line, profile, style, dark, mpp) {
  const data = { type:'FeatureCollection', features:[] };
  if (!line || line.coords.length < 2) return data;
  const east = 111320 * Math.cos(line.coords[0][1] * Math.PI / 180);
  const delta = (a,b) => [(b[0] - a[0]) * east, (b[1] - a[1]) * 111132];
  const { hits, over } = crossings(line, delta, 7.5 * mpp * breath(mpp));
  const neutral = dark ? '#8e939e' : '#6e737c';
  const paved = dark ? '#b4b8c2' : '#b9bcc4';
  const surface = { paved, streets:paved, gravel:dark ? '#c9b899' : '#a08a66', dirt:dark ? '#a8703c' : '#8a5a2e' };
  const climb = dark ? ['#f48498','#e03e6d','#b31d66'] : ['#e85d75','#c92455','#8c104e'];
  const descent = dark ? ['#64d2da','#2ea6c8','#246eb9'] : ['#2faab5','#1680a6','#154f96'];
  const tones = line.ground.map((ground, i) => {
    let color;
    if (style === 'surface') color = surface[ground] || neutral;
    if (style === 'grade' && profile?.length > 1) {
      const j = Math.min(profile.length - 2, Math.floor((line.cumulative[i] + line.cumulative[i + 1]) / 50));
      const grade = (profile[j + 1] - profile[j]) / 25;
      const band = Math.min(3, Math.floor(Math.abs(grade) * 20));
      color = band ? (grade > 0 ? climb : descent)[band - 1] : neutral;
    }
    const dash = !color && ['gravel','dirt'].includes(ground);
    return color || (dash ? 'dash' : null);
  });

  // Preserve the surface or slope of this pass, even when it changes inside the crossing.
  function pass(id, from, to, start) {
    const points = [along(line,from)];
    data.features.push(segment(points,{ pass:id, base:true }));
    let previous, run;
    for (let i = start; i < tones.length && line.cumulative[i] < to; i++) {
      const tone = tones[i];
      if (tone && tone !== previous) {
        run = [points.at(-1)];
        data.features.push(segment(run, tone === 'dash' ? { pass:id, dash:true } : { pass:id, color:tone }));
      }
      previous = tone;
      points.push(line.cumulative[i + 1] <= to ? line.coords[i + 1] : along(line,to));
      if (tone) run.push(points.at(-1));
    }
  }
  pass('route',0,line.metres,0);
  let start = 0;
  for (const [from,to] of over) {
    while (line.cumulative[start + 1] <= from) start++;
    pass('over',from,to,start);
  }
  data.features.push(...directions(line,mpp,delta,hits));
  return data;
}
