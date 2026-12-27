# #1238 CODE and test review

Goal: give spell-slot linear amounts one origin equal to the containing spell's level, removing the first-higher-slot interpretation while retaining each legal slot's result.

**REVISE for the bounded source checkpoint.** One introduced Heat Metal defect remains. This is a read-only source review, not a readiness or execution verdict. I wrote none of the 16-file delta and made no source edits.

## Exact binding

- Worktree: `https://github.com/dearlordylord/5e-quint/tree/0ef48bcbfd7a219d9a87cdf262ae46616f6ef37f`.
- Base HEAD: `a24ef0cfcc1796a006724f841e969d446401cf65`.
- Frozen staged tree supplied for review: `1f535224582460c64f3e9834f8e9315369b9e3db`.
- `source-manifest.json` SHA256: `c386403c168b4911e3a0d59ebc1b4aaddb9b22f6ee6d48d7dcc0f0516a1ca2f7`.
- `candidate.patch` SHA256: `8dbeae2c075c444ed86cc14bef15478f07b98f04bfbec8bf58daac06253bbba7`.
- Actual `git diff --cached --binary` has that same SHA256 and is byte-identical to the supplied patch. All 16 working-file SHA256 values equal the manifest; there is no unstaged tracked delta. The actual changed path set is exactly the manifest's 11 production and 5 test paths.
- Read current locally available `origin/master:CONTRIBUTING.md`, ref `c9f612d2a5d53582e35af255821b20a1603aa986`, project AGENTS and the authored-content boundary. Also read the complete candidate diff, settled contract, test-author report, and the exact source-clearance receipt.

## Blocking finding

### P1: Heat Metal's checked projection still requires the removed origin 3

`packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/object-contact-damage.ts:853–855` calls `objectContactDamagePositiveIntegerAt(amount.startingAtLevel, 3)`.

The same delta changes `SupportedObjectContactDamageAmount`, `ObjectContactDamageDamageProjection`, and `isSupportedObjectContactDamageAmountHeader` to origin **2**, and changes authored Heat Metal to 2. The projection helper still compares that admitted 2 to 3 and returns `undefined`. `objectContactDamageProjection` feeds this missing damage projection into admission, so canonical Heat Metal is refused even after the stale generated JSON is regenerated. The helper's generic return also remains `PositiveIntegerType & 3`, inconsistent with the declared projection field `PositiveIntegerType & 2` on the non-undefined return branch. This is a static causal finding; no compiler or runtime result is claimed.

Action: change that remaining expected-origin literal to 2 in the already-owned file. Keep the actual-profile base/higher-slot tests and legacy-origin refusal intact. Their later permitted execution should exercise this projection; do not normalize generated JSON in tests or weaken admission to retain 3.

## Reviewed behavior and test shape

- The shared damage reader now admits slot-linear amounts only when origin equals its supplied parent level. Its evaluator uses `slot - origin`; fixed and character-threshold branches are unchanged.
- Whole-dice admission, temporary-HP helper, scalar-buff admission/evaluator, and chained attack admission/evaluator consistently remove the legacy extra increment. The chained evaluator's private removed parent-level argument has one caller, updated in the patch. No leftover first-increased-slot branch was found in these consumers.
- The two other direct `slotLinearDamageAmountExpr` callers, stationary persistent-area and Wall damage, already admit/construct canonical origins, so removing compensation leaves their current meaning intact.
- The schema aliases are transparent. `LinearScalingOriginSchema` is the same `Schema.Finite` value formerly used by the shared DiceAmount field; `LinearScalingOrigin<Axis, Side>` aliases the existing `ScalingLevel`. Runtime scalar codec construction, threshold codecs, axis-specific codecs and nonspell resource readers are not changed. Shared effect reuse has not been rewired into a recursive dependent decoder. Parent equality remains admission's responsibility, as the settled contract requires.
- The three Dhall edits move False Life 2→1, Heat Metal 3→2, and Woodland Beings 5→4. Together with the paired evaluator changes, the intended legal-slot values remain 2d4+4 through 2d4+44, Heat Metal 2d8 through 9d8, and Woodland 5d8 through 10d8. These are reviewed arithmetic consequences, not executed outcomes.
- The new file authors 29 cases: 23 literal legal-slot reader rows, three legacy-origin refusals, one existing-domain control, and two real Heat Metal profile requests. The other four files add six cases and update one existing scalar projection expectation. These counts describe authored cases, not passing tests.
- New tests decode the real fixtures without rewriting their origins. Expected expressions are literals; they are not derived by the implementation under review. Legacy-origin rejection uses legal offered slots, distinct from the existing below-parent slot filter. Chromatic Orb changes both initial and leap origins to the same legacy value, so rejection does not merely exercise unequal damage branches. Its positive invocation uses the existing slot-5 context and literal 7d8. False Life similarly checks the real scalar invocation's literal 2d4+24. Heat Metal uses the existing object-target/contact helpers and checks the real offered roll label.
- The new test narrowing, tuple rows, branded slot construction, direct-phase checks and helper signatures appear consistent by source inspection. This does not substitute for a package typecheck. The Heat Metal defect above is the specific known type/behavior problem.
- Existing full Heat Metal and Woodland consequence/lifecycle suites and class-axis/threshold resource controls were inspected and remain unchanged. The newly added profile cases stop at admission or an offered damage request; they do not prove HP, slot settlement, concentration or lifecycle completion.

## Scoped comment audit

No comments were edited or deleted. No new lint/TypeScript suppression was added. Existing unrelated coverage markers and suppressions were left outside this delta audit.

- Keep the three new schema/type contract comments. They document the meaning exposed by public record/schema types and distinguish context-free decoding from parent-aware admission. Removing them would erase the expressly authorized contract while adding no type enforcement.
- Keep the revised whole-dice public function documentation. It removes the obsolete dual-origin promise.
- Low, nonblocking comment-sicko finding: `packages/battle-runtime/src/slot-scaling-origin.test.ts:73`, “Never rewrite the decoded record: stale generated JSON must fail here,” narrates the immediately following canonical-origin assertion. It can be deleted; the existing helper name and actual assertion encode that behavior. No production reshape, extra gate, or scope expansion is warranted.
- Deletion count 0; restored comments 0; dependency/protocol HOLDs 0; correctness-suppression flags 0; reruns 0; encoding offers 0. No architect implementation or source changes were performed.

## Qualification limits

Read-only Git, searches, file reads and hash comparison only. No host TSC, Vitest, analyzer, native executable, install, generation, API emit, MCP play, commit or publication was run.

The three generated spell JSON files intentionally still contain origins 2/3/5. Current runtime fixtures consequently remain stale relative to the authored Dhall and the new admission contract. That is the explicitly authorized source-checkpoint state, not a newly observed runtime failure and not a compatibility requirement. Approved normal regeneration, stable second bytes, owning types/tests, API review where applicable, and public/other required qualification remain pending before a PR/readiness claim. They are not added conditions for this source-only review.

The two principles used here were **Boundary Discipline**, which kept parent equality at existing spell admission rather than demanding a new shared decoder, and **Test Behavior, Not Implementation**, which favored literal admitted invocations/offered damage and preserved the complete existing consequence suites. Final bounded checkpoint verdict remains **REVISE** until the one stale Heat Metal projection literal is corrected and bound to a reviewed delta.
