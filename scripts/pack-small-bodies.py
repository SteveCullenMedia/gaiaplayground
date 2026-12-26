#!/usr/bin/env python3
# Asteroids, comets and minor moons for Sol (task 066). Writes dist/explorer/sol/small-bodies.json.
#   python3 -I scripts/pack-small-bodies.py            # fetches from JPL (needs the network); NumPy and SciPy not needed
# Sources (both public, NASA/JPL, read on the date stored in the file):
#   orbits and physical values: JPL Small-Body Database Query API, https://ssd-api.jpl.nasa.gov/doc/sbdb_query.html
#   moons and the accuracy check: JPL Horizons API, https://ssd-api.jpl.nasa.gov/doc/horizons.html
# Elements are heliocentric osculating elements, ecliptic J2000, at the epoch given with each object. The app moves them
# on two-body (Sun only) paths, so a position is good at the epoch and drifts away from it; `check` holds how far, for a
# sample compared with Horizons. Moons: mean ellipses with steady precession, least squares to Horizons vectors.
import json, math, pathlib, re, sys, time, urllib.parse, urllib.request

OUT = pathlib.Path(__file__).resolve().parent.parent / 'dist/explorer/sol/small-bodies.json'
SBDB = 'https://ssd-api.jpl.nasa.gov/sbdb_query.api'
HORIZONS = 'https://ssd.jpl.nasa.gov/api/horizons.api'
AU = 149597870.7
K = 0.01720209895                      # Gaussian gravitational constant: sqrt(GM sun), AU^1.5 / day
D = math.pi / 180


def get(url, tries=6):
    for n in range(tries):
        try:
            with urllib.request.urlopen(url, timeout=120) as r:
                return r.read().decode()
        except Exception as e:                                   # JPL drops some connections: wait and ask again
            if n == tries - 1:
                raise
            print('retry', n + 1, e, file=sys.stderr)
            time.sleep(3 * (n + 1))


def num(s, digits=None):
    if s is None or s == '':
        return None
    x = float(s)
    return round(x, digits) if digits is not None else x


def sig(s, n=8):
    return None if s is None or s == '' else float('%.*g' % (n, float(s)))


# ---- Asteroids ------------------------------------------------------------------------------------------------
GROUPS = [('mb', 'IMB,MBA,OMB', 3000), ('tj', 'TJN', 600), ('ne', 'IEO,ATE,APO,AMO', 250), ('mc', 'MCA', 100),
          ('ce', 'CEN', 60), ('tn', 'TNO', 250)]
# Visited by spacecraft (or about to be): in whatever their brightness.
MUST = ['1', '4', '16', '21', '243', '253', '433', '951', '2867', '5535', '25143', '65803', '99942', '101955', '162173', '52246', '3548', '11351', '15094', '21900']
FIELDS = 'pdes,name,H,epoch,a,e,i,om,w,ma,diameter,albedo,rot_per,extent,class'


def query(params):
    return json.loads(get(SBDB + '?' + urllib.parse.urlencode(params)))


def asteroid(r, group):
    pdes, name, H, epoch, a, e, i, om, w, ma, diam, alb, rot, extent, cls = r
    return [pdes, name or '', group, num(H, 2), num(epoch, 1), sig(a), sig(e, 6), num(i, 4), num(om, 4), num(w, 4), num(ma, 4),
            sig(diam, 5), sig(alb, 3), sig(rot, 6), extent]


def asteroids():
    rows, seen = [], set()
    for group, classes, count in GROUPS:
        got = query({'fields': FIELDS, 'sb-kind': 'a', 'sb-class': classes, 'sort': 'H', 'limit': str(count),
                     'sb-cdata': json.dumps({'AND': ['H|DF']})})['data']
        for r in got:
            if r[0] != '134340' and r[0] not in seen:            # Pluto is a planet-like target of its own in the app
                seen.add(r[0]); rows.append(asteroid(r, group))
        print(group, len(got))
    for pdes in MUST:
        if pdes in seen:
            continue
        got = query({'fields': FIELDS, 'sb-kind': 'a', 'sb-cdata': json.dumps({'AND': ['pdes|EQ|' + pdes]})}).get('data')
        if got:
            cls = got[0][-1]
            group = next((g for g, c, _ in GROUPS if cls in c.split(',')), 'mb')
            seen.add(pdes); rows.append(asteroid(got[0], group))
        else:
            print('not found', pdes)
    rows.sort(key=lambda r: (r[3] if r[3] is not None else 99, r[0]))
    return rows


