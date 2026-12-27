# Train 67 — select one workspace typecheck execution

Source `64aef1c0c9088e200eca46f7a07133d770feb7f3` against `95bb32ebcdfbdb653939a1f1ccfad4a6581bb9b9`: [four paths and hashes](source.json), [complete source delta](source.diff). This adds an explicit `--typechecks workspace` plan strategy. It preserves affected-package inventory, default package strategy, lint and tests, while selecting one existing workspace command instead of repeated package-owned shared compilations. Planning itself executes no checks. No SDK declaration or game-mechanics change is claimed.

[Full CODE](reviews/workspace-typecheck-code-review.md) and [RULE/contract](reviews/workspace-typecheck-rule-review.md) reviews distinguish this source approval from execution and performance. No measured speedup is established; the workspace route checks unrelated packages too and may do more work.

[Producer Node stdout](producer/node19.stdout) records 19 passing fixtures. [Producer summary](producer/summary.json) records Node24.18.0 and 5 passing Python renderer fixtures. The Python raw log is unavailable; that count remains a producer assertion, not newly executed evidence. No fixture rerun was performed for packaging.

The integrated actual plan and three owning commands all exited 0: [plan](owning/verification-plan.json), [root lint](owning/root-oxlint.json), [one workspace typecheck](owning/workspace-typecheck.json), [complexity](owning/complexity.json). Each has adjacent raw stdout/stderr. The [actual manifest](owning/commands.json) and [rendered runner](owning/selected-run.sh) show one exact under-broad `pnpm run typecheck:turbo`; the inventory's per-package commands were not also dispatched. The private rendered runner is retained as execution evidence with placeholder paths, not as the reproduction interface.

The workspace command checked 13,387 codec descriptors / 65 refinements / 2,278,885 bytes, one silent shared compiler, and four standalone packages. The shared configuration includes ten whole Node packages. `Scope 4 of 15` is workspace dispatch scope, not tests. Native compiler success follows the actual top-level child 0 and current implementation's all-three-results check; a separate native exit/file-count receipt is not emitted. The [terminal receipt](owning/terminal-verification.json) distinguishes these observations and documents unchanged source/dependency guards. Observed 200.155 seconds for this command is not a comparative speedup measurement. Root lint reports 3,623 files / 109 rules / no diagnostics; complexity retains 456 existing violations across 203 files, maximum 8 for new production functions.

[Existing source-off receipt](sourceoff/receipt.json) and [raw failure assertions](sourceoff/stdout.log) retain four selected planner cases against old95bb behavior: 3 failures / 1 control, followed by [restored 4 passes](sourceoff/restored.stdout.log). The old CLI rejects the new strategy, so the expected success/route-error assertions fail. These are planner/CLI causal checks, not a failed native compiler or performance benchmark. The original nonzero result is preserved.

Canonical public `pnpm regenerate` ran twice with actual child 0/0, all 14 stages, no changed source paths and 32 matching report bodies. FIRST controller 78 deliberately stopped for review; SECOND controller 0 verified stability. [First](generation/first-public.child.json), [second](generation/second-public.child.json), [terminal pair verification](generation/terminal-verification.json), and [compact full-map hashes](generation/full-map-hashes.json) bind all four before/after maps. 45,352 physical copies count 4×11,338 source paths, not additional files. Full source/report/dependency archives are intentionally not duplicated here. Generation is not API emission or independent approval of pins/declarations.

Public reproduction from a checkout of the source commit, using documented frozen dependencies/toolchain, requires no private helper:

```sh
node --test scripts/affected-typecheck.test.mjs
pnpm --silent plan:verification --base 95bb32ebcdfbdb653939a1f1ccfad4a6581bb9b9 --typechecks workspace
pnpm lint:oxlint
pnpm typecheck
pnpm check:complexity
pnpm regenerate
pnpm regenerate
```

The standalone public `pnpm typecheck` acquires its own lock; actual R2 used its exact under-broad route inside an existing normal owner/broad lease. Producer and integrated tool versions differ as explicitly recorded. No new play/API/CI run was performed for this evidence package. **Final CI and landing remain pending; this package is not merge readiness.**

[Provenance](provenance.json) records original/selected/public hashes and path transformations; placeholders are not runnable paths. [Manifest](manifest.json) hashes every other final public member and excludes itself. No private session envelopes, dependency inventories or store metadata are republished.
