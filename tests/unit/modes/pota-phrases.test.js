import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  composePotaSignoff,
  createPotaPhrases,
  greetingForHour,
  reportForVolume,
} from '../../../src/js/modes/pota-phrases.js';
import { buildStation } from '../../helpers/stations.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('POTA wording', () => {
  it.each([
    [3, 'GE'],
    [4, 'GM'],
    [11, 'GM'],
    [12, 'GA'],
    [16, 'GA'],
    [17, 'GE'],
    [23, 'GE'],
  ])('greets for hour %s with %s', (hour, greeting) => {
    expect(greetingForHour(hour)).toBe(greeting);
  });

  it.each([
    [1, '5NN'],
    [0.6, '579'],
    [0.5, '559'],
    [0.3, '539'],
  ])('reports volume %s as %s', (volume, report) => {
    expect(reportForVolume(volume)).toBe(report);
  });

  it('always sends a report and the state in a recognizable order', () => {
    const exchanges = new Set();
    const pattern =
      /^<BK>( (R|RR|TU))?( GA)?( UR)? (\d\d[9N]|5NN)( \5)? CA( CA)?( TU)? <BK>$/;

    for (let contact = 0; contact < 500; contact += 1) {
      const phrases = createPotaPhrases(
        {},
        buildStation(),
        new Date(2026, 5, 1, 14)
      );
      expect(phrases.theirExchange).toMatch(pattern);
      expect(phrases.yourExchange).toMatch(/^(GA )?UR 579 <BK>$/);
      expect(phrases.theirSignoff).toMatch(/E ?E$/);
      exchanges.add(phrases.theirExchange);
    }

    expect(exchanges.size).toBeGreaterThan(50);
  });

  it('has about one caller in three use your name, after a greeting or thanks', () => {
    const contacts = 2000;
    let named = 0;

    for (let contact = 0; contact < contacts; contact += 1) {
      const { theirExchange, theirSignoff } = createPotaPhrases(
        { name: 'Ada' },
        buildStation(),
        new Date(2026, 5, 1, 9)
      );
      const messages = [theirExchange, theirSignoff].filter((message) =>
        message.includes('ADA')
      );
      if (messages.length > 0) named += 1;
      messages.forEach((message) => {
        expect(message).toMatch(/\b(GM|TU|73) ADA /);
      });
    }

    expect(named / contacts).toBeGreaterThan(0.28);
    expect(named / contacts).toBeLessThan(0.42);
  });

  it('omits a missing state without leaving gaps', () => {
    for (let contact = 0; contact < 100; contact += 1) {
      const phrases = createPotaPhrases({}, buildStation({ state: '' }));
      const messages = [
        ...Object.values(phrases),
        composePotaSignoff(phrases, ''),
      ];
      messages.forEach((message) => {
        expect(message).not.toMatch(/undefined|null| {2}|^ | $/);
      });
    }
  });
});
