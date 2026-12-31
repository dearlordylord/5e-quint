# Native Spike response before a fresh crossing

Base `3be48e97026a238354890e0de29fb355a39c3d24`, test-only revision `4c29e26b1a771e48b79e5650ef91807a8ab55b59`, tested tree `ddc0bc13db229353f16fff3b01f94e6a241511fe`. Branch `diag/1349-native-spike-repeat` in `/tmp/1349-native-spike-repeat`. The checkout is clean and the commit changes only `packages/battle-runtime/src/ordinary-move-spike-core-return.test.ts`.

The test saves before the original Ready response to native Spike Growth. Recovery keeps 18 HP and the same question, and an old dice answer is refused. Declining leaves 18 HP, 10 feet spent, one movement result, the Wizard’s Reaction and the readied spell. A second independent Move with the same Spike dice fill and damage receipt opens a fresh Ready response at 14 HP with 20 feet spent. The selected Core Ray leaves 10 HP and Speed 20. The second Move returns one movement result and the spell costs match the expected state. End Turn advances to the Druid.

The causal control delegates to the real Spike application inside restore. It replaces the input target’s ordinary HP of 22 with its already damaged 18 HP while retaining the application and supplied answers. Real damage produces 14 HP and restore refuses it because the pending transaction differs from its replayed predecessor. The control is removed before nominal restore.

## Exact run

```sh
/workspace/.bedr-offload/offload --node 24 bash -c '
git rev-parse HEAD HEAD^{tree}
node --version
pnpm --version
. scripts/resource-lock-owner.sh &&
with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --dir packages/battle-runtime exec vitest run src/ordinary-move-spike-core-return.test.ts -t "restores pending Spike before the same new crossing" --maxWorkers=1
'
```

Node 24.22.3, pnpm 10.29.3, Vitest 4.1.11. ARM offload exited 0. One test passed, five neighboring tests were excluded by the name filter. Raw log `/tmp/1349-native-spike-repeat-4c29-arm.log` SHA-256 `d7391cde7417993d0e859928950463b8a29bcb3648c047e5baa765e300abd2c8`.

This adds one native recovery scenario and zero new mechanic sets. Independent expectations were established in `/tmp/1349-native-application-independent-expectations.md` before code review. Independent review and repeat are pending. The direct Runtime check provides no generic Spark rename, Surface, typecheck, Quint MBT, MCP, or readiness evidence.
