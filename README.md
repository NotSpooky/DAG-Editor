# DAG editor

A desktop app to draw and edit directed acyclic graphs: steps as cards, with connections that never form a
cycle. The cards arrange themselves in rows, and you can pin the ones that you want in a certain place.
Nodes can have details, tags and a graph of their own, and connections can have categories with different
lines and arrowheads.

It also shows Espuki programs as graphs: the files, the functions of each file, and the values and calls of
each function.

This is a translation of the web app VisualizadorDAGs (Svelte and TypeScript) to
Espuki, with its window in [Tauri](https://v2.tauri.app).

## Open the app

You need Rust, the `espuki` compiler in the PATH, clang, and the
[system libraries of Tauri](https://v2.tauri.app/start/prerequisites/).

```sh
espuki library fetch .
cd src-tauri
cargo run
```

The first command copies the libraries of the app. A clone needs it once.

`cargo tauri build` makes the installers, and needs the Tauri CLI. Change the identifier
`com.example.visualizador-dags` in `src-tauri/tauri.conf.json` to your own first.

The compiler must accept long lists of large structs. An older one stops with the message "made of more
than 16384 types", and a newer one builds the app.

## Graphs of Espuki programs

Press "Open program" or Ctrl+O and give the file that has the function `main`. The app needs two programs of
the Espuki repository while it runs:

- the compiler `espuki`, from the PATH or from the path in the variable `ESPUKI`;
- the analysis tool `espuki-analysis`, in the same folder as the compiler. `./build_analysis.sh` builds it.

The button "Browse…" also needs `zenity`. Without it you can write the path.

A program opens in a tab of its own with three levels. Double-click a card, or press O, to go in, and press U
to go back up.

| Level | A card is | A line goes |
| --- | --- | --- |
| Program | A file | From a file to one that it imports |
| File | A function | From a function to one that it calls in the same file |
| Function | A value or a call | From a value to the call that uses it |

- The card of a call opens the function that it calls, also when that function is in another file.
- Select a card to read its details: the whole code, the type, the value when the compiler already knows it,
  the calls to other files and the callers.
- Dashed and dotted lines show what goes into a block, what comes out of it, and the order of the effects.
  The legend tells which line is which.
- Tags mark the layer of a function (`core`, `shell` or `input`), the recursive ones and the case of a
  `match` that a value belongs to. The filter over the canvas uses them.
- A graph here has no cycles, so it leaves out the call that closes a loop of calls. The details of the card
  tell which one it is.

These graphs only change when the files change. You can move the cards, but not edit them, and the app does
not save them with your graphs. When the window gets the focus again, it looks at the files and reads the
program again if one is different. If the program has problems then, the graphs stay as they were and a
message tells the first problem. The compiler takes about 3 seconds for a program with 900 functions and
half a minute for one with 5000. You can go on with other graphs meanwhile.

## Your graphs

The app saves every change to `workspace.json`, in the folder `visualizador-dags` of your data folder,
which is `~/.local/share` on most Linux systems. Two windows of the app can be open at the same time: each
one takes the graphs that the other saved when it gets the focus again.

The files are the same as the ones of the web app. To move your graphs, use "Export all" there and
"Import" here. Files of all earlier versions also open.

The file `programs.txt` of the same folder has the paths of the last programs that you opened.

If the saved file cannot be read, the app asks before it starts with a new graph. It keeps the old file
next to the new one, with `.unreadable-` and a number at the end of its name.

## Tests

```sh
tests/run.sh /path/to/espuki
```

This builds each test program of the folder `tests` and runs them side by side. `editor.espuki` uses the
editor as a user does, with the events that the page sends, and `programs.espuki` does the same with the
graphs of the program in `tests/sample`. `program.sh` runs the finished backend with the real compiler and
checks the files that it writes. So the tests need the analysis tool too. The tests do not open the window,
which needs a display. After a change in the page or the window, open the app and try it.

## How it works

The backend is an Espuki program that has all of the editor. The page only draws and tells what the user
does, and the window passes the messages between them.

1. The page puts what happens in a queue: a key, a press, a move of the pointer, a typed text. It sends the
   events in a request, with the time, and waits for the answer before it sends more.
2. The backend changes its state with each event, and makes the view from the state again.
3. The answer has only the parts of the view that changed. The page keeps all the parts and draws the ones
   that came.

The compiler and the dialog to choose a file take a while, so the backend runs them in async blocks and goes on
with other requests. When one of them ends, the backend sends the event `changed`, and the page asks for the
new parts of the view.

While something moves, the page asks for the next step at every frame. The text fields keep their own text,
so typing never waits for the backend.

| Files of `backend` | What they have |
| --- | --- |
| `main` | The requests of the window, and the work with files |
| `events` | The names and the values of the events of the page |
| `view` | The parts of the view |
| `state` | The state of the editor, and what happens after every event |
| `commands`, `graph_commands`, `gestures` | What each event does: to one graph, to all the graphs, with the pointer |
| `compiler` | Runs the Espuki compiler and the dialog to choose a file |
| `program_source`, `program_graphs`, `programs` | Espuki programs: what the compiler tells, the graphs that show it, and opening, following and closing a program |
| `document`, `workspace`, `history`, `order` | Operations on a graph, on all of them, undo, and cycles |
| `layout`, `edge_routes`, `viewport`, `navigation` | Places of the cards, lines between them, zoom, arrow keys |
| `node_text`, `tags`, `names`, `unicode`, `unicode_tables` | Texts: where a long one splits, tags, names of graphs |
| `format`, `storage`, `saving` | The files: their text, where they are, and when to save |
| `configuration`, `shortcuts`, `looks`, `example`, `types` | Limits and sizes, keys, looks of the categories, the example, the data |
| `json_fields` | Fields of JSON objects with their types |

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

`backend/program_source.espuki` reads the text of `espuki graph --json`. The repository of Espuki describes
that text in its `COMMANDS.md`, so a change there needs one here.

`scripts/generate_unicode_tables.pl` writes `backend/unicode_tables.espuki` from the tables of Perl.

## The library for the backend

The repository `espuki-tauri` created the app. `libraries.espuki` lists its library, whose copy goes to
`.espuki/libraries`, and `src-tauri/src/backend.rs` is a copy of a file of its template. Both write and read
the same messages, so update them together:

```sh
espuki library add . tauri <path or address of espuki-tauri> <commit>
```
