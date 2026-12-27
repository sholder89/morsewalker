import {
  audioContext,
  createMorsePlayer,
  getAudioLock,
  updateAudioLock,
  isBackgroundStaticPlaying,
  createBackgroundStatic,
  stopAllAudio,
} from '../audio.js';
import { clearAllInvalidStates, getInputs } from '../inputs.js';
import {
  compareStrings,
  respondWithAllStations,
  addStations,
  addTableRow,
  clearTable,
  updateActiveStations,
  printStation,
} from '../util.js';
import { getYourStation, getCallingStation } from '../stationGenerator.js';
import { updateStaticIntensity } from '../audio.js';
import { modeIds, modeLogicConfig } from '../modes/index.js';
import { applyModeSettings } from '../modes/view.js';
import { compareExtraInfo } from '../results/scoring.js';
import { downloadResultsCsv } from '../results/export.js';
import {
  syncSettingsControls,
  wireSettingsControls,
} from '../settings/controls.js';
import {
  resetSettingsGroup,
  safeGetItem,
  safeRemoveItem,
  safeSetItem,
  wireSettingsStorage,
} from '../settings/storage.js';
import { hasGivenUp, recordUnansweredCall } from '../stations/patience.js';
import { resolveFill, selectFillComponents } from './fills.js';
import { applyCutNumbers } from './message-format.js';
import { showRejectedSetting, wirePhoneScreen } from './phone-screen.js';
import { wireQuickKeys } from './quick-keys.js';
import { setAgnButtonEnabled, setResponseFeedback } from './view.js';
import { resumeAllAudio } from '../audio/lifecycle.js';
import { wireAudioStatus } from './audio-status.js';
import { wireAudioActivation } from './audio-activation.js';

/**
 * Application state variables.
 *
 * - `currentMode`: Tracks the currently selected mode (e.g., single, multi-station).
 * - `inputs`: Stores the user-provided inputs retrieved from the form.
 * - `currentStations`: An array of stations currently active in multi-station mode.
 * - `currentStation`: The single active station in single mode.
 * - `activeStationIndex`: Tracks the index of the current active station in multi-station mode.
 * - `readyForTU`: Boolean indicating if the "TU" step is ready to proceed.
 * - `currentStationAttempts`: Counter for the number of attempts with the current station.
 * - `currentStationStartTime`: Timestamp for when the current station interaction started.
 * - `totalContacts`: Counter for the total number of completed contacts.
 * - `yourStation`: Stores the user's station configuration.
 * - `lastRespondingStations`: An array of stations that last responded to the user's call.
 * - `currentExchangeAgnCounts`: Per-component AGN requests for the selected QSO.
 * - `farnsworthLowerBy`: The amount to increase the Farnsworth spacing when using QRS.
 */
let currentMode;
let inputs = null;
let currentStations = [];
let currentStation = null;
let activeStationIndex = null;
let readyForTU = false; // This means that the last send was a perfect match
let currentStationAttempts = 0;
let currentStationStartTime = null;
let totalContacts = 0;
let yourStation = null;
let lastRespondingStations = null;
let currentExchangeAgnCounts = {};
let lastFocusedInfoFieldId = null;
const farnsworthLowerBy = 6;

/**
 * Event listener setup.
 *
 * - Adds click and change event listeners to UI elements like buttons and checkboxes.
 * - Configures interactions for elements such as the CQ button, mode selection radios, and input fields.
 * - Includes special handling for QSB and Farnsworth UI components to dynamically enable/disable related inputs.
 */
