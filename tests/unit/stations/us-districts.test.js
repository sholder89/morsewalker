import { afterEach, describe, expect, it, vi } from 'vitest';

import { stateAbbreviations } from '../../../src/js/stations/operatorData.js';
import {
  getDistrictStates,
  pickStateForCallsign,
} from '../../../src/js/stations/us-districts.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('US call sign districts', () => {
  it.each([
    ['W1ABC', 'NH'],
    ['KB2XYZ', 'NJ'],
    ['AA6A', 'CA'],
    ['KL2AB', 'AK'],
    ['AH6XY', 'HI'],
  ])('places %s in a district with %s', (callsign, state) => {
    expect(getDistrictStates(callsign)).toContain(state);
  });

  it.each(['KP4AA', 'NP2CEZ', 'KH2AB'])(
    'knows no state for the territory call %s',
    (callsign) => {
      expect(getDistrictStates(callsign)).toEqual([]);
      expect(stateAbbreviations).toContain(pickStateForCallsign(callsign));
    }
  );

  it('covers every state exactly once', () => {
    const calls = [...'0123456789'].map((digit) => `W${digit}A`);
    const states = [...calls, 'KL7A', 'KH6A'].flatMap(getDistrictStates);

    expect(states.toSorted()).toEqual(stateAbbreviations.toSorted());
  });

  it('matches the district for 80% of callers', () => {
    const random = vi.spyOn(Math, 'random');

    random.mockReturnValueOnce(0.79).mockReturnValueOnce(0);
    expect(pickStateForCallsign('W2A')).toBe('NJ');

    random.mockReturnValueOnce(0.8).mockReturnValueOnce(0);
    expect(pickStateForCallsign('W2A')).toBe('AL');
  });
});
