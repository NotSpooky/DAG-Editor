#!/bin/sh
# Runs the backend as the window does, with requests in its input and a new home folder, and checks the files that it
# writes. The tests in Espuki check the editor; this checks what goes in and out of the program.
#
#   tests/program.sh <program of the backend>
set -eu
program=$1
export HOME=$(mktemp -d)
unset XDG_DATA_HOME XDG_CONFIG_HOME
trap 'rm -r "$HOME"' EXIT
folder=$HOME/.local/share/visualizador-dags
file=$folder/workspace.json
tab=$(printf '\t')

# Runs the program with a request in each argument, `command` or `command value`, and prints its answers.
ask() {
  number=0
  for request in "$@"; do
    number=$((number + 1))
    value=${request#* }
    [ "$value" != "$request" ] || value=null
    printf '%s\t%s\t%s\n' "$number" "${request%% *}" "$value"
  done | "$program"
}
event() {
  printf 'events {"now": 1, "events": [{"name": "%s", "value": %s}]}' "$1" "${2:-null}"
}
# Checks that the text in the input has a pattern.
has() {
  if ! grep -q -- "$2"; then
    echo "FAILED $1"
    exit 1
  fi
}
passed() {
  echo "passed $1"
}

name=should_save_the_graph_and_open_it_again
ask open "$(event loadExample)" save | has "$name" "^3${tab}\|^answer${tab}3${tab}.*Saved on this computer"
has "$name" '"idea"' < "$file"
ask open | has "$name" 'Interview ten potential users'
passed "$name"

name=should_save_the_last_change_when_the_window_closes
ask open "$(event newGraph)" > /dev/null
has "$name" 'Untitled graph (2)' < "$file"
passed "$name"

name=should_give_the_whole_view_again_when_the_page_loads_again
[ "$(ask open "$(event focusNode '"idea"')" open | tail -n 1 | grep -c '"toolbar"')" = 1 ] || has "$name" x < /dev/null
passed "$name"

name=should_write_an_export_to_the_downloads
ask open "$(event exportAll)" | has "$name" 'Saved a copy in '
has "$name" '"format"' < "$(ls "$HOME"/Downloads/graphs-*.json)"
passed "$name"

name=should_refuse_a_request_that_it_does_not_know
ask nothing "$(event nothing)" | grep -c "^refusal${tab}" | has "$name" '^2$'
passed "$name"

name=should_keep_a_file_that_it_cannot_read
printf 'not json' > "$file"
ask open "$(event addNode)" save | has "$name" 'cannot be read'
[ "$(cat "$file")" = 'not json' ] || has "$name" x < /dev/null
ask open "$(event startAnew)" "$(event loadExample)" save > /dev/null
has "$name" 'not json' < "$(ls "$folder"/workspace.json.unreadable-*)"
has "$name" '"idea"' < "$file"
passed "$name"

# More requests than the calls that can wait for each other in an Espuki program (100000).
name=should_run_for_any_number_of_requests
seq 100100 | sed "s/$/${tab}nothing${tab}null/" | "$program" | grep -c '^refusal' | has "$name" '^100100$'
passed "$name"

# Runs the program and sends the requests in the arguments, with a wait after each `-` until the event "changed". The
# compiler ends when it wants, and the program sends that event then.
converse() {
  mkfifo "$HOME/requests"
  "$program" < "$HOME/requests" > "$HOME/answers" &
  running=$!
  exec 3> "$HOME/requests"
  number=0
  events=0
  for request in "$@"; do
    if [ "$request" = - ]; then
      events=$((events + 1))
      tries=0
      while [ "$(grep -c "^event${tab}changed" "$HOME/answers")" -lt "$events" ]; do
        tries=$((tries + 1))
        [ "$tries" -lt 600 ] || break
        sleep 0.05
      done
      continue
    fi
    number=$((number + 1))
    value=${request#* }
    [ "$value" != "$request" ] || value=null
    printf '%s\t%s\t%s\n' "$number" "${request%% *}" "$value" >&3
  done
  exec 3>&-
  wait "$running"
  rm "$HOME/requests"
  cat "$HOME/answers"
}
sample=$HOME/sample
cp -r "$(dirname "$0")/sample" "$sample"

name=should_show_a_program_and_follow_its_changes
rm "$file"
ask open "$(event loadExample)" save > /dev/null
converse open "$(event openProgram '"~/sample/main.espuki"')" - "$(event frame)" > "$HOME/first"
has "$name" 'sample/main.espuki.*4 functions' < "$HOME/first"
has "$name" '^~/sample/main.espuki$' < "$folder/programs.txt"
ask open "$(event askForProgram)" | has "$name" '"recent":\["~/sample/main.espuki"\]'
has "$name" '"idea"' < "$file"
if grep -q 'shapes' "$file"; then has "$name" x < /dev/null; fi
passed "$name"

name=should_read_the_program_again_when_the_window_gets_the_focus
# The first focus reads it again in any case, because the files could change during the first reading.
converse open "$(event openProgram '"~/sample/main.espuki"')" - refresh - refresh - "$(event frame)" > "$HOME/again"
[ "$(grep -c "^event${tab}changed" "$HOME/again")" = 3 ] || has "$name" x < /dev/null
passed "$name"

name=should_tell_the_problems_of_a_program
echo 'print 1 plus.' >> "$sample/main.espuki"
converse open "$(event openProgram '"~/sample/main.espuki"')" - "$(event frame)" | has "$name" '"programFailure":{"message":"[^"]*error'
passed "$name"

name=should_tell_that_the_compiler_is_missing
ESPUKI=$HOME/nothing converse open "$(event openProgram '"~/sample/main.espuki"')" - "$(event frame)" | has "$name" 'did not run. Install Espuki'
passed "$name"

name=should_end_at_once_when_the_window_closes_while_the_compiler_works
printf '#!/bin/sh\nexec sleep 5\n' > "$HOME/slow"
chmod +x "$HOME/slow"
start=$(date +%s)
ESPUKI=$HOME/slow converse open "$(event openProgram '"~/sample/main.espuki"')" "$(event newGraph)" | has "$name" '"reading":"sample/main.espuki"'
[ $(($(date +%s) - start)) -lt 3 ] || has "$name" x < /dev/null
has "$name" 'Untitled graph' < "$file"
passed "$name"
