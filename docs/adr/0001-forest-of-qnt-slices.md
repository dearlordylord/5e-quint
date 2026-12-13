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

The [typed witness protocol](../../packages/battle-runtime/battle-runtime-witness-protocol.qnt)
owns the current witness representation.
