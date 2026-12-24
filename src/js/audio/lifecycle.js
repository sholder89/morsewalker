import {
  backgroundStaticContext,
  resumeBackgroundStatic,
  stopBackgroundStatic,
} from './background-static.js';
import {
  audioContext,
  ensureAudioContext,
  resetAudioRuntime,
} from './runtime.js';
import { startSilentLoop, stopSilentLoop } from './silent-loop.js';

const STALL_CHECK_MS = 1000;
const MAX_RESTARTS_PER_TAP = 3;

let stallTimer = null;

/** What the audio status readout reports beyond the context itself. */
export const audioHealth = { lastError: null, restarts: 0 };

function reportAudioError(error) {
  audioHealth.lastError = String(error);
  console.error('Error resuming audio:', error);
}

/** Unlock both contexts within the same user gesture, without starting audio. */
export function resumeAllAudio() {
  // A phone call or another app can have paused the loop since the last tap.
  startSilentLoop();
  resumeContexts();
  watchForStall();
}

function resumeContexts() {
  const resumes = [
    () => {
      const context = ensureAudioContext();
      return context.state === 'running' ? Promise.resolve() : context.resume();
    },
    resumeBackgroundStatic,
  ];

  // Do not await one context before requesting the other: Safari needs the
  // gesture for each. A failed attempt must also leave the next gesture usable.
  for (const resume of resumes) {
    try {
      void resume().catch(reportAudioError);
    } catch (error) {
      reportAudioError(error);
    }
  }
}

/**
 * Restarts audio that claims to be running while its clock stands still.
 *
 * When iOS fails to start the audio device, or stops it, Safari still reports
 * the context as running, and resuming it does nothing. Only suspending every
 * context first makes Safari start the device again. Scheduled tones wait for
 * the clock, so none are lost. See https://bugs.webkit.org/show_bug.cgi?id=276687
 *
 * @param {number} restartsLeft - How many more restarts this tap may cause.
 */
function watchForStall(restartsLeft = MAX_RESTARTS_PER_TAP) {
  if (stallTimer !== null || restartsLeft === 0) return;

  const context = audioContext;
  const checkedTime = context.currentTime;
  stallTimer = setTimeout(async () => {
    stallTimer = null;
    const isStalled =
      context === audioContext &&
      context.state === 'running' &&
      context.currentTime === checkedTime;
    if (!isStalled) return;

    audioHealth.restarts += 1;
    try {
      await Promise.all(
        [context, backgroundStaticContext].map((each) => each?.suspend())
      );
    } catch (error) {
      reportAudioError(error);
    }
    // Stop can close the context while it is being suspended.
    if (context !== audioContext) return;
    resumeContexts();
    watchForStall(restartsLeft - 1);
  }, STALL_CHECK_MS);
}

/**
 * Stops all audio playback.
 *
 * Closes the current audio context, clears the audio lock, and stops any active
 * background static noise. The next tap that needs audio opens a new context.
 */
export function stopAllAudio() {
  resetAudioRuntime();

  stopBackgroundStatic();
  stopSilentLoop();
}
