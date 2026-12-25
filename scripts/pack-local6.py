#!/usr/bin/env python3
"""Even out the nearest-star samples in dist/local6 (150K, 300K, 500K) without adding or losing a star.

  python3 scripts/pack-local6.py            rebuild p0000 p0150 p0300 p0500 p0750, and in dist/app.js the 4,096-star
                                            starter and the `temp`, `reach` and page versions of the tiers
  python3 scripts/pack-local6.py --check    rebuild in memory, fail if dist/local6 or dist/app.js differs

The shipped tiers are shells of distance from the Sun. The original download came back short in about 20 of the 192
order-2 HEALPix cells inside 164 pc (the 100-218 pc shell of the 1M tier is far more complete), so those directions
looked empty. Input is the catalog as first published in this repository (BASE, read from git), so a rerun gives
the same rows; it needs numpy and a clone that holds BASE. Every row is an existing Gaia row with its source ID:
  1. A cell below FLOOR x the mean takes the nearest catalog stars of that same direction from the rest of the 1M.
  2. The same number of rows moves out to the next shell from fuller cells: farthest first, never a star brighter
     than G = BRIGHT, never a planet host or a named star. The 1M set, and everything above it, is unchanged.
  3. Hosts (hosts7.json `gi`) and named stars (`names` in app.js) keep their exact row number.
  4. The built-in starter (shown until the 150K page arrives) held one patch of sky. It is now the first 128 rows of
     each of the 32 groups of p0000, the same rows a reduced preview draws.
  5. File format, row counts, group count and the bright-first order inside each spatial group stay as they were.
"""
import base64, gzip, hashlib, json, re, subprocess, sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
BASE = '2d33e47039cf9e6a68ec82b9fabe455e4d524ecd'
PAGES = [('p0000', 150000), ('p0150', 150000), ('p0300', 200000), ('p0500', 250000), ('p0750', 250000)]
ENDS = [150000, 300000, 500000]
FLOOR = [.95, .9, .75]         # of the mean count per cell, for each cumulative sample
BRIGHT = 900                   # G in 0.01 mag
CELLS = 192
DEEP = float(100)              # pc, edge of the original 150K sample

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
    rank = (np.arange(n) - box[g, 0]) / size[g]       # bright-first position inside the group
    return box, dict(xyz=xyz, vel=s[:, 3:6], rv=radial(xyz, s[:, 3:6]) + s[:, 6], phot=s[:, 7:10],
                     fac=c[20], id=c[21:].T.copy().view('<u8')[:, 0], rank=rank)

def write(star, rows, box, start):
    n = len(rows); s = np.zeros((n, 10), '<i2'); out = np.zeros_like(box); a = 0
    for g, size in enumerate(box[:, 1].astype(int)):
        r = rows[a:a + size]; p = star['xyz'][r]
        mid = ((p.min(0).astype(float) + p.max(0)) / 2).astype('f4')
        q = np.float32(np.abs(p.astype(float) - mid).max() / 32760)
        k = js_round((p.astype(float) - mid) / q)
        pos = (mid + (k * float(q)).astype('f4')).astype('f4')
        s[a:a + size, :3] = k
        s[a:a + size, 6] = star['rv'][r] - radial(pos, star['vel'][r])
        speed = np.sqrt(((star['vel'][r] * .04) ** 2).sum(1)).max()
        away = np.sqrt(((pos.astype(float) - mid) ** 2).sum(1)).max()
        out[g] = [a, size, *mid, away * 1.0001 + .01, speed * 1.0001 + .1, q]
        a += size
    s[:, 3:6] = star['vel'][rows]; s[:, 7:10] = star['phot'][rows]
    cols = np.vstack([s.view('u1').reshape(n, 20).T, star['fac'][rows][None],
                      star['id'][rows].astype('<u8').view('u1').reshape(n, 8).T])
    head = np.array([0x36414947, n, len(box), start], '<u4').tobytes()
    return gzip.compress(head + out.astype('<f4').tobytes() + bitplanes(cols), 9, mtime=0)

