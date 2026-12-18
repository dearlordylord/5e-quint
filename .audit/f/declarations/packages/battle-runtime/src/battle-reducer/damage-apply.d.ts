import { type CombatantConditionsBattle } from "./combatant-conditions.ts";
import { type DeathSavingThrowRoll } from "@dnd/shared-algebras/death-saves-algebra";
import {
  Hp,
  type ReadonlyNonEmptyArray,
  type DamageAmount,
} from "@dnd/shared/types";
import {
  type AttackDamageRider,
  type BattleActiveEffect,
  type BattleAttackDamageDisposition,
  type BattleConcentration,
  type BattleConcentrationSavingThrowHole,
  type BattleCreatureState,
  type BattleDeathSavingThrowHole,
  type BattleFlySpeedGrantEndFallCleanupFrame,
  type BattleFill,
  type BattleHoleId,
  type BattleDamageRelationshipDecisionFacts,
  type BattleDamageRelationshipDecisions,
  type BattleStatBlockRechargeRollHole,
  type BattleStatBlockRechargeRollResult,
  type BattleState,
  type BattleTargetSpatialFact,
  type WeaponDamageDiceRollChoiceFill,
  type WeaponDamageDiceRollChoiceUsage,
} from "../battle-state-execution.ts";
import { type CharacterBattleUseCountResourceState } from "../character-battle-resource-execution.ts";
import type {
  BattleEffectExecutionRef,
  BattleProcedureExecutionRef,
  CombatantId,
} from "../identity.ts";
import type { ZeroHpLifecycle } from "../zero-hp-lifecycle.ts";
import {
  checkSaveGatedConditionWithRepeatDamageRepeatSaveFills,
  saveGatedConditionWithRepeatDamageRepeatSaveHoles,
  type SaveGatedConditionDamageOccurrenceKey,
} from "./staged-condition-repeat-save.ts";
type ConcentrationSavingThrowFill = Extract<
  BattleFill,
  {
    readonly kind: "concentrationSavingThrow";
  }
>;
type SavingThrowOutcomeFill = Extract<
  BattleFill,
  {
    readonly kind: "savingThrowOutcome";
  }
>;
export type SaveGatedConditionDamageRepeatSaveContext =
  | {
      readonly kind: "noRepeatSave";
    }
  | {
      readonly kind: "repeatSave";
      readonly occurrenceKey: SaveGatedConditionDamageOccurrenceKey;
      readonly fills: readonly SavingThrowOutcomeFill[];
    };
