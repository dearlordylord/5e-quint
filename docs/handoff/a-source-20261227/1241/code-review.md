# Independent CODE review: #1241 finite Concentration

Verdict: **ACCEPT SOURCE CHECKPOINT ONLY**. No blocking code finding in the reviewed source delta. This is not permission to open a PR or call the capability ready.

I wrote none of these changes. I read the worker instructions, current worktree CONTRIBUTING.md, ARCHITECTURE.md and the exact 20261227-1557 source clearance. I reviewed the actual 79 changed paths against parent `0ef48bcbfd7a219d9a87cdf262ae46616f6ef37f`, including the new files, the 82-path inventory and the dependency closure described below. The three unchanged paths are the current Concentration teardown, Moonbeam and Sleet Storm Quint consumers; their newer real-play implementations remain intact.

## Binding

All 82 actual file byte counts and SHA256 values matched `source-manifest.json`; all 79 changed paths are inside that inventory. These counts describe source inventory, not executed tests or proven behaviors.

| Artifact                            | SHA256                                                           |
| ----------------------------------- | ---------------------------------------------------------------- |
| applied-source/source-manifest.json | c4e1fbdcd05d61e6b169c8f8dfa6f1bee9c8b92cd0575b3924eeb63e7c329091 |
| candidate-final.patch               | 1d6ecda418145a782d82798c53509a2bc6c17e85d17e8d0334e019f7dfc3306c |
| manifest-final.json                 | f01bb9d540d9b81d911d3d66a8970c2e1e0bf116e6aaeba1bde355efd3546a2d |
| protected-incoming-witness.json     | f7378921ce27aa4f8d98448cd2524e578f639d3fd9cf86591b271c0f18e153e0 |
| resolution-report.md                | 9cf4a29ec32cd4e69ad581266115f2e7967444e68b3dbfccdd5e3633fe115fb5 |
| ../finite-renewal-contract.md       | 32abde89d12d852bf1ffcf523a656d8fec7e67082edc18e8ba2dea43f1d0f67b |

The manifest binds individual files rather than treating a previous preparation review as final acceptance.

## Code and dependency review

- Concentration expiration now requires finite ticks in its shared type and both relevant expiration codecs. The bare condition-expiration string is removed from the vocabulary, decoder and producers together. There is no old-save migration or alternate indefinite fallback. The existing raw representation codec's finite-number boundary and the stricter execution duration codec remain distinct existing responsibilities.
- Canonical duration conversion is shared by roll modifiers and scalar buffs; the other affected admissions bind their own authored duration and reject unsupported facts. No spell-name dispatch or second countdown was introduced. Surface continues to supply each spell's duration; Core applies the shared lifetime procedure.
- The extracted caster-clock allocator preserves the original failed-save allocation/filter behavior, including `replaceExistingSameSpellDuration`. Faerie Fire invokes it after accepted save outcomes/resource settlement, then binds outlined objects to the returned occurrence. Its new clock also covers object-only casts and surviving objects after the last outlined creature leaves.
- Object reconciliation checks caster, procedure and exact clock effectRef, copies remaining expiration from that clock, and removes unmatched outlines. Both existing direct ticking and round-cohort ticking use it. It does not decrement an independent object counter. Recasts and another caster cannot adopt an old object's clock merely because the spell name matches.
- I followed roundDurationCohort, pending turn/checkpoint handling, duration partitioning and source teardown, ordinary Concentration break/removal, retained spell binding and derived object illumination. The finite changes do not advance the cohort or allocate a new occurrence on each tick. The existing failed-save Reaction opening remains before resource settlement; the pre-cast forced-movement checkpoint remains preserved. Current sent-answer validation still returns invalidFill before computing missing initial holes.
- The actual roll-modifier diff leaves the priced-component signature guard untouched. The scalar-buff diff leaves the parent slot-origin support/amount calculation intact; replacing the expiration helper does not alter slot arithmetic. Current grapple facts, Light execution shapes and current real-play Quint consumers survive the rebind.
- The fixture edits give existing synthetic effects explicit maxima without changing their owners, retained source procedure, damage/control assertions or asked-fact handling. The evolved teardown/Moonbeam/Sleet Storm fixtures were not restored from obsolete synthetic versions. Calm Emotions compares stable occurrence identities across ticking rather than relying on object identity; recast assertions still reject the replaced occurrences and retain the other caster's effects.

## Tests inspected, not executed

The new runtime tests specify independent 10/100-round maximums for Bless/Shield of Faith, required-duration decoding, object-only/mixed Faerie Fire, removal, recast, two casters and exact outline-clock ownership. Their duration and gameplay assertions do not just call the new expiration helper to compute expected elapsed lifetimes. Existing collectors and spell-admission assertions retain their mechanical expectations while adding finite expiration values. The new MCP scenes specify real offered casts/turns and observable modifier, HP, AC, Concentration and object-light changes on both surfaces, with end_battle. These are useful authored checks; their successful execution and cleanup are not established by this review.

## Qualification limits

Static reading and byte/hash inventory only. No tests, typechecks, analyzers, compiler, generation, API emission, MCP/public play, CI, installation or Git mutation was performed by this reviewer. All execution/generation/API/public qualification remains **NOTRUN** for this checkpoint. Generated schema, authored approvals/pins and declarations are deliberately outside this source-only scope and remain pending the separately authorized route. No PR, READY, whole-issue closure or current-master qualification is approved here.
