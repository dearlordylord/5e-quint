// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.enemy-zero-hit-point-temporary-hit-points

import { Hp, type MovementFeet } from "@dnd/shared/types";
import type {
  BattleCreatureState,
  BattleDamageRelationshipDecision,
  BattleState,
  BattleTargetSpatialFact,
  BattleTemporaryHitPointChoice,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import type { CharacterBattleClassLevel } from "../character-class-level.ts";
import type { UnitFeatureProcedureExecution } from "../character-execution-vocabulary.ts";
import { scoreModifier } from "./domain-helpers.ts";

export type EnemyZeroHitPointTemporaryHitPointsAward = {
  readonly beneficiaryId: CombatantId;
  readonly temporaryHitPoints: Hp;
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly receipt: BattleTemporaryHitPointChoice;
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
  readonly spatialFacts: readonly BattleTargetSpatialFact[];
  readonly relationshipDecisions: readonly BattleDamageRelationshipDecision[];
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
      input.damageSourceId,
      input.targetId,
      input.spatialFacts,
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
  damageSourceId: CombatantId,
  targetId: CombatantId,
  spatialFacts: readonly BattleTargetSpatialFact[],
  relationshipDecisions: readonly BattleDamageRelationshipDecision[],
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
        decision.targetIsEnemy,
    );
    if (
      decision?.kind !== "enemyZeroHitPointTemporaryHitPoints" ||
      !enemyZeroHitPointTemporaryHitPointsTriggerApplies({
        procedureRef,
        beneficiaryId: beneficiary.combatantId,
        damageSourceId,
        targetId,
        selfTrigger: execution.temporaryHitPoints.trigger.bySelf,
        otherWithinFeet: execution.temporaryHitPoints.trigger.byOtherWithinFeet,
        spatialFacts,
      })
    ) {
      continue;
    }
    const award = Hp(
      Math.max(
        execution.temporaryHitPoints.amount.minimum,
        scoreModifier(beneficiary.origin.d20Statistics.abilityScores.cha) +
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
        receipt: decision.temporaryHitPointReceipt.choice,
      };
    }
  }
  return highestAward;
}

export function enemyZeroHitPointTemporaryHitPointsTriggerApplies(input: {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly beneficiaryId: CombatantId;
  readonly damageSourceId: CombatantId;
  readonly targetId: CombatantId;
  readonly selfTrigger: true;
  readonly otherWithinFeet: MovementFeet;
  readonly spatialFacts: readonly BattleTargetSpatialFact[];
}): boolean {
  if (input.selfTrigger && input.beneficiaryId === input.damageSourceId) {
    return true;
  }
  if (input.beneficiaryId === input.damageSourceId) {
    return false;
  }
  return input.spatialFacts.some(
    (fact) =>
      fact.kind ===
        "enemyZeroHitPointTemporaryHitPointsBeneficiaryWithinRange" &&
      fact.beneficiaryId === input.beneficiaryId &&
      fact.damageSourceId === input.damageSourceId &&
      fact.targetId === input.targetId &&
      fact.sourceProcedureRef === input.procedureRef &&
      fact.rangeFeet === input.otherWithinFeet,
  );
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
