import { type DirectTargetCover } from "@dnd/shared-algebras/cover-algebra";
import { type MovementFeet } from "@dnd/shared/types";
import { Result } from "effect";
import {
  type BattleObjectContactTargetsHole,
  type BattleExecutableSpellInvocation,
  type BattleHoleId,
  type BattleCompelledBehaviorOptionChoiceHole,
  type BattleMovableLightPlacementHole,
  type BattleSelfTransformationModeChoiceHole,
  type BattleSpellTargetAllocation,
  type BattleSpatialMeleeSpellAttackProxyPosition,
  type BattleSpellAreaChoiceHole,
  type BattleSpatialMeleeSpellAttackProxyPositionHole,
  type BattleSpellTargetAllocationHole,
  type BattleSpellTargetListHole,
  type BattleSpellTargetListSpatialFact,
  type BattleState,
  type BattleTeleportDestinationHole,
  type BattleWeaponEnhancementTargetItemHole,
  type BattleObjectTargetChoiceHole,
  type BattleTargetChoiceHole,
  type BattleTargetSpatialFact,
  type TargetListSpellInvocation,
} from "../battle-state-execution.ts";
import type { RuntimeSpellProcedureExecution } from "../character-execution.ts";
import { type SpellMetamagicApplicationFact } from "./metamagic-support.ts";
import {
  type BattleObjectId,
  type BattleProcedureExecutionRef,
  type BattleTablePositionId,
  type CombatantId,
} from "../identity.ts";
type RuntimeSpellProcedure = RuntimeSpellProcedureExecution;
type SingleCreatureOrObjectSpellAttackDamageInvocation = Extract<
  RuntimeSpellProcedure,
  {
    readonly procedure:
      | "heldLightHurl"
      | "spellAttackSequence"
      | "spellAttackDamage";
  }
>;
type SpellAttackSequenceInvocation = Extract<
  RuntimeSpellProcedure,
  {
    readonly procedure: "spellAttackSequence";
  }
>;
type SpellAttackSequenceObjectTargetHoleInvocation =
  SpellAttackSequenceInvocation;
type SingleObjectSpellInvocation =
  | Exclude<
      SingleCreatureOrObjectSpellAttackDamageInvocation,
      {
        readonly procedure: "spellAttackSequence";
      }
    >
  | SpellAttackSequenceObjectTargetHoleInvocation
  | Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "objectContactDamage";
      }
    >
  | Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "objectLight";
      }
    >;
type MechanicalTargetListSpellInvocation =
  import("../battle-state-execution.ts").TargetListSpellInvocationOf<RuntimeSpellProcedure>;
type WeaponAttackDamageEnhancementSpellExecution = Extract<
  RuntimeSpellProcedure,
  {
    readonly procedure: "weaponAttackDamageEnhancement";
  }
>;
export type SpellTargetLegalityOptions = {
  readonly spatialMeleeSpellAttackProxyPositionId?: BattleTablePositionId;
  /**
   * Where the spell's attack originates for cover. A chained leap originates
   * at the previous target (A59), so the caster's `spellTarget` cover doesn't
   * refuse it; the leap fact's own cover does.
   */
  readonly coverOrigin?: "caster" | "previousTarget";
};
export type ObjectLightTargetFact = Extract<
  BattleTargetSpatialFact,
  {
    readonly kind:
      | "spellObjectLightTarget"
      | "spellDistantObjectLightTarget"
      | "spellTouchedObjectTarget"
      | "spellDistantTouchedObjectTarget";
  }
>;
type ObjectTargetSightFact = Extract<
  BattleTargetSpatialFact,
  {
    readonly kind: "spellObjectTargetSight";
  }
>;
type ObjectIgnitionFact = Extract<
  BattleTargetSpatialFact,
  {
    readonly kind: "spellObjectIgnition";
  }
>;
type ManufacturedMetalObjectTargetFact = Extract<
  BattleTargetSpatialFact,
  {
    readonly kind: "spellManufacturedMetalObjectTarget";
  }
>;
export declare function spellTargetHole(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
): BattleTargetChoiceHole;
export declare function spellTargetInterdictionRequests(
  hole: Pick<
    BattleTargetChoiceHole,
    "spellTargetSpatialFactRequest" | "spellLeapTargetSpatialFactRequest"
  >,
): Pick<
  BattleTargetChoiceHole,
  "spellTargetSpatialFactRequest" | "spellLeapTargetSpatialFactRequest"