document.addEventListener('DOMContentLoaded', () => {
  // UI elements
  const cqButton = document.getElementById('cqButton');
  const responseField = document.getElementById('responseField');
  const infoField = document.getElementById('infoField');
  const infoField2 = document.getElementById('infoField2');
  const sendButton = document.getElementById('sendButton');
  const agnButton = document.getElementById('agnButton');
  const tuButton = document.getElementById('tuButton');
  const resetButton = document.getElementById('resetButton');
  const stopButton = document.getElementById('stopButton');
  const modeRadios = document.querySelectorAll('input[name="mode"]');
  const yourCallsign = document.getElementById('yourCallsign');
  const yourName = document.getElementById('yourName');
  const yourState = document.getElementById('yourState');
  const yourFieldDayClass = document.getElementById('yourFieldDayClass');
  const yourFieldDaySection = document.getElementById('yourFieldDaySection');
  const yourSpeed = document.getElementById('yourSpeed');
  const yourSidetone = document.getElementById('yourSidetone');
  const yourVolume = document.getElementById('yourVolume');

  // Event Listeners
  wireAudioActivation();
  wireAudioStatus();
  sendButton.addEventListener('click', send);
  agnButton.addEventListener('click', () => requestFill());
  tuButton.addEventListener('click', tu);
  resetButton.addEventListener('click', reset);
  stopButton.addEventListener('click', stop);
  document.getElementById('exportCsvButton').addEventListener('click', () => {
    downloadResultsCsv(currentMode);
  });
  modeRadios.forEach((radio) => {
    radio.addEventListener('change', changeMode);
  });

  function updateResponsiveButtons() {
    const responsiveButtons = document.querySelectorAll('.btn-responsive');
    responsiveButtons.forEach((button) => {
      if (window.innerWidth < 576) {
        button.classList.add('btn-sm');
      } else {
        button.classList.remove('btn-sm');
      }
    });
  }

  // Run on initial load
  updateResponsiveButtons();
  // Run on every window resize
  window.addEventListener('resize', updateResponsiveButtons);

  // Add hotkey for CQ (Ctrl + Shift + C)
  // Add an event listener for keydown events
  document.addEventListener('keydown', (event) => {
    // Check if Ctrl and Shift are pressed and the key is 'C'
    if (event.ctrlKey && event.shiftKey && event.key === 'C') {
      // Prevent default behavior to avoid browser conflicts
      event.preventDefault();

      // Call the CQ function
      cq();
    }
  });

  responseField.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      sendButton.click();
    }
  });
  responseField.addEventListener('input', () => setResponseFeedback());

  [infoField, infoField2].forEach((field) => {
    field.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && tuButton.style.display !== 'none') {
        event.preventDefault();
        const eligibleComponents =
          getEligibleExchangeComponents(getModeConfig());
        if (readyForTU && eligibleComponents.length > 0) {
          requestFill({ focusFirstComponent: true });
        } else {
          tuButton.click();
        }
      }
    });
    field.addEventListener('input', updateAgnButtonAvailability);
    field.addEventListener('focus', () => {
      lastFocusedInfoFieldId = field.id;
    });
  });

  cqButton.addEventListener('click', () => {
    // Focusing Response would scroll away from a setting that needs fixing.
    if (cq()) responseField.focus();
  });

  wireSettingsStorage(
    yourCallsign,
    yourName,
    yourState,
    yourFieldDayClass,
    yourFieldDaySection,
    yourSpeed,
    yourSidetone,
    yourVolume
  );
  wireSettingsControls({
    onRestoreDefaults: (groupId) => {
      resetSettingsGroup(groupId);
      syncSettingsControls();
      if (groupId === 'effects') {
        updateStaticIntensity();
      }
    },
  });

  // Handle QRN intensity changes
  const qrnRadioButtons = document.querySelectorAll('input[name="qrn"]');
  qrnRadioButtons.forEach((radio) => {
    radio.addEventListener('change', updateStaticIntensity);
  });

  // Restore a registered mode or recover from stale storage in Single mode
  const storedMode = safeGetItem('mode');
  currentMode = modeIds.includes(storedMode) ? storedMode : 'single';
  if (storedMode !== null && storedMode !== currentMode) {
    safeRemoveItem('mode');
  }

  modeRadios.forEach((radio) => {
    radio.checked = radio.value === currentMode;
  });

  wireQuickKeys({ onSend: transmit });
  wirePhoneScreen({
    getStep: getPracticeStep,
    getContactCount: () => totalContacts,
  });

  // Reset state to ensure no leftover stations when loading
  resetGameState();

  // Apply mode settings now that currentMode matches the selected radio.
  applyModeSettings(currentMode);
});

/**
 * Names what the operator does next. Phones show only that button.
 *
 * @returns {'cq'|'send'|'tu'} The next step.
 */
function getPracticeStep() {
  const responseField = document.getElementById('responseField');
  // Going back to the call after the exchange means correcting it.
  if (readyForTU && document.activeElement !== responseField) return 'tu';

  // With nobody left to answer, only a new CQ or QRZ helps.
  if (currentStations.length === 0 && currentStation === null) {
    return isQrz(responseField.value) ? 'send' : 'cq';
  }

  const isWaitingForCall = document.getElementById('cqButton').disabled;
  return responseField.value.trim() !== '' || isWaitingForCall ? 'send' : 'cq';
}

/**
 * Recognizes "who is calling me?", which invites callers as a CQ does.
 *
 * @param {string} text - What the operator typed.
 * @returns {boolean} True for `QRZ` and `QRZ?`.
 */
function isQrz(text) {
  return /^QRZ\??$/i.test(text.trim());
}

/**
 * Retrieves the logic configuration for the current mode.
 *
 * Returns the object containing mode-specific logic and rules, such as
 * message templates and exchange formats, based on the selected mode.
 *
 * @returns {Object} The configuration object for the current mode.
 */
