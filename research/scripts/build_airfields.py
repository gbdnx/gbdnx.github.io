"""Build airfields.json. AIP runway/declared-distance tables are parsed from saved eAIP pages;
everything else is hand-transcribed from the saved pages named in each 'sources' list."""
import json, sys, datetime
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from aip_parse import parse, dms
D = sys.argv[1]; OUT = sys.argv[2]
AIRAC = "2026-11-26"
AIPBASE = f"https://www.aurora.nats.co.uk/htmlAIP/Publications/{AIRAC}-AIRAC/html/eAIP/EG-AD-2.%s-en-GB.html"
AIP_ENTRY = "https://nats-uk.ead-it.com/cms-nats/opencms/en/Publications/AIP/"
RET = "2026-11-26"
UNV = "UNVERIFIED"

def mag(true, var_e): return round(true - var_e, 1)

def aip_airfield(icao, name, var_e, var_epoch, var_change, extra):
    rw, dd = parse(f"{D}/raw/aip/EG-AD-2.{icao}-en-GB.html", icao)
    for r in rw:
        r["magnetic_heading_deg_derived"] = mag(r["true_bearing_deg"], var_e)
        r["magnetic_heading_basis"] = f"DERIVED by us: true bearing minus AIP variation {var_e} deg E ({var_epoch}); not published in AIP. Treat as +/-0.3 deg."
        r["surface"] = ("grass" if "Grass" in r["surface_and_strength_as_published"] else
                        "asphalt" if "Asphalt" in r["surface_and_strength_as_published"] else
                        "macadam (tarmac)" if "Macadam" in r["surface_and_strength_as_published"] else "see as_published")
    base = {
      "name": name, "icao": icao, "icao_basis": "UK AIP AD 2 page title",
      "arp_as_published": extra.pop("arp_as_published"),
      "arp_lat": extra.pop("arp_lat"), "arp_lon": extra.pop("arp_lon"),
      "elevation_ft_amsl": extra.pop("elev"),
      "magnetic_variation": {"deg_east": var_e, "epoch": var_epoch, "annual_change_deg_east": var_change, "source": AIPBASE % icao},
      "runways": rw, "declared_distances_m": dd,
    }
    base.update(extra)
    return base

# ---------- Leeds East EGCM ----------
leeds = aip_airfield("EGCM", "Leeds East Airport (formerly RAF Church Fenton)", 0.79, "2027", 0.18, dict(
  arp_as_published="535004N 0011144W (intersection of runways)", arp_lat=dms("535004N"), arp_lon=dms("0011144W"),
  elev={"value": 29, "ref_temp_c": 21, "geoid_undulation_ft": 158, "source": AIPBASE % "EGCM"},
  location="4 NM SW of York (AIP). Busk Lane, Church Fenton, North Yorkshire LS24 9SE.",
  licence_status="Listed in UK AIP AD 2 and AD 1.5 (date of certification 2017-04-28, valid unlimited). Operator MAKIN ENTERPRISES.",
  ppr_and_hours={"ppr": "PPR for ALL aircraft movements (AD 2.20); a filed flight plan does not satisfy PPR. Not available to aircraft unable to communicate with Tower/radio.",
                 "hours_as_published": "0800-1800 (0700-1700); extensions by arrangement (AD 2.3). Winter/summer bracket convention per UK AIP GEN 2.1, not interpreted here.",
                 "phone": "01937-534197 (Ops/Fuel); 07541-226316 (Ops mobile)", "source": AIPBASE % "EGCM"},
  frequencies=[{"callsign":"FENTON RADIO","mhz":"120.710","type":"A/G","hours":"0800-1800 (0700-1700)"},{"callsign":"FENTON FIRE","mhz":"121.600","type":"non-ATS, emergencies"}],
  performance_notes=[
    "Single active runway 06/24, asphalt, 1826 x 45 m, PCR 54/F/C/X/U, slope -0.01% (06 down) / +0.01% (24 up): effectively flat.",
    "At both ends of 06/24 the pavement is wider than the delineated runway width (AD 2.20 warnings).",
    "Strip 1831 x 280 m. Stopway 47 x 46 m listed against RWY 24 (surface not given); published ASDA for 24 equals TORA (no stopway credit).",
    "Intersection departures published: RWY 06 from F1 (TORA 1184), RWY 06 from permanently-closed 16/34 intersection (921), RWY 24 from permanently-closed 16/34 intersection (810).",
    "Runway 16/34 is PERMANENTLY CLOSED per AIP; OurAirports still lists it (stale, do not use).",
    "Circuit: RWY 24 right hand, RWY 06 left hand, fixed wing 1000 ft QFE. Join via VRPs; no deadside or overhead joins (conjoined ATZ with Sherburn-in-Elmet to the south).",
    "Noise abatement: avoid Church Fenton, Ryther, Bolton Percy, Appleton Roebuck, Ulleskelf (AD 2.21).",
    "Use for training subject to agreement; aerobatics and low flypasts need prior approval."],
  grass_runway_notes="n/a (no grass runway published)",
  conflicts_and_oddities=[
    "RWY 06 remark says 'Threshold displaced by 134 M' but published TORA 1799 minus LDA 1711 = 88 m; and 1826 minus 134 = 1692, not 1711. The published numbers do not reconcile arithmetically. Use the published declared distances as issued and confirm the 06 landing distance with the operator before relying on it."],
  sources=[
    {"url": AIPBASE % "EGCM", "what": "UK eAIP AD 2.EGCM (AD 2.2, 2.3, 2.12, 2.13, 2.17-2.22)", "document_date": f"AIRAC effective 2026-11-26 (page meta effectiveDateStart 2026-11-26; publication date 2026-10-15)", "retrieved": RET},
    {"url": "https://nats-uk.ead-it.com/cms-nats/opencms/en/Publications/AIP/", "what": "NATS AIP publication index (confirms 2026-11-26 AIRAC is current)", "retrieved": RET},
    {"url": "https://davidmegginson.github.io/ourairports-data/runways.csv", "what": "OurAirports runways.csv (crowd-sourced; cross-check only; ident EGXG, gps_code EGCM)", "retrieved": RET}],
))

