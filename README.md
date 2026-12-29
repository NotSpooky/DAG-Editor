# DAG editor

A desktop app to draw and edit directed acyclic graphs: steps as cards, with connections that never form a
cycle. The app arranges the cards in rows, and you can pin the ones that you want in a certain place. Nodes
can have details, tags and a graph of their own, and connections can have categories with different lines and
arrowheads.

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

The first command copies the libraries of the app. Run it once in each clone.

To make installers, change the identifier `com.example.visualizador-dags` in `src-tauri/tauri.conf.json` to
your own and run `cargo tauri build`. You need the Tauri CLI for it.

If the build stops with the message "made of more than 16384 types", your compiler is too old, so update it.

## Graphs of Espuki programs

Press "Open program" or Ctrl+O and choose the file that has the function `main`. The app needs two programs of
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
- Dashed and dotted lines show what goes into a block, what comes out of it, and the order of the effects. The
  legend explains each kind of line.
- Tags mark the layer of a function (`core`, `shell` or `input`), whether it is recursive, and the case of a
  `match` that a value belongs to. You can filter by them over the canvas.
- A graph here has no cycles, so it leaves out the call that closes a loop of calls. You can see which one it
  is in the details of the card.

You can move the cards of these graphs but not edit them, and the app does not save them with your graphs.
When you come back to the window, the app checks the files and reads the program again if one is different. If
the program has errors then, you keep the graphs as they were and see a message with the first error. The
compiler takes about 3 seconds for a program with 900 functions and half a minute for one with 5000. Meanwhile
you can work on other graphs.

## Your graphs

The app saves every change to `workspace.json`, in the folder `visualizador-dags` of your data folder, which
is `~/.local/share` on most Linux systems. You can have two windows of the app open: when you switch to one,
it loads the graphs that you saved in the other.

The web app has the same file format. To move your graphs, use "Export all" there and "Import" here. You can
also open the files of all earlier versions.

The file `programs.txt` of the same folder has the paths of the last programs that you opened.

If the saved file cannot be read, the app asks before it starts with a new graph. It keeps the old file
next to the new one, with `.unreadable-` and a number at the end of its name.

## Tests

```sh
tests/run.sh /path/to/espuki
```

This builds each test program of the folder `tests` and runs them side by side. In `editor.espuki`, the editor
gets the same events that the page sends for a user, and `programs.espuki` does the same with the graphs of
the program in `tests/sample`. `program.sh` runs the finished backend with the real compiler and checks the
files that it writes, so you also need the analysis tool. The tests do not open the window, because that needs
a display. After you change the page or the window, open the app and try it.

## How it works

The whole editor is in the backend, an Espuki program. The page only draws and reports what the user does, and
the window passes the messages between them.

1. The page puts what happens in a queue: a key, a press, a move of the pointer, a typed text. It sends the
   events in a request, with the time, and waits for the answer before it sends more.
2. The backend changes its state with each event, and makes the view from the state again.
3. The answer has only the parts of the view that changed. The page keeps all the parts and draws the new
   ones.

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
| `program_source`, `program_graphs`, `programs` | Espuki programs: the output of the compiler, the graphs that show it, and opening, following and closing a program |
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

Some files must agree on names that no compiler checks. They have the same tag in their comments, so you can
find all the files that you have to change together with `grep -rn "@contract page-events" backend ui`:

- `@contract page-events`: the names of the events and their values. `backend/events.espuki` defines them.
- `@contract page-view`: the parts of the view and their fields. `backend/view.espuki` defines them.

`backend/program_source.espuki` reads the text of `espuki graph --json`. That text is described in
`COMMANDS.md` of the Espuki repository, so a change there needs one here.

`scripts/generate_unicode_tables.pl` writes `backend/unicode_tables.espuki` from the tables of Perl.

## The library for the backend

We created the app with `espuki-tauri`. Its library is listed in `libraries.espuki` and copied to
`.espuki/libraries`, and `src-tauri/src/backend.rs` comes from its template. Both use the same messages, so
update them together:

```sh
espuki library add . tauri <path or address of espuki-tauri> <commit>
```
