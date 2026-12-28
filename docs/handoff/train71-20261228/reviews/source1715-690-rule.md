# PR1715 independent RULE review

**SOURCE ACCEPT** at `69033a431e94ff16bf7091905f0b0685c72bcfe7`. No concrete wrong-rule or false subset claim found. This accepts source only, not a current composed-head qualification or whole spell readiness.

## Scope and binding

Destination base is `604fa0faf8db9d58b39cdf7bbe1bf31aceb353cd`; actual merge base is `dd4d46a7c9a1c782af0d188bcf0ce035f95ad475`. Reviewed authored triple-dot delta: 119 paths. Four extra planner/docs differences in a two-dot comparison are destination-only advancement, NOT source deletions or regressions. Normal merge must preserve those destination changes. No whole-file copy onto master is implied. JSON records head/tree/base/merge-base and SHA-256 of all 119 source paths.

Read CONTRIBUTING/ARCHITECTURE, current pstack 1.0.3 worker/no-comments guidance, local SRD, A211/A212, implementation/tests, registry claims and read-only PR body. Product untouched; no spawn/install/compiler/tests/generation/remote execution/GitHub mutation. This review adds no engine campaign or gate.

## Rule and architecture assessment

- Suggestion's level 2, Action, 30 feet, V/M, Wisdom save, one seen creature hearing and understanding the caster, Concentration up to 8 hours and both early-end clauses match `spells.md:5247–5259`. Slots 2 and 5 retain the same duration. Profile constants have SRD anchors and match mechanics, without spell-name dispatch. Surface owns comprehension and completion clauses; Core shares save, condition, damage, duration and concentration procedures.
- Hearing is an asked fact bound to caster/target/sourceProcedureRef. Missing/wrong-target/wrong-caster/wrong-casting facts refuse; the existing range/sight witness is also required. Deafened excludes the target because it cannot hear (`rules-glossary.md:676–680`). Blinded and numeric-distance crosschecks are expressly outside the claimed subset.
- A211 openly distinguishes invalid-target admission before payment from the SRD Invalid Targets wasted-slot rule; it is recorded project policy, not disguised verbatim RAW. Empty concentration ending after a successful save/immunity/last target is likewise explicitly a ruling. No new ambiguity is invented here.
- Completion is a table report, not the target spending an action. It has no fills or action/reaction cost, works on any actor's turn, and removes exactly the referenced target effect. Stale/extra-fill or Charm Person reports refuse. Shared cleanup ends only matching concentration when no matching effects remain. It does not remove unrelated concentration with another procedure reference.
- Damage from the caster ends Suggestion; other damage asks its relationship to that effect's caster. Positive ally damage ends it, unrelated damage leaves it. Zero-damage behavior is explicit in the QNT example and uses existing actual-damage application in production. Charmed's general cannot-harm-charmer restriction remains shared condition behavior, not a new command interpreter.
- Dispel applies source effective level, automatic ending up to the selected slot, and DC 10+level checks otherwise (`spells.md:1823–1835`). The reviewed tests use DC15 for level-5 Suggestion and DC14 for level-4 Charm Monster. Stable selected occurrence identity limits removal to the named creature/effect. A212 explicitly chooses target-scoped ending for a multi-target charm; other creatures stay Charmed. Unrelated effects and concentration are preserved by shared cleanup guards.
- Glyph forwards the hearing fact bound to its stored procedure. The new regression refuses its absence, resolves the save with it, creates a duration effect rather than caster concentration and permits completion. This uses Glyph's full-duration exception (`spells.md:2875–2879`) and A211's explicit addressed-release interpretation. It is Runtime Glyph coverage, not newly claimed both-surface Glyph play.

## Coverage and evidence limits

Runtime Suggestion tests cover target shape and both slot levels; missing hearing and Deafened; success/failure/immunity; ally versus unrelated damage; completion on three actors' turns; stale/extra-fill refusal; halted/other-plane reports; Charm Person negative; concentration ending; and saved checkpoint encoding. Dispel tests cover creature/effect targeting, failed/successful higher-level checks and multi-target preservation. Glyph has the separate release regression. These are authored checks inspected, not runs executed here.

MCP source has eight Suggestion scenarios per surface and two charm-dispel scenarios per surface: 20 scenarios in total, not 20 supported spells or newly observed runs. Both files use tool-created characters and offered acts. They exercise hearing correction; wrong target/cardinality/range fact/caster/casting/save; cancel and retry; completion; save; Shield in the middle; caster/ally/unrelated damage; creature/effect Dispel; multi-target Charm Person and failed-then-successful Charm Monster dispelling. Each reaches `Table.goesOn()`, which calls `end_battle`; the committed played records name these files. I inspected the route and records, not fresh raw transcripts or actual execution logs. No independent raw end/read-none or canonical-CI claim is made.

The QNT core models addressability, save/immunity, damage sources, completion, Dispel and 480-minute expiry. Seven example runs cover its boundaries. MBT calls production battle-play/acts rather than a clone and compares turn/action availability, damage, refusal, charm/concentration, report offer and check DC against independently modeled state. Fourteen-step traces do not exhaust eight-hour passage, Glyph or malformed inputs; those have separate examples/Runtime owners or remain outside this subset. No proof/MBT execution result was obtained here.

## Claims and disposition

PR body and unit claim say `profile-subset-supported`. Runtime does not store/count 25 words, judge achievable/no-obvious-damage-to-target-or-allies, choose pursuit actions or enforce obedience beyond Charmed. MCP instructions state that precise table responsibility. Ready and Extended Spell are unsupported. Sight/range facts are table-owned, without independent Blinded or numeric-distance checking. Dispel's new condition support covers these caster-side-ending charms, not Hold Person, Dominate Beast or every condition. These limitations are honestly disclosed and are not new blockers imposed by this review.

No blocking RULE finding. Normal composed-source qualification, generated/API review, exact-head checks and retention of actual execution evidence remain integrator work; existing branch checks are not borrowed as current-master results. No whole-capability/issue closure or old-save migration is authorized.

## Authority references

- Suggestion: `spells.md:5247-5259`
- Dispel Magic: `spells.md:1823-1835`
- Glyph of Warding: `spells.md:2850-2879`
- Charmed: `rules-glossary.md:434-440`
- Concentration: `rules-glossary.md:451-461`
- Deafened: `rules-glossary.md:676-680`
- A211/A212: `docs/assumptions/spells-items-weapons-and-classes.md:347-357`
