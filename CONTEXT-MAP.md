# Context map

Before fixes, questions, reports and reviews, read the applicable routes.
For designs, start with [Architecture](ARCHITECTURE.md), then the relevant contracts.

| Topic                                                                                            | Read first                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Rules and calculations                                                                           | [Rules procedure](ARCHITECTURE.md#reading-and-formalizing-rules), relevant [SRD](.references/srd-5.2.1/), [language](UBIQUITOUS_LANGUAGE.md), [assumptions](ASSUMPTIONS.md).                           |
| Author or publish Units, Stat Blocks, examples or fixtures; change Core, Surface or interpreters | [Scope/licensing](ARCHITECTURE.md#content-scope-and-licensing), [shared mechanics](ARCHITECTURE.md#authored-content), [Surface](packages/surface/README.md), owning runtime below.                     |
| Saved characters, Play Sessions and loading                                                      | [Old saves](CONTRIBUTING.md#old-saves), [saved data](ARCHITECTURE.md#saved-data).                                                                                                                      |
| Rules with specs, proofs, MBT or check performance                                               | [Executable owners](ARCHITECTURE.md#executable-owners), [verification](docs/agents/verification.md); behavior changes with specs also require [readiness](CONTRIBUTING.md#when-a-capability-is-ready). |
| Lean research and reports                                                                        | [Lean/reporting](formal/lean-battle-core/README.md), [research questions](formal/lean-battle-core/ROADMAP.md#choosing-a-research-question).                                                            |
| Planning, evaluating or reporting a battle execution experiment (BEDR)                           | [What would change the architecture decision?](docs/design/battle-execution/ROADMAP.md#how-much-evidence-does-a-research-question-need)                                                                |
| Editing the Battle Execution Design Rationale (BEDR)                                             | [Local instructions](docs/design/battle-execution/AGENTS.md), including methodology and editing skill, before affected question/evidence.                                                              |
| Readiness, PRs and reviews                                                                       | [Contributing](CONTRIBUTING.md).                                                                                                                                                                       |
| Checks and generated artifacts                                                                   | [Verification](docs/agents/verification.md), [regeneration](docs/agents/regeneration.md).                                                                                                              |
| Mushroom publication/schemas                                                                     | [Authoring](docs/mushroom-playbook/AUTHORING.md), [architecture](docs/mushroom-playbook/ARCHITECTURE.md), [schemas](packages/surface/src/surface/mushroom-collections.ts).                             |
| Independent SDKs                                                                                 | [Cleanroom](docs/cleanroom/CONTEXT.md), [Opaque Oracle](packages/opaque-oracle/README.md).                                                                                                             |
| Releases and deployment                                                                          | [Distribution](scripts/distribution/README.md), [MCP operations](operations/public-mcp/README.md).                                                                                                     |
| Support, issues and integration                                                                  | [Coverage/acceptance](plans/README.md), [issues](docs/agents/issue-tracker.md), [integration](docs/agents/integration.md).                                                                             |

## Runtime contracts

[Creation](packages/character-creation-runtime/README.md) · [Sheet](packages/character-sheet-runtime/README.md) · [Character-to-Battle](packages/character-battle-runtime/README.md) · [Battle](packages/battle-runtime/README.md) · [Battle domain](battle/DOMAIN.md) · [Shared algebras](packages/shared-algebras/README.md) · [MCP](packages/mcp/README.md) · [Browser](packages/app/README.md) · [Optional tactical space](packages/tactical-space/README.md)

## Decisions and history

[ADRs](docs/adr/README.md) distinguish current, proposed and superseded decisions.
[BEDR](docs/design/battle-execution/README.md) records the investigation, not today's runtime contract.
[Historical research](docs/research/README.md) preserves evidence, not standing instructions.