# ---------- Sherburn EGCJ ----------
sher = aip_airfield("EGCJ", "Sherburn-in-Elmet", 0.79, "2027", 0.18, dict(
  arp_as_published="534703N 0011304W (midpoint of runway 10/28)", arp_lat=dms("534703N"), arp_lon=dms("0011304W"),
  elev={"value": 26, "ref_temp_c": 18, "geoid_undulation_ft": 158, "source": AIPBASE % "EGCJ"},
  location="5.5 NM W of Selby (AIP). The Aerodrome, New Lennerton Lane, Sherburn in Elmet, Leeds LS25 6JE. Operator Sherburn Aero Club Ltd.",
  licence_status="AIP AD 2.20: 'not available for use by public transport passenger flights required to use a licensed aerodrome' (i.e. not licensed for that). AD 1.5 nevertheless lists a certification date of 2003-02-13. Exact licence type: UNVERIFIED.",
  ppr_and_hours={"ppr": "PPR NOT mandatory (Sherburn Aero Club pilot-information page); PPR form optional. Non-radio aircraft not accepted (AIP). Backtracking on active runways not permitted.",
                 "hours_as_published": "AIP: 0900-SS (0800-1830). Club page: summer (BST) Mon-Sun 0900-1930; winter (UTC) 0900-1700; night flying Thu-Sat 1700-1930 subject to weather. The two sources differ in form; confirm with the flight desk.",
                 "phone": "01977-682674", "source": "https://sherburnaeroclub.com/pilot-information"},
  frequencies=[{"callsign":"SHERBURN RADIO","mhz":"122.610","type":"A/G","hours":"0900-SS (0800-1830)"},{"callsign":"SBL NDB","khz":"323.0","type":"NDB, 10 NM, navigation only"}],
  performance_notes=[
    "Eight runway strips: 01/19 grass, 06/24 grass, 10/28 macadam (tarmac), 10G/28G grass (parallel to the tarmac). AIP surfaces: Grass x6, Macadam x2.",
    "No slope figure published for any runway (AIP slope column '-'). Published threshold elevations span only 23.1 to 25.8 ft, so slopes are small (DERIVED comment, not a published gradient).",
    "No hump, soft-surface or grass-condition note appears in the AIP page or the club pilot-information page. This is absence of a note, not confirmation that none exists: UNVERIFIED.",
    "Displaced thresholds per AIP remarks: 01 by 28 m, 19 by 28 m, 06 by 75 m, 24 by 48 m, 28 (tarmac) by 217 m; 10, 10G, 28G none stated.",
    "Declared distances in the AIP match the club website table exactly (TORA/LDA per runway).",
    "Obstacles (AIP AD 2.20): power lines and pylons 58 ft amsl, 258 m south of RWY 01 threshold and along the southern perimeter; woods 275 m south of RWY 01; mast 134 ft amsl (111 ft agl) 830 m east/south of RWY 28 threshold, left of the extended centreline.",
    "Circuits 1000 ft QFE: 28 LH / 10 RH; 24 LH / 06 RH; 19 LH / 01 RH. Standard overhead join 2000 ft QFE. Avoid Leeds East ATZ to the north and BURN glider site (winch launches to 3000 ft).",
    "Do not overfly Sherburn-in-Elmet, South Milford, Lumby, Monk Fryston or Hambleton.",
    "Fuel (club page): AVGAS 100LL, AVGAS UL91, Jet A1."],
  grass_runway_notes="No grass-condition notes published in the AIP or the club page: UNVERIFIED.",
  conflicts_and_oddities=[
    "RWY 24 published LDA (703 m) is LONGER than its TORA (696 m), in both the AIP and the club table. Possible but unusual (it implies the landing run starts before the take-off run). Confirm with the club before using 24 numbers.",
    "RWY 10 (macadam) TORA 612 m but RWY 28 (macadam) TORA 799 m with LDA 612 m (217 m displaced threshold on 28). As published.",
    "06/24 DOES NOT RECONCILE: strips are 771 m with displaced-threshold remarks of 75 m (06) and 48 m (24), which would give LDA 696 (06) and 723 (24). Published LDA is 676 (06) and 703 (24), and published TORA is 723 (06) and 696 (24), which equal the expected LDAs of the OPPOSITE ends. The AIP and the club table publish identical figures, so this may be an error that has been copied between them. Which figures are right is UNVERIFIED; the lower of each published pair is the conservative planning figure until the club confirms. Same check for 01/19: 28 m displacement on both ends but published LDA = TORA (553) for 01 and TORA 553 / LDA 525 for 19."],
  sources=[
    {"url": AIPBASE % "EGCJ", "what": "UK eAIP AD 2.EGCJ (AD 2.2, 2.12, 2.13, 2.17-2.22)", "document_date": "AIRAC effective 2026-11-26 (publication date 2026-10-15)", "retrieved": RET},
    {"url": "https://sherburnaeroclub.com/pilot-information", "what": "Sherburn Aero Club visiting pilot information (runway TORA/LDA table, PPR, circuits, fuel)", "document_date": "undated page; mentions A/G frequency change of 20 Oct 2018", "retrieved": RET},
    {"url": "https://sherburnaeroclub.com/airfield-visitor-information", "what": "Sherburn Aero Club visitor information (opening hours)", "document_date": "undated", "retrieved": RET},
    {"url": "https://www.aurora.nats.co.uk/htmlAIP/Publications/2026-11-26-AIRAC/html/eAIP/EG-AD-1.5-en-GB.html", "what": "UK eAIP AD 1.5 status of certification", "document_date": "AIRAC 2026-11-26", "retrieved": RET}],
))

