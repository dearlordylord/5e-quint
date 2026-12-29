# Two already-provoked Opportunity Attacks, 2026-12-29

This formal-only probe checks real production transactions for a five-foot departure that has already provoked two hostile creatures. It changes no product behavior. Runtime coordinates are absent: the only spatial inputs are requested reactor identities and five-foot distances immediately before leaving reach.

## Cases and expectations

The mover has 80 maximum HP. Except in the Unconscious case, it actually casts self-targeted Heroism with its one level-one slot before moving. The cast debits the level-one slot expended count from 0 to 1 and creates exactly the two recorded effect occurrences (condition immunity and turn-start temporary HP). Those exact references persist through successful saves and disappear at the failed save before the next reactor. Concentration is active and temporary HP is zero at departure; Heroism's next-start temporary HP has not occurred. A is an authored Dire Wolf or Giant Crab, initiative 15. B is a character with Longsword, initiative 10. Mover initiative 20. Actual selected subjects carry the named reactor and mover identities. Attack totals use natural 15 plus the exact asked bonus (20 for Wolf, 18 for Crab/sword). Damage dice are fixed at four: Wolf deals 7, Crab 5, sword 7.

| History             | First response                                                                         | Remaining response                                         | Committed departure and recovery                                       |
| ------------------- | -------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------- |
| decline             | A declines; Reaction retained                                                          | B hits, successful Concentration save                      | HP 73; movement 5; B Reaction spent                                    |
| prone               | Wrong B-responder/A-subject refuses; exact pending retry takes A Bite, successful save | B remains offered, Advantage, successful save              | HP 66; original walk cancelled, movement 0; stand 15 then fresh walk 5 |
| reversed            | B sword first, successful save                                                         | A Bite offered, normal incoming attack, successful save    | HP 66; original walk cancelled, movement 0; stand 15 then fresh walk 5 |
| unconscious         | A Bite reduces mover 4→0; ordinary damage disposition                                  | B no longer offered, Reaction remains                      | Unconscious, Speed 0, movement 0; no active Concentration in this case |
| speedZero           | A Claw applies Grappled, Speed 0, successful save                                      | B remains offered, normal incoming attack, successful save | HP 68; original walk cancelled, movement 0                             |
| failedConcentration | A Bite, failed save ends Heroism                                                       | B remains offered, Advantage; no second save               | HP 66; original walk cancelled, movement 0; stand 15 then fresh walk 5 |

All histories end the mover's turn, verify A's own-turn Reaction refresh while B retains its prior availability, then advance to B and verify B refresh. The refusal compares detached copies of the entire internal battle state and pending transaction, retains the original pending token, and retries A successfully. This establishes resource integrity for this particular refused request, not arbitrary refusals. Speed 0 alone is distinguished from Prone's incoming Advantage. Reverse order checks actual identity-bound subjects rather than just two resource booleans.

## Rules and recorded rulings

- `spells.md:87,3158–3160` grounds the slot payment, Concentration duration and Heroism effects/timing. `rules-glossary.md:453,457` requires a Constitution save after damage and ends the effect when Concentration ends.
- SRD `.references/srd-5.2.1/playing-the-game.md:1100`: Opportunity Attack uses a Reaction right before leaving reach. `rules-glossary.md:1197` limits the next Reaction until that creature's next turn.
- `animals.md:1293`: Dire Wolf Bite deals 1d10+3 and applies Prone to a Large-or-smaller target. Pack Tactics at `animals.md:1287` requires an ally within five feet; this probe supplies no invented ally geometry. The actual first attack is normal.
- `animals.md:2220`: Giant Crab Claw deals 1d6+1 and grapples a Medium-or-smaller target. Grappled gives Speed 0; Speed 0 alone grants no incoming Advantage.
- `rules-glossary.md:1507,1509`: Unconscious includes Prone and Speed 0. Incapacitated alone is not the movement-stopping premise.
- Recorded **A160**, `docs/assumptions/space-sight-movement-and-areas.md:82`, cancels the entire interrupted walk without charging declared movement when Prone or Speed 0 prevents continuation. Already-provoked attacks remain, except when the mover becomes dead or Unconscious under **A157**, `docs/assumptions/turns-conditions-and-life.md:249,256–258`.
- **A194**, `docs/assumptions/space-sight-movement-and-areas.md:94`, supplies table-owned exact pre-exit distances, not runtime coordinates.

The cancellation/remaining-attack distinction relies on A160/A157; the SRD right-before-exit sentence alone does not decide that queued-interrupt composition.

## Replay and bounded evidence

```sh
bash formal/lean-battle-core/oracle/two-reactor-run.sh /absolute/new-evidence-directory
```

Requires project pnpm dependencies. The runner acquires the broad resource guard, performs focused TypeScript checking, then production Vitest transactions with one worker. It records revision, four probe hashes, production hashes, public snapshots, exact operation subjects/fills, frontiers and refusal reasons, requiring unchanged inputs afterward. Production APIs are `settleBattleRuntimeTransaction`, `discoverBattleActs` and `snapshotBattle`; fixture admission and answer helpers come from the existing battle-runtime test support. The authored stat blocks come from the production catalog. The fixture's Heroism cast also traverses the real play/answer API.

Six clean tests count six distinct histories. Three separate source-fault bundles each attempt the same six tests (18 planted-fault history attempts, not 18 new cases):

| Planted fault    | Required failure set                                    | Negative controls                         |
| ---------------- | ------------------------------------------------------- | ----------------------------------------- |
| prune-prone      | prone, failedConcentration: missing remaining decision  | decline, reversed, unconscious, speedZero |
| keep-unconscious | unconscious: expected settled checkpoint                | other five                                |
| wrong-responder  | all five B-attack cases: immediate B Reaction assertion | A-only unconscious                        |

Each fault requires one uniquely matched owning source expression and a positive runtime hit counter. Vite transforms change source only in memory. These controls show sensitivity to reached eligibility and identity/resource consequences, not exhaustive correctness. Worker receipts: `/tmp/lean-day29/wave3/movement/lawful/`; invocation log `/tmp/lean-day29/wave3/movement/lawful-run.log`. Preliminary discovery executions are repetitions, not additional coverage. Independent review is reported separately by the campaign owner.

Existing Quint MBT stays intact. Basic refusal, decline, debit and single-reactor lethal cancellation already have coverage. This batch adds the actual two-reactor composition with condition-specific attack mode, Concentration obligations and identity-bound retry. No changed MBT model, Lean theorem, native oracle or public MCP execution is claimed. No new production defect is established.
