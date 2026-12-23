// The parts of the window around the graph: the bars over and under it, and what floats over the canvas. Each function
// draws one part of the view (`backend/view.espuki`).
// @contract page-events
// @contract page-view

import { chooseFile } from './canvas.js';
import { element, fill } from './dom.js';
import { sample } from './edges.js';
import { icon } from './icons.js';
import { send, view } from './session.js';

const byId = (id) => document.getElementById(id);

// Describes a button. `does` is the name of an event without a value, a list with a name and a value, or a function.
export function button(does, attributes, ...content) {
  const [name, value] = [does].flat();
  const onclick = typeof does === 'function' ? does : () => send(name, value);
  return element('button', { type: 'button', ...attributes, onclick }, ...content);
}

// Describes a small button with only an icon, which `label` names.
export function iconButton(does, name, label, attributes = {}) {
  return button(does, { class: 'icon-button', 'aria-label': label, ...attributes }, icon(name));
}

// Describes a field for the name that the user gives to something now. Enter gives it, and Escape leaves the old one.
export function nameField(initial, attributes) {
  return element('input', {
    mounted: (field) => {
      field.value = initial;
      field.focus();
      field.select();
    },
    onkeydown: (event) => {
      if (event.isComposing || !['Enter', 'Escape'].includes(event.key)) return;
      // Escape would also close the dialog around the field.
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'Enter') send('name', event.target.value);
      else send('stopNaming');
    },
    ...attributes,
  });
}

// Describes the reason why a typed name was refused, or nothing when it is `null`.
export function problemText(problem, attributes = {}) {
  if (problem === null) return null;
  return element('p', { key: 'problem', class: 'problem', role: 'alert', ...attributes }, problem);
}

// ---- bars ----

function tool(does, name, label, title, disabled = false, attributes = {}) {
  return button(does, { title, disabled, ...attributes }, icon(name), element('span', { class: 'label' }, label));
}

export function drawToolbar({ readOnly, canUndo, canRedo, hasNodes, anyNodes, hasPinned, zoom }) {
  // The styles hide what a graph that only shows a program does not have, such as the dots that make connections.
  document.body.classList.toggle('read-only', readOnly);
  const groups = [
    readOnly ? [] : [tool('addNode', 'plus', 'Add node', 'Add a node (N)', false, { class: 'primary' })],
    [
      tool('undo', 'undo', 'Undo', 'Undo (Ctrl+Z)', !canUndo),
      tool('redo', 'redo', 'Redo', 'Redo (Ctrl+Shift+Z)', !canRedo),
    ],
    [tool('unpinAll', 'unpin', 'Unpin all', 'Let the layout arrange every node again', !hasPinned)],
    [
      button('zoomOut', { title: 'Zoom out (−)', 'aria-label': 'Zoom out' }, icon('zoomOut')),
      button(
        'resetZoom',
        { class: 'zoom', title: 'Zoom to 100% (0)', 'aria-label': `Zoom to 100%, currently ${zoom}%` },
        `${zoom}%`,
      ),
      button('zoomIn', { title: 'Zoom in (+)', 'aria-label': 'Zoom in' }, icon('zoomIn')),
      tool('fit', 'fit', 'Fit', 'Fit the whole graph in view (F)', !hasNodes),
    ],
    [
      tool(
        'askForProgram',
        'program',
        'Open program',
        'Show the files, the functions and the values of an Espuki program as graphs (Ctrl+O)',
      ),
    ],
    [
      tool(chooseFile, 'import', 'Import', 'Open the graphs of a .json file in new tabs'),
      tool(
        'export',
        'export',
        'Export',
        'Write this graph, with the graphs it expands into, to a .json file in the downloads folder',
        !hasNodes || readOnly,
      ),
      tool('exportAll', 'export', 'Export all', 'Write every graph to one .json file in the downloads folder', !anyNodes),
    ],
    [tool('help', 'help', 'Help', 'Mouse and keyboard help (?)')],
  ];
  fill(
    byId('toolbar'),
    element('h1', { class: 'title' }, icon('graph'), element('span', {}, 'DAG editor')),
    element(
      'div',
      { class: 'groups', role: 'toolbar', 'aria-label': 'Graph actions' },
      groups.filter((tools) => tools.length > 0).map((tools) => element('div', { class: 'group' }, tools)),
    ),
  );
}

