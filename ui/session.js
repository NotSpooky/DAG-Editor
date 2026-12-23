// The talk with the backend. The page reports what happens in it with `send`, and `view` has the parts of the window
// that the backend gave, by their names. `backend/view.espuki` tells what each part has, and `backend/events.espuki`
// what each event needs.
// @contract page-events
// @contract page-view

import { invoke } from './espuki.js';

// The parts of the window, by name.
export const view = new Map();

let draw;
let events = [];
// The commands besides `events` that wait for their turn, each one once.
const commands = new Set();
let asking = false;
let end = Promise.resolve();

// Starts the talk. `drawChanges` gets the names of the parts that changed, also of the ones that are gone.
export function start(drawChanges) {
  draw = drawChanges;
  request('open');
}

// Reports an event. The backend gets the events in their order, and several in one request while it is busy.
export function send(name, value = null) {
  const last = events.at(-1);
  // Only the last place of a pointer matters, and one step of a motion does the work of several.
  const replaces = last?.name === name && (name === 'frame' || (name === 'move' && last.value.pointer === value.pointer));
  if (replaces) events.pop();
  events.push({ name, value });
  return ask();
}

// Asks for a command that is not an event.
export function request(command) {
  commands.add(command);
  return ask();
}

// Sends what waits, one request after another, because each answer has only the changes since the last one. It gives a
// promise that ends when nothing waits any more.
function ask() {
  if (!asking) {
    asking = true;
    end = askAll();
  }
  return end;
}

async function askAll() {
  while (events.length > 0 || commands.size > 0) {
    try {
      const [command] = commands;
      let answer;
      if (command === undefined) {
        const sent = events;
        events = [];
        // This time goes on when the page loads again, as the state of the backend does.
        answer = await invoke('events', { now: performance.timeOrigin + performance.now(), events: sent });
      } else {
        commands.delete(command);
        answer = await invoke(command);
      }
      show(answer);
    } catch (failure) {
      report(failure);
    }
  }
  // An event that comes from now on, also right after this, starts the next requests.
  asking = false;
}

function show({ changes, gone, moves }) {
  for (const name of gone) view.delete(name);
  for (const [name, value] of Object.entries(changes)) view.set(name, value);
  draw(new Set([...gone, ...Object.keys(changes)]));
  if (moves) requestAnimationFrame(() => send('frame'));
}

// Shows a failure of the app itself, which the backend cannot show. The window stays as it is.
export function report(failure) {
  console.error(failure);
  document.getElementById('failure-message').textContent = failure?.message ?? String(failure);
  const dialog = document.getElementById('failure');
  // It opens over the other dialogs, which may wait for a backend that ended.
  if (!dialog.open) dialog.showModal();
}
