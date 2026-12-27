// About one character at 20 WPM, so a repeat covers up different letters.
const NOTICEABLE_SHIFT = 0.6;
// Callers can only shift against each other if there is some time to do it in.
const SHORTEST_REPEAT_RANGE = 1;
const ROUNDS_REMEMBERED = 2;
const MAX_TRIES = 50;

/**
 * Chooses how long each caller waits before sending.
 *
 * Callers who were heard together before must not overlap the same way again, or
 * letters that were covered up once would stay covered up on every repeat.
 * Random waits alone do not ensure that, because two rounds often come out
 * nearly alike. So waits are drawn again until every pair has shifted by a
 * noticeable amount. When a crowd leaves no room for that, the draw that shifts
 * the callers most is used.
 *
 * Remembers the chosen waits on each caller as `previousDelays`, newest first.
 *
 * @param {Object[]} stations - The callers about to send together.
 * @param {number} minDelay - Shortest wait in seconds.
 * @param {number} maxDelay - Longest wait in seconds. Repeats may go over it if
 *   the range is too short for callers to shift.
 * @returns {number[]} The wait for each caller, in seconds.
 */
export function chooseDelays(stations, minDelay, maxDelay) {
  const isRepeat =
    stations.filter(({ previousDelays }) => previousDelays).length > 1;
  const range = Math.max(
    isRepeat ? SHORTEST_REPEAT_RANGE : 0,
    maxDelay - minDelay
  );
  const drawDelays = () => stations.map(() => minDelay + Math.random() * range);

  let delays = drawDelays();
  let shift = smallestShift(stations, delays);
  for (let i = 1; i < MAX_TRIES && shift < NOTICEABLE_SHIFT; i++) {
    const candidate = drawDelays();
    const candidateShift = smallestShift(stations, candidate);
    if (candidateShift > shift) {
      delays = candidate;
      shift = candidateShift;
    }
  }

  stations.forEach((station, index) => {
    station.previousDelays = [
      delays[index],
      ...(station.previousDelays ?? []),
    ].slice(0, ROUNDS_REMEMBERED);
  });
  return delays;
}

/**
 * Finds the pair whose overlap would change least from an earlier round.
 *
 * @param {Object[]} stations - The callers, with any `previousDelays`.
 * @param {number[]} delays - The waits being considered.
 * @returns {number} That pair's change in seconds, or Infinity with no history.
 */
function smallestShift(stations, delays) {
  let smallest = Infinity;
  for (let a = 0; a < stations.length; a++) {
    for (let b = a + 1; b < stations.length; b++) {
      const earlierA = stations[a].previousDelays ?? [];
      const earlierB = stations[b].previousDelays ?? [];
      const rounds = Math.min(earlierA.length, earlierB.length);
      for (let round = 0; round < rounds; round++) {
        const before = earlierA[round] - earlierB[round];
        const now = delays[a] - delays[b];
        smallest = Math.min(smallest, Math.abs(now - before));
      }
    }
  }
  return smallest;
}
