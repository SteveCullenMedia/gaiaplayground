"""Pack NASA Exoplanet Archive discovery records for the Explorer discovery timeline (task 065).

Source: PSCompPars table, https://exoplanetarchive.ipac.caltech.edu/ (DOI 10.26133/NEA13), via TAP:
  select pl_name,hostname,glon,glat,disc_year,discoverymethod,disc_facility,pl_controv_flag from pscomppars
Public data; the archive asks users to acknowledge it (operated by Caltech under contract with NASA).

  python3 scripts/pack-discoveries.py                 query the archive now
  python3 scripts/pack-discoveries.py rows.csv DATE   repack a saved export, DATE = the day it was fetched

Writes dist/explorer/discoveries.json. Unknown values stay null. The archive's disc_year has year resolution only.
"""
import csv, datetime, io, json, sys, urllib.parse, urllib.request
from pathlib import Path

root = Path(__file__).resolve().parent.parent
QUERY = ('select pl_name,hostname,glon,glat,disc_year,discoverymethod,disc_facility,pl_controv_flag '
         'from pscomppars order by hostname,pl_name')
if len(sys.argv) > 1:
    text, accessed = Path(sys.argv[1]).read_text(encoding='utf-8'), sys.argv[2]
else:
    url = 'https://exoplanetarchive.ipac.caltech.edu/TAP/sync?' + urllib.parse.urlencode({'query': QUERY, 'format': 'csv'})
    text = urllib.request.urlopen(url, timeout=120).read().decode('utf-8')
    accessed = datetime.datetime.now(datetime.timezone.utc).date().isoformat()

rows = list(csv.DictReader(io.StringIO(text)))
assert len(rows) > 6000, 'short export: %d rows' % len(rows)
app_hosts = {h['name'] for h in json.loads((root / 'dist/hosts7.json').read_text(encoding='utf-8'))}
methods, facilities, hosts, host_index, planets = [], [], [], {}, []

def index(table, value):
    if not value:
        return None
    if value not in table:
        table.append(value)
    return table.index(value)

def number(value, digits):
    return round(float(value), digits) if value else None

for r in rows:
    name = r['hostname']
    if name not in host_index:
        host_index[name] = len(hosts)
        # Galactic longitude, latitude (deg); 1 = the host is in the Explorer system catalog (hosts7.json).
        hosts.append([name, number(r['glon'], 3), number(r['glat'], 3), int(name in app_hosts)])
    planet = r['pl_name']
    # A planet name that extends its host's name stores only the rest (' b'); the app joins them again.
    short = planet[len(name):] if planet.startswith(name + ' ') else planet
    row = [short, host_index[name], int(r['disc_year']) if r['disc_year'] else None,
           index(methods, r['discoverymethod']), index(facilities, r['disc_facility'])]
    if r['pl_controv_flag'] == '1':
        row.append(1)
    planets.append(row)

out = {'source': 'NASA Exoplanet Archive, PSCompPars', 'doi': '10.26133/NEA13', 'accessed': accessed,
       'methods': methods, 'facilities': facilities, 'hosts': hosts, 'planets': planets}
path = root / 'dist/explorer/discoveries.json'
path.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print(len(planets), 'planets,', len(hosts), 'hosts,', path.stat().st_size, 'bytes, accessed', accessed)
