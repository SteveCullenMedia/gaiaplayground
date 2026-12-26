#!/usr/bin/env python3
"""Pack Gaia DR4 variable stars that are in the shipped local sample into dist/explorer/variables/.

  python3 scripts/pack-variables.py --cache DIR     query the ESA Gaia archive (cached in DIR) and write the pack
                                                    (needs numpy; downloads about 800 MB of table rows the first time)

Release: Gaia DR4, the release of the sample's source IDs. Tables gaiadr4.vari_cepheid, vari_rrlyrae,
vari_eclipsing_binary and vari_long_period_variable (TAP, https://gea.esac.esa.int/tap-server/tap), epoch photometry
by DataLink (RETRIEVAL_TYPE=EPOCH_PHOTOMETRY, RELEASE=Gaia DR4). Licence and credit: see LICENCE below.
Data model: https://gea.esac.esa.int/archive/documentation/GDR4/Gaia_archive/chap_datamodel/

Nothing is fitted or estimated here. Periods, epochs, amplitudes and class labels are DPAC's published values. Each
light-curve point is one published field-of-view G transit (g_obs_time, g_mag); the variability pipeline's own
outlier rejection is not applied, so stray points can remain. Positions are the shipped sample's own.

Selection (also written to index.json):
  Cepheids       every one in the sample
  RR Lyrae       every one in the sample, up to MAX_RRL brightest in G
  Eclipsing      the MAX_EB brightest in G with global_ranking >= 0.5, primary depth >= 0.1 mag and a depth the
                 transits themselves reach (the second faintest is 0.6 to 1/1.6 of the published depth below the median)
  Long-period    the MAX_LPV brightest in G with primary peak-to-peak (2 x semi-amplitude) >= 0.1 mag
and in every class at least MIN_POINTS usable epochs.
"""
import argparse, csv, gzip, io, json, math, os, re, sys, time, urllib.parse, urllib.request, zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist'
OUT = DIST / 'explorer/variables'
TAP = 'https://gea.esac.esa.int/tap-server/tap/sync'
DATALINK = 'https://gea.esac.esa.int/data-server/data'
READ = '2026-12-26'
LICENCE = ('ESA/Gaia/DPAC. The Gaia licence page (https://www.cosmos.esa.int/web/gaia-users/license) says '
           'CC BY-NC 3.0 IGO; the DR4 documentation says open and free to use with credit to ESA/Gaia/DPAC.')
TOP = 12 * 4 ** 12 * 2 ** 35             # above the largest Gaia source_id
MAX_RRL, MAX_EB, MAX_LPV, MIN_POINTS, SHARD = 150, 150, 150, 20, 25

# table -> (columns, first number of source_id chunks; a chunk that times out is halved)
TABLES = {
    'cepheid': ('source_id,pf,p1_o,p2_o,peak_to_peak_g,int_average_g,epoch_g,reference_time_g,'
                'type_best_classification,mode_best_classification', 8),
    'rrlyrae': ('source_id,pf,p1_o,peak_to_peak_g,int_average_g,epoch_g,reference_time_g,best_classification', 24),
    'eclipsing_binary': ('source_id,frequency,reference_time,global_ranking,g_median,model_type,'
                         'derived_primary_ecl_depth,derived_secondary_ecl_depth,derived_primary_ecl_phase,'
                         'derived_secondary_ecl_phase,derived_primary_ecl_duration', 192),
    'long_period_variable': ('source_id,model_phot_frequency,model_g_amplitude,model_g_mean_mag,model_reference_time,'
                             'score_lpv,chemical_type', 384),
}
CLASS = {'cepheid': 'cep', 'rrlyrae': 'rrl', 'eclipsing_binary': 'eb', 'long_period_variable': 'lpv'}


def post(url, params, timeout=180, tries=12):
    data = urllib.parse.urlencode(params).encode()
    for i in range(tries):
        try:
            return urllib.request.urlopen(url, data, timeout=timeout).read()
        except urllib.error.HTTPError as e:
            if e.code not in (408, 500, 502, 503, 504):
                raise RuntimeError(f'{e.code} {e.read()[:600]}')
        except Exception as e:                                  # network
            sys.stderr.write(f'{e}\n')
        time.sleep(min(60, 5 * (i + 1)))
    raise RuntimeError('gave up: ' + url)


