#!/usr/bin/env python3
"""Fetch and process the maps of task 047 into dist/explorer/sol and its manifest. Needs numpy and Pillow (not shipped).

  python3 scripts/fetch-sol-maps.py CACHE [body ...]

CACHE is a directory outside the repository for the downloads; a file already there is not fetched again. Each source's
SHA-256 (of the decoded pixels, or of the FITS files) is kept in the manifest (`sourceSha256`) and a change is reported. Then run
node scripts/stamp-versions.mjs and node scripts/sol-maps-test.cjs.

All outputs are equirectangular 2:1, longitude -180..180 left to right (east positive about the IAU north pole), north up,
which is how sol.js samples them. Orientation was checked on 2026-12-26 against the 0-centred USGS mosaics (circular
cross-correlation) and known features (Herschel, Odysseus, Menrva, Iapetus's dark leading side).

Processing is only: turn longitudes by 180 degrees where the source is centred on 180, fill what was never imaged, resample
(Lanczos), and for Uranus and Neptune compose colour from calibrated filter maps. No sharpening, contrast or colour change.
"""
import hashlib, io, json, sys, urllib.request
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

Image.MAX_IMAGE_PIXELS = None
OUT = Path(__file__).resolve().parents[1] / 'dist/explorer/sol'
RETRIEVED = '2026-12-26'
NASA = 'Public domain (NASA media usage guidelines, https://www.nasa.gov/nasa-brand-center/images-and-media/)'
USGS = 'Public domain (US Government work; USGS Astrogeology distribution of a NASA mission product)'
CCBY = 'CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)'


def wms(planet, body, layer):
    return (f'https://planetarymaps.usgs.gov/cgi-bin/mapserv?map=/maps/{planet}/{body}_simp_cyl.map&service=WMS'
            f'&version=1.1.1&request=GetMap&layers={layer}&styles=&srs=EPSG:4326&bbox=-180,-90,180,90'
            '&width=4096&height=2048&format=image/png')


def pia(n):
    return f'https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/pia{n[:2]}/pia{n}/PIA{n}.jpg'


# Not 'color' on purpose: sol.js draws any 'color' layer at once, and for Saturn's moons its card still says the surface
# is an illustration (and the inspector shows no credit). Make this 'color' in the change that fixes those two.
MOON_LAYER = 'enhanced'


def schenk(name, n, metres, extra=''):
    return dict(layer=MOON_LAYER, url=pia(n), roll=True, mission='Cassini ISS',
                source=f'NASA/JPL Photojournal PIA{n}, Color Maps of {name} - 2014 (P. Schenk, LPI), {metres} m per pixel '
                       f'(https://photojournal.jpl.nasa.gov/catalog/PIA{n})',
                licence=NASA, credit=f'{name}: NASA/JPL-Caltech/Space Science Institute/Lunar and Planetary Institute, '
                                     f'Cassini ISS enhanced-colour map PIA{n}',
                note=f'ENHANCED colour (infrared, green, ultraviolet): differences are stronger than an eye would see. '
                     f'Mosaic of 2004-2014 images; brightness is not comparable between moons.{extra}')


