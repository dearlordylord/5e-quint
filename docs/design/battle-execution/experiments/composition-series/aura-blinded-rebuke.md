# Frozen expectations before executing Holy Aura → Blinded → reaction eligibility

Source EA ea752a66a032222a7a936dbad6a57d1a1997d6a2, isolated branch research/1349-aura-blinded-rebuke-series. Status prediction only.

Stand expressivity gap: SRD rules-glossary.md:1187 gives Stand a movement cost of half Speed, rounded down, and forbids it at Speed 0. Production has standFromProneCostFeet and a Stand command. The shared experiment has neither a Stand admission nor a movement-budget operation, so it has no lawful Topple→Stand fixture path.

Inventory inspected: ordered-hit pressure permutes damage, Topple and Holy Aura, including nested Ray. Series checks Aura ending/replacement and Topple-caused Prone changing a later roll. None of these witnesses loses sight through Holy Aura and then checks whether a different Unit's damage response is admitted. This trial uses the existing Core attack procedure, Holy Aura offer and damage observer, Hellish Rebuke observer, and the Runtime's pure targetConditionAttackRollModeSources for the live blinded field. Scope is one configured set, two planned variants, one causal control and zero nested Core depth. Ready admission, trigger and expenditure by the responding sword user are supplied, not executed.

## Independent rule basis

- SRD spells.md:3222,3227,3229. Level 8 Cleric spell. The protected caster's attacker has Disadvantage. A Fiend or Undead that hits with a melee attack roll must save or become Blinded until the end of its next turn. Cleric level 15 first has the level 8 slot (classes.md:2077–2090,2191).
- SRD rules-glossary.md:259,261. Blinded creatures cannot see. Attacks against them have Advantage.
- SRD spells.md:3127,3129,3134. Level 1 Hellish Rebuke only triggers for damage from a creature the caster can see within 60 feet. It consumes the supplied ordinary slot and reaction on acceptance; a successful Dexterity save halves its 2d10 damage. SRD rules-glossary.md:1230 supplies Round Down.
- SRD rules-glossary.md:1201–1206. Ready can respond to a perceivable circumstance after the trigger finishes. Supply a sword attack already readied for “when the Fiend finishes its sword swing at the caster,” now released by a distinct creature. Both attacks occur on the Fiend's turn. No replacement, expiry, readiness or real resource-ledger claim follows from this setup.
- SRD equipment.md:306–307,354–355 and playing-the-game.md:1158. Use a one-handed longsword (1d8) and shortsword (1d6), respectively, with +3 to each weapon damage roll from the same chosen ability as its attack roll.

Sampling key counts attack (level 1), Blinded consequences (level 1), Hellish Rebuke (level 1), Holy Aura (level 15). Weights are 100, 100, 100, 48.4210526, mean 87.1052632 using 100−70×(L−1)/19. Supplied Ready level 1 is disclosed separately and excluded from executed key. No upgrades or Wish.

## Worked trace and first stop

All three creatures start 30 HP, AC 15, no extraordinary senses or sight obstruction. The original synthetic Fiend has a level-1 Rebuke slot and reaction available. The protecting caster has an active Aura DC 17 and chose only itself. The sword responder is adjacent to the Fiend and sees it. The first attack has +6 and supplied Holy Aura Disadvantage (the fixture offer handles the hit and condition, not the initial defense). [9,17] hits without a critical. Resolve the original attack in the order damage first, caster retains Concentration at DC 10, Fiend's Holy Aura save. Shortsword [4]+3 deals 7, caster ends at 23 HP.

The next admitted attack has +6, uses a one-handed longsword and hits at either mode. Its live target source reads the result of the first attack through the pure existing condition function. Sighted: normal [9]. Blinded: Advantage [9,17]. Roll [4]+3 for 7, Fiend ends at 23 HP. If sighted, accept exactly one Rebuke, report its Dexterity save succeeded, and [5,5] deals 5 to the sword user (25 HP), spending the Fiend reaction and slot. If blinded, expect completion after sword damage, with sword user 30 HP and the Fiend retaining both resources. No later answer available for an unexpected question.

Existing fixture Hellish Rebuke takes range and sight as supplied true and tests holder resources, HP and death. Predict first mismatch at the blinded variant's unexpected Rebuke offer after 7 damage. Capture that exact state and stop its trace at the offer, without answering. Run the sighted comparison and independent drop-live-source control as bounded distinct traces. For the control keep the actual Holy Aura condition transition and remove only the second attack's live condition-source registration. The expected Advantage question must fail immediately at the normal question. Do not simulate condition application/clearing or install a substituted reaction rule. If an earlier action differs, record it and avoid claiming the predicted reaction gap was reached.

The full composition first becomes available at level 15 with weight 48.4210526. The mean above is the sampling statistic across its individual mechanics. Neither number treats Ready as executed.

## Reproduce

Run each trace from the repository root using the normal resource lock and Node 24. Record each process exit and the first mismatch separately. Its runner checks the question before returning any answer, and reports the question and live state on mismatch. Source review pending. No observed outcome yet.

```sh
probe=docs/design/battle-execution/experiments/composition-series/aura-blinded-rebuke.ts
pnpm exec tsx "$probe" sighted
pnpm exec tsx "$probe" blinded
pnpm exec tsx "$probe" drop-live-source
```
