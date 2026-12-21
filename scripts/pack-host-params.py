"""Pack sourced stellar and planetary parameters for the hosts / planets the app already knows.

Writes dist/explorer/host-params-hosts.json and dist/explorer/host-params-planets.json (hosts7.json and planets.json are not touched).
Python 3 stdlib only. Network: NASA Exoplanet Archive TAP and ESA Gaia DR3 TAP.

  python3 scripts/pack-host-params.py                  # query live archives
  python3 scripts/pack-host-params.py --cache DIR      # keep raw responses in DIR; a rerun reads them (byte-identical output)
  python3 scripts/pack-host-params.py --split FILE     # no network: split a combined host-params.json (task 009 snapshot) into the two files
  python3 scripts/pack-host-params.py --out-dir DIR    # write the two files in DIR instead of dist/explorer

Date drift: the archives change weekly (new planets, revised parameters) and meta.date is the fetch time (UTC), so a
live rerun is reproducible in method, not byte for byte. Use --cache to reproduce a given snapshot exactly.

FILE LAYOUT
  host-params-hosts.json   {"meta": {...}, "hosts": {<hosts7 name>: H}}       loaded on the first host selection
  host-params-planets.json {"meta": {...}, "planets": {<planets.json name>: P}} loaded on the first planet selection
  Each file carries its own meta.refs table (only the references its values use), so either can be read alone. Reference
  indices in a file point into that file's refs.

  Archive value: [value, e1, e2, ref]  (trailing slots dropped when not needed)
    e1 = published + error, e2 = published - error (negative). e2 omitted/null with e1 present means symmetric (e2 = -e1).
    A value with only one published error side keeps no error (24 such values; counted in meta.coverage).
    Values are rounded to the precision of their error (two significant figures of the smaller error side; six
    significant figures when no error is published); errors to two significant figures.
    ref = index into meta.refs ([label, ADS bibcode | URL]). Each record has "r", its default ref: a value with no ref slot
    uses the record's r; a value whose ref differs carries its own; ref -1 means the archive gave no reference.
    Upper/lower limits (archive *lim flag) are NOT stored: a limit is not a measurement. Missing stays missing: no key, no zero.
    Where the system's default parameter set had no value, an alternative archive row (table ps) may fill it; such fields
    are named in H.alt and carry that row's st_refname as their own ref.

  H (host) fields, NASA Exoplanet Archive pscomppars unless noted
    sp   st_spectype  [string, ref?]             te  st_teff K            lg  st_logg log10(cm/s^2)
    rs   st_rad Rsun                             ms  st_mass Msun         lu  st_lum log10(L/Lsun) (archive convention)
    mh   st_met dex                              mr  only when mh is not [Fe/H]: "[M/H]" (or "unknown" when the archive left it blank)
    ag   st_age Gyr                              vs  st_vsin km/s         rp  st_rotp days
    ns   sy_snum number of stars in the system (int; catalog metadata, no ref)
    gd   Gaia DR3 source id as STRING, ONLY when hosts7.json has no id for the host (taken from NASA gaia_dr3_id)
    gx   NASA gaia_dr3_id as STRING, ONLY when hosts7.json has an id and the archive disagrees (g then describes the hosts7 id)
    g    ESA Gaia DR3 values for the source (hosts7 id, else gd), ESA/Gaia/DPAC, plain numbers rounded to 4 significant figures:
           tg teff_gspphot K        lg logg_gspphot        rg radius_gspphot Rsun   (GSP-Phot is photometric: biased for hot,
           te teff_esphs K          le logg_esphs          st spectraltype_esphs     cool, reddened and binary stars)
           rf radius_flame Rsun     lf lum_flame Lsun (LINEAR; NASA lu is log10)    mf mass_flame Msun   ev evolstage_flame
           cp [classprob_dsc_combmod_star, _whitedwarf, _binarystar] 3 dp, classifier output not a measurement
           vb vbroad km/s (spectroscopic line broadening, not vsini)   ru ruwe
           ns non_single_star bitmask, ONLY when > 0 (gaia_source always has the column; g present and ns absent means 0)
           pv phot_variable_flag, ONLY "VARIABLE"      vc vari_classifier_result.best_class_name
    class     derived hint, NOT observed: "I","II","III","IV","V","VI" or a range such as "IV-V" (luminosity class token
              parsed from st_spectype), "sd" (subdwarf), "WD" (white-dwarf spectral type), "WD?" (Gaia classifier candidate),
              "pulsar" (pulsar-timing planet host), "giant-like" / "dwarf-like" (log g margin; NOT a luminosity class)
    classBasis  why: "+"-joined codes from the fixed vocabulary in meta.classBasisKey. Never temperature or colour alone.
    mult      derived multiplicity hint (string) when sy_snum > 1, Gaia ruwe > 1.4 or Gaia non_single_star > 0

  P (planet) fields, pscomppars, archive values as above
    de pl_dens g/cm^3     eq pl_eqt K        in pl_insol Earth flux   ic pl_orbincl deg      td pl_trandep %
    rr pl_ratror (Rp/Rs)  ib pl_imppar       po pl_projobliq deg      to pl_trueobliq deg     r default ref
    (pl_tsystemref not kept: the per-value refs carry the provenance.)

  meta: query text, UTC date, tables, credit lines, coverage counts, refs table, gaps.
"""
from pathlib import Path
import csv, io, json, math, re, sys, time, urllib.parse, urllib.request, urllib.error, datetime, hashlib, html

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / 'dist'
OUT_DIR = DIST / 'explorer'
HOSTS_FILE, PLANETS_FILE = 'host-params-hosts.json', 'host-params-planets.json'
NASA = 'https://exoplanetarchive.ipac.caltech.edu/TAP/sync'
GAIA = 'https://gea.esac.esa.int/tap-server/tap/sync'
UA = 'gaia-explorer-pack-host-params/1.0'

