# Eshott: obstacles beyond the runway ends (LIDAR-measured)

Researched 2026-11-27. Numbers are in `eshott-obstacles.json` beside this file.

## Headline

- **LIDAR was obtained.** Environment Agency 1 m first-return DSM and DTM, both from one National LIDAR Programme flight on **10 Dec 2018** (survey 18-299, tile NZ1595, leaf-off winter). Heights below are as of that date. Trees have had eight growing seasons since.
- The LIDAR agrees with the legacy flying orders on where the trees are. Its heights are lower than the flying orders' figures, which fits growth since 2018 and leaf-off under-reading.
- **01 end** (landing 01, climb-out from 19): a wood across the extended centreline from about 80 m to 150 m out, 21-26 ft in 2018. The flying orders say 35 ft at about 90 m.
- **19 end** (landing 19, climb-out from 01): nothing 1 m or taller for the first 413 m.
- **07 end** (landing 07, climb-out from 25): a 15 ft shelterbelt alongside, 23-35 m south of the centreline. A road crosses at 44 m. Woodland and scrub run across the centreline from 51 m out to the A1 at 273 m, 14-19 ft within 150 m. The ground rises 15 ft over 600 m.
- **25 end** (landing 25, climb-out from 07): only low items, 4-5 ft, at 11-61 m out. Imagery from Sept 2024 shows straw-bale stacks parked on the old runway on and beside the centreline 28-140 m out. LIDAR cannot measure those, because they were not there in 2018. The ground falls 17 ft over 600 m.

## Runway ends used

Tarmac ends are the OpenStreetMap runway way end nodes. Way 112184241 is 01/19, and way 205796039 is 07/25, still tagged 08/26 in OSM. On Esri imagery dated 2024-09-17 the OSM end nodes sit at the threshold markings to within about 5 m, which is about the imagery's own georeferencing error. Elevation is the LIDAR DTM, the median of 5 x 5 m at the end, in ft ODN (about AMSL).

| End | Lat | Lon | Elev (ft) | Outward true bearing | Terrain beyond the end (ft relative to the end, at 100 / 300 / 600 m) |
|---|---|---|---|---|---|
| 01 | 55.274061 | -1.722786 | 200 | 188.7 | +1 / 0 / -2 (dip of -16 at 400 m) |
| 19 | 55.279324 | -1.721380 | 196 | 8.7 | -1 / +2 / -2 |
| 07 | 55.279313 | -1.722540 | 199 | 250.8 | 0 / +6 / +15 |
| 25 | 55.280753 | -1.715292 | 187 | 70.8 | -2 / -6 / -17 |

OSM lengths are 593 m for 01/19 (Pooleys: 610 m) and 488 m for 07/25 (Pooleys: 500 m). The tarmac falls about 12 ft from 07 to 25, about 0.75%.

## Per-end table (tarmac)

Area: the extended centreline from 0 to 600 m beyond the end, half-width 30 m at the end and widening by 10% of the distance, so 90 m at 600 m. "AGL" is height above local ground. "Above end" is height above the runway-end elevation. Angle and gradient run from the runway end at ground level. Side is the compass side of the extended centreline.

