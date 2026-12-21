// Checks dist/explorer/host-params-hosts.json and host-params-planets.json against hosts7.json / planets.json.
// Node, no dependencies. Run by tools/check.sh.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const dist = path.join(__dirname, '..', 'dist');
const readText = n => fs.readFileSync(path.join(dist, 'explorer', n), 'utf8');
const hostsText = readText('host-params-hosts.json'), planetsText = readText('host-params-planets.json');
const text = hostsText + planetsText;
const hostsDoc = JSON.parse(hostsText), planetsDoc = JSON.parse(planetsText);
const ok0 = !fs.existsSync(path.join(dist, 'explorer', 'host-params.json'));
const doc = { meta: hostsDoc.meta, hosts: hostsDoc.hosts, planets: planetsDoc.planets };
const hosts7 = JSON.parse(fs.readFileSync(path.join(dist, 'hosts7.json'), 'utf8'));
const planets = JSON.parse(fs.readFileSync(path.join(dist, 'planets.json'), 'utf8'));
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
ok(ok0, 'combined host-params.json is removed');
const HOST_NUM = ['te', 'lg', 'rs', 'ms', 'lu', 'mh', 'ag', 'vs', 'rp'];
const PL_NUM = ['de', 'eq', 'in', 'ic', 'td', 'rr', 'ib', 'po', 'to'];

// meta
const m = doc.meta;
ok(m && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(m.generated_utc), 'meta.generated_utc is a UTC timestamp');
ok(m.credit.some(c => /NASA Exoplanet Archive/.test(c)) && m.credit.some(c => /ESA/.test(c) && /Gaia/.test(c) && /DPAC/.test(c)), 'credit lines present');
ok(m.queries.length >= 5 && m.queries.every(q => q.service && q.adql), 'query text recorded');
ok(m.tables.length === 2, 'tables listed');
const pm = planetsDoc.meta;
for (const [label, mm] of [['hosts', m], ['planets', pm]]) {
  ok(Array.isArray(mm.refs) && mm.refs.length > 0 && mm.refs.every(r => Array.isArray(r) && typeof r[0] === 'string' && typeof r[1] === 'string'), label + ' refs table shape');
  ok(mm.credit.some(c => /NASA Exoplanet Archive/.test(c)), label + ' file carries the NASA credit line');
  ok(/^\d{4}-\d\d-\d\dT/.test(mm.generated_utc), label + ' file has a timestamp');
}
ok(hostsDoc.meta.generated_utc === pm.generated_utc, 'both files come from the same query');
ok(m.classBasisKey && typeof m.classBasisKey === 'object', 'classBasisKey documented');

// keys match the shipped catalogs
const hostNames = new Set(hosts7.map(h => h.name));
const planetNames = new Set(Object.keys(planets));
const hostOfPlanet = {};
for (const h of hosts7) for (const p of h.planets) hostOfPlanet[p] = h.name;
for (const k of Object.keys(doc.hosts)) ok(hostNames.has(k), 'host key not in hosts7.json: ' + k);
for (const k of Object.keys(doc.planets)) ok(planetNames.has(k), 'planet key not in planets.json: ' + k);
ok(Object.keys(doc.hosts).length >= hostNames.size * 0.99, 'host coverage ' + Object.keys(doc.hosts).length + '/' + hostNames.size);
ok(Object.keys(doc.planets).length >= planetNames.size * 0.99, 'planet coverage ' + Object.keys(doc.planets).length + '/' + planetNames.size);

