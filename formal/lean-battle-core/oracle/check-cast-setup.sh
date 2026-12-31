#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
artifact_dir=$(mktemp -d "${TMPDIR:-/tmp}/cast-setup.XXXXXX")
trap 'rm -rf -- "$artifact_dir"' EXIT
check() {
  mkdir -p "$artifact_dir/$(dirname "$1")"
  printf 'Checking %s\n' "$1"
  if [[ -n "${LEAN_PATH:-}" ]]; then
    LEAN_PATH="$artifact_dir:$LEAN_PATH" lean -j1 -DwarningAsError=true \
      -o "$artifact_dir/$1.olean" "$1.lean"
  else
    lake env bash -c 'export LEAN_PATH="$1${LEAN_PATH:+:$LEAN_PATH}"; lean -j1 -DwarningAsError=true -o "$1/$2.olean" "$2.lean"' _ "$artifact_dir" "$1"
  fi
}
check Dnd/Features/Basic
check Dnd/Features/Moonbeam
check Dnd/Features/Fireball
check oracle/BegunWorkLaw
check oracle/BegunWorkExamples
check oracle/CastSetupLaw
check oracle/CastSetupControl
