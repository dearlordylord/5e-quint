// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SUMMONER_HEALING_LINK
//
// Which summoned creature shares the Hit Points that spells restore to its
// summoner, and how many wait to be shared (ASSUMPTIONS.md A214).
import { Hp, type MovementFeet } from "@dnd/shared/types";

import type {
  BattleCreatureState,
  BattleCreatureSummoning,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import type { CombatantConditionsBattle } from "./combatant-conditions.ts";
import { combatantsReachableBy } from "./enclosing-barrier.ts";

export type HealingLink = {
  readonly summoner: BattleCreatureState;
  readonly creature: BattleCreatureState;
  readonly summoning: BattleCreatureSummoning;
  readonly rangeFeet: MovementFeet;
};

/**
 * The creature that shares what spells restore to this one, if there is any.
 * Nothing passes a barrier around either of the two (ASSUMPTIONS.md A175).
 */
export function healingLinkOf(
  battle: Pick<BattleState, "combatants">,
  summonerId: CombatantId,
): HealingLink | undefined {
  const reachable = combatantsReachableBy(battle, summonerId);
  const summoner = reachable.find(
    ({ combatantId }) => combatantId === summonerId,
  );
  if (summoner === undefined) return undefined;
  for (const creature of reachable) {
    const { origin, summoning } = creature;
    const rangeFeet =
      origin.kind === "statBlock"
        ? origin.mechanics.summonerHealingLinkRangeFeet
        : undefined;
    if (summoning?.summonerId === summonerId && rangeFeet !== undefined)
      return { summoner, creature, summoning, rangeFeet };
  }
  return undefined;
}

/**
 * The creature with what a spell just restored to it kept for the one that
 * shares it: only Hit Points up to its maximum ("you regain 6 Hit Points, not
 * 8", playing-the-game.md, "Healing"). No cantrip restores Hit Points.
 */
export function creatureWithSpellHitPointsToShare(
  battle: CombatantConditionsBattle,
  before: BattleCreatureState,
  healed: BattleCreatureState,
): BattleCreatureState {
  const regained = Number(healed.hp) - Number(before.hp);
  return regained > 0 && healingLinkOf(battle, healed.combatantId) !== undefined
    ? {
        ...healed,
        spellHitPointsToShare: Hp(
          regained + Number(before.spellHitPointsToShare ?? 0),
        ),
      }
    : healed;
}
