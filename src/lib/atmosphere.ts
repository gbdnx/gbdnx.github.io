// International Standard Atmosphere (troposphere) helpers.

import { M_PER_FT } from './units';

export const ISA_SL_TEMP_K = 288.15;
export const ISA_SL_PRESSURE_HPA = 1013.25;
export const ISA_LAPSE_K_PER_M = 0.0065;
/** g0 * M / (R * L) for the troposphere. */
export const ISA_EXPONENT = 5.25588;

/** ISA temperature in deg C at a pressure altitude in feet. */
export function isaTempC(paFt: number): number {
  return ISA_SL_TEMP_K - ISA_LAPSE_K_PER_M * paFt * M_PER_FT - 273.15;
}

/** Pressure (hPa) at a pressure altitude (ft), by the ISA definition. */
export function pressureAtPa(paFt: number): number {
  const h = paFt * M_PER_FT;
  return ISA_SL_PRESSURE_HPA * (1 - (ISA_LAPSE_K_PER_M * h) / ISA_SL_TEMP_K) ** ISA_EXPONENT;
}

/** Pressure altitude (ft) for a pressure (hPa), by the ISA definition. */
export function paForPressure(hPa: number): number {
  const h = (ISA_SL_TEMP_K / ISA_LAPSE_K_PER_M) * (1 - (hPa / ISA_SL_PRESSURE_HPA) ** (1 / ISA_EXPONENT));
  return h / M_PER_FT;
}

/**
 * Pressure altitude of an aerodrome from its elevation and QNH. QNH is the station pressure reduced to
 * sea level through the ISA, so: station pressure = pressure at height `elevation` in an ISA whose
 * sea-level pressure is QNH; then convert that pressure back to a standard pressure altitude.
 * Near sea level this gives about 27-28 ft per hPa below 1013.25.
 */
export function pressureAltitudeFt(elevationFt: number, qnhHpa: number): number {
  const h = elevationFt * M_PER_FT;
  const station = qnhHpa * (1 - (ISA_LAPSE_K_PER_M * h) / ISA_SL_TEMP_K) ** ISA_EXPONENT;
  return paForPressure(station);
}

/** Deviation from ISA in Celsius degrees at a pressure altitude. */
export function isaDeviationC(paFt: number, oatC: number): number {
  return oatC - isaTempC(paFt);
}

/** Air density over ISA sea-level density (dry air): sigma = (p/p0) / (T/T0). */
export function densityRatio(paFt: number, oatC: number): number {
  return pressureAtPa(paFt) / ISA_SL_PRESSURE_HPA / ((oatC + 273.15) / ISA_SL_TEMP_K);
}

/**
 * Density altitude (ft) from pressure altitude and OAT, using the exact ISA density relation
 * (dry air). Shown for information only; the performance figures use the manual's own corrections.
 */
export function densityAltitudeFt(paFt: number, oatC: number): number {
  const sigma = densityRatio(paFt, oatC);
  // ISA: sigma = (1 - L h / T0)^(n - 1)
  const h = (ISA_SL_TEMP_K / ISA_LAPSE_K_PER_M) * (1 - sigma ** (1 / (ISA_EXPONENT - 1)));
  return h / M_PER_FT;
}
