# Can the author use a save's result?

**Closed.** The adapter discarded a save result that the existing BEDR kernel could already use. The experiment isolated the loss. We retired the adapter and its second kernel instance. The comparison did not establish lower implementation cost.

This compares two experiments at a940c962d1. Production effort remains unknown. The [production Cunning Strike schema](https://github.com/dearlordylord/5e-quint/blob/e271296b57956c572f125e5803b55a0d9bd3c6e9/packages/surface/src/surface/schema-nonspell.ts#L1898-L1983) specifies particular options. It cannot stand in for the cost of implementing this synthetic rule across all production paths.

To reproduce the archived experiment, run from the repository root with installed dependencies, Node 26.13.1, pnpm and dhall-to-json 1.7.12. The temporary directory stays under the repository so Node can resolve dependencies.

```sh
scratch=$(mktemp -d "$PWD/.artifacts/replay.XXXXXX")
git archive e271296b57 .artifacts/bedr-adapter-branch .artifacts/bedr-authoring-resume .artifacts/bedr-authoring-survey docs/design/battle-execution/experiments/rule-contract | tar -x -C "$scratch"
pnpm exec node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON "$scratch/.artifacts/bedr-adapter-branch/check.mjs"
```

## Same payment, different roll

A pays one use on a hit against B. B declines Uncanny Dodge. After the paid hit deals 6 damage, if B has a Reaction, B makes a Dexterity save against DC 13. On failure B must spend its Reaction and choose a push of zero or five feet. The fixture chooses five. The comparison changes only the die from 12 to 13. The nested repeat inserts another attack for 4 damage between payment and the original damage. Only the outer hit should cause a save.

| [Author input](https://github.com/dearlordylord/5e-quint/blob/e271296b57956c572f125e5803b55a0d9bd3c6e9/.artifacts/bedr-adapter-branch/plans.dhall) | Adapter        | Push on 12 | Push on 13 |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ---------- | ---------- |
| Save, then charge and push                                                                                                                         | Original       | yes        | yes        |
| Save alone                                                                                                                                         | Original       | no         | no         |
| Push on failure                                                                                                                                    | Extended       | yes        | no         |
| Push on success                                                                                                                                    | Same extension | no         | yes        |

The [original loop](https://github.com/dearlordylord/5e-quint/blob/e271296b57956c572f125e5803b55a0d9bd3c6e9/.artifacts/bedr-authoring-resume/trial.mjs#L121-L164) chooses the whole list before the save and discards the return value. Both rolls therefore select the same list. This limits that adapter even though the [kernel](https://github.com/dearlordylord/5e-quint/blob/e271296b57956c572f125e5803b55a0d9bd3c6e9/docs/design/battle-execution/experiments/rule-contract/kernel/kernel.ts#L345-L385) already separates failed and successful saves.

The [bridge](https://github.com/dearlordylord/5e-quint/blob/e271296b57956c572f125e5803b55a0d9bd3c6e9/.artifacts/bedr-adapter-branch/bridge.mjs) adds one dispatch case to an in-memory copy of the original adapter. The [new handler](https://github.com/dearlordylord/5e-quint/blob/e271296b57956c572f125e5803b55a0d9bd3c6e9/.artifacts/bedr-adapter-branch/respond.mjs) sends the current damage event to a second kernel instance that sees just the selected response. The kernel evaluates the authored save branches. Switching the consequence from failure to success then changes only Dhall data. The [driver](https://github.com/dearlordylord/5e-quint/blob/e271296b57956c572f125e5803b55a0d9bd3c6e9/.artifacts/bedr-adapter-branch/check.mjs) checks the question, payer, final position, damage and one save in each run. It serializes the accepted answers between steps in the same process.

## Who decided the price?

The original reactionPush always charges the target. The first bridge also charged every push. Yet a standalone kernel push leaves an unused Reaction available. We exposed a choice between free and targetReaction in the experimental plan. The price check keeps A's payment fixed and removes the availability guard deliberately.

| Price           | B declines Dodge           | B spends its Reaction on Dodge |
| --------------- | -------------------------- | ------------------------------ |
| Target Reaction | Spent before push question | Refused at charge              |
| Free            | Available at push question | Push question still opens      |

The refusal is a negative control. The experimental format admits a plan that can request an unavailable payment. The standalone kernel case isolates the price of a push and omits A's payment. It is not an alternative implementation of the whole rule.

**Limits.** The wrapper still owns the hit trigger, the single pending payment, the one-target assumption, dispatch after damage and how to charge for a push. The price applies to every push in this response. The extra fields bypass Surface. The isolated kernel view excludes other responses and refuses deferred work. The trial left ordering with a second response untested. No production files changed.
