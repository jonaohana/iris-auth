#!/usr/bin/env sh
# Copy the built server half into an app backend: <backend>/vendored/site-access-server (committed in the app, so
# Docker builds and CI need nothing outside the app's repo). The backend depends on it as
#   "@iris/site-access-server": "file:./vendored/site-access-server"
# and its Dockerfile copies `vendored` before `npm ci` (and into the runtime image).
#   sh scripts/vendor.sh ../../../pixitube/backend [../../../hermes/backend ...]
#   sh scripts/vendor.sh --all        every iris app that uses it
set -eu
HERE="$(cd "$(dirname "$0")/.." && pwd)"
IRIS="$(cd "$HERE/../../.." && pwd)"
APPS="pixitube ganjahub everglee flakeasaurus forsparta hermes papermonsters raindbowscout bringmethemoon iris-control"
(cd "$HERE" && ../node_modules/.bin/tsc -p tsconfig.build.json)
if [ "${1:-}" = "--all" ]; then set -- $(for a in $APPS; do echo "$IRIS/$a/backend"; done); fi
for backend in "$@"; do
  dest="$backend/vendored/site-access-server"
  rm -rf "$dest" && mkdir -p "$dest"
  cp "$HERE/package.json" "$dest/"
  cp -R "$HERE/dist" "$dest/dist"
  echo "vendored @iris/site-access-server $(node -p "require('$HERE/package.json').version") → $dest"
done