export type SaveGatedConditionDamageRepeatSaveResolution =
  | {
      readonly tag: "ok";
      readonly holes: readonly SaveGatedConditionWithRepeatRepeatSaveHole[];
      readonly context: Extract<
        SaveGatedConditionDamageRepeatSaveContext,
        {
          readonly kind: "repeatSave";
        }
      >;
    }
  | {
      readonly tag: "needsHoles";
      readonly holes: readonly SaveGatedConditionWithRepeatRepeatSaveHole[];
      readonly missingHoles: ReadonlyNonEmptyArray<SaveGatedConditionWithRepeatRepeatSaveHole>;
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
type SaveGatedConditionWithRepeatRepeatSaveHole = ReturnType<
  typeof saveGatedConditionWithRepeatDamageRepeatSaveHoles
>[number];
export declare function breakBattleConcentration(
  state: BattleState,
  combatantId: CombatantId,
): BattleState;
export declare function breakBattleConcentrationAfterDamage(input: {
  readonly state: BattleState;
  readonly combatantId: CombatantId;
  readonly priorConcentration: BattleConcentration | null;
  readonly priorCombatant: BattleCreatureState;
}): BattleState;
type BreakCombatantConcentrationResult = {
  readonly value: ReadonlyMap<CombatantId, BattleCreatureState>;
  readonly grantedFlightEndFallCleanupFrames: readonly BattleFlySpeedGrantEndFallCleanupFrame[];
  readonly spellEndTargetStatePromotionIds: readonly CombatantId[];
};
export declare function battleStateAfterSpellEndTargetStatePromotionConcentrationBreaks(
  state: BattleState,
  combatantIds: readonly CombatantId[],
): BattleState;
export declare function resolveBattleConcentrationDamage(input: {
  readonly state: BattleState;
  readonly combatantId: CombatantId;
  readonly damageAmount: number;
  readonly savingThrowSucceeded: boolean;
}): BattleState;
export declare function applyTemporaryHitPoints(
  combatant: BattleCreatureState,
  temporaryHitPoints: number,
): BattleCreatureState;
type HitPointMaximumIncreaseEffect = Extract<
  BattleActiveEffect,
  {
    readonly kind: "hitPointMaximumIncrease";
  }
>;
export declare function applyHitPointMaximumIncrease(
  combatant: BattleCreatureState,
  effect: HitPointMaximumIncreaseEffect,
): BattleCreatureState;
export declare function applyHitPointMaximumIncreaseExpiration(
  combatant: BattleCreatureState,
  expiring: readonly BattleActiveEffect[],
): BattleCreatureState;
export type BattleHitPointDamageApplication = {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
  readonly deathFailuresAtZeroHp: 1 | 2;
  readonly damageDisposition?: BattleAttackDamageDisposition | undefined;
  readonly damageSourceId?: CombatantId | undefined;
  readonly concentrationSavingThrow?:
    | Extract<
        BattleFill,
        {
          readonly kind: "concentrationSavingThrow";
        }
      >
    | undefined;
  readonly linkedDefenseResistanceDamageShareConcentrationSavingThrows?: readonly ConcentrationSavingThrowFill[];
  readonly saveGatedConditionDamageRepeatSave: SaveGatedConditionDamageRepeatSaveContext;
  readonly spatialFacts?: readonly BattleTargetSpatialFact[];
  readonly relationshipDecisions?: BattleDamageRelationshipDecisions;
  readonly suppressLinkedDefenseResistanceDamageShareDamageShare?: true;
};
export declare function applyBattleHitPointDamage(
  input: BattleHitPointDamageApplication,
): BattleState;
export type BattleHitPointDamageFactsApplication = Omit<
  BattleHitPointDamageApplication,
  "relationshipDecisions"
> & {
  readonly relationshipDecisions?: readonly BattleDamageRelationshipDecisionFacts[];
};
export type PreparedBattleHitPointDamage = {
  readonly application: BattleHitPointDamageFactsApplication;
  readonly state: BattleState;
  readonly targetHpAfterDamage: Hp;
  readonly targetReducedToZeroHitPoints: boolean;
};
export declare function prepareBattleHitPointDamage(
  input: BattleHitPointDamageFactsApplication,
): PreparedBattleHitPointDamage;
export declare function finishBattleHitPointDamage(
  prepared: PreparedBattleHitPointDamage,
  relationshipDecisions: BattleDamageRelationshipDecisions | undefined,
): BattleState;
export declare function damageLifecycleConcentrationSavingThrowHoles(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
}): readonly BattleConcentrationSavingThrowHole[];
export declare function fillsMatchingHoleIds<
  F extends {
    readonly holeId: BattleHoleId;
  },
