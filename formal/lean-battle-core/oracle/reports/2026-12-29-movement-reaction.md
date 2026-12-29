# Rejected departures and Opportunity Attack continuation

Four matched histories check whether an unaffordable overgrown route can spend a Reaction or movement, and whether a real Opportunity Attack can stop a pending departure. The probe changes no production behavior. Production is frozen at `8158f86cc8788d4a13c3598961eedd832304cf08`; formal checkout starts at `dc9cce40888f3d3f8bc0b52fb84399249461cc22`. Production source is unchanged between these revisions.

The [probe](../movement-reaction.test.ts) uses actual production transactions and requested facts. [Faults](../movement-reaction.config.mjs) transform one uniquely matched source expression in memory. The [runner](../movement-reaction-run.sh) typechecks the probe under the owning battle-runtime settings, holds the broad resource lock, validates exact failed-test sets and checks source hashes. Evidence is `/tmp/lean-day29/wave2/movement/final/`.

## Reached behavior

A real Plant Growth cast spends one third-level spell slot and the caster's Action before movement. All routes report the same foe's five-foot reach at the question that asks for it. The caller reports a five-foot departure wholly inside the overgrown area, costing twenty feet against a thirty-foot budget. No geometry is inferred from teams or stored positions.

| History | Reaction | HP | Movement and continuation |
| --- | --- | --- | --- |
| Decline | The window offers a real OA without spending a Reaction. Declining leaves it available. | 20 remains 20. | The accepted departure spends twenty feet, leaving ten. |
| Take and survive | Resolving the offered OA spends the foe's Reaction before the attack roll. | A hit dealing seven damage reduces 20 to 13. | Movement remains unpaid during the Reaction and spends twenty only after the attack settles. |
| Refuse then retry | A ten-foot overgrown route costs forty and returns `invalidFill` before an OA window. The foe retains its Reaction. The same pending movement question accepts the five-foot retry. | No damage on refusal. The later real OA reduces 20 to 13. | The refused result's complete internal BattleState equals a detached copy of its prior state. The pending token retains its identity and equals its detached prior value. The complete final internal state equals a direct accepted departure without normalizing identifiers. |
| Drop to zero | The foe's Reaction is spent normally. The actual melee damage-disposition question is answered with ordinary damage. | The same seven damage reduces 4 to 0 against maximum 20. The mover becomes Unconscious with Speed 0. | The pending departure settles without spending movement. No new move is offered. Ending the downed mover's turn reaches the foe's turn and refreshes its Reaction. |

There are four test groups and five clean history executions. The direct accepted history runs twice, once as its own group and once as the exact-state control for retry. That repetition is not independent discovery.

The transaction log retains each supplied operation, returned frontier, and before-and-after public snapshots. The refusal and direct/retry assertions also compare the actual internal BattleState values in memory. The runtime stores no general map coordinates. No reported number proves a geometric location or sub-segment travel. It proves movement resource payment and pending continuation behavior.

## Independent rule basis

- `.references/srd-5.2.1/playing-the-game.md:939` limits the turn's movement to Speed, and line 943 deducts travelled movement from it.
- `.references/srd-5.2.1/spells.md:4135` requires four feet of movement for each foot through Plant Growth.
- `.references/srd-5.2.1/playing-the-game.md:1100` permits the OA as a Reaction and puts it right before the mover leaves reach. `rules-glossary.md:1197` permits no second Reaction before the reactor's next turn.
- `rules-glossary.md:1507` gives an Unconscious creature Incapacitated and Prone. Line 1509 sets its Speed to 0. Incapacitated alone is not a movement-stopping condition.
- `docs/assumptions/space-sight-movement-and-areas.md:82` records A160. A Reaction that stops the declared walk cancels its movement payment, including any earlier portion, because the engine does not track sub-segment distances.
- The same file's line 94 records A194. The table supplies reach exits and their pre-exit distances; the runtime keeps no map.
- `docs/adr/0009-battle-continuation-checkpoints-and-frontiers.md:7` keeps the durable ordinary checkpoint available after rejection. Lines 10 and 11 distinguish committed interrupt costs from merely opening a window.

## Existing coverage and limits

The existing movement MBT has an overbudget branch without an OA threat, and its OA branch can decline but does not resolve attack damage. Existing overnight Reaction probes check debits, refunds, retry and nested Reactions. Existing `gh227-opportunity-damage-turn.test.ts` covers ordinary movement with Concentration and resistant-survival/lethal OA. Those are prior coverage, not new credit here. The missing composition is Plant Growth's cost rejection with a real threat followed by an exact pending retry and actual damaging interruption.

`QUINT_SEED=2 MBT_REACH_FILE=/tmp/lean-day29/wave2/movement/mbt-reach.jsonl pnpm --filter @dnd/battle-runtime test:mbt:rule-core-movement` passed once under its owning lock. It requests four traces of at most six steps. The retained reach report includes overspend rejection but does not include the OA branch or OA decline in this sample. The direct production probes add no Quint coverage claim.

The native Lean adapter does not express Plant Growth's movement-cost-area facts or arbitrary rejected route transactions. These checks use production TypeScript, not native parity or new Lean proofs. They are not completed battles or MCP capability qualification. No production defect was observed. The initial driver stopped at a genuine damage-disposition question; answering that frontier repaired the probe, not production.

## Replay

Install workspace dependencies with `pnpm install --frozen-lockfile`. Run `bash formal/lean-battle-core/oracle/movement-reaction-run.sh /absolute/path/to/new-evidence-directory`. Use a fresh directory. The runner records source hashes, runs the focused typecheck and four clean groups, and requires rejection of three reached fault bundles. The faults bypass the cost check, omit the OA Reaction debit, or allow movement after the mover becomes Unconscious. A failure outside the intended test set does not count as fault detection.
