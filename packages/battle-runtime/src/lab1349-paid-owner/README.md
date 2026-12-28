# Admission-owned caller experiment

This laboratory selects the Touch caller at admission and runs the native Ray child through the existing transaction API. Revision `16d70a1cc9` first failed at Ray release: the caller opened an interrupt stack without a pending transaction token. Runtime returned `unsettledInterruptStack`, depth 1. The registered-entry comparison below keeps that negative witness reproducible.

Use Node 22.19.0 and installed frozen pnpm dependencies. Run from the repository root:

```sh
LAB_SKIP_NATIVE_PARENT=1 pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/composed-caller.test.ts
```

The command now passes two tests: the restored failed-Concentration Action path and a damage-validator control. Removing the environment variable enables differential checks with the old parent; that run also passed. The comparator is optional and cannot make the child enter the transaction. Setting `LAB_SKIP_ENTRY_REGISTRATION=1` supplies no token to the first child answer and reproduces the release refusal, with one candidate failure and one control pass.

The earlier seven laboratory type diagnostics were repaired by preserving the fixed damage payload and repeat-duration refinement across the admission helper. The registered opening narrows its frontier and supplies the damage operation's spatial context.

The final `pnpm --filter @dnd/battle-runtime typecheck` passes, including this laboratory's tests. This is a static check of the experiment, not production qualification.

The admission helper uses shared target, attack and payment operations and supplies a resolved continuation marker. A laboratory export of existing `settleBoundBattleRuntimeResolution` registers the pending token from the initial session and computed window. Ray answers then pass through normal transaction validation. The child boundary intercepts `resumeContinuation` and throws a private return object; this is reached once on the live save answer. Native parent reentry is poisoned. The caller manually manages resolution phases, installs the repeat effect, and applies damage and healing. These parts remain laboratory approximations.

The test restores before eight accepted answers, including the Ray save and Touch damage. It rejects the completed Ray answer and invalid dice, restores the returned retry after each rejection, then rolls 1, 2 and 3. The Wizard finishes at 17 HP and Fighter at 24, with one slot and Reaction spent. Repeating the completed damage answer leaves the world unchanged. Three actual End Turns return to the Wizard, who has no repeat Touch after failed Concentration. Candidate child states and saved input records contain no `siphoningSpellCastCommitCheckpoint`. Recovery replays general accepted inputs from the opening session; it does not load a serialized native parent transaction.

Independent expectations preceded the registered run. Read-only review confirmed native token registration and narrowed the checkpoint claim: entry reads the ordinary native interrupt checkpoint to find the parent subject. It does not establish independence from all native checkpoints. The driver also assigns the first reaction choice's responder; a second eligible responder is outside this fixture. The interception establishes a laboratory return, not a native parent completion protocol. Both call directions, maintained Concentration, Quickened, Seeking, fresh-process recovery, exclusive publication and exact Quint MBT remain open.

Nearby checks passed 19 readied-transaction tests and 39 transaction admission, unwind and SR04 tests. The ordinary spell-attack ordering MBT passed one test, replaying four Quint traces with seed `0xfebe503d8ddb`; it covers ordinary question order, not this interrupted healing path. No bridge was replaced or removed.

An independent read-only review suggested that a foreign damage hole ID might pass. Source inspection and the second executable test refuted that claim. `validateSpellDamageFill` checks the expected damage hole as well as the dice. The control supplies valid 3d6 with an attack-hole ID and observes rejection.

The next discriminating change is an explicit invocation return operation replacing the test's exception interception, followed by the reverse call direction and maintained-Concentration case. Preserve the old route and failed witness. Adding a Touch payment receipt or dropping the unsettled-state check fails the migration conditions. This throwaway branch is not a production route.