| End (landing on / climb-out from) | Nearest obstacle >= 10 ft | Nearest >= 20 ft | Most constraining in the splay | Most constraining within 15 m of the centreline |
|---|---|---|---|---|
| **01** (land 01 / climb-out 19) | 79 m out, 37 m W: wood edge, 14 ft AGL, 16 ft above end | 109 m out, 24 m W: wood, 25 ft AGL, 26 above end | 90 m out, 34 m W: tree 21 ft AGL, 22 ft above end: **4.3 deg, 7.5%**. The same angle again at 148 m, 45 m W: 35 ft tree | 113 m out, 5 m W: 26 ft AGL, 27 above end: **4.1 deg, 7.2%** |
| **19** (land 19 / climb-out 01) | 414 m out, 36 m W: trees 27 ft AGL, 26 above end | same | 420 m, 34 m W: 26 ft above end: **1.1 deg, 1.9%** | 505 m, on the centreline: 21 ft AGL, 20 above end: **0.7 deg, 1.2%** |
| **07** (land 07 / climb-out 25) | 10 m out, 31 m S: shelterbelt, 15 ft AGL (max at 13 m) | 175 m, 12 m N: wood 24 ft AGL | Beyond 30 m: 31 m out, 32 m S: shelterbelt 10 ft: **5.7 deg, 10%** (splay edge) | 61 m out, 2 m S: wood edge 14 ft AGL, 15 above end: **4.2 deg, 7.4%** |
| **25** (land 25 / climb-out 07) | 586 m, 30 m N: 13 ft fence or hedge, 2 ft BELOW end level | none within 600 m | 24 m out, 31 m N: hedge or fence 4 ft: 3.4 deg, 6.0% (splay edge) | 35 m out, 6 m S: items 5 ft: **2.4 deg, 4.1%** |

Further out (150-600 m), the obstacles with the biggest angle:
- **01**: 35 ft trees at 143-156 m, 33-45 m W (4.3 deg). Wood up to 48 ft AGL at 395-489 m, but the ground dips there, so the top is only 37 ft above the end (1.5 deg).
- **19**: nothing above 1.1 deg.
- **07**: the wood belt along the A1 reaches 29 ft AGL at 244 m, 27 m S (33 ft above the end). A wood at 333-566 m, 14-83 m S reaches 57 ft AGL and, with the rising ground, 67 ft above the end at 494 m (2.4 deg at 457 m). A house at 430-445 m, 67-74 m S, stands 35 ft above the end.
- **25**: nothing above end level.

Roads crossing the extended centreline within 600 m (OSM). Their vehicles are not in the LIDAR.
- 01: airfield road at 22 m; minor roads at 94 m and 150 m; **A1 at 240 m**.
- 19: minor road at 513 m.
- 07: minor road at 44 m; **A1 at 273 m**.
- 25: farm track at 591 m.

## What is within 150 m of each end

Measured: LIDAR, Dec 2018, objects 1 m or taller. The other lines in each list come from OSM or 2024 imagery, as marked.

**01** (south of the 01 threshold):
- Apron and grass for the first 78 m; nothing measured.
- Airfield road crossing at 22 m (OSM).
- Wood (OSM natural=wood): from 78 m on the west side and 94 m across the centreline, out to 145 m and spanning 42 m E to 43 m W. Max 26 ft AGL at 119 m, 8 m E; 90th percentile 18 ft. The loop road runs through it at 94 m.
- Small items of 5 ft at 89-91 m, 31-34 m E, and at 128-138 m, 37-42 m E.
- Trees of 35 ft at 143-150 m, 34-45 m W.

**19** (north of the 19 threshold):
- The 07/25 tarmac, then rough ground and a farm track. Nothing 1 m or taller.
- OSM maps hedges at 67-150 m, 7-38 m off the centreline. LIDAR shows them under 1 m, so they are cut low, gappy or gone.

**07** (west of the 07 threshold):
- Shelterbelt of conifers (OSM landuse=forest), 0-53 m out, 23-35 m S. Max 15 ft at 13 m; 90th percentile 11 ft. It also runs back east alongside the runway, outside this area.
- Minor road crossing at 44 m (OSM).
- Wood and scrub (OSM natural=wood/scrub): from 51 m out across the whole width, 30 m S to 34 m N, out past 150 m. Max 19 ft at 105 m, 10 m S; 90th percentile 12 ft.
- Scattered scrub of 6-13 ft at 70-128 m, 26-37 m S.

