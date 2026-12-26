# Sol maps (task 036): real spacecraft surface maps for the Solar System

Status: shipped. API contract was published first so task 035 could code against it; `SolMaps.get()` resolves to `null` for any body or layer without a map, so callers must always keep their procedural fallback.

Files: `dist/explorer/sol-maps.js` (global `SolMaps`), images in `dist/explorer/sol/<body>[-<layer>]-<tier>.webp` (or `.jpg`), manifest `dist/explorer/sol/manifest.json` (also inlined as `SolMaps.manifest` after load).

## API

All maps are equirectangular, 2:1, longitude -180..180 left to right, latitude +90 at the top (planetographic, except Jupiter and Mars, whose manifest entries say `latitude: planetocentric` and are sampled so; the per-map note says where the central meridian sits when it matters).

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

- `body`: lowercase id: `earth moon mars mercury venus jupiter saturn uranus neptune pluto io europa ganymede callisto mimas enceladus tethys dione rhea titan iapetus` (and `charon triton`, which Sol does not draw yet). Unknown id or no map: resolves `null` (never rejects, never throws), so `await SolMaps.get(...) ?? procedural()` is the whole fallback.
- `sizePx`: the body's **on-screen diameter in CSS pixels** (what the camera currently shows, including the planned zoom target if you want to preload). The tier is the smallest available width >= `sizePx * PI * devicePixelRatio` (the equator of a sphere that wide spans PI*diameter pixels), then capped by device memory (below). Ask again with a larger `sizePx` to upgrade; a cached larger tier is returned for a smaller request.
- `opts.layer`: default `'color'`. Earth also has `'cloudday'` (cloud cover, one channel, square root of opacity), `'water'` (water mask), `'relief'` (slopes) and `'night'` (city lights); the Moon has `'relief'`. Venus has only `'color'`, which is Magellan **radar**, not visible light (035 keeps its procedural cloud deck). Titan has only `'infrared'` (938 nm) and Saturn's six other mapped moons only `'enhanced'`, so sol.js draws none of them yet (below). Everything else has `'color'` only. Check `SolMaps.layers(body)`.
- Memory cap (task 044, rule and figures in `docs/reviews/003-performance.md` section 8): one budget for decoded maps, the renderer's copies, zoom tiles and the GL caches that report in: 192 MB where `deviceMemory` is not reported (Safari, iPad), 64/128/256/384 MB by class otherwise, 512 MB with `?detail=high`. Chosen limits, not measured ceilings. Colour maps stop at 2048 unless the device reports 8 GB or high detail is on; a one-channel GPU texture (`opts.copy` under 2 bytes a pixel) may be 4096. `opts.maxTier` lowers it further. If a size does not fit, room is made in this order: bitmaps of bodies off screen, then whole bodies off screen, longest unseen first (`onEvict(body)`, task 048), then a smaller tier, then none ("Map not loaded (memory limit)").
- `opts.copy`: bytes per pixel of the caller's own copy (sol.js: 1 or 4 on the CPU, 4/3 or 16/3 as a GPU texture with mipmaps). `SolMaps.settle(body, layer)`: the copy is made, close the bitmap.
- Decode: `fetch` + `createImageBitmap` (off the main thread) with an `<img>.decode()` fallback. Concurrent calls for the same file share one promise. Upload to a texture with `texImage2D(..., bitmap)` and call `bitmap.close()` only if you are done with it: `SolMaps.release()` closes every bitmap it still holds.
- Not in the offline precache by default (too big). The 1024 tier files may be listed in `sw.js` `OFFLINE`; whatever is listed there is served from the pack offline, the rest loads on demand and needs the network.
- Uranus and Neptune have Hubble maps since task 047 (below; 1024 tier only). Saturn has one since task 049; its rings are a profile, not a map (`saturn-rings.js`, docs/design/SOL.md). - Honesty rules for display: show `SolMaps.credit()` in the Inspector next to the surface. Venus `color` is radar altimetry/backscatter and must be captioned as such, not as what an eye would see.

## Manifest (retrieved 2026-12-21)

All files are equirectangular 2:1 WebP (quality 88) at `dist/explorer/sol/<body>-<layer>-<tier>.webp`; `manifest.json` repeats this table with exact bytes per tier. Every source is a US Government work (NASA or USGS), public domain; NASA media guidelines https://www.nasa.gov/nasa-brand-center/images-and-media/ and USGS https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits (read today).

