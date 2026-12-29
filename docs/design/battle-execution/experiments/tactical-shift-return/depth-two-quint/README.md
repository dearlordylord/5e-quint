# Two selected Core Ready Rays

The [independent Quint model](https://github.com/dearlordylord/5e-quint/blob/1060c7d88c958a893cdf0d9f97eb68177c01c4d5/packages/battle-runtime/battle-runtime-nested-core-ready-rays.mbt.qnt) checks what happens when Runtime selects a second Ready Ray while the first Core caller is waiting on its native damage response. It uses the SRD 5.2.1 rules for separate Ready spells and Reactions, damage and healing, and combining effects of the same spell. The precedence for returning from nested calls comes from the [frozen return contract][nested-contract].

In the scene, two Wizards each hold Ray of Frost. The Fighter starts Tactical Shift at 22 HP, moving before taking 8 HP of Second Wind healing. Five feet through the Druid's Spike Growth deals 4 Piercing. B passes this trigger and retains their spell and Reaction. A releases and deals 4 Cold. B can now respond to the harm caused by A. The table supplies legal targeting, plus sight and range for each Ray source when the Fighter has Hellish Rebuke.

| Quint trace | Expected completion                                                                                                                                                                                                                                                                                                                                                                |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B misses    | Restore at B's attack question, refuse the miss bundled with an unasked damage answer, then accept the miss on the retry. A reads 14 HP and Speed 20 once. The Fighter heals to 22 HP and End Turn advances to Druid.                                                                                                                                                              |
| B hits      | Both Rays deal 4 Cold and their overlapping Slows leave Speed 20. B owns the first Rebuke choice. Refuse the stale pre-B pair and restore B's response. Decline B's response, then B reads 10 HP and Speed 20 once and Runtime returns A's Rebuke question. Only after declining A does A read 10 HP and Speed 20 once. The Fighter heals to 18 HP and End Turn advances to Druid. |

Both traces compare actual Runtime state and the returned question. They also check one Tactical Shift movement costing 10 feet, zero regular movement spent at the caller reads, one Second Wind expenditure, distinct Ready Reactions and retained Druid Concentration. The caller reads occur through the actual executor with a parent generator wrapped around the selected Core program. On the miss trace, only the suspended A caller is instrumented. B still has to execute the shared Core to accept the attack.

## Baseline

Runtime `750f71ee264447397924e49d8f9c42153ba34dd1`, bridge `9676f728c65f3cdff463e1335173a6263fed489d`. Both traces compared the initialized state at A's native damage response, with 14 HP, Speed 20, and zero caller reads. Each then failed on `doSelectSecondRay`. Runtime reported that a second selected procedure could not begin while Core was waiting for its native response. The B target question and every later operation were unreached. The [ARM log](baseline-arm.log) identifies the failed handler.

## Candidate

The identical driver and models passed on Runtime `8ad7637d240594b7d2c1fb2801e012f364ba7588` in test checkout `1dfe5fbe3052ad0736f9bfe3b16d0677e5224800`. ARM Node 24.22.3 and Rust ran one trace per scenario with seed 1349. The [run log](candidate-arm.log) and [reach record](candidate-reach.jsonl) cover all six traces.

| Scenario                         | Matched steps after initialization |
| -------------------------------- | ---------------------------------: |
| B misses                         |                                  6 |
| B hits                           |                                  9 |
| Existing ordinary hit            |                                 17 |
| Existing buffered hit            |                                 17 |
| Existing natural miss            |                                 16 |
| Existing single hit and response |                                  5 |

In the hit trace, both live callers had zero reads through B's damage, the stale A attempt and restore. Declining B published the response for A's damage and produced only B's read at 10 HP and Speed 20. Declining A produced A's read at the same state before the Fighter healed. The Fighter has no damage-triggered spell in the miss trace. Its one outstanding Core caller, A, stayed paused during restore and refusal and read 14 HP and Speed 20 once on the corrected miss.

The bridge's TypeScript file passed type-aware lint, and the battle-runtime package typechecked on the candidate under the broad lock. [ARM quality log](candidate-quality.log)

The model covers the direct experimental depth-two Runtime route with in-process restore. The variant where B misses and A still has a Rebuke offer belongs to the separate Runtime tests. The hit trace declines both offers. A chosen Rebuke's save target, cold-process restore, MCP and production qualification are outside these traces.

## Reproduce

From the frozen bridge checkout on ARM with Node 24, use the MBT lock and the same seed. The baseline selects the two new traces. To include the four existing comparisons, omit the test name filter.

```sh
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-mbt-lock.sh env CI=1 NO_COLOR=1 \
  QUINT_SEED=1349 MBT_BACKEND=rust MBT_TRACES=1 MBT_MAX_SAMPLES=1 \
  pnpm --dir packages/battle-runtime exec vitest run \
  src/tactical-shift-core-return.mbt.test.ts \
  -t 'two selected Core Ready Rays' --maxWorkers=1
```

[nested-contract]: https://github.com/dearlordylord/5e-quint/blob/2d72527d82/packages/battle-runtime/src/lab1349-paid-owner/nested-core-native-return-contract.md