export function drawTabs({ tabs, active, canCreate }) {
  function keyOnTab(event, position) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const goals = { ArrowLeft: position - 1 + tabs.length, ArrowRight: position + 1, Home: 0, End: tabs.length - 1 };
    if (event.key in goals) send('focusTab', tabs[goals[event.key] % tabs.length].id);
    else if (event.key === 'Delete' && tabs[position].canClose) send('closeFocusedTab', tabs[position].id);
    else if (event.key !== 'Delete') return;
    // The same keys are shortcuts of the canvas.
    event.preventDefault();
  }
  fill(
    byId('tabs'),
    element(
      'div',
      { class: 'tabs', role: 'tablist', 'aria-label': 'Open graphs' },
      tabs.map(({ id, name, program, canClose }, position) =>
        element(
          'div',
          { key: id, class: id === active ? 'tab active' : 'tab', role: 'presentation' },
          button(
            ['chooseTab', id],
            {
              id: `graph-tab-${id}`,
              role: 'tab',
              'aria-selected': id === active,
              'aria-controls': 'panel',
              tabindex: id === active ? 0 : -1,
              title: `${program === null ? name : `The program ${program}`}${canClose ? ' (Delete closes the tab)' : ''}`,
              onkeydown: (event) => keyOnTab(event, position),
            },
            program === null ? null : icon('program'),
            element('span', { class: 'name' }, name),
          ),
          canClose
            ? button(
                ['closeTab', id],
                {
                  key: 'close',
                  class: 'close',
                  tabindex: -1,
                  'aria-label': `Close the tab of ${name}`,
                  title: program === null ? 'Close the tab; the graph stays in All graphs' : 'Close the program',
                },
                icon('close'),
              )
            : null,
        ),
      ),
    ),
    button(
      'newGraph',
      {
        class: 'action',
        title: canCreate ? 'Start a new, empty graph in a new tab' : 'There are too many graphs; delete one first',
        disabled: !canCreate,
      },
      icon('plus'),
      element('span', { class: 'label' }, 'New graph'),
    ),
    button(
      'listGraphs',
      { class: 'action', title: 'Every graph, open or not: open, rename or delete them' },
      icon('list'),
      element('span', { class: 'label' }, 'All graphs'),
    ),
  );
  byId('panel').setAttribute('aria-labelledby', `graph-tab-${active}`);
}

// Draws the way from the graph of the tab to the subgraph that it shows.
export function drawPath(levels) {
  const bar = byId('path');
  bar.hidden = levels.length === 1;
  const last = levels.length - 1;
  fill(
    bar,
    bar.hidden
      ? null
      : [
          button(
            ['goToLevel', last - 1],
            { class: 'up', title: 'Back up to the graph containing this one (U)' },
            icon('up'),
            element('span', {}, 'Up'),
          ),
          element(
            'ol',
            {},
            levels.map(({ name, via }, depth) => {
              const title = via === null ? null : `Expanded from ${via}`;
              return element(
                'li',
                {},
                depth === last
                  ? element('span', { 'aria-current': 'location', title }, name)
                  : button(['goToLevel', depth], { title }, name),
              );
            }),
          ),
        ],
  );
}

export function drawFilter(filter) {
  const bar = byId('filter');
  bar.hidden = filter === null;
  if (filter === null) {
    fill(bar);
    return;
  }
  const { tags, all, active, matching, total } = filter;
  const sorted = tags.toSorted((first, second) => first.tag.localeCompare(second.tag, 'en', { sensitivity: 'base' }));
  fill(
    bar,
    element('h2', { id: 'filter-heading' }, 'Filter by tag'),
    element(
      'ul',
      { class: 'tags' },
      sorted.map(({ key, tag, count, hue, on }) =>
        element(
          'li',
          { key },
          button(
            ['toggleTag', key],
            {
              class: 'tag-chip',
              'aria-pressed': on,
              title: count === 1 ? '1 node' : `${count} nodes`,
              style: { '--tag-hue': String(hue) },
            },
            tag,
            element('span', { class: 'count' }, count),
          ),
        ),
      ),
    ),
    element(
      'div',
      { class: 'mode', role: 'group', 'aria-label': 'Show nodes having' },
      button(['matchAllTags', false], { 'aria-pressed': !all }, 'Any tag'),
      button(['matchAllTags', true], { 'aria-pressed': all }, 'All tags'),
    ),
    element(
      'p',
      { class: 'summary', 'aria-live': 'polite' },
      active ? `${matching} of ${total} nodes match` : 'Choose tags to highlight their nodes',
    ),
    button('clearTags', { class: 'clear', disabled: !active }, 'Clear'),
  );
}

