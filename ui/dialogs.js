// The dialogs of the window. The browser keeps the focus inside an open one, and gives it back when it closes.
// @contract page-events
// @contract page-view

import { element, fill } from './dom.js';
import { send, view } from './session.js';
import { button, iconButton, nameField, problemText } from './window.js';

const dialogs = document.getElementById('dialogs');

// The dialogs that are open, by name, with their descriptions.
const open = new Map();

// Shows a dialog, or closes it when `shown` is `null`. The user can close a dialog with a `close` event with Escape or
// with a press outside it. A dialog without one waits for a decision.
//   `shown`: `title`, `content`, `actions` and `close`.
function drawDialog(name, shown) {
  if (shown === null) {
    open.delete(name);
    // This gives the focus back to the element that had it before.
    dialogs.querySelector(`.${name}`)?.close();
  } else {
    open.set(name, shown);
  }
  fill(
    dialogs,
    [...open].map(([key, { title, content, actions, close = null }]) =>
      element(
        'dialog',
        {
          key,
          class: `dialog ${key}`,
          role: close === null ? 'alertdialog' : 'dialog',
          'aria-labelledby': `${key}-title`,
          mounted: (dialog) => dialog.showModal(),
          oncancel: (event) => {
            event.preventDefault();
            if (close !== null) send(close);
          },
          // Browsers can close a dialog in spite of that, for example after a second Escape.
          onclose: ({ target }) => {
            if (!target.isConnected) return;
            if (close === null) target.showModal();
            else send(close);
          },
          onclick: ({ target, currentTarget }) => {
            if (close !== null && target === currentTarget) send(close);
          },
        },
        element(
          'div',
          { class: 'content' },
          element('h2', { id: `${key}-title` }, title),
          content,
          element('div', { key: 'actions', class: 'actions' }, actions),
        ),
      ),
    ),
  );
}

// Whether a dialog is open, also the one of a failure. It takes all the keys.
export function hasDialog() {
  return document.querySelector('dialog[open]') !== null;
}

const GESTURES = [
  ['Double-click empty space', 'Add a node there, pinned in place'],
  ['Double-click a node', 'Edit it'],
  ['Drag a node', 'Move it and pin it where you drop it'],
  ['Click the pin of a node', 'Unpin it so the layout arranges it again'],
  ['Drag the dot under a node', 'Connect it to the node you drop it on (a child), or to a new child on empty space'],
  ['Drag the dot above a node', 'Connect the node you drop it on into it (a parent), or a new parent on empty space'],
  ['Double-click the dot under / above a node', 'Add a new child / parent'],
  [
    'Connect, then click a node or empty space',
    'Above the node it becomes a parent, below a child; a connected node is disconnected',
  ],
  ['Click a connection', 'Select it, to set its category or delete it'],
  ['Click the subgraph of a node', 'Open the graph the node expands into'],
  ['Arrow keys on the tabs', 'Switch between open graphs (Delete closes a tab)'],
  ['Drag empty space, or scroll', 'Move around'],
  ['Ctrl/⌘ + scroll, or pinch', 'Zoom'],
  ['Drop a .json file', 'Open its graphs in new tabs'],
  ['Double-click a card of a program', 'Open the file, the function or the call that it shows'],
];

function table(caption, rows) {
  return element(
    'table',
    {},
    element('caption', {}, caption),
    element(
      'tbody',
      {},
      rows.map(([name, effect]) =>
        element('tr', {}, element('th', { scope: 'row' }, name), element('td', {}, effect)),
      ),
    ),
  );
}

export function drawHelp(isOpen) {
  if (!isOpen) {
    drawDialog('help', null);
    return;
  }
  const keys = (names) =>
    names.map((name, place) => [
      place === 0 ? null : element('span', { class: 'or' }, ' or '),
      element('kbd', {}, name),
    ]);
  const { shortcuts } = view.get('app');
  drawDialog('help', {
    title: 'Mouse and keyboard',
    close: 'closeHelp',
    content: element(
      'div',
      { class: 'columns' },
      table('Mouse and touch', GESTURES),
      table(
        'Keyboard',
        shortcuts.map((shortcut) => [keys(shortcut.keys), shortcut.description]),
      ),
    ),
    actions: button('closeHelp', { class: 'button primary' }, 'Close'),
  });
}

