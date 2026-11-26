"""Build fr172e-poh.json. Every value below was read from the FAA TCDS PDFs in
research/poh-sources/fr172e/ (text layer, checked against rendered page images).
Nothing is interpolated. Moments/1000 for envelope vertices are plain weight x arm
products and are labelled as computed.

Usage: python3 -I build_json.py AA1B_JSON OUT_JSON
"""
import json
import sys

aa1b_path, out_path = sys.argv[1], sys.argv[2]
aa1b = json.load(open(aa1b_path))

NO_POH = (
    "The FR172E Owner's Manual was not obtained: no free copy exists online (searched 2026-11-26, see notes). "
    "The TCDS has no performance data. Value withheld rather than substituted from another model."
)

def vert(points):
    return [[w, a] for w, a in points]

def moments(points):
    return [[w, round(w * a / 1000, 3)] for w, a in points]

normal_pts = [(1950, 35.0), (2500, 40.5), (2500, 47.3), (1950, 47.3)]
utility_pts = [(1950, 35.0), (2200, 37.5), (2200, 40.5), (1950, 40.5)]

perf_missing = {
    "status": "UNVERIFIED",
    "available": False,
    "rows": [],
    "reason": NO_POH,
}

doc = {
    "_about": {
        "aircraft": "Reims/Cessna FR172E 'Reims Rocket' (UK G-AWCN, 1968, c/n reported as FR17200020)",
        "purpose": (
            "Data for a weight & balance and performance app, same shape as aa1b-poh.json. "
            "LIMITS AND W&B ONLY: every value comes from FAA Type Certificate Data Sheet A18EU (the FR172 series TCDS) "
            "and is cross-checked against TCDS 3A17 (the US-built R172E/T-41B, same engine, weight and CG limits). "
            "The FR172E Owner's Manual could not be obtained, so there are NO take-off, landing, climb, cruise or stall "
            "tables, NO sample loading problem and NO demonstrated crosswind. Those sections are present with "
            "available=false so the app can load the file and must refuse performance calculations for this aircraft. "
            "Standard 172 (O-300) data and later-model (FR172J/K, R172K Hawk XP) data were deliberately NOT substituted."
        ),
        "transcribed_utc": "2026-11-26",
        "units_note": (
            "TCDS speeds are MPH 'True Ind.' (true indicated airspeed, i.e. CAS in CAR 3 usage) with knots in brackets; "
            "weights lb; arms inches aft of datum; moments lb.in (moment/1000 values here are computed weight x arm, "
            "the TCDS gives arms only); fuel US gallons; oil US quarts."
        ),
        "performance_available": False,
        "arithmetic_crosschecks": {
            "flags": [],
            "checks": [
                "Forward CG line (1950 lb, 35.0) to (2500 lb, 40.5) has slope 0.01 in/lb, giving 37.5 in at 2200 lb, which matches the utility-category forward limit at 2200 lb. Consistent.",
                "Unusable fuel 36 lb (Note 1) = 52 gal total - 46 gal usable = 6 gal, i.e. 6.0 lb/gal. Consistent.",
                "2500 lb x 0.45359237 = 1133.98 kg, matching the 1134 kg MTOM on G-INFO for G-AWCN (normal category).",
            ],
        },
    },
    "sources": {
        "TCDS-A18EU-R10": {
            "title": "FAA Type Certificate Data Sheet A18EU, Revision 10, January 16, 2025 (Textron Aviation Inc.) - Reims FR172E, F, G, H, J, K",
            "url": "https://drs.faa.gov/browse/excelExternalWindow/DRSDOCID189199282620250117143432.0001",
            "download_api": "https://drs.faa.gov/api/content/alf/37c6054d-fd31-41ed-bd27-7c21f77d13ba (needs a DRS guest-session cookie from https://drs.faa.gov/guest/login?targetUrl=/browse)",
            "local_file": "poh-sources/fr172e/TCDS_A18EU_rev10_FAA.pdf",
            "sha256": "ac55344c318f0789b4a70d8471fab132b4cfd1440e05e805e0f92f784e314cac",
            "note": "Current revision. Text PDF, 14 pages. FR172E section is Part I, pages 1-2; datum and Note 1 page 8; placards (Note 2) pages 9-13; Note 5 page 14.",
        },
        "TCDS-A18EU-R7": {
            "title": "FAA Type Certificate Data Sheet A18EU, Revision 7, October 13, 1992 (Reims Aviation S.A.)",
            "url": "https://drs.faa.gov/browse/excelExternalWindow/C057E26943D5380B8525673D005BCD65.0001",
            "download_api": "https://drs.faa.gov/api/content/alf/63377aae-194b-461e-bc39-291f5a63d813",
            "local_file": "poh-sources/fr172e/TCDS_A18EU_rev7_FAA_1992.pdf",
            "sha256": "d36f02b7e181e1a7206cdcdc6b8e592ea989f107ad611d17e2d56690607e0db3",
            "note": "Issued while Reims held the TC. FR172E figures identical to Rev 10 except approval dates (see notes).",
        },
        "TCDS-3A17-R47": {
            "title": "FAA Type Certificate Data Sheet 3A17, Revision 47, July 29, 2015 (Textron Aviation) - 175, P172D, R172E-K, 172RG",
            "url": "https://drs.faa.gov/browse/excelExternalWindow/CB2BFE3BB96650FF86257ED2006AA7B5.0001",
            "download_api": "https://drs.faa.gov/api/content/alf/dca77f9c-18fd-4410-8af4-35d5a8363cac",
            "local_file": "poh-sources/fr172e/TCDS_3A17_rev47_FAA.pdf",
            "sha256": "6f96ad72c39d8aa1ff1130191f4a999f015ab8d4bad96b49c7005b1f8c558128",
            "note": "US-built R172E (USAF/Army T-41B) is the closest US equivalent: same IO-360-D, 2800 rpm/210 hp, 2500 lb, same CG range. Used only as a cross-check. Section IV pages 5-6; datum p13; Note 1 p14.",
        },
    },
    "limitations": {
        "category": {
            "value": "Normal (4 seats) or Utility (2 seats, baggage compartment and rear seat must not be occupied)",
            "ref": ["TCDS-A18EU-R10 p1 '4 PCLM (Normal category), 2 PCLM (Utility category)'", "TCDS-A18EU-R10 p9 Note 2(2)"],
        },
        "max_weight_lb": {
            "value": 2500,
            "utility_lb": 2200,
            "kg_equivalent_normal": 1133.98,
            "ref": ["TCDS-A18EU-R10 p2", "TCDS-A18EU-R10 p9 Note 2(1) '2500 lb. for Models FR172E and FR172F'", "TCDS-3A17-R47 p5 (R172E)"],
            "note": "No separate ramp, take-off or landing weight is given for the FR172E (a 2558 lb ramp weight applies only to the FR172K 1979 on).",
        },
        "max_ramp_weight_lb": {"value": None, "reason": "Not specified for the FR172E; only a single maximum weight per category."},
        "max_landing_weight_lb": {"value": None, "reason": "Not specified for the FR172E; only a single maximum weight per category."},
        "load_factors": {
            "normal_flaps_up": "+3.8 / -1.52",
            "normal_flaps_down": "+3.5",
            "utility_flaps_up": "+4.4 / -1.76",
            "utility_flaps_down": "+3.5",
            "ref": "TCDS-A18EU-R10 p9 Note 2(1) and 2(2)",
        },
        "spins": "Normal category: placard text for FR172E (Note 2(1)) is the generic 'operate in compliance with...' placard; the 'No acrobatic maneuvers including spins approved' wording appears for R172E in TCDS-3A17 Note 2(A)(2). Utility category placard lists 'Spins - Slow deceleration' as an approved manoeuvre entry (A18EU Note 2(2)). Confirm against the aircraft's own placards/manual.",
        "approved_manoeuvres_utility": {
            "chandelles_mph": 127,
            "lazy_eights_mph": 127,
            "steep_turns_mph": 127,
            "spins": "Slow deceleration",
            "stalls_except_whip": "Slow deceleration",
            "condition": "Utility category, 2200 lb max, baggage compartment and rear seat not occupied",
            "ref": "TCDS-A18EU-R10 p9 Note 2(2)",
        },
        "flight_in_known_icing": {"value": None, "reason": "Not stated for the FR172E in the TCDS (later models' placards prohibit it)."},
        "max_altitude_loss_in_stall_ft": {"value": None, "reason": "Not stated for the FR172E (160 ft appears only for FR172J/K placards)."},
        "certification_basis": {"value": "FAR 21.29, CAR 3 effective May 15, 1956, with no amendments", "ref": "TCDS-A18EU-R10 p8"},
        "approval_date": {
            "value": "September 19, 1967 (Rev 10) / December 20, 1967 (Rev 7)",
            "ref": ["TCDS-A18EU-R10 p1", "TCDS-A18EU-R7 p1"],
            "note": "The two revisions disagree; immaterial to the app.",
        },
        "placards": {
            "fuel_selector": "When switching from dry tank, turn pump on 'HIGH' momentarily",
            "flap_handle": "Avoid slips with extended [sic - 'flaps' missing in TCDS text]",
            "baggage_compartment": "200 pounds maximum baggage or 120 lb. aux. seat passenger. For additional loading instructions see weight and balance data.",
            "ref": "TCDS-A18EU-R10 p12 Note 2(9), 2(10a); p13 Note 2(11b)",
        },
    },
    "airspeeds": {
        "_units": "MPH 'True Ind.' (TIAS = CAS) per TCDS; knots in brackets. Rev 10 also labels the block '(KIAS)', which conflicts with 'True Ind.' on each line; Rev 7 and 3A17 (TIAS) do not say KIAS. Treat as CAS.",
        "Vne_mph_cas": {"value": 182, "kt": 158, "ref": ["TCDS-A18EU-R10 p2", "TCDS-A18EU-R7 p1", "TCDS-3A17-R47 p5"]},
        "Vno_mph_cas": {"value": 145, "kt": 126, "ref": ["TCDS-A18EU-R10 p2", "TCDS-3A17-R47 p5"]},
        "Va_mph_cas": {"value": 127, "kt": 110, "ref": ["TCDS-A18EU-R10 p2", "TCDS-3A17-R47 p5"], "note": "At 2500 lb; TCDS gives no weight-reduced Va."},
        "Vfe_mph_cas": {"value": 100, "kt": 87, "ref": ["TCDS-A18EU-R10 p2", "TCDS-3A17-R47 p5"], "note": "Flaps 0-40 deg; take-off flap 0-10 deg."},
        "arcs_mph_cas": {"value": None, "status": "UNVERIFIED", "reason": "Instrument markings (white/green/yellow arcs) are not listed in the TCDS. Needs the Owner's Manual or the aircraft's ASI."},
        "stall_speeds_mph_cas": {"value": None, "status": "UNVERIFIED", "reason": NO_POH},
        "Vso_mph_cas": {"value": None, "status": "UNVERIFIED", "reason": NO_POH},
        "Vs1_mph_cas": {"value": None, "status": "UNVERIFIED", "reason": NO_POH},
        "Vx_mph_ias": {"value": None, "status": "UNVERIFIED", "reason": NO_POH},
        "Vy_mph_ias": {"value": None, "status": "UNVERIFIED", "reason": NO_POH},
        "best_glide_mph_ias": {"value": None, "status": "UNVERIFIED", "reason": NO_POH},
        "approach_mph": {"value": None, "status": "UNVERIFIED", "reason": NO_POH},
        "airspeed_correction_mph": {"value": None, "status": "UNVERIFIED", "reason": NO_POH},
        "demonstrated_crosswind": {
            "value_kt": None,
            "status": "UNVERIFIED",
            "reason": "Not in TCDS A18EU or 3A17 for the FR172E/R172E. The only crosswind figure in A18EU (20 kt at 90 deg) is the FR172K 1977-78 placard and does not apply. Needs the Owner's Manual or the aircraft's placards.",
        },
    },
    "engine": {
        "model": "Rolls Royce Continental IO-360-D (TCDS 3A17 lists IO-360-D or IO-360-DB for the R172E)",
        "rated": "210 hp at 2800 rpm, for all operations (no time-limited take-off rating)",
        "max_rpm": 2800,
        "ref": ["TCDS-A18EU-R10 p1", "TCDS-3A17-R47 p5"],
        "instrument_markings": {"value": None, "reason": "Oil temp/pressure, fuel flow and MP markings are not in the TCDS."},
        "propellers": {
            "standard": "McCauley constant speed, hub D2A34C67, blades 76C, diameter 74.5-76 in, pitch at 30 in station low 11.7 deg / high 22.5 deg; governor Woodward J210452 or McCauley C290-D2/T6",
            "alternative": "McCauley fixed pitch 1B235/DFC (T-41C), diameter 76.5-78 in, static 2270-2370 rpm",
            "ref": ["TCDS-A18EU-R10 p2", "TCDS-3A17-R47 p5 (lists governor as Woodward F210452; also allows 2A34C209/78CCA-2 on the R172E T-41B)"],
            "note": "G-AWCN is described as constant-speed; confirm which propeller and governor are fitted from its records.",
        },
    },
    "fuel": {
        "grade": {
            "value": "100/130 minimum grade aviation gasoline",
            "ref": ["TCDS-A18EU-R10 p1", "TCDS-3A17-R47 p5"],
            "note": "100LL is not named for the FR172E (A18EU names 100LL only for the FR172K 1978 on). Its use with the IO-360-D: UNVERIFIED, check Continental guidance / UK practice.",
        },
        "tanks": "Two 26 US gal tanks in the wings",
        "capacity_per_tank_usg": {"total": 26, "usable": 23, "ref": "TCDS-A18EU-R10 p2", "note": "Per-tank usable 23 is 46/2; the TCDS states only the total usable."},
        "capacity_total_usg": {"total": 52, "usable": 46, "ref": ["TCDS-A18EU-R10 p2", "TCDS-3A17-R47 p5"]},
        "long_range_tanks": {"value": None, "reason": "The TCDS lists only the 52 gal installation for the FR172E. No long-range option is listed. (FR172J flight manual shows an auxiliary tank, but that is a later model.)"},
        "unusable_usg": {
            "value": 6,
            "weight_lb": 36,
            "arm_in": 46.0,
            "included_in_empty_weight": True,
            "ref": "TCDS-A18EU-R10 p8 Note 1: 'certificated empty weight ... must include unusable fuel of 36 lb. at (+46)'",
            "note": "6 gal = 52 - 46. Note the unusable-fuel arm (+46) differs from the tank arm (+48).",
        },
        "fuel_weight_lb_per_usg": {
            "value": 6.0,
            "ref": "Derived: TCDS Note 1 gives 36 lb for the 6 gal unusable.",
            "note": "The TCDS does not state lb/gal directly.",
        },
        "arm_in": {"value": 48.0, "both_tanks": True, "ref": ["TCDS-A18EU-R10 p2", "TCDS-3A17-R47 p5"]},
    },
    "oil": {
        "capacity_usqt": {
            "value": 10,
            "ref": ["TCDS-A18EU-R10 p2", "TCDS-3A17-R47 p5"],
            "note": "Cessna Service Letter SE74-18 (Aug 23, 1974) allows a reduction to 8 qt with 5 qt usable (TCDS Note 5).",
        },
        "usable_usqt": {
            "value": None,
            "status": "UNVERIFIED",
            "reason": "Sources conflict: A18EU (Rev 7 and Rev 10) says '10 qt. at -21.5 (1 qt. unusable)' for the FR172E/F; A18EU says '7 qt. unusable' for the FR172G and '7 qt. usable' for the FR172H; 3A17 says '(7 qt. usable)' for the R172E. 7 qt usable is the likeliest reading, but it is not consistent in the FR172E's own entry.",
        },
        "minimum_for_operation_usqt": {"value": None, "reason": NO_POH},
        "weight_lb": {"value": None, "reason": "Oil weight per quart is not given in the TCDS. Use the figure on G-AWCN's weight schedule."},
        "arm_in": {"value": -21.5, "ref": ["TCDS-A18EU-R10 p2", "TCDS-3A17-R47 p5"]},
        "included_in_certificated_empty_weight": {
            "value": False,
            "ref": "TCDS-A18EU-R10 p8 Note 1: 'undrainable oil of 0.0 lb. at (-21.5) for Models FR172E through FR172J'",
            "note": "So the TCDS empty weight excludes oil and oil must be added as a load line, UNLESS G-AWCN's weight schedule says its basic weight includes oil (UK schedules often do). Check the schedule before adding oil.",
        },
    },
    "weight_and_balance": {
        "units": {"weight": "lb", "arm": "inches aft of datum", "moment": "lb.in (moment/1000 values computed here)"},
        "datum": {
            "value": "Front face of firewall",
            "ref": ["TCDS-A18EU-R10 p8", "TCDS-A18EU-R7 p6"],
            "note": "TCDS 3A17 (R172E) says 'Lower front face of firewall'. All arms forward of the firewall are negative (engine oil at -21.5).",
        },
        "levelling": {"value": "Upper door sill", "ref": "TCDS-A18EU-R10 p8"},
        "stations": [
            {
                "item": "Front seats (pilot and front passenger)",
                "arm_in": 36.0,
                "ref": ["TCDS-A18EU-R10 p2 'Four (two at +36, two at +70)'", "TCDS-3A17-R47 p5"],
                "note": "Single TCDS figure. Cessna owner's manuals usually give a range for adjustable front seats; that range is not available for the FR172E. UNVERIFIED as a loading arm until checked against the aircraft's W&B schedule or manual.",
                "status": "UNVERIFIED",
            },
            {
                "item": "Rear seats",
                "arm_in": 70.0,
                "ref": ["TCDS-A18EU-R10 p2", "TCDS-3A17-R47 p5"],
                "note": "Single TCDS figure; check against the aircraft's W&B schedule.",
                "status": "UNVERIFIED",
            },
            {
                "item": "Baggage",
                "arm_in": 95.0,
                "max_lb": 120,
                "status": "UNVERIFIED",
                "ref": ["TCDS-A18EU-R10 p2 'Maximum Baggage 120 lb. (+95)'", "TCDS-A18EU-R10 p13 Note 2(11b) placard", "TCDS-3A17-R47 p5 'Maximum baggage 200 lbs. (+95)' (R172E)"],
                "note": "CONFLICT. The FR172E limitation line says 120 lb, but the required baggage-compartment placard for the FR172E thru FR172H says '200 pounds maximum baggage or 120 lb. aux. seat passenger', and the identical US R172E is 200 lb. 120 lb is kept as the conservative value until G-AWCN's placard / manual / weight schedule is checked. No baggage sub-areas are defined for the FR172E (two areas appear from the FR172J on).",
            },
            {
                "item": "Auxiliary (child) seat in baggage area",
                "arm_in": None,
                "max_lb": 120,
                "ref": "TCDS-A18EU-R10 p13 Note 2(11b)",
                "reason": "Arm not given in the TCDS.",
            },
            {
                "item": "Fuel (both wing tanks)",
                "arm_in": 48.0,
                "max_usable_usg": 46,
                "ref": ["TCDS-A18EU-R10 p2", "TCDS-3A17-R47 p5"],
                "note": "Add usable fuel only; the 6 gal unusable (36 lb at +46) is already in the certificated empty weight.",
            },
            {
                "item": "Oil (10 qt)",
                "arm_in": -21.5,
                "weight_lb": None,
                "ref": ["TCDS-A18EU-R10 p2", "TCDS-A18EU-R10 p8 Note 1"],
                "note": "Weight not in the TCDS. Certificated empty weight excludes oil (undrainable oil 0.0 lb). Check whether G-AWCN's basic weight includes it.",
            },
        ],
        "cg_envelope": {
            "category": "Normal",
            "source_definition": "(+40.5) to (+47.3) at 2500 lb; (+35.0) to (+47.3) at 1950 lb. Straight line variation between points given.",
            "ref": ["TCDS-A18EU-R10 p2", "TCDS-A18EU-R7 p1", "TCDS-3A17-R47 p5 (R172E identical)"],
            "vertices_weight_lb_arm_in": vert(normal_pts),
            "vertices_weight_lb_moment_per_1000_computed": moments(normal_pts),
            "notes": [
                "Forward limit: straight line 35.0 in at 1950 lb to 40.5 in at 2500 lb. Aft limit 47.3 in at all tabulated weights.",
                "BELOW 1950 lb THE ENVELOPE IS NOT DEFINED by the TCDS (no 'or less' wording for the FR172E). The polygon is closed at 1950 lb. A loaded weight below 1950 lb is outside published data; the app should flag it rather than extrapolate. (Cessna owner's manuals of this era usually extend 35.0 in vertically to a lower weight, but that chart was not available.)",
                "Moment/1000 columns are weight x arm computed for the app; the TCDS gives arms, not moments.",
                "Empty weight CG range: none (TCDS).",
            ],
        },
        "cg_envelope_utility": {
            "category": "Utility (max 2200 lb; baggage compartment and rear seat must not be occupied)",
            "source_definition": "(+37.5) to (+40.5) at 2200 lb; (+35.0) to (+40.5) at 1950 lb. Straight line variation between points given.",
            "ref": ["TCDS-A18EU-R10 p2", "TCDS-3A17-R47 p5"],
            "vertices_weight_lb_arm_in": vert(utility_pts),
            "vertices_weight_lb_moment_per_1000_computed": moments(utility_pts),
            "notes": ["Below 1950 lb not defined; closed at 1950 lb as for normal category."],
        },
        "sample_loading_problem": {"available": False, "rows": [], "status": "UNVERIFIED", "reason": NO_POH},
        "loading_graph": {"available": False, "reason": NO_POH},
    },
    "takeoff": dict(perf_missing, not_in_source={"all": "No take-off data in any source obtained. Do not substitute R172K Hawk XP, FR172J or standard 172 figures."}),
    "landing": dict(perf_missing, not_in_source={"all": "No landing data in any source obtained."}),
    "rate_of_climb": dict(perf_missing, service_ceiling_ft={"value": None, "reason": NO_POH}),
    "cruise": dict(perf_missing, reserve_assumption=None, performance_specifications_summary=None),
    "glide": {"glide_ratio": {"value": None, "status": "UNVERIFIED", "reason": NO_POH}},
    "sources_to_obtain": {
        "priority_1": "G-AWCN's own Owner's Manual / flight manual and any UK CAA flight manual supplement, plus its current weight & balance schedule (basic weight, arm, whether oil is included, seat arms, baggage placard).",
        "known_reprints_not_bought": [
            "Essco Aircraft: Cessna FR172G Reims Rocket 1970 Owner's Manual, D744-13-RAND-250-8/69 (1970 model, 2550 lb; nearest Reims edition found for sale) https://www.esscoaircraft.com/products/cessna-fr172g-reims-rocket-1970-owners-manual",
            "Pilot Mall: Cessna R172E Army Model T-41B Owner's Manual (US-built twin of the FR172E per TCDS) https://www.pilotmall.com/products/cessna-r172e-army-model-t-41b-owners-manual",
            "Essco Aircraft: Cessna Army Model T-41B Operator's Manual TM 55-1510-212-10 https://www.esscoaircraft.com/products/cessna-army-model-t-41b-operators-manual",
            "flight-manuals-online.com: T-41B TM 55-1510-212-10 (31-10-74, ~135 pp) bundle https://www.flight-manuals-online.com/?p=5698",
        ],
        "note": "An FR172E-specific owner's manual reprint was not found for sale. Textron's support site reportedly lists no POH/AFM for the 1968 Reims Rocket (EuroGA thread, May 2021).",
    },
    "uk_caa_performance_factors": dict(
        aa1b["uk_caa_performance_factors"],
        _copied_from="aa1b-poh.json (aircraft-independent CAA SS09/SS12 factors, transcribed by the AA-1B extraction; not re-read here). There are no FR172E POH distances to apply them to.",
    ),
}

with open(out_path, "w") as f:
    json.dump(doc, f, indent=2, ensure_ascii=False)
    f.write("\n")
print("wrote", out_path)