function getModeConfig() {
  return modeLogicConfig[currentMode];
}

/**
 * Initializes zeroed AGN counts for a newly selected exchange.
 *
 * @param {Object} modeConfig - The current mode's logic configuration.
 */
function initializeExchangeAgnCounts(modeConfig) {
  currentExchangeAgnCounts = Object.fromEntries(
    modeConfig.exchangeComponents.map(({ id }) => [id, 0])
  );
}

/**
 * Clears all AGN counts outside an active selected exchange.
 */
function clearExchangeAgnCounts() {
  currentExchangeAgnCounts = {};
}

/**
 * Records one AGN request for every component replayed by an action.
 *
 * @param {Object[]} components - The exchange components that were replayed.
 */
function recordExchangeAgn(components) {
  components.forEach(({ id }) => {
    currentExchangeAgnCounts[id] = (currentExchangeAgnCounts[id] || 0) + 1;
  });
}

/**
 * Reads the AGN count associated with one mode-specific input.
 *
 * @param {Object} modeConfig - The current mode's logic configuration.
 * @param {string} inputId - The mode-specific input id.
 * @returns {number} The number of accepted fill requests.
 */
function getExchangeAgnCount(modeConfig, inputId) {
  const component = modeConfig.exchangeComponents.find(
    (candidate) => candidate.inputId === inputId
  );

  return component ? currentExchangeAgnCounts[component.id] || 0 : 0;
}

/**
 * Reads the current values for the mode's ordered exchange components.
 *
 * @param {Object} modeConfig - The current mode's logic configuration.
 * @returns {Object<string, string>} Field values keyed by input id.
 */
function getExchangeFieldValues(modeConfig) {
  return Object.fromEntries(
    modeConfig.exchangeComponents.map(({ inputId }) => [
      inputId,
      document.getElementById(inputId).value,
    ])
  );
}

/**
 * Selects requested exchange components available from the selected station.
 *
 * @param {Object} modeConfig - The current mode's logic configuration.
 * @returns {Object[]} Eligible components in mode order.
 */
function getEligibleExchangeComponents(modeConfig) {
  return selectFillComponents(
    modeConfig.exchangeComponents,
    getExchangeFieldValues(modeConfig),
    currentStations[activeStationIndex]
  );
}

/**
 * Synchronizes AGN availability with QSO phase and exchange field contents.
 */
function updateAgnButtonAvailability() {
  const modeConfig = getModeConfig();
  const eligibleComponents = getEligibleExchangeComponents(modeConfig);

  setAgnButtonEnabled(readyForTU && eligibleComponents.length > 0);
}

/**
 * Focuses an explicit mode-specific field or restores the most recently used one.
 *
 * @param {string|null} inputId - An explicit field to focus.
 */
function restoreInfoFieldFocus(inputId = lastFocusedInfoFieldId) {
  if (inputId) {
    document.getElementById(inputId).focus();
  }
}

/**
 * Requests the missing or uncertain components for the selected station.
 *
 * @param {Object} options - Focus behavior for the completed request.
 * @param {boolean} options.focusFirstComponent - Focus the first repeated field.
 */
function requestFill({ focusFirstComponent = false } = {}) {
  if (getAudioLock()) {
    restoreInfoFieldFocus();
    return;
  }

  const modeConfig = getModeConfig();
  const selectedStation = currentStations[activeStationIndex];
  if (!readyForTU || !selectedStation) {
    updateAgnButtonAvailability();
    restoreInfoFieldFocus();
    return;
  }

  const fill = resolveFill(
    modeConfig.exchangeComponents,
    getExchangeFieldValues(modeConfig),
    selectedStation
  );
  if (!fill) {
    updateAgnButtonAvailability();
    restoreInfoFieldFocus();
    return;
  }

  console.log(`--> Sending "${fill.request}"`);
  setResponseFeedback();

  const yourResponseTimer = yourStation.player.playSentence(fill.request);
  updateAudioLock(yourResponseTimer);

  const response = applyCutNumbers(fill.response, inputs);
  if (response) {
    const theirResponseTimer = selectedStation.player.playSentence(
      response,
      yourResponseTimer + 0.5
    );
    updateAudioLock(theirResponseTimer);
    lastRespondingStations = [selectedStation];
  }

  recordExchangeAgn(fill.components);
  currentStationAttempts++;
  updateAgnButtonAvailability();
  restoreInfoFieldFocus(
    focusFirstComponent ? fill.components[0].inputId : lastFocusedInfoFieldId
  );
}

/**
 * Resets the game state and clears all UI elements.
 *
 * Resets variables related to stations, attempts, and contacts. Clears the results
 * table, disables the CQ button, stops all audio, and reinitializes the response field.
 */
