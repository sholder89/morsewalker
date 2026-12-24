// Null until the first tap or key press, and again after Stop.
export let audioContext = null;
// Audio lock
export let audioLockUntil = 0;

/**
 * Opens an audio context.
 *
 * Call this only while handling a tap or key press. Safari can leave a context
 * silent for good when it was created before one, even after a resume. It also
 * mutes Web Audio in silent mode unless the page first declares that playback
 * is its purpose. Other browsers lack that API.
 *
 * @returns {AudioContext} The new context.
 */
export function openAudioContext() {
  if (window.navigator.audioSession) {
    window.navigator.audioSession.type = 'playback';
  }
  return new AudioContext();
}

/** Opens the callers' and sidetone's context if there is none. */
export function ensureAudioContext() {
  audioContext ??= openAudioContext();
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
