import type { CombatantConditionsBattle } from "./combatant-conditions.ts";
import { type DifficultyClass, type MovementFeet } from "@dnd/shared/types";
import type { Size } from "@dnd/surface/surface/types";
import type { CombatantId } from "../identity.ts";
import {
  type BattleInterruptAttackExecutionSelection,
  type BattleMovementSpeedKind,
} from "../battle-subjects.ts";
import {
  type BoundSupportedAttackActionOption,
  type SupportedAttackActionOption,
} from "../battle-action-options.ts";
import {
  type BattleAttackKindForRedirect,
  type BattleCreatureState,
  type BattleGrappleHoldRejection,
  type BattleGrappleLink,
  type BattleMovementHole,
  type BattleOpportunityAttackThreat,
  type BattleOpportunityAttackSelection,
  type BattleResolvedMovement,
  type BattleState,
  type BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
export {
  opportunityAttackThreatEqual,
  opportunityAttackThreatIdentityEqual,
} from "./opportunity-attack-equality.ts";
export {
  baseWalkSpeed,
  battleCreatureSpeedFacts,
  battleSpecialSpeedCandidates,
  effectiveMovementSpeed,
  effectiveWalkSpeed,
  isBattleLiteralSpecialSpeed,
  passiveSpeedKindGrantKinds,
  representedMovementSpeedKinds,
} from "./movement-speed-facts.ts";
export {
  attackExecutionSelectionMatchesOption,
  attackTargetDistanceFeet,
  attackTargetIsLegal,
  attackTargetRangeBand,
} from "./attack-spatial.ts";
export declare function halfCurrentSpeedMovementBudget(
  state: BattleState,
  actorId: CombatantId,
): {
  readonly movementBudgetFeet: MovementFeet;
  readonly speedKinds: readonly {
    readonly kind: BattleMovementSpeedKind;
    readonly movementBudgetFeet: MovementFeet;
  }[];
};
export declare function battleMovementBudget(
  state: BattleState,
  combatant: BattleCreatureState | undefined,
  movementBonusFeet?: MovementFeet,
  speedKind?: BattleMovementSpeedKind,
): {
  readonly speedFeet: MovementFeet;
  readonly spentFeet: MovementFeet;
  readonly remainingFeet: MovementFeet;
  readonly speedKinds: readonly {
    readonly kind: BattleMovementSpeedKind;
    readonly speedFeet: MovementFeet;
    readonly remainingFeet: MovementFeet;
  }[];
};
export declare function battleMovementBudgetForActor(
  state: BattleState,
  actorId: CombatantId,
  speedKind?: BattleMovementSpeedKind,
): ReturnType<typeof battleMovementBudget>;
export declare function movementHoleHasRemainingBudget(
  hole: BattleMovementHole,
): boolean;
export declare function combatantCanMoveInState(
  state: BattleState,
  combatantId: CombatantId,
): boolean;
export declare function combatantCanMoveWithBudget(
  state: BattleState,
  combatantId: CombatantId,
  movementBudgetFeet: MovementFeet,
): boolean;
export declare function opportunityAttackThreatsForMovement(
  state: BattleState,
  movement: BattleResolvedMovement,
): readonly BattleOpportunityAttackThreat[];
export declare function opportunityAttackOptionForReactor(
  state: BattleState,
  reactorId: CombatantId,
  targetId: CombatantId,
  selection: BattleOpportunityAttackSelection,
): BoundSupportedAttackActionOption | undefined;
export declare function opportunityAttackSelectionForReactor(
  state: BattleState,
  reactorId: CombatantId,
  targetId: CombatantId,
  selection: BattleOpportunityAttackSelection,
): BattleInterruptAttackExecutionSelection | undefined;
export declare function interruptAttackExecutionSelectionMatchesOption(
  selection: BattleInterruptAttackExecutionSelection,
  attack: BoundSupportedAttackActionOption,
): boolean;
export declare function interruptAttackExecutionSelectionsEqual(
  left: BattleInterruptAttackExecutionSelection,
  right: BattleInterruptAttackExecutionSelection,
): boolean;
export declare function meleeWeaponOrUnarmedStrikeOptionForReactor(
  state: BattleState,
  reactorId: CombatantId,
  targetId: CombatantId,
  selection: BattleInterruptAttackExecutionSelection,
): BoundSupportedAttackActionOption | undefined;
export declare function meleeWeaponOrUnarmedStrikeSelectionsForReactor(
  state: BattleState,
  reactorId: CombatantId,
  targetId: CombatantId,
): readonly BattleInterruptAttackExecutionSelection[];
export type BattleOpportunityAttackExecutionCandidate = Readonly<{
  readonly reactorId: CombatantId;
  readonly selection: BattleOpportunityAttackSelection;
  readonly reachFeet: MovementFeet;
}>;
export declare function opportunityAttackLeavesReach(input: {
  readonly beforeDistanceFeet: MovementFeet;
  readonly afterDistanceFeet: MovementFeet;
  readonly reachFeet: MovementFeet;
}): boolean;
export declare function opportunityAttackExecutionCandidates(
  state: BattleState,
  reactorId: CombatantId,
  moverId: CombatantId,
): readonly BattleOpportunityAttackExecutionCandidate[];
export declare function attackKindForDeflectRedirect(
  attack: SupportedAttackActionOption,
): BattleAttackKindForRedirect;
/** Whether the table's facts put the target within the grappler's reach. */
export declare function hasGrappleReachFact(
  facts: readonly BattleTargetSpatialFact[],
  grapplerId: CombatantId,
  targetId: CombatantId,
): boolean;
export declare function grappleLinkForTarget(
  state: BattleState,
  grapplerId: CombatantId,
  targetId: CombatantId,
  facts: readonly BattleTargetSpatialFact[],
):
  | {
      readonly tag: "ok";
      readonly link: BattleGrappleLink;
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
/**
 * The grapple `grapplerId` would hold `targetId` in, however it began: another
 * combatant, not already Grappled, able to have the Grappled condition, held
 * with the grappler's first free hand (SRD 5.2.1 Grappling, "However a grapple
 * is initiated, it follows these rules" and "One Grapple per Hand"; Immunity).
 * How the grapple began sets its other limits, such as the Unarmed Strike's
 * size limit, and its reach, which each caller supplies as a table fact.
 */
export declare function grappleHoldForTarget(
  state: BattleState,
  grapplerId: CombatantId,
  targetId: CombatantId,
):
  | {
      readonly tag: "ok";
      readonly link: BattleGrappleLink;
      readonly grappler: BattleCreatureState;
      readonly target: BattleCreatureState;
    }
  | {
      readonly tag: "rejected";
      readonly rejection: BattleGrappleHoldRejection;
      readonly message: string;
    };
export declare function shoveForTarget(
  state: BattleState,
  shoverId: CombatantId,
  targetId: CombatantId,
  facts: readonly BattleTargetSpatialFact[],
):
  | {
      readonly tag: "ok";
      readonly dc: DifficultyClass;
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
export declare function grappleEscapeDc(
  state: CombatantConditionsBattle,
  grappler: BattleCreatureState,
): DifficultyClass;
export declare function unarmedStrikeSaveDc(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
): DifficultyClass;
export declare function unarmedStrikeSaveDcAbilityModifier(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
): number;
export declare function combatantProficiencyBonus(
  combatant: BattleCreatureState,
): number;
export declare function targetIsNoMoreThanOneSizeLarger(
  grappler: Size,
  target: Size,
): boolean;
export declare function creatureSizeIsLargerThanSelf(
  self: Size,
  other: Size,
): boolean;
export declare function grappleDragCostExempt(
  grappler: Size,
  target: Size,
): boolean;
export declare function grapplerFastWrestlerDragCostExempt(
  grappler: Size,
  target: Size,
): boolean;
export declare function grappleTargetExemptFromDragCost(
  state: BattleState,
  grappler: BattleCreatureState,
  target: BattleCreatureState,
): boolean;
