// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.MULTIPLE_HEADS BATTLE.STAT_BLOCK.OPPORTUNITY_ATTACK_REACTION_PER_HEAD

import { NonNegativeInteger } from "@dnd/shared/types";
import type { DamageType } from "@dnd/surface/surface/types";

import type { StatBlockTraitMultipleHeads } from "../battle-action-options.ts";
import type {
  BattleCreatureState,
  StatBlockBattleCreatureState,
} from "../battle-state-execution.ts";
import {
  statBlockExecutionWithMultipleHeads,
  type StatBlockMultipleHeadsState,
} from "../stat-block-execution-state.ts";

/**
 * SRD 5.2.1 monsters-A-Z.md, "Hydra", Multiple Heads and Reactive Heads
 * (ASSUMPTIONS.md A157 records the readings).
 */
type CreatureWithHeads = {
  readonly creature: StatBlockBattleCreatureState;
  readonly trait: StatBlockTraitMultipleHeads;
  readonly heads: StatBlockMultipleHeadsState;
};

function creatureWithHeads(
  creature: BattleCreatureState,
): CreatureWithHeads | null {
  const { origin } = creature;
  if (origin.kind !== "statBlock") return null;
  const trait = origin.mechanics.multipleHeads;
  const heads = origin.execution.multipleHeads;
  return trait === undefined || heads === undefined
    ? null
    : { creature: { ...creature, origin }, trait, heads };
}

function withHeads(
  creature: StatBlockBattleCreatureState,
  heads: StatBlockMultipleHeadsState,
): StatBlockBattleCreatureState {
  return {
    ...creature,
    origin: {
      ...creature.origin,
      execution: statBlockExecutionWithMultipleHeads(
        creature.origin.execution,
        heads,
      ),
    },
  };
}

/**
 * The creature's heads after it takes damage: one dies when the turn's damage
 * reaches what a head can take, at most one a turn, and damage of the type
 * that keeps heads from growing is noted until its turn ends.
 */
export function creatureHeadsAfterDamage(
  creature: BattleCreatureState,
  damage: {
    readonly damageAmount: number;
    readonly damageTypes: readonly DamageType[];
  },
): {
  readonly creature: BattleCreatureState;
  readonly allHeadsDied: boolean;
} {
  const headed = creatureWithHeads(creature);
  const amount = Math.max(0, Math.floor(damage.damageAmount));
  if (headed === null || amount === 0 || headed.heads.livingHeads === 0) {
    return { creature, allHeadsDied: false };
  }
  const { trait, heads } = headed;
  const damageTakenThisTurn = heads.damageTakenThisTurn + amount;
  const headDies =
    heads.damageTakenThisTurn < trait.headDiesAtDamageInTurn &&
    damageTakenThisTurn >= trait.headDiesAtDamageInTurn;
  const died = headDies ? 1 : 0;
  const livingHeads = NonNegativeInteger(heads.livingHeads - died);
  return {
    creature: withHeads(headed.creature, {
      ...heads,
      livingHeads,
      headsDiedSinceLastTurn: NonNegativeInteger(
        heads.headsDiedSinceLastTurn + died,
      ),
      damageTakenThisTurn: NonNegativeInteger(damageTakenThisTurn),
      growthPrevented:
        heads.growthPrevented ||
        damage.damageTypes.includes(trait.growthPreventedByDamageType),
    }),
    allHeadsDied: livingHeads === 0,
  };
}

/**
 * The creature at the end of its own turn: heads grown for those that died
 * since its last turn, unless the damage that prevents it was taken, and
 * everything counted "since its last turn" counted anew.
 */
export function creatureHeadsAfterOwnTurn(creature: BattleCreatureState): {
  readonly creature: BattleCreatureState;
  /** What growing heads regains, 0 when none grew. */
  readonly hitPointsRegained: number;
} {
  const headed = creatureWithHeads(creature);
  if (headed === null || headed.heads.livingHeads === 0) {
    return { creature, hitPointsRegained: 0 };
  }
  const { trait, heads } = headed;
  const headsGrown = heads.growthPrevented
    ? 0
    : heads.headsDiedSinceLastTurn * trait.headsGrownPerDeadHead;
  return {
    creature: withHeads(headed.creature, {
      ...heads,
      livingHeads: NonNegativeInteger(heads.livingHeads + headsGrown),
      headsDiedSinceLastTurn: NonNegativeInteger(0),
      growthPrevented: false,
    }),
    hitPointsRegained: headsGrown === 0 ? 0 : trait.hitPointsRegainedOnGrowth,
  };
}

/**
 * The creature returned to life: one that died with its last head has that head
 * again, which no longer counts as died (ASSUMPTIONS.md A157).
 */
export function creatureHeadsAfterRevival(
  creature: BattleCreatureState,
): BattleCreatureState {
  const headed = creatureWithHeads(creature);
  return headed === null || headed.heads.livingHeads > 0
    ? creature
    : withHeads(headed.creature, {
        ...headed.heads,
        livingHeads: NonNegativeInteger(1),
        headsDiedSinceLastTurn: NonNegativeInteger(
          Math.max(0, headed.heads.headsDiedSinceLastTurn - 1),
        ),
      });
}

/**
 * The creature as any turn starts: the damage of "a single turn" is counted
 * anew, and at the start of its own turn it has its extra Reactions again.
 */
export function creatureHeadsAtTurnStart(
  creature: BattleCreatureState,
  isItsTurn: boolean,
): BattleCreatureState {
  const headed = creatureWithHeads(creature);
  return headed === null
    ? creature
    : withHeads(headed.creature, {
        ...headed.heads,
        damageTakenThisTurn: NonNegativeInteger(0),
        ...(isItsTurn
          ? { opportunityAttackReactionsSpent: NonNegativeInteger(0) }
          : {}),
      });
}

/** Whether a head beyond the first still has its Reaction for Opportunity Attacks. */
export function hasOpportunityAttackReactionOfAHead(
  creature: BattleCreatureState,
): boolean {
  const headed = creatureWithHeads(creature);
  return (
    headed !== null &&
    headed.creature.origin.mechanics.opportunityAttackReactionPerExtraHead &&
    headed.heads.livingHeads - 1 > headed.heads.opportunityAttackReactionsSpent
  );
}

/**
 * The creature after it pays for an Opportunity Attack: a head's extra
 * Reaction, which has no other use, before its ordinary one.
 */
export function creatureAfterOpportunityAttackReaction(
  creature: BattleCreatureState,
): BattleCreatureState {
  const headed = creatureWithHeads(creature);
  return headed === null || !hasOpportunityAttackReactionOfAHead(creature)
    ? { ...creature, reactionAvailable: false }
    : withHeads(headed.creature, {
        ...headed.heads,
        opportunityAttackReactionsSpent: NonNegativeInteger(
          headed.heads.opportunityAttackReactionsSpent + 1,
        ),
      });
}
