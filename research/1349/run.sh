#!/usr/bin/env bash
set -euo pipefail
kit=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
[[ $# == 1 && ( $1 == good || $1 == red ) ]] || { echo 'Usage: bash research/1349/run.sh good|red (from repository root)' >&2; exit 2; }
mode=$1
[[ -z $(git rev-parse --show-prefix) ]] || { echo 'Run from the repository root.' >&2; exit 2; }
pin=7fc1b91ee804172f2656438545a92fa7f23b648e
# Research-only commits are allowed; the executable project must match the pin.
git diff --quiet "$pin" -- . ':(exclude)research/1349' || { echo 'Project files differ from the pinned base.' >&2; exit 2; }
while IFS= read -r -d '' file; do
  [[ $file == research/1349/* ]] || { echo "Untracked file outside kit: $file" >&2; exit 2; }
done < <(git ls-files --others --exclude-standard -z)
[[ $(node --version) == v24.22.3 && -d node_modules && -d packages/battle-runtime/node_modules ]] || { echo 'Use Node 24.22.3 and installed pnpm dependencies.' >&2; exit 2; }
(cd "$kit" && sha256sum --check --strict SHA256SUMS)
source scripts/resource-lock-owner.sh
umask 077
# A fresh sibling directory preserves the tested relative import layout.
lab=$(mktemp -d packages/battle-runtime/src/lab1349.XXXXXXXX)
created=()
cleanup() {
  for file in "${created[@]}"; do unlink -- "$file"; done
  rmdir -- "$lab" || echo "Kept unexpected files at $lab" >&2
}
trap cleanup EXIT
label=${lab##*/}
tests=()
while IFS= read -r name; do
  [[ $name != */* && $name != .* ]] || exit 2
  file=$kit/common/$name.fixture
  if [[ $mode == red && -f $kit/red-overlay/$name.fixture ]]; then file=$kit/red-overlay/$name.fixture; fi
  cp -- "$file" "$lab/$name"
  created+=("$lab/$name")
  case "$name" in
    read.test.ts|write.test.ts) echo 'Cross-process tests are excluded from this kit.' >&2; exit 2;;
    *.test.ts) tests+=("src/$label/$name");;
  esac
done < "$kit/manifests/$mode/files.txt"
# Check the assembled tree against the exact frozen source manifest.
node --input-type=module - "$kit/manifests/$mode/manifest.json.fixture" "$lab" <<'JS'
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const [manifest,lab]=process.argv.slice(2);
const entries=JSON.parse(readFileSync(manifest,'utf8')).variants[0].sha256;
for(const [name,expected] of Object.entries(entries)) {
 const actual=createHash('sha256').update(readFileSync(`${lab}/${name}`)).digest('hex');
 if(actual!==expected) throw Error(`Source mismatch: ${name}`);
}
JS
with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --filter @dnd/battle-runtime exec tsc --strict -p "src/$label/tsconfig.json"
mkdir -p /tmp/1349-1682
{
  exec 9>>/tmp/1349-1682/vitest.lock
  flock 9
  with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --filter @dnd/battle-runtime test --maxWorkers=1 --no-file-parallelism "${tests[@]}"
  exec 9>&-
}
