# One admission deals its damage once, whatever its label

In the shared-Core fixture, the label a rule author gave to damage also decided whether that damage was a repeat. After a save, renamed Spark took the target from 18 to 14 HP. A new Ray that happened to be labelled `Spark` was refused after its attack and damage rolls. The [failures](present-failures-5155.log) were reproduced on `5155aac409` with [this program](present-failures-5155.ts.txt).

The owner of the fixture battle now numbers each admitted procedure. The [expected rows](expectations.md) were committed first, then the failures, then [three candidate shapes](shapes.md), then the [owner](owner.ts). [Core](../../ordered-hit/core.ts) lost its label check and received no check in its place. A rule or a procedure has no place to state an admission.

## Observed

The [rows](../author-label-collision.ts) ran on the server at `1f38f61253`, Node 24.22.3, under the ordinary broad lock. [Output](server-run/spark-rows.log)

| Row                                                   | Before                                                      | Now                                                                                                                  |
| ----------------------------------------------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Same admission, new label, after a save               | 14 HP, second notification                                  | 18 HP, one notification                                                                                              |
| New Ray with the old label, source, target and amount | Refused after both rolls                                    | Hit 16 against AC 15, 14 HP, one notification with its Hit                                                           |
| Save at the Hellish Rebuke question                   | Same label: refused and the question lost. New label: 14 HP | 18 HP, the same question owed. Accepting ends at target 18, striker 16, one Reaction and one slot spent              |
| Spark, then a Ray with its label, in one parent       | Refused                                                     | 14 HP, two notifications                                                                                             |
| The same answer submitted twice                       | No question identity. A renamed second run reached 14 HP    | Second submission refused, before and after a save. The refusal shows the same 18 HP and the spent Reaction and slot |

## What an independent review found in the first owner

The first owner at `d02e998404` passed those five rows. While an admission waited, its saved `world` was the one from before the admission, and only the returned turn held the visible one. The review followed Spark to an accepted Rebuke and submitted the same answer again. The refusal carried 22 HP with the Reaction and slot unspent, although the player had already seen 18 HP and paid both. Row 5 had compared only the save.

