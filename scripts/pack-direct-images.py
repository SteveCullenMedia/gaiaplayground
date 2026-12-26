#!/usr/bin/env python3
"""Pack published direct images of exoplanets into dist/explorer/direct-images/ (task 062).

  python3 scripts/pack-direct-images.py [cache-dir]

Downloads each release image (accessed 2026-12-26), crops/resizes it (the only change made to the pixels) and writes
index.json. Needs Pillow (pack time only; nothing new ships). Only CC BY 4.0 releases from ESO and ESA/Webb are used.

Angular scale: the releases mostly give no scale, so it is DERIVED here from a published star-planet separation
and the positions in the picture: `star` and each planet `at` were read off the source image (pixels) and the planet
positions are refined to a brightness centroid. With several planets the scale is the mean and `scaleSpread` is half the
range, relative (51 Eri is set to 8 %: the publisher's star symbol sits about 5 px off on the companion HR 8799 picture). eps Ind uses the publisher's stated field of view instead. See sessions/062.md.
"""
import hashlib, io, json, math, pathlib, sys, urllib.request
from PIL import Image

OUT = pathlib.Path(__file__).resolve().parent.parent / 'dist/explorer/direct-images'
ACCESS = '2026-12-26'
MAX = 900
ESO = ('ESO', 'https://www.eso.org/public/outreach/copyright/', 'https://cdn.eso.org/images/large/%s.jpg', 'https://www.eso.org/public/images/%s/')
WEBB = ('ESA/Webb', 'https://esawebb.org/copyright/', 'https://cdn.esawebb.org/archives/images/large/%s.jpg', 'https://esawebb.org/images/%s/')
doi = lambda d: 'https://doi.org/' + d
BALMER = doi('10.3847/1538-3881/adb1c6')

def P(name, at, sep=None, err=None, date=None, source=None):
    return dict(name=name, at=at, sep=sep, err=err, date=date, source=source)
def off(ra, de):  # measured offsets (arcsec) -> separation in mas
    return round(math.hypot(ra, de) * 1000)