HOST_NUM = [('te', 'st_teff'), ('lg', 'st_logg'), ('rs', 'st_rad'), ('ms', 'st_mass'), ('lu', 'st_lum'),
            ('mh', 'st_met'), ('ag', 'st_age'), ('vs', 'st_vsin'), ('rp', 'st_rotp')]
PL_NUM = [('de', 'pl_dens'), ('eq', 'pl_eqt'), ('in', 'pl_insol'), ('ic', 'pl_orbincl'), ('td', 'pl_trandep'),
          ('rr', 'pl_ratror'), ('ib', 'pl_imppar'), ('po', 'pl_projobliq'), ('to', 'pl_trueobliq')]
GAIA_AP = ['teff_gspphot', 'logg_gspphot', 'radius_gspphot', 'teff_esphs', 'logg_esphs', 'spectraltype_esphs',
           'radius_flame', 'lum_flame', 'mass_flame', 'evolstage_flame', 'classprob_dsc_combmod_star',
           'classprob_dsc_combmod_whitedwarf', 'classprob_dsc_combmod_binarystar']
SIG = 6  # significant digits kept for archive values

cache_dir = None
queries = []  # (service, table, text) for meta


def fetch(url, fields, tag, retries=5):
    """POST a TAP query, retry with backoff. Returns CSV text. Cached by hash of the request when --cache is set."""
    body = urllib.parse.urlencode(fields).encode()
    key = hashlib.sha256((url + '|' + tag + '|' + body.decode()).encode()).hexdigest()[:20]
    if cache_dir:
        f = cache_dir / (key + '.csv')
        if f.exists():
            return f.read_text(encoding='utf-8')
    last = None
    for n in range(retries):
        try:
            req = urllib.request.Request(url, data=body, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=300) as r:
                txt = r.read().decode('utf-8')
            if txt.lstrip().startswith('<?xml') or txt.lstrip().startswith('<VOTABLE'):
                raise RuntimeError('TAP error: ' + re.sub(r'\s+', ' ', txt)[:300])
            if cache_dir:
                cache_dir.mkdir(parents=True, exist_ok=True)
                (cache_dir / (key + '.csv')).write_text(txt, encoding='utf-8')
            return txt
        except (urllib.error.URLError, TimeoutError, RuntimeError, ConnectionError) as e:
            last = e
            if isinstance(e, RuntimeError) and 'invalid identifier' in str(e):
                raise
            time.sleep(2 ** n)
    raise RuntimeError('giving up on %s: %s' % (tag, last))


