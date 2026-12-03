#!/bin/zsh -l
# Opens the editor like an app: reuses the copy already running (it reloads its own code by itself),
# then opens a Chrome window with no tabs. Used by "Dudu Editor.app" (scripts/make_app.sh).
cd "$(dirname "$0")/.." || exit 1
PORT="${DUDU_PORT:-5180}"
URL="http://localhost:$PORT"
say_problem() { osascript -e "display dialog \"$1\" with title \"Dudu Editor\" buttons {\"OK\"} default button 1" >/dev/null; exit 1; }
command -v npm >/dev/null || say_problem "Node.js is not installed. Ask Claude to set it up."
PID="$(lsof -nP -iTCP:$PORT -sTCP:LISTEN -t | head -1)"
# New log when the old one passes 20 MB (2026-12-01, backup check: it had reached 422 MB of page-reload lines).
# The old log is kept in "_old logs" (left out of backups; older ones go to the Trash only through storage_tidy.py).
if [ -f .editor.log ] && [ "$(stat -f%z .editor.log)" -gt 20000000 ]; then
  mkdir -p "_old logs"
  OLD="_old logs/$(date +%y%m%d_%H%M)_editor.log"
  if [ -z "$PID" ]; then mv .editor.log "$OLD"; else cp .editor.log "$OLD" && : > .editor.log; fi
fi
if [ -n "$PID" ]; then
  ps -o command= -p "$PID" | grep -q vite || say_problem "Another program is using port $PORT. Close it and try again."
fi
if [ -z "$PID" ]; then
  [ -d node_modules ] || npm install >> .editor.log 2>&1
  BROWSER=none nohup npm run editor -- --port "$PORT" --strictPort >> .editor.log 2>&1 &
  disown
fi
for i in {1..120}; do curl -s -o /dev/null "$URL" && break; sleep 0.25; done
curl -s -o /dev/null "$URL" || say_problem "The editor did not start. Ask Claude to look at .editor.log in the editor folder."
[ -n "$DUDU_NO_WINDOW" ] && exit 0
open -na "Google Chrome" --args --app="$URL" 2>/dev/null || open "$URL"