`Battle.world` is now always the visible world. A waiting admission names its starting world `from`. A turn has no second world to disagree with. The [rows for the review](expectations.md#rows-added-after-an-independent-review) were committed first and [failed](review-failures.log).

| Review finding                                                                       | Decision                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A refusal shows the world before the pending damage                                  | Fixed. Rows 5 and 7                                                                                                                                                                                                          |
| Admission 0 counts as settled                                                        | Fixed. Row 6 also tries -1 and 0.5                                                                                                                                                                                           |
| A waiting admission is returned with a different procedure                           | Fixed as far as the fixture can see it. The owner stops a return that misses the owed question or reaches it with different creatures or turn. Damage the replacement would deal only after the question still passes. Row 8 |
| `answer` ignores the prompt inside the question                                      | Kept, and the type of `answer` no longer mentions a prompt. The text contains the author's label. Checking it would make a rename refuse a lawful answer. Row 9                                                              |
| An outside observer is told again on each rebuild                                    | Kept. The world and every rule see one application. An array outside the world is the test's own effect, which the fixture cannot undo. Rows 3 and 4 now state the whole list instead of clearing it                         |
| Omitting the admission number in `answer` or `revisit` passes                        | The code was right and untested. Row 7                                                                                                                                                                                       |
| Two holders of one save can each go on, and nothing else is admitted while one waits | Outside this fixture. Choosing one save belongs to the store. Row 7 checks that a second admission is stopped and the waiting one survives                                                                                   |

## Controls

The [controls](controls.sh) change one rule at a time in a copy. [Output](server-run/spark-controls.log)

| Changed rule                                                   | First failing check                                         |
| -------------------------------------------------------------- | ----------------------------------------------------------- |
| The label decides what is a repeat                             | Row 1, at 14 HP                                             |
| Source, target and amount decide what is a repeat              | Row 2, the new Ray is taken for Spark. Row 1 passes         |
| A finished admission runs again                                | Row 1, at 14 HP. The series and the maul trial also stop    |
| The admission finishes when its damage is written              | Row 3, the owed question is lost. The maul trial also stops |
| A waiting battle shows the world it was admitted to            | Row 3, at 22 HP                                             |
| Any answer is accepted for the waiting question                | Row 5                                                       |
| A refusal shows the world the admission started from           | Row 5, at 22 HP                                             |
| Admission 0 is settled                                         | Row 6                                                       |
| `answer` ignores the admission number                          | Row 7                                                       |
| `revisit` ignores the admission number                         | Row 7                                                       |
| A new admission replaces a waiting one                         | Row 7                                                       |
| A return may reach its question in another position            | Row 8, with 20 damage                                       |
| A return may finish without its question                       | Row 8, with no damage                                       |
| The question's label must match                                | Row 9                                                       |
| Positions are compared without passing through the save format | Row 10                                                      |
| A settled admission is reported as waiting                     | The series, `revisited Spark`                               |

## The known Spark failure now passes in the series

The series used to call `run` a second time with nothing but a world. Each `run` is a complete new admission, so 14 HP was the right answer to that question. It now asks through `revisit`, checks 18 HP and checks that the admission is settled. Its known-failure waiver is gone.

Eight of the [nine fixture commands](server-run/exits.txt) print the same as the archived 5155 series, apart from the lock's own lines. `composition-series` differs only in the Spark row:

- The line for `"case":"admission"` with 14 against 18 is gone.
- For the fixture primitives, passing runs go from 65 to 66 and known failures from 1 to 0.
- Sets with any passing run, sets with all runs passing and verified sets go from 5 to 6. Sets with failures go from 1 to 0.
- `admission` moves from the failing keys to the verified keys.

`admission` is one synthetic mechanic in that list. The sixth set is no new interaction.

`ordered-hit/trial.ts` used to assert that a second `run` with an old label is refused, which was the defect. It now admits the maul with Topple, the readied Ray and Hellish Rebuke, returns from a save at each of its 13 questions and compares the end with the uninterrupted run. Revisiting the finished maul, its hit alone or its retaliation alone leaves the Wizard at 5 HP and the striker at 20.

## What this says about Battle Runtime

It shows that one Core can carry both behaviors, with the identity held entirely by the caller that admits a procedure. Hellish Rebuke came from the existing fixture rule file, unedited.

It does not show that Battle Runtime has this property or lacks it. No Runtime admission, continuation, SQLite save, Quint trace or MCP game ran. In particular:

- The fixture returns to a waiting question by running the admission again from its starting world. Runtime keeps its current state and a continuation, so its owed response needs its own witness.
- A rule with an effect outside the fixture world would act again during that return. A test observer that fills an array sees the earlier notifications again after every answer.
- The caller must supply the same procedure on return. The owner compares what is visible at the owed question. It does not see a replacement that reaches the same position by other means, or that differs only afterwards.
- One admission waits at a time. Two holders of the same save can each accept an answer. Choosing one of them belongs to the store.
- Spark is synthetic. No new mechanic interaction is counted.

## Reproduce

```sh
pnpm exec tsx docs/design/battle-execution/experiments/admitted-step-boundary/author-label-collision.ts
bash docs/design/battle-execution/experiments/admitted-step-boundary/spark-admission/controls.sh
```

The [server script](server-run/script.sh) runs both, the nine commands, the maul trial and the Rebuke sight programs. The archive is `/srv/logs/1349-claude-spark-int-series4.tar.gz`, SHA-256 `4af02c92e141fb14cc6aca84f0135e4c86825ae6511c79107fc55db83d3f62da`.

[Type checking](server-run/types.sh) reports the same ten errors for these fixture folders at `5155aac409` and here, all from the exact optional property setting. [Output](server-run/types.log)