def nasa(adql, tag):
    queries.append(('NASA Exoplanet Archive TAP', tag, adql))
    return list(csv.DictReader(io.StringIO(fetch(NASA, {'query': adql, 'format': 'csv'}, tag))))


def gaia(adql, tag, record=True):
    if record:
        queries.append(('ESA Gaia DR3 TAP', tag, adql))
    f = {'REQUEST': 'doQuery', 'LANG': 'ADQL', 'FORMAT': 'csv', 'QUERY': adql}
    return list(csv.DictReader(io.StringIO(fetch(GAIA, f, tag))))


refs, ref_ix = [], {}


def ref(link):
    """<a refstr=X href=URL target=..>Label</a> -> index into refs ([label, url])."""
    if not link:
        return None
    m = re.search(r'href=(\S+)[^>]*>(.*?)</a>', link, re.S)
    if not m:
        key = (html.unescape(re.sub('<[^>]+>', '', link)).strip(), '')
    else:
        url, label = m.group(1), html.unescape(re.sub('<[^>]+>', '', m.group(2))).strip()
        if url.startswith('/'):
            url = 'https://exoplanetarchive.ipac.caltech.edu' + url
        url = html.unescape(url)
        m2 = re.match(r'https://ui\.adsabs\.harvard\.edu/abs/(.+)/abstract$', url)
        key = (label, m2.group(1) if m2 else url)
    if key not in ref_ix:
        ref_ix[key] = len(refs)
        refs.append(list(key))
    return ref_ix[key]


def num(x):
    if x is None or x == '':
        return None
    v = float(x)
    if not math.isfinite(v):
        return None
    return v


def sig(v, n):
    """Round to n significant figures; integers stay ints."""
    if v is None or v == 0:
        return v
    d = n - 1 - int(math.floor(math.log10(abs(v))))
    v = round(v, d)
    return int(v) if float(v).is_integer() and abs(v) < 1e15 else v


def r6(v):
    return sig(v, SIG)


def r4(v):
    return sig(v, 4)


lone_error = 0


def pack(row, col, reflink_col=None):
    """(value, e1, e2, ref) for a pscomppars/ps row, or None when absent or only a limit.
    Rounded to the precision of the error (2 s.f. of the smaller error side), 6 s.f. without an error."""
    global lone_error
    v = num(row.get(col))
    if v is None:
        return None
    lim = row.get(col + 'lim')
    if lim not in (None, '', '0', '0.0') and num(lim) not in (None, 0):
        return None
    e1, e2 = num(row.get(col + 'err1')), num(row.get(col + 'err2'))
    if (e1 is None) != (e2 is None):
        lone_error += 1
        e1 = e2 = None
    r = ref(row.get(reflink_col or col + '_reflink'))
    if e1 is None or (e1 == 0 and e2 == 0):
        return (r6(v), None, None, r)
    m = min(abs(e1), abs(e2)) or max(abs(e1), abs(e2))
    d = 1 - int(math.floor(math.log10(m)))  # decimals giving 2 s.f. of the smaller error
    d = min(d, 8)
    vv = round(v, d) if d > 0 else round(v, d)
    vv = int(vv) if float(vv).is_integer() and abs(vv) < 1e15 else vv
    return (vv, sig(e1, 2), sig(e2, 2), r)


def enc(t, dflt):
    """Compact list for a (value, e1, e2, ref) tuple given the record's default ref."""
    v, e1, e2, r = t
    out = [v]
    if e1 is not None:
        out.append(e1)
        out.append(None if e2 == -e1 else e2)
    if r != dflt:
        while len(out) < 3:
            out.append(None)
        out.append(-1 if r is None else r)
    while len(out) > 1 and out[-1] is None:
        out.pop()
    return out


def default_ref(vals):
    """Most common ref among a record's values (ties: lowest index); None if no value has one."""
    cnt = {}
    for t in vals:
        if t[3] is not None:
            cnt[t[3]] = cnt.get(t[3], 0) + 1
    return min(cnt, key=lambda k: (-cnt[k], k)) if cnt else None


# --- spectral type parsing (the only route to a luminosity class besides the logg margin) --------------------------
LUM = re.compile(r'(?<![A-Za-z])(Iab|Ia\+|Ia|Ib|III|IV|II|VI|V|I)(?=[^A-Za-z]|[a-z]{1,2}(?:[^A-Za-z]|$)|$)')


