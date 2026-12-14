// WorldSights.swift stores English and local names in one raw DEFLATE table.
export function folded(name) {
  return name.normalize('NFKD').toLowerCase().replaceAll('ß', 'ss').replace(/[^\p{L}\p{N}]/gu, '');
}

export async function unpack(stream) {
  const raw = await new Response(stream.pipeThrough(new DecompressionStream('deflate-raw'))).text();
  const [header, ...lines] = raw.trimEnd().split('\n');
  if (!header.startsWith('aera-world-sights-1\t')) throw new Error('Unknown landmarks table');
  return lines.map(line => {
    const [links, , lat, lon, , english, local] = line.split('\t');
    return { weight:+links, position:[+lon, +lat], english, local, en:folded(english), here:folded(local) };
  });
}

export function findSights(rows, query) {
  const term = folded(query);
  if (!term) return [];
  const matches = [];
  for (const row of rows) {
    const en = row.en.indexOf(term), here = row.here.indexOf(term);
    if (en < 0 && here < 0) continue;
    const local = here >= 0 && (en < 0 || here < en || row.here === term);
    const rank = row.en === term || row.here === term ? 0 : (local ? here : en) === 0 ? 1 : 2;
    matches.push({ row, rank, name:local ? row.local : row.english });
  }
  matches.sort((a,b) => a.rank - b.rank || b.row.weight - a.row.weight);
  return matches.slice(0,8).map(({ name, row }) => [name, row.position, false]);
}

if (typeof WorkerGlobalScope !== 'undefined') {
  const index = fetch(new URL('./world-sights.bin', import.meta.url)).then(r => unpack(r.body)).catch(() => []);
  let latest;
  self.onmessage = async ({ data:query }) => {
    latest = query;
    const rows = await index;
    if (query === latest) self.postMessage({ query, matches:findSights(rows, query) });
  };
}
