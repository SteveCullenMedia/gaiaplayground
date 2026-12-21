---
id: 009
title: Data: pack sourced stellar and planetary parameters for hosts (class-aware rendering input)
status: doing
gate: 1
model: sonnet
effort: high
depends: -
timeout_min: 120
budget_usd: 5
reads: CLAUDE.md scripts/pack-planets.py scripts/pack-research.py scripts/pack-fields.py README.md
touches: scripts/pack-host-params.py scripts/host-params-test.cjs dist/explorer/host-params.json sessions/009.md
---
# Host and planet parameters with provenance

Today `dist/hosts7.json` (3,333 hosts) carries only name, distance, position and `temp`; `dist/planets.json` (4,520 planets) carries a, period, r, mass, e, temp, flux, rs, ms, ts. The renderer therefore picks star appearance from temperature alone, which cannot establish luminosity class. Build a **new, separate** data file the renderer can use. Do not modify `hosts7.json`, `planets.json` or any existing catalog.

Write `scripts/pack-host-params.py` (Python 3 stdlib only, like the other pack scripts) that queries:
- NASA Exoplanet Archive TAP (`https://exoplanetarchive.ipac.caltech.edu/TAP/sync`, tables `pscomppars` and `ps`): per host `st_spectype`, `st_teff`, `st_logg`, `st_rad`, `st_mass`, `st_lum`, `st_met`, `st_age`, `st_vsin`, `st_rotp`, `sy_snum` (stars in system), `gaia_id`, each with the reference (`*_reflink`) and uncertainties where the table has them; per planet `pl_dens`, `pl_eqt`, `pl_insol`, `pl_orbincl`, `pl_trandep`, `pl_ratror`, `pl_imppar`, `pl_projobliq`/`pl_trueobliq`, `pl_tsystemref` only if useful, plus references.
- ESA Gaia DR3 TAP (`https://gea.esac.esa.int/tap-server/tap/sync`) by `gaia_id` source IDs: `astrophysical_parameters` (teff/logg/radius/lum FLAME and GSP-Phot, `spectraltype_esphs`, `classprob_dsc_combmod_star`/`whitedwarf`/`binarystar`), `vbroad` from `gaia_source`, `ruwe`, `non_single_star`, `phot_variable_flag` and `vari_classifier_result.best_class_name`. Keep unsigned 64-bit IDs as strings.

Output `dist/explorer/host-params.json`: compact, keyed by the exact host / planet names used in `hosts7.json` / `planets.json`; short field codes documented at the top of the script; a `meta` block with query text, UTC date, table names and the credit lines (NASA Exoplanet Archive, ESA/Gaia/DPAC). Missing stays missing (no zeros, no invented values). Record per value which source it came from. Target under 400 KB raw; report gzip size.

Add a derived, clearly labelled `class` hint per host only where evidence supports it (e.g. luminosity class from spectral type string, or logg + Teff with stated thresholds; compact objects; multiplicity) and a `classBasis` string saying why. Never derive luminosity class from Teff alone.

`scripts/host-params-test.cjs` (Node, no deps): every key matches a name in hosts7/planets, IDs are strings, no NaN, counts per field, spot-checks (kap And: B9IV with high vsini; TRAPPIST-1: M8V; WASP-12: logg ~4.2). Do not register it in `scripts/orbit-test.mjs` (task 008 is editing that file); the coordinator registers it at merge.

If a service is unreachable, retry with backoff and finish with whatever source works, marking the gap. Do not wire the file into the app or `sw.js` (a later task does that).

## Acceptance
- `python3 scripts/pack-host-params.py` regenerates the file reproducibly from the archives (note date drift).
- `node scripts/host-params-test.cjs` passes; `tools/check.sh` prints `CHECK_OK`.
- `sessions/009.md` starts `Status: completed` with coverage counts per field.