def spec_class(s):
    """Return (class, why) from an MK-style string, or (None, None). Only an explicit luminosity token counts."""
    if not s:
        return None, None
    t = s.strip()
    if re.match(r'^(D[ABOQZCXV]\w*|WD)\b', t):
        return 'WD', 'spectral type "%s" is a white-dwarf (D) type' % s
    m = re.match(r'^\s*(esd|usd|sd|d)?\s*([OBAFGKMLTY])\s*([0-9]+(?:\.[0-9]+)?)?(.*)$', t)
    if not m:
        return None, None
    prefix, rest = m.group(1), m.group(4)
    if prefix in ('sd', 'esd', 'usd'):
        return 'sd', 'spectral type "%s" carries the subdwarf prefix' % s
    toks = LUM.findall(rest)
    if not toks:
        return None, None
    toks = [x for x in toks]
    if len(toks) > 1 and ('+' in rest or '/' in rest and 0):  # composite "K1 V+M3 V": primary only
        pass
    first = toks[0]
    # a range such as "IV-V" or "IV/V": keep both so nothing is claimed beyond the string
    rng = re.search(r'(?<![A-Za-z])(Iab|Ia|Ib|III|IV|II|VI|V|I)\s*[-/]\s*(Iab|Ia|Ib|III|IV|II|VI|V|I)(?![A-Za-z])', rest)
    if rng:
        first = rng.group(1) + '-' + rng.group(2)
    cls = 'sd' if first == 'VI' else first
    return cls, 'spectral type "%s" gives luminosity class %s' % (s, first)


def _remap(rec, table, new, fields):
    """Rewrite every reference index in a record (r, per-value slot 3, sp slot 1) through a shared index map."""
    def m(i):
        if i is None or i < 0:
            return i
        if i not in table:
            table[i] = len(new)
            new.append(None)
        return table[i]
    out = {}
    for k, v in rec.items():
        if k == 'r':
            out[k] = m(v)
        elif k in fields and isinstance(v, list) and len(v) == 4:
            out[k] = v[:3] + [m(v[3])]
        elif k == 'sp' and len(v) == 2:
            out[k] = [v[0], m(v[1])]
        else:
            out[k] = v
    return out


def split_doc(doc):
    """Combined {meta, hosts, planets} -> (hosts_doc, planets_doc), each with its own compact refs table."""
    meta, refs = doc['meta'], doc['meta']['refs']
    out = []
    for key, fields, drop in (('hosts', {c for c, _ in HOST_NUM}, ('planetsInPlanetsJson', 'planetsWritten', 'planetFields')),
                              ('planets', {c for c, _ in PL_NUM}, ('hostsInHosts7', 'hostsWritten', 'hostFields', 'gaiaFields',
                                                                  'classCounts', 'gaiaIdsQueried', 'gaiaIdsReturned',
                                                                  'gaiaIdMismatchHosts7VsNasa'))):
        table, new = {}, []
        # Assign indices in first-use order over sorted names so the output is deterministic.
        recs = {n: _remap(r, table, new, fields) for n, r in doc[key].items()}
        for old, ix in table.items():
            new[ix] = refs[old]
        m = {k: v for k, v in meta.items() if k not in ('refs', 'coverage', 'queries', 'classBasisKey', 'gaps', 'credit', 'tables', 'notes')}
        if key == 'hosts':
            m.update({k: meta[k] for k in ('queries', 'classBasisKey', 'credit', 'tables', 'notes')})
            m['gaps'] = [g for g in meta['gaps'] if not g.startswith('planet ')]
        else:
            m['credit'] = [c for c in meta['credit'] if 'NASA' in c]
            m['tables'] = [t for t in meta['tables'] if t.startswith('NASA')]
            m['queries'] = [q for q in meta['queries'] if q['tag'] in ('pscomppars',)]
            m['notes'] = [n for n in meta['notes'] if not n.startswith('Gaia GSP') and not n.startswith('Host values')]
            m['gaps'] = [g for g in meta['gaps'] if g.startswith('planet ')]
        m['coverage'] = {k: v for k, v in meta['coverage'].items() if k not in drop}
        m['refs'] = new
        m['name'] = meta['name'] + (' (hosts)' if key == 'hosts' else ' (planets)')
        out.append({'meta': m, key: recs})
    return out


