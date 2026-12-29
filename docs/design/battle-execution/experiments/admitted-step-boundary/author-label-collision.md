# Spark and Ray with the same label

The [probe](author-label-collision.ts.txt) deals 4 damage without a hit and saves a world with 18 of the target's original 22 HP. Each branch starts from that world. The added counterexample is a fresh `resolveAttack` call that reaches the common damage transition and is rejected because it uses the label already recorded for Spark.

| Branch                                                         | Observed                                                        |
| -------------------------------------------------------------- | --------------------------------------------------------------- |
| Repeat Spark with a different label after load                 | 14 HP and another 4-damage notification without a hit           |
| Fresh invocation with identical Spark proposal                 | `Repeated damage: Spark` before a notification                  |
| Fresh ordered-hit Ray with label `Spark`, answers `[8]`, `[4]` | Attack and Cold damage questions, then `Repeated damage: Spark` |
| Same fresh Ray with label `Ray`                                | Hit with 16 against AC 15, 14 HP                                |

Dedicated ARM, Node 24.22.3, pnpm 10.29.3, source `58270a493f7a5532a1b56dc94aeedc9720652b04`. The script exited zero after reproducing the discrepancies and the control. The preceding login-shell command exited 127 before execution because its Node path was reset.

```sh
/workspace/.bedr-offload/offload --pull --node 24 bash -c '
  . scripts/resource-lock-owner.sh &&
  with_resource_lock_owner scripts/with-resource-lock.sh broad \
    pnpm exec tsx docs/design/battle-execution/experiments/admitted-step-boundary/author-label-collision.ts
'
```

The Ray is a separately submitted fixture attack using shared ordered-hit. A separately admitted Ready reaction and recovery of its owed response still need a Runtime witness. No production, Quint MBT or MCP verification is claimed.
