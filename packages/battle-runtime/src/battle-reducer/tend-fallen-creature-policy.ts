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
// helper must be: the table's answer carries that it is within 5 feet, and a
// Reaction can change the creature before the check is known (ASSUMPTIONS A221).
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import { removeCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { difficultyClass } from "@dnd/shared/types";
import type {
  BattleAbilityCheckSpatialFact,
  BattleActDiscoveryCandidate,
  BattleCreatureState,
  BattleState,
  BattleTargetChoiceHole,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import { battleCreatureStateWithoutKnockOut } from "./creature-hit-point-state.ts";
import { combatantCanTakeActions } from "./creature-state-execution.ts";
import { startTurnDeathSavingThrowRequired } from "./damage-apply.ts";
import { helpParticipantChoices } from "./help-attack.ts";
import { skillCheck, type BattleSkillCheck } from "./hole-helpers.ts";
import { subjectContinuationPhaseFor } from "./subject-continuation-phase.ts";

export const TENDING_DC = difficultyClass(10);
const TENDING_TARGET_HOLE_KEY = "battle:tend-fallen-creature:target";

/** What first aid is given for. */
const TENDING_RESULTS = ["stabilized", "awake"] as const;
export type TendingResult = (typeof TENDING_RESULTS)[number];

/** What a successful check does for the creature, and the creature after it. */
export type Tending = {
  readonly result: TendingResult;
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

/** The creatures that need first aid from the helper, and can get it. */
export function tendingTargetChoices(
  state: BattleState,
  helperId: CombatantId,
): readonly CombatantId[] {
  return helpParticipantChoices(state, helperId).filter(
    (id) => neededTending(state.combatants.get(id)) !== null,
  );
}

/** Readied first aid names nobody: the helper chooses when it is released. */
export function tendingTargetHole(
  state: BattleState,
  helperId: CombatantId,
): BattleTargetChoiceHole {
  return {
    kind: "targetChoice",
    holeId: holeId(TENDING_TARGET_HOLE_KEY),
    holeInstanceKey: holeInstanceKey(TENDING_TARGET_HOLE_KEY),
    label: "Creature to give first aid",
    choices: tendingTargetChoices(state, helperId),
  };
}

const tendingCheckKey = (targetId: CombatantId, result: TendingResult) =>
  `battle:tend-fallen-creature:${targetId}:${result}:medicine-check`;

/**
 * What the check was made for, if a Reaction has interrupted it. First aid that
 * has begun goes on, whatever the Reaction made of the creature (A190).
 */
export function begunTendingResult(
  state: BattleState,
  subject: BattleSubject,
  targetId: CombatantId,
): TendingResult | undefined {
  const { acceptedAbilityCheckSuccessWindows: interrupted } =
    subjectContinuationPhaseFor(state, subject);
  return TENDING_RESULTS.find((result) =>
    interrupted?.includes(holeId(tendingCheckKey(targetId, result))),
  );
}

export function tendingSkillCheck(
  state: BattleState,
  actorId: CombatantId,
  targetId: CombatantId,
  result: TendingResult,
): BattleSkillCheck {
  const key = tendingCheckKey(targetId, result);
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

/** Why the table's answer to a check of first aid is refused, or null. */
export function tendingReachIssue(
  request: BattleAbilityCheckSpatialFact | undefined,
  facts: readonly BattleAbilityCheckSpatialFact[] = [],
): string | null {
  return request?.kind !== "fallenCreatureHelperWithin5Feet" ||
    facts.some(
      ({ kind, actorId, targetId }) =>
        kind === request.kind &&
        actorId === request.actorId &&
        targetId === request.targetId,
    )
    ? null
    : "A creature that gives first aid must be within 5 feet of the other by table-supplied fact.";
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
  return tendingTargetChoices(state, actorId).flatMap((targetId) => {
    const tending = neededTending(state.combatants.get(targetId));
    return tending === null
      ? []
      : [
          {
            subject: {
              tag: "action" as const,
              actorId,
              action: "tendFallenCreature" as const,
              targetId,
            },
            initialHoles: [
              tendingSkillCheck(state, actorId, targetId, tending.result).hole,
            ],
          },
        ];
  });
}
