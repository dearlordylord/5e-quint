# Cheap composition series

These examples ask whether independently supplied rules can change the same
play sequence through the common Core. The attack fixture calls Battle
Runtime's `resolveOrderedHit`. The non-hit examples use the existing fixture
`Procedure` operations for rolls, healing, damage and effect cleanup. Both
use a scripted table and fixed fixture facts. This series supplies neither
MCP play nor a Quint-to-TypeScript bridge.

## What additional combinations ran?

Node 22.22.2. Base Core `bc8bc80adff44918ad02af292bffb1b95eb3925b`. Repaired
Core `b4c39711dbd4de33a4a64b5933683c4f09da485d`. The comparison uses the same
scenario code, seed and input deck on both.

| Series                                                           | Distinct verified sets and delta                                                                                               | Depth and consequences beyond damage                                                                                                                              | First divergence and smallest replay                                                                                       | Closed in that run                                           |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Shared ordered hit, 34 explicit inputs                           | 28 verified sets. Of 32 configured sets, 30 had all runs pass and 2 had at least one failure.                                  | Six nested Ray calls. Checks current AC after Shield, Prone, Blinded, Hamstring's Speed penalty, two resource types and siphon healing.                           | After one hit roll, Core throws for damage + Topple + Holy Aura.                                                           | None.                                                        |
| Shared ordered hit, same explicit inputs plus 512 seeded overall | 44 verified sets, 16 additional sets within this catalogue. The configured set counts stay 30 all passing and 2 with failures. | 19 nested Ray calls. Varies defense, expenditure, conditions, Concentration outcome and registration order.                                                       | Same three-item failure. Ten runs hit it. The remaining failed run reached Rebuke but omitted its damage from observation. | None.                                                        |
| Shared ordered hit, increasing to 20,000 seeded overall          | 48 verified sets, 4 additional sets over 512. The configured set counts stay 30 all passing and 2 with failures.               | 307 nested Ray calls. More variants and question sequences within those mechanics.                                                                                | Same three-item failure. 471 runs hit it. The remaining failed run missed the observation.                                 | None.                                                        |
| Repaired shared ordered hit, same 512 seed and inputs            | 45 verified sets, 1 additional set over the matching base. Of 32 configured sets, 31 had all runs pass and 1 had a failure.    | Same 19 nested Ray calls. The three consequences now resolve in order, including a captured Holy Aura save after Concentration ends.                              | Only the five-answer Rebuke observer case below.                                                                           | All ten executions stopped by the three-item limit now pass. |
| Repaired shared ordered hit, same 20,000 seed and inputs         | 49 verified sets, 1 additional set over the matching base. The configured set counts stay 31 all passing and 1 with a failure. | Same 307 nested Ray calls.                                                                                                                                        | Only the five-answer Rebuke observer case below.                                                                           | All 471 executions stopped by the three-item limit now pass. |
| Fixture primitives, both revisions                               | 4 verified sets. Of 6 configured sets, 4 had all runs pass and 2 had failures. Seeding varies HP and adds zero verified sets.  | Explicit cleanup of an effect, stale cleanup after replacement, and capped healing after intervening injury. The parallel attack procedure is outside this owner. | Spike Growth returns only `3` after a 4-damage roll at 3 HP. Renaming and applying a loaded Spark also repeats damage.     | None.                                                        |
| Quint MBT and MCP                                                | Separate executable owners.                                                                                                    | The existing bridges and public play are tracked separately.                                                                                                      | This harness supplies neither their outputs nor their pass counts.                                                         | None claimed.                                                |

A **configured set** is the sorted set of mechanics installed or assumed for a
scenario, including the base attack where applicable. A **verified set**
contains mechanics whose offers or checked consequences were reached in a
completed scenario. A missed attack can verify fewer mechanics than its
configuration. Different completed paths from one configuration can verify
different sets. **All runs pass** and **any failure** partition configured sets
within a specific run. The trial counts nested Core attack calls, with maximum
depth two in the ordered-hit cases. Synthetic effect cleanup invokes the
fixture primitives directly.

