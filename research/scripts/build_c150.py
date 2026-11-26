"""Build research/c150-poh.json. Transcribed values live here as data.

Usage: python3 -I build_json.py <aa1b-poh.json> <sources_dir> <out.json>
The AA-1B file is read only to copy its (aircraft-independent) UK CAA factors block.
"""
import hashlib
import json
import os
import sys

aa1b_path, src_dir, out_path = sys.argv[1], sys.argv[2], sys.argv[3]


def sha(name):
    with open(os.path.join(src_dir, name), "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()


E, F, H = "150E", "150F", "150H"
ALL = [E, F, H]
ALT4 = [(0, 59), (2500, 50), (5000, 41), (7500, 32)]

# ---------------------------------------------------------------- performance data
# Figure 5-3, read from the page image in the NTSB ERA21LA271 docket (1968 150H accident).
TO_ROWS_IMG = {  # headwind_kt -> [(ground_run, total_50ft) per ALT4]
    0: [(735, 1385), (910, 1660), (1115, 1985), (1360, 2440)],
    10: [(500, 1035), (630, 1250), (780, 1510), (970, 1875)],
    20: [(305, 730), (395, 890), (505, 1090), (640, 1375)],
}
LDG_ROWS_IMG = [(445, 1075), (470, 1135), (495, 1195), (520, 1255)]
CLIMB_150H = [[0, 59, 73, 670, 0.6], [5000, 41, 69, 440, 1.6], [10000, 23, 65, 220, 3.0]]
CLIMB_150G_1967_REPRINT = [[0, 59, 72, 580, 0.6], [5000, 41, 69, 370, 1.8], [10000, 23, 66, 160, 3.5]]

# Cruise Figure 5-4. (alt, rpm, %bhp, tas, gph, end_std, end_lr, rng_std, rng_lr)
CRUISE_DCM6948 = [  # 1969 150J page image (OM-1969 p5-4); 1968 D518-13 OCR fragments consistent
    (2500, 2750, 92, 121, 7.0, 3.2, 5.0, 390, 605), (2500, 2700, 87, 119, 6.6, 3.4, 5.3, 410, 635),
    (2500, 2600, 77, 114, 5.8, 3.9, 6.1, 445, 690), (2500, 2500, 68, 108, 5.1, 4.4, 6.9, 475, 740),
    (2500, 2400, 60, 103, 4.6, 4.9, 7.7, 505, 790), (2500, 2300, 53, 96, 4.1, 5.5, 8.6, 535, 830),
    (2500, 2200, 46, 89, 3.6, 6.2, 9.7, 550, 860), (2500, 2100, 40, 79, 3.2, 7.0, 10.9, 555, 865),
    (5000, 2750, 85, 121, 6.4, 3.5, 5.5, 425, 660), (5000, 2700, 80, 118, 6.0, 3.8, 5.8, 445, 690),
    (5000, 2600, 71, 113, 5.3, 4.2, 6.6, 475, 740), (5000, 2500, 63, 107, 4.8, 4.7, 7.4, 505, 790),
    (5000, 2400, 56, 101, 4.3, 5.3, 8.2, 530, 830), (5000, 2300, 49, 93, 3.8, 5.9, 9.2, 550, 860),
    (5000, 2200, 43, 84, 3.4, 6.6, 10.3, 560, 870), (5000, 2100, 37, 71, 3.0, 7.5, 11.7, 540, 835),
    (7500, 2700, 74, 117, 5.5, 4.1, 6.3, 480, 745), (7500, 2600, 66, 111, 4.9, 4.6, 7.1, 505, 790),
    (7500, 2500, 58, 105, 4.4, 5.1, 7.9, 535, 830), (7500, 2400, 52, 98, 4.0, 5.7, 8.8, 555, 860),
    (7500, 2300, 45, 89, 3.6, 6.3, 9.8, 560, 875), (7500, 2200, 40, 77, 3.2, 7.1, 11.1, 550, 850),
    (10000, 2700, 68, 116, 5.1, 4.4, 6.8, 510, 790), (10000, 2600, 61, 109, 4.6, 4.9, 7.6, 535, 830),
    (10000, 2500, 54, 102, 4.1, 5.4, 8.5, 555, 865), (10000, 2400, 48, 93, 3.7, 6.1, 9.4, 565, 880),
    (10000, 2300, 42, 82, 3.3, 6.8, 10.6, 555, 860),
    (12500, 2650, 60, 110, 4.5, 5.0, 7.8, 550, 855), (12500, 2600, 56, 106, 4.3, 5.3, 8.2, 555, 865),
    (12500, 2500, 50, 97, 3.9, 5.8, 9.1, 565, 880), (12500, 2400, 44, 86, 3.5, 6.5, 10.1, 560, 870),
]
CRUISE_MCM6950_COMMUTER = [  # 1967 150G page image (D397-13, 9/77 reprint p5-4)
    (2500, 2750, 94, 126, 7.2, 3.1, 4.9, 395, 610), (2500, 2700, 89, 124, 6.8, 3.3, 5.2, 410, 640),
    (2500, 2600, 79, 119, 6.0, 3.8, 5.9, 450, 700), (2500, 2500, 71, 114, 5.3, 4.3, 6.6, 485, 755),
    (2500, 2400, 63, 108, 4.7, 4.8, 7.4, 515, 805), (2500, 2300, 56, 102, 4.2, 5.3, 8.3, 540, 845),
    (2500, 2200, 50, 95, 3.8, 5.9, 9.1, 555, 865), (2500, 2100, 45, 87, 3.5, 6.4, 10.0, 560, 870),
    (5000, 2750, 87, 126, 6.6, 3.4, 5.3, 430, 670), (5000, 2700, 82, 124, 6.2, 3.6, 5.6, 450, 700),
    (5000, 2600, 74, 119, 5.5, 4.1, 6.3, 485, 755), (5000, 2500, 66, 113, 4.9, 4.6, 7.1, 515, 800),
    (5000, 2400, 58, 107, 4.4, 5.1, 7.9, 545, 845), (5000, 2300, 53, 100, 4.0, 5.6, 8.7, 555, 865),
    (5000, 2200, 47, 92, 3.7, 6.1, 9.5, 560, 875), (5000, 2100, 44, 86, 3.4, 6.6, 10.2, 565, 875),
    (7500, 2700, 76, 123, 5.7, 3.9, 6.1, 485, 755), (7500, 2600, 68, 117, 5.1, 4.4, 6.8, 515, 805),
    (7500, 2500, 61, 111, 4.6, 4.9, 7.6, 540, 845), (7500, 2400, 55, 104, 4.2, 5.4, 8.3, 555, 865),
    (7500, 2300, 50, 97, 3.8, 5.9, 9.1, 565, 880), (7500, 2200, 46, 90, 3.6, 6.3, 9.7, 560, 875),
    (7500, 2100, 44, 85, 3.4, 6.6, 10.2, 560, 870),
    (10000, 2700, 71, 122, 5.3, 4.2, 6.6, 515, 805), (10000, 2600, 64, 116, 4.8, 4.7, 7.3, 540, 840),
    (10000, 2500, 58, 109, 4.4, 5.1, 8.0, 560, 870), (10000, 2400, 52, 101, 4.0, 5.6, 8.7, 565, 880),
    (10000, 2300, 48, 94, 3.7, 6.0, 9.4, 565, 885), (10000, 2200, 45, 89, 3.6, 6.3, 9.8, 562, 875),
    (12500, 2650, 63, 117, 4.7, 4.8, 7.4, 555, 860), (12500, 2600, 60, 113, 4.5, 5.0, 7.7, 560, 875),
    (12500, 2500, 55, 105, 4.2, 5.4, 8.4, 570, 885), (12500, 2400, 51, 99, 3.9, 5.8, 9.0, 570, 890),
    (12500, 2300, 48, 89, 3.7, 6.1, 9.5, 545, 845),
]

flags = []


def cruise_rows(data, tag):
    rows = []
    for a, r, p, t, g, es, el, rs, rl in data:
        rows.append({"altitude_ft": a, "rpm": r, "percent_bhp": p, "tas_mph": t, "fuel_flow_usgph": g,
                     "endurance_hr_std_22_5_usg": es, "endurance_hr_long_range_35_usg": el,
                     "range_statute_mi_std_22_5_usg": rs, "range_statute_mi_long_range_35_usg": rl})
        # arithmetic checks: fuel/gph vs endurance, tas*endurance vs range (tolerances for printed rounding)
        if abs(22.5 / g - es) > 0.15 or abs(35.0 / g - el) > 0.2:
            flags.append(f"{tag} {a}/{r}: 22.5/gph={22.5/g:.2f} vs {es}; 35/gph={35/g:.2f} vs {el}")
        if abs(t * es - rs) > max(15, 0.03 * rs) or abs(t * el - rl) > max(20, 0.03 * rl):
            flags.append(f"{tag} {a}/{r}: TAS*end {t*es:.0f}/{t*el:.0f} vs range {rs}/{rl}")
    return rows


def to_rows():
    rows = []
    for hw, cells in TO_ROWS_IMG.items():
        for (alt, tf), (gr, tot) in zip(ALT4, cells):
            rows.append({"headwind_kt": hw, "pressure_altitude_ft": alt, "temp_F": tf,
                         "ground_run_ft": gr, "total_to_clear_50ft_ft": tot})
    return rows


# sample loading (1969 page image) arithmetic
S69 = [("Licensed Empty Weight (Sample Airplane)", 1038, 34.1), ("Oil (6 qts. - Full oil may be assumed for all flights)", 11, -0.1),
       ("Fuel (Standard - 22.5 gal at 6 lbs./gallon)", 135, 5.7), ("Fuel (Long Range - 35 gal. at 6 lbs./gallon)", None, None),
       ("Pilot and Passenger", 340, 13.3), ("Baggage - Area 1 (or children on child's seat)", 76, 4.9),
       ("Baggage - Area 2", 0, 0.0), ("TOTAL WEIGHT AND MOMENT", 1600, 57.9)]
w_sum = sum(w for _, w, _ in S69[:-1] if w is not None)
m_sum = round(sum(m for _, _, m in S69[:-1] if m is not None), 1)
if w_sum != 1600 or abs(m_sum - 57.9) > 0.05:
    flags.append(f"1969 sample loading sums {w_sum} / {m_sum}")

aa1b = json.load(open(aa1b_path))

REF_3A19 = "TCDS-3A19-R50"
REF_A13EU = "TCDS-A13EU-R16"

doc = {
    "_about": {
        "aircraft": "Cessna 150E (G-ASZU, 1965, US-built), Reims F150F (G-ATRM, 1966), Reims F150H (G-AWUJ, 1968)",
        "purpose": "Data for a weight & balance and performance app. Every value transcribed from a source page; nothing interpolated. Items not found are null with a reason. status UNVERIFIED means the value was not read from a page image of the right model year's manual (or is otherwise doubtful) and must be checked against the aircraft's own flight manual before use.",
        "transcribed_utc": "2026-11-26",
        "units_note": "Speeds MPH (statute) CAS or IAS as marked; TCDS knots in brackets where given. Headwind in the take-off table and the landing note is KNOTS. Temperatures deg F. Distances ft. Weights lb. Arms inches aft of datum. Moments lb.in (manual charts use lb.in/1000). Fuel US gallons; oil US quarts.",
        "model_keys": {
            "150E": {"registration": "G-ASZU", "built_by": "Cessna, Wichita", "serial": "150-61152 (TCDS form 15061152, inside 150E range 15060773-15061532)", "tc": "FAA 3A19 section II", "engine_prop_on_G-INFO": "Continental O-200-A, McCauley 1A100/MCM6950"},
            "150F": {"registration": "G-ATRM", "built_by": "Reims Aviation, as F150F", "serial": "F150-0053 (G-INFO '0053'; inside F150F range F150-0001 to F150-0067)", "tc": "FAA A13EU section I (F150F)", "engine_prop_on_G-INFO": "Continental O-200-A, McCauley 1A101/DCM6948"},
            "150H": {"registration": "G-AWUJ", "built_by": "Reims Aviation, as F150H", "serial": "F150-0332 (G-INFO '0332'; inside F150H range F150-0220 to F150-0389)", "tc": "FAA A13EU section II (F150G-K)", "engine_prop_on_G-INFO": "Continental O-200-A, McCauley 1A101/DCM6948"},
            "note": "Keys name the Cessna model year whose owner's manual applies. The Reims aircraft are F150F/F150H; the Cessna 1967 and 1969 manuals state 'All 150 information in this manual pertains to the F150 as well'. Serial-to-model mapping is arithmetic on the G-INFO serials against the TCDS serial ranges."
        },
        "coverage_summary": {
            "150E": "No 1965 owner's manual (D251-13) was obtained. Limits, W&B arms, fuel and CG from the TCDS only. All performance tables are null.",
            "150F": "1966 owner's manual (D326-13) seen only as OCR text through manualslib, plus two page images (cover, check list 1-2/1-3) in an NTSB docket. Take-off table: OCR gives all 24 cells equal to the 150H table (UNVERIFIED). Climb partial, cruise partial, landing not found.",
            "150H": "1968 owner's manual (D518-13): page images of Figure 5-3 (take-off, climb, landing) and page 1-2 from an NTSB docket; other pages only as manualslib OCR, consistent with the 1969 150J manual whose page images were transcribed (UNVERIFIED for 1968)."
        },
        "arithmetic_crosschecks": {"flags": flags,
                                   "explanation": "Cruise: 22.5/gph and 35/gph against printed endurance, and TAS x endurance against printed range. Sample loading: sums of weights and moments against the printed total. Values are kept exactly as printed."}
    },
    "sources": {
        REF_3A19: {"title": "FAA Type Certificate Data Sheet 3A19, Revision 50, July 21, 2017 (Textron Aviation)",
                   "url": "https://dyzz9obi78pm5.cloudfront.net/app/image/id/615b69bfb50d81224e7b245f/n/3a19-rev-50.pdf",
                   "listed_on": "https://resources.univair.com/docs/tcds-for-cessna",
                   "local_file": "poh-sources/c150/TCDS_3A19_rev50_univair.pdf", "sha256": sha("TCDS_3A19_rev50_univair.pdf"),
                   "note": "Text PDF. Section II = 150D/150E/150F (p2-3); section III = 150G/H/J/K (p3-5); data pertinent to all models p12-15."},
        REF_A13EU: {"title": "FAA Type Certificate Data Sheet A13EU, Revision 16, April 1, 2019 (Reims-built F150/F152 family, now Textron Aviation)",
                    "url": "https://cessna150152club.org/wp-content/uploads/2023/01/Reims-150.pdf",
                    "local_file": "poh-sources/c150/TCDS_A13EU_rev16_c150152club.pdf", "sha256": sha("TCDS_A13EU_rev16_c150152club.pdf"),
                    "note": "Text PDF. Section I = F150F (p1-2); section II = F150G/H/J/K (p2-3); data pertinent to all models p11-13. TC transferred from Reims Aviation to Cessna 11 Dec 2006."},
        "NTSB-ERA21LA271": {"title": "NTSB docket ERA21LA271 (1968 Cessna 150H, Bentleyville PA, 28 Jun 2021), item 3 'Takeoff performance calculations'",
                            "url": "https://data.ntsb.gov/Docket/Document/docBLOB?ID=12549754&FileExtension=pdf&FileName=Take%20off%20calculation%20150H%20(002)-Rel.pdf",
                            "docket_page": "https://data.ntsb.gov/Docket?ProjectID=103365",
                            "local_file": "poh-sources/c150/NTSB_ERA21LA271_takeoff_calc_150H.pdf", "sha256": sha("NTSB_ERA21LA271_takeoff_calc_150H.pdf"),
                            "note": "p1 = NTSB investigator's calculation (text). p2 = owner's manual Figure 5-3 page image (take-off, climb, landing; page 5-3). p3 = owner's manual page 1-2 image. The docket labels it 150H; the pages carry no year or document number, so the edition is inferred from the docket. Every number on p2 also appears in the manualslib OCR of D518-13 (1968)."},
        "NTSB-40174778": {"title": "NTSB docket exhibit 'Excerpts Cessna 150 Owner's Manual': cover of the Cessna 1966 Model 150 Owner's Manual and pages 1-2/1-3",
                          "url": "https://data.ntsb.gov/Docket/Document/docBLOB?FileExtension=.PDF&FileName=Excerpts+Cessna+150+Owner%27s+Manual-Master.PDF&ID=40174778",
                          "local_file": "poh-sources/c150/NTSB_40174778_1966_C150_owners_manual_excerpt.pdf", "sha256": sha("NTSB_40174778_1966_C150_owners_manual_excerpt.pdf"),
                          "note": "Original 1966 printing (cover reads 'CESSNA 1966 MODEL 150 OWNER'S MANUAL'). Check list only; no performance pages."},
        "ML-D326-13": {"title": "Cessna 1966 Model 150 Owner's Manual D326-13 (reprint with Czech CAA acceptance stamp), manualslib manual 4074762, 32 pages",
                       "url": "https://www.manualslib.com/manual/4074762/Cessna-150.html",
                       "local_file": None,
                       "note": "Page images could not be downloaded (Cloudflare challenge; download behind captcha). Only the site's OCR text was read, through a fetch tool that summarises. Treat every value from it as UNVERIFIED. Pages used: 2 (specifications), 14 (limitations), 15 (sample loading), 20 (operational data intro: cruise based on McCauley 1A100/MCM6950), 21 (Figure: take-off, climb), 22 (cruise)."},
        "ML-D518-13": {"title": "Cessna 1968 Model 150 Owner's Manual D518-13 (reprint code D518-13-RGI-100-9/96), manualslib manual 1934621, 56 pages",
                       "url": "https://www.manualslib.com/manual/1934621/Cessna-150-1968.html",
                       "local_file": None,
                       "note": "Same limitation as ML-D326-13: OCR text only. Pages used: 2 (specifications), 29 (loading graph), 39 (operational data intro: cruise based on McCauley 1A101/DCM6948), 40 (airspeed correction, stall), 41 (Figure 5-3), 42 (cruise). The OCR scrambles table columns."},
        "OM-1967": {"title": "Cessna 1967 Model 150 Owner's Manual D397-13 (reprint D397-13-RAND-1000-9/77), 150G",
                    "url": "https://cdn.sprinkle.com/library/pdfs/e12e957e-3ab0-4f6e-8267-159172ebb049.pdf",
                    "listed_on": "https://sprinkle.com/aircraft/manuals/cessna-1/cessna-150-9",
                    "local_file": "poh-sources/c150/OM_1967_150G_D397-13_reprint-9-77.pdf", "sha256": sha("OM_1967_150G_D397-13_reprint-9-77.pdf"),
                    "note": "NOT one of the three target years. Used only as a reference and for comparison. Scan with OCR text layer (originally a manualslib download). Refs use PDF page numbers (pdf pNN) because the reprint's printed page numbers are inconsistent."},
        "OM-1969": {"title": "Cessna 1969 Model 150 Owner's Manual (150J), cover/inside page 'COPYRIGHT 1987' reprint, doc no. read as D624-13 (text layer '0624-13')",
                    "url": "https://befa.org/wp-content/uploads/2024/05/Cessna-150-1969-POH.pdf",
                    "local_file": "poh-sources/c150/OM_1969_150J_befa.pdf", "sha256": sha("OM_1969_150J_befa.pdf"),
                    "note": "NOT one of the three target years. Its Figures 5-1 to 5-4 and section III were transcribed from page images because the 1968 D518-13 OCR matches them wherever legible; those values are marked UNVERIFIED for the 150H."}
    },
}

V_IMG_H = "page image (NTSB-ERA21LA271 p2) + every value also present in ML-D518-13 p41 OCR"

doc["limitations"] = {
    "category": {"value": "Utility", "covers_models": ALL, "ref": [f"{REF_3A19} p2-3 (150E)", f"{REF_A13EU} p1-3 (F150F, F150H)"],
                 "note": "G-INFO lists all three as 'CS-23B : Utility Category Aeroplane'."},
    "max_weight_lb": {"value": 1600, "covers_models": ALL, "ref": [f"{REF_3A19} p3", f"{REF_A13EU} p2, p3"],
                      "note": "G-INFO 726 kg = 1600.6 lb is the same limit expressed in kg. No separate ramp, take-off or landing weight."},
    "max_ramp_weight_lb": {"value": None, "reason": "Not specified; single maximum weight 1600 lb."},
    "max_landing_weight_lb": {"value": None, "reason": "Not specified; single maximum weight 1600 lb."},
    "load_factors": {"flaps_up": "+4.4 / -1.76", "flaps_down": "+3.5", "covers_models": ALL,
                     "ref": [f"{REF_3A19} p14 NOTE 2(3) placard (150D-150K)", f"{REF_A13EU} p12 NOTE 2(2) placard (F150G-F150K)", "OM-1967 pdf p25", "OM-1969 3-1"],
                     "note": "A13EU NOTE 2 lists no placard text for the F150F; the 3A19 placard for the 150F (same airframe) carries these factors."},
    "approved_manoeuvres": {"chandelles_mph": 109, "lazy_eights_mph": 109, "steep_turns_mph": 109, "spins": "Use slow deceleration",
                            "stalls_except_whip": "Use slow deceleration", "intentional_spins_with_flaps": "Prohibited",
                            "spin_recovery": "opposite rudder - forward elevator", "covers_models": ALL,
                            "ref": [f"{REF_3A19} p14 NOTE 2(3)", f"{REF_A13EU} p12 NOTE 2(2)"],
                            "note": "Placard entry speeds are mph with (95 knots). FAA AD 2009-10-09 R2 (seen only as a manualslib index line for another 150 manual) concerns spins; check the aircraft's AD status. UNVERIFIED for these airframes."},
    "flight_in_known_icing": {"value": None, "reason": "Not stated in the TCDS sections or manuals seen for these years."},
    "operations": {"value": "Day and night VFR with standard equipment; IFR with optional equipment", "ref": "OM-1967 pdf p25; OM-1969 3-1",
                   "status": "UNVERIFIED", "reason": "Read only in the 1967 and 1969 manuals."},
}

doc["airspeeds"] = {
    "_units": "MPH CAS unless stated. TCDS knot equivalents in 'kt'.",
    "Vne_mph_cas": {"value": 162, "kt": 141, "covers_models": ALL, "ref": [f"{REF_3A19} p3", f"{REF_A13EU} p2, p3"]},
    "Vno_mph_cas": {"value": 120, "kt": 104, "covers_models": ALL, "ref": [f"{REF_3A19} p3", f"{REF_A13EU} p2, p3"]},
    "Va_mph_cas": {"value": 109, "kt": 95, "covers_models": ALL, "ref": [f"{REF_3A19} p3", f"{REF_A13EU} p2, p3"]},
    "Vfe_mph_cas": {"value": 100, "kt": 87, "covers_models": ALL, "ref": [f"{REF_3A19} p3", f"{REF_A13EU} p2, p3"]},
    "arcs_mph_cas": {"white": [49, 100], "green": [56, 120], "yellow": [120, 162], "red_line": 162,
                     "verified_for": {"150F": "ML-D326-13 p14 OCR (UNVERIFIED)", "150H": "not seen for 1968; same values in OM-1967 pdf p26 and OM-1969 3-2 text", "150E": "not seen"},
                     "status": "UNVERIFIED", "reason": "No page image of these markings for any target year. Arc ends agree with TCDS Vfe/Vno/Vne."},
    "stall_speeds_mph_cas": {
        "conditions": "Power off, gross weight 1600 lb",
        "bank_angles_deg": [0, 20, 40, 60],
        "flaps_up": [55, 57, 63, 78], "flaps_20": [49, 51, 56, 70], "flaps_40": [48, 49, 54, 67],
        "ref": "OM-1969 5-2 Figure 5-2 (page image)",
        "covers_models": [H], "status": "UNVERIFIED",
        "reason": "Transcribed from the 1969 page image. ML-D518-13 p40 OCR (1968) contains the same set of numbers but its columns are scrambled. 150F (1966): no stall table found in the D326-13 OCR. 150E: no manual.",
        "comparison": "OM-1967 pdf p40 Figure 5-2 text layer reads flaps 20 / 20 deg bank as 57; the 1969 image reads 51. Not used."},
    "airspeed_correction_mph": {
        "flaps_up": {"ias": [40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140], "cas": [51, 57, 65, 73, 82, 91, 100, 109, 118, 127, 136]},
        "flaps_down": {"ias": [40, 50, 60, 70, 80, 90, 100], "cas": [49, 55, 63, 72, 81, 89, 98]},
        "ref": "OM-1969 5-2 Figure 5-1 (page image); identical in OM-1967 pdf p40 text",
        "covers_models": [H], "status": "UNVERIFIED",
        "reason": "1968 D518-13 p40 OCR has the same numbers, scrambled. 150F: not found. 150E: no manual."},
    "demonstrated_crosswind": {"value_mph": None, "value_kt": None, "status": "UNVERIFIED",
                               "reason": "Neither TCDS (3A19, A13EU) nor the 1966, 1967 or 1969 manuals give a demonstrated crosswind velocity. The manuals only advise minimum flap for strong crosswinds. Check the aircraft's UK flight manual or supplement."},
    "check_list_speeds_mph": {
        "150F": {"normal_takeoff": "lift nose wheel at 50; climb 72 until all obstacles are cleared",
                 "max_performance_takeoff": "flaps up, brakes hold, full throttle, release, elevator slightly tail low, climb 52 (with obstacles ahead)",
                 "normal_climb": "75 to 80", "max_performance_climb": 72,
                 "before_landing": "65 to 75 flaps up; 60 to 70 flaps extended; flaps as desired below 100",
                 "ref": "NTSB-40174778 pages 1-2, 1-3 (1966 page images)"},
        "150H": {"normal_takeoff": "lift nose wheel at 50; climb 73 until all obstacles are cleared",
                 "max_performance_takeoff": "flaps up, brakes hold, full throttle, release, elevator slightly tail low, climb 57 (with obstacles ahead)",
                 "normal_climb": "75 to 80",
                 "ref": "NTSB-ERA21LA271 p3 (page 1-2 image; edition inferred from docket)",
                 "not_seen_for_1968": "Page 1-3 (max performance climb, landing speeds). The 1969 manual gives max performance climb 73, before landing 65-75 / 60-70 flaps extended, short-field approach 58 with 40 deg flap, and max performance take-off climb 64 (not 57). Not copied to the 150H."},
        "150E": {"value": None, "reason": "No 1965 manual."}},
    "vy_mph_ias": {"150H": {"by_altitude": [[0, 73], [5000, 69], [10000, 65]], "ref": "NTSB-ERA21LA271 p2 climb table IAS column"},
                   "150F": {"by_altitude": [[0, 72], [5000, 69], [10000, 66]], "status": "UNVERIFIED", "ref": "ML-D326-13 p21 OCR tokens 72, 69, 66"},
                   "150E": None},
    "best_glide_mph_ias": {"value": 65, "ref": "OM-1969 5-5 Figure 5-5; OM-1967 pdf p43 Figure 5-5", "covers_models": [],
                           "status": "UNVERIFIED", "reason": "Seen only in the 1967 and 1969 manuals (flaps up, propeller windmilling, zero wind). The 1968 manual has a Maximum Glide figure (D518-13 p43) that was not readable."},
}

doc["engine"] = {
    "model": "Continental O-200-A (Reims: O-200-A built under licence by Rolls-Royce, Crewe)", "rated": "100 hp at 2750 rpm", "max_rpm": 2750,
    "covers_models": ALL, "ref": [f"{REF_3A19} p2", f"{REF_A13EU} p1, p2"],
    "tacho_green_rpm": {"sea_level": [2000, 2550], "5000_ft": [2000, 2650], "10000_ft": [2000, 2750], "red_line": 2750,
                        "status": "UNVERIFIED", "ref": "ML-D326-13 p14 OCR; OM-1967 pdf p27; OM-1969 3-3"},
    "oil_temp_red_line_F": {"value": 225, "status": "UNVERIFIED", "ref": "OM-1967 pdf p27; OM-1969 3-3 (the 1966 OCR has '2250F' unclear)"},
    "oil_pressure_psi": {"min_idle": 10, "normal": [30, 60], "max": 100, "status": "UNVERIFIED", "ref": "ML-D326-13 p14 OCR; OM-1967 pdf p27; OM-1969 3-3"},
    "propellers": {
        "approved_150E": {"options": ["Sensenich 69CK (static 2320-2470)", "McCauley 1A100/MCM (static 2375-2475)", "McCauley 1A101/DCM (static 2500-2600)"], "ref": f"{REF_3A19} p2-3"},
        "approved_F150F": {"options": ["Sensenich 69CK (static 2320-2470)", "McCauley 1A101/MCM (static 2375-2475)", "McCauley 1A101/DCM (static 2500-2600)"], "ref": f"{REF_A13EU} p1-2"},
        "approved_F150H": {"options": ["McCauley 1A100/MCM (static 2375-2475)", "McCauley 1A101/DCM (static 2500-2600)"], "ref": f"{REF_A13EU} p2"},
        "fitted_per_G-INFO": {"G-ASZU": "1A100/MCM6950", "G-ATRM": "1A101/DCM6948", "G-AWUJ": "1A101/DCM6948"},
        "cruise_table_basis": {"1966 (D326-13)": "1A100/MCM6950 (ML-D326-13 p20 OCR)", "1967 (D397-13 reprint)": "1A100/MCM6950 (OM-1967 pdf p39 text)",
                               "1968 (D518-13)": "1A101/DCM6948 (ML-D518-13 p39 OCR)", "1969": "1A101/DCM6948 (OM-1969 5-1 text)"},
        "note": "Cruise tables depend on the propeller. G-ATRM is a 1966 airframe fitted with the 1A101/DCM6948, which is the basis of the 1968-69 tables, not of its own year's table. Which table its flight manual carries must be checked."}
}

doc["fuel"] = {
    "grade": {"value": "80/87 minimum grade aviation gasoline", "covers_models": ALL, "ref": [f"{REF_3A19} p2", f"{REF_A13EU} p1, p2"],
              "note": "100LL approval is not stated in either TCDS; check the engine maker's current guidance. UNVERIFIED."},
    "tanks": "Two wing tanks, gravity feed through a shutoff valve (OM-1969 2-1).",
    "standard": {"total_usg": 26, "usable_usg": 22.5, "unusable_usg": 3.5, "per_tank_total_usg": 13, "per_tank_unusable_usg": 1.75,
                 "covers_models": ALL, "ref": [f"{REF_3A19} p3", f"{REF_A13EU} p2, p3", "OM-1969 2-1 Figure 2-2 (unusable 3.5)", "OM-1969 3-3 (1.75 each tank)"],
                 "note": "Totals and usable from the TCDS for all three. The 3.5 / 1.75 unusable split is printed in the 1967 and 1969 manuals and read in the 1966 OCR; 26 - 22.5 = 3.5 agrees."},
    "long_range_optional": {"total_usg": 38, "usable_usg": 35.0, "unusable_usg": 3.0, "per_tank_total_usg": 19, "per_tank_usable_usg": 17.5, "per_tank_unusable_usg": 1.5,
                            "covers_models": [F, H], "status": "UNVERIFIED",
                            "ref": ["OM-1969 2-1 Figure 2-2, 6-1", "ML-D326-13 p2 OCR (38 gal)", "ML-D518-13 p2 OCR (38 gal, 35.0 usable)"],
                            "reason": "Not in either TCDS section for these models. 150E: unknown. Applies only if the aircraft has long-range wings; check its equipment list."},
    "fuel_weight_lb_per_usg": {"value": 6.0, "ref": "OM-1969 3-5 sample loading '22.5 gal at 6 lbs./gallon'; loading graph '@ 6#/GAL.'"},
    "arm_in": {"value": 42.0, "covers_models": ALL, "ref": [f"{REF_3A19} p3, p4", f"{REF_A13EU} p2, p3"]},
    "unusable_in_empty_weight": {"weight_lb": 21, "arm_in": 40.0, "ref": [f"{REF_3A19} p13 NOTE 1 (S/N 15059019 through 15077005: covers 150E 15061152)", f"{REF_A13EU} p11 NOTE 1 (F150G thru F150M)"],
                                 "covers_models": [E, H], "note": "A13EU NOTE 1 does not name the F150F. Assumed the same for G-ATRM only if its weight schedule says so: UNVERIFIED."},
}

doc["oil"] = {
    "capacity_usqt": {"value": 6, "covers_models": ALL, "ref": [f"{REF_3A19} p3", f"{REF_A13EU} p2, p3"], "note": "One more quart when an optional oil filter element is changed (OM-1967 pdf p36 servicing; OM-1969 4-7 (pdf p38))."},
    "unusable_usqt": {"value": 2, "ref": [f"{REF_3A19} p3", f"{REF_A13EU} p2, p3"]},
    "minimum_for_flight_usqt": {"value": 4, "ref": "OM-1967 pdf p36 servicing, OM-1969 4-7 (pdf p38) 'Do not operate on less than 4 quarts'", "status": "UNVERIFIED", "reason": "Not seen in a target-year manual."},
    "weight_lb": {"value": 11, "ref": "OM-1969 3-5 sample loading (6 qts, 11 lb)"},
    "arm_in": {"value": -13.5, "covers_models": ALL, "ref": [f"{REF_3A19} p3", f"{REF_A13EU} p2, p3"]},
    "in_empty_weight": "No. TCDS NOTE 1 for these serials: undrainable oil (0) lb at -13.5 in the certificated empty weight, so the sample loading adds full oil (11 lb, moment -0.1/1000). Check each aircraft's weight schedule before adding oil.",
    "grades": {"value": "SAE 40 above 40 F; SAE 10W30 or SAE 20 below 40 F; detergent or dispersant oil to Continental MHS-24 (1967) / MHS-24A (1969)", "status": "UNVERIFIED", "ref": "OM-1967 pdf p36 servicing, OM-1969 4-7 (pdf p38)"},
}

doc["weight_and_balance"] = {
    "units": {"weight": "lb", "arm": "inches aft of datum", "moment": "lb.in (manual charts use lb.in/1000)"},
    "datum": {"value": "Front face of firewall (fuselage station 0.0)", "covers_models": ALL, "ref": [f"{REF_3A19} p12", f"{REF_A13EU} p11"],
              "note": "Oil (-13.5) and the propeller (-32) are forward of the datum, so their arms are negative."},
    "levelling": {"value": "Top of tailcone", "ref": [f"{REF_3A19} p3, p4", f"{REF_A13EU} p2 ('Top of tailcone'), p3 ('Top surface at tailcone')"]},
    "stations": [
        {"item": "Pilot and passenger", "arm_in": 39.0, "covers_models": ALL, "ref": [f"{REF_3A19} p3, p4", f"{REF_A13EU} p2, p3"]},
        {"item": "Fuel (both wing tanks)", "arm_in": 42.0, "max_usable_usg": 22.5, "max_usable_usg_long_range": 35.0, "covers_models": ALL,
         "ref": [f"{REF_3A19} p3", f"{REF_A13EU} p2, p3"], "note": "Long-range figure UNVERIFIED (manuals only) and 150F/150H only."},
        {"item": "Oil (6 qt = 11 lb)", "arm_in": -13.5, "covers_models": ALL, "ref": [f"{REF_3A19} p3", f"{REF_A13EU} p2, p3"]},
        {"item": "Baggage (150E: one area)", "arm_in": 65.0, "max_lb": 120, "covers_models": [E], "ref": f"{REF_3A19} p3 'Maximum Baggage 120 lb. at (+65) (150D, 150E)'"},
        {"item": "Baggage area 1 (or children on child's seat)", "arm_in": None, "max_lb": 120, "covers_models": [F, H],
         "ref": ["OM-1969 3-5 (page image)", "ML-D326-13 p15 OCR (120 / 40 / 120)", f"{REF_3A19} p3 '120 lb. - Reference weight and balance data (150F)'"],
         "status": "UNVERIFIED",
         "reason": "No arm is printed in either TCDS or the manuals; they give only the loading graph. The 1969 sample (76 lb, moment 4.9/1000) implies about 64 in, and the 1967 sample (69 lb, 4.4) about 64 in; that is arithmetic on rounded moments, not a published arm. Use the arm on the aircraft's own weight schedule."},
        {"item": "Baggage area 2", "arm_in": None, "max_lb": 40, "covers_models": [F, H], "ref": "OM-1969 3-5 (page image); ML-D326-13 p15 OCR",
         "status": "UNVERIFIED", "reason": "No arm printed in any source seen. Area 1 + area 2 together max 120 lb."},
        {"item": "Child's optional jump seat", "arm_in": None, "reason": "TCDS: 'refer to Equipment List'. Manuals put a child on the child's seat in baggage area 1."},
    ],
    "baggage_combined_max_lb": {"value": 120, "covers_models": [F, H], "note": "Areas 1 + 2 = 120 lb (OM-1969 3-5 image; 1966 OCR agrees). 150E: single area 120 lb (TCDS)."},
    "cg_envelope": {
        "category": "Utility (only category for these models)",
        "source_definition": "(+32.9) to (+37.5) at 1600 lb; (+31.5) to (+37.5) at 1280 lb or less; straight line variation between points given",
        "covers_models": ALL,
        "ref": [f"{REF_3A19} p3 (150D/E/F) and p4 (150G/H landplane)", f"{REF_A13EU} p2 (F150F) and p3 (F150G-K)"],
        "vertices_weight_lb_arm_in": [[1100, 31.5], [1280, 31.5], [1600, 32.9], [1600, 37.5], [1100, 37.5]],
        "vertices_weight_lb_moment_per_1000": [[1100, 34.65], [1280, 40.32], [1600, 52.64], [1600, 60.0], [1100, 41.25]],
        "notes": [
            "Arms are the TCDS limits. The moment/1000 vertices are arithmetic (weight x arm / 1000), not chart readings.",
            "Lower closure at 1100 lb: the TCDS sets no minimum weight. 1100 lb is the lowest weight on the 1969 manual's Center of Gravity Moment Envelope (OM-1969 3-7, page image), whose lines run from about 34.6 and 41.2 at 1100 lb to about 52.6 and 60.0 at 1600 lb, agreeing with the arithmetic. The 1966 and 1968 envelope charts were not seen.",
            "Empty weight CG range: none (TCDS).",
            "Seaplane envelope (150G/H on floats) not included."]
    },
    "sample_loading_problem": {
        "150H": {"ref": "OM-1969 3-5 (page image)", "status": "UNVERIFIED",
                 "reason": "From the 1969 manual. ML-D518-13 p29 OCR (1968) is too garbled to confirm the numbers.",
                 "rows": [{"item": n, "weight_lb": w, "moment_lbin_per_1000": m} for n, w, m in S69],
                 "footnote": "8. Locate this point (1600 at 57.9) on the center of gravity moment envelope, and since this point falls within the envelope, the loading is acceptable."},
        "150F": {"status": "UNVERIFIED", "ref": "ML-D326-13 p15 OCR",
                 "ocr_values": {"licensed_empty_weight": [1038, "34.2 (OCR)"], "oil": [11, "unclear"], "pilot_and_passenger": [340, "unclear"],
                                "fuel_std": [135, 5.7], "baggage_area_1": [76, 4.9], "baggage_area_2": [0, 0.0], "total": [1600, "58.0 (OCR)"]},
                 "reason": "OCR only; moments do not reconcile. Not usable as a worked example."},
        "150E": None,
        "comparison_1967": {"ref": "OM-1967 pdf p29 text", "rows": [["Licensed Empty Weight", 1045, 34.6], ["Oil - 6 Qts.", 11, -0.1], ["Pilot & Passenger", 340, 13.3], ["Fuel - Std. Tanks (22.5 Gal at 6#/Gal)", 135, 5.7], ["Baggage-Area 1", 69, 4.4], ["Baggage-Area 2", 0, 0.0], ["Total", 1600, 57.9]]}
    },
    "loading_graph": {"ref": "OM-1969 3-6; OM-1967 pdf p28", "lines": ["Pilot and passenger", "Fuel (standard tanks) 22.5 gal max @ 6#/gal", "Fuel (long range tanks) 35 gal max @ 6#/gal", "Baggage in area 1 (or passenger on child's seat) 120# max", "Baggage in area 2 40# max"],
                      "axes": "Load weight 0-400 lb vs moment/1000 0-15", "note": "Graphical form of the arms; not transcribed point by point."},
    "empty_weight_note": "No airframe empty weights are in this file. The app must use each aircraft's own weight schedule. TCDS NOTE 1: certificated empty weight includes 21 lb unusable fuel at +40 and (0) lb undrainable oil.",
}

doc["takeoff"] = {
    "ref": "Owner's manual Figure 5-3 (page 5-3) 'TAKE-OFF DISTANCE'",
    "conditions": {"surface": "Hard surface runway", "flaps": "Retracted", "weight_lb": 1600, "ias_at_50ft_mph": 64,
                   "headwind_units": "knots", "temperatures": "standard for each altitude"},
    "altitude_columns": [{"pressure_altitude_ft": a, "temp_F": t} for a, t in ALT4],
    "tables": [{
        "id": "to_fig5-3", "covers_models": [H, F],
        "verification": {"150H": V_IMG_H,
                         "150F": "UNVERIFIED: ML-D326-13 p21 OCR contains all 24 cell values, each equal to this table, and note 1 as printed here; columns assigned by OCR order"},
        "rows": to_rows(),
        "notes_verbatim": ["1. Increase the distances 10% for each 35°F. increase in temperature above standard for the particular altitude.",
                           "2. For operation on a dry, grass runway, increase distances (both \"ground run\" and \"total to clear 50 ft. obstacle\") by 7% of the \"total to clear 50 ft. obstacle\" figure."]
    }],
    "150E": {"value": None, "status": "UNVERIFIED", "reason": "No 1965 manual obtained. Do not substitute the 150F/H table without checking the 150E manual."},
    "comparison": "The 1967 (D397-13 reprint) and 1969 manuals print the same take-off table (page images).",
    "not_in_source": {"weights_other_than_1600": "Not given", "tailwind": "Not given", "wet_grass_or_soft": "Not given (dry grass only)", "slope": "Not given",
                      "below_standard_temperature": "No credit given", "flaps_other_than_retracted": "Not given", "altitudes_above_7500ft": "Not given"},
}

doc["landing"] = {
    "ref": "Owner's manual Figure 5-3 (page 5-3) 'LANDING DISTANCE'",
    "conditions": {"surface": "Hard surface runway", "wind": "zero", "flaps": "Lowered to 40 deg", "power": "off", "weight_lb": 1600, "approach_ias_mph": 58},
    "tables": [{
        "id": "ldg_fig5-3", "covers_models": [H],
        "verification": {"150H": V_IMG_H},
        "rows": [{"pressure_altitude_ft": a, "temp_F": t, "ground_roll_ft": g, "total_to_clear_50ft_ft": tot} for (a, t), (g, tot) in zip(ALT4, LDG_ROWS_IMG)],
        "notes_verbatim": ["1. Decrease the distances shown by 10% for each 4 knots of headwind.",
                           "2. Increase the distance by 10% for each 60°F. temperature increase above standard.",
                           "3. For operation on a dry, grassy runway, increase distances (both \"ground roll\" and \"total to clear 50 ft. obstacle\") by 20% of the \"total to clear 50 ft. obstacle\" figure."]
    }],
    "150F": {"value": None, "status": "UNVERIFIED", "reason": "No landing table found in the D326-13 OCR. Its specification page (OCR) gives SL landing roll 445 ft, total over 50 ft 1075 ft, which match the first row above. The 1967 and 1969 manuals print the same landing table."},
    "150E": {"value": None, "status": "UNVERIFIED", "reason": "No 1965 manual."},
    "not_in_source": {"tailwind": "Not given", "wet_grass": "Not given", "slope": "Not given", "weights_other_than_1600": "Not given", "below_standard_temperature": "No credit given"},
}

doc["rate_of_climb"] = {
    "ref": "Owner's manual Figure 5-3 'MAXIMUM RATE-OF-CLIMB DATA'",
    "conditions": "1600 lb, flaps retracted, full throttle",
    "columns": ["altitude_ft", "temp_F", "ias_mph", "roc_fpm", "fuel_used_from_SL_usg"],
    "150H": {"rows": CLIMB_150H, "verification": V_IMG_H},
    "150F": {"rows": [[0, 59, 72, 670, None], [5000, 41, 69, 440, 1.6], [10000, 23, 66, 220, None]], "status": "UNVERIFIED",
             "reason": "ML-D326-13 p21 OCR tokens in order: 72, 670, 69, 440, 1.6, 66, 220. No 0.6 or 3.0 appears, so the SL and 10,000 ft fuel cells are null. IAS (72/69/66) differ from the 1968 table (73/69/65)."},
    "150E": None,
    "notes_verbatim": ["1. Flaps retracted, full throttle, mixture leaned to smooth operation above 5000 ft.",
                       "2. Fuel used includes warm-up and take-off allowances.",
                       "3. For hot weather, decrease rate of climb 15 ft./min. for each 10°F above standard day temperature for particular altitude."],
    "comparison_1967_reprint": {"rows": CLIMB_150G_1967_REPRINT, "ref": "OM-1967 pdf p41 (page image)",
                                "note": "The 9/77 reprint of the 1967 manual prints lower climb rates (580/370/160 fpm) although its own specification page says 670 fpm at SL. Reprints may carry revised data, so an aircraft's own manual governs."},
    "service_ceiling_ft": {"value": 12650, "covers_models": [], "status": "UNVERIFIED", "ref": "ML-D326-13 p2 OCR; ML-D518-13 p2 OCR; OM-1967 pdf p3 and OM-1969 inside cover specification pages"},
}

doc["cruise"] = {
    "ref": "Owner's manual Figure 5-4 'CRUISE PERFORMANCE WITH LEAN MIXTURE'",
    "conditions": "1600 lb gross, standard atmosphere, zero wind, mixture leaned to maximum RPM; 22.5 and 35.0 usable gallons (section V intro).",
    "fuel_basis": "Endurance and range use 22.5 (standard) or 35 (long-range) USG with no allowance for take-off or reserve (table note 2).",
    "reserve_assumption": "None. Tables run to dry tanks (usable fuel). App must apply its own reserve and climb allowance.",
    "tables": [
        {"id": "cruise_1A101-DCM6948", "propeller_basis": "McCauley 1A101/DCM6948", "covers_models": [H], "candidate_for": ["150F (G-ATRM has this propeller)"],
         "ref": "OM-1969 5-4 Figure 5-4 (page image); propeller basis OM-1969 5-1 and ML-D518-13 p39 OCR",
         "status": "UNVERIFIED",
         "reason": "Transcribed from the 1969 page image. ML-D518-13 p42 OCR (1968) reproduces the same %BHP, TAS, gph and range values wherever legible (rows scrambled). Not read from a 1968 page image.",
         "rows": cruise_rows(CRUISE_DCM6948, "1A101-DCM6948"),
         "notes_verbatim": ["1. Maximum cruise is normally limited to 75% power.",
                            "2. In the above calculations of endurance in hours and range in miles, no allowances were made for take-off or reserve."]},
        {"id": "cruise_1A100-MCM6950_commuter", "propeller_basis": "McCauley 1A100/MCM6950", "covers_models": [], "candidate_for": ["150F (1966 manual basis)", "150E (G-ASZU has this propeller; 1965 basis unknown)"],
         "ref": "OM-1967 pdf p42 Figure 5-4 'MODEL 150 COMMUTER' (page image, 9/77 reprint)",
         "status": "UNVERIFIED",
         "reason": "From the 1967 150G manual. The 1966 D326-13 OCR (p22) shows the same Commuter table in every legible cell (e.g. 2500 ft: 2750/94/126 ... 2100/45/87; 5000 ft 6.6, 6.2, 5.5, 4.9 gph) and the same note 3, but endurance and range columns were not legible. Applies to no target model until checked.",
         "rows": cruise_rows(CRUISE_MCM6950_COMMUTER, "1A100-MCM6950"),
         "notes_verbatim": ["1. Maximum cruise is normally limited to 75% power.",
                            "2. In the above calculations of endurance in hours and range in miles, no allowances were made for take-off or reserve.",
                            "3. Cruise and range performance figures shown are applicable to the COMMUTER. For the STANDARD and TRAINER versions, subtract 2 MPH from the higher cruise speeds and 1 MPH from the lower cruise speeds shown."]}
    ],
    "150E": {"value": None, "reason": "No 1965 manual."},
    "temperature_correction": {"value": None, "reason": "None printed with the cruise tables. The manuals refer to the Cessna Flight Guide (power computer) for non-standard temperatures."},
    "performance_specifications_summary": {
        "150F": {"ref": "ML-D326-13 p2 OCR", "status": "UNVERIFIED", "top_speed_SL_mph": "123 (Standard) / 125 (Commuter), column pairing uncertain", "roc_SL_fpm": 670, "service_ceiling_ft": 12650,
                 "takeoff_ground_run_ft": 735, "takeoff_50ft_ft": 1385, "landing_roll_ft": 445, "landing_50ft_ft": 1075, "baggage_lb": 120, "fuel_usg": "26 std / 38 long range", "oil_qt": 6, "propeller": "fixed pitch, 69 in"},
        "150H": {"ref": "ML-D518-13 p2 OCR", "status": "UNVERIFIED", "top_speed_SL_mph": 122, "roc_SL_fpm": 670, "service_ceiling_ft": 12650,
                 "takeoff_ground_run_ft": 735, "takeoff_50ft_ft": 1385, "landing_roll_ft": 445, "landing_50ft_ft": 1075, "baggage_lb": 120, "fuel_usg": "26 std (22.5 usable) / 38 long range (35.0 usable)", "oil_qt": "6 (7 with optional filter, per OCR)"},
        "150E": None
    },
    "leaning": "Check list: cruise 2000 to 2750 RPM, mixture lean to maximum RPM (1966 page 1-3 image). Climb: mixture rich unless engine is rough; leaned to smooth operation above 5000 ft (Figure 5-3 note 1).",
}

doc["glide"] = {
    "ref": "OM-1969 5-5 Figure 5-5; OM-1967 pdf p43 Figure 5-5",
    "conditions": "65 MPH IAS, propeller windmilling, flaps up, zero wind",
    "chart": "Straight line, height above terrain 0-12,000 ft vs ground distance 0-20 statute miles",
    "covers_models": [],
    "glide_ratio": {"value": None, "status": "UNVERIFIED", "reason": "Chart only; no number printed, and the 1966/1968 charts were not seen."},
}

caa = json.loads(json.dumps(aa1b["uk_caa_performance_factors"]))
caa["_copied_from"] = "aa1b-poh.json uk_caa_performance_factors (aircraft-independent CAA leaflets; identical content)"
caa["precedence_note"] = "Per scope.md: use the POH's own correction where it has one (C150: dry grass take-off +7% of total, dry grass landing +20% of total, take-off +10%/35°F, landing +10%/60°F, landing -10%/4 kt headwind, take-off headwind columns 0/10/20 kt), otherwise the CAA factor."
doc["uk_caa_performance_factors"] = caa

with open(out_path, "w") as f:
    json.dump(doc, f, indent=1, ensure_ascii=False)
    f.write("\n")
print("flags:", len(flags))
for x in flags:
    print(" ", x)
