#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
export BLOOD="${BLOOD:-blood}" BLOOD_BIN="${BLOOD:-blood}"
bash services/run.sh
bash payment/run.sh "$BLOOD"
bash lifetime/verify.sh
(
  cd identity
  "$BLOOD" check
  status=0
  output=$("$BLOOD" run --release 2>&1) || status=$?
  [[ $status == 101 && $output == *requires_violation* ]]
  echo "identity: check passed, release trapped requires_violation"
)
check_types() {
  pnpm exec tsc --types node --noEmit --strict --skipLibCheck --module NodeNext --moduleResolution NodeNext --target ES2022 "$@"
}
check_types effect/probe.ts effect/ambient.ts
pnpm exec tsx effect/probe.ts
pnpm exec tsx effect/ambient.ts
if errors=$(check_types effect/negative.ts 2>&1); then exit 1; fi
echo "$errors"
[[ $(grep -c 'error TS' <<<"$errors") == 3 ]]
for line in 43 45 47; do grep -q "negative.ts($line," <<<"$errors"; done
echo "Expected controls matched."