def choose(star, cell, dist, pinned_page, old_page):
    """Page number for every star of the 1M set."""
    N = len(cell); inside = np.zeros(N, bool); pages = np.full(N, 3)
    for k, end in enumerate(ENDS):
        want = inside | (old_page <= k)
        fixed = inside | (pinned_page <= k)                       # nested samples, row numbers kept
        want[pinned_page <= k] = True
        free = pinned_page == 9
        bright = star['phot'][:, 0] < BRIGHT
        fixed |= bright & (old_page <= k)
        if k == 0:
            near = bright & free & (dist < DEEP); want |= near; fixed |= near
        floor = int(np.ceil(FLOOR[k] * end / CELLS))
        count = np.bincount(cell[want], minlength=CELLS)
        for c in np.flatnonzero(count < floor):
            pool = np.flatnonzero((cell == c) & ~want & free)
            pool = pool[np.lexsort((star['id'][pool], dist[pool]))][:floor - count[c]]
            assert len(pool) == floor - count[c], ('catalog too thin in cell', c, k)
            want[pool] = True
        extra = int(want.sum()) - end
        count = np.bincount(cell[want], minlength=CELLS)
        loose = np.bincount(cell[want & ~fixed], minlength=CELLS)
        room = np.minimum(np.maximum(count - floor, 0), loose)
        share = room * extra / room.sum(); cut = np.floor(share).astype(int)
        cut[np.argsort(cut - share, kind='stable')[:extra - cut.sum()]] += 1
        for c in np.flatnonzero(cut):
            out = np.flatnonzero((cell == c) & want & ~fixed)
            want[out[np.lexsort((star['id'][out], -dist[out]))][:cut[c]]] = False
        assert want.sum() == end and want[inside].all()
        pages[want & ~inside] = k; inside = want
    # The two halves of 500K-1M are a plain shuffle of one shell: keep each row's page, then level the counts.
    rest = np.flatnonzero(~inside); new = pages.copy()
    new[rest] = np.where(old_page[rest] == 4, 4, 3)
    moved = rest[old_page[rest] < 3]; moved = moved[np.argsort(star['id'][moved] * np.uint64(0x9E3779B97F4A7C15), kind='stable')]
    need = 250000 - int((new[np.setdiff1d(rest, moved)] == 3).sum())
    assert 0 <= need <= len(moved); new[moved[:need]] = 3; new[moved[need:]] = 4
    return new

def arrange(star, members, pins, box, start):
    """Rows of one page. Free stars go down the original median-split tree; pinned rows keep their number."""
    n = int(box[:, 1].sum()); rows = np.full(n, -1); rows[pins[1] - start] = pins[0]
    first = box[:, 0].astype(int); size = box[:, 1].astype(int)
    room = np.array([(rows[a:a + m] < 0).sum() for a, m in zip(first, size)])
    def split(a, b, free):
        if b - a == 1:
            slots = first[a] + np.flatnonzero(rows[first[a]:first[a] + size[a]] < 0)
            rows[slots] = free[np.lexsort((star['id'][free], star['rank'][free]))]; return
        m = (a + b) // 2; delta = box[m:b, 2:5].mean(0) - box[a:m, 2:5].mean(0); axis = int(np.abs(delta).argmax())
        order = free[np.lexsort((star['id'][free], np.sign(delta[axis]) * star['xyz'][free, axis]))]
        k = room[a:m].sum(); split(a, m, order[:k]); split(m, b, order[k:])
    split(0, len(box), np.setdiff1d(members, pins[0]))
    assert (rows >= 0).all(); return rows

def build():
    boxes, parts, start = [], [], 0
    for name, n in PAGES:
        b, p = read(base(f'local6/{name}.bin'), n, start); boxes.append(b); parts.append(p); start += n
    star = {k: np.concatenate([p[k] for p in parts]) for k in parts[0]}
    N = start; old_page = np.repeat(np.arange(5), [n for _, n in PAGES])
    cell = (star['id'] >> np.uint64(55)).astype(int); dist = np.sqrt((star['xyz'].astype(float) ** 2).sum(1))
    names = json.loads(re.search(r'^names=(\{.*\});', base('app.js').decode(), re.M).group(1))
    hosts = json.loads(base('hosts7.json'))
    for h in hosts:
        if 'gi' in h and h['gi'] < N: assert str(star['id'][h['gi']]) == h['id']
    pin = np.array(sorted({int(k) for k in names} | {h['gi'] for h in hosts if 'gi' in h})); pin = pin[pin < N]
    pinned_page = np.full(N, 9); pinned_page[pin] = old_page[pin]
    pages = choose(star, cell, dist, pinned_page, old_page)
    out, start, rows = {}, 0, []
    for i, (name, n) in enumerate(PAGES):
        mine = np.flatnonzero(pages == i); assert len(mine) == n
        p = pin[old_page[pin] == i]; r = arrange(star, mine, (p, p), boxes[i], start)
        out[name] = write(star, r, boxes[i], start); rows.append(r); start += n
    rows = np.concatenate(rows); report(star, cell, dist, rows, out)
    return out, app(star, dist, rows, boxes[0], out)

