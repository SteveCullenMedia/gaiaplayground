"""Build dist/explorer/spectra/: published exoplanet transmission and eclipse spectra (task 061).

Usage: python3 scripts/pack-spectra.py [cache-dir]     (standard library only; needs the network unless cached)

Source: NASA Exoplanet Archive, Atmospheric Spectroscopy Table (doi:10.26133/NEA36),
https://exoplanetarchive.ipac.caltech.edu/cgi-bin/atmospheres/nph-firefly?atmospheres
Read 2026-12-26. The values are results published in the papers named per dataset; the Archive states no separate
licence and asks that it and each paper be acknowledged
(https://exoplanetarchive.ipac.caltech.edu/docs/acknowledge.html).

Which spectra are packed, and each paper's reading of them, is scripts/spectra-curation.json (written by hand from
the papers). This script copies the measured points unchanged: wavelength and bin width in microns, depth and its
errors in percent, exactly as the Archive file gives them. No model curve is downloaded or written.
A file is one "IPAC table": backslash keywords, pipe-ruled header rows, then fixed-width rows.
"""
import json, re, sys, tempfile, urllib.parse, urllib.request
from pathlib import Path

ACCESSED = '2026-12-26'
BASE = 'https://exoplanetarchive.ipac.caltech.edu'
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'dist/explorer/spectra'
CURATION = json.loads((ROOT / 'scripts/spectra-curation.json').read_text(encoding='utf-8'))
CACHE = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(tempfile.gettempdir()) / 'gaia-spectra-cache'
ADS = 'https://ui.adsabs.harvard.edu/abs/'
STATUSES = {'detected', 'tentative', 'constrained', 'notseen'}


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'gaia-pack-script'}), timeout=120) as r:
        return r.read().decode('utf-8', 'replace')


def listing():
    f = CACHE / 'spectra-table.json'
    if not f.exists():
        query = urllib.parse.urlencode({'query': 'select pl_name,spec_type,spec_path,num_datapoints,bibcode from spectra',
                                        'format': 'json'})
        f.write_text(get(f'{BASE}/TAP/sync?{query}'))
    return json.loads(f.read_text())


_workspace = None


def table(spec_path):
    """The raw file for one spectrum. The Archive serves it from a per-visit work directory named in its viewer page."""
    global _workspace
    f = CACHE / spec_path.split('/')[-1]
    if not f.exists():
        if _workspace is None:
            page = get(f'{BASE}/cgi-bin/atmospheres/nph-firefly?atmospheres')
            _workspace = re.search(r"FF_InitPage \('([^']+)'", page).group(1)
        f.write_text(get(f'{BASE}{_workspace}/data/{spec_path}'))
    return f.read_text()


def parse(text):
    lines = text.split('\n')
    keys = {}
    for line in lines:
        m = re.match(r"\\([A-Z_]+)\s*=\s*'?(.*?)'?\s*$", line)
        if m:
            keys[m.group(1)] = m.group(2)
    head = [l for l in lines if l.startswith('|')]
    cols = [c.strip() for c in head[0].strip().strip('|').split('|')]
    edges = [m.start() for m in re.finditer(r'\|', head[0])]
    units = dict(zip(cols, [u.strip() for u in head[2].strip().strip('|').split('|')]))
    rows = [{c: line[edges[i]:edges[i + 1]].strip() for i, c in enumerate(cols)}
            for line in lines if line.strip() and line[0] not in '\\|']
    return keys, units, rows


def number(v):
    return None if v in (None, '', 'null') else float(v)


