"""Build dist/explorer/limb-darkening.json from Claret (2017) TESS tables.

Source: Claret A. 2017, A&A 600, A30, "Limb and gravity-darkening coefficients
for the TESS satellite", doi:10.1051/0004-6361/201629705, VizieR J/A+A/600/A30.
Table `tableab`: quadratic law I(mu)/I(1) = 1 - a(1-mu) - b(1-mu)^2, PHOENIX
models, [M/H] = 0, least-squares (LSM) coefficients. Type r = quasi-spherical
PHOENIX models with the r-method. The grid is PHOENIX-COND (PC), 2300-12000 K,
log g 2.5-6.0; a node COND does not tabulate takes the PHOENIX-DRIFT (PD) value
and is listed under `drift`; a node neither tabulates is null and listed under
`holes` (the app then uses the nearest tabulated log g at that Teff).

Usage: python3 scripts/pack-limb-darkening.py [saved.tsv]
With no argument it tries the CDS mirrors in order and stops with the exact
errors if none answers. No coefficient is ever invented or extrapolated here.
"""
from pathlib import Path
import sys, json, urllib.request

QUERY = 'viz-bin/asu-tsv?-source=J/A%2BA/600/A30/tableab&-out.max=unlimited&-out.all'
MIRRORS = ['https://vizier.cds.unistra.fr/', 'https://cdsarc.cds.unistra.fr/',
           'https://cdsarc.u-strasbg.fr/', 'https://vizier.cfa.harvard.edu/']
OUT = Path(__file__).resolve().parents[1] / 'dist/explorer/limb-darkening.json'


def fetch():
    errors = []
    for base in MIRRORS:
        try:
            with urllib.request.urlopen(base + QUERY, timeout=90) as r:
                text = r.read().decode('utf-8', 'replace')
            if 'aLSM' in text:
                return text, base + QUERY
            errors.append(f'{base}: no aLSM column in reply')
        except Exception as e:  # report every mirror, then stop
            errors.append(f'{base}: {e}')
    sys.exit('All mirrors failed:\n' + '\n'.join(errors))


def rows(text):
    head = None
    for line in text.splitlines():
        if not line or line.startswith('#'):
            continue
        cells = [c.strip() for c in line.split('\t')]
        if head is None:
            head = cells
            continue
        if not cells[0] or not cells[0][0].isdigit():
            continue  # units and dashes rows
        yield dict(zip(head, cells))


def main():
    if len(sys.argv) > 1:
        text, url = Path(sys.argv[1]).read_text(), 'file:' + sys.argv[1]
    else:
        text, url = fetch()
    found = {}
    for r in rows(text):
        if r['Type'] != 'r' or float(r['Z']) != 0:
            continue
        found[(r['Mod'], float(r['Teff']), float(r['logg']))] = (float(r['aLSM']), float(r['bLSM']))
    teff = sorted({t for m, t, _ in found if m == 'PC'})
    logg = sorted({g for m, _, g in found if m == 'PC'})
    pick, drift, holes = {}, [], []
    for t in teff:
        for g in logg:
            v = found.get(('PC', t, g))
            if v is None:
                v = found.get(('PD', t, g))
                (drift if v else holes).append([int(t), g])
                v = v or (None, None)
            pick[(t, g)] = v
    grid = {
        'source': 'Claret (2017) A&A 600, A30',
        'doi': '10.1051/0004-6361/201629705',
        'catalog': 'VizieR J/A+A/600/A30/tableab',
        'retrieved': url.split('viz-bin')[0],
        'law': 'quadratic: I(mu)/I(1) = 1 - a(1-mu) - b(1-mu)^2',
        'band': 'TESS',
        'models': 'PHOENIX-COND quasi-spherical r-method, [M/H]=0, LSM',
        'drift': drift,
        'holes': holes,
        'teff': [int(t) for t in teff],
        'logg': logg,
        # a[i][j], b[i][j]: i indexes teff, j indexes logg.
        'a': [[pick[(t, g)][0] for g in logg] for t in teff],
        'b': [[pick[(t, g)][1] for g in logg] for t in teff],
    }
    OUT.write_text(json.dumps(grid, separators=(',', ':')) + '\n')
    print(f'{OUT.name}: {len(teff)} Teff x {len(logg)} log g from {grid["retrieved"]}')


main()
