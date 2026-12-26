#!/usr/bin/env python3
"""Download every Gaia DR4 source that belongs in the nearest 1M stars of dist/local6 (input of pack-local6.py).

  python3 scripts/fetch-gaia-nearby.py OUTDIR      about 1.13M rows, 230 MB of CSV, under an hour; rerun to resume

Source: ESA Gaia Archive TAP, https://gea.esac.esa.int/tap-server/tap, table gaiadr4.gaia_source (Gaia DR4,
ESA/Gaia/DPAC; https://gea.esac.esa.int/archive/). The shipped sample is DR4 (ref_epoch 2017.5), so DR3 rows must
never be mixed in: the two releases differ in values and are not joined by source ID.
Cuts, the ones the shipped rows follow (every packed row within 100 pc passes them): parallax_over_error > 10 and a
measured radial_velocity. No magnitude, colour or RUWE cut. Distance is 1000 / parallax, so parallax >= 4.58 covers
the 218 pc edge of the 1M sample with a little to spare.
Anonymous synchronous queries are cut off after 60 s, so the sky is read in source-ID ranges (nested HEALPix order);
a range that keeps failing is split into four (failures are mostly server load, so it retries first).
"""
import concurrent.futures as cf, sys, time, urllib.parse, urllib.request
from pathlib import Path

TAP = 'https://gea.esac.esa.int/tap-server/tap/sync'
COLUMNS = 'source_id,ra,dec,l,b,parallax,parallax_over_error,pmra,pmdec,radial_velocity,phot_g_mean_mag,bp_rp,teff,ref_epoch'
CUTS = 'parallax>=4.58 AND parallax_over_error>10 AND radial_velocity IS NOT NULL'
PIXELS = 12 * 4 ** 12          # source_id >> 35 is the level-12 HEALPix pixel

def ask(lo, hi):
    query = f'SELECT {COLUMNS} FROM gaiadr4.gaia_source WHERE source_id>={lo << 35} AND source_id<{hi << 35} AND {CUTS}'
    body = urllib.parse.urlencode(dict(REQUEST='doQuery', LANG='ADQL', FORMAT='csv', MAXREC='3000000', QUERY=query))
    with urllib.request.urlopen(TAP, body.encode(), timeout=200) as r:
        data = r.read()
    # MAXREC is far above any range, and an error arrives as a VOTable, never as this header.
    assert data.startswith(b'source_id,') and data.endswith(b'\n'), data[:300]
    return data

def get(out, lo, hi):
    """Rows of one range into out/LO_HI.csv; an empty file marks a range held by its four pieces."""
    f = out / f'{lo:09d}_{hi:09d}.csv'
    pieces = [(lo + j * ((hi - lo) // 4), lo + (j + 1) * ((hi - lo) // 4)) for j in range(4)]
    if f.exists():
        if not f.stat().st_size:
            for a, b in pieces: get(out, a, b)
        return
    for attempt in range(8):
        try:
            data = ask(lo, hi)
            f.with_suffix('.tmp').write_bytes(data); f.with_suffix('.tmp').rename(f)
            print(lo, hi, data.count(b'\n') - 1, flush=True)
            return
        except Exception as e:
            print('retry', lo, hi, attempt, str(e)[:100], flush=True)
            time.sleep(5 * (attempt + 1))
        if attempt == 3 and hi - lo >= 4096:
            f.write_bytes(b'')          # marked before the pieces, so a rerun resumes them instead of refetching
            for a, b in pieces: get(out, a, b)
            return
    raise RuntimeError(f'range {lo}-{hi} failed; run again to resume')

def main():
    if len(sys.argv) != 2: sys.exit(__doc__)
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    step = PIXELS // 256
    with cf.ThreadPoolExecutor(3) as pool:
        list(pool.map(lambda k: get(out, k * step, (k + 1) * step), range(256)))
    print('FETCH_OK')

if __name__ == '__main__':
    main()
