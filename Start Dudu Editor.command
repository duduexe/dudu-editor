#!/bin/bash
# Double-click to open the Dudu editing page in Chrome (http://localhost:5180).
cd "$(dirname "$0")"
if ! command -v npm >/dev/null 2>&1; then
  echo "Node.js is not installed. Ask Claude to set it up."; read -r -p "Press Enter to close"; exit 1
fi
[ -d node_modules ] || npm install
npm run editor
