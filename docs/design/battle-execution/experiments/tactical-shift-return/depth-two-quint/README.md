# Two selected Core Ready Rays

The [independent Quint model](../../../../../../packages/battle-runtime/battle-runtime-nested-core-ready-rays.mbt.qnt) checks what happens when Runtime selects a second Ready Ray while the first Core caller is waiting on its native damage response. It uses the SRD 5.2.1 rules for separate Ready spells and Reactions, damage and healing, and combining effects of the same spell. The precedence for returning from nested calls comes from the [frozen return contract][nested-contract].

In the scene, two Wizards each hold Ray of Frost. The Fighter starts Tactical Shift at 22 HP, moving before taking 8 HP of Second Wind healing. Five feet through the Druid's Spike Growth deals 4 Piercing. B passes this trigger and retains their spell and Reaction. A releases and deals 4 Cold. B can now respond to the harm caused by A. The table supplies legal targeting, plus sight and range for each Ray source when the Fighter has Hellish Rebuke.

| Quint trace | Expected completion |
| --- | --- |
| B misses | Restore at B's attack question, refuse the miss bundled with an unasked damage answer, then accept the miss on the retry. A reads 14 HP and Speed 20 once. The Fighter heals to 22 HP and End Turn advances to Druid. |
| B hits | Both Rays deal 4 Cold and their overlapping Slows leave Speed 20. B owns the first Rebuke choice. Refuse the stale pre-B pair and restore B's response. Decline B's response, then B reads 10 HP and Speed 20 once and Runtime returns A's Rebuke question. Only after declining A does A read 10 HP and Speed 20 once. The Fighter heals to 18 HP and End Turn advances to Druid. |

Both traces compare actual Runtime state and the returned question. They also check one Tactical Shift movement costing 10 feet, zero regular movement spent at the caller reads, one Second Wind expenditure, distinct Ready Reactions and retained Druid Concentration. The caller reads occur through the actual executor with a parent generator wrapped around the selected Core program. On the miss trace, only the suspended A caller is instrumented. B still has to execute the shared Core to accept the attack.

## Baseline

Runtime `750f71ee264447397924e49d8f9c42153ba34dd1`, bridge `9676f728c65f3cdff463e1335173a6263fed489d`. Both traces compared the initialized state at A's native damage response, with 14 HP, Speed 20, and zero caller reads. Each then failed on `doSelectSecondRay`. Runtime reported that a second selected procedure could not begin while Core was waiting for its native response. The B target question and every later operation were unreached. The [ARM log](baseline-arm.log) identifies the failed handler.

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
