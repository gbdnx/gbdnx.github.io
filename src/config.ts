// Deployment settings.

/**
 * Base URL of the METAR relay (the Cloudflare Worker in worker/), without a trailing slash, for
 * example 'https://gbdnx-metar.<account>.workers.dev'. Empty: the app does not fetch weather and
 * pilots enter it by hand.
 */
export const METAR_RELAY_URL = '';
