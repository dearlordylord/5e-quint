# Verdict — Build on the contract

Keep the five statements. Extract one procedure from the prototype and put it behind the existing Runtime selection mechanism. Keep production native. **The next experiment should establish whether a published rule can control a real decision without acquiring its own battle.**

## 1. A priced option is a `give`

**Read in code.** Cunning Action grants three permissions throughout the Rogue’s turn (`neighbours/cunning_action.json:6–56`). An option has no triggering event. Its operations cannot refer to participants supplied by an event (`schema.ts:369–375,525–530`). Selecting it goes through the same payment procedure as accepting a triggered offer (`core.ts:226–232,888–919`).

**Inferred.** An outside author can apply this distinction without knowing the interpreter. Does acquiring the rule make something available, or does something happening demand a decision? Cunning Action makes Dash available. Acquiring it neither asks the Rogue to Dash nor spends their Bonus Action.

The price describes exercising the permission. It introduces no new moment in play. **The sixth-statement overturn condition is unmet.** Reconsider if granting an option itself requires a separate scheduling or execution law.

## 2. Vocabulary is affordable, conditionally

**Read in code.** The authors counted 59 concepts after 19 rules. Five words already fail their reuse criterion (`prototype/README.md:131–139,165`). The fixture’s 24,411 installation arrangements test order independence across 85 scenes. They establish no production coverage (`prototype/README.md:108–109,123`).

**Inferred.** The supplied Surface comparison makes the projected vocabulary plausible. The return must come from sharing **when and how rules interact**. Adding another damage modifier should leave attack callers, Reaction handling, payment and restoration untouched. A unique damage mechanic can justify a unique word.

My single measurement is **the proportion of independently authored, randomly sampled new Units that require changes to existing execution procedures outside their own mechanic**, measured against native implementation of the same Units under identical acceptance tests. Count interpreter branches and adapters too. If that proportion is no lower, the contract has failed to buy the isolation that justifies its additional language.

## 3. First playable slice — Uncanny Dodge against a readied Ray of Frost

**Read in code.** The existing ordered-hit procedure rolls, checks the hit, allows defense, checks again and resolves ordered consequences (`ordered-hit.ts:34–52`). The prototype makes damage depend on changes to that attack’s amounts (`core.ts:338–365,724–730`). The existing Dodge investigation already identifies the timing and rounding requirements (`battle-execution/README.md:150–160`).

**Inferred.** A level 3 Wizard readies Ray of Frost. A level 5 Rogue finishes attacking the Wizard’s ally within range and in sight. The Wizard releases the Ray. It hits. Ask the Rogue about Dodge before revealing damage. With a damage roll of 7, accepting costs one Reaction and deals 3. Declining preserves the Reaction and deals 7. Apply the Ray’s Speed reduction once.

- **Runtime** retains the Ready transaction, release cost, battle state, accepted answers, outstanding request, persistence and publication. Native procedures retain attack roll, defense, damage application, Speed reduction and return to the interrupted turn.
- **Selected Core procedure** owns the confirmed hit through determining the damage amount. It collects applicable clauses, orders the Dodge decision before damage, requests the Reaction expenditure through Runtime, asks for damage and applies the attack-bound change using `roundDown`. Disable native Dodge handling for this invocation.
- **Published data** supplies the confirmed-hit response, sight requirement, decider, Reaction price and `this_attack` half-damage change. Runtime supplies actual attack identity and current facts. Do not manufacture a fixture weapon for a spell attack.
- **Admission** pins the implementation and rule revision to the invocation before its first request. Restore by that identity. Missing implementation or unsupported input refuses the selected call without fallback (`migration.md:25–27`).

Independent Quint MBT should derive questions, HP, Reaction availability, Speed and next legal action after every input, including wrong replies and fresh-process restoration at Dodge and damage. Play the same branches on both public MCP surfaces.

**Prove execution separately.** In a controlled build, make the selected interpreter refuse when it matches the Dodge clause. Both the production MBT driver and public game must now stop there. Then remove the clause and require both to detect the missing offer. Matching native outcomes alone cannot establish which implementation ran.

Leave general casting, Counterspell, multi-target damage, option discovery, Surface compilation and family migration disconnected.

## 4. What to remove before connecting it

**Read in code.** The prototype owns a parallel creature and turn model (`world.ts:15–81`), replay and answer history (`core.ts:68–106`), condition projection (`115–136`), turn advancement (`609–645`), resource writes (`899–907`) and HP, death and Concentration consequences (`1429–1496`).

**Inferred.** Exclude all of those from the production extraction. Runtime supplies current HP, conditions, Concentration, sight, distance, initiative and resource queries through narrow operations. Retain clause matching, ordering, attack-scoped changes and game-order decisions. Move branch and question identity into Runtime’s existing request machinery. Preserve causal identity without exposing recovery history to game procedures. Keep fixture reporting in the test harness.

## 5. Strongest counterexample and one-day falsification

**Inferred.** Native defense might already own a combined Reaction decision that cannot be separated from Dodge. A second collector could ask twice or offer Dodge after Shield turned the hit into a miss.

Within a day, run the selected Ray against a defender eligible for both. Test Shield changing the hit to a miss, declining Shield then accepting Dodge, and restoration between decisions. Stop if the adapter must reconstruct native Reaction history, duplicate eligibility decisions or maintain another pending question. That would falsify this boundary.

## 6. Native repairs now

**Inferred.** Repair reproducible lost questions, rejected valid corrections, duplicate expenditures, stale reads and omitted damage using existing shared native procedures now. Prioritize #1659 and #1660 if still reproducible (`battle-execution/README.md:133–148`). Preserve every repair as an acceptance scene. Reserve broader interaction experiments such as nested Counterspell, simultaneous damage and obligations surviving their source for Core. Do not defer a confirmed shipping defect merely because Core might eventually prevent it.

**Evidence limit.** The supplied excerpts omit the native error inventory, `truth.ts`, routing implementation, architecture, context map and contributing guide. I cannot classify all 25 errors individually or verify the proposed boundary against those contracts. This is a recommendation from the supplied evidence. No code changed or tests ran.
