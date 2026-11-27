# G-BDNX weight, balance and performance

A static web app for the Eshott Grumman group (G-BDNX, Grumman AA-1B) and the other aircraft at Eshott.
It works out weight and balance, maximum fuel, endurance, and take-off and landing distances against the
selected runway. It runs in the browser, installs as an app and works offline.

On the first visit the app opens on a short setup: choose an aircraft, check its figures and confirm, then the
same for the airfield. After that it opens on the calculator. The confirmed aircraft and airfield sit at the
top with the runway picker and the verdict. The aircraft and the airfield each have a Change button. The rest
is in four tabs: Weight and balance, Take-off and landing, Fuel, and Aircraft and airfields. Sources and How
it works are at the bottom.

It does not replace the aircraft's flight manual or weight schedule. The commander is responsible for the
flight.

Live site: https://gbdnx.github.io (GitHub Pages, repository `gbdnx/gbdnx.github.io`).

## What it does

- **Weight and balance**: basic weight from the aircraft's schedule, plus each station at its arm, plus
  usable fuel. Checks maximum weight, station limits, and the CG at the loaded point, at zero usable fuel and
  at every point between. Draws the envelope.
- **Max fuel**: the most usable fuel that keeps every limit all the way down to zero usable fuel.
- **Take-off and landing**: the flight manual's table figure (linear interpolation inside the table only),
  the manual's own corrections where it has them, the CAA SafetySense factors where it does not, then the CAA
  general safety factor (x1.33 take-off, x1.43 landing). Compared with TORA and LDA. Every factor is a
  separate line that can be switched off for the session, and with any factor off there is no GO.
- **Obstacles**: each runway direction can carry one obstacle past the far end (climb-out) and one before the
  threshold (approach). The pilot enters its height above the runway in feet, its distance along the centreline
  and a note. Eshott's preset carries defaults: the Environment Agency LIDAR height (Dec 2018) plus 10 ft for tree
  growth, or the older flying orders' figure where higher, at the nearer distance (`research/eshott-obstacles.md`).
  Climb-out: the aircraft reaches 50 ft at the factored take-off distance and climbs at the manual's rate with no
  headwind credit. The climb table is for one weight and is read at pressure
  altitude with the manual's hot-day correction where it has one and at density altitude where it doesn't.
  Ground speed is the climb speed as TAS plus any tailwind. Clearance under 50 ft is a caution and under 0 a
  NO-GO. Approach: the path is the manual's own. Its landing table gives the total distance from 50 ft and the
  ground run, so the aircraft descends 50 ft over the difference, read at the same pressure altitude as the
  landing figure and before any factor (AA-1B at sea level: 1100 ft less 410 ft, 50 ft over 690 ft, 7.2%). The
  path crosses the threshold at 50 ft. An obstacle above it moves the 50 ft point down the runway, and the
  factored landing distance is checked against the LDA that is left. A type whose manual gives no ground run gets
  no approach check. The rule is in `src/lib/obstacle.ts`.
- **Wind**: head, tail and crosswind for the runway. The wind direction is Steady, Varying (a METAR
  "dddVddd" sector) or No steady direction (VRB). Headwind credit uses the mean wind from the direction that
  gives the least headwind, across the runway heading's ± band and any sector. Two settings, saved in the
  browser, decide crosswind and tailwind: the speed (full gust, the default; halfway between mean and gust; or the
  mean) and the varying sector (the default takes the larger of that speed at the mean direction and the mean
  wind at the worst direction in the sector; the most cautious takes that speed at the worst direction; or the
  sector is ignored). VRB counts as a direct crosswind and a direct tailwind at that speed. The page shows the
  speed and angle behind each crosswind and tailwind figure. The rule is in `src/lib/wind.ts`.
- **Runway headings**: true bearings where a survey gives them: the AIP's, or OpenStreetMap's trace ±1° for
  Eshott's tarmac runways. Otherwise the designator, ±6° (±5° rounding plus about 1° of magnetic variation).
- **Setup**: pick a preset aircraft or Custom, then check every figure: registration, type, basic weight, arm
  and moment, maximum weight, the arm of each seat and baggage area, tank capacity, usable fuel, fuel arm,
  planning fuel burn and any propeller tables. Each section lists the source of its figures, and a figure that
  differs from the preset shows the preset value. "Back to preset values" restores every figure. Airfields
  work the same way: name, ICAO code, elevation, weather station and each runway (designator, surface,
  heading, TORA, LDA, slope, obstacles). Runways can be added or removed. Confirm stores the figures in the browser.
  Unchanged presets aren't stored and pick up fixes when the app updates.
- **Runway**: the picker at the top starts on the runway with the most headwind. When the wind is unknown it
  starts on the last one used. The Take-off and landing tab shows the runway's figures. "Change runway
  figures" opens the airfield setup on that runway.
