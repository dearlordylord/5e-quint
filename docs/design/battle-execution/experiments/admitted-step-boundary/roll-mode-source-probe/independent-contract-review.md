# Roll-source contract review

**ALLOW** the bounded ordered-hit fixture experiment on `db407240179290f66dfac9fea01bd0fc0e93aa4b`. Use shape 2 with a distinct admitted forfeit. The existing probe establishes an adapter limitation. Three single-source controls match and both mixed-source orders ask the wrong first question. The adapter replaces its mode before calling shared `resolveOrderedHit`. The experiment can distinguish source composition from choice admission without changing the shared hit procedure.

## Smallest contract

```ts
type RollContribution = Readonly<{
  source: FixtureRollSource;
  mode: "advantage" | "disadvantage";
}>;

type BrutalStrikeDecision =
  | { kind: "decline" }
  | { kind: "forgoAdvantage"; damage: DamageRule };

// Source hooks read the current attack facts and return contributions.
// The resolver checks the supplied Brutal Strike eligibility and projected mode,
// then calls the eligible feature's choice procedure if offered.
```

- The fixture supplies scoped source facts such as visible affected target, Poisoned attacker, and active Reckless Attack. Keep the supplied Strength, own-turn and available-use eligibility for Brutal Strike. A contribution does not activate Reckless Attack or imply its use. The feature owns its question and hit rider. The player owns the answer.
- The attack adapter owns the per-invocation collection, pre-forfeit mode, eligibility gate, and final mode handed to the roll. Any retained `Attack.rollMode` input in the experiment must be a supplied contribution with clear provenance, or migrate all its fixture call sites to explicit sources. An absent contribution can mean no source. Only an admitted affirmative choice can attach the rider and change the selected roll to normal. Keep the original contributions and ongoing Reckless Attack facts intact. Bind the choice and rider to this invocation.
- Reuse `D20TestRollModeSourcesMonoid` and `combineD20TestRollMode` in `packages/battle-runtime/src/d20-test-circumstance.ts`. The production `attackRollModeFromContributions` in `attack-roll-mode-collector.ts:470` is the corresponding sourced projection. A local provenance type keeps this fixture independent of the production collector's closed catalog. Independent source hooks supply facts before the choice and may read state without presenting questions or mutating it.
- Keep shape 1 as comparison. External projection can pass the five Faerie Fire/Poisoned rows if the outer caller knows all sources. A choice additionally needs the pre-forfeit mode plus separate eligibility facts. That shape moves collection to the caller, which is the authoring boundary this experiment probes. No general choice scheduler is needed for one Brutal Strike decision.

## Rule anchors and ownership

- Faerie Fire applies Advantage to attacks against an affected visible target. Poisoned imposes Disadvantage on the attacker's attack rolls. SRD D20 Tests says, “If circumstances cause a roll to have both Advantage and Disadvantage, the roll has neither of them, and you roll one d20.” See `.references/srd-5.2.1/spells.md:2224`, `rules-glossary.md:1173`, and `playing-the-game.md:407–409`.
- Reckless Attack activation occurs on the first attack roll of the Barbarian's turn. Its Strength Advantage and incoming Advantage last until the start of the next turn. See `.references/srd-5.2.1/classes.md:274`.
- Brutal Strike says, “If you use Reckless Attack, you can forgo any Advantage on one Strength-based attack roll of your choice on your turn. The chosen attack roll mustn't have Disadvantage.” See `.references/srd-5.2.1/classes.md:308`. “Any” covers every grant on that roll. The D20 rule makes the opposed roll normal, while the Brutal Strike sentence by itself does not spell out the evaluation sequence for underlying opposed grants. Treat early removal of one grant or reopening a canceled roll as outside the experiment. Existing `unit-feature-brutal-strike-core.qnt` requires pre-forfeit Advantage in `brutalStrikeAttackEligible`, maps admitted selection to normal in `brutalStrikeRollModeAfterSelection`, and spends the selection. The Runtime `brutalStrikeDecisionHoleForAttack` and `brutalStrikeAttackRollModeMatches` own the offered decision and roll admission. Preserve their behavior for supplied facts here.

## Discriminating controls

1. Use the frozen five-row probe with die counts, accepted answers, and both registration orders. The legacy absolute callback remains the negative comparison. Its first observed counterexample is a visible Faerie Fire target plus a Poisoned attacker, with last registration deciding the question.
2. The first counterexample to a superficially green shape 2 is **Reckless Attack + Faerie Fire + admitted Brutal Strike**. In either source order, decline keeps the two-die Advantage question and gives no rider. Acceptance asks for one die and a controlled hit applies the rider once. A mutant that deletes only the Reckless source must fail on the question. A controlled miss must skip the rider. Assert the accepted result through the selected dice and damage, since the original five rows all miss.
3. **Reckless Attack + Poisoned**, with otherwise eligible facts, asks for the normal one-die roll without a Brutal Strike question or rider. Also check Faerie Fire Advantage with fixture eligibility false or Reckless use absent. It keeps Advantage and offers no forfeit. These catch a gate that uses raw Advantage presence or treats any Advantage as Reckless eligibility.
4. Follow an accepted forfeit with another eligible Strength attack using the ongoing Reckless source facts and spent availability supplied for the second attack. It still has Advantage, accepts two dice, and has no prior rider. Exercise two invocations with the same registered rule instances so a closure leak is observable. The accepted choice for the first roll must not remove grants for subsequent attacks.

Static review only. No repository edits or checks run. The verdict covers the proposed fixture experiment and its controls. Production, saved-state, MCP, MBT, and migration qualification stay outside its evidence.
