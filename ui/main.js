// The page of the editor. It only draws the view that the backend gives and reports what the user does: `session.js`
// talks with the backend, and this file gives each part of the view to the function that draws it.
// @contract page-events
// @contract page-view

import * as canvas from './canvas.js';
import * as cards from './cards.js';
import * as dialogs from './dialogs.js';
import * as edges from './edges.js';
import * as editor from './editor.js';
import { listen } from './espuki.js';
import { report, request, send, start, view } from './session.js';
import * as bars from './window.js';
import './keyboard.js';

// The names after `prefix` of the changed parts that are still there.
function changedWith(prefix, changed) {
  return [...changed].filter((name) => name.startsWith(prefix) && view.has(name)).map((name) => name.slice(prefix.length));
}

let saveTimer;

// Asks for a save some time after the last change, which `change` numbers.
function planSave(change) {
  clearTimeout(saveTimer);
  if (change !== null) saveTimer = setTimeout(() => request('save'), view.get('app').autosaveDelay);
}

function drawConstants(app) {
  document.documentElement.style.setProperty('--node-width', `${app.nodeWidth}px`);
  edges.drawArrowheads(app);
}

function focus({ id }) {
  if (id !== null) document.getElementById(id)?.focus({ preventScroll: true });
}

// What draws the parts, in the order of the drawing: the constants first, and the focus once everything is there. A
// function gets the part, or nothing when it draws several.
const DRAWINGS = [
  [['app'], drawConstants],
  [['toolbar'], bars.drawToolbar],
  [['tabs'], bars.drawTabs],
  [['path'], bars.drawPath],
  [['filter'], bars.drawFilter],
  [['counts', 'hint', 'save'], bars.drawStatus],
  [['viewport'], canvas.drawViewport],
  [['connecting'], (isOn) => canvas.drawMode('connecting', isOn)],
  [['panning'], (isOn) => canvas.drawMode('panning', isOn)],
  [['nodes', 'toolbar'], bars.drawEmptyState],
  [['arrow'], edges.drawArrow],
  [['refusal'], canvas.drawRefusal],
  [['nodeTools'], bars.drawNodeTools],
  [['edgeTools', 'categories', 'naming'], bars.drawEdgeTools],
  [['categories', 'naming', 'toolbar'], bars.drawLegend],
  [['banner'], bars.drawBanner],
  [['reading'], bars.drawReading],
  [['notices'], bars.drawNotices],
  [['list', 'naming'], dialogs.drawGraphList],
  [['deleting'], dialogs.drawDeletion],
  [['expanding'], dialogs.drawExpansion],
  [['help'], dialogs.drawHelp],
  [['programChoice'], dialogs.drawProgramChoice],
  [['programFailure'], dialogs.drawProgramFailure],
  [['unreadable'], dialogs.drawUnreadable],
  [['editor'], editor.drawEditor],
  [['announcement'], bars.announce],
  [['focus'], focus],
  [['saving'], planSave],
];

// Draws the parts of the view with these names, which changed.
function draw(changed) {
  const isOtherGraph = changed.has('visit');
  edges.drawEdges(isOtherGraph || changed.has('edges'), changedWith('edge:', changed), changedWith('route:', changed));
  cards.drawCards(isOtherGraph, changed.has('nodes'), changedWith('card:', changed), changedWith('place:', changed));
  for (const [parts, drawPart] of DRAWINGS) {
    if (parts.some((name) => changed.has(name))) drawPart(...(parts.length === 1 ? [view.get(parts[0])] : []));
  }
  editor.placeEditor();
}

window.addEventListener('error', ({ error, message }) => report(error ?? new Error(message)));
window.addEventListener('unhandledrejection', ({ reason }) => report(reason));
// Another window may have saved other graphs since this one lost the focus.
window.addEventListener('focus', () => request('refresh'));

document.getElementById('hide-failure').addEventListener('click', () => document.getElementById('failure').close());
document.getElementById('add-first').addEventListener('click', () => send('addNode'));
document.getElementById('load-example').addEventListener('click', () => send('loadExample'));
document.getElementById('open-program').addEventListener('click', () => send('askForProgram'));

const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
motion.addEventListener('change', () => send('withoutMotion', motion.matches));

// The compiler and the dialog of the system end when they want, and then the view changed without an event of the page.
listen('changed', () => send('frame'));
start(draw);
send('withoutMotion', motion.matches);
