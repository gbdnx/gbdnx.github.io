"""Build aircraft.json from raw G-INFO API responses. Personal names/addresses are never written."""
import json, sys, datetime
RAW = sys.argv[1]; OUT = sys.argv[2]
LB = 0.45359237
API = "https://ginfoapi.caa.co.uk/api/aircraft/"
SEARCH_PAGE = "https://www.caa.co.uk/aircraft-register/g-info/search-g-info/"

# Hand-classified from the registered-owner block (see data-notes.md). Names of individuals deliberately omitted.
OWNER = {
 "ATRM": dict(owner_type="company", owner_org_name="NORTH EAST AVIATION TRAINING LTD",
              owner_type_basis="G-INFO RegisteredOwner is a limited company (Ltd)."),
 "AWUJ": dict(owner_type="company", owner_org_name="NORTH EAST AVIATION TRAINING LTD",
              owner_type_basis="G-INFO RegisteredOwner is a limited company (Ltd)."),
 "ASZU": dict(owner_type="company", owner_org_name="NORTH EAST AVIATION TRAINING LTD",
              owner_type_basis="G-INFO RegisteredOwner is a limited company (Ltd)."),
 "AWCN": dict(owner_type="individual", owner_org_name=None,
              owner_type_basis="G-INFO RegisteredOwner is a single natural person with no trustee/trading-as entry. Name and address withheld."),
 "BDNX": dict(owner_type="syndicate/group (one individual registered as trustee)", owner_org_name="ESHOTT GRUMMAN GROUP",
              owner_type_basis="G-INFO RegisteredOwner is one natural person with TrusteeOf = 'ESHOTT GRUMMAN GROUP'. Individual's name and address withheld."),
}
BASE = {
 "ATRM": dict(base_listed_in_ginfo=False, base_inferred="Eshott (Northumberland)",
              base_basis="INFERENCE: G-INFO publishes no base. The owner company's registered business address is 'Office 1, Eshott Airfield, Felton, Morpeth NE65 9QJ' (a business address, not a private one). Eshott Airfield website names North East Aviation Training as the flying school there."),
 "AWUJ": dict(base_listed_in_ginfo=False, base_inferred="Eshott (Northumberland)", base_basis="INFERENCE: same owner company and business address as G-ATRM."),
 "ASZU": dict(base_listed_in_ginfo=False, base_inferred="Eshott (Northumberland)", base_basis="INFERENCE: same owner company and business address as G-ATRM."),
 "AWCN": dict(base_listed_in_ginfo=False, base_inferred=None, base_basis="UNVERIFIED: G-INFO publishes no base and the owner is a private individual (address withheld). No other source consulted names a base."),
 "BDNX": dict(base_listed_in_ginfo=False, base_inferred="Eshott (Northumberland)",
              base_basis="UNVERIFIED currency: G-INFO publishes no base. An AFORS share advert (undated in the retrieved text) says 'G-BDNX, Hangared at Eshott'. Group name 'Eshott Grumman Group' is consistent with that."),
}
ORDER = ["ATRM","AWUJ","ASZU","BDNX","AWCN"]
out = {"_meta": {
  "generated_utc": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%MZ"),
  "primary_source": "UK CAA G-INFO public API (the back end of the G-INFO search page), GET details/{AircraftID} and POST search",
  "primary_source_urls": [SEARCH_PAGE, API + "search", API + "details/<AircraftID>"],
  "ginfo_extract_date": None,
  "empty_weight_cg_statement": "G-INFO publishes NO empty weight, no CG, no weighing date and no W&B data for any of these aircraft (the details response has only Mtow/MaximumTakeOffMass). No other source consulted publishes airframe-specific empty weight or CG either. Obtain these from each aircraft's current weighing schedule / flight manual W&B section.",
  "headline": "Only G-BDNX is a Grumman. G-ATRM, G-AWUJ, G-ASZU and G-AWCN are Cessna-family aircraft (Reims-built F150F, F150H, FR172E; Cessna 150E)."
}, "aircraft": []}
for m in ORDER:
    d = json.load(open(f"{RAW}/G-{m}.details.json"))
    s = json.load(open(f"{RAW}/G-{m}.search.json"))
    rec = [r for r in s if r["Mark"] == m][0]
    a = d["AircraftDetails"]; r = d["RegistrationDetails"]; c = a["CofaDetails"]
    out["_meta"]["ginfo_extract_date"] = d["ExtractDate"]
    mtom = int(a["MaximumTakeOffMass"])
    eng = a["Engines"][0]["Name"]
    isg = "GRUMMAN" in a["Type"].upper()
    ai = rec["AircraftID"]
    src = f"{API}details/{ai}"
    out["aircraft"].append({
      "registration": f"G-{m}",
      "ginfo_aircraft_id": ai,
      "is_grumman": isg,
      "grumman_aa1_variant": ("AA-1B" if isg else None),
      "manufacturer": {"value": a["Manufacturer"], "source": src},
      "type_model": {"value": a["Type"], "popular_name": (a["PopularName"] if a["PopularName"] != "-" else None), "icao_type_designator": a["ICAOAircraftTypeDesignator"], "source": src},
      "serial_number": {"value": a["SerialNumber"], "source": src},
      "year_of_manufacture": {"value": a["YearBuild"], "source": src},
      "mtom": {"kg": mtom, "lb_derived": round(mtom/LB, 1), "source": src, "note": "G-INFO 'Mtow'/'MaximumTakeOffMass' (as published on the register; lb is converted by us)."},
      "engine_and_prop": {"value": eng, "number_of_engines": a["Engines"][0]["NumberOfEngines"], "source": src},
      "easa_category": {"value": a["EasaCategory"], "source": src},
      "max_passengers": {"value": int(a["MaximumPassengers"]), "source": src},
      "registration_status": {"value": r["Status"], "current_registration_date": r["CurrentRegistrationDate"], "deregistration_date": r["DeRegistrationDate"], "previous_identity": r["PreviousID"], "source": src},
      "icao24_hex": {"value": a["ICAO24BitAircraftAddress"]["Hex"], "source": src},
      "owner": {**OWNER[m], "source": src},
      "base": {**BASE[m], "source": src},
      "airworthiness": {
         "cofa_category": c["CofaCategory"],
         "arc_expiry_label": c["CofaValidityExpiryLabel"],
         "arc_expiry": c["CofaValidityExpiry"],
         "arc_reference": c["CofaValidityReference"],
         "operating_limitations": c["CofaOperatingLimitations"],
         "maintenance_programme": a["MaintenanceProgramme"],
         "total_airframe_hours": a["TotalAirframeHours"],
         "note": "ARC expiry as shown on G-INFO at extract date. Shown for information only; always check the physical ARC.",
         "source": src},
      "insurance_evidence_verified_date": d["InsuranceSummaryDetails"]["EvidenceVerifiedDate"],
      "noise_certificate": d["NoiseSummaryDetails"],
      "weight_and_balance": {"empty_weight_published": False, "cg_published": False, "source": src,
                             "note": "Not on G-INFO. MTOM is the only mass published."},
    })
json.dump(out, open(OUT,"w"), indent=2, ensure_ascii=False)
print("wrote",OUT)