# ---------- Teesside EGNV ----------
tees = aip_airfield("EGNV", "Teesside International Airport", 0.65, "2027", 0.19, dict(
  arp_as_published="543033N 0012546W (midpoint of runway 05/23)", arp_lat=dms("543033N"), arp_lon=dms("0012546W"),
  elev={"value": 120, "ref_temp_c": 18, "geoid_undulation_ft": 161, "source": AIPBASE % "EGNV"},
  location="4.7 NM SE of Darlington (AIP). Teesside International Airport Ltd, Darlington, Co Durham DL2 1LU.",
  licence_status="Listed in UK AIP AD 2 and AD 1.5 (date of certification 2015-11-25, valid unlimited).",
  ppr_and_hours={"ppr": "All visiting aircraft are subject to MANDATORY HANDLING and PPR (AD 2.4 remarks). Training flights need prior approval from the Airport Duty Manager. Booking-out details not accepted via RTF. Aircraft unable to communicate with ATC by radio not accepted.",
                 "hours_as_published": "Sat-Mon 0600-2200 (0500-2100); Tue-Fri 0400-2200 (0300-2100). Extensions via Airport Duty Manager.",
                 "phone": "01325-331008 (Duty Manager); handling: Teesside International 01325-331008, Jet Centre 0330-4407700", "source": AIPBASE % "EGNV"},
  frequencies=[{"callsign":"TEESSIDE TOWER","mhz":"119.805"},{"callsign":"TEESSIDE APPROACH/RADAR","mhz":"118.855"},{"callsign":"TEESSIDE DIRECTOR (LARS)","mhz":"128.855"},{"callsign":"TEESSIDE INFORMATION (ATIS)","mhz":"132.380"}],
  performance_notes=[
    "Single runway 05/23, asphalt, 2291 x 45 m, PCR 717/F/C/W/U (PCN 70/F/C/W/T). Clearways 285 m (05) and 197 m (23): TODA exceeds TORA.",
    "Slope cell in AIP reads '1: 7516' for both ends. 7516 ft is also the runway length (2291 m), so this looks like a data-entry artefact rather than a gradient: UNVERIFIED. Threshold elevations 114.9 ft (05) and 116.3 ft (23) imply a rise of 1.4 ft over 2291 m toward 23 (DERIVED by us, roughly 0.02%, effectively flat).",
    "At both ends of 05/23 the pavement is twice the width of the edge-lit width (extra pavement on the NW side). Take care lining up, especially at night or when contaminated. Follow the yellow taxiway centreline with green studs until aligned.",
    "Taxiways 15 m wide except Bravo (23 m). Hold C is on the north side about 550 m from the 05 threshold.",
    "Intersection departures published: RWY 05 from Hold Charlie TORA 1770 / TODA 2055; RWY 05 from Hold Bravo 997 / 1282; RWY 23 from Hold Bravo 1355 / 1552.",
    "Hazards (AD 2.20): deer, birds on adjacent farmland, model-aircraft site at Redmarshall 3.7 NM NE (up to 400 ft AGL, within 500 m), HEMS base 1.2 NM NE of the 23 threshold, road lights on approach to 23 can distract.",
    "Third-party liability insurance of at least GBP 500,000 required; hi-vis required airside.",
    "Published circuit height for aircraft up to 5700 kg MTWA: not above 1500 ft QNH. Teesside is Class D (CTR/CTA) with ATZ 2000 ft AAL.",
    "Avoid overflying Middleton St George, Middleton-One-Row, Yarm, Eaglescliffe.",
    "Fuel: AVGAS 100LL and Jet A-1."],
  grass_runway_notes="n/a (no grass runway)",
  conflicts_and_oddities=[
    "Slope cell '1: 7516' is not interpretable as a gradient (see performance_notes)."],
  sources=[
    {"url": AIPBASE % "EGNV", "what": "UK eAIP AD 2.EGNV (AD 2.2, 2.3, 2.4, 2.12, 2.13, 2.18, 2.20-2.22)", "document_date": "AIRAC effective 2026-11-26 (publication date 2026-10-15)", "retrieved": RET},
    {"url": "https://www.aurora.nats.co.uk/htmlAIP/Publications/2026-11-26-AIRAC/html/eAIP/EG-AD-1.5-en-GB.html", "what": "UK eAIP AD 1.5 status of certification", "document_date": "AIRAC 2026-11-26", "retrieved": RET}],
))

