#!/usr/bin/env python3
# Minor moons for Sol (task 066): one mean ellipse per moon with steadily turning periapsis and node, least squares to
# JPL Horizons vectors over 2016-2036. Adds "moons" to dist/explorer/sol/small-bodies.json (run pack-small-bodies.py
# first). Needs the network and NumPy.
#   python3 -I scripts/pack-minor-moons.py
# Radii and visual albedos: NASA NSSDCA satellite fact sheets (https://nssdc.gsfc.nasa.gov/planetary/factsheet/),
# read 2026-12-26. The fitted numbers are an approximation, not an ephemeris: `err` is the largest angle from Horizons
# seen from the parent over the fitted span, degrees, rounded up.
import importlib.util, json, math, pathlib, sys
import numpy as np

here = pathlib.Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('small', here / 'pack-small-bodies.py')
small = importlib.util.module_from_spec(spec); spec.loader.exec_module(small)
AU, D = small.AU, math.pi / 180
T0 = 2461041.5                                                   # 2026-01-01: elements are given at this date
JUP, SAT, URA, NEP, PLU = 'joviansatfact', 'saturniansatfact', 'uraniansatfact', 'neptuniansatfact', 'plutofact'
# id, name, parent, Horizons target, centre, period guess (days), radii as printed (km), albedo, fact sheet
MOONS = [
    ('phobos', 'Phobos', 'mars', 401, '500@499', .31891, '13 × 11.4 × 9.1', '0.07', 'marsfact'),
    ('deimos', 'Deimos', 'mars', 402, '500@499', 1.26244, '7.8 × 6 × 5.1', '0.08', 'marsfact'),
    ('metis', 'Metis', 'jupiter', 516, '500@599', .294779, '30 × 20 × 17', '0.06', JUP),
    ('adrastea', 'Adrastea', 'jupiter', 515, '500@599', .29826, '10 × 8 × 7', '0.10', JUP),
    ('amalthea', 'Amalthea', 'jupiter', 505, '500@599', .498179, '125 × 73 × 64', '0.09', JUP),
    ('thebe', 'Thebe', 'jupiter', 514, '500@599', .6745, '58 × 49 × 42', '0.05', JUP),
    ('himalia', 'Himalia', 'jupiter', 506, '500@599', 250.5662, '85', '0.03', JUP),
    ('hyperion', 'Hyperion', 'saturn', 607, '500@699', 21.276609, '180 × 133 × 103', '0.3', SAT),
    ('phoebe', 'Phoebe', 'saturn', 609, '500@699', -548.0, '109 × 109 × 102', '0.08', SAT),
    ('miranda', 'Miranda', 'uranus', 705, '500@799', 1.413479, '240 × 234.2 × 232.9', '0.32', URA),
    ('ariel', 'Ariel', 'uranus', 701, '500@799', 2.520379, '581.1 × 577.9 × 577.7', '0.39', URA),
    ('umbriel', 'Umbriel', 'uranus', 702, '500@799', 4.144176, '584.7', '0.21', URA),
    ('titania', 'Titania', 'uranus', 703, '500@799', 8.705867, '788.9', '0.27', URA),
    ('oberon', 'Oberon', 'uranus', 704, '500@799', 13.463234, '761.4', '0.23', URA),
    ('proteus', 'Proteus', 'neptune', 808, '500@899', 1.122315, '220 × 208 × 202', '0.10', NEP),
    ('nereid', 'Nereid', 'neptune', 802, '500@899', 360.13619, '170', '0.16', NEP),
    ('nix', 'Nix', 'pluto', 902, '500@9', 24.85, '24.2 × 16.9 × 15.7', '0.56', PLU),   # fact sheet: diameters
    ('hydra', 'Hydra', 'pluto', 903, '500@9', 38.2, '31 × 18.3 × 14.7', '0.83', PLU),
]
START, END = 2457388.5, 2464693.5                                 # 2016-01-01 to 2036-01-01


def date(jd):
    return 'JD%.5f' % jd


def fetch(target, centre, start, span, step):
    minutes = max(1, int(step * 1440))
    stop = start + span
    return small.vectors(str(target), centre, date(start), date(stop), '%d m' % minutes)


def basis(ra, dec):
    N = np.array([math.cos(dec) * math.cos(ra), math.cos(dec) * math.sin(ra), math.sin(dec)])
    Q = np.array([-math.sin(ra), math.cos(ra), 0.])
    return Q, np.cross(N, Q), N