>(
  fills: readonly F[],
  holes: readonly {
    readonly holeId: BattleHoleId;
  }[],
): readonly F[];
export declare function damageLifecycleConcentrationSavingThrowFillCheck(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
  readonly fills: readonly ConcentrationSavingThrowFill[];
}):
  | {
      readonly tag: "ok";
      readonly holes: readonly BattleConcentrationSavingThrowHole[];
    }
  | {
      readonly tag: "needsHoles";
      readonly holes: ReadonlyNonEmptyArray<BattleConcentrationSavingThrowHole>;
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
export declare function linkedDefenseResistanceDamageShareConcentrationSavingThrowHoles(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
}): readonly BattleConcentrationSavingThrowHole[];
export declare function damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveFillCheck(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
  readonly fills: readonly SavingThrowOutcomeFill[];
  readonly damageOccurrenceKey: SaveGatedConditionDamageOccurrenceKey;
}): ReturnType<typeof checkSaveGatedConditionWithRepeatDamageRepeatSaveFills>;
export declare function resolveSaveGatedConditionDamageRepeatSave(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
  readonly fills: readonly SavingThrowOutcomeFill[];
  readonly damageOccurrenceKey: SaveGatedConditionDamageOccurrenceKey;
}): SaveGatedConditionDamageRepeatSaveResolution;
export declare function damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveHoles(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
  readonly damageOccurrenceKey: SaveGatedConditionDamageOccurrenceKey;
}): readonly SaveGatedConditionWithRepeatRepeatSaveHole[];
export type AttackDamageApplication = {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly damageAmount: DamageAmount;
  readonly deathFailuresAtZeroHp: 1 | 2;
  readonly damageDisposition: BattleAttackDamageDisposition;
  readonly attackDamageRiders: readonly AttackDamageRider[];
  readonly weaponDamageDiceRollChoice?:
    | WeaponDamageDiceRollChoiceFill
    | undefined;
  readonly concentrationSavingThrow?:
    | Extract<
        BattleFill,
        {
          readonly kind: "concentrationSavingThrow";
        }
      >
    | undefined;
  readonly saveGatedConditionDamageRepeatSave: SaveGatedConditionDamageRepeatSaveContext;
  readonly linkedDefenseResistanceDamageShareConcentrationSavingThrows?: readonly ConcentrationSavingThrowFill[];
  readonly spatialFacts?: readonly BattleTargetSpatialFact[];
  readonly relationshipDecisions?:
    | BattleDamageRelationshipDecisions
    | undefined;
};
export declare function attackHitPointDamageApplication(
  input: AttackDamageApplication,
):
  | {
      state: BattleState;
      target: BattleCreatureState;
      damageAmount: number;
      deathFailuresAtZeroHp: 1 | 2;
      damageDisposition: BattleAttackDamageDisposition;
      damageSourceId: string &
        import("effect/Brand").Brand<"CreatureId"> &
        import("effect/Brand").Brand<"CombatantId">;
      concentrationSavingThrow:
        | {
            readonly kind: "concentrationSavingThrow";
            readonly holeId: BattleHoleId;
            readonly value: import("../battle-state-execution.ts").BattleConcentrationSavingThrowValue;
          }
        | undefined;
      linkedDefenseResistanceDamageShareConcentrationSavingThrows: readonly {
        readonly kind: "concentrationSavingThrow";
        readonly holeId: BattleHoleId;
        readonly value: import("../battle-state-execution.ts").BattleConcentrationSavingThrowValue;
      }[];
      saveGatedConditionDamageRepeatSave: SaveGatedConditionDamageRepeatSaveContext;
      spatialFacts: readonly BattleTargetSpatialFact[];
      relationshipDecisions?: BattleDamageRelationshipDecisions;
    }
  | undefined;
export declare function applyAttackDamageAmount(
  input: AttackDamageApplication,
): BattleState;
export declare function finishAttackDamageApplication(
  input: AttackDamageApplication,
  afterDamage: BattleState,
): BattleState;
export declare function recordAttackDamageUnitsUsed(
  state: BattleState,
  attackDamageRiders: readonly AttackDamageRider[],
  weaponDamageDiceRollChoices?: readonly WeaponDamageDiceRollChoiceUsage[],
): BattleState;
export declare function markMarkedDamageRiderTransferAvailable(
  state: BattleState,
  targetId: CombatantId,
  priorHp: Hp,
  nextHp: Hp,
): BattleState;
export declare function removeSpellConditionEffectsFromTargetDamagedByCasterOrAlly(
  state: BattleState,
  damageSourceId: CombatantId,
  targetId: CombatantId,
  relationshipDecisions: readonly BattleDamageRelationshipDecisionFacts[],
): BattleState;
type PositiveHpDamageOutcome =
  | {
      readonly kind: "ordinaryDamage";
    }
  | {
      readonly kind: "ordinaryDropToZero";
    }
  | {
      readonly kind: "knockOut";
    }
  | {
      readonly kind: "spellProtection";
      readonly effectRef: BattleEffectExecutionRef;
    };
