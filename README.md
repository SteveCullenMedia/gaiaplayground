# Gaia Playground

[Open Gaia Playground](https://gaia-playground.thecullenstudios.com/) · [Explore nearby exoplanet hosts](https://gaia-playground.thecullenstudios.com/?view=local&hosts=100#local-3d)

Explore the Milky Way in a browser. Switch between the sky as seen from the Solar System and a three-dimensional view of the stars around the Sun.

## Explore

- **Sky map** shows starlight or density. Zoom in and choose **Resolve stars** for individual sources.
- **Local 3D** starts with 150,000 stars. Select larger samples in **Layers** to load up to 15 million stars on demand. The 10M, 12M and 15M samples transfer approximately 201, 242 and 303 MB respectively on a cold load. At 15M the decoded catalog occupies 540 MB plus 420 MB of vertex data on the GPU before framebuffers and browser overhead. Start with 12M on a tablet. Selecting a lower tier releases the extra pages.
- **Exoplanet hosts** highlights confirmed systems against the star field. Use **Background stars** to adjust contrast, or **Hosts only** to isolate the markers. Color encodes the confirmed planet count. Tap a marker to inspect a system.
- **Local 3D** orbits the Sun by default. Search for a target or tap a star and choose **Fly to target**. Drag or press **Play** to orbit that star. The lower-left readout identifies the orbit center. Distance rings stay centered on the Sun.
- Pinch or scroll to zoom. A two-finger pan or Shift-drag sets a free orbit center. Tap **Sun** under the zoom controls to re-center and zoom out to the selected sample or host range. Press **H** to hide controls.

- **Motion trails** draws a sample of past trajectories with adjustable history. Select ±10k, ±100k or ±1M years under **Time range**. Long projections assume constant velocities and omit gravitational deflection. The time range and trail length are independent.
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
- The 12M and 15M selections add five million distinct IDs from the ESA archive table `gaiadr4.gaia_source`. Queries used batches of `random_index` with separate southern-sky coverage, parallax from 1 to 1.428 mas, parallax over error above 10, valid proper motion, radial velocity and BP−RP. The first two million additional stars lie below 820 pc, the next three million extend to 1,000 pc. The sample is incomplete, with uneven coverage. Sampling and distance boundaries can create apparent density changes. The app transforms ICRS position, proper motion and radial velocity into Galactic Cartesian coordinates. Missing temperatures are excluded from temperature mode. The extension was checked for duplicate IDs against all ten million earlier stars.
- [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu/) supplies the confirmed host overlay. Its 3,333 hosts within 2,283 light-years are independent of the selected Gaia sample. Unmarked stars may also have planets. The sky map has a separate candidate layer.
- Sky maps © ESA/Gaia/DPAC. Sandro Moreira and Andre Moitinho, University of Lisbon, Gaia Archive Visualisation Service. [Starlight](https://www.esa.int/media/about-us/directorates/science/gaia/the-milky-way-in-full-colour-from-gaia-s-data-release-4) and [density](https://www.esa.int/media/about-us/directorates/science/gaia/gaia-data-release-4-how-many-stars-per-pixel-of-milky-way) maps were adapted for contrast, color, crop, format and highlights under [CC BY-SA 3.0 IGO](https://creativecommons.org/licenses/by-sa/3.0/igo/).
- Inter is distributed with its [font license](dist/OFL.txt).

The white logo and mark come from the [Cullen Studios brand kit](https://thecullenstudios.com/brand/).
