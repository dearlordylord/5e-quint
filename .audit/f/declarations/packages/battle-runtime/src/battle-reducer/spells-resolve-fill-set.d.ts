import type { SpellSaveTargetSelection } from "./saving-throw-cover.ts";
import type { Condition, MovementFeet } from "@dnd/shared/types";
import type { Ability, Skill } from "@dnd/surface/surface/types";
import {
  type BattleAttackOutcomePoint,
  type BattleAttackRollResult,
  type BattleAttackRollRelationshipFact,
  type BattleCompelledBehaviorOption,
  type BattleFill,
  type BattleHoleId,
  type BattleSpellAreaIdentityChoice,
  type BattleSpellSavingThrowOutcomeValue,
  type BattleSpellTargetAllocation,
  type BattleSpellTargetAllocationSpatialFact,
  type BattleSpellTargetListSpatialFact,
  type BattleSpellTargetListRelationshipFact,
  type BattleSpellCastReactionFact,
  type BattleWeaponEnhancementTargetItemFact,
  type BattleSavingThrowRelationshipFact,
  type BattleSpatialMeleeSpellAttackProxyPosition,
  type BattleObjectContactTargetSpatialFact,
  type BattleOngoingSpellTargetWithinRangeFact,
  type BattleTargetSpatialFact,
  type BattleState,
  type TriggeredUseFills,
} from "../battle-state-execution.ts";
import { type SelfTransformationModeKind } from "./domain-constants.ts";
import type { RuntimeSpellProcedureExecution } from "../character-execution.ts";
import type {
  BattleObjectId,
  BattleProcedureExecutionRef,
  CombatantId,
} from "../identity.ts";
import { DamageRelationshipDecisionsByHole } from "./damage-relationship-decisions.ts";
import { type RangedAttackEnemyProximityEvidence } from "./ranged-attack-close-combat.ts";
import { type CantripDamageTemporaryHitPointsFills } from "./cantrip-damage-temporary-hit-points.ts";
import { type ReceivedTriggeredUseFills } from "./triggered-use-stage.ts";
type RuntimeSpellProcedure = RuntimeSpellProcedureExecution;
export type SpellAttackSequencePartTargetFill =
  | {
      readonly kind: "combatant";
      readonly enemyProximity: RangedAttackEnemyProximityEvidence | null;
      readonly targetId: CombatantId;
      readonly spatialFacts: readonly BattleTargetSpatialFact[];
      readonly relationshipFacts: readonly BattleAttackRollRelationshipFact[];
    }
  | {
      readonly kind: "object";
      readonly enemyProximity: RangedAttackEnemyProximityEvidence | null;
      readonly objectId: BattleObjectId;
      readonly spatialFacts: readonly Extract<
        BattleTargetSpatialFact,
        {
          readonly kind:
            | "spellObjectTarget"
            | "spellObjectTargetSight"
            | "rangedAttackEnemyProximity";
        }
      >[];
    };
export type SpellAttackSequencePartFillSet = {
  readonly target: SpellAttackSequencePartTargetFill | undefined;
  readonly attackRoll: BattleAttackRollResult | undefined;
  readonly duplicateHitInterceptionRoll:
    | Extract<
        BattleFill,
        {
          readonly kind: "rolledDice";
        }
      >
    | undefined;
  readonly damageRoll:
    | Extract<
        BattleFill,
        {
          readonly kind: "rolledDice";
        }
      >
    | undefined;
};
type SpellObjectTargetFact = Extract<
  BattleTargetSpatialFact,
  {
    readonly kind:
      | "spellObjectLightTarget"
      | "spellDistantObjectLightTarget"
      | "spellTouchedObjectTarget"
      | "spellDistantTouchedObjectTarget"
      | "spellObjectIgnition"
      | "spellManufacturedMetalObjectTarget"
      | "spellObjectTarget"
      | "spellObjectTargetSight"
      | "rangedAttackEnemyProximity";
  }
