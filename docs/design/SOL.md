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
| Saturn's ring profile (task 049, read 2026-12-25) | Cassini UVIS occultation and two Cassini ISS mosaics: see "Saturn's rings" below. The fact-sheet zones are the fallback and the check. |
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

- A surface is a **procedural illustration** only where `SolMaps` has no map, or the map failed to load; the card says which of
  the two. Earth and the Moon (task 048): real maps, relief and one real day of cloud, drawn by `sol-gl.js` under a modelled
  atmosphere; see "Earth and Moon up close" in `SOL-MAPS.md`. City lights are off by default. Venus `color` is captioned as radar.
- Jupiter's belts, its red oval and Saturn's bands are illustrative placements; they turn at the IAU System III rate.
- Saturn's ring structure is measured since task 049 (below); only without `sol/saturn-rings.js` is it drawn from the fact-sheet ranges. Uranus/Neptune rings are brightened ×25.
- The Sun is the existing CPU/GPU star renderer at 5772 K: granulation, loops and spots are illustrative. The card shows
  the SILSO sunspot number but it does not set the spots (see "The Sun", task 038).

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
target-spine chip (workspace.js), Space view, films. Band-dependent wind speeds (only System III). Solar differential
rotation. Eclipses of moons by Saturn, moon shadows.

## The Sun (task 038, sources read 2026-12-22)

- Pole RA 286.13°, Dec 63.87°, W = 84.176° + 14.18440°/d (`BODY10_*`, pck00011.tpc; unchanged in IAU 2015). The pole is
  7.25° from the ecliptic pole, as the NSSDCA Sun fact sheet says. `Sol.sunView()` passes tours.js its own free-camera
  view in axes glued to the Sun, so tours.js, star-gl.js and every other star are untouched; the CPU and `?gl=1` Suns
  agree. The surface turns with the date (W), not with the star activity clock; granules and loops still use that clock.
