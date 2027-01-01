# What can a programmer author without changing the interpreter?

The project owner chose **level 3** as the research target. A programmer should be able to compose a new game procedure from supported Core operations. Changing parameters alone falls short. Arbitrary access to the running battle would make it hard to check what a rule can do before play.

[Core must work without Shield](../../../ARCHITECTURE.md#authored-content). A Unit can name another definition. The interpreter should understand the relationship without knowing the public names of either Unit. Two experiments separate the questions. [Shield already expresses a relationship that execution loses](#what-does-shield-need-from-admission). [Echo needs relationships Surface cannot publish yet](#could-a-programmer-publish-echo). Neither result reopens the [universal rule interpreter](procedures.md#why-stop-building-a-universal-rule-language) or changes the [execution priority](ROADMAP.md#how-much-of-the-engine-should-change).

## When does search stop helping?

The initial idea from [gev/glue](../../../.artifacts/bedr-authoring-level3/sources.md) was to describe eligibility with predicates and ask which values satisfy them. For example, which pool can pay for [Cunning Strike](../../../.references/srd-5.2.1/classes.md#L7073)? The [Dhall and JavaScript probe](../../../.artifacts/bedr-glue-query/check.mjs) matched hit A, source, role, d6 and enough remaining dice. Removing any one of the first four tests admitted a wrong pool. Then a second pool with all the same properties passed every test.

```text
Search on hit A                  outer, twin   (in either registration order)
Bind outer and save its identity
Remove outer and restore
Search again                     twin
Look up the accepted binding     absent
```

Silently charging the twin would change a settled choice. The probe round-tripped an identifier as JSON. It ran neither Glue nor battle recovery. The owner asked whether admission could resolve an authored reference before play. It already does part of this work.

| What the rule means                | Where the distinction matters                                                                                                                                                                          |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Any eligible way to pay            | Query current candidates. A nested decision may exhaust one.                                                                                                                                           |
| The source named by Cunning Strike | [Character admission](../../../packages/battle-runtime/src/character-execution-admission.ts#L2529-L2540) resolves the grant to a damage rider procedure.                                               |
| Its dice on this hit               | [Cunning Strike](../../../packages/battle-runtime/src/battle-reducer/cunning-strike.ts) needs that procedure's contribution. Deduct the cost before rolling. Keep the paid consequence through damage. |
| A spell cast by either Wizard      | Compare definitions. The second caster has a different procedure and invocation.                                                                                                                       |

A query can find candidates, a binding identifies the selected occurrence, and the rule decides what is still owed. The [Dhall timing probe](../../../.artifacts/bedr-binders/check.mjs) rejected hit-time sight where the Reaction required offer-time sight. A faulty publisher could still erase that distinction. Compare the [Holy Aura obligation and current sight check](experiments/composition-series/aura-blinded-rebuke-first-failure/README.md). A typed authoring function helps only if its result survives publication and execution.

## What does Shield need from admission?

In [the two-caster comparison](procedures.md#why-did-shield-block-a-different-spell-with-the-same-mechanics), the [authored trigger](../../../packages/surface/content/shield.dhall#L29) and [protection](../../../packages/surface/content/shield.dhall#L65) both name Magic Missile. The [actual tests](../../../.artifacts/bedr-authored-links/links.test.mts) distinguish three checks.

- **Existence.** Surface rejected Shield alone through the effect dependency. A dangling trigger alone passed that decoder. The profile rejected it. Keep the missing-effect refusal. The incomplete catalog was a cost question.
- **Role.** Renaming the pair consistently passed Surface but failed the [literal profile checks](../../../packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/triggered-armor-defense.ts#L343). Substituting Fire Bolt under the expected ID passed the Shield profile while failing the dart profile. This says nothing about acceptance of the entire catalog.
- **Equality during play.** The [in-memory candidate](../../../.artifacts/bedr-authored-links/candidate.mjs) required both references to resolve to the same supported dart definition. It carried that key through the offer and active protection. Repointing both to synthetic Spark made only Spark qualify. Removing either comparison independently broke that decision.

The owner suggested addressing behavior by hash or compressed value. Either could help publish shared data. Equal bodies would still collapse the two definitions in this test. A Dhall import can remove repeated spelling but cannot restore a discarded reference. The trial reused the [spell combining key](../../../packages/battle-runtime/src/procedure-execution/spell-combining-key.ts) projection. Generalize it only if combining effects and matching a named definition require the same equality. Two missing optional keys must never authorize protection.

The probe used a test index and changed modules in memory. It supports retaining the distinction. It did not compare the cost of admission with a later lookup given equivalent information. [#1810](https://github.com/dearlordylord/5e-quint/issues/1810) tracks production separately. Restore between casters and compare both decisions against independent Quint expectations before claiming parity.

## Could a programmer publish Echo?

The [Dhall](../../../.artifacts/bedr-authoring-level3/second.dhall) and [TypeScript](../../../.artifacts/bedr-authoring-level3/second.mts) versions compile to equivalent data. One researcher played both author roles. The second definition uses the same [adapter](../../../.artifacts/bedr-authoring-level3/core.mjs) and unchanged [ordered-hit Core](experiments/ordered-hit/core.ts). The adapter scopes choices, binds issued sources, schedules paid consequences and limits repeats. The fixture supplies grants, eligible targets and answers. Those costs belong in any comparison with production.

**Synthetic Echo.** At each hit choose a damage type. From X's four d6, optionally pay two before rolling for two saves after damage. Only a pair among X's remaining dice can allow a repeat.

| Hit | Decision and damage                                              | What follows                                                                 |
| --- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| P   | Choose Fire and pay two dice. Rolls of 3 and 3 deal 6.           | Strength succeeds, Dexterity fails. Only Blinded applies. The pair allows Q. |
| Q   | Choose Cold and decline payment. Rolls of 1, 2, 3 and 4 deal 10. | No saves. P's payment expired with that hit.                                 |

The [same run](../../../.artifacts/bedr-authoring-level3/check.mjs) separates mistakes that equal output from two compilers would miss.

- Nested Orb casts hit A, C, D, B. Orb keeps Fire, Cold, Cold, Fire. Elementals chooses Acid, Fire, Cold, Lightning. Moving Orb's choice inside a hit loses the question on a miss. With Orb faces 1, 2, 3 and Elementals faces 1, 1, reading the wrong pool adds an attack at B.
- Trip removes one Sneak Attack die. Damage of 23 leaves 17 of 40 HP before the save. On failure Prone precedes the damage response. Without the contribution there is no offer and damage is 15. Declining keeps three dice and deals 25. Charging two dice changes the first requested roll.

Both libraries rejected turn scope. TypeScript rejected `water` at the call. The Dhall library used Text and the decoder caught it later. A closed Dhall union could move that check earlier. The [Surface control](../../../.artifacts/bedr-authoring-level3/surface.mjs) accepted the original four Units and refused the added Orb `scope` and Cunning Strike `before`. A duplicate source passed alone but redirecting Trip failed the [exact dependency](../../../packages/surface/src/surface/schema-nonspell.ts#L1902). The [second-author branch](experiments/surface-second-author/README.md) had changed that schema.

**Open comparison.** The researcher recommends trying Dhall combinators first because the publication path exists. Typed TypeScript constructors offer editor feedback at the price of another trusted build path. Glue or a language with lexical bindings and macros could express scope, but a runtime script would have to expose possible Core calls for admission and retain bindings across pauses. No Glue execution or new language was selected. The stronger test is to publish Echo through the actual catalog and character grant, refuse a foreign source and compare the next hit after a retry with independent Quint MBT. A genuinely new point of intervention would still need Core work.

The [reference runner](../../../.artifacts/bedr-authored-links/run.sh) and [authoring runner](../../../.artifacts/bedr-authoring-level3/run.sh) use pnpm. The comparison on `7fc59f8a47` also reproduced at `a61ac41e65`. Neither exercises MCP, production MBT or installation of a user collection.

## What did the paid-hit adapter lose?

**Closed supporting experiment.** The [survey](../../../.artifacts/bedr-authoring-survey/README.md) asked which facts a caller needs. A separate [replay fixture](../../../.artifacts/bedr-authoring-resume/README.md) kept payment bound to the original hit while a nested attack consumed the target's Reaction. That checked a requirement. It did not show that writing a rule got cheaper.

The [counterexample](../../../.artifacts/bedr-adapter-branch/README.md) concerns a synthetic rule. After damage from the paid hit, the target has a Reaction and rolls a Dexterity save against DC 13. Only failure should spend that Reaction and ask how far to push. The adapter chose its entire list before the roll and discarded the result.

| Roll | Fixed list of save then push | Existing kernel's [onFail](experiments/rule-contract/kernel/kernel.ts#L345-L385) through a modified adapter |
| ---- | ---------------------------- | ----------------------------------------------------------------------------------------------------------- |
| 12   | Spend and ask                | Spend and ask                                                                                               |
| 13   | Spend and ask                | Keep the Reaction and stop                                                                                  |

The kernel already distinguished the outcomes. The modified adapter ran a second kernel instance that saw only this response and supplied the push price itself. It left ordering with other responses and the cost of the same change in production open. We removed both temporary execution paths. The two linked reports preserve the source and reproduction commands at `e271296b57`. This result concerns the boundary between a returned value and the author's next choice. It selects no adapter or execution architecture.
