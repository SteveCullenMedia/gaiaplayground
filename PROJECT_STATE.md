# Project state · Gaia Explorer (coordinator)

Updated 2026-12-21. Integration branch `claude/inspiring-hamilton-riohv2`. Production = `main` a1ea358, byte-identical to the live site; last deploy run succeeded. Do not push `main` without Steve's explicit go-ahead.

## Now
Wave 1: six parallel read-only review sessions (tasks 001-006). Each pushes `task/NNN-slug` with `docs/reviews/NNN-*.md` and `sessions/NNN.md`. Started 06:58 UTC Dec 21.
001 session_01QN8A2bgoS9DbkP19o4BCGp · 002 session_01QN8A2eokDp8geFVbiyThKh · 003 session_01QN8A2drC36p2Z32AYr2Mmm · 004 session_01QN8A2bUE8d8EaemvesnLCm · 005 session_01QN8A2eJyrEGzY4woYdpNv7 · 006 session_01QN8A2cm89uV9WZCH99hDZf

Wave 1b (started 07:10 UTC, Steve asked for maximum parallelism and the photoreal push): 007 taxonomy spec session_01QN8A2aoBPG4bEvMzhNw88q · 008 GPU star renderer session_01QN8A2aVeSB3YVJ9PP56igx · 009 host parameters session_01QN8A2aRj2xbfzxgaAQRyqo. At 009 merge: register scripts/host-params-test.cjs in orbit-test.mjs.

Merged: 005 UX review, 002 science review (07:15 UTC).
Wave 2 fixes (started 07:17): 010 StellarClass session_01QN8A2dMjGTyirNUxX3fHWh · 011 UX quick session_01QN8A2cTyHjCPjdTwz7P89e · 012 transit geometry session_01QN8A2br43a2yud3m96psdE. 008/010/011/012 all bump sw.js and the shell patch: expect small conflicts; the second to merge merges the integration branch in.

Merged: 004 architecture, 003 performance (07:30).
Wave 3 (07:22): 013 golden tests session_01QN8A2dezLNJRXoBfoBvBpt · 014 first load + export session_01QN8A2e7kuf5Rag9iKokrAt. At 014 merge: add scripts/perf-load-test.cjs to tools/check.sh.

