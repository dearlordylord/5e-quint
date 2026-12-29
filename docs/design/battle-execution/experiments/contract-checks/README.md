# Three contracts before family migration

The shared-Core Ray demonstration raised three further questions. Can a rule bypass shared damage, can Trip change without editing Sneak Attack, and can another author publish that source relationship? These checks qualify different boundaries. They do not move another attack family into Core.

Research branch `research/1349-current-master-replay` combines them at `9dc2a643d0515213c711652d30aa387e45f3ef0d`. Production master remains native. Reproduce source with `git show <revision>:<path>` or check out that revision separately.

## Does lethal retaliation stop the attack?

Authority candidate `3967252713` routes Rebuke through `applyDamage`. The maul striker has 2 of 8 HP. The sequence `[[8], true, [3,4], true, true, [10,10]]` deals 10 Fire after the successful save, kills the striker at 0 HP under Massive Damage, and ends without a Topple question. Rolls 1 and 2 instead deal 1 Fire after Round Down; the survivor can resolve Topple. Both spend the Wizard's slot and Reaction once. The lethal hit records two HP lost, while using all 10 damage for the death test.

The experimental driver creates authentic world-change operations, copies the supplied world before the first generator step, and detaches read and question-observer snapshots. Effect updates reject protected HP fields. Rules call shared damage and healing, rather than replacing HP directly. [Independent authority output](combined-authority.log) and [combined trial output](combined-trial.log) pass on the combined revision, as does [strict TypeScript](combined-types.log).

This is experimental World authority, not protection installed in every Runtime writer. Rule authors still choose damage amounts and occurrence IDs. The Spark counterexample changes the ID and damages the same target twice, 22 to 18 to 14 HP. The driver cannot infer that those IDs describe the same cause.

## Can Trip be removed independently?

Composition candidate `efd93158125e065694a655dfde206b8dbfa0e499` separates Sneak Attack, Trip and Fire's Burn modules. Its configured pool token identifies one admitted grant. Contributions are collected before independent costs select that exact pool; damage is rolled and settled once before Trip's save.

Both registration orders deal 23 damage from weapon 4 + 4, Sneak Attack 5 + 3 and Fire 7. At the failed Trip save, the only recorded loss is that 23. The failed-save response precedes the separate Rebuke, which then deals 5 damage. Declining Sneak Attack leaves 15 damage and no Trip. Removing only Trip leaves all three Sneak Attack dice; the supplied third die is 1, so this run deals 24. A different pool with the same name, die size and count cannot pay Trip when the named source was declined.

The combined fixture and authority checks pass independently. These configured tokens stand for admitted identity; they do not establish publication, recovery or MCP composition by themselves. The next section checks publication through the existing Rogue Runtime, separately from this fixture.

## Can another author publish the relationship?

Surface candidate `06a40474b5d67bf69b5ff0c606e78aff9299f19a` retains the existing trigger shape and replaces its fixed official Unit ID with an annotated Unit reference. Battle admission requires a matching eligible optional attack-damage source and matching die size, then binds its allocated procedure reference. Upstream admission constrains the attack trigger and once-per-turn use. The published catalog rejects duplicate Unit IDs.

A second author supplies the damage-source Unit, names it in the follow-up's `trigger.sourceUnitId`, and grants both through character progression. The synthetic Reef Edge collection is published from Dhall using pinned compiler 1.7.12. Independent publication output is preserved as [unformatted JSON bytes](surface-publication.json.txt); it matches the committed fixture at SHA-256 `1e640029ac302ffa23582edb7462728f0e586c6e103ee7a194beec1afd7d81ef`. The compiler archive hash is `acbada5e29ecc9b6a723c3f390beb76b9db26df81546d1f472415a2f387bc457`.

[Independent public execution](surface-public.log) on exact `06a40474b5` passes four cases across two surfaces. The tested source is unchanged in combined `9dc2a643d0`. On each MCP surface, actual creation and equipment lead to a battle where Trip names Reef Edge, reduces only its 3d6 to 2d6, leaves two other pools at 3d6, and produces a loss of 21 HP over the attack, a failed save and Prone. End Turn advances to the ally and End Battle succeeds. The other case rejects a reference to an unrelated optional 3d6 source when starting battle. The test host composes the decoded collection into its catalog; a public content installer is not exercised.

The author also forced admission to bind the official same-sized source. Both public cases stopped at the wrong Trip source reference before answering Trip or damage. This control remains author evidence until independently reproduced. Independent source review found no blocking defect within the published admission boundary.

## What remains unqualified?

The Cunning Strike row in `dragonborn-breath-weapon-runtime.mbt.test.ts` is a deterministic Runtime witness: its branch skips the embedded Quint replay. It is not counted as MBT. Two author-run after-hit rider Quint traces cover existing rider application and route parity, not named-source payment. The existing scalar Cunning Strike model proves a 3-to-2 count change without distinguishing simultaneous pools. An actual Quint-to-production bridge for exact source ownership is the next bounded repair.

Three combined fixture controls now fail independently at their predicted first boundary. [Disabling death](shared-death-off.patch) asks [Topple after lethal Rebuke](shared-death-off.log). [Matching the pool by name](display-name-pool.patch) asks [Trip instead of weapon damage](display-name-pool.log). [Deferring settlement](late-settlement.patch) reaches [Trip’s save without the recorded 23-HP loss](late-settlement.log). Each trial exits 1 before answering the divergent question; source hashes match before and after. Apply these zero-context patches separately with `git apply --unidiff-zero`, run the documented trial, then reverse the patch. These are fixture controls, not Runtime authority checks. Full regeneration is running on the combined revision; generated diff review and a second byte-stable run remain required. Cold recovery of the shared Core, broader answer admission and the remaining migration gates stay open. Family migration and production cutover remain paused.
