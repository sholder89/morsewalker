import { isBackgroundStaticPlaying } from '../audio/background-static.js';

// Parts of these can scroll. Everywhere else, dragging would slide the whole
// screen under the keyboard.
const SCROLL_AREAS = '#resultsSection, #settingsScreen, #audioStatus, .modal';

/** Reports whether the page is using its phone screen. See index.html. */
function isPhone() {
  return document.documentElement.classList.contains('is-phone');
}

/**
 * Brings the first rejected setting into view. On phones, settings have a
 * screen of their own, which has to open first.
 */
export function showRejectedSetting() {
  const field = document.querySelector('.is-invalid');
  if (!field) return;
  if (isPhone()) openSettings();

  const scrollToField = () => {
    const { top, bottom } = field.getBoundingClientRect();
    if (top >= 0 && bottom <= window.innerHeight) return;
    field.scrollIntoView({ block: 'center', behavior: 'instant' });
  };
  const section = field.closest('.accordion-collapse');
  // A section that is still opening has not reached its final height.
  if (section?.classList.contains('collapsing')) {
    section.addEventListener('shown.bs.collapse', scrollToField, {
      once: true,
    });
  } else {
    scrollToField();
  }
}

function openSettings() {
  document.activeElement?.blur();
  document.body.classList.add('is-in-settings');
  document.getElementById('practicePanel').inert = true;
  document.getElementById('resultsSection').inert = true;
}

function closeSettings() {
  document.activeElement?.blur();
  document.body.classList.remove('is-in-settings');
  document.getElementById('practicePanel').inert = false;
  document.getElementById('resultsSection').inert = false;
}

/**
 * Moves the less-used controls out of the way on phones, and back again.
 *
 * The elements move in the document, rather than only on screen, so keyboard
 * and screen-reader order always matches what is visible.
 */
function wirePlacement() {
  const settingsScreen = document.getElementById('settingsScreen');
  const settingsButton = document.getElementById('settingsButton');
  const moves = [
    ['#stopButton', (stop) => settingsButton.before(stop)],
    ['#resetButton', (reset) => resultsBar().append(reset)],
    ['#helpButton', (help) => settingsBar().prepend(help)],
    ['.release-welcome', (welcome) => settingsScreen.append(welcome)],
    ['.app-footer', (footer) => settingsScreen.append(footer)],
  ].map(([selector, move]) => {
    const element = document.querySelector(selector);
    const home = document.createComment(` home of ${selector} `);
    element.before(home);
    return { element, home, move };
  });

  const place = () => {
    for (const { element, home, move } of moves) {
      // The welcome is gone once it has been dismissed.
      if (!element.isConnected) continue;
      if (isPhone()) move(element);
      else home.after(element);
    }
    document.getElementById('responseField').placeholder = isPhone()
      ? 'Callsign'
      : 'Response';
    if (!isPhone()) closeSettings();
  };
  window.addEventListener('phonelayoutchange', place);
  if (isPhone()) place();
}

const resultsBar = () => document.getElementById('resultsBar');
const settingsBar = () => document.getElementById('settingsBar');

/** Offers the modes in the phone's own picker. */
function wireModeSelect() {
  const select = document.getElementById('modeSelect');
  const radios = [...document.querySelectorAll('input[name="mode"]')];
  for (const radio of radios) {
    const name = document.querySelector(`label[for="${radio.id}"]`);
    select.add(
      new window.Option(
        name.textContent.trim(),
        radio.value,
        false,
        radio.checked
      )
    );
    radio.addEventListener('change', () => {
      select.value = radio.value;
    });
  }
  select.addEventListener('change', () => {
    radios.find((radio) => radio.value === select.value).click();
  });
}

/**
 * Fits the screen to what is visible above the keyboard.
 *
 * Phone keyboards cover the page without reliably resizing it, so this follows
 * the visual viewport, which is the part that can be seen.
 */
function wireVisibleArea() {
  const viewport = window.visualViewport;
  if (!viewport) return;

  const fit = () => {
    // Zooming in also shrinks the visible area, but must not squeeze the page.
    if (viewport.scale > 1.01) return;
    const { style } = document.documentElement;
    style.setProperty('--visible-top', `${viewport.offsetTop}px`);
    style.setProperty('--visible-height', `${viewport.height}px`);
    document.body.classList.toggle('is-short', viewport.height < 390);
  };
  fit();
  viewport.addEventListener('resize', fit);
  viewport.addEventListener('scroll', fit);
  // Returning to the page does not always report a new size.
  window.addEventListener('pageshow', fit);

  document.addEventListener(
    'touchmove',
    (event) => {
      if (!isPhone() || !event.cancelable || event.touches.length > 1) return;
      if (!event.target.closest(SCROLL_AREAS)) event.preventDefault();
    },
    { passive: false }
  );
}

/** Keeps the keyboard open from CQ to TU, and shows number keys above it. */
function wireTyping() {
  const panel = document.getElementById('practicePanel');
  panel.addEventListener('focusin', ({ target }) => {
    document.body.classList.toggle('is-typing', target.matches('input'));
  });
  panel.addEventListener('focusout', () => {
    document.body.classList.remove('is-typing');
  });
  // Tapping a button would otherwise take the focus and close the keyboard.
  panel.addEventListener('mousedown', (event) => {
    const button = event.target.closest('button');
    if (isPhone() && button && button.id !== 'stopButton') {
      event.preventDefault();
    }
  });
}

/**
 * Wires the phone screen, which shows one step of a contact at a time.
 *
 * @param {Object} options - Phone screen callbacks.
 * @param {Function} options.getStep - Returns `cq`, `send`, or `tu`.
 * @param {Function} options.getContactCount - Returns the finished contacts.
 */
export function wirePhoneScreen({ getStep, getContactCount }) {
  wirePlacement();
  wireModeSelect();
  wireVisibleArea();
  wireTyping();

  document
    .getElementById('settingsButton')
    .addEventListener('click', openSettings);
  document
    .getElementById('settingsDoneButton')
    .addEventListener('click', closeSettings);
  // The log takes the keyboard's place, so either of these closes the keyboard.
  for (const id of ['logButton', 'resultsSection']) {
    document.getElementById(id).addEventListener('click', () => {
      if (document.body.classList.contains('is-typing')) {
        document.activeElement.blur();
      }
    });
  }

  const showStep = () => {
    const isRunning =
      document.getElementById('activeStations').textContent !== '0' ||
      isBackgroundStaticPlaying();
    document.body.dataset.step = getStep();
    document.body.classList.toggle('is-running', isRunning);
    document.getElementById('contactCount').textContent = getContactCount();
  };
  // Every step starts with one of these. Let its own handlers finish first.
  for (const type of ['click', 'input', 'keydown', 'focusin', 'focusout']) {
    document.addEventListener(type, () => window.setTimeout(showStep));
  }
  showStep();
}
