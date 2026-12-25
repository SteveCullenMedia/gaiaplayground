# Earth Transit Zone view (task 050)

Research → "Who can see Earth transit?" (`/explorer/research/?etz=1`, also linked from the Sun and Earth cards of
Sol in Systems). Code: `dist/explorer/earth-transit-zone.js`. Test and data rebuild: `scripts/etz-test.cjs`.

## Source and definition
Kaltenegger & Faherty 2021, Nature 594, 505, doi:10.1038/s41586-021-03596-y. Read 2026-12-25 as the arXiv version,
https://arxiv.org/abs/2107.07936.
- ETZ: a strip about the ecliptic "with an ecliptic latitude width of 0.528 degrees", so |β| ≤ 0.264°.
- Restricted ETZ: width 0.264°, so |β| ≤ 0.132° (their minimum 10-hour transit).
- The paper states the number, not a derivation. Our note: 0.264° equals (R☉ − R⊕)/1 au, the limit for Earth's whole
  disk to cross; the Sun's angular radius from 1 au is 0.2665°. We use the paper's 0.264°.
- Sample: 302,197 stars of the Gaia Catalogue of Nearby Stars (EDR3, 100 pc), proper motion only (radial velocity set
  to zero), ±5,000 years.

## What the view computes
| Quantity | Kind | How |
|---|---|---|
| Position, velocity | measured (Gaia DR4 sample, hosts7.json) | `dist/local6` first 1,000,000 rows within 100 pc; hosts with a velocity use `hosts7.json` |
| Ecliptic latitude, zone membership | derived | Galactic → ICRS (ESA 1997) → J2000 ecliptic (ε = 23.4392911°); agrees with Astronomy Engine to 1e-4° |
| Entry and exit years | extrapolated | straight-line motion; \|β(t)\| ≤ w is a quadratic inequality in t, solved exactly |
| Transit depth | derived | (R⊕/R☉)² with 6378.1 and 695,700 km (doi:10.3847/0004-6256/152/2/41): 84 ppm; no limb darkening |
| Transit duration | derived | chord at Earth's distance and speed for the observer's longitude (e = 0.0167, perihelion 102.95°, NSSDCA) |

Time zero is the catalog epoch, 2017.5 (the same as Space). The paper's years count from its own "today".

The star list is a snapshot inside the module (1,243 stars, about 70 KB gzip), so the iPad does not decode 21 MB of
star pages. Rebuild it after any change to `dist/local6` or `hosts7.json`:
`node scripts/etz-test.cjs --write && node scripts/stamp-versions.mjs`. The test fails while it is stale.

## Counts (catalog epoch), and why they differ
| Within 100 pc | Paper | Here |
|---|---|---|
| Searched | 302,197 | 154,761 |
| In the zone today | 1,402 | 836 |
| Left in the past 5,000 yr / enter in the next | 313 / 319 | 195 / 212 |
| In the zone at some time | 2,034 | 1,243 |
| Restricted zone at some time | 1,355 | 839 |

- The app's sample requires a radial velocity; the paper's catalog does not. We hold 51 % as many stars and find 60 % as
  many in the zone. Teegarden's Star and K2-65 have no velocity here.
- DR4 against EDR3. Using radial velocity is not the cause: setting it to zero gives 836 and 1,244.
- Hosts: Ross 128, GJ 9066, TRAPPIST-1, K2-155 and K2-240 reproduce the paper's years within 100. K2-65 is inside at
  the catalog epoch; Teegarden's Star is outside (the paper: enters in 29 years). TOI-5082 and HD 110537 are extra
  (planets dated after 2021). Wolf 359 (CN Leo) leaves at +425; the paper's Table 1 says +432.

## Limits
- **Earth's orbit plane is held at J2000, as in the paper.** The plane tilts 0.64° by ±5,000 years (Astronomy Engine),
  more than the half-width. With the plane of that year, 827 stars are in the zone at −5,000 (fixed: 850; in both: 223)
  and 818 at +5,000 (fixed: 845; in both: 226). The view states this; it does not change the default.
- No per-star astrometric errors are in the app, so no error bars on the years (the paper used 100 random draws).
- Stored positions are coarse: Ross 128 is 0.053° from its J2000 position plus proper motion in `dist/local6`, 0.033° in
  `hosts7.json`. The current pages' rounding step (0.001–0.0026 pc) does not explain all of it; cause not established.
  Against HYG (18 bright stars) the median difference is about 0.0006 pc. Stars within atan(0.003 pc / d) of the
  edge are flagged "on the edge".
- Linear motion itself is not the limit over ±5,000 years (the paper: about 150 Myr to drift by the zone's width).

## Links
"Look back at the Sun from here" opens Space centred on the Sun with the camera at the star in the year shown (the
Explorer's saved-view form, through `window.ExplorerNav`). Space draws the Sun as a marker; Earth and the transit are
not drawn. Systems is offered for planet hosts only.
