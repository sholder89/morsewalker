const SAMPLE_RATE = 8000;
// Safari lists audio longer than 0.95 s as "Now Playing", on the lock screen
// and in the Dynamic Island. See isElementLongEnoughForMainContent in WebKit's
// MediaElementSession.cpp.
const CLIP_SECONDS = 0.5;

let element = null;

/** What the audio status readout reports about the loop. */
export function describeSilentLoop() {
  if (element === null) return 'not used';
  return element.paused ? 'paused' : 'playing';
}

/** @returns {string} A data URL holding a short, silent WAV file. */
function createSilentClip() {
  const sampleCount = SAMPLE_RATE * CLIP_SECONDS;
  const header = new DataView(new ArrayBuffer(44));
  const writeText = (offset, text) => {
    for (let index = 0; index < text.length; index += 1) {
      header.setUint8(offset + index, text.charCodeAt(index));
    }
  };
  writeText(0, 'RIFF');
  header.setUint32(4, 36 + sampleCount, true);
  writeText(8, 'WAVEfmt ');
  header.setUint32(16, 16, true); // Format chunk size
  header.setUint16(20, 1, true); // PCM
  header.setUint16(22, 1, true); // Mono
  header.setUint32(24, SAMPLE_RATE, true);
  header.setUint32(28, SAMPLE_RATE, true); // Bytes per second
  header.setUint16(32, 1, true); // Bytes per sample
  header.setUint16(34, 8, true); // Bits per sample
  writeText(36, 'data');
  header.setUint32(40, sampleCount, true);

  // Unsigned 8-bit samples are silent at their midpoint, not at zero.
  const bytes =
    String.fromCharCode(...new Uint8Array(header.buffer)) +
    '\x80'.repeat(sampleCount);
  return `data:audio/wav;base64,${window.btoa(bytes)}`;
}

function createSilentLoop() {
  const loop = document.createElement('audio');
  loop.src = createSilentClip();
  loop.loop = true;
  loop.disableRemotePlayback = true;

  // Do not hold on to the phone's audio while another app or tab is in use.
  let resumeWhenVisible = false;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      resumeWhenVisible = !loop.paused;
      loop.pause();
    } else if (resumeWhenVisible) {
      // Without a tap this may be refused, and then the next tap tries again.
      loop.play().catch(() => {});
    }
  });
  return loop;
}

/**
 * Lets Web Audio play while an iPhone is in silent mode.
 *
 * Silent mode mutes Web Audio but not media elements, and Safari treats the
 * whole page as media while an element plays. Declaring the page's audio
 * session as "playback" would also work, but it puts the page in the Dynamic
 * Island, so that is only the fallback. Call this while handling a tap or key
 * press. Browsers without the audio session API do not need it.
 */
export function startSilentLoop() {
  const { audioSession } = window.navigator;
  if (!audioSession) return;

  element ??= createSilentLoop();
  if (!element.paused) return;

  element.play().catch((error) => {
    // Pausing before playback has begun is not a failure.
    if (error.name === 'AbortError') return;
    console.error('Error playing the silent loop:', error);
    audioSession.type = 'playback';
  });
}

export function stopSilentLoop() {
  element?.pause();
}
