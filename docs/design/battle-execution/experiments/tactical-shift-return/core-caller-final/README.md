# The four Quint replays on the updated Runtime

The merged revision `f348b6166c5025cc80d539a4636bc10569da23e3` used the strengthened
model and Runtime from `abe281c7556394458eb9edcc34e2feef9e291a48`. ARM Rust ran
one trace for each comparison with seed 1349 and a sample limit of one per
trace. All four reached the real Fighter End Turn.

| Replay | Checked transitions after initialization |
| --- | --- |
| Ordinary hit | 17 |
| Buffered hit with Temporary HP and a healing cap | 17 |
| Natural-1 miss | 16 |
| Core caller waiting for the Ray's Rebuke decision | 5 |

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