def write_pair(doc, out_dir):
    hosts_doc, planets_doc = split_doc(doc)
    out_dir.mkdir(parents=True, exist_ok=True)
    for name, d in ((HOSTS_FILE, hosts_doc), (PLANETS_FILE, planets_doc)):
        f = out_dir / name
        f.write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        print('wrote', f, f.stat().st_size, 'bytes,', len(d['hosts' if 'hosts' in d else 'planets']), 'records,', len(d['meta']['refs']), 'refs')


def main():
    global cache_dir
    args = sys.argv[1:]
    if '--cache' in args:
        cache_dir = Path(args[args.index('--cache') + 1])
        cache_dir.mkdir(parents=True, exist_ok=True)
    out_dir = OUT_DIR
    if '--out-dir' in args:
        out_dir = Path(args[args.index('--out-dir') + 1])
    if '--split' in args:
        write_pair(json.loads(Path(args[args.index('--split') + 1]).read_text(encoding='utf-8')), out_dir)
        return
    stamp = cache_dir / 'fetched-utc.txt' if cache_dir else None
    if stamp and stamp.exists():
        fetched = stamp.read_text().strip()
    else:
        fetched = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
        if stamp:
            stamp.write_text(fetched)

    hosts7 = json.loads((DIST / 'hosts7.json').read_text())
    planets = json.loads((DIST / 'planets.json').read_text())
    host_names = {h['name']: h for h in hosts7}
    gaps = []

    # ---- NASA pscomppars: one row per planet --------------------------------------------------------------------
    cols = ['pl_name', 'hostname', 'discoverymethod', 'sy_snum', 'gaia_dr3_id', 'st_spectype', 'st_spectype_reflink', 'st_metratio']
    for _, c in HOST_NUM:
        cols += [c, c + 'err1', c + 'err2', c + 'lim', c + '_reflink']
    for _, c in PL_NUM:
        cols += [c, c + 'err1', c + 'err2', c + 'lim', c + '_reflink']
    rows = nasa('select %s from pscomppars order by pl_name' % ','.join(cols), 'pscomppars')
    by_pl = {r['pl_name']: r for r in rows}
    by_host = {}
    for r in rows:
        by_host.setdefault(r['hostname'], []).append(r)
    for rs_ in by_host.values():
        rs_.sort(key=lambda r: r['pl_name'])

    H = {}
    for name in host_names:
        rows_h = by_host.get(name)
        if not rows_h:
            gaps.append('host %s not in pscomppars' % name)
            continue
        h = {}
        # Per field, first non-null non-limit value by planet name (stable); the ref comes from that same row.
        sp = next(((r['st_spectype'], r) for r in rows_h if r['st_spectype']), None)
        if sp:
            h['sp'] = (sp[0], ref(sp[1]['st_spectype_reflink']))
        for code, col in HOST_NUM:
            for r in rows_h:
                v = pack(r, col)
                if v:
                    h[code] = v
                    if code == 'mh' and r['st_metratio'] != '[Fe/H]':
                        h['mr'] = '[M/H]' if r['st_metratio'].lower() == '[m/h]' else 'unknown'
                    break
        sn = next((int(float(r['sy_snum'])) for r in rows_h if r['sy_snum']), None)
        if sn:
            h['ns'] = sn
        H[name] = h

    # ---- NASA ps: alternative rows fill spectype / vsini / etc. only where the default set had nothing ----------------
    alt_fields = [('sp', 'st_spectype')] + HOST_NUM
    for code, col in alt_fields:
        missing = [n for n in H if code not in H[n]]
        if not missing:
            continue
        sel = 'hostname,%s,st_refname,pl_pubdate' % col
        if col != 'st_spectype':
            sel += ',%serr1,%serr2,%slim' % (col, col, col)
        got = nasa('select %s from ps where %s is not null' % (sel, col), 'ps:' + col)
        best = {}
        want = set(missing)
        for r in got:
            n = r['hostname']
            if n not in want:
                continue
            if col != 'st_spectype' and pack(r, col, 'st_refname') is None:
                continue
            k = (r['pl_pubdate'] or '', r['st_refname'] or '')
            if n not in best or k > best[n][0]:
                best[n] = (k, r)
        for n, (_, r) in best.items():
            if col == 'st_spectype':
                H[n]['sp'] = (r['st_spectype'], ref(r['st_refname']))
            else:
                H[n][code] = pack(r, col, 'st_refname')
            H[n].setdefault('alt', []).append(code)

    # ---- Gaia ids: hosts7 id wins; NASA gaia_dr3_id is the fallback ----------------------------------------------------
    sid = {}
    n_mismatch = 0
    for name, h in H.items():
        h7 = host_names[name].get('id')
        nid = None
        for r in by_host[name]:
            m = re.match(r'Gaia DR3 (\d+)$', r['gaia_dr3_id'] or '')
            if m:
                nid = m.group(1)
                break
        if h7:
            h['_gid'] = str(h7)
            if nid and nid != str(h7):
                h['gx'] = nid
                n_mismatch += 1
        elif nid:
            h['_gid'] = h['gd'] = nid
    ids = sorted({h['_gid'] for h in H.values() if '_gid' in h}, key=int)

    # ---- Gaia DR3 TAP --------------------------------------------------------------------------------------------------
    G = {}
    gaia_ok = True
    first = True
    try:
        for i in range(0, len(ids), 400):
            chunk = ','.join(ids[i:i + 400])
            q_ap = 'SELECT source_id,%s FROM gaiadr3.astrophysical_parameters WHERE source_id IN (<ids>)' % ','.join(GAIA_AP)
            q_gs = 'SELECT source_id,vbroad,ruwe,non_single_star,phot_variable_flag FROM gaiadr3.gaia_source WHERE source_id IN (<ids>)'
            q_vc = 'SELECT source_id,best_class_name FROM gaiadr3.vari_classifier_result WHERE source_id IN (<ids>)'
            for tag, q in (('ap', q_ap), ('gs', q_gs), ('vc', q_vc)):
                rows_g = gaia(q.replace('<ids>', chunk), 'gaia:' + tag + ':%d' % i, record=False)
                for r in rows_g:
                    G.setdefault(r['source_id'], {}).setdefault(tag, r)
            if first:
                for tag, q in (('ap', q_ap), ('gs', q_gs), ('vc', q_vc)):
                    queries.append(('ESA Gaia DR3 TAP', 'gaia:' + tag, q + '  -- repeated in batches of 400 source ids'))
                first = False
            time.sleep(0.2)
    except RuntimeError as e:
        gaia_ok = False
        gaps.append('Gaia DR3 TAP unavailable, Gaia fields absent: %s' % e)

    def f3(x):
        v = num(x)
        return None if v is None else round(v, 3)

    for name, h in H.items():
        g = G.get(h.get('_gid'))
        if not g:
            continue
        o = {}
        ap, gs, vc = g.get('ap'), g.get('gs'), g.get('vc')
        if ap:
            for code, col, fn in (('tg', 'teff_gspphot', r4), ('lg', 'logg_gspphot', r4), ('rg', 'radius_gspphot', r4),
                                  ('te', 'teff_esphs', r4), ('le', 'logg_esphs', r4), ('rf', 'radius_flame', r4),
                                  ('lf', 'lum_flame', r4), ('mf', 'mass_flame', r4), ('ev', 'evolstage_flame', r4)):
                v = num(ap.get(col))
                if v is not None:
                    o[code] = fn(v)
            cp = [f3(ap.get(c)) for c in ('classprob_dsc_combmod_star', 'classprob_dsc_combmod_whitedwarf', 'classprob_dsc_combmod_binarystar')]
            if all(x is not None for x in cp):
                o['cp'] = [int(x) if float(x).is_integer() else x for x in cp]
            elif any(x is not None for x in cp):
                gaps.append('%s: partial Gaia classprob dropped' % name)
            if ap.get('spectraltype_esphs'):
                o['st'] = ap['spectraltype_esphs']
        if gs:
            for code, col, fn in (('vb', 'vbroad', r4), ('ru', 'ruwe', r4)):
                v = num(gs.get(col))
                if v is not None:
                    o[code] = fn(v)
            ns_ = num(gs.get('non_single_star'))
            if ns_:
                o['ns'] = int(ns_)
            if gs.get('phot_variable_flag') == 'VARIABLE':
                o['pv'] = 'VARIABLE'
        if vc and vc.get('best_class_name'):
            o['vc'] = vc['best_class_name']
        if (ap or gs or vc) and not o:
            o = {}  # source returned but every field empty
        if ap or gs or vc:
            h['g'] = o

    # ---- derived class hint -------------------------------------------------------------------------------------------
    # classBasis vocabulary (also written to meta.classBasisKey). Never derived from temperature or colour alone.
    KEY = {
        'spectype': 'luminosity-class token found in the NASA st_spectype string (see sp for the string and its reference)',
        'pulsar-timing': 'a planet of this host was found by pulsar timing, so the host is a pulsar',
        'logg-3.5': 'NASA log g is <= 3.5 even at +1 sigma (low surface gravity; not a spectral luminosity class)',
        'logg-4.0': 'NASA log g is >= 4.0 even at -1 sigma (high surface gravity; not a spectral luminosity class)',
        'gaia-wd': 'Gaia DR3 DSC-Combmod white-dwarf probability >= 0.9 (classifier candidate, not confirmed)',
        'logg-conflict': 'NOTE: NASA log g disagrees with the spectral luminosity class (class kept as published)',
    }
    for name, h in H.items():
        cls, why = None, []
        sp = h.get('sp')
        c1, _ = spec_class(sp[0] if sp else None)
        if c1:
            cls = c1
            why.append('spectype')
        methods = {r['discoverymethod'] for r in by_host[name]}
        if not cls and 'Pulsar Timing' in methods:
            cls = 'pulsar'
            why.append('pulsar-timing')
        lg = h.get('lg')
        if lg:
            e = None if lg[1] is None else max(abs(lg[1]), abs(lg[2]))
            if not cls and e is not None:
                if lg[0] + e <= 3.5:
                    cls = 'giant-like'
                    why.append('logg-3.5')
                elif lg[0] - e >= 4.0:
                    cls = 'dwarf-like'
                    why.append('logg-4.0')
            elif cls in ('V', 'IV-V') and lg[0] < 3.5 or cls in ('III', 'II', 'I') and lg[0] > 4.0:
                why.append('logg-conflict')
        gg = h.get('g', {})
        cw = gg.get('cp', [None, None, None])[1]
        if not cls and cw is not None and cw >= 0.9:
            cls = 'WD?'
            why.append('gaia-wd')
        mult = []
        if h.get('ns', 1) > 1:
            mult.append('sy_snum=%d' % h['ns'])
        if gg.get('ru', 0) > 1.4:
            mult.append('ruwe=%s' % gg['ru'])
        if gg.get('ns', 0) > 0:
            mult.append('non_single_star=%d' % gg['ns'])
        if cls:
            h['class'] = cls
        if why:
            h['classBasis'] = '+'.join(why)
        if mult:
            h['mult'] = '; '.join(mult)
        if not h.get('alt'):
            h.pop('alt', None)

    # ---- planets ------------------------------------------------------------------------------------------------------
    P = {}
    for pname in planets:
        r = by_pl.get(pname)
        if not r:
            gaps.append('planet %s not in pscomppars' % pname)
            continue
        p = {}
        for code, col in PL_NUM:
            v = pack(r, col)
            if v:
                p[code] = v
        if p:
            P[pname] = p

    # ---- coverage (before encoding) ----------------------------------------------------------------------------------
    def count(d, key):
        return sum(1 for x in d.values() if key in x)
    cov_h = {k: count(H, k) for k in ['sp', 'te', 'lg', 'rs', 'ms', 'lu', 'mh', 'ag', 'vs', 'rp', 'ns', 'gd', 'g', 'class', 'mult', 'alt']}
    cov_h['gaiaIdAvailable'] = count(H, '_gid')
    cov_g = {k: sum(1 for x in H.values() if k in x.get('g', {})) for k in
             ['tg', 'lg', 'rg', 'te', 'le', 'st', 'rf', 'lf', 'mf', 'ev', 'cp', 'vb', 'ru', 'ns', 'pv', 'vc']}
    cov_p = {k: count(P, k) for k, _ in PL_NUM}
    cls_counts = {}
    for h in H.values():
        if 'class' in h:
            cls_counts[h['class']] = cls_counts.get(h['class'], 0) + 1

    # ---- encode: default ref per record, compact value lists -----------------------------------------------------------
    def encode(rec, num_codes):
        vals = [rec[c] for c in num_codes if c in rec]
        if 'sp' in rec:
            vals.append((None, None, None, rec['sp'][1]))
        d = default_ref(vals)
        out = {}
        if d is not None:
            out['r'] = d
        for k, v in rec.items():
            if k.startswith('_'):
                continue
            if k in num_codes:
                out[k] = enc(v, d)
            elif k == 'sp':
                out[k] = [v[0]] if v[1] == d else [v[0], -1 if v[1] is None else v[1]]
            else:
                out[k] = v
        return out
    Hn = {k: encode(H[k], {c for c, _ in HOST_NUM}) for k in sorted(H)}
    Pn = {k: encode(P[k], {c for c, _ in PL_NUM}) for k in sorted(P)}

    meta = {
        'name': 'Gaia Explorer host and planet parameters with provenance',
        'generated_utc': fetched,
        'script': 'scripts/pack-host-params.py',
        'tables': ['NASA Exoplanet Archive: pscomppars, ps', 'ESA Gaia DR3: gaiadr3.astrophysical_parameters, gaiadr3.gaia_source, gaiadr3.vari_classifier_result'],
        'credit': ['This research has made use of the NASA Exoplanet Archive, which is operated by the California Institute of Technology, under contract with the National Aeronautics and Space Administration under the Exoplanet Exploration Program.',
                   'This work has made use of data from the European Space Agency (ESA) mission Gaia (https://www.cosmos.esa.int/gaia), processed by the Gaia Data Processing and Analysis Consortium (DPAC, https://www.cosmos.esa.int/web/gaia/dpac/consortium). Funding for the DPAC has been provided by national institutions, in particular the institutions participating in the Gaia Multilateral Agreement.'],
        'endpoints': {'nasa': NASA, 'gaia': GAIA},
        'refUrl': 'A refs entry [label, x]: x starting with http is the URL; otherwise the URL is https://ui.adsabs.harvard.edu/abs/<x>/abstract',
        'queries': [{'service': s_, 'tag': t, 'adql': q} for s_, t, q in queries],
        'format': 'See the header of scripts/pack-host-params.py for every field code.',
        'notes': ['Archive values: [value, e1, e2, ref]; e2 null with e1 present = symmetric; ref omitted = record default r; -1 = no reference given.',
                  'Limits (archive *lim flag) are dropped, not stored as values. %d values with only one published error side keep no error.' % lone_error,
                  'class / classBasis / mult are derived hints, not observations. A temperature or colour cut alone is never used.',
                  'Host values are taken from the first planet (by name) of the system that has the field; H.alt names fields filled from another archive row (table ps).',
                  'Gaia GSP-Phot parameters are photometric estimates and FLAME values depend on them. Gaia vbroad is line broadening, not vsini.',
                  'Archive st_lum (lu) is log10(L/Lsun); Gaia lum_flame (lf) is linear Lsun.'],
        'classBasisKey': KEY,
        'coverage': {'hostsInHosts7': len(host_names), 'hostsWritten': len(Hn), 'hostFields': cov_h, 'gaiaFields': cov_g,
                     'planetsInPlanetsJson': len(planets), 'planetsWritten': len(Pn), 'planetFields': cov_p,
                     'classCounts': dict(sorted(cls_counts.items())), 'gaiaIdsQueried': len(ids),
                     'gaiaIdsReturned': len(G), 'gaiaIdMismatchHosts7VsNasa': n_mismatch, 'loneErrorSidesDropped': lone_error},
        'gaps': gaps,
        'refs': refs,
    }
    doc = {'meta': meta, 'hosts': Hn, 'planets': Pn}
    write_pair(doc, out_dir)
    print(len(Hn), 'hosts,', len(Pn), 'planets,', len(refs), 'refs in the full table')
    print('host coverage', json.dumps(cov_h))
    print('gaia coverage', json.dumps(cov_g))
    print('planet coverage', json.dumps(cov_p))
    print('class counts', json.dumps(cls_counts), 'gaps', len(gaps))


if __name__ == '__main__':
    main()