| Owner and run                                           |   Runs |   Pass | Recorded failures | Input variants | Registration orders | Answered question sequences | Answered dialogues |
| ------------------------------------------------------- | -----: | -----: | ----------------: | -------------: | ------------------: | --------------------------: | -----------------: |
| Ordered hit, base, explicit                             |     34 |     32 |                 2 |             34 |                  32 |                          31 |                 32 |
| Ordered hit, base, seed 1349 × 512                      |    488 |    477 |                11 |            366 |                 112 |                         134 |                178 |
| Ordered hit, repaired, same seed × 512                  |    488 |    487 |                 1 |            366 |                 112 |                         136 |                183 |
| Ordered hit, base, seed 1349 × 20,000                   | 18,022 | 17,550 |               472 |          1,601 |                 324 |                         278 |                537 |
| Ordered hit, repaired, same seed × 20,000               | 18,022 | 18,021 |                 1 |          1,601 |                 324 |                         282 |                583 |
| Fixture primitives, either revision, explicit           |      8 |      6 |                 2 |              8 |                   6 |                           5 |                  6 |
| Fixture primitives, either revision, seed 1349 × 512    |     66 |     64 |                 2 |             42 |                   6 |                           5 |                  6 |
| Fixture primitives, either revision, seed 1349 × 20,000 |  2,020 |  2,018 |                 2 |             58 |                   6 |                           5 |                  6 |

Input variants key on configured mechanics, starting world and planned
question/answer pairs. Registration orders use the same set plus the actual
registration sequence. Answered dialogues include the values supplied for each
accepted question. The runner issues zero answers after a different question
or an early return. Each series includes the explicit catalogue. An earlier
attack-only sampling draft reported 13 known ordered-hit failures from 512
draws. The frozen deck samples eligible primitive cases too and assigns one
sampling slot per configured set. The corrected comparison uses the frozen
deck on both revisions. The deltas above describe this catalogue. Other
pressure runs may cover some of these same mechanics. Export `--list-interactions`
to compare keys before combining coverage reports.

### Which rule did each control reach?

- **Three consequences.** Start with a synthetic Fiend's qualifying melee Topple
  weapon hitting a Holy Aura-protected creature. At Disadvantage, `[8,16]` with
  +8 gives 16 against AC 15. Core should ask for the order of damage, Topple and
  Holy Aura. On the base it throws before that question. The repaired code asks
  and finishes the fixture's chosen order. The separate ordered pressure
  artifact exercises all six orders for both registration sequences.
  [Three-item pressure](../ordered-hit/pressure.ts)
