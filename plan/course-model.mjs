import { along } from './profile.mjs';

export const courses = ['zermatt-five-lakes', 'new-york-city-marathon', 'danube-embankment-10k'];

function decode(poly) {
  let index = 0, lat = 0, lon = 0;
  const next = () => {
    let n = 0, shift = 0, part;
    do {
      part = poly.charCodeAt(index++) - 63;
      n |= (part & 31) << shift;
      shift += 5;
    } while (part >= 32);
    return n & 1 ? ~(n >> 1) : n >> 1;
  };
  const coords = [];
  while (index < poly.length) {
    lat += next();
    lon += next();
    coords.push([lon / 1e5, lat / 1e5]);
  }
  return coords;
}

const mercator = ([lon, lat]) => [lon, -Math.asinh(Math.tan(lat * Math.PI / 180)) * 180 / Math.PI];
export const limit = (x, a, b) => Math.min(b, Math.max(a, x));
export function bounds(points) {
  const x = points.map(p => p[0]), y = points.map(p => p[1]);
  return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)];
}

export function prepare(raw) {
  const coords = decode(raw.poly);
  const metres = raw.surface.at(-1)?.[1] || raw.km * 1000;
  // Match the flat plane centred on Away.corridor, including the final partial height sample.
  const [west, south, east, north] = bounds(coords);
  const scale = 111320 * Math.cos((south + north) * Math.PI / 360);
  const cumulative = [0];
  for (let i = 1; i < coords.length; i++) {
    const [lon, lat] = coords[i], [x, y] = coords[i - 1];
    cumulative.push(cumulative[i - 1] + Math.hypot((lon - x) * scale, (lat - y) * 111132));
  }
  const line = {coords, metres, stops:[0,metres], ground:[], cumulative:cumulative.map(d => d / cumulative.at(-1) * metres)};
  const nw = mercator([west,north]), se = mercator([east,south]);
  const size = Math.max(se[0] - nw[0], se[1] - nw[1]) * raw.mapSpan;
  const project = coord => mercator(coord).map((v,i) => .5 + (v - (nw[i]+se[i])/2) / size);
  const points = line.coords.map(project);
  const point = m => project(along(line,m));
  function segment(from,to) {
    const path = [point(from)];
    for (let i = 1; i < points.length - 1; i++) {
      if (line.cumulative[i] > from && line.cumulative[i] < to) path.push(points[i]);
    }
    path.push(point(to));
    return path;
  }
  const water = raw.aid.map(stop => ({...stop, water:true}));
  const stops = [...raw.highlights, ...water].sort((a,b) => a.km-b.km)
    .map(stop => ({...stop, at:limit(stop.km*1000, 0, metres)}));
  const {profile} = raw;
  const curve = profile.map((v,i) => {
    const w = profile.slice(Math.max(0,i-3),i+4);
    return w.reduce((a,b) => a+b,0)/w.length;
  });
  const grade = [];
  let start = 0;
  for (const [a,b,key] of raw.grade) {
    if (a > start) grade.push([start,a,'0']);
    grade.push([a,b,key]);
    start = b;
  }
  if (start < metres) grade.push([start, metres, '0']);
  const surface = raw.surface.map(([lo,hi,key]) => [lo,hi,key==='streets'?'Paved':key[0].toUpperCase()+key.slice(1)]);
  return {...raw, surface, grade, points, point, segment, project, line, metres, stops, curve};
}

// PageHillsKey groups short categories while keeping busy roads and major cycle paths visible.
export function legend(course, look) {
  const lengths = new Map();
  for (const [a,b,key] of course[look]) lengths.set(key,(lengths.get(key)||0)+b-a);
  const item = (name, keys) => ({name, keys, length:keys.reduce((sum,k) => sum+(lengths.get(k)||0),0)});
  if (look === 'grade') {
    const categories = [item('flat',['0']),item('up',['1','2','3']),item('Downhill',['-1','-2','-3'])];
    return categories.filter(c => c.length >= 50).map(c => ({...c, keys:c.keys.filter(k=>lengths.has(k))}));
  }
  const busy = course.way.filter(r => r[2]==='Busy road').reduce((n,[a,b]) => n+b-a,0);
  const road = look==='surface' && busy>=50;
  const room = road ? 3 : 4;
  let keys = [...lengths.keys()].filter(k=>lengths.get(k)>=50).sort((a,b)=>lengths.get(b)-lengths.get(a));
  if (look==='way' && keys.length>room) {
    const keep = keys.filter(k=>k==='Busy road'||(k==='Cycle path' && lengths.get(k)>=course.metres*.05));
    const remaining = keys.filter(k=>!keep.includes(k));
    keys = [...keep,...remaining.splice(0,room-1-keep.length)].sort((a,b)=>lengths.get(b)-lengths.get(a)).concat(remaining);
  }
  const rest = keys.length>room ? keys.splice(room-1) : [];
  const items = keys.map(k=>item(k,[k]));
  if (rest.length) items.push(item('Other',rest));
  if (road) items.push({name:'Busy road',length:busy,keys:['Busy road'],bar:true});
  return items;
}

const palette = {
  '0':['#8e939e','#6e737c'], '1':['#f48498','#e85d75'], '2':['#e03e6d','#c92455'], '3':['#b31d66','#8c104e'],
  '-1':['#64d2da','#2faab5'], '-2':['#2ea6c8','#1680a6'], '-3':['#246eb9','#154f96'],
  Paved:['#b4b8c2','#b9bcc4'], Dirt:['#a8703c','#8a5a2e'], Gravel:['#c9b899','#a08a66'],
  Footpath:['#62b783','#3e9a62'], Track:['#a98452','#94713f'], 'Cycle path':['#6fa8dc','#3f7fbf'],
  Steps:['#b48edc','#8a5cc0'], 'Busy road':['#e96a5c','#c8473a'], Road:['#777b86','#7c7f88'],
  'Across fields':['#dccb6e','#b9a640'], 'Through woods':['#3f8f63','#2f7a50'], 'Across grass':['#a9d36f','#7fae3f'],
  'Your own trail':['#eadbb8','#d9c594']
};

export function tone(key, dark) {
  return (palette[key==='Quiet street'?'Paved':key] || palette['0'])[dark ? 0 : 1];
}
