// The shortcuts of the keyboard. The backend gives the command of each combination of keys (`backend/shortcuts.espuki`).

import { hasDialog } from './dialogs.js';
import { write } from './editor.js';
import { send, view } from './session.js';

// The keys that wait until the backend answers the last shortcut. After the shortcut that adds a node, for example, the
// next letters are the text of the node and not more shortcuts.
let waiting = null;

function commandOf({ key, ctrlKey, metaKey, shiftKey }) {
  const control = ctrlKey || metaKey ? 'ctrl+' : '';
  const shift = shiftKey ? 'shift+' : '';
  return view.get('app').keys[`${control}${shift}${key.toLowerCase()}`];
}

async function run(command) {
  waiting = [];
  await send(command);
  while (waiting.length > 0) {
    const key = waiting.shift();
    if (view.get('editor') === null) {
      const next = commandOf(key);
      if (next !== undefined && !hasDialog()) await send(next);
    } else if (key.key === 'Enter' || key.key === 'Escape') {
      await send('doneEditing');
    } else if (key.key.length === 1 && !key.ctrlKey && !key.metaKey) {
      write(key.key);
    }
  }
  waiting = null;
}

window.addEventListener('keydown', (event) => {
  if (event.defaultPrevented || event.isComposing || event.altKey || !view.has('app') || hasDialog()) return;
  if (event.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
  const { key, ctrlKey, metaKey, shiftKey } = event;
  if (waiting !== null && !['Control', 'Shift', 'Meta'].includes(key)) {
    event.preventDefault();
    waiting.push({ key, ctrlKey, metaKey, shiftKey });
    return;
  }
  const command = commandOf(event);
  if (command === undefined) return;
  // Enter presses the button that has the focus.
  if (command === 'edit' && event.target.closest?.('button, a')) return;
  event.preventDefault();
  run(command);
});
