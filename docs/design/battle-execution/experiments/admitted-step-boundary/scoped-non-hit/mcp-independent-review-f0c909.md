# Independent bounded source review — 06e01ebffec23ae80e0fa356fa0f8115182259b6

**BLOCK for the proposed first positive run at this exact SHA.** No tests or heavy checks were run here.

The positive test asserts the Ray asks for `1d8-cold` but supplies `dice([2, 2])` at `scoped-nonhit-move-public.test.ts:340–344`. Those are two die results for one die; the expected 4 damage needs the single legal result `dice([4])`. Existing ordinary Move/Ray public coverage supplies one result for this 1d8 question. Thus the planned continuation to 14 HP cannot be credited as written.

Also 06e is based directly on b2ac and has no generated descriptor changes. The separately reviewed b2ac regeneration adds the optional retained `moveDamageImplementationId` to the codec descriptor; the planned SQLite proof needs that reviewed generated checkpoint integrated before running. Do not interpret an earlier prepublication failure as evidence against the Runtime without distinguishing this missing generated artifact.

Subject to those fixes, plumbing follows the bounded plan: composition services snapshot the selected implementation map and leave the service absent by default; ordinary admission and fill settlement receive the same deployment; both continuation restore branches and the encode/openability validation receive its dependencies. The test starts from a prepared sheet with 22 HP and 4 Temporary HP, drives actions through regular public tools, checks a 4/0 afterDamage frame without a hit, reopens SQLite with freshly created services, and checks missing dependency rejection. It does not establish public acquisition of Temporary HP. The scalar-node check alone establishes presence of the ID, not its exact graph path; the missing-dependency and successful replay observations provide complementary evidence once run. The planned invalid retry, B refusal control, both surfaces and causal mutants remain future coverage. No production readiness is implied.

## Follow-up — f0c909c542e485dfa33bcd229e9d66e4ab344cd3

**ALLOW for the first focused offload typecheck, codec and one positive/missing-dependency scenario.** Source-only review; no runs performed here. The checkout is clean at this exact HEAD, tree a4edffb307526d7ef7654e14ef0bf13b497a0541. Relative to 06e the only changes are the two previously reviewed generated artifacts and the single Ray answer correction from `[2, 2]` to `[4]`. Descriptor SHA-256 `b5ce2de14f53278c174bdddceafb5f4f669e8dd3c05ae71c6d4f244a1b199d4a` and certificate SHA-256 `456fb9a4ccb9a6a7b9ded06dc9b59c5ea598c1fde93037f9e846ec216461bbdf` match the independent generated review; Git blobs also match e881f55807. The earlier BLOCK at 06e remains recorded above and applies to that earlier revision. The ALLOW permits checks; it does not assert they pass or establish public readiness.

## Follow-up — e982149d4dc219180d16dfa4ff57f4034a3e29ad

**ALLOW for the same focused typecheck/codec and, if those pass, one regular positive/missing-dependency SQLite case.** Clean HEAD is exact e982. The only diff from f0c is in the test: a typed creation-history predicate already used by existing prepared-sheet support, and an exact assertion of the level-one Wizard's two unspent first-level slots instead of dereferencing an optional projection. The latter preserves the intended cantrip resource check and agrees with the existing ordinary Move/Ray public test. No checks were run in this review; no claim that the new source compiles or plays yet.

Preserve f0c history: first dispatch setup exited 127 before checks; the corrected run's codec passed, full MCP types stopped with two test type errors (exit 2), and SQLite was unrun. The earlier 06e BLOCK also remains above. This source review does not establish production readiness.

## Follow-up — 75c60f5a0dd568a725fffbb2a75d34c0db937161

**ALLOW for the same focused offload.** Clean HEAD is exact 75c; the change is confined to the test. After a fresh public `read_battle_state`, it obtains the offered Ray subject and decision hole from the returned frontier, submits that subject to the public fill tool, expects its documented `BATTLE_FILL_SUBJECT_MISMATCH`, and checks the saved record remains identical before decoding the actual returned pending Move subject and declining through the normal answer method. Neither subject is fabricated or extracted from the producer/private graph. This tests refusal and retained record equality before the corrected answer; it does not itself establish execution success.

The earlier e982 run had codec and type checks pass, and observed the A 4/0 SQLite reopen and missing-dependency branch, then first stopped at decline with `INVALID_ARGUMENTS` because the fresh test Table lacked its cached subject. That observation and all older stops remain separate. No checks were run in this source review.

## Follow-up — 0326f3a8a1623f0681ee8d0e7e101f220b37bd9b

**ALLOW for the same focused offload**, source-only; no checks run here. Clean HEAD is exact 0326, and the only change from 75c captures the full stored record after the successful public read and before the intentional mismatch. It compares continuation and operation history to the original paused save, then compares the entire post-refusal record with the immediate pre-refusal baseline. This leaves no normalization or product change and retains a strict check that refusal publishes no change while avoiding attribution of a successful read's revision/tenure update to the refusal. The previous 75c first stop at the earlier record comparison remains in the history; successful execution on 0326 is not assumed.
