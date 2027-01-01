#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ -z "${LEAN_PATH:-}" ]]; then
  exec lake env bash oracle/check-response-ownership.sh
fi
artifact_dir=$(mktemp -d "${TMPDIR:-/tmp}/response-ownership.XXXXXX")
trap 'rm -rf -- "$artifact_dir"' EXIT
python3 - "$artifact_dir" "$LEAN_PATH" <<'PY'
from pathlib import Path
import os
import sys

output = Path(sys.argv[1])
roots = [Path(root) for root in sys.argv[2].split(os.pathsep) if root]
library = next((root / "Dnd" for root in roots if (root / "Dnd").is_dir()), None)
if library is None or not (library / "Module.olean").is_file():
    raise SystemExit("Build or supply the complete Dnd prerequisite library first")
for source in library.rglob("*"):
    if source.is_file():
        target = output / "Dnd" / source.relative_to(library)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.symlink_to(source.resolve())
PY
check() {
  mkdir -p "$artifact_dir/$(dirname "$1")"
  python3 - "$artifact_dir/$1" <<'PY'
from pathlib import Path
import sys

module = Path(sys.argv[1])
for artifact in module.parent.glob(module.name + ".*"):
    if artifact.is_symlink():
        artifact.unlink()
PY
  printf 'Checking %s\n' "$1"
  LEAN_PATH="$artifact_dir:$LEAN_PATH" lean -j1 -DwarningAsError=true \
    -o "$artifact_dir/$1.olean" "$1.lean"
}
check Dnd/Features/Basic
check Dnd/Features/Bane
check oracle/TargetLifetimeLaw
check oracle/TargetLifetimeExamples
check oracle/LifetimeRoutes
check oracle/LifetimeDistinction
check oracle/LifetimeAlternatives
check oracle/FreshLifetimeWork
check oracle/OwnedLifetimeContinuation
check oracle/LifetimeOwnershipControls
check oracle/ResponseOwnership
check oracle/ResponseOwnershipExamples
check oracle/ResponseOwnershipControls
