/**
 * Wording for one POTA contact.
 *
 * Real activations follow a loose script rather than a fixed one: greetings
 * match the time of day, signal reports reflect the signal, and hunters differ
 * in what they repeat and how they sign off. The formats follow the POTA CW
 * guide: https://docs.pota.app/docs/cw_guide.html
 */

/** Picks one entry from `[value, weight]` pairs. */
function pick(choices) {
  const total = choices.reduce((sum, [, weight]) => sum + weight, 0);
  let remaining = Math.random() * total;

  for (const [value, weight] of choices) {
    remaining -= weight;
    if (remaining < 0) return value;
  }
  return choices.at(-1)[0];
}

/** Joins the parts of a message, skipping the ones left out this time. */
function compose(...parts) {
  return parts
    .map((part) => String(part ?? '').trim())
    .filter(Boolean)
    .join(' ');
}

/**
 * Chooses the greeting for the operator's time of day.
 *
 * @param {number} hour - Local hour, 0 to 23.
 * @returns {string} `GM`, `GA`, or `GE`.
 */
export function greetingForHour(hour) {
  if (hour >= 4 && hour < 12) return 'GM';
  if (hour >= 12 && hour < 17) return 'GA';
  return 'GE';
}

/**
 * Chooses the report you send, based on how loud the caller is.
 *
 * @param {number} volume - The caller's volume, from 0 to 1.
 * @returns {string} A signal report.
 */
export function reportForVolume(volume) {
  if (volume >= 0.75) return '5NN';
  if (volume >= 0.6) return '579';
  if (volume >= 0.45) return '559';
  return '539';
}

/** Chooses the report the hunter sends you. */
function pickHunterReport() {
  return pick([
    ['5NN', 45],
    ['599', 10],
    ['589', 8],
    ['579', 12],
    ['57N', 5],
    ['569', 6],
    ['559', 9],
    ['55N', 3],
    ['449', 2],
  ]);
}

/**
 * Chooses where, if anywhere, a caller uses your name.
 *
 * About one caller in three knows it, which is often enough to practice on.
 */
function pickNameUse() {
  return pick([
    ['none', 65],
    ['exchange', 20],
    ['signoff', 10],
    ['both', 5],
  ]);
}

/**
 * Chooses how both operators word one contact.
 *
 * The choices are made once per caller, so a repeated exchange stays the same.
 *
 * @param {Object} yourStation - Your station; without a name, nobody uses it.
 * @param {Object} station - The calling station.
 * @param {Date} [now] - The current local time.
 * @returns {Object} The wording used by the POTA message functions.
 */
export function createPotaPhrases(yourStation, station, now = new Date()) {
  const greeting = greetingForHour(now.getHours());
  const hunterReport = pickHunterReport();
  const hunterState = station.state || '';
  const yourName = (yourStation.name ?? '').toUpperCase();
  const nameUse = yourName ? pickNameUse() : 'none';
  const usesNameInExchange = nameUse === 'exchange' || nameUse === 'both';
  const usesNameInSignoff = nameUse === 'signoff' || nameUse === 'both';

  return {
    yourExchange: compose(
      pick([
        [greeting, 60],
        ['', 40],
      ]),
      'UR',
      reportForVolume(station.volume),
      '<BK>'
    ),
    theirExchange: compose(
      '<BK>',
      pick([
        ['', 45],
        ['R', 20],
        ['RR', 15],
        ['TU', 20],
      ]),
      // A name follows a greeting: GM HENRY
      usesNameInExchange
        ? `${greeting} ${yourName}`
        : pick([
            [greeting, 45],
            ['', 55],
          ]),
      pick([
        ['UR', 75],
        ['', 25],
      ]),
      hunterReport,
      pick([
        ['', 65],
        [hunterReport, 35],
      ]),
      hunterState,
      pick([
        [hunterState, 65],
        ['', 35],
      ]),
      pick([
        ['', 65],
        ['TU', 35],
      ]),
      '<BK>'
    ),
    yourThanks: pick([
      ['TU', 60],
      ['R TU', 15],
      ['FB TU', 15],
      ['TNX', 10],
    ]),
    yourFarewell: pick([
      ['73 EE', 55],
      ['73 E E', 25],
      ['GL 73 EE', 20],
    ]),
    theirSignoff: usesNameInSignoff
      ? pick([
          [`TU ${yourName} EE`, 40],
          [`73 ${yourName} EE`, 30],
          [`TU ${yourName} 73 EE`, 30],
        ])
      : pick([
          ['EE', 40],
          ['E E', 20],
          ['TU EE', 15],
          ['73 EE', 15],
          ['GL 73 EE', 5],
          ['72 EE', 5],
        ]),
  };
}

/**
 * Builds your sign-off, naming the state you copied as POTA operators often do.
 *
 * @param {Object} phrases - Wording from `createPotaPhrases`.
 * @param {string} copiedState - What you typed in the State field.
 * @returns {string} The message to send.
 */
export function composePotaSignoff(phrases, copiedState) {
  return compose('<BK>', phrases.yourThanks, copiedState, phrases.yourFarewell);
}
