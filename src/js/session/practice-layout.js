// The second part is a phone held sideways. Keep this in step with style.css.
const PHONE_QUERY =
  '(max-width: 767.98px), (max-height: 500px) and (pointer: coarse)';

/** Reports whether the page is using its phone layout. */
export function isPhoneLayout() {
  return window.matchMedia?.(PHONE_QUERY).matches ?? false;
}

/**
 * Brings the practice controls to the top of a phone screen.
 *
 * This leaves room for them above the on-screen keyboard.
 */
export function showPracticePanel() {
  if (!isPhoneLayout()) return;
  document
    .getElementById('practicePanel')
    .scrollIntoView({ block: 'start', behavior: 'instant' });
}

/**
 * Brings the first rejected setting into view when it is off screen, such as on
 * phones, where the settings sit below the controls.
 */
export function showRejectedSetting() {
  const field = document.querySelector('.is-invalid');
  if (!field) return;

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

/**
 * Puts practice first on phones: the controls, then the results, the settings,
 * and the welcome message. Larger screens show the welcome and settings first.
 *
 * The elements move in the document, rather than only on screen, so keyboard and
 * screen-reader order always matches what is visible.
 *
 * @param {boolean} isPhone - Whether the phone layout applies.
 */
function placeSettings(isPhone) {
  const settings = document.getElementById('settingsAccordion');
  const welcome = document.querySelector('.release-welcome');
  if (isPhone) {
    document.getElementById('resultsTable').after(settings);
    // The welcome is gone once it has been dismissed.
    if (welcome) settings.after(welcome);
  } else {
    document.getElementById('practiceDivider').before(settings);
    if (welcome) document.querySelector('.app-header').append(welcome);
  }
}

/** Closes Your Station once it no longer needs filling in. */
function collapseStationSettings() {
  document
    .getElementById('collapseYourStationSettings')
    .classList.remove('show');
  const toggle = document.querySelector(
    '[data-bs-target="#collapseYourStationSettings"]'
  );
  toggle.classList.add('collapsed');
  toggle.setAttribute('aria-expanded', 'false');
}

/**
 * Applies the layout for the current screen and follows later size changes.
 */
export function wirePracticeLayout() {
  const phone = window.matchMedia?.(PHONE_QUERY);
  if (!phone) return;

  document.getElementById('settingsButton').addEventListener('click', () => {
    document
      .getElementById('settingsAccordion')
      .scrollIntoView({ block: 'start', behavior: 'smooth' });
  });

  placeSettings(phone.matches);
  phone.addEventListener('change', ({ matches }) => placeSettings(matches));

  if (phone.matches && document.getElementById('yourCallsign').value !== '') {
    collapseStationSettings();
  }
}
