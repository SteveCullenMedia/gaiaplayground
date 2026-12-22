# Decisions (newest first)

- 2026-12-22 · Star field handedness (040): the 3D field was a mirror image. Star data is right-handed Galactic, so the camera must have right = look x up; `right()` in dist/app.js is the only definition. A planetary system's local frame stays left-handed (x right on the sky from Earth, y north, z away) and is converted only in space-flight.js. Saved keyframes are not migrated: same eye and aim, true sky. Guard: scripts/handedness-test.cjs.
- 2026-12-21 · Limb darkening (012): accepted Claret (2017) TESS quadratic coefficients per star even though 12 of 33 TESS targets fit slightly worse than u=0.54 (worst +5.4% RMS, WASP-8 b); with depth refit per target the worst is +1.3%, so the residual gap is catalog depth or dilution, not the law. Test asserts those bounds. Physically motivated, sourced coefficients beat a tuned constant. Systems/Research chart in observatory.js still uses linear 0.54: follow-up task.

- 2026-12-21 · Stellar obliquity default (review 001 §6.1): drop the seeded random ±32° tilt; spin axis aligned with the orbit normal, captioned "assumed aligned"; measured projected obliquities (λ) from host-params.json applied later. Steve may override.
- 2026-12-21 · Shell conflicts: every Explorer task edits the generated shell patch and the single sw.js cache number. Task 017 makes the shell a source with content-hash versions (review 004 option B) once the in-flight shell edits merge. Coordinator does not hand-resolve conflicts; workers merge the integration branch and repush.

- 2026-12-21 · host-params.json (009) is 1.91 MB raw / 439 KB gzip, over the 400 KB target. Merged as is (not loaded by the app yet). The wiring task splits it into a hosts file and a planets file, both lazy-loaded on first host/planet select (option B), and keeps per-value references and errors. host-params-test runs in tools/check.sh (not orbit-test.mjs, to avoid conflicts with tasks editing it).
- 2026-12-21 · Review 006 finding 2 ("Studio .cjs tests not run") is incorrect: orbit-test.mjs imports all six. Its pixel-repeat point stands and is covered by task 013 goldens.

- 2026-12-21 · Tasks merge into the integration branch `claude/inspiring-hamilton-riohv2`, never `main`, because `main` auto-deploys to production and Steve has not authorized publishing. `tools/merge-task.sh` refuses `main`.
- 2026-12-21 · Wave 1 is six parallel read-only reviews (stellar rendering, science, performance, architecture, UX, Studio) at Steve's request for a complete review; fixes follow in wave 2 from one ranked roadmap. Steve lifted the usability-review hold for review only.
- 2026-12-21 · Gate `tools/check.sh` = syntax + byte-stable `explorer.py` regeneration + orbit-test + studio-test --explorer + full 30M check.mjs (baseline all green at a1ea358 on Node 22).
- 2026-12-21 017: shell is a hand-edited source (byte-identical at switch); versions are content hashes from scripts/stamp-versions.mjs; gate installs test-only DOM deps into a temp dir. Merge queue no longer serialized.
- 2026-12-21 merge-task.sh resolves conflicts confined to stamp-owned files (explorer index.html, sw.js, research/index.html) by merging with hashes masked and re-running stamp-versions; any other conflict still exits 2. Gate still runs after.
- 2026-12-21 Gate: golden suite skip is now a failure unless ALLOW_NO_GOLDEN=1 (028's session reported a silent skip). merge-task.sh masks sw.js's generated <stamp> block too when resolving stamp-only conflicts.
- 2026-12-21 Steve: use measured stellar inclination i* for the 3D spin axis where published (with lambda); folded into task 029 item 0 (cap $9).
- 2026-12-21 Steve: preview deploys on (public by link) for claude/** and task/** branches via pages.yml preview job; escaping atmospheres kept as built; publish to production approved.
- 2026-12-21 12:45 Published c1e135d to production on Steve's explicit go-ahead (main fast-forward, no force).
- 2026-12-21 Steve: rings tilt with the planet (equatorial plane, follows planetFrame); task 034. TRAPPIST-1 faculae not drawn (033 recommendation, default).
- 2026-12-21 15:00 Published 3682451 to production on Steve's go-ahead (main fast-forward).
- 2026-12-21 Steve: Solar System in Systems, 'rendered very highly with all the data we can give it' -> 035 (system, data, looks; cap $12) + 036 (real public-domain spacecraft maps, iPad-sized tiers; Steve's ask covers adding image assets).