SYSTEMS = [
 dict(host='HR 8799', id='weic2504a', pub=WEBB, instrument='James Webb Space Telescope, NIRCam coronagraph', epoch='2023 (Oct-Nov)',
      credit='NASA, ESA, CSA, STScI, W. Balmer (JHU), L. Pueyo (STScI), M. Perrin (STScI)', star=(358, 362),
      colour='Colours are assigned to infrared filters: blue 4.1 µm, green 4.3 µm, red 4.6 µm. The star symbol and labels are the publisher’s.',
      orient=None, offsets=True, planets=[
   P('b', (89, 280), off(1.616, .531), 13, '2023', BALMER), P('c', (399, 217), off(-.291, .911), 4, '2023', BALMER),
   P('d', (447, 418), off(-.61, -.348), 7, '2023', BALMER), P('e', (397, 304), off(-.226, .332), 15, '2023', BALMER)]),
 dict(host='51 Eri', id='weic2504b', pub=WEBB, instrument='James Webb Space Telescope, NIRCam coronagraph', epoch='2023 (Oct-Nov)',
      credit='NASA, ESA, CSA, STScI, W. Balmer (JHU), L. Pueyo (STScI), M. Perrin (STScI)', star=(355, 350),
      colour='Red is 4.1 µm infrared light. The star symbol and label are the publisher’s; faint blobs are left-over starlight and noise.',
      orient=None, offsets=True, spread=.08, planets=[P('b', (290, 370), off(.286, -.099), 10, '2023', BALMER)]),
 dict(host='bet Pic', id='eso2609a', pub=ESO, instrument='Very Large Telescope, ERIS', epoch='3 December 2025', crop=(300, 0, 1300, 1000),
      credit='ESO/B. Sutlieff, M. Bonse et al.', star=(800, 500),
      colour='False colour for brightness in infrared (L′) light. The horizontal band is the edge-on debris disc. Star symbol and arrow are ESO’s.',
      orient='North is 59.5° left of up (ESO).', planets=[
   P('d', (1139, 499), 1127, 4, '3 December 2025', doi('10.3847/2041-8213/ae80a0')), P('b', (645, 505))]),
 dict(host='HD 95086', id='eso1324a', pub=ESO, instrument='Very Large Telescope, NACO', epoch='January 2012',
      credit='ESO/J. Rameau', star=(822, 630),
      colour='False colour, infrared (L′) light, starlight removed. The star mark and blue circle are ESO’s. ESO captions the circle as the size of Neptune’s orbit (30 AU across the radius), but on this card’s scale its radius is about 36 AU: read distances from the scale bar.',
      orient='North up, east left.', planets=[P('b', (648, 957), 624, 7, 'January 2012', doi('10.1088/2041-8205/772/2/L15'))]),
 dict(host='TYC 8998-760-1', id='eso2011a', pub=ESO, instrument='Very Large Telescope, SPHERE coronagraph', epoch='16 February 2020',
      credit='ESO/Bohn et al.', star=(193, 198),
      colour='False colour, near-infrared. The rings around the star (top left) are optical artefacts.',
      orient='North up, east left.', planets=[
   P('b', (490, 673), 1708, 3, '16 February 2020', doi('10.3847/2041-8213/aba27e')),
   P('c', (920, 1027), 3380, 6, '16 February 2020', doi('10.3847/2041-8213/aba27e'))]),
 dict(host='PDS 70', id='eso1821a', pub=ESO, instrument='Very Large Telescope, SPHERE coronagraph', epoch='(night not stated by ESO; released July 2018)',
      credit='ESO/A. Müller et al.', star=(992, 822),
      colour='False colour, near-infrared. The black disc is the coronagraph mask. The ring is the dusty disc around the young star.',
      orient='North is 90.3° left of up (ESO).', planets=[
   P('b', (1167, 932), 192, 8, '24 February 2018', doi('10.1051/0004-6361/201833584'))]),
 dict(host='AF Lep', id='potw2308a', pub=ESO, instrument='Very Large Telescope, SPHERE', epoch='2022 (one of two teams’ pictures)',
      crop=(2096, 80, 4095, 2079), credit='ESO/Mesa, De Rosa et al.', star=(3115, 1087),
      colour='False colour, near-infrared. Right-hand panel only; ESO’s caption does not say which team made which panel. The separation below is De Rosa and colleagues’ measurement; Mesa and colleagues (arXiv:2302.06213) measured 0.332″ to 0.335″. The black disc and star mark are ESO’s.',
      orient=None, planets=[P('b', (2498, 908), 339, 6, '20 October 2022', doi('10.1051/0004-6361/202345877'))]),
 dict(host='2MASS J12073346-3932539', id='26a_big-vlt', pub=ESO, instrument='Very Large Telescope, NACO', epoch='27 April 2004',
      credit='ESO', star=(1163, 1064),
      colour='Composite of three near-infrared bands (H, K, L). The bright centre is the brown dwarf itself; the red spot is the planet.',
      orient='North up, east left.', planets=[P('b', (378, 1639), 772, 4, '27 April 2004', doi('10.1051/0004-6361:200500116'))]),
 dict(host='TWA 7', id='weic2512', pub=WEBB, instrument='James Webb Space Telescope, MIRI, with the disc from VLT SPHERE', epoch='21 June 2024 (MIRI)',
      credit='ESA/Webb, NASA, CSA, A.M. Lagrange, M. Zamani (ESA/Webb)', star=(930, 920),
      colour='Orange is one mid-infrared band (MIRI); blue is the disc from a separate VLT SPHERE observation. The discovery paper calls the planet the best explanation for its source, and the fainter orange spot far left a background star. Star mark is the publisher’s.',
      orient='North up, east left.', offsets=True, planets=[P('b', (1117, 752), off(-1.10, 1.01), 30, '21 June 2024', doi('10.1038/s41586-025-09150-4'))]),
 dict(host='eps Ind A', id='weic2421a', pub=WEBB, instrument='James Webb Space Telescope, MIRI coronagraph', epoch='3 July 2023',
      credit='ESA/Webb, NASA, CSA, STScI, E. Matthews (Max Planck Institute for Astronomy)', star=(1079, 1082),
      colour='Blue is 10.6 µm and orange 15.5 µm mid-infrared light. The dashed circle and star mark are the publisher’s.',
      orient='North is 72.7° left of up (publisher).', fov=18.6,
      planets=[P('b', (628, 1250), 4114, 10, '3 July 2023', doi('10.1038/s41586-024-07837-8'))]),
]

