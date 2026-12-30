// Who can be given first aid, and the check it takes.
//
// SRD 5.2.1 playing-the-game.md, "Stabilizing a Character": "You can take the Help
// action to try to stabilize a creature with 0 Hit Points, which requires a
// successful DC 10 Wisdom (Medicine) check." "Knocking Out a Creature": "The
// condition ends early if the creature regains any Hit Points or if someone takes
// an action to administer first aid to it, making a successful DC 10 Wisdom
// (Medicine) check."
//
// Both are one act with one check, paid as Help. Neither passage says how near the
// helper must be. First aid is given by hand, so the table's answer carries that
// the helper is within 5 feet, as for stanching a wound (ASSUMPTIONS A124).
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import { removeCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { difficultyClass } from "@dnd/shared/types";
import type {
  BattleActDiscoveryCandidate,
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { battleCreatureStateWithoutKnockOut } from "./creature-hit-point-state.ts";
import { combatantCanTakeActions } from "./creature-state-execution.ts";
import { startTurnDeathSavingThrowRequired } from "./damage-apply.ts";
import { helpParticipantChoices } from "./help-attack.ts";
import { skillCheck, type BattleSkillCheck } from "./hole-helpers.ts";

export const TENDING_DC = difficultyClass(10);

/** What a successful check does for the creature, and the creature after it. */
export type Tending = {
  readonly result: "stabilized" | "awake";
  readonly creature: BattleCreatureState;
};

/** The first aid a creature needs: only a dying or a knocked-out one does. */
export function neededTending(
  creature: BattleCreatureState | undefined,
): Tending | null {
  if (startTurnDeathSavingThrowRequired(creature)) {
    return {
      result: "stabilized",
      creature: {
        ...creature,
        zeroHpLifecycle: {
          ...creature.zeroHpLifecycle,
          deathSaves: { tag: "stable" },
        },
      },
    };
  }
  return creature === undefined || creature.positiveHpUnconscious === null
    ? null
    : {
        result: "awake",
        creature: battleCreatureStateWithoutKnockOut(
          creature,
          creature.hp,
          removeCondition(creature.standaloneConditions, "unconscious"),
        ),
      };
}

/** The first aid that the helper can give this creature. */
export function availableTending(
  state: BattleState,
  helperId: CombatantId,
  targetId: CombatantId,
): Tending | null {
  return helpParticipantChoices(state, helperId).includes(targetId)
    ? neededTending(state.combatants.get(targetId))
    : null;
}

export function tendingSkillCheck(
  state: BattleState,
  actorId: CombatantId,
  targetId: CombatantId,
): BattleSkillCheck {
  const key = `battle:tend-fallen-creature:${targetId}:medicine-check`;
  return skillCheck(
    state,
    actorId,
    { ability: "wis", skill: "medicine" },
    {
      holeInstanceKey: holeInstanceKey(key),
      holeId: holeId(key),
      label: `Wisdom (Medicine) check to help ${targetId} (DC ${TENDING_DC})`,
      dc: TENDING_DC,
      helperReachRequest: {
        kind: "fallenCreatureHelperWithin5Feet",
        actorId,
        targetId,
      },
    },
  );
}

/** The actor's acts of first aid, one for each creature that needs it. */
export function tendFallenCreatureActCandidates(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  if (
    !combatantCanTakeActions(state, state.combatants.get(actorId)) ||
    !canSpendAction(state.currentTurnResources, "help")
  ) {
    return [];
  }
  return helpParticipantChoices(state, actorId)
    .filter((id) => neededTending(state.combatants.get(id)) !== null)
    .map((targetId) => ({
      subject: {
        tag: "action",
        actorId,
        action: "tendFallenCreature",
        targetId,
      },
      initialHoles: [tendingSkillCheck(state, actorId, targetId).hole],
    }));
}
