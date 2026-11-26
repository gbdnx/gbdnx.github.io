"""Build aa1b-poh.json from values transcribed by hand from the scanned 1979 POH and the FAA TCDS.

Every number here was read off a page image of the Gulfstream American AA-1B Owner's Manual,
AA1B-137-3 Reissue Jan 15/79 (see the "ref" fields, which use the manual's own page numbers).
The TCDS is used only where that POH is silent. Nothing is interpolated.
Run from research/: python3 -I scripts/build_aa1b.py aa1b-poh.json
"""
import json
import sys

POH79 = "POH-1979"   # AA1B-137-3 Reissue: Jan 15/79, Gulfstream American
TCDS = "TCDS-A11EA-R13"

ALT_HDR = [
    {"pressure_altitude_ft": 0, "temp_F": 59},
    {"pressure_altitude_ft": 2000, "temp_F": 52},
    {"pressure_altitude_ft": 4000, "temp_F": 45},
    {"pressure_altitude_ft": 6000, "temp_F_takeoff_table": 38, "temp_F_landing_table": 37},
]


def cruise_rows(raw):
    out = []
    for alt, rows in raw:
        for rpm, pct, tas, gph, endu, rng in rows:
            out.append({"altitude_ft": alt, "rpm": rpm, "percent_power": pct, "tas_mph": tas,
                        "fuel_flow_usgph": gph, "endurance_hr": endu, "range_statute_mi": rng})
    return out


cruise_trainer = cruise_rows([
    (2500, [(2600, 77, 125, 6.5, 3.2, 400), (2500, 70, 118, 5.8, 3.6, 420), (2400, 64, 112, 5.3, 3.9, 437),
            (2300, 59, 106, 4.9, 4.2, 445), (2200, 54, 100, 4.7, 4.5, 444), (2100, 52, 95, 4.5, 4.6, 441)]),
    (4500, [(2600, 74, 124, 6.2, 3.3, 410), (2500, 68, 117, 5.6, 3.7, 428), (2400, 62, 110, 5.1, 4.0, 438),
            (2300, 57, 105, 4.8, 4.3, 444), (2200, 54, 100, 4.6, 4.4, 442), (2100, 52, 97, 4.5, 4.5, 437)]),
    (6500, [(2600, 71, 122, 5.9, 3.5, 419), (2500, 65, 116, 5.4, 3.8, 431), (2400, 60, 109, 5.0, 4.0, 439),
            (2300, 57, 104, 4.8, 4.3, 443), (2200, 54, 100, 4.6, 4.4, 439)]),
    (8500, [(2600, 68, 120, 5.7, 3.6, 428), (2500, 63, 114, 5.3, 3.9, 437), (2400, 59, 108, 4.9, 4.1, 442),
            (2300, 57, 104, 4.8, 4.2, 438)]),
    (10500, [(2600, 66, 119, 5.5, 3.7, 433), (2500, 62, 114, 5.2, 3.9, 438), (2400, 59, 109, 4.9, 4.1, 440)]),
])

cruise_tr2 = cruise_rows([
    (2500, [(2600, 86, 136, 7.4, 2.8, 379), (2500, 78, 130, 6.6, 3.1, 404), (2400, 71, 123, 5.9, 3.6, 433),
            (2300, 64, 116, 5.3, 3.9, 449), (2200, 58, 108, 4.8, 4.3, 460), (2100, 52, 99, 4.5, 4.6, 456)]),
    (4500, [(2600, 82, 135, 7.0, 3.0, 395), (2500, 75, 129, 6.3, 3.3, 418), (2400, 67, 121, 5.6, 3.7, 441),
            (2300, 61, 113, 5.1, 4.0, 453), (2200, 56, 106, 4.7, 4.4, 458), (2100, 51, 96, 4.4, 4.6, 444)]),
    (6500, [(2600, 79, 134, 6.7, 3.1, 407), (2500, 72, 127, 5.9, 3.5, 432), (2400, 65, 119, 5.4, 3.8, 446),
            (2300, 59, 112, 4.9, 4.2, 460), (2200, 54, 104, 4.5, 4.5, 464)]),
    (8500, [(2600, 75, 133, 6.3, 3.3, 426), (2500, 68, 125, 5.7, 3.6, 440), (2400, 62, 117, 5.2, 3.9, 454),
            (2300, 57, 109, 4.7, 4.3, 459)]),
    (10500, [(2600, 72, 130, 5.9, 3.5, 435), (2500, 66, 122, 5.4, 3.8, 447), (2400, 60, 114, 5.0, 4.1, 455)]),
])


def to_rows(variant, data):
    # data: {headwind_kt: [(gr, d50) x 4 altitudes]}
    out = []
    for hw, cells in data.items():
        for alt, (gr, d50) in zip([0, 2000, 4000, 6000], cells):
            out.append({"variant": variant, "headwind_kt": hw, "pressure_altitude_ft": alt,
                        "ground_run_ft": gr, "total_to_clear_50ft_ft": d50})
    return out