>;
export type SpellCastReactionFact = BattleSpellCastReactionFact;
export type SpellFillSet =
  | {
      readonly tag: "ok";
      readonly targetId: CombatantId | undefined;
      readonly objectTarget:
        | {
            readonly objectId: BattleObjectId;
            readonly spatialFacts: readonly SpellObjectTargetFact[];
          }
        | undefined;
      readonly objectContactTargets:
        | {
            readonly holeId: BattleHoleId;
            readonly targetIds: readonly CombatantId[];
            readonly spatialFacts: readonly BattleObjectContactTargetSpatialFact[];
          }
        | undefined;
      readonly objectContactSavingThrowOutcome:
        | Extract<
            BattleFill,
            {
              readonly kind: "savingThrowOutcome";
            }
          >
        | undefined;
      readonly objectDropResolution:
        | Extract<
            BattleFill,
            {
              readonly kind: "objectDropResolution";
            }
          >
        | undefined;
      readonly weaponAttackDamageEnhancementTargetItem:
        | {
            readonly holeId: BattleHoleId;
            readonly value: BattleWeaponEnhancementTargetItemFact;
          }
        | undefined;
      readonly ongoingSpellTarget:
        | {
            readonly holeId: BattleHoleId;
            readonly target: Extract<
              BattleFill,
              {
                readonly kind: "ongoingSpellTargetChoice";
              }
            >["value"];
            readonly spatialFacts: readonly BattleOngoingSpellTargetWithinRangeFact[];
          }
        | undefined;
      readonly ongoingSpellAbilityChecks: readonly Extract<
        BattleFill,
        {
          readonly kind: "abilityCheck";
        }
      >[];
      readonly targetEnemyProximity: RangedAttackEnemyProximityEvidence | null;
      readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
      readonly damageRelationshipDecisions: DamageRelationshipDecisionsByHole;
      readonly targetRelationshipFacts: readonly BattleAttackRollRelationshipFact[];
      readonly reactionSpellTargetFacts: readonly SpellCastReactionFact[];
      readonly targetAllocation:
        | {
            readonly allocations: readonly BattleSpellTargetAllocation[];
            readonly spatialFacts: readonly BattleSpellTargetAllocationSpatialFact[];
          }
        | undefined;
      readonly targetList:
        | {
            readonly targetIds: readonly CombatantId[];
            readonly spatialFacts: readonly BattleSpellTargetListSpatialFact[];
            readonly relationshipFacts: readonly BattleSpellTargetListRelationshipFact[];
          }
        | undefined;
      readonly attackSequencePartFills: readonly SpellAttackSequencePartFillSet[];
      readonly attackRoll: BattleAttackRollResult | undefined;
      /** The fills for the Triggered Uses at the hit of each attack roll. */
      readonly triggeredUseFills: TriggeredUseFills;
      readonly savingThrowOutcomes:
        | BattleSpellSavingThrowOutcomeValue
        | undefined;
      readonly savingThrowRelationshipFacts: readonly BattleSavingThrowRelationshipFact[];
      readonly skillChoice: Skill | undefined;
      readonly abilityChoice: Ability | undefined;
      readonly targetAbilityChoices:
        | Extract<
            BattleFill,
            {
              readonly kind: "targetAbilityChoices";
            }
          >
        | undefined;
      readonly temporaryAbilityCheckRollModeActiveEffectCount:
        | Extract<
            BattleFill,
            {
              readonly kind: "temporaryAbilityCheckRollModeActiveEffectCount";
            }
          >
        | undefined;
      readonly compelledBehaviorOptionChoice:
        | BattleCompelledBehaviorOption
        | undefined;
      readonly selfTransformationModeChoice:
        | SelfTransformationModeKind
        | undefined;
      readonly conditionChoice: Condition | undefined;
      readonly controlledVerticalSuspensionInitialRiseFeet:
        | MovementFeet
        | undefined;
      readonly areaChoice: BattleSpellAreaIdentityChoice | undefined;
      readonly teleportDestination:
        | Extract<
            BattleFill,
            {
              readonly kind: "teleportDestination";
            }
          >
        | undefined;
      readonly spatialMeleeSpellAttackProxyPosition:
        | BattleSpatialMeleeSpellAttackProxyPosition
        | undefined;
      readonly movableLightPlacement:
        | Extract<
            BattleFill,
            {
              readonly kind: "movableLightPlacement";
            }
          >
        | undefined;
      readonly damageTypeChoice:
        | Extract<
            BattleFill,
            {
              readonly kind: "damageTypeChoice";
            }
          >
        | undefined;
      readonly concentrationSavingThrows: readonly Extract<
        BattleFill,
        {
          readonly kind: "concentrationSavingThrow";
        }
      >[];
      readonly saveGatedConditionWithRepeatDamageRepeatSaves: readonly Extract<
        BattleFill,
        {
          readonly kind: "savingThrowOutcome";
        }
      >[];
      readonly damageDispositions: readonly Extract<
        BattleFill,
        {
          readonly kind: "attackDamageDisposition";
        }
      >[];
      readonly damageRoll:
        | Extract<
            BattleFill,
            {
              readonly kind: "rolledDice";
            }
          >
        | undefined;
      readonly duplicateHitInterceptionRoll:
        | Extract<
            BattleFill,
            {
              readonly kind: "rolledDice";
            }
          >
        | undefined;
      readonly movement:
        | Extract<
            BattleFill,
            {
              readonly kind: "movement";
            }
          >
        | undefined;
      readonly spellDamageReductionRolls: readonly Extract<
        BattleFill,
        {
          readonly kind: "rolledDice";
        }
      >[];
      readonly sourceDamageRollPenaltyRolls: readonly Extract<
        BattleFill,
        {
          readonly kind: "rolledDice";
        }
      >[];
      readonly attackBurstDamageRoll:
        | Extract<
            BattleFill,
            {
              readonly kind: "rolledDice";
            }
          >
        | undefined;
      readonly temporaryHitPointChoices: readonly Extract<
        BattleFill,
        {
          readonly kind: "temporaryHitPointChoice";
        }
      >[];
      /** The fills for the Temporary Hit Points the cast's damage grants. */
      readonly cantripDamageTemporaryHitPoints: CantripDamageTemporaryHitPointsFills;
      readonly healingRoll:
        | Extract<
            BattleFill,
            {
              readonly kind: "rolledDice";
            }
          >
        | undefined;
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
export declare function spellFillSet(
  fills: readonly BattleFill[],
  invocation: RuntimeSpellProcedure,
  sourceProcedureRef: BattleProcedureExecutionRef,
  actorId: CombatantId,
  state: BattleState,
): SpellFillSet;
/**
 * Keeps a triggered use fill, once per hole. A fill whose hole names no
 * Outcome Point of the spell act is invalid, since no point can ask for it.
 */
export declare function admitSpellTriggeredUseFill(
  received: ReceivedTriggeredUseFills,
  fill: BattleFill,
  points: readonly BattleAttackOutcomePoint[],
):
  | {
      readonly tag: "notTriggeredUse";
    }
  | {
      readonly tag: "admitted";
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
export declare function spellFillSetSavingThrowTargeting(
  invocation: RuntimeSpellProcedure,
):
  | import("../battle-state-execution.ts").SpellTargetListTargeting
  | {
      readonly kind: "singleCombatant";
    }
  | {
      readonly kind: "singleCreatureOrObject";
    }
  | {
      readonly kind: "pointOriginSphere";
      readonly radiusFeet: MovementFeet;
    }
  | {
      readonly kind: "pointOriginSphereDiameter";
      readonly diameterFeet: MovementFeet;
    }
  | {
      readonly kind: "pointOriginCylinder";
      readonly radiusFeet: MovementFeet;
      readonly heightFeet: MovementFeet;
    }
  | {
      readonly kind: "pointOriginCubeExcludingCaster";
      readonly sideFeet: MovementFeet;
    }
  | {
      readonly kind: "pointOriginCube";
      readonly sideFeet: MovementFeet;
    }
  | {
      readonly kind: "pointOriginGroundSquare";
      readonly sideFeet: MovementFeet;
    }
  | {
      readonly kind: "selfOriginCube";
      readonly sideFeet: MovementFeet;
    }
  | {
      readonly kind: "selfOriginCone";
      readonly lengthFeet: MovementFeet;
    }
  | {
      readonly kind: "selfOriginLine";
      readonly lengthFeet: MovementFeet;
      readonly widthFeet: MovementFeet;
    }
  | {
      readonly kind: "selfOriginEmanation";
      readonly radiusFeet: MovementFeet;
    }
  | {
      readonly kind: "primaryTargetOriginEmanation";
      readonly radiusFeet: MovementFeet;
    }
  | {
      kind: string;
    };
/** The actual single/list/allocation selection with all its admission evidence. */
export declare function spellFillSetTargetSelection(
  fillSet: Pick<
    Extract<
      SpellFillSet,
      {
        readonly tag: "ok";
      }
    >,
    "targetId" | "targetSpatialFacts" | "targetList" | "targetAllocation"
  >,
): SpellSaveTargetSelection | undefined;
export {};
