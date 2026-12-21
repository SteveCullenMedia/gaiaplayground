# Sol maps (task 036): real spacecraft surface maps for the Solar System

Status: **API contract published first so task 035 can code against it.** The manifest section at the bottom is filled in as maps land; until a map exists `SolMaps.get()` resolves to `null`, so 035 must always keep its procedural fallback.

Files: `dist/explorer/sol-maps.js` (global `SolMaps`), images in `dist/explorer/sol/<body>[-<layer>]-<tier>.webp` (or `.jpg`), manifest `dist/explorer/sol/manifest.json` (also inlined as `SolMaps.manifest` after load).

## API

All maps are equirectangular, 2:1, longitude -180..180 left to right, latitude +90 at the top (planetographic as published by the source; the per-map note says where the central meridian sits when it matters).

```js
SolMaps.get(body, sizePx, opts?)  // -> Promise<ImageBitmap | HTMLImageElement | null>
SolMaps.credit(body, layer?)       // -> string | null   (credit line to show in the Inspector)
SolMaps.has(body, layer?)          // -> boolean, synchronous, true if a manifest entry exists
SolMaps.layers(body)               // -> string[]        e.g. ['color','night','clouds'] for earth
SolMaps.info(body, layer?)         // -> {source, mission, licence, url, retrieved, tiers:{1024:bytes,...}} | null
SolMaps.tierFor(body, sizePx, layer?) // -> 1024 | 2048 | 4096 | null   (what get() would pick; for tests/HUD)
SolMaps.release(body?)             // drop cached images (all bodies if omitted); call when leaving Sol
SolMaps.bodies()                   // -> string[]
```

- `body`: lowercase id: `earth moon mars mercury venus jupiter saturn uranus neptune io europa ganymede callisto`. Unknown id or no map: resolves `null` (never rejects, never throws), so `await SolMaps.get(...) ?? procedural()` is the whole fallback.
- `sizePx`: the body's **on-screen diameter in CSS pixels** (what the camera currently shows, including the planned zoom target if you want to preload). The tier is the smallest available width >= `sizePx * PI * devicePixelRatio` (the equator of a sphere that wide spans PI*diameter pixels), then capped by device memory (below). `get()` never returns a tier smaller than the one the cap allows if you ask for more: ask again with a larger `sizePx` to upgrade; a cached larger tier is returned for a smaller request.
- `opts.layer`: default `'color'`. Earth also has `'night'` (Black Marble city lights), `'clouds'` (greyscale cloud cover, white = cloud; usable as alpha), and `'specular'` if present. Venus has `'color'` (Magellan radar, surface, **not** visible light) and `'clouds'` (cloud-deck, if a primary source is found). Check `SolMaps.layers(body)`.
- Memory cap: `navigator.deviceMemory` (Safari does not expose it, so iPad = unknown) -> max 2048; `deviceMemory <= 2` -> max 1024... wait, unknown wins 2048; `>= 4` -> max 4096; `opts.maxTier` lowers it further. 4096 exists only for earth, moon, mars, jupiter, saturn; elsewhere the largest tier is 2048.
- Decode: `fetch` + `createImageBitmap` (off the main thread) with an `<img>.decode()` fallback. Concurrent calls for the same file share one promise. Upload to a texture with `texImage2D(..., bitmap)` and call `bitmap.close()` only if you are done with it: `SolMaps.release()` closes every bitmap it still holds.
- Not in the offline precache by default (too big). The 1024 tier files may be listed in `sw.js` `OFFLINE`; whatever is listed there is served from the pack offline, the rest loads on demand and needs the network.
- Rings: `SolMaps.get('saturn', n, {layer:'rings'})` returns a strip image (width = radial position from the inner C ring edge to the outer A ring edge, rows repeated) only if a primary-source radial profile is added; check `SolMaps.has('saturn','rings')`. Until then 035 uses its measured ring radii and procedural opacity and labels that as illustration.
- Honesty rules for display: show `SolMaps.credit()` in the Inspector next to the surface. Uranus and Neptune have no global map from Voyager 2 (only a hemisphere seen at a few phases): they stay `null` and 035 draws a labelled procedural illustration. Venus `color` is radar altimetry/backscatter and must be captioned as such, not as what an eye would see.

## Manifest

(filled in below as maps are added: body, layer, source URL, mission, licence, date retrieved, bytes per tier)
