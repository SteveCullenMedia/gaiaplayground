# Sol in Systems (task 035)

`dist/explorer/sol.js` (global `Sol`, loaded before `observatory.js`) makes our Solar System a Systems target:
`?system=Solar%20System` (also `Sun`, `Sol`, or a planet or moon name: `?system=Saturn&close=1`), the first quick
pick in the Systems panel, and a search entry in the Explorer finder.

## What is measured and where it comes from (all read 2026-12-21)

| What | Source |
|---|---|
| Positions and orbits, any date | Astronomy Engine (`astro.js`, already shipped): `HelioVector` (EQJ) rotated to ecliptic J2000 with `Rotation_EQJ_ECL`; Moon `GeoMoon`, Galilean moons `JupiterMoons`. Orbits are 240 ephemeris samples over one period, not Kepler ellipses. |
| Radius (equatorial, polar), mass, sidereal rotation, obliquity, period, semimajor axis, e, i, mean temperature, moons | NASA NSSDCA Planetary Fact Sheet, https://nssdc.gsfc.nasa.gov/planetary/factsheet/ (table dated 13 Nov 2026) and each planet's own sheet (`<planet>fact.html`). |
| Spin pole and prime meridian (W) | IAU WGCCRE 2015 (Archinal et al. 2018, doi:10.1007/s10569-017-9805-5) as implemented in NAIF `pck00011.tpc` (https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc). Earth and Moon use the 2009 values the file keeps because the 2015 report gives none. Neptune includes its N term; Mars the three periodic terms above 0.01° (0.419° RA, 1.591° Dec, 0.585° W); smaller terms (≤0.0003°, Mercury/Jupiter libration) are omitted. |
| Saturn ring radii and optical depths | https://nssdc.gsfc.nasa.gov/planetary/factsheet/satringfact.html: C 74,658–91,975 km (τ 0.05–0.35), B 91,975–117,507 (τ 0.4–2.5), Cassini Division (τ 0–0.1), A 122,340–136,780 (τ 0.4–1.0), Encke 133,410, Keeler 136,487, F 139,826. |
| Uranus and Neptune rings | `uranringfact.html`, `nepringfact.html` (radii, widths, τ, albedo ≈ 0.015). |
| Sun | `sunfact.html`: 695,700 km, 5772 K, G2 V. |
| Moon and Galilean moon radii | `moonfact.html`, `joviansatfact.html`. |

Checks (scripts/sol-test.cjs): positions equal astro.js to 1e-12 AU on 2026-12-21, 2000-01-01 and 2051-07-04;
the angle between the ephemeris orbit normal and the IAU spin vector reproduces the fact-sheet obliquity for every
planet (Mercury 0.04/0.034, Venus 177.36/177.36, Earth 23.44/23.44, Mars 25.19/25.19, Jupiter 3.12/3.13, Saturn
26.74/26.73, Uranus 97.77/97.77, Neptune 28.36/28.32, Pluto 119.61/119.51); retrograde in the fact sheet exactly when
that obliquity exceeds 90° (Pluto uses the IAU positive-pole convention, the planets the invariable-plane north pole);
W rates give the fact-sheet sidereal periods to 0.1 %, except **Neptune**: IAU 541.1397757°/d = 15.966 h vs the
sheet's 16.11 h (Voyager radio period), a 0.9 % disagreement between the two sources. Sol renders with the IAU rate and
the card shows both.

## What is illustrative

- Every surface is a **procedural illustration** until task 036's `SolMaps.get()` returns a map; the card and the
  scale line say which. With a map: Earth day/night (city lights only from the map), clouds, specular; Venus `color`
  is captioned as radar. No city lights, continents or features are invented as fact.
- Jupiter's belts, its red oval and Saturn's bands are illustrative placements; they turn at the IAU System III rate.
- Radial structure inside each Saturn ring stays within the fact sheet's optical-depth range but its detail is drawn.
  Encke and Keeler gaps are drawn at their radii with an assumed width. Uranus/Neptune rings are brightened ×25.
- The Sun is the existing CPU/GPU star renderer at 5772 K: granulation and spots are illustrative, no sunspot number.

## Rendering

Each body is an orthographic ray cast of an oblate spheroid (fact-sheet polar/equatorial radii) in its IAU frame:
longitude/latitude from the real pole and W(t), lit from the real Sun direction (Systems camera basis in ecliptic
coordinates: right = (cos r, sin r, 0), toward viewer = (sin r sin t, −cos r sin t, cos t)). Airless bodies use
Lommel–Seeliger, gas giants Minnaert, Earth/Mars/Venus a softened terminator plus limb haze. Rings are the body's
equatorial plane: single-scattering slab I/F with the lit or unlit face, planet shadow on the rings and ring shadow
(through the ring's optical depth) on the planet. Moons appear once they separate from their planet's marker.

Cost (headless Chromium, SwiftShader host, **not a device**): overview redraw 16.7 ms median; Saturn close-up at
r = 180 px 61 ms still (680 px buffer), Earth 33 ms, Jupiter 30 ms; moving/playing caps the buffer at 300 px.
Procedural textures: 128×64 tier for small discs, 512×256 (46–275 ms per body, once) when drawn large.

## Compare with the Solar System

On any catalog system, "Compare with the Solar System" draws Mercury–Jupiter as gold dashed circles of radius
a (fact sheet, AU) at the system's own AU scale (`Sol.overlay`; test: radius = a × scale to 1e-9 px). The zoom floor
drops so Jupiter's orbit can be framed around compact systems. The planet card adds "Size: ×n Earth · ×n Jupiter"
(equatorial radii 6378.137 and 71,492 km).

## Not done

Sol in the Earth transit view, the Research/Studio Inspector (inspector.js, workspace.js not in this task), the
target-spine chip (workspace.js), Space view, films. Band-dependent wind speeds (only System III), Titan.
