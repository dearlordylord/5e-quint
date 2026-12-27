# Independent CODE review: post-attack weapon choice wording

Verdict: **ACCEPT** for the exact two-file source candidate below. No actionable code defect found by this static review. This is not a capability-readiness or PR-readiness verdict.

## Exact scope

Base: `7b6252fdcbcbf6fc3bf53778e9be69e516a64608`.

- `packages/battle-runtime/src/battle-act-composition.ts` — SHA256 `96d27a8368a098e28a253136cfb5c8d03e77caa3460b865a587b0fb9553c3aca`.
- `packages/battle-runtime/src/post-attack-weapon-change-presentation.test.ts` — SHA256 `c08ec78ff356a83384e1d2625c5da43b53f3cb15e069ff056185586b829b35d0`.

Both hashes were checked before review and rechecked immediately before writing this report. The test is under `src/`, as the candidate manifest records. Reviewed the complete production diff against this base and the complete new test. Read project AGENTS.md, CONTRIBUTING.md, the worker instructions, and the scoped comment-review instructions. I authored none of the candidate. I changed only this report.

## Source assessment

The existing `intrinsicActPresentation` call sites already pass intrinsic subjects through `withWeaponChangeSummary`. The new condition extends that wrapper only to `runtimeCommand/changeWeaponAfterAttack` carrying `weaponChange`; it does not broaden other runtime commands or change `runtimeCommandPresentationText`.

`changedWeaponPresentationName` remains the same Result-producing join. Its failure still returns the offered act with an explicit `presentationIssue`; it does not invent a weapon name or remove the act. For a successful post-attack join, only label and summary are replaced. Successful presentation stays intrinsic. The before-attack action branch retains its previous label, presentation and sentence text: extracting the phrase moves the exact existing ` before ${before}.` suffix from the helper to its caller for every stow/drop/equip branch.

The shared phrase still reads held hand and ground/carried custody through the existing effective-loadout and custody helpers. It never interprets object-ID spelling. No discovery producer, subject schema, subject identity, initial-hole construction, ordering, admission, state transition, custody mutation, public export or public tool shape changes. `composeIntrinsicAct` preserves the candidate subject and initial holes while adding presentation. The protected subjects/custody/Surface files have no candidate diff.

The producer `changeWeaponAfterAttackActs` and `ownedWeaponChanges` remain untouched. They already retain grounded physical copies and choose one representative of interchangeable carried bindings. This candidate adds no copy deduplication. It preserves the meaningful grounded-Javelin pickup versus carried-Javelin draw distinction.

## Test assessment

The first two cases start through `startBattleSessionRight` with actual weapon records and admitted weapon bindings, select an offered Attack action, then drive the real runtime transaction through the returned target and attack-roll holes to a settled miss. They do not manufacture the post-attack allowance. `attackTargetFill` obtains the thrown landing fact only when the actual target hole requests it; its existing helper uses the hole's attack identity. No new volunteered landing fact or guessed geometry is added in this diff.

The thrown case asserts the dropped Javelin's actual ground custody, the exact five weapon-change objects and their order, all five labels/summaries, retained drop-position hole and actor/object identity, and intrinsic presentation. Thus a fixture/admission failure cannot silently pass the wording assertions. The nonthrown case protects the existing carried-copy producer behavior and one exact before-attack sentence; static inspection verifies the helper extraction preserves the other before-attack branches too.

The third case deliberately removes only character presentation context after constructing the real settled state. It is a negative presentation fixture, not a claim of public admission. It asserts the same five subjects remain and that every act exposes the established `characterContextMissing` presentation issue. `attackActionOptionPresentationName` confirms that precise failure contract. Existing assertions are not weakened and there are no new suppressions, fallback names or casts hiding failed admission.

These are three proposed regression cases. Their source inspection does not establish that three cases have run or passed.

## Supplied public defect evidence inspected

Read `220-resumption/qualification/public-01/menu-collision-audit.json`, `root-verification.json`, and parsed both actual throw call arrays. Their recorded post-attack menus contain the same five generic `Equip or Unequip Weapon` / `Use Equip or Unequip Weapon.` pairs and different typed weapon changes. Both arrays finish with non-refused `end_battle`.

- Regular raw SHA256: `ce0d0ba9fd4c811d3776514ec172e54ceb48030dd73c3cef8f57f5e0a8424819`.
- ChatGPT raw SHA256: `1712532e089660aa108e058b4ef5463bb2d0c076333a7e2ff14792909a2bbd50`.

Those are prior defect receipts, not execution of this candidate. The recorded two throw tests failed final full-menu uniqueness after their prior behavior assertions; this review does not relabel them PASS or assert that every offered menu is now unique.

## Comments and suppressions

New-diff comments: 0. New suppressions: 0. Deletions recommended: 0. MUST KILL flags: none. HOLD flags: none. Existing comments outside the diff were left unchanged.

## Execution still pending

No install, tests, compiler, complexity check, generator, SDK/public play, queue or heavy command was run by this reviewer. Dependencies were absent in the candidate manifest. Meaningful base/candidate causal execution, candidate focused tests, owning typecheck, complexity and both-surface public menus/consequences remain pending. The current source verdict supplies neither their results nor a waiver. Public verification must preserve the physical choices and report any remaining collision honestly.
