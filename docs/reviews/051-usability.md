# Review 051 · End-to-end usability

Dec 25, 2026. Read-only; no app code changed. Live site (`main` bb0e981) `/explorer/` and `/`, driven with Playwright Chromium (software WebGL, Node 22) at 1366x1024 and 1024x1366 (touch), 1512x982 and 390x844. A local build of the integration branch was used to re-check some findings (marked **INT**: still there; unmarked means not re-checked). **No iPad, Mac or Safari was used.** Tags: MEASURED (driven and seen), CODE (read), HYPOTHESIS.

## Summary for Steve
1. The core is strong: science panel, Solar System films, export, shared links, reload and offline all worked.
2. Research calls most real transiting planets "hypothetical" and says no transit is implied. Fix this first.
3. Opening Research can swap your chosen star for an unrelated planet, and every workspace then shows the wrong one.
4. "Film a planet" does not film a planet, and the planet film loses its star for about two seconds at the start.
5. On a phone, the first-run close button covers zoom controls and the Studio header overflows.

## Must fix
Screenshots are in `051/`. Start each from a fresh browser.

**M1 · Research silently changes the target** (MEASURED, INT)
Steps: search `Vega` > Space > Research > Explore or Studio. The header chip now reads "HAT-P-32 b", the planner's "Best fit", while the address and the Studio film are still Vega. With no target at all, just opening Research sets one.
Cause (CODE): `workspace.js:follow()/viewTarget()` pins `activeTarget()` even when the planner chose it itself.
![](051/m1-research-retargets.png)

**M2 · Real transiting planets are called hypothetical** (MEASURED, INT)
Steps: search `HD 209458 b` > System > Research. It reads "Hypothetical transit · no observing prediction" and "No transit is implied", with a 120 min duration and magnitude 10. Also seen for TRAPPIST-1 e.
Scale (CODE, counted): 2,826 of the 3,180 planets with discovery method "Transit" are not among the 366 planner targets, so they take this branch (`research.js`, practice body, about line 1120).
Suggest: "Not in the planner's target list. This is a practice simulation; dip, duration and magnitude are placeholders." Never say "no transit is implied" for a transit discovery.
![](051/m2-hypothetical.png)

**M3 · "Film a planet" opens a three-system tour** (MEASURED, INT)
Steps: first-run card > "Film a planet". Studio opens "Worlds around other suns · 30 s" on the Guided tab. No planet is chosen.
Cause (CODE): `goMovie` calls `movie()` with no planet, which falls back to the GJ 436 / TRAPPIST-1 / 55 Cnc tour.
![](051/m3-film-a-planet.png)

**M4 · The planet film loses its own star** (MEASURED, INT for TRAPPIST-1 e)
Steps: HD 189733 b > Studio, scrub the 20 s film to 0.5, 2.5, 4.5 s. The star starts centred, slides to the bottom edge and leaves the frame from about 3.5 to 5 s (circles added by the reviewer). The viewer watches anonymous stars under the planet's title.
![](051/m4-target-leaves-frame.png)

**M5 · Phone: first-run close button sits on the zoom controls** (MEASURED, INT)
At 390x844 the card's `✕` overlaps "Zoom out" and "Reset view" (rectangles intersect).
![](051/m5-phone-x-on-zoom.png)

**M6 · Phone: Studio header overflows** (MEASURED, INT)
At 390 px "Save project" spills over the film title and "Export" spills out of its button.
![](051/m6-phone-studio-header.png)

## Should fix
**S1 · Escape in Studio drops you on the Sky map** (MEASURED). Systems > Studio > press Escape: you land in Sky, not the view you came from. (`studio.js:exit()`.)
![](051/s1-escape-to-sky.png)

**S2 · Preview needs two taps** (MEASURED). The first tap only plays in the editor; the second opens full preview. Likely (CODE) `play()` returns early while data loads, so `watching(true)` is skipped. Seen again 14 s after opening Studio.
![](051/s2-preview-two-taps.png)

**S3 · "Star groups" opens on an almost black scene** (MEASURED, INT for the default). It defaults to "Close passes" (581 faint dots, few visible). "All stars" and "Red giant region" look good. (`navigation.js:291`, `population||6`.)
![](051/s3-star-groups-empty.png)

**S4 · The transit view's star surface is not labelled as an illustration** (MEASURED: no "illustrat" text on screen). The dark blotches read as observed starspots. The orbit view does say "Illustrative".
![](051/s4-transit-unlabelled.png)

**S5 · Two evidence vocabularies** (MEASURED). One Saturn film says Measured / Derived / Illustration; its own credits say Observed / Derived or modeled / Illustrated. Elsewhere: "Illustrative", "Model", "false color". Pick one set.
![](051/s5-vocabulary.png)

**S6 · "Orion in 3D" frames badly** (MEASURED, unchanged after 25 s, also iPad portrait). Orion is squeezed to the upper left behind Controls and the Sun's cluster is cut off. It is a first-run button.
![](051/s6-orion-framing.png)

