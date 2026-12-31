# Healing another creature and surviving a fall

Two fixture sets verify the HP and resource consequences of a saved Reaction
and of targeting another creature with a slotted healing spell. They use
the same `heal` operation observed in earlier compositions. The earlier fall
fixture varies HP before the fall. This fixture varies damage through a
Reaction while the starting HP stays fixed.

## Life Cleric healing

Expectations come from Cure Wounds, Disciple of Life, and Blessed Healer. A
level 6 Life Cleric with Wisdom +2 casts Cure Wounds at level 1. The dice
`[3,2]` and Wisdom give 7, plus 3 from Disciple of Life. The caster and ally
have maximums of 24 HP, so this example exercises no healing cap. Targeting
the ally restores 10 HP to the ally and triggers 3 HP of Blessed Healer for
the Cleric. Targeting the Cleric restores 10 HP to the Cleric and leaves
the ally alone. Either target costs the same level-1 slot. The fixture
supplies touch and admission to cast.
[Cure Wounds](../../../../../../.references/srd-5.2.1/spells.md#L1592) ·
[Disciple of Life](../../../../../../.references/srd-5.2.1/classes.md#L2966) ·
[Blessed Healer](../../../../../../.references/srd-5.2.1/classes.md#L3007) ·
[Healing cap](../../../../../../.references/srd-5.2.1/playing-the-game.md#L1207)

The script observes a target question, then a two-die healing question with
the slot already spent. The ally choice brings the ally from 6 to 16 HP and
the Cleric from 5 to 8 HP. The self choice brings the Cleric from 5 to 15 HP
and keeps the ally at 6 HP. The mutant that skipped the follow-up heal
failed the first ally execution with `Blessed Healer: 0 !== 3`.

## Slow Fall and later Cure Wounds

A level 4 Monk has 12/12 HP and a Reaction and falls 60 supplied feet.
Falling rolls 6d6, with six fives for 30 damage. Slow Fall can spend the
Reaction to reduce fall damage by 20. Acceptance therefore leaves a living
Prone Monk at 2 HP. A different Cleric with Wisdom +2 and an available
level-1 slot can then cast Cure Wounds for 7 HP. Declining Slow Fall leaves
18 damage after the Monk reaches 0 HP, exceeding the 12 HP maximum for
Massive Damage. The later cast is omitted in this branch.
[Falling](../../../../../../.references/srd-5.2.1/rules-glossary.md#L798) ·
[Slow Fall](../../../../../../.references/srd-5.2.1/classes.md#L5192) ·
[Massive Damage](../../../../../../.references/srd-5.2.1/playing-the-game.md#L1221)

Both executions ask the Reaction question before the fall dice. Accepting
spends the Reaction and records 10 damage and 10 HP loss. The following
healing question observes the Prone Monk at 2 HP and a spent slot. Healing
brings the Monk to 9 HP. Declining keeps the Reaction and records 30 damage
and 12 HP loss, with the Monk dead and the slot available. The mutant that
dropped the reduction kept the Reaction cost and failed at the damage
receipt with `30 !== 10`, before asking for later healing dice.

## Coverage and reproduction

The source ran at `92dec2f0f651bffe43e480a6ec4aeab4acaa82f7`, with parent
`0ebf0f487586d9428a5d1531867e7c6f15c5e60b`. One Node 24.22.3, pnpm 10.29.3
offload invocation acquired the broad lock inside the execution host. Both
causal controls exited 1, the restored baseline exited 0, and the offload
wrapper exited 0. The restored fixture SHA-256 is
`2bfa7ad7eea1d5558624e0c42774ff3d4a5f71a13cbcd4e5846035e733bfc24e`.
Core's hash matched before and after. The [raw server output](offload.log), [locked runner](run-locked.sh),
[exact tested source](source.ts.txt) and [independent review](independent-review.md)
are archived here.

```sh
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm exec tsx docs/design/battle-execution/experiments/composition-series/healing-and-slow-fall.ts
```

The controls run the same entry point with argument `life` after replacing
the conditional Blessed Healer `heal` with zero, and with argument
`slow-fall` after removing the subtraction of `reduction` from fall damage.
Each temporary edit is restored before the next execution.

The fixture calls shared `ask`, `roll`, `read`, `update`, `heal` and
`applyDamage`. The admitted casts, choices, feature formulas, follow-up
healing, and falling Prone write are orchestrated in the fixture. The falling
branch has one local Reaction question within the fall. Blessed Healer runs
without a nested question. Both have zero shared interruption depth. The
fixture observes boolean slot and Reaction availability through their use.
The evidence is scoped to these fixture primitives and supplied facts.

Count two configured sets and four passing variants. Healing's first
appearance levels 1, 3, 6 give an average weight of 91.40. The fall set's
levels 1, 4, 1 give 96.32, counting the general Falling hazard as available at
level 1. Each component uses `100 − 70 × (level − 1) / 19`. There are no
upgrades or Wish. The mutants are causal controls and add no configured sets.
