# Train 75 — created-character fall supplemental CODE review

**Final: ACCEPT_SOURCE_TEST_ONLY_AFTER_CORRECTION** at `ad8e60dad56f2c31cd0f6717b19762a250c06d0e`, tree `f5d90bfce9ddf0c59a9687dcbfb6e1a230ff1ea0`. The route is authored **NOT RUN**.

## Preserved original finding

**BLOCK at `2bbbc788770713e4154ada445a0ec243b3ec087a`:** `packages/mcp/src/created-fall-landing-play.test.ts:93` called `playsGoOnRecord()` without its required `testPath: string`. The actual imported helper (`table-plays.test-support.ts:338`) calls `relative(ROOT, testPath)` and `basename(testPath, ".test.ts")`. This violates the TypeScript argument contract and, if transpiled without typechecking, throws on the undefined path in the recorder test. Normal hooks do not establish this test's type correctness or successful recording.

**Correction independently checked:** the exact only change from that frozen head to `ad8e60da` is `playsGoOnRecord(import.meta.filename)`. It supplies the required current-file path using the existing convention. The original finding is resolved at source level; no execution is inferred.

## Rest of the one-file review

Read the complete new test and relevant existing creation, Table, answer and recorder helpers. `openSaved` creates a new saved-play directory, not a prepared character fixture. `createsCharacter` calls creation tools and finalization, choosing offered options including Fly; battle admission uses the resulting character identity. Missing Fly would fail offered-act selection rather than fabricate a spell.

`castsAtWilling` answers the actual requested target facts. Ending Concentration leads to the standalone granted-flight cleanup frame. Its inspected discovery branch offers one resolve-granted-flight-end command, so `act(() => true, [falls])` selects the unique actual command here. PreparedAnswers rejects an answer that was not asked. The test then asserts that only one act remains and selects the offered landing label. No hidden state, prepared sheet or direct fall resolver is supplied.

The landing requires exactly seven fewer Hit Points and exactly Prone. Optional lookups do not allow missing creatures to pass: absent initial HP becomes NaN, and absent final HP/conditions fails the expected values. `goesOn()` requires an offered End Turn and non-refused end_battle; it is not an explicit read-none assertion. Empty fall-Reaction witnesses are the table's answer and do not claim Feather Fall coverage. The existing both-surface loop and recorder remain active.

## Carry and limits

Relative to accepted `e9b88a630bbcb6713a81abe95369b131d82be0d4`, final adds only this test. All 54 previously reviewed composition paths independently match their accepted hashes at both the original and corrected heads. The binding records the original BLOCK, corrected test hash, recorder helper and unchanged 54-path carry.

No checks, SDK, compiler, generation or other heavy work was run. No product file was edited by the reviewer. The finite created-character Fly/end-Concentration/landing test is source-acceptable after correction; owning execution, recorder output and whole capability readiness remain unproven. Existing derived/API/snapshot approval limits are unchanged.
