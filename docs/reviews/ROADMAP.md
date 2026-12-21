# Gaia Explorer roadmap after the wave-1 review

Coordinator synthesis of reviews 001–006 plus the visual taxonomy (007). Written 2026-12-21 08:00 UTC. Evidence tags as in the reviews: MEASURED (reproduced, command in the report), CODE (read, not run), HYPOTHESIS. Every number below is from Node 22 or headless Chromium with software WebGL. **Nothing here has been checked on an iPad, a Mac or Safari.**

## The honest assessment

**Keep.**
- The science core is sound. Review 002 checked the limb-darkened transit integral, G−V, the BJD-TDB clock and the separation of artwork from data, and all four were correct.
- Saved-data hygiene and graceful degradation are better than most commercial apps (004).
- Offline Studio export is pixel-repeatable (006, 144/144 frames).
- No memory leaks across view switches (003).
- No rewrite of the app architecture or a bundler is needed (004).

**Fix.**
1. **Stars were oriented wrong** (001, MEASURED).
   - In Systems, tours and flybys the spin axis lay in the orbital plane, a 90° error.
   - In Space and the transit view stars spun backwards.
   - A test asserted the wrong behaviour.
2. **The checks could not see the screen** (004, MEASURED). A hidden nav, inverted colours and broken shaders all passed.
3. **Science labels were inconsistent** (002). Problems found:
   - pulsars drawn as Suns;
   - white dwarfs looked different depending on the view;
   - one limb-darkening value for every star;
   - two different transit durations for the same planet (up to 9 %);
   - kap And was the only rapid rotator.
4. **The three workspaces keep the target but do not feel connected** (005). Problems found:
   - two-tap save;
   - Studio ignoring the carried target;
   - five names for "make a film";
   - a Systems rail two to three screens tall.
5. **iPad memory is the biggest unknown** (003). The 30M tier needs about 842 MB of GPU buffers plus about 450 MB of renderer memory in Chromium, probably over the iPad Safari tab limit.
6. **Visual ceiling** (003, 007). CPU surfaces are capped at 384 px for stars and 256 px for planets and upscaled about 2.7x in close-ups. The GPU path is for quality, not speed: CPU surfaces only cost about 5 ms.

**What I changed my mind on.** I expected the GPU move to be a speed win. Review 003 measured the CPU cost as small. The case for the GPU renderer is resolution, Roche shapes, per-class effects and film quality. That is why it is behind a flag and at parity before any new visuals ship.

## Status of every finding

| Finding | Source | Task | State |
|---|---|---|---|
| Spin axis 90° off, retrograde spin, screen-fixed jets | 001 | 016 | **merged** |
| DOMException returning to Sky | 001 | — | root cause confirmed (0×0 canvas); a1ea358 guard is the fix; 11-min soak clean. No action. |
| Single star classifier, unknown temperature stays unknown, cited rapid rotators, pulsars and white dwarfs | 002 | 010 | **merged** |
| One transit geometry; Claret (2017) limb darkening | 002 | 012 | **merged** |
| Systems/Research chart still uses linear u=0.54 | 012 | — | queued |
| Golden-image and CSS smoke tests; repaired DOM harnesses | 004 | 013 | **merged** |
| One-tap save, target-first Studio, clipped units, first-run card, search, touch targets | 005 | 011 | **merged** |
| First load 20.2 MB to 6.3 MB; export pacing | 003 | 014 | **merged** |
| Export with sound is not repeatable; provenance tag; credits; autosave; undo; versioned projects | 006 | 018 | running |
| Shell patch and cache-version conflicts; 7 scripts without `?v=`; SW timeout | 004, 003 | 017 | briefed; after 016 |
| Deep links rewrite to `?scene=systems`; case-sensitive `?system=`; four URL parsers | 004 | — | queued (URL correctness) |
| GPU star renderer at parity, `?gl=1` | — | 008 | **merged** |
| GPU planets; HD 189733 b and 55 Cnc e hot spots; WASP-12 b tidal ellipsoid; ultra-hot daysides | 007 | 015 | **merged** (`?gl=1`) |
| Sourced host and planet parameters (3,333 hosts, 4,513 planets) | — | 009 | **merged**, not yet wired in |
| Target spine across workspaces, Systems rail tabs, naming, honest observer setup, accessibility landmarks | 005 | — | queued after 017 |
| iPad tier memory guard; streamed export blobs; settle-frame hitch | 003 | — | waits for Steve's device checklist (003 §3a) |

