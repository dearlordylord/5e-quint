# Train 70 public declaration CODE review

Verdict: ACCEPT the actual declaration artifact for deliberate ledger adoption. No blocking findings.

Source head: `78981605b5ad9458829fc2408e5a7c6fd9a866fd`; tree: `d35f7ae79b31765627193ddd2e805fd14fa708f0`. This review owns no product changes. The adjacent `train70-api-code-review.binding.json` binds the source files, four changed declaration bodies, diff, manifest, comparison, ordinary child result and raw output.

I read CONTRIBUTING.md and ARCHITECTURE.md, the no-comments review instructions, all four complete changed declarations, the complete declaration diff, and the relevant source implementations and package exports. The kickoff forbids spawning and product edits; this is my independent CODE review, not a separately spawned comment review. No suppressions, constraint comments or compatibility shims were added in the declaration delta; no comment edits were needed.

## Physical evidence

I independently read and SHA256-hashed all 960 physical declaration files (480 BASE and 480 candidate), reconstructed both path/content ledgers using the repository algorithm, checked every candidate body against physical-manifest.json, and reproduced complete-declarations.diff byte for byte. There are 476 identical bodies and four changed bodies, no added or removed declaration paths. Candidate bytes are 11,014,950 versus 11,013,825: +1,125 bytes counts emitted text, not features or behavioral tests.

The path ledger remains `de07b1db2c7859c6b7e995d149b7344b569f2e0c8e4c009785e38defd9a6643d`. BASE content ledger is `faf5bc5f72c56b6520627e204ffeceba0f4bb3fe57289bad05e07f28f10f36d1`; candidate is `c9b11b86a2c1b7db212667b21e584136eae89490122a4e4c6b3d35fcf4d0d864`. These exactly match the proposed two-field update; file count and path ledger must stay unchanged.

The retained ordinary CLI child exited 1, emitted the candidate on cache miss, and reported matchesReview=false against the old ledger. Native version output says 7.0.2. stderr is empty. The wrapper's result is CANDIDATE_NOT_APPROVED. Neither wrapper completion nor this historical child is an ordinary API PASS; a later ordinary check against the deliberately adopted ledger remains distinct.

## Intended shape and practical effects

- `character-build-advancement.d.ts` adds readonly `ClassLevelOpenChoices` with branded classLevel and existing typed ChoiceCreationHole entries, plus optional openChoices on the two existing refusal variants. Callers can discover the unanswered feat/ability or class choices without inventing a new error code or changing accepted gain inputs. Source refusal paths attach these only when open choices exist; malformed excess answers need not masquerade as unanswered choices.
- `discovery.d.ts` exposes featAbilityScoreIncreaseHole, isFeatHole and withoutOwnedFeats for reuse across creation/advancement. The signatures retain existing Unit/choice types and readonly results. Moving grantLevel into the existing input alias preserves its structural shape. Optional progression supplies the acquisition-time total character level; optional characterLevel threads that result into passive feat discovery. The source slices progression to the owning feature's actual grant before checking Epic Boon eligibility rather than using today's final character level indiscriminately.
- `finalization.d.ts` exposes the existing selectedClassFeatureAcquisitionCantripUnitRefs helper because advancement now uses that same projection. It removes isRetainedClassFeatureAcquisitionChoice along with the restrictive retained-only admission path. The removed symbol was not a package-root export or a package exports subpath. The package export map remains unchanged; the emitted module closure includes internal cross-module exports as before. The source supports folding acquisition grants instead of leaving an obsolete retained-only predicate alive.
- `index.d.ts` intentionally exports ClassLevelOpenChoices and the existing CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY for SDK callers answering those holes. It does not export the new internal helper modules or implementation state. All other package-root declarations are unchanged.

The new acquisition-progression module and open-feat implementation do not create extra public declaration paths. The four-file delta contains no unrelated package API churn, widened unknown/any return types, runtime state exposure, or compatibility code. Existing class-level gain tags, brands, result shapes and choice provenance remain intact except the explicitly optional refusal detail.

## Limits

This is artifact/source inspection and independent hash validation only. I ran no compiler, emission, tests, generation, remote operation, MCP play or GitHub action, and did not count earlier source checks as fresh checks of my own. ACCEPT authorizes only the reviewed declaration delta and exact proposed ledger values. It does not establish whole #1199 readiness, pre-submit readiness, manual-ledger application, ordinary API PASS, or MCP addition readiness.
