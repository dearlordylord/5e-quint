#!/usr/bin/env bash
set -euo pipefail

blood=${BLOOD:-blood}
export BLOOD_NO_VERDICT_CACHE=1
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
"$blood" --version

probe() {
    local name=$1 verb=$2 expected_exit=$3 expected_text=${4:-}
    local code=0 output
    output=$(cd "$name" && "$blood" --no-color "$verb" 2>&1) || code=$?
    if [[ $code != "$expected_exit" || $output != *"$expected_text"* ]]; then
        printf 'FAIL %s (exit %s, expected %s)\n%s\n' "$name" "$code" "$expected_exit" "$output" >&2
        return 1
    fi
    printf 'PASS %s (exit %s)\n%s\n' "$name" "$code" "$output"
}

probe positive test 0 passed=1
probe helper-provide test 0 passed=1
probe mutation test 0 passed=1
probe layer-substitutes test 0 passed=1
probe inferred-test-fail test 0 passed=1
probe default-clock run 0
probe missing-transitive test 2 service_wiring
probe root-missing test 2 service_wiring
probe ambient-clock run 1 service_wiring
probe root-ambient run 1 service_wiring
probe transitive-explicit test 2 service_wiring
probe helper-live run 1 service_wiring
probe undeclared-failure test 2 unhandled_failure
probe layer-dependency test 2 missing_provider
probe private-world test 2 sealed_field_write