- **Rebuke observes only the original hit.** Both HP values start at 22. With
  the observer followed by Hellish Rebuke, the replay
  `[[8],[4],true,true,[10,10]]` records 4 HP loss on the original target and
  10 on the striker. The observer only records the 4. Decline yields 4 and
  observes 4. The Trip case independently checks weapon damage, failed
  Dexterity save, the readied Ray's roll and damage, then Rebuke. The non-hit
  retaliation owes no invented hit. [Hellish Rebuke](../../../../../.references/srd-5.2.1/spells.md#L3125)
- **An independent source lacks a receipt.** Supply one already-measured
  5-foot segment inside Spike Growth. `[2,2]` should deal 4 Piercing damage to
  the 3-HP target. Actual loss is 3 and HP reaches 0. The fixture's general
  procedure returns only a number. A caller receiving a common consequence
  would also need source, target and amount, plus a hit only when one occurred.
  No movement is performed in this experiment. The segment is a supplied
  premise, so admission and discovery of eligible damage responders are open.
  [Spike Growth](../../../../../.references/srd-5.2.1/spells.md#L5136)
- **Spark repeats after a rename.** `applyDamage` reduces 22 to 18. JSON
  serialization and load preserve the first loss. Reinvoking the same proposed
  occurrence with a different author ID reaches 14 instead of staying at 18.
  In the matched control, a separate attack through shared Core then reduces the
  loaded 18 to 14 and records its own loss. The fixture drives both calls
  directly. Runtime admission and production persistence are independent
  checks. [Spark experiment](scenarios.ts)

The general composition questions are who owns an occurrence, whether a
caller and its response run in order, whether repeat settlement can publish,
and whether old cleanup can touch a replacement. Those questions also apply
to resource use, a change of position and a condition ending. Damage adds
different questions about amount, actual HP loss and death. The recorder
observes the first divergence and reruns with unnecessary trailing answers and
removable attack rules stripped. Only these specific reproduced signatures are
counted as recorded failures. A different failure exits nonzero.

## What can another Unit author change?

| Example                                                                                           | Work the next author must do                                                      | Scope of evidence                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Greater Potion of Healing increases the roll and modifier                                         | Data parameters in an existing Dhall function.                                    | Existing record illustrates data-only authoring. This runner checks healing through the shared fixture primitive. [Potion record](../../../../../packages/surface/content/magic_item_potion_of_healing_greater.dhall)                                                                                                                                                                |
| A Goliath Rogue pays for Trip with Sneak Attack dice and retains Fire's Burn                      | Fixture rule adapters are installed independently and refer to the intended pool. | Variants accept or decline, change rule registration and check remaining resource and separate dice. Surface publication of an unrelated source relationship remains a separate check. [Trip adapter](../ordered-hit/cunning-strike-trip.ts)                                                                                                                                         |
| A hit requires three ordered consequences                                                         | Shared Core change for selecting the order.                                       | The same seeded run clears the old limit. [Ordered hit procedure](../../../../../packages/battle-runtime/src/ordered-hit.ts)                                                                                                                                                                                                                                                         |
| Another effect applies a loss without hitting, or repeats after loading                           | The common receipt and admission-owned application need a shared contract.        | Spike Growth receipt, Rebuke observation and the renamed Spark fail independently.                                                                                                                                                                                                                                                                                                   |
| Movement activates Spike Growth, or a later turn expires Shield, Hamstring or Holy Aura blindness | Unsupported by these fixture procedures.                                          | The movement witness starts after a supplied segment. The Speed penalty, AC and Blinded state can change. Concentration and identity-scoped cleanup can end the aura, but the fixture cannot advance time to prove expiry. Native movement is a different entry point. [Native movement procedure](../../../../../packages/battle-runtime/src/battle-reducer/movement-procedures.ts) |

First-appearance levels and SRD citations live in the scenario catalogue.
Each known level has weight `100 − 70 × (L − 1) / 19`. A set's sampling weight is
the mean of its known behavior weights. Synthetic probes with only unknown
levels remain in the explicit deck. Level-5 Sneak Attack's 3d6 is an upgrade
used by the Trip fixture and adds no mechanic set. The Ray fixture uses its
base 1d8. Higher-slot damage or healing and cantrip upgrades are separate
from these counts. Wish is excluded. [Mechanic catalogue](scenarios.ts)

## Reproduce

From the repository root with workspace dependencies and Node 22:

```sh
series=docs/design/battle-execution/experiments/composition-series
pnpm exec tsx "$series/run.ts" --seed 1349 --runs 0
pnpm exec tsx "$series/run.ts" --seed 1349 --runs 512 --list-interactions
pnpm exec tsx "$series/run.ts" --seed 1349 --runs 20000
pnpm exec tsx "$series/run.ts" --runs 0 --only attack+observer+rebuke
pnpm exec tsx "$series/run.ts" --runs 0 --only observer+spikeDamage
pnpm exec tsc --noEmit --strict --types node --skipLibCheck --module NodeNext --moduleResolution NodeNext "$series/"*.ts
bash "$series/control.sh"
```

The source control copies the experiment into a temporary directory and
changes the first hit decision in the real `resolveOrderedHit` to a miss.
A normal attack passes before the change. After the change it returns before
asking for weapon damage, and the harness exits nonzero with that question
unanswered. This checks that the series depends on the common hit decision.
The public Core-vs-legacy resolver substitution belongs to the separately
executed public trace. [Core mutation](control.sh)

To compare two revisions without changing the current checkout, copy only
the experiment's source owners from each exact revision:

```sh
experiments=docs/design/battle-execution/experiments
for revision in bc8bc80adff44918ad02af292bffb1b95eb3925b b4c39711dbd4de33a4a64b5933683c4f09da485d
do
  comparison=$(mktemp -d)
  git archive "$revision" "$experiments/ordered-hit" packages/battle-runtime/src/ordered-hit.ts |
    tar -xf - -C "$comparison"
  cp -r "$series" "$comparison/$experiments"
  pnpm exec tsx "$comparison/$series/run.ts" --seed 1349 --runs 512
  rm -r "$comparison"
done
```