| body/layer | source | mission | 4096? | notes |
|---|---|---|---|---|
| earth/color | NASA Blue Marble Next Generation, July 2004, `world.200407.3x21600x10800.jpg` | Terra MODIS | yes | Cloud-free monthly composite, no shaded relief. Deep ocean is a flat colour set by the source. |
| earth/night | NASA SVS 30003 Earth's City Lights, dmsp_4096.png (https://svs.gsfc.nasa.gov/30003) | DMSP Operational Linescan System | yes | Night-lights composite. The faint continent shading is part of the product and is not light: threshold it when used as emission. |
| earth/cloudday | NASA GIBS VIIRS corrected reflectance, NOAA-20 and Suomi NPP, **22 September 2026** | VIIRS | yes | DERIVED from one real day, not today. Replaces the art-directed SVS 3615 layer (`earth/clouds`). |
| earth/water | MOD44W, GIBS layer `MODIS_Terra_L3_Land_Water_Mask` | Terra MODIS | yes | Only decides where the modelled Sun glint can appear. |
| earth/relief | NOAA NCEI DEM global mosaic (`DEM_global_mosaic/ImageServer`) | ETOPO 2022 and finer DEMs | tiles | East and north slopes, not exaggerated; water flat. |
| moon/relief | NASA SVS 4720 `ldem_64_uint.tif` (23040x11520) | LRO LOLA | tiles | East and north slopes, not exaggerated. |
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

**Totals (task 048):** 1024 tier 1.61 MB (offline pack), 2048 tier 6.13 MB, 4096 tier 7.07 MB, zoom tiles 23 MB in 1,152 files. `scripts/sol-maps-test.cjs` enforces sizes, tiers, licence/source/credit on every entry, that every tile exists, and that nothing above 1024 and no tile is in the offline pack.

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
- **Uranus and Neptune:** updated by task 047: Hubble OPAL maps ship (below), with the unseen latitudes left flat.
- **Clouds of today:** the shipped clouds are one fixed day. Live GIBS imagery would make the picture depend on a third-party server and on the date of viewing; not done.
- **Titan and other moons:** out of scope for task 036; task 047 added them (below).

## Pluto, the moons, Uranus and Neptune (task 047, retrieved 2026-12-26)

`python3 scripts/fetch-sol-maps.py CACHE` rebuilds every file and manifest entry below (numpy and Pillow). Exact URLs,
licences, captions, the unimaged fraction (`noData`) and a source hash are in `manifest.json`.

| body/layer | source | what it shows | no data |
|---|---|---|---|
| pluto/color | Photojournal PIA11707 (New Horizons MVIC) | colour from three filters, not what an eye sees | 21.5 % |
| charon/color | USGS WMS NEWHORIZONS_CHARON_MOSAIC | monochrome | 26.1 % |
| mimas, enceladus, tethys, dione, rhea, iapetus /enhanced | Photojournal PIA18437, 18435, 18439, 18434, 18438, 18436 (P. Schenk) | ENHANCED colour (IR, green, UV) | 0 |
| titan/infrared | USGS WMS CASSINI (PIA19658) | Cassini ISS 938 nm, through the haze; not VIMS | 0 |
| triton/color | USGS WMS TRITON_VOYAGER2 (PIA18668) | orange/green/blue, contrast enhanced | 33.2 % |
| uranus/color | Hubble OPAL 2026a, 19 Oct 2026 (doi:10.17909/T9G593) | F657N/F547M/F467M as R/G/B | 48.9 % |
| neptune/color | Hubble OPAL 2026a, 31 Aug 2026 (same DOI) | as above | 14.6 % |

- **Licences.** NASA mission products: public domain under the NASA media usage guidelines (read 2026-12-26). That this
  covers the partner credits (Space Science Institute, LPI, SwRI) follows the guidelines' general statement; the JPL and
  USGS policy pages refused this session's requests. OPAL is CC BY 4.0 (in every FITS header): the credit line carries the
  attribution and says Gaia Explorer composed the colour.
- **Gaps** are a flat tone, 60 % of the median, so they cannot be read as terrain (slivers are interpolated). Uranus south
  of 1 S and Neptune north of 45 N are cut although the source has pixels there: the filters disagree and streak.
- **Not the USGS basemaps for Saturn's moons:** they are high-pass filtered and lose Iapetus's and Dione's dark sides.
- **Uranus and Neptune** are 721 x 361 at source: one 1024 file, no 2048. I/F is encoded as sRGB with one common scale.
  F657N is a narrow filter in a methane-affected region, not a true red, so the colour is approximate.
