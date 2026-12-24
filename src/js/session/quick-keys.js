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
  const quickKeys = document.getElementById('quickKeys');
  let targetField = document.getElementById('responseField');

  TEXT_FIELD_IDS.forEach((id) => {
    const field = document.getElementById(id);
    field.addEventListener('focus', () => {
      targetField = field;
    });
  });

  // Keep the cursor, and the phone's keyboard, in the field being typed in.
  quickKeys.addEventListener('mousedown', (event) => event.preventDefault());

  quickKeys.addEventListener('click', (event) => {
    const key = event.target.closest('button');
    if (!key) return;

    if (key.dataset.send) {
      onSend(key.dataset.send);
    } else {
      // A mode change can hide the exchange field that was last in use.
      const isHidden = targetField.style.display === 'none';
      insertText(
        isHidden ? document.getElementById('responseField') : targetField,
        key.dataset.insert
      );
    }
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
