---
id: 035
title: Our Solar System as a Systems target (Sol), with real positions and real physical data
status: todo
gate: 3
model: opus
effort: high
depends: 032 034
budget_usd: 12
reads: CLAUDE.md sessions/029.md sessions/030.md sessions/032.md sessions/034.md dist/explorer/astro.js dist/explorer/earth.js dist/explorer/observatory.js dist/explorer/tours.js dist/explorer/navigation.js dist/explorer/host-params.js dist/explorer/planet-art.js dist/explorer/planet-gl.js dist/explorer/star-gl.js dist/explorer/rings.js
touches: dist/explorer/sol.js dist/explorer/observatory.js dist/explorer/tours.js dist/explorer/navigation.js dist/explorer/planet-art.js dist/explorer/planet-gl.js dist/explorer/rings.js dist/explorer/evidence.js dist/explorer/index.html dist/explorer/sw.js scripts/sol-test.cjs scripts/orbit-test.mjs tests/golden/ docs/design/SOL.md sessions/035.md
---
# Steve: "Shouldn't we have Earth's or Sol's solar system in here as well?"

Today the Sun is only the Space view's origin and the planets are tracked dots in the Earth sky view (earth.js, via the bundled Astronomy Engine `astro.js`). There is no Sol in Systems. Add it as a first-class system, the reference every exoplanet system is compared against.

1. **Sol in Systems** (search "Sun", "Sol", "Solar System", "Earth"; a "Solar System" entry in the target spine; `?system=sol`): the Sun plus Mercury–Neptune, with positions and orbits for the current time from `astro.js` (already shipped; no new dependency), so a planet is where it really is today. Pluto optional, labelled dwarf planet. Time controls run the real ephemeris.
2. **Real physical data with sources** (NASA Planetary Fact Sheet, https://nssdc.gsfc.nasa.gov/planetary/factsheet/, read today, cite the page; IAU WGCCRE 2015 rotation elements, doi:10.1007/s10569-017-9805-5, for pole directions and rotation): radius, mass, rotation period, axial tilt (Uranus 98°, Venus retrograde), so each planet's spin axis is its real pole (not 032's assumed-aligned default) and the caption says "measured". Major moons optional (the Moon, Galilean moons) if cheap.
3. **Steve, Dec 21, 2026: "our solar system should be rendered very highly and with all the data that we can give it, and it should look great... make it look amazing and use as much real data as we can."** Quality bar: the best-looking scenes in the app. **Looks driven by what is known:** Sun through StarGL as a G2V star (granulation, spots and faculae at an illustrative solar-cycle level unless you use a cited current sunspot number); Jupiter bands and Great Red Spot, Saturn's rings with the measured ring radii (C/B/A rings, Cassini Division) in its equatorial plane via 034's rings.js, Uranus/Neptune rings faint, Earth with oceans/clouds/ice, Mars with caps, Venus cloud deck. Real spacecraft surface maps come from task 036 (running in parallel) through `SolMaps.get(body, size)` (it returns null until a map exists): use the map when present (Earth day/night/clouds/specular, Moon, Mars, Mercury, Venus radar/clouds, Jupiter, Saturn and its rings' radial brightness profile, the Galilean moons, Uranus, Neptune), with a procedural fallback, and show each map's credit in the Inspector. Lighting: real Sun direction, Earth night-side city lights, atmosphere limb scattering (Earth blue, Mars dust, Titan haze if moons are in), Saturn ring shadows on the planet and planet shadow on the rings. Jupiter/Saturn cloud features rotate at their measured System III / band rates.
4. **Compare:** from any exoplanet system, a "Compare with the Solar System" overlay draws Sol's orbits (Mercury–Jupiter, or the habitable-zone band) to the same scale; size comparison of a planet against Earth and Jupiter in the Inspector.
5. Do not change photometry, catalog data, or Playground. Transit view for Sol: only if cheap (Earth transiting the Sun seen from afar is a nice touch: use the real Earth/Sun radii; label it).
6. Tests: ephemeris positions match astro.js directly for 3 dates; poles/tilts match the cited tables; compare overlay scale exact; 2–3 goldens (Sol overview, Saturn close-up, compare overlay), deterministic for a fixed time. Measure ms in SwiftShader, labelled not device.

Edit shells directly, then `node scripts/stamp-versions.mjs`; merge the integration branch and re-stamp before your final push. Every number from a source must be read from that source today, never from memory.