def centroid(im, at, r):
    g = im.convert('L'); x0, y0 = at
    box = [(x, y, g.getpixel((x, y))) for x in range(x0 - r, x0 + r + 1) for y in range(y0 - r, y0 + r + 1)
           if 0 <= x < g.width and 0 <= y < g.height and (x - x0) ** 2 + (y - y0) ** 2 <= r * r]
    top = max(v for *_, v in box); w = [(x, y, v - .6 * top) for x, y, v in box if v > .6 * top]
    s = sum(v for *_, v in w)
    return (sum(x * v for x, _, v in w) / s, sum(y * v for _, y, v in w) / s)

def main():
    cache = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/gaia-direct-images'); cache.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    systems = {}
    for s in SYSTEMS:
        name, licence_url, file_url, page = s['pub']
        src = cache / (s['id'] + '.jpg')
        if not src.exists():
            req = urllib.request.Request(file_url % s['id'], headers={'User-Agent': 'gaia-explorer-pack'})
            src.write_bytes(urllib.request.urlopen(req, timeout=90).read())
        im = Image.open(src).convert('RGB')
        r = max(8, round(im.width / 60))
        crop = s.get('crop') or (0, 0, im.width, im.height)
        planets, scales = [], []
        for p in s['planets']:
            at = centroid(im, p['at'], r)
            dist = math.dist(at, s['star'])
            if p['sep']: scales.append(dist / (p['sep'] / 1000))
            planets.append((p, dist))
        if s.get('fov'): per_arcsec, spread = im.width / s['fov'], .02
        else:
            per_arcsec = sum(scales) / len(scales)
            spread = s.get('spread') or max(.05, (max(scales) - min(scales)) / 2 / per_arcsec)
        out = im.crop(crop); out.thumbnail((MAX, MAX), Image.LANCZOS)
        buf = io.BytesIO(); out.save(buf, 'JPEG', quality=82, optimize=True, progressive=True)
        file = s['host'].replace(' ', '-') + '.jpg'; (OUT / file).write_bytes(buf.getvalue())
        rows = []
        for p, dist in planets:
            row = dict(name=p['name'])
            if p['sep']: row.update(mas=p['sep'], err=p['err'], date=p['date'])
            else: row['picture'] = round(dist / per_arcsec * 1000)
            if p['source']: row['source'] = p['source']
            rows.append(row)
        systems[s['host']] = dict(file=file, width=out.width, height=out.height, instrument=s['instrument'], epoch=s['epoch'],
            credit=s['credit'], publisher=name, page=page % s['id'], licence='CC BY 4.0', licenceUrl=licence_url,
            changes=('Cropped and resized' if s.get('crop') else 'Resized') + ' from the release image.',
            colour=s['colour'], orient=s['orient'], offsets=s.get('offsets', False), scale=round(per_arcsec / (crop[2] - crop[0]), 5), spread=round(spread, 3),
            scaleFrom='the publisher’s stated field of view' if s.get('fov') else 'published planet positions', planets=rows,
            sourceSha256=hashlib.sha256(src.read_bytes()).hexdigest()[:16])
        print(f"{s['host']:26} {len(buf.getvalue())//1000:4} kB  px/arcsec {per_arcsec:7.1f} ±{spread:.0%}  " +
              ' '.join(f"{x:.0f}" for x in scales))
    (OUT / 'index.json').write_text(json.dumps(dict(accessed=ACCESS, systems=systems), ensure_ascii=False, separators=(',', ':')) + '\n')
    print('total bytes', sum(f.stat().st_size for f in OUT.iterdir()))

main()
