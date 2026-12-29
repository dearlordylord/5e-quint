# Ready Ray ends Darkness during Tactical Shift

One native consequence interaction replayed through both ordinary Ready Ray and the selected Core Ray. The [expectations](ray-concentration-phenomenon-expectations.md) were frozen at `7e8e28c9fc73aaf58f9bcea56ddd1ceca07ad242` before the run. The Fighter stays conscious to isolate the failed Concentration save from 0 HP recovery and its interaction with healing.

ARM Node 24.22.3 passed one focused comparison at `ca75359bbbb4b31189da62cea80c3f92c70ef931`, based on Runtime `1060c7d88c958a893cdf0d9f97eb68177c01c4d5`. Both paths matched the same checks in order. The other 14 tests in the file were skipped. [ARM log](ray-concentration-phenomenon-arm.log)

| Boundary                                                                        | Observed on both paths                                                                                                                                                                  |
| ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fighter casts innate Darkness through the native spell procedure                | Concentrating on that exact effect. Runtime projects the chosen 15-foot Darkness sphere.                                                                                                |
| Fighter moves first through Spike Growth and passes the DC 10 Constitution save | 18 HP. The same Concentration, effect and zone remain.                                                                                                                                  |
| Readied Ray hits and Fighter fails a different DC 10 save                       | 14 HP and Speed 20, with unchanged effective conditions. Concentration, the active Darkness effect and its projected zone are all gone by Runtime's returned Hellish Rebuke decision.   |
| Fighter declines Rebuke                                                         | Tactical Shift reports one 10-foot movement without spending regular movement. Second Wind heals to 22 HP and has spent one use. Darkness stays absent and Druid Concentration remains. |
| Fighter selects End Turn                                                        | Druid becomes active.                                                                                                                                                                   |

The two preflight runs confirmed the Darkness cast and the native after-damage response, respectively. The early stops came from fixture assertions about representation. The area ID is nested under the zone's area, and the native interrupt need not include the richer damage receipt attached by selected Core. The final comparison checks the observable decision and the common damage source, target and amount.

This shows damage-driven cleanup of an existing phenomenon while healing is pending. The separate paths for aura-suppressed conditions becoming effective and for phase object outcomes remain open. The run used one selected Ray, no restore and no production change.

## Code checks

The final test source at `2e4d376739903228f73ba7109cb6acc35f2b3c13` passed the Battle Runtime package typecheck and all 15 cases in the Tactical Shift file on the same ARM runner. That includes the 14 earlier cases because the new comparison shares setup and Ray release helpers. [Typecheck and full-file log](ray-concentration-phenomenon-types-suite.log)

Focused type-aware lint reported one existing `dnd(conditional-assignment)` on `let finished` in the prior single-caller test. The declaration is at line 1590 of baseline blob `89a493b0eb3e71d6900950baceabe5735e4cd80f` and line 1666 of the comparison checkout. Blame attributes it to `5cb133654af`. [Lint log](ray-concentration-phenomenon-lint.log)

## Reproduce

```sh
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-broad-workspace-lock.sh env CI=1 NO_COLOR=1 \
  pnpm --dir packages/battle-runtime exec vitest run \
  src/tactical-shift-core-return.test.ts -t 'remove actual Darkness' --maxWorkers=1
```

## Sampling weight and limits

Darkness is a level-2 spell (SRD `spells.md:1617–1624`), available to a level-3 Wizard (`classes.md:9919–9927`): first-appearance weight `100 − 70 × 2 / 19 = 92.63`. This trial uses its separate level-5 Infernal legacy grant (`character-origins.md:336–349,366–369`), weight 85.26 for that access upgrade. The upgrade adds no second mechanic set. Tactical Shift first appears at Fighter 5 (`classes.md:4830–4832`), weight 85.26, and was already covered. These weights prioritize examples; they do not turn two route executions into two interactions or establish exhaustive level coverage.
