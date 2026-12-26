#!/usr/bin/env python3
# Spacecraft maps of Ceres, Vesta and Bennu (task 066). Downloads go in a directory of your choosing (about 700 MB):
#   B=https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic
#   curl -o ceres.tif $B/Ceres_Dawn_FC_DLR_global_20ppd_Oct2015.tif
#   curl -o vesta.tif $B/Vesta_Dawn_FC_HAMO_Mosaic_Global_74ppd.tif
#   curl -o bennu.tif $B/Bennu/Bennu_global_ShapeV20_GndControl_ROLOphase_ALBEDO_8bit_v6.tif
#   python3 -I scripts/pack-small-body-maps.py <that directory>
# Output: dist/explorer/sol/<body>-color-{1024,2048}.webp and their manifest.json entries. Needs Pillow and numpy.
# Longitudes: every output starts at 180 W (what sol.js and small-bodies.js sample). The Ceres and Bennu mosaics start
# at 0 E (label: CenterLongitude 180), so they are turned by half; checked on Occator (239.3 E, 19.8 N). The Vesta
# mosaic already starts at 180 W in the IAU system: Marcia falls at 339.6 E, 9 N, the gazetteer place.
import hashlib, json, pathlib, sys
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
OUT = pathlib.Path(__file__).resolve().parent.parent / 'dist/explorer/sol'
RETRIEVED = '2026-12-26'
B = 'https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/'
CITE = 'No access restriction stated; cite the authors (USGS Astropedia record)'
BODIES = {
    'ceres': (True, {
        'source': 'DLR Dawn Framing Camera global mosaic, 400 m/pixel (Roatsch et al.), USGS Astrogeology',
        'mission': 'Dawn (NASA), Framing Camera, 2015',
        'licence': CITE,
        'url': B + 'Ceres_Dawn_FC_DLR_global_20ppd_Oct2015.tif',
        'credit': 'Ceres: NASA/JPL-Caltech/UCLA/MPS/DLR/IDA, Dawn Framing Camera mosaic (DLR, Roatsch et al. 2015), USGS Astrogeology',
        'note': 'Clear-filter (grey) mosaic, contrast as the producer stretched it: brightness differences are real, their scale is not calibrated.'}),
    'vesta': (False, {
        'source': 'DLR Dawn Framing Camera HAMO global mosaic, 60 m/pixel (DLR Institute of Planetary Research), USGS Astrogeology',
        'mission': 'Dawn (NASA), Framing Camera, high altitude mapping orbit, 2011-2012',
        'licence': CITE,
        'url': B + 'Vesta_Dawn_FC_HAMO_Mosaic_Global_74ppd.tif',
        'credit': 'Vesta: NASA/JPL-Caltech/UCLA/MPS/DLR/IDA, Dawn Framing Camera HAMO mosaic (DLR, 2013), USGS Astrogeology',
        'note': 'Grey mosaic. Parts of the north were lit at a low angle or not at all during the mapping, so they look dark.'}),
    'bennu': (True, {
        'source': 'OSIRIS-REx OCAMS global albedo mosaic, 6.25 cm/pixel (Golish et al. 2021), USGS Astrogeology',
        'mission': 'OSIRIS-REx (NASA), MapCam and PolyCam, 2019',
        'licence': 'Public domain (USGS Astropedia record; cite the authors)',
        'url': B + 'Bennu/Bennu_global_ShapeV20_GndControl_ROLOphase_ALBEDO_8bit_v6.tif',
        'credit': 'Bennu: NASA/Goddard/University of Arizona, OSIRIS-REx albedo mosaic (Golish et al. 2021, doi:10.1016/j.icarus.2020.114133), USGS Astrogeology',
        'note': 'Grey albedo mosaic, projected from the shape model on to a sphere.'}),
}


def main(src):
    mf = OUT / 'manifest.json'
    tail = '\n' if mf.read_text().endswith('\n') else ''
    d = json.loads(mf.read_text())
    for body, (turn, entry) in BODIES.items():
        path = pathlib.Path(src) / (body + '.tif')
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        im = Image.open(path).convert('L')
        big = im.resize((4096, 2048), Image.LANCZOS)
        a = np.asarray(big)
        if turn:
            a = np.roll(a, 2048, axis=1)
        # The mosaics are grey and dark in places: one linear gain to a common mean, no curve.
        lit = a[a > 4]
        gain = min(2.5, 128 / lit.mean())
        a = np.clip(np.round(a * gain), 0, 255).astype('u1')
        # Unimaged or night-side ground touching a pole (black in the source): one flat darker tone, never drawn as terrain.
        dark = a <= 6
        gap = np.logical_and.accumulate(dark, axis=0) | np.logical_and.accumulate(dark[::-1], axis=0)[::-1]
        a = np.where(gap, 74, a).astype('u1')
        lat = np.radians(90 - (np.arange(2048) + .5) * 180 / 2048)
        missing = float((gap.mean(axis=1) * np.cos(lat)).sum() / np.cos(lat).sum())
        sizes = {}
        for W, quality in ((1024, 68), (2048, 45)):
            p = OUT / ('%s-color-%d.webp' % (body, W))
            Image.fromarray(a).resize((W, W // 2), Image.LANCZOS).save(p, quality=quality, method=6)
            sizes[str(W)] = p.stat().st_size
        if abs(gain - 1) > .1:
            entry = dict(entry, note=entry['note'] + ' Shown %.1f times brighter.' % gain)
        note = entry['note']
        if missing >= .001:
            note += ' %.1f %% of the globe was never imaged: it is a flat darker tone, not terrain.' % (100 * missing)
        d['bodies'][body] = {'layers': {'color': dict(entry, note=note, retrieved=RETRIEVED, noData=round(missing, 4), sourceSha256=digest, tiers=sizes)}}
        print(body, sizes, 'gain %.2f' % gain, digest[:12])
    mf.write_text(json.dumps(d, indent=1, ensure_ascii=False) + tail)


main(sys.argv[1])
