// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CREATURE_SUMMONING
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-creature-summoning

import { Hp } from "@dnd/shared/types";
import { Result } from "effect";

import type {
  BattleCreatureState,
  BattleCreatureSummoning,
  BattleState,
} from "../battle-state-execution.ts";
import {
  battleExecutionScopeInitialOrNextOrdinal,
  type CombatantId,
} from "../identity.ts";
import { admittedBattleStatBlockCombatantMaxHp } from "../stat-block-combatant-execution-state.ts";
import {
  statBlockCombatantFromTemplate,
  type StatBlockCombatantTemplate,
} from "../stat-block-combatant-template.ts";
import { removeCombatantsFromBattle } from "./combatant-removal.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import { addBattleStatBlockCombatant } from "./stat-block-combatant-execution.ts";
import {
  creaturesReplacedBySummoning,
  summonedCreatureIsLeaving,
} from "./summoned-creatures.ts";

/**
 * The battle as a spell brings a creature into it, in place of those the
 * casting replaces. The creature joins the battle whole, on its summoner's
 * Initiative count and with its turn directly after the summoner's
 * (ASSUMPTIONS.md A211).
 */
export function battleWithSummonedCreature({
  state,
  summoner,
  combatantId,
  template,
  summoning,
}: {
  readonly state: BattleState;
  readonly summoner: BattleCreatureState;
  readonly combatantId: CombatantId;
  readonly template: StatBlockCombatantTemplate;
  readonly summoning: Omit<BattleCreatureSummoning, "summonerId">;
}): BattleState {
  const { departure, spellCombiningKey } = summoning;
  const summonerId = summoner.combatantId;
  const replacedIds = departure.whenSummonedAgain
    ? creaturesReplacedBySummoning(state, summonerId, spellCombiningKey)
    : [];
  const joined = Result.flatMap(
    removeCombatantsFromBattle({ state, combatantIds: replacedIds }),
    (cleared) => {
      const admission = statBlockCombatantFromTemplate({
        battleId: cleared.battleId,
        combatantId,
        template,
        startingScopeOrdinal: battleExecutionScopeInitialOrNextOrdinal(
          cleared.executionScopeCursors.get(combatantId)?.nextScopeOrdinal,
        ),
      });
      return addBattleStatBlockCombatant({
        state: cleared,
        combatant: {
          combatantId,
          initiative: summoner.initiative,
          directlyAfter: summonerId,
          admission,
          currentHp: admittedBattleStatBlockCombatantMaxHp(admission),
          tempHp: Hp(0),
          ammunitionStocks: [],
          reactionAvailable: true,
          summoning: { ...summoning, summonerId },
        },
      });
    },
  );
  /* v8 ignore next 2 -- @preserve -- Internal invariant: the summoner stays in the battle, the spell checked that the id is free, and its Stat Blocks need no ammunition. */
  if (Result.isFailure(joined))
    throw new Error("A summoned creature is ready to join the battle.");
  return joined.success;
}

/**
 * The battle without the summoned creatures whose stay has ended. When nobody
 * is left to take a turn the order stands still, and so does a creature whose
 * turn it is.
 */
export function battleWithoutLeavingSummonedCreatures(
  state: BattleState,
): BattleState {
  const leaving = [...state.combatants.values()].flatMap((creature) =>
    summonedCreatureIsLeaving(state, creature) ? [creature.combatantId] : [],
  );
  if (leaving.length === 0 || leaving.includes(currentActorId(state))) {
    return state;
  }
  return Result.getOrElse(
    removeCombatantsFromBattle({ state, combatantIds: leaving }),
    () => state,
  );
}