>;
export declare function spellTargetRequiresAttackRollRelationshipFact(
  invocation: RuntimeSpellProcedure,
): boolean;
export declare function spatialMeleeSpellAttackProxyPositionHole(
  invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "spatialMeleeSpellAttackProxy";
    }
  >,
): BattleSpatialMeleeSpellAttackProxyPositionHole;
export declare function spatialMeleeSpellAttackProxyPositionInvalidReason(
  forcePosition: BattleSpatialMeleeSpellAttackProxyPosition,
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure: "spatialMeleeSpellAttackProxy";
    }
  >,
): string | null;
export declare function spellAttackSequencePartTargetHole(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "spellAttackSequence";
      }
    >
  >,
  partIndex: number,
): BattleTargetChoiceHole;
export declare function spellAttackSequencePartTargetHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure: "spellAttackSequence";
    }
  >,
  partIndex: number,
): BattleHoleId;
export declare function spellObjectTargetHole(
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<SingleObjectSpellInvocation>,
): BattleObjectTargetChoiceHole;
export declare function spellAttackSequencePartObjectTargetHole(
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<SpellAttackSequenceObjectTargetHoleInvocation>,
  partIndex: number,
): BattleObjectTargetChoiceHole;
export declare function spellAttackSequencePartObjectTargetHoleId(
  invocation: SpellAttackSequenceInvocation,
  partIndex: number,
): BattleHoleId;
export declare function spellObjectTargetHoleId(
  invocation: SingleObjectSpellInvocation,
): BattleHoleId;
export declare function weaponAttackDamageEnhancementTargetItemHole(
  invocation: BattleExecutableSpellInvocation<WeaponAttackDamageEnhancementSpellExecution>,
): BattleWeaponEnhancementTargetItemHole;
export declare function weaponAttackDamageEnhancementTargetItemHoleId(
  invocation: WeaponAttackDamageEnhancementSpellExecution,
): BattleHoleId;
export declare function spellObjectContactTargetsHole(input: {
  readonly state: BattleState;
  readonly sourceCombatantId: CombatantId;
  readonly objectId: BattleObjectId;
  readonly invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "objectContactDamage" | "objectContactDamageRepeat";
      }
    >
  >;
  readonly requiresObjectWithinRange: boolean;
}): BattleObjectContactTargetsHole;
export declare function objectContactDamageSourceProcedureRef(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "objectContactDamage" | "objectContactDamageRepeat";
      }
    >
  >,
): BattleProcedureExecutionRef;
export declare function spellObjectContactTargetsHoleId(input: {
  readonly procedure: "objectContactDamage" | "objectContactDamageRepeat";
  readonly objectId: BattleObjectId;
}): BattleHoleId;
export declare function spellMovableLightPlacementHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "movableLightManifestation";
      }
    >
  >,
  form: BattleMovableLightPlacementHole["form"],
  activeLightIds: readonly BattleMovableLightPlacementHole["activeLightIds"][number][],
): BattleMovableLightPlacementHole;
export declare function spellMovableLightPlacementHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure: "movableLightManifestation";
    }
  >,
  form: BattleMovableLightPlacementHole["form"],
): BattleHoleId;
export declare function spellTargetAllocationHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure: "repeatedDamageAllocation";
    }
  >,
): BattleHoleId;
export declare function spellTargetAllocationHole(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "repeatedDamageAllocation";
      }
    >
  >,
): BattleSpellTargetAllocationHole;
export declare function spellTargetListHoleId(
  invocation: Pick<RuntimeSpellProcedure, "procedure">,
): BattleHoleId;
export declare function spellTargetListHole(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<MechanicalTargetListSpellInvocation>,
): BattleSpellTargetListHole;
export declare function spellAttackRequiresExactDistance(
  invocation: RuntimeSpellProcedure,
): invocation is RuntimeSpellProcedure & {
  readonly attackKind: "ranged_spell_attack";
  readonly rangeFeet: MovementFeet;
};
export declare function targetListTargetingHasFixedMaximum(
  targeting: TargetListSpellInvocation["targeting"],
): targeting is TargetListSpellInvocation["targeting"] & {
  readonly maxTargets: number;
};
export declare function compelledBehaviorOptionChoiceHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "compelledNextTurnBehavior";
      }
    >
  >,
): BattleCompelledBehaviorOptionChoiceHole;
export declare function compelledBehaviorOptionChoiceHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure: "compelledNextTurnBehavior";
    }
  >,
): BattleHoleId;
export declare function selfTransformationModeChoiceHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "selfTransformationMode";
      }
    >
  >,
): BattleSelfTransformationModeChoiceHole;
export declare function selfTransformationModeChoiceHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure: "selfTransformationMode";
    }
  >,
): BattleHoleId;
export declare function spellAreaChoiceHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure:
          | "persistentAreaTrait"
          | "magicalDarknessPointOrigin"
          | "magicSuppressionEmanation"
          | "magicSuppressionOngoingSpellEffect"
          | "persistentAreaSaveDamage"
          | "areaMovementDistanceDamage"
          | "persistentAreaSaveDamage"
          | "persistentAreaSaveComposite"
          | "persistentAreaSaveDamage"
          | "persistentAreaSaveDamage"
          | "persistentAreaSaveConditionEscape";
      }
    >
  >,
): BattleSpellAreaChoiceHole;
export declare function spellAreaChoiceHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure:
        | "persistentAreaTrait"
        | "magicalDarknessPointOrigin"
        | "magicSuppressionEmanation"
        | "magicSuppressionOngoingSpellEffect"
        | "persistentAreaSaveDamage"
        | "areaMovementDistanceDamage"
        | "persistentAreaSaveDamage"
        | "persistentAreaSaveComposite"
        | "persistentAreaSaveDamage"
        | "persistentAreaSaveDamage"
        | "persistentAreaSaveConditionEscape";
    }
  >,
): BattleHoleId;
export declare function spellTeleportDestinationHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "selfTeleport";
      }
    >
  >,
  actorId: CombatantId,
): BattleTeleportDestinationHole;
export declare function spellTeleportDestinationHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure: "selfTeleport";
    }
  >,
  actorId: CombatantId,
): BattleHoleId;
export declare function spellTargetAdmission(
  state: BattleState,
  actorId: CombatantId,
  targetId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
  facts: readonly BattleTargetSpatialFact[],
  options?: SpellTargetLegalityOptions,
): {
  readonly cover: DirectTargetCover;
} | null;
export declare function spellTargetIsLegal(
  ...args: Parameters<typeof spellTargetAdmission>
): boolean;
export declare function spellTargetSpatialFactMatches(
  fact: BattleTargetSpatialFact,
  actorId: CombatantId,
  targetId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
  options?: SpellTargetLegalityOptions,
): boolean;
type SpellObjectTargetTableFact = Extract<
  BattleTargetSpatialFact,
  {
    readonly kind: "spellObjectTarget";
  }
