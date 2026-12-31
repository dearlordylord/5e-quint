# Architecture decisions

These condensed records preserve reasons, alternatives, and consequences. Linked
code and checks own current interfaces and enforcement. Historical choices and
superseded designs are labeled rather than presented as current instructions.

The [complete records before the prose cleanup](https://github.com/dearlordylord/5e-quint/tree/73d7acf98eec024d841f7f9f86c1e8f6a64f95b5/docs/adr)
retain their original wording. These summaries recover their rationale without
reinstating obsolete inventories or changing runtime contracts. Future reversals
belong in linked successor records so the reason for the change stays visible.

The [cleanup reassessment](../research/prose-cleanup-reassessment.md) records the
review scope, targeted repairs, and limits of the executable replacements.

| Record                                                                                         | Context preserved                                                     |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| [Focused Quint slices and target-owned parity](0001-forest-of-qnt-slices.md)                   | Combinatorial cost, independent calibration, and target coupling.     |
| [Character and Battle ownership](0002-character-creature-monster-ownership.md)                 | Separate authorship, incomplete choices, and battle settlement.       |
| [Stat Blocks and provenance](0003-monster-stat-blocks-authored-data-provenance.md)             | Reusable execution, text-only content, and licensed source authority. |
| [Light and sight](0004-light-obscurement-sight-source-facts-and-witnesses.md)                  | Durable source facts versus fresh Table observations.                 |
| [Companion naming](0005-battle-companion-rule-source-module-naming.md)                         | Historical rule traceability and later generic module names.          |
| [Earlier replay model](0006-battle-runtime-holes-do-not-expose-partial-state.md)               | Superseded by 0009; retained to explain the change.                   |
| [Saved Play Session ownership](0007-public-play-session-tenure-and-ownership.md)               | OAuth ownership without model-visible bearer grants.                  |
| [Public MCP hosting](0008-public-mcp-runs-in-a-provider-neutral-node-container.md)             | Why the initial deployment chose a portable Node container.           |
| [Replay and interrupt checkpoints](0009-battle-continuation-checkpoints-and-frontiers.md)      | Runtime ownership of sequencing and committed Reaction spends.        |
| [Pending procedure identity](0010-battle-pending-procedures-derive-from-execution-requests.md) | Canonical requests instead of a second persisted cursor.              |
| [Proposed · Battle procedure recovery](0011-battle-procedures-and-recovery.md)                 | How Runtime would resume nested calls while Core resolves the rules.  |

For the open [battle execution comparison](../design/battle-execution/ROADMAP.md#how-much-of-the-engine-should-change),
read 0009 and 0010 as the current contract and 0011 as a proposal. The
[verification examples](../design/battle-execution/verification.md#what-does-lean-tell-us-about-a-replacement-interpreter)
explain how Lean complements the Quint checks in 0001.

The format follows [Nygard](https://www.cognitect.com/blog/2011/11/15/documenting-architecture-decisions),
[AWS](https://docs.aws.amazon.com/prescriptive-guidance/latest/architectural-decision-records/adr-process.html),
and [Microsoft](https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record).
