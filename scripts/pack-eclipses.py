#!/usr/bin/env python3
"""Pack NASA GSFC's Five Millennium eclipse catalogs (1901-2100) into dist/explorer/eclipses.json (task 063).

Source: Eclipse Predictions by Fred Espenak (solar) and by Fred Espenak and Jean Meeus (lunar), NASA's GSFC.
  Solar: https://eclipse.gsfc.nasa.gov/SEcat5/SE1901-2000.html, SE2001-2100.html  (NASA/TP-2009-214174)
  Lunar: https://eclipse.gsfc.nasa.gov/LEcat5/LE1901-2000.html, LE2001-2100.html  (NASA/TP-2009-214173)
Licence, as printed on those pages: free to reproduce with that acknowledgment.

Usage: python3 scripts/pack-eclipses.py [--cache DIR] [--accessed YYYY-MM-DD]
Pages already in DIR (under their own file names) are read from there instead of downloaded.
"""
import argparse, datetime, html, json, os, re, sys, urllib.request

ROOT = os.path.join(os.path.dirname(__file__), '..')
OUT = os.path.join(ROOT, 'dist', 'explorer', 'eclipses.json')
BASE = 'https://eclipse.gsfc.nasa.gov/'
PAGES = {'solar': ['SEcat5/SE1901-2000.html', 'SEcat5/SE2001-2100.html'],
         'lunar': ['LEcat5/LE1901-2000.html', 'LEcat5/LE2001-2100.html']}
# Counts the pages themselves state for the two centuries; a parse that loses a row fails.
EXPECT = {'solar': 228 + 224, 'lunar': None}
MONTHS = {m: i + 1 for i, m in enumerate('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split())}

HEAD = r'^\d{5}\s+(\d{4}) (\w{3}) (\d\d)\s+(\d\d:\d\d:\d\d)\s+(-?\d+)\s+-?\d+\s+(\d+)\s+([A-Z]\S{0,2})\s+(\S\S)\s+'


def page(rel, cache):
    local = os.path.join(cache, os.path.basename(rel)) if cache else None
    if local and os.path.exists(local):
        raw = open(local, 'rb').read()
    else:
        req = urllib.request.Request(BASE + rel, headers={'User-Agent': 'gaia-explorer-pack'})
        raw = urllib.request.urlopen(req, timeout=60).read()
        if local:
            os.makedirs(cache, exist_ok=True)
            open(local, 'wb').write(raw)
    return html.unescape(re.sub(r'<[^>]+>', '', raw.decode('latin-1')))


def angle(text):
    m = re.fullmatch(r'(\d+)([NSEW])', text)
    v = int(m.group(1))
    return -v if m.group(2) in 'SW' else v


def date(y, mon, d):
    return '%s-%02d-%s' % (y, MONTHS[mon], d)


def solar(line):
    m = re.match(HEAD, line)
    if not m:
        return None
    y, mon, d, td, dt, saros, typ, _ = m.groups()
    rest = line[m.end():].split()
    gamma, mag, lat, lon, alt = float(rest[0]), float(rest[1]), angle(rest[2]), angle(rest[3]), int(rest[4])
    width, dur = None, None
    for t in rest[5:]:
        if re.fullmatch(r'\d+', t):
            width = int(t)
        d2 = re.fullmatch(r'(\d\d)m(\d\d)s', t)
        if d2:
            dur = int(d2.group(1)) * 60 + int(d2.group(2))
    if typ[0] == 'P':
        width = dur = None
    # [date, TD of greatest eclipse, delta T s, saros, type, gamma, magnitude, lat, lon, sun altitude, width km, duration s]
    return [date(y, mon, d), td, int(dt), int(saros), typ, gamma, mag, lat, lon, alt, width, dur]


def lunar(line):
    m = re.match(HEAD, line)
    if not m:
        return None
    y, mon, d, td, dt, saros, typ, _ = m.groups()
    rest = line[m.end():].split()
    gamma, pm, um = float(rest[0]), float(rest[1]), float(rest[2])
    pen, par, tot = [None if t == '-' else float(t) for t in rest[3:6]]
    lat, lon = angle(rest[6]), angle(rest[7])
    # [date, TD of greatest eclipse, delta T s, saros, type, gamma, penumbral mag., umbral mag.,
    #  penumbral / partial / total durations min, latitude and longitude with the Moon at the zenith]
    return [date(y, mon, d), td, int(dt), int(saros), typ, gamma, pm, um, pen, par, tot, lat, lon]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--cache')
    ap.add_argument('--accessed', default=datetime.date.today().isoformat())
    a = ap.parse_args()
    out = {'accessed': a.accessed,
           'source': {'solar': 'Eclipse Predictions by Fred Espenak (NASA\'s GSFC)',
                      'lunar': 'Eclipse Predictions by Fred Espenak and Jean Meeus (NASA\'s GSFC)'},
           'pages': {k: [BASE + p for p in v] for k, v in PAGES.items()}}
    for kind, parse in (('solar', solar), ('lunar', lunar)):
        rows = []
        for rel in PAGES[kind]:
            for line in page(rel, a.cache).split('\n'):
                line = line.strip()
                if not re.match(r'^\d{5}\s+\d{4} \w{3} \d\d\s', line):
                    continue
                r = parse(line)
                if not r:
                    sys.exit('unparsed %s row: %r' % (kind, line))
                rows.append(r)
        if EXPECT[kind] and len(rows) != EXPECT[kind]:
            sys.exit('%s: %d rows, the pages state %d' % (kind, len(rows), EXPECT[kind]))
        if [r[0] for r in rows] != sorted(r[0] for r in rows):
            sys.exit(kind + ': out of order')
        out[kind] = rows
    text = json.dumps(out, separators=(',', ':'))
    open(OUT, 'w').write(text + '\n')
    print('%s: %d solar, %d lunar, %d bytes' % (os.path.relpath(OUT, ROOT), len(out['solar']), len(out['lunar']), len(text) + 1))


main()
