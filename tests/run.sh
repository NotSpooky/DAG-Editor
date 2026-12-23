#!/bin/sh
# Builds the test programs of this folder as native programs and runs them side by side. A test program prints a line
# for each test and fails when one of them fails. `program` builds the backend and runs tests/program.sh with it.
#
#   tests/run.sh <espuki> [names...]    all of them, or only the named ones, such as `shared`
set -u
espuki=$1
shift
cd "$(dirname "$0")/.." || exit 1
build=$(mktemp -d)
trap 'rm -r "$build"' EXIT
# The compiler that the app calls, and the graphs of the program of the folder `sample`.
export ESPUKI=$espuki SAMPLE_GRAPHS=$build/sample.jsonl
"$espuki" graph --json tests/sample/main.espuki > "$SAMPLE_GRAPHS" || exit 1
if [ $# -eq 0 ]; then
  for file in tests/*.espuki; do
    name=$(basename "$file" .espuki)
    case $name in checks | user) ;; *) set -- "$@" "$name" ;; esac
  done
  set -- "$@" program
fi
run_test() {
  source=tests/$1.espuki
  run=$build/$1
  if [ "$1" = program ]; then
    source=backend/main.espuki
    run="tests/program.sh $build/$1"
  fi
  # `run` can be a script with its argument, so the shell must split it.
  if "$espuki" build "$source" "$build/$1" > "$build/$1.log" 2>&1 && $run > "$build/$1.out" 2>&1; then
    echo "passed $1 ($(grep -c '^passed' "$build/$1.out") tests)"
  else
    echo "FAILED $1"
    [ -f "$build/$1.out" ] && grep -v '^passed' "$build/$1.out" || grep -v 'note:' "$build/$1.log"
    return 1
  fi
}
pids=""
for name in "$@"; do
  run_test "$name" &
  pids="$pids $!"
done
status=0
for pid in $pids; do wait "$pid" || status=1; done
exit "$status"
