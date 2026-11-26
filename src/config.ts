// Deployment settings.

/**
 * Where the app gets a METAR. `{ICAO}` is replaced by the station code. The service must return the
 * raw METAR line as plain text and send Access-Control-Allow-Origin.
 */
export const METAR_URL = 'https://metar.vatsim.net/{ICAO}';
