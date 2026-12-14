import * as gl from './maplibre/maplibre-gl.mjs';
import { breath, routeFeatures } from './stroke.mjs';
import { linkPoint, simplify } from './planner.mjs';

const $ = id => document.getElementById(id);
const empty = () => ({ type: 'FeatureCollection', features: [] });
const segment = (coordinates, properties = {}) => ({ type: 'Feature', properties, geometry: { type: 'LineString', coordinates } });
const styleURL = () => new URL(document.documentElement.dataset.theme === 'dark' ? 'aera-map-dark.json' : 'aera-map-light.json', import.meta.url).href;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const motion = () => ({ duration: reduced.matches ? 0 : 360 });

const TIME_ZONE_CITIES = {
  'Europe/Budapest': [19.0402, 47.4979], 'Europe/Vienna': [16.3738, 48.2082], 'Europe/Berlin': [13.405, 52.52],
  'Europe/Zurich': [8.5417, 47.3769], 'Europe/Prague': [14.4378, 50.0755], 'Europe/Warsaw': [21.0122, 52.2297],
  'Europe/London': [-0.1276, 51.5072], 'Europe/Dublin': [-6.2603, 53.3498], 'Europe/Paris': [2.3522, 48.8566],
  'Europe/Amsterdam': [4.9041, 52.3676], 'America/New_York': [-73.9712, 40.7831], 'America/Chicago': [-87.6298, 41.8781],
  'America/Denver': [-104.9903, 39.7392], 'America/Los_Angeles': [-118.2437, 34.0522], 'Australia/Sydney': [151.2093, -33.8688],
};

function arrow(dark, paired) {
  const canvas = document.createElement('canvas');
  canvas.width = paired ? 56 : 36;
  canvas.height = paired ? 22 : 36;
  const ctx = canvas.getContext('2d');
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(2,2);
  for (const sign of paired ? [1,-1] : [1]) {
    ctx.save();
    ctx.scale(sign,sign);
    if (paired) ctx.translate(8,0);
    ctx.beginPath();
    ctx.arc(0,0, (paired ? 10.5 : 18) / 2 - .675,0,2 * Math.PI);
    ctx.lineWidth = 1.35;
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.strokeStyle = dark ? '#120c04' : '#3a2a12';
    ctx.stroke();
    ctx.strokeStyle = dark ? '#2a1904' : '#2e1a03';
    ctx.lineCap = ctx.lineJoin = 'round';
    const scale = paired ? .72 : 1.4;
    ctx.lineWidth = 1.65 * (paired ? .82 : 1.2) / scale;
    ctx.scale(scale,scale);
    ctx.beginPath();
    ctx.moveTo(-3,0); ctx.lineTo(2.6,0);
    ctx.moveTo(.2,-2.4); ctx.lineTo(2.9,0); ctx.lineTo(.2,2.4);
    ctx.stroke();
    ctx.restore();
  }
  return ctx.getImageData(0,0,canvas.width,canvas.height);
}

