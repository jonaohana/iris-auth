#!/usr/bin/env sh
# Build @iris/rbac from iris-auth/src/access (claims.ts + accessDoc.ts, copied to src/ which is generated) and copy it
# into app backends as <backend>/vendored/rbac (committed in the app, like site-access-server). The backend depends on
#   "@iris/rbac": "file:./vendored/rbac"
# and its Dockerfile already copies `vendored` before `npm ci`.
#   sh scripts/vendor.sh                  build only
#   sh scripts/vendor.sh ../../../pixitube/backend [...]
#   sh scripts/vendor.sh --all            every app below
set -eu
HERE="$(cd "$(dirname "$0")/.." && pwd)"
IRIS="$(cd "$HERE/../../.." && pwd)"
APPS="iris-control pixitube"
mkdir -p "$HERE/src"
for f in claims accessDoc; do
  { echo "// GENERATED from iris-auth/src/access/$f.ts by rbac/scripts/vendor.sh. Do not edit here."; cat "$HERE/../src/access/$f.ts"; } > "$HERE/src/$f.ts"
done
printf "export * from './claims';\nexport * from './accessDoc';\n" > "$HERE/src/index.ts"
(cd "$HERE" && ../node_modules/.bin/tsc -p tsconfig.build.json)
if [ "${1:-}" = "--all" ]; then set -- $(for a in $APPS; do echo "$IRIS/$a/backend"; done); fi
for backend in "$@"; do
  dest="$backend/vendored/rbac"
  mkdir -p "$dest/dist"
  cp "$HERE/package.json" "$dest/"
  cp "$HERE"/dist/* "$dest/dist/"
  echo "vendored @iris/rbac → $dest"
done
