# One admission deals its damage once, whatever its label

In the shared-Core fixture, the label a rule author gave to damage also decided whether that damage was a repeat. After a save, renamed Spark took the target from 18 to 14 HP. A new Ray that happened to be labelled `Spark` was refused after its attack and damage rolls. The [failures](present-failures-5155.log) were reproduced on `5155aac409` with [this program](present-failures-5155.ts.txt).

The owner of the fixture battle now numbers each admitted procedure. The [expected rows](expectations.md) were committed first, then the failures, then [three candidate shapes](shapes.md), then the [owner](owner.ts). [Core](../../ordered-hit/core.ts) lost its label check and received no check in its place. A rule or a procedure has no place to state an admission.

## Observed

The [rows](../author-label-collision.ts) ran on the server at `d02e998404`, Node 24.22.3, under the ordinary broad lock.

| Row                                                   | Before                                                      | Now                                                                                                     |
| ----------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Same admission, new label, after a save               | 14 HP, second notification                                  | 18 HP, one notification                                                                                 |
| New Ray with the old label, source, target and amount | Refused after both rolls                                    | Hit 16 against AC 15, 14 HP, one notification with its Hit                                              |
| Save at the Hellish Rebuke question                   | Same label: refused and the question lost. New label: 14 HP | 18 HP, the same question owed. Accepting ends at target 18, striker 16, one Reaction and one slot spent |
| Spark, then a Ray with its label, in one parent       | Refused                                                     | 14 HP, two notifications                                                                                |
| The same answer submitted twice                       | No question identity. A renamed second run reached 14 HP    | Second submission refused, before and after a save                                                      |

A sixth row, added after the expectations, rejects an admission the owner never issued.

The [controls](controls.sh) change one rule at a time in a copy. [Output](server-run/spark-controls.log)

| Changed rule                                      | First failing row                               |
| ------------------------------------------------- | ----------------------------------------------- |
| The label decides what is a repeat                | 1, at 14 HP                                     |
| Source, target and amount decide what is a repeat | 2, the new Ray is taken for Spark. Row 1 passes |
| A finished admission runs again                   | 1, at 14 HP                                     |
| The admission finishes when its damage is written | 3, the owed question is lost                    |
| Any answer is accepted for the waiting question   | 5                                               |

## The series still prints its known Spark failure

All [nine fixture commands](server-run/exits.txt) passed at `d02e998404`. Apart from the lock's own lines, their output is byte-identical to the 5155 series, including the known Spark row at 14 against 18. That row calls `run` a second time and passes only a world. Each `run` is a complete new admission, so 14 HP is now the correct answer to the question the row asks.

The [call-site change](call-sites.patch) makes it ask the intended question through `revisit`. In a disposable copy the series then reports zero known failures and six of six primitive sets. [Output](server-run/call-sites-series.log)

The same patch changes `ordered-hit/trial.ts`. That program is outside the nine commands and **fails without the patch**. It asserted that a second `run` with an old label is refused, which is the defect. Patched, it passes. [Output](server-run/call-sites-trial.log)

## What this says about Battle Runtime

It shows that one Core can carry both behaviors, with the identity held entirely by the caller that admits a procedure. Hellish Rebuke came from the existing fixture rule file, unedited.

It does not show that Battle Runtime has this property or lacks it. No Runtime admission, continuation, SQLite save, Quint trace or MCP game ran. In particular:

- The fixture returns to a waiting question by running the admission again from its starting world. Runtime keeps its current state and a continuation, so its owed response needs its own witness.
- A rule with an effect outside the fixture world would act again during that return. A test observer that fills an array sees the rebuilt notification again. The rebuilt run contains one application in total.
- The caller must supply the same procedure on return. The owner does not detect different damage from a changed procedure while an admission waits.
- One admission waits at a time. Two holders of the same save can each accept an answer. Choosing one of them belongs to the store.
- Spark is synthetic. No new mechanic interaction is counted.

## Reproduce

```sh
pnpm exec tsx docs/design/battle-execution/experiments/admitted-step-boundary/author-label-collision.ts
bash docs/design/battle-execution/experiments/admitted-step-boundary/spark-admission/controls.sh
```

The [server script](server-run/script.sh) runs both, the nine commands and the patched copy. The archive is `/srv/logs/1349-claude-spark-series1.tar.gz`, SHA-256 `e2594fe37e15b09b2348c0183103b3a718f78f173a1e6d406fbbd59d34b7f64a`.
