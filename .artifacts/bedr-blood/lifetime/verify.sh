#!/usr/bin/env bash
set -eu

cd -- "$(dirname -- "$0")"
blood_binary="${BLOOD_BIN:-blood}"

run_fixture() {
    local fixture="$1" expected_status="$2" expected_text="${3:-}"
    local result status=0
    result=$("$blood_binary" --no-color run "$fixture" 2>&1) || status=$?
    if [[ "$status" != "$expected_status" || "$result" != *"$expected_text"* ]]; then
        printf '%s: expected exit %s and %q, got exit %s\n%s\n' \
            "$fixture" "$expected_status" "$expected_text" "$status" "$result" >&2
        return 1
    fi
    printf '%s: exit %s' "$fixture" "$status"
    if [[ -n "$expected_text" ]]; then
        printf ' (%s)' "$expected_text"
    fi
    printf '\n'
}

"$blood_binary" --version
run_fixture battle-snapshots.blood 0
run_fixture noncapturing-callback.blood 0
run_fixture shield-view.blood 1 'rejected live_view'
run_fixture orb-escaping-callback.blood 1 'unsupported closure'
run_fixture orb-live-callback.blood 1 'rejected call_aliases'
run_fixture shield-stale-assert.blood 101 'assertion_failed'
