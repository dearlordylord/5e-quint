#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
d=.artifacts/bedr-authored-links
node24=${NODE24:-"$HOME/.local/share/mise/installs/node/24.22.3/bin/node"}
if [ ! -x "$node24" ]; then node24=node; fi
probe() {
  pnpm exec "$node24" --experimental-transform-types --import "./$d/json.mjs" --import "./$d/candidate.mjs" --test "$d/links.test.mts"
}
git rev-parse HEAD
pnpm exec "$node24" --version
echo 'Production'
LINKED=0 OMIT='' probe
echo 'Candidate'
LINKED=1 OMIT='' probe
for part in trigger damage; do
  echo "Omit $part"
  if output=$(LINKED=1 OMIT="$part" probe 2>&1); then exit 1; fi
  case "$part" in
    trigger) expected='offer synthetic_spark absent' ;;
    damage) expected='outcome synthetic_spark pierce' ;;
  esac
  echo "$output" | grep -F "$expected" || { echo "$output"; exit 1; }
done
