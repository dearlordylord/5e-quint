import type {
  BattleAfterDamageCompletion,
  BattleRolledDiceFill,
  BattleState,
  CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import {
  CHARACTER_UNIT_FEATURE_PROCEDURE_QUERY,
  characterUnitProcedure,
} from "../character-execution-queries.ts";
import { characterAbilityScores } from "../character-creature-execution-facts.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { isCharacterBattleCreatureState } from "./creature-state-execution.ts";
import { applyHpHealing } from "./damage-apply.ts";
import { healingDiceTotal } from "./healing-dice.ts";
import { invalidResult } from "./result-helpers.ts";
import { scoreModifier } from "./domain-helpers.ts";
import type { MechanicalUnitFeature } from "./unit-feature-discovery.ts";

export function applySelfBonusActionHealing(
  state: BattleState,
  actor: CharacterBattleCreatureState,
  unitFeature: MechanicalUnitFeature<"selfBonusActionHealing">,
  healingRoll: BattleRolledDiceFill,
) {
  const diceTotal = healingDiceTotal(actor, healingRoll, unitFeature);
  const abilityHealing = unitFeature.abilityHealing;
  const amount =
    abilityHealing === undefined
      ? diceTotal +
        unitFeature.flatBase +
        Math.max(0, unitFeature.classLevel - unitFeature.startingAtLevel) *
          unitFeature.flatPerLevel
      : Math.max(
          abilityHealing.minimum,
          diceTotal +
            scoreModifier(
              characterAbilityScores(actor.origin)[abilityHealing.ability],
            ),
        );
  return {
    ...state,
    combatants: new Map(state.combatants).set(
      actor.combatantId,
      applyHpHealing(state, actor, amount),
    ),
  };
}

export function bonusActionHealingMovementOwner(
  state: Pick<BattleState, "combatants">,
  subject: BattleSubject,
  { movement }: BattleAfterDamageCompletion,
) {
  const actor = state.combatants.get(subject.actorId);
  if (
    subject.tag !== "unitFeature" ||
    !isCharacterBattleCreatureState(actor) ||
    movement.moverId !== subject.actorId ||
    movement.spendsTurnMovement
  ) {
    return undefined;
  }
  const procedure = characterUnitProcedure(
    actor.origin.execution,
    subject.procedureRef,
    CHARACTER_UNIT_FEATURE_PROCEDURE_QUERY,
  );
  return procedure?.kind === "unitFeature" &&
    procedure.execution.kind === "selfBonusActionHealing"
    ? { actor, feature: procedure.execution }
    : undefined;
}

export function finishBonusActionHealingMovement(
  state: BattleState,
  subject: BattleSubject,
  completion: BattleAfterDamageCompletion,
) {
  const owner = bonusActionHealingMovementOwner(state, subject, completion);
  if (owner === undefined) {
    return invalidResult(
      state,
      "staleSubject",
      "Healing movement requires the original self-healing feature.",
    );
  }
  const { healingRoll, movement } = completion;
  const healed =
    healingRoll === undefined
      ? state
      : applySelfBonusActionHealing(
          state,
          owner.actor,
          owner.feature,
          healingRoll,
        );
  return {
    tag: "resolved" as const,
    state: healed,
    snapshot: snapshotBattle(healed),
    movements: [movement],
  };
}
