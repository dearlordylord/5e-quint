# Frozen expectations before executing Holy Aura → Blinded → reaction eligibility

Source EA ea752a66a032222a7a936dbad6a57d1a1997d6a2, isolated branch research/1349-aura-blinded-rebuke-series. The original predictions are preserved below. The observed result follows them.

Stand expressivity gap: SRD rules-glossary.md:1187 gives Stand a movement cost of half Speed, rounded down, and forbids it at Speed 0. Production has standFromProneCostFeet and a Stand command. The shared experiment has neither a Stand admission nor a movement-budget operation, so it has no lawful Topple→Stand fixture path.

Inventory inspected: ordered-hit pressure permutes damage, Topple and Holy Aura, including nested Ray. Series checks Aura ending/replacement and Topple-caused Prone changing a later roll. None of these witnesses loses sight through Holy Aura and then checks whether a different Unit's damage response is admitted. This trial uses the existing Core attack procedure, Holy Aura offer and damage observer, Hellish Rebuke observer, and the Runtime's pure targetConditionAttackRollModeSources for the live blinded field. Scope is one configured set, two planned variants, one causal control and zero nested Core depth. Ready admission, trigger and expenditure by the responding sword user are supplied, not executed.

## Independent rule basis

- SRD spells.md:3222,3227,3229. Level 8 Cleric spell. The protected caster's attacker has Disadvantage. A Fiend or Undead that hits with a melee attack roll must save or become Blinded until the end of its next turn. Cleric level 15 first has the level 8 slot (classes.md:2077–2090,2191).
- SRD rules-glossary.md:259,261. Blinded creatures cannot see. Attacks against them have Advantage.
- SRD spells.md:3127,3129,3134. Level 1 Hellish Rebuke only triggers for damage from a creature the caster can see within 60 feet. It consumes the supplied ordinary slot and reaction on acceptance; a successful Dexterity save halves its 2d10 damage. SRD rules-glossary.md:1230 supplies Round Down.
- SRD rules-glossary.md:1201–1206. Ready can respond to a perceivable circumstance after the trigger finishes. Supply a sword attack already readied for “when the Fiend finishes its sword swing at the caster,” now released by a distinct creature. Both attacks occur on the Fiend's turn. No replacement, expiry, readiness or real resource-ledger claim follows from this setup.
- SRD equipment.md:306–307,354–355 and playing-the-game.md:1158. Use a one-handed longsword (1d8) and shortsword (1d6), respectively, with +3 to each weapon damage roll from the same chosen ability as its attack roll.

The original sampling proposal listed Blinded as a separate key member. The exact historical inventory supersedes that proposal: `run.ts` keys a set by sorting and joining its mechanics, and the `3be48e9702` raw configured keys already contain `attack+aura+rebuke`. Blinded is a consequence of Aura in this scenario. This is a new eligibility scenario within that existing set, adding zero distinct configured sets. The individual weights are 100 for attack and Rebuke (level 1) and 48.4210526 for Holy Aura (level 15), using 100−70×(L−1)/19. The full composition first becomes available at level 15, weight 48.4210526. Supplied Ready does not enter the executed key. No upgrades or Wish.

## Worked trace and first stop

All three creatures start 30 HP, AC 15, no extraordinary senses or sight obstruction. The original synthetic Fiend has a level-1 Rebuke slot and reaction available. The protecting caster has an active Aura DC 17 and chose only itself. The sword responder is adjacent to the Fiend and sees it. The first attack has +6 and supplied Holy Aura Disadvantage (the fixture offer handles the hit and condition, not the initial defense). [9,17] hits without a critical. Resolve the original attack in the order damage first, caster retains Concentration at DC 10, Fiend's Holy Aura save. Shortsword [4]+3 deals 7, caster ends at 23 HP.

The next admitted attack has +6, uses a one-handed longsword and hits at either mode. Its live target source reads the result of the first attack through the pure existing condition function. Sighted: normal [9]. Blinded: Advantage [9,17]. Roll [4]+3 for 7, Fiend ends at 23 HP. If sighted, accept exactly one Rebuke, report its Dexterity save succeeded, and [5,5] deals 5 to the sword user (25 HP), spending the Fiend reaction and slot. If blinded, expect completion after sword damage, with sword user 30 HP and the Fiend retaining both resources. No later answer available for an unexpected question.

