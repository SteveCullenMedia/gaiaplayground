# Gaia Playground

[Open Gaia Playground](https://gaia-playground.thecullenstudios.com/) · [Explore nearby exoplanet hosts](https://gaia-playground.thecullenstudios.com/?view=local&hosts=100#local-3d)

Explore the Milky Way in a browser. Switch between the sky as seen from the Solar System and a three-dimensional view of the stars around the Sun.

## Explore

- **Sky map** shows starlight or density. Zoom in and choose **Resolve stars** for individual sources.
- **Local 3D** starts with 150,000 stars. Select larger samples in **Layers** to load up to 10 million stars on demand. The largest sample downloads about 201 MB of star data on a cold load.
- **Exoplanet hosts** highlights confirmed systems against the star field. Use **Background stars** to adjust contrast, or **Hosts only** to isolate the markers. Color encodes the confirmed planet count. Tap a marker to inspect a system.
- **Local 3D** orbits the Sun by default. Search for a target or tap a star and choose **Fly to target**. Drag or press **Play** to orbit that star. The lower-left readout identifies the orbit center. Distance rings stay centered on the Sun.
- Pinch or scroll to zoom. A two-finger pan or Shift-drag sets a free orbit center. Tap **Sun** under the zoom controls to re-center and zoom out to the selected sample or host range. Press **H** to hide controls.

## Run locally

Serve the contents of `dist/` over HTTP. No build or package installation is needed.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [the sky map](http://127.0.0.1:8000/) or [hosts within 100 light-years](http://127.0.0.1:8000/?view=local&hosts=100#local-3d). WebGL 2 is recommended for the large samples. To check the bundled data, run `node scripts/orbit-test.mjs
node scripts/check.mjs` from the repository root with Node.js 22 or newer.

## Cloudflare Pages

The Pages project is `gaia-playground` and uses **Direct Upload**. The site is static. Upload the `dist` folder with its paths intact, or run these commands from the repository root with a recent Node.js installation and access to the Cloudflare account. The production branch is `main`.

```sh
node scripts/orbit-test.mjs
node scripts/check.mjs
npx wrangler@4 pages deploy dist --project-name=gaia-playground --branch=main
```

For a dashboard upload, use **Workers & Pages → gaia-playground → Create deployment → Production**. Select `dist` as the site folder. When using a ZIP, put `index.html` at the archive root. Exclude the Git repository metadata and local configuration files. A push to GitHub alone does not update Direct Upload projects.

After each release, check [the public site](https://gaia-playground.thecullenstudios.com/) and [the Pages hostname](https://gaia-playground.pages.dev/). Confirm that Local 3D loads the star sample, that **Hosts only** hides the background, and that switching it off restores the stars. The custom domain is already associated with the project. Normal releases require no DNS edits.

## Data and interpretation

The bundled December 2026 snapshots are documented in **Guide and sources** in the app.

- [ESA Gaia archive](https://gea.esac.esa.int/archive/) and [GAVO](https://reg.g-vo.org/__system__/dc_tables/show/tableinfo/gaia.dr4lite) supply stellar data. Ten detailed fields are included. Other deep zooms can send sky coordinates and a search radius to GAVO. The local catalog is a selection with measured radial velocities. Stellar motion uses straight-line extrapolation from J2017.5.
- [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu/) supplies the confirmed host overlay. Its 3,333 hosts within 2,283 light-years are independent of the selected Gaia sample. Unmarked stars may also have planets. The sky map has a separate candidate layer.
- Sky maps © ESA/Gaia/DPAC. Sandro Moreira and Andre Moitinho, University of Lisbon, Gaia Archive Visualisation Service. [Starlight](https://www.esa.int/media/about-us/directorates/science/gaia/the-milky-way-in-full-colour-from-gaia-s-data-release-4) and [density](https://www.esa.int/media/about-us/directorates/science/gaia/gaia-data-release-4-how-many-stars-per-pixel-of-milky-way) maps were adapted for contrast, color, crop, format and highlights under [CC BY-SA 3.0 IGO](https://creativecommons.org/licenses/by-sa/3.0/igo/).
- Inter is distributed with its [font license](dist/OFL.txt).
