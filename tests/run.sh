#!/bin/sh
# Builds the test programs of this folder as native programs and runs them side by side. A test program prints a line
# for each test and fails when one of them fails.
#
#   tests/run.sh <espuki> [names...]    all of them, or only the named ones, such as `shared`
set -u
espuki=$1
shift
cd "$(dirname "$0")/.." || exit 1
build=$(mktemp -d)
trap 'rm -r "$build"' EXIT
if [ $# -eq 0 ]; then
  for file in tests/*.espuki; do
    name=$(basename "$file" .espuki)
    [ "$name" = checks ] || set -- "$@" "$name"
  done
fi
run_test() {
  if "$espuki" build "tests/$1.espuki" "$build/$1" > "$build/$1.log" 2>&1 && "$build/$1" > "$build/$1.out" 2>&1; then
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
