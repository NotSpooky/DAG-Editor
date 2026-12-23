// The fields over the card of the node that the user edits. The fields keep their own text, so typing never waits for
// the backend. Each input goes there with a number, and the backend answers with the text that it took. The page writes
// that text to the fields only when the backend changed it (`forced`), which happens when a description is too long and
// its end goes on in the details, and only when the answer is for the last input.
// @contract page-events
// @contract page-view

import { element, fill } from './dom.js';
import { send, view } from './session.js';

const place = document.getElementById('editor');

// The edit that is open:
//   `id`: The identifier of its node.
//   `forced`: The number of the last text of the backend in the fields.
//   `sent`: The number of the last input.
let edit = null;

const byId = (id) => document.getElementById(id);
const description = () => byId('description');
const details = () => byId('details');
const tag = () => byId('tag');

// Makes a field as tall as its text, up to the limit in its style.
function fitHeight(field) {
  field.style.height = 'auto';
  field.style.height = `${field.scrollHeight + field.offsetHeight - field.clientHeight}px`;
}

function reportText() {
  edit.sent += 1;
  send('type', {
    description: description().value,
    // The field of the details is not there until a node has some.
    details: details()?.value ?? '',
    caret: description().selectionStart,
    number: edit.sent,
  });
}

function typed({ target }) {
  fitHeight(target);
  reportText();
}

// Writes a text at the caret, as if the user typed it in the description.
export function write(text) {
  const field = description();
  field.setRangeText(text, field.selectionStart, field.selectionEnd, 'end');
  fitHeight(field);
  reportText();
}

function end(event) {
  event.preventDefault();
  event.stopPropagation();
  send('doneEditing');
}

// Enter and Escape also choose and discard the candidates of an input method, which is no end of the edit.
function keyInText(event) {
  if (event.isComposing) return;
  const { key } = event;
  const enters = key === 'Enter' && (event.ctrlKey || event.metaKey || (!event.shiftKey && event.target === description()));
  if (key === 'Escape' || enters) end(event);
}

// Adds the tags in the field, which commas separate, and empties it.
function addTags() {
  const text = tag().value;
  tag().value = '';
  if (text.trim() !== '') send('addTags', text);
}

function keyInTags(event) {
  if (event.isComposing) return;
  const { key } = event;
  const isEmpty = tag().value.trim() === '';
  if (key === 'Escape' || (key === 'Enter' && (isEmpty || event.ctrlKey || event.metaKey))) {
    addTags();
    end(event);
  } else if (key === 'Enter' || key === ',') {
    event.preventDefault();
    event.stopPropagation();
    addTags();
  } else if (key === 'Backspace' && tag().value === '') {
    event.preventDefault();
    send('removeLastTag');
  }
}

// Ends the edit when the focus goes to another part of the page. The window can lose the focus without that.
function focusLeft({ currentTarget, relatedTarget }) {
  if (currentTarget.contains(relatedTarget) || !document.hasFocus()) return;
  // Taking the fields out of the page also takes their focus away. They are out of it once this runs.
  queueMicrotask(() => {
    if (currentTarget.isConnected) send('leaveEditing');
  });
}

function tagChip({ tag: name, hue }) {
  return element(
    'li',
    { key: name, class: 'tag-chip', style: { '--tag-hue': String(hue) } },
    name,
    element(
      'button',
      {
        type: 'button',
        class: 'remove-tag',
        'aria-label': `Remove tag ${name}`,
        // On macOS a press on a button takes the focus from the field and gives it to nothing, which would end the edit.
        onmousedown: (event) => event.preventDefault(),
        onclick: () => {
          // The button goes away with the tag, so the focus moves to a field that stays.
          tag().focus();
          send('removeTag', name);
        },
      },
      '×',
    ),
  );
}

function key(...names) {
  return names.flatMap((name, position) => [position === 0 ? '' : '+', element('kbd', {}, name)]);
}