# ---------- Carlisle EGNC (archived AIP + current operator site) ----------
rwA, ddA = parse(f"{D}/raw/aip_hist/EGNC_2023-12-28.html", "EGNC")
for r in rwA:
    r["magnetic_heading_deg_derived"] = r["true_bearing_deg"]  # AIP variation 0.84W (2022) +0.22E/yr => ~0.0 deg in 2026
    r["magnetic_heading_basis"] = "DERIVED by us: AIP variation was 0.84 deg W (2022) with +0.22 deg E/yr, so about 0.0 deg in 2026; magnetic ~= true (+/-0.3 deg)."
ARCH = "https://www.aurora.nats.co.uk/htmlAIP/Publications/2023-12-28-AIRAC/html/eAIP/EG-AD-2.EGNC-en-GB.html"
WEB = "https://carlisleairport.co.uk/airfield-information/"
carl = {
  "name": "Carlisle Lake District Airport", "icao": "EGNC",
  "icao_basis": "Archived UK AIP page title (AIRAC 2023-12-28) and Wikipedia; operator site does not state an ICAO code",
  "arp_as_published": "545615N 0024832W (archived AIP AD 2.2: midpoint of runway 06/24)", "arp_lat": dms("545615N"), "arp_lon": dms("0024832W"),
  "elevation_ft_amsl": {"value": 190, "source": ARCH, "status": "From the ARCHIVED AIP (superseded, last version AIRAC 2023-12-28). Operator site gives threshold elevations only (144/184/149/159 ft), no aerodrome elevation. Wikipedia and OurAirports also say 190 ft. Treat as consistent but not current-official."},
  "magnetic_variation": {"deg_east": -0.84, "epoch": "2022", "annual_change_deg_east": 0.22, "source": ARCH, "note": "archived AIP value; about 0.0 deg in 2026 by extrapolation (DERIVED)"},
  "location": "5 NM ENE of Carlisle (archived AIP). The Terminal, Aviation Way, Carlisle, Cumbria CA6 4NZ.",
  "licence_status": "UNLICENSED per Wikipedia (secondary source; says the commercial licence was revoked and the airport now operates unlicensed). Operator site does not state a licence status. It was removed from UK AIP AD 2 between AIRAC 2023-12-28 and 2024-01-25 (archive pages 200 then 404).",
  "ppr_and_hours": {"ppr": "PPR MANDATORY for all aircraft and visitors (operator site home page and PPR form). High-visibility jacket required for all visitors.",
                    "hours_as_published": "Open daily 0900-1700 local time. Air-ground service on weekdays when possible; outside those hours blind calls on 123.605.",
                    "phone": "01228-573641 (operations; out-of-hours landing enquiries operations@carlisleairport.co.uk)", "source": "https://carlisleairport.co.uk/ppr-form/"},
  "frequencies": [{"callsign": "Carlisle (A/G)", "mhz": "123.605", "source": WEB}],
  "runways": [
    {"designator": "06", "true_bearing_deg": 59.75, "true_bearing_as_published": "059 deg 45'", "length_m": 1829, "width_m": 30, "surface": "grooved asphalt with ungrooved concrete edges", "runway_before_threshold_or_starter_extension_m": 200, "stopway_m": None, "clearway_m": 111, "threshold_elev_ft": 144, "pcn_as_published": "45(F/C/W/T)", "slope_as_published": "Slope overall 0.75% down; longitudinal downslope 0.81%", "turning_pad_m": 42, "type": "non-precision instrument", "source": WEB},
    {"designator": "24", "true_bearing_deg": 239.7667, "true_bearing_as_published": "239 deg 46'", "length_m": 1829, "width_m": 30, "surface": "grooved asphalt with ungrooved concrete edges", "runway_before_threshold_or_starter_extension_m": 236, "stopway_m": None, "clearway_m": 109, "threshold_elev_ft": 184, "pcn_as_published": "45(F/C/W/T)", "slope_as_published": "Slope overall 0.75% up; longitudinal downslope 0.78%", "turning_pad_m": 42, "type": "non-precision instrument", "source": WEB},
    {"designator": "01", "true_bearing_deg": 1.2333, "true_bearing_as_published": "001 deg 14'", "length_m": 883, "width_m": 22, "surface": "asphalt", "runway_before_threshold_or_starter_extension_m": None, "stopway_m": 105, "clearway_m": None, "threshold_elev_ft": 149, "pcn_as_published": "8", "slope_as_published": "-", "type": "visual", "source": WEB},
    {"designator": "19", "true_bearing_deg": 181.2333, "true_bearing_as_published": "181 deg 14'", "length_m": 883, "width_m": 22, "surface": "asphalt", "runway_before_threshold_or_starter_extension_m": 121, "stopway_m": 129, "clearway_m": 350, "threshold_elev_ft": 159, "pcn_as_published": "8", "slope_as_published": "-", "type": "visual", "source": WEB},
  ],
  "runways_current_note": "Runway physical data above is the OPERATOR WEBSITE (undated page, footer copyright 2026; retrieved 2026-11-26). The operator site publishes NO TORA/TODA/ASDA/LDA.",
  "declared_distances_m": [],
  "declared_distances_status": "UNVERIFIED for current operations: the operator publishes none. Only the superseded UK AIP (below) gives declared distances. They are shown as historical reference and must be confirmed with the operator at PPR before any performance use.",
  "declared_distances_historical_aip": {"source": ARCH, "document_date": "UK eAIP AIRAC 2023-12-28, the last AIRAC to carry EGNC", "status": "SUPERSEDED / HISTORICAL; runway geometry matches the current operator site for 06/24 (1829 x 30, displaced thresholds 200/236, clearways 111/109, threshold elevations 144/184 ft) but the 01/19 stopway/clearway figures differ between the two sources", "rows": ddA},
  "runways_historical_aip": rwA,
  "performance_notes": [
    "Two asphalt runways: 06/24 (1829 x 30 m) and 01/19 (883 x 22 m, visual). Preferred runway announced by the A/G operator or read from the windsock. Left-hand circuits unless told otherwise. Circuit height 1000 ft (archived AIP).",
    "SLOPE CONFLICT: operator site says 06 'slope overall 0.75% down' and 24 '0.75% up'. But the published threshold elevations (06 = 144 ft, 24 = 184 ft) put the 24 end 40 ft HIGHER, i.e. 06 is the low end: take-off on 06 runs uphill (about 0.67% average over 1829 m, DERIVED) and on 24 runs downhill. The archived AIP says 'Runway 24 longitudinal profile, down slope gradient' and 'Runway 06 down slope gradient on initial take-off section'. Direction of the slope is therefore UNVERIFIED; do not use a signed slope for Carlisle without confirming with the operator.",
    "Archived AIP cautions: RWY 24 threshold is not visible from RWY 06 threshold or Holding Point C; Taxiways Charlie and Delta cross the midpoint of 06/24 (runway incursion hotspot); light-aircraft run-up area NW of Holding Point E; Danger Area EG D510 5 NM NE; high ground to the SE rising to 2037 ft AMSL at 7-10 NM.",
    "Intersection departures (archived AIP): 06 from Taxiway Delta TORA 945, Charlie 747, Foxtrot 721; 24 from Foxtrot 850, Charlie 827, Delta 631; 01 from RWY 24 intersection 633; 19 from Taxiway Bravo 664.",
    "Runway 06/24 has lighting during operational hours. Parking on South Apron via Taxiway Foxtrot; North Apron also available.",
    "Fuel: AVGAS 100LL, Jet A-1, F-34, on request."],
  "grass_runway_notes": "n/a (no grass runway). OurAirports lists a closed 13/31 runway (unsurfaced); ignore.",
  "conflicts_and_oddities": [
    "Runway designators: 2016 ACP form (E32178) uses 07/25 for the main runway; the archived AIP and the operator site use 06/24. 06/24 is current; 07/25 is a stale designation seen on third-party sites.",
    "True bearing differs slightly between sources: operator site 059 deg 45'/239 deg 46' vs archived AIP 059.43/239.44 deg (about 0.3 deg).",
    "01 threshold elevation: operator site 149 ft vs archived AIP 151 ft.",
    "01/19 stopway/clearway: operator site 105/129 m stopway and nil/350 m clearway vs archived AIP clearway 135/150 m and no stopway. Not reconcilable from the documents."],
  "sources": [
    {"url": WEB, "what": "Carlisle Lake District Airport airfield information (runway table, hours, fuel, circuits)", "document_date": "undated; page footer (c) 2026; retrieved 2026-11-26", "retrieved": RET},
    {"url": "https://carlisleairport.co.uk/ppr-form/", "what": "PPR form and PPR mandatory statement", "document_date": "undated", "retrieved": RET},
    {"url": ARCH, "what": "Archived UK eAIP AD 2.EGNC (declared distances, ARP, elevation, local regulations)", "document_date": "AIRAC 2023-12-28 (last version carrying EGNC)", "retrieved": RET},
    {"url": "https://en.wikipedia.org/wiki/Carlisle_Lake_District_Airport", "what": "Wikipedia (ICAO, unlicensed status, 190 ft, coordinates)", "document_date": "retrieved 2026-11-26", "retrieved": RET},
    {"url": "https://davidmegginson.github.io/ourairports-data/runways.csv", "what": "OurAirports runways.csv (cross-check only; displaced thresholds 652/794 ft match the 200/236 m)", "retrieved": RET}],
}