takeoff_rows = to_rows("Trainer (climb prop, std)", {
    0: [(810, 1550), (912, 1810), (1055, 2179), (1207, 2655)],
    10: [(569, 1185), (651, 1399), (758, 1698), (875, 2093)],
    20: [(373, 858), (431, 1032), (510, 1266), (599, 1586)],
}) + to_rows("TR-2 (cruise prop, std)", {
    0: [(890, 1590), (1015, 1850), (1190, 2220), (1380, 2695)],
    10: [(625, 1215), (725, 1430), (855, 1730), (1000, 2125)],
    20: [(410, 880), (480, 1055), (575, 1290), (685, 1610)],
})

doc = {
    "_about": {
        "aircraft": "Grumman American AA-1B Trainer / TR-2 (UK G-BDNX, c.1975)",
        "purpose": "Data for a weight & balance and performance app. Every value transcribed cell-for-cell "
                   "from page images of the 1979 reissue of the AA-1B POH (POH-1979); nothing interpolated. "
                   "The FAA TCDS is used only where that POH is silent. Items the sources do not give are "
                   "null with a reason.",
        "transcribed_utc": "2026-11-26",
        "units_note": "Speeds in the POH are MPH (statute) unless marked; wind in the take-off table and "
                      "landing note is KNOTS; temperatures in deg F; distances in feet; weights lb; arms inches "
                      "aft of datum; moments lb.in (POH tables show moment/1000); fuel US gallons.",
    },
    "sources": {
        POH79: {
            "title": "Gulfstream American Owner's Manual Model AA-1B Trainer & Tr2",
            "pub_no": "AA1B-137-3 Reissue: Jan 15/79",
            "url": "https://yankee-aviation.com/docs/AA1B%20POH%20w:DMA%20AUX%20Fuel.pdf",
            "listed_on": "https://yankee-aviation.com/pohs.htm",
            "local_file": "poh-sources/AA1B_POH_DMA_AUX_Fuel.pdf",
            "sha256": "26400e244e5c9ec96f7d55b8926fea63041c47a4e96ee7e422520c3e198e21f9",
            "note": "60 scanned single pages, no text layer. Refs use the manual's own page numbers "
                    "(e.g. 5-2); 'inside front cover' is the Performance-Specifications page and "
                    "'inside back cover' the Service Requirements page, as the table of contents names them. "
                    "PDF pages 13-16, bound between manual pages 1-4 and 1-5, are a Dallas Metroplex "
                    "Aviation extended-range fuel system description (page 1 and a blank page) and "
                    "drawing AUX100 sheets 1 and 2 of 13. Nothing in this file is taken from them.",
        },
        TCDS: {
            "title": "FAA Type Certificate Data Sheet A11EA, Revision 13, December 12, 2013 (True Flight Holdings)",
            "url": "https://data.ntsb.gov/Docket/Document/docBLOB?ID=40440381&FileExtension=.PDF&FileName=FAA+AA-1+Type+Certificate+Data+Sheet-Master.PDF",
            "alt_url_rev12": "https://library.grumman-parts.com/wp-content/uploads/2014/04/A11EA.pdf",
            "local_file": "poh-sources/TCDS_A11EA_ntsb.pdf",
            "sha256": "dfa91936dde1413887992bc8809a271ab7978720c2dd92c694836f8d584bafa3",
            "note": "Text PDF; AA-1B section is Part III, pages 4-5; general data pages 6-8. "
                    "Used only where POH-1979 is silent.",
        },
        "CAA-SS09": {
            "title": "CAA SafetySense SS09 Weight, Balance and Performance (August 2024)",
            "url": "https://www.caa.co.uk/media/wcebqozv/ssl09-caa-safety-sense-weight-balance-and-performance.pdf",
            "listing": "https://www.caa.co.uk/general-aviation/safety-topics/safety-sense-leaflets/",
            "local_file": "poh-sources/CAA_SafetySense_SS09_Weight_Balance_Performance_Aug2024.pdf",
            "sha256": "41a5e23c35760439254c9c0ba1033f9ef8fbf578f13e80563432ea2fda478cc3",
        },
        "CAA-SS12": {
            "title": "CAA SafetySense SS12 Strip Flying (May 2024)",
            "url": "https://www.caa.co.uk/media/lpwhsrfn/safetysense12-strip-flying.pdf",
            "local_file": "poh-sources/CAA_SafetySense_SS12_Strip_Flying_May2024.pdf",
            "sha256": "064bef9659f61ab81306b20887cde58f63f394cb4b2b27c42d8745aa5c3b0f55",
        },
    },

    "limitations": {
        "category": {"value": "Utility only", "ref": [f"{POH79} 4-1", f"{TCDS} p4"]},
        "max_weight_lb": {"value": 1560, "ref": [f"{POH79} 4-1", f"{TCDS} p4"],
                          "note": "No separate ramp, take-off or landing weight is given in either source."},
        "max_ramp_weight_lb": {"value": None, "reason": "Not specified; only a single maximum weight (1560 lb)."},
        "max_landing_weight_lb": {"value": None, "reason": "Not specified; only a single maximum weight (1560 lb)."},
        "load_factors": {"flaps_up": "+4.4 / -1.76", "flaps_down": "+3.5", "ref": [f"{POH79} 4-1", f"{TCDS} p7"]},
        "spins": {"value": "PROHIBITED", "ref": f"{POH79} 4-1, iv",
                  "note": "POH iv: a spin allowed to go beyond one turn without proper recovery can develop into a mode from which recovery is not possible."},
        "approved_manoeuvres": {"chandelles_mph_cas": 135, "lazy_eights_mph_cas": 135, "steep_turns_mph_cas": 135,
                                "stalls_except_whip": "slow deceleration", "ref": f"{POH79} 4-1"},
        "flight_in_known_icing": "Not approved",
        "max_altitude_loss_in_stall_ft": {"value": 300, "ref": f"{TCDS} p7"},
        "demonstrated_fuel_unbalance_usg": {"value": 7, "ref": f"{TCDS} p8 placard"},
    },

    "airspeeds": {
        "_units": "MPH CAS unless stated. TCDS knot equivalents in brackets where given.",
        "Vne_mph_cas": {"value": 195, "kt": 169, "ref": [f"{POH79} 4-2", f"{TCDS} p4"]},
        "Vno_mph_cas": {"value": 144, "kt": 125, "ref": [f"{POH79} 4-2 (top of green arc)", f"{TCDS} p4"]},
        "Va_mph_cas": {"value": 135, "kt": 117, "ref": [f"{POH79} 4-1, 4-2", f"{TCDS} p4"]},
        "Vfe_mph_cas": {"value": 115, "kt": 100, "ref": [f"{POH79} 4-2 (top of white arc), 2-5, 3-5", f"{TCDS} p4"]},
        "canopy_open_max_mph_cas": {"value": 130, "kt": 113, "ref": f"{POH79} 4-2; 1-2 says canopy may be slid half open up to 130 MPH"},
        "arcs_mph_cas": {"white": [61, 115], "green": [64, 144], "yellow": [144, 195], "red_line": 195,
                         "ref": f"{POH79} 4-2"},
        "stall_speeds_mph_cas": {
            "ref": f"{POH79} 5-6 Figure 12 (also 3-5 placard)",
            "conditions": "1560 lb, power off",
            "bank_angles_deg": [0, 20, 40, 60],
            "aft_cg": {"flaps_up": [62, 64, 71, 88], "flaps_down": [60, 62, 69, 85]},
            "forward_cg": {"flaps_up": [64, 66, 73, 91], "flaps_down": [61, 63, 70, 86]},
        },
        "Vso_mph_cas": {"value": 61, "note": "Forward CG, flaps down, 0 deg bank, 1560 lb (aft CG: 60). Bottom of white arc is 61.",
                        "ref": f"{POH79} 5-6"},
        "Vs1_mph_cas": {"value": 64, "note": "Forward CG, flaps up, 0 deg bank, 1560 lb (aft CG: 62). Bottom of green arc is 64.",
                        "ref": f"{POH79} 5-6"},
        "Vx_mph_ias": {"sea_level": 75, "at_10000ft": 80, "ref": f"{POH79} 3-3, 2-4",
                       "note": "POH gives only the two end points; values between are not tabulated."},
        "Vy_mph_ias": {"by_altitude": [[0, 89], [2500, 88], [4500, 87], [6500, 86], [8500, 85], [10500, 84]],
                       "ref": f"{POH79} 5-3 Figure 9 (IAS column); 3-3 says 89 at SL to 84 at 10,000 ft"},
        "normal_climb_mph": {"value": 95, "ref": f"{POH79} 2-4, 3-3"},
        "best_glide_mph_ias": {"value": 89, "ref": f"{POH79} 6-3; 5-7 Figure 13",
                               "note": "Flaps up, propeller windmilling, zero wind."},
        "rotate_mph": {"normal": "raise nose wheel between 60 and 65", "obstacle": "back pressure at 60, lift nose wheel at 65, climb 75",
                       "ref": f"{POH79} 2-4, 3-3"},
        "approach_mph": {"normal": "75 to 80 (normal 75)", "short_field_flaps_full": 72, "soft_field_flaps_full": 72,
                         "obstacle_clearance_landing": 72, "slips": "80 to 85", "ref": f"{POH79} 2-4, 2-5, 3-5, 3-6"},
        "airspeed_correction_mph": {"ias": [60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170],
                                    "cas": [61, 70, 80, 90, 99, 109, 118, 128, 138, 147, 157, 166],
                                    "conditions": "1560 lb, flaps up and flaps down", "ref": f"{POH79} 5-6 Figure 12"},
        "demonstrated_crosswind": {
            "value_mph": 18, "ref": f"{TCDS} p7 'Demonstrated Crosswind Velocity ... 18 mph (AA-1B)'",
            "status": "TCDS only; the POH is silent",
            "reason": "POH-1979 gives no demonstrated crosswind, in the limitations (4-1, 4-2) or anywhere "
                      "else. POH 3-6 says 'excessive touchdown speed is not required with direct crosswinds "
                      "up to 13 MPH. Use normal crab or wing-low side-slip landing approach techniques under "
                      "these conditions.' That is landing technique, not a demonstrated value, so it is not "
                      "used as one.",
        },
    },

    "engine": {
        "model": "Lycoming O-235-C2C", "rated": "108 hp at 2600 rpm", "max_rpm": 2600,
        "tacho_green_rpm": [2000, 2600], "oil_temp_red_line_F": 245, "oil_pressure_psi": {"min_idle": 25, "normal": [60, 90], "max": 100},
        "fuel_pressure_psi": [0.5, 8], "ref": [f"{POH79} inside front cover, 4-2", f"{TCDS} p4"],
        "propellers": {
            "Trainer_std_climb": "McCauley fixed pitch 71 in dia / 53 pitch",
            "TR2_std_cruise": "McCauley fixed pitch 71 in dia / 57 pitch",
            "ref": f"{POH79} inside front cover; TCDS p4 lists approved McCauley 1A105/1A106 models",
            "note": "Which performance tables apply depends on the propeller fitted (and wheel fairings) - see POH 5-1.",
        },
    },

    "fuel": {
        "grade": {"value": "80/87 minimum; 100/130 AVGAS permitted (2 cc TEL max)", "ref": [f"{POH79} 7-3, inside back cover", f"{TCDS} p4 (80/87 minimum)"],
                  "note": "POH 7-3 refers to the latest revision of Lycoming SI 1070 for approved grades. 100LL is not named in the POH or the TCDS; SI 1070 was not obtained."},
        "tanks": "Two integral tanks in the tubular main spar (one per wing), selector OFF-LEFT-RIGHT",
        "capacity_per_tank_usg": {"total": 12, "usable": 11, "ref": f"{POH79} 1-3, inside back cover"},
        "capacity_total_usg": {"total": 24, "usable": 22, "ref": [f"{POH79} 1-3, inside front cover", f"{TCDS} p5"]},
        "unusable_usg": {"value": 2, "per_tank": 1, "weight_lb": 12, "arm_in": 84.5,
                         "ref": [f"{TCDS} p6 Note 1 (2 gal, 12 lb, included in certificated empty weight)", f"{POH79} 4-2 ('0' on gauge = one gallon unusable remaining in the tank)"]},
        "fuel_weight_lb_per_usg": {"value": 6.0, "ref": f"{POH79} 4-4 loading graph label '6#/GALLON'; 4-5 sample 22 gal = 132 lb"},
        "arm_in": {"value": 84.5, "both_tanks": True, "ref": [f"{POH79} 4-5 sample column", f"{TCDS} p5"]},
        "operating_notes": ["Read fuel sight gauges in level, balanced flight only (POH 1-3, TCDS placard).",
                            "Change tanks about every 30 minutes in cruise; solo: keep left tank ~1/2 tank lower than right (POH 2-4, 3-4).",
                            "Auxiliary electric pump ON for take-off and landing (POH 2-4, 2-5)."],
    },

    "oil": {
        "capacity_usqt": {"value": 6, "ref": [f"{POH79} 7-3", f"{TCDS} p5"]},
        "minimum_safe_usqt": {"value": 2, "ref": f"{POH79} 7-3"},
        "minimum_for_operation_usqt": {"value": 4, "ref": f"{POH79} 2-2 preflight item 8 ('DO NOT OPERATE ENGINE WITH LESS THAN 4 QUARTS')"},
        "weight_lb": {"value": 11, "basis": "6 qt x 1.8 lb", "ref": f"{POH79} 4-5"},
        "arm_in": {"value": 39.0, "ref": [f"{POH79} 4-5", f"{TCDS} p5"]},
        "grades": {"above_60F": "SAE 50 mineral / SAE 40 or 50 ashless dispersant",
                   "30_to_90F": "SAE 40 / SAE 40", "0_to_70F": "SAE 30 / SAE 40 or 30",
                   "below_10F": "SAE 20 / SAE 30", "ref": f"{POH79} 7-3"},
    },

    "weight_and_balance": {
        "units": {"weight": "lb", "arm": "inches aft of datum", "moment": "lb.in (POH charts use lb.in/1000)"},
        "datum": {"value": "50.0 inches forward of front face of firewall", "ref": f"{TCDS} p6",
                  "note": "The POH does not define the datum. The TCDS gives it for the AA-1B as 50.0 in forward of the front face of the firewall."},
        "levelling": {"value": "Top of fuselage canopy slide rail", "ref": f"{TCDS} p6"},
        "stations": [
            {"item": "Pilot and passenger (both seats)", "arm_in": 92.5, "ref": [f"{POH79} 4-5", f"{TCDS} p5"]},
            {"item": "Baggage", "arm_in": 120.0, "max_lb": 100, "ref": [f"{POH79} 1-2, 4-5", f"{TCDS} p5"],
             "note": "Max 90 lb with the optional child's seat installed (POH 1-2). No baggage sub-areas defined. Sample-problem footnote: 100 lb allowed only if CG stays within the envelope."},
            {"item": "Fuel (both wing tanks)", "arm_in": 84.5, "max_usable_usg": 22, "ref": [f"{POH79} 4-5", f"{TCDS} p5"]},
            {"item": "Oil (6 qt = 11 lb)", "arm_in": 39.0, "ref": [f"{POH79} 4-5", f"{TCDS} p5"],
             "note": "POH sample adds oil as a separate line, i.e. the POH's 'licensed empty weight' excludes oil. Check what the aircraft's own schedule includes before adding it."},
            {"item": "Child's seat (optional)", "arm_in": None, "reason": "Arm not given; TCDS refers to the Equipment List."},
        ],
        "cg_envelope": {
            "category": "Utility (only category for AA-1B)",
            "source_definition": "(+78.25) to (+80.0) at 1560 lb; (+75.0) to (+80.0) at 1300 lb",
            "ref": [f"{TCDS} p4 (text and figure)", f"{POH79} 4-3 Figure 5 (moment/1000 vs weight chart, 1100-1560 lb)"],
            "vertices_weight_lb_arm_in": [[1100, 75.0], [1300, 75.0], [1560, 78.25], [1560, 80.0], [1100, 80.0]],
            "empty_weight_cg_range": "None (TCDS p4)",
            "poh_chart_corners_moment_per_1000": {"note": "Read graphically from POH 4-3 Figure 5; consistent with the TCDS arms.",
                                                  "1100_fwd": 82.5, "1100_aft": 88.0, "1560_fwd": 122.1, "1560_aft": 124.8},
            "notes": [
                "Forward limit 75.0 in at 1300 lb and below, then a straight line to 78.25 in at 1560 lb. Aft limit 80.0 in at all weights.",
                "No minimum weight is set. The envelope is closed at 1100 lb, the lowest weight on the POH chart.",
                "The POH gives the envelope only as a chart of moment against weight (4-3 Figure 5). These arms come from the TCDS and match the chart's corners.",
            ],
        },
        "sample_loading_problem": {
            "ref": f"{POH79} 4-5 Figure 7",
            "rows": [
                {"item": "Licensed empty weight", "weight_lb": 1041, "arm_in": 73.4, "moment_lbin_per_1000": 76.449},
                {"item": "Oil - 6 qts (1 qt = 1.8 lbs)", "weight_lb": 11, "arm_in": 39.0, "moment_lbin_per_1000": 0.429},
                {"item": "Fuel (in excess of unuseable)", "weight_lb": 132, "arm_in": 84.5, "moment_lbin_per_1000": 11.154},
                {"item": "Pilot and co-pilot", "weight_lb": 340, "arm_in": 92.5, "moment_lbin_per_1000": 31.450},
                {"item": "Baggage (max allowable 100 lbs)*", "weight_lb": 36, "arm_in": 120.0, "moment_lbin_per_1000": 4.320},
                {"item": "Total aircraft weight (loaded)", "weight_lb": 1560, "arm_in": 79.4, "moment_lbin_per_1000": 123.802},
            ],
            "footnote": "*Maximum allowable is 100 pounds if C.G. is within Center of Gravity Envelope.",
            "print_defect": "The blank 'Your Airplane' column prints the fuel arm as 54.5. The sample column (84.5), its moment (132 x 84.5 = 11,154) and the TCDS (+84.5) show 84.5 is correct; 54.5 is a misprint.",
        },
        "loading_graph": {"ref": f"{POH79} 4-4 Figure 6", "lines": ["Pilot & passenger", "Fuel (22 gal usable, 6 lb/gal)", "Baggage"],
                          "axes": "Load weight 0-480 lb vs moment/1000 0-38",
                          "note": "Graphical form of the arms above; not transcribed point by point."},
    },

    "takeoff": {
        "ref": f"{POH79} 5-2 Figure 8",
        "conditions": {"surface": "Hard surface runway", "flaps": "UP", "weight_lb": 1560, "ias_at_50ft_mph": 75,
                       "headwind_units": "knots", "temperatures": "standard for each altitude"},
        "altitude_columns": ALT_HDR,
        "rows": takeoff_rows,
        "notes_verbatim": [
            "1. Increase ground run 7% for each 20° F. above standard temperatures.",
            "2. The increase in total take-off distance varies from 8% at sea level to 14% at 6000 feet for each 20° F. above standard temperature.",
        ],
        "technique": {
            "normal": "Aux pump ON, full throttle, raise nose wheel between 60 and 65 MPH, climb 95 MPH (POH 2-4). Accelerate to 60 MPH before light back pressure; raising nose too early or too high increases ground distance (3-3).",
            "obstacle_short_field": "Aux pump ON, full throttle, elevator neutral, light back pressure at 60 MPH, lift nose wheel at 65 MPH, climb 75 MPH (POH 2-4, 3-3).",
            "soft_field": "Elevator full up, smooth power, ease forward to hold nose wheel just clear; after lift-off accelerate to 75 (Vx) or 89 (Vy) MPH (POH 3-3).",
            "speeds_note": "Speeds given are for gross weight, sea level conditions (POH 3-3).",
        },
        "not_in_source": {
            "weights_other_than_1560": "Not given",
            "tailwind": "Not given",
            "grass_or_soft_surface": "Not given",
            "slope": "Not given",
            "below_standard_temperature": "No credit given",
            "temp_correction_between_SL_and_6000ft_for_total_distance": "Only end points (8% at SL, 14% at 6000 ft) are stated",
            "flap_settings_other_than_up": "Not given",
            "altitudes_above_6000ft": "Not given",
        },
    },

    "landing": {
        "ref": f"{POH79} 5-6 Figure 12",
        "conditions": {"surface": "Hard surface runway", "wind": "zero", "flaps": "DOWN (full)", "weight_lb": 1560,
                       "ias_at_50ft_mph": 72},
        "rows": [
            {"pressure_altitude_ft": 0, "temp_F": 59, "ground_run_ft": 410, "total_distance_ft": 1100},
            {"pressure_altitude_ft": 2000, "temp_F": 52, "ground_run_ft": 430, "total_distance_ft": 1155},
            {"pressure_altitude_ft": 4000, "temp_F": 45, "ground_run_ft": 460, "total_distance_ft": 1210},
            {"pressure_altitude_ft": 6000, "temp_F": 37, "ground_run_ft": 490, "total_distance_ft": 1265},
        ],
        "notes_verbatim": ["NOTE: 1. Reduce total landing distance 10% for each 5 knots of head wind."],
        "technique": "Short field: 72 MPH, full flap, touch down on mains at slowest safe speed, wheel full back, firm braking without skidding (POH 3-6). Normal approach 75-80 MPH (3-5).",
        "not_in_source": {"temperature_correction": "Not given", "tailwind": "Not given", "grass": "Not given",
                          "headwind_effect_on_ground_run": "Note applies to total distance only", "slope": "Not given",
                          "weights_other_than_1560": "Not given"},
    },

    "rate_of_climb": {
        "ref": f"{POH79} 5-3 Figure 9",
        "conditions": "1560 lb, flaps retracted, full throttle",
        "columns": ["altitude_ft", "temp_F", "ias_mph", "roc_fpm", "fuel_used_from_SL_usg"],
        "Trainer_climb_prop_std": [[0, 59, 89, 705, 1.0], [2500, 50, 88, 585, 1.6], [4500, 43, 87, 485, 2.1],
                                   [6500, 36, 86, 390, 2.6], [8500, 28, 85, 290, 3.3], [10500, 21, 84, 190, 4.1]],
        "TR2_cruise_prop_std": [[0, 59, 89, 660, 1.0], [2500, 50, 88, 540, 1.6], [4500, 43, 87, 440, 2.1],
                                [6500, 36, 86, 345, 2.7], [8500, 28, 85, 245, 3.4], [10500, 21, 84, 145, 4.2]],
        "notes_verbatim": [
            "1. Full throttle climb, mixture leaned above 5,000 feet to smooth engine operation.",
            "2. Fuel used includes taxi and warm up allowance.",
            "3. Power loss attributable to the presence of humidity can be as high as 7%, this represents approximately 100 FPM loss in climb rate at sea level.",
        ],
        "service_ceiling_ft": {"Trainer": 12750, "TR2": 11550, "ref": f"{POH79} inside front cover"},
    },

    "cruise": {
        "ref": f"{POH79} 5-4 Figure 10 (TR-2) and 5-5 Figure 11 (Trainer)",
        "conditions": "Gross weight 1560 lb, standard conditions, zero wind, lean mixture. Altitudes in ft (presumably pressure altitude; table just says ALTITUDE). TAS in MPH, range in statute miles.",
        "fuel_basis": "22 USG usable, no reserve (inside front cover 'No Reserve'); range/endurance include allowance for take-off and climb (table note 1).",
        "reserve_assumption": "None. Tables run to dry tanks (usable fuel). App must apply its own reserve.",
        "Trainer_climb_prop_std": {"rows": cruise_trainer, "notes_verbatim": [
            "1. Range and endurance data include allowance for take-off and climb.",
            "2. Fuel consumption is for level flight with mixture leaned. See Section III for proper leaning technique. Continuous operations at powers above 75% should be with full rich mixture.",
            "3. Speed performance is without wheel fairings. Add 2 MPH for wheel fairings.",
            "4. For temperatures other than standard, add or subtract 1% power for each 10° F. below or above standard temperature respectively.",
            "5. Climb propeller is standard on Trainer. For Trainers equipped with optional cruise propeller use TR-2 data and subtract 2 MPH if not equipped with wheel fairings.",
        ]},
        "TR2_cruise_prop_std": {"rows": cruise_tr2, "notes_verbatim": [
            "1. Range and endurance data include allowance for take-off and climb.",
            "2. Fuel consumption is for level flight with mixture leaned. See Section III for proper leaning technique. Continuous operations at powers above 75% should be with full rich mixture.",
            "3. Speed performance is with wheel fairings. Subtract 2 MPH for speed performance without wheel fairings.",
            "4. For temperatures other than standard, add or subtract 1% power for each 10° F. below or above standard temperature respectively.",
            "5. Cruise propeller is standard on TR-2. For TR-2's equipped with optional climb propeller use Trainer data and add 2 MPH.",
        ]},
        "leaning": "Mixture full rich for take-off and climb below 5000 ft MSL (POH 3-4). Max recommended cruise power 75%. Lean at 75% or less: move mixture toward lean until roughness, then enrich slightly until smooth (3-4). Cruise power 2100-2600 RPM (2-4).",
        "performance_specifications_summary": {
            "ref": f"{POH79} inside front cover",
            "note": "Range/endurance here do NOT include take-off and climb allowance (note 1); all performance with wheel fairings (note 2).",
            "Trainer": {"top_speed_SL_mph": 138, "cruise_75pct_mph": "124 at 3000 ft", "cruise_65pct_8000ft_mph": 116,
                        "range_75pct": "435 mi / 3.52 hr at 3000 ft", "range_65pct_8000ft": "475 mi / 4.10 hr",
                        "optimum_range_10000ft": "490 mi / 4.50 hr", "roc_SL_fpm": 705, "service_ceiling_ft": 12750,
                        "takeoff_ground_roll_ft": 810, "takeoff_50ft_ft": 1550, "landing_ground_roll_ft": 410, "landing_50ft_ft": 1100,
                        "wing_loading": "15.5 lb/sq ft", "power_loading": "14.4 lb/hp"},
            "TR2": {"top_speed_SL_mph": 144, "cruise_75pct_mph": "133 at 8000 ft", "cruise_65pct_8000ft_mph": 120,
                    "range_75pct": "463 mi / 3.48 hr at 8000 ft", "range_65pct_8000ft": "489 mi / 4.07 hr",
                    "optimum_range_10000ft": "508 mi / 4.52 hr", "roc_SL_fpm": 660, "service_ceiling_ft": 11550,
                    "takeoff_ground_roll_ft": 890, "takeoff_50ft_ft": 1590, "landing_ground_roll_ft": 410, "landing_50ft_ft": 1100,
                    "wing_loading": "15.5 lb/sq ft", "power_loading": "14.4 lb/hp"},
        },
    },

    "glide": {
        "ref": f"{POH79} 5-7 Figure 13",
        "conditions": "89 MPH IAS, propeller windmilling, flaps up, zero wind",
        "chart": "Straight line, height above terrain 0-12,000 ft vs ground distance 0-20 statute miles",
        "glide_ratio": {"value": None, "status": "chart only",
                        "reason": "Only a graph; no number printed. The line appears to reach 12,000 ft at roughly 18 statute miles (about 8:1), but that is a visual chart read, not a printed value."},
    },

    "uk_caa_performance_factors": {
        "status_of_SSL7": "Safety Sense Leaflet 7 (Aeroplane Performance, last edition 7c) is no longer listed on the CAA Safety Sense page (checked 2026-11-26). Its content now sits in SS09 'Weight, Balance and Performance' (Aug 2024) and the factor table at the end of SS12 'Strip Flying' (May 2024).",
        "listing_url": "https://www.caa.co.uk/general-aviation/safety-topics/safety-sense-leaflets/",
        "SS12_table": {
            "ref": "CAA-SS12 p15 'Recommended performance factors for takeoff'",
            "columns": ["condition", "takeoff_factor (distance to 50 ft)", "landing_factor (distance from 50 ft)"],
            "rows": [
                ["10% increase in aeroplane weight", 1.20, 1.10],
                ["1,000 ft increase in aerodrome elevation", 1.10, 1.05],
                ["10 deg C increase in ambient temperature", 1.10, 1.05],
                ["Dry grass up to 20 cm (8 in) on firm soil", 1.20, 1.15],
                ["Wet grass up to 20 cm (8 in) on firm soil", 1.30, 1.35],
                ["Wet paved surface", None, 1.15],
                ["2% slope", "uphill 1.10", "downhill 1.10"],
                ["Tailwind component of 10% of lift-off speed", 1.20, 1.20],
                ["Soft ground or snow", "1.25+ (25% or more)", "1.25+ (25% or more)"],
                ["Additional safety factor (if data is unfactored)", 1.33, 1.43],
            ],
            "notes_verbatim": [
                "Factors must be multiplied, for example 1.20 x 1.35",
                "1 Effect on Ground Run/Roll will be greater. Short and wet grass can be very slippery and increase the landing roll by up to 60%.",
                "2 Do not attempt to use the factors to reduce the distances required in the case of downslope on takeoff or upslope on landing.",
                "For a few types of aeroplane (for example those without brakes) grass surfaces may decrease the landing roll. However, to be on the safe side, assume the INCREASE shown until you are thoroughly conversant with the aeroplane type.",
            ],
            "other_SS12_guidance": ["Grass height should be not more than 30% of the diameter of the aircraft's main wheels and ideally shorter (p5).",
                                    "A 10 kts tailwind can also add 20% to the landing distance required (p8)."],
        },
        "SS09_tables": {
            "ref": "CAA-SS09 p13 and p15",
            "performance_changes": [
                ["10% increase in weight", 1.2, 1.1],
                ["1,000 ft increase in elevation", 1.1, 1.05],
                ["10 deg C increase in temperature", 1.1, 1.05],
                ["Tailwind component 10% of lift-off speed", 1.2, 1.2],
                ["2% slope (uphill)", 1.1, None],
                ["2% slope (downhill)", None, 1.1],
            ],
            "safety_factors": [
                ["Dry grass (up to 20cm)", 1.2, 1.15],
                ["Wet grass (up to 20cm)", 1.3, 1.35],
                ["Wet paved surface", None, 1.15],
                ["Soft ground or snow", 1.25, 1.25],
                ["General safety factors", 1.33, 1.43],
            ],
            "notes_verbatim": ["Note: If calculating multiple factors, they should be multiplied together, for example 1.2 x 1.1.",
                               "Note: You should apply this [general safety factor] after the application of the other factors.",
                               "It is not recommended to operate if the factored distances required exceed those available."],
        },
        "not_in_CAA_tables": {
            "headwind": "No headwind credit factor in either leaflet. Headwind credit comes only from the POH (landing: -10% total distance per 5 kt; take-off: tabulated at 0/10/20 kt).",
            "long_grass_over_20cm": "No factor given; SS12 grass-height guidance only.",
            "short_grass": "No separate factor; note that short wet grass can increase landing roll by up to 60%.",
        },
    },
}


