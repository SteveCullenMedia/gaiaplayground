# 073: independent science review of spectra (061) and direct images (062)

Reviewer: a session that built neither. Date: 2026-12-26.

## Summary (spectra)
- 50 spectra, 28 planets: all checked. 23 entries had wording changed; 27 agree as written. No data point changed.
- The three that mattered most: WASP-12 b said the opposite of the paper on carbon-to-oxygen; 55 Cnc e MIRI gave a conclusion the paper does not draw; TRAPPIST-1 b/c stated stellar contamination without the assumption it rests on.

## Method and limits
- Archive side: `scripts/pack-spectra.py` re-run on freshly fetched Archive files. It asserts planet, file, bibcode, spectrum type and facility; instrument and Archive notes read from each file header. The re-pack before editing was byte-identical, and points are identical after.
- Paper side: every paper and dissent downloaded from arXiv (preprint, not the journal's typeset version). Abstracts read; specific claims (significances, wavelengths, hedges) searched and read in the body. This is not a page-by-page reading of 42 papers. "(abstract)" marks entries checked against the abstract alone.
- DOIs in the curation resolve at doi.org.

## Spectra, entry by entry
| ok | Planet | Spectrum | Source read | Result |
|---|---|---|---|---|
| ✓ | WASP-39 b | NIRSpec PRISM | arXiv:2211.10487 | Agrees. |
| ✓ | WASP-39 b | MIRI LRS | arXiv:2407.07965 | Agrees. |
| ✓ | WASP-96 b | NIRISS SOSS | arXiv:2305.17001 | Agrees. |
| ✓ | HD 209458 b | NIRCam | arXiv:2310.03245 | Agrees. |
| ✓ | HD 189733 b | NIRCam | arXiv:2407.06163 | Agrees. |
| ✓ | HD 189733 b | MIRI LRS, eclipse 1 | arXiv:2409.11395 (abstract) | Agrees. |
| ✓ | K2-18 b | NIRSpec G395H | arXiv:2309.05566; 2501.18477 (abstract) | Agrees. |
| ✓ | K2-18 b | NIRISS SOSS | arXiv:2309.05566; 2501.18477 (abstract) | Agrees. |
| ✓ | K2-18 b | MIRI LRS | arXiv:2504.12267; 2504.15916 (abstract) | Fixed: "not evidence that there is life" was ours, not the authors'; moved to the planet note. Added their abiotic-source caveat. |
| ✓ | TRAPPIST-1 b | MIRI eclipses | arXiv:2412.11627 | Fixed: added the authors' preference (bare rock physically more plausible; atmosphere still open). |
| ✓ | TRAPPIST-1 b | NIRSpec PRISM transit | arXiv:2412.16541 | Fixed: stellar origin now states its assumption (b, c bare or thin air). |
| ✓ | TRAPPIST-1 c | MIRI eclipse | arXiv:2306.10150 | Agrees. |
| ✓ | TRAPPIST-1 c | NIRSpec PRISM transit | arXiv:2412.16541 | Fixed: same assumption; our Archive remark moved to the planet note. |
| ✓ | TRAPPIST-1 e | NIRSpec PRISM, visit 1 | arXiv:2509.05414; 2509.05407 (abstract) | Fixed (shared text): companion study is inconclusive on "an atmosphere", not "any other"; neither model explains every feature. |
| ✓ | TRAPPIST-1 e | NIRSpec PRISM, visit 2 | arXiv:2509.05414; 2509.05407 (abstract) | Fixed (shared text): companion study is inconclusive on "an atmosphere", not "any other"; neither model explains every feature. |
| ✓ | TRAPPIST-1 e | NIRSpec PRISM, visit 3 | arXiv:2509.05414; 2509.05407 (abstract) | Fixed (shared text): companion study is inconclusive on "an atmosphere", not "any other"; neither model explains every feature. |
| ✓ | TRAPPIST-1 e | NIRSpec PRISM, visit 4 | arXiv:2509.05414; 2509.05407 (abstract) | Fixed (shared text): companion study is inconclusive on "an atmosphere", not "any other"; neither model explains every feature. |
| ✓ | LHS 475 b | NIRSpec G395H | arXiv:2301.04191 | Agrees. |
| ✓ | WASP-17 b | MIRI LRS | arXiv:2310.08637 | Added the weaker 2.6σ over a generic haze. |
| ✓ | WASP-17 b | NIRISS SOSS, R=100 | arXiv:2412.03675 | Added: H⁻ is not expected in chemical equilibrium. |
| ✓ | WASP-107 b | MIRI LRS | arXiv:2311.12515 | Silicate significance now "over simpler clouds". |
| ✓ | WASP-107 b | NIRSpec G395H | arXiv:2405.11027 | Agrees. |
| ✓ | GJ 1214 b | MIRI dayside | arXiv:2305.06240 | Strength reworded: the >3σ is for absorption features, not for water. |
| ✓ | GJ 1214 b | MIRI transit | arXiv:2305.06240 | Agrees. |
| ✓ | GJ 1214 b | NIRSpec G395H transit | arXiv:2410.10183 | Agrees. |
| ✓ | 55 Cnc e | NIRCam eclipse | arXiv:2405.04744; 2407.12898 | Reworded: "likely rich in CO₂ or CO", magma ocean "could" supply it; added >2σ strength. |
| ✓ | 55 Cnc e | MIRI eclipse | arXiv:2405.04744; 2407.12898 | Fixed: "no clear molecular features" is not in the paper. Now its MIRI conclusion (too cool for bare lava under rock vapour). |
| ✓ | WASP-43 b | MIRI dayside | arXiv:2401.13027 | Agrees. |
| ✓ | WASP-80 b | NIRCam transit | arXiv:2309.04042 | Agrees. |
| ✓ | WASP-80 b | NIRCam eclipse | arXiv:2309.04042 | Agrees. |
| ✓ | LHS 1140 b | NIRISS SOSS | arXiv:2406.15136 | Added: "either no air or, more likely, a heavier atmosphere". |
| ✓ | LHS 1140 b | NIRSpec G235H | arXiv:2403.13265 (abstract) | Agrees. |
| ✓ | LHS 1140 b | NIRSpec G395H | arXiv:2403.13265 (abstract) | Agrees. |
| ✓ | TOI-270 d | NIRSpec G395H, low resolution | arXiv:2403.03244 | Agrees. |
| ✓ | WASP-18 b | NIRISS dayside | arXiv:2301.08192 | Agrees. |
| ✓ | GJ 486 b | NIRSpec transit | arXiv:2305.00868; 2408.15123 | Dissent reworded: "inconsistent with ... suggest". |
| ✓ | GJ 486 b | MIRI eclipse | arXiv:2408.15123 | Added: a thin atmosphere with little H₂O or CO₂ also fits. |
| ✓ | WASP-121 b | NIRSpec G395H transit | arXiv:2506.02199 | Reworded: SiO detected 5.2σ; H₂O, CO "apparent"; dissociation is "evidence". |
| ✓ | GJ 436 b | NIRCam F322W2 eclipse | arXiv:2502.17418 (abstract) | Agrees. |
| ✓ | GJ 436 b | NIRCam F444W eclipse | arXiv:2502.17418 (abstract) | Agrees. |
| ✓ | GJ 436 b | MIRI LRS eclipse | arXiv:2502.17418 (abstract) | Agrees. |
| ✓ | LTT 9779 b | NIRISS SOSS transit | arXiv:2401.15548 (abstract) | Agrees. |
| ✓ | WASP-69 b | NIRCam dayside, binned | arXiv:2406.15543 | CH₄ now "no strong features". |
| ✓ | WASP-69 b | MIRI LRS dayside | arXiv:2406.15543 | Agrees. |
| ✓ | HAT-P-26 b | NIRSpec G395H | arXiv:2509.16082 | Added ln B < 0.5 to the marginal H₂S, CO. |
| ✓ | HAT-P-11 b | Hubble WFC3 | arXiv:1409.8349 | Agrees. |
| ✓ | WASP-12 b | Hubble WFC3 | arXiv:1504.05586 | Fixed: said the fits do not settle C/O; the equilibrium fit rules out C/O > 1 at >3σ. |
| ✓ | WASP-76 b | Hubble WFC3 transit | arXiv:2005.02374 | Agrees. |
| ✓ | WASP-76 b | Hubble WFC3 eclipse | arXiv:2005.02374 | Fixed: water was "detected"; abstract says "suggests" with TiO, so now tentative. |
| ✓ | KELT-9 b | Hubble WFC3 eclipse | arXiv:2101.00469; 2211.10297 | Added: with Hubble alone only TiO and VO were needed. Dissent quote checked. |

## Direct images (062), system by system
Checked against the astrometry in each discovery or measurement paper (arXiv; Sutlieff et al. from ESO's copy) and against the release images downloaded again from ESO and ESA/Webb. Every planet's direction in its picture agrees with the published position angle where the release states an orientation. Picture pixels were not changed. Licences were not re-checked.

| ok | System | Scale bar check | Separations against the source | Result |
|---|---|---|---|---|
| ✓ | HR 8799 | Fitting scale, rotation and star position to the four offsets gives 162.3 px/″, the card's value. The ±8% spread comes from the star symbol, about 5 px off. | Offsets match Balmer et al. Table 2 (arXiv:2503.13608). | d uncertainty 8 → 7 mas. |
| ✓ | 51 Eri | One planet only. | Offsets match Balmer Table 2. | Spread 5% → 8% (same symbol placement issue). |
| ✓ | bet Pic | 300 px/″; ESO's field of view gives 296. | d: 1126.9 ± 3.9 mas, 3 Dec 2025 (Sutlieff et al.). | b now says "No measured separation shown". |
| ✓ | HD 95086 | 592 px/″; position angle matches Rameau (151.8°). | 623.9 ± 7.4 mas (arXiv:1305.7428). | ESO's circle is 244 px = 0.41″ ≈ 36 AU radius, not 30: now labelled as ESO's, with the mismatch stated. |
| ✓ | TYC 8998-760-1 | Two planets agree to 0.6%. ESO's field of view (0.05′, a coarse figure) does not fit and is not used. | b 1708 ± 3, c 3380 ± 6 mas (arXiv:2007.10991). | c uncertainty was 1 mas. |
| ✓ | PDS 70 | ESO's 0.02′ field would imply 1667 px/″. The paper's disc figure (Fig. B.1) puts the bright arc about 0.30″ out, about 1080 px/″; card 1076. | 192 ± 8 mas, 24 Feb 2018 (arXiv:1806.11567). | Agrees. |
| ✓ | AF Lep | The right panel's pixel blocks are 14 release px: SPHERE IFS sampling (7.46 mas) gives about 1877 px/″; card 1881. | De Rosa 338.7 ± 6.4 mas (arXiv:2302.06332); Mesa 332 to 335 mas (arXiv:2302.06213). | Team per panel stays unstated. Card now says whose separation it shows. Credit matches ESO's. |
| ✓ | 2M1207 | Position angle 126° in the picture, 125.4° published. | 772 ± 4 mas (Chauvin et al. 2005). | Agrees. |
| ✓ | TWA 7 | Direction matches the offsets. | −1.10, +1.01″ → 1493 ± 30 mas (arXiv:2502.15081). | Added that the paper calls a planet the best explanation. |
| ✓ | eps Ind A | 116.1 px/″ from the publisher's field of view; agrees with the measured separation to 0.8%. | 4.114 ± 0.010″ on 3 Jul 2023, the picture's night (Matthews et al., arXiv:2503.01599, Extended Data Table 2, F1550C). | See below. |

**One departure from the brief.** It asked that eps Ind b say "no measured separation shown". 062 could not fetch the paper's astrometry; it is on arXiv and is for this picture's date, so the card now shows it as Measured, with the DOI. bet Pic b has no tabulated value and shows none.
