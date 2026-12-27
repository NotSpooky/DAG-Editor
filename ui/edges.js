// The edges of the graph under the cards, the arrow that the user draws, and the samples of the looks of categories.
// Screen readers skip the edges: each card describes its connections, and the toolbar of an edge describes it. The
// attributes `data-source` and `data-target` tell `canvas.js` which edge is under the pointer.
// @contract page-view

import { change, element, fill } from './dom.js';
import { view } from './session.js';

// The arrowheads, by the names of the shapes in `backend/looks.espuki`. The tip is at 9, 5.
const SHAPES = {
  diamond: [element('path', { d: 'M 1 5 L 5 1 L 9 5 L 5 9 z', fill: 'currentColor' })],
  circle: [element('circle', { cx: 5.5, cy: 5, r: 3.5, fill: 'currentColor' })],
  square: [element('path', { d: 'M 2 2 H 9 V 8 H 2 z', fill: 'currentColor' })],
  chevron: [outline('path', { d: 'M 2 1 L 9 5 L 2 9', 'stroke-width': 1.8 })],
  bar: [
    element('path', { d: 'M 0 1.5 L 6 5 L 0 8.5 z', fill: 'currentColor' }),
    outline('path', { d: 'M 8.5 0.5 V 9.5', 'stroke-width': 1.8 }),
  ],
  ring: [outline('circle', { cx: 5.5, cy: 5, r: 3.2, 'stroke-width': 1.7, class: 'hollow' })],
  hollowDiamond: [outline('path', { d: 'M 1.5 5 L 5 1.5 L 8.5 5 L 5 8.5 z', 'stroke-width': 1.6, class: 'hollow' })],
  doubleChevron: [outline('path', { d: 'M 0.5 1.5 L 5 5 L 0.5 8.5 M 5 1.5 L 9.5 5 L 5 8.5', 'stroke-width': 1.6 })],
};

function outline(tag, attributes) {
  return element(tag, { fill: 'none', stroke: 'currentColor', 'stroke-linejoin': 'round', ...attributes });
}

const list = document.getElementById('edges');
const arrow = document.getElementById('arrow');

const color = (look) => `var(--edge-category-${look})`;
const head = (name) => `url(#head-${name})`;

function marker(name, size, attributes, ...shapes) {
  return element(
    'marker',
    {
      id: `head-${name}`,
      viewBox: '0 0 10 10',
      refX: 9,
      refY: 5,
      markerWidth: size,
      markerHeight: size,
      markerUnits: 'userSpaceOnUse',
      orient: 'auto',
      ...attributes,
    },
    ...shapes,
  );
}

// Draws the arrowheads, which the edges and the samples use by their names.
export function drawArrowheads({ looks }) {
  fill(
    document.getElementById('arrowheads'),
    ['plain', 'accent', 'danger'].map((name) =>
      marker(name, 10, { class: `head ${name}` }, element('path', { d: 'M 0 1 L 9 5 L 0 9 z' })),
    ),
    looks.map((look, place) => marker(`look-${place}`, 11, { style: { color: color(place) } }, SHAPES[look.marker])),
  );
}

// The dashes and the head of the line of a look. A line without one is `plain`.
const lineOf = (look, plain) => (look === null
  ? { 'stroke-dasharray': null, 'marker-end': head(plain) }
  : { 'stroke-dasharray': view.get('app').looks[look].dash, 'marker-end': head(`look-${look}`) });

// Describes a short sample of a look, or of an edge without a category when it is `null`.
export function sample(look) {
  return element(
    'svg',
    { class: 'edge-sample', viewBox: '0 0 46 12', 'aria-hidden': true },
    element('path', {
      d: 'M 2 6 H 43',
      style: { stroke: look === null ? 'var(--edge)' : color(look) },
      ...lineOf(look, 'plain'),
    }),
  );
}

function edge(key) {
  const { source, target, look, selected, highlighted, dimmed } = view.get(`edge:${key}`);
  const emphasis = selected ? 'selected' : highlighted ? 'highlighted' : '';
  const looks = look === null ? '' : 'categorized';
  return element(
    'g',
    {
      key,
      class: `edge ${emphasis} ${looks} ${dimmed ? 'dimmed' : ''}`,
      'data-source': source,
      'data-target': target,
    },
    element('path', { class: 'hit-area' }),
    // A category keeps its color when its edge is selected, so a halo behind the line shows that.
    look === null ? null : element('path', { key: 'halo', class: 'halo' }),
    element('path', {
      key: 'line',
      class: 'line',
      style: look === null ? {} : { stroke: color(look) },
      ...lineOf(look, emphasis === '' ? 'plain' : 'accent'),
    }),
  );
}

// The groups of the edges, by key.
let groups = new Map();

function drawRoute(key) {
  const route = view.get(`route:${key}`);
  for (const path of groups.get(key).children) path.setAttribute('d', route);
}

// Draws all edges, or only the ones with changes when the list of them is the same. `changed` has the keys of the edges
// with a new appearance, and `moved` of the ones with a new way.
export function drawEdges(isNewList, changed, moved) {
  if (isNewList) {
    const keys = view.get('edges');
    fill(list, keys.map(edge));
    groups = new Map(keys.map((key, place) => [key, list.children[place]]));
    keys.forEach(drawRoute);
    return;
  }
  for (const key of changed) change(groups.get(key), edge(key));
  for (const key of new Set([...changed, ...moved])) drawRoute(key);
}

// Draws the arrow that follows the pointer.
export function drawArrow(shown) {
  fill(
    arrow,
    shown === null
      ? null
      : element('path', {
          class: `arrow ${shown.refused ? 'refused' : ''}`,
          d: shown.path,
          'marker-end': head(shown.refused ? 'danger' : 'accent'),
        }),
  );
}