for r in carl["runways"]:
    r["magnetic_heading_deg_derived"] = round(r["true_bearing_deg"], 1)
    r["magnetic_heading_basis"] = "DERIVED by us: archived AIP variation 0.84 deg W (2022) +0.22 deg E/yr is about 0.0 deg in 2026, so magnetic ~= true (+/-0.3 deg). Not published by the operator."

# ---------- Eshott ----------
PI = "https://eshottairfield.com/pilot-info"
FO = "https://purple-aviation-8na2.squarespace.com/flying-orders"
esh = {
  "name": "Eshott Airfield (Bockenfield / Felton)", "icao": None,
  "icao_basis": "No ICAO code: Wikipedia and OurAirports both show none; not in UK AIP AD 2; not stated on the operator site.",
  "arp_as_published": None, "arp_lat": None, "arp_lon": None,
  "arp_candidates": [
    {"lat": 55.277356, "lon": -1.722114, "as_published": "55 deg 16'38.48\"N 1 deg 43'19.61\"W ('Grid')", "source": FO, "note": "legacy flying order book"},
    {"lat": 55.27917, "lon": -1.72083, "as_published": "55 deg 16'45\"N 01 deg 43'15\"W", "source": "https://en.wikipedia.org/wiki/Eshott_Airfield", "note": "Wikipedia"},
    {"lat": 55.280484, "lon": -1.714897, "as_published": "55.280484, -1.714897", "source": "https://davidmegginson.github.io/ourairports-data/airports.csv", "note": "OurAirports GB-0038"}],
  "arp_status": "UNVERIFIED: no authoritative ARP. Three candidates agree to within about 0.4 km. Do not use for anything finer than map display.",
  "elevation_ft_amsl": {"value": 197, "source": PI, "status": "Stated on the operator pilot-info page and in the legacy flying orders; Wikipedia agrees (197 ft / 60 m). Not an AIP value."},
  "magnetic_variation": None,
  "location": "Bockenfield, nr Felton, NE65 9QJ; 'nine miles north of Morpeth' (operator page) / '7nm North of Morpeth' (legacy flying orders). Operator: North East Aviation Services Limited (trading as Eshott Airfield).",
  "licence_status": "UNLICENSED (operator pilot-info page). Weight limit 5700 kg except in an emergency.",
  "ppr_and_hours": {"ppr": "Operator page: 'PPR is essential for joining information. Please contact 01670 787 881.' Legacy flying orders: helicopters must PPR.",
                    "hours_as_published": "Operator page: 0900-1900 (planning-permission hours; emergencies excepted per legacy flying orders). Legacy flying orders also say 'normal airfield operations 0700-2300' for aircraft movements on site.",
                    "phone": "01670 787 881; ops@eshottairfield.com", "source": PI},
  "frequencies": [{"callsign": "Eshott Radio", "mhz": "122.855", "type": "A/G", "source": PI}],
  "runways": [
    {"designator": "07/25", "length_m": 500, "width_m": 12, "surface": "asphalt", "true_bearing_deg": None, "magnetic_heading_deg_derived": None,
     "designator_implied_magnetic_range_deg": {"07": "065-074", "25": "245-254"}, "source": PI,
     "note": "Operator page calls it 07/25, 500 x 12 m. Legacy flying orders call it 08/26, 500 m. OurAirports 08/26 (1804 ft = 550 m). Wikipedia 07/25 550 m. Designator and length CONFLICT between sources: UNVERIFIED. Operator page is the best source for 500 m."},
    {"designator": "01/19 (asphalt)", "length_m": 610, "width_m": 12, "surface": "asphalt", "true_bearing_deg": None, "magnetic_heading_deg_derived": None,
     "designator_implied_magnetic_range_deg": {"01": "005-014", "19": "185-194"}, "source": PI,
     "note": "Operator page: 01/19 610 x 12 m asphalt. Legacy flying orders: 610 m tarmac, but later in the same document 'the 600m length of 19'. Runway 19 right-hand circuit is generally preferred."},
    {"designator": "01/19 (grass)", "length_m": 550, "width_m": 12, "surface": "grass", "true_bearing_deg": None, "magnetic_heading_deg_derived": None,
     "designator_implied_magnetic_range_deg": {"01": "005-014", "19": "185-194"}, "source": PI,
     "note": "Operator page: grass 01/19 550 x 12 m. Legacy flying orders: 610 m grass. Wikipedia: 550 m. Length CONFLICT (550 vs 610): UNVERIFIED; use the shorter until confirmed. Grass condition notes: none published."}],
  "runways_status": "True and magnetic headings, slope, threshold elevations, displaced thresholds and declared distances are NOT published by any source consulted: UNVERIFIED / not available.",
  "declared_distances_m": [],
  "declared_distances_status": "NOT PUBLISHED by any source consulted (operator site, legacy flying orders, community relations policy). Legacy flying orders say only that pilots needing the full take-off length 'should be satisfied that an appropriate performance calculation has been carried out and that their aircraft will safely stop within the 500m official length of runway 26 or the 600m length of 19' (note the 26 designator and 600 m there). Treat the physical runway lengths as the ceiling and apply the operator's guidance; confirm with the airfield.",
  "performance_notes": [
    "Obstacles (legacy flying orders, undated, designators may be stale): trees ~35 ft about 90 m from touchdown on short final to 01R; trees on climb-out from 19L; 20-25 ft trees about 55 m from touchdown on final to 08R (07/25 on the operator page); trees and a fence (and possible farm machinery) 25 m before the threshold of 26L (25 on the operator page).",
    "Pilots must be above 20 ft at the airfield boundary fences (operator page). Noise-sensitive areas: Felton to the north (see SkyDemon).",
    "Circuit height 1000 ft QFE, join overhead at 1500 ft and descend on the deadside (operator page). Legacy flying orders say 800 ft QFE: conflict, use the operator page (1000 ft).",
    "Cars not allowed on 01/19; aircraft encouraged to use the grass taxiway beside 01/19 (legacy flying orders).",
    "Fuel: AvGas 100LL on request (operator page); legacy orders also mention AvTur F34."],
  "grass_runway_notes": "Grass 01/19 beside the asphalt 01/19. No surface condition, drainage or hump information published: UNVERIFIED.",
  "conflicts_and_oddities": [
    "Main 500 m runway designator: 07/25 (operator) vs 08/26 (legacy orders, OurAirports). Grass 01/19 length: 550 m (operator, Wikipedia) vs 610 m (legacy orders). Asphalt 01/19: 610 m (operator) vs 600 m (one line of legacy orders). Wikipedia lists the main runway as 550 m. Circuit height 1000 ft (operator) vs 800 ft (legacy).",
    "The operator pilot-info page footer says (c) 2024 and the Community Relations Policy PDF is dated May 2024 (it says there are two available runways depending on weather). The page itself is not dated beyond that."],
  "sources": [
    {"url": PI, "what": "Eshott Airfield operator pilot information (runways, elevation, circuit, PPR, hours)", "document_date": "undated; footer (c) 2024; retrieved 2026-11-26", "retrieved": RET},
    {"url": FO, "what": "Flying Order Book on legacy Purple Aviation site (obstacles, coordinates, helicopter PPR)", "document_date": "undated, references 2018; LEGACY, lower weight", "retrieved": RET},
    {"url": "https://www.eshottairfield.com/_files/ugd/66f545_f4d42eef5a15418093fba9179ffbb6b0.pdf", "what": "Eshott Community Relations Policy EA_POL_01 Rev 2", "document_date": "May 2024", "retrieved": RET},
    {"url": "https://en.wikipedia.org/wiki/Eshott_Airfield", "what": "Wikipedia (coordinates, ICAO none, runway table)", "retrieved": RET},
    {"url": "https://davidmegginson.github.io/ourairports-data/runways.csv", "what": "OurAirports GB-0038 (cross-check only)", "retrieved": RET}],
}

