import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  choosePatience,
  hasGivenUp,
  recordUnansweredCall,
} from '../../../src/js/stations/patience.js';
import { spaceTone } from '../../../src/js/stations/tone-spacing.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('spaceTone', () => {
  const range = { minTone: 400, maxTone: 900, toneGap: 50 };

  it('keeps a tone that already clears every caller', () => {
    const random = vi.spyOn(Math, 'random');

    expect(spaceTone(500, [], range)).toBe(500);
    expect(spaceTone(500, [450, 550], range)).toBe(500);
    expect(random).not.toHaveBeenCalled();
  });

  it.each([
    [0, 400],
    [0.999, 900],
  ])('moves a colliding tone into an open slot (random %s)', (value, tone) => {
    vi.spyOn(Math, 'random').mockReturnValue(value);

    expect(spaceTone(610, [600], range)).toBe(tone);
  });

  it('uses the widest remaining spot when the range is full', () => {
    expect(
      spaceTone(400, [400, 480], { minTone: 400, maxTone: 480, toneGap: 50 })
    ).toBe(440);
  });

  it('accepts an unavoidable collision and can be turned off', () => {
    expect(
      spaceTone(600, [600], { minTone: 600, maxTone: 600, toneGap: 50 })
    ).toBe(600);
    expect(spaceTone(600, [600], { ...range, toneGap: 0 })).toBe(600);
  });

  it('keeps a realistic pileup spaced apart', () => {
    for (let trial = 0; trial < 200; trial += 1) {
      const tones = [];
      for (let caller = 0; caller < 4; caller += 1) {
        const tone = 400 + Math.floor(Math.random() * 501);
        tones.push(spaceTone(tone, tones, range));
      }
      tones.sort((a, b) => a - b);
      const gaps = tones.slice(1).map((tone, index) => tone - tones[index]);
      expect(Math.min(...gaps)).toBeGreaterThanOrEqual(50);
    }
  });
});

describe('caller patience', () => {
  it.each([
    [8, 0, 6],
    [8, 0.999, 8],
    [1, 0.5, 1],
  ])('limit %s with random %s allows %s calls', (limit, value, calls) => {
    vi.spyOn(Math, 'random').mockReturnValue(value);

    expect(choosePatience(limit)).toBe(calls);
  });

  it.each([0, undefined])('never gives up with a limit of %s', (limit) => {
    expect(choosePatience(limit)).toBe(Infinity);
  });

  it('counts calls and remembers when the first one started', () => {
    const station = { patience: 2 };

    recordUnansweredCall(station, 10);
    expect(hasGivenUp(station)).toBe(false);
    recordUnansweredCall(station, 25);

    expect(hasGivenUp(station)).toBe(true);
    expect(station.firstCallTime).toBe(10);
  });
});