export function drawStatus() {
  const { state, text } = view.get('save');
  fill(
    byId('status'),
    element('span', { class: 'counts' }, view.get('counts')),
    element('span', { class: 'hint' }, view.get('hint')),
    element('span', { class: `save-state ${state}` }, text),
  );
}

// ---- over the canvas ----

export function drawNodeTools(tools) {
  if (tools === null) {
    fill(byId('tools-of-node'));
    return;
  }
  const { x, y, width, height, label, hasDetails, connecting, pinned, subgraph } = tools;
  const { readOnly } = view.get('toolbar');
  // Over the card there is only the gap to the row above. Without space there the tools go into the gap below, or
  // beside the card when its details unfold in that gap.
  const placement = y >= 56 ? 'above' : hasDetails ? 'beside' : 'below';
  const places = { above: [x, y - 10], below: [x, y + height + 10], beside: [x + width + 10, y] };
  const [left, top] = places[placement];
  const action = (does, name, text, title, attributes = {}) =>
    button(does, { title, ...attributes }, icon(name), element('span', {}, text));
  fill(
    byId('tools-of-node'),
    element(
      'div',
      {
        class: `node-toolbar ${placement}`,
        role: 'toolbar',
        'aria-label': `Actions for ${label}`,
        style: { left: `${left}px`, top: `${top}px` },
      },
      readOnly
        ? null
        : [
            action('editText', 'edit', 'Edit', 'Edit the text (Enter)', { key: 'edit' }),
            action(
              'connect',
              'connect',
              'Connect',
              'Connect a node, or empty space for a new one: above it becomes a parent, below a child; a connected node is disconnected (L)',
              { key: 'connect', 'aria-pressed': connecting },
            ),
          ],
      pinned
        ? action('togglePin', 'unpin', 'Unpin', 'Let the layout arrange this node again (P)', { 'aria-pressed': true })
        : action('togglePin', 'pin', 'Pin', 'Keep this node where it is (P)', { 'aria-pressed': false }),
      subgraph !== null
        ? action('openSubgraph', 'subgraph', 'Open', `Open the subgraph “${subgraph}” (O)`, { key: 'open' })
        : readOnly
          ? null
          : action('openSubgraph', 'subgraph', 'Expand', 'Expand the node into a graph of its own (O)', { key: 'expand' }),
      readOnly || subgraph === null
        ? null
        : action('unlinkSubgraph', 'unlink', 'Unlink', `Stop expanding into “${subgraph}”; the graph stays in All graphs`, {
            key: 'unlink',
          }),
      readOnly
        ? null
        : action('delete', 'trash', 'Delete', 'Delete the node and its connections (Delete)', { key: 'delete', class: 'danger' }),
    ),
  );
}

// The value of the choice that makes a category, which no identifier of a category has.
const NEW_CATEGORY = 'new category';

export function drawEdgeTools() {
  const tools = view.get('edgeTools');
  if (tools === null) {
    fill(byId('tools-of-edge'));
    return;
  }
  const { x, y, label, category } = tools;
  const { limits, looks } = view.get('app');
  const categories = view.get('categories');
  const naming = view.get('naming');
  const creates = naming?.kind === 'newCategory';
  const current = categories.find(({ id }) => id === category);
  const full = categories.length >= limits.categories;
  function choose({ target }) {
    if (target.value === NEW_CATEGORY) {
      send('nameNewCategory');
      return;
    }
    if (creates) send('stopNaming');
    if (target.value === '') send('plainEdge');
    else send('categorizeEdge', target.value);
  }
  const create = () => send('name', byId('new-category').value);
  fill(
    byId('tools-of-edge'),
    element(
      'div',
      {
        class: 'edge-toolbar',
        role: 'toolbar',
        'aria-label': `Connection from ${label}`,
        style: { left: `${x}px`, top: `${y + 14}px` },
      },
      sample(current?.look ?? null),
      element('label', { class: 'visually-hidden', for: 'edge-category' }, 'Category'),
      element(
        'select',
        {
          id: 'edge-category',
          value: creates ? NEW_CATEGORY : (category ?? ''),
          'aria-describedby': 'edge-look',
          onchange: choose,
        },
        element('option', { key: 'none', value: '' }, 'No category'),
        categories.map(({ id, name }) => element('option', { key: `category ${id}`, value: id }, name)),
        element(
          'option',
          { key: 'new', value: NEW_CATEGORY, disabled: full },
          full ? `New category (at most ${limits.categories})` : 'New category…',
        ),
      ),
      element(
        'span',
        { id: 'edge-look', class: 'visually-hidden' },
        current === undefined ? 'Plain solid line.' : `Drawn as a ${looks[current.look].description}.`,
      ),
      creates
        ? [
            nameField('', {
              id: 'new-category',
              class: 'new-category',
              'aria-label': 'New category name',
              placeholder: 'Category name',
              maxlength: limits.categoryName,
            }),
            button(create, { key: 'add' }, 'Add'),
          ]
        : null,
      button(
        'delete',
        {
          key: 'delete',
          class: 'danger',
          title: 'Remove this connection (Delete)',
          'aria-label': `Remove the connection from ${label}`,
        },
        icon('trash'),
      ),
      creates ? problemText(naming.problem) : null,
    ),
  );
}