- Check: the sub-Earth point (L₀, B₀, with light time) agrees with JPL Horizons quantity 14 to 0.05° / 0.02° on 3 dates.
- StarGL has no differential rotation, so the Sun turns as a solid body; the card says so.
- Spots stay illustrative. The card quotes the SILSO monthly mean total sunspot number for Nov 2026, 67.0 ± 12.6
  (provisional; https://www.sidc.be/SILSO/INFO/snmtotcsv.php). It is a constant in `sol.js` (`SUNSPOTS`) and will age.

## Saturn's major moons (task 038, sources read 2026-12-22)

astro.js has no Saturnian moons. Radii, masses and visual albedos: NSSDCA `saturniansatfact.html`. Poles, W and their
periodic terms: pck00011.tpc. Orbits: JPL SSD mean elements (https://ssd.jpl.nasa.gov/sats/elem/, SAT441, Laplace plane):
a, e, i, P, apsis and node precession periods, Laplace pole.

**The epoch angles (ω, M, node) printed on that page are not used.** Taken at the stated epoch (2000-01-01.5 TDB) they miss
JPL's own Horizons positions by 5° (Enceladus) to 157° (Rhea, Titan), a constant offset per moon; we do not know why (the
page itself warns against ephemeris use). Mean longitude, period, periapsis and node at J2000 were fitted instead, by least
squares, to 302 Horizons vectors per moon (SAT441, 500@699, 1980–2060, every 97 d); fitted periods match the table to
1e-5 d. Mimas and Tethys carry the resonance libration of the IAU W series (−44.85°, 2.23°).

| Moon | Largest angle from Horizons, 1980–2060 | rms |
|---|---|---|
| Mimas | 5.6° | 2.2° |
| Enceladus | 0.50° | 0.24° |
| Tethys | 0.32° | 0.14° |
| Dione, Rhea | 0.10° | 0.06° |
| Titan | 0.08° | 0.05° |
| Iapetus | 0.19° | 0.08° |

Surfaces are illustrations at the measured albedo (Enceladus 1.0, the brightest; Iapetus 0.05 leading, 0.5 trailing), all
scaled by one factor so ratios hold. Herschel and Odysseus sit at their USGS Gazetteer places and sizes. Titan has no
surface map; its limb haze fades with the 45 km aerosol scale height found above 140 km (65 km below; Doose et al. 2016,
Icarus 270, abstract at https://ntrs.nasa.gov/citations/20170002309). Colours are illustrative. When a followed moon is
behind its planet the planet is left out and the scale line says so.

Cost (headless Chromium, SwiftShader host, **not a device**), r = 180 px: Titan 39 ms still / 22 moving, Enceladus 31 / 21,
Dione 34 / 20; CPU Sun 34 ms with a fixed frame, 46 ms while its frame turns; seven moon positions 0.1 ms.

## Earth and Moon (task 048)

`Sol.lights` (link `lights=1`, saved in views and films) switches city lights. The Moon card's "As seen from Earth" holds the
camera on the line from Earth's centre (`Sol.from`), so Play shows phases and libration. `Sol.want/ready/drop` load and release one
body's maps. Before this task a zoom re-read every layer at every step (60 reads in 45 steps of Earth); each file is now read once.

## Saturn's rings (task 049, sources read 2026-12-25)

`dist/explorer/sol/saturn-rings.js` (44 KB, generated by `scripts/pack-saturn.py`, loaded before `sol.js` so a film never waits for it).

| Layer | Kind | Source |
|---|---|---|
| Normal optical depth, 10 km bins, 74,400-140,700 km | Measured | Cassini UVIS HSP, beta Centauri behind the rings on 18 Aug 2008, product `UVIS_HSP_2008_231_BETCEN_I_TAU10KM`, data set CO-SR-UVIS-HSP-2/4-OCC-V3.0, https://pds-rings.seti.org/holdings/volumes/COUVIS_8xxx/COUVIS_8001/ ; method Colwell et al. 2010, doi:10.1088/0004-6256/140/6/1569. Quality GOOD, no missing bins, 110-190 nm, star 66.7 degrees above the rings. |
| Colour and relative brightness, sunlit face | Measured, uncalibrated | PIA11142, 26 Nov 2008, Cassini 10 degrees from the plane, phase 28 degrees |
| Colour and relative brightness, unlit face | Measured, uncalibrated | PIA08389, 9 May 2007, 39 degrees above the unlit face |
| Change with Sun and viewing angle | Modelled | Single scattering in a thin slab plus a small diffuse term, anchored to reproduce both photographs at their own geometry |
| Two brightness scales | Chosen | Sunlit B ring at albedo 0.5 (fact sheet 0.4-0.6); both faces equal in the A ring |

Edges in the data against the fact sheet (km; first crossing of the test's level): C inner 74,500-74,660 gradual / 74,658; B inner 92,000 / 91,975;
B outer 117,485 / 117,507; **A inner 122,045 / 122,340, 295 km apart**; Encke 133,427-133,747 / inner 133,410; Keeler
136,488-136,528 / inner 136,487; A outer 136,768 / 136,780; **F ring core 140,205 / 139,826** (it is eccentric and moves). The data is drawn.
The B ring reaches optical depth 9.7; the sheet's 2.5 is older. Such values are near the instrument's limit.

The mosaics have no radius scale; pixel to km was fitted to the optical-depth profile: PIA08389 159 ties, 3 km rms; PIA11142 52 ties,
4 km rms, but few inside the opaque B ring and about 100 km off at the inner A ring. So colour is averaged over 480 km (sunlit) or 80 km
(unlit), 40 km in the B ring; the fine structure comes from the occultation. The profile is one cut at one longitude and date.

Each pixel averages opacity, light and shadow over its own footprint (running sums over radius, one table per frame), so the
Keeler gap dims a coarse pixel instead of flickering. Cost, headless Chromium on SwiftShader, **not a device**, r = 150 px, still: 39-59 ms against
45-81 ms before.
