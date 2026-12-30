// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CREATURE_SUMMONING
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-creature-summoning

import { Hp, Initiative, type D20Roll } from "@dnd/shared/types";
import { Result } from "effect";

import type {
  BattleCreatureState,
  BattleCreatureSummoning,
  BattleState,
} from "../battle-state-execution.ts";
import {
  battleExecutionScopeInitialOrNextOrdinal,
  initiativeScore,
  type CombatantId,
  type InitiativeScore,
} from "../identity.ts";
import { admittedBattleStatBlockCombatantMaxHp } from "../stat-block-combatant-execution-state.ts";
import {
  statBlockCombatantFromTemplate,
  type StatBlockCombatantTemplate,
} from "../stat-block-combatant-template.ts";
import { removeCombatantsFromBattle } from "./combatant-removal.ts";
import { addBattleStatBlockCombatant } from "./stat-block-combatant-execution.ts";
import { creaturesReplacedBySummoning } from "./summoned-creatures.ts";

type JoiningCombatant = Parameters<
  typeof addBattleStatBlockCombatant
>[0]["combatant"];

/** The count of a creature that rolls its Initiative as it joins the battle. */
export function joiningInitiative(
  d20: D20Roll,
  { mechanics }: StatBlockCombatantTemplate,
): InitiativeScore {
  return initiativeScore(Initiative(d20 + mechanics.initiativeModifier));
}

/** The battle once a creature that a spell brings or makes joins it whole. */
export function battleWithSpellCreature({
  state,
  template,
  ...combatant
}: Pick<
  JoiningCombatant,
  "combatantId" | "initiative" | "directlyAfter" | "ammunitionStocks"
> & {
  readonly state: BattleState;
  readonly template: StatBlockCombatantTemplate;
  readonly summoning: BattleCreatureSummoning;
}): ReturnType<typeof addBattleStatBlockCombatant> {
  const { combatantId } = combatant;
  const admission = statBlockCombatantFromTemplate({
    battleId: state.battleId,
    combatantId,
    template,
    startingScopeOrdinal: battleExecutionScopeInitialOrNextOrdinal(
      state.executionScopeCursors.get(combatantId)?.nextScopeOrdinal,
    ),
  });
  return addBattleStatBlockCombatant({
    state,
    combatant: {
      ...combatant,
      admission,
      currentHp: admittedBattleStatBlockCombatantMaxHp(admission),
      tempHp: Hp(0),
      reactionAvailable: true,
    },
  });
}

/**
 * The battle as a spell brings a creature into it, in place of those the
 * casting replaces. The creature joins the battle whole. Without a count of its
 * own it is on its summoner's, with its turn directly after the summoner's
 * (ASSUMPTIONS.md A215).
 */
export function battleWithSummonedCreature({
  state,
  summoner,
  combatantId,
  template,
  ownInitiative,
  summoning,
}: {
  readonly state: BattleState;
  readonly summoner: BattleCreatureState;
  readonly ownInitiative: InitiativeScore | undefined;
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
    (cleared) =>
      battleWithSpellCreature({
        state: cleared,
        combatantId,
        template,
        ...(ownInitiative === undefined
          ? { initiative: summoner.initiative, directlyAfter: summonerId }
          : { initiative: ownInitiative }),
        ammunitionStocks: [],
        summoning: { ...summoning, summonerId },
      }),
  );
  /* v8 ignore next 2 -- @preserve -- Internal invariant: the summoner stays in the battle, the spell checked that the id is free, and its Stat Blocks need no ammunition. */
  if (Result.isFailure(joined))
    throw new Error("A summoned creature is ready to join the battle.");
  return joined.success;
}