let showsLegend = true;

export function drawLegend() {
  const categories = view.get('categories');
  if (categories.length === 0) {
    fill(byId('legend'));
    return;
  }
  const { limits, looks } = view.get('app');
  const naming = view.get('naming');
  const named = naming?.kind === 'category' ? naming.id : null;
  const { readOnly } = view.get('toolbar');
  const toggle = () => {
    showsLegend = !showsLegend;
    drawLegend();
  };
  const row = ({ id, name, look, count }) =>
    element(
      'li',
      { key: id },
      sample(look),
      id === named
        ? nameField(name, { 'aria-label': `New name for ${name}`, maxlength: limits.categoryName })
        : [
            element(
              'span',
              { key: 'name', class: 'name', title: looks[look].description },
              name,
              element('span', { class: 'visually-hidden' }, `, ${looks[look].description},`),
            ),
            element('span', { key: 'count', class: 'count' }, count === 1 ? '1 connection' : `${count} connections`),
            readOnly
              ? null
              : [
                  iconButton(['renameCategory', id], 'edit', `Rename ${name}`, { title: 'Rename' }),
                  iconButton(['deleteCategory', id], 'trash', `Delete the category ${name}`, {
                    class: 'icon-button danger',
                    title: 'Delete the category; its connections stay, without a category',
                  }),
                ],
          ],
    );
  fill(
    byId('legend'),
    element(
      'section',
      { class: 'category-panel', 'aria-labelledby': 'legend-heading' },
      element(
        'h2',
        { id: 'legend-heading' },
        button(
          toggle,
          { class: 'toggle', 'aria-expanded': showsLegend },
          'Connection categories ',
          element('span', { 'aria-hidden': true }, showsLegend ? '▾' : '▸'),
        ),
      ),
      showsLegend
        ? [
            element('ul', {}, categories.map(row)),
            named === null ? null : problemText(naming.problem),
            readOnly ? null : element('p', { key: 'tip', class: 'tip' }, 'Select a connection to set its category.'),
          ]
        : null,
    ),
  );
}

// Draws what connect mode waits for.
export function drawBanner(text) {
  fill(
    byId('banner'),
    text === null
      ? null
      : element(
          'div',
          { class: 'mode-banner' },
          element('span', {}, text),
          button('stopConnecting', {}, 'Cancel'),
        ),
  );
}

// Tells which programs the compiler reads now.
export function drawReading(names) {
  fill(
    byId('reading'),
    names === '' ? null : element('div', { class: 'mode-banner reading', role: 'status' }, `Reading ${names}…`),
  );
}

// Draws the first steps of an empty graph. The graphs of programs are never empty, and nobody adds nodes to them.
export function drawEmptyState() {
  byId('empty').hidden = view.get('nodes').length > 0 || view.get('toolbar').readOnly;
}

// The timers that close the notices which only inform, by number.
const timers = new Map();

export function drawNotices(notices) {
  const numbers = new Set(notices.map(({ number }) => number));
  for (const [number, timer] of timers) {
    if (numbers.has(number)) continue;
    clearTimeout(timer);
    timers.delete(number);
  }
  for (const { number, isError } of notices) {
    if (isError || timers.has(number)) continue;
    timers.set(number, setTimeout(() => send('closeNotice', number), view.get('app').noticeDuration));
  }
  fill(
    byId('notices'),
    notices.map(({ number, isError, message }) =>
      element(
        'div',
        { key: number, class: isError ? 'notice error' : 'notice info', role: isError ? 'alert' : 'status' },
        element('p', {}, message),
        iconButton(['closeNotice', number], 'close', 'Dismiss message'),
      ),
    ),
  );
}

// Tells screen readers what an event did. The text goes away first, so they also read the same one twice.
export function announce({ text }) {
  const place = byId('announcement');
  place.textContent = '';
  setTimeout(() => {
    place.textContent = text;
  });
}
