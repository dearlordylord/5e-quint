# Diverse composition series, frozen comparison

The executable catalogue is research `25c167dda3266dbeb3e153d32e710ee9c8131f4f`, under `docs/design/battle-execution/experiments/composition-series/`. It is combined with repaired Core and reviewed continuation refactors at `ea29fa23bcd81d458bb2ac9eedd70aca5f4d467a`. Production selection remains native. Inspect source with `git show <revision>:<path>`; use a separate checkout for execution.

An independent reviewer repeated identical frozen inputs on base Core `bc8bc80adff44918ad02af292bffb1b95eb3925b` and repaired Core `b4c39711dbd4de33a4a64b5933683c4f09da485d` using Node 22.22.2 and pnpm 10.29.3. [Base output](independent-base-512.log) and [repaired output](independent-core-512.log) retain interaction keys and minimal failure replays. The coordinator's [combined-checkout output](integrated-core-512.log) agrees.

| Evidence                                           |      Base |  Repaired | What changed                                  |
| -------------------------------------------------- | --------: | --------: | --------------------------------------------- |
| Shared ordered-hit executions passing              | 477 / 488 | 487 / 488 | Ten old-limit failures now finish.            |
| Configured sets with every checked variant passing |   30 / 32 |   31 / 32 | Damage + Topple + Holy Aura now finishes.     |
| Configured sets with any failure                   |         2 |         1 | The Rebuke observer still fails.              |
| Different verified sets of offers or consequences  |        44 |        45 | Only `attack+aura+topple` was added.          |
| Executions with a nested Core attack               |        19 |        19 | Maximum depth remains two.                    |
| Fixture primitive executions passing               |   64 / 66 |   64 / 66 | Spark identity and Spike receipt remain open. |

The 512 seeded draws plus 42 explicit cases give 554 executions, split between 488 shared ordered-hit and 66 fixture primitive cases. A configured set lists the supplied mechanics. A verified set is declared by the scenario and counted only after its exact dialogue and final verifier pass. It can include an offer that was declined, so it does not mean all named effects applied. All-pass sets and any-failure sets partition the configured sets; a set with an accepted failing branch can also have a passing declined branch. The legacy output field `passingConfiguredSets` means **at least one passing run**, not all runs passing. Use `configuredSetsWithAllRunsPassing` for the latter. Do not add these counts to pressure's 24 accepted-use sets.

The author also ran [20,000 seeded inputs on base](author-base-20000.log) and [the same inputs on repaired Core](author-core-20000.log). Shared ordered-hit passes rise from 17,550 to 18,021 of 18,022. All 471 old-limit failures disappear; the single observer failure remains. Verified offer/consequence sets rise from 48 to 49, and 307 executions retain a nested Ray. This larger deck adds only four verified sets over the 512-input deck on either revision. Primitive cases pass 2,018 of 2,020 with the same two limits. These mass figures are author evidence, not a second independent mass run.

Three minimal failures remain. Rebuke records losses of 4 and 10 but the observer receives only the original 4. Spike Growth rolls `[2,2]` for 4 damage against a target with 3 HP. The target correctly loses 3 HP, but the procedure returns only `3` rather than source, target, amount and loss. The fixture supplies an already-measured segment; movement admission is not tested. Loading Spark after 4 damage and renaming its author ID applies another 4, taking 18 to 14 instead of remaining at 18. A distinct ray separately takes 18 to 14 in the fixture; Runtime admission of that occurrence remains open. These are general receipt, response and admission-identity questions, not a request to special-case Rebuke.

The series also checks current AC after Shield, Prone, Blinded, a Speed penalty, healing after injury, resources, Concentration ending and stale cleanup after replacement. It does not advance time to prove effect expiry, discover movement-triggered consequences or establish Runtime admission of these fixture operations. The independent reviewer checked that the prompt is compared before its answer is submitted. The verifier checks the final world and return, not world state at every question. Minimization strips trailing answers and removable attack rules while retaining the same first failure; it is not exhaustive shrinking.

Reproduce at the pinned combined revision under Node 22:

```sh
pnpm exec tsx docs/design/battle-execution/experiments/composition-series/run.ts --seed 1349 --runs 512 --list-interactions
pnpm exec tsx docs/design/battle-execution/experiments/composition-series/run.ts --seed 1349 --runs 20000
```

The catalogue's README gives archive-based comparison commands and an isolated forced-miss mutation of the actual shared Core. Source review confirms the first-appearance weights, separate upgrades and Wish exclusion. Core/fixture output supplies no new Quint MBT or MCP evidence. Existing bridges and public checks remain independent production gates. Logs remove trailing blank lines only.
