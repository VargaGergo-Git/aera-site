import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { AeraPaths, encodeLink, decodeLink, gpx, joinLegs, MAX_GPX_POINTS, project, routeLeg, unproject } from '../plan/planner.mjs';
import { describe, GROUND_VERSION, readGround, wayCost } from '../plan/ground.mjs';
import { measure, along, reversedPoints, separation, profileFor, routeMinutes, cost, pixels, elevations, reading, terrainURL } from '../plan/profile.mjs';
import { buildLine, lengthBand, resizeLoop, solve } from '../plan/solve.mjs';
import { findSights, unpack } from '../plan/sights.mjs';
import { qrSvg } from '../plan/qr.mjs';
import { breath, routeFeatures } from '../plan/stroke.mjs';
import relay from '../worker/planner-tiles.js';

const file = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const sample = { sport:'run', points:[[19.04796,47.52511],[19.04745,47.52858]], laps:1, ground:'any', bike:'road',
  shape:'one', suggested:false, version:'v13', name:'Margit & Árpád <5>', legacy:false };

test('every home edition links to the route samples and keeps its map styles', () => {
  for (const prefix of ['', 'de/', 'es/', 'fr/', 'hu/', 'it/', 'ja/', 'pt-br/', 'pt-pt/', 'zh-hant/']) {
    const doc = file('plan/' + prefix + 'index.html');
    const home = file((prefix.slice(0, -1) || 'index') + '.html');
    assert.ok(home.includes('href="/plan/' + prefix + '"'));
    assert.doesNotMatch(home, /href="\/plan\/[^"]*[?#]/);
    const ids = [...doc.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
    assert.equal(new Set(ids).size, ids.length);
  }
  for (const theme of ['light','dark']) {
    const style = JSON.parse(file('plan/aera-map-' + theme + '.json'));
    assert.deepEqual(style.sources.dem.tiles, ['/plan/tiles/terrarium/{z}/{x}/{y}.png']);
    assert.equal(style.sources.dem.encoding, 'terrarium');
    assert.ok(style.layers.some(l => l.type === 'hillshade' && l.source === 'dem'));
  }
});

const app = new URL('../../Aera/Aera/', import.meta.url);
test('LineMarks stroke breathes with scale, with no change to the measured route or GPX', () => {
  assert.deepEqual([0,1,3,32,64,128,250].map(breath), [1,1.1,1.1,.86,.7,.54,.54]);
  const line = measure([{coords:[[0,0],[.01,.01],[0,.01],[.01,0]],ground:['paved','gravel','dirt']}]);
  const original = structuredClone(line);
  const features = (mode, heights) => routeFeatures(line, heights, mode, false, 2).features;
  const route = features('standard');
  const overlay = route.filter(f => f.properties.pass === 'over');
  assert.equal(overlay.length, 2);
  assert.ok(overlay[1].properties.dash);
  const [a,b] = overlay[0].geometry.coordinates;
  assert.ok(a[0] < .005 && a[1] > .005 && b[0] > .005 && b[1] < .005);
  const surface = features('surface');
  assert.equal(surface.find(f => f.properties.pass === 'over' && f.properties.color).properties.color, '#8a5a2e');
  const heights = Array.from({ length:200 }, (_,i) => i < 80 ? i * 4 : 640 - i * 4);
  assert.equal(features('grade',heights).find(f => f.properties.pass === 'over' && f.properties.color).properties.color, '#154f96');
  assert.deepEqual(line,original);
  assert.equal(gpx('Aera','run',joinLegs([line])),gpx('Aera','run',joinLegs([original])));
});

test('a shared junction chooses the through road, and paired arrows stay off the turn', () => {
  const draw = coords => routeFeatures(measure([{coords,ground:[]}]), null, 'standard', true, 2).features;
  const junction = draw([[0,0],[.01,0],[.01,.01],[.005,.01],[.005,0],[0,0]]);
  const across = junction.filter(f => f.properties.pass === 'over' && f.properties.base);
  assert.equal(across.length,1);
  assert.ok(across[0].geometry.coordinates.every(p => p[1] === 0));
  const one = draw([[0,0],[.01,0]]);
  const back = draw([[0,0],[.01,0],[0,0]]);
  const here = f => f.geometry.type === 'Point';
  assert.ok(one.filter(here).length > 1);
  assert.equal(one.filter(here).length,back.filter(here).length);
  assert.ok(back.filter(here).every(f => f.properties.paired));
  assert.ok(one.filter(here).every(f => !f.properties.paired && Math.abs(f.properties.heading) < .01));
  assert.ok(back.every(f => f.properties.pass !== 'over'));
});

test('landmark search reads the app’s offline pack in English and local spelling', async () => {
  const pack = readFileSync(new URL('../plan/world-sights.bin', import.meta.url));
  if (existsSync(app)) assert.deepEqual(pack, readFileSync(new URL('Screens/Map/Map.bundle/world-sights.bin', app)));
  const sights = await unpack(new Response(pack).body);
  assert.equal(sights.length, 50000);
  const bastion = [19.0347, 47.5022];
  assert.deepEqual(findSights(sights, 'halaszbastya')[0], ['Halászbástya', bastion, false]);
  assert.deepEqual(findSights(sights, 'Fisherman’s Bastion')[0], ["Fisherman's Bastion", bastion, false]);
  assert.deepEqual(findSights(sights, 'Ｅｉｆｆｅｌ Tower')[0], ['Eiffel Tower', [2.2945,48.8583], false]);
  assert.deepEqual(findSights(sights, '…'), []);
});

test('map layers and live path and elevation requests match the iPhone checkout', { skip:!existsSync(app) }, async t => {
  const native = path => readFileSync(new URL(path, app), 'utf8');
  for (const scheme of ['light','dark']) {
    const name = 'aera-map-' + scheme + '.json';
    const phone = JSON.parse(native('Core/Map/' + name));
    const web = JSON.parse(file('plan/' + name));
    assert.equal(web.sources.ofm.url, phone.sources.ofm.url);
    assert.equal(web.sources.dem.encoding, phone.sources.dem.encoding);
    assert.equal(web.sources.dem.tileSize, phone.sources.dem.tileSize);
    assert.deepEqual(web.layers.map(l => [l.id,l.type,l.paint]), phone.layers.map(l => [l.id,l.type,l.paint]));
  }
  const host = native('Core/Ground/GroundOwnTiles.swift').match(/liveHostURL = URL\(string: "([^"]+)"/)[1];
  const version = native('Core/Ground/GroundPackFormat.swift').match(/static let version = (\d+)/)[1];
  const zoom = native('Core/Ground/GroundTileCoordinate.swift').match(/static let zoom = (\d+)/)[1];
  const terrain = native('Screens/Map/Layers/ReliefTiles.swift').match(/static let heights = "([^"]+)"/)[1];
  const level = native('Screens/Map/Engine/Terrain.swift').match(/static let zoom = (\d+)/)[1];
  assert.equal(GROUND_VERSION, 'v' + version);
  const seen = [];
  t.mock.method(globalThis, 'fetch', async url => { seen.push(url); return new Response(groundTile()); });
  const request = url => relay.fetch(new Request('https://aerahealth.app' + url));
  await new AeraPaths(request).load(1024, 1024);
  await request(terrainURL(2264,1432));
  assert.deepEqual(seen, [
    host + '/v' + version + '/' + zoom + '/1024/1024.d',
    terrain.replace('{z}',level).replace('{x}',2264).replace('{y}',1432),
  ]);
});

test('URL and QR retain route intent, activity, source version and Unicode name', () => {
  for (const shape of ['one','loop','back']) {
    const request = { ...sample, shape, laps:shape === 'loop' ? 5 : 1, ground:'paved', bike:'gravel', sport:'ride', suggested:true };
    const hash = encodeLink(request);
    assert.deepEqual(decodeLink('#' + hash), request);
    assert.match(qrSvg('https://aerahealth.app/plan/#' + hash), /^<svg/);
  }
  assert.deepEqual(decodeLink('#v=1&s=r&p=-niiJ4po0D2VlD').points, sample.points);
  for (const bad of ['_','AA_','%%%','A','A'.repeat(122)]) assert.equal(decodeLink('#v=2&s=r&p=' + bad), null);
});

test('GPX keeps every lap, XML escapes and the app import point limit', () => {
  const leg = { coords:[[1,2], [1.01,2.1], [1.02,2], [1,2]] };
  const path = joinLegs([leg,leg,leg]);
  assert.equal(path.length, 10);
  const xml = gpx(sample.name, 'hike', path);
  assert.match(xml, /Margit &amp; Árpád &lt;5&gt;/);
  assert.match(xml, /<type>hiking<\/type>/);
  assert.equal(xml.match(/<rtept /g).length, 10);
  const dense = Array.from({length:5000}, (_, i) => [1 + i / 1e5,2 + .001 * Math.sin(i / 20)]);
  assert.ok(joinLegs([{ coords:dense }]).length <= MAX_GPX_POINTS);
});

test('GPX keeps both laps and every reversal on a straight road over the iPhone point limit', () => {
  const out = Array.from({length:1101}, (_, i) => [19 + i / 1e5,47.5]);
  const lap = { coords:out.concat(out.toReversed().slice(1)) };
  const expected = [out[0], out.at(-1), out[0], out.at(-1), out[0]];
  assert.deepEqual(joinLegs([lap, lap]), expected);
  const leg = { coords:out, ground:[] }, back = { coords:out.toReversed(), ground:[] };
  assert.deepEqual(joinLegs([measure([leg, back, leg, back])]), expected);
});

test('a shared route cannot silently switch to a different map when the original is gone', async t => {
  const requests = [];
  t.mock.method(globalThis, 'fetch', async url => { requests.push(url); return new Response(null, {status:404}); });
  await assert.rejects(solve({ ...sample, version:'old-week' }), {code:'mapVersion'});
  assert.ok(requests.length && requests.every(url => url.includes('/planet/old-week/')));
});

test('relay only forwards approved tile coordinates and the read method', async t => {
  const seen = [];
  t.mock.method(globalThis, 'fetch', async (url, opts) => { seen.push([url, opts]); return new Response('ok'); });
  const call = (path, method = 'GET') => relay.fetch(new Request('https://aerahealth.app/plan/tiles/' + path,
    { method, headers:{ Cookie:'ignore', Referer:'https://example.com' } }));
  await call('v13/11/1132/716.d?name=ignore#route');
  await call('terrarium/12/2264/1432.png', 'HEAD');
  for (const path of ['v13/11/2048/716.d', 'v13/11/1/1.d/x', 'v13/11/1/02.d', 'v13/11/1/1.s', 'terrarium/12/4096/0.png', 'http://example.org']) {
    assert.equal((await call(path)).status, 404);
  }
  assert.equal((await call('v13/11/1/1.d', 'POST')).status, 405);
  assert.deepEqual(seen, [
    ['https://tiles.aerahealth.app/v13/11/1132/716.d', { method:'GET', redirect:'error' }],
    ['https://elevation-tiles-prod.s3.amazonaws.com/terrarium/12/2264/1432.png', { method:'HEAD', redirect:'error' }],
  ]);
});

function groundTile(oneWay = false, width = 8000, height = 8000) {
  const encoded = n => n >= 128 ? [128 | n & 127, ...encoded(n >> 7)] : [n];
  const delta = n => encoded(n < 0 ? -2 * n - 1 : n * 2);
  const header = [...Buffer.from('AGTD'), 1,11, 0,4,0,0, 0,4,0,0];
  const names = [1,7,...Buffer.from('footway'),1,7,...Buffer.from('asphalt'),0,0];
  const columns = [[0],[oneWay ? 65 : 1],[0],[],[],[],oneWay ? [128] : [],[],[5],delta(29000),delta(29000),
    [width,-width,-width,width].flatMap(delta),[0,height,-height,-height].flatMap(delta),[],[]];
  return Uint8Array.from([...header, ...names, 1, ...columns.flatMap(c => [...encoded(c.length), ...c])]);
}

test('Aera only reads v13 detail tiles at their exact address and honours delta-of-delta points', () => {
  const bytes = groundTile();
  const [{props,pts}] = readGround(bytes, 1024, 1024, project);
  assert.equal(props.kind, 'footway');
  assert.equal(props.surface, 'asphalt');
  assert.equal(pts.length, 10);
  assert.deepEqual(pts.slice(-2), pts.slice(0, 2));
  assert.throws(() => readGround(bytes, 1025, 1024, project));
  bytes[4] = 0;
  assert.throws(() => readGround(bytes, 1024, 1024, project));
});

test('route shapes, joins, surfaces, cached native requests, zero-length and distant legs', async () => {
  const bytes = groundTile();
  const [{pts}] = readGround(bytes, 1024, 1024, project);
  const calls = [];
  const paths = new AeraPaths(async (url, opts) => {
    calls.push(url); assert.equal(opts.credentials, 'omit');
    return new Response(bytes);
  });
  const a = unproject(pts[0],pts[1]), b = unproject(pts[2],pts[3]);
  const plan = { ...sample, points:[a,b] };
  const one = await buildLine(plan, paths);
  assert.ok(one.metres > 2000);
  assert.ok(one.ground.every(g => g === 'paved'));
  const back = await buildLine({ ...plan, shape:'back' }, paths);
  assert.ok(Math.abs(back.metres - one.metres * 2) < .001);
  assert.deepEqual(back.coords[0], back.coords.at(-1));
  const loop = await buildLine({ ...plan, shape:'loop' }, paths);
  assert.ok(loop.metres > one.metres * 3);
  assert.deepEqual(loop.coords[0], loop.coords.at(-1));
  assert.deepEqual(calls, ['/plan/tiles/v13/11/1024/1024.d']);
  await assert.rejects(routeLeg(paths, a, a, 'walk'), { code:'snap' });
  await assert.rejects(routeLeg(paths, a, [45, 50], 'walk'), { code:'far' });
});

test('a loop follows the app’s preference for continuing over reversing the last stretch', async () => {
  for (const [width, height] of [[675,1350],[482,964]]) {
    const bytes = groundTile(false, width, height);
    const [{pts}] = readGround(bytes, 1024, 1024, project);
    const paths = new AeraPaths(async () => new Response(bytes));
    const points = [unproject(pts[0],pts[1]), unproject(pts[2],pts[3])];
    const loop = await buildLine({ ...sample, points, shape:'loop' }, paths);
    assert.ok(loop.metres > loop.stops[1] * 5);
  }
});

test('a loop can reuse the same paths within a 150 m walk of its start', async () => {
  for (const width of [120, 476]) {
    const bytes = groundTile(false, width, width * 2);
    const [{pts}] = readGround(bytes, 1024, 1024, project);
    const paths = new AeraPaths(async () => new Response(bytes));
    const points = [unproject(pts[0],pts[1]), unproject(pts[2],pts[3])];
    const loop = await buildLine({ ...sample, points, shape:'loop' }, paths);
    assert.ok(loop.stops[1] < 150);
    assert.deepEqual(loop.coords, [points[0],points[1],points[0]]);
  }
});

test('a short final edge beyond 150 m on foot still discourages a U-turn inside the 150 m circle', async () => {
  const bytes = groundTile(false, 380, 600);
  const [{pts}] = readGround(bytes, 1024, 1024, project);
  const paths = new AeraPaths(async () => new Response(bytes));
  const a = unproject(pts[0],pts[1]), b = unproject(pts[2],pts[3] + (pts[5] - pts[3]) / 5);
  const loop = await buildLine({ ...sample, points:[a,b], shape:'loop' }, paths);
  assert.ok(separation(a,b) < 150);
  assert.ok(loop.stops[1] > 150);
  assert.ok(loop.metres > 600);
});

test('a pavement beside the way out counts as the same path up to 15 m away', async () => {
  const paths = new AeraPaths(async () => new Response(groundTile()));
  const [{info}] = (await paths.load(1024,1024)).values().next().value;
  const x = 8192 * 4096 + 1000, y = x;
  const points = [unproject(x,y), unproject(x+700,y)];
  // One projected unit is about 60 cm here. The other route is about 72 m away.
  for (const side of [25, 26]) {
    const around = offset => ({ info, pts:[x,y, x,y+offset, x+700,y+offset, x+700,y] });
    const roads = [{ info, pts:[x,y, x+700,y] }, around(side), around(-120)];
    const tiles = { version:'parallel-'+side, get:(i,j) => i===8192 && j===8192 ? roads : [] };
    const line = await buildLine({ ...sample, points, shape:'loop' }, tiles);
    const chosen = project(...line.coords[2])[1] - y;
    assert.ok(Math.abs(chosen - (side === 25 ? -120 : 26)) < .01, String(chosen));
  }
});

test('Reverse starts along the return leg of a one-point loop, even across laps and a shared link', async () => {
  const bytes = groundTile(false, 1600, 1600);
  const [{pts}] = readGround(bytes, 1024, 1024, project);
  const paths = new AeraPaths(async () => new Response(bytes));
  const points = [unproject(pts[0],pts[1]), unproject(pts[2],pts[3])];
  const plan = decodeLink(encodeLink({ ...sample, points, shape:'loop', laps:2 }));
  const loop = await buildLine(plan, paths);
  const reversed = reversedPoints(plan, loop);
  assert.equal(reversed.length, 3);
  assert.deepEqual([reversed[0], reversed[2]], plan.points);
  const halfwayHome = along(loop, (loop.stops[1] + loop.metres) / 2);
  assert.ok(separation(reversed[1], halfwayHome) < 1);
  const shared = decodeLink(encodeLink({ ...plan, points:reversed }));
  assert.deepEqual(shared.points, reversed);
  assert.equal(shared.laps, 2);
  const other = await buildLine(shared, paths);
  assert.ok(Math.abs(other.metres - loop.metres) < 2);
  assert.deepEqual(other.coords[0], loop.coords[0]);
  assert.deepEqual(other.coords[1], loop.coords.at(-2));
  assert.deepEqual(reversedPoints(shared, other), [reversed[0], reversed[2], reversed[1]]);
});

test('Reverse preserves an out-and-back start and skips a short return or a pin beside an endpoint', () => {
  const a = [0,0], b = [0,.001];
  const plan = { ...sample, points:[a,b] };
  assert.deepEqual(reversedPoints(plan), [b,a]);
  assert.equal(reversedPoints({ ...plan, shape:'back' }), null);
  const loop = { ...plan, shape:'loop' };
  const leg = coords => ({ coords, ground:[] });
  const short = [0,.0007];
  assert.equal(reversedPoints({ ...loop, points:[a,short] }, measure([leg([a,short]),leg([short,a])])), null);
  const nearStart = measure([leg([a,b]),leg([b,a,[0,-.0006],a])]);
  assert.equal(reversedPoints(loop, nearStart), null);
  const nearTurn = measure([leg([a,b]),leg([b,[0,.0016],b,a])]);
  assert.equal(reversedPoints(loop, nearTurn), null);
});

test('a cycling return on a one-way block goes forward around the block', async () => {
  const bytes = groundTile(true);
  const [{pts}] = readGround(bytes, 1024, 1024, project);
  const paths = new AeraPaths(async () => new Response(bytes));
  const points = [unproject(pts[0],pts[1]), unproject(pts[2],pts[3])];
  const plan = { ...sample, points, sport:'ride' };
  const out = await buildLine(plan, paths);
  const ride = await buildLine({ ...plan, shape:'back' }, paths);
  assert.ok(ride.metres > out.metres * 3);
  assert.deepEqual(ride.coords[0], ride.coords.at(-1));
});

test('the app’s surface preferences, access and loop length tolerances', () => {
  const costOf = (kind, surface, sport, opts = {}, traits = 0) => wayCost(describe({ kind, surface, traits }), { sport, ...opts });
  assert.equal(costOf('path','ground','run',{},4), Infinity);
  assert.equal(costOf('path','ground','ride',{},4 | 1 << 31), 16 * 1.1);
  assert.equal(costOf('cycleway','asphalt','ride',{},128), Infinity);
  assert.ok(costOf('path','ground','hike',{ground:'trails'}) < costOf('path','ground','hike',{ground:'paved'}));
  assert.ok(costOf('track','gravel','ride',{bike:'gravel'}) < costOf('track','gravel','ride',{bike:'road'}));
  assert.deepEqual(lengthBand(false, 5), { under:.02, over:.04 });
  assert.deepEqual(lengthBand(true, 2), { under:.15, over:.15 });
  assert.deepEqual(lengthBand(true, 4), { under:.08, over:.08 });
  assert.deepEqual(lengthBand(false, 100), { under:.006, over:.006 });
});

test('SuggestLength resizes time and distance loops like the phone and stops at the inner band', () => {
  const minutes = lengthBand(true, 5), km = lengthBand(false, 5);
  assert.ok(Math.abs(resizeLoop(.2, minutes, true) - .8564380241406434) < 1e-12);
  assert.ok(Math.abs(resizeLoop(-.17, km, false) - 1.1885407806794372) < 1e-12);
  assert.equal(resizeLoop(.04 + 1e-12, minutes, true), null);
  assert.equal(resizeLoop(-.01, km, false), null);
  assert.equal(resizeLoop(.02, km, false), null);
  assert.ok(resizeLoop(.72, km, false) > 0);
  assert.equal(resizeLoop(-.73, km, false), null);
});

test('MapPlanAwayRules strips roof spikes and preserves a 400 m climb', () => {
  const flat = Array(40).fill(10);
  flat[10] = flat[11] = 45;
  flat[24] = flat[25] = 38;
  assert.ok(reading(flat, flat.map(() => 0)).gain < 5);
  const mountain = Array.from({length:80}, (_, i) => 1000 + 400 * Math.sin(i * Math.PI / 79));
  const gain = reading(mountain, mountain.map(() => 0)).gain;
  assert.ok(gain > 385 && gain < 410);
});

test('MapRouteRules and MapRideStyleRules cycling time on hills and different surfaces', () => {
  const kmh = grade => 20 / cost(grade, 'paved', 'ride');
  assert.ok(Math.abs(kmh(0) - 20) < .1);
  assert.ok(kmh(.08) >= 8 && kmh(.08) <= 11);
  assert.ok(kmh(-.05) > 20);
  assert.ok(cost(0,'trail','ride') > cost(0,'gravel','ride'));
  assert.ok(cost(0,'gravel','ride') > cost(0,'paved','ride'));
  assert.equal(cost(-.09,'paved','run'), .88);
});

test('Terrarium sampling crosses tile seams, profiles use 25 m spacing and app paces', async () => {
  assert.equal(pixels(new Uint8Array([128, 12, 128, 255]))[0], 12.5);
  const { raw } = await elevations([[0,0]], async (x,y) => new Float32Array(65536).fill(x + y));
  assert.equal(raw[0], 4095);
  const line = measure([{coords:[[0,0],[0,1000 / 111132]],ground:['paved']}]);
  assert.equal(line.rounded, 1000);
  assert.ok(Math.abs(along(line, 500)[1] - 500 / 111132) < 1e-12);
  for (const [sport,time] of Object.entries({run:6, walk:12, hike:12, ride:3})) {
    const p = await profileFor(line, sport, async () => new Float32Array(65536).fill(42));
    assert.equal(p.gain, 0);
    assert.equal(p.profile.length, 41);
    assert.equal(p.minutes, time);
  }
});

test('scrubbing follows the iPhone clock through climbs and repeated laps', async () => {
  const hike = measure([{coords:[[0,0],[5000/111320,0],[0,0]],ground:['trail','trail']}]);
  const hill = await profileFor(hike, 'hike', async x => Float32Array.from({ length:65536 },
    (_, i) => 200 + .11 * ((x - 2048) * 256 + i % 256 + .5) * 360 * 111320 / 1048576));
  assert.equal(hill.gain, 550);
  assert.equal(routeMinutes(hike, 'hike', hill, 1, .5), 75);
  assert.equal(routeMinutes(hike, 'hike', hill, 1), 150);
  const run = measure([{coords:[[0,0],[0,1100/111132]],ground:['paved']}]);
  const flat = await profileFor(run, 'run', async () => new Float32Array(65536).fill(42));
  assert.equal(routeMinutes(run, 'run', flat, 1, 1), 7);
  assert.equal(routeMinutes(run, 'run', flat, 2, .5), 7);
  assert.equal(routeMinutes(run, 'run', flat, 2, 1), 14);
});

const origin = process.env.AERA_PLAN_ORIGIN;
test('the two Budapest runs start together and match their workout distances', { skip:!origin }, async () => {
  const tiles = new AeraPaths((url, opts) => fetch(new URL(url, origin), opts));
  const doc = file('index.html');
  const plans = ['898hJo5m0D2eptB1eptB1eqtB', '898hJo5m0D7hBiyB8hBkyB8hBjyB'].map(points =>
    decodeLink('#v=2&s=r&p=' + points + '&t=v13&shape=loop&suggest=1&n=Budapest'));
  assert.deepEqual(plans[0].points[0], plans[1].points[0]);
  const workout = doc.match(/<p class="run-distance">(.+?)<\/p>/)[1];
  const cards = [...doc.matchAll(/class="loop-stats"><span>([\d.]+) km/g)];
  for (const [i, plan] of plans.entries()) {
    const line = await buildLine(plan, tiles);
    assert.deepEqual(line.coords[0], line.coords.at(-1));
    assert.equal(line.rounded, [4050, 4920][i]);
    const km = line.rounded / 1000;
    assert.equal(cards[i][1], km.toLocaleString('en', { minimumFractionDigits:1, maximumFractionDigits:1 }));
    assert.ok(workout.includes(`<span>${km} km</span>`));
  }
});

test('the homepage hike follows the full Seceda loop', { skip:!origin }, async () => {
  const tiles = new AeraPaths((url, opts) => fetch(new URL(url, origin), opts));
  const hash = '#v=2&s=h&p=m0q8I-i2nCsFgK-JgjCrBWovB4KqkBn1G13Dg4C&t=v13&shape=loop&n=Seceda';
  assert.ok(file('index.html').includes('Seceda, Dolomites'));
  const line = await buildLine(decodeLink(hash.replaceAll('&amp;', '&')), tiles);
  assert.equal(line.rounded, 10260);
  assert.deepEqual(line.coords[0], line.coords.at(-1));
});

test('real Budapest path tile, elevation PNG and routing', { skip:!origin }, async () => {
  const tiles = new AeraPaths((url, opts) => fetch(new URL(url, origin), opts));
  const line = await buildLine(sample, tiles);
  assert.ok(line.metres > 350 && line.metres < 700);
  const png = await fetch(new URL('/plan/tiles/terrarium/12/2264/1432.png', origin));
  assert.equal(png.status, 200);
  assert.equal(png.headers.get('content-type'), 'image/png');
  assert.deepEqual([...new Uint8Array(await png.arrayBuffer(), 0, 4)], [137,80,78,71]);
});
