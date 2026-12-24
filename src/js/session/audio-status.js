import { audioHealth } from '../audio/lifecycle.js';
import { audioContext, getAudioLock } from '../audio/runtime.js';
import { describeSilentLoop } from '../audio/silent-loop.js';

const REFRESH_MS = 500;

/**
 * Shows live audio details when the address ends in `?audio-status`.
 *
 * Phones have no console, so this is how to see why one is silent.
 */
export function wireAudioStatus() {
  if (!new window.URLSearchParams(window.location.search).has('audio-status'))
    return;

  const readout = document.createElement('pre');
  readout.id = 'audioStatus';
  readout.className = 'small border rounded p-2 mt-2';
  readout.style.whiteSpace = 'pre-wrap';
  document.getElementById('practicePanel').append(readout);

  let lastTime = null;
  const refresh = () => {
    const time = audioContext?.currentTime ?? null;
    readout.textContent = [
      `Audio: ${audioContext?.state ?? 'not started'}`,
      `Clock: ${time?.toFixed(2) ?? '-'} (${time === lastTime ? 'stopped' : 'moving'})`,
      `Sending now: ${getAudioLock() ? 'yes' : 'no'}`,
      `Session: ${window.navigator.audioSession?.type ?? 'not supported'}`,
      `Silent loop: ${describeSilentLoop()}`,
      `Sample rate: ${audioContext?.sampleRate ?? '-'}`,
      `Restarts: ${audioHealth.restarts}`,
      `Last error: ${audioHealth.lastError ?? 'none'}`,
      `Your volume: ${document.getElementById('yourVolume').value}%`,
      window.navigator.userAgent,
    ].join('\n');
    lastTime = time;
  };
  refresh();
  window.setInterval(refresh, REFRESH_MS);
}
