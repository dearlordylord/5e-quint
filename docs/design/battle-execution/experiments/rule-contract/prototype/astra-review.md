**Verdict: Continue with named changes.** The five statements are worth another experiment. The stronger claim that Core is independent of particular rules, and that its questions survive every restart safely, is premature.

This is a static review of the supplied text. `run.ts`, `own-scenes.ts`, `decoding.ts`, Uncanny Dodge’s actual JSON, several neighbours and the frozen expectations were absent. I cannot independently verify the reported runs or exhaustively count vocabulary across those files.

## 1. Knowledge hidden in Core

No supplied Core code compares a rule’s name. It nevertheless recognizes particular mechanics structurally.

The apparent single-rule vocabulary, including the README’s descriptions of missing rules, is:

| Rule           | Vocabulary                                                                                                                   |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Shield         | `no_damage`, named-spell damage matching, `until_start_of_next_turn`                                                         |
| Uncanny Dodge  | `this_attack`, `half_damage`, `begun_for_attack`, `changesThisAttack`                                                        |
| Hold Person    | `is_humanoid`, `condition`, `paralyzed`, `end_this`                                                                          |
| Warding Bond   | `modify_saving_throws`, `resistance`, `beyond_feet`, `at_0_hit_points`, `same_as_damage_taken`, `nobody`, `untyped`, `timed` |
| Graze          | `attack_missed`, `attack_ability_modifier`, `weapon_damage_type`                                                             |
| Push           | `push`, `is_large_or_smaller`                                                                                                |
| Bane           | `roll_with_die`                                                                                                              |
| Hellish Rebuke | `damage_dealt`, its `dealer` binding                                                                                         |

Single use does not establish bad abstraction. The strongest objection is `core.ts:459–468,520–524`. Core recognizes Uncanny Dodge by inspecting whether an immediate operation begins an attack-long effect. A harmless attack-long gift receives priority. A damage change nested inside a save does not.

Similarly, `onlyEndsItself` recognizes Hold Person’s operation tree (`538–545`). Damage has two event names solely to expose a dealer (`451–456`), yet loses attack provenance when published (`886–891`).

## 2. Rules and interpreter errors

| Location                                    | Sequence, expected and actual                                                                                                                                                                                                    |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `core.ts:344–367`; `hold_person.json:18–29` | Cast Hold Person on an unseen known target while concentrating. The spell requires a visible Humanoid (`spells.md:3216`). Core accepts the action, spends the slot, ends existing Concentration and silently produces no effect. |
| `core.ts:344–367`; `shield.json:6–7,22–29`  | Declare Shield as an ordinary cast without a trigger. Its casting time requires a triggering Reaction (`spells.md:4909`). Core spends a casting without spending a Reaction or granting protection.                              |
| `core.ts:258–261,964–972`                   | Move a Paralyzed creature voluntarily. Its Speed is 0. Core moves it anywhere, potentially ending Warding Bond.                                                                                                                  |
| `core.ts:804–816,937–947`                   | Give a conditional Bane-like die, then make its `while` false. The die should disappear. Core still asks for it and applies it.                                                                                                  |
| `core.ts:429–438,451–456`                   | End an effect on `damage_dealt`. A creature deals damage. After-responses see that event, but expiration checks only `damage_taken`. The effect survives.                                                                        |
| `core.ts:841–858,940–941`                   | Begin Resistance for `this_attack`. It should halve that attack’s damage. Damage queries gifts without the attack ID, so Resistance disappears.                                                                                  |

The last three contradict the published forms themselves. The first three expose missing action legality even within this fixture.

## 3. Order dependence

Ordinary unique work IDs are sorted, and the current damage adjustments commute. That is useful evidence.

But `frozen.ts:410–417` selects weapons by object-key position. Reverse those keys and the same scene attacks with another weapon. `begunBy` selects the first nested `begin` by property traversal (`172–182`). `table.ts:14–22` silently lets the last duplicate document ID win.

Installation permutations group instances by rule (`frozen.ts:334–344`). They do not exhaust independent instance orders. Duplicate instance IDs are unchecked, and `firstOf` selects the first matching ID (`core.ts:489`).

## 4. Restart safety

Core appears self-contained given unchanged interpreter semantics and a valid save. Question identity remains inadequate.

- Two `roll_with_die` gifts on one instance generate identical question IDs because the clause index is missing (`core.ts:804–815`). Answer the first and replay throws “Asked twice” (`145–146`).
- Fork an attack before rolling. Roll 18 in one branch and a natural 20 in another. Shield’s offer has the same ID despite materially different consequences. A stale acceptance crosses branches.
- Unescaped participant and weapon names can produce identical action strings (`277`).

The reported rejection count cannot establish safety beyond the attempted answers.

## 5. What breaks five statements?

No listed mechanic yet proves a sixth statement or third phase necessary. Counterspell needs cancellable casting proposals, including Reaction spells, and conditional payment. Fireball and Feather Fall need grouped targets and shared causation. Fire Shield needs attack provenance. Nick needs turn-scoped usage and attack scheduling. Great Weapon Fighting with Savage Attacker needs individual dice and alternative roll results. These require substantial new semantics. Encoding each through another `changesThisAttack` flag would defeat the decision.

## 6. Evidence gaps

`frozen.ts:367–386,482–499` checks only starting keys at questions and settlement. Damage and recheck steps have no direct assertions. Intermediate errors can cancel. `431–436` skips fixed modifiers and ignores added-die size and sign. `300–306` collapses every non-active effect state. The judge can therefore miss incorrect arithmetic, timing and expiration history.

## 7. Three changes before another author

1. **Separate action legality, proposal and commitment.** Preserve provenance and derive ordering from explicit dependencies.
2. **Make question identity structural.** Include branch history, instance, clause and operation path. Reject duplicate identities.
3. **Strengthen the independent judge.** Compare every declared value and event, then test reordered keys, repeated instances and divergent restarts.
