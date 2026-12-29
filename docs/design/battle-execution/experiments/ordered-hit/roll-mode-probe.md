# Can Faerie Fire and Poisoned contribute to the same attack roll?

An affected target that the attacker can see grants Advantage from Faerie Fire. The Poisoned attacker has Disadvantage. The ordered-hit fixture supplies these facts directly and registers one callback per circumstance. It needs a normal attack question that accepts one d20 in either order. Both rules independently apply before the roll, so their registration order has no game meaning.

- “Attack rolls against an affected creature or object have Advantage if the attacker can see it.” [SRD 5.2.1, Faerie Fire](../../../../../.references/srd-5.2.1/spells.md#L2224)
- “You have Disadvantage on attack rolls and ability checks.” [SRD 5.2.1, Poisoned](../../../../../.references/srd-5.2.1/rules-glossary.md#L1173)
- “If circumstances cause a roll to have both Advantage and Disadvantage, the roll has neither of them, and you roll one d20.” [SRD 5.2.1, D20 Tests](../../../../../.references/srd-5.2.1/playing-the-game.md#L409)

The two callbacks in the probe return absolute modes, the closest operation the current fixture offers. The experiment tests the limit of encoding independent sources through that operation. It leaves the selection of an affected target, the sight observation, and the application of Poisoned outside the probe. AC 20 and a +0 modifier keep every supplied die result a miss, so the first question and acceptance of its answer determine the result.

## Frozen expectation

| Registered circumstances | First question               | Answer  |
| ------------------------ | ---------------------------- | ------- |
| Neither                  | `shot attack`                | `[8]`   |
| Faerie Fire              | `shot attack (advantage)`    | `[8,9]` |
| Poisoned                 | `shot attack (disadvantage)` | `[8,9]` |
| Faerie Fire, Poisoned    | `shot attack`                | `[8]`   |
| Poisoned, Faerie Fire    | `shot attack`                | `[8]`   |

This tests one interaction in two registration orders and three controls at depth one. Faerie Fire first appears at Bard level 1, weight 100. Poisoned has no level pinned in this probe, weight `null`. Wish and upgrades are outside the sample. [Bard level 1 slots and spellcasting](../../../../../.references/srd-5.2.1/classes.md#L469), [Faerie Fire spell level](../../../../../.references/srd-5.2.1/spells.md#L2215)

## Where can the two circumstances meet?

1. **Keep an absolute override, with projection outside the hook.** A roll owner collects the independent sources and supplies `Attack.rollMode` after cancellation. A separate absolute choice can still replace that mode. This fits a fixture that already knows all circumstances. It requires changing or extending the projection to incorporate a new source and passing eligibility facts beside the projected mode. In this fixture, `undefined` already means normal and cannot distinguish no sources from cancellation or an accepted forfeit.
2. **Give the attack owner contributions and a distinct forfeit.** For discussion, a rule could supply `rollSources?(attack): Procedure<readonly { source: Source; mode: "advantage" | "disadvantage" }[]>`. The owner composes all sources and offers any eligible choice. A separate choice could return `{ kind: "forgoAdvantage"; damage?: DamageRule }` once admitted, with decline represented explicitly. It applies only to that roll. The owner projects the mode once for the question. The next author would add a source with its own applicability predicate and test it with an opposing source. The existing [Runtime collector](../../../../../packages/battle-runtime/src/battle-reducer/attack-roll-mode-collector.ts) already preserves a source per contribution and derives a mode with the [D20 circumstance algebra](../../../../../packages/battle-runtime/src/d20-test-circumstance.ts#L233). Reuse that cancellation rule if pursuing this shape.

I recommend trying the second shape in the fixture if the design is reviewed for implementation. A distinguishing check would preserve the current Brutal Strike decline and forfeit controls while adding both registration orders and a canceled Reckless Attack plus Poisoned case. A grant or a missing return value must never stand in for an accepted forfeiture.

The Reckless Attack choice is made on the first attack roll of the Barbarian's turn. It grants Strength attack rolls Advantage and grants Advantage on incoming attacks until the start of the Barbarian's next turn. Brutal Strike requires using Reckless Attack and selects one Strength attack roll on the Barbarian's turn, which must not have Disadvantage. The player forgoes **any** Advantage on that roll. These rules keep the ongoing Reckless Attack effect and its incoming risk in place. Throwing away only the Reckless Attack source would let a second source such as Faerie Fire leave the chosen roll at Advantage. The current [fixture rule](rules.ts#L30) assumes Reckless Attack and eligibility are already supplied, returns absolute Advantage on decline and omits the mode on acceptance. The [Runtime decision and admission](../../../../../packages/battle-runtime/src/battle-reducer/brutal-strike-attack-roll.ts) check matching Strength and own-turn attack facts, use availability and a Reckless Attack activation or active occurrence with an eligible Advantage roll. Its admission requires Advantage before the forfeit and a normal die roll after it. [Reckless Attack](../../../../../.references/srd-5.2.1/classes.md#L272), [Brutal Strike](../../../../../.references/srd-5.2.1/classes.md#L306)

## Reproduction

Base `e194f9ba66b8a85cd4a5cf426adb138cf8cb11c4`, Node `v24.20.0`, pnpm `10.29.3`. Run from the checkout root.

```sh
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm exec tsx docs/design/battle-execution/experiments/ordered-hit/roll-mode-probe.ts
```

The [probe](roll-mode-probe.ts) exercises fixture [`resolveAttack`](core.ts#L328), which selects the roll mode before delegating to [shared `resolveOrderedHit`](../../../../../packages/battle-runtime/src/ordered-hit.ts#L34). The shared procedure calls the supplied roll operation and interprets the resulting hit. This experiment concerns composition of roll sources in the fixture adapter and has no production Runtime, restoration, Quint MBT, MCP, or authored build coverage.

## Observed first question

The single locked execution at diagnostic revision `60fdde0b448769b4df556de05f5826363b4fb534` acquired the broad lock at 17:10:18 UTC on 2026-12-29. The three controls accepted their scripted dice. The two mixed registrations both diverged at the first question, using the last callback's absolute mode. They both rejected the one-die answer. The diagnostic exited 1 with two divergences. The raw dialogue output was:

```jsonl
{"scene":"Neither","dice":[8],"expectedQuestion":"shot attack","firstQuestion":"shot attack","answerAccepted":true,"matches":true}
{"scene":"Faerie Fire","dice":[8,9],"expectedQuestion":"shot attack (advantage)","firstQuestion":"shot attack (advantage)","answerAccepted":true,"matches":true}
{"scene":"Poisoned","dice":[8,9],"expectedQuestion":"shot attack (disadvantage)","firstQuestion":"shot attack (disadvantage)","answerAccepted":true,"matches":true}
{"scene":"Faerie Fire then Poisoned","dice":[8],"expectedQuestion":"shot attack","firstQuestion":"shot attack (disadvantage)","answerAccepted":false,"refusal":"Invalid fixture answer: shot attack (disadvantage)","matches":false}
{"scene":"Poisoned then Faerie Fire","dice":[8],"expectedQuestion":"shot attack","firstQuestion":"shot attack (advantage)","answerAccepted":false,"refusal":"Invalid fixture answer: shot attack (advantage)","matches":false}
```

SHA-256 of the run inputs:

| File                                         | SHA-256                                                            |
| -------------------------------------------- | ------------------------------------------------------------------ |
| `roll-mode-probe.ts`                         | `40775b1dd89f2ba5972c4181eed44efe6e8ff48ddef86b7e3054e763af8c09af` |
| `core.ts`                                    | `1be240783bc4d2321cc214e1e2982e79b667672d22a744ab45ad3dcca102db48` |
| `packages/battle-runtime/src/ordered-hit.ts` | `9fe32b9d44a606ef0c0e86c814a4b0eb24c478ef48c8ee772e561277ebb37906` |

Two earlier wrapper invocations exited 125 before the fixture ran, first for missing owner identity and then because piping the owner function let its parent exit. The command above retains the shell as direct parent. The fixture ran once.

The smallest observed counterexample is one attack and two applicable sources. Each callback can supply an absolute answer to “what mode should this roll use?” Neither has a way to submit an independent grant through this contract. The order dependence shows the resulting expressivity limit. A design choice and the proposed Brutal Strike controls are pending review.
