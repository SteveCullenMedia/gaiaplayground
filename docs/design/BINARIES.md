# Binary and multiple host stars (task 031)

Module: `dist/explorer/binary.js`. Hooks: `space-orbits.js` (3 lines: star offset, star list, companion draw), `tours.js` (film, 3 lines), `host-params.js` (Inspector rows, 2 lines), `index.html` (script tag). `dist/orbits.js` is unchanged; the test compares it byte-for-byte with HEAD.

## What is drawn, per target

| Host (catalog name) | Kind | Drawn | Source |
|---|---|---|---|
| TOI-1338 A | circumbinary | A and B on the measured relative orbit about the barycentre (P 14.608559 d, e 0.15603, ω 117.554°, i 89.696°, a 0.1321 AU, M 1.127 / 0.3128 M☉, R_B 0.3089 R☉, T_conj BJD 2458336.8242). T_B 3332 K = T₂/T₁ 0.5516 × T₁ 6040.8 K (both fitted). | Kostov et al. 2020, AJ 159, 253, Table 3 and Table 4 medians. https://doi.org/10.3847/1538-3881/ab8a48 (arXiv:2004.07783) |
| Kepler-453 | circumbinary | Same (P 27.322037 d, e 0.0510, ω 262.86°, i 90.275°, a 0.18479 AU, M 0.934 / 0.1938 M☉, R_B 0.2143 R☉, T_B 3309 K, T_conj BJD 2454965.425987). | Welsh et al. 2015, ApJ 809, 26, Table 3. https://doi.org/10.1088/0004-637X/809/1/26 (arXiv:1409.1605) |
| Kepler-16 | circumbinary | A and B on the measured relative orbit (P 41.079220 d, e 0.15944, ω 263.464°, i 90.3401°, a 0.22431 AU, M 0.6897 / 0.20255 M☉, R_B 0.22623 R☉). T_conj BJD 2455212.12372 is derived from λ = 92.3520° at BJD 2455212.12316; it gives the paper's secondary eclipse at BJD 2455232. No T_B in the table: B is drawn neutral. | Doyle et al. 2011, Science 333, 1602, Table 1. https://doi.org/10.1126/science.1210923 (arXiv:1109.3432, table read from the rendered page) |
| 55 Cnc / 55 Cnc B, WASP-94 A / B, HD 133131 A / B, Gl 725 A / B | wide (S-type) | Companion at the projected separation and position angle computed from the two catalog directions (hosts7.json, Gaia DR3 source ids where present), at this star's distance; sky plane, north up, depth 0. "Orbit unknown" in Inspector and film. | NASA Exoplanet Archive positions; Gaia DR3 https://gea.esac.esa.int/archive/ |
| TOI-2267 A / B, HD 41004 A / B | unresolved | Not drawn: the two catalog positions are not resolved (< 0.5″). Note only. | NASA Exoplanet Archive |
| Any other host with sy_snum > 1 (409 hosts) | note | Inspector rows only: "Stars in system (sy_snum)" and "no companion position in the bundled data". | Archive column sy_snum |

Gl 725 A and B carry catalog distances that differ by about 94%; the Inspector says so and the separation uses the selected star's distance.

## Observed vs illustrative
- Measured: binary period, epoch, e, ω, i, masses, B radius, B temperature (Kepler-453 measured; TOI-1338 from the fitted ratio), wide-pair angular separation and position angle.
- Derived: barycentric split by mass ratio; projected separation in AU (angle × distance).
- Illustrative (labelled "Illustrative" in the Inspector and in the film caption): node horizontal and mutual Ω offsets (0.9°, 2.1°) ignored; apsidal and nodal precession omitted (linear Keplerian ephemeris from the osculating elements, so eclipse times drift by minutes over years); companion spin axis; wide-companion depth and north-up sky rotation; film phase and enlarged sizes; the wide companion's corner position in films.
- Unchanged: every planet's catalog orbit, epoch, radius, flux and the transit model. The transit view and light curve are single-star (transits of A only); the Inspector says circumbinary transit timing and depth vary and are not modelled.

## Checks
- `scripts/binary-test.cjs` (via `orbit-test.mjs`): reproduces Welsh 2015 Table 4's barycentric Cartesian positions of Kepler-453 A and B at BJD 2454964.00 to 1.5×10⁻³ AU (confirms the ω convention); primary eclipse (B in front, overlap > 1%) at T_conj + nP for n = −40…300; secondary eclipse exists (first contact at phase 0.4435 for TOI-1338, 0.4923 for Kepler-453); barycentre; determinism; planets' Space positions identical with and without binary.js; Inspector rows each carry a source; film hook repeats exactly.
- Low tier: `?binary=low` or `localStorage gaia.binary=low` draws the companion as a flat temperature-tinted disk.
- Systems (`observatory.js`, task 042): both stars and their tracks about the barycentre, in the illustrative orbit plane, turning the same way as the planets. Wide companions are not drawn there.
