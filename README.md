# Gaia Playground

[Open Gaia Playground](https://gaia-playground.thecullenstudios.com/) · [Explore nearby exoplanet hosts](https://gaia-playground.thecullenstudios.com/?view=local&hosts=100#local-3d)

Explore the Milky Way in a browser. Switch between the sky as seen from the Solar System and a three-dimensional view of the stars around the Sun.

[Gaia Explorer](https://gaia-playground.thecullenstudios.com/explorer/) opens in Explore. Try [Alnitak in Space](https://gaia-playground.thecullenstudios.com/explorer/?star=Alnitak), then choose Earth, select a different star under Controls and return to Space. A dashed line connects the selected star to the Sun. Tap the name for details or **Fly there** to move the camera. The magnitude observer remains independent. Named bright stars use HYG distances and can sit outside the loaded Gaia sample. Objects without a usable distance cannot be placed in 3D.

### Explore the depth of the sky

Try [Orion](https://gaia-playground.thecullenstudios.com/explorer/?constellation=Orion), [Orion’s Belt](https://gaia-playground.thecullenstudios.com/explorer/?constellation=belt) or the [three-system film](https://gaia-playground.thecullenstudios.com/explorer/?tour=worlds).

- In Space, choose **Measure** or open **Controls → Constellations & measure**. Choose one of 13 familiar patterns. **From Sun** changes the camera and field of view without changing the magnitude observer. **Frame in 3D** reveals the depth. Tap a row in the table to measure from that star.
- For a custom set, select a star, choose **Mark & measure**, and repeat for up to 16 stars. Save the view in the Library. Distances use 3D vectors at the selected epoch. Figure lines show traditional sky patterns and do not imply physical associations.
- A Gaia star selected outside Earth's local 150,000-row sample travels as a position marker. Its source ID, coordinates and velocity are saved. The extra marker is excluded from visibility counts. No distance is invented for the 846 HYG entries with unavailable distances.
- When exploring a star with a 3D position, choose **Studio** or **Make a flyby**. Use **Show this star in Space** to return. A new film can be made alongside an existing draft. Save named projects and export copies for use on other devices.
- When you select a planet or known host, **Research** offers a matching planet where possible. Planets lacking reliable transit timing open a clearly marked practice simulation. A different open session is kept until you choose to switch.
- The host archive distance and the 3D Gaia distance can differ. In this snapshot the maximum difference among matched hosts is about 9%. The HYG overlap test uses angular proximity and distance tolerance. Multiple stars can have ambiguous matches. Stellar surfaces, atmosphere, spin and orbit compression in Studio are illustrative. The GJ 436 b tail represents observed UV absorption in false color.
- After a graphics reset, Explorer starts from the small sample. Larger samples are available again under Advanced after graphics recovery.

Run `node scripts/orbit-test.mjs` for the Explorer and shared rendering tests, `node scripts/studio-test.mjs --explorer` for full-frame mock encoding, and `node scripts/lab-test.mjs` for research checks. The full production sample verification is `node scripts/check.mjs`. The Explorer shell is a hand-edited source: after changing it or any script or stylesheet, run `node scripts/stamp-versions.mjs` (see `docs/design/SHELL.md`).

## Local device checks for Gaia Explorer

From the extracted development branch folder on a Mac with Python 3.9 or newer, run `python3 scripts/preview.py`. Open the printed Mac URL in Safari. The six checks use packaged examples, including archived TESS visits and simulated telescope data.

To include an iPad, put both devices on trusted Wi-Fi and run `python3 scripts/preview.py --lan` instead. This makes the static site readable on that network while the script runs. Open the printed iPad URL in Safari. If the Mac has several adapters, specify the Wi-Fi address after `--lan`. Use the Mac loopback URL for features requiring a secure context. Press Control-C to stop the preview. The checklist and local server remain outside the deployed site.

## Gaia Explorer Research beta

[Explorer](https://gaia-playground.thecullenstudios.com/explorer/) opens in Explore on the sky map. [Research](https://gaia-playground.thecullenstudios.com/explorer/research/) and [Studio](https://gaia-playground.thecullenstudios.com/explorer/?studio=1) retain direct links. The root Playground stays independent.

### Apparent magnitude in 3D

Open [Playground](https://gaia-playground.thecullenstudios.com/?view=local&visibility=1) or [Explorer](https://gaia-playground.thecullenstudios.com/explorer/?view=local&visibility=1). In Local 3D or Space, expand Layers and enable Apparent magnitude. Start with the Sun and the +6.0 Visual V preset. Tap a point and choose **See from this star**, or fly to a target and use **Selected star**. The observer follows the star at the displayed epoch independently of the camera. Sun in the filter changes the observer. Home changes the camera. The small mint ring marks a remote observer. The Sun is a separate landmark and excluded from catalog counts. Its approximate absolute magnitudes are V 4.83 and G 4.67. Explorer saves the observer with a Space journey.

- The visual estimate uses the [ESA EDR3 G−V relation](https://gea.esac.esa.int/archive/documentation/GEDR3/Data_processing/chap_cu5pho/cu5pho_sec_photSystem/cu5pho_ssec_photRelations.html) on the local Gaia release within −0.5 < BP−RP < 5. It is approximate across releases. Outside that color interval stars stay dim. G mode uses the Gaia sample alone.
- Visual V adds HYG 4.1 stars with available distances, including stars beyond the Gaia volume. HYG coordinates are advanced 17.5 years from J2000 before directional comparison. Within 20 arcseconds and 20 percent in distance of a Gaia point with G < 9, use the Gaia entry alone. This heuristic may misidentify binaries or miss matches. Discovery populations and temperature-only views omit the supplement. Stellar brightness assumes fixed luminosity and unchanged extinction. At a remote observer the magnitude shift is 5 log10(current separation / original solar distance). Missing velocities stay fixed. No atmospheric or local sky adjustment is applied.
- The slider runs from −2 to +20. Counts are for eligible stars in the sample, independent of the current camera or preview reduction. They pause during time playback and above 2M on compact GPU samples. All tiers still filter in the renderer. Studio uses its original lighting. Cached offline packs should be refreshed after this release.

### Watch a transit in Systems

[WASP-12 b](https://gaia-playground.thecullenstudios.com/explorer/?system=WASP-12%20b&transit=1) opens at mid-transit. In **Systems**, select a planet and choose **From Earth · Light curve**. Play traces the orbit in 18 seconds at 1×, or the shorter crossing in Transit mode. Drag the graph to move the planet and the gold cursor together. Center pauses at conjunction. Turn Labels off for a clean silhouette during a crossing.

The light curve follows the foreground disk across a star with optional linear limb darkening. The full orbit uses eccentricity when usable orbital angles are present. Transit mode scales time to the published duration where available. Zero marks the modeled alignment, independent of today's date. Aligned nodes and linear ephemerides permit illustrative two-planet overlaps. A secondary eclipse assumes a 100 ppm planetary signal. Starspots and dynamical interactions are omitted. TESS points are observations, displayed separately from the model. Missing orientations can sometimes be explored as a labeled edge-on demo. The TAP query for the [archive columns](https://exoplanetarchive.ipac.caltech.edu/docs/API_PS_columns.html) is in `scripts/pack-sightlines.py`.

[HIP 41378 f](https://gaia-playground.thecullenstudios.com/explorer/?system=HIP%2041378%20f&transit=1&rings=1) compares the catalog disk with a smaller planet and opaque rings proposed by [Akinsanmi et al.](https://arxiv.org/abs/2002.11422). The curve counts each covered part of the star once. WASP-107 b and TOI-1420 b have illustrative ring models with assumed dimensions. All three scenarios are hypothetical. Choose Close approach to inspect the artwork.

### Start without a telescope

1. [Open HD 189733 b](https://gaia-playground.thecullenstudios.com/explorer/research/?target=HD%20189733%20b&tab=simulator). Use the telescope menu to set an instrument, location, time zone and observing constraints. The default is a sample site in Columbus, Ohio. Save no sensitive personal details in exported notes.
2. Choose sky conditions and cadence. Start capture, pause, or finish the run. Analyze capture compares the aperture measurements to the expected dip. The reference star corrects shared dimming and the check star provides a separate diagnostic. A noisy or inconclusive result is possible.
3. Save a single FITS or ZIP. Extract the series and load the individual exposures in Frames. Select the target, comparison and check marked T, C and K in the telescope preview. The one-click practice sample uses the same reader with preset apertures.
4. In Explore → Systems, select a planet and open Virtual telescope. If the name has no planner entry, practice uses an artificial time origin in 2000, magnitude 10, 120 minutes and a hypothetical central transit using the squared catalog radius ratio where possible, otherwise 1%. The method makes no claim that this planet transits. No observing schedule is generated for such a trial.

### Scientific boundaries

The planner snapshot contains 366 distinct planet names around 344 hosts. See scripts/pack-research.py for the [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu/) ps query, source selection and date. We choose a single publication per planet with explicit BJD-TDB, positive epoch and period errors, and duration, plus a measured depth or radius ratio. Compare predicted uncertainties near December 2026. Periods can become stale. Check timing with an up-to-date source. We assume independent uncertainties, add a one-sigma allowance to the baseline, and ignore TTVs, covariance, exposure smearing and stellar activity. BJD uses an approximate Earth and topocentric light travel correction with a fixed modern TT offset. This is for planning.

The finder uses [ESA Gaia DR3](https://www.cosmos.esa.int/web/gaia/dr3) via ESA TAP. scripts/pack-fields.py packs a tangent-plane cutout within 0.78 degrees of each host, G < 14 and at most 320 sources sorted by brightness. Position offsets use tenths of an arcsecond and G uses eighth-magnitude steps. Gaia DR3 variability flags exclude some variables. Incomplete fields, high proper motion, blending, detector rotation and differences in passband can invalidate candidates. Verify the chart in actual exposures. This work uses data from ESA's Gaia mission processed by the Gaia Data Processing and Analysis Consortium (DPAC), and the NASA Exoplanet Archive operated by Caltech under contract with NASA.

Select **Connect simulator** to start a capture. Disconnect pauses it and retains the frames for that session. Changing camera parameters starts a new run. The [S50](https://www.seestar.com/products/seestar-s50) and [S30](https://www.seestar.com/products/seestar-s30-all-in-one-smart-telescope) profiles describe the nominal telescope and sensor. Synthetic blur includes a Gaussian approximation to within-exposure drift and rotation. Moonlight is an adjustable gradient. The blend estimate sums nominal source flux by center inside six synthetic pixels. These quantities are training assumptions. No device is contacted or calibrated.

The virtual camera uses a 240 × 176 synthetic field. The injected dip scales a limb-darkened model to the catalog depth and duration where possible, with a trapezoid fallback. Gaia positions are compressed onto a training sensor. Blending can be substantial. Read the crowding warning and compare against the isolated field. The FITS coordinates are simulated. Brightness limits and the noise model are illustrative. Random realizations include a Gaussian PSF, noise, small pointing shifts and optional shared attenuation. The telescope presets and count levels are illustrative. A simulated observation never establishes a detection. SIMULATE = T, filenames, CSV comments and campaign metadata distinguish training output. Do not strip provenance or submit simulations. The simulator synthesizes images on demand, including for ZIP export. Sessions have a 900-frame limit.

Files stay on the device. Frames reads uncompressed image HDUs in primary position, UTC exposure start and seconds of exposure, with small-shift centroid tracking and local sky subtraction. Use calibrated, aligned, linear data. No debayering, field derotation or blind plate solving. Plate coordinates require a simple undistorted TAN solution. Verify saturation thresholds, target, instrument clock and reference stability. Astrometry folds a brightness series on a trial period and measures apparent angular motion. No orbit determination. The median depth and exploratory fit are separate estimates.

The optional read-only folder watcher needs a supported desktop browser and a local application saving FITS files. No mount commands or direct Seestar control. Campaign links share event identity. Exchange normalized series manually using the Campaign panel. There is no hosted account service or automatic submission. Importing CSV, local logs, notes and downloads are user actions. New saved curves retain measurements and correction choices. Back up the original images separately. Refresh the optional offline pack in Explore after updates.

### Compare transits with NASA TESS

[Open HD 189733 b in Sector 54](https://gaia-playground.thecullenstudios.com/explorer/research/?target=HD%20189733%20b&cycle=2621&tab=light&archive=1). Select Try virtual telescope, capture the event and inspect the simulated measurements against the historical TESS overlay. Browse TESS to change the visit. The planner and telescope use local visibility, independent of spacecraft coverage.

The sample contains 308 selected windows around predicted transits of 33 planets. See tess.json for sectors, TIC identifiers and original [MAST public data](https://registry.opendata.aws/tess/) product keys. Rebuild with scripts/pack-tess.cjs and the original FITS files. Import TESS FITS accepts uncompressed SPOC light curves for matching planner targets. Only positive finite PDCSAP flux with QUALITY zero enters the series. TIME uses BTJD with a 2457000 day offset. Each window needs at least eight samples before, inside and after transit and no internal gaps over 6.1 minutes. Quality cuts do not remove all systematic errors.

The unweighted trapezoid search fits a baseline, optionally drift, depth, duration and time shift. Residual correlation and weak or bounded solutions trigger cautions. Errors are conditional estimates for independent noise. A transit window is a prediction. Use a physical model and independent validation for scientific inference.

### Follow a target across workspaces

Select a host in Systems and open **Star details** to inspect its planets. Research links carry the selected planet, and the return link for a bundled TESS visit includes its transit cycle. In Earth view, **Play to next contact** stops at the next available milestone. The readout compares the nearest TESS sample within 1.6 minutes with the model evaluated at that sample time. Linear limb darkening and illustrative planet light are adjustable assumptions. The close-up may rescale the time axis to the published duration.

### Continue an observing project

- **Tonight** selects the current local observing night and ranks complete windows. The strip counts qualifying events from noon to noon. The conditional detection estimate uses your manual sky, extinction, readout, frame-loss and noise settings. The systematic floor defaults to 0.15 percentage points. The model assumes evenly distributed losses and a known shape. No live weather is used. Trial settings need testing on the actual instrument.
- [Compare eleven nights of HD 189733 b](https://gaia-playground.thecullenstudios.com/explorer/research/?target=HD%20189733%20b&tab=series). The Multi-night view combines normalized five-minute bins across cycles and reports exploratory timing offsets. Gold timing points have quality flags. A weighted linear trend requires at least three usable times with finite positive errors. Its formal uncertainty omits ephemeris errors. Export the timing CSV for a per-cycle breakdown. Keep spacecraft data, imports and simulations separate. The printable report in Light curve downloads as a self-contained HTML file.
- **Astrometry** uses the image list from Frames. Blink between exposures or load a virtual capture. Tap a source and record one position per frame. For images without usable TAN headers, pair at least four stars across the image with Gaia chart positions. Fit each frame separately. Auto-match refines a TAN header or manual fit using isolated centroids and requires six consistent matches. Field references remain fixed at catalog positions. A separate prediction for the host uses its matched Gaia position and velocity at J2017.5, extrapolated linearly to the UTC exposure midpoint. Only timed, non-simulated frames can display this residual. The match is unconfirmed and distortion, parallax and observer effects are omitted. Reject suspect matches independently. Linear sky motion does not correct for parallax. Track CSVs record the coordinate source. Save tracks before replacing frames or switching targets.
- [Open a transit documentary](https://gaia-playground.thecullenstudios.com/explorer/?film=HD%20189733%20b). Studio starts with a 20-second sequence and previews the transit. Play from the beginning to fly from the surrounding stars to the planetary system. The orbital overview uses illustrative phases and enlarged bodies. The final view synchronizes a modeled shadow and a relative light curve. Use Projects to save edits. Choose 16:9, 9:16 or 1:1. Square video uses 720 or 1080 pixels per side. Saved projects keep the framing and caption. Animated contact markers use the model timeline.

### Checks

Edit `dist/explorer/index.html` and `dist/explorer/studio.js` directly, then run `node scripts/stamp-versions.mjs`. Run `node scripts/studio-test.mjs --explorer` for all three export formats with an encoder double. Run `node scripts/lab-test.mjs` for the Gaia fit, rotated FITS, motion across RA zero, variable period, forecast and TESS stacking. The DOM tests use simulated viewport sizes and canvas drawing. Physical iPad and Mac validation, real camera calibration, and independent scientific checks remain open.

Run node scripts/orbit-test.mjs to include scripts/research-test.mjs. The optional node scripts/research-dom.cjs uses the same test modules as explorer-dom.cjs and exercises planning, virtual capture, FITS remeasurement and local logs. Validate with actual equipment and known calibration fields before relying on measurements.

## Gaia Explorer beta

[Open Explorer](https://gaia-playground.thecullenstudios.com/explorer/) or [start the TRAPPIST-1 journey](https://gaia-playground.thecullenstudios.com/explorer/?journey=TRAPPIST-1). The original Playground remains at the root URL. Explorer uses the same static catalog files, a separate Studio save slot and its own offline scope.

- The top bar switches between Sky, Space, Earth, Systems, Discover and Studio. Use Search or Command/Ctrl K to look across views. The back button retraces stops. In Space, open Performance for star counts, interactive quality and frame timing.
- On Earth, locate a host and choose **Find night**. The viewer samples the next 24 hours every five minutes, looking for the highest altitude above the horizon while the Sun is below −12°. The reticle marks the calculated direction independently of naked-eye visibility. **Fly to star** moves from near the Sun through the local catalog. **Explore** opens the planetary system, with orbital phases and surface appearances explicitly illustrative. **Close approach** pauses time and magnifies the true-scale scene. It requires a radius and a position.
- The Moon and seven other planets use [Astronomy Engine 2.1.19](https://github.com/cosinekitty/astronomy) by Don Cross. Its MIT notice is included in the distributed JavaScript. The Moon shows the computed lit fraction. Symbols are enlarged, atmospheric scattering is approximate, and the modern Solar System date is held fixed when advancing the stellar-motion slider. The display omits terrain and refraction. Stellar surface studies approximate color using temperature, limb darkening and procedural texture.
- The bookmark button and Studio Projects save named views and flights locally. Copy a link or export a JSON backup. Shared data is embedded in the link fragment. Exported files and links include names and settings. Device and custom coordinates are rounded to whole degrees when shared. Local browser data can be cleared or evicted. Shared views retain the sender’s sample size as a reference. Large downloads stay opt-in.
- **Download essentials** saves an offline pack for this origin, including the starter catalog, sky maps, ten detailed fields, planets, bright sky and built-in tours. Revisit /explorer/ on the same device. Refresh after a release. Online sky queries, extra tiles and larger samples still require internet. The service worker controls only Explorer.
- In Sky, **Resolve this field** pages through GAVO DR4 lite by source ID. A page holds up to 12,000 rows and a field up to 120,000. The viewer sends field coordinates and applies a magnitude cutoff. This is a sky-position survey, independent of the velocity-selected 3D volume. Catalog coverage and archive availability vary.

### Explorer maintenance and limits

Run `node scripts/shell-drift.mjs` to see whether Playground's shell or Studio changed since Explorer was last reconciled with them. Run `node scripts/orbit-test.mjs` for integration, solar and offline checks and `node scripts/check.mjs` for full catalog validation. The optional `node scripts/scale-test.mjs` repeats real group bounds to estimate CPU scheduling at larger counts. It does not create or render any extra sources. The 50M and 100M scenarios would require an estimated 1,856 MB and 3,656 MB of star buffers before browser overhead. The 30M level remains the largest real local selection.

For optional simulated-viewport tests, install linkedom 0.18.12 and @napi-rs/canvas 0.1.100 in a temporary Node environment. Run `node scripts/explorer-dom.cjs` and `node scripts/research-dom.cjs` from the repository root with those modules on NODE_PATH. The harnesses exercise DOM handlers and the 2D renderer. `tools/check.sh` installs both into `${TMPDIR:-/tmp}/gaia-testdeps` with `npm install --no-save` when they are missing and runs the harnesses.

Before wider distribution, check Safari on physical iPad and iPhone, macOS Safari and Windows Chromium. Verify touch, tab suspension, offline relaunch, hardware encoding, orientation, screen readers and recovery after memory pressure. Measurements from desktop tests do not establish device frame rates.

## Cinematic Studio

[Open Studio](https://gaia-playground.thecullenstudios.com/?studio=1) or use the film icon in the toolbar. The five flights use the Local 3D catalog. Direct links use `?studio=1` through `?studio=5` in menu order. Larger samples remain opt-in.

- **Flights** offers Our Cosmic Neighborhood, Worlds Beyond, The Moving Universe, Redshift / Blueshift and The Pale Blue Perspective. The last flight approaches the Sun. The host flight ends at TRAPPIST-1. Neither models planetary surfaces.
- **Camera** lets you orbit or look around, dolly, bank and move through the scene. Drag to rotate, pinch to zoom, pan with two fingers or Shift-drag, and use WASD to move. To orbit a specific star, fly to it in Explore and choose **Start from Explore**. Tracking applies its available velocity over a 100,000-year interval. Pivots with no measured motion stay fixed.
- Scrub, pose the camera and use **Keyframe** or K to store the shot. Select a diamond to update it. The Camera tab lets you retime and delete interior keys. Editing a preset replaces the single personal flight in this browser. Use Undo during the session. Clearing site data removes the saved flight.
- **Previous** and **Next** or the bracket keys jump between keys. In **Look**, changes create or update a gold key at the playhead. Each setting holds until its next change. My Flight saves locally in this browser.
- **Look** changes the grade, point size, hosts, trails and film titles. The year control in Camera sets the epoch of each key. Linear extrapolation is illustrative and becomes less certain far from the reference date.
- Choose **16:9** or **9:16**, set duration and export. Preview speed is independent of film length. With WebCodecs AVC, the renderer evaluates each frame at a fixed timestamp and encodes a silent 720p or 1080p MP4 at 24 or 30 fps. Exports use the full selected sample subject to view culling and color filters. Leave the tab visible. If H.264 encoding is unavailable, the studio offers live recording where supported. PNG capture and video retain source credits.

Run `node scripts/orbit-test.mjs` for camera, editor and frame timing checks. The editor test uses a DOM and encoder double. Test native codecs, playback and sharing separately on target devices.

## Explore

Open the Explore menu beside Local 3D. Smaller screens show a down arrow. In either full-screen viewer, drag to rotate, pinch to zoom, and use Controls to open the panel on smaller screens.

- [Planetary systems](https://gaia-playground.thecullenstudios.com/?system=TRAPPIST-1) includes 4,520 confirmed planets at 3,333 nearby hosts in the [NASA Exoplanet Archive composite table](https://exoplanetarchive.ipac.caltech.edu/). Of these, 4,510 have usable orbit sizes and 4,504 can animate. The common plane, phases and appearance are illustrative. Missing eccentricities use circular paths. Compare radii with Earth or display the actual size ratios when the data permits. The flux band alone does not establish habitability.
- [Scientific discovery](https://gaia-playground.thecullenstudios.com/?discover=6) filters Local 3D by color, absolute G magnitude, speed, proximity and closest approach. Drag a box on the color–magnitude diagram to isolate a population. Luminosity proxies are uncorrected for dust. Selections are exploratory. Predicted passes use constant velocities.
- [View from Earth](https://gaia-playground.thecullenstudios.com/?earth=1) starts at 10 pm in Columbus. Choose a city, enter coordinates in UTC, or request device location. The sky clock models the Sun and stellar horizon for 1900–2099 without terrain, refraction, Moon or planets. Stellar motion shifts positions up to one million years in either direction with the horizon orientation held fixed. Compare marks the original bright stars. This ignores gravity and stellar evolution. Only the selected catalog is propagated.
- Bright sky uses 25,570 stars with V < 7.5 from [HYG 4.1, David Nash / Astronexus](https://github.com/astronexus/HYG-Database), selected and repacked via `python scripts/pack-sky.py hygdata_v41.csv`. The adapted HYG data is distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Stars with missing distances are held fixed. The [Gaia option](https://gaia-playground.thecullenstudios.com/?earth=gaia) uses Local 3D’s first 150,000 sources with G magnitudes. Neither sample is a complete sky.

- **Sky map** shows starlight or density. Zoom in and choose **Resolve stars** for individual sources.
- **Local 3D** starts with 150,000 stars. The larger samples stream on demand and retain all earlier stars. Select a smaller sample to cancel loading and free extra buffers. The two largest levels are experimental. Browser and driver overhead is additional, and a device can run out of memory.

| Stars | Radius in light-years | Total download | Star buffers |
| --- | ---: | ---: | ---: |
| 5M | 1,553 | 101 MB | 236 MB |
| 10M | 2,283 | 201 MB | 416 MB |
| 12M | 2,526 | 242 MB | 488 MB |
| 15M | 2,883 | 303 MB | 596 MB |
| 20M | 3,483 | 404 MB | 776 MB |
| 30M | 4,838 | 607 MB | 1,136 MB |

- Adjust **Star brightness** and **Star size** separately. Dense fields reduce faint halos. The shader blends overlapping points by maximum channel intensity to preserve individual cores. Displayed brightness is illustrative.
- While moving, large samples start with up to 12M stars. Adaptive previews draw a representative subset, with the original sample restored after movement stops. A tap in a large sample uses a one-pixel depth test and an exact 32-bit row index. Original Gaia source IDs remain 64-bit.
- Above 2M the app keeps only IDs, bounds and trail samples alongside the full graphics buffer. Selected attributes are read back on demand. Expected buffer sizes exclude temporary decoding memory, browser copies and the canvas.
- **Exoplanet hosts** highlights confirmed systems against the star field. Use **Background stars** to adjust contrast, or **Hosts only** to isolate the markers. Color encodes the confirmed planet count. Tap a marker to inspect a system.
- **Local 3D** orbits the Sun by default. Search for a target or tap a star and choose **Fly to target**. Drag or press **Play** to orbit that star. The lower-left readout identifies the orbit center. Distance rings stay centered on the Sun.
- Pinch or scroll to zoom. A two-finger pan or Shift-drag sets a free orbit center. Tap **Sun** under the zoom controls to re-center and zoom out to the selected sample or host range. Press **H** to hide controls.

- **Motion trails** draws a sample of past trajectories with adjustable history and opacity. Select ±10k, ±100k or ±1M years under **Time range**. Long projections assume constant velocities and omit gravitational deflection. The time range and trail length are independent.
- Use **Full sample orbit** with **Stellar color** or **Radial velocity**, allow the download to finish and check **Sent to GPU** at the catalog epoch. During motion, adaptive preview may reduce the number of submitted points.

## Run locally

Serve the contents of `dist/` over HTTP. No build or package installation is needed.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [the sky map](http://127.0.0.1:8000/) or [hosts within 100 light-years](http://127.0.0.1:8000/?view=local&hosts=100#local-3d). WebGL 2 is recommended for the large samples. Run the camera and catalog checks from the repository root with Node.js 24.

```sh
node --check dist/app.js
node scripts/orbit-test.mjs
node scripts/check.mjs
```

## Production deployment

[Deploy Gaia Playground](https://github.com/SteveCullenMedia/gaiaplayground/actions/workflows/pages.yml) publishes the static `dist/` directory to the existing Cloudflare Pages project `gaia-playground`. Changes on `main` to the site, either validation script, or the deployment workflow trigger a release. Documentation-only changes skip deployment.

The workflow checks the app, camera controls, and catalog before deploying with Wrangler. It then compares the public HTML, JavaScript, and CSS with the checked-out files. A failure during verification can occur after the upload succeeds. Check the running release before retrying. To redeploy the current release manually, choose **Run workflow** on `main`. To roll back code, revert the relevant change on `main`.

Keep `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` in GitHub Actions secrets. The account token needs Pages Write on the hosting account. Restrict repository write access to trusted maintainers and review changes to workflows. To rotate the token, replace the secret, verify a deployment, then revoke the old token in Cloudflare.

After each release, check [the public site](https://gaia-playground.thecullenstudios.com/) and [the Pages hostname](https://gaia-playground.pages.dev/). Confirm that Local 3D loads the star sample, that **Hosts only** hides the background, and that switching it off restores the stars. The custom domain is already associated with the project. Normal releases require no DNS edits.

## Data and interpretation

The bundled December 2026 snapshots are documented in **Guide and sources** in the app.

- [ESA Gaia archive](https://gea.esac.esa.int/archive/) and [GAVO](https://reg.g-vo.org/__system__/dc_tables/show/tableinfo/gaia.dr4lite) supply stellar data. Ten detailed fields are included. Other deep zooms can send sky coordinates and a search radius to GAVO. The local catalog is a selection with measured radial velocities. Stellar motion uses straight-line extrapolation from J2017.5.
- The 12M through 30M tiers use 20 million additional distinct ESA records. The previous 12M and 15M selections were replaced because capped queries underrepresented some directions. This rebuild partitions by source ID across 192 sky tiles, recursively halving any range that reaches the 250,000-row limit. The common pool uses 0.63 ≤ parallax < 1.42847 mas, parallax over error above 10 and non-null radial velocity, proper motion and BP−RP. Extreme or unusable records are excluded. The nearest 20 million qualifying rows fill four distance bands of 2M, 3M, 5M and 10M. Each band is shuffled and spatially grouped for rendering. Each contains sources in all 768 order-3 HEALPix cells. The selection remains subject to Gaia coverage, extinction and measurement availability.
- [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu/) supplies the confirmed host overlay. Its 3,333 hosts within 2,283 light-years are independent of the selected Gaia sample. Unmarked stars may also have planets. The sky map has a separate candidate layer.
- Sky maps © ESA/Gaia/DPAC. Sandro Moreira and Andre Moitinho, University of Lisbon, Gaia Archive Visualisation Service. [Starlight](https://www.esa.int/media/about-us/directorates/science/gaia/the-milky-way-in-full-colour-from-gaia-s-data-release-4) and [density](https://www.esa.int/media/about-us/directorates/science/gaia/gaia-data-release-4-how-many-stars-per-pixel-of-milky-way) maps were adapted for contrast, color, crop, format and highlights under [CC BY-SA 3.0 IGO](https://creativecommons.org/licenses/by-sa/3.0/igo/).
- Inter is distributed with its [font license](dist/OFL.txt).

The white logo and mark come from the [Cullen Studios brand kit](https://thecullenstudios.com/brand/).
