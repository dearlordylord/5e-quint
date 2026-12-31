# A fixture responds to positive non-hit damage

Shared `resolveNonHitDamage` calls the fixture's one-use prepared damage writer, then decides whether to deliver the writer's actual receipt to an observer. Neither the request nor the receipt carries a Hit or an author label. [Fixture program](tested-fixture-61d.ts.txt)

| Application                                         | Ordinary HP / Temporary HP after | Damage / ordinary HP loss | Observer    |
| --------------------------------------------------- | -------------------------------- | ------------------------- | ----------- |
| New zero application                                | 22 / 4                           | 0 / 0                     | Silent      |
| New four-point application                          | 22 / 0                           | 4 / 0                     | One receipt |
| Repeat of consumed preparation                      | 22 / 0                           | Rejected before write     | Silent      |
| Fresh preparation with identical four-point request | 18 / 0                           | 4 / 4                     | One receipt |

The fixture checks state identity, write count and notification count around the refusal. This is one scene with three accepted applications and one refusal. Its write count includes the zero application to local fixture state.

Changing only `applied.receipt.amount > 0` to `applied.receipt.hpLoss > 0` made the executable exit 1 at “A positive amount must notify after Temporary HP absorbs it.” A comparison of the reported outcomes found only the missing 4/0 notification. Actual HP, receipt, rejected repeat, zero and 4/4 notification were preserved. The run restored the original bytes and verified both input hashes.

## Reproduction receipt

The test source consists of fixture commit `61d650c2fbdf5aa58fa2c91311b5d2c766acd8a9` (tree `fbd0852b45bd798f9c36a604098728dcb232203f`) **plus the untracked, byte-exact Core dependency** `packages/battle-runtime/src/non-hit-damage.ts` copied from `/tmp/1349-core-nonhit-scoped-move`. The application SHA alone does not identify the tested tree. The fixture commit is based on `0ebf0f487586d9428a5d1531867e7c6f15c5e60b`.

| Tested input    | SHA-256                                                            |
| --------------- | ------------------------------------------------------------------ |
| Core dependency | `69fdc545fce99541b6df534718174d5de8fc8af1fc5dd76e213e1d328ccffb65` |
| Fixture program | `1faf31caa092b69d6da9e6815b0d11a2383aabdaf264b335cd5e7e85a3b70d70` |

The ARM runner used Node 24.22.3 and pnpm 10.29.3 under the broad lock. The positive case returned 0. The control returned 1 as required. Offload returned 0. With both test inputs present, reproduce the positive case as follows.

```sh
/workspace/.bedr-offload/offload --node 24 bash -c '
  . scripts/resource-lock-owner.sh
  with_resource_lock_owner scripts/with-resource-lock.sh broad     pnpm exec tsx docs/design/battle-execution/experiments/admitted-step-boundary/non-hit-damage-fixture.ts
'
```

The command including the mutation and verification is in `/tmp/1349-core-nonhit-fixture-evidence/run.remote.sh`. The evidence directory also holds `dispatch.log`, `local-test-source.status` and `kernel-dependency.patch`. Raw logs, exact kernel bytes, mutation and restoration are in `1349-core-nonhit-fixture-61d650.tar.gz` in that directory (SHA-256 `b3e2353f9d256cbc588ca3a0cb86acafbc7f54ce63d2a49629cef8905d6f6fab`). The durable server copy is `/srv/logs/1349-core-nonhit-fixture-61d650.tar.gz`.

The fixture exercises the shared response decision with a deterministic host and no saved battle. Native Move admission and restore, Spark rename, Quint MBT and MCP play require separate evidence.