# Parameters: a (AU), h=e sin w, k=e cos w, p=i sin O, q=i cos O (rad), L0 (rad), n (rad/day), wdot, Odot (rad/day),
# pole lon, lat (rad, ecliptic J2000).
def model(x, t):
    a, h, k, p, q, L0, n, wd, Od, ra, dec = x
    e = min(.95, math.hypot(h, k)); w = math.atan2(h, k) + wd * t
    i = math.hypot(p, q); O = math.atan2(p, q) + Od * t
    M = L0 + n * t - w
    E = M.copy()
    for _ in range(30):
        E -= (E - e * np.sin(E) - M) / (1 - e * np.cos(E))
    r = a * (1 - e * np.cos(E))
    v = np.arctan2(math.sqrt(1 - e * e) * np.sin(E), np.cos(E) - e)
    u = v + w - O
    X = r * (np.cos(O) * np.cos(u) - np.sin(O) * np.sin(u) * math.cos(i))
    Y = r * (np.sin(O) * np.cos(u) + np.cos(O) * np.sin(u) * math.cos(i))
    Z = r * np.sin(u) * math.sin(i)
    Q, R, N = basis(ra, dec)
    return np.outer(X, Q) + np.outer(Y, R) + np.outer(Z, N)


def fit(x, t, obs, free, rounds=60):
    scale = np.linalg.norm(obs, axis=1).mean()
    steps = np.array([x[0] * 1e-6, 1e-6, 1e-6, 1e-6, 1e-6, 1e-6, 1e-9, 1e-8, 1e-8, 1e-6, 1e-6])
    res = lambda p: (model(p, t) - obs).ravel() / scale
    lam, r = 1e-3, res(x)
    for _ in range(rounds):
        J = np.empty((r.size, len(free)))
        for c, j in enumerate(free):
            y = x.copy(); y[j] += steps[j]
            J[:, c] = (res(y) - r) / steps[j]
        norm = np.linalg.norm(J, axis=0); norm[norm == 0] = 1
        J /= norm
        d = np.linalg.solve(J.T @ J + lam * np.eye(len(free)), -J.T @ r) / norm
        y = x.copy(); y[free] += d
        ry = res(y)
        if ry @ ry < r @ r:
            done = (r @ r - ry @ ry) < 1e-10 * (r @ r)
            x, r, lam = y, ry, max(lam / 4, 1e-9)
            if done:
                break
        else:
            lam *= 8
            if lam > 1e9:
                break
    return x


def start_guess(rows, period):
    t = np.array([r[0] - T0 for r in rows]); P = np.array([r[1] for r in rows])
    N = np.cross(P[:-1], P[1:]).sum(axis=0); N /= np.linalg.norm(N)
    if period < 0:                                               # retrograde: the plane pole stays north, n < 0
        N = -N
    ra, dec = math.atan2(N[1], N[0]), math.asin(N[2])
    Q, R, _ = basis(ra, dec)
    lon = np.unwrap(np.arctan2(P @ R, P @ Q))
    # 1 / r is linear in the cosine and sine of the longitude on an ellipse, however eccentric.
    r = np.linalg.norm(P, axis=1)
    A = np.stack([np.ones_like(r), np.cos(lon), np.sin(lon)], axis=1)
    c = np.linalg.lstsq(A, 1 / r, rcond=None)[0]
    e = min(.9, math.hypot(c[1], c[2]) / c[0]); w = math.atan2(c[2], c[1])
    v = lon - w
    E = 2 * np.arctan2(math.sqrt(1 - e) * np.sin(v / 2), math.sqrt(1 + e) * np.cos(v / 2))
    L = np.unwrap(E - e * np.sin(E)) + w
    n, L0 = np.polyfit(t, L, 1)
    return np.array([1 / c[0] / (1 - e * e), e * math.sin(w), e * math.cos(w), 1e-4, 1e-4, L0, n, 0, 0, ra, dec])


# IAU 2015 spin poles (RA, Dec, degrees; pck00011.tpc) of the planets whose regular moons keep to the equator.
POLES = {'mars': (317.269, 54.433), 'jupiter': (268.057, 64.495), 'saturn': (40.589, 83.537), 'uranus': (257.311, -15.175),
         'neptune': (299.36, 43.46), 'pluto': (132.993, -6.163)}


