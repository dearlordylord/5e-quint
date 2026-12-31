# Independent Rust MBT on ARM

Source 7580abf05dcc6e8de190211eaadd300697bcc291, clean independent checkout before and after. Server bedr-offload-1, aarch64, Node and pnpm exec node v24.22.3, pnpm 10.29.3. Remote source tree 4bbc79340dbe59fd7cba87b5259650841eb0689e; separate snapshot commit hash not recorded.

Exit 0: movement 1/1, then other six files 41/41; 42 tests, no skips. Each of 42 log receipts reports one trace, simulation and replay with Rust, seed 1349, max samples 1. The reach JSONL has 42 records. This result does not replace the earlier local 822 result. No code changes.

Reproduce under one remote owner lock; movement must succeed before the second command:

```sh
/workspace/.bedr-offload/offload --node 24 bash -c '
  . scripts/resource-lock-owner.sh
  with_resource_lock_owner scripts/with-mbt-lock.sh env QUINT_SEED=1349 MBT_BACKEND=rust MBT_TRACES=1 MBT_MAX_SAMPLES=1 MBT_REACH_FILE=/tmp/1349-758-reach.jsonl bash -c '\''
    rm -f "$MBT_REACH_FILE"
    pnpm --filter @dnd/battle-runtime exec vitest run src/rule-core-movement.mbt.test.ts --maxWorkers=1 --bail=1 --reporter=verbose || exit $?
    pnpm --filter @dnd/battle-runtime exec vitest run src/cunning-strike-source-pools.mbt.test.ts src/suspended-grease-shield.mbt.test.ts src/touch-ray-touch.mbt.test.ts src/trip-ray-rebuke.mbt.test.ts src/tactical-shift-core-return.mbt.test.ts src/rule-core-reactions.mbt.test.ts --maxWorkers=1 --bail=1 --reporter=verbose
  '\''
'
```

Original log /tmp/1349-758-independent-server-mbt.log; reach /tmp/1349-758-independent-server-reach.jsonl. Original stdout reach-copy trap printed no records; intact server file was immediately retrieved by read-only SSH, 42 lines. No tests rerun.
