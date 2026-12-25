// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.enemy-zero-hit-point-temporary-hit-points

import { characterAbilityScores } from "../character-creature-execution-facts.ts";
import { Hp } from "@dnd/shared/types";
import type {
  BattleCreatureState,
  BattleDamageRelationshipDecisionFacts,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import type { CharacterBattleClassLevel } from "../character-class-level.ts";
import type { UnitFeatureProcedureExecution } from "../character-execution-vocabulary.ts";
import { scoreModifier } from "./domain-helpers.ts";

export type EnemyZeroHitPointTemporaryHitPointsAward = {
  readonly beneficiaryId: CombatantId;
  readonly temporaryHitPoints: Hp;
  readonly procedureRef: BattleProcedureExecutionRef;
};

type CharacterBattleCreatureState = BattleCreatureState & {
  readonly origin: Extract<
    BattleCreatureState["origin"],
    { readonly kind: "character" }
  >;
};

export function enemyZeroHitPointTemporaryHitPointsAwards(input: {
  readonly state: BattleState;
  readonly damageSourceId: CombatantId | undefined;
  readonly targetId: CombatantId;
  readonly targetReducedToZeroHitPoints: boolean;
  readonly relationshipDecisions: readonly BattleDamageRelationshipDecisionFacts[];
}): readonly EnemyZeroHitPointTemporaryHitPointsAward[] {
  if (
    input.damageSourceId === undefined ||
    !input.targetReducedToZeroHitPoints
  ) {
    return [];
  }

  const awards: EnemyZeroHitPointTemporaryHitPointsAward[] = [];
  for (const beneficiary of input.state.combatants.values()) {
    if (!isCharacterBattleCreatureState(beneficiary)) {
      continue;
    }
    const awarded = enemyZeroHitPointTemporaryHitPointsAward(
      beneficiary,
      input.targetId,
      input.relationshipDecisions,
    );
    if (awarded === null) {
      continue;
    }
    awards.push({
      beneficiaryId: beneficiary.combatantId,
      ...awarded,
    });
  }

  return awards;
}

function isCharacterBattleCreatureState(
  creature: BattleCreatureState,
): creature is CharacterBattleCreatureState {
  return creature.origin.kind === "character";
}

function enemyZeroHitPointTemporaryHitPointsAward(
  beneficiary: CharacterBattleCreatureState,
  targetId: CombatantId,
  relationshipDecisions: readonly BattleDamageRelationshipDecisionFacts[],
): Omit<EnemyZeroHitPointTemporaryHitPointsAward, "beneficiaryId"> | null {
  let highestAward: Omit<
    EnemyZeroHitPointTemporaryHitPointsAward,
    "beneficiaryId"
  > | null = null;
  for (const procedure of enemyZeroHitPointTemporaryHitPointsProcedures(
    beneficiary,
  )) {
    const { execution, procedureRef } = procedure;
    const decision = relationshipDecisions.find(
      (decision) =>
        decision.kind === "enemyZeroHitPointTemporaryHitPoints" &&
        decision.beneficiaryId === beneficiary.combatantId &&
        decision.targetId === targetId &&
        decision.procedureRef === procedureRef &&
        decision.qualifies,
    );
    if (decision === undefined) continue;
    const award = Hp(
      Math.max(
        execution.temporaryHitPoints.amount.minimum,
        scoreModifier(characterAbilityScores(beneficiary.origin).cha) +
          classLevelForClassName(
            beneficiary.origin.classLevels,
            execution.className,
          ),
      ),
    );
    if (highestAward === null || award > highestAward.temporaryHitPoints) {
      highestAward = {
        temporaryHitPoints: award,
        procedureRef,
      };
    }
  }
  return highestAward;
}

export type EnemyZeroHitPointTemporaryHitPointsProcedure = {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly execution: Extract<
    UnitFeatureProcedureExecution,
    { readonly kind: "enemyZeroHitPointTemporaryHitPoints" }
  >;
};

export function enemyZeroHitPointTemporaryHitPointsProcedures(
  actor: CharacterBattleCreatureState,
): readonly EnemyZeroHitPointTemporaryHitPointsProcedure[] {
  return actor.origin.execution.procedureBindings.flatMap((binding) =>
    binding.procedure.kind === "unitFeature" &&
    binding.procedure.execution.kind === "enemyZeroHitPointTemporaryHitPoints"
      ? [
          {
            procedureRef: binding.procedureRef,
            execution: binding.procedure.execution,
          },
        ]
      : [],
  );
}

function classLevelForClassName(
  classLevels: readonly CharacterBattleClassLevel[],
  className: CharacterBattleClassLevel["className"],
): number {
  return Number(
    classLevels.find((level) => level.className === className)?.level ?? 0,
  );
}