def equator(x, parent, obs):
    ra, dec = (v * D for v in POLES[parent])
    q = np.array([math.cos(dec) * math.cos(ra), math.cos(dec) * math.sin(ra), math.sin(dec)])
    ob = 23.4392911 * D                                          # equatorial J2000 to ecliptic J2000
    N = np.array([q[0], q[1] * math.cos(ob) + q[2] * math.sin(ob), q[2] * math.cos(ob) - q[1] * math.sin(ob)])
    mean = basis(x[9], x[10])[2]
    if mean @ N < 0:
        N = -N
    if math.degrees(math.acos(min(1, mean @ N))) > 30:
        return None
    Q, R, _ = basis(math.atan2(N[1], N[0]), math.asin(N[2]))
    # The orbit's normal seen in the equator's frame: (sin i sin O, -sin i cos O, cos i).
    i = math.acos(min(1, mean @ N)); O = math.atan2(mean @ Q, -(mean @ R))
    # Longitudes are counted from the new plane's reference direction: find the constant to add to them.
    Q0 = basis(x[9], x[10])[0]
    turn = math.atan2(Q0 @ R, Q0 @ Q)
    y = x.copy()
    w = math.atan2(x[1], x[2]) + turn; e = math.hypot(x[1], x[2])
    y[1], y[2], y[3], y[4], y[5] = e * math.sin(w), e * math.cos(w), i * math.sin(O), i * math.cos(O), x[5] + turn
    y[9], y[10] = math.atan2(N[1], N[0]), math.asin(N[2])
    return y


def main():
    out, only = [], sys.argv[1:]
    data = json.loads(small.OUT.read_text())
    for id_, name, parent, target, centre, P, radii, albedo, sheet in MOONS:
        if only and id_ not in only:
            continue
        period = abs(P)
        # First a few turns around T0, then longer spans, each started from the last answer.
        spans = [s for s in (6 * period, 60 * period, 700 * period) if s < 4000]
        x = None
        for span in spans + [None]:
            if span is None:
                start, span = START, END - START
            else:
                start = T0 - span / 2
            step = span / (317 if span < END - START else 1201)
            # Never a step close to a whole or half number of turns, which would see the moon at the same places.
            while abs((step / period * 2) % 1 - .5) < .3 or step / period < .02:
                step *= 1.037
                if step / period < .02:
                    step = period * .137
            rows = fetch(target, centre, start, span, step)
            t = np.array([r[0] - T0 for r in rows]); obs = np.array([r[1] for r in rows])
            if x is None:
                x = start_guess(rows, P)
                x = fit(x, t, obs, [0, 1, 2, 5, 6])
                x = fit(x, t, obs, [0, 1, 2, 3, 4, 5, 6])
            elif span < 400:
                x = fit(x, t, obs, [0, 1, 2, 3, 4, 5, 6, 7])
            else:
                # The node's turn is easy to miss from a standing start: try a few rates and keep the best.
                tries = []
                # From the orbit's own mean plane, and from the planet's equator with the orbit tilted to it: a tilted
                # orbit turning about the equator's axis is only found from the second.
                for start_x, deg_year in [(x, 0), (x, -20), (x, 5)] + [(equator(x, parent, obs), r) for r in (-20, -5, 0)]:
                    if start_x is None:
                        continue
                    y = start_x.copy(); y[8] += deg_year * D / 365.25
                    y = fit(y, t, obs, list(range(11)))
                    tries.append((float(((model(y, t) - obs) ** 2).sum()), len(tries), y))
                x = min(tries)[2]
        pred = model(x, t)
        cos = (pred * obs).sum(axis=1) / np.linalg.norm(pred, axis=1) / np.linalg.norm(obs, axis=1)
        ang = np.degrees(np.arccos(np.clip(cos, -1, 1)))
        err = float(ang.max()); rms = float(np.sqrt((ang ** 2).mean()))
        print('%-9s err %6.2f rms %6.2f  a %.0f km  e %.4f  P %.5f d' % (name, err, rms, x[0] * AU, math.hypot(x[1], x[2]), 2 * math.pi / x[6]), flush=True)
        a, h, k, p, q, L0, n, wd, Od, ra, dec = x
        round_up = math.ceil(err * 10) / 10 if err < 10 else math.ceil(err)
        out.append({'id': id_, 'name': name, 'parent': parent, 'radii': radii, 'albedo': albedo, 'sheet': sheet, 'jpl': target,
                    'el': [float('%.9g' % v) for v in (a, h, k, p, q, L0, n, wd, Od, ra, dec)], 'err': round_up})
    if only:
        return
    data['moons'] = out
    data['moonEpoch'] = T0
    data['moonSpan'] = '2016-2035'
    small.write(data)


main()
