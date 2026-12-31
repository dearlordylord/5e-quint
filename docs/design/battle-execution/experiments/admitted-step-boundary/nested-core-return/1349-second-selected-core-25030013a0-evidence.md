# #1349. Second selected Ready Ray stops at admission

Source `25030013a0575522fa3d6d97df0d26ae276ba757` on `exp/1349-second-selected-core-red` in `/workspace/typescript/dnd-1349-second-selected-core-red`. Base `132417bc2bfaa488ebf8f24b78f4d07a6e6dedaa`. The only changed file is `packages/battle-runtime/src/tactical-shift-core-return.test.ts`. Both Wizards use the same Core resolver and implementation ID. Their held Ray references are distinct and scoped to the respective casters.

The Druid casts Spike Growth. Both Wizards Ready Ray of Frost on damage. The Fighter starts Tactical Shift and moves in the area. Spike Growth reduces the Fighter from 22 to 18 HP. The first Wizard's selected Core Ray deals 4 damage to the Fighter, leaving 14 HP and Speed 20. Its native damage receipt reports Wizard A as source, Fighter as target, amount 4 and HP loss 4. A's Reaction has been spent and its Ready and Concentration have ended. The Fighter has two Second Wind uses left and 0 feet of ordinary movement spent. Wizard B still holds its Ray with Concentration and an available Reaction.

Runtime offers Wizard B's Ready release in the native response to A's damage. The deployment selector receives that exact offered subject and picks the same Core implementation. Expected the first new question to be B's `targetChoice`. Observed a `defect` with issue `foreignTransaction`, existing `interruptDecision` frontier and message `A second selected procedure cannot begin while Core is waiting for its native response.` Assertions confirmed that the exact pre-selection session remained, the prior token still resolved to the original response envelope, and the Core resolver had no new calls. The run stopped at this assertion, `tactical-shift-core-return.test.ts:725`. It did not answer for B or measure B damage, Slow stacking, return to A, or subsequent healing.

Dedicated ARM/offload aarch64, Node v24.22.3, Vitest 4.1.11. Exit 1 after 25 seconds. One matching test failed at the expected boundary and nine other tests were filtered. The log is `/tmp/1349-second-selected-core-25030013a0-red.log`.

```bash
/workspace/.bedr-offload/offload --pull --node 24 bash -c 'git rev-parse HEAD && node --version && uname -m && . scripts/resource-lock-owner.sh && with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --dir packages/battle-runtime exec vitest run src/tactical-shift-core-return.test.ts --maxWorkers=1 -t "a second selected Ready Ray can begin"'
```
