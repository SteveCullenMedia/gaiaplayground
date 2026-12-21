---
id: 027
title: One target spine across Explore, Research and Studio; one vocabulary
status: todo
gate: 3
model: sonnet
effort: high
depends: 011 018 024
budget_usd: 5
reads: CLAUDE.md docs/reviews/005-ux.md sessions/011.md sessions/024.md dist/explorer/workspace.js dist/explorer/navigation.js dist/explorer/library.js dist/explorer/studio.js
touches: dist/explorer/workspace.js dist/explorer/workspace.css dist/explorer/design.css dist/explorer/navigation.js dist/explorer/library.js dist/explorer/studio.js dist/explorer/index.html dist/explorer/sw.js dist/explorer/research/index.html scripts/spine-test.cjs scripts/orbit-test.mjs tests/golden/ sessions/027.md
---
# Find it, observe it, film it: one product

Review 005 top improvement A, plus findings 3 and 13. Continuity already works (011 did one-tap save and Studio leading with the carried target); what is missing is a visible thread and one language.

1. **Target chip:** a persistent chip in the header shows the current target (e.g. "HD 189733 b · K-dwarf host, 64 ly") in Explore, Research and Studio, with the same text in all three. Tapping it opens that target's card. Clearing it is one tap. Survives reload (use 024's `ExplorerURL`, do not add a new URL reader).
2. **One verb per intent** across all workspaces and buttons: *Look* (Explore), *Observe* (Research), *Film* (Studio); one noun "transit view". Replace the synonyms the review lists ("Film flyby", "Make model film", "Build planet film", "Make a film", "Cinematic Studio", "Watch a transit from Earth", "Explore transit", "Transit planet"). Keep science words exact. Explorer only: Playground copy is unchanged.
3. **Studio Films panel tabs:** Planet / Guided / Mine, default Planet when a target is carried; panel `scrollHeight <= 1.3 × height` at 1366×1024.
4. **Test** `scripts/spine-test.cjs` (register in orbit-test.mjs next to ux-quick-test): review 005 §6A's acceptance test verbatim (search HD 189733 → System → Studio; chip text equal in all three; first Films item and primary button contain "HD 189733 b"; one-tap save lands in Library; same after reload), plus a synonym lint over visible button text.

Task 026 also edits `studio.js` (Studio play/render and a quality hook): keep your Studio edits to the Films panel and header, and merge the integration branch before your final push. Edit shells directly, then `node scripts/stamp-versions.mjs`. Rebaseline goldens only where the chip/labels legitimately appear; list each.
