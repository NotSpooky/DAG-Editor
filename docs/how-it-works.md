# How it works

The editor itself is an Espuki program, the backend. The page is only for drawing and for the mouse and the keyboard, and all the messages
between them go through the window.

1. When you press a key, click or move the pointer, the page adds an event to a queue. It sends the events together, with the time, and waits
   for the answer before sending more.
2. The backend updates its state with each event, and then builds the view again.
3. Only the parts of the view that are different are sent back and drawn.

During an animation, the page asks for the next step on every frame. Text fields keep their own text, and there is no delay while you type.

The compiler and the file dialog are slow, and they run in async blocks. At the end, the backend sends the event `changed`, and the page asks for
the new parts of the view.

## Files

| `backend` | Contents |
| --- | --- |
| `main` | requests from the window, and work with files |
| `events` | names and values of the events of the page |
| `view` | the parts of the view |
| `state` | the state of the editor, and the steps after each event |
| `commands`, `graph_commands`, `gestures` | the effect of each event on one graph, on all of them, or with the pointer |
| `compiler` | running the Espuki compiler and the file dialog |
| `program_source`, `program_graphs`, `programs` | Espuki programs: reading the output of the compiler, building the graphs, and opening and closing programs |
| `document`, `workspace`, `history`, `order` | operations on one graph and on all of them, undo, and cycles |
| `layout`, `edge_routes`, `viewport`, `navigation` | positions of the cards, lines, zoom, and arrow keys |
| `node_text`, `tags`, `names`, `unicode`, `unicode_tables` | splitting long texts, tags, and names of graphs |
| `format`, `storage`, `saving` | the format of the files, their location, and when to save them |
| `configuration`, `shortcuts`, `looks`, `example`, `types` | limits and sizes, shortcuts, styles of the categories, the example graph, and data types |
| `json_fields` | typed fields of JSON objects |

| `ui` | Contents |
| --- | --- |
| `main.js` | the function for each part of the view |
| `session.js`, `espuki.js` | the event queue, and requests |
| `dom.js` | updating elements to match a description |
| `canvas.js`, `keyboard.js`, `editor.js` | the pointer and dropped files, shortcuts, and the fields of a node |
| `cards.js`, `edges.js`, `window.js`, `dialogs.js`, `icons.js` | drawing |

## Making changes

Some names are used in both the backend and the page, and the compiler can't check that they match. If you change one, change it everywhere. Search
for its tag, for example with `grep -rn "@contract page-events" backend ui`:

* `@contract page-events`: the events and their values, defined in `backend/events.espuki`
* `@contract page-view`: the parts of the view and their fields, defined in `backend/view.espuki`

The input of `backend/program_source.espuki` is the output of `espuki graph --json`. The format is described in `COMMANDS.md` of the Espuki
repository. If it changes there, update it here.

To generate `backend/unicode_tables.espuki` from the tables of Perl, use `scripts/generate_unicode_tables.pl`.

## Tests

| File in `tests` | What is tested |
| --- | --- |
| `editor.espuki` | the editor, with the same events that a user would cause |
| `programs.espuki` | the graphs of the program in `tests/sample` |
| `program.sh` | the finished backend with the real compiler, and the files that it saves |

## Updating the library

We made this app with `espuki-tauri`. To update its library, run this command, and also copy the new `src-tauri/src/backend.rs` from the template.
They must be from the same version.

```sh
espuki library add . tauri https://github.com/NotSpooky/Espuki-Tauri.git <commit>
```

The library is listed in `libraries.espuki`, with a copy in `.espuki/libraries`.
