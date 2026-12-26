import { isPhoneLayout, showPracticePanel } from './practice-layout.js';

// Smaller changes come from the browser's own bars, not from a keyboard.
const MIN_KEYBOARD_HEIGHT = 120;

/**
 * Keeps the number keys just above a phone's keyboard while you type.
 *
 * iPhones offer no letter keyboard with a number row. Their keyboard also
 * covers the page without resizing it, so the bar follows the visual viewport,
 * which is the part of the page that is still visible.
 */
export function wireNumberBar() {
  const panel = document.getElementById('practicePanel');
  const bar = document.getElementById('numberBar');
  const viewport = window.visualViewport;
  let visibleHeight = viewport?.height;

  const placeBar = () => {
    if (!viewport || !document.body.classList.contains('is-typing')) return;
    const top = viewport.offsetTop + viewport.height - bar.offsetHeight;
    bar.style.transform = `translateY(${Math.round(top)}px)`;
  };

  panel.addEventListener('focusin', (event) => {
    if (!event.target.matches('input')) return;
    document.body.classList.add('is-typing');
    placeBar();
  });
  panel.addEventListener('focusout', (event) => {
    if (bar.contains(event.relatedTarget)) return;
    document.body.classList.remove('is-typing');
  });

  // Tapping a button would otherwise take the focus and close the keyboard.
  panel.addEventListener('mousedown', (event) => {
    if (isPhoneLayout() && event.target.closest('button:not(#stopButton)')) {
      event.preventDefault();
    }
  });

  viewport?.addEventListener('resize', () => {
    const shrunkBy = visibleHeight - viewport.height;
    visibleHeight = viewport.height;
    placeBar();
    // Safari shows the field, but not the controls around it.
    if (
      shrunkBy >= MIN_KEYBOARD_HEIGHT &&
      document.body.classList.contains('is-typing')
    ) {
      showPracticePanel();
    }
  });
  viewport?.addEventListener('scroll', placeBar);
  window.addEventListener('scroll', placeBar, { passive: true });
}
