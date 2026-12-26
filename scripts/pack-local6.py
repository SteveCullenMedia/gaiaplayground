#!/usr/bin/env python3
"""Rebuild the nearest 1M stars in dist/local6 (p0000 p0150 p0300 p0500 p0750) from the complete Gaia DR4 list.

  python3 scripts/fetch-gaia-nearby.py CACHE         download (once; ESA archive, see that file)
  python3 scripts/pack-local6.py CACHE               rebuild the five pages, and in dist/app.js the 4,096-star starter,
                                                     the `temp`, `radius`, `reach`, `mb` and page versions of the tiers
  python3 scripts/pack-local6.py CACHE --check       rebuild in memory, fail if dist/local6 or dist/app.js differs
Then run scripts/etz-test.cjs --write and scripts/stamp-versions.mjs. Needs numpy and a clone that holds BASE.

The shipped tiers are shells of distance from the Sun, but the original download came back short: within 218 pc the
archive holds 1.13M qualifying sources and the pages held 1M, with whole directions missing near the Sun.
  1. 150K, 300K and 500K: the nearest rows of the complete list, so each is a sphere.
  2. 1M: everything inside the 500K sphere, then an even thinning (a fixed hash of the source ID, blind to direction)
     of the shell out to the unchanged edge, where the untouched p1000 page begins. No hollow shell, no new pages.
  3. Planet hosts (hosts7.json `gi`) and named stars (`names` in app.js) keep their exact row number, so a few of
     them lie just outside a sphere (`reach` records the farthest).
  4. Rows already in the sample keep their packed values. New rows are encoded the same way from DR4 columns. A row
     with no packed temperature takes DR4 `teff` when the archive has one (the old download missed most nearby ones,
     which would have left Temperature mode patchy).
  5. Page sizes, group counts, file format and every page from p1000 on stay as they were. No invented rows.
"""
import base64, gzip, hashlib, json, re, subprocess, sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
BASE = '2d33e47039cf9e6a68ec82b9fabe455e4d524ecd'    # the catalog as first published in this repository
PAGES = [('p0000', 150000), ('p0150', 150000), ('p0300', 200000), ('p0500', 250000), ('p0750', 250000)]
ENDS = [150000, 300000, 500000, 1000000]
LY = 3.26156
# ICRS to Galactic rotation (Gaia DR4 documentation, the Hipparcos A_G matrix).
GALACTIC = np.array([[-0.0548755604162154, -0.8734370902348850, -0.4838350155487132],
                     [0.4941094278755837, -0.4448296299600112, 0.7469822444972189],
                     [-0.8676661490190047, -0.1980763734312015, 0.4559837761750669]])

def base(name):
    return subprocess.run(['git', 'show', f'{BASE}:dist/{name}'], cwd=ROOT, check=True, stdout=subprocess.PIPE).stdout

def js_round(x):
    return np.floor(x + .5).astype(np.int64)

def bitplanes(cols):
    """29 byte columns <-> 29 x 8 bit planes. The packed form is its own layout in decode.js."""
    n = cols.shape[1]
    bits = np.unpackbits(cols.reshape(-1, 1), axis=1).reshape(29, n, 8)
    return np.packbits(bits.transpose(0, 2, 1), axis=2).tobytes()

