/**
 * Chooses how many times one caller will send its callsign before leaving.
 *
 * Callers vary between two thirds of the configured limit and the full limit, so
 * a tangled group thins out one at a time instead of vanishing together.
 *
 * @param {number} [maxCalls] - The configured limit; 0 means never give up.
 * @returns {number} This caller's limit.
 */
export function choosePatience(maxCalls = 0) {
  if (maxCalls <= 0) return Infinity;

  const minCalls = Math.ceil((maxCalls * 2) / 3);
  return minCalls + Math.floor(Math.random() * (maxCalls - minCalls + 1));
}

/**
 * Records that a caller sent its callsign without being singled out.
 *
 * @param {Object} station - The calling station.
 * @param {number} time - Audio time in seconds, kept from the first call.
 */
export function recordUnansweredCall(station, time) {
  station.unansweredCalls = (station.unansweredCalls ?? 0) + 1;
  station.firstCallTime ??= time;
}

/**
 * Determines whether a caller has run out of patience.
 *
 * @param {Object} station - The calling station.
 * @returns {boolean} Whether the caller should leave instead of calling again.
 */
export function hasGivenUp(station) {
  return (station.unansweredCalls ?? 0) >= (station.patience ?? Infinity);
}