**25** (east of the 25 threshold):
- A line of low blocks or bales runs diagonally across the extended centreline, from about 11 m out and 29 m N to about 61 m out and 10 m S (2024 imagery). LIDAR measured parts of it in 2018: 4 ft at 24 m, 31 m N, and 5 ft at 31-37 m, 4-11 m S. This matches the legacy order's "fence (and potential farm machinery) 25 m before threshold".
- OSM hedges run along both sides: 13-150 m out, 27-29 m N, and 0-19 m and 60-150 m out, 13-37 m S. LIDAR shows them under 1 m apart from the 4 ft cells.
- **Not in the LIDAR:** 2024-09-17 imagery shows rows of stacked straw bales on the old runway at 28-140 m out, from 19 m N to 8 m S of the centreline. Their heights cannot be measured from imagery. A typical stack of small bales is 2-4 m (7-13 ft), but that is an estimate, not a measurement. This is the likeliest spot for the landowner's machinery and stacks; it is all hard standing.

## Grass strips (low confidence)

Neither strip is in OSM. Sept 2024 imagery shows mown bands: one along the east side of the 01/19 tarmac, about 15 m east of its centreline, and one along the south side of 07/25, about 20 m south. Together they form an L that meets at the runway junction.
- 25G end: estimated at the old runway edge, about 20 m south of the 25 tarmac end.
- 07G end: estimated 400 m west of the 25G end, which lands at the east edge of the 01/19 tarmac.
- 19G end: estimated beside the 19 tarmac end.
- 01G end: estimated 550 m south of the 19G end. That length is the one on both the Pooleys plate and the airfield website. **The 610 m in the brief does not match either source.**

The ends could be wrong by 30 m. Results, stored under `ends.01G` and the others in the JSON:
- **01G**: about 48 m north of the tarmac 01 end, so the same wood is further out. Nearest obstacle 10 ft or taller at 144 m; most constraining 26 ft AGL at 163 m, 18 m W: 3.1 deg, 5.4%.
- **19G**: clear to 395 m. First obstacle 30 ft at 398 m, 70 m E: 1.2 deg.
- **07G**: about 90 m east of the tarmac 07 end. The approach crosses the 01/19 tarmac, then the shelterbelt runs across the centreline from 61 m to 140 m, 13-16 ft. Most constraining 13 ft AGL (15 ft above the end) at 66 m: 4.1 deg, 7.1%.
- **25G**: like the tarmac 25. Bale or block line 5 ft at 35 m: 2.5 deg.

## Published obstacle information

Legacy flying orders, https://purple-aviation-8na2.squarespace.com/flying-orders . The page is undated; a circuit image is dated January 2018. It uses the old designators: 08R/26L are today's 07/25, and 01R/19L are the tarmac 01/19. Quoted:
- 01R: "Trees estimated to be 35ft tall approximately 90m from touchdown". The LIDAR has the wood at 78-150 m, 21-26 ft near the centreline in 2018.
- 19L: "take care with trees on climb out". That is the same wood, beyond the 01 end.
- 08R: "20-25ft trees approximately 55m from touchdown". The LIDAR has the wood edge at 51-61 m, 14-19 ft in 2018.
- 26L: "take care with trees on climb out & fence (and potential farm machinery) 25m before threshold". Climb-out from 26/25 passes over the 07-end woods. The fence matches the 4-5 ft line at 11-61 m.

Live operator page, https://www.eshottairfield.com/pilot-info : "Pilots must be above 20ft at our boundary fences". It gives no obstacle data.

The UK AIP (ENR 5.4 en-route obstacles) was not checked. It lists tall structures, typically 300 ft and up, and nothing near the runway ends is that tall.

## Method

