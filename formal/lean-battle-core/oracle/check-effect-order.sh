#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
artifact_dir=$(mktemp -d "${TMPDIR:-/tmp}/effect-order.XXXXXX")
trap 'rm -rf -- "$artifact_dir"' EXIT
mkdir -p "$artifact_dir/oracle"
check() {
  if [[ -n "${LEAN_PATH:-}" ]]; then
    LEAN_PATH="$artifact_dir:$LEAN_PATH" lean -j1 -DwarningAsError=true \
      -o "$artifact_dir/$1.olean" "$1.lean"
  else
    lake env bash -c 'export LEAN_PATH="$1${LEAN_PATH:+:$LEAN_PATH}"; lean -j1 -DwarningAsError=true -o "$1/$2.olean" "$2.lean"' _ "$artifact_dir" "$1"
  fi
}
check oracle/ReactiveArmorLaw
check oracle/EffectOrderLaw
check oracle/EffectOrderExamples
