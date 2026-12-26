# The nearest-star samples (`dist/local6`, first 1,000,000 rows)

Task 058, Dec 26, 2026. Supersedes the row swap of task 046.

## What the samples are

| Sample | Contents | Radius |
|---|---|---|
| 150K | the nearest rows of the complete list | 298.9 ly (app says 299) |
| 300K | same | 391.6 ly (392) |
| 500K | same | 486.3 ly (486) |
| 1M | all inside 486 ly, then 500,000 of the 624,238 sources out to the edge | 710.5 ly (711), where p1000 begins |

- **Complete list:** Gaia DR4 `gaiadr4.gaia_source`, `parallax_over_error > 10`, measured `radial_velocity`, distance `1000 / parallax`
  (inverse parallax, no zero-point or prior). No magnitude, colour or RUWE cut. ESA/Gaia/DPAC, https://gea.esac.esa.int/archive/ (TAP
  `https://gea.esac.esa.int/tap-server/tap`, read Dec 26, 2026). "Complete" means complete for these cuts, not every star.
- **Thinning in the 1M** beyond 486 ly uses a fixed hash of the source ID, so it does not depend on direction, brightness or colour.
- **Hosts and named stars** keep their row numbers. 44, 60 and 63 of them lie beyond the 150K, 300K and 500K radius (up to 326, 430 and
  537 ly). The tier's `reach` in app.js records that, and Studio's "Within N ly" line uses it.
- **Pages p1000 and above are unchanged.** Page sizes, group counts and the file format are unchanged.
- **DR4, not DR3.** The shipped rows carry ref_epoch 2017.5 and DR4 photometry. DR3 rows would mix releases.

## What changed from before

- 34,244 qualifying sources within 100 pc were missing from the sample, 351 of them brighter than G 6.
- 113,305 rows left the 1M (farther stars, replaced by nearer ones or thinned out). Apart from 500K-1M thinning they were real
  qualifying sources beyond 486 ly; they are in no larger tier either, because p1000 onward starts at 711 ly.
- 120,093 rows that had no temperature now carry DR4 `teff`. The first download had missed it for most nearby stars, and Temperature
  mode would otherwise have shown bright patches where the new rows are.

## Rebuild

```sh
python3 scripts/fetch-gaia-nearby.py CACHE     # 230 MB, resumes; the archive throttles, so allow up to an hour
python3 scripts/pack-local6.py CACHE           # pages, and the starter and tier numbers in dist/app.js
node scripts/etz-test.cjs --write              # the Earth Transit Zone snapshot reads these rows
node scripts/stamp-versions.mjs
node scripts/sample-coverage-test.cjs          # in the gate
```

`pack-local6.py CACHE --check` compares a rebuild with the shipped files. The packer prints the SHA-256 of the sorted source IDs:
`921007fda146484866563b361c96d1e32b9c4c81edd3142f25b7d14a16cbb521`. The download is not committed.

## Open

- A true 326 ly sphere at the default would need 189,002 rows, not 150,000: page sizes and every page's start index would change (all
  41 files), and first load would grow by about a quarter. Kept 150,000 and stated the real radius instead.
- Pages p1000 to p4750 come from the same first download and may be short in places. Not measured.
