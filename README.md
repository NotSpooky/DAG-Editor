# DAG editor

This is a desktop app for drawing directed acyclic graphs: cards with connections between them, and no cycles. The cards are placed in rows
automatically, and you can pin any card where you want it.

You can add details and tags to a card, or even a whole graph inside it. For connections, there are categories with different lines and
arrowheads.

You can also use it to explore Espuki programs. You will see the files, the functions in each file, and the values and calls in each function.

The app is a translation of VisualizadorDAGs, a web app in Svelte and TypeScript, to Espuki and [Tauri](https://v2.tauri.app).

## Getting started

You will need Rust, clang, the [`espuki` compiler](https://github.com/NotSpooky/Espuki) in your PATH and the [system libraries of
Tauri](https://v2.tauri.app/start/prerequisites/).

```sh
espuki library fetch .
cd src-tauri
cargo run
```

If you get the error "made of more than 16384 types", update your compiler.

To make installers, you will need the Tauri CLI. Change the identifier `com.example.visualizador-dags` in `src-tauri/tauri.conf.json` to your
own, and run `cargo tauri build`.

## Exploring an Espuki program

Click on "Open program", or press Ctrl+O, and choose the file with the `main` function. You will need:

* the `espuki` compiler, in your PATH or in the variable `ESPUKI`
* `espuki-analysis`, in the same folder. You can build it with `./build_analysis.sh` in the Espuki repository
* `zenity`, if you want to use the "Browse…" button. You can also type the path

The program is opened in its own tab, with three levels. To go into a card, double-click on it or press O. To go back, press U.

| Level | Cards | Lines |
| --- | --- | --- |
| Program | files | from a file to the files that it imports |
| File | functions | from a function to the functions that it calls in the same file |
| Function | values and calls | from a value to the call where it's used |

* From the card of a call, you can go into the function, even if it's in another file.
* Select a card to see its code, its type, its callers and the calls to other files. If the value is already known at compile time, you will
  see it too.
* Dashed and dotted lines are used for blocks and for the order of effects. See the legend for the meaning of each one.
* There are tags for the layer of a function (`core`, `shell` or `input`), for recursive functions and for the case of a `match`. Use them in
  the filter above the canvas.
* There can't be cycles in a graph. For functions that call each other in a loop, one of the calls is left out. You can see which one in the
  details of the card.

You can move these cards, but not edit them, and they aren't saved with your graphs. If you change the program, just come back to the app and it
will be loaded again. If there are errors in it, you will keep the previous graphs and see the first error.

Opening a program with 900 functions takes about 3 seconds. With 5000, it takes about half a minute. You can use the rest of the app in the
meantime.

## Your graphs

All your changes are saved automatically in `workspace.json`, in the folder `visualizador-dags` of your data folder. On most Linux systems, that
is `~/.local/share`. You can also open two windows and switch between them.

If you have graphs in the web app, use "Export all" there and "Import" here. The file format is the same, and files from all previous versions
are supported.

If `workspace.json` is ever damaged, you will be asked before starting again with a new graph. The damaged file is kept next to the new one, with
`.unreadable-` and a number in its name.

The list of programs that you opened recently is in `programs.txt`, in the same folder.

## Development

See [docs/how-it-works.md](docs/how-it-works.md) for the design of the app and the contents of each file.

To run the tests, you will also need the analysis tool:

```sh
tests/run.sh /path/to/espuki
```

They use the finished backend and the real compiler, but not the window, because it needs a display. If you change the window or the page, open
the app and try it.