// Asks for the file of a program.
export function drawProgramChoice(choice) {
  if (choice === null) {
    drawDialog('program-choice', null);
    return;
  }
  const { path, problem, browses, recent } = choice;
  drawDialog('program-choice', {
    title: 'Open an Espuki program',
    close: 'closeProgramChoice',
    content: [
      element(
        'p',
        { key: 'about' },
        'A tab shows the files of the program. A file opens its functions, a function opens its values, and a call opens the function that it calls. The graphs follow the files when they change.',
      ),
      element(
        'form',
        {
          onsubmit: (event) => {
            event.preventDefault();
            send('openProgram', document.getElementById('program-path').value);
          },
        },
        element('label', { for: 'program-path' }, 'File with the function main'),
        element(
          'div',
          { class: 'row' },
          element('input', {
            id: 'program-path',
            placeholder: '~/project/main.espuki',
            spellcheck: 'false',
            autocomplete: 'off',
            'aria-invalid': problem !== null,
            'aria-describedby': problem === null ? null : 'program-path-problem',
            mounted: (field) => {
              field.value = path;
              field.focus();
            },
          }),
          button('browseProgram', { class: 'button', disabled: browses }, 'Browse…'),
          element('button', { type: 'submit', class: 'button primary' }, 'Open'),
        ),
        problemText(problem, { id: 'program-path-problem' }),
      ),
      recent.length === 0
        ? null
        : element(
            'section',
            { 'aria-labelledby': 'recent-programs' },
            element('h3', { id: 'recent-programs' }, 'Last programs'),
            element(
              'ul',
              {},
              recent.map((file) => element('li', { key: file }, button(['openProgram', file], { class: 'button' }, file))),
            ),
          ),
    ],
    actions: button('closeProgramChoice', { class: 'button' }, 'Cancel'),
  });
}

// Shows why the compiler could not read a program.
export function drawProgramFailure(failure) {
  if (failure === null) {
    drawDialog('program-failure', null);
    return;
  }
  const { path, name, message } = failure;
  drawDialog('program-failure', {
    title: `${name} cannot be shown`,
    close: 'closeProgramFailure',
    content: [
      element('p', {}, 'The app shows programs that compile. This is what came back:'),
      element('pre', { tabindex: 0 }, message),
    ],
    actions: [
      button('closeProgramFailure', { class: 'button' }, 'Close'),
      button(['openProgram', path], { class: 'button primary' }, 'Try again'),
    ],
  });
}

const nodes = (count) => (count === 1 ? '1 node' : `${count} nodes`);

// Draws the list of all graphs, where the user opens, renames and deletes them.
export function drawGraphList() {
  const graphs = view.get('list');
  if (graphs === null) {
    drawDialog('graph-list', null);
    return;
  }
  const naming = view.get('naming');
  const named = naming?.kind === 'graph' ? naming.id : null;
  const rename = ({ name }) => [
    element(
      'form',
      {
        class: 'rename',
        onsubmit: (event) => {
          event.preventDefault();
          send('name', document.getElementById('graph-name').value);
        },
      },
      nameField(name, {
        id: 'graph-name',
        'aria-label': `New name for ${name}`,
        maxlength: view.get('app').limits.graphName,
        'aria-invalid': naming.problem !== null,
        'aria-describedby': naming.problem === null ? null : 'graph-name-problem',
      }),
      element('button', { type: 'submit', class: 'button primary' }, 'Rename'),
      button('stopNaming', { class: 'button' }, 'Cancel'),
    ),
    problemText(naming.problem, { id: 'graph-name-problem' }),
  ];
  const summary = ({ id, name, nodes: count, open: isOpen, links }) => [
    element(
      'div',
      { key: 'summary', class: 'summary' },
      element('span', { class: 'name' }, name),
      element(
        'span',
        { class: 'facts' },
        [nodes(count), links > 0 && `expanded from ${nodes(links)}`, isOpen && 'open in a tab'].filter(Boolean).join(' · '),
      ),
    ),
    element(
      'div',
      { key: 'actions', class: 'actions' },
      button(['openGraph', id], { class: 'button' }, 'Open', element('span', { class: 'visually-hidden' }, ` ${name}`)),
      iconButton(['renameGraph', id], 'edit', `Rename ${name}`, { title: 'Rename' }),
      iconButton(['askToDelete', id], 'trash', `Delete ${name}`, {
        class: 'icon-button danger',
        title: graphs.length > 1 ? 'Delete the graph' : 'The only graph cannot be deleted',
        disabled: graphs.length <= 1,
      }),
    ),
  ];
  drawDialog('graph-list', {
    title: 'All graphs',
    close: 'closeList',
    content: element(
      'ul',
      {},
      graphs.map((graph) => element('li', { key: graph.id }, graph.id === named ? rename(graph) : summary(graph))),
    ),
    actions: button('closeList', { class: 'button' }, 'Close'),
  });
}

