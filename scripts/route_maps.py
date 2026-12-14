"""Render the web examples using the same Mercator square as course-model.mjs."""
from pathlib import Path
import json
import subprocess
from playwright.sync_api import sync_playwright

PLAN = Path(__file__).resolve().parents[1] / 'plan'
SWISS = 'https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/{z}/{x}/{y}.jpeg'
EOX = 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg'


def maps(folder, ids):
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={'width': 820, 'height': 820}, device_scale_factor=2)

        def local(route):
            name = route.request.url.split('https://maps.test/')[1].split('?')[0]
            if name:
                route.fulfill(path=PLAN / name, content_type='text/javascript' if name.endswith('.mjs') else 'text/css')
            else:
                route.fulfill(content_type='text/html', body='<link rel="stylesheet" href="maplibre/maplibre-gl.css"><body style="margin:0"><div id="map" style="height:820px"></div>')

        page.route('https://maps.test/**', local)
        page.goto('https://maps.test/')
        for key in ids:
            data = json.loads((folder / (key + '.json')).read_text())
            for mode in ('satellite', 'light', 'dark'):
                if mode == 'satellite':
                    tile = SWISS if key == 'zermatt-five-lakes' else EOX
                    style = dict(version=8, sources={'photo':dict(type='raster', tiles=[tile], tileSize=128,
                                                                maxzoom=18 if tile == SWISS else 14)},
                                 layers=[dict(id='photo', type='raster', source='photo', paint={'raster-fade-duration':0})])
                else:
                    style = json.loads((PLAN / f'aera-map-{mode}.json').read_text())
                    style['sources']['dem']['tiles'] = ['https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png']
                print(key, mode, flush=True)
                page.evaluate("""async ([style,[s,w,n,e],span]) => {
                  const gl = await import('./maplibre/maplibre-gl.mjs');
                  const p = gl.MercatorCoordinate.fromLngLat([w,n]), q = gl.MercatorCoordinate.fromLngLat([e,s]);
                  const size = Math.max(q.x-p.x,q.y-p.y)*span;
                  const center = new gl.MercatorCoordinate((p.x+q.x)/2,(p.y+q.y)/2).toLngLat();
                  const map = new gl.Map({container:'map',style,center,zoom:Math.log2(820/512/size),
                    interactive:false,attributionControl:false,fadeDuration:0});
                  window.map = map;
                  await new Promise((ok,fail)=>{
                    map.on('error',e=>fail(e.error));
                    map.once('idle',ok);
                  });
                }""", [style, data['bbox'], data['mapSpan']])
                png = folder / (key + '-' + mode + '.png')
                page.locator('canvas').screenshot(path=png)
                page.evaluate('() => {window.map.remove()}')
                subprocess.run(['cwebp', '-quiet', '-q', '85', png, '-o', png.with_suffix('.webp')], check=True)
        browser.close()
