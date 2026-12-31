#!/usr/bin/env bash
set -eu
compiler="${1:-blood}"
cd "$(dirname "$0")"
"$compiler" --version

expect_success() {
    local fixture="$1"
    (cd "$fixture" && "$compiler" run)
    printf '%s: exit 0\n' "$fixture"
}

expect_refusal() {
    local fixture="$1" expected="$2" output status
    status=0
    output="$(cd "$fixture" && "$compiler" run 2>&1)" || status="$?"
    if [[ "$status" != 1 || "$output" != *"rejected $expected:"* ]]; then
        printf '%s: expected %s and exit 1, got exit %s\n%s\n' "$fixture" "$expected" "$status" "$output" >&2
        return 1
    fi
    printf '%s: exit 1, %s\n' "$fixture" "$expected"
}

expect_success base
expect_success runtime
expect_success opt-retry
expect_success affine
expect_success duplicate-issuer
expect_refusal duplicate use_after_move
expect_refusal missing linear_not_consumed
expect_refusal discard-retry linear_not_consumed
expect_refusal discard-payload linear_not_consumed
expect_refusal wildcard linear_not_consumed
expect_refusal clone-linear not_copyable
expect_refusal forge privacy_violation
expect_refusal cross-namespace privacy_violation
