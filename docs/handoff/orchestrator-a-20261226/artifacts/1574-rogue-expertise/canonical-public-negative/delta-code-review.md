# #1574 canonical public negative CODE/TEST delta review

Verdict: ACCEPT for static delta only. No findings in the reviewed changes. Corrected checkpoint has not been executed by this reviewer; this verdict supplies no runtime or capability-readiness proof.

Reviewed head: `e7bf9b2e751193c7c666cd4c826e732ae0975f79`.
Compared source: `4649dc09cb65fc37ac6807830f887f5e0ee665db`.
Only changed file: `packages/mcp/src/rogue-expertise-advancement-play.test.ts`.
Git blob: `0de5b61ff64f9267ef5054bee55054168037ecd9`.
File SHA256: `390150567cbf18738bb8f7292e12007a47ca87d732798128f282438c33eb8715`.
Working tree was clean and HEAD matched the requested checkpoint.

The new import resolves through the explicit `@dnd/surface` package export `./surface/types`. That module exports `SKILLS = SURFACE_SKILLS satisfies ReadonlyArray<Skill>`; the skill schema uses the same vocabulary. This repairs the prior nonexistent `SKILLS` import from shared game facts without inventing a separate enumeration.

The explicit `animal_handling` answer is checked against that canonical enumeration and against the actual inspected sheet before any invalid advancement is attempted. Both lack of skill proficiency and lack of prior Expertise are asserted. Therefore the intended refusal is for a real skill the character cannot select for Expertise, distinct from the separate `not-a-skill` invalid-enumeration case. If character creation later grants Animal Handling, the fixture fails its precondition rather than silently changing which rule the negative checks.

The invalid-answer loop still requires refusal and exact equality of the complete inspected sheet after each attempt. The valid two-skill advancement still checks Rogue level 6, exact old-plus-new Expertise choices, four distinct Expertise skills, and equality after reopening. The direct-creation and missing-advancement-choice controls are unchanged. No comments or suppressions were added by this delta.

Limits: reviewed only this import/control delta, not the whole source feature or prior review. Prior setup attempt 49798 selected zero tests and cannot establish behavior. The corrected bytes remain UNEXECUTED for this review. No heavy jobs, source mutations, PR operations, or merges performed. Current canonical CONTRIBUTING.md was read; its public-play and other readiness requirements are not discharged by this static acceptance.

## Follow-up correcting the fixture assumption

Final static delta verdict: ACCEPT for dirty file SHA256 `a88fc9a2ea391d0f5150fb78d2e95719b1e29bd03d57019dc24733e20c6524b3` above frozen HEAD `e7bf9b2e751193c7c666cd4c826e732ae0975f79`. This is the same reviewer and bounded review, not an additional independent reviewer. Read current `origin/master:CONTRIBUTING.md` for this follow-up.

The prior static acceptance did not establish that Animal Handling was absent from this actual character. Root reports actual job95029 selected four tests with two passes and two failures because Animal Handling was proficient. That runtime failure supersedes any interpretation of my earlier acceptance as fixture validity. My earlier report correctly described the assertion's fail-closed behavior but did not validate its satisfiable precondition.

I inspected `createsCharacter` and its `answered` helper. This fixture supplies background/species/ability preferences but no explicit skill wishes or per-question answers. The helper therefore fills skill questions using the actual offered options in their offered order. A particular hardcoded skill cannot be assumed absent. The corrected code reads the actual inspected pre-advancement sheet, iterates the canonical SKILLS list, and selects a skill absent from BOTH the sheet's skill proficiency choices and its prior Expertise choices. It throws explicitly if no such skill exists and retains all three membership/nonmembership assertions. This establishes the intended negative's preconditions from the constructed character rather than from a guessed default choice. It also keeps the unproficient negative distinct from the `not-a-skill` case.

The only dirty delta is this selection and its no-candidate guard. The invalid-answer refusal/full-sheet-equality loop, valid two-skill advancement, level/uniqueness assertions, reopen equality, and separate creation/missing-choice controls are byte-unchanged. No new comments or suppressions occur. No source edits or heavy jobs were performed. Corrected dynamic-selection bytes have not been executed by this reviewer; actual execution remains required, and no runtime PASS or PR readiness is claimed.