def columns(data, n):
    planes = np.frombuffer(data, 'u1').reshape(29, 8, n // 8)
    return np.packbits(np.unpackbits(planes, axis=2).transpose(0, 2, 1), axis=2).reshape(29, n)

def radial(xyz, vel):
    p, v = xyz.astype(float), vel.astype(float) * 4
    return js_round((p * v).sum(1) / np.sqrt((p * p).sum(1)))

def read(raw, n, start):
    b = gzip.decompress(raw)
    magic, rows, groups, first = np.frombuffer(b, '<u4', 4)
    assert (magic, rows, first) == (0x36414947, n, start)
    box = np.frombuffer(b, '<f4', groups * 8, 16).reshape(groups, 8)
    c = columns(b[16 + 32 * groups:], n)
    s = c[:20].T.copy().view('<i2')
    size = box[:, 1].astype(int)
    g = np.repeat(np.arange(groups), size)
    xyz = (box[g, 2:5] + (s[:, :3] * box[g, 7:8].astype(float)).astype('f4')).astype('f4')
    return box, dict(xyz=xyz, vel=s[:, 3:6], rv=radial(xyz, s[:, 3:6]) + s[:, 6], phot=s[:, 7:10],
                     fac=c[20], id=c[21:].T.copy().view('<u8')[:, 0])

def write(star, rows, box, start):
    n = len(rows); s = np.zeros((n, 10), '<i2'); out = np.zeros_like(box); a = 0
    for g, size in enumerate(box[:, 1].astype(int)):
        r = rows[a:a + size]; p = star['xyz'][r]
        mid = ((p.min(0).astype(float) + p.max(0)) / 2).astype('f4')
        q = np.float32(np.abs(p.astype(float) - mid).max() / 32760)
        k = js_round((p.astype(float) - mid) / q)
        pos = (mid + (k * float(q)).astype('f4')).astype('f4')
        rest = star['rv'][r] - radial(pos, star['vel'][r]); assert np.abs(rest).max() < 32768
        s[a:a + size, :3] = k; s[a:a + size, 6] = rest
        speed = np.sqrt(((star['vel'][r] * .04) ** 2).sum(1)).max()
        away = np.sqrt(((pos.astype(float) - mid) ** 2).sum(1)).max()
        out[g] = [a, size, *mid, away * 1.0001 + .01, speed * 1.0001 + .1, q]
        a += size
    s[:, 3:6] = star['vel'][rows]; s[:, 7:10] = star['phot'][rows]
    cols = np.vstack([s.view('u1').reshape(n, 20).T, star['fac'][rows][None],
                      star['id'][rows].astype('<u8').view('u1').reshape(n, 8).T])
    head = np.array([0x36414947, n, len(box), start], '<u4').tobytes()
    return gzip.compress(head + out.astype('<f4').tobytes() + bitplanes(cols), 9, mtime=0)

def catalog(cache):
    """The downloaded rows, sorted by source ID."""
    names = 'source_id ra dec l b parallax parallax_over_error pmra pmdec radial_velocity phot_g_mean_mag bp_rp teff ref_epoch'
    ids, rows = [], []
    for f in sorted(Path(cache).glob('*.csv')):
        lines = f.read_text().splitlines()
        if not lines: continue                  # a range held by its four pieces
        assert lines[0] == names.replace(' ', ','), f
        for line in lines[1:]:
            v = line.split(',')
            ids.append(int(v[0])); rows.append([float(x) if x else np.nan for x in v[1:]])
    assert ids, f'no rows in {cache}: run scripts/fetch-gaia-nearby.py first'
    ids = np.array(ids, np.uint64); rows = np.array(rows); order = np.argsort(ids)
    ids, rows = ids[order], rows[order]
    assert (np.diff(ids.astype(np.int64)) > 0).all(), 'duplicate source ID in the download'
    c = dict(zip(names.split()[1:], rows.T)); c['id'] = ids
    assert (c['ref_epoch'] == 2017.5).all() and (c['parallax_over_error'] > 10).all(), 'not the DR4 query'
    assert not np.isnan([c['parallax'], c['radial_velocity'], c['pmra'], c['pmdec'], c['phot_g_mean_mag']]).any()
    return c

def encode(c, i):
    """Packed values of catalog rows i, the convention the shipped rows follow."""
    l, b = np.radians(c['l'][i]), np.radians(c['b'][i]); plx = c['parallax'][i]
    d = 1000 / plx
    xyz = np.stack([d * np.cos(b) * np.cos(l), d * np.cos(b) * np.sin(l), d * np.sin(b)], 1).astype('f4')
    a, e = np.radians(c['ra'][i]), np.radians(c['dec'][i])
    out = np.stack([np.cos(e) * np.cos(a), np.cos(e) * np.sin(a), np.sin(e)], 1)
    east = np.stack([-np.sin(a), np.cos(a), 0 * a], 1)
    north = np.stack([-np.sin(e) * np.cos(a), -np.sin(e) * np.sin(a), np.cos(e)], 1)
    k = 4.740470463                             # km/s for 1 AU per year
    rv = c['radial_velocity'][i]
    v = (rv[:, None] * out + (k * c['pmra'][i] / plx)[:, None] * east + (k * c['pmdec'][i] / plx)[:, None] * north) @ GALACTIC.T
    vel = js_round(js_round(v * 100) / 4); rv = js_round(rv * 100)
    assert np.abs(vel).max() < 32768
    mmag = lambda x: js_round(js_round(np.nan_to_num(x) * 1000) / 10)
    colour = c['bp_rp'][i]
    phot = np.stack([mmag(c['phot_g_mean_mag'][i]), np.where(np.isnan(colour), -500, mmag(colour)),
                     temperature(c, i)], 1).astype('<i2')       # teff is read back as unsigned
    fac = np.maximum(1, -(-np.maximum(np.abs(vel * 4).max(1), np.abs(rv)) // 32767))
    return dict(xyz=xyz, vel=vel.astype('<i2'), rv=rv, phot=phot, fac=fac.astype('u1'), id=c['id'][i])

def temperature(c, i):
    t = js_round(np.nan_to_num(c['teff'][i])); assert t.max() < 65536
    return np.where(t > 32767, t - 65536, t)

def mix(ids):
    return ids * np.uint64(0x9E3779B97F4A7C15)   # fixed shuffle, the same on every run and blind to position

def choose(star, dist, old_page, pinned_page):
    """Page (0 to 4) of every row of the pool, -1 for rows outside the 1M. Also the radius of each sphere in pc."""
    N = len(dist); pages = np.full(N, -1); inside = np.zeros(N, bool); radii = []
    near = np.lexsort((star['id'], dist))
    for k, end in enumerate(ENDS[:3]):
        pins = pinned_page == k
        pages[pins] = k; inside |= pins
        add = near[(~inside & (pinned_page < 0))[near]][:end - inside.sum()]
        pages[add] = k; inside[add] = True
        assert inside.sum() == end
        radii.append(float(dist[add].max()))
    pins = pinned_page >= 3
    pool = np.flatnonzero(~inside & (pinned_page < 0))
    assert (dist[pool] >= radii[2]).all()
    pool = pool[np.argsort(mix(star['id'][pool]))][:500000 - pins.sum()]
    assert len(pool) == 500000 - pins.sum(), 'the catalog is too small for the 1M'
    # p0500 and p0750 are two halves of one shell: keep a row's half where possible, level the rest.
    pages[pins] = pinned_page[pins]
    for k in (3, 4):
        room = 250000 - int((pages == k).sum())
        stay = pool[(old_page[pool] == k)]
        pages[stay[np.argsort(mix(star['id'][stay]))][:room]] = k
    left = pool[pages[pool] < 0]; left = left[np.argsort(mix(star['id'][left]))]
    short = 250000 - int((pages == 3).sum()); assert 0 <= short <= len(left)
    pages[left[:short]] = 3; pages[left[short:]] = 4
    return pages, radii

def arrange(star, members, pins, box, start):
    """Rows of one page. Free stars go down the original median-split tree; pinned rows keep their number."""
    n = int(box[:, 1].sum()); rows = np.full(n, -1); rows[pins[1] - start] = pins[0]
    first = box[:, 0].astype(int); size = box[:, 1].astype(int)
    room = np.array([(rows[a:a + m] < 0).sum() for a, m in zip(first, size)])
    def split(a, b, free):
        if b - a == 1:
            slots = first[a] + np.flatnonzero(rows[first[a]:first[a] + size[a]] < 0)
            rows[slots] = free[np.lexsort((star['id'][free], star['phot'][free, 0]))]; return   # bright first
        m = (a + b) // 2; delta = box[m:b, 2:5].mean(0) - box[a:m, 2:5].mean(0); axis = int(np.abs(delta).argmax())
        order = free[np.lexsort((star['id'][free], np.sign(delta[axis]) * star['xyz'][free, axis]))]
        k = room[a:m].sum(); split(a, m, order[:k]); split(m, b, order[k:])
    split(0, len(box), np.setdiff1d(members, pins[0]))
    assert (rows >= 0).all(); return rows

def later_pages(text):
    """IDs and nearest distance of the pages that follow the 1M (they are not rewritten)."""
    tiers = json.loads(re.search(r'^const tiers=(\[.*\]);$', text, re.M).group(1))
    parts = [(part['path'].split('?')[0], part['n']) for t in tiers for part in t['parts']][5:]
    ids, edge, start = [], None, 1000000
    for path, n in parts:
        box, p = read((ROOT / 'dist' / path).read_bytes(), n, start); start += n
        ids.append(p['id'])
        if edge is None: edge = float(np.sqrt((p['xyz'].astype(float) ** 2).sum(1)).min())
    return np.concatenate(ids), edge

def build(cache):
    text = (ROOT / 'dist/app.js').read_text()
    boxes, parts, start = [], [], 0
    for name, n in PAGES:
        b, p = read(base(f'local6/{name}.bin'), n, start); boxes.append(b); parts.append(p); start += n
    old = {k: np.concatenate([p[k] for p in parts]) for k in parts[0]}
    N = start; old_page = np.repeat(np.arange(5), [n for _, n in PAGES])
    later, edge = later_pages(text)
    c = catalog(cache)
    order = np.argsort(old['id']); at = np.searchsorted(c['id'], old['id'])
    assert at.max() < len(c['id']) and (c['id'][at] == old['id']).all(), 'a packed row is not in the download'
    # Temperatures the old download missed, from the same release.
    empty = old['phot'][:, 2] == 0
    old['phot'] = old['phot'].copy(); old['phot'][empty, 2] = temperature(c, at[empty])
    print('temperatures filled in packed rows', int((old['phot'][:, 2] != 0).sum() - (~empty).sum()))
    fresh = np.flatnonzero((1000 / c['parallax'] < edge) & ~np.isin(c['id'], old['id']) & ~np.isin(c['id'], later))
    new = encode(c, fresh)
    star = {k: np.concatenate([old[k], new[k]]) for k in old}
    pool_old_page = np.concatenate([old_page, np.full(len(fresh), -1)])
    dist = np.sqrt((star['xyz'].astype(float) ** 2).sum(1))
    print(f'pool {len(dist)} rows within {edge:.2f} pc ({len(fresh)} not in the old sample)')
    names = json.loads(re.search(r'^names=(\{.*\});', base('app.js').decode(), re.M).group(1))
    hosts = json.loads(base('hosts7.json'))
    for h in hosts:
        if 'gi' in h and h['gi'] < N: assert str(star['id'][h['gi']]) == h['id']
    pin = np.array(sorted({int(k) for k in names} | {h['gi'] for h in hosts if 'gi' in h})); pin = pin[pin < N]
    pinned_page = np.full(len(dist), -1); pinned_page[pin] = old_page[pin]
    pages, radii = choose(star, dist, pool_old_page, pinned_page)
    out, start, rows = {}, 0, []
    for i, (name, n) in enumerate(PAGES):
        mine = np.flatnonzero(pages == i); assert len(mine) == n
        p = pin[old_page[pin] == i]; r = arrange(star, mine, (p, p), boxes[i], start)
        out[name] = write(star, r, boxes[i], start); rows.append(r); start += n
    rows = np.concatenate(rows)
    assert len(np.unique(star['id'][rows])) == ENDS[-1]
    report(star, dist, rows, out, radii, pin, pages, N)
    return out, app(text, star, dist, rows, boxes[0], out, radii, edge)

def app(text, star, dist, rows, box, out, radii, edge):
    """dist/app.js with the starter and the tier numbers that follow from the rows."""
    r = np.concatenate([rows[int(a):int(a) + 4096 // len(box)] for a in box[:, 0]]); n = len(r)
    fac = star['fac'][r].astype(int); v = star['vel'][r].astype(int) * 4; s = np.zeros((n, 14), '<i2')
    s[:, :6] = star['xyz'][r].astype('<f4').view('<i2').reshape(n, 6)
    s[:, 6:9] = np.clip(js_round(v / fac[:, None]), -32767, 32767); s[:, 9] = js_round(star['rv'][r] / fac)
    s[:, 10:12] = star['phot'][r, :2] * 10; s[:, 12] = star['phot'][r, 2]; s[:, 13] = fac
    p = star['xyz'][r].astype(float); mid = ((p.min(0) + p.max(0)) / 2).astype('f4')
    bounds = [0, n, *mid, np.sqrt(((p - mid) ** 2).sum(1)).max() + .01, np.sqrt(((v * .01) ** 2).sum(1)).max() + .1, 0]
    raw = np.array([0x41594147, n, 1, 0], '<u4').tobytes() + np.array(bounds, '<f4').tobytes() + s.tobytes() + star['id'][r].astype('<u8').tobytes()
    text, k = re.subn(r"(const raw=atob\(')[^']+", lambda m: m[1] + base64.b64encode(raw).decode(), text); assert k == 1
    for name, data in out.items():     # browsers keep local6/ for a day, so old and new pages must differ in URL
        v = hashlib.sha256(gzip.decompress(data)).hexdigest()[:8]    # not the gzip bytes: zlib builds differ
        text, k = re.subn(rf'local6/{name}\.bin(\?v=\w+)?', f'local6/{name}.bin?v={v}', text); assert k == 1
    temps = [int((star['phot'][rows[:end], 2] != 0).sum()) for end in ENDS]
    for i, end in enumerate(ENDS):
        radius = round(radii[i] * LY) if i < 3 else round(edge * LY)
        reach = int(np.ceil(dist[rows[:end]].max() * LY))
        extra = f',"reach":{reach}' if reach > radius + 1 else ''
        text, k = re.subn(r'("n":%d,"temp":)\d+(,"radius":)\d+(,"reach":\d+)?' % end,
                          rf'\g<1>{temps[i]}\g<2>{radius}{extra}', text); assert k == 1
    # Larger tiers include the 1M: move their temperature counts by what changed in it.
    first = {t['n']: t['temp'] for t in json.loads(re.search(r'^const tiers=(\[.*\]);$', base('app.js').decode(), re.M).group(1))}
    for n_, temp in first.items():
        if n_ <= ENDS[-1]: continue
        text, k = re.subn(r'("n":%d,"temp":)\d+' % n_, rf'\g<1>{temp - first[ENDS[-1]] + temps[-1]}', text); assert k == 1
    return sizes(text, out)

def sizes(text, out):
    """Each tier's `mb`: the download for it and every smaller one, from the real file sizes."""
    line = re.search(r'^const tiers=(\[.*\]);$', text, re.M)
    tiers = json.loads(line.group(1)); total = 0
    for t in tiers:
        for part in t['parts']:
            path = part['path'].split('?')[0]; name = Path(path).stem
            total += len(out[name]) if name in out else (ROOT / 'dist' / path).stat().st_size
        t['mb'] = round(total / 1e6)
    return text[:line.start(1)] + json.dumps(tiers, separators=(',', ':')) + text[line.end(1):]

def report(star, dist, rows, out, radii, pin, pages, N):
    cell = (star['id'] >> np.uint64(55)).astype(int)
    print('ids sha256', hashlib.sha256(np.sort(star['id'][rows]).astype('<u8').tobytes()).hexdigest())
    print('dropped from the 1M', int((pages[:N] < 0).sum()), 'added', int((pages[N:] >= 0).sum()))
    for k, end in enumerate(ENDS):
        c = np.bincount(cell[rows[:end]], minlength=192); m = end / 192; d = dist[rows[:end]]
        print(f'{end:8d} cells min {c.min() / m:.2f} max {c.max() / m:.2f} of mean; '
              f'sphere {(radii[k] if k < 3 else d.max()) * LY:.1f} ly, farthest {d.max() * LY:.1f} ly, '
              f'outside the sphere {(d > (radii[k] if k < 3 else d.max())).sum()}; temp {(star["phot"][rows[:end], 2] != 0).sum()}')
    print('bytes', {k: len(v) for k, v in out.items()})

if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if a != '--check']
    if len(args) != 1: sys.exit(__doc__)
    made, code = build(args[0]); src = ROOT / 'dist/app.js'
    for name, data in made.items():
        f = ROOT / 'dist/local6' / (name + '.bin')
        if '--check' in sys.argv:
            if gzip.decompress(f.read_bytes()) != gzip.decompress(data): sys.exit(f'{f} differs from the rebuild')
        else: f.write_bytes(data)
    if '--check' in sys.argv:
        if src.read_text() != code: sys.exit('dist/app.js: starter or tier numbers differ from the rebuild')
    else: src.write_text(code)
    print('PACK_OK')
