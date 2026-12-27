# Train 66 — verification planning and early lint selection

Source: `95bb32ebcdfbdb653939a1f1ccfad4a6581bb9b9`, compared with `f70ae778f4e7f7a107e9dcd3e88f905a7191f64f`. [Five source paths and hashes](source.json), [complete delta](source.diff).

The new public plan requires an explicit base and describes package types, tests and lint commands without running them. Shared lint-policy JSON now selects full-root lint; ordinary data-only JSON does not. Existing typecheck execution remains separate. This change does not alter SDK declarations or game mechanics.

The full [enabler CODE](reviews/train66-enabler-code-review.md) and [RULE](reviews/train66-enabler-rule-review.md) reviews, then [early-lint CODE](reviews/train66-earlylint-code-review.md) and [RULE V2 resolution](reviews/train66-earlylint-rule-review.md), retain their scope and history. The initial policy-JSON finding remains visible; V2 resolves it. These source reviews do not constitute executed checks.

[Producer stdout](execution/producer-node15.stdout) records 15 Node tests passing. This checks planner behavior; it is not an integrated lint execution. [Selection provenance](execution/producer-selection.json) distinguishes the selected stdout from its omitted private tool envelope.

At the integrated source head, the three actual R2 commands each exited 0: [root Oxlint](execution/root-oxlint.json), [public planning](execution/verification-plan.json), and [complexity](execution/complexity.json). Each adjacent `.stdout` and `.stderr` retains the actual output with path substitutions. The plan output lists proposed checks; those listed package checks were not executed by planning. Complexity reports the existing baseline of 456 violations in 203 files and maximum 8 for new production functions. [Root terminal verification](execution/root-terminal-verification.json) records controller/final guard 0 and unchanged source/dependency guards. Large dependency inventories are intentionally not republished.

From a checkout of the source commit, with the repository's documented toolchain and installed frozen dependencies, reproduce the producer tests and public commands from the repository root:

```sh
node --test scripts/affected-typecheck.test.mjs
pnpm --silent plan:verification --base f70ae778f4e7f7a107e9dcd3e88f905a7191f64f
pnpm lint:oxlint
pnpm check:complexity
```

Actual R2 ran `node scripts/run-oxlint.mjs` inside its already acquired normal owner/broad route; `pnpm lint:oxlint` is the public standalone entrypoint. This package requires no private helper to reproduce these public commands. [Recorded tool versions](execution/node.version) and [pnpm version](execution/pnpm.version) describe that execution.

The two actual public `pnpm regenerate` runs both exited 0 at the same source head: [first receipt](generation/first-public.child.json), [second receipt](generation/second-public.child.json). Both completed the [14 canonical stages](generation/canonical-steps.json). [First root verification](generation/root-first-verification.json) and [second root verification](generation/root-second-verification.json) bind 11,338 source paths, zero changed paths, and 32 retained report bodies. The first controller intentionally returned 78 for candidate review; the second returned 0 with byte stability. The 22,676 body verifications in each root receipt count two copies of those 11,338 paths, not additional source files. Generation does not constitute API emission or independent artifact approval.

PR #1706 is open against the qualified train 65 base, with exactly five source files. Final CI and landing remain **pending**; this package does not claim merge readiness. [Status](status.json) preserves that distinction.

[Provenance](provenance.json) records original and public-view hashes. Private checkout/evidence paths are descriptive placeholders, not runnable locations. Raw tool session metadata is omitted. [Manifest](manifest.json) hashes every other member; it does not hash itself.