>;
type AdmittedSpellObjectTargetFact = Omit<
  SpellObjectTargetTableFact,
  "cover"
> & {
  readonly cover: DirectTargetCover;
};
export declare function spellObjectTargetFact(
  facts: readonly SpellObjectTargetTableFact[],
  actorId: CombatantId,
  objectId: BattleObjectId,
  invocation: BattleExecutableSpellInvocation<SingleCreatureOrObjectSpellAttackDamageInvocation>,
): AdmittedSpellObjectTargetFact | null;
declare const SPELL_OBJECT_TARGET_SIGHT_FAILURES: readonly [
  "missing",
  "foreign",
  "duplicate",
];
type SpellObjectTargetSightFailure =
  (typeof SPELL_OBJECT_TARGET_SIGHT_FAILURES)[number];
/** Admit the one table answer directed at this spell's selected object. */
export declare function admitSpellObjectTargetSight(input: {
  readonly facts: readonly BattleTargetSpatialFact[];
  readonly casterId: CombatantId;
  readonly objectId: BattleObjectId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
}): Result.Result<ObjectTargetSightFact, SpellObjectTargetSightFailure>;
export declare function spellObjectTargetSightFailureMessage(
  failure: SpellObjectTargetSightFailure,
): string;
export declare function spellObjectIgnitionFact(
  facts: readonly ObjectIgnitionFact[],
  actorId: CombatantId,
  objectId: BattleObjectId,
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "spellAttackDamage";
      }
    >
  >,
): ObjectIgnitionFact | null;
export declare function spellManufacturedMetalObjectTargetFact(
  facts: readonly ManufacturedMetalObjectTargetFact[],
  actorId: CombatantId,
  objectId: BattleObjectId,
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "objectContactDamage";
      }
    >
  >,
): ManufacturedMetalObjectTargetFact | null;
export declare function spellObjectLightTargetFact(
  facts: readonly ObjectLightTargetFact[],
  actorId: CombatantId,
  objectId: BattleObjectId,
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "objectLight";
      }
    >
  >,
  applications?: readonly SpellMetamagicApplicationFact[],
): ObjectLightTargetFact | null;
export declare function validateSpellTargetAllocation(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "repeatedDamageAllocation";
      }
    >
  >,
  allocations: readonly BattleSpellTargetAllocation[],
  facts: readonly BattleTargetSpatialFact[],
): string | null;
export declare function validateSpellTargetList(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<MechanicalTargetListSpellInvocation>,
  targetIds: readonly CombatantId[],
  facts: readonly BattleSpellTargetListSpatialFact[],
): string | null;
export declare function sameCombatantIdSet(
  left: readonly CombatantId[],
  right: readonly CombatantId[],
): boolean;
export declare function spellInvocationRequiresKnownWillingTarget(
  invocation: RuntimeSpellProcedure,
): boolean;
export declare function spellTargetIsKnownWilling(
  actorId: CombatantId,
  targetId: CombatantId,
  invocation?: BattleExecutableSpellInvocation,
  facts?: readonly BattleTargetSpatialFact[],
): boolean;
/**
 * Cover for an authorized stored release, whose retargeting contract can omit
 * ordinary caster-to-target facts. This does not admit the target itself.
 */
export declare function storedSpellTargetCover(
  facts: readonly BattleTargetSpatialFact[],
  actorId: CombatantId,
  targetId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
): DirectTargetCover | null;
export {};
