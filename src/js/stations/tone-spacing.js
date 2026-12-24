/**
 * Moves a new caller off tones that are already in use.
 *
 * A tone that already clears every other caller is kept, so the usual random
 * tone is unchanged unless it collides. When the configured range is too full to
 * honor the gap, the tone farthest from its nearest neighbor is used instead.
 *
 * @param {number} tone - The randomly chosen tone in Hz.
 * @param {number[]} takenTones - Tones of the callers already in the pileup.
 * @param {Object} settings - Session settings.
 * @param {number} settings.minTone - Lowest allowed tone in Hz.
 * @param {number} settings.maxTone - Highest allowed tone in Hz.
 * @param {number} [settings.toneGap] - Preferred gap in Hz; 0 disables spacing.
 * @returns {number} The tone the caller should use.
 */
export function spaceTone(tone, takenTones, { minTone, maxTone, toneGap = 0 }) {
  const distanceToNearest = (candidate) =>
    Math.min(...takenTones.map((taken) => Math.abs(taken - candidate)));

  if (toneGap <= 0 || distanceToNearest(tone) >= toneGap) return tone;

  const openTones = [];
  let farthestTone = tone;
  for (let candidate = minTone; candidate <= maxTone; candidate++) {
    const distance = distanceToNearest(candidate);
    if (distance >= toneGap) openTones.push(candidate);
    if (distance > distanceToNearest(farthestTone)) farthestTone = candidate;
  }

  return openTones.length > 0
    ? openTones[Math.floor(Math.random() * openTones.length)]
    : farthestTone;
}