Existing fixture Hellish Rebuke takes range and sight as supplied true and tests holder resources, HP and death. Predict first mismatch at the blinded variant's unexpected Rebuke offer after 7 damage. Capture that exact state and stop its trace at the offer, without answering. Run the sighted comparison and independent drop-live-source control as bounded distinct traces. For the control keep the actual Holy Aura condition transition and remove only the second attack's live condition-source registration. The expected Advantage question must fail immediately at the normal question. Do not simulate condition application/clearing or install a substituted reaction rule. If an earlier action differs, record it and avoid claiming the predicted reaction gap was reached.

## Reproduce

Run each trace from the repository root using the normal resource lock and Node 24. Record each process exit and the first mismatch separately. Its runner checks the question before returning any answer, and reports the question and live state on mismatch. Terra and the coordinator allowed one focused server launch after source review.

```sh
probe=docs/design/battle-execution/experiments/composition-series/aura-blinded-rebuke.ts
pnpm exec tsx "$probe" sighted
pnpm exec tsx "$probe" blinded
pnpm exec tsx "$probe" drop-live-source
```

## Observed at 55a56f2ce1

One Node 24.22.3 / pnpm 10.29.3 offload dispatch held the normal broad lock. Exact source was `55a56f2ce1c843a46723ae03e9c7c01c6e141240`, tree `e2f5dfe3148b71f2c46039bf1db6988611661d40`. Git identity, clean status and selected input bytes matched before and after inside the lock. Client, remote dispatch and runner each exited 1. The remotely archived per-trace exits and log hashes verified after read-only retrieval. No retry.

| Trace | Exit | Observed boundary |
| --- | --- | --- |
| Sighted | 0 | Ten questions completed. Both sword attacks dealt 7. Fiend accepted Rebuke once, spent its slot and reaction, and dealt 5 to the sword user. Holy Aura remained active. |
| Blinded | 1 | The seventh question resolved the second sword's damage after its Advantage roll. The eighth question offered Hellish Rebuke where completion was expected. At that moment the Fiend was Blinded at 23 HP with both resources intact, caster was at 23 and sword user at 30. No answer was submitted to the offer. |
| Drop live condition source | 1 | Question six offered a normal roll where Advantage was expected. The Fiend was already Blinded, with only the initial 7 damage to the caster recorded. No roll was submitted for the wrong question. |

The two domain variants exercise one configured set with one completed pass and one first divergence. The rejected causal control is counted separately. Shared attack depth was zero. Ready remained provided by the fixture. The first mismatch demonstrates the limit of the experiment's sight premise when an earlier independent rule really changes sight. It establishes neither a native Runtime defect nor a full successful set. The smallest observed failing prefix ends on the eighth question. Removing the first trigger would require supplying Blinded, losing the composition that produced the fact.

Durable server archive `/srv/logs/1349-aura-blinded-rebuke-55a56f2ce1.tar.gz`, SHA-256 `2a055a63f798ccd47a6f3c4528b7ed2c3400ebe45602c0de47f30e309324e6f8`. Verified local copy and raw logs are in `/tmp/1349-aura-blinded-rebuke-evidence`. Runner SHA-256 `542158b32b05eacd35dd46fbce6b0ee853759a1c59cd7175c7bf13aded9ca964`.

## Repair outline chosen after the observed mismatch

- `FixtureSightPremises` carries the inputs the fixture supplies for an observer/source pair. `fixtureObserverSight` returns a typed World query that reads the observer's live Blinded condition and delegates to the existing `resolveObserverSight`. Incomplete placement cannot produce a positive sight decision for a different creature. The query neither tests a spell's range nor decides eligibility or resource use.
- The Hellish Rebuke fixture supplies its own required subject, the damage source, and checks its range and available resources before offering the reaction. Existing callers explicitly pass their ordinary clear, in-range sight premise. A different Unit that requires sight can pass its subject and own premises to the same query. A response without a sight requirement does not use that gate.
- Keep both existing domain variants and the removed live roll-source control. In the same two variants verify that an independently registered damage observer without a sight requirement receives the sword damage while the Fiend is sighted or Blinded. That assertion adds no configured set. This repair is limited to the shared fixture adapter and its callers. The native Runtime and qualification 5155 are separate.

An initial repair also excluded self-source damage. Source review found no such exception in the visible-creature requirement (SRD spells.md:3129). The reviewed revision removes that extra guard and includes a separate regression variant through the existing `applyDamage` operation. It supplies a visible holder at distance zero, checks the offer and exact cost, and uses no attack or new mechanic key. Run it with `pnpm exec tsx docs/design/battle-execution/experiments/composition-series/rebuke-self-source-control.ts`. Repair execution remains pending independent source review.
