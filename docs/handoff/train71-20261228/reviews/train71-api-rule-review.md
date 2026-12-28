# Train71 actual API RULE/claim review

**ACCEPT the deliberate two-field declaration manifest update only** for source `a97f33c29bd8435bd6afcaa607f3bbfc67d39e25`, tree `98adfce64bcb4eac176c9608731d98571f3a17c6`:

- `measure.bytes`: **11069185**
- `contentLedgerSha256`: **5d7fd35fed5b812471e24c75cf05a1b7c5cb9ec854c24524a51e7a170d415797**

Keep files480, path ledger, compiler/cohort settings and every other manifest field unchanged. This review edits none of them.

Read CONTRIBUTING and inspected the complete retained declaration delta across all 63 changed paths, including all distinct added/removed declarations and the repeated shared-union expansions, against previously independently reviewed Suggestion source, A211/A212 and local SRD Suggestion/Charmed/Deafened/Concentration/Dispel/Glyph rules. No product edits, compiler/tests/remote/CI or new spell campaign.

## Independent physical comparison

Hashed every one of the 480 BASE and 480 HEAD physical declaration bodies, checking size and SHA against their individual manifests. Recomputed both path and content ledgers with the owning newline/tab format. Reconstructed the complete 4,969-line unified diff from the retained bodies; it is byte-identical to complete-declarations.diff. Inventories have 417 unchanged files, 63 changed, zero added/removed. BASE bytes11014950 to HEAD11069185 is +54235. Path ledger stays `de07b1db2c7859c6b7e995d149b7344b569f2e0c8e4c009785e38defd9a6643d`.

These numbers count emitted declaration files and serialized source bytes. They are not 63 new capabilities, proved rules or passing tests. Existing before/after full-actual maps compare equal; that is preservation evidence, not gameplay evidence.

## Semantic delta assessment

The large repeated portion is the inferred common spell-duration union gaining `target_completes_suggested_activity`. It appears inside many profile declarations, creature spell procedures, casting/rule facts and nonspell declarations that embed shared spell/duration schemas. It does not establish support for Suggestion's completion rule in every listed spell or turn a schema variant into an executable profile. All these repeated hunks have the same added discriminator rather than distinct new behavior.

Other intended additions are narrowly identifiable:

- Surface comprehension literal/schema and optional `hears_and_understands_caster` field, propagated through inferred schemas; the exact addressed save-gated profile remains the admission owner.
- `SpellAddresseeRequirement`, optional addressee and the asked hearing fact with caster/target/procedure binding. This represents the SRD target requirement, not automatic language understanding or geometry derivation.
- Optional `suggestedActivityCompleted` in the existing caster/ally-damage-ending condition and its predicate/type. Completion still belongs to the table under A211; it is not automated pursuit or a change to all Charmed conditions.
- `completeSuggestedActivity` in the command/schema union with target and effect identity, rejecting redundant caster/procedure fields. It is a no-cost table report rather than a new action cost.
- `condition` as a representable ongoing-spell occurrence kind for Dispel. This type union is wider; it does not grant Dispel access to every condition. Runtime matching still requires the eligible caster-side-ending Charmed effect and its retained spell source. A212's selected-creature scope and the shared concentration cleanup remain the behavior owners.

All distinct removed lines are the replaced union/import/export declarations containing these additions. No unrelated capability, broad `any` escape, target-identity erasure, removed admission field or source-rule numeric change appears in the full delta. Inferred fanout is a real emitted API expansion that needs review, but is explained by these shared constructs rather than 63 separate rule changes.

## Claims and actual result

The bounded `profile-subset-supported` claims remain appropriate: words/25-word count/achievable/no-obvious-damage judgment/pursuit stay with the table; Ready/Extended, Blinded/numeric-distance crosschecks and Dispel of other condition families are not established by these types. SRD references: spells.md:5247–5259 (Suggestion),1823–1835 (Dispel),2850–2879 (Glyph); rules-glossary.md:434–440 (Charmed),451–461 (Concentration),676–680 (Deafened). A211/A212 distinguish recorded project interpretations from explicit source text.

The retained ordinary native7.0.2 emit is cacheMISS, child1/105.883551 seconds, matchesReview=false. Controller0 collected a candidate; it is not API approval. This deliberate review accepts only the specific new physical bytes/content ledger above. The original child1 is retained, not relabeled PASS; no compiler rerun or CI success is claimed. No current-master/whole-capability qualification or old-save compatibility work follows.
