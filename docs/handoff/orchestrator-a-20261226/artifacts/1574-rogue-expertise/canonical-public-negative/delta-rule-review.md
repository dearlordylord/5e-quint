# #1574 canonical public negative RULE delta

Verdict: ACCEPT for the bounded test correction by static review. No execution verdict.

Reviewed head `e7bf9b2e751193c7c666cd4c826e732ae0975f79` against frozen `4649dc09cb65fc37ac6807830f887f5e0ee665db`. Worktree was clean. Sole changed file is `packages/mcp/src/rogue-expertise-advancement-play.test.ts`, Git blob `0de5b61ff64f9267ef5054bee55054168037ecd9`, SHA256 `390150567cbf18738bb8f7292e12007a47ca87d732798128f282438c33eb8715`.

Read current primary-worktree CONTRIBUTING.md and the actual #1574 issue. The issue requires Rogue5→6 to accept two proficient skills without existing Expertise, retain the previous two choices, and reject invalid choices without changing the sheet. Its cited SRD rule gives two choices at1 and two more at6.

The corrected import obtains Surface `SKILLS`, which is explicitly `SURFACE_SKILLS satisfies ReadonlyArray<Skill>`. The explicit `animal_handling` control asserts canonical membership and asserts absence from both the inspected proficiency and prior Expertise lists. It therefore distinguishes a valid skill lacking proficiency from the separate `not-a-skill` invalid-token control. The previous shared `SKILLS` lookup could supply camelCase `animalHandling`, so its refusal did not establish this boundary.

The creation helper selects only offered choices. This fixture creates a pure Rogue5 with Soldier/Human wishes, then inspects the resulting build rather than assuming its skills. The new preconditions fail if that generated character unexpectedly has Animal Handling proficiency or Expertise. They do not silently substitute another control or claim a refusal established by schema rejection.

Both surfaces remain covered by `describe.each(SURFACES)`. Each invalid advancement, including canonical unproficient Animal Handling, must be refused and leave the entire inspected sheet equal to the original. The valid pair comes from inspected proficient skills excluding previous Expertise. The unchanged positive path requires level6, exactly the union of previous and chosen Expertise, four distinct choices, and equality after reopening. Separate direct-creation6 and missing-threshold-choice controls remain unchanged. No rule expectation was invented or relaxed in this delta.

Limitations: run49798 failed during setup with zero selected tests. These corrected bytes remain UNEXECUTED at review time. This report is neither whole-source review nor proof of public execution, source-off success, typecheck, CI, full-menu uniqueness, or capability readiness. Execute the corrected both-surface fixture and bind its actual outcomes to this head before claiming those results. No source, PR, or frozen branch was changed. No comments were added or changed by this delta; no comment finding.

## Corrective final delta review

Verdict: ACCEPT for the revised static RULE delta only. This supersedes the earlier acceptance of the fixed Animal Handling selection; it adds no reviewer identity or execution proof.

Actual run95029 on e7bf selected four tests, with two passing and two failing because `animal_handling` actually IS proficient in the generated fixture. My earlier review correctly noticed the precondition assertion but did not establish that the fixture satisfied it. Thus that accepted candidate did not provide the intended valid-unproficient refusal proof. The historical report above is retained rather than rewritten.

Reviewed current dirty file above HEAD `e7bf9b2e751193c7c666cd4c826e732ae0975f79`, SHA256 `a88fc9a2ea391d0f5150fb78d2e95719b1e29bd03d57019dc24733e20c6524b3`, with the sole additional diff replacing the fixed token with canonical `SKILLS.find(skill => !proficient.includes(skill) && !previous.includes(skill))` and a required-found throw. Read fresh `origin/master:CONTRIBUTING.md`, including its MBT/play distinction and conditional generator requirements.

The revised selection uses the same actual inspected `before` sheet for both exclusion sets: `proficient` comes from `proficiencyChoices` entries whose kind is `skill`, and `previous` from kind `skill_expertise`. Its candidates come from the Surface canonical skill array rather than shared camelCase keys. Absence of a suitable skill now fails explicitly before submitting a misleading control. The retained membership and exclusion assertions make the negative boundary explicit: canonical skill, not proficient, not already expert. Selection is fixture-dependent without changing the rule being tested. The separate unknown-token rejection remains distinct.

The unchanged invalid loop submits that skill with one eligible skill, requires refusal, and compares the entire inspected sheet with `before`. The unchanged valid continuation still takes two actually proficient, nonexpert skills, advances the pure Rogue from5 to6, checks exactly the old-plus-new four distinct Expertise skills, and checks equality after reopening. `describe.each(SURFACES)` preserves this sequence on both tool surfaces. No eligibility expectation was weakened to accommodate the observed fixture.

These revised bytes remain UNEXECUTED in this review. The next actual run must show that selection finds a candidate and that both surfaces refuse it without mutation, then complete the valid advancement and reopening assertions. This static acceptance does not turn run95029 into a passing run and does not close any other readiness gate. No source edits or heavy checks were performed by this reviewer.
