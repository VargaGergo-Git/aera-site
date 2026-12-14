"""Refresh the map styles, landmarks and translated planner controls from the Aera workspace."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP_MAP = ROOT.parent / 'Aera/Aera/Core/Map'
sights = APP_MAP.parents[1] / 'Screens/Map/Map.bundle/world-sights.bin'
(ROOT / 'plan/world-sights.bin').write_bytes(sights.read_bytes())

for scheme in ('light', 'dark'):
    name = f'aera-map-{scheme}.json'
    style = json.loads((APP_MAP / name).read_text())
    dem = style['sources']['dem']
    dem['tiles'] = ['/plan/tiles/terrarium/{z}/{x}/{y}.png']
    dem.update(minzoom=12, maxzoom=12)
    # Use the provider's linked credits from TileJSON, as on the original planner.
    del style['sources']['ofm']['attribution']
    for layer in style['layers']:
        if layer.get('source-layer') == 'transportation_name':
            named = ['any', ['has', 'name'], ['has', 'name:en'], ['has', 'name:latin']]
            layer['filter'] = ['all', layer['filter'], named]
        if layer['id'] == 'label-peak':
            layer['layout']['symbol-sort-key'] = ['-', 0, ['to-number', ['get', 'ele'], 0]]
    (ROOT / 'plan' / name).write_text(json.dumps(style, ensure_ascii=False, separators=(',', ':')) + '\n')

# The website can still rebuild in a standalone checkout from the last app snapshot.
catalog = json.loads((APP_MAP.parents[1] / 'Localizable.xcstrings').read_text())['strings']
keys = [
    'Done', 'Cancel', 'Shape', 'Suggest a route', 'Draw', 'Hills', 'Layers', 'Road', 'Gravel',
    'Undo', 'Redo', 'Search', 'Remove point', 'Reverse', 'One way', 'Loop', 'Clear all',
    'Units', 'Metric', 'Imperial', 'Terrain', 'Whole route', 'Length', 'Standard', 'Unavailable',
    'Start anywhere', 'Your location', 'Bike lanes', 'Route style',
    'No loop that long from here', 'map.search.fieldOrTap', 'map.plan.changeStart',
    'map.plan.startingAtPlace', 'map.plan.customStart',
    'map.plan.tapNewSpot', 'map.plan.tapNewStart', 'map.plan.figureTime', 'map.plan.figureDistance',
    'map.plan.figureElevation', 'map.plan.shorter', 'map.plan.outAndBack', 'map.plan.optRoute',
    'map.plan.groundAny', 'map.plan.groundPaved', 'map.plan.groundTrails', 'map.plan.laps',
    'map.plan.surface', 'map.plan.routeOptions', 'map.plan.leaveAt', 'map.plan.leaveNow',
    'map.plan.there', 'map.plan.in', 'map.plan.drawOneFinger', 'map.plan.noShorter',
    'map.plan.move', 'map.plan.startPoint', 'map.plan.addAfter', 'map.plan.remove',
    'map.draw.point', 'map.suggest.byDistance', 'map.suggest.byTime',
    'map.suggest.finding', 'map.hills.grade', 'map.searchB.none', 'map.plan.tapToAddTurns',
    'Water stop', 'map.hills.way', 'map.hills.other', 'Steepest', 'Downhill', 'Hike', 'Run', 'Sights',
    'Map', 'Satellite', 'Play', 'Pause', 'Replay', 'Next', 'Previous', 'Dirt', 'Quiet street', 'Busy road',
    'Footpath', 'map.way.track', 'map.way.steps', 'Cycle path', 'Your own trail', 'map.way.fields',
    'map.way.grass', 'map.way.woods', 'map.door.plan', 'Routes', 'Close', 'Finish', 'map.plan.startTag',
]
languages = ('hu', 'de', 'es', 'fr', 'it', 'ja', 'pt-BR', 'pt-PT', 'zh-Hant')
copy = {}
for key in keys:
    localized = catalog[key]['localizations']
    en = localized.get('en', {}).get('stringUnit', {}).get('value', key)
    copy[en] = {lang: localized[lang]['stringUnit']['value'] for lang in languages}
(ROOT / 'plan/app-copy.json').write_text(json.dumps(copy, ensure_ascii=False, indent=2) + '\n')
