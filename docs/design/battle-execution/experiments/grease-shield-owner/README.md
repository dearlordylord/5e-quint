# Shield while Grease is unfinished

Research `21007664957141e214338dcf2c7b58a9ef2080f9` qualifies the bounded slot-owner query introduced at `f9543ab06c719a67e4404943462f3821c8cec4e9`. It scans the existing unfinished cast checkpoint and exact retained binding. It adds no saved field or payment owner. This query must disappear when the owning cast carries its payment authority across nested calls. Production main is unchanged.

A starts Grease. B fails its save and releases an Orb paid for on B's earlier Ready turn. At the hit, the tested A can use its free Shield while its slotted Grease is unfinished, but cannot spend another slot. With that free use exhausted A has no Shield offer. C can spend its own slot. When A chose free Grease despite also having a slotted Grease grant, A can use a slotted Shield.

Independent [Rust Quint execution](independent-mbt.log) passes six bounded walks, one trace each, seed 1349. The model distinguishes the payer and chosen binding, questions, expenditures, HP, Reaction, Prone, Grease area and active participant. The driver executes ordinary Runtime transactions, including setup End Turns and Ready payment. Restored pending tokens and full question envelopes are compared. The final End Turn changes A to B. Independent source review found no blocker in this bridge; these are six fixed scenarios, not an exhaustive payment matrix.

Independent [MCP execution](independent-mcp.log) passes eight public games, four on each surface. Each surface checks A accepting or declining free Shield during slotted Grease, C accepting a slotted Shield, and A accepting slotted Shield during free Grease. The scenes use actual character creation, SQLite reopening and End Turn/End Battle. These public runs do not represent a fresh-process Grease restoration.

Both temporary source controls fail before the next player answer. [Ignoring the unfinished payer](no-suspended-payer.log) exposes two slotted choices beside the allowed free binding. [Inspecting an available slotted Grease grant instead of the chosen free binding](wrong-grease-binding.log) suppresses legal Shield and exposes the damage question. Each selected run exits 1 with five unrelated cases skipped; the control runner recognizes the expected failure and exits zero. The worktree is restored clean.

Reproduce in a separate checkout at the pinned revision with Node 22. The MBT package command owns its lock:

```sh
QUINT_SEED=1349 MBT_BACKEND=rust MBT_TRACES=1 MBT_MAX_SAMPLES=1 pnpm --filter @dnd/battle-runtime test:mbt:suspended-grease-shield --reporter=verbose
```

For public play, source `scripts/resource-lock-owner.sh` and wrap the command once in the repository's resource wrapper:

```sh
with_resource_lock_owner scripts/with-mbt-lock.sh pnpm --filter @dnd/mcp exec vitest run src/suspended-grease-shield-play.test.ts
```

The six-walk source owners are `packages/battle-runtime/src/suspended-grease-shield.mbt.test.ts`, `packages/battle-runtime/src/suspended-grease-shield.test-support.ts` and `packages/battle-runtime/battle-runtime-suspended-grease-shield.mbt.qnt`. The public owner is the MCP file above. Inspect the exact paths at the pinned commit, rather than older temporary draft copies. Logs remove trailing blank lines only.

The Quint examples use attack total 16 against AC 15 or 20; MCP uses total 13 against AC 12 or 17. Both check one threshold per owner: accepting Shield prevents damage where declining it deals 6. They distinguish using the current defense from using the old AC, but do not independently establish the precise +5 amount from these thresholds alone. Each uses a failed Grease save. Cold Grease restoration, all simultaneous payment sources, current combined-checkout checks, full regeneration and the wider migration conditions remain separate. No family migration or production switch follows.
