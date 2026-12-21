---
id: 032
title: Planets tilt with the camera (spin axis on the orbit normal, in 3D)
status: todo
gate: 3
model: opus
effort: medium
depends: 016 026
budget_usd: 6
reads: CLAUDE.md sessions/016.md sessions/026.md dist/explorer/observatory.js dist/explorer/tours.js dist/explorer/planet-gl.js dist/explorer/planet-art.js dist/explorer/planet-scene.js dist/sight.js
touches: dist/explorer/observatory.js dist/explorer/tours.js dist/explorer/planet-gl.js dist/explorer/planet-art.js dist/explorer/planet-scene.js dist/explorer/escape-gl.js scripts/planet-orientation-test.cjs scripts/orbit-test.mjs tests/golden/ sessions/032.md
---
# Bug Steve found on the live site (Dec 21, 2026)

"When I'm viewing planetary systems, when I rotate, actually more when I tilt the camera view, the planet doesn't tilt... the planet stays oriented in the same orientation as I tilt the camera up and down." Same class of bug 016 fixed for stars.

Likely cause (verify): in Systems (`observatory.js` ~l.548-556) a planet is drawn as a screen-space disk rotated only in-plane (`c.rotate(angle)`), and `Tours.world` / `planet-gl.js geometry()` derive the spin pole from the light direction and screen-up (`pole=[-k*L[0],-1-k*L[1],-k*L[2]]`), never from the camera's tilt. So bands, terminator orientation, hot spot and poles ignore camera pitch.

1. Give every planet a 3D spin axis in world space: the orbit normal (zero obliquity assumed, captioned "Spin axis assumed aligned with the orbit", as 016 does for stars; synchronous rotation for close-in planets, as today), then project it through the same camera rotation and tilt the star uses (016's `starFrame(view, …)` path). Bands, poles, hot-spot longitude, terminator and the 025 outflow direction all follow the projected frame. Rings (Sight.rings) already have their own tilt: check they agree with the planet's axis and fix only if they don't (sight.js is shared with Playground: if a change is needed there, keep Playground's output byte-identical or put the Explorer change in Explorer code).
2. Do it in both the CPU path (`Tours.world` / planet-art) and `?gl=1` (planet-gl.js), and in flybys/Studio, so all agree.
3. **Test:** a scripted camera tilt sweep (e.g. 0° → 60° pitch) on HD 189733 b and Jupiter-like WASP-69 b: the projected pole angle and terminator change as the projection math predicts, CPU and GPU agree within a stated tolerance, and nothing changes at pitch 0 versus today (or explain any golden change). Light curves, positions and timing are untouched.
4. Rebaseline only goldens this legitimately moves; list each with % and reason. Edit shells only if needed, then `node scripts/stamp-versions.mjs`; merge the integration branch and re-stamp before your final push.
