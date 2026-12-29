# #1349. Shield against a selected Ready Ray

Frozen test input `0ca2b24dc01c35cd9d2a8ba0cda30515652af183` on `exp/1349-core-shield-red`, based on `1060c7d88c958a893cdf0d9f97eb68177c01c4d5`. Only `packages/battle-runtime/src/tactical-shift-core-return.test.ts` changed. Independent prespecified expectations are in [the independent expectations](expectations.md).

The real Fighter 5 has canonical Magic Initiate (Wizard) and one free Shield. The empty loadout leaves AC 10. The Wizard's Ray attack bonus is +5 and a natural 9 gives total 14. The normal native action control casts Ray on the Wizard's turn to confirm eligibility, accepted Shield, AC 15 against the same roll, no damage or Slow, and one free use and Reaction spent. The two Ready witnesses share the Fighter's Tactical Shift turn, a legal Spike hazard move to 18 HP, and an offered Ready release. Their only route difference is ordinary native release versus the selected shared Core implementation. Each expects the next public question to be Shield and stops on a mismatch before any later answers.

```bash
/workspace/.bedr-offload/offload --pull --node 24 bash -c 'git rev-parse HEAD && node --version && pnpm --version && uname -m && . scripts/resource-lock-owner.sh && with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --dir packages/battle-runtime exec vitest run src/tactical-shift-core-return.test.ts -t "Ray offers (the Fighter )?Shield" --maxWorkers=1 --reporter verbose'
```

The [raw ARM log](0ca2-arm.log) and [exact test-only change](witness.patch) preserve the run. Apply the patch to the stated `1060c7d88c` base in an isolated checkout to reproduce the input.

## Executed result

Dedicated ARM host, Node `v24.22.3`, pnpm `10.29.3`, Vitest `4.1.11`, one worker and the normal broad resource lock. One focused run returned exit `1` after 27 seconds on ARM. One control passed, two witnesses failed at the same assertion, and 14 existing tests were filtered out. The offload pull completed. The input checkout remained clean.

| Route                   | First question after the accepted 14                                         | Observed consequence                                                                                                                                                                                                               |
| ----------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Native Action Ray       | `interruptDecision(attackHit)` with the Fighter's Magic Initiate free Shield | Submitting only the Shield answer settled. AC rose 10→15, Fighter stayed at HP 22 and Speed 30, the Reaction was spent, one free use became zero, and the slot list stayed empty. No replacement roll or damage answer was needed. |
| Native Ready Ray        | `holes:[rolledDice]`                                                         | First expected `interruptDecision(attackHit)` was absent. HP 18, AC 10, Speed 30, the Fighter's Reaction and the one free cast were unchanged.                                                                                     |
| Selected Core Ready Ray | `holes:[rolledDice]`                                                         | Same first mismatch with the selected resolver invoked and the same unchanged Fighter state.                                                                                                                                       |

The failure predates the selected Core route in the sense that the uncovered Ready behavior also occurs on the same unselected native release. The existing in-attack defense hook was never given a real Ready defense window in this run. The witness establishes neither a Core AC query after Shield nor continuation through Shield, and it does not measure the result of accepting either Ready damage question. Both stopped at the first wrong request. There were no Runtime, migration, phase, or callback changes.

## Independent model baseline

The independently frozen model and driver `8407077eb19e6856d90e2a101d53c087648b867a`, on unchanged Runtime base `5c6fd34545`, reproduce the first divergence on dedicated ARM Node 24.22.3 with Rust seed 1349. Both accept and decline scenarios match the initial HP 18, AC 10, Speed 30 and one free Shield. Their first `doAnswerAttack` submits natural 9, total 14. Runtime publishes Cold `rolledDice` instead of the model’s Shield `attackHit` offer with its actual free-cast funding. Neither trace reaches restoration, refusal or a later consequence. Six older cases are filtered out in this focused baseline. [Raw model replay log](quint-baseline-840-arm.log). Candidate comparison remains pending.

The added defense is available at level 1: Shield is a level-1 spell (`spells.md:4905–4915`), and Magic Initiate is an Origin feat with a free level-1 cast (`feats.md:30–39`). Its first-appearance weight is 100. The level-5 Tactical Shift fixture is not Shield’s first appearance. The [public creation source map](public-creation-source-map.md) identifies existing helpers without claiming a played Fighter/Sage game. The [independent source review](quint-source-review-840.md) allows the frozen model bridge; its refusal-publication observation led to driver-only tightening `35c54d980421a21b685777c26d605084751bf0d5`. That later step remains unreached on the baseline.
