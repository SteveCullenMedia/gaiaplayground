---
id: 007
title: Design spec: science-sourced visual taxonomy for every class of star and planet
status: doing
gate: 1
model: opus
effort: high
depends: -
timeout_min: 150
budget_usd: 8
reads: CLAUDE.md dist/explorer/tours.js dist/explorer/planet-physics.js dist/explorer/evidence.js dist/explorer/planet-art.js
touches: docs/design/VISUAL-TAXONOMY.md docs/design/taxonomy-rules.json sessions/007.md
---
# The visual taxonomy (the spec the GPU renderer and art tasks will build from)

Steve (Dec 21): "I want all the types of stars represented with anything unique that they may have and that we know about. And the systems that host planets, I want the planets rendered like anything. If we know anything about them, add that to the rendering. A hot Jupiter will be burning off its atmosphere, so let's visualize that. Anything else that might be an interesting visualization." Goal: as close to photorealistic as the science allows, with every effect honestly labelled.

Write `docs/design/VISUAL-TAXONOMY.md`. For each class give: what it looks like and how it moves (surface, limb, colour, corona/wind/disk, time scales), which parts are **observed** (with primary source DOI/URL), **inferred** from models, or **illustrative**; the catalog evidence that triggers the class (which fields, thresholds, and what is NOT enough, e.g. Teff alone never sets luminosity class); the default exaggeration for visibility and how it is disclosed; and one or two real showcase targets present in `dist/hosts7.json` / `dist/planets.json` (or nearby bright stars) to check it on.

Stars, at least: O and early B (winds, macroturbulence), Be (decretion disk), rapid rotators with interferometric shapes (Roche oblateness + gravity darkening: Altair, Vega, Regulus, kap And; Espinosa Lara & Rieutord 2011), Ap/Bp chemically peculiar spots, delta Scuti / gamma Dor / beta Cep / SPB pulsators, A/F (thin convection), solar-type G/K (granulation, sunspots, faculae, coronal loops, flares), active M dwarfs (big spots, frequent flares: TRAPPIST-1, Proxima), brown dwarfs (banded clouds), T Tauri / young stars with disks, subgiants, red giants and red clump (giant granulation, Schwarzschild 1975), AGB and red supergiants (few huge convection cells, Betelgeuse, eso1741), blue supergiants, Wolf-Rayet, white dwarfs, neutron stars/pulsars (as markers), eclipsing and contact binaries, evolved hosts.
Planets, at least: hot and ultra-hot Jupiters (day-night contrast, hotspot offset, thermal dissociation, escaping H/He outflows with observed cases like HD 209458 b, HD 189733 b, WASP-107 b, WASP-69 b, GJ 436 b, and the tidal Roche-lobe shape of WASP-12 b), inflated/puffy planets, warm and cold giants (bands, storms, rings), sub-Neptunes and super-Earths (radius valley; hazes vs water worlds as competing hypotheses), lava worlds (55 Cnc e, K2-141 b), disintegrating rocky planets with dust tails (KIC 12557548 b, K2-22 b), tidally locked temperate worlds (terminator, eyeball as hypothesis), eccentric heating flashes (HD 80606 b), circumbinary planets, debris disks, aurorae and magnetospheres (hypothesis only), moons and rings (hypothetical unless observed).

Also write `docs/design/taxonomy-rules.json`: machine-readable rules `{class, kind: star|planet, requires: [field conditions], evidence: observed|inferred|illustrative, effects: [...], sources: [...]}` naming the fields available today (`hosts7.json` has name, d, p, temp; `planets.json` has a, period, r, mass, via, e, temp, flux, rs, ms, ts, discovery, method, estimated) and the fields task 009 is adding (spectral type, logg, luminosity, vsini, Gaia DR3 parameters, variability and binarity flags). Mark rules that need 009 data.

Finally: compare with what `tours.js`, `planet-physics.js`, `planet-art.js` and `evidence.js` do now (keep / change / add), and a prioritised build order for the GPU renderer (task 008) and art tasks.

## Acceptance
- Every physical claim has a primary source. Every effect has an evidence level.
- `taxonomy-rules.json` parses (`node -e "JSON.parse(require('fs').readFileSync('docs/design/taxonomy-rules.json'))"`).
- `FAST=1 tools/check.sh` prints `CHECK_OK`; `sessions/007.md` starts `Status: completed`.
