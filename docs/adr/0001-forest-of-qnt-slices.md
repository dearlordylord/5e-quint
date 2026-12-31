# Focused Quint slices and target-owned parity harnesses

A whole-battle model multiplies combinations of creatures, turns, effects, and
inputs. Small Quint slices import shared atomic rules. The production reducer
composes their behavior. A bounded integration fixture exercises their
sequencing without becoming the generator input. Broad transitive imports also
made historical trace generation expensive; the
[closure gate](../../scripts/check-mbt-driver-closure.cjs) owns the current import
budget and exceptions.

Each language target owns its parity harness against the same Quint source. A
shared FFI harness would couple target implementations. Production TypeScript
calibration comes first so a later mismatch can be investigated without
conflating a specification error, a bridge error, and a target implementation
error.

Portable input admission requires semantic obligations joined to Quint owners,
runtime owners, and executable parity witnesses. Cleanroom-facing branches
replay through TypeScript; supported Surface profiles and selected authored
Units join calibrated obligations, and command dispatch is exhaustive. Parsing,
proof, or trace emission alone does not establish readiness. These are admission
requirements, not a claim that every join is implemented. Proof-only, vocabulary,
and witness-protocol leaves have distinct roles.

## What can a second interpreter check?

[Lean battle histories](../design/battle-execution/verification.md#what-does-lean-tell-us-about-a-replacement-interpreter)
can show whether a law reaches a disputed interaction. For example, Lean
could interrupt Bane between recipients and reinstall an ended penalty.
The production route and its Quint slice consume the grouped outcomes.
An execution allowed by one model can be absent from the other. Compare
the available decisions before attributing a discrepancy to production.

This leaves [target-owned MBT](../../ARCHITECTURE.md#executable-owners)
in place. Sharing an incorrect translation could make two interpreters
agree. Rule coverage and the portability of the execution design remain
separate questions.

The [typed witness protocol](../../packages/battle-runtime/battle-runtime-witness-protocol.qnt)
owns the current witness representation.