# ---- Comets ---------------------------------------------------------------------------------------------------
NOTABLE = ['1995 O1', '1996 B2', '2006 P1', '2020 F3', '2021 A1', '2022 E3', '2023 A3', '2024 G3', '2025 A6', '2025 R2', '2025 N1', '2025 K1', '2017 K2']


def comets():
    f = 'full_name,pdes,name,prefix,epoch,e,q,i,om,w,tp,class'
    got = query({'fields': f, 'sb-kind': 'c'})['data']
    rows = []
    for full, pdes, name, prefix, epoch, e, q, i, om, w, tp, cls in got:
        if None in (e, q, tp, epoch, i, om, w):
            continue
        full = ' '.join(full.split())
        numbered = re.fullmatch(r'\d+P', pdes or '') is not None
        notable = (pdes in NOTABLE) and prefix in ('C', 'I')
        # A named new comet that passed, or will pass, close to the Sun within about two years of the download.
        current = prefix == 'C' and float(q) < 2 and 2460700 < float(tp) < 2462000 and '(' in full and '-' not in pdes
        if numbered or notable or current:
            label = full.split('(')[0].strip() if numbered else full
            rows.append([pdes, label, cls, num(epoch, 1), sig(e, 8), sig(q, 8), num(i, 4), num(om, 4), num(w, 4), num(tp, 4)])
    rows.sort(key=lambda r: (not r[0].endswith('P'), int(r[0][:-1]) if re.fullmatch(r'\d+P', r[0]) else 0, r[0]))
    missing = [n for n in NOTABLE if not any(r[0] == n for r in rows)]
    print('comets', len(rows), 'notable missing', missing)
    return rows


# ---- Two-body position (the same formulae as small-bodies.js) --------------------------------------------------
def kepler(e, M):
    if e < 1:
        M = math.remainder(M, 2 * math.pi)
        E = M + e * math.sin(M) if e < .8 else math.copysign(math.pi, M)
        for _ in range(60):
            d = (E - e * math.sin(E) - M) / (1 - e * math.cos(E)); E -= d
            if abs(d) < 1e-12:
                break
        return E
    H = math.asinh(M / e)
    for _ in range(60):
        d = (e * math.sinh(H) - H - M) / (e * math.cosh(H) - 1); H -= d
        if abs(d) < 1e-12:
            break
    return H


def conic(e, q, dt, mu=K * K):
    """In-plane position (x toward periapsis) dt days after periapsis, periapsis distance q."""
    if abs(e - 1) < 1e-8:                                        # parabola: Barker's equation
        W = 1.5 * math.sqrt(mu / (2 * q ** 3)) * dt
        y = (W + math.sqrt(W * W + 1)) ** (1 / 3)
        s = y - 1 / y
        return q * (1 - s * s), 2 * q * s
    a = q / (1 - e)
    n = math.sqrt(mu / abs(a) ** 3)
    A = kepler(e, n * dt)
    if e < 1:
        return a * (math.cos(A) - e), a * math.sqrt(1 - e * e) * math.sin(A)
    return a * (math.cosh(A) - e), -a * math.sqrt(e * e - 1) * math.sinh(A)


def rotate(x, y, i, om, w):
    i, om, w = i * D, om * D, w * D
    co, so, cw, sw, ci, si = math.cos(om), math.sin(om), math.cos(w), math.sin(w), math.cos(i), math.sin(i)
    return (x * (co * cw - so * sw * ci) + y * (-co * sw - so * cw * ci),
            x * (so * cw + co * sw * ci) + y * (-so * sw + co * cw * ci),
            x * (sw * si) + y * (cw * si))


