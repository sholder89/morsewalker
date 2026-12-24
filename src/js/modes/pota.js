import { composePotaSignoff, createPotaPhrases } from './pota-phrases.js';

/**
 * POTA mode: a pileup where each station sends its state, and your
 * sign-off names the state you just copied. With varied wording enabled, each
 * caller carries its own `phrases`; otherwise the fixed messages are sent.
 *
 * See `./index.js` for the descriptor shape shared by every mode.
 */
export default {
  id: 'pota',
  label: 'POTA',
  ui: {
    showTuButton: true,
    showAgnButton: true,
    showInfoField: true,
    infoFieldPlaceholder: 'State',
    showInfoField2: false,
    infoField2Placeholder: '',
    tableExtraColumn: true,
    extraColumnHeader: 'State',
    resultsHeader: 'POTA Mode Results',
  },
  logic: {
    createPhrases: createPotaPhrases,
    cqMessage: (yourStation, theirStation, arbitrary) =>
      `CQ POTA DE ${yourStation.callsign}`,
    yourExchange: (yourStation, theirStation, arbitrary) =>
      theirStation.phrases?.yourExchange ?? `UR 5NN <BK>`,
    theirExchange: (yourStation, theirStation, arbitrary) =>
      theirStation.phrases?.theirExchange ??
      `<BK> UR 5NN ${theirStation.state} ${theirStation.state} <BK>`,
    yourSignoff: (yourStation, theirStation, arbitrary) =>
      theirStation.phrases
        ? composePotaSignoff(theirStation.phrases, arbitrary)
        : `<BK> TU ${arbitrary} 73 EE`,
    theirSignoff: (yourStation, theirStation, arbitrary) =>
      theirStation.phrases?.theirSignoff ?? `EE`,
    signoffArg: ({ infoValue1 }) => infoValue1,
    exchangeComponents: [
      {
        id: 'state',
        inputId: 'infoField',
        fieldKey: 'state',
        request: 'STATE?',
        reply: (station) => `${station.state} ${station.state}`,
      },
    ],
    requiresInfoField: true,
    requiresInfoField2: false,
    showTuStep: true,
    modeName: 'POTA',
    extraInfoFieldKey: 'state',
    extraInfoFieldKey2: null,
  },
  requiredOperatorFields: [],
};
