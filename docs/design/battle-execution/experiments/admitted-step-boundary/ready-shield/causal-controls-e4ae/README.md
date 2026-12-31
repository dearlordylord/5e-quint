# Ready Ray causal controls on e4ae

Base `e4ae26e1a4c9d60fe96786b15defc03eb4c00d90`. The unmodified parent passed all 204 Runtime checks across 16 files, including both Ready Shield routes and the legacy reverse Touch cases. [Parent Runtime log](../final-runtime-e4ae-arm.log).

Both control commits have exactly the unmodified base above as their direct parent. Each changes only `packages/battle-runtime/src/lab1349-paid-owner/candidate-ray.ts` in an isolated worktree. Each reproduces its historical diff with the same stable Git patch ID. The original commits, test fixtures, and implementation branch are untouched.

| Case                                                                 | Control commit (branch)                                                            | Historical commit                          | Stable patch ID                            |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------ | ------------------------------------------ |
| Use captured AC only in the second, post-defense Core hit comparison | `479ed25da54554c183347d450ce730b0b1ea2390` (`exp/1349-ready-defense-e4a-stale-ac`) | `900f0288f578f3f1e1fef47529276063596a22c1` | `94864dbc8d1807a987b436dfdc1525034b03f366` |
| Force a refusal only in legacy experimental `rollAttack`             | `aa5ab2798962a9e29851d1675af8a39d9a4dfd24` (`exp/1349-ready-defense-e4a-legacy`)   | `13e54eb5999d9a32104b9c0eda04e86b77286a0e` | `fa69681e2569f7005cee3749bec662e90ae830b8` |

## Reproduce

Run each filter from its own control checkout. The ARM wrapper syncs the checked-out SHA, reports its parent, and acquires the normal broad resource lock inside the execution host. Record the Vitest exit as observed. These controls each expect one real case to fail.

```sh
/workspace/.bedr-offload/offload --pull --node 24 bash -c '
  git show -s --format="%H %P %s" HEAD &&
  node --version && pnpm --version && uname -m &&
  . scripts/resource-lock-owner.sh &&
  with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --dir packages/battle-runtime exec vitest run \
    src/tactical-shift-core-return.test.ts \
    -t "Ready Ray offers the Fighter Shield before Cold damage" \
    --maxWorkers=1 --reporter verbose
'
```

```sh
/workspace/.bedr-offload/offload --pull --node 24 bash -c '
  git show -s --format="%H %P %s" HEAD &&
  node --version && pnpm --version && uname -m &&
  . scripts/resource-lock-owner.sh &&
  with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --dir packages/battle-runtime exec vitest run \
    src/tactical-shift-core-return.test.ts src/lab1349-paid-owner/composed-caller.test.ts \
    -t "selected Core Ready Ray offers the Fighter Shield before Cold damage|reverse candidate Ray returns to native Touch.*maintained.*false.*restoreRay.*false" \
    --maxWorkers=1 --reporter verbose
'
```

## Results

- Legacy `aa5ab2798962a9e29851d1675af8a39d9a4dfd24`, ARM aarch64, Node 24.22.3, pnpm 10.29.3. Two cases ran, one pass and one expected failure. Selected Core Ready Ray still offered and settled the Fighter's Shield. The old experimental Ray → native Touch, concentration dropped case, reached the deliberate legacy rejection at the attack answer. The first divergence was `invalid` with “Causal control rejected the legacy experimental roll resolver.” where its test expected pending Ray questions. The test stopped there. Vitest and offload exit 1. Forty unrelated cases were filtered. [Raw legacy control log](legacy-arm.log).
- Captured AC `479ed25da54554c183347d450ce730b0b1ea2390`, same ARM versions. Two cases ran, one pass and one expected failure. Native Ready settled. For selected Core Ready, the diagnostic recorded retained total 14, captured AC 10, actual post-Shield AC 15, and the Fighter's Reaction spent. The first result after accepting Shield was another question (`needsHoles`). The Tactical Shift settlement assertion failed there, and the test supplied no further answer. Vitest and offload exit 1. Twenty-one unrelated cases were filtered. [Raw captured AC control log](stale-ac-arm.log).

Together the controls distinguish both the live Armor Class read after the paid defense and the dependency on the shared Core path. They qualify these Ready Ray scenarios only.