def points(rows, units, kind, name):
    col = 'PL_TRANDEP' if kind == 'transmission' else 'ESPECLIPDEP'
    assert units[col] == '%' and units['CENTRALWAVELNG'] == 'microns', f'{name}: unexpected units'
    out = []
    for r in rows:
        depth, up, down = number(r.get(col)), number(r.get(col + 'ERR1')), number(r.get(col + 'ERR2'))
        if depth is None:
            continue
        # A limit flag would make the value a bound, not a measurement; none of the chosen files has one.
        assert number(r.get(col + 'LIM')) in (None, 0), f'{name}: limit value, not handled'
        out.append([float(r['CENTRALWAVELNG']), number(r.get('BANDWIDTH')), depth,
                    None if up is None else abs(up), None if down is None else abs(down)])
    assert out, f'{name}: no depth values'
    return sorted(out, key=lambda p: p[0])


def paper(key):
    p = CURATION['papers'][key]
    out = {'cite': p['cite'], 'arxiv': 'https://arxiv.org/abs/' + p['arxiv']}
    if 'bibcode' in p:
        out['ads'] = ADS + urllib.parse.quote(p['bibcode']) + '/abstract'
    if 'doi' in p:
        out['doi'] = p['doi']
    return out


def slug(name):
    return re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    rows = listing()
    index, total = {}, 0
    for planet, entry in CURATION['planets'].items():
        sets = []
        for spec in entry['sets']:
            (file_id,) = spec['files']
            hits = [r for r in rows if r['pl_name'] == planet and r['spec_path'].endswith(file_id + '.tbl')]
            assert len(hits) == 1, f'{planet} {file_id}: {len(hits)} rows in the Archive table'
            hit = hits[0]
            src = CURATION['papers'][spec['paper']]
            assert hit['bibcode'] == src['bibcode'], f'{planet} {file_id}: paper is {hit["bibcode"]}'
            keys, units, data = parse(table(hit['spec_path']))
            kind = 'transmission' if hit['spec_type'] == 'Transmission' else 'eclipse'
            assert hit['spec_type'] in ('Transmission', 'Eclipse'), hit['spec_type']
            pts = points(data, units, kind, f'{planet} {file_id}')
            reading = entry['shared'][spec['set']] if 'set' in spec else spec
            finds = []
            for molecule, status, strength, bands in reading['finds']:
                assert status in STATUSES, status
                finds.append({'m': molecule, 'status': status, 'strength': strength, 'at': bands})
            facility = 'JWST' if 'James Webb' in keys.get('FACILITY', '') else 'Hubble' if 'Hubble' in keys.get('FACILITY', '') else None
            assert facility, f'{planet} {file_id}: facility {keys.get("FACILITY")}'
            note = keys.get('NOTE', '')
            sets.append({'name': spec['name'], 'kind': kind, 'telescope': facility, 'paper': paper(spec['paper']),
                         'file': hit['spec_path'].split('/')[-1], 'archiveNote': '' if note in ('None', 'null') else note,
                         'reading': reading['reading'], 'finds': finds,
                         'dissent': [dict(paper(k), text=t) for k, t in reading.get('dissent', [])], 'points': pts})
        body = {'planet': planet, 'note': entry.get('note', ''), 'accessed': ACCESSED, 'sets': sets}
        text = json.dumps(body, ensure_ascii=False, separators=(',', ':')) + '\n'
        name = slug(planet) + '.json'
        (OUT / name).write_text(text, encoding='utf-8')
        total += len(text.encode())
        index[planet] = {'file': name, 'telescopes': sorted({s['telescope'] for s in sets}, reverse=True),
                         'kinds': sorted({s['kind'] for s in sets}, reverse=True)}
    head = {'source': 'NASA Exoplanet Archive, Atmospheric Spectroscopy Table',
            'url': BASE + '/cgi-bin/atmospheres/nph-firefly?atmospheres', 'doi': '10.26133/NEA36',
            'accessed': ACCESSED, 'planets': index}
    text = json.dumps(head, ensure_ascii=False, separators=(',', ':')) + '\n'
    (OUT / 'index.json').write_text(text, encoding='utf-8')
    print(f'{len(index)} planets, {sum(len(p["sets"]) for p in CURATION["planets"].values())} spectra, '
          f'{total + len(text.encode())} bytes in {OUT}')


if __name__ == '__main__':
    main()
