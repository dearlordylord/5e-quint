# Seven numeric schema fields

Source `5b44fcb162ed19c138d145076a6f1ade08536b34` has tree `7f29ace9e69c38322265d9710fa7820e2ecf096f` and parents `6169452c1866219c5790b3adfbd461b31b86ffd6` and `7b6252fdcbcbf6fc3bf53778e9be69e516a64608`. The source is published on `igor/a-220-current`. The [manifest](manifest.json) hashes its twelve changed paths relative to the latter parent.

The authored changes check two class-level fields as integers 1 through 20, three distance fields as nonnegative safe integers, and minimum and maximum charge-casting spell levels as 0 through 9. This includes cantrip level 0. It adds no cross-field ordering, clamping, geometry, or old-save compatibility. Other number fields are outside this subset.

Independent [CODE](composition/full-source-code-review.md) and [rule](composition/full-source-rule-review.md) reviews cover the seven authored files. Separate reviews cover the one authored schema pin, three generated artifacts, and two declaration-manifest fields. Their reports are included under composition and api-preparation.

Actual qualification passed the complete fourteen-stage root regeneration twice with byte-identical second output, owning Surface, creation-runtime, battle-runtime and MCP typechecks, complexity, and 91 tests across three complete focused files. The earlier 41-test schema and tracer suite passed; removing only the seven decoder checks caused 17 intended assertion failures while 24 controls passed; restoring them returned all 41 to passing. The receipts preserve exact scope and maps.

Native declaration emission used the same 7.0.2 executable and dependency cohort for both versions. Each emitted 480 files; 473 were byte-identical and seven contained reviewed scalar narrowing and whitespace changes. Independent reviewers accepted only manifest bytes 11011656 and content hash 74738592bc86b4f7983df94390091d5892d0ff357eecfe4818d961d6e45a314b. A fresh HEAD-only confirmation exited 0 and reproduced all 480 reviewed hashes. Its actual cache result was MISS. The owning typechecks separately used native 7.1.2.

Original public execution on this numeric source passed both Expertise scenarios. Both throw scenarios reached range refusal, cancellation, saved retry, Reaction and damage, then failed the final whole-menu uniqueness assertion because different post-attack weapon changes had generic wording. These failures remain failures in qualification/public-01. They are not numeric-boundary failures, and are not silently marked passing.

Draft source PR #1695 separately fixes the five distinct weapon-choice labels on parent 7b6252. Both unchanged public throw cases pass on that UI branch. That branch does not contain these seven numeric changes. Its [evidence](../post-attack-weapon-text/README.md) is separate.

Next compose the exact numeric source and #1695 normally with the current source after the pending integration units. Perform the applicable regeneration and owning checks on that combined commit, and play its public consequences. The combined version has not run. No whole #220 completion, current-master qualification, CI success, or merge readiness is claimed.