// numbers: finite everywhere; unsigned 64-bit ids only as strings
function walk(v, where) {
  if (typeof v === 'number') ok(Number.isFinite(v), 'non-finite number at ' + where);
  else if (Array.isArray(v)) v.forEach((x, i) => walk(x, where + '[' + i + ']'));
  else if (v && typeof v === 'object') for (const k of Object.keys(v)) walk(v[k], where + '.' + k);
}
walk(doc.hosts, 'hosts'); walk(doc.planets, 'planets');
ok(!/\bNaN\b|Infinity/.test(text.replace(/"(?:[^"\\]|\\.)*"/g, '""')), 'no NaN/Infinity token outside strings');
ok(!/\d{16,}/.test(text.replace(/"(?:[^"\\]|\\.)*"/g, '""')), 'no 16+ digit number outside strings (64-bit ids must be strings)');
for (const [n, h] of Object.entries(doc.hosts)) {
  for (const k of ['gd', 'gx']) if (k in h) ok(typeof h[k] === 'string' && /^\d{6,19}$/.test(h[k]), `${n}.${k} must be a digit string`);
  if (h.gd) ok(!hosts7.find(x => x.name === n).id, `${n}: gd only when hosts7 has no id`);
}

// value arrays and refs
let nref = m.refs.length;
function checkVal(where, v, dflt) {
  ok(Array.isArray(v) && typeof v[0] === 'number', where + ' value array starts with a number');
  if (!Array.isArray(v)) return;
  ok(v.length <= 4, where + ' length');
  if (v.length >= 2) ok(v[1] === null || typeof v[1] === 'number', where + ' e1');
  if (v.length >= 3) ok(v[2] === null || (typeof v[2] === 'number' && v[2] <= 0 && v[1] !== null), where + ' e2 is null (symmetric) or a negative number');
  if (v.length === 4) ok(Number.isInteger(v[3]) && v[3] >= -1 && v[3] < nref, where + ' ref index');
  else ok(dflt !== undefined, where + ' has no ref slot and no record default r');
  if (v.length >= 2 && v[1] !== null) ok(v[1] >= 0, where + ' e1 >= 0');
}
const cnt = {};
for (const [n, h] of Object.entries(doc.hosts)) {
  if ('r' in h) ok(Number.isInteger(h.r) && h.r >= 0 && h.r < nref, n + ' r');
  for (const c of HOST_NUM) if (c in h) { checkVal(n + '.' + c, h[c], h.r); cnt['h.' + c] = (cnt['h.' + c] || 0) + 1; }
  if ('sp' in h) { ok(typeof h.sp[0] === 'string' && h.sp[0].length > 0, n + '.sp string'); cnt['h.sp'] = (cnt['h.sp'] || 0) + 1; if (h.sp.length === 2) ok(Number.isInteger(h.sp[1]) && h.sp[1] >= -1 && h.sp[1] < nref, n + '.sp ref index'); }
  if ('te' in h) ok(h.te[0] > 500 && h.te[0] < 100000, n + ' te plausible');
  if ('lg' in h) ok(h.lg[0] > -1 && h.lg[0] < 10, n + ' lg plausible');
  if ('rs' in h) ok(h.rs[0] > 0, n + ' rs > 0');
  if ('ms' in h) ok(h.ms[0] > 0, n + ' ms > 0');
  if ('g' in h) {
    cnt['h.g'] = (cnt['h.g'] || 0) + 1;
    for (const [k, v] of Object.entries(h.g)) {
      cnt['g.' + k] = (cnt['g.' + k] || 0) + 1;
      if (k === 'cp') ok(Array.isArray(v) && v.length === 3 && v.every(x => x >= 0 && x <= 1), n + ' cp');
    }
  }
  if ('class' in h) {
    cnt['h.class'] = (cnt['h.class'] || 0) + 1;
    ok(typeof h.classBasis === 'string' && h.classBasis.length, n + ' class without classBasis');
    for (const code of h.classBasis.split('+')) ok(code in m.classBasisKey, n + ' unknown classBasis code ' + code);
    // a temperature cut alone must never be the basis
    ok(!/^te/.test(h.classBasis) && h.classBasis.indexOf('teff') < 0, n + ' classBasis uses temperature');
  } else ok(!('classBasis' in h), n + ' classBasis without class');
}
nref = pm.refs.length;
for (const [n, p] of Object.entries(doc.planets)) {
  if ('r' in p) ok(Number.isInteger(p.r) && p.r >= 0 && p.r < nref, n + ' r');
  for (const c of PL_NUM) if (c in p) { checkVal(n + '.' + c, p[c], p.r); cnt['p.' + c] = (cnt['p.' + c] || 0) + 1; }
  ok(hostOfPlanet[n] && doc.hosts[hostOfPlanet[n]], n + ' host present');
  if ('eq' in p) ok(p.eq[0] > 0, n + ' eq > 0');
  if ('de' in p) ok(p.de[0] > 0, n + ' de > 0');
}

// spot checks
const h = doc.hosts;
ok(h['kap And'] && /^B9 IV/.test(h['kap And'].sp[0]) && h['kap And'].class === 'IV' && h['kap And'].vs[0] > 100, 'kap And: B9IV, high vsini');
ok(h['TRAPPIST-1'] && /^M8/.test(h['TRAPPIST-1'].sp[0]) && h['TRAPPIST-1'].class === 'V', 'TRAPPIST-1: M8V');
ok(h['WASP-12'] && h['WASP-12'].lg[0] > 4.0 && h['WASP-12'].lg[0] < 4.4, 'WASP-12: logg about 4.1-4.2 (archive default 4.11)');
ok(h['kap And'].g && h['kap And'].g.ru > 1.4 && /ruwe/.test(h['kap And'].mult || ''), 'kap And: Gaia RUWE multiplicity hint');
ok(Object.values(h).filter(x => x.class === 'pulsar').length >= 1, 'a pulsar host is classed');
ok(Object.values(h).filter(x => x.class === 'WD').length >= 1, 'a white-dwarf host is classed');
const raw = Buffer.byteLength(text), gz = zlib.gzipSync(text, { level: 9 }).length;
console.log('hosts file', Buffer.byteLength(hostsText), 'B raw,', zlib.gzipSync(hostsText, { level: 9 }).length, 'B gzip; planets file', Buffer.byteLength(planetsText), 'B raw,', zlib.gzipSync(planetsText, { level: 9 }).length, 'B gzip');
ok(Buffer.byteLength(hostsText) < 1.5e6 && Buffer.byteLength(planetsText) < 1e6, 'each file stays under its raw budget (hosts 1.5 MB, planets 1 MB)');
console.log('hosts', Object.keys(h).length, 'planets', Object.keys(doc.planets).length, 'refs', nref);
console.log('counts', JSON.stringify(cnt));
console.log('size raw', raw, 'bytes, gzip', gz, 'bytes');
ok(raw < 3e6, 'combined raw size sanity (< 3 MB); see sessions/009.md and docs/DECISIONS.md');
if (fails) { console.log(fails + ' failure(s)'); process.exit(1); }
console.log('HOST_PARAMS_OK');
