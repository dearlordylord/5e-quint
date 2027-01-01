# Can the author use a save's result?

**The paid-hit adapter loses a distinction that BEDR already supports.** Keep the binding to the paid hit. For this case, let the existing kernel run the save and its consequences. A second table of Boolean facts about completed saves would duplicate that choice.

This compares two experiments at a940c962d1. Production effort remains unknown. The [production Cunning Strike schema](../../packages/surface/src/surface/schema-nonspell.ts#L1898-L1983) specifies particular options. It cannot stand in for the cost of implementing this synthetic rule across all production paths.

Run with Node 26.13.1, pnpm and dhall-to-json 1.7.12.

```sh
pnpm exec node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON .artifacts/bedr-adapter-branch/check.mjs
```

## Same payment, different roll

A pays one use on a hit against B. B declines Uncanny Dodge. After the paid hit deals 6 damage, if B has a Reaction, B makes a Dexterity save against DC 13. On failure B must spend its Reaction and choose a push of zero or five feet. The fixture chooses five. The comparison changes only the die from 12 to 13. The nested repeat inserts another attack for 4 damage between payment and the original damage. Only the outer hit should cause a save.

| [Author input](plans.dhall) | Adapter        | Push on 12 | Push on 13 |
| --------------------------- | -------------- | ---------- | ---------- |
| Save, then charge and push  | Original       | yes        | yes        |
| Save alone                  | Original       | no         | no         |
| Push on failure             | Extended       | yes        | no         |
| Push on success             | Same extension | no         | yes        |

The [original loop](../bedr-authoring-resume/trial.mjs#L121-L164) chooses the whole list before the save and discards the return value. Both rolls therefore select the same list. This limits that adapter even though the [kernel](../../docs/design/battle-execution/experiments/rule-contract/kernel/kernel.ts#L345-L385) already separates failed and successful saves.

The [bridge](bridge.mjs) adds one dispatch case to an in-memory copy of the original adapter. The [new handler](respond.mjs) sends the current damage event to a second kernel instance that sees just the selected response. The kernel evaluates the authored save branches. Switching the consequence from failure to success then changes only Dhall data. The [driver](check.mjs) checks the question, payer, final position, damage and one save in each run. It serializes the accepted answers between steps in the same process.

## Who decided the price?

The original reactionPush always charges the target. The first bridge also charged every push. Yet a standalone kernel push leaves an unused Reaction available. We exposed a choice between free and targetReaction in the experimental plan. The price check keeps A's payment fixed and removes the availability guard deliberately.

| Price           | B declines Dodge           | B spends its Reaction on Dodge |
| --------------- | -------------------------- | ------------------------------ |
| Target Reaction | Spent before push question | Refused at charge              |
| Free            | Available at push question | Push question still opens      |

The refusal is a negative control. The experimental format admits a plan that can request an unavailable payment. The standalone kernel case isolates the price of a push and omits A's payment. It is not an alternative implementation of the whole rule.

**Limits.** The wrapper still owns the hit trigger, the single pending payment, the one-target assumption, dispatch after damage and how to charge for a push. The price applies to every push in this response. The extra fields bypass Surface. The isolated kernel view excludes other responses and refuses deferred work. Before adopting this design, test whether a second response can participate in the same ordering decision without running an event twice. No production files changed.