1. Rasters came by WCS 2.0.1 GetCoverage, GeoTIFF, EPSG:27700, for E 416900-419000, N 596900-599300.
   - First-return DSM: https://environment.data.gov.uk/spatialdata/lidar-composite-digital-surface-model-first-return-dsm-1m/wcs , coverage `df4e3ec3-315e-48aa-aaaf-b5ae74d7b2bb__Lidar_Composite_Elevation_FZ_DSM_1m`.
   - DTM: https://environment.data.gov.uk/spatialdata/lidar-composite-digital-terrain-model-dtm-1m/wcs , coverage `13787b9a-26a4-4775-8523-806d13af58fc__Lidar_Composite_Elevation_DTM_1m`.
   - A last-return DSM was fetched for checking: https://environment.data.gov.uk/spatialdata/lidar-composite-digital-surface-model-last-return-dsm-1m/wcs .
   - Licence: Open Government Licence v3.0. Attribution: "Contains Environment Agency information (c) Environment Agency and/or database right".
2. Survey date: from the EA survey index WFS, https://environment.data.gov.uk/spatialdata/survey-index-files/wfs . The NLP index catalogue and the LIDAR Composite 1m DTM and first-return DSM 2022 extents all give polygon P_10692, flown 2018-12-10, survey "18-299", season 2018/2019, delivered 2019-12-06. It is the only NLP survey covering the site.
3. nDSM = DSM minus DTM. Cells 1 m or taller inside each end's area were grouped into objects. Objects of fewer than 4 cells were dropped from the "nearest" figures.
4. One artefact was excluded: 312 m beyond the 25 end, on the centreline, scattered 8-31 m returns over bare concrete. The 2024 imagery shows nothing there; it reads as birds in flight.
5. OSM: woods, hedges, fences, buildings, power lines and roads came from the Overpass mirror https://maps.mail.ru/osm/tools/overpass/api/interpreter . Licence ODbL, (c) OpenStreetMap contributors. No power lines or masts fall within any area.
6. Imagery: Esri World Imagery, Vantor WorldView-3 "Vivid", 0.31 m, captured **2024-09-17**, per the service's citation layer. It was used only to check positions and identify objects. It is not redistributable.

## Confidence and caveats

- **Tree growth, 2018 to 2026.** Treat every vegetation height as a minimum.
  - Young conifers in shelterbelts can add 0.3-0.6 m a year, so 2-5 m (8-16 ft) over 8 seasons. This applies to the 07-end shelterbelt and the woods on both sides of the 07 end.
  - Mature broadleaves add much less.
  - The flying orders' 35 ft (01) and 20-25 ft (07) are higher than the 2018 LIDAR. That fits.
  - For planning: LIDAR plus 10 ft, or the flying-orders figure, whichever is higher. That is a suggestion, not a measured value.
- **Leaf-off survey.** In a December flight, first returns from bare deciduous crowns can fall below the true crown top, often by about 0.5-1 m. Conifers are captured well.
- **1 m grid.** A single thin pole or wire can be missed. Fences of wire and posts usually do not register, and some hedges read low.
- **Not captured: anything mobile or temporary.** That covers the farm machinery, the bale stacks seen in 2024, parked aircraft, and vehicles on the A1 and minor roads. Where a road crosses an approach or climb-out, allow for the tallest vehicle that uses it. On the A1 that means HGVs up to about 4.9 m (16 ft), and that height stands on the road surface. This is a planning allowance, not a published requirement for an unlicensed strip, and the 4.9 m figure was not checked against CAP 168.
- **Positions.** Runway ends from OSM agree with the 2024 imagery to about 5 m. Distances out are therefore good to about 5-10 m. LIDAR positions themselves are within about 1 m, with vertical error of about 0.15 m RMSE.
- **Grass ends** are imagery estimates, good to about 30 m.
- **Owner's remarks.**
  - "Trees at the ends of 07, 25 and 19": confirmed at the 07 end. For 19 the trees are on its climb-out, beyond the 01 end; the approach side north of 19 is clear to 400 m.
  - At the 25 end the LIDAR shows no trees within 600 m, only the low fence or block line and, in 2024, the bale stacks.
  - The flying order's "trees on climb out" for 26L refers to the west end, beyond 07.

## Default obstacles in the app (derived 2026-11-27)