# gap: how the source marks pixels that were never imaged ('black' or 'white').
MAPS = {
    'pluto': dict(url=pia('11707'), roll=True, gap='black', edge=-1, mission='New Horizons Ralph/MVIC',
                  source='NASA/JPL Photojournal PIA11707, Pluto Color Map (https://photojournal.jpl.nasa.gov/catalog/PIA11707)',
                  licence=NASA, credit='Pluto: NASA/Johns Hopkins APL/Southwest Research Institute, New Horizons MVIC '
                                       'colour map PIA11707',
                  note='Colour from three New Horizons MVIC filters, not what an eye would see (treat as enhanced). '
                       'July 2015 flyby; the far side is much coarser than the Sputnik side.'),
    'charon': dict(url=wms('pluto', 'charon', 'NEWHORIZONS_CHARON_MOSAIC'), gap='white', edge=-1,
                   mission='New Horizons LORRI and MVIC', source='USGS Astrogeology WMS layer NEWHORIZONS_CHARON_MOSAIC',
                   licence=USGS, credit='Charon: NASA/Johns Hopkins APL/Southwest Research Institute/LPI/USGS, New '
                                        'Horizons mosaic',
                   note='Monochrome. July 2015 flyby; resolution varies greatly between the near and far sides.'),
    'mimas': schenk('Mimas', '18437', 200),
    'enceladus': schenk('Enceladus', '18435', 100),
    'tethys': schenk('Tethys', '18439', 250),
    'dione': schenk('Dione', '18434', 250),
    'rhea': schenk('Rhea', '18438', 400),
    'iapetus': schenk('Iapetus', '18436', 400, ' The dark leading and bright trailing sides are real.'),
    'titan': dict(layer='infrared', url=wms('saturn', 'titan', 'CASSINI'), mission='Cassini ISS',
                  source='USGS Astrogeology WMS layer CASSINI: NASA/JPL Photojournal PIA19658, Map of Titan, June 2015 '
                         '(ISS, 938 nm)', licence=USGS,
                  credit='Titan: NASA/JPL-Caltech/Space Science Institute, Cassini ISS 938 nm map PIA19658',
                  note='NEAR-INFRARED (938 nm), seeing through the haze to the ground; NOT what an eye would see (Titan '
                       'looks like a plain orange haze). Monochrome. Mosaic seams and uneven resolution are in the source.'),
    'triton': dict(url=wms('neptune', 'triton', 'TRITON_VOYAGER2'), gap='white', edge=0, mission='Voyager 2',
                   source='USGS Astrogeology WMS layer TRITON_VOYAGER2 (P. Schenk, LPI; NASA/JPL Photojournal PIA18668)',
                   licence=USGS, credit='Triton: NASA/JPL-Caltech/Lunar and Planetary Institute/USGS, Voyager 2 colour '
                                        'mosaic',
                   note='Colour from orange, green and blue filters, enhanced for contrast; close to, not equal to, '
                        'natural colour. August 1989.'),
}


# `keep`: planetographic latitudes where the composite is clean. Towards the edge of each map's coverage the filters and the
# limb correction disagree and leave coloured streaks (row-to-row scatter measured on the 1024 output), so it is cut there.
def opal(name, rot, cycle, factors, date, keep, extra):
    low = name.lower()
    base = f'https://archive.stsci.edu/missions/hlsp/opal/cycle{cycle}/{low}/hlsp_opal_hst_wfc3-uvis_{low}-{rot}_'
    return dict(fits={f: (base + f + '_v1_globalmap.fits', k) for f, k in factors}, date=date, only1024=True, keep=keep,
                url='https://doi.org/10.17909/T9G593', mission='Hubble Space Telescope WFC3/UVIS (OPAL)',
                source=f'MAST HLSP OPAL, {name} rotation {rot}, filters F657N, F547M, F467M global maps (Simon et al. '
                       '2015, doi:10.1088/0004-637X/812/1/55)', licence=CCBY,
                credit=f'{name}: NASA, ESA, A.A. Simon, M.H. Wong; Hubble OPAL {date} (doi:10.17909/T9G593), CC BY 4.0; '
                       'colour composed by Gaia Explorer',
                note=f'Cloud tops on {date}, not today. Colour: I/F at 657 (red), 547 (green) and 467 nm (blue), one '
                     f'common scale, no contrast enhancement; limb darkening removed by the source. {extra}')


# I/F scale factors and Minnaert corrections: the readme beside each cycle's files.
MAPS['uranus'] = opal('Uranus', '2026a', 34, [('f657n', .00437), ('f547m', .00280), ('f467m', .00315)], '19 Oct 2026', (-1, 90),
                      'South of 1 degree S is dark or too oblique to use. The source is only 721 x 361; fine detail does not exist.')
MAPS['neptune'] = opal('Neptune', '2026a', 33, [('f657n', .00413), ('f547m', .00257), ('f467m', .00495)],
                       '31 Aug 2026', (-90, 45), 'North of 45 degrees N is too oblique to use. The source is only 721 x 361; fine detail does not exist.')


