import { describe, expect, it, vi } from 'vitest';

import { chooseDelays } from '../../../src/js/audio/stagger.js';

const NOTICEABLE_SHIFT = 0.6;

function overlapOf([first, second]) {
  return first - second;
}

describe('chooseDelays', () => {
  it('shifts two callers noticeably against each of the last two rounds', () => {
    for (let pileup = 0; pileup < 200; pileup++) {
      const stations = [{}, {}];
      const overlaps = [];
      for (let round = 0; round < 6; round++) {
        const delays = chooseDelays(stations, 0.25, 2);
        for (const delay of delays) {
          expect(delay).toBeGreaterThanOrEqual(0.25);
          expect(delay).toBeLessThanOrEqual(2);
        }
        const overlap = overlapOf(delays);
        expect(
          Math.abs(overlap - (overlaps.at(-1) ?? Infinity))
        ).toBeGreaterThan(NOTICEABLE_SHIFT / 2);
        overlaps.push(overlap);
      }
    }
  });

  it('draws again when random waits repeat the last overlap', () => {
    const stations = [{}, {}];
    const random = vi.spyOn(Math, 'random');
    // First round, the same overlap a little later, then a different one.
    for (const value of [0, 0.25, 0.5, 0.75, 1, 0]) {
      random.mockReturnValueOnce(value);
    }

    expect(chooseDelays(stations, 0, 2)).toEqual([0, 0.5]);
    expect(chooseDelays(stations, 0, 2)).toEqual([2, 0]);
  });

  it('keeps the first round fixed for equal waits, then lets repeats shift', () => {
    const stations = [{}, {}];
    expect(chooseDelays(stations, 1, 1)).toEqual([1, 1]);

    const delays = chooseDelays(stations, 1, 1);

    expect(overlapOf(delays)).not.toBe(0);
    expect(Math.max(...delays)).toBeLessThanOrEqual(2);
  });

  it('keeps a lone caller within equal waits on every repeat', () => {
    const stations = [{}];
    expect(chooseDelays(stations, 1, 1)).toEqual([1]);
    expect(chooseDelays(stations, 1, 1)).toEqual([1]);
  });

  it('still answers when a crowd cannot shift every pair', () => {
    const stations = Array.from({ length: 10 }, () => ({}));
    chooseDelays(stations, 0, 0.5);

    const delays = chooseDelays(stations, 0, 0.5);

    expect(delays).toHaveLength(10);
    expect(delays.every((delay) => delay >= 0 && delay <= 1)).toBe(true);
  });
});
