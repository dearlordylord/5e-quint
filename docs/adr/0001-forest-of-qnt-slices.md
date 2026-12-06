# Forest of QNT slices, no single top, sibling Target-owned language harnesses

## Decision

Use reusable rule cores and focused QNT slices. Compose behavior in the production
reducer and test cross-slice sequencing in a bounded fixture world. That fixture
is not generator input or proof of exhaustive whole-battle coverage.

Each language target owns its independent parity harness against the same QNT
source. Keep harnesses independent so adding a target does not couple existing
implementations.

## TypeScript calibration before another language target

Portable input admission requires a production TypeScript calibration: semantic
obligations join QNT owners, runtime owners and executable parity witnesses;
cleanroom-facing branches replay through TypeScript; supported Surface profiles
and selected authored Units join calibrated obligations; command dispatch is
exhaustive. Parsing, proof or trace emission alone does not establish readiness.
These are admission requirements, not a claim that every join is implemented.
Proof-only, vocabulary and witness-protocol leaves have distinct roles.

## Witness design

Prefer literal outcomes for deterministic witnesses. Use a computed oracle when
mutable state requires the rule reducer; do not duplicate its algorithm to avoid
an import. Use picks for sampled input forwarded to production, and separate
actions for discovery, fill, rejection, interrupt and resume paths.

Keep procedure facts local and protocol state in the
[typed witness protocol](../../packages/battle-runtime/battle-runtime-witness-protocol.qnt).
The [closure and storage gate](../../scripts/check-mbt-driver-closure.cjs) owns its
budgets, exceptions, validated leaves and forbidden-storage patterns. Its scoped
checks do not prove arbitrary witness semantics or complete calibration.
