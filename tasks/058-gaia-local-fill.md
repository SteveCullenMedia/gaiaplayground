---
id: 058
title: Fetch the ~20k missing nearby Gaia stars and repack the local sample
status: queued
gate: 3
model: sonnet
effort: high
depends: 046
budget_usd: 6
reads: CLAUDE.md PROJECT_STATE.md docs/design/SOL.md docs/reviews/051-usability.md
touches: dist/local6/ scripts/pack-local6.py scripts/fetch-gaia-*.py docs/design/ dist/explorer/sw.js dist/explorer/index.html scripts/ tests/golden/ sessions/058.md
---
# Fetch the ~20k missing nearby Gaia stars and repack the local sample (Steve approved Dec 26)
Task 046 found the local 150K ball bulges to 463 ly because about 20,000 nearby Gaia DR3 stars are missing from the sample (sessions/046.md). Fetch them from the ESA Gaia archive TAP service (gea.esac.esa.int, gaiadr3.gaia_source; cite doi:10.1051/0004-6361/202243940 and the archive), with the same columns and quality cuts the sample uses, merge without duplicates, and repack dist/local6/ so the local star field is a proper sphere at its stated radius. If the archive host is blocked by the network, stop and report which host (do not use a mirror without saying). Measure and state bytes added and first-load change. Keep the 046 handedness/gap tests passing.
