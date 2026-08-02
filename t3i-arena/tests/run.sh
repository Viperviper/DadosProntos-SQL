#!/usr/bin/env bash
# Suite de smoke do T3i ARENA (Playwright + Chromium headless).
# Requisito: npm i -g playwright (ou local) com Chromium instalado.
set -e
cd "$(dirname "$0")"
mkdir -p www/demo www/prod www/load
for d in demo prod load; do
  cp ../index.html ../style.css ../script.js ../sw.js ../manifest.webmanifest ../icon.svg "www/$d/"
done
cp config-demo.js www/demo/config.js
cp config-prod.js www/prod/config.js
cp config-load.js www/load/config.js
NP="${NODE_PATH:-$(npm root -g)}"
for t in smoke smoke-unit smoke-score smoke-op smoke-hist smoke-modos smoke-ai smoke-telao smoke-load smoke-i18n smoke-pwa; do
  echo "=== $t ==="
  NODE_PATH="$NP" node "$t.js"
done
echo "TODAS AS SUITES PASSARAM"
