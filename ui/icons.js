// The icons: lines on a grid of 24 by 24, as large as the text around them. Screen readers skip them, so the control
// around an icon needs a name of its own.

import { element } from './dom.js';

const PATHS = {
  plus: ['M12 5v14', 'M5 12h14'],
  undo: ['M9 14 4 9l5-5', 'M4 9h10.5a5.5 5.5 0 0 1 0 11H11'],
  redo: ['m15 14 5-5-5-5', 'M20 9H9.5a5.5 5.5 0 0 0 0 11H13'],
  zoomIn: ['M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z', 'm20 20-4-4', 'M11 8v6', 'M8 11h6'],
  zoomOut: ['M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z', 'm20 20-4-4', 'M8 11h6'],
  fit: ['M4 9V4h5', 'M15 4h5v5', 'M20 15v5h-5', 'M9 20H4v-5'],
  pin: ['M9 3h6', 'M10 3v6l-3 4h10l-3-4V3', 'M12 13v8'],
  unpin: ['M9 3h6', 'M10 3v6l-3 4h10l-3-4V3', 'M12 13v8', 'M3 3l18 18'],
  connect: ['M6 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4z', 'M7.5 7.5 17 17', 'M17 11v6h-6'],
  edit: ['M4 20h4L19 9l-4-4L4 16z', 'm13 7 4 4'],
  trash: ['M4 7h16', 'M10 11v6', 'M14 11v6', 'M6 7l1 13h10l1-13', 'M9 7V4h6v3'],
  import: ['M12 3v12', 'm7 10 5 5 5-5', 'M5 21h14'],
  export: ['M12 15V3', 'm7 8 5-5 5 5', 'M5 21h14'],
  help: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6', 'M12 17h.01'],
  close: ['M6 6l12 12', 'M18 6 6 18'],
  subgraph: ['M4 4h7v7H4z', 'M13 13h7v7h-7z', 'M7.5 11v4.5a2 2 0 0 0 2 2H13'],
  unlink: ['M4 4h7v7H4z', 'M13 13h7v7h-7z', 'M3 21 21 3'],
  up: ['m6 14 6-6 6 6'],
  program: ['m8 7-5 5 5 5', 'm16 7 5 5-5 5', 'm14 4-4 16'],
  list: ['M9 6h11', 'M9 12h11', 'M9 18h11', 'M4.5 6h.01', 'M4.5 12h.01', 'M4.5 18h.01'],
  graph: [
    'M12 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
    'M6 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
    'M18 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
    'M11 6.7 7 17.3',
    'M13 6.7l4 10.6',
    'M8 19h8',
  ],
};

// Describes an icon by its name in the list above.
export function icon(name) {
  return element(
    'svg',
    { class: 'icon', viewBox: '0 0 24 24', 'aria-hidden': true },
    PATHS[name].map((path) => element('path', { d: path })),
  );
}
