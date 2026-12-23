// Draws elements from descriptions of them: `element(...)` describes one, and `fill` changes the children of a node
// until they are the described ones. It keeps the elements that are already there, so they keep their focus, their
// typed text and their scroll position.

const SVG = 'http://www.w3.org/2000/svg';

// The description that each node was drawn from.
const drawn = new WeakMap();

// Describes an element. Among its attributes:
//   `key`: Its name among its siblings, for the elements of a list and for the ones that must not turn into another one.
//   `mounted`: A function that gets the element once it is in the page.
//   `style`: An object with the names and the values of CSS properties.
//   `value`: The value of a field, which it takes again at every drawing.
//   `on…`: A function that hears an event.
// An attribute that is `null` or `false` is not there. The children can be descriptions, texts, lists of them, and `null`
// or `false` for nothing.
export function element(tag, attributes = {}, ...children) {
  return { tag, attributes, children };
}

let mountedNodes = [];
let depth = 0;

// Gives a node exactly the described children. Only this function may give children to that node.
export function fill(parent, ...children) {
  depth += 1;
  try {
    fillNode(parent, named(children));
  } finally {
    depth -= 1;
  }
  if (depth > 0) return;
  const nodes = mountedNodes;
  mountedNodes = [];
  for (const { node, mounted } of nodes) mounted(node);
}

function fillNode(parent, wanted) {
  const present = new Map([...parent.childNodes].map((node) => [drawn.get(node).name, node]));
  const names = new Set(wanted.map(({ name }) => name));
  for (const [name, node] of present) {
    if (!names.has(name)) node.remove();
  }
  wanted.forEach((description, place) => {
    let node = present.get(description.name);
    if (node === undefined) node = created(description, parent);
    else change(node, description);
    if (parent.childNodes[place] !== node) parent.insertBefore(node, parent.childNodes[place] ?? null);
  });
}

// Changes one node until it is the described one, which must have the same tag.
export function change(node, description) {
  const last = drawn.get(node);
  drawn.set(node, { name: last.name, ...description });
  if (description.tag === undefined) {
    if (last.text !== description.text) node.data = description.text;
    return;
  }
  const { attributes } = description;
  for (const name of Object.keys(last.attributes)) {
    if (!(name in attributes)) setAttribute(node, name, null, last.attributes[name]);
  }
  for (const [name, value] of Object.entries(attributes)) {
    if (name !== 'value') setAttribute(node, name, value, last.attributes[name]);
  }
  fill(node, ...description.children);
  // A list of choices takes only a value that one of its children has, so this goes last.
  if ('value' in attributes && node.value !== attributes.value) node.value = attributes.value;
}

// The descriptions of a list of children, each with a name that no other one has.
function named(children) {
  const counts = new Map();
  return children
    .flat(Infinity)
    .filter((child) => child !== null && child !== undefined && child !== false)
    .map((child) => {
      const description = typeof child === 'object' ? child : { text: String(child) };
      const kind = description.tag ?? 'text';
      if (description.attributes?.key !== undefined) return { ...description, name: `${kind} ${description.attributes.key}` };
      const count = counts.get(kind) ?? 0;
      counts.set(kind, count + 1);
      return { ...description, name: `${kind} number ${count}` };
    });
}

function created(description, parent) {
  if (description.tag === undefined) {
    const node = document.createTextNode(description.text);
    drawn.set(node, description);
    return node;
  }
  const inSvg = description.tag === 'svg' || parent.namespaceURI === SVG;
  const node = inSvg ? document.createElementNS(SVG, description.tag) : document.createElement(description.tag);
  drawn.set(node, { name: description.name, attributes: {}, children: [] });
  // The function of an element runs before the ones of its children: a field takes the focus once its dialog is open.
  const { mounted } = description.attributes;
  if (mounted !== undefined) mountedNodes.push({ node, mounted });
  change(node, description);
  return node;
}

// Hears every event of the elements, and gives it to the function in the last description of its element.
function hear(event) {
  drawn.get(event.currentTarget).attributes[`on${event.type}`]?.(event);
}

function setAttribute(node, name, value, last) {
  if (name === 'key' || name === 'mounted') return;
  if (name.startsWith('on')) {
    node.addEventListener(name.slice(2), hear);
  } else if (name === 'style') {
    for (const property of Object.keys(last ?? {})) {
      if (!(property in (value ?? {}))) node.style.removeProperty(property);
    }
    for (const [property, setting] of Object.entries(value ?? {})) {
      if (last?.[property] !== setting) node.style.setProperty(property, setting);
    }
  } else if (value !== last) {
    // `false` is a value of its own for the attributes of screen readers.
    const absent = value === null || value === undefined || (value === false && !name.startsWith('aria-'));
    if (absent) node.removeAttribute(name);
    else node.setAttribute(name, value === true && !name.startsWith('aria-') ? '' : value);
  }
}
