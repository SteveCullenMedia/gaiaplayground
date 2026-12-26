# Device check, Mac Safari 27.4 (Steve, Dec 26 2026, 06:37 UTC)
Real device, pasted by Steve from device-check.html section 07 on the live site (main 82e29fa). Window 1312x979 CSS px, DPR 2. Not an iPad.

| Run | first planet | maps in place | frame median / p95 | notes |
|---|---|---|---|---|
| Sol Systems | 0.57 s | 1.23 s | 17.0 / 17.0 ms | 0 over 50 ms; maps 46 MB peak |
| Sol Space | 1.35 s | 1.35 s | 17.0 / 17.0 ms | |
| Saturn close-up | 1.44 s | 1.44 s | 17.0 / 17.0 ms | 67 MB peak |
| Earth zoom, small disc | 1.26 s | 4.85 s | **480 / 1138 ms** | SolGL, drawing call 0.0 ms |
| Earth zoom, quarter to full screen | | | **3497 / 6124 ms** | resolution scale fell to 0.64 |
| Earth zoom, larger than screen | | | 16.5 / 19.5 ms | 72 tiles, detail 0.40 s after stop, 134 MB peak |
| Moon zoom, small disc | 1.93 s | 2.60 s | **1496 / 3273 ms** | |
| Moon zoom, quarter to full / larger | | | 16.5 / 18.5 ms | 101 MB |
| Earth zoom, lights on | | 7.55 s | 458 / 1152; **3334 / 5523 ms** mid | **184 MB peak of 192 budget** |
| Earth zoom, solgl=0 (old path) | 1.29 s | 5.58 s | did not finish | page closed or reloaded part way (possibly Safari memory reload; cannot tell) |

Reading: the GPU draw call is ~0 ms, yet whole frames take 0.5 to 6 s while the disc is between small and full screen, then drop to 16.5 ms once it is larger than the screen. So the cost is outside the draw call, on the main thread, during mid-size zoom (tile selection or decode, texture uploads, the old CPU path still running, readback, or resolution-scale thrash). Memory nears the 192 MB budget with lights on.