function resetGameState() {
  currentStations = [];
  currentStation = null;
  activeStationIndex = null;
  readyForTU = false;
  currentStationAttempts = 0;
  currentStationStartTime = null;
  totalContacts = 0;
  lastRespondingStations = null;
  clearExchangeAgnCounts();
  lastFocusedInfoFieldId = null;
  setResponseFeedback();

  updateActiveStations(0);
  clearTable('resultsTable');
  document.getElementById('responseField').value = '';
  document.getElementById('infoField').value = '';
  document.getElementById('infoField2').value = '';
  document.getElementById('cqButton').disabled = false;
  updateAgnButtonAvailability();
  stopAllAudio();
  updateAudioLock(0);
}

/**
 * Handles changes to the operating mode.
 *
 * Updates the `currentMode` variable, attempts to save the new mode to local storage,
 * resets the game state, clears invalid states, and applies the new mode's settings.
 */
function changeMode() {
  const selectedMode = document.querySelector(
    'input[name="mode"]:checked'
  ).value;
  currentMode = selectedMode;
  safeSetItem('mode', currentMode);
  resetGameState();
  clearAllInvalidStates();
  applyModeSettings(currentMode);
}

/**
 * Handles the "CQ" button click to call stations.
 *
 * - In multi-station modes, calling CQ adds more stations if enabled.
 * - In single mode, calling CQ fetches a new station if none is active.
 * - Plays the CQ message using the user's station configuration.
 *
 * @param {string} [message] - What to send instead of the mode's CQ.
 * @returns {boolean} False when a setting has to be fixed first.
 */
function cq(message) {
  // The keyboard shortcut calls CQ directly, without the button's events.
  resumeAllAudio();
  if (getAudioLock()) return true;

  const modeConfig = getModeConfig();
  const cqButton = document.getElementById('cqButton');

  if (!modeConfig.showTuStep && currentStation !== null) {
    return true;
  }

  // Keep the active settings snapshot when validation rejects a new CQ.
  const candidateInputs = getInputs();
  if (candidateInputs === null) {
    showRejectedSetting();
    return false;
  }
  inputs = candidateInputs;
  setResponseFeedback();

  // Exclude pre-CQ idle time from the first pileup contact.
  if (modeConfig.showTuStep && currentStationStartTime === null) {
    currentStationStartTime = audioContext.currentTime;
  }

  let backgroundStaticDelay = 0;
  if (!isBackgroundStaticPlaying()) {
    createBackgroundStatic();
    backgroundStaticDelay = 2;
  }

  yourStation = getYourStation(inputs);
  yourStation.player = createMorsePlayer(yourStation);

  let cqMsg = message ?? modeConfig.cqMessage(yourStation, null, null);
  let yourResponseTimer = yourStation.player.playSentence(
    cqMsg,
    audioContext.currentTime + backgroundStaticDelay
  );
  updateAudioLock(yourResponseTimer);

  if (modeConfig.showTuStep) {
    // Contest-like modes: CQ adds more stations
    dropImpatientCallers(currentStations);
    addStations(currentStations, inputs);
    callFromPileup(currentStations, yourResponseTimer);
  } else {
    // Single mode: Just get one station
    cqButton.disabled = true;
    nextSingleStation(yourResponseTimer);
  }
  return true;
}

/**
 * Sends whatever is typed in the Response field.
 */
function send() {
  transmit(document.getElementById('responseField').value);
}

/**
 * Sends the user's response to a station or stations.
 *
 * Matches the user's input against active stations, handles repeat requests, and
 * processes partial or perfect matches. Plays responses and exchanges based on the
 * mode's configuration. Adjusts the game state for each scenario.
 *
 * @param {string} text - The callsign, partial callsign, or request to send.
 */
