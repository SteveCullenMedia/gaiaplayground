# Sol maps (task 036): real spacecraft surface maps for the Solar System

Status: shipped. API contract was published first so task 035 could code against it; `SolMaps.get()` resolves to `null` for any body or layer without a map (Uranus, Neptune), so 035 must always keep its procedural fallback.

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
SolMaps.release(body?)             // -> Promise; drop cached images (all bodies if omitted) and close their bitmaps; call when leaving Sol
SolMaps.bodies()                   // -> string[]
```

- `body`: lowercase id: `earth moon mars mercury venus jupiter saturn uranus neptune io europa ganymede callisto`. Unknown id or no map: resolves `null` (never rejects, never throws), so `await SolMaps.get(...) ?? procedural()` is the whole fallback.
- `sizePx`: the body's **on-screen diameter in CSS pixels** (what the camera currently shows, including the planned zoom target if you want to preload). The tier is the smallest available width >= `sizePx * PI * devicePixelRatio` (the equator of a sphere that wide spans PI*diameter pixels), then capped by device memory (below). Ask again with a larger `sizePx` to upgrade; a cached larger tier is returned for a smaller request.
- `opts.layer`: default `'color'`. Earth also has `'night'` (Black Marble city lights), `'clouds'` (greyscale cloud cover, white = cloud; usable as alpha), and (no specular map shipped: derive ocean from the `color` map or keep 035's own mask). Venus has only `'color'`, which is Magellan **radar**, not visible light (no primary-source cloud-deck map was found; 035 keeps its procedural cloud deck). Everything else has `'color'` only. Check `SolMaps.layers(body)`.
- Memory cap: `navigator.deviceMemory >= 4` -> max 4096; `deviceMemory` unknown (Safari and iPad do not expose it) -> max 2048; `deviceMemory <= 1` -> max 1024. `opts.maxTier` lowers the cap further. 4096 exists only where the source resolves it: earth `color` and `night`, moon, mars. Earth `clouds` (2048 source) and Jupiter (3601 source) stop at 2048; everything else is 1024 and 2048. An upsampled tier would add bytes and no data, so none is shipped. If the wanted tier is larger than the cap, the cap tier is returned.
- Decode: `fetch` + `createImageBitmap` (off the main thread) with an `<img>.decode()` fallback. Concurrent calls for the same file share one promise. Upload to a texture with `texImage2D(..., bitmap)` and call `bitmap.close()` only if you are done with it: `SolMaps.release()` closes every bitmap it still holds.
- Not in the offline precache by default (too big). The 1024 tier files may be listed in `sw.js` `OFFLINE`; whatever is listed there is served from the pack offline, the rest loads on demand and needs the network.
- Uranus and Neptune: **no map shipped** (see Not shipped). Saturn has one since task 049; its rings are a profile, not a map (`saturn-rings.js`, docs/design/SOL.md). `get()` resolves `null`; 035 draws a labelled procedural illustration with measured radii and tilt.
- Honesty rules for display: show `SolMaps.credit()` in the Inspector next to the surface. Uranus and Neptune have no global map from Voyager 2 (only a hemisphere seen at a few phases): they stay `null` and 035 draws a labelled procedural illustration. Venus `color` is radar altimetry/backscatter and must be captioned as such, not as what an eye would see.

## Manifest (retrieved 2026-12-21)

All files are equirectangular 2:1 WebP (quality 88) at `dist/explorer/sol/<body>-<layer>-<tier>.webp`; `manifest.json` repeats this table with exact bytes per tier. Every source is a US Government work (NASA or USGS), public domain; NASA media guidelines https://www.nasa.gov/nasa-brand-center/images-and-media/ and USGS https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits (read today).

| body/layer | source | mission | 4096? | notes |
|---|---|---|---|---|
| earth/color | NASA MODIS Earth image mosaic (Blue Marble) as served by USGS Astrogeology planetary WMS, layer MODIS (https://planetarymaps.usgs.gov/cgi-bin/mapserv?map=/maps/earth/earth_simp_cyl.map) | Terra/Aqua MODIS | yes | Cloud-free composite; observed surface reflectance, imagery date not stated by the service. |
| earth/night | NASA SVS 30003 Earth's City Lights, dmsp_4096.png (https://svs.gsfc.nasa.gov/30003) | DMSP Operational Linescan System | yes | Night-lights composite. The faint continent shading is part of the product and is not light: threshold it when used as emission. |
| earth/clouds | NASA SVS 3615: alpha derived as (flat_earth03.tif - earth_noClouds-0330.tif) / (1 - noClouds), both 2048x1024 (https://svs.gsfc.nasa.gov/3615) | CPC cloud composite over Blue Marble Next Generation (Terra/Aqua MODIS) | no | DERIVED alpha. SVS says this still was art-directed for a production; it shows typical cloud structure, not one real day. Source is 2048 wide so there is no 4096 tier. |
| moon/color | NASA SVS 4720 CGI Moon Kit, lroc_color_poles_4k.tif (https://svs.gsfc.nasa.gov/4720) | Lunar Reconnaissance Orbiter, LROC Wide Angle Camera (643/566/415 nm as R/G/B) | yes | Exposure and white balance adjusted by the source to approximate human vision; small high-latitude dropouts filled by the source. |
| mars/color | USGS Astrogeology WMS layer MDIM21_color (Viking Mars Digital Image Mosaic 2.1 with colour) (https://planetarymaps.usgs.gov/cgi-bin/mapserv?map=/maps/mars/mars_simp_cyl.map) | Viking Orbiters | yes | Planetocentric, east-positive longitude, rendered from the 925 m mosaic. Colour is the mosaic's processed Viking colour, not a single true-colour photograph. |
| mercury/color | USGS Astrogeology WMS layers MESSENGER_Color (MDIS colour, low-pass) and MESSENGER (monochrome basemap, detail); combined as colour_lowpass * (mono / mono_lowpass); poles smoothed beyond 78 degrees (https://planetarymaps.usgs.gov/cgi-bin/mapserv?map=/maps/mercury/mercury_simp_cyl.map) | MESSENGER MDIS | no | COMBINED product. The MDIS colour is an enhanced colour product (1000/750/430 nm as R/G/B) that exaggerates real colour differences; Mercury is really close to grey-brown. The polar rows were filled or smoothed because the colour mosaic is poor there; do not read detail near the poles. |
| venus/color | USGS Astrogeology WMS layer MAGELLAN (Magellan FMAP left-look SAR global mosaic) (https://planetarymaps.usgs.gov/cgi-bin/mapserv?map=/maps/venus/venus_simp_cyl.map) | Magellan synthetic-aperture radar | no | RADAR backscatter at 12.6 cm, not what an eye would see; caption it as radar. About 21 percent of the map has no Magellan coverage (white in the source); it is filled with smooth tone and carries no data. Left-look striping is in the source. |
| jupiter/color | NASA/JPL Photojournal PIA07782, Cassini's Best Maps of Jupiter (Cylindrical Map), PIA07782.jpg 3601x1801 (https://photojournal.jpl.nasa.gov/catalog/PIA07782) | Cassini ISS, Jupiter flyby (December 2000) | no | A snapshot of the cloud pattern in 2000, not today's. Polar regions are low resolution. Source is 3601 wide so there is no 4096 tier. |
| saturn/color (task 049, read 2026-12-25) | NASA PDS Atmospheres Node, Cassini ISS Global Maps of Jupiter and Saturn (Trammell, Li, West, Jiang, Knowles 2023), `Cassini_ISS_RGB_Saturn_global_color_map_original.fits` 3601x1801 (https://doi.org/10.17189/rkkb-6y30; US Government work, CC0 1.0 in the DOI record) | Cassini ISS wide-angle, RED/GRN/BL1, 11 Aug 2011 | no | One day's clouds, months after the great northern storm. **17.7 % of the rows (12.3 % of the area) have no data**; 16.7 % of the area is smooth fill (poles, equator line, 2-18 degrees south in the ring shadow). See below. |
| io/color | USGS Astrogeology WMS layer SSI_VGR_color (Io Galileo SSI and Voyager colour mosaic) (https://planetarymaps.usgs.gov/cgi-bin/mapserv?map=/maps/jupiter/io_simp_cyl.map) | Galileo SSI and Voyager | no | Surface changes with volcanism; this is a 1979-2001 composite. |
| europa/color | USGS Astrogeology WMS layer GALILEO_VOYAGER (Europa global mosaic) (https://planetarymaps.usgs.gov/cgi-bin/mapserv?map=/maps/jupiter/europa_simp_cyl.map) | Galileo SSI and Voyager 1/2 | no | Monochrome albedo. Black polar no-data rows filled with smooth tone. |
| ganymede/color | USGS Astrogeology WMS layer GALILEO_VOYAGER (Ganymede global mosaic) (https://planetarymaps.usgs.gov/cgi-bin/mapserv?map=/maps/jupiter/ganymede_simp_cyl.map) | Galileo SSI and Voyager 1/2 | no | Monochrome albedo. Black polar no-data rows filled with smooth tone. |
| callisto/color | USGS Astrogeology WMS layer GALILEO_VOYAGER (Callisto global mosaic) (https://planetarymaps.usgs.gov/cgi-bin/mapserv?map=/maps/jupiter/callisto_simp_cyl.map) | Galileo SSI and Voyager 1/2 | no | Monochrome albedo. Black polar no-data rows filled with smooth tone. |

**Totals (bytes):** 1024 tier 1,085,182 (1.03 MB, in the offline pack with manifest.json); 2048 tier 4,005,762 (3.82 MB, budget ~12 MB); 4096 tier 5,229,472 (4.99 MB, four files). Total on disk 9.84 MB. `scripts/sol-maps-test.cjs` enforces the budget, 2:1 dimensions, the 4096 policy, licence/source/credit on every entry and that nothing larger than 1024 is in the offline pack.

## How the files were made (reproducible)

USGS products come from the Astrogeology planetary WMS (`https://planetarymaps.usgs.gov/cgi-bin/mapserv?map=/maps/<body>/<body>_simp_cyl.map&service=WMS&version=1.1.1&request=GetMap&layers=<layer>&srs=EPSG:4326&bbox=-180,-90,180,90&width=4096&height=2048&format=image/png`), so the server resamples the full-resolution mosaic to 4096x2048; tiers below that are Lanczos downsamples of it. Moon and Earth night are NASA SVS 4096x2048 originals (Moon `lroc_color_poles_4k.tif`, night `dmsp_4096.png`), Earth clouds is derived from two SVS 3615 stills, Jupiter is the 3601x1801 Photojournal JPEG.

