# Lean battle roadmap

Use whole battles to find mistakes that survive isolated rule checks. Count a new production finding only when someone can replay it on a named revision and explain the expected result from the SRD or a documented ruling. [Quint MBT](../../ARCHITECTURE.md#executable-owners) continues to check the production implementation against the rule slices.

## Current wave · Replay every saved battle

Starting revision `72b3089666`, 29 December 2026. The [scenario comparisons](oracle/cases/) contain 346 JSON files. The [saved random battles](oracle/fuzz/found/) contain 36. Of those 382 files, 50 and 33 respectively record a known difference. These are historical expectations. No current defect count is available yet.

Rebuild from current content and run both engines on both collections. Publish one result per input path with the revision and replay command. Count agreements, expected differences, new differences, skips and failures separately. Identify any battle that stops before the disputed action. The counts must sum to the discovered inventory. Keep the wave open until each failed or skipped replay has a reason and next action. A build failure provides no battle evidence.

## Next waves

| Wave | Battle question | Evidence required to advance |
| --- | --- | --- |
| 2. Recover regressions | Can a Bard give Bardic Inspiration to an Unconscious ally? Do old exceptions still hide repaired behavior? | Start with F80. Map each of the 109 initial patterns in [known.json](oracle/fuzz/known.json) to a witness or mark it unverified. For each retirement, replay through the disputed step, keep a regression case and demonstrate that the old fault would fail. Rerun both collections. |
| 3. Replace Concentration | Does the old Bless or Bane affect the first save against its replacement? | Replay F78. Compare casts with and without a Reaction window. Check the first save and surviving effects separately. A deliberately retained old effect must fail the check. |
| 4. Resolve Reactions | After Cutting Words turns a hit into a miss, can a defender still spend Shield? | Replay F77. Pair a converted miss with a hit that survives. Check the offer and actual Reaction expenditure in both histories. Demonstrate detection of an invalid offer or spend. |
| 5. Interrupt actions | If Hellish Rebuke drops the attacker, can the attacker still make a follow-up attack? | Exercise both surviving and downed attackers through generated battles. Record how many reached each branch, retain a minimal replay and detect a planted illegal follow-up. |
| 6. Measure discovery | Which interactions does random play actually reach? | Run the same fixed seeds before and after one generator change. Report completed battles, reached interactions, distinct confirmed bugs and false alarms. Keep changes that reach a missing branch or expose a reproducible defect. |

When a battle cannot run, identify whether the rule, translation, adapter or generator prevents it. Fix the smallest formal obstacle. Independent [battle laws](oracle/fuzz/README.md) can proceed while differential replay is blocked. Report the two results separately. Track outstanding law coverage against [#1380](https://github.com/dearlordylord/5e-quint/issues/1380).

## Beyond the first six waves

Choose the next campaign from repeated blind spots. Candidates include summoned creatures joining initiative, movement through hazards, and damage across changes of form. Require a concrete battle that current checks miss before expanding the model. For a proposed universal law, state its assumptions, prove it in Lean and identify how production behavior will be checked independently. A Lean theorem covers only the model.

## How to close a wave

1. Record the revision, commands, denominator, reached decisions, failures and evidence paths below. Distinguish planted faults from bugs found in ordinary play.
2. Search GitHub for each confirmed production defect. Link an existing issue or file one with the minimal battle, exact rule citation, expected and actual behavior, and replay instructions. Keep production fixes outside this roadmap's commits.
3. Review the scoped diff and rerun focused checks. Retain failures and counterexamples. Never widen an exception to turn a run green.
4. Replace the current wave with the next measurable goal. Record a blocked wave and its restart condition if independent work moves ahead. If two successive campaigns add neither a reachable decision nor a confirmed defect, reassess before spending more on random battles.

## Evidence log

- 2026-12-29 · Initial inventory only. Recount with `python3 -c 'import glob,json; print([(p,len(f),sum(bool(json.load(open(x)).get("known")) for x in f)) for p in ("oracle/cases","oracle/fuzz/found") for f in [glob.glob(p+"/*.json")]])'` from this directory. See the [run guide](README.md#run) and [saved battle replay commands](oracle/fuzz/README.md#run).
- 2026-12-29 · Repaired false agreement on missing, truncated, repeated or mislabelled replay output, tracked in [#1754](https://github.com/dearlordylord/5e-quint/issues/1754). `node oracle/compare.test.mjs` passes, including independent counterexamples. The replay ledger separates actual agreement from stale historical expectations and infrastructure failures. These are comparator controls, not battle results. The cold Lean rebuild and dependency installation remain in progress. No suppression has been retired. Initial audit maps all 109 patterns but does not verify their current behavior; current engine observations are still required.