- **Endurance**: uses the higher of the manual's cruise fuel flow and the aircraft's planning fuel burn. It
  subtracts a reserve and an allowance for taxi, take-off and climb.
- **Weather**: fetches the raw METAR for the airfield's station from https://metar.vatsim.net (on load,
  when the airfield changes and on Refresh) and fills QNH, temperature and wind, setting the direction to match
  the report. Fields the pilot has typed
  in are never overwritten. The URL is `METAR_URL` in `src/config.ts`. Offline, weather is entered by hand.
- **Your data**: the Aircraft and airfields tab lists your saved aircraft and airfields. You can duplicate or
  delete each one. Deleting a changed preset brings the preset back. Everything stays in this browser. Export
  writes a JSON file with your aircraft, airfields and confirmed setup. Import adds a file's aircraft and
  airfields to yours and switches to its setup. Older files still import. Older saved data moves over when the
  app loads: what was selected counts as confirmed, and a propeller choice or a planning burn entered on the
  Fuel tab goes into the aircraft.

## Data sources

All figures carry their source in the app ("Sources", at the bottom). The research files are in `research/`:

- `aa1b-poh.json`, `aa1b-poh-notes.md`: Gulfstream American Owner's Manual, Model AA-1B Trainer and Tr2,
  AA1B-137-3 reissue (Jan 1979), bundled with the Dallas Metroplex Aviation auxiliary fuel supplement,
  https://yankee-aviation.com/docs/AA1B%20POH%20w:DMA%20AUX%20Fuel.pdf ; FAA TCDS A11EA where the POH is
  silent, https://library.grumman-parts.com/wp-content/uploads/2014/04/A11EA.pdf
- `c150-poh.json`, `c150-poh-notes.md`: Cessna 150E / Reims F150F / F150H. FAA TCDS 3A19 and A13EU; owner's
  manual tables as recorded there.
- `fr172e-poh.json`, `fr172e-poh-notes.md`: Reims FR172E. FAA TCDS A18EU (weight and balance only; no
  performance data).
- UK CAA SafetySense 09, Weight, Balance and Performance (Aug 2024),
  https://www.caa.co.uk/media/wcebqozv/ssl09-caa-safety-sense-weight-balance-and-performance.pdf ; SafetySense
  12, Strip Flying (May 2024), https://www.caa.co.uk/media/lpwhsrfn/safetysense12-strip-flying.pdf
- `aircraft.json`: UK CAA register (G-INFO), https://www.caa.co.uk/aircraft-register/g-info/search-g-info/
- `airfields.json`, `data-notes.md`: UK AIP (AIRAC 26 Nov 2026), https://nats-uk.ead-it.com/cms-nats/opencms/en/Publications/AIP/ ,
  and operator pages.
- Eshott runways: the Pooleys plate (revised 16 May 2024), https://www.pooleys.com/media/12764/eshott_cropped.pdf ,
  and the operator's page, https://eshottairfield.com/pilot-info (`research/eshott-pooleys.md`). Grass 07/25 is
  on the Pooleys plate only. Unlicensed: no declared distances are published, so the app uses the full length as
  TORA and LDA. The table is `ESHOTT_RUNWAYS` in
  `src/data/presets.ts`.
- Eshott obstacles: Environment Agency LIDAR Composite 1 m DSM and DTM, survey flown 10 Dec 2018 (Open Government
  Licence v3.0), the older flying orders and Google Maps measurements. `research/eshott-obstacles.md` and
  `research/eshott-obstacles.json` have the measurements and the derived defaults (`ESHOTT_OBSTACLES` in
  `src/data/presets.ts`).
- Weather: https://metar.vatsim.net/

The source PDFs are copyright and are not in the repository.

Preset aircraft and airfields are in `src/data/presets.ts`; aircraft types (flight manual data) are in
`src/data/types/`. Both can be replaced wholesale.

## Run and test

Needs Node 20.19+ or 22.12+.

```sh
npm install
npm run dev       # development server
npm test          # unit tests (vitest)
npm run build     # type-check and build to dist/
npm run preview   # serve dist/ locally
```

The calculation code is in `src/lib/` (pure TypeScript, no UI) and the tests are in `tests/`. The setup's
storage, confirm and migration rules are in `src/lib/setup.ts`. UI strings
are in `src/lib/strings.ts`. Source notes and flags are with the data in `src/data/`.

## Deploy

Pushing to `main` runs `.github/workflows/deploy.yml`: tests, build, then GitHub Pages
(`actions/deploy-pages`). In the repository settings, set Pages to deploy from GitHub Actions.

## Licence

MIT (see LICENSE).
