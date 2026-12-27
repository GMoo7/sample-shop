#!/bin/sh
# ==========================================================================
#  START SHOP (Mac and Linux)
#
#  In a terminal, inside the shop folder, type:     sh start-shop.sh
#  Another port:                                    sh start-shop.sh 3000
#
#  It starts a small web server that only this computer can reach and opens
#  the shop in your browser. It uses Python if it is installed, otherwise
#  Node.js. If neither is installed it simply opens index.html.
#
#  To stop the shop: press Ctrl+C in the terminal, or close the terminal.
# ==========================================================================
cd "$(dirname "$0")" || exit 1

PORT="${1:-8080}"
URL="http://127.0.0.1:$PORT/"

open_browser() {
  if command -v open >/dev/null 2>&1; then open "$1"
  elif command -v xdg-open >/dev/null 2>&1; then xdg-open "$1" >/dev/null 2>&1
  else echo "Open this address in your browser: $1"
  fi
}

RUNNER=""
if command -v python3 >/dev/null 2>&1; then RUNNER="python3"
elif command -v python >/dev/null 2>&1 && python -c "import sys; sys.exit(0 if sys.version_info[0] >= 3 else 1)" >/dev/null 2>&1; then RUNNER="python"
elif command -v node >/dev/null 2>&1; then RUNNER="node"
fi

if [ -z "$RUNNER" ]; then
  echo "Python and Node.js were not found, so the shop opens straight from the folder."
  open_browser "$(pwd)/index.html"
  exit 0
fi

echo ""
echo "  ------------------------------------------------------------"
echo "   The shop is running at   $URL"
echo "   Admin panel:             ${URL}admin/"
echo ""
echo "   TO STOP THE SHOP: press Ctrl+C (or close this window)."
echo "  ------------------------------------------------------------"
echo ""

# open the browser two seconds after the server starts
( sleep 2; open_browser "$URL" ) &

if [ "$RUNNER" = "node" ]; then
  exec node tools/serve.mjs "$PORT" --quiet
else
  exec "$RUNNER" -m http.server "$PORT" --bind 127.0.0.1
fi