Edits beyond resampling, all stated per map in `manifest.json` `note`:
- No-data fill (Venus about 21 percent of the globe, Europa/Ganymede/Callisto polar rows about 4 percent): replaced by a smooth push-pull interpolation of the neighbouring valid tone. It is not data and carries no detail.
- Mercury: low-pass MDIS colour times (monochrome basemap / its low-pass), polar rows beyond 78 degrees smoothed.
- Earth clouds: alpha = (with clouds - without) / (1 - without), maximum over channels.

### Saturn's archive label is wrong (task 049)

`scripts/pack-saturn.py <downloads>` builds the Saturn tiers. The FITS header and PDS4 label say rows run from 90 S to 90 N and
columns from 360 to 0 west longitude. Both run the other way: first row 90 N, columns in increasing west longitude. Measured
against raw frame W1691741486 (storm band, 20-42 degrees north): r = 0.73 in that orientation, 0.13 or less in the other
three. East was fixed by Saturn's own turn: the clouds move 14 px in 270 s (14.4 expected). The sub-spacecraft longitude
then comes to 80 W, against 81 W from the bundle's own Image_Information table. The archive's browse PNG has north up but is mirrored
in longitude. Rows are planetocentric (r falls to 0.08 if read as planetographic) and are converted to the planetographic latitude that
`sol.js` samples. The source evened out sunlight and latitude contrast empirically, so band contrast is lower than in a photograph.

## Not shipped, and why

- **Saturn (globe) and its rings:** no global cylindrical map of Saturn's cloud tops from a primary mission source was found in this task (Photojournal and USGS carry Cassini maps of its moons and of Jupiter, not of Saturn). Third-party texture sets are composites of unclear provenance, so none were used. A ring radial brightness profile needs a Cassini RSS/UVIS/VIMS data product; not found in budget. 035 uses its measured ring radii and a procedural illustration.
- **Saturn, updated by task 049:** both layers exist after all (above, and docs/design/SOL.md); the paragraph above records what 036 found. The
  bundle also has a complete 728 nm map (MT2, Oct 2009), one near-infrared band, not used.
- **Uranus and Neptune:** Voyager 2 saw one hemisphere at low contrast; there is no global map. They stay `null`.
- **Earth specular/ocean mask:** none from a primary source here; the MODIS colour map has a flat ocean value that 035 can threshold.
- **Titan and other moons:** out of scope for this task.
