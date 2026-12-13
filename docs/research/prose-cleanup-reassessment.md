# Prose cleanup reassessment

The review compares the pre-cleanup base `73d7acf98` with `abc02c7a4`, after
[PR #921](https://github.com/dearlordylord/5e-quint/pull/921) and its CI fix.
It reassesses preservation of architectural reasoning separately from executable
enforcement and agent instruction utility.

## Scope and limits

Fresh reviewers covered 252 changed Markdown, rule, and skill paths in four
partitions: 10 ADRs, 55 architecture/package documents, 151 research/plan paths,
and 36 instruction/workflow paths. Each partition has per-file dispositions.
Large generated reports were classified by their inputs, renderer, and surviving
structured artifacts; their individual rows were not independently reconciled.
A fifth reviewer screened the 379 nonprose paths and inspected selected policy,
lint, CI, evidence, and typed-admission conversions. This is not an independent
correctness certification of every changed runtime or generated record.

A separate fresh reviewer challenged the resulting repairs. Reviews used pinned
Git history and targeted current-source reads. They did not rerun model studies,
live publication, or historical hosting benchmarks.

## Decision

Keep executable checks, generated reports produced on demand, and deletion of
completed task lists and obsolete implementation inventories. Preserve unique
reasons, rejected alternatives, external operator facts, and evidence limits in
short documents reached when relevant. A test can preserve a constraint without
preserving why the project chose it.

The [ADR index](../adr/README.md) restores the ten decisions as concise records
with access to their original text. ADR 0006 remains superseded by 0009. ADR 0005
labels the earlier naming decision as historical. Obsolete deferred-feature lists,
module inventories, benchmark figures, and API copies remain retired.

## Targeted repairs

| Finding                                                                                          | Repair owner                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Decision alternatives and tradeoffs were erased or replaced by code links.                       | [ADRs](../adr/README.md)                                                                                                                                                                                                          |
| Portal metadata did not explain separate OAuth UI fields.                                        | [Publication handoff](../../plugins/dnd-srd-oracle/publication/README.md)                                                                                                                                                         |
| Vault recovery limits and the reason for scope-specific token lifetimes disappeared.             | [Authorization](../../packages/mcp/src/saved-session-authorization/README.md)                                                                                                                                                     |
| Offline-copy retention became ambiguously separate from operator attestation.                    | [Migration runbook](../../operations/public-mcp/migrations/README.md)                                                                                                                                                             |
| Independent expected semantics could be confused with runtime-derived observations.              | [Architecture](../../ARCHITECTURE.md), [Surface](../../packages/surface/README.md)                                                                                                                                                |
| Consumer protocol, schema-stage, registry, and trusted spatial adapter explanations disappeared. | [Battle](../../packages/battle-runtime/README.md), [Creation](../../packages/character-creation-runtime/README.md), [Oracle](../../packages/opaque-oracle/README.md), [Tactical adapter](../../packages/tactical-space/README.md) |
| Captured artifacts and rejected research lost discoverable provenance.                           | [Demo](../../.artifacts/creation-battle-demo/README.md), [historical research](README.md), [SRD comparison](srd-5.2.1-downfallx-defect-index.md)                                                                                  |
| The player runner still supplied a heading-only instruction file.                                | [Player contract](../../scripts/raw-swarm/sdk-player/PLAYER.md)                                                                                                                                                                   |
| Existing task stores needed migration after a CLI digest change, with the manual removed.        | [Manual migration](../../.agents/skills/state-machine-workflow/README.md)                                                                                                                                                         |
| Verification and review tools retained mechanisms but lost their evidence limits.                | [Verification](../agents/verification.md), [review tooling](../../scripts/semantic-review/README.md)                                                                                                                              |
| A new MCP test depended on an ancient Git commit absent from shallow checkouts.                  | [Self-contained test fixture](../../packages/mcp/scripts/report-tool-context.test.ts)                                                                                                                                             |

The standalone task-controller and Traits skills remain absent from automatic
project skill discovery. Their manual documentation preserves existing operator
contracts without reinstating mandatory model calls or automatic orchestration.
The root agent instructions remain unchanged.

## What the checks establish

| Conversion                                                                        | Qualified scope                                                                                                                      |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Conditional assignment, switch defaults, asserted membership, shared fixed values | Specific AST forms covered by the rules; broader domain modeling remains judgment.                                                   |
| Workspace privacy and imports                                                     | Actual workspace membership and recognized dependency/import forms; computed imports and some integration paths have separate scope. |
| RAW evidence locators                                                             | Existing files and recognized fragments or bounded line spans; semantic relevance still needs review.                                |
| QNT/procedure evidence closure                                                    | Declared owners, import restrictions, witness and evidence relationships; not independent proof of every game rule.                  |
| Generated report receipts                                                         | Current canonical renderer output; a previously rendered local Markdown copy is not automatically refreshed.                         |
| Review/report validation                                                          | Structure, identity, artifacts, and supported destination checks; not independent judgment or truth of a conclusion.                 |

The instruction ablation remains inconclusive because the tested tasks saturated
its scoring scale. No per-document causal benefit, removal safety, or quality
equivalence follows from this reassessment. Restoring the live player's contract
has not been measured as a model performance gain.