def check(d):
    """Arithmetic cross-checks of transcribed values. Prints problems, changes nothing."""
    problems = []
    s = d["weight_and_balance"]["sample_loading_problem"]["rows"]
    for r in s[:-1]:
        m = round(r["weight_lb"] * r["arm_in"] / 1000, 3)
        if abs(m - r["moment_lbin_per_1000"]) > 0.001:
            problems.append(f"sample moment {r['item']}: {m} vs {r['moment_lbin_per_1000']}")
    tw = sum(r["weight_lb"] for r in s[:-1]); tm = round(sum(r["moment_lbin_per_1000"] for r in s[:-1]), 3)
    if tw != s[-1]["weight_lb"] or abs(tm - s[-1]["moment_lbin_per_1000"]) > 0.001:
        problems.append(f"sample totals {tw} {tm}")
    if round(tm / tw * 1000, 1) != s[-1]["arm_in"]:
        problems.append(f"sample CG {tm / tw * 1000}")
    for name in ("Trainer_climb_prop_std", "TR2_cruise_prop_std"):
        for r in d["cruise"][name]["rows"]:
            est = r["tas_mph"] * r["endurance_hr"]
            if abs(est - r["range_statute_mi"]) / r["range_statute_mi"] > 0.03:
                problems.append(f"{name} {r['altitude_ft']}/{r['rpm']}: TAS*endurance {est:.0f} vs range {r['range_statute_mi']}")
    return problems


if __name__ == "__main__":
    probs = check(doc)
    doc["_about"]["arithmetic_crosschecks"] = {
        "flags": probs,
        "explanation": "Empty-weight flag: printed arm 73.4 is rounded (76,449/1041 = 73.44); the printed moment 76.449 is the one the totals use, and the totals and 79.4 CG reproduce exactly. Cruise flags: printed range is below TAS x endurance at high altitude on the TR-2 table, consistent with the stated take-off/climb allowance; values are kept exactly as printed and were re-read in POH-1979.",
    } if probs else "Sample loading moments/totals/CG reproduce exactly; cruise range = TAS x endurance within 3% for every row."
    with open(sys.argv[1], "w") as f:
        json.dump(doc, f, indent=2)
    print("problems:", probs)