function transmit(text) {
  if (getAudioLock()) return;
  const modeConfig = getModeConfig();
  const infoField = document.getElementById('infoField');
  const infoField2 = document.getElementById('infoField2');

  let responseFieldText = text.trim().toUpperCase();

  // Prevent sending if responseField text box is empty
  if (responseFieldText === '') {
    // If the response field is empty and there are no active stations, call CQ
    if (currentStations.length === 0) {
      cq();
    }
    return;
  }

  if (responseFieldText === 'NIL') {
    dismissCaller();
    return;
  }

  console.log(`--> Sending "${responseFieldText}"`);

  // In Single mode, a caller who is already there just repeats, as for `?`.
  if (isQrz(responseFieldText) && currentStation === null) {
    if (currentStations.length > 0) currentStationAttempts++;
    // Clear the field for the call that comes back.
    if (cq(responseFieldText)) {
      document.getElementById('responseField').value = '';
    }
    return;
  }

  if (modeConfig.showTuStep) {
    // Multi-station scenario
    if (currentStations.length === 0) return;
    setResponseFeedback();

    let yourResponseTimer = yourStation.player.playSentence(responseFieldText);
    updateAudioLock(yourResponseTimer);

    // Handling repeats
    if (
      responseFieldText === '?' ||
      responseFieldText === 'AGN' ||
      responseFieldText === 'AGN?'
    ) {
      dropImpatientCallers(currentStations);
      if (currentStations.length < inputs.minStations) {
        addStations(currentStations, inputs);
      }
      callFromPileup(currentStations, yourResponseTimer);
      currentStationAttempts++;
      return;
    }

    // Handle QRS
    if (responseFieldText === 'QRS') {
      // For each lastRespondingStations,
      // if Farensworth is already enabled, lower it by farnsworthLowerBy, but not less than 5
      lastRespondingStations.forEach((stn) => {
        if (stn.enableFarnsworth) {
          stn.farnsworthSpeed = Math.max(
            5,
            stn.farnsworthSpeed - farnsworthLowerBy
          );
        } else {
          stn.enableFarnsworth = true;
          stn.farnsworthSpeed = Math.max(5, stn.wpm - farnsworthLowerBy);
        }
      });

      respondWithAllStations(lastRespondingStations, yourResponseTimer, inputs);
      currentStationAttempts++;
      return;
    }

    let results = currentStations.map((stn) =>
      compareStrings(stn.callsign, responseFieldText.replace('?', ''))
    );
    let hasQuestionMark = responseFieldText.includes('?');

    if (results.includes('perfect')) {
      let matchIndex = results.indexOf('perfect');
      if (hasQuestionMark) {
        // Perfect match but user unsure
        let theirResponseTimer = currentStations[
          matchIndex
        ].player.playSentence('RR', yourResponseTimer + 0.25);
        updateAudioLock(theirResponseTimer);
        lastRespondingStations = [currentStations[matchIndex]];
        currentStationAttempts++;
        return;
      } else {
        // Perfect confirmed match
        if (inputs.varyExchanges && modeConfig.createPhrases) {
          currentStations[matchIndex].phrases ??= modeConfig.createPhrases(
            yourStation,
            currentStations[matchIndex]
          );
        }
        let yourExchange, theirExchange;
        yourExchange =
          ' ' +
          modeConfig.yourExchange(
            yourStation,
            currentStations[matchIndex],
            null
          );
        theirExchange = modeConfig.theirExchange(
          yourStation,
          currentStations[matchIndex],
          null
        );

        yourExchange = applyCutNumbers(yourExchange, inputs);
        theirExchange = applyCutNumbers(theirExchange, inputs);

        let yourResponseTimer2 = yourStation.player.playSentence(
          yourExchange,
          yourResponseTimer
        );
        updateAudioLock(yourResponseTimer2);
        let theirResponseTimer = currentStations[
          matchIndex
        ].player.playSentence(theirExchange, yourResponseTimer2 + 0.5);
        updateAudioLock(theirResponseTimer);
        currentStationAttempts++;

        // Preserve fills already requested for this unfinished contact.
        if (!readyForTU || activeStationIndex !== matchIndex) {
          initializeExchangeAgnCounts(modeConfig);
        }
        readyForTU = true;
        activeStationIndex = matchIndex;
        lastRespondingStations = [currentStations[matchIndex]];
        updateAgnButtonAvailability();

        if (modeConfig.requiresInfoField) {
          infoField.focus();
        }
        return;
      }
    }

    if (results.includes('partial')) {
      // Partial matches: repeat them
      let partialMatchStations = currentStations.filter(
        (_, index) => results[index] === 'partial'
      );
      if (partialMatchStations.length === 1) {
        // Singling out a caller counts as answering, so it keeps waiting.
        respondWithAllStations(partialMatchStations, yourResponseTimer, inputs);
        lastRespondingStations = partialMatchStations;
      } else {
        dropImpatientCallers(partialMatchStations);
        callFromPileup(
          partialMatchStations.filter((stn) => currentStations.includes(stn)),
          yourResponseTimer
        );
      }
      currentStationAttempts++;
      return;
    }

    // No matches at all
    currentStationAttempts++;
  } else {
    // Single mode
    if (currentStation === null) return;
    setResponseFeedback();

    let yourResponseTimer = yourStation.player.playSentence(responseFieldText);
    updateAudioLock(yourResponseTimer);

    if (
      responseFieldText === '?' ||
      responseFieldText === 'AGN' ||
      responseFieldText === 'AGN?' ||
      isQrz(responseFieldText)
    ) {
      let theirResponseTimer = currentStation.player.playSentence(
        currentStation.callsign,
        yourResponseTimer + Math.random() + 0.25
      );
      updateAudioLock(theirResponseTimer);
      currentStationAttempts++;
      return;
    }

    if (responseFieldText === 'QRS') {
      // If Farensworth is already enabled, lower it by farnsworthLowerBy, but not less than 5
      if (currentStation.enableFarnsworth) {
        currentStation.farnsworthSpeed = Math.max(
          5,
          currentStation.farnsworthSpeed - farnsworthLowerBy
        );
      } else {
        currentStation.enableFarnsworth = true;
        currentStation.farnsworthSpeed = Math.max(
          5,
          currentStation.wpm - farnsworthLowerBy
        );
      }
      // Create a new player
      currentStation.player = createMorsePlayer(currentStation);
      let theirResponseTimer = currentStation.player.playSentence(
        currentStation.callsign,
        yourResponseTimer + Math.random() + 0.25
      );
      updateAudioLock(theirResponseTimer);
      currentStationAttempts++;
      return;
    }

    let compareResult = compareStrings(
      currentStation.callsign,
      responseFieldText.replace('?', '')
    );

    if (compareResult === 'perfect') {
      currentStationAttempts++;

      if (responseFieldText.includes('?')) {
        let theirResponseTimer = currentStation.player.playSentence(
          'RR',
          yourResponseTimer + 1
        );
        updateAudioLock(theirResponseTimer);
        return;
      }

      // Perfect match confirmed in single mode
      let yourExchange =
        ' ' + modeConfig.yourExchange(yourStation, currentStation, null);
      let theirExchange = modeConfig.theirExchange(
        yourStation,
        currentStation,
        null
      );

      let yourResponseTimer2 = yourStation.player.playSentence(
        yourExchange,
        yourResponseTimer
      );
      updateAudioLock(yourResponseTimer2);
      let theirResponseTimer = currentStation.player.playSentence(
        theirExchange,
        yourResponseTimer2 + 0.5
      );
      updateAudioLock(theirResponseTimer);
      let yourSignoff = modeConfig.yourSignoff(
        yourStation,
        currentStation,
        null
      );
      let yourResponseTimer3 = yourStation.player.playSentence(
        yourSignoff,
        theirResponseTimer + 0.5
      );
      updateAudioLock(yourResponseTimer3);
      let theirSignoff = modeConfig.theirSignoff(
        yourStation,
        currentStation,
        null
      );
      let theirResponseTimer2 = currentStation.player.playSentence(
        theirSignoff,
        yourResponseTimer3 + 0.5
      );
      updateAudioLock(theirResponseTimer2);

      totalContacts++;
      const wpmString =
        `${currentStation.wpm}` +
        (currentStation.enableFarnsworth
          ? ` / ${currentStation.farnsworthSpeed}`
          : '');
      addTableRow(
        'resultsTable',
        totalContacts,
        currentStation.callsign,
        wpmString,
        currentStationAttempts,
        audioContext.currentTime - currentStationStartTime,
        '' // No additional info in single mode
      );

      nextSingleStation(theirResponseTimer2);
      return;
    } else if (compareResult === 'partial') {
      currentStationAttempts++;
      let theirResponseTimer = currentStation.player.playSentence(
        currentStation.callsign,
        yourResponseTimer + Math.random() + 0.25
      );
      updateAudioLock(theirResponseTimer);
      return;
    }

    // No match in single mode
    currentStationAttempts++;
    let theirResponseTimer = currentStation.player.playSentence(
      currentStation.callsign,
      yourResponseTimer + Math.random() + 0.25
    );
    updateAudioLock(theirResponseTimer);
  }
}

