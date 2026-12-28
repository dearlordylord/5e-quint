# PR 1673 — independent technical/source review

Verdict: **ACCEPT — source documentation only** at `c2db18bde965c26327f6aa9d4312dd5568dba273`.

No actionable technical-source finding in the new documentation tail. This is acceptance of the design record, not implementation readiness, experimental reproduction, a CI verdict, or permission to switch execution engines.

## Scope and baseline

Read the full CONTRIBUTING.md and relevant ARCHITECTURE.md boundaries, all five scoped documents, and the changes against incorporated checkpoint `9714857` and current master `8d9a4a1f0699683180502cabfd43627b4623b70c`. Git confirms the checkpoint is an ancestor of that master. The checkpoint-to-head delta contains exactly the five assigned documents; against current master, CLAUDE.md is already identical and four documents differ. No whole-product two-dot diff was treated as new PR behavior. Root's unlanded 70 source is outside this verdict.

The requested worker.md at pstack/1.0.2 is absent. Read the available installed poteto-mode/worker.md at plugin-install-6zqAnv/pstack/0.9.174 instead. No product edits, installs, tests, compiler, generation, remote operations, GitHub actions or messages were performed.

## Technical findings

- ADR 0011 remains explicitly proposed. README and migration frontier retain ADR 0009/0010 as current authority and hold the execution-engine switch. Experimental crossings, production calculations inside the existing transaction, and proposed future phases are kept distinct. The phase exits are future acceptance criteria, not claimed implementation PASS.
- Surface retains Unit-specific rules; shared attack, damage, reaction order and resource decisions belong to Core; Runtime owns request identity, accepted history, correction, reconstruction and publication. Synchronous generators are a proposed expression mechanism, not a claim that JavaScript closures survive restart. The new text permits rewriting procedures while preserving observable behavior and excluding recovery logic from rule code.
- Inspected the pinned `251eb22...` casting.ts.fixture, slot-use/cast.ts.fixture and battle.ts.fixture. The displayed cast/spellAttack snippets match their source: declaration precedes interruption, settlement uses the selected payment against current state, attack recording is separate from confirmation, and damage responses finish before returning. The payment-reuse fixture actually tests stale settlement after a second declaration; the documentation correctly limits the flag to one execution and retains declaration-ownership concerns.
- Inspected the pinned `67db56...` pendingSpellSlotCaster/isSlottedCastBy and `79da675...` self-hit Runtime test and countered-payment implementation. They substantiate the documented separation of pending allowance, actual expenditure, free-use consumption and eligibility. The failed-save Grease scenario is explicitly a working-copy result with its own Quint/tool comparison still missing, not borrowed self-hit coverage.
- Inspected pinned `6f7ca...` shared hit-rider and grouped-damage functions. They retain sources until damage combination, separate curses, and support the account of the first calculation change without replacing transaction ownership. Read A88/A90 and the relevant assumptions: the proposed Topple/damage orders are consistent with their current-state and inter-step Reaction rules.
- The new narrative distinguishes matching HP from correct next actions, matching compared implementations from independent expected outcomes, request identity from revision, independent simulations from authority to publish, and observation failure from game refusal. Those distinctions avoid the concrete errors the examples describe.
- Timing provenance is bounded: the checked paid-hit README identifies revision, host/load, samples, measured operations and exclusions; the 50.4/5.5 ms summary matches its rounded medians and does not imply a speed comparison between equal operations. The dquickts observed artifact contains the two stated results. Other reported finite trial counts remain attributed historical results; this review did not execute those trials or independently recount every external scratch history.
- Nothing in the tail requires compatibility shims or migration code for old saves. The phased migration concerns replacing live execution procedures and explicitly follows the old-saves policy.

## Limits

This read-only review checks technical coherence and source/provenance correspondence of the documentation. It does not establish whole-battle SRD completeness, production recovery through MCP, cross-process exclusive publication, missing model comparisons, acceptance of the proposed ADR, or current-master capability readiness. The documents disclose those open boundaries. No additional engine qualification is requested for this docs-only tail.

All five file SHA-256 values and Git blob IDs are bound in `source1673-c2db-code.binding.json`. Product worktree remained clean at the frozen head.