- **Saturn's moons are not switched on yet.** sol.js draws any `color` layer at once, but its caption for these moons
  says "procedural illustration" and the inspector returns before listing map credits. To switch them on: in the script set
  `MOON_LAYER = 'color'` and rerun it, remove the `-enhanced` files, update the names in `stamp-versions.mjs` and
  `sol-maps-test.cjs`; in `sol.js` `caption()` say "spacecraft map (enhanced colour)" when `surface(p.id).kind==='map'`;
  in `inspector.js` make `if(p.approx)` read `if(p.approx&&!(typeof SolMaps!=='undefined'&&SolMaps.has(p.id)))`.
- **Titan** is layer `infrared`, so it is never drawn as Titan's appearance. An optional surface view (like Venus radar)
  would need a hook in sol.js.
- **Longitudes** were checked against the 0-centred USGS mosaics and named features (Herschel, Odysseus, Menrva,
  Iapetus's dark side).
- **Not added:** Phobos, Deimos (no such bodies in Sol, irregular shapes, and USGS's Phobos layer is shaded relief), Vesta
  and Ceres (not in Sol). Charon and Triton ship as data for when Sol has them.
- **Sizes:** all maps now total 2.80 MB at 1024 (offline pack), 10.26 MB at 2048; 4096 unchanged (no new 4096 files,
  although the Schenk and Pluto sources would resolve it).

## Earth and Moon up close (task 048, sources read 2026-12-25)

**Tiles.** `sol/tiles/<body>-<color|relief>/<level>/<face>-<x>-<y>.webp`, listed in `manifest.json` `tiles`. A cube sphere with
equal-angle faces, so there is no pinch at the poles: level 2 has 4x4 tiles of 512 px per face (as fine as an 8192 px wide
map, 4.9 km per pixel on Earth, 1.3 km on the Moon), level 3 has 8x8 (16384 px wide; colour only). 4 px gutter for filtering.
Relief images are grey: top half slope to the east, bottom half to the north, `128 + 127 sign(s) sqrt(|s|)`.
`scripts/pack-sol-tiles.py` rebuilds everything from the downloads: `bm.jpg` (Blue Marble), `moon16k.tif`
(`lroc_color_poles_16k.tif`), `ldem64.tif` (`ldem_64_uint.tif`, both SVS 4720), `dem_IJ.tif` (NCEI exportImage, F32, four
180x90 degree quarters at 4096x2048), `wm_IJ.png` (MOD44W quarters, same), `v_<satellite>_2026-09-22_<half>.jpg` and
`r_<day>.jpg` (VIIRS; clear-view days 8, 11, 14, 17, 20, 25, 28 September 2026).

**Clouds.** Brightness of 22 September 2026 above the clear view (second darkest of seven other days). That day is the
equinox, so sunlight reached nearly both poles. The stripes of Sun glint are removed by taking the darker of two satellites
half an orbit apart. Cloud over ice cannot be separated this way: the ice caps show none. Drift (7.8 degrees a day) is illustrative.

**Drawing** (`dist/explorer/sol-gl.js`; the CPU fallback in the same file uses the same formulas without tiles):
- Earth: surface and cloud reflectance lit through a single-scattering atmosphere, Rayleigh 5.8/13.5/33.1e-6 per m and 8 km
  scale height (Bruneton & Neyret 2008, doi:10.1111/j.1467-8659.2008.01245.x), marched in 10 steps, Sun path by the Chapman
  approximation of Schueler (GPU Pro 3, 2012). Assumed: aerosol amount (4e-6 per m, 1.2 km), cloud height 10 km and
  reflectance 0.8, a small sky-light term. No multiple scattering or ozone, so twilight is darker than in life.
- Sun glint on water only: Cox & Munk 1954 (doi:10.1364/JOSA.44.000838), assumed wind 7 m/s.
- Moon: Lommel-Seeliger over LOLA slopes. No cast shadows, no earthshine. Orientation uses all 13 IAU lunar terms; the
  libration agrees with astro.js to 0.03 degrees on 60 dates.
- Night sides are dark. City lights (DMSP) are off by default, not downloaded until asked for, and brightened when on.
- Cost follows the pixels on screen: at most 2560 on the long side (1408 while moving, lower if frames are late).
- Films use the whole-globe maps only: tiles arrive in any order, and a frame must not depend on that.
- `?solgl=0` forces the CPU path. Mars, Mercury, Jupiter and the Galilean moons use the same renderer with their old look.
