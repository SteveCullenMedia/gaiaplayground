# Gaia Playground

[Open Gaia Playground](https://gaia-playground.thecullenstudios.com/) · [Explore nearby exoplanet hosts](https://gaia-playground.thecullenstudios.com/?view=local&hosts=100#local-3d)

Explore the Milky Way in a browser. Switch between the sky as seen from the Solar System and a three-dimensional view of the stars around the Sun.

## Explore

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
