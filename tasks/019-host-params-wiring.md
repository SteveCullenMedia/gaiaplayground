---
id: 019
title: Wire sourced host and planet parameters into StellarClass and the details panels, with evidence badges
status: doing
gate: 4
model: sonnet
effort: high
depends: 009 010
timeout_min: 150
budget_usd: 5
reads: CLAUDE.md sessions/009.md scripts/pack-host-params.py dist/explorer/stellar-class.js docs/design/taxonomy-rules.json docs/design/VISUAL-TAXONOMY.md dist/explorer/space-hud.js dist/explorer/inspector.js dist/explorer/evidence.js
touches: dist/explorer/host-params.json dist/explorer/host-params-hosts.json dist/explorer/host-params-planets.json scripts/pack-host-params.py scripts/host-params-test.cjs dist/explorer/host-params.js dist/explorer/stellar-class.js dist/explorer/space-hud.js dist/explorer/inspector.js dist/explorer/inspector.css dist/explorer/observatory.js dist/explorer/sw.js dist/explorer/index.html scripts/workspace-index.html.patch scripts/host-params-wiring-test.cjs scripts/orbit-test.mjs docs/design/taxonomy-rules.json tests/golden/ sessions/019.md
---
# Use the real stellar data

Task 009 built `dist/explorer/host-params.json` (3,333 hosts, 4,513 planets, NASA Exoplanet Archive + Gaia DR3, `[value, err1, err2, ref]` per value, class hints with `classBasis`; field codes documented in `scripts/pack-host-params.py`; read `sessions/009.md`). It is 1.91 MB raw / 439 KB gzip and not loaded yet. Task 010 built `StellarClass.of(body)` with an optional params lookup designed for this.

1. **Split** (coordinator decision, `docs/DECISIONS.md`): `host-params-hosts.json` and `host-params-planets.json`, produced by `pack-host-params.py` from the same cached query (byte-identical rerun), keeping per-value references and errors; remove the combined file; update `host-params-test.cjs`.
2. `dist/explorer/host-params.js` (global `HostParams`): lazy-loads the hosts file on first host selection and the planets file on first planet selection (never on first paint; first-load budget in `perf-load-test.cjs` must still pass), caches, exposes `HostParams.host(name)` / `planet(name)` and a ready promise. Offline pack: add both files to `sw.js`.
3. **StellarClass:** feed it the params when loaded. Luminosity class from spectral type, else log g (+ Teff for the boundary), never Teff alone; compact objects; multiplicity hints; `vsini` and measured rotation. Also compute log g and luminosity from catalog `rs`/`ms`/`ts` as a fallback proxy (VISUAL-TAXONOMY proposal, stops NN Ser and two sdB hosts from being called O stars). `basis` records which. Re-render when params arrive, without a visual jump mid-interaction (apply at the next idle frame). Map `taxonomy-rules.json` logical `h9.*` names to 009's codes (update the rules file).
4. **Details panels** (star and planet details in Systems/Space and the inspector): show the sourced values with uncertainties and a reference link, each with an evidence badge (Observed / Derived / Model / Illustrative). Spectral type, luminosity class with basis, Teff, log g, radius, mass, luminosity, [Fe/H], age, vsini, rotation period, RUWE and Gaia DR3 source ID (string). Planets: density, equilibrium temperature, insolation, inclination, impact parameter, obliquity where measured. Missing stays "Not measured". Keep the panel compact on iPad (collapsible "Measured values").
5. Projected obliquity λ: expose it via `HostParams` for the renderer; do not change the spin axis here (a later task applies it).

`scripts/host-params-wiring-test.cjs` (registered in `orbit-test.mjs`): lazy load (no request before selection), kap And class IV from spectral type, NN Ser not an O star, TRAPPIST-1 M8 V, a pulsar stays a pulsar, missing values render "Not measured", every displayed value has a reference. Goldens: update only panels you changed, with reasons in the commit.

Merges are serialized by the coordinator: push when done and message the coordinator; if asked, merge the integration branch and repush.

## Rules
No change to photometry, positions, radii used for transits, or orbital timing. Credits: NASA Exoplanet Archive and ESA/Gaia/DPAC lines visible in the panel footer.

## Acceptance
- `tools/check.sh` prints `CHECK_OK`; `sessions/019.md` starts `Status: completed` with sizes and coverage.