function fields({ id, detailsShown, truncated, tags, known }) {
  const { limits } = view.get('app');
  const left = limits.description - (description()?.value ?? '').length;
  const full = tags.length >= limits.tags;
  const cut = truncated || (details()?.value ?? '').length >= limits.details;
  return element(
    'div',
    { key: id, class: 'node-editor', 'data-overlay': true, role: 'group', 'aria-label': 'Edit node', onfocusout: focusLeft },
    element(
      'label',
      { for: 'description', class: detailsShown ? 'field-label' : 'field-label visually-hidden' },
      'Short description',
    ),
    element('textarea', {
      key: 'description',
      id: 'description',
      class: 'description',
      rows: 1,
      placeholder: 'What is this step?',
      'aria-describedby': 'editor-hint',
      oninput: typed,
      onkeydown: keyInText,
    }),
    element(
      'p',
      { key: 'left', class: left <= 20 ? 'counter warning' : 'counter', 'aria-live': 'polite' },
      left <= 20 ? `${left} characters left before the text continues as details` : null,
    ),
    detailsShown && [
      element('label', { key: 'details label', for: 'details', class: 'field-label' }, 'Details'),
      element('textarea', {
        key: 'details',
        id: 'details',
        class: 'details',
        rows: 3,
        maxlength: limits.details,
        placeholder: 'Longer explanation, shown when the node is selected',
        oninput: typed,
        onkeydown: keyInText,
      }),
      element(
        'p',
        { key: 'cut', class: 'counter warning', 'aria-live': 'polite' },
        cut
          ? `Details are limited to ${limits.details.toLocaleString('en')} characters; longer text was not kept.`
          : null,
      ),
    ],
    element('label', { key: 'tag label', for: 'tag', class: 'field-label' }, 'Tags'),
    tags.length === 0
      ? null
      : element('ul', { class: 'tag-list', 'aria-label': 'Tags of this node' }, tags.map(tagChip)),
    element('input', {
      id: 'tag',
      class: 'tag-field',
      list: 'known-tags',
      maxlength: limits.tag,
      autocomplete: 'off',
      disabled: full,
      placeholder: full ? `At most ${limits.tags} tags` : 'Add a tag, then Enter',
      onkeydown: keyInTags,
      onchange: addTags,
    }),
    element(
      'datalist',
      { id: 'known-tags' },
      known.toSorted((first, second) => first.localeCompare(second, 'en', { sensitivity: 'base' })).map((name) =>
        element('option', { key: name, value: name }),
      ),
    ),
    element(
      'p',
      { key: 'hint', id: 'editor-hint', class: 'hint' },
      element('span', {}, key('Enter'), ' done'),
      element('span', {}, key('Shift', 'Enter'), ' new line'),
      element('span', {}, key('Enter'), ' or ', key(','), ' in Tags adds a tag'),
      detailsShown ? element('span', {}, key('Ctrl', 'Enter'), ' done from the details') : null,
    ),
  );
}

// Draws the fields of the part `editor` of the view.
export function drawEditor(shown) {
  if (shown === null) {
    edit = null;
    fill(place);
    return;
  }
  if (edit?.id !== shown.id) edit = { id: shown.id, forced: null, sent: shown.input };
  fill(place, fields(shown));
  // An edit starts with the input 0, also when it opens the same node again.
  const isAnswer = shown.input === edit.sent || shown.input === 0;
  if (shown.forced !== edit.forced && isAnswer) {
    edit.forced = shown.forced;
    edit.sent = shown.input;
    description().value = shown.description;
    fitHeight(description());
    if (details() !== null) {
      details().value = shown.details;
      fitHeight(details());
    }
    const field = shown.caretInDetails ? details() : description();
    field.focus({ preventScroll: true });
    field.setSelectionRange(shown.caret, shown.caret);
    // The notes under the fields count what the fields have now.
    fill(place, fields(shown));
  }
}

// Puts the fields over their card.
export function placeEditor() {
  if (edit === null) return;
  const [x, y] = view.get(`place:${edit.id}`);
  place.style.transform = `translate(${x}px, ${y}px)`;
}