Rule, set by the owner:
- Height above the runway end: the higher of the LIDAR most-constraining height in the splay plus 10 ft for tree growth and the flying orders' figure where one exists.
- Distance: the nearer of the LIDAR distance and the owner's Google Maps measurement where one exists (about 90 m beyond the 01 end; about 100 m beyond the 07 end).
- Beyond the 19 end the first trees are used (27 ft AGL at 414 m), since nothing stands within 413 m.
- Beyond the 25 and 25G ends there is no default: the LIDAR shows only 4-5 ft bales, and the owner reports farm machinery of unknown height parked there since the 2023 imagery. Runways 07 and 07G (climb-out) and 25 and 25G (approach) carry a note asking the pilot to enter its height.
- Each physical end serves two directions: the climb-out obstacle of the opposite direction and the approach obstacle of its own.
- Grass ends are estimated from imagery (about 30 m), and the flying orders and Google Maps figures belong to the tarmac ends, so the grass defaults use the LIDAR alone (for 19G, as for 19, the first trees).

| Physical end | LIDAR (Dec 2018), above end | + 10 ft | Flying orders | Google Maps | Default |
|---|---|---|---|---|---|
| 01 (south) | 22 ft at 89.8 m (splay, 34 m W) | 32 ft | 35 ft at about 90 m | about 90 m | **35 ft at 89.8 m**, trees |
| 19 (north) | first trees 27 ft AGL at 414.3 m | 37 ft | none for this end | none | **37 ft at 414.3 m**, trees |
| 07 (west) | 10 ft at 30.8 m (splay beyond 30 m, shelterbelt 32 m S) | 20 ft | 20-25 ft at about 55 m | about 100 m | **25 ft at 55 m**, trees (centreline) |
| 25 (east) | 4-5 ft bales/blocks only | n/a | fence and "potential farm machinery" 25 m | none | **none**, note: farm machinery |
| 01G (south) | 29 ft at 162.9 m | 39 ft | (tarmac end only) | (tarmac end only) | **39 ft at 162.9 m**, trees |
| 19G (north) | first trees 30 ft AGL at 395.0 m | 40 ft | none | none | **40 ft at 395 m**, trees |
| 07G (west) | 15 ft at 65.6 m | 25 ft | (tarmac end only, 20-25 ft) | (tarmac end only) | **25 ft at 65.6 m**, trees |
| 25G (east) | 5 ft bales/blocks only | n/a | n/a | none | **none**, note: farm machinery |

Per runway direction, as stored in `src/data/presets.ts` (`ESHOTT_OBSTACLES`):

| Runway | Climb-out obstacle (past the far end) | Approach obstacle (before the threshold) |
|---|---|---|
| 01 | 37 ft at 414.3 m (19 end) | 35 ft at 89.8 m (01 end) |
| 19 | 35 ft at 89.8 m (01 end) | 37 ft at 414.3 m (19 end) |
| 07 | none: farm machinery note (25 end) | 25 ft at 55 m (07 end) |
| 25 | 25 ft at 55 m (07 end) | none: farm machinery note (25 end) |
| 01G | 40 ft at 395 m (19G end) | 39 ft at 162.9 m (01G end) |
| 19G | 39 ft at 162.9 m (01G end) | 40 ft at 395 m (19G end) |
| 07G | none: farm machinery note (25G end) | 25 ft at 65.6 m (07G end) |
| 25G | 25 ft at 65.6 m (07G end) | none: farm machinery note (25G end) |

The 07 end default joins the flying orders' 25 ft to the LIDAR's nearest constraining distance, 31 m, where the shelterbelt stands 32 m south of the centreline at the splay edge. On the centreline the LIDAR's nearest obstacle is the wood edge at 61 m (15 ft in 2018). The first version used 31 m. It was moved to the flying orders' 55 m because the shelterbelt runs alongside the climb-out, not across it; the wood edge on the centreline at 61 m (15 ft, 25 ft with growth) agrees with the flying orders.