def fetch_chunk(cache, name, cols, a, b, depth=0):
    """gz CSV files covering source_id in [a, b). The archive aborts a synchronous job after 60 s: halve and retry."""
    f = cache / f'{name}_{a}_{b}.gz'
    if f.exists():
        return [f]
    marker = f.with_suffix('.split')                            # this range timed out before: go straight to halves
    try:
        if marker.exists():
            raise RuntimeError('split')
        text = post(TAP, {'REQUEST': 'doQuery', 'LANG': 'ADQL', 'FORMAT': 'csv', 'MAXREC': '3000000',
                          'QUERY': f'select {cols} from gaiadr4.vari_{name} where source_id>={a} and source_id<{b}'},
                    tries=4)
    except RuntimeError:
        if depth > 8:
            raise
        marker.touch()
        m = (a + b) // 2
        return fetch_chunk(cache, name, cols, a, m, depth + 1) + fetch_chunk(cache, name, cols, m, b, depth + 1)
    if text.count(b'\n') >= 3000000:
        raise RuntimeError('truncated result')
    tmp = f.with_suffix('.tmp')
    tmp.write_bytes(gzip.compress(text, 3))
    tmp.rename(f)
    return [f]


def table(cache, name):
    cols, n = TABLES[name]
    edges = [TOP * i // n for i in range(n + 1)]
    with ThreadPoolExecutor(6) as ex:
        files = list(ex.map(lambda i: fetch_chunk(cache, name, cols, edges[i], edges[i + 1]), range(n)))
    return [f for part in files for f in part]


def sample():
    """(sorted ids, row of each, page reader) for every row of the shipped local sample, same layout as decode.js."""
    tiers = json.loads(re.search(r'^const tiers=(\[.*\]);$', (DIST / 'app.js').read_text(), re.M).group(1))
    parts, start = [], 0
    for t in tiers:
        for p in t['parts']:
            parts.append((p['path'].split('?')[0], p['n'], start))
            start += p['n']
    ids = np.empty(start, '<u8')
    xyz = np.empty((start, 3), 'f4')
    phot = np.empty((start, 3), '<i2')
    for path, n, first in parts:
        b = gzip.decompress((DIST / path).read_bytes())
        magic, rows, groups, at = np.frombuffer(b, '<u4', 4)
        assert (magic, rows, at) == (0x36414947, n, first), path
        box = np.frombuffer(b, '<f4', groups * 8, 16).reshape(groups, 8)
        planes = np.frombuffer(b[16 + 32 * groups:], 'u1').reshape(29, 8, n // 8)
        cols = np.packbits(np.unpackbits(planes, axis=2).transpose(0, 2, 1), axis=2).reshape(29, n)
        s = cols[:20].T.copy().view('<i2')
        g = np.repeat(np.arange(groups), box[:, 1].astype(int))
        xyz[first:first + n] = box[g, 2:5] + (s[:, :3] * box[g, 7:8].astype(float)).astype('f4')
        phot[first:first + n] = s[:, 7:10]
        ids[first:first + n] = cols[21:].T.copy().view('<u8')[:, 0]
    order = np.argsort(ids, kind='stable')
    return ids[order], order, xyz, phot


def num(v):
    """A published value, or None. Array columns give their first element."""
    v = (v or '').strip().strip('"').strip('([{ ').split(',')[0].strip(' )]}')
    try:
        x = float(v)
    except ValueError:
        return None
    return x if math.isfinite(x) else None


def matched(cache, name, ids, rows):
    """Table rows whose star is in the sample, each with its row number."""
    out = []
    for f in table(cache, name):
        with gzip.open(f, 'rt', newline='') as fh:
            batch = list(csv.DictReader(fh))
        if not batch:
            continue
        want = np.array([int(r['source_id']) for r in batch], '<u8')
        at = np.minimum(np.searchsorted(ids, want), len(ids) - 1)
        for r, i, ok in zip(batch, at, ids[at] == want):
            if ok:
                r['row'] = int(rows[i])
                out.append(r)
    return out


def describe(cls, r):
    """Published period (days), epoch of phase zero and amplitude, or None when the table lacks them."""
    if cls in ('cep', 'rrl'):
        pf, p1 = num(r['pf']), num(r['p1_o'])
        sub = (r.get('type_best_classification') or r.get('best_classification') or '').strip('"')
        mode = (r.get('mode_best_classification') or '').strip('"')
        # RRd stars pulsate in two modes; the first overtone is normally the stronger one.
        period = (p1 or pf) if sub in ('RRc', 'RRd') else (pf or p1)
        overtone = period is not None and period == p1
        t0, amp = num(r['epoch_g']), num(r['peak_to_peak_g'])
        if not (period and t0 is not None and amp):
            return None
        return dict(period=period, t0=t0, amp=amp, sub=sub, note=mode,
                    mode='first overtone' if overtone else 'fundamental')
    if cls == 'eb':
        f, t0 = num(r['frequency']), num(r['reference_time'])
        d1, ph1 = num(r['derived_primary_ecl_depth']), num(r['derived_primary_ecl_phase'])
        rank = num(r['global_ranking'])
        if not (f and t0 is not None and d1 and d1 >= .1 and ph1 is not None and rank is not None and rank >= .5):
            return None
        d2, ph2 = num(r['derived_secondary_ecl_depth']), num(r['derived_secondary_ecl_phase'])
        two = d2 is not None and ph2 is not None and d2 > 0
        # Phase zero is moved to the primary eclipse.
        return dict(period=1 / f, t0=t0 + ph1 / f, amp=d1, sub='', note=r['model_type'].strip('"'),
                    d2=round(d2, 3) if two else None, ph2=round((ph2 - ph1) % 1, 4) if two else None)
    f, a, t0 = num(r['model_phot_frequency']), num(r['model_g_amplitude']), num(r['model_reference_time'])
    if not (f and a and t0 is not None and 2 * a >= .1):
        return None
    chem = (r.get('chemical_type') or '').strip('"')
    return dict(period=1 / f, t0=t0, amp=2 * a, sub=chem if chem in ('C', 'O') else '', note='')


def epochs(cache, wanted):
    """source_id -> [(time, g_mag)] from DataLink. One request a star, several at once, each answer cached."""
    def one(sid):
        f = cache / f'epoch_{sid}.csv.gz'
        if not f.exists():
            body = post(DATALINK, {'ID': sid, 'RETRIEVAL_TYPE': 'EPOCH_PHOTOMETRY', 'FORMAT': 'CSV',
                                   'RELEASE': 'Gaia DR4'}, timeout=240)
            if body[:2] == b'PK':
                z = zipfile.ZipFile(io.BytesIO(body))
                body = z.read(z.namelist()[0])
            tmp = f.with_suffix('.tmp')
            tmp.write_bytes(gzip.compress(body, 6))
            tmp.rename(f)
        points = []
        with gzip.open(f, 'rt', newline='') as fh:
            for r in csv.DictReader(fh):
                t, m, flux = num(r['g_obs_time']), num(r['g_mag']), num(r['g_flux'])
                if t is not None and m is not None and flux and flux > 0:
                    points.append((t, m))
        return sid, points

    with ThreadPoolExecutor(12) as ex:
        out = {}
        for n, (sid, points) in enumerate(ex.map(one, wanted)):
            out[sid] = points
            if n % 50 == 0:
                print('light curves', n, flush=True)
    return out


def scatter(points):
    """Typical distance from the median of its own phase bin (12 bins) / typical distance from the overall median.
    Medians, so a stray transit does not decide it. Near 1 means the period explains little."""
    m = np.array([p[1] for p in points])
    bins = np.minimum((np.array([p[0] for p in points]) * 12).astype(int), 11)
    within = np.concatenate([np.abs(m[bins == k] - np.median(m[bins == k])) for k in range(12) if (bins == k).any()])
    total = np.median(np.abs(m - np.median(m)))
    return float(min(1.0, np.median(within) / total)) if total > 0 else 1.0


def supported(depth, points):
    """An eclipse depth from the geometric model that the transits themselves reach. The second faintest transit is
    used, so one stray point cannot vouch for it."""
    m = sorted(p[1] for p in points)
    reach = m[-2] - m[len(m) // 2]
    return 0.6 * depth <= reach and depth <= 1.6 * reach


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--cache', required=True, type=Path, help='directory for downloaded table rows (not in the repo)')
    args = ap.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    ids, rows, xyz, phot = sample()
    print('sample rows', len(ids), flush=True)

    chosen, counts = {}, {}
    for name, cls in CLASS.items():
        found = matched(args.cache, name, ids, rows)
        usable = []
        for r in found:
            d = describe(cls, r)
            if d:
                d.update(cls=cls, id=r['source_id'], row=r['row'], g=phot[r['row'], 0] / 100)
                usable.append(d)
        usable.sort(key=lambda d: (d['g'], d['id']))
        cap = {'cep': len(usable), 'rrl': MAX_RRL, 'eb': MAX_EB, 'lpv': MAX_LPV}[cls]
        counts[cls] = {'table': name, 'inSample': len(found), 'qualify': len(usable)}
        # Ask for spares so stars with too few epochs (or an unsupported eclipse depth) can be replaced.
        chosen[cls] = (usable[:cap + (80 if cls == 'eb' else 20)], cap)
        print(cls, counts[cls], flush=True)

    curves = epochs(args.cache, [d['id'] for part, _ in chosen.values() for d in part])
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob('*.json'):
        old.unlink()
    stars = []
    for cls, (part, cap) in chosen.items():
        keep = []
        for d in part:
            pts = curves.get(d['id'], [])
            if len(pts) >= MIN_POINTS and len(keep) < cap and (cls != 'eb' or supported(d['amp'], pts)):
                folded = sorted((((t - d['t0']) / d['period']) % 1, m) for t, m in pts)
                keep.append((d, folded, max(t for t, _ in pts) - min(t for t, _ in pts)))
        counts[cls]['shown'] = len(keep)
        for k in range(0, len(keep), SHARD):
            shard = f'{cls}-{k // SHARD}'
            body = {}
            for d, folded, span in keep[k:k + SHARD]:
                body[d['id']] = {'p': [int(p * 10000) % 10000 for p, _ in folded],
                                 'm': [int(round(m * 1000)) for _, m in folded]}
                p = xyz[d['row']].astype(float)
                pc = float(np.sqrt((p * p).sum()))
                star = {'id': d['id'], 'c': cls, 'row': d['row'], 'shard': shard,
                        'l': round(math.degrees(math.atan2(p[1], p[0])) % 360, 4),
                        'b': round(math.degrees(math.asin(p[2] / pc)), 4), 'pc': round(pc, 1),
                        'g': round(d['g'], 2), 'bp': round(phot[d['row'], 1] / 100, 2),
                        'teff': int(phot[d['row'], 2]) & 65535,
                        'P': float(f"{d['period']:.8g}"), 't0': round(d['t0'], 4), 'A': round(d['amp'], 3),
                        'n': len(folded), 'span': int(round(span)), 'sc': round(scatter(folded), 2)}
                for key in ('sub', 'mode', 'note', 'd2', 'ph2'):
                    if d.get(key) not in (None, ''):
                        star[key] = d[key]
                stars.append(star)
            (OUT / f'{shard}.json').write_text(json.dumps(body, separators=(',', ':')))
    index = {'release': 'Gaia DR4', 'read': READ, 'licence': LICENCE, 'sampleRows': len(ids), 'counts': counts,
             'selection': {'cep': 'every Cepheid in the sample', 'rrl': f'the {MAX_RRL} brightest RR Lyrae in the sample',
                           'eb': f'the {MAX_EB} brightest eclipsing binaries in the sample with a ranking of 0.5 or more and an eclipse of 0.1 mag or more that its own transits reach',
                           'lpv': f'the {MAX_LPV} brightest long-period variables in the sample that vary by 0.1 mag or more'},
             'stars': stars}
    (OUT / 'index.json').write_text(json.dumps(index, separators=(',', ':')))
    total = sum(f.stat().st_size for f in OUT.glob('*.json'))
    packed = sum(len(gzip.compress(f.read_bytes(), 9)) for f in OUT.glob('*.json'))
    print(json.dumps(counts))
    print('stars', len(stars), 'bytes', total, 'gzip', packed, 'index', (OUT / 'index.json').stat().st_size)


if __name__ == '__main__':
    main()
