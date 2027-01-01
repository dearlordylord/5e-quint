# A survivor's deadline after another creature leaves

Wave27 asks whether a restriction on a survivor ends when current-actor departure advances past a retained dead clock owner, while unrelated effects stay. Base is `c58ee8f3cc27a4c659edd737dc24f36455f0b40e`. This is formal-only research; no product change is proposed.

## The decision and existing coverage

A33 discharges end deadlines tied to a permanently removed participant because that turn will not occur. A73 instead retains a dead participant's Initiative slot and passes both boundaries without giving it a turn. These are distinct events. SRD `playing-the-game.md:889,897` supplies turn order but no mid-combat removal protocol. `rules-glossary.md:670` defines death and revival, without deciding that protocol. The recorded assumptions in `docs/assumptions/turns-conditions-and-life.md:31–41` settle the gap.

Existing current-creature-leaves tests cover direct removed end deadlines, retained-dead start deadlines, Initiative passage and duration cohorts. Ordinary End Turn already has retained-dead end-deadline tests. The new conjunction is current departure followed by a retained dead participant's end deadline and the survivor's first practical consequence. It is not the first check of passing dead turns.

The leaving-creature Quint slice covers roster, Initiative, Dodge and duration countdown. It excludes dead participants, turn-start questions and departed-creature turn deadlines. This campaign preserves that bridge and does not claim this new conjunction is covered by its traces.

## Native scope and experiment

Native Lean Input and Command have no permanent roster-removal operation. Creature.vanish keeps the dead participant in order. Extending that model would require a scheduler change outside this assignment. The law and public native history therefore address A73's nearest clock implication. A separate production probe exercises actual A33 removal. Neither proves the other's event.

[DepartureDeadlines](../DepartureDeadlines.lean) proves that a foreign turn clock preserves an effect's whole record, while a retained dead participant's start/end pair discharges its own last end deadline. Concentration cleanup selects a source rather than a deadline clock. The clock law is instantiated on reached records, with option equalities establishing their presence.

The public native history starts without effects. Synthetic actions install a source penalty, a source Concentration penalty, an independent bearer deadline and bearer Concentration. An ordinary attack kills the source; Concentration ends but its end deadline remains. Synthetic self-damage kills the current actor, so native finite advancement passes the retained dead source's slot. Its penalty ends; the bearer's other effect and Concentration remain. The next ordinary attack reaches damage. These synthetic actions are explicit model inputs, not newly supported SRD records.

[DepartureControls](../DepartureControls.lean) changes only the experimental visit of a retained dead participant to omit its end boundary. It checks the actual public self-damage answer and scheduler entry, then proves the altered branch was reached. The omitted deadline retains the old −2 penalty. At the same next attack and roll, the ordinary path asks for damage while the changed path misses, with equal Action expenditure and target HP. A live-slot End Turn contrast has no mutation hits and equals the ordinary full State.

This planted model fault is a counterexample to skipping the dead end boundary. It is not an observed product defect. No universal scheduler or permanent-removal theorem is established.

## Production observation and qualification

[departure-deadlines.ts](../departure-deadlines.ts) uses the supported removeBattleRuntimeCombatants entry at the pinned production base. A real Bard Heroism cast spends one first-level slot. An ordinary attack kills the next clock owner while retaining its roster slot. Independent source/expiry clocks are then checked through explicit canonical low-level effect fixtures; these are below admission, not publicly authored grants.

Before the crossed boundary, a direct production contribution observer sees both Advantage and Disadvantage. This is a stay observation, not an offered attack question. Removing the current actor, or completing its turn normally, crosses the retained dead slot. Both routes then offer the survivor's first attack with Disadvantage: the expired Advantage is gone and the unrelated later timer remains exactly. Heroism retains Concentration and both effect records, grants 3 Temporary HP at turn start, and retains the one expended slot. The probe stops at this first question, without completing an attack or battle.

The author focused TypeScript check and runtime probe pass. The private runner qualifies local workspace links, source/config/toolchain inputs and the executed production .ts/.json import closure against the exact base. Before/after input equality is checked. No foreign checkout package source is accepted.

Run oracle/check-departure-deadlines.sh through the normal resource guard, with 15 GiB declared before acquisition and a complete qualified prerequisite library in LEAN_PATH. It rebuilds Basic, the clock law and the independent control with ordinary lean -j1 -DwarningAsError=true and default limits. The accepted immutable Wave22 provider is reused only after native/generated-origin/artifact/config/toolchain qualification; this is not a fresh full-library build or gate. No new axiom, sorry, native_decide, unsafe or raised limit is introduced.

Exact combined independent rerun is bash /tmp/lean-program30/wave27/review/check-command.sh. Runtime rerun under its held broad lock is bash /tmp/lean-program30/wave27/production/body.sh WORKTREE EVIDENCE. Its private Vitest configuration is required to discover the formal-only harness and pin imports. Raw commands, source freezes, qualifications and diagnostics are under /tmp/lean-program30/wave27/{law,prediction,production,review}/. Final source, nonauthor verdict, execution exits and publication are recorded in receipts/27.md. Pnpm verification planning is an inventory, not an executed workspace sweep.

## Decision and limits

Keep source lifetime and deadline ownership distinct. A source's death ends its Concentration; it does not consume an independent end-of-source deadline before the retained slot passes. Permanent removal follows A33's separate deadline rule. The bounded evidence supports retaining the existing production clock handling. It does not justify a new general lifetime interpreter or native removal command.

Further adjacent deadline permutations now have poor returns. Reopen for a concrete authored effect whose admission needs an independent clock, or a native permanent-removal requirement. Nested and cross-caller response lifetime from Wave26 remains explicitly open, outside this campaign.

No Dnd, production, Quint/MBT, translator, generated-content or workflow change occurs. No complete battle, MCP readiness, universal scheduler law or production defect is claimed. Lean and this runtime probe do not replace the Quint-to-production bridge. A source/artifact inventory is provenance, not rule coverage.

Prove It Works selected the reached missing-boundary control and first public attack consequence. Separate Before Serializing Shared State selected isolated author and nonauthor worktrees. Same-family Sol review is independent authorship, not model diversity.
