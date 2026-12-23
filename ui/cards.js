// The cards of the nodes, as options of the list `Nodes`. A card shows the description of its node, and the details
// unfold under it when it is selected. The layout uses the height of the part `summary`, which never changes for that.
// The attributes `data-node-id` and `data-part` tell `canvas.js` what is under the pointer.
// @contract page-events
// @contract page-view

import { change, element, fill } from './dom.js';
import { icon } from './icons.js';
import { send, view } from './session.js';

const list = document.getElementById('nodes');
const untitled = 'Untitled node';

// Reports the height of the summary of each card, without the zoom of the canvas.
const heights = new ResizeObserver((entries) => {
  const measured = {};
  for (const { target, borderBoxSize } of entries) {
    if (target.isConnected) measured[target.parentElement.dataset.nodeId] = Math.ceil(borderBoxSize[0].blockSize);
    else heights.unobserve(target);
  }
  if (Object.keys(measured).length > 0) send('measure', measured);
});

function chip({ tag, hue }) {
  return element('span', { key: tag, class: 'tag-chip', style: { '--tag-hue': String(hue) } }, tag);
}

const ROLES = { anchor: 'connection-anchor', valid: 'valid-choice', invalid: 'invalid-choice' };

function card(id) {
  const shown = view.get(`card:${id}`);
  const { text, details, hasDetails, tags, pinned, subgraph, selected, edited, focused, dimmed, role, information } = shown;
  const expanded = details !== '';
  const label = text === '' ? untitled : text;
  const states = { selected, edited, expanded, pinned, dimmed };
  const output = element('span', {
    key: 'output',
    class: 'handle output',
    'data-part': 'output',
    title: 'Drag onto the node this one leads to',
    'aria-hidden': true,
  });
  return element(
    'div',
    {
      key: id,
      id: `node-${id}`,
      class: ['node', ...Object.keys(states).filter((name) => states[name]), ROLES[role] ?? ''].join(' '),
      role: 'option',
      'aria-roledescription': 'node',
      'aria-selected': selected,
      'aria-label': label,
      'aria-describedby': `node-${id}-information`,
      tabindex: focused ? 0 : -1,
      'data-node-id': id,
      onfocus: () => {
        // The backend already knows about the focus of a card that it selected.
        if (!view.get(`card:${id}`)?.selected) send('focusNode', id);
      },
    },
    element(
      'div',
      { class: 'summary', mounted: (node) => heights.observe(node) },
      element('span', {
        key: 'input',
        class: 'handle input',
        'data-part': 'input',
        title: 'Drag onto the node that should lead to this one',
        'aria-hidden': true,
      }),
      element('p', { class: text === '' ? 'description placeholder' : 'description' }, label),
      tags.length === 0 ? null : element('span', { key: 'tags', class: 'tags', 'aria-hidden': true }, tags.map(chip)),
      subgraph === null
        ? null
        : element(
            'span',
            {
              key: 'subgraph',
              class: 'subgraph-badge',
              'data-part': 'subgraph',
              title: `Open the subgraph “${subgraph}” (O)`,
              'aria-hidden': true,
            },
            icon('subgraph'),
            element('span', { class: 'subgraph-name' }, subgraph),
          ),
      pinned
        ? element(
            'span',
            {
              key: 'pin',
              class: 'pin-badge',
              'data-part': 'pin',
              title: 'Pinned in place. Click to let the layout arrange it.',
            },
            icon('pin'),
          )
        : null,
      hasDetails && !expanded
        ? element(
            'span',
            { key: 'more', class: 'more', title: 'Has details. Select the node to read them.', 'aria-hidden': true },
            '⋯',
          )
        : null,
      expanded ? null : output,
    ),
    expanded
      ? element(
          'div',
          { key: 'details', class: 'details-panel' },
          element('div', { class: 'details', 'data-scrollable': true }, details),
          output,
        )
      : null,
    element('span', { key: 'information', id: `node-${id}-information`, class: 'visually-hidden' }, information),
  );
}

// The elements of the cards, by the identifier of the node.
let cards = new Map();

function place(id) {
  const [x, y] = view.get(`place:${id}`);
  cards.get(id).style.transform = `translate(${x}px, ${y}px)`;
}

// Draws the cards. With `isOtherGraph` it makes all of them again, so that each one reports its height. With `isNewList`
// it draws all of them, and otherwise the ones with a new content in `changed` and with a new place in `moved`.
export function drawCards(isOtherGraph, isNewList, changed, moved) {
  if (isOtherGraph) fill(list);
  if (isOtherGraph || isNewList) {
    const ids = view.get('nodes');
    list.hidden = ids.length === 0;
    fill(list, ids.map(card));
    cards = new Map(ids.map((id, position) => [id, list.children[position]]));
    ids.forEach(place);
    return;
  }
  for (const id of changed) change(cards.get(id), card(id));
  for (const id of moved) place(id);
}
