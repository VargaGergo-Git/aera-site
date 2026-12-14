"""Refresh the public route snapshots with the app's macOS routing benchmark. Run from website/."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT.parent / 'Aera'
sys.path.insert(0, str(APP / 'scripts'))
import aera_routing_bench as bench

IDS = ('zermatt-five-lakes', 'new-york-city-marathon', 'danube-embankment-10k')
CACHE = Path.home() / 'Library/Caches/AeraRouteDemos/v13'


def compile_engine(binary):
    # Reuse the app's portable engine and the Route Page's own grading rules, omitting its UI cache.
    decl = bench.declaration
    page = (bench.MAP / 'Page/PageHills.swift').read_text()
    grades = decl('Page/PageHills', 'static func grades(')
    grades = grades[:grades.index('        let key =')] + grades[grades.index('        var out:'):]
    grades = grades[:grades.index('        gradeCache =')] + '        return out\n    }'
    # Away builds missing path tiles from OpenFreeMap. The public demos only need its paths and ground.
    vector = (bench.MAP / 'Layers/Vector.swift').read_text()
    away = 'Layers/Away'
    draft = decl(away, 'private static func groundDraft(')
    draft = draft[:draft.index('                        } else if let c = f.parts.first')] + '                        }\n' + draft[draft.index('                    }\n                    return piece'):]
    draft = '\n'.join(line for line in draft.splitlines() if 'naming(f,' not in line and 'namedLakes(' not in line)
    draft = draft.replace('private static func', 'static func').replace('readable(f.tags)', 'f.tags["name"]')
    runtime = bench.support()
    runtime = runtime[:runtime.index('    struct Feature {')] + decl('Layers/Vector', 'struct Feature {') + '\n' + runtime[runtime.index('static func tile(lat:'):]
    support = [runtime, 'extension GroundKind { static let pedestrianWay = GroundKind(rawValue: "pedestrian") }',
               'extension GroundNamer {']
    for name in ['static func readsLatin(', 'static func localizedName(', 'private static func isLatin(']:
        support.append(decl('../../Core/Ground/GroundNamer', name))
    support += ['}', 'extension Vector {', decl('Layers/Vector', 'static func along('),
                vector[vector.index('    private static func layerName('):vector.index('\n}', vector.index('    private struct Reader {'))], '}',
                'enum Away {', decl('Layers/Away', 'struct Corridor:'), decl('Layers/Away', 'static func corridor('), draft,
                *(decl(away, 'private static func ' + name + '(') for name in
                  ['joined', 'wayKind', 'markOpenRoads', 'wayTraits', 'nameTags']), '}',
                decl('Page/PageHills', 'nonisolated struct HillFacts:'), 'enum HillsChart {',
                next(s for s in page.splitlines() if 'static let gradeSteps =' in s),
                next(s for s in page.splitlines() if 'static func length(_ line: Line)' in s), grades, '}']
    files = list(dict.fromkeys([*bench.FILES, bench.MAP / 'Engine/Engine+FastPath.swift']))
    subprocess.run(['swiftc', '-whole-module-optimization', '-parse-as-library', '-swift-version', '6',
                    '-D', 'ROUTING_BENCH', *files, ROOT / 'scripts/route_demos.swift', '-', '-o', binary],
                   input='\n'.join(support), text=True, check=True, cwd=APP)


def download(url):
    return subprocess.check_output(['curl', '--compressed', '-fsS', '--max-time', '35', '--retry', '2', url])


def tile(name):
    target = CACHE / name
    if target.exists():
        return
    target.parent.mkdir(parents=True, exist_ok=True)
    if name.endswith('.d'):
        url = 'https://tiles.aerahealth.app/v13/' + name
    elif name.endswith('.pbf'):
        url = 'https://tiles.openfreemap.org/planet/20261122_124456_pt/' + name
    else:
        url = 'https://elevation-tiles-prod.s3.amazonaws.com/' + name.replace('-', '/')
    target.write_bytes(download(url))


def export(binary, folder):
    routes = json.loads((bench.MAP / 'Map.bundle/famous/catalog.json').read_text())['routes']
    for key in IDS:
        route = next(r for r in routes if r['id'] == key)
        raw = json.dumps(route, sort_keys=True).encode()
        def run(*args):
            return subprocess.check_output([binary, CACHE, *args], input=raw,
                                           env=dict(os.environ, TZ='UTC', SWIFT_DETERMINISTIC_HASHING='1'))
        with ThreadPoolExecutor(max_workers=3) as pool:
            list(pool.map(tile, run('--tiles').decode().splitlines()))
        demo = json.loads(run())
        demo.update({k: route[k] for k in ('id', 'v', 'sport', 'title', 'poly', 'bbox', 'highlights', 'source')})
        demo['catalogSHA256'] = hashlib.sha256(raw).hexdigest()
        demo['mapSpan'] = 1.65 if key == 'zermatt-five-lakes' else 2.45
        demo['aid'] = [{'km': a['km'], 'name': a['name']} for a in route.get('aid', [])]
        for mode in ('grade', 'surface', 'way'):
            demo[mode] = [[round(s['from'], 3), round(s['to'], 3), s['key']] for s in demo[mode]]
        print(key, demo['km'], demo['climb'], demo['minutes'], len(demo['profile']), flush=True)
        (folder / (key + '.json')).write_text(json.dumps(demo, separators=(',', ':'), ensure_ascii=False) + '\n')


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as work:
        binary = Path(work) / 'routes'
        compile_engine(binary)
        export(binary, Path(work))
        if '--maps' in sys.argv:
            from route_maps import maps
            maps(Path(work), IDS)
            for image in Path(work).glob('*.webp'):
                image.replace(ROOT / 'plan' / image.name)
        for key in IDS:
            (Path(work) / (key + '.json')).replace(ROOT / 'plan' / (key + '.json'))
