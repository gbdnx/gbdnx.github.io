# G-BDNX weight, balance and performance

A static web app for the Eshott Grumman group (G-BDNX, Grumman AA-1B) and the other aircraft at Eshott.
It works out weight and balance, maximum fuel, endurance, and take-off and landing distances against the
selected runway. It runs in the browser, installs as an app and works offline.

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
- **Wind**: head, tail and crosswind for the runway. Headwind credit uses the mean wind but tailwind and
  crosswind use the gust. METAR variation sectors and uncertain runway headings use the worst case.
- **Endurance**: from the higher of the manual's cruise table fuel flow and the aircraft's planning fuel burn, with a reserve and a taxi, take-off and climb allowance.
- **Weather**: fetches the METAR for the airfield's station through a small relay (see below). Fields the
  pilot has typed in are never overwritten. Without the relay, weather is entered by hand.
- **Your data**: add, edit, copy or delete aircraft and airfields. Stored in the browser only. Export and
  import a JSON file to share with the group.

## Data sources

All figures carry their source in the app ("Sources and notes"). The research files are in `research/`:

- `aa1b-poh.json`, `aa1b-poh-notes.md`: Grumman AA-1B Trainer / Tr2 Owner's Manual (1975, checked against
  the 1979 reissue), https://yankee-aviation.com/docs/AA1B%20POH.pdf ; FAA TCDS A11EA,
  https://library.grumman-parts.com/wp-content/uploads/2014/04/A11EA.pdf
- `c150-poh.json`, `c150-poh-notes.md`: Cessna 150E / Reims F150F / F150H. FAA TCDS 3A19 and A13EU; owner's
  manual tables as recorded there, with their UNVERIFIED flags.
- `fr172e-poh.json`, `fr172e-poh-notes.md`: Reims FR172E. FAA TCDS A18EU (weight and balance only; no
  performance data).
- UK CAA SafetySense 09, Weight, Balance and Performance (Aug 2024),
  https://www.caa.co.uk/media/wcebqozv/ssl09-caa-safety-sense-weight-balance-and-performance.pdf ; SafetySense
  12, Strip Flying (May 2024), https://www.caa.co.uk/media/lpwhsrfn/safetysense12-strip-flying.pdf
- `aircraft.json`: UK CAA register (G-INFO), https://www.caa.co.uk/aircraft-register/g-info/search-g-info/
- `airfields.json`, `data-notes.md`: UK AIP (AIRAC 26 Nov 2026), https://nats-uk.ead-it.com/cms-nats/opencms/en/Publications/AIP/ ,
  and operator pages. Eshott runways come from a syndicate member (Nov 2026).
- Weather: https://aviationweather.gov/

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

The calculation code is in `src/lib/` (pure TypeScript, no UI) and the tests are in `tests/`. UI strings
are in `src/lib/strings.ts`. Source notes and flags are with the data in `src/data/`.

## Deploy

Pushing to `main` runs `.github/workflows/deploy.yml`: tests, build, then GitHub Pages
(`actions/deploy-pages`). In the repository settings, set Pages to deploy from GitHub Actions.

## METAR relay (Cloudflare Worker)

aviationweather.gov sends no CORS header and the browser cannot read it directly. `worker/` holds a small
Cloudflare Worker that relays `GET /metar?ids=XXXX` (one 4-letter ICAO id) to
`https://aviationweather.gov/api/data/metar?ids=XXXX&format=json`, adds `Access-Control-Allow-Origin` for
`https://gbdnx.github.io` and `http://localhost:*`, and caches for about 5 minutes.

```sh
cd worker
npx wrangler login
npx wrangler deploy
```

Then put the worker's URL (for example `https://gbdnx-metar.<account>.workers.dev`) in
`METAR_RELAY_URL` in `src/config.ts` and push. While it is empty the app uses manual weather entry.

## Licence

MIT (see LICENSE).
