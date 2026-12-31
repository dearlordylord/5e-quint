# First public qualification stop on 3be

Exact source `3be48e97026a238354890e0de29fb355a39c3d24`, tree `9a912220afafe93b2064ebfdfce61892e3bfe47f`. [Metadata](metadata.txt), [exit ledger](exits.txt) and [runner](run-sliced.sh) preserve the command. This sequence started locally before the shared server was re-enabled and continued without interruption under the normal Linux broad lock, released between files. Node 24.20.0, pnpm 10.29.3, default test limits, no retries.

Full MCP types and official continuation codec pass. The first two files pass all ten selected Ray cases and all eight Grease/Shield cases. The third file stops at its first case: after the corrected Ray attack, the test expects `rolledDice` but receives an `attackHit` interrupt offering the Rogue `attackDamageReduction` with `halfDamage`. [The raw failure](trip-ray-rebuke-public.test.ts.log) preserves the question and stack at line 382.

This run passes 18 of the planned 40 cases, fails one, and leaves 21 unrun, including three remaining cases in the stopped file. The six later files were not started. The cause is under investigation; no timeout or source-mutation cause is inferred. The source remains clean at the same SHA and tree; [the later read-only check](source-after-stop.txt) records that separately from the runner’s initial metadata.

Runtime types, 471 selected Runtime cases, 53 Rust comparisons, four byte-identical fixture series and two byte-stable regenerations remain separate recorded results on this source. Public qualification and the one-revision gate remain open. Production remains native.
