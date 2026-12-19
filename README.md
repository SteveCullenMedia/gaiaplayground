# Gaia Playground

[Open Gaia Playground](https://gaia-playground.thecullenstudios.com/) · [Explore nearby exoplanet hosts](https://gaia-playground.thecullenstudios.com/?view=local&hosts=100#local-3d)

Explore the Milky Way in a browser. Switch between the sky as seen from the Solar System and a three-dimensional view of the stars around the Sun.

## Gaia Explorer beta

[Open Explorer](https://gaia-playground.thecullenstudios.com/explorer/) or [start the TRAPPIST-1 journey](https://gaia-playground.thecullenstudios.com/explorer/?journey=TRAPPIST-1). The original Playground remains at the root URL. Explorer uses the same static catalog files, a separate Studio save slot and its own offline scope.

- The top bar switches between Sky, Space, Earth, Systems, Discover and Studio. Use Search or Command/Ctrl K to look across views. The back button retraces stops. In Space, open Performance for star counts, interactive quality and frame timing.
- On Earth, locate a host and choose **Find night**. The viewer samples the next 24 hours every five minutes, looking for the highest altitude above the horizon while the Sun is below −12°. The reticle marks the calculated direction independently of naked-eye visibility. **Fly to star** moves from near the Sun through the local catalog. **Explore** opens the planetary system, with orbital phases and surface appearances explicitly illustrative. **Close approach** pauses time and magnifies the true-scale scene. It requires a radius and a position.
- The Moon and seven other planets use [Astronomy Engine 2.1.19](https://github.com/cosinekitty/astronomy) by Don Cross. Its MIT notice is included in the distributed JavaScript. The Moon shows the computed lit fraction. Symbols are enlarged, atmospheric scattering is approximate, and the modern Solar System date is held fixed when advancing the stellar-motion slider. The display omits terrain and refraction. Stellar surface studies approximate color using temperature, limb darkening and procedural texture.
- The bookmark button and Studio Projects save named views and flights locally. Copy a link or export a JSON backup. Shared data is embedded in the link fragment. Exported files and links include names and settings. Device and custom coordinates are rounded to whole degrees when shared. Local browser data can be cleared or evicted. Shared views retain the sender’s sample size as a reference. Large downloads stay opt-in.
- **Download essentials** saves an offline pack for this origin, including the starter catalog, sky maps, ten detailed fields, planets, bright sky and built-in tours. Revisit /explorer/ on the same device. Refresh after a release. Online sky queries, extra tiles and larger samples still require internet. The service worker controls only Explorer.
- In Sky, **Resolve this field** pages through GAVO DR4 lite by source ID. A page holds up to 12,000 rows and a field up to 120,000. The viewer sends field coordinates and applies a magnitude cutoff. This is a sky-position survey, independent of the velocity-selected 3D volume. Catalog coverage and archive availability vary.

### Explorer maintenance and limits

Run `python scripts/explorer.py` to regenerate Explorer HTML and the Studio adapter after changes to their sources. Run `node scripts/orbit-test.mjs` for integration, solar and offline checks and `node scripts/check.mjs` for full catalog validation. The optional `node scripts/scale-test.mjs` repeats real group bounds to estimate CPU scheduling at larger counts. It does not create or render any extra sources. The 50M and 100M scenarios would require an estimated 1,856 MB and 3,656 MB of star buffers before browser overhead. The 30M level remains the largest real local selection.

For optional simulated-viewport tests, install linkedom 0.18.12 and @napi-rs/canvas 0.1.100 in a temporary Node environment. Run `node scripts/explorer-dom.cjs` from the repository root with those modules on NODE_PATH. The harness exercises DOM handlers and the 2D renderer.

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
