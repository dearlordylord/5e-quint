# The four Quint replays on the updated Runtime

On `8d7e1bc0c2c01262d86acaea380baab404f9a0f6`, with frozen Runtime
`132417bc2bfaa488ebf8f24b78f4d07a6e6dedaa`, all four ARM Rust comparisons
passed. The package typecheck also passed. The new trace covered five
transitions after initialization. The three existing traces covered 17, 17
and 16. These counts report one replay per scene with seed 1349 and one
allowed sample per replay. [ARM replay](corrected-mbt-arm.log) · [Reach](corrected-reach.jsonl) · [Package typecheck](corrected-typecheck-arm.log)

The Core caller waited through the Rebuke offer, restoration and refused
damage reply. The offered Reaction preserved the Wizard's hit on the Fighter
for 4 damage and 4 HP lost. After the decline, the caller read 14 HP and
Speed 20 once before the Fighter healed to 22 and ended into the Druid's turn.
MCP play and production qualification remain open.

## Earlier runs

The merged revision `f348b6166c5025cc80d539a4636bc10569da23e3` used the strengthened
model and Runtime from `abe281c7556394458eb9edcc34e2feef9e291a48`. ARM Rust ran
one trace for each comparison with seed 1349 and a sample limit of one per
trace. All four reached the real Fighter End Turn.

| Replay                                            | Checked transitions after initialization |
| ------------------------------------------------- | ---------------------------------------- |
| Ordinary hit                                      | 17                                       |
| Buffered hit with Temporary HP and a healing cap  | 17                                       |
| Natural-1 miss                                    | 16                                       |
| Core caller waiting for the Ray's Rebuke decision | 5                                        |

The last replay also checked the current damage result and that the Core
caller read the world once, after the decline and before Second Wind healing.
The other three replays used their existing model and budgets. [ARM log](arm.log) · [Reach](reach.jsonl)

The [early read control](../core-caller-baseline/README.md) and
[damage attribution control](../core-caller-damage-result/README.md) recorded
their first divergences on their own source revisions. These four paths
qualify the selected experimental Runtime scenario. Wider model sampling,
MCP play and the production switch remain open.

## The explicit driver types

The replay also passed all four comparisons at
`435cb376430443608d610e6296cb8ec23c65894b` after annotating the fixture's four
generated inputs. The package typecheck separately found that a Runtime
interrupt can have a trigger other than after-damage and carries no
`damageResult` in that case. The driver now narrows the actual interrupt
before reading its result. The model still compares the same damage values
and phases. [ARM replay](typed-arm.log) · [Reach](typed-reach.jsonl) · [Typecheck log](typecheck-arm.log)

## Runtime settlement refactor

All four traces passed again on `64110f020f6a5fe7ba12ef587a89e3327f7086d7`, with
Runtime from `5c282372c1876c74ac3eb4d0ae78e4056902effe` and the driver narrowing
the current interrupt. The separate package typecheck then found one error in
Runtime's `bindCorePause`: the helper had checked the result's state but its
return type did not preserve that narrowing. [ARM replay](refactor-mbt-arm.log) · [Reach](refactor-reach.jsonl) · [Typecheck log](refactor-typecheck-arm.log)
