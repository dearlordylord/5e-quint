# QNT verification gaps

Battle behavior must remain aligned with the relevant focused battle-runtime
QNT slice, the rule-core slice it imports from, and its focused parity test.

Run one MBT process at a time. Package-local `run` blocks must not be folded
into the default test lane.

A simulated `*.mbt.qnt` driver may import only small, pure leaf modules containing
types, tags, and pure facts, except the existing explicitly allowlisted computed
oracles. Keep broadly imported type-vocabulary modules free of behavioral imports.
The existing closure gate covers configured paths and allowlists; it does not
prove universal semantic purity.

The following backend constraints still lack qualified automated controls:

- Apalache membership before record-field access.
- Rust match-arm leaf tracking: wrap single-action arms in `any { action, }`.