export declare function projectPositiveHpDamageOutcome(input: {
  readonly state: Pick<BattleState, "combatants">;
  readonly target: BattleCreatureState;
  readonly projection: HpDamageProjection;
  readonly damageDisposition?: BattleAttackDamageDisposition;
}): PositiveHpDamageOutcome;
type ResolveHpDamageInput = {
  readonly state: Pick<BattleState, "combatants">;
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
  readonly deathFailuresAtZeroHp: 1 | 2;
  readonly damageDisposition?: BattleAttackDamageDisposition;
};
export declare function resolveHpDamage(input: ResolveHpDamageInput): {
  readonly damaged: BattleCreatureState;
  readonly targetReducedToZeroHitPoints: boolean;
};
import type { HpDamageProjection } from "./battle-runtime-protocol.ts";
export declare function hpDamageProjection(
  combatant: BattleCreatureState,
  damageAmount: number,
): HpDamageProjection;
export declare function damageAllowsKnockOut(
  combatant: BattleCreatureState,
  damageAmount: number,
): boolean;
type CharacterBattleCreatureOrigin = Extract<
  BattleCreatureState["origin"],
  {
    readonly kind: "character";
  }
>;
export type ZeroHitPointReplacementCapability = {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly resourcePoolRef: CharacterBattleUseCountResourceState["resourcePoolRef"];
};
export declare function zeroHitPointReplacementCapabilities(
  origin: CharacterBattleCreatureOrigin,
): readonly ZeroHitPointReplacementCapability[];
export declare function applyHpHealing(
  combatant: BattleCreatureState,
  healingAmount: number,
): BattleCreatureState;
/** Whether an effect keeps the creature from regaining Hit Points. */
export declare function hitPointRegainPrevented(
  combatant: BattleCreatureState,
): boolean;
type BattleCreatureStateWithOrigin<
  Origin extends BattleCreatureState["origin"],
> = BattleCreatureState & {
  readonly origin: Origin;
};
export declare function applyInitialZeroHpLifecycle<
  Origin extends BattleCreatureState["origin"],
>(
  combatant: BattleCreatureStateWithOrigin<Origin>,
): BattleCreatureStateWithOrigin<Origin>;
export declare function startTurnDeathSavingThrowRequired(
  combatant: BattleCreatureState | undefined,
): combatant is BattleCreatureState & {
  readonly zeroHpLifecycle: Extract<
    ZeroHpLifecycle,
    {
      readonly policy: "usesDeathSavingThrows";
    }
  >;
};
export declare function applyStartTurnDeathSavingThrow(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  actorId: CombatantId,
  roll: DeathSavingThrowRoll,
): ReadonlyMap<CombatantId, BattleCreatureState>;
export declare function deathSavingThrowHole(
  state: BattleState,
  actor: BattleCreatureState,
): BattleDeathSavingThrowHole;
export declare function statBlockRechargeRollHole(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState | undefined,
): BattleStatBlockRechargeRollHole | null;
export declare function processStatBlockRechargeRolls(
  state: CombatantConditionsBattle,
  actorId: CombatantId,
  rolls: readonly BattleStatBlockRechargeRollResult[],
): ReadonlyMap<CombatantId, BattleCreatureState>;
export declare function concentrationSavingThrowHole(
  state: BattleState,
  combatant: BattleCreatureState,
  damageAmount: number,
): BattleConcentrationSavingThrowHole | null;
export declare function breakCombatantConcentration(
  state: BattleState,
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  combatantId: CombatantId,
  priorConcentration?: BattleConcentration,
): BreakCombatantConcentrationResult;
export {};
