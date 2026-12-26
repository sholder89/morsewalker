const TEXT_FIELD_IDS = ['responseField', 'infoField', 'infoField2'];

/**
 * Wires the on-screen number keys and one-tap requests.
 *
 * Phone keyboards hide digits on a second page, which is slow for callsigns.
 *
 * @param {Object} options - Quick key callbacks.
 * @param {Function} options.onSend - Transmits a request such as `QRS`.
 */
export function wireQuickKeys({ onSend }) {
  let targetField = document.getElementById('responseField');

  TEXT_FIELD_IDS.forEach((id) => {
    const field = document.getElementById(id);
    field.addEventListener('focus', () => {
      targetField = field;
    });
  });

  const typeKey = (key) => {
    // A mode change can hide the exchange field that was last in use.
    const isHidden = targetField.style.display === 'none';
    insertText(
      isHidden ? document.getElementById('responseField') : targetField,
      key.dataset.insert
    );
  };

  document.querySelectorAll('[data-insert]').forEach((key) => {
    // Type on touch, as the phone's own keys do. Canceling the touch keeps the
    // keyboard open and stops the click that would type the same key again.
    key.addEventListener(
      'touchstart',
      (event) => {
        if (!event.cancelable) return;
        event.preventDefault();
        // A canceled touch never becomes :active, so show the press ourselves.
        key.classList.add('is-pressed');
        typeKey(key);
      },
      { passive: false }
    );
    ['touchend', 'touchcancel'].forEach((type) => {
      key.addEventListener(type, () => key.classList.remove('is-pressed'));
    });
    key.addEventListener('click', () => typeKey(key));
  });

  // These start audio, so they must wait for the click that lets it play.
  document.querySelectorAll('[data-send]').forEach((key) => {
    key.addEventListener('click', () => onSend(key.dataset.send));
  });
}

/**
 * Types text at a field's cursor, replacing any selection.
 *
 * @param {HTMLInputElement} field - The field to type in.
 * @param {string} text - The text to insert.
 */
function insertText(field, text) {
  field.setRangeText(text, field.selectionStart, field.selectionEnd, 'end');
  field.dispatchEvent(new Event('input', { bubbles: true }));
  field.focus();
}
