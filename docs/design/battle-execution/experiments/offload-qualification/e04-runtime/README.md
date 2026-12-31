# Runtime and quality checks on e04b43de28

The selected Runtime checks ran on `e04b43de28e2e031ece5e3f1a43280ca0b15a24b`, tree `b2463575679eca9f573af5e4ab6ab10ddd6df86b`. Typecheck passed, followed by **471 passing tests in 30 files**, including five ordinary Move tests. The exact [file list](files.txt) and [ARM log](arm.log) are retained. These are component results; a separate Quint gate remains blocked because the fifth QNT imports a stateful model, with repair underway. This record does not establish readiness or authorize a production switch.

The quality checks passed: complexity remains within the baseline of 447 existing violations across 198 files; all 11 checked projects have zero circular dependencies; table facts report nothing new and 10 existing refused-fact exceptions; authored-ID dispatch passed. These numbers describe the checks and their existing exceptions, not complete rules coverage.

The two sequential offloads used the dedicated 16-core ARM server with Node v24.22.3, pnpm 10.29.3 and aarch64. Each printed the same HEAD and tree before and after, and `git status --porcelain` printed no paths. Every phase used the normal broad lock; Vitest used one worker, bail on first failure and default timeouts. The second offload was started only after typecheck passed; it stopped on the first failed phase. All exits were zero. No checks were rerun for this archive.

Commands run from the clean checkout, with output appended to the retained log:

```bash
/workspace/.bedr-offload/offload --pull --node 24 bash -c 'set +e; git rev-parse HEAD HEAD^{tree}; git status --porcelain; node --version; pnpm --version; uname -m; . scripts/resource-lock-owner.sh; with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --dir packages/battle-runtime typecheck; code=$?; printf "TYPECHECK_EXIT=%s\n" "$code"; git rev-parse HEAD HEAD^{tree}; git status --porcelain; node --version; pnpm --version; uname -m; exit "$code"' 2>&1 | tee /tmp/1349-final-runtime-e04-terra-arm.log
exit "${PIPESTATUS[0]}"
```

```bash
/workspace/.bedr-offload/offload --pull --node 24 bash -c 'set +e; git rev-parse HEAD HEAD^{tree}; git status --porcelain; node --version; pnpm --version; uname -m; . scripts/resource-lock-owner.sh; mapfile -t files < docs/design/battle-execution/experiments/offload-qualification/16f8-runtime/files.txt; with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --dir packages/battle-runtime exec vitest run "${files[@]}" --maxWorkers=1 --bail=1; code=$?; printf "VITEST_EXIT=%s\n" "$code"; if [ "$code" -eq 0 ]; then for task in check:complexity circular check:test-table-facts check:authored-id-dispatch; do with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm "$task"; code=$?; printf "PHASE %s EXIT=%s\n" "$task" "$code"; [ "$code" -eq 0 ] || break; done; fi; git rev-parse HEAD HEAD^{tree}; git status --porcelain; node --version; pnpm --version; uname -m; printf "FINAL_EXIT=%s\n" "$code"; exit "$code"' 2>&1 | tee -a /tmp/1349-final-runtime-e04-terra-arm.log
exit "${PIPESTATUS[0]}"
```
