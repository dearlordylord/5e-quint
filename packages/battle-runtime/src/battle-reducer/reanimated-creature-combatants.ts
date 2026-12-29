// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CREATURE_REANIMATION
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-creature-reanimation

import { Hp, Initiative, type MovementFeet } from "@dnd/shared/types";
import { Result } from "effect";

import type {
  BattleReanimatedCreatures,
  BattleState,
} from "../battle-state-execution.ts";
import {
  battleExecutionScopeInitialOrNextOrdinal,
  initiativeScore,
  type BattleProcedureExecutionRef,
  type CombatantId,
} from "../identity.ts";
import type { SpellCombiningKey } from "../procedure-execution/spell-combining-key.ts";
import { admittedBattleStatBlockCombatantMaxHp } from "../stat-block-combatant-execution-state.ts";
import { statBlockCombatantFromTemplate } from "../stat-block-combatant-template.ts";
import { battleWithCreature } from "./battle-with-creature.ts";
import { reanimatedCreatureTemplate } from "./reanimated-creatures.ts";
import { addBattleStatBlockCombatant } from "./stat-block-combatant-execution.ts";

type Reanimation = {
  readonly state: BattleState;
  readonly summonerId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly spellCombiningKey: SpellCombiningKey;
  readonly ordersWithinFeet: MovementFeet;
  readonly reanimated: BattleReanimatedCreatures;
};

/**
 * The battle once the spell has made its creatures. Each has an Initiative
 * count and a turn of its own, and Dodges until its summoner gives it orders.
 * Nothing of the spell ends its stay: one that drops to 0 Hit Points leaves a
 * body, and the summoner's death leaves it without orders (ASSUMPTIONS.md
 * A216).
 */
export function battleWithReanimatedCreatures(input: Reanimation): BattleState {
  return input.reanimated.creatures.reduce(
    (state, creature) =>
      withoutBody(
        battleWithReanimatedCreature(input, state, creature),
        creature,
      ),
    input.state,
  );
}

type ReanimatedCreature = BattleReanimatedCreatures["creatures"][number];

function battleWithReanimatedCreature(
  {
    summonerId,
    sourceProcedureRef,
    spellCombiningKey,
    ordersWithinFeet,
    reanimated,
  }: Reanimation,
  state: BattleState,
  { combatantId, formOrdinal, ammunitionStocks }: ReanimatedCreature,
): BattleState {
  const template = reanimatedCreatureTemplate(state, {
    summonerId,
    sourceProcedureRef,
    formOrdinal,
  });
  const admission = statBlockCombatantFromTemplate({
    battleId: state.battleId,
    combatantId,
    template,
    startingScopeOrdinal: battleExecutionScopeInitialOrNextOrdinal(
      state.executionScopeCursors.get(combatantId)?.nextScopeOrdinal,
    ),
  });
  const joined = addBattleStatBlockCombatant({
    state,
    combatant: {
      combatantId,
      initiative: initiativeScore(
        Initiative(
          rolledInitiative(reanimated, formOrdinal) +
            template.mechanics.initiativeModifier,
        ),
      ),
      admission,
      currentHp: admittedBattleStatBlockCombatantMaxHp(admission),
      tempHp: Hp(0),
      ammunitionStocks,
      reactionAvailable: true,
      summoning: {
        summonerId,
        sourceProcedureRef,
        formOrdinal,
        spellCombiningKey,
        departure: {
          atZeroHitPoints: false,
          whenSummonerDies: false,
          whenSummonedAgain: false,
        },
        command: { withinFeet: ordersWithinFeet, orders: "none" },
      },
    },
  });
  /* v8 ignore next 2 -- @preserve -- Internal invariant: the answer's check covers the new id and the ammunition, and the Stat Block was admitted before the battle. */
  if (Result.isFailure(joined))
    throw new Error("A reanimated creature is ready to join the battle.");
  return joined.success;
}

function rolledInitiative(
  { initiativeRolls }: BattleReanimatedCreatures,
  formOrdinal: ReanimatedCreature["formOrdinal"],
): number {
  const roll = initiativeRolls.find(
    (candidate) => candidate.formOrdinal === formOrdinal,
  );
  /* v8 ignore next 2 -- @preserve -- Internal invariant: the answer's check asks for a roll for each form among the creatures. */
  if (roll === undefined)
    throw new Error("Each form among the new creatures has its roll.");
  return roll.d20;
}

function withoutBody(
  state: BattleState,
  { remains }: ReanimatedCreature,
): BattleState {
  const dead =
    remains.kind === "combatantBody"
      ? state.combatants.get(remains.combatantId)
      : undefined;
  return dead === undefined
    ? state
    : battleWithCreature(state, { ...dead, bodyReanimated: true });
}
