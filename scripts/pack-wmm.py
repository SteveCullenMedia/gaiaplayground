#!/usr/bin/env python3
"""Pack the World Magnetic Model 2025 coefficients into dist/explorer/ar-sky.js (task 069).

Point-at-the-sky turns a compass (magnetic north) into true north with this model.

Source: NOAA NCEI Geomagnetic Modeling Team and British Geological Survey, World Magnetic Model 2025,
https://doi.org/10.25921/aqfd-sd83 (public domain, not subject to copyright; US Government material).
Accessed 2026-12-26. NOAA's download sits behind a survey page, so the unchanged WMM_2025.COF was taken from
the pygeomag 1.1.0 wheel on PyPI; scripts/ar-sky-test.cjs checks the packed model against NOAA's own
published test values (WMM2025_TEST_VALUES.txt).

Usage: python3 scripts/pack-wmm.py path/to/WMM_2025.COF
"""
import hashlib, pathlib, re, sys

EXPECTED = 'dfa8597825af4e0b87ff4198a5b4fb661b3c49f4cd090cd0164e0259b075582f'
raw = pathlib.Path(sys.argv[1]).read_bytes()
digest = hashlib.sha256(raw).hexdigest()
if digest != EXPECTED:
    sys.exit('unexpected coefficient file: sha256 ' + digest)
lines = raw.decode('ascii').splitlines()
epoch = float(lines[0].split()[0])
rows = [l.split() for l in lines[1:] if not l.startswith('9999')]
order = [(n, m) for n in range(1, 13) for m in range(n + 1)]
assert [(int(r[0]), int(r[1])) for r in rows] == order, 'rows are not in (n, m) order'


def num(x):
    s = x.rstrip('0').rstrip('.') if '.' in x else x
    return '0' if s in ('', '-0') else re.sub(r'^(-?)0\.', r'\1.', s)


flat = ','.join(num(v) for r in rows for v in r[2:6])
block = ('/*wmm:start (scripts/pack-wmm.py; NOAA NCEI/BGS WMM2025, doi 10.25921/aqfd-sd83, public domain)*/\n'
         ' const WMM={epoch:%d,c:[%s]};\n /*wmm:end*/') % (epoch, flat)
target = pathlib.Path(__file__).resolve().parent.parent / 'dist/explorer/ar-sky.js'
text = target.read_text()
text, n = re.subn(r'/\*wmm:start.*?/\*wmm:end\*/', lambda _: block, text, flags=re.S)
assert n == 1, 'markers not found in ar-sky.js'
target.write_text(text)
print('packed', len(rows), 'rows,', len(block), 'bytes')
