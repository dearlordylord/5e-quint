# #1238 final CODE and test review

Goal: use the containing spell's own level as the one slot-linear origin while preserving each legal slot's result.

**ACCEPT for the bounded source checkpoint.** The R1 Heat Metal finding is fixed. This is the final delta review by the same independent CODE reviewer, not an additional review seat. The original `code-review.md` remains unchanged.

## Final binding

- Base `a24ef0cfcc1796a006724f841e969d446401cf65`.
- Final staged tree `0ea96d821e26b2a5488b634f416a7ea992d9bd44`; the actual index has no difference from that tree and there is no unstaged tracked delta.
- `source-manifest-v2.json` SHA256 `b84f3cdef7ad1f9304d65e0fb0d021f285a5a6d5b1cefc92c11e3fc0d46e800a`.
- `revision1.patch` SHA256 `a0fe414df7cd7951405219c09d539d62ab203a9ae4e9bfd917f35b284dfd2d50`.
- `candidate-v2.patch` SHA256 `940d08b97d0c2946bd8cca6d773cb81a4ad6878ade580e14dc8c1303a32af2a1`; actual complete cached binary diff is byte-identical.
- Independently rehashed all 16 final files. All match the v2 manifest. Exactly two differ from the original manifest; the other 14 are byte-identical and carry the original full review.

## R1 disposition and carry

`object-contact-damage.ts:855` now passes expected origin **2** to `objectContactDamagePositiveIntegerAt`. The header admission, supported amount type, checked projection type and evaluator therefore agree. Canonical Heat Metal no longer hits the specific undefined-projection path identified in R1, and the generic checked value is `PositiveIntegerType & 2`. This is source reasoning, not a claimed executed test or compiler result.

The only other delta deletes the redundant one-line comment from `slot-scaling-origin.test.ts`. The canonical-origin assertion and all other test inputs/assertions are unchanged. Comment deletion count 1; no restored comments, HOLDs or added suppressions. Required schema/type contract comments remain intact.

The full review of the six readers, private chained-evaluator caller migration, transparent codecs/types, unchanged non-slot/nonspell/threshold behavior, literal legal-slot expectations, legacy-refusal controls and actual profile helper shapes carries from `code-review.md`. The actual old-tree→new-tree Git diff contains exactly the projection literal replacement and comment deletion; there is no further delta to qualify or open finding from this review.

## Limits

No execution, compiler, analyzer, install, regeneration, API emit, runtime test, public play or source edit was performed by this reviewer. Generated JSON still intentionally has the old three origins until the separately approved regeneration route. Types/runtime/generation/API/public qualification remain **NOT RUN** here. This ACCEPT allows the explicitly authorized source checkpoint; it is not READY, PR qualification, or whole-task completion.

Boundary Discipline still supports parent equality at spell admission without a recursive dependent decoder. Test Behavior, Not Implementation still supports the unchanged literal admitted/offered expectations and existing full consequence suites. Neither principle adds a new gate above the source-checkpoint bar.
