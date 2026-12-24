// Null until the first tap or key press, and again after Stop.
export let audioContext = null;
// Audio lock
export let audioLockUntil = 0;

/**
 * Opens the callers' and sidetone's context if there is none.
 *
 * Call this only while handling a tap or key press. Safari can leave a context
 * silent for good when it was created before one, even after a resume.
 *
 * @returns {AudioContext} The open context.
 */
export function ensureAudioContext() {
  audioContext ??= new AudioContext();
  return audioContext;
}

/**
 * Updates the audio lock time.
 *
 * Prevents overlapping playback by ensuring no new audio can play
 * until after the specified lock time.
 *
 * @param {number} time - The new lock time in seconds.
 */
export function updateAudioLock(time) {
  if (time > audioLockUntil) {
    audioLockUntil = time;
  }
}

/**
 * Checks whether the audio lock is currently active.
 *
 * Compares the current audio context time with the lock time to determine
 * if new audio playback is allowed.
 *
 * @returns {boolean} True if the audio lock is active, false otherwise.
 */
export function getAudioLock() {
  return audioContext !== null && audioContext.currentTime < audioLockUntil;
}

export function resetAudioRuntime() {
  audioContext?.close();
  audioContext = null;
  audioLockUntil = 0;
}
