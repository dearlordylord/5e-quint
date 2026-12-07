# Restricted Stat Block spell invocation contracts

[Historical decomposition and RAW locators](https://github.com/dearlordylord/5e-quint/blob/825f142319b5972375807c3b5f3657555c2f3432/docs/research/stat-block-restricted-invocation-decomposition.md)
retains the original row/family inventory and discovery record. Its claims that
restrictions have no typed projection and no executable restricted path are
historical, not current support evidence.

[Typed restriction schema](../../packages/surface/src/surface/schema-spell.ts) ·
[Delta admission](../../packages/battle-runtime/src/procedure-admission/stat-block-spell-invocation-deltas.ts) ·
[Inventory evidence checker](../../scripts/stat-block-restricted-invocation-deltas.ts) ·
[Checker tests](../../scripts/stat-block-restricted-invocation-deltas.test.ts)

Use the existing typed restriction vocabulary and identity-independent Stat Block
invocation seam. A pressure group based on prose presence is not an execution
family or a support registry. One reference can carry multiple typed deltas.
Battle lifecycle, initial-state projection and table/world continuation remain
distinct owners; composing them must preserve every component rather than
invent parallel battle state or clone base spell reducers.

## Leaf acceptance

[#424](https://github.com/dearlordylord/5e-quint/issues/424) owns the decomposition
parent and future ticket state. Leaf prerequisites remain bounded children and
honest dependencies, the [#351 reconciliation](https://github.com/dearlordylord/5e-quint/issues/351),
typed Surface restriction projection, and the identity-independent invocation
route associated with [#418](https://github.com/dearlordylord/5e-quint/issues/418).
Each leaf also needs its base spell procedure and destination runtime/table
owner; catalog presence does not establish those prerequisites.

Shared acceptance:

1. Replace opaque execution input with a closed typed restriction payload that
   can express multiple deltas for one reference, while retaining exact prose
   only at the authored/presentation boundary.
2. Project every restriction component to its actual owner and return precise
   typed unsupported or continuation states for components whose owner is
   absent; never silently discard a table/world component after executing a
   battle component.
3. Reuse existing spell procedure, lifecycle, initial-state, and world/table
   owners. Add only the missing Stat Block invocation/restriction seams and any
   genuinely absent generic semantic core.
4. Prove identity independence with equivalent visibly synthetic procedure
   shapes. Runtime dispatch must not read a Stat Block id/name, spell id/name,
   provenance, or protected restriction prose.
5. Give every executable leaf a precise RAW requirement, rules-kernel
   obligation, production owner, semantic-core Quint owner when the destination
   is executable, and focused parity witness. A table/world continuation is
   accepted by its typed boundary evidence rather than by a fake battle/QNT
   owner.
6. Reconcile only the exact rows owned by a completed leaf. The 23 rows must not
   move together merely because the pressure artifact grouped their common
   prose presence.

These acceptance requirements remain unqualified by this documentation audit.
A valid schema or inventory row does not establish RAW fidelity, identity
independence, complete owner routing or a production execution witness.
