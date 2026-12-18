import { type DirectTargetCover } from "@dnd/shared-algebras/cover-algebra";
import type { CombatantId } from "../identity.ts";
import type {
  BattleAttackExecutionSelection,
  BattleAttackRangeBand,
  BattleState,
  BattleCreatureState,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import { type SupportedAttackActionOption } from "../battle-action-options.ts";
import {
  type SpatialQualificationIssue,
  type RangedAttackEnemyProximityEvidence,
} from "./ranged-attack-close-combat.ts";
import type { CoverType, MovementFeet } from "@dnd/shared/types";
export declare function attackExecutionSelectionMatchesOption(
  selection: BattleAttackExecutionSelection,
  attack: SupportedAttackActionOption,
): boolean;
type CreatureAttackTargetAdmission = {
  readonly cover: DirectTargetCover;
  readonly attackerCover: CoverType | undefined;
  readonly distanceFeet: MovementFeet;
};
export declare function attackTargetAdmission(
  state: BattleState,
  actorId: CombatantId,
  targetId: CombatantId,
  attack: SupportedAttackActionOption,
  facts: readonly BattleTargetSpatialFact[],
): CreatureAttackTargetAdmission | null;
export declare function attackTargetIsLegal(
  ...args: Parameters<typeof attackTargetAdmission>
): boolean;
export declare function creatureAttackTargetAdmission(
  actorId: CombatantId,
  target: BattleCreatureState,
  attack: SupportedAttackActionOption,
  facts: readonly BattleTargetSpatialFact[],
): CreatureAttackTargetAdmission | null;
export declare function creatureAttackTargetIsLegal(
  ...args: Parameters<typeof creatureAttackTargetAdmission>
): boolean;
/** Admit proximity evidence for a ranged attack; melee attacks need none. */
export declare function qualifyAttackEnemyProximity(
  state: BattleState,
  actorId: CombatantId,
  attack: SupportedAttackActionOption,
  facts: readonly BattleTargetSpatialFact[],
): RangedAttackEnemyProximityEvidence | SpatialQualificationIssue | null;
export declare function attackTargetRangeBand(
  facts: readonly BattleTargetSpatialFact[],
  actorId: CombatantId,
  targetId: CombatantId,
  attack: SupportedAttackActionOption,
): BattleAttackRangeBand | null;
/**
 * The table's target facts must qualify a ranged attack's enemy proximity,
 * give a thrown weapon its landing, and place the target inside the attack's
 * target constraint. Returns admitted cover and the roll's proximity evidence.
 */
export declare function qualifyAttackTargetFacts(
  state: BattleState,
  attackerId: CombatantId,
  targetId: CombatantId,
  attack: SupportedAttackActionOption,
  targetSpatialFacts: readonly BattleTargetSpatialFact[],
):
  | SpatialQualificationIssue
  | {
      readonly cover: DirectTargetCover;
      readonly attackerCover: CoverType | undefined;
      readonly distanceFeet: MovementFeet;
      readonly enemyProximity: RangedAttackEnemyProximityEvidence | null;
    };
export declare function attackTargetDistanceFeet(
  facts: readonly BattleTargetSpatialFact[],
  actorId: CombatantId,
  targetId: CombatantId,
  attack: SupportedAttackActionOption,
): MovementFeet | null;
/**
 * The degree of cover the table stated between a weapon or Stat Block attacker
 * and a creature target, or undefined when it stated none.
 */
export declare function attackTargetStatedCover(
  facts: readonly BattleTargetSpatialFact[],
  actorId: CombatantId,
  targetId: CombatantId,
  attack: SupportedAttackActionOption,
): CoverType | undefined;
export {};