/**
 * Finalizes a QSO (contact) in multi-station modes.
 *
 * Compares the user's input in extra info fields against the current station's
 * attributes. Logs results, updates the UI, and optionally fetches new stations.
 * Plays the user's and station's sign-off messages.
 */
function tu() {
  if (getAudioLock()) return;
  const modeConfig = getModeConfig();
  if (!modeConfig.showTuStep || !readyForTU) return;
  setResponseFeedback();

  const infoField = document.getElementById('infoField');
  const infoField2 = document.getElementById('infoField2');
  let infoValue1 = infoField.value.trim();
  let infoValue2 = infoField2.value.trim();

  let currentStation = currentStations[activeStationIndex];
  totalContacts++;

  // Compare both fields if required
  let extraInfo = '';
  extraInfo += compareExtraInfo(
    modeConfig.extraInfoFieldKey,
    infoValue1,
    currentStation,
    getExchangeAgnCount(modeConfig, 'infoField')
  );
  if (modeConfig.requiresInfoField2 && modeConfig.extraInfoFieldKey2) {
    if (extraInfo.length > 0) extraInfo += ' / ';
    extraInfo += compareExtraInfo(
      modeConfig.extraInfoFieldKey2,
      infoValue2,
      currentStation,
      getExchangeAgnCount(modeConfig, 'infoField2')
    );
  }

  let arbitrary = modeConfig.signoffArg({ infoValue1, infoValue2 });

  let yourSignoffMessage = modeConfig.yourSignoff(
    yourStation,
    currentStation,
    arbitrary
  );

  let yourResponseTimer = yourStation.player.playSentence(
    yourSignoffMessage,
    audioContext.currentTime + 0.5
  );
  updateAudioLock(yourResponseTimer);

  let responseTimerToUse = yourResponseTimer; // fallback timer

  if (typeof modeConfig.theirSignoff === 'function') {
    // Call theirSignoff only if it returns a non-empty string
    let theirSignoffMessage = modeConfig.theirSignoff(
      yourStation,
      currentStation,
      null
    );
    let theirResponseTimer = currentStation.player.playSentence(
      theirSignoffMessage,
      yourResponseTimer + 0.5
    );
    updateAudioLock(theirResponseTimer);
    responseTimerToUse = theirResponseTimer;
  } else {
    // No theirSignoff defined or it's null.
    // The QSO ends here after yourSignoff.
  }

  const wpmString =
    `${currentStation.wpm}` +
    (currentStation.enableFarnsworth
      ? ` / ${currentStation.farnsworthSpeed}`
      : '');

  // Add the QSO result to the table
  addTableRow(
    'resultsTable',
    totalContacts,
    currentStation.callsign,
    wpmString,
    currentStationAttempts,
    audioContext.currentTime - currentStationStartTime,
    extraInfo
  );

  continuePileup([currentStation], responseTimerToUse);
}

