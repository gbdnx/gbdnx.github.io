// UK CAA performance factors, transcribed in research/aa1b-poh.json under uk_caa_performance_factors
// (SafetySense SS09, Aug 2024, p13 and p15; SafetySense SS12, May 2024, p15). A test checks every
// number here against that file. Used only where the aircraft's own manual gives no correction.

import type { SourceNote } from '../lib/model';

export const CAA_SS09: SourceNote = {
  text: 'CAA SafetySense 09, Weight, Balance and Performance (August 2024), p13 and p15',
  url: 'https://www.caa.co.uk/media/wcebqozv/ssl09-caa-safety-sense-weight-balance-and-performance.pdf',
};
export const CAA_SS12: SourceNote = {
  text: 'CAA SafetySense 12, Strip Flying (May 2024), p15',
  url: 'https://www.caa.co.uk/media/lpwhsrfn/safetysense12-strip-flying.pdf',
};

export interface TolPair {
  takeoff: number | null;
  landing: number | null;
}

export const CAA_FACTORS = {
  /** Dry grass up to 20 cm on firm soil. */
  dryGrass: { takeoff: 1.2, landing: 1.15 } as TolPair,
  /** Wet grass up to 20 cm on firm soil. */
  wetGrass: { takeoff: 1.3, landing: 1.35 } as TolPair,
  /** Wet paved surface: the leaflets give a landing factor only. */
  wetPaved: { takeoff: null, landing: 1.15 } as TolPair,
  /** Soft ground or snow: "25% or more". */
  softGround: { takeoff: 1.25, landing: 1.25 } as TolPair,
  /** 2% slope: uphill on take-off, downhill on landing. Never used to reduce a distance. */
  slope: { perPct: 2, takeoff: 1.1, landing: 1.1 },
  /** Tailwind component of 10% of lift-off speed. */
  tailwind: { fractionOfLiftoff: 0.1, takeoff: 1.2, landing: 1.2 },
  /** 10 deg C increase in ambient temperature. */
  temperature: { perDegC: 10, takeoff: 1.1, landing: 1.05 },
  /** General safety factors for unfactored data, applied after all the others. */
  safety: { takeoff: 1.33, landing: 1.43 },
  /** Grass longer than this has no factor in either leaflet. */
  maxGrassCm: 20,
} as const;