**S7 · Solar System runs at 30 days per second on arrival** (MEASURED). Within a minute the date beside "real ephemeris" is months ahead. Suggest starting paused at now. (Reduced motion already holds it.)
![](051/s7-sol-clock.png)

**S8 · A mistyped address shows a broken page** (MEASURED, live). `/explorer/nothing-here` returns unstyled "Gaia Playground" stuck on "Loading Gaia DR4…". Add a 404 page or redirect.
![](051/s8-mistyped-url.png)

**S9 · Failed downloads are silent** (MEASURED by blocking requests). Block `planets.json` and open a system link: you get the Sky map, no message. Block `local6/`: Space shows "4K preview" with no retry. (A bad system *name* does get a good dialog.)
![](051/s9-silent-failure.png)

**S10 · Help does not mention Research, Studio, saving or offline** (MEASURED).
![](051/s10-help.png)

**S11 · iPad portrait: "Film this planet" is cut off** at the right edge of the Systems panel (MEASURED, button spans x 905–1025 of 1024).
![](051/s11-ipad-portrait-clip.png)

**S12 · Small touch targets** (MEASURED). TRAPPIST-1 planet letters 25–29 px wide; Studio keyframe diamonds 28x29; Playground buttons 39 px and exposure slider 20 px; Help close 29x44.
![](051/s12-small-targets.png)

**S13 · Phone Research starts with site and calendar** (MEASURED). The chosen planet and its answer are several screens down.
![](051/s13-phone-research.png)

**S14 · Playground search cannot find Vega** (MEASURED). "No match in this sample." Explorer finds it.
![](051/s14-playground-vega.png)

## Nits
**N1** (MEASURED) Around 5.75 s two title cards cross-fade on top of each other.
![](051/n1-titles-overlap.png)

**N2** (MEASURED) The Sun is labelled "Star" in the Solar System view.
![](051/n2-sun-labelled-star.png)

**N3** (MEASURED) On phone the target chip truncates ("HD 189733 …") and replaces the wordmark.
![](051/n3-phone-chip.png)

**N4** (MEASURED) Unexplained wording: "Observe from Sirius" heads the Space controls; Star groups lists "Gaia …5824128".
![](051/n4-jargon.png)

**N5** (MEASURED) On phone, Earth view star names print over the date line.
![](051/n5-earth-overlap.png)

**N6** (MEASURED) On iPad and Mac the first-run `✕` floats away from its card.
![](051/n6-x-detached.png)

## What works well (keep)
- **The science** panel: Observation, Interpretation and "In the illustration", a cited paper, TESS points against the model.
- Solar System film captions and closing credits.
- Studio export rendered a 1920x1080 MP4 (30.7 MB); "Save current frame" produced a PNG. One-tap save confirms with a toast.
- Reload and "Copy link" restored Space, Earth site and time, and Studio aspect ratio.
- "Download essentials", then offline: Systems reloaded and Studio and Research opened.
- Reduced motion holds the Solar System clock and leaves the film paused.
- On a throttled load, a low-resolution sky appears first and then sharpens.
- Research says plainly "Not observable from your site tonight" and why.
- Explorer search handled `trappist1` and `51 peg`. A chosen HD 189733 b survived Research, Studio, reload, Back and Explore.

## Top 10 fixes as proposed briefs
| # | Brief (one line) | Files |
|---|---|---|
| 1 | Honest practice mode for planets outside the planner list; never deny a known transit (M2) | `explorer/research/research.js` |
| 2 | Only a user's choice pins the target; Research auto-picks never do (M1) | `explorer/workspace.js`, `research.js` |
| 3 | Keep the target star framed through the opening flight, with a test (M4) | `explorer/documentary.js`, `studio.js` |
| 4 | "Film a planet" opens a real planet film (HD 189733 b, or a picker) (M3) | `explorer/workspace.js` |
| 5 | Phone layout: first-run close, Studio header, target chip (M5, M6, N3, N6) | `workspace.css`, `studio.css`, `explorer/index.html` |
| 6 | Studio controls: Escape returns to the previous view; Preview works first tap (S1, S2) | `explorer/studio.js`, `workspace.js` |
| 7 | First impressions: fit Orion, open Star groups on a visible group, start Sol paused (S3, S6, S7) | `explorer/navigation.js`, `asterisms.js`, `observatory.js` |
| 8 | One evidence vocabulary and a label on the transit star (S4, S5) | `explorer/observatory.js`, `documentary.js`, `studio.js` |
| 9 | Say when something fails: 404 page, load errors with Retry (S8, S9) | `dist/404.html` or `_headers`, `resilience.js` |
| 10 | iPad touch and fit, plus Help covering all three workspaces (S10–S13) | `observatory.css`, `workspace.css`, `index.html`, `research.css` |

## Not covered
Real devices and Safari; pinch and two-finger gestures; rotating mid-session (each orientation was a fresh load); sound and exported audio; playing back the exported MP4; long sessions and memory; screen readers; Playground export. Findings not marked INT may already differ on the integration branch.

Harness: `051/lib.js` (`node` with `require('./lib')`; set `BASE` for a local server).
