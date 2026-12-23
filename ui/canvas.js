// The canvas: it reports the pointer, the wheel, its size and the files that the user drops on it, and it moves the
// graph with the view. The backend decides what each press means (`backend/gestures.espuki`).
// @contract page-events
// @contract page-view

import { fill, element } from './dom.js';
import { report, send, view } from './session.js';

const canvas = document.getElementById('canvas');
// The canvas and what floats over it.
const panel = document.getElementById('panel');
const world = document.getElementById('world');
const fileField = document.getElementById('file');

// Where each pointer that is down was pressed, until it becomes a drag.
const pressed = new Map();

function placeOf(event) {
  const { left, top } = canvas.getBoundingClientRect();
  return { x: event.clientX - left, y: event.clientY - top };
}

function pointerEvent(event) {
  // A double click comes from the mouse, without the number of a pointer.
  return { pointer: event.pointerId ?? 0, ...placeOf(event) };
}

// What is at an element: a card or a part of it, an edge, or the background.
function thingAt(target) {
  const card = target.closest('[data-node-id]');
  if (card !== null) {
    return { kind: target.closest('[data-part]')?.dataset.part ?? 'card', id: card.dataset.nodeId };
  }
  const edge = target.closest('[data-source]');
  if (edge !== null) return { kind: 'edge', source: edge.dataset.source, target: edge.dataset.target };
  return { kind: 'background' };
}

// The browser handles the presses on the fields of the editor and on the details of a card.
function isNative(target) {
  return target.closest('[data-overlay], [data-scrollable]') !== null;
}

canvas.addEventListener('pointerdown', (event) => {
  if (isNative(event.target)) return;
  const middle = event.button === 1;
  if (event.pointerType === 'mouse' && event.button !== 0 && !middle) return;
  event.preventDefault();
  const press = pointerEvent(event);
  pressed.set(event.pointerId, press);
  if (pressed.size === 2) for (const pointer of pressed.keys()) canvas.setPointerCapture(pointer);
  // The middle button moves the view, whatever is under it.
  send('press', { ...press, thing: middle ? { kind: 'background' } : thingAt(event.target) });
});

canvas.addEventListener('pointermove', (event) => {
  const start = pressed.get(event.pointerId);
  // Without a press, only the arrow of connect mode follows the pointer.
  if (start === undefined && view.get('banner') === null) return;
  const move = pointerEvent(event);
  // The capture keeps a drag alive outside the canvas. It waits for a real drag, because the clicks and double clicks
  // after it go to the canvas and not to what is under the pointer.
  if (
    start !== undefined &&
    !canvas.hasPointerCapture(event.pointerId) &&
    Math.hypot(move.x - start.x, move.y - start.y) > view.get('app').dragThreshold
  ) {
    canvas.setPointerCapture(event.pointerId);
  }
  send('move', move);
});

canvas.addEventListener('pointerup', (event) => {
  if (!pressed.delete(event.pointerId)) return;
  const card = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-node-id]');
  send('release', { ...pointerEvent(event), id: card?.dataset.nodeId });
});

canvas.addEventListener('pointercancel', (event) => {
  if (pressed.delete(event.pointerId)) send('losePointer', pointerEvent(event));
});

canvas.addEventListener('dblclick', (event) => {
  if (!isNative(event.target)) send('doubleClick', { ...pointerEvent(event), thing: thingAt(event.target) });
});

canvas.addEventListener(
  'wheel',
  (event) => {
    const scrollable = event.target.closest('[data-scrollable], textarea');
    if (scrollable !== null && scrollable.scrollHeight > scrollable.clientHeight) return;
    event.preventDefault();
    const units = {
      [WheelEvent.DOM_DELTA_PIXEL]: 1,
      [WheelEvent.DOM_DELTA_LINE]: 16,
      [WheelEvent.DOM_DELTA_PAGE]: canvas.clientHeight,
    };
    const unit = units[event.deltaMode];
    const zooms = event.ctrlKey || event.metaKey;
    // Shift turns the wheel of a mouse sideways. Some systems already do that.
    const sideways = !zooms && event.shiftKey && event.deltaX === 0;
    send('wheel', {
      ...placeOf(event),
      across: (sideways ? event.deltaY : event.deltaX) * unit,
      down: sideways ? 0 : event.deltaY * unit,
      zooms,
    });
  },
  { passive: false },
);

new ResizeObserver(([{ contentRect }]) => {
  send('resize', { x: contentRect.width, y: contentRect.height });
}).observe(canvas);

// ---- files ----

// Gives a file to the backend. A file over the limit goes without its text, and the backend tells the user.
async function importFile(file) {
  try {
    const text = file.size > view.get('app').limits.importBytes ? undefined : await file.text();
    send('import', { name: file.name, bytes: file.size, text });
  } catch (failure) {
    report(new Error(`Could not read “${file.name}”: ${failure.message}`));
  }
}

const hasFiles = (event) => event.dataTransfer.types.includes('Files');

panel.addEventListener('dragover', (event) => {
  if (!hasFiles(event)) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'copy';
  canvas.classList.add('receiving-file');
});

panel.addEventListener('dragleave', () => canvas.classList.remove('receiving-file'));

panel.addEventListener('drop', (event) => {
  canvas.classList.remove('receiving-file');
  const [file] = event.dataTransfer.files;
  if (file === undefined) return;
  event.preventDefault();
  importFile(file);
});

// A file on any other place does nothing. Without this, the window would open it in the place of the editor.
window.addEventListener('dragover', (event) => {
  if (event.defaultPrevented || !hasFiles(event)) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'none';
});

window.addEventListener('drop', (event) => {
  if (hasFiles(event)) event.preventDefault();
});

fileField.addEventListener('change', () => {
  const [file] = fileField.files;
  if (file !== undefined) importFile(file);
  // The same file can come again.
  fileField.value = '';
});

// Lets the user choose a file.
export function chooseFile() {
  fileField.click();
}

// ---- drawing ----

export function drawViewport({ x, y, scale }) {
  world.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  world.style.setProperty('--unscale', 1 / scale);
  canvas.style.backgroundSize = `${24 * scale}px ${24 * scale}px`;
  canvas.style.backgroundPosition = `${x}px ${y}px`;
}

// Draws why the edge that the user makes is refused, under the card that it would join.
export function drawRefusal(refusal) {
  fill(
    document.getElementById('refusal'),
    refusal === null
      ? null
      : element(
          'p',
          {
            class: 'refusal',
            role: 'status',
            style: { transform: `translate(${refusal.x}px, ${refusal.y}px) scale(var(--unscale))` },
          },
          refusal.message,
        ),
  );
}

export function drawMode(name, isOn) {
  canvas.classList.toggle(name, isOn);
}