# ---------- Kirkbride ----------
KI = "https://kirkbrideairfield.weebly.com/airfield-info.html"
kirk = {
  "name": "Kirkbride Airfield (ex RAF Kirkbride)", "icao": None,
  "icao_basis": "UNVERIFIED: the operator site gives no ICAO code and Kirkbride is not in the UK AIP. Third parties disagree: 'EGZF' (Chris Jones Gyroplanes page) vs 'EG3J' (flight-sim club document that says NOT FOR REAL WORLD OPERATIONS). OurAirports has none (GB-0005).",
  "arp_as_published": "N54 deg 52.93' W003 deg 12.33' (operator page, degrees and decimal minutes)", "arp_lat": 54.882167, "arp_lon": -3.2055,
  "arp_status": "From the operator page; OurAirports 54.882099, -3.204731 agrees to within about 50 m. Which point of the airfield it refers to is not stated.",
  "elevation_ft_amsl": {"value": 38, "source": KI, "status": "Operator page 'Altitude: 38ft AMSL'; Chris Jones Gyroplanes and the sim-club doc also say 38 ft. OurAirports says 16 ft (conflict, but the operator figure is the one to use)."},
  "magnetic_variation": None,
  "location": "9 miles W of Carlisle, SW of The Laythes (Kirkbride), Cumbria. Owned and maintained by Solway Light Aviation Ltd.",
  "licence_status": "UNLICENSED (operator page: 'Runway: 10/28 ... Unlicensed'). Not in the UK AIP.",
  "ppr_and_hours": {"ppr": "Landing PPR is NOT stated on the operator site; Avgas and Jet A1 are 'on a PPR basis'. Third-party pages say PPR is required for landing (events/driving days use the site): treat as PPR required, UNVERIFIED.",
                    "hours_as_published": "Not published. Avgas core hours 1000-1400 (operator home page).",
                    "phone": "07831 818165 (Airfield Ops)", "source": KI},
  "frequencies": [{"callsign": "Kirkbride Radio", "mhz": "124.405", "type": "A/G, not always manned", "source": KI, "note": "Others quote 124.400: conflict, operator figure used."}],
  "runways": [
    {"designator": "10/28", "length_m": 1280, "width_m": 46, "surface": "asphalt", "true_bearing_deg": None, "magnetic_heading_deg_derived": None,
     "designator_implied_magnetic_range_deg": {"10": "095-104", "28": "275-284"}, "source": KI,
     "note": "Operator page: 'Runway: 10/28 - 1280 x 46m Asphalt Unlicensed' and '4000ft of asphalt'. WWII runway was concrete per other sources; the operator says asphalt."},
    {"designator": "05/23", "length_m": 1000, "width_m": None, "surface": "grass", "true_bearing_deg": None, "magnetic_heading_deg_derived": None,
     "designator_implied_magnetic_range_deg": {"05": "045-054", "23": "225-234"}, "source": "https://www.chrisjonesgyroplanes.com/kirkbride-airfiield-and-weather/",
     "note": "UNVERIFIED: only the Chris Jones Gyroplanes page (undated) mentions a 1000 m grass 05/23; the operator page lists only 10/28. Do not plan on 05/23."}],
  "runways_status": "True/magnetic headings, slope, threshold elevations and declared distances are NOT published by any source consulted: UNVERIFIED / not available.",
  "declared_distances_m": [],
  "declared_distances_status": "NOT PUBLISHED. Only the physical runway length (1280 x 46 m) is given. No TORA/TODA/ASDA/LDA, no displaced thresholds, no slope.",
  "performance_notes": [
    "Single 1280 x 46 m asphalt runway; one access point to the runway (sim-club doc, low reliability).",
    "Circuits (third-party summaries, UNVERIFIED): 1000 ft QFE; circuits normally on the south side of the airfield; avoid overflying Kirkbride village to the north; overhead join; gyroplane training base (Chris Jones Gyroplanes) so non-radio aircraft are possible. Circuit direction per runway not confirmed by any source read.",
    "Operator page says Avgas is available on PPR (10 am to 2 pm core hours); Jet A1 via the JetA1 supplier.",
    "Site is used for non-aviation events including driving days; aircraft have priority, according to the Chris Jones Gyroplanes page (which reproduces a Get Into Flying review); event details come in the PPR brief."],
  "grass_runway_notes": "No grass runway on the operator page; third-party mention of grass 05/23 only (UNVERIFIED).",
  "conflicts_and_oddities": [
    "ICAO: EGZF vs EG3J vs none. Elevation: 38 ft (operator, three others) vs 16 ft (OurAirports). Radio: 124.405 (operator) vs 124.400 (others). Second runway: grass 05/23 1000 m (one third party) vs none (operator).",
    "Operator page date: its fuel-price line says 'as of 12/7/2026' (read as 12 July 2026, not verified); rest of page undated."],
  "sources": [
    {"url": KI, "what": "Kirkbride Airfield operator 'Airfield Info' page (position, altitude, runway, radio, fuel, PPR for fuel)", "document_date": "fuel prices 'as of 12/7/2026'; page otherwise undated; retrieved 2026-11-26", "retrieved": RET},
    {"url": "https://kirkbrideairfield.weebly.com/", "what": "Operator home page (contact, Avgas hours)", "document_date": "undated", "retrieved": RET},
    {"url": "https://www.chrisjonesgyroplanes.com/kirkbride-airfiield-and-weather/", "what": "Chris Jones Gyroplanes page (third party: ICAO EGZF claim, grass 05/23, PPR, circuits)", "document_date": "undated; low reliability for operational figures", "retrieved": RET},
    {"url": "https://cixvfrclub.org.uk/operations/airfieldData/UK/EG3J_Kirkbride.pdf", "what": "Flight-sim club data sheet (explicitly 'NOT TO BE USED FOR REAL WORLD OPERATIONS'); listed only to explain the EG3J claim", "document_date": "'September 25'", "retrieved": RET},
    {"url": "https://davidmegginson.github.io/ourairports-data/airports.csv", "what": "OurAirports GB-0005 (cross-check only; no runway rows)", "retrieved": RET}],
}

order = [("Eshott", esh), ("Leeds East", leeds), ("Kirkbride", kirk), ("Carlisle Lake District", carl), ("Teesside International", tees), ("Sherburn-in-Elmet", sher)]
out = {"_meta": {"generated_utc": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%MZ"),
                 "current_airac": AIRAC,
                 "conventions": "All distances metres unless suffixed. Elevations feet AMSL. 'as_published' fields are verbatim from the named source. Fields marked DERIVED were computed by us. UNVERIFIED means no source confirms it, or sources conflict. Declared distances are only given where an official source publishes them.",
                 "declared_distance_availability": {
                    "full_current_official": ["Leeds East (EGCM)", "Sherburn-in-Elmet (EGCJ)", "Teesside International (EGNV)"],
                    "historical_only": ["Carlisle Lake District (EGNC): superseded AIP AIRAC 2023-12-28 only"],
                    "none_published": ["Eshott", "Kirkbride"]}},
       "airfields": {k: v for k, v in order}}
json.dump(out, open(OUT, "w"), indent=2, ensure_ascii=False)
print("wrote", OUT)
