import { difficultyClass } from "@dnd/shared/types";
import {
  AGAINST_NONMAGICAL_EFFECT,
  savingThrowTargetModifiers,
} from "./saving-throw-modifier-collector.ts";
import type { CharacterWeaponAttackActionOption } from "../battle-action-options.ts";
import type {
  BattleUnitFeatureSavingThrowOutcomeHole,
  BattleState,
  BattleCreatureState,
} from "../battle-state-execution.ts";
import { combatantProficiencyBonus } from "./movement-speed.ts";
import { ongoingFeatureEnemyRelationshipDecisionRequired } from "./ongoing-feature-relationship.ts";

export function weaponMasteryToppleSavingThrowHole({
  state,
  attacker,
  target,
  attack,
  hole,
}: {
  /** The save's hole, which a chosen Topple use owns. */
  readonly hole: Pick<
    BattleUnitFeatureSavingThrowOutcomeHole,
    "holeId" | "holeInstanceKey"
  >;
  readonly state: BattleState;
  readonly attacker: BattleCreatureState;
  readonly target: BattleCreatureState;
  /** The attack the Topple use's mastery was selected for. */
  readonly attack: CharacterWeaponAttackActionOption;
}): BattleUnitFeatureSavingThrowOutcomeHole {
  const attackerId = attacker.combatantId;
  return {
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    holeInstanceKey: hole.holeInstanceKey,
    label: "Topple Constitution saving throw",
    ...(ongoingFeatureEnemyRelationshipDecisionRequired(
      state,
      attackerId,
      "enemySavingThrow",
    )
      ? {
          relationshipFactRequest: {
            kind: "savingThrowTargetIsEnemy" as const,
            actorId: attackerId,
          },
        }
      : {}),
    ability: "con",
    dc: {
      kind: "fixed",
      dc: difficultyClass(
        8 +
          Number(attack.abilityModifier) +
          combatantProficiencyBonus(attacker),
      ),
    },
    targetIds: [target.combatantId],
    ...savingThrowTargetModifiers(
      state,
      {
        ability: "con",
        against: AGAINST_NONMAGICAL_EFFECT,
        avoidsConditions: ["prone"],
      },
      "everyCombatant",
    ),
  };
}
