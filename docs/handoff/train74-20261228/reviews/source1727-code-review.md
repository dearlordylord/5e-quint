# PR1727 independent CODE review

Verdict: **ACCEPT — SOURCE ONLY**, no blocking correctness finding.

Reviewed head `885c63ec987edc01b03a236f6ac89862b1c0e600`, tree `0f0e253712723432dfa350d708d2f3736ab7bb0b`, against `dfdcad7ed0528061a4aab13b4926415cc3804a0d`. The accompanying binding enumerates all 31 changed paths with old/new Git blobs, physical SHA-256 hashes and complete-diff hash. The detached checkout was clean. CONTRIBUTING, AGENTS and the architecture boundary were read. I authored none of the product changes.

## Repair and shared accounting

The defect is a mismatch between offered and executable payments: the prepared save-gated Reaction resolver accepted only spell-slot bindings, although Fiendish Legacy offers a source-scoped free cast. Both the execution profile and narrowed resolver now admit the existing free-cast resource variant. This does not invent a second spell implementation or bypass the triggered Reaction admission checks.

The accepted save/damage path retains its existing frame/target/trigger validation and damage application. Payment occurs only after those inputs are complete. Free payment delegates to the existing source-scoped resource spender, preserving the matching pool identity, exhaustion checks, level-one-plus cast accounting and original-state failure behavior. It does not expend a slot or mark a slot spent this turn. Slot payment uses an extracted helper with the same slot expenditure and same-turn slot guard as before. The old completeReactionSpellSlotCast wrapper retains its snapshot result, protecting its other callers. Reaction consumption and continuation reopening remain on the existing path. The free invocation retains its own spell level, so Hellish Rebuke remains two d10 rather than inheriting an unrelated slot level.

## Model and driver

The shared Quint payment predicates distinguish slot expenditure from free payment and derive cast level from payment. Canonical reaction-window validation still rejects invalid cast levels; free payment bypasses only the slot-specific same-turn restriction, not Reaction availability or spell access.

The new bounded MBT module has an independent expected resource and damage state. Its driver performs actual discovered attacks, interrupt decisions, offered invocation selection, requested save/damage fills and end-turn transitions against production. It compares offered payments, source-pool remainder, both slot levels, the two turn-accounting flags, Reaction and damager HP after each transition. Reading the actual requested dice to construct a legal fill does not manufacture the expected HP: Quint independently calculates that damage. Visibility, decline, payment exhaustion, successful saves and payment alternatives are represented in the model.

**Important scope:** the prior-slot-spent premise is explicitly drawn into the fixture via battleRuntimeSessionForTest. It is not evidence of playing an earlier slotted spell, nor a full own-turn/Opportunity-Attack sequence. The driver/model disclose that boundary. The finite slice omits rest recovery, Concentration, Danger Sense and Evasion. A registered focused-MBT witness means this driver exists; this review supplies no execution or universal proof claim.

## Runtime and public regression source

The runtime regression selects the actually offered free invocation and checks damage, Reaction loss, free-pool depletion and unchanged slot expenditure/slot-use ledger. The shared Infernal Tiefling fixture retains source-scoped spell access rather than adding the spell to a class-prepared list.

The MCP regression is parameterized over regular and ChatGPT surfaces. It creates a level-three Infernal Tiefling Fighter without spell slots through character choices, plays damage, declines the first offer, advances actual turns, reopens the saved session with a later offer pending, casts using the offered save/damage questions, checks damage and Reaction, then advances turns and checks that an exhausted free cast is not offered. The final goesOn path uses the existing battle completion helper. These are concrete executable assertions, not fresh executions by this reviewer. The fixture setup in MBT is separate from this tool-created public character path.

## Remaining source changes and limits

The changelog accurately describes the offered-but-refused repair. The package script uses the established MBT ownership/lock wrapper. Coverage declarations add this focused witness and public play, while the profile boundary now says slot **or free cast** and retains caller-supplied visibility/range facts. Collision-ledger changes track changed function fingerprints rather than new authored identifiers. Generated inventory/count deltas follow the added witness/play; they are not additional independent tests or played scenarios.

The declaration manifest changes only measured bytes and content hash with unchanged file/path totals. This source review does **not** approve those measured values, declaration freshness, generated-report reproducibility or physical API artifacts. Those require their owning actual checks and independent artifact review. No compatibility or save-migration branch was added.

No tests, compiler, generation, remote job or API emission was run for this review. No product or other worker file was modified. This is acceptance of the repair and its verification source at the bound head, not CI approval, release readiness or whole Hellish Rebuke capability approval.
