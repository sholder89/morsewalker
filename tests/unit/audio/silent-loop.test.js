// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('silent loop', () => {
  let audioSession;
  let hidden;
  let loops;
  let play;
  let silentLoop;

  beforeEach(async () => {
    vi.resetModules();
    audioSession = { type: 'auto' };
    vi.spyOn(window, 'navigator', 'get').mockImplementation(() => ({
      audioSession,
    }));
    hidden = false;
    vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
    loops = new Set();
    // jsdom does not implement media playback.
    const playing = new Set();
    const media = window.HTMLMediaElement.prototype;
    vi.spyOn(media, 'paused', 'get').mockImplementation(function () {
      return !playing.has(this);
    });
    play = vi.spyOn(media, 'play').mockImplementation(async function () {
      loops.add(this);
      playing.add(this);
    });
    vi.spyOn(media, 'pause').mockImplementation(function () {
      playing.delete(this);
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    silentLoop = await import('../../../src/js/audio/silent-loop.js');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function setHidden(value) {
    hidden = value;
    document.dispatchEvent(new Event('visibilitychange'));
  }

  it('plays one unmuted loop and leaves the session alone', async () => {
    silentLoop.startSilentLoop();
    silentLoop.startSilentLoop();
    await Promise.resolve();

    expect(play).toHaveBeenCalledOnce();
    const [loop] = loops;
    // Safari ignores muted elements when it decides whether media is playing.
    expect(loop).toMatchObject({ loop: true, muted: false, volume: 1 });
    expect(audioSession.type).toBe('auto');
  });

  it('does nothing in browsers without audio sessions', () => {
    audioSession = undefined;

    silentLoop.startSilentLoop();

    expect(play).not.toHaveBeenCalled();
    expect(silentLoop.describeSilentLoop()).toBe('not used');
  });

  it('stops and starts again with the same element', () => {
    silentLoop.startSilentLoop();
    silentLoop.stopSilentLoop();
    expect(silentLoop.describeSilentLoop()).toBe('paused');

    silentLoop.startSilentLoop();

    expect(silentLoop.describeSilentLoop()).toBe('playing');
    expect(loops.size).toBe(1);
  });

  it('declares playback instead when the loop cannot play', async () => {
    play.mockRejectedValueOnce(
      new window.DOMException('No.', 'NotSupportedError')
    );

    silentLoop.startSilentLoop();

    await vi.waitFor(() => expect(audioSession.type).toBe('playback'));
  });

  it('does not take an early stop for a failure', async () => {
    play.mockRejectedValueOnce(
      new window.DOMException('Paused.', 'AbortError')
    );

    silentLoop.startSilentLoop();
    for (let index = 0; index < 5; index += 1) await Promise.resolve();

    expect(audioSession.type).toBe('auto');
  });

  it('lets go of the audio while the page is hidden', () => {
    silentLoop.startSilentLoop();

    setHidden(true);
    expect(silentLoop.describeSilentLoop()).toBe('paused');

    setHidden(false);
    expect(silentLoop.describeSilentLoop()).toBe('playing');
  });

  it('stays stopped when the page returns after a stop', () => {
    silentLoop.startSilentLoop();
    silentLoop.stopSilentLoop();

    setHidden(true);
    setHidden(false);

    expect(silentLoop.describeSilentLoop()).toBe('paused');
  });
});
