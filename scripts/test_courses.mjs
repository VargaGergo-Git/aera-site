import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { courses, prepare, bounds, legend, tone } from '../plan/course-model.mjs';

const file = path => new URL('../' + path, import.meta.url);
const read = path => readFileSync(file(path), 'utf8');
const catalog = '../Aera/Aera/Screens/Map/Map.bundle/famous/catalog.json';
const ink = '../Aera/Aera/Design/MapInk.swift';
const raw = courses.map(id => JSON.parse(read('plan/' + id + '.json')));
const demos = raw.map(prepare);
const snapshots = [
  [8.93,645,148,358,4,0],
  [42.61,143,262,1705,6,8],
  [10.93,24,66,438,4,0]
];

test('all ten route pages only load the showcase', () => {
  const ui = read('plan/courses.mjs');
  assert.doesNotMatch(ui, /\?draw|#suggest|app\.mjs|decodeLink|location\.hash|Plan a route/);
  for (const prefix of ['', 'de/', 'es/', 'fr/', 'hu/', 'it/', 'ja/', 'pt-br/', 'pt-pt/', 'zh-hant/']) {
    const doc = read('plan/' + prefix + 'index.html');
    assert.match(doc, /<script type="module" src="(?:\.\.\/)?courses\.mjs\?v=[\d-]+"><\/script>/);
    assert.doesNotMatch(doc, /[?&]draw|#suggest|app\.mjs|plan\.css|maplibre|location\.hash|class="planner"|Plan a route/);
    const demo = JSON.parse(doc.match(/<script id="course-copy" type="application\/json">(.*?)<\/script>/)[1]);
    for (const [,key] of ui.matchAll(/\bt\('([^']+)'\)/g)) assert.ok(demo[key],key);
    for (const word of ['Surface','Way','Grade','Water stop','pace','flat','up','Downhill','Hike','Play','Whole route']) {
      assert.ok(demo[word],prefix+word);
    }
    assert.ok(doc.includes('name="referrer" content="no-referrer"'));
    assert.ok(!doc.includes('cloudflareinsights'));
  }
});

test('course geometry and landmarks still match the app pack', {skip:!existsSync(file(catalog))}, () => {
  const {routes} = JSON.parse(read(catalog));
  for (const d of raw) {
    const native = routes.find(r=>r.id===d.id);
    for(const key of ['v','title','sport','poly','bbox','highlights','source']) assert.deepEqual(d[key],native[key]);
    assert.deepEqual(d.aid,(native.aid || []).map(({name,km})=>({name,km})));
  }
});

test('route and hill colors come in the same dark and light pairs as MapInk', {skip:!existsSync(file(ink))}, () => {
  const source = read(ink).toLowerCase();
  const keys = new Set(demos.flatMap(c=>[...c.surface,...c.way,...c.grade].map(r=>r[2])));
  for(const key of keys) {
    const pair = [true,false].map(dark=>tone(key,dark).replace('#','0x')).join(', ');
    assert.ok(source.includes('pair('+pair+')'),key);
    if(key!=='0') assert.notEqual(tone(key,true),tone('0',true),key);
  }
});

for(const [i,d] of demos.entries()) {
  test(d.id+' reproduces the Swift route page at default pace', () => {
    assert.equal(d.id,courses[i]);
    assert.deepEqual([d.km,d.climb,d.minutes,d.profile.length,d.highlights.length,d.aid.length],snapshots[i]);
    assert.equal(Math.round(d.metres/10)/100,d.km);
    assert.ok(d.profile.every(Number.isFinite));
    const [south,west,north,east]=d.bbox;
    assert.deepEqual(bounds(d.line.coords),[west,south,east,north]);
    for (const style of ['satellite','light','dark']) {
      const asset=readFileSync(file('plan/'+d.id+'-'+style+'.webp'));
      assert.equal(asset.toString('ascii',8,12),'WEBP');
    }
    for(const layer of ['surface','way','grade']) {
      let end=0;
      for(const [a,b] of d[layer]) {
        assert.equal(a,end);
        assert.ok(b>a);
        end=b;
      }
      assert.equal(end,d.metres);
      const key=legend(d,layer);
      assert.ok(key.length>=1 && key.length<=4);
      const sum=key.filter(k=>!k.bar).reduce((t,k)=>t+k.length,0);
      assert.ok(Math.abs(sum-d.metres)<50);
    }
  });
  test(d.id+' uses one measure for the map, the profile and every stop', () => {
    assert.equal(d.line.cumulative.length,d.points.length);
    for(const [j,m] of d.line.cumulative.entries()) assert.deepEqual(d.point(m),d.points[j]);
    for(const s of d.stops) {
      assert.ok(s.at>=0 && s.at<=d.metres);
      assert.equal(s.at,s.km*1000);
      assert.deepEqual(d.segment(0,s.at).at(-1),d.segment(s.at,d.metres)[0]);
    }
    for(let m=0;m<d.metres;m+=25)assert.ok(d.point(m).every(v=>v>0 && v<1));
  });
}

test('the route page keeps the busy-road strip separate and groups minor ways', () => {
  const [lakes,ny,bp]=demos;
  assert.deepEqual(legend(lakes,'surface').map(k=>k.name),['Dirt']);
  assert.deepEqual(legend(lakes,'grade').map(k=>Math.round(k.length)),[2400,2175,4350]);
  assert.deepEqual(legend(bp,'grade').map(k=>k.name),['flat']);
  assert.deepEqual(legend(bp,'way').map(k=>k.name),['Busy road','Footpath','Cycle path','Other']);
  for(const course of [ny,bp]) {
    const busy=legend(course,'surface').find(k=>k.bar);
    assert.equal(busy.length,legend(course,'way').find(k=>k.name==='Busy road').length);
  }
});