## Queued (write briefs when inputs land)
- 010 GPU planets on the 008 foundation (needs 008 + 007).
- 011 Star classes on GPU: rapid-rotator Roche shapes, giants/supergiant convection, M-dwarf flares, Be disks... (needs 008 + 007 + 009).
- 012 Planet effects: escaping atmospheres for observed cases first, day-night/hotspots, lava worlds, dust tails, Roche-distorted WASP-12 b (needs 007 + 010).
- 013 Wire host-params.json into the app with evidence badges (needs 009).
- 014 UX structure from 005: target spine across workspaces (A), Systems rail tabs (#4), naming (#3), Research honest observer setup (#6), accessibility landmarks (#10). Wait for 004 architecture review (shared observatory code). Default for hypothetical effects: shown with an Observed / Inferred / Illustrative badge, plus an "observed only" switch.

## Next
1. As each review finishes: read `sessions/NNN.md` and the report summary, merge with `tools/merge-task.sh NNN-slug`.
2. When all six are in: write `docs/reviews/ROADMAP.md` (one ranked list, duplicates merged, measured vs hypothesis kept), send Steve the assessment and the three top improvements, propose wave 2 fix briefs (start with the highest-impact confirmed low-risk stellar fix + regression test).
3. Decisions for Steve go as options with a recommendation.

## Budget (estimates; cloud session costs are not reported back)
Wave 1 caps: 001 $8 · 002 $8 · 003 $8 · 004 $8 · 005 $5 · 006 $4 = $41 est. Wave 1b: 007 $8 · 008 $8 · 009 $5 = $21 est. Wave 2: 010 $8 · 011 $3 · 012 $8. Wave 3: 013 $3 · 014 $3. Wave 4: 015 $8. 016 $6 · 018 $5. 019 $5 · 020 $8. 020 +$2. 020 +$2. 017 $6 · 021 $5 · 022 $4 · 023 $4 · 024 $4. 025 $8. 026 $6. 027 $5 · 028 $4. 030 $7 · 031 $7 · 029 $8. 029 +$1 · 032 $6. Running total $196 est (actuals so far: 019 $4.16, 020 $7.63).

## Next coordinator prompt
`You are the coordinator for Gaia Explorer. Read docs/COORDINATOR.md and PROJECT_STATE.md, then continue from "Next". Do not read docs/LOG.md or old handoffs unless the handbook tells you to.`

Merged: 006 Studio review, 009 host parameters (07:30).

Merged: 008 GPU star renderer (?gl=1), 007 visual taxonomy (07:40). 011 conflicted with 008 in the shell patch: sent back to its worker to merge and repush.
Wave 4 (07:34): 015 session_01QN8A2asTqpRBFvMMK7CMUV GPU planets + hot-Jupiter day-night/offset + tidal shape.
Next graphics after 010 merges: GPU star classes per VISUAL-TAXONOMY §4 items 3,4,6,7 (Roche shapes + ELR gravity darkening for interferometric stars, M-dwarf flares, compact objects, pulsators; granulation scale by log g). Then planet effects (escaping atmospheres observed-first, dust tails, eccentric flash), disks, binaries.
007 found: tours.js TRAPPIST-1 flare DOI resolves to Allen 2026 JWST programme (check); eso1741 is pi1 Gru not Betelgeuse; map taxonomy-rules h9.* names to 009 codes in the wiring task.

Merged: 001 stellar review (07:45): ROOT CAUSES CONFIRMED. Spin axis lies in the orbital plane in Systems/tours/flybys (90°), stars spin backwards in Space and the transit view, TRAPPIST-1 jets screen-fixed. DOMException = 0x0 backdrop canvas in drawImage; a1ea358's size guard is the real fix (11-min soak clean).
Merged 011 UX (07:50), 010 StellarClass (07:52), 014 first load (07:56; perf-load-test in gate). 018 Studio trust running session_01QN8A2bqVpCdvhuooAYYpEw. 012 transit geometry (08:02). 015 GPU planets (08:10). Running since 08:11: 019 host-params wiring session_01QN8A2chcKyuNivaYETBLbn, 020 GPU star classes session_01QN8A2auXNt8AkwYwVdER7H. 013 golden suite (08:25; 4 baselines changed, all from 011; 010 and 015 zero pixel change on default path). 016 spin fix (08:40; goldens kap And star 5.5%, WASP-12 orbit 1.1%, star disk only). 018 Studio trust (08:52; goldens studio-frame 0.6%, studio-ui 0.1%: provenance tag). 019 host-params wiring (09:07; no golden changes; Studio awaits HostParams.settle, delayed=preloaded film hash test). 020 GPU star classes (09:27; 5 new ?gl=1 goldens, no existing changed). 017 shell source MERGED 09:55 at 646e2d7 (shell is a source; stamp-versions + shell-drift in gate; DOM harnesses now run; merges no longer need serializing: merge integration + rerun stamp-versions). 021 MERGED 10:20 (studio-params-test failed once, passed on rerun: flaky -> 026). 023 MERGED 10:30 (golden systems-trappist1-star-gl 4.2%: measured lambda). 024 MERGED 10:45 (one ExplorerURL module; no golden change). 025 escaping atmospheres MERGED 11:06 at acebed9 (14 planets with measured outflows, 3 new goldens, 3 changed; cost over +25% target in SwiftShader -> Steve: accept after iPad check recommended). 028 honest observer MERGED 11:20 at 5571e76 (golden research-plan 0.7%: 'sample site'). PUBLISHED to production 12:45 (Steve approved): main fast-forwarded a1ea358 -> c1e135d (tasks 001-028 incl 026); Actions run 50802227046 success; live explorer/index.html, sw.js, star-gl.js, escape-gl.js, studio.js, index.html, app.js byte-identical to c1e135d. Previews ON: https://claude-inspiring-hamilton-ri.gaia-playground.pages.dev/explorer/ (integration), task/** branches get their own. 032 PLANET ORIENTATION BUG (Steve, live: planets don't tilt with camera) RUNNING session_01QN8A2epUNq3Yp9XvupkaHh ($6). 030 disks: values verified; merge CONFLICT in tours.js with 031 hook -> worker re-merging. 031 binaries MERGED 13:08 at 069422a. 029 partial accepted, re-scoped to i* + AU Mic spots (remainder -> 033). 029 magnetic activity + measured i* RUNNING session_01QN8A2bgnBtfeBnu8XYteXx ($9). 031 binaries done, re-merging after 026. 026 film determinism MERGED 12:28 at def00b6; was DONE 11:57 (root cause: Documentary.scene cached limb law from whichever of grid/catalog loaded first; fixed + 10x green); merge conflicted on 2 goldens also rebaselined by 027 -> sent back to regenerate on merged tree. 030 disks RUNNING session_01QN8A2ayy2AjK5Ke3D1XhCg ($7); 031 binaries RUNNING session_01QN8A2bxAQKVDsbCYUsrAPL ($7); 029 magnetic activity briefed, starts after 026 merges ($8). Steve said YES (12:20) to measured i*: in 029 item 0. 027 target spine MERGED 11:37 at 5e29cbe (13 goldens rebaselined, coordinator checked two: diffs only in header strip y<24). Was: 027 target spine + one vocabulary RUNNING session_01QN8A2btgJkR8mqpYytkGUK ($5); 028 honest observer (Research) RUNNING session_01QN8A2anvVrPpmJte84piRM ($4). 026 film determinism + one lambda source + P_rot spin RUNNING session_01QN8A2dhSBZ3XwC7icJd45i ($6). 022 science panels MERGED 10:10 at 37203a4 (golden systems-wasp12b-transit 0.65%: Claret law). 025 escaping atmospheres + dust tails RUNNING session_01QN8A2ddhwdazLzrnhwtmp7 ($8, 10:12). RUNNING (09:28): 017 shell source + stamp-versions + DOM tests in gate session_01QN8A2ey1asQ9EZcSDt4QMA ($6); parallel wave, no shell/sw/?v= edits, merge after 017 then stamp: 021 StarGL quality tiers + HostParams inputs session_01QN8A2eBcbGe1GVtcpymPhx ($5), 022 one limb-darkening law + planet evidence notes session_01QN8A2f5AAaEWywFW32UKKc ($4), 023 Space spin axis + measured lambda session_01QN8A2bBRqdGpLuF8rykWv1 ($4), 024 one URL parser session_01QN8A2amTSPF9AHAoZamR51 ($4). OLD QUEUE NOTES: (016, 018, 019, 020 done) spin fix (update goldens) -> 018 done (Studio trust; stand by) -> 019 (host data; fixing Studio wait for params first) -> 020 (GPU star classes done: Roche+ELR kap And/KELT-9/WASP-189, log g granulation, no polar pinch, flares at published rates, Vida+2017 citation, WASP-33 pulsation; cost r=300 15.7->61 ms SwiftShader, +$2 cap for merge + ?gl=1 goldens) -> start 017. Note: confirm in target-spine task that Systems->Earth carrying the host star and clearing the Moon track is intended (013 changed a harness assertion). to rebase (add light-4k.jpg, count-thumb.jpg to sw.js) -> then 012 -> then 015 (GPU planets done: HD 189733 b 16° hotspot, 55 Cnc e 41°, WASP-12 b tidal ellipsoid +11%, ultra-hot clear daysides; panels do not show the new evidence notes yet: follow-up) -> then start 016 + Studio trust; 017 after 016. 012 done otherwise: one shared transit geometry, Claret 2017 limb darkening (see DECISIONS); follow-up: observatory.js chart still linear u=0.54.
016 running session_01QN8A2cjsztBLnFtrLDtQE5 (07:53). Briefs ready: 016 spin orientation fix (start when 010 merged; obliquity default: aligned + caption, measured λ later). 017 shell as source + content-hash versions (start when 010, 011, 014, 016 merged; ends the shell conflicts).

## Queued follow-ups
- From 027: chip hidden in Sky scene; phone chip ~150 px truncated; 'Observe from Sirius' (Explore) reuses Observe verb; nav-test mock DOM gaps. Chip says 'K-type host' (Teff band), not dwarf: tell Steve.
- From 028: no 'next observable window' link on blocked pinned target; Practice mode + some Research tabs UTC-only; restored plan can keep old date after site change in another tab; Intl shortOffset in Safari unverified.
- From 025: phase not passed in tours/observatory/space-orbits/documentary (dust forward scattering only in planet-scene); Inspector footer says effects GPU-only (wrong: CPU too); observatory 'Illustrative gas' label for 'possible' planets that draw nothing; WASP-76 b story without FLOWS entry; KOI-2700 b not in catalog; no foreshortening of projected angles; dust-planet catalog radii not solid-body.
- From 024: HD 15082 alias needs alias data (Steve's yes for data edit) or cited table; free Sky/Space camera not in URL; other URL readers in observatory.js:434, library.js:206, studio.js:10, star-gl.js:29, research.js:28; observatory search unknown name still toasts + jumps to TRAPPIST-1.
- From 023: archive lacks lambda method (RM vs DT); Systems lambda azimuth arbitrary (only magnitude physical).
- From 022 (done 09:50, re-merging after 017): Studio film built before the Claret grid loads still uses u=0.54 (determinism: await grid like HostParams.settle) [priority]; Showman & Guillot 2002 credit unlinked/unverified; planet-gl 'inferred' notes shown as Derived (check wording); Systems/Space HUD don't show evidence notes; Research chart limb law unchecked; uncited notes hidden (tidal lock/false colour, 55 Cnc e atmosphere prose) need citations.
- From 021 (done 09:43, awaiting 017): measured P_rot cannot drive visible spin without tours.js change (overlays share photosphere.spin); Studio quality detection uses #studio visibility, needs explicit hook in studio.js; Playground studio.js with ?gl=1 unchecked. SwiftShader TRAPPIST-1 high/med/low ms: r150 11.6/6.2/2.5, r300 42.8/23.6/8.6, r600 117/87/30.
- Space view: spin axis at world +Y, 30° off kap And's ephemeris orbit normal (space-orbits.js) (016).
- Polar pinch in equirectangular granulation (visible on TRAPPIST-1 after 016): fix in the GPU star-class task with 3D/sphere-sampled noise.
- Systems/Research chart still linear u=0.54 (observatory.js) (012).
- GPU quality knob (star-gl.js only): uniform-gated 27-cell Worley vs 8-cell half-frequency; interactive EMA picks, export forces full. Baseline r=300 CPU 8.8 / GPU 61.2 ms SwiftShader. Sonnet/Opus small.
- 020 not wired (values unverified): AU Mic, YZ Cet, Altair, Vega, Regulus, HR 8799 period, KOI-13 omega/i.
- Planet panels should show 015's evidence `visual` notes.
- library.js: reopening a v-less saved project then leaving can create an extra "Draft ·" copy (018).
- Studio without AAC: silent MP4 + WAV of equal length (018). Safari 26 has AudioEncoder; confirm on device.

## Queued from 006/009
- Studio trust: offline export with soundtrack (no wall-clock live fallback), always-on provenance tag + closing source card, TESS film NASA archive credit, undo/autosave/versioned projects (006). Depends 011 (studio.js).
- Wire host-params into StellarClass: split hosts/planets files, lazy load, sw.js, evidence badges (009 + 010). Depends 010.

## Queued from 003/004 (write briefs when inputs land)
- 015 URL correctness: canonical address bar after deep link, case-insensitive ?system=, one URL parser (004 #2-#4). Depends 011 (workspace.js, navigation.js).
- Cache busting: DONE in 017. Left: Playground index.html lacks ?v= on geometry.js/photometry.js; code-built URLs (app.js decode.js?v=6) unstamped; SW 3.5 s timeout tested headless only.
- 017 Preview deploys per branch + manual production promotion (004 section 7). NEEDS STEVE'S YES: preview URLs are public.
- iPad tier memory guard (003 #1, #3): waits for Steve's device checklist (003 report section 3a).