def fetch(url, cache, name):
    p = cache / name
    if not p.exists():
        req = urllib.request.Request(url, headers={'User-Agent': 'sol-map-fetch'})
        with urllib.request.urlopen(req, timeout=600) as r:
            p.write_bytes(r.read())
    return p.read_bytes()


def read_fits(data):
    h, i, end = {}, 0, False
    while not end:
        for k in range(36):
            c = data[i + 80 * k:i + 80 * k + 80].decode('ascii')
            if c.startswith('END '):
                end = True
                break
            if c[8:10] == '= ':
                h[c[:8].strip()] = c[10:].split('/')[0].strip(" '")
        i += 2880
    nx, ny = int(h['NAXIS1']), int(h['NAXIS2'])
    assert h['BITPIX'] == '-32'
    return np.frombuffer(data, '>f4', nx * ny, i).reshape(ny, nx).astype(np.float32)


def compose(m, cache):
    """sRGB-encoded I/F. The FITS rows run north to south as stored; columns start at 0 longitude and increase eastward
    about the IAU north pole (the readmes' 360 W on the left for Neptune, 0 E on the right for Uranus)."""
    planes, hashes = [], []
    for f, (url, k) in m['fits'].items():
        data = fetch(url, cache, url.rsplit('/', 1)[1])
        hashes.append(hashlib.sha256(data).hexdigest())
        planes.append(read_fits(data) * k)
    a = np.stack(planes, -1)[:, :-1]                      # 721 columns: the last repeats the first
    valid = np.isfinite(a).all(-1) & (a > 0).all(-1)
    a = np.clip(np.nan_to_num(a), 0, 1)
    s = np.where(a <= .0031308, 12.92 * a, 1.055 * a ** (1 / 2.4) - .055)
    img = np.round(s * 255).astype(np.uint8)
    w = img.shape[1]
    return np.roll(img, w // 2, 1), np.roll(valid, w // 2, 1), hashlib.sha256(''.join(hashes).encode()).hexdigest()


def smooth_fill(a, valid):
    """Push-pull interpolation of the neighbouring valid tone (not data)."""
    if valid.all():
        return a
    v = valid[..., None].astype(np.float32)
    s = a.astype(np.float32) * v
    h, w = valid.shape
    if min(h, w) <= 2:
        mean = s.sum((0, 1)) / max(1, v.sum())
        return np.where(v > 0, a, mean)
    h2, w2 = (h + 1) // 2, (w + 1) // 2
    pad = lambda x: np.pad(x, ((0, h2 * 2 - h), (0, w2 * 2 - w), (0, 0)), mode='edge')
    pool = lambda x: pad(x).reshape(h2, 2, w2, 2, -1).sum((1, 3))
    ss, vv = pool(s), pool(v)
    low = smooth_fill(ss / np.maximum(vv, 1e-6), vv[..., 0] > 0)
    up = np.stack([np.asarray(Image.fromarray(low[..., c].astype(np.float32), 'F').resize((w, h), Image.BILINEAR))
                   for c in range(low.shape[-1])], -1)
    return np.where(v > 0, a, up)


def morph(mask, filt):
    return np.asarray(Image.fromarray(mask.astype(np.uint8) * 255).filter(filt)) > 127


def deseam(a):
    """Some Photojournal mosaics have a nearly black column or three at the left or right edge, which becomes a line at
    0 longitude. Such a column takes the value of the 9th column in from that edge."""
    a = a.copy()
    for ref, cols in ((8, range(8)), (-9, range(-8, 0))):
        level = a[:, ref].mean()
        for c in cols:
            if a[:, c].mean() < .7 * level:
                a[:, c] = a[:, ref]
    return a


def flood(gap, row):
    """The part of `gap` joined to the north (row 0) or south (row -1) edge: bright or dark terrain elsewhere is data."""
    im = Image.fromarray(gap.astype(np.uint8) * 255).copy()
    y = row % gap.shape[0]
    for x in range(0, gap.shape[1], 16):
        if im.getpixel((x, y)) == 255:
            ImageDraw.floodfill(im, (x, y), 128)
    return np.asarray(im) == 128


def fill(img, valid):
    """Broad unimaged areas become one flat tone (60 % of the median), so they cannot pass for terrain. Slivers thinner
    than about 1.5 degrees are interpolated. Returns the image and the fraction of the sphere's area without data."""
    gap = ~valid
    h = gap.shape[0]
    weight = np.cos((.5 - (np.arange(h) + .5) / h) * np.pi)[:, None] * np.ones(gap.shape)
    frac = float((weight * gap).sum() / weight.sum())
    if not gap.any():
        return img, 0.0
    size = max(3, h // 120 | 1)
    broad = morph(morph(gap, ImageFilter.MinFilter(size)), ImageFilter.MaxFilter(size)) & gap
    out = smooth_fill(img, valid).astype(np.float32)
    out[broad] = .6 * np.median(img[valid], 0)
    return np.round(np.clip(out, 0, 255)).astype(np.uint8), frac


def build(body, cache, manifest):
    m = MAPS[body]
    layer = m.get('layer', 'color')
    old = manifest['bodies'].get(body, {}).get('layers', {}).get(layer, {}).get('sourceSha256')
    if 'fits' in m:
        img, valid, sha = compose(m, cache)
        lat = 90 - (np.arange(img.shape[0]) + .5) * 180 / img.shape[0]
        valid &= ((lat >= m['keep'][0]) & (lat <= m['keep'][1]))[:, None]
    else:
        data = fetch(m['url'], cache, body + ('.jpg' if m['url'].endswith('.jpg') else '.png'))
        im = Image.open(io.BytesIO(data)).convert('RGB')
        sha = hashlib.sha256(im.tobytes()).hexdigest()      # of the pixels: the map server re-encodes its PNGs
        if m.get('roll'):
            im = Image.fromarray(deseam(np.asarray(im)))
        if im.width > 4096:
            im = im.resize((4096, 2048), Image.LANCZOS)
        img = np.asarray(im)
        if m.get('roll'):
            img = np.roll(img, img.shape[1] // 2, 1)
        valid = np.ones(img.shape[:2], bool)
        if m.get('gap'):
            gap = img.max(2) < 14 if m['gap'] == 'black' else img.min(2) > 252
            if m['gap'] == 'white':
                # Bright terrain also reaches white: only areas, not single pixels, count as missing.
                gap = morph(morph(gap, ImageFilter.MinFilter(3)), ImageFilter.MaxFilter(3))
            gap = flood(gap, m['edge'])
            valid = ~morph(gap, ImageFilter.MaxFilter(5))     # also drop the blurred rim of the gap
    if old and old != sha:
        print(f'WARNING {body}: the source differs from the one recorded in the manifest')
    img, frac = fill(img, valid)
    note = m['note']
    if frac >= .001:
        note += (f' {round(frac * 100, 1):g} % of the globe was never imaged: it is a flat darker tone (slivers are '
                 'interpolated), not terrain.')
    mono = bool((np.ptp(img.astype(np.int16), axis=2) == 0).all())
    out = Image.fromarray(img[..., 0] if mono else img)
    tiers = {}
    for t in (1024,) if m.get('only1024') else (1024, 2048):
        p = OUT / f'{body}-{layer}-{t}.webp'
        out.resize((t, t // 2), Image.LANCZOS).save(p, 'WEBP', quality=85, method=6)
        tiers[str(t)] = p.stat().st_size
    e = {k: m[k] for k in ('source', 'mission', 'licence', 'url', 'credit')}
    if 'date' in m:
        e['date'] = m['date']
    e.update(note=note, retrieved=RETRIEVED, noData=round(frac, 4), sourceSha256=sha, tiers=tiers)
    manifest['bodies'].setdefault(body, {'layers': {}})['layers'][layer] = e
    print(f'{body}/{layer}: no data {frac * 100:.1f} %, bytes {tiers}')


if __name__ == '__main__':
    cache = Path(sys.argv[1])
    cache.mkdir(parents=True, exist_ok=True)
    path = OUT / 'manifest.json'
    manifest = json.loads(path.read_text(encoding='utf-8'))
    for body in sys.argv[2:] or MAPS:
        build(body, cache, manifest)
    path.write_text(json.dumps(manifest, indent=1, ensure_ascii=False), encoding='utf-8')