def app(star, dist, rows, box, out):
    """dist/app.js with the starter and the tier numbers that follow from the rows."""
    r = np.concatenate([rows[int(a):int(a) + 4096 // len(box)] for a in box[:, 0]]); n = len(r)
    fac = star['fac'][r].astype(int); v = star['vel'][r].astype(int) * 4; s = np.zeros((n, 14), '<i2')
    s[:, :6] = star['xyz'][r].astype('<f4').view('<i2').reshape(n, 6)
    s[:, 6:9] = np.clip(js_round(v / fac[:, None]), -32767, 32767); s[:, 9] = js_round(star['rv'][r] / fac)
    s[:, 10:12] = star['phot'][r, :2] * 10; s[:, 12] = star['phot'][r, 2]; s[:, 13] = fac
    p = star['xyz'][r].astype(float); mid = ((p.min(0) + p.max(0)) / 2).astype('f4')
    bounds = [0, n, *mid, np.sqrt(((p - mid) ** 2).sum(1)).max() + .01, np.sqrt(((v * .01) ** 2).sum(1)).max() + .1, 0]
    raw = np.array([0x41594147, n, 1, 0], '<u4').tobytes() + np.array(bounds, '<f4').tobytes() + s.tobytes() + star['id'][r].astype('<u8').tobytes()
    text = (ROOT / 'dist/app.js').read_text()
    text, k = re.subn(r"(const raw=atob\(')[^']+", lambda m: m[1] + base64.b64encode(raw).decode(), text); assert k == 1
    for name, data in out.items():     # browsers keep local6/ for a day, so old and new pages must differ in URL
        v = hashlib.sha256(gzip.decompress(data)).hexdigest()[:8]    # not the gzip bytes: zlib builds differ
        text, k = re.subn(rf'local6/{name}\.bin(\?v=\w+)?', f'local6/{name}.bin?v={v}', text); assert k == 1
    for end in ENDS:
        temp = int((star['phot'][rows[:end], 2] != 0).sum()); reach = int(np.ceil(dist[rows[:end]].max() * 3.26156))
        text, k = re.subn(r'("n":%d,"temp":)\d+(,"radius":\d+)(,"reach":\d+)?' % end, rf'\g<1>{temp}\g<2>,"reach":{reach}', text); assert k == 1
    return text

def report(star, cell, dist, rows, out):
    print('ids sha256', hashlib.sha256(np.sort(star['id']).astype('<u8').tobytes()).hexdigest())
    for end in [*ENDS, 1000000]:
        for label, r in (('before', np.arange(end)), ('after ', rows[:end])):
            c = np.bincount(cell[r], minlength=CELLS); m = end / CELLS
            print(f'{end:8d} {label} min {c.min() / m:.2f} max {c.max() / m:.2f} of mean, cells <25% {(c < .25 * m).sum()}, '
                  f'<60% {(c < .6 * m).sum()}, temp {(star["phot"][r, 2] != 0).sum()}, farthest {dist[r].max() * 3.26156:.0f} ly, '
                  f'99th pct {np.percentile(dist[r], 99) * 3.26156:.0f} ly, new rows {(~np.isin(r, np.arange(end))).sum()}')
    print('bytes', {k: len(v) for k, v in out.items()})

if __name__ == '__main__':
    made, code = build(); src = ROOT / 'dist/app.js'
    for name, data in made.items():
        f = ROOT / 'dist/local6' / (name + '.bin')
        if '--check' in sys.argv:
            if gzip.decompress(f.read_bytes()) != gzip.decompress(data): sys.exit(f'{f} differs from the rebuild')
        else: f.write_bytes(data)
    if '--check' in sys.argv:
        if src.read_text() != code: sys.exit('dist/app.js: starter or tier numbers differ from the rebuild')
    else: src.write_text(code)
    print('PACK_OK')