// Asks before a graph goes away.
export function drawDeletion(graph) {
  if (graph === null) {
    drawDialog('deletion', null);
    return;
  }
  const { name, nodes: count, links } = graph;
  drawDialog('deletion', {
    title: `Delete “${name}”?`,
    close: 'keepGraph',
    content: [
      element(
        'p',
        {},
        `The graph and its ${nodes(count)} are deleted for good; this cannot be undone. Export it first to keep a copy.`,
      ),
      links === 0
        ? null
        : element(
            'p',
            {},
            links === 1
              ? '1 node expands into it; it will no longer have a subgraph.'
              : `${links} nodes expand into it; they will no longer have a subgraph.`,
          ),
    ],
    actions: [
      button('keepGraph', { class: 'button' }, 'Keep the graph'),
      button('deleteGraph', { class: 'button danger' }, 'Delete the graph'),
    ],
  });
}

// Asks which graph a node opens into: a new one, or one of the others.
export function drawExpansion(expansion) {
  if (expansion === null) {
    drawDialog('expansion', null);
    return;
  }
  const { label, name, problem, choices } = expansion;
  const choice = ({ id, name: graph, problem: refusal }) =>
    element(
      'li',
      { key: id },
      button(
        ['expandIntoGraph', id],
        { class: 'button', disabled: refusal !== null, 'aria-describedby': refusal === null ? null : `refusal-${id}` },
        graph,
      ),
      refusal === null ? null : element('span', { id: `refusal-${id}`, class: 'reason' }, refusal),
    );
  drawDialog('expansion', {
    title: `Expand ${label} into a subgraph`,
    close: 'closeExpansion',
    content: [
      element(
        'p',
        { key: 'about' },
        'The node opens a graph of its own. The graph is kept with the others and can also be opened in a tab.',
      ),
      element(
        'form',
        {
          onsubmit: (event) => {
            event.preventDefault();
            send('expandIntoNewGraph', document.getElementById('subgraph-name').value);
          },
        },
        element('label', { for: 'subgraph-name' }, 'Name of the new graph'),
        element(
          'div',
          { class: 'row' },
          element('input', {
            id: 'subgraph-name',
            maxlength: view.get('app').limits.graphName,
            'aria-invalid': problem !== null,
            'aria-describedby': problem === null ? null : 'subgraph-name-problem',
            mounted: (field) => {
              field.value = name;
              field.focus();
            },
          }),
          element('button', { type: 'submit', class: 'button primary' }, 'Create and open'),
        ),
        problemText(problem, { id: 'subgraph-name-problem' }),
      ),
      choices.length === 0
        ? null
        : element(
            'section',
            { 'aria-labelledby': 'other-graphs' },
            element('h3', { id: 'other-graphs' }, 'Or expand into an existing graph'),
            element('ul', {}, choices.map(choice)),
          ),
    ],
    actions: button('closeExpansion', { class: 'button' }, 'Cancel'),
  });
}

// Tells that the file of the graphs cannot be read. Nothing is saved until the user decides about it.
export function drawUnreadable(reason) {
  drawDialog(
    'unreadable',
    reason === null
      ? null
      : {
          title: 'The saved graphs cannot be opened',
          content: [
            element('p', {}, reason),
            element(
              'p',
              {},
              'Copy the saved data to the downloads folder to keep it, then start a new graph. The unreadable data also stays on this computer as a backup.',
            ),
          ],
          actions: [
            button('keepUnreadable', { class: 'button' }, 'Copy the saved data'),
            button('startAnew', { class: 'button primary' }, 'Start a new graph'),
          ],
        },
  );
}