/**
 * Plays callsigns from unanswered callers, using up some of their patience.
 *
 * @param {Object[]} stations - The callers sending their callsigns.
 * @param {number} responseEndTime - When the operator's transmission ends.
 */
function callFromPileup(stations, responseEndTime) {
  stations.forEach((station) =>
    recordUnansweredCall(station, audioContext.currentTime)
  );
  respondWithAllStations(stations, responseEndTime, inputs);
  lastRespondingStations = [...stations];
}

/**
 * Removes callers who have run out of patience and reveals who they were.
 *
 * The caller selected for an exchange never leaves.
 *
 * @param {Object[]} stations - The callers who would otherwise call again.
 */
function dropImpatientCallers(stations) {
  const selectedStation = currentStations[activeStationIndex];
  const departed = stations.filter(
    (station) => station !== selectedStation && hasGivenUp(station)
  );
  if (departed.length === 0) return;

  departed.forEach((station) =>
    addUnworkedRow(
      station,
      station.unansweredCalls,
      audioContext.currentTime - station.firstCallTime
    )
  );
  removeCallers(departed);
  activeStationIndex = selectedStation
    ? currentStations.indexOf(selectedStation)
    : null;

  setResponseFeedback(
    `${formatCallsigns(departed)} gave up.` +
      (currentStations.length === 0 ? ' Call CQ for more callers.' : '')
  );
}

/**
 * Removes callers from the active pileup and updates the displayed count.
 *
 * @param {Object[]} stations - The callers to remove.
 */
function removeCallers(stations) {
  currentStations = currentStations.filter(
    (station) => !stations.includes(station)
  );
  updateActiveStations(currentStations.length);
}

/**
 * Lists callsigns for a feedback message.
 *
 * @param {Object[]} stations - The stations to name.
 * @returns {string} Callsigns separated by commas.
 */
function formatCallsigns(stations) {
  return stations.map(({ callsign }) => callsign).join(', ');
}

/**
 * Adds a NIL result for a caller who left without a completed contact.
 *
 * @param {Object} station - The caller who was not worked.
 * @param {number} attempts - The number of attempts to record.
 * @param {number} totalTime - Seconds spent on the caller.
 */
function addUnworkedRow(station, attempts, totalTime) {
  const wpmString =
    `${station.wpm}` +
    (station.enableFarnsworth ? ` / ${station.farnsworthSpeed}` : '');
  addTableRow(
    'resultsTable',
    'NIL',
    station.callsign,
    wpmString,
    attempts,
    totalTime,
    getModeConfig().showTuStep ? '-' : null
  );
}

/**
 * Removes finished callers and resumes the usual pileup after TU or NIL.
 *
 * @param {Object[]} finishedStations - The callers to remove from the pileup.
 * @param {number} responseEndTime - When the operator's final transmission ends.
 */
