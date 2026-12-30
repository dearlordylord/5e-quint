# Call lifetime: bounded outcome

Source: 73a6445b7eb1c8e7c52a0ee21b5c1dff259044a8, base 5e08e4092f53788034f3a7226810101bb3e52b44.

The same readied Club → Hellish Rebuke → Slow counterexample now completes on actual TypeScript. Runtime retains the call owner through the remaining native question and returns only when the actual outer checkpoint is on top. Existing primaryAttackFollowUp already retains canonical native work: no new cursor or third owner was necessary. No Slow-specific production exception was added. This revises the earlier forecast that another native request abstraction was needed.

Caller resume counts are zero while Slow is pending and after an invalid answer, then exactly one after a valid answer. Replaying the exact completed transaction cannot invoke the continuations again. This is local transaction ownership, not global deduplication across independent restored save forks.

Verification receipts:
- 315ee71bb515aa633fa510944be6ad5bdb2bbd50: 81 tests in 11 files pass; Quint typecheck/run, full runtime types and touched-file lint exit 0. Includes unchanged Shield/Rebuke MBT and cold recovery. Twelve MBT cases execute six fixed walks each (72 executions, not distinct compositions).
- Cold Slow producer 403995 exits before fresh consumers 410683 (use) and 412878 (decline) restore the same bytes and complete. Digest 4d3028db837c4c4e018705e44a751dc1c0e55dd2b27c70f6c96b0dd6088e103a. Both reach HP 19/25, one spell slot spent, Slow effect count 1/0, Ready released, and refuse completed-token replay.
- Final 73a6445 adds only test assertions distinguishing caller timing. Its 8 focused tests, full runtime types and lint pass. Product, model and cold-test bytes are identical to 315ee; the 81 and 8 counts overlap and must not be added.
- Restoring original window lifetime makes all four new Slow MBT cases fail at the real damage step, while eight old Shield/Rebuke MBT cases pass.
- Removing both redundant completed-token checks makes the two one-shot cases fail: callback counts [1,1] become [2,2] on replay. This demonstrates callback reuse, not doubled HP damage. Final control exit 1 is expected; original source restoration compares equal (exit 0).

Independent Sol bounded review and final test-only addendum are in sol-review-call-scope.md. Executor receipts close its pending verification; they do not broaden its verdict.

Family/integration BLOCK remains. selectedCoreChildCanBegin still admits a selected child only under the original native checkpoint, with the same implementation and without another Core parent. A later window cannot yet admit arbitrary selected children. No general nested composition, cheaper next migration, execution-speed benefit, or removal of the production native path is proved. Optional defense return remains separately explicit. No production switch, API expansion, Neon or MCP rerun.