## The three most valuable next improvements

### 1. Stars and planets that are right, then rich
- **User impact.**
  - Every star turns the right way, with an axis grounded in evidence.
  - Each class looks and moves differently: Roche-flattened, gravity-darkened rapid rotators (Vega, Altair, kap And); giants with huge convection cells; flaring M dwarfs; white dwarfs and pulsar markers; pulsators.
  - Planets show what is known: hot spots, tidal shapes, escaping atmospheres (observed cases first), dust tails.
- **Evidence.** 001 measured the orientation errors. 007 lists 41 rules with about 125 resolved sources. 009 provides log g, vsini, spectral type and Gaia DR3 parameters.
- **Tasks.**
  - 016 spin fix (running).
  - GPU star classes, per taxonomy §4 items 3, 4, 6 and 7.
  - Wire `host-params.json`: split, lazy load, map h9 field names to 009 codes, evidence badges.
  - Planet effects.
- **Effort.** About 4 tasks.
- **Risk.**
  - The cost of the GPU-to-2D copy on Safari is unknown (008).
  - Every new effect must keep photometry, radii, positions and timing unchanged.
- **Acceptance test.**
  - Numeric probes: spin axis parallel to the orbit normal and prograde in every view.
  - Golden `?gl=1` close-ups for kap And, KELT-9, TRAPPIST-1, Betelgeuse-class giants, WASP-12 b and HD 189733 b.
  - Every visual effect has an evidence chip and a DOI.

### 2. One target, three workspaces
- **User impact.** Pick a star once. Explore, Research and Studio all open on it, keep camera and context, and make its film first. Films carry their provenance and credits even with titles off. Projects never get lost.
- **Evidence.**
  - 005 measured continuity as working but disjointed: Save takes two taps, Studio leads with a generic tour, five names for one action.
  - 006 measured export drifting with sound and labels vanishing.
  - 004 measured deep links rewriting the URL.
- **Tasks.** 011 (merged), 018 (running), URL correctness, target spine with rail tabs and naming.
- **Effort.** About 3 tasks.
- **Risk.** The Systems rail is shared with Playground's observatory code.
- **Acceptance test.** Playwright, fresh load:
  1. Search HD 189733 b, open Systems.
  2. Research shows the same planet and transit cycle.
  3. In Studio the first button is "Film HD 189733 b"; one tap saves.
  4. Reload and Back restore each step.
  5. A shared URL reopens the same system.
  6. Export twice with sound: identical frame hashes; the provenance tag is visible with Titles off.

### 3. Ship safely and test on real devices
- **User impact.** Steve can try every change on his iPad before production. Users never get stale scripts. Visual regressions fail the checks.
- **Evidence.**
  - 004: mutations passed the gate; production caches JS for 4 hours; 7 scripts lack `?v=`; `main` deploys on every push.
  - 003: all device numbers are unknown.
- **Tasks.**
  - 013 goldens (running).
  - 017 shell source with content-hash versions.
  - Preview deploys per branch plus manual production promotion. This needs Steve's yes, because Cloudflare preview URLs are public by link.
  - Steve's device checklist.
- **Effort.** 2 tasks plus 30 minutes of Steve's time on the iPad.
- **Risk.** Preview links are public. The 30M tier may need gating on iPad.
- **Acceptance test.**
  - Each 004 mutation fails `tools/check.sh`.
  - Changing any script changes its `?v=` and the cache name.
  - A pushed branch produces a preview URL; production changes only on manual promotion.
  - The iPad checklist records peak memory for each tier.

## Decisions waiting on Steve
1. **Preview deploys.** Recommended: yes. Preview URLs are public to anyone with the link.
2. **Run the iPad and Mac checklist** in `docs/reviews/003-performance.md` §3a. Needed for the tier guard and to judge the GPU copy cost.
3. **Obliquity default.** Defaults already chosen and logged in `docs/DECISIONS.md`; override if wanted:
   - aligned, with the caption "assumed aligned";
   - measured λ later;
   - hypothetical effects shown with Observed / Inferred / Illustrative badges and an "observed only" switch.
4. **When to publish.** The integration branch has many improvements. Recommended: after 016, 013 and 017 land and Steve has seen `?gl=1` on his iPad through a preview.