function continuePileup(finishedStations, responseEndTime) {
  removeCallers(finishedStations);
  activeStationIndex = null;
  currentStationAttempts = 0;
  readyForTU = false;
  clearExchangeAgnCounts();

  const responseField = document.getElementById('responseField');
  responseField.value = '';
  document.getElementById('infoField').value = '';
  document.getElementById('infoField2').value = '';
  lastFocusedInfoFieldId = null;
  updateAgnButtonAvailability();
  responseField.focus();

  dropImpatientCallers(currentStations);

  // Replenish the minimum pileup, retaining the usual chance of more callers.
  if (Math.random() < 0.4 || currentStations.length < inputs.minStations) {
    addStations(currentStations, inputs);
  }

  callFromPileup(currentStations, responseEndTime);
  currentStationStartTime = audioContext.currentTime;
}

/** Dismiss everyone who just answered without recording a completed contact. */
function dismissCaller() {
  const modeConfig = getModeConfig();
  const respondingStations = modeConfig.showTuStep
    ? [...new Set(lastRespondingStations ?? [])].filter((station) =>
        currentStations.includes(station)
      )
    : currentStation
      ? [currentStation]
      : [];

  if (respondingStations.length === 0) {
    setResponseFeedback('No caller to dismiss. Call CQ first.');
    document.getElementById('responseField').focus();
    return;
  }

  setResponseFeedback();
  console.log('--> Sending "NIL"');
  const responseEndTime = yourStation.player.playSentence('NIL');
  updateAudioLock(responseEndTime);

  respondingStations.forEach((station) =>
    addUnworkedRow(
      station,
      currentStationAttempts,
      audioContext.currentTime - currentStationStartTime
    )
  );

  if (modeConfig.showTuStep) {
    continuePileup(respondingStations, responseEndTime);
  } else {
    nextSingleStation(responseEndTime);
  }
}

/**
 * Fetches and sets up a new station in single mode after a completed QSO.
 *
 * Creates a new station object, initializes it with a Morse player, and plays
 * the station's callsign. Updates the game state and refocuses on the response field.
 *
 * @param {number} responseStartTime - The time at which the next station interaction begins.
 */
function nextSingleStation(responseStartTime) {
  const modeConfig = getModeConfig();
  const responseField = document.getElementById('responseField');
  const cqButton = document.getElementById('cqButton');

  let callingStation = getCallingStation(inputs);
  printStation(callingStation);
  currentStation = callingStation;
  currentStationAttempts = 0;
  updateActiveStations(1);

  callingStation.player = createMorsePlayer(callingStation);
  let theirResponseTimer = callingStation.player.playSentence(
    callingStation.callsign,
    responseStartTime + Math.random() + 1
  );
  updateAudioLock(theirResponseTimer);

  currentStationStartTime = theirResponseTimer;
  responseField.value = '';
  responseField.focus();

  cqButton.disabled = !modeConfig.showTuStep && currentStation !== null;
}

/**
 * Stops playback and discards unfinished contacts in every mode.
 *
 * Clears callers, exchange state, and references to stopped players while
 * preserving completed results, contact numbering, and form settings.
 * Enables CQ to start fresh with newly validated settings.
 */
function stop() {
  stopAllAudio();

  currentStation = null;
  currentStations = [];
  activeStationIndex = null;
  readyForTU = false;
  currentStationAttempts = 0;
  currentStationStartTime = null;
  yourStation = null;
  lastRespondingStations = null;
  clearExchangeAgnCounts();
  lastFocusedInfoFieldId = null;
  setResponseFeedback();

  document.getElementById('responseField').value = '';
  document.getElementById('infoField').value = '';
  document.getElementById('infoField2').value = '';
  updateActiveStations(0);
  updateAgnButtonAvailability();

  const cqButton = document.getElementById('cqButton');
  cqButton.disabled = false;
}

/**
 * Performs a full reset of the application.
 *
 * Clears the results table, resets all variables, stops audio playback,
 * and focuses on the response field. Adjusts the CQ button based on mode logic.
 */
function reset() {
  clearTable('resultsTable');

  totalContacts = 0;
  currentStation = null;
  currentStationAttempts = 0;
  currentStationStartTime = null;
  currentStations = [];
  lastRespondingStations = null;
  activeStationIndex = null;
  readyForTU = false;
  clearExchangeAgnCounts();

  updateActiveStations(0);
  updateAudioLock(0);
  stopAllAudio();

  const responseField = document.getElementById('responseField');
  const infoField = document.getElementById('infoField');
  const infoField2 = document.getElementById('infoField2');
  responseField.value = '';
  infoField.value = '';
  infoField2.value = '';
  lastFocusedInfoFieldId = null;
  setResponseFeedback();
  updateAgnButtonAvailability();
  responseField.focus();

  const modeConfig = getModeConfig();
  const cqButton = document.getElementById('cqButton');
  cqButton.disabled = false;
}