export function editor(start, words, handlers) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const home = TIME_ZONE_CITIES[zone] || TIME_ZONE_CITIES['Europe/Budapest'];
  let style = styleURL(), line, profile, pins = [], cursor, pencil = false, stroke, suppress = 0;
  const map = new gl.Map({
    container: 'map', style, locale: words.map, center: start || home, zoom: start ? 14 : 13,
    attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false, touchPitch: false,
  });
  map.touchZoomRotate.disableRotation();
  map.doubleClickZoom.disable();
  let missingMap = false;
  map.on('error', event => {
    if (event.sourceId !== 'ofm' || missingMap) return;
    missingMap = true;
    handlers.error(words.offline);
  });
  map.on('sourcedata', event => {
    if (event.sourceId === 'ofm' && event.sourceDataType === 'content' && event.isSourceLoaded) missingMap = false;
  });
  const centre = () => linkPoint(map.getCenter().wrap().toArray());
  const frame = () => {
    const deck = $('deck').getBoundingClientRect(), h = $('map').offsetHeight;
    if (deck.left < 30 && deck.right < innerWidth * .6) return { left: deck.right + 18, right: 68, top: 20, bottom: 20 };
    return { top: 45, right: 78, bottom: Math.min(h * .55, deck.height + 52), left: 36 };
  };
  function fit() {
    const box = new gl.LngLatBounds();
    if (!line) return;
    line.coords.forEach(p => box.extend(p));
    map.fitBounds(box, { padding: frame(), maxZoom: 16.8, ...motion() });
  }
  const narrow = matchMedia('(max-width:720px)');
  function compactCredit() {
    const details = $('map').querySelector('.maplibregl-ctrl-attrib');
    if (!narrow.matches || !details?.classList.contains('maplibregl-compact')) return;
    details.classList.remove('maplibregl-compact-show');
    details.open = false;
  }
  map.once('load', compactCredit);
  narrow.addEventListener('change', compactCredit);
  let frameWidth = $('map').clientWidth, resizeFrame;
  map.on('resize', () => {
    const width = $('map').clientWidth;
    if (frameWidth === width) return;
    frameWidth = width;
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(fit);
  });

  function focus(p) {
    const padding = frame();
    map.easeTo({ center: p, zoom: Math.max(14.5, map.getZoom()), offset: [(padding.left - padding.right) / 2, (padding.top - padding.bottom) / 2], ...motion() });
  }
  function layers() {
    for (const [layer, id] of [['shade','terrain'], ['paths','trails'], ['tunnel-path','trails'], ['bike-lanes','lanes']]) {
      if (map.getLayer(layer)) map.setLayoutProperty(layer, 'visibility', $(id).checked ? 'visible' : 'none');
    }
    refreshRoute();
  }
  const mpp = zoom => 40075017 * Math.cos(map.getCenter().lat * Math.PI / 180) / (512 * 2 ** zoom);
  function refreshRoute() {
    map.getSource('route')?.setData(routeFeatures(line, profile, $('style').value,
      document.documentElement.dataset.theme === 'dark', mpp(map.getZoom())));
  }
  map.on('zoomend', refreshRoute);
  map.on('style.load', () => {
    map.addLayer({ id: 'bike-lanes', source: 'ofm', 'source-layer': 'transportation', type: 'line', minzoom: 11,
      filter: ['any', ['==', ['get','subclass'], 'cycleway'], ['==', ['get','bicycle'], 'designated']],
      paint: { 'line-color': '#268cbc', 'line-width': 2.4, 'line-opacity': .85 } }, 'label-street');
    const ink = key => getComputedStyle($('map')).getPropertyValue(key).trim();
    map.addSource('route', { type:'geojson', data:empty(), tolerance: .15 });
    const width = pen => {
      const stops = [];
      for (let zoom = 0; zoom <= 24; zoom += .5) stops.push(zoom, pen * breath(mpp(zoom)));
      return ['interpolate',['linear'],['zoom'], ...stops];
    };
    for (const pass of ['route','over']) {
      const trace = (id, filter, paint, cap = 'round') => map.addLayer({
        id: pass + '-' + id, source:'route', type:'line',
        filter:['all', ['==',['get','pass'],pass], filter],
        layout:{ 'line-join':'round', 'line-cap':cap }, paint,
      });
      const base = ['has','base'];
      trace('casing', base, { 'line-color':ink('--casing'), 'line-width':width(7.5) }, pass === 'over' ? 'butt' : 'round');
      trace('line', base, { 'line-color':ink('--marker'), 'line-width':width(5.5) });
      trace('tone', ['has','color'], { 'line-color':['get','color'], 'line-width':width(5.5) });
      trace('dirt', ['has','dash'], { 'line-color':ink('--gap'), 'line-width':width(2.6), 'line-dasharray':[1, 2.5] });
    }
    const dark = document.documentElement.dataset.theme === 'dark';
    map.addImage('arrow', arrow(dark,false), { pixelRatio:2 });
    map.addImage('pair', arrow(dark,true), { pixelRatio:2 });
    map.addLayer({ id:'direction', type:'symbol', source:'route', filter:['has','heading'],
      layout:{ 'icon-image':['case',['get','paired'],'pair','arrow'], 'icon-rotate':['get','heading'],
        'icon-rotation-alignment':'map', 'icon-allow-overlap':false, visibility:cursor ? 'none' : 'visible' } });
    map.addSource('stroke', { type:'geojson', data:empty() });
    map.addLayer({ id:'stroke-line', type:'line', source:'stroke', paint:{ 'line-color':ink('--marker'), 'line-width':4, 'line-dasharray':[1.5,1.5] } });
    layers();
  });
  new MutationObserver(() => {
    if (style !== styleURL()) { style = styleURL(); map.setStyle(style, { diff: false }); }
  }).observe(document.documentElement, { attributeFilter:['data-theme'] });
  new ResizeObserver(() => {
    document.querySelector('.planner').style.setProperty('--dock', ($('deck').offsetHeight + 10) + 'px');
  }).observe($('deck'));
  for (const id of ['terrain','trails','lanes','style']) $(id).onchange = layers;
  $('fit').onclick = fit;
  $('plus').onclick = () => map.zoomIn(motion());
  $('minus').onclick = () => map.zoomOut(motion());
  $('locate').onclick = () => {
    const unavailable = () => handlers.error(words.map['GeolocateControl.LocationNotAvailable']);
    if (!navigator.geolocation) return unavailable();
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      focus([coords.longitude, coords.latitude]);
      handlers.located();
    }, unavailable, { timeout: 10000 });
  };

  function pin(p, i, last) {
    const el = document.createElement('button');
    el.className = 'pin' + (i && last ? ' last' : '');
    const mark = i ? document.createElement('span') : $('origin').querySelector('.flag').cloneNode(true);
    if (i) mark.textContent = i;
    else mark.dataset.title = words.startLabel;
    el.append(mark);
    const title = i ? words.point + ' ' + i : words.startLabel;
    const marker = new gl.Marker({ element: el, draggable:true }).setLngLat(p).addTo(map);
    el.setAttribute('aria-label', title);
    let dragged = false;
    marker.on('dragstart', () => { dragged = true; });
    marker.on('dragend', () => {
      handlers.move(i, linkPoint(marker.getLngLat().wrap().toArray()));
      setTimeout(() => { dragged = false; }, 250);
    });
    el.onclick = e => { e.stopPropagation(); if (!dragged) handlers.select(i); };
    return marker;
  }
  function update(points, route, heights) {
    line = route;
    profile = heights;
    layers();
    pins.forEach(m => m.remove());
    pins = points.map((p, i) => pin(p, i, i === points.length - 1));
  }
  function select(index) { pins.forEach((m, i) => m.getElement().classList.toggle('chosen', index === i)); }
  function scrub(p) {
    if (!!p !== !!cursor && map.getLayer('direction')) map.setLayoutProperty('direction','visibility',p ? 'none' : 'visible');
    if (!p) { cursor?.remove(); cursor = null; return; }
    if (!cursor) {
      const el = document.createElement('div');
      el.className = 'scrub-dot';
      cursor = new gl.Marker({ element: el }).setLngLat(p).addTo(map);
    } else cursor.setLngLat(p);
  }
  const canvas = map.getCanvas();
  function draw(on) {
    pencil = on;
    $('map').classList.toggle('pencil', on);
    if (on) map.dragPan.disable();
    else map.dragPan.enable();
  }
  function coordinate(e) {
    const box = canvas.getBoundingClientRect();
    return map.unproject([e.clientX - box.left, e.clientY - box.top]).wrap().toArray();
  }
  canvas.addEventListener('pointerdown', e => {
    if (!pencil || !e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    stroke = [coordinate(e)];
  });
  canvas.addEventListener('pointermove', e => {
    if (!stroke || !e.isPrimary) return;
    stroke.push(coordinate(e));
    map.getSource('stroke')?.setData(segment(stroke));
  });
  function stop(e) {
    if (!stroke || !e.isPrimary) return;
    const path = stroke;
    stroke = null;
    suppress = performance.now() + 320;
    map.getSource('stroke')?.setData(empty());
    if (e.type === 'pointercancel') return;
    const metres = 40075017 * Math.cos(path[0][1] * Math.PI / 180) / (512 * 2 ** map.getZoom());
    let tolerance = Math.max(10, metres * 7), points = simplify(path, tolerance);
    while (points.length > 12) { tolerance *= 1.5; points = simplify(path, tolerance); }
    handlers.stroke(points.map(linkPoint));
  }
  canvas.addEventListener('pointerup', stop);
  canvas.addEventListener('pointercancel', stop);
  map.on('click', e => {
    if (performance.now() < suppress || pencil || e.originalEvent.target.closest?.('.pin')) return;
    if (map.getZoom() < 11) {
      map.easeTo({ center:e.lngLat, zoom:Math.min(13, map.getZoom() + 3), ...motion() });
      return handlers.error(words.zoom);
    }
    const xy = e.point;
    let insert = null;
    if (line && map.getLayer('route-line') && map.queryRenderedFeatures([[xy.x - 6, xy.y - 6],[xy.x + 6, xy.y + 6]], { layers:['route-line'] }).length) {
      let best = Infinity;
      for (let i = 1; i < line.coords.length; i++) {
        const a = map.project(line.coords[i - 1]), b = map.project(line.coords[i]);
        const dx = b.x - a.x, dy = b.y - a.y;
        const t = Math.max(0, Math.min(1, ((xy.x - a.x) * dx + (xy.y - a.y) * dy) / (dx * dx + dy * dy)));
        const d = Math.hypot(xy.x - a.x - t * dx, xy.y - a.y - t * dy);
        if (d < best) { best = d; insert = line.stops.findIndex(v => v >= line.cumulative[i]); }
      }
    }
    handlers.place(linkPoint(e.lngLat.wrap().toArray()), insert);
  });

  function search(query) {
    const normalize = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase();
    const q = normalize(query.trim());
    if (!q) return [];
    const exact = /^(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)$/.exec(q);
    if (exact && Math.abs(+exact[1]) <= 85 && Math.abs(+exact[2]) <= 180) return [[query, [+exact[2], +exact[1]], false]];
    const choices = new Map();
    const add = (name, p, area) => {
      if (name && normalize(name).includes(q) && !choices.has(name)) choices.set(name, [name, p, area]);
    };
    for (const [zone, p] of Object.entries(TIME_ZONE_CITIES)) add(zone.split('/').at(-1).replaceAll('_',' '), p, true);
    for (const f of map.queryRenderedFeatures()) {
      if (!f.layer.id.startsWith('label-')) continue;
      const name = f.properties['name:' + document.documentElement.lang.split('-')[0]] || f.properties.name || f.properties['name:en'];
      let p = f.geometry.coordinates;
      while (Array.isArray(p[0])) p = p[Math.floor(p.length / 2)];
      add(name, p, f.sourceLayer === 'place');
    }
    return [...choices.values()].sort(([a],[b]) => normalize(a).indexOf(q) - normalize(b).indexOf(q)).slice(0, 8);
  }
  return { centre, fit, focus, update, select, scrub, draw, search };
}
