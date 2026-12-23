# DAG editor

A desktop app to draw and edit directed acyclic graphs: steps as cards, with connections that never form a
cycle. The cards arrange themselves in rows, and you can pin the ones that you want in a certain place.
Nodes can have details, tags and a graph of their own, and connections can have categories with different
lines and arrowheads.

This is a translation of the web app VisualizadorDAGs (Svelte and TypeScript) to
Espuki, with its window in [Tauri](https://v2.tauri.app).

## Open the app

You need Rust, the `espuki` compiler in the PATH, clang, and the
[system libraries of Tauri](https://v2.tauri.app/start/prerequisites/).

```sh
cd src-tauri
cargo run
```

`cargo tauri build` makes the installers, and needs the Tauri CLI. Change the identifier
`com.example.visualizador-dags` in `src-tauri/tauri.conf.json` to your own first.

The compiler must accept long lists of large structs. An older one stops with the message "made of more
than 16384 types", and a newer one builds the app.

## Your graphs

The app saves every change to `workspace.json`, in the folder `visualizador-dags` of your data folder,
which is `~/.local/share` on most Linux systems. Two windows of the app can be open at the same time: each
one takes the graphs that the other saved when it gets the focus again.

The files are the same as the ones of the web app. To move your graphs, use "Export all" there and
"Import" here. Files of all earlier versions also open.

If the saved file cannot be read, the app asks before it starts with a new graph. It keeps the old file
next to the new one, with `.unreadable-` and a number at the end of its name.

## Tests

```sh
tests/run.sh /path/to/espuki
```

This builds each test program of the folder `tests` and runs them side by side. `editor.espuki` uses the
editor as a user does, with the events that the page sends. `program.sh` runs the finished backend and
checks the files that it writes. The tests do not open the window, which needs a display. After a change
in the page or the window, open the app and try it.

## How it works

The backend is an Espuki program that has all of the editor. The page only draws and tells what the user
does, and the window passes the messages between them.

1. The page puts what happens in a queue: a key, a press, a move of the pointer, a typed text. It sends the
   events in a request, with the time, and waits for the answer before it sends more.
2. The backend changes its state with each event, and makes the view from the state again.
3. The answer has only the parts of the view that changed. The page keeps all the parts and draws the ones
   that came.

While something moves, the page asks for the next step at every frame. The text fields keep their own text,
so typing never waits for the backend.

| Files of `backend` | What they have |
| --- | --- |
| `main` | The requests of the window, and the work with files |
| `events` | The names and the values of the events of the page |
| `view` | The parts of the view |
| `state` | The state of the editor, and what happens after every event |
| `commands`, `graph_commands`, `gestures` | What each event does: to one graph, to all the graphs, with the pointer |
| `document`, `workspace`, `history`, `order` | Operations on a graph, on all of them, undo, and cycles |
| `layout`, `edge_routes`, `viewport`, `navigation` | Places of the cards, lines between them, zoom, arrow keys |
| `node_text`, `tags`, `names`, `unicode`, `unicode_tables` | Texts: where a long one splits, tags, names of graphs |
| `format`, `storage`, `saving` | The files: their text, where they are, and when to save |
| `configuration`, `shortcuts`, `looks`, `example`, `types` | Limits and sizes, keys, looks of the categories, the example, the data |
| `tauri` | The library that reads and writes the messages |

| Files of `ui` | What they have |
| --- | --- |
| `main.js` | Which function draws each part of the view |
| `session.js`, `espuki.js` | The queue of events, and the requests |
| `dom.js` | Changes elements until they match a description |
| `canvas.js`, `keyboard.js`, `editor.js` | The pointer and the files, the shortcuts, the fields of a node |
| `cards.js`, `edges.js`, `window.js`, `dialogs.js`, `icons.js` | What each one draws |

Some files must agree on names that no compiler checks. They have the same tag in their comments, so
`grep -rn "@contract page-events" backend ui` finds all the ones that a change must include:

- `@contract page-events`: the names of the events and their values. `backend/events.espuki` defines them.
- `@contract page-view`: the parts of the view and their fields. `backend/view.espuki` defines them.

`scripts/generate_unicode_tables.pl` writes `backend/unicode_tables.espuki` from the tables of Perl.

## The library for the backend

The repository `espuki-tauri` created the app. `backend/tauri.espuki` and `src-tauri/src/backend.rs` are
copies of its files, and both write and read the same messages, so update them together.
