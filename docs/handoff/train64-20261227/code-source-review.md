# Train64 — independent full incremental CODE/source review

Verdict: **ACCEPT, source only**. No introduced blocking defect found in the complete two-path incremental change. This is not an execution verdict or broad Concentration readiness.

## Binding and eligibility

BASE `668d98dfd0ea4c0213218713038295e5e2c9fbac`; candidate `7ff21c7f3a9439f62a3e865b51082b5945579875`; tree `66133624db138ef20c1c4763c6ad1ef625e570d7`. Normal merge parents are BASE and `79820ff94c9ebb370249ab15cd8ff9782fff9c04`. Working tree is clean. Exactly two changed paths; both candidate blobs and physical bodies equal final798. No other incremental product, metadata or generated change exists.

I authored neither changed product path. Earlier Grapple work is outside this delta. My private Records63 preparation/helper authorship is unrelated and is not being reviewed here.

Complete path/version hashes, parents, physical equality and unchanged caller bindings are in the public source hashes in `manifest.json`. The production blob is `5485d08a730fcc63cd4eceed2eec21eefae4d7a4` (SHA256 `e5d5ed5dbbc9f035d938e1a7ec6a7a6d3bbf48607ee730c4c4349649949f1dad`); test blob is `1144ff2ec3dbd3f1d7b78036b95e3cff2af8fede` (SHA256 `7b348f6065195cfceac0aa8749d87cd2d64f901277f2ab059ef3f66fc4ffa248`).

## Review performed

Read frozen CONTRIBUTING, the entire two-file diff, all 1,689 lines of the resulting transaction test, the complete changed validator and surrounding linked-damage implementation, Concentration creation/break/cleanup functions, transaction accepted-prefix/retry-owner implementation, all ten production validator call sites and their result branches, existing malformed-fill and partial Warding Bond test source, and both public fill routes. Full production-file bytes were hashed; unchanged unrelated HP/death implementation was not manually reread line by line. This is a complete incremental source review with relevant unchanged contracts, not a claim to re-audit every historical damage subsystem.

Read actual issues1674 and1675 (retained JSON in the evidence directory), plus `queue-1678-1680-intake.md`. Original named independent review reports were not supplied there; this absence alone is not a technical blocker. No tests, compiler, generation, remote job or public write was performed.

## Production behavior

`damageLifecycleConcentrationSavingThrowFillCheck` now checks that every supplied answer belongs to its current target/linked-caster hole set before returning missing questions. This changes the previously dangerous case—foreign answer plus an unanswered legitimate hole—from `needsHoles` to `invalid`. It does not alter hole identities, DC, damage, save outcomes, resource costs or concentration cleanup.

The boundary cases remain coherent: no holes/no answers is OK; empty or valid partial answers with missing holes request only the remainder; a valid complete set is OK; any foreign ID is invalid, including when other legitimate questions remain. The validator is pure. Existing duplicate semantics are not broadened by this reorder.

Warding Bond legitimately requires target and linked-caster saves. Their IDs remain distinguished by the linked-share suffix. A valid target-only answer still yields the caster question, and completing both still follows the existing damage path. The existing partial-source test explicitly exercises that sequence. Callers either provide the whole relevant fill set or filter to per-target holes with their existing aggregate unexpected/duplicate checks; all inspected invalid branches return an invalid result rather than applying damage.

The transaction implementation only retains accepted prefixes. Immediate invalidation prevents the bad fill from being accepted into a `needsHoles` continuation; when no prefix was accepted it returns the original retry owner. Valid earlier accepted operations retain their existing semantics. No compatibility or alternate replay procedure was introduced.

## Seven paid comparison rows

The test exercises Action maintained/broken, Seeking maintained/broken plus stale-retry broken, and Quickened maintained plus stale-retry broken. These are seven explicit rows, not an exhaustive cross product. They use real Runtime discovery/settlement on live and restored transactions, compare returned tags, pending envelopes and full battle states, and also assert independently specified resources/HP/question identity.

Payment checks preserve the single expended slot; Seeking spends its one point and uses the replacement hit; Quickened spends two of three points, uses the Bonus Action and leaves the Action available. Ray of Frost interrupts the paid Touch hit, deals4, asks the actual DC10 Constitution question, and consumes its Reaction/readied spell. Both save outcomes return to the Touch damage question owned by the original cast, dealing the rolled6 and healing3: caster18→14→17, target30→24. The tests restore at paid hit, nested save and resumed parent damage, continue three turns, restore the final settled session and compare offered next-turn actions. Repeat Touch availability follows maintained concentration.

The stale rows preview a foreign Concentration ID, require `invalidFill`, an unchanged envelope/state, then continue using the actual returned retry session/transaction and the correct answer. This is direct Runtime coverage, not merely a public facade refusal.

Corruption controls operate on `structuredClone` archives: refunded Seeking payment and removed paid cast checkpoint must fail restore. The original archive is retained and compared again; negative controls do not mutate the live/restored parent used by the comparisons. Existing earlier transaction tests remain intact. The upcast helper adaptation preserves its fourth-level slot/damage assertions.

Limits: these assertions do not independently inspect every raw stored replacement-D20 field, and stale retry is not run for every route/outcome pair. Neither limitation reveals a new defect or justifies claiming broader coverage.

## Public boundary and evidence limits

Regular MCP routes through `battle-tools.ts` and ChatGPT ordinary/reaction tools route through the same fill handler. `pendingFillFrontierIssue` rejects a foreign hole ID before Runtime settlement. All six inspected public routing/guard files are byte-identical to pre-fix `1e9aae7f0c45b1240aac7d8edc57859caaf2dffd`, as recorded in the binding. Therefore a future public wrong-ID refusal is integration recovery evidence, not a causal source-off demonstration of this Runtime fix. Direct Runtime stale-answer regression evidence must remain separate.

Historical source-off,19/19 final-file tests, other focused author claims and ten green CI checks belong to their original source heads. None was executed by this reviewer or relabelled as candidate64 execution. Current64 public play, focused checks and generation are NOTRUN in this review. Integration may now perform the assigned current-head checks; this source verdict does not declare issues1674/1675 or all Concentration closed.
