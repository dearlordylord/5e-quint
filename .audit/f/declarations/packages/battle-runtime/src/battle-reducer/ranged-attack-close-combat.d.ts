import type {
  BattleState,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
type RangedAttackEnemyProximityFact = Extract<
  BattleTargetSpatialFact,
  {
    readonly kind: "rangedAttackEnemyProximity";
  }
>;
/** The attack a proximity fact answers for: its attacker and procedure. */
export type RangedAttackEnemyProximityScope = {
  readonly attackerId: CombatantId;
  readonly procedureRef: BattleProcedureExecutionRef;
};
/**
 * A ranged attack needs exactly one proximity fact, scoped to its attacker and
 * procedure, naming each enemy once. `enemies: []` means the table checked and
 * found none; a missing fact is refused rather than read as "no enemy near".
 */
export type SpatialQualificationIssue = {
  readonly tag: "invalid";
  readonly message: string;
};
export type RangedAttackEnemyProximityEvidence = {
  readonly tag: "qualified";
  readonly qualification: RangedAttackEnemyProximityFact;
};
export declare function qualifyRangedAttackEnemyProximity(input: {
  readonly state: BattleState;
  readonly scope: RangedAttackEnemyProximityScope;
  readonly facts: readonly BattleTargetSpatialFact[];
}): RangedAttackEnemyProximityEvidence | SpatialQualificationIssue;
export declare function isSpatialQualificationIssue(
  value: RangedAttackEnemyProximityEvidence | SpatialQualificationIssue | null,
): value is SpatialQualificationIssue;
/** Only admitted evidence can contribute this source to roll-mode calculation. */
export declare function rangedAttackCloseCombatDisadvantage(
  state: BattleState,
  evidence: RangedAttackEnemyProximityEvidence,
  enemySeeingWithBlindsight?: CombatantId | null,
): boolean | SpatialQualificationIssue;
export {};
