#!/bin/sh
# Run from a clean source checkout after the Node 24 dist and doc builds.
set -eu
output=${1:?Usage: sh tests/integration/packages.sh OUTPUT_DIRECTORY}
mkdir -p "$output"
output=$(cd "$output" && pwd)
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
version=$(node -p 'require("./package.json").version')
tgz=$(npm pack --ignore-scripts --silent --pack-destination "$stage")
zipfile="zui-$version-dist.zip"
zip -Xqr "$stage/$zipfile" dist
mkdir "$stage/npm" "$stage/zip"
tar -xzf "$stage/$tgz" -C "$stage/npm"
unzip -q "$stage/$zipfile" -d "$stage/zip"
diff -qr dist "$stage/npm/package/dist"
diff -qr dist "$stage/zip/dist"

# Exercise the source installation from the published tarball without checkout dependencies.
(
    cd "$stage/npm/package"
    npm --prefix tools/builder ci --no-audit --no-fund
    npm run build -- dist
    npm run build -- doc
)
node tests/integration/compare-builds.cjs . "$stage/npm/package"
mv "$stage/$tgz" "$stage/$zipfile" "$output/"
