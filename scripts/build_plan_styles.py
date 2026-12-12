"""Bring Aera's two map styles to the planner, using only the existing OpenFreeMap connection."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP_MAP = ROOT.parent / 'Aera/Aera/Core/Map'

for scheme in ('light', 'dark'):
    name = f'aera-map-{scheme}.json'
    style = json.loads((APP_MAP / name).read_text())
    style['metadata'] = {'aera:scheme': scheme}
    del style['sources']['dem']
    # Use the provider's linked credits from TileJSON, as on the original planner.
    del style['sources']['ofm']['attribution']
    style['layers'] = [layer for layer in style['layers'] if layer.get('source') != 'dem']
    for layer in style['layers']:
        if layer.get('source-layer') == 'transportation_name':
            named = ['any', ['has', 'name'], ['has', 'name:en'], ['has', 'name:latin']]
            layer['filter'] = ['all', layer['filter'], named]
        if layer['id'] == 'label-peak':
            layer['layout']['symbol-sort-key'] = ['-', 0, ['to-number', ['get', 'ele'], 0]]
    (ROOT / 'plan' / name).write_text(json.dumps(style, ensure_ascii=False, separators=(',', ':')) + '\n')
