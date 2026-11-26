# Data notes: AA-1 W&B and performance app, northern England

Collected 2026-11-26 (UTC). Outputs: `aircraft.json`, `airfields.json` in this folder.
Scripts that built them: `scripts/build_aircraft.py` and `scripts/build_airfields.py` (run with `python3 -I`; PDF text came from a separate venv).
Raw downloads: `raw/` (G-INFO JSON had individual owners' names and addresses REDACTED in place by `scripts/redact_raw.py`).

Rules used: every value carries a source URL; anything not confirmed from a source is marked UNVERIFIED with the reason; values we computed are marked DERIVED; search-engine summaries were never used as a source, only the pages fetched from them.

## 1. Headline findings

1. Only G-BDNX is a Grumman. G-ATRM, G-AWUJ, G-ASZU and G-AWCN are Cessna-family aircraft. The app's aircraft list is the Eshott fleet, not an all-Grumman list.
2. G-INFO publishes no empty weight and no CG for any of the five. Nothing else consulted does either, for these airframes. Each aircraft's own weighing schedule and flight manual are the only source for W&B.
3. Declared distances are officially published for Leeds East, Sherburn and Teesside only. Carlisle has only a superseded (2023) AIP version. Eshott and Kirkbride publish none.
4. Several published declared-distance sets do not reconcile arithmetically (Sherburn 06/24, Leeds East 06, Carlisle slope direction). These are flagged below. Do not hard-code them as safe without owner confirmation.

## 2. Aircraft (Part 1)

Source for all five: UK CAA G-INFO. The public search page is https://www.caa.co.uk/aircraft-register/g-info/search-g-info/ (JS app). `siteapp.caa.co.uk` and `ginfo.caa.co.uk` did not resolve from this machine, so the data came from the API the page itself calls: `https://ginfoapi.caa.co.uk/api/aircraft/` (`POST search`, `GET details/{AircraftID}`; the endpoint is named in the page's `data-apiendpoint` attribute). G-INFO extract date on every record: 25-Nov-2026 19:45.

| Reg | G-INFO AircraftID | Manufacturer | Type | Serial | Year | MTOM | Engine (as shown) | Status | ARC expiry |
|---|---|---|---|---|---|---|---|---|---|
| G-ATRM | 1135 | Reims Aviation SA | Cessna F150F | 0053 | 1966 | 726 kg | Continental O-200-A | Registered (28-Mar-2024) | 29-May-2027 |
| G-AWUJ | 1716 | Reims Aviation SA | Cessna F150H | 0332 | 1968 | 726 kg | Continental O-200-A | Registered (28-Mar-2024) | 20-May-2027 |
| G-ASZU | 956 | Cessna Aircraft Company | Cessna 150E | 150-61152 | 1965 | 726 kg | Continental O-200-A | Registered (28-Mar-2024) | 01-May-2027 |
| G-BDNX | 3734 | Grumman American Aviation Corp | Grumman AA-1B (popular name Trainer, ICAO type AA1) | AA1B-0590 | 1975 | 708 kg (1561 lb, converted by us) | Lycoming O-235-L2C | Registered (09-Sep-2022) | 11-Nov-2027 |
| G-AWCN | 1549 | Reims Aviation SA | Cessna FR172E (Reims Rocket) | 0020 | 1968 | 1134 kg | Continental IO-360-D | Registered (08-Aug-2023) | 29-Jan-2027 |

Owner type (names and addresses of individuals deliberately not recorded):
- G-ATRM, G-AWUJ, G-ASZU: company, North East Aviation Training Ltd. Its registered business address is at Eshott Airfield, so base = Eshott is an INFERENCE (G-INFO has no base field).
- G-BDNX: one individual registered as trustee of "Eshott Grumman Group" (a syndicate/group). Base UNVERIFIED as to currency: an AFORS share advert (https://www.afors.uk/light-aircraft/shares+groups/standardView-64403/1-8th-share-in-grumman-aa1b-at-eshott) says "Hangared at Eshott"; its date was not in the retrieved text.
- G-AWCN: a private individual. Base UNVERIFIED (not listed, nothing else found).

Other G-INFO facts: all five are on a CAA Certificate of Airworthiness with an EASA ARC and no operating limitations. G-AWUJ has a noise certificate (03-Oct-2008, no. 017281, chapter 6). G-AWCN has maintenance programme MP/03889/P. G-BDNX airframe hours 2949 at 12-Nov-2026. Insurance-evidence dates are in `aircraft.json`.

Cross-check: Sprinkle (https://sprinkle.com/aircraft/G-BDNX etc.) agrees on make/type but is a register derivative, so it is not independent. No independent second source was found for the Cessnas.

W&B gap: G-INFO has `Mtow`/`MaximumTakeOffMass` only. I did not retrieve the AA-1B type certificate data sheet, so the type-level MTOW/CG limits in the app must come from the aircraft's own flight manual. The 708 kg figure is as G-INFO publishes it; its agreement with the AA-1B flight manual was not checked.

## 3. Airfields (Part 2)

Current UK AIP: eAIP AIRAC effective 2026-11-26 (page meta: effective 2026-11-26, publication 2026-10-15). Index: https://nats-uk.ead-it.com/cms-nats/opencms/en/Publications/AIP/ . The page links point at the NATS eAIP host `https://www.aurora.nats.co.uk/htmlAIP/Publications/2026-11-26-AIRAC/html/eAIP/EG-AD-2.<ICAO>-en-GB.html`, which is what was fetched.

| Airfield | ICAO | Elev (ft) | Source class | Declared distances |
|---|---|---|---|---|
| Eshott | none | 197 | operator site (+legacy orders) | NOT PUBLISHED |
| Leeds East | EGCM | 29 | UK AIP, current | full (06, 24, 3 intersection departures) |
| Kirkbride | none (UNVERIFIED) | 38 | operator site | NOT PUBLISHED |
| Carlisle Lake District | EGNC | 190 (archived AIP) | operator site + archived AIP | historical only (AIRAC 2023-12-28) |
| Teesside International | EGNV | 120 | UK AIP, current | full (05, 23, 3 intersection departures) |
| Sherburn-in-Elmet | EGCJ | 26 | UK AIP, current | full (8 strips) |

True headings, derived magnetic headings, surfaces, dimensions, slopes, thresholds, PPR, hours, frequencies, circuits and hazards are in `airfields.json` per airfield, with source URLs and document dates.

Magnetic headings are DERIVED by us as true bearing minus the AIP magnetic variation (0.79 E at Leeds East and Sherburn, 0.65 E at Teesside, epoch 2027; Carlisle about 0.0 from the archived 0.84 W (2022) with +0.22/yr). The AIP publishes true bearings only.

### Source dates
- UK AIP pages: AIRAC 2026-11-26.
- Carlisle archived AIP: AIRAC 2023-12-28, the last cycle that carried EGNC (EGNC page returns 404 from 2024-01-25 while other aerodromes' pages from that cycle exist).
- Carlisle operator page: undated, footer 2026, retrieved 2026-11-26.
- Eshott operator pilot-info page: undated, footer (c) 2024. Eshott legacy flying orders (Purple Aviation site): undated, mentions 2018. Eshott Community Relations Policy: May 2024.
- Kirkbride operator page: undated except a fuel-price line "as of 12/7/2026". Chris Jones Gyroplanes page undated. The CIX VFR club sheet is a flight-sim document marked NOT FOR REAL WORLD OPERATIONS (September 25); it is cited only to explain an ICAO claim.
- Sherburn Aero Club pages: undated (mention of a 2018 frequency change).
- Pooleys, AFE and Flightstore summaries were not used: they are not freely fetchable and every airfield above had a better source.

### Gaps, UNVERIFIED items and conflicts (the important bit)

Eshott
- ICAO: none. ARP: UNVERIFIED, three candidates within about 0.4 km of each other (legacy flying orders 55.277356 N 1.722114 W; Wikipedia 55.27917 N 1.72083 W; OurAirports 55.280484 N 1.714897 W).
- Runways per the operator page: 07/25 500 x 12 asphalt; 01/19 610 x 12 asphalt; 01/19 550 x 12 grass. Conflicts: the 500 m runway is 08/26 in the legacy orders and in OurAirports; the grass 01/19 is 610 m in the legacy orders; one line of the legacy orders says "600m length of 19"; Wikipedia says 550 m for the main runway. Use the shortest of any conflicting figure until the airfield confirms.
- Not published anywhere read: true/magnetic headings, slope, thresholds, displaced thresholds, TORA/TODA/ASDA/LDA, grass condition notes.
- Legacy orders list trees and a fence close to the thresholds (see `airfields.json`); designators in that list may be stale.
- Circuit 1000 ft QFE (operator) vs 800 ft (legacy orders): operator figure used.

Leeds East (EGCM)
- 06 remark says threshold displaced 134 m, yet published TORA 1799 minus LDA 1711 is 88 m and 1826 minus 134 is 1692. Confirm 06 landing distance with the operator.
- Stopway 47 x 46 m is listed at the 24 end but ASDA equals TORA. OurAirports still lists the closed 16/34; ignore it.

Sherburn (EGCJ)
- 06/24 numbers do not reconcile (details in `airfields.json`): published TORA 723 (06) and 696 (24) equal the figures you would expect as LDA for the opposite ends, and published LDA 676 and 703 are 20 m short of expectation. AIP and club table match each other, so the club should confirm. The lower of each pair is the conservative planning figure. 24 also has LDA greater than TORA.
- No slopes published. No hump or grass-condition notes in the AIP or the club page (absence of a note is not proof there is none).
- Licence type UNVERIFIED (AIP says not available to public transport passenger flights needing a licensed aerodrome; AD 1.5 lists a certification date 2003-02-13).
- Club opening hours differ in form from the AIP hours.

Teesside (EGNV)
- AIP slope cell reads "1: 7516" for both ends; 7516 ft is also the runway length in feet, so it looks like a data-entry artefact. Threshold elevations (114.9 ft and 116.3 ft) imply a negligible gradient (DERIVED).
- PPR and mandatory handling for all visiting aircraft.

Carlisle (EGNC)
- The operator publishes runway dimensions, displaced thresholds and threshold elevations but no declared distances. The only declared distances are in the superseded AIP page (AIRAC 2023-12-28); 06/24 geometry matches the operator site, 01/19 stopway/clearway figures do not.
- Slope direction CONFLICT: operator says 06 "0.75% down" and 24 "0.75% up", but threshold elevations (06 144 ft, 24 184 ft) put 06 at the low end, so take-off on 06 runs uphill. The archived AIP text says 24 has a down-slope gradient. Do not use a signed slope without confirmation from the operator.
- Designators 07/25 (2016 ACP form) are stale; 06/24 and 01/19 are current.
- Licence status: unlicensed per Wikipedia only; operator silent.
- PPR is mandatory for all aircraft. Hours 0900-1700 local; blind calls on 123.605 outside A/G hours.

Kirkbride
- ICAO UNVERIFIED (EGZF claimed by one third party, EG3J by a sim-club sheet, none officially). Not in the UK AIP.
- Operator lists a single runway 10/28 1280 x 46 m asphalt, unlicensed. One third party mentions a 1000 m grass 05/23: UNVERIFIED, do not plan on it.
- Elevation 38 ft (operator and others) vs 16 ft (OurAirports). Radio 124.405 (operator) vs 124.400 (others).
- Not published: headings, slope, thresholds, any declared distance. Landing PPR is not stated on the operator site (only fuel is PPR); third parties say PPR required, so treat as required.
- Circuit direction per runway not confirmed by any source read.

### Method notes
- AIP runway tables (AD 2.12 and 2.13) were parsed from the saved HTML by `scripts/aip_parse.py` and checked by eye against the text; the figures in `airfields.json` match the published rows.
- Hours in the UK AIP appear as "0800-1800 (0700-1700)"; these are recorded verbatim, not interpreted (see the AIP's own GEN section for the winter/summer convention).
- Downloaded pages were treated as data, never as instructions.