def vectors(command, center, start, stop, step):
    q = {'format': 'text', 'COMMAND': "'%s'" % command, 'OBJ_DATA': 'NO', 'MAKE_EPHEM': 'YES', 'EPHEM_TYPE': 'VECTORS',
         'CENTER': "'%s'" % center, 'START_TIME': "'%s'" % start, 'STOP_TIME': "'%s'" % stop, 'STEP_SIZE': "'%s'" % step,
         'CSV_FORMAT': 'YES', 'VEC_TABLE': '1', 'REF_PLANE': 'ECLIPTIC', 'REF_SYSTEM': 'ICRF', 'OUT_UNITS': 'AU-D'}
    text = get(HORIZONS + '?' + urllib.parse.urlencode(q))
    if '$$SOE' not in text:
        raise RuntimeError('Horizons %s: %s' % (command, text[-400:]))
    out = []
    for line in text.split('$$SOE')[1].split('$$EOE')[0].strip().splitlines():
        p = [s.strip() for s in line.split(',')]
        out.append((float(p[0]), (float(p[2]), float(p[3]), float(p[4]))))
    return out


def angle(a, b):
    na, nb = math.hypot(*a), math.hypot(*b)
    return math.degrees(math.acos(max(-1, min(1, sum(x * y for x, y in zip(a, b)) / na / nb))))


# Dates checked against Horizons: the download, five years either side of it.
CHECK_DATES = ['2016-12-26', '2026-12-26', '2031-12-26']


def check(data):
    A = {r[0]: r for r in data['asteroids']}
    C = {r[0]: r for r in data['comets']}
    out = {}
    targets = [(p, p + ';') for p in ('1', '2', '4', '433', '101955', '624', '2060', '136199')]
    targets += [(p, 'DES=%s;CAP;NOFRAG' % p) for p in ('1P', '2P', '67P')] + [('2023 A3', 'DES=C/2023 A3;'), ('1995 O1', 'DES=C/1995 O1;')]
    for pdes, cmd in targets:
        rows = []
        for date in CHECK_DATES:
            try:
                jd, v = vectors(cmd, '500@10', date, date + ' 00:01', '1d')[0]
            except Exception as e:
                print('check', pdes, date, str(e)[-200:]); continue
            if pdes in C:
                _, _, _, epoch, e, q, i, om, w, tp = C[pdes]
                p = rotate(*conic(e, q, jd - tp), i, om, w)
            else:
                _, _, _, _, epoch, a, e, i, om, w, ma = A[pdes][:11]
                n = K / a ** 1.5
                p = rotate(*conic(e, a * (1 - e), ma * D / n + jd - epoch), i, om, w)
            rows.append([date, round(angle(p, v), 3), round(math.dist(p, v), 4)])
        out[pdes] = rows
        print('check', pdes, rows)
    return out


def main():
    data = {'version': 1, 'retrieved': time.strftime('%Y-%m-%d', time.gmtime()),
            'source': {'orbits': SBDB, 'check': HORIZONS},
            'fields': {'asteroids': ['pdes', 'name', 'group', 'H', 'epoch', 'a', 'e', 'i', 'om', 'w', 'ma', 'diameter', 'albedo', 'rot_per', 'extent'],
                       'comets': ['pdes', 'label', 'class', 'epoch', 'e', 'q', 'i', 'om', 'w', 'tp']},
            'asteroids': asteroids(), 'comets': comets()}
    data['check'] = check(data)
    if OUT.exists():                                             # moons are fitted by pack-minor-moons.py
        data['moons'] = json.loads(OUT.read_text()).get('moons', [])
    write(data)


def write(data):
    parts = []
    for key, value in data.items():
        if key in ('asteroids', 'comets', 'moons'):
            body = ',\n'.join(json.dumps(r, separators=(',', ':'), ensure_ascii=False) for r in value)
            parts.append('"%s":[\n%s\n]' % (key, body))
        else:
            parts.append('%s:%s' % (json.dumps(key), json.dumps(value, separators=(',', ':'), ensure_ascii=False)))
    OUT.write_text('{' + ',\n'.join(parts) + '}\n')
    print('wrote', OUT, OUT.stat().st_size, 'bytes')


if __name__ == '__main__':
    main()
