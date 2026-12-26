import { stateAbbreviations } from './operatorData.js';

const DISTRICT_MATCH_RATE = 0.8;

// See https://www.qsl.net/w2vtm/callsign_allocations.html
const STATES_BY_DISTRICT = {
  0: ['CO', 'IA', 'KS', 'MN', 'MO', 'NE', 'ND', 'SD'],
  1: ['CT', 'ME', 'MA', 'NH', 'RI', 'VT'],
  2: ['NJ', 'NY'],
  3: ['DE', 'MD', 'PA'],
  4: ['AL', 'FL', 'GA', 'KY', 'NC', 'SC', 'TN', 'VA'],
  5: ['AR', 'LA', 'MS', 'NM', 'OK', 'TX'],
  6: ['CA'],
  7: ['AZ', 'ID', 'MT', 'NV', 'OR', 'UT', 'WA', 'WY'],
  8: ['MI', 'OH', 'WV'],
  9: ['IL', 'IN', 'WI'],
};

/**
 * Lists the states that a US call sign's district covers.
 *
 * @param {string} callsign - A US call sign.
 * @returns {string[]} State abbreviations, or none for a US territory.
 */
export function getDistrictStates(callsign) {
  const [, prefix, digit] = callsign.match(/^([A-Z]+)(\d)/);

  if (/^[AKNW]L$/.test(prefix)) return ['AK'];
  if (/^[AKNW]H$/.test(prefix)) return '67'.includes(digit) ? ['HI'] : [];
  // Puerto Rico and the Virgin Islands
  if (/^[KNW]P$/.test(prefix)) return [];
  return STATES_BY_DISTRICT[digit];
}

/**
 * Picks the state a US caller sends.
 *
 * It usually fits the call sign, but operators keep their calls when they move.
 *
 * @param {string} callsign - The caller's US call sign.
 * @returns {string} A state abbreviation.
 */
export function pickStateForCallsign(callsign) {
  const districtStates = getDistrictStates(callsign);
  const isHome =
    districtStates.length > 0 && Math.random() < DISTRICT_MATCH_RATE;
  const states = isHome
    ? districtStates
    : stateAbbreviations.filter((state) => !districtStates.includes(state));
  return states[Math.floor(Math.random() * states.length)];
}
