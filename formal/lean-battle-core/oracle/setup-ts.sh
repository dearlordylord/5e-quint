#!/usr/bin/env bash
# Builds oracle/.engine/engine.mjs: the TypeScript engine of the main repository as one file for Node, in about a second.
# Needs the packages that `pnpm install` puts into the main repository. Writes nothing there. oracle/run.sh calls it.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
. "$here/pin.sh"
esbuild="$repo/node_modules/.bin/esbuild"
[[ -x $esbuild ]] || { echo "no packages in $repo: run pnpm install --frozen-lockfile there, or set ORACLE_ENGINE"; exit 2; }

mkdir -p "$here/.engine"
new="$(mktemp -d "$here/.engine/new.XXXXXX")"
trap 'rm -rf "$new"' EXIT
# From standard input, so that esbuild resolves the imports of the entry in the working directory.
cd "$repo/packages/character-battle-runtime/src"
"$esbuild" --bundle --loader=ts --platform=node --format=esm --target=node22 --log-level=warning \
  --outfile="$new/engine.mjs" < "$here/adapters/engine-entry.ts"
echo "$pin" > "$new/commit"
mv "$new/engine.mjs" "$new/commit" "$here/.engine/"
